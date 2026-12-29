addLessons("html", [
 {
  "id": "html-4-2",
  "body": "## От простых таблиц к сложным\nМы умеем делать шапку, подвал, подписи и объединять ячейки. Но расписание недели или сравнение тарифов часто требует объединять сразу и строки, и столбцы. Именно здесь таблицы «разваливаются»: появляются лишние ячейки, а данные съезжают. В этом уроке научимся строить любую таблицу по плану.\n\n## Сначала план, потом код\nГлавный секрет: сложную таблицу **не пишут сразу**. Сначала рисуют сетку на бумаге:\n- нарисуйте все строки и столбцы, как будто объединений нет;\n- пронумеруйте столбцы;\n- обведите объединённые ячейки;\n- пишите код построчно: в строке указываются только ячейки, которые в ней **начинаются**.\n\nПример: расписание, где «Математика» идёт два урока подряд, а в пятницу весь день экскурсия.\n```text\n        | Пн          | Вт      | Пт\n1 урок  | Математика  | Чтение  | Экскурсия\n2 урок  |   (та же)   | Музыка  |  (та же)\n```\nВо второй строке начинаются только две ячейки: заголовок «2 урок» и «Музыка». Остальные места уже заняты сверху:\n```html\n<table>\n  <caption>Расписание</caption>\n  <thead>\n    <tr><td></td><th scope=\"col\">Пн</th><th scope=\"col\">Вт</th><th scope=\"col\">Пт</th></tr>\n  </thead>\n  <tbody>\n    <tr>\n      <th scope=\"row\">1 урок</th>\n      <td rowspan=\"2\">Математика</td>\n      <td>Чтение</td>\n      <td rowspan=\"2\">Экскурсия</td>\n    </tr>\n    <tr>\n      <th scope=\"row\">2 урок</th>\n      <td>Музыка</td>\n    </tr>\n  </tbody>\n</table>\n```\n\n### Проверка сложением\nДля **каждой строки** сложите: `colspan` её ячеек (обычная ячейка — 1) плюс число мест, занятых сверху. Сумма должна быть одинаковой во всех строках.\n- Строка «1 урок»: 1 + 1 + 1 + 1 = 4.\n- Строка «2 урок»: 1 + 1 своих и 2 занятых сверху = 4.\n\nЕсли где-то получилось 3 или 5 — ищите ошибку в этой строке.\n\n## colspan и rowspan у одной ячейки\nЯчейка может занимать прямоугольник: и вниз, и вправо.\n```html\n<table>\n  <tr><td colspan=\"2\" rowspan=\"2\">Большая</td><td>1</td></tr>\n  <tr><td>2</td></tr>\n  <tr><td>3</td><td>4</td><td>5</td></tr>\n</table>\n```\n«Большая» занимает 2 столбца и 2 строки. Во второй строке осталась одна ячейка, в третьей — три.\n\nДва ограничения:\n- `rowspan` не может выйти за пределы своей группы (`<thead>`, `<tbody>`): браузер обрежет его по границе;\n- объединённые ячейки не должны **накладываться** друг на друга.\n\n## Несколько tbody: разделы таблицы\nВ одной таблице может быть несколько `<tbody>`. Каждый — отдельный раздел со своим заголовком:\n```html\n<table>\n  <caption>Меню</caption>\n  <thead>\n    <tr><th scope=\"col\">Напиток</th><th scope=\"col\">Цена</th></tr>\n  </thead>\n  <tbody>\n    <tr><th colspan=\"2\" scope=\"rowgroup\">Чай</th></tr>\n    <tr><th scope=\"row\">Зелёный</th><td>200 ₽</td></tr>\n    <tr><th scope=\"row\">Чёрный</th><td>180 ₽</td></tr>\n  </tbody>\n  <tbody>\n    <tr><th colspan=\"2\" scope=\"rowgroup\">Кофе</th></tr>\n    <tr><th scope=\"row\">Латте</th><td>250 ₽</td></tr>\n  </tbody>\n</table>\n```\n\n## scope для групп\nАтрибут `scope` говорит, к чему относится заголовок:\n- `col` — к своему столбцу;\n- `row` — к своей строке;\n- `colgroup` — к группе столбцов, над которыми он стоит;\n- `rowgroup` — ко всем строкам своего `<tbody>`.\n\n`colgroup` нужен в двухуровневой шапке:\n```html\n<table>\n  <caption>Продажи, шт.</caption>\n  <colgroup></colgroup>\n  <colgroup span=\"2\"></colgroup>\n  <colgroup span=\"2\"></colgroup>\n  <thead>\n    <tr>\n      <td rowspan=\"2\"></td>\n      <th colspan=\"2\" scope=\"colgroup\">2025</th>\n      <th colspan=\"2\" scope=\"colgroup\">2026</th>\n    </tr>\n    <tr>\n      <th scope=\"col\">Лето</th><th scope=\"col\">Зима</th>\n      <th scope=\"col\">Лето</th><th scope=\"col\">Зима</th>\n    </tr>\n  </thead>\n  <tbody>\n    <tr><th scope=\"row\">Чай</th><td>40</td><td>90</td><td>55</td><td>120</td></tr>\n  </tbody>\n</table>\n```\nЭлементы `<colgroup>` в начале описывают, как сгруппированы столбцы: сначала один, потом по два. Диктор прочитает ячейку 120 так: «2026, Зима, Чай, 120».\n\n## headers и id: прямая связь\nЕсли таблица настолько запутана, что `scope` не справляется, ячейку можно связать с заголовками напрямую. Заголовкам дают `id`, а в `headers` ячейки перечисляют их через пробел:\n```html\n<tr>\n  <th id=\"tea\">Чай</th>\n  <td headers=\"y2026 winter tea\">120</td>\n</tr>\n```\nЭто трудоёмко, и ошибиться легко. Поэтому сначала спросите себя: нельзя ли **разбить** таблицу на две простые? Почти всегда можно, и читателю станет легче.\n\n## Пустые ячейки\n- Пустой угол слева вверху — это `<td></td>`, а не `<th>`: заголовок без текста путает диктора.\n- Если данных нет, пишите «—» или «нет данных». Пустую ячейку легко принять за ошибку.\n- Ячейку нельзя просто пропустить: строка станет короче, и всё съедет влево.\n\n## Широкая таблица на телефоне\nТаблица из десяти столбцов не помещается на узком экране и растягивает всю страницу. Самое простое решение — обернуть таблицу в блок с прокруткой:\n```html\n<div role=\"region\" aria-label=\"Цены по месяцам\" tabindex=\"0\" style=\"overflow-x: auto\">\n  <table>...</table>\n</div>\n```\n- `overflow-x: auto` — это CSS: «если не помещается, добавь горизонтальную прокрутку». Стили мы изучим позже, пока используйте строку как готовый рецепт;\n- `tabindex=\"0\"` позволяет дойти до блока клавишей Tab и прокручивать его стрелками;\n- `role=\"region\"` и `aria-label` сообщают диктору, что это за область.\n\nПодумайте и о содержании: возможно, половина столбцов на самом деле не нужна.\n\n## Числа в таблице\n- Единицу измерения вынесите в заголовок: «Цена, ₽» вместо «₽» в каждой ячейке.\n- Используйте одинаковое число знаков после запятой: 1,50 и 2,00, а не 1,5 и 2.\n- Большие числа разбивайте неразрывным пробелом: `1&nbsp;250&nbsp;000`.\n- Итоги кладите в `<tfoot>`.\n\n## Когда таблица не нужна\nПроверьте вопросом: «есть ли смысл и у строк, и у столбцов?»\n- Один столбец — это список.\n- Пары «имя — значение» — это `<dl>`.\n- Расположить блоки рядом — это задача CSS. Двадцать лет назад целые сайты верстали таблицами; сейчас так делают только в письмах электронной почты.\n\n## Типичные ошибки\n- Код пишут сразу, без плана, и подбирают `rowspan` наугад.\n- Под ячейкой с `rowspan` оставлена лишняя пустая ячейка.\n- `colspan` больше, чем столбцов в таблице: появляются невидимые «хвосты».\n- `rowspan` тянется из `<thead>` в `<tbody>`: браузер обрежет его по границе группы.\n- У заголовков нет `scope`, и диктор читает числа без пояснений.\n- Подпись таблицы сделана обычным абзацем вместо `<caption>`.\n\n> Если таблица сломалась, временно поставьте ей атрибут border=\"1\": рамки покажут, где съехали ячейки. Это устаревший атрибут, перед публикацией его убирают.",
  "tasks": [
   {
    "q": "Сделайте таблицу, где одна ячейка занимает два столбца и две строки сразу.\n\nЧто должно быть на странице:\n- таблица из трёх строк;\n- первая строка: ячейка «Большая» (2 столбца на 2 строки) и ячейка «1»;\n- вторая строка: только ячейка «2»;\n- третья строка: ячейки «3», «4», «5».",
    "lang": "html",
    "starter": "",
    "solution": "<table>\n  <tr><td colspan=\"2\" rowspan=\"2\">Большая</td><td>1</td></tr>\n  <tr><td>2</td></tr>\n  <tr><td>3</td><td>4</td><td>5</td></tr>\n</table>",
    "method": "Во второй строке два места уже заняты большой ячейкой, поэтому пишем только одну. Проверка сложением: 2+1, 2 занятых +1, 1+1+1 — везде три.",
    "tests": [
     {
      "check": "doc.querySelector('td')?.textContent.trim() === 'Большая' && doc.querySelector('td').colSpan === 2 && doc.querySelector('td').rowSpan === 2",
      "label": "Большая ячейка 2 на 2"
     },
     {
      "check": "[...doc.querySelectorAll('tr')].map(r => r.cells.length).join() === '2,1,3'",
      "label": "В строках 2, 1 и 3 ячейки"
     },
     {
      "check": "[...doc.querySelectorAll('td')].map(c => c.textContent.trim()).join() === 'Большая,1,2,3,4,5'",
      "label": "Содержимое ячеек верное"
     }
    ]
   },
   {
    "q": "В стартовом коде лишняя ячейка: вторая строка шире первой. Найдите её проверкой сложением и удалите.\n\nЧто должно быть на странице:\n- «Математика» занимает две строки;\n- в первой строке ячейки «1 урок», «Математика», «Чтение»;\n- во второй строке только «2 урок» и «Музыка».",
    "lang": "html",
    "starter": "<table>\n  <tr><th scope=\"row\">1 урок</th><td rowspan=\"2\">Математика</td><td>Чтение</td></tr>\n  <tr><th scope=\"row\">2 урок</th><td></td><td>Музыка</td></tr>\n</table>",
    "solution": "<table>\n  <tr><th scope=\"row\">1 урок</th><td rowspan=\"2\">Математика</td><td>Чтение</td></tr>\n  <tr><th scope=\"row\">2 урок</th><td>Музыка</td></tr>\n</table>",
    "method": "Первая строка: 1+1+1 = 3. Вторая: одно место занято сверху и три своих ячейки — 4. Пустая ячейка лишняя: место под «Математикой» уже занято.",
    "tests": [
     {
      "check": "[...doc.querySelectorAll('td')].find(c => c.textContent.trim() === 'Математика')?.rowSpan === 2",
      "label": "«Математика» занимает две строки"
     },
     {
      "check": "doc.querySelectorAll('tr')[0]?.cells.length === 3",
      "label": "Первая строка из трёх ячеек"
     },
     {
      "check": "[...(doc.querySelectorAll('tr')[1]?.cells || [])].map(c => c.textContent.trim()).join() === '2 урок,Музыка'",
      "label": "Во второй строке только «2 урок» и «Музыка»"
     }
    ]
   },
   {
    "q": "Разделите меню на два раздела.\n\nЧто должно быть на странице:\n- таблица с двумя <tbody>;\n- первая строка каждого <tbody> — заголовок раздела <th> на два столбца со scope, равным rowgroup: «Чай» и «Кофе»;\n- после заголовка в каждом разделе минимум одна строка из двух ячеек (название и цена).",
    "lang": "html",
    "starter": "",
    "solution": "<table>\n  <caption>Меню</caption>\n  <tbody>\n    <tr><th colspan=\"2\" scope=\"rowgroup\">Чай</th></tr>\n    <tr><th scope=\"row\">Зелёный</th><td>200 ₽</td></tr>\n  </tbody>\n  <tbody>\n    <tr><th colspan=\"2\" scope=\"rowgroup\">Кофе</th></tr>\n    <tr><th scope=\"row\">Латте</th><td>250 ₽</td></tr>\n  </tbody>\n</table>",
    "method": "Каждый раздел — свой <tbody>. scope=\"rowgroup\" связывает заголовок со всеми строками этого раздела.",
    "tests": [
     {
      "check": "doc.querySelectorAll('table > tbody').length === 2",
      "label": "В таблице два tbody"
     },
     {
      "check": "[...doc.querySelectorAll('tbody > tr:first-child > th[scope=\"rowgroup\"]')].map(h => h.textContent.trim() + h.colSpan).join() === 'Чай2,Кофе2'",
      "label": "Заголовки разделов на два столбца"
     },
     {
      "check": "doc.querySelectorAll('tbody').length === 2 && [...doc.querySelectorAll('tbody')].every(b => b.rows.length >= 2 && b.rows[1].cells.length === 2)",
      "label": "В каждом разделе есть строка из двух ячеек"
     }
    ]
   },
   {
    "q": "Сверстайте двухуровневую шапку продаж за два года.\n\nЧто должно быть на странице:\n- в <thead> две строки;\n- первая строка: пустая ячейка <td> на две строки, затем заголовки «2025» и «2026», каждый на два столбца, со scope, равным colgroup;\n- вторая строка: «Лето», «Зима», «Лето», «Зима» со scope, равным col;\n- в <tbody> одна строка: заголовок «Чай» и четыре числа.",
    "lang": "html",
    "starter": "",
    "solution": "<table>\n  <thead>\n    <tr>\n      <td rowspan=\"2\"></td>\n      <th colspan=\"2\" scope=\"colgroup\">2025</th>\n      <th colspan=\"2\" scope=\"colgroup\">2026</th>\n    </tr>\n    <tr>\n      <th scope=\"col\">Лето</th><th scope=\"col\">Зима</th>\n      <th scope=\"col\">Лето</th><th scope=\"col\">Зима</th>\n    </tr>\n  </thead>\n  <tbody>\n    <tr><th scope=\"row\">Чай</th><td>40</td><td>90</td><td>55</td><td>120</td></tr>\n  </tbody>\n</table>",
    "method": "Угол занимает обе строки шапки, поэтому во второй строке всего четыре ячейки. В каждой строке по пять мест: 1+2+2, 1 занятое +4, 1+4.",
    "tests": [
     {
      "check": "doc.querySelector('thead tr td')?.rowSpan === 2 && [...doc.querySelectorAll('thead tr:first-child th[scope=\"colgroup\"]')].map(h => h.textContent.trim() + ':' + h.colSpan).join() === '2025:2,2026:2'",
      "label": "Первая строка шапки: угол и два года"
     },
     {
      "check": "[...doc.querySelectorAll('thead tr:nth-child(2) th[scope=\"col\"]')].map(h => h.textContent.trim()).join() === 'Лето,Зима,Лето,Зима'",
      "label": "Вторая строка: четыре сезона"
     },
     {
      "check": "doc.querySelector('tbody th[scope=\"row\"]')?.textContent.trim() === 'Чай' && [...doc.querySelectorAll('tbody td')].length === 4 && [...doc.querySelectorAll('tbody td')].every(c => /^\\d+$/.test(c.textContent.trim()))",
      "label": "Строка данных: «Чай» и четыре числа"
     }
    ]
   },
   {
    "q": "Свяжите ячейку с заголовками напрямую.\n\nЧто должно быть на странице:\n- заголовок столбца <th> «Зима» с id, равным winter;\n- заголовок строки <th> «Чай» с id, равным tea;\n- ячейка <td> «120», в атрибуте headers которой указаны оба id: winter и tea.",
    "lang": "html",
    "starter": "",
    "solution": "<table>\n  <tr><td></td><th id=\"winter\">Зима</th></tr>\n  <tr><th id=\"tea\">Чай</th><td headers=\"winter tea\">120</td></tr>\n</table>",
    "method": "В headers перечисляют id заголовков через пробел. Способ нужен только очень запутанным таблицам: в простых хватает scope.",
    "tests": [
     {
      "check": "doc.querySelector('th#winter')?.textContent.trim() === 'Зима'",
      "label": "Заголовок «Зима» с id winter"
     },
     {
      "check": "doc.querySelector('th#tea')?.textContent.trim() === 'Чай'",
      "label": "Заголовок «Чай» с id tea"
     },
     {
      "check": "((c) => c?.textContent.trim() === '120' && c.getAttribute('headers').trim().split(/\\s+/).sort().join() === 'tea,winter')(doc.querySelector('td[headers]'))",
      "label": "Ячейка 120 связана с обоими"
     }
    ]
   },
   {
    "q": "Сделайте широкую таблицу прокручиваемой на телефоне, не теряя доступности.\n\nЧто должно быть на странице:\n- таблица из стартового кода лежит внутри <div>;\n- у <div> role, равная region, непустой aria-label и tabindex, равный 0;\n- в атрибуте style у <div> указано overflow-x: auto.",
    "lang": "html",
    "starter": "<table>\n  <tr><th>Янв</th><th>Фев</th><th>Мар</th><th>Апр</th><th>Май</th><th>Июн</th></tr>\n  <tr><td>10</td><td>12</td><td>9</td><td>15</td><td>18</td><td>20</td></tr>\n</table>",
    "solution": "<div role=\"region\" aria-label=\"Продажи по месяцам\" tabindex=\"0\" style=\"overflow-x: auto\">\n  <table>\n    <tr><th>Янв</th><th>Фев</th><th>Мар</th><th>Апр</th><th>Май</th><th>Июн</th></tr>\n    <tr><td>10</td><td>12</td><td>9</td><td>15</td><td>18</td><td>20</td></tr>\n  </table>\n</div>",
    "method": "Прокручивается обёртка, а не вся страница. tabindex=\"0\" пускает в неё клавишу Tab, а role и aria-label объясняют диктору, куда он попал.",
    "tests": [
     {
      "check": "doc.querySelector('div > table') !== null && doc.querySelectorAll('div td').length === 6",
      "label": "Таблица внутри блока, все ячейки целы"
     },
     {
      "check": "doc.querySelector('div')?.getAttribute('role') === 'region' && doc.querySelector('div').getAttribute('aria-label')?.trim().length > 0 && doc.querySelector('div').getAttribute('tabindex') === '0'",
      "label": "Роль, имя и доступ с клавиатуры"
     },
     {
      "check": "doc.querySelector('div')?.style.overflowX === 'auto'",
      "label": "Включена горизонтальная прокрутка"
     }
    ]
   },
   {
    "q": "Приведите числа в порядок: единицы измерения перенесите в заголовок.\n\nЧто должно быть на странице:\n- заголовки столбцов: «Товар» и «Цена, ₽»;\n- в ячейках цены только числа с двумя знаками после запятой: 1,50 и 2,00;\n- значка ₽ в <td> нет.",
    "lang": "html",
    "starter": "<table>\n  <tr><th scope=\"col\">Товар</th><th scope=\"col\">Цена</th></tr>\n  <tr><td>Ручка</td><td>1,5 ₽</td></tr>\n  <tr><td>Тетрадь</td><td>2 ₽</td></tr>\n</table>",
    "solution": "<table>\n  <tr><th scope=\"col\">Товар</th><th scope=\"col\">Цена, ₽</th></tr>\n  <tr><td>Ручка</td><td>1,50</td></tr>\n  <tr><td>Тетрадь</td><td>2,00</td></tr>\n</table>",
    "method": "Единица, общая для столбца, пишется один раз, в шапке. Одинаковое число знаков помогает сравнивать цены взглядом.",
    "tests": [
     {
      "check": "[...doc.querySelectorAll('th')].map(h => h.textContent.trim().replace(/\\s/g, ' ')).join('|') === 'Товар|Цена, ₽'",
      "label": "Заголовки «Товар» и «Цена, ₽»"
     },
     {
      "check": "[...doc.querySelectorAll('tr td:nth-child(2)')].map(c => c.textContent.trim()).join('|') === '1,50|2,00'",
      "label": "Цены 1,50 и 2,00"
     },
     {
      "check": "doc.querySelectorAll('td').length === 4 && [...doc.querySelectorAll('td')].every(c => !c.textContent.includes('₽'))",
      "label": "В ячейках нет знака ₽"
     }
    ]
   },
   {
    "q": "Здесь таблица не нужна: это пары «имя — значение». Замените её списком описаний.\n\nЧто должно быть на странице:\n- элемент <dl> с терминами «Вес» и «Цвет» и описаниями «1 кг» и «Белый»;\n- таблицы на странице нет.",
    "lang": "html",
    "starter": "<table>\n  <tr><td>Вес</td><td>1 кг</td></tr>\n  <tr><td>Цвет</td><td>Белый</td></tr>\n</table>",
    "solution": "<dl>\n  <dt>Вес</dt>\n  <dd>1 кг</dd>\n  <dt>Цвет</dt>\n  <dd>Белый</dd>\n</dl>",
    "method": "В такой «таблице» столбцы не имеют собственных заголовков: это просто имя и значение. Для этого есть <dl>.",
    "tests": [
     {
      "check": "[...doc.querySelectorAll('dl dt')].map(t => t.textContent.trim()).join() === 'Вес,Цвет'",
      "label": "Термины «Вес» и «Цвет»"
     },
     {
      "check": "[...doc.querySelectorAll('dl dd')].map(t => t.textContent.trim().replace(/\\u00a0/g, ' ')).join() === '1 кг,Белый'",
      "label": "Описания «1 кг» и «Белый»"
     },
     {
      "check": "doc.querySelector('dl') !== null && doc.querySelector('table') === null",
      "label": "Таблицы нет"
     }
    ]
   },
   {
    "q": "Сверстайте расписание на два дня с большой переменой посередине.\n\nЧто должно быть на странице:\n- <thead> с пустой ячейкой <td> и заголовками «Пн» и «Вт»;\n- в <tbody> три строки: «1 урок» (два предмета), «Перемена» и «2 урок» (два предмета);\n- в строке «Перемена» заголовок строки и одна ячейка <td> «Обед» на два столбца.",
    "lang": "html",
    "starter": "",
    "solution": "<table>\n  <thead>\n    <tr><td></td><th scope=\"col\">Пн</th><th scope=\"col\">Вт</th></tr>\n  </thead>\n  <tbody>\n    <tr><th scope=\"row\">1 урок</th><td>Математика</td><td>Чтение</td></tr>\n    <tr><th scope=\"row\">Перемена</th><td colspan=\"2\">Обед</td></tr>\n    <tr><th scope=\"row\">2 урок</th><td>Музыка</td><td>Спорт</td></tr>\n  </tbody>\n</table>",
    "method": "«Обед» общий для обоих дней, поэтому одна ячейка занимает два столбца. В каждой строке три места: 1+1+1, 1+2, 1+1+1.",
    "tests": [
     {
      "check": "doc.querySelector('thead td')?.textContent.trim() === '' && [...doc.querySelectorAll('thead th')].map(h => h.textContent.trim()).join() === 'Пн,Вт'",
      "label": "Шапка с днями"
     },
     {
      "check": "[...doc.querySelectorAll('tbody tr > th')].map(h => h.textContent.trim()).join() === '1 урок,Перемена,2 урок'",
      "label": "Заголовки трёх строк"
     },
     {
      "check": "doc.querySelectorAll('tbody tr')[1]?.cells.length === 2 && doc.querySelector('tbody td[colspan=\"2\"]')?.textContent.trim() === 'Обед' && [0, 2].every(i => doc.querySelectorAll('tbody tr')[i]?.cells.length === 3)",
      "label": "«Обед» занимает два столбца, в уроках по два предмета"
     }
    ]
   },
   {
    "q": "Соберите таблицу сравнения тарифов со всеми изученными приёмами.\n\nЧто должно быть на странице:\n- подпись <caption> «Тарифы»;\n- <thead>: пустая ячейка <td>, «Старт» и «Про» (scope, равный col);\n- <tbody>: строка «Цена, ₽» с двумя числами; строка «Хранилище», где «10 ГБ» и «100 ГБ»; строка «Поддержка» с одной ячейкой «Круглосуточно» на два столбца;\n- <tfoot>: строка с заголовком «Итог» и двумя непустыми ячейками;\n- у всех заголовков строк scope, равный row.",
    "lang": "html",
    "starter": "",
    "solution": "<table>\n  <caption>Тарифы</caption>\n  <thead>\n    <tr><td></td><th scope=\"col\">Старт</th><th scope=\"col\">Про</th></tr>\n  </thead>\n  <tbody>\n    <tr><th scope=\"row\">Цена, ₽</th><td>0</td><td>500</td></tr>\n    <tr><th scope=\"row\">Хранилище</th><td>10 ГБ</td><td>100 ГБ</td></tr>\n    <tr><th scope=\"row\">Поддержка</th><td colspan=\"2\">Круглосуточно</td></tr>\n  </tbody>\n  <tfoot>\n    <tr><th scope=\"row\">Итог</th><td>Для себя</td><td>Для команды</td></tr>\n  </tfoot>\n</table>",
    "method": "План: три столбца, пять строк. Объединена только ячейка поддержки. Подпись стоит сразу после <table>, итог — в <tfoot>.",
    "tests": [
     {
      "check": "doc.querySelector('table > caption')?.textContent.trim() === 'Тарифы' && [...doc.querySelectorAll('thead th[scope=\"col\"]')].map(h => h.textContent.trim()).join() === 'Старт,Про' && doc.querySelector('thead td') !== null",
      "label": "Подпись и шапка"
     },
     {
      "check": "[...doc.querySelectorAll('tbody th[scope=\"row\"]')].map(h => h.textContent.trim().replace(/\\s/g, ' ')).join('|') === 'Цена, ₽|Хранилище|Поддержка' && doc.querySelector('tbody td[colspan=\"2\"]')?.textContent.trim() === 'Круглосуточно'",
      "label": "Три строки в tbody, поддержка общая"
     },
     {
      "check": "doc.querySelector('tfoot th[scope=\"row\"]')?.textContent.trim() === 'Итог' && doc.querySelectorAll('tfoot td').length === 2 && [...doc.querySelectorAll('tfoot td')].every(c => c.textContent.trim())",
      "label": "Итог в tfoot"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "С чего начинают сложную таблицу?",
    "o": [
     "С атрибутов border",
     "С подвала",
     "С рисунка сетки и пометки объединённых ячеек",
     "С самой длинной строки"
    ],
    "a": 2,
    "e": "По плану видно, какие ячейки начинаются в каждой строке."
   },
   {
    "q": "Ячейка с rowspan=\"3\" стоит в первой строке. Что писать на её месте во второй?",
    "o": [
     "Ничего: место уже занято",
     "Пустой <td>",
     "Такой же <td rowspan=\"3\">",
     "<td rowspan=\"0\">"
    ],
    "a": 0,
    "e": "Лишняя ячейка сдвинет остальные вправо."
   },
   {
    "q": "В строке ячейки с colspan 2, 1 и 1. Сколько столбцов она занимает?",
    "o": [
     "3",
     "4",
     "2",
     "1"
    ],
    "a": 1,
    "e": "Складываем: 2 + 1 + 1."
   },
   {
    "q": "Какой scope нужен заголовку «2026» над двумя столбцами?",
    "o": [
     "col",
     "rowgroup",
     "colgroup",
     "row"
    ],
    "a": 2,
    "e": "colgroup связывает заголовок с группой столбцов под ним."
   },
   {
    "q": "Сколько <tbody> может быть в таблице?",
    "o": [
     "Только один",
     "Не больше двух",
     "Сколько угодно",
     "Столько же, сколько столбцов"
    ],
    "a": 2,
    "e": "Несколько <tbody> делят таблицу на разделы."
   },
   {
    "q": "Когда нужны headers и id?",
    "o": [
     "В каждой таблице",
     "Когда нет <caption>",
     "Когда таблица слишком запутана для scope",
     "Когда таблица шире экрана"
    ],
    "a": 2,
    "e": "Чаще лучше разбить такую таблицу на две простые."
   },
   {
    "q": "Что поставить в левый верхний угол, если текста там нет?",
    "o": [
     "<th></th>",
     "<td></td>",
     "Ничего, пропустить ячейку",
     "<tr></tr>"
    ],
    "a": 1,
    "e": "Пустой заголовок сбивает диктора, а пропуск сдвинет строку."
   },
   {
    "q": "Зачем обёртке таблицы tabindex=\"0\"?",
    "o": [
     "Чтобы таблица загрузилась первой",
     "Чтобы её можно было прокручивать с клавиатуры",
     "Чтобы спрятать таблицу на телефоне",
     "Чтобы пронумеровать строки"
    ],
    "a": 1,
    "e": "Блок получает фокус, и стрелки прокручивают его."
   },
   {
    "q": "Где лучше указать единицу измерения?",
    "o": [
     "В каждой ячейке",
     "В имени файла",
     "В атрибуте title таблицы",
     "В заголовке столбца"
    ],
    "a": 3,
    "e": "Тогда в ячейках остаются только числа, и их легко сравнивать."
   },
   {
    "q": "Для чего таблицы использовать не стоит?",
    "o": [
     "Для расписания",
     "Для расположения блоков страницы рядом",
     "Для сравнения тарифов",
     "Для отчёта о продажах"
    ],
    "a": 1,
    "e": "Раскладка — задача CSS, а таблица нужна для данных со строками и столбцами."
   }
  ]
 },
 {
  "id": "html-5-2",
  "body": "## Один элемент — двадцать обликов\nЭлемент `<input>` меняется до неузнаваемости в зависимости от атрибута `type`: это и строка, и календарь, и ползунок, и выбор файла. Правильный тип даёт сразу три выгоды:\n- телефон показывает **нужную клавиатуру**;\n- браузер **проверяет** данные;\n- человек получает удобный инструмент вместо пустой строки.\n\nВ этом уроке разберём все типы, которых мы ещё не касались подробно.\n\n## Текстовые типы\n- `text` — обычная строка, значение по умолчанию;\n- `password` — символы скрыты точками. Это защита только от чужих глаз: данные не шифруются;\n- `email` — адрес почты, на телефоне клавиатура с `@`, браузер проверяет формат;\n- `url` — адрес сайта, обязательно со схемой: `https://…`;\n- `tel` — телефон, цифровая клавиатура. Формат **не проверяется**: в разных странах он разный;\n- `search` — строка поиска, часто с крестиком для очистки.\n```html\n<label for=\"phone\">Телефон</label>\n<input type=\"tel\" id=\"phone\" name=\"phone\" placeholder=\"+998 90 123-45-67\">\n```\nАтрибут `multiple` у `email` разрешает несколько адресов через запятую.\n\n> Если браузер не знает тип, он покажет обычную строку. Поэтому новые типы использовать не страшно.\n\n## Числа: number и range\n### number — точное число\n```html\n<label for=\"qty\">Количество</label>\n<input type=\"number\" id=\"qty\" name=\"qty\" min=\"1\" max=\"10\" step=\"1\" value=\"1\">\n```\n- `min` и `max` — границы;\n- `step` — шаг. По умолчанию 1, поэтому дробные числа не пройдут проверку! Для цены пишут `step=\"0.01\"`, для любых дробей — `step=\"any\"`.\n\n`number` нужен для **количества**: того, что можно прибавлять. Номер карты, почтовый индекс и код из SMS — не числа, а строки цифр. Для них берут `type=\"text\"` с `inputmode=\"numeric\"`, иначе пропадут нули в начале, а колёсико мыши случайно изменит значение.\n\n### range — примерное значение\n```html\n<label for=\"volume\">Громкость</label>\n<input type=\"range\" id=\"volume\" name=\"volume\" min=\"0\" max=\"100\" step=\"5\" value=\"50\">\n```\nПолзунок хорош, когда важно «примерно». Само число он **не показывает**. По умолчанию границы от 0 до 100, начало — посередине.\n\n## Дата и время\nБраузер сам рисует календарь на языке пользователя:\n- `date` — дата;\n- `time` — время;\n- `datetime-local` — дата и время без часового пояса;\n- `month` — месяц и год;\n- `week` — неделя года.\n```html\n<label for=\"day\">Дата визита</label>\n<input type=\"date\" id=\"day\" name=\"day\" min=\"2026-03-01\" max=\"2026-03-31\" value=\"2026-03-10\">\n\n<label for=\"hour\">Время</label>\n<input type=\"time\" id=\"hour\" name=\"hour\" min=\"09:00\" max=\"18:00\">\n```\nЧеловек видит дату в привычном виде, например `10.03.2026`, но в атрибутах и при отправке формат всегда один: `ГГГГ-ММ-ДД`, время — `ЧЧ:ММ`, вместе — `2026-03-10T14:30`.\n\n`month` и `week` поддерживаются не везде: в части браузеров это обычная строка. Дату рождения удобнее вводить тремя полями или строкой: листать календарь на сорок лет назад утомительно.\n\n## Цвет: color\n```html\n<label for=\"theme\">Цвет обложки</label>\n<input type=\"color\" id=\"theme\" name=\"theme\" value=\"#2e8b57\">\n```\nОткрывает палитру. Значение — код из решётки и шести знаков: по два на красный, зелёный и синий. Пустым это поле не бывает: без `value` там чёрный `#000000`.\n\n## Файлы: file\n```html\n<label for=\"photo\">Фотография</label>\n<input type=\"file\" id=\"photo\" name=\"photo\" accept=\"image/*\">\n```\n- `accept` — какие файлы предлагать: `image/*` — любые картинки, `.pdf,.docx` — по расширению, `image/png` — точный тип;\n- `multiple` — можно выбрать несколько;\n- `capture=\"environment\"` — на телефоне сразу открыть основную камеру, `user` — фронтальную.\n\nПомните: `accept` лишь **подсказывает**, его легко обойти. Проверять файл обязан сервер. Задать файл заранее через `value` нельзя: иначе сайт мог бы украсть любой файл с компьютера. И чтобы файл действительно ушёл, форме нужны `method=\"post\"` и `enctype=\"multipart/form-data\"` — об этом через урок.\n\n## Скрытое поле: hidden\n```html\n<input type=\"hidden\" name=\"product_id\" value=\"1057\">\n```\nНа экране его нет, но данные отправятся вместе с формой. Так передают номер товара или источник заявки. Подпись не нужна. Это **не секретное** поле: значение видно в коде страницы, и посетитель может его изменить. Цену товара так передавать нельзя.\n\n## Кнопки как input\n`<input type=\"submit\">`, `reset`, `button` и `image` — старый способ делать кнопки. Сейчас удобнее `<button>`: внутрь можно положить значок и разметку. Кнопку `reset`, очищающую всю форму, лучше не ставить вовсе: её нажимают по ошибке и теряют всё введённое.\n\n## inputmode: клавиатура телефона\n`inputmode` меняет только клавиатуру, не добавляя проверок:\n- `numeric` — цифры;\n- `decimal` — цифры и разделитель дробей;\n- `tel`, `email`, `url`, `search` — соответствующие раскладки;\n- `none` — без клавиатуры.\n```html\n<label for=\"code\">Код из SMS</label>\n<input type=\"text\" id=\"code\" name=\"code\" inputmode=\"numeric\" maxlength=\"6\" autocomplete=\"one-time-code\">\n```\n`enterkeyhint` меняет надпись на клавише ввода: `search`, `send`, `next`, `done`.\n\n## autocomplete: автозаполнение\nБраузер помнит имя, адрес и пароли. Подскажите ему, что именно нужно:\n- `name`, `email`, `tel`;\n- `street-address`, `postal-code`, `country`;\n- `username`, `current-password` — для входа;\n- `new-password` — для регистрации: браузер предложит надёжный пароль;\n- `one-time-code` — код из SMS;\n- `cc-number` — номер карты;\n- `off` — не заполнять.\n```html\n<label for=\"mail\">Почта</label>\n<input type=\"email\" id=\"mail\" name=\"mail\" autocomplete=\"email\">\n```\nЭто экономит время всем, а людям с нарушениями памяти или моторики просто необходимо. Не выключайте автозаполнение без причины, особенно для паролей: менеджеры паролей делают вход безопаснее.\n\n## datalist: подсказки к полю\n`<datalist>` — список вариантов, но можно ввести и своё:\n```html\n<label for=\"city\">Город</label>\n<input type=\"text\" id=\"city\" name=\"city\" list=\"cities\">\n<datalist id=\"cities\">\n  <option value=\"Ташкент\">\n  <option value=\"Душанбе\">\n  <option value=\"Алматы\">\n</datalist>\n```\nПоле связано со списком через `list` и `id`. Работает и с числами, и с `range`: на ползунке появятся деления. Если своих вариантов быть не должно, берите `<select>`.\n\n## Шпаргалка: какой тип выбрать\n- Количество — `number`, оценка «примерно» — `range`.\n- Код, индекс, номер карты — `text` и `inputmode=\"numeric\"`.\n- День встречи — `date`, дата рождения — лучше строка.\n- Один вариант из 2–5 — `radio`, из большого списка — `select`.\n- Да или нет — `checkbox`.\n\n## Типичные ошибки\n- `type=\"number\"` для телефона или индекса.\n- Дата в `min` как `01.03.2026`: браузер её не поймёт.\n- `placeholder` вместо `<label>`.\n- `range` без показа выбранного числа, когда оно важно.\n- Нет `name`: поле не отправится.",
  "tasks": [
   {
    "q": "Сделайте поле для количества билетов.\n\nЧто должно быть на странице:\n- поле типа number с id и name, равными qty;\n- от 1 до 6, шаг 1, начальное значение 2;\n- подпись <label> «Количество билетов», связанная с полем.",
    "lang": "html",
    "starter": "",
    "solution": "<label for=\"qty\">Количество билетов</label>\n<input type=\"number\" id=\"qty\" name=\"qty\" min=\"1\" max=\"6\" step=\"1\" value=\"2\">",
    "method": "Количество — настоящее число: его можно увеличивать и уменьшать, поэтому подходит number. Границы задают min и max.",
    "tests": [
     {
      "check": "doc.querySelector('input#qty[name=\"qty\"]')?.type === 'number'",
      "label": "Поле number с id и name"
     },
     {
      "check": "doc.querySelector('#qty')?.min === '1' && doc.querySelector('#qty').max === '6' && doc.querySelector('#qty').getAttribute('value') === '2' && ['', '1'].includes(doc.querySelector('#qty').step)",
      "label": "Границы от 1 до 6, значение 2"
     },
     {
      "check": "doc.querySelector('#qty')?.labels[0]?.textContent.trim() === 'Количество билетов'",
      "label": "Подпись связана с полем"
     }
    ]
   },
   {
    "q": "Сделайте выбор даты и времени визита.\n\nЧто должно быть на странице:\n- поле даты с именем day: не раньше 1 марта 2026 и не позже 31 марта 2026;\n- поле времени с именем hour: с 09:00 до 18:00;\n- у каждого поля своя связанная подпись.",
    "lang": "html",
    "starter": "",
    "solution": "<label for=\"day\">Дата визита</label>\n<input type=\"date\" id=\"day\" name=\"day\" min=\"2026-03-01\" max=\"2026-03-31\">\n<label for=\"hour\">Время</label>\n<input type=\"time\" id=\"hour\" name=\"hour\" min=\"09:00\" max=\"18:00\">",
    "method": "В атрибутах дата всегда записана как ГГГГ-ММ-ДД, а время как ЧЧ:ММ, даже если на экране они выглядят по-другому.",
    "tests": [
     {
      "check": "doc.querySelector('[name=\"day\"]')?.type === 'date' && doc.querySelector('[name=\"day\"]').min === '2026-03-01' && doc.querySelector('[name=\"day\"]').max === '2026-03-31'",
      "label": "Поле даты с границами"
     },
     {
      "check": "doc.querySelector('[name=\"hour\"]')?.type === 'time' && doc.querySelector('[name=\"hour\"]').min === '09:00' && doc.querySelector('[name=\"hour\"]').max === '18:00'",
      "label": "Поле времени с границами"
     },
     {
      "check": "['day', 'hour'].every(n => doc.querySelector(`[name=\"${n}\"]`)?.labels[0]?.textContent.trim())",
      "label": "У обоих полей есть подписи"
     }
    ]
   },
   {
    "q": "Сделайте ползунок громкости.\n\nЧто должно быть на странице:\n- поле типа range с именем volume;\n- от 0 до 10, шаг 1, начальное значение 5;\n- связанная подпись «Громкость».",
    "lang": "html",
    "starter": "",
    "solution": "<label for=\"volume\">Громкость</label>\n<input type=\"range\" id=\"volume\" name=\"volume\" min=\"0\" max=\"10\" step=\"1\" value=\"5\">",
    "method": "Ползунок удобен для примерного значения. Максимум обязательно пишем сами: по умолчанию он равен 100.",
    "tests": [
     {
      "check": "doc.querySelector('[name=\"volume\"]')?.type === 'range'",
      "label": "Поле range с именем volume"
     },
     {
      "check": "doc.querySelector('[name=\"volume\"]')?.max === '10' && ['', '0'].includes(doc.querySelector('[name=\"volume\"]').min) && doc.querySelector('[name=\"volume\"]').value === '5'",
      "label": "От 0 до 10, значение 5"
     },
     {
      "check": "doc.querySelector('[name=\"volume\"]')?.labels[0]?.textContent.trim() === 'Громкость'",
      "label": "Подпись «Громкость» связана"
     }
    ]
   },
   {
    "q": "Добавьте загрузку нескольких фотографий.\n\nЧто должно быть на странице:\n- поле типа file с именем photos;\n- можно выбрать несколько файлов;\n- предлагаются любые изображения;\n- связанная подпись с непустым текстом.",
    "lang": "html",
    "starter": "",
    "solution": "<label for=\"photos\">Фотографии квартиры</label>\n<input type=\"file\" id=\"photos\" name=\"photos\" accept=\"image/*\" multiple>",
    "method": "accept=\"image/*\" фильтрует окно выбора, multiple разрешает отметить несколько файлов. Проверить файлы по-настоящему всё равно должен сервер.",
    "tests": [
     {
      "check": "doc.querySelector('[name=\"photos\"]')?.type === 'file'",
      "label": "Поле file с именем photos"
     },
     {
      "check": "doc.querySelector('[name=\"photos\"]')?.multiple === true && doc.querySelector('[name=\"photos\"]').accept.replace(/\\s/g, '') === 'image/*'",
      "label": "Несколько файлов, только изображения"
     },
     {
      "check": "doc.querySelector('[name=\"photos\"]')?.labels[0]?.textContent.trim().length > 0",
      "label": "Есть связанная подпись"
     }
    ]
   },
   {
    "q": "В стартовом коде почтовый индекс сделан числом, и нули в начале теряются. Исправьте.\n\nЧто должно быть на странице:\n- поле с именем zip типа text;\n- на телефоне открывается цифровая клавиатура (inputmode со значением numeric);\n- длина не больше 6 символов;\n- подпись «Индекс» по-прежнему связана с полем.",
    "lang": "html",
    "starter": "<label for=\"zip\">Индекс</label>\n<input type=\"number\" id=\"zip\" name=\"zip\">",
    "solution": "<label for=\"zip\">Индекс</label>\n<input type=\"text\" id=\"zip\" name=\"zip\" inputmode=\"numeric\" maxlength=\"6\">",
    "method": "Индекс — строка цифр, а не количество: складывать индексы бессмысленно. inputmode меняет только клавиатуру, maxlength ограничивает длину (у number он не работает).",
    "tests": [
     {
      "check": "doc.querySelector('[name=\"zip\"]')?.type === 'text'",
      "label": "Поле zip типа text"
     },
     {
      "check": "doc.querySelector('[name=\"zip\"]')?.getAttribute('inputmode') === 'numeric' && doc.querySelector('[name=\"zip\"]').maxLength === 6",
      "label": "Цифровая клавиатура и не больше 6 символов"
     },
     {
      "check": "doc.querySelector('[name=\"zip\"]')?.labels[0]?.textContent.trim() === 'Индекс'",
      "label": "Подпись «Индекс» связана"
     }
    ]
   },
   {
    "q": "Помогите браузеру заполнить форму регистрации.\n\nЧто должно быть на странице:\n- поле типа email с именем email и автозаполнением email;\n- поле типа tel с именем phone и автозаполнением tel;\n- поле типа password с именем password и автозаполнением new-password;\n- у всех полей связанные подписи.",
    "lang": "html",
    "starter": "",
    "solution": "<label for=\"email\">Почта</label>\n<input type=\"email\" id=\"email\" name=\"email\" autocomplete=\"email\">\n<label for=\"phone\">Телефон</label>\n<input type=\"tel\" id=\"phone\" name=\"phone\" autocomplete=\"tel\">\n<label for=\"password\">Придумайте пароль</label>\n<input type=\"password\" id=\"password\" name=\"password\" autocomplete=\"new-password\">",
    "method": "new-password говорит браузеру, что пароль ещё не создан, и он предложит надёжный. Для формы входа было бы current-password.",
    "tests": [
     {
      "check": "doc.querySelector('input[type=\"email\"][name=\"email\"]')?.getAttribute('autocomplete') === 'email' && doc.querySelector('input[type=\"tel\"][name=\"phone\"]')?.getAttribute('autocomplete') === 'tel'",
      "label": "Почта и телефон с правильными типами и автозаполнением"
     },
     {
      "check": "doc.querySelector('input[type=\"password\"][name=\"password\"]')?.getAttribute('autocomplete') === 'new-password'",
      "label": "Пароль с new-password"
     },
     {
      "check": "doc.querySelectorAll('input').length === 3 && [...doc.querySelectorAll('input')].every(i => i.labels[0]?.textContent.trim())",
      "label": "У всех полей подписи"
     }
    ]
   },
   {
    "q": "Сделайте поле города с подсказками, но с возможностью ввести свой вариант.\n\nЧто должно быть на странице:\n- текстовое поле с именем city и связанной подписью;\n- список <datalist> с вариантами Ташкент, Душанбе, Алматы;\n- поле связано со списком.",
    "lang": "html",
    "starter": "",
    "solution": "<label for=\"city\">Город</label>\n<input type=\"text\" id=\"city\" name=\"city\" list=\"cities\">\n<datalist id=\"cities\">\n  <option value=\"Ташкент\"></option>\n  <option value=\"Душанбе\"></option>\n  <option value=\"Алматы\"></option>\n</datalist>",
    "method": "В list пишут id списка. В отличие от <select>, человек может ввести город, которого в списке нет.",
    "tests": [
     {
      "check": "doc.querySelector('[name=\"city\"]')?.type === 'text' && doc.querySelector('[name=\"city\"]').labels[0]?.textContent.trim().length > 0",
      "label": "Текстовое поле city с подписью"
     },
     {
      "check": "doc.querySelector('datalist') !== null && doc.querySelector('[name=\"city\"]')?.list === doc.querySelector('datalist')",
      "label": "Поле связано с datalist"
     },
     {
      "check": "['Ташкент', 'Душанбе', 'Алматы'].every(c => [...doc.querySelectorAll('datalist option')].some(o => o.value === c)) && doc.querySelectorAll('datalist option').length === 3",
      "label": "Три города в списке"
     }
    ]
   },
   {
    "q": "Добавьте в форму заказа номер товара, который не виден посетителю.\n\nЧто должно быть на странице:\n- форма <form> со скрытым полем: имя product_id, значение 1057;\n- видимое поле цвета с именем color и начальным значением #2e8b57, со связанной подписью;\n- кнопка отправки с текстом «Заказать».",
    "lang": "html",
    "starter": "",
    "solution": "<form>\n  <input type=\"hidden\" name=\"product_id\" value=\"1057\">\n  <label for=\"color\">Цвет чехла</label>\n  <input type=\"color\" id=\"color\" name=\"color\" value=\"#2e8b57\">\n  <button type=\"submit\">Заказать</button>\n</form>",
    "method": "Скрытое поле уйдёт вместе с остальными, подпись ему не нужна. Но секретов в нём хранить нельзя: значение видно в коде.",
    "tests": [
     {
      "check": "doc.querySelector('form input[type=\"hidden\"][name=\"product_id\"]')?.value === '1057'",
      "label": "Скрытое поле с номером товара"
     },
     {
      "check": "doc.querySelector('form input[type=\"color\"][name=\"color\"]')?.getAttribute('value')?.toLowerCase() === '#2e8b57' && doc.querySelector('[name=\"color\"]').labels[0]?.textContent.trim().length > 0",
      "label": "Поле цвета с начальным значением и подписью"
     },
     {
      "check": "doc.querySelector('form button')?.textContent.trim() === 'Заказать' && doc.querySelector('form button').type === 'submit'",
      "label": "Кнопка «Заказать»"
     }
    ]
   },
   {
    "q": "Поле цены стартового кода не принимает копейки и начинается с даты в неверном формате. Исправьте оба поля.\n\nЧто должно быть на странице:\n- поле price типа number принимает числа с двумя знаками после запятой (шаг 0.01) и не меньше 0;\n- поле start типа date с начальным значением 5 апреля 2026 года в правильном формате;\n- подписи остались связанными.",
    "lang": "html",
    "starter": "<label for=\"price\">Цена</label>\n<input type=\"number\" id=\"price\" name=\"price\">\n<label for=\"start\">Начало акции</label>\n<input type=\"date\" id=\"start\" name=\"start\" value=\"05.04.2026\">",
    "solution": "<label for=\"price\">Цена</label>\n<input type=\"number\" id=\"price\" name=\"price\" min=\"0\" step=\"0.01\">\n<label for=\"start\">Начало акции</label>\n<input type=\"date\" id=\"start\" name=\"start\" value=\"2026-04-05\">",
    "method": "Шаг по умолчанию равен 1, поэтому 9,99 не прошло бы проверку. А дату браузер понимает только в виде год-месяц-день, иначе поле останется пустым.",
    "tests": [
     {
      "check": "doc.querySelector('[name=\"price\"]')?.type === 'number' && doc.querySelector('[name=\"price\"]').step === '0.01' && doc.querySelector('[name=\"price\"]').min === '0'",
      "label": "Цена: шаг 0.01, минимум 0"
     },
     {
      "check": "doc.querySelector('[name=\"start\"]')?.type === 'date' && doc.querySelector('[name=\"start\"]').value === '2026-04-05'",
      "label": "Дата понята браузером"
     },
     {
      "check": "['price', 'start'].every(n => doc.querySelector(`[name=\"${n}\"]`)?.labels.length === 1)",
      "label": "Подписи связаны"
     }
    ]
   },
   {
    "q": "Соберите форму записи к врачу, подобрав каждому полю правильный тип.\n\nЧто должно быть на странице:\n- все поля лежат внутри <form>, у каждого связанная подпись;\n- name: обычный текст, автозаполнение name;\n- phone: телефон;\n- date: дата;\n- pain: ползунок боли от 0 до 10;\n- code: код из SMS — текст, цифровая клавиатура, автозаполнение one-time-code;\n- кнопка отправки.",
    "lang": "html",
    "starter": "",
    "solution": "<form>\n  <label for=\"name\">Имя</label>\n  <input type=\"text\" id=\"name\" name=\"name\" autocomplete=\"name\">\n  <label for=\"phone\">Телефон</label>\n  <input type=\"tel\" id=\"phone\" name=\"phone\" autocomplete=\"tel\">\n  <label for=\"date\">День приёма</label>\n  <input type=\"date\" id=\"date\" name=\"date\">\n  <label for=\"pain\">Сила боли от 0 до 10</label>\n  <input type=\"range\" id=\"pain\" name=\"pain\" min=\"0\" max=\"10\">\n  <label for=\"code\">Код из SMS</label>\n  <input type=\"text\" id=\"code\" name=\"code\" inputmode=\"numeric\" autocomplete=\"one-time-code\">\n  <button type=\"submit\">Записаться</button>\n</form>",
    "method": "Имя и код — строки, телефон — tel, день — календарь, боль — примерная оценка. Код из SMS браузер телефона подставит сам благодаря one-time-code.",
    "tests": [
     {
      "check": "doc.querySelector('form [name=\"name\"]')?.type === 'text' && doc.querySelector('[name=\"name\"]').getAttribute('autocomplete') === 'name' && doc.querySelector('form [name=\"phone\"]')?.type === 'tel' && doc.querySelector('form [name=\"date\"]')?.type === 'date'",
      "label": "Имя, телефон и дата нужных типов"
     },
     {
      "check": "doc.querySelector('form [name=\"pain\"]')?.type === 'range' && doc.querySelector('[name=\"pain\"]').max === '10' && doc.querySelector('form [name=\"code\"]')?.type === 'text' && doc.querySelector('[name=\"code\"]').getAttribute('inputmode') === 'numeric' && doc.querySelector('[name=\"code\"]').getAttribute('autocomplete') === 'one-time-code'",
      "label": "Ползунок боли и код из SMS"
     },
     {
      "check": "doc.querySelectorAll('form input').length === 5 && [...doc.querySelectorAll('form input')].every(i => i.labels[0]?.textContent.trim()) && doc.querySelector('form button') !== null",
      "label": "У всех полей подписи, есть кнопка"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Какой тип подходит для почтового индекса 007123?",
    "o": [
     "number",
     "text с inputmode=\"numeric\"",
     "range",
     "tel"
    ],
    "a": 1,
    "e": "Индекс — строка цифр. У number нули в начале пропали бы."
   },
   {
    "q": "Почему поле number не принимает 9.99?",
    "o": [
     "number работает только с целыми",
     "Шаг по умолчанию равен 1",
     "Нужно написать type=\"decimal\"",
     "Число меньше 10"
    ],
    "a": 1,
    "e": "Укажите step=\"0.01\" или step=\"any\"."
   },
   {
    "q": "В каком формате пишут min у поля date?",
    "o": [
     "01.03.2026",
     "2026-03-01",
     "03/01/2026",
     "1 марта 2026"
    ],
    "a": 1,
    "e": "Формат всегда год-месяц-день, как бы дата ни выглядела на экране."
   },
   {
    "q": "Что проверяет браузер в поле type=\"tel\"?",
    "o": [
     "Ничего, только меняет клавиатуру",
     "Что номер существует",
     "Что в номере 11 цифр",
     "Что номер начинается с плюса"
    ],
    "a": 0,
    "e": "Форматы телефонов в мире слишком разные."
   },
   {
    "q": "Можно ли доверять атрибуту accept у поля file?",
    "o": [
     "Да, другие файлы выбрать нельзя",
     "Да, если указать .pdf",
     "Да, если форма отправляется через POST",
     "Нет, это подсказка, файл должен проверить сервер"
    ],
    "a": 3,
    "e": "В окне выбора можно переключиться на «Все файлы»."
   },
   {
    "q": "Посетитель видит скрытое поле type=\"hidden\"?",
    "o": [
     "На экране нет, но в коде страницы оно видно",
     "Да, серым цветом",
     "Нет, его нельзя узнать никак",
     "Только администратор"
    ],
    "a": 0,
    "e": "Поэтому секреты и цены в нём не хранят."
   },
   {
    "q": "Какое автозаполнение нужно полю пароля при регистрации?",
    "o": [
     "current-password",
     "password-new",
     "new-password",
     "off"
    ],
    "a": 2,
    "e": "Браузер предложит создать и сохранить надёжный пароль."
   },
   {
    "q": "Чем <datalist> отличается от <select>?",
    "o": [
     "Он работает только с числами",
     "Можно ввести значение, которого нет в списке",
     "Он обязателен для заполнения",
     "Он открывается в новой вкладке"
    ],
    "a": 1,
    "e": "<datalist> лишь подсказывает варианты."
   },
   {
    "q": "Какое значение у поля color, если value не указан?",
    "o": [
     "Пустая строка",
     "white",
     "#000000",
     "transparent"
    ],
    "a": 2,
    "e": "Поле цвета не бывает пустым, по умолчанию оно чёрное."
   },
   {
    "q": "Что делает inputmode=\"numeric\"?",
    "o": [
     "Показывает на телефоне цифровую клавиатуру",
     "Запрещает вводить буквы",
     "Превращает текст в число",
     "Ограничивает длину"
    ],
    "a": 0,
    "e": "Проверок inputmode не добавляет."
   }
  ]
 },
 {
  "id": "html-5-3",
  "body": "## Зачем проверять данные\nЛюди ошибаются: забывают поле, пропускают букву в адресе почты, вводят 200 лет вместо 20. Если узнать об ошибке сразу, её легко исправить. Если форма молча отправит неверные данные, заказ потеряется.\n\nБраузер умеет проверять поля сам, без единой строчки программы. Вы описываете **правила** атрибутами, а он при отправке находит первое неверное поле, ставит в него курсор и показывает сообщение на языке пользователя. Форма при этом **не отправляется**.\n\n## required — обязательное поле\n```html\n<form>\n  <label for=\"name\">Имя (обязательно)</label>\n  <input type=\"text\" id=\"name\" name=\"name\" required>\n  <button type=\"submit\">Отправить</button>\n</form>\n```\nЛогический атрибут `required` работает с `<input>`, `<select>` и `<textarea>`. Особенности:\n- у **флажка** означает «должен быть отмечен»: например, согласие с правилами;\n- у **радиокнопок** достаточно поставить его одной кнопке группы;\n- у `<select>` первый вариант делают пустым: `<option value=\"\">Выберите город</option>`, иначе проверять нечего.\n\nПробел считается заполнением: строка из одних пробелов пройдёт `required`.\n\n> Обозначьте обязательные поля словами или звёздочкой с пояснением. Человек должен знать о них до нажатия кнопки.\n\n## Длина текста: minlength и maxlength\n```html\n<label for=\"login\">Логин, от 3 до 20 символов</label>\n<input type=\"text\" id=\"login\" name=\"login\" minlength=\"3\" maxlength=\"20\" required>\n```\n- `maxlength` просто **не даёт** напечатать больше;\n- `minlength` проверяется при отправке, и **только если поле не пустое**. Чтобы запретить и пустое, добавьте `required`.\n\n## Границы чисел и дат: min, max, step\n```html\n<label for=\"age\">Возраст, от 18 до 99</label>\n<input type=\"number\" id=\"age\" name=\"age\" min=\"18\" max=\"99\" required>\n```\nРаботают с `number`, `range`, `date`, `time` и другими типами дат. `step` проверяет шаг: при `min=\"0\" step=\"5\"` пройдут 0, 5, 10, но не 7. Счёт шагов начинается с `min`.\n\n## Проверка через type\nТипы `email` и `url` сами проверяют формат:\n- `email`: есть `@`, а до и после неё — допустимые символы. Адрес `anna@mail` пройдёт: точка по стандарту не обязательна;\n- `url`: нужна схема, `https://example.com` пройдёт, а `example.com` — нет.\n\nСуществует ли такой ящик на самом деле, браузер не знает. Убедиться можно, только отправив письмо.\n\n## pattern: свой шаблон\nКогда готового типа нет, правило описывают **регулярным выражением** — шаблоном текста. Самые нужные обозначения:\n- `[0-9]` — одна любая цифра, `[a-z]` — строчная латинская буква, `[А-Яа-яЁё]` — любая русская буква;\n- `{4}` — ровно 4 раза, `{2,5}` — от 2 до 5 раз, `{3,}` — не меньше трёх;\n- `+` — один или больше раз;\n- `?` — ноль или один раз;\n- `|` — «или»;\n- `\\d` — короткая запись для любой цифры.\n```html\n<label for=\"pin\">Код из 4 цифр</label>\n<input type=\"text\" id=\"pin\" name=\"pin\" pattern=\"[0-9]{4}\" inputmode=\"numeric\"\n       title=\"Четыре цифры, например 0412\" required>\n```\nПрочитаем шаблон: «цифра, ровно четыре раза». Ещё примеры:\n- `[A-Z]{2}[0-9]{7}` — две заглавные латинские буквы и семь цифр: `AB1234567`;\n- `[a-z0-9-]{3,20}` — от 3 до 20 строчных букв, цифр или дефисов;\n- `[0-9]{5}|[0-9]{6}` — пять или шесть цифр.\n\nВажно:\n- шаблон должен совпасть **со всем** значением целиком;\n- пустое поле `pattern` не проверяет: нужен ещё `required`;\n- `title` обязателен по смыслу: браузер добавит его к сообщению. Без него человек увидит только «Введите данные в указанном формате» и не узнает, в каком;\n- `pattern` действует только на текстовые типы, но не на `number` и `<textarea>`.\n\nНе усложняйте. Шаблоны для имён почти всегда вредны: у людей бывают дефисы, апострофы и буквы, о которых вы не подумали.\n\n## Отключаем проверку\n### novalidate\nАтрибут `novalidate` у формы выключает проверку браузера полностью. Его ставят, когда проверяет скрипт со своими сообщениями.\n### formnovalidate\nТот же эффект, но только для **одной кнопки**. Удобно для черновика:\n```html\n<form>\n  <label for=\"title\">Заголовок</label>\n  <input type=\"text\" id=\"title\" name=\"title\" required>\n  <button type=\"submit\">Опубликовать</button>\n  <button type=\"submit\" formnovalidate>Сохранить черновик</button>\n</form>\n```\n\n## Как показать правила до ошибки\nЛучшая проверка — та, что не понадобилась. Напишите требования рядом с полем и свяжите их через `aria-describedby`: диктор прочитает подсказку вместе с подписью.\n```html\n<label for=\"pass\">Пароль</label>\n<input type=\"password\" id=\"pass\" name=\"pass\" minlength=\"8\"\n       aria-describedby=\"pass-hint\" autocomplete=\"new-password\" required>\n<p id=\"pass-hint\">Не меньше 8 символов.</p>\n```\n\n## Чуть-чуть о стилях\nБраузер знает состояние каждого поля, и CSS умеет им пользоваться. Для знакомства:\n- `:invalid` — поле с ошибкой, `:valid` — верное;\n- `:user-invalid` — ошибка, но только **после** того, как человек поработал с полем;\n- `:required` — обязательное.\n\n`:user-invalid` удобнее, чем `:invalid`: иначе пустая форма краснеет ещё до первой буквы. Как подключать стили, мы разберём в отдельном уроке. И не сообщайте об ошибке **только** цветом: его могут не различить, нужен ещё и текст.\n\n## Разбор: что увидит человек\nПроследим, как браузер проверит форму входа на курс:\n```html\n<form>\n  <label for=\"u-name\">Имя</label>\n  <input type=\"text\" id=\"u-name\" name=\"name\" minlength=\"2\" required>\n  <label for=\"u-mail\">Почта</label>\n  <input type=\"email\" id=\"u-mail\" name=\"email\" required>\n  <button type=\"submit\">Записаться</button>\n</form>\n```\n- Всё пусто, нажали кнопку. Курсор встал в «Имя», появилось «Заполните это поле».\n- Ввели «А». Теперь сообщение о длине: нужно не меньше двух символов.\n- Ввели «Анна», почта «anna.example.com». Браузер показывает: в адресе нет `@`.\n- Исправили на «anna@example.com». Ошибок нет, данные уходят на сервер.\n\nОбратите внимание: сообщения появляются **по одному**, сверху вниз. Поэтому располагайте поля в том порядке, в котором человек их заполняет.\n\n## Проверка в браузере — не защита\nЛюбой может открыть DevTools, удалить `required` и отправить что угодно. Или отправить данные вообще без вашей страницы, программой. Поэтому:\n- проверка в браузере — **удобство** для честного человека;\n- проверка на сервере — **обязательна**, и она повторяет все правила.\n\n## Типичные ошибки\n- `minlength` или `pattern` без `required`: пустое поле проходит.\n- `maxlength` у `type=\"number\"`: не работает, нужен `max`.\n- `pattern` без понятного `title`.\n- `<select required>` без пустого первого варианта.\n- Слишком строгий шаблон для имени или телефона.\n- `type=\"button\"` у кнопки: форма не отправляется, и проверка не запускается.",
  "tasks": [
   {
    "q": "Сделайте согласие с правилами обязательным.\n\nЧто должно быть на странице:\n- форма с флажком: имя agree, обязательный;\n- связанная подпись «Согласен с правилами»;\n- кнопка отправки.",
    "lang": "html",
    "starter": "",
    "solution": "<form>\n  <input type=\"checkbox\" id=\"agree\" name=\"agree\" required>\n  <label for=\"agree\">Согласен с правилами</label>\n  <button type=\"submit\">Продолжить</button>\n</form>",
    "method": "Для флажка required означает «должен быть отмечен». Без галочки браузер не отправит форму и покажет подсказку.",
    "tests": [
     {
      "check": "doc.querySelector('form input[type=\"checkbox\"][name=\"agree\"]')?.required === true",
      "label": "Обязательный флажок agree"
     },
     {
      "check": "doc.querySelector('[name=\"agree\"]')?.labels[0]?.textContent.trim() === 'Согласен с правилами'",
      "label": "Подпись связана"
     },
     {
      "check": "doc.querySelector('form')?.checkValidity() === false && doc.querySelector('form button')?.type === 'submit'",
      "label": "Форма не пройдёт проверку без галочки, есть кнопка отправки"
     }
    ]
   },
   {
    "q": "Ограничьте длину логина: от 3 до 20 символов, пустое поле недопустимо.\n\nЧто должно быть на странице:\n- текстовое поле с именем login и связанной подписью;\n- минимум 3 символа, максимум 20;\n- поле обязательное.",
    "lang": "html",
    "starter": "",
    "solution": "<label for=\"login\">Логин, от 3 до 20 символов</label>\n<input type=\"text\" id=\"login\" name=\"login\" minlength=\"3\" maxlength=\"20\" required>",
    "method": "minlength не проверяет пустое поле, поэтому без required логин можно было бы не вводить совсем. Требования указаны прямо в подписи.",
    "tests": [
     {
      "check": "doc.querySelector('input[name=\"login\"]')?.labels[0]?.textContent.trim().length > 0",
      "label": "Поле login с подписью"
     },
     {
      "check": "doc.querySelector('[name=\"login\"]')?.minLength === 3 && doc.querySelector('[name=\"login\"]').maxLength === 20",
      "label": "Длина от 3 до 20"
     },
     {
      "check": "doc.querySelector('[name=\"login\"]')?.required === true",
      "label": "Поле обязательное"
     }
    ]
   },
   {
    "q": "Сделайте поле для кода из четырёх цифр.\n\nЧто должно быть на странице:\n- поле типа text с именем pin и связанной подписью;\n- шаблон пропускает ровно четыре цифры (например, 0412) и не пропускает 123, 12345 и 12a4;\n- в title есть пояснение, поле обязательное.",
    "lang": "html",
    "starter": "",
    "solution": "<label for=\"pin\">Код из 4 цифр</label>\n<input type=\"text\" id=\"pin\" name=\"pin\" pattern=\"[0-9]{4}\" inputmode=\"numeric\" title=\"Четыре цифры, например 0412\" required>",
    "method": "[0-9] — одна цифра, {4} — ровно четыре раза. Шаблон сравнивается со всем значением, поэтому пять цифр не пройдут.",
    "tests": [
     {
      "check": "doc.querySelector('[name=\"pin\"]')?.type === 'text' && doc.querySelector('[name=\"pin\"]').required && doc.querySelector('[name=\"pin\"]').title.trim() !== '' && doc.querySelector('[name=\"pin\"]').labels.length > 0",
      "label": "Обязательное поле pin с подписью и title"
     },
     {
      "check": "((i) => { i.value = '0412'; return i.hasAttribute('pattern') && i.checkValidity(); })(doc.querySelector('[name=\"pin\"]'))",
      "label": "Шаблон пропускает 0412"
     },
     {
      "check": "((i) => ['123', '12345', '12a4'].every(v => { i.value = v; return i.validity.patternMismatch; }))(doc.querySelector('[name=\"pin\"]'))",
      "label": "Шаблон не пропускает 123, 12345 и 12a4"
     }
    ]
   },
   {
    "q": "Сделайте выбор города обязательным.\n\nЧто должно быть на странице:\n- <select> с именем city, обязательный, со связанной подписью;\n- первый вариант «Выберите город» с пустым значением;\n- ещё минимум два города с непустыми значениями.",
    "lang": "html",
    "starter": "",
    "solution": "<label for=\"city\">Город</label>\n<select id=\"city\" name=\"city\" required>\n  <option value=\"\">Выберите город</option>\n  <option value=\"tashkent\">Ташкент</option>\n  <option value=\"dushanbe\">Душанбе</option>\n</select>",
    "method": "Без пустого варианта первый город выбран сразу, и required ничего не проверяет: человек может даже не заметить это поле.",
    "tests": [
     {
      "check": "doc.querySelector('select[name=\"city\"]')?.required === true && doc.querySelector('select').labels.length > 0",
      "label": "Обязательный список с подписью"
     },
     {
      "check": "doc.querySelector('select')?.options[0]?.textContent.trim() === 'Выберите город' && doc.querySelector('select').options[0].getAttribute('value') === '' && doc.querySelector('select').checkValidity() === false",
      "label": "Первый вариант пустой, проверка не проходит"
     },
     {
      "check": "[...(doc.querySelector('select')?.options || [])].slice(1).filter(o => o.getAttribute('value')).length >= 2",
      "label": "Есть минимум два города"
     }
    ]
   },
   {
    "q": "Добавьте кнопку, которая сохраняет черновик без проверки полей.\n\nЧто должно быть на странице:\n- форма с обязательным полем title и его подписью (уже есть в стартовом коде);\n- кнопка «Опубликовать» с обычной проверкой;\n- кнопка отправки «Сохранить черновик», которая пропускает проверку.",
    "lang": "html",
    "starter": "<form>\n  <label for=\"title\">Заголовок</label>\n  <input type=\"text\" id=\"title\" name=\"title\" required>\n  <button type=\"submit\">Опубликовать</button>\n</form>",
    "solution": "<form>\n  <label for=\"title\">Заголовок</label>\n  <input type=\"text\" id=\"title\" name=\"title\" required>\n  <button type=\"submit\">Опубликовать</button>\n  <button type=\"submit\" formnovalidate>Сохранить черновик</button>\n</form>",
    "method": "formnovalidate действует только на свою кнопку. novalidate на форме отключил бы проверку и для публикации.",
    "tests": [
     {
      "check": "doc.querySelector('form [name=\"title\"]')?.required === true && !doc.querySelector('form').noValidate",
      "label": "Поле title осталось обязательным"
     },
     {
      "check": "[...doc.querySelectorAll('form button')].some(b => b.textContent.trim() === 'Опубликовать' && b.type === 'submit' && !b.formNoValidate)",
      "label": "«Опубликовать» проверяет форму"
     },
     {
      "check": "[...doc.querySelectorAll('form button')].some(b => b.textContent.trim() === 'Сохранить черновик' && b.type === 'submit' && b.formNoValidate)",
      "label": "«Сохранить черновик» пропускает проверку"
     }
    ]
   },
   {
    "q": "Опишите требования к паролю до того, как человек ошибётся.\n\nЧто должно быть на странице:\n- поле типа password с именем pass, минимум 8 символов, обязательное, со связанной подписью;\n- абзац с id, равным pass-hint, и непустым текстом;\n- поле связано с этим абзацем через aria-describedby.",
    "lang": "html",
    "starter": "",
    "solution": "<label for=\"pass\">Пароль</label>\n<input type=\"password\" id=\"pass\" name=\"pass\" minlength=\"8\" aria-describedby=\"pass-hint\" autocomplete=\"new-password\" required>\n<p id=\"pass-hint\">Не меньше 8 символов.</p>",
    "method": "Подсказка видна всем сразу, а aria-describedby велит диктору прочитать её после подписи поля.",
    "tests": [
     {
      "check": "doc.querySelector('[name=\"pass\"]')?.type === 'password' && doc.querySelector('[name=\"pass\"]').minLength === 8 && doc.querySelector('[name=\"pass\"]').required && doc.querySelector('[name=\"pass\"]').labels.length > 0",
      "label": "Поле пароля: минимум 8, обязательное, с подписью"
     },
     {
      "check": "doc.querySelector('p#pass-hint')?.textContent.trim().length > 0",
      "label": "Есть абзац-подсказка"
     },
     {
      "check": "doc.querySelector('[name=\"pass\"]')?.getAttribute('aria-describedby') === 'pass-hint'",
      "label": "Подсказка связана с полем"
     }
    ]
   },
   {
    "q": "Исправьте форму: возраст ограничен неправильным атрибутом, и пустые поля проходят проверку.\n\nЧто должно быть на странице:\n- поле age типа number: от 18 до 99, обязательное;\n- поле email с правильным типом, обязательное;\n- подписи остались связанными.",
    "lang": "html",
    "starter": "<form>\n  <label for=\"age\">Возраст</label>\n  <input type=\"number\" id=\"age\" name=\"age\" maxlength=\"2\">\n  <label for=\"email\">Почта</label>\n  <input type=\"text\" id=\"email\" name=\"email\">\n  <button type=\"submit\">Отправить</button>\n</form>",
    "solution": "<form>\n  <label for=\"age\">Возраст</label>\n  <input type=\"number\" id=\"age\" name=\"age\" min=\"18\" max=\"99\" required>\n  <label for=\"email\">Почта</label>\n  <input type=\"email\" id=\"email\" name=\"email\" required>\n  <button type=\"submit\">Отправить</button>\n</form>",
    "method": "maxlength на number не действует, границы задают min и max. Тип email добавляет проверку формата, а required запрещает оставить поле пустым.",
    "tests": [
     {
      "check": "((i) => i?.type === 'number' && i.min === '18' && i.max === '99' && i.required)(doc.querySelector('[name=\"age\"]'))",
      "label": "Возраст: от 18 до 99, обязательный"
     },
     {
      "check": "((i) => i?.type === 'email' && i.required)(doc.querySelector('[name=\"email\"]'))",
      "label": "Почта: тип email, обязательная"
     },
     {
      "check": "((a, e) => { e.value = 'anna@example.com'; a.value = '17'; const bad = doc.querySelector('form').checkValidity(); a.value = '30'; return !bad && doc.querySelector('form').checkValidity(); })(doc.querySelector('[name=\"age\"]'), doc.querySelector('[name=\"email\"]'))",
      "label": "Верные данные проходят, 17 лет — нет"
     }
    ]
   },
   {
    "q": "Сделайте обязательный выбор способа доставки радиокнопками.\n\nЧто должно быть на странице:\n- <fieldset> с непустой <legend>;\n- две радиокнопки с именем delivery и значениями courier и pickup, у каждой связанная подпись;\n- пока ничего не выбрано, проверка не проходит.",
    "lang": "html",
    "starter": "",
    "solution": "<form>\n  <fieldset>\n    <legend>Способ доставки</legend>\n    <input type=\"radio\" id=\"courier\" name=\"delivery\" value=\"courier\" required>\n    <label for=\"courier\">Курьер</label>\n    <input type=\"radio\" id=\"pickup\" name=\"delivery\" value=\"pickup\">\n    <label for=\"pickup\">Самовывоз</label>\n  </fieldset>\n  <button type=\"submit\">Дальше</button>\n</form>",
    "method": "Достаточно поставить required одной радиокнопке: правило действует на всю группу с этим именем.",
    "tests": [
     {
      "check": "doc.querySelector('fieldset > legend')?.textContent.trim().length > 0 && [...doc.querySelectorAll('fieldset input[type=\"radio\"][name=\"delivery\"]')].map(r => r.value).sort().join() === 'courier,pickup'",
      "label": "Группа с legend и двумя вариантами"
     },
     {
      "check": "doc.querySelectorAll('[name=\"delivery\"]').length === 2 && [...doc.querySelectorAll('[name=\"delivery\"]')].every(r => r.labels.length > 0 && !r.defaultChecked)",
      "label": "У каждой кнопки подпись, ничего не выбрано заранее"
     },
     {
      "check": "doc.querySelector('[name=\"delivery\"][required]') !== null && doc.querySelector('[name=\"delivery\"][required]').validity.valueMissing === true",
      "label": "Без выбора проверка не проходит"
     }
    ]
   },
   {
    "q": "Напишите шаблон для номера паспорта: две заглавные латинские буквы и семь цифр.\n\nЧто должно быть на странице:\n- обязательное текстовое поле с именем passport, подписью и пояснением в title;\n- значение AB1234567 проходит;\n- значения ab1234567, A1234567 и AB123456 не проходят.",
    "lang": "html",
    "starter": "",
    "solution": "<label for=\"passport\">Серия и номер паспорта</label>\n<input type=\"text\" id=\"passport\" name=\"passport\" pattern=\"[A-Z]{2}[0-9]{7}\" title=\"Две заглавные латинские буквы и 7 цифр, например AB1234567\" required>",
    "method": "Шаблон читается по частям: [A-Z]{2} — две заглавные буквы, [0-9]{7} — семь цифр. Диапазон A-Z не включает строчные буквы.",
    "tests": [
     {
      "check": "doc.querySelector('[name=\"passport\"]')?.required === true && doc.querySelector('[name=\"passport\"]').labels.length > 0 && doc.querySelector('[name=\"passport\"]').title.trim() !== ''",
      "label": "Обязательное поле с подписью и title"
     },
     {
      "check": "((i) => { i.value = 'AB1234567'; return i.hasAttribute('pattern') && i.checkValidity(); })(doc.querySelector('[name=\"passport\"]'))",
      "label": "AB1234567 проходит"
     },
     {
      "check": "((i) => ['ab1234567', 'A1234567', 'AB123456'].every(v => { i.value = v; return !i.checkValidity(); }))(doc.querySelector('[name=\"passport\"]'))",
      "label": "Неверные номера не проходят"
     }
    ]
   },
   {
    "q": "Соберите форму регистрации на курс с полной проверкой.\n\nЧто должно быть на странице:\n- все поля лежат внутри <form>, у каждого связанная подпись;\n- name: текст, обязательное, от 2 символов;\n- email: почта, обязательное;\n- age: число от 14 до 100, обязательное;\n- promo: необязательный промокод — ровно 5 заглавных латинских букв, с пояснением в title;\n- rules: обязательный флажок;\n- кнопка отправки.",
    "lang": "html",
    "starter": "",
    "solution": "<form>\n  <label for=\"name\">Имя</label>\n  <input type=\"text\" id=\"name\" name=\"name\" minlength=\"2\" autocomplete=\"name\" required>\n  <label for=\"email\">Почта</label>\n  <input type=\"email\" id=\"email\" name=\"email\" autocomplete=\"email\" required>\n  <label for=\"age\">Возраст, от 14 до 100</label>\n  <input type=\"number\" id=\"age\" name=\"age\" min=\"14\" max=\"100\" required>\n  <label for=\"promo\">Промокод, если есть</label>\n  <input type=\"text\" id=\"promo\" name=\"promo\" pattern=\"[A-Z]{5}\" title=\"Пять заглавных латинских букв\">\n  <input type=\"checkbox\" id=\"rules\" name=\"rules\" required>\n  <label for=\"rules\">Согласен с правилами</label>\n  <button type=\"submit\">Записаться</button>\n</form>",
    "method": "У промокода нет required: пустое поле пройдёт, а заполненное проверит шаблон. Остальные поля обязательны, и у каждого своё правило.",
    "tests": [
     {
      "check": "['name', 'email', 'age', 'rules'].every(n => doc.querySelector(`form [name=\"${n}\"]`)?.required && doc.querySelector(`[name=\"${n}\"]`).labels.length > 0) && doc.querySelector('[name=\"rules\"]').type === 'checkbox' && doc.querySelector('[name=\"name\"]').minLength === 2",
      "label": "Имя, почта, возраст и флажок обязательны, подписи есть"
     },
     {
      "check": "((i) => { const empty = i.checkValidity(); i.value = 'SALES'; const ok = i.checkValidity(); i.value = 'sale5'; const bad = i.checkValidity(); return empty && ok && !bad && i.title.trim() !== '' && i.labels.length > 0; })(doc.querySelector('[name=\"promo\"]'))",
      "label": "Промокод необязателен, но проверяется шаблоном"
     },
     {
      "check": "((f) => { const s = (n, v) => { f.querySelector(`[name=\"${n}\"]`).value = v; }; const empty = f.checkValidity(); s('name', 'Анна'); s('email', 'anna@example.com'); s('age', '13'); f.querySelector('[name=\"promo\"]').value = ''; f.querySelector('[name=\"rules\"]').checked = true; const young = f.checkValidity(); s('age', '20'); return !empty && !young && f.checkValidity() && f.querySelector('button').type === 'submit'; })(doc.querySelector('form'))",
      "label": "Форма принимает верные данные"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Поле с minlength=\"3\" без required оставили пустым. Что будет?",
    "o": [
     "Проверка не пройдёт",
     "Проверка пройдёт",
     "Браузер впишет три пробела",
     "Форма очистится"
    ],
    "a": 1,
    "e": "Правила длины и шаблона действуют только на заполненное поле."
   },
   {
    "q": "Что означает шаблон [0-9]{2,4}?",
    "o": [
     "Числа от 2 до 4",
     "Две цифры, потом 4",
     "От двух до четырёх цифр",
     "Ровно 24 цифры"
    ],
    "a": 2,
    "e": "В фигурных скобках — количество повторений."
   },
   {
    "q": "Какие значения пройдут при min=\"0\" step=\"5\"?",
    "o": [
     "1, 2, 3",
     "Только 5",
     "0, 3, 7",
     "0, 5, 10"
    ],
    "a": 3,
    "e": "Шаг отсчитывается от min."
   },
   {
    "q": "Почему к pattern добавляют title?",
    "o": [
     "Без него шаблон не работает",
     "Чтобы сообщение объяснило нужный формат",
     "Чтобы шаблон учитывал регистр",
     "Чтобы поле стало обязательным"
    ],
    "a": 1,
    "e": "Без пояснения человек увидит лишь общее «данные в указанном формате»."
   },
   {
    "q": "Что делает formnovalidate у кнопки?",
    "o": [
     "Проверяет форму без отправки",
     "Очищает поля",
     "Отправляет форму без проверки",
     "Отключает кнопку"
    ],
    "a": 2,
    "e": "Остальные кнопки продолжают проверять форму."
   },
   {
    "q": "Пройдёт ли адрес example.com в поле type=\"url\"?",
    "o": [
     "Да",
     "Да, если поле обязательное",
     "Нет, нужна схема, например https://",
     "Нет, нужна косая черта в конце"
    ],
    "a": 2,
    "e": "Браузер считает адресом только запись со схемой."
   },
   {
    "q": "Можно ли положиться только на проверку в браузере?",
    "o": [
     "Да, если есть required",
     "Нет, её легко обойти, нужна проверка на сервере",
     "Да, если использовать pattern",
     "Да, если отключить DevTools"
    ],
    "a": 1,
    "e": "Данные можно отправить и вовсе без вашей страницы."
   },
   {
    "q": "Как сделать обязательной группу радиокнопок?",
    "o": [
     "Поставить required на <fieldset>",
     "Поставить required на <legend>",
     "Поставить required хотя бы одной из них",
     "Это невозможно"
    ],
    "a": 2,
    "e": "Правило распространяется на все кнопки с тем же name."
   },
   {
    "q": "Зачем <select required> пустой первый вариант?",
    "o": [
     "Чтобы список стал короче",
     "Чтобы его можно было закрыть",
     "Это украшение",
     "Иначе первый вариант выбран сразу и проверять нечего"
    ],
    "a": 3,
    "e": "Значение value=\"\" считается незаполненным."
   },
   {
    "q": "Чем :user-invalid удобнее :invalid?",
    "o": [
     "Работает без CSS",
     "Срабатывает только после действий человека с полем",
     "Исправляет ошибку сам",
     "Действует только на пароли"
    ],
    "a": 1,
    "e": "Поэтому пустая форма не краснеет сразу после открытия."
   }
  ]
 },
 {
  "id": "html-5-4",
  "body": "## Куда уходят данные\nЧеловек заполнил поля и нажал кнопку. Что дальше? Браузер собирает данные в **запрос** и отправляет его на **сервер** — компьютер, где работает программа сайта. Программа сохраняет заказ и отвечает новой страницей. HTML отвечает только за первую часть: что, куда и как отправить. Программу для сервера пишут на Python, JavaScript и других языках.\n\n## action и method\n```html\n<form action=\"/search\" method=\"get\">\n  <label for=\"q\">Поиск</label>\n  <input type=\"search\" id=\"q\" name=\"q\">\n  <button type=\"submit\">Найти</button>\n</form>\n```\n- `action` — адрес, куда отправить. Без него данные уйдут на адрес текущей страницы;\n- `method` — способ отправки.\n\n### GET: данные в адресе\nПо умолчанию работает `get`: данные видны в адресной строке: `/search?q=tea`. Такой адрес можно сохранить в закладки и отправить другу. Подходит для **поиска и фильтров** — действий, которые ничего не меняют.\n\n### POST: данные внутри запроса\n```html\n<form action=\"/orders\" method=\"post\">\n```\nДанные не попадают в адрес и историю браузера. Подходит для всего, что **меняет** данные: заказ, регистрация, отзыв, вход. Но POST сам по себе **не шифрует**: защищает только адрес `https://`.\n\nПравило: «Можно ли безопасно повторить это десять раз?» Поиск — да, значит GET. Оплату — нет, значит POST.\n\n## Как браузер собирает данные\nИз каждого поля получается пара `имя=значение`:\n```text\nname=Anna&city=tashkent&topic=html&topic=css\n```\nПравила, которые нужно знать:\n- поле **без `name`** не отправляется;\n- неотмеченные флажки и радиокнопки **не отправляются вообще**;\n- отмеченный флажок без `value` отправляет слово `on`;\n- у списка отправляется `value` варианта, а если его нет — текст;\n- несколько флажков с одним именем дают несколько пар;\n- поле с `disabled` не отправляется, с `readonly` — отправляется;\n- `<label>` и обычный текст не отправляются никогда.\n\n## enctype: как упаковать данные\nДля POST есть три способа упаковки:\n- `application/x-www-form-urlencoded` — обычный, по умолчанию;\n- `multipart/form-data` — **обязателен для файлов**;\n- `text/plain` — только для отладки.\n```html\n<form action=\"/upload\" method=\"post\" enctype=\"multipart/form-data\">\n  <label for=\"doc\">Документ</label>\n  <input type=\"file\" id=\"doc\" name=\"doc\">\n  <button type=\"submit\">Загрузить</button>\n</form>\n```\nЕсли забыть `enctype`, вместо файла на сервер придёт только его имя. Это самая частая причина, почему «файл не загружается».\n\n## Несколько кнопок отправки\n### name и value у кнопки\nОтправляется только **нажатая** кнопка. По ней сервер поймёт, что делать:\n```html\n<button type=\"submit\" name=\"action\" value=\"save\">Сохранить</button>\n<button type=\"submit\" name=\"action\" value=\"delete\">Удалить</button>\n```\n### Свои настройки у кнопки\nКнопка может переопределить настройки формы:\n- `formaction` — другой адрес;\n- `formmethod` — другой способ;\n- `formtarget` — где открыть ответ;\n- `formnovalidate` — без проверки.\n```html\n<button type=\"submit\" formaction=\"/preview\" formtarget=\"_blank\">Предпросмотр</button>\n```\n\n### Клавиша Enter\nEnter в текстовом поле «нажимает» **первую** кнопку отправки в форме. Поэтому «Удалить» не должна стоять раньше «Сохранить».\n\nИ помните: у `<button>` внутри формы тип по умолчанию — `submit`. Кнопке, которая ничего не отправляет, обязательно пишите `type=\"button\"`.\n\n## Атрибут form: поле вне формы\nПоле или кнопка могут стоять где угодно, если указать `id` формы:\n```html\n<form id=\"order\" action=\"/orders\" method=\"post\">\n  <label for=\"item\">Товар</label>\n  <input type=\"text\" id=\"item\" name=\"item\">\n</form>\n<p>Проверьте данные перед отправкой.</p>\n<button type=\"submit\" form=\"order\">Заказать</button>\n```\nВкладывать форму в форму нельзя, и этот атрибут часто выручает.\n\n## disabled и readonly\n- `disabled` — выключено: не нажать, не дойти клавишей Tab, **не отправится**. Действует и на `<fieldset>` целиком — выключает все поля внутри;\n- `readonly` — только для чтения: можно выделить и скопировать, **отправится**. Работает лишь у текстовых полей и дат, но не у списков и флажков.\n```html\n<input type=\"text\" name=\"order_no\" value=\"A-1057\" readonly>\n<fieldset disabled>\n  <legend>Доставка</legend>\n  ...\n</fieldset>\n```\n\n## optgroup и multiple: большие списки\n`<optgroup>` делит варианты на группы:\n```html\n<label for=\"drink\">Напиток</label>\n<select id=\"drink\" name=\"drink\">\n  <optgroup label=\"Чай\">\n    <option value=\"green\">Зелёный</option>\n    <option value=\"black\">Чёрный</option>\n  </optgroup>\n  <optgroup label=\"Кофе\">\n    <option value=\"latte\">Латте</option>\n  </optgroup>\n</select>\n```\nНазвание группы пишут в `label`, выбрать саму группу нельзя. Атрибут `selected` отмечает вариант по умолчанию, `disabled` — недоступный.\n\n`multiple` разрешает выбрать несколько вариантов, `size` задаёт число видимых строк. Но чтобы выбрать несколько, нужно держать Ctrl, а об этом мало кто знает. Обычно лучше флажки.\n\n## output, progress и meter\nТри элемента, которые **показывают** значения:\n- `<output>` — результат вычисления. `for` перечисляет `id` полей, из которых он получен. Считает его скрипт;\n- `<progress>` — ход процесса: загружено 70%;\n- `<meter>` — показатель в известных границах: заполнение диска, оценка.\n```html\n<label for=\"load\">Загрузка файла</label>\n<progress id=\"load\" max=\"100\" value=\"70\">70%</progress>\n\n<label for=\"disk\">Диск заполнен</label>\n<meter id=\"disk\" min=\"0\" max=\"500\" low=\"300\" high=\"450\" optimum=\"100\" value=\"480\">480 из 500 ГБ</meter>\n```\n`<progress>` без `value` показывает бегущую полоску: «идёт работа, сколько осталось — неизвестно». У `<meter>` атрибуты `low`, `high` и `optimum` подсказывают, какие значения хорошие, и браузер меняет цвет шкалы.\n\nНе путайте: `<progress>` — процесс, который закончится, `<meter>` — измерение.\n\n## Проследим путь данных\nПосмотрим, что уйдёт на сервер из такой формы:\n```html\n<form action=\"/orders\" method=\"post\">\n  <input type=\"hidden\" name=\"product\" value=\"1057\">\n  <input type=\"text\" name=\"city\" value=\"Ташкент\">\n  <input type=\"text\" value=\"без имени\">\n  <input type=\"checkbox\" name=\"gift\" value=\"yes\" checked>\n  <input type=\"checkbox\" name=\"news\" value=\"yes\">\n  <button type=\"submit\" name=\"action\" value=\"buy\">Купить</button>\n</form>\n```\nПосле нажатия «Купить» отправится: `product=1057`, `city=Ташкент`, `gift=yes`, `action=buy`. Второе текстовое поле потерялось, потому что у него нет `name`, а флажок `news` не отмечен. Увидеть это можно самому: откройте DevTools, вкладку Network, отправьте форму и посмотрите раздел Payload у запроса.\n\n## Типичные ошибки\n- Нет `name`.\n- Пароль отправляется методом GET и остаётся в адресной строке.\n- Файл без `multipart/form-data`.\n- `disabled` там, где значение нужно серверу.\n- Кнопка «Показать пароль» без `type=\"button\"` отправляет форму.\n- Форма внутри формы.",
  "tasks": [
   {
    "q": "Сделайте форму поиска, результат которой можно сохранить в закладки.\n\nЧто должно быть на странице:\n- форма с адресом /search и методом get;\n- поле типа search с именем q и связанной подписью;\n- кнопка отправки «Найти».",
    "lang": "html",
    "starter": "",
    "solution": "<form action=\"/search\" method=\"get\">\n  <label for=\"q\">Поиск</label>\n  <input type=\"search\" id=\"q\" name=\"q\">\n  <button type=\"submit\">Найти</button>\n</form>",
    "method": "Поиск ничего не меняет на сервере, поэтому подходит GET: запрос окажется прямо в адресе, например /search?q=tea.",
    "tests": [
     {
      "check": "doc.querySelector('form')?.getAttribute('action') === '/search' && doc.querySelector('form').method === 'get'",
      "label": "Адрес /search и метод get"
     },
     {
      "check": "doc.querySelector('form input[type=\"search\"][name=\"q\"]')?.labels[0]?.textContent.trim().length > 0",
      "label": "Поле поиска с именем и подписью"
     },
     {
      "check": "doc.querySelector('form button')?.type === 'submit' && doc.querySelector('form button').textContent.trim() === 'Найти'",
      "label": "Кнопка «Найти» отправляет форму"
     }
    ]
   },
   {
    "q": "Файл из этой формы не доходит до сервера. Исправьте настройки отправки.\n\nЧто должно быть на странице:\n- форма с адресом /upload;\n- метод и способ упаковки, подходящие для файлов;\n- поле file с именем doc и подписью, как в стартовом коде.",
    "lang": "html",
    "starter": "<form action=\"/upload\">\n  <label for=\"doc\">Документ</label>\n  <input type=\"file\" id=\"doc\">\n  <button type=\"submit\">Загрузить</button>\n</form>",
    "solution": "<form action=\"/upload\" method=\"post\" enctype=\"multipart/form-data\">\n  <label for=\"doc\">Документ</label>\n  <input type=\"file\" id=\"doc\" name=\"doc\">\n  <button type=\"submit\">Загрузить</button>\n</form>",
    "method": "Здесь три ошибки: метод GET не передаёт содержимое файлов, нет multipart/form-data и у поля нет name, а без имени оно не отправляется.",
    "tests": [
     {
      "check": "doc.querySelector('form')?.method === 'post' && doc.querySelector('form').getAttribute('action') === '/upload'",
      "label": "Метод post"
     },
     {
      "check": "doc.querySelector('form')?.enctype === 'multipart/form-data'",
      "label": "Упаковка multipart/form-data"
     },
     {
      "check": "doc.querySelector('form input[type=\"file\"]')?.name === 'doc' && doc.querySelector('input[type=\"file\"]').labels.length > 0",
      "label": "У поля файла есть имя и подпись"
     }
    ]
   },
   {
    "q": "Сделайте две кнопки, по которым сервер поймёт, что делать с записью.\n\nЧто должно быть на странице:\n- форма с методом post;\n- первая кнопка отправки «Сохранить»: имя action, значение save;\n- вторая кнопка отправки «Удалить»: имя action, значение delete.",
    "lang": "html",
    "starter": "",
    "solution": "<form action=\"/notes/5\" method=\"post\">\n  <button type=\"submit\" name=\"action\" value=\"save\">Сохранить</button>\n  <button type=\"submit\" name=\"action\" value=\"delete\">Удалить</button>\n</form>",
    "method": "Отправится пара только той кнопки, которую нажали. «Сохранить» стоит первой: её «нажимает» клавиша Enter.",
    "tests": [
     {
      "check": "doc.querySelector('form')?.method === 'post' && doc.querySelectorAll('form button[type=\"submit\"], form button:not([type])').length === 2",
      "label": "Форма с методом post и двумя кнопками отправки"
     },
     {
      "check": "((b) => b?.textContent.trim() === 'Сохранить' && b.name === 'action' && b.value === 'save')(doc.querySelectorAll('form button')[0])",
      "label": "Первая — «Сохранить», action=save"
     },
     {
      "check": "((b) => b?.textContent.trim() === 'Удалить' && b.name === 'action' && b.value === 'delete')(doc.querySelectorAll('form button')[1])",
      "label": "Вторая — «Удалить», action=delete"
     }
    ]
   },
   {
    "q": "Кнопка отправки должна стоять после текста, вне формы. Свяжите её с формой.\n\nЧто должно быть на странице:\n- форма с id, равным order, и полем item внутри;\n- после формы абзац;\n- после абзаца, вне формы, кнопка отправки «Заказать», связанная с формой order.",
    "lang": "html",
    "starter": "<form id=\"order\" action=\"/orders\" method=\"post\">\n  <label for=\"item\">Товар</label>\n  <input type=\"text\" id=\"item\" name=\"item\">\n</form>\n<p>Проверьте данные перед отправкой.</p>\n<button type=\"submit\">Заказать</button>",
    "solution": "<form id=\"order\" action=\"/orders\" method=\"post\">\n  <label for=\"item\">Товар</label>\n  <input type=\"text\" id=\"item\" name=\"item\">\n</form>\n<p>Проверьте данные перед отправкой.</p>\n<button type=\"submit\" form=\"order\">Заказать</button>",
    "method": "Атрибут form хранит id формы. Без него кнопка вне <form> ничего бы не отправила.",
    "tests": [
     {
      "check": "doc.querySelector('form#order ~ p ~ button') !== null",
      "label": "Кнопка стоит вне формы, после абзаца"
     },
     {
      "check": "doc.querySelector('form#order ~ button')?.form?.id === 'order'",
      "label": "Кнопка связана с формой order"
     },
     {
      "check": "doc.querySelector('button')?.type === 'submit' && doc.querySelector('button').textContent.trim() === 'Заказать' && doc.querySelector('button').form !== null",
      "label": "Это кнопка отправки «Заказать»"
     }
    ]
   },
   {
    "q": "Номер заказа менять нельзя, но сервер должен его получить. Раздел доставки, наоборот, временно выключен целиком.\n\nЧто должно быть на странице:\n- поле order_no со значением A-1057: его нельзя изменить, но оно отправляется;\n- <fieldset> с <legend> «Доставка» и полем address внутри: вся группа выключена одним атрибутом;\n- у обоих полей связанные подписи.",
    "lang": "html",
    "starter": "<form action=\"/orders\" method=\"post\">\n  <label for=\"order_no\">Номер заказа</label>\n  <input type=\"text\" id=\"order_no\" name=\"order_no\" value=\"A-1057\" disabled>\n  <fieldset>\n    <legend>Доставка</legend>\n    <label for=\"address\">Адрес</label>\n    <input type=\"text\" id=\"address\" name=\"address\">\n  </fieldset>\n</form>",
    "solution": "<form action=\"/orders\" method=\"post\">\n  <label for=\"order_no\">Номер заказа</label>\n  <input type=\"text\" id=\"order_no\" name=\"order_no\" value=\"A-1057\" readonly>\n  <fieldset disabled>\n    <legend>Доставка</legend>\n    <label for=\"address\">Адрес</label>\n    <input type=\"text\" id=\"address\" name=\"address\">\n  </fieldset>\n</form>",
    "method": "Поле с disabled не попадает в данные формы, а readonly попадает. Один disabled на <fieldset> выключает все поля внутри.",
    "tests": [
     {
      "check": "((i) => i?.readOnly && !i.disabled && i.value === 'A-1057')(doc.querySelector('[name=\"order_no\"]'))",
      "label": "Номер заказа только для чтения и отправится"
     },
     {
      "check": "doc.querySelector('fieldset')?.disabled === true && doc.querySelector('fieldset > legend')?.textContent.trim() === 'Доставка' && doc.querySelector('fieldset [name=\"address\"]') !== null",
      "label": "Группа доставки выключена"
     },
     {
      "check": "['order_no', 'address'].every(n => doc.querySelector(`[name=\"${n}\"]`)?.labels.length > 0) && doc.querySelector('[name=\"order_no\"]').readOnly",
      "label": "Подписи связаны"
     }
    ]
   },
   {
    "q": "Разбейте длинный список напитков на группы.\n\nЧто должно быть на странице:\n- <select> с именем drink и связанной подписью;\n- группа «Чай» с вариантами green и black;\n- группа «Кофе» с вариантами latte и espresso;\n- по умолчанию выбран latte.",
    "lang": "html",
    "starter": "",
    "solution": "<label for=\"drink\">Напиток</label>\n<select id=\"drink\" name=\"drink\">\n  <optgroup label=\"Чай\">\n    <option value=\"green\">Зелёный</option>\n    <option value=\"black\">Чёрный</option>\n  </optgroup>\n  <optgroup label=\"Кофе\">\n    <option value=\"latte\" selected>Латте</option>\n    <option value=\"espresso\">Эспрессо</option>\n  </optgroup>\n</select>",
    "method": "Название группы хранится в атрибуте label. Вариант по умолчанию отмечает selected, иначе выбрался бы самый первый.",
    "tests": [
     {
      "check": "doc.querySelector('select[name=\"drink\"]')?.labels.length > 0",
      "label": "Список с именем и подписью"
     },
     {
      "check": "[...doc.querySelectorAll('select > optgroup')].map(g => g.label + ':' + [...g.querySelectorAll('option')].map(o => o.value).join('+')).join() === 'Чай:green+black,Кофе:latte+espresso'",
      "label": "Две группы с вариантами"
     },
     {
      "check": "doc.querySelector('select')?.value === 'latte' && doc.querySelector('option[selected]') !== null",
      "label": "По умолчанию выбран latte"
     }
    ]
   },
   {
    "q": "Покажите ход загрузки и заполнение диска подходящими элементами.\n\nЧто должно быть на странице:\n- <progress>: максимум 100, значение 70, связанная подпись «Загрузка»;\n- <meter>: от 0 до 500, значение 480, связанная подпись «Диск».",
    "lang": "html",
    "starter": "",
    "solution": "<label for=\"load\">Загрузка</label>\n<progress id=\"load\" max=\"100\" value=\"70\">70%</progress>\n<label for=\"disk\">Диск</label>\n<meter id=\"disk\" min=\"0\" max=\"500\" value=\"480\">480 из 500 ГБ</meter>",
    "method": "Загрузка — процесс, который закончится, поэтому progress. Заполнение диска — измерение, поэтому meter. Текст внутри увидят только очень старые браузеры.",
    "tests": [
     {
      "check": "doc.querySelector('progress')?.value === 70 && doc.querySelector('progress').max === 100",
      "label": "progress: 70 из 100"
     },
     {
      "check": "doc.querySelector('meter')?.value === 480 && doc.querySelector('meter').max === 500 && doc.querySelector('meter').min === 0",
      "label": "meter: 480 из 500"
     },
     {
      "check": "doc.querySelector('progress')?.labels[0]?.textContent.trim() === 'Загрузка' && doc.querySelector('meter')?.labels[0]?.textContent.trim() === 'Диск'",
      "label": "Подписи связаны"
     }
    ]
   },
   {
    "q": "В форме входа две ошибки: пароль попадёт в адресную строку, а кнопка «Показать» отправит форму. Исправьте их.\n\nЧто должно быть на странице:\n- форма с адресом /login, данные не видны в адресе;\n- поля login и password с именами;\n- кнопка «Показать» не отправляет форму, кнопка «Войти» отправляет.",
    "lang": "html",
    "starter": "<form action=\"/login\">\n  <label for=\"login\">Логин</label>\n  <input type=\"text\" id=\"login\" name=\"login\">\n  <label for=\"password\">Пароль</label>\n  <input type=\"password\" id=\"password\" name=\"password\">\n  <button>Показать</button>\n  <button>Войти</button>\n</form>",
    "solution": "<form action=\"/login\" method=\"post\">\n  <label for=\"login\">Логин</label>\n  <input type=\"text\" id=\"login\" name=\"login\">\n  <label for=\"password\">Пароль</label>\n  <input type=\"password\" id=\"password\" name=\"password\">\n  <button type=\"button\">Показать</button>\n  <button type=\"submit\">Войти</button>\n</form>",
    "method": "Метод по умолчанию — GET, и пароль остался бы в истории браузера. А тип кнопки по умолчанию — submit, поэтому вспомогательной кнопке нужен type=\"button\".",
    "tests": [
     {
      "check": "doc.querySelector('form[action=\"/login\"]')?.method === 'post'",
      "label": "Данные отправляются методом post"
     },
     {
      "check": "doc.querySelector('form [name=\"login\"]') !== null && doc.querySelector('form [name=\"password\"]')?.type === 'password' && doc.querySelector('form').method === 'post'",
      "label": "Поля сохранены"
     },
     {
      "check": "[...doc.querySelectorAll('form button')].map(b => b.textContent.trim() + ':' + b.type).join() === 'Показать:button,Войти:submit'",
      "label": "Кнопки нужных типов"
     }
    ]
   },
   {
    "q": "Сделайте статью с отправкой и предпросмотром в новой вкладке.\n\nЧто должно быть на странице:\n- форма: адрес /publish, метод post;\n- обязательное многострочное поле text с подписью;\n- кнопка «Опубликовать»;\n- кнопка отправки «Предпросмотр»: адрес /preview, ответ открывается в новой вкладке.",
    "lang": "html",
    "starter": "",
    "solution": "<form action=\"/publish\" method=\"post\">\n  <label for=\"text\">Текст статьи</label>\n  <textarea id=\"text\" name=\"text\" required></textarea>\n  <button type=\"submit\">Опубликовать</button>\n  <button type=\"submit\" formaction=\"/preview\" formtarget=\"_blank\">Предпросмотр</button>\n</form>",
    "method": "formaction и formtarget меняют настройки формы только для своей кнопки. Обычная публикация уходит на /publish.",
    "tests": [
     {
      "check": "doc.querySelector('form')?.getAttribute('action') === '/publish' && doc.querySelector('form').method === 'post' && doc.querySelector('textarea[name=\"text\"]')?.required === true && doc.querySelector('textarea').labels.length > 0",
      "label": "Форма и обязательное поле"
     },
     {
      "check": "[...doc.querySelectorAll('form button')].some(b => b.textContent.trim() === 'Опубликовать' && b.type === 'submit' && !b.hasAttribute('formaction'))",
      "label": "Кнопка «Опубликовать» без своих настроек"
     },
     {
      "check": "[...doc.querySelectorAll('form button')].some(b => b.textContent.trim() === 'Предпросмотр' && b.type === 'submit' && b.getAttribute('formaction') === '/preview' && b.getAttribute('formtarget') === '_blank')",
      "label": "Кнопка «Предпросмотр» со своим адресом и вкладкой"
     }
    ]
   },
   {
    "q": "Соберите форму заказа, из которой на сервер уйдут ровно эти данные:\nproduct=1057, size=m, extra=gift, comment=(текст посетителя).\n\nЧто должно быть на странице:\n- форма с методом post и адресом /orders;\n- скрытое поле product со значением 1057;\n- радиокнопки size со значениями s и m, выбрана m;\n- флажок extra со значением gift, отмечен заранее;\n- многострочное поле comment;\n- у всех видимых полей связанные подписи, есть кнопка отправки.",
    "lang": "html",
    "starter": "",
    "solution": "<form action=\"/orders\" method=\"post\">\n  <input type=\"hidden\" name=\"product\" value=\"1057\">\n  <input type=\"radio\" id=\"s\" name=\"size\" value=\"s\">\n  <label for=\"s\">S</label>\n  <input type=\"radio\" id=\"m\" name=\"size\" value=\"m\" checked>\n  <label for=\"m\">M</label>\n  <input type=\"checkbox\" id=\"extra\" name=\"extra\" value=\"gift\" checked>\n  <label for=\"extra\">Подарочная упаковка</label>\n  <label for=\"comment\">Комментарий</label>\n  <textarea id=\"comment\" name=\"comment\"></textarea>\n  <button type=\"submit\">Заказать</button>\n</form>",
    "method": "Из группы радиокнопок отправится только выбранная. Флажку нужен value, иначе ушло бы слово on. Проверка собирает данные формы так же, как это делает браузер при отправке.",
    "tests": [
     {
      "check": "doc.querySelector('form')?.method === 'post' && doc.querySelector('form').getAttribute('action') === '/orders' && doc.querySelector('form button')?.type === 'submit'",
      "label": "Настройки формы"
     },
     {
      "check": "[...new FormData(doc.querySelector('form'))].map(p => p.join('=')).sort().join('&') === 'comment=&extra=gift&product=1057&size=m'",
      "label": "Уйдут ровно нужные данные"
     },
     {
      "check": "doc.querySelectorAll('[name=\"size\"]').length === 2 && doc.querySelector('textarea[name=\"comment\"]') !== null && [...doc.querySelectorAll('input:not([type=\"hidden\"]), textarea')].every(i => i.labels.length > 0)",
      "label": "У видимых полей есть подписи, размеров два"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Когда подходит метод GET?",
    "o": [
     "Для поиска и фильтров",
     "Для входа с паролем",
     "Для загрузки файла",
     "Для оплаты заказа"
    ],
    "a": 0,
    "e": "GET нужен там, где данные только читают и адрес полезно сохранить."
   },
   {
    "q": "Что отправится от неотмеченного флажка subscribe?",
    "o": [
     "Ничего",
     "subscribe=off",
     "subscribe=",
     "subscribe=false"
    ],
    "a": 0,
    "e": "Неотмеченные флажки в данные не попадают совсем."
   },
   {
    "q": "Чем readonly отличается от disabled?",
    "o": [
     "readonly работает только с паролями",
     "disabled можно редактировать",
     "Ничем",
     "Поле с readonly отправляется, с disabled — нет"
    ],
    "a": 3,
    "e": "Выключенное поле браузер пропускает, когда собирает данные."
   },
   {
    "q": "Какой enctype нужен для файлов?",
    "o": [
     "text/plain",
     "image/*",
     "multipart/form-data",
     "application/x-www-form-urlencoded"
    ],
    "a": 2,
    "e": "С обычной упаковкой на сервер придёт только имя файла."
   },
   {
    "q": "Какую кнопку «нажимает» Enter в текстовом поле?",
    "o": [
     "Последнюю кнопку",
     "Первую кнопку отправки в форме",
     "Кнопку с id",
     "Никакую"
    ],
    "a": 1,
    "e": "Поэтому опасное действие не ставят первым."
   },
   {
    "q": "Какой тип у <button> внутри формы, если type не указан?",
    "o": [
     "submit",
     "button",
     "reset",
     "text"
    ],
    "a": 0,
    "e": "Вспомогательным кнопкам всегда пишут type=\"button\"."
   },
   {
    "q": "Как связать кнопку вне формы с формой id=\"order\"?",
    "o": [
     "form=\"order\"",
     "for=\"order\"",
     "action=\"order\"",
     "target=\"order\""
    ],
    "a": 0,
    "e": "Атрибут form принимает id формы."
   },
   {
    "q": "Какой элемент показать для «загружено 40%»?",
    "o": [
     "<progress>",
     "<meter>",
     "<output>",
     "<input type=\"range\">"
    ],
    "a": 0,
    "e": "Загрузка — процесс, у которого есть конец."
   },
   {
    "q": "Шифрует ли данные метод POST?",
    "o": [
     "Да, всегда",
     "Да, но только пароли",
     "Да, если указан enctype",
     "Нет, шифрование даёт только https"
    ],
    "a": 3,
    "e": "POST лишь убирает данные из адресной строки."
   },
   {
    "q": "Две кнопки имеют name=\"action\" и разные value. Что уйдёт на сервер?",
    "o": [
     "Значение только нажатой кнопки",
     "Оба значения",
     "Значение первой кнопки",
     "Ничего, кнопки не отправляются"
    ],
    "a": 0,
    "e": "Так сервер узнаёт, какое действие выбрал человек."
   }
  ]
 }
]);
