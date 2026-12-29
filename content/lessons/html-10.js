addLessons("html", [
 {
  "id": "html-11-1",
  "body": "## Зачем верстальщику безопасность\nКажется, что взломы — дело программистов и серверов. Но многие атаки начинаются именно с разметки: лишний тег в комментарии, ссылка на поддельный сайт, чужой скрипт на странице. Этот урок учит **защищать** свои страницы и посетителей.\n\n## Чужой текст на вашей странице: XSS\nПредставьте страницу с отзывами. Посетитель пишет текст, сайт показывает его всем. Что, если вместо отзыва он пришлёт разметку?\n```html\n<!-- Человек ввёл в поле: <h1>ПРИВЕТ</h1> -->\n<p>Отзыв: <h1>ПРИВЕТ</h1></p>\n```\nБраузер не знает, где ваш код, а где чужой: для него всё это одна страница. Огромный заголовок — ещё безобидно. Но вместо него мог быть `<script>`, и тогда чужая программа запустилась бы у **каждого** посетителя: прочитала бы данные на странице или подменила форму входа.\n\nТакая уязвимость называется **XSS** (Cross-Site Scripting, «межсайтовый скриптинг»). Это одна из самых частых проблем сайтов.\n\nСкрипт прячется не только в `<script>`. Его могут запустить:\n- атрибуты-обработчики, имена которых начинаются на `on`: `onclick`, `onerror`, `onload`;\n- ссылки, начинающиеся с `javascript:`;\n- SVG, полученный от пользователя: в нём тоже бывают скрипты.\n\nПоэтому «просто вырезать слово script» не помогает.\n\n## Главная защита: экранирование\nЧужой текст всегда показывают **как текст**. Для этого служебные символы заменяют мнемониками:\n- `&` — `&amp;` (заменяют первым!);\n- `<` — `&lt;`;\n- `>` — `&gt;`;\n- `\"` — `&quot;`;\n- `'` — `&#39;`.\n```html\n<p>Отзыв: &lt;h1&gt;ПРИВЕТ&lt;/h1&gt;</p>\n<!-- На экране: Отзыв: <h1>ПРИВЕТ</h1> — просто текст -->\n```\nПочему `&` первым? Если сначала превратить `<` в `&lt;`, а потом заменить `&`, получится `&amp;lt;`, и на экране появится мусор.\n\nРуками это делают только в примерах. На настоящем сайте экранирует шаблонизатор на сервере: Django, Jinja, React делают это сами. Ваша задача — не отключать защиту и понимать, зачем она.\n\n### Значения атрибутов\nЧужой текст в атрибуте обязательно берут в **кавычки**, а кавычки внутри него экранируют:\n```html\n<input type=\"text\" name=\"q\" value=\"чай &quot;Весна&quot;\">\n```\nБез кавычек пробел закончил бы значение, и следующее слово стало бы новым атрибутом.\n\n### Куда чужой текст не вставляют никогда\n- внутрь `<script>` и `<style>`;\n- в имена тегов и атрибутов;\n- в атрибуты, начинающиеся на `on`;\n- в `href` и `src` без проверки схемы.\n\n## Опасные ссылки\nЕсли посетитель может указать адрес своего сайта, он может вписать и `javascript:…`. По щелчку такая «ссылка» выполнит код. Экранирование тут не поможет: в адресе нет опасных символов. Поэтому разрешают только известные схемы: `https:`, `http:`, `mailto:`, `tel:`.\n\nЕщё одна хитрость — текст, который не совпадает с адресом:\n```html\n<a href=\"https://bank-login.example\">https://bank.example</a>\n```\nЧеловек видит один сайт, а попадает на другой. Так работает **фишинг**. На своих страницах пишите честный текст ссылки, а в чужих письмах смотрите на настоящий адрес, наведя мышь.\n\n## Ссылки в новую вкладку\nКогда-то страница, открытая через `target=\"_blank\"`, получала доступ к вашей вкладке и могла подменить её адрес. Сейчас браузеры защищают от этого сами, но привычка полезна:\n```html\n<a href=\"https://other.example\" target=\"_blank\" rel=\"noopener noreferrer\">Другой сайт</a>\n```\n- `noopener` — новая вкладка не управляет вашей;\n- `noreferrer` — чужой сайт не узнает, откуда пришёл посетитель. Важно, если в адресе страницы есть личные данные. Хотя лучше их там не держать.\n\nСсылкам, которые оставили пользователи, добавляют `rel=\"ugc nofollow\"`: так спамеру нет выгоды.\n\n## Чужие скрипты и integrity\nПодключая скрипт с чужого сервера, вы доверяете ему **всю** страницу: он видит всё, что вводит посетитель. Если сервер взломают, пострадают и ваши посетители.\n\nАтрибут `integrity` хранит отпечаток файла. Если файл изменился хоть на один символ, браузер откажется его выполнять:\n```html\n<script src=\"https://cdn.example.com/lib-2.1.0.js\"\n        integrity=\"sha384-oqVuAfXRKap7fdgcCY5uykM6R9GqQ8K6uxy9rx7HNQlGYl1kPzQho1wx4JwY8wCd\"\n        crossorigin=\"anonymous\" defer></script>\n```\n- отпечаток обычно дают на странице библиотеки;\n- `crossorigin=\"anonymous\"` обязателен для файлов с чужого сервера;\n- для стилей `<link>` работает так же;\n- версия в адресе должна быть точной: «последняя версия» меняется, и отпечаток перестанет совпадать.\n\nА ещё лучше хранить такие файлы у себя.\n\n## Content Security Policy\n**CSP** — список правил «что этой странице можно». Даже если чужой скрипт просочится, браузер не станет его выполнять. Правила обычно присылает сервер, но их можно задать и в `<head>`:\n```html\n<meta http-equiv=\"Content-Security-Policy\"\n      content=\"default-src 'self'; img-src 'self' https://images.example\">\n```\n- `default-src 'self'` — всё загружать только с моего сайта;\n- `img-src` — отдельное правило для картинок;\n- `script-src`, `style-src`, `frame-src` — для скриптов, стилей и рамок;\n- `'none'` — запретить полностью.\n\nСлова `'self'` и `'none'` пишут в одинарных кавычках, правила разделяют точкой с запятой. Такая политика запрещает и скрипты, написанные прямо в HTML, поэтому их выносят в файлы. CSP — **второй** рубеж: экранирование она не заменяет.\n\n## Рамки\n- Чужому содержимому — `sandbox` с минимумом разрешений.\n- Ограничивайте `allow`: виджету погоды камера не нужна.\n- Свои страницы с формами защищают от чужих рамок на сервере (`frame-ancestors`). Через `<meta>` это правило не действует.\n\n## Формы\n- Сайт работает только по `https://`, и `action` формы тоже.\n- Пароли и личные данные — методом `post`.\n- `autocomplete=\"current-password\"` помогает менеджеру паролей, а он не введёт пароль на поддельном сайте.\n- Скрытые поля и проверку в браузере легко обойти, сервер проверяет всё заново.\n- Форме, которая что-то меняет, сервер добавляет одноразовый секретный код в скрытом поле — **CSRF-токен**. Без него чужой сайт мог бы отправить форму от имени вашего посетителя.\n\n## Не выдавайте лишнего\n- Пароли, ключи и внутренние адреса — не в комментариях и не в `data-*`.\n- `hidden` и `display: none` ничего не защищают: всё видно в коде.\n- Перед публикацией просмотрите исходник глазами чужого человека.\n\n## Типичные ошибки\n- «Наши посетители так не сделают».\n- Экранирование только в одном месте из десяти.\n- Старая библиотека с известной уязвимостью.\n- `sandbox` со всеми разрешениями.\n- Копирование кода с форума без понимания, что он делает.",
  "tasks": [
   {
    "q": "Покажите отзыв посетителя безопасно: он прислал не текст, а разметку.\n\nЧто должно быть на странице:\n- абзац <p>, в котором виден текст: <h1>ПРИВЕТ</h1>\n- настоящего элемента <h1> на странице нет.",
    "lang": "html",
    "starter": "<div><h1>ПРИВЕТ</h1></div>",
    "solution": "<p>&lt;h1&gt;ПРИВЕТ&lt;/h1&gt;</p>",
    "method": "Угловые скобки заменены мнемониками, и браузер показывает разметку как обычный текст. Так обрабатывают всё, что пришло от пользователя.",
    "tests": [
     {
      "check": "doc.querySelector('p')?.textContent.trim() === '<h1>ПРИВЕТ</h1>'",
      "label": "Есть абзац с текстом разметки"
     },
     {
      "check": "doc.querySelector('p') !== null && doc.querySelector('h1') === null",
      "label": "Настоящего h1 нет"
     },
     {
      "check": "doc.querySelector('p')?.children.length === 0",
      "label": "Внутри абзаца нет вложенных элементов"
     }
    ]
   },
   {
    "q": "Посетитель искал: чай \"Весна\" & мёд. Верните этот текст в поле поиска, ничего не сломав.\n\nЧто должно быть на странице:\n- поле типа search с именем q и связанной подписью;\n- значение поля — ровно: чай \"Весна\" & мёд (с прямыми кавычками и знаком &).",
    "lang": "html",
    "starter": "",
    "solution": "<label for=\"q\">Поиск</label>\n<input type=\"search\" id=\"q\" name=\"q\" value=\"чай &quot;Весна&quot; &amp; мёд\">",
    "method": "Без замены первая же кавычка закончила бы значение атрибута, а остаток текста стал бы новыми атрибутами.",
    "tests": [
     {
      "check": "doc.querySelector('input[type=\"search\"][name=\"q\"]')?.labels[0]?.textContent.trim().length > 0",
      "label": "Поле поиска с подписью"
     },
     {
      "check": "doc.querySelector('[name=\"q\"]')?.value === 'чай \"Весна\" & мёд'",
      "label": "Значение не потеряло ни символа"
     },
     {
      "check": "[...(doc.querySelector('[name=\"q\"]')?.attributes || [])].length > 0 && [...doc.querySelector('[name=\"q\"]').attributes].every(a => ['type', 'id', 'name', 'value', 'placeholder', 'autocomplete'].includes(a.name))",
      "label": "Лишних атрибутов не появилось"
     }
    ]
   },
   {
    "q": "Сделайте безопасной ссылку, которую оставил пользователь в комментарии.\n\nЧто должно быть на странице:\n- ссылка с текстом «Мой блог» на https://blog.example/;\n- открывается в новой вкладке;\n- в rel четыре значения: noopener, noreferrer, ugc, nofollow.",
    "lang": "html",
    "starter": "",
    "solution": "<p><a href=\"https://blog.example/\" target=\"_blank\" rel=\"noopener noreferrer ugc nofollow\">Мой блог</a></p>",
    "method": "noopener и noreferrer защищают посетителя и страницу, ugc и nofollow сообщают поисковику, что вы за ссылку не ручаетесь. Порядок значений не важен.",
    "tests": [
     {
      "check": "doc.querySelector('a')?.getAttribute('href') === 'https://blog.example/' && doc.querySelector('a').textContent.trim() === 'Мой блог'",
      "label": "Адрес и текст ссылки"
     },
     {
      "check": "doc.querySelector('a')?.target === '_blank'",
      "label": "Новая вкладка"
     },
     {
      "check": "['noopener', 'noreferrer', 'ugc', 'nofollow'].every(v => doc.querySelector('a')?.relList.contains(v))",
      "label": "Все четыре значения rel"
     }
    ]
   },
   {
    "q": "Уберите из разметки всё, что может запустить чужой код.\n\nЧто должно быть на странице:\n- ссылка «Профиль» ведёт на profile.html (вместо javascript:);\n- картинка avatar.png с alt «Аватар» без атрибутов, начинающихся на on;\n- элементов <script> нет.",
    "lang": "html",
    "starter": "<a href=\"javascript:void(0)\">Профиль</a>\n<img src=\"avatar.png\" alt=\"Аватар\" onerror=\"void(0)\">\n<script>/* чужой код */</script>",
    "solution": "<a href=\"profile.html\">Профиль</a>\n<img src=\"avatar.png\" alt=\"Аватар\">",
    "method": "Код запускается не только из <script>, но и из обработчиков on… и адресов javascript:. Проверять нужно все три места.",
    "tests": [
     {
      "check": "doc.querySelector('a')?.getAttribute('href') === 'profile.html' && doc.querySelector('a').textContent.trim() === 'Профиль'",
      "label": "Обычный адрес ссылки"
     },
     {
      "check": "doc.querySelector('img[src=\"avatar.png\"][alt=\"Аватар\"]') !== null && [...doc.querySelectorAll('*')].every(e => [...e.attributes].every(a => !a.name.startsWith('on')))",
      "label": "У элементов нет обработчиков on…"
     },
     {
      "check": "doc.querySelector('a') !== null && doc.querySelector('script') === null",
      "label": "Скриптов нет"
     }
    ]
   },
   {
    "q": "Подключите библиотеку с чужого сервера с проверкой целостности.\n\nЧто должно быть на странице:\n- <script> с адресом https://cdn.example.com/lib-2.1.0.js и defer;\n- integrity со значением sha384-AbCdEf123456;\n- crossorigin со значением anonymous.",
    "lang": "html",
    "starter": "",
    "solution": "<script src=\"https://cdn.example.com/lib-2.1.0.js\" integrity=\"sha384-AbCdEf123456\" crossorigin=\"anonymous\" defer></script>",
    "method": "Если файл на сервере подменят, отпечаток не совпадёт и браузер не выполнит скрипт. Без crossorigin проверка чужого файла не работает. В задаче отпечаток учебный, настоящий берут у авторов библиотеки.",
    "tests": [
     {
      "check": "doc.querySelector('script')?.getAttribute('src') === 'https://cdn.example.com/lib-2.1.0.js' && doc.querySelector('script').hasAttribute('defer')",
      "label": "Адрес с точной версией и defer"
     },
     {
      "check": "doc.querySelector('script')?.getAttribute('integrity') === 'sha384-AbCdEf123456'",
      "label": "Отпечаток файла"
     },
     {
      "check": "doc.querySelector('script')?.getAttribute('crossorigin') === 'anonymous'",
      "label": "crossorigin равен anonymous"
     }
    ]
   },
   {
    "q": "Задайте странице политику безопасности.\n\nЧто должно быть на странице:\n- в <head> <meta> с http-equiv, равным Content-Security-Policy;\n- по умолчанию всё загружается только со своего сайта (default-src 'self');\n- картинки — со своего сайта и с https://images.example (img-src).",
    "lang": "html",
    "starter": "",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n  <head>\n    <meta charset=\"UTF-8\">\n    <meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'self'; img-src 'self' https://images.example\">\n    <title>Лавка</title>\n  </head>\n  <body>\n    <h1>Чайная лавка</h1>\n  </body>\n</html>",
    "method": "Правила разделены точкой с запятой. Отдельное правило для картинок полностью заменяет default-src, поэтому 'self' в нём повторяют.",
    "tests": [
     {
      "check": "doc.querySelector('head > meta[http-equiv=\"Content-Security-Policy\" i]') !== null",
      "label": "Политика задана в head"
     },
     {
      "check": "(doc.querySelector('meta[http-equiv=\"Content-Security-Policy\" i]')?.content || '').split(';').map(s => s.trim()).includes(\"default-src 'self'\")",
      "label": "По умолчанию только свой сайт"
     },
     {
      "check": "(doc.querySelector('meta[http-equiv=\"Content-Security-Policy\" i]')?.content || '').split(';').map(s => s.trim().split(/\\s+/)).some(r => r[0] === 'img-src' && r.includes(\"'self'\") && r.some(v => /^https:\\/\\/images\\.example\\/?$/.test(v)))",
      "label": "Картинки со своего сайта и images.example"
     }
    ]
   },
   {
    "q": "Ограничьте чужой виджет: ему хватит скриптов.\n\nЧто должно быть на странице:\n- рамка с прежним адресом и title;\n- sandbox только с allow-scripts;\n- атрибута allow нет: камера и микрофон виджету не нужны;\n- referrerpolicy со значением no-referrer.",
    "lang": "html",
    "starter": "<iframe src=\"https://weather.example/widget\" title=\"Погода\" sandbox=\"allow-scripts allow-same-origin allow-forms allow-popups\" allow=\"camera; microphone\"></iframe>",
    "solution": "<iframe src=\"https://weather.example/widget\" title=\"Погода\" sandbox=\"allow-scripts\" referrerpolicy=\"no-referrer\"></iframe>",
    "method": "Принцип наименьших прав: разрешено только необходимое. Лишнее разрешение — это то, чем воспользуется взломщик.",
    "tests": [
     {
      "check": "doc.querySelector('iframe')?.getAttribute('src') === 'https://weather.example/widget' && doc.querySelector('iframe').title === 'Погода'",
      "label": "Адрес и title прежние"
     },
     {
      "check": "doc.querySelector('iframe')?.getAttribute('sandbox')?.trim() === 'allow-scripts' && !doc.querySelector('iframe').hasAttribute('allow')",
      "label": "Разрешены только скрипты"
     },
     {
      "check": "doc.querySelector('iframe')?.getAttribute('referrerpolicy') === 'no-referrer'",
      "label": "Источник не раскрывается"
     }
    ]
   },
   {
    "q": "Исправьте небезопасную форму входа.\n\nЧто должно быть на странице:\n- форма отправляется на https://shop.example/login методом post;\n- поле login с автозаполнением username;\n- поле password типа password с автозаполнением current-password;\n- скрытое поле csrf_token с любым непустым значением;\n- подписи связаны с полями.",
    "lang": "html",
    "starter": "<form action=\"http://shop.example/login\">\n  <label for=\"login\">Логин</label>\n  <input type=\"text\" id=\"login\" name=\"login\">\n  <label for=\"password\">Пароль</label>\n  <input type=\"text\" id=\"password\" name=\"password\">\n  <button type=\"submit\">Войти</button>\n</form>",
    "solution": "<form action=\"https://shop.example/login\" method=\"post\">\n  <input type=\"hidden\" name=\"csrf_token\" value=\"a81f0c\">\n  <label for=\"login\">Логин</label>\n  <input type=\"text\" id=\"login\" name=\"login\" autocomplete=\"username\">\n  <label for=\"password\">Пароль</label>\n  <input type=\"password\" id=\"password\" name=\"password\" autocomplete=\"current-password\">\n  <button type=\"submit\">Войти</button>\n</form>",
    "method": "https шифрует данные в пути, post убирает их из адреса, тип password прячет от чужих глаз. Одноразовый код csrf_token на настоящем сайте создаёт сервер.",
    "tests": [
     {
      "check": "doc.querySelector('form')?.getAttribute('action') === 'https://shop.example/login' && doc.querySelector('form').method === 'post'",
      "label": "Адрес https и метод post"
     },
     {
      "check": "doc.querySelector('[name=\"login\"]')?.getAttribute('autocomplete') === 'username' && doc.querySelector('[name=\"password\"]')?.type === 'password' && doc.querySelector('[name=\"password\"]').getAttribute('autocomplete') === 'current-password' && ['login', 'password'].every(n => doc.querySelector(`[name=\"${n}\"]`).labels.length > 0)",
      "label": "Поля с правильными типами и автозаполнением"
     },
     {
      "check": "doc.querySelector('form input[type=\"hidden\"][name=\"csrf_token\"]')?.value.trim().length > 0",
      "label": "Есть скрытый токен"
     }
    ]
   },
   {
    "q": "Перед публикацией уберите из страницы всё лишнее.\n\nЧто должно быть на странице:\n- заголовок и цена остались;\n- в коде нет комментария с паролем, скрытого абзаца с закупочной ценой и атрибута data-admin-url;\n- класс card у блока сохранён.",
    "lang": "html",
    "starter": "<!-- вход для админа: пароль 12345 -->\n<div class=\"card\" data-admin-url=\"/secret-admin\">\n  <h1>Зелёный чай</h1>\n  <p>450 ₽</p>\n  <p hidden>Закупка: 120 ₽</p>\n</div>",
    "solution": "<div class=\"card\">\n  <h1>Зелёный чай</h1>\n  <p>450 ₽</p>\n</div>",
    "method": "Всё, что есть в коде страницы, может прочитать любой посетитель. Скрытие с экрана — не защита, секрет нужно удалить.",
    "tests": [
     {
      "check": "doc.querySelector('div.card > h1')?.textContent.trim() === 'Зелёный чай' && doc.querySelector('div.card > p')?.textContent.trim().replace(/\\s/g, ' ') === '450 ₽'",
      "label": "Заголовок, цена и класс на месте"
     },
     {
      "check": "doc.querySelector('.card') !== null && !/12345|парол/i.test(new XMLSerializer().serializeToString(doc))",
      "label": "Пароля нет даже в комментариях"
     },
     {
      "check": "doc.querySelector('.card') !== null && !/Закупка|120|admin/i.test(new XMLSerializer().serializeToString(doc))",
      "label": "Нет закупочной цены и служебного адреса"
     }
    ]
   },
   {
    "q": "Сверстайте страницу отзыва, защищённую на нескольких уровнях.\n\nПосетитель по имени Tom & Co оставил отзыв: Чай <b>супер</b>! и ссылку https://tom.example/\n\nЧто должно быть на странице:\n- политика безопасности (<meta>) с default-src 'self';\n- <article> с именем в <h2> и отзывом в <p>: разметка посетителя видна как текст;\n- ссылка на сайт посетителя с текстом «Сайт автора» и rel, где есть nofollow и noopener;\n- элементов <b> и <script> нет.",
    "lang": "html",
    "starter": "",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n  <head>\n    <meta charset=\"UTF-8\">\n    <meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'self'\">\n    <title>Отзывы</title>\n  </head>\n  <body>\n    <article>\n      <h2>Tom &amp; Co</h2>\n      <p>Чай &lt;b&gt;супер&lt;/b&gt;!</p>\n      <a href=\"https://tom.example/\" rel=\"nofollow noopener ugc\">Сайт автора</a>\n    </article>\n  </body>\n</html>",
    "method": "Экранирование — первый рубеж, политика — второй. Имя тоже пришло от посетителя, поэтому знак & в нём заменён.",
    "tests": [
     {
      "check": "/default-src\\s+'self'/.test(doc.querySelector('meta[http-equiv=\"Content-Security-Policy\" i]')?.content || '')",
      "label": "Политика безопасности задана"
     },
     {
      "check": "doc.querySelector('article h2')?.textContent.trim() === 'Tom & Co' && doc.querySelector('article p')?.textContent.trim() === 'Чай <b>супер</b>!' && doc.querySelector('b, script') === null",
      "label": "Имя и отзыв показаны как текст"
     },
     {
      "check": "((a) => a?.textContent.trim() === 'Сайт автора' && a.relList.contains('nofollow') && a.relList.contains('noopener'))(doc.querySelector('article a[href=\"https://tom.example/\"]'))",
      "label": "Ссылка с нужным rel"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что такое XSS?",
    "o": [
     "Кража файлов с сервера",
     "Способ сжатия стилей",
     "Выполнение чужого кода на вашей странице",
     "Ошибка в адресе ссылки"
    ],
    "a": 2,
    "e": "Чужой код попадает туда, где должен был быть обычный текст."
   },
   {
    "q": "Какая защита от XSS главная?",
    "o": [
     "Экранировать всё, что пришло от пользователя",
     "Запретить слово script",
     "Скрыть исходный код",
     "Отключить картинки"
    ],
    "a": 0,
    "e": "Код можно запустить и без слова script, поэтому запреты по словам не работают."
   },
   {
    "q": "Какой символ экранируют первым?",
    "o": [
     "<",
     "&",
     ">",
     "\""
    ],
    "a": 1,
    "e": "Иначе испортятся уже готовые мнемоники."
   },
   {
    "q": "Почему ссылка с javascript: опасна?",
    "o": [
     "Она открывается слишком долго",
     "Она не работает на телефоне",
     "По щелчку выполнится код",
     "Её не видит поисковик"
    ],
    "a": 2,
    "e": "Разрешайте только известные схемы: https, http, mailto, tel."
   },
   {
    "q": "Что проверяет integrity?",
    "o": [
     "Что сервер работает быстро",
     "Что скрипт без ошибок",
     "Что файл не изменился",
     "Что файл не больше нужного размера"
    ],
    "a": 2,
    "e": "Отпечаток сравнивается с содержимым файла."
   },
   {
    "q": "Что делает Content Security Policy?",
    "o": [
     "Шифрует страницу",
     "Проверяет пароли",
     "Ограничивает, откуда странице можно загружать файлы и скрипты",
     "Удаляет вирусы"
    ],
    "a": 2,
    "e": "Это второй рубеж защиты после экранирования."
   },
   {
    "q": "Защищает ли атрибут hidden секретные данные?",
    "o": [
     "Да",
     "Нет, они видны в коде страницы",
     "Да, если есть https",
     "Да, но не от поисковиков"
    ],
    "a": 1,
    "e": "Секретов в HTML быть не должно вообще."
   },
   {
    "q": "Что такое фишинг?",
    "o": [
     "Проверка скорости сайта",
     "Поддельная страница или ссылка, которая выманивает данные",
     "Сжатие картинок",
     "Рассылка новостей"
    ],
    "a": 1,
    "e": "Признак — видимый текст не совпадает с настоящим адресом."
   },
   {
    "q": "Какой принцип верен для sandbox?",
    "o": [
     "Давать все, чтобы ничего не сломалось",
     "Не использовать для чужих сайтов",
     "Использовать только вместе с allow",
     "Давать только необходимые разрешения"
    ],
    "a": 3,
    "e": "Меньше прав — меньше возможностей у взломщика."
   },
   {
    "q": "Зачем форме CSRF-токен?",
    "o": [
     "Чтобы зашифровать пароль",
     "Чтобы чужой сайт не мог отправить форму от имени посетителя",
     "Чтобы ускорить отправку",
     "Чтобы запомнить логин"
    ],
    "a": 1,
    "e": "Чужой сайт не знает одноразовый код, и сервер отклонит запрос."
   }
  ]
 },
 {
  "id": "html-11-2",
  "body": "## Повторяющиеся блоки\nВ каталоге сто карточек, и у всех одинаковая разметка. Изменить что-то — значит исправить сто мест. HTML предлагает инструменты для повторного использования: **шаблоны** и **собственные элементы**. Вместе они называются веб-компонентами. Часть работы делает JavaScript, но многое сегодня доступно и на чистом HTML, это мы и изучим.\n\n## template: заготовка разметки\n```html\n<template id=\"card\">\n  <article>\n    <h3></h3>\n    <p></p>\n  </article>\n</template>\n```\nСодержимое `<template>`:\n- не видно на странице;\n- картинки в нём не загружаются, скрипты не выполняются;\n- `document.querySelector` его не находит: оно лежит в отдельном фрагменте, в свойстве `content`.\n\nСкрипт копирует заготовку сколько нужно раз, заполняет и вставляет на страницу. Вот как это выглядит, вчитываться в код пока не обязательно:\n```javascript\nconst copy = document.querySelector(\"#card\").content.cloneNode(true);\ncopy.querySelector(\"h3\").textContent = \"Зелёный чай\";\ndocument.body.append(copy);\n```\nЧем шаблон лучше блока с `hidden`? Блок с `hidden` остаётся частью страницы: его картинки загрузятся, а `id` будут мешать. Шаблон полностью «спит».\n\nУ `<template>` есть ещё одно преимущество: внутри можно хранить куски, которые в другом месте недопустимы, например одинокую строку таблицы `<tr>`.\n\n## Собственные элементы\nМожно придумать **свой тег**. Правила имени:\n- обязательно содержит **дефис**: `tea-card`, `user-menu`;\n- начинается со строчной латинской буквы;\n- только строчные буквы.\n```html\n<tea-card>Зелёный чай</tea-card>\n```\nДефис нужен, чтобы ваше имя никогда не совпало с будущим тегом HTML. Закрывающий тег обязателен всегда: `<tea-card/>` не закроется.\n\nСам по себе такой элемент ведёт себя как `<span>`: строчный и без смысла. Поведение ему даёт скрипт. Но уже сейчас его можно оформить стилями:\n```css\ntea-card { display: block; padding: 16px; border: 1px solid green; }\n```\n\n## Теневое дерево\nОбычные стили действуют на всю страницу. Подключите чужой виджет — и его правило `p { color: red }` перекрасит ваши абзацы. **Теневое дерево** (shadow DOM) решает проблему: у элемента появляется своя скрытая разметка, отгороженная от страницы.\n\nРаньше его создавал только скрипт. Сейчас достаточно `<template>` с атрибутом `shadowrootmode`:\n```html\n<tea-card>\n  <template shadowrootmode=\"open\">\n    <style>\n      p { color: green; }\n    </style>\n    <p>Я внутри теневого дерева</p>\n  </template>\n</tea-card>\n<p>Я снаружи, и я не зелёный</p>\n```\nТакой шаблон не «спит»: читая страницу, браузер сразу превращает его в теневое дерево родителя. В DevTools вы увидите пометку `#shadow-root`.\n\n- Элемент, у которого есть теневое дерево, называется **хозяином** (host).\n- Стили внутри не выходят наружу, стили страницы не заходят внутрь.\n- `id` внутри не конфликтуют с `id` страницы.\n- `open` — скрипты страницы могут заглянуть внутрь, `closed` — нет.\n\nНаследуемые свойства, такие как цвет и шрифт, внутрь всё же проходят: карточка возьмёт шрифт страницы. Проходят и CSS-переменные.\n\nТеневое дерево можно дать не любому элементу: подходят собственные элементы, `<div>`, `<section>`, `<article>`, `<span>`, заголовки, `<p>` и ещё несколько. Например, `<a>` и `<ul>` не подойдут.\n\n## slot: место для содержимого\nКарточка без данных бесполезна. `<slot>` — «окошко», в которое попадает содержимое, написанное внутри хозяина:\n```html\n<tea-card>\n  <template shadowrootmode=\"open\">\n    <h3><slot name=\"title\">Без названия</slot></h3>\n    <slot></slot>\n  </template>\n  <span slot=\"title\">Зелёный чай</span>\n  <p>Собран в апреле.</p>\n</tea-card>\n```\n- `<slot name=\"title\">` принимает элементы с атрибутом `slot=\"title\"`;\n- `<slot>` без имени — всё остальное;\n- текст внутри `<slot>` — запасной: он виден, если ничего не передали.\n\nСодержимое при этом остаётся в **обычном** дереве: его находят поисковик и скрипты, на него действуют стили страницы. В теневом дереве оно только показывается.\n\n## Стили компонента\nВнутри теневого дерева есть особые селекторы:\n- `:host` — сам хозяин;\n- `::slotted(p)` — элементы, попавшие в слот.\n```html\n<style>\n  :host { display: block; border: 1px solid var(--line, gray); padding: 16px; }\n  ::slotted(p) { margin: 0; }\n</style>\n```\n`var(--line, gray)` — переменная с запасным значением: страница может задать `--line` и так настроить компонент.\n\n### part: разрешаем оформлять снаружи\n```html\n<template shadowrootmode=\"open\">\n  <button type=\"button\" part=\"buy\">Купить</button>\n</template>\n```\n```css\ntea-card::part(buy) { background: darkgreen; color: white; }\n```\nАвтор компонента сам решает, какие части открыть для чужих стилей.\n\n## А сто карточек?\nУ разметки без скрипта есть ограничение: `<template shadowrootmode>` нужно повторить в **каждом** элементе. Поэтому сто карточек либо создаёт сервер, либо скрипт описывает элемент один раз:\n```javascript\ncustomElements.define(\"tea-card\", class extends HTMLElement {\n  connectedCallback() { /* создать теневое дерево */ }\n});\n```\nМы вернёмся к этому в курсе JavaScript. Сейчас важно понимать разметку: веб-компоненты встречаются в видеоплеерах, картах и библиотеках кнопок.\n\n## Доступность\n- У `<tea-card>` нет роли: внутри должны быть настоящие кнопки, заголовки и ссылки.\n- Связи по `id` — `for`, `aria-labelledby` — **не проходят** через границу теневого дерева. Поле и его подпись держите по одну сторону.\n\n## Как проверить свой компонент\n1. Откройте DevTools и найдите элемент: рядом должна быть пометка `#shadow-root (open)`. Если вместо неё виден `<template>`, в атрибуте ошибка.\n2. Наведите мышь на содержимое слота: DevTools покажет, в какое окошко оно попало.\n3. Уберите содержимое и посмотрите, разумно ли выглядит запасной текст.\n4. Пройдите компонент клавишей Tab: кнопки и поля внутри теневого дерева должны получать фокус.\n\n## Когда это нужно\nПодходит, если:\n- блок используют на разных сайтах;\n- нужно полностью отгородить стили;\n- вы делаете библиотеку элементов.\n\nНе нужно для трёх карточек на одной странице: обычный `<article>` проще, понятнее и ничем не хуже.\n\n## Типичные ошибки\n- Имя без дефиса: `<card>`.\n- Самозакрытие `<tea-card/>`.\n- Ожидание, что `<template>` сам появится на странице.\n- Опечатка в значении: `shadowrootmode=\"opened\"` — шаблон останется обычным и невидимым.\n- `slot=\"title\"` на элементе, вложенном глубже: атрибут работает только у **прямых** детей хозяина.",
  "tasks": [
   {
    "q": "Подготовьте заготовку карточки, которая не видна на странице.\n\nЧто должно быть на странице:\n- <template> с id, равным card;\n- внутри него <article> с пустым <h3> и пустым <p>;\n- видимых <article> на странице нет.",
    "lang": "html",
    "starter": "",
    "solution": "<template id=\"card\">\n  <article>\n    <h3></h3>\n    <p></p>\n  </article>\n</template>",
    "method": "Содержимое шаблона лежит в отдельном фрагменте content, поэтому обычный поиск по странице его не находит. Скрипт будет копировать заготовку и заполнять её.",
    "tests": [
     {
      "check": "doc.querySelector('template#card') !== null",
      "label": "Есть шаблон card"
     },
     {
      "check": "((c) => c?.querySelector('article > h3')?.textContent.trim() === '' && c.querySelector('article > p')?.textContent.trim() === '')(doc.querySelector('template#card')?.content)",
      "label": "Внутри заготовка с h3 и p"
     },
     {
      "check": "doc.querySelector('template') !== null && doc.querySelector('article') === null",
      "label": "На самой странице карточек нет"
     }
    ]
   },
   {
    "q": "Имена собственных элементов в стартовом коде недопустимы. Исправьте их.\n\nЧто должно быть на странице:\n- элемент <tea-card> с текстом «Зелёный чай» (вместо <teacard>);\n- после него элемент <user-menu> с текстом «Профиль» (вместо самозакрытого тега);\n- элементы стоят рядом, а не один внутри другого.",
    "lang": "html",
    "starter": "<teacard>Зелёный чай</teacard>\n<user-menu/>Профиль",
    "solution": "<tea-card>Зелёный чай</tea-card>\n<user-menu>Профиль</user-menu>",
    "method": "Дефис в имени обязателен: так браузер отличает ваши элементы от стандартных. Косая черта в <user-menu/> ничего не закрывает.",
    "tests": [
     {
      "check": "doc.querySelector('tea-card')?.textContent.trim() === 'Зелёный чай'",
      "label": "Есть tea-card с текстом"
     },
     {
      "check": "doc.querySelector('user-menu')?.textContent.trim() === 'Профиль'",
      "label": "Есть user-menu с текстом"
     },
     {
      "check": "doc.querySelector('tea-card + user-menu') !== null && doc.querySelector('teacard') === null",
      "label": "Элементы стоят рядом"
     }
    ]
   },
   {
    "q": "Создайте элемент с теневым деревом без скриптов.\n\nЧто должно быть на странице:\n- элемент <tea-card>;\n- внутри него шаблон, который браузер превращает в открытое теневое дерево;\n- в теневом дереве абзац <p> «Внутри».",
    "lang": "html",
    "starter": "",
    "solution": "<tea-card>\n  <template shadowrootmode=\"open\">\n    <p>Внутри</p>\n  </template>\n</tea-card>",
    "method": "Атрибут shadowrootmode меняет поведение шаблона: он не хранится как заготовка, а сразу становится теневым деревом родителя. Сам <template> при этом исчезает из страницы.",
    "tests": [
     {
      "check": "doc.querySelector('tea-card') !== null",
      "label": "Есть элемент tea-card"
     },
     {
      "check": "doc.querySelector('tea-card')?.shadowRoot?.mode === 'open'",
      "label": "У него открытое теневое дерево"
     },
     {
      "check": "doc.querySelector('tea-card')?.shadowRoot?.querySelector('p')?.textContent.trim() === 'Внутри'",
      "label": "Внутри абзац «Внутри»"
     }
    ]
   },
   {
    "q": "Отгородите стили карточки от страницы.\n\nЧто должно быть на странице:\n- <tea-card> с теневым деревом, в нём <style>, который делает абзацы зелёными (color: green), и абзац;\n- после карточки обычный абзац на странице, который зелёным не стал.",
    "lang": "html",
    "starter": "",
    "solution": "<tea-card>\n  <template shadowrootmode=\"open\">\n    <style>\n      p { color: green; }\n    </style>\n    <p>Зелёный текст</p>\n  </template>\n</tea-card>\n<p>Обычный текст</p>",
    "method": "Правило p { color: green } действует только внутри своего теневого дерева. Без него позеленели бы все абзацы страницы.",
    "tests": [
     {
      "check": "((r) => !!r?.querySelector('style') && !!r.querySelector('p'))(doc.querySelector('tea-card')?.shadowRoot)",
      "label": "Стили и абзац лежат в теневом дереве"
     },
     {
      "check": "doc.defaultView.getComputedStyle(doc.querySelector('tea-card').shadowRoot.querySelector('p')).color === 'rgb(0, 128, 0)'",
      "label": "Абзац внутри зелёный"
     },
     {
      "check": "doc.defaultView.getComputedStyle(doc.querySelector('tea-card ~ p')).color !== 'rgb(0, 128, 0)'",
      "label": "Абзац снаружи не зелёный"
     }
    ]
   },
   {
    "q": "Передайте содержимое в компонент через слот без имени.\n\nЧто должно быть на странице:\n- <tea-card> с теневым деревом, где есть заголовок <h3> «Карточка» и <slot> без имени;\n- внутри <tea-card>, после шаблона, абзац <p> «Собран в апреле.», который попадает в слот.",
    "lang": "html",
    "starter": "",
    "solution": "<tea-card>\n  <template shadowrootmode=\"open\">\n    <h3>Карточка</h3>\n    <slot></slot>\n  </template>\n  <p>Собран в апреле.</p>\n</tea-card>",
    "method": "Абзац остаётся в обычном дереве страницы, а слот показывает его внутри компонента. Без <slot> абзац был бы не виден.",
    "tests": [
     {
      "check": "((r) => r?.querySelector('h3')?.textContent.trim() === 'Карточка' && !!r.querySelector('slot:not([name])'))(doc.querySelector('tea-card')?.shadowRoot)",
      "label": "В теневом дереве заголовок и слот"
     },
     {
      "check": "doc.querySelector('tea-card > p')?.textContent.trim() === 'Собран в апреле.'",
      "label": "Абзац в обычном дереве"
     },
     {
      "check": "doc.querySelector('tea-card > p')?.assignedSlot?.localName === 'slot'",
      "label": "Абзац попал в слот"
     }
    ]
   },
   {
    "q": "Сделайте два именованных слота: для названия и цены.\n\nЧто должно быть на странице:\n- <tea-card> с теневым деревом: слот title внутри <h3> и слот price внутри <p>;\n- у слота price запасной текст «Цена по запросу»;\n- в карточку передан <span> «Зелёный чай» в слот title; цена не передана.",
    "lang": "html",
    "starter": "",
    "solution": "<tea-card>\n  <template shadowrootmode=\"open\">\n    <h3><slot name=\"title\">Без названия</slot></h3>\n    <p><slot name=\"price\">Цена по запросу</slot></p>\n  </template>\n  <span slot=\"title\">Зелёный чай</span>\n</tea-card>",
    "method": "Имя слота и значение атрибута slot должны совпасть. Для цены ничего не передали, поэтому посетитель увидит запасной текст.",
    "tests": [
     {
      "check": "((r) => !!r?.querySelector('h3 slot[name=\"title\"]') && !!r.querySelector('p slot[name=\"price\"]'))(doc.querySelector('tea-card')?.shadowRoot)",
      "label": "Два слота на своих местах"
     },
     {
      "check": "((s) => s?.textContent.trim() === 'Зелёный чай' && s.assignedSlot?.name === 'title')(doc.querySelector('tea-card > span'))",
      "label": "Название попало в слот title"
     },
     {
      "check": "((s) => s?.textContent.trim() === 'Цена по запросу' && s.assignedNodes().length === 0)(doc.querySelector('tea-card')?.shadowRoot?.querySelector('slot[name=\"price\"]'))",
      "label": "Для цены виден запасной текст"
     }
    ]
   },
   {
    "q": "Содержимое не попадает в слот: ошибка в имени и в уровне вложенности. Исправьте.\n\nЧто должно быть на странице:\n- <tea-card> с тем же теневым деревом (слот title);\n- элемент <span> «Белый чай» — прямой ребёнок <tea-card> и попадает в слот title.",
    "lang": "html",
    "starter": "<tea-card>\n  <template shadowrootmode=\"open\">\n    <h3><slot name=\"title\"></slot></h3>\n  </template>\n  <div><span slot=\"name\">Белый чай</span></div>\n</tea-card>",
    "solution": "<tea-card>\n  <template shadowrootmode=\"open\">\n    <h3><slot name=\"title\"></slot></h3>\n  </template>\n  <span slot=\"title\">Белый чай</span>\n</tea-card>",
    "method": "В слоты попадают только прямые дети хозяина, и значение slot должно точно совпасть с name.",
    "tests": [
     {
      "check": "!!doc.querySelector('tea-card')?.shadowRoot?.querySelector('slot[name=\"title\"]')",
      "label": "Теневое дерево со слотом title"
     },
     {
      "check": "doc.querySelector('tea-card > span')?.textContent.trim() === 'Белый чай'",
      "label": "span — прямой ребёнок карточки"
     },
     {
      "check": "doc.querySelector('tea-card span')?.assignedSlot?.name === 'title'",
      "label": "span попал в слот"
     }
    ]
   },
   {
    "q": "Оформите сам элемент-хозяин и дайте странице настроить его рамку.\n\nЧто должно быть на странице:\n- в теневом дереве <tea-card> правило для :host: display: block и рамка 2px solid цвета var(--line, gray);\n- на странице в обычном <style> переменная --line для tea-card задана как green;\n- в итоге рамка карточки зелёная.",
    "lang": "html",
    "starter": "<style>\n</style>\n<tea-card>\n  <template shadowrootmode=\"open\">\n    <style>\n    </style>\n    <slot></slot>\n  </template>\n  Зелёный чай\n</tea-card>",
    "solution": "<style>\n  tea-card { --line: green; }\n</style>\n<tea-card>\n  <template shadowrootmode=\"open\">\n    <style>\n      :host { display: block; border: 2px solid var(--line, gray); }\n    </style>\n    <slot></slot>\n  </template>\n  Зелёный чай\n</tea-card>",
    "method": "Обычные стили страницы внутрь не проходят, а переменные проходят. Если страница не задаст --line, рамка останется серой.",
    "tests": [
     {
      "check": "/:host[^}]*var\\(\\s*--line\\s*,\\s*gray\\s*\\)/.test([...(doc.querySelector('tea-card')?.shadowRoot?.querySelectorAll('style') || [])].map(s => s.textContent).join(''))",
      "label": "Правило :host с переменной"
     },
     {
      "check": "((s) => s.display === 'block' && s.borderTopWidth === '2px' && s.borderTopStyle === 'solid')(doc.defaultView.getComputedStyle(doc.querySelector('tea-card')))",
      "label": "Карточка — блок с рамкой 2px"
     },
     {
      "check": "doc.defaultView.getComputedStyle(doc.querySelector('tea-card')).borderTopColor === 'rgb(0, 128, 0)' && /--line:\\s*green/.test(doc.querySelector('style').textContent)",
      "label": "Рамка зелёная благодаря странице"
     }
    ]
   },
   {
    "q": "Разрешите странице оформлять кнопку внутри компонента.\n\nЧто должно быть на странице:\n- в теневом дереве <tea-card> кнопка «Купить» типа button с part, равным buy;\n- в обычном <style> правило tea-card::part(buy), которое делает фон кнопки зелёным (background: green).",
    "lang": "html",
    "starter": "",
    "solution": "<style>\n  tea-card::part(buy) { background: green; color: white; }\n</style>\n<tea-card>\n  <template shadowrootmode=\"open\">\n    <button type=\"button\" part=\"buy\">Купить</button>\n  </template>\n</tea-card>",
    "method": "Правило button { … } на странице внутрь не попало бы. part открывает для чужих стилей только выбранную деталь.",
    "tests": [
     {
      "check": "((b) => b?.textContent.trim() === 'Купить' && b.type === 'button' && b.part.contains('buy'))(doc.querySelector('tea-card')?.shadowRoot?.querySelector('button'))",
      "label": "Кнопка с part внутри теневого дерева"
     },
     {
      "check": "[...doc.styleSheets].flatMap(s => [...s.cssRules]).some(r => /tea-card::part\\(buy\\)/.test(r.selectorText || ''))",
      "label": "На странице есть правило ::part(buy)"
     },
     {
      "check": "doc.defaultView.getComputedStyle(doc.querySelector('tea-card').shadowRoot.querySelector('button')).backgroundColor === 'rgb(0, 128, 0)'",
      "label": "Фон кнопки зелёный"
     }
    ]
   },
   {
    "q": "Соберите доступный компонент поля ввода.\n\nЧто должно быть на странице:\n- элемент <form-field> с открытым теневым деревом;\n- внутри дерева: <label> и <input> типа email с именем email, связанные через for и id;\n- текст подписи приходит через слот label с запасным текстом «Поле»;\n- на странице внутри <form-field> передан <span> «Почта» в слот label.",
    "lang": "html",
    "starter": "",
    "solution": "<form-field>\n  <template shadowrootmode=\"open\">\n    <label for=\"input\"><slot name=\"label\">Поле</slot></label>\n    <input type=\"email\" id=\"input\" name=\"email\">\n  </template>\n  <span slot=\"label\">Почта</span>\n</form-field>",
    "method": "Связь for и id не проходит через границу теневого дерева, поэтому подпись и поле лежат по одну сторону. Снаружи приходит только текст.",
    "tests": [
     {
      "check": "doc.querySelector('form-field')?.shadowRoot?.querySelector('input[type=\"email\"][name=\"email\"]') != null",
      "label": "Открытое теневое дерево с полем email"
     },
     {
      "check": "doc.querySelector('form-field')?.shadowRoot?.querySelector('label')?.control === doc.querySelector('form-field').shadowRoot.querySelector('input') && doc.querySelector('form-field').shadowRoot.querySelector('label[for]') !== null",
      "label": "Подпись связана с полем внутри дерева"
     },
     {
      "check": "((s) => s?.textContent.trim() === 'Почта' && s.assignedSlot?.name === 'label' && s.assignedSlot.textContent.trim() === 'Поле')(doc.querySelector('form-field > span'))",
      "label": "Текст «Почта» попал в слот label"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что видно на странице от обычного <template>?",
    "o": [
     "Только текст",
     "Ничего",
     "Только картинки",
     "Всё содержимое"
    ],
    "a": 1,
    "e": "Это заготовка: её копирует скрипт."
   },
   {
    "q": "Какое имя допустимо для собственного элемента?",
    "o": [
     "pricetag",
     "price-tag",
     "Price-Tag",
     "1-price"
    ],
    "a": 1,
    "e": "Нужен дефис, строчные буквы и буква в начале."
   },
   {
    "q": "Для чего нужно теневое дерево?",
    "o": [
     "Чтобы добавить тень блоку",
     "Чтобы отгородить разметку и стили компонента от страницы",
     "Чтобы ускорить загрузку картинок",
     "Чтобы скрыть элемент от поисковика"
    ],
    "a": 1,
    "e": "Тень блоку добавляет CSS-свойство box-shadow."
   },
   {
    "q": "Как создать теневое дерево без скрипта?",
    "o": [
     "<template shadowrootmode=\"open\"> внутри элемента",
     "<shadow> внутри элемента",
     "Атрибут shadow у элемента",
     "<template hidden>"
    ],
    "a": 0,
    "e": "Браузер превратит такой шаблон в теневое дерево родителя."
   },
   {
    "q": "Что показывает <slot>, если ничего не передали?",
    "o": [
     "Ошибку",
     "Всё содержимое страницы",
     "Имя слота",
     "Свой запасной текст"
    ],
    "a": 3,
    "e": "Запасной текст пишут между тегами <slot>."
   },
   {
    "q": "Как передать элемент в слот с именем title?",
    "o": [
     "Дать ему атрибут slot=\"title\"",
     "Дать ему id=\"title\"",
     "Дать ему name=\"title\"",
     "Положить его в <title>"
    ],
    "a": 0,
    "e": "Элемент при этом должен быть прямым ребёнком хозяина."
   },
   {
    "q": "Что из стилей страницы проходит в теневое дерево?",
    "o": [
     "Все правила",
     "Правила для p и button",
     "Цвет и шрифт по наследству, а также CSS-переменные",
     "Ничего"
    ],
    "a": 2,
    "e": "Селекторы страницы внутрь не попадают, а наследование работает."
   },
   {
    "q": "Что выбирает :host?",
    "o": [
     "Первый элемент внутри дерева",
     "Сам элемент, у которого есть теневое дерево",
     "Всю страницу",
     "Содержимое слота"
    ],
    "a": 1,
    "e": "Содержимое слота выбирает ::slotted()."
   },
   {
    "q": "Поле внутри теневого дерева, а <label for> снаружи. Что будет?",
    "o": [
     "Всё будет работать",
     "Поле станет обязательным",
     "Связь не сработает",
     "Подпись попадёт в слот"
    ],
    "a": 2,
    "e": "Ссылки по id не проходят через границу дерева."
   },
   {
    "q": "Когда веб-компонент лишний?",
    "o": [
     "Когда нужны три простые карточки на одной странице",
     "Когда блок нужен на разных сайтах",
     "Когда важно отгородить стили",
     "Когда вы делаете библиотеку элементов"
    ],
    "a": 0,
    "e": "Обычная разметка проще, если повторного использования нет."
   }
  ]
 },
 {
  "id": "html-11-3",
  "body": "## Последний урок курса\nВы изучили весь HTML, который нужен в работе. Осталось самое полезное: собрать знания в одном проекте. Мы сделаем сайт кофейни «Зерно» — три страницы, как в настоящем заказе. Задачи этого урока — части сайта, и к концу у вас будет готовая работа для портфолио.\n\n## Техническое задание\nПроект начинается не с тегов, а с вопросов: кто придёт на сайт и что ему нужно?\n\nПосетитель кофейни хочет узнать:\n1. что здесь и где это находится;\n2. что в меню и сколько стоит;\n3. как забронировать столик.\n\nОтсюда три страницы: главная, меню, бронирование.\n\nТребования заказчика:\n- адрес, телефон и часы работы видны на каждой странице;\n- меню удобно читать с телефона;\n- бронь: имя, телефон, дата, время, число гостей;\n- сайт находят в поиске;\n- им можно пользоваться без мыши.\n\n## Структура файлов\n```\nzerno/\n  index.html\n  menu.html\n  booking.html\n  css/style.css\n  img/hall.jpg\n  img/favicon.svg\n```\nИмена — латиницей, строчными буквами, без пробелов. Главная всегда называется `index.html`.\n\n## Общий каркас\nШапка и подвал одинаковы на всех страницах. Сначала делают каркас, проверяют его и только потом копируют:\n```html\n<body>\n  <a href=\"#main\">Перейти к содержимому</a>\n  <header>\n    <a href=\"index.html\">Зерно</a>\n    <nav aria-label=\"Главное меню\">\n      <ul>\n        <li><a href=\"index.html\" aria-current=\"page\">Главная</a></li>\n        <li><a href=\"menu.html\">Меню</a></li>\n        <li><a href=\"booking.html\">Бронь</a></li>\n      </ul>\n    </nav>\n  </header>\n  <main id=\"main\">…</main>\n  <footer>…</footer>\n</body>\n```\nНа каждой странице меняются только `<title>`, описание, содержимое `<main>` и место `aria-current=\"page\"`. Забытый `aria-current` — самая частая ошибка копирования.\n\n## Главная страница\nПорядок блоков повторяет вопросы посетителя:\n1. `<h1>` и одно предложение, что это за место;\n2. фото зала с `alt`, `width` и `height`;\n3. кнопка-ссылка «Забронировать столик»;\n4. раздел «Почему к нам» — список;\n5. раздел «Часы работы».\n\nГлавное фото видно сразу, поэтому ему не ставят `loading=\"lazy\"`, а дают `fetchpriority=\"high\"`.\n\n## Меню с ценами\nНапиток, объём и цена — это данные со строками и столбцами, значит таблица:\n```html\n<table>\n  <caption>Кофе</caption>\n  <thead>\n    <tr>\n      <th scope=\"col\">Напиток</th>\n      <th scope=\"col\">Объём</th>\n      <th scope=\"col\">Цена</th>\n    </tr>\n  </thead>\n  <tbody>\n    <tr>\n      <th scope=\"row\">Капучино</th>\n      <td>250 мл</td>\n      <td>220 ₽</td>\n    </tr>\n  </tbody>\n</table>\n```\nДля кофе, чая и десертов делают отдельные таблицы, каждую в своём `<section>` с `<h2>`. На телефоне широкую таблицу оборачивают блоком с прокруткой.\n\nАллергены прячут в `<details>`: они нужны не всем, но должны быть под рукой.\n\n## Страница бронирования\nКаждое поле проверяем вопросом «это действительно нужно?». Чем короче форма, тем больше людей её отправят.\n- имя — `text`, `autocomplete=\"name\"`;\n- телефон — `tel`, `autocomplete=\"tel\"`;\n- дата — `date`;\n- время — `time` с `min`, `max` и шагом 30 минут: `step=\"1800\"`;\n- гости — `number` от 1 до 8.\n\nУ каждого поля `<label>`, у обязательных `required`. Подсказку связывают через `aria-describedby`. Метод — `post`: в форме личные данные, а отправка что-то меняет.\n\nHTML не знает, что столик уже занят и что сегодняшняя дата прошла. Это проверит сервер.\n\n## Метаданные\nНа **каждой** странице своё:\n- `<title>`: «Меню и цены — кофейня «Зерно»»;\n- `description` — одно-два предложения;\n- `canonical` с полным адресом;\n- Open Graph для красивой ссылки в мессенджерах.\n\nНа главной добавляем структурированные данные о заведении:\n```html\n<script type=\"application/ld+json\">\n{\n  \"@context\": \"https://schema.org\",\n  \"@type\": \"CafeOrCoffeeShop\",\n  \"name\": \"Зерно\",\n  \"telephone\": \"+7-900-000-00-00\",\n  \"address\": {\n    \"@type\": \"PostalAddress\",\n    \"addressLocality\": \"Казань\",\n    \"streetAddress\": \"ул. Зелёная, 5\"\n  }\n}\n</script>\n```\nДанные должны совпадать с тем, что видно на странице.\n\n## Подвал с контактами\n```html\n<footer>\n  <address>\n    ул. Зелёная, 5<br>\n    <a href=\"tel:+79000000000\">+7 900 000-00-00</a>\n  </address>\n  <p>Ежедневно с <time datetime=\"08:00\">8:00</time> до <time datetime=\"22:00\">22:00</time></p>\n</footer>\n```\nТелефон — ссылкой: с мобильного человек позвонит одним касанием.\n\n## Порядок работы\n1. Текст и смысл: что на странице.\n2. Разметка без стилей. Страница должна быть понятной и так.\n3. Проверка разметки и доступности.\n4. Стили.\n5. Скорость: размеры картинок, отложенная загрузка.\n6. Публикация.\n\nСоблазн начать с красоты велик, но исправлять структуру готового сайта дороже.\n\n## Как не запутаться в трёх страницах\n- Доделайте одну страницу до конца, потом берите следующую: три недоделанные хуже одной готовой.\n- Меняя телефон или цену, ищите старое значение **во всех файлах**: в редакторе есть поиск по папке.\n- Сохраняйте рабочие версии в Git: если что-то сломалось, легко вернуться.\n\n## Проверка перед сдачей\n**Разметка**\n- валидатор без ошибок;\n- один `<h1>`, уровни заголовков без пропусков;\n- все `id` уникальны.\n\n**Доступность**\n- всё доступно с клавиатуры, фокус виден;\n- у картинок есть `alt`, у полей — подписи;\n- масштаб 200% ничего не ломает.\n\n**Содержание**\n- все ссылки открываются;\n- цены, телефон и адрес верны и одинаковы везде;\n- нет текста-заглушки.\n\n**Скорость и безопасность**\n- у картинок указаны размеры;\n- в коде нет паролей и черновиков;\n- сайт открывается по `https://`.\n\n## Публикация\nПростому сайту подойдёт бесплатный хостинг статических страниц, например GitHub Pages: вы загружаете файлы и получаете адрес. После публикации откройте сайт **с телефона** и отправьте ссылку другу: пусть найдёт цену капучино и забронирует столик, а вы молча посмотрите, где он запнётся.\n\n## Что дальше\n- **CSS** — чтобы сайт стал красивым и подстраивался под экран.\n- **JavaScript** — чтобы страница реагировала на действия. Этот курс есть в приложении.\n- **Сервер** — чтобы принимать бронь: здесь помогут курсы FastAPI и баз данных.\n\nИ практика. Сверстайте страницу для знакомого мастера, школы или своего увлечения: настоящий проект учит больше, чем десять учебных. Вы прошли путь от первого тега до полного сайта. Поздравляем!",
  "tasks": [
   {
    "q": "Сделайте каркас, общий для всех страниц кофейни.\n\nЧто должно быть на странице:\n- полный документ на русском языке с кодировкой, viewport и title «Кофейня «Зерно»»;\n- первой в <body> ссылка на #main;\n- затем по порядку: <header>, <main> с id, равным main, и <footer>;\n- в <main> заголовок <h1>.",
    "lang": "html",
    "starter": "",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n  <head>\n    <meta charset=\"UTF-8\">\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n    <title>Кофейня «Зерно»</title>\n  </head>\n  <body>\n    <a href=\"#main\">Перейти к содержимому</a>\n    <header>Зерно</header>\n    <main id=\"main\">\n      <h1>Кофейня «Зерно»</h1>\n    </main>\n    <footer>ул. Зелёная, 5</footer>\n  </body>\n</html>",
    "method": "Каркас делают один раз и копируют на все страницы, поэтому его проверяют особенно тщательно.",
    "tests": [
     {
      "check": "doc.doctype !== null && doc.documentElement.lang === 'ru' && doc.querySelector('meta[charset]') !== null && doc.querySelector('meta[name=\"viewport\"]') !== null && doc.title === 'Кофейня «Зерно»'",
      "label": "Документ оформлен полностью"
     },
     {
      "check": "doc.body.firstElementChild?.getAttribute('href') === '#main'",
      "label": "Первой стоит ссылка к содержимому"
     },
     {
      "check": "doc.querySelector('body > header ~ main#main ~ footer') !== null && doc.querySelectorAll('main h1').length === 1",
      "label": "Шапка, main и подвал по порядку"
     }
    ]
   },
   {
    "q": "Сделайте шапку страницы «Меню».\n\nЧто должно быть на странице:\n- <header> со ссылкой «Зерно» на index.html;\n- в нём <nav> с aria-label и списком <ul> из трёх ссылок: «Главная» (index.html), «Меню» (menu.html), «Бронь» (booking.html);\n- aria-current=\"page\" только у ссылки «Меню».",
    "lang": "html",
    "starter": "",
    "solution": "<header>\n  <a href=\"index.html\">Зерно</a>\n  <nav aria-label=\"Главное меню\">\n    <ul>\n      <li><a href=\"index.html\">Главная</a></li>\n      <li><a href=\"menu.html\" aria-current=\"page\">Меню</a></li>\n      <li><a href=\"booking.html\">Бронь</a></li>\n    </ul>\n  </nav>\n</header>",
    "method": "При копировании шапки на другую страницу переносят aria-current. По нему и стили, и скринридер понимают, где находится посетитель.",
    "tests": [
     {
      "check": "[...doc.querySelectorAll('header a[href=\"index.html\"]')].some(a => a.textContent.trim() === 'Зерно' && !a.closest('nav'))",
      "label": "Название ведёт на главную"
     },
     {
      "check": "doc.querySelector('header nav')?.getAttribute('aria-label')?.trim().length > 0 && [...doc.querySelectorAll('nav ul > li > a')].map(a => a.textContent.trim() + '=' + a.getAttribute('href')).join() === 'Главная=index.html,Меню=menu.html,Бронь=booking.html'",
      "label": "Три ссылки в подписанной навигации"
     },
     {
      "check": "doc.querySelectorAll('[aria-current]').length === 1 && doc.querySelector('[aria-current=\"page\"]')?.getAttribute('href') === 'menu.html'",
      "label": "Текущая страница — только «Меню»"
     }
    ]
   },
   {
    "q": "Сверстайте первый экран главной страницы.\n\nЧто должно быть на странице:\n- <h1> «Кофейня «Зерно»» и абзац с описанием;\n- картинка img/hall.jpg с непустым alt, шириной 800 и высотой 450;\n- картинка загружается с высоким приоритетом и не отложенно;\n- ссылка «Забронировать столик» на booking.html.",
    "lang": "html",
    "starter": "",
    "solution": "<main>\n  <h1>Кофейня «Зерно»</h1>\n  <p>Обжариваем кофе сами и печём булочки каждое утро.</p>\n  <img src=\"img/hall.jpg\" alt=\"Светлый зал с деревянными столами\" width=\"800\" height=\"450\" fetchpriority=\"high\">\n  <p><a href=\"booking.html\">Забронировать столик</a></p>\n</main>",
    "method": "Переход на другую страницу — это ссылка, даже если она выглядит как кнопка. Главное фото нужно сразу, поэтому loading=\"lazy\" ему только навредит.",
    "tests": [
     {
      "check": "doc.querySelector('h1')?.textContent.trim() === 'Кофейня «Зерно»' && doc.querySelector('h1 ~ p')?.textContent.trim().length > 0",
      "label": "Заголовок и описание"
     },
     {
      "check": "((i) => i?.alt.trim().length > 0 && i.getAttribute('width') === '800' && i.getAttribute('height') === '450')(doc.querySelector('img[src=\"img/hall.jpg\"]'))",
      "label": "Картинка с alt и размерами"
     },
     {
      "check": "doc.querySelector('img')?.getAttribute('fetchpriority') === 'high' && doc.querySelector('img').getAttribute('loading') !== 'lazy' && doc.querySelector('a[href=\"booking.html\"]')?.textContent.trim() === 'Забронировать столик'",
      "label": "Высокий приоритет и ссылка на бронь"
     }
    ]
   },
   {
    "q": "Сделайте таблицу кофе для страницы меню.\n\nЧто должно быть на странице:\n- <table> с <caption> «Кофе»;\n- в <thead> три заголовка со scope=\"col\": Напиток, Объём, Цена;\n- в <tbody> две строки: Эспрессо, 40 мл, 150 ₽ и Капучино, 250 мл, 220 ₽;\n- название напитка — <th> со scope=\"row\".",
    "lang": "html",
    "starter": "",
    "solution": "<table>\n  <caption>Кофе</caption>\n  <thead>\n    <tr>\n      <th scope=\"col\">Напиток</th>\n      <th scope=\"col\">Объём</th>\n      <th scope=\"col\">Цена</th>\n    </tr>\n  </thead>\n  <tbody>\n    <tr>\n      <th scope=\"row\">Эспрессо</th>\n      <td>40 мл</td>\n      <td>150 ₽</td>\n    </tr>\n    <tr>\n      <th scope=\"row\">Капучино</th>\n      <td>250 мл</td>\n      <td>220 ₽</td>\n    </tr>\n  </tbody>\n</table>",
    "method": "С заголовками строк и столбцов скринридер прочитает не просто «220 ₽», а «Капучино, Цена, 220 ₽».",
    "tests": [
     {
      "check": "doc.querySelector('table > caption')?.textContent.trim() === 'Кофе' && [...doc.querySelectorAll('thead th[scope=\"col\"]')].map(t => t.textContent.trim()).join() === 'Напиток,Объём,Цена'",
      "label": "Подпись и заголовки столбцов"
     },
     {
      "check": "[...doc.querySelectorAll('tbody tr > th[scope=\"row\"]')].map(t => t.textContent.trim()).join() === 'Эспрессо,Капучино'",
      "label": "Названия напитков — заголовки строк"
     },
     {
      "check": "[...doc.querySelectorAll('tbody td')].map(t => t.textContent.trim().replace(/\\s/g, ' ')).join() === '40 мл,150 ₽,250 мл,220 ₽'",
      "label": "Объём и цена верны"
     }
    ]
   },
   {
    "q": "Добавьте раздел десертов с аллергенами, которые раскрываются по щелчку.\n\nЧто должно быть на странице:\n- <section> с <h2> «Десерты», связанный с заголовком через aria-labelledby;\n- в нём <details>, закрытый по умолчанию, с <summary> «Аллергены»;\n- внутри <details> список <ul> из трёх пунктов: молоко, яйца, орехи.",
    "lang": "html",
    "starter": "",
    "solution": "<section aria-labelledby=\"desserts\">\n  <h2 id=\"desserts\">Десерты</h2>\n  <details>\n    <summary>Аллергены</summary>\n    <ul>\n      <li>молоко</li>\n      <li>яйца</li>\n      <li>орехи</li>\n    </ul>\n  </details>\n</section>",
    "method": "details работает без скриптов и доступен с клавиатуры. Связь с заголовком даёт разделу название.",
    "tests": [
     {
      "check": "((h) => h?.textContent.trim() === 'Десерты' && h.id !== '' && h.closest('section')?.getAttribute('aria-labelledby') === h.id)(doc.querySelector('section h2'))",
      "label": "Раздел назван своим заголовком"
     },
     {
      "check": "((d) => d !== null && !d.open && d.querySelector('summary')?.textContent.trim() === 'Аллергены')(doc.querySelector('section details'))",
      "label": "Закрытый блок «Аллергены»"
     },
     {
      "check": "[...doc.querySelectorAll('details ul > li')].map(l => l.textContent.trim()).join() === 'молоко,яйца,орехи'",
      "label": "Три аллергена в списке"
     }
    ]
   },
   {
    "q": "Сверстайте форму бронирования.\n\nЧто должно быть на странице:\n- форма методом post на адрес /booking;\n- поля с именами: name (text), phone (tel), date (date), time (time), guests (number);\n- все пять полей обязательны и подписаны через <label>;\n- время с 08:00 до 21:00 с шагом 1800 секунд, гостей от 1 до 8;\n- кнопка отправки «Забронировать».",
    "lang": "html",
    "starter": "",
    "solution": "<form action=\"/booking\" method=\"post\">\n  <p><label for=\"name\">Имя</label>\n  <input type=\"text\" id=\"name\" name=\"name\" autocomplete=\"name\" required></p>\n  <p><label for=\"phone\">Телефон</label>\n  <input type=\"tel\" id=\"phone\" name=\"phone\" autocomplete=\"tel\" required></p>\n  <p><label for=\"date\">Дата</label>\n  <input type=\"date\" id=\"date\" name=\"date\" required></p>\n  <p><label for=\"time\">Время</label>\n  <input type=\"time\" id=\"time\" name=\"time\" min=\"08:00\" max=\"21:00\" step=\"1800\" required></p>\n  <p><label for=\"guests\">Гостей</label>\n  <input type=\"number\" id=\"guests\" name=\"guests\" min=\"1\" max=\"8\" required></p>\n  <button type=\"submit\">Забронировать</button>\n</form>",
    "method": "Правильные типы дают нужную клавиатуру на телефоне и проверку без скриптов. Шаг времени задаётся в секундах: 1800 — это полчаса.",
    "tests": [
     {
      "check": "((f) => f?.method === 'post' && f.getAttribute('action') === '/booking' && f.querySelector('button')?.type === 'submit' && f.querySelector('button').textContent.trim() === 'Забронировать')(doc.querySelector('form'))",
      "label": "Форма и кнопка"
     },
     {
      "check": "Object.entries({name: 'text', phone: 'tel', date: 'date', time: 'time', guests: 'number'}).every(([n, t]) => { const e = doc.querySelector(`form [name=\"${n}\"]`); return e?.type === t && e.required && e.labels.length > 0 && e.labels[0].textContent.trim() !== ''; })",
      "label": "Пять обязательных подписанных полей нужных типов"
     },
     {
      "check": "((t, g) => t?.min === '08:00' && t.max === '21:00' && t.step === '1800' && g?.min === '1' && g.max === '8')(doc.querySelector('[name=\"time\"]'), doc.querySelector('[name=\"guests\"]'))",
      "label": "Границы времени и гостей"
     }
    ]
   },
   {
    "q": "Сделайте подвал с контактами.\n\nЧто должно быть на странице:\n- <footer> с <address>, в котором адрес «ул. Зелёная, 5»;\n- в <address> телефон-ссылка на tel:+79000000000;\n- часы работы двумя элементами <time> с datetime 08:00 и 22:00.",
    "lang": "html",
    "starter": "",
    "solution": "<footer>\n  <address>\n    ул. Зелёная, 5<br>\n    <a href=\"tel:+79000000000\">+7 900 000-00-00</a>\n  </address>\n  <p>Ежедневно с <time datetime=\"08:00\">8:00</time> до <time datetime=\"22:00\">22:00</time></p>\n</footer>",
    "method": "В адресе ссылки телефон пишут без пробелов и скобок, а видимый текст — так, как удобно читать.",
    "tests": [
     {
      "check": "doc.querySelector('footer address')?.textContent.includes('ул. Зелёная, 5')",
      "label": "Адрес в подвале"
     },
     {
      "check": "doc.querySelector('footer address a[href=\"tel:+79000000000\"]')?.textContent.trim().length > 0",
      "label": "Телефон — ссылка"
     },
     {
      "check": "[...doc.querySelectorAll('footer time')].map(t => t.getAttribute('datetime')).join() === '08:00,22:00'",
      "label": "Часы работы в time"
     }
    ]
   },
   {
    "q": "Заполните <head> страницы меню.\n\nЧто должно быть на странице:\n- title «Меню и цены — кофейня «Зерно»»;\n- непустое описание (description);\n- canonical на https://zerno.example/menu.html;\n- Open Graph: og:title, og:description, og:url и og:image; адрес картинки полный, начинается с https://.",
    "lang": "html",
    "starter": "",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n  <head>\n    <meta charset=\"UTF-8\">\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n    <title>Меню и цены — кофейня «Зерно»</title>\n    <meta name=\"description\" content=\"Кофе, чай и десерты с ценами. Эспрессо от 150 рублей, свежая выпечка каждое утро.\">\n    <link rel=\"canonical\" href=\"https://zerno.example/menu.html\">\n    <meta property=\"og:title\" content=\"Меню кофейни «Зерно»\">\n    <meta property=\"og:description\" content=\"Кофе, чай и десерты с ценами.\">\n    <meta property=\"og:url\" content=\"https://zerno.example/menu.html\">\n    <meta property=\"og:image\" content=\"https://zerno.example/img/hall.jpg\">\n  </head>\n  <body>\n    <h1>Меню</h1>\n  </body>\n</html>",
    "method": "Title и описание видны в поиске, Open Graph — в мессенджерах. Адреса в них полные: чужой сайт не знает, относительно чего считать короткий путь.",
    "tests": [
     {
      "check": "doc.title === 'Меню и цены — кофейня «Зерно»' && doc.querySelector('meta[name=\"description\"]')?.content.trim().length > 0",
      "label": "Title и описание"
     },
     {
      "check": "doc.querySelector('head link[rel=\"canonical\"]')?.getAttribute('href') === 'https://zerno.example/menu.html'",
      "label": "Канонический адрес"
     },
     {
      "check": "['title', 'description', 'url', 'image'].every(p => doc.querySelector(`meta[property=\"og:${p}\"]`)?.content.trim().length > 0) && doc.querySelector('meta[property=\"og:image\"]').content.startsWith('https://')",
      "label": "Четыре свойства Open Graph"
     }
    ]
   },
   {
    "q": "Опишите кофейню для поисковиков структурированными данными.\n\nЧто должно быть на странице:\n- <script> с типом application/ld+json и правильным JSON;\n- @context https://schema.org, @type CafeOrCoffeeShop, name «Зерно», telephone +7-900-000-00-00;\n- address — объект с @type PostalAddress, addressLocality «Казань» и streetAddress «ул. Зелёная, 5».",
    "lang": "html",
    "starter": "",
    "solution": "<script type=\"application/ld+json\">\n{\n  \"@context\": \"https://schema.org\",\n  \"@type\": \"CafeOrCoffeeShop\",\n  \"name\": \"Зерно\",\n  \"telephone\": \"+7-900-000-00-00\",\n  \"address\": {\n    \"@type\": \"PostalAddress\",\n    \"addressLocality\": \"Казань\",\n    \"streetAddress\": \"ул. Зелёная, 5\"\n  }\n}\n</script>",
    "method": "В JSON только двойные кавычки, и после последнего свойства запятой нет. Одна ошибка — и поисковик не прочитает ничего.",
    "tests": [
     {
      "check": "typeof JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent) === 'object'",
      "label": "JSON читается без ошибок"
     },
     {
      "check": "((d) => d['@context'] === 'https://schema.org' && d['@type'] === 'CafeOrCoffeeShop' && d.name === 'Зерно' && d.telephone === '+7-900-000-00-00')(JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent))",
      "label": "Название, тип и телефон"
     },
     {
      "check": "((a) => a['@type'] === 'PostalAddress' && a.addressLocality === 'Казань' && a.streetAddress === 'ул. Зелёная, 5')(JSON.parse(doc.querySelector('script[type=\"application/ld+json\"]').textContent).address)",
      "label": "Адрес"
     }
    ]
   },
   {
    "q": "Соберите главную страницу целиком. Это итоговая работа курса.\n\nЧто должно быть на странице:\n- полный документ: язык ru, кодировка, viewport, непустые title и description;\n- ссылка на #main, <header> с <nav> из трёх ссылок (index.html, menu.html, booking.html), у index.html aria-current=\"page\";\n- <main id=\"main\"> с единственным <h1>, картинкой с alt, width и height, ссылкой на booking.html и хотя бы двумя <section> с <h2>;\n- <footer> с <address> и телефоном-ссылкой;\n- все id уникальны, уровни заголовков без пропусков.",
    "lang": "html",
    "starter": "",
    "solution": "<!DOCTYPE html>\n<html lang=\"ru\">\n  <head>\n    <meta charset=\"UTF-8\">\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n    <title>Кофейня «Зерно» в Казани</title>\n    <meta name=\"description\" content=\"Кофе своей обжарки и свежая выпечка на улице Зелёной.\">\n  </head>\n  <body>\n    <a href=\"#main\">Перейти к содержимому</a>\n    <header>\n      <nav aria-label=\"Главное меню\">\n        <ul>\n          <li><a href=\"index.html\" aria-current=\"page\">Главная</a></li>\n          <li><a href=\"menu.html\">Меню</a></li>\n          <li><a href=\"booking.html\">Бронь</a></li>\n        </ul>\n      </nav>\n    </header>\n    <main id=\"main\">\n      <h1>Кофейня «Зерно»</h1>\n      <p>Обжариваем кофе сами и печём булочки каждое утро.</p>\n      <img src=\"img/hall.jpg\" alt=\"Светлый зал с деревянными столами\" width=\"800\" height=\"450\" fetchpriority=\"high\">\n      <p><a href=\"booking.html\">Забронировать столик</a></p>\n      <section aria-labelledby=\"why\">\n        <h2 id=\"why\">Почему к нам</h2>\n        <ul>\n          <li>Своя обжарка</li>\n          <li>Свежая выпечка</li>\n        </ul>\n      </section>\n      <section aria-labelledby=\"hours\">\n        <h2 id=\"hours\">Часы работы</h2>\n        <p>Ежедневно с <time datetime=\"08:00\">8:00</time> до <time datetime=\"22:00\">22:00</time></p>\n      </section>\n    </main>\n    <footer>\n      <address>\n        ул. Зелёная, 5<br>\n        <a href=\"tel:+79000000000\">+7 900 000-00-00</a>\n      </address>\n    </footer>\n  </body>\n</html>",
    "method": "Здесь собран почти весь курс. Сохраните страницу: добавив к ней меню и бронь из прошлых задач, вы получите готовый сайт для портфолио.",
    "tests": [
     {
      "check": "doc.doctype !== null && doc.documentElement.lang === 'ru' && doc.querySelector('meta[charset]') !== null && doc.querySelector('meta[name=\"viewport\"]') !== null && doc.title.trim() !== '' && doc.querySelector('meta[name=\"description\"]')?.content.trim().length > 0 && doc.querySelector('a[href=\"#main\"]') !== null && [...doc.querySelectorAll('header nav a')].map(a => a.getAttribute('href')).join() === 'index.html,menu.html,booking.html' && doc.querySelector('nav a[aria-current=\"page\"]')?.getAttribute('href') === 'index.html' && doc.querySelector('footer address a[href^=\"tel:\"]') !== null",
      "label": "Документ, шапка и подвал"
     },
     {
      "check": "((m) => m !== null && doc.querySelectorAll('h1').length === 1 && m.querySelector('h1') !== null && [...m.querySelectorAll('img')].length > 0 && [...m.querySelectorAll('img')].every(i => i.alt.trim() !== '' && i.hasAttribute('width') && i.hasAttribute('height')) && m.querySelector('a[href=\"booking.html\"]') !== null && [...m.querySelectorAll('section')].filter(s => s.querySelector('h2')).length >= 2)(doc.querySelector('main#main'))",
      "label": "Содержимое main"
     },
     {
      "check": "((ids, hs) => ids.length > 0 && new Set(ids).size === ids.length && hs[0] === 1 && hs.every((h, i) => i === 0 || h - hs[i - 1] <= 1))([...doc.querySelectorAll('[id]')].map(e => e.id), [...doc.querySelectorAll('h1, h2, h3, h4, h5, h6')].map(h => Number(h.localName[1])))",
      "label": "Уникальные id и порядок заголовков"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "С чего начинают проект сайта?",
    "o": [
     "С выбора цветов",
     "С вопроса, кто придёт и что ему нужно",
     "С анимации",
     "С покупки рекламы"
    ],
    "a": 1,
    "e": "Из ответов вырастают страницы и порядок блоков."
   },
   {
    "q": "Как называют файл главной страницы?",
    "o": [
     "main.html",
     "home page.html",
     "index.html",
     "Главная.html"
    ],
    "a": 2,
    "e": "Сервер отдаёт index.html, когда в адресе нет имени файла."
   },
   {
    "q": "Что меняют при копировании каркаса на новую страницу?",
    "o": [
     "Только картинки",
     "Весь подвал",
     "Ничего",
     "title, описание, содержимое main и место aria-current"
    ],
    "a": 3,
    "e": "Забытый aria-current — самая частая ошибка копирования."
   },
   {
    "q": "Чем разметить меню с объёмом и ценой?",
    "o": [
     "Абзацами с пробелами",
     "Таблицей",
     "Одной картинкой",
     "Заголовками"
    ],
    "a": 1,
    "e": "Это данные со строками и столбцами."
   },
   {
    "q": "Каким методом отправить форму брони?",
    "o": [
     "get",
     "dialog",
     "post",
     "link"
    ],
    "a": 2,
    "e": "В форме личные данные, и отправка создаёт бронь."
   },
   {
    "q": "Что HTML не может проверить в форме брони?",
    "o": [
     "Заполнено ли имя",
     "Число гостей от 1 до 8",
     "Свободен ли столик",
     "Границы времени"
    ],
    "a": 2,
    "e": "Это знает только сервер."
   },
   {
    "q": "Нужен ли loading=\"lazy\" главному фото вверху страницы?",
    "o": [
     "Да, всегда",
     "Нет, оно видно сразу",
     "Да, если есть alt",
     "Только на компьютере"
    ],
    "a": 1,
    "e": "Откладывают картинки, до которых нужно прокрутить."
   },
   {
    "q": "Каким тегом сделать «Забронировать столик», если это переход на другую страницу?",
    "o": [
     "<button>",
     "<input>",
     "<a>",
     "<summary>"
    ],
    "a": 2,
    "e": "Переход — ссылка, действие на странице — кнопка."
   },
   {
    "q": "Когда лучше добавлять стили?",
    "o": [
     "До разметки",
     "После публикации",
     "Вместо разметки",
     "Когда разметка готова и проверена"
    ],
    "a": 3,
    "e": "Исправлять структуру готового сайта дороже."
   },
   {
    "q": "Какая проверка полезнее всего после публикации?",
    "o": [
     "Перечитать код ещё раз",
     "Дать сайт другому человеку и посмотреть, где он запнётся",
     "Посчитать теги",
     "Сменить название файлов"
    ],
    "a": 1,
    "e": "Чужой взгляд находит то, к чему вы привыкли."
   }
  ]
 }
]);
