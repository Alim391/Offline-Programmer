addLessons("mysql", [
 {
  "id": "my-4-1",
  "body": "## Зачем проектировать базу\nМожно открыть клиент и сразу писать `CREATE TABLE`. Для домашней библиотеки это сойдёт. Но представьте магазин, который хранит всё в одной таблице:\n```text\norder_id | customer | phone     | city     | products\n1        | Алим     | 900111222 | Душанбе  | Чай, Кофе\n2        | Алим     | 900111222 | Душанбе  | Мёд\n3        | Зарина   | 900333444 | Худжанд  | Чай\n```\nПервое время всё работает. Потом начинаются неприятности, у них есть общее имя — **аномалии**:\n- **аномалия обновления**: Алим сменил телефон — нужно исправить все его строки, забыли одну — в базе два разных телефона;\n- **аномалия вставки**: новый покупатель ещё ничего не купил, и записать его некуда — строки без заказа не бывает;\n- **аномалия удаления**: удалили единственный заказ Зарины — потеряли и её телефон;\n- **невозможность поиска**: чтобы узнать, сколько раз купили чай, придётся разбирать текст «Чай, Кофе».\n\n**Проектирование** — это решение, какие таблицы нужны, какие в них столбцы и как таблицы связаны. Цель простая: **каждый факт хранится ровно в одном месте**. Менять схему, когда в ней миллион строк, гораздо дороже, чем час подумать в начале.\n\n## Сущности и связи\nНачинают не с таблиц, а с описания задачи обычными словами: «**Покупатель** делает **заказ**. В заказе несколько **товаров**. Товар относится к **категории**».\n- Существительные — это кандидаты в **сущности**. Сущность — то, о чём нужно хранить сведения. Обычно одна сущность становится одной таблицей.\n- Свойства сущности — её **атрибуты**, будущие столбцы: у покупателя имя, телефон, город.\n- Глаголы («делает», «относится») — это **связи** между сущностями.\n\nНе каждое существительное заслуживает таблицы. Цвет товара — просто атрибут, пока у цвета нет собственных свойств. Проверочный вопрос: «есть ли у этого понятия свои сведения и живёт ли оно отдельно?»\n\nРезультат рисуют в виде **ER-диаграммы** (entity — сущность, relationship — связь): прямоугольники-таблицы и линии между ними. В MySQL Workbench такую схему можно нарисовать и превратить в SQL. На бумаге хватит и такой записи:\n```text\ncategories 1 ──< products       одна категория, много товаров\ncustomers  1 ──< orders         один покупатель, много заказов\norders     >──< products        много ко многим\n```\n\n## Виды связей\n### Один ко многим\nСамая частая связь. Одной строке слева соответствует много строк справа, но не наоборот. Внешний ключ ставят на сторону **«много»**: у заказа один покупатель, значит, номер покупателя хранит заказ.\n```sql\nCREATE TABLE customers (\n    id    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,\n    name  VARCHAR(100) NOT NULL,\n    phone VARCHAR(20)  NOT NULL UNIQUE\n);\nCREATE TABLE orders (\n    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,\n    customer_id INT UNSIGNED NOT NULL,\n    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n    FOREIGN KEY (customer_id) REFERENCES customers (id)\n);\n```\nЧастая ошибка — поставить ключ наоборот: завести у покупателя столбцы `order1_id`, `order2_id`, `order3_id`. Четвёртый заказ уже некуда записать.\n\n### Многие ко многим\nВ заказе несколько товаров, и один товар встречается во многих заказах. Внешний ключ не поставить ни туда, ни сюда. Нужна третья, **связующая таблица**: каждая её строка — одна пара.\n```sql\nCREATE TABLE products (\n    id    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,\n    name  VARCHAR(100) NOT NULL,\n    price DECIMAL(10,2) NOT NULL\n);\nCREATE TABLE order_items (\n    order_id   INT UNSIGNED NOT NULL,\n    product_id INT UNSIGNED NOT NULL,\n    qty        INT UNSIGNED NOT NULL,\n    price      DECIMAL(10,2) NOT NULL,\n    PRIMARY KEY (order_id, product_id),\n    FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,\n    FOREIGN KEY (product_id) REFERENCES products (id)\n);\n```\n`PRIMARY KEY (order_id, product_id)` — **составной ключ**: повторяться может каждый столбец отдельно, но не пара. Сведения о самой связи (количество, цена в момент покупки) тоже лежат здесь.\n\n### Один к одному\nНапример, пользователь и его паспортные данные. Делают две таблицы, если вторая часть нужна редко или к ней строже доступ. Тогда внешний ключ второй таблицы одновременно объявляют `UNIQUE` или первичным ключом. Без этого связь превратится в «один ко многим».\n\n## Нормализация\n**Нормализация** — пошаговое избавление таблиц от повторов. Каждый шаг называется **нормальной формой** (НФ), и каждая следующая включает предыдущую. На практике обычно доводят до третьей.\n\n### 1НФ: в ячейке одно значение\nТаблица в **первой нормальной форме**, если в каждой ячейке лежит одно неделимое значение и нет повторяющихся групп столбцов. Строку «Чай, Кофе» нарушает первое требование, столбцы `phone1`, `phone2`, `phone3` — второе. Лечение одинаковое: вынести значения в отдельные **строки**.\n```text\nБыло:    1 | Алим | Чай, Кофе\nСтало:   1 | Алим | Чай\n         1 | Алим | Кофе\n```\n\n### 2НФ: зависимость от всего ключа\nГоворят, что B **зависит** от A, если по A всегда однозначно находится B. По номеру товара однозначно находится его название, а вот по названию города телефон не найти.\n\nВторая форма важна для таблиц с составным ключом: неключевой столбец должен зависеть от **всего** ключа, а не от его части.\n```text\norder_items (order_id, product_id, qty, product_name)\nqty          зависит от пары (order_id, product_id)  — хорошо\nproduct_name зависит только от product_id            — нарушение 2НФ\n```\nНазвание товара повторится в каждом заказе. Его место — в таблице `products`. Если ключ состоит из одного столбца, таблица в 1НФ автоматически находится и во 2НФ.\n\n### 3НФ: никаких посредников\nВ **третьей форме** неключевые столбцы зависят только от ключа, но не друг от друга.\n```text\nemployees (id, name, department_id, department_phone)\nid → department_id → department_phone    — телефон зависит через посредника\n```\nТелефон отдела — это сведения об отделе, а не о сотруднике. Создаём таблицу `departments (id, phone)`, в `employees` оставляем только `department_id`.\n\n> Запомнить три формы помогает фраза: каждый столбец зависит от ключа, от всего ключа и ни от чего, кроме ключа.\n\n### Проверяем зависимость запросом\nЕсли данные уже есть, узнать, где один покупатель записан с разными городами, поможет группировка:\n```sql\nCREATE TABLE flat_orders (order_id INT, customer VARCHAR(50), city VARCHAR(50));\nINSERT INTO flat_orders VALUES\n    (1, 'Алим', 'Душанбе'), (2, 'Алим', 'Куляб'), (3, 'Зарина', 'Худжанд');\nSELECT customer, COUNT(DISTINCT city) AS cities\nFROM flat_orders\nGROUP BY customer\nHAVING COUNT(DISTINCT city) > 1;\n-- Алим | 2\n```\nТакая проверка обязательна перед разделением таблицы: сначала решают, какой город верный.\n\n### Разделяем готовую таблицу\nНовую таблицу наполняют командой `INSERT ... SELECT DISTINCT`, а номера можно выдать оконной функцией:\n```sql\nCREATE TABLE cities (id INT PRIMARY KEY, name VARCHAR(50) NOT NULL UNIQUE);\nINSERT INTO cities (id, name)\nSELECT ROW_NUMBER() OVER (ORDER BY city), city\nFROM (SELECT DISTINCT city FROM flat_orders) AS c;\nSELECT * FROM cities ORDER BY id;\n-- 1 | Душанбе\n-- 2 | Куляб\n-- 3 | Худжанд\n```\n`DISTINCT` стоит в подзапросе не случайно: сначала убираем повторы, потом нумеруем. Если написать `SELECT DISTINCT ROW_NUMBER() ...` в одном запросе, номера сделают все строки разными, и `DISTINCT` ничего не уберёт.\n\n## Ограничения: база сама следит за порядком\n**Ограничение** (constraint) — правило, которое сервер проверяет при каждой записи. Программ, работающих с базой, может быть много, а правила одни на всех.\n- `NOT NULL` — значение обязательно.\n- `UNIQUE` — значения не повторяются. Несколько `NULL` при этом разрешены.\n- `PRIMARY KEY` — уникальный и обязательный номер строки, один на таблицу.\n- `FOREIGN KEY` — ссылаться можно только на существующую строку.\n- `CHECK` — произвольное условие. MySQL выполняет его с версии 8.0.16; более старые версии принимали запись и молча не проверяли.\n\n```sql\nCREATE TABLE tickets (\n    id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,\n    seat      VARCHAR(5) NOT NULL,\n    price     DECIMAL(10,2) NOT NULL,\n    starts_at DATETIME NOT NULL,\n    ends_at   DATETIME NOT NULL,\n    CONSTRAINT uq_tickets_seat UNIQUE (seat, starts_at),\n    CONSTRAINT chk_tickets_price CHECK (price >= 0),\n    CONSTRAINT chk_tickets_dates CHECK (ends_at > starts_at)\n);\nINSERT INTO tickets (seat, price, starts_at, ends_at)\nVALUES ('A1', -5, '2026-05-01 10:00:00', '2026-05-01 12:00:00');\n-- ERROR 3819 (HY000): Check constraint 'chk_tickets_price' is violated.\n```\nИмя после `CONSTRAINT` необязательно, но с ним сообщение об ошибке понятно сразу, и ограничение легко удалить: `ALTER TABLE tickets DROP CONSTRAINT chk_tickets_price;`.\n\nЕсть тонкость: `CHECK` пропускает строку, если условие дало `NULL`. Поэтому `CHECK (price >= 0)` без `NOT NULL` разрешит пустую цену.\n\nТипы столбцов внешнего ключа и того, на что он ссылается, должны совпадать. `INT` и `INT UNSIGNED` — разные типы, сервер откажется создать такую связь с ошибкой 3780. И ещё одна ловушка: пишите внешний ключ отдельной строкой `FOREIGN KEY (...)`. Короткую запись `customer_id INT REFERENCES customers (id)` MySQL 8.4 принимает без ошибки, но связь **не создаёт**.\n\n## Денормализация\n**Денормализация** — сознательный повтор данных ради скорости или истории. Она уместна после нормализации, когда есть измеренная причина:\n- **Счётчик.** У статьи хранят `comments_count`, чтобы не считать комментарии при каждом показе списка.\n- **Снимок на момент события.** Цена в `order_items` похожа на повтор `products.price`, но это другой факт: цена *в момент покупки*. Завтра товар подорожает, а старый чек измениться не должен.\n- **Готовые отчёты.** Итоги по дням кладут в отдельную таблицу, чтобы не пересчитывать миллионы строк.\n\n```sql\nCREATE TABLE posts (id INT PRIMARY KEY, title VARCHAR(100), comments_count INT NOT NULL DEFAULT 0);\nCREATE TABLE comments (id INT PRIMARY KEY, post_id INT NOT NULL);\nINSERT INTO posts (id, title) VALUES (1, 'Про чай'), (2, 'Про мёд');\nINSERT INTO comments VALUES (1, 1), (2, 1);\nUPDATE posts\nSET comments_count = (SELECT COUNT(*) FROM comments WHERE comments.post_id = posts.id);\nSELECT id, comments_count FROM posts ORDER BY id;\n-- 1 | 2\n-- 2 | 0\n```\nЦена денормализации: копию нужно обновлять, иначе она разойдётся с правдой. Заранее решите, кто её обновляет и каким запросом её можно пересчитать заново.\n\n## Кодировка utf8mb4\n**Кодировка** определяет, какими байтами хранятся символы. В MySQL всегда выбирайте `utf8mb4`: это полный UTF-8, до 4 байтов на символ. С версии 8.0 она стоит по умолчанию.\n\nПочему не просто `utf8`? По историческим причинам это имя в MySQL означает `utf8mb3` — урезанный вариант, где на символ отводится не больше 3 байтов. Русские и таджикские буквы туда помещаются, а эмодзи нет:\n```python\nprint(len(\"A\".encode(\"utf-8\")))     # 1\nprint(len(\"Ж\".encode(\"utf-8\")))     # 2\nprint(len(\"€\".encode(\"utf-8\")))     # 3\nprint(len(\"🍯\".encode(\"utf-8\")))    # 4 — в utf8mb3 не поместится\n```\nВместе с кодировкой задают **сопоставление** (collation) — правила сравнения и сортировки. Стандартное для `utf8mb4` — `utf8mb4_0900_ai_ci`: `ai` значит «без учёта ударений и подобных знаков», `ci` — «без учёта регистра». Поэтому `'anna' = 'ANNA'` истинно, и `UNIQUE` сочтёт такие логины одинаковыми. Если регистр важен, подойдёт `utf8mb4_0900_as_cs`, а для побайтового сравнения — `utf8mb4_bin`.\n```sql\nCREATE DATABASE shop_demo CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;\nSELECT 'anna' = 'ANNA';                                    -- 1\nSELECT 'anna' = 'ANNA' COLLATE utf8mb4_0900_as_cs;         -- 0\nDROP DATABASE shop_demo;\n```\nСтарую таблицу переводят командой `ALTER TABLE имя CONVERT TO CHARACTER SET utf8mb4;`. На большой таблице она надолго занимает сервер, поэтому сначала пробуют на копии. Кодировка **соединения** (`charset=\"utf8mb4\"` в драйвере) должна быть такой же, иначе вместо букв появятся «кракозябры» или вопросительные знаки.\n\n## Порядок работы над схемой\n- Описать задачу словами, выписать сущности и связи.\n- Для каждой сущности — таблица с первичным ключом.\n- Для «один ко многим» — внешний ключ на стороне «много», для «многие ко многим» — связующая таблица.\n- Проверить три нормальные формы.\n- Добавить `NOT NULL`, `UNIQUE`, `CHECK`, подобрать типы.\n- Попробовать на бумаге самые частые запросы: удобно ли получить ответ?\n\nДоговоритесь и об именах: только маленькие латинские буквы и подчёркивания, таблицы во множественном числе (`orders`), внешний ключ — `имя_id`. Слова вроде `order` или `group` заняты самим SQL, с ними пришлось бы всюду писать обратные кавычки.\n\n## Итоги\n- Каждый факт хранится в одном месте, иначе появляются аномалии.\n- «Один ко многим» — внешний ключ на стороне «много»; «многие ко многим» — третья таблица с составным ключом.\n- 1НФ — одно значение в ячейке, 2НФ — зависимость от всего ключа, 3НФ — без посредников.\n- Правила данных записывают ограничениями, а не надеются на программу.\n- Денормализация — осознанный повтор, у которого есть причина и способ пересчёта.\n- Кодировка — `utf8mb4`, никогда не `utf8`.",
  "tasks": [
   {
    "q": "Перед вами три таблицы. Для каждой определите, какую нормальную форму она нарушает: первую, вторую или третью. Назовите самую младшую из нарушенных форм.\n\nТаблица А: students (id, name, phones). Ключ — id. В столбце phones лежат строки вида «900111, 900222».\nТаблица Б: employees (id, name, department_id, department_address). Ключ — id. Адрес отдела определяется номером отдела.\nТаблица В: grades (student_id, course_id, grade, course_name). Ключ — пара student_id и course_id. Название курса определяется номером курса.\n\nЧто нужно написать:\nТри строки, в каждой одна цифра (1, 2 или 3): сначала для таблицы А, потом для Б, потом для В.",
    "lang": "text",
    "starter": "",
    "solution": "1\n3\n2",
    "method": "В таблице А в одной ячейке несколько телефонов, это нарушение 1НФ. В Б адрес зависит от ключа через посредника department_id, это нарушение 3НФ. В таблице В ключ составной, а название курса зависит только от его части, это нарушение 2НФ.",
    "tests": [
     {
      "check": "lines.length === 3 && /^([АA][ .:)—-]*)?1( ?НФ)?\\.?$/i.test(lines[0])",
      "label": "Форма для таблицы А"
     },
     {
      "check": "lines.length === 3 && /^(Б[ .:)—-]*)?3( ?НФ)?\\.?$/i.test(lines[1])",
      "label": "Форма для таблицы Б"
     },
     {
      "check": "lines.length === 3 && /^([ВB][ .:)—-]*)?2( ?НФ)?\\.?$/i.test(lines[2])",
      "label": "Форма для таблицы В"
     }
    ]
   },
   {
    "q": "Приведите данные к первой нормальной форме. У каждого человека в одной ячейке перечислены несколько телефонов. Сделайте так, чтобы в каждой строке был один человек и один телефон.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Затем n строк вида имя|телефоны. Телефоны разделены запятой, вокруг запятой могут быть пробелы. Если телефонов нет, после черты пусто.\n\nВыходные данные:\nСтроки вида имя|телефон без лишних пробелов, в том же порядке, что и во входных данных. Людей без телефонов не выводите. Если не вышло ни одной строки, напечатайте слово «пусто».",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\nfound = False\nfor _ in range(n):\n    name, phones = input().split(\"|\")\n    for phone in phones.split(\",\"):\n        phone = phone.strip()\n        if phone:\n            print(f\"{name}|{phone}\")\n            found = True\nif not found:\n    print(\"пусто\")",
    "method": "Каждое значение из списка становится отдельной строкой, а имя повторяется. Пустую ячейку split превращает в список с одной пустой строкой, поэтому проверяем, что телефон не пуст.",
    "tests": [
     {
      "input": "2\nАлим|900111, 900222\nЗарина|900333",
      "expected": "Алим|900111\nАлим|900222\nЗарина|900333"
     },
     {
      "input": "2\nТимур|\nМадина|1 ,2,3",
      "expected": "Мадина|1\nМадина|2\nМадина|3"
     },
     {
      "input": "1\nТимур|",
      "expected": "пусто"
     }
    ]
   },
   {
    "q": "Перед разделением таблицы нужно найти противоречия. Выведите покупателей, у которых в разных заказах записаны разные города.\n\nТаблицы:\nflat_orders — заказы. Столбцы: order_id (целое число, номер заказа), customer (строка, имя покупателя), city (строка, город).\n\nВыходные данные:\nДва столбца: имя покупателя и количество разных городов. Только покупатели, у которых городов больше одного. Сортировка по имени. Такой покупатель в данных есть всегда.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT customer, COUNT(DISTINCT city) AS cities\nFROM flat_orders\nGROUP BY customer\nHAVING COUNT(DISTINCT city) > 1\nORDER BY customer;",
    "method": "Группируем по покупателю и считаем разные города. Без DISTINCT посчитались бы заказы, а не города. Условие на группу пишут в HAVING, потому что WHERE работает до группировки.",
    "tests": [
     {
      "setup": "CREATE TABLE flat_orders (order_id INT, customer VARCHAR(50), city VARCHAR(50));\nINSERT INTO flat_orders VALUES (1, 'Алим', 'Душанбе'), (2, 'Алим', 'Куляб'), (3, 'Зарина', 'Худжанд'), (4, 'Зарина', 'Худжанд');",
      "expected": "Алим|2"
     },
     {
      "setup": "CREATE TABLE flat_orders (order_id INT, customer VARCHAR(50), city VARCHAR(50));\nINSERT INTO flat_orders VALUES (1, 'Тимур', 'Бохтар'), (2, 'Анна', 'Куляб'), (3, 'Тимур', 'Куляб'), (4, 'Анна', 'Бохтар'), (5, 'Тимур', 'Худжанд'), (6, 'Тимур', 'Бохтар');",
      "expected": "Анна|2\nТимур|3"
     },
     {
      "setup": "CREATE TABLE flat_orders (order_id INT, customer VARCHAR(50), city VARCHAR(50));\nINSERT INTO flat_orders VALUES (1, 'Мадина', 'Душанбе'), (2, 'Мадина', 'Хорог'), (3, 'Мадина', 'Душанбе'), (4, 'Фарход', 'Хорог');",
      "expected": "Мадина|2"
     }
    ]
   },
   {
    "q": "Проверьте, можно ли сохранить строку в старой кодировке utf8mb3, где символ занимает не больше 3 байтов, и сколько байтов она займёт в utf8mb4.\n\nВходные данные:\nОдна строка текста (от 1 до 200 символов).\n\nВыходные данные:\nДве строки. В первой целое число — размер текста в байтах в UTF-8. Во второй — «utf8mb3», если каждый символ укладывается в 3 байта, иначе «нужен utf8mb4».",
    "lang": "python",
    "starter": "",
    "solution": "text = input()\nprint(len(text.encode(\"utf-8\")))\nif all(len(ch.encode(\"utf-8\")) <= 3 for ch in text):\n    print(\"utf8mb3\")\nelse:\n    print(\"нужен utf8mb4\")",
    "method": "Метод encode превращает текст в байты, их количество даёт len. Латинская буква занимает 1 байт, русская — 2, эмодзи — 4. Хватит одного четырёхбайтного символа, чтобы старая кодировка не подошла, поэтому проверяем каждый символ отдельно.",
    "tests": [
     {
      "input": "Чай",
      "expected": "6\nutf8mb3"
     },
     {
      "input": "Мёд 🍯",
      "expected": "11\nнужен utf8mb4"
     },
     {
      "input": "tea 5€",
      "expected": "8\nutf8mb3"
     }
    ]
   },
   {
    "q": "Студенты и курсы связаны «многие ко многим» через таблицу enrollments. Для каждого курса посчитайте, сколько студентов на нём учится. Курсы без студентов тоже должны попасть в отчёт.\n\nТаблицы:\ncourses — курсы. Столбцы: id (целое число, ключ), title (строка, название).\nenrollments — записи на курсы. Столбцы: student_id (целое число), course_id (целое число). Пара столбцов — составной ключ.\n\nВыходные данные:\nДва столбца: название курса и число студентов (0, если никто не записан). Сортировка по числу студентов по убыванию, при равенстве — по названию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT c.title, COUNT(e.student_id) AS students\nFROM courses AS c\nLEFT JOIN enrollments AS e ON e.course_id = c.id\nGROUP BY c.id, c.title\nORDER BY students DESC, c.title;",
    "method": "LEFT JOIN сохраняет курсы без записей. Считать нужно столбец из правой таблицы: COUNT(e.student_id) не учитывает NULL и даёт 0, а COUNT(*) посчитал бы саму строку курса и дал 1.",
    "tests": [
     {
      "setup": "CREATE TABLE courses (id INT PRIMARY KEY, title VARCHAR(50));\nCREATE TABLE enrollments (student_id INT, course_id INT, PRIMARY KEY (student_id, course_id));\nINSERT INTO courses VALUES (1, 'Python'), (2, 'SQL'), (3, 'Git');\nINSERT INTO enrollments VALUES (1, 1), (2, 1), (1, 2);",
      "expected": "Python|2\nSQL|1\nGit|0"
     },
     {
      "setup": "CREATE TABLE courses (id INT PRIMARY KEY, title VARCHAR(50));\nCREATE TABLE enrollments (student_id INT, course_id INT, PRIMARY KEY (student_id, course_id));\nINSERT INTO courses VALUES (5, 'SQL'), (6, 'Docker');",
      "expected": "Docker|0\nSQL|0"
     },
     {
      "setup": "CREATE TABLE courses (id INT PRIMARY KEY, title VARCHAR(50));\nCREATE TABLE enrollments (student_id INT, course_id INT, PRIMARY KEY (student_id, course_id));\nINSERT INTO courses VALUES (1, 'HTML'), (2, 'CSS');\nINSERT INTO enrollments VALUES (7, 2), (8, 2), (9, 2), (7, 1);",
      "expected": "CSS|3\nHTML|1"
     }
    ]
   },
   {
    "q": "В старую базу хотят добавить внешний ключ orders.customer_id на customers.id. Сервер откажет, если в заказах есть ссылки на несуществующих покупателей. Найдите такие заказы.\n\nТаблицы:\ncustomers — покупатели. Столбцы: id (целое число, ключ), name (строка).\norders — заказы. Столбцы: id (целое число, ключ), customer_id (целое число или NULL).\n\nВыходные данные:\nДва столбца: номер заказа и customer_id. Только заказы, где customer_id заполнен, но такого покупателя нет. NULL внешнему ключу не мешает, такие заказы не выводите. Сортировка по номеру заказа. Хотя бы один плохой заказ есть всегда.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT o.id, o.customer_id\nFROM orders AS o\nLEFT JOIN customers AS c ON c.id = o.customer_id\nWHERE o.customer_id IS NOT NULL AND c.id IS NULL\nORDER BY o.id;",
    "method": "LEFT JOIN подставляет NULL там, где пары не нашлось. Условие c.id IS NULL оставляет заказы без покупателя, а проверка customer_id убирает те, где ссылка просто не заполнена. Подойдёт и NOT EXISTS.",
    "tests": [
     {
      "setup": "CREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE orders (id INT PRIMARY KEY, customer_id INT);\nINSERT INTO customers VALUES (1, 'Алим'), (2, 'Зарина');\nINSERT INTO orders VALUES (10, 1), (11, 5), (12, NULL), (13, 2);",
      "expected": "11|5"
     },
     {
      "setup": "CREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE orders (id INT PRIMARY KEY, customer_id INT);\nINSERT INTO orders VALUES (1, 1), (2, 1), (3, NULL);",
      "expected": "1|1\n2|1"
     },
     {
      "setup": "CREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(50));\nCREATE TABLE orders (id INT PRIMARY KEY, customer_id INT);\nINSERT INTO customers VALUES (3, 'Тимур');\nINSERT INTO orders VALUES (7, 4), (5, 9), (6, 3);",
      "expected": "5|9\n7|4"
     }
    ]
   },
   {
    "q": "У статей хранится счётчик комментариев, но он разошёлся с правдой. Пересчитайте его для всех статей одной командой UPDATE, затем выведите статьи.\n\nТаблицы:\nposts — статьи. Столбцы: id (целое число, ключ), title (строка), comments_count (целое число, счётчик).\ncomments — комментарии. Столбцы: id (целое число, ключ), post_id (целое число, номер статьи).\n\nВыходные данные:\nПоследним запросом выведите id и comments_count всех статей, сортировка по id. У статей без комментариев счётчик равен 0.",
    "lang": "sql",
    "starter": "",
    "solution": "UPDATE posts\nSET comments_count = (SELECT COUNT(*) FROM comments WHERE comments.post_id = posts.id);\nSELECT id, comments_count FROM posts ORDER BY id;",
    "method": "Подзапрос выполняется для каждой статьи и считает её комментарии. COUNT(*) без найденных строк даёт 0, поэтому статьи без комментариев обрабатывать отдельно не нужно. Условие WHERE у UPDATE здесь не требуется: пересчитываем все строки.",
    "tests": [
     {
      "setup": "CREATE TABLE posts (id INT PRIMARY KEY, title VARCHAR(50), comments_count INT);\nCREATE TABLE comments (id INT PRIMARY KEY, post_id INT);\nINSERT INTO posts VALUES (1, 'Чай', 7), (2, 'Мёд', 1);\nINSERT INTO comments VALUES (1, 1), (2, 1);",
      "expected": "1|2\n2|0"
     },
     {
      "setup": "CREATE TABLE posts (id INT PRIMARY KEY, title VARCHAR(50), comments_count INT);\nCREATE TABLE comments (id INT PRIMARY KEY, post_id INT);\nINSERT INTO posts VALUES (4, 'Кофе', 0), (3, 'Сахар', 0), (9, 'Хлеб', 5);\nINSERT INTO comments VALUES (1, 9), (2, 4), (3, 9), (4, 9);",
      "expected": "3|0\n4|1\n9|3"
     },
     {
      "setup": "CREATE TABLE posts (id INT PRIMARY KEY, title VARCHAR(50), comments_count INT);\nCREATE TABLE comments (id INT PRIMARY KEY, post_id INT);\nINSERT INTO posts VALUES (1, 'Рис', 100);",
      "expected": "1|0"
     }
    ]
   },
   {
    "q": "Проверьте по данным, зависит ли один столбец от другого. Столбец B зависит от A, если одному значению A всегда соответствует одно и то же значение B.\n\nВходные данные:\nВ первой строке названия столбцов через пробел (от 2 до 6 слов). Во второй — два названия через пробел: A и B. В третьей целое число n (от 1 до 100). Затем n строк — значения всех столбцов через пробел.\n\nВыходные данные:\nЕсли зависимость есть, одна строка «Да». Иначе две строки: «Нет» и первое по порядку значение A, для которого встретилось второе, отличающееся значение B.",
    "lang": "python",
    "starter": "",
    "solution": "columns = input().split()\na, b = input().split()\nia, ib = columns.index(a), columns.index(b)\nseen = {}\nbad = None\nfor _ in range(int(input())):\n    row = input().split()\n    key, value = row[ia], row[ib]\n    if key not in seen:\n        seen[key] = value\n    elif seen[key] != value and bad is None:\n        bad = key\nif bad is None:\n    print(\"Да\")\nelse:\n    print(\"Нет\")\n    print(bad)",
    "method": "Словарь помнит, какое значение B встретилось с каждым A. Если позже для того же A пришло другое B, зависимости нет. Помните: данные могут опровергнуть зависимость, но не доказать её навсегда — правило берут из смысла задачи.",
    "tests": [
     {
      "input": "order product name\nproduct name\n3\n1 7 чай\n2 7 чай\n3 8 мёд",
      "expected": "Да"
     },
     {
      "input": "order product name\nname product\n3\n1 7 чай\n2 9 чай\n3 8 мёд",
      "expected": "Нет\nчай"
     },
     {
      "input": "id city phone\ncity phone\n4\n1 Куляб 11\n2 Хорог 22\n3 Хорог 33\n4 Куляб 44",
      "expected": "Нет\nХорог"
     }
    ]
   },
   {
    "q": "Напишите для MySQL команду создания связующей таблицы order_items. Таблицы orders и products уже есть, их ключи id имеют тип INT UNSIGNED.\n\nЧто нужно написать:\nОдну команду CREATE TABLE order_items. Столбцы: order_id и product_id типа INT UNSIGNED, qty типа INT UNSIGNED, price типа DECIMAL(10,2); все четыре обязательны (NOT NULL). Составной первичный ключ из order_id и product_id в этом порядке. Два внешних ключа: на orders (id) с удалением строк вместе с заказом (ON DELETE CASCADE) и на products (id) без каскада. Проверка CHECK, что qty больше 0.",
    "lang": "text",
    "starter": "",
    "solution": "CREATE TABLE order_items (\n    order_id   INT UNSIGNED NOT NULL,\n    product_id INT UNSIGNED NOT NULL,\n    qty        INT UNSIGNED NOT NULL,\n    price      DECIMAL(10,2) NOT NULL,\n    PRIMARY KEY (order_id, product_id),\n    FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,\n    FOREIGN KEY (product_id) REFERENCES products (id),\n    CHECK (qty > 0)\n);",
    "method": "Типы ссылающихся столбцов совпадают с типом ключей. Каскад нужен только для заказа: без заказа его строки бессмысленны. А вот удалить товар, который уже купили, база не позволит. Тип UNSIGNED запрещает отрицательное количество, но ноль отсекает только CHECK.",
    "tests": [
     {
      "check": "(c => /create table (if not exists )?order_items ?\\(/i.test(c) && /[(,] ?order_id int unsigned not null/i.test(c) && /, ?product_id int unsigned not null/i.test(c) && /, ?qty int unsigned not null/i.test(c) && /, ?price decimal ?\\( ?10 ?, ?2 ?\\) not null/i.test(c))(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Четыре обязательных столбца нужных типов"
     },
     {
      "check": "(c => /primary key ?\\( ?order_id ?, ?product_id ?\\)/i.test(c))(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Составной первичный ключ"
     },
     {
      "check": "(c => /foreign key ?\\w* ?\\( ?order_id ?\\) references orders ?\\( ?id ?\\) on delete cascade/i.test(c) && /foreign key ?\\w* ?\\( ?product_id ?\\) references products ?\\( ?id ?\\)(?! on delete (cascade|set))/i.test(c) && /check ?\\( ?(qty ?> ?0|qty ?>= ?1|0 ?< ?qty|1 ?<= ?qty) ?\\)/i.test(c))(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Внешние ключи и проверка количества"
     }
    ]
   },
   {
    "q": "Разделите одну большую таблицу на две. Создайте таблицу customers (id, name, city) и таблицу orders (id, customer_id, total). Перенесите в них данные из flat_orders. Номера покупателей выдайте по порядку имён в алфавите, начиная с 1.\n\nТаблицы:\nflat_orders — заказы в одной таблице. Столбцы: order_id (целое число, номер заказа), customer (строка, имя), city (строка, город), total (целое число, сумма). Имя однозначно определяет покупателя, город у одного покупателя всегда одинаковый.\n\nВыходные данные:\nПоследним запросом соедините новые таблицы и выведите четыре столбца: номер заказа, номер покупателя, имя, сумма заказа. Сортировка по номеру заказа.",
    "lang": "sql",
    "starter": "",
    "solution": "CREATE TABLE customers (\n    id   INT PRIMARY KEY,\n    name VARCHAR(50) NOT NULL UNIQUE,\n    city VARCHAR(50) NOT NULL\n);\nCREATE TABLE orders (\n    id          INT PRIMARY KEY,\n    customer_id INT NOT NULL,\n    total       INT NOT NULL,\n    FOREIGN KEY (customer_id) REFERENCES customers (id)\n);\nINSERT INTO customers (id, name, city)\nSELECT ROW_NUMBER() OVER (ORDER BY customer), customer, city\nFROM (SELECT DISTINCT customer, city FROM flat_orders) AS u;\nINSERT INTO orders (id, customer_id, total)\nSELECT f.order_id, c.id, f.total\nFROM flat_orders AS f\nJOIN customers AS c ON c.name = f.customer;\nSELECT o.id, c.id, c.name, o.total\nFROM orders AS o\nJOIN customers AS c ON c.id = o.customer_id\nORDER BY o.id;",
    "method": "Сначала наполняем таблицу, на которую ссылаются, иначе внешний ключ не пропустит заказы. DISTINCT в подзапросе убирает повторы до нумерации. При переносе заказов имя заменяется номером: для этого соединяем старую таблицу с новой по имени.",
    "tests": [
     {
      "setup": "CREATE TABLE flat_orders (order_id INT, customer VARCHAR(50), city VARCHAR(50), total INT);\nINSERT INTO flat_orders VALUES (1, 'Зарина', 'Худжанд', 50), (2, 'Алим', 'Душанбе', 30), (3, 'Зарина', 'Худжанд', 20);",
      "expected": "1|2|Зарина|50\n2|1|Алим|30\n3|2|Зарина|20"
     },
     {
      "setup": "CREATE TABLE flat_orders (order_id INT, customer VARCHAR(50), city VARCHAR(50), total INT);\nINSERT INTO flat_orders VALUES (10, 'Тимур', 'Куляб', 5);",
      "expected": "10|1|Тимур|5"
     },
     {
      "setup": "CREATE TABLE flat_orders (order_id INT, customer VARCHAR(50), city VARCHAR(50), total INT);\nINSERT INTO flat_orders VALUES (4, 'Мадина', 'Хорог', 7), (2, 'Фарход', 'Куляб', 9), (3, 'Анна', 'Хорог', 11), (1, 'Мадина', 'Хорог', 13);",
      "expected": "1|2|Мадина|13\n2|3|Фарход|9\n3|1|Анна|11\n4|2|Мадина|7"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что такое аномалия обновления?",
    "o": [
     "Сервер отказывается выполнять команду UPDATE без условия",
     "Две программы одновременно меняют одну и ту же строку",
     "Один факт записан в нескольких строках, и исправить надо все",
     "Новое значение не помещается в столбец выбранного типа"
    ],
    "a": 2,
    "e": "Если телефон покупателя повторён в каждом заказе, легко исправить не все копии и получить противоречие."
   },
   {
    "q": "На какой стороне связи «один ко многим» ставят внешний ключ?",
    "o": [
     "На стороне «много»",
     "На стороне «один»",
     "На обеих сторонах сразу",
     "В отдельной таблице"
    ],
    "a": 0,
    "e": "У заказа ровно один покупатель, поэтому customer_id хранится в заказе."
   },
   {
    "q": "Как хранят связь «многие ко многим»?",
    "o": [
     "Списком номеров через запятую в одном столбце",
     "Отдельной таблицей, где каждая строка — одна пара",
     "Столбцами item1_id, item2_id, item3_id",
     "Двумя внешними ключами навстречу друг другу"
    ],
    "a": 1,
    "e": "Связующая таблица содержит два внешних ключа, их пара обычно и есть первичный ключ."
   },
   {
    "q": "Какая таблица нарушает первую нормальную форму?",
    "o": [
     "Таблица без столбца id",
     "Таблица, где есть значения NULL",
     "Таблица со столбцом tags, где лежит «чай, акция, новинка»",
     "Таблица с составным первичным ключом"
    ],
    "a": 2,
    "e": "1НФ требует одного неделимого значения в каждой ячейке."
   },
   {
    "q": "Ключ таблицы — пара (order_id, product_id). Какой столбец нарушает 2НФ?",
    "o": [
     "qty — количество товара в этом заказе",
     "price — цена товара в этом заказе",
     "product_name — название товара",
     "discount — скидка на товар в этом заказе"
    ],
    "a": 2,
    "e": "Название зависит только от product_id, то есть от части ключа."
   },
   {
    "q": "В employees есть department_id и department_phone. Что сделать для 3НФ?",
    "o": [
     "Сделать department_phone уникальным",
     "Добавить department_phone в первичный ключ",
     "Перенести телефон в таблицу departments",
     "Повторить телефон ещё и в таблице зарплат"
    ],
    "a": 2,
    "e": "Телефон зависит от отдела, а не от сотрудника, значит, это сведения об отделе."
   },
   {
    "q": "Почему цена хранится в order_items, если она уже есть в products?",
    "o": [
     "Так быстрее работает внешний ключ на товар",
     "Это цена на момент покупки, она не должна меняться потом",
     "Этого требует вторая нормальная форма",
     "Без неё MySQL не сможет соединить таблицы"
    ],
    "a": 1,
    "e": "Это другой факт: цена товара завтра изменится, а старый чек — нет."
   },
   {
    "q": "Что произойдёт с CHECK (price >= 0), если price равно NULL?",
    "o": [
     "Сервер вернёт ошибку 3819",
     "Строка будет принята",
     "NULL заменится нулём",
     "Строка будет молча пропущена"
    ],
    "a": 1,
    "e": "CHECK отклоняет только ложное условие. Чтобы запретить пустую цену, нужен ещё NOT NULL."
   },
   {
    "q": "Что в MySQL 8.4 означает кодировка utf8mb3?",
    "o": [
     "Полный UTF-8 с эмодзи",
     "Кодировка только для латинских букв",
     "Новое имя для utf8mb4",
     "Урезанный UTF-8, до 3 байтов на символ"
    ],
    "a": 3,
    "e": "В utf8mb3 не помещаются эмодзи и другие четырёхбайтные символы. Выбирайте utf8mb4."
   },
   {
    "q": "Когда уместна денормализация?",
    "o": [
     "Всегда, это упрощает запросы",
     "Когда есть измеренная причина и понятно, как обновлять копию",
     "Когда не хочется писать JOIN",
     "До начала проектирования таблиц"
    ],
    "a": 1,
    "e": "Повтор данных ускоряет чтение, но требует следить, чтобы копии не разошлись."
   }
  ]
 },
 {
  "id": "my-4-2",
  "body": "## Программы внутри базы\nДо сих пор база хранила только данные, а запросы присылала программа. Но MySQL умеет хранить и сами запросы, и целые небольшие программы. Для этого есть пять видов объектов:\n- **представление** (view) — сохранённый `SELECT`, к которому обращаются как к таблице;\n- **процедура** — именованный набор команд, его запускают словом `CALL`;\n- **функция** — вычисляет и возвращает одно значение, её пишут прямо внутри запроса;\n- **триггер** — срабатывает сам при вставке, изменении или удалении строки;\n- **событие** (event) — выполняется по расписанию.\n\nВсе примеры урока используют две таблицы:\n```sql\nCREATE TABLE products (\n    id    INT PRIMARY KEY,\n    name  VARCHAR(50) NOT NULL,\n    price DECIMAL(10,2) NOT NULL,\n    stock INT NOT NULL\n);\nCREATE TABLE sales (\n    id         INT AUTO_INCREMENT PRIMARY KEY,\n    product_id INT NOT NULL,\n    qty        INT NOT NULL,\n    sold_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP\n);\nINSERT INTO products VALUES (1, 'Чай', 25, 40), (2, 'Кофе', 200, 5), (3, 'Мёд', 150, 0);\nINSERT INTO sales (product_id, qty, sold_at) VALUES\n    (1, 2, '2026-03-01 10:00:00'), (1, 3, '2026-03-02 11:00:00'), (2, 1, '2026-03-02 12:00:00');\n```\n\n## Представления (VIEW)\nДопустим, отчёт о продажах нужен в трёх местах программы. Можно трижды скопировать длинный запрос, а можно один раз сохранить его под именем:\n```sql\nCREATE VIEW product_sales AS\nSELECT p.id, p.name, COALESCE(SUM(s.qty), 0) AS sold\nFROM products AS p\nLEFT JOIN sales AS s ON s.product_id = p.id\nGROUP BY p.id, p.name;\n\nSELECT name, sold FROM product_sales WHERE sold > 0 ORDER BY sold DESC;\n-- Чай  | 5\n-- Кофе | 1\n```\nПредставление **не хранит данные**. При каждом обращении сервер выполняет запрос заново, поэтому результат всегда свежий. Отсюда и обратная сторона: быстрее запрос от этого не станет. Готовых «материализованных» представлений, которые хранят результат, в MySQL 8.4 нет — вместо них делают обычную таблицу с итогами и обновляют её.\n\nЗачем нужны представления:\n- **простота** — сложный запрос с несколькими `JOIN` получает короткое имя;\n- **безопасность** — сотруднику дают доступ к представлению без столбцов с зарплатой или телефоном, а не ко всей таблице;\n- **стабильность** — таблицу разделили на две, а представление со старым именем продолжает работать.\n\nЗаменить определение можно командой `CREATE OR REPLACE VIEW`, удалить — `DROP VIEW product_sales`. Посмотреть текст поможет `SHOW CREATE VIEW product_sales`.\n\n### Изменение данных через представление\nЕсли представление простое — одна таблица, без группировки, `DISTINCT`, `UNION` и агрегатов, — через него можно делать `INSERT`, `UPDATE` и `DELETE`. Слова `WITH CHECK OPTION` запрещают записать строку, которая в это представление не попадёт:\n```sql\nCREATE VIEW cheap_products AS\nSELECT id, name, price, stock FROM products WHERE price < 100\nWITH CHECK OPTION;\n\nUPDATE cheap_products SET price = 500 WHERE id = 1;\n-- ERROR 1369 (HY000): CHECK OPTION failed 'shop.cheap_products'\n```\nДве ловушки. Во-первых, `SELECT *` в представлении разворачивается в список столбцов в момент создания: добавленный позже столбец в нём не появится. Во-вторых, если удалить таблицу, представление останется, но любое обращение к нему закончится ошибкой 1356.\n\n## Хранимые процедуры\n**Процедура** — это несколько команд под одним именем. Тело стоит между `BEGIN` и `END`, каждая команда внутри кончается точкой с запятой.\n\n### Зачем нужен DELIMITER\nКлиент `mysql` отправляет команду серверу, как только видит `;`. В процедуре точек с запятой много, и клиент отправил бы только её начало. Поэтому разделитель на время меняют:\n```sql\nDELIMITER //\nCREATE PROCEDURE sell(IN p_product INT, IN p_qty INT)\nBEGIN\n    INSERT INTO sales (product_id, qty) VALUES (p_product, p_qty);\n    UPDATE products SET stock = stock - p_qty WHERE id = p_product;\nEND//\nDELIMITER ;\n\nCALL sell(1, 4);\nSELECT stock FROM products WHERE id = 1;    -- 36\n```\n`DELIMITER` — команда **клиента**, а не сервера. Из Python её не отправляют: драйвер передаёт весь текст процедуры одним запросом, и менять разделитель незачем.\n\n### Параметры, переменные, условия\nПараметры бывают трёх видов: `IN` — входной (по умолчанию), `OUT` — через него процедура возвращает значение, `INOUT` — и то и другое. Внутри доступны переменные (`DECLARE`), присваивание `SET`, запись результата запроса `SELECT ... INTO`, условие `IF`, циклы `WHILE` и `REPEAT`.\n```sql\nDELIMITER //\nCREATE PROCEDURE stock_status(IN p_product INT, OUT p_status VARCHAR(20))\nBEGIN\n    DECLARE v_stock INT;\n    SELECT stock INTO v_stock FROM products WHERE id = p_product;\n    IF v_stock IS NULL THEN\n        SET p_status = 'нет товара';\n    ELSEIF v_stock = 0 THEN\n        SET p_status = 'закончился';\n    ELSE\n        SET p_status = 'в наличии';\n    END IF;\nEND//\nDELIMITER ;\n\nCALL stock_status(3, @result);\nSELECT @result;                             -- закончился\n```\nИмя с `@` — переменная сеанса, она живёт до отключения. Все `DECLARE` пишут в самом начале блока, до других команд.\n\n> Не называйте параметр так же, как столбец. В условии `WHERE id = id` обе стороны станут параметром, и условие окажется истинным для всех строк. Приставка `p_` спасает от этой ошибки.\n\n### Своя ошибка: SIGNAL\nПроцедура может остановить работу и сообщить об ошибке. Код `45000` означает «ошибка, которую объявил сам программист»:\n```sql\nDELIMITER //\nCREATE PROCEDURE safe_sell(IN p_product INT, IN p_qty INT)\nBEGIN\n    IF p_qty <= 0 THEN\n        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Количество должно быть больше нуля';\n    END IF;\n    CALL sell(p_product, p_qty);\nEND//\nDELIMITER ;\n\nCALL safe_sell(1, 0);\n-- ERROR 1644 (45000): Количество должно быть больше нуля\n```\nПрограмма на Python получит обычное исключение драйвера с этим текстом.\n\n## Функции\n**Функция** возвращает ровно одно значение, и её вызывают внутри запроса, как встроенную `ROUND`:\n```sql\nDELIMITER //\nCREATE FUNCTION with_discount(p_price DECIMAL(10,2), p_percent INT)\nRETURNS DECIMAL(10,2)\nDETERMINISTIC\nBEGIN\n    RETURN ROUND(p_price * (100 - p_percent) / 100, 2);\nEND//\nDELIMITER ;\n\nSELECT name, with_discount(price, 10) AS new_price FROM products ORDER BY id;\n-- Чай  | 22.50\n-- Кофе | 180.00\n-- Мёд  | 135.00\n```\n`DETERMINISTIC` — обещание: при одинаковых аргументах результат всегда одинаков. Если функция читает таблицы, пишут `READS SQL DATA`. Если не указать ни того ни другого, сервер с включённым двоичным журналом (в 8.4 он включён по умолчанию) откажет с ошибкой 1418.\n\nЧем функция отличается от процедуры:\n- функцию пишут в `SELECT`, процедуру запускают отдельной командой `CALL`;\n- функция возвращает одно значение, процедура — сколько угодно через `OUT` или целые таблицы результатов;\n- в функции нельзя завершать транзакции, в процедуре можно.\n\nОсторожно с функцией в условии: `WHERE with_discount(price, 10) < 100` вычислит её для каждой строки таблицы. На миллионе строк это очень медленно.\n\n## Триггеры\n**Триггер** — код, который сервер сам выполняет при изменении строк таблицы. Для него указывают время (`BEFORE` — до или `AFTER` — после) и событие (`INSERT`, `UPDATE`, `DELETE`). Слова `FOR EACH ROW` означают: один раз на каждую затронутую строку.\n\nВнутри доступны две «строки»: `NEW` — новая, `OLD` — старая. При вставке есть только `NEW`, при удалении только `OLD`, при изменении — обе.\n```sql\nCREATE TABLE price_log (\n    product_id INT, old_price DECIMAL(10,2), new_price DECIMAL(10,2),\n    changed_at DATETIME DEFAULT CURRENT_TIMESTAMP\n);\nDELIMITER //\nCREATE TRIGGER products_price_audit\nAFTER UPDATE ON products\nFOR EACH ROW\nBEGIN\n    IF OLD.price <> NEW.price THEN\n        INSERT INTO price_log (product_id, old_price, new_price)\n        VALUES (OLD.id, OLD.price, NEW.price);\n    END IF;\nEND//\nDELIMITER ;\n\nUPDATE products SET price = 30 WHERE id = 1;\nUPDATE products SET stock = 10 WHERE id = 2;    -- цена та же, записи не будет\nSELECT product_id, old_price, new_price FROM price_log;\n-- 1 | 25.00 | 30.00\n```\n\n### BEFORE: проверить или исправить\nВ `BEFORE` строка ещё не записана, поэтому значение можно поправить (`SET NEW.столбец = ...`) или отказать через `SIGNAL`:\n```sql\nDELIMITER //\nCREATE TRIGGER products_clean_name\nBEFORE INSERT ON products\nFOR EACH ROW\nBEGIN\n    SET NEW.name = TRIM(NEW.name);\n    IF NEW.name = '' THEN\n        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Пустое название';\n    END IF;\nEND//\nDELIMITER ;\n\nINSERT INTO products VALUES (4, '  Рис  ', 18, 100);\nSELECT CONCAT('[', name, ']') AS name FROM products WHERE id = 4;    -- [Рис]\n```\nВ `AFTER` менять `NEW` поздно: сервер ответит ошибкой 1362 при создании триггера.\n\n### Ограничения триггеров\n- Триггер не может менять **ту же таблицу**, на которой сработал, — будет ошибка 1442.\n- Ошибка в триггере отменяет всю команду, которая его вызвала.\n- `TRUNCATE` не вызывает триггеры `DELETE`, и в MySQL 8.4 каскадное удаление по внешнему ключу их тоже не запускает.\n- Каждая строка получает свой запуск: вставка 100 000 строк выполнит код 100 000 раз.\n\nОдну и ту же работу нельзя поручать дважды. Если остаток уменьшает процедура, такой же триггер на `sales` спишет товар второй раз.\n\n### Триггеры в тренажёре\nВ заданиях урока триггеры работают в SQLite прямо в браузере. Отличия такие: `DELIMITER` не нужен, а `IF` внутри триггера нет. Условие записывают через `INSERT ... SELECT ... WHERE`, и такая запись верна и в MySQL:\n```sql\nCREATE TABLE stock_log (product_id INT, old_stock INT, new_stock INT);\nDELIMITER //\nCREATE TRIGGER products_stock_audit AFTER UPDATE ON products FOR EACH ROW\nBEGIN\n    INSERT INTO stock_log (product_id, old_stock, new_stock)\n    SELECT OLD.id, OLD.stock, NEW.stock\n    WHERE OLD.stock <> NEW.stock;\nEND//\nDELIMITER ;\n```\n`SELECT` без `FROM` создаёт одну строку из `OLD` и `NEW`, а `WHERE` решает, вставлять ли её.\n\n## События по расписанию\n**Событие** — команда, которую сервер выполняет сам в заданное время. Расписание бывает разовым (`AT`) и повторяющимся (`EVERY`):\n```sql\nCREATE EVENT clean_price_log\nON SCHEDULE EVERY 1 DAY STARTS '2027-01-01 03:00:00'\nDO\n    DELETE FROM price_log WHERE changed_at < NOW() - INTERVAL 90 DAY;\n\nCREATE EVENT new_year_sale\nON SCHEDULE AT CURRENT_TIMESTAMP + INTERVAL 1 HOUR\nDO\n    UPDATE products SET price = ROUND(price * 0.9, 2);\n\nALTER EVENT clean_price_log DISABLE;     -- временно выключить\nDROP EVENT new_year_sale;\n```\nЗа часами следит планировщик, в MySQL 8 он включён по умолчанию. Проверить можно так: `SELECT @@event_scheduler;` — ответ `ON`. Список событий показывает `SHOW EVENTS`. Разовое событие после выполнения удаляется само, если не добавить `ON COMPLETION PRESERVE`.\n\nО чём помнить:\n- если событие с ошибкой, вы этого не увидите на экране: сообщение попадёт только в журнал ошибок сервера;\n- пока сервер выключен, пропущенные запуски не накапливаются;\n- если событие выполняется дольше своего интервала, может стартовать второе, поэтому интервал берут с запасом.\n\n## Когда логику держать в базе\nУдобно, когда данные защищает и обслуживает сама база, но прятать туда всю программу не стоит.\n\n**За базу:** правило выполняется для любой программы; меньше обращений по сети; можно дать право только на процедуру, а не на таблицы.\n\n**Против:** такой код труднее тестировать, отлаживать и хранить в Git; триггеры срабатывают незаметно, и новичок в проекте долго ищет, «кто меняет остаток»; сервер базы труднее масштабировать, чем сервер приложения.\n\nРазумные правила:\n- проверку простых условий поручают ограничениям `CHECK`, `UNIQUE`, `FOREIGN KEY`, а не триггерам;\n- журнал изменений — хорошая работа для триггера;\n- очистка старых строк — для события;\n- расчёт цен, скидок, отправка писем — для кода приложения;\n- текст каждого объекта хранят в Git вместе с программой, файлами `.sql`.\n\n## Итоги\n- Представление — сохранённый запрос без собственных данных.\n- Процедуру вызывают через `CALL`, функцию — внутри запроса; функции нужен `DETERMINISTIC` или `READS SQL DATA`.\n- `DELIMITER` нужен только клиенту `mysql`.\n- Триггер видит `OLD` и `NEW`; исправить или отклонить строку можно только в `BEFORE`.\n- Событие выполняет команду по расписанию, за ошибками следят в журнале.\n- Чем меньше скрытой логики, тем понятнее проект.",
  "tasks": [
   {
    "q": "Для каждой из пяти задач выберите самый подходящий объект базы.\n\n1. Каждую ночь удалять сообщения старше года.\n2. Дать отделу продаж короткое имя для длинного SELECT с тремя JOIN.\n3. При любом изменении зарплаты автоматически записывать старое и новое значение в журнал.\n4. Вычислять цену с налогом прямо внутри SELECT, как встроенную функцию ROUND.\n5. По команде программы выполнить три изменения подряд одним вызовом CALL.\n\nЧто нужно написать:\nПять строк, в каждой одно слово из списка: представление, процедура, функция, триггер, событие. Порядок строк — как у задач.",
    "lang": "text",
    "starter": "",
    "solution": "событие\nпредставление\nтриггер\nфункция\nпроцедура",
    "method": "Ищите ключевое слово: «каждую ночь» — расписание, «имя для SELECT» — представление, «при любом изменении автоматически» — триггер, «внутри SELECT» — функция, «CALL» — процедура.",
    "tests": [
     {
      "check": "lines.length === 5 && /^(1[.) ]+)?(событие|event)\\.?$/i.test(lines[0]) && /^(2[.) ]+)?(представление|view)\\.?$/i.test(lines[1])",
      "label": "Ночная очистка и длинный SELECT"
     },
     {
      "check": "lines.length === 5 && /^(3[.) ]+)?(триггер|trigger)\\.?$/i.test(lines[2])",
      "label": "Журнал зарплат"
     },
     {
      "check": "lines.length === 5 && /^(4[.) ]+)?(функция|function)\\.?$/i.test(lines[3]) && /^(5[.) ]+)?(процедура|procedure)\\.?$/i.test(lines[4])",
      "label": "Цена с налогом и три изменения"
     }
    ]
   },
   {
    "q": "Создайте представление available_products с товарами, которые есть в наличии (остаток больше нуля). Затем выберите из него всё.\n\nТаблицы:\nproducts — товары. Столбцы: id (целое число, ключ), name (строка), price (целое число), stock (целое число, остаток).\n\nВыходные данные:\nПоследним запросом выведите из представления столбцы id, name и price, сортировка по цене, при равенстве — по id. Хотя бы один товар в наличии есть всегда.",
    "lang": "sql",
    "starter": "",
    "solution": "CREATE VIEW available_products AS\nSELECT id, name, price\nFROM products\nWHERE stock > 0;\nSELECT id, name, price FROM available_products ORDER BY price, id;",
    "method": "Условие на остаток спрятано внутри представления, поэтому второй запрос короткий. Порядок строк задаём в самом запросе: сортировка внутри представления не гарантирует порядок снаружи.",
    "tests": [
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), price INT, stock INT);\nINSERT INTO products VALUES (1, 'Чай', 25, 40), (2, 'Кофе', 200, 0), (3, 'Сахар', 12, 7);",
      "expected": "3|Сахар|12\n1|Чай|25"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), price INT, stock INT);\nINSERT INTO products VALUES (5, 'Рис', 18, 1), (2, 'Соль', 18, 3), (9, 'Мёд', 150, 0);",
      "expected": "2|Соль|18\n5|Рис|18"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), price INT, stock INT);\nINSERT INTO products VALUES (1, 'Масло', 60, 2);",
      "expected": "1|Масло|60"
     }
    ]
   },
   {
    "q": "Создайте представление customer_totals: для каждого покупателя сумма всех его заказов. Затем с его помощью найдите покупателей, чья сумма больше средней суммы по всем покупателям из этого представления.\n\nТаблицы:\norders — заказы. Столбцы: id (целое число, ключ), customer (строка, имя), total (целое число, сумма заказа).\n\nВыходные данные:\nПоследним запросом выведите два столбца: имя и сумму. Сортировка по сумме по убыванию, при равенстве — по имени. Хотя бы один такой покупатель есть всегда.",
    "lang": "sql",
    "starter": "",
    "solution": "CREATE VIEW customer_totals AS\nSELECT customer, SUM(total) AS amount\nFROM orders\nGROUP BY customer;\nSELECT customer, amount\nFROM customer_totals\nWHERE amount > (SELECT AVG(amount) FROM customer_totals)\nORDER BY amount DESC, customer;",
    "method": "К представлению обращаемся дважды: за списком и за средним. Без представления пришлось бы два раза писать группировку. Среднее от amount — это среднее по покупателям, а не по заказам.",
    "tests": [
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, customer VARCHAR(50), total INT);\nINSERT INTO orders VALUES (1, 'Алим', 100), (2, 'Зарина', 300), (3, 'Алим', 50), (4, 'Тимур', 30);",
      "expected": "Зарина|300"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, customer VARCHAR(50), total INT);\nINSERT INTO orders VALUES (1, 'Анна', 10), (2, 'Мадина', 70), (3, 'Фарход', 40), (4, 'Фарход', 30), (5, 'Мадина', 5);",
      "expected": "Мадина|75\nФарход|70"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, customer VARCHAR(50), total INT);\nINSERT INTO orders VALUES (1, 'Зоя', 1), (2, 'Алим', 5), (3, 'Алим', 5);",
      "expected": "Алим|10"
     }
    ]
   },
   {
    "q": "Напишите для MySQL хранимую процедуру change_price, которая меняет цену одного товара.\n\nЧто нужно написать:\nКоманду CREATE PROCEDURE change_price с двумя входными параметрами в таком порядке: p_id типа INT и p_price типа DECIMAL(10,2). Тело — одна команда UPDATE таблицы products: столбцу price присвоить p_price у товара, чей id равен p_id. После процедуры вызовите её для товара 7 с ценой 99.50. Менять DELIMITER можно, но не обязательно.",
    "lang": "text",
    "starter": "",
    "solution": "DELIMITER //\nCREATE PROCEDURE change_price(IN p_id INT, IN p_price DECIMAL(10,2))\nBEGIN\n    UPDATE products SET price = p_price WHERE id = p_id;\nEND//\nDELIMITER ;\n\nCALL change_price(7, 99.50);",
    "method": "Слово IN можно не писать, параметр входной по умолчанию. Приставка p_ отличает параметры от столбцов: если назвать параметр id, условие WHERE id = id станет истинным для всех строк и цена изменится у всех товаров.",
    "tests": [
     {
      "check": "/create (definer ?= ?\\S+ )?procedure (if not exists )?change_price ?\\( ?(in )?p_id int ?, ?(in )?p_price decimal ?\\( ?10 ?, ?2 ?\\) ?\\)/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Заголовок и параметры"
     },
     {
      "check": "/update products set (products\\.)?price ?= ?p_price where (products\\.)?(id ?= ?p_id|p_id ?= ?(products\\.)?id) ?(;|end|\\/\\/|\\$\\$)/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Команда UPDATE с условием"
     },
     {
      "check": "/call change_price ?\\( ?7 ?, ?99\\.50? ?\\)/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Вызов процедуры"
     }
    ]
   },
   {
    "q": "Планировщик выполняет повторяющееся событие в момент старта, а затем через равные промежутки. Определите ближайший запуск строго после текущего времени.\n\nВходные данные:\nТри строки: время старта в виде ГГГГ-ММ-ДД ЧЧ:ММ, интервал в минутах (целое число от 1 до 100000), текущее время в том же виде, что и старт.\n\nВыходные данные:\nОдна строка — время ближайшего запуска в виде ГГГГ-ММ-ДД ЧЧ:ММ. Если старт ещё не наступил, это само время старта.",
    "lang": "python",
    "starter": "",
    "solution": "from datetime import datetime, timedelta\n\nfmt = \"%Y-%m-%d %H:%M\"\nstart = datetime.strptime(input().strip(), fmt)\nstep = timedelta(minutes=int(input()))\nnow = datetime.strptime(input().strip(), fmt)\nif now < start:\n    print(start.strftime(fmt))\nelse:\n    passed = (now - start) // step\n    print((start + step * (passed + 1)).strftime(fmt))",
    "method": "Целочисленное деление одного промежутка времени на другой показывает, сколько полных интервалов прошло. Следующий запуск — на один интервал дальше. Если текущее время точно совпало с запуском, нужен следующий, поэтому прибавляем единицу и в этом случае.",
    "tests": [
     {
      "input": "2026-01-01 03:00\n1440\n2026-01-05 12:30",
      "expected": "2026-01-06 03:00"
     },
     {
      "input": "2026-05-01 00:00\n60\n2026-04-30 23:59",
      "expected": "2026-05-01 00:00"
     },
     {
      "input": "2026-02-28 22:00\n90\n2026-02-28 23:30",
      "expected": "2026-03-01 01:00"
     }
    ]
   },
   {
    "q": "Напишите для MySQL функцию full_price, которая возвращает цену с налогом.\n\nЧто нужно написать:\nКоманду CREATE FUNCTION full_price с двумя параметрами: p_price типа DECIMAL(10,2) и p_tax типа INT (налог в процентах). Функция возвращает DECIMAL(10,2), объявлена как DETERMINISTIC и возвращает p_price * (100 + p_tax) / 100. Округлять через ROUND(..., 2) можно, но не обязательно. Менять DELIMITER тоже не обязательно.",
    "lang": "text",
    "starter": "",
    "solution": "DELIMITER //\nCREATE FUNCTION full_price(p_price DECIMAL(10,2), p_tax INT)\nRETURNS DECIMAL(10,2)\nDETERMINISTIC\nBEGIN\n    RETURN p_price * (100 + p_tax) / 100;\nEND//\nDELIMITER ;",
    "method": "В заголовке стоит RETURNS с типом результата, а в теле RETURN со значением. DETERMINISTIC обещает одинаковый результат для одинаковых аргументов, без такой пометки сервер с двоичным журналом вернёт ошибку 1418. Слов IN и OUT у параметров функции не бывает.",
    "tests": [
     {
      "check": "/create (definer ?= ?\\S+ )?function (if not exists )?full_price ?\\( ?p_price decimal ?\\( ?10 ?, ?2 ?\\) ?, ?p_tax int ?\\)/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Заголовок и параметры"
     },
     {
      "check": "(c => /\\) ?returns decimal ?\\( ?10 ?, ?2 ?\\)/i.test(c) && /(?<!not )\\bdeterministic\\b/i.test(c) && !/not deterministic/i.test(c))(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Тип результата и DETERMINISTIC"
     },
     {
      "check": "/\\breturn (round\\( ?)?\\(?p_price ?\\* ?\\( ?(100 ?\\+ ?p_tax|p_tax ?\\+ ?100) ?\\)\\)? ?\\/ ?100( ?, ?2 ?\\))? ?(;|\\/\\/|\\$\\$|$)/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \").trim())",
      "label": "Возвращаемое значение"
     }
    ]
   },
   {
    "q": "Создайте триггер sales_after_insert: после вставки строки в sales он уменьшает остаток этого товара на проданное количество. Затем вставьте две продажи одной командой: номер 101 — товар 1, 3 штуки; номер 102 — товар 2, 1 штука.\n\nТаблицы:\nproducts — товары. Столбцы: id (целое число, ключ), name (строка), stock (целое число, остаток). Товары 1 и 2 есть всегда.\nsales — продажи. Столбцы: id (целое число, ключ), product_id (целое число), qty (целое число).\n\nВыходные данные:\nПоследним запросом выведите id и stock всех товаров, сортировка по id. Команда DELIMITER в тренажёре не нужна.",
    "lang": "sql",
    "starter": "",
    "solution": "CREATE TRIGGER sales_after_insert\nAFTER INSERT ON sales\nFOR EACH ROW\nBEGIN\n    UPDATE products SET stock = stock - NEW.qty WHERE id = NEW.product_id;\nEND;\nINSERT INTO sales (id, product_id, qty) VALUES (101, 1, 3), (102, 2, 1);\nSELECT id, stock FROM products ORDER BY id;",
    "method": "Триггер срабатывает отдельно для каждой вставленной строки, поэтому одна команда INSERT уменьшит остаток у двух товаров. NEW.qty и NEW.product_id — значения только что вставленной строки. Без WHERE остаток уменьшился бы у всех товаров.",
    "tests": [
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), stock INT);\nCREATE TABLE sales (id INT PRIMARY KEY, product_id INT, qty INT);\nINSERT INTO products VALUES (1, 'Чай', 40), (2, 'Кофе', 5);",
      "expected": "1|37\n2|4"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), stock INT);\nCREATE TABLE sales (id INT PRIMARY KEY, product_id INT, qty INT);\nINSERT INTO products VALUES (1, 'Рис', 3), (2, 'Соль', 100), (3, 'Мёд', 9);",
      "expected": "1|0\n2|99\n3|9"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), stock INT);\nCREATE TABLE sales (id INT PRIMARY KEY, product_id INT, qty INT);\nINSERT INTO products VALUES (1, 'Сахар', 12), (2, 'Масло', 1), (7, 'Хлеб', 0);\nINSERT INTO sales VALUES (1, 7, 5);",
      "expected": "1|9\n2|0\n7|0"
     }
    ]
   },
   {
    "q": "Напишите для MySQL событие, которое каждый день удаляет старые сеансы пользователей.\n\nЧто нужно написать:\nКоманду CREATE EVENT с именем clean_sessions: повторять каждый 1 день (EVERY), действие — удалить из таблицы sessions строки, у которых last_seen раньше, чем текущий момент минус 30 дней. Для текущего момента подойдёт NOW() или CURRENT_TIMESTAMP. Время старта можно указать, а можно не указывать.",
    "lang": "text",
    "starter": "",
    "solution": "CREATE EVENT clean_sessions\nON SCHEDULE EVERY 1 DAY\nDO\n    DELETE FROM sessions WHERE last_seen < NOW() - INTERVAL 30 DAY;",
    "method": "ON SCHEDULE EVERY задаёт повторение, после DO стоит команда. Граница вычисляется при каждом запуске, поэтому событие всегда удаляет данные старше 30 дней от сегодняшнего дня. Перепутать знак сравнения опасно: с «>» удалятся все свежие сеансы.",
    "tests": [
     {
      "check": "/create event (if not exists )?clean_sessions on schedule every '?(1'? day|24'? hour)\\b/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Имя и расписание"
     },
     {
      "check": "/\\bdo (begin )?delete from sessions where /i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Удаление из нужной таблицы"
     },
     {
      "check": "/where (last_seen ?<=? ?(\\(? ?(now ?\\(\\)|current_timestamp(\\(\\))?|sysdate\\(\\)) ?- ?interval '?30'? day ?\\)?|(date_sub|subdate) ?\\( ?(now ?\\(\\)|current_timestamp(\\(\\))?|sysdate\\(\\)) ?, ?interval '?30'? day ?\\))|(now ?\\(\\)|current_timestamp(\\(\\))?) ?- ?interval '?30'? day >=? ?last_seen) ?(;|end|$)/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \").trim())",
      "label": "Условие на 30 дней"
     }
    ]
   },
   {
    "q": "Создайте триггер salary_audit: при изменении строки в employees он записывает в salary_log номер сотрудника, старую и новую зарплату, но только если зарплата действительно изменилась. Затем поднимите зарплату до 1000 всем, у кого она меньше 1000, и назначьте отдел «Склад» сотруднику с номером 1.\n\nТаблицы:\nemployees — сотрудники. Столбцы: id (целое число, ключ), department (строка), salary (целое число). Сотрудник 1 есть всегда.\nsalary_log — журнал. Столбцы: employee_id, old_salary, new_salary (все — целые числа).\n\nВыходные данные:\nПоследним запросом выведите все столбцы журнала, сортировка по номеру сотрудника. Хотя бы одна зарплата меньше 1000 есть всегда. Команда DELIMITER в тренажёре не нужна.",
    "lang": "sql",
    "starter": "",
    "solution": "CREATE TRIGGER salary_audit\nAFTER UPDATE ON employees\nFOR EACH ROW\nBEGIN\n    INSERT INTO salary_log (employee_id, old_salary, new_salary)\n    SELECT OLD.id, OLD.salary, NEW.salary\n    WHERE OLD.salary <> NEW.salary;\nEND;\nUPDATE employees SET salary = 1000 WHERE salary < 1000;\nUPDATE employees SET department = 'Склад' WHERE id = 1;\nSELECT employee_id, old_salary, new_salary FROM salary_log ORDER BY employee_id;",
    "method": "Триггер AFTER UPDATE видит строку до и после изменения. Смена отдела тоже его запускает, но условие OLD.salary <> NEW.salary не даёт записать лишнее. В MySQL чаще пишут IF ... THEN, а запись через SELECT ... WHERE работает и там, и в тренажёре.",
    "tests": [
     {
      "setup": "CREATE TABLE employees (id INT PRIMARY KEY, department VARCHAR(50), salary INT);\nCREATE TABLE salary_log (employee_id INT, old_salary INT, new_salary INT);\nINSERT INTO employees VALUES (1, 'Касса', 800), (2, 'Касса', 1500), (3, 'Офис', 999);",
      "expected": "1|800|1000\n3|999|1000"
     },
     {
      "setup": "CREATE TABLE employees (id INT PRIMARY KEY, department VARCHAR(50), salary INT);\nCREATE TABLE salary_log (employee_id INT, old_salary INT, new_salary INT);\nINSERT INTO employees VALUES (1, 'Офис', 2000), (4, 'Касса', 1);",
      "expected": "4|1|1000"
     },
     {
      "setup": "CREATE TABLE employees (id INT PRIMARY KEY, department VARCHAR(50), salary INT);\nCREATE TABLE salary_log (employee_id INT, old_salary INT, new_salary INT);\nINSERT INTO employees VALUES (2, 'Офис', 700), (1, 'Касса', 1000), (5, 'Касса', 700);",
      "expected": "2|700|1000\n5|700|1000"
     }
    ]
   },
   {
    "q": "Напишите для MySQL триггер, который не даёт записать заказ с нулевым или отрицательным количеством.\n\nЧто нужно написать:\nКоманду CREATE TRIGGER с именем order_items_check: он срабатывает до вставки (BEFORE INSERT) в таблицу order_items, для каждой строки. Если новое значение qty меньше или равно нулю, триггер останавливает вставку командой SIGNAL с кодом SQLSTATE '45000' и любым непустым текстом MESSAGE_TEXT.",
    "lang": "text",
    "starter": "",
    "solution": "DELIMITER //\nCREATE TRIGGER order_items_check\nBEFORE INSERT ON order_items\nFOR EACH ROW\nBEGIN\n    IF NEW.qty <= 0 THEN\n        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Количество должно быть больше нуля';\n    END IF;\nEND//\nDELIMITER ;",
    "method": "Новая строка доступна под именем NEW, строки OLD при вставке нет. SIGNAL прерывает команду INSERT целиком. Для такого простого правила в новом проекте лучше CHECK (qty > 0), а триггер пригодится, когда для проверки нужно заглянуть в другую таблицу.",
    "tests": [
     {
      "check": "/create trigger (if not exists )?order_items_check before insert on order_items for each row/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Имя, время и таблица"
     },
     {
      "check": "/\\bif \\(? ?(new\\.qty ?(<= ?0|< ?1)|0 ?>= ?new\\.qty|1 ?> ?new\\.qty|not ?\\(? ?new\\.qty ?> ?0 ?\\)?) ?\\)? ?then\\b/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Условие на новое количество"
     },
     {
      "check": "/then signal sqlstate (value )?['\"]45000['\"] set message_text ?= ?(['\"])\\s*[^\\s'\"][^'\"]*\\2 ?; ?end if ?;/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Команда SIGNAL с текстом"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что хранит обычное представление в MySQL?",
    "o": [
     "Копию строк на момент создания",
     "Только текст запроса SELECT",
     "Индекс по выбранным столбцам",
     "Результат последнего обращения"
    ],
    "a": 1,
    "e": "При каждом обращении запрос выполняется заново, поэтому данные всегда свежие."
   },
   {
    "q": "Зачем в клиенте mysql меняют DELIMITER перед созданием процедуры?",
    "o": [
     "Чтобы процедура выполнялась быстрее",
     "Чтобы клиент не отправил команду на первой же точке с запятой",
     "Чтобы сервер разрешил BEGIN и END",
     "Чтобы можно было использовать параметры OUT"
    ],
    "a": 1,
    "e": "DELIMITER — команда клиента. Без неё серверу ушёл бы только кусок текста до первой «;»."
   },
   {
    "q": "Как запустить процедуру report с параметром 5?",
    "o": [
     "SELECT report(5);",
     "CALL report(5);",
     "RUN report 5;",
     "EXECUTE report(5);"
    ],
    "a": 1,
    "e": "Процедуры вызывают командой CALL, внутри SELECT пишут функции."
   },
   {
    "q": "Что означает DETERMINISTIC у функции?",
    "o": [
     "При одинаковых аргументах результат всегда одинаков",
     "Функция не принимает аргументов",
     "Функция выполняется только один раз",
     "Функция может изменять таблицы"
    ],
    "a": 0,
    "e": "Это обещание программиста. Например, функция, зависящая от NOW(), им быть не может."
   },
   {
    "q": "Какие строки доступны в триггере AFTER DELETE?",
    "o": [
     "Только NEW",
     "И OLD, и NEW",
     "Ни одна из них",
     "Только OLD"
    ],
    "a": 3,
    "e": "При удалении новой строки нет, есть только старая — OLD."
   },
   {
    "q": "В каком триггере можно изменить значение командой SET NEW.name = ...?",
    "o": [
     "BEFORE INSERT",
     "AFTER INSERT",
     "AFTER UPDATE",
     "BEFORE DELETE"
    ],
    "a": 0,
    "e": "Изменить строку можно только до записи. При удалении строки NEW не существует."
   },
   {
    "q": "Команда UPDATE изменила 50 строк. Сколько раз сработает триггер FOR EACH ROW?",
    "o": [
     "Один раз",
     "Два раза: до и после",
     "50 раз",
     "Столько, сколько столбцов изменилось"
    ],
    "a": 2,
    "e": "FOR EACH ROW означает отдельный запуск для каждой затронутой строки."
   },
   {
    "q": "Триггер на таблице accounts делает UPDATE accounts. Что будет?",
    "o": [
     "Триггер будет вызывать сам себя бесконечно",
     "Ошибка: таблица уже используется командой, вызвавшей триггер",
     "Изменится только та строка, что вызвала триггер",
     "Сервер выполнит изменение позже по расписанию"
    ],
    "a": 1,
    "e": "MySQL запрещает триггеру менять таблицу, на которой он сработал, — ошибка 1442."
   },
   {
    "q": "Где искать ошибку, если событие по расписанию не выполнилось?",
    "o": [
     "В окне клиента, где его создавали",
     "В таблице, которую оно меняло",
     "В журнале ошибок сервера",
     "В выводе SHOW TABLES"
    ],
    "a": 2,
    "e": "Событие выполняет сервер без участия клиента, поэтому сообщения идут в журнал ошибок."
   },
   {
    "q": "Какую задачу лучше оставить коду приложения, а не базе?",
    "o": [
     "Расчёт скидок по сложным правилам акции",
     "Проверку, что количество больше нуля",
     "Запрет повторяющихся логинов",
     "Журнал изменений цены"
    ],
    "a": 0,
    "e": "Сложные и часто меняющиеся правила проще тестировать и хранить в Git как код приложения."
   }
  ]
 },
 {
  "id": "my-5-1",
  "body": "## Проблема: половина работы\nПеревод денег — это два изменения: снять с одного счёта и добавить на другой. Если между ними пропадёт электричество, деньги исчезнут. А если в ту же секунду другой человек переводит деньги с того же счёта, программы могут помешать друг другу.\n\nОбе беды решает **транзакция** — группа команд, которую сервер выполняет как одно целое. В уроке про Python вы уже вызывали `commit()` и `rollback()`. Теперь разберёмся, что при этом происходит внутри сервера и что бывает, когда транзакций много сразу.\n\nПримеры используют таблицу:\n```sql\nCREATE TABLE accounts (\n    id      INT PRIMARY KEY,\n    owner   VARCHAR(30) NOT NULL,\n    balance INT NOT NULL CHECK (balance >= 0)\n);\nINSERT INTO accounts VALUES (1, 'Алим', 500), (2, 'Зарина', 300);\n```\n\n## ACID: четыре обещания\n- **Atomicity, атомарность.** Выполняются либо все команды транзакции, либо ни одна.\n- **Consistency, согласованность.** Транзакция переводит базу из одного правильного состояния в другое: ограничения `CHECK`, `UNIQUE`, `FOREIGN KEY` не нарушены.\n- **Isolation, изоляция.** Одновременные транзакции не видят незаконченную работу друг друга.\n- **Durability, долговечность.** Если сервер ответил «подтверждено», изменения переживут даже внезапное отключение питания.\n\nДолговечность обеспечивает **журнал повтора** (redo log): до ответа клиенту сервер записывает изменения в журнал на диске, а сами таблицы обновляет позже. После сбоя он дочитывает журнал и доделывает работу. Атомарность держится на **журнале отмены** (undo log): там лежат старые версии строк, по которым можно вернуть всё назад.\n\n## COMMIT и ROLLBACK\nТранзакцию начинает `START TRANSACTION` (короткая форма — `BEGIN`), подтверждает `COMMIT`, отменяет `ROLLBACK`.\n```sql\nSTART TRANSACTION;\nUPDATE accounts SET balance = balance - 100 WHERE id = 1;\nUPDATE accounts SET balance = balance + 100 WHERE id = 2;\nCOMMIT;\nSELECT id, balance FROM accounts ORDER BY id;\n-- 1 | 400\n-- 2 | 400\n\nSTART TRANSACTION;\nDELETE FROM accounts;\nROLLBACK;                                  -- передумали\nSELECT COUNT(*) FROM accounts;             -- 2, ничего не пропало\n```\n\n### Режим autocommit\nБез `START TRANSACTION` каждая команда — отдельная транзакция, которая подтверждается сразу. Это режим `autocommit`, на сервере он включён. Драйверы Python, наоборот, обычно его выключают, поэтому без `conn.commit()` изменения пропадают.\n\n### Ошибка не отменяет транзакцию\nОчень важная тонкость. Если одна команда внутри транзакции закончилась обычной ошибкой, например нарушила `CHECK`, отменяется **только эта команда**. Транзакция остаётся открытой, а сделанное раньше ждёт вашего решения:\n```sql\nSTART TRANSACTION;\nUPDATE accounts SET balance = balance + 900 WHERE id = 2;\nUPDATE accounts SET balance = balance - 900 WHERE id = 1;\n-- ERROR 3819 (HY000): Check constraint 'accounts_chk_1' is violated.\nROLLBACK;       -- если здесь написать COMMIT, Зарина получит 900 из воздуха\n```\nПоэтому в программе при любой ошибке вызывают `rollback()`.\n\n### Точки сохранения\n`SAVEPOINT` ставит закладку, к которой можно вернуться, не отменяя всё:\n```sql\nSTART TRANSACTION;\nUPDATE accounts SET balance = balance + 10 WHERE id = 1;\nSAVEPOINT before_risky;\nUPDATE accounts SET balance = 0 WHERE id = 2;\nROLLBACK TO SAVEPOINT before_risky;        -- отменили только обнуление\nCOMMIT;                                    -- +10 сохранились\n```\n\n### Команды, которые подтверждают сами\n`CREATE TABLE`, `ALTER TABLE`, `DROP TABLE`, `TRUNCATE` и другие команды изменения схемы **неявно выполняют `COMMIT`**. `ROLLBACK` после них уже не поможет. Не смешивайте в одной транзакции изменение данных и изменение таблиц.\n\n## Уровни изоляции\nПолная изоляция стоит скорости, поэтому её степень можно выбрать. Сначала — какие странности бывают, когда транзакции работают одновременно:\n- **грязное чтение** — увидели чужие изменения, которые ещё не подтверждены и могут быть отменены;\n- **неповторяющееся чтение** — дважды прочитали одну строку и получили разное: между чтениями её изменили и подтвердили;\n- **фантомы** — повторили запрос с условием, и появились новые строки.\n\nУровни от слабого к строгому:\n```text\nREAD UNCOMMITTED   возможны все три странности\nREAD COMMITTED     нет грязного чтения\nREPEATABLE READ    нет и неповторяющегося чтения; стандартный в MySQL\nSERIALIZABLE       нет ни одной, но транзакции часто ждут друг друга\n```\nСтандарт SQL допускает фантомы на уровне `REPEATABLE READ`, но InnoDB почти полностью избавляет от них и на нём.\n```sql\nSELECT @@transaction_isolation;                          -- REPEATABLE-READ\nSET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;  -- до конца сеанса\nSELECT @@transaction_isolation;                          -- READ-COMMITTED\nSET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ; -- вернули\n```\n\n### Как это работает: снимок данных\nInnoDB хранит несколько версий строки. Этот приём называется **MVCC** — многоверсионность. Обычный `SELECT` ничего не блокирует: он читает подходящую версию из **снимка**.\n- На `REPEATABLE READ` снимок делается при первом чтении и служит до конца транзакции.\n- На `READ COMMITTED` новый снимок делается для каждого запроса.\n\n```text\nВремя  Сеанс А (REPEATABLE READ)          Сеанс Б\n1      START TRANSACTION\n2      SELECT balance ... id=1  → 520\n3                                         UPDATE ... balance = 1520 (подтверждено)\n4      SELECT balance ... id=1  → 520     А видит свой снимок\n5      SELECT ... FOR UPDATE    → 1520    чтение с блокировкой берёт свежее\n```\nНа `READ COMMITTED` в строке 4 было бы 1520. Долгие транзакции вредны: пока жив их снимок, сервер обязан хранить старые версии строк, и журнал отмены растёт.\n\n## Блокировки строк\nЧитать из снимка можно сколько угодно, а вот изменять одну строку двое одновременно не могут. `UPDATE` и `DELETE` ставят на строку **блокировку**, вторая транзакция ждёт, пока первая закончит. Блокировка бывает двух видов:\n- **разделяемая** (S) — «я читаю, не меняйте»: таких на строке может быть много;\n- **исключительная** (X) — «я меняю»: она несовместима ни с S, ни с другой X.\n\nБлокировки держатся до `COMMIT` или `ROLLBACK`, а не до конца команды. Ждать сервер будет 50 секунд (`innodb_lock_wait_timeout`), затем вернёт ошибку 1205 `Lock wait timeout exceeded`.\n\nInnoDB блокирует строки, **которые просмотрел**, а не только подошедшие. Если для условия нет индекса, просматривается вся таблица, и на `REPEATABLE READ` заблокированной окажется вся она. На этом уровне блокируются ещё и **промежутки** между строками, чтобы никто не вставил туда «фантом». Вывод: условия в `UPDATE` и `DELETE` должны опираться на индекс.\n\n## SELECT ... FOR UPDATE\nПредставьте: осталось одно место, и двое покупателей одновременно проверяют остаток. Оба видят 1, оба покупают. Это **потерянное обновление**. Обычный `SELECT` не защищает, ведь он ничего не блокирует. Нужно сказать серверу: «я читаю, чтобы изменить»:\n```sql\nSTART TRANSACTION;\nSELECT balance FROM accounts WHERE id = 1 FOR UPDATE;    -- строка наша\n-- программа проверяет, хватает ли денег\nUPDATE accounts SET balance = balance - 50 WHERE id = 1;\nCOMMIT;                                                  -- отпустили\n```\nВторой такой же запрос остановится на `SELECT` и дождётся первого. Варианты:\n- `FOR SHARE` — разделяемая блокировка: другим можно читать, но нельзя менять;\n- `FOR UPDATE NOWAIT` — не ждать, а сразу вернуть ошибку 3572, если занято;\n- `FOR UPDATE SKIP LOCKED` — пропустить занятые строки. Так делают очередь задач: каждый работник берёт свободную задачу.\n\nЧасто можно обойтись одной командой с условием. Она сама и проверяет, и изменяет:\n```sql\nUPDATE accounts SET balance = balance - 50 WHERE id = 1 AND balance >= 50;\nSELECT ROW_COUNT();     -- 1 — получилось, 0 — денег не хватило\n```\n\n### Оптимистичный подход\nКогда столкновения редки, строку вообще не блокируют, а хранят в ней номер версии. При записи проверяют, что версия не изменилась: `UPDATE articles SET body = 'новый текст', version = version + 1 WHERE id = 7 AND version = 3`. Если изменено 0 строк, кто-то успел раньше: данные читают заново и повторяют попытку. Такая защита удобна, когда между чтением и записью человек долго заполняет форму.\n\n## Deadlock: взаимная блокировка\n**Deadlock** — две транзакции держат по строке и ждут строку друг друга. Сами они не разойдутся никогда.\n```text\nВремя  Сеанс А                        Сеанс Б\n1      UPDATE ... WHERE id = 1        UPDATE ... WHERE id = 2\n2      UPDATE ... WHERE id = 2 ждёт   UPDATE ... WHERE id = 1 ждёт\n3      ERROR 1213 (40001): Deadlock found when trying to get lock;\n       try restarting transaction\n```\nInnoDB находит такой круг сразу и **отменяет целиком** одну из транзакций, обычно ту, что изменила меньше строк. Вторая спокойно продолжает работу. Подробности последнего случая покажет `SHOW ENGINE INNODB STATUS`, раздел `LATEST DETECTED DEADLOCK`.\n\nКак уменьшить число взаимных блокировок:\n- изменять строки всегда **в одном порядке**, например по возрастанию id;\n- держать транзакции короткими: не ждать внутри них ответа пользователя или чужого сайта;\n- иметь индексы для условий, чтобы не блокировать лишнего.\n\nПолностью исключить deadlock нельзя, поэтому программа должна уметь **повторить всю транзакцию**:\n```python\nimport time\nimport mysql.connector\n\ndef transfer(conn, src, dst, amount, attempts=3):\n    for attempt in range(1, attempts + 1):\n        try:\n            cur = conn.cursor()\n            for acc in sorted([src, dst]):          # один и тот же порядок\n                cur.execute(\"SELECT balance FROM accounts WHERE id = %s FOR UPDATE\", (acc,))\n                cur.fetchall()\n            cur.execute(\"UPDATE accounts SET balance = balance - %s WHERE id = %s\", (amount, src))\n            cur.execute(\"UPDATE accounts SET balance = balance + %s WHERE id = %s\", (amount, dst))\n            conn.commit()\n            return True\n        except mysql.connector.Error as e:\n            conn.rollback()\n            if e.errno not in (1205, 1213) or attempt == attempts:\n                raise                               # не наш случай или попытки кончились\n            time.sleep(0.1 * attempt)\n```\nПовторяют именно всю транзакцию, а не последнюю команду: после ошибки 1213 предыдущие изменения уже отменены.\n\n## InnoDB и MyISAM\nКак хранить таблицу, решает **движок**. Стандартный — **InnoDB**: транзакции, внешние ключи, блокировка строк, восстановление после сбоя. Старый **MyISAM** ничего этого не умеет: он блокирует таблицу целиком, а после падения сервера её часто приходится чинить. `ROLLBACK` для MyISAM не сработает — изменения останутся, сервер лишь предупредит об этом.\n```sql\nSELECT TABLE_NAME, ENGINE FROM information_schema.TABLES\nWHERE TABLE_SCHEMA = DATABASE() AND ENGINE <> 'InnoDB';    -- какие таблицы не InnoDB\nALTER TABLE accounts ENGINE = InnoDB;                      -- перевести таблицу\n```\nДля новых таблиц всегда используйте InnoDB. MyISAM встречается в старых базах, и её таблицы стоит перевести.\n\nВ заданиях работает SQLite: там транзакцию начинают словом `BEGIN`, оно подходит и для MySQL. `FOR UPDATE` и уровней изоляции MySQL в нём нет, поэтому их вы будете моделировать.\n\n## Итоги\n- Транзакция выполняется целиком или не выполняется совсем; при ошибке вызывайте `ROLLBACK`.\n- Команды изменения схемы подтверждают транзакцию сами.\n- Стандартный уровень MySQL — `REPEATABLE READ`: чтение идёт из снимка.\n- Прочитать, чтобы изменить, — это `SELECT ... FOR UPDATE`.\n- Один порядок изменения строк и короткие транзакции уменьшают число deadlock, а ошибки 1213 и 1205 требуют повтора.",
  "tasks": [
   {
    "q": "Определите, какое свойство ACID описано в каждой ситуации.\n\n1. Сервер ответил «подтверждено», через секунду отключили свет, но после запуска заказ на месте.\n2. Списание прошло, зачисление закончилось ошибкой, и списание тоже отменили.\n3. Отчёт считался во время перевода и не увидел деньги, снятые с одного счёта, но ещё не добавленные на другой.\n4. Изменение, после которого остаток стал бы отрицательным вопреки CHECK, база не приняла.\n\nЧто нужно написать:\nЧетыре строки, в каждой одна латинская буква: A, C, I или D. Порядок строк — как у ситуаций.",
    "lang": "text",
    "starter": "",
    "solution": "D\nA\nI\nC",
    "method": "D — долговечность: подтверждённое не теряется. A — атомарность: всё или ничего. I — изоляция: чужая незаконченная работа не видна. C — согласованность: правила базы не нарушаются.",
    "tests": [
     {
      "check": "lines.length === 4 && /^(1[.) :]+)?(D|durability|долговечность)\\.?$/i.test(lines[0])",
      "label": "Ситуация 1"
     },
     {
      "check": "lines.length === 4 && /^(2[.) :]+)?(A|А|atomicity|атомарность)\\.?$/i.test(lines[1]) && /^(3[.) :]+)?(I|isolation|изоляция)\\.?$/i.test(lines[2])",
      "label": "Ситуации 2 и 3"
     },
     {
      "check": "lines.length === 4 && /^(4[.) :]+)?(C|С|consistency|согласованность)\\.?$/i.test(lines[3])",
      "label": "Ситуация 4"
     }
    ]
   },
   {
    "q": "Переведите 100 со счёта 1 на счёт 2 в одной транзакции и подтвердите её.\n\nТаблицы:\naccounts — счета. Столбцы: id (целое число, ключ), owner (строка), balance (целое число, остаток). Счета 1 и 2 есть всегда, на счёте 1 не меньше 100.\n\nВыходные данные:\nПоследним запросом выведите id и balance всех счетов, сортировка по id.",
    "lang": "sql",
    "starter": "",
    "solution": "BEGIN;\nUPDATE accounts SET balance = balance - 100 WHERE id = 1;\nUPDATE accounts SET balance = balance + 100 WHERE id = 2;\nCOMMIT;\nSELECT id, balance FROM accounts ORDER BY id;",
    "method": "BEGIN открывает транзакцию, COMMIT подтверждает оба изменения вместе. Если между командами случится сбой, сервер отменит первую, и деньги не пропадут. Слово BEGIN понимают и MySQL, и тренажёр.",
    "tests": [
     {
      "setup": "CREATE TABLE accounts (id INT PRIMARY KEY, owner VARCHAR(30), balance INT);\nINSERT INTO accounts VALUES (1, 'Алим', 500), (2, 'Зарина', 300);",
      "expected": "1|400\n2|400"
     },
     {
      "setup": "CREATE TABLE accounts (id INT PRIMARY KEY, owner VARCHAR(30), balance INT);\nINSERT INTO accounts VALUES (1, 'Тимур', 100), (2, 'Анна', 0), (3, 'Мадина', 70);",
      "expected": "1|0\n2|100\n3|70"
     },
     {
      "setup": "CREATE TABLE accounts (id INT PRIMARY KEY, owner VARCHAR(30), balance INT);\nINSERT INTO accounts VALUES (2, 'Фарход', 45), (1, 'Зоя', 1000);",
      "expected": "1|900\n2|145"
     }
    ]
   },
   {
    "q": "Смоделируйте атомарность. Программа выполняет одну транзакцию из нескольких изменений остатков. Если хотя бы одно изменение делает остаток отрицательным, отменяется вся транзакция.\n\nВходные данные:\nВ первой строке начальные остатки счетов с номерами 1, 2, 3 и так далее — от 1 до 10 целых чисел через пробел. Во второй целое число k (от 1 до 50). Затем k строк: номер счёта и изменение (целое число, может быть отрицательным) через пробел. Изменения применяются по порядку.\n\nВыходные данные:\nДве строки. В первой «COMMIT» или «ROLLBACK». Во второй итоговые остатки через пробел.",
    "lang": "python",
    "starter": "",
    "solution": "start = [int(x) for x in input().split()]\nwork = start.copy()\nok = True\nfor _ in range(int(input())):\n    acc, delta = [int(x) for x in input().split()]\n    work[acc - 1] += delta\n    if work[acc - 1] < 0:\n        ok = False\nif ok:\n    print(\"COMMIT\")\n    print(*work)\nelse:\n    print(\"ROLLBACK\")\n    print(*start)",
    "method": "Работаем с копией, а исходный список не трогаем: это роль журнала отмены. При ошибке просто возвращаемся к исходным остаткам. Копия нужна настоящая, через copy: запись work = start дала бы второе имя для того же списка.",
    "tests": [
     {
      "input": "500 300\n2\n1 -100\n2 100",
      "expected": "COMMIT\n400 400"
     },
     {
      "input": "50 0 10\n3\n2 80\n1 -80\n3 5",
      "expected": "ROLLBACK\n50 0 10"
     },
     {
      "input": "0 5\n2\n1 7\n2 -5",
      "expected": "COMMIT\n7 0"
     }
    ]
   },
   {
    "q": "Смоделируйте оптимистичную блокировку. В базе одна статья с версией 1. Редакторы присылают новый текст и номер версии, которую они читали. Запись принимается, только если этот номер совпадает с текущей версией; после записи версия увеличивается на 1.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Затем n строк: имя редактора, номер прочитанной версии и новый текст одним словом, через пробел.\n\nВыходные данные:\nДля каждой попытки строка вида «имя: сохранено, версия N», где N — новая версия, или «имя: конфликт». В последней строке — текущий текст статьи или слово «пусто», если ничего не сохранили.",
    "lang": "python",
    "starter": "",
    "solution": "version = 1\ntext = \"пусто\"\nfor _ in range(int(input())):\n    name, seen, new_text = input().split()\n    if int(seen) == version:\n        version += 1\n        text = new_text\n        print(f\"{name}: сохранено, версия {version}\")\n    else:\n        print(f\"{name}: конфликт\")\nprint(text)",
    "method": "Это модель команды UPDATE ... WHERE id = 7 AND version = прочитанная. Не совпала версия — изменено 0 строк, значит, кто-то успел раньше. Редактор должен прочитать статью заново и повторить попытку.",
    "tests": [
     {
      "input": "3\nАнна 1 чай\nБорис 1 кофе\nБорис 2 какао",
      "expected": "Анна: сохранено, версия 2\nБорис: конфликт\nБорис: сохранено, версия 3\nкакао"
     },
     {
      "input": "2\nЗоя 5 сок\nТимур 2 вода",
      "expected": "Зоя: конфликт\nТимур: конфликт\nпусто"
     },
     {
      "input": "2\nАлим 1 мёд\nЗоя 2 рис",
      "expected": "Алим: сохранено, версия 2\nЗоя: сохранено, версия 3\nрис"
     }
    ]
   },
   {
    "q": "Потренируйтесь с точкой сохранения. В одной транзакции: прибавьте 10 всем счетам; поставьте точку сохранения after_bonus; обнулите остатки всех счетов; вернитесь к точке сохранения; подтвердите транзакцию.\n\nТаблицы:\naccounts — счета. Столбцы: id (целое число, ключ), balance (целое число, остаток).\n\nВыходные данные:\nПоследним запросом выведите id и balance всех счетов, сортировка по id. Прибавка должна сохраниться, обнуление — нет.",
    "lang": "sql",
    "starter": "",
    "solution": "BEGIN;\nUPDATE accounts SET balance = balance + 10;\nSAVEPOINT after_bonus;\nUPDATE accounts SET balance = 0;\nROLLBACK TO SAVEPOINT after_bonus;\nCOMMIT;\nSELECT id, balance FROM accounts ORDER BY id;",
    "method": "ROLLBACK TO SAVEPOINT отменяет только то, что сделано после закладки, и не закрывает транзакцию, поэтому COMMIT всё равно нужен. Простой ROLLBACK отменил бы и прибавку.",
    "tests": [
     {
      "setup": "CREATE TABLE accounts (id INT PRIMARY KEY, balance INT);\nINSERT INTO accounts VALUES (1, 500), (2, 300);",
      "expected": "1|510\n2|310"
     },
     {
      "setup": "CREATE TABLE accounts (id INT PRIMARY KEY, balance INT);\nINSERT INTO accounts VALUES (7, 0);",
      "expected": "7|10"
     },
     {
      "setup": "CREATE TABLE accounts (id INT PRIMARY KEY, balance INT);\nINSERT INTO accounts VALUES (3, 90), (1, 1), (2, -10);",
      "expected": "1|11\n2|0\n3|100"
     }
    ]
   },
   {
    "q": "Напишите для MySQL команды бронирования места 15, чтобы двое не купили его одновременно.\n\nЧто нужно написать:\nЧетыре команды по порядку: начать транзакцию; прочитать столбец status из таблицы seats для строки с id 15, заблокировав её для изменения; присвоить этой строке status значение 'sold'; подтвердить транзакцию.",
    "lang": "text",
    "starter": "",
    "solution": "START TRANSACTION;\nSELECT status FROM seats WHERE id = 15 FOR UPDATE;\nUPDATE seats SET status = 'sold' WHERE id = 15;\nCOMMIT;",
    "method": "FOR UPDATE ставит исключительную блокировку уже при чтении. Второй покупатель остановится на своём SELECT и увидит статус 'sold' только после COMMIT первого. Без FOR UPDATE оба прочитали бы «свободно». В программе между чтением и изменением стоит проверка статуса.",
    "tests": [
     {
      "check": "/^(start transaction|begin( work)?) ?;.*; ?commit( work)? ?;?$/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \").trim())",
      "label": "Транзакция открыта и подтверждена"
     },
     {
      "check": "/^(start transaction|begin( work)?) ?; ?select (seats\\.)?status from seats where id ?= ?'?15'? for update( nowait| wait \\d+)? ?;/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \").trim())",
      "label": "Чтение с блокировкой строки 15"
     },
     {
      "check": "/for update( nowait)? ?; ?update seats set status ?= ?['\"]sold['\"] where id ?= ?'?15'?( and status ?(=|<>|!=) ?['\"]\\w+['\"])? ?; ?commit/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \").trim())",
      "label": "Изменение статуса после чтения"
     }
    ]
   },
   {
    "q": "Смоделируйте блокировки одной строки. Транзакции по очереди просят разделяемую (S) или исключительную (X) блокировку. Блокировка выдаётся, если она совместима со всеми, что уже выданы другим транзакциям: S совместима только с S. Никто никого не освобождает, ждать в очереди в этой модели не нужно. У каждой транзакции ровно одна просьба.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Затем n строк: имя транзакции и буква S или X через пробел.\n\nВыходные данные:\nДля каждой просьбы строка «имя: выдано» или «имя: ждёт A, B», где после слова «ждёт» через запятую с пробелом перечислены все, у кого блокировка уже выдана и с ней несовместима, в порядке выдачи.",
    "lang": "python",
    "starter": "",
    "solution": "granted = []\nfor _ in range(int(input())):\n    name, mode = input().split()\n    blockers = [n for n, m in granted if mode == \"X\" or m == \"X\"]\n    if blockers:\n        print(f\"{name}: ждёт {', '.join(blockers)}\")\n    else:\n        granted.append((name, mode))\n        print(f\"{name}: выдано\")",
    "method": "Две блокировки несовместимы, если хотя бы одна из них X. Условие mode == \"X\" or m == \"X\" описывает это целиком. Ждущая транзакция в список выданных не попадает.",
    "tests": [
     {
      "input": "4\nT1 S\nT2 S\nT3 X\nT4 S",
      "expected": "T1: выдано\nT2: выдано\nT3: ждёт T1, T2\nT4: выдано"
     },
     {
      "input": "3\nA X\nB S\nC X",
      "expected": "A: выдано\nB: ждёт A\nC: ждёт A"
     },
     {
      "input": "1\nZ X",
      "expected": "Z: выдано"
     }
    ]
   },
   {
    "q": "Смоделируйте чтение из снимка (MVCC). Известна история одной строки: в какой момент какое значение подтвердили. Транзакция читает строку несколько раз. На уровне REPEATABLE READ снимок делается при первом чтении, на READ COMMITTED — при каждом. Чтение видит последнее значение, подтверждённое не позже момента снимка.\n\nВходные данные:\nВ первой строке уровень: «REPEATABLE READ» или «READ COMMITTED». Во второй целое число n (от 1 до 50). Затем n строк: момент и значение (целые числа) по возрастанию момента; первый момент всегда 0. В последней строке моменты чтений — целые числа через пробел по возрастанию, от 1 до 20 штук.\n\nВыходные данные:\nОдна строка — прочитанные значения через пробел.",
    "lang": "python",
    "starter": "",
    "solution": "level = input().strip()\nhistory = []\nfor _ in range(int(input())):\n    moment, value = [int(x) for x in input().split()]\n    history.append((moment, value))\nreads = [int(x) for x in input().split()]\nresult = []\nfor t in reads:\n    snapshot = reads[0] if level == \"REPEATABLE READ\" else t\n    visible = [value for moment, value in history if moment <= snapshot]\n    result.append(visible[-1])\nprint(*result)",
    "method": "Вся разница между уровнями — в моменте снимка. Из истории берём версии не новее снимка, последняя из них видна транзакции. Поэтому на REPEATABLE READ все чтения дают одно и то же значение.",
    "tests": [
     {
      "input": "REPEATABLE READ\n2\n0 520\n5 1520\n3 7 9",
      "expected": "520 520 520"
     },
     {
      "input": "READ COMMITTED\n2\n0 520\n5 1520\n3 7 9",
      "expected": "520 1520 1520"
     },
     {
      "input": "READ COMMITTED\n3\n0 1\n4 2\n6 3\n4 5 6",
      "expected": "2 2 3"
     }
    ]
   },
   {
    "q": "Оформите заказ так, чтобы нельзя было продать больше, чем есть. Нужно купить 3 штуки товара 1. В одной транзакции: добавьте в orders заказ с id 100, товаром 1 и количеством 3, но только если остаток не меньше 3; затем уменьшите остаток на 3, но только если заказ 100 действительно появился. Подтвердите транзакцию.\n\nТаблицы:\nproducts — товары. Столбцы: id (целое число, ключ), name (строка), stock (целое число, остаток). Товар 1 есть всегда.\norders — заказы. Столбцы: id (целое число, ключ), product_id (целое число), qty (целое число). Заказа 100 вначале нет.\n\nВыходные данные:\nПоследним запросом выведите одну строку из двух чисел: остаток товара 1 и общее число заказов в orders.",
    "lang": "sql",
    "starter": "",
    "solution": "BEGIN;\nINSERT INTO orders (id, product_id, qty)\nSELECT 100, id, 3 FROM products WHERE id = 1 AND stock >= 3;\nUPDATE products SET stock = stock - 3\nWHERE id = 1 AND EXISTS (SELECT 1 FROM orders WHERE orders.id = 100);\nCOMMIT;\nSELECT stock, (SELECT COUNT(*) FROM orders) AS orders_count\nFROM products\nWHERE id = 1;",
    "method": "INSERT ... SELECT вставляет столько строк, сколько вернул запрос. При нехватке товара запрос пуст, и заказ не появится. Второе условие связывает списание с заказом. В программе вместо EXISTS обычно проверяют число изменённых строк и вызывают ROLLBACK.",
    "tests": [
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), stock INT);\nCREATE TABLE orders (id INT PRIMARY KEY, product_id INT, qty INT);\nINSERT INTO products VALUES (1, 'Чай', 10), (2, 'Кофе', 5);",
      "expected": "7|1"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), stock INT);\nCREATE TABLE orders (id INT PRIMARY KEY, product_id INT, qty INT);\nINSERT INTO products VALUES (1, 'Чай', 2);\nINSERT INTO orders VALUES (5, 1, 4);",
      "expected": "2|1"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50), stock INT);\nCREATE TABLE orders (id INT PRIMARY KEY, product_id INT, qty INT);\nINSERT INTO products VALUES (1, 'Мёд', 3), (2, 'Рис', 8);\nINSERT INTO orders VALUES (98, 2, 1), (99, 2, 1);",
      "expected": "0|3"
     }
    ]
   },
   {
    "q": "Найдите взаимную блокировку. Известно, кто кого ждёт. Каждая транзакция ждёт не больше одной другой. Если, переходя от транзакции к той, кого она ждёт, можно вернуться к началу, это deadlock.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Затем n строк: имя ждущей транзакции и имя той, кого она ждёт, через пробел. Имена ждущих не повторяются. Круг в данных может быть только один.\n\nВыходные данные:\nЕсли круга нет, одна строка «нет deadlock». Иначе строка «deadlock: » и имена участников круга через пробел в алфавитном порядке.",
    "lang": "python",
    "starter": "",
    "solution": "waits = {}\nfor _ in range(int(input())):\n    who, whom = input().split()\n    waits[who] = whom\ncycle = []\nfor start in waits:\n    path = []\n    current = start\n    while current in waits and current not in path:\n        path.append(current)\n        current = waits[current]\n    if current == start:\n        cycle = path\n        break\nif cycle:\n    print(\"deadlock:\", *sorted(cycle))\nelse:\n    print(\"нет deadlock\")",
    "method": "Идём по цепочке ожидания от каждой транзакции, пока она кого-то ждёт и мы не встретили знакомое имя. Вернулись именно к началу — круг найден. Сравнение с началом важно: транзакция может ждать участника круга, но сама в круг не входить.",
    "tests": [
     {
      "input": "2\nA B\nB A",
      "expected": "deadlock: A B"
     },
     {
      "input": "3\nT1 T2\nT2 T3\nT4 T3",
      "expected": "нет deadlock"
     },
     {
      "input": "4\nX C\nC A\nA B\nB C",
      "expected": "deadlock: A B C"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что означает атомарность транзакции?",
    "o": [
     "Транзакция выполняется быстрее отдельных команд",
     "Выполняются либо все команды, либо ни одна",
     "В транзакции может быть только одна команда",
     "Другие сеансы не могут подключиться к серверу"
    ],
    "a": 1,
    "e": "Атомарность — «всё или ничего»: незаконченная работа отменяется."
   },
   {
    "q": "Команда внутри транзакции нарушила CHECK. Что происходит в MySQL?",
    "o": [
     "Вся транзакция сразу отменяется",
     "Транзакция автоматически подтверждается",
     "Отменяется только эта команда, транзакция остаётся открытой",
     "Сеанс закрывается сервером"
    ],
    "a": 2,
    "e": "Решение остаётся за программой: обычно она вызывает ROLLBACK, чтобы не сохранить половину работы."
   },
   {
    "q": "Какой уровень изоляции в MySQL стандартный?",
    "o": [
     "READ UNCOMMITTED",
     "READ COMMITTED",
     "SERIALIZABLE",
     "REPEATABLE READ"
    ],
    "a": 3,
    "e": "Это значение переменной transaction_isolation по умолчанию."
   },
   {
    "q": "Что такое грязное чтение?",
    "o": [
     "Чтение повреждённой страницы с диска",
     "Чтение чужих изменений, которые ещё не подтверждены",
     "Чтение строк без сортировки",
     "Повторное чтение той же строки"
    ],
    "a": 1,
    "e": "Чужая транзакция может быть отменена, и прочитанного значения как будто никогда не было."
   },
   {
    "q": "Что сделает ROLLBACK, если перед ним в транзакции выполнили CREATE TABLE?",
    "o": [
     "Удалит созданную таблицу",
     "Отменит всё, что было до CREATE TABLE",
     "Не отменит ни таблицу, ни изменения, сделанные до неё",
     "Вернёт ошибку и закроет сеанс"
    ],
    "a": 2,
    "e": "Команды изменения схемы неявно выполняют COMMIT."
   },
   {
    "q": "Зачем нужен SELECT ... FOR UPDATE?",
    "o": [
     "Чтобы увидеть неподтверждённые данные",
     "Чтобы запрос выполнился раньше других",
     "Чтобы прочитать строку и сразу заблокировать её для изменения",
     "Чтобы изменить строку без команды UPDATE"
    ],
    "a": 2,
    "e": "Второй сеанс с таким же запросом подождёт, и потерянного обновления не будет."
   },
   {
    "q": "Что делает InnoDB, когда находит deadlock?",
    "o": [
     "Ждёт 50 секунд и отменяет обе транзакции",
     "Отменяет одну из транзакций с ошибкой 1213",
     "Перезапускает сервер",
     "Подтверждает обе транзакции частично"
    ],
    "a": 1,
    "e": "Вторая транзакция продолжает работу, а первую программа должна повторить целиком."
   },
   {
    "q": "Как уменьшить число взаимных блокировок?",
    "o": [
     "Перейти на уровень SERIALIZABLE",
     "Увеличить innodb_lock_wait_timeout",
     "Изменять строки в одном порядке и держать транзакции короткими",
     "Объединить всю работу в одну большую транзакцию"
    ],
    "a": 2,
    "e": "При одинаковом порядке круг ожидания не возникает, а короткая транзакция быстрее отпускает строки."
   },
   {
    "q": "Условие UPDATE не может использовать индекс. Чем это грозит на REPEATABLE READ?",
    "o": [
     "Команда закончится ошибкой",
     "Изменятся лишние строки",
     "Транзакцию нельзя будет отменить",
     "Окажутся заблокированы все строки таблицы"
    ],
    "a": 3,
    "e": "InnoDB блокирует просмотренные строки, а без индекса просматривается вся таблица."
   },
   {
    "q": "Чего не умеет движок MyISAM?",
    "o": [
     "Хранить текстовые столбцы",
     "Отменять изменения через ROLLBACK",
     "Создавать индексы",
     "Выполнять SELECT с сортировкой"
    ],
    "a": 1,
    "e": "MyISAM не поддерживает транзакции, внешние ключи и блокировку строк. Выбирайте InnoDB."
   }
  ]
 },
 {
  "id": "my-5-2",
  "body": "## Почему запрос стал медленным\nПока в таблице сто строк, быстрым будет любой запрос. Когда их миллион, один и тот же `SELECT` может выполняться и миллисекунду, и минуту. Разница почти всегда в одном: пришлось ли серверу прочитать **всю таблицу** или он сразу нашёл нужное по **индексу**.\n\nИндекс похож на указатель в конце учебника: вместо чтения всех страниц вы смотрите слово в алфавитном списке и открываете нужную страницу. В уроке про Python индексы уже встречались. Теперь выясним, как они устроены, как проверить их работу и как найти запросы, которым индекса не хватает.\n\nДля опытов создадим таблицу из 100 000 заказов. Строки сгенерирует рекурсивный запрос:\n```sql\nCREATE TABLE orders (\n    id          INT AUTO_INCREMENT PRIMARY KEY,\n    customer_id INT NOT NULL,\n    status      VARCHAR(20) NOT NULL,\n    created_at  DATETIME NOT NULL,\n    total       INT NOT NULL\n);\nSET SESSION cte_max_recursion_depth = 100000;    -- обычно разрешено 1000 шагов\nINSERT INTO orders (customer_id, status, created_at, total)\nWITH RECURSIVE n AS (\n    SELECT 1 AS i UNION ALL SELECT i + 1 FROM n WHERE i < 100000\n)\nSELECT i % 2000 + 1, IF(i % 10 = 0, 'new', 'paid'),\n       '2026-01-01' + INTERVAL i MINUTE, i % 500 + 10\nFROM n;\nANALYZE TABLE orders;                            -- обновить статистику\n```\n\n## B-дерево: как устроен индекс\nИндекс InnoDB — это **B+дерево**: сбалансированное дерево, где ключи лежат по порядку. Корень и ветви говорят, в какую сторону идти, а все ключи хранятся в листьях. Листья связаны между собой, поэтому после первого найденного ключа следующие читаются подряд.\n```text\n                [ 500 | 1500 ]\n              /       |       \\\n      [100|300]   [700|1100]   [1700|1900]\n       листья       листья        листья\n```\nВ одном узле помещаются сотни ключей, поэтому даже в таблице на миллионы строк путь от корня до листа — три-четыре шага. Для сравнения, в обычном двоичном поиске шагов больше, но и он несравним с полным просмотром:\n```python\nrows = 1_000_000\nsteps = 0\nwhile rows > 0:\n    rows //= 2\n    steps += 1\nprint(steps)    # 20 — вместо миллиона проверок\n```\n\n### Кластерный и вторичный индексы\nВ InnoDB сама таблица — это индекс по первичному ключу: в его листьях лежат строки целиком. Такой индекс называется **кластерным**. Остальные индексы — **вторичные**, в их листьях лежит ключ индекса и значение первичного ключа. Поиск по вторичному индексу идёт в два захода: нашли `id`, затем по нему достали строку.\n\nОтсюда советы: первичный ключ нужен каждой таблице, и он должен быть коротким, ведь его копия лежит в каждом вторичном индексе. Последовательные числа `AUTO_INCREMENT` хороши ещё и тем, что новые строки дописываются в конец дерева. MySQL сам создаёт индексы для `PRIMARY KEY`, `UNIQUE` и внешних ключей.\n\n## EXPLAIN: спрашиваем план\nСлово `EXPLAIN` перед запросом показывает, **как** сервер собирается его выполнять. Сам `SELECT` при этом не запускается.\n```sql\nEXPLAIN SELECT * FROM orders WHERE customer_id = 42;\n-- type: ALL    key: NULL            rows: 97659   Extra: Using where\n\nCREATE INDEX idx_customer ON orders (customer_id);\nEXPLAIN SELECT * FROM orders WHERE customer_id = 42;\n-- type: ref    key: idx_customer    rows: 50      Extra: NULL\n```\nБыло — просмотреть почти сто тысяч строк, стало — пятьдесят. Числа `rows` приблизительные, у вас они будут немного другими.\n\nГлавные столбцы вывода:\n- `type` — способ доступа к таблице, самое важное;\n- `possible_keys` — индексы, которые могли бы подойти; `key` — выбранный индекс;\n- `key_len` — сколько байтов ключа использовано: видно, сколько столбцов составного индекса пошло в дело;\n- `rows` — сколько строк сервер рассчитывает просмотреть;\n- `Extra` — подробности.\n\nЗначения `type` от лучших к худшим:\n```text\nconst    одна строка по первичному или уникальному ключу\neq_ref   в JOIN: по одной строке на каждую строку другой таблицы\nref      несколько строк с одним значением индекса\nrange    отрезок индекса: BETWEEN, <, >, IN\nindex    чтение всего индекса целиком\nALL      чтение всей таблицы\n```\nНа что смотреть в `Extra`:\n- `Using index` — хватило индекса, в таблицу не ходили. Отлично;\n- `Using filesort` — нужна отдельная сортировка (не обязательно на диске, вопреки названию);\n- `Using temporary` — нужна временная таблица, часто из-за `GROUP BY`;\n- `Using where` — часть строк отсеяна после чтения. Само по себе не страшно.\n\n`ALL` не всегда плох. Если таблица маленькая или условию подходит большая часть строк, прочитать всё подряд дешевле, чем прыгать по индексу, и сервер осознанно откажется от него.\n\n### EXPLAIN ANALYZE\nОбычный `EXPLAIN` показывает планы и оценки, а `EXPLAIN ANALYZE` **действительно выполняет** запрос и показывает фактическое время:\n```sql\nEXPLAIN ANALYZE SELECT * FROM orders WHERE customer_id = 42;\n-- -> Index lookup on orders using idx_customer (customer_id=42)\n--    (cost=17.5 rows=50) (actual time=0.123..0.128 rows=50 loops=1)\n```\nВремя здесь в миллисекундах. Если оценка `rows` сильно отличается от фактической, статистика устарела — поможет `ANALYZE TABLE orders`.\n\n## Составной индекс и правило левого префикса\n**Составной индекс** строится по нескольким столбцам. Записи отсортированы по первому столбцу, внутри него — по второму, и так далее. Как в телефонном справочнике: сначала фамилия, потом имя.\n```sql\nDROP INDEX idx_customer ON orders;\nCREATE INDEX idx_customer_status_date ON orders (customer_id, status, created_at);\n```\nНайти в справочнике всех Каримовых легко, Каримова Алима — тоже. А вот найти всех Алимов без фамилии нельзя: они разбросаны по всей книге. Это **правило левого префикса**: индекс `(a, b, c)` помогает условиям по `a`, по `a, b` и по `a, b, c`, но не по одному `b` или `c`.\n```sql\nEXPLAIN SELECT * FROM orders WHERE customer_id = 42 AND status = 'new';\n-- type: ref    key_len: 86    работают два столбца\nEXPLAIN SELECT * FROM orders WHERE status = 'new';\n-- type: ALL    первого столбца в условии нет\n```\nПорядок условий в самом `WHERE` значения не имеет, важен порядок столбцов в индексе.\n\n### Диапазон останавливает поиск\nПока условия — равенства, сервер спускается по индексу всё точнее. Первый же **диапазон** (`>`, `<`, `BETWEEN`, `LIKE 'абв%'`) использует свой столбец, но следующие столбцы для поиска границ уже не помогут. Отсюда правило порядка: **сначала столбцы с равенством, затем столбец с диапазоном или сортировкой**.\n\nИндекс помогает и `ORDER BY`, ведь записи в нём уже отсортированы:\n```sql\nEXPLAIN SELECT * FROM orders\nWHERE customer_id = 42 AND status = 'paid'\nORDER BY created_at DESC LIMIT 5;\n-- Extra: Backward index scan       индекс прочитали с конца, сортировки нет\nEXPLAIN SELECT * FROM orders WHERE customer_id = 42 ORDER BY created_at;\n-- Extra: Using filesort            пропущен status, порядок по дате потерян\n```\n\n## Покрывающий индекс\nЕсли в индексе есть **все** столбцы запроса, второй заход в таблицу не нужен. Такой индекс называется **покрывающим**, в `Extra` появляется `Using index`:\n```sql\nEXPLAIN SELECT customer_id, status FROM orders WHERE customer_id = 42;\n-- type: ref    Extra: Using index\n```\nПервичный ключ есть в каждом вторичном индексе, поэтому `id` тоже считается покрытым. Это ещё одна причина не писать `SELECT *`: звёздочка просит все столбцы и лишает запрос такого ускорения.\n\n## Что мешает индексу\n```sql\nCREATE INDEX idx_created ON orders (created_at);\n\nEXPLAIN SELECT * FROM orders WHERE DATE(created_at) = '2026-02-01';\n-- type: ALL       столбец спрятан внутри функции\nEXPLAIN SELECT * FROM orders\nWHERE created_at >= '2026-02-01' AND created_at < '2026-02-02';\n-- type: range     тот же день, но индекс работает\n```\nЧастые причины:\n- **функция или арифметика над столбцом**: вместо `total * 2 > 100` пишите `total > 50`;\n- **разные типы**: столбец `phone VARCHAR`, а в условии число без кавычек. Сервер переводит в число каждую строку таблицы. Пишите `phone = '900'`;\n- **`LIKE '%чай'`**: начало слова неизвестно, искать по алфавиту нельзя. `LIKE 'чай%'` индекс использует;\n- **`OR` по разным столбцам**: индекс нужен на каждый из них;\n- **мало разных значений**: индекс по столбцу «да/нет», где половина строк подходит, бесполезен.\n\n### Цена индексов\nКаждый индекс занимает место и замедляет `INSERT`, `UPDATE` и `DELETE`: дерево тоже нужно менять. Индекс `(a)` не нужен, если уже есть `(a, b)`. Неиспользуемые индексы подскажет представление `sys.schema_unused_indexes`. Перед удалением индекс можно спрятать и посмотреть, не замедлилось ли что-нибудь:\n```sql\nSHOW INDEX FROM orders;\nALTER TABLE orders ALTER INDEX idx_created INVISIBLE;    -- оптимизатор его не видит\nALTER TABLE orders ALTER INDEX idx_created VISIBLE;      -- вернуть мгновенно\n```\n\n## Журнал медленных запросов\nКакие запросы вообще ускорять? Ответ даёт **slow query log** — файл, куда сервер пишет запросы дольше заданного времени. По умолчанию он выключен, а порог равен 10 секундам, для сайта это слишком много. Включаем в `my.cnf`:\n```text\n[mysqld]\nslow_query_log = ON\nslow_query_log_file = /var/log/mysql/slow.log\nlong_query_time = 0.5\n```\nИли на ходу, до перезапуска: `SET GLOBAL slow_query_log = ON;` и `SET GLOBAL long_query_time = 0.5;`. Второе подействует только на новые подключения.\n\nЗапись в журнале выглядит так:\n```text\n# Query_time: 1.284531  Lock_time: 0.000004 Rows_sent: 10  Rows_examined: 100000\nSELECT * FROM orders WHERE status = 'new' LIMIT 10;\n```\nПросмотрено сто тысяч строк, а отдано десять — верный признак, что не хватает индекса. Журнал бывает огромным, поэтому сводку по нему делает программа `mysqldumpslow`:\n```bash\nmysqldumpslow -s t -t 10 /var/log/mysql/slow.log\n```\n`-s t` сортирует по суммарному времени, `-t 10` показывает первые десять. Запрос на 0,6 секунды, который выполняют тысячу раз в час, важнее отчёта на 20 секунд раз в сутки.\n\n## Пагинация\n**Пагинация** — вывод по страницам. Привычный способ — `LIMIT` и `OFFSET`:\n```sql\nSELECT id, total FROM orders ORDER BY id LIMIT 10 OFFSET 90000;\n```\nСервер не умеет «перепрыгнуть» строки: он прочитает 90 010 и выбросит 90 000. Чем дальше страница, тем медленнее. Кроме того, если между запросами добавили строку, элементы сдвинутся, и пользователь увидит дубль или пропуск.\n\nРешение — **пагинация по ключу**: запоминаем последний `id` на странице и просим следующие:\n```sql\nSELECT id, total FROM orders WHERE id > 90000 ORDER BY id LIMIT 10;\n```\nИндекс сразу находит нужное место. На нашей таблице первый запрос занял 23 мс, второй — 0,03 мс.\n\nЕсли сортировка по неуникальному столбцу, добавляют `id`, чтобы порядок был однозначным, и сравнивают **пару** значений:\n```sql\nSELECT id, created_at FROM orders\nWHERE (created_at, id) < ('2026-02-01 00:00:00', 44640)\nORDER BY created_at DESC, id DESC\nLIMIT 3;\n-- 44639 | 2026-01-31 23:59:00\n-- 44638 | 2026-01-31 23:58:00\n-- 44637 | 2026-01-31 23:57:00\n```\nПары сравниваются как слова: сначала первые части, а при равенстве — вторые. Расплата за скорость: перейти сразу на страницу 57 нельзя, только «дальше» и «назад».\n\n## Порядок действий\n- Найти тяжёлый запрос в журнале медленных запросов.\n- Посмотреть `EXPLAIN`: `type`, `key`, `rows`, `Extra`.\n- Переписать условие, если столбец спрятан в функции, или добавить индекс.\n- Снова посмотреть план и измерить время через `EXPLAIN ANALYZE`.\n- Проверять на данных реального размера: на ста строках сервер выберет совсем другой план.\n\n## Итоги\n- Индекс — это отсортированное дерево; путь до строки занимает несколько шагов.\n- Составной индекс работает слева направо; сначала равенства, потом диапазон или сортировка.\n- `Using index` — запросу хватило индекса, `ALL` на большой таблице — повод задуматься.\n- Не прячьте столбец в функцию, пишите диапазон.\n- Для далёких страниц вместо `OFFSET` используйте условие по ключу.",
  "tasks": [
   {
    "q": "Расставьте способы доступа к таблице из столбца type команды EXPLAIN от самого быстрого к самому медленному: ALL, range, const, index, ref.\n\nЧто нужно написать:\nПять слов через пробел в одной строке или каждое на своей строке. Первым — самый быстрый способ.",
    "lang": "text",
    "starter": "",
    "solution": "const ref range index ALL",
    "method": "const — одна строка по ключу, ref — несколько строк с одним значением, range — отрезок индекса, index — весь индекс, ALL — вся таблица. Чем меньше строк нужно прочитать, тем лучше.",
    "tests": [
     {
      "check": "(w => w.length === 5 && w[0] === \"const\" && w[4] === \"all\")(code.toLowerCase().match(/[a-z_]+/g) || [])",
      "label": "Самый быстрый и самый медленный"
     },
     {
      "check": "(w => w.length === 5 && w[1] === \"ref\" && w[2] === \"range\")(code.toLowerCase().match(/[a-z_]+/g) || [])",
      "label": "ref быстрее, чем range"
     },
     {
      "check": "(w => w.length === 5 && w[3] === \"index\")(code.toLowerCase().match(/[a-z_]+/g) || [])",
      "label": "index стоит перед ALL"
     }
    ]
   },
   {
    "q": "Сравните поиск без индекса и с индексом. Без индекса числа проверяют по одному слева направо до найденного. С индексом используют двоичный поиск: берут середину mid = (left + right) // 2; если там нужное число, поиск окончен; если число в середине меньше искомого, left = mid + 1, иначе right = mid - 1. Вначале left = 0, right = n - 1.\n\nВходные данные:\nДве строки. В первой от 1 до 1000 разных целых чисел через пробел по возрастанию. Во второй целое число, которое в списке точно есть.\n\nВыходные данные:\nДва целых числа через пробел: сколько чисел проверили без индекса и сколько середин проверили двоичным поиском.",
    "lang": "python",
    "starter": "",
    "solution": "keys = [int(x) for x in input().split()]\ntarget = int(input())\nscan = keys.index(target) + 1\nleft, right = 0, len(keys) - 1\nsteps = 0\nwhile left <= right:\n    mid = (left + right) // 2\n    steps += 1\n    if keys[mid] == target:\n        break\n    if keys[mid] < target:\n        left = mid + 1\n    else:\n        right = mid - 1\nprint(scan, steps)",
    "method": "Каждый шаг двоичного поиска отбрасывает половину чисел, поэтому шагов мало. Так можно только потому, что список отсортирован. Индекс и есть отсортированная копия значений. Настоящее B-дерево делит не на две части, а сразу на сотни.",
    "tests": [
     {
      "input": "1 3 5 7 9 11 13\n13",
      "expected": "7 3"
     },
     {
      "input": "10 20 30 40 50\n30",
      "expected": "3 1"
     },
     {
      "input": "4 8\n4",
      "expected": "1 1"
     }
    ]
   },
   {
    "q": "Прочитайте план запроса и ответьте на вопросы.\n\nid: 1, table: orders, type: range, possible_keys: idx_created, idx_status, key: idx_created, rows: 1440, Extra: Using index condition; Using filesort\n\nЧто нужно написать:\nТри строки. В первой — имя индекса, который сервер выбрал. Во второй — сколько строк он рассчитывает просмотреть. В третьей — «да» или «нет»: понадобится ли отдельная сортировка.",
    "lang": "text",
    "starter": "",
    "solution": "idx_created\n1440\nда",
    "method": "Выбранный индекс стоит в столбце key, а possible_keys — только кандидаты. Оценка числа строк — rows. На отдельную сортировку указывает Using filesort в столбце Extra.",
    "tests": [
     {
      "check": "lines.length === 3 && /^[«\"'`]?idx_created[»\"'`]?\\.?$/i.test(lines[0])",
      "label": "Выбранный индекс"
     },
     {
      "check": "lines.length === 3 && /^1[  ]?440\\.?$/.test(lines[1])",
      "label": "Число строк"
     },
     {
      "check": "lines.length === 3 && /^[«\"]?(да|yes)[»\"]?\\.?$/i.test(lines[2])",
      "label": "Нужна ли сортировка"
     }
    ]
   },
   {
    "q": "Напишите запрос для следующей страницы каталога. Последним на прошлой странице был товар с id 20, на странице 3 товара. Используйте пагинацию по ключу, без OFFSET.\n\nТаблицы:\nproducts — товары. Столбцы: id (целое число, ключ), name (строка).\n\nВыходные данные:\nСтолбцы id и name не более чем трёх следующих товаров, сортировка по id. Хотя бы один следующий товар есть всегда.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT id, name\nFROM products\nWHERE id > 20\nORDER BY id\nLIMIT 3;",
    "method": "Условие id > 20 по индексу первичного ключа сразу попадает в нужное место, пропускать строки не требуется. ORDER BY обязателен: без него порядок строк не определён, и «последний на странице» теряет смысл.",
    "tests": [
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50));\nINSERT INTO products VALUES (19, 'Чай'), (20, 'Кофе'), (21, 'Мёд'), (25, 'Рис'), (30, 'Соль'), (31, 'Сахар');",
      "expected": "21|Мёд\n25|Рис\n30|Соль"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50));\nINSERT INTO products VALUES (40, 'Хлеб'), (5, 'Масло'), (20, 'Сыр');",
      "expected": "40|Хлеб"
     },
     {
      "setup": "CREATE TABLE products (id INT PRIMARY KEY, name VARCHAR(50));\nINSERT INTO products VALUES (24, 'Лук'), (22, 'Перец'), (18, 'Гвоздика');",
      "expected": "22|Перец\n24|Лук"
     }
    ]
   },
   {
    "q": "Напишите для MySQL команду, которая создаёт лучший индекс для такого запроса:\n\nSELECT * FROM orders WHERE shop_id = 5 AND status = 'new' ORDER BY created_at LIMIT 20\n\nЧто нужно написать:\nОдну команду создания индекса idx_shop_queue на таблице orders из трёх столбцов. Столбцы с равенством должны стоять раньше столбца сортировки; их порядок между собой любой.",
    "lang": "text",
    "starter": "",
    "solution": "CREATE INDEX idx_shop_queue ON orders (shop_id, status, created_at);",
    "method": "По двум равенствам сервер находит отрезок индекса, где записи уже упорядочены по created_at. Остаётся взять первые 20, сортировка не нужна. Если поставить created_at первым, пришлось бы просматривать заказы всех магазинов.",
    "tests": [
     {
      "check": "/^(create index idx_shop_queue( using btree)? on orders ?\\(|alter table orders add (index|key) idx_shop_queue( using btree)? ?\\()/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \").trim())",
      "label": "Создаётся индекс idx_shop_queue"
     },
     {
      "check": "/\\( ?(shop_id( asc)? ?, ?status|status( asc)? ?, ?shop_id)( asc)? ?,/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \"))",
      "label": "Сначала столбцы с равенством"
     },
     {
      "check": "/\\( ?\\w+( asc)? ?, ?\\w+( asc)? ?, ?created_at( asc)? ?\\)( using btree)? ?;?$/i.test(code.replace(/`/g, \"\").replace(/--.*$/gm, \"\").replace(/\\s+/g, \" \").trim())",
      "label": "Столбец сортировки последний"
     }
    ]
   },
   {
    "q": "Определите, какие столбцы составного индекса помогут искать. Идём по столбцам индекса слева направо. Если для столбца есть равенство, он используется, и идём дальше. Если есть диапазон, столбец используется, но на нём поиск заканчивается. Если условия на столбец нет, поиск заканчивается.\n\nВходные данные:\nВ первой строке столбцы индекса через пробел (от 1 до 6). Во второй целое число n (от 0 до 10). Затем n строк: имя столбца и вид условия — знак «=» или слово «range» — через пробел. Столбцы в условиях не повторяются.\n\nВыходные данные:\nОдна строка: используемые столбцы через пробел в порядке индекса или слово «ALL», если не подошёл ни один.",
    "lang": "python",
    "starter": "",
    "solution": "index = input().split()\nconditions = {}\nfor _ in range(int(input())):\n    column, kind = input().split()\n    conditions[column] = kind\nused = []\nfor column in index:\n    if column not in conditions:\n        break\n    used.append(column)\n    if conditions[column] == \"range\":\n        break\nprint(*used if used else [\"ALL\"])",
    "method": "Порядок условий в запросе не важен, поэтому складываем их в словарь. Порядок задаёт индекс. Остановок две: столбец без условия и первый диапазон, который сам ещё используется.",
    "tests": [
     {
      "input": "customer_id status created_at\n2\nstatus =\ncustomer_id =",
      "expected": "customer_id status"
     },
     {
      "input": "customer_id created_at status\n3\ncustomer_id =\nstatus =\ncreated_at range",
      "expected": "customer_id created_at"
     },
     {
      "input": "a b c\n2\nb =\nc =",
      "expected": "ALL"
     }
    ]
   },
   {
    "q": "Перепишите запрос так, чтобы он мог использовать индекс. Сейчас в нём условие YEAR(created_at) = 2026 AND MONTH(created_at) = 2, и столбец спрятан внутри функций. Сначала создайте индекс idx_created по столбцу created_at, затем выберите заказы за февраль 2026 года, сравнивая сам столбец с двумя датами.\n\nТаблицы:\norders — заказы. Столбцы: id (целое число, ключ), created_at (дата и время в виде ГГГГ-ММ-ДД ЧЧ:ММ:СС), total (целое число).\n\nВыходные данные:\nПоследним запросом выведите id и total подходящих заказов, сортировка по created_at, при равенстве — по id. Хотя бы один такой заказ есть всегда.",
    "lang": "sql",
    "starter": "",
    "solution": "CREATE INDEX idx_created ON orders (created_at);\nSELECT id, total\nFROM orders\nWHERE created_at >= '2026-02-01' AND created_at < '2026-03-01'\nORDER BY created_at, id;",
    "method": "Диапазон записываем с открытым концом: от первого февраля включительно и строго до первого марта. Тогда не нужно помнить, сколько дней в месяце, и не потеряется последний день. Условие BETWEEN '2026-02-01' AND '2026-02-28' пропустило бы заказы 28 февраля после полуночи.",
    "tests": [
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, created_at DATETIME, total INT);\nINSERT INTO orders VALUES (1, '2026-01-31 23:59:59', 10), (2, '2026-02-01 00:00:01', 20), (3, '2026-02-28 23:30:00', 30), (4, '2026-03-01 00:00:01', 40);",
      "expected": "2|20\n3|30"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, created_at DATETIME, total INT);\nINSERT INTO orders VALUES (5, '2026-02-10 12:00:00', 7), (4, '2026-02-10 12:00:00', 8), (6, '2025-02-10 12:00:00', 9), (7, '2026-02-05 08:00:00', 6);",
      "expected": "7|6\n4|8\n5|7"
     },
     {
      "setup": "CREATE TABLE orders (id INT PRIMARY KEY, created_at DATETIME, total INT);\nINSERT INTO orders VALUES (1, '2026-02-15 00:00:00', 100), (2, '2026-12-02 00:00:00', 200);",
      "expected": "1|100"
     }
    ]
   },
   {
    "q": "Проверьте, будет ли индекс покрывающим для запроса. Он покрывает запрос, если в нём есть все нужные столбцы. Первичный ключ id хранится в каждом вторичном индексе, поэтому считается покрытым всегда.\n\nВходные данные:\nВ первой строке столбцы индекса через пробел (от 1 до 10). Во второй все столбцы, которые встречаются в запросе, через пробел (от 1 до 20, могут повторяться). Знак * означает все столбцы таблицы.\nВ третьей строке все столбцы таблицы через пробел (от 1 до 20).\n\nВыходные данные:\nОдна строка: «Using index», если индекс покрывает запрос, иначе слово «нужны» и недостающие столбцы через пробел в том порядке, в котором они стоят в таблице.",
    "lang": "python",
    "starter": "",
    "solution": "index = set(input().split())\nquery = set(input().split())\ntable = input().split()\nif \"*\" in query:\n    query = set(table)\nmissing = [c for c in table if c in query and c not in index and c != \"id\"]\nif missing:\n    print(\"нужны\", *missing)\nelse:\n    print(\"Using index\")",
    "method": "Звёздочку заменяем полным списком столбцов. Дальше идём по таблице, чтобы сохранить её порядок, и оставляем то, что запрос просит, а индекс не хранит. Видно, почему SELECT * почти никогда не бывает покрыт.",
    "tests": [
     {
      "input": "customer_id status\nstatus customer_id id\nid customer_id status created_at total",
      "expected": "Using index"
     },
     {
      "input": "customer_id status\n*\nid customer_id status created_at total",
      "expected": "нужны created_at total"
     },
     {
      "input": "status\ntotal status customer_id\nid customer_id status total",
      "expected": "нужны customer_id total"
     }
    ]
   },
   {
    "q": "Сделайте сводку журнала медленных запросов. Одинаковые запросы с разными числами считайте одним: каждую последовательность цифр замените буквой N.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 200). Затем n строк: время в миллисекундах (целое число) и текст запроса через пробел.\n\nВыходные данные:\nПо строке на каждый вид запроса: суммарное время, количество и текст с буквой N, через пробел. Сортировка по суммарному времени по убыванию, при равенстве — по тексту.",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nstats = {}\nfor _ in range(int(input())):\n    time, query = input().split(maxsplit=1)\n    key = re.sub(r\"\\d+\", \"N\", query)\n    total, count = stats.get(key, (0, 0))\n    stats[key] = (total + int(time), count + 1)\nfor key, (total, count) in sorted(stats.items(), key=lambda x: (-x[1][0], x[0])):\n    print(total, count, key)",
    "method": "Шаблон запроса — это ключ словаря. Регулярное выражение заменяет любое число одной буквой, поэтому запросы с id = 5 и id = 17 складываются вместе. Так же работает mysqldumpslow. Частый запрос средней скорости нередко обгоняет одиночный медленный.",
    "tests": [
     {
      "input": "4\n600 SELECT * FROM orders WHERE id = 5\n900 SELECT * FROM users\n700 SELECT * FROM orders WHERE id = 17\n500 SELECT * FROM orders LIMIT 10 OFFSET 900",
      "expected": "1300 2 SELECT * FROM orders WHERE id = N\n900 1 SELECT * FROM users\n500 1 SELECT * FROM orders LIMIT N OFFSET N"
     },
     {
      "input": "2\n10 SELECT 2\n10 SELECT 1",
      "expected": "20 2 SELECT N"
     },
     {
      "input": "2\n50 b = 1\n50 a = 1",
      "expected": "50 1 a = N\n50 1 b = N"
     }
    ]
   },
   {
    "q": "Сделайте пагинацию по ключу для ленты новостей: сначала новые. Последней на прошлой странице была новость с датой 2026-05-10 и id 7. Нужны 2 следующие. У нескольких новостей дата может совпадать, поэтому порядок такой: по дате по убыванию, а при равной дате — по id по убыванию. OFFSET не используйте.\n\nТаблицы:\nnews — новости. Столбцы: id (целое число, ключ), published (дата в виде ГГГГ-ММ-ДД), title (строка).\n\nВыходные данные:\nСтолбцы id и title не более чем двух новостей в описанном порядке. Хотя бы одна следующая новость есть всегда.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT id, title\nFROM news\nWHERE (published, id) < ('2026-05-10', 7)\nORDER BY published DESC, id DESC\nLIMIT 2;",
    "method": "Сравнение пар читается так: дата раньше или дата та же, но id меньше. То же можно записать через OR: published < '2026-05-10' OR (published = '2026-05-10' AND id < 7). Если сравнивать только дату, потеряются новости того же дня, не попавшие на прошлую страницу.",
    "tests": [
     {
      "setup": "CREATE TABLE news (id INT PRIMARY KEY, published DATE, title VARCHAR(50));\nINSERT INTO news VALUES (9, '2026-05-10', 'Дождь'), (7, '2026-05-10', 'Солнце'), (3, '2026-05-10', 'Ветер'), (8, '2026-05-09', 'Град'), (1, '2026-05-01', 'Снег');",
      "expected": "3|Ветер\n8|Град"
     },
     {
      "setup": "CREATE TABLE news (id INT PRIMARY KEY, published DATE, title VARCHAR(50));\nINSERT INTO news VALUES (7, '2026-05-10', 'Рынок'), (20, '2026-04-30', 'Матч'), (21, '2026-05-11', 'Выставка');",
      "expected": "20|Матч"
     },
     {
      "setup": "CREATE TABLE news (id INT PRIMARY KEY, published DATE, title VARCHAR(50));\nINSERT INTO news VALUES (7, '2026-05-10', 'А'), (6, '2026-05-10', 'Б'), (5, '2026-05-10', 'В'), (4, '2026-05-10', 'Г');",
      "expected": "6|Б\n5|В"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что лежит в листьях вторичного индекса InnoDB?",
    "o": [
     "Ключ индекса и значение первичного ключа",
     "Полные строки таблицы",
     "Номера страниц на диске",
     "Только количество строк"
    ],
    "a": 0,
    "e": "По найденному первичному ключу сервер затем достаёт строку из кластерного индекса."
   },
   {
    "q": "Что означает type: ALL в EXPLAIN?",
    "o": [
     "Сервер прочитает всю таблицу",
     "Использованы все индексы таблицы",
     "Запрос вернёт все строки",
     "План подходит для всех версий MySQL"
    ],
    "a": 0,
    "e": "Это полный просмотр. На большой таблице и при редком условии он говорит о нехватке индекса."
   },
   {
    "q": "Есть индекс (city, age). Какому условию он не поможет?",
    "o": [
     "city = 'Куляб'",
     "city = 'Куляб' AND age = 20",
     "age = 20 AND city = 'Куляб'",
     "age = 20"
    ],
    "a": 3,
    "e": "Первого столбца city в условии нет, а значит, нарушено правило левого префикса."
   },
   {
    "q": "Запрос: WHERE a = 1 AND b > 5 AND c = 3. Какой индекс лучше?",
    "o": [
     "(b, a, c)",
     "(b, c, a)",
     "(a, c, b)",
     "(a, b, c)"
    ],
    "a": 2,
    "e": "Сначала столбцы с равенством a и c, затем столбец с диапазоном b."
   },
   {
    "q": "Что означает Using index в столбце Extra?",
    "o": [
     "Индекс повреждён и нуждается в проверке",
     "Запросу хватило данных индекса, таблицу не читали",
     "Индекс только что создан",
     "Сервер выбирает между несколькими индексами"
    ],
    "a": 1,
    "e": "Это признак покрывающего индекса."
   },
   {
    "q": "Почему условие DATE(created_at) = '2026-02-01' не использует обычный индекс по created_at?",
    "o": [
     "Столбец спрятан в функции, а индекс хранит исходные значения",
     "Индексы не работают с датами",
     "Дату нужно писать без кавычек",
     "Функция DATE доступна только в SELECT"
    ],
    "a": 0,
    "e": "Пишите диапазон: created_at >= '2026-02-01' AND created_at < '2026-02-02'."
   },
   {
    "q": "Чем EXPLAIN ANALYZE отличается от EXPLAIN?",
    "o": [
     "Он выполняет запрос и показывает фактическое время",
     "Он сам создаёт недостающие индексы",
     "Он работает только с командой UPDATE",
     "Он показывает план без оценок"
    ],
    "a": 0,
    "e": "Обычный EXPLAIN показывает только оценки и запрос не запускает."
   },
   {
    "q": "Почему LIMIT 10 OFFSET 500000 работает медленно?",
    "o": [
     "Сервер читает и выбрасывает 500 000 строк",
     "MySQL не поддерживает большие числа в OFFSET",
     "Запрос блокирует таблицу для записи",
     "Индексы отключаются при использовании LIMIT"
    ],
    "a": 0,
    "e": "Пагинация по ключу WHERE id > последний сразу находит нужное место."
   },
   {
    "q": "Что плохого в большом количестве индексов?",
    "o": [
     "Запросы SELECT перестают работать",
     "MySQL разрешает не больше трёх индексов",
     "Теряется порядок строк в таблице",
     "Замедляются вставка и изменение, расходуется место"
    ],
    "a": 3,
    "e": "При каждом изменении строки нужно обновить и все её индексы."
   },
   {
    "q": "Зачем включают журнал медленных запросов?",
    "o": [
     "Чтобы узнать, какие запросы нужно ускорять",
     "Чтобы сервер автоматически ускорял запросы",
     "Чтобы запретить долгие запросы",
     "Чтобы сохранять результаты запросов"
    ],
    "a": 0,
    "e": "Журнал показывает время, число просмотренных и отданных строк для запросов дольше порога."
   }
  ]
 }
]);
