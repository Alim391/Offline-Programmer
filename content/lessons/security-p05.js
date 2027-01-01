addLessons("security", [
 {
  "id": "se-5-1",
  "body": "## Задача проекта\nПредставьте: вам передали маленький сервис заметок и попросили проверить его перед выпуском. Вы пройдёте весь путь специалиста: нарисуете угрозы, проверите вход и доступ, исправите найденное, сверитесь со списком OWASP и напишете отчёт.\n\n**Аудит безопасности** — это проверка по плану, у которой есть границы и письменный результат. До начала договариваются:\n- **что проверяем**: этот сервис, эта версия, этот тестовый сервер;\n- **что нельзя**: рабочая база с настоящими людьми, нагрузка, чужие системы;\n- **кто разрешил** и кому сообщать, если найдётся срочное.\n\nБез разрешения владельца проверять чужой сайт нельзя. Наш сервис учебный и живёт в одном файле.\n\n## Что проверяем\nСохраните в `bad.py` и запустите. Сервер не нужен: запросы отправляет тестовый клиент Flask.\n```python\nimport hashlib\nimport sqlite3\nfrom flask import Flask, request, session\n\napp = Flask(__name__)\napp.secret_key = \"secret\"\n\ndb = sqlite3.connect(\":memory:\", check_same_thread=False)\ndb.executescript(\"\"\"\nCREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, password TEXT);\nCREATE TABLE notes (id INTEGER PRIMARY KEY, owner_id INTEGER, text TEXT);\nINSERT INTO notes VALUES (1, 1, 'план Анны'), (2, 2, 'пин-код Ивана');\n\"\"\")\nfor name, password in [(\"anna\", \"море-7\"), (\"ivan\", \"лес-8\")]:\n    db.execute(\"INSERT INTO users (name, password) VALUES (?, ?)\",\n               (name, hashlib.md5(password.encode()).hexdigest()))\n\n@app.post(\"/login\")\ndef login():\n    digest = hashlib.md5(request.form[\"password\"].encode()).hexdigest()\n    row = db.execute(\"SELECT id FROM users WHERE name = '\" + request.form[\"name\"]\n                     + \"' AND password = '\" + digest + \"'\").fetchone()\n    if row is None:\n        return \"неверный пароль для \" + request.form[\"name\"], 401\n    session[\"user_id\"] = row[0]\n    return \"вход выполнен\"\n\n@app.get(\"/notes/<int:note_id>\")\ndef read(note_id):\n    return db.execute(\"SELECT text FROM notes WHERE id = ?\", (note_id,)).fetchone()[0]\n\n@app.get(\"/notes/<int:note_id>/delete\")\ndef delete(note_id):\n    db.execute(\"DELETE FROM notes WHERE id = ?\", (note_id,))\n    return \"удалено\"\n\nclient = app.test_client()\nprint(client.get(\"/notes/2\").text)                                            # пин-код Ивана\nprint(client.post(\"/login\", data={\"name\": \"anna' --\", \"password\": \"x\"}).text)  # вход выполнен\nprint(client.post(\"/login\", data={\"name\": \"<b>x\", \"password\": \"x\"}).text)      # неверный пароль для <b>x\n```\nПрежде чем читать дальше, остановитесь и найдите ошибки сами. Их здесь не меньше девяти.\n\n## Карта угроз\nНачинаем не с кода, а с вопроса «что здесь ценно и откуда придут». Это урок о моделировании угроз, сжатый до одной страницы.\n\n- **Ценное**: тексты заметок, пароли, возможность входа.\n- **Входы в систему**: форма `/login`, адреса `/notes/…`, сервер и его порты, чужие библиотеки.\n- **Граница доверия**: всё, что пришло из браузера, — чужое.\n\nКаждую угрозу записывают вопросом, который можно проверить, и оценивают: вероятность × ущерб, от 1 до 5.\n- Можно ли прочитать чужую заметку? 5 × 5 = 25.\n- Можно ли войти без пароля? 4 × 5 = 20.\n- Можно ли подобрать пароль? 5 × 4 = 20.\n- Выполнится ли чужой скрипт на странице? 4 × 4 = 16.\n- Можно ли удалить заметку чужими руками? 3 × 3 = 9.\n\nСписок и порядок решают, на что уйдёт время. Сначала проверяют верхние строки.\n\n## Проверка входа\nИдём по вопросам из урока о сессиях:\n- **Можно ли обойти пароль?** Да. Имя приклеено к запросу SQL, и `anna' --` превращает проверку пароля в комментарий.\n- **Как хранятся пароли?** MD5 без соли: после утечки базы их подберут за минуты.\n- **Можно ли перебирать?** Да, число попыток не ограничено.\n- **Как подписана сессия?** Ключом `\"secret\"`, который лежит в коде. Кто его знает, тот сам напишет себе cookie с любым `user_id`.\n- **Меняется ли сессия при входе, есть ли у неё срок?** Нет.\n- **Какие флаги у cookie?** Нет `Secure` и `SameSite`.\n\n## Проверка доступа\nУдобный приём — **матрица доступа**: строки — кто просит, столбцы — действия, в клетке — ожидаемый код. Её заполняют по требованиям, а потом сравнивают с тем, что ответил сервер:\n```text\nкто              чтение своей  чтение чужой  удаление чужой\nгость            401           401           401\nвладелец         200           404           404\n```\nНаш сервис на всё отвечает «200»: он вообще не спрашивает, кто пришёл. Ещё две находки по дороге: удаление работает через GET, а страница ошибки входа возвращает имя без кодирования, то есть XSS.\n\nИнструменты добавят своё. Bandit на этом файле сообщает `B608` (SQL из строк) и `B324` (MD5), а про чужие заметки молчит: он не знает ваших правил доступа. Поэтому аудит — это всегда и инструменты, и руки.\n\n## Исправления\nПорядок: сначала то, что опаснее. Каждое исправление — отдельный коммит и тест, который **до** исправления падал. Исправленная версия целиком:\n```python\nimport hmac, os, secrets, sqlite3, time\nfrom flask import Flask, abort, render_template_string, request, session\nfrom werkzeug.security import check_password_hash, generate_password_hash\n\napp = Flask(__name__)\napp.secret_key = os.environ.get(\"SECRET_KEY\") or secrets.token_hex(32)\napp.config.update(SESSION_COOKIE_SECURE=True, SESSION_COOKIE_SAMESITE=\"Lax\")\ndb = sqlite3.connect(\":memory:\", check_same_thread=False)\ndb.executescript(\"\"\"\nCREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT UNIQUE, password TEXT);\nCREATE TABLE notes (id INTEGER PRIMARY KEY, owner_id INTEGER, text TEXT);\nINSERT INTO notes VALUES (1, 1, 'план <b>Анны</b>'), (2, 2, 'пин-код Ивана');\n\"\"\")\nfor name, password in [(\"anna\", \"море-7\"), (\"ivan\", \"лес-8\")]:\n    db.execute(\"INSERT INTO users (name, password) VALUES (?, ?)\", (name, generate_password_hash(password)))\nDUMMY = generate_password_hash(secrets.token_hex(16))\nfailures = {}                                      # имя -> время ошибок\n\n@app.before_request\ndef guard():\n    if request.method == \"POST\":\n        expected, sent = session.get(\"csrf\", \"\"), request.form.get(\"csrf\", \"\")\n        if not expected or not hmac.compare_digest(expected.encode(), sent.encode()):\n            abort(403)\n    if request.endpoint not in (\"form\", \"login\") and \"user_id\" not in session:\n        abort(401)                                 # закрыто всё, что не открыто явно\n\n@app.after_request\ndef headers(response):\n    response.headers[\"Content-Security-Policy\"] = \"default-src 'self'; base-uri 'none'; frame-ancestors 'none'\"\n    response.headers[\"X-Content-Type-Options\"] = \"nosniff\"\n    return response\n\n@app.get(\"/login\")\ndef form():\n    return session.setdefault(\"csrf\", secrets.token_urlsafe(32))      # в жизни — страница с формой\n\n@app.post(\"/login\")\ndef login():\n    name, password = request.form.get(\"name\", \"\"), request.form.get(\"password\", \"\")\n    recent = [t for t in failures.get(name, []) if time.time() - t < 300]\n    if len(recent) >= 5:\n        abort(429)\n    row = db.execute(\"SELECT id, password FROM users WHERE name = ?\", (name,)).fetchone()\n    if not check_password_hash(row[1] if row else DUMMY, password) or row is None:\n        failures[name] = recent + [time.time()]\n        app.logger.warning(\"login_failed user=%r ip=%s\", name, request.remote_addr)\n        return \"неверное имя или пароль\", 401\n    failures.pop(name, None)\n    session.clear()\n    session.update(user_id=row[0], csrf=secrets.token_urlsafe(32))\n    return \"вход выполнен\"\n\ndef own_note(note_id):\n    row = db.execute(\"SELECT text FROM notes WHERE id = ? AND owner_id = ?\",\n                     (note_id, session[\"user_id\"])).fetchone()\n    return row[0] if row else abort(404)\n\n@app.get(\"/notes/<int:note_id>\")\ndef read(note_id):\n    return render_template_string(\"<p>{{ text }}</p>\", text=own_note(note_id))\n\n@app.post(\"/notes/<int:note_id>/delete\")\ndef delete(note_id):\n    own_note(note_id)\n    db.execute(\"DELETE FROM notes WHERE id = ? AND owner_id = ?\", (note_id, session[\"user_id\"]))\n    return \"удалено\"\n\nclient = app.test_client()\nURL = \"https://localhost\"\n\ndef get(path):\n    return client.get(path, base_url=URL)\n\ndef post(path, **data):\n    with client.session_transaction(base_url=URL) as s:\n        data[\"csrf\"] = s.get(\"csrf\", \"\")\n    return client.post(path, data=data, base_url=URL)\n\nprint(get(\"/notes/2\").status_code)                                        # 401\ntoken = get(\"/login\").text\nprint(post(\"/login\", name=\"anna' --\", password=\"x\").status_code)          # 401\nprint(client.post(\"/login\", data={\"name\": \"anna\"}, base_url=URL).status_code)   # 403\nprint(post(\"/login\", name=\"anna\", password=\"море-7\").text)                # вход выполнен\nprint(get(\"/notes/1\").text)                     # <p>план &lt;b&gt;Анны&lt;/b&gt;</p>\nprint(get(\"/notes/2\").status_code, post(\"/notes/2/delete\").status_code)   # 404 404\nprint([post(\"/login\", name=\"ivan\", password=\"x\").status_code for _ in range(6)])\n# [401, 401, 401, 401, 401, 429]\n```\nСверим с находками:\n- обход пароля — метка `?` вместо склейки;\n- MD5 — `generate_password_hash`, по умолчанию это scrypt с солью;\n- перебор — счётчик и код 429, одинаковый ответ и одинаковая работа для неизвестного имени;\n- ключ в коде — переменная окружения, без неё случайный ключ при каждом запуске;\n- чужие заметки — владелец стоит в самом запросе SQL, а `guard` закрывает всё, что не открыто явно;\n- CSRF — токен и удаление только через POST;\n- XSS — шаблон кодирует вывод, CSP служит вторым рубежом;\n- сессия очищается при входе, cookie получила флаги;\n- неудачный вход попадает в журнал, `%r` не даёт переводу строки подделать запись.\n\nЧто осталось вне примера: счётчик в Redis, срок сессии, MFA, HTTPS и HSTS на сервере. Это честно пишут в отчёте. Если в проекте уже есть старые хеши MD5, их заменяют при следующем удачном входе человека или оборачивают в новый хеш.\n\n## Чек-лист OWASP\n**OWASP Top 10** — список самых важных рисков веб-приложений. Используйте его как напоминание: о чём мы ещё не подумали? Издание 2025 года и вопросы к своему проекту:\n- **A01** нарушение контроля доступа: проверен ли владелец у каждого объекта? Сюда же относят SSRF;\n- **A02** ошибки настройки: выключен ли режим отладки, есть ли заголовки, закрыты ли порты;\n- **A03** сбои цепочки поставок: закреплены ли версии, работает ли `pip-audit`, есть ли SBOM;\n- **A04** ошибки криптографии: HTTPS везде, пароли — Argon2, scrypt или bcrypt, секреты не в коде;\n- **A05** инъекции: SQL, команды, а также XSS;\n- **A06** небезопасный замысел: была ли карта угроз, есть ли пределы у дорогих действий;\n- **A07** ошибки аутентификации: перебор, сессии, MFA;\n- **A08** нарушение целостности программ и данных: pickle, неподписанные обновления;\n- **A09** сбои журналирования и оповещения: видно ли атаку, придёт ли тревога;\n- **A10** неправильная обработка необычных ситуаций: при сбое проверка должна отвечать «нет», а человек не должен видеть внутренности ошибки.\n\nПоследний пункт покажем на примере:\n```python\ndef can_read_bad(check):\n    try:\n        return check()\n    except Exception:\n        return True          # опасно: сломалась проверка — открыли всем\n\ndef can_read_good(check):\n    try:\n        return check()\n    except Exception:\n        return False         # сбой означает отказ\n\ndef broken():\n    raise ConnectionError(\"база недоступна\")\n\nprint(can_read_bad(broken), can_read_good(broken))      # True False\n```\nСписок не заменяет карту угроз: он про всех, а ваш сервис особенный.\n\n## Отчёт\nОтчёт читают двое: руководитель — первый абзац, разработчик — остальное. Его части:\n- **вывод**: что проверяли, сколько находок какой опасности, можно ли выпускать;\n- **границы**: версия, даты, что не проверяли;\n- **находки**, от опасных к мелким;\n- **повторная проверка**: что исправлено и чем подтверждено.\n\nОдна находка описывается так:\n```text\nN-01. Чужая заметка доступна по номеру\nОпасность: критическая (25 из 25)   OWASP: A01\nГде: GET /notes/<id>, функция read\nКак повторить: без входа открыть /notes/2 на тестовом сервере\nПоследствие: любой человек читает все заметки\nИсправление: искать заметку по номеру и владельцу, чужая — 404\nПроверка: тест test_foreign_note_is_404\n```\nПишите фактами и без упрёков. Шаги повтора нужны, чтобы разработчик увидел беду своими глазами, но настоящих паролей и чужих данных в отчёте быть не должно: он сам — секретный документ. Не найденное тоже важно: «вход проверен на перебор, ограничение работает».\n\n## Типичные ошибки\n- Запустили сканер и назвали его вывод аудитом.\n- Исправили находку в одном месте, а такая же ошибка осталась в соседнем файле. Ищите весь класс.\n- Закрыли находку со слов, без повторной проверки.\n- Двадцать мелочей в начале отчёта, а критическая — на седьмой странице.\n\n> Аудит — не разовое событие. Повторяйте его при больших изменениях, а инструменты пусть работают в CI каждый день.\n\n## Итоги\n- Сначала границы и разрешение, потом карта угроз, и только затем код.\n- Вход и доступ проверяют вручную по вопросам и матрице, инструменты дополняют.\n- Исправление считается готовым, когда есть тест, который раньше падал.\n- OWASP Top 10 напоминает о забытом.\n- Хороший отчёт позволяет повторить, исправить и перепроверить каждую находку.\n\nПоздравляем: вы прошли курс. Возьмите свой старый проект и проведите по этому плану настоящий аудит.",
  "tasks": [
   {
    "q": "Отнесите пять находок к разделам OWASP Top 10 издания 2025 года.\n1) Покупатель видит чужой заказ, если изменит номер в адресе.\n2) Запрос SQL склеивают из строк с текстом из формы.\n3) Пароли хранятся в виде MD5.\n4) В requirements.txt стоит библиотека с известной уязвимостью.\n5) Неудачные входы нигде не записываются, и тревоги нет.\n\nЧто нужно написать:\nПять строк, в каждой только код раздела: буква A и две цифры. Порядок как у находок.",
    "lang": "text",
    "starter": "",
    "solution": "A01\nA05\nA04\nA03\nA09",
    "method": "Чужой заказ — контроль доступа, склейка SQL — инъекция, слабый хеш — криптография, старая библиотека — цепочка поставок, тишина в журнале — журналирование и оповещение. В издании 2021 года номера были другими, поэтому в отчёте всегда указывают год.",
    "tests": [
     {
      "check": "lines.length === 5 && /^(1[.)]\\s*)?[aа]0?1\\.?$/i.test(lines[0]) && /^(2[.)]\\s*)?[aа]0?5\\.?$/i.test(lines[1])",
      "label": "Доступ и инъекция"
     },
     {
      "check": "lines.length === 5 && /^(3[.)]\\s*)?[aа]0?4\\.?$/i.test(lines[2]) && /^(4[.)]\\s*)?[aа]0?3\\.?$/i.test(lines[3])",
      "label": "Криптография и цепочка поставок"
     },
     {
      "check": "lines.length === 5 && /^(5[.)]\\s*)?[aа]0?9\\.?$/i.test(lines[4])",
      "label": "Журнал и оповещение"
     }
    ]
   },
   {
    "q": "Составьте карту угроз: посчитайте риск и решите, что проверять.\n\nВходные данные:\nПервая строка — сколько часов есть на проверку (целое). Вторая — число угроз n (от 1 до 30). Дальше n строк: вероятность и ущерб (от 1 до 5), часы на проверку (целое от 1) и вопрос до конца строки.\n\nВыходные данные:\nn строк по убыванию риска (риск = вероятность × ущерб); при равном риске сначала больший ущерб, затем порядок ввода: «риск вопрос: проверить» или «риск вопрос: отложить». Идите сверху вниз: угрозу проверяем, если на неё хватает оставшихся часов, иначе откладываем и смотрим следующую. Последняя строка — «осталось часов: H».",
    "lang": "python",
    "starter": "",
    "solution": "hours = int(input())\nthreats = []\nfor _ in range(int(input())):\n    chance, damage, cost, text = input().split(maxsplit=3)\n    threats.append((int(chance) * int(damage), int(damage), int(cost), text))\n\nthreats.sort(key=lambda t: (-t[0], -t[1]))\nfor risk, _, cost, text in threats:\n    if cost <= hours:\n        hours -= cost\n        decision = \"проверить\"\n    else:\n        decision = \"отложить\"\n    print(f\"{risk} {text}: {decision}\")\nprint(\"осталось часов:\", hours)",
    "method": "Времени всегда меньше, чем угроз, и порядок по риску делает выбор честным. Отложенное не выбрасывают: оно попадает в раздел отчёта «что не проверяли», чтобы никто не принял молчание за безопасность.",
    "tests": [
     {
      "input": "6\n4\n5 5 3 чтение чужих заметок\n4 5 4 вход без пароля\n5 4 2 перебор паролей\n3 3 1 удаление чужими руками",
      "expected": "25 чтение чужих заметок: проверить\n20 вход без пароля: отложить\n20 перебор паролей: проверить\n9 удаление чужими руками: проверить\nосталось часов: 0"
     },
     {
      "input": "1\n1\n1 1 2 опечатка в тексте",
      "expected": "1 опечатка в тексте: отложить\nосталось часов: 1"
     },
     {
      "input": "10\n3\n2 3 1 первая\n3 2 1 вторая\n2 3 1 третья",
      "expected": "6 первая: проверить\n6 третья: проверить\n6 вторая: проверить\nосталось часов: 7"
     }
    ]
   },
   {
    "q": "Аудит нашёл ошибки в форме входа: она отправляет пароль методом GET (он попадает в адрес и журналы), пароль виден на экране, нет CSRF-токена. Исправьте форму.\n\nЧто должно быть на странице:\nФорма с методом post и адресом /login.\nПоле name для имени и поле password с типом password.\nУ поля имени autocomplete=\"username\", у поля пароля autocomplete=\"current-password\", чтобы работали менеджеры паролей.\nСкрытое поле csrf со значением t0k3n и кнопка отправки.",
    "lang": "html",
    "starter": "<form action=\"/login\" method=\"get\">\n  <input name=\"name\">\n  <input name=\"password\">\n  <button>Войти</button>\n</form>",
    "solution": "<form action=\"/login\" method=\"post\">\n  <input type=\"hidden\" name=\"csrf\" value=\"t0k3n\">\n  <label>Имя <input name=\"name\" autocomplete=\"username\" required></label>\n  <label>Пароль <input type=\"password\" name=\"password\" autocomplete=\"current-password\" required></label>\n  <button type=\"submit\">Войти</button>\n</form>",
    "method": "Данные формы GET становятся частью адреса, а адрес остаётся в истории браузера и журналах. Токен нужен и форме входа: иначе человека можно незаметно ввести в чужой аккаунт. Запрещать менеджеры паролей вредно: они помогают людям брать длинные разные пароли.",
    "tests": [
     {
      "check": "doc.querySelectorAll(\"form\").length === 1 && (doc.querySelector(\"form\").getAttribute(\"method\") || \"\").toLowerCase() === \"post\" && doc.querySelector(\"form\").getAttribute(\"action\") === \"/login\" && [...doc.querySelectorAll(\"form button, form input[type=submit]\")].some(b => !/^(button|reset)$/i.test(b.getAttribute(\"type\") || \"\"))",
      "label": "Форма отправляется методом post на /login"
     },
     {
      "check": "doc.querySelector(\"form input[name=password][type=password]\") !== null && doc.querySelector(\"form input[name=password]\").getAttribute(\"autocomplete\") === \"current-password\" && doc.querySelector(\"form input[name=name]\") !== null && doc.querySelector(\"form input[name=name]\").getAttribute(\"autocomplete\") === \"username\"",
      "label": "Пароль скрыт, подсказки для менеджеров паролей есть"
     },
     {
      "check": "doc.querySelector(\"form input[type=hidden][name=csrf]\") !== null && doc.querySelector(\"form input[type=hidden][name=csrf]\").getAttribute(\"value\") === \"t0k3n\"",
      "label": "Есть скрытый CSRF-токен"
     }
    ]
   },
   {
    "q": "Запустите инструменты аудита. Проект: код в папке app, зависимости в файле requirements.txt.\n1) bandit: вся папка app, находки любой важности.\n2) pip-audit: файл зависимостей.\n3) semgrep: папка app, готовый набор правил p/python, при находках код завершения не 0.\n\nЧто нужно написать:\nТри команды, каждую на своей строке, в любом порядке.",
    "lang": "bash",
    "starter": "",
    "solution": "bandit -r app\npip-audit -r requirements.txt\nsemgrep scan --config p/python --error app",
    "method": "Три команды смотрят на разное: приёмы в вашем коде, версии чужого кода и набор правил на многих языках. Ключ -r у bandit значит «вместе с вложенными», а у pip-audit — «файл требований». Если соединить команды через &&, первая же находка остановит остальные, а для отчёта нужны все три.",
    "tests": [
     {
      "check": "cmds.some(c => /^(python3? -m )?bandit\\s/.test(c.text) && /\\s(-r|--recursive)(\\s|$)/.test(c.text) && /\\s(\\.\\/)?app\\/?(\\s|$)/.test(c.text) && !/\\s-l{2,3}(\\s|$)|--severity-level[ =](medium|high)|--exit-zero/.test(c.text))",
      "label": "Bandit проверяет всю папку app"
     },
     {
      "check": "cmds.some(c => /^(python3? -m pip_audit|pip-audit)\\s/.test(c.text) && /\\s(-r|--requirement)[ =]?(\\.\\/)?requirements\\.txt(\\s|$)/.test(c.text))",
      "label": "pip-audit читает requirements.txt"
     },
     {
      "check": "cmds.some(c => /^semgrep\\s/.test(c.text) && /\\s(--config|-c|-f)[ =]?p\\/python(\\s|$)/.test(c.text) && /\\s--error(\\s|$)/.test(c.text) && /\\s(\\.\\/)?app\\/?(\\s|$)/.test(c.text))",
      "label": "Semgrep: правила p/python, папка app, код ошибки"
     }
    ]
   },
   {
    "q": "Проверьте базу пользователей: найдите аккаунты, которые нарушают правила.\n\nТаблицы:\nusers(id, name, role, password_hash, mfa) — роль (admin или user), хеш пароля и признак второго фактора (1 — включён, 0 — нет). Современные хеши начинаются с «scrypt:» или «$argon2id$».\n\nВыходные данные:\nСтолбцы: name и причина. Причина «слабый хеш», если хеш не современный; иначе «нет MFA», если это admin без второго фактора. Остальных не выводите. Сортировка по name.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT name,\n       CASE WHEN password_hash NOT LIKE 'scrypt:%' AND password_hash NOT LIKE '$argon2id$%'\n            THEN 'слабый хеш' ELSE 'нет MFA' END AS reason\nFROM users\nWHERE (password_hash NOT LIKE 'scrypt:%' AND password_hash NOT LIKE '$argon2id$%')\n   OR (role = 'admin' AND mfa = 0)\nORDER BY name;",
    "method": "Проверяется начало хеша: библиотеки всегда пишут туда название способа. Условия через OR взяты в скобки, потому что AND выполняется раньше OR. Слабые хеши не взламывают, чтобы переделать, а заменяют при следующем входе человека.",
    "tests": [
     {
      "setup": "CREATE TABLE users (id INTEGER, name TEXT, role TEXT, password_hash TEXT, mfa INTEGER);\nINSERT INTO users VALUES (1, 'vera', 'admin', '$argon2id$v=19$abc', 0), (2, 'anna', 'user', '5f4dcc3b5aa765d61d8327deb882cf99', 0), (3, 'ivan', 'admin', 'scrypt:32768:8:1$a$b', 1), (4, 'oleg', 'user', 'scrypt:32768:8:1$c$d', 0);",
      "expected": "anna|слабый хеш\nvera|нет MFA"
     },
     {
      "setup": "CREATE TABLE users (id INTEGER, name TEXT, role TEXT, password_hash TEXT, mfa INTEGER);\nINSERT INTO users VALUES (1, 'root', 'admin', 'md5:abc', 0), (2, 'petr', 'user', '$argon2id$v=19$x', 1);",
      "expected": "root|слабый хеш"
     },
     {
      "setup": "CREATE TABLE users (id INTEGER, name TEXT, role TEXT, password_hash TEXT, mfa INTEGER);\nINSERT INTO users VALUES (1, 'lena', 'admin', 'scrypt:1$a', 0), (2, 'boris', 'admin', '$2b$12$abc', 1), (3, 'zoya', 'user', 'old-scrypt:1', 1);",
      "expected": "boris|слабый хеш\nlena|нет MFA\nzoya|слабый хеш"
     }
    ]
   },
   {
    "q": "Сравните матрицу доступа с тем, как ответил сервер.\n\nВходные данные:\nПервая строка — число проверок n (от 1 до 100). Дальше n строк из пяти частей: роль, метод, путь, ожидаемый код, полученный код.\n\nВыходные данные:\nСтроки только для расхождений, в порядке ввода: «ДЫРА роль метод путь», если ожидали отказ (401, 403 или 404), а получили код от 200 до 299; «ПОЛОМКА роль метод путь», если ожидали успех (от 200 до 299), а получили другой код не из этого промежутка; «СБОЙ роль метод путь», если получили код 500 или больше (это проверяется первым). Другие различия кодов не выводите. Последняя строка — «выпуск запрещён», если есть хотя бы одна дыра или сбой, иначе «выпуск возможен».",
    "lang": "python",
    "starter": "",
    "solution": "def success(code):\n    return 200 <= code <= 299\n\nblocked = False\nfor _ in range(int(input())):\n    role, method, path, expected, actual = input().split()\n    expected, actual = int(expected), int(actual)\n    if actual >= 500:\n        kind = \"СБОЙ\"\n    elif expected in (401, 403, 404) and success(actual):\n        kind = \"ДЫРА\"\n    elif success(expected) and not success(actual):\n        kind = \"ПОЛОМКА\"\n    else:\n        continue\n    blocked = blocked or kind != \"ПОЛОМКА\"\n    print(kind, role, method, path)\nprint(\"выпуск запрещён\" if blocked else \"выпуск возможен\")",
    "method": "Обычные тесты ищут поломки: «своему не открылось». Аудит добавляет обратную проверку: «чужому открылось». Отказ 403 вместо 404 дырой не считается, хотя и подсказывает, что объект есть. Ответ 500 важен сам: он показывает, что чужие данные привели программу в непредвиденное состояние.",
    "tests": [
     {
      "input": "5\nгость GET /notes/1 401 401\nanna GET /notes/1 200 200\nanna GET /notes/2 404 200\nanna DELETE /notes/2 404 403\nгость GET /admin 401 500",
      "expected": "ДЫРА anna GET /notes/2\nСБОЙ гость GET /admin\nвыпуск запрещён"
     },
     {
      "input": "2\nivan GET /notes/2 200 404\nivan POST /notes 201 200",
      "expected": "ПОЛОМКА ivan GET /notes/2\nвыпуск возможен"
     },
     {
      "input": "1\nгость DELETE /notes/1 401 204",
      "expected": "ДЫРА гость DELETE /notes/1\nвыпуск запрещён"
     }
    ]
   },
   {
    "q": "После исправлений провели повторную проверку. Сравните два списка находок.\n\nВходные данные:\nПервая строка — JSON со списком находок до исправлений, вторая — после. У каждой находки есть rule, file и severity (high, medium или low). Одна и та же находка — это совпадение rule и file; внутри списка повторов нет.\n\nВыходные данные:\nТри строки: «исправлено: K», «осталось: K», «появилось: K». Затем строки для оставшихся и появившихся находок: «осталось high R1 app.py» или «появилось low R2 db.py», сортировка — по важности (high, medium, low), затем по file и rule. Последняя строка — «можно закрывать», если среди них нет high, иначе «нужна ещё работа».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nORDER = {\"high\": 0, \"medium\": 1, \"low\": 2}\n\ndef load():\n    return {(f[\"file\"], f[\"rule\"]): f[\"severity\"] for f in json.loads(input())}\n\nbefore, after = load(), load()\nprint(\"исправлено:\", len(before.keys() - after.keys()))\nprint(\"осталось:\", len(before.keys() & after.keys()))\nprint(\"появилось:\", len(after.keys() - before.keys()))\n\nfor (file, rule), severity in sorted(after.items(), key=lambda item: (ORDER[item[1]], item[0])):\n    state = \"осталось\" if (file, rule) in before else \"появилось\"\n    print(state, severity, rule, file)\nprint(\"нужна ещё работа\" if \"high\" in after.values() else \"можно закрывать\")",
    "method": "Ключи словаря ведут себя как множества, и разность с пересечением сразу дают три числа. Номер строки в ключ не входит: после правки код сдвигается, и старая находка показалась бы новой. Появившиеся находки проверяют первыми: исправление иногда приносит свою ошибку.",
    "tests": [
     {
      "input": "[{\"rule\": \"B608\", \"file\": \"app.py\", \"severity\": \"medium\"}, {\"rule\": \"B324\", \"file\": \"app.py\", \"severity\": \"high\"}, {\"rule\": \"B105\", \"file\": \"app.py\", \"severity\": \"low\"}]\n[{\"rule\": \"B105\", \"file\": \"app.py\", \"severity\": \"low\"}, {\"rule\": \"B602\", \"file\": \"run.py\", \"severity\": \"high\"}]",
      "expected": "исправлено: 2\nосталось: 1\nпоявилось: 1\nпоявилось high B602 run.py\nосталось low B105 app.py\nнужна ещё работа"
     },
     {
      "input": "[{\"rule\": \"B324\", \"file\": \"a.py\", \"severity\": \"high\"}]\n[]",
      "expected": "исправлено: 1\nосталось: 0\nпоявилось: 0\nможно закрывать"
     },
     {
      "input": "[{\"rule\": \"R2\", \"file\": \"b.py\", \"severity\": \"low\"}, {\"rule\": \"R1\", \"file\": \"b.py\", \"severity\": \"low\"}]\n[{\"rule\": \"R2\", \"file\": \"b.py\", \"severity\": \"low\"}, {\"rule\": \"R1\", \"file\": \"b.py\", \"severity\": \"low\"}, {\"rule\": \"R9\", \"file\": \"a.py\", \"severity\": \"medium\"}]",
      "expected": "исправлено: 0\nосталось: 2\nпоявилось: 1\nпоявилось medium R9 a.py\nосталось low R1 b.py\nосталось low R2 b.py\nможно закрывать"
     }
    ]
   },
   {
    "q": "Соберите отчёт из списка находок.\n\nВходные данные:\nПервая строка — название проекта. Вторая — число находок n (от 0 до 50). Дальше n строк JSON с ключами title, chance и damage (от 1 до 5), owasp и fix. Ключа fix может не быть, или он пустой.\n\nВыходные данные:\nСтрока «Отчёт: название». Строка «Критических: A, высоких: B, остальных: C»: критические — риск (chance × damage) от 20, высокие — от 10. Строка «Вывод: выпускать нельзя», если есть критические, иначе «Вывод: выпускать можно». Затем для каждой находки по убыванию риска (при равном — порядок ввода) строка «N-01 [риск] OWASP название — исправление», номер из двух цифр. Вместо отсутствующего исправления напишите «нужно решение».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nproject = input()\nfindings = [json.loads(input()) for _ in range(int(input()))]\nfor f in findings:\n    f[\"risk\"] = f[\"chance\"] * f[\"damage\"]\nfindings.sort(key=lambda f: -f[\"risk\"])\n\ncritical = sum(f[\"risk\"] >= 20 for f in findings)\nhigh = sum(10 <= f[\"risk\"] < 20 for f in findings)\nprint(\"Отчёт:\", project)\nprint(f\"Критических: {critical}, высоких: {high}, остальных: {len(findings) - critical - high}\")\nprint(\"Вывод: выпускать\", \"нельзя\" if critical else \"можно\")\nfor number, f in enumerate(findings, 1):\n    print(f\"N-{number:02d} [{f['risk']}] {f['owasp']} {f['title']} — {f.get('fix') or 'нужно решение'}\")",
    "method": "Вывод стоит в начале: руководитель прочитает первые три строки. Номера выдаются после сортировки, чтобы N-01 была самой опасной. Сумма логических значений считает, сколько раз условие верно, потому что True равно единице.",
    "tests": [
     {
      "input": "Сервис заметок\n3\n{\"title\": \"Удаление через GET\", \"chance\": 3, \"damage\": 3, \"owasp\": \"A01\", \"fix\": \"POST и токен\"}\n{\"title\": \"Чужая заметка по номеру\", \"chance\": 5, \"damage\": 5, \"owasp\": \"A01\", \"fix\": \"проверять владельца\"}\n{\"title\": \"MD5 для паролей\", \"chance\": 3, \"damage\": 5, \"owasp\": \"A04\"}",
      "expected": "Отчёт: Сервис заметок\nКритических: 1, высоких: 1, остальных: 1\nВывод: выпускать нельзя\nN-01 [25] A01 Чужая заметка по номеру — проверять владельца\nN-02 [15] A04 MD5 для паролей — нужно решение\nN-03 [9] A01 Удаление через GET — POST и токен"
     },
     {
      "input": "Магазин\n0",
      "expected": "Отчёт: Магазин\nКритических: 0, высоких: 0, остальных: 0\nВывод: выпускать можно"
     },
     {
      "input": "Блог\n2\n{\"title\": \"Нет CSP\", \"chance\": 2, \"damage\": 5, \"owasp\": \"A02\", \"fix\": \"\"}\n{\"title\": \"Старая библиотека\", \"chance\": 5, \"damage\": 2, \"owasp\": \"A03\", \"fix\": \"обновить\"}",
      "expected": "Отчёт: Блог\nКритических: 0, высоких: 2, остальных: 0\nВывод: выпускать можно\nN-01 [10] A02 Нет CSP — нужно решение\nN-02 [10] A03 Старая библиотека — обновить"
     }
    ]
   },
   {
    "q": "Напишите проверку ответа сервера. Аудитор отправил в параметре безобидную метку и сохранил ответ целиком.\n\nВходные данные:\nПервая строка — метка, например <i>q7</i>. Дальше ответ до конца ввода: строка состояния, заголовки «Имя: значение», пустая строка и тело.\n\nВыходные данные:\nЗамечания, по одному в строке, в таком порядке:\nдля каждого заголовка Set-Cookie (в порядке ответа), если чего-то не хватает: «cookie имя: нет » и недостающие из Secure, HttpOnly, SameSite через запятую и пробел;\n«нет заголовка Content-Security-Policy»; «нет заголовка X-Content-Type-Options»;\n«раскрыта версия сервера», если в заголовке Server есть цифра;\n«метка не закодирована», если метка есть в теле как есть;\n«видны внутренности ошибки», если в теле есть текст Traceback (most recent call last).\nЕсли замечаний нет — «замечаний нет». Имена заголовков и атрибутов cookie — в любом регистре.",
    "lang": "python",
    "starter": "",
    "solution": "import sys\n\nprobe = input()\nhead, _, body = sys.stdin.read().partition(\"\\n\\n\")\nheaders = []\nfor line in head.split(\"\\n\")[1:]:\n    name, _, value = line.partition(\":\")\n    headers.append((name.strip().lower(), value.strip()))\nnames = {name for name, _ in headers}\n\nnotes = []\nfor name, value in headers:\n    if name == \"set-cookie\":\n        first, *attributes = value.split(\";\")\n        present = {a.split(\"=\")[0].strip().lower() for a in attributes}\n        missing = [a for a in (\"Secure\", \"HttpOnly\", \"SameSite\") if a.lower() not in present]\n        if missing:\n            notes.append(f\"cookie {first.split('=')[0].strip()}: нет {', '.join(missing)}\")\nfor name in (\"Content-Security-Policy\", \"X-Content-Type-Options\"):\n    if name.lower() not in names:\n        notes.append(\"нет заголовка \" + name)\nif any(name == \"server\" and any(ch.isdigit() for ch in value) for name, value in headers):\n    notes.append(\"раскрыта версия сервера\")\nif probe in body:\n    notes.append(\"метка не закодирована\")\nif \"Traceback (most recent call last)\" in body:\n    notes.append(\"видны внутренности ошибки\")\nprint(\"\\n\".join(notes) or \"замечаний нет\")",
    "method": "Заголовков Set-Cookie бывает несколько, поэтому все заголовки хранятся списком пар, а не словарём. Ответ делится на две части первой пустой строкой. Метка безобидна, но если она вернулась без изменений, так же вернулся бы и тег script. Такую проверку удобно запускать тестом для каждой страницы.",
    "tests": [
     {
      "input": "<i>q7</i>\nHTTP/1.1 200 OK\nServer: nginx/1.18.0\nSet-Cookie: sid=a1; Path=/; HttpOnly\nSet-Cookie: theme=dark; secure; httponly; samesite=Lax\nX-Content-Type-Options: nosniff\n\n<h1>Поиск</h1>\n<p>Вы искали: <i>q7</i></p>",
      "expected": "cookie sid: нет Secure, SameSite\nнет заголовка Content-Security-Policy\nраскрыта версия сервера\nметка не закодирована"
     },
     {
      "input": "<i>q7</i>\nHTTP/1.1 200 OK\nserver: nginx\ncontent-security-policy: default-src 'self'\nx-content-type-options: nosniff\n\n<p>Вы искали: &lt;i&gt;q7&lt;/i&gt;</p>",
      "expected": "замечаний нет"
     },
     {
      "input": "'\"x\nHTTP/1.1 500 INTERNAL SERVER ERROR\nContent-Type: text/plain\n\nTraceback (most recent call last):\n  File \"app.py\", line 21, in login\nsqlite3.OperationalError: near \"x\": syntax error",
      "expected": "нет заголовка Content-Security-Policy\nнет заголовка X-Content-Type-Options\nвидны внутренности ошибки"
     }
    ]
   },
   {
    "q": "Итоговая работа: исправьте сервис заметок. В заготовке он работает, но полон дыр.\n\nВходные данные:\nПервая строка — число команд n (от 1 до 100). Дальше n команд:\nlogin имя пароль — вход; logout — выход;\nread номер — прочитать заметку; delete номер — удалить;\nsearch текст — поиск, текст до конца строки.\n\nВыходные данные:\nНа каждую команду одна строка.\nlogin: «вход», при любой ошибке одинаково — «неверное имя или пароль». После 5 ошибок подряд для одного имени любая следующая попытка с этим именем получает «429» и пароль не проверяет. Удачный вход обнуляет ошибки имени. Неудачный вход оставляет прежнего пользователя.\nlogout: «выход».\nread, delete и search без входа — «401». Нет заметки или она чужая — «404». Иначе для read — текст заметки, закодированный html.escape, для delete — «удалено».\nsearch — строка <p>Вы искали: текст</p>, где текст закодирован html.escape.",
    "lang": "python",
    "starter": "users = {\"anna\": \"sea7\", \"ivan\": \"oak8\"}\nnotes = {\"1\": (\"anna\", \"план <важный>\"), \"2\": (\"ivan\", \"пин-код 0000\")}\ncurrent = None\n\nfor _ in range(int(input())):\n    command, _, rest = input().partition(\" \")\n    if command == \"login\":\n        name, password = rest.split()\n        if name not in users:\n            print(\"нет такого пользователя\")\n        elif users[name] != password:\n            print(\"неверный пароль\")\n        else:\n            current = name\n            print(\"вход\")\n    elif command == \"logout\":\n        print(\"выход\")\n    elif command == \"read\":\n        print(notes[rest][1])\n    elif command == \"delete\":\n        del notes[rest]\n        print(\"удалено\")\n    elif command == \"search\":\n        print(f\"<p>Вы искали: {rest}</p>\")",
    "solution": "import hmac\nimport html\n\nusers = {\"anna\": \"sea7\", \"ivan\": \"oak8\"}\nnotes = {\"1\": (\"anna\", \"план <важный>\"), \"2\": (\"ivan\", \"пин-код 0000\")}\ncurrent = None\nfailures = {}\n\ndef login(name, password):\n    global current\n    if failures.get(name, 0) >= 5:\n        return \"429\"\n    same = hmac.compare_digest(users.get(name, \"\").encode(), password.encode())\n    if name not in users or not same:\n        failures[name] = failures.get(name, 0) + 1\n        return \"неверное имя или пароль\"\n    failures[name] = 0\n    current = name\n    return \"вход\"\n\ndef handle(command, rest):\n    global current\n    if command == \"login\":\n        return login(*rest.split())\n    if command == \"logout\":\n        current = None\n        return \"выход\"\n    if current is None:\n        return \"401\"\n    if command == \"search\":\n        return f\"<p>Вы искали: {html.escape(rest)}</p>\"\n    if rest not in notes or notes[rest][0] != current:\n        return \"404\"\n    if command == \"delete\":\n        del notes[rest]\n        return \"удалено\"\n    return html.escape(notes[rest][1])\n\nfor _ in range(int(input())):\n    command, _, rest = input().partition(\" \")\n    print(handle(command, rest))",
    "method": "Проверка входа стоит в одном месте перед всеми закрытыми командами: новая команда окажется закрытой сама. Владелец проверяется один раз и для чтения, и для удаления. Выход в заготовке только печатал слово, а пользователь оставался внутри, такую ошибку легко пропустить без теста. Пароли здесь лежат открыто лишь ради краткости, в настоящем сервисе хранят хеши.",
    "tests": [
     {
      "input": "9\nread 1\nlogin anna sea7\nread 1\nread 2\ndelete 2\nsearch <b>x</b>\ndelete 1\nlogout\nsearch x",
      "expected": "401\nвход\nплан &lt;важный&gt;\n404\n404\n<p>Вы искали: &lt;b&gt;x&lt;/b&gt;</p>\nудалено\nвыход\n401"
     },
     {
      "input": "8\nlogin oleg x\nlogin ivan 1\nlogin ivan 2\nlogin ivan 3\nlogin ivan 4\nlogin ivan 5\nlogin ivan oak8\nlogin anna sea7",
      "expected": "неверное имя или пароль\nневерное имя или пароль\nневерное имя или пароль\nневерное имя или пароль\nневерное имя или пароль\nневерное имя или пароль\n429\nвход"
     },
     {
      "input": "6\nlogin ivan oak8\nlogin anna bad\nread 2\ndelete 2\nread 2\nread 99",
      "expected": "вход\nневерное имя или пароль\nпин-код 0000\nудалено\n404\n404"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "С чего начинают аудит безопасности?",
    "o": [
     "С запуска всех известных сканеров",
     "С исправления первой найденной ошибки",
     "С границ проверки и разрешения владельца",
     "С удаления старых журналов сервера"
    ],
    "a": 2,
    "e": "Без разрешения проверка незаконна, а без границ легко навредить рабочей системе."
   },
   {
    "q": "Зачем нужна карта угроз, если есть инструменты?",
    "o": [
     "Она показывает, что важно проверить первым",
     "Она заменяет тесты и проверку кода",
     "Она автоматически исправляет находки",
     "Она нужна только для страницы входа"
    ],
    "a": 0,
    "e": "Инструменты не знают, что ценно в вашем проекте, а время проверки ограничено."
   },
   {
    "q": "Почему имя anna' -- позволяет войти в учебный сервис без пароля?",
    "o": [
     "Имя совпадает с паролем пользователя",
     "Остаток запроса SQL становится комментарием",
     "Браузер удаляет кавычку из формы",
     "Функция MD5 возвращает пустую строку"
    ],
    "a": 1,
    "e": "Кавычка закрывает строку, а два минуса отключают проверку пароля. Метки ? это исключают."
   },
   {
    "q": "Какую ошибку учебного сервиса bandit не найдёт?",
    "o": [
     "Использование MD5 для паролей",
     "Запрос SQL, склеенный из строк",
     "Чтение чужой заметки по номеру",
     "Вызов команды с shell=True"
    ],
    "a": 2,
    "e": "Кто владеет заметкой, знает только ваш проект, поэтому доступ проверяют тестами."
   },
   {
    "q": "Что записывают в матрицу доступа?",
    "o": [
     "Имена, пароли и дату последнего входа",
     "Открытые порты и названия программ",
     "Кто, какое действие и какой код ожидается",
     "Версии библиотек и их уязвимости"
    ],
    "a": 2,
    "e": "Ожидания сравнивают с ответами сервера: разрешённое чужому — дыра."
   },
   {
    "q": "Когда исправление считается готовым?",
    "o": [
     "Когда разработчик сообщил о нём в чате",
     "Когда сканер запустили ещё раз",
     "Когда тест, который раньше падал, проходит",
     "Когда прошла неделя без жалоб"
    ],
    "a": 2,
    "e": "Тест доказывает исправление и не даст ошибке вернуться."
   },
   {
    "q": "База недоступна, и проверка прав вызвала исключение. Как поступить?",
    "o": [
     "Разрешить действие, чтобы не мешать людям",
     "Отказать и записать ошибку в журнал",
     "Показать посетителю полный текст ошибки",
     "Считать посетителя администратором"
    ],
    "a": 1,
    "e": "Сбой проверки означает отказ. Это раздел A10 в OWASP Top 10 2025 года."
   },
   {
    "q": "К какому разделу OWASP Top 10 2025 относится уязвимая версия библиотеки?",
    "o": [
     "A01, нарушение контроля доступа",
     "A03, сбои цепочки поставок",
     "A05, инъекции",
     "A09, журналирование и оповещение"
    ],
    "a": 1,
    "e": "Чужой код — часть вашей программы, поэтому версии закрепляют и проверяют."
   },
   {
    "q": "Что обязательно есть в описании находки?",
    "o": [
     "Фамилия автора ошибочной строки",
     "Настоящие пароли из рабочей базы",
     "Полный вывод всех инструментов",
     "Шаги повтора, последствие и исправление"
    ],
    "a": 3,
    "e": "Разработчик должен увидеть проблему и понять, как её закрыть, без упрёков и чужих данных."
   },
   {
    "q": "Почему сам отчёт об аудите хранят как секрет?",
    "o": [
     "Он содержит рекламу инструментов",
     "В нём написано, как повторить ещё не закрытые дыры",
     "Его нельзя читать разработчикам",
     "Он теряет силу после первого чтения"
    ],
    "a": 1,
    "e": "До исправления отчёт — готовая инструкция для злоумышленника."
   }
  ]
 }
]);
