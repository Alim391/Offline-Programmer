addLessons("go", [
 {
  "id": "go-3-4",
  "body": "## Ошибка — обычное значение\nФайла нет, пользователь ввёл буквы вместо числа, деньги на счёте кончились. Это не поломка программы, а обычные ситуации, и к ним нужно быть готовым.\n\nВо многих языках ошибка прерывает работу и «летит» вверх. В Go иначе: ошибка — это просто **значение**, которое функция возвращает последним результатом. Вызвавший код сам решает, что с ней делать.\n\nТип ошибки называется `error`. Это маленький интерфейс, встроенный в язык:\n```go\ntype error interface {\n\tError() string\n}\n```\nОшибкой может быть любое значение с методом `Error`. Если всё хорошо, функция возвращает `nil`.\n\n### if err != nil\nВы уже встречали `strconv.Atoi`, которая возвращает число и ошибку. Вот как её правильно использовать:\n```go\nn, err := strconv.Atoi(\"12a\")\nif err != nil {\n\tfmt.Println(\"Ошибка:\", err)\n\treturn\n}\nfmt.Println(\"Число:\", n)\n// Ошибка: strconv.Atoi: parsing \"12a\": invalid syntax\n```\nТакой шаблон вы будете писать постоянно:\n- вызвали функцию;\n- сразу проверили `err`;\n- при ошибке обработали её и вышли;\n- дальше спокойно работаете с результатом.\n\nБлагодаря раннему выходу основной путь программы идёт прямо, без вложенных `else`.\n\n> Пока вы не проверили err, остальные результаты использовать нельзя: при ошибке в них обычно нулевые значения.\n\nЕсли ошибка действительно не важна, её пропускают знаком `_`: `n, _ := strconv.Atoi(s)`. Делайте это осознанно: молча проглоченная ошибка — источник самых неприятных поисков.\n\n## Создание ошибок: errors.New\nЧтобы вернуть свою ошибку, используют пакет `errors`:\n```go\nfunc divide(a, b int) (int, error) {\n\tif b == 0 {\n\t\treturn 0, errors.New(\"деление на ноль\")\n\t}\n\treturn a / b, nil\n}\n\nfunc main() {\n\tfmt.Println(divide(10, 3)) // 3 <nil>\n\tfmt.Println(divide(1, 0))  // 0 деление на ноль\n}\n```\n`<nil>` — так `Println` печатает отсутствие ошибки.\n\n### fmt.Errorf\nЧасто в сообщение нужно добавить подробности. `fmt.Errorf` работает как `Sprintf`, но возвращает ошибку:\n```go\nfunc checkAge(age int) error {\n\tif age < 0 || age > 150 {\n\t\treturn fmt.Errorf(\"возраст %d вне диапазона 0..150\", age)\n\t}\n\treturn nil\n}\n\nfunc main() {\n\tfmt.Println(checkAge(200)) // возраст 200 вне диапазона 0..150\n\tfmt.Println(checkAge(30))  // <nil>\n}\n```\nСообщения принято писать с маленькой буквы и без точки в конце: они часто становятся частью более длинной фразы.\n\n## Обёртка: %w\nОшибка «неверный формат» сама по себе мало говорит. Где? В каком поле? Поэтому, передавая ошибку наверх, к ней добавляют **контекст**. Глагол `%w` (wrap, «обернуть») кладёт исходную ошибку внутрь новой:\n```go\nfunc parsePort(s string) (int, error) {\n\tn, err := strconv.Atoi(s)\n\tif err != nil {\n\t\treturn 0, fmt.Errorf(\"порт: %w\", err)\n\t}\n\treturn n, nil\n}\n\nfunc load(s string) error {\n\t_, err := parsePort(s)\n\tif err != nil {\n\t\treturn fmt.Errorf(\"настройки: %w\", err)\n\t}\n\treturn nil\n}\n\nfunc main() {\n\tfmt.Println(load(\"80x\"))\n\t// настройки: порт: strconv.Atoi: parsing \"80x\": invalid syntax\n}\n```\nСообщение читается как путь: от общего к причине. Это похоже на посылку в нескольких коробках: снаружи подпись, внутри другая коробка, а в самой глубине причина.\n\nЕсли написать `%v` вместо `%w`, текст будет таким же, но исходная ошибка потеряется: останется только надпись. Дальше увидим, почему это важно.\n\n## Проверка причины: errors.Is\nОшибки, о которых вызывающему коду полезно знать, объявляют переменными пакета. Имя начинают с `Err`:\n```go\nvar ErrNotFound = errors.New(\"не найдено\")\n\nfunc find(m map[string]int, key string) (int, error) {\n\tv, ok := m[key]\n\tif !ok {\n\t\treturn 0, fmt.Errorf(\"ключ %q: %w\", key, ErrNotFound)\n\t}\n\treturn v, nil\n}\n\nfunc main() {\n\t_, err := find(map[string]int{\"a\": 1}, \"b\")\n\tfmt.Println(err)                         // ключ \"b\": не найдено\n\tfmt.Println(err == ErrNotFound)          // false\n\tfmt.Println(errors.Is(err, ErrNotFound)) // true\n}\n```\nОбычное сравнение `==` видит только внешнюю коробку. `errors.Is` открывает их по очереди и ищет нужную ошибку внутри. Это сработает, только если оборачивали через `%w`.\n\n> Никогда не проверяйте ошибку по тексту: сообщение могут исправить, и проверка тихо сломается. Используйте errors.Is.\n\n## Свой тип ошибки\nИногда одного текста мало: нужны данные — какое поле, какое значение, сколько не хватило. Тогда создают структуру с методом `Error`:\n```go\ntype LimitError struct {\n\tNeed, Have int\n}\n\nfunc (e *LimitError) Error() string {\n\treturn fmt.Sprintf(\"нужно %d, есть %d\", e.Need, e.Have)\n}\n\nfunc withdraw(have, need int) (int, error) {\n\tif need > have {\n\t\treturn have, &LimitError{need, have}\n\t}\n\treturn have - need, nil\n}\n\nfunc main() {\n\t_, err := withdraw(100, 250)\n\tfmt.Println(err) // нужно 250, есть 100\n}\n```\nИмя типа ошибки обычно заканчивается на `Error`.\n\nВажно: функция должна возвращать именно `error`, а не `*LimitError`. Иначе вы попадёте в ловушку из прошлого урока: пустой указатель внутри интерфейса не равен `nil`, и `err != nil` сработает без всякой ошибки.\n\n### errors.As и errors.AsType\n`errors.Is` ищет конкретное **значение**, а `errors.As` — ошибку нужного **типа**. Она записывает найденное в переменную, поэтому ей передают адрес:\n```go\ntype LimitError struct{ Need, Have int }\n\nfunc (e *LimitError) Error() string { return \"не хватает средств\" }\n\nfunc pay() error {\n\treturn fmt.Errorf(\"оплата: %w\", &LimitError{250, 100})\n}\n\nfunc main() {\n\terr := pay()\n\tvar le *LimitError\n\tif errors.As(err, &le) {\n\t\tfmt.Println(\"Не хватает:\", le.Need-le.Have) // Не хватает: 150\n\t}\n}\n```\nНачиная с Go 1.26 есть запись короче: тип указывают в квадратных скобках, переменную заранее создавать не нужно.\n```go\ntype LimitError struct{ Need, Have int }\n\nfunc (e *LimitError) Error() string { return \"не хватает средств\" }\n\nfunc main() {\n\terr := fmt.Errorf(\"оплата: %w\", &LimitError{250, 100})\n\tif le, ok := errors.AsType[*LimitError](err); ok {\n\t\tfmt.Println(le.Need, le.Have) // 250 100\n\t}\n}\n```\nОбе формы вы встретите в чужом коде, поэтому знать нужно обе.\n\n### Несколько ошибок сразу\nПри проверке формы удобно показать все проблемы, а не первую. `errors.Join` объединяет ошибки, каждая печатается с новой строки:\n```go\ne1 := errors.New(\"пустое имя\")\ne2 := errors.New(\"короткий пароль\")\nerr := errors.Join(e1, nil, e2)\nfmt.Println(err)\n// пустое имя\n// короткий пароль\nfmt.Println(errors.Is(err, e2)) // true\nfmt.Println(errors.Join(nil, nil) == nil) // true\n```\nЗначения `nil` пропускаются. Если ошибок нет, получится `nil`.\n\n## panic: аварийная остановка\n**Паника** — совсем другой механизм. Она означает, что программа в состоянии, которого быть не должно. Вы её уже видели: выход за границы среза, запись в `nil` map, деление на ноль. Вызвать её можно и самому функцией `panic`:\n```go\nfunc main() {\n\tdefer fmt.Println(\"закрываю файлы\")\n\tpanic(\"внутренняя ошибка\")\n\t// закрываю файлы\n\t// panic: внутренняя ошибка\n}\n```\nПри панике функция прекращает работу, но её `defer` выполняются. Затем то же происходит с вызвавшей функцией и так далее до `main`, после чего программа завершается и печатает, где случилась беда.\n\n### recover: перехват паники\nОстановить панику может `recover`. Он работает **только внутри отложенной функции**:\n```go\nfunc safeDiv(a, b int) (res int, err error) {\n\tdefer func() {\n\t\tif r := recover(); r != nil {\n\t\t\terr = fmt.Errorf(\"перехвачено: %v\", r)\n\t\t}\n\t}()\n\treturn a / b, nil\n}\n\nfunc main() {\n\tfmt.Println(safeDiv(6, 2)) // 3 <nil>\n\tfmt.Println(safeDiv(6, 0)) // 0 перехвачено: runtime error: integer divide by zero\n\tfmt.Println(\"работаем дальше\") // работаем дальше\n}\n```\nЗдесь пригодились именованные результаты: отложенная функция меняет `err` уже после паники. Если паники не было, `recover` возвращает `nil`.\n\n## Когда паниковать\nПравило простое: **ожидаемое — ошибка, невозможное — паника**.\n\nВозвращайте `error`, если причина снаружи:\n- неверный ввод пользователя;\n- нет файла или сети;\n- не найдена запись в базе.\n\nПаника допустима, если виноват программист или продолжать нет смысла:\n- нарушено условие, которое обязано выполняться;\n- программа запускается, а без нужной настройки работать не может. Такие функции принято называть с `Must`: `MustLoad`.\n\n`recover` нужен редко: чаще всего в сервере, чтобы ошибка в одном запросе не остановила все остальные. Использовать панику и `recover` вместо обычных ошибок не принято.\n\n## Типичные ошибки\n- Ошибку не проверили и работают с нулевым результатом.\n- Ошибку и напечатали, и вернули: в журнале она появится несколько раз. Либо обработайте, либо передайте выше.\n- Обернули через `%v`, и `errors.Is` перестал находить причину.\n- Сравнивают `err == ErrNotFound`, хотя ошибка обёрнута.\n- Вызывают `recover` прямо в функции, а не в `defer`.\n\n## Итоги\n- `error` — интерфейс с методом `Error() string`, `nil` означает успех.\n- Проверяйте `if err != nil` сразу после вызова и выходите раньше.\n- `errors.New` создаёт простую ошибку, `fmt.Errorf` — с подробностями, `%w` сохраняет причину внутри.\n- `errors.Is` ищет конкретную ошибку, `errors.As` и `errors.AsType` — ошибку нужного типа с данными.\n- `panic` — для невозможных ситуаций, `recover` в `defer` её останавливает.",
  "tasks": [
   {
    "q": "Прочитайте слово и попробуйте превратить его в целое число функцией strconv.Atoi. Если получилось, выведите число, умноженное на 2. Если нет, выведите «не число».\n\n\nВходные данные:\nОдно слово без пробелов.\n\n\nВыходные данные:\nЦелое число или слова «не число».",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"strconv\"\n)\n\nfunc main() {\n\tvar s string\n\tfmt.Scan(&s)\n\tn, err := strconv.Atoi(s)\n\t// проверьте err\n\tfmt.Println(n*2, err)\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strconv\"\n)\n\nfunc main() {\n\tvar s string\n\tfmt.Scan(&s)\n\tn, err := strconv.Atoi(s)\n\tif err != nil {\n\t\tfmt.Println(\"не число\")\n\t\treturn\n\t}\n\tfmt.Println(n * 2)\n}",
    "method": "Сначала проверяем ошибку и выходим, дальше спокойно пользуемся n. Без проверки для неверного ввода программа напечатала бы 0, и никто не узнал бы о проблеме.",
    "tests": [
     {
      "input": "21",
      "expected": "42"
     },
     {
      "input": "abc",
      "expected": "не число"
     },
     {
      "input": "-5",
      "expected": "-10"
     }
    ]
   },
   {
    "q": "Напишите функцию sqrtInt(n int) (int, error). Для отрицательного числа она возвращает ошибку «отрицательное число», созданную через errors.New. Иначе возвращает целую часть квадратного корня.\n\n\nВходные данные:\nОдно целое число (от -1000000 до 1000000).\n\n\nВыходные данные:\nЦелая часть корня или строка «Ошибка: отрицательное число».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nfunc sqrtInt(n int) (int, error) {\n\tif n < 0 {\n\t\treturn 0, errors.New(\"отрицательное число\")\n\t}\n\tr := 0\n\tfor (r+1)*(r+1) <= n {\n\t\tr++\n\t}\n\treturn r, nil\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tr, err := sqrtInt(n)\n\tif err != nil {\n\t\tfmt.Println(\"Ошибка:\", err)\n\t\treturn\n\t}\n\tfmt.Println(r)\n}",
    "method": "Функция не печатает ошибку сама, а возвращает её: решение принимает main. Корень ищем подбором, увеличивая r, пока следующий квадрат ещё не больше n.",
    "tests": [
     {
      "input": "17",
      "expected": "4"
     },
     {
      "input": "-4",
      "expected": "Ошибка: отрицательное число"
     },
     {
      "input": "0",
      "expected": "0"
     }
    ]
   },
   {
    "q": "Проверьте длину пароля функцией check(p string) error. Если букв меньше 8, она возвращает через fmt.Errorf ошибку с подробностями. Считайте символы, а не байты.\n\n\nВходные данные:\nОдно слово — пароль.\n\n\nВыходные данные:\n«Пароль принят» или «пароль короткий: N из 8», где N — число символов.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc check(p string) error {\n\tn := len([]rune(p))\n\tif n < 8 {\n\t\treturn fmt.Errorf(\"пароль короткий: %d из 8\", n)\n\t}\n\treturn nil\n}\n\nfunc main() {\n\tvar p string\n\tfmt.Scan(&p)\n\tif err := check(p); err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\tfmt.Println(\"Пароль принят\")\n}",
    "method": "Функция возвращает только error: nil означает, что всё хорошо. Преобразование в []rune даёт число символов, иначе русская буква считалась бы за две. Запись if err := ...; err != nil ограничивает err этим условием.",
    "tests": [
     {
      "input": "qwerty",
      "expected": "пароль короткий: 6 из 8"
     },
     {
      "input": "секретный",
      "expected": "Пароль принят"
     },
     {
      "input": "пароль",
      "expected": "пароль короткий: 6 из 8"
     }
    ]
   },
   {
    "q": "Прочитайте настройку вида «имя=число». Функция parse возвращает ошибку ErrFormat («нет знака равенства»), если знака = нет, а ошибку strconv.Atoi оборачивает через %w с префиксом «значение». В main ещё раз оберните ошибку с префиксом «настройка».\n\n\nВходные данные:\nОдно слово без пробелов.\n\n\nВыходные данные:\n«имя -> число» или полный текст ошибки.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n\t\"strconv\"\n\t\"strings\"\n)\n\nvar ErrFormat = errors.New(\"нет знака равенства\")\n\nfunc parse(s string) (string, int, error) {\n\tname, val, ok := strings.Cut(s, \"=\")\n\t// name — до знака, val — после, ok — найден ли знак\n\t_, _ = val, ok\n\tn, _ := strconv.Atoi(val)\n\treturn name, n, nil\n}\n\nfunc main() {\n\tvar s string\n\tfmt.Scan(&s)\n\tfmt.Println(parse(s))\n}",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n\t\"strconv\"\n\t\"strings\"\n)\n\nvar ErrFormat = errors.New(\"нет знака равенства\")\n\nfunc parse(s string) (string, int, error) {\n\tname, val, ok := strings.Cut(s, \"=\")\n\tif !ok {\n\t\treturn \"\", 0, ErrFormat\n\t}\n\tn, err := strconv.Atoi(val)\n\tif err != nil {\n\t\treturn \"\", 0, fmt.Errorf(\"значение: %w\", err)\n\t}\n\treturn name, n, nil\n}\n\nfunc main() {\n\tvar s string\n\tfmt.Scan(&s)\n\tname, n, err := parse(s)\n\tif err != nil {\n\t\tfmt.Println(fmt.Errorf(\"настройка: %w\", err))\n\t\treturn\n\t}\n\tfmt.Println(name, \"->\", n)\n}",
    "method": "strings.Cut делит строку по первому знаку и сообщает, найден ли он. Каждый уровень добавляет свой префикс, поэтому сообщение показывает путь к причине.",
    "tests": [
     {
      "input": "port=8080",
      "expected": "port -> 8080"
     },
     {
      "input": "port",
      "expected": "настройка: нет знака равенства"
     },
     {
      "input": "port=abc",
      "expected": "настройка: значение: strconv.Atoi: parsing \"abc\": invalid syntax"
     }
    ]
   },
   {
    "q": "Склад хранит количество товаров. Функция take(stock, name, n) уменьшает остаток. Она возвращает обёрнутую ErrNoItem, если товара нет на складе, и обёрнутую ErrFew, если его мало. В main различайте случаи через errors.Is.\n\n\nВходные данные:\nВ первой строке числа n и q (от 1 до 100). Затем n строк: товар и количество. Затем q строк: товар и сколько взять.\n\n\nВыходные данные:\nНа каждый запрос строка: «ок», «нет товара» или «мало».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nvar (\n\tErrNoItem = errors.New(\"нет товара\")\n\tErrFew    = errors.New(\"мало\")\n)\n\nfunc take(stock map[string]int, name string, n int) error {\n\thave, ok := stock[name]\n\tif !ok {\n\t\treturn fmt.Errorf(\"%s: %w\", name, ErrNoItem)\n\t}\n\tif have < n {\n\t\treturn fmt.Errorf(\"%s, есть %d: %w\", name, have, ErrFew)\n\t}\n\tstock[name] = have - n\n\treturn nil\n}\n\nfunc main() {\n\tvar n, q int\n\tfmt.Scan(&n, &q)\n\tstock := map[string]int{}\n\tfor range n {\n\t\tvar name string\n\t\tvar c int\n\t\tfmt.Scan(&name, &c)\n\t\tstock[name] = c\n\t}\n\tfor range q {\n\t\tvar name string\n\t\tvar c int\n\t\tfmt.Scan(&name, &c)\n\t\terr := take(stock, name, c)\n\t\tswitch {\n\t\tcase err == nil:\n\t\t\tfmt.Println(\"ок\")\n\t\tcase errors.Is(err, ErrNoItem):\n\t\t\tfmt.Println(\"нет товара\")\n\t\tcase errors.Is(err, ErrFew):\n\t\t\tfmt.Println(\"мало\")\n\t\t}\n\t}\n}",
    "method": "Ошибки обёрнуты подробностями, поэтому сравнение == не сработает, нужен errors.Is. switch без условия удобно перебирает варианты. При ошибке остаток не меняется.",
    "tests": [
     {
      "input": "2 4\nчай 5\nсыр 1\nчай 3\nчай 3\nрис 1\nсыр 1",
      "expected": "ок\nмало\nнет товара\nок"
     },
     {
      "input": "1 1\nсоль 2\nсоль 2",
      "expected": "ок"
     },
     {
      "input": "1 2\nмёд 1\nмёд 2\nмёд 1",
      "expected": "мало\nок"
     }
    ]
   },
   {
    "q": "Создайте тип ошибки RangeError с полями Value, Min и Max и методом Error. Функция check возвращает её, если число вне границ. В main достаньте ошибку через errors.As или errors.AsType и подскажите ближайшее допустимое значение.\n\n\nВходные данные:\nТри целых числа через пробел: значение, нижняя и верхняя граница (нижняя не больше верхней).\n\n\nВыходные данные:\nСлово «подходит» или две строки: «V вне диапазона Min..Max» и «Возьмите X».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\ntype RangeError struct{ Value, Min, Max int }\n\nfunc (e *RangeError) Error() string {\n\treturn fmt.Sprintf(\"%d вне диапазона %d..%d\", e.Value, e.Min, e.Max)\n}\n\nfunc check(v, lo, hi int) error {\n\tif v < lo || v > hi {\n\t\treturn &RangeError{v, lo, hi}\n\t}\n\treturn nil\n}\n\nfunc main() {\n\tvar v, lo, hi int\n\tfmt.Scan(&v, &lo, &hi)\n\terr := check(v, lo, hi)\n\tvar re *RangeError\n\tif errors.As(err, &re) {\n\t\tfmt.Println(re)\n\t\tfmt.Println(\"Возьмите\", max(re.Min, min(re.Value, re.Max)))\n\t\treturn\n\t}\n\tfmt.Println(\"подходит\")\n}",
    "method": "Функция возвращает error, а не *RangeError, чтобы return nil дал настоящий nil. Из найденной ошибки берём поля: min не даёт выйти за верх, max — за низ. Для err, равного nil, errors.As возвращает false.",
    "tests": [
     {
      "input": "15 1 10",
      "expected": "15 вне диапазона 1..10\nВозьмите 10"
     },
     {
      "input": "5 1 10",
      "expected": "подходит"
     },
     {
      "input": "-3 0 7",
      "expected": "-3 вне диапазона 0..7\nВозьмите 0"
     }
    ]
   },
   {
    "q": "Проверьте анкету и покажите все ошибки сразу. Правила по порядку: имя не короче 2 символов («короткое имя»), возраст от 18 («возраст меньше 18»), в почте есть знак @ («неверная почта»). Соберите ошибки через errors.Join.\n\n\nВходные данные:\nТри слова через пробел: имя, возраст (целое число) и почта.\n\n\nВыходные данные:\nСлова «анкета верна» или все ошибки, каждая в своей строке.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n\t\"strings\"\n)\n\nfunc validate(name string, age int, mail string) error {\n\tvar errs []error\n\tif len([]rune(name)) < 2 {\n\t\terrs = append(errs, errors.New(\"короткое имя\"))\n\t}\n\tif age < 18 {\n\t\terrs = append(errs, errors.New(\"возраст меньше 18\"))\n\t}\n\tif !strings.Contains(mail, \"@\") {\n\t\terrs = append(errs, errors.New(\"неверная почта\"))\n\t}\n\treturn errors.Join(errs...)\n}\n\nfunc main() {\n\tvar name, mail string\n\tvar age int\n\tfmt.Scan(&name, &age, &mail)\n\tif err := validate(name, age, mail); err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\tfmt.Println(\"анкета верна\")\n}",
    "method": "Здесь ранний выход не нужен: копим ошибки в срезе и объединяем в конце. Три точки передают срез как отдельные аргументы. Для пустого среза Join вернёт nil.",
    "tests": [
     {
      "input": "Анна 20 a@b.ru",
      "expected": "анкета верна"
     },
     {
      "input": "Я 15 почта",
      "expected": "короткое имя\nвозраст меньше 18\nневерная почта"
     },
     {
      "input": "Ян 17 x@y.z",
      "expected": "возраст меньше 18"
     }
    ]
   },
   {
    "q": "Функция get(a []int, i int) (v int, err error) берёт элемент среза без проверки границ. Добавьте в неё defer с recover, чтобы паника превратилась в ошибку «нет элемента i».\n\n\nВходные данные:\nВ первой строке n и q (от 1 до 100), во второй n целых чисел, в третьей q целых индексов (от -100 до 100).\n\n\nВыходные данные:\nq строк: элемент или «нет элемента i», где i — индекс.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\nfunc get(a []int, i int) (v int, err error) {\n\t// добавьте defer с recover\n\treturn a[i], nil\n}\n\nfunc main() {\n\tvar n, q int\n\tfmt.Scan(&n, &q)\n\t// прочитайте срез и ответьте на запросы\n\tfmt.Println(get([]int{1}, 0))\n}",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc get(a []int, i int) (v int, err error) {\n\tdefer func() {\n\t\tif r := recover(); r != nil {\n\t\t\terr = fmt.Errorf(\"нет элемента %d\", i)\n\t\t}\n\t}()\n\treturn a[i], nil\n}\n\nfunc main() {\n\tvar n, q int\n\tfmt.Scan(&n, &q)\n\ta := make([]int, n)\n\tfor i := range a {\n\t\tfmt.Scan(&a[i])\n\t}\n\tfor range q {\n\t\tvar i int\n\t\tfmt.Scan(&i)\n\t\tv, err := get(a, i)\n\t\tif err != nil {\n\t\t\tfmt.Println(err)\n\t\t\tcontinue\n\t\t}\n\t\tfmt.Println(v)\n\t}\n}",
    "method": "Отложенная функция выполняется и после паники, recover её останавливает, а именованный результат err получает значение. В настоящей программе границы лучше проверить условием: здесь мы тренируем сам механизм.",
    "tests": [
     {
      "input": "3 4\n10 20 30\n0 5 2 -1",
      "expected": "10\nнет элемента 5\n30\nнет элемента -1"
     },
     {
      "input": "1 1\n7\n0",
      "expected": "7"
     },
     {
      "input": "2 2\n1 2\n2 1",
      "expected": "нет элемента 2\n2"
     }
    ]
   },
   {
    "q": "Сервер иногда отвечает не с первого раза. Напишите функцию retry(max int, f func() error) error: она вызывает f до первого успеха, но не больше max раз. Если успеха нет, возвращает «попыток N: причина», где причина обёрнута через %w. Имитируйте сервер: первые k вызовов возвращают ErrBusy («сервер занят»).\n\n\nВходные данные:\nДва целых числа через пробел: max (от 1 до 10) и k (от 0 до 20).\n\n\nВыходные данные:\nПервая строка — «успех» или текст ошибки. Вторая — сколько раз вызвали f.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nvar ErrBusy = errors.New(\"сервер занят\")\n\nfunc retry(max int, f func() error) error {\n\tvar err error\n\tfor range max {\n\t\tif err = f(); err == nil {\n\t\t\treturn nil\n\t\t}\n\t}\n\treturn fmt.Errorf(\"попыток %d: %w\", max, err)\n}\n\nfunc main() {\n\tvar limit, k int\n\tfmt.Scan(&limit, &k)\n\tcalls := 0\n\terr := retry(limit, func() error {\n\t\tcalls++\n\t\tif calls <= k {\n\t\t\treturn ErrBusy\n\t\t}\n\t\treturn nil\n\t})\n\tif err != nil {\n\t\tfmt.Println(err)\n\t} else {\n\t\tfmt.Println(\"успех\")\n\t}\n\tfmt.Println(calls)\n}",
    "method": "Переменную err объявляем до цикла, чтобы помнить последнюю причину. В условии стоит =, а не :=, иначе создалась бы новая переменная внутри if. Замыкание считает вызовы и изображает занятый сервер.",
    "tests": [
     {
      "input": "3 2",
      "expected": "успех\n3"
     },
     {
      "input": "3 5",
      "expected": "попыток 3: сервер занят\n3"
     },
     {
      "input": "5 0",
      "expected": "успех\n1"
     }
    ]
   },
   {
    "q": "Сделайте банк с переводами. Ошибки: ErrNoAccount («счёт не найден») и тип FundsError с полем Lack — сколько не хватает. Перевод либо проходит полностью, либо ничего не меняет. Сначала проверяется счёт отправителя, затем получателя, затем деньги.\n\n\nВходные данные:\nВ первой строке n и q (от 1 до 100). Затем n строк: имя счёта и сумма. Затем q строк: отправитель, получатель и сумма (от 1 до 100000).\n\n\nВыходные данные:\nНа каждый перевод строка: «ок», «счёт не найден: имя» или «не хватает N». В конце n строк «имя сумма» в порядке ввода счетов.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nvar ErrNoAccount = errors.New(\"счёт не найден\")\n\ntype FundsError struct{ Lack int }\n\nfunc (e *FundsError) Error() string { return fmt.Sprintf(\"не хватает %d\", e.Lack) }\n\ntype Bank struct{ acc map[string]int }\n\nfunc (b *Bank) Transfer(from, to string, sum int) error {\n\tfor _, name := range []string{from, to} {\n\t\tif _, ok := b.acc[name]; !ok {\n\t\t\treturn fmt.Errorf(\"%w: %s\", ErrNoAccount, name)\n\t\t}\n\t}\n\tif b.acc[from] < sum {\n\t\treturn &FundsError{sum - b.acc[from]}\n\t}\n\tb.acc[from] -= sum\n\tb.acc[to] += sum\n\treturn nil\n}\n\nfunc main() {\n\tvar n, q int\n\tfmt.Scan(&n, &q)\n\tbank := &Bank{map[string]int{}}\n\tnames := make([]string, n)\n\tfor i := range names {\n\t\tvar sum int\n\t\tfmt.Scan(&names[i], &sum)\n\t\tbank.acc[names[i]] = sum\n\t}\n\tfor range q {\n\t\tvar from, to string\n\t\tvar sum int\n\t\tfmt.Scan(&from, &to, &sum)\n\t\tif err := bank.Transfer(from, to, sum); err != nil {\n\t\t\tfmt.Println(err)\n\t\t} else {\n\t\t\tfmt.Println(\"ок\")\n\t\t}\n\t}\n\tfor _, name := range names {\n\t\tfmt.Println(name, bank.acc[name])\n\t}\n}",
    "method": "Все проверки стоят до первого изменения, поэтому неудачный перевод не оставляет следов. Глагол %w может стоять в любом месте шаблона. Порядок вывода берём из среза names: обход словаря случаен.",
    "tests": [
     {
      "input": "2 3\nаня 100\nян 50\nаня ян 30\nян аня 200\nаня оля 5",
      "expected": "ок\nне хватает 120\nсчёт не найден: оля\nаня 70\nян 80"
     },
     {
      "input": "1 1\na 10\na a 10",
      "expected": "ок\na 10"
     },
     {
      "input": "1 2\na 5\nb a 1\na a 6",
      "expected": "счёт не найден: b\nне хватает 1\na 5"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что такое error в Go?",
    "o": [
     "Структура с кодом и текстом",
     "Ключевое слово для остановки программы",
     "Интерфейс с методом Error() string",
     "Особый вид строки"
    ],
    "a": 2,
    "e": "Любой тип с таким методом может быть ошибкой."
   },
   {
    "q": "Что означает err == nil?",
    "o": [
     "Функция выполнилась без ошибки",
     "Ошибка есть, но без текста",
     "Функция не вернула результат",
     "Ошибка ещё не проверена"
    ],
    "a": 0,
    "e": "nil в роли ошибки — знак успеха."
   },
   {
    "q": "Зачем в fmt.Errorf используют %w вместо %v?",
    "o": [
     "Чтобы текст стал короче",
     "Чтобы сохранить исходную ошибку внутри новой",
     "Чтобы ошибка печаталась в кавычках",
     "Чтобы программа остановилась"
    ],
    "a": 1,
    "e": "Только с %w функции errors.Is и errors.As найдут причину."
   },
   {
    "q": "Ошибка обёрнута через %w. Как проверить, что внутри ErrNotFound?",
    "o": [
     "err == ErrNotFound",
     "err.Error() == \"не найдено\"",
     "errors.Is(err, ErrNotFound)",
     "errors.New(ErrNotFound) == err"
    ],
    "a": 2,
    "e": "errors.Is просматривает всю цепочку обёрток."
   },
   {
    "q": "Чем errors.As отличается от errors.Is?",
    "o": [
     "Ничем, это синонимы",
     "Она создаёт новую ошибку",
     "Она ищет ошибку нужного типа и даёт доступ к её полям",
     "Она проверяет только текст"
    ],
    "a": 2,
    "e": "Is ищет конкретное значение, As — тип."
   },
   {
    "q": "Где должен стоять вызов recover?",
    "o": [
     "В первой строке main",
     "Сразу после panic",
     "В отложенной через defer функции",
     "В любом месте программы"
    ],
    "a": 2,
    "e": "Вне отложенной функции recover возвращает nil и ничего не останавливает."
   },
   {
    "q": "Пользователь ввёл буквы вместо числа. Как поступить функции?",
    "o": [
     "Вызвать panic",
     "Вернуть ошибку",
     "Вернуть 0 без пояснений",
     "Завершить программу"
    ],
    "a": 1,
    "e": "Неверный ввод — ожидаемая ситуация, для неё есть error."
   },
   {
    "q": "Что произойдёт с defer при панике в функции?",
    "o": [
     "Они будут пропущены",
     "Они выполнятся, затем паника пойдёт дальше",
     "Они выполнятся дважды",
     "Программа зависнет"
    ],
    "a": 1,
    "e": "Отложенные вызовы выполняются всегда, поэтому в них закрывают ресурсы."
   },
   {
    "q": "Что вернёт errors.Join(nil, nil)?",
    "o": [
     "Пустую ошибку",
     "Панику",
     "Строку \"nil\"",
     "nil"
    ],
    "a": 3,
    "e": "Если объединять нечего, ошибки нет."
   },
   {
    "q": "Почему функция должна возвращать error, а не *MyError?",
    "o": [
     "*MyError нельзя напечатать",
     "Пустой указатель в переменной error не равен nil",
     "Так быстрее",
     "Компилятор запрещает указатели в результатах"
    ],
    "a": 1,
    "e": "Интерфейс с типом *MyError внутри не пуст, и проверка err != nil сработает ложно."
   }
  ]
 },
 {
  "id": "go-3-5",
  "body": "## Зачем делить программу на части\nПока программа занимает сто строк, ей хватает одного файла. В настоящем проекте строк десятки тысяч. Если держать их вместе, никто ничего не найдёт. Поэтому код раскладывают по папкам, как документы по шкафам: оплата отдельно, пользователи отдельно.\n\nВ Go для этого есть три понятия:\n- **пакет** — папка с файлами кода, решающими одну задачу;\n- **модуль** — весь проект: набор пакетов с общим именем и версией;\n- **зависимость** — чужой модуль, которым пользуется ваш.\n\nПримеры из нескольких файлов в этом приложении запустить нельзя: здесь программа состоит из одного файла. Повторите их на своём компьютере. В задачах урока мы напишем маленькие программы, которые работают по тем же правилам, что и сам Go.\n\n## Пакет и папка\nВсе файлы `.go` одной папки относятся к одному пакету, и каждый начинается со строки `package имя`. Вот проект из двух пакетов:\n```text\nshop/\n  go.mod\n  main.go            package main\n  price/\n    price.go         package price\n    discount.go      package price\n```\nФайл `price/price.go`:\n```text\npackage price\n\n// Total возвращает стоимость нескольких штук товара.\nfunc Total(cost, count int) int {\n\treturn cost * count\n}\n```\nФайл `main.go` подключает пакет по полному пути и обращается к нему по имени:\n```text\npackage main\n\nimport (\n\t\"fmt\"\n\n\t\"example.com/shop/price\"\n)\n\nfunc main() {\n\tfmt.Println(price.Total(150, 3)) // 450\n}\n```\nПуть импорта — это имя модуля плюс путь до папки. Запускают такую программу командой `go run .`, где точка означает «пакет в текущей папке».\n\nПравила, которые важно запомнить:\n- файлы одного пакета видят функции и типы друг друга без `import`;\n- имя пакета обычно совпадает с именем папки;\n- папка без `package main` сама не запускается, это библиотека;\n- импортировать пакет и не использовать его нельзя.\n\n### Имена пакетов\nИмя короткое, маленькими буквами, без подчёркиваний: `price`, `user`, `storage`. Имя видно при каждом вызове, поэтому повторять его не нужно: `price.Total` лучше, чем `price.PriceTotal`. Избегайте имён `utils` и `common`: они не говорят, что внутри, и быстро превращаются в свалку.\n\nЕсли имена двух пакетов совпали, одному дают другое имя прямо в импорте:\n```go\npackage main\n\nimport (\n\t\"fmt\"\n\tstr \"strings\"\n)\n\nfunc main() {\n\tfmt.Println(str.ToUpper(\"go\")) // GO\n}\n```\n\n### Круговой импорт запрещён\nЕсли пакет `a` подключает `b`, а `b` подключает `a`, программа не соберётся: «import cycle not allowed». Обычно это знак, что общую часть пора вынести в третий пакет.\n\n## Экспорт с большой буквы\nВ Go нет слов `public` и `private`. Видимость решает **первая буква имени**:\n- с большой — имя **экспортировано**, его видят другие пакеты: `Total`, `User`;\n- с маленькой — имя видно только внутри своего пакета: `total`, `checkSum`.\n\nПравило действует для функций, типов, переменных, констант, методов и полей структур. Именно поэтому вы пишете `fmt.Println` с большой буквы.\n```text\npackage account\n\ntype Account struct {\n\tOwner   string // видно всем\n\tbalance int    // видно только внутри account\n}\n\nfunc New(owner string) *Account { return &Account{Owner: owner} }\n\nfunc (a *Account) Deposit(n int) { a.balance += n }\nfunc (a *Account) Balance() int  { return a.balance }\n```\nДругой пакет не сможет написать `acc.balance = 1000000`, ему придётся вызвать `Deposit`. Так пакет защищает свои данные от ошибок.\n\nЭкспортируйте как можно меньше. Скрытое имя можно переименовать в любой момент, а экспортированным уже кто-то пользуется.\n\nПроверить первую букву в программе поможет пакет `unicode`:\n```go\nfmt.Println(unicode.IsUpper('T')) // true\nfmt.Println(unicode.IsUpper('t')) // false\n```\n\n> Перед экспортированным именем пишут комментарий, который начинается с этого имени. Из таких комментариев команда go doc собирает справку.\n\n## Функция init и порядок запуска\nИногда пакету нужна подготовка: заполнить таблицу, проверить настройки. Для этого есть функция `init`. Её не вызывают, она запускается сама:\n```go\nvar table = load()\n\nfunc load() string {\n\tfmt.Println(\"1: переменные пакета\")\n\treturn \"готово\"\n}\n\nfunc init() {\n\tfmt.Println(\"2: init,\", table)\n}\n\nfunc main() {\n\tfmt.Println(\"3: main\")\n}\n\n// 1: переменные пакета\n// 2: init, готово\n// 3: main\n```\nПорядок всегда такой: сначала полностью готовятся подключённые пакеты, затем переменные своего пакета, затем `init`, и последней — `main`. В пакете может быть несколько функций `init`.\n\nЕсли пакет нужен только ради его `init`, его подключают с пустым именем: `import _ \"image/png\"`. Так, например, регистрируются форматы картинок и драйверы баз данных.\n\nПользуйтесь `init` редко. Она работает незаметно, не может вернуть ошибку и мешает проверять код. Обычная функция `New` или `Load` понятнее.\n\n## Модуль: go.mod и go get\nМодуль создают один раз в корне проекта:\n```text\ngo mod init example.com/shop\n```\nИмя модуля — обычно адрес, где лежит код, например `github.com/anna/shop`. Появится файл `go.mod`. Со временем он выглядит так:\n```text\nmodule example.com/shop\n\ngo 1.27.0\n\nrequire (\n\tgithub.com/google/uuid v1.6.0\n\tgolang.org/x/text v0.20.0 // indirect\n)\n```\nЧто здесь написано:\n- `module` — имя модуля, с него начинаются все пути импорта;\n- `go` — наименьшая версия Go, которая нужна проекту;\n- `require` — зависимости и их версии;\n- `// indirect` — модуль нужен не вам, а вашей зависимости.\n\nКоманды для работы с зависимостями:\n```text\ngo get github.com/google/uuid           добавить или обновить модуль\ngo get github.com/google/uuid@v1.6.0    взять точную версию\ngo get github.com/google/uuid@none      убрать зависимость\ngo mod tidy                             добавить недостающее, убрать лишнее\ngo list -m all                          показать все модули\ngo install example.com/tool@latest      установить готовую программу\n```\nРядом появится `go.sum` — контрольные суммы скачанных модулей. По ним Go проверяет, что код никто не подменил. Оба файла сохраняют в Git и не правят `go.sum` руками.\n\n> Прежде чем добавить чужой модуль, проверьте, нет ли нужного в стандартной библиотеке. Каждая зависимость — это код, за который теперь отвечаете и вы.\n\n## Версии модулей\nВерсия состоит из трёх чисел: `v1.6.2`. Они называются MAJOR, MINOR и PATCH:\n- PATCH растёт, когда исправили ошибку;\n- MINOR — когда добавили новое, а старое работает по-прежнему;\n- MAJOR — когда старый код может сломаться.\n\nСравнивают версии по числам, а не как текст: `v1.10.0` новее, чем `v1.9.0`, хотя строка «1.10» по алфавиту меньше.\n```go\nfmt.Println(\"v1.10.0\" > \"v1.9.0\") // false\nfmt.Println(10 > 9)               // true\n```\nВерсии `v0.x.y` считаются черновыми: в них ломать можно всё.\n\nНачиная со второй MAJOR номер входит в путь импорта: `example.com/lib/v2`. Для Go это другой модуль, поэтому `v1` и `v2` могут жить в одной программе. Имя пакета при этом остаётся `lib`.\n\n### Какую версию выберет Go\nДопустим, вашей программе нужен модуль `log` версии `v1.2.0`, а зависимости — `v1.4.0`. Go возьмёт **наибольшую из запрошенных**: `v1.4.0`. Если вышла `v1.9.0`, но её никто не просил, она не появится. Поэтому сборка сегодня и через год использует одинаковый код.\n\n## Папка internal\nБывает, что функция нужна нескольким вашим пакетам, но посторонним её показывать нельзя. Положите её пакет в папку `internal`. Правило проверяет сам компилятор: пакет из `internal` могут импортировать только те, кто лежит внутри папки, где находится `internal`.\n```text\nexample.com/shop/internal/auth      можно импортировать из example.com/shop/...\nexample.com/shop/api/internal/json  можно только из example.com/shop/api/...\n```\nЧужой модуль `example.com/blog` не подключит ни один из них: «use of internal package not allowed». Начинайте именно с `internal`: вынести пакет наружу легко, а спрятать обратно уже нет.\n\n## Структура проекта\nМаленькой программе хватит `go.mod` и `main.go`. Не создавайте десять папок заранее. Когда проект вырастет, подойдёт такая схема:\n```text\nshop/\n  go.mod\n  go.sum\n  cmd/\n    server/main.go      программа-сервер\n    import/main.go      вспомогательная программа\n  internal/\n    order/              заказы: типы и правила\n    storage/            работа с базой\n    config/             настройки\n```\n- В `cmd` каждая папка — отдельная программа. Её `main.go` короткий: прочитать настройки, собрать части и запустить.\n- В `internal` лежит основная логика.\n- Папка `src` в Go не нужна.\n\nДелите по смыслу (`order`, `user`), а не по виду кода (`models`, `helpers`). Тогда изменение в заказах не заставит открывать пять папок.\n\n## Типичные ошибки\n- Функцию назвали с маленькой буквы и не могут вызвать из другого пакета: «undefined» или «not exported by package».\n- В одной папке файлы с разными именами пакетов.\n- Забыли `go mod tidy`, и у коллеги проект не собирается.\n- Прячут важную работу в `init`.\n\n## Итоги\n- Пакет — это папка, модуль — весь проект с файлом `go.mod`.\n- Имя с большой буквы видно снаружи, с маленькой — только внутри пакета.\n- `go get` добавляет зависимость, `go mod tidy` наводит порядок.\n- Из версий Go берёт наибольшую запрошенную; сравниваются числа, а не текст.\n- `internal` закрывает пакеты от чужих модулей.\n- `init` запускается сама перед `main`, используйте её редко.",
  "tasks": [
   {
    "q": "По имени функции определите, увидят ли её другие пакеты. Проверяйте первый символ, буквы бывают и русскими.\n\n\nВходные данные:\nОдно имя без пробелов, начинается с буквы или знака _.\n\n\nВыходные данные:\nСлово «экспортировано» или «скрыто».",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"unicode\"\n)\n\nfunc main() {\n\tvar name string\n\tfmt.Scan(&name)\n\tfirst := []rune(name)[0]\n\t// проверьте first\n\tfmt.Println(unicode.IsUpper(first))\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"unicode\"\n)\n\nfunc main() {\n\tvar name string\n\tfmt.Scan(&name)\n\tfirst := []rune(name)[0]\n\tif unicode.IsUpper(first) {\n\t\tfmt.Println(\"экспортировано\")\n\t} else {\n\t\tfmt.Println(\"скрыто\")\n\t}\n}",
    "method": "Преобразование в []rune даёт первый символ целиком, даже если он занимает два байта. У знака _ нет большой буквы, поэтому такое имя скрыто.",
    "tests": [
     {
      "input": "Total",
      "expected": "экспортировано"
     },
     {
      "input": "checkSum",
      "expected": "скрыто"
     },
     {
      "input": "_Total",
      "expected": "скрыто"
     }
    ]
   },
   {
    "q": "Составьте путь импорта пакета: имя модуля, затем путь до папки. Папка «.» — корень модуля, для неё путь равен имени модуля. В начале папки может стоять «./», его нужно убрать.\n\n\nВходные данные:\nДва слова через пробел: имя модуля и папка.\n\n\nВыходные данные:\nОдна строка — путь импорта.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\nfunc main() {\n\tvar module, dir string\n\tfmt.Scan(&module, &dir)\n\tdir = strings.TrimPrefix(dir, \"./\")\n\tif dir == \".\" {\n\t\tfmt.Println(module)\n\t\treturn\n\t}\n\tfmt.Println(module + \"/\" + dir)\n}",
    "method": "TrimPrefix убирает начало, только если оно есть. Корень проверяем отдельно, чтобы не получить лишнюю точку в конце.",
    "tests": [
     {
      "input": "example.com/shop ./internal/order",
      "expected": "example.com/shop/internal/order"
     },
     {
      "input": "example.com/shop .",
      "expected": "example.com/shop"
     },
     {
      "input": "github.com/anna/blog post",
      "expected": "github.com/anna/blog/post"
     }
    ]
   },
   {
    "q": "Определите имя пакета по пути импорта. Обычно это последняя часть пути. Но если последняя часть — версия (буква v и число от 2), имя стоит перед ней.\n\n\nВходные данные:\nОдин путь импорта без пробелов. Если в конце стоит версия, перед ней есть хотя бы одна часть.\n\n\nВыходные данные:\nОдно слово — имя пакета.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strconv\"\n\t\"strings\"\n)\n\nfunc isVersion(s string) bool {\n\tif !strings.HasPrefix(s, \"v\") {\n\t\treturn false\n\t}\n\tn, err := strconv.Atoi(s[1:])\n\treturn err == nil && n >= 2\n}\n\nfunc main() {\n\tvar path string\n\tfmt.Scan(&path)\n\tparts := strings.Split(path, \"/\")\n\tlast := len(parts) - 1\n\tif isVersion(parts[last]) {\n\t\tlast--\n\t}\n\tfmt.Println(parts[last])\n}",
    "method": "Делим путь по косой черте. Проверяем и букву v, и число после неё: пакет vector тоже начинается с v, но версией не является.",
    "tests": [
     {
      "input": "example.com/lib/v2",
      "expected": "lib"
     },
     {
      "input": "encoding/json",
      "expected": "json"
     },
     {
      "input": "example.com/math/vector",
      "expected": "vector"
     }
    ]
   },
   {
    "q": "Сделайте таблицу команд, которую заполняет функция init, как это делают настоящие пакеты. Команды: double удваивает число, square возводит в квадрат, neg меняет знак. В main только ищите команду в таблице.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). Затем n строк: команда и целое число (от -1000 до 1000).\n\n\nВыходные данные:\nn строк: результат или слова «нет команды».",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\nvar commands = map[string]func(int) int{}\n\nfunc init() {\n\t// зарегистрируйте команды\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tfmt.Println(len(commands))\n}",
    "solution": "package main\n\nimport \"fmt\"\n\nvar commands = map[string]func(int) int{}\n\nfunc init() {\n\tcommands[\"double\"] = func(x int) int { return x * 2 }\n\tcommands[\"square\"] = func(x int) int { return x * x }\n\tcommands[\"neg\"] = func(x int) int { return -x }\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tfor range n {\n\t\tvar name string\n\t\tvar x int\n\t\tfmt.Scan(&name, &x)\n\t\tf, ok := commands[name]\n\t\tif !ok {\n\t\t\tfmt.Println(\"нет команды\")\n\t\t\tcontinue\n\t\t}\n\t\tfmt.Println(f(x))\n\t}\n}",
    "method": "Переменная commands создаётся раньше, чем запускается init, поэтому запись в словарь безопасна. К началу main таблица уже готова.",
    "tests": [
     {
      "input": "3\ndouble 5\nneg 7\nsquare -4",
      "expected": "10\n-7\n16"
     },
     {
      "input": "1\nhalf 8",
      "expected": "нет команды"
     },
     {
      "input": "2\nneg 0\nDouble 1",
      "expected": "0\nнет команды"
     }
    ]
   },
   {
    "q": "Проверьте правило internal: можно ли пакету импортировать другой пакет? Если в импортируемом пути есть часть internal, то импортирующий должен лежать в той папке, где находится internal, или глубже.\n\n\nВходные данные:\nДве строки: путь пакета, который импортирует, и путь, который он хочет подключить. Во втором пути не больше одной части internal, и она не первая.\n\n\nВыходные данные:\nСлово «можно» или «нельзя».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"slices\"\n\t\"strings\"\n)\n\nfunc allowed(from, to string) bool {\n\tparts := strings.Split(to, \"/\")\n\ti := slices.Index(parts, \"internal\")\n\tif i < 0 {\n\t\treturn true\n\t}\n\tparent := strings.Join(parts[:i], \"/\")\n\treturn from == parent || strings.HasPrefix(from, parent+\"/\")\n}\n\nfunc main() {\n\tvar from, to string\n\tfmt.Scan(&from, &to)\n\tif allowed(from, to) {\n\t\tfmt.Println(\"можно\")\n\t} else {\n\t\tfmt.Println(\"нельзя\")\n\t}\n}",
    "method": "Находим часть internal и собираем всё, что до неё. При проверке начала добавляем косую черту, иначе папка shop2 сошла бы за часть shop.",
    "tests": [
     {
      "input": "example.com/shop/cmd/server\nexample.com/shop/internal/auth",
      "expected": "можно"
     },
     {
      "input": "example.com/shop2\nexample.com/shop/internal/auth",
      "expected": "нельзя"
     },
     {
      "input": "example.com/blog\nexample.com/shop/price",
      "expected": "можно"
     }
    ]
   },
   {
    "q": "Определите вид обновления модуля. Если выросло первое число версии, это «major», если второе — «minor», если третье — «patch». Если новая версия такая же или старше, обновления нет.\n\n\nВходные данные:\nДве версии вида vA.B.C через пробел: текущая и предлагаемая. Числа от 0 до 1000.\n\n\nВыходные данные:\nОдно слово: major, minor, patch или «нет».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strconv\"\n\t\"strings\"\n)\n\nfunc parse(v string) [3]int {\n\tvar res [3]int\n\tfor i, p := range strings.Split(strings.TrimPrefix(v, \"v\"), \".\") {\n\t\tres[i], _ = strconv.Atoi(p)\n\t}\n\treturn res\n}\n\nfunc main() {\n\tvar a, b string\n\tfmt.Scan(&a, &b)\n\told, next := parse(a), parse(b)\n\tnames := []string{\"major\", \"minor\", \"patch\"}\n\tfor i := range names {\n\t\tif next[i] > old[i] {\n\t\t\tfmt.Println(names[i])\n\t\t\treturn\n\t\t}\n\t\tif next[i] < old[i] {\n\t\t\tbreak\n\t\t}\n\t}\n\tfmt.Println(\"нет\")\n}",
    "method": "Сравниваем числа слева направо до первого различия: только оно решает, какая версия новее. Сравнивать строки нельзя: 10 как текст меньше, чем 9.",
    "tests": [
     {
      "input": "v1.9.3 v1.10.0",
      "expected": "minor"
     },
     {
      "input": "v2.0.0 v1.99.99",
      "expected": "нет"
     },
     {
      "input": "v0.4.1 v0.4.12",
      "expected": "patch"
     }
    ]
   },
   {
    "q": "Прочитайте файл go.mod и напечатайте отчёт: имя модуля, версию Go, число прямых и косвенных зависимостей. Косвенные помечены комментарием // indirect. Зависимости стоят по одной в строке внутри блока require ( ... ).\n\n\nВходные данные:\nТекст go.mod: строка module, строка go и не больше одного блока require. Могут быть пустые строки. Другого в файле нет.\n\n\nВыходные данные:\nЧетыре строки: «модуль: имя», «go: версия», «прямых: k», «косвенных: k».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\nfunc main() {\n\tsc := bufio.NewScanner(os.Stdin)\n\tmodule, version := \"\", \"\"\n\tdirect, indirect := 0, 0\n\tinside := false\n\tfor sc.Scan() {\n\t\tline := strings.TrimSpace(sc.Text())\n\t\tswitch {\n\t\tcase line == \"\":\n\t\t\tcontinue\n\t\tcase line == \")\":\n\t\t\tinside = false\n\t\tcase inside && strings.HasSuffix(line, \"// indirect\"):\n\t\t\tindirect++\n\t\tcase inside:\n\t\t\tdirect++\n\t\tcase strings.HasPrefix(line, \"module \"):\n\t\t\tmodule = strings.TrimPrefix(line, \"module \")\n\t\tcase strings.HasPrefix(line, \"go \"):\n\t\t\tversion = strings.TrimPrefix(line, \"go \")\n\t\tcase strings.HasPrefix(line, \"require\"):\n\t\t\tinside = true\n\t\t}\n\t}\n\tfmt.Println(\"модуль:\", module)\n\tfmt.Println(\"go:\", version)\n\tfmt.Println(\"прямых:\", direct)\n\tfmt.Println(\"косвенных:\", indirect)\n}",
    "method": "Переменная inside помнит, находимся ли мы внутри блока. Порядок веток важен: строки внутри блока проверяются раньше, чем слова module и go, иначе зависимость могла бы сойти за заголовок.",
    "tests": [
     {
      "input": "module example.com/shop\n\ngo 1.27.0\n\nrequire (\n\tgithub.com/google/uuid v1.6.0\n\tgolang.org/x/text v0.20.0 // indirect\n)",
      "expected": "модуль: example.com/shop\ngo: 1.27.0\nпрямых: 1\nкосвенных: 1"
     },
     {
      "input": "module hello\n\ngo 1.26",
      "expected": "модуль: hello\ngo: 1.26\nпрямых: 0\nкосвенных: 0"
     },
     {
      "input": "module a.b/c\ngo 1.27\nrequire (\nx.y/a v1.0.0\nx.y/b v1.0.0\nx.y/c v1.0.0 // indirect\n)",
      "expected": "модуль: a.b/c\ngo: 1.27\nпрямых: 2\nкосвенных: 1"
     }
    ]
   },
   {
    "q": "Представьте, что тип Account лежит в своём пакете и поле balance скрыто. Напишите конструктор NewAccount(owner string) *Account и методы Deposit(n int) error и Withdraw(n int) error. Сумма не больше нуля даёт ошибку «неверная сумма», снятие сверх остатка — «мало денег». В main обращайтесь к деньгам только через методы.\n\n\nВходные данные:\nВ первой строке имя владельца и число операций n (от 1 до 100). Затем n строк: «+ сумма» или «- сумма», суммы — целые числа от -1000 до 1000.\n\n\nВыходные данные:\nДля каждой неудачной операции строка с ошибкой. В конце строка «Имя: остаток».",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\ntype Account struct {\n\tOwner   string\n\tbalance int\n}\n\nvar errSum = errors.New(\"неверная сумма\")\n\n// напишите NewAccount, Deposit, Withdraw и Balance\n\nfunc main() {\n\tvar name string\n\tvar n int\n\tfmt.Scan(&name, &n)\n\tfmt.Println(name, errSum)\n}",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\ntype Account struct {\n\tOwner   string\n\tbalance int\n}\n\nvar (\n\tErrSum   = errors.New(\"неверная сумма\")\n\tErrFunds = errors.New(\"мало денег\")\n)\n\nfunc NewAccount(owner string) *Account { return &Account{Owner: owner} }\n\nfunc (a *Account) Balance() int { return a.balance }\n\nfunc (a *Account) Deposit(n int) error {\n\tif n <= 0 {\n\t\treturn ErrSum\n\t}\n\ta.balance += n\n\treturn nil\n}\n\nfunc (a *Account) Withdraw(n int) error {\n\tif n <= 0 {\n\t\treturn ErrSum\n\t}\n\tif n > a.balance {\n\t\treturn ErrFunds\n\t}\n\ta.balance -= n\n\treturn nil\n}\n\nfunc main() {\n\tvar name string\n\tvar n int\n\tfmt.Scan(&name, &n)\n\tacc := NewAccount(name)\n\tfor range n {\n\t\tvar op string\n\t\tvar sum int\n\t\tfmt.Scan(&op, &sum)\n\t\tvar err error\n\t\tif op == \"+\" {\n\t\t\terr = acc.Deposit(sum)\n\t\t} else {\n\t\t\terr = acc.Withdraw(sum)\n\t\t}\n\t\tif err != nil {\n\t\t\tfmt.Println(err)\n\t\t}\n\t}\n\tfmt.Printf(\"%s: %d\\n\", acc.Owner, acc.Balance())\n}",
    "method": "Правила живут рядом с данными, и обойти их снаружи нельзя: поле с маленькой буквы другому пакету не видно. Метод Balance открывает остаток только для чтения.",
    "tests": [
     {
      "input": "Анна 3\n+ 100\n- 30\n- 100",
      "expected": "мало денег\nАнна: 70"
     },
     {
      "input": "Иван 2\n+ -5\n- 0",
      "expected": "неверная сумма\nневерная сумма\nИван: 0"
     },
     {
      "input": "Ева 2\n+ 10\n- 10",
      "expected": "Ева: 0"
     }
    ]
   },
   {
    "q": "Выберите версии модулей так, как это делает Go: для каждого модуля берётся наибольшая из запрошенных версий.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Затем n строк: имя модуля и версия вида vA.B.C, числа от 0 до 1000.\n\n\nВыходные данные:\nДля каждого модуля строка «имя версия». Модули идут по алфавиту.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"maps\"\n\t\"slices\"\n\t\"strconv\"\n\t\"strings\"\n)\n\nfunc parse(v string) []int {\n\tvar res []int\n\tfor _, p := range strings.Split(strings.TrimPrefix(v, \"v\"), \".\") {\n\t\tn, _ := strconv.Atoi(p)\n\t\tres = append(res, n)\n\t}\n\treturn res\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tbest := map[string]string{}\n\tfor range n {\n\t\tvar name, v string\n\t\tfmt.Scan(&name, &v)\n\t\told, ok := best[name]\n\t\tif !ok || slices.Compare(parse(v), parse(old)) > 0 {\n\t\t\tbest[name] = v\n\t\t}\n\t}\n\tfor _, name := range slices.Sorted(maps.Keys(best)) {\n\t\tfmt.Println(name, best[name])\n\t}\n}",
    "method": "slices.Compare сравнивает срезы по элементам слева направо и возвращает число больше нуля, если первый больше. Это ровно правило сравнения версий. Ключи словаря сортируем, чтобы порядок вывода был постоянным.",
    "tests": [
     {
      "input": "4\nlog v1.2.0\nuuid v1.6.0\nlog v1.10.0\nlog v1.9.5",
      "expected": "log v1.10.0\nuuid v1.6.0"
     },
     {
      "input": "1\na v0.0.1",
      "expected": "a v0.0.1"
     },
     {
      "input": "4\nb v2.0.0\na v1.1.1\nb v1.9.9\na v1.1.0",
      "expected": "a v1.1.1\nb v2.0.0"
     }
    ]
   },
   {
    "q": "Найдите порядок подготовки пакетов. Каждый пакет готов только после всех, которые он импортирует. Обходите пакеты в порядке ввода, а импорты — в порядке записи. Если есть круговой импорт, сообщите об этом.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). Затем n строк вида «a: b c» — пакет, двоеточие и его импорты через пробел (их может не быть). Все импортированные пакеты есть в списке.\n\n\nВыходные данные:\nИмена пакетов через пробел в порядке готовности или слова «круговой импорт».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strconv\"\n\t\"strings\"\n)\n\nvar (\n\tdeps  = map[string][]string{}\n\tstate = map[string]int{} // 0 — новый, 1 — в работе, 2 — готов\n\torder []string\n)\n\nfunc visit(p string) bool {\n\tif state[p] == 1 {\n\t\treturn false\n\t}\n\tif state[p] == 2 {\n\t\treturn true\n\t}\n\tstate[p] = 1\n\tfor _, d := range deps[p] {\n\t\tif !visit(d) {\n\t\t\treturn false\n\t\t}\n\t}\n\tstate[p] = 2\n\torder = append(order, p)\n\treturn true\n}\n\nfunc main() {\n\tsc := bufio.NewScanner(os.Stdin)\n\tsc.Scan()\n\tn, _ := strconv.Atoi(strings.TrimSpace(sc.Text()))\n\tvar names []string\n\tfor range n {\n\t\tsc.Scan()\n\t\tname, rest, _ := strings.Cut(sc.Text(), \":\")\n\t\tnames = append(names, name)\n\t\tdeps[name] = strings.Fields(rest)\n\t}\n\tfor _, name := range names {\n\t\tif !visit(name) {\n\t\t\tfmt.Println(\"круговой импорт\")\n\t\t\treturn\n\t\t}\n\t}\n\tfmt.Println(strings.Join(order, \" \"))\n}",
    "method": "Рекурсивная функция сначала готовит все импорты, потом добавляет сам пакет. Состояние «в работе» ловит круг: если мы снова пришли в незаконченный пакет, он прямо или через других импортирует сам себя.",
    "tests": [
     {
      "input": "3\nmain: order log\norder: log\nlog:",
      "expected": "log order main"
     },
     {
      "input": "2\na: b\nb: a",
      "expected": "круговой импорт"
     },
     {
      "input": "4\nx:\ny: x\nz: w y\nw: x",
      "expected": "x y w z"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что такое пакет в Go?",
    "o": [
     "Один файл с расширением .go",
     "Файлы одной папки с общей строкой package",
     "Архив с готовой программой",
     "Список зависимостей проекта"
    ],
    "a": 1,
    "e": "Все файлы папки относятся к одному пакету и видят имена друг друга."
   },
   {
    "q": "Как сделать функцию видимой для других пакетов?",
    "o": [
     "Написать перед ней public",
     "Начать имя с большой буквы",
     "Добавить её в go.mod",
     "Вызвать её в init"
    ],
    "a": 1,
    "e": "Видимость определяет первая буква имени."
   },
   {
    "q": "Что записано в файле go.mod?",
    "o": [
     "Контрольные суммы скачанных файлов",
     "Имя модуля, версия Go и зависимости",
     "Список всех функций проекта",
     "Настройки редактора"
    ],
    "a": 1,
    "e": "Контрольные суммы лежат отдельно, в файле go.sum."
   },
   {
    "q": "Что делает go mod tidy?",
    "o": [
     "Добавляет недостающие зависимости и убирает лишние",
     "Форматирует код",
     "Обновляет сам Go",
     "Удаляет файл go.sum"
    ],
    "a": 0,
    "e": "После неё go.mod точно соответствует импортам в коде."
   },
   {
    "q": "Какая версия новее?",
    "o": [
     "v1.9.9",
     "v1.2.30",
     "v0.99.0",
     "v1.10.0"
    ],
    "a": 3,
    "e": "Сравниваются числа: 10 больше 9, дальше уже неважно."
   },
   {
    "q": "Вы просите модуль v1.2.0, зависимость — v1.4.0, а вышла уже v1.9.0. Что возьмёт Go?",
    "o": [
     "v1.4.0",
     "v1.2.0",
     "v1.9.0",
     "Ничего, будет ошибка"
    ],
    "a": 0,
    "e": "Берётся наибольшая из запрошенных версий."
   },
   {
    "q": "Кто может импортировать example.com/shop/internal/auth?",
    "o": [
     "Любой модуль",
     "Только main.go",
     "Пакеты внутри example.com/shop",
     "Никто"
    ],
    "a": 2,
    "e": "internal открыт для всех, кто лежит в папке, где он находится."
   },
   {
    "q": "Когда запускается функция init?",
    "o": [
     "Когда её вызовут из main",
     "Сама, перед main",
     "После завершения main",
     "При первом обращении к пакету"
    ],
    "a": 1,
    "e": "Сначала готовятся переменные пакета, затем init, затем main."
   },
   {
    "q": "Какой путь импорта у второй MAJOR-версии модуля example.com/lib?",
    "o": [
     "example.com/lib@2",
     "example.com/lib-v2",
     "example.com/lib/v2",
     "example.com/lib2"
    ],
    "a": 2,
    "e": "Номер начиная со второго входит в путь, и Go считает это другим модулем."
   },
   {
    "q": "Что обычно лежит в папке cmd?",
    "o": [
     "Запускаемые программы, по одной в папке",
     "Скачанные зависимости",
     "Общие вспомогательные функции",
     "Тестовые данные"
    ],
    "a": 0,
    "e": "Каждая вложенная папка содержит свой main.go."
   }
  ]
 },
 {
  "id": "go-3-6",
  "body": "## Одинаковый код для разных типов\nНапишем функцию, которая находит большее из двух целых чисел. Потом понадобится то же самое для дробных, потом для строк. Получатся три функции с одинаковым телом, которые отличаются только типом.\n\nМожно взять `any`, но тогда компилятор перестанет проверять типы, и внутри придётся угадывать, что пришло.\n\n**Обобщения** (generics) решают задачу правильно. Функция получает **параметр типа** — место, куда потом подставят настоящий тип. Это как форма для печенья: форма одна, а тесто разное.\n\n## Параметры типа\nПараметр типа пишут в квадратных скобках после имени функции:\n```go\nfunc First[T any](items []T) T {\n\treturn items[0]\n}\n\nfunc main() {\n\tfmt.Println(First[int]([]int{5, 6, 7}))       // 5\n\tfmt.Println(First[string]([]string{\"a\", \"b\"})) // a\n}\n```\nЧитается так: «для любого типа `T` функция принимает срез `T` и возвращает `T`». Если передали срез чисел, вернётся число: связь между входом и выходом видна компилятору.\n\n### Вывод типа\nОбычно тип указывать не нужно, Go поймёт его по аргументам:\n```go\nfunc Repeat[T any](x T, n int) []T {\n\tvar res []T\n\tfor range n {\n\t\tres = append(res, x)\n\t}\n\treturn res\n}\n\nfunc main() {\n\tfmt.Println(Repeat(\"го\", 3)) // [го го го]\n\tfmt.Println(Repeat(7, 2))    // [7 7]\n}\n```\nЕсли по аргументам тип не виден, его пишут явно. Например, у функции вообще нет аргументов:\n```go\nfunc Zero[T any]() T {\n\tvar x T // нулевое значение любого типа\n\treturn x\n}\n\nfunc main() {\n\tfmt.Println(Zero[int](), Zero[bool]()) // 0 false\n}\n```\nЗапись `var x T` пригодится часто: так получают нулевое значение, когда тип неизвестен.\n\nПараметров бывает несколько: `func Swap[A, B any](a A, b B) (B, A)`. По обычаю их называют одной большой буквой: `T` — тип, `K` и `V` — ключ и значение, `E` — элемент.\n\n## Ограничения\nСлово `any` после `T` — это **ограничение**: какие типы разрешено подставлять. `any` разрешает все, но тогда с `T` почти ничего нельзя делать. Сложение, например, умеют не все типы:\n```go\nfunc Sum[T any](a []T) T {\n\tvar total T\n\tfor _, x := range a {\n\t\ttotal += x // ошибка компиляции: operator + not defined\n\t}\n\treturn total\n}\n\nfunc main() {\n\tfmt.Println(Sum([]int{1, 2}))\n}\n```\nНужно сказать, что подходят только числа. Ограничение — это интерфейс, в котором через `|` перечислены типы:\n```go\ntype Number interface {\n\t~int | ~int64 | ~float64\n}\n\nfunc Sum[T Number](a []T) T {\n\tvar total T\n\tfor _, x := range a {\n\t\ttotal += x\n\t}\n\treturn total\n}\n\ntype Meters int\n\nfunc main() {\n\tfmt.Println(Sum([]int{1, 2, 3}))         // 6\n\tfmt.Println(Sum([]float64{1.5, 2.5}))    // 4\n\tfmt.Println(Sum([]Meters{100, 50}))      // 150\n}\n```\nЗнак `~` означает «и все свои типы, построенные на этом». Без него тип `Meters` не подошёл бы, хотя внутри это тот же `int`.\n\nТакой интерфейс со списком типов годится только для ограничений. Объявить обычную переменную типа `Number` нельзя.\n\nОграничением может быть и обычный интерфейс с методами: `[T fmt.Stringer]` разрешит вызывать `x.String()`.\n\n## comparable и cmp.Ordered\nДва ограничения нужны так часто, что уже готовы.\n\n`comparable` встроено в язык. Ему подходят типы, которые можно сравнивать знаками `==` и `!=`: числа, строки, указатели, структуры из таких полей. Срезы и словари не подходят. Ключ словаря тоже обязан быть `comparable`:\n```go\nfunc Index[T comparable](a []T, x T) int {\n\tfor i, v := range a {\n\t\tif v == x {\n\t\t\treturn i\n\t\t}\n\t}\n\treturn -1\n}\n\nfunc main() {\n\tfmt.Println(Index([]string{\"чай\", \"сок\"}, \"сок\")) // 1\n\tfmt.Println(Index([]int{4, 5}, 9))                // -1\n}\n```\n`cmp.Ordered` лежит в пакете `cmp`. Ему подходят типы, которые можно сравнивать на больше и меньше: целые, дробные и строки.\n```go\nfunc Largest[T cmp.Ordered](a []T) T {\n\tbest := a[0]\n\tfor _, x := range a[1:] {\n\t\tif x > best {\n\t\t\tbest = x\n\t\t}\n\t}\n\treturn best\n}\n\nfunc main() {\n\tfmt.Println(Largest([]int{3, 9, 4}))        // 9\n\tfmt.Println(Largest([]string{\"ад\", \"яма\"})) // яма\n}\n```\n\n> Берите самое слабое ограничение, которого хватает. Если только перекладываете значения — any, сравниваете на равенство — comparable, на порядок — cmp.Ordered.\n\n## Обобщённые структуры\nПараметр типа может быть и у структуры. Напишем **стек** — стопку тарелок: кладём сверху и берём сверху.\n```go\ntype Stack[T any] struct {\n\titems []T\n}\n\nfunc (s *Stack[T]) Push(x T) { s.items = append(s.items, x) }\n\nfunc (s *Stack[T]) Pop() (T, bool) {\n\tif len(s.items) == 0 {\n\t\tvar zero T\n\t\treturn zero, false\n\t}\n\tlast := len(s.items) - 1\n\tx := s.items[last]\n\ts.items = s.items[:last]\n\treturn x, true\n}\n\nfunc main() {\n\tvar s Stack[string]\n\ts.Push(\"первая\")\n\ts.Push(\"вторая\")\n\tfmt.Println(s.Pop()) // вторая true\n\tfmt.Println(s.Pop()) // первая true\n\t_, ok := s.Pop()\n\tfmt.Println(ok) // false\n}\n```\nПри создании пишут настоящий тип: `Stack[string]`. В стек строк число положить нельзя, это проверит компилятор. У методов в получателе стоит `Stack[T]`, но ограничение уже не повторяют.\n\nТип с двумя параметрами и конструктор:\n```go\ntype Pair[K comparable, V any] struct {\n\tKey   K\n\tValue V\n}\n\nfunc NewPair[K comparable, V any](k K, v V) Pair[K, V] {\n\treturn Pair[K, V]{k, v}\n}\n\nfunc main() {\n\tp := NewPair(\"возраст\", 20)\n\tfmt.Printf(\"%T\\n\", p.Value) // int\n\tfmt.Println(p)              // {возраст 20}\n}\n```\nКонструктор полезен ещё и тем, что выводит типы сам.\n\n### Методы со своим параметром\nНачиная с Go 1.27 у метода могут быть и собственные параметры типа:\n```go\ntype Box[T any] struct{ V T }\n\nfunc (b Box[T]) Convert[U any](f func(T) U) Box[U] {\n\treturn Box[U]{f(b.V)}\n}\n\nfunc main() {\n\tb := Box[int]{42}\n\ts := b.Convert(func(n int) string { return fmt.Sprintf(\"<%d>\", n) })\n\tfmt.Println(s.V) // <42>\n}\n```\nВ более старых версиях такой код не соберётся, там пишут обычную функцию. В интерфейсах объявлять методы с параметрами типа по-прежнему нельзя.\n\n## Map, Filter, Reduce\nТри знаменитые функции обрабатывают срез, а правило обработки получают как аргумент. Названия пришли из других языков.\n\n`Map` превращает каждый элемент в новый, возможно другого типа. `Filter` оставляет подходящие. `Reduce` сворачивает весь срез в одно значение:\n```go\nfunc Map[T, U any](a []T, f func(T) U) []U {\n\tres := make([]U, 0, len(a))\n\tfor _, x := range a {\n\t\tres = append(res, f(x))\n\t}\n\treturn res\n}\n\nfunc Filter[T any](a []T, keep func(T) bool) []T {\n\tvar res []T\n\tfor _, x := range a {\n\t\tif keep(x) {\n\t\t\tres = append(res, x)\n\t\t}\n\t}\n\treturn res\n}\n\nfunc Reduce[T, A any](a []T, start A, f func(A, T) A) A {\n\tacc := start\n\tfor _, x := range a {\n\t\tacc = f(acc, x)\n\t}\n\treturn acc\n}\n\nfunc main() {\n\twords := []string{\"кот\", \"собака\", \"ёж\"}\n\tlens := Map(words, func(s string) int { return len([]rune(s)) })\n\tfmt.Println(lens) // [3 6 2]\n\n\tlong := Filter(lens, func(n int) bool { return n > 2 })\n\tfmt.Println(long) // [3 6]\n\n\tsum := Reduce(long, 0, func(acc, n int) int { return acc + n })\n\tfmt.Println(sum) // 9\n}\n```\nВ `Reduce` переменная `acc` — накопитель. Он начинается со `start` и на каждом шаге обновляется.\n\nВ стандартной библиотеке этих функций нет, и не случайно: в Go обычный цикл `for` часто короче и понятнее. Зато много готового есть в обобщённых пакетах `slices` и `maps`, которыми вы уже пользовались: `slices.Contains`, `slices.Max`, `maps.Keys`.\n\n## Когда обобщения не нужны\nОбобщения легко использовать там, где они только мешают. Ориентиры такие.\n\nПодходят, если:\n- тело функции совпадает для разных типов буква в букву;\n- вы пишете структуру данных: стек, множество, кеш, дерево;\n- функция работает со срезами и словарями любых элементов.\n\nНе подходят, если:\n- тип пока всего один. Начните с обычной функции, обобщить можно позже;\n- для каждого типа нужно **разное** поведение — это работа интерфейса;\n- вам нужен только вызов метода. Вместо `func Show[T fmt.Stringer](x T)` пишите `func Show(x fmt.Stringer)`.\n\n> Сначала напишите код для конкретного типа. Появилась вторая такая же функция — присмотритесь, третья — обобщайте.\n\n## Типичные ошибки\n- Забыли тип при создании: `var s Stack` вместо `var s Stack[int]`.\n- Ограничение `any`, а внутри используют `==` или `<`.\n- Забыли `~`, и свои типы не подходят.\n- Пишут `return nil` или `return 0` для `T`. Правильно вернуть `var zero T`.\n\n## Итоги\n- Параметр типа в квадратных скобках делает функцию или структуру пригодной для разных типов.\n- Ограничение говорит, что можно делать с `T`: `any`, `comparable`, `cmp.Ordered` или свой список.\n- `~int` включает и типы, построенные на `int`.\n- Тип обычно выводится из аргументов.\n- `Map`, `Filter`, `Reduce` — примеры обобщённых функций с функцией-аргументом.\n- Разное поведение — интерфейс, одинаковый код для разных типов — обобщение.",
  "tasks": [
   {
    "q": "Напишите обобщённую функцию Last[T any](a []T) T, которая возвращает последний элемент среза. Вызовите её для среза чисел и для среза слов.\n\n\nВходные данные:\nВ первой строке число n (от 1 до 100), во второй n целых чисел, в третьей n слов через пробел.\n\n\nВыходные данные:\nДве строки: последнее число и последнее слово.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\n// напишите функцию Last\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tnums := make([]int, n)\n\twords := make([]string, n)\n\tfor i := range nums {\n\t\tfmt.Scan(&nums[i])\n\t}\n\tfor i := range words {\n\t\tfmt.Scan(&words[i])\n\t}\n\t// выведите Last(nums) и Last(words)\n}",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc Last[T any](a []T) T {\n\treturn a[len(a)-1]\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tnums := make([]int, n)\n\twords := make([]string, n)\n\tfor i := range nums {\n\t\tfmt.Scan(&nums[i])\n\t}\n\tfor i := range words {\n\t\tfmt.Scan(&words[i])\n\t}\n\tfmt.Println(Last(nums))\n\tfmt.Println(Last(words))\n}",
    "method": "Функция не выполняет с элементами никаких действий, поэтому хватает ограничения any. Тип T Go определяет сам по переданному срезу.",
    "tests": [
     {
      "input": "3\n1 2 3\nраз два три",
      "expected": "3\nтри"
     },
     {
      "input": "1\n-7\ngo",
      "expected": "-7\ngo"
     },
     {
      "input": "2\n0 10\nb a",
      "expected": "10\na"
     }
    ]
   },
   {
    "q": "Напишите функцию MinMax[T cmp.Ordered](a []T) (T, T), которая находит наименьший и наибольший элемент. Первое слово ввода говорит, как понимать остальные: как числа или как строки.\n\n\nВходные данные:\nВ первой строке слово int или string и число n (от 1 до 100). Во второй n значений через пробел.\n\n\nВыходные данные:\nНаименьшее и наибольшее значение через пробел.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"cmp\"\n\t\"fmt\"\n)\n\nfunc MinMax[T cmp.Ordered](a []T) (T, T) {\n\tlo, hi := a[0], a[0]\n\tfor _, x := range a[1:] {\n\t\tlo = min(lo, x)\n\t\thi = max(hi, x)\n\t}\n\treturn lo, hi\n}\n\nfunc read[T any](n int) []T {\n\ta := make([]T, n)\n\tfor i := range a {\n\t\tfmt.Scan(&a[i])\n\t}\n\treturn a\n}\n\nfunc main() {\n\tvar kind string\n\tvar n int\n\tfmt.Scan(&kind, &n)\n\tif kind == \"int\" {\n\t\tfmt.Println(MinMax(read[int](n)))\n\t} else {\n\t\tfmt.Println(MinMax(read[string](n)))\n\t}\n}",
    "method": "cmp.Ordered разрешает сравнивать на больше и меньше, а также вызывать min и max. У функции read по аргументу n нельзя узнать тип, поэтому пишем его явно: read[int](n).",
    "tests": [
     {
      "input": "int 3\n10 9 100",
      "expected": "9 100"
     },
     {
      "input": "string 3\n10 9 100",
      "expected": "10 9"
     },
     {
      "input": "int 1\n5",
      "expected": "5 5"
     }
    ]
   },
   {
    "q": "Напишите функцию Unique[T comparable](a []T) []T, которая убирает повторы и сохраняет порядок первых появлений. Примените её к словам.\n\n\nВходные данные:\nОдна строка — от 1 до 100 слов через пробел.\n\n\nВыходные данные:\nСлова без повторов через пробел, затем в новой строке их количество.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\nfunc Unique[T comparable](a []T) []T {\n\tseen := map[T]bool{}\n\tvar res []T\n\tfor _, x := range a {\n\t\tif !seen[x] {\n\t\t\tseen[x] = true\n\t\t\tres = append(res, x)\n\t\t}\n\t}\n\treturn res\n}\n\nfunc main() {\n\tsc := bufio.NewScanner(os.Stdin)\n\tsc.Scan()\n\tu := Unique(strings.Fields(sc.Text()))\n\tfmt.Println(strings.Join(u, \" \"))\n\tfmt.Println(len(u))\n}",
    "method": "Словарь помнит, что уже встречалось. Ключ словаря обязан быть comparable, поэтому именно это ограничение и нужно. Результат имеет тип []string, и его сразу можно передать в strings.Join.",
    "tests": [
     {
      "input": "чай сок чай кофе сок",
      "expected": "чай сок кофе\n3"
     },
     {
      "input": "a",
      "expected": "a\n1"
     },
     {
      "input": "b b b A b",
      "expected": "b A\n2"
     }
    ]
   },
   {
    "q": "Напишите ограничение Number, которому подходят int, float64 и типы на их основе, и функцию Average[T Number](a []T) float64. Примените её к срезу типа []Celsius, где type Celsius float64, и к срезу []int.\n\n\nВходные данные:\nВ первой строке число n (от 1 до 100), во второй n дробных чисел — температуры, в третьей n целых чисел — шаги.\n\n\nВыходные данные:\nДве строки: средняя температура и среднее число шагов, каждое с одним знаком после точки.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Celsius float64\n\n// объявите Number и Average\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\ttemps := make([]Celsius, n)\n\tsteps := make([]int, n)\n\tfor i := range temps {\n\t\tfmt.Scan(&temps[i])\n\t}\n\tfor i := range steps {\n\t\tfmt.Scan(&steps[i])\n\t}\n}",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Celsius float64\n\ntype Number interface {\n\t~int | ~float64\n}\n\nfunc Average[T Number](a []T) float64 {\n\tvar sum T\n\tfor _, x := range a {\n\t\tsum += x\n\t}\n\treturn float64(sum) / float64(len(a))\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\ttemps := make([]Celsius, n)\n\tsteps := make([]int, n)\n\tfor i := range temps {\n\t\tfmt.Scan(&temps[i])\n\t}\n\tfor i := range steps {\n\t\tfmt.Scan(&steps[i])\n\t}\n\tfmt.Printf(\"%.1f\\n\", Average(temps))\n\tfmt.Printf(\"%.1f\\n\", Average(steps))\n}",
    "method": "Без знака ~ тип Celsius не подошёл бы. Преобразование float64(sum) разрешено, потому что его умеют все типы из списка. Делим уже дробные числа, чтобы не потерять остаток.",
    "tests": [
     {
      "input": "2\n36.5 37.5\n5 10",
      "expected": "37.0\n7.5"
     },
     {
      "input": "1\n-3\n0",
      "expected": "-3.0\n0.0"
     },
     {
      "input": "4\n1 2 3 4\n1 1 1 3",
      "expected": "2.5\n1.5"
     }
    ]
   },
   {
    "q": "Создайте обобщённый стек Stack[T any] с методами Push и Pop. С его помощью сделайте отмену действий в текстовом редакторе: команда add добавляет слово, undo убирает последнее добавленное.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Затем n строк: «add слово» или «undo». Если отменять нечего, команда ничего не делает.\n\n\nВыходные данные:\nОставшиеся слова в порядке добавления через пробел или слово «пусто».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\ntype Stack[T any] struct{ items []T }\n\nfunc (s *Stack[T]) Push(x T) { s.items = append(s.items, x) }\n\nfunc (s *Stack[T]) Pop() (T, bool) {\n\tvar x T\n\tif len(s.items) == 0 {\n\t\treturn x, false\n\t}\n\tlast := len(s.items) - 1\n\tx = s.items[last]\n\ts.items = s.items[:last]\n\treturn x, true\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tvar s Stack[string]\n\tfor range n {\n\t\tvar cmd string\n\t\tfmt.Scan(&cmd)\n\t\tif cmd == \"add\" {\n\t\t\tvar w string\n\t\t\tfmt.Scan(&w)\n\t\t\ts.Push(w)\n\t\t} else {\n\t\t\ts.Pop()\n\t\t}\n\t}\n\tif len(s.items) == 0 {\n\t\tfmt.Println(\"пусто\")\n\t\treturn\n\t}\n\tfmt.Println(strings.Join(s.items, \" \"))\n}",
    "method": "Отмена всегда касается последнего действия, это и есть стек. Для пустого стека Pop возвращает нулевое значение типа и false, поэтому лишняя отмена безопасна.",
    "tests": [
     {
      "input": "4\nadd я\nadd учу\nundo\nadd люблю",
      "expected": "я люблю"
     },
     {
      "input": "2\nadd x\nundo",
      "expected": "пусто"
     },
     {
      "input": "3\nundo\nadd a\nadd b",
      "expected": "a b"
     }
    ]
   },
   {
    "q": "Напишите функции Filter и Map. Из списка чисел оставьте чётные, затем превратите каждое в строку вида «<квадрат>».\n\n\nВходные данные:\nВ первой строке число n (от 1 до 100), во второй n целых чисел (от -1000 до 1000).\n\n\nВыходные данные:\nОдна строка: результаты через пробел. Если чётных нет, выведите слово «нет».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\nfunc Filter[T any](a []T, keep func(T) bool) []T {\n\tvar res []T\n\tfor _, x := range a {\n\t\tif keep(x) {\n\t\t\tres = append(res, x)\n\t\t}\n\t}\n\treturn res\n}\n\nfunc Map[T, U any](a []T, f func(T) U) []U {\n\tres := make([]U, 0, len(a))\n\tfor _, x := range a {\n\t\tres = append(res, f(x))\n\t}\n\treturn res\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tnums := make([]int, n)\n\tfor i := range nums {\n\t\tfmt.Scan(&nums[i])\n\t}\n\teven := Filter(nums, func(x int) bool { return x%2 == 0 })\n\tif len(even) == 0 {\n\t\tfmt.Println(\"нет\")\n\t\treturn\n\t}\n\ttext := Map(even, func(x int) string { return fmt.Sprintf(\"<%d>\", x*x) })\n\tfmt.Println(strings.Join(text, \" \"))\n}",
    "method": "Map имеет два параметра типа: вход T равен int, выход U равен string. Оба Go выводит сам из среза и переданной функции.",
    "tests": [
     {
      "input": "5\n1 2 3 4 -6",
      "expected": "<4> <16> <36>"
     },
     {
      "input": "2\n1 3",
      "expected": "нет"
     },
     {
      "input": "1\n0",
      "expected": "<0>"
     }
    ]
   },
   {
    "q": "Напишите функцию Reduce и с её помощью, без других циклов по числам, найдите сумму, наибольшее число и строку из всех чисел, соединённых знаком «>».\n\n\nВходные данные:\nВ первой строке число n (от 1 до 100), во второй n целых чисел.\n\n\nВыходные данные:\nТри строки: сумма, наибольшее число, числа через знак > без пробелов.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\nfunc Reduce[T, A any](a []T, start A, f func(A, T) A) A {\n\t// напишите тело\n\treturn start\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tnums := make([]int, n)\n\tfor i := range nums {\n\t\tfmt.Scan(&nums[i])\n\t}\n\tfmt.Println(Reduce(nums, 0, func(acc, x int) int { return acc + x }))\n}",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc Reduce[T, A any](a []T, start A, f func(A, T) A) A {\n\tacc := start\n\tfor _, x := range a {\n\t\tacc = f(acc, x)\n\t}\n\treturn acc\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tnums := make([]int, n)\n\tfor i := range nums {\n\t\tfmt.Scan(&nums[i])\n\t}\n\tfmt.Println(Reduce(nums, 0, func(acc, x int) int { return acc + x }))\n\tfmt.Println(Reduce(nums, nums[0], func(acc, x int) int { return max(acc, x) }))\n\tfirst := fmt.Sprint(nums[0])\n\tfmt.Println(Reduce(nums[1:], first, func(acc string, x int) string {\n\t\treturn fmt.Sprintf(\"%s>%d\", acc, x)\n\t}))\n}",
    "method": "Меняются только начальное значение и правило. Для наибольшего начинаем с первого элемента, а не с нуля: все числа могут быть отрицательными. Строку тоже начинаем с первого числа, чтобы не было лишнего знака.",
    "tests": [
     {
      "input": "3\n1 2 3",
      "expected": "6\n3\n1>2>3"
     },
     {
      "input": "1\n-5",
      "expected": "-5\n-5\n-5"
     },
     {
      "input": "4\n-1 -2 -3 -4",
      "expected": "-10\n-1\n-1>-2>-3>-4"
     }
    ]
   },
   {
    "q": "Напишите функцию GroupBy[T any, K comparable](a []T, key func(T) K) map[K][]T, которая раскладывает элементы по группам. Сгруппируйте слова по количеству букв.\n\n\nВходные данные:\nОдна строка — от 1 до 100 слов через пробел.\n\n\nВыходные данные:\nДля каждой длины строка «длина: слова». Длины идут по возрастанию, слова — в порядке ввода через пробел.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"maps\"\n\t\"os\"\n\t\"slices\"\n\t\"strings\"\n)\n\nfunc GroupBy[T any, K comparable](a []T, key func(T) K) map[K][]T {\n\tres := map[K][]T{}\n\tfor _, x := range a {\n\t\tk := key(x)\n\t\tres[k] = append(res[k], x)\n\t}\n\treturn res\n}\n\nfunc main() {\n\tsc := bufio.NewScanner(os.Stdin)\n\tsc.Scan()\n\tgroups := GroupBy(strings.Fields(sc.Text()), func(s string) int { return len([]rune(s)) })\n\tfor _, k := range slices.Sorted(maps.Keys(groups)) {\n\t\tfmt.Printf(\"%d: %s\\n\", k, strings.Join(groups[k], \" \"))\n\t}\n}",
    "method": "Ключ группы вычисляет переданная функция, поэтому GroupBy пригодится и для сотрудников по отделам, и для чисел по остатку. append к отсутствующей группе работает: нулевое значение среза — nil.",
    "tests": [
     {
      "input": "кот я дом он мы лес",
      "expected": "1: я\n2: он мы\n3: кот дом лес"
     },
     {
      "input": "go",
      "expected": "2: go"
     },
     {
      "input": "aaa b cc b",
      "expected": "1: b b\n2: cc\n3: aaa"
     }
    ]
   },
   {
    "q": "Создайте множество Set[T comparable] с методами Add, Has и Len, а также функцию Common[T comparable](a, b *Set[T]) *Set[T] — общие элементы. Два человека перечислили любимые фильмы. Найдите общие.\n\n\nВходные данные:\nДве строки: в каждой от 1 до 100 слов через пробел, слова в строке могут повторяться.\n\n\nВыходные данные:\nПервая строка — число общих фильмов. Вторая — они же по алфавиту через пробел (строки нет, если общих нет).",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"maps\"\n\t\"os\"\n\t\"slices\"\n\t\"strings\"\n)\n\ntype Set[T comparable] struct{ m map[T]bool }\n\nfunc NewSet[T comparable](items ...T) *Set[T] {\n\ts := &Set[T]{m: map[T]bool{}}\n\tfor _, x := range items {\n\t\ts.Add(x)\n\t}\n\treturn s\n}\n\nfunc (s *Set[T]) Add(x T)      { s.m[x] = true }\nfunc (s *Set[T]) Has(x T) bool { return s.m[x] }\nfunc (s *Set[T]) Len() int     { return len(s.m) }\n\nfunc Common[T comparable](a, b *Set[T]) *Set[T] {\n\tres := NewSet[T]()\n\tfor x := range a.m {\n\t\tif b.Has(x) {\n\t\t\tres.Add(x)\n\t\t}\n\t}\n\treturn res\n}\n\nfunc main() {\n\tsc := bufio.NewScanner(os.Stdin)\n\tsc.Scan()\n\ta := NewSet(strings.Fields(sc.Text())...)\n\tsc.Scan()\n\tb := NewSet(strings.Fields(sc.Text())...)\n\tc := Common(a, b)\n\tfmt.Println(c.Len())\n\tif c.Len() > 0 {\n\t\tfmt.Println(strings.Join(slices.Sorted(maps.Keys(c.m)), \" \"))\n\t}\n}",
    "method": "Конструктор нужен, чтобы создать словарь: запись в nil map вызвала бы панику. У NewSet[T]() без аргументов тип указан явно, а при передаче слов Go выводит его сам.",
    "tests": [
     {
      "input": "Матрица Дюна Терминал Дюна\nДюна Брат Матрица",
      "expected": "2\nДюна Матрица"
     },
     {
      "input": "a b\nc d",
      "expected": "0"
     },
     {
      "input": "x\nx x",
      "expected": "1\nx"
     }
    ]
   },
   {
    "q": "Напишите двоичное дерево поиска Tree[T cmp.Ordered]: меньшие значения лежат слева, большие справа, повторы не добавляются. Методы: Insert(x T) и Walk(f func(T)) — обход по возрастанию. Используйте дерево и для чисел, и для слов.\n\n\nВходные данные:\nВ первой строке слово int или string и число n (от 1 до 200). Во второй n значений через пробел.\n\n\nВыходные данные:\nЗначения без повторов по возрастанию через пробел.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"cmp\"\n\t\"fmt\"\n)\n\ntype Node[T cmp.Ordered] struct {\n\tValue       T\n\tLeft, Right *Node[T]\n}\n\ntype Tree[T cmp.Ordered] struct {\n\troot *Node[T]\n}\n\n// напишите Insert и Walk\n\nfunc main() {\n\tvar kind string\n\tvar n int\n\tfmt.Scan(&kind, &n)\n}",
    "solution": "package main\n\nimport (\n\t\"cmp\"\n\t\"fmt\"\n\t\"strings\"\n)\n\ntype Node[T cmp.Ordered] struct {\n\tValue       T\n\tLeft, Right *Node[T]\n}\n\ntype Tree[T cmp.Ordered] struct {\n\troot *Node[T]\n}\n\nfunc insert[T cmp.Ordered](n *Node[T], x T) *Node[T] {\n\tif n == nil {\n\t\treturn &Node[T]{Value: x}\n\t}\n\tif x < n.Value {\n\t\tn.Left = insert(n.Left, x)\n\t} else if x > n.Value {\n\t\tn.Right = insert(n.Right, x)\n\t}\n\treturn n\n}\n\nfunc walk[T cmp.Ordered](n *Node[T], f func(T)) {\n\tif n == nil {\n\t\treturn\n\t}\n\twalk(n.Left, f)\n\tf(n.Value)\n\twalk(n.Right, f)\n}\n\nfunc (t *Tree[T]) Insert(x T)     { t.root = insert(t.root, x) }\nfunc (t *Tree[T]) Walk(f func(T)) { walk(t.root, f) }\n\nfunc solve[T cmp.Ordered](n int) {\n\tvar t Tree[T]\n\tfor range n {\n\t\tvar x T\n\t\tfmt.Scan(&x)\n\t\tt.Insert(x)\n\t}\n\tvar out []string\n\tt.Walk(func(x T) { out = append(out, fmt.Sprint(x)) })\n\tfmt.Println(strings.Join(out, \" \"))\n}\n\nfunc main() {\n\tvar kind string\n\tvar n int\n\tfmt.Scan(&kind, &n)\n\tif kind == \"int\" {\n\t\tsolve[int](n)\n\t} else {\n\t\tsolve[string](n)\n\t}\n}",
    "method": "Рекурсивная insert спускается влево или вправо, пока не найдёт пустое место. Обход «левая часть, сам узел, правая часть» даёт возрастающий порядок. Вся работа написана один раз, тип выбирается при вызове solve.",
    "tests": [
     {
      "input": "int 6\n5 3 10 3 1 7",
      "expected": "1 3 5 7 10"
     },
     {
      "input": "string 4\n10 9 2 10",
      "expected": "10 2 9"
     },
     {
      "input": "int 1\n0",
      "expected": "0"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что означает запись func First[T any](a []T) T?",
    "o": [
     "Функция принимает срез any и возвращает any",
     "Функция работает для любого типа T и возвращает значение этого же типа",
     "Функция принимает массив из T элементов",
     "T — это имя аргумента"
    ],
    "a": 1,
    "e": "T — параметр типа, вместо него подставится настоящий тип."
   },
   {
    "q": "Какое ограничение нужно, чтобы сравнивать значения через ==?",
    "o": [
     "any",
     "cmp.Equal",
     "comparable",
     "fmt.Stringer"
    ],
    "a": 2,
    "e": "comparable разрешает == и !=, ему же должны соответствовать ключи словаря."
   },
   {
    "q": "Что разрешает cmp.Ordered?",
    "o": [
     "Вызывать любые методы",
     "Хранить значения по порядку",
     "Подставлять срезы",
     "Сравнивать значения знаками < и >"
    ],
    "a": 3,
    "e": "Ему подходят целые и дробные числа и строки."
   },
   {
    "q": "Зачем нужен знак ~ в записи ~int?",
    "o": [
     "Он разрешает отрицательные числа",
     "Он включает типы, построенные на int",
     "Он делает тип необязательным",
     "Он округляет дробные числа"
    ],
    "a": 1,
    "e": "Без него type Meters int не подошёл бы под ограничение."
   },
   {
    "q": "Как вернуть «пустое» значение типа T?",
    "o": [
     "return nil",
     "return 0",
     "var zero T, затем return zero",
     "return T"
    ],
    "a": 2,
    "e": "Тип заранее неизвестен, а var даёт нулевое значение любого типа."
   },
   {
    "q": "Как создать стек строк из type Stack[T any] struct?",
    "o": [
     "var s Stack",
     "var s Stack(string)",
     "var s Stack[string]",
     "var s []Stack"
    ],
    "a": 2,
    "e": "Для обобщённой структуры тип указывают в квадратных скобках."
   },
   {
    "q": "Чем обобщения лучше параметра типа any?",
    "o": [
     "Программа занимает меньше строк",
     "Компилятор продолжает проверять типы",
     "Они разрешают складывать числа со строками",
     "Они работают без импорта"
    ],
    "a": 1,
    "e": "С any тип теряется, и его приходится угадывать во время работы."
   },
   {
    "q": "Что делает Reduce?",
    "o": [
     "Убирает повторы",
     "Превращает каждый элемент в новый",
     "Сворачивает срез в одно значение",
     "Оставляет подходящие элементы"
    ],
    "a": 2,
    "e": "Накопитель обновляется на каждом элементе."
   },
   {
    "q": "Разным фигурам нужно по-разному считать площадь. Что выбрать?",
    "o": [
     "Обобщённую функцию с any",
     "Ограничение comparable",
     "Отдельный пакет для каждой фигуры",
     "Интерфейс с методом Area"
    ],
    "a": 3,
    "e": "Разное поведение — задача интерфейса, обобщения нужны для одинакового кода."
   },
   {
    "q": "Почему Zero[int]() нельзя вызвать просто как Zero()?",
    "o": [
     "Функции без аргументов запрещены",
     "Go неоткуда узнать тип T",
     "Забыт импорт",
     "Нулевое значение есть только у int"
    ],
    "a": 1,
    "e": "Тип выводится из аргументов, а здесь их нет."
   }
  ]
 },
 {
  "id": "go-3-7",
  "body": "## Данные в правильном порядке\nПоказать товары от дешёвых к дорогим, найти фамилию в длинном списке, взять самую срочную задачу — всё это вопросы порядка. Правильно выбранная структура данных превращает минуты ожидания в доли секунды. В этом уроке — инструменты, которые уже лежат в стандартной библиотеке.\n\n## slices.SortFunc\nЧисла и строки сортирует знакомая `slices.Sort`. Но как сравнить двух людей? По имени, по возрасту? Это решаем мы, передавая **функцию сравнения** в `slices.SortFunc`.\n\nФункция получает два элемента и возвращает число:\n- меньше нуля — первый должен стоять раньше;\n- больше нуля — первый должен стоять позже;\n- ноль — порядок безразличен.\n\nПисать условия вручную не нужно, для обычных значений есть `cmp.Compare`:\n```go\ntype User struct {\n\tName string\n\tAge  int\n}\n\nfunc main() {\n\tusers := []User{{\"Олег\", 30}, {\"Анна\", 25}, {\"Ева\", 41}}\n\tslices.SortFunc(users, func(a, b User) int {\n\t\treturn cmp.Compare(a.Age, b.Age)\n\t})\n\tfmt.Println(users) // [{Анна 25} {Олег 30} {Ева 41}]\n}\n```\nЧтобы получить **убывание**, поменяйте аргументы местами: `cmp.Compare(b.Age, a.Age)`.\n\n### Несколько условий\nПри равном возрасте хочется сравнить имена. Функция `cmp.Or` возвращает первый аргумент, который не равен нулю:\n```go\ntype User struct {\n\tName string\n\tAge  int\n}\n\nfunc main() {\n\tusers := []User{{\"Олег\", 30}, {\"Анна\", 30}, {\"Ева\", 41}}\n\tslices.SortFunc(users, func(a, b User) int {\n\t\treturn cmp.Or(\n\t\t\tcmp.Compare(b.Age, a.Age),   // старшие раньше\n\t\t\tcmp.Compare(a.Name, b.Name), // при равенстве — по имени\n\t\t)\n\t})\n\tfmt.Println(users) // [{Ева 41} {Анна 30} {Олег 30}]\n}\n```\n\n### Устойчивая сортировка\n`SortFunc` может переставить равные элементы как угодно. Если их прежний порядок важен, берите `slices.SortStableFunc`: она называется **устойчивой** и равные элементы местами не меняет.\n\n## sort.Slice\nДо появления обобщений пользовались пакетом `sort`, и в старом коде вы встретите его постоянно. Его функция получает не элементы, а **индексы**, и возвращает `bool` — «должен ли элемент i стоять раньше j»:\n```go\nwords := []string{\"банан\", \"ив\", \"сок\"}\nsort.Slice(words, func(i, j int) bool {\n\treturn len(words[i]) < len(words[j])\n})\nfmt.Println(words) // [ив сок банан]\n```\nЧастая ошибка — написать `<=` вместо `<`. Для равных элементов функция обязана вернуть `false`. В новом коде используйте `slices.SortFunc`: она быстрее и проверяет типы.\n\n## slices.BinarySearch\nЧтобы найти слово в словаре, вы не читаете его с первой страницы. Вы открываете середину и отбрасываете ненужную половину. Это **двоичный поиск**. В миллионе элементов он находит нужный примерно за 20 шагов вместо миллиона.\n\nУсловие одно: срез уже **отсортирован**.\n```go\na := []int{10, 20, 30, 40}\nfmt.Println(slices.BinarySearch(a, 30)) // 2 true\nfmt.Println(slices.BinarySearch(a, 25)) // 2 false\nfmt.Println(slices.BinarySearch(a, 99)) // 4 false\n```\nПервый результат — место элемента, второй — найден ли он. Если не найден, место показывает, **куда его вставить**, чтобы порядок сохранился. Заодно это количество элементов, которые меньше искомого.\n\nЕсли в срезе повторы, вернётся место первого из них. Для структур есть `slices.BinarySearchFunc`:\n```go\ntype User struct {\n\tName string\n\tAge  int\n}\n\nfunc main() {\n\tusers := []User{{\"Анна\", 25}, {\"Олег\", 30}}\n\ti, ok := slices.BinarySearchFunc(users, 30, func(u User, age int) int {\n\t\treturn cmp.Compare(u.Age, age)\n\t})\n\tfmt.Println(i, ok) // 1 true\n}\n```\n\n> На неотсортированном срезе BinarySearch не сообщит об ошибке, а просто вернёт неверный ответ.\n\n## Итераторы iter.Seq\nВы уже писали `for x := range срез`. А можно ли обойти через `range` свою структуру? Да: для этого есть **итераторы** — функции, которые выдают значения по одному.\n\nТип `iter.Seq[T]` — это функция, которая получает другую функцию, обычно с именем `yield`, и вызывает её для каждого значения:\n```go\nfunc Countdown(n int) iter.Seq[int] {\n\treturn func(yield func(int) bool) {\n\t\tfor i := n; i > 0; i-- {\n\t\t\tif !yield(i) {\n\t\t\t\treturn\n\t\t\t}\n\t\t}\n\t}\n}\n\nfunc main() {\n\tfor x := range Countdown(5) {\n\t\tif x == 2 {\n\t\t\tbreak\n\t\t}\n\t\tfmt.Println(x)\n\t}\n\t// 5\n\t// 4\n\t// 3\n}\n```\nКак это работает: тело цикла превращается в функцию `yield`. Каждый вызов `yield(i)` выполняет один оборот. Если в цикле сработал `break`, `yield` вернёт `false`, и итератор обязан закончить работу. Забытая проверка приведёт к панике.\n\nИтератор не хранит все значения сразу, поэтому последовательность может быть даже бесконечной: сколько попросят, столько и вычислится.\n\n`iter.Seq2[K, V]` выдаёт пары, как обход словаря:\n```go\nfunc Numbered(words []string) iter.Seq2[int, string] {\n\treturn func(yield func(int, string) bool) {\n\t\tfor i, w := range words {\n\t\t\tif !yield(i+1, w) {\n\t\t\t\treturn\n\t\t\t}\n\t\t}\n\t}\n}\n\nfunc main() {\n\tfor n, w := range Numbered([]string{\"чай\", \"сок\"}) {\n\t\tfmt.Println(n, w)\n\t}\n\t// 1 чай\n\t// 2 сок\n}\n```\n\n### Готовые итераторы\nБиблиотека умеет и создавать итераторы, и собирать их в срезы:\n```go\nm := map[string]int{\"б\": 2, \"а\": 1}\nfmt.Println(slices.Sorted(maps.Keys(m))) // [а б]\nfmt.Println(slices.Collect(slices.Values([]int{1, 2}))) // [1 2]\nfor i, x := range slices.Backward([]int{7, 8, 9}) {\n\tfmt.Print(i, \":\", x, \" \")\n}\nfmt.Println()\n// 2:9 1:8 0:7\n```\n`slices.Collect` собирает значения в срез, `slices.Sorted` ещё и сортирует, `slices.Backward` идёт с конца.\n\n## Стек и очередь на срезах\nСамые простые структуры не требуют никаких пакетов.\n\n**Стек** — стопка: последним пришёл, первым ушёл. Кладём и берём с конца:\n```go\nstack := []int{}\nstack = append(stack, 1, 2, 3)\ntop := stack[len(stack)-1]\nstack = stack[:len(stack)-1]\nfmt.Println(top, stack) // 3 [1 2]\n```\n**Очередь** — как в магазине: первым пришёл, первым ушёл. Кладём в конец, берём из начала:\n```go\nqueue := []string{}\nqueue = append(queue, \"Анна\", \"Иван\")\nfirst := queue[0]\nqueue = queue[1:]\nfmt.Println(first, queue) // Анна [Иван]\n```\nПеред тем как брать элемент, проверяйте `len(...) > 0`, иначе будет паника. У очереди на срезе есть тонкость: пройденные элементы какое-то время остаются в памяти. Для программ этого курса это неважно.\n\n## container/heap: куча\nПредставьте приёмный покой больницы: первым идёт не тот, кто раньше пришёл, а самый тяжёлый больной. Сортировать весь список после каждого нового пациента долго. **Куча** всегда держит наименьший элемент наверху, а добавление и извлечение работают очень быстро.\n\nПакет `container/heap` даёт алгоритм, а хранение описываем мы. Нужен тип с пятью методами: `Len`, `Less`, `Swap`, `Push`, `Pop`.\n```go\npackage main\n\nimport (\n\t\"container/heap\"\n\t\"fmt\"\n)\n\ntype IntHeap []int\n\nfunc (h IntHeap) Len() int           { return len(h) }\nfunc (h IntHeap) Less(i, j int) bool { return h[i] < h[j] }\nfunc (h IntHeap) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }\nfunc (h *IntHeap) Push(x any)        { *h = append(*h, x.(int)) }\nfunc (h *IntHeap) Pop() any {\n\told := *h\n\tx := old[len(old)-1]\n\t*h = old[:len(old)-1]\n\treturn x\n}\n\nfunc main() {\n\th := &IntHeap{5, 2, 8}\n\theap.Init(h)    // навести порядок в начальных данных\n\theap.Push(h, 1) // добавить\n\tfor h.Len() > 0 {\n\t\tfmt.Print(heap.Pop(h), \" \") // 1 2 5 8\n\t}\n\tfmt.Println()\n}\n```\nПять методов выглядят громоздко, но меняется в них обычно только `Less`:\n- `<` — наверху наименьший, `>` — наибольший;\n- для структур сравнивают нужное поле.\n\nВызывайте `heap.Push(h, x)` и `heap.Pop(h)`, а не методы `h.Push` и `h.Pop`: методы лишь добавляют в конец и убирают с конца, порядок поддерживают функции пакета. Посмотреть верхний элемент, не забирая, можно так: `(*h)[0]`.\n\n## container/list: связный список\n**Связный список** — цепочка, где каждый элемент знает соседей. Вставить или убрать элемент в середине можно мгновенно, если у вас есть указатель на него. Зато добраться до сотого можно только пройдя предыдущие.\n```go\npackage main\n\nimport (\n\t\"container/list\"\n\t\"fmt\"\n)\n\nfunc main() {\n\tl := list.New()\n\tb := l.PushBack(\"b\")\n\tl.PushBack(\"c\")\n\tl.PushFront(\"a\")\n\tl.MoveToBack(b)\n\tfor e := l.Front(); e != nil; e = e.Next() {\n\t\tfmt.Print(e.Value, \" \") // a c b\n\t}\n\tfmt.Println()\n\tfmt.Println(l.Len()) // 3\n}\n```\n`PushBack` возвращает элемент `*list.Element`, его потом передают в `Remove`, `MoveToFront` и другие методы. Поле `Value` имеет тип `any`, поэтому нужен тип: `e.Value.(string)`.\n\nНа практике список нужен редко: срез занимает меньше памяти и обходится быстрее. Типичное применение — кеш, где недавно использованное переносят в начало.\n\n### Что выбрать\n- Порядок по номеру, обход — срез.\n- Поиск по ключу — `map`.\n- Много поисков в неизменных данных — отсортированный срез и `BinarySearch`.\n- Постоянно нужен наименьший или наибольший — куча.\n- Частые перестановки внутри цепочки — список.\n\n## Итоги\n- `slices.SortFunc` сортирует по вашей функции, `cmp.Compare` и `cmp.Or` помогают её написать.\n- `sort.Slice` — старый способ, его нужно уметь читать.\n- `slices.BinarySearch` быстро ищет в отсортированном срезе.\n- `iter.Seq` позволяет обходить через `range` что угодно; проверяйте результат `yield`.\n- Стек и очередь легко сделать на срезе.\n- `container/heap` даёт очередь с приоритетом, `container/list` — связный список.",
  "tasks": [
   {
    "q": "Отсортируйте слова по длине, а слова одинаковой длины — по алфавиту.\n\n\nВходные данные:\nОдна строка — от 1 до 100 слов латинскими буквами через пробел.\n\n\nВыходные данные:\nСлова через пробел в нужном порядке.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\nfunc main() {\n\tsc := bufio.NewScanner(os.Stdin)\n\tsc.Scan()\n\twords := strings.Fields(sc.Text())\n\t// отсортируйте words через slices.SortFunc\n\tfmt.Println(strings.Join(words, \" \"))\n}",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"cmp\"\n\t\"fmt\"\n\t\"os\"\n\t\"slices\"\n\t\"strings\"\n)\n\nfunc main() {\n\tsc := bufio.NewScanner(os.Stdin)\n\tsc.Scan()\n\twords := strings.Fields(sc.Text())\n\tslices.SortFunc(words, func(a, b string) int {\n\t\treturn cmp.Or(cmp.Compare(len(a), len(b)), cmp.Compare(a, b))\n\t})\n\tfmt.Println(strings.Join(words, \" \"))\n}",
    "method": "cmp.Or вернёт сравнение длин, а если оно равно нулю, то сравнение самих слов. Порядок аргументов в cmp.Or — это порядок важности условий.",
    "tests": [
     {
      "input": "pear fig apple kiwi",
      "expected": "fig kiwi pear apple"
     },
     {
      "input": "b a c",
      "expected": "a b c"
     },
     {
      "input": "go",
      "expected": "go"
     }
    ]
   },
   {
    "q": "Дан набор чисел и запросы. Для каждого запроса найдите двоичным поиском, сколько чисел набора строго меньше заданного.\n\n\nВходные данные:\nВ первой строке n и q (от 1 до 1000). Во второй n целых чисел в любом порядке, в третьей q целых чисел — запросы.\n\n\nВыходные данные:\nq чисел через пробел.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"slices\"\n)\n\nfunc main() {\n\tvar n, q int\n\tfmt.Scan(&n, &q)\n\ta := make([]int, n)\n\tfor i := range a {\n\t\tfmt.Scan(&a[i])\n\t}\n\tslices.Sort(a)\n\tfor i := range q {\n\t\tvar x int\n\t\tfmt.Scan(&x)\n\t\tpos, _ := slices.BinarySearch(a, x)\n\t\tif i > 0 {\n\t\t\tfmt.Print(\" \")\n\t\t}\n\t\tfmt.Print(pos)\n\t}\n\tfmt.Println()\n}",
    "method": "Поиск работает только в отсортированном срезе, поэтому сначала slices.Sort. Место первого подходящего элемента равно количеству меньших, даже если самого числа в наборе нет.",
    "tests": [
     {
      "input": "5 3\n40 10 30 20 20\n20 25 100",
      "expected": "1 3 5"
     },
     {
      "input": "1 2\n5\n5 6",
      "expected": "0 1"
     },
     {
      "input": "3 1\n1 2 3\n-7",
      "expected": "0"
     }
    ]
   },
   {
    "q": "Составьте таблицу результатов соревнования. Больше очков — выше место, при равенстве сохраняется порядок ввода. У одинаковых очков одинаковое место, а следующее место учитывает всех предыдущих: 1, 2, 2, 4.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Затем n строк: имя и очки (от 0 до 1000).\n\n\nВыходные данные:\nn строк вида «место имя очки».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"cmp\"\n\t\"fmt\"\n\t\"slices\"\n)\n\ntype Player struct {\n\tName  string\n\tScore int\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\ta := make([]Player, n)\n\tfor i := range a {\n\t\tfmt.Scan(&a[i].Name, &a[i].Score)\n\t}\n\tslices.SortStableFunc(a, func(x, y Player) int {\n\t\treturn cmp.Compare(y.Score, x.Score)\n\t})\n\tplace := 0\n\tfor i, p := range a {\n\t\tif i == 0 || p.Score != a[i-1].Score {\n\t\t\tplace = i + 1\n\t\t}\n\t\tfmt.Println(place, p.Name, p.Score)\n\t}\n}",
    "method": "Нужна устойчивая сортировка: она не переставляет игроков с равными очками. Убывание получаем, поменяв аргументы cmp.Compare. Место обновляем, только когда очки изменились.",
    "tests": [
     {
      "input": "4\nАнна 50\nОлег 70\nЕва 50\nЯн 10",
      "expected": "1 Олег 70\n2 Анна 50\n2 Ева 50\n4 Ян 10"
     },
     {
      "input": "1\nЯ 0",
      "expected": "1 Я 0"
     },
     {
      "input": "3\nc 5\na 5\nb 5",
      "expected": "1 c 5\n1 a 5\n1 b 5"
     }
    ]
   },
   {
    "q": "Проверьте правильность скобок с помощью стека. Каждой открывающей скобке должна соответствовать закрывающая того же вида в правильном порядке.\n\n\nВходные данные:\nОдна строка без пробелов, не длиннее 1000 знаков, есть хотя бы один знак. Скобки трёх видов: (), [], {}. Другие символы пропускайте.\n\n\nВыходные данные:\nСлово «верно» или «неверно».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc balanced(s string) bool {\n\tpairs := map[rune]rune{')': '(', ']': '[', '}': '{'}\n\tvar stack []rune\n\tfor _, c := range s {\n\t\tswitch c {\n\t\tcase '(', '[', '{':\n\t\t\tstack = append(stack, c)\n\t\tcase ')', ']', '}':\n\t\t\tif len(stack) == 0 || stack[len(stack)-1] != pairs[c] {\n\t\t\t\treturn false\n\t\t\t}\n\t\t\tstack = stack[:len(stack)-1]\n\t\t}\n\t}\n\treturn len(stack) == 0\n}\n\nfunc main() {\n\tvar s string\n\tfmt.Scan(&s)\n\tif balanced(s) {\n\t\tfmt.Println(\"верно\")\n\t} else {\n\t\tfmt.Println(\"неверно\")\n\t}\n}",
    "method": "Последняя открытая скобка должна закрыться первой, это порядок стека. Не забудьте два случая: закрывающая при пустом стеке и незакрытые скобки в конце.",
    "tests": [
     {
      "input": "f(a[1]+{2})",
      "expected": "верно"
     },
     {
      "input": "(]",
      "expected": "неверно"
     },
     {
      "input": "(()",
      "expected": "неверно"
     }
    ]
   },
   {
    "q": "Напишите итератор Fib() iter.Seq[int], который бесконечно выдаёт числа Фибоначчи: 1, 1, 2, 3, 5 — каждое равно сумме двух предыдущих. В main обойдите его через range и остановитесь, когда число станет больше предела.\n\n\nВходные данные:\nОдно целое число — предел (от 1 до 1000000000).\n\n\nВыходные данные:\nДве строки: все числа не больше предела через пробел и их сумма.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"iter\"\n)\n\nfunc Fib() iter.Seq[int] {\n\treturn func(yield func(int) bool) {\n\t\t// вызывайте yield для каждого числа,\n\t\t// остановитесь, если он вернул false\n\t}\n}\n\nfunc main() {\n\tvar limit int\n\tfmt.Scan(&limit)\n\tfor x := range Fib() {\n\t\tfmt.Println(x)\n\t}\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"iter\"\n\t\"strings\"\n)\n\nfunc Fib() iter.Seq[int] {\n\treturn func(yield func(int) bool) {\n\t\ta, b := 1, 1\n\t\tfor {\n\t\t\tif !yield(a) {\n\t\t\t\treturn\n\t\t\t}\n\t\t\ta, b = b, a+b\n\t\t}\n\t}\n}\n\nfunc main() {\n\tvar limit int\n\tfmt.Scan(&limit)\n\tvar out []string\n\tsum := 0\n\tfor x := range Fib() {\n\t\tif x > limit {\n\t\t\tbreak\n\t\t}\n\t\tout = append(out, fmt.Sprint(x))\n\t\tsum += x\n\t}\n\tfmt.Println(strings.Join(out, \" \"))\n\tfmt.Println(sum)\n}",
    "method": "Итератор не знает о пределе: когда остановиться, решает тот, кто обходит. break заставляет yield вернуть false, и бесконечный цикл внутри завершается.",
    "tests": [
     {
      "input": "10",
      "expected": "1 1 2 3 5 8\n20"
     },
     {
      "input": "1",
      "expected": "1 1\n2"
     },
     {
      "input": "100",
      "expected": "1 1 2 3 5 8 13 21 34 55 89\n232"
     }
    ]
   },
   {
    "q": "Напишите итератор Chunks(a []int, size int) iter.Seq2[int, []int], который делит срез на части заданного размера и выдаёт номер части с единицы и саму часть. Последняя часть может быть короче. Выведите сумму каждой части.\n\n\nВходные данные:\nВ первой строке n и size (от 1 до 100), во второй n целых чисел.\n\n\nВыходные данные:\nДля каждой части строка «номер: сумма».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"iter\"\n)\n\nfunc Chunks(a []int, size int) iter.Seq2[int, []int] {\n\treturn func(yield func(int, []int) bool) {\n\t\tnum := 1\n\t\tfor i := 0; i < len(a); i += size {\n\t\t\tif !yield(num, a[i:min(i+size, len(a))]) {\n\t\t\t\treturn\n\t\t\t}\n\t\t\tnum++\n\t\t}\n\t}\n}\n\nfunc main() {\n\tvar n, size int\n\tfmt.Scan(&n, &size)\n\ta := make([]int, n)\n\tfor i := range a {\n\t\tfmt.Scan(&a[i])\n\t}\n\tfor num, part := range Chunks(a, size) {\n\t\tsum := 0\n\t\tfor _, x := range part {\n\t\t\tsum += x\n\t\t}\n\t\tfmt.Printf(\"%d: %d\\n\", num, sum)\n\t}\n}",
    "method": "Seq2 выдаёт пары, поэтому yield получает два аргумента. min не даёт выйти за конец среза на последней части. Сами данные не копируются: часть — это срез среза.",
    "tests": [
     {
      "input": "5 2\n1 2 3 4 5",
      "expected": "1: 3\n2: 7\n3: 5"
     },
     {
      "input": "3 10\n1 1 1",
      "expected": "1: 3"
     },
     {
      "input": "4 1\n4 3 2 1",
      "expected": "1: 4\n2: 3\n3: 2\n4: 1"
     }
    ]
   },
   {
    "q": "В очереди к кассе у каждого несколько покупок. Кассир пробивает не больше k штук, и если у человека остались покупки, он встаёт в конец очереди. Выведите, в каком порядке люди закончат. Используйте очередь на срезе.\n\n\nВходные данные:\nВ первой строке n (от 1 до 100) и k (от 1 до 10). Затем n строк: имя и число покупок (от 1 до 100).\n\n\nВыходные данные:\nИмена через пробел в порядке завершения.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\ntype Person struct {\n\tName string\n\tLeft int\n}\n\nfunc main() {\n\tvar n, k int\n\tfmt.Scan(&n, &k)\n\tqueue := make([]Person, n)\n\tfor i := range queue {\n\t\tfmt.Scan(&queue[i].Name, &queue[i].Left)\n\t}\n\tvar done []string\n\tfor len(queue) > 0 {\n\t\tp := queue[0]\n\t\tqueue = queue[1:]\n\t\tp.Left -= k\n\t\tif p.Left > 0 {\n\t\t\tqueue = append(queue, p)\n\t\t} else {\n\t\t\tdone = append(done, p.Name)\n\t\t}\n\t}\n\tfmt.Println(strings.Join(done, \" \"))\n}",
    "method": "Берём первого, уменьшаем остаток и либо записываем в готовые, либо возвращаем в конец. Переменная p — копия, поэтому в очередь добавляем именно её, с новым остатком.",
    "tests": [
     {
      "input": "3 2\nАнна 5\nОлег 2\nЕва 3",
      "expected": "Олег Ева Анна"
     },
     {
      "input": "1 1\nЯн 10",
      "expected": "Ян"
     },
     {
      "input": "3 10\na 1\nb 20\nc 11",
      "expected": "a b c"
     }
    ]
   },
   {
    "q": "Верёвки связывают попарно. Цена связывания двух верёвок равна сумме их длин. Найдите наименьшую общую цену, чтобы получить одну верёвку. Каждый раз выгодно связывать две самые короткие, их удобно доставать из кучи container/heap.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000), во второй n целых чисел — длины (от 1 до 1000).\n\n\nВыходные данные:\nОдно целое число — наименьшая общая цена.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"container/heap\"\n\t\"fmt\"\n)\n\ntype IntHeap []int\n\nfunc (h IntHeap) Len() int           { return len(h) }\nfunc (h IntHeap) Less(i, j int) bool { return h[i] < h[j] }\nfunc (h IntHeap) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }\nfunc (h *IntHeap) Push(x any)        { *h = append(*h, x.(int)) }\nfunc (h *IntHeap) Pop() any {\n\told := *h\n\tx := old[len(old)-1]\n\t*h = old[:len(old)-1]\n\treturn x\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\th := &IntHeap{}\n\t// заполните кучу и связывайте верёвки\n\theap.Init(h)\n}",
    "solution": "package main\n\nimport (\n\t\"container/heap\"\n\t\"fmt\"\n)\n\ntype IntHeap []int\n\nfunc (h IntHeap) Len() int           { return len(h) }\nfunc (h IntHeap) Less(i, j int) bool { return h[i] < h[j] }\nfunc (h IntHeap) Swap(i, j int)      { h[i], h[j] = h[j], h[i] }\nfunc (h *IntHeap) Push(x any)        { *h = append(*h, x.(int)) }\nfunc (h *IntHeap) Pop() any {\n\told := *h\n\tx := old[len(old)-1]\n\t*h = old[:len(old)-1]\n\treturn x\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\th := &IntHeap{}\n\tfor range n {\n\t\tvar x int\n\t\tfmt.Scan(&x)\n\t\theap.Push(h, x)\n\t}\n\ttotal := 0\n\tfor h.Len() > 1 {\n\t\tsum := heap.Pop(h).(int) + heap.Pop(h).(int)\n\t\ttotal += sum\n\t\theap.Push(h, sum)\n\t}\n\tfmt.Println(total)\n}",
    "method": "Новая верёвка возвращается в кучу и снова участвует в выборе. heap.Pop возвращает any, поэтому нужно утверждение типа .(int). Если верёвка одна, цена равна нулю.",
    "tests": [
     {
      "input": "4\n4 3 2 6",
      "expected": "29"
     },
     {
      "input": "1\n100",
      "expected": "0"
     },
     {
      "input": "3\n1 1 1",
      "expected": "5"
     }
    ]
   },
   {
    "q": "Список недавних файлов показывает не больше k последних открытых, самый новый первым. Если файл открыли снова, он переходит в начало. Используйте container/list и словарь от имени к элементу списка.\n\n\nВходные данные:\nВ первой строке n (от 1 до 1000) и k (от 1 до 100). Во второй n имён файлов через пробел в порядке открытия.\n\n\nВыходные данные:\nИмена через пробел от самого нового.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"container/list\"\n\t\"fmt\"\n\t\"strings\"\n)\n\nfunc main() {\n\tvar n, k int\n\tfmt.Scan(&n, &k)\n\tl := list.New()\n\tpos := map[string]*list.Element{}\n\tfor range n {\n\t\tvar name string\n\t\tfmt.Scan(&name)\n\t\tif e, ok := pos[name]; ok {\n\t\t\tl.MoveToFront(e)\n\t\t\tcontinue\n\t\t}\n\t\tpos[name] = l.PushFront(name)\n\t\tif l.Len() > k {\n\t\t\tlast := l.Back()\n\t\t\tdelete(pos, last.Value.(string))\n\t\t\tl.Remove(last)\n\t\t}\n\t}\n\tvar out []string\n\tfor e := l.Front(); e != nil; e = e.Next() {\n\t\tout = append(out, e.Value.(string))\n\t}\n\tfmt.Println(strings.Join(out, \" \"))\n}",
    "method": "Словарь мгновенно находит элемент, а список мгновенно переносит его в начало. При вытеснении удаляем запись и из словаря: иначе там останется ссылка на элемент, которого в списке уже нет. Так устроен кеш LRU.",
    "tests": [
     {
      "input": "5 3\na b c a d",
      "expected": "d a c"
     },
     {
      "input": "3 1\nx y x",
      "expected": "x"
     },
     {
      "input": "4 10\nm n m n",
      "expected": "n m"
     }
    ]
   },
   {
    "q": "Сделайте очередь задач с приоритетом. Команда «add имя p» добавляет задачу, «next» забирает задачу с наибольшим приоритетом. При равных приоритетах первой идёт та, что добавлена раньше. Используйте кучу структур.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000). Затем n команд, каждая в своей строке. Приоритет p — целое число от 0 до 100.\n\n\nВыходные данные:\nНа каждую команду next строка: имя задачи или слово «пусто».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"container/heap\"\n\t\"fmt\"\n)\n\ntype Task struct {\n\tName     string\n\tPrio, No int\n}\n\ntype Queue []Task\n\nfunc (q Queue) Len() int { return len(q) }\nfunc (q Queue) Less(i, j int) bool {\n\tif q[i].Prio != q[j].Prio {\n\t\treturn q[i].Prio > q[j].Prio\n\t}\n\treturn q[i].No < q[j].No\n}\nfunc (q Queue) Swap(i, j int) { q[i], q[j] = q[j], q[i] }\nfunc (q *Queue) Push(x any)   { *q = append(*q, x.(Task)) }\nfunc (q *Queue) Pop() any {\n\told := *q\n\tx := old[len(old)-1]\n\t*q = old[:len(old)-1]\n\treturn x\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tq := &Queue{}\n\tfor i := range n {\n\t\tvar cmd string\n\t\tfmt.Scan(&cmd)\n\t\tif cmd == \"add\" {\n\t\t\tt := Task{No: i}\n\t\t\tfmt.Scan(&t.Name, &t.Prio)\n\t\t\theap.Push(q, t)\n\t\t\tcontinue\n\t\t}\n\t\tif q.Len() == 0 {\n\t\t\tfmt.Println(\"пусто\")\n\t\t\tcontinue\n\t\t}\n\t\tfmt.Println(heap.Pop(q).(Task).Name)\n\t}\n}",
    "method": "Чтобы наверху был наибольший приоритет, в Less стоит знак >. Куча сама не сохраняет порядок равных элементов, поэтому храним номер добавления и сравниваем его вторым.",
    "tests": [
     {
      "input": "6\nadd почта 1\nadd пожар 9\nadd звонок 1\nnext\nnext\nnext",
      "expected": "пожар\nпочта\nзвонок"
     },
     {
      "input": "2\nnext\nadd a 5",
      "expected": "пусто"
     },
     {
      "input": "5\nadd a 2\nnext\nadd b 1\nadd c 3\nnext",
      "expected": "a\nc"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что должна вернуть функция сравнения для slices.SortFunc, если a должен стоять раньше b?",
    "o": [
     "Отрицательное число",
     "true",
     "Положительное число",
     "Ноль"
    ],
    "a": 0,
    "e": "Знак результата задаёт порядок, как у cmp.Compare(a, b)."
   },
   {
    "q": "Как отсортировать по убыванию возраста?",
    "o": [
     "cmp.Compare(b.Age, a.Age)",
     "cmp.Compare(a.Age, b.Age)",
     "cmp.Or(a.Age, b.Age)",
     "cmp.Reverse(a.Age)"
    ],
    "a": 0,
    "e": "Меняем аргументы местами, и порядок становится обратным."
   },
   {
    "q": "Что возвращает cmp.Or(0, -1, 1)?",
    "o": [
     "0",
     "1",
     "true",
     "-1"
    ],
    "a": 3,
    "e": "Функция берёт первый аргумент, отличный от нулевого значения."
   },
   {
    "q": "Что нужно для правильной работы slices.BinarySearch?",
    "o": [
     "Срез без повторов",
     "Срез только из чисел",
     "Отсортированный срез",
     "Чётная длина среза"
    ],
    "a": 2,
    "e": "Поиск отбрасывает половину, опираясь на порядок."
   },
   {
    "q": "Что вернёт slices.BinarySearch([]int{10, 20, 30}, 25)?",
    "o": [
     "-1 false",
     "2 false",
     "1 false",
     "2 true"
    ],
    "a": 1,
    "e": "Числа нет, а 2 — место, куда его можно вставить."
   },
   {
    "q": "Что должен сделать итератор, если yield вернул false?",
    "o": [
     "Сразу завершить работу",
     "Начать обход заново",
     "Вызвать yield ещё раз",
     "Вызвать panic"
    ],
    "a": 0,
    "e": "false означает, что цикл прерван, например командой break."
   },
   {
    "q": "Какой элемент всегда наверху кучи с Less через <?",
    "o": [
     "Наименьший",
     "Последний добавленный",
     "Наибольший",
     "Первый добавленный"
    ],
    "a": 0,
    "e": "Куча гарантирует место только верхнего элемента."
   },
   {
    "q": "Чем очередь отличается от стека?",
    "o": [
     "Из очереди первым выходит тот, кто первым пришёл",
     "Очередь хранит только числа",
     "Очередь всегда отсортирована",
     "Ничем, кроме названия"
    ],
    "a": 0,
    "e": "Стек наоборот отдаёт последний добавленный элемент."
   },
   {
    "q": "Почему вызывают heap.Pop(h), а не h.Pop()?",
    "o": [
     "h.Pop() не компилируется",
     "heap.Pop быстрее печатает",
     "h.Pop() удаляет всю кучу",
     "Метод только убирает конец среза, а порядок поддерживает функция пакета"
    ],
    "a": 3,
    "e": "Методы типа — вспомогательные, ими пользуется сам пакет heap."
   },
   {
    "q": "Когда нужна slices.SortStableFunc?",
    "o": [
     "Когда равные элементы должны сохранить прежний порядок",
     "Когда элементов больше тысячи",
     "Когда сортируем строки",
     "Когда срез уже отсортирован"
    ],
    "a": 0,
    "e": "Обычная сортировка может переставить равные элементы."
   }
  ]
 }
]);
