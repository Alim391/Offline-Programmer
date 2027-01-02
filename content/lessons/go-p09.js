addLessons("go", [
 {
  "id": "go-7-2",
  "body": "## Постановка задачи\nСоберём программу, в которой встретится почти всё из курса. Сервис коротких ссылок превращает длинный адрес в короткий: `https://go.dev/doc/effective_go` становится `http://localhost:8080/g8`. Человек открывает короткую ссылку, сервис находит длинную и перенаправляет на неё.\n\nПрежде чем писать код, договоримся, что должно уметь первое издание:\n- создать ссылку по длинному адресу;\n- создать ссылку со своим именем, если оно свободно;\n- открыть ссылку и посчитать переход;\n- показать число переходов;\n- выдержать много запросов одновременно.\n\nИ чего пока не будет: входа пользователей, красивой страницы, удаления. Такой список спасает от бесконечной работы.\n\nРазделим программу на слои, как в уроке об архитектуре:\n- **хранилище** помнит ссылки и ничего не знает о правилах;\n- **сервис** проверяет адреса и придумывает коды;\n- **обработчики** переводят запросы пользователя в вызовы сервиса.\n\nВ проекте это отдельные файлы: `store.go`, `service.go`, `http.go`, `main.go`. В задачах этого урока вы напишете те же части по шагам, а в последней соберёте их вместе.\n\n## Шаг 1. Хранилище\nНачнём с данных и ошибок. Ошибки объявляем заранее, чтобы обработчики могли отличать их через `errors.Is`.\n```go\npackage main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n\t\"sync\"\n)\n\nvar (\n\tErrNotFound = errors.New(\"ссылка не найдена\")\n\tErrExists   = errors.New(\"код уже занят\")\n)\n\ntype Link struct {\n\tCode   string\n\tURL    string\n\tClicks int\n}\n\ntype MemoryStore struct {\n\tmu     sync.Mutex\n\tlastID int\n\tlinks  map[string]Link\n}\n\nfunc NewMemoryStore() *MemoryStore {\n\treturn &MemoryStore{lastID: 999, links: map[string]Link{}}\n}\n\nfunc (s *MemoryStore) NextID() int {\n\ts.mu.Lock()\n\tdefer s.mu.Unlock()\n\ts.lastID++\n\treturn s.lastID\n}\n\nfunc (s *MemoryStore) Save(l Link) error {\n\ts.mu.Lock()\n\tdefer s.mu.Unlock()\n\tif _, ok := s.links[l.Code]; ok {\n\t\treturn ErrExists\n\t}\n\ts.links[l.Code] = l\n\treturn nil\n}\n\nfunc (s *MemoryStore) Click(code string) (Link, error) {\n\ts.mu.Lock()\n\tdefer s.mu.Unlock()\n\tl, ok := s.links[code]\n\tif !ok {\n\t\treturn Link{}, ErrNotFound\n\t}\n\tl.Clicks++\n\ts.links[code] = l\n\treturn l, nil\n}\n\nfunc main() {\n\ts := NewMemoryStore()\n\tfmt.Println(s.NextID())                                      // 1000\n\tfmt.Println(s.Save(Link{Code: \"go\", URL: \"https://go.dev\"})) // <nil>\n\tfmt.Println(s.Save(Link{Code: \"go\", URL: \"https://a.b\"}))    // код уже занят\n\tl, err := s.Click(\"go\")\n\tfmt.Println(l.URL, l.Clicks, err) // https://go.dev 1 <nil>\n\t_, err = s.Click(\"x\")\n\tfmt.Println(err) // ссылка не найдена\n}\n```\nСервис будет зависеть не от `MemoryStore`, а от интерфейса. Тогда позже можно подставить хранилище на PostgreSQL, не меняя правил:\n```text\ntype Store interface {\n\tNextID() int\n\tSave(l Link) error\n\tGet(code string) (Link, error)\n\tClick(code string) (Link, error)\n}\n```\n\n## Шаг 2. Генерация кода ссылки\nКаждая ссылка получает номер: 1000, 1001, 1002. Чтобы код был коротким, запишем номер не десятью цифрами, а 62 знаками: цифры, маленькие и большие буквы. Это система счисления с основанием 62.\n```go\npackage main\n\nimport (\n\t\"fmt\"\n\t\"slices\"\n)\n\nconst alphabet = \"0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ\"\n\nfunc encode(id int) string {\n\tif id == 0 {\n\t\treturn \"0\"\n\t}\n\tvar b []byte\n\tfor id > 0 {\n\t\tb = append(b, alphabet[id%62])\n\t\tid /= 62\n\t}\n\tslices.Reverse(b)\n\treturn string(b)\n}\n\nfunc main() {\n\tfmt.Println(encode(61), encode(62), encode(1000)) // Z 10 g8\n\tfmt.Println(encode(3_000_000_000))                // 3h1H2M\n}\n```\nОстаток от деления даёт последнюю цифру, деление убирает её. Цифры получаются с конца, поэтому в завершение срез переворачиваем. Шести знаков хватает на 56 миллиардов ссылок.\n\nУ этого способа есть особенность: коды идут подряд, и чужие ссылки легко перебрать. Если ссылки не для всех, берут случайный код из `crypto/rand` и при совпадении создают новый. Обычный `math/rand` для секретов не годится: его числа можно предсказать.\n\n## Шаг 3. Правила сервиса\nАдрес присылает пользователь, поэтому ему нельзя верить. Разрешим только `http` и `https`: адрес вида `javascript:...` выполнил бы чужой код в браузере. Разбирать адрес руками не нужно, для этого есть `net/url`:\n```go\npackage main\n\nimport (\n\t\"fmt\"\n\t\"net/url\"\n)\n\nfunc main() {\n\tfor _, raw := range []string{\"https://Go.dev:443/doc?x=1\", \"ftp://a.b/c\", \"привет\"} {\n\t\tu, err := url.Parse(raw)\n\t\tfmt.Printf(\"%v %q %q %q\\n\", err, u.Scheme, u.Hostname(), u.Port())\n\t}\n\t// <nil> \"https\" \"Go.dev\" \"443\"\n\t// <nil> \"ftp\" \"a.b\" \"\"\n\t// <nil> \"\" \"\" \"\"\n}\n```\n`url.Parse` почти никогда не возвращает ошибку, поэтому схему и имя сервера проверяем сами.\n```text\ntype Service struct {\n\tstore Store\n}\n\nfunc (s *Service) Shorten(raw, alias string) (Link, error) {\n\tu, err := url.Parse(raw)\n\tif err != nil || (u.Scheme != \"http\" && u.Scheme != \"https\") || u.Host == \"\" {\n\t\treturn Link{}, fmt.Errorf(\"%w: %q\", ErrBadURL, raw)\n\t}\n\tif alias != \"\" {\n\t\tl := Link{Code: alias, URL: raw}\n\t\treturn l, s.store.Save(l)\n\t}\n\tfor {\n\t\tl := Link{Code: encode(s.store.NextID()), URL: raw}\n\t\terr := s.store.Save(l)\n\t\tif !errors.Is(err, ErrExists) {\n\t\t\treturn l, err\n\t\t}\n\t}\n}\n```\nЗачем цикл? Кто-то мог занять имя `g8` вручную, а потом до него дошёл счётчик. Тогда берём следующий номер.\n\n## Шаг 4. Обработчики\nНачните с простого обработчика текстовых команд: его можно проверить без сети. Функция получает строку и возвращает ответ, поэтому её удобно тестировать:\n```text\nfunc handle(s *Service, line string) string {\n\tf := strings.Fields(line)\n\tswitch {\n\tcase len(f) == 2 && f[0] == \"add\":\n\t\tl, err := s.Shorten(f[1], \"\")\n\t\tif err != nil {\n\t\t\treturn \"ошибка: \" + err.Error()\n\t\t}\n\t\treturn l.Code\n\tcase len(f) == 2 && f[0] == \"open\":\n\t\tl, err := s.store.Click(f[1])\n\t\tif err != nil {\n\t\t\treturn \"ошибка: \" + err.Error()\n\t\t}\n\t\treturn l.URL\n\t}\n\treturn \"непонятная команда\"\n}\n```\nHTTP-обработчик делает то же самое, только вход и выход другие. Сервис и хранилище не меняются — в этом и польза слоёв.\n```text\nmux.HandleFunc(\"GET /{code}\", func(w http.ResponseWriter, r *http.Request) {\n\tl, err := s.store.Click(r.PathValue(\"code\"))\n\tif err != nil {\n\t\tfail(w, err)\n\t\treturn\n\t}\n\thttp.Redirect(w, r, l.URL, http.StatusFound)\n})\n\nfunc fail(w http.ResponseWriter, err error) {\n\tcode := http.StatusInternalServerError\n\tswitch {\n\tcase errors.Is(err, ErrBadURL):\n\t\tcode = http.StatusBadRequest\n\tcase errors.Is(err, ErrNotFound):\n\t\tcode = http.StatusNotFound\n\tcase errors.Is(err, ErrExists):\n\t\tcode = http.StatusConflict\n\t}\n\thttp.Error(w, err.Error(), code)\n}\n```\nПеревод ошибок в коды живёт в одном месте. Код ответа 302 (`StatusFound`) выбран не случайно: 301 браузер запомнит навсегда, и следующие переходы мы не посчитаем.\n\nСоздание ссылки — `POST /api/links` с телом `{\"url\":\"...\",\"alias\":\"...\"}` и ответом 201. Тело ограничьте через `http.MaxBytesReader`, чтобы никто не прислал гигабайт.\n\n## Шаг 5. Конкурентная безопасность\n`net/http` запускает каждый запрос в своей горутине. Поэтому любое обращение к словарю закрыто мьютексом. Обратите внимание: проверка «код свободен» и запись стоят **под одной блокировкой**. Разделите их на методы `Exists` и `Save` — и между вызовами другой запрос успеет занять тот же код.\n\nПо той же причине счётчик увеличивает само хранилище методом `Click`. Если читать ссылку, прибавлять и сохранять снаружи, часть переходов потеряется. В SQL то же правило выглядит так:\n```text\nUPDATE links SET clicks = clicks + 1 WHERE code = $1 RETURNING url;\n```\nА занятый код в базе ловит уникальный ключ, а не предварительный SELECT.\n\n## Шаг 6. Тесты и запуск\nПравила проверяют табличными тестами, обработчики — через `httptest`:\n```text\nfunc TestRedirect(t *testing.T) {\n\th := routes(&Service{store: NewMemoryStore()})\n\n\tw := httptest.NewRecorder()\n\tbody := strings.NewReader(`{\"url\":\"https://go.dev\",\"alias\":\"go\"}`)\n\th.ServeHTTP(w, httptest.NewRequest(\"POST\", \"/api/links\", body))\n\tif w.Code != http.StatusCreated {\n\t\tt.Fatalf(\"код %d, тело %s\", w.Code, w.Body)\n\t}\n\n\tw = httptest.NewRecorder()\n\th.ServeHTTP(w, httptest.NewRequest(\"GET\", \"/go\", nil))\n\tif w.Code != http.StatusFound || w.Header().Get(\"Location\") != \"https://go.dev\" {\n\t\tt.Errorf(\"код %d, адрес %q\", w.Code, w.Header().Get(\"Location\"))\n\t}\n}\n```\nЗапускайте их так, чтобы работал и детектор гонок: `go test -race ./...`.\n\nФункция `main` только соединяет части и правильно останавливает сервер:\n```text\nsrv := &http.Server{\n\tAddr:              \":8080\",\n\tHandler:           routes(&Service{store: NewMemoryStore()}),\n\tReadHeaderTimeout: 5 * time.Second,\n}\nctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)\ndefer stop()\ngo func() {\n\tif err := srv.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {\n\t\tslog.Error(\"сервер упал\", \"err\", err)\n\t\tstop()\n\t}\n}()\n<-ctx.Done()\ntimeout, cancel := context.WithTimeout(context.Background(), 10*time.Second)\ndefer cancel()\nsrv.Shutdown(timeout)\n```\nПроверка в терминале:\n```text\n$ curl -d '{\"url\":\"https://go.dev/doc\"}' localhost:8080/api/links\n{\"code\":\"g8\",\"url\":\"https://go.dev/doc\",\"clicks\":0}\n$ curl -i localhost:8080/g8\nHTTP/1.1 302 Found\nLocation: https://go.dev/doc\n```\n\n## Куда развивать дальше\n- PostgreSQL вместо памяти: после перезапуска ссылки сохранятся.\n- Срок жизни ссылки и ограничение числа запросов — их вы сделаете в задачах.\n- Dockerfile и CI из урока о сборке.\n- Метрики: сколько ссылок создано, как долго идёт ответ.\n- Запись переходов пачками, если их тысячи в секунду.\n\n> Выложите проект на GitHub с понятным README: что умеет, как запустить, какие решения приняты. Один законченный проект говорит о вас больше десяти начатых.\n\n## Итоги\n- Сначала список возможностей, потом код.\n- Слои: хранилище, сервис, обработчики. Связаны через интерфейс.\n- Данные пользователя проверяются на входе.\n- Проверка и запись должны быть под одной блокировкой.\n- Ошибки переводятся в коды ответа в одном месте.\n- Тесты с `-race` и корректная остановка — часть готового сервиса.",
  "tasks": [
   {
    "q": "Шаг 1. Напишите генератор кодов: функцию encode, которая записывает номер в системе с основанием 62, и обратную функцию decode. Знаки по порядку: цифры 0-9, затем a-z, затем A-Z.\n\n\nВходные данные:\nСтроки до конца ввода (от 1 до 20): «encode число» (от 0 до 1000000000000) или «decode код» (от 1 до 8 знаков).\n\nВыходные данные:\nНа каждую строку результат. Если в коде есть посторонний знак, выведите «bad code».",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\nconst alphabet = \"0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ\"\n\nfunc encode(id int) string {\n\treturn \"\" // допишите\n}\n\nfunc decode(code string) (int, bool) {\n\treturn 0, false // допишите\n}\n\nfunc main() {\n\tvar cmd, arg string\n\tfor {\n\t\tif _, err := fmt.Scan(&cmd, &arg); err != nil {\n\t\t\tbreak\n\t\t}\n\t\t// выполните команду\n\t}\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"slices\"\n\t\"strconv\"\n\t\"strings\"\n)\n\nconst alphabet = \"0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ\"\n\nfunc encode(id int) string {\n\tif id == 0 {\n\t\treturn \"0\"\n\t}\n\tvar b []byte\n\tfor id > 0 {\n\t\tb = append(b, alphabet[id%62])\n\t\tid /= 62\n\t}\n\tslices.Reverse(b)\n\treturn string(b)\n}\n\nfunc decode(code string) (int, bool) {\n\tid := 0\n\tfor i := range len(code) {\n\t\tdigit := strings.IndexByte(alphabet, code[i])\n\t\tif digit < 0 {\n\t\t\treturn 0, false\n\t\t}\n\t\tid = id*62 + digit\n\t}\n\treturn id, true\n}\n\nfunc main() {\n\tvar cmd, arg string\n\tfor {\n\t\tif _, err := fmt.Scan(&cmd, &arg); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tif cmd == \"encode\" {\n\t\t\tid, _ := strconv.Atoi(arg)\n\t\t\tfmt.Println(encode(id))\n\t\t} else if id, ok := decode(arg); ok {\n\t\t\tfmt.Println(id)\n\t\t} else {\n\t\t\tfmt.Println(\"bad code\")\n\t\t}\n\t}\n}",
    "method": "При записи делим на 62 и собираем остатки с конца. При чтении идём слева направо: умножаем накопленное на 62 и прибавляем новую цифру. Ноль — особый случай: цикл для него не выполнится ни разу, и строка осталась бы пустой.",
    "tests": [
     {
      "input": "encode 1000\ndecode g8",
      "expected": "g8\n1000"
     },
     {
      "input": "encode 0\nencode 61\nencode 62\ndecode a-b",
      "expected": "0\nZ\n10\nbad code"
     },
     {
      "input": "decode ZZ\nencode 3844",
      "expected": "3843\n100"
     }
    ]
   },
   {
    "q": "Шаг 2. Проверьте и приведите адрес к одному виду, чтобы одинаковые адреса не сохранялись дважды. Схема и имя сервера пишутся маленькими буквами, стандартный порт (80 для http, 443 для https) убирается, часть после # отбрасывается. Схему url.Parse сам переводит в маленькие буквы.\n\n\nВходные данные:\nОдна строка — адрес без пробелов.\n\nВыходные данные:\nИсправленный адрес. Если схема не http и не https — «bad scheme». Если нет имени сервера — «no host». Схема проверяется первой.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"net/url\"\n)\n\nfunc main() {\n\tvar raw string\n\tfmt.Scan(&raw)\n\tu, err := url.Parse(raw)\n\tif err != nil {\n\t\tfmt.Println(\"bad scheme\")\n\t\treturn\n\t}\n\t// проверьте u.Scheme и u.Hostname(), исправьте u.Host и u.Fragment\n\tfmt.Println(u.String())\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"net/url\"\n\t\"strings\"\n)\n\nfunc main() {\n\tvar raw string\n\tfmt.Scan(&raw)\n\tu, err := url.Parse(raw)\n\tif err != nil || u.Scheme != \"http\" && u.Scheme != \"https\" {\n\t\tfmt.Println(\"bad scheme\")\n\t\treturn\n\t}\n\tif u.Hostname() == \"\" {\n\t\tfmt.Println(\"no host\")\n\t\treturn\n\t}\n\tu.Host = strings.ToLower(u.Host)\n\tif u.Scheme == \"http\" {\n\t\tu.Host = strings.TrimSuffix(u.Host, \":80\")\n\t} else {\n\t\tu.Host = strings.TrimSuffix(u.Host, \":443\")\n\t}\n\tu.Fragment = \"\"\n\tfmt.Println(u.String())\n}",
    "method": "Разбором занимается net/url, мы меняем поля структуры и собираем адрес обратно методом String. Путь трогать нельзя: в нём большие и маленькие буквы различаются. Проверка схемы защищает пользователей от ссылок вида javascript:.",
    "tests": [
     {
      "input": "HTTPS://Go.Dev:443/Doc?x=1#top",
      "expected": "https://go.dev/Doc?x=1"
     },
     {
      "input": "javascript:alert(1)",
      "expected": "bad scheme"
     },
     {
      "input": "http:///path",
      "expected": "no host"
     }
    ]
   },
   {
    "q": "Шаг 3. Проверьте имя, которое пользователь выбрал для ссылки. Правила по порядку: длина от 3 до 20 знаков; только латинские буквы, цифры, дефис и подчёркивание; имя не начинается с дефиса; имя не зарезервировано. Зарезервированы api, admin и stats в любом сочетании больших и маленьких букв.\n\n\nВходные данные:\nПервая строка — число имён n (от 1 до 20). Далее n слов по одному в строке.\n\nВыходные данные:\nНа каждое имя «ok» или первое нарушенное правило: «length», «symbol», «dash», «reserved».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n\t\"unicode/utf8\"\n)\n\nfunc check(alias string) string {\n\tif n := utf8.RuneCountInString(alias); n < 3 || n > 20 {\n\t\treturn \"length\"\n\t}\n\tfor _, r := range alias {\n\t\tletter := r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z'\n\t\tdigit := r >= '0' && r <= '9'\n\t\tif !letter && !digit && r != '-' && r != '_' {\n\t\t\treturn \"symbol\"\n\t\t}\n\t}\n\tif alias[0] == '-' {\n\t\treturn \"dash\"\n\t}\n\tswitch strings.ToLower(alias) {\n\tcase \"api\", \"admin\", \"stats\":\n\t\treturn \"reserved\"\n\t}\n\treturn \"ok\"\n}\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tfor range n {\n\t\tvar alias string\n\t\tfmt.Scan(&alias)\n\t\tfmt.Println(check(alias))\n\t}\n}",
    "method": "Имя api заняло бы адрес, который нужен самому сервису. Проверка разрешает известные знаки, а не запрещает плохие: список плохих всегда неполный. unicode.IsLetter здесь не подходит, он пропустил бы и русские буквы.",
    "tests": [
     {
      "input": "4\ngo-docs\nab\nAdmin\n-x1",
      "expected": "ok\nlength\nreserved\ndash"
     },
     {
      "input": "2\nпривет\na/b/c",
      "expected": "symbol\nsymbol"
     },
     {
      "input": "3\napi2\n____\nabcdefghijklmnopqrstu",
      "expected": "ok\nok\nlength"
     }
    ]
   },
   {
    "q": "Шаг 4. Напишите хранилище MemoryStore с методами Save, Click и Delete и двумя ошибками: ErrNotFound и ErrExists. Функция status переводит ошибку в код ответа через errors.Is: нет ошибки — 200, ErrNotFound — 404, ErrExists — 409.\n\n\nВходные данные:\nСтроки до конца ввода (от 1 до 100): «save код адрес», «click код» или «delete код».\n\nВыходные данные:\nНа каждую строку код ответа. После удачного click через пробел добавьте адрес и число переходов.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nvar (\n\tErrNotFound = errors.New(\"не найдено\")\n\tErrExists   = errors.New(\"уже есть\")\n)\n\ntype Link struct {\n\tURL    string\n\tClicks int\n}\n\ntype MemoryStore struct {\n\tlinks map[string]Link\n}\n\n// методы Save, Click, Delete\n\nfunc status(err error) int {\n\treturn 200 // допишите\n}\n\nfunc main() {\n\ts := &MemoryStore{links: map[string]Link{}}\n\tfmt.Println(len(s.links), status(nil))\n}",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nvar (\n\tErrNotFound = errors.New(\"не найдено\")\n\tErrExists   = errors.New(\"уже есть\")\n)\n\ntype Link struct {\n\tURL    string\n\tClicks int\n}\n\ntype MemoryStore struct {\n\tlinks map[string]Link\n}\n\nfunc (s *MemoryStore) Save(code, url string) error {\n\tif _, ok := s.links[code]; ok {\n\t\treturn ErrExists\n\t}\n\ts.links[code] = Link{URL: url}\n\treturn nil\n}\n\nfunc (s *MemoryStore) Click(code string) (Link, error) {\n\tl, ok := s.links[code]\n\tif !ok {\n\t\treturn Link{}, ErrNotFound\n\t}\n\tl.Clicks++\n\ts.links[code] = l\n\treturn l, nil\n}\n\nfunc (s *MemoryStore) Delete(code string) error {\n\tif _, ok := s.links[code]; !ok {\n\t\treturn ErrNotFound\n\t}\n\tdelete(s.links, code)\n\treturn nil\n}\n\nfunc status(err error) int {\n\tswitch {\n\tcase err == nil:\n\t\treturn 200\n\tcase errors.Is(err, ErrNotFound):\n\t\treturn 404\n\tcase errors.Is(err, ErrExists):\n\t\treturn 409\n\t}\n\treturn 500\n}\n\nfunc main() {\n\ts := &MemoryStore{links: map[string]Link{}}\n\tfor {\n\t\tvar cmd, code string\n\t\tif _, err := fmt.Scan(&cmd, &code); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tswitch cmd {\n\t\tcase \"save\":\n\t\t\tvar url string\n\t\t\tfmt.Scan(&url)\n\t\t\tfmt.Println(status(s.Save(code, url)))\n\t\tcase \"click\":\n\t\t\tl, err := s.Click(code)\n\t\t\tif err != nil {\n\t\t\t\tfmt.Println(status(err))\n\t\t\t} else {\n\t\t\t\tfmt.Println(status(err), l.URL, l.Clicks)\n\t\t\t}\n\t\tcase \"delete\":\n\t\t\tfmt.Println(status(s.Delete(code)))\n\t\t}\n\t}\n}",
    "method": "В словаре лежат структуры, а не указатели, поэтому изменённую копию нужно записать обратно. Хранилище возвращает ошибки и ничего не знает о кодах ответа: их выбирает одна функция status. Неизвестная ошибка превращается в 500.",
    "tests": [
     {
      "input": "save go https://go.dev\nclick go\nclick go\nsave go https://a.b",
      "expected": "200\n200 https://go.dev 1\n200 https://go.dev 2\n409"
     },
     {
      "input": "click x\ndelete x",
      "expected": "404\n404"
     },
     {
      "input": "save a http://a.a\ndelete a\nclick a\nsave a http://b.b",
      "expected": "200\n200\n404\n200"
     }
    ]
   },
   {
    "q": "Шаг 5. Соберите сервис, который сам придумывает коды. Счётчик начинается с заданного номера, код — запись номера с основанием 62 (цифры, a-z, A-Z). Если код уже занят именем пользователя, берётся следующий номер. Повторная команда с тем же адресом без имени возвращает уже созданный код.\n\n\nВходные данные:\nПервая строка — начальный номер (от 1 до 1000000). Далее до конца ввода строки: «auto адрес» или «name адрес имя». Имена состоят из допустимых знаков.\n\nВыходные данные:\nНа каждую строку код ссылки или слово taken, если имя занято.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"slices\"\n\t\"strings\"\n)\n\nconst alphabet = \"0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ\"\n\nfunc encode(id int) string {\n\tvar b []byte\n\tfor id > 0 {\n\t\tb = append(b, alphabet[id%62])\n\t\tid /= 62\n\t}\n\tslices.Reverse(b)\n\treturn string(b)\n}\n\ntype Service struct {\n\tnext  int\n\tlinks map[string]string // код -> адрес\n\tauto  map[string]string // адрес -> код\n}\n\nfunc (s *Service) Auto(url string) string {\n\tif code, ok := s.auto[url]; ok {\n\t\treturn code\n\t}\n\tfor {\n\t\tcode := encode(s.next)\n\t\ts.next++\n\t\tif _, busy := s.links[code]; !busy {\n\t\t\ts.links[code] = url\n\t\t\ts.auto[url] = code\n\t\t\treturn code\n\t\t}\n\t}\n}\n\nfunc (s *Service) Name(url, alias string) bool {\n\tif _, busy := s.links[alias]; busy {\n\t\treturn false\n\t}\n\ts.links[alias] = url\n\treturn true\n}\n\nfunc main() {\n\ts := &Service{links: map[string]string{}, auto: map[string]string{}}\n\tin := bufio.NewScanner(os.Stdin)\n\tin.Scan()\n\tfmt.Sscan(in.Text(), &s.next)\n\tfor in.Scan() {\n\t\tf := strings.Fields(in.Text())\n\t\tswitch {\n\t\tcase len(f) == 2:\n\t\t\tfmt.Println(s.Auto(f[1]))\n\t\tcase len(f) == 3 && s.Name(f[1], f[2]):\n\t\t\tfmt.Println(f[2])\n\t\tcase len(f) == 3:\n\t\t\tfmt.Println(\"taken\")\n\t\t}\n\t}\n}",
    "method": "Второй словарь отвечает на вопрос «есть ли уже код у этого адреса» за один шаг. Цикл в Auto пропускает коды, занятые вручную. Ссылки с именем в словарь auto не попадают: человек просил именно своё имя, и отдавать его другим не нужно.",
    "tests": [
     {
      "input": "1000\nauto https://go.dev\nauto https://a.b\nauto https://go.dev",
      "expected": "g8\ng9\ng8"
     },
     {
      "input": "61\nname https://x.y Z\nauto https://x.y\nname https://q.w 10",
      "expected": "Z\n10\ntaken"
     },
     {
      "input": "5\nauto http://a\nname http://b 5\nname http://b six\nauto http://b",
      "expected": "5\ntaken\nsix\n6"
     }
    ]
   },
   {
    "q": "Шаг 6. Добавьте срок жизни. Ссылка создаётся на ttl секунд, 0 — без срока. Ссылка работает, пока прошло меньше ttl секунд. Просроченная ссылка отвечает expired, но её код можно занять снова.\n\n\nВходные данные:\nСтроки до конца ввода (от 1 до 100) в порядке времени. Каждая начинается с времени в секундах (целое от 0). Дальше «add код ttl» или «open код».\n\nВыходные данные:\nНа add — «created» или «taken», на open — «ok», «expired» или «unknown».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Link struct {\n\texpires int // 0 — без срока\n}\n\nfunc (l Link) expired(now int) bool {\n\treturn l.expires != 0 && now >= l.expires\n}\n\nfunc main() {\n\tlinks := map[string]Link{}\n\tfor {\n\t\tvar now int\n\t\tvar cmd, code string\n\t\tif _, err := fmt.Scan(&now, &cmd, &code); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tl, found := links[code]\n\t\tswitch cmd {\n\t\tcase \"add\":\n\t\t\tvar ttl int\n\t\t\tfmt.Scan(&ttl)\n\t\t\tif found && !l.expired(now) {\n\t\t\t\tfmt.Println(\"taken\")\n\t\t\t\tcontinue\n\t\t\t}\n\t\t\tl = Link{}\n\t\t\tif ttl > 0 {\n\t\t\t\tl.expires = now + ttl\n\t\t\t}\n\t\t\tlinks[code] = l\n\t\t\tfmt.Println(\"created\")\n\t\tcase \"open\":\n\t\t\tswitch {\n\t\t\tcase !found:\n\t\t\t\tfmt.Println(\"unknown\")\n\t\t\tcase l.expired(now):\n\t\t\t\tfmt.Println(\"expired\")\n\t\t\tdefault:\n\t\t\t\tfmt.Println(\"ok\")\n\t\t\t}\n\t\t}\n\t}\n}",
    "method": "Храним не срок, а момент окончания: так проверка — одно сравнение. Время приходит снаружи параметром now. Благодаря этому срок можно проверить без ожидания; в настоящем сервисе в тестах подставляют свои часы вместо time.Now.",
    "tests": [
     {
      "input": "0 add a 10\n9 open a\n10 open a",
      "expected": "created\nok\nexpired"
     },
     {
      "input": "5 add x 0\n100000 open x\n100001 add x 5\n100002 open y",
      "expected": "created\nok\ntaken\nunknown"
     },
     {
      "input": "1 add k 3\n2 add k 3\n4 add k 1\n4 open k\n5 open k",
      "expected": "created\ntaken\ncreated\nok\nexpired"
     }
    ]
   },
   {
    "q": "Шаг 7. Сделайте счётчик переходов безопасным для горутин. Для каждой строки ввода запустите отдельные горутины, по одной на переход. Дождитесь всех и выведите результат.\n\n\nВходные данные:\nПервая строка — n (от 1 до 20). Далее n строк: код (слово) и число переходов (от 0 до 1000). Коды могут повторяться.\n\nВыходные данные:\nСтроки «код: число» по алфавиту кодов, затем «total: » и общее число переходов. Код с нулём переходов тоже печатается.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"sync\"\n)\n\ntype Counter struct {\n\tmu     sync.Mutex\n\tclicks map[string]int\n}\n\nfunc (c *Counter) Add(code string, delta int) {\n\tc.clicks[code] += delta // здесь не хватает защиты\n}\n\nfunc main() {\n\tc := &Counter{clicks: map[string]int{}}\n\tvar n int\n\tfmt.Scan(&n)\n\t// прочитайте строки, запустите горутины, дождитесь их\n\t_ = c\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"maps\"\n\t\"slices\"\n\t\"sync\"\n)\n\ntype Counter struct {\n\tmu     sync.Mutex\n\tclicks map[string]int\n}\n\nfunc (c *Counter) Add(code string, delta int) {\n\tc.mu.Lock()\n\tdefer c.mu.Unlock()\n\tc.clicks[code] += delta\n}\n\nfunc main() {\n\tc := &Counter{clicks: map[string]int{}}\n\tvar n int\n\tfmt.Scan(&n)\n\tvar wg sync.WaitGroup\n\tfor range n {\n\t\tvar code string\n\t\tvar times int\n\t\tfmt.Scan(&code, &times)\n\t\tc.Add(code, 0) // код появится в отчёте даже без переходов\n\t\tfor range times {\n\t\t\twg.Add(1)\n\t\t\tgo func() {\n\t\t\t\tdefer wg.Done()\n\t\t\t\tc.Add(code, 1)\n\t\t\t}()\n\t\t}\n\t}\n\twg.Wait()\n\ttotal := 0\n\tfor _, code := range slices.Sorted(maps.Keys(c.clicks)) {\n\t\tfmt.Printf(\"%s: %d\\n\", code, c.clicks[code])\n\t\ttotal += c.clicks[code]\n\t}\n\tfmt.Println(\"total:\", total)\n}",
    "method": "Чтение, прибавление и запись стоят под одной блокировкой. В браузере всё работает в одном потоке, и ошибка без мьютекса может не проявиться, поэтому на своём компьютере запускайте go test -race. После Wait горутин уже нет, и словарь можно читать без блокировки.",
    "tests": [
     {
      "input": "2\ngo 1000\ndocs 500",
      "expected": "docs: 500\ngo: 1000\ntotal: 1500"
     },
     {
      "input": "3\na 1\na 2\nb 0",
      "expected": "a: 3\nb: 0\ntotal: 3"
     },
     {
      "input": "1\nz 0",
      "expected": "z: 0\ntotal: 0"
     }
    ]
   },
   {
    "q": "Шаг 8. Сохраните данные между запусками. Сервис дописывает каждое изменение в конец файла-журнала, а при старте читает его с начала и восстанавливает состояние. Если программа упала во время записи, последняя строка может быть оборвана.\n\n\nВходные данные:\nСтроки журнала до конца ввода (от 0 до 1000): «add код адрес», «click код», «del код». Строка с неизвестным словом или неверным числом частей считается испорченной. Команды click и del для отсутствующего кода не меняют ничего, но испорченными не считаются.\n\nВыходные данные:\nСсылки по алфавиту кодов: «код адрес переходы». Затем строка «links: N, broken: M», где M — число испорченных строк.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"maps\"\n\t\"os\"\n\t\"slices\"\n\t\"strings\"\n)\n\ntype Link struct {\n\tURL    string\n\tClicks int\n}\n\nfunc main() {\n\tlinks := map[string]*Link{}\n\tbroken := 0\n\tsc := bufio.NewScanner(os.Stdin)\n\tfor sc.Scan() {\n\t\tf := strings.Fields(sc.Text())\n\t\tswitch {\n\t\tcase len(f) == 3 && f[0] == \"add\":\n\t\t\tlinks[f[1]] = &Link{URL: f[2]}\n\t\tcase len(f) == 2 && f[0] == \"click\":\n\t\t\tif l, ok := links[f[1]]; ok {\n\t\t\t\tl.Clicks++\n\t\t\t}\n\t\tcase len(f) == 2 && f[0] == \"del\":\n\t\t\tdelete(links, f[1])\n\t\tcase len(f) > 0:\n\t\t\tbroken++\n\t\t}\n\t}\n\tfor _, code := range slices.Sorted(maps.Keys(links)) {\n\t\tfmt.Println(code, links[code].URL, links[code].Clicks)\n\t}\n\tfmt.Printf(\"links: %d, broken: %d\\n\", len(links), broken)\n}",
    "method": "Дописывание в конец быстрое, и старые данные при сбое не портятся. Испорченную строку пропускаем, но считаем: в настоящем сервисе о ней напишут в журнал slog. Похоже устроены и базы данных: перед изменением они пишут его в специальный журнал.",
    "tests": [
     {
      "input": "add go https://go.dev\nclick go\nclick go\nadd a http://a.b\ndel a",
      "expected": "go https://go.dev 2\nlinks: 1, broken: 0"
     },
     {
      "input": "add x http://x\ncli",
      "expected": "x http://x 0\nlinks: 1, broken: 1"
     },
     {
      "input": "click none\nadd b http://b\nadd a http://a\nclick a\nadd c",
      "expected": "a http://a 1\nb http://b 0\nlinks: 2, broken: 1"
     }
    ]
   },
   {
    "q": "Шаг 9. Защитите сервис от слишком частых запросов. Каждый адрес клиента может сделать не больше limit запросов за последние window секунд. Отклонённые запросы в счёт не идут. Запрос в момент t учитывает принятые запросы со временем строго больше t - window.\n\n\nВходные данные:\nПервая строка — limit (от 1 до 100) и window (от 1 до 3600). Далее до конца ввода строки: время в секундах и адрес клиента через пробел. Время не убывает.\n\nВыходные данные:\nНа каждый запрос «ok» или «429 retry after N», где N — через сколько секунд освободится место.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport \"fmt\"\n\ntype Limiter struct {\n\tlimit, window int\n\taccepted      map[string][]int\n}\n\n// Allow возвращает 0, если запрос принят, иначе число секунд ожидания.\nfunc (l *Limiter) Allow(client string, now int) int {\n\ttimes := l.accepted[client]\n\tfor len(times) > 0 && times[0] <= now-l.window {\n\t\ttimes = times[1:]\n\t}\n\tif len(times) >= l.limit {\n\t\tl.accepted[client] = times\n\t\treturn times[0] + l.window - now\n\t}\n\tl.accepted[client] = append(times, now)\n\treturn 0\n}\n\nfunc main() {\n\tl := &Limiter{accepted: map[string][]int{}}\n\tfmt.Scan(&l.limit, &l.window)\n\tfor {\n\t\tvar now int\n\t\tvar client string\n\t\tif _, err := fmt.Scan(&now, &client); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tif wait := l.Allow(client, now); wait == 0 {\n\t\t\tfmt.Println(\"ok\")\n\t\t} else {\n\t\t\tfmt.Println(\"429 retry after\", wait)\n\t\t}\n\t}\n}",
    "method": "Это скользящее окно из прошлого урока: храним времена принятых запросов и выбрасываем старые с начала. Место освободится, когда из окна выйдет самый старый. Код 429 означает «слишком много запросов», а число секунд отправляют в заголовке Retry-After.",
    "tests": [
     {
      "input": "2 10\n0 ip1\n3 ip1\n5 ip1\n10 ip1",
      "expected": "ok\nok\n429 retry after 5\nok"
     },
     {
      "input": "1 60\n0 a\n0 b\n59 a\n60 a",
      "expected": "ok\nok\n429 retry after 1\nok"
     },
     {
      "input": "2 5\n1 x\n1 x\n1 x\n6 x\n6 x",
      "expected": "ok\nok\n429 retry after 5\nok\nok"
     }
    ]
   },
   {
    "q": "Шаг 10. Соберите сервис целиком: хранилище, проверку адреса, генерацию кодов и обработчик запросов. Первый автоматический код — запись числа 1000 с основанием 62 (g8), следующий номер на единицу больше, занятые коды пропускаются. Адрес верный, если схема http или https и указано имя сервера. Сохраняется он без изменений.\n\n\nВходные данные:\nСтроки до конца ввода (от 1 до 100): «POST адрес», «POST адрес имя», «GET код», «STATS код», «DELETE код».\n\nВыходные данные:\nНа каждый запрос одна строка. POST: «201 код», «400 bad url» или «409 taken» (адрес проверяется первым). GET: «302 адрес» и плюс один переход. STATS: «200 адрес clicks=N». DELETE: «204». Если кода нет — «404 not found». Любая другая строка — «400 bad request». В конце после всех запросов: «bye: links=L clicks=C» — число оставшихся ссылок и всех удачных переходов, включая переходы по удалённым ссылкам.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n)\n\nvar (\n\tErrNotFound = errors.New(\"not found\")\n\tErrExists   = errors.New(\"taken\")\n\tErrBadURL   = errors.New(\"bad url\")\n)\n\ntype Link struct {\n\tCode, URL string\n\tClicks    int\n}\n\ntype Store interface {\n\tSave(l Link) error\n\tGet(code string) (Link, error)\n\tClick(code string) (Link, error)\n\tDelete(code string) error\n\tCount() int\n}\n\n// MemoryStore, Service, encode, handle — из прошлых шагов\n\nfunc main() {\n\tfmt.Println()\n}",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"errors\"\n\t\"fmt\"\n\t\"net/url\"\n\t\"os\"\n\t\"slices\"\n\t\"strings\"\n\t\"sync\"\n)\n\nvar (\n\tErrNotFound = errors.New(\"not found\")\n\tErrExists   = errors.New(\"taken\")\n\tErrBadURL   = errors.New(\"bad url\")\n)\n\ntype Link struct {\n\tCode, URL string\n\tClicks    int\n}\n\ntype Store interface {\n\tSave(l Link) error\n\tGet(code string) (Link, error)\n\tClick(code string) (Link, error)\n\tDelete(code string) error\n\tCount() int\n}\n\n// ---------- хранилище ----------\n\ntype MemoryStore struct {\n\tmu    sync.Mutex\n\tlinks map[string]Link\n}\n\nfunc (s *MemoryStore) Save(l Link) error {\n\ts.mu.Lock()\n\tdefer s.mu.Unlock()\n\tif _, ok := s.links[l.Code]; ok {\n\t\treturn ErrExists\n\t}\n\ts.links[l.Code] = l\n\treturn nil\n}\n\nfunc (s *MemoryStore) Get(code string) (Link, error) {\n\ts.mu.Lock()\n\tdefer s.mu.Unlock()\n\tl, ok := s.links[code]\n\tif !ok {\n\t\treturn Link{}, ErrNotFound\n\t}\n\treturn l, nil\n}\n\nfunc (s *MemoryStore) Click(code string) (Link, error) {\n\ts.mu.Lock()\n\tdefer s.mu.Unlock()\n\tl, ok := s.links[code]\n\tif !ok {\n\t\treturn Link{}, ErrNotFound\n\t}\n\tl.Clicks++\n\ts.links[code] = l\n\treturn l, nil\n}\n\nfunc (s *MemoryStore) Delete(code string) error {\n\ts.mu.Lock()\n\tdefer s.mu.Unlock()\n\tif _, ok := s.links[code]; !ok {\n\t\treturn ErrNotFound\n\t}\n\tdelete(s.links, code)\n\treturn nil\n}\n\nfunc (s *MemoryStore) Count() int {\n\ts.mu.Lock()\n\tdefer s.mu.Unlock()\n\treturn len(s.links)\n}\n\n// ---------- сервис ----------\n\nconst alphabet = \"0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ\"\n\nfunc encode(id int) string {\n\tvar b []byte\n\tfor id > 0 {\n\t\tb = append(b, alphabet[id%62])\n\t\tid /= 62\n\t}\n\tslices.Reverse(b)\n\treturn string(b)\n}\n\ntype Service struct {\n\tstore  Store\n\tnextID int\n\tclicks int\n}\n\nfunc (s *Service) Shorten(raw, alias string) (Link, error) {\n\tu, err := url.Parse(raw)\n\tif err != nil || u.Scheme != \"http\" && u.Scheme != \"https\" || u.Hostname() == \"\" {\n\t\treturn Link{}, ErrBadURL\n\t}\n\tif alias != \"\" {\n\t\tl := Link{Code: alias, URL: raw}\n\t\treturn l, s.store.Save(l)\n\t}\n\tfor {\n\t\tl := Link{Code: encode(s.nextID), URL: raw}\n\t\ts.nextID++\n\t\tif err := s.store.Save(l); !errors.Is(err, ErrExists) {\n\t\t\treturn l, err\n\t\t}\n\t}\n}\n\nfunc (s *Service) Open(code string) (Link, error) {\n\tl, err := s.store.Click(code)\n\tif err == nil {\n\t\ts.clicks++\n\t}\n\treturn l, err\n}\n\n// ---------- обработчик ----------\n\nfunc fail(err error) string {\n\tcode := 500\n\tswitch {\n\tcase errors.Is(err, ErrBadURL):\n\t\tcode = 400\n\tcase errors.Is(err, ErrNotFound):\n\t\tcode = 404\n\tcase errors.Is(err, ErrExists):\n\t\tcode = 409\n\t}\n\treturn fmt.Sprintf(\"%d %v\", code, err)\n}\n\nfunc handle(s *Service, line string) string {\n\tf := strings.Fields(line)\n\tif len(f) < 2 || len(f) > 3 || len(f) == 3 && f[0] != \"POST\" {\n\t\treturn \"400 bad request\"\n\t}\n\tvar l Link\n\tvar err error\n\tvar answer func() string\n\tswitch f[0] {\n\tcase \"POST\":\n\t\tl, err = s.Shorten(f[1], strings.Join(f[2:], \"\"))\n\t\tanswer = func() string { return \"201 \" + l.Code }\n\tcase \"GET\":\n\t\tl, err = s.Open(f[1])\n\t\tanswer = func() string { return \"302 \" + l.URL }\n\tcase \"STATS\":\n\t\tl, err = s.store.Get(f[1])\n\t\tanswer = func() string { return fmt.Sprintf(\"200 %s clicks=%d\", l.URL, l.Clicks) }\n\tcase \"DELETE\":\n\t\terr = s.store.Delete(f[1])\n\t\tanswer = func() string { return \"204\" }\n\tdefault:\n\t\treturn \"400 bad request\"\n\t}\n\tif err != nil {\n\t\treturn fail(err)\n\t}\n\treturn answer()\n}\n\nfunc main() {\n\ts := &Service{store: &MemoryStore{links: map[string]Link{}}, nextID: 1000}\n\tin := bufio.NewScanner(os.Stdin)\n\tfor in.Scan() {\n\t\tfmt.Println(handle(s, in.Text()))\n\t}\n\tfmt.Printf(\"bye: links=%d clicks=%d\\n\", s.store.Count(), s.clicks)\n}",
    "method": "Каждый слой отвечает за своё: хранилище — за данные и блокировку, сервис — за правила, обработчик — за формат ответа. Ошибки переводятся в коды только в функции fail. Чтобы получить настоящий веб-сервис, достаточно заменить handle на обработчики net/http, остальной код останется прежним. Для работы в горутинах поля nextID и clicks тоже нужно защитить, например через sync/atomic.",
    "tests": [
     {
      "input": "POST https://go.dev/doc\nPOST https://go.dev go\nGET g8\nGET go\nGET go\nSTATS go",
      "expected": "201 g8\n201 go\n302 https://go.dev/doc\n302 https://go.dev\n302 https://go.dev\n200 https://go.dev clicks=2\nbye: links=2 clicks=3"
     },
     {
      "input": "POST ftp://a.b\nPOST http://a.b g8\nPOST http://c.d\nPOST http://e.f g8\nGET zzz\nPATCH g8",
      "expected": "400 bad url\n201 g8\n201 g9\n409 taken\n404 not found\n400 bad request\nbye: links=2 clicks=0"
     },
     {
      "input": "POST http://a.b x\nGET x\nDELETE x\nDELETE x\nSTATS x\nGET",
      "expected": "201 x\n302 http://a.b\n204\n404 not found\n404 not found\n400 bad request\nbye: links=0 clicks=1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему сервис зависит от интерфейса Store, а не от MemoryStore?",
    "o": [
     "Интерфейс хранит данные быстрее",
     "Без интерфейса код не скомпилируется",
     "Хранилище можно заменить, не меняя правил",
     "Интерфейс сам добавляет блокировки"
    ],
    "a": 2,
    "e": "Вместо памяти легко подставить PostgreSQL или заглушку в тестах."
   },
   {
    "q": "Почему проверка «код свободен» и запись стоят под одной блокировкой?",
    "o": [
     "Иначе другой запрос займёт код между ними",
     "Так код занимает меньше строк",
     "Мьютекс нельзя закрыть дважды",
     "Словарь запрещает раздельные действия"
    ],
    "a": 0,
    "e": "Раздельные проверка и запись — классическая гонка."
   },
   {
    "q": "Для чего номер ссылки записывают с основанием 62?",
    "o": [
     "Чтобы зашифровать адрес",
     "Чтобы код получился короче",
     "Чтобы ускорить поиск в словаре",
     "Чтобы код нельзя было угадать"
    ],
    "a": 1,
    "e": "62 знака дают более короткую запись, но подряд идущие коды легко перебрать."
   },
   {
    "q": "Почему для перехода выбран ответ 302, а не 301?",
    "o": [
     "301 работает только с https",
     "302 быстрее загружает страницу",
     "301 браузер запомнит, и переходы не посчитаются",
     "301 запрещён для коротких адресов"
    ],
    "a": 2,
    "e": "После 301 браузер в следующий раз обратится сразу к длинному адресу."
   },
   {
    "q": "Что делает цикл в методе Shorten?",
    "o": [
     "Ждёт освобождения памяти",
     "Повторяет запрос к сайту",
     "Берёт следующий номер, если код занят",
     "Проверяет адрес несколько раз"
    ],
    "a": 2,
    "e": "Код из счётчика мог раньше занять пользователь как своё имя."
   },
   {
    "q": "Какие адреса нужно отклонять и почему?",
    "o": [
     "Длинные: они не поместятся в map",
     "С параметрами после знака вопроса",
     "Со схемой не http и не https: они бывают опасны",
     "С большими буквами в имени сервера"
    ],
    "a": 2,
    "e": "Адрес вида javascript: может выполнить чужой код в браузере."
   },
   {
    "q": "Где правильно переводить ошибки сервиса в HTTP-коды?",
    "o": [
     "В хранилище рядом с map",
     "В слое обработчиков, в одном месте",
     "В каждом методе сервиса",
     "В структуре Link"
    ],
    "a": 1,
    "e": "Сервис и хранилище не должны знать, что ими пользуются по HTTP."
   },
   {
    "q": "Что проверяет go test -race?",
    "o": [
     "Скорость обработчиков",
     "Одновременный доступ к памяти без защиты",
     "Покрытие кода тестами",
     "Порядок запуска тестов"
    ],
    "a": 1,
    "e": "Детектор сообщает о гонках, которые случились во время тестов."
   },
   {
    "q": "Чем удобен журнал, в который только дописывают?",
    "o": [
     "Он занимает меньше места, чем данные",
     "Его можно читать с любого конца",
     "Он не требует диска",
     "Состояние восстанавливается повтором записей"
    ],
    "a": 3,
    "e": "При старте сервис проходит журнал с начала и повторяет все изменения."
   },
   {
    "q": "Зачем при остановке вызывают srv.Shutdown?",
    "o": [
     "Чтобы удалить все ссылки",
     "Чтобы закончить начатые запросы",
     "Чтобы сразу оборвать соединения",
     "Чтобы перезапустить сервер"
    ],
    "a": 1,
    "e": "Новые соединения не принимаются, а начатые запросы получают время завершиться."
   }
  ]
 },
 {
  "id": "go-7-3",
  "body": "## Чем занимается Go-разработчик\nЧаще всего на Go пишут серверную часть: API для приложений, обработку очередей, внутренние инструменты. В обычный день разработчик читает задачи, пишет код и тесты, проверяет код коллег, смотрит на метрики и разбирается со сбоями. Нового кода в этом меньше, чем кажется. Гораздо больше чтения, обсуждений и небольших изменений.\n\nУровни примерно такие:\n- **junior** делает понятные задачи с помощью коллег;\n- **middle** сам доводит задачу от описания до работающего сервиса;\n- **senior** выбирает решения, видит риски заранее и помогает другим.\n\n## Частые вопросы собеседования\nНа вопрос отвечайте так: короткое определение, пример, где важно на практике. Проверьте себя.\n\n**Чем срез отличается от массива?** Массив имеет постоянную длину, она часть типа. Срез — адрес, длина и ёмкость, он смотрит на массив. Несколько срезов могут смотреть на одну память.\n\n**Что происходит при append?** Если ёмкости хватает, элемент пишется в тот же массив. Если нет — выделяется новый, старые элементы копируются.\n\n**Как устроен map?** Хеш-таблица с группами ячеек. Порядок обхода случайный. Если две горутины пишут в него одновременно, программа может аварийно остановиться.\n\n**Чем горутина отличается от потока?** Она намного легче: стек начинается с 2 КБ. Планировщик Go распределяет много горутин по нескольким потокам системы.\n\n**Что будет при работе с закрытым каналом?** Чтение отдаёт остаток, затем нулевые значения. Отправка и повторное закрытие вызывают панику. Чтение и запись в `nil`-канал ждут вечно.\n\n**Когда мьютекс, а когда канал?** Мьютекс защищает общие данные. Канал передаёт данные и сигналы между горутинами.\n\n**Зачем нужен context?** Он несёт отмену, срок и данные запроса. Его передают первым параметром и не хранят в структуре.\n\n**Как работает интерфейс?** Это пара: тип и значение. Тип реализует интерфейс сам, без объявления, если у него есть все методы.\n\n**Что такое escape analysis?** Компилятор решает, останется переменная на стеке или уйдёт в кучу.\n\n> Не знаете ответа — скажите об этом и рассуждайте вслух. Ход мысли ценят больше, чем заученную фразу.\n\n## Ловушки языка\nЭти примеры любят и на собеседованиях, и в настоящих ошибках.\n\n### append портит соседа\n```go\na := []int{1, 2, 3, 4}\nb := a[:2]\nb = append(b, 99)\nfmt.Println(a) // [1 2 99 4]\n\nc := a[:2:2] // третье число ограничивает ёмкость\nc = append(c, 7)\nfmt.Println(a) // [1 2 99 4]\nfmt.Println(c) // [1 2 7]\n```\nУ `b` длина 2, но ёмкость 4, поэтому append записал поверх `a[2]`. Запись `a[:2:2]` ограничивает ёмкость, и append вынужден создать новый массив.\n\n### nil, который не nil\n```go\npackage main\n\nimport \"fmt\"\n\ntype MyErr struct{}\n\nfunc (*MyErr) Error() string { return \"ошибка\" }\n\nfunc check() error {\n\tvar e *MyErr // nil-указатель\n\treturn e\n}\n\nfunc main() {\n\terr := check()\n\tfmt.Println(err == nil) // false\n}\n```\nИнтерфейс равен `nil`, только если в нём нет ни типа, ни значения. Здесь тип есть: `*MyErr`. Правило: при успехе пишите `return nil` явно.\n\n### Затенение переменной\n```go\ntotal := 1\nif true {\n\ttotal := 2 // новая переменная, видна только в этом блоке\n\ttotal++\n}\nfmt.Println(total) // 1\n```\nЗнак `:=` во вложенном блоке создаёт новую переменную. Особенно обидно терять так ошибку `err`.\n\n### Копия в range\n```go\nprices := []int{10, 20}\nfor _, p := range prices {\n\tp *= 2 // меняется копия\n}\nfmt.Println(prices) // [10 20]\nfor i := range prices {\n\tprices[i] *= 2\n}\nfmt.Println(prices) // [20 40]\n```\n\n### defer запоминает аргументы сразу\n```go\nn := 1\ndefer fmt.Println(\"defer:\", n) // defer: 1\nn = 5\nfmt.Println(\"сейчас:\", n) // сейчас: 5\n```\nАргументы вычисляются в строке `defer`, а вызов происходит в конце функции. И ещё: `defer` в цикле копится до конца **функции**. Тысяча открытых в цикле файлов закроется только в конце; вынесите тело цикла в отдельную функцию.\n\n### Поля с маленькой буквы в JSON\n```go\ntype Point struct {\n\tx int\n\tY int\n}\ndata, _ := json.Marshal(Point{x: 1, Y: 2})\nfmt.Println(string(data)) // {\"Y\":2}\n```\nОшибки нет, поле просто пропало. Пакет `encoding/json` видит только экспортируемые поля.\n\n### Переменная цикла\nДо Go 1.22 все горутины цикла видели одну переменную `i` и часто печатали одно и то же число. Сейчас у каждого шага своя копия. В старых проектах вы встретите строку `i := i` — это прежняя защита. Поведение зависит от версии в `go.mod`.\n\n## Идиоматичный код\n**Идиоматичный** — написанный так, как принято в Go. Коллеги поймут его с первого взгляда.\n- Ошибка обрабатывается сразу, обычный путь идёт без отступа:\n```text\n// тяжело читать                  // принято\nif err == nil {                   if err != nil {\n\t// много кода                     return fmt.Errorf(\"загрузка заказа: %w\", err)\n} else {                          }\n\treturn err                    // много кода\n}\n```\n- Имена короткие, если живут недолго (`i`, `r`), и подробные, если видны далеко.\n- Имя пакета не повторяют: `user.Service`, а не `user.UserService`.\n- Геттер называют `Name()`, а не `GetName()`.\n- Сокращения пишут одинаковыми буквами: `userID`, `HTTPClient`.\n- Принимают интерфейсы, возвращают структуры. Интерфейс объявляют там, где его используют.\n- Ошибку либо обрабатывают, либо возвращают, но не пишут в журнал на каждом уровне.\n- Нулевое значение типа делают полезным: `var sb strings.Builder` сразу готов к работе.\n\nОформление не обсуждают: его делает `gofmt`.\n\n## Code review\n**Code review** — проверка изменений коллегой перед тем, как они попадут в общий код. Цель — найти ошибки и распространить знания, а не показать, кто умнее.\n\nНа что смотреть, от важного к мелкому:\n- решает ли код задачу и что будет в крайних случаях;\n- не потеряны ли ошибки, закрываются ли файлы и тела ответов;\n- чем закончится каждая горутина, нет ли гонок;\n- проверяются ли данные пользователя, нет ли склеенного SQL;\n- есть ли тесты на новое поведение;\n- понятны ли имена.\n\nПишите о коде, а не о человеке, и объясняйте причину. Плохо: «Зачем ты так сделал?» Хорошо: «Если сервер не ответит, горутина останется навсегда. Добавим таймаут?»\n\nСвоё изменение делайте небольшим: 200 строк проверят внимательно, 2000 — пролистают. В описании укажите, что изменилось, зачем и как проверить.\n\n## Чек-лист сервиса\nПеред выпуском пройдитесь по списку.\n\n**Надёжность:**\n- у сервера и клиента заданы таймауты, контекст передаётся везде;\n- повторы — только для безопасных операций и с растущей задержкой;\n- сервис правильно останавливается по SIGTERM;\n- размер тела запроса, очередей и пула соединений ограничен.\n\n**Наблюдение:**\n- журнал `slog` в JSON, в каждой записи есть номер запроса;\n- метрики: число запросов, ошибки, время ответа;\n- адрес проверки здоровья, например `/healthz`.\n\n**Безопасность:**\n- секреты приходят из окружения, их нет в коде и журнале;\n- SQL только с параметрами;\n- `govulncheck` чист, программа работает не от root.\n\n**Выпуск:**\n- тесты с `-race` и линтер проходят в CI;\n- версия видна в программе;\n- миграции базы совместимы с предыдущей версией, есть способ откатиться.\n\n## План развития\n**Первые три месяца.** Доведите до конца два своих проекта: сервис коротких ссылок с PostgreSQL и консольную программу. Выложите с тестами, CI и README. Решайте по одной алгоритмической задаче в день.\n\n**До полугода.** Изучите SQL глубже: индексы, планы запросов, транзакции. Разберитесь с Docker, Linux и основами сетей. Прочитайте официальные «Effective Go» и «Go Code Review Comments».\n\n**Дальше.** Почитайте исходный код стандартной библиотеки: `strings`, `errors`, `net/http` написаны понятно. Попробуйте исправить мелкую ошибку в открытом проекте. Затем беритесь за Kafka, gRPC, Kubernetes — когда они нужны для задачи, а не для списка в резюме.\n\nВ резюме пишите результат, а не перечень слов: «ускорил выгрузку с 40 до 5 секунд, заменив запросы в цикле одним» сильнее, чем «знаю SQL».\n\n## Итоги\n- На собеседовании отвечайте определением, примером и практикой.\n- Знайте ловушки: общая память срезов, nil в интерфейсе, затенение, копия в range.\n- Идиоматичный Go простой: ранний возврат, короткие имена, маленькие интерфейсы.\n- В review ищут ошибки и риски, а оформление поручают программам.\n- Чек-лист спасает от забытых таймаутов и секретов.\n- Лучшее доказательство умений — законченные проекты.\n\nВы прошли путь от первой строки до устройства сервисов. Теперь пишите свои программы — поздравляем!",
  "tasks": [
   {
    "q": "В программе ошибка: второй список портит первый. Срез меню делится на основу и две копии с разными добавками, но добавки перетирают друг друга. Исправьте функцию with, не меняя main.\n\n\nВходные данные:\nПервая строка — число блюд n (от 1 до 10) и размер основы k (от 1 до n). Вторая строка — n слов. Третья строка — две добавки через пробел.\n\nВыходные данные:\nТри строки: исходное меню, основа с первой добавкой, основа со второй добавкой. Слова через пробел.",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\nfunc with(base []string, extra string) []string {\n\treturn append(base, extra)\n}\n\nfunc main() {\n\tvar n, k int\n\tfmt.Scan(&n, &k)\n\tmenu := make([]string, n)\n\tfor i := range menu {\n\t\tfmt.Scan(&menu[i])\n\t}\n\tvar x, y string\n\tfmt.Scan(&x, &y)\n\tfirst := with(menu[:k], x)\n\tsecond := with(menu[:k], y)\n\tfmt.Println(strings.Join(menu, \" \"))\n\tfmt.Println(strings.Join(first, \" \"))\n\tfmt.Println(strings.Join(second, \" \"))\n}",
    "solution": "package main\n\nimport (\n\t\"fmt\"\n\t\"slices\"\n\t\"strings\"\n)\n\nfunc with(base []string, extra string) []string {\n\treturn append(slices.Clone(base), extra)\n}\n\nfunc main() {\n\tvar n, k int\n\tfmt.Scan(&n, &k)\n\tmenu := make([]string, n)\n\tfor i := range menu {\n\t\tfmt.Scan(&menu[i])\n\t}\n\tvar x, y string\n\tfmt.Scan(&x, &y)\n\tfirst := with(menu[:k], x)\n\tsecond := with(menu[:k], y)\n\tfmt.Println(strings.Join(menu, \" \"))\n\tfmt.Println(strings.Join(first, \" \"))\n\tfmt.Println(strings.Join(second, \" \"))\n}",
    "method": "Ёмкость menu[:k] больше длины, поэтому append писал прямо в массив menu. Копия через slices.Clone не связана с исходным массивом. Подошла бы и запись append(base[:len(base):len(base)], extra): ограниченная ёмкость заставляет append создать новый массив.",
    "tests": [
     {
      "input": "3 2\nсуп чай хлеб\nмёд сыр",
      "expected": "суп чай хлеб\nсуп чай мёд\nсуп чай сыр"
     },
     {
      "input": "2 2\na b\nx y",
      "expected": "a b\na b x\na b y"
     },
     {
      "input": "4 1\n1 2 3 4\np q",
      "expected": "1 2 3 4\n1 p\n1 q"
     }
    ]
   },
   {
    "q": "Предскажите вывод программы, не запуская её. Тело функции main:\n\na := []int{1, 2, 3}\nb := a[:2]\nb = append(b, 9)\nfmt.Println(a)\nx := 1\ndefer fmt.Println(\"x\", x)\nx = 5\nfmt.Println(len(\"Го\"), x)\n\nЧто нужно написать:\nТри строки — то, что напечатает программа, в том же порядке и виде.",
    "lang": "text",
    "starter": "",
    "solution": "[1 2 9]\n4 5\nx 1",
    "method": "Ёмкость b равна 3, поэтому append записал 9 в общий массив. Функция len считает байты, а русская буква занимает два. Аргументы defer вычислены сразу, когда x был равен 1, но печать происходит в самом конце.",
    "tests": [
     {
      "check": "/^\\[\\s*1\\s+2\\s+9\\s*\\]$/.test(lines[0] || \"\")",
      "label": "Первая строка: содержимое среза a"
     },
     {
      "check": "/^4\\s+5$/.test(lines[1] || \"\")",
      "label": "Вторая строка: длина строки и x"
     },
     {
      "check": "lines.length === 3 && /^x\\s+1$/.test(lines[2])",
      "label": "Третья строка: вывод defer"
     }
    ]
   },
   {
    "q": "Программа сообщает об ошибке даже для правильного пароля: функция возвращает nil-указатель внутри интерфейса. Исправьте функцию check.\n\n\nВходные данные:\nОдна строка — пароль без пробелов, латинские буквы и цифры (от 1 до 50 знаков).\n\nВыходные данные:\n«пароль принят», если длина не меньше 8, иначе «слишком короткий: N», где N — длина.",
    "lang": "go",
    "starter": "package main\n\nimport \"fmt\"\n\ntype ShortError struct{ Size int }\n\nfunc (e *ShortError) Error() string { return fmt.Sprintf(\"слишком короткий: %d\", e.Size) }\n\nfunc check(password string) error {\n\tvar err *ShortError\n\tif len(password) < 8 {\n\t\terr = &ShortError{len(password)}\n\t}\n\treturn err\n}\n\nfunc main() {\n\tvar password string\n\tfmt.Scan(&password)\n\tif err := check(password); err != nil {\n\t\tfmt.Println(\"не принят\", err != nil)\n\t\treturn\n\t}\n\tfmt.Println(\"пароль принят\")\n}",
    "solution": "package main\n\nimport \"fmt\"\n\ntype ShortError struct{ Size int }\n\nfunc (e *ShortError) Error() string { return fmt.Sprintf(\"слишком короткий: %d\", e.Size) }\n\nfunc check(password string) error {\n\tif len(password) < 8 {\n\t\treturn &ShortError{len(password)}\n\t}\n\treturn nil\n}\n\nfunc main() {\n\tvar password string\n\tfmt.Scan(&password)\n\tif err := check(password); err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\tfmt.Println(\"пароль принят\")\n}",
    "method": "Переменная типа *ShortError при возврате становится интерфейсом error, в котором записан тип. Такой интерфейс не равен nil, хотя указатель внутри пустой. Поэтому ошибку создаём только там, где она нужна, а при успехе пишем return nil. В main печатаем саму ошибку.",
    "tests": [
     {
      "input": "qwerty12",
      "expected": "пароль принят"
     },
     {
      "input": "abc",
      "expected": "слишком короткий: 3"
     },
     {
      "input": "1234567",
      "expected": "слишком короткий: 7"
     }
    ]
   },
   {
    "q": "Классика собеседований: проверьте, правильно ли расставлены скобки трёх видов: (), [] и {}. Остальные знаки пропускайте.\n\n\nВходные данные:\nОдна строка длиной от 1 до 1000 знаков, может содержать пробелы.\n\nВыходные данные:\n«ok», если всё верно. Если встретилась лишняя или неподходящая закрывающая скобка — «error at N», где N — её номер в строке (символы считаются с 1). Если в конце остались незакрытые скобки — «unclosed N», где N — их количество.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n)\n\nfunc main() {\n\tsc := bufio.NewScanner(os.Stdin)\n\tsc.Scan()\n\tpairs := map[rune]rune{')': '(', ']': '[', '}': '{'}\n\tvar stack []rune\n\tfor i, r := range []rune(sc.Text()) {\n\t\tswitch r {\n\t\tcase '(', '[', '{':\n\t\t\tstack = append(stack, r)\n\t\tcase ')', ']', '}':\n\t\t\tif len(stack) == 0 || stack[len(stack)-1] != pairs[r] {\n\t\t\t\tfmt.Println(\"error at\", i+1)\n\t\t\t\treturn\n\t\t\t}\n\t\t\tstack = stack[:len(stack)-1]\n\t\t}\n\t}\n\tif len(stack) > 0 {\n\t\tfmt.Println(\"unclosed\", len(stack))\n\t\treturn\n\t}\n\tfmt.Println(\"ok\")\n}",
    "method": "Закрывающая скобка должна подойти к последней открытой, поэтому нужен стек. Проверка на пустой стек стоит первой, иначе обращение к элементу -1 вызовет панику. Переводим строку в руны, чтобы номер символа был верным и для русских букв.",
    "tests": [
     {
      "input": "if (a[i] == f{x}) ok",
      "expected": "ok"
     },
     {
      "input": "да (нет]",
      "expected": "error at 8"
     },
     {
      "input": "{[(",
      "expected": "unclosed 3"
     }
    ]
   },
   {
    "q": "Найдите самые частые слова. Результат должен быть одинаковым при каждом запуске, хотя порядок обхода map случайный.\n\n\nВходные данные:\nПервая строка — число k (от 1 до 20). Вторая строка — от 1 до 10000 слов через пробел. Большие и маленькие буквы не различаются.\n\nВыходные данные:\nНе больше k строк вида «слово число»: по убыванию числа, при равенстве — по алфавиту. Слова маленькими буквами.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"cmp\"\n\t\"fmt\"\n\t\"maps\"\n\t\"os\"\n\t\"slices\"\n\t\"strings\"\n)\n\nfunc main() {\n\tin := bufio.NewReader(os.Stdin)\n\tvar k int\n\tfmt.Fscan(in, &k)\n\tcount := map[string]int{}\n\tfor {\n\t\tvar word string\n\t\tif _, err := fmt.Fscan(in, &word); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tcount[strings.ToLower(word)]++\n\t}\n\twords := slices.SortedFunc(maps.Keys(count), func(a, b string) int {\n\t\treturn cmp.Or(cmp.Compare(count[b], count[a]), cmp.Compare(a, b))\n\t})\n\tfor _, w := range words[:min(k, len(words))] {\n\t\tfmt.Println(w, count[w])\n\t}\n}",
    "method": "Сортировка только по числу оставила бы слова с равным числом в случайном порядке, и тест иногда падал бы. Второй признак делает порядок однозначным. Функция min защищает от среза длиннее, чем число разных слов.",
    "tests": [
     {
      "input": "2\ngo Go rust c GO c",
      "expected": "go 3\nc 2"
     },
     {
      "input": "5\nb a b a",
      "expected": "a 2\nb 2"
     },
     {
      "input": "1\nЧай кофе чай",
      "expected": "чай 2"
     }
    ]
   },
   {
    "q": "Объедините встречи в календаре. Если встречи пересекаются или одна начинается ровно в конец другой, они сливаются в один занятый промежуток.\n\n\nВходные данные:\nПервая строка — число встреч n (от 1 до 10000). Далее n строк по два целых числа: начало и конец в минутах (от 0 до 1440, начало меньше конца). Порядок встреч любой.\n\nВыходные данные:\nЗанятые промежутки по порядку, каждый в строке вида 540-600. Последняя строка — «busy: » и общая занятость в минутах.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"cmp\"\n\t\"fmt\"\n\t\"slices\"\n)\n\ntype Meeting struct{ start, end int }\n\nfunc main() {\n\tvar n int\n\tfmt.Scan(&n)\n\tmeetings := make([]Meeting, n)\n\tfor i := range meetings {\n\t\tfmt.Scan(&meetings[i].start, &meetings[i].end)\n\t}\n\tslices.SortFunc(meetings, func(a, b Meeting) int { return cmp.Compare(a.start, b.start) })\n\tmerged := meetings[:1]\n\tfor _, m := range meetings[1:] {\n\t\tlast := &merged[len(merged)-1]\n\t\tif m.start <= last.end {\n\t\t\tlast.end = max(last.end, m.end)\n\t\t} else {\n\t\t\tmerged = append(merged, m)\n\t\t}\n\t}\n\tbusy := 0\n\tfor _, m := range merged {\n\t\tfmt.Printf(\"%d-%d\\n\", m.start, m.end)\n\t\tbusy += m.end - m.start\n\t}\n\tfmt.Println(\"busy:\", busy)\n}",
    "method": "После сортировки по началу новая встреча может слиться только с последним промежутком. Максимум нужен, когда короткая встреча целиком лежит внутри длинной. Срез merged использует память meetings: он никогда не обгоняет чтение, поэтому ничего не портит. Указатель last берём заново на каждом шаге.",
    "tests": [
     {
      "input": "3\n600 660\n540 610\n700 730",
      "expected": "540-660\n700-730\nbusy: 150"
     },
     {
      "input": "2\n0 100\n20 30",
      "expected": "0-100\nbusy: 100"
     },
     {
      "input": "2\n60 90\n30 60",
      "expected": "30-90\nbusy: 60"
     }
    ]
   },
   {
    "q": "Напишите помощника для code review. Он читает код построчно и оставляет замечания по простым признакам.\n\nПризнаки: строка содержит «_ = » или «, _ := » — потеряна ошибка (ignored error); содержит «panic(» — паника в обычном коде (panic); содержит «context.Background()» — не передан контекст запроса (lost context); содержит «SELECT» и знак + вместе — склеенный SQL (sql injection). Строки, которые после пробелов и табуляции начинаются с «//», не проверяются.\n\n\nВходные данные:\nКод до конца ввода, от 1 до 500 строк.\n\nВыходные данные:\nЗамечания вида «3: ignored error» — номер строки (с 1) и текст. Если в строке несколько замечаний, они идут в порядке признаков из условия. Если замечаний нет — «LGTM».",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\nfunc main() {\n\tsc := bufio.NewScanner(os.Stdin)\n\tfound := false\n\treport := func(line int, bad bool, text string) {\n\t\tif bad {\n\t\t\tfmt.Printf(\"%d: %s\\n\", line, text)\n\t\t\tfound = true\n\t\t}\n\t}\n\tfor n := 1; sc.Scan(); n++ {\n\t\ts := sc.Text()\n\t\tif strings.HasPrefix(strings.TrimSpace(s), \"//\") {\n\t\t\tcontinue\n\t\t}\n\t\treport(n, strings.Contains(s, \"_ = \") || strings.Contains(s, \", _ := \"), \"ignored error\")\n\t\treport(n, strings.Contains(s, \"panic(\"), \"panic\")\n\t\treport(n, strings.Contains(s, \"context.Background()\"), \"lost context\")\n\t\treport(n, strings.Contains(s, \"SELECT\") && strings.Contains(s, \"+\"), \"sql injection\")\n\t}\n\tif !found {\n\t\tfmt.Println(\"LGTM\")\n\t}\n}",
    "method": "Вспомогательная функция report убирает повторяющийся код. LGTM — сокращение от «looks good to me», так одобряют изменения. Такой поиск по тексту грубый и даёт ложные тревоги; настоящие линтеры разбирают код на части и знают типы.",
    "tests": [
     {
      "input": "data, _ := os.ReadFile(name)\n// panic(\"старый код\")\npanic(\"пусто\")",
      "expected": "1: ignored error\n3: panic"
     },
     {
      "input": "rows, err := db.Query(\"SELECT id FROM users WHERE id = $1\", id)\nif err != nil {\n\treturn err\n}",
      "expected": "LGTM"
     },
     {
      "input": "rows, _ := db.QueryContext(context.Background(), \"SELECT * FROM t WHERE n = '\" + n + \"'\")",
      "expected": "1: ignored error\n1: lost context\n1: sql injection"
     }
    ]
   },
   {
    "q": "Напишите LRU-кеш — частую задачу собеседований. Кеш хранит не больше size пар. Когда места нет, удаляется пара, которой дольше всего не пользовались. Пользованием считаются и get, и set.\n\n\nВходные данные:\nПервая строка — size (от 1 до 1000). Далее до конца ввода строки: «set ключ значение» или «get ключ» (слова без пробелов).\n\nВыходные данные:\nНа каждый get — значение или «miss». Последняя строка — «keys: » и ключи через пробел от самого свежего к самому старому (если кеш пуст — «keys: -»).",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"container/list\"\n\t\"fmt\"\n\t\"strings\"\n)\n\ntype Pair struct{ key, value string }\n\ntype Cache struct {\n\tsize  int\n\torder *list.List // спереди самые свежие\n\titems map[string]*list.Element\n}\n\nfunc (c *Cache) Get(key string) (string, bool) {\n\te, ok := c.items[key]\n\tif !ok {\n\t\treturn \"\", false\n\t}\n\tc.order.MoveToFront(e)\n\treturn e.Value.(Pair).value, true\n}\n\nfunc (c *Cache) Set(key, value string) {\n\tif e, ok := c.items[key]; ok {\n\t\te.Value = Pair{key, value}\n\t\tc.order.MoveToFront(e)\n\t\treturn\n\t}\n\tif c.order.Len() == c.size {\n\t\toldest := c.order.Back()\n\t\tdelete(c.items, oldest.Value.(Pair).key)\n\t\tc.order.Remove(oldest)\n\t}\n\tc.items[key] = c.order.PushFront(Pair{key, value})\n}\n\nfunc main() {\n\tc := &Cache{order: list.New(), items: map[string]*list.Element{}}\n\tfmt.Scan(&c.size)\n\tfor {\n\t\tvar cmd, key string\n\t\tif _, err := fmt.Scan(&cmd, &key); err != nil {\n\t\t\tbreak\n\t\t}\n\t\tif cmd == \"set\" {\n\t\t\tvar value string\n\t\t\tfmt.Scan(&value)\n\t\t\tc.Set(key, value)\n\t\t} else if value, ok := c.Get(key); ok {\n\t\t\tfmt.Println(value)\n\t\t} else {\n\t\t\tfmt.Println(\"miss\")\n\t\t}\n\t}\n\tkeys := []string{}\n\tfor e := c.order.Front(); e != nil; e = e.Next() {\n\t\tkeys = append(keys, e.Value.(Pair).key)\n\t}\n\tif len(keys) == 0 {\n\t\tkeys = append(keys, \"-\")\n\t}\n\tfmt.Println(\"keys:\", strings.Join(keys, \" \"))\n}",
    "method": "Словарь за один шаг находит элемент, двусвязный список за один шаг переставляет его вперёд. Поэтому обе операции стоят O(1). Ключ хранится и в списке: при удалении самого старого элемента нужно узнать, что убрать из словаря.",
    "tests": [
     {
      "input": "2\nset a 1\nset b 2\nget a\nset c 3\nget b",
      "expected": "1\nmiss\nkeys: c a"
     },
     {
      "input": "1\nset x 1\nset x 2\nget x",
      "expected": "2\nkeys: x"
     },
     {
      "input": "3\nget q",
      "expected": "miss\nkeys: -"
     }
    ]
   },
   {
    "q": "Обработайте адреса параллельно и сохраните порядок. Одновременно работают не больше w горутин. Вместо загрузки функция fetch из заготовки возвращает длину адреса или ошибку, если адрес содержит слово bad.\n\n\nВходные данные:\nПервая строка — w (от 1 до 10) и число адресов n (от 1 до 100). Далее n слов через пробел или перевод строки.\n\nВыходные данные:\nn строк в порядке ввода: «адрес: длина» или «адрес: error». Последняя строка — «ok K of N».",
    "lang": "go",
    "starter": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n\t\"strings\"\n\t\"time\"\n)\n\nfunc fetch(url string) (int, error) {\n\ttime.Sleep(time.Millisecond)\n\tif strings.Contains(url, \"bad\") {\n\t\treturn 0, errors.New(\"нет ответа\")\n\t}\n\treturn len(url), nil\n}\n\nfunc main() {\n\tvar w, n int\n\tfmt.Scan(&w, &n)\n\t// прочитайте адреса и запустите w воркеров\n\tfmt.Println(fetch(\"x\"))\n}",
    "solution": "package main\n\nimport (\n\t\"errors\"\n\t\"fmt\"\n\t\"strings\"\n\t\"sync\"\n\t\"time\"\n)\n\nfunc fetch(url string) (int, error) {\n\ttime.Sleep(time.Millisecond)\n\tif strings.Contains(url, \"bad\") {\n\t\treturn 0, errors.New(\"нет ответа\")\n\t}\n\treturn len(url), nil\n}\n\ntype Result struct {\n\tsize int\n\terr  error\n}\n\nfunc main() {\n\tvar w, n int\n\tfmt.Scan(&w, &n)\n\turls := make([]string, n)\n\tfor i := range urls {\n\t\tfmt.Scan(&urls[i])\n\t}\n\tresults := make([]Result, n)\n\tjobs := make(chan int)\n\tvar wg sync.WaitGroup\n\tfor range w {\n\t\twg.Add(1)\n\t\tgo func() {\n\t\t\tdefer wg.Done()\n\t\t\tfor i := range jobs {\n\t\t\t\tsize, err := fetch(urls[i])\n\t\t\t\tresults[i] = Result{size, err}\n\t\t\t}\n\t\t}()\n\t}\n\tfor i := range urls {\n\t\tjobs <- i\n\t}\n\tclose(jobs)\n\twg.Wait()\n\tok := 0\n\tfor i, r := range results {\n\t\tif r.err != nil {\n\t\t\tfmt.Printf(\"%s: error\\n\", urls[i])\n\t\t\tcontinue\n\t\t}\n\t\tok++\n\t\tfmt.Printf(\"%s: %d\\n\", urls[i], r.size)\n\t}\n\tfmt.Printf(\"ok %d of %d\\n\", ok, n)\n}",
    "method": "По каналу идут номера, а каждый воркер пишет только в свою ячейку results, поэтому мьютекс не нужен и порядок сохраняется сам. close(jobs) завершает циклы range в воркерах. Чтение результатов начинается только после Wait.",
    "tests": [
     {
      "input": "2 3\ngo.dev bad.site a.b",
      "expected": "go.dev: 6\nbad.site: error\na.b: 3\nok 2 of 3"
     },
     {
      "input": "5 1\nx",
      "expected": "x: 1\nok 1 of 1"
     },
     {
      "input": "1 2\nbad1 bad2",
      "expected": "bad1: error\nbad2: error\nok 0 of 2"
     }
    ]
   },
   {
    "q": "Итоговая задача уровня собеседования: хранилище с вложенными транзакциями. Команды: SET ключ значение, GET ключ, DEL ключ, COUNT значение (сколько ключей имеют это значение), BEGIN — начать транзакцию, ROLLBACK — отменить последнюю открытую, COMMIT — применить последнюю открытую: изменения переходят во внешнюю транзакцию или в основное хранилище.\n\n\nВходные данные:\nКоманды до конца ввода, по одной в строке (от 1 до 1000). Ключи и значения — слова.\n\nВыходные данные:\nНа GET — значение или NULL. На COUNT — число. На ROLLBACK и COMMIT без открытой транзакции — «NO TRANSACTION». Остальные команды ничего не печатают.",
    "lang": "go",
    "starter": "",
    "solution": "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n\t\"strings\"\n)\n\n// Change хранит новое значение или отметку об удалении.\ntype Change struct {\n\tvalue   string\n\tdeleted bool\n}\n\ntype DB struct {\n\tlayers []map[string]Change // нулевой слой — основное хранилище\n}\n\nfunc (db *DB) write(key string, c Change) {\n\tdb.layers[len(db.layers)-1][key] = c\n}\n\nfunc (db *DB) get(key string) (string, bool) {\n\tfor i := len(db.layers) - 1; i >= 0; i-- {\n\t\tif c, ok := db.layers[i][key]; ok {\n\t\t\treturn c.value, !c.deleted\n\t\t}\n\t}\n\treturn \"\", false\n}\n\nfunc (db *DB) count(value string) int {\n\tkeys := map[string]bool{}\n\tfor _, layer := range db.layers {\n\t\tfor key := range layer {\n\t\t\tkeys[key] = true\n\t\t}\n\t}\n\tn := 0\n\tfor key := range keys {\n\t\tif v, ok := db.get(key); ok && v == value {\n\t\t\tn++\n\t\t}\n\t}\n\treturn n\n}\n\n// end закрывает последнюю транзакцию, save — применить ли изменения.\nfunc (db *DB) end(save bool) bool {\n\tlast := len(db.layers) - 1\n\tif last == 0 {\n\t\treturn false\n\t}\n\ttop := db.layers[last]\n\tdb.layers = db.layers[:last]\n\tif save {\n\t\tfor key, c := range top {\n\t\t\tdb.write(key, c)\n\t\t}\n\t}\n\treturn true\n}\n\nfunc main() {\n\tdb := &DB{layers: []map[string]Change{{}}}\n\tsc := bufio.NewScanner(os.Stdin)\n\tfor sc.Scan() {\n\t\tf := strings.Fields(sc.Text())\n\t\tif len(f) == 0 {\n\t\t\tcontinue\n\t\t}\n\t\tswitch f[0] {\n\t\tcase \"SET\":\n\t\t\tdb.write(f[1], Change{value: f[2]})\n\t\tcase \"DEL\":\n\t\t\tdb.write(f[1], Change{deleted: true})\n\t\tcase \"GET\":\n\t\t\tif v, ok := db.get(f[1]); ok {\n\t\t\t\tfmt.Println(v)\n\t\t\t} else {\n\t\t\t\tfmt.Println(\"NULL\")\n\t\t\t}\n\t\tcase \"COUNT\":\n\t\t\tfmt.Println(db.count(f[1]))\n\t\tcase \"BEGIN\":\n\t\t\tdb.layers = append(db.layers, map[string]Change{})\n\t\tcase \"ROLLBACK\", \"COMMIT\":\n\t\t\tif !db.end(f[0] == \"COMMIT\") {\n\t\t\t\tfmt.Println(\"NO TRANSACTION\")\n\t\t\t}\n\t\t}\n\t}\n}",
    "method": "Каждая транзакция — отдельный слой изменений. Чтение идёт от верхнего слоя к нижнему, отмена просто выбрасывает верхний слой. Удаление нужно записать отметкой: если только убрать ключ из верхнего слоя, стало бы видно старое значение из нижнего. На собеседовании расскажите и о цене: COUNT здесь обходит все ключи, а ускорить его можно отдельным словарём счётчиков.",
    "tests": [
     {
      "input": "SET a 10\nBEGIN\nSET a 20\nGET a\nROLLBACK\nGET a",
      "expected": "20\n10"
     },
     {
      "input": "SET a x\nSET b x\nCOUNT x\nBEGIN\nDEL a\nCOUNT x\nGET a\nBEGIN\nSET c x\nCOMMIT\nCOUNT x\nROLLBACK\nCOUNT x",
      "expected": "2\n1\nNULL\n2\n2"
     },
     {
      "input": "GET k\nCOMMIT\nBEGIN\nSET k 1\nCOMMIT\nGET k\nROLLBACK",
      "expected": "NULL\nNO TRANSACTION\n1\nNO TRANSACTION"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "a := []int{1, 2, 3, 4}; b := a[:2]; b = append(b, 9). Чему равен a?",
    "o": [
     "[1 2 3 4]",
     "[1 2 9 4]",
     "[1 2 3 4 9]",
     "[1 2 9]"
    ],
    "a": 1,
    "e": "Ёмкости b хватает, поэтому append пишет в общий массив поверх тройки."
   },
   {
    "q": "Функция с результатом error вернула nil-указатель типа *MyErr. Чему равно err == nil?",
    "o": [
     "true",
     "false",
     "Ошибка компиляции",
     "Паника"
    ],
    "a": 1,
    "e": "В интерфейсе записан тип *MyErr, поэтому он не пустой."
   },
   {
    "q": "Что произойдёт при отправке в закрытый канал?",
    "o": [
     "Вечное ожидание",
     "Паника",
     "Значение будет потеряно",
     "Канал откроется снова"
    ],
    "a": 1,
    "e": "Поэтому канал закрывает отправитель, и только один раз."
   },
   {
    "q": "Что напечатает x := 1; defer fmt.Println(x); x = 2 в конце функции?",
    "o": [
     "1",
     "2",
     "0",
     "Ничего"
    ],
    "a": 0,
    "e": "Аргументы вычисляются в момент записи defer."
   },
   {
    "q": "Какое имя больше подходит стилю Go?",
    "o": [
     "user.UserService",
     "user.user_service",
     "user.ServiceOfUser",
     "user.Service"
    ],
    "a": 3,
    "e": "Имя пакета уже говорит, о чём речь, повторять его не нужно."
   },
   {
    "q": "Где принято объявлять интерфейс?",
    "o": [
     "Там, где его используют",
     "В отдельном пакете interfaces",
     "Рядом с каждой структурой",
     "В файле main.go"
    ],
    "a": 0,
    "e": "Потребитель описывает только те методы, которые нужны ему."
   },
   {
    "q": "На что в code review смотреть в первую очередь?",
    "o": [
     "На расположение скобок",
     "На длину имён переменных",
     "На правильность и крайние случаи",
     "На порядок импортов"
    ],
    "a": 2,
    "e": "Оформление делает gofmt, а смысл кода может проверить только человек."
   },
   {
    "q": "Какое замечание в review лучше?",
    "o": [
     "«Это неправильно, переделай»",
     "«Без таймаута запрос может зависнуть. Добавим?»",
     "«Зачем ты так сделал?»",
     "«Мне не нравится»"
    ],
    "a": 1,
    "e": "Оно говорит о коде, объясняет причину и предлагает решение."
   },
   {
    "q": "Чего не должно быть в журнале сервиса?",
    "o": [
     "Номера запроса",
     "Времени события",
     "Паролей и токенов",
     "Текста ошибки"
    ],
    "a": 2,
    "e": "Журналы читают многие люди и программы, секреты туда попадать не должны."
   },
   {
    "q": "Почему структура с полем name (с маленькой буквы) даёт в JSON пустой объект?",
    "o": [
     "encoding/json видит только экспортируемые поля",
     "Поле слишком короткое",
     "Нужно вызвать Flush",
     "JSON не поддерживает строки"
    ],
    "a": 0,
    "e": "Назовите поле Name и добавьте тег json:\"name\"."
   }
  ]
 }
]);
