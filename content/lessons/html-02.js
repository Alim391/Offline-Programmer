addLessons("html", [
  {
    id: "html-5",
    body: `
## Зачем нужны формы
До сих пор наши страницы только показывали информацию: текст, списки, картинки, таблицы. Но почти любой настоящий сайт ещё и **принимает** данные от пользователя: поиск, вход в личный кабинет, регистрация, оформление заказа, отзыв, опрос, загрузка файла. Для всего этого в HTML есть **формы** — набор элементов, в которые человек вводит данные, и механизм отправки этих данных на сервер.

Форма в HTML отвечает за три вещи:
- **поля** — куда вводить: строки, флажки, переключатели, выпадающие списки, большие текстовые области;
- **подписи** — что именно вводить: «Имя», «Email», «Пароль»;
- **отправку** — куда и каким способом отправить введённое.

Обработку данных (сохранение в базу, проверку пароля) выполняет сервер — это уже не HTML. Но браузер умеет многое сам: показывать подходящую клавиатуру на телефоне, проверять обязательные поля, формат email, длину текста и диапазон чисел. Всё это включается обычными атрибутами, без единой строки JavaScript.

## Элемент form
Все поля формы размещаются внутри контейнера \`<form>\`. У него два главных атрибута:
- \`action\` — адрес, куда отправить данные (например, \`/search\` или \`https://example.com/order\`). Если его нет, данные уйдут на адрес текущей страницы;
- \`method\` — способ отправки: \`get\` (по умолчанию) или \`post\`.
\`\`\`html
<form action="/search" method="get">
  <input type="text" name="q">
  <button type="submit">Найти</button>
</form>
\`\`\`
Если ввести в поле слово «кошки» и нажать кнопку, браузер перейдёт по адресу \`/search?q=кошки\` (русские буквы будут закодированы). Часть после \`?\` называется **строкой запроса**: пары \`имя=значение\`, соединённые знаком \`&\`.

### GET или POST
- **GET** добавляет данные прямо в адрес. Такой адрес можно сохранить в закладки, отправить другу, обновить страницу без вопросов. Подходит для поиска, фильтров, сортировки — всего, что только **читает** данные.
- **POST** передаёт данные в теле запроса, они не видны в адресной строке. Используйте его, когда форма **меняет** что-то на сервере: регистрация, заказ, отправка сообщения, вход с паролем.
\`\`\`text
GET:  /search?q=html&page=2          ← данные видны в адресе
POST: /login  (тело: login=anna&password=secret)
\`\`\`
> Пароль никогда не отправляют методом GET: он окажется в адресной строке, истории браузера и журналах сервера.

## Атрибут name — без него данных нет
Это самая частая ошибка новичков: поле нарисовано, пользователь в него ввёл текст, а сервер ничего не получил. Причина — у поля нет атрибута \`name\`. Браузер отправляет **только те поля, у которых есть имя**, и именно имя становится ключом в паре \`name=value\`.
\`\`\`html
<input type="text">                 <!-- не отправится вообще -->
<input type="text" name="city">     <!-- отправится как city=... -->
\`\`\`
Имена пишут латиницей, без пробелов: \`email\`, \`first_name\`, \`phone\`. Значение поля хранится в атрибуте \`value\`; у текстовых полей его можно задать заранее (тогда поле будет уже заполнено).

## Элемент input и его типы
\`<input>\` — пустой элемент (без закрывающего тега), который превращается в разные поля в зависимости от атрибута \`type\`. Если тип не указан, получается обычная текстовая строка \`type="text"\`.
\`\`\`html
<input type="text" name="name">         <!-- обычная строка -->
<input type="email" name="email">       <!-- email: браузер проверит наличие @ -->
<input type="password" name="pass">     <!-- символы скрыты точками -->
<input type="number" name="qty">        <!-- число, со стрелками -->
<input type="tel" name="phone">         <!-- телефон: цифровая клавиатура на смартфоне -->
<input type="url" name="site">          <!-- адрес сайта -->
<input type="search" name="q">          <!-- поле поиска -->
<input type="date" name="birthday">     <!-- выбор даты в календаре -->
<input type="time" name="start">        <!-- время -->
<input type="color" name="color">       <!-- выбор цвета -->
<input type="range" name="volume" min="0" max="10">  <!-- ползунок -->
<input type="file" name="avatar">       <!-- выбор файла -->
<input type="hidden" name="token" value="abc123">   <!-- невидимое поле -->
\`\`\`
Почему не писать везде \`text\`? Правильный тип даёт сразу несколько бонусов: на телефоне появляется подходящая клавиатура (для \`email\` — с символом @, для \`tel\` — цифры), браузер сам проверяет формат, а программы для незрячих объявляют, что это за поле.

### Флажки: checkbox
Флажок (галочка) — для ответов «да/нет» и для выбора **нескольких** вариантов из списка.
\`\`\`html
<input type="checkbox" name="agree" id="agree">
<label for="agree">Согласен с условиями</label>

<input type="checkbox" name="topics" value="html" id="t1" checked>
<label for="t1">HTML</label>
<input type="checkbox" name="topics" value="css" id="t2">
<label for="t2">CSS</label>
\`\`\`
Отправляются только **отмеченные** флажки. Если у флажка нет \`value\`, отправится \`agree=on\`. Атрибут \`checked\` отмечает флажок заранее.

### Переключатели: radio
Радиокнопки позволяют выбрать **ровно один** вариант из нескольких. Их объединяет одинаковый \`name\`: в группе с общим именем может быть отмечена только одна кнопка.
\`\`\`html
<p>Размер:</p>
<input type="radio" name="size" value="s" id="size-s">
<label for="size-s">S</label>
<input type="radio" name="size" value="m" id="size-m" checked>
<label for="size-m">M</label>
<input type="radio" name="size" value="l" id="size-l">
<label for="size-l">L</label>
<!-- отправится size=m -->
\`\`\`
Если дать кнопкам разные имена, они перестанут быть группой и можно будет отметить все сразу — частая ошибка. И обязательно указывайте \`value\`, иначе сервер получит бесполезное \`size=on\`.

## Подписи: label
Каждое поле должно иметь понятную подпись. Для этого есть элемент \`<label>\`, и его связь с полем — не формальность:
- клик по подписи ставит фокус в поле или переключает флажок — попасть по крупному тексту легче, чем по маленькому квадратику;
- экранный диктор зачитывает подпись, когда пользователь попадает в поле;
- поле без подписи для незрячего пользователя — просто «поле ввода, пустое».

Связать подпись с полем можно двумя способами.
\`\`\`html
<!-- 1. Явная связь: for у label = id у поля -->
<label for="email">Email</label>
<input type="email" id="email" name="email">

<!-- 2. Неявная: поле вложено внутрь label -->
<label>
  Имя
  <input type="text" name="name">
</label>
\`\`\`
Значение \`for\` должно в точности совпадать с \`id\` поля, а \`id\` на странице уникален. Оба способа корректны; явный удобнее, когда подпись и поле стоят в разных местах разметки.

### placeholder — не замена label
Атрибут \`placeholder\` показывает серую подсказку внутри пустого поля: \`placeholder="anna@example.com"\`. Но как только человек начинает печатать, подсказка исчезает — и уже не видно, что это было за поле. Кроме того, серый текст часто плохо читается. Поэтому \`placeholder\` — это **пример** значения, а подпись всегда делается через \`label\`.

## Многострочный текст: textarea
Для отзывов, комментариев и сообщений нужен большой текстовый блок — \`<textarea>\`. Это парный элемент: начальный текст пишется между тегами, а не в \`value\`.
\`\`\`html
<label for="msg">Сообщение</label>
<textarea id="msg" name="message" rows="5" cols="40" maxlength="500"></textarea>
\`\`\`
\`rows\` и \`cols\` задают видимый размер в строках и символах. Частая ошибка — пробелы и переносы между \`<textarea>\` и \`</textarea>\`: они станут содержимым поля, и \`placeholder\` не будет виден.

## Выпадающие списки: select и option
\`<select>\` — список вариантов, из которых выбирается один. Каждый вариант — элемент \`<option>\`, его \`value\` и отправляется на сервер, а текст между тегами видит пользователь.
\`\`\`html
<label for="city">Город</label>
<select id="city" name="city">
  <option value="">— выберите город —</option>
  <option value="msk">Москва</option>
  <option value="spb" selected>Санкт-Петербург</option>
  <option value="kzn">Казань</option>
</select>
<!-- отправится city=spb -->
\`\`\`
Атрибут \`selected\` выбирает вариант заранее. С атрибутом \`multiple\` можно выбрать несколько пунктов (с зажатым Ctrl), но пользоваться таким списком неудобно — для нескольких вариантов чаще ставят флажки.

Длинные списки удобно делить на группы через \`<optgroup label="...">\`:
\`\`\`html
<select name="car">
  <optgroup label="Отечественные">
    <option value="lada">Lada</option>
  </optgroup>
  <optgroup label="Зарубежные">
    <option value="kia">Kia</option>
    <option value="skoda">Skoda</option>
  </optgroup>
</select>
\`\`\`

### Подсказки ввода: datalist
\`<datalist>\` даёт список подсказок для обычного текстового поля: пользователь может выбрать вариант или ввести свой. Связь — через атрибут \`list\` у \`input\` и \`id\` у \`datalist\`.
\`\`\`html
<input type="text" name="browser" list="browsers">
<datalist id="browsers">
  <option value="Chrome">
  <option value="Firefox">
  <option value="Safari">
</datalist>
\`\`\`

## Кнопки
Форму отправляет кнопка. Лучший вариант — элемент \`<button>\`, внутри которого может быть любой текст и даже иконка. Его поведение определяет \`type\`:
- \`type="submit"\` — отправить форму (значение по умолчанию внутри формы);
- \`type="reset"\` — сбросить все поля к начальным значениям (нужно редко и часто раздражает);
- \`type="button"\` — ничего не делает сама по себе, используется вместе с JavaScript.
\`\`\`html
<button type="submit">Отправить</button>
<button type="reset">Очистить</button>
<button type="button">Показать пароль</button>
\`\`\`
Есть и старый вариант \`<input type="submit" value="Отправить">\` — он работает так же, но внутрь него нельзя ничего вложить. Указывайте \`type\` всегда явно: кнопка без типа внутри формы считается кнопкой отправки, и «вспомогательная» кнопка неожиданно отправит форму.

Отправить форму можно и клавишей Enter в текстовом поле — поэтому кнопка отправки нужна даже в форме из одного поля.

## Группировка: fieldset и legend
Когда полей много, их объединяют в смысловые группы: «Контакты», «Адрес доставки», «Способ оплаты». Группу оборачивают в \`<fieldset>\`, а её название пишут в \`<legend>\` — первым элементом внутри.
\`\`\`html
<fieldset>
  <legend>Способ оплаты</legend>
  <label><input type="radio" name="pay" value="card" checked> Картой</label>
  <label><input type="radio" name="pay" value="cash"> Наличными</label>
</fieldset>
\`\`\`
По умолчанию браузер рисует вокруг группы рамку с названием. Особенно важен \`fieldset\` для групп радиокнопок и флажков: экранный диктор прочитает «Способ оплаты, группа» и затем «Картой, переключатель» — человек поймёт, о чём вопрос. Атрибут \`disabled\` на \`fieldset\` отключает сразу все поля внутри.

## Встроенная проверка данных
Браузер может проверить поля ещё до отправки. Если что-то не так, форма не отправится, а рядом с полем появится подсказка. Проверки задаются атрибутами:
- \`required\` — поле обязательно (для флажка — должен быть отмечен, для группы радиокнопок — что-то выбрано);
- \`minlength\` и \`maxlength\` — минимальная и максимальная длина текста;
- \`min\`, \`max\`, \`step\` — диапазон и шаг для \`number\`, \`range\`, \`date\`;
- \`pattern\` — регулярное выражение, которому должно соответствовать всё значение;
- сам \`type\`: \`email\` проверит, что это похоже на адрес, \`url\` — что это ссылка.
\`\`\`html
<input type="text" name="login" required minlength="3" maxlength="20">
<input type="number" name="age" min="18" max="120" step="1">
<input type="text" name="zip" pattern="[0-9]{6}" title="6 цифр">
<input type="email" name="email" required>
\`\`\`
Шаблон \`pattern="[0-9]{6}"\` означает «ровно шесть цифр»: браузер сам проверяет значение целиком, символы \`^\` и \`$\` не нужны. Атрибут \`title\` браузер добавит к сообщению об ошибке — расскажите в нём, какой формат ожидается.

> Проверка в браузере — это удобство для пользователя, а не защита. Любой может отправить данные в обход формы, поэтому сервер обязан проверять всё заново.

Атрибут \`novalidate\` на \`<form>\` отключает встроенную проверку целиком — так делают, когда проверку полностью берёт на себя JavaScript.

## Полезные атрибуты полей
- \`value\` — начальное значение;
- \`placeholder\` — пример значения внутри пустого поля;
- \`disabled\` — поле выключено: недоступно и **не отправляется**;
- \`readonly\` — поле только для чтения: изменить нельзя, но значение **отправляется**;
- \`autofocus\` — фокус в поле сразу при загрузке страницы (используйте только для одного поля);
- \`autocomplete\` — подсказка браузеру для автозаполнения: \`name\`, \`email\`, \`tel\`, \`street-address\`, \`current-password\`, \`new-password\`, \`off\`;
- \`checked\` и \`selected\` — отмеченный флажок или выбранный пункт списка.
\`\`\`html
<input type="email" name="email" autocomplete="email">
<input type="password" name="password" autocomplete="current-password">
<input type="text" name="promo" value="SALE10" readonly>
\`\`\`
Правильный \`autocomplete\` экономит пользователю время: браузер подставит сохранённые имя, адрес и телефон одним нажатием.

## Собираем всё вместе
Форма заказа, в которой есть всё изученное:
\`\`\`html
<form action="/order" method="post">
  <fieldset>
    <legend>Контакты</legend>
    <label for="name">Имя</label>
    <input type="text" id="name" name="name" required autocomplete="name">

    <label for="phone">Телефон</label>
    <input type="tel" id="phone" name="phone" required placeholder="+7 900 000-00-00">
  </fieldset>

  <fieldset>
    <legend>Доставка</legend>
    <label><input type="radio" name="delivery" value="courier" checked> Курьером</label>
    <label><input type="radio" name="delivery" value="pickup"> Самовывоз</label>
  </fieldset>

  <label for="comment">Комментарий к заказу</label>
  <textarea id="comment" name="comment" rows="3" maxlength="300"></textarea>

  <label><input type="checkbox" name="agree" required> Согласен с условиями</label>

  <button type="submit">Оформить заказ</button>
</form>
\`\`\`
Сервер получит примерно так: \`name=Анна&phone=...&delivery=courier&comment=...&agree=on\`.

## Типичные ошибки
- Нет \`name\` у поля — данные не отправляются.
- Подпись просто текстом рядом, без \`label\` или с \`for\`, не совпадающим с \`id\`.
- \`placeholder\` вместо подписи.
- Радиокнопки одной группы с разными \`name\` — можно выбрать все сразу.
- Нет \`value\` у радиокнопок и флажков — сервер получает \`on\`.
- Пароль отправляется методом GET.
- Вложенная форма в форму — так нельзя, формы не вкладываются.
- Кнопка без \`type\` внутри формы, которая должна была делать что-то другое, отправляет форму.
- Тип \`text\` для всего подряд вместо \`email\`, \`tel\`, \`number\`.

## Практические советы
- Ставьте подпись над полем или слева от него, а не внутри.
- Просите только действительно нужные данные: каждое лишнее поле снижает число заполненных форм.
- Отмечайте обязательные поля и атрибутом \`required\`, и визуально (например, звёздочкой в подписи).
- Для телефона используйте \`type="tel"\`, а не \`number\`: у номера бывают плюс, пробелы и дефисы, а ведущие нули не должны пропадать.
- Проверяйте форму с клавиатуры: Tab переходит между полями, пробел отмечает флажок, стрелки переключают радиокнопки, Enter отправляет.
`,
    tasks: [
      {
        q: `Создайте форму поиска: элемент <form> с action="/search" и method="get", внутри — поле <input type="search"> с name="q" и кнопка <button type="submit"> с текстом «Найти».`,
        lang: "html",
        starter: ``,
        solution: `<form action="/search" method="get">
  <input type="search" name="q">
  <button type="submit">Найти</button>
</form>`,
        method: `Форма — контейнер <form>; action задаёт адрес, method — способ отправки. Поиск только читает данные, поэтому подходит GET: запрос попадёт в адрес вида /search?q=... Поле обязательно должно иметь name, иначе его значение не отправится. Кнопка с type="submit" отправляет форму.`,
        tests: [
          { check: `doc.querySelector('form')?.getAttribute('action') === '/search' && (doc.querySelector('form').getAttribute('method') || '').toLowerCase() === 'get'`, label: `Форма с action="/search" и method="get"` },
          { check: `doc.querySelector('form input[type="search"]')?.getAttribute('name') === 'q'`, label: `Внутри формы поле type="search" с name="q"` },
          { check: `doc.querySelector('form button[type="submit"]')?.textContent.trim() === 'Найти'`, label: `Кнопка отправки с текстом «Найти»` }
        ]
      },
      {
        q: `Сделайте поле для email с подписью. Элемент <label> с текстом «Email» связан с полем через for и id. Поле: type="email", id="email", name="email", обязательное (required).`,
        lang: "html",
        starter: ``,
        solution: `<form>
  <label for="email">Email</label>
  <input type="email" id="email" name="email" required>
</form>`,
        method: `Явная связь подписи и поля: значение атрибута for у label совпадает с id поля. Тип email включает проверку формата и клавиатуру с символом @ на телефоне, а required не даст отправить пустое поле.`,
        tests: [
          { check: `doc.querySelector('input#email')?.getAttribute('type') === 'email' && doc.querySelector('input#email').getAttribute('name') === 'email'`, label: `Поле type="email" с id="email" и name="email"` },
          { check: `doc.querySelector('label[for="email"]')?.textContent.trim() === 'Email'`, label: `label for="email" с текстом «Email»` },
          { check: `doc.querySelector('input#email')?.hasAttribute('required') === true`, label: `Поле обязательное (required)` }
        ]
      },
      {
        q: `Сверстайте форму входа: <form action="/login" method="post">. Внутри — поле логина (type="text", name="login") и поле пароля (type="password", name="password"), у каждого своя подпись <label>, связанная с полем. В конце — кнопка отправки «Войти».`,
        lang: "html",
        starter: ``,
        solution: `<form action="/login" method="post">
  <label for="login">Логин</label>
  <input type="text" id="login" name="login" autocomplete="username">

  <label for="password">Пароль</label>
  <input type="password" id="password" name="password" autocomplete="current-password">

  <button type="submit">Войти</button>
</form>`,
        method: `Вход меняет состояние на сервере и содержит пароль, поэтому метод — POST: данные уйдут в теле запроса, а не в адресе. Тип password скрывает символы. Каждое поле получает label с for, равным id поля. Проверка использует свойство labels — список подписей, связанных с полем.`,
        tests: [
          { check: `doc.querySelector('form')?.getAttribute('action') === '/login' && (doc.querySelector('form').getAttribute('method') || '').toLowerCase() === 'post'`, label: `Форма с action="/login" и method="post"` },
          { check: `doc.querySelector('input[type="text"][name="login"]')?.labels.length > 0 && doc.querySelector('input[type="password"][name="password"]')?.labels.length > 0`, label: `Поля login и password есть, и у каждого связанная подпись` },
          { check: `(() => { const b = doc.querySelector('form button[type="submit"], form input[type="submit"]'); return !!b && (b.textContent.trim() === 'Войти' || b.value === 'Войти'); })()`, label: `Кнопка отправки «Войти»` }
        ]
      },
      {
        q: `Создайте выбор размера футболки радиокнопками: три кнопки с одинаковым name="size" и значениями value="s", "m", "l". Заранее выбран вариант «m» (checked). У каждой кнопки своя подпись (label).`,
        lang: "html",
        starter: ``,
        solution: `<form>
  <p>Размер:</p>
  <input type="radio" name="size" value="s" id="size-s">
  <label for="size-s">S</label>
  <input type="radio" name="size" value="m" id="size-m" checked>
  <label for="size-m">M</label>
  <input type="radio" name="size" value="l" id="size-l">
  <label for="size-l">L</label>
</form>`,
        method: `Группу радиокнопок образует общий name — тогда выбрать можно только одну. value у каждой кнопки разный: именно он уйдёт на сервер (size=m). Атрибут checked выбирает вариант заранее. Подписи связаны через for/id, поэтому кликать можно по букве размера.`,
        tests: [
          { check: `doc.querySelectorAll('input[type="radio"][name="size"]').length === 3 && [...doc.querySelectorAll('input[type="radio"][name="size"]')].map(r => r.value).sort().join() === 'l,m,s'`, label: `Три радиокнопки name="size" со значениями s, m, l` },
          { check: `doc.querySelectorAll('input[type="radio"][checked]').length === 1 && doc.querySelector('input[type="radio"][checked]').value === 'm'`, label: `Заранее выбран только вариант m` },
          { check: `[...doc.querySelectorAll('input[type="radio"]')].every(r => r.labels.length > 0)`, label: `У каждой радиокнопки есть подпись` }
        ]
      },
      {
        q: `Сделайте выбор интересующих тем флажками: не меньше трёх <input type="checkbox"> с общим name="topics" и разными value. Каждый флажок вложите внутрь своего <label> вместе с текстом подписи (неявная связь).`,
        lang: "html",
        starter: ``,
        solution: `<form>
  <label><input type="checkbox" name="topics" value="html"> HTML</label>
  <label><input type="checkbox" name="topics" value="css"> CSS</label>
  <label><input type="checkbox" name="topics" value="js"> JavaScript</label>
</form>`,
        method: `Флажки позволяют выбрать несколько вариантов; на сервер уйдут только отмеченные, например topics=html&topics=js. Разные value нужны, чтобы понять, какие именно отмечены. Если поле вложено в label, связь возникает автоматически, for и id не нужны.`,
        tests: [
          { check: `doc.querySelectorAll('input[type="checkbox"][name="topics"]').length >= 3`, label: `Минимум три флажка name="topics"` },
          { check: `(() => { const v = [...doc.querySelectorAll('input[type="checkbox"][name="topics"]')].map(c => c.getAttribute('value')); return v.every(x => x && x.trim()) && new Set(v).size === v.length; })()`, label: `У всех флажков разные непустые value` },
          { check: `[...doc.querySelectorAll('input[type="checkbox"]')].every(c => c.parentElement.tagName === 'LABEL' && c.parentElement.textContent.trim().length > 0)`, label: `Каждый флажок вложен в label с текстом` }
        ]
      },
      {
        q: `Создайте выпадающий список городов: <select> с name="city" и id="city", подпись <label for="city">Город</label>. В списке не меньше четырёх <option>, у всех непустой value, и один вариант выбран заранее атрибутом selected.`,
        lang: "html",
        starter: ``,
        solution: `<form>
  <label for="city">Город</label>
  <select id="city" name="city">
    <option value="msk">Москва</option>
    <option value="spb" selected>Санкт-Петербург</option>
    <option value="kzn">Казань</option>
    <option value="nsk">Новосибирск</option>
  </select>
</form>`,
        method: `select — контейнер, option — варианты. Пользователь видит текст между тегами option, а на сервер уходит value. selected выбирает пункт заранее. Подпись связывается со списком так же, как с полем input: for = id.`,
        tests: [
          { check: `doc.querySelector('select#city')?.getAttribute('name') === 'city' && doc.querySelector('label[for="city"]')?.textContent.trim() === 'Город'`, label: `select id="city" name="city" и подпись «Город»` },
          { check: `doc.querySelectorAll('select#city option').length >= 4 && [...doc.querySelectorAll('select#city option')].every(o => (o.getAttribute('value') || '').trim().length > 0)`, label: `Минимум 4 варианта, у всех непустой value` },
          { check: `doc.querySelectorAll('select#city option[selected]').length === 1`, label: `Ровно один вариант выбран заранее` }
        ]
      },
      {
        q: `Добавьте поле для отзыва: <textarea> с id="review" и name="review", видимой высотой 5 строк (rows="5"), ограничением длины 500 символов (maxlength) и атрибутом required. Подпись «Ваш отзыв» связана с полем.`,
        lang: "html",
        starter: ``,
        solution: `<form>
  <label for="review">Ваш отзыв</label>
  <textarea id="review" name="review" rows="5" maxlength="500" required></textarea>
  <button type="submit">Отправить</button>
</form>`,
        method: `Для многострочного текста используется парный элемент textarea; rows задаёт видимую высоту, maxlength не даст ввести больше 500 символов, required сделает поле обязательным. Закрывающий тег ставьте сразу после открывающего, иначе пробелы станут содержимым поля.`,
        tests: [
          { check: `doc.querySelector('textarea#review')?.getAttribute('name') === 'review' && doc.querySelector('textarea#review').labels.length > 0 && doc.querySelector('textarea#review').labels[0].textContent.trim() === 'Ваш отзыв'`, label: `textarea id="review" name="review" с подписью «Ваш отзыв»` },
          { check: `doc.querySelector('textarea#review')?.getAttribute('rows') === '5' && doc.querySelector('textarea#review').getAttribute('maxlength') === '500'`, label: `rows="5" и maxlength="500"` },
          { check: `doc.querySelector('textarea#review')?.hasAttribute('required') === true && doc.querySelector('textarea#review').value === ''`, label: `Поле обязательное и изначально пустое` }
        ]
      },
      {
        q: `Сделайте форму регистрации со встроенной проверкой. Поля (у каждого подпись): login — текст, обязательный, длина от 3 до 20 символов (minlength/maxlength); age — число (type="number") от 18 до 120; zip — почтовый индекс из ровно шести цифр через pattern="[0-9]{6}". Кнопка отправки обязательна.`,
        lang: "html",
        starter: ``,
        solution: `<form action="/register" method="post">
  <label for="login">Логин</label>
  <input type="text" id="login" name="login" required minlength="3" maxlength="20">

  <label for="age">Возраст</label>
  <input type="number" id="age" name="age" min="18" max="120">

  <label for="zip">Индекс</label>
  <input type="text" id="zip" name="zip" pattern="[0-9]{6}" title="6 цифр">

  <button type="submit">Зарегистрироваться</button>
</form>`,
        method: `Каждое ограничение — отдельный атрибут: required, minlength/maxlength для длины текста, min/max для диапазона чисел, pattern для формата. Браузер проверит всё до отправки и покажет подсказку. Помните, что сервер всё равно должен проверять данные сам.`,
        tests: [
          { check: `(() => { const l = doc.querySelector('input[name="login"]'); return !!l && l.required && l.getAttribute('minlength') === '3' && l.getAttribute('maxlength') === '20'; })()`, label: `login: required, minlength="3", maxlength="20"` },
          { check: `(() => { const a = doc.querySelector('input[name="age"]'); return !!a && a.getAttribute('type') === 'number' && a.getAttribute('min') === '18' && a.getAttribute('max') === '120'; })()`, label: `age: type="number", min="18", max="120"` },
          { check: `doc.querySelector('input[name="zip"]')?.getAttribute('pattern') === '[0-9]{6}' && [...doc.querySelectorAll('input:not([type="submit"])')].every(i => i.labels.length > 0) && doc.querySelector('button[type="submit"], input[type="submit"]') !== null`, label: `zip с pattern="[0-9]{6}", у всех полей подписи, есть кнопка отправки` }
        ]
      },
      {
        q: `Разбейте форму заказа на две группы с помощью <fieldset>. Первая группа с <legend>«Контакты» содержит поля name и phone (type="tel"). Вторая с <legend>«Доставка» содержит две радиокнопки name="delivery" со значениями courier и pickup. У <legend> — первое место внутри своего fieldset.`,
        lang: "html",
        starter: ``,
        solution: `<form action="/order" method="post">
  <fieldset>
    <legend>Контакты</legend>
    <label for="name">Имя</label>
    <input type="text" id="name" name="name" required>
    <label for="phone">Телефон</label>
    <input type="tel" id="phone" name="phone" required>
  </fieldset>
  <fieldset>
    <legend>Доставка</legend>
    <label><input type="radio" name="delivery" value="courier" checked> Курьером</label>
    <label><input type="radio" name="delivery" value="pickup"> Самовывоз</label>
  </fieldset>
  <button type="submit">Заказать</button>
</form>`,
        method: `fieldset объединяет связанные поля в группу, legend — её название, и стоит он первым дочерним элементом. Для радиокнопок группа особенно важна: экранный диктор сначала прочитает вопрос «Доставка», потом варианты. Телефон — type="tel": на смартфоне откроется цифровая клавиатура.`,
        tests: [
          { check: `doc.querySelectorAll('fieldset').length === 2 && [...doc.querySelectorAll('fieldset')].every(f => f.firstElementChild?.tagName === 'LEGEND')`, label: `Две группы fieldset, у каждой legend первым элементом` },
          { check: `(() => { const f = [...doc.querySelectorAll('fieldset')].find(x => x.querySelector('legend')?.textContent.trim() === 'Контакты'); return !!f && !!f.querySelector('input[name="name"]') && f.querySelector('input[name="phone"]')?.getAttribute('type') === 'tel'; })()`, label: `Группа «Контакты» с полями name и phone (tel)` },
          { check: `(() => { const f = [...doc.querySelectorAll('fieldset')].find(x => x.querySelector('legend')?.textContent.trim() === 'Доставка'); return !!f && [...f.querySelectorAll('input[type="radio"][name="delivery"]')].map(r => r.value).sort().join() === 'courier,pickup'; })()`, label: `Группа «Доставка» с радиокнопками courier и pickup` }
        ]
      },
      {
        q: `Исправьте форму обратной связи. Сейчас у полей нет имён, подписи — просто текст, а кнопка без типа. Нужно: форма отправляется методом post на /feedback; у каждого поля (input, textarea, select) есть name и связанная подпись <label>; поле email имеет type="email"; кнопка — <button type="submit">.`,
        lang: "html",
        starter: `<form>
  Имя
  <input type="text">
  Email
  <input type="text">
  Тема
  <select>
    <option>Вопрос</option>
    <option>Жалоба</option>
  </select>
  Сообщение
  <textarea></textarea>
  <button>Отправить</button>
</form>`,
        solution: `<form action="/feedback" method="post">
  <label for="name">Имя</label>
  <input type="text" id="name" name="name" required>

  <label for="email">Email</label>
  <input type="email" id="email" name="email" required>

  <label for="topic">Тема</label>
  <select id="topic" name="topic">
    <option value="question">Вопрос</option>
    <option value="complaint">Жалоба</option>
  </select>

  <label for="message">Сообщение</label>
  <textarea id="message" name="message" rows="5"></textarea>

  <button type="submit">Отправить</button>
</form>`,
        method: `Пройдитесь по каждому полю по чек-листу: есть ли name (без него данные не уйдут), есть ли label, связанный через for/id, подходит ли type. Текст рядом с полем — не подпись: он не связан с полем ни для клика, ни для экранного диктора. Кнопке явно задайте type="submit". Для select полезно задать value у вариантов.`,
        tests: [
          { check: `doc.querySelector('form')?.getAttribute('action') === '/feedback' && (doc.querySelector('form').getAttribute('method') || '').toLowerCase() === 'post' && doc.querySelector('form button[type="submit"]') !== null`, label: `Форма post на /feedback с button type="submit"` },
          { check: `(() => { const f = [...doc.querySelectorAll('input:not([type="submit"]):not([type="hidden"]), select, textarea')]; return f.length >= 4 && f.every(el => (el.getAttribute('name') || '').trim() && el.labels.length > 0); })()`, label: `У всех четырёх полей есть name и подпись label` },
          { check: `doc.querySelectorAll('input[type="email"][name]').length === 1`, label: `Поле email имеет type="email"` }
        ]
      }
    ],
    quiz: [
      { q: `Какой атрибут поля обязателен, чтобы его значение было отправлено на сервер?`, o: [`id`, `name`, `placeholder`, `type`], a: 1, e: `Браузер отправляет только поля с атрибутом name — имя становится ключом в паре имя=значение.` },
      { q: `Каким методом лучше отправлять форму входа с паролем?`, o: [`GET`, `POST`, `Любым, разницы нет`, `Методом не важно, важен action`], a: 1, e: `GET помещает данные в адрес — пароль попадёт в историю и журналы. POST передаёт данные в теле запроса.` },
      { q: `Как связать <label> с полем <input id="phone">?`, o: [`<label name="phone">`, `<label id="phone">`, `<label for="phone">`, `<label href="#phone">`], a: 2, e: `Атрибут for у label должен совпадать с id поля. Второй способ — вложить поле внутрь label.` },
      { q: `Что объединяет радиокнопки в одну группу, где можно выбрать только один вариант?`, o: [`Одинаковый id`, `Одинаковый value`, `Общий fieldset`, `Одинаковый name`], a: 3, e: `Радиокнопки с одинаковым name образуют группу: отметить можно только одну из них.` },
      { q: `Почему placeholder не заменяет label?`, o: [`Подсказка исчезает при вводе и часто плохо читается`, `placeholder не поддерживается браузерами`, `placeholder отправляется на сервер вместо значения`, `placeholder работает только в textarea`], a: 0, e: `Как только пользователь начал печатать, подсказка пропадает, и непонятно, что это за поле. Подпись должна быть всегда.` },
      { q: `Что отправится на сервер для отмеченного флажка <input type="checkbox" name="agree"> без value?`, o: [`agree=true`, `agree=1`, `agree=on`, `Ничего`], a: 2, e: `Если value не задан, браузер отправляет значение on. Неотмеченный флажок не отправляется вовсе.` },
      { q: `Чем disabled отличается от readonly?`, o: [`Ничем`, `disabled-поле не отправляется, readonly — отправляется`, `readonly-поле не отправляется, disabled — отправляется`, `readonly работает только для чисел`], a: 1, e: `Оба запрещают изменение, но значение disabled-поля не уходит на сервер, а readonly — уходит.` },
      { q: `Что делает кнопка <button> без атрибута type внутри формы?`, o: [`Ничего`, `Сбрасывает форму`, `Отправляет форму`, `Вызывает ошибку`], a: 2, e: `По умолчанию type у кнопки в форме — submit, поэтому тип стоит указывать явно.` },
      { q: `Какой атрибут проверит, что в поле ровно шесть цифр?`, o: [`maxlength="6"`, `pattern="[0-9]{6}"`, `type="number" max="6"`, `size="6"`], a: 1, e: `pattern задаёт регулярное выражение для всего значения; maxlength ограничивает лишь длину, но пропустит буквы.` },
      { q: `Для чего нужны <fieldset> и <legend>?`, o: [`Для таблиц внутри формы`, `Чтобы отправлять несколько форм сразу`, `Чтобы скрыть поля`, `Чтобы сгруппировать связанные поля и дать группе название`], a: 3, e: `fieldset объединяет поля, legend подписывает группу — это помогает и зрячим, и пользователям экранных дикторов.` }
    ]
  },
  {
    id: "html-6",
    body: `
## Что такое семантическая разметка
**Семантика** — это смысл. Семантическая разметка означает, что каждый элемент выбран по тому, **чем является** его содержимое, а не по тому, как оно должно выглядеть. Заголовок размечается как \`<h2>\`, а не как жирный текст крупным шрифтом; список — как \`<ul>\`, а не как строки с дефисами; навигационное меню — как \`<nav>\`, а не как безликий \`<div>\`.

В ранних версиях HTML для разбивки страницы на части был только универсальный блок \`<div>\`. Сайты состояли из десятков вложенных \`div\` с классами вроде \`header\`, \`menu\`, \`content\`, \`footer\`. Человеку классы что-то говорят, а браузеру, поисковику и экранному диктору — нет: для них всё это одинаковые «блоки». Такую разметку в шутку называют **div-суп**.
\`\`\`html
<!-- div-суп: смысл знают только классы -->
<div class="header">
  <div class="logo">Кофейня</div>
  <div class="menu">...</div>
</div>
<div class="content">...</div>
<div class="footer">...</div>
\`\`\`
В HTML5 появились специальные элементы для частей страницы. Выглядят они в браузере так же, как \`div\` (обычные блоки без оформления), но несут смысл:
\`\`\`html
<!-- семантическая разметка -->
<header>
  <p class="logo">Кофейня</p>
  <nav>...</nav>
</header>
<main>...</main>
<footer>...</footer>
\`\`\`

## Зачем это нужно
- **Доступность.** Программы экранного доступа (экранные дикторы) строят по семантическим элементам карту страницы. Незрячий пользователь может одной клавишей перейти к навигации, к основному содержимому или к подвалу, пролистать список заголовков. В div-супе таких ориентиров нет.
- **Поисковые системы.** Поисковый робот лучше понимает, где основной текст, а где повторяющееся меню и подвал, и точнее определяет, о чём страница.
- **Режим чтения и другие программы.** Режим чтения в браузере, переводчики, голосовые помощники, сервисы предпросмотра ссылок опираются на \`<article>\` и \`<main>\`, чтобы вытащить суть страницы.
- **Читаемость кода.** \`</nav>\` гораздо понятнее, чем десятый по счёту \`</div>\`. Код проще поддерживать и стилизовать.

## Каркас страницы: header, nav, main, footer
### header — шапка
\`<header>\` — вводная часть страницы или раздела: логотип, название сайта, основное меню, поиск. На странице может быть несколько \`header\`: общий для сайта и, например, у каждой статьи свой (с заголовком и датой).

### nav — навигация
\`<nav>\` оборачивает **основные** блоки навигационных ссылок: главное меню, оглавление, «хлебные крошки», постраничную навигацию. Не каждая группа ссылок — это \`nav\`: ссылки на соцсети в подвале или список тегов обычно обходятся без него. Внутри \`nav\` ссылки, как правило, размечают списком.
\`\`\`html
<nav>
  <ul>
    <li><a href="/">Главная</a></li>
    <li><a href="/menu">Меню</a></li>
    <li><a href="/contacts">Контакты</a></li>
  </ul>
</nav>
\`\`\`

### main — основное содержимое
\`<main>\` содержит то, ради чего пришли на страницу: статью, товар, результаты поиска. Правила:
- \`main\` на странице **один** (видимый);
- он не вкладывается в \`header\`, \`footer\`, \`nav\`, \`article\`, \`aside\`;
- повторяющиеся на всех страницах части (шапка, меню, подвал) в него не входят.

### footer — подвал
\`<footer>\` — завершающая часть страницы или раздела: копирайт, контакты, ссылки на документы, автор статьи. Как и \`header\`, может встречаться внутри \`article\` или \`section\`.

Типичный каркас страницы:
\`\`\`html
<body>
  <header>
    <h1>Кофейня «Зерно»</h1>
    <nav>
      <ul>
        <li><a href="/">Главная</a></li>
        <li><a href="/menu">Меню</a></li>
      </ul>
    </nav>
  </header>

  <main>
    <h2>Наши новинки</h2>
    <p>...</p>
  </main>

  <footer>
    <p>© 2026 Кофейня «Зерно»</p>
  </footer>
</body>
\`\`\`

## article — самостоятельная единица
\`<article>\` — законченный, самостоятельный фрагмент, который имеет смысл сам по себе, даже если вырезать его со страницы и вставить в другое место: статья блога, новость, карточка товара, комментарий, пост на форуме, виджет с прогнозом погоды.

Хороший тест: «можно ли это отправить по почте или опубликовать отдельно, и будет понятно?» Если да — это \`article\`.
\`\`\`html
<article>
  <header>
    <h2>Как выбрать кофемолку</h2>
    <p>Опубликовано <time datetime="2026-03-12">12 марта 2026</time></p>
  </header>
  <p>Главное в кофемолке — жернова...</p>
  <footer>
    <p>Автор: Анна Петрова</p>
  </footer>
</article>
\`\`\`
\`article\` могут вкладываться: статья — внешний \`article\`, комментарии к ней — вложенные \`article\`.

## section — тематический раздел
\`<section>\` — тематическая часть документа или статьи, у которой обычно есть **свой заголовок**: главы, вкладки, блоки «О нас», «Услуги», «Отзывы» на главной странице.
\`\`\`html
<main>
  <section>
    <h2>О нас</h2>
    <p>Мы варим кофе с 2015 года.</p>
  </section>
  <section>
    <h2>Отзывы</h2>
    <p>...</p>
  </section>
</main>
\`\`\`
Если вы не можете придумать для блока заголовок — скорее всего, это не \`section\`, а обычный \`div\`.

### section, article или div?
- Содержимое самостоятельно и имеет смысл отдельно — \`article\`.
- Это тематическая часть чего-то большего, с заголовком — \`section\`.
- Блок нужен только для оформления или группировки при вёрстке — \`div\`.

\`div\` никуда не исчез и не считается «плохим»: он нужен для обёрток, сеток, декоративных блоков. Плохо только когда \`div\` используют **вместо** подходящего смыслового элемента.

## aside — дополнительное содержимое
\`<aside>\` — содержимое, связанное с основным лишь косвенно: боковая колонка, блок «Похожие статьи», справка-врезка, реклама, биография автора. Если убрать \`aside\`, основной смысл страницы не пострадает.
\`\`\`html
<main>
  <article>...</article>
  <aside>
    <h2>Похожие статьи</h2>
    <ul>
      <li><a href="/grinders">Обзор кофемолок</a></li>
      <li><a href="/beans">Как хранить зёрна</a></li>
    </ul>
  </aside>
</main>
\`\`\`

## Заголовки и структура документа
Семантические блоки не отменяют правил для заголовков из урока про текст. По заголовкам \`h1\`–\`h6\` экранные дикторы и поисковики строят оглавление страницы, поэтому:
- на странице один главный заголовок \`h1\` — название страницы;
- уровни идут по порядку и не перескакивают: после \`h2\` идёт \`h3\`, а не \`h5\`;
- у каждого \`section\` и \`article\` есть свой заголовок подходящего уровня;
- уровень выбирают по смыслу, а не по размеру шрифта — размер меняют стилями.
\`\`\`text
h1  Кофейня «Зерно»
  h2  Наши новинки
    h3  Раф с лавандой
    h3  Флэт уайт на овсяном
  h2  Отзывы
\`\`\`

## Элементы для содержимого
### figure и figcaption
\`<figure>\` — самостоятельная иллюстрация: картинка, схема, график, фрагмент кода, цитата. \`<figcaption>\` — её подпись (первым или последним элементом внутри \`figure\`).
\`\`\`html
<figure>
  <img src="latte.jpg" alt="Чашка латте с рисунком в виде сердца">
  <figcaption>Латте-арт от нашего бариста</figcaption>
</figure>
\`\`\`
Подпись видят все, а \`alt\` описывает картинку для тех, кто её не видит. Это разные вещи, нужны обе.

### time
\`<time>\` размечает дату или время. Видимый текст пишется для людей, а атрибут \`datetime\` — в машиночитаемом формате для программ и поисковиков.
\`\`\`html
<time datetime="2026-12-31">31 декабря</time>
<time datetime="19:30">в половине восьмого</time>
<time datetime="2026-05-09T10:00">9 мая в 10 утра</time>
\`\`\`

### address
\`<address>\` — контактная информация автора или владельца страницы: email, телефон, адрес, ссылки на соцсети. Обычно находится в \`footer\`. Не используйте его для любых почтовых адресов в тексте — только для контактов владельца страницы или статьи.
\`\`\`html
<footer>
  <address>
    Пишите: <a href="mailto:hello@zerno.example">hello@zerno.example</a><br>
    Звоните: <a href="tel:+79000000000">+7 900 000-00-00</a>
  </address>
</footer>
\`\`\`

### mark, abbr, blockquote, cite
- \`<mark>\` — выделенный (подсвеченный) фрагмент, например найденное слово в результатах поиска;
- \`<abbr title="...">\` — аббревиатура с расшифровкой: \`<abbr title="HyperText Markup Language">HTML</abbr>\`;
- \`<blockquote>\` — длинная цитата, \`<q>\` — короткая цитата в строке, \`<cite>\` — название цитируемого произведения.
\`\`\`html
<p>Найдено: «лучший <mark>кофе</mark> в городе»</p>
<blockquote>
  <p>Кофе должен быть чёрным, как ночь, и сладким, как любовь.</p>
</blockquote>
<p>— из книги <cite>Старые поговорки</cite></p>
\`\`\`

### details и summary
\`<details>\` — раскрывающийся блок: видна только строка \`<summary>\`, а остальное содержимое показывается по клику. Работает без JavaScript и с клавиатуры — отлично подходит для раздела «Частые вопросы».
\`\`\`html
<details>
  <summary>Можно ли прийти с собакой?</summary>
  <p>Да, мы рады гостям с питомцами.</p>
</details>
<details open>
  <summary>Есть ли у вас Wi-Fi?</summary>
  <p>Есть, пароль спросите у бариста.</p>
</details>
\`\`\`
Атрибут \`open\` делает блок раскрытым изначально.

## Ориентиры (landmarks)
Браузер сообщает вспомогательным программам о «ролях» семантических элементов:
- \`header\` верхнего уровня — роль **banner** (шапка сайта);
- \`nav\` — **navigation**;
- \`main\` — **main**;
- \`aside\` — **complementary**;
- \`footer\` верхнего уровня — **contentinfo**;
- \`form\` с названием и \`section\` с заголовком — **form** и **region**.

Эти области называются ориентирами (landmarks). Пользователь экранного диктора видит их как оглавление: «баннер, навигация, основная область, подвал». Подробно о доступности поговорим в отдельном уроке, а пока запомните: правильные теги дают ориентиры бесплатно.

## Как выбрать элемент: короткий алгоритм
- Это шапка или подвал страницы/раздела? — \`header\` / \`footer\`.
- Это основное меню или оглавление? — \`nav\`.
- Это главное содержимое страницы? — \`main\` (один на страницу).
- Это законченная самостоятельная единица? — \`article\`.
- Это раздел с заголовком внутри чего-то? — \`section\`.
- Это побочная информация? — \`aside\`.
- Это картинка или схема с подписью? — \`figure\` + \`figcaption\`.
- Ничего не подошло, блок нужен для оформления? — \`div\` (а для фрагмента внутри строки — \`span\`).

## Пример: страница блога
\`\`\`html
<body>
  <header>
    <p><a href="/">Блог о кофе</a></p>
    <nav>
      <ul>
        <li><a href="/">Статьи</a></li>
        <li><a href="/about">Об авторе</a></li>
      </ul>
    </nav>
  </header>

  <main>
    <h1>Свежие статьи</h1>
    <article>
      <h2>Эспрессо дома</h2>
      <p><time datetime="2026-04-01">1 апреля 2026</time></p>
      <p>Чтобы приготовить эспрессо...</p>
    </article>
    <article>
      <h2>Помол для турки</h2>
      <p><time datetime="2026-03-20">20 марта 2026</time></p>
      <p>Для турки нужен самый мелкий помол...</p>
    </article>
  </main>

  <aside>
    <h2>Подписка</h2>
    <p>Новые статьи раз в неделю.</p>
  </aside>

  <footer>
    <p>© 2026 Блог о кофе</p>
  </footer>
</body>
\`\`\`

## Типичные ошибки
- Только \`div\` и \`span\` с «говорящими» классами вместо семантических элементов.
- Несколько видимых \`main\` на странице или \`main\` внутри \`header\`/\`article\`.
- \`section\` как замена \`div\` для оформления, без заголовка.
- Каждая группа ссылок в \`nav\`, даже две ссылки на соцсети.
- Выбор заголовка по размеру: \`h4\`, «потому что он поменьше».
- \`<b>\` или \`<span>\` с крупным шрифтом вместо настоящего заголовка.
- \`address\` для любого адреса, упомянутого в тексте.
- Дата в \`time\` без \`datetime\` в понятном формате, если текст нестандартный («вчера»).

## Практические советы
- Сначала пишите разметку по смыслу, будто CSS не существует, а уже потом добавляйте классы для оформления.
- Проверьте страницу с выключенными стилями: она должна читаться как аккуратный документ с заголовками и списками.
- Смотрите оглавление страницы — список заголовков должен выглядеть как содержание книги.
- Не бойтесь \`div\`: он нужен для обёрток. Бойтесь только \`div\` там, где есть подходящий смысловой элемент.
`,
    tasks: [
      {
        q: `Создайте каркас страницы из трёх семантических частей: <header>, <main> и <footer>, именно в таком порядке и прямо внутри <body>. В header поместите заголовок <h1>, в main — абзац, в footer — абзац со знаком ©.`,
        lang: "html",
        starter: ``,
        solution: `<header>
  <h1>Кофейня «Зерно»</h1>
</header>
<main>
  <p>Свежий кофе каждый день.</p>
</main>
<footer>
  <p>© 2026 Кофейня «Зерно»</p>
</footer>`,
        method: `Шапка, основное содержимое и подвал — три главных ориентира страницы. Они стоят на одном уровне внутри body, а не вложены друг в друга. Селектор «header ~ main ~ footer» проверяет порядок соседей.`,
        tests: [
          { check: `doc.querySelector('body > header ~ main ~ footer') !== null`, label: `В body по порядку идут header, main и footer` },
          { check: `doc.querySelector('header h1')?.textContent.trim().length > 0 && doc.querySelector('main p')?.textContent.trim().length > 0`, label: `В header есть h1, в main — абзац` },
          { check: `(doc.querySelector('footer')?.textContent || '').includes('©') && doc.querySelectorAll('main').length === 1`, label: `В footer есть ©, а main ровно один` }
        ]
      },
      {
        q: `Сделайте главное меню сайта: внутри <header> разместите <nav>, а в нём — маркированный список <ul> минимум из трёх пунктов, в каждом пункте — ссылка <a> с атрибутом href и непустым текстом.`,
        lang: "html",
        starter: ``,
        solution: `<header>
  <nav>
    <ul>
      <li><a href="/">Главная</a></li>
      <li><a href="/menu">Меню</a></li>
      <li><a href="/contacts">Контакты</a></li>
    </ul>
  </nav>
</header>`,
        method: `nav помечает основной блок навигации, а сами ссылки по традиции размечают списком: экранный диктор сообщит «список, 3 элемента», и пользователь сразу поймёт размер меню.`,
        tests: [
          { check: `doc.querySelector('header nav ul') !== null`, label: `В header есть nav со списком ul` },
          { check: `doc.querySelectorAll('nav ul > li').length >= 3`, label: `Минимум три пункта меню` },
          { check: `doc.querySelectorAll('nav li').length > 0 && [...doc.querySelectorAll('nav li')].every(li => { const a = li.querySelector('a[href]'); return !!a && a.textContent.trim().length > 0; })`, label: `В каждом пункте ссылка с href и текстом` }
        ]
      },
      {
        q: `Разметьте запись блога как <article>. Внутри: заголовок <h2>, дата публикации в элементе <time> с атрибутом datetime в формате ГГГГ-ММ-ДД (например, 2026-03-12) и минимум один абзац текста.`,
        lang: "html",
        starter: ``,
        solution: `<article>
  <h2>Как выбрать кофемолку</h2>
  <p>Опубликовано <time datetime="2026-03-12">12 марта 2026</time></p>
  <p>Главное в кофемолке — жернова, а не мощность мотора.</p>
</article>`,
        method: `Запись блога самостоятельна — её можно опубликовать отдельно, поэтому это article. Дата для людей пишется текстом, а для программ — в атрибуте datetime в формате ГГГГ-ММ-ДД. Проверка использует регулярное выражение для формата даты.`,
        tests: [
          { check: `doc.querySelector('article > h2')?.textContent.trim().length > 0`, label: `В article есть непустой h2` },
          { check: `/^\\d{4}-\\d{2}-\\d{2}$/.test(doc.querySelector('article time')?.getAttribute('datetime') || '')`, label: `В article есть time с datetime в формате ГГГГ-ММ-ДД` },
          { check: `[...doc.querySelectorAll('article p')].some(p => !p.querySelector('time') && p.textContent.trim().length > 0)`, label: `Есть абзац с текстом статьи` }
        ]
      },
      {
        q: `Внутри <main> создайте два тематических раздела <section>. У каждого раздела первым элементом идёт заголовок <h2> («О нас» и «Отзывы»), а после него — хотя бы один абзац.`,
        lang: "html",
        starter: ``,
        solution: `<main>
  <section>
    <h2>О нас</h2>
    <p>Мы варим кофе с 2015 года.</p>
  </section>
  <section>
    <h2>Отзывы</h2>
    <p>«Лучший капучино в городе!» — Ольга</p>
  </section>
</main>`,
        method: `section — тематическая часть страницы, и у неё должен быть свой заголовок. Если заголовок не придумывается, это знак, что нужен обычный div. Проверка смотрит, что h2 — первый дочерний элемент каждого section.`,
        tests: [
          { check: `doc.querySelectorAll('main > section').length === 2`, label: `В main ровно два section` },
          { check: `[...doc.querySelectorAll('main > section')].map(s => s.firstElementChild?.tagName === 'H2' ? s.firstElementChild.textContent.trim() : '').join('|') === 'О нас|Отзывы'`, label: `Заголовки разделов — «О нас» и «Отзывы», первыми элементами` },
          { check: `doc.querySelectorAll('section').length > 0 && [...doc.querySelectorAll('section')].every(s => s.querySelector('h2 ~ p')?.textContent.trim().length > 0)`, label: `В каждом разделе после заголовка есть абзац` }
        ]
      },
      {
        q: `Сделайте страницу статьи с боковой колонкой: в <main> поместите <article> с заголовком <h1> и абзацем, а рядом с article (тоже внутри main) — <aside> с заголовком <h2> «Похожие статьи» и списком минимум из двух ссылок.`,
        lang: "html",
        starter: ``,
        solution: `<main>
  <article>
    <h1>Эспрессо дома</h1>
    <p>Чтобы приготовить эспрессо без кофемашины, понадобится гейзерная кофеварка.</p>
  </article>
  <aside>
    <h2>Похожие статьи</h2>
    <ul>
      <li><a href="/grinders">Обзор кофемолок</a></li>
      <li><a href="/beans">Как хранить зёрна</a></li>
    </ul>
  </aside>
</main>`,
        method: `aside — дополнительное содержимое, связанное с основным лишь косвенно: если его убрать, статья не пострадает. Он стоит рядом с article, а не внутри абзацев. Похожие статьи — это набор ссылок, поэтому список.`,
        tests: [
          { check: `doc.querySelector('main > article h1')?.textContent.trim().length > 0 && doc.querySelector('main > article p') !== null`, label: `В main есть article с h1 и абзацем` },
          { check: `doc.querySelector('main > article ~ aside > h2, main > aside ~ article') !== null && doc.querySelector('main > aside > h2')?.textContent.trim() === 'Похожие статьи'`, label: `Рядом с article в main стоит aside с h2 «Похожие статьи»` },
          { check: `doc.querySelectorAll('aside li a[href]').length >= 2`, label: `В aside список минимум из двух ссылок` }
        ]
      },
      {
        q: `Оформите иллюстрацию с подписью: элемент <figure>, внутри — картинка <img> с атрибутами src и непустым alt, и подпись <figcaption> с текстом. figcaption должен быть прямым потомком figure.`,
        lang: "html",
        starter: ``,
        solution: `<figure>
  <img src="latte.jpg" alt="Чашка латте с рисунком в виде сердца">
  <figcaption>Латте-арт от нашего бариста</figcaption>
</figure>`,
        method: `figure объединяет изображение и его подпись в одно целое. figcaption видят все, а alt описывает картинку тем, кто её не видит, — это разные тексты, нужны оба.`,
        tests: [
          { check: `doc.querySelector('figure > img[src]') !== null`, label: `В figure есть img с src` },
          { check: `(doc.querySelector('figure > img')?.getAttribute('alt') || '').trim().length > 0`, label: `У картинки непустой alt` },
          { check: `doc.querySelector('figure > figcaption')?.textContent.trim().length > 0`, label: `Есть непустой figcaption прямо в figure` }
        ]
      },
      {
        q: `Перепишите «div-суп» семантически. Замените блоки div.header, div.nav, div.main и div.footer на подходящие элементы header, nav, main, footer, сохранив содержимое и вложенность (меню — внутри шапки). В итоговом коде не должно остаться ни одного <div>.`,
        lang: "html",
        starter: `<div class="header">
  <div class="logo">Кофейня «Зерно»</div>
  <div class="nav">
    <a href="/">Главная</a>
    <a href="/menu">Меню</a>
  </div>
</div>
<div class="main">
  <h1>Добро пожаловать</h1>
  <p>Свежий кофе каждый день.</p>
</div>
<div class="footer">
  © 2026 Кофейня «Зерно»
</div>`,
        solution: `<header>
  <p class="logo">Кофейня «Зерно»</p>
  <nav>
    <a href="/">Главная</a>
    <a href="/menu">Меню</a>
  </nav>
</header>
<main>
  <h1>Добро пожаловать</h1>
  <p>Свежий кофе каждый день.</p>
</main>
<footer>
  <p>© 2026 Кофейня «Зерно»</p>
</footer>`,
        method: `Классы header, nav, main, footer подсказывают смысл — его нужно перенести в имена тегов. Блок логотипа — это просто текст, для него хватит абзаца. Выглядеть страница будет так же, но у неё появятся ориентиры для экранных дикторов и поисковиков.`,
        tests: [
          { check: `doc.querySelectorAll('div').length === 0`, label: `Не осталось ни одного div` },
          { check: `doc.querySelectorAll('header nav a[href]').length === 2`, label: `Меню с двумя ссылками — nav внутри header` },
          { check: `doc.querySelector('main h1')?.textContent.trim() === 'Добро пожаловать' && (doc.querySelector('footer')?.textContent || '').includes('©')`, label: `main с h1 «Добро пожаловать» и footer с ©` }
        ]
      },
      {
        q: `Сверстайте ленту блога: в <main> заголовок <h1> «Свежие статьи» и минимум три <article>. В каждой статье — заголовок <h2>, элемент <time> с атрибутом datetime и абзац. Все даты (значения datetime) должны быть разными.`,
        lang: "html",
        starter: ``,
        solution: `<main>
  <h1>Свежие статьи</h1>
  <article>
    <h2>Эспрессо дома</h2>
    <time datetime="2026-04-01">1 апреля 2026</time>
    <p>Готовим эспрессо без кофемашины.</p>
  </article>
  <article>
    <h2>Помол для турки</h2>
    <time datetime="2026-03-20">20 марта 2026</time>
    <p>Для турки нужен самый мелкий помол.</p>
  </article>
  <article>
    <h2>Как хранить зёрна</h2>
    <time datetime="2026-03-05">5 марта 2026</time>
    <p>Зёрна боятся света, влаги и воздуха.</p>
  </article>
</main>`,
        method: `Каждая запись ленты самостоятельна, поэтому каждая — отдельный article. h1 — название всей страницы, а заголовки статей на уровень ниже, h2. Структура одинакова для всех записей, меняется только содержимое.`,
        tests: [
          { check: `doc.querySelector('main > h1')?.textContent.trim() === 'Свежие статьи' && doc.querySelectorAll('main > article').length >= 3`, label: `В main h1 «Свежие статьи» и минимум три article` },
          { check: `doc.querySelectorAll('article').length > 0 && [...doc.querySelectorAll('article')].every(a => a.querySelector('h2')?.textContent.trim() && a.querySelector('time[datetime]') && a.querySelector('p')?.textContent.trim())`, label: `В каждой статье есть h2, time с datetime и абзац` },
          { check: `(() => { const d = [...doc.querySelectorAll('article time')].map(t => t.getAttribute('datetime')); return d.length >= 3 && new Set(d).size === d.length; })()`, label: `Все даты разные` }
        ]
      },
      {
        q: `Сделайте подвал сайта: в <footer> элемент <address> с контактами — ссылкой на почту (href начинается с mailto:) и ссылкой на телефон (href начинается с tel:). После address в footer добавьте абзац со знаком ©.`,
        lang: "html",
        starter: ``,
        solution: `<footer>
  <address>
    Почта: <a href="mailto:hello@zerno.example">hello@zerno.example</a><br>
    Телефон: <a href="tel:+79000000000">+7 900 000-00-00</a>
  </address>
  <p>© 2026 Кофейня «Зерно»</p>
</footer>`,
        method: `address размечает контакты владельца сайта и обычно живёт в подвале. Ссылки mailto: открывают почтовую программу, tel: — звонилку на телефоне. Копирайт — отдельный абзац после контактов.`,
        tests: [
          { check: `doc.querySelector('footer > address a[href^="mailto:"]') !== null`, label: `В address внутри footer есть ссылка mailto:` },
          { check: `doc.querySelector('footer > address a[href^="tel:"]') !== null`, label: `В address есть ссылка tel:` },
          { check: `(doc.querySelector('footer > address ~ p')?.textContent || '').includes('©')`, label: `После address идёт абзац со знаком ©` }
        ]
      },
      {
        q: `Сделайте раздел «Частые вопросы»: заголовок <h2> «Частые вопросы» и минимум три раскрывающихся блока <details>. В каждом первым элементом стоит <summary> с вопросом, а затем абзац с ответом. Первый блок должен быть раскрыт изначально (атрибут open), остальные — свёрнуты.`,
        lang: "html",
        starter: ``,
        solution: `<section>
  <h2>Частые вопросы</h2>
  <details open>
    <summary>Можно ли прийти с собакой?</summary>
    <p>Да, мы рады гостям с питомцами.</p>
  </details>
  <details>
    <summary>Есть ли у вас Wi-Fi?</summary>
    <p>Есть, пароль спросите у бариста.</p>
  </details>
  <details>
    <summary>Можно ли забронировать стол?</summary>
    <p>Да, по телефону или на сайте.</p>
  </details>
</section>`,
        method: `details и summary дают раскрывающийся блок без JavaScript: видна строка summary, остальное — по клику или с клавиатуры. summary ставится первым дочерним элементом. Атрибут open раскрывает блок при загрузке.`,
        tests: [
          { check: `doc.querySelector('h2')?.textContent.trim() === 'Частые вопросы' && doc.querySelectorAll('details').length >= 3`, label: `Заголовок «Частые вопросы» и минимум три details` },
          { check: `[...doc.querySelectorAll('details')].every(d => d.firstElementChild?.tagName === 'SUMMARY' && d.firstElementChild.textContent.trim() && d.querySelector('summary ~ p')?.textContent.trim())`, label: `В каждом details: summary первым и абзац с ответом` },
          { check: `(() => { const d = [...doc.querySelectorAll('details')]; return d.length > 0 && d[0].hasAttribute('open') && d.slice(1).every(x => !x.hasAttribute('open')); })()`, label: `Раскрыт только первый блок` }
        ]
      }
    ],
    quiz: [
      { q: `Что означает «семантическая разметка»?`, o: [`Разметка, которая красиво выглядит`, `Выбор элементов по смыслу содержимого`, `Разметка только из div`, `Использование как можно большего числа классов`], a: 1, e: `Семантика — смысл. Элемент выбирают по тому, чем является содержимое, а не по тому, как оно выглядит.` },
      { q: `Сколько видимых элементов <main> может быть на странице?`, o: [`Один`, `Сколько угодно`, `Два: для текста и для картинок`, `Ни одного, он устарел`], a: 0, e: `main — единственная основная область страницы, она не повторяется и не вкладывается в header, footer, article.` },
      { q: `Какой элемент подходит для отдельной новости, которую можно опубликовать в другом месте?`, o: [`section`, `aside`, `article`, `div`], a: 2, e: `article — самостоятельная законченная единица: новость, пост, карточка товара, комментарий.` },
      { q: `Когда вместо section лучше использовать div?`, o: [`Когда в блоке есть заголовок`, `Никогда`, `Когда блок содержит статью`, `Когда блок нужен только для оформления и у него нет заголовка`], a: 3, e: `section — тематический раздел с заголовком. Обёртки для вёрстки остаются div.` },
      { q: `Для чего нужен атрибут datetime у элемента <time>?`, o: [`Для машиночитаемой даты, понятной программам и поисковикам`, `Чтобы показать часы на странице`, `Чтобы дата обновлялась автоматически`, `Чтобы задать часовой пояс браузера`], a: 0, e: `Видимый текст пишется для людей, а datetime — в стандартном формате для программ.` },
      { q: `Что лучше всего подходит для блока «Похожие статьи» сбоку от основного текста?`, o: [`nav`, `aside`, `footer`, `figure`], a: 1, e: `aside — дополнительное, косвенно связанное содержимое: без него основной смысл страницы не пострадает.` },
      { q: `Как правильно подписать картинку видимой подписью?`, o: [`<img caption="...">`, `<p> сразу после картинки`, `<figure> с <img> и <figcaption>`, `Атрибут title у img`], a: 2, e: `figure объединяет иллюстрацию и подпись figcaption в одно целое.` },
      { q: `Какой элемент показывает свёрнутый блок, раскрывающийся по клику без JavaScript?`, o: [`<section hidden>`, `<aside>`, `<dialog>`, `<details> с <summary>`], a: 3, e: `details показывает только summary, а остальное — по клику или нажатию клавиши.` },
      { q: `Почему семантическая разметка важна для незрячих пользователей?`, o: [`Экранные дикторы строят по ней карту страницы и позволяют прыгать по ориентирам`, `Она увеличивает шрифт`, `Она включает озвучку автоматически`, `Она не важна для них`], a: 0, e: `header, nav, main, footer становятся ориентирами (landmarks), к которым можно перейти одной клавишей.` },
      { q: `Для чего предназначен элемент <address>?`, o: [`Для любого почтового адреса в тексте`, `Для адреса страницы (URL)`, `Для контактов владельца страницы или автора статьи`, `Для поля ввода адреса в форме`], a: 2, e: `address — контактная информация автора или владельца, обычно в подвале.` }
    ]
  },
  {
    id: "html-7",
    body: `
## Что такое метатеги
В первом уроке вы уже писали в \`<head>\` три обязательных строки: \`<meta charset="UTF-8">\`, \`<meta name="viewport" ...>\` и \`<title>\`. Всё, что находится в \`<head>\`, пользователь на странице не видит, но это **сведения о странице** (метаданные) для браузера, поисковых систем, социальных сетей и мессенджеров.

Метаданные в HTML задают несколькими элементами:
- \`<title>\` — название страницы;
- \`<meta>\` — пустой элемент с парой «имя — значение»: \`name\` (или \`property\`, \`http-equiv\`, \`charset\`) и \`content\`;
- \`<link>\` — связь с другим ресурсом: иконкой, таблицей стилей, канонической версией страницы, переводом;
- \`<script type="application/ld+json">\` — структурированные данные.

Эти элементы влияют на то, как страница выглядит в результатах поиска, во вкладке браузера, в закладках и в превью ссылки, которую вы отправили другу. Всё вместе это и есть основа **SEO** (Search Engine Optimization — поисковая оптимизация): работы над тем, чтобы поисковик понял страницу и показал её тем, кто ищет именно это.

## Как работает поисковик (очень коротко)
- **Сканирование.** Робот поисковой системы (Яндекса, Google и других) переходит по ссылкам и скачивает страницы.
- **Индексирование.** Поисковик разбирает HTML: заголовок, текст, заголовки разделов, ссылки, картинки, метаданные — и сохраняет страницу в свой индекс.
- **Ранжирование.** На запрос пользователя поисковик выбирает из индекса подходящие страницы и решает, в каком порядке их показать.
- **Сниппет.** Для каждой страницы в выдаче показывается сниппет — заголовок, адрес и короткое описание. Часто их берут прямо из \`<title>\` и \`<meta name="description">\`.

HTML не может «заставить» поисковик поставить страницу на первое место — это зависит прежде всего от полезности содержимого. Но хорошая разметка помогает роботу правильно понять страницу и красиво её показать.

## Повторим основы: charset и viewport
\`\`\`html
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
\`\`\`
- \`charset\` должен стоять **первым** в \`<head>\` (в первых 1024 байтах файла): браузеру нужно знать кодировку до того, как он прочитает русский текст в \`<title>\`.
- \`viewport\` говорит мобильному браузеру не притворяться экраном шириной 980 пикселей, а использовать реальную ширину устройства. Поисковики учитывают удобство страницы на телефоне, так что без viewport страница теряет и в удобстве, и в поиске.

## title — самый важный метатег
\`<title>\` — текст во вкладке браузера, название закладки и чаще всего — кликабельный заголовок в поисковой выдаче. От него больше всего зависит, нажмёт ли человек на ссылку.
\`\`\`html
<title>Доставка пиццы в Казани за 30 минут — Пиццерия «Тесто»</title>
\`\`\`
Правила хорошего заголовка:
- **уникальный** для каждой страницы: у главной, каталога и каждой статьи свой title;
- **точно описывает** содержимое страницы, а не просто «Главная» или «Страница 1»;
- **важное — в начале**: длинные заголовки поисковики обрезают, обычно после 50–60 символов;
- название сайта — в конце, через тире или вертикальную черту;
- без перечисления ключевых слов через запятую («пицца, пицца Казань, заказать пиццу») — это выглядит как спам и вредит.

## meta description — описание страницы
\`\`\`html
<meta name="description" content="Горячая пицца на тонком тесте с доставкой по Казани за 30 минут. Более 40 видов, оплата картой или наличными.">
\`\`\`
Описание — это 1–2 предложения о том, что человек найдёт на странице. Поисковик часто показывает его под заголовком в выдаче (а может сам выбрать фрагмент текста, если сочтёт его более подходящим). Прямо на позицию в выдаче description почти не влияет, но хорошее описание повышает шанс, что на ссылку нажмут.

Рекомендации:
- длина примерно 70–160 символов: короче — мало пользы, длиннее — обрежут;
- своё описание для каждой страницы;
- живой текст для людей, а не набор слов;
- отвечает на вопрос «почему стоит открыть именно эту страницу».

> Атрибут name="keywords" (список ключевых слов) крупные поисковики давно игнорируют. Тратить на него время не стоит.

## meta robots — указания роботам
С помощью \`robots\` можно попросить поисковики не индексировать страницу или не переходить по её ссылкам:
\`\`\`html
<meta name="robots" content="noindex, nofollow">
\`\`\`
- \`noindex\` — не добавлять страницу в поиск (корзина, личный кабинет, страница «спасибо за заказ», служебные страницы, тестовая версия сайта);
- \`nofollow\` — не переходить по ссылкам со страницы;
- \`index, follow\` — поведение по умолчанию, писать его не обязательно.

Частая авария: сайт разрабатывали с \`noindex\`, чтобы недоделанная версия не попала в поиск, а при запуске забыли убрать — и сайт месяцами не находится. Проверяйте \`head\` перед публикацией.

Похожие указания можно дать и ссылке — атрибутом \`rel\`:
\`\`\`html
<a href="https://partner.example" rel="nofollow">Партнёр</a>
<a href="https://ads.example" rel="sponsored">Реклама</a>
\`\`\`

## Каноническая ссылка: rel="canonical"
Одна и та же страница часто доступна по нескольким адресам: с \`www\` и без, со слешем на конце и без, с параметрами сортировки \`?sort=price\` или метками рекламных кампаний \`?utm_source=...\`. Для поисковика это разные адреса с одинаковым содержимым — **дубли**. Они делят между собой «вес» страницы и путают поиск.

Элемент \`<link rel="canonical">\` указывает главный адрес страницы:
\`\`\`html
<link rel="canonical" href="https://pizza.example/menu/">
\`\`\`
Пишите в \`href\` **полный абсолютный** адрес — с протоколом и доменом. Каноническая ссылка ставится и на самой главной версии (ссылается сама на себя), и на всех её копиях.

## Языки и переводы: lang и hreflang
Атрибут \`lang\` у \`<html>\` вы уже знаете: он сообщает язык страницы браузеру, экранным дикторам и поисковикам. Если у страницы есть переводы, их перечисляют элементами \`link\` с \`rel="alternate"\` и \`hreflang\`:
\`\`\`html
<link rel="alternate" hreflang="ru" href="https://pizza.example/ru/">
<link rel="alternate" hreflang="en" href="https://pizza.example/en/">
<link rel="alternate" hreflang="x-default" href="https://pizza.example/">
\`\`\`
Поисковик покажет русскоязычному пользователю русскую версию, а англоязычному — английскую. \`x-default\` — версия для всех остальных (например, страница выбора языка).

## Превью ссылок: Open Graph
Когда вы отправляете ссылку в мессенджер или соцсеть, появляется карточка с картинкой, заголовком и описанием. Эти данные берутся из разметки **Open Graph** — метатегов с атрибутом \`property\` (а не \`name\`!) и префиксом \`og:\`.
\`\`\`html
<meta property="og:type" content="website">
<meta property="og:title" content="Пиццерия «Тесто» — доставка за 30 минут">
<meta property="og:description" content="Горячая пицца на тонком тесте по всей Казани.">
<meta property="og:image" content="https://pizza.example/img/share.jpg">
<meta property="og:url" content="https://pizza.example/">
<meta property="og:site_name" content="Пиццерия «Тесто»">
\`\`\`
- \`og:title\` и \`og:description\` могут отличаться от \`title\` и \`description\`: для соцсетей можно писать живее;
- \`og:image\` — **абсолютный** адрес картинки (по относительному адресу соцсеть её не найдёт), удобный размер — 1200×630 пикселей;
- \`og:type\` — тип: \`website\` для обычных страниц, \`article\` для статей.

Для некоторых сервисов дополнительно добавляют теги Twitter Cards — они используют \`name\`:
\`\`\`html
<meta name="twitter:card" content="summary_large_image">
\`\`\`
Если их нет, большинство сервисов берёт данные из Open Graph.

## Иконка сайта: favicon
Favicon — маленькая иконка во вкладке, в закладках и иногда в поисковой выдаче. Подключается через \`link\`:
\`\`\`html
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
\`\`\`
\`apple-touch-icon\` (обычно 180×180 пикселей) используется, когда страницу добавляют на домашний экран телефона. Если ничего не указано, браузер сам попробует загрузить \`/favicon.ico\` из корня сайта.

## Прочие полезные метатеги
\`\`\`html
<meta name="theme-color" content="#d84315">   <!-- цвет панели браузера на телефоне -->
<meta name="author" content="Анна Петрова">    <!-- автор страницы -->
<meta http-equiv="refresh" content="5; url=https://pizza.example/">  <!-- перенаправление через 5 с -->
\`\`\`
Перенаправление через \`refresh\` лучше не использовать: оно сбивает с толку пользователей и вспомогательные программы. Перенаправления правильно делать на сервере.

## Структурированные данные: JSON-LD
Поисковики умеют показывать расширенные сниппеты: звёзды рейтинга, цену, время приготовления рецепта, часы работы. Для этого на странице описывают данные в машиночитаемом формате по словарю schema.org. Самый удобный способ — блок JSON-LD внутри элемента \`script\` с особым типом. Это не программа, а просто данные, и браузер их не выполняет.
\`\`\`html
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Restaurant",
  "name": "Пиццерия «Тесто»",
  "telephone": "+7 900 000-00-00",
  "address": "Казань, ул. Баумана, 1"
}
</script>
\`\`\`
\`@type\` говорит, что описывается: \`Organization\`, \`Restaurant\`, \`Product\`, \`Article\`, \`Recipe\`, \`Event\`. Данные должны совпадать с тем, что видно на странице, иначе поисковик их проигнорирует.

## SEO внутри body
Метатеги — только часть дела. То, что внутри \`<body>\`, важно не меньше:
- **один \`h1\`**, который описывает страницу (обычно близок к title), и логичная иерархия \`h2\`–\`h3\`;
- **семантические элементы** (\`main\`, \`article\`, \`nav\`) помогают отличить основное содержимое от меню и подвала;
- **\`alt\` у картинок**: поиск по картинкам опирается на него, а без alt картинка для робота — пустое место;
- **понятный текст ссылок**: «Меню пиццерии» вместо «нажмите здесь» — текст ссылки рассказывает поисковику о странице, на которую она ведёт;
- **понятные адреса**: \`/menu/pepperoni/\` лучше, чем \`/index.php?id=4821\`;
- **полезный, уникальный текст**, написанный для людей, — главный фактор из всех.

## Файлы robots.txt и sitemap.xml
Это не HTML, но с SEO они связаны напрямую. Оба файла лежат в корне сайта.
\`\`\`text
# https://pizza.example/robots.txt
User-agent: *
Disallow: /cart/
Disallow: /account/
Sitemap: https://pizza.example/sitemap.xml
\`\`\`
\`robots.txt\` подсказывает роботам, какие разделы не сканировать. \`sitemap.xml\` — карта сайта: список всех важных адресов, чтобы поисковик быстрее их нашёл.

## Полный пример head
\`\`\`html
<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Меню — Пиццерия «Тесто», Казань</title>
  <meta name="description" content="Пицца, паста и салаты с доставкой по Казани. Цены, состав и фото каждого блюда.">
  <link rel="canonical" href="https://pizza.example/menu/">
  <link rel="icon" href="/favicon.ico" sizes="any">
  <meta property="og:type" content="website">
  <meta property="og:title" content="Меню пиццерии «Тесто»">
  <meta property="og:description" content="Более 40 видов пиццы с доставкой за 30 минут.">
  <meta property="og:image" content="https://pizza.example/img/menu.jpg">
  <meta property="og:url" content="https://pizza.example/menu/">
</head>
<body>
  <main>
    <h1>Меню пиццерии</h1>
    ...
  </main>
</body>
</html>
\`\`\`

## Типичные ошибки
- Одинаковый title и description на всех страницах сайта.
- title «Главная», «Без названия» или «Document» (шаблон редактора, который забыли поменять).
- \`meta charset\` не первым в head, после title с русским текстом.
- Забытый \`noindex\` после запуска сайта.
- Относительный адрес в \`og:image\` или \`canonical\`.
- \`name="og:title"\` вместо \`property="og:title"\`.
- Несколько \`h1\`, никак не связанных с title.
- Картинки без \`alt\`, ссылки «тут» и «здесь».
- Список ключевых слов вместо нормального заголовка.

## Практические советы
- Пишите title и description так, будто это объявление в выдаче: коротко, конкретно, с пользой для читателя.
- Посмотрите исходный код (Ctrl+U) у сайтов, которыми пользуетесь: почти у всех вы найдёте description, canonical и og-теги.
- Перед публикацией проверяйте превью ссылки, отправив её себе в мессенджер.
- Сначала делайте страницу полезной для людей, потом — понятной для роботов. Наоборот не работает.
`,
    tasks: [
      {
        q: `Задайте странице пиццерии заголовок вкладки «Доставка пиццы — Пиццерия «Тесто»» (в <title>) и описание для поисковиков: <meta name="description"> с непустым content. Оба элемента — в <head>.`,
        lang: "html",
        starter: `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
</head>
<body>
  <h1>Доставка пиццы</h1>
</body>
</html>`,
        solution: `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <title>Доставка пиццы — Пиццерия «Тесто»</title>
  <meta name="description" content="Горячая пицца на тонком тесте с доставкой за 30 минут.">
</head>
<body>
  <h1>Доставка пиццы</h1>
</body>
</html>`,
        method: `title и meta description — два главных элемента для сниппета в поисковой выдаче. Описание — пустой элемент meta, где name говорит, что это за сведения, а content содержит сам текст.`,
        tests: [
          { check: `doc.title === 'Доставка пиццы — Пиццерия «Тесто»'`, label: `Заголовок вкладки «Доставка пиццы — Пиццерия «Тесто»»` },
          { check: `doc.querySelector('head meta[name="description"]') !== null`, label: `В head есть meta name="description"` },
          { check: `(doc.querySelector('meta[name="description"]')?.getAttribute('content') || '').trim().length > 0`, label: `Описание непустое` }
        ]
      },
      {
        q: `Напишите для страницы «Меню» хорошее описание: <meta name="description">, длина content — от 70 до 160 символов (после удаления пробелов по краям). Также задайте <title>, который отличается от текста описания и содержит слово «Меню».`,
        lang: "html",
        starter: ``,
        solution: `<head>
  <meta charset="UTF-8">
  <title>Меню — Пиццерия «Тесто», Казань</title>
  <meta name="description" content="Пицца, паста и салаты с доставкой по Казани. Цены, состав и фото каждого блюда, оплата картой или наличными.">
</head>`,
        method: `Слишком короткое описание мало что говорит, слишком длинное поисковик обрежет — ориентир 70–160 символов. Описание и заголовок решают разные задачи: title — короткое название, description — одно-два предложения о пользе страницы.`,
        tests: [
          { check: `(doc.querySelector('meta[name="description"]')?.getAttribute('content') || '').trim().length >= 70`, label: `Описание не короче 70 символов` },
          { check: `(doc.querySelector('meta[name="description"]')?.getAttribute('content') || '').trim().length > 0 && (doc.querySelector('meta[name="description"]')?.getAttribute('content') || '').trim().length <= 160`, label: `Описание не длиннее 160 символов` },
          { check: `doc.title.includes('Меню') && doc.title.trim() !== (doc.querySelector('meta[name="description"]')?.getAttribute('content') || '').trim()`, label: `title содержит «Меню» и отличается от описания` }
        ]
      },
      {
        q: `Расставьте элементы <head> в правильном порядке: первым должен идти <meta charset="UTF-8">, затем meta viewport (content содержит width=device-width), затем <title> с любым текстом, затем meta description. У <html> — lang="ru".`,
        lang: "html",
        starter: `<!DOCTYPE html>
<html>
<head>
  <title>Пиццерия «Тесто»</title>
  <meta name="description" content="Пицца с доставкой.">
  <meta charset="UTF-8">
</head>
<body>
  <h1>Пиццерия «Тесто»</h1>
</body>
</html>`,
        solution: `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Пиццерия «Тесто»</title>
  <meta name="description" content="Пицца с доставкой.">
</head>
<body>
  <h1>Пиццерия «Тесто»</h1>
</body>
</html>`,
        method: `Кодировка должна быть объявлена до первого русского текста, поэтому meta charset ставят первой строкой head. Затем viewport, затем title и описание. Проверка сравнивает список дочерних элементов head по порядку.`,
        tests: [
          { check: `doc.head.firstElementChild?.matches('meta[charset]') === true`, label: `meta charset — первый элемент head` },
          { check: `(() => { const k = [...doc.head.children].map(e => e.matches('meta[name="viewport"]') ? 'v' : e.tagName === 'TITLE' ? 't' : e.matches('meta[name="description"]') ? 'd' : '').join(''); return k === 'vtd'; })() && (doc.querySelector('meta[name="viewport"]')?.getAttribute('content') || '').includes('width=device-width')`, label: `Далее по порядку viewport, title, description` },
          { check: `doc.documentElement.getAttribute('lang') === 'ru' && doc.title.trim().length > 0`, label: `lang="ru" и непустой title` }
        ]
      },
      {
        q: `Это страница корзины интернет-магазина, её не нужно показывать в поиске. Добавьте в <head> метатег robots, который запрещает индексацию страницы и переход по её ссылкам (noindex и nofollow). Заголовок вкладки — «Корзина».`,
        lang: "html",
        starter: ``,
        solution: `<head>
  <meta charset="UTF-8">
  <title>Корзина</title>
  <meta name="robots" content="noindex, nofollow">
</head>
<body>
  <h1>Корзина</h1>
</body>`,
        method: `Метатег robots адресован поисковым роботам: noindex — не добавлять страницу в поиск, nofollow — не переходить по ссылкам. Значения перечисляются через запятую. Корзина, личный кабинет и служебные страницы обычно закрывают от индексации.`,
        tests: [
          { check: `doc.querySelector('head meta[name="robots"]') !== null`, label: `В head есть meta name="robots"` },
          { check: `(() => { const c = (doc.querySelector('meta[name="robots"]')?.getAttribute('content') || '').toLowerCase(); return c.includes('noindex') && c.includes('nofollow'); })()`, label: `content содержит noindex и nofollow` },
          { check: `doc.title === 'Корзина'`, label: `Заголовок вкладки «Корзина»` }
        ]
      },
      {
        q: `Страница каталога открывается по разным адресам (с параметрами сортировки и метками). Укажите её главный адрес: элемент <link rel="canonical"> с href="https://shop.example/catalog/". Адрес должен быть абсолютным, элемент — в <head>, и такой элемент на странице один.`,
        lang: "html",
        starter: ``,
        solution: `<head>
  <meta charset="UTF-8">
  <title>Каталог — Магазин</title>
  <link rel="canonical" href="https://shop.example/catalog/">
</head>`,
        method: `Каноническая ссылка говорит поисковику, какой из адресов-дублей считать основным. Адрес указывают полностью, с протоколом и доменом. Две разные канонические ссылки на одной странице запутают поисковик, поэтому она одна.`,
        tests: [
          { check: `doc.querySelector('head link[rel="canonical"]') !== null`, label: `В head есть link rel="canonical"` },
          { check: `doc.querySelector('link[rel="canonical"]')?.getAttribute('href') === 'https://shop.example/catalog/'`, label: `href="https://shop.example/catalog/"` },
          { check: `doc.querySelectorAll('link[rel="canonical"]').length === 1`, label: `Каноническая ссылка ровно одна` }
        ]
      },
      {
        q: `Настройте превью ссылки для соцсетей (Open Graph). Добавьте в <head> метатеги с атрибутом property: og:type со значением website, og:title и og:description с непустым текстом и og:image с абсолютным адресом картинки, начинающимся с https://.`,
        lang: "html",
        starter: ``,
        solution: `<head>
  <meta charset="UTF-8">
  <title>Пиццерия «Тесто»</title>
  <meta property="og:type" content="website">
  <meta property="og:title" content="Пиццерия «Тесто» — доставка за 30 минут">
  <meta property="og:description" content="Горячая пицца на тонком тесте по всей Казани.">
  <meta property="og:image" content="https://pizza.example/img/share.jpg">
</head>`,
        method: `Open Graph использует атрибут property (а не name) и префикс og:. Соцсеть скачивает картинку сама, поэтому её адрес должен быть полным, с https:// и доменом. Без og-тегов превью соберётся случайно или не появится вовсе.`,
        tests: [
          { check: `doc.querySelector('meta[property="og:type"]')?.getAttribute('content') === 'website'`, label: `og:type = website` },
          { check: `['og:title', 'og:description'].every(p => (doc.querySelector('meta[property="' + p + '"]')?.getAttribute('content') || '').trim().length > 0)`, label: `Непустые og:title и og:description` },
          { check: `(doc.querySelector('meta[property="og:image"]')?.getAttribute('content') || '').startsWith('https://') && doc.querySelector('meta[name^="og:"]') === null`, label: `og:image с адресом https://..., og-теги через property` }
        ]
      },
      {
        q: `Подключите иконки сайта: <link rel="icon"> с href="/favicon.ico" и вторую иконку <link rel="icon"> в формате SVG (type="image/svg+xml", href="/icon.svg"), а также <link rel="apple-touch-icon"> с href="/apple-touch-icon.png".`,
        lang: "html",
        starter: ``,
        solution: `<head>
  <meta charset="UTF-8">
  <title>Пиццерия «Тесто»</title>
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="icon" href="/icon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
</head>`,
        method: `Иконки подключаются элементом link с rel="icon". Можно указать несколько вариантов — браузер выберет подходящий; type подсказывает формат. apple-touch-icon используется, когда страницу добавляют на домашний экран телефона.`,
        tests: [
          { check: `doc.querySelector('link[rel="icon"][href="/favicon.ico"]') !== null`, label: `link rel="icon" на /favicon.ico` },
          { check: `doc.querySelector('link[rel="icon"][href="/icon.svg"]')?.getAttribute('type') === 'image/svg+xml'`, label: `SVG-иконка /icon.svg с type="image/svg+xml"` },
          { check: `doc.querySelector('head link[rel="apple-touch-icon"]')?.getAttribute('href') === '/apple-touch-icon.png'`, label: `apple-touch-icon на /apple-touch-icon.png` }
        ]
      },
      {
        q: `У сайта есть русская и английская версии. На русской странице укажите: у <html> lang="ru"; в <head> три элемента <link rel="alternate"> с hreflang: ru → https://pizza.example/ru/, en → https://pizza.example/en/, x-default → https://pizza.example/.`,
        lang: "html",
        starter: ``,
        solution: `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <title>Пиццерия «Тесто»</title>
  <link rel="alternate" hreflang="ru" href="https://pizza.example/ru/">
  <link rel="alternate" hreflang="en" href="https://pizza.example/en/">
  <link rel="alternate" hreflang="x-default" href="https://pizza.example/">
</head>
<body>
  <h1>Пиццерия «Тесто»</h1>
</body>
</html>`,
        method: `lang описывает язык текущей страницы, а link rel="alternate" с hreflang перечисляет все языковые версии, включая саму себя. x-default — адрес для пользователей, чей язык не подошёл ни к одной версии.`,
        tests: [
          { check: `doc.documentElement.getAttribute('lang') === 'ru'`, label: `У html атрибут lang="ru"` },
          { check: `doc.querySelector('link[rel="alternate"][hreflang="ru"]')?.getAttribute('href') === 'https://pizza.example/ru/' && doc.querySelector('link[rel="alternate"][hreflang="en"]')?.getAttribute('href') === 'https://pizza.example/en/'`, label: `Версии ru и en с правильными адресами` },
          { check: `doc.querySelector('link[rel="alternate"][hreflang="x-default"]')?.getAttribute('href') === 'https://pizza.example/'`, label: `x-default ведёт на https://pizza.example/` }
        ]
      },
      {
        q: `Добавьте структурированные данные об организации: в <head> элемент <script type="application/ld+json"> с корректным JSON, где "@context" равен "https://schema.org", "@type" — "Organization", а также есть непустые поля "name" и "url".`,
        lang: "html",
        starter: ``,
        solution: `<head>
  <meta charset="UTF-8">
  <title>Пиццерия «Тесто»</title>
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": "Пиццерия «Тесто»",
    "url": "https://pizza.example/"
  }
  </script>
</head>`,
        method: `JSON-LD — это данные, а не программа: браузер их не выполняет, а поисковик читает. JSON строгий: ключи и строки в двойных кавычках, после последнего поля нет запятой. Проверка разбирает содержимое через JSON.parse — любая синтаксическая ошибка провалит тест.`,
        tests: [
          { check: `doc.querySelector('head script[type="application/ld+json"]') !== null`, label: `В head есть script type="application/ld+json"` },
          { check: `(() => { try { const d = JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent); return d['@context'] === 'https://schema.org' && d['@type'] === 'Organization'; } catch (e) { return false; } })()`, label: `Корректный JSON с @context schema.org и @type Organization` },
          { check: `(() => { try { const d = JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent); return String(d.name || '').trim().length > 0 && String(d.url || '').trim().length > 0; } catch (e) { return false; } })()`, label: `Есть непустые name и url` }
        ]
      },
      {
        q: `Подготовьте страницу статьи к поиску. Требования: lang="ru"; title непустой; meta description непустой; link rel="canonical" с абсолютным адресом (начинается с https://); meta property="og:title"; в <body> ровно один <h1>; у всех картинок <img> есть непустой alt; ни одна ссылка не имеет текст «здесь» или «тут».`,
        lang: "html",
        starter: `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Document</title>
</head>
<body>
  <h1>Как испечь пиццу дома</h1>
  <img src="pizza.jpg">
  <h1>Тесто</h1>
  <p>Рецепт теста смотрите <a href="/dough">здесь</a>.</p>
</body>
</html>`,
        solution: `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Как испечь пиццу дома — блог «Тесто»</title>
  <meta name="description" content="Пошаговый рецепт домашней пиццы: тесто, соус, начинка и выпекание в обычной духовке.">
  <link rel="canonical" href="https://pizza.example/blog/home-pizza/">
  <meta property="og:title" content="Как испечь пиццу дома">
</head>
<body>
  <main>
    <h1>Как испечь пиццу дома</h1>
    <img src="pizza.jpg" alt="Готовая пицца маргарита на деревянной доске">
    <h2>Тесто</h2>
    <p>Подробно описан <a href="/dough">рецепт теста для пиццы</a>.</p>
  </main>
</body>
</html>`,
        method: `Пройдите по чек-листу: язык, осмысленный title вместо шаблонного «Document», описание, каноническая ссылка, og:title для превью. В body — один h1 (второй заголовок становится h2), alt у картинки и текст ссылки, который описывает цель, а не «здесь».`,
        tests: [
          { check: `doc.documentElement.getAttribute('lang') === 'ru' && doc.title.trim().length > 0 && doc.title.trim() !== 'Document' && (doc.querySelector('meta[name="description"]')?.getAttribute('content') || '').trim().length > 0`, label: `lang="ru", осмысленный title и непустое description` },
          { check: `(doc.querySelector('link[rel="canonical"]')?.getAttribute('href') || '').startsWith('https://') && doc.querySelector('meta[property="og:title"]') !== null`, label: `Абсолютная canonical-ссылка и og:title` },
          { check: `doc.querySelectorAll('h1').length === 1 && [...doc.querySelectorAll('img')].every(i => (i.getAttribute('alt') || '').trim().length > 0) && [...doc.querySelectorAll('a')].every(a => !['здесь', 'тут'].includes(a.textContent.trim().toLowerCase()))`, label: `Один h1, у картинок alt, ссылки без текста «здесь»/«тут»` }
        ]
      }
    ],
    quiz: [
      { q: `Что чаще всего показывается кликабельным заголовком страницы в поисковой выдаче?`, o: [`Первый абзац`, `Содержимое <title>`, `Атрибут alt первой картинки`, `meta keywords`], a: 1, e: `Заголовок сниппета обычно берётся из title, поэтому он должен быть уникальным и точным.` },
      { q: `Какая длина meta description считается разумной?`, o: [`Около 70–160 символов`, `1–2 слова`, `Не меньше 1000 символов`, `Длина не важна, всё равно показывается целиком`], a: 0, e: `Слишком короткое описание бесполезно, слишком длинное обрежут.` },
      { q: `Почему <meta charset> ставят первым в <head>?`, o: [`Так требует поисковик`, `Иначе не работает viewport`, `Браузер должен узнать кодировку до того, как прочитает текст`, `Это ускоряет загрузку картинок`], a: 2, e: `Если кодировка объявлена после русского текста, этот текст может отобразиться неправильно.` },
      { q: `Что означает <meta name="robots" content="noindex">?`, o: [`Не показывать картинки`, `Запрет на копирование текста`, `Страница для роботов, а не для людей`, `Просьба не добавлять страницу в поиск`], a: 3, e: `noindex исключает страницу из индекса; nofollow — запрещает переход по ссылкам.` },
      { q: `Зачем нужен <link rel="canonical">?`, o: [`Указать главный адрес страницы среди дублей`, `Подключить стили`, `Задать иконку сайта`, `Перенаправить пользователя на другую страницу`], a: 0, e: `Каноническая ссылка помогает поисковику склеить дубли с разными параметрами в один адрес.` },
      { q: `Какой атрибут используют теги Open Graph?`, o: [`name="og:title"`, `property="og:title"`, `rel="og:title"`, `og="title"`], a: 1, e: `Open Graph использует атрибут property и content: <meta property="og:title" content="...">.` },
      { q: `Каким должен быть адрес в og:image?`, o: [`Относительным, например img/a.jpg`, `Любым`, `Абсолютным, с протоколом и доменом`, `Адресом на data:`], a: 2, e: `Картинку загружает сервер соцсети, ему нужен полный адрес.` },
      { q: `Что учитывают крупные поисковики сегодня?`, o: [`Только meta keywords`, `Только количество ключевых слов на странице`, `Только цвет страницы`, `Полезность текста, title, заголовки, alt, ссылки и многое другое`], a: 3, e: `meta keywords давно игнорируется; важны качество содержимого и аккуратная разметка.` },
      { q: `Для чего нужен hreflang?`, o: [`Указать языковые версии страницы`, `Задать язык ссылки в меню`, `Перевести страницу автоматически`, `Задать кодировку`], a: 0, e: `link rel="alternate" hreflang="en" сообщает поисковику, где лежит версия страницы на другом языке.` },
      { q: `Какой текст ссылки лучше для SEO и доступности?`, o: [`«здесь»`, `«нажмите»`, `«Рецепт теста для пиццы»`, `«ссылка»`], a: 2, e: `Текст ссылки должен описывать страницу, на которую она ведёт.` }
    ]
  },
  {
    id: "html-8",
    body: `
## Что такое доступность
**Доступность** (accessibility, сокращённо **a11y** — между буквами «a» и «y» 11 букв) — это свойство сайта, благодаря которому им могут пользоваться все люди, включая людей с особенностями зрения, слуха, моторики и восприятия.

Кто сталкивается с барьерами на сайтах:
- **незрячие** люди пользуются **экранными дикторами** (screen readers) — программами, которые зачитывают страницу вслух или выводят её на брайлевский дисплей: NVDA и JAWS в Windows, VoiceOver в macOS и iOS, TalkBack в Android;
- **слабовидящие** увеличивают масштаб в 2–4 раза, включают высокую контрастность, им трудно читать бледный мелкий текст;
- люди с **нарушениями цветовосприятия** могут не отличать красный от зелёного;
- люди с **нарушениями моторики** не могут пользоваться мышью и управляют компьютером только с клавиатуры, джойстика или голосом;
- **глухие и слабослышащие** не услышат звук в видео без субтитров;
- люди с **когнитивными особенностями** путаются в сложных формулировках и перегруженных страницах.

К ним добавляются **временные** и **ситуативные** ограничения: сломанная рука, яркое солнце на экране телефона, шумный вагон метро, медленный интернет. Доступный сайт удобнее для всех — субтитрами пользуются и те, кто смотрит видео без звука, а клавиатурной навигацией — опытные пользователи.

## Почему это важно
- **Это люди.** Миллионы пользователей с инвалидностью — такие же клиенты, читатели и сотрудники.
- **Закон.** Во многих странах государственные и крупные коммерческие сайты обязаны быть доступными.
- **Качество.** Доступная разметка почти всегда лучше и для поисковиков, и для поддержки кода.

Международный стандарт — **WCAG** (Web Content Accessibility Guidelines). Он строится на четырёх принципах, которые легко запомнить по слову **POUR**:
- **Perceivable — воспринимаемость**: информацию можно получить разными способами (текстовая альтернатива для картинки, субтитры для видео);
- **Operable — управляемость**: всем можно управлять, в том числе с клавиатуры;
- **Understandable — понятность**: текст и поведение предсказуемы, ошибки объясняются;
- **Robust — надёжность**: разметка корректна и понятна браузерам и вспомогательным программам.

## Главное правило: правильный HTML
Большая часть доступности получается **бесплатно**, если писать правильный семантический HTML, который вы уже изучили:
- \`<button>\` сам получает фокус с клавиатуры, нажимается Enter и пробелом и объявляется диктором как «кнопка»;
- \`<a href>\` объявляется как «ссылка» и открывается по Enter;
- \`<h1>\`–\`<h6>\` позволяют пролистывать страницу по заголовкам;
- \`<nav>\`, \`<main>\`, \`<header>\`, \`<footer>\` становятся ориентирами;
- \`<label>\` озвучивает назначение поля, \`<fieldset>\`/\`<legend>\` — вопрос для группы;
- \`<table>\` с \`<th>\` и \`<caption>\` позволяет понять, к какому столбцу относится ячейка.

Каждый раз, когда вместо подходящего элемента используется \`div\`, эту работу приходится переделывать вручную — и обычно хуже.

## Язык страницы
\`\`\`html
<html lang="ru">
\`\`\`
По атрибуту \`lang\` экранный диктор выбирает голос и правила произношения. Без него русский текст может быть прочитан английским голосом — получится набор непонятных звуков. Фрагмент на другом языке можно отметить отдельно: \`<span lang="en">Hello</span>\`.

## Текстовые альтернативы: alt
Атрибут \`alt\` вы знаете из урока про изображения. Для доступности важно не просто его наличие, а **правильное содержание**:
- **информативная картинка** — alt передаёт её смысл: \`alt="График: продажи выросли на 20% в марте"\`;
- **картинка-ссылка или кнопка** — alt описывает действие, а не изображение: для логотипа-ссылки на главную \`alt="Пиццерия «Тесто» — на главную"\`;
- **декоративная картинка** (узор, разделитель, фон) — **пустой** alt: \`alt=""\`. Тогда диктор её пропустит;
- **картинка с текстом** — в alt тот же текст.
\`\`\`html
<img src="chart.png" alt="Продажи по месяцам: рост с 100 до 180 заказов">
<a href="/"><img src="logo.svg" alt="Пиццерия «Тесто» — на главную"></a>
<img src="divider.png" alt="">
\`\`\`
Не начинайте alt со слов «картинка» или «изображение» — диктор и так сообщает, что это изображение. Если атрибута \`alt\` нет совсем, многие дикторы прочитают имя файла: «ай-эм-джи-ноль-сорок-семь-точка-джей-пи-джи».

Для видео нужны **субтитры** (\`<track kind="subtitles">\`), для подкастов — текстовая расшифровка.

## Клавиатура и фокус
Многие люди не пользуются мышью. Проверьте любую страницу: нажимайте Tab и Shift+Tab, Enter, пробел, стрелки. Всё, что можно сделать мышью, должно быть доступно и с клавиатуры.

### Фокусируемые элементы
Получать фокус клавишей Tab умеют только **интерактивные** элементы: ссылки с \`href\`, кнопки, поля форм, \`select\`, \`textarea\`, \`summary\`. Порядок обхода совпадает с порядком в коде, поэтому порядок элементов в HTML должен быть логичным.

### Кнопка из div — главная ошибка
\`\`\`html
<!-- плохо -->
<div class="btn" onclick="send()">Отправить</div>

<!-- хорошо -->
<button type="button" onclick="send()">Отправить</button>
\`\`\`
\`div\` не получает фокус, не нажимается с клавиатуры и для диктора — просто текст «Отправить». Чтобы «починить» его, придётся добавить роль, \`tabindex\` и обработку клавиш — и всё равно выйдет хуже настоящей кнопки.

### Кнопка или ссылка?
- **Ссылка** \`<a href>\` — ведёт **куда-то**: на другую страницу, к разделу, к файлу.
- **Кнопка** \`<button>\` — делает **что-то**: отправляет форму, открывает меню, добавляет в корзину.

Не делайте ссылки без \`href\` (\`<a onclick>\`) и кнопки, которые на самом деле переходы.

### tabindex
- \`tabindex="0"\` — добавляет элемент в обычный порядок обхода (нужно редко, для самодельных компонентов);
- \`tabindex="-1"\` — элемент можно сфокусировать программно, но Tab его пропускает;
- положительные значения (\`tabindex="5"\`) **никогда не используйте**: они ломают естественный порядок обхода, и фокус начинает прыгать по странице.

### Видимый фокус
Браузер рисует рамку вокруг элемента в фокусе. Не убирайте её стилями без замены — иначе пользователь клавиатуры не видит, где находится. О стилях поговорим в следующем уроке.

### Ссылка «Перейти к содержимому»
Пользователю клавиатуры на каждой странице приходится проходить через шапку и меню из десятков ссылок. Решение — **skip-ссылка** первым элементом страницы:
\`\`\`html
<body>
  <a href="#main" class="skip-link">Перейти к основному содержимому</a>
  <header>... длинное меню ...</header>
  <main id="main">...</main>
</body>
\`\`\`
Обычно её прячут стилями и показывают только при получении фокуса.

## Заголовки, ориентиры и ссылки
Пользователи дикторов редко слушают страницу подряд. Чаще они **просматривают** её: список заголовков, список ориентиров, список ссылок. Поэтому:
- заголовки идут по порядку без пропусков уровней, один \`h1\`;
- основные области размечены \`header\`, \`nav\`, \`main\`, \`footer\`;
- текст ссылки понятен **без контекста**: в списке ссылок десять раз «подробнее» бесполезны, а «Подробнее о доставке» — понятно.

## ARIA: когда HTML не хватает
**WAI-ARIA** — набор атрибутов, которые добавляют сведения для вспомогательных программ: роли, названия, состояния. ARIA ничего не меняет ни во внешнем виде, ни в поведении — только в том, что «слышит» диктор.

> Первое правило ARIA: если есть нативный HTML-элемент с нужным смыслом и поведением — используйте его, а не ARIA. Неправильная ARIA хуже, чем никакой.

### role
Атрибут \`role\` задаёт роль элемента: \`role="alert"\`, \`role="dialog"\`, \`role="tablist"\`, \`role="search"\`. Большинство ролей уже есть у HTML-элементов (\`<nav>\` — это \`role="navigation"\`), поэтому дублировать их не нужно.

### aria-label и aria-labelledby — доступное имя
У каждого интерактивного элемента должно быть **доступное имя** — то, что прочитает диктор. Обычно это текст кнопки или подпись поля. Если видимого текста нет (кнопка-иконка), имя задают через \`aria-label\`:
\`\`\`html
<button type="button" aria-label="Закрыть">
  <span aria-hidden="true">×</span>
</button>
\`\`\`
\`aria-labelledby\` берёт имя из текста другого элемента по его \`id\`:
\`\`\`html
<h2 id="cart-title">Корзина</h2>
<section aria-labelledby="cart-title">...</section>
\`\`\`
Если на странице несколько \`nav\`, различайте их: \`<nav aria-label="Основное меню">\` и \`<nav aria-label="Хлебные крошки">\`.

### aria-describedby — дополнительное описание
Связывает элемент с текстом подсказки или ошибки. Диктор прочитает сначала подпись, потом описание.
\`\`\`html
<label for="pass">Пароль</label>
<input type="password" id="pass" name="pass" aria-describedby="pass-hint">
<p id="pass-hint">Не меньше 8 символов, буквы и цифры.</p>
\`\`\`

### aria-hidden
\`aria-hidden="true"\` скрывает элемент от вспомогательных программ, оставляя его видимым на экране. Применяется к декоративным иконкам, повторяющимся символам. Никогда не ставьте его на фокусируемые элементы: фокус попадёт в «невидимую» для диктора точку.

### Состояния: aria-expanded, aria-current, aria-invalid
\`\`\`html
<!-- кнопка, раскрывающая меню -->
<button type="button" aria-expanded="false" aria-controls="menu">Меню</button>
<ul id="menu" hidden>...</ul>

<!-- текущая страница в навигации -->
<a href="/menu" aria-current="page">Меню</a>

<!-- поле с ошибкой -->
<input id="email" type="email" aria-invalid="true" aria-describedby="email-error">
<p id="email-error">Введите адрес в формате name@example.com</p>
\`\`\`
\`aria-expanded\` сообщает, раскрыт ли управляемый блок (его меняет JavaScript при клике), \`aria-controls\` — каким блоком управляет кнопка, \`aria-current="page"\` — что ссылка ведёт на текущую страницу, \`aria-invalid\` — что значение поля ошибочно.

### Живые области: aria-live и role="alert"
Когда содержимое меняется без перезагрузки (товар добавлен в корзину, форма с ошибкой), незрячий пользователь этого не заметит. Область с \`aria-live="polite"\` диктор зачитает, когда она изменится; \`role="alert"\` — срочное сообщение, зачитывается сразу.
\`\`\`html
<p aria-live="polite" id="status"></p>
<div role="alert">Не удалось отправить форму: проверьте телефон</div>
\`\`\`

## Доступные формы
Повторим и дополним правила из урока про формы:
- у каждого поля есть \`label\`; \`placeholder\` не заменяет подпись;
- группы радиокнопок и флажков — в \`fieldset\` с \`legend\`;
- обязательность отмечена атрибутом \`required\`, а не только красной звёздочкой;
- сообщение об ошибке — текстом рядом с полем, связано через \`aria-describedby\`, поле помечено \`aria-invalid="true"\`;
- ошибку нельзя показывать **только цветом** (красная рамка): добавьте текст.

## Доступные таблицы
Из урока про таблицы: \`caption\` даёт таблице название, \`th\` с \`scope="col"\` и \`scope="row"\` связывают ячейки с заголовками. Диктор, находясь в ячейке, прочитает: «Март, Выручка, 180 000». Не используйте таблицы для вёрстки макета.

## Цвет и контраст
- Текст должен заметно отличаться от фона. WCAG требует контраст не меньше **4.5:1** для обычного текста и **3:1** для крупного. Светло-серый текст на белом фоне — частое нарушение.
- **Не передавайте информацию только цветом.** «Обязательные поля выделены красным» не поможет человеку, который не различает красный. Добавьте звёздочку и текст, подчёркивание у ссылок, иконку у ошибки.
- Не запрещайте масштабирование в viewport (\`user-scalable=no\`, \`maximum-scale=1\`): слабовидящим нужно увеличивать страницу.

## Движение и время
- Автоматически запускающиеся видео со звуком и карусели мешают дикторам и отвлекают: дайте возможность остановить.
- Мигание чаще трёх раз в секунду может вызвать приступ у людей с эпилепсией.
- Не ограничивайте время на заполнение формы без возможности продлить.

## Как проверять доступность
- **Клавиатура.** Отложите мышь и пройдите страницу клавишей Tab: всё ли достижимо, виден ли фокус, логичен ли порядок.
- **Экранный диктор.** Включите NVDA (бесплатно для Windows) или VoiceOver (Cmd+F5 на Mac) и послушайте страницу.
- **Автоматические проверки.** Lighthouse в инструментах разработчика Chrome, расширение axe DevTools, валидатор HTML. Они находят около трети проблем — остальное только вручную.
- **Масштаб.** Увеличьте страницу до 200%: ничего не должно обрезаться и перекрываться.

## Типичные ошибки
- Нет \`lang\` у \`html\`.
- Картинки без \`alt\` или с бессмысленным alt («image1», «фото»).
- Кнопки и ссылки из \`div\` и \`span\`.
- Кнопки-иконки без доступного имени.
- Поля без \`label\`, только с \`placeholder\`.
- Заголовки выбраны по размеру шрифта, уровни пропущены.
- Положительный \`tabindex\`.
- Ссылки «здесь», «подробнее», «читать далее» без пояснения.
- Информация, передаваемая только цветом.
- Лишняя ARIA: \`role="button"\` на \`<button>\`, \`aria-label\`, противоречащий видимому тексту.

## Практические советы
- Начинайте с семантического HTML — это 80% доступности.
- Используйте ARIA только тогда, когда нативного элемента нет, и проверяйте результат диктором.
- Пишите alt, представляя, что описываете картинку другу по телефону: что на ней важно в этом контексте?
- Добавьте проверку клавиатурой в привычку: одна минута на каждую новую страницу.
`,
    tasks: [
      {
        q: `Добавьте на страницу две картинки. Первая — информативная: график chart.png с осмысленным alt (не короче 10 символов). Вторая — декоративный разделитель divider.png с пустым alt (alt=""), чтобы экранный диктор его пропускал.`,
        lang: "html",
        starter: ``,
        solution: `<img src="chart.png" alt="График продаж: рост со 100 до 180 заказов за март">
<img src="divider.png" alt="">`,
        method: `Информативной картинке нужен alt, передающий смысл, — то, что зрячий человек из неё понимает. Декоративной — пустой alt: атрибут есть, но значение пустое, и диктор её пропускает. Отсутствие alt вообще — ошибка: диктор прочитает имя файла.`,
        tests: [
          { check: `(doc.querySelector('img[src="chart.png"]')?.getAttribute('alt') || '').trim().length >= 10`, label: `У chart.png alt не короче 10 символов` },
          { check: `doc.querySelector('img[src="divider.png"]')?.getAttribute('alt') === ''`, label: `У divider.png пустой alt=""` },
          { check: `!/картинк|изображени/i.test(doc.querySelector('img[src="chart.png"]')?.getAttribute('alt') || 'картинка')`, label: `alt не начинается со слов «картинка»/«изображение»` }
        ]
      },
      {
        q: `Исправьте «кнопку» из div: замените её на настоящий элемент <button type="button"> с тем же текстом «Добавить в корзину» и тем же обработчиком onclick. В коде не должно остаться элементов div.`,
        lang: "html",
        starter: `<div class="btn" onclick="addToCart()">Добавить в корзину</div>`,
        solution: `<button type="button" class="btn" onclick="addToCart()">Добавить в корзину</button>`,
        method: `button получает фокус клавишей Tab, нажимается Enter и пробелом и объявляется диктором как «кнопка» — всё это бесплатно. div ничего этого не умеет. type="button" нужен, чтобы внутри формы кнопка не отправляла её.`,
        tests: [
          { check: `doc.querySelectorAll('div').length === 0`, label: `Не осталось div` },
          { check: `doc.querySelector('button')?.getAttribute('type') === 'button' && doc.querySelector('button').textContent.trim() === 'Добавить в корзину'`, label: `button type="button" с текстом «Добавить в корзину»` },
          { check: `(doc.querySelector('button')?.getAttribute('onclick') || '').includes('addToCart')`, label: `Обработчик onclick сохранён` }
        ]
      },
      {
        q: `Сделайте кнопку закрытия окна, у которой видна только иконка «×». Используйте <button type="button"> с aria-label="Закрыть". Сам символ × оберните в <span aria-hidden="true">, чтобы диктор не читал «знак умножения».`,
        lang: "html",
        starter: ``,
        solution: `<button type="button" aria-label="Закрыть">
  <span aria-hidden="true">×</span>
</button>`,
        method: `У кнопки без видимого текста нет доступного имени — диктор скажет просто «кнопка». aria-label задаёт имя «Закрыть». Декоративный символ скрывается от вспомогательных программ через aria-hidden="true", но остаётся видимым на экране.`,
        tests: [
          { check: `doc.querySelector('button')?.getAttribute('aria-label') === 'Закрыть' && doc.querySelector('button').getAttribute('type') === 'button'`, label: `button type="button" с aria-label="Закрыть"` },
          { check: `doc.querySelector('button span[aria-hidden="true"]')?.textContent.trim() === '×'`, label: `Внутри span aria-hidden="true" с символом ×` },
          { check: `doc.querySelectorAll('button [aria-hidden="true"]').length > 0 && [...doc.querySelector('button').childNodes].every(n => n.nodeType !== 3 || n.textContent.trim() === '')`, label: `Вне span у кнопки нет видимого текста` }
        ]
      },
      {
        q: `Добавьте ссылку для пропуска меню. Первым элементом в <body> должна стоять ссылка <a href="#main"> с текстом «Перейти к основному содержимому». Затем идёт <header> с меню <nav> (минимум 2 ссылки), а основное содержимое — элемент <main id="main">.`,
        lang: "html",
        starter: ``,
        solution: `<a href="#main" class="skip-link">Перейти к основному содержимому</a>
<header>
  <nav>
    <a href="/">Главная</a>
    <a href="/menu">Меню</a>
    <a href="/contacts">Контакты</a>
  </nav>
</header>
<main id="main">
  <h1>Добро пожаловать</h1>
</main>`,
        method: `Skip-ссылка — первое, куда попадает фокус по клавише Tab. Она ведёт к якорю #main, то есть к элементу с id="main", и позволяет не проходить через всё меню на каждой странице.`,
        tests: [
          { check: `doc.body.firstElementChild?.matches('a[href="#main"]') === true && doc.body.firstElementChild.textContent.trim() === 'Перейти к основному содержимому'`, label: `Первый элемент body — ссылка на #main с нужным текстом` },
          { check: `doc.querySelectorAll('header nav a[href]').length >= 2`, label: `В header есть nav минимум с двумя ссылками` },
          { check: `doc.querySelector('main')?.id === 'main' && doc.querySelectorAll('#main').length === 1`, label: `Элемент main имеет id="main"` }
        ]
      },
      {
        q: `Добавьте полю пароля подсказку о требованиях. Поле: <input type="password" id="pass" name="pass"> с подписью <label>. Под ним абзац <p id="pass-hint"> с текстом требований, и поле связано с подсказкой атрибутом aria-describedby.`,
        lang: "html",
        starter: ``,
        solution: `<form>
  <label for="pass">Пароль</label>
  <input type="password" id="pass" name="pass" aria-describedby="pass-hint" required minlength="8">
  <p id="pass-hint">Не меньше 8 символов, буквы и цифры.</p>
</form>`,
        method: `aria-describedby содержит id элемента с описанием. Диктор, попав в поле, прочитает сначала подпись («Пароль, поле ввода»), потом описание. Подсказка видна и зрячим — это обычный абзац.`,
        tests: [
          { check: `doc.querySelector('input#pass[type="password"][name="pass"]')?.labels.length > 0`, label: `Поле пароля #pass с подписью` },
          { check: `doc.querySelector('input#pass')?.getAttribute('aria-describedby') === 'pass-hint'`, label: `У поля aria-describedby="pass-hint"` },
          { check: `doc.querySelector('p#pass-hint')?.textContent.trim().length > 0`, label: `Есть абзац #pass-hint с текстом` }
        ]
      },
      {
        q: `Сделайте основное меню с указанием текущей страницы: <nav aria-label="Основное меню"> со списком минимум из трёх ссылок. Ссылка на текущую страницу (/menu) отмечена aria-current="page", и такая ссылка ровно одна.`,
        lang: "html",
        starter: ``,
        solution: `<nav aria-label="Основное меню">
  <ul>
    <li><a href="/">Главная</a></li>
    <li><a href="/menu" aria-current="page">Меню</a></li>
    <li><a href="/contacts">Контакты</a></li>
  </ul>
</nav>`,
        method: `aria-label даёт навигации имя — полезно, когда на странице несколько nav. aria-current="page" сообщает диктору «текущая страница»: зрячий видит это по выделению цветом, а незрячему нужна эта пометка.`,
        tests: [
          { check: `doc.querySelector('nav')?.getAttribute('aria-label') === 'Основное меню'`, label: `nav с aria-label="Основное меню"` },
          { check: `doc.querySelectorAll('nav ul > li > a[href]').length >= 3`, label: `В меню список минимум из трёх ссылок` },
          { check: `doc.querySelectorAll('[aria-current="page"]').length === 1 && doc.querySelector('[aria-current="page"]').getAttribute('href') === '/menu'`, label: `Одна ссылка с aria-current="page", и она ведёт на /menu` }
        ]
      },
      {
        q: `Сделайте доступную таблицу расписания: <caption> «Расписание занятий», в <thead> строка заголовков столбцов <th scope="col"> (минимум 2), в <tbody> минимум две строки, каждая начинается с заголовка строки <th scope="row">, за которым следуют ячейки <td>.`,
        lang: "html",
        starter: ``,
        solution: `<table>
  <caption>Расписание занятий</caption>
  <thead>
    <tr>
      <th scope="col">День</th>
      <th scope="col">Время</th>
      <th scope="col">Занятие</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th scope="row">Понедельник</th>
      <td>18:00</td>
      <td>HTML</td>
    </tr>
    <tr>
      <th scope="row">Среда</th>
      <td>19:00</td>
      <td>CSS</td>
    </tr>
  </tbody>
</table>`,
        method: `caption называет таблицу, scope связывает заголовки с ячейками: col — для столбца, row — для строки. Находясь в ячейке, диктор прочитает «Среда, Время, 19:00» — по заголовкам строки и столбца.`,
        tests: [
          { check: `doc.querySelector('table > caption')?.textContent.trim() === 'Расписание занятий'`, label: `caption «Расписание занятий»` },
          { check: `doc.querySelectorAll('thead th[scope="col"]').length >= 2 && doc.querySelectorAll('thead th').length === doc.querySelectorAll('thead th[scope="col"]').length`, label: `В thead минимум два th scope="col"` },
          { check: `doc.querySelectorAll('tbody tr').length >= 2 && [...doc.querySelectorAll('tbody tr')].every(r => r.firstElementChild?.matches('th[scope="row"]') && r.querySelector('td'))`, label: `Каждая строка tbody начинается с th scope="row" и содержит td` }
        ]
      },
      {
        q: `Покажите ошибку в поле email доступно. Поле <input type="email" id="email" name="email"> с подписью, помечено aria-invalid="true" и связано через aria-describedby с элементом сообщения об ошибке. Сообщение — <p id="email-error" role="alert"> с непустым текстом.`,
        lang: "html",
        starter: ``,
        solution: `<form>
  <label for="email">Email</label>
  <input type="email" id="email" name="email" value="anna.example.com" aria-invalid="true" aria-describedby="email-error">
  <p id="email-error" role="alert">Введите адрес в формате name@example.com</p>
</form>`,
        method: `Ошибка должна быть видна не только цветом: текст сообщения объясняет, что исправить. aria-invalid="true" сообщает диктору, что значение ошибочно, aria-describedby связывает поле с текстом ошибки, а role="alert" заставляет диктор зачитать сообщение сразу при появлении.`,
        tests: [
          { check: `doc.querySelector('input#email[type="email"]')?.labels.length > 0 && doc.querySelector('input#email').getAttribute('aria-invalid') === 'true'`, label: `Поле email с подписью и aria-invalid="true"` },
          { check: `(() => { const id = doc.querySelector('input#email')?.getAttribute('aria-describedby'); return !!id && doc.getElementById(id)?.getAttribute('role') === 'alert'; })()`, label: `aria-describedby указывает на элемент с role="alert"` },
          { check: `doc.querySelector('p#email-error[role="alert"]')?.textContent.trim().length > 0`, label: `Сообщение #email-error с непустым текстом` }
        ]
      },
      {
        q: `Сделайте кнопку, раскрывающую меню: <button type="button"> с текстом «Меню», атрибутами aria-expanded="false" и aria-controls="site-menu". Само меню — список <ul id="site-menu"> минимум из двух пунктов со ссылками, изначально скрытый атрибутом hidden.`,
        lang: "html",
        starter: ``,
        solution: `<button type="button" aria-expanded="false" aria-controls="site-menu">Меню</button>
<ul id="site-menu" hidden>
  <li><a href="/">Главная</a></li>
  <li><a href="/about">О нас</a></li>
</ul>`,
        method: `aria-expanded сообщает состояние: меню закрыто (false) или открыто (true) — при клике его переключает JavaScript вместе с атрибутом hidden. aria-controls указывает id блока, которым управляет кнопка. Атрибут hidden прячет элемент и от экрана, и от диктора.`,
        tests: [
          { check: `(() => { const b = doc.querySelector('button[type="button"]'); return !!b && b.textContent.trim() === 'Меню' && b.getAttribute('aria-expanded') === 'false'; })()`, label: `Кнопка «Меню» с aria-expanded="false"` },
          { check: `(() => { const id = doc.querySelector('button')?.getAttribute('aria-controls'); return id === 'site-menu' && doc.getElementById(id)?.tagName === 'UL'; })()`, label: `aria-controls указывает на ul#site-menu` },
          { check: `doc.querySelector('ul#site-menu')?.hasAttribute('hidden') === true && doc.querySelectorAll('#site-menu > li a[href]').length >= 2`, label: `Меню скрыто атрибутом hidden и содержит минимум две ссылки` }
        ]
      },
      {
        q: `Проведите аудит доступности и исправьте страницу. Нужно: задать <html lang="ru">; дать всем картинкам атрибут alt; связать каждое поле ввода с подписью <label>; убрать положительные значения tabindex; исправить заголовки так, чтобы первым шёл h1 и уровни не перескакивали (после h1 — h2, а не h4).`,
        lang: "html",
        starter: `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Подписка</title>
</head>
<body>
  <h1>Новости пиццерии</h1>
  <img src="pizza.jpg">
  <h4>Подписка на рассылку</h4>
  <form>
    <input type="email" name="email" placeholder="Ваш email" tabindex="3">
    <button type="submit" tabindex="1">Подписаться</button>
  </form>
</body>
</html>`,
        solution: `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <title>Подписка</title>
</head>
<body>
  <h1>Новости пиццерии</h1>
  <img src="pizza.jpg" alt="Пицца маргарита только что из печи">
  <h2>Подписка на рассылку</h2>
  <form>
    <label for="email">Ваш email</label>
    <input type="email" id="email" name="email" placeholder="anna@example.com">
    <button type="submit">Подписаться</button>
  </form>
</body>
</html>`,
        method: `Идите по списку проблем: lang для правильного голоса диктора, alt для картинки, label вместо одного placeholder, порядок фокуса — по коду, без tabindex больше нуля, уровень заголовка — по смыслу (раздел после h1 — это h2). Проверка заголовков строит список уровней и проверяет, что каждый следующий не больше предыдущего плюс один.`,
        tests: [
          { check: `doc.documentElement.getAttribute('lang') === 'ru' && [...doc.querySelectorAll('img')].every(i => i.hasAttribute('alt'))`, label: `lang="ru" и у всех картинок есть alt` },
          { check: `(() => { const f = [...doc.querySelectorAll('input:not([type="hidden"]):not([type="submit"]), select, textarea')]; return f.length > 0 && f.every(el => el.labels.length > 0); })() && [...doc.querySelectorAll('[tabindex]')].every(e => Number(e.getAttribute('tabindex')) <= 0)`, label: `У всех полей есть label, нет положительного tabindex` },
          { check: `(() => { const l = [...doc.querySelectorAll('h1, h2, h3, h4, h5, h6')].map(h => +h.tagName[1]); return l[0] === 1 && l.every((v, i) => i === 0 || v <= l[i - 1] + 1); })()`, label: `Заголовки начинаются с h1 и не перескакивают уровни` }
        ]
      }
    ],
    quiz: [
      { q: `Что означает сокращение a11y?`, o: [`Название браузера`, `Accessibility — доступность (11 букв между a и y)`, `Версия HTML`, `Стандарт оформления кода`], a: 1, e: `Между первой буквой a и последней y в слове accessibility 11 букв.` },
      { q: `Какой alt правильный для декоративного узора-разделителя?`, o: [`alt=""`, `alt="узор"`, `alt="картинка"`, `Атрибут alt не нужен совсем`], a: 0, e: `Пустой alt говорит диктору пропустить изображение. Без alt диктор может прочитать имя файла.` },
      { q: `Почему не стоит делать кнопку из <div onclick>?`, o: [`div не поддерживает onclick`, `div медленнее`, `div не получает фокус с клавиатуры и не объявляется как кнопка`, `div нельзя стилизовать`], a: 2, e: `Настоящая button сама фокусируется, нажимается Enter/пробелом и объявляется как «кнопка».` },
      { q: `Каким должен быть tabindex у элементов в обычной вёрстке?`, o: [`Положительным, по порядку 1, 2, 3...`, `Всегда 100`, `Обязательно у каждого элемента`, `Не указанным; при необходимости 0 или -1, но не положительным`], a: 3, e: `Положительный tabindex ломает естественный порядок обхода; порядок должен задаваться порядком кода.` },
      { q: `Как дать имя кнопке, у которой есть только иконка?`, o: [`aria-label="Закрыть"`, `title у иконки`, `class="close"`, `Имя не нужно`], a: 0, e: `aria-label задаёт доступное имя, которое прочитает диктор.` },
      { q: `Каково первое правило ARIA?`, o: [`Добавлять role каждому элементу`, `Если есть подходящий нативный HTML-элемент, использовать его, а не ARIA`, `ARIA заменяет семантический HTML`, `aria-label обязателен для всех ссылок`], a: 1, e: `Нативные элементы уже имеют нужную роль и поведение; неправильная ARIA вредит.` },
      { q: `Что делает aria-hidden="true"?`, o: [`Скрывает элемент с экрана`, `Делает элемент некликабельным`, `Скрывает элемент от вспомогательных программ, но оставляет видимым`, `Удаляет элемент из DOM`], a: 2, e: `Подходит для декоративных иконок; не ставьте его на фокусируемые элементы.` },
      { q: `Для чего нужна ссылка «Перейти к основному содержимому» в начале страницы?`, o: [`Для поисковиков`, `Для красоты`, `Чтобы открыть страницу быстрее`, `Чтобы пользователи клавиатуры не проходили каждый раз через всё меню`], a: 3, e: `Skip-ссылка ведёт фокус сразу к main.` },
      { q: `Почему ошибку в форме нельзя показывать только красной рамкой?`, o: [`Красный цвет запрещён`, `Часть людей не различает цвета, а диктор цвет не озвучивает`, `Рамку не видно на телефоне`, `Браузеры не поддерживают красные рамки`], a: 1, e: `Информация не должна передаваться только цветом: нужен текст ошибки, связанный с полем.` },
      { q: `Зачем атрибут lang у <html> с точки зрения доступности?`, o: [`Экранный диктор выбирает по нему голос и произношение`, `Он переводит страницу`, `Он задаёт кодировку`, `Он нужен только поисковикам`], a: 0, e: `Без lang русский текст может быть прочитан английским голосом.` }
    ]
  }
]);
