addLessons("go", [
 {
  "id": "go-5-3",
  "body": "## Сеть ненадёжна\nСервисы редко живут в одиночку: магазин спрашивает склад, склад — службу доставки. Вызов обычной функции либо вернёт результат, либо нет. Вызов по сети может **зависнуть**, оборваться на середине, вернуть ошибку из-за минутной перегрузки или выполниться, но не донести ответ. Хорошая программа готова ко всему этому. В уроке соберём набор приёмов, которые есть в любом серьёзном сервисе.\n\nСети в браузере нет, поэтому код с `net/http` показан как текст: его можно запустить на своём компьютере. Логика приёмов от сети не зависит, и её вы проверите прямо здесь.\n\n## Клиент http.Client\nЗапросы отправляет `http.Client`. Один клиент создают на всю программу и используют из любых горутин: внутри он хранит открытые соединения и применяет их повторно.\n```text\nvar client = &http.Client{Timeout: 5 * time.Second}\n\nfunc getBook(ctx context.Context, base string, id int) (Book, error) {\n\tvar b Book\n\turl := fmt.Sprintf(\"%s/books/%d\", base, id)\n\treq, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)\n\tif err != nil {\n\t\treturn b, err\n\t}\n\tresp, err := client.Do(req)\n\tif err != nil {\n\t\treturn b, fmt.Errorf(\"запрос книги: %w\", err)\n\t}\n\tdefer resp.Body.Close()\n\tif resp.StatusCode != http.StatusOK {\n\t\treturn b, fmt.Errorf(\"сервер ответил %d\", resp.StatusCode)\n\t}\n\tbody := io.LimitReader(resp.Body, 1<<20) // не больше 1 МБ\n\tif err := json.NewDecoder(body).Decode(&b); err != nil {\n\t\treturn b, fmt.Errorf(\"разбор ответа: %w\", err)\n\t}\n\treturn b, nil\n}\n```\nОбратите внимание на две разные проверки. Ошибка из `client.Do` значит, что ответа **нет**: не нашли сервер, оборвалась связь, вышло время. Коды 404 и 500 ошибкой не считаются: ответ пришёл, и проверить `StatusCode` должны вы сами.\n\nЕсть короткие функции `http.Get` и `http.Post`. Они удобны для пробы, но используют клиент по умолчанию, а у него **нет таймаута**.\n\n## Таймауты\nБез таймаута зависший сервер подвесит и вас: горутины копятся, память кончается, падает весь сервис. Поэтому правило простое: **у каждого сетевого вызова есть предел времени**. Задают его двумя способами:\n- `Timeout` у клиента — общий предел на весь запрос, включая чтение тела;\n- контекст с `WithTimeout` — предел для конкретной операции, он передаётся дальше по цепочке вызовов.\n\nВ обработчике берут контекст самого запроса: `getBook(r.Context(), …)`. Если пользователь закрыл страницу, отменится и ваш запрос к складу.\n```go\ncall := func(ctx context.Context, d time.Duration) error {\n\tselect {\n\tcase <-time.After(d): // сервер думает d\n\t\treturn nil\n\tcase <-ctx.Done():\n\t\treturn ctx.Err()\n\t}\n}\nctx, cancel := context.WithTimeout(context.Background(), 30*time.Millisecond)\ndefer cancel()\nfmt.Println(call(ctx, 5*time.Millisecond)) // <nil>\nerr := call(ctx, time.Second)\nfmt.Println(errors.Is(err, context.DeadlineExceeded)) // true\n```\nПредел общий на обе операции: первая потратила 5 миллисекунд, второй осталось меньше.\n\nСерверу таймауты тоже нужны, иначе медленный клиент будет держать соединение часами:\n```text\nsrv := &http.Server{\n\tAddr:              \":8080\",\n\tHandler:           mux,\n\tReadHeaderTimeout: 5 * time.Second,  // на заголовки запроса\n\tReadTimeout:       10 * time.Second, // на весь запрос\n\tWriteTimeout:      10 * time.Second, // на ответ\n\tIdleTimeout:       60 * time.Second, // на ожидание следующего запроса\n}\n```\n\n## Закрытие тела ответа\n`resp.Body` — это открытое соединение. Не закрыли его — соединение не вернётся клиенту, и через тысячу запросов закончатся сокеты или файловые дескрипторы. Отсюда два правила:\n- `defer resp.Body.Close()` пишут сразу **после** проверки ошибки. Раньше нельзя: при ошибке `resp` равен `nil`;\n- закрывают тело всегда, даже если код 500 и содержимое не нужно.\n\nЧтобы соединение использовалось повторно, тело нужно дочитать до конца, обычно это делает сам разбор ответа. Если тело не нужно, его выбрасывают командой `io.Copy(io.Discard, resp.Body)`.\n\n## Повторы с задержкой\nМногие сбои проходят сами: сервер перезапускается, связь моргнула. Поэтому запрос повторяют, но с умом:\n- **не бесконечно**: обычно 3–5 попыток;\n- **с растущей паузой**: 100 мс, 200 мс, 400 мс. Это называется экспоненциальная задержка, сервер успевает прийти в себя;\n- **со случайной добавкой** (jitter): иначе тысяча клиентов повторит запрос в одну и ту же миллисекунду и уронит сервер снова;\n- **только то, что можно повторять**.\n\nКакие ответы повторяют: обрыв связи, 429, 502, 503, 504. Ошибку 400 или 404 повторять бессмысленно, ответ не изменится. Опасно повторять `POST`: деньги могли списаться, а потерялся только ответ. Такие запросы повторяют лишь с особым ключом, по которому сервер узнаёт повтор; об этом вы узнаете в уроке о микросервисах.\n```go\npackage main\n\nimport (\n\t\"context\"\n\t\"errors\"\n\t\"fmt\"\n\t\"math/rand/v2\"\n\t\"time\"\n)\n\nfunc retry(ctx context.Context, attempts int, f func() error) error {\n\tdelay := 10 * time.Millisecond\n\tvar err error\n\tfor i := range attempts {\n\t\tif err = f(); err == nil {\n\t\t\treturn nil\n\t\t}\n\t\tif i == attempts-1 {\n\t\t\tbreak // после последней попытки ждать незачем\n\t\t}\n\t\tjitter := rand.N(delay / 2) // случайная добавка до половины паузы\n\t\tselect {\n\t\tcase <-time.After(delay + jitter):\n\t\tcase <-ctx.Done():\n\t\t\treturn ctx.Err()\n\t\t}\n\t\tdelay *= 2\n\t}\n\treturn fmt.Errorf(\"попыток %d: %w\", attempts, err)\n}\n\nfunc main() {\n\tcalls := 0\n\terr := retry(context.Background(), 4, func() error {\n\t\tcalls++\n\t\tif calls < 3 {\n\t\t\treturn errors.New(\"503\")\n\t\t}\n\t\treturn nil\n\t})\n\tfmt.Println(calls, err) // 3 <nil>\n\n\terr = retry(context.Background(), 2, func() error { return errors.New(\"503\") })\n\tfmt.Println(err) // попыток 2: 503\n}\n```\nФункция `rand.N(d)` возвращает случайное значение от нуля до `d`, не включая `d`. Если сервер прислал заголовок `Retry-After`, ждут столько, сколько он просит.\n\n## Circuit breaker\nЕсли чужой сервис лежит, повторы только мешают: каждый пользователь ждёт таймаута, а больной сервис получает ещё больше запросов. **Circuit breaker** («предохранитель») работает как автомат в электрощитке: после серии сбоев он размыкает цепь и сразу отвечает ошибкой, не тратя времени. У него три состояния:\n- **закрыт** — всё работает, запросы идут, сбои подряд считаются;\n- **открыт** — сбоев слишком много, запросы сразу отклоняются;\n- **полуоткрыт** — после паузы пропускается один пробный запрос: успех закрывает предохранитель, сбой снова открывает.\n\n```go\npackage main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n\t\"time\"\n)\n\nvar ErrOpen = errors.New(\"сервис временно отключён\")\n\ntype Breaker struct {\n\tfailures int\n\tlimit    int           // сколько сбоев подряд терпим\n\tpause    time.Duration // сколько ждём перед пробой\n\topenedAt time.Time\n\tnow      func() time.Time // часы, чтобы проверять без ожидания\n}\n\nfunc (b *Breaker) Do(f func() error) error {\n\tif b.failures >= b.limit && b.now().Sub(b.openedAt) < b.pause {\n\t\treturn ErrOpen\n\t}\n\terr := f()\n\tif err != nil {\n\t\tb.failures++\n\t\tif b.failures >= b.limit {\n\t\t\tb.openedAt = b.now()\n\t\t}\n\t\treturn err\n\t}\n\tb.failures = 0\n\treturn nil\n}\n\nfunc main() {\n\tclock := time.Date(2027, 1, 2, 12, 0, 0, 0, time.UTC)\n\tb := &Breaker{limit: 2, pause: time.Minute, now: func() time.Time { return clock }}\n\tbad := func() error { return errors.New(\"сбой\") }\n\tgood := func() error { return nil }\n\n\tfmt.Println(b.Do(bad))  // сбой\n\tfmt.Println(b.Do(bad))  // сбой\n\tfmt.Println(b.Do(good)) // сервис временно отключён\n\tclock = clock.Add(2 * time.Minute)\n\tfmt.Println(b.Do(good)) // <nil>\n}\n```\nДля настоящего сервиса к этому добавляют мьютекс или берут готовую библиотеку, например `sony/gobreaker`. Когда предохранитель открыт, пользователю показывают запасной вариант: данные из кеша, пустой список рекомендаций или вежливое сообщение.\n\n## Ограничение запросов\nСвой сервер тоже нужно беречь. Один клиент с ошибкой в цикле может занять его целиком. Поэтому запросы **считают по каждому клиенту** и лишним отвечают 429 «Too Many Requests». Клиента узнают по ключу API или по адресу. Вы уже знаете ведро с жетонами; другой понятный способ — **скользящее окно**: хранить моменты последних запросов и разрешать не больше `limit` за последние `window`.\n```go\nwindow := 10 // секунд\nlimit := 2\nvar seen []int // моменты разрешённых запросов\nallow := func(now int) bool {\n\tfor len(seen) > 0 && seen[0] <= now-window {\n\t\tseen = seen[1:] // забываем старые\n\t}\n\tif len(seen) == limit {\n\t\treturn false\n\t}\n\tseen = append(seen, now)\n\treturn true\n}\nfmt.Println(allow(1), allow(5), allow(8), allow(11)) // true true false true\n```\nОграничивают и число **одновременных** запросов к чужому сервису — семафором.\n\n## Корректная остановка сервера\nПри обновлении сервис останавливают сигналом SIGTERM. Если выйти сразу, начатые запросы оборвутся. Метод `Shutdown` перестаёт принимать новые соединения и ждёт, пока закончатся текущие:\n```text\nfunc run() error {\n\tsrv := &http.Server{Addr: \":8080\", Handler: routes()}\n\tctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)\n\tdefer stop()\n\n\tserverErr := make(chan error, 1)\n\tgo func() { serverErr <- srv.ListenAndServe() }()\n\n\tselect {\n\tcase err := <-serverErr:\n\t\treturn err // сервер не смог запуститься\n\tcase <-ctx.Done():\n\t\tlog.Println(\"останавливаюсь\")\n\t}\n\tshutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)\n\tdefer cancel()\n\treturn srv.Shutdown(shutdownCtx)\n}\n```\nТонкие места:\n- после `Shutdown` функция `ListenAndServe` сразу возвращает `http.ErrServerClosed`, это не поломка;\n- `main` должна дождаться `Shutdown`, иначе программа закончится раньше запросов;\n- контекст остановки создаём от `context.Background()`: прежний уже отменён;\n- базу данных закрывают **после** сервера, ведь последним запросам она ещё нужна.\n\n## Типичные ошибки\n- Новый `http.Client` на каждый запрос: соединения не используются повторно.\n- Нет таймаута ни в клиенте, ни в контексте.\n- Повтор без паузы превращает маленький сбой в большую аварию.\n- Повторы на каждом уровне: три попытки на трёх уровнях — это уже 27 запросов.\n\n## Итоги\n- Один `http.Client` на программу, у каждого вызова есть таймаут.\n- `err` говорит об отсутствии ответа, а код ответа проверяют отдельно.\n- `defer resp.Body.Close()` стоит сразу после проверки ошибки.\n- Повторяют временные сбои: мало раз, с растущей паузой и случайной добавкой.\n- Circuit breaker быстро отказывает, пока чужой сервис лежит.\n- Лишним запросам отвечают 429, а `Shutdown` даёт закончить начатые.",
  "tasks": [
   {
    "q": "Решите, стоит ли повторять запрос. Повторять можно, если метод безопасен для повтора (GET, PUT или DELETE) и ответ временный: 429, 502, 503, 504 или обрыв связи. Обрыв записан кодом 0.\n\nВходные данные:\nДо конца ввода строки: метод и код ответа через пробел (не больше 50 строк).\n\nВыходные данные:\nДля каждой строки одно из слов: успех (код от 200 до 299), повторить или сдаться.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\nfunc decide(method string, code int) string {\n\treturn \"\" // напишите правила\n}\n\nfunc main() {\n\tfor {\n\t\tvar method string\n\t\tvar code int\n\t\tif _, err := fmt.Scan(&method, &code); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tfmt.Println(decide(method, code))\n\t}\n}",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc decide(method string, code int) string {\n\tif code >= 200 && code <= 299 {\n\t\treturn \"успех\"\n\t}\n\tsafe := method == \"GET\" || method == \"PUT\" || method == \"DELETE\"\n\ttemporary := false\n\tswitch code {\n\tcase 0, 429, 502, 503, 504:\n\t\ttemporary = true\n\t}\n\tif safe && temporary {\n\t\treturn \"повторить\"\n\t}\n\treturn \"сдаться\"\n}\n\nfunc main() {\n\tfor {\n\t\tvar method string\n\t\tvar code int\n\t\tif _, err := fmt.Scan(&method, &code); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tfmt.Println(decide(method, code))\n\t}\n}",
    "method": "Нужны оба условия. Код 404 не изменится от повтора, а повторный POST может создать второй заказ: при обрыве мы не знаем, выполнился ли первый.",
    "tests": [
     {
      "input": "GET 200\nGET 503\nPOST 503\nGET 404",
      "expected": "успех\nповторить\nсдаться\nсдаться"
     },
     {
      "input": "DELETE 0\nPOST 0",
      "expected": "повторить\nсдаться"
     },
     {
      "input": "PUT 429\nPOST 201\nGET 500",
      "expected": "повторить\nуспех\nсдаться"
     }
    ]
   },
   {
    "q": "Рассчитайте паузы между попытками. Первая пауза равна base, каждая следующая вдвое больше, но не больше cap. Паузы есть только между попытками, после последней её нет.\n\nВходные данные:\nТри целых числа через пробел: base и cap в миллисекундах (от 1 до 100000) и число попыток (от 1 до 30).\n\nВыходные данные:\nПервая строка — паузы через пробел или слово нет, если попытка одна. Вторая строка «всего: s» — сумма пауз в миллисекундах.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\nfunc main() {\n\tvar base, limit, attempts int\n\tfmt.Scan(&base, &limit, &attempts)\n\tvar pauses []string\n\ttotal := 0\n\tdelay := min(base, limit)\n\tfor range attempts - 1 {\n\t\tpauses = append(pauses, fmt.Sprint(delay))\n\t\ttotal += delay\n\t\tdelay = min(delay*2, limit)\n\t}\n\tif len(pauses) == 0 {\n\t\tfmt.Println(\"нет\")\n\t} else {\n\t\tfmt.Println(strings.Join(pauses, \" \"))\n\t}\n\tfmt.Println(\"всего:\", total)\n}",
    "method": "Потолок применяем сразу после удвоения: тогда число не растёт без предела и не переполняется. Функция fmt.Sprint превращает число в строку. Случайную добавку здесь не считаем, в настоящей программе она нужна.",
    "tests": [
     {
      "input": "100 1000 6",
      "expected": "100 200 400 800 1000\nвсего: 2500"
     },
     {
      "input": "50 1000 1",
      "expected": "нет\nвсего: 0"
     },
     {
      "input": "500 200 3",
      "expected": "200 200\nвсего: 400"
     }
    ]
   },
   {
    "q": "Напишите функцию retry, которая вызывает переданную функцию не больше заданного числа раз. Ошибка ErrPermanent значит, что повторять бесполезно: нужно остановиться сразу. Паузы в этой задаче не делайте.\n\nВходные данные:\nВ первой строке целое число — наибольшее количество попыток (от 1 до 10). Во второй строке ответы сервера по порядку через пробел: ok, temp (временный сбой) или perm (постоянная ошибка). Ответов не меньше, чем попыток.\n\nВыходные данные:\nДве строки: «попыток: k» и «итог: …», где итог — успех, временный сбой или постоянная ошибка.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nvar (\n\tErrTemporary = errors.New(\"временный сбой\")\n\tErrPermanent = errors.New(\"постоянная ошибка\")\n)\n\nfunc retry(attempts int, f func() error) error {\n\treturn nil // напишите цикл\n}\n\nfunc main() {\n\tvar attempts int\n\tfmt.Scan(&attempts)\n\tcalls := 0\n\terr := retry(attempts, func() error {\n\t\tcalls++\n\t\tvar answer string\n\t\tfmt.Scan(&answer)\n\t\tswitch answer {\n\t\tcase \"temp\":\n\t\t\treturn fmt.Errorf(\"попытка %d: %w\", calls, ErrTemporary)\n\t\tcase \"perm\":\n\t\t\treturn fmt.Errorf(\"попытка %d: %w\", calls, ErrPermanent)\n\t\t}\n\t\treturn nil\n\t})\n\tfmt.Println(\"попыток:\", calls)\n\t_ = err // напечатайте итог\n}",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nvar (\n\tErrTemporary = errors.New(\"временный сбой\")\n\tErrPermanent = errors.New(\"постоянная ошибка\")\n)\n\nfunc retry(attempts int, f func() error) error {\n\tvar err error\n\tfor range attempts {\n\t\terr = f()\n\t\tif err == nil || errors.Is(err, ErrPermanent) {\n\t\t\treturn err\n\t\t}\n\t}\n\treturn err\n}\n\nfunc main() {\n\tvar attempts int\n\tfmt.Scan(&attempts)\n\tcalls := 0\n\terr := retry(attempts, func() error {\n\t\tcalls++\n\t\tvar answer string\n\t\tfmt.Scan(&answer)\n\t\tswitch answer {\n\t\tcase \"temp\":\n\t\t\treturn fmt.Errorf(\"попытка %d: %w\", calls, ErrTemporary)\n\t\tcase \"perm\":\n\t\t\treturn fmt.Errorf(\"попытка %d: %w\", calls, ErrPermanent)\n\t\t}\n\t\treturn nil\n\t})\n\tfmt.Println(\"попыток:\", calls)\n\tswitch {\n\tcase err == nil:\n\t\tfmt.Println(\"итог: успех\")\n\tcase errors.Is(err, ErrPermanent):\n\t\tfmt.Println(\"итог:\", ErrPermanent)\n\tdefault:\n\t\tfmt.Println(\"итог:\", ErrTemporary)\n\t}\n}",
    "method": "retry получает функцию и не знает, что внутри: запрос, база или файл. Вид ошибки узнаём через errors.Is, потому что она обёрнута. После последней попытки возвращаем последнюю ошибку, а не теряем её.",
    "tests": [
     {
      "input": "3\ntemp temp ok",
      "expected": "попыток: 3\nитог: успех"
     },
     {
      "input": "5\ntemp perm ok ok ok",
      "expected": "попыток: 2\nитог: постоянная ошибка"
     },
     {
      "input": "2\ntemp temp ok",
      "expected": "попыток: 2\nитог: временный сбой"
     }
    ]
   },
   {
    "q": "Отправьте несколько «запросов» одновременно, каждый в своей горутине и со своим контекстом context.WithTimeout. Запрос длится заданное время. Если оно больше таймаута, вызов должен прерваться.\n\nВходные данные:\nВ первой строке два целых числа: n — запросов (от 1 до 20) и таймаут в миллисекундах (от 50 до 200). Дальше n строк: имя и длительность в миллисекундах (отличается от таймаута хотя бы на 40).\n\nВыходные данные:\nn строк в порядке ввода: «имя: готово» или «имя: таймаут».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"context\"\n\t\"errors\"\n\t\"fmt\"\n\t\"sync\"\n\t\"time\"\n)\n\nfunc call(ctx context.Context, d time.Duration) error {\n\tselect {\n\tcase <-time.After(d):\n\t\treturn nil\n\tcase <-ctx.Done():\n\t\treturn ctx.Err()\n\t}\n}\n\nfunc main() {\n\tvar n, limit int\n\tfmt.Scan(&n, &limit)\n\tresults := make([]string, n)\n\tvar wg sync.WaitGroup\n\tfor i := range n {\n\t\tvar name string\n\t\tvar ms int\n\t\tfmt.Scan(&name, &ms)\n\t\twg.Go(func() {\n\t\t\tctx, cancel := context.WithTimeout(context.Background(), time.Duration(limit)*time.Millisecond)\n\t\t\tdefer cancel()\n\t\t\terr := call(ctx, time.Duration(ms)*time.Millisecond)\n\t\t\tif errors.Is(err, context.DeadlineExceeded) {\n\t\t\t\tresults[i] = name + \": таймаут\"\n\t\t\t\treturn\n\t\t\t}\n\t\t\tresults[i] = name + \": готово\"\n\t\t})\n\t}\n\twg.Wait()\n\tfor _, r := range results {\n\t\tfmt.Println(r)\n\t}\n}",
    "method": "select ждёт, что случится раньше: ответ или конец времени. У каждого запроса свой контекст, поэтому медленный сосед не мешает быстрому. defer cancel() освобождает таймер. Результаты кладём в срез по номеру, и порядок вывода не зависит от скорости.",
    "tests": [
     {
      "input": "3 100\nсклад 10\nдоставка 500\nцены 40",
      "expected": "склад: готово\nдоставка: таймаут\nцены: готово"
     },
     {
      "input": "1 50\na 1000",
      "expected": "a: таймаут"
     },
     {
      "input": "2 200\nx 5\ny 150",
      "expected": "x: готово\ny: готово"
     }
    ]
   },
   {
    "q": "В программе утечка: тело ответа закрывается не всегда. Исправьте функцию fetch так, чтобы соединение закрывалось при любом исходе, но не закрывалось, если ответа нет вовсе.\n\nВходные данные:\nДо конца ввода строки: код ответа и слово. Код 0 — соединения не было. Слово json — тело разбирается, слово bad — нет.\n\nВыходные данные:\nДля каждой строки результат: «нет ответа», «код N» (если код не 200), «плохое тело» или «готово». В конце строка «открыто: k» — сколько соединений осталось открытыми.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nvar opened int // сколько соединений открыто сейчас\n\ntype Response struct {\n\tCode int\n\tBody string\n}\n\nfunc (r *Response) Close() {\n\topened--\n}\n\nfunc do(code int, body string) (*Response, error) {\n\tif code == 0 {\n\t\treturn nil, errors.New(\"нет ответа\")\n\t}\n\topened++\n\treturn &Response{code, body}, nil\n}\n\nfunc fetch(code int, body string) error {\n\tresp, err := do(code, body)\n\tif err != nil {\n\t\treturn err\n\t}\n\tif resp.Code != 200 {\n\t\treturn fmt.Errorf(\"код %d\", resp.Code) // утечка!\n\t}\n\tif resp.Body != \"json\" {\n\t\treturn errors.New(\"плохое тело\") // утечка!\n\t}\n\tresp.Close()\n\treturn nil\n}\n\nfunc main() {\n\tfor {\n\t\tvar code int\n\t\tvar body string\n\t\tif _, err := fmt.Scan(&code, &body); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tif err := fetch(code, body); err != nil {\n\t\t\tfmt.Println(err)\n\t\t} else {\n\t\t\tfmt.Println(\"готово\")\n\t\t}\n\t}\n\tfmt.Println(\"открыто:\", opened)\n}",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nvar opened int\n\ntype Response struct {\n\tCode int\n\tBody string\n}\n\nfunc (r *Response) Close() {\n\topened--\n}\n\nfunc do(code int, body string) (*Response, error) {\n\tif code == 0 {\n\t\treturn nil, errors.New(\"нет ответа\")\n\t}\n\topened++\n\treturn &Response{code, body}, nil\n}\n\nfunc fetch(code int, body string) error {\n\tresp, err := do(code, body)\n\tif err != nil {\n\t\treturn err\n\t}\n\tdefer resp.Close()\n\tif resp.Code != 200 {\n\t\treturn fmt.Errorf(\"код %d\", resp.Code)\n\t}\n\tif resp.Body != \"json\" {\n\t\treturn errors.New(\"плохое тело\")\n\t}\n\treturn nil\n}\n\nfunc main() {\n\tfor {\n\t\tvar code int\n\t\tvar body string\n\t\tif _, err := fmt.Scan(&code, &body); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tif err := fetch(code, body); err != nil {\n\t\t\tfmt.Println(err)\n\t\t} else {\n\t\t\tfmt.Println(\"готово\")\n\t\t}\n\t}\n\tfmt.Println(\"открыто:\", opened)\n}",
    "method": "defer сразу после проверки ошибки закрывает тело на всех путях. Поставить его до проверки нельзя: при обрыве связи resp равен nil. Прежний вызов Close в конце нужно убрать, иначе тело закроется дважды.",
    "tests": [
     {
      "input": "200 json\n500 json\n200 bad\n0 json",
      "expected": "готово\nкод 500\nплохое тело\nнет ответа\nоткрыто: 0"
     },
     {
      "input": "0 bad",
      "expected": "нет ответа\nоткрыто: 0"
     },
     {
      "input": "404 bad\n200 json",
      "expected": "код 404\nготово\nоткрыто: 0"
     }
    ]
   },
   {
    "q": "Ограничьте запросы каждого клиента скользящим окном: не больше limit разрешённых запросов за последние window секунд. Запрос в момент t не учитывает разрешённые запросы с моментом t - window и раньше. Отклонённые запросы в окно не попадают.\n\nВходные данные:\nВ первой строке три целых числа: limit (от 1 до 100), window (от 1 до 3600) и n — запросов (от 1 до 200). Дальше n строк: момент в секундах (по неубыванию) и имя клиента.\n\nВыходные данные:\nДля каждого запроса 200 или 429. В последней строке имена клиентов, получивших хотя бы один отказ, по алфавиту через пробел или слово нет.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"maps\"\n\t\"slices\"\n\t\"strings\"\n)\n\ntype Limiter struct {\n\tlimit, window int\n\tseen          map[string][]int\n}\n\nfunc (l *Limiter) Allow(client string, now int) bool {\n\ttimes := l.seen[client]\n\tfor len(times) > 0 && times[0] <= now-l.window {\n\t\ttimes = times[1:]\n\t}\n\tok := len(times) < l.limit\n\tif ok {\n\t\ttimes = append(times, now)\n\t}\n\tl.seen[client] = times\n\treturn ok\n}\n\nfunc main() {\n\tvar n int\n\tl := &Limiter{seen: map[string][]int{}}\n\tfmt.Scan(&l.limit, &l.window, &n)\n\trefused := map[string]bool{}\n\tfor range n {\n\t\tvar now int\n\t\tvar client string\n\t\tfmt.Scan(&now, &client)\n\t\tif l.Allow(client, now) {\n\t\t\tfmt.Println(200)\n\t\t} else {\n\t\t\tfmt.Println(429)\n\t\t\trefused[client] = true\n\t\t}\n\t}\n\tif len(refused) == 0 {\n\t\tfmt.Println(\"нет\")\n\t\treturn\n\t}\n\tfmt.Println(strings.Join(slices.Sorted(maps.Keys(refused)), \" \"))\n}",
    "method": "У каждого клиента своя очередь моментов, поэтому шумный сосед не мешает остальным. Старые моменты лежат в начале среза, их отбрасываем. В настоящем сервере Limiter вызывают из middleware, и ему нужен мьютекс.",
    "tests": [
     {
      "input": "2 10 5\n1 anna\n5 anna\n8 anna\n8 oleg\n11 anna",
      "expected": "200\n200\n429\n200\n200\nanna"
     },
     {
      "input": "1 60 2\n0 a\n60 a",
      "expected": "200\n200\nнет"
     },
     {
      "input": "1 5 4\n1 b\n1 a\n2 a\n3 b",
      "expected": "200\n200\n429\n429\na b"
     }
    ]
   },
   {
    "q": "Когда сервис не отвечает, можно вернуть последние удачные данные. Напишите клиент с запасным ответом: удачный ответ сохраняется в кеше, при сбое возвращается значение из кеша с пометкой, а если в кеше ничего нет или запись старше ttl секунд — ошибка.\n\nВходные данные:\nВ первой строке целое число ttl (от 1 до 1000). Дальше до конца ввода строки: момент в секундах (по неубыванию), ключ и ответ. Ответ — значение (одно слово) или слово fail.\n\nВыходные данные:\nДля каждой строки: «значение», «значение (из кеша, возраст a)» или «недоступно». Запись возрастом ровно ttl ещё годится.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\ntype entry struct {\n\tvalue string\n\tat    int\n}\n\ntype Client struct {\n\tttl   int\n\tcache map[string]entry\n}\n\nvar ErrUnavailable = errors.New(\"недоступно\")\n\nfunc (c *Client) Get(key string, now int, fetch func() (string, error)) (string, error) {\n\tvalue, err := fetch()\n\tif err == nil {\n\t\tc.cache[key] = entry{value, now}\n\t\treturn value, nil\n\t}\n\told, ok := c.cache[key]\n\tif !ok || now-old.at > c.ttl {\n\t\treturn \"\", ErrUnavailable\n\t}\n\treturn fmt.Sprintf(\"%s (из кеша, возраст %d)\", old.value, now-old.at), nil\n}\n\nfunc main() {\n\tc := &Client{cache: map[string]entry{}}\n\tfmt.Scan(&c.ttl)\n\tfor {\n\t\tvar now int\n\t\tvar key, answer string\n\t\tif _, err := fmt.Scan(&now, &key, &answer); err != nil {\n\t\t\tbreak\n\t\t}\n\t\ttext, err := c.Get(key, now, func() (string, error) {\n\t\t\tif answer == \"fail\" {\n\t\t\t\treturn \"\", errors.New(\"сбой\")\n\t\t\t}\n\t\t\treturn answer, nil\n\t\t})\n\t\tif err != nil {\n\t\t\tfmt.Println(err)\n\t\t\tcontinue\n\t\t}\n\t\tfmt.Println(text)\n\t}\n}",
    "method": "Клиент сначала пробует получить свежие данные и только при сбое смотрит в кеш. Пометка о возрасте честно сообщает, что данные старые. Предел ttl нужен, чтобы не показывать цену недельной давности.",
    "tests": [
     {
      "input": "60\n0 цена 100\n30 цена fail\n100 цена fail",
      "expected": "100\n100 (из кеша, возраст 30)\nнедоступно"
     },
     {
      "input": "10\n5 a fail\n6 a x\n16 a fail",
      "expected": "недоступно\nx\nx (из кеша, возраст 10)"
     },
     {
      "input": "5\n1 a one\n2 b two\n3 a three\n4 a fail\n4 b fail",
      "expected": "one\ntwo\nthree\nthree (из кеша, возраст 1)\ntwo (из кеша, возраст 2)"
     }
    ]
   },
   {
    "q": "Напишите circuit breaker. Закрытый пропускает запросы и считает сбои подряд, после limit сбоев подряд открывается. Открытый отклоняет запросы, пока с момента открытия не пройдёт pause секунд. Затем пропускает пробный запрос: успех закрывает предохранитель, сбой снова открывает его с этого момента.\n\nВходные данные:\nВ первой строке два целых числа: limit (от 1 до 10) и pause (от 1 до 1000). Дальше до конца ввода строки: момент в секундах (по неубыванию) и ответ сервиса ok или fail — что он ответит, если запрос дойдёт.\n\nВыходные данные:\nДля каждого запроса: «успех», «сбой» или «отклонён», затем через пробел состояние после запроса: закрыт или открыт.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Breaker struct {\n\tlimit, pause int\n\tfailures     int\n\topen         bool\n\topenedAt     int\n}\n\n// Do возвращает «успех», «сбой» или «отклонён»\nfunc (b *Breaker) Do(now int, ok bool) string {\n\treturn \"\"\n}\n\nfunc main() {\n\tb := &Breaker{}\n\tfmt.Scan(&b.limit, &b.pause)\n}",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Breaker struct {\n\tlimit, pause int\n\tfailures     int\n\topen         bool\n\topenedAt     int\n}\n\nfunc (b *Breaker) Do(now int, ok bool) string {\n\tif b.open && now-b.openedAt < b.pause {\n\t\treturn \"отклонён\"\n\t}\n\tif ok {\n\t\tb.open = false\n\t\tb.failures = 0\n\t\treturn \"успех\"\n\t}\n\tb.failures++\n\tif b.open || b.failures >= b.limit {\n\t\tb.open = true\n\t\tb.openedAt = now\n\t}\n\treturn \"сбой\"\n}\n\nfunc main() {\n\tb := &Breaker{}\n\tfmt.Scan(&b.limit, &b.pause)\n\tfor {\n\t\tvar now int\n\t\tvar answer string\n\t\tif _, err := fmt.Scan(&now, &answer); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tstate := \"закрыт\"\n\t\tresult := b.Do(now, answer == \"ok\")\n\t\tif b.open {\n\t\t\tstate = \"открыт\"\n\t\t}\n\t\tfmt.Println(result, state)\n\t}\n}",
    "method": "Если предохранитель открыт и пауза прошла, запрос становится пробным: код идёт дальше обычным путём. Успех сбрасывает счётчик, поэтому считаются только сбои подряд. При неудачной пробе момент открытия обновляется, и пауза начинается заново.",
    "tests": [
     {
      "input": "2 10\n0 fail\n1 fail\n2 ok\n11 ok",
      "expected": "сбой закрыт\nсбой открыт\nотклонён открыт\nуспех закрыт"
     },
     {
      "input": "1 5\n0 fail\n5 fail\n9 ok\n10 ok",
      "expected": "сбой открыт\nсбой открыт\nотклонён открыт\nуспех закрыт"
     },
     {
      "input": "2 10\n0 fail\n1 ok\n2 fail",
      "expected": "сбой закрыт\nуспех закрыт\nсбой закрыт"
     }
    ]
   },
   {
    "q": "Смоделируйте остановку сервера методом Shutdown. Сигнал приходит в момент stop, начатые запросы могут работать ещё не больше wait секунд. Запросы, пришедшие в момент stop и позже, не принимаются.\n\nВходные данные:\nВ первой строке три целых числа: stop, wait и n — запросов (от 1 до 100). Дальше n строк: имя, момент прихода и длительность в секундах (от 1).\n\nВыходные данные:\nДля каждого запроса в порядке ввода: «имя: отклонён», «имя: выполнен» или «имя: оборван». В конце строка «сервер остановлен в T»: T — когда закончился последний принятый запрос, но не раньше stop и не позже stop + wait.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tvar stop, wait, n int\n\tfmt.Scan(&stop, &wait, &n)\n\tend := stop\n\tfor range n {\n\t\tvar name string\n\t\tvar start, duration int\n\t\tfmt.Scan(&name, &start, &duration)\n\t\tif start >= stop {\n\t\t\tfmt.Printf(\"%s: отклонён\\n\", name)\n\t\t\tcontinue\n\t\t}\n\t\tfinish := start + duration\n\t\tif finish > stop+wait {\n\t\t\tfmt.Printf(\"%s: оборван\\n\", name)\n\t\t\tfinish = stop + wait\n\t\t} else {\n\t\t\tfmt.Printf(\"%s: выполнен\\n\", name)\n\t\t}\n\t\tend = max(end, finish)\n\t}\n\tfmt.Println(\"сервер остановлен в\", end)\n}",
    "method": "Shutdown не ждёт весь срок: он возвращается, как только закончился последний запрос. Поэтому момент остановки — наибольшее время окончания. Если хотя бы один запрос не уложился, сервер стоит до конца срока и обрывает его.",
    "tests": [
     {
      "input": "100 10 3\na 50 10\nb 95 8\nc 100 1",
      "expected": "a: выполнен\nb: выполнен\nc: отклонён\nсервер остановлен в 103"
     },
     {
      "input": "10 5 2\nlong 9 100\nx 2 3",
      "expected": "long: оборван\nx: выполнен\nсервер остановлен в 15"
     },
     {
      "input": "7 30 1\na 1 2",
      "expected": "a: выполнен\nсервер остановлен в 7"
     }
    ]
   },
   {
    "q": "Соедините повторы и circuit breaker. Каждый вызов делает до tries попыток, пока не получит ok. Предохранитель считает сбойные попытки подряд по всем вызовам. Как только их стало limit, он открывается: текущий вызов сразу заканчивается ошибкой, а следующие skip вызовов отклоняются без попыток. Вызов после них работает как обычно, но счётчик сбоев начинается с limit - 1, и первый же сбой снова открывает предохранитель.\n\nВходные данные:\nВ первой строке четыре целых числа: tries (от 1 до 5), limit (от 1 до 10), skip (от 1 до 10) и calls — вызовов (от 1 до 30). Во второй строке ответы сервиса по порядку, ok или fail; каждая попытка берёт следующий. Ответов хватает на все попытки.\n\nВыходные данные:\nДля каждого вызова: «успех, попыток k», «ошибка, попыток k» или «отклонён». В конце строка «запросов к сервису: s».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Client struct {\n\ttries, limit, skip int\n\tfailures           int\n\tblocked            int // сколько вызовов ещё отклонить\n\trequests           int\n}\n\nfunc (c *Client) Call(send func() bool) string {\n\tif c.blocked > 0 {\n\t\tc.blocked--\n\t\treturn \"отклонён\"\n\t}\n\tfor attempt := 1; attempt <= c.tries; attempt++ {\n\t\tc.requests++\n\t\tif send() {\n\t\t\tc.failures = 0\n\t\t\treturn fmt.Sprintf(\"успех, попыток %d\", attempt)\n\t\t}\n\t\tc.failures++\n\t\tif c.failures >= c.limit {\n\t\t\tc.failures = c.limit - 1\n\t\t\tc.blocked = c.skip\n\t\t\treturn fmt.Sprintf(\"ошибка, попыток %d\", attempt)\n\t\t}\n\t}\n\treturn fmt.Sprintf(\"ошибка, попыток %d\", c.tries)\n}\n\nfunc main() {\n\tc := &Client{}\n\tvar calls int\n\tfmt.Scan(&c.tries, &c.limit, &c.skip, &calls)\n\tfor range calls {\n\t\tfmt.Println(c.Call(func() bool {\n\t\t\tvar answer string\n\t\t\tfmt.Scan(&answer)\n\t\t\treturn answer == \"ok\"\n\t\t}))\n\t}\n\tfmt.Println(\"запросов к сервису:\", c.requests)\n}",
    "method": "Предохранитель проверяют до повторов, а каждую попытку сообщают ему. Поэтому больной сервис получает мало запросов, хотя клиент и умеет повторять. При открытии счётчик ставим на limit - 1: следующий пропущенный вызов станет пробным, и один сбой вернёт отказы. Успех сбрасывает счётчик полностью.",
    "tests": [
     {
      "input": "3 4 2 5\nfail fail fail fail ok",
      "expected": "ошибка, попыток 3\nошибка, попыток 1\nотклонён\nотклонён\nуспех, попыток 1\nзапросов к сервису: 5"
     },
     {
      "input": "3 10 1 2\nfail ok ok",
      "expected": "успех, попыток 2\nуспех, попыток 1\nзапросов к сервису: 3"
     },
     {
      "input": "2 2 1 5\nfail fail fail ok",
      "expected": "ошибка, попыток 2\nотклонён\nошибка, попыток 1\nотклонён\nуспех, попыток 1\nзапросов к сервису: 4"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем опасен http.Get в рабочей программе?",
    "o": [
     "Он не умеет читать JSON",
     "Он отправляет запрос дважды",
     "У клиента по умолчанию нет таймаута",
     "Он работает только с localhost"
    ],
    "a": 2,
    "e": "Зависший сервер подвесит и вашу горутину. Создайте свой клиент с Timeout."
   },
   {
    "q": "Сервер ответил кодом 500. Что вернёт client.Do?",
    "o": [
     "Ответ с StatusCode 500 и err равный nil",
     "Ошибку и пустой ответ",
     "Панику",
     "Ошибку с текстом 500"
    ],
    "a": 0,
    "e": "Ответ пришёл, значит, сетевой ошибки нет. Код проверяют отдельно."
   },
   {
    "q": "Где ставят defer resp.Body.Close()?",
    "o": [
     "До проверки ошибки",
     "Сразу после проверки ошибки",
     "Только после успешного разбора JSON",
     "В начале main"
    ],
    "a": 1,
    "e": "При ошибке resp равен nil, а после проверки defer закроет тело на любом пути."
   },
   {
    "q": "Зачем к паузе между повторами добавляют случайную часть?",
    "o": [
     "Чтобы пауза была короче",
     "Чтобы обмануть ограничитель запросов",
     "Чтобы клиенты не повторяли запрос одновременно",
     "Так требует пакет net/http"
    ],
    "a": 2,
    "e": "Без добавки все клиенты вернутся в один момент и снова перегрузят сервер."
   },
   {
    "q": "Какой ответ имеет смысл повторить через паузу?",
    "o": [
     "404",
     "400",
     "503",
     "401"
    ],
    "a": 2,
    "e": "503 — временная недоступность. Остальные коды от повтора не изменятся."
   },
   {
    "q": "Почему нельзя бездумно повторять POST?",
    "o": [
     "Тело POST отправляется только один раз",
     "Сервер всегда отвечает на повтор кодом 405",
     "Первый запрос мог выполниться, хотя ответ потерялся",
     "POST не поддерживает таймауты"
    ],
    "a": 2,
    "e": "Повтор может создать второй заказ или списать деньги дважды."
   },
   {
    "q": "Что делает открытый circuit breaker?",
    "o": [
     "Пропускает все запросы без ограничений",
     "Сразу отклоняет запросы",
     "Повторяет запрос, пока не получит успех",
     "Перезапускает чужой сервис"
    ],
    "a": 1,
    "e": "Он бережёт больной сервис и не заставляет пользователей ждать таймаута."
   },
   {
    "q": "Какой код отвечают клиенту, который превысил лимит запросов?",
    "o": [
     "404",
     "429",
     "503",
     "302"
    ],
    "a": 1,
    "e": "429 Too Many Requests означает, что клиенту нужно снизить частоту."
   },
   {
    "q": "Что делает srv.Shutdown(ctx)?",
    "o": [
     "Мгновенно обрывает все соединения",
     "Перезапускает сервер",
     "Ждёт текущие запросы без ограничения времени",
     "Не принимает новые запросы и ждёт окончания текущих"
    ],
    "a": 3,
    "e": "Ожидание ограничено переданным контекстом."
   },
   {
    "q": "Сколько клиентов http.Client обычно нужно программе?",
    "o": [
     "Новый на каждый запрос",
     "Один общий, его можно использовать из разных горутин",
     "По одному на каждую горутину",
     "Столько же, сколько ядер процессора"
    ],
    "a": 1,
    "e": "Клиент хранит соединения и применяет их повторно, создавать его заново расточительно."
   }
  ]
 },
 {
  "id": "go-5-4",
  "body": "## Зачем сервису база данных\nДанные в `map` пропадают при перезапуске, а файл JSON приходится переписывать целиком и страшно менять из двух запросов сразу. **База данных** — отдельная программа, которая хранит данные на диске, быстро ищет, пускает многих клиентов одновременно и не теряет записанное при сбое. Популярны PostgreSQL, MySQL и SQLite. Последняя хранит всё в одном файле и не требует отдельного сервера.\n\nДанные лежат в **таблицах**: столбцы — поля, строки — записи. Управляют ими на языке **SQL**. Для урока хватит пяти команд:\n```text\nCREATE TABLE books (\n\tid    INTEGER PRIMARY KEY,\n\ttitle TEXT NOT NULL,\n\tprice INTEGER NOT NULL\n);\nINSERT INTO books (title, price) VALUES ('Go', 500);\nSELECT id, title, price FROM books WHERE price < 1000 ORDER BY price;\nUPDATE books SET price = 450 WHERE id = 1;\nDELETE FROM books WHERE id = 1;\n```\n`PRIMARY KEY` — уникальный номер строки, `NOT NULL` запрещает пустое значение, `WHERE` отбирает строки, `ORDER BY` сортирует. Забытый `WHERE` у `UPDATE` или `DELETE` изменит **все** строки.\n\nБазы в браузере нет, поэтому код с ней показан как текст. Его можно запустить на своём компьютере с SQLite: `go get modernc.org/sqlite`. В задачах вы построите ту же логику без базы.\n\n## Пакет database/sql\nСтандартный пакет `database/sql` даёт один набор функций для любых баз. Общение с конкретной базой берёт на себя **драйвер**. Его импортируют с подчёркиванием: сам пакет в коде не используется, но при импорте он регистрирует себя.\n```text\nimport (\n\t\"database/sql\"\n\n\t_ \"modernc.org/sqlite\"\n)\n\nfunc open(ctx context.Context) (*sql.DB, error) {\n\tdb, err := sql.Open(\"sqlite\", \"shop.db\")\n\tif err != nil {\n\t\treturn nil, err\n\t}\n\tif err := db.PingContext(ctx); err != nil {\n\t\treturn nil, fmt.Errorf(\"база недоступна: %w\", err)\n\t}\n\treturn db, nil\n}\n```\n`sql.Open` только готовит настройки и обычно не подключается. Настоящую проверку делает `Ping`.\n\n## Пул соединений\n`*sql.DB` — это не одно соединение, а **пул**: набор открытых соединений, которые выдаются на время запроса и возвращаются обратно. Поэтому `db` создают один раз при запуске, передают всем и не закрывают после каждого запроса. Он безопасен для многих горутин.\n```text\ndb.SetMaxOpenConns(20)                  // не больше 20 соединений\ndb.SetMaxIdleConns(20)                  // столько держать открытыми в покое\ndb.SetConnMaxLifetime(30 * time.Minute) // менять старые соединения\n```\nПо умолчанию число открытых соединений **не ограничено**, и всплеск запросов может исчерпать лимит самой базы. А в покое по умолчанию остаются только два. Если все соединения заняты, горутина ждёт, поэтому вызовам нужен контекст с таймаутом. Следить за ожиданием помогает `db.Stats()`.\n\n## Query, QueryRow и Exec\nТри метода закрывают почти все нужды. У каждого есть вариант с контекстом, в сервисах используют именно его.\n\n**Exec** — команда без строк в ответ: `INSERT`, `UPDATE`, `DELETE`. Результат знает, сколько строк изменилось (`RowsAffected`) и какой номер получила новая (`LastInsertId`, в PostgreSQL его нет, там пишут `RETURNING id`).\n```text\nres, err := db.ExecContext(ctx,\n\t\"INSERT INTO books (title, price) VALUES (?, ?)\", title, price)\nif err != nil {\n\treturn 0, fmt.Errorf(\"создание книги: %w\", err)\n}\nreturn res.LastInsertId()\n```\n**QueryRow** — ровно одна строка. Ошибка приходит из `Scan`, а отсутствие строки — это `sql.ErrNoRows`:\n```text\nvar b Book\nerr := db.QueryRowContext(ctx,\n\t\"SELECT id, title, price FROM books WHERE id = ?\", id).\n\tScan(&b.ID, &b.Title, &b.Price)\nif errors.Is(err, sql.ErrNoRows) {\n\treturn b, ErrNotFound\n}\n```\n**Query** — много строк. Их читают по одной, похоже на `bufio.Scanner`:\n```text\nrows, err := db.QueryContext(ctx,\n\t\"SELECT id, title, price FROM books WHERE price < ? ORDER BY price\", limit)\nif err != nil {\n\treturn nil, err\n}\ndefer rows.Close()\nvar books []Book\nfor rows.Next() {\n\tvar b Book\n\tif err := rows.Scan(&b.ID, &b.Title, &b.Price); err != nil {\n\t\treturn nil, err\n\t}\n\tbooks = append(books, b)\n}\nreturn books, rows.Err()\n```\nЗдесь две обязательные строки. Без `rows.Close()` соединение не вернётся в пул, и программа со временем зависнет. Без `rows.Err()` вы примете оборванный список за полный. Порядок переменных в `Scan` совпадает с порядком столбцов, поэтому не пишите `SELECT *`.\n\nВ базе значение может отсутствовать, это `NULL`. Прочитать его в `string` нельзя, будет ошибка. Используют указатель или обёртку `sql.Null[string]`: в ней поле `V` — само значение, а `Valid` говорит, есть ли оно. Вот её устройство:\n```go\npackage main\n\nimport \"fmt\"\n\ntype Null[T any] struct {\n\tV     T\n\tValid bool\n}\n\nfunc main() {\n\tphone := Null[string]{}\n\tfmt.Println(phone.Valid) // false\n\tphone = Null[string]{V: \"123-45\", Valid: true}\n\tif phone.Valid {\n\t\tfmt.Println(\"телефон:\", phone.V) // телефон: 123-45\n\t}\n}\n```\n\n## Параметры и SQL-инъекции\nСамая опасная ошибка — склеивать запрос из строк. Посмотрите, что получится, если в «имя» ввести хитрый текст:\n```go\nname := \"x' OR '1'='1\"\nquery := \"SELECT id FROM users WHERE name = '\" + name + \"'\"\nfmt.Println(query)\n// SELECT id FROM users WHERE name = 'x' OR '1'='1'\n```\nКавычка закончила строку, и остаток ввода стал частью команды. Условие теперь верно всегда, запрос вернёт всех пользователей. Это **SQL-инъекция**: через неё крадут и удаляют целые базы.\n\nЗащита простая: данные передают **отдельно**, а в запросе ставят метки. База получает текст команды и значения порознь, и ввод никогда не станет командой.\n```text\ndb.QueryRowContext(ctx, \"SELECT id FROM users WHERE name = ?\", name)\n```\nВ SQLite и MySQL метка — `?`, в PostgreSQL — `$1`, `$2` и так далее. Меткой можно заменить только **значение**. Имя столбца или направление сортировки так не передать, их выбирают из заранее разрешённого списка:\n```go\nallowed := map[string]string{\"price\": \"price\", \"title\": \"title\"}\nfor _, ask := range []string{\"price\", \"price; DROP TABLE books\"} {\n\tcolumn, ok := allowed[ask]\n\tfmt.Println(column, ok)\n\t// price true\n\t//  false\n}\n```\n\n> Функция fmt.Sprintf рядом с текстом SQL — повод остановиться. Никогда не подставляйте так значения, даже если уверены, что они безопасны.\n\n## Транзакции\nПеревод денег — это два изменения: снять и добавить. Если программа упадёт между ними, деньги исчезнут. **Транзакция** объединяет команды: либо выполнятся все, либо ни одной. `Commit` сохраняет изменения, `Rollback` отменяет.\n```text\nfunc transfer(ctx context.Context, db *sql.DB, from, to int64, sum int) error {\n\ttx, err := db.BeginTx(ctx, nil)\n\tif err != nil {\n\t\treturn err\n\t}\n\tdefer tx.Rollback() // после Commit ничего не сделает\n\n\tres, err := tx.ExecContext(ctx,\n\t\t\"UPDATE accounts SET balance = balance - ? WHERE id = ? AND balance >= ?\",\n\t\tsum, from, sum)\n\tif err != nil {\n\t\treturn err\n\t}\n\tn, err := res.RowsAffected()\n\tif err != nil {\n\t\treturn err\n\t}\n\tif n == 0 {\n\t\treturn ErrNoMoney\n\t}\n\t_, err = tx.ExecContext(ctx,\n\t\t\"UPDATE accounts SET balance = balance + ? WHERE id = ?\", sum, to)\n\tif err != nil {\n\t\treturn err\n\t}\n\treturn tx.Commit()\n}\n```\nРазберём приёмы:\n- `defer tx.Rollback()` отменит всё при любом раннем `return`;\n- внутри транзакции все команды идут через `tx`. Вызов `db` выполнится в другом соединении, вне транзакции;\n- условие `balance >= ?` проверяет и списывает одной командой, между ними никто не вклинится;\n- ошибку `Commit` нужно вернуть: если он не удался, изменений нет.\n\nДержите транзакции короткими: не ходите внутри них в сеть, ведь занятые строки ждут другие клиенты.\n\n## pgx, sqlc и GORM\nПоверх стандартного пакета есть популярные инструменты:\n- **pgx** — лучший драйвер для PostgreSQL. Работает и через `database/sql`, и напрямую, со своим пулом `pgxpool`. Прямой способ быстрее и знает особые типы PostgreSQL;\n- **sqlc** — вы пишете SQL в файле с пометкой вроде `-- name: GetBook :one`, а программа создаёт готовые функции Go. Ошибки в запросах видны ещё до запуска;\n- **GORM** — это **ORM**: запросы собираются из методов, например `db.Where(\"price < ?\", 400).Find(&books)`. Писать быстро, но труднее понять, какой SQL выполнится.\n\nЧастая беда ORM — **проблема N+1**: один запрос за списком авторов и ещё по одному за книгами каждого. Для ста авторов это 101 запрос вместо двух.\n\n> Совет: начните с database/sql или pgx, чтобы понимать происходящее. Когда запросов станет много, добавьте sqlc.\n\n## Миграции\nТаблицы меняются вместе с программой: появился столбец, переименовали поле. **Миграция** — файл с командами, который переводит базу к следующей версии. Файлы нумеруют и хранят рядом с кодом:\n```text\nmigrations/\n\t000001_create_books.up.sql      CREATE TABLE books (...);\n\t000001_create_books.down.sql    DROP TABLE books;\n\t000002_add_year.up.sql          ALTER TABLE books ADD COLUMN year INTEGER;\n\t000002_add_year.down.sql        ALTER TABLE books DROP COLUMN year;\n```\nИнструмент, например golang-migrate или goose, хранит в самой базе номер последней версии и выполняет только новые файлы по порядку. Главное правило: выполненную миграцию **не редактируют**, а пишут следующую. Опасные изменения делят на шаги: сначала добавить новый столбец, затем научить код, и только потом удалить старый.\n\n## Репозиторий\nЕсли SQL разбросан по обработчикам, его трудно менять и проверять. Поэтому доступ к данным собирают в **репозиторий** — структуру, которая говорит на языке программы: «найди книгу», а не «выполни SELECT». Остальной код знает только интерфейс:\n```go\npackage main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nvar ErrNotFound = errors.New(\"не найдено\")\n\ntype Book struct {\n\tID    int\n\tTitle string\n}\n\ntype BookRepo interface {\n\tGet(id int) (Book, error)\n}\n\n// для тестов: данные в памяти\ntype memoryRepo map[int]Book\n\nfunc (m memoryRepo) Get(id int) (Book, error) {\n\tb, ok := m[id]\n\tif !ok {\n\t\treturn Book{}, fmt.Errorf(\"книга %d: %w\", id, ErrNotFound)\n\t}\n\treturn b, nil\n}\n\nfunc describe(r BookRepo, id int) string {\n\tb, err := r.Get(id)\n\tif errors.Is(err, ErrNotFound) {\n\t\treturn \"такой книги нет\"\n\t}\n\tif err != nil {\n\t\treturn \"ошибка базы\"\n\t}\n\treturn b.Title\n}\n\nfunc main() {\n\trepo := memoryRepo{1: {1, \"Go\"}}\n\tfmt.Println(describe(repo, 1)) // Go\n\tfmt.Println(describe(repo, 2)) // такой книги нет\n}\n```\nВ рабочей программе вместо `memoryRepo` стоит структура с полем `db *sql.DB`. Репозиторий превращает `sql.ErrNoRows` в собственную `ErrNotFound`, и больше никто в программе не знает, какая там база. Сами запросы проверяют на настоящей базе, например запущенной в Docker.\n\n## Итоги\n- `*sql.DB` — пул соединений, один на программу, с настроенными пределами.\n- `Exec` меняет данные, `QueryRow` читает одну строку, `Query` — много.\n- После `Query` нужны `defer rows.Close()` и проверка `rows.Err()`.\n- Значения передают метками, имена столбцов выбирают из списка разрешённых.\n- Транзакция выполняет все команды или ни одной, `defer tx.Rollback()` страхует.\n- Схему меняют миграциями, доступ к данным прячут в репозиторий.",
  "tasks": [
   {
    "q": "Напишите репозиторий пользователей в памяти с методами Create и Get. Create возвращает ошибку ErrDuplicate, если почта уже занята. Get возвращает ErrNotFound, если номера нет. Номера начинаются с 1.\n\nВходные данные:\nДо конца ввода команды: «create почта» или «get номер».\n\nВыходные данные:\nДля create — «создан N» или «почта занята». Для get — почта или «не найден».",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nvar (\n\tErrDuplicate = errors.New(\"почта занята\")\n\tErrNotFound  = errors.New(\"не найден\")\n)\n\ntype User struct {\n\tID    int\n\tEmail string\n}\n\ntype UserRepo interface {\n\tCreate(email string) (int, error)\n\tGet(id int) (User, error)\n}\n\ntype memoryRepo struct {\n\tusers []User\n}\n\n// напишите методы Create и Get у *memoryRepo\n\nfunc main() {\n}",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nvar (\n\tErrDuplicate = errors.New(\"почта занята\")\n\tErrNotFound  = errors.New(\"не найден\")\n)\n\ntype User struct {\n\tID    int\n\tEmail string\n}\n\ntype UserRepo interface {\n\tCreate(email string) (int, error)\n\tGet(id int) (User, error)\n}\n\ntype memoryRepo struct {\n\tusers []User\n}\n\nfunc (r *memoryRepo) Create(email string) (int, error) {\n\tfor _, u := range r.users {\n\t\tif u.Email == email {\n\t\t\treturn 0, ErrDuplicate\n\t\t}\n\t}\n\tid := len(r.users) + 1\n\tr.users = append(r.users, User{id, email})\n\treturn id, nil\n}\n\nfunc (r *memoryRepo) Get(id int) (User, error) {\n\tif id < 1 || id > len(r.users) {\n\t\treturn User{}, ErrNotFound\n\t}\n\treturn r.users[id-1], nil\n}\n\nfunc main() {\n\tvar repo UserRepo = &memoryRepo{}\n\tfor {\n\t\tvar cmd string\n\t\tif _, err := fmt.Scan(&cmd); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tif cmd == \"create\" {\n\t\t\tvar email string\n\t\t\tfmt.Scan(&email)\n\t\t\tid, err := repo.Create(email)\n\t\t\tif err != nil {\n\t\t\t\tfmt.Println(err)\n\t\t\t\tcontinue\n\t\t\t}\n\t\t\tfmt.Println(\"создан\", id)\n\t\t\tcontinue\n\t\t}\n\t\tvar id int\n\t\tfmt.Scan(&id)\n\t\tu, err := repo.Get(id)\n\t\tif err != nil {\n\t\t\tfmt.Println(err)\n\t\t\tcontinue\n\t\t}\n\t\tfmt.Println(u.Email)\n\t}\n}",
    "method": "main работает с переменной типа UserRepo, то есть с интерфейсом. Поэтому хранилище в памяти можно заменить на базу, не меняя main. В настоящей базе уникальность почты проверяет ограничение UNIQUE, а репозиторий переводит её ошибку в ErrDuplicate.",
    "tests": [
     {
      "input": "create a@x\ncreate b@x\nget 2\ncreate a@x\nget 3",
      "expected": "создан 1\nсоздан 2\nb@x\nпочта занята\nне найден"
     },
     {
      "input": "get 1",
      "expected": "не найден"
     },
     {
      "input": "create q@q\nget 1\nget 0",
      "expected": "создан 1\nq@q\nне найден"
     }
    ]
   },
   {
    "q": "Запросы написаны для SQLite с метками ?, а PostgreSQL ждёт метки $1, $2 и так далее. Переведите запрос. Знаки вопроса внутри текста в одинарных кавычках — это данные, их менять нельзя.\n\nВходные данные:\nДо конца ввода строки с запросами SQL.\n\nВыходные данные:\nДля каждого запроса две строки: переведённый запрос и «параметров: k».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\nfunc main() {\n\tin := bufio.NewScanner(os.Stdin)\n\tfor in.Scan() {\n\t\tvar b strings.Builder\n\t\tcount := 0\n\t\tquoted := false\n\t\tfor _, c := range in.Text() {\n\t\t\tif c == '\\'' {\n\t\t\t\tquoted = !quoted\n\t\t\t}\n\t\t\tif c == '?' && !quoted {\n\t\t\t\tcount++\n\t\t\t\tfmt.Fprintf(&b, \"$%d\", count)\n\t\t\t\tcontinue\n\t\t\t}\n\t\t\tb.WriteRune(c)\n\t\t}\n\t\tfmt.Println(b.String())\n\t\tfmt.Println(\"параметров:\", count)\n\t}\n}",
    "method": "Идём по знакам и помним, внутри кавычек мы или нет: каждая кавычка переключает состояние. Метки нумеруются по порядку. Обычная замена всех знаков вопроса испортила бы текст в кавычках.",
    "tests": [
     {
      "input": "SELECT id FROM books WHERE price < ? AND title = ?",
      "expected": "SELECT id FROM books WHERE price < $1 AND title = $2\nпараметров: 2"
     },
     {
      "input": "SELECT 'почему?' WHERE id = ?\nDELETE FROM books",
      "expected": "SELECT 'почему?' WHERE id = $1\nпараметров: 1\nDELETE FROM books\nпараметров: 0"
     },
     {
      "input": "INSERT INTO t (a, b, c) VALUES (?, 'x?y', ?)",
      "expected": "INSERT INTO t (a, b, c) VALUES ($1, 'x?y', $2)\nпараметров: 2"
     }
    ]
   },
   {
    "q": "Клиент просит отсортировать список: price означает по возрастанию цены, -price — по убыванию. Можно несколько полей через запятую. Постройте часть запроса ORDER BY, разрешая только столбцы title, price и year. Всё остальное — попытка взлома или ошибка.\n\nВходные данные:\nДо конца ввода строки с просьбой о сортировке. Строка может содержать любые знаки, пустых строк нет.\n\nВыходные данные:\nДля каждой строки готовый текст вида «ORDER BY price DESC, title» или слово запрещено.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\nfunc orderBy(ask string) (string, bool) {\n\tallowed := map[string]bool{\"title\": true, \"price\": true, \"year\": true}\n\t_ = allowed // проверьте каждое поле\n\treturn \"\", false\n}\n\nfunc main() {\n\tin := bufio.NewScanner(os.Stdin)\n\tfor in.Scan() {\n\t\tsql, ok := orderBy(strings.TrimSpace(in.Text()))\n\t\tif !ok {\n\t\t\tsql = \"запрещено\"\n\t\t}\n\t\tfmt.Println(sql)\n\t}\n}",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\nfunc orderBy(ask string) (string, bool) {\n\tallowed := map[string]bool{\"title\": true, \"price\": true, \"year\": true}\n\tvar parts []string\n\tfor _, field := range strings.Split(ask, \",\") {\n\t\tname, desc := strings.CutPrefix(field, \"-\")\n\t\tif !allowed[name] {\n\t\t\treturn \"\", false\n\t\t}\n\t\tif desc {\n\t\t\tname += \" DESC\"\n\t\t}\n\t\tparts = append(parts, name)\n\t}\n\treturn \"ORDER BY \" + strings.Join(parts, \", \"), true\n}\n\nfunc main() {\n\tin := bufio.NewScanner(os.Stdin)\n\tfor in.Scan() {\n\t\tsql, ok := orderBy(strings.TrimSpace(in.Text()))\n\t\tif !ok {\n\t\t\tsql = \"запрещено\"\n\t\t}\n\t\tfmt.Println(sql)\n\t}\n}",
    "method": "Имя столбца нельзя передать меткой ?, поэтому его сравнивают со списком разрешённых. Ищем именно разрешённое, а не запрещённое: все опасные строки перечислить невозможно. Функция strings.CutPrefix убирает минус и сообщает, был ли он.",
    "tests": [
     {
      "input": "price\n-year,title\nprice; DROP TABLE books",
      "expected": "ORDER BY price\nORDER BY year DESC, title\nзапрещено"
     },
     {
      "input": "password",
      "expected": "запрещено"
     },
     {
      "input": "title,-price,year\n--price",
      "expected": "ORDER BY title, price DESC, year\nзапрещено"
     }
    ]
   },
   {
    "q": "Напишите функцию collect, которая читает все строки из набора rows, как это делают с database/sql. Набор может оборваться на середине: тогда Next вернёт false, а Err — ошибку. Закройте набор при любом исходе и не возвращайте неполный список.\n\nВходные данные:\nОдна строка: целые числа через пробел (от 0 до 50 штук), в конце может стоять слово break — обрыв связи.\n\nВыходные данные:\nДве строки. Первая: «получено: n, сумма: s» или «ошибка: связь оборвалась». Вторая: «закрыто: true» или «закрыто: false».",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\ntype Rows struct {\n\tcurrent int\n\terr     error\n\tclosed  bool\n}\n\nfunc (r *Rows) Next() bool {\n\tvar word string\n\tif _, err := fmt.Scan(&word); err != nil {\n\t\treturn false\n\t}\n\tif word == \"break\" {\n\t\tr.err = errors.New(\"связь оборвалась\")\n\t\treturn false\n\t}\n\tfmt.Sscan(word, &r.current)\n\treturn true\n}\n\nfunc (r *Rows) Scan(v *int) error {\n\t*v = r.current\n\treturn nil\n}\n\nfunc (r *Rows) Err() error { return r.err }\nfunc (r *Rows) Close()     { r.closed = true }\n\nfunc collect(rows *Rows) ([]int, error) {\n\treturn nil, nil // прочитайте все строки\n}\n\nfunc main() {\n\trows := &Rows{}\n\tvalues, err := collect(rows)\n\t_, _ = values, err // напечатайте результат\n\tfmt.Println(\"закрыто:\", rows.closed)\n}",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\ntype Rows struct {\n\tcurrent int\n\terr     error\n\tclosed  bool\n}\n\nfunc (r *Rows) Next() bool {\n\tvar word string\n\tif _, err := fmt.Scan(&word); err != nil {\n\t\treturn false\n\t}\n\tif word == \"break\" {\n\t\tr.err = errors.New(\"связь оборвалась\")\n\t\treturn false\n\t}\n\tfmt.Sscan(word, &r.current)\n\treturn true\n}\n\nfunc (r *Rows) Scan(v *int) error {\n\t*v = r.current\n\treturn nil\n}\n\nfunc (r *Rows) Err() error { return r.err }\nfunc (r *Rows) Close()     { r.closed = true }\n\nfunc collect(rows *Rows) ([]int, error) {\n\tdefer rows.Close()\n\tvar values []int\n\tfor rows.Next() {\n\t\tvar v int\n\t\tif err := rows.Scan(&v); err != nil {\n\t\t\treturn nil, err\n\t\t}\n\t\tvalues = append(values, v)\n\t}\n\tif err := rows.Err(); err != nil {\n\t\treturn nil, err\n\t}\n\treturn values, nil\n}\n\nfunc main() {\n\trows := &Rows{}\n\tvalues, err := collect(rows)\n\tif err != nil {\n\t\tfmt.Println(\"ошибка:\", err)\n\t} else {\n\t\tsum := 0\n\t\tfor _, v := range values {\n\t\t\tsum += v\n\t\t}\n\t\tfmt.Printf(\"получено: %d, сумма: %d\\n\", len(values), sum)\n\t}\n\tfmt.Println(\"закрыто:\", rows.closed)\n}",
    "method": "Next возвращает false и в конце данных, и при сбое. Отличить одно от другого можно только через Err, поэтому проверка после цикла обязательна. defer rows.Close() вернёт соединение в пул при любом исходе.",
    "tests": [
     {
      "input": "10 20 30",
      "expected": "получено: 3, сумма: 60\nзакрыто: true"
     },
     {
      "input": "5 7 break",
      "expected": "ошибка: связь оборвалась\nзакрыто: true"
     },
     {
      "input": "",
      "expected": "получено: 0, сумма: 0\nзакрыто: true"
     }
    ]
   },
   {
    "q": "Обработайте оценки товаров, среди которых есть пропуски NULL. Опишите обобщённый тип Null[T] с полями V и Valid и храните оценки в нём. Пропуск — это не ноль: в среднее он не входит.\n\nВходные данные:\nДо конца ввода строки: название товара (одно слово) и оценка — целое число от 1 до 5 или слово NULL. Товары могут повторяться.\n\nВыходные данные:\nДля каждого товара по алфавиту строка «название: среднее, без оценки k», где среднее с одним знаком после точки. Если оценок нет совсем, вместо среднего напишите нет.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"maps\"\n\t\"slices\"\n\t\"strconv\"\n)\n\ntype Null[T any] struct {\n\tV     T\n\tValid bool\n}\n\nfunc parse(text string) Null[int] {\n\tn, err := strconv.Atoi(text)\n\treturn Null[int]{V: n, Valid: err == nil}\n}\n\nfunc main() {\n\tmarks := map[string][]Null[int]{}\n\tfor {\n\t\tvar name, text string\n\t\tif _, err := fmt.Scan(&name, &text); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tmarks[name] = append(marks[name], parse(text))\n\t}\n\tfor _, name := range slices.Sorted(maps.Keys(marks)) {\n\t\tsum, count := 0, 0\n\t\tfor _, m := range marks[name] {\n\t\t\tif m.Valid {\n\t\t\t\tsum += m.V\n\t\t\t\tcount++\n\t\t\t}\n\t\t}\n\t\taverage := \"нет\"\n\t\tif count > 0 {\n\t\t\taverage = fmt.Sprintf(\"%.1f\", float64(sum)/float64(count))\n\t\t}\n\t\tfmt.Printf(\"%s: %s, без оценки %d\\n\", name, average, len(marks[name])-count)\n\t}\n}",
    "method": "Поле Valid отличает «оценки нет» от «оценка ноль». Перед делением проверяем, что оценки есть, иначе получится деление на ноль. Так же работает sql.Null из стандартного пакета, а функция AVG в SQL тоже пропускает NULL.",
    "tests": [
     {
      "input": "чай 5\nчай NULL\nчай 4\nкофе NULL",
      "expected": "кофе: нет, без оценки 1\nчай: 4.5, без оценки 1"
     },
     {
      "input": "a 3",
      "expected": "a: 3.0, без оценки 0"
     },
     {
      "input": "b 1\nb 2\nb 2\na NULL\na NULL",
      "expected": "a: нет, без оценки 2\nb: 1.7, без оценки 0"
     }
    ]
   },
   {
    "q": "Напишите функцию withTx, которая выполняет действия в транзакции: получает копию данных, и если функция вернула nil, копия становится новыми данными (Commit), а при ошибке изменения отбрасываются (Rollback). Каждая транзакция — несколько изменений балансов. Если баланс после какого-то изменения стал меньше нуля или счёта нет, вся транзакция отменяется.\n\nВходные данные:\nВ первой строке целое число n — счетов (от 1 до 20). Дальше n строк: имя и баланс. Затем до конца ввода транзакции, по одной в строке: пары «имя изменение», например «anna -50 oleg 50».\n\nВыходные данные:\nДля каждой транзакции «сохранено» или «отменено: причина», где причина — «нет счёта имя» или «мало денег имя». Затем балансы в исходном порядке счетов: «имя баланс».",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"maps\"\n\t\"os\"\n\t\"strconv\"\n\t\"strings\"\n)\n\ntype Accounts map[string]int\n\n// withTx меняет db, только если f вернула nil\nfunc withTx(db *Accounts, f func(tx Accounts) error) error {\n\treturn nil // скопируйте данные через maps.Clone\n}\n\nfunc main() {\n\tin := bufio.NewScanner(os.Stdin)\n\tin.Scan()\n\tn, _ := strconv.Atoi(strings.TrimSpace(in.Text()))\n\tdb := Accounts{}\n\t_, _ = n, maps.Clone(db)\n\tfmt.Println()\n}",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"maps\"\n\t\"os\"\n\t\"strconv\"\n\t\"strings\"\n)\n\ntype Accounts map[string]int\n\nfunc withTx(db *Accounts, f func(tx Accounts) error) error {\n\ttx := maps.Clone(*db)\n\tif err := f(tx); err != nil {\n\t\treturn err\n\t}\n\t*db = tx\n\treturn nil\n}\n\nfunc main() {\n\tin := bufio.NewScanner(os.Stdin)\n\tin.Scan()\n\tn, _ := strconv.Atoi(strings.TrimSpace(in.Text()))\n\tdb := Accounts{}\n\tvar names []string\n\tfor range n {\n\t\tin.Scan()\n\t\tf := strings.Fields(in.Text())\n\t\tbalance, _ := strconv.Atoi(f[1])\n\t\tdb[f[0]] = balance\n\t\tnames = append(names, f[0])\n\t}\n\tfor in.Scan() {\n\t\tf := strings.Fields(in.Text())\n\t\terr := withTx(&db, func(tx Accounts) error {\n\t\t\tfor i := 0; i+1 < len(f); i += 2 {\n\t\t\t\tname := f[i]\n\t\t\t\tchange, _ := strconv.Atoi(f[i+1])\n\t\t\t\tif _, ok := tx[name]; !ok {\n\t\t\t\t\treturn fmt.Errorf(\"нет счёта %s\", name)\n\t\t\t\t}\n\t\t\t\ttx[name] += change\n\t\t\t\tif tx[name] < 0 {\n\t\t\t\t\treturn fmt.Errorf(\"мало денег %s\", name)\n\t\t\t\t}\n\t\t\t}\n\t\t\treturn nil\n\t\t})\n\t\tif err != nil {\n\t\t\tfmt.Println(\"отменено:\", err)\n\t\t} else {\n\t\t\tfmt.Println(\"сохранено\")\n\t\t}\n\t}\n\tfor _, name := range names {\n\t\tfmt.Println(name, db[name])\n\t}\n}",
    "method": "maps.Clone делает отдельную копию словаря, и ошибка на середине не портит исходные данные. Указатель на db нужен, чтобы заменить сам словарь. Обёртку withTx пишут и для настоящей базы: она одна отвечает за Begin, Commit и Rollback, и забыть их уже нельзя.",
    "tests": [
     {
      "input": "2\nanna 100\noleg 10\nanna -50 oleg 50\nanna -60 oleg 60\noleg 5 ivan 5",
      "expected": "сохранено\nотменено: мало денег anna\nотменено: нет счёта ivan\nanna 50\noleg 60"
     },
     {
      "input": "1\na 5\na -5",
      "expected": "сохранено\na 0"
     },
     {
      "input": "2\na 1\nb 1\nb 10 a -2",
      "expected": "отменено: мало денег a\na 1\nb 1"
     }
    ]
   },
   {
    "q": "Смоделируйте пул соединений. Запрос приходит в заданный момент и занимает соединение на свою длительность. Если свободных нет, он ждёт того, которое освободится раньше всех. Запросы обслуживаются по порядку прихода. Посчитайте то, что показывает db.Stats.\n\nВходные данные:\nВ первой строке два целых числа: размер пула (от 1 до 20) и n — запросов (от 1 до 100). Дальше n строк: момент прихода (по неубыванию) и длительность в миллисекундах.\n\nВыходные данные:\nДля каждого запроса — сколько миллисекунд он ждал. Затем строка «ждали: k, всего: s» — сколько запросов ждали больше нуля и сумма ожиданий.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tvar size, n int\n\tfmt.Scan(&size, &n)\n\tfree := make([]int, size)\n\twaited, total := 0, 0\n\tfor range n {\n\t\tvar at, duration int\n\t\tfmt.Scan(&at, &duration)\n\t\tbest := 0\n\t\tfor i := range free {\n\t\t\tif free[i] < free[best] {\n\t\t\t\tbest = i\n\t\t\t}\n\t\t}\n\t\tstart := max(at, free[best])\n\t\twait := start - at\n\t\tfree[best] = start + duration\n\t\tif wait > 0 {\n\t\t\twaited++\n\t\t\ttotal += wait\n\t\t}\n\t\tfmt.Println(wait)\n\t}\n\tfmt.Printf(\"ждали: %d, всего: %d\\n\", waited, total)\n}",
    "method": "Для каждого соединения храним момент освобождения. Запрос начинается в больший из двух моментов: когда он пришёл и когда освободилось соединение. Если в настоящем сервисе ожидание растёт, виноват либо маленький пул, либо медленные запросы, либо забытый rows.Close.",
    "tests": [
     {
      "input": "1 3\n0 10\n5 10\n100 1",
      "expected": "0\n5\n0\nждали: 1, всего: 5"
     },
     {
      "input": "2 4\n0 100\n0 50\n10 10\n10 10",
      "expected": "0\n0\n40\n50\nждали: 2, всего: 90"
     },
     {
      "input": "5 2\n1 1\n1 1",
      "expected": "0\n0\nждали: 0, всего: 0"
     }
    ]
   },
   {
    "q": "Напишите часть инструмента миграций. Известны файлы миграций и номер версии базы. Нужно найти файлы, которые следует выполнить, чтобы прийти к последней версии или откатиться к указанной.\n\nВходные данные:\nВ первой строке три значения: текущая версия (от 0), слово up или down и нужная версия (для up это число 0 — оно не используется). Дальше до конца ввода имена файлов в любом порядке вида 000002_add_year.up.sql или 000002_add_year.down.sql. Номера идут от 1 без пропусков, у каждой версии есть оба файла.\n\nВыходные данные:\nИмена файлов в порядке выполнения: для up — все up-файлы с номером больше текущего по возрастанию, для down — down-файлы от текущего до нужной версии (не включая её) по убыванию. В конце строка «версия: v». Если выполнять нечего, только эта строка.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"slices\"\n\t\"strconv\"\n\t\"strings\"\n)\n\nfunc main() {\n\tvar current, target int\n\tvar direction string\n\tfmt.Scan(&current, &direction, &target)\n\tfiles := map[int]string{}\n\tvar versions []int\n\tfor {\n\t\tvar name string\n\t\tif _, err := fmt.Scan(&name); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tif !strings.HasSuffix(name, \".\"+direction+\".sql\") {\n\t\t\tcontinue\n\t\t}\n\t\tnumber, _, _ := strings.Cut(name, \"_\")\n\t\tv, err := strconv.Atoi(number)\n\t\tif err != nil {\n\t\t\tcontinue\n\t\t}\n\t\tfiles[v] = name\n\t\tversions = append(versions, v)\n\t}\n\tslices.Sort(versions)\n\tif direction == \"down\" {\n\t\tslices.Reverse(versions)\n\t}\n\tfor _, v := range versions {\n\t\tif direction == \"up\" && v > current {\n\t\t\tfmt.Println(files[v])\n\t\t\tcurrent = v\n\t\t}\n\t\tif direction == \"down\" && v <= current && v > target {\n\t\t\tfmt.Println(files[v])\n\t\t\tcurrent = v - 1\n\t\t}\n\t}\n\tfmt.Println(\"версия:\", current)\n}",
    "method": "Номер в начале имени задаёт порядок, поэтому файлы сортируем по числу, а не по дате. Откат идёт от новых к старым: последняя миграция отменяется первой. После отката версии v база находится в версии v - 1.",
    "tests": [
     {
      "input": "1 up 0\n000002_add_year.up.sql\n000001_create.down.sql\n000003_index.up.sql\n000001_create.up.sql\n000002_add_year.down.sql\n000003_index.down.sql",
      "expected": "000002_add_year.up.sql\n000003_index.up.sql\nверсия: 3"
     },
     {
      "input": "3 down 1\n000001_a.up.sql\n000001_a.down.sql\n000002_b.up.sql\n000002_b.down.sql\n000003_c.up.sql\n000003_c.down.sql",
      "expected": "000003_c.down.sql\n000002_b.down.sql\nверсия: 1"
     },
     {
      "input": "1 up 0\n000001_a.up.sql\n000001_a.down.sql",
      "expected": "версия: 1"
     }
    ]
   },
   {
    "q": "Избавьтесь от проблемы N+1. Вместо отдельного запроса книг для каждого автора постройте один запрос с условием IN и раздайте найденные книги авторам.\n\nВходные данные:\nВ первой строке целое число a — авторов (от 1 до 20). Дальше a строк: номер и имя. Затем целое число b — найденных книг (от 0 до 100) и b строк: номер автора и название (одно слово).\n\nВыходные данные:\nПервая строка — текст запроса «SELECT author_id, title FROM books WHERE author_id IN (?, ?)» с нужным числом меток. Дальше для каждого автора в исходном порядке «имя: книги через запятую и пробел» или «имя: нет книг». Последняя строка «запросов: 2 вместо k», где k — сколько было бы при N+1.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\nfunc main() {\n\tvar a, b int\n\tfmt.Scan(&a)\n\tids := make([]int, a)\n\tnames := make([]string, a)\n\tfor i := range a {\n\t\tfmt.Scan(&ids[i], &names[i])\n\t}\n\tfmt.Scan(&b)\n\tbooks := map[int][]string{}\n\tfor range b {\n\t\tvar id int\n\t\tvar title string\n\t\tfmt.Scan(&id, &title)\n\t\tbooks[id] = append(books[id], title)\n\t}\n\tmarks := strings.TrimSuffix(strings.Repeat(\"?, \", a), \", \")\n\tfmt.Printf(\"SELECT author_id, title FROM books WHERE author_id IN (%s)\\n\", marks)\n\tfor i, id := range ids {\n\t\tlist := \"нет книг\"\n\t\tif len(books[id]) > 0 {\n\t\t\tlist = strings.Join(books[id], \", \")\n\t\t}\n\t\tfmt.Printf(\"%s: %s\\n\", names[i], list)\n\t}\n\tfmt.Printf(\"запросов: 2 вместо %d\\n\", a+1)\n}",
    "method": "Меток столько же, сколько номеров, а сами номера передаются отдельно. Printf здесь вставляет в SQL только знаки вопроса, а не данные, поэтому это безопасно. Книги раскладываем в словарь по номеру автора: один проход вместо поиска для каждого.",
    "tests": [
     {
      "input": "2\n1 Анна\n2 Олег\n3\n2 Go\n1 SQL\n2 Docker",
      "expected": "SELECT author_id, title FROM books WHERE author_id IN (?, ?)\nАнна: SQL\nОлег: Go, Docker\nзапросов: 2 вместо 3"
     },
     {
      "input": "1\n7 Ли\n0",
      "expected": "SELECT author_id, title FROM books WHERE author_id IN (?)\nЛи: нет книг\nзапросов: 2 вместо 2"
     },
     {
      "input": "4\n4 a\n3 b\n2 c\n1 d\n1\n3 x",
      "expected": "SELECT author_id, title FROM books WHERE author_id IN (?, ?, ?, ?)\na: нет книг\nb: x\nc: нет книг\nd: нет книг\nзапросов: 2 вместо 5"
     }
    ]
   },
   {
    "q": "Напишите маленькую базу «ключ — значение» с вложенными транзакциями. BEGIN начинает транзакцию, COMMIT сохраняет изменения в окружающую транзакцию или в базу, ROLLBACK отменяет изменения последней открытой транзакции. Чтение видит ещё не сохранённые изменения.\n\nВходные данные:\nДо конца ввода команды, по одной в строке: SET ключ значение, GET ключ, DEL ключ, BEGIN, COMMIT, ROLLBACK. Ключи и значения — слова без пробелов.\n\nВыходные данные:\nДля GET — значение или NULL. Для COMMIT и ROLLBACK без открытой транзакции — «нет транзакции». Остальные команды ничего не печатают. В конце строка «ключей: k» — сколько ключей сохранено в базе; незакрытые транзакции отменяются.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"maps\"\n)\n\ntype DB struct {\n\tlayers []map[string]string // последний слой — самая внутренняя транзакция\n}\n\nfunc (d *DB) top() map[string]string {\n\treturn d.layers[len(d.layers)-1]\n}\n\nfunc (d *DB) Begin() {\n\td.layers = append(d.layers, maps.Clone(d.top()))\n}\n\nfunc (d *DB) Commit() bool {\n\tif len(d.layers) == 1 {\n\t\treturn false\n\t}\n\tlast := d.top()\n\td.layers = d.layers[:len(d.layers)-1]\n\td.layers[len(d.layers)-1] = last\n\treturn true\n}\n\nfunc (d *DB) Rollback() bool {\n\tif len(d.layers) == 1 {\n\t\treturn false\n\t}\n\td.layers = d.layers[:len(d.layers)-1]\n\treturn true\n}\n\nfunc main() {\n\tdb := &DB{layers: []map[string]string{{}}}\n\tfor {\n\t\tvar cmd, key, value string\n\t\tif _, err := fmt.Scan(&cmd); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tok := true\n\t\tswitch cmd {\n\t\tcase \"SET\":\n\t\t\tfmt.Scan(&key, &value)\n\t\t\tdb.top()[key] = value\n\t\tcase \"GET\":\n\t\t\tfmt.Scan(&key)\n\t\t\tv, found := db.top()[key]\n\t\t\tif !found {\n\t\t\t\tv = \"NULL\"\n\t\t\t}\n\t\t\tfmt.Println(v)\n\t\tcase \"DEL\":\n\t\t\tfmt.Scan(&key)\n\t\t\tdelete(db.top(), key)\n\t\tcase \"BEGIN\":\n\t\t\tdb.Begin()\n\t\tcase \"COMMIT\":\n\t\t\tok = db.Commit()\n\t\tcase \"ROLLBACK\":\n\t\t\tok = db.Rollback()\n\t\t}\n\t\tif !ok {\n\t\t\tfmt.Println(\"нет транзакции\")\n\t\t}\n\t}\n\tfmt.Println(\"ключей:\", len(db.layers[0]))\n}",
    "method": "Транзакции образуют стек слоёв. BEGIN копирует верхний слой, ROLLBACK снимает его, а COMMIT снимает и кладёт на место предыдущего. Копировать весь словарь просто, но расточительно: настоящие базы хранят только изменения.",
    "tests": [
     {
      "input": "SET a 1\nBEGIN\nSET a 2\nGET a\nROLLBACK\nGET a\nCOMMIT",
      "expected": "2\n1\nнет транзакции\nключей: 1"
     },
     {
      "input": "BEGIN\nSET x 5\nBEGIN\nDEL x\nGET x\nCOMMIT\nGET x\nCOMMIT\nGET x",
      "expected": "NULL\nNULL\nNULL\nключей: 0"
     },
     {
      "input": "SET k v\nBEGIN\nSET m n\nBEGIN\nSET p q\nCOMMIT\nCOMMIT\nBEGIN\nSET z z",
      "expected": "ключей: 3"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что такое *sql.DB?",
    "o": [
     "Одно соединение с базой",
     "Пул соединений, безопасный для многих горутин",
     "Результат одного запроса",
     "Файл с таблицами"
    ],
    "a": 1,
    "e": "Его создают один раз при запуске и передают всем частям программы."
   },
   {
    "q": "Каким методом удобно получить одну книгу по номеру?",
    "o": [
     "ExecContext",
     "QueryRowContext",
     "QueryContext",
     "BeginTx"
    ],
    "a": 1,
    "e": "QueryRow рассчитан на одну строку, а ошибка приходит из Scan."
   },
   {
    "q": "Что будет, если не закрывать rows?",
    "o": [
     "Строки прочитаются дважды",
     "Соединения не вернутся в пул и закончатся",
     "База удалит таблицу",
     "Запрос станет быстрее"
    ],
    "a": 1,
    "e": "Когда соединения кончатся, новые запросы будут ждать, и программа зависнет."
   },
   {
    "q": "Зачем после цикла по rows проверяют rows.Err()?",
    "o": [
     "Чтобы отличить конец данных от обрыва",
     "Чтобы узнать число строк",
     "Чтобы закрыть соединение",
     "Чтобы начать чтение заново"
    ],
    "a": 0,
    "e": "Next возвращает false в обоих случаях, причину сообщает только Err."
   },
   {
    "q": "Какой код защищён от SQL-инъекции?",
    "o": [
     "\"... WHERE name = '\" + name + \"'\"",
     "fmt.Sprintf(\"... WHERE name = '%s'\", name)",
     "\"... WHERE name = \" + strconv.Quote(name)",
     "db.Query(\"... WHERE name = ?\", name)"
    ],
    "a": 3,
    "e": "Значение передаётся отдельно от текста команды и не может стать её частью."
   },
   {
    "q": "Как безопасно выбрать столбец сортировки по просьбе клиента?",
    "o": [
     "Сравнить со списком разрешённых имён",
     "Передать его меткой ?",
     "Взять имя в кавычки",
     "Удалить из имени пробелы"
    ],
    "a": 0,
    "e": "Меткой можно передать только значение, а имена столбцов проверяют по белому списку."
   },
   {
    "q": "Что гарантирует транзакция?",
    "o": [
     "Команды выполнятся быстрее",
     "Данные прочитает только один клиент",
     "Выполнятся все команды или ни одной",
     "Ошибок в SQL не будет"
    ],
    "a": 2,
    "e": "Если на середине случится сбой, база вернётся к состоянию до начала транзакции."
   },
   {
    "q": "Зачем пишут defer tx.Rollback(), если в конце есть Commit?",
    "o": [
     "Rollback сохраняет изменения",
     "Он отменит изменения при раннем return",
     "Без него Commit не работает",
     "Он закрывает весь пул"
    ],
    "a": 1,
    "e": "После успешного Commit вызов Rollback ничего не меняет."
   },
   {
    "q": "Миграция уже выполнена на рабочей базе, но в ней ошибка. Что делать?",
    "o": [
     "Отредактировать её файл",
     "Удалить файл миграции",
     "Написать следующую миграцию с исправлением",
     "Изменить таблицу вручную"
    ],
    "a": 2,
    "e": "Выполненные миграции повторно не запускаются, и правка файла до базы не дойдёт."
   },
   {
    "q": "Что такое проблема N+1?",
    "o": [
     "Отдельный запрос на каждый элемент списка",
     "Лишнее соединение в пуле",
     "Ошибка в номере миграции",
     "Ответ на одну строку длиннее нужного"
    ],
    "a": 0,
    "e": "Вместо одного запроса за связанными данными программа делает N маленьких."
   }
  ]
 },
 {
  "id": "go-5-5",
  "body": "## Зачем думать об устройстве\nМаленькая программа помещается в одной функции. Сервис живёт годами: меняется база, добавляются запросы, приходят новые люди. Если всё перемешано, любая правка ломает что-то неожиданное. **Архитектура** — это ответ на вопрос, где какой код лежит и кто о ком знает. Хорошая архитектура делает две вещи: изменения остаются в одном месте, а части можно проверить отдельно.\n\nВ Go не принято строить сложные схемы заранее. Начинают просто и делят код, когда он начинает мешать.\n\n## Слои\nСамое частое деление сервиса — три слоя:\n- **обработчик** (handler) понимает внешний мир: HTTP, JSON, коды ответов;\n- **сервис** (service) знает правила дела: скидки, проверки, порядок действий;\n- **хранилище** (repository) умеет сохранять и искать данные.\n\nВызовы идут сверху вниз: обработчик зовёт сервис, сервис — хранилище. Сервис не знает ни о HTTP, ни об SQL. Поэтому ту же логику можно вызвать из команды в терминале, а базу — заменить.\n```go\npackage main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nvar (\n\tErrNotFound = errors.New(\"товар не найден\")\n\tErrSoldOut  = errors.New(\"товар закончился\")\n)\n\n// хранилище\ntype memoryStock map[string]int\n\nfunc (m memoryStock) Count(name string) (int, error) {\n\tn, ok := m[name]\n\tif !ok {\n\t\treturn 0, ErrNotFound\n\t}\n\treturn n, nil\n}\n\nfunc (m memoryStock) Save(name string, count int) error {\n\tm[name] = count\n\treturn nil\n}\n\n// сервис: правила и интерфейс того, что ему нужно\ntype Stock interface {\n\tCount(name string) (int, error)\n\tSave(name string, count int) error\n}\n\ntype Shop struct {\n\tstock Stock\n}\n\nfunc NewShop(stock Stock) *Shop {\n\treturn &Shop{stock: stock}\n}\n\nfunc (s *Shop) Buy(name string) error {\n\tn, err := s.stock.Count(name)\n\tif err != nil {\n\t\treturn fmt.Errorf(\"покупка %q: %w\", name, err)\n\t}\n\tif n == 0 {\n\t\treturn ErrSoldOut\n\t}\n\treturn s.stock.Save(name, n-1)\n}\n\n// обработчик: переводит ошибки в коды\nfunc handleBuy(s *Shop, name string) int {\n\terr := s.Buy(name)\n\tswitch {\n\tcase err == nil:\n\t\treturn 200\n\tcase errors.Is(err, ErrNotFound):\n\t\treturn 404\n\tcase errors.Is(err, ErrSoldOut):\n\t\treturn 409\n\t}\n\treturn 500\n}\n\nfunc main() {\n\tshop := NewShop(memoryStock{\"чай\": 1})\n\tfmt.Println(handleBuy(shop, \"чай\"))  // 200\n\tfmt.Println(handleBuy(shop, \"чай\"))  // 409\n\tfmt.Println(handleBuy(shop, \"кофе\")) // 404\n}\n```\nПосмотрите, где объявлен интерфейс `Stock`: рядом с сервисом, который его **использует**, а не рядом с хранилищем. Сервис сам говорит, что ему нужно, и только это. Отсюда правило Go: принимайте интерфейсы, возвращайте структуры.\n\nВ проекте слои раскладывают по пакетам, обычно внутри `internal`. Пакеты называют по смыслу дела, а не «utils» или «models»:\n```text\ncmd/shop/main.go          сборка и запуск\ninternal/order/service.go правила заказов\ninternal/order/handler.go HTTP для заказов\ninternal/order/store.go   SQL для заказов\ninternal/config/config.go настройки\n```\n\n## Внедрение зависимостей\n**Зависимость** — то, без чего структура не работает: хранилище, почта, часы, журнал. **Внедрение зависимостей** значит, что структура получает их снаружи, а не создаёт сама. В примере это делает `NewShop(stock)`. Сравните с плохим вариантом:\n```text\nfunc NewShop() *Shop {\n\tdb, _ := sql.Open(\"pgx\", \"postgres://...\") // спрятанная зависимость\n\treturn &Shop{stock: newStore(db)}\n}\n```\nТакой магазин нельзя проверить без базы, а адрес зашит в код. Глобальные переменные дают ту же беду: непонятно, кто их меняет.\n\nСобирают всё в одном месте, в `main`. Особые библиотеки для этого обычно не нужны:\n```text\nfunc main() {\n\tif err := run(); err != nil {\n\t\tslog.Error(\"сервис остановлен\", \"err\", err)\n\t\tos.Exit(1)\n\t}\n}\n\nfunc run() error {\n\tcfg, err := config.Load()\n\tif err != nil {\n\t\treturn err\n\t}\n\tdb, err := openDB(cfg.DatabaseURL)\n\tif err != nil {\n\t\treturn err\n\t}\n\tdefer db.Close()\n\tstore := order.NewStore(db)\n\tservice := order.NewService(store)\n\thandler := order.NewHandler(service)\n\treturn serve(cfg.Port, handler)\n}\n```\nРабота вынесена в `run`, потому что `os.Exit` завершает программу сразу и отложенные `defer` не выполняет.\n\n## Конфигурация\nАдрес базы, порт и ключи на разных компьютерах разные, поэтому в коде их не пишут. Обычно настройки передают через **переменные окружения** — пары «имя — значение», которые система даёт программе при запуске:\n```text\nPORT=9000 DATABASE_URL=postgres://localhost/shop go run ./cmd/shop\n```\nФункция `os.Getenv(\"PORT\")` вернёт значение или пустую строку, а `os.LookupEnv` ещё и сообщит, задана ли переменная. Настройки читают **один раз при старте**, складывают в структуру и сразу проверяют:\n```go\npackage main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n\t\"strconv\"\n\t\"time\"\n)\n\ntype Config struct {\n\tPort        int\n\tDatabaseURL string\n\tTimeout     time.Duration\n}\n\nfunc Load(getenv func(string) string) (Config, error) {\n\tcfg := Config{Port: 8080, Timeout: 5 * time.Second}\n\tcfg.DatabaseURL = getenv(\"DATABASE_URL\")\n\tif cfg.DatabaseURL == \"\" {\n\t\treturn cfg, errors.New(\"не задан DATABASE_URL\")\n\t}\n\tif text := getenv(\"PORT\"); text != \"\" {\n\t\tport, err := strconv.Atoi(text)\n\t\tif err != nil {\n\t\t\treturn cfg, fmt.Errorf(\"PORT: %w\", err)\n\t\t}\n\t\tcfg.Port = port\n\t}\n\treturn cfg, nil\n}\n\nfunc main() {\n\tenv := map[string]string{\"DATABASE_URL\": \"postgres://localhost/shop\", \"PORT\": \"9000\"}\n\tcfg, err := Load(func(name string) string { return env[name] })\n\tfmt.Println(cfg.Port, cfg.Timeout, err) // 9000 5s <nil>\n\n\t_, err = Load(func(string) string { return \"\" })\n\tfmt.Println(err) // не задан DATABASE_URL\n}\n```\nВ программе вызывают `Load(os.Getenv)`, а в тесте подставляют словарь. Ошибка в настройках должна остановить сервис сразу, а не всплыть ночью.\n\n> Пароли и ключи не хранят в репозитории и не печатают в журнал. Их передают переменными окружения или из хранилища секретов.\n\n## Журнал log/slog\nРаботающий сервис не видно, и о событиях он рассказывает в **журнале**. Стандартный пакет `log/slog` пишет записи с уровнем и полями «ключ — значение». Такие записи легко искать программой:\n```go\npackage main\n\nimport (\n\t\"log/slog\"\n\t\"os\"\n)\n\nfunc main() {\n\thide := func(groups []string, a slog.Attr) slog.Attr {\n\t\tif a.Key == slog.TimeKey {\n\t\t\treturn slog.Attr{} // убираем время, чтобы вывод не менялся\n\t\t}\n\t\treturn a\n\t}\n\topts := &slog.HandlerOptions{Level: slog.LevelInfo, ReplaceAttr: hide}\n\tlog := slog.New(slog.NewTextHandler(os.Stdout, opts))\n\n\tlog.Info(\"заказ создан\", \"id\", 7, \"sum\", 500)\n\t// level=INFO msg=\"заказ создан\" id=7 sum=500\n\tlog.Debug(\"подробности\") // не печатается: уровень ниже Info\n\n\treqLog := log.With(\"request\", \"r-1\") // поле будет во всех записях\n\treqLog.Warn(\"медленно\", \"ms\", 900)\n\t// level=WARN msg=медленно request=r-1 ms=900\n}\n```\nУровни по возрастанию: `Debug`, `Info`, `Warn`, `Error`. На рабочем сервере берут `slog.NewJSONHandler`: каждая запись — строка JSON, её понимают системы сбора журналов. Журнал — тоже зависимость, передавайте его через конструктор.\n\nОшибку записывают **один раз**, там, где её обрабатывают. Если каждый слой и запишет, и вернёт её, одна поломка превратится в пять записей.\n\n## Функциональные опции\nКонструктору сервера нужны адрес, таймаут, журнал, предел запросов. Длинный список аргументов неудобен: в вызове `New(\"a\", 5, true, nil)` ничего не понять, а новый параметр сломает весь старый код. **Функциональные опции** решают это: обязательное передают аргументом, остальное — функциями, которые меняют настройки.\n```go\npackage main\n\nimport (\n\t\"fmt\"\n\t\"time\"\n)\n\ntype Server struct {\n\taddr    string\n\ttimeout time.Duration\n\tlimit   int\n}\n\ntype Option func(*Server)\n\nfunc WithTimeout(d time.Duration) Option {\n\treturn func(s *Server) { s.timeout = d }\n}\n\nfunc WithLimit(n int) Option {\n\treturn func(s *Server) { s.limit = n }\n}\n\nfunc New(addr string, opts ...Option) *Server {\n\ts := &Server{addr: addr, timeout: 5 * time.Second, limit: 100} // по умолчанию\n\tfor _, opt := range opts {\n\t\topt(s)\n\t}\n\treturn s\n}\n\nfunc main() {\n\ta := New(\":8080\")\n\tfmt.Println(a.addr, a.timeout, a.limit) // :8080 5s 100\n\tb := New(\":80\", WithTimeout(time.Second), WithLimit(7))\n\tfmt.Println(b.addr, b.timeout, b.limit) // :80 1s 7\n}\n```\nВызов читается как предложение, значения по умолчанию лежат в одном месте, а новая опция не трогает старый код. Если настроек две-три и все обязательны, хватит обычных аргументов или структуры `Config`.\n\n## Паттерны на Go\nМногие классические паттерны проектирования в Go становятся очень короткими, потому что есть функции-значения и неявные интерфейсы.\n\n**Стратегия** — заменяемый способ сделать дело. Часто это просто функция:\n```go\ntype Discount func(price int) int\nnone := func(price int) int { return price }\nhalf := func(price int) int { return price / 2 }\nfor _, d := range []Discount{none, half} {\n\tfmt.Println(d(300)) // 300, затем 150\n}\n```\n**Декоратор** оборачивает объект с тем же интерфейсом и добавляет поведение. Middleware — это декоратор. Так же к хранилищу добавляют кеш, и сервис об этом не узнаёт:\n```go\npackage main\n\nimport \"fmt\"\n\ntype Prices interface {\n\tPrice(name string) int\n}\n\ntype slowPrices struct{}\n\nfunc (slowPrices) Price(name string) int {\n\tfmt.Println(\"иду в базу\") // иду в базу\n\treturn 100\n}\n\ntype cached struct {\n\tnext Prices\n\tdata map[string]int\n}\n\nfunc (c cached) Price(name string) int {\n\tif p, ok := c.data[name]; ok {\n\t\treturn p\n\t}\n\tp := c.next.Price(name)\n\tc.data[name] = p\n\treturn p\n}\n\nfunc main() {\n\tvar prices Prices = cached{slowPrices{}, map[string]int{}}\n\tfmt.Println(prices.Price(\"чай\")) // 100\n\tfmt.Println(prices.Price(\"чай\")) // 100\n}\n```\n**Адаптер** подгоняет чужой тип под ваш интерфейс: маленькая структура с нужным методом вызывает внутри чужую библиотеку. Тогда о библиотеке знает один файл.\n\n**Наблюдатель** — подписка на события: список функций, которые вызывают, когда что-то случилось. Сервис заказов не знает о почте и бонусах, он только сообщает «заказ создан».\n\n**Фабрика** — функция, которая по названию создаёт нужную реализацию интерфейса: например, `NewStore(\"memory\")` или `NewStore(\"postgres\")`.\n\n### Чего не делать\n- Не создавайте интерфейс с одной реализацией «на будущее». Он нужен, когда появилась вторая, хотя бы заглушка для теста.\n- Не заводите слой, который только вызывает следующий слой.\n- Не допускайте циклов: если пакеты импортируют друг друга, Go их не соберёт. Обычно помогает интерфейс на стороне того, кто пользуется.\n\n## Итоги\n- Обработчик знает HTTP, сервис — правила, хранилище — данные. Вызовы идут в одну сторону.\n- Зависимости передают через конструктор, собирают в `main`.\n- Интерфейс объявляет тот, кто им пользуется.\n- Настройки читают один раз при старте и сразу проверяют.\n- `slog` пишет уровни и поля, ошибку записывают один раз.\n- Функциональные опции удобны для необязательных настроек.\n- Стратегия, декоратор, адаптер, наблюдатель и фабрика в Go — это функции и маленькие интерфейсы.",
  "tasks": [
   {
    "q": "Сделайте конструктор сервера с функциональными опциями WithPort, WithHost и WithTLS. По умолчанию: адрес localhost, порт 8080, без TLS.\n\nВходные данные:\nОдна строка с настройками через пробел, может быть пустой. Настройка — это port=число, host=слово или tls. При повторе действует последняя.\n\nВыходные данные:\nОдна строка — адрес сервера: «http://localhost:8080», а с TLS — «https://…».",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strconv\"\n\t\"strings\"\n)\n\ntype Server struct {\n\thost string\n\tport int\n\ttls  bool\n}\n\ntype Option func(*Server)\n\nfunc WithPort(port int) Option {\n\treturn func(s *Server) { s.port = port }\n}\n\n// напишите WithHost и WithTLS\n\nfunc New(opts ...Option) *Server {\n\ts := &Server{} // задайте значения по умолчанию и примените опции\n\treturn s\n}\n\nfunc main() {\n\tin := bufio.NewScanner(os.Stdin)\n\tin.Scan()\n\tvar opts []Option\n\tfor _, word := range strings.Fields(in.Text()) {\n\t\tname, value, _ := strings.Cut(word, \"=\")\n\t\tswitch name {\n\t\tcase \"port\":\n\t\t\tport, _ := strconv.Atoi(value)\n\t\t\topts = append(opts, WithPort(port))\n\t\t}\n\t}\n\ts := New(opts...)\n\tfmt.Println(s.host, s.port) // напечатайте адрес целиком\n}",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strconv\"\n\t\"strings\"\n)\n\ntype Server struct {\n\thost string\n\tport int\n\ttls  bool\n}\n\ntype Option func(*Server)\n\nfunc WithPort(port int) Option {\n\treturn func(s *Server) { s.port = port }\n}\n\nfunc WithHost(host string) Option {\n\treturn func(s *Server) { s.host = host }\n}\n\nfunc WithTLS() Option {\n\treturn func(s *Server) { s.tls = true }\n}\n\nfunc New(opts ...Option) *Server {\n\ts := &Server{host: \"localhost\", port: 8080}\n\tfor _, opt := range opts {\n\t\topt(s)\n\t}\n\treturn s\n}\n\nfunc (s *Server) URL() string {\n\tscheme := \"http\"\n\tif s.tls {\n\t\tscheme = \"https\"\n\t}\n\treturn fmt.Sprintf(\"%s://%s:%d\", scheme, s.host, s.port)\n}\n\nfunc main() {\n\tin := bufio.NewScanner(os.Stdin)\n\tin.Scan()\n\tvar opts []Option\n\tfor _, word := range strings.Fields(in.Text()) {\n\t\tname, value, _ := strings.Cut(word, \"=\")\n\t\tswitch name {\n\t\tcase \"port\":\n\t\t\tport, _ := strconv.Atoi(value)\n\t\t\topts = append(opts, WithPort(port))\n\t\tcase \"host\":\n\t\t\topts = append(opts, WithHost(value))\n\t\tcase \"tls\":\n\t\t\topts = append(opts, WithTLS())\n\t\t}\n\t}\n\tfmt.Println(New(opts...).URL())\n}",
    "method": "Каждая опция — функция, которая возвращает функцию, меняющую сервер. Конструктор сначала ставит значения по умолчанию, потом применяет опции по порядку, поэтому последняя побеждает.",
    "tests": [
     {
      "input": "port=9000 tls",
      "expected": "https://localhost:9000"
     },
     {
      "input": "",
      "expected": "http://localhost:8080"
     },
     {
      "input": "host=api.test port=1 port=2",
      "expected": "http://api.test:2"
     }
    ]
   },
   {
    "q": "Напишите функцию Load, которая собирает настройки из переменных окружения, переданных как функция getenv. Переменные: PORT (целое от 1 до 65535, по умолчанию 8080), DB_URL (обязательная), DEBUG (true или false, по умолчанию false). Найдите все ошибки сразу, а не только первую.\n\nВходные данные:\nДо конца ввода строки вида ИМЯ=значение. Лишние имена не мешают.\n\nВыходные данные:\nЕсли ошибок нет: «порт: p, база: url, отладка: d». Иначе по строке на каждую ошибку в порядке PORT, DB_URL, DEBUG: «PORT: неправильное значение», «DB_URL: не задано», «DEBUG: неправильное значение».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n\t\"strconv\"\n\t\"strings\"\n)\n\ntype Config struct {\n\tPort  int\n\tDBURL string\n\tDebug bool\n}\n\nfunc Load(getenv func(string) string) (Config, error) {\n\tcfg := Config{Port: 8080, DBURL: getenv(\"DB_URL\")}\n\tvar errs []error\n\tif text := getenv(\"PORT\"); text != \"\" {\n\t\tport, err := strconv.Atoi(text)\n\t\tif err != nil || port < 1 || port > 65535 {\n\t\t\terrs = append(errs, errors.New(\"PORT: неправильное значение\"))\n\t\t}\n\t\tcfg.Port = port\n\t}\n\tif cfg.DBURL == \"\" {\n\t\terrs = append(errs, errors.New(\"DB_URL: не задано\"))\n\t}\n\tswitch getenv(\"DEBUG\") {\n\tcase \"true\":\n\t\tcfg.Debug = true\n\tcase \"\", \"false\":\n\tdefault:\n\t\terrs = append(errs, errors.New(\"DEBUG: неправильное значение\"))\n\t}\n\treturn cfg, errors.Join(errs...)\n}\n\nfunc main() {\n\tenv := map[string]string{}\n\tfor {\n\t\tvar line string\n\t\tif _, err := fmt.Scan(&line); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tname, value, _ := strings.Cut(line, \"=\")\n\t\tenv[name] = value\n\t}\n\tcfg, err := Load(func(name string) string { return env[name] })\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\tfmt.Printf(\"порт: %d, база: %s, отладка: %t\\n\", cfg.Port, cfg.DBURL, cfg.Debug)\n}",
    "method": "Load не обращается к окружению сама, поэтому её легко проверить со словарём. Функция errors.Join объединяет несколько ошибок в одну и печатает каждую с новой строки, а для пустого списка возвращает nil. Показать все ошибки сразу удобнее, чем чинить настройки по одной.",
    "tests": [
     {
      "input": "PORT=9000\nDB_URL=postgres://db/shop\nDEBUG=true",
      "expected": "порт: 9000, база: postgres://db/shop, отладка: true"
     },
     {
      "input": "PORT=много\nDEBUG=да",
      "expected": "PORT: неправильное значение\nDB_URL: не задано\nDEBUG: неправильное значение"
     },
     {
      "input": "DB_URL=x\nUSER=anna",
      "expected": "порт: 8080, база: x, отладка: false"
     }
    ]
   },
   {
    "q": "Настройте журнал slog: текстовый вид, вывод в os.Stdout, без времени, с заданным наименьшим уровнем. Все записи должны содержать поле service.\n\nВходные данные:\nВ первой строке два слова: имя сервиса и уровень debug, info, warn или error. Дальше до конца ввода строки: уровень, сообщение (одно слово) и длительность ms — целое число.\n\nВыходные данные:\nЗаписи журнала в виде «level=INFO msg=старт service=shop ms=5». Записи ниже заданного уровня не печатаются. Последняя строка, напечатанная через fmt: «показано: k».",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"log/slog\"\n\t\"os\"\n)\n\nvar levels = map[string]slog.Level{\n\t\"debug\": slog.LevelDebug,\n\t\"info\":  slog.LevelInfo,\n\t\"warn\":  slog.LevelWarn,\n\t\"error\": slog.LevelError,\n}\n\nfunc main() {\n\tvar service, minimum string\n\tfmt.Scan(&service, &minimum)\n\tlog := slog.New(slog.NewTextHandler(os.Stdout, nil)) // настройте уровень и уберите время\n\t_ = log\n\t// запись с уровнем из переменной: log.Log(context.Background(), level, msg, \"ms\", ms)\n}",
    "solution": "package main\n\nimport (\n\t\"context\"\n\t\"fmt\"\n\t\"log/slog\"\n\t\"os\"\n)\n\nvar levels = map[string]slog.Level{\n\t\"debug\": slog.LevelDebug,\n\t\"info\":  slog.LevelInfo,\n\t\"warn\":  slog.LevelWarn,\n\t\"error\": slog.LevelError,\n}\n\nfunc main() {\n\tvar service, minimum string\n\tfmt.Scan(&service, &minimum)\n\topts := &slog.HandlerOptions{\n\t\tLevel: levels[minimum],\n\t\tReplaceAttr: func(groups []string, a slog.Attr) slog.Attr {\n\t\t\tif a.Key == slog.TimeKey {\n\t\t\t\treturn slog.Attr{}\n\t\t\t}\n\t\t\treturn a\n\t\t},\n\t}\n\tlog := slog.New(slog.NewTextHandler(os.Stdout, opts)).With(\"service\", service)\n\tshown := 0\n\tfor {\n\t\tvar level, msg string\n\t\tvar ms int\n\t\tif _, err := fmt.Scan(&level, &msg, &ms); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tif levels[level] >= levels[minimum] {\n\t\t\tshown++\n\t\t}\n\t\tlog.Log(context.Background(), levels[level], msg, \"ms\", ms)\n\t}\n\tfmt.Println(\"показано:\", shown)\n}",
    "method": "Отбором по уровню занимается сам обработчик журнала, достаточно передать Level. Метод With добавляет поле ко всем записям. Метод Log принимает уровень значением, поэтому не нужен switch из четырёх вызовов. Уровни — числа, и их можно сравнивать.",
    "tests": [
     {
      "input": "shop info\ninfo старт 5\ndebug кеш 1\nerror база 900",
      "expected": "level=INFO msg=старт service=shop ms=5\nlevel=ERROR msg=база service=shop ms=900\nпоказано: 2"
     },
     {
      "input": "api error\nwarn a 1",
      "expected": "показано: 0"
     },
     {
      "input": "x debug\ndebug d 0\nwarn w 7",
      "expected": "level=DEBUG msg=d service=x ms=0\nlevel=WARN msg=w service=x ms=7\nпоказано: 2"
     }
    ]
   },
   {
    "q": "Посчитайте стоимость доставки разными способами. Каждый способ — стратегия, функция типа func(weight, distance int) int, а все вместе лежат в словаре по названию. Способы: post — 200 плюс 10 за каждый килограмм; courier — 300 плюс 20 за каждый километр; pickup — 0. Добавьте способ cheapest: он выбирает меньшую цену из post и courier.\n\nВходные данные:\nДо конца ввода строки: способ, вес в килограммах и расстояние в километрах (целые числа от 1 до 1000).\n\nВыходные данные:\nДля каждой строки цена или слова «нет такого способа».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Strategy func(weight, distance int) int\n\nfunc post(weight, distance int) int    { return 200 + 10*weight }\nfunc courier(weight, distance int) int { return 300 + 20*distance }\nfunc pickup(weight, distance int) int  { return 0 }\n\nfunc cheapest(options ...Strategy) Strategy {\n\treturn func(weight, distance int) int {\n\t\tbest := options[0](weight, distance)\n\t\tfor _, option := range options[1:] {\n\t\t\tbest = min(best, option(weight, distance))\n\t\t}\n\t\treturn best\n\t}\n}\n\nfunc main() {\n\tstrategies := map[string]Strategy{\n\t\t\"post\":     post,\n\t\t\"courier\":  courier,\n\t\t\"pickup\":   pickup,\n\t\t\"cheapest\": cheapest(post, courier),\n\t}\n\tfor {\n\t\tvar name string\n\t\tvar weight, distance int\n\t\tif _, err := fmt.Scan(&name, &weight, &distance); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tprice, ok := strategies[name]\n\t\tif !ok {\n\t\t\tfmt.Println(\"нет такого способа\")\n\t\t\tcontinue\n\t\t}\n\t\tfmt.Println(price(weight, distance))\n\t}\n}",
    "method": "Вместо длинного switch — словарь функций: новый способ добавляется одной строкой. cheapest принимает другие стратегии и сам становится стратегией, так из простых частей собирают сложные.",
    "tests": [
     {
      "input": "post 5 100\ncourier 5 2\ncheapest 20 1",
      "expected": "250\n340\n320"
     },
     {
      "input": "pickup 1 1\ndrone 1 1",
      "expected": "0\nнет такого способа"
     },
     {
      "input": "cheapest 1 1000\ncheapest 50 20",
      "expected": "210\n700"
     }
    ]
   },
   {
    "q": "Добавьте к хранилищу кеш, не меняя ни хранилище, ни программу, которая им пользуется. Напишите декоратор с тем же интерфейсом Store: Get сначала смотрит в кеш, Set записывает в хранилище и удаляет ключ из кеша.\n\nВходные данные:\nДо конца ввода команды: «set ключ значение» или «get ключ» (слова без пробелов). Вначале хранилище пустое.\n\nВыходные данные:\nДля каждой команды get — значение или слово нет. Отсутствие ключа тоже запоминается в кеше. В конце строка «обращений к базе: k», где считаются и чтения, и записи.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Store interface {\n\tGet(key string) (string, bool)\n\tSet(key, value string)\n}\n\ntype baseStore struct {\n\tdata  map[string]string\n\tcalls int\n}\n\nfunc (b *baseStore) Get(key string) (string, bool) {\n\tb.calls++\n\tv, ok := b.data[key]\n\treturn v, ok\n}\n\nfunc (b *baseStore) Set(key, value string) {\n\tb.calls++\n\tb.data[key] = value\n}\n\n// напишите декоратор cachedStore\n\nfunc main() {\n\tbase := &baseStore{data: map[string]string{}}\n\tvar store Store = base // оберните в кеш\n\t_ = store\n\tfmt.Println(\"обращений к базе:\", base.calls)\n}",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Store interface {\n\tGet(key string) (string, bool)\n\tSet(key, value string)\n}\n\ntype baseStore struct {\n\tdata  map[string]string\n\tcalls int\n}\n\nfunc (b *baseStore) Get(key string) (string, bool) {\n\tb.calls++\n\tv, ok := b.data[key]\n\treturn v, ok\n}\n\nfunc (b *baseStore) Set(key, value string) {\n\tb.calls++\n\tb.data[key] = value\n}\n\ntype answer struct {\n\tvalue string\n\tfound bool\n}\n\ntype cachedStore struct {\n\tnext  Store\n\tcache map[string]answer\n}\n\nfunc (c *cachedStore) Get(key string) (string, bool) {\n\tif a, ok := c.cache[key]; ok {\n\t\treturn a.value, a.found\n\t}\n\tvalue, found := c.next.Get(key)\n\tc.cache[key] = answer{value, found}\n\treturn value, found\n}\n\nfunc (c *cachedStore) Set(key, value string) {\n\tc.next.Set(key, value)\n\tdelete(c.cache, key)\n}\n\nfunc main() {\n\tbase := &baseStore{data: map[string]string{}}\n\tvar store Store = &cachedStore{next: base, cache: map[string]answer{}}\n\tfor {\n\t\tvar cmd, key, value string\n\t\tif _, err := fmt.Scan(&cmd, &key); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tif cmd == \"set\" {\n\t\t\tfmt.Scan(&value)\n\t\t\tstore.Set(key, value)\n\t\t\tcontinue\n\t\t}\n\t\tif v, ok := store.Get(key); ok {\n\t\t\tfmt.Println(v)\n\t\t} else {\n\t\t\tfmt.Println(\"нет\")\n\t\t}\n\t}\n\tfmt.Println(\"обращений к базе:\", base.calls)\n}",
    "method": "Декоратор хранит следующий Store и сам реализует Store, поэтому main не замечает подмены. В кеше лежит структура: нужно помнить и значение, и то, что ключа нет. Если не удалять запись из кеша при Set, клиенты увидят старое значение.",
    "tests": [
     {
      "input": "set a 1\nget a\nget a\nget a",
      "expected": "1\n1\n1\nобращений к базе: 2"
     },
     {
      "input": "get x\nget x\nset x 5\nget x",
      "expected": "нет\nнет\n5\nобращений к базе: 3"
     },
     {
      "input": "set k v\nset k w\nget k",
      "expected": "w\nобращений к базе: 3"
     }
    ]
   },
   {
    "q": "Отделите заказы от почты и бонусов с помощью событий. Напишите шину событий с методами Subscribe(event, handler) и Publish(event, data). Подпишите на событие paid сначала бонусы (1 бонус за каждые полные 100 рублей), потом почту, а на событие canceled — только почту.\n\nВходные данные:\nДо конца ввода строки: событие (paid, canceled или другое слово), имя покупателя и сумма — целое число.\n\nВыходные данные:\nОбработчики печатают строки в порядке подписки: «бонусы имя: +k» и «письмо имя: оплачено s» или «письмо имя: отменено». Если на событие никто не подписан, строка «нет подписчиков: событие».",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype Order struct {\n\tName string\n\tSum  int\n}\n\ntype Bus struct {\n\thandlers map[string][]func(Order)\n}\n\nfunc (b *Bus) Subscribe(event string, h func(Order)) {\n}\n\nfunc (b *Bus) Publish(event string, o Order) {\n}\n\nfunc main() {\n\tbus := &Bus{handlers: map[string][]func(Order){}}\n\t_ = bus\n\tfmt.Println()\n}",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Order struct {\n\tName string\n\tSum  int\n}\n\ntype Bus struct {\n\thandlers map[string][]func(Order)\n}\n\nfunc (b *Bus) Subscribe(event string, h func(Order)) {\n\tb.handlers[event] = append(b.handlers[event], h)\n}\n\nfunc (b *Bus) Publish(event string, o Order) {\n\tif len(b.handlers[event]) == 0 {\n\t\tfmt.Println(\"нет подписчиков:\", event)\n\t\treturn\n\t}\n\tfor _, h := range b.handlers[event] {\n\t\th(o)\n\t}\n}\n\nfunc main() {\n\tbus := &Bus{handlers: map[string][]func(Order){}}\n\tbus.Subscribe(\"paid\", func(o Order) {\n\t\tfmt.Printf(\"бонусы %s: +%d\\n\", o.Name, o.Sum/100)\n\t})\n\tbus.Subscribe(\"paid\", func(o Order) {\n\t\tfmt.Printf(\"письмо %s: оплачено %d\\n\", o.Name, o.Sum)\n\t})\n\tbus.Subscribe(\"canceled\", func(o Order) {\n\t\tfmt.Printf(\"письмо %s: отменено\\n\", o.Name)\n\t})\n\tfor {\n\t\tvar event string\n\t\tvar o Order\n\t\tif _, err := fmt.Scan(&event, &o.Name, &o.Sum); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tbus.Publish(event, o)\n\t}\n}",
    "method": "Тот, кто публикует событие, не знает, кто его слушает. Новую реакцию добавляют ещё одной подпиской, старый код не меняется. Срез хранит порядок подписки, поэтому вывод предсказуем.",
    "tests": [
     {
      "input": "paid anna 250\ncanceled oleg 90",
      "expected": "бонусы anna: +2\nписьмо anna: оплачено 250\nписьмо oleg: отменено"
     },
     {
      "input": "shipped li 1",
      "expected": "нет подписчиков: shipped"
     },
     {
      "input": "paid a 99\npaid b 1000",
      "expected": "бонусы a: +0\nписьмо a: оплачено 99\nбонусы b: +10\nписьмо b: оплачено 1000"
     }
    ]
   },
   {
    "q": "Проверьте архитектуру проекта. Слои сверху вниз: handler, service, store. Пакет может импортировать только слои ниже своего, причём handler не должен обращаться к store напрямую, минуя service. Пакет main может импортировать всё, а main не может импортировать никто. Пакет model доступен всем, но сам не импортирует ничего.\n\nВходные данные:\nДо конца ввода строки: имя пакета и импортируемый пакет (оба из перечисленных).\n\nВыходные данные:\nДля каждого нарушения строка «нельзя: a -> b» в порядке ввода. Если нарушений нет, слово чисто.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"slices\"\n)\n\nfunc main() {\n\tallowed := map[string][]string{\n\t\t\"main\":    {\"handler\", \"service\", \"store\", \"model\"},\n\t\t\"handler\": {\"service\", \"model\"},\n\t\t\"service\": {\"store\", \"model\"},\n\t\t\"store\":   {\"model\"},\n\t}\n\tclean := true\n\tfor {\n\t\tvar from, to string\n\t\tif _, err := fmt.Scan(&from, &to); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tif !slices.Contains(allowed[from], to) {\n\t\t\tfmt.Printf(\"нельзя: %s -> %s\\n\", from, to)\n\t\t\tclean = false\n\t\t}\n\t}\n\tif clean {\n\t\tfmt.Println(\"чисто\")\n\t}\n}",
    "method": "Правила записаны данными, а не цепочкой условий: словарь говорит, что кому разрешено. Для model в словаре ничего нет, а nil — это пустой срез, поэтому любой его импорт будет нарушением. Похожие проверки добавляют в линтер настоящего проекта.",
    "tests": [
     {
      "input": "main handler\nhandler service\nservice store\nstore model",
      "expected": "чисто"
     },
     {
      "input": "handler store\nstore service\nmodel store",
      "expected": "нельзя: handler -> store\nнельзя: store -> service\nнельзя: model -> store"
     },
     {
      "input": "service model\nservice main\nmain main",
      "expected": "нельзя: service -> main\nнельзя: main -> main"
     }
    ]
   },
   {
    "q": "Подгоните чужую библиотеку под свой интерфейс. Библиотека LegacySMS отправляет сообщение методом Push(phone string, text []byte) int и возвращает код: 0 — успех, 1 — неправильный номер, остальное — сбой. Программе нужен интерфейс Notifier с методом Notify(to, text string) error. Напишите адаптер. Менять LegacySMS нельзя.\n\nВходные данные:\nДо конца ввода строки: номер и одно слово текста.\n\nВыходные данные:\nДля каждой строки «отправлено», «неправильный номер» или «сбой (код N)». В конце «байт отправлено: b» — поле Sent библиотеки.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\n// чужая библиотека, не меняйте\ntype LegacySMS struct {\n\tSent int\n}\n\nfunc (l *LegacySMS) Push(phone string, text []byte) int {\n\tswitch {\n\tcase len(phone) != 5:\n\t\treturn 1\n\tcase len(text) > 10:\n\t\treturn 7\n\t}\n\tl.Sent += len(text)\n\treturn 0\n}\n\ntype Notifier interface {\n\tNotify(to, text string) error\n}\n\n// напишите smsAdapter\n\nfunc main() {\n\tlib := &LegacySMS{}\n\tfmt.Println(\"байт отправлено:\", lib.Sent)\n}",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\ntype LegacySMS struct {\n\tSent int\n}\n\nfunc (l *LegacySMS) Push(phone string, text []byte) int {\n\tswitch {\n\tcase len(phone) != 5:\n\t\treturn 1\n\tcase len(text) > 10:\n\t\treturn 7\n\t}\n\tl.Sent += len(text)\n\treturn 0\n}\n\ntype Notifier interface {\n\tNotify(to, text string) error\n}\n\nvar ErrPhone = errors.New(\"неправильный номер\")\n\ntype smsAdapter struct {\n\tlib *LegacySMS\n}\n\nfunc (a smsAdapter) Notify(to, text string) error {\n\tswitch code := a.lib.Push(to, []byte(text)); code {\n\tcase 0:\n\t\treturn nil\n\tcase 1:\n\t\treturn ErrPhone\n\tdefault:\n\t\treturn fmt.Errorf(\"сбой (код %d)\", code)\n\t}\n}\n\nfunc main() {\n\tlib := &LegacySMS{}\n\tvar n Notifier = smsAdapter{lib}\n\tfor {\n\t\tvar to, text string\n\t\tif _, err := fmt.Scan(&to, &text); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tif err := n.Notify(to, text); err != nil {\n\t\t\tfmt.Println(err)\n\t\t\tcontinue\n\t\t}\n\t\tfmt.Println(\"отправлено\")\n\t}\n\tfmt.Println(\"байт отправлено:\", lib.Sent)\n}",
    "method": "Адаптер — тонкая обёртка: он переводит аргументы и коды на язык вашей программы. О библиотеке теперь знает только он, и замена поставщика сообщений затронет один тип. Числовые коды превращены в обычные ошибки Go.",
    "tests": [
     {
      "input": "12345 hello\n123 hi\n12345 hello-world-big",
      "expected": "отправлено\nнеправильный номер\nсбой (код 7)\nбайт отправлено: 5"
     },
     {
      "input": "99999 привет",
      "expected": "сбой (код 7)\nбайт отправлено: 0"
     },
     {
      "input": "11111 a\n22222 bc",
      "expected": "отправлено\nотправлено\nбайт отправлено: 3"
     }
    ]
   },
   {
    "q": "Сервис при старте создаёт компоненты, и каждому нужны другие компоненты. Найдите порядок создания: сначала зависимости, потом тот, кому они нужны. Компоненты обходите в порядке ввода, а зависимости каждого — в порядке их записи.\n\nВходные данные:\nДо конца ввода строки: имя компонента и имена его зависимостей через пробел (может не быть ни одной). Каждый компонент описан ровно один раз, до 50 строк.\n\nВыходные данные:\nПорядок создания, по одному имени в строке. Если зависимости образуют круг, одна строка «круг: имя», где имя — компонент, к которому вернулся обход первым. Если зависимость нигде не описана, одна строка «неизвестно: имя».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"errors\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\ntype Builder struct {\n\tdeps  map[string][]string\n\tstate map[string]int // 1 — создаётся сейчас, 2 — готов\n\torder []string\n}\n\nfunc (b *Builder) Build(name string) error {\n\tdeps, ok := b.deps[name]\n\tif !ok {\n\t\treturn errors.New(\"неизвестно: \" + name)\n\t}\n\tswitch b.state[name] {\n\tcase 1:\n\t\treturn errors.New(\"круг: \" + name)\n\tcase 2:\n\t\treturn nil\n\t}\n\tb.state[name] = 1\n\tfor _, d := range deps {\n\t\tif err := b.Build(d); err != nil {\n\t\t\treturn err\n\t\t}\n\t}\n\tb.state[name] = 2\n\tb.order = append(b.order, name)\n\treturn nil\n}\n\nfunc main() {\n\tb := &Builder{deps: map[string][]string{}, state: map[string]int{}}\n\tvar names []string\n\tin := bufio.NewScanner(os.Stdin)\n\tfor in.Scan() {\n\t\tf := strings.Fields(in.Text())\n\t\tif len(f) == 0 {\n\t\t\tcontinue\n\t\t}\n\t\tnames = append(names, f[0])\n\t\tb.deps[f[0]] = f[1:]\n\t}\n\tfor _, name := range names {\n\t\tif err := b.Build(name); err != nil {\n\t\t\tfmt.Println(err)\n\t\t\treturn\n\t\t}\n\t}\n\tfor _, name := range b.order {\n\t\tfmt.Println(name)\n\t}\n}",
    "method": "Рекурсивный обход создаёт сначала все зависимости, потом сам компонент. Состояние «создаётся сейчас» ловит круг: мы вернулись к тому, кого ещё не закончили. Именно этот порядок вы пишете руками в main. Круг значит, что слои перепутаны, и его разрывают интерфейсом.",
    "tests": [
     {
      "input": "handler service log\nservice store\nstore db\ndb\nlog",
      "expected": "db\nstore\nservice\nlog\nhandler"
     },
     {
      "input": "a b\nb c\nc b",
      "expected": "круг: b"
     },
     {
      "input": "a\nb a cache",
      "expected": "неизвестно: cache"
     }
    ]
   },
   {
    "q": "Соберите сервис счетов из трёх слоёв. Хранилище в памяти хранит балансы. Сервис проверяет правила: сумма больше нуля, счёт существует, денег хватает; комиссия за перевод 1% от суммы (целая часть, но не меньше 1) списывается с отправителя. Обработчик превращает ошибки в коды: 400 — плохая сумма или перевод самому себе, 404 — нет счёта, 409 — не хватает денег.\n\nВходные данные:\nДо конца ввода команды: «open имя баланс», «send от кому сумма», «show имя». Имена — слова, числа целые. Команда open для существующего счёта — ошибка 409, отрицательный баланс — 400.\n\nВыходные данные:\nДля каждой команды код ответа: 201 для open, 200 для send, «200 баланс» для show или код ошибки.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nvar (\n\tErrInput    = errors.New(\"неправильные данные\")\n\tErrNotFound = errors.New(\"счёт не найден\")\n\tErrConflict = errors.New(\"операция невозможна\")\n)\n\n// Store — то, что сервису нужно от хранилища\ntype Store interface {\n\tGet(name string) (int, bool)\n\tSet(name string, balance int)\n}\n\ntype memoryStore map[string]int\n\ntype Bank struct {\n\tstore Store\n}\n\nfunc NewBank(store Store) *Bank {\n\treturn &Bank{store: store}\n}\n\n// методы Open, Send, Show у *Bank\n\nfunc code(err error) int {\n\treturn 500\n}\n\nfunc main() {\n}",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nvar (\n\tErrInput    = errors.New(\"неправильные данные\")\n\tErrNotFound = errors.New(\"счёт не найден\")\n\tErrConflict = errors.New(\"операция невозможна\")\n)\n\ntype Store interface {\n\tGet(name string) (int, bool)\n\tSet(name string, balance int)\n}\n\ntype memoryStore map[string]int\n\nfunc (m memoryStore) Get(name string) (int, bool) {\n\tb, ok := m[name]\n\treturn b, ok\n}\n\nfunc (m memoryStore) Set(name string, balance int) {\n\tm[name] = balance\n}\n\ntype Bank struct {\n\tstore Store\n}\n\nfunc NewBank(store Store) *Bank {\n\treturn &Bank{store: store}\n}\n\nfunc (b *Bank) Open(name string, balance int) error {\n\tif balance < 0 {\n\t\treturn ErrInput\n\t}\n\tif _, ok := b.store.Get(name); ok {\n\t\treturn ErrConflict\n\t}\n\tb.store.Set(name, balance)\n\treturn nil\n}\n\nfunc (b *Bank) Show(name string) (int, error) {\n\tbalance, ok := b.store.Get(name)\n\tif !ok {\n\t\treturn 0, fmt.Errorf(\"%s: %w\", name, ErrNotFound)\n\t}\n\treturn balance, nil\n}\n\nfunc (b *Bank) Send(from, to string, sum int) error {\n\tif sum <= 0 || from == to {\n\t\treturn ErrInput\n\t}\n\ta, err := b.Show(from)\n\tif err != nil {\n\t\treturn err\n\t}\n\tc, err := b.Show(to)\n\tif err != nil {\n\t\treturn err\n\t}\n\ttotal := sum + max(1, sum/100)\n\tif a < total {\n\t\treturn ErrConflict\n\t}\n\tb.store.Set(from, a-total)\n\tb.store.Set(to, c+sum)\n\treturn nil\n}\n\nfunc code(err error) int {\n\tswitch {\n\tcase errors.Is(err, ErrInput):\n\t\treturn 400\n\tcase errors.Is(err, ErrNotFound):\n\t\treturn 404\n\tcase errors.Is(err, ErrConflict):\n\t\treturn 409\n\t}\n\treturn 500\n}\n\nfunc main() {\n\tbank := NewBank(memoryStore{})\n\tfor {\n\t\tvar cmd, name, to string\n\t\tvar n int\n\t\tif _, err := fmt.Scan(&cmd, &name); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tvar err error\n\t\tanswer := \"200\"\n\t\tswitch cmd {\n\t\tcase \"open\":\n\t\t\tfmt.Scan(&n)\n\t\t\terr = bank.Open(name, n)\n\t\t\tanswer = \"201\"\n\t\tcase \"send\":\n\t\t\tfmt.Scan(&to, &n)\n\t\t\terr = bank.Send(name, to, n)\n\t\tcase \"show\":\n\t\t\tn, err = bank.Show(name)\n\t\t\tanswer = fmt.Sprintf(\"200 %d\", n)\n\t\t}\n\t\tif err != nil {\n\t\t\tfmt.Println(code(err))\n\t\t\tcontinue\n\t\t}\n\t\tfmt.Println(answer)\n\t}\n}",
    "method": "Каждый слой занят своим: хранилище ничего не решает, сервис не знает про коды, обработчик не знает про комиссию. Все проверки в Send идут до первого изменения, поэтому при ошибке балансы не тронуты. В настоящем сервисе обе записи выполнялись бы в одной транзакции.",
    "tests": [
     {
      "input": "open anna 1000\nopen oleg 0\nsend anna oleg 500\nshow anna\nshow oleg",
      "expected": "201\n201\n200\n200 495\n200 500"
     },
     {
      "input": "open a 10\nsend a b 5\nsend a a 5\nopen a 1\nshow z",
      "expected": "201\n404\n400\n409\n404"
     },
     {
      "input": "open a 50\nopen b -1\nopen b 0\nsend a b 50\nsend a b 49\nshow a\nsend b a 0",
      "expected": "201\n400\n201\n409\n200\n200 0\n400"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Какой слой должен знать о кодах HTTP?",
    "o": [
     "Сервис",
     "Обработчик",
     "Хранилище",
     "Все слои"
    ],
    "a": 1,
    "e": "Сервис возвращает обычные ошибки Go, а в коды их переводит обработчик."
   },
   {
    "q": "Где в Go обычно объявляют интерфейс хранилища?",
    "o": [
     "Рядом с подключением к базе",
     "В отдельном пакете interfaces",
     "Рядом с сервисом, который им пользуется",
     "В файле main.go"
    ],
    "a": 2,
    "e": "Сервис описывает только то, что нужно ему самому, поэтому интерфейс получается маленьким."
   },
   {
    "q": "Что такое внедрение зависимостей?",
    "o": [
     "Установка пакетов командой go get",
     "Создание базы внутри каждой структуры",
     "Хранение объектов в глобальных переменных",
     "Передача нужных объектов снаружи через конструктор"
    ],
    "a": 3,
    "e": "Структура не создаёт хранилище и почту сама, поэтому в тесте их легко подменить."
   },
   {
    "q": "Где собирают все части сервиса вместе?",
    "o": [
     "В каждом обработчике",
     "В main или функции run",
     "В пакете model",
     "В первом вызове сервиса"
    ],
    "a": 1,
    "e": "Там создают базу, хранилища, сервисы и обработчики и передают их друг другу."
   },
   {
    "q": "Почему работу выносят из main в функцию run?",
    "o": [
     "Функция main ограничена по размеру",
     "В main нельзя вызывать конструкторы",
     "os.Exit не выполняет defer, а run успевает их выполнить",
     "Функция run запускается раньше main"
    ],
    "a": 2,
    "e": "run возвращает ошибку, её defer срабатывают, и только потом main вызывает os.Exit."
   },
   {
    "q": "Когда нужно проверять настройки сервиса?",
    "o": [
     "При первом запросе пользователя",
     "Раз в сутки",
     "Сразу при запуске",
     "Только в тестах"
    ],
    "a": 2,
    "e": "Лучше не запуститься с понятной ошибкой, чем сломаться позже в работе."
   },
   {
    "q": "Что напечатает журнал slog с уровнем Info при вызове Debug?",
    "o": [
     "Запись с уровнем INFO",
     "Ничего",
     "Запись с уровнем DEBUG",
     "Ошибку"
    ],
    "a": 1,
    "e": "Записи ниже заданного уровня отбрасываются."
   },
   {
    "q": "В чём удобство функциональных опций?",
    "o": [
     "Они проверяют типы во время работы",
     "Они делают все настройки обязательными",
     "Новая настройка не ломает старые вызовы",
     "Они заменяют переменные окружения"
    ],
    "a": 2,
    "e": "Необязательные параметры передают функциями, остальные получают значения по умолчанию."
   },
   {
    "q": "Кеш обернул хранилище и имеет тот же интерфейс. Какой это паттерн?",
    "o": [
     "Фабрика",
     "Наблюдатель",
     "Стратегия",
     "Декоратор"
    ],
    "a": 3,
    "e": "Декоратор добавляет поведение, а пользователь интерфейса не замечает подмены."
   },
   {
    "q": "Почему ошибку записывают в журнал только один раз?",
    "o": [
     "slog не умеет писать одну ошибку дважды",
     "Иначе одна поломка выглядит как несколько",
     "Вторая запись стирает первую",
     "Запись закрывает соединение с базой"
    ],
    "a": 1,
    "e": "Нижние слои возвращают ошибку, а записывает её тот, кто обрабатывает."
   }
  ]
 },
 {
  "id": "go-5-6",
  "body": "## Зачем делить программу на сервисы\nДо сих пор магазин, оплата и письма жили в одной программе. Такую программу называют **монолитом**. Монолит прост: одна сборка, одна база, вызов соседней части — обычный вызов функции. Начинать почти всегда стоит с него.\n\nКогда над проектом работают десятки людей, части иногда разделяют на **микросервисы** — отдельные программы, которые общаются по сети. Каждую можно выпускать и масштабировать отдельно. Цена высокая: сеть бывает медленной и рвётся, ответ теряется, а одна операция затрагивает несколько баз.\n\nСервисы общаются двумя способами:\n- **синхронно** — отправил запрос и ждёшь ответ: HTTP или gRPC;\n- **асинхронно** — положил сообщение в очередь и пошёл дальше.\n\n## Protocol Buffers\nJSON удобно читать человеку, но в нём каждый раз повторяются имена полей, а типы нигде не записаны. **Protocol Buffers** (protobuf) решает обе проблемы. Сообщения описывают в файле `.proto`, а по нему программа-генератор создаёт код на Go и других языках.\n```text\nsyntax = \"proto3\";\n\npackage price.v1;\n\noption go_package = \"example.com/shop/pricepb\";\n\nservice PriceService {\n  rpc GetPrice(GetPriceRequest) returns (GetPriceResponse);\n}\n\nmessage GetPriceRequest {\n  int64 product_id = 1;\n}\n\nmessage GetPriceResponse {\n  int64 kopecks = 1;\n  string currency = 2;\n}\n```\n`message` похож на структуру. Число после знака `=` — не значение, а **номер поля**. По сети идёт именно номер, имени там нет. Отсюда главные правила изменения схемы:\n- номер существующего поля нельзя менять и отдавать другому полю;\n- новое поле получает новый номер, старые программы его просто пропустят;\n- номер удалённого поля закрывают строкой `reserved 2;`.\n\nСписки пишут со словом `repeated`: `repeated string tags = 3;`.\n\n### Как числа становятся байтами\nЦелые числа protobuf записывает в формате **varint**: маленькое число занимает один байт, большое — несколько. В каждом байте 7 бит числа, а старший бит означает «дальше есть ещё байт». Младшие части идут первыми. В Go этот формат есть в стандартной библиотеке:\n```go\npackage main\n\nimport (\n\t\"encoding/binary\"\n\t\"fmt\"\n)\n\nfunc main() {\n\tfor _, n := range []uint64{5, 127, 128, 300} {\n\t\tfmt.Printf(\"%d: % x\\n\", n, binary.AppendUvarint(nil, n))\n\t}\n}\n// 5: 05\n// 127: 7f\n// 128: 80 01\n// 300: ac 02\n```\nРазберём 300. Младшие 7 бит — остаток от деления на 128, то есть 44. Продолжение есть, прибавляем 128: получается 172, или `ac`. Остаётся 300 / 128 = 2, это последний байт `02`.\n\nСообщение с ценой 300 и валютой RUB занимает всего 8 байтов: `08 ac 02 12 03 52 55 42`. Первый байт каждого поля — номер, умноженный на 8, плюс код вида данных: 0 для varint, 2 для строк. Поэтому поле 1 с числом — это `08`, поле 2 со строкой — `12` (18 в десятичной записи). За строкой сначала идёт её длина.\n\n## gRPC\n**gRPC** — способ вызывать функции другой программы. Он передаёт сообщения protobuf поверх HTTP/2. Код создают так:\n```text\ngo install google.golang.org/protobuf/cmd/protoc-gen-go@latest\ngo install google.golang.org/grpc/cmd/protoc-gen-go-grpc@latest\nprotoc --go_out=. --go_opt=paths=source_relative \\\n       --go-grpc_out=. --go-grpc_opt=paths=source_relative \\\n       pricepb/price.proto\n```\nПоявятся файлы `price.pb.go` и `price_grpc.pb.go`. Их не правят руками. Нам остаётся написать структуру с методом `GetPrice`:\n```text\ntype server struct {\n\tpricepb.UnimplementedPriceServiceServer\n\tprices map[int64]int64\n}\n\nfunc (s *server) GetPrice(ctx context.Context, req *pricepb.GetPriceRequest) (*pricepb.GetPriceResponse, error) {\n\tkopecks, ok := s.prices[req.GetProductId()]\n\tif !ok {\n\t\treturn nil, status.Errorf(codes.NotFound, \"товар %d не найден\", req.GetProductId())\n\t}\n\treturn &pricepb.GetPriceResponse{Kopecks: kopecks, Currency: \"RUB\"}, nil\n}\n\nlis, err := net.Listen(\"tcp\", \":50051\")\nsrv := grpc.NewServer()\npricepb.RegisterPriceServiceServer(srv, &server{prices: prices})\nerr = srv.Serve(lis)\n```\nВстроенная структура `Unimplemented...` нужна на будущее: если в `.proto` добавят метод, сервер всё равно соберётся, а новый метод ответит кодом `Unimplemented`.\n\nКлиент выглядит как обычный вызов функции. Срок передаётся через контекст и доходит до сервера:\n```text\nconn, err := grpc.NewClient(\"localhost:50051\",\n\tgrpc.WithTransportCredentials(insecure.NewCredentials()))\nclient := pricepb.NewPriceServiceClient(conn)\n\nctx, cancel := context.WithTimeout(context.Background(), time.Second)\ndefer cancel()\nresp, err := client.GetPrice(ctx, &pricepb.GetPriceRequest{ProductId: 7})\n```\n`insecure` отключает шифрование, это годится только для своего компьютера. В рабочей сети включают TLS.\n\n### Коды gRPC\nВместо HTTP-кодов у gRPC свои:\n- `OK` — успех; `NotFound` — нет такого объекта;\n- `InvalidArgument` — неверные данные; `AlreadyExists` — уже есть;\n- `Unauthenticated` — кто вы; `PermissionDenied` — вам нельзя;\n- `DeadlineExceeded` — вышло время; `Unavailable` — сервис недоступен;\n- `Internal` — внутренняя ошибка.\n\nПовторять запрос имеет смысл при `Unavailable`. При `InvalidArgument` повтор бесполезен: данные не станут правильными.\n\nКроме обычного вызова есть **потоки**: слово `stream` перед типом в `.proto` позволяет передавать много сообщений за один вызов.\n\n> Для браузера и внешних клиентов чаще берут REST с JSON, а gRPC — между своими сервисами.\n\n## Очереди сообщений\nПосле оплаты нужно отправить письмо. Ждать почтовый сервер при каждой покупке плохо: если он завис, зависнет и магазин. Поэтому магазин кладёт сообщение «заказ 15 оплачен» в **очередь**, а сервис писем заберёт его, когда сможет. Отправителя называют **producer**, получателя — **consumer**, а программу с очередью — **брокером**.\n\nДва популярных брокера устроены по-разному:\n- **RabbitMQ** — классическая очередь: сообщение удаляется после подтверждения;\n- **Kafka** — журнал: сообщения дописываются в конец и хранятся заданное время, а получатель помнит, до какого номера (**offset**) он дочитал.\n\nЖурнал Kafka делится на части — **partition**. Порядок гарантирован только внутри одной части. Сообщения с одинаковым ключом попадают в одну часть, поэтому ключом берут, например, номер заказа.\n\n### Подтверждение и повторы\nПолучатель сначала обрабатывает сообщение и только потом отправляет подтверждение — **ack**. Если он упал до ack, брокер отдаст сообщение снова. Такая доставка называется **at-least-once**: не менее одного раза. Ничего не потеряется, но возможны повторы.\n\nЕсли сообщение испорчено, оно будет падать бесконечно. Поэтому после нескольких попыток его перекладывают в отдельную очередь — **dead letter queue** (DLQ). Её разбирает человек.\n```go\npackage main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\ntype Message struct {\n\tID       string\n\tAttempts int\n}\n\nfunc handle(m Message) error {\n\tif m.ID == \"bad\" {\n\t\treturn errors.New(\"не разобрать\")\n\t}\n\treturn nil\n}\n\nfunc main() {\n\tqueue := []Message{{ID: \"a\"}, {ID: \"bad\"}, {ID: \"b\"}}\n\tvar dlq []string\n\tfor len(queue) > 0 {\n\t\tm := queue[0]\n\t\tqueue = queue[1:]\n\t\tm.Attempts++\n\t\terr := handle(m)\n\t\tswitch {\n\t\tcase err == nil:\n\t\t\tfmt.Println(\"готово:\", m.ID)\n\t\tcase m.Attempts < 3:\n\t\t\tqueue = append(queue, m) // вернуть в очередь\n\t\tdefault:\n\t\t\tdlq = append(dlq, m.ID)\n\t\t}\n\t}\n\tfmt.Println(\"DLQ:\", dlq)\n}\n// готово: a\n// готово: b\n// DLQ: [bad]\n```\n\n## Идемпотентность\nРаз повторы возможны, обработка должна их выдерживать. Операция **идемпотентна**, если повтор не меняет результат. «Установить статус: оплачен» — идемпотентно. «Прибавить 100 рублей» — нет: два раза дадут 200.\n\nЧтобы защитить вторую операцию, каждому сообщению дают уникальный номер, а обработанные номера запоминают:\n```go\nseen := map[string]bool{}\nbalance := 0\nfor _, id := range []string{\"m1\", \"m2\", \"m1\"} {\n\tif seen[id] {\n\t\tfmt.Println(\"повтор\", id) // повтор m1\n\t\tcontinue\n\t}\n\tbalance += 100\n\tseen[id] = true\n}\nfmt.Println(balance) // 200\n```\nВ настоящем сервисе номера лежат в таблице с уникальным ключом, и запись номера идёт **в одной транзакции** с изменением баланса. Иначе сбой между двумя действиями снова даст потерю или повтор.\n\nВ HTTP API тот же приём: клиент присылает заголовок `Idempotency-Key`. На повтор с тем же ключом сервер возвращает сохранённый ответ и не списывает деньги второй раз.\n\n## Outbox\nМагазин должен сделать два действия: сохранить заказ в базу и отправить сообщение в брокер. Общей транзакции у них нет. Упали между ними — заказ есть, а письма не будет. Поменять порядок не поможет: сообщение уйдёт, а заказ может не сохраниться.\n\nПаттерн **outbox** («исходящие») сводит всё к одной базе:\n- в одной транзакции сохраняем заказ и строку в таблицу `outbox`;\n- отдельная горутина читает неотправленные строки по порядку и шлёт их в брокер;\n- после успеха ставит строке отметку «отправлено».\n\n```text\nBEGIN;\nINSERT INTO orders (id, total) VALUES (15, 19900);\nINSERT INTO outbox (event_id, topic, payload) VALUES ('e-15', 'order.paid', '{\"id\":15}');\nCOMMIT;\n```\nЕсли горутина упала после отправки, но до отметки, сообщение уйдёт ещё раз. Поэтому outbox работает в паре с идемпотентным получателем.\n\n## Трассировка и метрики\nЗапрос прошёл через пять сервисов и занял три секунды. Где он стоял? Отвечают три вида данных:\n- **журналы** — что случилось, вы уже знаете `log/slog`;\n- **метрики** — числа во времени: сколько запросов, сколько ошибок, как долго;\n- **трассы** — путь одного запроса через все сервисы.\n\n### Трассы\nТрасса состоит из отрезков — **span**. У каждого есть имя, начало, длительность и родитель. Общий номер, **trace id**, передаётся между сервисами в заголовке `traceparent`. В Go для этого берут библиотеку OpenTelemetry:\n```text\nctx, span := tracer.Start(ctx, \"load-order\")\ndefer span.End()\n```\nРодителя библиотека находит в `ctx`. Поэтому контекст важно передавать в каждый вызов.\n\n### Метрики\nСамая известная система — **Prometheus**. Он сам приходит в сервис по адресу `/metrics` и забирает числа. Три главных вида метрик:\n- **counter** только растёт: число запросов;\n- **gauge** идёт вверх и вниз: длина очереди;\n- **histogram** считает, сколько значений попало в каждый интервал: время ответа.\n\n```text\nhttp_requests_total{method=\"GET\",status=\"200\"} 1\n```\nСреднее время обманчиво: 99 быстрых запросов скроют один очень медленный. Поэтому смотрят **процентили**. p95 = 200 мс означает, что 95% запросов уложились в 200 мс:\n```go\ntimes := []int{10, 12, 11, 900, 13, 12, 10, 11, 14, 12}\nslices.Sort(times)\nsum := 0\nfor _, t := range times {\n\tsum += t\n}\nfmt.Println(\"среднее\", sum/len(times))       // среднее 100\nfmt.Println(\"p50\", times[len(times)/2-1])    // p50 12\nfmt.Println(\"максимум\", times[len(times)-1]) // максимум 900\n```\nПочти все запросы быстрые, но среднее говорит «100». p50 честнее.\n\n> Не кладите в метки метрик номер пользователя или заказа. Каждое новое значение создаёт отдельный ряд чисел, и хранилище переполнится.\n\n## Итоги\n- Начинайте с монолита, сервисы выделяйте по настоящей причине.\n- В protobuf важны номера полей, менять их нельзя.\n- gRPC вызывает функции другого сервиса, срок передаётся через контекст.\n- Очередь развязывает сервисы, но сообщение может прийти дважды.\n- Идемпотентный получатель запоминает номера обработанных сообщений.\n- Outbox сохраняет данные и событие в одной транзакции.\n- Журналы, метрики и трассы вместе показывают, что происходит в системе.",
  "tasks": [
   {
    "q": "Полное имя метода gRPC записывают так: /пакет.Сервис/Метод. Разберите его на сервис (вместе с пакетом) и метод.\n\n\nВходные данные:\nОдна строка вида /price.v1.PriceService/GetPrice без пробелов.\n\nВыходные данные:\nДве строки: «service: » и имя сервиса, «method: » и имя метода.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tvar full string\n\tfmt.Scan(&full)\n\t// уберите первую косую черту и разделите строку по второй\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\nfunc main() {\n\tvar full string\n\tfmt.Scan(&full)\n\tservice, method, _ := strings.Cut(strings.TrimPrefix(full, \"/\"), \"/\")\n\tfmt.Println(\"service:\", service)\n\tfmt.Println(\"method:\", method)\n}",
    "method": "Сначала убираем ведущую косую черту, затем strings.Cut делит строку по первой оставшейся. Сервер gRPC находит нужную функцию именно по такому имени.",
    "tests": [
     {
      "input": "/price.v1.PriceService/GetPrice",
      "expected": "service: price.v1.PriceService\nmethod: GetPrice"
     },
     {
      "input": "/auth.Login/Check",
      "expected": "service: auth.Login\nmethod: Check"
     },
     {
      "input": "/shop.orders.v2.Orders/List",
      "expected": "service: shop.orders.v2.Orders\nmethod: List"
     }
    ]
   },
   {
    "q": "Шлюз принимает HTTP-запросы и вызывает сервисы по gRPC. Переведите код gRPC в код HTTP: OK — 200, InvalidArgument — 400, Unauthenticated — 401, PermissionDenied — 403, NotFound — 404, AlreadyExists — 409, Unavailable — 503, DeadlineExceeded — 504. Любой другой код — 500.\n\n\nВходные данные:\nПервая строка — число n (от 1 до 20). Далее n строк, в каждой одно слово — код gRPC.\n\nВыходные данные:\nn строк вида «NotFound -> 404».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tcodes := map[string]int{\n\t\t\"OK\": 200, \"InvalidArgument\": 400, \"Unauthenticated\": 401, \"PermissionDenied\": 403,\n\t\t\"NotFound\": 404, \"AlreadyExists\": 409, \"Unavailable\": 503, \"DeadlineExceeded\": 504,\n\t}\n\tvar n int\n\tfmt.Scan(&n)\n\tfor range n {\n\t\tvar name string\n\t\tfmt.Scan(&name)\n\t\tcode, ok := codes[name]\n\t\tif !ok {\n\t\t\tcode = 500\n\t\t}\n\t\tfmt.Println(name, \"->\", code)\n\t}\n}",
    "method": "Таблицу соответствий удобно хранить в map. Неизвестный код означает внутреннюю ошибку, поэтому проверяем наличие ключа и подставляем 500.",
    "tests": [
     {
      "input": "2\nOK\nNotFound",
      "expected": "OK -> 200\nNotFound -> 404"
     },
     {
      "input": "3\nUnavailable\nDataLoss\nInvalidArgument",
      "expected": "Unavailable -> 503\nDataLoss -> 500\nInvalidArgument -> 400"
     },
     {
      "input": "4\nUnauthenticated\nPermissionDenied\nDeadlineExceeded\nAlreadyExists",
      "expected": "Unauthenticated -> 401\nPermissionDenied -> 403\nDeadlineExceeded -> 504\nAlreadyExists -> 409"
     }
    ]
   },
   {
    "q": "Опишите сервис заказов в файле .proto. Типы полей и имена должны совпасть с заданием.\n\nЧто нужно написать:\n- первая строка включает синтаксис proto3, пакет называется order.v1;\n- сообщение GetOrderRequest: поле id типа int64 с номером 1;\n- сообщение Order: поле id типа int64 с номером 1, поле status типа string с номером 2, список строк items с номером 3;\n- сервис OrderService с методом GetOrder, который принимает GetOrderRequest и возвращает Order.",
    "lang": "text",
    "starter": "syntax = \"proto3\";\n\n// пакет, сообщения и сервис",
    "solution": "syntax = \"proto3\";\n\npackage order.v1;\n\nmessage GetOrderRequest {\n  int64 id = 1;\n}\n\nmessage Order {\n  int64 id = 1;\n  string status = 2;\n  repeated string items = 3;\n}\n\nservice OrderService {\n  rpc GetOrder(GetOrderRequest) returns (Order);\n}",
    "method": "Номер после знака «равно» — это номер поля внутри сообщения, в каждом сообщении нумерация своя. Список обозначает слово repeated. В сервисе перечислены методы: что принимают и что возвращают.",
    "tests": [
     {
      "check": "has(/^syntax\\s*=\\s*[\"']proto3[\"']\\s*;/m) && has(/^package\\s+order\\.v1\\s*;/m)",
      "label": "Синтаксис proto3 и пакет order.v1"
     },
     {
      "check": "((g, o) => /\\bint64\\s+id\\s*=\\s*1\\s*;/.test(g) && /\\bint64\\s+id\\s*=\\s*1\\s*;/.test(o) && /\\bstring\\s+status\\s*=\\s*2\\s*;/.test(o) && /\\brepeated\\s+string\\s+items\\s*=\\s*3\\s*;/.test(o))((code.match(/message\\s+GetOrderRequest\\s*\\{([^}]*)\\}/) || [])[1] || \"\", (code.match(/message\\s+Order\\s*\\{([^}]*)\\}/) || [])[1] || \"\")",
      "label": "Сообщения с верными полями и номерами"
     },
     {
      "check": "has(/service\\s+OrderService\\s*\\{\\s*rpc\\s+GetOrder\\s*\\(\\s*GetOrderRequest\\s*\\)\\s*returns\\s*\\(\\s*Order\\s*\\)\\s*(;|\\{\\s*\\})\\s*;?\\s*\\}/)",
      "label": "Сервис с методом GetOrder"
     }
    ]
   },
   {
    "q": "Закодируйте число в формате varint без пакета encoding/binary. Пока число не меньше 128, выводится байт «остаток от деления на 128 плюс 128», а число делится на 128. Последним выводится само оставшееся число.\n\n\nВходные данные:\nОдно целое число от 0 до 1000000000000.\n\nВыходные данные:\nБайты в шестнадцатеричном виде по две цифры, через один пробел, например: ac 02.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\nfunc main() {\n\tvar n uint64\n\tfmt.Scan(&n)\n\tvar parts []string\n\tfor n >= 128 {\n\t\tparts = append(parts, fmt.Sprintf(\"%02x\", n%128+128))\n\t\tn /= 128\n\t}\n\tparts = append(parts, fmt.Sprintf(\"%02x\", n))\n\tfmt.Println(strings.Join(parts, \" \"))\n}",
    "method": "Прибавка 128 включает старший бит: он говорит «дальше есть ещё байт». Последний байт меньше 128, у него этот бит выключен, и читающая сторона понимает, где число кончилось. Глагол %02x печатает байт двумя шестнадцатеричными цифрами.",
    "tests": [
     {
      "input": "300",
      "expected": "ac 02"
     },
     {
      "input": "127",
      "expected": "7f"
     },
     {
      "input": "16384",
      "expected": "80 80 01"
     }
    ]
   },
   {
    "q": "Сервис кошелька получает сообщения из очереди, и некоторые приходят повторно. Сделайте обработку идемпотентной: сообщение с уже известным номером не меняет баланс.\n\n\nВходные данные:\nПервая строка — число сообщений n (от 1 до 100). Далее n строк: номер сообщения (слово) и сумма (целое число от -1000 до 1000) через пробел.\n\nВыходные данные:\nДве строки: «баланс: » и итоговый баланс, «повторов: » и число пропущенных сообщений.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Wallet struct {\n\tbalance int\n\tseen    map[string]bool\n}\n\n// Apply возвращает false, если сообщение уже обработано.\nfunc (w *Wallet) Apply(id string, amount int) bool {\n\tif w.seen[id] {\n\t\treturn false\n\t}\n\tw.seen[id] = true\n\tw.balance += amount\n\treturn true\n}\n\nfunc main() {\n\tw := &Wallet{seen: map[string]bool{}}\n\tvar n, repeats int\n\tfmt.Scan(&n)\n\tfor range n {\n\t\tvar id string\n\t\tvar amount int\n\t\tfmt.Scan(&id, &amount)\n\t\tif !w.Apply(id, amount) {\n\t\t\trepeats++\n\t\t}\n\t}\n\tfmt.Println(\"баланс:\", w.balance)\n\tfmt.Println(\"повторов:\", repeats)\n}",
    "method": "Отличаем повтор по номеру, а не по сумме: два разных платежа на одинаковую сумму вполне возможны. В настоящем сервисе отметка о номере и новый баланс записываются одной транзакцией.",
    "tests": [
     {
      "input": "4\nm1 100\nm2 100\nm1 100\nm3 -50",
      "expected": "баланс: 150\nповторов: 1"
     },
     {
      "input": "2\na 10\nb -10",
      "expected": "баланс: 0\nповторов: 0"
     },
     {
      "input": "3\nx 5\nx 5\nx 7",
      "expected": "баланс: 5\nповторов: 2"
     }
    ]
   },
   {
    "q": "Журнал разделён на части. Сообщение попадает в часть с номером «сумма кодов байтов ключа, остаток от деления на число частей». Внутри части сообщения получают offset: 0, 1, 2 и так далее. Покажите, куда попало каждое сообщение.\n\n\nВходные данные:\nПервая строка — число частей p (от 1 до 10) и число сообщений n (от 1 до 50) через пробел. Далее n строк, в каждой ключ из латинских букв и цифр.\n\nВыходные данные:\nn строк вида «a1: partition 2, offset 0» в порядке ввода.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\nfunc partition(key string, parts int) int {\n\tsum := 0\n\tfor i := range len(key) {\n\t\tsum += int(key[i])\n\t}\n\treturn sum % parts\n}\n\nfunc main() {\n\tvar p, n int\n\tfmt.Scan(&p, &n)\n\tnext := make([]int, p)\n\tfor range n {\n\t\tvar key string\n\t\tfmt.Scan(&key)\n\t\ti := partition(key, p)\n\t\tfmt.Printf(\"%s: partition %d, offset %d\\n\", key, i, next[i])\n\t\tnext[i]++\n\t}\n}",
    "method": "Одинаковые ключи всегда дают одну часть, значит, события одного заказа не обгонят друг друга. Срез next хранит следующий свободный offset каждой части. Настоящая Kafka использует другую хеш-функцию, но идея та же.",
    "tests": [
     {
      "input": "3 4\na\nb\na\nd",
      "expected": "a: partition 1, offset 0\nb: partition 2, offset 0\na: partition 1, offset 1\nd: partition 1, offset 2"
     },
     {
      "input": "1 2\nx\ny",
      "expected": "x: partition 0, offset 0\ny: partition 0, offset 1"
     },
     {
      "input": "2 3\na1\nb1\na1",
      "expected": "a1: partition 0, offset 0\nb1: partition 1, offset 0\na1: partition 0, offset 1"
     }
    ]
   },
   {
    "q": "Смоделируйте получателя с повторами. Каждое сообщение завершается ошибкой заданное число раз, затем обрабатывается. Сообщение берут из начала очереди. После неудачи его ставят в конец. Если неудачных попыток стало столько же, сколько разрешено, сообщение уходит в DLQ.\n\n\nВходные данные:\nПервая строка — число сообщений n (от 1 до 20) и разрешённое число попыток m (от 1 до 5). Далее n строк: имя (слово) и сколько раз обработка завершится ошибкой (от 0 до 10).\n\nВыходные данные:\nПо строке на каждое событие: «ok имя (попытка k)» или «dlq имя». Неудачи, после которых сообщение вернулось в очередь, не печатаются.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Message struct {\n\tname     string\n\tfails    int\n\tattempts int\n}\n\nfunc main() {\n\tvar n, limit int\n\tfmt.Scan(&n, &limit)\n\tqueue := make([]Message, n)\n\tfor i := range queue {\n\t\tfmt.Scan(&queue[i].name, &queue[i].fails)\n\t}\n\tfor len(queue) > 0 {\n\t\tm := queue[0]\n\t\tqueue = queue[1:]\n\t\tm.attempts++\n\t\tswitch {\n\t\tcase m.attempts > m.fails:\n\t\t\tfmt.Printf(\"ok %s (попытка %d)\\n\", m.name, m.attempts)\n\t\tcase m.attempts < limit:\n\t\t\tqueue = append(queue, m)\n\t\tdefault:\n\t\t\tfmt.Println(\"dlq\", m.name)\n\t\t}\n\t}\n}",
    "method": "Попытка удачна, когда её номер больше числа запланированных ошибок. Переменная m — копия, поэтому в конец очереди добавляем именно её, уже с увеличенным счётчиком. DLQ не даёт испорченному сообщению крутиться бесконечно.",
    "tests": [
     {
      "input": "3 3\na 0\nb 1\nc 5",
      "expected": "ok a (попытка 1)\nok b (попытка 2)\ndlq c"
     },
     {
      "input": "2 1\nx 1\ny 0",
      "expected": "dlq x\nok y (попытка 1)"
     },
     {
      "input": "2 4\np 3\nq 2",
      "expected": "ok q (попытка 3)\nok p (попытка 4)"
     }
    ]
   },
   {
    "q": "Смоделируйте outbox. Команда «order id» сохраняет заказ и его событие. Команда «relay» отправляет неотправленные события по порядку. Команда «down» выключает брокер, «up» включает. Если брокер выключен, relay сообщает об этом, и события остаются в таблице.\n\n\nВходные данные:\nСтроки до конца ввода (не больше 100), в каждой одна из команд: order и целое число, relay, down, up.\n\nВыходные данные:\nНа каждую команду relay: строка «sent: » и номера отправленных заказов через пробел; если отправлять нечего — «nothing»; если есть что отправить, но брокер выключен, — «broker down, waiting: » и число ожидающих событий.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\ntype Event struct {\n\torder int\n\tsent  bool\n}\n\nfunc main() {\n\tvar outbox []Event\n\tup := true\n\tvar cmd string\n\tfor {\n\t\tif _, err := fmt.Scan(&cmd); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tswitch cmd {\n\t\tcase \"order\":\n\t\t\tvar id int\n\t\t\tfmt.Scan(&id)\n\t\t\toutbox = append(outbox, Event{order: id})\n\t\tcase \"down\":\n\t\t\tup = false\n\t\tcase \"up\":\n\t\t\tup = true\n\t\tcase \"relay\":\n\t\t\tvar ids []string\n\t\t\tfor i := range outbox {\n\t\t\t\tif outbox[i].sent {\n\t\t\t\t\tcontinue\n\t\t\t\t}\n\t\t\t\tids = append(ids, fmt.Sprint(outbox[i].order))\n\t\t\t\tif up {\n\t\t\t\t\toutbox[i].sent = true\n\t\t\t\t}\n\t\t\t}\n\t\t\tswitch {\n\t\t\tcase len(ids) == 0:\n\t\t\t\tfmt.Println(\"nothing\")\n\t\t\tcase up:\n\t\t\t\tfmt.Println(\"sent:\", strings.Join(ids, \" \"))\n\t\t\tdefault:\n\t\t\t\tfmt.Println(\"broker down, waiting:\", len(ids))\n\t\t\t}\n\t\t}\n\t}\n}",
    "method": "Событие не удаляется и не теряется: отметка sent ставится только после удачной отправки. Пока брокер выключен, заказы принимаются как обычно, а после включения всё уходит в исходном порядке. Меняем элемент по индексу outbox[i], потому что переменная цикла была бы копией.",
    "tests": [
     {
      "input": "order 1\norder 2\nrelay\nrelay",
      "expected": "sent: 1 2\nnothing"
     },
     {
      "input": "order 5\ndown\norder 6\nrelay\nup\nrelay",
      "expected": "broker down, waiting: 2\nsent: 5 6"
     },
     {
      "input": "relay\ndown\nrelay\norder 3\nrelay\nup\norder 4\nrelay",
      "expected": "nothing\nnothing\nbroker down, waiting: 1\nsent: 3 4"
     }
    ]
   },
   {
    "q": "Сервис собирает время ответов. Посчитайте гистограмму в стиле Prometheus и процентиль p95. Границы интервалов: 50, 100, 250, 500 мс. Гистограмма накопительная: счётчик «le 100» включает все ответы не дольше 100 мс, а «le +Inf» — все ответы. Процентиль p95 — элемент отсортированного списка с номером, равным 0.95·n с округлением вверх (номера с единицы).\n\n\nВходные данные:\nПервая строка — число ответов n (от 1 до 1000). Вторая строка — n целых чисел через пробел, время в миллисекундах (от 0 до 10000).\n\nВыходные данные:\nШесть строк: «le 50: k», «le 100: k», «le 250: k», «le 500: k», «le +Inf: k» и «p95: t».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"slices\"\n)\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\ttimes := make([]int, n)\n\tfor i := range times {\n\t\tfmt.Scan(&times[i])\n\t}\n\tfor _, limit := range []int{50, 100, 250, 500} {\n\t\tcount := 0\n\t\tfor _, t := range times {\n\t\t\tif t <= limit {\n\t\t\t\tcount++\n\t\t\t}\n\t\t}\n\t\tfmt.Printf(\"le %d: %d\\n\", limit, count)\n\t}\n\tfmt.Printf(\"le +Inf: %d\\n\", n)\n\tslices.Sort(times)\n\trank := (95*n + 99) / 100\n\tfmt.Printf(\"p95: %d\\n\", times[rank-1])\n}",
    "method": "Накопительные счётчики удобны: чтобы узнать долю ответов не дольше 250 мс, достаточно разделить одно число на другое. Округление вверх сделано в целых числах: прибавляем 99 перед делением на 100. Так не мешает неточность дробей.",
    "tests": [
     {
      "input": "5\n10 60 120 300 900",
      "expected": "le 50: 1\nle 100: 2\nle 250: 3\nle 500: 4\nle +Inf: 5\np95: 900"
     },
     {
      "input": "20\n1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 400 5000",
      "expected": "le 50: 18\nle 100: 18\nle 250: 18\nle 500: 19\nle +Inf: 20\np95: 400"
     },
     {
      "input": "1\n50",
      "expected": "le 50: 1\nle 100: 1\nle 250: 1\nle 500: 1\nle +Inf: 1\np95: 50"
     }
    ]
   },
   {
    "q": "Постройте дерево трассы. У каждого отрезка есть номер, номер родителя (0 — корень), имя и длительность. Для каждого отрезка посчитайте и собственное время: длительность минус сумма длительностей прямых детей. Дети выполняются по очереди, поэтому собственное время не бывает отрицательным.\n\n\nВходные данные:\nПервая строка — число отрезков n (от 1 до 50). Далее n строк: номер (от 1), номер родителя, имя (слово), длительность в мс. Корень ровно один, номера уникальны. Родитель может идти позже ребёнка.\n\nВыходные данные:\nДерево: каждый отрезок на своей строке вида «имя 120ms (own 20ms)», отступ — два пробела на уровень. Дети одного родителя идут в порядке ввода. Последняя строка — «slowest: » и имя отрезка с самым большим собственным временем (при равенстве — первый в порядке печати).",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\ntype Span struct {\n\tid   int\n\tname string\n\tms   int\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tchildren := map[int][]Span{}\n\tfor range n {\n\t\tvar s Span\n\t\tvar parent int\n\t\tfmt.Scan(&s.id, &parent, &s.name, &s.ms)\n\t\tchildren[parent] = append(children[parent], s)\n\t}\n\tbest, slowest := -1, \"\"\n\tvar show func(s Span, depth int)\n\tshow = func(s Span, depth int) {\n\t\town := s.ms\n\t\tfor _, c := range children[s.id] {\n\t\t\town -= c.ms\n\t\t}\n\t\tif own > best {\n\t\t\tbest, slowest = own, s.name\n\t\t}\n\t\tfmt.Printf(\"%s%s %dms (own %dms)\\n\", strings.Repeat(\"  \", depth), s.name, s.ms, own)\n\t\tfor _, c := range children[s.id] {\n\t\t\tshow(c, depth+1)\n\t\t}\n\t}\n\tshow(children[0][0], 0)\n\tfmt.Println(\"slowest:\", slowest)\n}",
    "method": "Собираем детей каждого родителя в map, тогда порядок строк во вводе неважен. Рекурсивная функция печатает отрезок и спускается к детям. Общая длительность корня всегда самая большая, поэтому узкое место ищут по собственному времени.",
    "tests": [
     {
      "input": "4\n1 0 checkout 300\n2 1 auth 20\n3 1 payment 250\n4 3 bank 200",
      "expected": "checkout 300ms (own 30ms)\n  auth 20ms (own 20ms)\n  payment 250ms (own 50ms)\n    bank 200ms (own 200ms)\nslowest: bank"
     },
     {
      "input": "1\n7 0 ping 5",
      "expected": "ping 5ms (own 5ms)\nslowest: ping"
     },
     {
      "input": "3\n2 1 db 10\n1 0 list 100\n3 1 cache 5",
      "expected": "list 100ms (own 85ms)\n  db 10ms (own 10ms)\n  cache 5ms (own 5ms)\nslowest: list"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что означает число в строке «string currency = 2;» файла .proto?",
    "o": [
     "Номер поля в сообщении",
     "Значение по умолчанию",
     "Наибольшую длину строки",
     "Версию сообщения"
    ],
    "a": 0,
    "e": "По сети передаётся номер поля, а не его имя. Поэтому номера нельзя менять."
   },
   {
    "q": "Поле удалили из сообщения protobuf. Что сделать с его номером?",
    "o": [
     "Закрыть словом reserved",
     "Сразу отдать новому полю",
     "Сдвинуть остальные номера",
     "Заменить его нулём"
    ],
    "a": 0,
    "e": "Старые программы ещё могут присылать этот номер со старым смыслом."
   },
   {
    "q": "Какая доставка получается, если ack отправляют после обработки?",
    "o": [
     "Не более одного раза",
     "Ровно один раз",
     "Без всяких гарантий",
     "Не менее одного раза"
    ],
    "a": 3,
    "e": "При падении до ack сообщение придёт снова: потерь нет, но повторы возможны."
   },
   {
    "q": "Какая операция идемпотентна?",
    "o": [
     "Прибавить к балансу 100",
     "Отправить ещё одно письмо",
     "Установить статус «оплачен»",
     "Увеличить счётчик на 1"
    ],
    "a": 2,
    "e": "Повторная установка того же статуса ничего не меняет."
   },
   {
    "q": "Какую проблему решает outbox?",
    "o": [
     "Медленное чтение из базы данных",
     "Сбой между записью в базу и отправкой события",
     "Слишком большой размер сообщений",
     "Нехватку памяти на сервере брокера"
    ],
    "a": 1,
    "e": "Заказ и событие сохраняются одной транзакцией, а отправка идёт отдельно."
   },
   {
    "q": "Где в Kafka гарантирован порядок сообщений?",
    "o": [
     "Внутри одной части (partition)",
     "Во всех частях сразу",
     "Между всеми получателями",
     "Порядок не гарантирован нигде"
    ],
    "a": 0,
    "e": "Сообщения с одинаковым ключом попадают в одну часть и не обгоняют друг друга."
   },
   {
    "q": "При каком коде gRPC повтор запроса имеет смысл?",
    "o": [
     "Unavailable",
     "InvalidArgument",
     "PermissionDenied",
     "NotFound"
    ],
    "a": 0,
    "e": "Сервис недоступен временно. Остальные ошибки повтор не исправит."
   },
   {
    "q": "Зачем нужна dead letter queue?",
    "o": [
     "Отложить сообщения, которые не удаётся обработать",
     "Ускорить важные сообщения",
     "Хранить успешные сообщения",
     "Сжать старые сообщения"
    ],
    "a": 0,
    "e": "После нескольких неудач сообщение откладывают, чтобы оно не мешало остальным."
   },
   {
    "q": "Какой вид метрики подходит для текущей длины очереди?",
    "o": [
     "counter",
     "histogram",
     "span",
     "gauge"
    ],
    "a": 3,
    "e": "Длина очереди растёт и падает, а counter умеет только расти."
   },
   {
    "q": "Сервис ответил за 10 мс 99 раз и за 10 секунд один раз. Почему среднее плохо описывает картину?",
    "o": [
     "Один медленный ответ искажает всю оценку",
     "Среднее нельзя считать в миллисекундах",
     "Среднее всегда равно p50",
     "Prometheus не хранит такие числа"
    ],
    "a": 0,
    "e": "Среднее около 110 мс, хотя такого ответа не было ни разу. Процентили нагляднее."
   }
  ]
 }
]);
