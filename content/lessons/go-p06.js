addLessons("go", [
 {
  "id": "go-4-5",
  "body": "## Зачем нужны паттерны\nГорутины, каналы, `select` и замки — это кирпичи. Из них снова и снова собирают одни и те же конструкции: обработать тысячу заданий десятью работниками, провести данные через несколько шагов, не перегрузить чужой сервер. Такие проверенные конструкции называют **паттернами**. Зная их, вы не изобретаете решение каждый раз и не повторяете чужих ошибок.\n\nГлавные вопросы к любой конкурентной программе такие:\n- сколько горутин может работать одновременно;\n- кто закрывает каждый канал;\n- как узнать, что всё закончено;\n- что произойдёт при ошибке или отмене.\n\n## Пул воркеров\nЗапустить по горутине на каждое из миллиона заданий можно, но не всегда разумно: если каждая откроет файл или соединение, ресурсы кончатся. **Пул воркеров** — это ограниченное число горутин-работников, которые берут задания из общего канала.\n```go\npackage main\n\nimport (\n\t\"fmt\"\n\t\"sync\"\n)\n\nfunc main() {\n\tjobs := make(chan int)\n\tresults := make(chan int)\n\n\tvar wg sync.WaitGroup\n\tfor range 3 { // три воркера\n\t\twg.Go(func() {\n\t\t\tfor n := range jobs { // берём задания, пока канал не закрыт\n\t\t\t\tresults <- n * n\n\t\t\t}\n\t\t})\n\t}\n\tgo func() { // отправляем задания\n\t\tfor n := 1; n <= 5; n++ {\n\t\t\tjobs <- n\n\t\t}\n\t\tclose(jobs)\n\t}()\n\tgo func() { // ждём воркеров и закрываем результаты\n\t\twg.Wait()\n\t\tclose(results)\n\t}()\n\n\tsum := 0\n\tfor r := range results {\n\t\tsum += r\n\t}\n\tfmt.Println(sum) // 55\n}\n```\nРазберём роли. Отправитель закрывает `jobs`, и циклы `range` у воркеров заканчиваются. Последним закрывается `results`, но сделать это может только тот, кто дождался **всех** воркеров. Поэтому `wg.Wait()` стоит в отдельной горутине: если вызвать его в `main` до чтения, воркеры застрянут на отправке результатов, а `main` — на ожидании.\n\n### Порядок результатов\nКто закончит первым, заранее неизвестно, поэтому результаты приходят вперемешку. Если порядок важен, вместе с заданием передают его номер и кладут ответ в срез по этому номеру:\n```go\nwords := []string{\"go\", \"канал\", \"пул\"}\nlengths := make([]int, len(words))\njobs := make(chan int) // номера заданий\nvar wg sync.WaitGroup\nfor range 2 {\n\twg.Go(func() {\n\t\tfor i := range jobs {\n\t\t\tlengths[i] = len([]rune(words[i]))\n\t\t}\n\t})\n}\nfor i := range words {\n\tjobs <- i\n}\nclose(jobs)\nwg.Wait()\nfmt.Println(lengths) // [2 5 3]\n```\n\n> Сколько воркеров брать? Для вычислений — около числа ядер, его даёт runtime.NumCPU(). Для ожидания сети или диска можно больше, точное число подбирают измерением.\n\n## Конвейер\n**Конвейер** (pipeline) — цепочка этапов, где каждый получает данные из одного канала и отправляет в следующий. Как на заводе: один режет, второй красит, третий упаковывает, и все работают одновременно. Каждый этап — функция, которая принимает канал для чтения и возвращает новый канал:\n```go\npackage main\n\nimport \"fmt\"\n\nfunc generate(n int) <-chan int {\n\tout := make(chan int)\n\tgo func() {\n\t\tdefer close(out)\n\t\tfor i := 1; i <= n; i++ {\n\t\t\tout <- i\n\t\t}\n\t}()\n\treturn out\n}\n\nfunc square(in <-chan int) <-chan int {\n\tout := make(chan int)\n\tgo func() {\n\t\tdefer close(out)\n\t\tfor v := range in {\n\t\t\tout <- v * v\n\t\t}\n\t}()\n\treturn out\n}\n\nfunc main() {\n\tfor v := range square(generate(4)) {\n\t\tfmt.Println(v) // 1, затем 4, 9 и 16\n\t}\n}\n```\nПравило одно: **каждый этап закрывает свой выходной канал**. Тогда закрытие проходит по цепочке само. Если на каждом этапе одна горутина, порядок данных сохраняется.\n\n### Отмена конвейера\nЕсли читатель уйдёт раньше времени, предыдущий этап навсегда застрянет на отправке: это утечка горутины. Поэтому этапам передают контекст, а каждую отправку делают через `select`:\n```go\npackage main\n\nimport (\n\t\"context\"\n\t\"fmt\"\n)\n\nfunc numbers(ctx context.Context) <-chan int {\n\tout := make(chan int)\n\tgo func() {\n\t\tdefer close(out)\n\t\tfor i := 1; ; i++ {\n\t\t\tselect {\n\t\t\tcase out <- i:\n\t\t\tcase <-ctx.Done():\n\t\t\t\treturn // читателя больше нет\n\t\t\t}\n\t\t}\n\t}()\n\treturn out\n}\n\nfunc main() {\n\tctx, cancel := context.WithCancel(context.Background())\n\tdefer cancel()\n\tfor v := range numbers(ctx) {\n\t\tif v > 3 {\n\t\t\tbreak\n\t\t}\n\t\tfmt.Print(v, \" \") // 1 2 3\n\t}\n}\n```\n\n## Fan-out и fan-in\nЕсли один этап конвейера медленный, его запускают в нескольких экземплярах, которые читают один канал. Это **fan-out** — «веер на выход». Обратное действие, слияние нескольких каналов в один, называется **fan-in**:\n```go\npackage main\n\nimport (\n\t\"fmt\"\n\t\"sync\"\n)\n\nfunc merge(inputs ...<-chan int) <-chan int {\n\tout := make(chan int)\n\tvar wg sync.WaitGroup\n\tfor _, in := range inputs {\n\t\twg.Go(func() {\n\t\t\tfor v := range in {\n\t\t\t\tout <- v\n\t\t\t}\n\t\t})\n\t}\n\tgo func() {\n\t\twg.Wait()\n\t\tclose(out)\n\t}()\n\treturn out\n}\n\nfunc source(values ...int) <-chan int {\n\tout := make(chan int)\n\tgo func() {\n\t\tdefer close(out)\n\t\tfor _, v := range values {\n\t\t\tout <- v\n\t\t}\n\t}()\n\treturn out\n}\n\nfunc main() {\n\ttotal := 0\n\tfor v := range merge(source(1, 2), source(10, 20), source(100)) {\n\t\ttotal += v\n\t}\n\tfmt.Println(total) // 133\n}\n```\nПул воркеров — это тоже fan-out и fan-in: много горутин читают один канал и пишут в один канал.\n\n## Семафор\n**Семафор** ограничивает, сколько горутин одновременно делают что-то одно. Представьте парковку на три места: въехал — место занято, выехал — свободно. В Go семафор — это буферизированный канал, где ёмкость равна числу мест:\n```go\nsem := make(chan struct{}, 2) // два места\nvar wg sync.WaitGroup\nvar done atomic.Int64\nfor range 6 {\n\twg.Go(func() {\n\t\tsem <- struct{}{}        // занять место или ждать\n\t\tdefer func() { <-sem }() // освободить\n\t\ttime.Sleep(5 * time.Millisecond)\n\t\tdone.Add(1)\n\t})\n}\nwg.Wait()\nfmt.Println(done.Load()) // 6\n```\nПустая структура `struct{}` не занимает памяти, важен сам факт отправки. Отличие от пула: горутин создаётся столько, сколько заданий, но работают одновременно только две. Семафор проще, пул экономнее, когда заданий очень много.\n\n## errgroup: группа с ошибками\n`WaitGroup` не умеет сообщать об ошибках. Для этого есть пакет `golang.org/x/sync/errgroup`. Он не входит в стандартную библиотеку, но его ведёт команда Go, и он встречается почти в каждом проекте. Устанавливают его командой `go get golang.org/x/sync/errgroup`.\n```text\nfunc checkAll(ctx context.Context, urls []string) error {\n\tg, ctx := errgroup.WithContext(ctx)\n\tg.SetLimit(5) // не больше пяти горутин одновременно\n\tfor _, url := range urls {\n\t\tg.Go(func() error {\n\t\t\treturn check(ctx, url)\n\t\t})\n\t}\n\treturn g.Wait() // ждёт всех и возвращает первую ошибку\n}\n```\nПри первой ошибке группа отменяет контекст, и остальные задания, если они следят за `ctx.Done()`, быстро завершаются. Чтобы понять устройство, напишем маленькую копию:\n```go\npackage main\n\nimport (\n\t\"context\"\n\t\"errors\"\n\t\"fmt\"\n\t\"sync\"\n)\n\ntype Group struct {\n\twg     sync.WaitGroup\n\tonce   sync.Once\n\tcancel context.CancelFunc\n\terr    error\n}\n\nfunc (g *Group) Go(f func() error) {\n\tg.wg.Go(func() {\n\t\tif err := f(); err != nil {\n\t\t\tg.once.Do(func() { // запоминаем только первую ошибку\n\t\t\t\tg.err = err\n\t\t\t\tg.cancel()\n\t\t\t})\n\t\t}\n\t})\n}\n\nfunc (g *Group) Wait() error {\n\tg.wg.Wait()\n\tg.cancel()\n\treturn g.err\n}\n\nfunc main() {\n\tctx, cancel := context.WithCancel(context.Background())\n\tg := &Group{cancel: cancel}\n\tg.Go(func() error { return errors.New(\"сервер не отвечает\") })\n\tg.Go(func() error {\n\t\t<-ctx.Done() // долгая работа, которую отменили\n\t\treturn ctx.Err()\n\t})\n\tfmt.Println(g.Wait()) // сервер не отвечает\n}\n```\n\n## Ограничение частоты\nСемафор ограничивает число **одновременных** действий, а чужие сервисы обычно ограничивают число действий **в секунду**. Самый простой ограничитель — тикер: одно действие на один тик.\n```go\ntick := time.NewTicker(10 * time.Millisecond)\ndefer tick.Stop()\nfor i := range 3 {\n\t<-tick.C // ждём своей очереди\n\tfmt.Println(\"запрос\", i+1) // запрос 1, затем запрос 2 и запрос 3\n}\n```\nБолее гибкий способ — **ведро с жетонами** (token bucket). В ведро через равные промежутки падают жетоны, лишние не помещаются. Каждое действие забирает один жетон, а если ведро пусто — ждёт или получает отказ. Так после затишья можно сделать короткую серию действий подряд, но средняя скорость останется ограниченной. Готовая реализация — пакет `golang.org/x/time/rate`:\n```text\nlimiter := rate.NewLimiter(10, 3) // 10 событий в секунду, ведро на 3 жетона\nif err := limiter.Wait(ctx); err != nil {\n\treturn err // контекст отменён, пока мы ждали\n}\n```\n\n## Корректное завершение\nКогда сервис обновляют, операционная система посылает ему сигнал SIGTERM, а при нажатии Ctrl+C — SIGINT. Если просто умереть, пропадут начатые задания. **Корректное завершение** (graceful shutdown) проходит в три шага:\n- перестать принимать новые задания;\n- дать закончить начатые;\n- закрыть файлы и соединения, но не ждать дольше заданного срока.\n\nСигнал превращают в отмену контекста:\n```text\nctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)\ndefer stop()\n<-ctx.Done() // ждём сигнала, затем останавливаем приём заданий\n```\nА ждать с ограничением по времени помогает канал, который закрывается по окончании работы:\n```go\nvar wg sync.WaitGroup\nwg.Go(func() { time.Sleep(10 * time.Millisecond) }) // последнее задание\n\ndone := make(chan struct{})\ngo func() {\n\twg.Wait()\n\tclose(done)\n}()\nselect {\ncase <-done:\n\tfmt.Println(\"всё завершено\") // всё завершено\ncase <-time.After(2 * time.Second):\n\tfmt.Println(\"не дождались, выходим\")\n}\n```\n\n## Типичные ошибки\n- Канал закрывает получатель или несколько горутин сразу: повторный `close` вызывает панику. Закрывает тот, кто отправляет, и только один раз.\n- `wg.Wait()` вызван в той же горутине, которая должна читать результаты: программа замирает.\n- Читатель вышел из цикла, а отправитель остался ждать: нужна отмена через контекст.\n- Число горутин зависит от данных пользователя и ничем не ограничено.\n\n## Итоги\n- Пул воркеров: несколько горутин читают общий канал заданий.\n- Конвейер: этапы соединены каналами, каждый закрывает свой выход.\n- Fan-out раздаёт работу, fan-in собирает результаты в один канал.\n- Семафор на буферизированном канале ограничивает одновременность.\n- `errgroup` ждёт горутины, возвращает первую ошибку и отменяет остальных.\n- Частоту ограничивают тикером или ведром с жетонами.\n- При остановке: не принимать новое, закончить начатое, не ждать вечно.",
  "tasks": [
   {
    "q": "Напишите пул из w воркеров, который возводит числа в куб. Результаты сохраните в срез по номеру задания, чтобы порядок вывода совпал с порядком ввода.\n\nВходные данные:\nВ первой строке два целых числа: w — воркеров (от 1 до 10) и n — чисел (от 1 до 100). Во второй строке n целых чисел (от -1000 до 1000).\n\nВыходные данные:\nn строк — кубы чисел в порядке ввода.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"sync\"\n)\n\nfunc main() {\n\tvar w, n int\n\tfmt.Scan(&w, &n)\n\tnums := make([]int, n)\n\tfor i := range nums {\n\t\tfmt.Scan(&nums[i])\n\t}\n\tcubes := make([]int, n)\n\tjobs := make(chan int) // номера заданий\n\tvar wg sync.WaitGroup\n\t// запустите w воркеров\n\t// отправьте номера, закройте канал, дождитесь воркеров\n\tfor _, c := range cubes {\n\t\tfmt.Println(c)\n\t}\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"sync\"\n)\n\nfunc main() {\n\tvar w, n int\n\tfmt.Scan(&w, &n)\n\tnums := make([]int, n)\n\tfor i := range nums {\n\t\tfmt.Scan(&nums[i])\n\t}\n\tcubes := make([]int, n)\n\tjobs := make(chan int)\n\tvar wg sync.WaitGroup\n\tfor range w {\n\t\twg.Go(func() {\n\t\t\tfor i := range jobs {\n\t\t\t\tcubes[i] = nums[i] * nums[i] * nums[i]\n\t\t\t}\n\t\t})\n\t}\n\tfor i := range nums {\n\t\tjobs <- i\n\t}\n\tclose(jobs)\n\twg.Wait()\n\tfor _, c := range cubes {\n\t\tfmt.Println(c)\n\t}\n}",
    "method": "По каналу идут номера, а не сами числа: зная номер, воркер кладёт ответ на нужное место. Каждый элемент среза пишет только одна горутина, поэтому замок не нужен. После close циклы воркеров заканчиваются, и Wait возвращает управление.",
    "tests": [
     {
      "input": "3 4\n1 2 3 4",
      "expected": "1\n8\n27\n64"
     },
     {
      "input": "1 2\n-5 0",
      "expected": "-125\n0"
     },
     {
      "input": "10 3\n10 9 1000",
      "expected": "1000\n729\n1000000000"
     }
    ]
   },
   {
    "q": "Постройте конвейер из трёх этапов. Первый отправляет числа из ввода, второй пропускает только положительные, третий удваивает. В конце напечатайте всё, что вышло из конвейера, и сумму.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Во второй строке n целых чисел (от -1000 до 1000).\n\nВыходные данные:\nСначала удвоенные положительные числа в порядке ввода, каждое в своей строке. Затем строка «сумма: s».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc source(nums []int) <-chan int {\n\tout := make(chan int)\n\tgo func() {\n\t\tdefer close(out)\n\t\tfor _, v := range nums {\n\t\t\tout <- v\n\t\t}\n\t}()\n\treturn out\n}\n\nfunc positive(in <-chan int) <-chan int {\n\tout := make(chan int)\n\tgo func() {\n\t\tdefer close(out)\n\t\tfor v := range in {\n\t\t\tif v > 0 {\n\t\t\t\tout <- v\n\t\t\t}\n\t\t}\n\t}()\n\treturn out\n}\n\nfunc double(in <-chan int) <-chan int {\n\tout := make(chan int)\n\tgo func() {\n\t\tdefer close(out)\n\t\tfor v := range in {\n\t\t\tout <- v * 2\n\t\t}\n\t}()\n\treturn out\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tnums := make([]int, n)\n\tfor i := range nums {\n\t\tfmt.Scan(&nums[i])\n\t}\n\tsum := 0\n\tfor v := range double(positive(source(nums))) {\n\t\tfmt.Println(v)\n\t\tsum += v\n\t}\n\tfmt.Println(\"сумма:\", sum)\n}",
    "method": "Каждый этап создаёт свой канал, запускает горутину и сразу возвращает канал наружу. defer close(out) закрывает выход, когда вход исчерпан, и закрытие проходит по всей цепочке. На каждом этапе одна горутина, поэтому порядок не меняется.",
    "tests": [
     {
      "input": "5\n3 -1 0 7 -9",
      "expected": "6\n14\nсумма: 20"
     },
     {
      "input": "2\n-3 0",
      "expected": "сумма: 0"
     },
     {
      "input": "3\n1 1 1",
      "expected": "2\n2\n2\nсумма: 6"
     }
    ]
   },
   {
    "q": "Несколько серверов пишут журналы, и их нужно слить в один. Для каждого сервера запустите горутину, которая отправляет его события в канал. Слейте каналы (fan-in), соберите события и напечатайте по возрастанию времени.\n\nВходные данные:\nВ первой строке целое число k — серверов (от 1 до 10). Дальше k строк: имя сервера, число событий c (от 0 до 20) и c целых чисел — время каждого события в секундах. Все времена разные.\n\nВыходные данные:\nСтроки вида «время сервер», упорядоченные по возрастанию времени. Если событий нет совсем, выведите слово пусто.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"slices\"\n\t\"sync\"\n)\n\ntype Event struct {\n\ttime   int\n\tserver string\n}\n\nfunc source(events []Event) <-chan Event {\n\tout := make(chan Event)\n\tgo func() {\n\t\tdefer close(out)\n\t\tfor _, e := range events {\n\t\t\tout <- e\n\t\t}\n\t}()\n\treturn out\n}\n\nfunc merge(inputs []<-chan Event) <-chan Event {\n\tout := make(chan Event)\n\tvar wg sync.WaitGroup\n\tfor _, in := range inputs {\n\t\twg.Go(func() {\n\t\t\tfor e := range in {\n\t\t\t\tout <- e\n\t\t\t}\n\t\t})\n\t}\n\tgo func() {\n\t\twg.Wait()\n\t\tclose(out)\n\t}()\n\treturn out\n}\n\nfunc main() {\n\tvar k int\n\tfmt.Scan(&k)\n\tvar inputs []<-chan Event\n\tfor range k {\n\t\tvar name string\n\t\tvar c int\n\t\tfmt.Scan(&name, &c)\n\t\tevents := make([]Event, c)\n\t\tfor i := range events {\n\t\t\tevents[i].server = name\n\t\t\tfmt.Scan(&events[i].time)\n\t\t}\n\t\tinputs = append(inputs, source(events))\n\t}\n\tvar all []Event\n\tfor e := range merge(inputs) {\n\t\tall = append(all, e)\n\t}\n\tslices.SortFunc(all, func(a, b Event) int { return a.time - b.time })\n\tfor _, e := range all {\n\t\tfmt.Println(e.time, e.server)\n\t}\n\tif len(all) == 0 {\n\t\tfmt.Println(\"пусто\")\n\t}\n}",
    "method": "merge запускает по горутине на каждый входной канал, а отдельная горутина ждёт их всех и закрывает общий выход. Порядок прихода событий случаен, поэтому перед печатью список сортируется по времени.",
    "tests": [
     {
      "input": "2\nweb 2 30 10\ndb 1 20",
      "expected": "10 web\n20 db\n30 web"
     },
     {
      "input": "1\napi 0",
      "expected": "пусто"
     },
     {
      "input": "3\na 1 3\nb 1 1\nc 1 2",
      "expected": "1 b\n2 c\n3 a"
     }
    ]
   },
   {
    "q": "Проверьте семафор в деле. Запустите n горутин, каждая «работает» 20 миллисекунд. Одновременно работать могут не больше m. Измерьте, сколько горутин работало одновременно в самый занятый момент.\n\nВходные данные:\nДва целых числа через пробел: n — горутин (от 1 до 30) и m — мест (от 1 до 10).\n\nВыходные данные:\nДве строки: «выполнено: n» и «одновременно: x», где x — измеренный максимум.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"sync\"\n\t\"time\"\n)\n\nfunc main() {\n\tvar n, m int\n\tfmt.Scan(&n, &m)\n\tvar mu sync.Mutex // защищает три счётчика\n\tdone, now, peak := 0, 0, 0\n\tvar wg sync.WaitGroup\n\t// создайте семафор и запустите n горутин:\n\t// занять место, now++, обновить peak, time.Sleep, now--, done++, освободить место\n\twg.Wait()\n\tfmt.Println(\"выполнено:\", done)\n\tfmt.Println(\"одновременно:\", peak)\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"sync\"\n\t\"time\"\n)\n\nfunc main() {\n\tvar n, m int\n\tfmt.Scan(&n, &m)\n\tvar mu sync.Mutex\n\tdone, now, peak := 0, 0, 0\n\tsem := make(chan struct{}, m)\n\tvar wg sync.WaitGroup\n\tfor range n {\n\t\twg.Go(func() {\n\t\t\tsem <- struct{}{}\n\t\t\tdefer func() { <-sem }()\n\t\t\tmu.Lock()\n\t\t\tnow++\n\t\t\tpeak = max(peak, now)\n\t\t\tmu.Unlock()\n\t\t\ttime.Sleep(20 * time.Millisecond)\n\t\t\tmu.Lock()\n\t\t\tnow--\n\t\t\tdone++\n\t\t\tmu.Unlock()\n\t\t})\n\t}\n\twg.Wait()\n\tfmt.Println(\"выполнено:\", done)\n\tfmt.Println(\"одновременно:\", peak)\n}",
    "method": "Отправка в канал с буфером m блокируется, когда заняты все места. Спать под мьютексом нельзя: тогда горутины работали бы по одной. Поэтому замок берём дважды на короткое время — до сна и после него.",
    "tests": [
     {
      "input": "10 3",
      "expected": "выполнено: 10\nодновременно: 3"
     },
     {
      "input": "2 5",
      "expected": "выполнено: 2\nодновременно: 2"
     },
     {
      "input": "7 1",
      "expected": "выполнено: 7\nодновременно: 1"
     }
    ]
   },
   {
    "q": "Сколько времени займёт работа пула? Без горутин рассчитайте расписание: задания берут по порядку, каждое достаётся воркеру, который освободится раньше всех, а при равенстве — воркеру с меньшим номером.\n\nВходные данные:\nВ первой строке два целых числа: w — воркеров (от 1 до 10) и n — заданий (от 1 до 100). Во второй строке n целых чисел — длительность заданий в секундах (от 1 до 1000).\n\nВыходные данные:\nw строк вида «воркер i: t», где t — сколько секунд он работал, затем строка «готово через: T» — момент окончания последнего задания.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"slices\"\n)\n\nfunc main() {\n\tvar w, n int\n\tfmt.Scan(&w, &n)\n\tfree := make([]int, w)\n\tfor range n {\n\t\tvar d int\n\t\tfmt.Scan(&d)\n\t\tbest := 0\n\t\tfor i := range free {\n\t\t\tif free[i] < free[best] {\n\t\t\t\tbest = i\n\t\t\t}\n\t\t}\n\t\tfree[best] += d\n\t}\n\tfor i, t := range free {\n\t\tfmt.Printf(\"воркер %d: %d\\n\", i+1, t)\n\t}\n\tfmt.Println(\"готово через:\", slices.Max(free))\n}",
    "method": "Срез free хранит момент, когда освободится каждый воркер. Задание получает тот, у кого это значение наименьшее. Строгое сравнение оставляет при равенстве меньший номер. Простоев нет, поэтому время освобождения совпадает с отработанным временем.",
    "tests": [
     {
      "input": "2 4\n5 3 2 4",
      "expected": "воркер 1: 9\nворкер 2: 5\nготово через: 9"
     },
     {
      "input": "3 2\n7 1",
      "expected": "воркер 1: 7\nворкер 2: 1\nворкер 3: 0\nготово через: 7"
     },
     {
      "input": "1 3\n1 2 3",
      "expected": "воркер 1: 6\nготово через: 6"
     }
    ]
   },
   {
    "q": "Напишите свою группу горутин, похожую на errgroup. Каждое задание ждёт своё время и либо завершается успешно, либо возвращает ошибку. Первая ошибка отменяет контекст, и задания, которые ещё ждут, прекращают работу.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 10). Дальше n строк: имя, время в миллисекундах (от 20 до 500, все времена отличаются хотя бы на 40) и слово ok или fail.\n\nВыходные данные:\nДве строки: «успешно: k» — сколько заданий успело завершиться без ошибки, и «ошибка: имя» — имя первого упавшего задания. Если ошибок не было, вторая строка — «ошибка: нет».",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"context\"\n\t\"errors\"\n\t\"fmt\"\n\t\"sync\"\n\t\"sync/atomic\"\n\t\"time\"\n)\n\ntype Group struct {\n\twg     sync.WaitGroup\n\tonce   sync.Once\n\tcancel context.CancelFunc\n\terr    error\n}\n\n// напишите методы Go(f func() error) и Wait() error\n\nfunc main() {\n\t// прочитайте задания и запустите их через группу\n}",
    "solution": "package main\n\nimport (\n\t\"context\"\n\t\"errors\"\n\t\"fmt\"\n\t\"sync\"\n\t\"sync/atomic\"\n\t\"time\"\n)\n\ntype Group struct {\n\twg     sync.WaitGroup\n\tonce   sync.Once\n\tcancel context.CancelFunc\n\terr    error\n}\n\nfunc (g *Group) Go(f func() error) {\n\tg.wg.Go(func() {\n\t\tif err := f(); err != nil {\n\t\t\tg.once.Do(func() {\n\t\t\t\tg.err = err\n\t\t\t\tg.cancel()\n\t\t\t})\n\t\t}\n\t})\n}\n\nfunc (g *Group) Wait() error {\n\tg.wg.Wait()\n\tg.cancel()\n\treturn g.err\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tctx, cancel := context.WithCancel(context.Background())\n\tg := &Group{cancel: cancel}\n\tvar good atomic.Int64\n\tfor range n {\n\t\tvar name, result string\n\t\tvar ms int\n\t\tfmt.Scan(&name, &ms, &result)\n\t\tg.Go(func() error {\n\t\t\tselect {\n\t\t\tcase <-time.After(time.Duration(ms) * time.Millisecond):\n\t\t\tcase <-ctx.Done():\n\t\t\t\treturn ctx.Err()\n\t\t\t}\n\t\t\tif result == \"fail\" {\n\t\t\t\treturn errors.New(name)\n\t\t\t}\n\t\t\tgood.Add(1)\n\t\t\treturn nil\n\t\t})\n\t}\n\terr := g.Wait()\n\tfmt.Println(\"успешно:\", good.Load())\n\tif err != nil {\n\t\tfmt.Println(\"ошибка:\", err)\n\t} else {\n\t\tfmt.Println(\"ошибка: нет\")\n\t}\n}",
    "method": "sync.Once запоминает только первую ошибку и один раз отменяет контекст. Остальные задания ждут в select, видят ctx.Done() и выходят. Они тоже возвращают ошибку «context canceled», но она приходит позже первой и не сохраняется.",
    "tests": [
     {
      "input": "3\nбаза 50 ok\nкеш 100 fail\nпочта 200 ok",
      "expected": "успешно: 1\nошибка: кеш"
     },
     {
      "input": "2\na 90 ok\nb 40 ok",
      "expected": "успешно: 2\nошибка: нет"
     },
     {
      "input": "4\na 250 fail\nb 150 fail\nc 60 ok\nd 110 ok",
      "expected": "успешно: 2\nошибка: b"
     }
    ]
   },
   {
    "q": "Смоделируйте ведро с жетонами. Вначале ведро полное. Каждые t миллисекунд в него падает один жетон (в моменты t, 2t, 3t и так далее), лишние жетоны пропадают. Запрос забирает жетон, а если ведро пусто — получает отказ. Если жетон падает в момент запроса, он падает раньше.\n\nВходные данные:\nВ первой строке три целых числа: ёмкость ведра (от 1 до 10), t (от 1 до 1000) и n — число запросов (от 1 до 100). Во второй строке n целых чисел — моменты запросов в миллисекундах по неубыванию.\n\nВыходные данные:\nn строк: да, если запрос разрешён, или нет.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tvar size, t, n int\n\tfmt.Scan(&size, &t, &n)\n\ttokens := size\n\tfallen := 0\n\tfor range n {\n\t\tvar at int\n\t\tfmt.Scan(&at)\n\t\ttotal := at / t\n\t\ttokens = min(size, tokens+total-fallen)\n\t\tfallen = total\n\t\tif tokens > 0 {\n\t\t\ttokens--\n\t\t\tfmt.Println(\"да\")\n\t\t} else {\n\t\t\tfmt.Println(\"нет\")\n\t\t}\n\t}\n}",
    "method": "К моменту at упало at / t жетонов. Добавляем только те, что упали после прошлого запроса, и не даём ведру переполниться. Настоящим ограничителям тоже не нужна отдельная горутина: они считают жетоны по прошедшему времени.",
    "tests": [
     {
      "input": "2 100 5\n0 10 20 100 150",
      "expected": "да\nда\nнет\nда\nнет"
     },
     {
      "input": "1 50 3\n0 49 50",
      "expected": "да\nнет\nда"
     },
     {
      "input": "3 10 5\n1000 1000 1000 1000 1010",
      "expected": "да\nда\nда\nнет\nда"
     }
    ]
   },
   {
    "q": "Найдите первые k простых чисел, начиная с заданного. Числа выдаёт бесконечный генератор в отдельной горутине. Когда чисел хватит, отмените контекст и дождитесь завершения генератора, чтобы не было утечки.\n\nВходные данные:\nДва целых числа через пробел: начало (от 2 до 10000) и k (от 1 до 20).\n\nВыходные данные:\nk простых чисел по возрастанию, каждое в своей строке, затем строка «генератор остановлен», которую печатает main после завершения генератора.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"context\"\n\t\"fmt\"\n)\n\nfunc numbers(ctx context.Context, from int) <-chan int {\n\tout := make(chan int)\n\tgo func() {\n\t\tdefer close(out)\n\t\t// бесконечный цикл с select\n\t}()\n\treturn out\n}\n\nfunc main() {\n\tvar from, k int\n\tfmt.Scan(&from, &k)\n}",
    "solution": "package main\n\nimport (\n\t\"context\"\n\t\"fmt\"\n)\n\nfunc numbers(ctx context.Context, from int) <-chan int {\n\tout := make(chan int)\n\tgo func() {\n\t\tdefer close(out)\n\t\tfor i := from; ; i++ {\n\t\t\tselect {\n\t\t\tcase out <- i:\n\t\t\tcase <-ctx.Done():\n\t\t\t\treturn\n\t\t\t}\n\t\t}\n\t}()\n\treturn out\n}\n\nfunc isPrime(n int) bool {\n\tfor d := 2; d*d <= n; d++ {\n\t\tif n%d == 0 {\n\t\t\treturn false\n\t\t}\n\t}\n\treturn true\n}\n\nfunc main() {\n\tvar from, k int\n\tfmt.Scan(&from, &k)\n\tctx, cancel := context.WithCancel(context.Background())\n\tin := numbers(ctx, from)\n\tfor k > 0 {\n\t\tv := <-in\n\t\tif isPrime(v) {\n\t\t\tfmt.Println(v)\n\t\t\tk--\n\t\t}\n\t}\n\tcancel()\n\tfor range in {\n\t}\n\tfmt.Println(\"генератор остановлен\")\n}",
    "method": "Генератор ждёт либо читателя, либо отмены. После cancel его select может успеть отправить ещё несколько чисел, поэтому main дочитывает канал до закрытия. Закрытие канала через defer и есть знак, что горутина закончилась.",
    "tests": [
     {
      "input": "2 5",
      "expected": "2\n3\n5\n7\n11\nгенератор остановлен"
     },
     {
      "input": "100 2",
      "expected": "101\n103\nгенератор остановлен"
     },
     {
      "input": "9973 1",
      "expected": "9973\nгенератор остановлен"
     }
    ]
   },
   {
    "q": "Напишите сервис с корректным завершением. Один воркер выполняет задания из канала с буфером. Команда stop закрывает приём: новые задания после неё отклоняются, но принятые раньше обязательно выполняются. Сначала обработайте все команды, затем дождитесь воркера и выведите отчёт.\n\nВходные данные:\nНесколько строк до конца ввода (не больше 100). Каждая строка — слово add и имя задания (одно слово) либо слово stop. Слово stop встречается ровно один раз.\n\nВыходные данные:\nСначала строки «отклонено: имя» для заданий, пришедших после stop, в порядке ввода. Затем строки «выполнено: имя» в порядке приёма. Если принятых заданий не было, последней строкой выведите «нечего выполнять».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tjobs := make(chan string, 100)\n\tfinished := make(chan struct{})\n\tvar done []string\n\tgo func() {\n\t\tdefer close(finished)\n\t\tfor name := range jobs {\n\t\t\tdone = append(done, name)\n\t\t}\n\t}()\n\taccepting := true\n\tfor {\n\t\tvar cmd, name string\n\t\tif _, err := fmt.Scan(&cmd); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tif cmd == \"stop\" {\n\t\t\taccepting = false\n\t\t\tclose(jobs)\n\t\t\tcontinue\n\t\t}\n\t\tfmt.Scan(&name)\n\t\tif accepting {\n\t\t\tjobs <- name\n\t\t} else {\n\t\t\tfmt.Println(\"отклонено:\", name)\n\t\t}\n\t}\n\t<-finished\n\tfor _, name := range done {\n\t\tfmt.Println(\"выполнено:\", name)\n\t}\n\tif len(done) == 0 {\n\t\tfmt.Println(\"нечего выполнять\")\n\t}\n}",
    "method": "close(jobs) не уничтожает то, что уже лежит в буфере: цикл range дочитает остаток и только потом закончится. Отправка в закрытый канал вызвала бы панику, поэтому состояние приёма хранит переменная accepting. Канал finished сообщает, что воркер закончил и срез done можно читать.",
    "tests": [
     {
      "input": "add отчёт\nadd письмо\nstop\nadd поздно",
      "expected": "отклонено: поздно\nвыполнено: отчёт\nвыполнено: письмо"
     },
     {
      "input": "stop\nadd a",
      "expected": "отклонено: a\nнечего выполнять"
     },
     {
      "input": "add x\nstop",
      "expected": "выполнено: x"
     }
    ]
   },
   {
    "q": "Найдите самые частые слова по схеме «раздать и собрать». Пул из w воркеров берёт строки текста, каждый воркер считает слова в своём собственном словаре, а в конце отправляет словарь в канал. Главная горутина объединяет словари.\n\nВходные данные:\nВ первой строке два целых числа: w (от 1 до 8) и k (от 1 до 10). Дальше до конца ввода идут строки текста из слов через пробел.\n\nВыходные данные:\nНе больше k строк вида «слово количество»: по убыванию количества, а при равенстве — по алфавиту.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"cmp\"\n\t\"fmt\"\n\t\"maps\"\n\t\"os\"\n\t\"slices\"\n\t\"strings\"\n\t\"sync\"\n)\n\nfunc main() {\n\tin := bufio.NewScanner(os.Stdin)\n\tin.Scan()\n\tvar w, k int\n\tfmt.Sscan(in.Text(), &w, &k)\n\tlines := make(chan string)\n\tparts := make(chan map[string]int)\n\tvar wg sync.WaitGroup\n\tfor range w {\n\t\twg.Go(func() {\n\t\t\tlocal := map[string]int{}\n\t\t\tfor line := range lines {\n\t\t\t\tfor _, word := range strings.Fields(line) {\n\t\t\t\t\tlocal[word]++\n\t\t\t\t}\n\t\t\t}\n\t\t\tparts <- local\n\t\t})\n\t}\n\tgo func() {\n\t\tfor in.Scan() {\n\t\t\tlines <- in.Text()\n\t\t}\n\t\tclose(lines)\n\t\twg.Wait()\n\t\tclose(parts)\n\t}()\n\ttotal := map[string]int{}\n\tfor p := range parts {\n\t\tfor word, c := range p {\n\t\t\ttotal[word] += c\n\t\t}\n\t}\n\twords := slices.SortedFunc(maps.Keys(total), func(a, b string) int {\n\t\tif total[a] != total[b] {\n\t\t\treturn total[b] - total[a]\n\t\t}\n\t\treturn cmp.Compare(a, b)\n\t})\n\tfor _, word := range words[:min(k, len(words))] {\n\t\tfmt.Println(word, total[word])\n\t}\n}",
    "method": "У каждого воркера свой словарь, поэтому во время подсчёта нет ни одного замка. Общий словарь меняет только главная горутина. Функция slices.SortedFunc собирает ключи в срез и сортирует: сначала сравниваем количество, затем сами слова. Запись min(k, len(words)) защищает от выхода за границу среза.",
    "tests": [
     {
      "input": "3 2\ngo канал go\nпул канал go",
      "expected": "go 3\nканал 2"
     },
     {
      "input": "2 5\nb a\na b\nc",
      "expected": "a 2\nb 2\nc 1"
     },
     {
      "input": "8 1\nодин",
      "expected": "один 1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Зачем нужен пул воркеров, если горутины дешёвые?",
    "o": [
     "Без пула нельзя пользоваться каналами",
     "Он сохраняет порядок результатов",
     "Он ограничивает нагрузку на память, файлы и соединения",
     "Он отменяет задания при ошибке"
    ],
    "a": 2,
    "e": "Сами горутины дешёвые, но ресурсы, которые они занимают, конечны."
   },
   {
    "q": "Кто должен закрыть канал результатов в пуле воркеров?",
    "o": [
     "Тот, кто дождался окончания всех воркеров",
     "Первый закончивший воркер",
     "Получатель, когда прочитает первое значение",
     "Никто, он закроется сам"
    ],
    "a": 0,
    "e": "Пока хоть один воркер может отправлять, закрывать канал нельзя: будет паника."
   },
   {
    "q": "Как сохранить порядок ответов при нескольких воркерах?",
    "o": [
     "Закрывать канал после каждого задания",
     "Передавать номер задания и писать ответ в срез по номеру",
     "Запускать воркеров по алфавиту",
     "Использовать канал без буфера"
    ],
    "a": 1,
    "e": "Воркеры заканчивают в случайном порядке, а номер однозначно задаёт место ответа."
   },
   {
    "q": "Что происходит с конвейером, если этап не закрыл свой выходной канал?",
    "o": [
     "Канал закроет сборщик мусора",
     "Значения придут дважды",
     "Следующий этап будет вечно ждать данных",
     "Ничего, цикл range закончится сам"
    ],
    "a": 2,
    "e": "Цикл range по каналу заканчивается только после close."
   },
   {
    "q": "Что такое fan-in?",
    "o": [
     "Запуск нескольких копий медленного этапа",
     "Отмена всех горутин при ошибке",
     "Слияние нескольких каналов в один",
     "Ограничение числа запросов в секунду"
    ],
    "a": 2,
    "e": "Несколько копий этапа — это fan-out, а сбор их результатов в один канал — fan-in."
   },
   {
    "q": "Чем в Go обычно делают семафор на 5 мест?",
    "o": [
     "Срезом из пяти мьютексов",
     "Каналом без буфера",
     "Каналом с буфером на 5 элементов",
     "Пятью тикерами"
    ],
    "a": 2,
    "e": "Отправка занимает место и блокируется, когда буфер полон, а получение освобождает место."
   },
   {
    "q": "Что возвращает g.Wait() у errgroup?",
    "o": [
     "Срез всех ошибок",
     "Первую ошибку или nil",
     "Количество ошибок",
     "Последнюю ошибку"
    ],
    "a": 1,
    "e": "Группа ждёт все горутины, но запоминает только первую ошибку."
   },
   {
    "q": "Чем ограничение частоты отличается от семафора?",
    "o": [
     "Оно работает только с файлами",
     "Оно считает действия за единицу времени, а не одновременные",
     "Оно не может никого заставить ждать",
     "Ничем, это одно и то же"
    ],
    "a": 1,
    "e": "Быстрые запросы могут идти по одному, но сотнями в секунду: семафор этого не заметит."
   },
   {
    "q": "Что делает ведро с жетонами после долгого затишья?",
    "o": [
     "Копит жетоны без ограничения",
     "Запрещает все действия до следующего тика",
     "Сбрасывает счётчик жетонов в ноль",
     "Разрешает короткую серию действий подряд"
    ],
    "a": 3,
    "e": "Ведро наполняется до своей ёмкости, и накопленные жетоны можно потратить сразу."
   },
   {
    "q": "Какой шаг корректного завершения идёт первым?",
    "o": [
     "Закрыть соединения с базой",
     "Перестать принимать новые задания",
     "Прервать все начатые задания",
     "Подождать несколько секунд"
    ],
    "a": 1,
    "e": "Сначала закрывают вход, потом дают закончить начатое и только затем освобождают ресурсы."
   }
  ]
 },
 {
  "id": "go-4-6",
  "body": "## Данные живут дольше программы\nПеременные исчезают, когда программа заканчивается. Чтобы сохранить данные, их записывают в файл, а чтобы передать другой программе — превращают в текст договорённого формата. В этом уроке вы научитесь работать с файлами, JSON, CSV, датами и аргументами командной строки. Почти любая рабочая утилита состоит из этих частей.\n\nВ этом приложении у каждого запуска есть своя маленькая временная папка. Примеры с файлами в ней работают, но после запуска файлы исчезают. На вашем компьютере они останутся.\n\n## Файл целиком: os.ReadFile и os.WriteFile\nДля небольших файлов достаточно двух функций:\n```go\ntext := \"чай\\nкофе\\n\"\nerr := os.WriteFile(\"list.txt\", []byte(text), 0o644)\nif err != nil {\n\tfmt.Println(\"не записалось:\", err)\n\treturn\n}\ndata, err := os.ReadFile(\"list.txt\")\nif err != nil {\n\tfmt.Println(\"не прочиталось:\", err)\n\treturn\n}\nfmt.Println(len(data), \"байт\")  // 16 байт\nfmt.Print(string(data)) // чай, затем кофе\n```\nФайл — это байты, поэтому функции работают с `[]byte`. Число `0o644` — права доступа в восьмеричной записи: владелец читает и пишет, остальные только читают. `WriteFile` создаёт файл, а если он уже был, **полностью заменяет** содержимое.\n\nФайла может не быть, и это обычная ситуация. Её отличают от других ошибок через `errors.Is`:\n```go\n_, err := os.ReadFile(\"нет.txt\")\nif errors.Is(err, os.ErrNotExist) {\n\tfmt.Println(\"файла ещё нет, начнём с пустого списка\") // файла ещё нет, начнём с пустого списка\n}\n```\n\n## Большие файлы: os.Open и bufio\n`ReadFile` кладёт в память весь файл. Для журнала на несколько гигабайт это не годится. Такой файл открывают и читают по частям. `os.Open` открывает для чтения, `os.Create` — создаёт для записи. Открытый файл нужно закрыть, для этого сразу пишут `defer f.Close()`.\n\nЗнакомый вам `bufio.Scanner` умеет читать не только `os.Stdin`, но и любой `io.Reader`, в том числе файл:\n```go\nos.WriteFile(\"app.log\", []byte(\"INFO старт\\nERROR диск\\nINFO стоп\\n\"), 0o644)\n\nf, err := os.Open(\"app.log\")\nif err != nil {\n\tfmt.Println(err)\n\treturn\n}\ndefer f.Close()\n\nerrorsCount := 0\nsc := bufio.NewScanner(f)\nfor sc.Scan() {\n\tif strings.HasPrefix(sc.Text(), \"ERROR\") {\n\t\terrorsCount++\n\t}\n}\nif err := sc.Err(); err != nil {\n\tfmt.Println(\"ошибка чтения:\", err)\n}\nfmt.Println(errorsCount) // 1\n```\nВ памяти всегда только одна строка. Помните две вещи. Цикл заканчивается и в конце файла, и при ошибке, поэтому после него проверяют `sc.Err()`. И строка длиннее 64 КБ считается ошибкой, предел увеличивают вызовом `sc.Buffer(make([]byte, 0, 64*1024), 10*1024*1024)`.\n\n### Запись через буфер\nКаждое обращение к диску стоит дорого. `bufio.Writer` собирает мелкие записи в памяти и отправляет их большими кусками. Остаток отправляет метод `Flush`. Забыли его — конец файла пропадёт.\n```go\nf, err := os.Create(\"numbers.txt\")\nif err != nil {\n\tfmt.Println(err)\n\treturn\n}\nw := bufio.NewWriter(f)\nfor i := range 3 {\n\tfmt.Fprintln(w, i*10) // печать не на экран, а в w\n}\nw.Flush()\nf.Close()\n\ndata, _ := os.ReadFile(\"numbers.txt\")\nfmt.Printf(\"%q\\n\", data) // \"0\\n10\\n20\\n\"\n```\nЧтобы дописать в конец, а не заменить, файл открывают так: `os.OpenFile(\"app.log\", os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)`. Флаги означают «дописывать», «создать, если нет» и «только запись».\n\n## JSON\n**JSON** — самый распространённый формат обмена данными. Выглядит он так: `{\"name\": \"Анна\", \"age\": 20, \"tags\": [\"go\"]}`. Объект в фигурных скобках похож на структуру, массив в квадратных — на срез, имена полей всегда в двойных кавычках.\n\nФункция `json.Marshal` превращает значение Go в JSON, а `json.Unmarshal` — обратно:\n```go\npackage main\n\nimport (\n\t\"encoding/json\"\n\t\"fmt\"\n)\n\ntype User struct {\n\tName  string   `json:\"name\"`\n\tAge   int      `json:\"age\"`\n\tEmail string   `json:\"email,omitempty\"`\n\tTags  []string `json:\"tags\"`\n\ttoken string\n}\n\nfunc main() {\n\tu := User{Name: \"Анна\", Age: 20, Tags: []string{\"go\"}, token: \"секрет\"}\n\tdata, err := json.Marshal(u)\n\tfmt.Println(string(data), err) // {\"name\":\"Анна\",\"age\":20,\"tags\":[\"go\"]} <nil>\n\n\tvar v User\n\terr = json.Unmarshal([]byte(`{\"name\":\"Борис\",\"age\":31}`), &v)\n\tfmt.Println(v.Name, v.Age, err) // Борис 31 <nil>\n}\n```\n\n### Теги структур\nТекст в обратных кавычках после типа поля — это **тег**. Сам Go его не использует, но пакеты могут прочитать. Для JSON тег говорит:\n- `json:\"name\"` — имя поля в JSON;\n- `json:\"email,omitempty\"` — пропустить поле, если оно пустое: 0, \"\", false, `nil` или пустой срез;\n- `json:\"-\"` — никогда не записывать поле.\n\nПоле с маленькой буквы пакет не видит совсем, поэтому `token` не попал в результат. Это и самая частая ошибка: структура с полями `name` и `age` даст пустой `{}`.\n\n### Ошибки и неизвестные данные\n`Unmarshal` возвращает ошибку, если текст испорчен или тип не подходит. Лишние поля он молча пропускает, а отсутствующие оставляет как есть.\n```go\nvar v struct {\n\tAge int `json:\"age\"`\n}\nerr := json.Unmarshal([]byte(`{\"age\":\"двадцать\"}`), &v)\nfmt.Println(err != nil) // true\nerr = json.Unmarshal([]byte(`{\"age\":5, \"лишнее\":1}`), &v)\nfmt.Println(v.Age, err) // 5 <nil>\n```\nЕсли структура данных заранее неизвестна, читают в `map[string]any`. Любое число при этом станет `float64`.\n\nДля чтения человеком есть `json.MarshalIndent`: второй аргумент — начало каждой строки, третий — отступ.\n```go\ndata, _ := json.MarshalIndent(map[string]int{\"b\": 2, \"a\": 1}, \"\", \"  \")\nfmt.Println(string(data))\n// {\n//   \"a\": 1,\n//   \"b\": 2\n// }\n```\nКлючи словаря `json` всегда сортирует. Для потоков, то есть файлов и сети, удобнее `json.NewEncoder(w).Encode(v)` и `json.NewDecoder(r).Decode(&v)`: они пишут и читают без промежуточного среза байтов.\n\n## Время: пакет time\nТип `time.Time` — момент времени, `time.Duration` — промежуток. Текущий момент даёт `time.Now()`, а конкретный — `time.Date`:\n```go\nstart := time.Date(2027, time.March, 5, 14, 30, 0, 0, time.UTC)\nfmt.Println(start.Year(), int(start.Month()), start.Day()) // 2027 3 5\nfmt.Println(start.Weekday())                               // Friday\n\nlater := start.Add(36 * time.Hour)\nfmt.Println(later.Day(), later.Hour())      // 7 2\nfmt.Println(later.Sub(start))               // 36h0m0s\nfmt.Println(later.After(start))             // true\nfmt.Println(start.AddDate(0, 0, 30).Day())  // 4\n```\n`Add` прибавляет промежуток, `Sub` вычитает момент из момента, `AddDate` прибавляет годы, месяцы и дни. Сравнивают моменты методами `Before`, `After` и `Equal`.\n\nПромежуток можно прочитать из текста: `time.ParseDuration(\"1h30m\")`. Его методы `Hours()`, `Minutes()` и `Seconds()` возвращают `float64`. Время работы программы измеряют так: `start := time.Now()`, затем `time.Since(start)`.\n\n### Формат даты в Go\nВо многих языках шаблон даты состоит из букв вроде YYYY. В Go шаблон — это **образцовая дата**, записанная так, как вы хотите видеть свою. Образец всегда один: 2 января 2006 года, 15 часов 04 минуты 05 секунд. По порядку это 01, 02, 15 (или 03), 04, 05, 06.\n```go\nt := time.Date(2027, time.March, 5, 14, 30, 9, 0, time.UTC)\nfmt.Println(t.Format(\"2006-01-02\"))       // 2027-03-05\nfmt.Println(t.Format(\"02.01.2006 15:04\")) // 05.03.2027 14:30\nfmt.Println(t.Format(time.RFC3339))       // 2027-03-05T14:30:09Z\n```\nТот же образец нужен для чтения, но функция называется `time.Parse`:\n```go\nt, err := time.Parse(\"02.01.2006\", \"31.12.2026\")\nfmt.Println(t.Format(\"2006-01-02\"), err) // 2026-12-31 <nil>\n_, err = time.Parse(\"02.01.2006\", \"31.02.2026\")\nfmt.Println(err != nil) // true\n```\nВторая дата не существует, и `Parse` вернул ошибку: отдельная проверка не нужна.\n\n> Написать в шаблоне сегодняшнюю дату — частая ошибка. Формат \"2027-01-02\" даст бессмыслицу, потому что Go ищет именно числа 2006, 01, 02, 15, 04 и 05.\n\nХраните и передавайте время в UTC, а в местное переводите только при показе. Часовой пояс задаёт `time.LoadLocation(\"Asia/Dushanbe\")`, а переводит метод `t.In(loc)`. Список поясов берётся из системы, в браузере его нет.\n\n## Аргументы и флаги\nУтилите передают настройки прямо в командной строке. Все слова лежат в срезе `os.Args`, нулевой элемент — имя самой программы. Разбирать их вручную не нужно, для этого есть пакет `flag`:\n```text\nfunc main() {\n\tport := flag.Int(\"port\", 8080, \"номер порта\")\n\tname := flag.String(\"name\", \"гость\", \"имя пользователя\")\n\tdebug := flag.Bool(\"debug\", false, \"подробный журнал\")\n\tflag.Parse()\n\tfmt.Println(*port, *name, *debug, flag.Args())\n}\n\ngo run main.go -port 9000 -debug отчёт.txt\n9000 гость true [отчёт.txt]\n```\nКаждая функция принимает имя, значение по умолчанию и описание, а возвращает **указатель**. Значения появятся в них только после `flag.Parse()`. В `flag.Args()` попадают оставшиеся слова без флагов. Справку по `-h` пакет напечатает сам. Флаги пишут до остальных слов: на первом слове без дефиса разбор останавливается.\n\nОтдельный набор флагов создаёт `flag.NewFlagSet`. Ему можно передать любой срез слов, что удобно для проверки:\n```go\npackage main\n\nimport (\n\t\"flag\"\n\t\"fmt\"\n)\n\nfunc main() {\n\tfs := flag.NewFlagSet(\"demo\", flag.ContinueOnError)\n\tport := fs.Int(\"port\", 8080, \"номер порта\")\n\terr := fs.Parse([]string{\"-port\", \"9000\", \"файл.txt\"})\n\tfmt.Println(*port, fs.Args(), err) // 9000 [файл.txt] <nil>\n}\n```\nРежим `ContinueOnError` велит вернуть ошибку, а не завершать программу.\n\n## Таблицы: encoding/csv\n**CSV** — таблица в виде текста: строка на запись, поля через запятую. Делить строку через `strings.Split` опасно: в поле может быть запятая, и тогда его заключают в кавычки. Пакет `encoding/csv` знает все эти правила:\n```go\npackage main\n\nimport (\n\t\"encoding/csv\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\nfunc main() {\n\ttext := \"товар,цена\\n\\\"Чай, чёрный\\\",120\\nКофе,300\\n\"\n\tr := csv.NewReader(strings.NewReader(text))\n\trows, err := r.ReadAll()\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\tfor _, row := range rows[1:] { // без заголовка\n\t\tfmt.Println(row[0], \"=\", row[1])\n\t\t// Чай, чёрный = 120\n\t\t// Кофе = 300\n\t}\n\tw := csv.NewWriter(os.Stdout)\n\tw.Write([]string{\"Сок, 1 л\", \"90\"}) // \"Сок, 1 л\",90\n\tw.Flush()\n}\n```\nБольшой файл читают по одной записи методом `Read`, пока он не вернёт ошибку `io.EOF` — «конец данных». Другой разделитель задают полем `r.Comma = ';'`. Если в строках разное число полей, чтение вернёт ошибку.\n\n## Итоги\n- `os.ReadFile` и `os.WriteFile` работают с файлом целиком, большие файлы читают через `bufio.Scanner`.\n- После `os.Open` пишут `defer f.Close()`, после записи через `bufio.Writer` — `Flush`.\n- `json.Marshal` и `json.Unmarshal` видят только поля с большой буквы, имена задают теги.\n- Формат даты — образец «2006-01-02 15:04:05», а не буквы.\n- `flag` разбирает аргументы командной строки, `encoding/csv` — таблицы.\n- Каждая операция с файлом и чужими данными может вернуть ошибку: проверяйте её.",
  "tasks": [
   {
    "q": "Сохраните строки в файл и проверьте, что они записались. Запишите весь ввод в файл notes.txt функцией os.WriteFile, затем прочитайте файл функцией os.ReadFile и выведите отчёт.\n\nВходные данные:\nОт 1 до 50 непустых строк до конца ввода.\n\nВыходные данные:\nДве строки: «строк: a» и «байт: b», где b — размер прочитанного файла. После каждой строки в файле стоит один знак \\n.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\nfunc main() {\n\tvar text strings.Builder\n\tin := bufio.NewScanner(os.Stdin)\n\tfor in.Scan() {\n\t\ttext.WriteString(in.Text() + \"\\n\")\n\t}\n\t// запишите файл, прочитайте его и выведите отчёт\n}",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\nfunc main() {\n\tvar text strings.Builder\n\tin := bufio.NewScanner(os.Stdin)\n\tfor in.Scan() {\n\t\ttext.WriteString(in.Text() + \"\\n\")\n\t}\n\tif err := os.WriteFile(\"notes.txt\", []byte(text.String()), 0o644); err != nil {\n\t\tfmt.Println(\"ошибка:\", err)\n\t\treturn\n\t}\n\tdata, err := os.ReadFile(\"notes.txt\")\n\tif err != nil {\n\t\tfmt.Println(\"ошибка:\", err)\n\t\treturn\n\t}\n\tfmt.Println(\"строк:\", strings.Count(string(data), \"\\n\"))\n\tfmt.Println(\"байт:\", len(data))\n}",
    "method": "WriteFile принимает срез байтов, поэтому текст преобразуем. Размер считаем по прочитанным данным. Помните, что русская буква занимает два байта, а латинская один, поэтому байтов больше, чем знаков.",
    "tests": [
     {
      "input": "чай\nкофе",
      "expected": "строк: 2\nбайт: 16"
     },
     {
      "input": "go",
      "expected": "строк: 1\nбайт: 3"
     },
     {
      "input": "a b\nc\nd",
      "expected": "строк: 3\nбайт: 8"
     }
    ]
   },
   {
    "q": "Прочитайте заказ в формате JSON и посчитайте его стоимость. Опишите структуру с тегами для полей customer, price и count.\n\nВходные данные:\nОдна строка — объект JSON с полями customer (строка), price (целое число) и count (целое число). Поля могут идти в любом порядке, возможны лишние поля. Текст может быть испорчен.\n\nВыходные данные:\nСтрока вида «Анна: 600» — покупатель и произведение цены на количество. Если JSON не удалось разобрать, выведите «ошибка».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"encoding/json\"\n\t\"fmt\"\n\t\"os\"\n)\n\ntype Order struct {\n\tCustomer string `json:\"customer\"`\n\tPrice    int    `json:\"price\"`\n\tCount    int    `json:\"count\"`\n}\n\nfunc main() {\n\tin := bufio.NewScanner(os.Stdin)\n\tin.Scan()\n\tvar o Order\n\tif err := json.Unmarshal(in.Bytes(), &o); err != nil {\n\t\tfmt.Println(\"ошибка\")\n\t\treturn\n\t}\n\tfmt.Printf(\"%s: %d\\n\", o.Customer, o.Price*o.Count)\n}",
    "method": "Поля структуры пишем с большой буквы, иначе пакет их не увидит, а имена в JSON задаём тегами. Unmarshal принимает указатель. Метод Bytes сканера сразу возвращает строку в виде среза байтов. Ошибку вернёт и испорченный текст, и строка на месте числа.",
    "tests": [
     {
      "input": "{\"customer\":\"Анна\",\"price\":200,\"count\":3}",
      "expected": "Анна: 600"
     },
     {
      "input": "{\"count\":1,\"note\":\"срочно\",\"price\":50,\"customer\":\"Ли\"}",
      "expected": "Ли: 50"
     },
     {
      "input": "{\"customer\":\"Анна\",\"price\":\"200\"}",
      "expected": "ошибка"
     }
    ]
   },
   {
    "q": "Запишите карточку товара в JSON. Поле sale (скидка) должно исчезать, если скидка равна нулю, а закупочная цена не должна попадать в JSON никогда.\n\nВходные данные:\nОдна строка: название (одно слово), цена, скидка в процентах и закупочная цена — целые числа через пробел.\n\nВыходные данные:\nОдна строка — объект JSON без лишних пробелов с полями в порядке: name, price, sale.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"encoding/json\"\n\t\"fmt\"\n)\n\ntype Product struct {\n\tName  string\n\tPrice int\n\tSale  int\n\tCost  int // закупочная цена, не показывать\n}\n\nfunc main() {\n\tvar p Product\n\tfmt.Scan(&p.Name, &p.Price, &p.Sale, &p.Cost)\n\tdata, err := json.Marshal(p)\n\tif err != nil {\n\t\tfmt.Println(\"ошибка:\", err)\n\t\treturn\n\t}\n\tfmt.Println(string(data))\n}",
    "solution": "package main\n\nimport (\n\t\"encoding/json\"\n\t\"fmt\"\n)\n\ntype Product struct {\n\tName  string `json:\"name\"`\n\tPrice int    `json:\"price\"`\n\tSale  int    `json:\"sale,omitempty\"`\n\tCost  int    `json:\"-\"`\n}\n\nfunc main() {\n\tvar p Product\n\tfmt.Scan(&p.Name, &p.Price, &p.Sale, &p.Cost)\n\tdata, err := json.Marshal(p)\n\tif err != nil {\n\t\tfmt.Println(\"ошибка:\", err)\n\t\treturn\n\t}\n\tfmt.Println(string(data))\n}",
    "method": "Порядок полей в JSON совпадает с порядком в структуре. Приставка omitempty убирает поле с нулевым значением, а тег с дефисом скрывает его всегда. Так защищают данные, которые нельзя показывать наружу.",
    "tests": [
     {
      "input": "чай 120 0 80",
      "expected": "{\"name\":\"чай\",\"price\":120}"
     },
     {
      "input": "кофе 300 15 200",
      "expected": "{\"name\":\"кофе\",\"price\":300,\"sale\":15}"
     },
     {
      "input": "mug 0 5 1",
      "expected": "{\"name\":\"mug\",\"price\":0,\"sale\":5}"
     }
    ]
   },
   {
    "q": "Переведите даты из привычного вида в международный и найдите, какой это день года. Используйте time.Parse и Format, день года даёт метод YearDay.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). Дальше n строк — даты в виде ДД.ММ.ГГГГ. Среди них могут быть несуществующие.\n\nВыходные данные:\nn строк: дата в виде ГГГГ-ММ-ДД и через пробел номер дня в году. Для неправильной даты — слово ошибка.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"time\"\n)\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tfor range n {\n\t\tvar s string\n\t\tfmt.Scan(&s)\n\t\tt, err := time.Parse(\"02.01.2006\", s)\n\t\tif err != nil {\n\t\t\tfmt.Println(\"ошибка\")\n\t\t\tcontinue\n\t\t}\n\t\tfmt.Println(t.Format(\"2006-01-02\"), t.YearDay())\n\t}\n}",
    "method": "Один шаблон описывает, как дата записана во вводе, второй — как её напечатать. В обоих стоит образцовая дата Go: 2 января 2006 года. Високосные годы и несуществующие числа time.Parse проверяет сам.",
    "tests": [
     {
      "input": "2\n05.03.2027\n31.02.2027",
      "expected": "2027-03-05 64\nошибка"
     },
     {
      "input": "2\n29.02.2028\n31.12.2028",
      "expected": "2028-02-29 60\n2028-12-31 366"
     },
     {
      "input": "3\n01.01.2000\n1999-01-01\n00.05.2020",
      "expected": "2000-01-01 1\nошибка\nошибка"
     }
    ]
   },
   {
    "q": "Сложите длительности рабочих встреч. Каждая записана в формате Go, например 1h30m или 45m. Используйте time.ParseDuration.\n\nВходные данные:\nОдна строка: от 1 до 50 длительностей через пробел. Неправильные записи нужно пропустить.\n\nВыходные данные:\nДве строки: «всего: Xч Yм» — общая длительность в целых часах и минутах (Y от 0 до 59), и «пропущено: k» — сколько записей не удалось разобрать.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"time\"\n)\n\nfunc main() {\n\tvar total time.Duration\n\tbad := 0\n\tfor {\n\t\tvar s string\n\t\tif _, err := fmt.Scan(&s); err != nil {\n\t\t\tbreak\n\t\t}\n\t\td, err := time.ParseDuration(s)\n\t\tif err != nil {\n\t\t\tbad++\n\t\t\tcontinue\n\t\t}\n\t\ttotal += d\n\t}\n\tminutes := int(total.Minutes())\n\tfmt.Printf(\"всего: %dч %dм\\n\", minutes/60, minutes%60)\n\tfmt.Println(\"пропущено:\", bad)\n}",
    "method": "Тип Duration — целое число наносекунд, поэтому значения складываются обычным плюсом. Метод Minutes возвращает дробное число минут, берём целую часть и делим на часы и остаток.",
    "tests": [
     {
      "input": "1h30m 45m 2h",
      "expected": "всего: 4ч 15м\nпропущено: 0"
     },
     {
      "input": "90m час 30s 30s",
      "expected": "всего: 1ч 31м\nпропущено: 1"
     },
     {
      "input": "15 10m",
      "expected": "всего: 0ч 10м\nпропущено: 1"
     }
    ]
   },
   {
    "q": "Разберите аргументы утилиты с помощью flag.NewFlagSet. Флаги: -port (целое, по умолчанию 8080), -host (строка, по умолчанию localhost) и -debug (логический). Слова без флагов — имена файлов.\n\nВходные данные:\nОдна строка — аргументы через пробел. Строка может быть пустой.\n\nВыходные данные:\nТри строки: «адрес: host:port», «отладка: true» или «отладка: false», «файлов: k». Если разбор вернул ошибку, выведите одну строку «неверные аргументы».",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"bufio\"\n\t\"flag\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\nfunc main() {\n\tin := bufio.NewScanner(os.Stdin)\n\tin.Scan()\n\targs := strings.Fields(in.Text())\n\tfs := flag.NewFlagSet(\"server\", flag.ContinueOnError)\n\t// опишите флаги, вызовите fs.Parse(args) и выведите результат\n}",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"flag\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\nfunc main() {\n\tin := bufio.NewScanner(os.Stdin)\n\tin.Scan()\n\targs := strings.Fields(in.Text())\n\tfs := flag.NewFlagSet(\"server\", flag.ContinueOnError)\n\tport := fs.Int(\"port\", 8080, \"номер порта\")\n\thost := fs.String(\"host\", \"localhost\", \"адрес\")\n\tdebug := fs.Bool(\"debug\", false, \"подробный журнал\")\n\tif err := fs.Parse(args); err != nil {\n\t\tfmt.Println(\"неверные аргументы\")\n\t\treturn\n\t}\n\tfmt.Printf(\"адрес: %s:%d\\n\", *host, *port)\n\tfmt.Println(\"отладка:\", *debug)\n\tfmt.Println(\"файлов:\", len(fs.Args()))\n}",
    "method": "Функции Int, String и Bool возвращают указатели, поэтому при печати нужна звёздочка. Значения появляются после Parse. Неизвестный флаг или текст на месте числа дают ошибку, а подробности пакет сам пишет в поток ошибок.",
    "tests": [
     {
      "input": "-port 9000 -debug a.txt b.txt",
      "expected": "адрес: localhost:9000\nотладка: true\nфайлов: 2"
     },
     {
      "input": "-host=example.org",
      "expected": "адрес: example.org:8080\nотладка: false\nфайлов: 0"
     },
     {
      "input": "-port много",
      "expected": "неверные аргументы"
     }
    ]
   },
   {
    "q": "Посчитайте продажи по таблице CSV. В первой строке заголовок, поля: товар, количество, цена. В названии товара может быть запятая, тогда оно взято в кавычки. Строки с нечисловым количеством или ценой пропустите.\n\nВходные данные:\nТекст CSV до конца ввода: заголовок и от 1 до 100 строк по три поля.\n\nВыходные данные:\nДля каждой правильной строки «товар: сумма» в порядке ввода, затем строка «итого: s».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"encoding/csv\"\n\t\"fmt\"\n\t\"os\"\n\t\"strconv\"\n)\n\nfunc main() {\n\trows, err := csv.NewReader(os.Stdin).ReadAll()\n\tif err != nil {\n\t\tfmt.Println(\"ошибка:\", err)\n\t\treturn\n\t}\n\ttotal := 0\n\tfor _, row := range rows[1:] {\n\t\tcount, err1 := strconv.Atoi(row[1])\n\t\tprice, err2 := strconv.Atoi(row[2])\n\t\tif err1 != nil || err2 != nil {\n\t\t\tcontinue\n\t\t}\n\t\tfmt.Printf(\"%s: %d\\n\", row[0], count*price)\n\t\ttotal += count * price\n\t}\n\tfmt.Println(\"итого:\", total)\n}",
    "method": "Читателю CSV подходит любой io.Reader, в том числе os.Stdin. Он сам снимает кавычки и не путает запятую внутри названия с разделителем. Все поля приходят строками, числа получаем через strconv.Atoi.",
    "tests": [
     {
      "input": "товар,количество,цена\n\"Чай, чёрный\",2,120\nКофе,1,300",
      "expected": "Чай, чёрный: 240\nКофе: 300\nитого: 540"
     },
     {
      "input": "name,count,price\npen,много,5",
      "expected": "итого: 0"
     },
     {
      "input": "n,c,p\na,10,10\nb,x,1\n\"c \"\"big\"\"\",3,7",
      "expected": "a: 100\nc \"big\": 21\nитого: 121"
     }
    ]
   },
   {
    "q": "Отберите сотрудников из массива JSON и выведите результат красиво. Нужны только работающие (active равно true), по убыванию зарплаты.\n\nВходные данные:\nОдна строка — массив JSON. У каждого объекта поля name (строка), salary (целое число) и active (логическое). Зарплаты у всех разные.\n\nВыходные данные:\nМассив JSON с полями name и salary, напечатанный через json.MarshalIndent с отступом в два пробела. Если никто не подошёл, выведите [].",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"encoding/json\"\n\t\"fmt\"\n\t\"os\"\n\t\"slices\"\n)\n\ntype Input struct {\n\tName   string `json:\"name\"`\n\tSalary int    `json:\"salary\"`\n\tActive bool   `json:\"active\"`\n}\n\ntype Output struct {\n\tName   string `json:\"name\"`\n\tSalary int    `json:\"salary\"`\n}\n\nfunc main() {\n\tin := bufio.NewReader(os.Stdin)\n\tvar people []Input\n\tif err := json.NewDecoder(in).Decode(&people); err != nil {\n\t\tfmt.Println(\"ошибка:\", err)\n\t\treturn\n\t}\n\tresult := []Output{}\n\tfor _, p := range people {\n\t\tif p.Active {\n\t\t\tresult = append(result, Output{p.Name, p.Salary})\n\t\t}\n\t}\n\tslices.SortFunc(result, func(a, b Output) int { return b.Salary - a.Salary })\n\tdata, err := json.MarshalIndent(result, \"\", \"  \")\n\tif err != nil {\n\t\tfmt.Println(\"ошибка:\", err)\n\t\treturn\n\t}\n\tfmt.Println(string(data))\n}",
    "method": "Для вывода заводим отдельную структуру, тогда поле active не попадёт в ответ. Срез result создан как пустой, а не nil: nil превратился бы в null. Декодер читает прямо из потока, поэтому длина строки не важна.",
    "tests": [
     {
      "input": "[{\"name\":\"Анна\",\"salary\":100,\"active\":true},{\"name\":\"Ли\",\"salary\":90,\"active\":false},{\"name\":\"Олег\",\"salary\":150,\"active\":true}]",
      "expected": "[\n  {\n    \"name\": \"Олег\",\n    \"salary\": 150\n  },\n  {\n    \"name\": \"Анна\",\n    \"salary\": 100\n  }\n]"
     },
     {
      "input": "[{\"name\":\"A\",\"salary\":1,\"active\":false}]",
      "expected": "[]"
     },
     {
      "input": "[{\"active\":true,\"name\":\"B\",\"salary\":7}]",
      "expected": "[\n  {\n    \"name\": \"B\",\n    \"salary\": 7\n  }\n]"
     }
    ]
   },
   {
    "q": "Обработайте журнал сервера потоком, не собирая его в памяти. Найдите, сколько раз встретился каждый уровень и сколько времени прошло между первой и последней ошибкой.\n\nВходные данные:\nДо конца ввода строки вида «2027-01-02T10:00:00Z ERROR текст». Время в формате time.RFC3339 и идёт по возрастанию, уровень — одно слово. Строк от 1 до 1000.\n\nВыходные данные:\nСтроки «УРОВЕНЬ: количество» по алфавиту уровней. Затем строка «между ошибками: d», где d — длительность в стандартном виде Go, например 1h5m0s. Если ошибок меньше двух, вместо d напишите нет.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"maps\"\n\t\"os\"\n\t\"slices\"\n\t\"strings\"\n\t\"time\"\n)\n\nfunc main() {\n\tcounts := map[string]int{}\n\tvar first, last time.Time\n\tin := bufio.NewScanner(os.Stdin)\n\tfor in.Scan() {\n\t\tparts := strings.Fields(in.Text())\n\t\tif len(parts) < 2 {\n\t\t\tcontinue\n\t\t}\n\t\tlevel := parts[1]\n\t\tcounts[level]++\n\t\tif level != \"ERROR\" {\n\t\t\tcontinue\n\t\t}\n\t\tt, err := time.Parse(time.RFC3339, parts[0])\n\t\tif err != nil {\n\t\t\tcontinue\n\t\t}\n\t\tif first.IsZero() {\n\t\t\tfirst = t\n\t\t}\n\t\tlast = t\n\t}\n\tfor _, level := range slices.Sorted(maps.Keys(counts)) {\n\t\tfmt.Printf(\"%s: %d\\n\", level, counts[level])\n\t}\n\tif counts[\"ERROR\"] < 2 {\n\t\tfmt.Println(\"между ошибками: нет\")\n\t} else {\n\t\tfmt.Println(\"между ошибками:\", last.Sub(first))\n\t}\n}",
    "method": "Храним только счётчики и два момента, поэтому память не растёт вместе с журналом. Метод IsZero проверяет нулевое значение времени, то есть что первая ошибка ещё не встретилась. Разность моментов — Duration, при печати она сама превращается в вид 1h5m0s.",
    "tests": [
     {
      "input": "2027-01-02T10:00:00Z INFO старт\n2027-01-02T10:10:00Z ERROR диск\n2027-01-02T11:15:00Z ERROR сеть",
      "expected": "ERROR: 2\nINFO: 1\nмежду ошибками: 1h5m0s"
     },
     {
      "input": "2027-01-02T10:00:00Z WARN мало места",
      "expected": "WARN: 1\nмежду ошибками: нет"
     },
     {
      "input": "2026-12-31T23:59:30Z ERROR a\n2027-01-01T00:00:00Z INFO b\n2027-01-01T00:00:15Z ERROR c\n2027-01-01T00:00:20Z ERROR d",
      "expected": "ERROR: 3\nINFO: 1\nмежду ошибками: 50s"
     }
    ]
   },
   {
    "q": "Напишите список дел, который хранится в файле tasks.json. Каждая команда должна прочитать файл (если файла нет, список пуст), изменить список и записать его обратно. Номер нового дела на 1 больше количества дел в списке.\n\nВходные данные:\nДо конца ввода строки с командами: «add текст дела» или «done номер». Команд от 1 до 50.\n\nВыходные данные:\nДля «done» с несуществующим номером — строка «нет дела номер». После всех команд выведите содержимое файла tasks.json: массив JSON в одну строку с полями id, text и done. Поле done пропускается, если дело не выполнено.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"bufio\"\n\t\"encoding/json\"\n\t\"errors\"\n\t\"fmt\"\n\t\"os\"\n\t\"strconv\"\n\t\"strings\"\n)\n\ntype Task struct {\n\tID   int    `json:\"id\"`\n\tText string `json:\"text\"`\n\tDone bool   `json:\"done,omitempty\"`\n}\n\nfunc load() ([]Task, error) {\n\t// прочитайте файл; os.ErrNotExist — это пустой список, а не ошибка\n}\n\nfunc save(tasks []Task) error {\n\t// запишите файл\n}\n\nfunc main() {\n\t// команды\n}",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"encoding/json\"\n\t\"errors\"\n\t\"fmt\"\n\t\"os\"\n\t\"strconv\"\n\t\"strings\"\n)\n\nconst file = \"tasks.json\"\n\ntype Task struct {\n\tID   int    `json:\"id\"`\n\tText string `json:\"text\"`\n\tDone bool   `json:\"done,omitempty\"`\n}\n\nfunc load() ([]Task, error) {\n\tdata, err := os.ReadFile(file)\n\tif errors.Is(err, os.ErrNotExist) {\n\t\treturn []Task{}, nil\n\t}\n\tif err != nil {\n\t\treturn nil, err\n\t}\n\tvar tasks []Task\n\terr = json.Unmarshal(data, &tasks)\n\treturn tasks, err\n}\n\nfunc save(tasks []Task) error {\n\tdata, err := json.Marshal(tasks)\n\tif err != nil {\n\t\treturn err\n\t}\n\treturn os.WriteFile(file, data, 0o644)\n}\n\nfunc run(line string) error {\n\ttasks, err := load()\n\tif err != nil {\n\t\treturn err\n\t}\n\tcmd, arg, _ := strings.Cut(line, \" \")\n\tswitch cmd {\n\tcase \"add\":\n\t\ttasks = append(tasks, Task{ID: len(tasks) + 1, Text: arg})\n\tcase \"done\":\n\t\tid, err := strconv.Atoi(arg)\n\t\tif err != nil {\n\t\t\treturn err\n\t\t}\n\t\tif id < 1 || id > len(tasks) {\n\t\t\tfmt.Println(\"нет дела\", id)\n\t\t\tbreak\n\t\t}\n\t\ttasks[id-1].Done = true\n\t}\n\treturn save(tasks)\n}\n\nfunc main() {\n\tos.Remove(file)\n\tin := bufio.NewScanner(os.Stdin)\n\tfor in.Scan() {\n\t\tif err := run(in.Text()); err != nil {\n\t\t\tfmt.Println(\"ошибка:\", err)\n\t\t\treturn\n\t\t}\n\t}\n\tdata, err := os.ReadFile(file)\n\tif err != nil {\n\t\tfmt.Println(\"ошибка:\", err)\n\t\treturn\n\t}\n\tfmt.Println(string(data))\n}",
    "method": "Вся работа с файлом спрятана в load и save, остальной код о нём не знает. Отсутствие файла при первом запуске — норма. strings.Cut делит строку по первому пробелу на две части, поэтому в тексте дела могут быть пробелы. os.Remove в начале убирает файл от прошлого запуска.",
    "tests": [
     {
      "input": "add купить чай\nadd позвонить\ndone 2",
      "expected": "[{\"id\":1,\"text\":\"купить чай\"},{\"id\":2,\"text\":\"позвонить\",\"done\":true}]"
     },
     {
      "input": "done 1",
      "expected": "нет дела 1\n[]"
     },
     {
      "input": "add a\ndone 1\ndone 5\nadd b",
      "expected": "нет дела 5\n[{\"id\":1,\"text\":\"a\",\"done\":true},{\"id\":2,\"text\":\"b\"}]"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что сделает os.WriteFile, если файл уже существует?",
    "o": [
     "Допишет данные в конец",
     "Заменит всё содержимое",
     "Вернёт ошибку",
     "Создаст копию с другим именем"
    ],
    "a": 1,
    "e": "WriteFile записывает файл заново. Для дописывания открывают файл с флагом os.O_APPEND."
   },
   {
    "q": "Почему журнал на 5 ГБ не читают через os.ReadFile?",
    "o": [
     "Функция читает не больше 64 КБ",
     "Весь файл окажется в памяти",
     "Она не умеет читать текст",
     "Она закрывает файл слишком рано"
    ],
    "a": 1,
    "e": "Большие файлы читают по частям, например bufio.Scanner держит в памяти одну строку."
   },
   {
    "q": "Что будет, если забыть Flush у bufio.Writer?",
    "o": [
     "Файл не закроется",
     "Последняя часть данных не попадёт в файл",
     "Программа не скомпилируется",
     "Данные запишутся дважды"
    ],
    "a": 1,
    "e": "Writer копит данные в памяти, а остаток отправляет только Flush."
   },
   {
    "q": "Структура с полями name и age превратилась в {}. Почему?",
    "o": [
     "Поля с маленькой буквы пакет json не видит",
     "Не вызван Flush",
     "Забыт указатель в Marshal",
     "Структура слишком маленькая"
    ],
    "a": 0,
    "e": "Пакет работает только с экспортированными полями, то есть с большой буквы."
   },
   {
    "q": "Что делает тег json:\"email,omitempty\"?",
    "o": [
     "Проверяет, что почта не пустая",
     "Делает поле обязательным",
     "Записывает вместо пустого значения null",
     "Пропускает поле при записи, если оно пустое"
    ],
    "a": 3,
    "e": "Пустые значения — это 0, пустая строка, false, nil и пустой срез или словарь."
   },
   {
    "q": "Какой шаблон даёт дату вида 05.03.2027?",
    "o": [
     "02.01.2006",
     "DD.MM.YYYY",
     "01.02.2006",
     "dd.mm.2006"
    ],
    "a": 0,
    "e": "В Go шаблон — образцовая дата: день 02, месяц 01, год 2006."
   },
   {
    "q": "Что вернёт time.Parse для 31.02.2026 с подходящим шаблоном?",
    "o": [
     "Дату 3 марта",
     "Нулевое время без ошибки",
     "Ошибку",
     "Дату 28 февраля"
    ],
    "a": 2,
    "e": "Такого дня нет, и Parse сообщает об этом."
   },
   {
    "q": "Когда в указателях пакета flag появляются введённые значения?",
    "o": [
     "Сразу после flag.Int",
     "После вызова flag.Parse",
     "После первого чтения указателя",
     "До запуска main"
    ],
    "a": 1,
    "e": "До Parse в них лежат значения по умолчанию."
   },
   {
    "q": "Почему строку CSV не стоит делить через strings.Split?",
    "o": [
     "Split работает только с пробелами",
     "Split медленнее на коротких строках",
     "Запятая может стоять внутри поля в кавычках",
     "В CSV не бывает запятых"
    ],
    "a": 2,
    "e": "encoding/csv знает правила кавычек и не разрежет такое поле."
   },
   {
    "q": "Какой тип получит число из JSON, прочитанного в map[string]any?",
    "o": [
     "float64",
     "int",
     "string",
     "json.Int"
    ],
    "a": 0,
    "e": "В JSON один вид чисел, и без подсказки пакет выбирает float64."
   }
  ]
 },
 {
  "id": "go-5-1",
  "body": "## Зачем писать тесты\nВы изменили одну функцию, а сломалась другая, в соседнем файле. Вручную проверять всю программу после каждой правки невозможно. **Автоматический тест** — это код, который вызывает ваш код и сравнивает результат с ожидаемым. Запуск занимает секунды, и его можно повторять сколько угодно раз.\n\nТесты дают три вещи: вы смело меняете код, видите ошибку до пользователей и получаете живые примеры того, как функция должна работать. В Go для тестов ничего устанавливать не нужно: есть пакет `testing` и команда `go test`.\n\nПакет `testing` работает только на компьютере с установленным Go, в этом приложении его нет. Поэтому настоящие тесты показаны как текст — создайте папку на своём компьютере и запустите их, — а в задачах вы построите те же приёмы обычными программами.\n\n## Первый тест и go test\nПусть в файле `price.go` лежит функция:\n```text\npackage shop\n\nimport \"errors\"\n\nvar ErrPercent = errors.New(\"скидка должна быть от 0 до 100\")\n\nfunc Discount(price, percent int) (int, error) {\n\tif percent < 0 || percent > 100 {\n\t\treturn 0, ErrPercent\n\t}\n\treturn price * (100 - percent) / 100, nil\n}\n```\nТест кладут рядом, в файл `price_test.go`. Правила имён строгие:\n- имя файла заканчивается на `_test.go`, в готовую программу такой файл не попадает;\n- имя функции начинается с `Test`, дальше большая буква;\n- функция принимает один аргумент `t *testing.T` и ничего не возвращает.\n\n```text\npackage shop\n\nimport \"testing\"\n\nfunc TestDiscountSimple(t *testing.T) {\n\tgot, err := Discount(200, 10)\n\tif err != nil {\n\t\tt.Fatalf(\"неожиданная ошибка: %v\", err)\n\t}\n\tif got != 180 {\n\t\tt.Errorf(\"Discount(200, 10) = %d, ожидалось %d\", got, 180)\n\t}\n}\n```\nТест считается успешным, если он не сообщил об ошибке. Сообщают о ней двумя способами:\n- `t.Errorf` — записать ошибку и **продолжить** тест, так за один запуск видно все несовпадения;\n- `t.Fatalf` — записать ошибку и **остановить** этот тест, когда продолжать нет смысла.\n\nВ сообщении пишут, что вызвали, что получили и что ожидали. Тогда причину видно без запуска отладчика. Если ошибиться в ожидании и написать 181, команда `go test` ответит так:\n```text\n--- FAIL: TestDiscountSimple (0.00s)\n    price_test.go:11: Discount(200, 10) = 180, ожидалось 181\nFAIL\n```\nПолезные варианты команды:\n- `go test ./...` — все пакеты проекта;\n- `go test -v` — показать каждый тест;\n- `go test -run Discount` — только тесты, чьё имя подходит под образец;\n- `go test -race ./...` — вместе с детектором гонок;\n- `go test -count=1` — не брать прошлый результат из кеша.\n\n## Табличные тесты\nОдного примера мало. Нужны границы (0 и 100), ошибочные данные, пустые значения. Копировать тест десять раз неудобно, поэтому в Go принято писать **таблицу случаев** и один цикл:\n```text\nfunc TestDiscount(t *testing.T) {\n\ttests := []struct {\n\t\tname    string\n\t\tprice   int\n\t\tpercent int\n\t\twant    int\n\t\twantErr error\n\t}{\n\t\t{\"обычная скидка\", 200, 10, 180, nil},\n\t\t{\"без скидки\", 200, 0, 200, nil},\n\t\t{\"бесплатно\", 200, 100, 0, nil},\n\t\t{\"больше ста\", 200, 101, 0, ErrPercent},\n\t}\n\tfor _, tt := range tests {\n\t\tt.Run(tt.name, func(t *testing.T) {\n\t\t\tgot, err := Discount(tt.price, tt.percent)\n\t\t\tif !errors.Is(err, tt.wantErr) {\n\t\t\t\tt.Fatalf(\"ошибка %v, ожидалась %v\", err, tt.wantErr)\n\t\t\t}\n\t\t\tif got != tt.want {\n\t\t\t\tt.Errorf(\"получили %d, ожидали %d\", got, tt.want)\n\t\t\t}\n\t\t})\n\t}\n}\n```\nТип элементов описан прямо на месте: `[]struct{...}` — срез структур без имени. Новый случай — это одна новая строка. Саму идею можно попробовать и без пакета `testing`:\n```go\npackage main\n\nimport \"fmt\"\n\nfunc Abs(n int) int {\n\tif n < 0 {\n\t\treturn -n\n\t}\n\treturn n\n}\n\nfunc main() {\n\ttests := []struct {\n\t\tname     string\n\t\tin, want int\n\t}{\n\t\t{\"положительное\", 5, 5},\n\t\t{\"ноль\", 0, 0},\n\t\t{\"отрицательное\", -3, 3},\n\t}\n\tfor _, tt := range tests {\n\t\tif got := Abs(tt.in); got != tt.want {\n\t\t\tfmt.Printf(\"FAIL %s: получили %d, ожидали %d\\n\", tt.name, got, tt.want)\n\t\t\tcontinue\n\t\t}\n\t\tfmt.Println(\"PASS\", tt.name)\n\t\t// PASS положительное\n\t\t// PASS ноль\n\t\t// PASS отрицательное\n\t}\n}\n```\n\n> Какие случаи брать в таблицу? Обычный, пустой, нулевой, отрицательный, обе границы и по одному значению за каждой границей. Нашли ошибку в работе — сначала добавьте случай, который её показывает, потом исправляйте.\n\n## Подтесты\nВызов `t.Run(имя, функция)` создаёт **подтест**. В отчёте у каждого случая своя строка, а `t.Fatalf` останавливает только его, остальные продолжаются:\n```text\n=== RUN   TestDiscount\n--- PASS: TestDiscount (0.00s)\n    --- PASS: TestDiscount/обычная_скидка (0.00s)\n    --- PASS: TestDiscount/больше_ста (0.00s)\n```\nПробелы в имени заменяются подчёркиванием. Один случай запускают так: `go test -run 'TestDiscount/больше_ста'`.\n\nПолезные помощники:\n- `t.Helper()` — первая строка вспомогательной функции проверки, тогда в отчёте будет место вызова, а не сама функция;\n- `t.Cleanup(f)` — выполнить `f` после теста;\n- `t.TempDir()` — временная папка, которая удалится сама;\n- `t.Parallel()` — разрешить тесту идти одновременно с другими такими же.\n\n## Покрытие\n**Покрытие** показывает, какая часть команд выполнилась во время тестов:\n```text\ngo test -cover\ncoverage: 75.0% of statements\n\ngo test -coverprofile=cover.out\ngo tool cover -html=cover.out\n```\nПоследняя команда открывает страницу, где непроверенные строки выделены красным. Это хороший способ найти забытую ветку с ошибкой. Но высокая цифра не доказывает качество: строка может выполниться, а её результат никто не сравнил. Смотрите на важные места, а не гонитесь за 100%.\n\n## Заглушки через интерфейсы\nКак проверить функцию, которая отправляет письма или смотрит на часы? Настоящие письма в тесте не нужны, а время каждый раз другое. Решение — зависеть от маленького интерфейса и в тесте подставить **заглушку**, простую подделку:\n```go\npackage main\n\nimport \"fmt\"\n\ntype Sender interface {\n\tSend(to, text string) error\n}\n\n// Welcome проверяем, Sender подменяем\nfunc Welcome(s Sender, name string) error {\n\tif name == \"\" {\n\t\treturn fmt.Errorf(\"пустое имя\")\n\t}\n\treturn s.Send(name, \"Добро пожаловать!\")\n}\n\n// заглушка запоминает вызовы\ntype fakeSender struct {\n\tsent []string\n\terr  error\n}\n\nfunc (f *fakeSender) Send(to, text string) error {\n\tif f.err != nil {\n\t\treturn f.err\n\t}\n\tf.sent = append(f.sent, to+\": \"+text)\n\treturn nil\n}\n\nfunc main() {\n\tf := &fakeSender{}\n\tfmt.Println(Welcome(f, \"Анна\"), f.sent) // <nil> [Анна: Добро пожаловать!]\n\n\tf = &fakeSender{err: fmt.Errorf(\"почта недоступна\")}\n\tfmt.Println(Welcome(f, \"Анна\")) // почта недоступна\n}\n```\nЗаглушка умеет две вещи: помнить, с чем её вызвали, и притворяться сломанной. Так проверяют ветки с ошибками, которые в жизни трудно вызвать. Интерфейс описывают рядом с функцией, которая его **использует**, и включают в него только нужные методы.\n\nСо временем поступают так же: функция получает `now func() time.Time`. В программе передают `time.Now`, в тесте — функцию с постоянной датой. Для кода с таймерами и горутинами есть пакет `testing/synctest` (с Go 1.25): внутри него часы виртуальные, и ожидание часа проходит мгновенно.\n\n## Бенчмарки\n**Бенчмарк** измеряет скорость. Имя начинается с `Benchmark`, аргумент — `b *testing.B`, а измеряемый код стоит в цикле `b.Loop()`:\n```text\nfunc BenchmarkReverse(b *testing.B) {\n\tfor b.Loop() {\n\t\tReverse(\"привет, мир\")\n\t}\n}\n\ngo test -bench=. -benchmem\nBenchmarkReverse-4   12592593   87.59 ns/op   0 B/op   0 allocs/op\n```\nЧитаем слева направо: имя и число ядер, сколько раз выполнился цикл, сколько наносекунд занял один проход, сколько байт и выделений памяти пришлось на проход. Число повторов Go подбирает сам. В старом коде вы встретите цикл `for i := 0; i < b.N; i++`, он делает то же самое. На разных компьютерах числа разные, поэтому сравнивают только измерения с одной машины.\n\n## Фаззинг\nВ таблицу попадают случаи, о которых вы подумали. **Фаззинг** ищет те, о которых не подумали: Go придумывает тысячи входных данных и следит, не сломается ли что-нибудь.\n```text\nfunc FuzzReverse(f *testing.F) {\n\tf.Add(\"привет\") // пример, с которого начать\n\tf.Fuzz(func(t *testing.T, s string) {\n\t\tif !utf8.ValidString(s) {\n\t\t\tt.Skip() // такие строки не рассматриваем\n\t\t}\n\t\tif Reverse(Reverse(s)) != s {\n\t\t\tt.Errorf(\"двойной переворот изменил строку %q\", s)\n\t\t}\n\t})\n}\n\ngo test -fuzz=FuzzReverse -fuzztime=30s\n```\nПравильный ответ для случайных данных неизвестен, поэтому проверяют **свойство**, которое верно всегда: двойной переворот возвращает исходную строку, после сортировки каждый элемент не меньше предыдущего, функция не паникует. Найденный плохой пример Go сохранит в папку `testdata/fuzz`, и дальше он будет проверяться при каждом обычном `go test`.\n\nВот ошибка, которую фаззинг находит за мгновение: переворот по байтам ломает русские буквы.\n```go\nbad := func(s string) string {\n\tb := []byte(s)\n\tslices.Reverse(b)\n\treturn string(b)\n}\nfor _, s := range []string{\"go\", \"я\"} {\n\tfmt.Println(s, utf8.ValidString(bad(s)))\n\t// go true\n\t// я false\n}\n```\n\n## Типичные ошибки\n- Тест повторяет формулу из кода. Ожидаемое значение пишите числом, посчитанным вручную.\n- Тесты зависят друг от друга или от порядка обхода `map`.\n- Тест ждёт горутину через `time.Sleep`: иногда времени не хватит. Ждите через канал или `WaitGroup`.\n- Проверяется только удачный путь, а ошибки — нет.\n\n## Итоги\n- Тест лежит в файле `_test.go`, называется `TestИмя` и запускается через `go test`.\n- `Errorf` продолжает тест, `Fatalf` останавливает.\n- Таблица случаев и `t.Run` — обычный стиль Go.\n- Покрытие показывает непроверенные места, но не качество проверок.\n- Почту, время и базу подменяют заглушкой через маленький интерфейс.\n- Бенчмарк измеряет скорость, фаззинг ищет неожиданные данные по свойству.",
  "tasks": [
   {
    "q": "Напишите функцию Discount и проверьте её таблицей случаев. Функция возвращает цену после скидки: price * (100 - percent) / 100 в целых числах. Случаи приходят из ввода, ожидание в них может быть неправильным — это нужно заметить.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). Дальше n строк: имя случая (одно слово), цена, скидка в процентах (от 0 до 100) и ожидаемый ответ.\n\nВыходные данные:\nДля каждого случая строка «PASS имя» или «FAIL имя: получили a, ожидали b».",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\nfunc Discount(price, percent int) int {\n\treturn 0 // напишите формулу\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tfor range n {\n\t\tvar name string\n\t\tvar price, percent, want int\n\t\tfmt.Scan(&name, &price, &percent, &want)\n\t\tgot := Discount(price, percent)\n\t\t// сравните got и want\n\t}\n}",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc Discount(price, percent int) int {\n\treturn price * (100 - percent) / 100\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tfor range n {\n\t\tvar name string\n\t\tvar price, percent, want int\n\t\tfmt.Scan(&name, &price, &percent, &want)\n\t\tgot := Discount(price, percent)\n\t\tif got != want {\n\t\t\tfmt.Printf(\"FAIL %s: получили %d, ожидали %d\\n\", name, got, want)\n\t\t\tcontinue\n\t\t}\n\t\tfmt.Println(\"PASS\", name)\n\t}\n}",
    "method": "Каждая строка ввода — одна строка таблицы. Цикл не останавливается на ошибке: так ведёт себя Errorf, и за один запуск видны все несовпадения.",
    "tests": [
     {
      "input": "3\nобычная 200 10 180\nноль 200 0 200\nошибка 200 50 90",
      "expected": "PASS обычная\nPASS ноль\nFAIL ошибка: получили 100, ожидали 90"
     },
     {
      "input": "1\nбесплатно 999 100 0",
      "expected": "PASS бесплатно"
     },
     {
      "input": "2\nокругление 99 50 50\nмалая 1 1 0",
      "expected": "FAIL округление: получили 49, ожидали 50\nPASS малая"
     }
    ]
   },
   {
    "q": "Посчитайте покрытие. Функция состоит из нескольких команд с номерами от 1 до n. Про каждый тест известно, какие команды он выполнил. Найдите процент команд, которые выполнил хотя бы один тест, и список забытых команд.\n\nВходные данные:\nВ первой строке два целых числа: n — команд (от 1 до 100) и m — тестов (от 0 до 20). Дальше m строк: число k и k номеров команд.\n\nВыходные данные:\nПервая строка вида «покрытие: 75.0%» с одним знаком после точки. Вторая строка — номера невыполненных команд по возрастанию через пробел или слова «забытых нет».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tvar n, m int\n\tfmt.Scan(&n, &m)\n\tcovered := map[int]bool{}\n\tfor range m {\n\t\tvar k int\n\t\tfmt.Scan(&k)\n\t\tfor range k {\n\t\t\tvar id int\n\t\t\tfmt.Scan(&id)\n\t\t\tcovered[id] = true\n\t\t}\n\t}\n\tfmt.Printf(\"покрытие: %.1f%%\\n\", float64(len(covered))*100/float64(n))\n\tif len(covered) == n {\n\t\tfmt.Println(\"забытых нет\")\n\t\treturn\n\t}\n\tfirst := true\n\tfor id := 1; id <= n; id++ {\n\t\tif covered[id] {\n\t\t\tcontinue\n\t\t}\n\t\tif !first {\n\t\t\tfmt.Print(\" \")\n\t\t}\n\t\tfirst = false\n\t\tfmt.Print(id)\n\t}\n\tfmt.Println()\n}",
    "method": "Одну команду могут выполнить несколько тестов, поэтому нужно множество, а не счётчик. Процент — размер множества, делённый на n. Так же считает и go test -cover.",
    "tests": [
     {
      "input": "4 2\n2 1 2\n2 2 3",
      "expected": "покрытие: 75.0%\n4"
     },
     {
      "input": "3 1\n3 1 2 3",
      "expected": "покрытие: 100.0%\nзабытых нет"
     },
     {
      "input": "6 0",
      "expected": "покрытие: 0.0%\n1 2 3 4 5 6"
     }
    ]
   },
   {
    "q": "Функция Greeting здоровается по времени суток, но вызывать в ней time.Now нельзя: её не получится проверить. Сделайте так, чтобы функция получала источник времени now func() time.Time, и подставьте в него заглушку. С 5 до 11 часов — «Доброе утро», с 12 до 17 — «Добрый день», с 18 до 22 — «Добрый вечер», иначе «Доброй ночи».\n\nВходные данные:\nВ первой строке целое число n (от 1 до 24). Во второй строке n целых чисел — часы (от 0 до 23), которые должна показать заглушка.\n\nВыходные данные:\nn строк вида «7: Доброе утро».",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"time\"\n)\n\nfunc Greeting(now func() time.Time) string {\n\thour := now().Hour()\n\t_ = hour // выберите приветствие\n\treturn \"\"\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tfor range n {\n\t\tvar h int\n\t\tfmt.Scan(&h)\n\t\t// создайте заглушку, которая возвращает time.Date(2027, 1, 2, h, 0, 0, 0, time.UTC)\n\t}\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"time\"\n)\n\nfunc Greeting(now func() time.Time) string {\n\thour := now().Hour()\n\tswitch {\n\tcase hour >= 5 && hour <= 11:\n\t\treturn \"Доброе утро\"\n\tcase hour >= 12 && hour <= 17:\n\t\treturn \"Добрый день\"\n\tcase hour >= 18 && hour <= 22:\n\t\treturn \"Добрый вечер\"\n\t}\n\treturn \"Доброй ночи\"\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tfor range n {\n\t\tvar h int\n\t\tfmt.Scan(&h)\n\t\tfake := func() time.Time {\n\t\t\treturn time.Date(2027, 1, 2, h, 0, 0, 0, time.UTC)\n\t\t}\n\t\tfmt.Printf(\"%d: %s\\n\", h, Greeting(fake))\n\t}\n}",
    "method": "Источник времени стал аргументом. В настоящей программе туда передают time.Now, а в тесте — функцию с нужным часом. Проверять важнее всего границы: 4 и 5, 11 и 12, 17 и 18, 22 и 23.",
    "tests": [
     {
      "input": "4\n5 12 18 23",
      "expected": "5: Доброе утро\n12: Добрый день\n18: Добрый вечер\n23: Доброй ночи"
     },
     {
      "input": "3\n4 11 17",
      "expected": "4: Доброй ночи\n11: Доброе утро\n17: Добрый день"
     },
     {
      "input": "2\n22 0",
      "expected": "22: Добрый вечер\n0: Доброй ночи"
     }
    ]
   },
   {
    "q": "Проверьте регистрацию с помощью заглушки почты. Функция Register не принимает пустое имя (в вводе это знак -) и имя, которое уже занято, а после успешной регистрации отправляет письмо через интерфейс Sender. Заглушка запоминает адресатов и может притворяться сломанной. Если письмо не отправилось, пользователь всё равно зарегистрирован.\n\nВходные данные:\nВ первой строке слово ok или broken — работает ли почта. Дальше до конца ввода имена, по одному в строке (не больше 50).\n\nВыходные данные:\nДля каждого имени строка: «имя: готово», «имя: занято», «пустое имя» или «имя: письмо не отправлено». В конце строка «писем: k» — сколько писем приняла заглушка.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\ntype Sender interface {\n\tSend(to string) error\n}\n\ntype fakeSender struct {\n\tsent   []string\n\tbroken bool\n}\n\n// напишите метод Send у *fakeSender\n\nvar (\n\tErrEmpty = errors.New(\"пустое имя\")\n\tErrTaken = errors.New(\"занято\")\n\tErrMail  = errors.New(\"письмо не отправлено\")\n)\n\nfunc Register(users map[string]bool, s Sender, name string) error {\n\treturn nil // напишите проверки\n}\n\nfunc main() {\n}",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\ntype Sender interface {\n\tSend(to string) error\n}\n\ntype fakeSender struct {\n\tsent   []string\n\tbroken bool\n}\n\nfunc (f *fakeSender) Send(to string) error {\n\tif f.broken {\n\t\treturn errors.New(\"нет связи\")\n\t}\n\tf.sent = append(f.sent, to)\n\treturn nil\n}\n\nvar (\n\tErrEmpty = errors.New(\"пустое имя\")\n\tErrTaken = errors.New(\"занято\")\n\tErrMail  = errors.New(\"письмо не отправлено\")\n)\n\nfunc Register(users map[string]bool, s Sender, name string) error {\n\tif name == \"\" {\n\t\treturn ErrEmpty\n\t}\n\tif users[name] {\n\t\treturn ErrTaken\n\t}\n\tusers[name] = true\n\tif err := s.Send(name); err != nil {\n\t\treturn fmt.Errorf(\"%w: %v\", ErrMail, err)\n\t}\n\treturn nil\n}\n\nfunc main() {\n\tvar mode string\n\tfmt.Scan(&mode)\n\tsender := &fakeSender{broken: mode == \"broken\"}\n\tusers := map[string]bool{}\n\tfor {\n\t\tvar name string\n\t\tif _, err := fmt.Scan(&name); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tif name == \"-\" {\n\t\t\tname = \"\"\n\t\t}\n\t\terr := Register(users, sender, name)\n\t\tswitch {\n\t\tcase err == nil:\n\t\t\tfmt.Printf(\"%s: готово\\n\", name)\n\t\tcase errors.Is(err, ErrEmpty):\n\t\t\tfmt.Println(\"пустое имя\")\n\t\tcase errors.Is(err, ErrTaken):\n\t\t\tfmt.Printf(\"%s: занято\\n\", name)\n\t\tcase errors.Is(err, ErrMail):\n\t\t\tfmt.Printf(\"%s: письмо не отправлено\\n\", name)\n\t\t}\n\t}\n\tfmt.Println(\"писем:\", len(sender.sent))\n}",
    "method": "Register знает только интерфейс с одним методом, поэтому ей всё равно, настоящая перед ней почта или заглушка. Поле broken позволяет проверить ветку с ошибкой, которую на настоящей почте вызвать трудно. Ошибки различаем через errors.Is.",
    "tests": [
     {
      "input": "ok\nanna\n-\nanna",
      "expected": "anna: готово\nпустое имя\nanna: занято\nписем: 1"
     },
     {
      "input": "broken\noleg\noleg",
      "expected": "oleg: письмо не отправлено\noleg: занято\nписем: 0"
     },
     {
      "input": "ok\na\nb\nc",
      "expected": "a: готово\nb: готово\nc: готово\nписем: 3"
     }
    ]
   },
   {
    "q": "Сравните результаты бенчмарков до и после изменения кода. Для каждой функции найдите, во сколько раз изменилось время.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 20). Дальше n строк: имя функции, время до в ns/op и время после в ns/op (дробные числа больше нуля).\n\nВыходные данные:\nn строк вида «имя: быстрее в 2.00 раза» или «имя: медленнее в 1.50 раза» (число с двумя знаками). Если время изменилось меньше чем на 5% от прежнего, выведите «имя: без изменений».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"math\"\n)\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tfor range n {\n\t\tvar name string\n\t\tvar before, after float64\n\t\tfmt.Scan(&name, &before, &after)\n\t\tswitch {\n\t\tcase math.Abs(after-before)/before < 0.05:\n\t\t\tfmt.Printf(\"%s: без изменений\\n\", name)\n\t\tcase after < before:\n\t\t\tfmt.Printf(\"%s: быстрее в %.2f раза\\n\", name, before/after)\n\t\tdefault:\n\t\t\tfmt.Printf(\"%s: медленнее в %.2f раза\\n\", name, after/before)\n\t\t}\n\t}\n}",
    "method": "Измерения всегда немного «дрожат», поэтому маленькую разницу считаем шумом. Отношение берём так, чтобы оно было больше единицы: большее время делим на меньшее.",
    "tests": [
     {
      "input": "3\nReverse 200 100\nSort 100 150\nJoin 100 102",
      "expected": "Reverse: быстрее в 2.00 раза\nSort: медленнее в 1.50 раза\nJoin: без изменений"
     },
     {
      "input": "1\nParse 87.5 25",
      "expected": "Parse: быстрее в 3.50 раза"
     },
     {
      "input": "2\nA 100 95\nB 100 104.9",
      "expected": "A: быстрее в 1.05 раза\nB: без изменений"
     }
    ]
   },
   {
    "q": "Проверьте свойство, как это делает фаззинг. Функция Compress сжимает строку: вместо каждой группы одинаковых знаков пишет знак и длину группы, например aaab превращается в a3b1. Функция Expand раскрывает обратно. Свойство: Expand(Compress(s)) равно s. Напишите обе функции и проверьте свойство для каждой строки.\n\nВходные данные:\nДо конца ввода строки из букв (без цифр и пробелов), длиной от 1 до 100 знаков, не больше 50 строк.\n\nВыходные данные:\nДля каждой строки: сжатый вид, пробел и слово ок, если свойство выполнено, или слово сломано.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n\t\"unicode\"\n)\n\nfunc Compress(s string) string {\n\tvar b strings.Builder\n\tr := []rune(s)\n\tfor i := 0; i < len(r); {\n\t\tj := i\n\t\tfor j < len(r) && r[j] == r[i] {\n\t\t\tj++\n\t\t}\n\t\tfmt.Fprintf(&b, \"%c%d\", r[i], j-i)\n\t\ti = j\n\t}\n\treturn b.String()\n}\n\nfunc Expand(s string) string {\n\tvar b strings.Builder\n\tvar letter rune\n\tcount := 0\n\tfor _, c := range s {\n\t\tif unicode.IsDigit(c) {\n\t\t\tcount = count*10 + int(c-'0')\n\t\t\tcontinue\n\t\t}\n\t\tb.WriteString(strings.Repeat(string(letter), count))\n\t\tletter, count = c, 0\n\t}\n\tb.WriteString(strings.Repeat(string(letter), count))\n\treturn b.String()\n}\n\nfunc main() {\n\tin := bufio.NewScanner(os.Stdin)\n\tfor in.Scan() {\n\t\ts := in.Text()\n\t\tpacked := Compress(s)\n\t\tif Expand(packed) == s {\n\t\t\tfmt.Println(packed, \"ок\")\n\t\t} else {\n\t\t\tfmt.Println(packed, \"сломано\")\n\t\t}\n\t}\n}",
    "method": "Работаем с рунами, иначе русские буквы сломаются. Длина группы бывает больше 9, поэтому Expand собирает число из нескольких цифр. Свойство туда и обратно — одно из самых полезных: оно не требует знать правильный ответ.",
    "tests": [
     {
      "input": "aaab\nabc",
      "expected": "a3b1 ок\na1b1c1 ок"
     },
     {
      "input": "яяяя",
      "expected": "я4 ок"
     },
     {
      "input": "zzzzzzzzzzzz\nттаа",
      "expected": "z12 ок\nт2а2 ок"
     }
    ]
   },
   {
    "q": "Напишите функцию ParseAge, которая переводит текст в возраст от 0 до 150, и проверьте в таблице не только ответы, но и виды ошибок. Ошибки: ErrSyntax — не число, ErrRange — число вне границ. Сравнивайте их через errors.Is.\n\nВходные данные:\nДо конца ввода строки по два слова: текст и ожидание — число, слово syntax или слово range. Строк не больше 50.\n\nВыходные данные:\nДля каждой строки PASS или FAIL, последней строкой «прошло a из b».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n\t\"strconv\"\n)\n\nvar (\n\tErrSyntax = errors.New(\"не число\")\n\tErrRange  = errors.New(\"вне границ\")\n)\n\nfunc ParseAge(s string) (int, error) {\n\tn, err := strconv.Atoi(s)\n\tif err != nil {\n\t\treturn 0, fmt.Errorf(\"возраст %q: %w\", s, ErrSyntax)\n\t}\n\tif n < 0 || n > 150 {\n\t\treturn 0, fmt.Errorf(\"возраст %d: %w\", n, ErrRange)\n\t}\n\treturn n, nil\n}\n\nfunc check(text, want string) bool {\n\tgot, err := ParseAge(text)\n\tswitch want {\n\tcase \"syntax\":\n\t\treturn errors.Is(err, ErrSyntax)\n\tcase \"range\":\n\t\treturn errors.Is(err, ErrRange)\n\t}\n\treturn err == nil && strconv.Itoa(got) == want\n}\n\nfunc main() {\n\tpassed, total := 0, 0\n\tfor {\n\t\tvar text, want string\n\t\tif _, err := fmt.Scan(&text, &want); err != nil {\n\t\t\tbreak\n\t\t}\n\t\ttotal++\n\t\tif check(text, want) {\n\t\t\tpassed++\n\t\t\tfmt.Println(\"PASS\")\n\t\t} else {\n\t\t\tfmt.Println(\"FAIL\")\n\t\t}\n\t}\n\tfmt.Printf(\"прошло %d из %d\\n\", passed, total)\n}",
    "method": "Ошибка обёрнута через %w, поэтому её текст может содержать подробности, а errors.Is всё равно узнает вид. Сравнивать тексты ошибок в тестах не стоит: любая правка сообщения сломает тест.",
    "tests": [
     {
      "input": "20 20\nabc syntax\n151 range",
      "expected": "PASS\nPASS\nPASS\nпрошло 3 из 3"
     },
     {
      "input": "-1 syntax\n150 150",
      "expected": "FAIL\nPASS\nпрошло 1 из 2"
     },
     {
      "input": "0 0\n2.5 range\n-1 -1",
      "expected": "PASS\nFAIL\nFAIL\nпрошло 1 из 3"
     }
    ]
   },
   {
    "q": "Разберите подробный отчёт go test и найдите упавшие тесты. Тест считается упавшим, если его строка содержит «--- FAIL:». Если упал подтест, go test помечает упавшим и его родителя, но в вашем отчёте нужны только самые глубокие: родителя не выводите, если в списке есть его упавший подтест.\n\nВходные данные:\nДо конца ввода строки отчёта. Нужные строки имеют вид «--- PASS: имя (0.00s)» или «--- FAIL: имя (0.00s)», перед ними могут быть пробелы. Имена подтестов пишутся через знак /, пробелов в именах нет. Остальные строки пропустите.\n\nВыходные данные:\nИмена упавших тестов без лишних родителей в порядке появления, каждое в своей строке. Затем строка «PASS: a, FAIL: b» — сколько всего строк каждого вида в отчёте.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\nfunc main() {\n\tvar failed []string\n\tpass := 0\n\tin := bufio.NewScanner(os.Stdin)\n\tfor in.Scan() {\n\t\tparts := strings.Fields(in.Text())\n\t\tif len(parts) < 3 || parts[0] != \"---\" {\n\t\t\tcontinue\n\t\t}\n\t\tswitch parts[1] {\n\t\tcase \"PASS:\":\n\t\t\tpass++\n\t\tcase \"FAIL:\":\n\t\t\tfailed = append(failed, parts[2])\n\t\t}\n\t}\n\tfor _, name := range failed {\n\t\tparent := false\n\t\tfor _, other := range failed {\n\t\t\tif strings.HasPrefix(other, name+\"/\") {\n\t\t\t\tparent = true\n\t\t\t}\n\t\t}\n\t\tif !parent {\n\t\t\tfmt.Println(name)\n\t\t}\n\t}\n\tfmt.Printf(\"PASS: %d, FAIL: %d\\n\", pass, len(failed))\n}",
    "method": "Функция Fields отбрасывает отступы и делит строку на слова. Родителя узнаём по началу имени, обязательно вместе со знаком /: иначе TestAdd показался бы родителем TestAddUser.",
    "tests": [
     {
      "input": "=== RUN   TestDiscount\n--- FAIL: TestDiscount (0.00s)\n    --- PASS: TestDiscount/обычная (0.00s)\n    --- FAIL: TestDiscount/граница (0.00s)",
      "expected": "TestDiscount/граница\nPASS: 1, FAIL: 2"
     },
     {
      "input": "--- PASS: TestA (0.00s)\nPASS\nok shop 0.005s",
      "expected": "PASS: 1, FAIL: 0"
     },
     {
      "input": "--- FAIL: TestAdd (0.00s)\n--- FAIL: TestAddUser (0.01s)\n    --- FAIL: TestAddUser/пустой (0.00s)",
      "expected": "TestAdd\nTestAddUser/пустой\nPASS: 0, FAIL: 3"
     }
    ]
   },
   {
    "q": "Большой вывод программы удобно сравнивать с сохранённым образцом, такой файл называют golden file. Сравните полученный текст с образцом построчно и покажите отличия.\n\nВходные данные:\nСначала строки образца, затем строка из трёх знаков равенства (===), затем строки полученного текста до конца ввода. Сами тексты такой строки не содержат, каждый не длиннее 50 строк.\n\nВыходные данные:\nЕсли тексты одинаковы — слово совпадает. Иначе для каждой отличающейся строки «строка i: ожидали \"a\", получили \"b\"». Если в одном из текстов строки нет, на её месте пишите нет без кавычек.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strconv\"\n)\n\nfunc show(lines []string, i int) string {\n\tif i >= len(lines) {\n\t\treturn \"нет\"\n\t}\n\treturn strconv.Quote(lines[i])\n}\n\nfunc main() {\n\tvar want, got []string\n\tsecond := false\n\tin := bufio.NewScanner(os.Stdin)\n\tfor in.Scan() {\n\t\tline := in.Text()\n\t\tswitch {\n\t\tcase line == \"===\":\n\t\t\tsecond = true\n\t\tcase second:\n\t\t\tgot = append(got, line)\n\t\tdefault:\n\t\t\twant = append(want, line)\n\t\t}\n\t}\n\tsame := true\n\tfor i := range max(len(want), len(got)) {\n\t\ta, b := show(want, i), show(got, i)\n\t\tif a != b {\n\t\t\tsame = false\n\t\t\tfmt.Printf(\"строка %d: ожидали %s, получили %s\\n\", i+1, a, b)\n\t\t}\n\t}\n\tif same {\n\t\tfmt.Println(\"совпадает\")\n\t}\n}",
    "method": "Идём до конца более длинного текста. Функция show прячет проверку границы: за концом среза она возвращает слово нет. strconv.Quote берёт строку в кавычки, и отсутствие строки не спутать с пустой строкой.",
    "tests": [
     {
      "input": "чай\nкофе\n===\nчай\nкакао",
      "expected": "строка 2: ожидали \"кофе\", получили \"какао\""
     },
     {
      "input": "a\nb\n===\na\nb",
      "expected": "совпадает"
     },
     {
      "input": "x\n===\ny\nz",
      "expected": "строка 1: ожидали \"x\", получили \"y\"\nстрока 2: ожидали нет, получили \"z\""
     }
    ]
   },
   {
    "q": "Соберите маленькую копию пакета testing. Нужен тип T с методами Errorf (запомнить ошибку и продолжить), Fatalf (запомнить и остановить тест) и функция Run, которая выполняет тест и печатает отчёт. Fatalf останавливает тест через panic со своим типом, а Run ловит её через recover. Каждый тест — список шагов.\n\nВходные данные:\nВ первой строке целое число n — тестов (от 1 до 20). Дальше n строк: имя теста и шаги через пробел. Шаг ok ничего не делает, error вызывает Errorf, fatal вызывает Fatalf, panic вызывает настоящую панику.\n\nВыходные данные:\nДля каждого теста строка «PASS имя», «FAIL имя: ошибок k, шагов s» или «PANIC имя: шагов s», где s — сколько шагов начато, включая последний. В конце строка ok, если все тесты прошли, или FAIL.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\ntype stop struct{} // значение для panic внутри Fatalf\n\ntype T struct {\n\terrors []string\n}\n\nfunc (t *T) Errorf(format string, args ...any) {\n\t// запомните сообщение\n}\n\nfunc (t *T) Fatalf(format string, args ...any) {\n\t// запомните сообщение и остановите тест\n}\n\n// Run возвращает true, если test закончился настоящей паникой\nfunc Run(t *T, test func(t *T)) (panicked bool) {\n\ttest(t) // добавьте defer с recover\n\treturn false\n}\n\nfunc main() {\n\tin := bufio.NewScanner(os.Stdin)\n\t_ = in\n\t_ = strings.Fields\n\tfmt.Println()\n}",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\ntype stop struct{}\n\ntype T struct {\n\terrors []string\n}\n\nfunc (t *T) Errorf(format string, args ...any) {\n\tt.errors = append(t.errors, fmt.Sprintf(format, args...))\n}\n\nfunc (t *T) Fatalf(format string, args ...any) {\n\tt.Errorf(format, args...)\n\tpanic(stop{})\n}\n\nfunc Run(t *T, test func(t *T)) (panicked bool) {\n\tdefer func() {\n\t\tr := recover()\n\t\tif r == nil {\n\t\t\treturn\n\t\t}\n\t\tif _, ok := r.(stop); !ok {\n\t\t\tpanicked = true\n\t\t}\n\t}()\n\ttest(t)\n\treturn false\n}\n\nfunc main() {\n\tin := bufio.NewScanner(os.Stdin)\n\tin.Scan()\n\tallOK := true\n\tfor in.Scan() {\n\t\tparts := strings.Fields(in.Text())\n\t\tif len(parts) == 0 {\n\t\t\tcontinue\n\t\t}\n\t\tname, steps := parts[0], 0\n\t\tt := &T{}\n\t\tpanicked := Run(t, func(t *T) {\n\t\t\tfor _, step := range parts[1:] {\n\t\t\t\tsteps++\n\t\t\t\tswitch step {\n\t\t\t\tcase \"error\":\n\t\t\t\t\tt.Errorf(\"шаг %d\", steps)\n\t\t\t\tcase \"fatal\":\n\t\t\t\t\tt.Fatalf(\"шаг %d\", steps)\n\t\t\t\tcase \"panic\":\n\t\t\t\t\tpanic(\"сломалось\")\n\t\t\t\t}\n\t\t\t}\n\t\t})\n\t\tswitch {\n\t\tcase panicked:\n\t\t\tfmt.Printf(\"PANIC %s: шагов %d\\n\", name, steps)\n\t\tcase len(t.errors) > 0:\n\t\t\tfmt.Printf(\"FAIL %s: ошибок %d, шагов %d\\n\", name, len(t.errors), steps)\n\t\tdefault:\n\t\t\tfmt.Println(\"PASS\", name)\n\t\t\tcontinue\n\t\t}\n\t\tallOK = false\n\t}\n\tif allOK {\n\t\tfmt.Println(\"ok\")\n\t} else {\n\t\tfmt.Println(\"FAIL\")\n\t}\n}",
    "method": "Тип stop отличает намеренную остановку от чужой паники: утверждение типа r.(stop) узнаёт её. Именованный результат panicked можно изменить из отложенной функции. Настоящий Fatalf устроен немного иначе: он завершает горутину теста через runtime.Goexit, поэтому вызывать его можно только из неё.",
    "tests": [
     {
      "input": "3\nAdd ok ok\nSub error ok error\nMul ok fatal error",
      "expected": "PASS Add\nFAIL Sub: ошибок 2, шагов 3\nFAIL Mul: ошибок 1, шагов 2\nFAIL"
     },
     {
      "input": "2\nA ok\nB",
      "expected": "PASS A\nPASS B\nok"
     },
     {
      "input": "2\nCrash error panic ok\nNext ok",
      "expected": "PANIC Crash: шагов 2\nPASS Next\nFAIL"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Как должен называться файл с тестами для price.go?",
    "o": [
     "test_price.go",
     "price_test.go",
     "price.test.go",
     "price_spec.go"
    ],
    "a": 1,
    "e": "go test ищет файлы, имя которых заканчивается на _test.go."
   },
   {
    "q": "Чем t.Fatalf отличается от t.Errorf?",
    "o": [
     "Fatalf печатает ошибку красным цветом",
     "Errorf останавливает все тесты пакета",
     "Fatalf останавливает текущий тест",
     "Fatalf не записывает сообщение"
    ],
    "a": 2,
    "e": "Errorf записывает ошибку и продолжает, а Fatalf завершает этот тест сразу."
   },
   {
    "q": "Чем удобны табличные тесты?",
    "o": [
     "Они выполняются без go test",
     "Они сами придумывают данные",
     "Они всегда дают покрытие 100%",
     "Новый случай — это одна новая строка"
    ],
    "a": 3,
    "e": "Логика проверки написана один раз, а случаи лежат в срезе структур."
   },
   {
    "q": "Какая команда запустит тесты всех пакетов проекта?",
    "o": [
     "go test main.go",
     "go test ./...",
     "go run ./...",
     "go test -all"
    ],
    "a": 1,
    "e": "Запись ./... означает текущую папку и все вложенные."
   },
   {
    "q": "Покрытие равно 100%. Что это точно значит?",
    "o": [
     "В программе нет ошибок",
     "Проверены все возможные данные",
     "Каждая команда хотя бы раз выполнилась в тестах",
     "Все результаты сравнили с ожиданием"
    ],
    "a": 2,
    "e": "Покрытие говорит только о выполнении, но не о том, что результат проверен."
   },
   {
    "q": "Зачем функция получает интерфейс Sender, а не настоящую почту?",
    "o": [
     "Так она работает быстрее",
     "Иначе она не скомпилируется",
     "В тесте можно подставить заглушку",
     "Интерфейс сам отправляет письма"
    ],
    "a": 2,
    "e": "Заглушка запоминает вызовы и может притвориться сломанной, письма при этом не уходят."
   },
   {
    "q": "Что такое ns/op в отчёте бенчмарка?",
    "o": [
     "Количество выделений памяти",
     "Наносекунды на один проход цикла",
     "Количество операций в секунду",
     "Общее время всех тестов"
    ],
    "a": 1,
    "e": "Чем меньше это число, тем быстрее код."
   },
   {
    "q": "Что проверяют в фаззинг-тесте, если ответ заранее неизвестен?",
    "o": [
     "Только скорость работы",
     "Имя функции",
     "Свойство, которое верно для любых данных",
     "Покрытие каждой строки"
    ],
    "a": 2,
    "e": "Например, двойной переворот строки должен вернуть исходную строку."
   },
   {
    "q": "Как проверить код, зависящий от текущего времени?",
    "o": [
     "Запускать тест в нужный час",
     "Поменять часы на компьютере",
     "Отключить такой тест",
     "Передавать функцию now и подставлять в тесте постоянное время"
    ],
    "a": 3,
    "e": "Источник времени становится аргументом, и тест сам решает, который час."
   },
   {
    "q": "Почему тест не должен ждать горутину через time.Sleep?",
    "o": [
     "Sleep запрещён в файлах _test.go",
     "Иногда паузы не хватит, и тест случайно упадёт",
     "Sleep останавливает все тесты навсегда",
     "Горутины в тестах не работают"
    ],
    "a": 1,
    "e": "Надёжнее ждать события: сигнала из канала или WaitGroup."
   }
  ]
 },
 {
  "id": "go-5-2",
  "body": "## Как общаются программы в сети\nКогда вы открываете сайт, браузер отправляет **запрос**, а сервер возвращает **ответ**. Правила этого разговора описывает протокол **HTTP**. По тем же правилам мобильное приложение получает список товаров, а один сервис спрашивает другой. Вот запрос на создание книги и ответ на него:\n```text\nPOST /books HTTP/1.1\nHost: localhost:8080\nContent-Type: application/json\n\n{\"title\":\"Go\",\"price\":500}\n\n\nHTTP/1.1 201 Created\nContent-Type: application/json\nLocation: /books/1\n\n{\"id\":1,\"title\":\"Go\",\"price\":500}\n```\nЗапрос состоит из трёх частей:\n- первая строка: **метод** (что сделать) и **путь** (с чем);\n- **заголовки** — служебные сведения вида «имя: значение»;\n- **тело** — сами данные, оно отделено пустой строкой и бывает не всегда.\n\nОтвет устроен похоже, только вместо метода и пути в нём **код ответа**.\n\n### Что такое REST API\n**API** — набор запросов, которые понимает сервер. **REST** — распространённый стиль таких наборов: путь называет предмет, а метод — действие.\n- `GET /books` — получить список;\n- `GET /books/7` — получить книгу номер 7;\n- `POST /books` — создать новую;\n- `PUT /books/7` — заменить целиком, `PATCH /books/7` — изменить часть;\n- `DELETE /books/7` — удалить.\n\n`GET` ничего не должен менять на сервере. Повторить `PUT` или `DELETE` безопасно: итог будет тем же. Повторный `POST` создаст вторую книгу.\n\n## Сервер на net/http\nВсё нужное есть в стандартном пакете `net/http`. В браузере сетевых соединений нет, поэтому настоящий сервер вы запустите на своём компьютере: положите код в `main.go` и выполните `go run main.go`.\n```text\npackage main\n\nimport (\n\t\"fmt\"\n\t\"log\"\n\t\"net/http\"\n)\n\nfunc hello(w http.ResponseWriter, r *http.Request) {\n\tfmt.Fprintln(w, \"Привет,\", r.URL.Query().Get(\"name\"))\n}\n\nfunc main() {\n\tmux := http.NewServeMux()\n\tmux.HandleFunc(\"GET /hello\", hello)\n\tlog.Println(\"слушаю порт 8080\")\n\tlog.Fatal(http.ListenAndServe(\":8080\", mux))\n}\n```\nОткройте в браузере `localhost:8080/hello?name=Anna`. Функция `hello` — **обработчик**. Она получает два значения:\n- `w http.ResponseWriter` — сюда пишут ответ;\n- `r *http.Request` — запрос: `r.Method`, `r.URL.Path`, `r.Header`, `r.Body`.\n\nЧасть адреса после `?` — **параметры запроса**, пары вида `имя=значение` через `&`. Их разбирает метод `Query`. Тот же разбор можно попробовать здесь, пакет `net/url` сети не требует:\n```go\npackage main\n\nimport (\n\t\"fmt\"\n\t\"net/url\"\n)\n\nfunc main() {\n\tq, err := url.ParseQuery(\"page=2&sort=price\")\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\tfmt.Println(q.Get(\"page\"), q.Get(\"sort\")) // 2 price\n\tfmt.Println(q.Get(\"limit\") == \"\")         // true\n}\n```\nКаждый запрос сервер обрабатывает в **отдельной горутине**. Поэтому общие данные, например `map` с книгами, нужно защищать мьютексом.\n\n### Интерфейс Handler\nВ основе пакета лежит один маленький интерфейс:\n```text\ntype Handler interface {\n\tServeHTTP(ResponseWriter, *Request)\n}\n```\nМаршрутизатор, обработчик и middleware — всё это `Handler`. Обычную функцию превращает в него тип `http.HandlerFunc`.\n\n## Маршруты ServeMux\n`ServeMux` выбирает обработчик по методу и пути. Начиная с Go 1.22 он понимает методы и переменные части пути:\n```text\nmux.HandleFunc(\"GET /books\", s.listBooks)\nmux.HandleFunc(\"GET /books/{id}\", s.getBook)\nmux.HandleFunc(\"GET /books/new\", s.newBook)\nmux.HandleFunc(\"POST /books\", s.createBook)\nmux.HandleFunc(\"GET /files/{path...}\", s.getFile)\n```\n- `{id}` совпадает с одной частью пути, значение даёт `r.PathValue(\"id\")`;\n- `{path...}` забирает весь остаток пути;\n- более точный маршрут побеждает: `/books/new` важнее, чем `/books/{id}`;\n- маршрут `GET` отвечает и на `HEAD` — запрос только заголовков;\n- если путь известен, а метод нет, сервер сам ответит 405, если неизвестен путь — 404.\n\nДля большинства сервисов этого достаточно. Сторонние маршрутизаторы вроде chi добавляют удобства, но работают с тем же `http.Handler`.\n\n## Коды ответов\nКод — трёхзначное число, первая цифра говорит о смысле: 2 — успех, 3 — перенаправление, 4 — ошибся клиент, 5 — ошибся сервер. В Go вместо чисел пишут константы:\n- `200` `http.StatusOK` — всё хорошо;\n- `201` `StatusCreated` — создано;\n- `204` `StatusNoContent` — успешно, тела нет, обычно после удаления;\n- `400` `StatusBadRequest` — запрос непонятен, например испорчен JSON;\n- `401` `StatusUnauthorized` — клиент не представился;\n- `403` `StatusForbidden` — представился, но прав нет;\n- `404` `StatusNotFound` — не найдено;\n- `409` `StatusConflict` — конфликт, например имя занято;\n- `422` `StatusUnprocessableEntity` — запрос понятен, но данные не подходят;\n- `429` `StatusTooManyRequests` — слишком много запросов;\n- `500` `StatusInternalServerError` — поломка на сервере.\n\n> Не отвечайте 200 с текстом «ошибка» внутри: программы смотрят прежде всего на код. И не показывайте клиенту внутренние подробности ошибки 500: запишите их в журнал, а наружу отдайте общую фразу.\n\n## JSON-ответы\nОтвет в JSON пишут почти все обработчики, поэтому его выносят в помощника:\n```text\nfunc writeJSON(w http.ResponseWriter, status int, v any) {\n\tw.Header().Set(\"Content-Type\", \"application/json\")\n\tw.WriteHeader(status)\n\tif err := json.NewEncoder(w).Encode(v); err != nil {\n\t\tlog.Println(\"ответ не отправлен:\", err)\n\t}\n}\n\nfunc writeError(w http.ResponseWriter, status int, text string) {\n\twriteJSON(w, status, map[string]string{\"error\": text})\n}\n```\nПорядок важен: сначала заголовки, потом `WriteHeader` с кодом, потом тело. После `WriteHeader` менять заголовки бесполезно. Если код не указать, первая запись в тело отправит 200.\n\nОбработчики делают методами структуры, в которой лежат общие данные:\n```text\nfunc (s *Server) getBook(w http.ResponseWriter, r *http.Request) {\n\tid, err := strconv.Atoi(r.PathValue(\"id\"))\n\tif err != nil {\n\t\twriteError(w, http.StatusBadRequest, \"номер должен быть числом\")\n\t\treturn\n\t}\n\ts.mu.Lock()\n\tbook, ok := s.books[id]\n\ts.mu.Unlock()\n\tif !ok {\n\t\twriteError(w, http.StatusNotFound, \"книга не найдена\")\n\t\treturn\n\t}\n\twriteJSON(w, http.StatusOK, book)\n}\n```\nПосле `writeError` обязательно стоит `return`. Забыв его, вы отправите в одном ответе и ошибку, и данные.\n\n## Проверка данных\nДанным из сети верить нельзя: клиент может ошибиться или навредить. Проверяют их в три шага:\n```text\nfunc (s *Server) createBook(w http.ResponseWriter, r *http.Request) {\n\tr.Body = http.MaxBytesReader(w, r.Body, 1<<20) // не больше 1 МБ\n\tdec := json.NewDecoder(r.Body)\n\tdec.DisallowUnknownFields() // незнакомое поле — ошибка\n\tvar b Book\n\tif err := dec.Decode(&b); err != nil {\n\t\twriteError(w, http.StatusBadRequest, \"неправильный JSON\")\n\t\treturn\n\t}\n\tif err := b.Validate(); err != nil {\n\t\twriteError(w, http.StatusUnprocessableEntity, err.Error())\n\t\treturn\n\t}\n\t// сохраняем книгу и отвечаем 201\n}\n```\nСначала ограничивают размер, затем разбирают формат, затем проверяют смысл. Последний шаг — обычный метод, его легко проверить отдельно от сети:\n```go\npackage main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n\t\"strings\"\n)\n\ntype Book struct {\n\tTitle string\n\tPrice int\n}\n\nfunc (b Book) Validate() error {\n\tif strings.TrimSpace(b.Title) == \"\" {\n\t\treturn errors.New(\"название обязательно\")\n\t}\n\tif b.Price <= 0 {\n\t\treturn errors.New(\"цена должна быть больше нуля\")\n\t}\n\treturn nil\n}\n\nfunc main() {\n\tfmt.Println(Book{\"Go\", 500}.Validate()) // <nil>\n\tfmt.Println(Book{\"  \", 500}.Validate()) // название обязательно\n\tfmt.Println(Book{\"Go\", 0}.Validate())   // цена должна быть больше нуля\n}\n```\n\n## Middleware\nЗаписать запрос в журнал, проверить ключ, поймать панику — это нужно всем обработчикам. Чтобы не повторять код, пишут **middleware**: функцию, которая принимает обработчик и возвращает новый, с добавкой вокруг старого.\n```text\nfunc logging(next http.Handler) http.Handler {\n\treturn http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {\n\t\tstart := time.Now()\n\t\tnext.ServeHTTP(w, r)\n\t\tlog.Println(r.Method, r.URL.Path, time.Since(start))\n\t})\n}\n\nhandler := logging(requireKey(mux))\n```\nЭто матрёшка: запрос проходит снаружи внутрь, ответ — обратно. Если middleware не вызовет `next`, запрос дальше не пойдёт: так отказывают без ключа. Та же идея без сети:\n```go\npackage main\n\nimport \"fmt\"\n\ntype Handler func(path string) string\n\nfunc logging(next Handler) Handler {\n\treturn func(path string) string {\n\t\tfmt.Println(\"запрос\", path) // запрос /books\n\t\tanswer := next(path)\n\t\tfmt.Println(\"ответ\", answer) // ответ список книг\n\t\treturn answer\n\t}\n}\n\nfunc main() {\n\tbooks := func(path string) string { return \"список книг\" }\n\th := logging(books)\n\th(\"/books\")\n}\n```\n\n## Тесты: httptest\nЧтобы проверить обработчик, сервер запускать не нужно. Пакет `net/http/httptest` создаёт запрос и «магнитофон», который записывает ответ:\n```text\nfunc TestCreateBook(t *testing.T) {\n\ts := &Server{books: map[int]Book{}}\n\tbody := strings.NewReader(`{\"title\":\"Go\",\"price\":500}`)\n\treq := httptest.NewRequest(\"POST\", \"/books\", body)\n\trec := httptest.NewRecorder()\n\n\ts.routes().ServeHTTP(rec, req)\n\n\tif rec.Code != http.StatusCreated {\n\t\tt.Errorf(\"код %d, тело %s\", rec.Code, rec.Body)\n\t}\n}\n```\nЗдесь `routes()` возвращает готовый `mux`, поэтому вместе с обработчиком проверяются и маршруты. Если нужен настоящий сервер на случайном порту, есть `httptest.NewServer(handler)`.\n\nВручную сервер проверяют командой `curl`:\n```text\ncurl -i -X POST localhost:8080/books -d '{\"title\":\"Go\",\"price\":500}'\n```\n\n## Типичные ошибки\n- Нет `return` после отправки ошибки.\n- Общий `map` без мьютекса: запросы идут в разных горутинах.\n- `http.ListenAndServe` без таймаутов на рабочем сервере: медленные клиенты займут все соединения. Как их задать, покажет следующий урок.\n- Логика программы перемешана с разбором запроса: её трудно проверить.\n\n## Итоги\n- HTTP-запрос — метод, путь, заголовки и тело, ответ — код, заголовки и тело.\n- Обработчик получает `ResponseWriter` и `*Request`, `ServeMux` выбирает его по шаблону «МЕТОД /путь/{имя}».\n- Коды 2xx — успех, 4xx — ошибка клиента, 5xx — ошибка сервера.\n- Порядок ответа: заголовки, код, тело.\n- Входные данные проверяют: размер, формат, смысл.\n- Middleware оборачивает обработчик, `httptest` проверяет его без сети.",
  "tasks": [
   {
    "q": "Разберите первую строку HTTP-запроса: метод, путь и параметры. Параметры идут после знака вопроса парами имя=значение через &.\n\nВходные данные:\nОдна строка вида «GET /books?page=2&sort=price HTTP/1.1». Параметров может не быть (тогда нет и знака вопроса).\n\nВыходные данные:\nПервая строка «метод: GET», вторая «путь: /books», дальше параметры в порядке записи, каждый в своей строке в виде «имя = значение».",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\nfunc main() {\n\tin := bufio.NewScanner(os.Stdin)\n\tin.Scan()\n\tparts := strings.Fields(in.Text())\n\tmethod, target := parts[0], parts[1]\n\tfmt.Println(\"метод:\", method)\n\t_ = target // отделите путь от параметров: strings.Cut(target, \"?\")\n}",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\nfunc main() {\n\tin := bufio.NewScanner(os.Stdin)\n\tin.Scan()\n\tparts := strings.Fields(in.Text())\n\tmethod, target := parts[0], parts[1]\n\tpath, query, found := strings.Cut(target, \"?\")\n\tfmt.Println(\"метод:\", method)\n\tfmt.Println(\"путь:\", path)\n\tif !found {\n\t\treturn\n\t}\n\tfor _, pair := range strings.Split(query, \"&\") {\n\t\tname, value, _ := strings.Cut(pair, \"=\")\n\t\tfmt.Println(name, \"=\", value)\n\t}\n}",
    "method": "strings.Cut делит строку по первому вхождению разделителя и сообщает, нашёлся ли он. Сначала отделяем путь, потом делим параметры по знаку & и каждую пару — по знаку равенства. В настоящем сервере это делают за вас r.URL.Path и r.URL.Query().",
    "tests": [
     {
      "input": "GET /books?page=2&sort=price HTTP/1.1",
      "expected": "метод: GET\nпуть: /books\npage = 2\nsort = price"
     },
     {
      "input": "DELETE /books/7 HTTP/1.1",
      "expected": "метод: DELETE\nпуть: /books/7"
     },
     {
      "input": "GET /?q=go HTTP/1.1",
      "expected": "метод: GET\nпуть: /\nq = go"
     }
    ]
   },
   {
    "q": "Сервис возвращает обычные ошибки Go, а обработчик должен превратить их в коды HTTP. Напишите функцию status(err error) int, которая узнаёт ошибку через errors.Is: nil — 200, ErrBadInput — 400, ErrNoAuth — 401, ErrNotFound — 404, ErrConflict — 409, любая другая — 500.\n\nВходные данные:\nДо конца ввода слова, каждое в своей строке: ok, input, auth, missing, conflict или другое слово. По слову создаётся ошибка, обёрнутая через %w.\n\nВыходные данные:\nДля каждого слова код и, если это ошибка сервера (500), через пробел слово в журнал.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nvar (\n\tErrBadInput = errors.New(\"неправильные данные\")\n\tErrNoAuth   = errors.New(\"нужен вход\")\n\tErrNotFound = errors.New(\"не найдено\")\n\tErrConflict = errors.New(\"конфликт\")\n)\n\nfunc work(word string) error {\n\tknown := map[string]error{\"input\": ErrBadInput, \"auth\": ErrNoAuth, \"missing\": ErrNotFound, \"conflict\": ErrConflict}\n\tif word == \"ok\" {\n\t\treturn nil\n\t}\n\tif err, ok := known[word]; ok {\n\t\treturn fmt.Errorf(\"сервис: %w\", err)\n\t}\n\treturn errors.New(word)\n}\n\nfunc status(err error) int {\n\treturn 0 // напишите выбор кода\n}\n\nfunc main() {\n}",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nvar (\n\tErrBadInput = errors.New(\"неправильные данные\")\n\tErrNoAuth   = errors.New(\"нужен вход\")\n\tErrNotFound = errors.New(\"не найдено\")\n\tErrConflict = errors.New(\"конфликт\")\n)\n\nfunc work(word string) error {\n\tknown := map[string]error{\"input\": ErrBadInput, \"auth\": ErrNoAuth, \"missing\": ErrNotFound, \"conflict\": ErrConflict}\n\tif word == \"ok\" {\n\t\treturn nil\n\t}\n\tif err, ok := known[word]; ok {\n\t\treturn fmt.Errorf(\"сервис: %w\", err)\n\t}\n\treturn errors.New(word)\n}\n\nfunc status(err error) int {\n\tswitch {\n\tcase err == nil:\n\t\treturn 200\n\tcase errors.Is(err, ErrBadInput):\n\t\treturn 400\n\tcase errors.Is(err, ErrNoAuth):\n\t\treturn 401\n\tcase errors.Is(err, ErrNotFound):\n\t\treturn 404\n\tcase errors.Is(err, ErrConflict):\n\t\treturn 409\n\t}\n\treturn 500\n}\n\nfunc main() {\n\tfor {\n\t\tvar word string\n\t\tif _, err := fmt.Scan(&word); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tcode := status(work(word))\n\t\tif code == 500 {\n\t\t\tfmt.Println(code, \"в журнал\")\n\t\t} else {\n\t\t\tfmt.Println(code)\n\t\t}\n\t}\n}",
    "method": "Сервис ничего не знает о HTTP, а коды живут в одном месте. Ошибки обёрнуты, поэтому сравнение через == не сработает, нужен errors.Is. Неизвестная ошибка — это всегда 500: клиент не виноват, а подробности нужны только нам.",
    "tests": [
     {
      "input": "ok\nmissing\nдиск",
      "expected": "200\n404\n500 в журнал"
     },
     {
      "input": "input\nauth\nconflict",
      "expected": "400\n401\n409"
     },
     {
      "input": "ok",
      "expected": "200"
     }
    ]
   },
   {
    "q": "Напишите сопоставление пути с шаблоном, как в ServeMux. Часть шаблона в фигурных скобках совпадает с любой непустой частью пути, остальные части должны быть равны.\n\nВходные данные:\nВ первой строке шаблон, например /books/{id}/pages/{page}. Во второй строке целое число n (от 1 до 20), дальше n путей, по одному в строке.\n\nВыходные данные:\nДля каждого пути: слово нет, если он не подходит. Если подходит — слово да и найденные значения через пробел в виде имя=значение в порядке шаблона.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\nfunc match(pattern, path string) ([]string, bool) {\n\tp := strings.Split(pattern, \"/\")\n\ts := strings.Split(path, \"/\")\n\tif len(p) != len(s) {\n\t\treturn nil, false\n\t}\n\tvar values []string\n\tfor i := range p {\n\t\tif strings.HasPrefix(p[i], \"{\") && strings.HasSuffix(p[i], \"}\") {\n\t\t\tif s[i] == \"\" {\n\t\t\t\treturn nil, false\n\t\t\t}\n\t\t\tvalues = append(values, strings.Trim(p[i], \"{}\")+\"=\"+s[i])\n\t\t\tcontinue\n\t\t}\n\t\tif p[i] != s[i] {\n\t\t\treturn nil, false\n\t\t}\n\t}\n\treturn values, true\n}\n\nfunc main() {\n\tvar pattern string\n\tvar n int\n\tfmt.Scan(&pattern, &n)\n\tfor range n {\n\t\tvar path string\n\t\tfmt.Scan(&path)\n\t\tvalues, ok := match(pattern, path)\n\t\tif !ok {\n\t\t\tfmt.Println(\"нет\")\n\t\t\tcontinue\n\t\t}\n\t\tfmt.Println(strings.Join(append([]string{\"да\"}, values...), \" \"))\n\t}\n}",
    "method": "Делим обе строки по знаку / и сравниваем части попарно. Разное число частей сразу означает несовпадение. Пустую часть в скобках не принимаем, поэтому /books/ не подходит к /books/{id}.",
    "tests": [
     {
      "input": "/books/{id}\n3\n/books/7\n/books\n/users/7",
      "expected": "да id=7\nнет\nнет"
     },
     {
      "input": "/books/{id}/pages/{page}\n2\n/books/go/pages/12\n/books/go/page/12",
      "expected": "да id=go page=12\nнет"
     },
     {
      "input": "/health\n2\n/health\n/health/",
      "expected": "да\nнет"
     }
    ]
   },
   {
    "q": "Напишите свой магнитофон ответов, похожий на httptest.ResponseRecorder. У типа Recorder есть методы SetHeader, WriteHeader и Write. Если тело пишут без WriteHeader, код становится 200. Повторный WriteHeader не меняет код, а SetHeader после отправки кода ничего не делает.\n\nВходные данные:\nДо конца ввода строки-команды: «header имя значение», «status код» или «write слово». Имена и значения без пробелов.\n\nВыходные данные:\nПервая строка — код ответа (200, если ничего не отправлено). Дальше заголовки «имя: значение» по алфавиту имён. Последняя строка «тело: …», где слова склеены без пробелов.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\ntype Recorder struct {\n\tcode    int // 0 — код ещё не отправлен\n\theaders map[string]string\n\tbody    strings.Builder\n}\n\nfunc (r *Recorder) SetHeader(name, value string) {\n}\n\nfunc (r *Recorder) WriteHeader(code int) {\n}\n\nfunc (r *Recorder) Write(text string) {\n}\n\nfunc main() {\n\tr := &Recorder{headers: map[string]string{}}\n\t_ = r\n\tfmt.Println()\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"maps\"\n\t\"slices\"\n\t\"strings\"\n)\n\ntype Recorder struct {\n\tcode    int\n\theaders map[string]string\n\tbody    strings.Builder\n}\n\nfunc (r *Recorder) SetHeader(name, value string) {\n\tif r.code == 0 {\n\t\tr.headers[name] = value\n\t}\n}\n\nfunc (r *Recorder) WriteHeader(code int) {\n\tif r.code == 0 {\n\t\tr.code = code\n\t}\n}\n\nfunc (r *Recorder) Write(text string) {\n\tr.WriteHeader(200)\n\tr.body.WriteString(text)\n}\n\nfunc main() {\n\tr := &Recorder{headers: map[string]string{}}\n\tfor {\n\t\tvar cmd string\n\t\tif _, err := fmt.Scan(&cmd); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tswitch cmd {\n\t\tcase \"header\":\n\t\t\tvar name, value string\n\t\t\tfmt.Scan(&name, &value)\n\t\t\tr.SetHeader(name, value)\n\t\tcase \"status\":\n\t\t\tvar code int\n\t\t\tfmt.Scan(&code)\n\t\t\tr.WriteHeader(code)\n\t\tcase \"write\":\n\t\t\tvar text string\n\t\t\tfmt.Scan(&text)\n\t\t\tr.Write(text)\n\t\t}\n\t}\n\tr.WriteHeader(200)\n\tfmt.Println(r.code)\n\tfor _, name := range slices.Sorted(maps.Keys(r.headers)) {\n\t\tfmt.Printf(\"%s: %s\\n\", name, r.headers[name])\n\t}\n\tfmt.Println(\"тело:\", r.body.String())\n}",
    "method": "Код 0 означает, что ответ ещё не начат. Write сам вызывает WriteHeader(200), и если код уже отправлен, вызов ничего не изменит. Отсюда правило настоящего сервера: сначала заголовки, потом код, потом тело.",
    "tests": [
     {
      "input": "header Content-Type application/json\nstatus 201\nwrite {\"id\":1}",
      "expected": "201\nContent-Type: application/json\nтело: {\"id\":1}"
     },
     {
      "input": "write при\nstatus 404\nheader X-Late 1\nwrite вет",
      "expected": "200\nтело: привет"
     },
     {
      "input": "header B 2\nheader A 1\nstatus 204",
      "expected": "204\nA: 1\nB: 2\nтело:"
     }
    ]
   },
   {
    "q": "Проверьте тело запроса на создание пользователя. Правила: name не пустое после удаления пробелов по краям и не длиннее 20 знаков (рун), age от 18 до 120, email содержит знак @. Незнакомые поля запрещены.\n\nВходные данные:\nОдна строка — тело запроса в формате JSON (может быть испорчено). Поля: name (строка), age (целое число), email (строка).\n\nВыходные данные:\n«400 неправильный JSON», если разбор не удался. Если данные не подходят, «422» и через пробел имена плохих полей в порядке name, age, email. Если всё верно — «201».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"encoding/json\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n\t\"unicode/utf8\"\n)\n\ntype User struct {\n\tName  string `json:\"name\"`\n\tAge   int    `json:\"age\"`\n\tEmail string `json:\"email\"`\n}\n\nfunc (u User) badFields() []string {\n\tvar bad []string\n\tname := strings.TrimSpace(u.Name)\n\tif name == \"\" || utf8.RuneCountInString(name) > 20 {\n\t\tbad = append(bad, \"name\")\n\t}\n\tif u.Age < 18 || u.Age > 120 {\n\t\tbad = append(bad, \"age\")\n\t}\n\tif !strings.Contains(u.Email, \"@\") {\n\t\tbad = append(bad, \"email\")\n\t}\n\treturn bad\n}\n\nfunc main() {\n\tdec := json.NewDecoder(bufio.NewReader(os.Stdin))\n\tdec.DisallowUnknownFields()\n\tvar u User\n\tif err := dec.Decode(&u); err != nil {\n\t\tfmt.Println(\"400 неправильный JSON\")\n\t\treturn\n\t}\n\tif bad := u.badFields(); len(bad) > 0 {\n\t\tfmt.Println(\"422\", strings.Join(bad, \" \"))\n\t\treturn\n\t}\n\tfmt.Println(\"201\")\n}",
    "method": "Формат и смысл проверяем отдельно: за первый отвечает декодер (код 400), за второй — метод структуры (код 422). Возвращаем сразу все плохие поля, чтобы человек исправил их за один раз.",
    "tests": [
     {
      "input": "{\"name\":\"Анна\",\"age\":20,\"email\":\"anna@mail.test\"}",
      "expected": "201"
     },
     {
      "input": "{\"name\":\"  \",\"age\":15,\"email\":\"anna\"}",
      "expected": "422 name age email"
     },
     {
      "input": "{\"name\":\"Анна\",\"age\":20,\"email\":\"a@b\",\"admin\":true}",
      "expected": "400 неправильный JSON"
     }
    ]
   },
   {
    "q": "Соберите цепочку middleware. Каждый middleware печатает «вход имя», вызывает следующего и печатает «выход имя». Middleware с именем stop печатает «отказ» и не вызывает следующего. В центре — обработчик, который печатает «обработчик».\n\nВходные данные:\nОдна строка: от 1 до 10 имён через пробел. Первый — самый внешний.\n\nВыходные данные:\nСтроки, которые печатают middleware и обработчик, в порядке выполнения.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Handler func()\n\ntype Middleware func(next Handler) Handler\n\nfunc named(name string) Middleware {\n\treturn func(next Handler) Handler {\n\t\treturn next // оберните next\n\t}\n}\n\nfunc main() {\n\tvar chain []Middleware\n\tfor {\n\t\tvar name string\n\t\tif _, err := fmt.Scan(&name); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tchain = append(chain, named(name))\n\t}\n\tvar h Handler = func() { fmt.Println(\"обработчик\") }\n\t// оберните h всеми middleware и вызовите\n\th()\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"slices\"\n)\n\ntype Handler func()\n\ntype Middleware func(next Handler) Handler\n\nfunc named(name string) Middleware {\n\treturn func(next Handler) Handler {\n\t\treturn func() {\n\t\t\tif name == \"stop\" {\n\t\t\t\tfmt.Println(\"отказ\")\n\t\t\t\treturn\n\t\t\t}\n\t\t\tfmt.Println(\"вход\", name)\n\t\t\tnext()\n\t\t\tfmt.Println(\"выход\", name)\n\t\t}\n\t}\n}\n\nfunc main() {\n\tvar chain []Middleware\n\tfor {\n\t\tvar name string\n\t\tif _, err := fmt.Scan(&name); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tchain = append(chain, named(name))\n\t}\n\tvar h Handler = func() { fmt.Println(\"обработчик\") }\n\tfor _, m := range slices.Backward(chain) {\n\t\th = m(h)\n\t}\n\th()\n}",
    "method": "Оборачиваем с конца: последний middleware надевается первым и оказывается ближе всех к обработчику, а первый — снаружи. slices.Backward обходит срез от конца к началу, подойдёт и обычный цикл с i--.",
    "tests": [
     {
      "input": "log auth",
      "expected": "вход log\nвход auth\nобработчик\nвыход auth\nвыход log"
     },
     {
      "input": "log stop gzip",
      "expected": "вход log\nотказ\nвыход log"
     },
     {
      "input": "stop",
      "expected": "отказ"
     }
    ]
   },
   {
    "q": "Напишите маленький маршрутизатор. Для запроса он находит обработчик по точному методу и пути. Если такого пути нет совсем — 404. Если путь есть, но метод другой — 405 и список разрешённых методов.\n\nВходные данные:\nВ первой строке целое число n — маршрутов (от 1 до 20). Дальше n строк: метод, путь и имя обработчика. Затем до конца ввода запросы: метод и путь.\n\nВыходные данные:\nДля каждого запроса строка: «200 имя», «404» или «405 методы», где методы отсортированы по алфавиту и записаны через запятую и пробел.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"maps\"\n\t\"slices\"\n\t\"strings\"\n)\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\troutes := map[string]map[string]string{}\n\tfor range n {\n\t\tvar method, path, name string\n\t\tfmt.Scan(&method, &path, &name)\n\t\tif routes[path] == nil {\n\t\t\troutes[path] = map[string]string{}\n\t\t}\n\t\troutes[path][method] = name\n\t}\n\tfor {\n\t\tvar method, path string\n\t\tif _, err := fmt.Scan(&method, &path); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tmethods, ok := routes[path]\n\t\tif !ok {\n\t\t\tfmt.Println(\"404\")\n\t\t\tcontinue\n\t\t}\n\t\tname, ok := methods[method]\n\t\tif !ok {\n\t\t\tallowed := slices.Sorted(maps.Keys(methods))\n\t\t\tfmt.Println(\"405\", strings.Join(allowed, \", \"))\n\t\t\tcontinue\n\t\t}\n\t\tfmt.Println(\"200\", name)\n\t}\n}",
    "method": "Словарь словарей: сначала путь, внутри него метод. Так легко отличить «нет пути» от «нет метода». Внутренний словарь нужно создать, прежде чем писать в него. Настоящий ServeMux кладёт список методов в заголовок Allow.",
    "tests": [
     {
      "input": "3\nGET /books list\nPOST /books create\nGET /health health\nGET /books\nDELETE /books\nGET /users",
      "expected": "200 list\n405 GET, POST\n404"
     },
     {
      "input": "1\nGET / home\nGET /\nPOST /",
      "expected": "200 home\n405 GET"
     },
     {
      "input": "2\nPUT /a put\nDELETE /a del\nGET /a\nDELETE /a",
      "expected": "405 DELETE, PUT\n200 del"
     }
    ]
   },
   {
    "q": "Список товаров отдают по страницам. Разберите параметры запроса page и limit через url.ParseQuery. Если параметра нет, page равен 1, а limit равен 10. Допустимы page от 1 и limit от 1 до 100, иначе ответ 400.\n\nВходные данные:\nВ первой строке целое число total — сколько товаров всего (от 0 до 10000), они пронумерованы с 1. Во второй строке параметры запроса, строка может быть пустой.\n\nВыходные данные:\n«400», если параметр неправильный. Иначе «200 с a по b из total, страниц p». Если на странице нет товаров, «200 пусто, страниц p».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"net/url\"\n\t\"os\"\n\t\"strconv\"\n)\n\nfunc number(q url.Values, name string, def, high int) (int, bool) {\n\ttext := q.Get(name)\n\tif text == \"\" {\n\t\treturn def, true\n\t}\n\tn, err := strconv.Atoi(text)\n\treturn n, err == nil && n >= 1 && n <= high\n}\n\nfunc main() {\n\tin := bufio.NewScanner(os.Stdin)\n\tin.Scan()\n\ttotal, _ := strconv.Atoi(in.Text())\n\tin.Scan()\n\tq, err := url.ParseQuery(in.Text())\n\tif err != nil {\n\t\tfmt.Println(\"400\")\n\t\treturn\n\t}\n\tpage, ok1 := number(q, \"page\", 1, 1_000_000)\n\tlimit, ok2 := number(q, \"limit\", 10, 100)\n\tif !ok1 || !ok2 {\n\t\tfmt.Println(\"400\")\n\t\treturn\n\t}\n\tpages := (total + limit - 1) / limit\n\tfrom := (page-1)*limit + 1\n\tto := min(page*limit, total)\n\tif from > total {\n\t\tfmt.Printf(\"200 пусто, страниц %d\\n\", pages)\n\t\treturn\n\t}\n\tfmt.Printf(\"200 с %d по %d из %d, страниц %d\\n\", from, to, total, pages)\n}",
    "method": "Верхняя граница limit обязательна: иначе один запрос limit=1000000 заставит сервер отдать всю базу. Число страниц округляем вверх. Последняя страница бывает неполной, поэтому конец ограничен значением total. Для page граница в миллион защищает от переполнения.",
    "tests": [
     {
      "input": "25\npage=3&limit=10",
      "expected": "200 с 21 по 25 из 25, страниц 3"
     },
     {
      "input": "5\npage=2",
      "expected": "200 пусто, страниц 1"
     },
     {
      "input": "100\nlimit=500",
      "expected": "400"
     }
    ]
   },
   {
    "q": "Один сломанный обработчик не должен уронить весь сервер. Напишите middleware recovery, который ловит панику и превращает её в код 500, и middleware counting, который считает ответы по кодам. Обработчик устроен так: путь /ok возвращает 200, /panic вызывает панику, остальные пути возвращают 404.\n\nВходные данные:\nДо конца ввода пути запросов, по одному в строке (от 1 до 100).\n\nВыходные данные:\nКод ответа для каждого запроса. В конце строка «итог:» и пары «код=количество» по возрастанию кода через пробел.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Handler func(path string) int\n\nfunc app(path string) int {\n\tswitch path {\n\tcase \"/ok\":\n\t\treturn 200\n\tcase \"/panic\":\n\t\tpanic(\"сломалось\")\n\t}\n\treturn 404\n}\n\nfunc recovery(next Handler) Handler {\n\treturn next // поймайте панику\n}\n\nfunc counting(stats map[int]int, next Handler) Handler {\n\treturn next // посчитайте коды\n}\n\nfunc main() {\n\tstats := map[int]int{}\n\th := counting(stats, recovery(app))\n\tfmt.Println(h(\"/ok\"))\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"maps\"\n\t\"slices\"\n)\n\ntype Handler func(path string) int\n\nfunc app(path string) int {\n\tswitch path {\n\tcase \"/ok\":\n\t\treturn 200\n\tcase \"/panic\":\n\t\tpanic(\"сломалось\")\n\t}\n\treturn 404\n}\n\nfunc recovery(next Handler) Handler {\n\treturn func(path string) (code int) {\n\t\tdefer func() {\n\t\t\tif r := recover(); r != nil {\n\t\t\t\tcode = 500\n\t\t\t}\n\t\t}()\n\t\treturn next(path)\n\t}\n}\n\nfunc counting(stats map[int]int, next Handler) Handler {\n\treturn func(path string) int {\n\t\tcode := next(path)\n\t\tstats[code]++\n\t\treturn code\n\t}\n}\n\nfunc main() {\n\tstats := map[int]int{}\n\th := counting(stats, recovery(app))\n\tfor {\n\t\tvar path string\n\t\tif _, err := fmt.Scan(&path); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tfmt.Println(h(path))\n\t}\n\tfmt.Print(\"итог:\")\n\tfor _, code := range slices.Sorted(maps.Keys(stats)) {\n\t\tfmt.Printf(\" %d=%d\", code, stats[code])\n\t}\n\tfmt.Println()\n}",
    "method": "recover работает только в отложенной функции, а именованный результат code позволяет ей заменить ответ. Порядок важен: counting стоит снаружи и видит уже готовый код 500. Если поменять их местами, паника пролетит мимо счётчика.",
    "tests": [
     {
      "input": "/ok\n/panic\n/ok",
      "expected": "200\n500\n200\nитог: 200=2 500=1"
     },
     {
      "input": "/a\n/ok\n/panic\n/panic",
      "expected": "404\n200\n500\n500\nитог: 200=1 404=1 500=2"
     },
     {
      "input": "/x",
      "expected": "404\nитог: 404=1"
     }
    ]
   },
   {
    "q": "Соберите API книг целиком, но без сети: запросы приходят из ввода. Маршруты: GET /books — все книги по возрастанию номера; GET /books/N — одна книга; POST /books с телом JSON — создать; DELETE /books/N — удалить. Номера растут с 1 и после удаления не повторяются. Книга без названия или с ценой меньше 1 не принимается.\n\nВходные данные:\nДо конца ввода строки вида «МЕТОД путь тело». Тело есть только у POST: JSON с полями title и price.\n\nВыходные данные:\nДля каждого запроса строка «код тело». Создание: 201 и книга. Чтение: 200 и JSON (пустой список — []). Удаление: 204 без тела. Ошибки без тела: 400 — плохой JSON или номер не число, 422 — данные не подходят, 404 — книги или пути нет, 405 — неподходящий метод для /books или /books/N. Поля книги идут в порядке id, title, price.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"bufio\"\n\t\"encoding/json\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\ntype Book struct {\n\tID    int    `json:\"id\"`\n\tTitle string `json:\"title\"`\n\tPrice int    `json:\"price\"`\n}\n\ntype Server struct {\n\tnextID int\n\tbooks  []Book\n}\n\n// handle возвращает код и тело ответа (nil — тела нет)\nfunc (s *Server) handle(method, path, body string) (int, any) {\n\treturn 404, nil\n}\n\nfunc main() {\n\ts := &Server{books: []Book{}}\n\tin := bufio.NewScanner(os.Stdin)\n\tfor in.Scan() {\n\t\tparts := strings.SplitN(in.Text(), \" \", 3) // не больше трёх частей\n\t\tbody := \"\"\n\t\tif len(parts) == 3 {\n\t\t\tbody = parts[2]\n\t\t}\n\t\tcode, v := s.handle(parts[0], parts[1], body)\n\t\tif v == nil {\n\t\t\tfmt.Println(code)\n\t\t\tcontinue\n\t\t}\n\t\tdata, _ := json.Marshal(v)\n\t\tfmt.Println(code, string(data))\n\t}\n}",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"encoding/json\"\n\t\"fmt\"\n\t\"os\"\n\t\"slices\"\n\t\"strconv\"\n\t\"strings\"\n)\n\ntype Book struct {\n\tID    int    `json:\"id\"`\n\tTitle string `json:\"title\"`\n\tPrice int    `json:\"price\"`\n}\n\ntype Server struct {\n\tnextID int\n\tbooks  []Book\n}\n\nfunc (s *Server) create(body string) (int, any) {\n\tvar b Book\n\tif err := json.Unmarshal([]byte(body), &b); err != nil {\n\t\treturn 400, nil\n\t}\n\tif strings.TrimSpace(b.Title) == \"\" || b.Price < 1 {\n\t\treturn 422, nil\n\t}\n\ts.nextID++\n\tb.ID = s.nextID\n\ts.books = append(s.books, b)\n\treturn 201, b\n}\n\nfunc (s *Server) handle(method, path, body string) (int, any) {\n\tif path == \"/books\" {\n\t\tswitch method {\n\t\tcase \"GET\":\n\t\t\treturn 200, s.books\n\t\tcase \"POST\":\n\t\t\treturn s.create(body)\n\t\t}\n\t\treturn 405, nil\n\t}\n\ttext, ok := strings.CutPrefix(path, \"/books/\")\n\tif !ok {\n\t\treturn 404, nil\n\t}\n\tif method != \"GET\" && method != \"DELETE\" {\n\t\treturn 405, nil\n\t}\n\tid, err := strconv.Atoi(text)\n\tif err != nil {\n\t\treturn 400, nil\n\t}\n\ti := slices.IndexFunc(s.books, func(b Book) bool { return b.ID == id })\n\tif i < 0 {\n\t\treturn 404, nil\n\t}\n\tif method == \"DELETE\" {\n\t\ts.books = slices.Delete(s.books, i, i+1)\n\t\treturn 204, nil\n\t}\n\treturn 200, s.books[i]\n}\n\nfunc main() {\n\ts := &Server{books: []Book{}}\n\tin := bufio.NewScanner(os.Stdin)\n\tfor in.Scan() {\n\t\tparts := strings.SplitN(in.Text(), \" \", 3)\n\t\tbody := \"\"\n\t\tif len(parts) == 3 {\n\t\t\tbody = parts[2]\n\t\t}\n\t\tcode, v := s.handle(parts[0], parts[1], body)\n\t\tif v == nil {\n\t\t\tfmt.Println(code)\n\t\t\tcontinue\n\t\t}\n\t\tdata, _ := json.Marshal(v)\n\t\tfmt.Println(code, string(data))\n\t}\n}",
    "method": "handle — это маршрутизатор и обработчики вместе: сначала выбираем путь, потом метод. strings.CutPrefix отрезает начало строки и сообщает, было ли оно. Номер из тела запроса не используем: его всегда назначает сервер. Список создан пустым, а не nil, иначе вместо [] напечаталось бы null. Отдельный счётчик nextID не даёт номерам повторяться.",
    "tests": [
     {
      "input": "GET /books\nPOST /books {\"title\":\"Go\",\"price\":500}\nGET /books/1\nDELETE /books/1\nGET /books/1",
      "expected": "200 []\n201 {\"id\":1,\"title\":\"Go\",\"price\":500}\n200 {\"id\":1,\"title\":\"Go\",\"price\":500}\n204\n404"
     },
     {
      "input": "POST /books {\"title\":\"\",\"price\":5}\nPOST /books {title}\nPUT /books\nGET /books/abc\nGET /users",
      "expected": "422\n400\n405\n400\n404"
     },
     {
      "input": "POST /books {\"title\":\"A\",\"price\":1}\nPOST /books {\"title\":\"B\",\"price\":2}\nDELETE /books/2\nPOST /books {\"title\":\"C c\",\"price\":3}\nGET /books",
      "expected": "201 {\"id\":1,\"title\":\"A\",\"price\":1}\n201 {\"id\":2,\"title\":\"B\",\"price\":2}\n204\n201 {\"id\":3,\"title\":\"C c\",\"price\":3}\n200 [{\"id\":1,\"title\":\"A\",\"price\":1},{\"id\":3,\"title\":\"C c\",\"price\":3}]"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Какие данные есть в первой строке HTTP-запроса?",
    "o": [
     "Метод и путь",
     "Код ответа и заголовки",
     "Имя пользователя и пароль",
     "Размер тела и дата"
    ],
    "a": 0,
    "e": "Например, GET /books/7 HTTP/1.1. Код ответа приходит только от сервера."
   },
   {
    "q": "Какой метод и путь подходят, чтобы удалить книгу номер 7?",
    "o": [
     "DELETE /books/7",
     "GET /books/delete?id=7",
     "POST /books/7",
     "DELETE /books"
    ],
    "a": 0,
    "e": "Путь называет предмет, а метод — действие. GET не должен ничего менять."
   },
   {
    "q": "Почему общий map в обработчиках защищают мьютексом?",
    "o": [
     "Иначе map нельзя превратить в JSON",
     "Этого требует ServeMux",
     "Мьютекс ускоряет чтение из map",
     "Каждый запрос обрабатывается в своей горутине"
    ],
    "a": 3,
    "e": "Запросы идут одновременно, а одновременная запись в map останавливает программу."
   },
   {
    "q": "Что вернёт r.PathValue(\"id\") для маршрута GET /books/{id} и пути /books/42?",
    "o": [
     "Число 42 типа int",
     "Строку /books/42",
     "Строку 42",
     "Пустую строку"
    ],
    "a": 2,
    "e": "Части пути всегда строки, число получают через strconv.Atoi."
   },
   {
    "q": "Клиент прислал испорченный JSON. Какой код подходит?",
    "o": [
     "200",
     "400",
     "404",
     "500"
    ],
    "a": 1,
    "e": "Это ошибка клиента: запрос невозможно понять."
   },
   {
    "q": "В каком порядке пишут ответ?",
    "o": [
     "Заголовки, код, тело",
     "Тело, код, заголовки",
     "Код, тело, заголовки",
     "Порядок не важен"
    ],
    "a": 0,
    "e": "После WriteHeader заголовки уже отправлены, менять их поздно."
   },
   {
    "q": "Что случится, если забыть return после writeError?",
    "o": [
     "Обработчик продолжит и допишет лишнее",
     "Сервер остановится",
     "Клиент ничего не получит",
     "Код не скомпилируется"
    ],
    "a": 0,
    "e": "writeError — обычная функция, она не завершает обработчик."
   },
   {
    "q": "Что делает middleware?",
    "o": [
     "Оборачивает обработчик общим кодом",
     "Хранит данные между запросами",
     "Создаёт отдельный сервер",
     "Превращает JSON в структуру"
    ],
    "a": 0,
    "e": "Журнал, проверка ключа и ловля паники пишутся один раз и работают для всех."
   },
   {
    "q": "Зачем нужен http.MaxBytesReader?",
    "o": [
     "Сжимает тело ответа",
     "Ускоряет разбор JSON",
     "Считает число запросов",
     "Не даёт клиенту прислать слишком большое тело"
    ],
    "a": 3,
    "e": "Без ограничения один запрос может занять всю память сервера."
   },
   {
    "q": "Что даёт httptest.NewRecorder?",
    "o": [
     "Записывает ответ обработчика без сети",
     "Запускает сервер на случайном порту",
     "Записывает видео теста",
     "Отправляет запрос на чужой сервер"
    ],
    "a": 0,
    "e": "После вызова обработчика в записи лежат код, заголовки и тело."
   }
  ]
 }
]);
