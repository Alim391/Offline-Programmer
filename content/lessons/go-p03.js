addLessons("go", [
 {
  "id": "go-2-4",
  "body": "## Зачем нужен словарь\nВ срезе элемент находят по номеру. Но часто удобнее искать по смыслу: телефон по имени, цену по названию товара, перевод по слову. Для этого есть **словарь**, в Go его тип называется `map`. Он хранит пары: **ключ** и **значение**. По ключу значение находится почти мгновенно, даже если пар миллион.\n\nПредставьте гардероб: номерок — это ключ, пальто — значение. Гардеробщик не перебирает все пальто, а сразу идёт к нужному крючку.\n\n## Создание и запись\nТип записывают так: `map[тип ключа]тип значения`.\n```go\nages := map[string]int{\n\t\"Анна\":  20,\n\t\"Борис\": 35,\n}\nfmt.Println(ages[\"Анна\"]) // 20\nages[\"Вера\"] = 28  // новая пара\nages[\"Анна\"] = 21  // замена значения\nfmt.Println(len(ages), ages[\"Анна\"]) // 3 21\n```\nКлюч пишут в квадратных скобках. Если его не было, пара добавится, если был — значение заменится. Двух одинаковых ключей не бывает. После последней пары в столбике запятая обязательна.\n\nПустой словарь создают функцией `make`:\n```go\nprices := make(map[string]int)\nprices[\"чай\"] = 15\nfmt.Println(prices) // map[чай:15]\n```\nЕсли заранее известно, что пар будет много, можно подсказать размер: `make(map[string]int, 1000)`. Словарь сможет расти и дальше, но лишней работы станет меньше.\n\nКлючом может быть любой тип, который сравнивается знаком `==`: числа, строки, `bool`, руны, массивы. Срез ключом быть не может. Значением может быть что угодно, даже другой словарь или срез.\n\n## Проверка наличия\nЕсли ключа нет, словарь возвращает нулевое значение и не сообщает об ошибке:\n```go\nstock := map[string]int{\"чай\": 0, \"кофе\": 7}\nfmt.Println(stock[\"чай\"])   // 0\nfmt.Println(stock[\"какао\"]) // 0\n```\nЧай закончился, а какао в списке не было никогда, но ответы одинаковы. Чтобы различить эти случаи, берут второе значение. Оно равно `true`, если ключ есть:\n```go\nstock := map[string]int{\"чай\": 0, \"кофе\": 7}\nn, ok := stock[\"какао\"]\nfmt.Println(n, ok) // 0 false\nif count, ok := stock[\"чай\"]; ok {\n\tfmt.Println(\"Товар есть в списке, осталось\", count) // Товар есть в списке, осталось 0\n}\n```\nЗапись `if value, ok := m[key]; ok` — одна из самых частых в Go.\n\n## Удаление: delete\n```go\nages := map[string]int{\"Анна\": 20, \"Борис\": 35}\ndelete(ages, \"Борис\")\ndelete(ages, \"Глеб\") // такого ключа нет, ничего не случится\nfmt.Println(ages, len(ages)) // map[Анна:20] 1\n```\nЗаписать ноль и удалить — разные действия. После `ages[\"Анна\"] = 0` ключ останется, и `ok` будет равен `true`. Все пары сразу убирает встроенная функция `clear(ages)`.\n\n## Порядок обхода\nЦикл `range` по словарю даёт ключ и значение:\n```go\nprices := map[string]int{\"чай\": 15, \"кофе\": 30}\ntotal := 0\nfor name, price := range prices {\n\t_ = name // имя здесь не нужно\n\ttotal += price\n}\nfmt.Println(total) // 45\n```\nОбычно ненужный ключ сразу заменяют: `for _, price := range prices`. Если нужны только ключи, пишут `for name := range prices`.\n\nГлавное правило: **порядок обхода случайный**. Он может отличаться от порядка добавления и даже от запуска к запуску. Go перемешивает его нарочно, чтобы никто на него не рассчитывал.\n\nДля суммы порядок неважен. Если же нужно напечатать пары по порядку, соберите ключи в срез и упорядочьте:\n```go\nprices := map[string]int{\"чай\": 15, \"кофе\": 30, \"вода\": 10}\nvar names []string\nfor name := range prices {\n\tnames = append(names, name)\n}\nslices.Sort(names)\nfor _, name := range names {\n\tfmt.Println(name, prices[name])\n}\n// вода 10\n// кофе 30\n// чай 15\n```\n\n> Команда fmt.Println(m) печатает ключи по порядку, это сделано для удобства отладки. Но на range это не распространяется.\n\n### Сортировка по значению\nСловарь нельзя упорядочить, но можно каждый раз искать наибольшее значение. Для одного лучшего результата хватит цикла. Чтобы ответ не зависел от случайного порядка, при равенстве сравнивайте ключи:\n```go\nvotes := map[string]int{\"Анна\": 5, \"Борис\": 8, \"Вера\": 8}\nwinner, best := \"\", -1\nfor name, v := range votes {\n\tif v > best || (v == best && name < winner) {\n\t\twinner, best = name, v\n\t}\n}\nfmt.Println(winner, best) // Борис 8\n```\nБез второй части условия программа печатала бы то Бориса, то Веру.\n\n## Подсчёт частоты\nСамая известная задача для словаря: сколько раз встретилось каждое слово. Помогает то, что у нового ключа значение сразу ноль:\n```go\nwords := strings.Fields(\"да нет да да\")\ncount := make(map[string]int)\nfor _, w := range words {\n\tcount[w]++\n}\nfmt.Println(count[\"да\"], count[\"нет\"]) // 3 1\n```\nКоманда `count[w]++` берёт текущее значение (для нового слова это 0), прибавляет единицу и записывает обратно. Проверять наличие ключа не нужно.\n\n### Группировка\nЗначением может быть срез. Так раскладывают данные по группам. Для нового ключа срез равен `nil`, и `append` к нему работает:\n```go\nwords := []string{\"кот\", \"дом\", \"лиса\", \"ёж\"}\ngroups := make(map[int][]string)\nfor _, w := range words {\n\tn := len([]rune(w))\n\tgroups[n] = append(groups[n], w)\n}\nfmt.Println(groups[3]) // [кот дом]\nfmt.Println(groups[4]) // [лиса]\n```\n\n## Множество через map\nМножество — набор значений без повторов, где важен один вопрос: «есть или нет?». Отдельного типа в Go нет, берут словарь со значениями `bool`:\n```go\nseen := make(map[int]bool)\nfor _, x := range []int{5, 3, 5, 8, 3} {\n\tif seen[x] {\n\t\tfmt.Println(\"повтор:\", x)\n\t\tcontinue\n\t}\n\tseen[x] = true\n}\nfmt.Println(\"разных:\", len(seen))\n// повтор: 5\n// повтор: 3\n// разных: 3\n```\nДля отсутствующего ключа `seen[x]` равно `false`, и проверка читается как обычная фраза. В чужом коде вы встретите также `map[int]struct{}`. Это то же множество, но значение не занимает памяти.\n\nПочему не срез и `slices.Contains`? Срез приходится просматривать с начала. Для десяти элементов разницы нет, а для ста тысяч словарь быстрее в тысячи раз.\n\n## Пакет maps\nВ стандартном пакете `maps` есть готовые помощники. Ключи словаря по порядку получают одной строкой:\n```go\nprices := map[string]int{\"чай\": 15, \"кофе\": 30}\nnames := slices.Sorted(maps.Keys(prices))\nfmt.Println(names) // [кофе чай]\n```\n`maps.Keys` выдаёт ключи по одному, а `slices.Sorted` собирает их в упорядоченный срез. Точно так же работает `maps.Values` для значений. Ещё две полезные функции:\n```go\na := map[string]int{\"x\": 1}\nb := maps.Clone(a)\nb[\"x\"] = 2\nfmt.Println(a[\"x\"], b[\"x\"])    // 1 2\nfmt.Println(maps.Equal(a, b)) // false\n```\n`Clone` создаёт независимую копию, `Equal` сравнивает два словаря. Сравнивать их знаком `==` нельзя.\n\nКопия нужна потому, что обычное присваивание `b := a` даёт второе имя **того же** словаря. То же касается функций: если передать словарь и изменить его внутри, изменения увидит вызывающий код, включая новые пары.\n\n## Запись в nil map\nНулевое значение словаря — `nil`. Читать из него можно, а писать нельзя:\n```go\nvar m map[string]int\nfmt.Println(m[\"чай\"], len(m)) // 0 0\nfmt.Println(m == nil)         // true\nm = make(map[string]int)\nm[\"чай\"] = 1\nfmt.Println(m) // map[чай:1]\n```\nБез строки с `make` программа остановилась бы с сообщением «assignment to entry in nil map». Здесь словарь отличается от среза: `append` к пустому срезу работает, а запись в пустой словарь — нет.\n\nТа же ошибка прячется во вложенных словарях. Внутренний словарь нужно создать отдельно:\n```go\nmarks := make(map[string]map[string]int)\nif marks[\"Анна\"] == nil {\n\tmarks[\"Анна\"] = make(map[string]int)\n}\nmarks[\"Анна\"][\"физика\"] = 5\nfmt.Println(marks) // map[Анна:map[физика:5]]\n```\n\n## Типичные ошибки\n- Рассчитывали на порядок `range`: на одном запуске ответ верный, на другом нет.\n- Объявили `var m map[string]int` и сразу начали писать.\n- Спутали «ключа нет» и «значение равно нулю»: нужна проверка `ok`.\n- Считали, что `b := a` копирует словарь.\n- Ищут значение перебором всех пар, хотя достаточно `m[key]`.\n\n## Итоги\n- `map[K]V` хранит пары «ключ — значение», ключи не повторяются.\n- `v, ok := m[key]` показывает, есть ли ключ.\n- `delete(m, key)` удаляет пару.\n- Порядок `range` случайный, для вывода упорядочивайте ключи.\n- `count[w]++` считает частоту, `map[T]bool` служит множеством.\n- В `nil`-словарь писать нельзя, создайте его через `make`.",
  "tasks": [
   {
    "q": "Составьте телефонную книгу и ответьте на запросы.\n\nВходные данные:\nВ первой строке количество записей n (от 1 до 100). Далее n строк: имя и номер через пробел, имена не повторяются. Затем количество запросов m (от 1 до 100) и m имён, каждое в своей строке. Имена и номера без пробелов.\n\nВыходные данные:\nНа каждый запрос одна строка: номер или «не найден».",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tbook := make(map[string]string)\n\tfor range n {\n\t\tvar name, phone string\n\t\tfmt.Scan(&name, &phone)\n\t\t// запишите пару в book\n\t}\n\t// прочитайте m и ответьте на запросы\n}",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tbook := make(map[string]string)\n\tfor range n {\n\t\tvar name, phone string\n\t\tfmt.Scan(&name, &phone)\n\t\tbook[name] = phone\n\t}\n\tvar m int\n\tfmt.Scan(&m)\n\tfor range m {\n\t\tvar name string\n\t\tfmt.Scan(&name)\n\t\tif phone, ok := book[name]; ok {\n\t\t\tfmt.Println(phone)\n\t\t} else {\n\t\t\tfmt.Println(\"не найден\")\n\t\t}\n\t}\n}",
    "method": "Номер храним строкой: в нём бывают плюс и нули в начале, и складывать номера никто не будет. Наличие имени проверяем вторым значением ok.",
    "tests": [
     {
      "input": "2\nАнна 992\nБорис 055\n2\nБорис\nВера",
      "expected": "055\nне найден"
     },
     {
      "input": "1\nAli 1\n1\nAli",
      "expected": "1"
     },
     {
      "input": "1\nAli 1\n2\nali\nAli",
      "expected": "не найден\n1"
     }
    ]
   },
   {
    "q": "Посчитайте, сколько раз встретилось каждое слово, и выведите результат по алфавиту.\n\nВходные данные:\nВ первой строке количество слов n (от 1 до 1000). Далее n слов маленькими латинскими буквами через пробел или с новой строки.\n\nВыходные данные:\nДля каждого разного слова строка: слово, двоеточие, пробел и количество. Порядок по алфавиту.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"maps\"\n\t\"slices\"\n)\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tcount := make(map[string]int)\n\tfor range n {\n\t\tvar w string\n\t\tfmt.Scan(&w)\n\t\t// увеличьте счётчик слова\n\t}\n\tfor _, w := range slices.Sorted(maps.Keys(count)) {\n\t\tfmt.Println(w)\n\t}\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"maps\"\n\t\"slices\"\n)\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tcount := make(map[string]int)\n\tfor range n {\n\t\tvar w string\n\t\tfmt.Scan(&w)\n\t\tcount[w]++\n\t}\n\tfor _, w := range slices.Sorted(maps.Keys(count)) {\n\t\tfmt.Printf(\"%s: %d\\n\", w, count[w])\n\t}\n}",
    "method": "Новый ключ начинается с нуля, поэтому count[w]++ работает без проверок. Обход словаря идёт в случайном порядке, а задание требует алфавитный, значит, сначала упорядочиваем ключи.",
    "tests": [
     {
      "input": "5\ngo is fun go go",
      "expected": "fun: 1\ngo: 3\nis: 1"
     },
     {
      "input": "1\na",
      "expected": "a: 1"
     },
     {
      "input": "4\nb a b a",
      "expected": "a: 2\nb: 2"
     }
    ]
   },
   {
    "q": "Найдите первое число, которое встретилось повторно, то есть то, чьё второе появление случилось раньше всех.\n\nВходные данные:\nВ первой строке количество чисел n (от 1 до 100000). Во второй n целых чисел (от -1000000 до 1000000) через пробел.\n\nВыходные данные:\nНайденное число или слово «нет».",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tseen := make(map[int]bool)\n\tfor range n {\n\t\tvar x int\n\t\tfmt.Scan(&x)\n\t\t// было ли такое число раньше?\n\t}\n\tfmt.Println(\"нет\", len(seen))\n}",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tseen := make(map[int]bool)\n\tfor range n {\n\t\tvar x int\n\t\tfmt.Scan(&x)\n\t\tif seen[x] {\n\t\t\tfmt.Println(x)\n\t\t\treturn\n\t\t}\n\t\tseen[x] = true\n\t}\n\tfmt.Println(\"нет\")\n}",
    "method": "Словарь служит множеством уже виденных чисел. Как только число нашлось в нём, печатаем ответ и выходим из main. Если сравнивать каждое число со всеми предыдущими, при ста тысячах чисел программа работала бы очень долго.",
    "tests": [
     {
      "input": "6\n1 2 3 2 1 3",
      "expected": "2"
     },
     {
      "input": "3\n1 2 3",
      "expected": "нет"
     },
     {
      "input": "2\n0 0",
      "expected": "0"
     }
    ]
   },
   {
    "q": "Проверьте, являются ли два слова анаграммами, то есть состоят ли они из одних и тех же букв в разном порядке. Размер букв не важен.\n\nВходные данные:\nДва слова через пробел, русские или латинские (от 1 до 100 букв).\n\nВыходные данные:\nСлово «да» или «нет».",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\nfunc letters(s string) map[rune]int {\n\tcount := make(map[rune]int)\n\t// посчитайте буквы слова в нижнем регистре\n\treturn count\n}\n\nfunc main() {\n\tvar a, b string\n\tfmt.Scan(&a, &b)\n\ta, b = strings.ToLower(a), strings.ToLower(b)\n\t// сравните letters(a) и letters(b)\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"maps\"\n\t\"strings\"\n)\n\nfunc letters(s string) map[rune]int {\n\tcount := make(map[rune]int)\n\tfor _, r := range strings.ToLower(s) {\n\t\tcount[r]++\n\t}\n\treturn count\n}\n\nfunc main() {\n\tvar a, b string\n\tfmt.Scan(&a, &b)\n\tif maps.Equal(letters(a), letters(b)) {\n\t\tfmt.Println(\"да\")\n\t} else {\n\t\tfmt.Println(\"нет\")\n\t}\n}",
    "method": "Ключ — руна, значение — количество. Если словари частот равны, слова состоят из одинаковых букв. Знаком == словари сравнить нельзя, нужна maps.Equal. Другой способ — упорядочить буквы обоих слов и сравнить.",
    "tests": [
     {
      "input": "Кабан банка",
      "expected": "да"
     },
     {
      "input": "aab abb",
      "expected": "нет"
     },
     {
      "input": "Go og",
      "expected": "да"
     }
    ]
   },
   {
    "q": "Ведите склад. Команда add увеличивает количество товара, команда sell уменьшает. Если товара нет или не хватает, продажа не проходит. Когда количество стало нулевым, товар удаляется из словаря.\n\nВходные данные:\nВ первой строке количество команд n (от 1 до 100). Далее n строк: команда add или sell, название товара латинскими буквами и количество (от 1 до 1000).\n\nВыходные данные:\nДля каждой неудачной продажи строка «мало: название». В конце строка «Товаров: k» — сколько разных товаров осталось, и содержимое словаря, напечатанное через fmt.Println.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tstock := make(map[string]int)\n\tfor range n {\n\t\tvar cmd, name string\n\t\tvar k int\n\t\tfmt.Scan(&cmd, &name, &k)\n\t\tswitch {\n\t\tcase cmd == \"add\":\n\t\t\tstock[name] += k\n\t\tcase stock[name] < k:\n\t\t\tfmt.Println(\"мало:\", name)\n\t\tdefault:\n\t\t\tstock[name] -= k\n\t\t\tif stock[name] == 0 {\n\t\t\t\tdelete(stock, name)\n\t\t\t}\n\t\t}\n\t}\n\tfmt.Println(\"Товаров:\", len(stock))\n\tfmt.Println(stock)\n}",
    "method": "Отсутствующий товар имеет количество 0, поэтому одна проверка закрывает оба случая: «нет совсем» и «не хватает». Чтение несуществующего ключа не создаёт пару. Println печатает ключи по порядку, и вывод получается постоянным.",
    "tests": [
     {
      "input": "4\nadd tea 5\nsell tea 2\nsell milk 1\nadd rice 3",
      "expected": "мало: milk\nТоваров: 2\nmap[rice:3 tea:3]"
     },
     {
      "input": "2\nadd tea 5\nsell tea 5",
      "expected": "Товаров: 0\nmap[]"
     },
     {
      "input": "2\nadd a 1\nsell a 2",
      "expected": "мало: a\nТоваров: 1\nmap[a:1]"
     }
    ]
   },
   {
    "q": "Разделите слова на группы по первой букве.\n\nВходные данные:\nОдна строка: от 1 до 100 слов маленькими латинскими буквами через пробел.\n\nВыходные данные:\nДля каждой первой буквы по алфавиту строка: буква, двоеточие, пробел и слова этой группы через запятую и пробел в том порядке, в котором они введены.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"maps\"\n\t\"os\"\n\t\"slices\"\n\t\"strings\"\n)\n\nfunc main() {\n\tsc := bufio.NewScanner(os.Stdin)\n\tsc.Scan()\n\tgroups := make(map[string][]string)\n\tfor _, w := range strings.Fields(sc.Text()) {\n\t\tkey := w[:1]\n\t\tgroups[key] = append(groups[key], w)\n\t}\n\tfor _, key := range slices.Sorted(maps.Keys(groups)) {\n\t\tfmt.Printf(\"%s: %s\\n\", key, strings.Join(groups[key], \", \"))\n\t}\n}",
    "method": "Значение словаря — срез слов. Для новой буквы он равен nil, и append сам создаст его. Запись w[:1] берёт первый байт, для латинских букв это ровно одна буква.",
    "tests": [
     {
      "input": "tea rice tomato apple",
      "expected": "a: apple\nr: rice\nt: tea, tomato"
     },
     {
      "input": "go",
      "expected": "g: go"
     },
     {
      "input": "b a b",
      "expected": "a: a\nb: b, b"
     }
    ]
   },
   {
    "q": "Найдите в ряду два числа, которые в сумме дают заданное. Решите за один проход с помощью словаря, без вложенных циклов.\n\nВходные данные:\nВ первой строке два целых числа: n (от 2 до 100000) и нужная сумма (от -1000000 до 1000000). Во второй n целых чисел (от -1000000 до 1000000).\n\nВыходные данные:\nНомера двух чисел через пробел (нумерация с нуля, меньший первым) или «нет». Если пар несколько, нужна та, чей больший номер наименьший, а среди них с наибольшим меньшим номером.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tvar n, target int\n\tfmt.Scan(&n, &target)\n\tposition := make(map[int]int)\n\tfor i := range n {\n\t\tvar x int\n\t\tfmt.Scan(&x)\n\t\tif j, ok := position[target-x]; ok {\n\t\t\tfmt.Println(j, i)\n\t\t\treturn\n\t\t}\n\t\tposition[x] = i\n\t}\n\tfmt.Println(\"нет\")\n}",
    "method": "Для каждого числа x нужна пара target - x. Словарь хранит, где какое число стояло, и отвечает сразу. Проверяем до записи, чтобы число не сложилось само с собой. Без ok не обойтись: номер 0 — правильный ответ, а не признак отсутствия. При повторе числа записывается более поздний номер.",
    "tests": [
     {
      "input": "4 9\n2 7 11 15",
      "expected": "0 1"
     },
     {
      "input": "3 6\n3 1 3",
      "expected": "0 2"
     },
     {
      "input": "2 10\n5 4",
      "expected": "нет"
     }
    ]
   },
   {
    "q": "Подведите итоги голосования: выведите кандидатов по убыванию голосов, при равенстве — по алфавиту.\n\nВходные данные:\nВ первой строке количество голосов n (от 1 до 1000). Далее n имён латинскими буквами через пробел или с новой строки. Разных имён не больше 50.\n\nВыходные данные:\nДля каждого кандидата строка: место, точка, пробел, имя, пробел и количество голосов. Места идут подряд с единицы.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tvotes := make(map[string]int)\n\tfor range n {\n\t\tvar name string\n\t\tfmt.Scan(&name)\n\t\tvotes[name]++\n\t}\n\tfor place := 1; len(votes) > 0; place++ {\n\t\tleader := \"\"\n\t\tfor name, v := range votes {\n\t\t\tif v > votes[leader] || (v == votes[leader] && name < leader) {\n\t\t\t\tleader = name\n\t\t\t}\n\t\t}\n\t\tfmt.Printf(\"%d. %s %d\\n\", place, leader, votes[leader])\n\t\tdelete(votes, leader)\n\t}\n}",
    "method": "Каждый раз находим лучшего, печатаем и удаляем его, пока словарь не опустеет. У пустого имени голосов 0, поэтому первый же кандидат его заменит. Сравнение имён при равенстве делает ответ независимым от случайного порядка обхода. Для больших списков позже научимся сортировать быстрее.",
    "tests": [
     {
      "input": "5\nVera Ali Vera Boris Ali",
      "expected": "1. Ali 2\n2. Vera 2\n3. Boris 1"
     },
     {
      "input": "1\nAli",
      "expected": "1. Ali 1"
     },
     {
      "input": "4\na b b b",
      "expected": "1. b 3\n2. a 1"
     }
    ]
   },
   {
    "q": "Сравните два списка покупок. Найдите, что есть в обоих, и что есть только в первом.\n\nВходные данные:\nДве строки: в каждой от 1 до 100 слов латинскими буквами через пробел. Внутри списка слова могут повторяться.\n\nВыходные данные:\nДве строки: «Общие: ...» и «Только в первом: ...». Слова идут по алфавиту через пробел и без повторов. Если слов нет, вместо них стоит знак -.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"maps\"\n\t\"os\"\n\t\"slices\"\n\t\"strings\"\n)\n\nfunc toSet(line string) map[string]bool {\n\tset := make(map[string]bool)\n\tfor _, w := range strings.Fields(line) {\n\t\tset[w] = true\n\t}\n\treturn set\n}\n\nfunc show(set map[string]bool) string {\n\tif len(set) == 0 {\n\t\treturn \"-\"\n\t}\n\treturn strings.Join(slices.Sorted(maps.Keys(set)), \" \")\n}\n\nfunc main() {\n\tsc := bufio.NewScanner(os.Stdin)\n\tsc.Scan()\n\tfirst := toSet(sc.Text())\n\tsc.Scan()\n\tsecond := toSet(sc.Text())\n\tcommon := make(map[string]bool)\n\tonly := make(map[string]bool)\n\tfor w := range first {\n\t\tif second[w] {\n\t\t\tcommon[w] = true\n\t\t} else {\n\t\t\tonly[w] = true\n\t\t}\n\t}\n\tfmt.Println(\"Общие:\", show(common))\n\tfmt.Println(\"Только в первом:\", show(only))\n}",
    "method": "Превращаем строки в множества, повторы исчезают сами. Затем каждое слово первого множества ищем во втором. Одинаковые действия вынесены в функции toSet и show.",
    "tests": [
     {
      "input": "tea milk bread tea\nmilk rice tea",
      "expected": "Общие: milk tea\nТолько в первом: bread"
     },
     {
      "input": "a b\nc d",
      "expected": "Общие: -\nТолько в первом: a b"
     },
     {
      "input": "x\nx",
      "expected": "Общие: x\nТолько в первом: -"
     }
    ]
   },
   {
    "q": "Составьте таблицу оценок. Для каждого ученика найдите средний балл по каждому предмету.\n\nВходные данные:\nВ первой строке количество оценок n (от 1 до 500). Далее n строк: имя ученика, предмет (оба слова латинскими буквами) и оценка от 2 до 5.\n\nВыходные данные:\nУченики по алфавиту. Сначала строка с именем, затем для каждого его предмета по алфавиту строка: два пробела, предмет, двоеточие, пробел и среднее с одним знаком после точки.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"maps\"\n\t\"slices\"\n)\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tmarks := make(map[string]map[string][]int)\n\tfor range n {\n\t\tvar name, subject string\n\t\tvar mark int\n\t\tfmt.Scan(&name, &subject, &mark)\n\t\tif marks[name] == nil {\n\t\t\tmarks[name] = make(map[string][]int)\n\t\t}\n\t\tmarks[name][subject] = append(marks[name][subject], mark)\n\t}\n\tfor _, name := range slices.Sorted(maps.Keys(marks)) {\n\t\tfmt.Println(name)\n\t\tsubjects := marks[name]\n\t\tfor _, subject := range slices.Sorted(maps.Keys(subjects)) {\n\t\t\tsum := 0\n\t\t\tfor _, m := range subjects[subject] {\n\t\t\t\tsum += m\n\t\t\t}\n\t\t\tavg := float64(sum) / float64(len(subjects[subject]))\n\t\t\tfmt.Printf(\"  %s: %.1f\\n\", subject, avg)\n\t\t}\n\t}\n}",
    "method": "Внешний словарь находит ученика, внутренний — предмет, а срез хранит оценки. Внутренний словарь создаём при первой встрече с учеником, иначе запись в nil остановит программу. Срез создавать не нужно: append работает и с nil.",
    "tests": [
     {
      "input": "4\nVera math 5\nAli math 4\nVera art 3\nVera math 4",
      "expected": "Ali\n  math: 4.0\nVera\n  art: 3.0\n  math: 4.5"
     },
     {
      "input": "1\nAli go 5",
      "expected": "Ali\n  go: 5.0"
     },
     {
      "input": "3\nB x 2\nB x 2\nB x 3",
      "expected": "B\n  x: 2.3"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что хранит map?",
    "o": [
     "Ряд значений по номерам",
     "Только строки",
     "Пары «ключ — значение»",
     "Упорядоченный список"
    ],
    "a": 2,
    "e": "Значение находят по ключу, а не по номеру."
   },
   {
    "q": "Что вернёт m[\"нет\"] для map[string]int, если такого ключа нет?",
    "o": [
     "0",
     "Программа остановится",
     "nil",
     "-1"
    ],
    "a": 0,
    "e": "Возвращается нулевое значение типа, для int это 0."
   },
   {
    "q": "Как узнать, есть ли ключ key в словаре m?",
    "o": [
     "m.has(key)",
     "_, ok := m[key]",
     "len(m[key]) > 0",
     "m[key] != nil"
    ],
    "a": 1,
    "e": "Второе значение равно true, если ключ есть."
   },
   {
    "q": "В каком порядке range обходит словарь?",
    "o": [
     "В порядке добавления",
     "По алфавиту ключей",
     "В случайном",
     "По возрастанию значений"
    ],
    "a": 2,
    "e": "Go нарочно перемешивает порядок, рассчитывать на него нельзя."
   },
   {
    "q": "Что будет при записи в словарь, объявленный как var m map[string]int?",
    "o": [
     "Словарь создастся сам",
     "Запись молча пропадёт",
     "Программа остановится с ошибкой",
     "Ошибка компиляции"
    ],
    "a": 2,
    "e": "Такой словарь равен nil, сначала нужен make."
   },
   {
    "q": "Что делает delete(m, key), если ключа нет?",
    "o": [
     "Останавливает программу",
     "Возвращает false",
     "Ничего",
     "Очищает весь словарь"
    ],
    "a": 2,
    "e": "Удаление отсутствующего ключа безопасно."
   },
   {
    "q": "Почему count[w]++ работает для нового слова?",
    "o": [
     "range заранее создаёт все ключи",
     "Значение нового ключа считается нулём",
     "++ проверяет наличие ключа",
     "make заполняет словарь словами"
    ],
    "a": 1,
    "e": "К нулю прибавляется единица, и результат записывается по этому ключу."
   },
   {
    "q": "b := a, где a — словарь. Затем b[\"x\"] = 1. Что с a?",
    "o": [
     "Не изменится",
     "В нём тоже появится ключ x",
     "Станет равен nil",
     "Программа не соберётся"
    ],
    "a": 1,
    "e": "Оба имени указывают на один словарь. Независимую копию делает maps.Clone."
   },
   {
    "q": "Что не может быть ключом словаря?",
    "o": [
     "Строка",
     "Число",
     "Руна",
     "Срез"
    ],
    "a": 3,
    "e": "Ключи сравнивают знаком ==, а для срезов он не работает."
   },
   {
    "q": "Что даёт slices.Sorted(maps.Keys(m))?",
    "o": [
     "Упорядоченный словарь",
     "Срез ключей по порядку",
     "Срез значений по порядку",
     "Количество ключей"
    ],
    "a": 1,
    "e": "Полученный срез удобно обойти циклом, когда важен порядок вывода."
   }
  ]
 },
 {
  "id": "go-3-1",
  "body": "## Две новые идеи\nВ этом уроке две темы, которые почти всегда встречаются вместе. **Структура** объединяет несколько значений в одно целое: имя, возраст и адрес становятся одним «человеком». **Указатель** хранит не само значение, а место, где оно лежит. Начнём с указателей, потому что вы давно ими пользуетесь: знак `&` в `fmt.Scan(&x)` создаёт именно указатель.\n\n## Указатель\nКаждая переменная лежит в памяти по какому-то **адресу**. Представьте дом: в доме живёт значение, а адрес написан на конверте. Если передать кому-то фотографию дома, он может её разрисовать, но дом не изменится. А если дать адрес, можно приехать и перекрасить сам дом.\n\nУказатель — это переменная, в которой записан адрес.\n\n### & и *\nДва знака делают противоположные вещи:\n- `&x` — взять адрес переменной `x`;\n- `*p` — обратиться к значению, которое лежит по адресу `p`.\n\n```go\nx := 10\np := &x\nfmt.Println(*p) // 10\n*p = 25\nfmt.Println(x) // 25\n```\nМы изменили `x`, ни разу не написав его имя слева: `*p` и `x` — это одно и то же место в памяти. Действие `*p` называют **разыменованием**.\n\nТип указателя пишут со звёздочкой впереди: `*int` — «указатель на int». Если напечатать сам указатель, увидите адрес вроде `0xc000012028`. Он меняется от запуска к запуску, и смотреть на него незачем.\n\n### Указатель в функции\nФункция получает копию аргумента, поэтому изменить переменную вызывающего кода не может. С указателем может:\n```go\npackage main\n\nimport \"fmt\"\n\nfunc addBonus(score *int, bonus int) {\n\t*score += bonus\n}\n\nfunc main() {\n\tpoints := 100\n\taddBonus(&points, 50)\n\tfmt.Println(points) // 150\n}\n```\nКопируется и указатель, но копия адреса ведёт в то же место. Теперь понятно, как работает `Scan`: она получает адрес и кладёт туда прочитанное. Без `&` она получила бы только копию числа.\n\n## nil\nНулевое значение указателя — `nil`, то есть «никуда не указывает». Обратиться к значению через `nil` нельзя: программа остановится с сообщением «invalid memory address or nil pointer dereference».\n```go\nvar p *int\nfmt.Println(p == nil) // true\nif p != nil {\n\tfmt.Println(*p)\n}\nn := 7\np = &n\nif p != nil {\n\tfmt.Println(*p) // 7\n}\n```\n`nil` удобен, чтобы показать отсутствие: функция поиска возвращает указатель на найденное или `nil`. Вызывающий код обязан это проверить.\n\n> Возвращать указатель на переменную, созданную внутри функции, в Go безопасно. Память не освободится, пока на неё кто-то указывает.\n\nУказатель на новое значение можно получить и функцией `new`: `new(int)` создаёт ноль и возвращает его адрес. Начиная с Go 1.26 она принимает и значение: `new(42)`.\n\n## Структура\nДопустим, нужно хранить товары: название, цену и количество. Три отдельных среза легко перепутать. Опишем свой тип:\n```go\npackage main\n\nimport \"fmt\"\n\ntype Product struct {\n\tName  string\n\tPrice int\n\tCount int\n}\n\nfunc main() {\n\tp := Product{Name: \"Чай\", Price: 15, Count: 3}\n\tfmt.Println(p.Name, p.Price) // Чай 15\n\tp.Count--\n\tfmt.Println(p)           // {Чай 15 2}\n\tfmt.Printf(\"%+v\\n\", p)   // {Name:Чай Price:15 Count:2}\n}\n```\n- `type Product struct` объявляет новый тип;\n- внутри перечислены **поля** — имена и типы;\n- к полю обращаются через точку: `p.Name`.\n\nТип обычно описывают вне функций, рядом с ними. Создавать значение лучше с именами полей: так видно, что есть что, и порядок не важен. Пропущенные поля получают нулевые значения:\n```go\npackage main\n\nimport \"fmt\"\n\ntype Product struct {\n\tName  string\n\tPrice int\n}\n\nfunc main() {\n\tvar empty Product\n\tp := Product{Name: \"Хлеб\"}\n\tfmt.Printf(\"%+v\\n\", empty) // {Name: Price:0}\n\tfmt.Printf(\"%+v\\n\", p)     // {Name:Хлеб Price:0}\n}\n```\nГлагол `%+v` печатает структуру вместе с именами полей, он незаменим при поиске ошибок.\n\nИмя поля с большой буквы видно из других пакетов, с маленькой — только внутри своего. Пока у нас один пакет, разницы нет, подробнее поговорим в уроке о пакетах.\n\n### Срез структур\nТак хранят списки. Тип внутри фигурных скобок можно не повторять:\n```go\ntype Product struct {\n\tName  string\n\tPrice int\n}\nitems := []Product{\n\t{Name: \"Чай\", Price: 15},\n\t{Name: \"Кофе\", Price: 30},\n}\ntotal := 0\nfor _, it := range items {\n\ttotal += it.Price\n}\nfmt.Println(total) // 45\nfor i := range items {\n\titems[i].Price += 5\n}\nfmt.Println(items) // [{Чай 20} {Кофе 35}]\n```\nПомните: `it` в цикле — копия. Чтобы изменить элемент, нужен индекс.\n\n## Указатель на структуру\nСтруктура копируется при присваивании и при передаче в функцию — со всеми полями. Чтобы функция изменила оригинал, передайте указатель:\n```go\npackage main\n\nimport \"fmt\"\n\ntype User struct {\n\tName  string\n\tLevel int\n}\n\nfunc levelUp(u *User) {\n\tu.Level++\n}\n\nfunc main() {\n\ta := User{Name: \"Анна\", Level: 1}\n\tb := a // независимая копия\n\tb.Name = \"Борис\"\n\tlevelUp(&a)\n\tfmt.Println(a, b) // {Анна 2} {Борис 1}\n\n\tp := &User{Name: \"Вера\"}\n\tp.Level = 10\n\tfmt.Println(p.Name, p.Level) // Вера 10\n}\n```\nПисать `(*u).Level` не нужно: Go сам переходит по указателю, когда видит точку. Запись `&User{...}` сразу создаёт структуру и даёт указатель на неё.\n\nКогда что выбирать? Указатель нужен, если функция меняет структуру или структура большая и копировать её дорого. Маленькое значение, которое только читают, передают обычным способом: так проще и безопаснее.\n\n### Структуры в map\nПоле структуры внутри словаря нельзя изменить напрямую:\n```go\ntype User struct{ Level int }\nusers := map[string]User{\"Анна\": {Level: 1}}\nusers[\"Анна\"].Level = 5 // ошибка компиляции: cannot assign to struct field\n```\nЕсть два выхода: достать копию, изменить и записать обратно либо хранить в словаре указатели:\n```go\ntype User struct{ Level int }\nusers := map[string]*User{\"Анна\": {Level: 1}}\nusers[\"Анна\"].Level = 5\nfmt.Println(users[\"Анна\"].Level) // 5\nfmt.Println(users[\"Борис\"] == nil) // true\n```\nДля отсутствующего ключа такой словарь вернёт `nil`, и обращение к полю остановит программу. Проверяйте наличие.\n\n## Вложенные структуры\nПолем может быть другая структура:\n```go\npackage main\n\nimport \"fmt\"\n\ntype Address struct {\n\tCity   string\n\tStreet string\n}\n\ntype Person struct {\n\tName string\n\tHome Address\n}\n\nfunc main() {\n\tp := Person{\n\t\tName: \"Анна\",\n\t\tHome: Address{City: \"Душанбе\", Street: \"Рудаки\"},\n\t}\n\tp.Home.Street = \"Айни\"\n\tfmt.Println(p.Home.City, p.Home.Street) // Душанбе Айни\n}\n```\n\nСтруктура не может содержать поле своего же типа: размер получился бы бесконечным. А указатель на свой тип — может. Так строят **связный список**, где каждый элемент знает следующий:\n```go\npackage main\n\nimport \"fmt\"\n\ntype Node struct {\n\tValue int\n\tNext  *Node\n}\n\nfunc main() {\n\tthird := &Node{Value: 30}\n\tsecond := &Node{Value: 20, Next: third}\n\tfirst := &Node{Value: 10, Next: second}\n\tfor n := first; n != nil; n = n.Next {\n\t\tfmt.Print(n.Value, \" \")\n\t}\n\tfmt.Println() // 10 20 30\n}\n```\nПоследний элемент никуда не указывает, его `Next` равен `nil`, и на этом цикл заканчивается.\n\n## Сравнение структур\nСтруктуры одного типа сравнивают знаком `==`. Они равны, если равны все поля:\n```go\ntype Point struct{ X, Y int }\na := Point{1, 2}\nb := Point{1, 2}\nfmt.Println(a == b)   // true\nfmt.Println(&a == &b) // false\nvisited := map[Point]bool{a: true}\nfmt.Println(visited[b]) // true\n```\nУказатели сравниваются по адресу: `&a` и `&b` — разные места, хотя значения одинаковы. Такую структуру можно сделать ключом словаря, это удобно для координат.\n\nЕсли среди полей есть срез или словарь, `==` не скомпилируется.\n\nЗдесь значения перечислены без имён полей: `Point{1, 2}`. Для маленьких структур это допустимо, но порядок должен точно совпадать с объявлением.\n\n## Типичные ошибки\n- Не проверили `nil` перед обращением к полю.\n- Передали структуру по значению и удивились, что она не изменилась.\n- Изменили копию из `range`, а не элемент среза.\n- Поставили звёздочку там, где хватает точки: `*p.Name` — это разыменование поля, а не структуры.\n- Используют указатели везде «на всякий случай». Без нужды они только усложняют код.\n\n## Итоги\n- `&x` даёт адрес, `*p` — значение по адресу.\n- Через указатель функция меняет переменную вызывающего кода.\n- `nil` — указатель в никуда, его нужно проверять.\n- `type T struct { ... }` объединяет поля, доступ через точку.\n- Структуры копируются целиком, `p.Поле` работает и через указатель.\n- Структуры из сравнимых полей сравнивают знаком `==` и используют как ключи.",
  "tasks": [
   {
    "q": "Напишите функцию swap, которая меняет местами значения двух переменных через указатели.\n\nВходные данные:\nДва целых числа через пробел (от -1000 до 1000).\n\nВыходные данные:\nЧисла после обмена через пробел.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\nfunc swap(a, b *int) {\n\t// поменяйте значения по адресам a и b\n}\n\nfunc main() {\n\tvar x, y int\n\tfmt.Scan(&x, &y)\n\tswap(&x, &y)\n\tfmt.Println(x, y)\n}",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc swap(a, b *int) {\n\t*a, *b = *b, *a\n}\n\nfunc main() {\n\tvar x, y int\n\tfmt.Scan(&x, &y)\n\tswap(&x, &y)\n\tfmt.Println(x, y)\n}",
    "method": "Менять нужно значения, а не сами указатели: запись a, b = b, a обменяла бы только копии адресов внутри функции. Звёздочка слева от знака = означает «записать по этому адресу».",
    "tests": [
     {
      "input": "1 2",
      "expected": "2 1"
     },
     {
      "input": "5 5",
      "expected": "5 5"
     },
     {
      "input": "-3 0",
      "expected": "0 -3"
     }
    ]
   },
   {
    "q": "Опишите структуру Rect с полями Width и Height и функцию area, которая принимает Rect и возвращает площадь. Найдите прямоугольник с наибольшей площадью.\n\nВходные данные:\nВ первой строке количество прямоугольников n (от 1 до 100). Далее n строк по два целых числа: ширина и высота (от 1 до 1000).\n\nВыходные данные:\nШирина, высота и площадь самого большого прямоугольника через пробел. При равенстве берите первый.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Rect struct {\n\t// опишите два поля\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\t// прочитайте прямоугольники и найдите лучший\n}",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Rect struct {\n\tWidth  int\n\tHeight int\n}\n\nfunc area(r Rect) int {\n\treturn r.Width * r.Height\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tvar best Rect\n\tfor range n {\n\t\tvar r Rect\n\t\tfmt.Scan(&r.Width, &r.Height)\n\t\tif area(r) > area(best) {\n\t\t\tbest = r\n\t\t}\n\t}\n\tfmt.Println(best.Width, best.Height, area(best))\n}",
    "method": "Читать можно прямо в поля: &r.Width — адрес поля. У пустой структуры площадь равна нулю, поэтому первый прямоугольник её обязательно заменит. Строгое сравнение оставляет первый из равных. Структура маленькая и не меняется, указатель не нужен.",
    "tests": [
     {
      "input": "3\n2 3\n4 4\n1 10",
      "expected": "4 4 16"
     },
     {
      "input": "2\n2 6\n3 4",
      "expected": "2 6 12"
     },
     {
      "input": "1\n1 1",
      "expected": "1 1 1"
     }
    ]
   },
   {
    "q": "Опишите структуру Student с полями Name и Score. Прочитайте список и выведите учеников, чей балл не ниже среднего.\n\nВходные данные:\nВ первой строке количество учеников n (от 1 до 100). Далее n строк: имя без пробелов и балл (от 0 до 100).\n\nВыходные данные:\nСначала строка «Среднее: » и среднее с одним знаком после точки. Затем имена подходящих учеников в исходном порядке, каждое в своей строке.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Student struct {\n\tName  string\n\tScore int\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tstudents := make([]Student, n)\n\tsum := 0\n\tfor i := range students {\n\t\tfmt.Scan(&students[i].Name, &students[i].Score)\n\t\tsum += students[i].Score\n\t}\n\t// выведите среднее и подходящие имена\n}",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Student struct {\n\tName  string\n\tScore int\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tstudents := make([]Student, n)\n\tsum := 0\n\tfor i := range students {\n\t\tfmt.Scan(&students[i].Name, &students[i].Score)\n\t\tsum += students[i].Score\n\t}\n\tfmt.Printf(\"Среднее: %.1f\\n\", float64(sum)/float64(n))\n\tfor _, s := range students {\n\t\tif s.Score*n >= sum {\n\t\t\tfmt.Println(s.Name)\n\t\t}\n\t}\n}",
    "method": "Одна структура держит имя и балл вместе, их невозможно перепутать. Для чтения нужен элемент по индексу, потому что range выдал бы копию. Сравнение умножено на n, чтобы не терять точность.",
    "tests": [
     {
      "input": "3\nAnna 80\nBoris 50\nVera 65",
      "expected": "Среднее: 65.0\nAnna\nVera"
     },
     {
      "input": "1\nAli 0",
      "expected": "Среднее: 0.0\nAli"
     },
     {
      "input": "2\nA 1\nB 2",
      "expected": "Среднее: 1.5\nB"
     }
    ]
   },
   {
    "q": "Напишите функцию transfer, которая переводит деньги между двумя счетами. Счёт — структура с полями Owner и Balance. Функция получает указатели и возвращает false, если денег не хватает; тогда счета не меняются.\n\nВходные данные:\nВ первой строке два целых числа — остатки Анны и Бориса (от 0 до 10000). Во второй количество переводов n (от 1 до 100). Далее n строк: направление (A — от Анны к Борису, B — наоборот) и сумма (от 1 до 10000).\n\nВыходные данные:\nДля каждого неудачного перевода строка «отказ». В конце две строки: имя и остаток через пробел, сначала Анна, потом Борис.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Account struct {\n\tOwner   string\n\tBalance int\n}\n\nfunc transfer(from, to *Account, sum int) bool {\n\t// проверьте остаток и измените оба счёта\n\treturn false\n}\n\nfunc main() {\n\tanna := Account{Owner: \"Анна\"}\n\tboris := Account{Owner: \"Борис\"}\n\tfmt.Scan(&anna.Balance, &boris.Balance)\n\t// обработайте переводы\n\tfmt.Println(anna.Owner, anna.Balance)\n\tfmt.Println(boris.Owner, boris.Balance)\n}",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Account struct {\n\tOwner   string\n\tBalance int\n}\n\nfunc transfer(from, to *Account, sum int) bool {\n\tif from.Balance < sum {\n\t\treturn false\n\t}\n\tfrom.Balance -= sum\n\tto.Balance += sum\n\treturn true\n}\n\nfunc main() {\n\tanna := Account{Owner: \"Анна\"}\n\tboris := Account{Owner: \"Борис\"}\n\tvar n int\n\tfmt.Scan(&anna.Balance, &boris.Balance, &n)\n\tfor range n {\n\t\tvar dir string\n\t\tvar sum int\n\t\tfmt.Scan(&dir, &sum)\n\t\tfrom, to := &anna, &boris\n\t\tif dir == \"B\" {\n\t\t\tfrom, to = to, from\n\t\t}\n\t\tif !transfer(from, to, sum) {\n\t\t\tfmt.Println(\"отказ\")\n\t\t}\n\t}\n\tfmt.Println(anna.Owner, anna.Balance)\n\tfmt.Println(boris.Owner, boris.Balance)\n}",
    "method": "Сначала проверка, потом изменения: иначе деньги спишутся, но не придут. Через указатели функция меняет настоящие счета. Направление задаём обменом двух указателей, сами структуры при этом не копируются.",
    "tests": [
     {
      "input": "100 50\n2\nA 30\nB 100",
      "expected": "отказ\nАнна 70\nБорис 80"
     },
     {
      "input": "0 10\n1\nB 10",
      "expected": "Анна 10\nБорис 0"
     },
     {
      "input": "5 5\n2\nA 6\nB 6",
      "expected": "отказ\nотказ\nАнна 5\nБорис 5"
     }
    ]
   },
   {
    "q": "Напишите функцию find, которая ищет товар по названию в срезе и возвращает указатель на элемент или nil. С её помощью измените цены.\n\nВходные данные:\nВ первой строке количество товаров n (от 1 до 100). Далее n строк: название без пробелов и цена (от 1 до 10000). Затем количество изменений m (от 1 до 100) и m строк: название и новая цена.\n\nВыходные данные:\nДля каждого неизвестного товара строка «нет товара: название». В конце все товары в исходном порядке: название и цена через пробел.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Product struct {\n\tName  string\n\tPrice int\n}\n\nfunc find(items []Product, name string) *Product {\n\tfor i := range items {\n\t\tif items[i].Name == name {\n\t\t\treturn &items[i]\n\t\t}\n\t}\n\treturn nil\n}\n\nfunc main() {\n\tvar n, m int\n\tfmt.Scan(&n)\n\titems := make([]Product, n)\n\tfor i := range items {\n\t\tfmt.Scan(&items[i].Name, &items[i].Price)\n\t}\n\tfmt.Scan(&m)\n\tfor range m {\n\t\tvar name string\n\t\tvar price int\n\t\tfmt.Scan(&name, &price)\n\t\tp := find(items, name)\n\t\tif p == nil {\n\t\t\tfmt.Println(\"нет товара:\", name)\n\t\t\tcontinue\n\t\t}\n\t\tp.Price = price\n\t}\n\tfor _, it := range items {\n\t\tfmt.Println(it.Name, it.Price)\n\t}\n}",
    "method": "Возвращаем адрес элемента среза, а не адрес переменной цикла: иначе менялась бы копия. Перед обращением к p.Price обязательно проверяем nil.",
    "tests": [
     {
      "input": "2\ntea 10\nmilk 20\n2\ntea 15\nrice 5",
      "expected": "нет товара: rice\ntea 15\nmilk 20"
     },
     {
      "input": "1\na 1\n1\na 9",
      "expected": "a 9"
     },
     {
      "input": "1\na 1\n1\nb 2",
      "expected": "нет товара: b\na 1"
     }
    ]
   },
   {
    "q": "Робот начинает путь в точке 0 0 и выполняет команды: U — вверх (y растёт), D — вниз, L — влево (x уменьшается), R — вправо. Посчитайте, сколько разных точек он посетил, включая начальную. Точку опишите структурой и используйте как ключ словаря.\n\nВходные данные:\nОдно слово из букв U, D, L, R (от 1 до 1000 букв).\n\nВыходные данные:\nДве строки: конечные координаты x и y через пробел и количество разных точек.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Point struct {\n\tX, Y int\n}\n\nfunc main() {\n\tvar path string\n\tfmt.Scan(&path)\n\tvar pos Point\n\tvisited := map[Point]bool{pos: true}\n\t// пройдите по буквам пути\n\tfmt.Println(pos.X, pos.Y)\n\tfmt.Println(len(visited))\n}",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Point struct {\n\tX, Y int\n}\n\nfunc main() {\n\tvar path string\n\tfmt.Scan(&path)\n\tvar pos Point\n\tvisited := map[Point]bool{pos: true}\n\tfor _, step := range path {\n\t\tswitch step {\n\t\tcase 'U':\n\t\t\tpos.Y++\n\t\tcase 'D':\n\t\t\tpos.Y--\n\t\tcase 'L':\n\t\t\tpos.X--\n\t\tcase 'R':\n\t\t\tpos.X++\n\t\t}\n\t\tvisited[pos] = true\n\t}\n\tfmt.Println(pos.X, pos.Y)\n\tfmt.Println(len(visited))\n}",
    "method": "Структура из двух чисел сравнима, поэтому подходит для ключа. В словарь попадает копия pos, дальнейшие шаги её не меняют. Буквы пути — руны, их сравнивают со значениями в одинарных кавычках.",
    "tests": [
     {
      "input": "RRUL",
      "expected": "1 1\n5"
     },
     {
      "input": "UD",
      "expected": "0 0\n2"
     },
     {
      "input": "RULD",
      "expected": "0 0\n4"
     }
    ]
   },
   {
    "q": "Опишите вложенные структуры: Employee с полями Name, Salary и Office, где Office — структура с полями City и Floor. Поднимите зарплату всем, кто работает в указанном городе.\n\nВходные данные:\nВ первой строке количество сотрудников n (от 1 до 100). Далее n строк: имя, зарплата (от 1 до 100000), город и этаж (от 1 до 100) через пробел. В последней строке город и прибавка (от 1 до 10000). Имена и города без пробелов.\n\nВыходные данные:\nВсе сотрудники в исходном порядке, каждый напечатан глаголом %+v.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Office struct {\n\tCity  string\n\tFloor int\n}\n\ntype Employee struct {\n\tName   string\n\tSalary int\n\tOffice Office\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tstaff := make([]Employee, n)\n\tfor i := range staff {\n\t\te := &staff[i]\n\t\tfmt.Scan(&e.Name, &e.Salary, &e.Office.City, &e.Office.Floor)\n\t}\n\tvar city string\n\tvar bonus int\n\tfmt.Scan(&city, &bonus)\n\tfor i := range staff {\n\t\tif staff[i].Office.City == city {\n\t\t\tstaff[i].Salary += bonus\n\t\t}\n\t}\n\tfor _, e := range staff {\n\t\tfmt.Printf(\"%+v\\n\", e)\n\t}\n}",
    "method": "До вложенного поля добираемся через две точки. Указатель e := &staff[i] сокращает запись и ведёт на настоящий элемент. Порядок и имена полей важны: %+v печатает их как в объявлении.",
    "tests": [
     {
      "input": "2\nAli 100 Dushanbe 2\nVera 200 Khujand 5\nKhujand 50",
      "expected": "{Name:Ali Salary:100 Office:{City:Dushanbe Floor:2}}\n{Name:Vera Salary:250 Office:{City:Khujand Floor:5}}"
     },
     {
      "input": "1\nA 1 X 1\nY 10",
      "expected": "{Name:A Salary:1 Office:{City:X Floor:1}}"
     },
     {
      "input": "1\nA 1 X 1\nX 10",
      "expected": "{Name:A Salary:11 Office:{City:X Floor:1}}"
     }
    ]
   },
   {
    "q": "Ведите учёт игроков в словаре map[string]*Player. У игрока есть поля Score и Games. После каждой игры обновите запись, новых игроков добавляйте.\n\nВходные данные:\nВ первой строке количество игр n (от 1 до 500). Далее n строк: имя латинскими буквами и очки (от 0 до 1000).\n\nВыходные данные:\nИгроки по алфавиту, каждый в своей строке: имя, количество игр, сумма очков и средний результат с одним знаком после точки, через пробел.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"maps\"\n\t\"slices\"\n)\n\ntype Player struct {\n\tScore int\n\tGames int\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tplayers := make(map[string]*Player)\n\tfor range n {\n\t\tvar name string\n\t\tvar score int\n\t\tfmt.Scan(&name, &score)\n\t\tp := players[name]\n\t\tif p == nil {\n\t\t\tp = &Player{}\n\t\t\tplayers[name] = p\n\t\t}\n\t\tp.Score += score\n\t\tp.Games++\n\t}\n\tfor _, name := range slices.Sorted(maps.Keys(players)) {\n\t\tp := players[name]\n\t\tavg := float64(p.Score) / float64(p.Games)\n\t\tfmt.Printf(\"%s %d %d %.1f\\n\", name, p.Games, p.Score, avg)\n\t}\n}",
    "method": "Для нового имени словарь возвращает nil, тогда создаём игрока и записываем указатель. Дальше меняем поля через этот указатель, обратно в словарь ничего класть не нужно. Со значениями вместо указателей пришлось бы каждый раз записывать структуру заново.",
    "tests": [
     {
      "input": "3\nVera 10\nAli 5\nVera 15",
      "expected": "Ali 1 5 5.0\nVera 2 25 12.5"
     },
     {
      "input": "1\nA 0",
      "expected": "A 1 0 0.0"
     },
     {
      "input": "3\nb 1\nb 1\nb 2",
      "expected": "b 3 4 1.3"
     }
    ]
   },
   {
    "q": "Постройте связный список и переверните его. Функция reverse получает указатель на первый элемент и возвращает новый первый элемент, меняя только указатели Next.\n\nВходные данные:\nВ первой строке количество чисел n (от 1 до 100). Во второй n целых чисел (от -1000 до 1000) через пробел.\n\nВыходные данные:\nЧисла перевёрнутого списка, соединённые через « -> », в конце « -> nil».",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Node struct {\n\tValue int\n\tNext  *Node\n}\n\nfunc reverse(head *Node) *Node {\n\t// три указателя: предыдущий, текущий, следующий\n\treturn head\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tvar head, tail *Node\n\tfor range n {\n\t\tnode := &Node{}\n\t\tfmt.Scan(&node.Value)\n\t\tif head == nil {\n\t\t\thead = node\n\t\t} else {\n\t\t\ttail.Next = node\n\t\t}\n\t\ttail = node\n\t}\n\tfor p := reverse(head); p != nil; p = p.Next {\n\t\tfmt.Print(p.Value, \" -> \")\n\t}\n\tfmt.Println(\"nil\")\n}",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Node struct {\n\tValue int\n\tNext  *Node\n}\n\nfunc reverse(head *Node) *Node {\n\tvar prev *Node\n\tfor head != nil {\n\t\tnext := head.Next\n\t\thead.Next = prev\n\t\tprev = head\n\t\thead = next\n\t}\n\treturn prev\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tvar head, tail *Node\n\tfor range n {\n\t\tnode := &Node{}\n\t\tfmt.Scan(&node.Value)\n\t\tif head == nil {\n\t\t\thead = node\n\t\t} else {\n\t\t\ttail.Next = node\n\t\t}\n\t\ttail = node\n\t}\n\tfor p := reverse(head); p != nil; p = p.Next {\n\t\tfmt.Print(p.Value, \" -> \")\n\t}\n\tfmt.Println(\"nil\")\n}",
    "method": "У каждого элемента разворачиваем стрелку назад. Адрес следующего сохраняем заранее, иначе после изменения Next продолжение списка потеряется. В конце head равен nil, а prev указывает на бывший последний элемент.",
    "tests": [
     {
      "input": "3\n1 2 3",
      "expected": "3 -> 2 -> 1 -> nil"
     },
     {
      "input": "1\n7",
      "expected": "7 -> nil"
     },
     {
      "input": "2\n5 5",
      "expected": "5 -> 5 -> nil"
     }
    ]
   },
   {
    "q": "Постройте двоичное дерево поиска. У узла есть значение и два указателя: Left и Right. Меньшие числа уходят влево, большие вправо, повторы не добавляются. Напишите рекурсивные функции insert и walk, где walk обходит дерево по возрастанию.\n\nВходные данные:\nВ первой строке количество чисел n (от 1 до 200). Во второй n целых чисел (от -1000 до 1000) через пробел.\n\nВыходные данные:\nДве строки: разные числа по возрастанию через fmt.Println среза и высота дерева — количество узлов на самом длинном пути от корня вниз.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Tree struct {\n\tValue int\n\tLeft  *Tree\n\tRight *Tree\n}\n\nfunc insert(t *Tree, x int) *Tree {\n\tif t == nil {\n\t\treturn &Tree{Value: x}\n\t}\n\tif x < t.Value {\n\t\tt.Left = insert(t.Left, x)\n\t} else if x > t.Value {\n\t\tt.Right = insert(t.Right, x)\n\t}\n\treturn t\n}\n\nfunc walk(t *Tree, out []int) []int {\n\tif t == nil {\n\t\treturn out\n\t}\n\tout = walk(t.Left, out)\n\tout = append(out, t.Value)\n\treturn walk(t.Right, out)\n}\n\nfunc height(t *Tree) int {\n\tif t == nil {\n\t\treturn 0\n\t}\n\treturn 1 + max(height(t.Left), height(t.Right))\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tvar root *Tree\n\tfor range n {\n\t\tvar x int\n\t\tfmt.Scan(&x)\n\t\troot = insert(root, x)\n\t}\n\tfmt.Println(walk(root, nil))\n\tfmt.Println(height(root))\n}",
    "method": "Пустое дерево — это nil, на нём рекурсия и останавливается. insert возвращает корень поддерева, поэтому новый узел сам присоединяется к родителю. Обход «левая часть, узел, правая часть» даёт числа по возрастанию. Срез возвращаем из функции, потому что append может создать новый.",
    "tests": [
     {
      "input": "5\n5 2 8 1 5",
      "expected": "[1 2 5 8]\n3"
     },
     {
      "input": "3\n1 2 3",
      "expected": "[1 2 3]\n3"
     },
     {
      "input": "1\n-4",
      "expected": "[-4]\n1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что хранит указатель?",
    "o": [
     "Копию значения",
     "Адрес значения в памяти",
     "Имя переменной",
     "Размер переменной"
    ],
    "a": 1,
    "e": "По адресу можно прочитать и изменить само значение."
   },
   {
    "q": "x := 10; p := &x; *p = 25. Чему равен x?",
    "o": [
     "10",
     "25",
     "Адресу p",
     "35"
    ],
    "a": 1,
    "e": "*p и x — это одно и то же место в памяти."
   },
   {
    "q": "Что произойдёт при обращении *p, если p равен nil?",
    "o": [
     "Вернётся 0",
     "Программа остановится",
     "Вернётся nil",
     "Ошибка компиляции"
    ],
    "a": 1,
    "e": "Указатель никуда не ведёт, поэтому перед обращением его проверяют."
   },
   {
    "q": "Почему в fmt.Scan(&x) нужен знак &?",
    "o": [
     "Scan должна знать, куда записать значение",
     "Так Scan работает быстрее",
     "& превращает строку в число",
     "Это просто стиль записи"
    ],
    "a": 0,
    "e": "Без адреса функция получила бы копию и не смогла бы изменить x."
   },
   {
    "q": "Чему равны поля, которые не указаны при создании структуры?",
    "o": [
     "Случайным значениям",
     "Всегда nil",
     "Программа не соберётся",
     "Нулевым значениям своих типов"
    ],
    "a": 3,
    "e": "Для чисел это 0, для строк пустая строка, для указателей nil."
   },
   {
    "q": "b := a, где a — структура из чисел и строк. Затем меняем b.Name. Что с a?",
    "o": [
     "Останется прежней",
     "Тоже изменится",
     "Станет пустой",
     "Программа не соберётся"
    ],
    "a": 0,
    "e": "Присваивание копирует все поля структуры."
   },
   {
    "q": "p — указатель на структуру. Как обратиться к полю Name?",
    "o": [
     "p->Name",
     "*p.Name",
     "p.Name",
     "p::Name"
    ],
    "a": 2,
    "e": "Go сам переходит по указателю, писать (*p).Name не нужно."
   },
   {
    "q": "Когда две структуры одного типа равны по ==?",
    "o": [
     "Когда совпадают их адреса",
     "Когда равны все их поля",
     "Никогда, сравнивать их нельзя",
     "Когда равны первые поля"
    ],
    "a": 1,
    "e": "Сравниваются значения полей. Если среди них есть срез, код не скомпилируется."
   },
   {
    "q": "Почему тип Node содержит поле Next *Node, а не Next Node?",
    "o": [
     "Так принято оформлять код",
     "Иначе поле нельзя изменить",
     "Иначе размер структуры был бы бесконечным",
     "Указатели печатаются красивее"
    ],
    "a": 2,
    "e": "Структура содержала бы себя, та — ещё одну, и так без конца. Указатель имеет постоянный размер."
   },
   {
    "q": "Чем полезен глагол %+v?",
    "o": [
     "Печатает структуру с именами полей",
     "Печатает только числа",
     "Складывает поля структуры",
     "Печатает адрес структуры"
    ],
    "a": 0,
    "e": "Обычный %v выводит только значения полей."
   }
  ]
 },
 {
  "id": "go-3-2",
  "body": "## Данные и действия вместе\nВ прошлом уроке структура хранила данные, а функции работали с ними отдельно. Но перевод денег относится к счёту, а площадь — к прямоугольнику. Удобно, когда действие привязано к типу и его легко найти. Для этого в Go есть **методы**.\n\nЕсли вы слышали о классах в других языках: в Go их нет. Структура, методы и встраивание решают те же задачи, но устроены проще.\n\n## Метод\nМетод — это функция, у которой перед именем указан **получатель**: значение, к которому она относится.\n```go\npackage main\n\nimport \"fmt\"\n\ntype Rect struct {\n\tWidth, Height int\n}\n\nfunc (r Rect) Area() int {\n\treturn r.Width * r.Height\n}\n\nfunc (r Rect) IsSquare() bool {\n\treturn r.Width == r.Height\n}\n\nfunc main() {\n\tr := Rect{Width: 3, Height: 4}\n\tfmt.Println(r.Area())     // 12\n\tfmt.Println(r.IsSquare()) // false\n}\n```\nЗапись `(r Rect)` читается так: «метод для типа Rect, само значение внутри называется r». Вызывают метод через точку, как поле, но со скобками. Вы уже делали это: `sc.Scan()` и `b.String()` — методы.\n\nПолучателя принято называть одной-двумя буквами от имени типа: `r` для `Rect`, `a` для `Account`. Слова `this` и `self` в Go не используют.\n\nЧем метод лучше функции `area(r)`? Имена не сталкиваются: у `Rect` и `Circle` может быть свой `Area`. А ещё методы нужны для интерфейсов, о которых расскажет следующий урок.\n\n## Получатель-значение и получатель-указатель\nПолучатель передаётся по тем же правилам, что и обычный аргумент. Если это значение, метод работает с **копией**. Чтобы изменить оригинал, нужен указатель:\n```go\npackage main\n\nimport \"fmt\"\n\ntype Counter struct {\n\tn int\n}\n\nfunc (c Counter) BrokenInc() {\n\tc.n++ // меняется копия\n}\n\nfunc (c *Counter) Inc() {\n\tc.n++\n}\n\nfunc main() {\n\tvar c Counter\n\tc.BrokenInc()\n\tfmt.Println(c.n) // 0\n\tc.Inc()\n\tc.Inc()\n\tfmt.Println(c.n) // 2\n}\n```\nОбратите внимание: мы пишем `c.Inc()`, а не `(&c).Inc()`. Go сам берёт адрес переменной, когда метод требует указатель. В обратную сторону тоже работает: через указатель можно вызвать метод с получателем-значением.\n\nНо взять адрес можно не у всего. Элемент словаря адреса не имеет, поэтому такой вызов не соберётся:\n```go\npackage main\n\ntype Counter struct{ n int }\n\nfunc (c *Counter) Inc() { c.n++ }\n\nfunc main() {\n\tm := map[string]Counter{\"a\": {}}\n\tm[\"a\"].Inc() // ошибка компиляции: cannot call pointer method Inc\n}\n```\nРешение вы уже знаете: хранить в словаре указатели.\n\nКак выбрать получателя?\n- Метод меняет поля — указатель.\n- Структура большая — указатель, чтобы не копировать.\n- Маленькое неизменяемое значение вроде точки или даты — значение.\n- Если хотя бы одному методу нужен указатель, обычно делают указателями **все** методы типа. Так проще не запутаться.\n\n> Самая частая ошибка новичков в этой теме — забытая звёздочка. Программа собирается и работает, но изменения тихо пропадают.\n\nМетод можно вызвать даже у `nil`-указателя: программа остановится, только если он обратится к полю. Поэтому метод может сам проверить `if t == nil`, и это удобно для деревьев и списков.\n\n## Конструктор New...\nОсобых конструкторов в Go нет. Если значение нужно подготовить, пишут обычную функцию, имя которой начинается с `New`:\n```go\npackage main\n\nimport \"fmt\"\n\ntype Basket struct {\n\towner string\n\titems map[string]int\n}\n\nfunc NewBasket(owner string) *Basket {\n\treturn &Basket{\n\t\towner: owner,\n\t\titems: make(map[string]int),\n\t}\n}\n\nfunc (b *Basket) Add(name string, count int) {\n\tb.items[name] += count\n}\n\nfunc main() {\n\tb := NewBasket(\"Анна\")\n\tb.Add(\"чай\", 2)\n\tb.Add(\"чай\", 1)\n\tfmt.Println(b.owner, b.items) // Анна map[чай:3]\n}\n```\nБез конструктора словарь `items` остался бы `nil`, и первая же запись остановила бы программу.\n\nКонструктор — хорошее место для проверок. Если данные могут оказаться неправильными, верните второй результат:\n```go\npackage main\n\nimport \"fmt\"\n\ntype Percent struct{ value int }\n\nfunc NewPercent(v int) (Percent, bool) {\n\tif v < 0 || v > 100 {\n\t\treturn Percent{}, false\n\t}\n\treturn Percent{value: v}, true\n}\n\nfunc main() {\n\tp, ok := NewPercent(45)\n\tfmt.Println(p.value, ok) // 45 true\n\t_, ok = NewPercent(150)\n\tfmt.Println(ok) // false\n}\n```\nПоля здесь написаны с маленькой буквы. Из другого пакета их не видно, и значение можно создать только через `NewPercent`, то есть с проверкой.\n\nКонструктор нужен не всегда. Если нулевое значение структуры уже готово к работе, как у `Counter` выше или у `strings.Builder`, он лишний.\n\n## Свой тип\nМетоды бывают не только у структур. Новый тип можно создать на основе любого существующего:\n```go\npackage main\n\nimport \"fmt\"\n\ntype Celsius float64\ntype Fahrenheit float64\n\nfunc (c Celsius) ToF() Fahrenheit {\n\treturn Fahrenheit(c*9/5 + 32)\n}\n\nfunc main() {\n\tt := Celsius(100)\n\tfmt.Println(t.ToF()) // 212\n}\n```\n`Celsius` хранится как `float64`, но это **другой** тип. Случайно сложить градусы Цельсия и Фаренгейта компилятор не даст. Для перевода между типами пишут имя типа и скобки, как в `float64(n)`.\n\nСвой тип на основе среза или словаря позволяет дать им методы:\n```go\npackage main\n\nimport \"fmt\"\n\ntype Scores []int\n\nfunc (s Scores) Sum() int {\n\ttotal := 0\n\tfor _, x := range s {\n\t\ttotal += x\n\t}\n\treturn total\n}\n\nfunc (s *Scores) Add(x int) {\n\t*s = append(*s, x)\n}\n\nfunc main() {\n\ts := Scores{5, 10}\n\ts.Add(20)\n\tfmt.Println(s, s.Sum(), len(s)) // [5 10 20] 35 3\n}\n```\nМетоду `Add` нужен указатель, потому что `append` возвращает новый срез и его надо записать на место старого.\n\nДобавить методы прямо к `int` или к типу из чужого пакета нельзя. Только к типу, объявленному в вашем пакете.\n\n### Именованные константы\nВместе с `iota` свой тип описывает набор вариантов:\n```go\npackage main\n\nimport \"fmt\"\n\ntype Status int\n\nconst (\n\tCreated Status = iota\n\tPaid\n\tShipped\n)\n\nfunc (s Status) IsFinal() bool {\n\treturn s == Shipped\n}\n\nfunc main() {\n\tst := Paid\n\tfmt.Println(st, st.IsFinal()) // 1 false\n}\n```\nНапечаталось число 1, а хотелось бы слово. Это исправит следующий приём.\n\n## Метод String()\nЕсли у типа есть метод `String() string`, пакет `fmt` сам вызывает его при печати через `Println`, `%v` и `%s`:\n```go\npackage main\n\nimport \"fmt\"\n\ntype Status int\n\nconst (\n\tCreated Status = iota\n\tPaid\n\tShipped\n)\n\nfunc (s Status) String() string {\n\tnames := []string{\"создан\", \"оплачен\", \"отправлен\"}\n\tif int(s) < 0 || int(s) >= len(names) {\n\t\treturn \"неизвестно\"\n\t}\n\treturn names[s]\n}\n\nfunc main() {\n\tfmt.Println(Paid)                  // оплачен\n\tfmt.Printf(\"%v %d\\n\", Shipped, Shipped) // отправлен 2\n\tfmt.Println(Status(9))             // неизвестно\n}\n```\nДве ловушки:\n- Внутри `String()` нельзя печатать само значение через `%v` или `%s`: метод начнёт вызывать себя бесконечно. Печатайте отдельные поля.\n- Если получатель — указатель, то `String()` сработает только при печати указателя. Для значений объявляйте его с получателем-значением.\n\n## Встраивание\nЧасто один тип содержит другой целиком: менеджер — это сотрудник, у которого есть ещё отдел. Если записать поле **без имени**, только тип, его поля и методы станут доступны напрямую:\n```go\npackage main\n\nimport \"fmt\"\n\ntype Employee struct {\n\tName   string\n\tSalary int\n}\n\nfunc (e *Employee) Raise(sum int) {\n\te.Salary += sum\n}\n\nfunc (e Employee) Info() string {\n\treturn fmt.Sprintf(\"%s: %d\", e.Name, e.Salary)\n}\n\ntype Manager struct {\n\tEmployee\n\tTeam int\n}\n\nfunc main() {\n\tm := Manager{\n\t\tEmployee: Employee{Name: \"Анна\", Salary: 1000},\n\t\tTeam:     5,\n\t}\n\tm.Raise(200)\n\tfmt.Println(m.Name, m.Team)  // Анна 5\n\tfmt.Println(m.Info())        // Анна: 1200\n\tfmt.Println(m.Employee.Name) // Анна\n}\n```\nЭто **встраивание**. Мы пишем `m.Name`, хотя поле лежит внутри `Employee`. Полный путь тоже работает. При создании значения имя встроенного типа указывают явно.\n\n### Переопределение\nЕсли у внешнего типа есть метод с таким же именем, побеждает он. До внутреннего можно добраться по полному пути:\n```go\npackage main\n\nimport \"fmt\"\n\ntype Animal struct{ Name string }\n\nfunc (a Animal) Sound() string { return \"...\" }\nfunc (a Animal) Hello() string { return a.Name + \" говорит \" + a.Sound() }\n\ntype Dog struct{ Animal }\n\nfunc (d Dog) Sound() string { return \"гав\" }\n\nfunc main() {\n\td := Dog{Animal{Name: \"Рекс\"}}\n\tfmt.Println(d.Sound())        // гав\n\tfmt.Println(d.Animal.Sound()) // ...\n\tfmt.Println(d.Hello())        // Рекс говорит ...\n}\n```\nПоследняя строка важна. Метод `Hello` принадлежит `Animal` и ничего не знает о `Dog`, поэтому вызывает `Sound` своего типа. Встраивание — это не наследование, как в некоторых языках: внутри `Dog` просто лежит готовый `Animal`, а компилятор сокращает запись. Такой подход называют **композицией**: большое собирают из маленьких частей.\n\nВстраивайте, когда внешнему типу действительно нужны все методы внутреннего. Если нужна лишь часть, сделайте обычное поле с именем.\n\n## Типичные ошибки\n- Метод должен менять структуру, но получатель объявлен без звёздочки.\n- Создали структуру со словарём без конструктора и получили запись в `nil`.\n- `String()` печатает самого себя через `%v` и уходит в бесконечную рекурсию.\n- Ждут, что встроенный тип вызовет метод внешнего.\n- У одного типа половина методов с указателем, половина со значением без всякой причины.\n\n## Итоги\n- Метод — функция с получателем: `func (r Rect) Area() int`.\n- Получатель-значение видит копию, `*T` меняет оригинал.\n- `NewТип(...)` готовит значение: создаёт словари, проверяет данные.\n- `type Celsius float64` создаёт новый тип, ему можно дать методы.\n- `String() string` определяет, как значение печатается.\n- Встраивание даёт прямой доступ к полям и методам внутреннего типа.",
  "tasks": [
   {
    "q": "Опишите тип Circle с полем Radius типа float64 и методы Area (площадь) и Length (длина окружности: два пи, умноженное на радиус).\n\nВходные данные:\nОдно дробное число — радиус (от 0.1 до 1000).\n\nВыходные данные:\nДве строки: площадь и длина окружности с двумя знаками после точки.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"math\"\n)\n\ntype Circle struct {\n\tRadius float64\n}\n\nfunc (c Circle) Area() float64 {\n\treturn math.Pi * c.Radius * c.Radius\n}\n\n// добавьте метод Length\n\nfunc main() {\n\tvar c Circle\n\tfmt.Scan(&c.Radius)\n\tfmt.Printf(\"%.2f\\n\", c.Area())\n\t// выведите длину окружности\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"math\"\n)\n\ntype Circle struct {\n\tRadius float64\n}\n\nfunc (c Circle) Area() float64 {\n\treturn math.Pi * c.Radius * c.Radius\n}\n\nfunc (c Circle) Length() float64 {\n\treturn 2 * math.Pi * c.Radius\n}\n\nfunc main() {\n\tvar c Circle\n\tfmt.Scan(&c.Radius)\n\tfmt.Printf(\"%.2f\\n\", c.Area())\n\tfmt.Printf(\"%.2f\\n\", c.Length())\n}",
    "method": "Оба метода только читают поле, поэтому достаточно получателя-значения. Данные не нужно передавать в скобках: метод берёт их из получателя.",
    "tests": [
     {
      "input": "1",
      "expected": "3.14\n6.28"
     },
     {
      "input": "10",
      "expected": "314.16\n62.83"
     },
     {
      "input": "0.5",
      "expected": "0.79\n3.14"
     }
    ]
   },
   {
    "q": "Исправьте программу: счётчик должен увеличиваться методом Inc и обнуляться методом Reset. Сейчас изменения пропадают.\n\nВходные данные:\nОдно слово из букв i и r (от 1 до 100 букв): i — вызвать Inc, r — вызвать Reset.\n\nВыходные данные:\nОдно целое число — значение счётчика в конце.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Counter struct {\n\tn int\n}\n\nfunc (c Counter) Inc()   { c.n++ }\nfunc (c Counter) Reset() { c.n = 0 }\n\nfunc main() {\n\tvar cmds string\n\tfmt.Scan(&cmds)\n\tvar c Counter\n\tfor _, r := range cmds {\n\t\tif r == 'i' {\n\t\t\tc.Inc()\n\t\t} else {\n\t\t\tc.Reset()\n\t\t}\n\t}\n\tfmt.Println(c.n)\n}",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Counter struct {\n\tn int\n}\n\nfunc (c *Counter) Inc()   { c.n++ }\nfunc (c *Counter) Reset() { c.n = 0 }\n\nfunc main() {\n\tvar cmds string\n\tfmt.Scan(&cmds)\n\tvar c Counter\n\tfor _, r := range cmds {\n\t\tif r == 'i' {\n\t\t\tc.Inc()\n\t\t} else {\n\t\t\tc.Reset()\n\t\t}\n\t}\n\tfmt.Println(c.n)\n}",
    "method": "Без звёздочки метод получает копию структуры, и настоящий счётчик остаётся нулевым. Вызов c.Inc() менять не нужно: адрес переменной Go возьмёт сам.",
    "tests": [
     {
      "input": "iii",
      "expected": "3"
     },
     {
      "input": "iirii",
      "expected": "2"
     },
     {
      "input": "ir",
      "expected": "0"
     }
    ]
   },
   {
    "q": "Создайте тип Celsius на основе float64 с методом ToFahrenheit (умножить на 9, разделить на 5, прибавить 32) и методом Describe, который возвращает слово: «лёд» при температуре не выше 0, «пар» при температуре не ниже 100, иначе «вода».\n\nВходные данные:\nОдно дробное число — градусы Цельсия (от -200 до 1000).\n\nВыходные данные:\nДве строки: градусы Фаренгейта с одним знаком после точки и слово.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Celsius float64\n\n// добавьте методы ToFahrenheit и Describe\n\nfunc main() {\n\tvar c Celsius\n\tfmt.Scan(&c)\n\t// выведите результаты двух методов\n}",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Celsius float64\n\nfunc (c Celsius) ToFahrenheit() float64 {\n\treturn float64(c)*9/5 + 32\n}\n\nfunc (c Celsius) Describe() string {\n\tswitch {\n\tcase c <= 0:\n\t\treturn \"лёд\"\n\tcase c >= 100:\n\t\treturn \"пар\"\n\t}\n\treturn \"вода\"\n}\n\nfunc main() {\n\tvar c Celsius\n\tfmt.Scan(&c)\n\tfmt.Printf(\"%.1f\\n\", c.ToFahrenheit())\n\tfmt.Println(c.Describe())\n}",
    "method": "Тип Celsius хранит дробное число, поэтому Scan читает его как обычно. Чтобы вернуть float64, нужно явное преобразование. Сравнивать с числами без переменных можно сразу.",
    "tests": [
     {
      "input": "25",
      "expected": "77.0\nвода"
     },
     {
      "input": "0",
      "expected": "32.0\nлёд"
     },
     {
      "input": "100",
      "expected": "212.0\nпар"
     }
    ]
   },
   {
    "q": "Дайте дням недели понятные имена. Опишите тип Weekday на основе int, константы через iota (понедельник — 0) и метод String. Добавьте метод IsWeekend. Выведите день, который наступит через k дней.\n\nВходные данные:\nДва целых числа через пробел: номер дня от 0 до 6 и k (от 0 до 1000).\n\nВыходные данные:\nДве строки: название дня маленькими русскими буквами и слово «выходной» или «рабочий».",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Weekday int\n\nconst (\n\tMonday Weekday = iota\n\t// остальные дни\n)\n\nfunc (d Weekday) String() string {\n\t// верните название\n\treturn \"\"\n}\n\nfunc main() {\n\tvar d Weekday\n\tvar k int\n\tfmt.Scan(&d, &k)\n\t// найдите новый день и напечатайте его через Println\n}",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Weekday int\n\nconst (\n\tMonday Weekday = iota\n\tTuesday\n\tWednesday\n\tThursday\n\tFriday\n\tSaturday\n\tSunday\n)\n\nfunc (d Weekday) String() string {\n\tnames := []string{\"понедельник\", \"вторник\", \"среда\", \"четверг\", \"пятница\", \"суббота\", \"воскресенье\"}\n\treturn names[d]\n}\n\nfunc (d Weekday) IsWeekend() bool {\n\treturn d == Saturday || d == Sunday\n}\n\nfunc main() {\n\tvar d Weekday\n\tvar k int\n\tfmt.Scan(&d, &k)\n\td = (d + Weekday(k)) % 7\n\tfmt.Println(d)\n\tif d.IsWeekend() {\n\t\tfmt.Println(\"выходной\")\n\t} else {\n\t\tfmt.Println(\"рабочий\")\n\t}\n}",
    "method": "Println сам вызывает String(). Число k имеет тип int, для сложения с Weekday его преобразуем. Остаток от деления на 7 возвращает нас к началу недели.",
    "tests": [
     {
      "input": "0 5",
      "expected": "суббота\nвыходной"
     },
     {
      "input": "6 1",
      "expected": "понедельник\nрабочий"
     },
     {
      "input": "2 0",
      "expected": "среда\nрабочий"
     }
    ]
   },
   {
    "q": "Напишите тип Wallet с полем balance и методы Deposit, Withdraw и String. Withdraw возвращает false, если денег не хватает. String возвращает текст вида «Баланс: 12.05 руб.», а сумма хранится в копейках.\n\nВходные данные:\nВ первой строке количество операций n (от 1 до 100). Далее n строк: знак + или - и сумма в копейках (от 1 до 1000000) через пробел.\n\nВыходные данные:\nДля каждой неудачной операции строка «отказ». В последней строке кошелёк, напечатанный через fmt.Println.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Wallet struct {\n\tbalance int\n}\n\nfunc (w *Wallet) Deposit(sum int) {\n\tw.balance += sum\n}\n\nfunc (w *Wallet) Withdraw(sum int) bool {\n\tif sum > w.balance {\n\t\treturn false\n\t}\n\tw.balance -= sum\n\treturn true\n}\n\nfunc (w *Wallet) String() string {\n\treturn fmt.Sprintf(\"Баланс: %d.%02d руб.\", w.balance/100, w.balance%100)\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tw := &Wallet{}\n\tfor range n {\n\t\tvar op string\n\t\tvar sum int\n\t\tfmt.Scan(&op, &sum)\n\t\tif op == \"+\" {\n\t\t\tw.Deposit(sum)\n\t\t} else if !w.Withdraw(sum) {\n\t\t\tfmt.Println(\"отказ\")\n\t\t}\n\t}\n\tfmt.Println(w)\n}",
    "method": "Методы меняют остаток, поэтому все получатели — указатели. Раз String тоже объявлен для указателя, печатать нужно указатель: w создан через &Wallet{}. Если напечатать само значение, String не сработает.",
    "tests": [
     {
      "input": "3\n+ 1500\n- 295\n- 9999",
      "expected": "отказ\nБаланс: 12.05 руб."
     },
     {
      "input": "1\n- 1",
      "expected": "отказ\nБаланс: 0.00 руб."
     },
     {
      "input": "2\n+ 100\n- 100",
      "expected": "Баланс: 0.00 руб."
     }
    ]
   },
   {
    "q": "Создайте тип Stack на основе среза строк с методами Push, Pop и Len. Pop снимает последний элемент и возвращает его и true, а для пустого стека — пустую строку и false.\n\nВходные данные:\nВ первой строке количество команд n (от 1 до 100). Далее n строк: «push слово» или «pop».\n\nВыходные данные:\nДля каждой команды pop строка: снятое слово или «пусто». В конце строка «Осталось: k».",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Stack []string\n\nfunc (s *Stack) Push(v string) {\n\t*s = append(*s, v)\n}\n\n// добавьте методы Pop и Len\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tvar s Stack\n\ts.Push(\"проба\")\n\t// прочитайте и выполните команды\n}",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Stack []string\n\nfunc (s *Stack) Push(v string) {\n\t*s = append(*s, v)\n}\n\nfunc (s *Stack) Pop() (string, bool) {\n\told := *s\n\tif len(old) == 0 {\n\t\treturn \"\", false\n\t}\n\tlast := old[len(old)-1]\n\t*s = old[:len(old)-1]\n\treturn last, true\n}\n\nfunc (s *Stack) Len() int {\n\treturn len(*s)\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tvar s Stack\n\tfor range n {\n\t\tvar cmd string\n\t\tfmt.Scan(&cmd)\n\t\tif cmd == \"push\" {\n\t\t\tvar word string\n\t\t\tfmt.Scan(&word)\n\t\t\ts.Push(word)\n\t\t\tcontinue\n\t\t}\n\t\tif word, ok := s.Pop(); ok {\n\t\t\tfmt.Println(word)\n\t\t} else {\n\t\t\tfmt.Println(\"пусто\")\n\t\t}\n\t}\n\tfmt.Println(\"Осталось:\", s.Len())\n}",
    "method": "Стек работает по правилу «последним пришёл — первым ушёл». Оба метода меняют длину среза, поэтому записывают новый срез по адресу *s. Переменная old избавляет от скобок вида (*s)[i]. Слово читаем только после push.",
    "tests": [
     {
      "input": "5\npush a\npush b\npop\npop\npop",
      "expected": "b\na\nпусто\nОсталось: 0"
     },
     {
      "input": "2\npush x\npush y",
      "expected": "Осталось: 2"
     },
     {
      "input": "1\npop",
      "expected": "пусто\nОсталось: 0"
     }
    ]
   },
   {
    "q": "Напишите конструктор NewTime(h, m), который проверяет часы (от 0 до 23) и минуты (от 0 до 59) и возвращает Time и признак успеха. Метод Add возвращает новое время через указанное количество минут и не меняет старое, метод String возвращает вид ЧЧ:ММ.\n\nВходные данные:\nТри целых числа через пробел: часы, минуты (от -100 до 100) и сколько минут прибавить (от 0 до 10000).\n\nВыходные данные:\nОдна строка «старое -> новое», например «23:50 -> 00:10», или «неверное время».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Time struct {\n\tminutes int\n}\n\nfunc NewTime(h, m int) (Time, bool) {\n\tif h < 0 || h > 23 || m < 0 || m > 59 {\n\t\treturn Time{}, false\n\t}\n\treturn Time{minutes: h*60 + m}, true\n}\n\nfunc (t Time) Add(minutes int) Time {\n\treturn Time{minutes: (t.minutes + minutes) % (24 * 60)}\n}\n\nfunc (t Time) String() string {\n\treturn fmt.Sprintf(\"%02d:%02d\", t.minutes/60, t.minutes%60)\n}\n\nfunc main() {\n\tvar h, m, add int\n\tfmt.Scan(&h, &m, &add)\n\tt, ok := NewTime(h, m)\n\tif !ok {\n\t\tfmt.Println(\"неверное время\")\n\t\treturn\n\t}\n\tfmt.Println(t, \"->\", t.Add(add))\n}",
    "method": "Внутри хранится одно число, а часы и минуты видны только в String. Время — маленькое неизменяемое значение, поэтому получатели без звёздочки, а Add возвращает новое. После проверки в конструкторе остальные методы могут доверять данным.",
    "tests": [
     {
      "input": "23 50 20",
      "expected": "23:50 -> 00:10"
     },
     {
      "input": "24 0 5",
      "expected": "неверное время"
     },
     {
      "input": "7 5 0",
      "expected": "07:05 -> 07:05"
     }
    ]
   },
   {
    "q": "Используйте встраивание. Тип Person содержит Name и метод Hello, который возвращает «Привет, я » и имя. Тип Student встраивает Person, имеет поле Group и свой метод Hello: он берёт ответ встроенного типа и добавляет «, группа » и группу.\n\nВходные данные:\nВ первой строке количество людей n (от 1 до 100). Далее n строк: «person имя» или «student имя группа». Слова без пробелов.\n\nВыходные данные:\nДля каждого человека строка — результат метода Hello.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Person struct {\n\tName string\n}\n\nfunc (p Person) Hello() string {\n\treturn \"Привет, я \" + p.Name\n}\n\ntype Student struct {\n\tPerson\n\tGroup string\n}\n\n// добавьте метод Hello для Student\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\t// прочитайте людей\n}",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Person struct {\n\tName string\n}\n\nfunc (p Person) Hello() string {\n\treturn \"Привет, я \" + p.Name\n}\n\ntype Student struct {\n\tPerson\n\tGroup string\n}\n\nfunc (s Student) Hello() string {\n\treturn s.Person.Hello() + \", группа \" + s.Group\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tfor range n {\n\t\tvar kind string\n\t\tfmt.Scan(&kind)\n\t\tif kind == \"student\" {\n\t\t\tvar s Student\n\t\t\tfmt.Scan(&s.Name, &s.Group)\n\t\t\tfmt.Println(s.Hello())\n\t\t} else {\n\t\t\tvar p Person\n\t\t\tfmt.Scan(&p.Name)\n\t\t\tfmt.Println(p.Hello())\n\t\t}\n\t}\n}",
    "method": "Метод Student перекрывает метод Person, но внутренний доступен по полному пути s.Person.Hello(). Если написать s.Hello(), метод вызовет сам себя без конца. Поле Name читаем напрямую, хотя оно лежит во встроенном типе.",
    "tests": [
     {
      "input": "2\nperson Анна\nstudent Борис A1",
      "expected": "Привет, я Анна\nПривет, я Борис, группа A1"
     },
     {
      "input": "1\nstudent Ali 7",
      "expected": "Привет, я Ali, группа 7"
     },
     {
      "input": "1\nperson Go",
      "expected": "Привет, я Go"
     }
    ]
   },
   {
    "q": "Напишите журнал заказов. Тип Status на основе int имеет значения: новый, оплачен, отправлен, доставлен. Тип Order хранит номер и статус, его метод Next переводит заказ в следующий статус и возвращает false, если заказ уже доставлен. Тип Shop хранит заказы в словаре, создаётся конструктором NewShop и имеет методы Create и Next.\n\nВходные данные:\nВ первой строке количество команд n (от 1 до 100). Далее n строк: «create номер» или «next номер», номер — целое число от 1 до 1000.\n\nВыходные данные:\nНа каждую команду строка. После create: «заказ N: новый» или «заказ N уже есть». После next: «заказ N: статус», «заказ N уже доставлен» или «заказ N не найден».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Status int\n\nconst (\n\tNew Status = iota\n\tPaid\n\tSent\n\tDelivered\n)\n\nfunc (s Status) String() string {\n\treturn []string{\"новый\", \"оплачен\", \"отправлен\", \"доставлен\"}[s]\n}\n\ntype Order struct {\n\tID     int\n\tStatus Status\n}\n\nfunc (o *Order) Next() bool {\n\tif o.Status == Delivered {\n\t\treturn false\n\t}\n\to.Status++\n\treturn true\n}\n\nfunc (o *Order) String() string {\n\treturn fmt.Sprintf(\"заказ %d: %s\", o.ID, o.Status)\n}\n\ntype Shop struct {\n\torders map[int]*Order\n}\n\nfunc NewShop() *Shop {\n\treturn &Shop{orders: make(map[int]*Order)}\n}\n\nfunc (s *Shop) Create(id int) string {\n\tif s.orders[id] != nil {\n\t\treturn fmt.Sprintf(\"заказ %d уже есть\", id)\n\t}\n\to := &Order{ID: id}\n\ts.orders[id] = o\n\treturn o.String()\n}\n\nfunc (s *Shop) Next(id int) string {\n\to := s.orders[id]\n\tif o == nil {\n\t\treturn fmt.Sprintf(\"заказ %d не найден\", id)\n\t}\n\tif !o.Next() {\n\t\treturn fmt.Sprintf(\"заказ %d уже доставлен\", id)\n\t}\n\treturn o.String()\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tshop := NewShop()\n\tfor range n {\n\t\tvar cmd string\n\t\tvar id int\n\t\tfmt.Scan(&cmd, &id)\n\t\tif cmd == \"create\" {\n\t\t\tfmt.Println(shop.Create(id))\n\t\t} else {\n\t\t\tfmt.Println(shop.Next(id))\n\t\t}\n\t}\n}",
    "method": "Каждый тип отвечает за своё: Status знает названия, Order — правила перехода, Shop — поиск. Словарь хранит указатели, иначе метод Next изменил бы копию. Конструктор создаёт словарь, без него первая запись остановила бы программу.",
    "tests": [
     {
      "input": "5\ncreate 7\nnext 7\ncreate 7\nnext 8\nnext 7",
      "expected": "заказ 7: новый\nзаказ 7: оплачен\nзаказ 7 уже есть\nзаказ 8 не найден\nзаказ 7: отправлен"
     },
     {
      "input": "5\ncreate 1\nnext 1\nnext 1\nnext 1\nnext 1",
      "expected": "заказ 1: новый\nзаказ 1: оплачен\nзаказ 1: отправлен\nзаказ 1: доставлен\nзаказ 1 уже доставлен"
     },
     {
      "input": "1\nnext 5",
      "expected": "заказ 5 не найден"
     }
    ]
   },
   {
    "q": "Опишите тип Matrix на основе [][]int с методами Mul (произведение двух квадратных таблиц) и Pow (возведение в степень k). Элемент произведения в строке i и столбце j — сумма произведений элементов строки i первой таблицы на элементы столбца j второй. Степень 0 — таблица с единицами от левого верхнего угла к правому нижнему и нулями в остальных местах.\n\nВходные данные:\nВ первой строке размер n (от 1 до 5) и степень k (от 0 до 10). Далее n строк по n целых чисел (от -3 до 3).\n\nВыходные данные:\nТаблица результата: числа строки через пробел, каждая строка отдельно. Печать сделайте методом String.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\ntype Matrix [][]int\n\nfunc NewMatrix(n int) Matrix {\n\tm := make(Matrix, n)\n\tfor i := range m {\n\t\tm[i] = make([]int, n)\n\t}\n\treturn m\n}\n\nfunc (a Matrix) Mul(b Matrix) Matrix {\n\tn := len(a)\n\tc := NewMatrix(n)\n\tfor i := range n {\n\t\tfor j := range n {\n\t\t\tfor k := range n {\n\t\t\t\tc[i][j] += a[i][k] * b[k][j]\n\t\t\t}\n\t\t}\n\t}\n\treturn c\n}\n\nfunc (a Matrix) Pow(k int) Matrix {\n\tresult := NewMatrix(len(a))\n\tfor i := range result {\n\t\tresult[i][i] = 1\n\t}\n\tfor range k {\n\t\tresult = result.Mul(a)\n\t}\n\treturn result\n}\n\nfunc (a Matrix) String() string {\n\tlines := make([]string, len(a))\n\tfor i, row := range a {\n\t\tcells := make([]string, len(row))\n\t\tfor j, x := range row {\n\t\t\tcells[j] = fmt.Sprint(x)\n\t\t}\n\t\tlines[i] = strings.Join(cells, \" \")\n\t}\n\treturn strings.Join(lines, \"\\n\")\n}\n\nfunc main() {\n\tvar n, k int\n\tfmt.Scan(&n, &k)\n\tm := NewMatrix(n)\n\tfor i := range m {\n\t\tfor j := range m[i] {\n\t\t\tfmt.Scan(&m[i][j])\n\t\t}\n\t}\n\tfmt.Println(m.Pow(k))\n}",
    "method": "Конструктор создаёт таблицу нужного размера, он нужен и для произведения, и для начальной единичной таблицы. Mul возвращает новую таблицу и не трогает исходные: писать результат поверх множителя нельзя, числа ещё понадобятся. fmt.Sprint превращает значение в строку так же, как его напечатал бы Print.",
    "tests": [
     {
      "input": "2 2\n1 1\n1 0",
      "expected": "2 1\n1 1"
     },
     {
      "input": "2 0\n3 3\n3 3",
      "expected": "1 0\n0 1"
     },
     {
      "input": "1 3\n-2",
      "expected": "-8"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем метод отличается от обычной функции?",
    "o": [
     "Метод не может вернуть результат",
     "У метода есть получатель",
     "Метод объявляют внутри структуры",
     "Метод работает быстрее"
    ],
    "a": 1,
    "e": "Получатель пишут в скобках между func и именем."
   },
   {
    "q": "Метод должен изменить поле структуры. Какой нужен получатель?",
    "o": [
     "(c Counter)",
     "(Counter)",
     "(c *Counter)",
     "(c &Counter)"
    ],
    "a": 2,
    "e": "Через указатель метод меняет оригинал, а не копию."
   },
   {
    "q": "Что будет, если метод с получателем-значением меняет поле?",
    "o": [
     "Ошибка компиляции",
     "Программа остановится",
     "Изменится оригинал",
     "Изменится только копия"
    ],
    "a": 3,
    "e": "Программа соберётся, но изменение пропадёт после выхода из метода."
   },
   {
    "q": "Что такое NewBasket в Go?",
    "o": [
     "Особое слово языка",
     "Обычная функция, которая готовит значение",
     "Метод, который вызывается сам",
     "Обязательная часть каждой структуры"
    ],
    "a": 1,
    "e": "Конструктор — соглашение об именах, а не часть языка."
   },
   {
    "q": "type Celsius float64. Можно ли сложить переменную Celsius с переменной float64?",
    "o": [
     "Да, типы одинаковы внутри",
     "Да, результат будет float64",
     "Нет, нужно явное преобразование",
     "Нет, такие типы вообще не складываются"
    ],
    "a": 2,
    "e": "Это разные типы, компилятор не смешивает их сам."
   },
   {
    "q": "Когда fmt.Println вызывает метод String()?",
    "o": [
     "Никогда, его вызывают вручную",
     "Только для структур",
     "Когда он есть у печатаемого значения",
     "Только вместе с %d"
    ],
    "a": 2,
    "e": "Пакет fmt проверяет, есть ли у значения метод String() string."
   },
   {
    "q": "Manager встраивает Employee с полем Name. Как обратиться к нему?",
    "o": [
     "Только m.Employee.Name",
     "m.Name или m.Employee.Name",
     "m->Name",
     "Employee.Name"
    ],
    "a": 1,
    "e": "Поля встроенного типа доступны напрямую, полный путь тоже работает."
   },
   {
    "q": "У Dog и встроенного Animal есть метод Sound. Какой вызовет d.Sound()?",
    "o": [
     "Метод Animal",
     "Оба по очереди",
     "Метод Dog",
     "Программа не соберётся"
    ],
    "a": 2,
    "e": "Метод внешнего типа перекрывает внутренний."
   },
   {
    "q": "К какому типу нельзя добавить метод?",
    "o": [
     "К своей структуре",
     "К своему типу на основе среза",
     "К своему типу на основе int",
     "К int напрямую"
    ],
    "a": 3,
    "e": "Методы объявляют только для типов своего пакета. Создайте свой тип на основе int."
   },
   {
    "q": "Почему нельзя писать fmt.Sprintf(\"%v\", s) внутри метода String() самого s?",
    "o": [
     "%v не работает со своими типами",
     "Метод будет вызывать сам себя бесконечно",
     "Sprintf нельзя вызывать в методах",
     "Получится пустая строка"
    ],
    "a": 1,
    "e": "Для %v пакет fmt снова вызовет String(), и так до переполнения стека."
   }
  ]
 },
 {
  "id": "go-3-3",
  "body": "## Зачем нужны интерфейсы\nПредставьте розетку. Ей всё равно, что в неё включат: лампу, чайник или зарядку. Важно только одно: вилка подходит. В программе бывает так же. Функции, которая считает общую площадь, не важно, круг перед ней или прямоугольник. Ей нужно лишь, чтобы у фигуры **был метод** `Area`.\n\n**Интерфейс** — это тип, который описывает не данные, а умения: список методов. Любое значение, у которого есть все эти методы, подходит под интерфейс.\n\nВ примерах этого урока для краткости не показаны строки `package main` и `import`. В своей программе их нужно писать, как обычно.\n\n### Объявление и использование\n```go\ntype Shape interface {\n\tArea() float64\n}\n\ntype Rect struct{ W, H float64 }\n\nfunc (r Rect) Area() float64 { return r.W * r.H }\n\ntype Circle struct{ R float64 }\n\nfunc (c Circle) Area() float64 { return math.Pi * c.R * c.R }\n\nfunc printArea(s Shape) {\n\tfmt.Printf(\"%.2f\\n\", s.Area())\n}\n\nfunc main() {\n\tprintArea(Rect{3, 4}) // 12.00\n\tprintArea(Circle{1})  // 3.14\n}\n```\nФункция `printArea` написана один раз, но работает с двумя разными типами. Появится треугольник — её не придётся менять.\n\nСамое полезное следствие: в одном срезе могут лежать значения разных типов. Вызов `s.Area()` каждый раз выбирает метод того типа, который лежит внутри:\n```go\ntype Shape interface{ Area() float64 }\n\ntype Rect struct{ W, H float64 }\ntype Square struct{ A float64 }\n\nfunc (r Rect) Area() float64   { return r.W * r.H }\nfunc (s Square) Area() float64 { return s.A * s.A }\n\nfunc main() {\n\tshapes := []Shape{Rect{2, 5}, Square{3}}\n\ttotal := 0.0\n\tfor _, s := range shapes {\n\t\ttotal += s.Area()\n\t}\n\tfmt.Println(total) // 19\n}\n```\n\n## Неявная реализация\nОбратите внимание: нигде не написано «`Rect` реализует `Shape`». В Go это и не нужно. Если у типа есть все методы интерфейса с точно такими же параметрами и результатами, он подходит автоматически. Это называется **неявной реализацией**.\n\nБлагодаря этому можно придумать свой интерфейс для чужого типа, который написали задолго до вас.\n\nЕсли метода не хватает, программа не соберётся:\n```go\ntype Speaker interface{ Speak() string }\n\ntype Stone struct{}\n\nfunc main() {\n\tvar s Speaker = Stone{} // ошибка компиляции: missing method Speak\n\tfmt.Println(s)\n}\n```\n\n### Получатель-указатель\nПомните два вида получателей? Если метод объявлен с получателем `*Counter`, то интерфейсу подходит только указатель, а не само значение:\n```go\ntype Adder interface{ Add(n int) }\n\ntype Counter struct{ total int }\n\nfunc (c *Counter) Add(n int) { c.total += n }\n\nfunc main() {\n\tc := Counter{}\n\tvar a Adder = &c // без & была бы ошибка\n\ta.Add(5)\n\ta.Add(2)\n\tfmt.Println(c.total) // 7\n}\n```\nПричина простая: метод меняет оригинал, а в интерфейсе лежала бы копия. Go запрещает такую запись, чтобы изменения не пропадали незаметно.\n\n> Сообщение компилятора «method Add has pointer receiver» почти всегда означает, что перед значением забыт знак &.\n\n### Знакомый интерфейс fmt.Stringer\nВы уже писали метод `String()`, и `fmt.Println` сам его находил. Это работает через интерфейс из пакета `fmt`:\n```go\ntype Stringer interface {\n\tString() string\n}\n```\nПакет `fmt` ничего не знает о вашем типе. Он лишь проверяет, есть ли у значения метод `String`.\n\n## any: любое значение\nЕсли в интерфейсе нет ни одного метода, ему подходит всё. Такой интерфейс пишут `interface{}`, а короткое имя — `any`:\n```go\nitems := []any{42, \"чай\", true, 2.5}\nfor _, x := range items {\n\tfmt.Printf(\"%v %T\\n\", x, x)\n}\n// 42 int\n// чай string\n// true bool\n// 2.5 float64\n```\nИменно `any` принимают `fmt.Println` и `fmt.Printf`, поэтому им можно передать что угодно.\n\nУ этой свободы есть цена: компилятор больше не знает, что внутри, и не разрешит, например, сложение:\n```go\nvar x any = 5\nfmt.Println(x + 1) // ошибка компиляции: mismatched types\n```\nБерите `any`, только когда тип действительно неизвестен заранее.\n\n## Утверждение типа\nЧтобы достать из интерфейса настоящее значение, используют **утверждение типа**: `x.(int)`. Мы говорим Go: «я утверждаю, что внутри лежит `int`».\n```go\nvar x any = 5\nn := x.(int)\nfmt.Println(n + 1) // 6\n```\nЕсли утверждение неверно, программа аварийно остановится. Поэтому почти всегда пишут безопасную форму с двумя результатами, как при чтении из словаря:\n```go\nvar x any = \"привет\"\nn, ok := x.(int)\nfmt.Println(n, ok) // 0 false\ns, ok := x.(string)\nfmt.Println(s, ok) // привет true\n```\n\n### Проверка дополнительного умения\nУтверждать можно не только конкретный тип, но и другой интерфейс. Так узнают, умеет ли значение что-то ещё:\n```go\ntype Dog struct{ Name string }\n\nfunc (d Dog) Bark() string { return d.Name + \": гав\" }\n\ntype Barker interface{ Bark() string }\n\nfunc greet(x any) {\n\tif b, ok := x.(Barker); ok {\n\t\tfmt.Println(b.Bark())\n\t\treturn\n\t}\n\tfmt.Println(\"молчит\")\n}\n\nfunc main() {\n\tgreet(Dog{\"Рекс\"}) // Рекс: гав\n\tgreet(10)          // молчит\n}\n```\n\n## switch по типу\nКогда вариантов несколько, удобнее `switch` по типу. Вместо имени типа в скобках стоит слово `type`:\n```go\nfunc describe(x any) string {\n\tswitch v := x.(type) {\n\tcase nil:\n\t\treturn \"пусто\"\n\tcase int:\n\t\treturn fmt.Sprintf(\"целое, удвоенное: %d\", v*2)\n\tcase string:\n\t\treturn fmt.Sprintf(\"текст, байтов: %d\", len(v))\n\tcase bool, float64:\n\t\treturn fmt.Sprintf(\"другое: %v\", v)\n\tdefault:\n\t\treturn fmt.Sprintf(\"не знаю тип %T\", v)\n\t}\n}\n\nfunc main() {\n\tfmt.Println(describe(21))       // целое, удвоенное: 42\n\tfmt.Println(describe(\"go\"))     // текст, байтов: 2\n\tfmt.Println(describe(true))     // другое: true\n\tfmt.Println(describe([]int{1})) // не знаю тип []int\n\tfmt.Println(describe(nil))      // пусто\n}\n```\nВнутри каждой ветки `v` уже имеет нужный тип, поэтому в ветке `int` можно умножать. Если в ветке перечислено несколько типов, `v` остаётся интерфейсом.\n\n> Если вы пишете switch по своим же типам, чтобы выбрать действие, подумайте о методе в интерфейсе. Новый тип тогда не потребует менять switch.\n\n## nil в интерфейсе\nВнутри интерфейса хранится **пара**: тип и значение. Пока туда ничего не положили, пары нет, и интерфейс равен `nil`. Вызов метода у такого интерфейса — аварийная остановка.\n\nНо есть знаменитая ловушка. Если положить в интерфейс **пустой указатель**, тип в паре уже есть, и сам интерфейс не равен `nil`:\n```go\ntype Speaker interface{ Speak() string }\n\ntype Cat struct{}\n\nfunc (c *Cat) Speak() string { return \"мяу\" }\n\nfunc main() {\n\tvar s Speaker\n\tfmt.Println(s == nil) // true\n\n\tvar c *Cat // пустой указатель\n\ts = c\n\tfmt.Println(c == nil) // true\n\tfmt.Println(s == nil) // false\n}\n```\nКоробка с надписью «кот», в которой никого нет, — это всё равно не отсутствие коробки. Вывод для практики: если функция возвращает интерфейс и нужно вернуть «ничего», пишите прямо `return nil`, а не переменную-указатель.\n\n## Маленькие интерфейсы\nВ Go принято делать интерфейсы из одного-двух методов. Чем меньше требований, тем больше типов подходит и тем легче написать замену для проверки программы. Имя интерфейса с одним методом обычно получают от глагола с окончанием `-er`: `Reader`, `Writer`, `Stringer`.\n\nБольшой интерфейс собирают из маленьких, просто перечисляя их внутри:\n```go\ntype Opener interface{ Open() string }\ntype Closer interface{ Close() string }\n\ntype OpenCloser interface {\n\tOpener\n\tCloser\n}\n\ntype Door struct{}\n\nfunc (Door) Open() string  { return \"открыто\" }\nfunc (Door) Close() string { return \"закрыто\" }\n\nfunc main() {\n\tvar d OpenCloser = Door{}\n\tfmt.Println(d.Open(), d.Close()) // открыто закрыто\n}\n```\nЕщё два совета опытных разработчиков:\n- объявляйте интерфейс там, где он **используется**, а не рядом с типом;\n- функция пусть **принимает интерфейс**, а **возвращает конкретный тип**;\n- не создавайте интерфейс заранее, на всякий случай. Он нужен, когда появилась вторая реализация.\n\n## io.Reader и io.Writer\nСамые известные маленькие интерфейсы лежат в пакете `io`:\n```go\ntype Reader interface {\n\tRead(p []byte) (n int, err error)\n}\n\ntype Writer interface {\n\tWrite(p []byte) (n int, err error)\n}\n```\n`Reader` — то, откуда можно читать байты, `Writer` — то, куда их можно писать. Тип `error` означает ошибку, о нём следующий урок. Файл, экран, сетевое соединение, текст в памяти — всё это читатели и писатели. Экран — это `os.Stdout`, а `strings.Builder` собирает текст в памяти.\n\nФункция `fmt.Fprintf` пишет в любой `Writer`. Поэтому один и тот же код может печатать на экран или собирать текст:\n```go\nfunc report(w io.Writer, name string, score int) {\n\tfmt.Fprintf(w, \"%s: %d\\n\", name, score)\n}\n\nfunc main() {\n\treport(os.Stdout, \"Анна\", 5) // Анна: 5\n\n\tvar sb strings.Builder\n\treport(&sb, \"Иван\", 4)\n\tfmt.Println(len(sb.String())) // 12\n}\n```\nС чтением то же самое. `bufio.NewScanner` принимает любой `Reader`: клавиатуру `os.Stdin` или готовый текст через `strings.NewReader`:\n```go\nfunc countLines(r io.Reader) int {\n\tsc := bufio.NewScanner(r)\n\tn := 0\n\tfor sc.Scan() {\n\t\tn++\n\t}\n\treturn n\n}\n\nfunc main() {\n\tfmt.Println(countLines(strings.NewReader(\"раз\\nдва\\nтри\"))) // 3\n}\n```\nЧтобы проверить такую функцию, не нужны ни файл, ни клавиатура.\n\n### Свой Writer\nДостаточно одного метода. Этот писатель ничего не сохраняет, только считает байты:\n```go\ntype ByteCounter struct{ N int }\n\nfunc (b *ByteCounter) Write(p []byte) (int, error) {\n\tb.N += len(p)\n\treturn len(p), nil\n}\n\nfunc main() {\n\tvar c ByteCounter\n\tfmt.Fprintf(&c, \"hello %d\", 42)\n\tfmt.Println(c.N) // 8\n}\n```\nМетод возвращает, сколько байтов принято, и `nil` — «ошибки нет».\n\n## Типичные ошибки\n- В интерфейс кладут значение, а метод объявлен для указателя: нужен `&`.\n- Используют `x.(int)` без `ok` и получают аварийную остановку.\n- Возвращают пустой указатель как интерфейс и удивляются, что он не `nil`.\n- Всюду пишут `any` и теряют проверки компилятора.\n\n## Итоги\n- Интерфейс — список методов; тип подходит, если у него есть они все.\n- Реализация неявная, писать о ней ничего не нужно.\n- `any` принимает любое значение, но требует проверки типа.\n- `v, ok := x.(T)` безопасно достаёт значение, `switch v := x.(type)` разбирает варианты.\n- Интерфейс с пустым указателем внутри не равен `nil`.\n- Делайте интерфейсы маленькими; `io.Reader` и `io.Writer` — лучший пример.",
  "tasks": [
   {
    "q": "Создайте интерфейс Greeter с методом Greet() string и два типа: Russian и English. Первый здоровается «Привет», второй «Hello». По коду языка выберите тип и выведите приветствие.\n\n\nВходные данные:\nОдно слово: ru или en.\n\n\nВыходные данные:\nОдна строка: Привет или Hello.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Greeter interface {\n\tGreet() string\n}\n\n// объявите типы Russian и English с методом Greet\n\nfunc main() {\n\tvar lang string\n\tfmt.Scan(&lang)\n\tvar g Greeter\n\t// выберите, что положить в g\n\tfmt.Println(g.Greet())\n}",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Greeter interface {\n\tGreet() string\n}\n\ntype Russian struct{}\ntype English struct{}\n\nfunc (Russian) Greet() string { return \"Привет\" }\nfunc (English) Greet() string { return \"Hello\" }\n\nfunc main() {\n\tvar lang string\n\tfmt.Scan(&lang)\n\tvar g Greeter = Russian{}\n\tif lang == \"en\" {\n\t\tg = English{}\n\t}\n\tfmt.Println(g.Greet())\n}",
    "method": "Переменная g имеет тип интерфейса, поэтому в неё можно положить любой из двух типов. Последняя строка не знает, какой именно язык выбран. У получателя нет имени, потому что метод им не пользуется.",
    "tests": [
     {
      "input": "ru",
      "expected": "Привет"
     },
     {
      "input": "en",
      "expected": "Hello"
     },
     {
      "input": "  en",
      "expected": "Hello"
     }
    ]
   },
   {
    "q": "Посчитайте общую площадь фигур. Создайте интерфейс Shape с методом Area() int и типы Rect и Square, сложите фигуры в один срез и найдите сумму.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Затем n строк: «rect a b» — прямоугольник или «square a» — квадрат. Стороны — целые числа от 1 до 1000.\n\n\nВыходные данные:\nОдно целое число — сумма площадей.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Shape interface{ Area() int }\n\ntype Rect struct{ A, B int }\ntype Square struct{ A int }\n\nfunc (r Rect) Area() int   { return r.A * r.B }\nfunc (s Square) Area() int { return s.A * s.A }\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tvar shapes []Shape\n\tfor range n {\n\t\tvar kind string\n\t\tvar a, b int\n\t\tfmt.Scan(&kind, &a)\n\t\tif kind == \"rect\" {\n\t\t\tfmt.Scan(&b)\n\t\t\tshapes = append(shapes, Rect{a, b})\n\t\t} else {\n\t\t\tshapes = append(shapes, Square{a})\n\t\t}\n\t}\n\ttotal := 0\n\tfor _, s := range shapes {\n\t\ttotal += s.Area()\n\t}\n\tfmt.Println(total)\n}",
    "method": "Срез []Shape хранит фигуры разных типов. При подсчёте не нужны условия: каждый тип сам знает свою площадь. Вторую сторону читаем только для прямоугольника.",
    "tests": [
     {
      "input": "2\nrect 3 4\nsquare 5",
      "expected": "37"
     },
     {
      "input": "1\nsquare 1",
      "expected": "1"
     },
     {
      "input": "3\nrect 1 10\nrect 2 2\nsquare 10",
      "expected": "114"
     }
    ]
   },
   {
    "q": "Напишите интерфейс Account с методами Deposit(n int) и Balance() int и тип Wallet, который хранит деньги. Методы объявите с получателем-указателем. Переменная в main должна иметь тип Account.\n\n\nВходные данные:\nВ первой строке количество пополнений n (от 0 до 100), во второй n целых чисел через пробел (от 1 до 1000).\n\n\nВыходные данные:\nОдно целое число — баланс после всех пополнений.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Account interface {\n\tDeposit(n int)\n\tBalance() int\n}\n\ntype Wallet struct{ sum int }\n\nfunc main() {\n\tvar acc Account // положите сюда кошелёк\n\tvar n int\n\tfmt.Scan(&n)\n\t// прочитайте и внесите n сумм\n\tfmt.Println(acc.Balance())\n}",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Account interface {\n\tDeposit(n int)\n\tBalance() int\n}\n\ntype Wallet struct{ sum int }\n\nfunc (w *Wallet) Deposit(n int) { w.sum += n }\nfunc (w *Wallet) Balance() int  { return w.sum }\n\nfunc main() {\n\tvar acc Account = &Wallet{}\n\tvar n int\n\tfmt.Scan(&n)\n\tfor range n {\n\t\tvar x int\n\t\tfmt.Scan(&x)\n\t\tacc.Deposit(x)\n\t}\n\tfmt.Println(acc.Balance())\n}",
    "method": "Deposit меняет кошелёк, поэтому получатель — указатель. Значит, в интерфейс кладём &Wallet{}, а не Wallet{}: иначе программа не соберётся.",
    "tests": [
     {
      "input": "3\n10 20 30",
      "expected": "60"
     },
     {
      "input": "0",
      "expected": "0"
     },
     {
      "input": "1\n1000",
      "expected": "1000"
     }
    ]
   },
   {
    "q": "Слова из ввода превратите в значения разных типов и сложите в срез []any: целые числа — как int, слова true и false — как bool, остальное — как string. Затем с помощью switch по типу посчитайте, сколько значений каждого типа. Число проверяйте функцией strconv.Atoi.\n\n\nВходные данные:\nОдна строка — от 1 до 100 слов через пробел.\n\n\nВыходные данные:\nТри строки: «int: k», «bool: k» и «string: k».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strconv\"\n\t\"strings\"\n)\n\nfunc parse(s string) any {\n\tif n, err := strconv.Atoi(s); err == nil {\n\t\treturn n\n\t}\n\tif s == \"true\" || s == \"false\" {\n\t\treturn s == \"true\"\n\t}\n\treturn s\n}\n\nfunc main() {\n\tsc := bufio.NewScanner(os.Stdin)\n\tsc.Scan()\n\tvar items []any\n\tfor _, w := range strings.Fields(sc.Text()) {\n\t\titems = append(items, parse(w))\n\t}\n\tints, bools, strs := 0, 0, 0\n\tfor _, x := range items {\n\t\tswitch x.(type) {\n\t\tcase int:\n\t\t\tints++\n\t\tcase bool:\n\t\t\tbools++\n\t\tcase string:\n\t\t\tstrs++\n\t\t}\n\t}\n\tfmt.Println(\"int:\", ints)\n\tfmt.Println(\"bool:\", bools)\n\tfmt.Println(\"string:\", strs)\n}",
    "method": "Функция parse возвращает any, потому что тип результата заранее неизвестен. В switch само значение не нужно, поэтому пишем switch x.(type) без переменной.",
    "tests": [
     {
      "input": "5 чай true 12 false кофе -3",
      "expected": "int: 3\nbool: 2\nstring: 2"
     },
     {
      "input": "go",
      "expected": "int: 0\nbool: 0\nstring: 1"
     },
     {
      "input": "True 1.5 0",
      "expected": "int: 1\nbool: 0\nstring: 2"
     }
    ]
   },
   {
    "q": "У животных на ферме есть имя, а некоторые ещё умеют летать. Создайте интерфейс Animal с методом Name() string и интерфейс Flyer с методом Fly() string. Тип Cow реализует только Animal, тип Duck — оба. С помощью утверждения типа выведите полёт только у тех, кто умеет.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). Затем n строк: вид (cow или duck) и имя через пробел.\n\n\nВыходные данные:\nДля каждого животного строка: «Имя летит» или «Имя стоит на земле».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Animal interface{ Name() string }\ntype Flyer interface{ Fly() string }\n\ntype Cow struct{ name string }\ntype Duck struct{ name string }\n\nfunc (c Cow) Name() string  { return c.name }\nfunc (d Duck) Name() string { return d.name }\nfunc (d Duck) Fly() string  { return d.name + \" летит\" }\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tfor range n {\n\t\tvar kind, name string\n\t\tfmt.Scan(&kind, &name)\n\t\tvar a Animal = Cow{name}\n\t\tif kind == \"duck\" {\n\t\t\ta = Duck{name}\n\t\t}\n\t\tif f, ok := a.(Flyer); ok {\n\t\t\tfmt.Println(f.Fly())\n\t\t} else {\n\t\t\tfmt.Println(a.Name(), \"стоит на земле\")\n\t\t}\n\t}\n}",
    "method": "Утверждение a.(Flyer) проверяет не конкретный тип, а наличие метода Fly. Если позже появится орёл, эта проверка сработает и для него без изменений.",
    "tests": [
     {
      "input": "2\ncow Мурка\nduck Кряк",
      "expected": "Мурка стоит на земле\nКряк летит"
     },
     {
      "input": "1\nduck Дональд",
      "expected": "Дональд летит"
     },
     {
      "input": "3\ncow А\ncow Б\nduck В",
      "expected": "А стоит на земле\nБ стоит на земле\nВ летит"
     }
    ]
   },
   {
    "q": "Напишите свой io.Writer: тип UpperWriter хранит текст и в методе Write добавляет к нему полученные байты, переведённые в верхний регистр. В main выводите в него через fmt.Fprintf строки «имя=число», затем напечатайте накопленный текст.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). Затем n строк: слово латинскими буквами и целое число через пробел.\n\n\nВыходные данные:\nn строк вида ИМЯ=число большими буквами.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\ntype UpperWriter struct {\n\tsb strings.Builder\n}\n\nfunc (u *UpperWriter) Write(p []byte) (int, error) {\n\t// добавьте в u.sb текст большими буквами\n\treturn len(p), nil\n}\n\nfunc main() {\n\tvar u UpperWriter\n\tvar n int\n\tfmt.Scan(&n)\n\t// для каждой пары вызовите fmt.Fprintf(&u, ...)\n\tfmt.Print(u.sb.String())\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\ntype UpperWriter struct {\n\tsb strings.Builder\n}\n\nfunc (u *UpperWriter) Write(p []byte) (int, error) {\n\tu.sb.WriteString(strings.ToUpper(string(p)))\n\treturn len(p), nil\n}\n\nfunc main() {\n\tvar u UpperWriter\n\tvar n int\n\tfmt.Scan(&n)\n\tfor range n {\n\t\tvar name string\n\t\tvar x int\n\t\tfmt.Scan(&name, &x)\n\t\tfmt.Fprintf(&u, \"%s=%d\\n\", name, x)\n\t}\n\tfmt.Print(u.sb.String())\n}",
    "method": "Fprintf сам готовит текст и отдаёт его методу Write в виде байтов. Преобразуем их в строку, меняем регистр и добавляем в Builder. Возвращаем количество принятых байтов и nil — ошибки нет.",
    "tests": [
     {
      "input": "2\nport 8080\nDebug 1",
      "expected": "PORT=8080\nDEBUG=1"
     },
     {
      "input": "1\nx -5",
      "expected": "X=-5"
     },
     {
      "input": "3\na 1\nb 2\nc 3",
      "expected": "A=1\nB=2\nC=3"
     }
    ]
   },
   {
    "q": "Магазин применяет скидки цепочкой. Интерфейс Discount имеет метод Apply(price int) int. Тип Percent уменьшает цену на p процентов (целая арифметика: цена минус цена*p/100), тип Fixed вычитает сумму, но цена не опускается ниже нуля. Примените скидки по порядку.\n\n\nВходные данные:\nВ первой строке цена (от 1 до 1000000) и число скидок n (от 0 до 20). Затем n строк: «percent p» (p от 0 до 100) или «fixed s» (s от 0 до 1000000).\n\n\nВыходные данные:\nОдно целое число — итоговая цена.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Discount interface{ Apply(price int) int }\n\ntype Percent struct{ P int }\ntype Fixed struct{ Sum int }\n\nfunc (d Percent) Apply(price int) int { return price - price*d.P/100 }\nfunc (d Fixed) Apply(price int) int   { return max(0, price-d.Sum) }\n\nfunc main() {\n\tvar price, n int\n\tfmt.Scan(&price, &n)\n\tvar chain []Discount\n\tfor range n {\n\t\tvar kind string\n\t\tvar x int\n\t\tfmt.Scan(&kind, &x)\n\t\tif kind == \"percent\" {\n\t\t\tchain = append(chain, Percent{x})\n\t\t} else {\n\t\t\tchain = append(chain, Fixed{x})\n\t\t}\n\t}\n\tfor _, d := range chain {\n\t\tprice = d.Apply(price)\n\t}\n\tfmt.Println(price)\n}",
    "method": "Каждая скидка получает цену и возвращает новую, результат становится входом следующей. Порядок важен: сначала процент, потом сумма и наоборот дают разные ответы.",
    "tests": [
     {
      "input": "1000 2\npercent 10\nfixed 50",
      "expected": "850"
     },
     {
      "input": "1000 2\nfixed 50\npercent 10",
      "expected": "855"
     },
     {
      "input": "30 1\nfixed 100",
      "expected": "0"
     }
    ]
   },
   {
    "q": "Функция find ищет пользователя и возвращает интерфейс Named (метод Name() string). Если пользователя нет, она должна вернуть настоящий nil, чтобы проверка u == nil сработала. Реализуйте её на словаре map[int]*User и не попадитесь в ловушку с пустым указателем.\n\n\nВходные данные:\nВ первой строке числа n и q (от 1 до 100). Затем n строк: номер и имя. Затем q номеров, каждый в своей строке.\n\n\nВыходные данные:\nq строк: имя пользователя или слово «нет».",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Named interface{ Name() string }\n\ntype User struct{ name string }\n\nfunc (u *User) Name() string { return u.name }\n\nfunc find(users map[int]*User, id int) Named {\n\treturn users[id] // здесь ловушка: исправьте\n}\n\nfunc main() {\n\tvar n, q int\n\tfmt.Scan(&n, &q)\n\tusers := map[int]*User{}\n\t// прочитайте пользователей и ответьте на запросы\n\tfmt.Println(find(users, q) == nil)\n}",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Named interface{ Name() string }\n\ntype User struct{ name string }\n\nfunc (u *User) Name() string { return u.name }\n\nfunc find(users map[int]*User, id int) Named {\n\tu, ok := users[id]\n\tif !ok {\n\t\treturn nil\n\t}\n\treturn u\n}\n\nfunc main() {\n\tvar n, q int\n\tfmt.Scan(&n, &q)\n\tusers := map[int]*User{}\n\tfor range n {\n\t\tvar id int\n\t\tvar name string\n\t\tfmt.Scan(&id, &name)\n\t\tusers[id] = &User{name}\n\t}\n\tfor range q {\n\t\tvar id int\n\t\tfmt.Scan(&id)\n\t\tu := find(users, id)\n\t\tif u == nil {\n\t\t\tfmt.Println(\"нет\")\n\t\t} else {\n\t\t\tfmt.Println(u.Name())\n\t\t}\n\t}\n}",
    "method": "Если вернуть users[id] сразу, для отсутствующего ключа в интерфейс попадёт пустой указатель вместе с типом *User. Сравнение с nil даст false, а вызов Name завершит программу аварийно. Поэтому при отсутствии пишем return nil.",
    "tests": [
     {
      "input": "2 3\n1 Анна\n2 Иван\n2\n5\n1",
      "expected": "Иван\nнет\nАнна"
     },
     {
      "input": "1 1\n7 Олег\n8",
      "expected": "нет"
     },
     {
      "input": "1 2\n10 Ева\n10\n10",
      "expected": "Ева\nЕва"
     }
    ]
   },
   {
    "q": "Напишите функцию stats(r io.Reader) (int, int), которая считает строки и слова в любом источнике. Вызовите её дважды: для готового текста через strings.NewReader(\"раз два\\nтри\") и для os.Stdin.\n\n\nВходные данные:\nОт 1 до 100 строк текста, каждая не пустая.\n\n\nВыходные данные:\nДве строки по два числа через пробел: строки и слова сначала для готового текста, затем для ввода.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"io\"\n\t\"os\"\n\t\"strings\"\n)\n\nfunc stats(r io.Reader) (int, int) {\n\tsc := bufio.NewScanner(r)\n\tlines, words := 0, 0\n\tfor sc.Scan() {\n\t\tlines++\n\t\twords += len(strings.Fields(sc.Text()))\n\t}\n\treturn lines, words\n}\n\nfunc main() {\n\tfmt.Println(stats(strings.NewReader(\"раз два\\nтри\")))\n\tfmt.Println(stats(os.Stdin))\n}",
    "method": "Параметр io.Reader принимает и текст в памяти, и ввод программы. Println можно передать сразу оба результата функции, он напечатает их через пробел.",
    "tests": [
     {
      "input": "Go простой язык\nи быстрый",
      "expected": "2 3\n2 5"
     },
     {
      "input": "слово",
      "expected": "2 3\n1 1"
     },
     {
      "input": "a b\nc d\ne f g",
      "expected": "2 3\n3 7"
     }
    ]
   },
   {
    "q": "Соберите маленький калькулятор выражений. Интерфейс Expr имеет метод Eval() int. Тип Num — число, типы Add и Mul содержат два поля L и R типа Expr. Выражение записано в префиксном виде: сначала знак, потом две части. Постройте дерево рекурсивной функцией и вычислите его.\n\n\nВходные данные:\nОдна строка: слова через пробел — знаки + и * и целые числа от 0 до 100. Запись правильная, в ней не больше 50 слов.\n\n\nВыходные данные:\nОдно целое число — значение выражения.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"strconv\"\n)\n\ntype Expr interface{ Eval() int }\n\ntype Num struct{ V int }\n\nfunc (n Num) Eval() int { return n.V }\n\n// объявите Add и Mul с методом Eval\n\n// read читает одно слово и возвращает готовую часть выражения\nfunc read() Expr {\n\tvar w string\n\tfmt.Scan(&w)\n\tn, _ := strconv.Atoi(w)\n\treturn Num{n} // добавьте случаи \"+\" и \"*\"\n}\n\nfunc main() {\n\tfmt.Println(read().Eval())\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strconv\"\n)\n\ntype Expr interface{ Eval() int }\n\ntype Num struct{ V int }\ntype Add struct{ L, R Expr }\ntype Mul struct{ L, R Expr }\n\nfunc (n Num) Eval() int { return n.V }\nfunc (a Add) Eval() int { return a.L.Eval() + a.R.Eval() }\nfunc (m Mul) Eval() int { return m.L.Eval() * m.R.Eval() }\n\nfunc read() Expr {\n\tvar w string\n\tfmt.Scan(&w)\n\tif w == \"+\" {\n\t\tl := read()\n\t\tr := read()\n\t\treturn Add{l, r}\n\t}\n\tif w == \"*\" {\n\t\tl := read()\n\t\tr := read()\n\t\treturn Mul{l, r}\n\t}\n\tn, _ := strconv.Atoi(w)\n\treturn Num{n}\n}\n\nfunc main() {\n\tfmt.Println(read().Eval())\n}",
    "method": "Увидев знак, функция дважды вызывает саму себя: сначала для левой части, потом для правой. Поля L и R имеют тип интерфейса, поэтому внутри может быть и число, и другое выражение. Eval так же спускается по дереву.",
    "tests": [
     {
      "input": "+ 2 * 3 4",
      "expected": "14"
     },
     {
      "input": "7",
      "expected": "7"
     },
     {
      "input": "* + 1 2 + 3 4",
      "expected": "21"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что описывает интерфейс в Go?",
    "o": [
     "Набор методов, которые должны быть у типа",
     "Поля структуры и их типы",
     "Порядок запуска функций",
     "Место хранения данных в памяти"
    ],
    "a": 0,
    "e": "Интерфейс говорит, что значение умеет делать, а не из чего состоит."
   },
   {
    "q": "Как указать, что тип Rect реализует интерфейс Shape?",
    "o": [
     "Ничего: достаточно иметь все методы",
     "Написать Rect implements Shape",
     "Встроить Shape в Rect",
     "Зарегистрировать тип в init"
    ],
    "a": 0,
    "e": "Реализация в Go неявная, компилятор проверяет методы сам."
   },
   {
    "q": "Метод Add объявлен для *Counter. Что можно положить в интерфейс с методом Add?",
    "o": [
     "Только c",
     "И c, и &c",
     "Ни то, ни другое",
     "Только &c"
    ],
    "a": 3,
    "e": "Метод с получателем-указателем есть в наборе методов указателя, но не значения."
   },
   {
    "q": "Что такое any?",
    "o": [
     "Тип для любых чисел",
     "Случайный тип, выбранный компилятором",
     "Другое имя пустого интерфейса interface{}",
     "Специальное значение вместо nil"
    ],
    "a": 2,
    "e": "У пустого интерфейса нет требований, поэтому подходит любое значение."
   },
   {
    "q": "Что произойдёт при n := x.(int), если внутри x лежит строка?",
    "o": [
     "n станет равно 0",
     "Программа аварийно остановится",
     "Строка превратится в число",
     "Будет ошибка компиляции"
    ],
    "a": 1,
    "e": "Без второго результата ok неверное утверждение вызывает панику."
   },
   {
    "q": "Что вернёт n, ok := x.(int), если внутри x лежит строка?",
    "o": [
     "0 и false",
     "Длину строки и true",
     "Панику",
     "nil и false"
    ],
    "a": 0,
    "e": "Безопасная форма даёт нулевое значение типа и false."
   },
   {
    "q": "В переменную интерфейса s положили пустой указатель типа *Cat. Чему равно s == nil?",
    "o": [
     "false",
     "true",
     "Ошибка компиляции",
     "Паника"
    ],
    "a": 0,
    "e": "Внутри интерфейса уже записан тип *Cat, поэтому он не пуст."
   },
   {
    "q": "Какой тип у v в ветке case int конструкции switch v := x.(type)?",
    "o": [
     "int",
     "any",
     "interface{}",
     "string"
    ],
    "a": 0,
    "e": "В ветке с одним типом переменная сразу имеет этот тип."
   },
   {
    "q": "Почему в Go любят маленькие интерфейсы?",
    "o": [
     "Они занимают меньше места в файле",
     "Большие интерфейсы запрещены",
     "Они не требуют методов",
     "Им подходит больше типов и их проще заменить"
    ],
    "a": 3,
    "e": "Один метод легко реализовать, поэтому io.Writer подходит и файлу, и тексту в памяти."
   },
   {
    "q": "Что примет функция с параметром io.Writer?",
    "o": [
     "Любое значение с методом Write нужного вида",
     "Только os.Stdout",
     "Только файл на диске",
     "Только строку"
    ],
    "a": 0,
    "e": "Это может быть экран, файл, *strings.Builder или ваш собственный тип."
   }
  ]
 }
]);
