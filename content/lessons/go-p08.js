addLessons("go", [
 {
  "id": "go-6-1",
  "body": "## Сначала измеряем, потом ускоряем\nGo сам распределяет память и убирает мусор. В большинстве программ об этом можно не думать. Но когда сервис отвечает медленно или съедает гигабайты, нужно понимать, что происходит внутри.\n\nГлавное правило: **не угадывайте, а измеряйте**. Человек почти всегда ошибается в том, какое место тормозит. Порядок работы такой: написать понятный код, измерить, найти самое дорогое место, исправить его, измерить снова.\n\n## Стек и куча\nПамять программы делится на две области.\n\n**Стек** — личная область каждой горутины. Функция вызвана — под её переменные занято место сверху, функция вернулась — место свободно. Это почти бесплатно. Стек горутины начинается с 2 КБ и растёт сам.\n\n**Куча** — общая область. В ней живёт то, что может пережить функцию. Место в куче выделяется дольше, а освобождает его сборщик мусора.\n\n### Escape analysis\nГде разместить переменную, решает компилятор. Он проверяет, может ли значение понадобиться после возврата из функции. Это называется **escape analysis** — анализ «убегания».\n```go\npackage main\n\nimport \"fmt\"\n\ntype Point struct{ X, Y int }\n\nfunc byValue() Point {\n\tp := Point{1, 2}\n\treturn p // возвращается копия, p остаётся на стеке\n}\n\nfunc byPointer() *Point {\n\tp := Point{1, 2}\n\treturn &p // адрес нужен снаружи, p уходит в кучу\n}\n\nfunc main() {\n\ta := byValue()\n\tb := byPointer()\n\tfmt.Println(a.X + b.Y) // 3\n}\n```\nВ отличие от C++, вернуть адрес локальной переменной в Go безопасно: компилятор сам перенесёт её в кучу. Его решения можно посмотреть:\n```text\n$ go build -gcflags='-m -l' .\n./main.go:13:2: moved to heap: p\n```\nФлаг `-m` печатает решения, `-l` отключает подстановку функций, чтобы вывод был короче.\n\nОбычно в кучу попадают:\n- значения, на которые вернули указатель;\n- значения, сохранённые в интерфейс, например аргументы `fmt.Println`;\n- срезы, размер которых неизвестен при сборке или очень велик;\n- переменные замыкания, которое живёт дольше функции.\n\n> Маленькую структуру из нескольких полей часто выгоднее передать копией, чем по указателю. Указатель нужен, когда метод меняет объект или структура большая.\n\n## Сборщик мусора\n**Сборщик мусора** (GC) находит в куче объекты, до которых программа больше не может добраться, и освобождает их память. Работа идёт в два этапа:\n- **пометка**: GC начинает с корней (глобальные переменные и стеки горутин), идёт по указателям и помечает всё достижимое;\n- **очистка**: непомеченная память снова считается свободной.\n\nПочти вся работа идёт одновременно с программой, паузы обычно короче миллисекунды. Но процессорное время тратится. Отсюда два следствия: чем меньше объектов создаём, тем реже работает GC; чем меньше в данных указателей, тем быстрее пометка.\n\n### GOGC и GOMEMLIMIT\nПеременная окружения `GOGC` задаёт, насколько куча вырастет до следующей сборки. По умолчанию 100: после сборки осталось 50 МБ живых данных — следующая начнётся примерно при 100 МБ. `GOGC=200` — сборки реже, памяти больше. `GOGC=50` — наоборот.\n\n`GOMEMLIMIT` — мягкий предел всей памяти Go. Приближаясь к нему, GC работает чаще. В контейнере с лимитом 512 МБ часто ставят `GOMEMLIMIT=450MiB`, чтобы оставить запас. Предел мягкий: если живых данных больше, программа всё равно его превысит.\n\n### GOMAXPROCS\n`GOMAXPROCS` — сколько горутин одновременно выполняют код Go. По умолчанию это число доступных ядер. Начиная с Go 1.25 на Linux учитывается и лимит процессора контейнера, раньше его приходилось задавать вручную.\n```text\nGOMAXPROCS=2 GOMEMLIMIT=450MiB GOGC=100 ./shop\n```\n\n## Предварительное выделение\nЕсли размер известен заранее, сообщите его сразу. Посмотрим, как растёт ёмкость среза без подсказки:\n```go\nvar s []int\nlast := -1\nfor i := range 2000 {\n\ts = append(s, i)\n\tif cap(s) != last {\n\t\tlast = cap(s)\n\t\tfmt.Print(last, \" \")\n\t}\n}\nfmt.Println()\n// 4 8 16 32 64 128 256 512 848 1280 1792 2560\n```\nПри каждом изменении ёмкости Go выделяет новый массив и копирует в него старые элементы. До 256 элементов ёмкость удваивается, затем растёт медленнее. Точные числа зависят от версии Go, опираться на них в коде нельзя.\n\nВариант `s := make([]int, 0, 2000)` выделяет память один раз. То же для словаря: `make(map[string]int, 1000)`, и для строк: `sb.Grow(n)`.\n\nСравнение на настоящем бенчмарке, 10 000 элементов:\n```text\nBenchmarkGrow-4          9879    113670 ns/op   357628 B/op   19 allocs/op\nBenchmarkPrealloc-4     34628     34873 ns/op    81920 B/op    1 allocs/op\n```\n`ns/op` — время одной операции, `B/op` — сколько байтов выделено, `allocs/op` — сколько раз. Предварительное выделение втрое быстрее.\n\n### Строки\nСтрока неизменяема, поэтому `s += x` каждый раз создаёт новую. Для 1000 слов это 999 выделений. Посчитаем их через счётчик из пакета `runtime`:\n```go\npackage main\n\nimport (\n\t\"fmt\"\n\t\"runtime\"\n\t\"strings\"\n)\n\nvar sink string // чтобы компилятор не выбросил работу\n\nfunc allocs(f func()) uint64 {\n\tvar a, b runtime.MemStats\n\truntime.ReadMemStats(&a)\n\tf()\n\truntime.ReadMemStats(&b)\n\treturn b.Mallocs - a.Mallocs\n}\n\nfunc main() {\n\twords := make([]string, 1000)\n\tfor i := range words {\n\t\twords[i] = \"ab\"\n\t}\n\tfmt.Println(allocs(func() {\n\t\ts := \"\"\n\t\tfor _, w := range words {\n\t\t\ts += w\n\t\t}\n\t\tsink = s\n\t})) // 999\n\tfmt.Println(allocs(func() {\n\t\tvar sb strings.Builder\n\t\tsb.Grow(2000)\n\t\tfor _, w := range words {\n\t\t\tsb.WriteString(w)\n\t\t}\n\t\tsink = sb.String()\n\t})) // 1\n}\n```\n\n## Профилировщик pprof\nБенчмарк говорит, **сколько** времени ушло. Профиль говорит, **где**. Профилировщик 100 раз в секунду записывает, какая функция сейчас работает. Самый простой путь — из бенчмарка:\n```text\ngo test -bench=. -benchmem -cpuprofile=cpu.out -memprofile=mem.out\ngo tool pprof -top cpu.out          # таблица в терминале\ngo tool pprof -http=:8080 cpu.out   # графики в браузере\n```\nВ таблице два главных столбца:\n```text\nType: alloc_space\n      flat  flat%   sum%        cum   cum%\n    3.41GB 59.13% 59.13%     3.41GB 59.13%  demo.joinPlus (inline)\n    2.35GB 40.80% 99.93%     2.35GB 40.80%  strings.(*Builder).WriteString (inline)\n```\n- **flat** — расход самой функции;\n- **cum** — расход функции вместе со всеми, кого она вызвала.\n\nУ `main` почти всегда огромный cum и нулевой flat: сама она ничего не делает. Ищите функции с большим flat, а по cum понимайте, кто их вызвал.\n\nУ работающего сервиса профиль снимают по сети. Достаточно импорта `_ \"net/http/pprof\"`, он добавит адреса `/debug/pprof/` в стандартный маршрутизатор. Держите их на отдельном внутреннем порту: посторонним они не должны быть доступны.\n```text\ngo tool pprof \"http://localhost:6060/debug/pprof/profile?seconds=30\"\ngo tool pprof http://localhost:6060/debug/pprof/heap\n```\nСтраница `goroutine` там же помогает найти утечку горутин: число одинаковых стеков растёт без остановки.\n\n## Выравнивание структур\nПроцессору удобно читать число `int64` с адреса, кратного 8, а `int32` — кратного 4. Поэтому компилятор вставляет между полями пустые байты. Размер значения показывает `unsafe.Sizeof`; подробно об этом пакете расскажет урок о рефлексии, а эта функция безопасна.\n```go\npackage main\n\nimport (\n\t\"fmt\"\n\t\"unsafe\"\n)\n\ntype Slow struct {\n\tActive bool  // 1 байт и 7 пустых\n\tID     int64 // 8\n\tAdmin  bool  // 1 байт и 3 пустых\n\tAge    int32 // 4\n}\n\ntype Fast struct {\n\tID     int64 // 8\n\tAge    int32 // 4\n\tActive bool  // 1\n\tAdmin  bool  // 1 байт и 2 пустых в конце\n}\n\nfunc main() {\n\tfmt.Println(unsafe.Sizeof(Slow{})) // 24\n\tfmt.Println(unsafe.Sizeof(Fast{})) // 16\n}\n```\nРазмер всей структуры округляется вверх до самого строгого выравнивания её полей. Простой приём: ставьте большие поля первыми. Делайте это, когда таких структур миллионы. Для остальных важнее удобный порядок.\n\n## Как устроены срез и map\n**Срез** — маленькая структура из трёх полей: адрес массива, длина и ёмкость. На 64-битной системе это 24 байта. Строка — адрес и длина, 16 байтов. Поэтому передавать их в функцию дёшево: копируется только заголовок.\n\nОтсюда ловушка: маленький кусок держит в памяти весь большой массив.\n```go\nbig := make([]byte, 1_000_000)\npart := big[:10]                // держит весь миллион\nfmt.Println(len(part), cap(part)) // 10 1000000\nsmall := slices.Clone(big[:10]) // своя маленькая память\nfmt.Println(len(small), cap(small) < 100) // 10 true\n```\n\n**Map** — хеш-таблица. Из ключа вычисляется число — хеш. Одна часть хеша указывает, в какой группе из восьми ячеек искать, другая (7 бит) хранится рядом с ячейкой и позволяет сразу отбросить неподходящие. Когда место кончается, таблица растёт, элементы переезжают. Поэтому нельзя взять адрес элемента `&m[key]`. Поиск занимает примерно одинаковое время при любом размере, но map тяжелее среза: для десятка элементов простой перебор среза часто быстрее.\n\n> После delete словарь не отдаёт память: таблица остаётся прежнего размера. Если словарь сильно опустел, создайте новый и скопируйте остаток.\n\n## Итоги\n- Сначала измерьте бенчмарком и pprof, потом меняйте код.\n- Стек дешёвый, куча дороже; где жить переменной, решает компилятор.\n- GC тратит процессор: меньше выделений — меньше работы.\n- Размер известен — используйте `make` с ёмкостью и `Grow`.\n- flat — расход самой функции, cum — вместе с вызванными.\n- Большие поля первыми уменьшают структуру.\n- Маленький подсрез держит большой массив, копия — нет.",
  "tasks": [
   {
    "q": "Создайте срез квадратов чисел от 1 до n так, чтобы память выделилась один раз и без запаса.\n\n\nВходные данные:\nОдно целое число n (от 1 до 1000).\n\nВыходные данные:\nДве строки: сумма элементов среза и его ёмкость (функция cap). Ёмкость должна быть равна n.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tvar squares []int // исправьте эту строку\n\tfor i := 1; i <= n; i++ {\n\t\tsquares = append(squares, i*i)\n\t}\n\t// выведите сумму и cap(squares)\n}",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tsquares := make([]int, 0, n)\n\tsum := 0\n\tfor i := 1; i <= n; i++ {\n\t\tsquares = append(squares, i*i)\n\t\tsum += i * i\n\t}\n\tfmt.Println(sum)\n\tfmt.Println(cap(squares))\n}",
    "method": "make([]int, 0, n) создаёт пустой срез с местом на n элементов. Длина 0 важна: с make([]int, n) функция append дописала бы квадраты после n нулей.",
    "tests": [
     {
      "input": "5",
      "expected": "55\n5"
     },
     {
      "input": "1",
      "expected": "1\n1"
     },
     {
      "input": "100",
      "expected": "338350\n100"
     }
    ]
   },
   {
    "q": "Рассчитайте, при каком размере кучи начнётся следующая сборка мусора. Упрощённая формула: живые данные умножить на (100 + GOGC) и разделить на 100. Но порог не может быть больше, чем GOMEMLIMIT. Если предел равен 0, он не задан.\n\n\nВходные данные:\nТри целых числа через пробел: живые данные в МБ (от 1 до 100000), GOGC (от 10 до 1000), предел в МБ (от 0 до 100000). Произведение в формуле делится на 100 без остатка.\n\nВыходные данные:\nОдна строка: «next GC at N MB». Если порог определил предел (формула дала больше), добавьте в конец « (limit)».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tvar live, gogc, limit int\n\tfmt.Scan(&live, &gogc, &limit)\n\tnext := live * (100 + gogc) / 100\n\tif limit > 0 && next > limit {\n\t\tfmt.Printf(\"next GC at %d MB (limit)\\n\", limit)\n\t\treturn\n\t}\n\tfmt.Printf(\"next GC at %d MB\\n\", next)\n}",
    "method": "При GOGC=100 куча вырастает вдвое. Предел памяти сдвигает сборку раньше. Если живых данных почти столько же, сколько разрешает предел, сборки пойдут одна за другой, и программа замедлится.",
    "tests": [
     {
      "input": "50 100 0",
      "expected": "next GC at 100 MB"
     },
     {
      "input": "300 100 450",
      "expected": "next GC at 450 MB (limit)"
     },
     {
      "input": "200 50 300",
      "expected": "next GC at 300 MB"
     }
    ]
   },
   {
    "q": "Напишите команды для поиска узкого места в пакете из текущей папки.\n\nЧто нужно написать:\n- первая команда запускает все бенчмарки текущего пакета, показывает выделения памяти и сохраняет профиль процессора в файл cpu.out;\n- вторая команда открывает этот профиль в pprof в виде таблицы в терминале (флаг top).",
    "lang": "bash",
    "starter": "",
    "solution": "go test -bench=. -benchmem -cpuprofile=cpu.out\ngo tool pprof -top cpu.out",
    "method": "Флагу -bench нужен шаблон имён, точка подходит к любому имени. Флаг -benchmem добавляет столбцы B/op и allocs/op. Готовый профиль читает отдельная программа go tool pprof.",
    "tests": [
     {
      "check": "lines.some(l => /^go\\s+test\\b/.test(l) && /\\s--?bench[=\\s]+[\"']?\\.[*]?[\"']?(\\s|$)/.test(l) && /\\s--?benchmem(=true)?(\\s|$)/.test(l))",
      "label": "Запуск бенчмарков с памятью"
     },
     {
      "check": "lines.some(l => /^go\\s+test\\b/.test(l) && /\\s--?cpuprofile[=\\s]+[\"']?(\\.\\/)?cpu\\.out[\"']?(\\s|$)/.test(l))",
      "label": "Профиль процессора в cpu.out"
     },
     {
      "check": "lines.some(l => /^go\\s+tool\\s+pprof\\s+(.*\\s)?--?top\\s+(\\S+\\s+)*[\"']?(\\.\\/)?cpu\\.out[\"']?$/.test(l))",
      "label": "Просмотр таблицы в pprof"
     }
    ]
   },
   {
    "q": "Срез растёт удвоением: ёмкость сначала 0, затем 1, 2, 4, 8 и так далее. Когда место кончилось, выделяется новый массив, и все старые элементы копируются. Посчитайте цену добавления n элементов по одному. Саму функцию append использовать не нужно, правило роста упрощённое.\n\n\nВходные данные:\nОдно целое число n (от 0 до 1000000000).\n\nВыходные данные:\nТри числа через пробел: сколько раз выделялась память, сколько элементов скопировано всего и итоговая ёмкость.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tallocs, copied, capacity := 0, 0, 0\n\tfor capacity < n {\n\t\tallocs++\n\t\tcopied += capacity\n\t\tif capacity == 0 {\n\t\t\tcapacity = 1\n\t\t} else {\n\t\t\tcapacity *= 2\n\t\t}\n\t}\n\tfmt.Println(allocs, copied, capacity)\n}",
    "method": "Моделируем только моменты роста: в этот момент занята вся старая ёмкость, её и копируем. Поэтому даже миллиард элементов обрабатывается за тридцать шагов. Всего копируется меньше 2n элементов, то есть добавление в среднем остаётся дешёвым, но make с ёмкостью не копирует ничего.",
    "tests": [
     {
      "input": "5",
      "expected": "4 7 8"
     },
     {
      "input": "0",
      "expected": "0 0 0"
     },
     {
      "input": "1000",
      "expected": "11 1023 1024"
     }
    ]
   },
   {
    "q": "Сравните результаты бенчмарков. Найдите самый быстрый вариант и покажите, во сколько раз каждый вариант медленнее него.\n\n\nВходные данные:\nСтроки до конца ввода (от 1 до 20). Каждая строка как в выводе go test: имя, число запусков, время, слово ns/op, байты, слово B/op, выделения, слово allocs/op — через пробелы. Время — целое число от 1.\n\nВыходные данные:\nДля каждой строки по порядку: имя без слова Benchmark в начале, двоеточие, отношение времени к лучшему с одним знаком и буквой x, затем число выделений. Вид строки: «Grow: 3.3x, 19 allocs».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strconv\"\n\t\"strings\"\n)\n\ntype Result struct {\n\tname   string\n\tns     int\n\tallocs int\n}\n\nfunc main() {\n\tvar results []Result\n\tbest := 0\n\tsc := bufio.NewScanner(os.Stdin)\n\tfor sc.Scan() {\n\t\tf := strings.Fields(sc.Text())\n\t\tif len(f) < 8 {\n\t\t\tcontinue\n\t\t}\n\t\tns, _ := strconv.Atoi(f[2])\n\t\tallocs, _ := strconv.Atoi(f[6])\n\t\tresults = append(results, Result{strings.TrimPrefix(f[0], \"Benchmark\"), ns, allocs})\n\t\tif best == 0 || ns < best {\n\t\t\tbest = ns\n\t\t}\n\t}\n\tfor _, r := range results {\n\t\tfmt.Printf(\"%s: %.1fx, %d allocs\\n\", r.name, float64(r.ns)/float64(best), r.allocs)\n\t}\n}",
    "method": "strings.Fields делит строку по любому числу пробелов, поэтому ровные столбцы не мешают. Сначала читаем всё и находим лучшее время, затем печатаем: в первой строке лучший результат ещё неизвестен.",
    "tests": [
     {
      "input": "BenchmarkGrow   9879  113670 ns/op  357628 B/op  19 allocs/op\nBenchmarkPrealloc  34628  34873 ns/op  81920 B/op  1 allocs/op",
      "expected": "Grow: 3.3x, 19 allocs\nPrealloc: 1.0x, 1 allocs"
     },
     {
      "input": "BenchmarkMap 100 500 ns/op 64 B/op 2 allocs/op",
      "expected": "Map: 1.0x, 2 allocs"
     },
     {
      "input": "BenchmarkA 10 200 ns/op 0 B/op 0 allocs/op\nBenchmarkB 10 100 ns/op 8 B/op 1 allocs/op\nBenchmarkC 10 1250 ns/op 512 B/op 7 allocs/op",
      "expected": "A: 2.0x, 0 allocs\nB: 1.0x, 1 allocs\nC: 12.5x, 7 allocs"
     }
    ]
   },
   {
    "q": "Посчитайте размер структуры с учётом выравнивания. Каждое поле размером s начинается с адреса, кратного s. Размер всей структуры кратен самому большому полю. Найдите размер для исходного порядка полей и для лучшего порядка, где большие поля идут первыми.\n\n\nВходные данные:\nПервая строка — число полей n (от 1 до 30). Вторая строка — n размеров через пробел, каждый 1, 2, 4 или 8.\n\nВыходные данные:\nОдна строка вида «24 -> 16»: размер в исходном порядке и размер в лучшем порядке.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"slices\"\n)\n\nfunc size(fields []int) int {\n\toffset, largest := 0, 1\n\tfor _, s := range fields {\n\t\toffset = roundUp(offset, s) + s\n\t\tlargest = max(largest, s)\n\t}\n\treturn roundUp(offset, largest)\n}\n\n// roundUp возвращает ближайшее число не меньше x, кратное s.\nfunc roundUp(x, s int) int {\n\treturn (x + s - 1) / s * s\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tfields := make([]int, n)\n\tfor i := range fields {\n\t\tfmt.Scan(&fields[i])\n\t}\n\tbefore := size(fields)\n\tslices.Sort(fields)\n\tslices.Reverse(fields)\n\tfmt.Println(before, \"->\", size(fields))\n}",
    "method": "Перед каждым полем округляем адрес вверх до кратного размеру поля, разница — это пустые байты. В конце округляем всю структуру, чтобы в массиве таких структур следующая тоже начиналась правильно. При порядке от больших к малым пустых байтов между полями не бывает.",
    "tests": [
     {
      "input": "4\n1 8 1 4",
      "expected": "24 -> 16"
     },
     {
      "input": "3\n1 1 1",
      "expected": "3 -> 3"
     },
     {
      "input": "5\n1 2 1 8 4",
      "expected": "24 -> 16"
     }
    ]
   },
   {
    "q": "Постройте таблицу профиля. Профилировщик сохранил стеки вызовов: функции перечислены от внешней к внутренней, в конце число замеров. Для каждой функции посчитайте flat (замеры, где функция последняя в стеке) и cum (замеры, где она есть в стеке).\n\n\nВходные данные:\nПервая строка — число стеков n (от 1 до 50). Далее n строк вида main;load;parse 30. Имена из латинских букв, число от 1 до 1000. Функция может встретиться в одном стеке несколько раз (рекурсия), тогда в cum стек считается один раз.\n\nВыходные данные:\nПо строке на функцию: «имя flat=F cum=C». Порядок: по убыванию flat, затем по убыванию cum, затем по имени.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"cmp\"\n\t\"fmt\"\n\t\"slices\"\n\t\"strings\"\n)\n\ntype Row struct {\n\tname      string\n\tflat, cum int\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\trows := map[string]*Row{}\n\tfor range n {\n\t\tvar stack string\n\t\tvar count int\n\t\tfmt.Scan(&stack, &count)\n\t\tnames := strings.Split(stack, \";\")\n\t\tseen := map[string]bool{}\n\t\tfor i, name := range names {\n\t\t\tr, ok := rows[name]\n\t\t\tif !ok {\n\t\t\t\tr = &Row{name: name}\n\t\t\t\trows[name] = r\n\t\t\t}\n\t\t\tif !seen[name] {\n\t\t\t\tr.cum += count\n\t\t\t\tseen[name] = true\n\t\t\t}\n\t\t\tif i == len(names)-1 {\n\t\t\t\tr.flat += count\n\t\t\t}\n\t\t}\n\t}\n\tlist := make([]*Row, 0, len(rows))\n\tfor _, r := range rows {\n\t\tlist = append(list, r)\n\t}\n\tslices.SortFunc(list, func(a, b *Row) int {\n\t\treturn cmp.Or(cmp.Compare(b.flat, a.flat), cmp.Compare(b.cum, a.cum), cmp.Compare(a.name, b.name))\n\t})\n\tfor _, r := range list {\n\t\tfmt.Printf(\"%s flat=%d cum=%d\\n\", r.name, r.flat, r.cum)\n\t}\n}",
    "method": "Последняя функция стека в момент замера занимала процессор, ей идёт flat. Всем функциям стека идёт cum, но множество seen не даёт посчитать рекурсивную функцию дважды. cmp.Or возвращает первое ненулевое сравнение, так удобно сортировать по нескольким признакам.",
    "tests": [
     {
      "input": "3\nmain;load;parse 30\nmain;load 5\nmain;render 15",
      "expected": "parse flat=30 cum=30\nrender flat=15 cum=15\nload flat=5 cum=35\nmain flat=0 cum=50"
     },
     {
      "input": "1\nmain;walk;walk;walk 8",
      "expected": "walk flat=8 cum=8\nmain flat=0 cum=8"
     },
     {
      "input": "2\nmain;b 10\nmain;a 10",
      "expected": "a flat=10 cum=10\nb flat=10 cum=10\nmain flat=0 cum=20"
     }
    ]
   },
   {
    "q": "Смоделируйте сборщик мусора. Объекты в куче ссылаются друг на друга. Корни — объекты, на которые указывают переменные программы. Найдите недостижимые объекты и освобождённую память.\n\n\nВходные данные:\nПервая строка — число объектов n (от 1 до 1000) и число ссылок m (от 0 до 5000). Вторая строка — n размеров объектов с номерами от 1 до n (от 1 до 1000 байтов). Далее m строк: два номера «откуда куда». Затем строка: число корней k (от 0 до n) и k номеров корней через пробел.\n\nВыходные данные:\nДве строки: «garbage: » и номера недостижимых объектов по возрастанию через пробел (или слово none), «freed: » и их общий размер.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\nfunc main() {\n\tvar n, m, k int\n\tfmt.Scan(&n, &m)\n\tsize := make([]int, n+1)\n\tfor i := 1; i <= n; i++ {\n\t\tfmt.Scan(&size[i])\n\t}\n\trefs := make([][]int, n+1)\n\tfor range m {\n\t\tvar from, to int\n\t\tfmt.Scan(&from, &to)\n\t\trefs[from] = append(refs[from], to)\n\t}\n\tfmt.Scan(&k)\n\tmarked := make([]bool, n+1)\n\tvar stack []int\n\tfor range k {\n\t\tvar root int\n\t\tfmt.Scan(&root)\n\t\tstack = append(stack, root)\n\t}\n\tfor len(stack) > 0 { // пометка\n\t\tx := stack[len(stack)-1]\n\t\tstack = stack[:len(stack)-1]\n\t\tif marked[x] {\n\t\t\tcontinue\n\t\t}\n\t\tmarked[x] = true\n\t\tstack = append(stack, refs[x]...)\n\t}\n\tvar garbage []string\n\tfreed := 0\n\tfor i := 1; i <= n; i++ { // очистка\n\t\tif !marked[i] {\n\t\t\tgarbage = append(garbage, fmt.Sprint(i))\n\t\t\tfreed += size[i]\n\t\t}\n\t}\n\tif len(garbage) == 0 {\n\t\tgarbage = append(garbage, \"none\")\n\t}\n\tfmt.Println(\"garbage:\", strings.Join(garbage, \" \"))\n\tfmt.Println(\"freed:\", freed)\n}",
    "method": "Идём от корней по ссылкам и помечаем всё, до чего дошли. Проверка marked защищает от бесконечного хода по кольцу. Два объекта, которые ссылаются только друг на друга, всё равно мусор: от корней к ним пути нет.",
    "tests": [
     {
      "input": "4 3\n10 20 30 40\n1 2\n3 4\n4 3\n1 1",
      "expected": "garbage: 3 4\nfreed: 70"
     },
     {
      "input": "3 2\n5 5 5\n1 2\n2 3\n1 1",
      "expected": "garbage: none\nfreed: 0"
     },
     {
      "input": "2 1\n100 200\n1 2\n0",
      "expected": "garbage: 1 2\nfreed: 300"
     }
    ]
   },
   {
    "q": "Сделайте запас буферов, чтобы реже выделять память. Запрос берёт буфер: если в запасе есть свободный — последний возвращённый, если нет — создаётся новый с очередным номером (с 1). После ответа буфер возвращается в запас. В запасе помещается не больше m буферов, лишний выбрасывается.\n\n\nВходные данные:\nПервая строка — целое число m (от 0 до 10). Далее строки до конца ввода (не больше 200): «get имя» или «put имя», где имя — слово, обозначающее запрос. Запрос делает put только после своего get, имена не повторяются.\n\nВыходные данные:\nНа каждый get — строка «имя: buffer N». Последняя строка: «allocated: » и число созданных буферов.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tvar m int\n\tfmt.Scan(&m)\n\tvar free []int\n\tbusy := map[string]int{}\n\tcreated := 0\n\tfor {\n\t\tvar cmd, name string\n\t\tif _, err := fmt.Scan(&cmd, &name); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tif cmd == \"put\" {\n\t\t\tif len(free) < m {\n\t\t\t\tfree = append(free, busy[name])\n\t\t\t}\n\t\t\tdelete(busy, name)\n\t\t\tcontinue\n\t\t}\n\t\tvar id int\n\t\tif len(free) > 0 {\n\t\t\tid = free[len(free)-1]\n\t\t\tfree = free[:len(free)-1]\n\t\t} else {\n\t\t\tcreated++\n\t\t\tid = created\n\t\t}\n\t\tbusy[name] = id\n\t\tfmt.Printf(\"%s: buffer %d\\n\", name, id)\n\t}\n\tfmt.Println(\"allocated:\", created)\n}",
    "method": "Свободные буферы лежат в срезе, который работает как стек. Предел m не даёт запасу бесконечно держать память после наплыва запросов. По этой же идее работает sync.Pool, только его запас очищает сборщик мусора.",
    "tests": [
     {
      "input": "2\nget a\nput a\nget b\nget c",
      "expected": "a: buffer 1\nb: buffer 1\nc: buffer 2\nallocated: 2"
     },
     {
      "input": "0\nget x\nput x\nget y",
      "expected": "x: buffer 1\ny: buffer 2\nallocated: 2"
     },
     {
      "input": "1\nget a\nget b\nput a\nput b\nget c\nget d",
      "expected": "a: buffer 1\nb: buffer 2\nc: buffer 1\nd: buffer 3\nallocated: 3"
     }
    ]
   },
   {
    "q": "Напишите свою маленькую хеш-таблицу без map. В таблице size ячеек. Ключ — целое число, его место — остаток от деления ключа на size. Если ячейка занята другим ключом, проверяется следующая по кругу. Посчитайте, сколько ячеек пришлось осмотреть.\n\n\nВходные данные:\nПервая строка — size (от 1 до 1000) и число команд n (от 1 до 1000). Далее n строк: «set ключ значение» или «get ключ». Ключи от 0 до 1000000, значения целые. Разных ключей не больше, чем size.\n\nВыходные данные:\nНа каждый get — строка «значение (probes k)», где k — число осмотренных ячеек, включая последнюю. Если ключа нет — «not found (probes k)». Поиск заканчивается на пустой ячейке или после осмотра всех ячеек.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Cell struct {\n\tused       bool\n\tkey, value int\n}\n\ntype Table struct {\n\tcells []Cell\n}\n\n// find возвращает номер ячейки и число осмотренных ячеек. Номер -1 — нет ни ключа, ни места.\nfunc (t *Table) find(key int) (int, int) {\n\tsize := len(t.cells)\n\tfor i := range size {\n\t\tpos := (key + i) % size\n\t\tif c := t.cells[pos]; !c.used || c.key == key {\n\t\t\treturn pos, i + 1\n\t\t}\n\t}\n\treturn -1, size\n}\n\nfunc main() {\n\tvar size, n int\n\tfmt.Scan(&size, &n)\n\tt := &Table{cells: make([]Cell, size)}\n\tfor range n {\n\t\tvar cmd string\n\t\tvar key int\n\t\tfmt.Scan(&cmd, &key)\n\t\tpos, probes := t.find(key)\n\t\tif cmd == \"set\" {\n\t\t\tvar value int\n\t\t\tfmt.Scan(&value)\n\t\t\tt.cells[pos] = Cell{true, key, value}\n\t\t\tcontinue\n\t\t}\n\t\tif pos >= 0 && t.cells[pos].used {\n\t\t\tfmt.Printf(\"%d (probes %d)\\n\", t.cells[pos].value, probes)\n\t\t} else {\n\t\t\tfmt.Printf(\"not found (probes %d)\\n\", probes)\n\t\t}\n\t}\n}",
    "method": "Один метод find служит и для записи, и для чтения: он останавливается на нужном ключе или на первой пустой ячейке. Чем полнее таблица, тем длиннее поиск, поэтому настоящий map вовремя растёт. Ключ хранится в ячейке: иначе разные ключи с одним местом не отличить.",
    "tests": [
     {
      "input": "5 6\nset 1 10\nset 6 20\nset 11 30\nget 11\nget 1\nget 7",
      "expected": "30 (probes 3)\n10 (probes 1)\nnot found (probes 3)"
     },
     {
      "input": "2 5\nset 0 1\nset 1 2\nget 4\nset 0 9\nget 0",
      "expected": "not found (probes 2)\n9 (probes 1)"
     },
     {
      "input": "3 3\nset 5 50\nset 2 20\nget 2",
      "expected": "20 (probes 2)"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Функция возвращает адрес своей локальной переменной. Что сделает компилятор Go?",
    "o": [
     "Сообщит об ошибке",
     "Вернёт адрес испорченной памяти",
     "Разместит переменную в куче",
     "Сделает переменную глобальной"
    ],
    "a": 2,
    "e": "Escape analysis видит, что значение нужно после возврата, и переносит его в кучу."
   },
   {
    "q": "После сборки осталось 200 МБ живых данных, GOGC=100. Когда примерно начнётся следующая сборка?",
    "o": [
     "При 400 МБ",
     "При 100 МБ",
     "При 200 МБ",
     "Через 100 секунд"
    ],
    "a": 0,
    "e": "GOGC=100 разрешает куче вырасти на 100% от живых данных."
   },
   {
    "q": "Что значит большой cum и почти нулевой flat у функции?",
    "o": [
     "Функция сама долго считает",
     "Время тратят функции, которые она вызывает",
     "Функция ни разу не вызывалась",
     "Профиль снят неправильно"
    ],
    "a": 1,
    "e": "flat — собственный расход, cum — вместе с вызванными функциями."
   },
   {
    "q": "Чем полезна запись make([]int, 0, 10000)?",
    "o": [
     "Срез уже содержит 10000 элементов",
     "Срез не сможет стать длиннее",
     "Память выделяется один раз",
     "Память берётся без участия кучи"
    ],
    "a": 2,
    "e": "Ёмкость готова заранее, поэтому append не копирует элементы при росте."
   },
   {
    "q": "part := big[:10], где big — миллион байтов. Что остаётся в памяти, пока жив part?",
    "o": [
     "Только 10 байтов",
     "Ничего, part — копия",
     "Весь миллион байтов",
     "Половина массива"
    ],
    "a": 2,
    "e": "Подсрез указывает на тот же массив. Чтобы освободить его, сделайте копию через slices.Clone."
   },
   {
    "q": "Что задаёт GOMEMLIMIT?",
    "o": [
     "Размер стека одной горутины",
     "Жёсткую границу, после которой программа падает",
     "Мягкий предел памяти, у которого GC работает чаще",
     "Наибольший размер одного среза"
    ],
    "a": 2,
    "e": "Предел мягкий: при большом объёме живых данных программа может его превысить."
   },
   {
    "q": "Как обычно уменьшают размер структуры с разными полями?",
    "o": [
     "Дают полям короткие имена",
     "Ставят большие поля первыми",
     "Делают все поля указателями",
     "Ставят маленькие поля первыми"
    ],
    "a": 1,
    "e": "Тогда между полями не нужны пустые байты выравнивания."
   },
   {
    "q": "Сколько занимает заголовок среза на 64-битной системе?",
    "o": [
     "8 байтов",
     "24 байта",
     "16 байтов",
     "Зависит от числа элементов"
    ],
    "a": 1,
    "e": "Это адрес, длина и ёмкость, по 8 байтов каждое."
   },
   {
    "q": "Почему нельзя взять адрес элемента &m[key]?",
    "o": [
     "В map хранятся только константы",
     "Адреса разрешены только в main",
     "Значения map лежат на диске",
     "При росте таблицы элементы переезжают"
    ],
    "a": 3,
    "e": "Такой адрес мог бы указывать на старое место, поэтому Go его запрещает."
   },
   {
    "q": "С чего правильно начинать ускорение программы?",
    "o": [
     "С замены всех значений указателями",
     "С измерения бенчмарком и профилем",
     "С увеличения GOMAXPROCS",
     "С отключения сборщика мусора"
    ],
    "a": 1,
    "e": "Без измерений легко потратить время на место, которое ни на что не влияет."
   }
  ]
 },
 {
  "id": "go-6-2",
  "body": "## От кода до работающего сервиса\nПрограмма готова на вашем компьютере. Дальше её нужно собрать, проверить, упаковать и доставить на сервер — каждый раз одинаково. В этом уроке соберём всю цепочку: `go build`, проверки, образ Docker и автоматику на GitHub.\n\n## go build и флаги\nКоманда `go build` превращает код в один исполняемый файл. Внутри уже есть всё нужное, включая сборщик мусора. Ставить Go на сервер не требуется.\n```text\ngo build ./...                        # собрать все пакеты, проверить, что код компилируется\ngo build -o bin/shop ./cmd/shop       # собрать программу в файл bin/shop\n```\nПолезные флаги:\n- `-o имя` — куда положить результат;\n- `-race` — включить детектор гонок (только для тестов: программа работает заметно медленнее);\n- `-trimpath` — убрать из файла пути вашего компьютера, сборка станет одинаковой у всех;\n- `-tags имя` — включить файлы с условием сборки;\n- `-ldflags \"...\"` — настройки компоновщика.\n\n### Версия внутри программы\nНа сервере важно знать, какая версия запущена. Не записывайте её в код руками, передайте при сборке:\n```go\npackage main\n\nimport \"fmt\"\n\nvar version = \"dev\" // заменим при сборке\n\nfunc main() {\n\tfmt.Println(\"version:\", version) // version: dev\n}\n```\n```text\ngo build -trimpath -ldflags \"-s -w -X main.version=1.4.0\" -o shop .\n./shop\nversion: 1.4.0\n```\n`-X пакет.переменная=значение` меняет строковую переменную. Она должна быть объявлена через `var`, с `const` не сработает. Флаги `-s -w` убирают отладочные таблицы: файл нашего примера уменьшился с 2,3 до 1,5 МБ.\n\nСведения о сборке показывает `go version -m shop`: версия Go, модули, флаги.\n\n### Условия сборки\nСтрока `//go:build` в начале файла говорит, когда его включать:\n```text\n//go:build linux && !debug\n\npackage store\n```\nИмя файла тоже работает как условие: `disk_windows.go` попадёт только в сборку для Windows.\n\n## Кросс-компиляция\nGo умеет собирать программу для другой системы без дополнительных установок. Нужны две переменные: `GOOS` — операционная система, `GOARCH` — процессор.\n```text\nGOOS=linux   GOARCH=amd64 go build -o shop-linux .\nGOOS=linux   GOARCH=arm64 go build -o shop-arm .\nGOOS=windows GOARCH=amd64 go build -o shop.exe .\nGOOS=darwin  GOARCH=arm64 go build -o shop-mac .\n```\n`darwin` — это macOS, `amd64` — обычные процессоры Intel и AMD, `arm64` — Apple Silicon и многие облачные серверы. Полный список печатает `go tool dist list`.\n\nВ самой программе узнать систему можно так:\n```go\npackage main\n\nimport (\n\t\"fmt\"\n\t\"runtime\"\n)\n\nfunc main() {\n\tname := \"shop\"\n\tif runtime.GOOS == \"windows\" {\n\t\tname += \".exe\"\n\t}\n\tfmt.Println(name) // shop\n}\n```\n\n### CGO_ENABLED=0\nНекоторые пакеты могут использовать библиотеки языка C. Тогда файл зависит от системы, где его собрали, и в пустом контейнере не запустится. `CGO_ENABLED=0 go build` выключает C и даёт полностью самостоятельный файл. Для контейнеров это обычный выбор.\n\n## Проверки кода\n### go vet\n`go vet` находит код, который компилируется, но почти наверняка ошибочен:\n```text\n$ go vet ./...\n./main.go:12:2: unreachable code\n./main.go:9:14: fmt.Printf format %d has arg \"текст\" of wrong type string\n```\nЧасть проверок `go test` запускает сам. Три точки в `./...` означают «текущая папка и все вложенные».\n\n### golangci-lint\n**Линтер** ищет подозрительные места и нарушения стиля. `golangci-lint` запускает десятки линтеров сразу. По умолчанию включены пять: `errcheck` (забытые ошибки), `govet`, `ineffassign` (лишние присваивания), `staticcheck` и `unused`. Настройки лежат в `.golangci.yml`:\n```yaml\nversion: \"2\"\nlinters:\n  default: standard\n  enable:\n    - bodyclose\n    - misspell\nformatters:\n  enable:\n    - gofmt\n    - goimports\n```\n`bodyclose` следит, что тело HTTP-ответа закрыто. Запуск и ответ:\n```text\n$ golangci-lint run ./...\nmain.go:10:11: Error return value of `os.Remove` is not checked (errcheck)\n```\nЭто формат **YAML**: пары «ключ: значение», вложенность — отступами из пробелов, элемент списка начинается с дефиса. Табуляция в отступах запрещена.\n\n### govulncheck\nУязвимости находят и в самом Go, и в чужих модулях. `govulncheck` сверяет проект с базой уязвимостей Go. Он смотрит, **вызывает ли ваш код** опасную функцию, поэтому лишних тревог мало.\n```text\ngo install golang.org/x/vuln/cmd/govulncheck@latest\ngovulncheck ./...\n```\nИсправление обычно простое: обновить модуль (`go get пакет@версия`) или сам Go.\n\n## Файлы внутри программы: embed\nШаблоны, SQL-миграции и картинки часто лежат рядом с программой. Потеряли папку — программа не работает. Пакет `embed` кладёт файлы прямо в исполняемый файл при сборке:\n```text\nimport \"embed\"\n\n//go:embed hello.txt\nvar hello string\n\n//go:embed migrations/*.sql\nvar migrations embed.FS\n\ndata, err := migrations.ReadFile(\"migrations/001_init.sql\")\n```\nКомментарий `//go:embed` пишут без пробела после `//`, прямо над переменной уровня пакета. Тип `string` или `[]byte` — для одного файла, `embed.FS` — для папки. Если нужна только строка, импорт пишут как `_ \"embed\"`.\n\nФайлы читаются **во время сборки**. Поменяли шаблон — нужно собрать заново. Путь с `..` запрещён: можно брать только файлы из папки пакета и глубже.\n\n## Dockerfile в несколько этапов\n**Docker** запускает программу в контейнере — отдельной среде со своими файлами. Содержимое контейнера описывает **образ**, а образ собирают по инструкциям из файла `Dockerfile`.\n\nДля сборки нужен весь Go, это сотни мегабайтов. Для работы нужен один файл. Поэтому делают два **этапа**: в первом собираем, во второй копируем только результат.\n```dockerfile\nFROM golang:1.27 AS build\nWORKDIR /src\nCOPY go.mod go.sum ./\nRUN go mod download\nCOPY . .\nRUN CGO_ENABLED=0 go build -trimpath -ldflags \"-s -w\" -o /out/shop ./cmd/shop\n\nFROM gcr.io/distroless/static-debian13:nonroot\nCOPY --from=build /out/shop /shop\nEXPOSE 8080\nENTRYPOINT [\"/shop\"]\n```\nПо строкам:\n- `FROM` начинает этап с готового образа, `AS build` даёт этапу имя;\n- `WORKDIR` — рабочая папка, `COPY` копирует файлы, `RUN` выполняет команду при сборке;\n- `COPY --from=build` берёт файл из первого этапа;\n- `ENTRYPOINT` — что запустить при старте контейнера.\n\n**Почему go.mod копируют отдельно.** Docker запоминает результат каждой инструкции — слой. Если файлы для неё не изменились, берётся готовый слой. Но после первого изменения все следующие инструкции выполняются заново. Код меняется часто, зависимости — редко. При таком порядке модули не скачиваются при каждой правке.\n\n**Какой последний образ выбрать:**\n- `scratch` — совсем пустой, нет даже сертификатов для HTTPS и часовых поясов;\n- `distroless/static` — сертификаты и часовые пояса есть, оболочки нет;\n- `alpine` — маленький Linux с оболочкой, удобно смотреть внутрь.\n\nМетка `nonroot` запускает программу от обычного пользователя. Если в программе найдут дыру, вреда будет меньше.\n\n> Добавьте файл .dockerignore со строками .git, bin и .env. Тогда лишнее и секретное не попадёт в образ через COPY . .\n\nСборка и запуск:\n```text\ndocker build -t shop:1.4.0 .\ndocker run --rm -p 8080:8080 shop:1.4.0\n```\n\n## GitHub Actions\n**CI** — непрерывная интеграция: после каждой отправки кода чужой чистый компьютер сам запускает проверки. На GitHub её описывает файл YAML в папке `.github/workflows`.\n```yaml\nname: ci\non:\n  push:\n    branches: [main]\n  pull_request:\n\npermissions:\n  contents: read\n\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - uses: actions/setup-go@v7\n        with:\n          go-version-file: go.mod\n      - run: go vet ./...\n      - run: go test -race ./...\n      - uses: golangci/golangci-lint-action@v10\n      - uses: golang/govulncheck-action@v1\n\n  image:\n    needs: test\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - run: docker build -t shop:${{ github.sha }} .\n```\n- `on` — когда запускать;\n- `jobs` — задачи, по умолчанию идут одновременно;\n- `steps` — шаги задачи по порядку: `uses` берёт готовое действие, `run` выполняет команду;\n- `needs: test` — начать только после успеха задачи `test`;\n- `go-version-file: go.mod` — версия Go берётся из проекта, не нужно писать её дважды.\n\n`setup-go` сам сохраняет скачанные модули между запусками. Если любой шаг завершился с ошибкой, задача красная, и изменение не стоит принимать.\n\nПорядок проверок выбирают от быстрых к медленным: форматирование и `vet`, затем тесты, затем сборка образа.\n\n## Итоги\n- `go build` даёт один файл, `-ldflags \"-X main.version=...\"` вписывает версию.\n- `GOOS` и `GOARCH` собирают программу для другой системы.\n- `go vet`, `golangci-lint` и `govulncheck` ловят разные виды проблем.\n- `embed` кладёт файлы внутрь программы при сборке.\n- Два этапа Dockerfile дают маленький образ без компилятора.\n- Сначала копируйте `go.mod` и `go.sum`, потом код: так работает кеш.\n- CI запускает проверки на каждое изменение.",
  "tasks": [
   {
    "q": "Напишите команду сборки рабочей версии программы из текущей папки.\n\nЧто нужно написать:\n- одну команду go build;\n- результат лежит в файле bin/shop;\n- пути вашего компьютера убраны из файла (trimpath);\n- в переменную version пакета main записано значение 2.1.0.",
    "lang": "bash",
    "starter": "",
    "solution": "go build -trimpath -ldflags \"-X main.version=2.1.0\" -o bin/shop .",
    "method": "Флаг -X передаётся компоновщику, поэтому он стоит внутри -ldflags, и вся настройка берётся в кавычки. Без кавычек оболочка разделила бы её на два аргумента. Точка в конце — текущая папка.",
    "tests": [
     {
      "check": "cmds.some(c => c.name === \"go\" && c.pos[0] === \"build\" && /(^|\\s)--?o[= ](\\.\\/)?bin\\/shop(\\s|$)/.test(c.pos.join(\" \")) && !c.pos.slice(1).some(p => /^\\.\\/./.test(p) && p !== \"./bin/shop\"))",
      "label": "Сборка в файл bin/shop"
     },
     {
      "check": "cmds.some(c => c.name === \"go\" && c.pos[0] === \"build\" && c.pos.some(p => /^--?trimpath(=true)?$/.test(p)))",
      "label": "Флаг trimpath"
     },
     {
      "check": "cmds.some(c => c.name === \"go\" && c.pos.some((p, i) => /(^|[\\s=])-X[= ][\"']?main\\.version=2\\.1\\.0[\"']?(\\s|$)/.test(p) && (/^--?ldflags=/.test(p) || /^--?ldflags$/.test(c.pos[i - 1] || \"\"))))",
      "label": "Версия через ldflags"
     }
    ]
   },
   {
    "q": "Соберите одну и ту же программу из текущей папки для двух систем.\n\nЧто нужно написать:\n- первая команда: Windows на процессоре amd64, файл shop.exe;\n- вторая команда: Linux на процессоре arm64, файл shop-arm, библиотеки C выключены переменной CGO_ENABLED.\nПеременные задавайте прямо перед командой.",
    "lang": "bash",
    "starter": "",
    "solution": "GOOS=windows GOARCH=amd64 go build -o shop.exe .\nCGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -o shop-arm .",
    "method": "Переменные перед командой действуют только на неё. Порядок переменных неважен. CGO_ENABLED=0 гарантирует файл без зависимости от системных библиотек.",
    "tests": [
     {
      "check": "cmds.some(c => c.name === \"go\" && c.pos[0] === \"build\" && c.assign.GOOS === \"windows\" && c.assign.GOARCH === \"amd64\" && /(^|\\s)--?o[= ](\\.\\/)?shop\\.exe(\\s|$)/.test(c.pos.join(\" \")))",
      "label": "Сборка для Windows amd64"
     },
     {
      "check": "cmds.some(c => c.name === \"go\" && c.pos[0] === \"build\" && c.assign.GOOS === \"linux\" && c.assign.GOARCH === \"arm64\" && /(^|\\s)--?o[= ](\\.\\/)?shop-arm(\\s|$)/.test(c.pos.join(\" \")))",
      "label": "Сборка для Linux arm64"
     },
     {
      "check": "cmds.some(c => c.name === \"go\" && c.assign.GOOS === \"linux\" && c.assign.CGO_ENABLED === \"0\")",
      "label": "Для Linux выключен cgo"
     }
    ]
   },
   {
    "q": "Программа выпуска готовит имена файлов для скачивания. По списку платформ составьте имена.\n\n\nВходные данные:\nПервая строка — имя программы и версия через пробел, версия может начинаться с буквы v. Вторая строка — от 1 до 10 платформ вида linux/amd64 через пробел.\n\nВыходные данные:\nНа каждую платформу строка вида shop_1.4.0_linux_amd64.tar.gz. Буквы v перед версией в имени нет. Систему darwin называют macos. Для windows расширение не .tar.gz, а .zip.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\nfunc main() {\n\tvar app, version string\n\tfmt.Scan(&app, &version)\n\tversion = strings.TrimPrefix(version, \"v\")\n\tfor {\n\t\tvar platform string\n\t\tif _, err := fmt.Scan(&platform); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tsystem, arch, _ := strings.Cut(platform, \"/\")\n\t\text := \".tar.gz\"\n\t\tswitch system {\n\t\tcase \"windows\":\n\t\t\text = \".zip\"\n\t\tcase \"darwin\":\n\t\t\tsystem = \"macos\"\n\t\t}\n\t\tfmt.Printf(\"%s_%s_%s_%s%s\\n\", app, version, system, arch, ext)\n\t}\n}",
    "method": "strings.Cut делит платформу на систему и процессор. Обычный вариант задаём заранее, а switch меняет только исключения. Такие имена создают и готовые программы выпуска, например GoReleaser.",
    "tests": [
     {
      "input": "shop v1.4.0\nlinux/amd64 windows/amd64",
      "expected": "shop_1.4.0_linux_amd64.tar.gz\nshop_1.4.0_windows_amd64.zip"
     },
     {
      "input": "tool 0.9.1\ndarwin/arm64",
      "expected": "tool_0.9.1_macos_arm64.tar.gz"
     },
     {
      "input": "api v2.0.0\nlinux/arm64 darwin/amd64 windows/arm64",
      "expected": "api_2.0.0_linux_arm64.tar.gz\napi_2.0.0_macos_amd64.tar.gz\napi_2.0.0_windows_arm64.zip"
     }
    ]
   },
   {
    "q": "Настройте golangci-lint для проекта.\n\nЧто нужно написать:\nФайл .golangci.yml, в котором:\n- версия формата — строка \"2\";\n- линтеры: набор по умолчанию standard, дополнительно включены bodyclose и misspell;\n- в разделе formatters включён gofmt.",
    "lang": "yaml",
    "starter": "version: \"2\"\nlinters:\n  # набор по умолчанию и дополнительные линтеры",
    "solution": "version: \"2\"\nlinters:\n  default: standard\n  enable:\n    - bodyclose\n    - misspell\nformatters:\n  enable:\n    - gofmt",
    "method": "Кавычки у версии важны: формат ждёт строку. Линтеры ищут ошибки, а форматеры следят за оформлением, поэтому во второй версии формата у них отдельный раздел.",
    "tests": [
     {
      "check": "y.version === \"2\"",
      "label": "Версия формата — строка \"2\""
     },
     {
      "check": "y.linters && y.linters.default === \"standard\" && [\"bodyclose\", \"misspell\"].every(x => (y.linters.enable || []).includes(x))",
      "label": "Стандартный набор и два линтера"
     },
     {
      "check": "y.formatters && (y.formatters.enable || []).includes(\"gofmt\")",
      "label": "Форматер gofmt включён в своём разделе"
     }
    ]
   },
   {
    "q": "Напишите Dockerfile в два этапа для программы из папки ./cmd/api.\n\nЧто нужно написать:\n- первый этап с именем build на образе golang:1.27, рабочая папка /src;\n- сначала копируются go.mod и go.sum и скачиваются модули, затем копируется остальной код;\n- программа собирается в файл /out/api с переменной CGO_ENABLED=0;\n- второй этап на образе gcr.io/distroless/static-debian13:nonroot, в него копируется только файл программы как /api;\n- при старте запускается /api (запись в квадратных скобках).",
    "lang": "dockerfile",
    "starter": "FROM golang:1.27 AS build\nWORKDIR /src",
    "solution": "FROM golang:1.27 AS build\nWORKDIR /src\nCOPY go.mod go.sum ./\nRUN go mod download\nCOPY . .\nRUN CGO_ENABLED=0 go build -o /out/api ./cmd/api\n\nFROM gcr.io/distroless/static-debian13:nonroot\nCOPY --from=build /out/api /api\nENTRYPOINT [\"/api\"]",
    "method": "Модули скачиваются до копирования кода: пока go.mod и go.sum не менялись, Docker берёт готовый слой. Во втором этапе нет ни Go, ни исходного кода, ни оболочки. Поэтому ENTRYPOINT записан в квадратных скобках: форма без скобок требует оболочку.",
    "tests": [
     {
      "check": "D.from[0].image === \"golang:1.27\" && D.from[0].as === \"build\" && (b => [\"go.mod\", \"go.sum\"].every(f => b.copy([f]) >= 0 && b.copy([f]) < b.at(\"RUN\", /go mod download/)) && b.at(\"RUN\", /go mod download/) < b.copy(\".\", \"/src\"))(D.stage(\"build\"))",
      "label": "Модули скачиваются до копирования кода"
     },
     {
      "check": "(b => b.workdir === \"/src\" && b.copy(\".\", \"/src\") < b.at(\"RUN\", /go build\\b.*-o[= ]\\/out\\/api\\b.*\\.\\/cmd\\/api/) && (b.has(\"RUN\", /CGO_ENABLED=0.*go build/) || b.env.CGO_ENABLED === \"0\"))(D.stage(\"build\"))",
      "label": "Сборка без cgo в /out/api"
     },
     {
      "check": "D.from.length === 2 && D.from[1].image === \"gcr.io/distroless/static-debian13:nonroot\" && [\"/api\", \"/\"].some(d => D.last.copy(\"/out/api\", d, \"build\") >= 0) && D.last.count(\"COPY\") === 1 && ((e, c) => (e && e.length === 1 && e[0] === \"/api\") || (!e && c && c[0] === \"/api\"))(D.last.exec(\"ENTRYPOINT\"), D.last.exec(\"CMD\"))",
      "label": "Второй этап содержит только программу"
     }
    ]
   },
   {
    "q": "Смоделируйте кеш сборки Docker. Инструкции выполняются сверху вниз. Инструкция берётся из кеша, пока ни один из её файлов не изменился и все предыдущие тоже взяты из кеша. После первой выполненной заново инструкции все следующие тоже выполняются заново.\n\n\nВходные данные:\nПервая строка — через пробел имена изменённых файлов (или слово none). Вторая строка — число инструкций n (от 1 до 20). Далее n строк: название инструкции (слово), время в секундах (от 0 до 1000) и имена файлов, от которых она зависит, через пробел (могут отсутствовать). Слово ALL вместо имени означает любой файл.\n\nВыходные данные:\nНа каждую инструкцию строка «имя: cached» или «имя: run», затем строка «time: » и сумма секунд выполненных заново инструкций.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strconv\"\n\t\"strings\"\n)\n\nfunc main() {\n\tsc := bufio.NewScanner(os.Stdin)\n\tsc.Scan()\n\tchanged := map[string]bool{}\n\tfor _, f := range strings.Fields(sc.Text()) {\n\t\tif f != \"none\" {\n\t\t\tchanged[f] = true\n\t\t}\n\t}\n\tsc.Scan()\n\tn, _ := strconv.Atoi(strings.TrimSpace(sc.Text()))\n\trebuild, total := false, 0\n\tfor range n {\n\t\tsc.Scan()\n\t\tf := strings.Fields(sc.Text())\n\t\tfor _, file := range f[2:] {\n\t\t\tif changed[file] || file == \"ALL\" && len(changed) > 0 {\n\t\t\t\trebuild = true\n\t\t\t}\n\t\t}\n\t\tif rebuild {\n\t\t\tseconds, _ := strconv.Atoi(f[1])\n\t\t\ttotal += seconds\n\t\t\tfmt.Println(f[0] + \": run\")\n\t\t} else {\n\t\t\tfmt.Println(f[0] + \": cached\")\n\t\t}\n\t}\n\tfmt.Println(\"time:\", total)\n}",
    "method": "Флаг rebuild включается один раз и больше не выключается — это и есть правило слоёв. Сравните первые два примера: изменился только main.go, но при плохом порядке модули скачиваются заново.",
    "tests": [
     {
      "input": "main.go\n4\ncopy-mod 0 go.mod go.sum\ndownload 40\ncopy-code 1 ALL\nbuild 15",
      "expected": "copy-mod: cached\ndownload: cached\ncopy-code: run\nbuild: run\ntime: 16"
     },
     {
      "input": "main.go\n3\ncopy-code 1 ALL\ndownload 40\nbuild 15",
      "expected": "copy-code: run\ndownload: run\nbuild: run\ntime: 56"
     },
     {
      "input": "none\n2\ncopy-code 1 ALL\nbuild 15",
      "expected": "copy-code: cached\nbuild: cached\ntime: 0"
     }
    ]
   },
   {
    "q": "Опишите проверку проекта на GitHub Actions.\n\nЧто нужно написать:\nФайл YAML, в котором:\n- запуск при событии pull_request;\n- задача test работает на ubuntu-latest;\n- шаги по порядку: действие actions/checkout@v7; действие actions/setup-go@v7 с параметром go-version-file, равным go.mod; команда go vet ./...; команда go test с детектором гонок для всех пакетов.",
    "lang": "yaml",
    "starter": "name: ci\non:\n  # событие\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7",
    "solution": "name: ci\non:\n  pull_request:\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - uses: actions/setup-go@v7\n        with:\n          go-version-file: go.mod\n      - run: go vet ./...\n      - run: go test -race ./...",
    "method": "Сначала нужен код, поэтому checkout идёт первым. Версию Go действие читает из go.mod. Быстрый go vet стоит до тестов: простая ошибка обнаружится раньше. У pull_request после двоеточия ничего нет — это событие с настройками по умолчанию.",
    "tests": [
     {
      "check": "(y.on === \"pull_request\" || (Array.isArray(y.on) ? y.on.includes(\"pull_request\") : typeof y.on === \"object\" && y.on !== null && \"pull_request\" in y.on)) && y.jobs.test[\"runs-on\"] === \"ubuntu-latest\"",
      "label": "Запуск при pull_request на ubuntu-latest"
     },
     {
      "check": "(s => s.findIndex(x => x.uses === \"actions/checkout@v7\") === 0 && s.some(x => x.uses === \"actions/setup-go@v7\" && x.with && /^(\\.\\/)?go\\.mod$/.test(x.with[\"go-version-file\"])))(y.jobs.test.steps)",
      "label": "Код и Go подготовлены"
     },
     {
      "check": "(s => { const t = s.map(x => String(x.run || \"\")).join(\"\\n\"), g = s.findIndex(x => /^actions\\/setup-go@/.test(x.uses || \"\")), v = s.findIndex(x => /go vet \\.\\/\\.\\.\\./.test(x.run || \"\")); return g >= 0 && v > g && /go vet \\.\\/\\.\\.\\.[\\s\\S]*go test (-\\S+ )*(-race (-\\S+ )*\\.\\/\\.\\.\\.|\\.\\/\\.\\.\\. (-\\S+ )*-race)/.test(t); })(y.jobs.test.steps)",
      "label": "Проверки после установки Go по порядку"
     }
    ]
   },
   {
    "q": "Сделайте упрощённый govulncheck. Известны уязвимости: модуль и версия, в которой проблему исправили. Проект в опасности, если его версия модуля меньше исправленной. Версии сравнивают по числам: 1.10.0 больше, чем 1.9.0.\n\n\nВходные данные:\nПервая строка — число модулей проекта n (от 1 до 50). Далее n строк: модуль и версия вида v1.2.3. Затем число уязвимостей m (от 0 до 50) и m строк: номер уязвимости, модуль, исправленная версия.\n\nВыходные данные:\nНа каждую уязвимость, которая касается проекта, строка вида «GO-1: x/net v0.10.0 -> v0.17.0» в порядке ввода уязвимостей. Если таких нет — «No vulnerabilities found.»",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"slices\"\n\t\"strconv\"\n\t\"strings\"\n)\n\nfunc parse(version string) []int {\n\tvar nums []int\n\tfor _, p := range strings.Split(strings.TrimPrefix(version, \"v\"), \".\") {\n\t\tn, _ := strconv.Atoi(p)\n\t\tnums = append(nums, n)\n\t}\n\treturn nums\n}\n\nfunc main() {\n\tvar n, m int\n\tfmt.Scan(&n)\n\tused := map[string]string{}\n\tfor range n {\n\t\tvar module, version string\n\t\tfmt.Scan(&module, &version)\n\t\tused[module] = version\n\t}\n\tfmt.Scan(&m)\n\tfound := false\n\tfor range m {\n\t\tvar id, module, fixed string\n\t\tfmt.Scan(&id, &module, &fixed)\n\t\tversion, ok := used[module]\n\t\tif ok && slices.Compare(parse(version), parse(fixed)) < 0 {\n\t\t\tfmt.Printf(\"%s: %s %s -> %s\\n\", id, module, version, fixed)\n\t\t\tfound = true\n\t\t}\n\t}\n\tif !found {\n\t\tfmt.Println(\"No vulnerabilities found.\")\n\t}\n}",
    "method": "Строки сравнивать нельзя: по алфавиту «1.10» меньше, чем «1.9». Поэтому превращаем версию в срез чисел, а slices.Compare сравнивает срезы слева направо. Настоящий govulncheck ещё проверяет, вызывается ли опасная функция.",
    "tests": [
     {
      "input": "2\nx/net v0.10.0\nx/text v0.14.0\n2\nGO-1 x/net v0.17.0\nGO-2 x/text v0.3.8",
      "expected": "GO-1: x/net v0.10.0 -> v0.17.0"
     },
     {
      "input": "1\nlib v1.10.0\n1\nGO-7 lib v1.9.0",
      "expected": "No vulnerabilities found."
     },
     {
      "input": "1\na v1.2.3\n3\nGO-3 a v1.2.3\nGO-4 a v1.2.4\nGO-5 b v9.0.0",
      "expected": "GO-4: a v1.2.3 -> v1.2.4"
     }
    ]
   },
   {
    "q": "Определите номер следующего выпуска по списку изменений. Версия состоит из трёх чисел: главное, дополнительное и исправление. Изменение с восклицательным знаком перед двоеточием (feat!: или fix!:) ломает совместимость — растёт главное число, остальные обнуляются. Иначе, если есть feat: — растёт дополнительное, а исправление обнуляется. Иначе, если есть fix: — растёт исправление. Иначе выпуск не нужен.\n\n\nВходные данные:\nПервая строка — текущая версия вида v1.2.3. Далее до конца ввода строки с описаниями изменений (от 0 до 50), каждая начинается со слова-вида и двоеточия, например: fix: пустая корзина.\n\nВыходные данные:\nНовая версия вида v1.3.0 или строка «no release».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\nfunc main() {\n\tsc := bufio.NewScanner(os.Stdin)\n\tsc.Scan()\n\tvar major, minor, patch int\n\tfmt.Sscanf(sc.Text(), \"v%d.%d.%d\", &major, &minor, &patch)\n\tbreaking, feature, fix := false, false, false\n\tfor sc.Scan() {\n\t\tkind, _, _ := strings.Cut(sc.Text(), \":\")\n\t\tswitch {\n\t\tcase strings.HasSuffix(kind, \"!\"):\n\t\t\tbreaking = true\n\t\tcase kind == \"feat\":\n\t\t\tfeature = true\n\t\tcase kind == \"fix\":\n\t\t\tfix = true\n\t\t}\n\t}\n\tswitch {\n\tcase breaking:\n\t\tmajor, minor, patch = major+1, 0, 0\n\tcase feature:\n\t\tminor, patch = minor+1, 0\n\tcase fix:\n\t\tpatch++\n\tdefault:\n\t\tfmt.Println(\"no release\")\n\t\treturn\n\t}\n\tfmt.Printf(\"v%d.%d.%d\\n\", major, minor, patch)\n}",
    "method": "Сначала собираем признаки по всем изменениям, затем выбираем самое важное. Менять версию прямо в цикле нельзя: два исправления дали бы два шага. fmt.Sscanf читает значения из строки по шаблону, как Printf, только в обратную сторону.",
    "tests": [
     {
      "input": "v1.2.3\nfix: пустая корзина\nfeat: поиск\nfix: опечатка",
      "expected": "v1.3.0"
     },
     {
      "input": "v0.9.8\ndocs: пример",
      "expected": "no release"
     },
     {
      "input": "v1.4.7\nfix: таймаут\nfeat!: новый формат ответа",
      "expected": "v2.0.0"
     }
    ]
   },
   {
    "q": "Смоделируйте выполнение задач CI. У задачи есть список needs — задачи, которые должны успешно закончиться до неё. Если хотя бы одна из них не удалась или пропущена, задача пропускается. Независимые задачи начинаются одновременно. Посчитайте результат и время окончания.\n\n\nВходные данные:\nПервая строка — число задач n (от 1 до 30). Далее n строк: имя, длительность в секундах (от 1 до 1000), результат ok или fail, затем имена задач из needs через пробел (могут отсутствовать). Задачи из needs всегда описаны раньше.\n\nВыходные данные:\nНа каждую задачу строка «имя: ok at T», «имя: fail at T» или «имя: skipped», где T — секунда окончания. Последняя строка — «total: » и время окончания самой поздней задачи.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strconv\"\n\t\"strings\"\n)\n\ntype Job struct {\n\tok  bool\n\tend int\n}\n\nfunc main() {\n\tsc := bufio.NewScanner(os.Stdin)\n\tsc.Scan()\n\tn, _ := strconv.Atoi(strings.TrimSpace(sc.Text()))\n\tjobs := map[string]Job{}\n\ttotal := 0\n\tfor range n {\n\t\tsc.Scan()\n\t\tf := strings.Fields(sc.Text())\n\t\tname, result := f[0], f[2]\n\t\tseconds, _ := strconv.Atoi(f[1])\n\t\tstart, run := 0, true\n\t\tfor _, need := range f[3:] {\n\t\t\tif !jobs[need].ok {\n\t\t\t\trun = false\n\t\t\t}\n\t\t\tstart = max(start, jobs[need].end)\n\t\t}\n\t\tif !run {\n\t\t\tjobs[name] = Job{}\n\t\t\tfmt.Println(name + \": skipped\")\n\t\t\tcontinue\n\t\t}\n\t\tj := Job{ok: result == \"ok\", end: start + seconds}\n\t\tjobs[name] = j\n\t\ttotal = max(total, j.end)\n\t\tfmt.Printf(\"%s: %s at %d\\n\", name, result, j.end)\n\t}\n\tfmt.Println(\"total:\", total)\n}",
    "method": "Задача начинается, когда закончилась самая поздняя из needs, поэтому берём максимум. У пропущенной задачи ok остаётся false, и пропуск сам распространяется дальше. Общее время равно самому длинному пути, а не сумме: так видно, что именно ускорять.",
    "tests": [
     {
      "input": "4\nlint 30 ok\ntest 60 ok\nimage 40 ok lint test\ndeploy 20 ok image",
      "expected": "lint: ok at 30\ntest: ok at 60\nimage: ok at 100\ndeploy: ok at 120\ntotal: 120"
     },
     {
      "input": "3\ntest 50 fail\nimage 40 ok test\ndeploy 10 ok image",
      "expected": "test: fail at 50\nimage: skipped\ndeploy: skipped\ntotal: 50"
     },
     {
      "input": "3\nvet 5 ok\ndocs 100 ok\ntest 20 ok vet",
      "expected": "vet: ok at 5\ndocs: ok at 100\ntest: ok at 25\ntotal: 100"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Как вписать версию в программу при сборке?",
    "o": [
     "go build -version 1.4.0",
     "go build -ldflags \"-X main.version=1.4.0\"",
     "go build -tags version=1.4.0",
     "go build -o version=1.4.0"
    ],
    "a": 1,
    "e": "Флаг -X компоновщика меняет строковую переменную, объявленную через var."
   },
   {
    "q": "Что делает команда GOOS=linux GOARCH=arm64 go build на ноутбуке с Windows или macOS?",
    "o": [
     "Сообщает, что нужна другая система",
     "Собирает файл для Linux на процессоре ARM",
     "Запускает программу в Linux",
     "Скачивает образ Linux"
    ],
    "a": 1,
    "e": "Кросс-компиляция встроена в Go, ставить ничего не нужно."
   },
   {
    "q": "Чем golangci-lint отличается от go vet?",
    "o": [
     "Он исправляет ошибки компиляции",
     "Он запускает много разных линтеров сразу",
     "Он запускает тесты быстрее",
     "Он работает только на сервере CI"
    ],
    "a": 1,
    "e": "go vet при этом входит в набор линтеров golangci-lint по умолчанию."
   },
   {
    "q": "Когда читаются файлы из //go:embed?",
    "o": [
     "Во время сборки программы",
     "При каждом обращении к переменной",
     "При запуске программы",
     "При выполнении go mod tidy"
    ],
    "a": 0,
    "e": "Содержимое попадает в исполняемый файл. После изменения файла программу собирают заново."
   },
   {
    "q": "Зачем в Dockerfile два этапа?",
    "o": [
     "Чтобы запускать две программы сразу",
     "Чтобы ускорить работу самой программы",
     "Чтобы не писать файл go.mod",
     "Чтобы в итоговый образ не попал компилятор"
    ],
    "a": 3,
    "e": "Первый этап собирает, во второй копируется только готовый файл."
   },
   {
    "q": "Почему go.mod и go.sum копируют раньше остального кода?",
    "o": [
     "Чтобы слой с модулями брался из кеша",
     "Иначе go build их не найдёт",
     "Так требует инструкция WORKDIR",
     "Чтобы уменьшить итоговый образ"
    ],
    "a": 0,
    "e": "Код меняется часто, а зависимости редко. Слой до копирования кода остаётся в кеше."
   },
   {
    "q": "Что даёт CGO_ENABLED=0?",
    "o": [
     "Отключает сборщик мусора",
     "Включает детектор гонок",
     "Файл без зависимости от библиотек C",
     "Собирает программу на языке C"
    ],
    "a": 2,
    "e": "Такой файл запускается даже в почти пустом контейнере."
   },
   {
    "q": "Чем полезен govulncheck по сравнению с простым списком версий?",
    "o": [
     "Он сам переписывает код проекта",
     "Он смотрит, вызывает ли код опасную функцию",
     "Он удаляет опасные модули",
     "Он проверяет пароли в коде"
    ],
    "a": 1,
    "e": "Поэтому ложных тревог меньше: неиспользуемая функция не считается угрозой для проекта."
   },
   {
    "q": "Что означает needs: test у задачи image?",
    "o": [
     "Задачи выполняются одновременно",
     "Задача image запускает тесты сама",
     "image начнётся только после успеха test",
     "test начнётся после image"
    ],
    "a": 2,
    "e": "Если test упадёт, image будет пропущена."
   },
   {
    "q": "Почему в итоговом образе программу запускают не от root?",
    "o": [
     "При взломе злоумышленник получит меньше прав",
     "Программа работает быстрее",
     "Иначе не откроется порт 8080",
     "Docker запрещает root"
    ],
    "a": 0,
    "e": "По умолчанию контейнер работает от root, поэтому обычного пользователя указывают явно."
   }
  ]
 },
 {
  "id": "go-6-3",
  "body": "## Код, который работает с любым типом\nФункция `json.Marshal` принимает любую структуру, даже ту, которую вы придумали минуту назад. Откуда она знает имена полей? Ответ — **рефлексия**: программа во время работы изучает свои собственные типы.\n\nВ этом уроке три инструмента для особых случаев: рефлексия, генерация кода и `unsafe`. В обычном коде они нужны редко. Но на них построены JSON, базы данных и проверка данных, поэтому важно понимать, как они устроены.\n\n## Пакет reflect\nВсё начинается с двух функций:\n- `reflect.TypeOf(x)` — сведения о типе;\n- `reflect.ValueOf(x)` — само значение в обёртке `reflect.Value`.\n\n```go\npackage main\n\nimport (\n\t\"fmt\"\n\t\"reflect\"\n)\n\ntype Level int\n\nfunc main() {\n\tvar l Level = 3\n\tt := reflect.TypeOf(l)\n\tfmt.Println(t)        // main.Level\n\tfmt.Println(t.Name()) // Level\n\tfmt.Println(t.Kind()) // int\n\tv := reflect.ValueOf(l)\n\tfmt.Println(v.Int() + 1) // 4\n}\n```\n**Тип** и **вид** (kind) — разные вещи. Тип — то, что объявили вы: `Level`. Вид — как он устроен внутри: `int`. Видов немного: `Int`, `String`, `Bool`, `Float64`, `Struct`, `Slice`, `Map`, `Pointer` и другие. Обычно код делает `switch` именно по виду.\n\nДостать значение обратно можно методами `Int()`, `String()`, `Float()`, `Bool()`. Вызвали не тот метод — паника. Исключение — `String()`: он работает для любого вида, но для чисел вернёт строку вроде `<int Value>`. Метод `Interface()` возвращает значение как `any`.\n\n### Поля структуры\n```go\npackage main\n\nimport (\n\t\"fmt\"\n\t\"reflect\"\n)\n\ntype User struct {\n\tName string\n\tAge  int\n}\n\nfunc main() {\n\tu := User{\"Анна\", 20}\n\tv := reflect.ValueOf(u)\n\tt := v.Type()\n\tfor i := range t.NumField() {\n\t\tfmt.Println(t.Field(i).Name, \"=\", v.Field(i).Interface())\n\t}\n}\n// Name = Анна\n// Age = 20\n```\n`t.Field(i)` описывает поле: имя, тип, тег. `v.Field(i)` хранит его значение. Поля с маленькой буквы видны, но `Interface()` на них вызовет панику. Проверяйте `t.Field(i).IsExported()`.\n\n### Изменение значений\nФункция `ValueOf` получает копию, менять её бессмысленно, и Go ответит паникой. Нужен указатель, а затем метод `Elem()` — «то, на что указывает»:\n```go\ntype Settings struct {\n\tPort int\n}\ns := Settings{Port: 80}\nv := reflect.ValueOf(&s).Elem()\nv.FieldByName(\"Port\").SetInt(8080)\nfmt.Println(s.Port) // 8080\n\nfmt.Println(reflect.ValueOf(s).Field(0).CanSet()) // false\nfmt.Println(v.Field(0).CanSet())                  // true\n```\n`CanSet()` отвечает, можно ли менять. По этой причине `json.Unmarshal` и `fmt.Scan` просят адрес переменной.\n\n### Срезы, словари и методы\n```go\ns := reflect.ValueOf([]string{\"a\", \"b\"})\nfmt.Println(s.Len(), s.Index(1)) // 2 b\n\nm := reflect.ValueOf(map[string]int{\"x\": 5})\nfor _, k := range m.MapKeys() {\n\tfmt.Println(k, m.MapIndex(k)) // x 5\n}\n\nfmt.Println(reflect.DeepEqual([]int{1, 2}, []int{1, 2})) // true\n```\n`reflect.DeepEqual` сравнивает значения целиком, вместе с вложенными. В тестах она удобна, а для срезов и словарей в обычном коде есть быстрые `slices.Equal` и `maps.Equal`.\n\nМетод можно найти по имени и вызвать. Аргументы передают срезом значений `reflect.Value`:\n```go\npackage main\n\nimport (\n\t\"fmt\"\n\t\"reflect\"\n)\n\ntype Bot struct{}\n\nfunc (Bot) Hello(name string) string { return \"Привет, \" + name }\n\nfunc main() {\n\tm := reflect.ValueOf(Bot{}).MethodByName(\"Hello\")\n\tif !m.IsValid() {\n\t\tfmt.Println(\"нет такого метода\")\n\t\treturn\n\t}\n\tout := m.Call([]reflect.Value{reflect.ValueOf(\"Анна\")})\n\tfmt.Println(out[0]) // Привет, Анна\n}\n```\nЕсли метода нет, `MethodByName` вернёт пустое значение, и `IsValid()` даст `false`. Находятся только методы с большой буквы.\n\n## Чтение тегов\nТег — строка в обратных кавычках после поля. Сам язык её не использует, её читают библиотеки через рефлексию. Сделаем свою проверку данных: тег `check:\"required\"` запрещает пустое поле.\n```go\npackage main\n\nimport (\n\t\"fmt\"\n\t\"reflect\"\n)\n\ntype Form struct {\n\tEmail string `json:\"email\" check:\"required\"`\n\tCity  string `json:\"city\"`\n}\n\nfunc validate(x any) []string {\n\tvar problems []string\n\tv := reflect.ValueOf(x)\n\tt := v.Type()\n\tfor i := range t.NumField() {\n\t\trule := t.Field(i).Tag.Get(\"check\")\n\t\tif rule == \"required\" && v.Field(i).IsZero() {\n\t\t\tproblems = append(problems, t.Field(i).Tag.Get(\"json\")+\": обязательное поле\")\n\t\t}\n\t}\n\treturn problems\n}\n\nfunc main() {\n\tfmt.Println(validate(Form{City: \"Душанбе\"})) // [email: обязательное поле]\n\tfmt.Println(validate(Form{Email: \"a@b.c\"}))  // []\n}\n```\n`Tag.Get(\"check\")` возвращает значение по ключу или пустую строку. `Tag.Lookup` дополнительно сообщает, был ли ключ. `IsZero()` проверяет нулевое значение любого типа.\n\nТег пишут точно по форме: `ключ:\"значение\"`, пары через пробел, вокруг двоеточия пробелов нет. В теге `json: \"email\"` ошибка, и программа просто его не увидит. Такое ловит `go vet`.\n\n## Цена рефлексии\nРефлексия платит трижды.\n\n**Скорость.** Чтение поля на одном и том же компьютере:\n```text\nBenchmarkDirect-4         0.49 ns/op\nBenchmarkField-4          2.35 ns/op\nBenchmarkFieldByName-4   52.41 ns/op\n```\nПоиск поля по имени примерно в сто раз медленнее прямого доступа. Библиотеки поэтому изучают тип один раз и запоминают номера полей.\n\n**Безопасность.** Компилятор не проверяет такой код. Ошибка в типе станет паникой во время работы.\n\n**Понятность.** Прочитать `v.Field(i).Elem().Index(0)` труднее, чем `u.Orders[0]`.\n\nПорядок выбора такой: обычный код, затем интерфейс, затем обобщения, затем генерация кода и только потом рефлексия.\n\n## go generate\nЧасто код скучный и одинаковый: метод `String()` для каждого статуса, заглушки для тестов. Его может написать другая программа — **генератор**. Рядом с типом оставляют особый комментарий:\n```text\npackage main\n\n//go:generate stringer -type=Status\n\ntype Status int\n\nconst (\n\tNew Status = iota\n\tPaid\n\tShipped\n)\n```\nКоманда `go generate ./...` находит такие комментарии и выполняет то, что в них написано. Здесь программа `stringer` создаст файл `status_string.go` с методом `String()`. Теперь `fmt.Println(Paid)` печатает `Paid`, а не 1.\n```text\ngo install golang.org/x/tools/cmd/stringer@latest\ngo generate ./...\n```\nЗапомните:\n- между `//` и `go:generate` нет пробела;\n- `go build` сам генерацию **не запускает**, это отдельный шаг;\n- готовые файлы обычно кладут в репозиторий;\n- первая строка такого файла — `// Code generated by ... DO NOT EDIT.` По ней люди и программы узнают, что править его руками нельзя.\n\nТак работают `sqlc`, `protoc-gen-go`, `mockgen`. Сгенерированный код обычный: быстрый и проверенный компилятором.\n\n### Свой генератор\nГенератор — программа, которая печатает текст. Удобно брать пакет `text/template`: в шаблоне `{{.Name}}` подставляет поле, а `{{range .Items}}...{{end}}` повторяет кусок для каждого элемента.\n```go\npackage main\n\nimport (\n\t\"os\"\n\t\"text/template\"\n)\n\nconst src = `func (x {{.Type}}) String() string {\n\tswitch x {\n{{- range .Names}}\n\tcase {{.}}:\n\t\treturn \"{{.}}\"\n{{- end}}\n\t}\n\treturn \"?\"\n}\n`\n\nfunc main() {\n\tt := template.Must(template.New(\"s\").Parse(src))\n\tt.Execute(os.Stdout, map[string]any{\n\t\t\"Type\":  \"Color\",\n\t\t\"Names\": []string{\"Red\", \"Blue\"},\n\t})\n}\n// func (x Color) String() string {\n// \tswitch x {\n// \tcase Red:\n// \t\treturn \"Red\"\n// \tcase Blue:\n// \t\treturn \"Blue\"\n// \t}\n// \treturn \"?\"\n// }\n```\nДефис в `{{-` убирает пробелы и перевод строки перед меткой.\n\n## unsafe\nПакет `unsafe` обходит защиту типов. С ним можно смотреть на одни и те же байты как на другой тип:\n```go\npackage main\n\nimport (\n\t\"fmt\"\n\t\"math\"\n\t\"unsafe\"\n)\n\nfunc main() {\n\tf := 1.5\n\tbits := *(*uint64)(unsafe.Pointer(&f))\n\tfmt.Printf(\"%#x\\n\", bits)                 // 0x3ff8000000000000\n\tfmt.Printf(\"%#x\\n\", math.Float64bits(f)) // 0x3ff8000000000000\n}\n```\n`unsafe.Pointer` — указатель без типа, его можно превратить в указатель любого типа. Вторая строка делает то же самое безопасно. Почти всегда есть готовая функция.\n\nБез риска можно пользоваться функциями, которые только измеряют: `unsafe.Sizeof` — размер, `unsafe.Offsetof` — место поля внутри структуры, `unsafe.Alignof` — выравнивание.\n\nВот чем опасно остальное. Строка создана поверх среза без копирования:\n```go\npackage main\n\nimport (\n\t\"fmt\"\n\t\"unsafe\"\n)\n\nfunc main() {\n\tb := []byte(\"abc\")\n\ts := unsafe.String(&b[0], len(b))\n\tb[0] = 'z'\n\tfmt.Println(s) // zbc\n}\n```\nСтроки в Go не меняются, на это рассчитывает вся программа. Здесь правило нарушено: если такая строка была ключом словаря, его больше не найти. Ещё опаснее превращать указатель в число `uintptr` и хранить его: сборщик мусора не считает число ссылкой и может освободить память.\n\n> Правило простое: в обычном сервисе unsafe не нужен. Он живёт в драйверах и библиотеках, где каждая наносекунда измерена.\n\n## cgo\n**cgo** позволяет вызывать функции на языке C. Код C пишут в комментарии прямо над `import \"C\"`, без пустой строки между ними:\n```text\n/*\nstatic int add(int a, int b) { return a + b; }\n*/\nimport \"C\"\n\nsum := int(C.add(C.int(2), C.int(3)))\n```\nТипы C отдельные, поэтому нужны преобразования `C.int`. Строку превращают через `C.CString`, и эту память нужно освободить самому: `C.free`.\n\nЦена cgo:\n- вызов стоит десятки наносекунд вместо одной;\n- нужен компилятор C, сборка медленнее, кросс-компиляция сложнее;\n- ошибка в коде C роняет всю программу, `recover` не поможет.\n\nЕсли есть библиотека на чистом Go, выбирайте её. cgo оправдан, когда нужна большая готовая библиотека, например для видео.\n\n## Итоги\n- `reflect.TypeOf` и `reflect.ValueOf` изучают типы во время работы.\n- Вид (`Kind`) показывает, как тип устроен внутри.\n- Менять значение можно только через указатель и `Elem()`.\n- Теги читают через `Field(i).Tag.Get`.\n- Рефлексия медленнее, ошибки в ней становятся паникой.\n- `go generate` запускают отдельно, результат кладут в репозиторий.\n- `unsafe` и cgo — крайнее средство.",
  "tasks": [
   {
    "q": "Напишите функцию describe(x any), которая через reflect возвращает имя типа и его вид. Программа вызывает её для значения, выбранного словом.\n\n\nВходные данные:\nОдно слово: level, name, list или point. Ему соответствуют значения: Level(3), Name(\"go\"), List{1, 2}, Point{1, 2} (типы даны в заготовке).\n\nВыходные данные:\nИмя типа без пакета и вид через пробел, например: Level int.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"reflect\"\n)\n\ntype Level int\ntype Name string\ntype List []int\ntype Point struct{ X, Y int }\n\nfunc describe(x any) string {\n\t_ = reflect.TypeOf(x)\n\treturn \"\" // допишите\n}\n\nfunc main() {\n\tvalues := map[string]any{\"level\": Level(3), \"name\": Name(\"go\"), \"list\": List{1, 2}, \"point\": Point{1, 2}}\n\tvar word string\n\tfmt.Scan(&word)\n\tfmt.Println(describe(values[word]))\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"reflect\"\n)\n\ntype Level int\ntype Name string\ntype List []int\ntype Point struct{ X, Y int }\n\nfunc describe(x any) string {\n\tt := reflect.TypeOf(x)\n\treturn t.Name() + \" \" + t.Kind().String()\n}\n\nfunc main() {\n\tvalues := map[string]any{\"level\": Level(3), \"name\": Name(\"go\"), \"list\": List{1, 2}, \"point\": Point{1, 2}}\n\tvar word string\n\tfmt.Scan(&word)\n\tfmt.Println(describe(values[word]))\n}",
    "method": "Name возвращает имя, которое дал программист, Kind — внутреннее устройство. У Kind есть метод String, поэтому вид легко превратить в текст. Своих типов может быть сколько угодно, а видов меньше тридцати.",
    "tests": [
     {
      "input": "level",
      "expected": "Level int"
     },
     {
      "input": "list",
      "expected": "List slice"
     },
     {
      "input": "point",
      "expected": "Point struct"
     }
    ]
   },
   {
    "q": "Покажите, под каким именем поле структуры попадёт в JSON. Структура Product дана в заготовке. Имена полей возьмите из тегов через reflect, не пишите их вручную.\n\n\nВходные данные:\nОдно слово — имя поля структуры на Go.\n\nВыходные данные:\nИмя из тега json без дополнительных настроек после запятой. Если тега нет — само имя поля. Если тег равен «-» — слово hidden. Если поля нет — слово unknown.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"reflect\"\n)\n\ntype Product struct {\n\tID     int    `json:\"id\"`\n\tTitle  string `json:\"title,omitempty\"`\n\tPrice  int    `json:\"price_kopecks\"`\n\tSecret string `json:\"-\"`\n\tStock  int\n}\n\nfunc main() {\n\tvar name string\n\tfmt.Scan(&name)\n\tt := reflect.TypeOf(Product{})\n\t_, _ = t, name // найдите поле методом t.FieldByName(name)\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"reflect\"\n\t\"strings\"\n)\n\ntype Product struct {\n\tID     int    `json:\"id\"`\n\tTitle  string `json:\"title,omitempty\"`\n\tPrice  int    `json:\"price_kopecks\"`\n\tSecret string `json:\"-\"`\n\tStock  int\n}\n\nfunc main() {\n\tvar name string\n\tfmt.Scan(&name)\n\tfield, ok := reflect.TypeOf(Product{}).FieldByName(name)\n\tif !ok {\n\t\tfmt.Println(\"unknown\")\n\t\treturn\n\t}\n\ttag, _, _ := strings.Cut(field.Tag.Get(\"json\"), \",\")\n\tswitch tag {\n\tcase \"\":\n\t\tfmt.Println(field.Name)\n\tcase \"-\":\n\t\tfmt.Println(\"hidden\")\n\tdefault:\n\t\tfmt.Println(tag)\n\t}\n}",
    "method": "FieldByName у типа возвращает описание поля и признак, найдено ли оно. Часть тега после запятой — настройки вроде omitempty, их отрезаем через strings.Cut. Пустой тег означает, что имя остаётся прежним.",
    "tests": [
     {
      "input": "Title",
      "expected": "title"
     },
     {
      "input": "Secret",
      "expected": "hidden"
     },
     {
      "input": "Stock",
      "expected": "Stock"
     }
    ]
   },
   {
    "q": "Напишите начало файла status.go с типом Status и командой для генератора.\n\nЧто нужно написать:\n- пакет order;\n- комментарий для go generate, который запускает stringer для типа Status;\n- тип Status на основе int;\n- блок const с константами New, Paid, Shipped по порядку через iota, у первой указан тип Status.",
    "lang": "text",
    "starter": "package order\n\n// команда для go generate\n\ntype Status int",
    "solution": "package order\n\n//go:generate stringer -type=Status\n\ntype Status int\n\nconst (\n\tNew Status = iota\n\tPaid\n\tShipped\n)",
    "method": "Между косыми чертами и go:generate нет пробела, иначе это обычный комментарий. Константам без значения Go повторяет тип и формулу первой строки, поэтому у всех трёх тип Status, и stringer их найдёт.",
    "tests": [
     {
      "check": "has(/^package\\s+order$/m) && has(/^type\\s+Status\\s+int$/m)",
      "label": "Пакет order и тип Status"
     },
     {
      "check": "has(/^\\/\\/go:generate\\s+(go\\s+(tool|run)\\s+(\\S*\\/)?)?stringer(@\\S+)?\\s+(\\S+\\s+)*--?type[= ]\"?Status\"?(\\s|$)/m)",
      "label": "Команда для go generate"
     },
     {
      "check": "has(/const\\s*\\(\\s*New\\s+Status\\s*=\\s*iota\\s*(\\/\\/.*\\s*)?Paid\\s*(\\/\\/.*\\s*)?Shipped\\s*(\\/\\/.*\\s*)?\\)/)",
      "label": "Константы через iota"
     }
    ]
   },
   {
    "q": "Напишите свою проверку данных по тегам. Тег check содержит правила через запятую: min=N и max=N. Для числа это границы значения, для строки — границы длины в символах (рунах). Структура дана в заготовке, функция validate должна работать с любой структурой, где поля имеют тип int или string.\n\n\nВходные данные:\nОдна строка: имя (слово) и возраст (целое число) через пробел.\n\nВыходные данные:\nДля каждого нарушенного правила строка вида «Name: min=2», в порядке полей и правил. Если всё верно — «ok».",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"reflect\"\n)\n\ntype Person struct {\n\tName string `check:\"min=2,max=10\"`\n\tAge  int    `check:\"min=18,max=120\"`\n}\n\nfunc validate(x any) []string {\n\tv := reflect.ValueOf(x)\n\t_ = v\n\treturn nil // допишите\n}\n\nfunc main() {\n\tvar p Person\n\tfmt.Scan(&p.Name, &p.Age)\n\tproblems := validate(p)\n\t// напечатайте нарушения или ok\n\t_ = problems\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"reflect\"\n\t\"strconv\"\n\t\"strings\"\n\t\"unicode/utf8\"\n)\n\ntype Person struct {\n\tName string `check:\"min=2,max=10\"`\n\tAge  int    `check:\"min=18,max=120\"`\n}\n\nfunc validate(x any) []string {\n\tvar problems []string\n\tv := reflect.ValueOf(x)\n\tt := v.Type()\n\tfor i := range t.NumField() {\n\t\ttag := t.Field(i).Tag.Get(\"check\")\n\t\tif tag == \"\" {\n\t\t\tcontinue\n\t\t}\n\t\tvar size int\n\t\tswitch f := v.Field(i); f.Kind() {\n\t\tcase reflect.Int:\n\t\t\tsize = int(f.Int())\n\t\tcase reflect.String:\n\t\t\tsize = utf8.RuneCountInString(f.String())\n\t\t}\n\t\tfor _, rule := range strings.Split(tag, \",\") {\n\t\t\tname, text, _ := strings.Cut(rule, \"=\")\n\t\t\tlimit, _ := strconv.Atoi(text)\n\t\t\tif name == \"min\" && size < limit || name == \"max\" && size > limit {\n\t\t\t\tproblems = append(problems, t.Field(i).Name+\": \"+rule)\n\t\t\t}\n\t\t}\n\t}\n\treturn problems\n}\n\nfunc main() {\n\tvar p Person\n\tfmt.Scan(&p.Name, &p.Age)\n\tproblems := validate(p)\n\tif len(problems) == 0 {\n\t\tfmt.Println(\"ok\")\n\t}\n\tfor _, s := range problems {\n\t\tfmt.Println(s)\n\t}\n}",
    "method": "switch по виду превращает число и строку в одну величину size, дальше правила одинаковы. Длину считаем в рунах: русская буква занимает два байта. Новые правила легко добавить, саму структуру Person функция не знает.",
    "tests": [
     {
      "input": "Анна 20",
      "expected": "ok"
     },
     {
      "input": "Я 15",
      "expected": "Name: min=2\nAge: min=18"
     },
     {
      "input": "Константинополь 130",
      "expected": "Name: max=10\nAge: max=120"
     }
    ]
   },
   {
    "q": "Загрузите настройки в структуру по тегам. Тег env — имя переменной, тег default — значение по умолчанию. Поля бывают типов string, int и bool.\n\n\nВходные данные:\nСтроки до конца ввода (от 0 до 20) вида ИМЯ=значение без пробелов. Лишние имена пропускаются. Значения всегда подходят к типу поля: целое число, true или false.\n\nВыходные данные:\nТри строки: «Host=...», «Port=...», «Debug=...» — поля структуры и их значения.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Config struct {\n\tHost  string `env:\"HOST\" default:\"localhost\"`\n\tPort  int    `env:\"PORT\" default:\"8080\"`\n\tDebug bool   `env:\"DEBUG\" default:\"false\"`\n}\n\nfunc main() {\n\tenv := map[string]string{}\n\tvar line string\n\tfor {\n\t\tif _, err := fmt.Scan(&line); err != nil {\n\t\t\tbreak\n\t\t}\n\t\t// разберите строку в env\n\t}\n\tvar c Config\n\t// заполните c через reflect\n\tfmt.Println(c, env)\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"reflect\"\n\t\"strconv\"\n\t\"strings\"\n)\n\ntype Config struct {\n\tHost  string `env:\"HOST\" default:\"localhost\"`\n\tPort  int    `env:\"PORT\" default:\"8080\"`\n\tDebug bool   `env:\"DEBUG\" default:\"false\"`\n}\n\nfunc load(target any, env map[string]string) {\n\tv := reflect.ValueOf(target).Elem()\n\tt := v.Type()\n\tfor i := range t.NumField() {\n\t\ttag := t.Field(i).Tag\n\t\ttext, ok := env[tag.Get(\"env\")]\n\t\tif !ok {\n\t\t\ttext = tag.Get(\"default\")\n\t\t}\n\t\tswitch f := v.Field(i); f.Kind() {\n\t\tcase reflect.String:\n\t\t\tf.SetString(text)\n\t\tcase reflect.Int:\n\t\t\tn, _ := strconv.Atoi(text)\n\t\t\tf.SetInt(int64(n))\n\t\tcase reflect.Bool:\n\t\t\tf.SetBool(text == \"true\")\n\t\t}\n\t}\n}\n\nfunc main() {\n\tenv := map[string]string{}\n\tvar line string\n\tfor {\n\t\tif _, err := fmt.Scan(&line); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tkey, value, _ := strings.Cut(line, \"=\")\n\t\tenv[key] = value\n\t}\n\tvar c Config\n\tload(&c, env)\n\tfmt.Printf(\"Host=%s\\nPort=%d\\nDebug=%t\\n\", c.Host, c.Port, c.Debug)\n}",
    "method": "В load передаём адрес, а Elem даёт изменяемую структуру. Без указателя SetString вызвал бы панику. Так же внутри работают библиотеки настройки из переменных окружения.",
    "tests": [
     {
      "input": "PORT=9000\nDEBUG=true",
      "expected": "Host=localhost\nPort=9000\nDebug=true"
     },
     {
      "input": "HOST=api.local\nLANG=ru",
      "expected": "Host=api.local\nPort=8080\nDebug=false"
     },
     {
      "input": "",
      "expected": "Host=localhost\nPort=8080\nDebug=false"
     }
    ]
   },
   {
    "q": "Сделайте пульт, который вызывает методы по имени. У типа Calc есть методы Add, Mul и Neg, они даны в заготовке. Найдите метод через reflect и проверьте число аргументов до вызова.\n\n\nВходные данные:\nСтроки до конца ввода (от 1 до 20): имя метода и от 0 до 3 целых чисел через пробел.\n\nВыходные данные:\nНа каждую строку: результат вызова, или «no method», если метода нет, или «want N args», если аргументов не столько, сколько нужно.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Calc struct{}\n\nfunc (Calc) Add(a, b int) int { return a + b }\nfunc (Calc) Mul(a, b int) int { return a * b }\nfunc (Calc) Neg(a int) int    { return -a }\n\nfunc main() {\n\t// найдите метод через reflect.ValueOf(Calc{}).MethodByName\n\tfmt.Println()\n}",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"reflect\"\n\t\"strconv\"\n\t\"strings\"\n)\n\ntype Calc struct{}\n\nfunc (Calc) Add(a, b int) int { return a + b }\nfunc (Calc) Mul(a, b int) int { return a * b }\nfunc (Calc) Neg(a int) int    { return -a }\n\nfunc main() {\n\tcalc := reflect.ValueOf(Calc{})\n\tsc := bufio.NewScanner(os.Stdin)\n\tfor sc.Scan() {\n\t\tf := strings.Fields(sc.Text())\n\t\tif len(f) == 0 {\n\t\t\tcontinue\n\t\t}\n\t\tm := calc.MethodByName(f[0])\n\t\tif !m.IsValid() {\n\t\t\tfmt.Println(\"no method\")\n\t\t\tcontinue\n\t\t}\n\t\tif want := m.Type().NumIn(); want != len(f)-1 {\n\t\t\tfmt.Printf(\"want %d args\\n\", want)\n\t\t\tcontinue\n\t\t}\n\t\tvar args []reflect.Value\n\t\tfor _, s := range f[1:] {\n\t\t\tn, _ := strconv.Atoi(s)\n\t\t\targs = append(args, reflect.ValueOf(n))\n\t\t}\n\t\tfmt.Println(m.Call(args)[0].Int())\n\t}\n}",
    "method": "IsValid сообщает, найден ли метод. Type().NumIn() возвращает число параметров функции: у найденного таким способом метода получатель в это число не входит. Проверка нужна до Call, потому что неверное число аргументов вызывает панику.",
    "tests": [
     {
      "input": "Add 2 3\nNeg 7",
      "expected": "5\n-7"
     },
     {
      "input": "Sub 1 2\nMul 4",
      "expected": "no method\nwant 2 args"
     },
     {
      "input": "Mul 6 7\nNeg\nAdd -1 1",
      "expected": "42\nwant 1 args\n0"
     }
    ]
   },
   {
    "q": "Покажите, как дробное число лежит в памяти. В float64 первый бит — знак, следующие 11 битов — порядок, остальные 52 — дробная часть. Получите биты через unsafe.Pointer или через math.Float64bits.\n\n\nВходные данные:\nОдно дробное число.\n\nВыходные данные:\nТри строки: «sign: » и 0 или 1, «exponent: » и порядок как целое число минус 1023, «mantissa: » и 52 бита дробной части в шестнадцатеричном виде, ровно 13 цифр. Число 0 во входных данных не встречается.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"unsafe\"\n)\n\nfunc main() {\n\tvar f float64\n\tfmt.Scan(&f)\n\tbits := *(*uint64)(unsafe.Pointer(&f))\n\tsign := bits >> 63\n\texponent := int(bits>>52&0x7ff) - 1023\n\tmantissa := bits & (1<<52 - 1)\n\tfmt.Println(\"sign:\", sign)\n\tfmt.Println(\"exponent:\", exponent)\n\tfmt.Printf(\"mantissa: %013x\\n\", mantissa)\n}",
    "method": "Операция >> сдвигает биты вправо, & оставляет только биты, которые равны 1 в обоих числах. 0x7ff — это одиннадцать единиц, а 1<<52 - 1 — пятьдесят две. Число 1.5 записано как 1.5, умноженное на 2 в степени 0, поэтому порядок равен 0. В рабочем коде берите math.Float64bits: результат тот же, но без unsafe.",
    "tests": [
     {
      "input": "1.5",
      "expected": "sign: 0\nexponent: 0\nmantissa: 8000000000000"
     },
     {
      "input": "-8",
      "expected": "sign: 1\nexponent: 3\nmantissa: 0000000000000"
     },
     {
      "input": "0.1",
      "expected": "sign: 0\nexponent: -4\nmantissa: 999999999999a"
     }
    ]
   },
   {
    "q": "Напишите журнал изменений: функция diff(a, b any) сравнивает две структуры одного типа и через reflect возвращает изменённые поля. Поле с тегом log:\"secret\" показывайте без значений.\n\n\nВходные данные:\nДве строки, в каждой через пробел: имя (слово), город (слово), возраст (целое число), пароль (слово). Первая строка — старые данные, вторая — новые.\n\nВыходные данные:\nНа каждое изменённое поле строка вида «City: Москва -> Казань», для секретного поля «Password: changed». Порядок как в структуре User: Name, City, Age, Password. Если изменений нет — «no changes».",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype User struct {\n\tName     string\n\tCity     string\n\tAge      int\n\tPassword string `log:\"secret\"`\n}\n\nfunc read() User {\n\tvar u User\n\tfmt.Scan(&u.Name, &u.City, &u.Age, &u.Password)\n\treturn u\n}\n\nfunc diff(a, b any) []string {\n\treturn nil // допишите\n}\n\nfunc main() {\n\tbefore, after := read(), read()\n\tfmt.Println(diff(before, after))\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"reflect\"\n)\n\ntype User struct {\n\tName     string\n\tCity     string\n\tAge      int\n\tPassword string `log:\"secret\"`\n}\n\nfunc read() User {\n\tvar u User\n\tfmt.Scan(&u.Name, &u.City, &u.Age, &u.Password)\n\treturn u\n}\n\nfunc diff(a, b any) []string {\n\tvar changes []string\n\tva, vb := reflect.ValueOf(a), reflect.ValueOf(b)\n\tt := va.Type()\n\tfor i := range t.NumField() {\n\t\tbefore, after := va.Field(i).Interface(), vb.Field(i).Interface()\n\t\tif reflect.DeepEqual(before, after) {\n\t\t\tcontinue\n\t\t}\n\t\tf := t.Field(i)\n\t\tif f.Tag.Get(\"log\") == \"secret\" {\n\t\t\tchanges = append(changes, f.Name+\": changed\")\n\t\t} else {\n\t\t\tchanges = append(changes, fmt.Sprintf(\"%s: %v -> %v\", f.Name, before, after))\n\t\t}\n\t}\n\treturn changes\n}\n\nfunc main() {\n\tbefore, after := read(), read()\n\tchanges := diff(before, after)\n\tif len(changes) == 0 {\n\t\tfmt.Println(\"no changes\")\n\t}\n\tfor _, c := range changes {\n\t\tfmt.Println(c)\n\t}\n}",
    "method": "Interface возвращает значение поля как any, а DeepEqual сравнивает любые типы. Тег log защищает пароль: в журнал он не попадёт ни старый, ни новый. Функция подойдёт для любой структуры с полями на большую букву.",
    "tests": [
     {
      "input": "Анна Москва 20 qwerty\nАнна Казань 21 qwerty",
      "expected": "City: Москва -> Казань\nAge: 20 -> 21"
     },
     {
      "input": "Ян Рига 5 a\nЯн Рига 5 a",
      "expected": "no changes"
     },
     {
      "input": "Ли Баку 30 old\nЛия Баку 30 new",
      "expected": "Name: Ли -> Лия\nPassword: changed"
     }
    ]
   },
   {
    "q": "Напишите свой генератор кода. По имени типа и списку констант он печатает метод Parse для этого типа: функцию, которая превращает строку в константу.\n\n\nВходные данные:\nПервая строка — имя типа (латинские буквы, с большой). Вторая строка — от 1 до 10 имён констант через пробел.\n\nВыходные данные:\nКод на Go точно такого вида (отступы — табуляция), для каждой константы своя пара строк case и return:\n// Code generated by parsegen. DO NOT EDIT.\nfunc ParseColor(s string) (Color, bool) {\n\tswitch s {\n\tcase \"red\":\n\t\treturn Red, true\n\t}\n\treturn 0, false\n}\nСтрока после case — имя константы маленькими буквами.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\nfunc main() {\n\tvar typ string\n\tfmt.Scan(&typ)\n\tvar out strings.Builder\n\tout.WriteString(\"// Code generated by parsegen. DO NOT EDIT.\\n\")\n\tfmt.Fprintf(&out, \"func Parse%s(s string) (%s, bool) {\\n\\tswitch s {\\n\", typ, typ)\n\tfor {\n\t\tvar name string\n\t\tif _, err := fmt.Scan(&name); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tfmt.Fprintf(&out, \"\\tcase %q:\\n\\t\\treturn %s, true\\n\", strings.ToLower(name), name)\n\t}\n\tout.WriteString(\"\\t}\\n\\treturn 0, false\\n}\\n\")\n\tfmt.Print(out.String())\n}",
    "method": "Генератор — обычная программа, которая печатает текст. Глагол %q сам ставит кавычки и экранирует особые символы. Подошёл бы и text/template, но для короткого кода Fprintf проще. Полученный код не использует рефлексию, поэтому работает быстро.",
    "tests": [
     {
      "input": "Color\nRed Blue",
      "expected": "// Code generated by parsegen. DO NOT EDIT.\nfunc ParseColor(s string) (Color, bool) {\n\tswitch s {\n\tcase \"red\":\n\t\treturn Red, true\n\tcase \"blue\":\n\t\treturn Blue, true\n\t}\n\treturn 0, false\n}"
     },
     {
      "input": "Status\nNew",
      "expected": "// Code generated by parsegen. DO NOT EDIT.\nfunc ParseStatus(s string) (Status, bool) {\n\tswitch s {\n\tcase \"new\":\n\t\treturn New, true\n\t}\n\treturn 0, false\n}"
     },
     {
      "input": "Role\nAdmin User Guest",
      "expected": "// Code generated by parsegen. DO NOT EDIT.\nfunc ParseRole(s string) (Role, bool) {\n\tswitch s {\n\tcase \"admin\":\n\t\treturn Admin, true\n\tcase \"user\":\n\t\treturn User, true\n\tcase \"guest\":\n\t\treturn Guest, true\n\t}\n\treturn 0, false\n}"
     }
    ]
   },
   {
    "q": "Напишите маленький json.Marshal через reflect, не используя encoding/json. Функция encode(v reflect.Value) должна рекурсивно обрабатывать int, string, bool, срезы и структуры. Имя поля берётся из тега json. Поле с настройкой omitempty пропускается, если значение нулевое. У всех полей есть тег, строки не содержат кавычек и особых символов.\n\n\nВходные данные:\nПервая строка: номер заказа (целое число), имя покупателя (слово), оплачен ли заказ (true или false). Вторая строка: число товаров n (от 0 до 10). Далее n строк: название (слово) и количество (целое число от 0).\n\nВыходные данные:\nОдна строка JSON без пробелов. Типы Order и Item даны в заготовке.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"reflect\"\n)\n\ntype Item struct {\n\tTitle string `json:\"title\"`\n\tCount int    `json:\"count,omitempty\"`\n}\n\ntype Order struct {\n\tID    int    `json:\"id\"`\n\tBuyer string `json:\"buyer\"`\n\tPaid  bool   `json:\"paid,omitempty\"`\n\tItems []Item `json:\"items\"`\n}\n\nfunc encode(v reflect.Value) string {\n\treturn \"\" // допишите\n}\n\nfunc main() {\n\tvar o Order\n\tvar n int\n\tfmt.Scan(&o.ID, &o.Buyer, &o.Paid, &n)\n\to.Items = make([]Item, n)\n\tfor i := range o.Items {\n\t\tfmt.Scan(&o.Items[i].Title, &o.Items[i].Count)\n\t}\n\tfmt.Println(encode(reflect.ValueOf(o)))\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"reflect\"\n\t\"strconv\"\n\t\"strings\"\n)\n\ntype Item struct {\n\tTitle string `json:\"title\"`\n\tCount int    `json:\"count,omitempty\"`\n}\n\ntype Order struct {\n\tID    int    `json:\"id\"`\n\tBuyer string `json:\"buyer\"`\n\tPaid  bool   `json:\"paid,omitempty\"`\n\tItems []Item `json:\"items\"`\n}\n\nfunc encode(v reflect.Value) string {\n\tswitch v.Kind() {\n\tcase reflect.Int:\n\t\treturn strconv.Itoa(int(v.Int()))\n\tcase reflect.Bool:\n\t\treturn strconv.FormatBool(v.Bool())\n\tcase reflect.String:\n\t\treturn `\"` + v.String() + `\"`\n\tcase reflect.Slice:\n\t\tvar parts []string\n\t\tfor i := range v.Len() {\n\t\t\tparts = append(parts, encode(v.Index(i)))\n\t\t}\n\t\treturn \"[\" + strings.Join(parts, \",\") + \"]\"\n\tcase reflect.Struct:\n\t\tvar parts []string\n\t\tfor i := range v.NumField() {\n\t\t\tname, options, _ := strings.Cut(v.Type().Field(i).Tag.Get(\"json\"), \",\")\n\t\t\tif options == \"omitempty\" && v.Field(i).IsZero() {\n\t\t\t\tcontinue\n\t\t\t}\n\t\t\tparts = append(parts, `\"`+name+`\":`+encode(v.Field(i)))\n\t\t}\n\t\treturn \"{\" + strings.Join(parts, \",\") + \"}\"\n\t}\n\treturn \"null\"\n}\n\nfunc main() {\n\tvar o Order\n\tvar n int\n\tfmt.Scan(&o.ID, &o.Buyer, &o.Paid, &n)\n\to.Items = make([]Item, n)\n\tfor i := range o.Items {\n\t\tfmt.Scan(&o.Items[i].Title, &o.Items[i].Count)\n\t}\n\tfmt.Println(encode(reflect.ValueOf(o)))\n}",
    "method": "Каждый вид обрабатывается в своей ветке, а срез и структура вызывают encode для вложенных значений. Поэтому структура внутри среза внутри структуры работает сама. Настоящий encoding/json устроен похоже, но ещё экранирует символы и запоминает сведения о типах, чтобы не изучать их заново.",
    "tests": [
     {
      "input": "7 Анна true\n2\nчай 3\nмёд 0",
      "expected": "{\"id\":7,\"buyer\":\"Анна\",\"paid\":true,\"items\":[{\"title\":\"чай\",\"count\":3},{\"title\":\"мёд\"}]}"
     },
     {
      "input": "1 Ян false\n0",
      "expected": "{\"id\":1,\"buyer\":\"Ян\",\"items\":[]}"
     },
     {
      "input": "0 Ли false\n1\nсок 1",
      "expected": "{\"id\":0,\"buyer\":\"Ли\",\"items\":[{\"title\":\"сок\",\"count\":1}]}"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "type Level int. Что вернёт Kind() для значения этого типа?",
    "o": [
     "Level",
     "int",
     "main.Level",
     "struct"
    ],
    "a": 1,
    "e": "Kind показывает внутреннее устройство, а имя типа даёт метод Name()."
   },
   {
    "q": "Почему reflect.ValueOf(user).Field(0).SetString(\"x\") вызывает панику?",
    "o": [
     "У структур нельзя менять поля",
     "SetString работает только со срезами",
     "Передана копия, а не указатель",
     "Нужно сначала вызвать go generate"
    ],
    "a": 2,
    "e": "Изменяемое значение получают через reflect.ValueOf(&user).Elem()."
   },
   {
    "q": "Какой тег записан правильно?",
    "o": [
     "json = \"email\"",
     "json: \"email\"",
     "json:email",
     "json:\"email\""
    ],
    "a": 3,
    "e": "Форма строгая: ключ, двоеточие без пробелов и значение в двойных кавычках."
   },
   {
    "q": "Когда выполняется команда из комментария //go:generate?",
    "o": [
     "При каждом go build",
     "Когда запускают go generate",
     "При старте программы",
     "При установке модуля"
    ],
    "a": 1,
    "e": "go build генерацию не запускает, поэтому готовые файлы кладут в репозиторий."
   },
   {
    "q": "Что обозначает строка «Code generated ... DO NOT EDIT.»?",
    "o": [
     "Файл нельзя открывать",
     "Файл содержит ошибку",
     "Файл создан программой, правки пропадут",
     "Файл не попадёт в сборку"
    ],
    "a": 2,
    "e": "При следующей генерации файл перезапишут, поэтому меняют исходные данные генератора."
   },
   {
    "q": "Что в рефлексии обычно медленнее всего?",
    "o": [
     "Вызов Kind()",
     "Чтение поля по номеру",
     "Поиск поля по имени",
     "Вызов reflect.TypeOf"
    ],
    "a": 2,
    "e": "FieldByName каждый раз перебирает имена. Номер поля можно найти один раз и запомнить."
   },
   {
    "q": "Какая функция пакета unsafe ничем не рискует?",
    "o": [
     "unsafe.String",
     "unsafe.Sizeof",
     "unsafe.Pointer с приведением типа",
     "unsafe.Slice"
    ],
    "a": 1,
    "e": "Sizeof только сообщает размер. Остальные дают доступ к памяти в обход проверок."
   },
   {
    "q": "Что случится, если изменить срез, поверх которого строка создана через unsafe.String?",
    "o": [
     "Go создаст копию",
     "Ошибка компиляции",
     "Изменится и строка",
     "Строка станет пустой"
    ],
    "a": 2,
    "e": "Байты общие. Это нарушает правило о неизменяемости строк и ломает, например, ключи словаря."
   },
   {
    "q": "Чем неудобен cgo?",
    "o": [
     "Работает только в Windows",
     "Не умеет передавать числа",
     "Запрещает горутины",
     "Усложняет сборку и замедляет вызовы"
    ],
    "a": 3,
    "e": "Нужен компилятор C, кросс-компиляция труднее, а ошибка в C роняет всю программу."
   },
   {
    "q": "Нужна функция, одинаково работающая для срезов любых сравнимых типов. Что выбрать?",
    "o": [
     "Рефлексию",
     "Обобщения",
     "unsafe",
     "cgo"
    ],
    "a": 1,
    "e": "Их проверяет компилятор, и они работают быстро. Рефлексию оставляют для случаев, когда тип заранее неизвестен."
   }
  ]
 },
 {
  "id": "go-7-1",
  "body": "## Зачем решать алгоритмические задачи\nНа собеседованиях часто дают небольшую задачу на полчаса. В работе эти приёмы тоже нужны: обработать миллион строк за секунду, найти путь, не хранить лишнего. Почти все такие задачи сводятся к нескольким шаблонам. В этом уроке — самые частые.\n\n### Сложность\nОценивают не секунды, а то, как растёт число шагов при росте данных. Пишут букву O и формулу:\n- **O(1)** — не зависит от размера: взять элемент среза, найти ключ в map;\n- **O(log n)** — данные каждый раз делятся пополам: для миллиона это 20 шагов;\n- **O(n)** — один проход;\n- **O(n log n)** — сортировка;\n- **O(n²)** — каждый с каждым: для 100 000 элементов это 10 миллиардов шагов, слишком долго.\n\nОриентир: за секунду Go выполняет порядка ста миллионов простых действий. Посмотрите на ограничения в условии, и станет ясно, какой способ успеет.\n\n> План решения: понять условие на примере, написать медленный верный способ, найти в нём лишнюю работу и убрать её шаблоном.\n\n## Два указателя\nДан отсортированный срез, нужно найти два числа с заданной суммой. Перебор всех пар — O(n²). Лучше поставить один указатель в начало, другой в конец. Сумма мала — двигаем левый, велика — двигаем правый.\n```go\npackage main\n\nimport \"fmt\"\n\nfunc pair(a []int, target int) (int, int, bool) {\n\tleft, right := 0, len(a)-1\n\tfor left < right {\n\t\tsum := a[left] + a[right]\n\t\tswitch {\n\t\tcase sum == target:\n\t\t\treturn a[left], a[right], true\n\t\tcase sum < target:\n\t\t\tleft++\n\t\tdefault:\n\t\t\tright--\n\t\t}\n\t}\n\treturn 0, 0, false\n}\n\nfunc main() {\n\tfmt.Println(pair([]int{1, 3, 4, 7, 11}, 10)) // 3 7 true\n\tfmt.Println(pair([]int{1, 3, 4, 7, 11}, 9))  // 0 0 false\n}\n```\nПочему это верно? Если сумма мала даже с самым большим из оставшихся чисел, левое число не подойдёт ни к кому, его можно выбросить. Каждый шаг выбрасывает одно число, итого O(n).\n\nВторой вид — оба указателя идут в одну сторону, один читает, другой пишет. Так убирают повторы из отсортированного среза без дополнительной памяти:\n```go\na := []int{1, 1, 2, 5, 5, 5}\nwrite := 0\nfor read := range a {\n\tif read == 0 || a[read] != a[read-1] {\n\t\ta[write] = a[read]\n\t\twrite++\n\t}\n}\nfmt.Println(a[:write]) // [1 2 5]\n```\n\n## Скользящее окно\nНужен лучший **непрерывный** кусок среза или строки. Окно — участок между двумя указателями. Правый край расширяет окно, левый сужает, когда условие нарушено.\n\nСамый длинный кусок с суммой не больше 10 (числа неотрицательные):\n```go\na := []int{4, 2, 3, 5, 1, 1, 6}\nleft, sum, best := 0, 0, 0\nfor right, x := range a {\n\tsum += x\n\tfor sum > 10 {\n\t\tsum -= a[left]\n\t\tleft++\n\t}\n\tbest = max(best, right-left+1)\n}\nfmt.Println(best) // 4\n```\nВнутренний цикл не делает способ квадратным: левый край за всё время сдвинется не больше n раз. Сумму не считают заново, а поправляют: вошёл один элемент, вышел другой.\n\nЕсли размер окна задан, ещё проще: прибавляем новый элемент и вычитаем тот, что остался на k позиций позади.\n\n## Бинарный поиск\nГотовый `slices.BinarySearch` вы знаете. Но часто ищут не значение, а **границу**: первый элемент, для которого условие стало верным. До границы всегда «нет», после неё всегда «да».\n```go\na := []int{2, 4, 4, 4, 9, 12}\nlo, hi := 0, len(a) // ответ где-то в отрезке от lo до hi\nfor lo < hi {\n\tmid := lo + (hi-lo)/2\n\tif a[mid] >= 4 {\n\t\thi = mid // mid подходит, но левее может быть ещё\n\t} else {\n\t\tlo = mid + 1 // mid точно не подходит\n\t}\n}\nfmt.Println(lo) // 1\n```\nЭто первая позиция с числом не меньше 4. Если таких нет, ответ будет `len(a)`. Запись `lo + (hi-lo)/2` не переполняется даже для огромных чисел.\n\nВ пакете `sort` тот же поиск уже есть, ему передают условие:\n```go\na := []int{2, 4, 4, 4, 9, 12}\ni := sort.Search(len(a), func(i int) bool { return a[i] >= 5 })\nfmt.Println(i) // 4\n```\n\n### Поиск по ответу\nГраницу ищут не только в срезе. Вопрос «за сколько минут успеем?» тоже устроен так: 5 минут мало, 6 мало, 7 хватит, 8 хватит. Нужно лишь уметь проверить один ответ. Два принтера печатают страницу за 2 и 3 минуты, нужно 8 страниц:\n```go\nneed := 8\nminutes := sort.Search(100, func(t int) bool {\n\treturn t/2+t/3 >= need // столько страниц успеют за t минут\n})\nfmt.Println(minutes) // 10\n```\n\n## Обход графа\n**Граф** — точки (вершины) и связи между ними (рёбра): города и дороги, люди и знакомства, страницы и ссылки. Хранят его списками соседей: `next[3]` — срез вершин, куда можно пройти из третьей.\n\n**Обход в ширину** (BFS) идёт волнами: сначала соседи, затем соседи соседей. Поэтому первая встреча с вершиной даёт кратчайший путь по числу шагов. Нужна очередь:\n```go\nnext := [][]int{{1, 2}, {3}, {3}, {4}, {}}\ndist := []int{0, -1, -1, -1, -1} // -1: ещё не были\nqueue := []int{0}\nfor len(queue) > 0 {\n\tx := queue[0]\n\tqueue = queue[1:]\n\tfor _, y := range next[x] {\n\t\tif dist[y] == -1 {\n\t\t\tdist[y] = dist[x] + 1\n\t\t\tqueue = append(queue, y)\n\t\t}\n\t}\n}\nfmt.Println(dist) // [0 1 1 2 3]\n```\n**Обход в глубину** (DFS) идёт до конца по одной дороге, потом возвращается. Его пишут рекурсией:\n```go\nnext := [][]int{{1}, {0}, {3}, {2}, {}}\nseen := make([]bool, len(next))\nvar visit func(x int)\nvisit = func(x int) {\n\tseen[x] = true\n\tfor _, y := range next[x] {\n\t\tif !seen[y] {\n\t\t\tvisit(y)\n\t\t}\n\t}\n}\ngroups := 0\nfor x := range next {\n\tif !seen[x] {\n\t\tgroups++\n\t\tvisit(x)\n\t}\n}\nfmt.Println(groups) // 3\n```\nОтметка `seen` обязательна: без неё программа будет ходить по кругу вечно. Оба обхода стоят O(вершины + рёбра).\n\nСетка — тоже граф: клетка связана с четырьмя соседями. Список соседей не хранят, а вычисляют сдвигами `{1, 0}, {-1, 0}, {0, 1}, {0, -1}` и проверяют границы.\n\n## Динамическое программирование\n**Динамическое программирование** (ДП) решает большую задачу через ответы для маленьких и запоминает их, чтобы не считать дважды. Нужно ответить на три вопроса:\n- что хранит `dp[i]`;\n- как получить `dp[i]` из предыдущих;\n- чему равны самые первые значения.\n\nСколькими способами подняться на лестницу, если шагать на одну или две ступени? На ступень i приходят с i-1 или с i-2:\n```go\nn := 10\ndp := make([]int, n+1)\ndp[0], dp[1] = 1, 1\nfor i := 2; i <= n; i++ {\n\tdp[i] = dp[i-1] + dp[i-2]\n}\nfmt.Println(dp[n]) // 89\n```\nРекурсия без запоминания сделала бы то же за огромное число вызовов, потому что считала бы одни и те же ступени снова и снова.\n\nИногда состояние описывают два числа, тогда таблица двумерная. Самая длинная общая последовательность букв двух слов: `dp[i][j]` — ответ для первых i букв одного и первых j букв другого.\n```go\na, b := []rune(\"карта\"), []rune(\"каток\")\ndp := make([][]int, len(a)+1)\nfor i := range dp {\n\tdp[i] = make([]int, len(b)+1)\n}\nfor i := 1; i <= len(a); i++ {\n\tfor j := 1; j <= len(b); j++ {\n\t\tif a[i-1] == b[j-1] {\n\t\t\tdp[i][j] = dp[i-1][j-1] + 1\n\t\t} else {\n\t\t\tdp[i][j] = max(dp[i-1][j], dp[i][j-1])\n\t\t}\n\t}\n}\nfmt.Println(dp[len(a)][len(b)]) // 3\n```\nОбщая последовательность здесь «кат». Таблица на единицу больше слов, поэтому строка и столбец с номером 0 означают пустое слово.\n\n## Быстрый ввод и вывод\n`fmt.Scan` и `fmt.Println` читают и пишут маленькими порциями прямо в систему. Для сотен тысяч чисел это секунды. Решение — буфер:\n```go\npackage main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n)\n\nfunc main() {\n\t// Ввод: 3 / 10 20 30\n\tin := bufio.NewReader(os.Stdin)\n\tout := bufio.NewWriter(os.Stdout)\n\tdefer out.Flush() // без этого вывод пропадёт\n\n\tvar n int\n\tfmt.Fscan(in, &n)\n\tsum := 0\n\tfor range n {\n\t\tvar x int\n\t\tfmt.Fscan(in, &x)\n\t\tsum += x\n\t}\n\tfmt.Fprintln(out, sum) // 60\n}\n```\nЕщё быстрее сканер, который сразу делит ввод на слова: `sc.Split(bufio.ScanWords)`, а число получают через `strconv.Atoi(sc.Text())`. Для миллионов чисел берут его.\n\n## Типичные ошибки\n- В бинарном поиске написали `lo = mid`, цикл стал вечным.\n- В BFS отметили вершину при извлечении, а не при добавлении: она попала в очередь много раз.\n- Окно с отрицательными числами: прибавление может уменьшить сумму, и приём не работает.\n- Забыли пустой ввод, один элемент, одинаковые элементы.\n- `make([][]int, n)` создаёт только внешний срез, строки нужно создать отдельно.\n\n## Итоги\n- Ограничения задачи подсказывают нужную сложность.\n- Два указателя и окно превращают O(n²) в O(n).\n- Бинарный поиск находит границу между «нет» и «да», в том числе среди ответов.\n- BFS даёт кратчайший путь по числу шагов, DFS удобен для групп.\n- ДП: смысл ячейки, переход, начальные значения.\n- Для больших данных используйте `bufio` и не забывайте `Flush`.",
  "tasks": [
   {
    "q": "Две температуры хорошо сочетаются, если их разность как можно меньше. Дан отсортированный по возрастанию срез a и отсортированный срез b. Найдите наименьшую разность между числом из a и числом из b. Решите за один проход двумя указателями.\n\n\nВходные данные:\nПервая строка — размеры n и m (от 1 до 100000). Вторая строка — n чисел a, третья — m чисел b. Числа целые от -1000000000 до 1000000000, идут по возрастанию.\n\nВыходные данные:\nОдно целое число — наименьшая разность без знака.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n)\n\nfunc main() {\n\tin := bufio.NewReader(os.Stdin)\n\tvar n, m int\n\tfmt.Fscan(in, &n, &m)\n\ta, b := make([]int, n), make([]int, m)\n\tfor i := range a {\n\t\tfmt.Fscan(in, &a[i])\n\t}\n\tfor i := range b {\n\t\tfmt.Fscan(in, &b[i])\n\t}\n\t// i идёт по a, j идёт по b\n}",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n)\n\nfunc main() {\n\tin := bufio.NewReader(os.Stdin)\n\tvar n, m int\n\tfmt.Fscan(in, &n, &m)\n\ta, b := make([]int, n), make([]int, m)\n\tfor i := range a {\n\t\tfmt.Fscan(in, &a[i])\n\t}\n\tfor i := range b {\n\t\tfmt.Fscan(in, &b[i])\n\t}\n\tbest := 1 << 60\n\tfor i, j := 0, 0; i < n && j < m; {\n\t\tif a[i] < b[j] {\n\t\t\tbest = min(best, b[j]-a[i])\n\t\t\ti++\n\t\t} else {\n\t\t\tbest = min(best, a[i]-b[j])\n\t\t\tj++\n\t\t}\n\t}\n\tfmt.Println(best)\n}",
    "method": "Двигаем указатель на меньшее число: с большими числами другого среза его разность только вырастет, значит, оно больше не нужно. Каждый шаг сдвигает один указатель, всего не больше n + m шагов.",
    "tests": [
     {
      "input": "3 3\n1 10 20\n4 13 40",
      "expected": "3"
     },
     {
      "input": "2 2\n5 8\n5 9",
      "expected": "0"
     },
     {
      "input": "1 1\n-7\n6",
      "expected": "13"
     }
    ]
   },
   {
    "q": "Найдите длину самого длинного куска слова, в котором все буквы разные.\n\n\nВходные данные:\nОдно слово из русских или латинских букв (от 1 до 100000 букв).\n\nВыходные данные:\nДве строки: длина куска и сам кусок. Если таких кусков несколько, выведите самый левый.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n)\n\nfunc main() {\n\tvar word string\n\tfmt.Fscan(bufio.NewReader(os.Stdin), &word)\n\tletters := []rune(word)\n\tlast := map[rune]int{} // где буква встретилась в последний раз\n\tleft, best, from := 0, 0, 0\n\tfor right, r := range letters {\n\t\tif i, ok := last[r]; ok && i >= left {\n\t\t\tleft = i + 1\n\t\t}\n\t\tlast[r] = right\n\t\tif size := right - left + 1; size > best {\n\t\t\tbest, from = size, left\n\t\t}\n\t}\n\tfmt.Println(best)\n\tfmt.Println(string(letters[from : from+best]))\n}",
    "method": "Запоминаем последнее место каждой буквы. Если буква уже есть в окне, левый край сразу прыгает за неё. Проверка i >= left нужна: старая встреча буквы левее окна не мешает. Сравнение строгое, поэтому остаётся самый левый ответ.",
    "tests": [
     {
      "input": "молоко",
      "expected": "3\nмол"
     },
     {
      "input": "ааа",
      "expected": "1\nа"
     },
     {
      "input": "abcadbe",
      "expected": "5\ncadbe"
     }
    ]
   },
   {
    "q": "Дан отсортированный срез. Для каждого запроса x посчитайте, сколько раз x встречается. Напишите свой бинарный поиск границы, запросов много.\n\n\nВходные данные:\nПервая строка — n и q (от 1 до 100000). Вторая строка — n целых чисел по возрастанию, возможны повторы. Третья строка — q целых чисел — запросы. Все числа от -1000000 до 1000000.\n\nВыходные данные:\nq чисел через пробел в одной строке.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\n// lower возвращает первую позицию с числом не меньше x.\nfunc lower(a []int, x int) int {\n\tlo, hi := 0, len(a)\n\tfor lo < hi {\n\t\tmid := lo + (hi-lo)/2\n\t\tif a[mid] >= x {\n\t\t\thi = mid\n\t\t} else {\n\t\t\tlo = mid + 1\n\t\t}\n\t}\n\treturn lo\n}\n\nfunc main() {\n\tin := bufio.NewReader(os.Stdin)\n\tvar n, q int\n\tfmt.Fscan(in, &n, &q)\n\ta := make([]int, n)\n\tfor i := range a {\n\t\tfmt.Fscan(in, &a[i])\n\t}\n\tanswers := make([]string, q)\n\tfor i := range answers {\n\t\tvar x int\n\t\tfmt.Fscan(in, &x)\n\t\tanswers[i] = fmt.Sprint(lower(a, x+1) - lower(a, x))\n\t}\n\tfmt.Println(strings.Join(answers, \" \"))\n}",
    "method": "Одинаковые числа лежат подряд: от первого числа не меньше x до первого числа не меньше x+1. Разность границ и есть количество. Если числа нет, обе границы совпадают, и получается ноль без отдельной проверки.",
    "tests": [
     {
      "input": "6 3\n2 4 4 4 9 12\n4 5 12",
      "expected": "3 0 1"
     },
     {
      "input": "1 2\n7\n7 8",
      "expected": "1 0"
     },
     {
      "input": "5 2\n-3 -3 0 0 0\n-3 -100",
      "expected": "2 0"
     }
    ]
   },
   {
    "q": "Посылки грузят на машину строго по порядку, за один рейс можно взять несколько подряд идущих. Найдите наименьшую грузоподъёмность, при которой всё увезут не больше чем за d рейсов.\n\n\nВходные данные:\nПервая строка — число посылок n (от 1 до 100000) и число рейсов d (от 1 до n). Вторая строка — n целых чисел — веса (от 1 до 10000).\n\nВыходные данные:\nОдно целое число — наименьшая грузоподъёмность.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"slices\"\n)\n\n// trips считает рейсы при грузоподъёмности limit.\nfunc trips(weights []int, limit int) int {\n\tcount, load := 1, 0\n\tfor _, w := range weights {\n\t\tif load+w > limit {\n\t\t\tcount++\n\t\t\tload = 0\n\t\t}\n\t\tload += w\n\t}\n\treturn count\n}\n\nfunc main() {\n\tin := bufio.NewReader(os.Stdin)\n\tvar n, d int\n\tfmt.Fscan(in, &n, &d)\n\tweights := make([]int, n)\n\ttotal := 0\n\tfor i := range weights {\n\t\tfmt.Fscan(in, &weights[i])\n\t\ttotal += weights[i]\n\t}\n\tlo, hi := slices.Max(weights), total\n\tfor lo < hi {\n\t\tmid := lo + (hi-lo)/2\n\t\tif trips(weights, mid) <= d {\n\t\t\thi = mid\n\t\t} else {\n\t\t\tlo = mid + 1\n\t\t}\n\t}\n\tfmt.Println(lo)\n}",
    "method": "Чем больше машина, тем меньше рейсов, поэтому среди ответов есть граница между «не успеем» и «успеем». Проверка одного ответа — один проход. Меньше самой тяжёлой посылки брать нельзя, а общего веса точно хватит на один рейс: это края поиска.",
    "tests": [
     {
      "input": "5 2\n1 2 3 4 5",
      "expected": "9"
     },
     {
      "input": "3 3\n5 1 8",
      "expected": "8"
     },
     {
      "input": "4 1\n10 20 30 40",
      "expected": "100"
     }
    ]
   },
   {
    "q": "Найдите кратчайший путь в лабиринте от S до F. Ходить можно вверх, вниз, влево и вправо по свободным клеткам.\n\n\nВходные данные:\nПервая строка — высота h и ширина w (от 1 до 200). Далее h строк по w знаков: точка — свободно, # — стена, S — старт, F — финиш.\n\nВыходные данные:\nЧисло шагов или -1, если пройти нельзя.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n)\n\ntype Cell struct{ row, col int }\n\nfunc main() {\n\tin := bufio.NewReader(os.Stdin)\n\tvar h, w int\n\tfmt.Fscan(in, &h, &w)\n\tmaze := make([]string, h)\n\tvar start, finish Cell\n\tfor r := range maze {\n\t\tfmt.Fscan(in, &maze[r])\n\t\tfor c := range maze[r] {\n\t\t\tswitch maze[r][c] {\n\t\t\tcase 'S':\n\t\t\t\tstart = Cell{r, c}\n\t\t\tcase 'F':\n\t\t\t\tfinish = Cell{r, c}\n\t\t\t}\n\t\t}\n\t}\n\tdist := map[Cell]int{start: 0}\n\tqueue := []Cell{start}\n\tfor len(queue) > 0 {\n\t\tx := queue[0]\n\t\tqueue = queue[1:]\n\t\tfor _, d := range []Cell{{1, 0}, {-1, 0}, {0, 1}, {0, -1}} {\n\t\t\ty := Cell{x.row + d.row, x.col + d.col}\n\t\t\tif y.row < 0 || y.row >= h || y.col < 0 || y.col >= w || maze[y.row][y.col] == '#' {\n\t\t\t\tcontinue\n\t\t\t}\n\t\t\tif _, seen := dist[y]; !seen {\n\t\t\t\tdist[y] = dist[x] + 1\n\t\t\t\tqueue = append(queue, y)\n\t\t\t}\n\t\t}\n\t}\n\tif steps, ok := dist[finish]; ok {\n\t\tfmt.Println(steps)\n\t} else {\n\t\tfmt.Println(-1)\n\t}\n}",
    "method": "Обход в ширину открывает клетки по возрастанию расстояния, поэтому первое найденное расстояние — кратчайшее. Структура Cell сравнимая и может быть ключом map. Границы проверяем до обращения к клетке, иначе будет паника.",
    "tests": [
     {
      "input": "3 4\nS..#\n.#..\n...F",
      "expected": "5"
     },
     {
      "input": "2 2\nS#\n#F",
      "expected": "-1"
     },
     {
      "input": "1 5\nF...S",
      "expected": "4"
     }
    ]
   },
   {
    "q": "Сеть состоит из компьютеров и кабелей между ними. Найдите, на сколько отдельных частей она распалась и сколько компьютеров в самой большой части.\n\n\nВходные данные:\nПервая строка — число компьютеров n (от 1 до 10000) и кабелей m (от 0 до 50000). Далее m строк по два номера (от 1 до n).\n\nВыходные данные:\nДва числа через пробел: количество частей и размер самой большой.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n)\n\nfunc main() {\n\tin := bufio.NewReader(os.Stdin)\n\tvar n, m int\n\tfmt.Fscan(in, &n, &m)\n\tnext := make([][]int, n+1)\n\tfor range m {\n\t\tvar a, b int\n\t\tfmt.Fscan(in, &a, &b)\n\t\tnext[a] = append(next[a], b)\n\t\tnext[b] = append(next[b], a)\n\t}\n\tseen := make([]bool, n+1)\n\tvar visit func(x int) int\n\tvisit = func(x int) int {\n\t\tseen[x] = true\n\t\tsize := 1\n\t\tfor _, y := range next[x] {\n\t\t\tif !seen[y] {\n\t\t\t\tsize += visit(y)\n\t\t\t}\n\t\t}\n\t\treturn size\n\t}\n\tparts, largest := 0, 0\n\tfor x := 1; x <= n; x++ {\n\t\tif !seen[x] {\n\t\t\tparts++\n\t\t\tlargest = max(largest, visit(x))\n\t\t}\n\t}\n\tfmt.Println(parts, largest)\n}",
    "method": "Кабель работает в обе стороны, поэтому связь записываем дважды. Один запуск visit обходит целую часть и возвращает её размер. Новый запуск из непосещённого компьютера означает новую часть. Компьютер без кабелей — тоже часть.",
    "tests": [
     {
      "input": "5 3\n1 2\n2 3\n4 5",
      "expected": "2 3"
     },
     {
      "input": "4 0",
      "expected": "4 1"
     },
     {
      "input": "3 3\n1 2\n2 3\n3 1",
      "expected": "1 3"
     }
    ]
   },
   {
    "q": "Курс состоит из тем, и некоторые нужно пройти раньше других. Составьте порядок изучения. Если доступно несколько тем, берите тему с наименьшим номером.\n\n\nВходные данные:\nПервая строка — число тем n (от 1 до 1000) и условий m (от 0 до 10000). Далее m строк «a b»: тему a нужно пройти раньше темы b. Условия не повторяются.\n\nВыходные данные:\nНомера тем через пробел. Если условия противоречат друг другу, выведите слово impossible.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\nfunc main() {\n\tin := bufio.NewReader(os.Stdin)\n\tvar n, m int\n\tfmt.Fscan(in, &n, &m)\n\tnext := make([][]int, n+1)\n\tneed := make([]int, n+1) // сколько тем ещё мешает\n\tfor range m {\n\t\tvar a, b int\n\t\tfmt.Fscan(in, &a, &b)\n\t\tnext[a] = append(next[a], b)\n\t\tneed[b]++\n\t}\n\tdone := make([]bool, n+1)\n\tvar order []string\n\tfor range n {\n\t\tx := 1\n\t\tfor x <= n && (done[x] || need[x] > 0) {\n\t\t\tx++\n\t\t}\n\t\tif x > n {\n\t\t\tfmt.Println(\"impossible\")\n\t\t\treturn\n\t\t}\n\t\tdone[x] = true\n\t\torder = append(order, fmt.Sprint(x))\n\t\tfor _, y := range next[x] {\n\t\t\tneed[y]--\n\t\t}\n\t}\n\tfmt.Println(strings.Join(order, \" \"))\n}",
    "method": "Это топологическая сортировка. Берём тему, которой уже ничто не мешает, и уменьшаем счётчики у зависимых от неё. Если свободных тем нет, а непройденные остались, условия образуют круг. Поиск минимума простым перебором даёт O(n²), для тысячи тем этого достаточно; для больших n берут кучу container/heap.",
    "tests": [
     {
      "input": "4 3\n3 1\n1 2\n4 2",
      "expected": "3 1 4 2"
     },
     {
      "input": "2 2\n1 2\n2 1",
      "expected": "impossible"
     },
     {
      "input": "3 0",
      "expected": "1 2 3"
     }
    ]
   },
   {
    "q": "Наберите сумму наименьшим числом монет. Монет каждого вида сколько угодно.\n\n\nВходные данные:\nПервая строка — сумма s (от 1 до 10000) и число видов монет k (от 1 до 20). Вторая строка — k разных целых чисел — достоинства (от 1 до 10000).\n\nВыходные данные:\nНаименьшее число монет или -1, если сумму набрать нельзя.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tvar s, k int\n\tfmt.Scan(&s, &k)\n\tcoins := make([]int, k)\n\tfor i := range coins {\n\t\tfmt.Scan(&coins[i])\n\t}\n\tconst inf = 1 << 30\n\tdp := make([]int, s+1) // dp[x] — сколько монет нужно для суммы x\n\tfor x := 1; x <= s; x++ {\n\t\tdp[x] = inf\n\t\tfor _, c := range coins {\n\t\t\tif c <= x {\n\t\t\t\tdp[x] = min(dp[x], dp[x-c]+1)\n\t\t\t}\n\t\t}\n\t}\n\tif dp[s] >= inf {\n\t\tfmt.Println(-1)\n\t} else {\n\t\tfmt.Println(dp[s])\n\t}\n}",
    "method": "Последней может быть любая монета c, до неё была сумма x-c с известным ответом. Берём лучший вариант. Брать каждый раз самую крупную монету нельзя: для 6 монетами 1, 3, 4 это даст 4+1+1, а лучше 3+3. Число inf обозначает «набрать нельзя».",
    "tests": [
     {
      "input": "6 3\n1 3 4",
      "expected": "2"
     },
     {
      "input": "7 2\n2 4",
      "expected": "-1"
     },
     {
      "input": "100 4\n1 5 10 50",
      "expected": "2"
     }
    ]
   },
   {
    "q": "Магазин хранит продажи по дням. Нужно быстро отвечать на запросы: сколько продано с дня l по день r. Запросов очень много, поэтому суммы посчитайте заранее: p[i] — сумма первых i дней. Используйте быстрый ввод и вывод.\n\n\nВходные данные:\nПервая строка — число дней n и запросов q (от 1 до 200000). Вторая строка — n целых чисел (от -1000 до 1000, возврат — это минус). Далее q строк по два числа l и r (1 ≤ l ≤ r ≤ n).\n\nВыходные данные:\nq строк — ответы на запросы.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strconv\"\n)\n\nfunc main() {\n\tsc := bufio.NewScanner(os.Stdin)\n\tsc.Split(bufio.ScanWords)\n\tout := bufio.NewWriter(os.Stdout)\n\tdefer out.Flush()\n\tread := func() int {\n\t\tsc.Scan()\n\t\tx, _ := strconv.Atoi(sc.Text())\n\t\treturn x\n\t}\n\tn, q := read(), read()\n\tp := make([]int, n+1)\n\tfor i := 1; i <= n; i++ {\n\t\tp[i] = p[i-1] + read()\n\t}\n\tfor range q {\n\t\tl, r := read(), read()\n\t\tfmt.Fprintln(out, p[r]-p[l-1])\n\t}\n}",
    "method": "Сумма с l по r — это сумма первых r дней минус сумма первых l-1 дней. Каждый ответ получается одним вычитанием. Такой приём называют префиксными суммами. Нулевой элемент p избавляет от особого случая l = 1.",
    "tests": [
     {
      "input": "5 3\n10 -2 3 7 1\n1 5\n2 3\n4 4",
      "expected": "19\n1\n7"
     },
     {
      "input": "1 1\n5\n1 1",
      "expected": "5"
     },
     {
      "input": "3 2\n-1 -2 -3\n1 3\n2 2",
      "expected": "-6\n-2"
     }
    ]
   },
   {
    "q": "Поиск должен прощать опечатки. Расстояние между словами — наименьшее число правок, которые превращают одно слово в другое. Правка: вставить букву, удалить букву или заменить букву. Найдите в словаре слово, ближайшее к запросу.\n\n\nВходные данные:\nПервая строка — запрос и число слов n (от 1 до 100) через пробел. Вторая строка — n слов через пробел. Слова из русских или латинских букв, не длиннее 50.\n\nВыходные данные:\nБлижайшее слово и расстояние через пробел. При равенстве — слово, которое стоит раньше.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc distance(s, t string) int {\n\ta, b := []rune(s), []rune(t)\n\tdp := make([][]int, len(a)+1)\n\tfor i := range dp {\n\t\tdp[i] = make([]int, len(b)+1)\n\t\tdp[i][0] = i // удалить все буквы\n\t}\n\tfor j := range dp[0] {\n\t\tdp[0][j] = j // вставить все буквы\n\t}\n\tfor i := 1; i <= len(a); i++ {\n\t\tfor j := 1; j <= len(b); j++ {\n\t\t\tchange := dp[i-1][j-1]\n\t\t\tif a[i-1] != b[j-1] {\n\t\t\t\tchange++\n\t\t\t}\n\t\t\tdp[i][j] = min(change, dp[i-1][j]+1, dp[i][j-1]+1)\n\t\t}\n\t}\n\treturn dp[len(a)][len(b)]\n}\n\nfunc main() {\n\tvar query string\n\tvar n int\n\tfmt.Scan(&query, &n)\n\tbest, answer := 1<<30, \"\"\n\tfor range n {\n\t\tvar word string\n\t\tfmt.Scan(&word)\n\t\tif d := distance(query, word); d < best {\n\t\t\tbest, answer = d, word\n\t\t}\n\t}\n\tfmt.Println(answer, best)\n}",
    "method": "Ячейка dp[i][j] — правки для первых i букв запроса и первых j букв слова. Последнее действие — замена (или совпадение), удаление либо вставка, берём самое дешёвое. Работаем с рунами, иначе одна русская буква считалась бы двумя. Это расстояние Левенштейна, на нём построены подсказки «возможно, вы имели в виду».",
    "tests": [
     {
      "input": "малоко 3\nмолот молоко масло",
      "expected": "молоко 1"
     },
     {
      "input": "go 2\nc rust",
      "expected": "c 2"
     },
     {
      "input": "кот 3\nкит крот кот",
      "expected": "кот 0"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Какая сложность у бинарного поиска?",
    "o": [
     "O(log n)",
     "O(1)",
     "O(n)",
     "O(n log n)"
    ],
    "a": 0,
    "e": "Каждый шаг отбрасывает половину оставшихся элементов."
   },
   {
    "q": "Какое условие нужно для поиска пары с заданной суммой двумя указателями с разных концов?",
    "o": [
     "Срез отсортирован",
     "Все числа различны",
     "Длина среза чётная",
     "Все числа положительны"
    ],
    "a": 0,
    "e": "Только в отсортированном срезе понятно, какой указатель двигать."
   },
   {
    "q": "Почему окно с внутренним циклом всё равно работает за O(n)?",
    "o": [
     "Внутренний цикл выполняется один раз",
     "Go сам ускоряет вложенные циклы",
     "Окно всегда имеет постоянный размер",
     "Левый край сдвигается всего не больше n раз"
    ],
    "a": 3,
    "e": "Каждый элемент один раз входит в окно и не больше одного раза выходит."
   },
   {
    "q": "Бинарный поиск ищет первый подходящий элемент. a[mid] подходит. Что делать?",
    "o": [
     "lo = mid + 1",
     "lo = mid",
     "hi = mid",
     "Сразу вернуть mid"
    ],
    "a": 2,
    "e": "Элемент mid остаётся возможным ответом, но левее может быть ещё один подходящий."
   },
   {
    "q": "Какой обход даёт кратчайший путь по числу шагов?",
    "o": [
     "Обход в глубину",
     "Обход в ширину",
     "Любой из двух",
     "Ни один из двух"
    ],
    "a": 1,
    "e": "Обход в ширину открывает вершины по возрастанию расстояния."
   },
   {
    "q": "Когда в обходе в ширину отмечать вершину посещённой?",
    "o": [
     "При добавлении в очередь",
     "После окончания обхода",
     "При извлечении из очереди",
     "Отмечать не нужно"
    ],
    "a": 0,
    "e": "Иначе одна вершина попадёт в очередь много раз."
   },
   {
    "q": "С чего начинают решение через динамическое программирование?",
    "o": [
     "С определения, что хранит ячейка dp",
     "С сортировки данных",
     "С выбора размера буфера",
     "С замены рекурсии горутинами"
    ],
    "a": 0,
    "e": "Когда смысл ячейки ясен, можно записать переход и начальные значения."
   },
   {
    "q": "n = 200000. Какой способ точно не успеет за секунду?",
    "o": [
     "O(n²)",
     "O(n)",
     "O(n log n)",
     "O(log n)"
    ],
    "a": 0,
    "e": "Это 40 миллиардов шагов, а за секунду выполняются примерно сотни миллионов."
   },
   {
    "q": "Программа с bufio.NewWriter ничего не напечатала. В чём вероятная причина?",
    "o": [
     "Не хватило памяти",
     "Нужно было использовать fmt.Scan",
     "Буфер слишком велик для чисел",
     "Забыли вызвать Flush"
    ],
    "a": 3,
    "e": "Данные остались в буфере. Обычно сразу после создания пишут defer out.Flush()."
   },
   {
    "q": "Почему жадный выбор самой крупной монеты не всегда верен?",
    "o": [
     "Он может дать больше монет, чем нужно",
     "Крупных монет может не хватить",
     "Он работает слишком медленно",
     "Он требует отсортированной суммы"
    ],
    "a": 0,
    "e": "Для 6 монетами 1, 3, 4 жадный способ берёт 4+1+1, а лучший ответ — 3+3."
   }
  ]
 }
]);
