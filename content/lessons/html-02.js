addLessons("html", [
 {
  "id": "html-5",
  "body": "\n## Зачем нужны формы\nДо сих пор наши страницы только показывали информацию: текст, списки, картинки, таблицы. Но почти любой настоящий сайт ещё и **принимает** данные от пользователя: поиск, вход в личный кабинет, регистрация, оформление заказа, отзыв, опрос, загрузка файла. Для всего этого в HTML есть **формы** — набор элементов, в которые человек вводит данные, и механизм отправки этих данных на сервер.\n\nФорма в HTML отвечает за три вещи:\n- **поля** — куда вводить: строки, флажки, переключатели, выпадающие списки, большие текстовые области;\n- **подписи** — что именно вводить: «Имя», «Email», «Пароль»;\n- **отправку** — куда и каким способом отправить введённое.\n\nОбработку данных (сохранение в базу, проверку пароля) выполняет сервер — это уже не HTML. Но браузер умеет многое сам: показывать подходящую клавиатуру на телефоне, проверять обязательные поля, формат email, длину текста и диапазон чисел. Всё это включается обычными атрибутами, без единой строки JavaScript.\n\n## Элемент form\nВсе поля формы размещаются внутри контейнера `<form>`. У него два главных атрибута:\n- `action` — адрес, куда отправить данные (например, `/search` или `https://example.com/order`). Если его нет, данные уйдут на адрес текущей страницы;\n- `method` — способ отправки: `get` (по умолчанию) или `post`.\n```html\n<form action=\"/search\" method=\"get\">\n  <input type=\"text\" name=\"q\">\n  <button type=\"submit\">Найти</button>\n</form>\n```\nЕсли ввести в поле слово «кошки» и нажать кнопку, браузер перейдёт по адресу `/search?q=кошки` (русские буквы будут закодированы). Часть после `?` называется **строкой запроса**: пары `имя=значение`, соединённые знаком `&`.\n\n### GET или POST\n- **GET** добавляет данные прямо в адрес. Такой адрес можно сохранить в закладки, отправить другу, обновить страницу без вопросов. Подходит для поиска, фильтров, сортировки — всего, что только **читает** данные.\n- **POST** передаёт данные в теле запроса, они не видны в адресной строке. Используйте его, когда форма **меняет** что-то на сервере: регистрация, заказ, отправка сообщения, вход с паролем.\n```text\nGET:  /search?q=html&page=2          ← данные видны в адресе\nPOST: /login  (тело: login=anna&password=secret)\n```\n> Пароль никогда не отправляют методом GET: он окажется в адресной строке, истории браузера и журналах сервера.\n\n## Атрибут name — без него данных нет\nЭто самая частая ошибка новичков: поле нарисовано, пользователь в него ввёл текст, а сервер ничего не получил. Причина — у поля нет атрибута `name`. Браузер отправляет **только те поля, у которых есть имя**, и именно имя становится ключом в паре `name=value`.\n```html\n<input type=\"text\">                 <!-- не отправится вообще -->\n<input type=\"text\" name=\"city\">     <!-- отправится как city=... -->\n```\nИмена пишут латиницей, без пробелов: `email`, `first_name`, `phone`. Значение поля хранится в атрибуте `value`; у текстовых полей его можно задать заранее (тогда поле будет уже заполнено).\n\n## Элемент input и его типы\n`<input>` — пустой элемент (без закрывающего тега), который превращается в разные поля в зависимости от атрибута `type`. Если тип не указан, получается обычная текстовая строка `type=\"text\"`.\n```html\n<input type=\"text\" name=\"name\">         <!-- обычная строка -->\n<input type=\"email\" name=\"email\">       <!-- email: браузер проверит наличие @ -->\n<input type=\"password\" name=\"pass\">     <!-- символы скрыты точками -->\n<input type=\"number\" name=\"qty\">        <!-- число, со стрелками -->\n<input type=\"tel\" name=\"phone\">         <!-- телефон: цифровая клавиатура на смартфоне -->\n<input type=\"url\" name=\"site\">          <!-- адрес сайта -->\n<input type=\"search\" name=\"q\">          <!-- поле поиска -->\n<input type=\"date\" name=\"birthday\">     <!-- выбор даты в календаре -->\n<input type=\"time\" name=\"start\">        <!-- время -->\n<input type=\"color\" name=\"color\">       <!-- выбор цвета -->\n<input type=\"range\" name=\"volume\" min=\"0\" max=\"10\">  <!-- ползунок -->\n<input type=\"file\" name=\"avatar\">       <!-- выбор файла -->\n<input type=\"hidden\" name=\"token\" value=\"abc123\">   <!-- невидимое поле -->\n```\nПочему не писать везде `text`? Правильный тип даёт сразу несколько бонусов: на телефоне появляется подходящая клавиатура (для `email` — с символом @, для `tel` — цифры), браузер сам проверяет формат, а программы для незрячих объявляют, что это за поле.\n\n### Флажки: checkbox\nФлажок (галочка) — для ответов «да/нет» и для выбора **нескольких** вариантов из списка.\n```html\n<input type=\"checkbox\" name=\"agree\" id=\"agree\">\n<label for=\"agree\">Согласен с условиями</label>\n\n<input type=\"checkbox\" name=\"topics\" value=\"html\" id=\"t1\" checked>\n<label for=\"t1\">HTML</label>\n<input type=\"checkbox\" name=\"topics\" value=\"css\" id=\"t2\">\n<label for=\"t2\">CSS</label>\n```\nОтправляются только **отмеченные** флажки. Если у флажка нет `value`, отправится `agree=on`. Атрибут `checked` отмечает флажок заранее.\n\n### Переключатели: radio\nРадиокнопки позволяют выбрать **ровно один** вариант из нескольких. Их объединяет одинаковый `name`: в группе с общим именем может быть отмечена только одна кнопка.\n```html\n<p>Размер:</p>\n<input type=\"radio\" name=\"size\" value=\"s\" id=\"size-s\">\n<label for=\"size-s\">S</label>\n<input type=\"radio\" name=\"size\" value=\"m\" id=\"size-m\" checked>\n<label for=\"size-m\">M</label>\n<input type=\"radio\" name=\"size\" value=\"l\" id=\"size-l\">\n<label for=\"size-l\">L</label>\n<!-- отправится size=m -->\n```\nЕсли дать кнопкам разные имена, они перестанут быть группой и можно будет отметить все сразу — частая ошибка. И обязательно указывайте `value`, иначе сервер получит бесполезное `size=on`.\n\n## Подписи: label\nКаждое поле должно иметь понятную подпись. Для этого есть элемент `<label>`, и его связь с полем — не формальность:\n- клик по подписи ставит фокус в поле или переключает флажок — попасть по крупному тексту легче, чем по маленькому квадратику;\n- экранный диктор зачитывает подпись, когда пользователь попадает в поле;\n- поле без подписи для незрячего пользователя — просто «поле ввода, пустое».\n\nСвязать подпись с полем можно двумя способами.\n```html\n<!-- 1. Явная связь: for у label = id у поля -->\n<label for=\"email\">Email</label>\n<input type=\"email\" id=\"email\" name=\"email\">\n\n<!-- 2. Неявная: поле вложено внутрь label -->\n<label>\n  Имя\n  <input type=\"text\" name=\"name\">\n</label>\n```\nЗначение `for` должно в точности совпадать с `id` поля, а `id` на странице уникален. Оба способа корректны; явный удобнее, когда подпись и поле стоят в разных местах разметки.\n\n### placeholder — не замена label\nАтрибут `placeholder` показывает серую подсказку внутри пустого поля: `placeholder=\"anna@example.com\"`. Но как только человек начинает печатать, подсказка исчезает — и уже не видно, что это было за поле. Кроме того, серый текст часто плохо читается. Поэтому `placeholder` — это **пример** значения, а подпись всегда делается через `label`.\n\n## Многострочный текст: textarea\nДля отзывов, комментариев и сообщений нужен большой текстовый блок — `<textarea>`. Это парный элемент: начальный текст пишется между тегами, а не в `value`.\n```html\n<label for=\"msg\">Сообщение</label>\n<textarea id=\"msg\" name=\"message\" rows=\"5\" cols=\"40\" maxlength=\"500\"></textarea>\n```\n`rows` и `cols` задают видимый размер в строках и символах. Частая ошибка — пробелы и переносы между `<textarea>` и `</textarea>`: они станут содержимым поля, и `placeholder` не будет виден.\n\n## Выпадающие списки: select и option\n`<select>` — список вариантов, из которых выбирается один. Каждый вариант — элемент `<option>`, его `value` и отправляется на сервер, а текст между тегами видит пользователь.\n```html\n<label for=\"city\">Город</label>\n<select id=\"city\" name=\"city\">\n  <option value=\"\">— выберите город —</option>\n  <option value=\"msk\">Москва</option>\n  <option value=\"spb\" selected>Санкт-Петербург</option>\n  <option value=\"kzn\">Казань</option>\n</select>\n<!-- отправится city=spb -->\n```\nАтрибут `selected` выбирает вариант заранее. С атрибутом `multiple` можно выбрать несколько пунктов (с зажатым Ctrl), но пользоваться таким списком неудобно — для нескольких вариантов чаще ставят флажки.\n\nДлинные списки удобно делить на группы через `<optgroup label=\"...\">`:\n```html\n<select name=\"car\">\n  <optgroup label=\"Отечественные\">\n    <option value=\"lada\">Lada</option>\n  </optgroup>\n  <optgroup label=\"Зарубежные\">\n    <option value=\"kia\">Kia</option>\n    <option value=\"skoda\">Skoda</option>\n  </optgroup>\n</select>\n```\n\n### Подсказки ввода: datalist\n`<datalist>` даёт список подсказок для обычного текстового поля: пользователь может выбрать вариант или ввести свой. Связь — через атрибут `list` у `input` и `id` у `datalist`.\n```html\n<input type=\"text\" name=\"browser\" list=\"browsers\">\n<datalist id=\"browsers\">\n  <option value=\"Chrome\">\n  <option value=\"Firefox\">\n  <option value=\"Safari\">\n</datalist>\n```\n\n## Кнопки\nФорму отправляет кнопка. Лучший вариант — элемент `<button>`, внутри которого может быть любой текст и даже иконка. Его поведение определяет `type`:\n- `type=\"submit\"` — отправить форму (значение по умолчанию внутри формы);\n- `type=\"reset\"` — сбросить все поля к начальным значениям (нужно редко и часто раздражает);\n- `type=\"button\"` — ничего не делает сама по себе, используется вместе с JavaScript.\n```html\n<button type=\"submit\">Отправить</button>\n<button type=\"reset\">Очистить</button>\n<button type=\"button\">Показать пароль</button>\n```\nЕсть и старый вариант `<input type=\"submit\" value=\"Отправить\">` — он работает так же, но внутрь него нельзя ничего вложить. Указывайте `type` всегда явно: кнопка без типа внутри формы считается кнопкой отправки, и «вспомогательная» кнопка неожиданно отправит форму.\n\nОтправить форму можно и клавишей Enter в текстовом поле — поэтому кнопка отправки нужна даже в форме из одного поля.\n\n## Группировка: fieldset и legend\nКогда полей много, их объединяют в смысловые группы: «Контакты», «Адрес доставки», «Способ оплаты». Группу оборачивают в `<fieldset>`, а её название пишут в `<legend>` — первым элементом внутри.\n```html\n<fieldset>\n  <legend>Способ оплаты</legend>\n  <label><input type=\"radio\" name=\"pay\" value=\"card\" checked> Картой</label>\n  <label><input type=\"radio\" name=\"pay\" value=\"cash\"> Наличными</label>\n</fieldset>\n```\nПо умолчанию браузер рисует вокруг группы рамку с названием. Особенно важен `fieldset` для групп радиокнопок и флажков: экранный диктор прочитает «Способ оплаты, группа» и затем «Картой, переключатель» — человек поймёт, о чём вопрос. Атрибут `disabled` на `fieldset` отключает сразу все поля внутри.\n\n## Встроенная проверка данных\nБраузер может проверить поля ещё до отправки. Если что-то не так, форма не отправится, а рядом с полем появится подсказка. Проверки задаются атрибутами:\n- `required` — поле обязательно (для флажка — должен быть отмечен, для группы радиокнопок — что-то выбрано);\n- `minlength` и `maxlength` — минимальная и максимальная длина текста;\n- `min`, `max`, `step` — диапазон и шаг для `number`, `range`, `date`;\n- `pattern` — регулярное выражение, которому должно соответствовать всё значение;\n- сам `type`: `email` проверит, что это похоже на адрес, `url` — что это ссылка.\n```html\n<input type=\"text\" name=\"login\" required minlength=\"3\" maxlength=\"20\">\n<input type=\"number\" name=\"age\" min=\"18\" max=\"120\" step=\"1\">\n<input type=\"text\" name=\"zip\" pattern=\"[0-9]{6}\" title=\"6 цифр\">\n<input type=\"email\" name=\"email\" required>\n```\nШаблон `pattern=\"[0-9]{6}\"` означает «ровно шесть цифр»: браузер сам проверяет значение целиком, символы `^` и `$` не нужны. Атрибут `title` браузер добавит к сообщению об ошибке — расскажите в нём, какой формат ожидается.\n\n> Проверка в браузере — это удобство для пользователя, а не защита. Любой может отправить данные в обход формы, поэтому сервер обязан проверять всё заново.\n\nАтрибут `novalidate` на `<form>` отключает встроенную проверку целиком — так делают, когда проверку полностью берёт на себя JavaScript.\n\n## Полезные атрибуты полей\n- `value` — начальное значение;\n- `placeholder` — пример значения внутри пустого поля;\n- `disabled` — поле выключено: недоступно и **не отправляется**;\n- `readonly` — поле только для чтения: изменить нельзя, но значение **отправляется**;\n- `autofocus` — фокус в поле сразу при загрузке страницы (используйте только для одного поля);\n- `autocomplete` — подсказка браузеру для автозаполнения: `name`, `email`, `tel`, `street-address`, `current-password`, `new-password`, `off`;\n- `checked` и `selected` — отмеченный флажок или выбранный пункт списка.\n```html\n<input type=\"email\" name=\"email\" autocomplete=\"email\">\n<input type=\"password\" name=\"password\" autocomplete=\"current-password\">\n<input type=\"text\" name=\"promo\" value=\"SALE10\" readonly>\n```\nПравильный `autocomplete` экономит пользователю время: браузер подставит сохранённые имя, адрес и телефон одним нажатием.\n\n## Собираем всё вместе\nФорма заказа, в которой есть всё изученное:\n```html\n<form action=\"/order\" method=\"post\">\n  <fieldset>\n    <legend>Контакты</legend>\n    <label for=\"name\">Имя</label>\n    <input type=\"text\" id=\"name\" name=\"name\" required autocomplete=\"name\">\n\n    <label for=\"phone\">Телефон</label>\n    <input type=\"tel\" id=\"phone\" name=\"phone\" required placeholder=\"+7 900 000-00-00\">\n  </fieldset>\n\n  <fieldset>\n    <legend>Доставка</legend>\n    <label><input type=\"radio\" name=\"delivery\" value=\"courier\" checked> Курьером</label>\n    <label><input type=\"radio\" name=\"delivery\" value=\"pickup\"> Самовывоз</label>\n  </fieldset>\n\n  <label for=\"comment\">Комментарий к заказу</label>\n  <textarea id=\"comment\" name=\"comment\" rows=\"3\" maxlength=\"300\"></textarea>\n\n  <label><input type=\"checkbox\" name=\"agree\" required> Согласен с условиями</label>\n\n  <button type=\"submit\">Оформить заказ</button>\n</form>\n```\nСервер получит примерно так: `name=Анна&phone=...&delivery=courier&comment=...&agree=on`.\n\n## Типичные ошибки\n- Нет `name` у поля — данные не отправляются.\n- Подпись просто текстом рядом, без `label` или с `for`, не совпадающим с `id`.\n- `placeholder` вместо подписи.\n- Радиокнопки одной группы с разными `name` — можно выбрать все сразу.\n- Нет `value` у радиокнопок и флажков — сервер получает `on`.\n- Пароль отправляется методом GET.\n- Вложенная форма в форму — так нельзя, формы не вкладываются.\n- Кнопка без `type` внутри формы, которая должна была делать что-то другое, отправляет форму.\n- Тип `text` для всего подряд вместо `email`, `tel`, `number`.\n\n## Практические советы\n- Ставьте подпись над полем или слева от него, а не внутри.\n- Просите только действительно нужные данные: каждое лишнее поле снижает число заполненных форм.\n- Отмечайте обязательные поля и атрибутом `required`, и визуально (например, звёздочкой в подписи).\n- Для телефона используйте `type=\"tel\"`, а не `number`: у номера бывают плюс, пробелы и дефисы, а ведущие нули не должны пропадать.\n- Проверяйте форму с клавиатуры: Tab переходит между полями, пробел отмечает флажок, стрелки переключают радиокнопки, Enter отправляет.\n",
  "tasks": [
   {
    "q": "Создайте форму поиска по сайту: поле для запроса и кнопку.\n\nЧто должно быть на странице:\n- форма <form> с атрибутами action=\"/search\" и method=\"get\";\n- внутри формы — поле <input type=\"search\"> с name=\"q\";\n- внутри формы — кнопка <button type=\"submit\"> с текстом «Найти».",
    "lang": "html",
    "starter": "",
    "solution": "<form action=\"/search\" method=\"get\">\n  <input type=\"search\" name=\"q\">\n  <button type=\"submit\">Найти</button>\n</form>",
    "method": "Форма — контейнер <form>; action задаёт адрес, method — способ отправки. Поиск только читает данные, поэтому подходит GET: запрос попадёт в адрес вида /search?q=... Поле обязательно должно иметь name, иначе его значение не отправится. Кнопка с type=\"submit\" отправляет форму.",
    "tests": [
     {
      "check": "doc.querySelector('form')?.getAttribute('action') === '/search' && (doc.querySelector('form').getAttribute('method') || '').toLowerCase() === 'get'",
      "label": "Форма с action=\"/search\" и method=\"get\""
     },
     {
      "check": "doc.querySelector('form input[type=\"search\"]')?.getAttribute('name') === 'q'",
      "label": "Внутри формы поле type=\"search\" с name=\"q\""
     },
     {
      "check": "doc.querySelector('form button[type=\"submit\"]')?.textContent.trim() === 'Найти'",
      "label": "Кнопка отправки с текстом «Найти»"
     }
    ]
   },
   {
    "q": "Сделайте поле для ввода email с подписью, связанной с полем.\n\nЧто должно быть на странице:\n- поле <input> с атрибутами type=\"email\", id=\"email\" и name=\"email\";\n- поле обязательное: у него атрибут required;\n- подпись <label for=\"email\"> с текстом «Email» (for совпадает с id поля).",
    "lang": "html",
    "starter": "",
    "solution": "<form>\n  <label for=\"email\">Email</label>\n  <input type=\"email\" id=\"email\" name=\"email\" required>\n</form>",
    "method": "Явная связь подписи и поля: значение атрибута for у label совпадает с id поля. Тип email включает проверку формата и клавиатуру с символом @ на телефоне, а required не даст отправить пустое поле.",
    "tests": [
     {
      "check": "doc.querySelector('input#email')?.getAttribute('type') === 'email' && doc.querySelector('input#email').getAttribute('name') === 'email'",
      "label": "Поле type=\"email\" с id=\"email\" и name=\"email\""
     },
     {
      "check": "doc.querySelector('label[for=\"email\"]')?.textContent.trim() === 'Email'",
      "label": "label for=\"email\" с текстом «Email»"
     },
     {
      "check": "doc.querySelector('input#email')?.hasAttribute('required') === true",
      "label": "Поле обязательное (required)"
     }
    ]
   },
   {
    "q": "Сверстайте форму входа на сайт: логин, пароль и кнопка.\n\nЧто должно быть на странице:\n- форма <form action=\"/login\" method=\"post\">;\n- поле логина <input type=\"text\" name=\"login\"> со связанной подписью <label>;\n- поле пароля <input type=\"password\" name=\"password\"> со связанной подписью <label>;\n- кнопка отправки (<button type=\"submit\"> или <input type=\"submit\">) с текстом «Войти».",
    "lang": "html",
    "starter": "",
    "solution": "<form action=\"/login\" method=\"post\">\n  <label for=\"login\">Логин</label>\n  <input type=\"text\" id=\"login\" name=\"login\" autocomplete=\"username\">\n\n  <label for=\"password\">Пароль</label>\n  <input type=\"password\" id=\"password\" name=\"password\" autocomplete=\"current-password\">\n\n  <button type=\"submit\">Войти</button>\n</form>",
    "method": "Вход меняет состояние на сервере и содержит пароль, поэтому метод — POST: данные уйдут в теле запроса, а не в адресе. Тип password скрывает символы. Каждое поле получает label с for, равным id поля. Проверка использует свойство labels — список подписей, связанных с полем.",
    "tests": [
     {
      "check": "doc.querySelector('form')?.getAttribute('action') === '/login' && (doc.querySelector('form').getAttribute('method') || '').toLowerCase() === 'post'",
      "label": "Форма с action=\"/login\" и method=\"post\""
     },
     {
      "check": "doc.querySelector('input[type=\"text\"][name=\"login\"]')?.labels.length > 0 && doc.querySelector('input[type=\"password\"][name=\"password\"]')?.labels.length > 0",
      "label": "Поля login и password есть, и у каждого связанная подпись"
     },
     {
      "check": "(() => { const b = doc.querySelector('form button[type=\"submit\"], form input[type=\"submit\"]'); return !!b && (b.textContent.trim() === 'Войти' || b.value === 'Войти'); })()",
      "label": "Кнопка отправки «Войти»"
     }
    ]
   },
   {
    "q": "Создайте выбор размера футболки радиокнопками: можно выбрать только один вариант.\n\nЧто должно быть на странице:\n- ровно три поля <input type=\"radio\"> с одинаковым name=\"size\";\n- их значения: value=\"s\", value=\"m\" и value=\"l\";\n- заранее выбран (атрибут checked) только вариант со значением m;\n- у каждой радиокнопки есть связанная подпись <label>.",
    "lang": "html",
    "starter": "",
    "solution": "<form>\n  <p>Размер:</p>\n  <input type=\"radio\" name=\"size\" value=\"s\" id=\"size-s\">\n  <label for=\"size-s\">S</label>\n  <input type=\"radio\" name=\"size\" value=\"m\" id=\"size-m\" checked>\n  <label for=\"size-m\">M</label>\n  <input type=\"radio\" name=\"size\" value=\"l\" id=\"size-l\">\n  <label for=\"size-l\">L</label>\n</form>",
    "method": "Группу радиокнопок образует общий name — тогда выбрать можно только одну. value у каждой кнопки разный: именно он уйдёт на сервер (size=m). Атрибут checked выбирает вариант заранее. Подписи связаны через for/id, поэтому кликать можно по букве размера.",
    "tests": [
     {
      "check": "doc.querySelectorAll('input[type=\"radio\"][name=\"size\"]').length === 3 && [...doc.querySelectorAll('input[type=\"radio\"][name=\"size\"]')].map(r => r.value).sort().join() === 'l,m,s'",
      "label": "Три радиокнопки name=\"size\" со значениями s, m, l"
     },
     {
      "check": "doc.querySelectorAll('input[type=\"radio\"][checked]').length === 1 && doc.querySelector('input[type=\"radio\"][checked]').value === 'm'",
      "label": "Заранее выбран только вариант m"
     },
     {
      "check": "[...doc.querySelectorAll('input[type=\"radio\"]')].every(r => r.labels.length > 0)",
      "label": "У каждой радиокнопки есть подпись"
     }
    ]
   },
   {
    "q": "Сделайте выбор интересующих тем флажками: можно отметить несколько.\n\nЧто должно быть на странице:\n- не меньше трёх полей <input type=\"checkbox\"> с общим name=\"topics\";\n- у каждого флажка свой непустой value, и все value разные;\n- каждый флажок вложен внутрь своего <label>, где есть и текст подписи (неявная связь: <label><input …> Текст</label>).",
    "lang": "html",
    "starter": "",
    "solution": "<form>\n  <label><input type=\"checkbox\" name=\"topics\" value=\"html\"> HTML</label>\n  <label><input type=\"checkbox\" name=\"topics\" value=\"css\"> CSS</label>\n  <label><input type=\"checkbox\" name=\"topics\" value=\"js\"> JavaScript</label>\n</form>",
    "method": "Флажки позволяют выбрать несколько вариантов; на сервер уйдут только отмеченные, например topics=html&topics=js. Разные value нужны, чтобы понять, какие именно отмечены. Если поле вложено в label, связь возникает автоматически, for и id не нужны.",
    "tests": [
     {
      "check": "doc.querySelectorAll('input[type=\"checkbox\"][name=\"topics\"]').length >= 3",
      "label": "Минимум три флажка name=\"topics\""
     },
     {
      "check": "(() => { const v = [...doc.querySelectorAll('input[type=\"checkbox\"][name=\"topics\"]')].map(c => c.getAttribute('value')); return v.every(x => x && x.trim()) && new Set(v).size === v.length; })()",
      "label": "У всех флажков разные непустые value"
     },
     {
      "check": "[...doc.querySelectorAll('input[type=\"checkbox\"]')].every(c => c.parentElement.tagName === 'LABEL' && c.parentElement.textContent.trim().length > 0)",
      "label": "Каждый флажок вложен в label с текстом"
     }
    ]
   },
   {
    "q": "Создайте выпадающий список для выбора города.\n\nЧто должно быть на странице:\n- список <select> с атрибутами id=\"city\" и name=\"city\";\n- подпись <label for=\"city\"> с текстом «Город»;\n- внутри <select> не меньше четырёх <option>, у каждого непустой value;\n- ровно один <option> выбран заранее атрибутом selected.",
    "lang": "html",
    "starter": "",
    "solution": "<form>\n  <label for=\"city\">Город</label>\n  <select id=\"city\" name=\"city\">\n    <option value=\"msk\">Москва</option>\n    <option value=\"spb\" selected>Санкт-Петербург</option>\n    <option value=\"kzn\">Казань</option>\n    <option value=\"nsk\">Новосибирск</option>\n  </select>\n</form>",
    "method": "select — контейнер, option — варианты. Пользователь видит текст между тегами option, а на сервер уходит value. selected выбирает пункт заранее. Подпись связывается со списком так же, как с полем input: for = id.",
    "tests": [
     {
      "check": "doc.querySelector('select#city')?.getAttribute('name') === 'city' && doc.querySelector('label[for=\"city\"]')?.textContent.trim() === 'Город'",
      "label": "select id=\"city\" name=\"city\" и подпись «Город»"
     },
     {
      "check": "doc.querySelectorAll('select#city option').length >= 4 && [...doc.querySelectorAll('select#city option')].every(o => (o.getAttribute('value') || '').trim().length > 0)",
      "label": "Минимум 4 варианта, у всех непустой value"
     },
     {
      "check": "doc.querySelectorAll('select#city option[selected]').length === 1",
      "label": "Ровно один вариант выбран заранее"
     }
    ]
   },
   {
    "q": "Добавьте многострочное поле для отзыва с ограничением длины.\n\nЧто должно быть на странице:\n- элемент <textarea> с атрибутами id=\"review\" и name=\"review\";\n- связанная с ним подпись <label> с текстом «Ваш отзыв»;\n- атрибуты rows=\"5\" (высота — 5 строк) и maxlength=\"500\" (не больше 500 символов);\n- атрибут required; изначально поле пустое (между <textarea> и </textarea> ничего нет).",
    "lang": "html",
    "starter": "",
    "solution": "<form>\n  <label for=\"review\">Ваш отзыв</label>\n  <textarea id=\"review\" name=\"review\" rows=\"5\" maxlength=\"500\" required></textarea>\n  <button type=\"submit\">Отправить</button>\n</form>",
    "method": "Для многострочного текста используется парный элемент textarea; rows задаёт видимую высоту, maxlength не даст ввести больше 500 символов, required сделает поле обязательным. Закрывающий тег ставьте сразу после открывающего, иначе пробелы станут содержимым поля.",
    "tests": [
     {
      "check": "doc.querySelector('textarea#review')?.getAttribute('name') === 'review' && doc.querySelector('textarea#review').labels.length > 0 && doc.querySelector('textarea#review').labels[0].textContent.trim() === 'Ваш отзыв'",
      "label": "textarea id=\"review\" name=\"review\" с подписью «Ваш отзыв»"
     },
     {
      "check": "doc.querySelector('textarea#review')?.getAttribute('rows') === '5' && doc.querySelector('textarea#review').getAttribute('maxlength') === '500'",
      "label": "rows=\"5\" и maxlength=\"500\""
     },
     {
      "check": "doc.querySelector('textarea#review')?.hasAttribute('required') === true && doc.querySelector('textarea#review').value === ''",
      "label": "Поле обязательное и изначально пустое"
     }
    ]
   },
   {
    "q": "Сделайте форму регистрации со встроенной проверкой данных браузером.\n\nЧто должно быть на странице:\n- поле <input name=\"login\"> — обязательное (required), с minlength=\"3\" и maxlength=\"20\";\n- поле <input name=\"age\"> с type=\"number\", min=\"18\" и max=\"120\";\n- поле <input name=\"zip\"> (почтовый индекс) с pattern=\"[0-9]{6}\" — ровно шесть цифр;\n- у каждого поля input (кроме кнопки) есть связанная подпись <label>;\n- кнопка отправки: <button type=\"submit\"> или <input type=\"submit\">.",
    "lang": "html",
    "starter": "",
    "solution": "<form action=\"/register\" method=\"post\">\n  <label for=\"login\">Логин</label>\n  <input type=\"text\" id=\"login\" name=\"login\" required minlength=\"3\" maxlength=\"20\">\n\n  <label for=\"age\">Возраст</label>\n  <input type=\"number\" id=\"age\" name=\"age\" min=\"18\" max=\"120\">\n\n  <label for=\"zip\">Индекс</label>\n  <input type=\"text\" id=\"zip\" name=\"zip\" pattern=\"[0-9]{6}\" title=\"6 цифр\">\n\n  <button type=\"submit\">Зарегистрироваться</button>\n</form>",
    "method": "Каждое ограничение — отдельный атрибут: required, minlength/maxlength для длины текста, min/max для диапазона чисел, pattern для формата. Браузер проверит всё до отправки и покажет подсказку. Помните, что сервер всё равно должен проверять данные сам.",
    "tests": [
     {
      "check": "(() => { const l = doc.querySelector('input[name=\"login\"]'); return !!l && l.required && l.getAttribute('minlength') === '3' && l.getAttribute('maxlength') === '20'; })()",
      "label": "login: required, minlength=\"3\", maxlength=\"20\""
     },
     {
      "check": "(() => { const a = doc.querySelector('input[name=\"age\"]'); return !!a && a.getAttribute('type') === 'number' && a.getAttribute('min') === '18' && a.getAttribute('max') === '120'; })()",
      "label": "age: type=\"number\", min=\"18\", max=\"120\""
     },
     {
      "check": "doc.querySelector('input[name=\"zip\"]')?.getAttribute('pattern') === '[0-9]{6}' && [...doc.querySelectorAll('input:not([type=\"submit\"])')].every(i => i.labels.length > 0) && doc.querySelector('button[type=\"submit\"], input[type=\"submit\"]') !== null",
      "label": "zip с pattern=\"[0-9]{6}\", у всех полей подписи, есть кнопка отправки"
     }
    ]
   },
   {
    "q": "Разбейте форму заказа на две смысловые группы полей.\n\nЧто должно быть на странице:\n- ровно два элемента <fieldset>, и у каждого первым элементом внутри идёт <legend>;\n- первая группа: <legend> с текстом «Контакты», внутри поле <input name=\"name\"> и поле <input type=\"tel\" name=\"phone\">;\n- вторая группа: <legend> с текстом «Доставка», внутри две радиокнопки name=\"delivery\" со значениями courier и pickup.",
    "lang": "html",
    "starter": "",
    "solution": "<form action=\"/order\" method=\"post\">\n  <fieldset>\n    <legend>Контакты</legend>\n    <label for=\"name\">Имя</label>\n    <input type=\"text\" id=\"name\" name=\"name\" required>\n    <label for=\"phone\">Телефон</label>\n    <input type=\"tel\" id=\"phone\" name=\"phone\" required>\n  </fieldset>\n  <fieldset>\n    <legend>Доставка</legend>\n    <label><input type=\"radio\" name=\"delivery\" value=\"courier\" checked> Курьером</label>\n    <label><input type=\"radio\" name=\"delivery\" value=\"pickup\"> Самовывоз</label>\n  </fieldset>\n  <button type=\"submit\">Заказать</button>\n</form>",
    "method": "fieldset объединяет связанные поля в группу, legend — её название, и стоит он первым дочерним элементом. Для радиокнопок группа особенно важна: экранный диктор сначала прочитает вопрос «Доставка», потом варианты. Телефон — type=\"tel\": на смартфоне откроется цифровая клавиатура.",
    "tests": [
     {
      "check": "doc.querySelectorAll('fieldset').length === 2 && [...doc.querySelectorAll('fieldset')].every(f => f.firstElementChild?.tagName === 'LEGEND')",
      "label": "Две группы fieldset, у каждой legend первым элементом"
     },
     {
      "check": "(() => { const f = [...doc.querySelectorAll('fieldset')].find(x => x.querySelector('legend')?.textContent.trim() === 'Контакты'); return !!f && !!f.querySelector('input[name=\"name\"]') && f.querySelector('input[name=\"phone\"]')?.getAttribute('type') === 'tel'; })()",
      "label": "Группа «Контакты» с полями name и phone (tel)"
     },
     {
      "check": "(() => { const f = [...doc.querySelectorAll('fieldset')].find(x => x.querySelector('legend')?.textContent.trim() === 'Доставка'); return !!f && [...f.querySelectorAll('input[type=\"radio\"][name=\"delivery\"]')].map(r => r.value).sort().join() === 'courier,pickup'; })()",
      "label": "Группа «Доставка» с радиокнопками courier и pickup"
     }
    ]
   },
   {
    "q": "Исправьте форму обратной связи из стартового кода: сейчас у полей нет имён, подписи — просто текст, а у кнопки нет типа.\n\nЧто должно быть на странице:\n- форма <form action=\"/feedback\" method=\"post\">;\n- четыре поля (имя, email, тема-select, сообщение-textarea), и у каждого есть атрибут name и связанная подпись <label>;\n- поле email имеет type=\"email\" (такое поле на странице одно);\n- кнопка — <button type=\"submit\">.",
    "lang": "html",
    "starter": "<form>\n  Имя\n  <input type=\"text\">\n  Email\n  <input type=\"text\">\n  Тема\n  <select>\n    <option>Вопрос</option>\n    <option>Жалоба</option>\n  </select>\n  Сообщение\n  <textarea></textarea>\n  <button>Отправить</button>\n</form>",
    "solution": "<form action=\"/feedback\" method=\"post\">\n  <label for=\"name\">Имя</label>\n  <input type=\"text\" id=\"name\" name=\"name\" required>\n\n  <label for=\"email\">Email</label>\n  <input type=\"email\" id=\"email\" name=\"email\" required>\n\n  <label for=\"topic\">Тема</label>\n  <select id=\"topic\" name=\"topic\">\n    <option value=\"question\">Вопрос</option>\n    <option value=\"complaint\">Жалоба</option>\n  </select>\n\n  <label for=\"message\">Сообщение</label>\n  <textarea id=\"message\" name=\"message\" rows=\"5\"></textarea>\n\n  <button type=\"submit\">Отправить</button>\n</form>",
    "method": "Пройдитесь по каждому полю по чек-листу: есть ли name (без него данные не уйдут), есть ли label, связанный через for/id, подходит ли type. Текст рядом с полем — не подпись: он не связан с полем ни для клика, ни для экранного диктора. Кнопке явно задайте type=\"submit\". Для select полезно задать value у вариантов.",
    "tests": [
     {
      "check": "doc.querySelector('form')?.getAttribute('action') === '/feedback' && (doc.querySelector('form').getAttribute('method') || '').toLowerCase() === 'post' && doc.querySelector('form button[type=\"submit\"]') !== null",
      "label": "Форма post на /feedback с button type=\"submit\""
     },
     {
      "check": "(() => { const f = [...doc.querySelectorAll('input:not([type=\"submit\"]):not([type=\"hidden\"]), select, textarea')]; return f.length >= 4 && f.every(el => (el.getAttribute('name') || '').trim() && el.labels.length > 0); })()",
      "label": "У всех четырёх полей есть name и подпись label"
     },
     {
      "check": "doc.querySelectorAll('input[type=\"email\"][name]').length === 1",
      "label": "Поле email имеет type=\"email\""
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Какой атрибут поля обязателен, чтобы его значение было отправлено на сервер?",
    "o": [
     "id",
     "name",
     "placeholder",
     "type"
    ],
    "a": 1,
    "e": "Браузер отправляет только поля с атрибутом name — имя становится ключом в паре имя=значение."
   },
   {
    "q": "Каким методом лучше отправлять форму входа с паролем?",
    "o": [
     "GET",
     "POST",
     "Любым, разницы нет",
     "Методом не важно, важен action"
    ],
    "a": 1,
    "e": "GET помещает данные в адрес — пароль попадёт в историю и журналы. POST передаёт данные в теле запроса."
   },
   {
    "q": "Как связать <label> с полем <input id=\"phone\">?",
    "o": [
     "<label name=\"phone\">",
     "<label id=\"phone\">",
     "<label for=\"phone\">",
     "<label href=\"#phone\">"
    ],
    "a": 2,
    "e": "Атрибут for у label должен совпадать с id поля. Второй способ — вложить поле внутрь label."
   },
   {
    "q": "Что объединяет радиокнопки в одну группу, где можно выбрать только один вариант?",
    "o": [
     "Одинаковый id",
     "Одинаковый value",
     "Общий fieldset",
     "Одинаковый name"
    ],
    "a": 3,
    "e": "Радиокнопки с одинаковым name образуют группу: отметить можно только одну из них."
   },
   {
    "q": "Почему placeholder не заменяет label?",
    "o": [
     "Подсказка исчезает при вводе и часто плохо читается",
     "placeholder не поддерживается браузерами",
     "placeholder отправляется на сервер вместо значения",
     "placeholder работает только в textarea"
    ],
    "a": 0,
    "e": "Как только пользователь начал печатать, подсказка пропадает, и непонятно, что это за поле. Подпись должна быть всегда."
   },
   {
    "q": "Что отправится на сервер для отмеченного флажка <input type=\"checkbox\" name=\"agree\"> без value?",
    "o": [
     "agree=true",
     "agree=1",
     "agree=on",
     "Ничего"
    ],
    "a": 2,
    "e": "Если value не задан, браузер отправляет значение on. Неотмеченный флажок не отправляется вовсе."
   },
   {
    "q": "Чем disabled отличается от readonly?",
    "o": [
     "Ничем",
     "disabled-поле не отправляется, readonly — отправляется",
     "readonly-поле не отправляется, disabled — отправляется",
     "readonly работает только для чисел"
    ],
    "a": 1,
    "e": "Оба запрещают изменение, но значение disabled-поля не уходит на сервер, а readonly — уходит."
   },
   {
    "q": "Что делает кнопка <button> без атрибута type внутри формы?",
    "o": [
     "Ничего",
     "Сбрасывает форму",
     "Отправляет форму",
     "Вызывает ошибку"
    ],
    "a": 2,
    "e": "По умолчанию type у кнопки в форме — submit, поэтому тип стоит указывать явно."
   },
   {
    "q": "Какой атрибут проверит, что в поле ровно шесть цифр?",
    "o": [
     "maxlength=\"6\"",
     "pattern=\"[0-9]{6}\"",
     "type=\"number\" max=\"6\"",
     "size=\"6\""
    ],
    "a": 1,
    "e": "pattern задаёт регулярное выражение для всего значения; maxlength ограничивает лишь длину, но пропустит буквы."
   },
   {
    "q": "Для чего нужны <fieldset> и <legend>?",
    "o": [
     "Для таблиц внутри формы",
     "Чтобы отправлять несколько форм сразу",
     "Чтобы скрыть поля",
     "Чтобы сгруппировать связанные поля и дать группе название"
    ],
    "a": 3,
    "e": "fieldset объединяет поля, legend подписывает группу — это помогает и зрячим, и пользователям экранных дикторов."
   }
  ]
 },
 {
  "id": "html-6",
  "body": "\n## Что такое семантическая разметка\n**Семантика** — это смысл. Семантическая разметка означает, что каждый элемент выбран по тому, **чем является** его содержимое, а не по тому, как оно должно выглядеть. Заголовок размечается как `<h2>`, а не как жирный текст крупным шрифтом; список — как `<ul>`, а не как строки с дефисами; навигационное меню — как `<nav>`, а не как безликий `<div>`.\n\nВ ранних версиях HTML для разбивки страницы на части был только универсальный блок `<div>`. Сайты состояли из десятков вложенных `div` с классами вроде `header`, `menu`, `content`, `footer`. Человеку классы что-то говорят, а браузеру, поисковику и экранному диктору — нет: для них всё это одинаковые «блоки». Такую разметку в шутку называют **div-суп**.\n```html\n<!-- div-суп: смысл знают только классы -->\n<div class=\"header\">\n  <div class=\"logo\">Кофейня</div>\n  <div class=\"menu\">...</div>\n</div>\n<div class=\"content\">...</div>\n<div class=\"footer\">...</div>\n```\nВ HTML5 появились специальные элементы для частей страницы. Выглядят они в браузере так же, как `div` (обычные блоки без оформления), но несут смысл:\n```html\n<!-- семантическая разметка -->\n<header>\n  <p class=\"logo\">Кофейня</p>\n  <nav>...</nav>\n</header>\n<main>...</main>\n<footer>...</footer>\n```\n\n## Зачем это нужно\n- **Доступность.** Программы экранного доступа (экранные дикторы) строят по семантическим элементам карту страницы. Незрячий пользователь может одной клавишей перейти к навигации, к основному содержимому или к подвалу, пролистать список заголовков. В div-супе таких ориентиров нет.\n- **Поисковые системы.** Поисковый робот лучше понимает, где основной текст, а где повторяющееся меню и подвал, и точнее определяет, о чём страница.\n- **Режим чтения и другие программы.** Режим чтения в браузере, переводчики, голосовые помощники, сервисы предпросмотра ссылок опираются на `<article>` и `<main>`, чтобы вытащить суть страницы.\n- **Читаемость кода.** `</nav>` гораздо понятнее, чем десятый по счёту `</div>`. Код проще поддерживать и стилизовать.\n\n## Каркас страницы: header, nav, main, footer\n### header — шапка\n`<header>` — вводная часть страницы или раздела: логотип, название сайта, основное меню, поиск. На странице может быть несколько `header`: общий для сайта и, например, у каждой статьи свой (с заголовком и датой).\n\n### nav — навигация\n`<nav>` оборачивает **основные** блоки навигационных ссылок: главное меню, оглавление, «хлебные крошки», постраничную навигацию. Не каждая группа ссылок — это `nav`: ссылки на соцсети в подвале или список тегов обычно обходятся без него. Внутри `nav` ссылки, как правило, размечают списком.\n```html\n<nav>\n  <ul>\n    <li><a href=\"/\">Главная</a></li>\n    <li><a href=\"/menu\">Меню</a></li>\n    <li><a href=\"/contacts\">Контакты</a></li>\n  </ul>\n</nav>\n```\n\n### main — основное содержимое\n`<main>` содержит то, ради чего пришли на страницу: статью, товар, результаты поиска. Правила:\n- `main` на странице **один** (видимый);\n- он не вкладывается в `header`, `footer`, `nav`, `article`, `aside`;\n- повторяющиеся на всех страницах части (шапка, меню, подвал) в него не входят.\n\n### footer — подвал\n`<footer>` — завершающая часть страницы или раздела: копирайт, контакты, ссылки на документы, автор статьи. Как и `header`, может встречаться внутри `article` или `section`.\n\nТипичный каркас страницы:\n```html\n<body>\n  <header>\n    <h1>Кофейня «Зерно»</h1>\n    <nav>\n      <ul>\n        <li><a href=\"/\">Главная</a></li>\n        <li><a href=\"/menu\">Меню</a></li>\n      </ul>\n    </nav>\n  </header>\n\n  <main>\n    <h2>Наши новинки</h2>\n    <p>...</p>\n  </main>\n\n  <footer>\n    <p>© 2026 Кофейня «Зерно»</p>\n  </footer>\n</body>\n```\n\n## article — самостоятельная единица\n`<article>` — законченный, самостоятельный фрагмент, который имеет смысл сам по себе, даже если вырезать его со страницы и вставить в другое место: статья блога, новость, карточка товара, комментарий, пост на форуме, виджет с прогнозом погоды.\n\nХороший тест: «можно ли это отправить по почте или опубликовать отдельно, и будет понятно?» Если да — это `article`.\n```html\n<article>\n  <header>\n    <h2>Как выбрать кофемолку</h2>\n    <p>Опубликовано <time datetime=\"2026-03-12\">12 марта 2026</time></p>\n  </header>\n  <p>Главное в кофемолке — жернова...</p>\n  <footer>\n    <p>Автор: Анна Петрова</p>\n  </footer>\n</article>\n```\n`article` могут вкладываться: статья — внешний `article`, комментарии к ней — вложенные `article`.\n\n## section — тематический раздел\n`<section>` — тематическая часть документа или статьи, у которой обычно есть **свой заголовок**: главы, вкладки, блоки «О нас», «Услуги», «Отзывы» на главной странице.\n```html\n<main>\n  <section>\n    <h2>О нас</h2>\n    <p>Мы варим кофе с 2015 года.</p>\n  </section>\n  <section>\n    <h2>Отзывы</h2>\n    <p>...</p>\n  </section>\n</main>\n```\nЕсли вы не можете придумать для блока заголовок — скорее всего, это не `section`, а обычный `div`.\n\n### section, article или div?\n- Содержимое самостоятельно и имеет смысл отдельно — `article`.\n- Это тематическая часть чего-то большего, с заголовком — `section`.\n- Блок нужен только для оформления или группировки при вёрстке — `div`.\n\n`div` никуда не исчез и не считается «плохим»: он нужен для обёрток, сеток, декоративных блоков. Плохо только когда `div` используют **вместо** подходящего смыслового элемента.\n\n## aside — дополнительное содержимое\n`<aside>` — содержимое, связанное с основным лишь косвенно: боковая колонка, блок «Похожие статьи», справка-врезка, реклама, биография автора. Если убрать `aside`, основной смысл страницы не пострадает.\n```html\n<main>\n  <article>...</article>\n  <aside>\n    <h2>Похожие статьи</h2>\n    <ul>\n      <li><a href=\"/grinders\">Обзор кофемолок</a></li>\n      <li><a href=\"/beans\">Как хранить зёрна</a></li>\n    </ul>\n  </aside>\n</main>\n```\n\n## Заголовки и структура документа\nСемантические блоки не отменяют правил для заголовков из урока про текст. По заголовкам `h1`–`h6` экранные дикторы и поисковики строят оглавление страницы, поэтому:\n- на странице один главный заголовок `h1` — название страницы;\n- уровни идут по порядку и не перескакивают: после `h2` идёт `h3`, а не `h5`;\n- у каждого `section` и `article` есть свой заголовок подходящего уровня;\n- уровень выбирают по смыслу, а не по размеру шрифта — размер меняют стилями.\n```text\nh1  Кофейня «Зерно»\n  h2  Наши новинки\n    h3  Раф с лавандой\n    h3  Флэт уайт на овсяном\n  h2  Отзывы\n```\n\n## Элементы для содержимого\n### figure и figcaption\n`<figure>` — самостоятельная иллюстрация: картинка, схема, график, фрагмент кода, цитата. `<figcaption>` — её подпись (первым или последним элементом внутри `figure`).\n```html\n<figure>\n  <img src=\"latte.jpg\" alt=\"Чашка латте с рисунком в виде сердца\">\n  <figcaption>Латте-арт от нашего бариста</figcaption>\n</figure>\n```\nПодпись видят все, а `alt` описывает картинку для тех, кто её не видит. Это разные вещи, нужны обе.\n\n### time\n`<time>` размечает дату или время. Видимый текст пишется для людей, а атрибут `datetime` — в машиночитаемом формате для программ и поисковиков.\n```html\n<time datetime=\"2026-12-31\">31 декабря</time>\n<time datetime=\"19:30\">в половине восьмого</time>\n<time datetime=\"2026-05-09T10:00\">9 мая в 10 утра</time>\n```\n\n### address\n`<address>` — контактная информация автора или владельца страницы: email, телефон, адрес, ссылки на соцсети. Обычно находится в `footer`. Не используйте его для любых почтовых адресов в тексте — только для контактов владельца страницы или статьи.\n```html\n<footer>\n  <address>\n    Пишите: <a href=\"mailto:hello@zerno.example\">hello@zerno.example</a><br>\n    Звоните: <a href=\"tel:+79000000000\">+7 900 000-00-00</a>\n  </address>\n</footer>\n```\n\n### mark, abbr, blockquote, cite\n- `<mark>` — выделенный (подсвеченный) фрагмент, например найденное слово в результатах поиска;\n- `<abbr title=\"...\">` — аббревиатура с расшифровкой: `<abbr title=\"HyperText Markup Language\">HTML</abbr>`;\n- `<blockquote>` — длинная цитата, `<q>` — короткая цитата в строке, `<cite>` — название цитируемого произведения.\n```html\n<p>Найдено: «лучший <mark>кофе</mark> в городе»</p>\n<blockquote>\n  <p>Кофе должен быть чёрным, как ночь, и сладким, как любовь.</p>\n</blockquote>\n<p>— из книги <cite>Старые поговорки</cite></p>\n```\n\n### details и summary\n`<details>` — раскрывающийся блок: видна только строка `<summary>`, а остальное содержимое показывается по клику. Работает без JavaScript и с клавиатуры — отлично подходит для раздела «Частые вопросы».\n```html\n<details>\n  <summary>Можно ли прийти с собакой?</summary>\n  <p>Да, мы рады гостям с питомцами.</p>\n</details>\n<details open>\n  <summary>Есть ли у вас Wi-Fi?</summary>\n  <p>Есть, пароль спросите у бариста.</p>\n</details>\n```\nАтрибут `open` делает блок раскрытым изначально.\n\n## Ориентиры (landmarks)\nБраузер сообщает вспомогательным программам о «ролях» семантических элементов:\n- `header` верхнего уровня — роль **banner** (шапка сайта);\n- `nav` — **navigation**;\n- `main` — **main**;\n- `aside` — **complementary**;\n- `footer` верхнего уровня — **contentinfo**;\n- `form` с названием и `section` с заголовком — **form** и **region**.\n\nЭти области называются ориентирами (landmarks). Пользователь экранного диктора видит их как оглавление: «баннер, навигация, основная область, подвал». Подробно о доступности поговорим в отдельном уроке, а пока запомните: правильные теги дают ориентиры бесплатно.\n\n## Как выбрать элемент: короткий алгоритм\n- Это шапка или подвал страницы/раздела? — `header` / `footer`.\n- Это основное меню или оглавление? — `nav`.\n- Это главное содержимое страницы? — `main` (один на страницу).\n- Это законченная самостоятельная единица? — `article`.\n- Это раздел с заголовком внутри чего-то? — `section`.\n- Это побочная информация? — `aside`.\n- Это картинка или схема с подписью? — `figure` + `figcaption`.\n- Ничего не подошло, блок нужен для оформления? — `div` (а для фрагмента внутри строки — `span`).\n\n## Пример: страница блога\n```html\n<body>\n  <header>\n    <p><a href=\"/\">Блог о кофе</a></p>\n    <nav>\n      <ul>\n        <li><a href=\"/\">Статьи</a></li>\n        <li><a href=\"/about\">Об авторе</a></li>\n      </ul>\n    </nav>\n  </header>\n\n  <main>\n    <h1>Свежие статьи</h1>\n    <article>\n      <h2>Эспрессо дома</h2>\n      <p><time datetime=\"2026-04-01\">1 апреля 2026</time></p>\n      <p>Чтобы приготовить эспрессо...</p>\n    </article>\n    <article>\n      <h2>Помол для турки</h2>\n      <p><time datetime=\"2026-03-20\">20 марта 2026</time></p>\n      <p>Для турки нужен самый мелкий помол...</p>\n    </article>\n  </main>\n\n  <aside>\n    <h2>Подписка</h2>\n    <p>Новые статьи раз в неделю.</p>\n  </aside>\n\n  <footer>\n    <p>© 2026 Блог о кофе</p>\n  </footer>\n</body>\n```\n\n## Типичные ошибки\n- Только `div` и `span` с «говорящими» классами вместо семантических элементов.\n- Несколько видимых `main` на странице или `main` внутри `header`/`article`.\n- `section` как замена `div` для оформления, без заголовка.\n- Каждая группа ссылок в `nav`, даже две ссылки на соцсети.\n- Выбор заголовка по размеру: `h4`, «потому что он поменьше».\n- `<b>` или `<span>` с крупным шрифтом вместо настоящего заголовка.\n- `address` для любого адреса, упомянутого в тексте.\n- Дата в `time` без `datetime` в понятном формате, если текст нестандартный («вчера»).\n\n## Практические советы\n- Сначала пишите разметку по смыслу, будто CSS не существует, а уже потом добавляйте классы для оформления.\n- Проверьте страницу с выключенными стилями: она должна читаться как аккуратный документ с заголовками и списками.\n- Смотрите оглавление страницы — список заголовков должен выглядеть как содержание книги.\n- Не бойтесь `div`: он нужен для обёрток. Бойтесь только `div` там, где есть подходящий смысловой элемент.\n",
  "tasks": [
   {
    "q": "Создайте каркас страницы из трёх семантических частей: шапки, основного содержимого и подвала.\n\nЧто должно быть на странице:\n- прямо внутри <body> по порядку идут <header>, <main> и <footer>;\n- в <header> — заголовок <h1> с текстом;\n- в <main> — абзац <p> с текстом; элемент <main> на странице ровно один;\n- в <footer> — абзац со знаком ©.",
    "lang": "html",
    "starter": "",
    "solution": "<header>\n  <h1>Кофейня «Зерно»</h1>\n</header>\n<main>\n  <p>Свежий кофе каждый день.</p>\n</main>\n<footer>\n  <p>© 2026 Кофейня «Зерно»</p>\n</footer>",
    "method": "Шапка, основное содержимое и подвал — три главных ориентира страницы. Они стоят на одном уровне внутри body, а не вложены друг в друга. Селектор «header ~ main ~ footer» проверяет порядок соседей.",
    "tests": [
     {
      "check": "doc.querySelector('body > header ~ main ~ footer') !== null",
      "label": "В body по порядку идут header, main и footer"
     },
     {
      "check": "doc.querySelector('header h1')?.textContent.trim().length > 0 && doc.querySelector('main p')?.textContent.trim().length > 0",
      "label": "В header есть h1, в main — абзац"
     },
     {
      "check": "(doc.querySelector('footer')?.textContent || '').includes('©') && doc.querySelectorAll('main').length === 1",
      "label": "В footer есть ©, а main ровно один"
     }
    ]
   },
   {
    "q": "Сделайте главное меню сайта в шапке.\n\nЧто должно быть на странице:\n- внутри <header> — элемент <nav>, а в нём маркированный список <ul>;\n- в списке меню минимум три пункта <li>;\n- в каждом пункте меню — ссылка <a> с атрибутом href и непустым текстом.",
    "lang": "html",
    "starter": "",
    "solution": "<header>\n  <nav>\n    <ul>\n      <li><a href=\"/\">Главная</a></li>\n      <li><a href=\"/menu\">Меню</a></li>\n      <li><a href=\"/contacts\">Контакты</a></li>\n    </ul>\n  </nav>\n</header>",
    "method": "nav помечает основной блок навигации, а сами ссылки по традиции размечают списком: экранный диктор сообщит «список, 3 элемента», и пользователь сразу поймёт размер меню.",
    "tests": [
     {
      "check": "doc.querySelector('header nav ul') !== null",
      "label": "В header есть nav со списком ul"
     },
     {
      "check": "doc.querySelectorAll('nav ul > li').length >= 3",
      "label": "Минимум три пункта меню"
     },
     {
      "check": "doc.querySelectorAll('nav li').length > 0 && [...doc.querySelectorAll('nav li')].every(li => { const a = li.querySelector('a[href]'); return !!a && a.textContent.trim().length > 0; })",
      "label": "В каждом пункте ссылка с href и текстом"
     }
    ]
   },
   {
    "q": "Разметьте запись блога как самостоятельную статью с датой публикации.\n\nЧто должно быть на странице:\n- элемент <article>;\n- прямо внутри <article> — заголовок <h2> с текстом;\n- внутри <article> — элемент <time> с атрибутом datetime в формате ГГГГ-ММ-ДД (например, datetime=\"2026-03-12\");\n- внутри <article> — минимум один абзац с текстом статьи (отдельно от даты).",
    "lang": "html",
    "starter": "",
    "solution": "<article>\n  <h2>Как выбрать кофемолку</h2>\n  <p>Опубликовано <time datetime=\"2026-03-12\">12 марта 2026</time></p>\n  <p>Главное в кофемолке — жернова, а не мощность мотора.</p>\n</article>",
    "method": "Запись блога самостоятельна — её можно опубликовать отдельно, поэтому это article. Дата для людей пишется текстом, а для программ — в атрибуте datetime в формате ГГГГ-ММ-ДД. Проверка использует регулярное выражение для формата даты.",
    "tests": [
     {
      "check": "doc.querySelector('article > h2')?.textContent.trim().length > 0",
      "label": "В article есть непустой h2"
     },
     {
      "check": "/^\\d{4}-\\d{2}-\\d{2}$/.test(doc.querySelector('article time')?.getAttribute('datetime') || '')",
      "label": "В article есть time с datetime в формате ГГГГ-ММ-ДД"
     },
     {
      "check": "[...doc.querySelectorAll('article p')].some(p => !p.querySelector('time') && p.textContent.trim().length > 0)",
      "label": "Есть абзац с текстом статьи"
     }
    ]
   },
   {
    "q": "Разбейте основное содержимое страницы на два тематических раздела.\n\nЧто должно быть на странице:\n- прямо внутри <main> ровно два элемента <section>;\n- первый элемент каждого раздела — заголовок <h2>: в первом разделе «О нас», во втором «Отзывы»;\n- в каждом разделе после заголовка есть абзац <p> с текстом.",
    "lang": "html",
    "starter": "",
    "solution": "<main>\n  <section>\n    <h2>О нас</h2>\n    <p>Мы варим кофе с 2015 года.</p>\n  </section>\n  <section>\n    <h2>Отзывы</h2>\n    <p>«Лучший капучино в городе!» — Ольга</p>\n  </section>\n</main>",
    "method": "section — тематическая часть страницы, и у неё должен быть свой заголовок. Если заголовок не придумывается, это знак, что нужен обычный div. Проверка смотрит, что h2 — первый дочерний элемент каждого section.",
    "tests": [
     {
      "check": "doc.querySelectorAll('main > section').length === 2",
      "label": "В main ровно два section"
     },
     {
      "check": "[...doc.querySelectorAll('main > section')].map(s => s.firstElementChild?.tagName === 'H2' ? s.firstElementChild.textContent.trim() : '').join('|') === 'О нас|Отзывы'",
      "label": "Заголовки разделов — «О нас» и «Отзывы», первыми элементами"
     },
     {
      "check": "doc.querySelectorAll('section').length > 0 && [...doc.querySelectorAll('section')].every(s => s.querySelector('h2 ~ p')?.textContent.trim().length > 0)",
      "label": "В каждом разделе после заголовка есть абзац"
     }
    ]
   },
   {
    "q": "Сделайте страницу статьи с боковой колонкой «Похожие статьи».\n\nЧто должно быть на странице:\n- прямо внутри <main> — <article> с заголовком <h1> и абзацем <p>;\n- прямо внутри <main> рядом с article — <aside>;\n- прямо внутри <aside> — заголовок <h2> с текстом «Похожие статьи»;\n- в <aside> список (<ul> или <ol>), в пунктах которого минимум две ссылки <a> с href.",
    "lang": "html",
    "starter": "",
    "solution": "<main>\n  <article>\n    <h1>Эспрессо дома</h1>\n    <p>Чтобы приготовить эспрессо без кофемашины, понадобится гейзерная кофеварка.</p>\n  </article>\n  <aside>\n    <h2>Похожие статьи</h2>\n    <ul>\n      <li><a href=\"/grinders\">Обзор кофемолок</a></li>\n      <li><a href=\"/beans\">Как хранить зёрна</a></li>\n    </ul>\n  </aside>\n</main>",
    "method": "aside — дополнительное содержимое, связанное с основным лишь косвенно: если его убрать, статья не пострадает. Он стоит рядом с article, а не внутри абзацев. Похожие статьи — это набор ссылок, поэтому список.",
    "tests": [
     {
      "check": "doc.querySelector('main > article h1')?.textContent.trim().length > 0 && doc.querySelector('main > article p') !== null",
      "label": "В main есть article с h1 и абзацем"
     },
     {
      "check": "doc.querySelector('main > article ~ aside > h2, main > aside ~ article') !== null && doc.querySelector('main > aside > h2')?.textContent.trim() === 'Похожие статьи'",
      "label": "Рядом с article в main стоит aside с h2 «Похожие статьи»"
     },
     {
      "check": "doc.querySelectorAll('aside li a[href]').length >= 2",
      "label": "В aside список минимум из двух ссылок"
     }
    ]
   },
   {
    "q": "Оформите иллюстрацию с подписью.\n\nЧто должно быть на странице:\n- элемент <figure>;\n- прямо внутри <figure> — картинка <img> с атрибутом src и непустым alt;\n- прямо внутри <figure> — подпись <figcaption> с текстом.",
    "lang": "html",
    "starter": "",
    "solution": "<figure>\n  <img src=\"latte.jpg\" alt=\"Чашка латте с рисунком в виде сердца\">\n  <figcaption>Латте-арт от нашего бариста</figcaption>\n</figure>",
    "method": "figure объединяет изображение и его подпись в одно целое. figcaption видят все, а alt описывает картинку тем, кто её не видит, — это разные тексты, нужны оба.",
    "tests": [
     {
      "check": "doc.querySelector('figure > img[src]') !== null",
      "label": "В figure есть img с src"
     },
     {
      "check": "(doc.querySelector('figure > img')?.getAttribute('alt') || '').trim().length > 0",
      "label": "У картинки непустой alt"
     },
     {
      "check": "doc.querySelector('figure > figcaption')?.textContent.trim().length > 0",
      "label": "Есть непустой figcaption прямо в figure"
     }
    ]
   },
   {
    "q": "Перепишите «div-суп» из стартового кода семантически: замените блоки div.header, div.nav, div.main и div.footer на подходящие элементы, сохранив содержимое.\n\nЧто должно быть на странице:\n- ни одного элемента <div> (div.logo тоже замените, например, на абзац <p>);\n- <header>, внутри которого <nav> с теми же двумя ссылками;\n- <main> с заголовком <h1> «Добро пожаловать» и абзацем;\n- <footer> с текстом со знаком ©.",
    "lang": "html",
    "starter": "<div class=\"header\">\n  <div class=\"logo\">Кофейня «Зерно»</div>\n  <div class=\"nav\">\n    <a href=\"/\">Главная</a>\n    <a href=\"/menu\">Меню</a>\n  </div>\n</div>\n<div class=\"main\">\n  <h1>Добро пожаловать</h1>\n  <p>Свежий кофе каждый день.</p>\n</div>\n<div class=\"footer\">\n  © 2026 Кофейня «Зерно»\n</div>",
    "solution": "<header>\n  <p class=\"logo\">Кофейня «Зерно»</p>\n  <nav>\n    <a href=\"/\">Главная</a>\n    <a href=\"/menu\">Меню</a>\n  </nav>\n</header>\n<main>\n  <h1>Добро пожаловать</h1>\n  <p>Свежий кофе каждый день.</p>\n</main>\n<footer>\n  <p>© 2026 Кофейня «Зерно»</p>\n</footer>",
    "method": "Классы header, nav, main, footer подсказывают смысл — его нужно перенести в имена тегов. Блок логотипа — это просто текст, для него хватит абзаца. Выглядеть страница будет так же, но у неё появятся ориентиры для экранных дикторов и поисковиков.",
    "tests": [
     {
      "check": "doc.querySelectorAll('div').length === 0",
      "label": "Не осталось ни одного div"
     },
     {
      "check": "doc.querySelectorAll('header nav a[href]').length === 2",
      "label": "Меню с двумя ссылками — nav внутри header"
     },
     {
      "check": "doc.querySelector('main h1')?.textContent.trim() === 'Добро пожаловать' && (doc.querySelector('footer')?.textContent || '').includes('©')",
      "label": "main с h1 «Добро пожаловать» и footer с ©"
     }
    ]
   },
   {
    "q": "Сверстайте ленту блога из нескольких статей.\n\nЧто должно быть на странице:\n- прямо внутри <main> — заголовок <h1> с текстом «Свежие статьи»;\n- прямо внутри <main> — минимум три элемента <article>;\n- в каждой статье — заголовок <h2>, элемент <time> с атрибутом datetime и абзац <p> с текстом;\n- все значения datetime разные.",
    "lang": "html",
    "starter": "",
    "solution": "<main>\n  <h1>Свежие статьи</h1>\n  <article>\n    <h2>Эспрессо дома</h2>\n    <time datetime=\"2026-04-01\">1 апреля 2026</time>\n    <p>Готовим эспрессо без кофемашины.</p>\n  </article>\n  <article>\n    <h2>Помол для турки</h2>\n    <time datetime=\"2026-03-20\">20 марта 2026</time>\n    <p>Для турки нужен самый мелкий помол.</p>\n  </article>\n  <article>\n    <h2>Как хранить зёрна</h2>\n    <time datetime=\"2026-03-05\">5 марта 2026</time>\n    <p>Зёрна боятся света, влаги и воздуха.</p>\n  </article>\n</main>",
    "method": "Каждая запись ленты самостоятельна, поэтому каждая — отдельный article. h1 — название всей страницы, а заголовки статей на уровень ниже, h2. Структура одинакова для всех записей, меняется только содержимое.",
    "tests": [
     {
      "check": "doc.querySelector('main > h1')?.textContent.trim() === 'Свежие статьи' && doc.querySelectorAll('main > article').length >= 3",
      "label": "В main h1 «Свежие статьи» и минимум три article"
     },
     {
      "check": "doc.querySelectorAll('article').length > 0 && [...doc.querySelectorAll('article')].every(a => a.querySelector('h2')?.textContent.trim() && a.querySelector('time[datetime]') && a.querySelector('p')?.textContent.trim())",
      "label": "В каждой статье есть h2, time с datetime и абзац"
     },
     {
      "check": "(() => { const d = [...doc.querySelectorAll('article time')].map(t => t.getAttribute('datetime')); return d.length >= 3 && new Set(d).size === d.length; })()",
      "label": "Все даты разные"
     }
    ]
   },
   {
    "q": "Сделайте подвал сайта с контактами владельца.\n\nЧто должно быть на странице:\n- прямо внутри <footer> — элемент <address>;\n- в <address> — ссылка на почту (href начинается с mailto:);\n- в <address> — ссылка на телефон (href начинается с tel:);\n- в <footer> после <address> — абзац <p> со знаком ©.",
    "lang": "html",
    "starter": "",
    "solution": "<footer>\n  <address>\n    Почта: <a href=\"mailto:hello@zerno.example\">hello@zerno.example</a><br>\n    Телефон: <a href=\"tel:+79000000000\">+7 900 000-00-00</a>\n  </address>\n  <p>© 2026 Кофейня «Зерно»</p>\n</footer>",
    "method": "address размечает контакты владельца сайта и обычно живёт в подвале. Ссылки mailto: открывают почтовую программу, tel: — звонилку на телефоне. Копирайт — отдельный абзац после контактов.",
    "tests": [
     {
      "check": "doc.querySelector('footer > address a[href^=\"mailto:\"]') !== null",
      "label": "В address внутри footer есть ссылка mailto:"
     },
     {
      "check": "doc.querySelector('footer > address a[href^=\"tel:\"]') !== null",
      "label": "В address есть ссылка tel:"
     },
     {
      "check": "(doc.querySelector('footer > address ~ p')?.textContent || '').includes('©')",
      "label": "После address идёт абзац со знаком ©"
     }
    ]
   },
   {
    "q": "Сделайте раздел «Частые вопросы» из раскрывающихся блоков.\n\nЧто должно быть на странице:\n- заголовок <h2> с текстом «Частые вопросы»;\n- минимум три блока <details>;\n- в каждом <details> первым элементом стоит <summary> с текстом вопроса, а после него — абзац <p> с ответом;\n- первый блок раскрыт изначально (атрибут open), у остальных атрибута open нет.",
    "lang": "html",
    "starter": "",
    "solution": "<section>\n  <h2>Частые вопросы</h2>\n  <details open>\n    <summary>Можно ли прийти с собакой?</summary>\n    <p>Да, мы рады гостям с питомцами.</p>\n  </details>\n  <details>\n    <summary>Есть ли у вас Wi-Fi?</summary>\n    <p>Есть, пароль спросите у бариста.</p>\n  </details>\n  <details>\n    <summary>Можно ли забронировать стол?</summary>\n    <p>Да, по телефону или на сайте.</p>\n  </details>\n</section>",
    "method": "details и summary дают раскрывающийся блок без JavaScript: видна строка summary, остальное — по клику или с клавиатуры. summary ставится первым дочерним элементом. Атрибут open раскрывает блок при загрузке.",
    "tests": [
     {
      "check": "doc.querySelector('h2')?.textContent.trim() === 'Частые вопросы' && doc.querySelectorAll('details').length >= 3",
      "label": "Заголовок «Частые вопросы» и минимум три details"
     },
     {
      "check": "[...doc.querySelectorAll('details')].every(d => d.firstElementChild?.tagName === 'SUMMARY' && d.firstElementChild.textContent.trim() && d.querySelector('summary ~ p')?.textContent.trim())",
      "label": "В каждом details: summary первым и абзац с ответом"
     },
     {
      "check": "(() => { const d = [...doc.querySelectorAll('details')]; return d.length > 0 && d[0].hasAttribute('open') && d.slice(1).every(x => !x.hasAttribute('open')); })()",
      "label": "Раскрыт только первый блок"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что означает «семантическая разметка»?",
    "o": [
     "Разметка, которая красиво выглядит",
     "Выбор элементов по смыслу содержимого",
     "Разметка только из div",
     "Использование как можно большего числа классов"
    ],
    "a": 1,
    "e": "Семантика — смысл. Элемент выбирают по тому, чем является содержимое, а не по тому, как оно выглядит."
   },
   {
    "q": "Сколько видимых элементов <main> может быть на странице?",
    "o": [
     "Один",
     "Сколько угодно",
     "Два: для текста и для картинок",
     "Ни одного, он устарел"
    ],
    "a": 0,
    "e": "main — единственная основная область страницы, она не повторяется и не вкладывается в header, footer, article."
   },
   {
    "q": "Какой элемент подходит для отдельной новости, которую можно опубликовать в другом месте?",
    "o": [
     "section",
     "aside",
     "article",
     "div"
    ],
    "a": 2,
    "e": "article — самостоятельная законченная единица: новость, пост, карточка товара, комментарий."
   },
   {
    "q": "Когда вместо section лучше использовать div?",
    "o": [
     "Когда в блоке есть заголовок",
     "Никогда",
     "Когда блок содержит статью",
     "Когда блок нужен только для оформления и у него нет заголовка"
    ],
    "a": 3,
    "e": "section — тематический раздел с заголовком. Обёртки для вёрстки остаются div."
   },
   {
    "q": "Для чего нужен атрибут datetime у элемента <time>?",
    "o": [
     "Для машиночитаемой даты, понятной программам и поисковикам",
     "Чтобы показать часы на странице",
     "Чтобы дата обновлялась автоматически",
     "Чтобы задать часовой пояс браузера"
    ],
    "a": 0,
    "e": "Видимый текст пишется для людей, а datetime — в стандартном формате для программ."
   },
   {
    "q": "Что лучше всего подходит для блока «Похожие статьи» сбоку от основного текста?",
    "o": [
     "nav",
     "aside",
     "footer",
     "figure"
    ],
    "a": 1,
    "e": "aside — дополнительное, косвенно связанное содержимое: без него основной смысл страницы не пострадает."
   },
   {
    "q": "Как правильно подписать картинку видимой подписью?",
    "o": [
     "<img caption=\"...\">",
     "<p> сразу после картинки",
     "<figure> с <img> и <figcaption>",
     "Атрибут title у img"
    ],
    "a": 2,
    "e": "figure объединяет иллюстрацию и подпись figcaption в одно целое."
   },
   {
    "q": "Какой элемент показывает свёрнутый блок, раскрывающийся по клику без JavaScript?",
    "o": [
     "<section hidden>",
     "<aside>",
     "<figure>",
     "<details> с <summary>"
    ],
    "a": 3,
    "e": "details показывает только summary, а остальное — по клику или нажатию клавиши."
   },
   {
    "q": "Почему семантическая разметка важна для незрячих пользователей?",
    "o": [
     "Экранные дикторы строят по ней карту страницы и позволяют прыгать по ориентирам",
     "Она увеличивает шрифт",
     "Она включает озвучку автоматически",
     "Она не важна для них"
    ],
    "a": 0,
    "e": "header, nav, main, footer становятся ориентирами (landmarks), к которым можно перейти одной клавишей."
   },
   {
    "q": "Для чего предназначен элемент <address>?",
    "o": [
     "Для любого почтового адреса в тексте",
     "Для адреса страницы (URL)",
     "Для контактов владельца страницы или автора статьи",
     "Для поля ввода адреса в форме"
    ],
    "a": 2,
    "e": "address — контактная информация автора или владельца, обычно в подвале."
   }
  ]
 },
 {
  "id": "html-7",
  "body": "\n## Что такое метатеги\nВ первом уроке вы уже писали в `<head>` три обязательных строки: `<meta charset=\"UTF-8\">`, `<meta name=\"viewport\" ...>` и `<title>`. Всё, что находится в `<head>`, пользователь на странице не видит, но это **сведения о странице** (метаданные) для браузера, поисковых систем, социальных сетей и мессенджеров.\n\nМетаданные в HTML задают несколькими элементами:\n- `<title>` — название страницы;\n- `<meta>` — пустой элемент с парой «имя — значение»: `name` (или `property`, `http-equiv`, `charset`) и `content`;\n- `<link>` — связь с другим ресурсом: иконкой, таблицей стилей, канонической версией страницы, переводом;\n- `<script type=\"application/ld+json\">` — структурированные данные.\n\nЭти элементы влияют на то, как страница выглядит в результатах поиска, во вкладке браузера, в закладках и в превью ссылки, которую вы отправили другу. Всё вместе это и есть основа **SEO** (Search Engine Optimization — поисковая оптимизация): работы над тем, чтобы поисковик понял страницу и показал её тем, кто ищет именно это.\n\n## Как работает поисковик (очень коротко)\n- **Сканирование.** Робот поисковой системы (Яндекса, Google и других) переходит по ссылкам и скачивает страницы.\n- **Индексирование.** Поисковик разбирает HTML: заголовок, текст, заголовки разделов, ссылки, картинки, метаданные — и сохраняет страницу в свой индекс.\n- **Ранжирование.** На запрос пользователя поисковик выбирает из индекса подходящие страницы и решает, в каком порядке их показать.\n- **Сниппет.** Для каждой страницы в выдаче показывается сниппет — заголовок, адрес и короткое описание. Часто их берут прямо из `<title>` и `<meta name=\"description\">`.\n\nHTML не может «заставить» поисковик поставить страницу на первое место — это зависит прежде всего от полезности содержимого. Но хорошая разметка помогает роботу правильно понять страницу и красиво её показать.\n\n## Повторим основы: charset и viewport\n```html\n<meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n```\n- `charset` должен стоять **первым** в `<head>` (в первых 1024 байтах файла): браузеру нужно знать кодировку до того, как он прочитает русский текст в `<title>`.\n- `viewport` говорит мобильному браузеру не притворяться экраном шириной 980 пикселей, а использовать реальную ширину устройства. Поисковики учитывают удобство страницы на телефоне, так что без viewport страница теряет и в удобстве, и в поиске.\n\n## title — самый важный метатег\n`<title>` — текст во вкладке браузера, название закладки и чаще всего — кликабельный заголовок в поисковой выдаче. От него больше всего зависит, нажмёт ли человек на ссылку.\n```html\n<title>Доставка пиццы в Казани за 30 минут — Пиццерия «Тесто»</title>\n```\nПравила хорошего заголовка:\n- **уникальный** для каждой страницы: у главной, каталога и каждой статьи свой title;\n- **точно описывает** содержимое страницы, а не просто «Главная» или «Страница 1»;\n- **важное — в начале**: длинные заголовки поисковики обрезают, обычно после 50–60 символов;\n- название сайта — в конце, через тире или вертикальную черту;\n- без перечисления ключевых слов через запятую («пицца, пицца Казань, заказать пиццу») — это выглядит как спам и вредит.\n\n## meta description — описание страницы\n```html\n<meta name=\"description\" content=\"Горячая пицца на тонком тесте с доставкой по Казани за 30 минут. Более 40 видов, оплата картой или наличными.\">\n```\nОписание — это 1–2 предложения о том, что человек найдёт на странице. Поисковик часто показывает его под заголовком в выдаче (а может сам выбрать фрагмент текста, если сочтёт его более подходящим). Прямо на позицию в выдаче description почти не влияет, но хорошее описание повышает шанс, что на ссылку нажмут.\n\nРекомендации:\n- длина примерно 70–160 символов: короче — мало пользы, длиннее — обрежут;\n- своё описание для каждой страницы;\n- живой текст для людей, а не набор слов;\n- отвечает на вопрос «почему стоит открыть именно эту страницу».\n\n> Атрибут name=\"keywords\" (список ключевых слов) крупные поисковики давно игнорируют. Тратить на него время не стоит.\n\n## meta robots — указания роботам\nС помощью `robots` можно попросить поисковики не индексировать страницу или не переходить по её ссылкам:\n```html\n<meta name=\"robots\" content=\"noindex, nofollow\">\n```\n- `noindex` — не добавлять страницу в поиск (корзина, личный кабинет, страница «спасибо за заказ», служебные страницы, тестовая версия сайта);\n- `nofollow` — не переходить по ссылкам со страницы;\n- `index, follow` — поведение по умолчанию, писать его не обязательно.\n\nЧастая авария: сайт разрабатывали с `noindex`, чтобы недоделанная версия не попала в поиск, а при запуске забыли убрать — и сайт месяцами не находится. Проверяйте `head` перед публикацией.\n\nПохожие указания можно дать и ссылке — атрибутом `rel`:\n```html\n<a href=\"https://partner.example\" rel=\"nofollow\">Партнёр</a>\n<a href=\"https://ads.example\" rel=\"sponsored\">Реклама</a>\n```\n\n## Каноническая ссылка: rel=\"canonical\"\nОдна и та же страница часто доступна по нескольким адресам: с `www` и без, со слешем на конце и без, с параметрами сортировки `?sort=price` или метками рекламных кампаний `?utm_source=...`. Для поисковика это разные адреса с одинаковым содержимым — **дубли**. Они делят между собой «вес» страницы и путают поиск.\n\nЭлемент `<link rel=\"canonical\">` указывает главный адрес страницы:\n```html\n<link rel=\"canonical\" href=\"https://pizza.example/menu/\">\n```\nПишите в `href` **полный абсолютный** адрес — с протоколом и доменом. Каноническая ссылка ставится и на самой главной версии (ссылается сама на себя), и на всех её копиях.\n\n## Языки и переводы: lang и hreflang\nАтрибут `lang` у `<html>` вы уже знаете: он сообщает язык страницы браузеру, экранным дикторам и поисковикам. Если у страницы есть переводы, их перечисляют элементами `link` с `rel=\"alternate\"` и `hreflang`:\n```html\n<link rel=\"alternate\" hreflang=\"ru\" href=\"https://pizza.example/ru/\">\n<link rel=\"alternate\" hreflang=\"en\" href=\"https://pizza.example/en/\">\n<link rel=\"alternate\" hreflang=\"x-default\" href=\"https://pizza.example/\">\n```\nПоисковик покажет русскоязычному пользователю русскую версию, а англоязычному — английскую. `x-default` — версия для всех остальных (например, страница выбора языка).\n\n## Превью ссылок: Open Graph\nКогда вы отправляете ссылку в мессенджер или соцсеть, появляется карточка с картинкой, заголовком и описанием. Эти данные берутся из разметки **Open Graph** — метатегов с атрибутом `property` (а не `name`!) и префиксом `og:`.\n```html\n<meta property=\"og:type\" content=\"website\">\n<meta property=\"og:title\" content=\"Пиццерия «Тесто» — доставка за 30 минут\">\n<meta property=\"og:description\" content=\"Горячая пицца на тонком тесте по всей Казани.\">\n<meta property=\"og:image\" content=\"https://pizza.example/img/share.jpg\">\n<meta property=\"og:url\" content=\"https://pizza.example/\">\n<meta property=\"og:site_name\" content=\"Пиццерия «Тесто»\">\n```\n- `og:title` и `og:description` могут отличаться от `title` и `description`: для соцсетей можно писать живее;\n- `og:image` — **абсолютный** адрес картинки (по относительному адресу соцсеть её не найдёт), удобный размер — 1200×630 пикселей;\n- `og:type` — тип: `website` для обычных страниц, `article` для статей.\n\nДля некоторых сервисов дополнительно добавляют теги Twitter Cards — они используют `name`:\n```html\n<meta name=\"twitter:card\" content=\"summary_large_image\">\n```\nЕсли их нет, большинство сервисов берёт данные из Open Graph.\n\n## Иконка сайта: favicon\nFavicon — маленькая иконка во вкладке, в закладках и иногда в поисковой выдаче. Подключается через `link`:\n```html\n<link rel=\"icon\" href=\"/favicon.ico\" sizes=\"any\">\n<link rel=\"icon\" href=\"/icon.svg\" type=\"image/svg+xml\">\n<link rel=\"apple-touch-icon\" href=\"/apple-touch-icon.png\">\n```\n`apple-touch-icon` (обычно 180×180 пикселей) используется, когда страницу добавляют на домашний экран телефона. Если ничего не указано, браузер сам попробует загрузить `/favicon.ico` из корня сайта.\n\n## Прочие полезные метатеги\n```html\n<meta name=\"theme-color\" content=\"#d84315\">   <!-- цвет панели браузера на телефоне -->\n<meta name=\"author\" content=\"Анна Петрова\">    <!-- автор страницы -->\n<meta http-equiv=\"refresh\" content=\"5; url=https://pizza.example/\">  <!-- перенаправление через 5 с -->\n```\nПеренаправление через `refresh` лучше не использовать: оно сбивает с толку пользователей и вспомогательные программы. Перенаправления правильно делать на сервере.\n\n## Структурированные данные: JSON-LD\nПоисковики умеют показывать расширенные сниппеты: звёзды рейтинга, цену, время приготовления рецепта, часы работы. Для этого на странице описывают данные в машиночитаемом формате по словарю schema.org. Самый удобный способ — блок JSON-LD внутри элемента `script` с особым типом. Это не программа, а просто данные, и браузер их не выполняет.\n```html\n<script type=\"application/ld+json\">\n{\n  \"@context\": \"https://schema.org\",\n  \"@type\": \"Restaurant\",\n  \"name\": \"Пиццерия «Тесто»\",\n  \"telephone\": \"+7 900 000-00-00\",\n  \"address\": \"Казань, ул. Баумана, 1\"\n}\n</script>\n```\n`@type` говорит, что описывается: `Organization`, `Restaurant`, `Product`, `Article`, `Recipe`, `Event`. Данные должны совпадать с тем, что видно на странице, иначе поисковик их проигнорирует.\n\n## SEO внутри body\nМетатеги — только часть дела. То, что внутри `<body>`, важно не меньше:\n- **один `h1`**, который описывает страницу (обычно близок к title), и логичная иерархия `h2`–`h3`;\n- **семантические элементы** (`main`, `article`, `nav`) помогают отличить основное содержимое от меню и подвала;\n- **`alt` у картинок**: поиск по картинкам опирается на него, а без alt картинка для робота — пустое место;\n- **понятный текст ссылок**: «Меню пиццерии» вместо «нажмите здесь» — текст ссылки рассказывает поисковику о странице, на которую она ведёт;\n- **понятные адреса**: `/menu/pepperoni/` лучше, чем `/index.php?id=4821`;\n- **полезный, уникальный текст**, написанный для людей, — главный фактор из всех.\n\n## Файлы robots.txt и sitemap.xml\nЭто не HTML, но с SEO они связаны напрямую. Оба файла лежат в корне сайта.\n```text\n# https://pizza.example/robots.txt\nUser-agent: *\nDisallow: /cart/\nDisallow: /account/\nSitemap: https://pizza.example/sitemap.xml\n```\n`robots.txt` подсказывает роботам, какие разделы не сканировать. `sitemap.xml` — карта сайта: список всех важных адресов, чтобы поисковик быстрее их нашёл.\n\n## Полный пример head\n```html\n<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>Меню — Пиццерия «Тесто», Казань</title>\n  <meta name=\"description\" content=\"Пицца, паста и салаты с доставкой по Казани. Цены, состав и фото каждого блюда.\">\n  <link rel=\"canonical\" href=\"https://pizza.example/menu/\">\n  <link rel=\"icon\" href=\"/favicon.ico\" sizes=\"any\">\n  <meta property=\"og:type\" content=\"website\">\n  <meta property=\"og:title\" content=\"Меню пиццерии «Тесто»\">\n  <meta property=\"og:description\" content=\"Более 40 видов пиццы с доставкой за 30 минут.\">\n  <meta property=\"og:image\" content=\"https://pizza.example/img/menu.jpg\">\n  <meta property=\"og:url\" content=\"https://pizza.example/menu/\">\n</head>\n<body>\n  <main>\n    <h1>Меню пиццерии</h1>\n    ...\n  </main>\n</body>\n</html>\n```\n\n## Типичные ошибки\n- Одинаковый title и description на всех страницах сайта.\n- title «Главная», «Без названия» или «Document» (шаблон редактора, который забыли поменять).\n- `meta charset` не первым в head, после title с русским текстом.\n- Забытый `noindex` после запуска сайта.\n- Относительный адрес в `og:image` или `canonical`.\n- `name=\"og:title\"` вместо `property=\"og:title\"`.\n- Несколько `h1`, никак не связанных с title.\n- Картинки без `alt`, ссылки «тут» и «здесь».\n- Список ключевых слов вместо нормального заголовка.\n\n## Практические советы\n- Пишите title и description так, будто это объявление в выдаче: коротко, конкретно, с пользой для читателя.\n- Посмотрите исходный код (Ctrl+U) у сайтов, которыми пользуетесь: почти у всех вы найдёте description, canonical и og-теги.\n- Перед публикацией проверяйте превью ссылки, отправив её себе в мессенджер.\n- Сначала делайте страницу полезной для людей, потом — понятной для роботов. Наоборот не работает.\n",
  "tasks": [
   {
    "q": "Задайте странице пиццерии из стартового кода заголовок вкладки и описание для поисковиков.\n\nЧто должно быть на странице:\n- в <head> — <title> с текстом «Доставка пиццы — Пиццерия «Тесто»» (точно так, с длинным тире и кавычками-«ёлочками»);\n- в <head> — <meta name=\"description\"> с непустым атрибутом content.",
    "lang": "html",
    "starter": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"UTF-8\">\n</head>\n<body>\n  <h1>Доставка пиццы</h1>\n</body>\n</html>",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"UTF-8\">\n  <title>Доставка пиццы — Пиццерия «Тесто»</title>\n  <meta name=\"description\" content=\"Горячая пицца на тонком тесте с доставкой за 30 минут.\">\n</head>\n<body>\n  <h1>Доставка пиццы</h1>\n</body>\n</html>",
    "method": "title и meta description — два главных элемента для сниппета в поисковой выдаче. Описание — пустой элемент meta, где name говорит, что это за сведения, а content содержит сам текст.",
    "tests": [
     {
      "check": "doc.title === 'Доставка пиццы — Пиццерия «Тесто»'",
      "label": "Заголовок вкладки «Доставка пиццы — Пиццерия «Тесто»»"
     },
     {
      "check": "doc.querySelector('head meta[name=\"description\"]') !== null",
      "label": "В head есть meta name=\"description\""
     },
     {
      "check": "(doc.querySelector('meta[name=\"description\"]')?.getAttribute('content') || '').trim().length > 0",
      "label": "Описание непустое"
     }
    ]
   },
   {
    "q": "Напишите для страницы «Меню» хороший заголовок вкладки и описание подходящей длины.\n\nЧто должно быть на странице:\n- <meta name=\"description\">, у которого длина текста в content — от 70 до 160 символов (пробелы по краям не считаются);\n- <title>, который содержит слово «Меню»;\n- текст <title> не совпадает с текстом описания.",
    "lang": "html",
    "starter": "",
    "solution": "<head>\n  <meta charset=\"UTF-8\">\n  <title>Меню — Пиццерия «Тесто», Казань</title>\n  <meta name=\"description\" content=\"Пицца, паста и салаты с доставкой по Казани. Цены, состав и фото каждого блюда, оплата картой или наличными.\">\n</head>",
    "method": "Слишком короткое описание мало что говорит, слишком длинное поисковик обрежет — ориентир 70–160 символов. Описание и заголовок решают разные задачи: title — короткое название, description — одно-два предложения о пользе страницы.",
    "tests": [
     {
      "check": "(doc.querySelector('meta[name=\"description\"]')?.getAttribute('content') || '').trim().length >= 70",
      "label": "Описание не короче 70 символов"
     },
     {
      "check": "(doc.querySelector('meta[name=\"description\"]')?.getAttribute('content') || '').trim().length > 0 && (doc.querySelector('meta[name=\"description\"]')?.getAttribute('content') || '').trim().length <= 160",
      "label": "Описание не длиннее 160 символов"
     },
     {
      "check": "doc.title.includes('Меню') && doc.title.trim() !== (doc.querySelector('meta[name=\"description\"]')?.getAttribute('content') || '').trim()",
      "label": "title содержит «Меню» и отличается от описания"
     }
    ]
   },
   {
    "q": "Расставьте элементы <head> из стартового кода в правильном порядке и добавьте недостающие.\n\nЧто должно быть на странице:\n- первый элемент в <head> — <meta charset=\"UTF-8\">;\n- затем по порядку: <meta name=\"viewport\"> (content содержит width=device-width), <title> с непустым текстом, <meta name=\"description\">;\n- других элементов в <head> нет;\n- у <html> атрибут lang=\"ru\".",
    "lang": "html",
    "starter": "<!DOCTYPE html>\n<html>\n<head>\n  <title>Пиццерия «Тесто»</title>\n  <meta name=\"description\" content=\"Пицца с доставкой.\">\n  <meta charset=\"UTF-8\">\n</head>\n<body>\n  <h1>Пиццерия «Тесто»</h1>\n</body>\n</html>",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>Пиццерия «Тесто»</title>\n  <meta name=\"description\" content=\"Пицца с доставкой.\">\n</head>\n<body>\n  <h1>Пиццерия «Тесто»</h1>\n</body>\n</html>",
    "method": "Кодировка должна быть объявлена до первого русского текста, поэтому meta charset ставят первой строкой head. Затем viewport, затем title и описание. Проверка сравнивает список дочерних элементов head по порядку.",
    "tests": [
     {
      "check": "doc.head.firstElementChild?.matches('meta[charset]') === true",
      "label": "meta charset — первый элемент head"
     },
     {
      "check": "(() => { const k = [...doc.head.children].map(e => e.matches('meta[name=\"viewport\"]') ? 'v' : e.tagName === 'TITLE' ? 't' : e.matches('meta[name=\"description\"]') ? 'd' : '').join(''); return k === 'vtd'; })() && (doc.querySelector('meta[name=\"viewport\"]')?.getAttribute('content') || '').includes('width=device-width')",
      "label": "Далее по порядку viewport, title, description"
     },
     {
      "check": "doc.documentElement.getAttribute('lang') === 'ru' && doc.title.trim().length > 0",
      "label": "lang=\"ru\" и непустой title"
     }
    ]
   },
   {
    "q": "Страницу корзины интернет-магазина не нужно показывать в поиске. Запретите роботам её индексировать.\n\nЧто должно быть на странице:\n- в <head> — <meta name=\"robots\">;\n- в его атрибуте content есть слова noindex и nofollow (например, content=\"noindex, nofollow\");\n- заголовок вкладки <title> — «Корзина».",
    "lang": "html",
    "starter": "",
    "solution": "<head>\n  <meta charset=\"UTF-8\">\n  <title>Корзина</title>\n  <meta name=\"robots\" content=\"noindex, nofollow\">\n</head>\n<body>\n  <h1>Корзина</h1>\n</body>",
    "method": "Метатег robots адресован поисковым роботам: noindex — не добавлять страницу в поиск, nofollow — не переходить по ссылкам. Значения перечисляются через запятую. Корзина, личный кабинет и служебные страницы обычно закрывают от индексации.",
    "tests": [
     {
      "check": "doc.querySelector('head meta[name=\"robots\"]') !== null",
      "label": "В head есть meta name=\"robots\""
     },
     {
      "check": "(() => { const c = (doc.querySelector('meta[name=\"robots\"]')?.getAttribute('content') || '').toLowerCase(); return c.includes('noindex') && c.includes('nofollow'); })()",
      "label": "content содержит noindex и nofollow"
     },
     {
      "check": "doc.title === 'Корзина'",
      "label": "Заголовок вкладки «Корзина»"
     }
    ]
   },
   {
    "q": "Страница каталога открывается по разным адресам (с параметрами сортировки и метками). Укажите её главный (канонический) адрес.\n\nЧто должно быть на странице:\n- в <head> — <link rel=\"canonical\" href=\"https://shop.example/catalog/\"> (абсолютный адрес, точно так);\n- такой элемент на странице ровно один.",
    "lang": "html",
    "starter": "",
    "solution": "<head>\n  <meta charset=\"UTF-8\">\n  <title>Каталог — Магазин</title>\n  <link rel=\"canonical\" href=\"https://shop.example/catalog/\">\n</head>",
    "method": "Каноническая ссылка говорит поисковику, какой из адресов-дублей считать основным. Адрес указывают полностью, с протоколом и доменом. Две разные канонические ссылки на одной странице запутают поисковик, поэтому она одна.",
    "tests": [
     {
      "check": "doc.querySelector('head link[rel=\"canonical\"]') !== null",
      "label": "В head есть link rel=\"canonical\""
     },
     {
      "check": "doc.querySelector('link[rel=\"canonical\"]')?.getAttribute('href') === 'https://shop.example/catalog/'",
      "label": "href=\"https://shop.example/catalog/\""
     },
     {
      "check": "doc.querySelectorAll('link[rel=\"canonical\"]').length === 1",
      "label": "Каноническая ссылка ровно одна"
     }
    ]
   },
   {
    "q": "Настройте красивое превью ссылки для соцсетей по протоколу Open Graph.\n\nЧто должно быть на странице:\n- <meta property=\"og:type\" content=\"website\">;\n- <meta property=\"og:title\"> и <meta property=\"og:description\"> с непустым content;\n- <meta property=\"og:image\">, у которого content — абсолютный адрес картинки, начинающийся с https://;\n- og-теги заданы атрибутом property, а не name.",
    "lang": "html",
    "starter": "",
    "solution": "<head>\n  <meta charset=\"UTF-8\">\n  <title>Пиццерия «Тесто»</title>\n  <meta property=\"og:type\" content=\"website\">\n  <meta property=\"og:title\" content=\"Пиццерия «Тесто» — доставка за 30 минут\">\n  <meta property=\"og:description\" content=\"Горячая пицца на тонком тесте по всей Казани.\">\n  <meta property=\"og:image\" content=\"https://pizza.example/img/share.jpg\">\n</head>",
    "method": "Open Graph использует атрибут property (а не name) и префикс og:. Соцсеть скачивает картинку сама, поэтому её адрес должен быть полным, с https:// и доменом. Без og-тегов превью соберётся случайно или не появится вовсе.",
    "tests": [
     {
      "check": "doc.querySelector('meta[property=\"og:type\"]')?.getAttribute('content') === 'website'",
      "label": "og:type = website"
     },
     {
      "check": "['og:title', 'og:description'].every(p => (doc.querySelector('meta[property=\"' + p + '\"]')?.getAttribute('content') || '').trim().length > 0)",
      "label": "Непустые og:title и og:description"
     },
     {
      "check": "(doc.querySelector('meta[property=\"og:image\"]')?.getAttribute('content') || '').startsWith('https://') && doc.querySelector('meta[name^=\"og:\"]') === null",
      "label": "og:image с адресом https://..., og-теги через property"
     }
    ]
   },
   {
    "q": "Подключите иконки сайта для вкладки браузера и для экрана телефона.\n\nЧто должно быть на странице:\n- <link rel=\"icon\" href=\"/favicon.ico\">;\n- вторая иконка в формате SVG: <link rel=\"icon\" type=\"image/svg+xml\" href=\"/icon.svg\">;\n- в <head> — <link rel=\"apple-touch-icon\" href=\"/apple-touch-icon.png\">.",
    "lang": "html",
    "starter": "",
    "solution": "<head>\n  <meta charset=\"UTF-8\">\n  <title>Пиццерия «Тесто»</title>\n  <link rel=\"icon\" href=\"/favicon.ico\" sizes=\"any\">\n  <link rel=\"icon\" href=\"/icon.svg\" type=\"image/svg+xml\">\n  <link rel=\"apple-touch-icon\" href=\"/apple-touch-icon.png\">\n</head>",
    "method": "Иконки подключаются элементом link с rel=\"icon\". Можно указать несколько вариантов — браузер выберет подходящий; type подсказывает формат. apple-touch-icon используется, когда страницу добавляют на домашний экран телефона.",
    "tests": [
     {
      "check": "doc.querySelector('link[rel=\"icon\"][href=\"/favicon.ico\"]') !== null",
      "label": "link rel=\"icon\" на /favicon.ico"
     },
     {
      "check": "doc.querySelector('link[rel=\"icon\"][href=\"/icon.svg\"]')?.getAttribute('type') === 'image/svg+xml'",
      "label": "SVG-иконка /icon.svg с type=\"image/svg+xml\""
     },
     {
      "check": "doc.querySelector('head link[rel=\"apple-touch-icon\"]')?.getAttribute('href') === '/apple-touch-icon.png'",
      "label": "apple-touch-icon на /apple-touch-icon.png"
     }
    ]
   },
   {
    "q": "У сайта есть русская и английская версии. Сверстайте русскую страницу так, чтобы поисковик знал обо всех версиях.\n\nЧто должно быть на странице:\n- у <html> атрибут lang=\"ru\";\n- <link rel=\"alternate\" hreflang=\"ru\" href=\"https://pizza.example/ru/\">;\n- <link rel=\"alternate\" hreflang=\"en\" href=\"https://pizza.example/en/\">;\n- <link rel=\"alternate\" hreflang=\"x-default\" href=\"https://pizza.example/\">.",
    "lang": "html",
    "starter": "",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"UTF-8\">\n  <title>Пиццерия «Тесто»</title>\n  <link rel=\"alternate\" hreflang=\"ru\" href=\"https://pizza.example/ru/\">\n  <link rel=\"alternate\" hreflang=\"en\" href=\"https://pizza.example/en/\">\n  <link rel=\"alternate\" hreflang=\"x-default\" href=\"https://pizza.example/\">\n</head>\n<body>\n  <h1>Пиццерия «Тесто»</h1>\n</body>\n</html>",
    "method": "lang описывает язык текущей страницы, а link rel=\"alternate\" с hreflang перечисляет все языковые версии, включая саму себя. x-default — адрес для пользователей, чей язык не подошёл ни к одной версии.",
    "tests": [
     {
      "check": "doc.documentElement.getAttribute('lang') === 'ru'",
      "label": "У html атрибут lang=\"ru\""
     },
     {
      "check": "doc.querySelector('link[rel=\"alternate\"][hreflang=\"ru\"]')?.getAttribute('href') === 'https://pizza.example/ru/' && doc.querySelector('link[rel=\"alternate\"][hreflang=\"en\"]')?.getAttribute('href') === 'https://pizza.example/en/'",
      "label": "Версии ru и en с правильными адресами"
     },
     {
      "check": "doc.querySelector('link[rel=\"alternate\"][hreflang=\"x-default\"]')?.getAttribute('href') === 'https://pizza.example/'",
      "label": "x-default ведёт на https://pizza.example/"
     }
    ]
   },
   {
    "q": "Добавьте на страницу структурированные данные об организации в формате JSON-LD.\n\nЧто должно быть на странице:\n- в <head> — элемент <script type=\"application/ld+json\">;\n- внутри него — корректный JSON (ключи и строки в двойных кавычках, без лишних запятых);\n- в JSON: \"@context\": \"https://schema.org\" и \"@type\": \"Organization\";\n- в JSON есть непустые поля \"name\" и \"url\".",
    "lang": "html",
    "starter": "",
    "solution": "<head>\n  <meta charset=\"UTF-8\">\n  <title>Пиццерия «Тесто»</title>\n  <script type=\"application/ld+json\">\n  {\n    \"@context\": \"https://schema.org\",\n    \"@type\": \"Organization\",\n    \"name\": \"Пиццерия «Тесто»\",\n    \"url\": \"https://pizza.example/\"\n  }\n  </script>\n</head>",
    "method": "JSON-LD — это данные, а не программа: браузер их не выполняет, а поисковик читает. JSON строгий: ключи и строки в двойных кавычках, после последнего поля нет запятой. Проверка разбирает содержимое через JSON.parse — любая синтаксическая ошибка провалит тест.",
    "tests": [
     {
      "check": "doc.querySelector('head script[type=\"application/ld+json\"]') !== null",
      "label": "В head есть script type=\"application/ld+json\""
     },
     {
      "check": "(() => { try { const d = JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent); return d['@context'] === 'https://schema.org' && d['@type'] === 'Organization'; } catch (e) { return false; } })()",
      "label": "Корректный JSON с @context schema.org и @type Organization"
     },
     {
      "check": "(() => { try { const d = JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent); return String(d.name || '').trim().length > 0 && String(d.url || '').trim().length > 0; } catch (e) { return false; } })()",
      "label": "Есть непустые name и url"
     }
    ]
   },
   {
    "q": "Подготовьте страницу статьи из стартового кода к поиску: исправьте все найденные проблемы.\n\nЧто должно быть на странице:\n- у <html> атрибут lang=\"ru\";\n- <title> с осмысленным текстом (не пустой и не «Document»);\n- <meta name=\"description\"> с непустым content;\n- <link rel=\"canonical\"> с абсолютным адресом, начинающимся с https://;\n- <meta property=\"og:title\">;\n- в <body> ровно один <h1> (второй заголовок сделайте <h2>);\n- у всех картинок <img> непустой alt;\n- ни у одной ссылки текст не равен «здесь» или «тут» — текст ссылки должен говорить, куда она ведёт.",
    "lang": "html",
    "starter": "<!DOCTYPE html>\n<html>\n<head>\n  <meta charset=\"UTF-8\">\n  <title>Document</title>\n</head>\n<body>\n  <h1>Как испечь пиццу дома</h1>\n  <img src=\"pizza.jpg\">\n  <h1>Тесто</h1>\n  <p>Рецепт теста смотрите <a href=\"/dough\">здесь</a>.</p>\n</body>\n</html>",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>Как испечь пиццу дома — блог «Тесто»</title>\n  <meta name=\"description\" content=\"Пошаговый рецепт домашней пиццы: тесто, соус, начинка и выпекание в обычной духовке.\">\n  <link rel=\"canonical\" href=\"https://pizza.example/blog/home-pizza/\">\n  <meta property=\"og:title\" content=\"Как испечь пиццу дома\">\n</head>\n<body>\n  <main>\n    <h1>Как испечь пиццу дома</h1>\n    <img src=\"pizza.jpg\" alt=\"Готовая пицца маргарита на деревянной доске\">\n    <h2>Тесто</h2>\n    <p>Подробно описан <a href=\"/dough\">рецепт теста для пиццы</a>.</p>\n  </main>\n</body>\n</html>",
    "method": "Пройдите по чек-листу: язык, осмысленный title вместо шаблонного «Document», описание, каноническая ссылка, og:title для превью. В body — один h1 (второй заголовок становится h2), alt у картинки и текст ссылки, который описывает цель, а не «здесь».",
    "tests": [
     {
      "check": "doc.documentElement.getAttribute('lang') === 'ru' && doc.title.trim().length > 0 && doc.title.trim() !== 'Document' && (doc.querySelector('meta[name=\"description\"]')?.getAttribute('content') || '').trim().length > 0",
      "label": "lang=\"ru\", осмысленный title и непустое description"
     },
     {
      "check": "(doc.querySelector('link[rel=\"canonical\"]')?.getAttribute('href') || '').startsWith('https://') && doc.querySelector('meta[property=\"og:title\"]') !== null",
      "label": "Абсолютная canonical-ссылка и og:title"
     },
     {
      "check": "doc.querySelectorAll('h1').length === 1 && [...doc.querySelectorAll('img')].every(i => (i.getAttribute('alt') || '').trim().length > 0) && [...doc.querySelectorAll('a')].every(a => !['здесь', 'тут'].includes(a.textContent.trim().toLowerCase()))",
      "label": "Один h1, у картинок alt, ссылки без текста «здесь»/«тут»"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что чаще всего показывается кликабельным заголовком страницы в поисковой выдаче?",
    "o": [
     "Первый абзац",
     "Содержимое <title>",
     "Атрибут alt первой картинки",
     "meta keywords"
    ],
    "a": 1,
    "e": "Заголовок сниппета обычно берётся из title, поэтому он должен быть уникальным и точным."
   },
   {
    "q": "Какая длина meta description считается разумной?",
    "o": [
     "Около 70–160 символов",
     "1–2 слова",
     "Не меньше 1000 символов",
     "Длина не важна, всё равно показывается целиком"
    ],
    "a": 0,
    "e": "Слишком короткое описание бесполезно, слишком длинное обрежут."
   },
   {
    "q": "Почему <meta charset> ставят первым в <head>?",
    "o": [
     "Так требует поисковик",
     "Иначе не работает viewport",
     "Браузер должен узнать кодировку до того, как прочитает текст",
     "Это ускоряет загрузку картинок"
    ],
    "a": 2,
    "e": "Если кодировка объявлена после русского текста, этот текст может отобразиться неправильно."
   },
   {
    "q": "Что означает <meta name=\"robots\" content=\"noindex\">?",
    "o": [
     "Не показывать картинки",
     "Запрет на копирование текста",
     "Страница для роботов, а не для людей",
     "Просьба не добавлять страницу в поиск"
    ],
    "a": 3,
    "e": "noindex исключает страницу из индекса; nofollow — запрещает переход по ссылкам."
   },
   {
    "q": "Зачем нужен <link rel=\"canonical\">?",
    "o": [
     "Указать главный адрес страницы среди дублей",
     "Подключить стили",
     "Задать иконку сайта",
     "Перенаправить пользователя на другую страницу"
    ],
    "a": 0,
    "e": "Каноническая ссылка помогает поисковику склеить дубли с разными параметрами в один адрес."
   },
   {
    "q": "Какой атрибут используют теги Open Graph?",
    "o": [
     "name=\"og:title\"",
     "property=\"og:title\"",
     "rel=\"og:title\"",
     "og=\"title\""
    ],
    "a": 1,
    "e": "Open Graph использует атрибут property и content: <meta property=\"og:title\" content=\"...\">."
   },
   {
    "q": "Каким должен быть адрес в og:image?",
    "o": [
     "Относительным, например img/a.jpg",
     "Любым",
     "Абсолютным, с протоколом и доменом",
     "Адресом на data:"
    ],
    "a": 2,
    "e": "Картинку загружает сервер соцсети, ему нужен полный адрес."
   },
   {
    "q": "Что учитывают крупные поисковики сегодня?",
    "o": [
     "Только meta keywords",
     "Только количество ключевых слов на странице",
     "Только цвет страницы",
     "Полезность текста, title, заголовки, alt, ссылки и многое другое"
    ],
    "a": 3,
    "e": "meta keywords давно игнорируется; важны качество содержимого и аккуратная разметка."
   },
   {
    "q": "Для чего нужен hreflang?",
    "o": [
     "Указать языковые версии страницы",
     "Задать язык ссылки в меню",
     "Перевести страницу автоматически",
     "Задать кодировку"
    ],
    "a": 0,
    "e": "link rel=\"alternate\" hreflang=\"en\" сообщает поисковику, где лежит версия страницы на другом языке."
   },
   {
    "q": "Какой текст ссылки лучше для SEO и доступности?",
    "o": [
     "«здесь»",
     "«нажмите»",
     "«Рецепт теста для пиццы»",
     "«ссылка»"
    ],
    "a": 2,
    "e": "Текст ссылки должен описывать страницу, на которую она ведёт."
   }
  ]
 },
 {
  "id": "html-8",
  "body": "\n## Что такое доступность\n**Доступность** (accessibility, сокращённо **a11y** — между буквами «a» и «y» 11 букв) — это свойство сайта, благодаря которому им могут пользоваться все люди, включая людей с особенностями зрения, слуха, моторики и восприятия.\n\nКто сталкивается с барьерами на сайтах:\n- **незрячие** люди пользуются **экранными дикторами** (screen readers) — программами, которые зачитывают страницу вслух или выводят её на брайлевский дисплей: NVDA и JAWS в Windows, VoiceOver в macOS и iOS, TalkBack в Android;\n- **слабовидящие** увеличивают масштаб в 2–4 раза, включают высокую контрастность, им трудно читать бледный мелкий текст;\n- люди с **нарушениями цветовосприятия** могут не отличать красный от зелёного;\n- люди с **нарушениями моторики** не могут пользоваться мышью и управляют компьютером только с клавиатуры, джойстика или голосом;\n- **глухие и слабослышащие** не услышат звук в видео без субтитров;\n- люди с **когнитивными особенностями** путаются в сложных формулировках и перегруженных страницах.\n\nК ним добавляются **временные** и **ситуативные** ограничения: сломанная рука, яркое солнце на экране телефона, шумный вагон метро, медленный интернет. Доступный сайт удобнее для всех — субтитрами пользуются и те, кто смотрит видео без звука, а клавиатурной навигацией — опытные пользователи.\n\n## Почему это важно\n- **Это люди.** Миллионы пользователей с инвалидностью — такие же клиенты, читатели и сотрудники.\n- **Закон.** Во многих странах государственные и крупные коммерческие сайты обязаны быть доступными.\n- **Качество.** Доступная разметка почти всегда лучше и для поисковиков, и для поддержки кода.\n\nМеждународный стандарт — **WCAG** (Web Content Accessibility Guidelines). Он строится на четырёх принципах, которые легко запомнить по слову **POUR**:\n- **Perceivable — воспринимаемость**: информацию можно получить разными способами (текстовая альтернатива для картинки, субтитры для видео);\n- **Operable — управляемость**: всем можно управлять, в том числе с клавиатуры;\n- **Understandable — понятность**: текст и поведение предсказуемы, ошибки объясняются;\n- **Robust — надёжность**: разметка корректна и понятна браузерам и вспомогательным программам.\n\n## Главное правило: правильный HTML\nБольшая часть доступности получается **бесплатно**, если писать правильный семантический HTML, который вы уже изучили:\n- `<button>` сам получает фокус с клавиатуры, нажимается Enter и пробелом и объявляется диктором как «кнопка»;\n- `<a href>` объявляется как «ссылка» и открывается по Enter;\n- `<h1>`–`<h6>` позволяют пролистывать страницу по заголовкам;\n- `<nav>`, `<main>`, `<header>`, `<footer>` становятся ориентирами;\n- `<label>` озвучивает назначение поля, `<fieldset>`/`<legend>` — вопрос для группы;\n- `<table>` с `<th>` и `<caption>` позволяет понять, к какому столбцу относится ячейка.\n\nКаждый раз, когда вместо подходящего элемента используется `div`, эту работу приходится переделывать вручную — и обычно хуже.\n\n## Язык страницы\n```html\n<html lang=\"ru\">\n```\nПо атрибуту `lang` экранный диктор выбирает голос и правила произношения. Без него русский текст может быть прочитан английским голосом — получится набор непонятных звуков. Фрагмент на другом языке можно отметить отдельно: `<span lang=\"en\">Hello</span>`.\n\n## Текстовые альтернативы: alt\nАтрибут `alt` вы знаете из урока про изображения. Для доступности важно не просто его наличие, а **правильное содержание**:\n- **информативная картинка** — alt передаёт её смысл: `alt=\"График: продажи выросли на 20% в марте\"`;\n- **картинка-ссылка или кнопка** — alt описывает действие, а не изображение: для логотипа-ссылки на главную `alt=\"Пиццерия «Тесто» — на главную\"`;\n- **декоративная картинка** (узор, разделитель, фон) — **пустой** alt: `alt=\"\"`. Тогда диктор её пропустит;\n- **картинка с текстом** — в alt тот же текст.\n```html\n<img src=\"chart.png\" alt=\"Продажи по месяцам: рост с 100 до 180 заказов\">\n<a href=\"/\"><img src=\"logo.svg\" alt=\"Пиццерия «Тесто» — на главную\"></a>\n<img src=\"divider.png\" alt=\"\">\n```\nНе начинайте alt со слов «картинка» или «изображение» — диктор и так сообщает, что это изображение. Если атрибута `alt` нет совсем, многие дикторы прочитают имя файла: «ай-эм-джи-ноль-сорок-семь-точка-джей-пи-джи».\n\nДля видео нужны **субтитры** (`<track kind=\"subtitles\">`), для подкастов — текстовая расшифровка.\n\n## Клавиатура и фокус\nМногие люди не пользуются мышью. Проверьте любую страницу: нажимайте Tab и Shift+Tab, Enter, пробел, стрелки. Всё, что можно сделать мышью, должно быть доступно и с клавиатуры.\n\n### Фокусируемые элементы\nПолучать фокус клавишей Tab умеют только **интерактивные** элементы: ссылки с `href`, кнопки, поля форм, `select`, `textarea`, `summary`. Порядок обхода совпадает с порядком в коде, поэтому порядок элементов в HTML должен быть логичным.\n\n### Кнопка из div — главная ошибка\n```html\n<!-- плохо -->\n<div class=\"btn\" onclick=\"send()\">Отправить</div>\n\n<!-- хорошо -->\n<button type=\"button\" onclick=\"send()\">Отправить</button>\n```\nАтрибут `onclick=\"send()\"` запускает JavaScript-функцию при нажатии. Сам JavaScript в этом курсе не изучается: здесь важно только то, что такой атрибут нужно ставить на настоящую кнопку, а не на `div`.\n\n`div` не получает фокус, не нажимается с клавиатуры и для диктора — просто текст «Отправить». Чтобы «починить» его, придётся добавить роль, `tabindex` и обработку клавиш — и всё равно выйдет хуже настоящей кнопки.\n\n### Кнопка или ссылка?\n- **Ссылка** `<a href>` — ведёт **куда-то**: на другую страницу, к разделу, к файлу.\n- **Кнопка** `<button>` — делает **что-то**: отправляет форму, открывает меню, добавляет в корзину.\n\nНе делайте ссылки без `href` (`<a onclick>`) и кнопки, которые на самом деле переходы.\n\n### tabindex\n- `tabindex=\"0\"` — добавляет элемент в обычный порядок обхода (нужно редко, для самодельных компонентов);\n- `tabindex=\"-1\"` — элемент можно сфокусировать программно, но Tab его пропускает;\n- положительные значения (`tabindex=\"5\"`) **никогда не используйте**: они ломают естественный порядок обхода, и фокус начинает прыгать по странице.\n\n### Видимый фокус\nБраузер рисует рамку вокруг элемента в фокусе. Не убирайте её стилями без замены — иначе пользователь клавиатуры не видит, где находится. О стилях поговорим в уроке «HTML + CSS».\n\n### Ссылка «Перейти к содержимому»\nПользователю клавиатуры на каждой странице приходится проходить через шапку и меню из десятков ссылок. Решение — **skip-ссылка** первым элементом страницы:\n```html\n<body>\n  <a href=\"#main\" class=\"skip-link\">Перейти к основному содержимому</a>\n  <header>... длинное меню ...</header>\n  <main id=\"main\">...</main>\n</body>\n```\nОбычно её прячут стилями и показывают только при получении фокуса.\n\n## Заголовки, ориентиры и ссылки\nПользователи дикторов редко слушают страницу подряд. Чаще они **просматривают** её: список заголовков, список ориентиров, список ссылок. Поэтому:\n- заголовки идут по порядку без пропусков уровней, один `h1`;\n- основные области размечены `header`, `nav`, `main`, `footer`;\n- текст ссылки понятен **без контекста**: в списке ссылок десять раз «подробнее» бесполезны, а «Подробнее о доставке» — понятно.\n\n## ARIA: когда HTML не хватает\n**WAI-ARIA** — набор атрибутов, которые добавляют сведения для вспомогательных программ: роли, названия, состояния. ARIA ничего не меняет ни во внешнем виде, ни в поведении — только в том, что «слышит» диктор.\n\n> Первое правило ARIA: если есть нативный HTML-элемент с нужным смыслом и поведением — используйте его, а не ARIA. Неправильная ARIA хуже, чем никакой.\n\n### role\nАтрибут `role` задаёт роль элемента: `role=\"alert\"`, `role=\"dialog\"`, `role=\"tablist\"`, `role=\"search\"`. Большинство ролей уже есть у HTML-элементов (`<nav>` — это `role=\"navigation\"`), поэтому дублировать их не нужно.\n\n### aria-label и aria-labelledby — доступное имя\nУ каждого интерактивного элемента должно быть **доступное имя** — то, что прочитает диктор. Обычно это текст кнопки или подпись поля. Если видимого текста нет (кнопка-иконка), имя задают через `aria-label`:\n```html\n<button type=\"button\" aria-label=\"Закрыть\">\n  <span aria-hidden=\"true\">×</span>\n</button>\n```\n`aria-labelledby` берёт имя из текста другого элемента по его `id`:\n```html\n<h2 id=\"cart-title\">Корзина</h2>\n<section aria-labelledby=\"cart-title\">...</section>\n```\nЕсли на странице несколько `nav`, различайте их: `<nav aria-label=\"Основное меню\">` и `<nav aria-label=\"Хлебные крошки\">`.\n\n### aria-describedby — дополнительное описание\nСвязывает элемент с текстом подсказки или ошибки. Диктор прочитает сначала подпись, потом описание.\n```html\n<label for=\"pass\">Пароль</label>\n<input type=\"password\" id=\"pass\" name=\"pass\" aria-describedby=\"pass-hint\">\n<p id=\"pass-hint\">Не меньше 8 символов, буквы и цифры.</p>\n```\n\n### aria-hidden\n`aria-hidden=\"true\"` скрывает элемент от вспомогательных программ, оставляя его видимым на экране. Применяется к декоративным иконкам, повторяющимся символам. Никогда не ставьте его на фокусируемые элементы: фокус попадёт в «невидимую» для диктора точку.\n\n### Состояния: aria-expanded, aria-current, aria-invalid\n```html\n<!-- кнопка, раскрывающая меню -->\n<button type=\"button\" aria-expanded=\"false\" aria-controls=\"menu\">Меню</button>\n<ul id=\"menu\" hidden>...</ul>\n\n<!-- текущая страница в навигации -->\n<a href=\"/menu\" aria-current=\"page\">Меню</a>\n\n<!-- поле с ошибкой -->\n<input id=\"email\" type=\"email\" aria-invalid=\"true\" aria-describedby=\"email-error\">\n<p id=\"email-error\">Введите адрес в формате name@example.com</p>\n```\n`aria-expanded` сообщает, раскрыт ли управляемый блок (его меняет JavaScript при клике), `aria-controls` — каким блоком управляет кнопка, `aria-current=\"page\"` — что ссылка ведёт на текущую страницу, `aria-invalid` — что значение поля ошибочно.\n\n### Живые области: aria-live и role=\"alert\"\nКогда содержимое меняется без перезагрузки (товар добавлен в корзину, форма с ошибкой), незрячий пользователь этого не заметит. Область с `aria-live=\"polite\"` диктор зачитает, когда она изменится; `role=\"alert\"` — срочное сообщение, зачитывается сразу.\n```html\n<p aria-live=\"polite\" id=\"status\"></p>\n<div role=\"alert\">Не удалось отправить форму: проверьте телефон</div>\n```\n\n## Доступные формы\nПовторим и дополним правила из урока про формы:\n- у каждого поля есть `label`; `placeholder` не заменяет подпись;\n- группы радиокнопок и флажков — в `fieldset` с `legend`;\n- обязательность отмечена атрибутом `required`, а не только красной звёздочкой;\n- сообщение об ошибке — текстом рядом с полем, связано через `aria-describedby`, поле помечено `aria-invalid=\"true\"`;\n- ошибку нельзя показывать **только цветом** (красная рамка): добавьте текст.\n\n## Доступные таблицы\nИз урока про таблицы: `caption` даёт таблице название, `th` с `scope=\"col\"` и `scope=\"row\"` связывают ячейки с заголовками. Диктор, находясь в ячейке, прочитает: «Март, Выручка, 180 000». Не используйте таблицы для вёрстки макета.\n\n## Цвет и контраст\n- Текст должен заметно отличаться от фона. WCAG требует контраст не меньше **4.5:1** для обычного текста и **3:1** для крупного. Светло-серый текст на белом фоне — частое нарушение.\n- **Не передавайте информацию только цветом.** «Обязательные поля выделены красным» не поможет человеку, который не различает красный. Добавьте звёздочку и текст, подчёркивание у ссылок, иконку у ошибки.\n- Не запрещайте масштабирование в viewport (`user-scalable=no`, `maximum-scale=1`): слабовидящим нужно увеличивать страницу.\n\n## Движение и время\n- Автоматически запускающиеся видео со звуком и карусели мешают дикторам и отвлекают: дайте возможность остановить.\n- Мигание чаще трёх раз в секунду может вызвать приступ у людей с эпилепсией.\n- Не ограничивайте время на заполнение формы без возможности продлить.\n\n## Как проверять доступность\n- **Клавиатура.** Отложите мышь и пройдите страницу клавишей Tab: всё ли достижимо, виден ли фокус, логичен ли порядок.\n- **Экранный диктор.** Включите NVDA (бесплатно для Windows) или VoiceOver (Cmd+F5 на Mac) и послушайте страницу.\n- **Автоматические проверки.** Lighthouse в инструментах разработчика Chrome, расширение axe DevTools, валидатор HTML. Они находят около трети проблем — остальное только вручную.\n- **Масштаб.** Увеличьте страницу до 200%: ничего не должно обрезаться и перекрываться.\n\n## Типичные ошибки\n- Нет `lang` у `html`.\n- Картинки без `alt` или с бессмысленным alt («image1», «фото»).\n- Кнопки и ссылки из `div` и `span`.\n- Кнопки-иконки без доступного имени.\n- Поля без `label`, только с `placeholder`.\n- Заголовки выбраны по размеру шрифта, уровни пропущены.\n- Положительный `tabindex`.\n- Ссылки «здесь», «подробнее», «читать далее» без пояснения.\n- Информация, передаваемая только цветом.\n- Лишняя ARIA: `role=\"button\"` на `<button>`, `aria-label`, противоречащий видимому тексту.\n\n## Практические советы\n- Начинайте с семантического HTML — это 80% доступности.\n- Используйте ARIA только тогда, когда нативного элемента нет, и проверяйте результат диктором.\n- Пишите alt, представляя, что описываете картинку другу по телефону: что на ней важно в этом контексте?\n- Добавьте проверку клавиатурой в привычку: одна минута на каждую новую страницу.\n",
  "tasks": [
   {
    "q": "Добавьте на страницу две картинки: информативную (график) и декоративную (разделитель).\n\nЧто должно быть на странице:\n- <img src=\"chart.png\"> с осмысленным alt не короче 10 символов — опишите, что показывает график;\n- alt графика не содержит слов «картинка» и «изображение» (диктор и так сообщит, что это картинка);\n- <img src=\"divider.png\"> с пустым alt=\"\", чтобы экранный диктор его пропускал.",
    "lang": "html",
    "starter": "",
    "solution": "<img src=\"chart.png\" alt=\"График продаж: рост со 100 до 180 заказов за март\">\n<img src=\"divider.png\" alt=\"\">",
    "method": "Информативной картинке нужен alt, передающий смысл, — то, что зрячий человек из неё понимает. Декоративной — пустой alt: атрибут есть, но значение пустое, и диктор её пропускает. Отсутствие alt вообще — ошибка: диктор прочитает имя файла.",
    "tests": [
     {
      "check": "(doc.querySelector('img[src=\"chart.png\"]')?.getAttribute('alt') || '').trim().length >= 10",
      "label": "У chart.png alt не короче 10 символов"
     },
     {
      "check": "doc.querySelector('img[src=\"divider.png\"]')?.getAttribute('alt') === ''",
      "label": "У divider.png пустой alt=\"\""
     },
     {
      "check": "!/картинк|изображени/i.test(doc.querySelector('img[src=\"chart.png\"]')?.getAttribute('alt') || 'картинка')",
      "label": "alt не начинается со слов «картинка»/«изображение»"
     }
    ]
   },
   {
    "q": "Исправьте «кнопку», сделанную из div в стартовом коде: замените её на настоящую кнопку.\n\nЧто должно быть на странице:\n- элемент <button type=\"button\"> с текстом «Добавить в корзину»;\n- у кнопки сохранён обработчик onclick=\"addToCart()\";\n- на странице не осталось ни одного <div>.",
    "lang": "html",
    "starter": "<div class=\"btn\" onclick=\"addToCart()\">Добавить в корзину</div>",
    "solution": "<button type=\"button\" class=\"btn\" onclick=\"addToCart()\">Добавить в корзину</button>",
    "method": "button получает фокус клавишей Tab, нажимается Enter и пробелом и объявляется диктором как «кнопка» — всё это бесплатно. div ничего этого не умеет. type=\"button\" нужен, чтобы внутри формы кнопка не отправляла её.",
    "tests": [
     {
      "check": "doc.querySelectorAll('div').length === 0",
      "label": "Не осталось div"
     },
     {
      "check": "doc.querySelector('button')?.getAttribute('type') === 'button' && doc.querySelector('button').textContent.trim() === 'Добавить в корзину'",
      "label": "button type=\"button\" с текстом «Добавить в корзину»"
     },
     {
      "check": "(doc.querySelector('button')?.getAttribute('onclick') || '').includes('addToCart')",
      "label": "Обработчик onclick сохранён"
     }
    ]
   },
   {
    "q": "Сделайте кнопку закрытия окна, на которой видна только иконка «×», но диктор читает понятное слово.\n\nЧто должно быть на странице:\n- <button type=\"button\"> с атрибутом aria-label=\"Закрыть\";\n- внутри кнопки — <span aria-hidden=\"true\">×</span> (символ × скрыт от диктора);\n- вне <span> у кнопки нет никакого текста.",
    "lang": "html",
    "starter": "",
    "solution": "<button type=\"button\" aria-label=\"Закрыть\">\n  <span aria-hidden=\"true\">×</span>\n</button>",
    "method": "У кнопки без видимого текста нет доступного имени — диктор скажет просто «кнопка». aria-label задаёт имя «Закрыть». Декоративный символ скрывается от вспомогательных программ через aria-hidden=\"true\", но остаётся видимым на экране.",
    "tests": [
     {
      "check": "doc.querySelector('button')?.getAttribute('aria-label') === 'Закрыть' && doc.querySelector('button').getAttribute('type') === 'button'",
      "label": "button type=\"button\" с aria-label=\"Закрыть\""
     },
     {
      "check": "doc.querySelector('button span[aria-hidden=\"true\"]')?.textContent.trim() === '×'",
      "label": "Внутри span aria-hidden=\"true\" с символом ×"
     },
     {
      "check": "doc.querySelectorAll('button [aria-hidden=\"true\"]').length > 0 && [...doc.querySelector('button').childNodes].every(n => n.nodeType !== 3 || n.textContent.trim() === '')",
      "label": "Вне span у кнопки нет видимого текста"
     }
    ]
   },
   {
    "q": "Добавьте ссылку для быстрого перехода к основному содержимому мимо меню.\n\nЧто должно быть на странице:\n- самый первый элемент в <body> — ссылка <a href=\"#main\"> с текстом «Перейти к основному содержимому»;\n- затем <header>, а в нём <nav> минимум с двумя ссылками <a href>;\n- основное содержимое — элемент <main id=\"main\"> (id=\"main\" на странице один).",
    "lang": "html",
    "starter": "",
    "solution": "<a href=\"#main\" class=\"skip-link\">Перейти к основному содержимому</a>\n<header>\n  <nav>\n    <a href=\"/\">Главная</a>\n    <a href=\"/menu\">Меню</a>\n    <a href=\"/contacts\">Контакты</a>\n  </nav>\n</header>\n<main id=\"main\">\n  <h1>Добро пожаловать</h1>\n</main>",
    "method": "Skip-ссылка — первое, куда попадает фокус по клавише Tab. Она ведёт к якорю #main, то есть к элементу с id=\"main\", и позволяет не проходить через всё меню на каждой странице.",
    "tests": [
     {
      "check": "doc.body.firstElementChild?.matches('a[href=\"#main\"]') === true && doc.body.firstElementChild.textContent.trim() === 'Перейти к основному содержимому'",
      "label": "Первый элемент body — ссылка на #main с нужным текстом"
     },
     {
      "check": "doc.querySelectorAll('header nav a[href]').length >= 2",
      "label": "В header есть nav минимум с двумя ссылками"
     },
     {
      "check": "doc.querySelector('main')?.id === 'main' && doc.querySelectorAll('#main').length === 1",
      "label": "Элемент main имеет id=\"main\""
     }
    ]
   },
   {
    "q": "Добавьте полю пароля подсказку о требованиях, которую прочитает и экранный диктор.\n\nЧто должно быть на странице:\n- поле <input type=\"password\" id=\"pass\" name=\"pass\"> со связанной подписью <label>;\n- абзац <p id=\"pass-hint\"> с текстом требований (например, «Не меньше 8 символов»);\n- у поля атрибут aria-describedby=\"pass-hint\".",
    "lang": "html",
    "starter": "",
    "solution": "<form>\n  <label for=\"pass\">Пароль</label>\n  <input type=\"password\" id=\"pass\" name=\"pass\" aria-describedby=\"pass-hint\" required minlength=\"8\">\n  <p id=\"pass-hint\">Не меньше 8 символов, буквы и цифры.</p>\n</form>",
    "method": "aria-describedby содержит id элемента с описанием. Диктор, попав в поле, прочитает сначала подпись («Пароль, поле ввода»), потом описание. Подсказка видна и зрячим — это обычный абзац.",
    "tests": [
     {
      "check": "doc.querySelector('input#pass[type=\"password\"][name=\"pass\"]')?.labels.length > 0",
      "label": "Поле пароля #pass с подписью"
     },
     {
      "check": "doc.querySelector('input#pass')?.getAttribute('aria-describedby') === 'pass-hint'",
      "label": "У поля aria-describedby=\"pass-hint\""
     },
     {
      "check": "doc.querySelector('p#pass-hint')?.textContent.trim().length > 0",
      "label": "Есть абзац #pass-hint с текстом"
     }
    ]
   },
   {
    "q": "Сделайте основное меню сайта и отметьте в нём текущую страницу.\n\nЧто должно быть на странице:\n- <nav aria-label=\"Основное меню\">;\n- внутри — список <ul>, пункты <li> которого содержат ссылки <a href> — минимум три;\n- ровно одна ссылка отмечена aria-current=\"page\", и она ведёт на /menu (href=\"/menu\").",
    "lang": "html",
    "starter": "",
    "solution": "<nav aria-label=\"Основное меню\">\n  <ul>\n    <li><a href=\"/\">Главная</a></li>\n    <li><a href=\"/menu\" aria-current=\"page\">Меню</a></li>\n    <li><a href=\"/contacts\">Контакты</a></li>\n  </ul>\n</nav>",
    "method": "aria-label даёт навигации имя — полезно, когда на странице несколько nav. aria-current=\"page\" сообщает диктору «текущая страница»: зрячий видит это по выделению цветом, а незрячему нужна эта пометка.",
    "tests": [
     {
      "check": "doc.querySelector('nav')?.getAttribute('aria-label') === 'Основное меню'",
      "label": "nav с aria-label=\"Основное меню\""
     },
     {
      "check": "doc.querySelectorAll('nav ul > li > a[href]').length >= 3",
      "label": "В меню список минимум из трёх ссылок"
     },
     {
      "check": "doc.querySelectorAll('[aria-current=\"page\"]').length === 1 && doc.querySelector('[aria-current=\"page\"]').getAttribute('href') === '/menu'",
      "label": "Одна ссылка с aria-current=\"page\", и она ведёт на /menu"
     }
    ]
   },
   {
    "q": "Сделайте доступную таблицу расписания с заголовками строк и столбцов.\n\nЧто должно быть на странице:\n- <caption> с текстом «Расписание занятий» прямо внутри <table>;\n- в <thead> строка заголовков: минимум два <th>, и у всех th в thead атрибут scope=\"col\";\n- в <tbody> минимум две строки;\n- каждая строка <tbody> начинается с <th scope=\"row\">, а после него есть ячейки <td>.",
    "lang": "html",
    "starter": "",
    "solution": "<table>\n  <caption>Расписание занятий</caption>\n  <thead>\n    <tr>\n      <th scope=\"col\">День</th>\n      <th scope=\"col\">Время</th>\n      <th scope=\"col\">Занятие</th>\n    </tr>\n  </thead>\n  <tbody>\n    <tr>\n      <th scope=\"row\">Понедельник</th>\n      <td>18:00</td>\n      <td>HTML</td>\n    </tr>\n    <tr>\n      <th scope=\"row\">Среда</th>\n      <td>19:00</td>\n      <td>CSS</td>\n    </tr>\n  </tbody>\n</table>",
    "method": "caption называет таблицу, scope связывает заголовки с ячейками: col — для столбца, row — для строки. Находясь в ячейке, диктор прочитает «Среда, Время, 19:00» — по заголовкам строки и столбца.",
    "tests": [
     {
      "check": "doc.querySelector('table > caption')?.textContent.trim() === 'Расписание занятий'",
      "label": "caption «Расписание занятий»"
     },
     {
      "check": "doc.querySelectorAll('thead th[scope=\"col\"]').length >= 2 && doc.querySelectorAll('thead th').length === doc.querySelectorAll('thead th[scope=\"col\"]').length",
      "label": "В thead минимум два th scope=\"col\""
     },
     {
      "check": "doc.querySelectorAll('tbody tr').length >= 2 && [...doc.querySelectorAll('tbody tr')].every(r => r.firstElementChild?.matches('th[scope=\"row\"]') && r.querySelector('td'))",
      "label": "Каждая строка tbody начинается с th scope=\"row\" и содержит td"
     }
    ]
   },
   {
    "q": "Покажите ошибку в поле email так, чтобы её заметил и экранный диктор.\n\nЧто должно быть на странице:\n- поле <input type=\"email\" id=\"email\" name=\"email\"> со связанной подписью <label>;\n- у поля атрибут aria-invalid=\"true\";\n- сообщение об ошибке — абзац <p id=\"email-error\" role=\"alert\"> с непустым текстом;\n- у поля атрибут aria-describedby=\"email-error\" (ссылка на сообщение).",
    "lang": "html",
    "starter": "",
    "solution": "<form>\n  <label for=\"email\">Email</label>\n  <input type=\"email\" id=\"email\" name=\"email\" value=\"anna.example.com\" aria-invalid=\"true\" aria-describedby=\"email-error\">\n  <p id=\"email-error\" role=\"alert\">Введите адрес в формате name@example.com</p>\n</form>",
    "method": "Ошибка должна быть видна не только цветом: текст сообщения объясняет, что исправить. aria-invalid=\"true\" сообщает диктору, что значение ошибочно, aria-describedby связывает поле с текстом ошибки, а role=\"alert\" заставляет диктор зачитать сообщение сразу при появлении.",
    "tests": [
     {
      "check": "doc.querySelector('input#email[type=\"email\"]')?.labels.length > 0 && doc.querySelector('input#email').getAttribute('aria-invalid') === 'true'",
      "label": "Поле email с подписью и aria-invalid=\"true\""
     },
     {
      "check": "(() => { const id = doc.querySelector('input#email')?.getAttribute('aria-describedby'); return !!id && doc.getElementById(id)?.getAttribute('role') === 'alert'; })()",
      "label": "aria-describedby указывает на элемент с role=\"alert\""
     },
     {
      "check": "doc.querySelector('p#email-error[role=\"alert\"]')?.textContent.trim().length > 0",
      "label": "Сообщение #email-error с непустым текстом"
     }
    ]
   },
   {
    "q": "Сделайте кнопку, которая раскрывает скрытое меню.\n\nЧто должно быть на странице:\n- <button type=\"button\"> с текстом «Меню»;\n- у кнопки атрибуты aria-expanded=\"false\" и aria-controls=\"site-menu\";\n- список <ul id=\"site-menu\"> с атрибутом hidden (изначально скрыт);\n- в списке минимум два пункта <li> со ссылками <a href>.",
    "lang": "html",
    "starter": "",
    "solution": "<button type=\"button\" aria-expanded=\"false\" aria-controls=\"site-menu\">Меню</button>\n<ul id=\"site-menu\" hidden>\n  <li><a href=\"/\">Главная</a></li>\n  <li><a href=\"/about\">О нас</a></li>\n</ul>",
    "method": "aria-expanded сообщает состояние: меню закрыто (false) или открыто (true) — при клике его переключает JavaScript вместе с атрибутом hidden. aria-controls указывает id блока, которым управляет кнопка. Атрибут hidden прячет элемент и от экрана, и от диктора.",
    "tests": [
     {
      "check": "(() => { const b = doc.querySelector('button[type=\"button\"]'); return !!b && b.textContent.trim() === 'Меню' && b.getAttribute('aria-expanded') === 'false'; })()",
      "label": "Кнопка «Меню» с aria-expanded=\"false\""
     },
     {
      "check": "(() => { const id = doc.querySelector('button')?.getAttribute('aria-controls'); return id === 'site-menu' && doc.getElementById(id)?.tagName === 'UL'; })()",
      "label": "aria-controls указывает на ul#site-menu"
     },
     {
      "check": "doc.querySelector('ul#site-menu')?.hasAttribute('hidden') === true && doc.querySelectorAll('#site-menu > li a[href]').length >= 2",
      "label": "Меню скрыто атрибутом hidden и содержит минимум две ссылки"
     }
    ]
   },
   {
    "q": "Проведите аудит доступности страницы из стартового кода и исправьте ошибки.\n\nЧто должно быть на странице:\n- у <html> атрибут lang=\"ru\";\n- у каждой картинки <img> есть атрибут alt;\n- у каждого поля ввода есть связанная подпись <label> (placeholder подписью не считается);\n- нигде нет положительных значений tabindex (удалите эти атрибуты или поставьте 0);\n- заголовки начинаются с <h1> и не перескакивают уровни: после h1 идёт h2, а не h4.",
    "lang": "html",
    "starter": "<!DOCTYPE html>\n<html>\n<head>\n  <meta charset=\"UTF-8\">\n  <title>Подписка</title>\n</head>\n<body>\n  <h1>Новости пиццерии</h1>\n  <img src=\"pizza.jpg\">\n  <h4>Подписка на рассылку</h4>\n  <form>\n    <input type=\"email\" name=\"email\" placeholder=\"Ваш email\" tabindex=\"3\">\n    <button type=\"submit\" tabindex=\"1\">Подписаться</button>\n  </form>\n</body>\n</html>",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n<head>\n  <meta charset=\"UTF-8\">\n  <title>Подписка</title>\n</head>\n<body>\n  <h1>Новости пиццерии</h1>\n  <img src=\"pizza.jpg\" alt=\"Пицца маргарита только что из печи\">\n  <h2>Подписка на рассылку</h2>\n  <form>\n    <label for=\"email\">Ваш email</label>\n    <input type=\"email\" id=\"email\" name=\"email\" placeholder=\"anna@example.com\">\n    <button type=\"submit\">Подписаться</button>\n  </form>\n</body>\n</html>",
    "method": "Идите по списку проблем: lang для правильного голоса диктора, alt для картинки, label вместо одного placeholder, порядок фокуса — по коду, без tabindex больше нуля, уровень заголовка — по смыслу (раздел после h1 — это h2). Проверка заголовков строит список уровней и проверяет, что каждый следующий не больше предыдущего плюс один.",
    "tests": [
     {
      "check": "doc.documentElement.getAttribute('lang') === 'ru' && [...doc.querySelectorAll('img')].every(i => i.hasAttribute('alt'))",
      "label": "lang=\"ru\" и у всех картинок есть alt"
     },
     {
      "check": "(() => { const f = [...doc.querySelectorAll('input:not([type=\"hidden\"]):not([type=\"submit\"]), select, textarea')]; return f.length > 0 && f.every(el => el.labels.length > 0); })() && [...doc.querySelectorAll('[tabindex]')].every(e => Number(e.getAttribute('tabindex')) <= 0)",
      "label": "У всех полей есть label, нет положительного tabindex"
     },
     {
      "check": "(() => { const l = [...doc.querySelectorAll('h1, h2, h3, h4, h5, h6')].map(h => +h.tagName[1]); return l[0] === 1 && l.every((v, i) => i === 0 || v <= l[i - 1] + 1); })()",
      "label": "Заголовки начинаются с h1 и не перескакивают уровни"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что означает сокращение a11y?",
    "o": [
     "Название браузера",
     "Accessibility — доступность (11 букв между a и y)",
     "Версия HTML",
     "Стандарт оформления кода"
    ],
    "a": 1,
    "e": "Между первой буквой a и последней y в слове accessibility 11 букв."
   },
   {
    "q": "Какой alt правильный для декоративного узора-разделителя?",
    "o": [
     "alt=\"\"",
     "alt=\"узор\"",
     "alt=\"картинка\"",
     "Атрибут alt не нужен совсем"
    ],
    "a": 0,
    "e": "Пустой alt говорит диктору пропустить изображение. Без alt диктор может прочитать имя файла."
   },
   {
    "q": "Почему не стоит делать кнопку из <div onclick>?",
    "o": [
     "div не поддерживает onclick",
     "div медленнее",
     "div не получает фокус с клавиатуры и не объявляется как кнопка",
     "div нельзя стилизовать"
    ],
    "a": 2,
    "e": "Настоящая button сама фокусируется, нажимается Enter/пробелом и объявляется как «кнопка»."
   },
   {
    "q": "Каким должен быть tabindex у элементов в обычной вёрстке?",
    "o": [
     "Положительным, по порядку 1, 2, 3...",
     "Всегда 100",
     "Обязательно у каждого элемента",
     "Не указанным; при необходимости 0 или -1, но не положительным"
    ],
    "a": 3,
    "e": "Положительный tabindex ломает естественный порядок обхода; порядок должен задаваться порядком кода."
   },
   {
    "q": "Как дать имя кнопке, у которой есть только иконка?",
    "o": [
     "aria-label=\"Закрыть\"",
     "title у иконки",
     "class=\"close\"",
     "Имя не нужно"
    ],
    "a": 0,
    "e": "aria-label задаёт доступное имя, которое прочитает диктор."
   },
   {
    "q": "Каково первое правило ARIA?",
    "o": [
     "Добавлять role каждому элементу",
     "Если есть подходящий нативный HTML-элемент, использовать его, а не ARIA",
     "ARIA заменяет семантический HTML",
     "aria-label обязателен для всех ссылок"
    ],
    "a": 1,
    "e": "Нативные элементы уже имеют нужную роль и поведение; неправильная ARIA вредит."
   },
   {
    "q": "Что делает aria-hidden=\"true\"?",
    "o": [
     "Скрывает элемент с экрана",
     "Делает элемент некликабельным",
     "Скрывает элемент от вспомогательных программ, но оставляет видимым",
     "Удаляет элемент из DOM"
    ],
    "a": 2,
    "e": "Подходит для декоративных иконок; не ставьте его на фокусируемые элементы."
   },
   {
    "q": "Для чего нужна ссылка «Перейти к основному содержимому» в начале страницы?",
    "o": [
     "Для поисковиков",
     "Для красоты",
     "Чтобы открыть страницу быстрее",
     "Чтобы пользователи клавиатуры не проходили каждый раз через всё меню"
    ],
    "a": 3,
    "e": "Skip-ссылка ведёт фокус сразу к main."
   },
   {
    "q": "Почему ошибку в форме нельзя показывать только красной рамкой?",
    "o": [
     "Красный цвет запрещён",
     "Часть людей не различает цвета, а диктор цвет не озвучивает",
     "Рамку не видно на телефоне",
     "Браузеры не поддерживают красные рамки"
    ],
    "a": 1,
    "e": "Информация не должна передаваться только цветом: нужен текст ошибки, связанный с полем."
   },
   {
    "q": "Зачем атрибут lang у <html> с точки зрения доступности?",
    "o": [
     "Экранный диктор выбирает по нему голос и произношение",
     "Он переводит страницу",
     "Он задаёт кодировку",
     "Он нужен только поисковикам"
    ],
    "a": 0,
    "e": "Без lang русский текст может быть прочитан английским голосом."
   }
  ]
 }
]);
