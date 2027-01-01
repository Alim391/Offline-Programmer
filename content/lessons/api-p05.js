addLessons("api", [
 {
  "id": "ap-5-1",
  "body": "## Как программа пишет человеку\nЗаказ принят, код для входа, напоминание о записи — всё это сообщения, которые отправляет программа. Путей четыре: Telegram, WhatsApp, почта и SMS. Технически каждый — знакомый вам HTTP API: адрес, ключ, JSON, коды ошибок, лимиты. Различаются правила: кому можно писать первым, сколько это стоит и как узнать, что сообщение дошло.\n\nОбщее для всех четырёх:\n- токен хранят в переменной окружения, а не в коде;\n- отправляют из фоновой очереди: чужой сервис может отвечать секунды, и ваш посетитель не должен ждать;\n- повторяют при `429` и `5xx`, но не при `400`;\n- человек дал согласие и может отписаться.\n\n> Версии, цены и лимиты ниже проверены по документации на начало 2027 года. Они меняются, поэтому перед запуском загляните в официальную документацию.\n\n## Telegram Bot API\nСамый простой для начала: бесплатный и без долгих проверок. Бота создают в самом Telegram у бота `@BotFather`, он выдаёт токен вида `123456:ABC-пример`. Токен — это пароль от бота.\n\nАдрес любого метода устроен одинаково:\n```text\nhttps://api.telegram.org/bot<ТОКЕН>/<метод>\n```\nОтвет — всегда JSON с полем `ok`. При успехе данные лежат в `result`, при ошибке есть `error_code` и `description`:\n```text\n{\"ok\": true, \"result\": {\"message_id\": 15, \"chat\": {\"id\": 42, \"type\": \"private\"}, \"text\": \"Привет\"}}\n{\"ok\": false, \"error_code\": 429, \"description\": \"Too Many Requests: retry after 7\", \"parameters\": {\"retry_after\": 7}}\n```\nТокен стоит прямо в адресе. Поэтому адрес запроса нельзя писать в журнал и показывать в тексте ошибки.\n\n### Отправить сообщение\nМетод `sendMessage` принимает `chat_id` (кому) и `text` (от 1 до 4096 символов):\n```python\nimport html\nimport json\n\ndef order_message(chat_id, name, number):\n    return {\n        \"chat_id\": chat_id,\n        \"text\": f\"Здравствуйте, <b>{html.escape(name)}</b>! Заказ {number} готов.\",\n        \"parse_mode\": \"HTML\",\n        \"reply_markup\": {\"inline_keyboard\": [\n            [{\"text\": \"Я приду сегодня\", \"callback_data\": f\"today:{number}\"}],\n        ]},\n    }\n\nbody = order_message(42, \"Tom & Co <b>\", 1058)\nprint(body[\"text\"])\n# Здравствуйте, <b>Tom &amp; Co &lt;b&gt;</b>! Заказ 1058 готов.\nprint(json.dumps(body[\"reply_markup\"], ensure_ascii=False))\n# {\"inline_keyboard\": [[{\"text\": \"Я приду сегодня\", \"callback_data\": \"today:1058\"}]]}\n```\n`parse_mode: \"HTML\"` включает простую разметку. Тогда знаки `<`, `>` и `&` в чужом тексте обязательно экранируют, иначе Telegram ответит ошибкой `400 can't parse entities`.\n\n`inline_keyboard` — кнопки под сообщением, список рядов. При нажатии бот получит `callback_data`, это строка до 64 байт. Нажатие подтверждают методом `answerCallbackQuery`, иначе на кнопке останутся часики.\n\nБот **не может написать первым**: человек должен сам нажать «Старт». Если бота заблокировали, придёт ошибка `403` — пометьте адресата и больше ему не пишите.\n\n### Лимиты\n- В один личный чат — не чаще одного сообщения в секунду, в группу — не больше 20 в минуту.\n- Рассылка всем — около 30 сообщений в секунду.\n- Файлы: отправить можно до 50 МБ, скачать — до 20 МБ.\n- При `429` ждут столько секунд, сколько указано в `parameters.retry_after`.\n\n## Long polling и вебхук\nВсё, что происходит с ботом, приходит как **обновление** (update) с номером `update_id`. Есть два способа их получать, и работает только один из них сразу.\n\n### Long polling: бот спрашивает сам\nБот вызывает `getUpdates` с `timeout=30`. Если новостей нет, Telegram держит запрос открытым до 30 секунд и отвечает сразу, как что-то случится. Это **долгий опрос**.\n\nГлавное — параметр `offset`. Он равен наибольшему полученному `update_id` плюс один и означает «всё до этого номера я получил, удаляй»:\n```python\nimport json, os, time, urllib.error, urllib.request\n\nAPI = os.environ.get(\"TG_API\", \"https://api.telegram.org\") + \"/bot\" + os.environ[\"TG_TOKEN\"]\n\ndef call(method, **params):\n    request = urllib.request.Request(f\"{API}/{method}\", json.dumps(params).encode(),\n                                     {\"Content-Type\": \"application/json\"})\n    try:\n        with urllib.request.urlopen(request, timeout=40) as response:\n            return json.load(response)[\"result\"]\n    except urllib.error.HTTPError as error:\n        answer = json.load(error)\n        if answer[\"error_code\"] == 429:\n            time.sleep(answer[\"parameters\"][\"retry_after\"])\n            return call(method, **params)\n        raise RuntimeError(f\"{method}: {answer['description']}\") from None\n\noffset = 0\nwhile True:\n    for update in call(\"getUpdates\", offset=offset, timeout=30):\n        message = update.get(\"message\", {})\n        if \"text\" in message:\n            call(\"sendMessage\", chat_id=message[\"chat\"][\"id\"], text=\"Вы написали: \" + message[\"text\"])\n        offset = update[\"update_id\"] + 1\n```\nСетевой `timeout=40` больше, чем `timeout=30` у Telegram, — иначе мы оборвём нормальный долгий запрос. А `from None` прячет исходную ошибку, в которой виден адрес с токеном.\n\nЗабыли `offset` — бот будет снова и снова отвечать на одни и те же сообщения.\n\n### Вебхук: Telegram стучится к вам\nОдин раз вызывают `setWebhook` с вашим адресом:\n```bash\ncurl \"https://api.telegram.org/bot$TOKEN/setWebhook\" \\\n  -d url=https://shop.example.com/telegram \\\n  -d secret_token=\"$SECRET\"\n```\nАдрес — только HTTPS и порт 443, 80, 88 или 8443. Указанный `secret_token` Telegram будет присылать в заголовке `X-Telegram-Bot-Api-Secret-Token`. Это не подпись, а общий пароль: сравните его через `hmac.compare_digest` и отклоните запрос, если он не совпал.\n\nНе ответили кодом `2xx` — Telegram повторит. Значит, обработка должна выдерживать повторы: запоминайте `update_id`. Недоставленное хранится не дольше суток.\n\n- **Опрос** хорош дома и при разработке: не нужен ни домен, ни сертификат. Запускайте один экземпляр бота.\n- **Вебхук** хорош на сервере: нет пустых запросов, легко запустить несколько копий.\n\nДля настоящих ботов берут библиотеки `aiogram` или `python-telegram-bot`, внутри них те же методы.\n\n## WhatsApp Business API\nЗдесь всё строже: сервис принадлежит Meta и рассчитан на компании. Нужны аккаунт WhatsApp Business, номер телефона и приложение на портале Meta. Пользуются облачным вариантом — **Cloud API**, он часть Graph API с версией в адресе:\n```text\nPOST https://graph.facebook.com/v27.0/<ID_НОМЕРА>/messages\nAuthorization: Bearer <ТОКЕН>\n\n{\"messaging_product\": \"whatsapp\", \"to\": \"15550001234\", \"type\": \"text\",\n \"text\": {\"body\": \"Ваш заказ готов\"}}\n```\n`ID_НОМЕРА` — не сам телефон, а его номер в системе Meta.\n\n### Окно 24 часа и шаблоны\nЭто главное правило WhatsApp. Когда человек пишет вам, открывается **окно обслуживания** на 24 часа. Внутри можно отвечать любым текстом. Каждое новое сообщение человека начинает отсчёт заново.\n\nВне окна разрешены только **шаблоны** — тексты, которые Meta проверила заранее. В них подставляют значения:\n```python\nimport json\n\ndef template(to, name, language, *values):\n    return {\"messaging_product\": \"whatsapp\", \"to\": to, \"type\": \"template\", \"template\": {\n        \"name\": name, \"language\": {\"code\": language},\n        \"components\": [{\"type\": \"body\",\n                        \"parameters\": [{\"type\": \"text\", \"text\": str(v)} for v in values]}]}}\n\nbody = template(\"15550001234\", \"order_ready\", \"ru\", \"Аня\", 1058)\nprint(json.dumps(body[\"template\"][\"components\"], ensure_ascii=False))\n# [{\"type\": \"body\", \"parameters\": [{\"type\": \"text\", \"text\": \"Аня\"}, {\"type\": \"text\", \"text\": \"1058\"}]}]\n```\nПлатят за доставленное сообщение. Цена зависит от страны получателя и вида: marketing, utility (о заказе), authentication (коды), service (свободный ответ в окне). С октября 2026 года бесплатны только первые 1000 ответов service в месяц на номер.\n\n### Что приходит в вебхук\nСначала Meta проверяет адрес запросом `GET`: сравните `hub.verify_token` со своей строкой и верните значение `hub.challenge`. Потом идут `POST` с событиями. Данные лежат глубоко:\n```text\n{\"object\": \"whatsapp_business_account\", \"entry\": [{\"changes\": [{\"field\": \"messages\", \"value\": {\n   \"messages\": [{\"from\": \"15550001234\", \"id\": \"wamid.X1\", \"type\": \"text\", \"text\": {\"body\": \"Где заказ?\"}}],\n   \"statuses\": [{\"id\": \"wamid.X0\", \"status\": \"delivered\"}]}}]}]}\n```\nВ `messages` — письма от людей, в `statuses` — судьба ваших: `sent`, `delivered`, `read`, `failed`. В одном запросе событий может быть несколько, поэтому все списки обходят циклами.\n\nЧеловек может скрыть телефон за именем пользователя. Тогда поля `from` не будет, а придёт `from_user_id` — постоянный номер человека для вашей компании. Храните его, а не только телефон.\n\nПодлинность проверяют подписью в заголовке `X-Hub-Signature-256`: это слово `sha256=` и HMAC-SHA256 **сырого** тела с ключом App Secret.\n\n## Email APIs\nПисьмо можно отправить по SMTP из стандартной библиотеки (`smtplib`), но чаще берут сервис с HTTP API: Amazon SES, SendGrid, Mailgun, Postmark, Resend. Он следит за доставкой и присылает вебхуки. Имена полей у всех свои, а смысл один:\n```text\nPOST https://api.mail-service.example/emails\nAuthorization: Bearer <КЛЮЧ>\n\n{\"from\": \"Магазин <orders@shop.example.com>\", \"to\": [\"anna@example.com\"],\n \"subject\": \"Заказ 1058 готов\", \"text\": \"…\", \"html\": \"…\"}\n```\nКод `200` или `202` значит «принято в очередь», а не «дошло». О доставке узнают из вебхука.\n\n### Почему письма попадают в спам\nПочта разрешает написать в поле «От» что угодно, поэтому владение доменом доказывают тремя записями DNS:\n- **SPF** — с каких серверов можно слать письма домена;\n- **DKIM** — открытый ключ, которым проверяют подпись письма;\n- **DMARC** — что делать, если проверки не прошли, и куда слать отчёты.\n\nGmail требует от всех отправителей SPF или DKIM, а от тех, кто шлёт больше 5000 писем в день, — всё сразу. Доля жалоб на спам должна быть ниже 0,3 %. Рекламные письма обязаны иметь отписку в один клик, это два заголовка:\n```python\nfrom email.message import EmailMessage\n\nletter = EmailMessage()\nletter[\"From\"] = \"Shop <news@shop.example.com>\"\nletter[\"To\"] = \"anna@example.com\"\nletter[\"Subject\"] = \"Sale\"\nletter[\"List-Unsubscribe\"] = \"<https://shop.example.com/unsubscribe?t=abc>\"\nletter[\"List-Unsubscribe-Post\"] = \"List-Unsubscribe=One-Click\"\nletter.set_content(\"Hello!\")\nletter.add_alternative(\"<p>Hello!</p>\", subtype=\"html\")\nprint(letter.get_content_type())        # multipart/alternative\n```\nПисьмо содержит и простой текст, и HTML: программа получателя выберет сама.\n\n### Отказы\n- **Жёсткий отказ** (hard bounce, коды `5xx`): адреса нет. Больше не писать.\n- **Мягкий отказ** (soft bounce, коды `4xx`): ящик полон, сервер занят. Повторить позже.\n- **Жалоба** (complaint): человек нажал «спам». Больше не писать.\n\nАдреса, куда писать нельзя, собирают в **стоп-лист** и сверяются с ним перед каждой отправкой. Продолжаете слать на мёртвые адреса — в спам уходят и нужные письма.\n\n## SMS APIs\nSMS доходит без интернета и приложений, но стоит дороже всего. Посредники — Twilio, Vonage, MessageBird, местные операторы. Пример запроса Twilio: данные идут как форма, вход — Basic.\n```bash\ncurl \"https://api.twilio.com/2010-04-01/Accounts/$ACCOUNT_SID/Messages.json\" \\\n  -u \"$API_KEY:$API_SECRET\" \\\n  --data-urlencode \"To=+15005550006\" \\\n  --data-urlencode \"From=+15005550001\" \\\n  --data-urlencode \"Body=Код: 4821\"\n```\nНомера пишут в формате **E.164**: плюс, код страны и номер без пробелов. `--data-urlencode` нужен, потому что голый плюс в данных формы означает пробел.\n\n### За что платят\nПлата берётся за **части** (segments). Размер части зависит от алфавита:\n- латиница (кодировка GSM-7): одно SMS — 160 знаков, а если частей несколько — по 153;\n- если есть хоть одна русская буква или эмодзи (UCS-2): 70 знаков, а в составном — по 67.\n\n```python\nimport math\n\ndef segments(text):\n    one, many = (160, 153) if text.isascii() else (70, 67)\n    size = len(text) if text.isascii() else len(text.encode(\"utf-16-le\")) // 2\n    return 1 if size <= one else math.ceil(size / many)\n\nprint(segments(\"a\" * 160), segments(\"a\" * 161), segments(\"я\" * 71))      # 1 2 2\n```\nОдна красивая кавычка «ёлочкой» в английском тексте удвоит счёт.\n\n### Коды и мошенники\nКод входа делают случайным (`secrets`), живущим 5–10 минут, с тремя-пятью попытками. Форму «пришлите мне код» обязательно ограничивают по номеру, по адресу и по стране. Иначе мошенники запросят тысячи SMS на свои платные номера, а счёт придёт вам. Это называют SMS pumping.\n\nSMS можно перехватить, поэтому для важного входа лучше приложение с кодами или ключ доступа.\n\n## Один интерфейс для всех каналов\nКод магазина не должен знать, что уведомление ушло в Telegram. Сделайте общую функцию с разными отправителями и запасным путём:\n```python\ndef notify(user, text, senders):\n    for channel in user[\"channels\"]:\n        try:\n            senders[channel](user[channel], text)\n            return channel\n        except ConnectionError:\n            continue\n    return None\n\ndef telegram(chat_id, text):\n    raise ConnectionError(\"бот заблокирован\")\n\ndef email(address, text):\n    print(f\"{address} <- {text}\")\n\nuser = {\"channels\": [\"telegram\", \"email\"], \"telegram\": 42, \"email\": \"anna@example.com\"}\nprint(notify(user, \"Заказ готов\", {\"telegram\": telegram, \"email\": email}))\n# anna@example.com <- Заказ готов\n# email\n```\n\n## Итоги\n- Telegram: токен в адресе, ответ с полем `ok`, текст до 4096 символов, при `429` ждать `retry_after`.\n- Долгий опрос сдвигает `offset`, вебхук проверяет секретный заголовок и запоминает `update_id`.\n- WhatsApp: свободный текст — только 24 часа после сообщения человека, дальше шаблоны; подпись `X-Hub-Signature-256`.\n- Почта: SPF, DKIM, DMARC, отписка и стоп-лист.\n- SMS: формат E.164, плата за части, защита формы с кодом.",
  "tasks": [
   {
    "q": "Бот получил ответ getUpdates. Выведите тексты сообщений и вычислите offset для следующего запроса.\n\nВходные данные:\nПервая строка — текущий offset (целое число). Вторая — ответ Telegram: объект JSON, в поле result — список обновлений. У обновления есть update_id и может быть message с полями chat.id и text (text бывает не у всех).\n\nВыходные данные:\nДля каждого сообщения с текстом строка «chat_id: текст». Последняя строка — «offset=» и новый номер: наибольший update_id плюс 1, а если обновлений нет — прежний offset.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\noffset = int(input())\nfor update in json.loads(input())[\"result\"]:\n    message = update.get(\"message\", {})\n    if \"text\" in message:\n        print(f\"{message['chat']['id']}: {message['text']}\")\n    offset = max(offset, update[\"update_id\"] + 1)\nprint(f\"offset={offset}\")",
    "method": "Сдвигать offset нужно для всех обновлений, даже для тех, что бот не понимает. Если пропустить фотографию и не сдвинуть номер, Telegram будет присылать её снова и снова.",
    "tests": [
     {
      "input": "0\n{\"ok\": true, \"result\": [{\"update_id\": 700, \"message\": {\"chat\": {\"id\": 42}, \"text\": \"Привет\"}}, {\"update_id\": 701, \"message\": {\"chat\": {\"id\": 42}, \"photo\": []}}]}",
      "expected": "42: Привет\noffset=702"
     },
     {
      "input": "702\n{\"ok\": true, \"result\": []}",
      "expected": "offset=702"
     },
     {
      "input": "5\n{\"ok\": true, \"result\": [{\"update_id\": 9, \"callback_query\": {\"id\": \"1\", \"data\": \"yes\"}}, {\"update_id\": 10, \"message\": {\"chat\": {\"id\": -7}, \"text\": \"/start\"}}]}",
      "expected": "-7: /start\noffset=11"
     }
    ]
   },
   {
    "q": "Соберите тело запроса sendMessage с разметкой HTML и кнопками.\n\nВходные данные:\nПервая строка — chat_id (целое число). Вторая — имя клиента (любые символы). Третья — кнопки в виде «надпись=данные», разделены знаком «;», или «-», если кнопок нет.\n\nВыходные данные:\nОдна строка — объект JSON (json.dumps с ensure_ascii=False) с полями по порядку: chat_id, text, parse_mode и, если есть кнопки, reply_markup. Текст: «Привет, <b>имя</b>!», в имени экранированы &, < и > (кавычки не трогать). parse_mode равен HTML. reply_markup — {\"inline_keyboard\": […]}, каждая кнопка в своём ряду, её поля text и callback_data. Если данные кнопки длиннее 64 байт в UTF-8, вместо JSON выведите «слишком длинные данные кнопки».",
    "lang": "python",
    "starter": "",
    "solution": "import html\nimport json\n\nchat_id = int(input())\nname = input()\nline = input()\nbody = {\"chat_id\": chat_id, \"text\": f\"Привет, <b>{html.escape(name, quote=False)}</b>!\", \"parse_mode\": \"HTML\"}\nrows = []\nif line != \"-\":\n    for item in line.split(\";\"):\n        text, data = item.split(\"=\", 1)\n        rows.append([{\"text\": text, \"callback_data\": data}])\n    body[\"reply_markup\"] = {\"inline_keyboard\": rows}\nif any(len(row[0][\"callback_data\"].encode()) > 64 for row in rows):\n    print(\"слишком длинные данные кнопки\")\nelse:\n    print(json.dumps(body, ensure_ascii=False))",
    "method": "Имя задаёт пользователь, поэтому его экранируют перед вставкой в разметку. Предел кнопки считается в байтах: 33 русские буквы уже не поместятся. Если данных много, в кнопку кладут номер записи из базы.",
    "tests": [
     {
      "input": "42\nTom & Co\nДа=yes:1;Нет=no:1",
      "expected": "{\"chat_id\": 42, \"text\": \"Привет, <b>Tom &amp; Co</b>!\", \"parse_mode\": \"HTML\", \"reply_markup\": {\"inline_keyboard\": [[{\"text\": \"Да\", \"callback_data\": \"yes:1\"}], [{\"text\": \"Нет\", \"callback_data\": \"no:1\"}]]}}"
     },
     {
      "input": "-100\n<Аня>\n-",
      "expected": "{\"chat_id\": -100, \"text\": \"Привет, <b>&lt;Аня&gt;</b>!\", \"parse_mode\": \"HTML\"}"
     },
     {
      "input": "1\nX\nОк=ааааааааааааааааааааааааааааааааа",
      "expected": "слишком длинные данные кнопки"
     }
    ]
   },
   {
    "q": "Разбейте длинный текст на сообщения не длиннее k символов. Резать нужно между словами.\n\nВходные данные:\nПервая строка — число k (от 1 до 4096). Вторая — текст, слова разделены одним пробелом.\n\nВыходные данные:\nКаждое сообщение с новой строки. В сообщение входит столько слов, сколько помещается вместе с пробелами между ними. Слово длиннее k начинают с нового сообщения и режут на куски по k символов; следующие слова можно дописать к последнему куску.",
    "lang": "python",
    "starter": "",
    "solution": "limit = int(input())\nmessages = []\ncurrent = \"\"\nfor word in input().split():\n    if current and len(current) + 1 + len(word) <= limit:\n        current += \" \" + word\n        continue\n    if current:\n        messages.append(current)\n    while len(word) > limit:\n        messages.append(word[:limit])\n        word = word[limit:]\n    current = word\nif current:\n    messages.append(current)\nprint(\"\\n\".join(messages))",
    "method": "Слова набирают жадно: следующее добавляется, пока помещается вместе с пробелом. Отдельно обработано очень длинное слово, например ссылка: без этой ветки получилось бы сообщение длиннее предела, и Telegram ответил бы 400.",
    "tests": [
     {
      "input": "12\nВаш заказ готов к выдаче",
      "expected": "Ваш заказ\nготов к\nвыдаче"
     },
     {
      "input": "4\naa abcdefghij k",
      "expected": "aa\nabcd\nefgh\nij k"
     },
     {
      "input": "100\nПривет всем",
      "expected": "Привет всем"
     }
    ]
   },
   {
    "q": "Напишите команду, которая включает вебхук Telegram-бота.\n\nЧто нужно написать:\nОдну команду curl, которая вызывает метод setWebhook. Токен бота взять из переменной окружения TOKEN. Передать два параметра: url со значением https://shop.example.com/tg и secret_token со значением из переменной окружения SECRET.",
    "lang": "bash",
    "starter": "",
    "solution": "curl \"https://api.telegram.org/bot$TOKEN/setWebhook\" \\\n  -d url=https://shop.example.com/tg \\\n  -d secret_token=\"$SECRET\"",
    "method": "Слово bot пишется в адресе слитно с токеном. Переменные стоят в двойных кавычках: в одинарных оболочка их не подставит. Секрет Telegram будет присылать в заголовке X-Telegram-Bot-Api-Secret-Token.",
    "tests": [
     {
      "check": "cmds.some(c => c.name === \"curl\") && has(/https:\\/\\/api\\.telegram\\.org\\/bot\\$(\\{TOKEN\\}|TOKEN)\\/setWebhook/i) && !has(/'[^'\"]*\\$\\{?TOKEN/)",
      "label": "curl вызывает метод setWebhook с токеном из TOKEN"
     },
     {
      "check": "has(/url[\"'\\\\]*\\s*[=:]\\s*[\"'\\\\]*https(:\\/\\/|%3A%2F%2F)shop\\.example\\.com(\\/|%2F)tg(?![\\w\\/])/i)",
      "label": "Передан адрес url"
     },
     {
      "check": "has(/secret_token[\"'\\\\]*\\s*[=:]\\s*[\"'\\\\]*\\$(\\{SECRET\\}|SECRET\\b)/) && !has(/'[^'\"]*\\$\\{?SECRET/)",
      "label": "Передан secret_token из SECRET"
     }
    ]
   },
   {
    "q": "Обработайте запросы на вебхук Telegram: проверьте секретный заголовок и не выполняйте одно обновление дважды.\n\nВходные данные:\nПервая строка — ваш секрет. Вторая — число запросов n (от 1 до 100). Далее n строк «секрет update_id текст»; секрет равен «-», если заголовка нет, текст — одно слово.\n\nВыходные данные:\nДля каждого запроса одна строка: «403», если секрет не совпал; «200 повтор», если такое обновление уже обработано; иначе «200 текст». Запросы с неверным секретом не запоминаются.",
    "lang": "python",
    "starter": "",
    "solution": "import hmac\n\nsecret = input()\nseen = set()\nfor _ in range(int(input())):\n    got, number, text = input().split()\n    if not hmac.compare_digest(got.encode(), secret.encode()):\n        print(\"403\")\n    elif number in seen:\n        print(\"200 повтор\")\n    else:\n        seen.add(number)\n        print(\"200\", text)",
    "method": "На повтор отвечают 200, а не ошибкой: иначе Telegram пришлёт обновление ещё раз. Сначала проверяется секрет, и только потом запоминается номер. Иначе чужой запрос занял бы номер настоящего обновления.",
    "tests": [
     {
      "input": "s3cret-example\n4\ns3cret-example 10 привет\n- 11 взлом\ns3cret-example 10 привет\ns3cret-example 11 меню",
      "expected": "200 привет\n403\n200 повтор\n200 меню"
     },
     {
      "input": "abc\n2\nabd 1 x\nabcd 1 x",
      "expected": "403\n403"
     },
     {
      "input": "k\n3\nk 5 a\nk 4 b\nk 5 a",
      "expected": "200 a\n200 b\n200 повтор"
     }
    ]
   },
   {
    "q": "Разберите тело вебхука WhatsApp: письма от людей и статусы ваших сообщений.\n\nВходные данные:\nОдна строка — объект JSON: entry — список, в каждом changes — список, в каждом value, где могут быть списки messages и statuses. У сообщения есть id, type и from или, если телефон скрыт, from_user_id. У сообщения с type, равным text, текст лежит в text.body.\n\nВыходные данные:\nПо порядку для каждого value сначала строки сообщений, потом статусов. Сообщение: «от кого: текст», где вместо текста для других видов стоит «[type]». Статус: «id статус». Если не было ни сообщений, ни статусов, выведите «пусто».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nlines = []\nfor entry in json.loads(input()).get(\"entry\", []):\n    for change in entry.get(\"changes\", []):\n        value = change.get(\"value\", {})\n        for message in value.get(\"messages\", []):\n            who = message.get(\"from\") or message[\"from_user_id\"]\n            text = message[\"text\"][\"body\"] if message[\"type\"] == \"text\" else f\"[{message['type']}]\"\n            lines.append(f\"{who}: {text}\")\n        for status in value.get(\"statuses\", []):\n            lines.append(f\"{status['id']} {status['status']}\")\nprint(\"\\n\".join(lines) or \"пусто\")",
    "method": "Все уровни — списки, и в одном запросе может прийти несколько событий: взять только нулевой элемент значит терять сообщения. Поля берутся через get, потому что в одном событии есть только сообщения, в другом только статусы.",
    "tests": [
     {
      "input": "{\"entry\": [{\"changes\": [{\"value\": {\"messages\": [{\"from\": \"15550001234\", \"id\": \"wamid.1\", \"type\": \"text\", \"text\": {\"body\": \"Где заказ?\"}}]}}]}]}",
      "expected": "15550001234: Где заказ?"
     },
     {
      "input": "{\"entry\": [{\"changes\": [{\"value\": {\"statuses\": [{\"id\": \"wamid.0\", \"status\": \"delivered\"}]}}, {\"value\": {\"messages\": [{\"from_user_id\": \"US.77\", \"id\": \"wamid.2\", \"type\": \"image\", \"image\": {}}]}}]}]}",
      "expected": "wamid.0 delivered\nUS.77: [image]"
     },
     {
      "input": "{\"object\": \"whatsapp_business_account\", \"entry\": [{\"changes\": [{\"value\": {\"metadata\": {}}}]}]}",
      "expected": "пусто"
     }
    ]
   },
   {
    "q": "Проверьте подпись вебхука WhatsApp из заголовка X-Hub-Signature-256.\n\nВходные данные:\nПервая строка — секрет приложения. Вторая — значение заголовка или «-», если его нет. Третья — тело запроса, ровно как пришло.\n\nВыходные данные:\n«подпись верна», если заголовок начинается с «sha256=» и дальше стоит HMAC-SHA256 тела (в шестнадцатеричном виде маленькими буквами) с этим секретом. Иначе «отклонить».",
    "lang": "python",
    "starter": "",
    "solution": "import hashlib\nimport hmac\n\nsecret = input().encode()\nheader = input()\nbody = input().encode()\nexpected = \"sha256=\" + hmac.new(secret, body, hashlib.sha256).hexdigest()\nprint(\"подпись верна\" if hmac.compare_digest(header.encode(), expected.encode()) else \"отклонить\")",
    "method": "Подписано тело байт в байт, поэтому его нельзя сначала разобрать и собрать заново: лишний пробел изменит подпись. compare_digest сравнивает за одинаковое время и не подсказывает взломщику, сколько знаков он угадал.",
    "tests": [
     {
      "input": "app-secret-example\nsha256=6c957c4f986b25135337b7da0baf9a0341f32c395dec049e0fe15c294df2842b\n{\"object\":\"whatsapp_business_account\",\"entry\":[]}",
      "expected": "подпись верна"
     },
     {
      "input": "app-secret-example\nsha256=6c957c4f986b25135337b7da0baf9a0341f32c395dec049e0fe15c294df2842b\n{\"object\": \"whatsapp_business_account\", \"entry\": []}",
      "expected": "отклонить"
     },
     {
      "input": "demo\n4328f055ec19980951743e78544b572c45fa0b0cbb440b1de4a4b89ebd7cb909\n{\"text\":\"Привет\"}",
      "expected": "отклонить"
     }
    ]
   },
   {
    "q": "Решите, чем можно написать клиенту в WhatsApp: свободным текстом или только шаблоном. Окно открыто 24 часа после последнего сообщения клиента.\n\nВходные данные:\nПервая строка — число событий n (от 1 до 100). Далее n строк по порядку времени: «время in клиент» — клиент написал вам, или «время out клиент» — вы хотите написать клиенту. Время вида 2027-01-15T10:30.\n\nВыходные данные:\nДля каждого события out строка «клиент: текст» и сколько целых минут окну осталось, например «anna: текст 90», или «клиент: шаблон». Если прошло ровно 24 часа, окно уже закрыто. Ваши сообщения окно не продлевают.",
    "lang": "python",
    "starter": "",
    "solution": "from datetime import datetime, timedelta\n\nlast = {}\nfor _ in range(int(input())):\n    moment, direction, client = input().split()\n    now = datetime.fromisoformat(moment)\n    if direction == \"in\":\n        last[client] = now\n        continue\n    left = last[client] + timedelta(hours=24) - now if client in last else timedelta(0)\n    if left > timedelta(0):\n        print(f\"{client}: текст {int(left.total_seconds() // 60)}\")\n    else:\n        print(f\"{client}: шаблон\")",
    "method": "Хранить достаточно время последнего входящего сообщения каждого клиента. Клиент, который никогда не писал, получает только шаблон. Остаток времени полезен оператору: он видит, до какого часа можно отвечать.",
    "tests": [
     {
      "input": "3\n2027-01-15T10:00 in anna\n2027-01-15T12:30 out anna\n2027-01-16T10:00 out anna",
      "expected": "anna: текст 1290\nanna: шаблон"
     },
     {
      "input": "1\n2027-01-15T10:00 out oleg",
      "expected": "oleg: шаблон"
     },
     {
      "input": "4\n2027-01-15T10:00 in a\n2027-01-15T20:00 out a\n2027-01-16T09:00 in a\n2027-01-17T08:59 out a",
      "expected": "a: текст 840\na: текст 1"
     }
    ]
   },
   {
    "q": "Посчитайте, во что обойдётся рассылка SMS.\n\nВходные данные:\nПервая строка — цена одной части в копейках (целое, от 1 до 10000). Вторая — число получателей (целое, от 1 до 1000000). Третья — текст SMS (не пустой).\n\nВыходные данные:\nОдна строка: алфавит (GSM-7 или UCS-2), число частей и цена всей рассылки в рублях с двумя знаками после точки, через пробел. GSM-7 берём, если все символы текста — ASCII: одно SMS до 160 знаков, в составном по 153. Иначе UCS-2: до 70 и по 67, длина считается в единицах UTF-16 (эмодзи занимает две).",
    "lang": "python",
    "starter": "",
    "solution": "price = int(input())\npeople = int(input())\ntext = input()\nif text.isascii():\n    alphabet, one, many, size = \"GSM-7\", 160, 153, len(text)\nelse:\n    alphabet, one, many, size = \"UCS-2\", 70, 67, len(text.encode(\"utf-16-le\")) // 2\nparts = 1 if size <= one else (size + many - 1) // many\ntotal = price * parts * people\nprint(f\"{alphabet} {parts} {total // 100}.{total % 100:02d}\")",
    "method": "В составном SMS часть места занимает служебная отметка о порядке, поэтому помещается меньше. Деньги считаются в целых копейках. Настоящая таблица GSM-7 чуть сложнее: знаки вроде квадратных скобок занимают там два места.",
    "tests": [
     {
      "input": "350\n1000\nYour code is 4821",
      "expected": "GSM-7 1 3500.00"
     },
     {
      "input": "350\n2\nВаш заказ готов. Ждём вас сегодня до двадцати часов, адрес: улица Мира 5.",
      "expected": "UCS-2 2 14.00"
     },
     {
      "input": "199\n1\nHi 😀",
      "expected": "UCS-2 1 1.99"
     }
    ]
   },
   {
    "q": "Ведите стоп-лист почты: сервис присылает события, а вы решаете, кому ещё можно писать.\n\nВходные данные:\nПервая строка — адреса рассылки через пробел. Вторая — число событий n (от 0 до 200). Далее n строк «событие адрес», событие — одно из: delivered, hard_bounce, soft_bounce, complaint, unsubscribe. Регистр букв в адресах не важен.\n\nВыходные данные:\nСначала строка «писать: » и адреса из первой строки (в нижнем регистре, в прежнем порядке), которым можно писать, через пробел, или «никому». Затем «стоп: » и адреса стоп-листа по алфавиту через пробел или «пусто». В стоп-лист попадают после hard_bounce, complaint и unsubscribe, а также после трёх soft_bounce подряд; delivered обнуляет счёт мягких отказов.",
    "lang": "python",
    "starter": "",
    "solution": "addresses = input().lower().split()\nstop = set()\nsoft = {}\nfor _ in range(int(input())):\n    event, address = input().lower().split()\n    if event in (\"hard_bounce\", \"complaint\", \"unsubscribe\"):\n        stop.add(address)\n    elif event == \"delivered\":\n        soft[address] = 0\n    else:\n        soft[address] = soft.get(address, 0) + 1\n        if soft[address] == 3:\n            stop.add(address)\nprint(\"писать:\", \" \".join(a for a in addresses if a not in stop) or \"никому\")\nprint(\"стоп:\", \" \".join(sorted(stop)) or \"пусто\")",
    "method": "Мягкий отказ — временная беда, но три подряд обычно значат заброшенный ящик. Из стоп-листа адрес не выходит сам: даже если позже пришло delivered от старого письма, отписавшемуся человеку писать нельзя.",
    "tests": [
     {
      "input": "anna@example.com Oleg@example.com\n2\nhard_bounce oleg@example.com\ndelivered anna@example.com",
      "expected": "писать: anna@example.com\nстоп: oleg@example.com"
     },
     {
      "input": "a@example.com\n5\nsoft_bounce a@example.com\nsoft_bounce a@example.com\ndelivered a@example.com\nsoft_bounce a@example.com\nsoft_bounce a@example.com",
      "expected": "писать: a@example.com\nстоп: пусто"
     },
     {
      "input": "x@example.com y@example.com\n4\ncomplaint Y@example.com\nsoft_bounce x@example.com\nsoft_bounce x@example.com\nsoft_bounce x@example.com",
      "expected": "писать: никому\nстоп: x@example.com y@example.com"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему адрес запроса к Telegram Bot API нельзя писать в журнал?",
    "o": [
     "В нём видно имя получателя",
     "Он меняется после каждого вызова",
     "В нём стоит токен бота",
     "Он содержит текст сообщения"
    ],
    "a": 2,
    "e": "Токен — часть пути в адресе. Кто прочитает журнал, сможет управлять ботом."
   },
   {
    "q": "Что делает параметр offset в getUpdates?",
    "o": [
     "Подтверждает получение прежних обновлений",
     "Задаёт задержку перед ответом бота",
     "Ограничивает длину текста сообщений",
     "Выбирает чат, из которого читать"
    ],
    "a": 0,
    "e": "offset равен последнему update_id плюс один. Всё, что раньше, Telegram считает полученным и больше не присылает."
   },
   {
    "q": "Бот в режиме вебхука получил одно обновление дважды. Как правильно поступить?",
    "o": [
     "Ответить 409 и остановить работу бота",
     "Ответить 200 и не выполнять его ещё раз",
     "Выполнить его снова, раз оно пришло",
     "Удалить вебхук и перейти на опрос"
    ],
    "a": 1,
    "e": "Повторы — обычное дело. Их узнают по update_id, а ответ 200 прекращает дальнейшие попытки."
   },
   {
    "q": "Человек писал компании в WhatsApp три дня назад. Что ему можно отправить?",
    "o": [
     "Любой текст без ограничений",
     "Только картинку без подписи",
     "Только заранее одобренный шаблон",
     "Ничего, пока он не напишет"
    ],
    "a": 2,
    "e": "Окно свободной переписки длится 24 часа после последнего сообщения человека. Потом доступны шаблоны."
   },
   {
    "q": "По чему считают подпись X-Hub-Signature-256?",
    "o": [
     "По адресу и времени запроса",
     "По разобранному словарю с полями",
     "По сырому телу запроса",
     "По номеру телефона отправителя"
    ],
    "a": 2,
    "e": "HMAC берут от байтов тела. Если разобрать JSON и собрать снова, пробелы и порядок могут измениться."
   },
   {
    "q": "Что означает код 202 от почтового сервиса?",
    "o": [
     "Письмо уже прочитали",
     "Письмо попало в спам",
     "Письмо принято в очередь",
     "Адреса получателя не существует"
    ],
    "a": 2,
    "e": "Сервис взял письмо в работу. О доставке, отказе или жалобе сообщит отдельное событие вебхука."
   },
   {
    "q": "Что сделать с адресом после жёсткого отказа?",
    "o": [
     "Повторять отправку каждую минуту",
     "Внести в стоп-лист и больше не писать",
     "Отправить на него письмо покороче",
     "Сменить адрес отправителя и повторить"
    ],
    "a": 1,
    "e": "Жёсткий отказ значит, что ящика нет. Письма на мёртвые адреса портят репутацию отправителя."
   },
   {
    "q": "Для чего нужна запись DKIM?",
    "o": [
     "Она шифрует содержимое письма целиком",
     "Получатель проверяет по ней подпись письма",
     "Она ускоряет доставку письма по сети",
     "Она хранит список адресов получателей"
    ],
    "a": 1,
    "e": "В DNS лежит открытый ключ домена. Им проверяют, что письмо подписал владелец домена и текст не изменили."
   },
   {
    "q": "В английское SMS из 100 знаков добавили одну русскую букву. Что изменится?",
    "o": [
     "Русская буква просто исчезнет из текста",
     "Ничего, предел остаётся 160 знаков",
     "Оператор полностью отклонит сообщение",
     "Текст займёт две части вместо одной"
    ],
    "a": 3,
    "e": "Всё сообщение перейдёт в UCS-2, где в одну часть входит 70 знаков, а в составную — по 67."
   },
   {
    "q": "Как защитить форму «прислать код по SMS» от накрутки?",
    "o": [
     "Отправлять один и тот же код всем",
     "Ограничить число запросов по номеру и адресу",
     "Сделать код длиннее тридцати знаков",
     "Показывать код прямо на странице"
    ],
    "a": 1,
    "e": "Без ограничений мошенники закажут тысячи SMS на платные номера за ваш счёт."
   }
  ]
 },
 {
  "id": "ap-5-2",
  "body": "## Два больших семейства\nМагазину нужно выгрузить заказы в таблицу, положить отчёт на диск, узнать просмотры своих роликов и опубликовать новость на странице. Для этого хватит двух семейств API: **Google** (Таблицы, Диск, Gmail, YouTube) и **Meta** (Facebook, Instagram).\n\nЗапросы в них обычные: адрес, токен, JSON. Трудность в другом — в правах доступа, квотах и проверке приложения. Поэтому в каждом разделе ниже три вопроса: чем войти, что вызвать и во что упрётесь.\n\n> Версии, цены и лимиты проверены по документации на начало 2027 года. Перед запуском сверьтесь с ней ещё раз.\n\n## Google APIs: одна дверь ко всем сервисам\nНачало всегда одинаковое. В консоли Google Cloud создают **проект** и включают в нём нужные API: выключенный API отвечает `403`. Затем создают доступ. Его виды отличаются тем, **чьи** данные нужны:\n- **Ключ API** — открытые данные, например ролики YouTube. Ключ говорит, какой проект спрашивает, но не даёт войти ни в чей аккаунт.\n- **OAuth 2.0** — данные живого человека: его почта, его диск. Человек видит окно согласия и разрешает список прав.\n- **Сервисный аккаунт** — робот со своим адресом почты. Чтобы он увидел таблицу, её открывают для этого адреса кнопкой «Поделиться», как для коллеги.\n\nКлюч передают в заголовке `X-Goog-Api-Key`, токен — в `Authorization: Bearer`. Оба способа лучше параметра `key` в адресе, потому что адреса попадают в журналы.\n\n### Права и сроки\nКаждое право (scope) — это адрес. Просите самое узкое:\n```text\nhttps://www.googleapis.com/auth/spreadsheets.readonly   только читать таблицы\nhttps://www.googleapis.com/auth/drive.file              только файлы, созданные или открытые этим приложением\nhttps://www.googleapis.com/auth/gmail.send              только отправлять письма\nhttps://www.googleapis.com/auth/youtube.readonly        только читать данные канала\n```\nПолный доступ к почте или диску считается особо опасным, и приложение ждёт долгая проверка.\n\nТокен доступа живёт около часа. Дальше берут новый по refresh-токену. Частая ловушка: пока приложение в режиме **Testing**, refresh-токен перестаёт работать через 7 дней. «Неделю всё работало, а потом `invalid_grant`» — это оно.\n\nСервисный аккаунт входит без человека. Программа подписывает закрытым ключом короткий JWT и меняет его на токен:\n```text\nPOST https://oauth2.googleapis.com/token\ngrant_type=urn:ietf:params:oauth:grant-type:jwt-bearer\nassertion=<JWT с полями iss, scope, aud, iat, exp>\n```\nСрок `exp` — не больше часа, подпись только RS256. Писать это руками не нужно: есть библиотека `google-auth`. Файл с закрытым ключом берегите как пароль, а на серверах Google Cloud обходитесь вообще без файла.\n\n### Общие правила Google\nСписки приходят страницами: в ответе есть `nextPageToken`, его передают в следующий запрос как `pageToken`. Параметр `fields` оставляет в ответе только нужные поля. Ошибка выглядит так:\n```text\n{\"error\": {\"code\": 403, \"message\": \"…\", \"errors\": [{\"reason\": \"rateLimitExceeded\"}]}}\n```\nКод `403` у Google бывает двух видов. При `rateLimitExceeded` и `userRateLimitExceeded` надо подождать и повторить, при `insufficientPermissions` повтор бесполезен. Поэтому смотрят не только на код, но и на `reason`.\n\n## Google Sheets API\nТаблицу узнают по длинному номеру из её адреса, а место в ней — по записи **A1**: `Заказы!A2:C10`. Имя листа с пробелом берут в апострофы: `'Заказы 2027'!A2:C10`.\n```python\nimport json\nfrom urllib.parse import quote\n\nSHEET = \"https://sheets.googleapis.com/v4/spreadsheets\"\n\ndef append_request(spreadsheet_id, sheet, rows):\n    place = quote(f\"'{sheet}'!A1\", safe=\"\")\n    url = f\"{SHEET}/{spreadsheet_id}/values/{place}:append?valueInputOption=RAW\"\n    return url, {\"values\": rows}\n\nurl, body = append_request(\"ID_ТАБЛИЦЫ\", \"Orders 2027\", [[1058, \"Аня\", 1500]])\nprint(url.split(\"/values/\")[1])    # %27Orders%202027%27%21A1:append?valueInputOption=RAW\nprint(json.dumps(body, ensure_ascii=False))     # {\"values\": [[1058, \"Аня\", 1500]]}\n```\nЧетыре главных действия: `values.get` читает, `values.update` заменяет, `values.append` дописывает снизу, `values.batchUpdate` меняет много мест за один запрос.\n\nПараметр `valueInputOption` решает, как понять написанное. `RAW` сохраняет как есть. `USER_ENTERED` ведёт себя так, будто текст ввёл человек: «1/2» станет датой, а строка со знаком «=» — формулой. Данные от посетителей пишите только через `RAW`. Иначе кто-нибудь назовётся формулой, которая отправит содержимое таблицы на чужой сайт.\n\nПри чтении есть сюрприз: пустые ячейки в конце строки не присылают. Строки выходят разной длины, и их надо дополнять:\n```python\nanswer = {\"values\": [[\"номер\", \"имя\", \"телефон\"], [\"7\", \"Аня\", \"+1555\"], [\"8\", \"Олег\"]]}\nhead, *rows = answer[\"values\"]\nfor row in rows:\n    row += [\"\"] * (len(head) - len(row))\n    print(dict(zip(head, row)))\n# {'номер': '7', 'имя': 'Аня', 'телефон': '+1555'}\n# {'номер': '8', 'имя': 'Олег', 'телефон': ''}\n```\nЛимиты: 300 чтений и 300 записей в минуту на проект, по 60 на человека. Превысили — `429`. Пакетный запрос считается за один, поэтому сто ячеек меняют одним `batchUpdate`, а не сотней `update`.\n\nТаблица — не база данных. Для учёта заказов она медленна и не защищает от одновременных правок. Зато это отличный отчёт для людей.\n\n## Google Drive API\nФайл на Диске узнают по `id`, а не по имени: одинаковых имён может быть много. Папка — тоже файл, только с особым видом `application/vnd.google-apps.folder`. Ищут параметром `q`:\n```python\ndef files_in(folder_id, name_part):\n    safe = name_part.replace(\"\\\\\", \"\\\\\\\\\").replace(\"'\", \"\\\\'\")\n    return f\"'{folder_id}' in parents and name contains '{safe}' and trashed = false\"\n\nprint(files_in(\"FOLDER1\", \"отчёт\"))\n# 'FOLDER1' in parents and name contains 'отчёт' and trashed = false\nprint(files_in(\"FOLDER1\", \"Anna's\"))\n# 'FOLDER1' in parents and name contains 'Anna\\'s' and trashed = false\n```\nАпостроф в чужом тексте экранируют обратной чертой. Без этого посетитель сможет дописать в поиск своё условие. Вы уже видели такую беду в SQL.\n\nЗабыли `trashed = false` — получите и файлы из корзины. Ответ по умолчанию скупой, поэтому поля называют сами: `fields=nextPageToken,files(id,name,size)`.\n\n- Обычный файл скачивают запросом `files.get` с параметром `alt=media`.\n- У Документа Google нет готового содержимого, его превращают: `files.export` с `mimeType=application/pdf`.\n- Загрузка идёт на отдельный адрес `https://www.googleapis.com/upload/drive/v3/files`. Большие файлы грузят способом `resumable`: после обрыва он продолжает с того же места.\n\nКвота считается в единицах: чтение файла — 5, список — 100, изменение — 50, скачивание через `files.download` — 200. На человека в минуту даётся 325 000 единиц. Загрузить за сутки можно до 750 ГБ.\n\n## Gmail API\nОн работает с ящиком конкретного человека: читает, ставит метки, отправляет от его имени. Для рассылок магазина он не годится, для них есть почтовые сервисы из прошлого урока.\n\nПисьмо собирают знакомым классом `EmailMessage`, а потом всё целиком кодируют в **base64url**. Это base64, где вместо `+` и `/` стоят `-` и `_`:\n```python\nimport base64\nfrom email.message import EmailMessage\n\nletter = EmailMessage()\nletter[\"To\"] = \"anna@example.com\"\nletter[\"Subject\"] = \"Order 1058\"\nletter.set_content(\"Ready!\")\nraw = base64.urlsafe_b64encode(letter.as_bytes()).decode()\nprint({\"raw\": raw[:24] + \"...\"})      # {'raw': 'VG86IGFubmFAZXhhbXBsZS5j...'}\n```\nТело отправляют на `POST https://gmail.googleapis.com/gmail/v1/users/me/messages/send`. Слово `me` означает «тот, чей токен».\n\nС чтением два сюрприза. Первый: список `messages.list` отдаёт только номера писем, а само письмо берут отдельным запросом. Второй: письмо — дерево. Текст может лежать во вложенных `parts`, и части обходят рекурсией.\n\nКвота — 6000 единиц в минуту на человека. Отправка стоит 100, список — 5, письмо — 20, а с `format=full` — 60.\n\n## YouTube Data API\nОткрытые данные читают с ключом API, а загрузка роликов и правки требуют OAuth:\n```bash\ncurl -G \"https://www.googleapis.com/youtube/v3/videos\" \\\n  -H \"X-Goog-Api-Key: $YT_KEY\" \\\n  -d part=snippet,statistics \\\n  -d id=VIDEO_ID_1,VIDEO_ID_2\n```\nПараметр `part` обязателен: он называет нужные куски. `snippet` — название и описание, `statistics` — счётчики, `contentDetails` — длительность. В `id` помещается до 50 роликов через запятую, и стоит это как один.\n\nКвота YouTube самая тесная. На проект в сутки даётся:\n- 10 000 единиц на всё обычное: чтение — 1 единица, изменение или удаление — 50;\n- отдельно 100 вызовов поиска `search.list`;\n- отдельно 100 загрузок `videos.insert`.\n\nДаже ошибочный запрос стоит хотя бы единицу. Обновляются квоты в полночь по тихоокеанскому времени. Поэтому поиск не вызывают на каждого посетителя, а ответы кешируют. Свои ролики берут вообще без поиска: в `channels.list` указан плейлист загрузок, и его читает `playlistItems.list` за 1 единицу.\n\nСчётчики приходят **строками**: `\"viewCount\": \"1520\"`. А длительность записана по ISO 8601: `PT1H2M3S` — час, две минуты и три секунды.\n\n## Facebook Graph API\nGraph API видит Facebook как сеть: **узлы** (страница, публикация, фото), **связи** между ними (`feed`, `comments`) и **поля**. Адрес читается сам:\n```text\nGET  https://graph.facebook.com/v27.0/<ID_СТРАНИЦЫ>?fields=name,followers_count\nGET  https://graph.facebook.com/v27.0/<ID_СТРАНИЦЫ>/feed?fields=message,created_time&limit=25\nPOST https://graph.facebook.com/v27.0/<ID_СТРАНИЦЫ>/feed      message=Мы открылись!\n```\nПоля надо перечислять: без `fields` приходит минимум. Версию всегда пишите в адресе. Каждая работает не меньше двух лет, а потом запросы к ней молча уходят на более новую, и ответы могут измениться. Запишите срок своей версии в календарь.\n\n### Какой токен нужен\n- **Токен человека** после входа живёт несколько часов. Сервер меняет его на долгий, примерно на 60 дней.\n- **Токен страницы** получают из `/me/accounts` с долгим токеном человека. Постоянного срока у него нет, но он умрёт, если человек сменит пароль или потеряет права на страницу.\n\nПубликовать можно только от имени **страницы**, с правом `pages_manage_posts`. Писать в личную ленту человека API не даёт. Отложенную запись создают с `published=false` и `scheduled_publish_time` — от 10 минут до 30 дней вперёд.\n\nПока приложением пользуется ваша команда, всё работает сразу. Чтобы работать с чужими страницами, нужны App Review и подтверждение компании. Закладывайте на это недели.\n\nУкраденный токен опасен, поэтому к запросам с сервера добавляют доказательство, что вы знаете секрет приложения. Это HMAC от токена:\n```python\nimport hashlib\nimport hmac\n\ndef appsecret_proof(token, app_secret):\n    return hmac.new(app_secret.encode(), token.encode(), hashlib.sha256).hexdigest()\n\nprint(appsecret_proof(\"TEST_TOKEN\", \"TEST_SECRET\")[:16])     # c50620e96e6bae5b\n```\nВ настройках приложения можно потребовать `appsecret_proof` всегда. Тогда один токен без секрета бесполезен.\n\n### Ошибки и лимиты\nУ ошибок Meta свой код внутри тела, и решает именно он:\n```text\n{\"error\": {\"message\": \"…\", \"type\": \"OAuthException\", \"code\": 190, \"fbtrace_id\": \"…\"}}\n```\n- `1` и `2` — временный сбой, повторить позже;\n- `4`, `17`, `32`, `613` — слишком часто, надо остановиться и подождать;\n- `10` и от `200` до `299` — нет нужного права;\n- `190` — токен умер, нужен новый вход.\n\nЛимит приложения за час — 200 вызовов, умноженные на число активных пользователей за день. Сколько израсходовано, пишут в заголовке `X-App-Usage` в процентах: `{\"call_count\": 85, \"total_time\": 20, \"total_cputime\": 15}`. Замедляйтесь уже на 80: вызовы после отказа только продлевают ожидание.\n\n## Instagram API\nAPI открыт лишь для **профессиональных** аккаунтов (компания или автор). Старый API для личных аккаунтов закрыт. Входов два: через Instagram, тогда адрес `graph.instagram.com`, или через Facebook со связанной страницей, тогда `graph.facebook.com`.\n\nПубликация идёт в три шага, потому что Meta сама скачивает картинку по вашей ссылке:\n- `POST /<IG_ID>/media` с `image_url` и `caption` — создать **контейнер**, получить его номер;\n- `GET /<КОНТЕЙНЕР>?fields=status_code` — дождаться `FINISHED`;\n- `POST /<IG_ID>/media_publish` с `creation_id` — опубликовать.\n\nСостояния контейнера: `IN_PROGRESS`, `FINISHED`, `PUBLISHED`, `ERROR` и `EXPIRED`. Последнее значит, что прошли сутки, а его так и не опубликовали. Проверяйте состояние раз в минуту и не дольше пяти минут:\n```python\ndef wait_ready(check, sleep, tries=5):\n    for _ in range(tries):\n        status = check()\n        if status == \"FINISHED\":\n            return True\n        if status in (\"ERROR\", \"EXPIRED\"):\n            raise RuntimeError(f\"контейнер: {status}\")\n        sleep(60)\n    return False\n\nanswers = iter([\"IN_PROGRESS\", \"IN_PROGRESS\", \"FINISHED\"])\nprint(wait_ready(lambda: next(answers), lambda seconds: print(\"ждём\", seconds)))\n# ждём 60\n# ждём 60\n# True\n```\nСсылка на картинку должна открываться без входа, формат — только JPEG. За любые 24 часа можно опубликовать через API до 100 записей, карусель считается за одну. Долгий токен Instagram живёт 60 дней. Его продлевают запросом `refresh_access_token`, пока он ещё жив: истёкший оживить нельзя.\n\n## Типичные ошибки\n- Просят полный доступ к Диску, хотя хватает `drive.file`.\n- Забывают открыть таблицу для адреса сервисного аккаунта и получают `403` или `404`.\n- Вызывают `search.list` на каждый показ страницы, и к обеду поиска больше нет.\n- Повторяют любой `403`, не читая причину.\n- Не следят за сроком версии Graph API и за сроком токенов.\n- Хранят токены клиентов открытым текстом. Это чужие ключи, их шифруют.\n\n## Итоги\n- Google: ключ — для открытых данных, OAuth — для данных человека, сервисный аккаунт — для робота.\n- Таблицы: запись A1, `RAW` для чужих данных, пакетные запросы.\n- Диск: номер вместо имени, `q`, `fields`, экранирование апострофа.\n- Gmail: письмо целиком в base64url, при чтении — дерево частей.\n- YouTube: 10 000 единиц в сутки и отдельно 100 поисков.\n- Meta: версия в адресе, токен страницы, код ошибки внутри тела, `X-App-Usage`.\n- Instagram: контейнер, ожидание, публикация.",
  "tasks": [
   {
    "q": "YouTube вернул длительность ролика в виде PT1H2M3S. Покажите её так, как на сайте.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20). Далее n строк с длительностью: буквы PT, затем могут идти часы с буквой H, минуты с буквой M и секунды с буквой S. Часть, равная нулю, может быть пропущена.\n\nВыходные данные:\nДля каждой строки: «часы:минуты:секунды», если часов не ноль, иначе «минуты:секунды». Секунды всегда из двух цифр. Минуты из двух цифр только тогда, когда показаны часы.",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nfor _ in range(int(input())):\n    parts = re.fullmatch(r\"PT(?:(\\d+)H)?(?:(\\d+)M)?(?:(\\d+)S)?\", input()).groups()\n    hours, minutes, seconds = (int(part or 0) for part in parts)\n    if hours:\n        print(f\"{hours}:{minutes:02}:{seconds:02}\")\n    else:\n        print(f\"{minutes}:{seconds:02}\")",
    "method": "Каждая часть необязательна, поэтому в выражении у каждой стоит знак «?». Пропущенная группа даёт None, и запись «part or 0» превращает её в ноль. Формат :02 дописывает ведущий ноль.",
    "tests": [
     {
      "input": "3\nPT1H2M3S\nPT4M13S\nPT45S",
      "expected": "1:02:03\n4:13\n0:45"
     },
     {
      "input": "2\nPT2H\nPT10M",
      "expected": "2:00:00\n10:00"
     },
     {
      "input": "1\nPT0S",
      "expected": "0:00"
     }
    ]
   },
   {
    "q": "Подберите вид доступа к Google для четырёх случаев. Возможные ответы: key (ключ API), oauth (вход человека), service (сервисный аккаунт), smtp (Google API не нужен, подойдёт почтовый сервис). Каждый подходит ровно один раз.\n\n1. Ночная программа без людей дописывает строки в таблицу вашей же компании.\n2. Сайт показывает число просмотров открытых роликов.\n3. Приложение ищет счета в почте клиента, который сам это разрешил.\n4. Магазин рассылает скидки двадцати тысячам покупателей.\n\nЧто нужно написать:\nЧетыре строки вида «номер ответ», например «5 password».",
    "lang": "text",
    "starter": "",
    "solution": "1 service\n2 key\n3 oauth\n4 smtp",
    "method": "Спросите себя, чьи это данные. Свои данные и никого рядом — сервисный аккаунт. Открытые данные — ключ. Данные другого человека — только с его согласия через OAuth. А массовые рассылки через Gmail API упрутся в ограничения ящика.",
    "tests": [
     {
      "check": "has(/^1\\s*[-–—:.)]?\\s*service\\.?$/im)",
      "label": "Случай 1"
     },
     {
      "check": "has(/^2\\s*[-–—:.)]?\\s*key\\.?$/im) && has(/^3\\s*[-–—:.)]?\\s*oauth\\.?$/im)",
      "label": "Случаи 2 и 3"
     },
     {
      "check": "has(/^4\\s*[-–—:.)]?\\s*smtp\\.?$/im)",
      "label": "Случай 4"
     }
    ]
   },
   {
    "q": "Составьте адрес области таблицы в записи A1. Столбцы после Z называются AA, AB и так далее.\n\nВходные данные:\nПервая строка — имя листа. Вторая — четыре целых числа через пробел: первая строка, первый столбец, число строк и число столбцов (всё от 1; номер последнего столбца не больше 702).\n\nВыходные данные:\nОдна строка: имя листа, знак «!» и область, например Лист1!A2:C5. Если в имени есть что-то кроме букв, цифр и знака подчёркивания, имя берётся в апострофы, а апострофы внутри имени удваиваются.",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\ndef letters(number):\n    name = \"\"\n    while number:\n        number, rest = divmod(number - 1, 26)\n        name = chr(ord(\"A\") + rest) + name\n    return name\n\nsheet = input()\nrow, column, height, width = map(int, input().split())\nif not re.fullmatch(r\"\\w+\", sheet):\n    sheet = \"'\" + sheet.replace(\"'\", \"''\") + \"'\"\nprint(f\"{sheet}!{letters(column)}{row}:{letters(column + width - 1)}{row + height - 1}\")",
    "method": "В буквенной записи нет нуля, поэтому перед делением вычитают единицу: без этого вместо Z получилась бы чепуха. Последний столбец равен «первый плюс ширина минус один» — здесь легко ошибиться на единицу.",
    "tests": [
     {
      "input": "Заказы\n2 1 9 3",
      "expected": "Заказы!A2:C10"
     },
     {
      "input": "Заказы 2027\n1 26 1 2",
      "expected": "'Заказы 2027'!Z1:AA1"
     },
     {
      "input": "Anna's list\n5 702 1 1",
      "expected": "'Anna''s list'!ZZ5:ZZ5"
     }
    ]
   },
   {
    "q": "Соберите условие поиска q для Google Drive. Чужой текст в нём должен быть обезврежен.\n\nВходные данные:\nТри строки: id папки или «-», если папка не важна; часть имени или «-»; вид файла: folder (только папки), pdf (только PDF) или any (любой).\n\nВыходные данные:\nОдна строка: условия через « and » в таком порядке: 'ID' in parents; name contains 'ТЕКСТ'; mimeType = 'ВИД' (application/vnd.google-apps.folder или application/pdf); trashed = false. Ненужные условия пропускаются, последнее есть всегда. В тексте имени сначала каждая обратная черта удваивается, затем перед каждым апострофом ставится обратная черта.",
    "lang": "python",
    "starter": "",
    "solution": "folder, text, kind = input(), input(), input()\nkinds = {\"folder\": \"application/vnd.google-apps.folder\", \"pdf\": \"application/pdf\"}\nparts = []\nif folder != \"-\":\n    parts.append(f\"'{folder}' in parents\")\nif text != \"-\":\n    safe = text.replace(\"\\\\\", \"\\\\\\\\\").replace(\"'\", \"\\\\'\")\n    parts.append(f\"name contains '{safe}'\")\nif kind in kinds:\n    parts.append(f\"mimeType = '{kinds[kind]}'\")\nparts.append(\"trashed = false\")\nprint(\" and \".join(parts))",
    "method": "Порядок замен важен: если сначала экранировать апостроф, вторая замена удвоит и новую черту, и защита сломается. В третьем примере посетитель пытается дописать своё условие, но весь его текст остаётся внутри апострофов.",
    "tests": [
     {
      "input": "FOLDER1\nотчёт\npdf",
      "expected": "'FOLDER1' in parents and name contains 'отчёт' and mimeType = 'application/pdf' and trashed = false"
     },
     {
      "input": "-\n-\nany",
      "expected": "trashed = false"
     },
     {
      "input": "-\nx' or name contains '\nfolder",
      "expected": "name contains 'x\\' or name contains \\'' and mimeType = 'application/vnd.google-apps.folder' and trashed = false"
     }
    ]
   },
   {
    "q": "Узнайте названия и счётчики двух роликов YouTube одним запросом.\n\nЧто нужно написать:\nОдну команду curl к https://www.googleapis.com/youtube/v3/videos методом GET. Параметр part просит snippet и statistics, параметр id содержит два ролика: abc111 и abc222. Ключ взять из переменной окружения YT_KEY и передать в заголовке X-Goog-Api-Key.",
    "lang": "bash",
    "starter": "curl https://www.googleapis.com/youtube/v3/videos",
    "solution": "curl -G \"https://www.googleapis.com/youtube/v3/videos\" \\\n  -H \"X-Goog-Api-Key: $YT_KEY\" \\\n  -d part=snippet,statistics \\\n  -d id=abc111,abc222",
    "method": "Ключ -G превращает данные из -d в параметры адреса, и запрос остаётся GET. Два ролика в одном id стоят одну единицу квоты, а два отдельных запроса — две. Заголовок взят в двойные кавычки: в одинарных переменная не подставится.",
    "tests": [
     {
      "check": "cmds.length === 1 && cmd(\"curl\", c => c.words.some(w => /^(--url=)?https:\\/\\/www\\.googleapis\\.com\\/youtube\\/v3\\/videos(\\?\\S*)?$/.test(w)) && (c.words.some(w => /^-[sSikLgfv]*G$/.test(w) || w === \"--get\") || !c.words.some(w => /^(-d|--data)/.test(w))) && !/(^| )(-X|--request)(?![ =]?GET\\b)/.test(c.text))",
      "label": "Запрос GET на адрес videos"
     },
     {
      "check": "cmd(\"curl\", c => { const all = c.words.flatMap(w => w.replace(/^(-d|--data(-urlencode|-raw)?=)/, \"\").replace(/^https:[^?]*\\?/, \"\").split(\"&\")).map(w => w.replace(/%2C/gi, \",\")); return all.some(p => p === \"part=snippet,statistics\" || p === \"part=statistics,snippet\") && all.some(p => p === \"id=abc111,abc222\" || p === \"id=abc222,abc111\") && (!/\\?[^\\s\"']*&/.test(code) || /([\"'])https:[^\"']*&[^\"']*\\1/.test(code)); })",
      "label": "Параметры part и id с двумя значениями"
     },
     {
      "check": "cmd(\"curl\", c => c.words.some((w, i) => /^(-H|--header=)?\\s*x-goog-api-key:\\s*\\$(YT_KEY|\\{YT_KEY\\})$/i.test(w) && (/^(-H|--header)/.test(w) || /^(-H|--header)$/.test(c.words[i - 1])))) && !/'[^'\"]*YT_KEY/.test(code)",
      "label": "Ключ из переменной в заголовке"
     }
    ]
   },
   {
    "q": "Найдите в письме Gmail обычный текст. Письмо — дерево частей, содержимое закодировано в base64url.\n\nВходные данные:\nОдна строка — объект JSON, корневая часть письма. У части есть mimeType, может быть body.data (текст UTF-8 в base64url, знаков «=» в конце может не быть) и parts — список вложенных частей.\n\nВыходные данные:\nТекст первой части вида text/plain, у которой есть body.data. Обход: сначала сама часть, затем её вложенные части по порядку, каждая со всем содержимым. Если такой части нет, выведите «текста нет».",
    "lang": "python",
    "starter": "",
    "solution": "import base64\nimport json\n\ndef find(part):\n    data = part.get(\"body\", {}).get(\"data\")\n    if part[\"mimeType\"] == \"text/plain\" and data:\n        return base64.urlsafe_b64decode(data + \"=\" * (-len(data) % 4)).decode()\n    for child in part.get(\"parts\", []):\n        text = find(child)\n        if text is not None:\n            return text\n    return None\n\ntext = find(json.loads(input()))\nprint(\"текста нет\" if text is None else text)",
    "method": "Глубина дерева заранее неизвестна, поэтому функция вызывает саму себя. Выражение -len(data) % 4 считает, сколько знаков «=» не хватает до длины, кратной четырём. Нельзя искать текст только на первом уровне: у писем с вложением он лежит глубже.",
    "tests": [
     {
      "input": "{\"mimeType\": \"text/plain\", \"body\": {\"data\": \"0JfQsNC60LDQtyDQs9C-0YLQvtCy\"}}",
      "expected": "Заказ готов"
     },
     {
      "input": "{\"mimeType\": \"multipart/mixed\", \"parts\": [{\"mimeType\": \"multipart/alternative\", \"parts\": [{\"mimeType\": \"text/html\", \"body\": {\"data\": \"PGI-SGk8L2I-\"}}, {\"mimeType\": \"text/plain\", \"body\": {\"data\": \"SGk\"}}]}, {\"mimeType\": \"application/pdf\", \"body\": {\"size\": 900}}]}",
      "expected": "Hi"
     },
     {
      "input": "{\"mimeType\": \"multipart/alternative\", \"parts\": [{\"mimeType\": \"text/html\", \"body\": {\"data\": \"PGI-SGk8L2I-\"}}]}",
      "expected": "текста нет"
     }
    ]
   },
   {
    "q": "Посчитайте суточный расход квоты YouTube и найдите первый запрос, который не пройдёт. На день даётся 10000 единиц, 100 поисков и 100 загрузок. У поисков и загрузок свои счётчики, единиц они не тратят.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 50). Далее n строк «метод количество»: сколько раз подряд вызван метод (от 1 до 20000). Методы: search.list; videos.insert; любой другой с окончанием .list стоит 1 единицу, остальные — 50 единиц.\n\nВыходные данные:\nЕсли всё поместилось, три строки: «единицы A», «поиск B», «загрузки C» — сколько израсходовано. Иначе одна строка «отказ: метод, вызов K», где K — номер первого не поместившегося вызова внутри своей строки, считая с 1.",
    "lang": "python",
    "starter": "",
    "solution": "LIMITS = {\"единицы\": 10000, \"поиск\": 100, \"загрузки\": 100}\nSPECIAL = {\"search.list\": \"поиск\", \"videos.insert\": \"загрузки\"}\nspent = dict.fromkeys(LIMITS, 0)\nrefused = None\nfor _ in range(int(input())):\n    method, count = input().split()\n    count = int(count)\n    bucket = SPECIAL.get(method, \"единицы\")\n    cost = 1 if method in SPECIAL or method.endswith(\".list\") else 50\n    fits = (LIMITS[bucket] - spent[bucket]) // cost\n    if fits < count:\n        refused = f\"отказ: {method}, вызов {fits + 1}\"\n        break\n    spent[bucket] += count * cost\nif refused:\n    print(refused)\nelse:\n    for bucket, value in spent.items():\n        print(bucket, value)",
    "method": "Сколько ещё вызовов поместится, показывает целочисленное деление остатка на цену, цикл по одному вызову не нужен. Три счётчика независимы: закончившийся поиск не мешает читать ролики.",
    "tests": [
     {
      "input": "4\nvideos.list 300\nsearch.list 40\nplaylists.update 10\nvideos.insert 2",
      "expected": "единицы 800\nпоиск 40\nзагрузки 2"
     },
     {
      "input": "3\nchannels.list 9930\nvideos.update 2\nsearch.list 5",
      "expected": "отказ: videos.update, вызов 2"
     },
     {
      "input": "2\nsearch.list 60\nsearch.list 41",
      "expected": "отказ: search.list, вызов 41"
     }
    ]
   },
   {
    "q": "Решите, что делать после ответа Graph API. Код HTTP у разных ошибок одинаковый, поэтому смотрите на код внутри тела и на заголовок X-App-Usage.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20). Далее по две строки на ответ: тело (объект JSON, при ошибке есть error.code) и значение X-App-Usage (объект JSON с числами процентов) или «-», если заголовка нет.\n\nВыходные данные:\nДля каждого ответа одна строка. Ошибка: коды 1 и 2 — «повторить»; 4, 17, 32 и 613 — «остановиться»; 190 — «новый вход»; 10 и от 200 до 299 — «нет права»; другие — «исправить запрос». Ответ без ошибки: «замедлиться», если хотя бы один процент не меньше 80, иначе «дальше».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ndef decide(body, usage):\n    if \"error\" in body:\n        code = body[\"error\"][\"code\"]\n        if code in (1, 2):\n            return \"повторить\"\n        if code in (4, 17, 32, 613):\n            return \"остановиться\"\n        if code == 190:\n            return \"новый вход\"\n        if code == 10 or 200 <= code <= 299:\n            return \"нет права\"\n        return \"исправить запрос\"\n    return \"замедлиться\" if max(usage.values(), default=0) >= 80 else \"дальше\"\n\nfor _ in range(int(input())):\n    body = json.loads(input())\n    line = input()\n    print(decide(body, {} if line == \"-\" else json.loads(line)))",
    "method": "Смотреть надо на все три процента: запросов может быть мало, но тяжёлых, и тогда первым кончится время. Значение default=0 спасает max от пустого словаря, когда заголовка нет.",
    "tests": [
     {
      "input": "4\n{\"error\": {\"code\": 190, \"message\": \"expired\"}}\n-\n{\"id\": \"1_2\"}\n{\"call_count\": 12, \"total_time\": 91, \"total_cputime\": 5}\n{\"error\": {\"code\": 4, \"message\": \"limit\"}}\n{\"call_count\": 100, \"total_time\": 20, \"total_cputime\": 5}\n{\"data\": []}\n{\"call_count\": 79, \"total_time\": 1, \"total_cputime\": 1}",
      "expected": "новый вход\nзамедлиться\nостановиться\nдальше"
     },
     {
      "input": "3\n{\"error\": {\"code\": 200, \"message\": \"permission\"}}\n-\n{\"error\": {\"code\": 2, \"message\": \"service\"}}\n-\n{\"error\": {\"code\": 100, \"message\": \"parameter\"}}\n-",
      "expected": "нет права\nповторить\nисправить запрос"
     },
     {
      "input": "2\n{\"id\": \"9\"}\n-\n{\"id\": \"9\"}\n{\"call_count\": 80, \"total_time\": 0, \"total_cputime\": 0}",
      "expected": "дальше\nзамедлиться"
     }
    ]
   },
   {
    "q": "Проведите публикацию в Instagram: контейнер создан, нужно дождаться готовности и опубликовать. Состояние спрашивают в минуты 0, 1, 2, 3 и 4, не больше пяти раз.\n\nВходные данные:\nПервая строка — сколько записей уже опубликовано через API за последние 24 часа (от 0 до 100). Вторая — состояния контейнера через пробел в том порядке, в каком их вернёт сервер (от 1 до 10 слов: IN_PROGRESS, FINISHED, ERROR, EXPIRED, PUBLISHED). Если ответы кончились, дальше повторяется последний.\n\nВыходные данные:\nЕсли опубликовано уже 100, одна строка «лимит», состояние не спрашивают. Иначе на каждую проверку строка «минута M: СОСТОЯНИЕ», а в конце итог: «опубликовать» при FINISHED, «уже опубликовано» при PUBLISHED, «создать заново» при ERROR или EXPIRED, «проверить позже», если за пять проверок всё ещё IN_PROGRESS.",
    "lang": "python",
    "starter": "",
    "solution": "used = int(input())\nanswers = input().split()\nresults = {\"FINISHED\": \"опубликовать\", \"PUBLISHED\": \"уже опубликовано\",\n           \"ERROR\": \"создать заново\", \"EXPIRED\": \"создать заново\"}\nif used >= 100:\n    print(\"лимит\")\nelse:\n    for minute in range(5):\n        status = answers[min(minute, len(answers) - 1)]\n        print(f\"минута {minute}: {status}\")\n        if status in results:\n            print(results[status])\n            break\n    else:\n        print(\"проверить позже\")",
    "method": "Ветка else у цикла выполняется, только если не было break, то есть когда все пять проверок прошли впустую. Состояние PUBLISHED важно после сбоя: если ответ на публикацию потерялся, повторять её нельзя, иначе выйдет вторая запись.",
    "tests": [
     {
      "input": "7\nIN_PROGRESS IN_PROGRESS FINISHED",
      "expected": "минута 0: IN_PROGRESS\nминута 1: IN_PROGRESS\nминута 2: FINISHED\nопубликовать"
     },
     {
      "input": "100\nFINISHED",
      "expected": "лимит"
     },
     {
      "input": "0\nIN_PROGRESS",
      "expected": "минута 0: IN_PROGRESS\nминута 1: IN_PROGRESS\nминута 2: IN_PROGRESS\nминута 3: IN_PROGRESS\nминута 4: IN_PROGRESS\nпроверить позже"
     }
    ]
   },
   {
    "q": "Обновите цены в таблице Google одним запросом values.batchUpdate: меняйте только то, что изменилось. В столбце A артикул, в столбце B цена, данные начинаются со второй строки листа.\n\nВходные данные:\nПервая строка — имя листа из одних букв. Вторая — список строк таблицы в JSON, каждая строка — список: артикул (строка) и цена (целое число); цены может не быть, строка может быть пустой. Третья — объект JSON: артикул и новая цена.\n\nВыходные данные:\nПервая строка — тело запроса (json.dumps с ensure_ascii=False): поля valueInputOption (RAW) и data — список объектов с полями range (например, Цены!B2) и values (например, [[500]]) по порядку строк. Если менять нечего, вместо тела выведите «изменений нет». Вторая строка — «добавить: » и артикулы, которых нет в таблице, через запятую с пробелом в порядке третьей строки, или «добавить: -».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nsheet = input()\nrows = json.loads(input())\nprices = json.loads(input())\ndata = []\nknown = set()\nfor number, row in enumerate(rows, start=2):\n    if not row:\n        continue\n    sku = row[0]\n    known.add(sku)\n    old = row[1] if len(row) > 1 else None\n    if sku in prices and prices[sku] != old:\n        data.append({\"range\": f\"{sheet}!B{number}\", \"values\": [[prices[sku]]]})\nif data:\n    print(json.dumps({\"valueInputOption\": \"RAW\", \"data\": data}, ensure_ascii=False))\nelse:\n    print(\"изменений нет\")\nprint(\"добавить:\", \", \".join(sku for sku in prices if sku not in known) or \"-\")",
    "method": "Номер строки берём из enumerate с началом 2, и пустые строки тоже считаются: пропусти их в счёте — и цены уедут вверх. Один пакет вместо сотни запросов бережёт квоту в 60 записей в минуту. Повторный запуск с теми же ценами ничего не изменит.",
    "tests": [
     {
      "input": "Цены\n[[\"A1\", 100], [], [\"B2\", 200], [\"C3\"]]\n{\"B2\": 250, \"A1\": 100, \"C3\": 70, \"D4\": 5}",
      "expected": "{\"valueInputOption\": \"RAW\", \"data\": [{\"range\": \"Цены!B4\", \"values\": [[250]]}, {\"range\": \"Цены!B5\", \"values\": [[70]]}]}\nдобавить: D4"
     },
     {
      "input": "Sheet\n[[\"x\", 1]]\n{\"x\": 1}",
      "expected": "изменений нет\nдобавить: -"
     },
     {
      "input": "Лист\n[]\n{\"n2\": 3, \"n1\": 4}",
      "expected": "изменений нет\nдобавить: n2, n1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Ночная программа должна писать в таблицу компании без участия людей. Какой доступ выбрать?",
    "o": [
     "Ключ API, созданный в том же проекте",
     "Сервисный аккаунт, которому открыли таблицу",
     "Пароль сотрудника, записанный в коде",
     "Вход через OAuth при каждом запуске"
    ],
    "a": 1,
    "e": "Сервисный аккаунт — робот со своим адресом почты. Таблицу для него открывают, как для коллеги. Ключ API писать в таблицы не позволяет."
   },
   {
    "q": "Refresh-токен Google перестаёт работать ровно через неделю. В чём вероятная причина?",
    "o": [
     "Токен доступа живёт около часа",
     "Приложение осталось в режиме Testing",
     "Закончилась суточная квота проекта",
     "Человек вошёл с другого компьютера"
    ],
    "a": 1,
    "e": "В режиме Testing refresh-токены живут 7 дней. После перевода приложения в рабочий режим это ограничение уходит."
   },
   {
    "q": "Чем опасен USER_ENTERED при записи чужого текста в таблицу?",
    "o": [
     "Текст запишется в соседний лист",
     "Текст со знаком «=» станет формулой",
     "Запись потратит вдвое больше квоты",
     "Таблица откроется для всех по ссылке"
    ],
    "a": 1,
    "e": "При USER_ENTERED текст понимается как ввод человека. Чужая формула может прочитать таблицу и отправить данные наружу."
   },
   {
    "q": "Почему строки из values.get бывают разной длины?",
    "o": [
     "Пустые ячейки в конце не присылают",
     "Таблица повреждена и требует починки",
     "Числа занимают в ответе две ячейки",
     "Длинные тексты разбиваются на части"
    ],
    "a": 0,
    "e": "Google отбрасывает пустой хвост строки. Её дополняют пустыми значениями до длины заголовка."
   },
   {
    "q": "Google ответил 403 с причиной userRateLimitExceeded. Что делать?",
    "o": [
     "Запросить у человека новые права",
     "Создать новую таблицу и новый ключ",
     "Повторять сразу, пока не пройдёт",
     "Подождать и повторить запрос"
    ],
    "a": 3,
    "e": "Код 403 у Google означает и нехватку прав, и превышение лимита. Причина показывает, что здесь поможет пауза."
   },
   {
    "q": "Как дешевле всего узнать счётчики сорока роликов?",
    "o": [
     "Один videos.list с сорока номерами",
     "Сорок запросов videos.list подряд",
     "Поиск каждого ролика через search.list",
     "Загрузка страниц роликов и разбор HTML"
    ],
    "a": 0,
    "e": "В одном запросе помещается до 50 номеров, и стоит он одну единицу. У поиска свой лимит — 100 вызовов в сутки."
   },
   {
    "q": "В каком виде отправляют письмо через messages.send?",
    "o": [
     "Отдельные поля to, subject и text",
     "Файл формата PDF в поле document",
     "Письмо целиком в base64url в поле raw",
     "Строка HTML без всяких заголовков"
    ],
    "a": 2,
    "e": "Сначала собирают обычное письмо с заголовками, потом кодируют все его байты в base64url."
   },
   {
    "q": "Graph API вернул ошибку с кодом 190. Что произошло?",
    "o": [
     "Превышен лимит запросов",
     "Токен больше не действует",
     "Временный сбой на сервере",
     "Не хватает параметра в запросе"
    ],
    "a": 1,
    "e": "Код 190 означает недействительный токен. Повторы не помогут, нужен новый вход."
   },
   {
    "q": "Зачем указывать версию в адресе Graph API?",
    "o": [
     "Чтобы запросы выполнялись быстрее",
     "Чтобы не передавать токен страницы",
     "Чтобы ответы не менялись неожиданно",
     "Чтобы увеличить лимит вызовов в час"
    ],
    "a": 2,
    "e": "Без версии берётся та, что выбрана в настройках приложения, и формат ответа может смениться без вашего ведома."
   },
   {
    "q": "Какой порядок публикации картинки в Instagram верный?",
    "o": [
     "Контейнер, ожидание FINISHED, публикация",
     "Публикация, контейнер, проверка статуса",
     "Загрузка файла PNG, затем сразу публикация",
     "Ожидание FINISHED, контейнер, публикация"
    ],
    "a": 0,
    "e": "Meta сама скачивает картинку по ссылке, на это нужно время. Публиковать можно только готовый контейнер."
   }
  ]
 },
 {
  "id": "ap-5-3",
  "body": "## Три области, где ошибка стоит денег\nВ этом уроке три группы API. **Платежи**: лишнее списание — это злой покупатель и возврат. **Облака**: неверный запрос может удалить рабочий сайт или открыть счёт на тысячи долларов. **Путешествия**: билет, купленный дважды, обратно часто не берут.\n\nОбщее у них одно: надо точно знать, **что сервис уже сделал**. Поэтому здесь пригодятся ключи идемпотентности, подписи, вебхуки и сверка из прошлых уроков.\n\n> Версии и лимиты проверены по документации на начало 2027 года. Все ключи в уроке выдуманы. Настоящие хранят в переменных окружения или в хранилище секретов.\n\n## Payment APIs: как устроена оплата\nУчастников четверо: покупатель, магазин, платёжный сервис и банк. Путь у всех сервисов почти один:\n- сервер магазина создаёт платёж и запоминает его номер рядом с заказом;\n- покупатель платит на странице сервиса;\n- сервис присылает вебхук, и магазин выдаёт товар;\n- раз в сутки магазин сверяет свои записи с записями сервиса.\n\nТри правила без исключений.\n\n**Номер карты не должен попадать на ваш сервер.** Его вводят в форме платёжного сервиса. Иначе на вас ложатся строгие требования стандарта PCI DSS.\n\n**Сумму считает сервер** по своей базе. Если взять её из браузера, покупатель исправит 5000 на 1.\n\n**Возврат на страницу «Спасибо» — не доказательство оплаты.** Адрес этой страницы можно открыть вручную. Бывает и наоборот: человек заплатил, но закрыл вкладку. Товар выдают по вебхуку или после запроса к API.\n\n### Деньги в запросах\nДробные числа `float` для денег не годятся, вы это уже знаете. А вид суммы у каждого сервиса свой. Stripe хочет целое число в мельчайших единицах: 10,99 доллара — это `1099`. PayPal хочет строку `\"10.99\"`.\n\nНе у всех валют две цифры после запятой. У иены и корейской воны копеек нет, и 500 иен в Stripe — это `500`, а не `50000`. У PayPal без дробной части идут иена, венгерский форинт и тайваньский доллар. А вот форинт в Stripe при оплате имеет две цифры:\n```python\nfrom decimal import Decimal\n\ndef stripe_amount(text, currency):\n    digits = 0 if currency in (\"JPY\", \"KRW\") else 2\n    value = Decimal(text).scaleb(digits)          # сдвиг запятой вправо\n    if value != value.to_integral_value():\n        raise ValueError(\"слишком много знаков после запятой\")\n    return int(value)\n\nprint(stripe_amount(\"10.99\", \"USD\"))    # 1099\nprint(stripe_amount(\"500\", \"JPY\"))      # 500\n```\nПолный список исключений всегда смотрите в документации сервиса.\n\n## Stripe\nВход — секретный ключ: `sk_test_…` для пробы и `sk_live_…` для настоящих денег. Ключу можно оставить только нужные права, например «читать платежи». Версию фиксируют заголовком `Stripe-Version`, сейчас свежая — `2026-12-16.endive`.\n\nГлавный предмет — **PaymentIntent**, намерение получить деньги. Он проходит состояния `requires_payment_method`, `requires_action` (банк просит подтверждение), `processing`, `succeeded` или `canceled`.\n```bash\ncurl https://api.stripe.com/v1/payment_intents \\\n  -u \"$STRIPE_KEY:\" \\\n  -H \"Idempotency-Key: order-1058-pay\" \\\n  -d amount=1099 \\\n  -d currency=usd \\\n  -d \"metadata[order_id]=1058\"\n```\nДвоеточие после ключа значит «имя есть, пароля нет»: это обычная Basic-аутентификация. Тело в API v1 — не JSON, а форма. Вложенность показывают квадратными скобками: `metadata[order_id]`, `line_items[0][quantity]`.\n\nСамый простой путь — готовая страница оплаты **Checkout**. Вы создаёте `checkout/sessions` со списком товаров и получаете `url`, куда отправляете покупателя.\n\n### Ключ идемпотентности\nОтвет потерялся — повторите запрос с тем же `Idempotency-Key`. Stripe вернёт сохранённый первый ответ и второй раз денег не возьмёт. Подробности, на которых ошибаются:\n- ключ — до 255 знаков, без личных данных;\n- хранится он не меньше 24 часов, потом тот же ключ создаст новый платёж;\n- тот же ключ с другими параметрами — ошибка;\n- сохраняется и ответ `500`, а вот ошибка проверки параметров — нет.\n\nЛимиты: 100 запросов в секунду на рабочий аккаунт, 25 в песочнице и обычно 25 на один метод. При `429` отступайте с растущей паузой.\n\n### Подпись вебхука\nЗаголовок `Stripe-Signature` состоит из частей через запятую:\n```text\nStripe-Signature: t=1798765432,v1=5257a8…,v1=38c9f7…,v0=6ffbb5…,payload=a25aefc6\n```\nПодписана строка «время, точка, **сырое** тело», способ — HMAC-SHA256 с секретом вида `whsec_…`. Правила разбора:\n- `v1` может быть несколько (во время смены секрета), достаточно одного совпадения;\n- все прочие части, даже незнакомые, пропускают: `v0` — учебная подпись, `payload` — подсказка для отладки, и подделать их может любой;\n- время не старше 5 минут, иначе это повтор старого сообщения.\n\nВ рабочем коде берут библиотеку `stripe`, у неё есть готовый `construct_event`. Но понимать, что она делает, надо.\n\n### Когда выдавать товар\nСобытие `checkout.session.completed` означает «покупатель закончил», а не «деньги пришли». Смотрите на `payment_status`: при `paid` выдавайте, при `unpaid` ждите. Банковский перевод может идти днями, и тогда придёт второе событие: `checkout.session.async_payment_succeeded` или `checkout.session.async_payment_failed`.\n\nСобытия приходят не по порядку и повторяются, неудачную доставку Stripe пробует до трёх суток. Поэтому выдача товара должна срабатывать один раз на заказ, сколько бы раз её ни вызвали.\n\n## PayPal\nСначала программа меняет `CLIENT_ID` и `SECRET` на токен: `POST /v1/oauth2/token` с `grant_type=client_credentials`. Токен живёт несколько часов, срок пишут в `expires_in`. Не просите новый на каждый запрос.\n\nХосты разные: `api-m.sandbox.paypal.com` для проб и `api-m.paypal.com` для работы. Оплата идёт через **Orders v2** в два шага с покупателем посередине:\n```text\nPOST /v2/checkout/orders              -> id, status CREATED, ссылка approve\n     покупатель подтверждает на сайте PayPal\nPOST /v2/checkout/orders/{id}/capture -> status COMPLETED, деньги списаны\n```\nТело первого запроса:\n```python\nimport json\n\ndef paypal_order(order_id, value, currency):\n    return {\"intent\": \"CAPTURE\", \"purchase_units\": [\n        {\"custom_id\": str(order_id), \"amount\": {\"currency_code\": currency, \"value\": value}}]}\n\nprint(json.dumps(paypal_order(1058, \"10.99\", \"USD\")))\n# {\"intent\": \"CAPTURE\", \"purchase_units\": [{\"custom_id\": \"1058\", \"amount\": {\"currency_code\": \"USD\", \"value\": \"10.99\"}}]}\n```\nАдрес для покупателя берут из списка `links`, где `rel` равен `approve` или `payer-action`. Забыли второй шаг — денег не будет, хотя покупатель всё подтвердил. Повторы защищает заголовок `PayPal-Request-Id`.\n\nНомер списания лежит глубоко: `purchase_units[0].payments.captures[0].id`. Сохраните его: по нему делают возврат.\n\n### Вебхук PayPal\nЗдесь общего секрета нет. Подпись сделана закрытым ключом PayPal, а проверяют её открытым из сертификата. Подписана строка из четырёх частей:\n```python\nimport zlib\n\ndef paypal_message(transmission_id, time, webhook_id, body):\n    return f\"{transmission_id}|{time}|{webhook_id}|{zlib.crc32(body)}\"\n\nprint(paypal_message(\"69cd13f0\", \"2027-01-05T10:00:00Z\", \"WH-TEST\", b'{\"id\":\"WH-1\"}'))\n# 69cd13f0|2027-01-05T10:00:00Z|WH-TEST|838965618\n```\nНомер передачи и время приходят в заголовках `PAYPAL-TRANSMISSION-ID` и `PAYPAL-TRANSMISSION-TIME`, а `webhook_id` вы знаете сами: его выдали при подключении. Функция `zlib.crc32` считает короткую контрольную сумму байтов.\n\nВ стандартной библиотеке Python проверки RSA нет. Проще спросить сам PayPal: отправить всё на `POST /v1/notifications/verify-webhook-signature` и получить `SUCCESS` или `FAILURE`. Если проверяете сами, убедитесь, что адрес сертификата из `PAYPAL-CERT-URL` ведёт на домен PayPal. Иначе обманщик подсунет свой сертификат. Без ответа `2xx` PayPal повторит доставку до 25 раз за 3 дня.\n\n## Cloudflare API\nCloudflare управляет DNS, кешем и защитой сайта. Адрес — `https://api.cloudflare.com/client/v4`, вход — `Authorization: Bearer`. Создавайте **токен API** с правом на одну зону (домен), а не общий Global API Key: тот может всё.\n\nОтвет всегда в одной обёртке:\n```text\n{\"success\": false, \"errors\": [{\"code\": 9109, \"message\": \"…\"}], \"messages\": [], \"result\": null}\n```\nПоэтому проверяют и код HTTP, и поле `success`. Списки дополняет `result_info` со страницами.\n\nПосле выпуска новой версии сайта чистят кеш — только изменившиеся адреса, а не весь сайт:\n```bash\ncurl \"https://api.cloudflare.com/client/v4/zones/$ZONE_ID/purge_cache\" \\\n  -H \"Authorization: Bearer $CF_TOKEN\" \\\n  -H \"Content-Type: application/json\" \\\n  -d '{\"files\": [\"https://shop.example.com/app.js\"]}'\n```\nНа обычных тарифах в одном запросе до 100 адресов. Общий лимит API — 1200 запросов за 5 минут. Превысили — все вызовы закрыты на следующие пять минут, даже из панели управления.\n\nDNS меняют по плану: прочитать записи, сравнить с желаемыми, показать разницу и лишь потом применить. Так не сотрёшь случайно почтовую запись.\n\n## AWS API\nСервисов у Amazon сотни, но вход один — подпись **SigV4**. Секретный ключ не передают никогда. Им подписывают запрос, и сервер проверяет подпись. Подпись включает время, метод, адрес и заголовки, поэтому перехваченный запрос нельзя изменить и нельзя повторить через час.\n\nКлюч для подписи готовят цепочкой: каждый шаг сужает область.\n```python\nimport hashlib\nimport hmac\n\ndef step(key, text):\n    return hmac.new(key, text.encode(), hashlib.sha256).digest()\n\ndef signing_key(secret, date, region, service):\n    key = step((\"AWS4\" + secret).encode(), date)\n    for part in (region, service, \"aws4_request\"):\n        key = step(key, part)\n    return key\n\nprint(signing_key(\"TEST-SECRET\", \"20270105\", \"eu-central-1\", \"s3\").hex()[:16])   # c14e3274baa27f1a\n```\nТакой ключ годится на один день, один регион и один сервис. Дальше им подписывают строку из четырёх частей через перевод строки: название способа, время, область и хеш запроса.\n\nРуками это пишут только для понимания. В работе берут библиотеку `boto3`:\n```python\nimport boto3\n\ns3 = boto3.client(\"s3\", region_name=\"eu-central-1\")\nurl = s3.generate_presigned_url(\n    \"get_object\", Params={\"Bucket\": \"shop-invoices\", \"Key\": \"1058.pdf\"}, ExpiresIn=600)\n```\nЭто **подписанная ссылка**: покупатель скачает счёт прямо из хранилища, не имея ключей. Через 600 секунд она умрёт. Предел — 7 дней. Ссылка работает у каждого, кто её увидит, поэтому срок делайте коротким.\n\nЧто ещё важно знать:\n- права описывают в **IAM**: «эта программа читает только этот бакет», а не «всё можно»;\n- на серверах AWS дают **роль**: временные ключи появляются сами, и хранить нечего;\n- длинные списки приходят частями, в `boto3` их обходит `get_paginator`;\n- ответы `ThrottlingException` и `SlowDown` значат «реже», `boto3` повторяет их сама;\n- сразу включите предупреждение о расходах. Утёкшим ключом за ночь намайнят на тысячи долларов.\n\n## Travel APIs\nБилеты и отели отличаются тем, что цена **живая**. Пока человек думает, место могли продать. Поэтому шагов три: поиск, проверка предложения, заказ.\n\nДолго с этим начинали через бесплатный раздел Amadeus Self-Service, но его закрыли в июле 2026 года, и старые примеры из интернета не работают. Остались договор с большими системами (Amadeus Enterprise, Sabre, Travelport) и сервисы попроще, например **Duffel**:\n```text\nPOST https://api.duffel.com/air/offer_requests\nAuthorization: Bearer <ТОКЕН>\nDuffel-Version: v2\n\n{\"data\": {\"slices\": [{\"origin\": \"TAS\", \"destination\": \"IST\", \"departure_date\": \"2027-03-10\"}],\n          \"passengers\": [{\"type\": \"adult\"}], \"cabin_class\": \"economy\"}}\n```\nВ ответ придёт список `offers`. Сумма в `total_amount` — строка, рядом `total_currency` и срок `expires_at`, обычно около получаса. Правила такие:\n- просроченное предложение купить нельзя, нужен новый поиск;\n- перед оплатой запросите предложение ещё раз: цена могла измениться;\n- если она выросла, спросите человека, а не списывайте молча;\n- заказ не повторяют вслепую. Ответ потерялся — сначала проверьте список заказов.\n\nВремя вылета и прилёта дано местное, каждое в своём поясе. Вычесть одно из другого и получить длительность нельзя: сначала приведите оба к UTC.\n\n## Сверка платежей\nВебхук мог потеряться, сотрудник мог сделать возврат в кабинете. Поэтому каждый день записи сервиса сравнивают со своими. Это **сверка** (reconciliation).\n\nВажная подробность: на счёт в банке приходит не сумма заказов. Сервис вычитает комиссию и возвраты, а остаток отправляет одной **выплатой** (payout). В Stripe её состав отдаёт `balance_transactions` с параметром `payout`, и у каждой строки три числа:\n```python\nlines = [\n    {\"type\": \"charge\", \"amount\": 10000, \"fee\": 320},\n    {\"type\": \"charge\", \"amount\": 5000, \"fee\": 175},\n    {\"type\": \"refund\", \"amount\": -5000, \"fee\": 0},\n]\nfor line in lines:\n    line[\"net\"] = line[\"amount\"] - line[\"fee\"]\nprint(sum(line[\"amount\"] for line in lines))     # 10000\nprint(sum(line[\"net\"] for line in lines))        # 9505\n```\nМагазин продал на 150, вернул 50, а в банк пришло 95,05. Комиссию за возвращённый платёж обычно не отдают.\n\nСверяют на двух уровнях. Первый — каждый платёж: есть ли он у нас, та ли сумма. Второй — итог: равна ли сумма `net` деньгам в банке. Расхождения складывают в список для человека, а не исправляют молча.\n\n## Типичные ошибки\n- Новый ключ идемпотентности на каждую попытку: защита не работает.\n- Сумма `500` вместо `50000`: забыли про мельчайшие единицы.\n- Проверка подписи по разобранному и заново собранному JSON.\n- Товар выдан по странице «Спасибо» или при `unpaid`.\n- Ключ рабочего режима в тестах.\n- Ключ AWS в репозитории: его находят боты за минуты.\n\n## Итоги\n- Деньги: целые единицы у Stripe, строка у PayPal, `Decimal` внутри.\n- Stripe: PaymentIntent, `Idempotency-Key`, подпись `t` и `v1`, выдача по `payment_status`.\n- PayPal: создать, подтвердить, списать; вебхук проверяют через сертификат или запросом.\n- Cloudflare: узкий токен, поле `success`, чистка кеша по адресам.\n- AWS: подпись SigV4, `boto3`, роли, короткие подписанные ссылки.\n- Путешествия: у предложения есть срок, перед оплатой цену проверяют снова.\n- Сверка: каждый платёж и итог выплаты за вычетом комиссии.",
  "tasks": [
   {
    "q": "Переведите сумму в вид, который ждут Stripe и PayPal.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20). Далее n строк «сумма валюта»: неотрицательное число с точкой или без неё и код из трёх заглавных букв.\n\nВыходные данные:\nДля каждой строки: «stripe A paypal B». A — целое число мельчайших единиц: у JPY и KRW дробной части нет, у остальных две цифры. B — у JPY, HUF и TWD целое число, у остальных число ровно с двумя цифрами после точки. Если в сумме больше значащих цифр после точки, чем допускает сервис, вместо числа стоит «нельзя» (10.50 для JPY нельзя, а 10.00 можно).",
    "lang": "python",
    "starter": "",
    "solution": "from decimal import Decimal\n\ndef units(value, digits):\n    moved = value.scaleb(digits)\n    return int(moved) if moved == moved.to_integral_value() else None\n\nfor _ in range(int(input())):\n    text, currency = input().split()\n    value = Decimal(text)\n    stripe = units(value, 0 if currency in (\"JPY\", \"KRW\") else 2)\n    digits = 0 if currency in (\"JPY\", \"HUF\", \"TWD\") else 2\n    paypal = f\"{value:.{digits}f}\" if units(value, digits) is not None else \"нельзя\"\n    print(\"stripe\", \"нельзя\" if stripe is None else stripe, \"paypal\", paypal)",
    "method": "Decimal хранит десятичную запись точно, а float превратил бы 10.99 в 10.9900000000000002 и мог потерять цент. Округлять молча нельзя: лишняя цифра обычно значит, что ошибка выше по коду. Форинт показывает, зачем читать документацию каждого сервиса.",
    "tests": [
     {
      "input": "3\n10.99 USD\n500 JPY\n7 EUR",
      "expected": "stripe 1099 paypal 10.99\nstripe 500 paypal 500\nstripe 700 paypal 7.00"
     },
     {
      "input": "3\n1200.50 HUF\n10.00 JPY\n0.10 USD",
      "expected": "stripe 120050 paypal нельзя\nstripe 10 paypal 10\nstripe 10 paypal 0.10"
     },
     {
      "input": "2\n10.999 USD\n10.5 KRW",
      "expected": "stripe нельзя paypal нельзя\nstripe нельзя paypal 10.50"
     }
    ]
   },
   {
    "q": "Stripe принимает данные формой, а не JSON. Превратите вложенный объект в пары «ключ=значение».\n\nВходные данные:\nОдна строка — объект JSON. Значения: строки, целые числа, true и false, объекты и списки.\n\nВыходные данные:\nКаждая пара с новой строки, порядок как в объекте. Вложенное поле пишут в квадратных скобках: metadata[order_id], элемент списка — по номеру с нуля: items[0][price]. Значения true и false пишут маленькими буквами. Значение (не ключ) закодировано для адреса: пробел — это «+», остальные знаки — как делает quote_plus. Пустые объекты и списки пропускаются.",
    "lang": "python",
    "starter": "",
    "solution": "import json\nfrom urllib.parse import quote_plus\n\ndef walk(name, value):\n    if isinstance(value, dict):\n        for key, item in value.items():\n            walk(f\"{name}[{key}]\" if name else key, item)\n    elif isinstance(value, list):\n        for index, item in enumerate(value):\n            walk(f\"{name}[{index}]\", item)\n    else:\n        text = str(value).lower() if isinstance(value, bool) else str(value)\n        print(f\"{name}={quote_plus(text)}\")\n\nwalk(\"\", json.loads(input()))",
    "method": "Функция идёт вглубь и несёт с собой уже собранное имя. Значение true проверяется отдельно, потому что str(True) даёт «True» с большой буквы, а Stripe ждёт true. Кодирование нужно, чтобы знак «&» внутри названия не разрезал форму.",
    "tests": [
     {
      "input": "{\"amount\": 1099, \"currency\": \"usd\", \"metadata\": {\"order_id\": 1058}}",
      "expected": "amount=1099\ncurrency=usd\nmetadata[order_id]=1058"
     },
     {
      "input": "{\"mode\": \"payment\", \"line_items\": [{\"price_data\": {\"currency\": \"usd\", \"product_data\": {\"name\": \"Tea & milk\"}, \"unit_amount\": 500}, \"quantity\": 2}]}",
      "expected": "mode=payment\nline_items[0][price_data][currency]=usd\nline_items[0][price_data][product_data][name]=Tea+%26+milk\nline_items[0][price_data][unit_amount]=500\nline_items[0][quantity]=2"
     },
     {
      "input": "{\"payment_method_types\": [\"card\", \"link\"], \"metadata\": {}, \"automatic_tax\": {\"enabled\": true}}",
      "expected": "payment_method_types[0]=card\npayment_method_types[1]=link\nautomatic_tax[enabled]=true"
     }
    ]
   },
   {
    "q": "Верните покупателю 5 долларов из платежа pi_TEST1058 через Stripe. Повтор команды не должен вернуть деньги дважды.\n\nЧто нужно написать:\nОдну команду curl на адрес https://api.stripe.com/v1/refunds. Секретный ключ взять из переменной окружения STRIPE_KEY. Передать поля payment_intent и amount (в центах) и заголовок Idempotency-Key со значением refund-1058.",
    "lang": "bash",
    "starter": "curl https://api.stripe.com/v1/refunds",
    "solution": "curl https://api.stripe.com/v1/refunds \\\n  -u \"$STRIPE_KEY:\" \\\n  -H \"Idempotency-Key: refund-1058\" \\\n  -d payment_intent=pi_TEST1058 \\\n  -d amount=500",
    "method": "Пять долларов — это 500 центов. Ключ refund-1058 построен из номера заказа, поэтому он одинаков при каждом повторе. Случайный ключ в самой команде менялся бы от запуска к запуску и ни от чего бы не защищал. Флаг -d сам делает запрос методом POST.",
    "tests": [
     {
      "check": "cmds.length === 1 && cmd(\"curl\", c => c.words.some(w => /^(--url=)?https:\\/\\/api\\.stripe\\.com\\/v1\\/refunds\\/?$/.test(w)) && (c.words.some((w, i) => /^(-u|--user=)?\\$(STRIPE_KEY|\\{STRIPE_KEY\\}):?$/.test(w) && (/^(-u|--user)/.test(w) || /^(-u|--user)$/.test(c.words[i - 1]))) || c.words.some(w => /^(-H|--header=)?\\s*authorization:\\s*Bearer \\$(STRIPE_KEY|\\{STRIPE_KEY\\})$/i.test(w)))) && !/'[^'\"]*STRIPE_KEY/.test(code)",
      "label": "Запрос на адрес refunds с ключом из переменной"
     },
     {
      "check": "cmd(\"curl\", c => c.words.some((w, i) => /^(-H|--header=)?\\s*idempotency-key:\\s*refund-1058$/i.test(w) && (/^(-H|--header)/.test(w) || /^(-H|--header)$/.test(c.words[i - 1]))))",
      "label": "Заголовок Idempotency-Key"
     },
     {
      "check": "cmd(\"curl\", c => { const all = c.words.flatMap((w, i) => /^(-d|--data(-urlencode|-raw)?|--data-binary)$/.test(c.words[i - 1] || \"\") ? w.split(\"&\") : /^(-d|--data(-urlencode|-raw)?=)./.test(w) ? w.replace(/^(-d|--data(-urlencode|-raw)?=)/, \"\").split(\"&\") : []); return all.includes(\"payment_intent=pi_TEST1058\") && all.includes(\"amount=500\") && !c.words.some(w => /^(-G|--get)$/.test(w)) && !/(^| )(-X|--request)(?![ =]?POST\\b)/.test(c.text); })",
      "label": "Поля payment_intent и amount, метод POST"
     }
    ]
   },
   {
    "q": "Проверьте заголовок Stripe-Signature. Подпись — HMAC с SHA-256 от строки «время.тело», шестнадцатеричная.\n\nВходные данные:\nПервая строка — секрет. Вторая — текущее время, целое число секунд. Третья — число запросов n (от 1 до 10). Далее по две строки на запрос: значение заголовка и тело. Заголовок — части «имя=значение» через запятую в любом порядке, могут встретиться незнакомые имена.\n\nВыходные данные:\nДля каждого запроса: «плохой заголовок», если нет части t с целым числом или нет ни одной части v1; «подпись», если ни одна v1 не подошла; «старое», если время отличается от текущего больше чем на 300 секунд; иначе «принято». Проверки идут в этом порядке.",
    "lang": "python",
    "starter": "",
    "solution": "import hashlib\nimport hmac\n\nsecret = input().encode()\nnow = int(input())\nfor _ in range(int(input())):\n    parts = [item.partition(\"=\")[::2] for item in input().split(\",\")]\n    body = input()\n    moments = [value for name, value in parts if name == \"t\" and value.isdecimal()]\n    signatures = [value for name, value in parts if name == \"v1\"]\n    if not moments or not signatures:\n        print(\"плохой заголовок\")\n        continue\n    good = hmac.new(secret, f\"{moments[0]}.{body}\".encode(), hashlib.sha256).hexdigest()\n    if not any(hmac.compare_digest(good.encode(), item.encode()) for item in signatures):\n        print(\"подпись\")\n    elif abs(now - int(moments[0])) > 300:\n        print(\"старое\")\n    else:\n        print(\"принято\")",
    "method": "Части ищут по имени, а не по месту: Stripe может добавить новые. Подходит любая из подписей v1, потому что при смене секрета их две. Части v0 и payload для проверки не годятся: правильную подпись в части v0 программа обязана отвергнуть.",
    "tests": [
     {
      "input": "whsec_example\n1100\n2\nt=1000,v1=65296341843e2b64fd127ebdace50235f54a22171bdc9884f0af9370f49888bb,v0=abc,payload=12ab\n{\"id\": \"evt_1\"}\nv1=00ff,t=1000,v1=65296341843e2b64fd127ebdace50235f54a22171bdc9884f0af9370f49888bb\n{\"id\": \"evt_1\"}",
      "expected": "принято\nпринято"
     },
     {
      "input": "whsec_example\n1301\n3\nt=1000,v1=65296341843e2b64fd127ebdace50235f54a22171bdc9884f0af9370f49888bb\n{\"id\": \"evt_1\"}\nt=1000,v0=65296341843e2b64fd127ebdace50235f54a22171bdc9884f0af9370f49888bb\n{\"id\": \"evt_1\"}\nt=1000,v1=65296341843e2b64fd127ebdace50235f54a22171bdc9884f0af9370f49888bb\n{\"id\": \"evt_2\"}",
      "expected": "старое\nплохой заголовок\nподпись"
     },
     {
      "input": "whsec_example\n1300\n2\nv1=65296341843e2b64fd127ebdace50235f54a22171bdc9884f0af9370f49888bb\n{\"id\": \"evt_1\"}\nt=1300,v1=65296341843e2b64fd127ebdace50235f54a22171bdc9884f0af9370f49888bb\n{\"id\": \"evt_1\"}",
      "expected": "плохой заголовок\nподпись"
     }
    ]
   },
   {
    "q": "Подготовьте строку, которую подписал PayPal, и отсейте чужие сертификаты ещё до проверки подписи.\n\nВходные данные:\nПять строк: номер передачи, время передачи, ваш webhook_id, адрес сертификата и тело запроса.\n\nВыходные данные:\nЕсли адрес сертификата не начинается со схемы https или его узел не paypal.com и не оканчивается на .paypal.com, одна строка «чужой сертификат». Иначе одна строка «номер|время|webhook_id|сумма», где сумма — CRC32 от байтов тела в UTF-8, обычное десятичное число.",
    "lang": "python",
    "starter": "",
    "solution": "import zlib\nfrom urllib.parse import urlsplit\n\nnumber, moment, webhook_id, address, body = (input() for _ in range(5))\nparts = urlsplit(address)\nhost = parts.hostname or \"\"\nif parts.scheme != \"https\" or not (host == \"paypal.com\" or host.endswith(\".paypal.com\")):\n    print(\"чужой сертификат\")\nelse:\n    print(f\"{number}|{moment}|{webhook_id}|{zlib.crc32(body.encode())}\")",
    "method": "Окончание проверяют вместе с точкой: узел evilpaypal.com тоже оканчивается на paypal.com. А поиск слова paypal.com где-нибудь в адресе пропустил бы и paypal.com.evil.example. Сумму считают от исходных байтов: один лишний пробел изменит её полностью.",
    "tests": [
     {
      "input": "69cd13f0\n2027-01-05T10:00:00Z\nWH-TEST\nhttps://api.paypal.com/v1/notifications/certs/CERT-1\n{\"id\":\"WH-1\"}",
      "expected": "69cd13f0|2027-01-05T10:00:00Z|WH-TEST|838965618"
     },
     {
      "input": "aa11\n2027-01-05T10:00:00Z\nWH-TEST\nhttps://api.paypal.com.evil.example/cert\n{\"id\":\"WH-1\"}",
      "expected": "чужой сертификат"
     },
     {
      "input": "aa11\n2027-01-06T10:00:00Z\nWH-2\nhttps://evilpaypal.com/cert\n{}",
      "expected": "чужой сертификат"
     }
    ]
   },
   {
    "q": "Решите по событиям Stripe Checkout, когда выдавать товар. Выдать его можно только один раз на заказ.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 50). Далее n строк «событие вид заказ оплата» через пробел: номер события, вид (completed, async_succeeded, async_failed или другое слово), номер заказа, payment_status (paid, unpaid или no_payment_required).\n\nВыходные данные:\nДля каждого события одна строка: «повтор», если событие с таким номером уже было; «выдать», если это async_succeeded или completed с оплатой не unpaid и товар ещё не выдан; «уже выдан», если он выдан раньше; «ждать» — completed с unpaid; «отменить» — async_failed; «пропустить» — другие виды. Если товар уже выдан, для completed и async_failed тоже выводится «уже выдан».",
    "lang": "python",
    "starter": "",
    "solution": "seen = set()\ngiven = set()\nfor _ in range(int(input())):\n    event, kind, order, status = input().split()\n    if event in seen:\n        print(\"повтор\")\n        continue\n    seen.add(event)\n    if kind not in (\"completed\", \"async_succeeded\", \"async_failed\"):\n        print(\"пропустить\")\n    elif order in given:\n        print(\"уже выдан\")\n    elif kind == \"async_failed\":\n        print(\"отменить\")\n    elif kind == \"async_succeeded\" or status != \"unpaid\":\n        given.add(order)\n        print(\"выдать\")\n    else:\n        print(\"ждать\")",
    "method": "Защиты две, и нужны обе. Номер события ловит повторную доставку, а множество выданных заказов — два разных события об одном заказе. Порядок доставки не обещан: async_succeeded может прийти раньше completed, и вторая защита это выдержит.",
    "tests": [
     {
      "input": "4\ne1 completed 1058 unpaid\ne2 async_succeeded 1058 paid\ne2 async_succeeded 1058 paid\ne3 completed 1059 paid",
      "expected": "ждать\nвыдать\nповтор\nвыдать"
     },
     {
      "input": "3\na1 async_succeeded 7 paid\na2 completed 7 unpaid\na3 expired 7 unpaid",
      "expected": "выдать\nуже выдан\nпропустить"
     },
     {
      "input": "3\nb1 completed 5 no_payment_required\nb2 completed 6 unpaid\nb3 async_failed 6 unpaid",
      "expected": "выдать\nждать\nотменить"
     }
    ]
   },
   {
    "q": "Составьте план изменений DNS для Cloudflare: сравните записи на сервере с желаемыми. Запись узнают по паре «тип и имя», у каждой пары не больше одной записи.\n\nВходные данные:\nДве строки — два списка JSON. В первом записи сервера с полями id, type, name, content, во втором желаемые с полями type, name, content.\n\nВыходные данные:\nСначала по порядку второго списка: «POST тип имя содержимое» — записи нет; «PATCH id содержимое» — содержимое другое. Затем по порядку первого списка «DELETE id» для записей типов A, AAAA и CNAME, которых нет среди желаемых. Записи других типов не удаляются, вместо этого выводится «оставить id». Если строк нет, выведите «без изменений».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ncurrent = json.loads(input())\nwanted = json.loads(input())\nknown = {(item[\"type\"], item[\"name\"]): item for item in current}\ntarget = {(item[\"type\"], item[\"name\"]) for item in wanted}\nplan = []\nfor item in wanted:\n    old = known.get((item[\"type\"], item[\"name\"]))\n    if old is None:\n        plan.append(f\"POST {item['type']} {item['name']} {item['content']}\")\n    elif old[\"content\"] != item[\"content\"]:\n        plan.append(f\"PATCH {old['id']} {item['content']}\")\nfor item in current:\n    if (item[\"type\"], item[\"name\"]) not in target:\n        allowed = item[\"type\"] in (\"A\", \"AAAA\", \"CNAME\")\n        plan.append(f\"{'DELETE' if allowed else 'оставить'} {item['id']}\")\nprint(\"\\n\".join(plan) or \"без изменений\")",
    "method": "Программа выдаёт план, а не меняет всё сразу: человек успеет заметить ошибку. Удаление ограничено тремя типами, чтобы забытая в списке запись MX или TXT не оставила компанию без почты. Повторный запуск после применения покажет «без изменений».",
    "tests": [
     {
      "input": "[{\"id\": \"r1\", \"type\": \"A\", \"name\": \"shop.example.com\", \"content\": \"203.0.113.5\"}, {\"id\": \"r2\", \"type\": \"MX\", \"name\": \"example.com\", \"content\": \"mail.example.com\"}]\n[{\"type\": \"A\", \"name\": \"shop.example.com\", \"content\": \"203.0.113.9\"}, {\"type\": \"CNAME\", \"name\": \"www.example.com\", \"content\": \"shop.example.com\"}]",
      "expected": "PATCH r1 203.0.113.9\nPOST CNAME www.example.com shop.example.com\nоставить r2"
     },
     {
      "input": "[{\"id\": \"x\", \"type\": \"A\", \"name\": \"a.example.com\", \"content\": \"203.0.113.1\"}]\n[{\"type\": \"A\", \"name\": \"a.example.com\", \"content\": \"203.0.113.1\"}]",
      "expected": "без изменений"
     },
     {
      "input": "[{\"id\": \"old\", \"type\": \"A\", \"name\": \"b.example.com\", \"content\": \"203.0.113.1\"}]\n[{\"type\": \"AAAA\", \"name\": \"b.example.com\", \"content\": \"2001:db8::1\"}]",
      "expected": "POST AAAA b.example.com 2001:db8::1\nDELETE old"
     }
    ]
   },
   {
    "q": "Выберите предложение на самолёт и решите, можно ли его покупать после повторной проверки цены.\n\nВходные данные:\nПервая строка — текущее время и наибольшая допустимая цена через пробел. Вторая — список JSON предложений с полями id, total_amount (строка), total_currency, expires_at. Третья — объект JSON: id предложения и его свежая цена (строка) после повторного запроса; если id там нет, предложения больше нет. Всё время записано как 2027-01-05T10:00:00Z, цена считается в USD.\n\nВыходные данные:\nПодходят предложения в USD с ценой не больше допустимой, которые истекают позже текущего времени. Из них берётся самое дешёвое, при равной цене — первое в списке. Вывод: «нет предложений»; «ID: исчезло»; «ID: спросить человека, было X, стало Y», если свежая цена выше; иначе «ID: купить за Y», где Y — свежая цена как в данных.",
    "lang": "python",
    "starter": "",
    "solution": "import json\nfrom datetime import datetime\nfrom decimal import Decimal\n\nmoment, limit = input().split()\nnow = datetime.fromisoformat(moment)\noffers = json.loads(input())\nfresh = json.loads(input())\ngood = [offer for offer in offers\n        if offer[\"total_currency\"] == \"USD\"\n        and Decimal(offer[\"total_amount\"]) <= Decimal(limit)\n        and datetime.fromisoformat(offer[\"expires_at\"]) > now]\nif not good:\n    print(\"нет предложений\")\nelse:\n    best = min(good, key=lambda offer: Decimal(offer[\"total_amount\"]))\n    name, old = best[\"id\"], best[\"total_amount\"]\n    if name not in fresh:\n        print(f\"{name}: исчезло\")\n    elif Decimal(fresh[name]) > Decimal(old):\n        print(f\"{name}: спросить человека, было {old}, стало {fresh[name]}\")\n    else:\n        print(f\"{name}: купить за {fresh[name]}\")",
    "method": "Цены приходят строками, и сравнивать их как строки нельзя: \"95.00\" больше \"120.00\" по алфавиту. Чужая валюта отброшена: без курса её не с чем сравнивать. Функция min сама берёт первое из одинаковых.",
    "tests": [
     {
      "input": "2027-01-05T10:00:00Z 200\n[{\"id\": \"o1\", \"total_amount\": \"120.00\", \"total_currency\": \"USD\", \"expires_at\": \"2027-01-05T10:20:00Z\"}, {\"id\": \"o2\", \"total_amount\": \"95.00\", \"total_currency\": \"USD\", \"expires_at\": \"2027-01-05T10:25:00Z\"}, {\"id\": \"o3\", \"total_amount\": \"80.00\", \"total_currency\": \"USD\", \"expires_at\": \"2027-01-05T09:59:00Z\"}]\n{\"o1\": \"120.00\", \"o2\": \"99.50\"}",
      "expected": "o2: спросить человека, было 95.00, стало 99.50"
     },
     {
      "input": "2027-01-05T10:00:00Z 150\n[{\"id\": \"a\", \"total_amount\": \"90.00\", \"total_currency\": \"EUR\", \"expires_at\": \"2027-01-05T11:00:00Z\"}, {\"id\": \"b\", \"total_amount\": \"150.00\", \"total_currency\": \"USD\", \"expires_at\": \"2027-01-05T11:00:00Z\"}]\n{\"b\": \"149.00\"}",
      "expected": "b: купить за 149.00"
     },
     {
      "input": "2027-01-05T10:00:00Z 50\n[{\"id\": \"a\", \"total_amount\": \"50.01\", \"total_currency\": \"USD\", \"expires_at\": \"2027-01-05T11:00:00Z\"}]\n{}",
      "expected": "нет предложений"
     }
    ]
   },
   {
    "q": "Вычислите подпись AWS SigV4 для готового хеша запроса.\n\nВходные данные:\nПять строк: секретный ключ; время вида 20270105T100000Z; регион; сервис; хеш канонического запроса (64 шестнадцатеричные цифры).\n\nВыходные данные:\nДве строки. Первая — область: «дата/регион/сервис/aws4_request», где дата — первые 8 знаков времени. Вторая — подпись: HMAC-SHA256 в шестнадцатеричном виде от строки «AWS4-HMAC-SHA256», время, область и хеш, соединённых переводом строки. Ключ для подписи строится цепочкой HMAC: «AWS4» и секрет, затем дата, регион, сервис и aws4_request.",
    "lang": "python",
    "starter": "",
    "solution": "import hashlib\nimport hmac\n\nsecret, moment, region, service, digest = (input() for _ in range(5))\ndate = moment[:8]\nkey = (\"AWS4\" + secret).encode()\nfor part in (date, region, service, \"aws4_request\"):\n    key = hmac.new(key, part.encode(), hashlib.sha256).digest()\nscope = f\"{date}/{region}/{service}/aws4_request\"\ntext = \"\\n\".join([\"AWS4-HMAC-SHA256\", moment, scope, digest])\nprint(scope)\nprint(hmac.new(key, text.encode(), hashlib.sha256).hexdigest())",
    "method": "Внутри цепочки нужны сырые байты, то есть digest, и только последняя подпись пишется через hexdigest. Это самая частая ошибка. Секрет в запросе не появляется, а область подписи ограничивает вред: ключ этого дня не подойдёт ни завтра, ни другому сервису.",
    "tests": [
     {
      "input": "TEST-SECRET\n20270105T100000Z\neu-central-1\ns3\ne3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "expected": "20270105/eu-central-1/s3/aws4_request\n3fd42f9a30eb98ec84c0e3949bafa3c6e8c82f2cd36b699d6f9a94888ab4a7b4"
     },
     {
      "input": "TEST-SECRET\n20270106T100000Z\neu-central-1\ns3\ne3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "expected": "20270106/eu-central-1/s3/aws4_request\n8b13738b6cf799897cdbe764f6e5e23d256cad54a8a6e6fc6599e9da8c78b615"
     },
     {
      "input": "OTHER-SECRET\n20270105T235959Z\nus-east-1\nsqs\n0000000000000000000000000000000000000000000000000000000000000000",
      "expected": "20270105/us-east-1/sqs/aws4_request\n54f7422ee8866aa5faa43724bdab597f79db70861a88dbfd4f821fc964d06fc2"
     }
    ]
   },
   {
    "q": "Сверьте выплату Stripe со своими заказами и с банком. Все суммы — целые числа центов.\n\nВходные данные:\nПервая строка — сумма, пришедшая в банк. Вторая — список JSON строк выплаты с полями type (charge или refund), order, amount (у refund отрицательная) и fee. Третья — объект JSON своих заказов: номер и сумма, которая должна остаться после возвратов.\n\nВыходные данные:\nПо каждому заказу с расхождением строка, номера по возрастанию как строки: «N: нет в выплате», «N: нет у нас» или «N: у нас A, в выплате B». B — сумма amount всех строк заказа без учёта комиссии. Затем «комиссия F». Последняя строка — «банк сошёлся» или «банк: ждали X, пришло Y», где X — сумма всех amount минус все fee.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nreceived = int(input())\nlines = json.loads(input())\nours = json.loads(input())\npaid = {}\nfor line in lines:\n    paid[line[\"order\"]] = paid.get(line[\"order\"], 0) + line[\"amount\"]\nfee = sum(line[\"fee\"] for line in lines)\nfor number in sorted(paid.keys() | ours.keys()):\n    if number not in paid:\n        print(f\"{number}: нет в выплате\")\n    elif number not in ours:\n        print(f\"{number}: нет у нас\")\n    elif paid[number] != ours[number]:\n        print(f\"{number}: у нас {ours[number]}, в выплате {paid[number]}\")\nprint(\"комиссия\", fee)\nexpected = sum(paid.values()) - fee\nprint(\"банк сошёлся\" if expected == received else f\"банк: ждали {expected}, пришло {received}\")",
    "method": "Строки сначала складывают по заказам: у одного может быть и оплата, и возврат. Две проверки независимы. Банк сходится, даже если мы потеряли заказ, — это первый пример. А расхождение с банком при верных заказах значит, что выплата собрана не полностью.",
    "tests": [
     {
      "input": "9505\n[{\"type\": \"charge\", \"order\": \"1058\", \"amount\": 10000, \"fee\": 320}, {\"type\": \"charge\", \"order\": \"1059\", \"amount\": 5000, \"fee\": 175}, {\"type\": \"refund\", \"order\": \"1059\", \"amount\": -5000, \"fee\": 0}]\n{\"1058\": 10000, \"1059\": 5000}",
      "expected": "1059: у нас 5000, в выплате 0\nкомиссия 495\nбанк сошёлся"
     },
     {
      "input": "1000\n[{\"type\": \"charge\", \"order\": \"7\", \"amount\": 1100, \"fee\": 62}]\n{\"7\": 1100}",
      "expected": "комиссия 62\nбанк: ждали 1038, пришло 1000"
     },
     {
      "input": "938\n[{\"type\": \"charge\", \"order\": \"b\", \"amount\": 1000, \"fee\": 62}]\n{\"a\": 500}",
      "expected": "a: нет в выплате\nb: нет у нас\nкомиссия 62\nбанк сошёлся"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Покупатель открыл страницу «Спасибо за оплату». Можно ли выдавать товар?",
    "o": [
     "Да, на эту страницу ведёт платёжный сервис",
     "Нет, нужен вебхук или запрос к API",
     "Да, если адрес страницы трудно угадать",
     "Нет, нужно письмо от самого покупателя"
    ],
    "a": 1,
    "e": "Адрес можно открыть вручную без оплаты. Доказательство — подписанный вебхук или состояние платежа, полученное от API."
   },
   {
    "q": "Какое число передать в Stripe, чтобы списать 10 долларов 99 центов?",
    "o": [
     "amount=10.99",
     "amount=\"10.99\"",
     "amount=1099",
     "amount=109900"
    ],
    "a": 2,
    "e": "Stripe ждёт целое число в мельчайших единицах валюты, для доллара это центы."
   },
   {
    "q": "Ответ на создание платежа потерялся. Как безопасно повторить запрос?",
    "o": [
     "С новым случайным ключом",
     "Без ключа, но через минуту",
     "С тем же ключом и новой суммой",
     "С тем же ключом идемпотентности"
    ],
    "a": 3,
    "e": "По тому же ключу Stripe вернёт первый ответ. Новый ключ создаст второй платёж, а другая сумма вызовет ошибку."
   },
   {
    "q": "В Stripe-Signature пришли две части v1. Что это значит?",
    "o": [
     "Заголовок подделан, запрос надо отклонить",
     "Идёт смена секрета, хватит одной верной",
     "Обе подписи должны совпасть с вашей",
     "Вторая часть v1 подписывает адрес"
    ],
    "a": 1,
    "e": "При смене действуют два секрета, и Stripe подписывает каждым. Достаточно, чтобы подошла одна подпись."
   },
   {
    "q": "Пришло checkout.session.completed с payment_status, равным unpaid. Что делать?",
    "o": [
     "Сразу выдать товар покупателю",
     "Сразу вернуть покупателю деньги",
     "Ждать события об итоге оплаты",
     "Создать для заказа второй платёж"
    ],
    "a": 2,
    "e": "Покупатель выбрал медленный способ оплаты. Итог сообщит событие async_payment_succeeded или async_payment_failed."
   },
   {
    "q": "Покупатель подтвердил заказ PayPal, а денег нет. О чём забыли?",
    "o": [
     "О проверке сертификата PayPal",
     "Об очистке кеша страницы оплаты",
     "О запросе capture для этого заказа",
     "О сверке за прошлые сутки"
    ],
    "a": 2,
    "e": "При intent CAPTURE подтверждение только разрешает списание. Деньги берёт отдельный запрос capture."
   },
   {
    "q": "Какой доступ к Cloudflare дать скрипту, чистящему кеш?",
    "o": [
     "Global API Key владельца аккаунта",
     "Токен с правом чистить кеш одной зоны",
     "Логин и пароль от панели управления",
     "Токен с правом менять всё во всех зонах"
    ],
    "a": 1,
    "e": "Чем уже права, тем меньше вред от утечки. Скрипту для кеша не нужен доступ к DNS."
   },
   {
    "q": "Что происходит с секретным ключом AWS при запросе с SigV4?",
    "o": [
     "Его передают в заголовке Authorization",
     "Его передают в теле в виде base64",
     "Им подписывают запрос, но не передают",
     "Его передают один раз в сутки"
    ],
    "a": 2,
    "e": "В запросе видны только открытый идентификатор ключа и подпись. Сервер вычисляет подпись сам и сравнивает."
   },
   {
    "q": "Почему предложение авиабилета запрашивают ещё раз перед оплатой?",
    "o": [
     "Повторный запрос даёт скидку",
     "Без этого не узнать аэропорт вылета",
     "Первый ответ приходит без цены",
     "Цена или наличие могли измениться"
    ],
    "a": 3,
    "e": "Цена живая, у предложения есть срок. Если она выросла, решение остаётся за человеком."
   },
   {
    "q": "Заказов на 100 долларов, возвратов нет, а в банк пришло 96,8. В чём вероятная причина?",
    "o": [
     "Потерялся один из вебхуков",
     "Сервис удержал свою комиссию",
     "Сумма передана не в тех единицах",
     "Ключ идемпотентности устарел"
    ],
    "a": 1,
    "e": "Выплата равна сумме платежей минус комиссия и возвраты. Поэтому сверяют отдельно платежи и отдельно выплату."
   }
  ]
 },
 {
  "id": "ap-5-4",
  "body": "## Почему API ломают чаще, чем страницы\nНа сайте человек видит только кнопки, которые ему положены. В API кнопок нет: любой, у кого есть токен, отправит любой запрос с любыми полями. Поэтому спрятанная кнопка — не защита. **Всё, что важно, проверяет сервер, в каждом запросе.**\n\nБольшинство взломов API скучны. Никто не подбирает шифры. Вошёл обычный покупатель, заменил в адресе `/orders/1058` на `/orders/1059` и увидел чужой заказ.\n\nОриентир для проверки — список **OWASP API Security Top 10**, десять главных бед API. Действует издание 2023 года. Разберём самые частые, а в конце соберём чек-лист.\n\n> Приёмы из этого урока применяйте только к своим программам или с письменного разрешения владельца. Проверять чужой сервис без спроса незаконно.\n\n## API Security: четыре вопроса к каждому запросу\nЗапрос проходит проверки по порядку:\n- **Кто это?** Вход: токен настоящий и не просрочен. Нет — `401`.\n- **Можно ли ему это действие?** Роль или право: удалять товары может только администратор. Нет — `403`.\n- **Можно ли ему именно эту запись?** Заказ принадлежит этому человеку. Нет — `404`.\n- **Можно ли ему эти поля?** Видеть и менять разрешено не всё.\n\nПервый вопрос задают почти все. На втором, третьем и четвёртом ошибаются, и об этом половина списка OWASP.\n\nГлавный принцип — **запрещено всё, что не разрешено явно**. Забыли записать право — получите жалобу «не работает». Забыли записать запрет — получите утечку.\n\n## BOLA: чужая запись по номеру\n**BOLA** (Broken Object Level Authorization) — первое место в списке. Сервер проверил вход, но не проверил, чья это запись. Второе имя этой беды — IDOR.\n```python\nfrom fastapi import Depends, FastAPI, Header, HTTPException\nfrom fastapi.testclient import TestClient\n\nTOKENS = {\"t-anna\": \"anna\", \"t-oleg\": \"oleg\"}          # учебные токены\nORDERS = {1058: {\"owner\": \"anna\", \"total\": 1500}, 1059: {\"owner\": \"oleg\", \"total\": 900}}\napp = FastAPI()\n\ndef current_user(authorization: str = Header(\"\")):\n    user = TOKENS.get(authorization.removeprefix(\"Bearer \"))\n    if user is None:\n        raise HTTPException(401, \"Нужен вход\")\n    return user\n\n@app.get(\"/bad/orders/{number}\")\ndef bad(number: int, user: str = Depends(current_user)):\n    return ORDERS[number]                               # чей заказ, никто не спросил\n\n@app.get(\"/orders/{number}\")\ndef good(number: int, user: str = Depends(current_user)):\n    order = ORDERS.get(number)\n    if order is None or order[\"owner\"] != user:\n        raise HTTPException(404, \"Заказ не найден\")\n    return order\n\nclient = TestClient(app)\nanna = {\"Authorization\": \"Bearer t-anna\"}\nfor path in [\"/bad/orders/1059\", \"/orders/1059\", \"/orders/7\", \"/orders/1058\"]:\n    print(path, client.get(path, headers=anna).status_code)\n# /bad/orders/1059 200\n# /orders/1059 404\n# /orders/7 404\n# /orders/1058 200\n```\nНа чужой заказ и на несуществующий ответ **одинаковый**. Код `403` подсказал бы: «такой заказ есть, но не ваш», и по ответам можно было бы пересчитать все заказы.\n\n### Как не забыть проверку\nНадеяться на память нельзя, обработчиков десятки. Надёжнее встроить владельца в сам запрос к базе, чтобы чужая запись просто не находилась:\n```sql\nSELECT id, total FROM orders WHERE id = ? AND owner_id = ?\n```\nВладельца берут из токена, а не из параметров. Запрос вида `/orders?user_id=5` с верой в `user_id` — та же дыра.\n\nСлучайные номера (UUID) вместо 1, 2, 3 мешают перебору, но проверку **не заменяют**: номер попадёт в ссылку, в письмо, в чужой журнал.\n\nПроверяйте и вложенные адреса: в `/users/5/orders/1059` чужим может быть и человек, и заказ. И все методы: часто закрывают `GET`, а `DELETE` забывают.\n\n### Сосед BOLA: чужое действие\nЕсли не проверена роль, это **BFLA** (Broken Function Level Authorization): обычный покупатель угадывает адрес `/admin/users` или меняет `GET` на `DELETE`. Лекарство — зависимость на весь раздел, а не на каждый обработчик: `APIRouter(prefix=\"/admin\", dependencies=[Depends(admin_only)])`. Новый обработчик внутри раздела будет закрыт сам.\n\n## Массовое присваивание: лишнее поле в запросе\nПокупатель меняет имя в профиле: `PATCH /me` с телом `{\"name\": \"Анна\"}`. А хитрый добавляет поле, которого в форме нет: `{\"name\": \"Анна\", \"role\": \"admin\"}`. Если сервер переносит в базу всё присланное, человек сам назначил себя администратором:\n```python\nfrom pydantic import BaseModel, ConfigDict, Field, ValidationError\n\nuser = {\"id\": 5, \"name\": \"Аня\", \"role\": \"buyer\", \"balance\": 0}\nbody = {\"name\": \"Анна\", \"role\": \"admin\"}\n\nprint({**user, **body}[\"role\"])            # admin\n\nclass ProfileChange(BaseModel):\n    model_config = ConfigDict(extra=\"forbid\")\n    name: str | None = Field(None, min_length=1, max_length=50)\n\ntry:\n    ProfileChange(**body)\nexcept ValidationError as error:\n    print(error.errors()[0][\"loc\"], error.errors()[0][\"type\"])     # ('role',) extra_forbidden\nchange = ProfileChange(name=\"Анна\").model_dump(exclude_unset=True)\nprint({**user, **change}[\"role\"])          # buyer\n```\nЗащита — **белый список**: отдельная модель на каждое действие, в ней только то, что человек вправе менять. Без `extra=\"forbid\"` Pydantic молча отбросит лишнее поле. Это тоже безопасно, но с запретом ошибка видна сразу.\n\nСписок запрещённых полей не работает: завтра в таблице появится столбец `is_partner`, и внести его в запреты забудут.\n\n## Утечка данных: лишнее поле в ответе\nОбратная сторона той же беды. Сервер отдаёт запись целиком, а приложение показывает два поля из десяти. Разработчику кажется, что всё хорошо. Но ответ виден в инструментах браузера, и там лежат телефон, внутренняя пометка и хеш пароля.\n\nВ списке OWASP оба случая объединены под именем **Broken Object Property Level Authorization**. Лекарство то же: модель ответа с перечисленными полями.\n```python\nfrom fastapi import FastAPI\nfrom fastapi.testclient import TestClient\nfrom pydantic import BaseModel\n\nclass PublicUser(BaseModel):\n    id: int\n    name: str\n\napp = FastAPI()\n\n@app.get(\"/users/{number}\", response_model=PublicUser)\ndef show(number: int):\n    return {\"id\": number, \"name\": \"Аня\", \"phone\": \"+1555\", \"password_hash\": \"x1\"}\n\nprint(TestClient(app).get(\"/users/5\").json())      # {'id': 5, 'name': 'Аня'}\n```\nДанные утекают и другими путями:\n- **Текст ошибки.** Трассировка с запросом SQL рассказывает об устройстве сервера. Наружу — общая фраза и номер случая, подробности — в журнал.\n- **Разные ответы на входе.** «Нет такого пользователя» и «Неверный пароль» позволяют собрать список клиентов. Отвечайте одинаково.\n- **Списки и поиск.** Детали закрыли, а `/search` или выгрузка в CSV показывает чужое.\n- **Кеш.** Личному ответу нужен заголовок `Cache-Control: no-store`, иначе его может сохранить посредник.\n\n## Лимиты: запрос, который съест сервер\nОдин запрос `?per_page=1000000` или картинка на гигабайт положат сервер без всякого взлома. Ограничивают всё, у чего есть размер: тело, длину списков и строк, вложенность JSON, страницу, время работы, число запросов.\n\nОтдельно берегите то, за что платите: SMS, письма, вызовы чужих платных API. И форму входа: лимит нужен и на адрес, и на аккаунт. Иначе пароли к одному аккаунту переберут с тысячи адресов.\n\nБывает, что каждый запрос честный, а вред в количестве. Робот скупил все билеты за секунду и перепродаёт. OWASP называет это **доступом к важному бизнес-процессу**. Помогают лимит на человека, подтверждение телефона и проверка «вы не робот» на нужном шаге.\n\n## Настройки, забытые адреса, чужие сервисы\n**CORS.** Браузер не даёт чужому сайту читать ответы вашего API, пока вы не разрешили. Опасная ошибка — повторять в `Access-Control-Allow-Origin` любой присланный `Origin` и добавлять `Access-Control-Allow-Credentials: true`. Тогда любой сайт прочтёт данные вошедшего человека. Сравнивайте с точным списком, а при нескольких адресах добавляйте `Vary: Origin`. И помните: CORS ограничивает только браузер, `curl` его не замечает. Защитой от чужих запросов он не служит.\n\n**Забытые адреса.** Версию 1 «отключили», но она отвечает, без новых проверок. Тестовый сервер смотрит в интернет с копией настоящей базы. Ведите **опись**: какие адреса есть, кто владелец, когда отключить. Сверяйте её с журналом: запросы к адресам, которых в описании нет, — сигнал.\n\n**SSRF.** Сервер открывает ссылку, которую прислал пользователь. О проверке адреса вы читали в уроке о вебхуках.\n\n**Чужие API.** Ответ партнёра — тоже внешние данные. Его проверяют моделью, ограничивают размер и время и не подставляют в SQL. Взломают партнёра — придут к вам.\n\n## Журнал и аудит\nБез журнала о взломе узнают от клиентов. Записывают **события безопасности**: входы и неудачные входы, отказы `401` и `403`, `404` на чужие записи, смену прав, выгрузки, удаление. В каждой строке — время в UTC, кто, что сделал, с какой записью, итог, адрес и номер запроса.\n\nСам журнал не должен стать утечкой. Пароли, токены, номера карт и заголовок `Authorization` туда не пишут:\n```python\nSECRET = (\"password\", \"token\", \"secret\", \"authorization\")\n\ndef mask(data):\n    if isinstance(data, dict):\n        return {key: \"***\" if any(word in key.lower() for word in SECRET) else mask(value)\n                for key, value in data.items()}\n    if isinstance(data, list):\n        return [mask(item) for item in data]\n    return data\n\nprint(mask({\"user\": \"anna\", \"Password\": \"qwerty\", \"items\": [{\"api_token\": \"t1\", \"n\": 2}]}))\n# {'user': 'anna', 'Password': '***', 'items': [{'api_token': '***', 'n': 2}]}\n```\nЧужой текст в журнале тоже опасен: перевод строки внутри имени создаст поддельную запись. Пишите журнал в JSON, там перевод строки станет `\\n`.\n\n### Чем аудит отличается от журнала\nОбычный журнал помогает найти ошибку. **Аудит** отвечает на вопрос «кто это сделал» через полгода, в споре. Его нельзя исправлять, даже администратору. Записи отправляют на отдельный сервер, где разрешено только добавление, или связывают в цепочку. В каждую запись входит хеш предыдущей, и правка посередине ломает все следующие:\n```python\nimport hashlib\n\ndef chain(lines):\n    last, result = \"0\", []\n    for line in lines:\n        last = hashlib.sha256(f\"{last}|{line}\".encode()).hexdigest()\n        result.append(last)\n    return result\n\nreal = chain([\"anna вошла\", \"anna удалила 7\", \"anna вышла\"])\nfake = chain([\"anna вошла\", \"oleg удалил 7\", \"anna вышла\"])\nprint([a == b for a, b in zip(real, fake)])       # [True, False, False]\n```\nПоследний хеш хранят отдельно, иначе злоумышленник пересчитает всю цепочку заново.\n\nЖурнал, который никто не читает, бесполезен. Настройте сигналы: много `401` с одного адреса, один человек получил `404` на пятьдесят разных заказов за минуту, выгрузка в три часа ночи.\n\n## Проверка доступа тестами\nПрава проверяют не глазами, а таблицей: строки — роли, столбцы — действия, в клетке ожидаемый код. Тест проходит её целиком:\n```python\nRULES = {\n    (\"гость\", \"GET /orders/1\"): 401,\n    (\"хозяин\", \"GET /orders/1\"): 200,\n    (\"чужой\", \"GET /orders/1\"): 404,\n    (\"чужой\", \"DELETE /products/5\"): 403,\n}\n\ndef server(role, request):                      # вместо настоящего API\n    if role == \"гость\":\n        return 401\n    return 200 if request.startswith(\"GET\") else 403\n\nfor (role, request), expected in RULES.items():\n    got = server(role, request)\n    if got != expected:\n        print(f\"{role}: {request} — ждали {expected}, получили {got}\")\n# чужой: GET /orders/1 — ждали 404, получили 200\n```\nГлавные тесты здесь — на отказ. Тест «хозяин видит заказ» дыру не найдёт, её найдёт «чужой не видит». Добавили адрес — добавьте строку в таблицу.\n\n## Чек-лист OWASP API\nДесять пунктов издания 2023 года и вопрос к себе по каждому:\n- **API1, BOLA.** Проверен ли владелец каждой записи, во всех методах?\n- **API2, Broken Authentication.** Есть ли лимит на вход, проверяются ли срок и подпись токена?\n- **API3, Object Property Level.** Перечислены ли поля на вход и на выход?\n- **API4, Unrestricted Resource Consumption.** У всего ли есть предел?\n- **API5, BFLA.** Закрыты ли служебные действия по роли?\n- **API6, Sensitive Business Flows.** Что будет, если честное действие повторит робот тысячу раз?\n- **API7, SSRF.** Ходит ли сервер по чужим ссылкам?\n- **API8, Security Misconfiguration.** HTTPS, CORS, отладка выключена, ошибки без подробностей?\n- **API9, Improper Inventory Management.** Известны ли все адреса и версии?\n- **API10, Unsafe Consumption of APIs.** Проверяются ли ответы партнёров?\n\nПроходите список перед выпуском и после каждой большой переделки. Часть работы берут на себя программы: сканеры зависимостей, поиск секретов в репозитории, тесты по описанию OpenAPI. Но BOLA они находят плохо: программа не знает, чей это заказ. Это знаете вы.\n\n## Типичные ошибки\n- Проверяют вход и забывают о владельце записи.\n- Берут `user_id` или `role` из тела запроса.\n- Считают UUID или скрытую кнопку защитой.\n- Запрещают опасные поля вместо того, чтобы разрешить нужные.\n- Пишут в журнал тело запроса целиком, вместе с паролем.\n- Тестируют только успешные случаи.\n\n## Итоги\n- Вход, действие, запись, поля — четыре проверки в каждом запросе.\n- BOLA: владельца берут из токена, чужое и несуществующее дают одинаковый `404`.\n- Белый список полей нужен и в запросе, и в ответе.\n- Предел нужен всему: размеру, частоте, времени, деньгам.\n- Журнал пишут без секретов, аудит защищают от правки, на сигналы реагируют.\n- Таблица ролей превращается в тесты, и главные из них — на отказ.",
  "tasks": [
   {
    "q": "Определите код ответа на запрос к заказу.\n\nВходные данные:\nПервая строка — объект JSON: номер заказа и его владелец. Вторая — целое число n (от 1 до 30). Далее n строк «кто роль действие номер». Кто — имя или «-», если вход не выполнен. Роль — buyer, support или admin. Действие — read или delete.\n\nВыходные данные:\nДля каждого запроса один код, проверки по порядку. 401 — вход не выполнен. 403 — удалять может только admin. 404 — заказа нет или buyer читает чужой заказ; support и admin видят все заказы. 200 — чтение удалось, 204 — удалено. Удалённого заказа больше нет.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\norders = json.loads(input())\nfor _ in range(int(input())):\n    user, role, action, number = input().split()\n    if user == \"-\":\n        print(401)\n    elif action == \"delete\" and role != \"admin\":\n        print(403)\n    elif number not in orders or (role == \"buyer\" and orders[number] != user):\n        print(404)\n    elif action == \"delete\":\n        del orders[number]\n        print(204)\n    else:\n        print(200)",
    "method": "Порядок проверок виден снаружи: покупатель получает 403 на удаление даже несуществующего заказа и ничего о нём не узнаёт. Чужой и несуществующий заказ при чтении неотличимы, оба дают 404.",
    "tests": [
     {
      "input": "{\"1058\": \"anna\", \"1059\": \"oleg\"}\n5\nanna buyer read 1058\nanna buyer read 1059\nanna buyer read 7\n- buyer read 1058\nanna buyer delete 1058",
      "expected": "200\n404\n404\n401\n403"
     },
     {
      "input": "{\"1\": \"anna\"}\n4\nkate support read 1\nroot admin delete 1\nanna buyer read 1\nroot admin delete 1",
      "expected": "200\n204\n404\n404"
     },
     {
      "input": "{}\n2\n- admin delete 5\nkate support delete 5",
      "expected": "401\n403"
     }
    ]
   },
   {
    "q": "Защитите изменение профиля от лишних полей. Каждой роли разрешён свой список.\n\nВходные данные:\nПервая строка — роль: buyer, manager или admin. Вторая — запись из базы (объект JSON). Третья — тело запроса (объект JSON). buyer меняет name и phone; manager — ещё discount; admin — ещё role.\n\nВыходные данные:\nЕсли в теле есть запрещённые или незнакомые поля, одна строка «422: » и их имена по алфавиту через запятую с пробелом, запись не меняется. Иначе одна строка — изменённая запись (json.dumps с ensure_ascii=False, порядок полей как в базе). Все разрешённые поля в записи есть.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nallowed = {\"buyer\": {\"name\", \"phone\"}}\nallowed[\"manager\"] = allowed[\"buyer\"] | {\"discount\"}\nallowed[\"admin\"] = allowed[\"manager\"] | {\"role\"}\nrole = input()\nrecord = json.loads(input())\nbody = json.loads(input())\nextra = sorted(body.keys() - allowed[role])\nif extra:\n    print(\"422:\", \", \".join(extra))\nelse:\n    print(json.dumps({**record, **body}, ensure_ascii=False))",
    "method": "Код нигде не перечисляет запрещённое: разность множеств сама находит всё, чего нет в белом списке, даже поле, которое добавят в таблицу через год. Роль при этом берётся из токена, а не из тела запроса.",
    "tests": [
     {
      "input": "buyer\n{\"id\": 5, \"name\": \"Аня\", \"phone\": \"1\", \"discount\": 0, \"role\": \"buyer\"}\n{\"name\": \"Анна\", \"role\": \"admin\", \"balance\": 100}",
      "expected": "422: balance, role"
     },
     {
      "input": "manager\n{\"id\": 5, \"name\": \"Аня\", \"phone\": \"1\", \"discount\": 0, \"role\": \"buyer\"}\n{\"discount\": 15}",
      "expected": "{\"id\": 5, \"name\": \"Аня\", \"phone\": \"1\", \"discount\": 15, \"role\": \"buyer\"}"
     },
     {
      "input": "admin\n{\"id\": 5, \"name\": \"Аня\", \"phone\": \"1\", \"discount\": 0, \"role\": \"buyer\"}\n{\"role\": \"manager\", \"id\": 1}",
      "expected": "422: id"
     }
    ]
   },
   {
    "q": "Определите вид уязвимости в четырёх историях. Возможные ответы: BOLA, BFLA, SSRF, Inventory. Каждый подходит ровно один раз.\n\n1. Покупатель отправил DELETE /products/5, и товар исчез из каталога.\n2. Покупатель заменил номер в адресе и скачал чужой счёт.\n3. Версию v1 не отключили, и в ней нет ограничения на число попыток входа.\n4. Сервис загружает картинку по ссылке и по просьбе пользователя открыл внутренний адрес 10.0.0.5.\n\nЧто нужно написать:\nЧетыре строки вида «номер ответ», например «5 CORS».",
    "lang": "text",
    "starter": "",
    "solution": "1 BFLA\n2 BOLA\n3 Inventory\n4 SSRF",
    "method": "BOLA и BFLA легко спутать. Спросите: действие само по себе разрешено этому человеку? Скачивать счета можно, но только свои, — это BOLA. Удалять товары покупателю нельзя вовсе — это BFLA.",
    "tests": [
     {
      "check": "has(/^1\\s*[-–—:.)]?\\s*BFLA\\.?$/im) && has(/^2\\s*[-–—:.)]?\\s*BOLA\\.?$/im)",
      "label": "Случаи 1 и 2"
     },
     {
      "check": "has(/^3\\s*[-–—:.)]?\\s*Inventory\\.?$/im)",
      "label": "Случай 3"
     },
     {
      "check": "has(/^4\\s*[-–—:.)]?\\s*SSRF\\.?$/im)",
      "label": "Случай 4"
     }
    ]
   },
   {
    "q": "Очистите запись перед отправкой в журнал.\n\nВходные данные:\nОдна строка — объект JSON с любой вложенностью.\n\nВыходные данные:\nОдна строка — тот же объект (json.dumps с ensure_ascii=False), где значения заменены по правилам. Если в имени поля без учёта регистра есть password, token, secret или authorization, значение любого вида становится «***». Если имя поля ровно email, у адреса остаются первая буква и часть от знака «@»: a***@example.com. Если имя ровно card, остаются последние четыре знака: ***4242. Значения email и card всегда строки.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nWORDS = (\"password\", \"token\", \"secret\", \"authorization\")\n\ndef clean(name, value):\n    if any(word in name.lower() for word in WORDS):\n        return \"***\"\n    if name == \"email\":\n        return value[:1] + \"***\" + value[value.rfind(\"@\"):]\n    if name == \"card\":\n        return \"***\" + value[-4:]\n    if isinstance(value, dict):\n        return {key: clean(key, item) for key, item in value.items()}\n    if isinstance(value, list):\n        return [clean(\"\", item) for item in value]\n    return value\n\nprint(json.dumps(clean(\"\", json.loads(input())), ensure_ascii=False))",
    "method": "Функция рекурсивная, ведь секрет может лежать на любой глубине. Совпадение ищем внутри имени, поэтому попадутся и access_token, и newPassword. Лучше скрыть лишнее, чем пропустить один пароль.",
    "tests": [
     {
      "input": "{\"user\": \"anna\", \"password\": \"qwerty\", \"email\": \"anna@example.com\"}",
      "expected": "{\"user\": \"anna\", \"password\": \"***\", \"email\": \"a***@example.com\"}"
     },
     {
      "input": "{\"headers\": {\"Authorization\": \"Bearer t1\", \"Accept\": \"*/*\"}, \"items\": [{\"access_token\": {\"v\": 1}, \"n\": 2}]}",
      "expected": "{\"headers\": {\"Authorization\": \"***\", \"Accept\": \"*/*\"}, \"items\": [{\"access_token\": \"***\", \"n\": 2}]}"
     },
     {
      "input": "{\"order\": 7, \"pay\": {\"card\": \"4242424242424242\", \"sum\": 10.5}, \"tags\": [\"ok\", 1]}",
      "expected": "{\"order\": 7, \"pay\": {\"card\": \"***4242\", \"sum\": 10.5}, \"tags\": [\"ok\", 1]}"
     }
    ]
   },
   {
    "q": "Найдите в журнале тех, кто перебирает чужие заказы.\n\nТаблицы:\naccess_log — журнал запросов: id, user_name (кто), order_id (номер заказа), status (код ответа), minute (номер минуты, целое число).\n\nВыходные данные:\nСтолбцы user_name, minute и число разных заказов. Показать случаи, когда один человек за одну минуту получил код 404 не меньше чем на три разных заказа. Порядок: сначала большее число заказов, затем user_name и minute по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT user_name, minute, COUNT(DISTINCT order_id) AS orders\nFROM access_log\nWHERE status = 404\nGROUP BY user_name, minute\nHAVING COUNT(DISTINCT order_id) >= 3\nORDER BY orders DESC, user_name, minute;",
    "method": "Слово DISTINCT здесь главное: человек, который пять раз обновил страницу одного удалённого заказа, никого не перебирает. Условие на строки стоит в WHERE, а условие на готовую группу — в HAVING.",
    "tests": [
     {
      "setup": "CREATE TABLE access_log (id INTEGER, user_name TEXT, order_id INTEGER, status INTEGER, minute INTEGER);\nINSERT INTO access_log VALUES (1,'oleg',1,404,10),(2,'oleg',2,404,10),(3,'oleg',3,404,10),(4,'oleg',4,200,10),(5,'anna',7,404,10),(6,'anna',7,404,10),(7,'anna',7,404,10);",
      "expected": "oleg|10|3"
     },
     {
      "setup": "CREATE TABLE access_log (id INTEGER, user_name TEXT, order_id INTEGER, status INTEGER, minute INTEGER);\nINSERT INTO access_log VALUES (1,'kate',1,404,5),(2,'kate',2,404,5),(3,'kate',3,404,6),(4,'boris',1,404,5),(5,'boris',2,404,5),(6,'boris',3,404,5),(7,'boris',4,404,5),(8,'anna',1,404,9),(9,'anna',2,404,9),(10,'anna',3,404,9);",
      "expected": "boris|5|4\nanna|9|3"
     },
     {
      "setup": "CREATE TABLE access_log (id INTEGER, user_name TEXT, order_id INTEGER, status INTEGER, minute INTEGER);\nINSERT INTO access_log VALUES (1,'max',1,404,2),(2,'max',2,404,2),(3,'max',3,404,2),(4,'max',1,404,1),(5,'max',5,404,1),(6,'max',6,404,1),(7,'max',9,403,1);",
      "expected": "max|1|3\nmax|2|3"
     }
    ]
   },
   {
    "q": "Ответьте на запросы браузера по правилам CORS. Разрешённые сайты заданы точным списком.\n\nВходные данные:\nПервая строка — разрешённые адреса через пробел. Вторая — целое число n (от 1 до 20). Далее n строк со значением заголовка Origin или «-», если его нет.\n\nВыходные данные:\nДля каждого запроса одна строка. Нет заголовка — «без заголовков». Адрес есть в списке — «Access-Control-Allow-Origin: АДРЕС; Access-Control-Allow-Credentials: true; Vary: Origin», где АДРЕС — запись из списка. Иначе «Vary: Origin». Сравниваются схема, узел и порт без учёта регистра; порт 443 у https и 80 у http считается указанным по умолчанию.",
    "lang": "python",
    "starter": "",
    "solution": "from urllib.parse import urlsplit\n\ndef parts(address):\n    url = urlsplit(address.lower())\n    try:\n        port = url.port\n    except ValueError:\n        return None\n    return url.scheme, url.hostname, port or {\"https\": 443, \"http\": 80}.get(url.scheme)\n\nallowed = {parts(item): item for item in input().split()}\nfor _ in range(int(input())):\n    origin = input()\n    if origin == \"-\":\n        print(\"без заголовков\")\n    elif parts(origin) in allowed:\n        print(f\"Access-Control-Allow-Origin: {allowed[parts(origin)]}; \"\n              \"Access-Control-Allow-Credentials: true; Vary: Origin\")\n    else:\n        print(\"Vary: Origin\")",
    "method": "Адрес сравнивают целиком, по частям. Проверки «начинается с» и «содержит» обходятся: https://shop.example.com.evil.example тоже начинается с нужного адреса. Особое значение null, которое присылают страницы из файла, в список не входит и получает отказ.",
    "tests": [
     {
      "input": "https://shop.example.com https://admin.example.com:8443\n4\nhttps://shop.example.com\nhttps://shop.example.com.evil.example\nhttp://shop.example.com\n-",
      "expected": "Access-Control-Allow-Origin: https://shop.example.com; Access-Control-Allow-Credentials: true; Vary: Origin\nVary: Origin\nVary: Origin\nбез заголовков"
     },
     {
      "input": "https://admin.example.com:8443\n3\nhttps://admin.example.com\nhttps://ADMIN.example.com:8443\nnull",
      "expected": "Vary: Origin\nAccess-Control-Allow-Origin: https://admin.example.com:8443; Access-Control-Allow-Credentials: true; Vary: Origin\nVary: Origin"
     },
     {
      "input": "https://a.example\n2\nhttps://a.example:443\nhttps://a.example:99999",
      "expected": "Access-Control-Allow-Origin: https://a.example; Access-Control-Allow-Credentials: true; Vary: Origin\nVary: Origin"
     }
    ]
   },
   {
    "q": "Остановите слишком тяжёлое тело запроса ещё до работы с ним.\n\nВходные данные:\nПервая строка — четыре целых числа: наибольший размер тела в байтах, наибольшая вложенность, наибольшая длина списка, наибольшая длина строки. Вторая — тело запроса: правильный JSON.\n\nВыходные данные:\nОдна строка — первая найденная причина в таком порядке: «413 тело», «422 вложенность», «422 список», «422 строка»; если всё в порядке, «ок». Размер считается в байтах UTF-8. Вложенность числа или строки равна 0, у объекта и списка — на 1 больше самой глубокой из вложенных (у пустого 1). Длина строк проверяется у значений, не у имён полей.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ndef measure(value):\n    \"\"\"Возвращает вложенность, самый длинный список и самую длинную строку.\"\"\"\n    if isinstance(value, str):\n        return 0, 0, len(value)\n    if not isinstance(value, (dict, list)):\n        return 0, 0, 0\n    items = value.values() if isinstance(value, dict) else value\n    found = [measure(item) for item in items]\n    depth = max((item[0] for item in found), default=0) + 1\n    size = max((item[1] for item in found), default=0)\n    text = max((item[2] for item in found), default=0)\n    return depth, max(size, len(value)) if isinstance(value, list) else size, text\n\nmax_bytes, max_depth, max_list, max_text = map(int, input().split())\nbody = input()\nif len(body.encode()) > max_bytes:\n    print(\"413 тело\")\nelse:\n    depth, size, text = measure(json.loads(body))\n    if depth > max_depth:\n        print(\"422 вложенность\")\n    elif size > max_list:\n        print(\"422 список\")\n    elif text > max_text:\n        print(\"422 строка\")\n    else:\n        print(\"ок\")",
    "method": "Размер проверяется до разбора: разбирать гигабайт, чтобы отказать, поздно. В настоящем сервисе его ограничивает ещё и веб-сервер. Русская буква занимает два байта, поэтому для размера берётся encode, а для длины строки — обычный len.",
    "tests": [
     {
      "input": "100 3 3 10\n{\"items\": [{\"id\": 1}, {\"id\": 2}], \"note\": \"спасибо\"}",
      "expected": "ок"
     },
     {
      "input": "20 9 9 9\n{\"note\": \"длинный текст\"}",
      "expected": "413 тело"
     },
     {
      "input": "200 2 2 5\n{\"a\": [1, 2, 3], \"b\": {\"c\": {}}, \"d\": \"abcdefgh\"}",
      "expected": "422 вложенность"
     }
    ]
   },
   {
    "q": "Проведите опись API: сравните описание с журналом запросов.\n\nВходные данные:\nПервая строка — объект JSON: операция вида «GET /v2/orders/{id}» и её состояние: active или deprecated. Вторая — целое число n (от 1 до 50). Далее n строк «метод путь». Часть в фигурных скобках совпадает с любой одной непустой частью пути.\n\nВыходные данные:\nТри строки. «неизвестные: » — запросы, которых нет в описании, без повторов, в порядке появления, через «, ». «устаревшие: » — операции deprecated, к которым ещё обращаются, в порядке описания, с числом запросов: «GET /v1/orders x3». «забытые: » — операции active, к которым не обращались, в порядке описания. Пустой список заменяется знаком «-». Запросу подходит не больше одной операции.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nspec = json.loads(input())\n\ndef matches(operation, request):\n    left = operation.replace(\" \", \"/\").split(\"/\")\n    right = request.replace(\" \", \"/\").split(\"/\")\n    return len(left) == len(right) and all(\n        a == b or (a.startswith(\"{\") and b != \"\") for a, b in zip(left, right))\n\ncount = dict.fromkeys(spec, 0)\nunknown = []\nfor _ in range(int(input())):\n    request = input()\n    found = next((operation for operation in spec if matches(operation, request)), None)\n    if found:\n        count[found] += 1\n    elif request not in unknown:\n        unknown.append(request)\nold = [f\"{name} x{count[name]}\" for name in spec if spec[name] == \"deprecated\" and count[name]]\nidle = [name for name in spec if spec[name] == \"active\" and not count[name]]\nfor title, items in ((\"неизвестные\", unknown), (\"устаревшие\", old), (\"забытые\", idle)):\n    print(f\"{title}:\", \", \".join(items) or \"-\")",
    "method": "Каждая строка ведёт к делу. Неизвестный адрес либо забыли описать, либо его не должно быть вовсе. За устаревшим стоят клиенты, которых пора предупредить. А забытая операция — лишняя дверь: если она не нужна, её закрывают.",
    "tests": [
     {
      "input": "{\"GET /v2/orders/{id}\": \"active\", \"POST /v2/orders\": \"active\", \"GET /v1/orders\": \"deprecated\"}\n6\nGET /v2/orders/7\nGET /v1/orders\nGET /debug\nGET /v1/orders\nDELETE /v2/orders/7\nGET /debug",
      "expected": "неизвестные: GET /debug, DELETE /v2/orders/7\nустаревшие: GET /v1/orders x2\nзабытые: POST /v2/orders"
     },
     {
      "input": "{\"GET /a\": \"active\", \"GET /b\": \"deprecated\"}\n1\nGET /a",
      "expected": "неизвестные: -\nустаревшие: -\nзабытые: -"
     },
     {
      "input": "{\"GET /users/{id}/orders\": \"active\"}\n2\nGET /users/5/orders/9\nGET /users//orders",
      "expected": "неизвестные: GET /users/5/orders/9, GET /users//orders\nустаревшие: -\nзабытые: GET /users/{id}/orders"
     }
    ]
   },
   {
    "q": "Проверьте журнал аудита, записи которого связаны хешами. Хеш записи — SHA-256 в шестнадцатеричном виде от строки «хеш предыдущей|текст», у первой записи вместо хеша предыдущей стоит 0. В журнале хранятся первые 8 знаков каждого хеша, но в цепочке участвует полный.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 50). Далее n строк «хеш текст»: 8 знаков, пробел и текст до конца строки. Последняя строка — 8 знаков хеша последней записи, сохранённые отдельно.\n\nВыходные данные:\nОдна строка: «запись K испорчена», где K — номер первой записи, чей хеш не сошёлся; «журнал подменён», если все записи сошлись, но последний хеш не равен сохранённому; иначе «цел».",
    "lang": "python",
    "starter": "",
    "solution": "import hashlib\n\nlast = \"0\"\nbroken = None\nfor number in range(1, int(input()) + 1):\n    saved, text = input().split(\" \", 1)\n    last = hashlib.sha256(f\"{last}|{text}\".encode()).hexdigest()\n    if broken is None and last[:8] != saved:\n        broken = number\nanchor = input()\nif broken:\n    print(f\"запись {broken} испорчена\")\nelif last[:8] != anchor:\n    print(\"журнал подменён\")\nelse:\n    print(\"цел\")",
    "method": "Цикл читает все строки до конца, даже когда ошибка найдена, иначе сохранённый хеш прочитался бы не из той строки. Второй пример показывает, зачем хранить последний хеш отдельно: удалили последнюю запись, и остаток цепочки выглядит безупречно.",
    "tests": [
     {
      "input": "3\n3c2b1cec anna вошла\ndd264858 anna удалила 7\n8c597665 anna вышла\n8c597665",
      "expected": "цел"
     },
     {
      "input": "2\n3c2b1cec anna вошла\ndd264858 anna удалила 7\n8c597665",
      "expected": "журнал подменён"
     },
     {
      "input": "3\n3c2b1cec anna вошла\ndd264858 oleg удалил 7\n8c597665 anna вышла\n8c597665",
      "expected": "запись 2 испорчена"
     }
    ]
   },
   {
    "q": "Сравните ожидаемые права с тем, что ответил сервер, и найдите дыры.\n\nВходные данные:\nПервая строка — роли через пробел. Вторая — целое число n (от 1 до 30). Далее n строк: метод, путь и по два кода на каждую роль в том же порядке — ожидаемый и полученный, всё через пробел.\n\nВыходные данные:\nПо строке на каждое расхождение, сначала все дыры, затем все прочие ошибки; внутри групп порядок строк таблицы, затем порядок ролей. Дыра: ожидался отказ (код от 400), а получен успех (от 200 до 299): «ДЫРА роль метод путь». Остальные расхождения: «ошибка роль метод путь: ждали A, получили B». Последняя строка — «дыр D, ошибок E».",
    "lang": "python",
    "starter": "",
    "solution": "roles = input().split()\nholes, errors = [], []\nfor _ in range(int(input())):\n    method, path, *codes = input().split()\n    codes = list(map(int, codes))\n    for role, expected, got in zip(roles, codes[::2], codes[1::2]):\n        if expected == got:\n            continue\n        if expected >= 400 and 200 <= got < 300:\n            holes.append(f\"ДЫРА {role} {method} {path}\")\n        else:\n            errors.append(f\"ошибка {role} {method} {path}: ждали {expected}, получили {got}\")\nfor line in holes + errors:\n    print(line)\nprint(f\"дыр {len(holes)}, ошибок {len(errors)}\")",
    "method": "Расхождения не равны по важности. Если хозяин получил 403, он пожалуется сам. О лишнем 200 не расскажет никто, поэтому дыры идут первыми. Код 403 вместо 404 тоже попал в ошибки: он выдаёт, что чужая запись существует.",
    "tests": [
     {
      "input": "guest owner stranger\n3\nGET /orders/1 401 401 200 200 404 200\nDELETE /orders/1 401 401 204 403 404 404\nGET /products 200 200 200 200 200 200",
      "expected": "ДЫРА stranger GET /orders/1\nошибка owner DELETE /orders/1: ждали 204, получили 403\nдыр 1, ошибок 1"
     },
     {
      "input": "buyer admin\n2\nGET /admin/users 403 403 200 200\nPOST /products 403 403 201 201",
      "expected": "дыр 0, ошибок 0"
     },
     {
      "input": "guest buyer\n2\nGET /orders/1 401 500 404 403\nDELETE /products/5 401 204 403 204",
      "expected": "ДЫРА guest DELETE /products/5\nДЫРА buyer DELETE /products/5\nошибка guest GET /orders/1: ждали 401, получили 500\nошибка buyer GET /orders/1: ждали 404, получили 403\nдыр 2, ошибок 2"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что такое BOLA?",
    "o": [
     "Сервер не проверил, чья это запись",
     "Сервер не проверил, есть ли токен",
     "Клиент отправил слишком большое тело",
     "Клиент использовал старую версию API"
    ],
    "a": 0,
    "e": "Человек вошёл честно, но по чужому номеру получает чужую запись. Нужна проверка владельца в каждом запросе."
   },
   {
    "q": "Почему на чужой заказ отвечают 404, а не 403?",
    "o": [
     "Чтобы не подтверждать, что заказ существует",
     "Чтобы ответ занимал меньше места",
     "Потому что 403 подходит только для входа",
     "Потому что браузер не понимает код 403"
    ],
    "a": 0,
    "e": "По разнице ответов можно узнать, какие номера заняты. Одинаковый 404 ничего не выдаёт."
   },
   {
    "q": "Номера заказов заменили на случайные UUID. Нужна ли проверка владельца?",
    "o": [
     "Нет, такой номер невозможно угадать",
     "Нет, UUID уже содержит имя владельца",
     "Да, но только в запросах на удаление",
     "Да, номер может попасть в чужие руки"
    ],
    "a": 3,
    "e": "UUID мешает перебору, но ссылки пересылают, сохраняют и пишут в журналы. Право доступа он не проверяет."
   },
   {
    "q": "Как надёжнее защититься от массового присваивания?",
    "o": [
     "Перечислить поля, которые менять нельзя",
     "Убрать лишние поля из формы на сайте",
     "Перечислить поля, которые можно менять",
     "Записывать тело запроса в журнал"
    ],
    "a": 2,
    "e": "Белый список не устаревает: новое поле таблицы закрыто, пока его не разрешили явно."
   },
   {
    "q": "Приложение показывает только имя, но API отдаёт и телефон. Это проблема?",
    "o": [
     "Нет, ведь на экране телефона нет",
     "Да, весь ответ виден любому клиенту",
     "Нет, если запрос идёт по HTTPS",
     "Да, но только в мобильной версии"
    ],
    "a": 1,
    "e": "Ответ легко посмотреть в инструментах браузера. Сервер должен отдавать лишь перечисленные поля."
   },
   {
    "q": "Где взять номер пользователя для проверки прав?",
    "o": [
     "Из проверенного токена или сессии",
     "Из поля user_id в теле запроса",
     "Из параметра user_id в адресе",
     "Из заголовка Origin в запросе"
    ],
    "a": 0,
    "e": "Всё, что клиент присылает сам, он может подменить. Верить можно только проверенному токену."
   },
   {
    "q": "От чего защищает CORS?",
    "o": [
     "От чтения ответов чужим сайтом в браузере",
     "От любых запросов, сделанных через curl",
     "От перебора паролей на странице входа",
     "От перехвата данных по дороге к серверу"
    ],
    "a": 0,
    "e": "Правила CORS исполняет только браузер. Другие программы их не замечают, поэтому проверка доступа нужна всё равно."
   },
   {
    "q": "Что нельзя писать в журнал запросов?",
    "o": [
     "Заголовок Authorization с токеном",
     "Номер запроса и время в UTC",
     "Код ответа и адрес клиента",
     "Имя пользователя и его действие"
    ],
    "a": 0,
    "e": "Токен из журнала откроет чужой аккаунт каждому, кто этот журнал прочтёт."
   },
   {
    "q": "Зачем хранить последний хеш журнала аудита отдельно?",
    "o": [
     "Иначе записи нельзя будет прочитать",
     "Иначе журнал займёт вдвое больше места",
     "Иначе хеши перестанут быть уникальными",
     "Иначе цепочку можно пересчитать целиком"
    ],
    "a": 3,
    "e": "Кто может менять файл, может заново посчитать и хеши. Отдельно сохранённое значение выдаст подмену."
   },
   {
    "q": "Какой тест найдёт дыру в правах доступа?",
    "o": [
     "Чужой человек получает отказ на заказ",
     "Хозяин видит свой заказ с кодом 200",
     "Список товаров открывается за секунду",
     "Пустое тело запроса даёт ошибку 422"
    ],
    "a": 0,
    "e": "Успешные случаи работают и при дыре. Нужны проверки, что тем, кому нельзя, действительно отказано."
   }
  ]
 }
]);
