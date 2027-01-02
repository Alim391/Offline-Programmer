addLessons("cpp", [
 {
  "id": "cpp-6-1",
  "body": "## Зачем нужны потоки\nДо сих пор программа делала одно дело за другим. Но в процессоре несколько **ядер**, и они могут работать одновременно. **Поток** (thread) — это отдельная линия выполнения внутри программы. Потоки нужны, чтобы:\n- **быстрее считать**: разделить большую работу между ядрами;\n- **не замирать**: один поток рисует окно, другой скачивает файл.\n\nВсе потоки программы видят **одну и ту же память**. Это удобно и опасно одновременно: почти весь урок о том, как не мешать друг другу.\n\n> Компилятор внутри приложения потоков не поддерживает, поэтому примеры здесь только для чтения. Все они проверены. На компьютере запускайте их так: `g++ -std=c++23 -pthread main.cpp -o main`. В задачах вы построите модели замков, очередей и планировщиков, которые работают в одном потоке.\n\n## std::thread и std::jthread\nОбъект `std::thread` из `<thread>` запускает функцию в новом потоке. Аргументы пишут следом:\n```text\n#include <iostream>\n#include <thread>\n\nvoid work(int id) {\n    std::cout << \"поток \" << id << \"\\n\";\n}\n\nint main() {\n    std::thread t(work, 1);   // функция пошла работать в новом потоке\n    std::cout << \"main\\n\";    // main в это время продолжает\n    t.join();                 // дождаться конца\n    {\n        std::jthread j(work, 2);\n    }                         // jthread дождётся сам, в деструкторе\n    std::cout << \"конец\\n\";\n}\n```\nСтроки «main» и «поток 1» могут появиться в **любом порядке**: кто успел первым, решает операционная система. А вот «конец» всегда последний.\n\nМетод `join()` ждёт завершения потока. Если забыть о нём, деструктор `std::thread` аварийно остановит программу. Поэтому с C++20 берите `std::jthread`: это RAII для потока, он вызывает `join` сам.\n\nАргументы копируются в поток. Чтобы передать ссылку, оберните её: `std::ref(x)`. Следите, чтобы переменная прожила дольше потока.\n\nСколько потоков запускать? Примерно столько, сколько ядер: `std::thread::hardware_concurrency()`. Тысяча потоков работу замедлит: система будет тратить время на переключение.\n\n## Гонка данных\n**Гонка данных** возникает, когда два потока обращаются к одной переменной, хотя бы один пишет, и порядок ничем не защищён:\n```text\nint counter = 0;\nauto add = [&] { for (int i = 0; i < 100000; i++) counter++; };\nstd::jthread a(add);\nstd::jthread b(add); // ОШИБКА: оба меняют counter без защиты\n```\nКажется, что итог — 200000. Но `counter++` — это **три** действия: прочитать, прибавить, записать. Они могут перемешаться:\n- поток A прочитал 5;\n- поток B прочитал 5;\n- A записал 6;\n- B записал 6.\n\nДва увеличения, а счётчик вырос на один. Это потерянное обновление. По стандарту гонка — **неопределённое поведение**: сегодня ответ верный, завтра нет. Такие ошибки находит ThreadSanitizer: соберите программу с `-fsanitize=thread`.\n\nЕсли все потоки только читают, гонки нет.\n\n## std::mutex и lock_guard\n**Мьютекс** — это замок. Пока один поток держит его закрытым, остальные ждут у двери:\n```text\n#include <iostream>\n#include <mutex>\n#include <thread>\n\nint main() {\n    int counter = 0;\n    std::mutex m;\n    auto add = [&] {\n        for (int i = 0; i < 100000; i++) {\n            std::lock_guard lock(m);  // закрыли\n            counter++;\n        }                             // открыли\n    };\n    {\n        std::jthread a(add);\n        std::jthread b(add);\n    }\n    std::cout << counter << \"\\n\"; // всегда 200000\n}\n```\nУ мьютекса есть методы `lock()` и `unlock()`, но вручную их не вызывают: исключение или ранний `return` оставят замок закрытым навсегда. `std::lock_guard` — снова RAII: закрывает в конструкторе, открывает в деструкторе.\n\nПравила хорошего замка:\n- защищайте **все** обращения к данным, и чтение тоже;\n- держите замок как можно меньше, без ввода-вывода и долгих расчётов внутри;\n- храните мьютекс рядом с данными, в одном классе.\n\n## Взаимная блокировка\nПоток A закрыл замок 1 и ждёт замок 2. Поток B закрыл замок 2 и ждёт замок 1. Никто не уступит, программа зависла. Это **взаимная блокировка** (deadlock).\n\nИзбежать её просто. Либо все потоки берут замки **в одном и том же порядке**, либо берут их разом через `std::scoped_lock`:\n```text\nstruct Account {\n    std::mutex m;\n    int money = 0;\n};\n\nvoid transfer(Account& from, Account& to, int sum) {\n    std::scoped_lock lock(from.m, to.m); // берёт оба замка безопасно\n    from.money -= sum;\n    to.money += sum;\n}\n```\nПереводы навстречу друг другу здесь не зависнут. Только не переводите со счёта на него же: закрыть один мьютекс дважды в одном потоке нельзя.\n\n## std::condition_variable\nЧасто поток должен ждать **события**: «в очереди появилась работа». Проверять в цикле без остановки — впустую греть процессор. `std::condition_variable` усыпляет поток до сигнала:\n```text\n#include <condition_variable>\n#include <iostream>\n#include <mutex>\n#include <queue>\n#include <thread>\n\nstd::queue<int> tasks;\nbool finished = false;\nstd::mutex m;\nstd::condition_variable cv;\n\nvoid producer() {\n    for (int i = 1; i <= 3; i++) {\n        {\n            std::lock_guard lock(m);\n            tasks.push(i);\n        }\n        cv.notify_one();          // разбудить одного\n    }\n    {\n        std::lock_guard lock(m);\n        finished = true;\n    }\n    cv.notify_all();              // разбудить всех\n}\n\nvoid consumer() {\n    while (true) {\n        std::unique_lock lock(m);\n        cv.wait(lock, [] { return !tasks.empty() || finished; });\n        if (tasks.empty()) {\n            return;               // работы больше не будет\n        }\n        int x = tasks.front();\n        tasks.pop();\n        lock.unlock();            // дальше замок не нужен\n        std::cout << \"готово \" << x << \"\\n\";\n    }\n}\n\nint main() {\n    std::jthread c(consumer);\n    std::jthread p(producer);\n}\n// готово 1\n// готово 2\n// готово 3\n```\nМетод `wait` открывает замок, засыпает, а проснувшись, снова закрывает его и проверяет условие. Условие-лямбда **обязательно**: поток может проснуться и без сигнала, а сигнал может прийти раньше, чем начали ждать. Здесь нужен `std::unique_lock`: в отличие от `lock_guard`, его можно открывать и закрывать по ходу дела.\n\nСхема «один кладёт, другой забирает» называется **поставщик и потребитель**.\n\n## std::atomic\nДля одной простой переменной замок тяжеловат. `std::atomic<int>` выполняет `++`, `+=`, чтение и запись **неделимо**: другой поток не вклинится в середину.\n```text\nstd::atomic<int> counter = 0;\nauto add = [&] {\n    for (int i = 0; i < 100000; i++) {\n        counter++;\n    }\n};\n{\n    std::jthread a(add);\n    std::jthread b(add);\n}\nstd::cout << counter << \"\\n\"; // 200000\n```\nНеделима только **одна операция**. Запись `counter = counter + 1` — это уже две: чтение и запись, и обновление может потеряться. Если связаны две переменные, нужен мьютекс.\n\nСложные изменения делают через **сравнение с обменом**: `compare_exchange_strong(старое, новое)`. Он записывает новое, только если значение всё ещё равно старому, и возвращает `true`. Иначе кто-то успел раньше: метод вернёт `false` и положит в переменную «старое» текущее значение, чтобы попробовать снова.\n\n## std::async и std::future\nПоток не умеет возвращать результат. Это делает `std::async` из `<future>`: он запускает функцию и сразу отдаёт `std::future` — «квитанцию» на будущий ответ:\n```text\nstd::vector<int> v(1000, 1);\nauto middle = v.begin() + 500;\nstd::future<int> left = std::async(std::launch::async, [&] {\n    return std::accumulate(v.begin(), middle, 0);\n});\nint right = std::accumulate(middle, v.end(), 0);\nstd::cout << left.get() + right << \"\\n\"; // 1000\n```\nМетод `get()` ждёт и возвращает ответ, вызвать его можно один раз. Если функция бросила исключение, `get()` бросит его у вас. Гонки нет: половины читаются, ничего общего не меняется.\n\nСохраняйте `future` в переменную. Иначе он уничтожится в той же строке, а его деструктор дождётся конца работы, и параллельности не будет.\n\n## Пул потоков\nСоздание потока стоит времени. **Пул потоков** создаёт несколько рабочих один раз и раздаёт им задачи из очереди. Это всё, что вы изучили, в одном классе:\n```text\nclass ThreadPool {\n    std::queue<std::function<void()>> tasks;\n    std::mutex m;\n    std::condition_variable cv;\n    bool stop = false;\n    std::vector<std::jthread> workers; // последним: уничтожится первым\n\n    void run() {\n        while (true) {\n            std::function<void()> task;\n            {\n                std::unique_lock lock(m);\n                cv.wait(lock, [this] { return stop || !tasks.empty(); });\n                if (tasks.empty()) {\n                    return;\n                }\n                task = std::move(tasks.front());\n                tasks.pop();\n            }\n            task(); // выполняем без замка\n        }\n    }\n\npublic:\n    explicit ThreadPool(int n) {\n        for (int i = 0; i < n; i++) {\n            workers.emplace_back([this] { run(); });\n        }\n    }\n    void add(std::function<void()> task) {\n        {\n            std::lock_guard lock(m);\n            tasks.push(std::move(task));\n        }\n        cv.notify_one();\n    }\n    ~ThreadPool() {\n        {\n            std::lock_guard lock(m);\n            stop = true;\n        }\n        cv.notify_all();\n    }\n};\n```\nДеструктор просит закончить, рабочие доделывают очередь и выходят, `jthread` их дожидается. В стандартной библиотеке пула пока нет, в проектах берут готовые: Boost.Asio, oneTBB.\n\n## Итоги\n- `std::jthread` запускает поток и сам его дожидается.\n- Гонка данных — неопределённое поведение; общие изменяемые данные защищают.\n- Мьютекс закрывают через `lock_guard`, несколько сразу — через `scoped_lock`.\n- `condition_variable` ждёт события, условие проверяют всегда.\n- `atomic` — для одной переменной, `async` и `future` — для результата.\n- Лучшая защита — не делить изменяемые данные: дайте каждому потоку свою часть.",
  "tasks": [
   {
    "q": "Смоделируйте потерянные обновления. Каждый поток увеличивает общий счётчик двумя шагами: read — прочитать счётчик в свою переменную, write — записать в счётчик своё значение плюс один. Порядок шагов дан.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000). Дальше n строк: «read T» или «write T», где T — номер потока (от 1 до 10). Каждой записи предшествует чтение того же потока. Счётчик сначала равен 0.\n\nВыходные данные:\nДве строки: «Счётчик: C» и «Потеряно: L» — на сколько записей больше, чем значение счётчика.",
    "lang": "cpp",
    "starter": "#include <array>\n#include <iostream>\n#include <string>\n\nint main() {\n    int n = 0, counter = 0;\n    std::cin >> n;\n    std::array<int, 11> local{}; // своя переменная у каждого потока\n}",
    "solution": "#include <array>\n#include <iostream>\n#include <string>\n\nint main() {\n    int n = 0, counter = 0, writes = 0;\n    std::cin >> n;\n    std::array<int, 11> local{};\n    for (int i = 0; i < n; i++) {\n        std::string step;\n        int t = 0;\n        std::cin >> step >> t;\n        if (step == \"read\") {\n            local[t] = counter;\n        } else {\n            counter = local[t] + 1;\n            writes++;\n        }\n    }\n    std::cout << \"Счётчик: \" << counter << \"\\n\";\n    std::cout << \"Потеряно: \" << writes - counter << \"\\n\";\n}",
    "method": "Поток пишет не «текущее плюс один», а «то, что я когда-то прочитал, плюс один». Если между чтением и записью успел вклиниться другой, его работа стирается. Мьютекс или atomic делают пару шагов неделимой.",
    "tests": [
     {
      "input": "4\nread 1\nread 2\nwrite 1\nwrite 2",
      "expected": "Счётчик: 1\nПотеряно: 1"
     },
     {
      "input": "4\nread 1\nwrite 1\nread 2\nwrite 2",
      "expected": "Счётчик: 2\nПотеряно: 0"
     },
     {
      "input": "6\nread 3\nread 1\nwrite 1\nread 1\nwrite 1\nwrite 3",
      "expected": "Счётчик: 1\nПотеряно: 2"
     }
    ]
   },
   {
    "q": "Класс FakeMutex изображает замок. Функция process забывает открыть его, если число отрицательное. Напишите класс Guard — упрощённый lock_guard — и примените его в process. Вызовы lock и unlock внутри process уберите.\n\nВходные данные:\nЦелые числа через пробел до конца ввода (от 1 до 100 чисел, от -1000 до 1000).\n\nВыходные данные:\nДля каждого числа строка «обработано X» или «ошибка X» для отрицательных. Если замок остался закрытым, заготовка печатает «зависли» и останавливается. В последней строке «Открыт: 1».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <stdexcept>\n\nstruct FakeMutex {\n    bool locked = false;\n    void lock() {\n        if (locked) {\n            throw std::logic_error(\"зависли\");\n        }\n        locked = true;\n    }\n    void unlock() { locked = false; }\n};\n\n// класс Guard\n\nvoid process(FakeMutex& m, int x) {\n    m.lock();\n    if (x < 0) {\n        throw std::runtime_error(\"ошибка\");\n    }\n    std::cout << \"обработано \" << x << \"\\n\";\n    m.unlock();\n}\n\nint main() {\n    FakeMutex m;\n    int x = 0;\n    try {\n        while (std::cin >> x) {\n            try {\n                process(m, x);\n            } catch (const std::runtime_error& e) {\n                std::cout << e.what() << \" \" << x << \"\\n\";\n            }\n        }\n    } catch (const std::logic_error& e) {\n        std::cout << e.what() << \"\\n\";\n    }\n    std::cout << \"Открыт: \" << !m.locked << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <stdexcept>\n\nstruct FakeMutex {\n    bool locked = false;\n    void lock() {\n        if (locked) {\n            throw std::logic_error(\"зависли\");\n        }\n        locked = true;\n    }\n    void unlock() { locked = false; }\n};\n\nclass Guard {\n    FakeMutex& mutex;\npublic:\n    explicit Guard(FakeMutex& m) : mutex(m) { mutex.lock(); }\n    ~Guard() { mutex.unlock(); }\n    Guard(const Guard&) = delete;\n    Guard& operator=(const Guard&) = delete;\n};\n\nvoid process(FakeMutex& m, int x) {\n    Guard guard(m);\n    if (x < 0) {\n        throw std::runtime_error(\"ошибка\");\n    }\n    std::cout << \"обработано \" << x << \"\\n\";\n}\n\nint main() {\n    FakeMutex m;\n    int x = 0;\n    try {\n        while (std::cin >> x) {\n            try {\n                process(m, x);\n            } catch (const std::runtime_error& e) {\n                std::cout << e.what() << \" \" << x << \"\\n\";\n            }\n        }\n    } catch (const std::logic_error& e) {\n        std::cout << e.what() << \"\\n\";\n    }\n    std::cout << \"Открыт: \" << !m.locked << \"\\n\";\n}",
    "method": "Деструктор вызывается при любом выходе, в том числе при раскрутке стека после исключения. Копировать Guard нельзя: две копии открыли бы замок дважды. Не забудьте дать объекту имя: запись Guard{m}; создала бы временный объект, и замок открылся бы сразу же.",
    "tests": [
     {
      "input": "1 -2 3",
      "expected": "обработано 1\nошибка -2\nобработано 3\nОткрыт: 1"
     },
     {
      "input": "-5",
      "expected": "ошибка -5\nОткрыт: 1"
     },
     {
      "input": "0 7",
      "expected": "обработано 0\nобработано 7\nОткрыт: 1"
     }
    ]
   },
   {
    "q": "Смоделируйте мьютекс с честной очередью. Если замок занят, поток встаёт в очередь. При открытии замок сразу получает первый из очереди.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n команд «lock T» или «unlock T» (T от 1 до 100). Поток, который ждёт или держит замок, lock не вызывает.\n\nВыходные данные:\nДля lock строка «T вошёл» или «T ждёт». Для unlock строка «T вышел», а если замок перешёл к другому, ещё строка «U вошёл». Если unlock вызвал не владелец, строка «T не владелец». В последней строке «Ждут: K».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <queue>\n#include <string>\n\nclass FairMutex {\n    int owner = 0; // 0 — замок свободен\n    std::queue<int> waiting;\npublic:\n    void lock(int t);\n    void unlock(int t);\n    std::size_t waitingCount() const { return waiting.size(); }\n};\n\n// опишите методы\n\nint main() {\n    FairMutex m;\n}",
    "solution": "#include <iostream>\n#include <queue>\n#include <string>\n\nclass FairMutex {\n    int owner = 0;\n    std::queue<int> waiting;\npublic:\n    void lock(int t) {\n        if (owner == 0) {\n            owner = t;\n            std::cout << t << \" вошёл\\n\";\n        } else {\n            waiting.push(t);\n            std::cout << t << \" ждёт\\n\";\n        }\n    }\n    void unlock(int t) {\n        if (owner != t) {\n            std::cout << t << \" не владелец\\n\";\n            return;\n        }\n        std::cout << t << \" вышел\\n\";\n        owner = 0;\n        if (!waiting.empty()) {\n            owner = waiting.front();\n            waiting.pop();\n            std::cout << owner << \" вошёл\\n\";\n        }\n    }\n    std::size_t waitingCount() const { return waiting.size(); }\n};\n\nint main() {\n    FairMutex m;\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string command;\n        int t = 0;\n        std::cin >> command >> t;\n        if (command == \"lock\") {\n            m.lock(t);\n        } else {\n            m.unlock(t);\n        }\n    }\n    std::cout << \"Ждут: \" << m.waitingCount() << \"\\n\";\n}",
    "method": "Замок помнит владельца, а очередь — порядок ожидания. Настоящий std::mutex честного порядка не обещает: следующим может войти любой из ждущих. Открывать чужой настоящий мьютекс нельзя, это неопределённое поведение, а наша модель просто сообщает об ошибке.",
    "tests": [
     {
      "input": "5\nlock 1\nlock 2\nlock 3\nunlock 2\nunlock 1",
      "expected": "1 вошёл\n2 ждёт\n3 ждёт\n2 не владелец\n1 вышел\n2 вошёл\nЖдут: 1"
     },
     {
      "input": "2\nlock 7\nunlock 7",
      "expected": "7 вошёл\n7 вышел\nЖдут: 0"
     },
     {
      "input": "1\nunlock 4",
      "expected": "4 не владелец\nЖдут: 0"
     }
    ]
   },
   {
    "q": "Большую сумму делят между потоками. Разбейте n чисел на k частей, идущих подряд: размеры отличаются не больше чем на 1, длинные части стоят первыми. Каждая часть считается отдельно, как в std::async, потом результаты складываются.\n\nВходные данные:\nВ первой строке два целых числа n и k (k от 1 до n, n до 1000). Во второй n целых чисел через пробел (от -1000 до 1000).\n\nВыходные данные:\nДля каждой части строка «поток I: [A, B) сумма S», где I с 1, A — индекс первого элемента с нуля, B — индекс за последним. В последней строке «Итог: T».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <span>\n#include <vector>\n\nint sum(std::span<const int> part) {\n    return 0;\n}\n\nint main() {\n    int n = 0, k = 0;\n    std::cin >> n >> k;\n    std::vector<int> v(n);\n}",
    "solution": "#include <iostream>\n#include <span>\n#include <vector>\n\nint sum(std::span<const int> part) {\n    int total = 0;\n    for (int x : part) {\n        total += x;\n    }\n    return total;\n}\n\nint main() {\n    int n = 0, k = 0;\n    std::cin >> n >> k;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    std::span<const int> all(v);\n    int begin = 0, result = 0;\n    for (int i = 0; i < k; i++) {\n        int size = n / k + (i < n % k ? 1 : 0);\n        int part = sum(all.subspan(begin, size));\n        std::cout << \"поток \" << i + 1 << \": [\" << begin << \", \" << begin + size\n                  << \") сумма \" << part << \"\\n\";\n        result += part;\n        begin += size;\n    }\n    std::cout << \"Итог: \" << result << \"\\n\";\n}",
    "method": "Каждая часть получает n / k элементов, а остаток раздаём по одному первым частям. Части не пересекаются, и у каждой своя переменная для суммы, поэтому в настоящей программе гонки бы не было. Складывать ответы должен уже один поток.",
    "tests": [
     {
      "input": "5 2\n1 2 3 4 5",
      "expected": "поток 1: [0, 3) сумма 6\nпоток 2: [3, 5) сумма 9\nИтог: 15"
     },
     {
      "input": "3 3\n7 -7 1",
      "expected": "поток 1: [0, 1) сумма 7\nпоток 2: [1, 2) сумма -7\nпоток 3: [2, 3) сумма 1\nИтог: 1"
     },
     {
      "input": "4 1\n1 1 1 1",
      "expected": "поток 1: [0, 4) сумма 4\nИтог: 4"
     }
    ]
   },
   {
    "q": "Смоделируйте атомарную переменную и сравнение с обменом. Команда «load T» — поток T запоминает текущее значение. Команда «cas T D» — поток пытается записать своё запомненное значение плюс D: это удаётся, только если переменная всё ещё равна запомненному. При неудаче поток запоминает текущее значение.\n\nВходные данные:\nВ первой строке два целых числа: начальное значение и количество команд n (от 1 до 100). Дальше n команд, T от 1 до 10, D от -100 до 100. Запомненные значения сначала равны 0.\n\nВыходные данные:\nДля каждой команды cas строка «T: ок V» с новым значением или «T: повтор, сейчас V» с текущим. В последней строке «Значение: V».",
    "lang": "cpp",
    "starter": "#include <array>\n#include <iostream>\n#include <string>\n\nclass FakeAtomic {\n    int value;\npublic:\n    explicit FakeAtomic(int v) : value(v) {}\n    int load() const { return value; }\n    bool compareExchange(int& expected, int desired) {\n        return false;\n    }\n};\n\nint main() {\n}",
    "solution": "#include <array>\n#include <iostream>\n#include <string>\n\nclass FakeAtomic {\n    int value;\npublic:\n    explicit FakeAtomic(int v) : value(v) {}\n    int load() const { return value; }\n    bool compareExchange(int& expected, int desired) {\n        if (value == expected) {\n            value = desired;\n            return true;\n        }\n        expected = value;\n        return false;\n    }\n};\n\nint main() {\n    int start = 0, n = 0;\n    std::cin >> start >> n;\n    FakeAtomic a(start);\n    std::array<int, 11> seen{};\n    for (int i = 0; i < n; i++) {\n        std::string command;\n        int t = 0;\n        std::cin >> command >> t;\n        if (command == \"load\") {\n            seen[t] = a.load();\n            continue;\n        }\n        int d = 0;\n        std::cin >> d;\n        if (a.compareExchange(seen[t], seen[t] + d)) {\n            std::cout << t << \": ок \" << a.load() << \"\\n\";\n        } else {\n            std::cout << t << \": повтор, сейчас \" << a.load() << \"\\n\";\n        }\n    }\n    std::cout << \"Значение: \" << a.load() << \"\\n\";\n}",
    "method": "Параметр expected передаётся по ссылке: при неудаче в него записывается свежее значение, и следующая попытка уже может удаться. Обновление не теряется, потому что устаревшую запись переменная отвергает. Запомненное значение после успеха не меняется само, поэтому следующий cas без load обычно не проходит.",
    "tests": [
     {
      "input": "10 5\nload 1\nload 2\ncas 1 5\ncas 2 1\ncas 2 1",
      "expected": "1: ок 15\n2: повтор, сейчас 15\n2: ок 16\nЗначение: 16"
     },
     {
      "input": "0 1\ncas 3 7",
      "expected": "3: ок 7\nЗначение: 7"
     },
     {
      "input": "1 3\nload 1\ncas 1 1\ncas 1 1",
      "expected": "1: ок 2\n1: повтор, сейчас 2\nЗначение: 2"
     }
    ]
   },
   {
    "q": "Смоделируйте ограниченную очередь между поставщиками и потребителями. Команда «put X»: если есть место, число кладётся, иначе поставщик засыпает вместе со своим числом. Команда «get»: если очередь не пуста, берётся первое число, иначе потребитель засыпает. После удачного get проснувшийся первым поставщик кладёт своё число. При put, когда есть спящий потребитель, число сразу забирает он.\n\nВходные данные:\nВ первой строке два целых числа: вместимость c (от 1 до 100) и количество команд n (от 1 до 100). Дальше n команд: «put X» (X от 1 до 1000) или «get».\n\nВыходные данные:\nДля put: «положено X», «отдано X» (забрал спящий) или «поставщик спит». Для get: «взято X» или «потребитель спит»; если при этом проснулся поставщик, ещё строка «положено Y». В последней строке «В очереди: K».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <queue>\n#include <string>\n\nclass Channel {\n    std::queue<int> items;\n    std::queue<int> sleepingPuts; // числа спящих поставщиков\n    int sleepingGets = 0;\n    std::size_t capacity;\npublic:\n    explicit Channel(std::size_t c) : capacity(c) {}\n    // put, get, size\n};\n\nint main() {\n}",
    "solution": "#include <iostream>\n#include <queue>\n#include <string>\n\nclass Channel {\n    std::queue<int> items;\n    std::queue<int> sleepingPuts;\n    int sleepingGets = 0;\n    std::size_t capacity;\npublic:\n    explicit Channel(std::size_t c) : capacity(c) {}\n\n    void put(int x) {\n        if (sleepingGets > 0) {\n            sleepingGets--;\n            std::cout << \"отдано \" << x << \"\\n\";\n        } else if (items.size() < capacity) {\n            items.push(x);\n            std::cout << \"положено \" << x << \"\\n\";\n        } else {\n            sleepingPuts.push(x);\n            std::cout << \"поставщик спит\\n\";\n        }\n    }\n    void get() {\n        if (items.empty()) {\n            sleepingGets++;\n            std::cout << \"потребитель спит\\n\";\n            return;\n        }\n        std::cout << \"взято \" << items.front() << \"\\n\";\n        items.pop();\n        if (!sleepingPuts.empty()) {\n            int x = sleepingPuts.front();\n            sleepingPuts.pop();\n            items.push(x);\n            std::cout << \"положено \" << x << \"\\n\";\n        }\n    }\n    std::size_t size() const { return items.size(); }\n};\n\nint main() {\n    std::size_t c = 0;\n    int n = 0;\n    std::cin >> c >> n;\n    Channel channel(c);\n    for (int i = 0; i < n; i++) {\n        std::string command;\n        std::cin >> command;\n        if (command == \"put\") {\n            int x = 0;\n            std::cin >> x;\n            channel.put(x);\n        } else {\n            channel.get();\n        }\n    }\n    std::cout << \"В очереди: \" << channel.size() << \"\\n\";\n}",
    "method": "В настоящей программе здесь два объекта condition_variable: «есть место» и «есть данные». Спящие поставщики бывают только при полной очереди, спящие потребители — только при пустой, поэтому случаи не пересекаются. Ограничение размера не даёт быстрому поставщику занять всю память.",
    "tests": [
     {
      "input": "1 4\nput 5\nput 6\nget\nget",
      "expected": "положено 5\nпоставщик спит\nвзято 5\nположено 6\nвзято 6\nВ очереди: 0"
     },
     {
      "input": "2 3\nget\nput 1\nput 2",
      "expected": "потребитель спит\nотдано 1\nположено 2\nВ очереди: 1"
     },
     {
      "input": "3 2\nput 9\nput 8",
      "expected": "положено 9\nположено 8\nВ очереди: 2"
     }
    ]
   },
   {
    "q": "Найдите взаимную блокировку. Каждый поток либо работает, либо ждёт замок, который держит другой поток. Поток зависает навсегда, только если цепочка ожиданий замыкается в круг.\n\nВходные данные:\nВ первой строке два целых числа: количество потоков n (от 1 до 1000) и количество ожиданий m (от 0 до n). Дальше m строк «A B»: поток A ждёт замок, который держит поток B (A и B разные). Каждый поток ждёт не больше одного замка.\n\nВыходные данные:\nСтрока «Блокировка: » и номера потоков круга через пробел, начиная с наименьшего, дальше по порядку ожидания. Если кругов несколько, выведите тот, где есть самый маленький номер. Если кругов нет, строка «Блокировки нет».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <vector>\n\nint main() {\n    int n = 0, m = 0;\n    std::cin >> n >> m;\n    std::vector<int> waitsFor(n + 1, 0); // 0 — поток работает\n}",
    "solution": "#include <iostream>\n#include <vector>\n\nint main() {\n    int n = 0, m = 0;\n    std::cin >> n >> m;\n    std::vector<int> waitsFor(n + 1, 0);\n    for (int i = 0; i < m; i++) {\n        int a = 0, b = 0;\n        std::cin >> a >> b;\n        waitsFor[a] = b;\n    }\n    for (int start = 1; start <= n; start++) {\n        std::vector<int> circle = {start};\n        int t = waitsFor[start];\n        while (t != 0 && t != start && circle.size() <= waitsFor.size()) {\n            circle.push_back(t);\n            t = waitsFor[t];\n        }\n        if (t == start) {\n            std::cout << \"Блокировка:\";\n            for (int x : circle) {\n                std::cout << \" \" << x;\n            }\n            std::cout << \"\\n\";\n            return 0;\n        }\n    }\n    std::cout << \"Блокировки нет\\n\";\n}",
    "method": "Из каждого потока идём по ожиданиям. Вернулись в начало — он в круге. Дошли до работающего — круга нет. Можно попасть и в чужой круг, не возвращаясь в начало, поэтому длину пути ограничиваем. Перебор по возрастанию сразу даёт круг с наименьшим номером, причём начинается он именно с него.",
    "tests": [
     {
      "input": "4 3\n1 2\n2 3\n3 2",
      "expected": "Блокировка: 2 3"
     },
     {
      "input": "3 2\n1 2\n2 3",
      "expected": "Блокировки нет"
     },
     {
      "input": "5 5\n5 1\n1 4\n4 5\n2 3\n3 2",
      "expected": "Блокировка: 1 4 5"
     }
    ]
   },
   {
    "q": "Смоделируйте планировщик на одном ядре. Потоки стоят в очереди по номерам. Первый работает не дольше q миллисекунд. Если он не закончил, то встаёт в конец очереди, и ядро получает следующий.\n\nВходные данные:\nВ первой строке два целых числа: количество потоков n (от 1 до 100) и q (от 1 до 100). Во второй n целых чисел — сколько миллисекунд работы у каждого потока (от 1 до 1000).\n\nВыходные данные:\nСтроки «поток I закончил в T» в порядке завершения. В последней строке «Переключений: K» — сколько раз ядро переходило от одного потока к другому.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <queue>\n#include <vector>\n\nstruct Job {\n    int id;\n    int left;\n};\n\nint main() {\n    int n = 0, q = 0;\n    std::cin >> n >> q;\n    std::queue<Job> ready;\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <queue>\n\nstruct Job {\n    int id;\n    int left;\n};\n\nint main() {\n    int n = 0, q = 0;\n    std::cin >> n >> q;\n    std::queue<Job> ready;\n    for (int i = 1; i <= n; i++) {\n        int work = 0;\n        std::cin >> work;\n        ready.push({i, work});\n    }\n    int time = 0, switches = 0, previous = 0;\n    while (!ready.empty()) {\n        Job job = ready.front();\n        ready.pop();\n        if (previous != 0 && previous != job.id) {\n            switches++;\n        }\n        previous = job.id;\n        int slice = std::min(q, job.left);\n        time += slice;\n        job.left -= slice;\n        if (job.left > 0) {\n            ready.push(job);\n        } else {\n            std::cout << \"поток \" << job.id << \" закончил в \" << time << \"\\n\";\n        }\n    }\n    std::cout << \"Переключений: \" << switches << \"\\n\";\n}",
    "method": "Так операционная система создаёт впечатление, что на одном ядре всё идёт одновременно. Последний оставшийся поток снова получает ядро сам после себя, это не переключение, поэтому помним предыдущий номер. Чем меньше q, тем отзывчивее программа, но тем больше переключений.",
    "tests": [
     {
      "input": "3 2\n3 1 4",
      "expected": "поток 2 закончил в 3\nпоток 1 закончил в 6\nпоток 3 закончил в 8\nПереключений: 4"
     },
     {
      "input": "1 5\n12",
      "expected": "поток 1 закончил в 12\nПереключений: 0"
     },
     {
      "input": "2 10\n4 6",
      "expected": "поток 1 закончил в 4\nпоток 2 закончил в 10\nПереключений: 1"
     }
    ]
   },
   {
    "q": "Смоделируйте пул потоков. Задачи берутся из очереди по порядку. Каждую получает рабочий, который освободится раньше всех, а при равенстве — с меньшим номером.\n\nВходные данные:\nВ первой строке два целых числа: количество рабочих k (от 1 до 100) и количество задач n (от 1 до 1000). Во второй n целых чисел — длительности задач (от 1 до 1000).\n\nВыходные данные:\nДля каждой задачи строка «задача I: рабочий W, с A до B». В последней строке «Всего: T, ускорение X», где T — время окончания последней задачи, X — сумма длительностей, делённая на T, с двумя знаками после точки.",
    "lang": "cpp",
    "starter": "#include <functional>\n#include <iomanip>\n#include <iostream>\n#include <queue>\n#include <utility>\n#include <vector>\n\nint main() {\n    int k = 0, n = 0;\n    std::cin >> k >> n;\n    // пара: когда освободится, номер рабочего; наверху — наименьшая\n    std::priority_queue<std::pair<int, int>, std::vector<std::pair<int, int>>, std::greater<>> workers;\n}",
    "solution": "#include <algorithm>\n#include <functional>\n#include <iomanip>\n#include <iostream>\n#include <queue>\n#include <utility>\n#include <vector>\n\nint main() {\n    int k = 0, n = 0;\n    std::cin >> k >> n;\n    std::priority_queue<std::pair<int, int>, std::vector<std::pair<int, int>>, std::greater<>> workers;\n    for (int i = 1; i <= k; i++) {\n        workers.push({0, i});\n    }\n    int finish = 0, work = 0;\n    for (int i = 1; i <= n; i++) {\n        int length = 0;\n        std::cin >> length;\n        auto [start, worker] = workers.top();\n        workers.pop();\n        int end = start + length;\n        std::cout << \"задача \" << i << \": рабочий \" << worker << \", с \" << start << \" до \" << end << \"\\n\";\n        workers.push({end, worker});\n        finish = std::max(finish, end);\n        work += length;\n    }\n    std::cout << std::fixed << std::setprecision(2);\n    std::cout << \"Всего: \" << finish << \", ускорение \" << static_cast<double>(work) / finish << \"\\n\";\n}",
    "method": "Очередь с приоритетом хранит пары «время, номер» и отдаёт самую раннюю, а при равном времени — с меньшим номером. Ускорение почти никогда не равно числу рабочих: длинная задача в конце заставляет остальных простаивать.",
    "tests": [
     {
      "input": "2 3\n5 2 4",
      "expected": "задача 1: рабочий 1, с 0 до 5\nзадача 2: рабочий 2, с 0 до 2\nзадача 3: рабочий 2, с 2 до 6\nВсего: 6, ускорение 1.83"
     },
     {
      "input": "3 2\n4 4",
      "expected": "задача 1: рабочий 1, с 0 до 4\nзадача 2: рабочий 2, с 0 до 4\nВсего: 4, ускорение 2.00"
     },
     {
      "input": "1 3\n1 2 3",
      "expected": "задача 1: рабочий 1, с 0 до 1\nзадача 2: рабочий 1, с 1 до 3\nзадача 3: рабочий 1, с 3 до 6\nВсего: 6, ускорение 1.00"
     }
    ]
   },
   {
    "q": "Докажите, что гонка опасна: переберите все возможные порядки шагов. Поток A увеличивает счётчик a раз, поток B — b раз. Каждое увеличение — это два шага: прочитать счётчик и записать прочитанное плюс один. Шаги одного потока идут по порядку, а шаги разных потоков могут перемешаться как угодно. Найдите, какие значения счётчика возможны в конце и сколько порядков к ним приводит.\n\nВходные данные:\nДва целых числа a и b через пробел (a от 1 до 4, b от 0 до 4). Счётчик сначала равен 0.\n\nВыходные данные:\nСтроки «значение: количество порядков» по возрастанию значений. В последней строке «Всего порядков: K».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <map>\n\nstd::map<int, int> results;\n\nstruct State {\n    int counter = 0;\n    int localA = 0, localB = 0; // что прочитал каждый поток\n    int stepsA = 0, stepsB = 0; // сколько шагов осталось\n};\n\nvoid explore(State s) {\n    // шагов не осталось — запишите результат\n    // иначе сделайте шаг потока A и шаг потока B по отдельности\n}\n\nint main() {\n}",
    "solution": "#include <iostream>\n#include <map>\n\nstd::map<int, int> results;\n\nstruct State {\n    int counter = 0;\n    int localA = 0, localB = 0;\n    int stepsA = 0, stepsB = 0;\n};\n\nvoid step(int& counter, int& local, int& steps) {\n    if (steps % 2 == 0) {\n        local = counter;\n    } else {\n        counter = local + 1;\n    }\n    steps--;\n}\n\nvoid explore(State s) {\n    if (s.stepsA == 0 && s.stepsB == 0) {\n        results[s.counter]++;\n        return;\n    }\n    if (s.stepsA > 0) {\n        State next = s;\n        step(next.counter, next.localA, next.stepsA);\n        explore(next);\n    }\n    if (s.stepsB > 0) {\n        State next = s;\n        step(next.counter, next.localB, next.stepsB);\n        explore(next);\n    }\n}\n\nint main() {\n    int a = 0, b = 0;\n    std::cin >> a >> b;\n    State start;\n    start.stepsA = 2 * a;\n    start.stepsB = 2 * b;\n    explore(start);\n    int total = 0;\n    for (const auto& [value, count] : results) {\n        std::cout << value << \": \" << count << \"\\n\";\n        total += count;\n    }\n    std::cout << \"Всего порядков: \" << total << \"\\n\";\n}",
    "method": "На каждом шаге решаем, кто ходит следующим, и рекурсивно пробуем оба варианта. Состояние передаём копией, чтобы ветки не мешали друг другу. Чётность оставшихся шагов говорит, читать сейчас или писать. Верный ответ a + b получается лишь в малой доле порядков, поэтому один удачный запуск ничего не доказывает.",
    "tests": [
     {
      "input": "1 1",
      "expected": "1: 4\n2: 2\nВсего порядков: 6"
     },
     {
      "input": "2 1",
      "expected": "1: 2\n2: 10\n3: 3\nВсего порядков: 15"
     },
     {
      "input": "1 0",
      "expected": "1: 1\nВсего порядков: 1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем std::jthread удобнее, чем std::thread?",
    "o": [
     "Работает быстрее обычного потока",
     "Не использует общую память",
     "Сам дожидается конца в деструкторе",
     "Защищает данные от гонки"
    ],
    "a": 2,
    "e": "jthread — это RAII для потока. Забытый join у std::thread аварийно останавливает программу."
   },
   {
    "q": "Когда возникает гонка данных?",
    "o": [
     "Один поток пишет, другой читает ту же переменную без защиты",
     "Два потока читают одну константу",
     "Два потока работают с разными векторами",
     "Один поток дважды меняет свою переменную"
    ],
    "a": 0,
    "e": "Нужны общая переменная, хотя бы одна запись и отсутствие защиты."
   },
   {
    "q": "Почему counter++ в двух потоках теряет обновления?",
    "o": [
     "Оператор ++ нельзя вызывать в потоке",
     "Чтение и запись — отдельные шаги, они перемешиваются",
     "У каждого потока своя копия counter",
     "Компилятор удаляет второе увеличение"
    ],
    "a": 1,
    "e": "Оба потока могут прочитать одно значение и записать одинаковый результат."
   },
   {
    "q": "Зачем нужен std::lock_guard, если у мьютекса есть lock и unlock?",
    "o": [
     "Он закрывает сразу все мьютексы программы",
     "Он позволяет войти двум потокам",
     "Он откроет замок при любом выходе",
     "Он работает без мьютекса"
    ],
    "a": 2,
    "e": "Деструктор сработает и при return, и при исключении."
   },
   {
    "q": "Что такое взаимная блокировка?",
    "o": [
     "Поток закончил работу раньше других",
     "Два потока записали одно и то же число",
     "Потоки ждут замки друг друга и не могут продолжить",
     "Мьютекс открыли дважды подряд"
    ],
    "a": 2,
    "e": "Помогают одинаковый порядок захвата или std::scoped_lock."
   },
   {
    "q": "Зачем cv.wait передают условие-лямбду?",
    "o": [
     "Чтобы задать время ожидания",
     "Чтобы выбрать, какой поток разбудить",
     "Поток может проснуться без нужного события",
     "Без лямбды мьютекс не закроется"
    ],
    "a": 2,
    "e": "После пробуждения условие проверяется, и если оно ложно, поток засыпает снова."
   },
   {
    "q": "Какая операция со std::atomic<int> x НЕ защищена от потери обновления?",
    "o": [
     "x++",
     "x = x + 1",
     "x += 5",
     "x--"
    ],
    "a": 1,
    "e": "Здесь две отдельные операции: чтение и запись. Между ними может вклиниться другой поток."
   },
   {
    "q": "Что делает метод get() у std::future?",
    "o": [
     "Сразу возвращает ноль, если ответа нет",
     "Ждёт окончания работы и возвращает результат",
     "Запускает функцию ещё раз",
     "Останавливает поток"
    ],
    "a": 1,
    "e": "Если функция бросила исключение, get бросит его в вызвавшем потоке."
   },
   {
    "q": "Зачем нужен пул потоков?",
    "o": [
     "Чтобы каждая задача получила новый поток",
     "Чтобы задачи выполнялись строго по одной",
     "Чтобы обойтись без очереди и мьютекса",
     "Чтобы не создавать поток для каждой задачи"
    ],
    "a": 3,
    "e": "Несколько рабочих создаются один раз и берут задачи из общей очереди."
   },
   {
    "q": "Что лучше всего защищает от ошибок с общими данными?",
    "o": [
     "Запуск как можно большего числа потоков",
     "Своя часть данных у каждого потока",
     "Пауза перед каждым обращением",
     "Повторный запуск программы при ошибке"
    ],
    "a": 1,
    "e": "Если потоки не делят изменяемые данные, гонке и блокировке просто неоткуда взяться."
   }
  ]
 },
 {
  "id": "cpp-6-2",
  "body": "## Почему одна и та же работа занимает разное время\nДве программы могут выполнить одинаковое число сложений, но одна окажется в десять раз быстрее. Причина обычно не в арифметике, а в **памяти**: процессор считает быстрее, чем получает данные.\n\nГлавное правило: сначала **правильно**, потом **понятно**, и только затем **быстро** — причём по результатам замера, а не на глаз.\n\n## Кэш процессора и расположение данных\nОперативная память большая, но далёкая: чтение из неё занимает около ста наносекунд. За это время процессор успел бы выполнить сотни операций. Поэтому внутри процессора есть **кэш** — маленькая очень быстрая память с копиями недавно прочитанных данных.\n\nДанные попадают в кэш не по одному числу, а **линиями**, обычно по 64 байта. Это 16 чисел `int`. Если вы прочитали `v[0]`, то `v[1]` … `v[15]` приехали вместе с ним почти бесплатно.\n\nЕсли нужные данные уже в кэше, это **попадание**, а если их приходится ждать — **промах**. Чем ближе лежат данные, которые нужны подряд, тем меньше промахов. Сравним два обхода таблицы 4000 на 4000:\n```text\n// таблица m лежит в одном векторе, строка за строкой\nfor (int r = 0; r < N; r++)          // по строкам\n    for (int c = 0; c < N; c++) sum += m[r * N + c];\n\nfor (int c = 0; c < N; c++)          // по столбцам\n    for (int r = 0; r < N; r++) sum += m[r * N + c];\n\nЗамер на одном компьютере, g++ -O2:\nпо строкам    9 мс\nпо столбцам 107 мс\n```\nСложений одинаково, 16 миллионов. Но второй обход прыгает на 4000 чисел вперёд, и почти каждое чтение — промах.\n\n### Плоская таблица\nВектор векторов хранит каждую строку в отдельном куске кучи. Один вектор с формулой индекса держит всё рядом:\n```cpp\nint rows = 2, cols = 3;\nstd::vector<int> table(rows * cols);\nfor (int r = 0; r < rows; r++) {\n    for (int c = 0; c < cols; c++) {\n        table[r * cols + c] = 10 * r + c;\n    }\n}\nstd::cout << table[1 * cols + 2] << \"\\n\"; // 12\nstd::cout << table.size() << \"\\n\";        // 6\n```\n\n### Почему vector обычно быстрее list\nУ `std::vector` элементы стоят подряд. У `std::list` каждый узел лежит в куче отдельно, и переход к следующему часто даёт промах. **Берите vector по умолчанию.**\n\nЕсли в цикле нужна только цена, а структура товара занимает 200 байт, в кэш попадает много ненужного. В таких местах хранят отдельный вектор цен.\n\n## reserve и лишние копии\nВектор хранит элементы в одном куске кучи. Когда место кончается, он берёт кусок побольше, переносит туда всё и освобождает старый. **Размер** `size()` — сколько элементов есть, **ёмкость** `capacity()` — сколько поместится без переезда.\n\nЁмкость растёт в несколько раз (в GCC и Clang — вдвое: 1, 2, 4, 8, 16…), поэтому `push_back` в среднем дешёвый. Но если количество известно заранее, переездов можно избежать совсем:\n```cpp\nstd::vector<int> v;\nv.reserve(1000);           // место под 1000 элементов\nconst int* before = v.data();\nfor (int i = 0; i < 1000; i++) {\n    v.push_back(i);\n}\nstd::cout << std::boolalpha << (before == v.data()) << \"\\n\"; // true\nstd::cout << v.size() << \"\\n\"; // 1000\n```\nАдрес данных не изменился, значит, переездов не было. Не путайте `reserve` и `resize`: первая готовит место, а размер остаётся нулём, вторая создаёт сами элементы.\n\nВторая скрытая трата — копии. Их легко сосчитать, если объект сам отмечает копирование:\n```cpp\n#include <iostream>\n#include <string>\n#include <vector>\n\nstruct Photo {\n    std::string data = \"пиксели\";\n    static inline int copies = 0;\n    Photo() = default;\n    Photo(const Photo& other) : data(other.data) { copies++; }\n};\n\nint main() {\n    std::vector<Photo> album(3);\n    for (Photo p : album) { }        // копия на каждом шаге\n    std::cout << Photo::copies << \"\\n\"; // 3\n    for (const Photo& p : album) { } // ссылка, копий нет\n    std::cout << Photo::copies << \"\\n\"; // 3\n}\n```\nГде копии прячутся чаще всего:\n- `for (auto x : items)` вместо `for (const auto& x : items)`;\n- параметр `std::string s` вместо `const std::string& s` или `std::string_view`;\n- перемещающий конструктор без `noexcept`: при переезде вектор тогда копирует элементы, чтобы не потерять данные при исключении.\n\n## Размер и выравнивание структур\nПроцессору удобно читать `int` с адреса, который делится на 4, а `double` — с адреса, который делится на 8. Это **выравнивание**. Чтобы его соблюсти, компилятор вставляет в структуру пустые байты. Порядок полей он менять не имеет права:\n```cpp\n#include <iostream>\n\nstruct Bad {\n    char a;    // 1 байт и 7 пустых\n    double b;  // 8 байт\n    char c;    // 1 байт и 3 пустых\n    int d;     // 4 байта\n};\n\nstruct Good {\n    double b;  // 8 байт\n    int d;     // 4 байта\n    char a;    // 1 байт\n    char c;    // 1 байт и 2 пустых в конце\n};\n\nint main() {\n    std::cout << sizeof(Bad) << \"\\n\";   // 24\n    std::cout << sizeof(Good) << \"\\n\";  // 16\n    std::cout << alignof(double) << \"\\n\"; // 8\n}\n```\nПравила простые. Поле начинается с адреса, который делится на его выравнивание. Размер всей структуры делится на самое большое выравнивание среди полей, иначе в массиве второй элемент встал бы криво.\n\nПоля от больших к маленьким — самый простой способ убрать пустоты. На миллионе объектов это 8 мегабайт.\n\n\n## Сложность против констант\nЗапись O(n log n) говорит, как растёт время, но молчит о **константе** — цене одного шага. Допустим, простой способ делает n·n дешёвых шагов, а умный — n·log n шагов, каждый в 20 раз дороже. При n = 10 первый тратит 100 единиц, второй около 660. При n = 100000 умный впереди в сотни раз.\n\nПоэтому:\n- для больших данных сначала выбирают алгоритм с меньшей сложностью;\n- для маленьких наборов побеждает простота: поиск перебором по вектору из десяти элементов часто быстрее `std::map`.\n\n## Профилирование и замеры\nОбычно почти всё время занимает малая часть кода, и угадать её трудно. Если функция съедает 5 % времени, то даже бесконечно быстрая её версия ускорит программу лишь на 5 %.\n\nСамый простой замер делают часами из `<chrono>`:\n```cpp\n#include <chrono>\n#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> v(1'000'000, 2);\n    auto start = std::chrono::steady_clock::now();\n    long long sum = 0;\n    for (int x : v) {\n        sum += x;\n    }\n    auto finish = std::chrono::steady_clock::now();\n    auto us = std::chrono::duration_cast<std::chrono::microseconds>(finish - start);\n    std::cout << sum << \"\\n\"; // 2000000\n    std::cerr << us.count() << \" мкс\\n\"; // время у каждого своё\n}\n```\n`steady_clock` никогда не идёт назад, а системные часы могут перевести. Как измерять честно:\n- собирайте с оптимизацией: замеры в отладочной сборке ничего не значат;\n- повторяйте замер несколько раз;\n- **используйте результат**, например напечатайте сумму, иначе компилятор выбросит ненужный цикл;\n- берите данные настоящего размера.\n\n**Профилировщик** показывает, в каких функциях программа проводит время. В Linux популярен `perf`:\n```bash\ng++ -O2 -g main.cpp -o app\nperf record -g ./app\nperf report\n```\nВ Visual Studio и Xcode профилировщики встроены.\n\n## Флаги оптимизации\nКомпилятор умеет сам улучшать код: убирать лишнее, подставлять функции на место вызова. Уровень задают флагом:\n- `-O0` — без оптимизации, быстрая сборка, удобно отлаживать. Это значение по умолчанию;\n- `-O2` — обычный выбор для готовой программы;\n- `-O3` — ещё больше приёмов, но не всегда быстрее `-O2`;\n- `-march=native` — команды именно вашего процессора, на другом программа может не запуститься;\n- `-flto` — оптимизация сразу по всем файлам программы.\n\nОптимизатор считает, что неопределённого поведения в программе нет. Поэтому ошибка, незаметная при `-O0`, может проявиться при `-O2`. Виноват при этом код, а не компилятор.\n\n## Битовые операции\nЦелое число — это набор битов. Операции над битами очень дёшевы и позволяют хранить много признаков в одном числе:\n- `a & b` — И: единица там, где она есть в обоих;\n- `a | b` — ИЛИ: единица хотя бы в одном;\n- `a ^ b` — исключающее ИЛИ: единица там, где биты разные;\n- `~a` — все биты наоборот;\n- `a << n` и `a >> n` — сдвиг влево и вправо, то есть умножение и деление на 2 в степени n.\n\n```cpp\nunsigned a = 0b1100, b = 0b1010;\nstd::cout << (a & b) << \" \" << (a | b) << \" \" << (a ^ b) << \"\\n\"; // 8 14 6\nstd::cout << (1u << 5) << \" \" << (40u >> 3) << \"\\n\";              // 32 5\n```\nСкобки нужны: знак `<<` у `std::cout` важнее, чем `&`. Типичная работа с флагами выглядит так:\n```cpp\nconst unsigned READ = 4, WRITE = 2, RUN = 1;\nunsigned rights = READ | RUN;       // собрать\nrights |= WRITE;                    // включить\nrights &= ~RUN;                     // выключить\nrights ^= READ;                     // переключить\nstd::cout << rights << \"\\n\";        // 2\nstd::cout << ((rights & WRITE) != 0) << \"\\n\"; // 1\n```\nПолезные функции из `<bit>` работают с беззнаковыми числами:\n```cpp\n#include <bit>\n\nstd::cout << std::popcount(13u) << \"\\n\";       // 3\nstd::cout << std::bit_width(13u) << \"\\n\";      // 4\nstd::cout << std::has_single_bit(16u) << \"\\n\"; // 1\n```\n`popcount` считает единицы, `bit_width` говорит, сколько битов нужно числу, `has_single_bit` проверяет степень двойки.\n\nЧисло от 0 до 2ⁿ−1 удобно считать **маской**: бит с номером i говорит, взят ли предмет i. Один цикл по маскам перебирает все наборы из n предметов:\n```cpp\nfor (unsigned mask = 0; mask < (1u << 2); mask++) {\n    std::cout << ((mask >> 0) & 1) << ((mask >> 1) & 1) << \" \";\n}\nstd::cout << \"\\n\"; // 00 10 01 11\n```\n> Сдвиг на число битов не меньше ширины типа — неопределённое поведение. Для `int` нельзя сдвигать на 32.\n\n\n## Типичные ошибки\n- Оптимизировать без замера и портить понятный код.\n- Звать `reserve(size() + 1)` в цикле: это ломает рост вдвое, и вектор переезжает каждый раз.\n- Забыть скобки: `x & 1 == 0` читается как `x & (1 == 0)`.\n\n## Итоги\n- Данные, которые нужны вместе, храните рядом; `vector` — выбор по умолчанию.\n- `reserve` убирает переезды, `const&` убирает копии.\n- Поля от больших к маленьким уменьшают структуру.\n- Сначала сложность, потом константы, и всё по замерам.\n- Для готовой программы — `-O2`, для отладки — `-O0 -g`.\n- Флаги в битах: `|` включает, `& ~` выключает, `^` переключает, `&` проверяет.",
  "tasks": [
   {
    "q": "Права доступа к файлу хранятся в одном числе: бит 4 — чтение, бит 2 — запись, бит 1 — запуск. Сначала добавьте одни права, затем уберите другие и выведите, что осталось. Используйте битовые операции.\n\n\nВходные данные:\nТри целых числа от 0 до 7 через пробел: текущие права, права для добавления, права для удаления.\n\n\nВыходные данные:\nВ первой строке новое число. Во второй слова «чтение», «запись», «запуск» через пробел в этом порядке, только для имеющихся прав. Если прав не осталось, вторая строка — «нет прав».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\nint main() {\n    unsigned rights = 0, add = 0, remove = 0;\n    std::cin >> rights >> add >> remove;\n    // включите биты add и выключите биты remove\n    std::cout << rights << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <string>\n\nint main() {\n    unsigned rights = 0, add = 0, remove = 0;\n    std::cin >> rights >> add >> remove;\n    rights |= add;\n    rights &= ~remove;\n    std::string text;\n    if (rights & 4) text += \"чтение \";\n    if (rights & 2) text += \"запись \";\n    if (rights & 1) text += \"запуск \";\n    if (text.empty()) {\n        text = \"нет прав\";\n    } else {\n        text.pop_back();\n    }\n    std::cout << rights << \"\\n\" << text << \"\\n\";\n}",
    "method": "Операция | включает нужные биты и не трогает остальные. Чтобы выключить биты, берём И с перевёрнутой маской. Проверка через & даёт ненулевое число, если бит включён.",
    "tests": [
     {
      "input": "4 3 2",
      "expected": "5\nчтение запуск"
     },
     {
      "input": "0 0 0",
      "expected": "0\nнет прав"
     },
     {
      "input": "6 0 4",
      "expected": "2\nзапись"
     }
    ]
   },
   {
    "q": "В списке номеров билетов каждый номер встречается ровно два раза, и только один — один раз. Найдите его за один проход и без дополнительного вектора или словаря. Подсказка: x ^ x равно нулю, а x ^ 0 равно x.\n\n\nВходные данные:\nВ первой строке нечётное целое число n (от 1 до 100000), во второй n целых чисел через пробел (от 0 до 1000000000).\n\n\nВыходные данные:\nДва числа через пробел: одиночный номер и количество единиц в его двоичной записи.",
    "lang": "cpp",
    "starter": "#include <bit>\n#include <iostream>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    unsigned result = 0;\n    // соедините все числа операцией ^\n}",
    "solution": "#include <bit>\n#include <iostream>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    unsigned result = 0;\n    for (int i = 0; i < n; i++) {\n        unsigned x = 0;\n        std::cin >> x;\n        result ^= x;\n    }\n    std::cout << result << \" \" << std::popcount(result) << \"\\n\";\n}",
    "method": "Порядок операций ^ не важен, поэтому одинаковые числа уничтожают друг друга, и остаётся одиночное. Памяти нужно только одно число, сколько бы билетов ни было. Единицы считает popcount.",
    "tests": [
     {
      "input": "5\n2 3 2 5 3",
      "expected": "5 2"
     },
     {
      "input": "1\n0",
      "expected": "0 0"
     },
     {
      "input": "3\n1024 7 7",
      "expected": "1024 1"
     }
    ]
   },
   {
    "q": "Программа считает общую длину слов, но незаметно копирует каждый объект два раза. Исправьте код так, чтобы копий не было совсем. Структуру Word и счётчик не меняйте.\n\n\nВходные данные:\nСлова через пробел до конца ввода (от 1 до 1000 слов латинскими буквами).\n\n\nВыходные данные:\nДве строки: «Длина: L» — сумма длин слов, и «Копий: 0».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <utility>\n#include <vector>\n\nstruct Word {\n    std::string text;\n    static inline int copies = 0;\n    explicit Word(std::string t) : text(std::move(t)) {}\n    Word(const Word& other) : text(other.text) { copies++; }\n    Word(Word&& other) noexcept = default;\n};\n\nstd::size_t totalLength(std::vector<Word> words) {\n    std::size_t total = 0;\n    for (auto word : words) {\n        total += word.text.size();\n    }\n    return total;\n}\n\nint main() {\n    std::vector<Word> words;\n    std::string s;\n    while (std::cin >> s) {\n        words.emplace_back(s);\n    }\n    std::cout << \"Длина: \" << totalLength(words) << \"\\n\";\n    std::cout << \"Копий: \" << Word::copies << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <string>\n#include <utility>\n#include <vector>\n\nstruct Word {\n    std::string text;\n    static inline int copies = 0;\n    explicit Word(std::string t) : text(std::move(t)) {}\n    Word(const Word& other) : text(other.text) { copies++; }\n    Word(Word&& other) noexcept = default;\n};\n\nstd::size_t totalLength(const std::vector<Word>& words) {\n    std::size_t total = 0;\n    for (const auto& word : words) {\n        total += word.text.size();\n    }\n    return total;\n}\n\nint main() {\n    std::vector<Word> words;\n    std::string s;\n    while (std::cin >> s) {\n        words.emplace_back(s);\n    }\n    std::cout << \"Длина: \" << totalLength(words) << \"\\n\";\n    std::cout << \"Копий: \" << Word::copies << \"\\n\";\n}",
    "method": "Первая копия — параметр по значению, вторая — переменная цикла по значению. Обе исправляет константная ссылка. При росте вектора копий нет, потому что перемещающий конструктор помечен noexcept.",
    "tests": [
     {
      "input": "cat horse",
      "expected": "Длина: 8\nКопий: 0"
     },
     {
      "input": "a",
      "expected": "Длина: 1\nКопий: 0"
     },
     {
      "input": "one two three four",
      "expected": "Длина: 15\nКопий: 0"
     }
    ]
   },
   {
    "q": "Смоделируйте рост вектора. Ёмкость сначала равна r: если r больше нуля, это одно выделение памяти через reserve. Когда место кончилось, ёмкость удваивается (с нуля становится 1), и все имеющиеся элементы переносятся на новое место. Сосчитайте работу при добавлении n элементов по одному.\n\n\nВходные данные:\nДва целых числа через пробел: n (от 1 до 1000000) и r (от 0 до 1000000).\n\n\nВыходные данные:\nДве строки: «Выделений: A» и «Переносов: B», где B — сколько раз переносили отдельные элементы.",
    "lang": "cpp",
    "starter": "#include <iostream>\n\nint main() {\n    long long n = 0, capacity = 0;\n    std::cin >> n >> capacity;\n    long long allocations = 0, moves = 0;\n    // смоделируйте добавление n элементов\n}",
    "solution": "#include <iostream>\n\nint main() {\n    long long n = 0, capacity = 0;\n    std::cin >> n >> capacity;\n    long long allocations = capacity > 0 ? 1 : 0;\n    long long moves = 0;\n    for (long long size = 0; size < n; size++) {\n        if (size == capacity) {\n            capacity = capacity == 0 ? 1 : capacity * 2;\n            allocations++;\n            moves += size;\n        }\n    }\n    std::cout << \"Выделений: \" << allocations << \"\\n\";\n    std::cout << \"Переносов: \" << moves << \"\\n\";\n}",
    "method": "Переезд нужен, только когда размер сравнялся с ёмкостью. Переносятся уже имеющиеся элементы, их size штук. Сравните результат для 1000 элементов без reserve и с ним: работа почти удваивается.",
    "tests": [
     {
      "input": "5 0",
      "expected": "Выделений: 4\nПереносов: 7"
     },
     {
      "input": "1000 1000",
      "expected": "Выделений: 1\nПереносов: 0"
     },
     {
      "input": "10 4",
      "expected": "Выделений: 3\nПереносов: 12"
     }
    ]
   },
   {
    "q": "Таблица чисел хранится в одном векторе строка за строкой. Найдите суммы по столбцам, обходя память подряд, и индекс наибольшего элемента в этом векторе.\n\n\nВходные данные:\nВ первой строке два целых числа: количество строк и столбцов (от 1 до 100). Дальше строки таблицы, в каждой целые числа через пробел (от -1000 до 1000).\n\n\nВыходные данные:\nВ первой строке суммы столбцов через пробел. Во второй индекс наибольшего элемента в плоском векторе (с нуля). Если таких несколько, выведите первый.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <vector>\n\nint main() {\n    int rows = 0, cols = 0;\n    std::cin >> rows >> cols;\n    std::vector<int> table(rows * cols);\n    for (int& x : table) {\n        std::cin >> x;\n    }\n    std::vector<int> sums(cols, 0);\n    // внешний цикл по строкам, внутренний по столбцам\n}",
    "solution": "#include <iostream>\n#include <vector>\n\nint main() {\n    int rows = 0, cols = 0;\n    std::cin >> rows >> cols;\n    std::vector<int> table(rows * cols);\n    for (int& x : table) {\n        std::cin >> x;\n    }\n    std::vector<int> sums(cols, 0);\n    int best = 0;\n    for (int r = 0; r < rows; r++) {\n        for (int c = 0; c < cols; c++) {\n            int index = r * cols + c;\n            sums[c] += table[index];\n            if (table[index] > table[best]) {\n                best = index;\n            }\n        }\n    }\n    for (int c = 0; c < cols; c++) {\n        std::cout << (c > 0 ? \" \" : \"\") << sums[c];\n    }\n    std::cout << \"\\n\" << best << \"\\n\";\n}",
    "method": "Хотя нужны суммы столбцов, идти по столбцам не обязательно: держим накопитель для каждого и читаем память подряд. Индекс в плоском векторе — номер строки, умноженный на ширину, плюс номер столбца.",
    "tests": [
     {
      "input": "2 3\n1 2 3\n4 5 6",
      "expected": "5 7 9\n5"
     },
     {
      "input": "1 1\n-4",
      "expected": "-4\n0"
     },
     {
      "input": "3 2\n9 0\n1 9\n0 0",
      "expected": "10 9\n0"
     }
    ]
   },
   {
    "q": "Посчитайте размер структуры по списку её полей. Размеры и выравнивание: char — 1, short — 2, int — 4, double — 8. Поле начинается с адреса, который делится на его размер, а размер структуры делится на самое большое выравнивание.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50), во второй n слов через пробел — типы полей по порядку.\n\n\nВыходные данные:\nДве строки: «Размер: S, пустых байтов: P» для данного порядка и «После сортировки: T» — размер, если расставить поля от больших к маленьким.",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <functional>\n#include <iostream>\n#include <map>\n#include <string>\n#include <vector>\n\nint structSize(const std::vector<int>& fields) {\n    // вернуть размер структуры с учётом выравнивания\n    return 0;\n}\n\nint main() {\n    std::map<std::string, int> sizes = {{\"char\", 1}, {\"short\", 2}, {\"int\", 4}, {\"double\", 8}};\n}",
    "solution": "#include <algorithm>\n#include <functional>\n#include <iostream>\n#include <map>\n#include <numeric>\n#include <string>\n#include <vector>\n\nint alignUp(int offset, int align) {\n    return (offset + align - 1) / align * align;\n}\n\nint structSize(const std::vector<int>& fields) {\n    int offset = 0;\n    for (int f : fields) {\n        offset = alignUp(offset, f) + f;\n    }\n    return alignUp(offset, *std::max_element(fields.begin(), fields.end()));\n}\n\nint main() {\n    std::map<std::string, int> sizes = {{\"char\", 1}, {\"short\", 2}, {\"int\", 4}, {\"double\", 8}};\n    int n = 0;\n    std::cin >> n;\n    std::vector<int> fields;\n    for (int i = 0; i < n; i++) {\n        std::string type;\n        std::cin >> type;\n        fields.push_back(sizes[type]);\n    }\n    int size = structSize(fields);\n    int data = std::accumulate(fields.begin(), fields.end(), 0);\n    std::cout << \"Размер: \" << size << \", пустых байтов: \" << size - data << \"\\n\";\n    std::sort(fields.begin(), fields.end(), std::greater<>());\n    std::cout << \"После сортировки: \" << structSize(fields) << \"\\n\";\n}",
    "method": "Перед каждым полем поднимаем смещение до ближайшего числа, которое делится на выравнивание. В конце так же выравниваем всю структуру. Пустые байты — разница между размером и суммой полей.",
    "tests": [
     {
      "input": "4\nchar double char int",
      "expected": "Размер: 24, пустых байтов: 10\nПосле сортировки: 16"
     },
     {
      "input": "2\nint int",
      "expected": "Размер: 8, пустых байтов: 0\nПосле сортировки: 8"
     },
     {
      "input": "3\nchar short char",
      "expected": "Размер: 6, пустых байтов: 2\nПосле сортировки: 4"
     }
    ]
   },
   {
    "q": "Смоделируйте простой кэш. Память делится на линии по L ячеек, ячейка с адресом a лежит в линии a / L. В кэше S мест, и линия с номером k может занять только место k % S, вытесняя прежнюю. Сначала кэш пуст. Сосчитайте попадания и промахи.\n\n\nВходные данные:\nВ первой строке два целых числа L и S (от 1 до 1000). Во второй целое число n (от 1 до 10000), в третьей n адресов через пробел (от 0 до 1000000).\n\n\nВыходные данные:\nОдна строка вида «Попаданий: H, промахов: M».",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <iostream>\n#include <vector>\n\nint main() {\n    int lineSize = 0, slots = 0, n = 0;\n    std::cin >> lineSize >> slots >> n;\n    std::vector<int> cache(slots, -1);\n    int hits = 0, misses = 0;\n    for (int i = 0; i < n; i++) {\n        int address = 0;\n        std::cin >> address;\n        int line = address / lineSize;\n        int& slot = cache[line % slots];\n        if (slot == line) {\n            hits++;\n        } else {\n            misses++;\n            slot = line;\n        }\n    }\n    std::cout << \"Попаданий: \" << hits << \", промахов: \" << misses << \"\\n\";\n}",
    "method": "В каждом месте храним номер линии, которая там лежит, а -1 означает «пусто». Первый пример — чтение подряд: один промах на целую линию. Второй показывает худший случай: две линии всё время вытесняют друг друга.",
    "tests": [
     {
      "input": "4 2\n8\n0 1 2 3 4 5 6 7",
      "expected": "Попаданий: 6, промахов: 2"
     },
     {
      "input": "4 2\n4\n0 8 0 8",
      "expected": "Попаданий: 0, промахов: 4"
     },
     {
      "input": "1 4\n4\n3 3 7 3",
      "expected": "Попаданий: 1, промахов: 3"
     }
    ]
   },
   {
    "q": "Простая сортировка тратит a * n * n единиц времени, сложная — b * n * k, где k — сколько раз нужно удваивать единицу, чтобы получить не меньше n. Например, для n = 5 это 3 раза: 2, 4, 8. Найдите наименьший размер данных, при котором сложная сортировка строго быстрее.\n\n\nВходные данные:\nДва целых числа a и b через пробел (от 1 до 100000).\n\n\nВыходные данные:\nНаименьшее n от 2 до 1000000 или слово «Нет», если в этих пределах простая сортировка всегда не хуже.",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <iostream>\n\nint main() {\n    long long a = 0, b = 0;\n    std::cin >> a >> b;\n    long long k = 0, power = 1;\n    for (long long n = 2; n <= 1000000; n++) {\n        while (power < n) {\n            power *= 2;\n            k++;\n        }\n        if (b * n * k < a * n * n) {\n            std::cout << n << \"\\n\";\n            return 0;\n        }\n    }\n    std::cout << \"Нет\\n\";\n}",
    "method": "С ростом n значение k только растёт, поэтому степень двойки не пересчитываем, а продолжаем с прежнего места. Результат показывает смысл констант: при дорогом шаге умный алгоритм выигрывает лишь на больших данных. Произведения не помещаются в int, нужен long long.",
    "tests": [
     {
      "input": "1 4",
      "expected": "21"
     },
     {
      "input": "10 1",
      "expected": "2"
     },
     {
      "input": "1 100000",
      "expected": "Нет"
     }
    ]
   },
   {
    "q": "Профилировщик записал, сколько миллисекунд заняли вызовы функций. Сложите время по функциям, найдите самую тяжёлую и посчитайте, сколько займёт программа, если ускорить только её.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000). Дальше n строк: имя функции (латинские буквы) и целое время в мс (от 1 до 1000). В последней строке целое число k (от 2 до 100) — во сколько раз ускорили самую тяжёлую функцию.\n\n\nВыходные данные:\nСтроки «имя: T мс, P%» по убыванию времени, при равенстве по имени; P с одним знаком после точки. В последней строке «Было: A мс, станет: B мс», B с одним знаком после точки.",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <algorithm>\n#include <format>\n#include <iostream>\n#include <map>\n#include <string>\n#include <utility>\n#include <vector>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::map<std::string, int> times;\n    int total = 0;\n    for (int i = 0; i < n; i++) {\n        std::string name;\n        int ms = 0;\n        std::cin >> name >> ms;\n        times[name] += ms;\n        total += ms;\n    }\n    double k = 1;\n    std::cin >> k;\n    std::vector<std::pair<std::string, int>> rows(times.begin(), times.end());\n    std::stable_sort(rows.begin(), rows.end(),\n                     [](const auto& a, const auto& b) { return a.second > b.second; });\n    for (const auto& [name, ms] : rows) {\n        std::cout << std::format(\"{}: {} мс, {:.1f}%\\n\", name, ms, 100.0 * ms / total);\n    }\n    int top = rows.front().second;\n    std::cout << std::format(\"Было: {} мс, станет: {:.1f} мс\\n\", total, total - top + top / k);\n}",
    "method": "Словарь уже упорядочен по именам, а stable_sort сохраняет этот порядок при равном времени. Ускоряется только одна часть, остальное время не меняется. Поэтому даже стократное ускорение не поможет, если функция занимала мало.",
    "tests": [
     {
      "input": "4\nparse 20\ndraw 60\nparse 10\nsave 10\n3",
      "expected": "draw: 60 мс, 60.0%\nparse: 30 мс, 30.0%\nsave: 10 мс, 10.0%\nБыло: 100 мс, станет: 60.0 мс"
     },
     {
      "input": "1\nmain 50\n2",
      "expected": "main: 50 мс, 100.0%\nБыло: 50 мс, станет: 25.0 мс"
     },
     {
      "input": "3\nb 10\na 10\nc 5\n10",
      "expected": "a: 10 мс, 40.0%\nb: 10 мс, 40.0%\nc: 5 мс, 20.0%\nБыло: 25 мс, станет: 16.0 мс"
     }
    ]
   },
   {
    "q": "Переберите все наборы гирь с помощью битовых масок. Сколько наборов весят ровно S и сколько гирь в самом маленьком из них?\n\n\nВходные данные:\nВ первой строке два целых числа: количество гирь n (от 1 до 20) и вес S (от 1 до 1000000). Во второй n целых чисел через пробел — веса гирь (от 1 до 100000). Одинаковые по весу гири считаются разными.\n\n\nВыходные данные:\nДва числа через пробел: количество наборов и наименьшее число гирь. Если таких наборов нет, выведите «Нет».",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <algorithm>\n#include <bit>\n#include <iostream>\n#include <vector>\n\nint main() {\n    int n = 0, target = 0;\n    std::cin >> n >> target;\n    std::vector<int> weights(n);\n    for (int& w : weights) {\n        std::cin >> w;\n    }\n    int count = 0, smallest = n;\n    for (unsigned mask = 1; mask < (1u << n); mask++) {\n        int sum = 0;\n        for (int i = 0; i < n; i++) {\n            if ((mask >> i) & 1) {\n                sum += weights[i];\n            }\n        }\n        if (sum == target) {\n            count++;\n            smallest = std::min(smallest, std::popcount(mask));\n        }\n    }\n    if (count == 0) {\n        std::cout << \"Нет\\n\";\n    } else {\n        std::cout << count << \" \" << smallest << \"\\n\";\n    }\n}",
    "method": "Каждая маска — один набор: бит i говорит, взята ли гиря i. Всего масок 2 в степени n, для двадцати гирь это около миллиона, что вполне быстро. Размер набора — количество единиц в маске.",
    "tests": [
     {
      "input": "4 10\n2 3 5 5",
      "expected": "3 2"
     },
     {
      "input": "2 100\n1 2",
      "expected": "Нет"
     },
     {
      "input": "1 4\n4",
      "expected": "1 1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему обход таблицы по строкам обычно быстрее, чем по столбцам?",
    "o": [
     "В строках меньше элементов",
     "Данные читаются подряд и чаще попадают в кэш",
     "Компилятор не умеет обходить столбцы",
     "Сложение в строке дешевле"
    ],
    "a": 1,
    "e": "Кэш загружает память линиями, и соседние элементы строки приходят вместе."
   },
   {
    "q": "Что делает v.reserve(100) для пустого вектора?",
    "o": [
     "Создаёт 100 нулей",
     "Готовит место под 100 элементов, размер остаётся 0",
     "Запрещает хранить больше 100 элементов",
     "Удаляет всё после сотого элемента"
    ],
    "a": 1,
    "e": "Меняется ёмкость, а не размер. Элементы создаёт resize."
   },
   {
    "q": "Зачем компилятор вставляет в структуру пустые байты?",
    "o": [
     "Чтобы защитить данные от чтения",
     "Чтобы поля стояли по выровненным адресам",
     "Чтобы было куда добавить новые поля",
     "Чтобы размер структуры был чётным"
    ],
    "a": 1,
    "e": "Процессору удобно читать значение с адреса, который делится на его выравнивание."
   },
   {
    "q": "В каком порядке расположить поля, чтобы пустых байтов было меньше?",
    "o": [
     "От больших типов к маленьким",
     "По алфавиту",
     "Сначала char, в конце double",
     "Порядок ни на что не влияет"
    ],
    "a": 0,
    "e": "Маленькие поля заполняют конец структуры, и пустоты почти исчезают."
   },
   {
    "q": "С каким флагом обычно собирают готовую программу?",
    "o": [
     "-O0",
     "-g",
     "-E",
     "-O2"
    ],
    "a": 3,
    "e": "Уровень -O2 даёт хорошую скорость без сюрпризов, -O0 нужен для отладки."
   },
   {
    "q": "Почему в замере важно использовать результат вычислений?",
    "o": [
     "Иначе оптимизатор может удалить ненужный код",
     "Иначе программа не соберётся",
     "Иначе часы пойдут назад",
     "Иначе результат попадёт в кэш"
    ],
    "a": 0,
    "e": "Компилятор вправе выбросить цикл, результат которого никому не нужен."
   },
   {
    "q": "Чему равно 6 & 3?",
    "o": [
     "7",
     "5",
     "2",
     "9"
    ],
    "a": 2,
    "e": "6 — это 110, 3 — это 011, общая единица только в среднем бите, то есть 2."
   },
   {
    "q": "Как выключить бит FLAG в числе x?",
    "o": [
     "x |= FLAG",
     "x &= ~FLAG",
     "x &= FLAG",
     "x ^= ~FLAG"
    ],
    "a": 1,
    "e": "Маска ~FLAG содержит единицы везде, кроме нужного бита."
   },
   {
    "q": "Функция занимает 10 % времени программы. Насколько её можно ускорить, чтобы программа стала вдвое быстрее?",
    "o": [
     "В 2 раза",
     "В 5 раз",
     "Такого ускорения не добиться, меняя только её",
     "В 10 раз"
    ],
    "a": 2,
    "e": "Остальные 90 % времени останутся, выиграть можно не больше 10 %."
   },
   {
    "q": "Почему поиск перебором в маленьком векторе бывает быстрее, чем в std::map?",
    "o": [
     "Данные лежат рядом, а один шаг очень дешёвый",
     "У map сложность поиска O(n)",
     "Вектор всегда отсортирован",
     "map хранит данные на диске"
    ],
    "a": 0,
    "e": "На малых размерах константы и кэш важнее, чем сложность."
   }
  ]
 },
 {
  "id": "cpp-6-3",
  "body": "## Зачем знать, как собирается программа\nПока программа живёт в одном файле, сборка выглядит как одно нажатие. Настоящий проект — это сотни файлов и чужие библиотеки. Тогда появляются ошибки, которых в коде не видно: «undefined reference», «multiple definition», «file not found». Понять их легко, если знать, какие шаги проходит текст до готовой программы.\n\nПримеры с командами — для компьютера с установленным компилятором. Здесь, в приложении, программа всегда состоит из одного файла.\n\n## Этапы сборки\nСборка идёт в четыре шага:\n- **препроцессор** выполняет строки с `#`: вместо `#include` вставляет текст файла, раскрывает `#define`;\n- **компилятор** проверяет код и переводит его в команды процессора в виде текста — ассемблера;\n- **ассемблер** превращает их в **объектный файл** `.o` (в Windows `.obj`);\n- **линковщик** (компоновщик) соединяет объектные файлы и библиотеки в одну программу.\n\nОбычная команда делает всё сразу, но шаги можно выполнить и отдельно:\n```bash\ng++ -E main.cpp -o main.ii     # только препроцессор\ng++ -S main.cpp -o main.s      # до ассемблера\ng++ -c main.cpp -o main.o      # до объектного файла\ng++ main.o -o app              # линковка\n```\nНебольшой файл с `<iostream>` и `<vector>` после препроцессора превращается в десятки тысяч строк. Поэтому лишние `#include` замедляют сборку.\n\nОдин `.cpp` вместе со всем, что в него вставлено, называют **единицей трансляции**. Компилятор обрабатывает каждую отдельно и о других файлах не знает.\n\n## Несколько файлов\nКод делят на **заголовок** `.h` (или `.hpp`) с объявлениями и **файл реализации** `.cpp` с телами функций:\n```text\n// bank.h\n#pragma once\nint addFee(int amount);\n\n// bank.cpp\n#include \"bank.h\"\nint addFee(int amount) {\n    return amount + amount / 100;\n}\n\n// main.cpp\n#include \"bank.h\"\n#include <iostream>\nint main() {\n    std::cout << addFee(500) << \"\\n\";\n}\n```\nСобственные заголовки пишут в кавычках, библиотечные — в угловых скобках. В команде перечисляют только `.cpp`:\n```bash\ng++ -std=c++23 main.cpp bank.cpp -o app\n```\nЕсли забыть `bank.cpp`, компиляция пройдёт: заголовок обещал функцию. Ошибку найдёт линковщик:\n```text\nmain.cpp:(.text+0xe): undefined reference to `addFee(int)'\ncollect2: error: ld returned 1 exit status\n```\n**undefined reference** означает: объявление есть, а тела нигде нет. Забыт файл, библиотека или не совпали параметры.\n\n### Методы класса вне класса\nВ заголовке оставляют описание класса, а тела методов уносят в `.cpp`. Чтобы сказать, чей это метод, перед именем пишут имя класса и `::`.\n```cpp\n#include <iostream>\n\nclass Counter {              // это было бы в counter.h\npublic:\n    explicit Counter(int start);\n    void add();\n    int value() const;\nprivate:\n    int value_;\n};\n\nCounter::Counter(int start) : value_(start) {}  // а это в counter.cpp\nvoid Counter::add() { value_++; }\nint Counter::value() const { return value_; }\n\nint main() {\n    Counter c(5);\n    c.add();\n    std::cout << c.value() << \"\\n\"; // 6\n}\n```\nСлово `const` повторяют, а `explicit`, `static`, `override` и значения по умолчанию — нет.\n\n### Правило одного определения\nОбъявлять функцию можно сколько угодно раз, а определение во всей программе должно быть **одно**. Если положить тело обычной функции в заголовок и подключить его в двух `.cpp`, линковщик скажет **multiple definition**.\n\nИсключения — шаблоны, методы, написанные внутри класса, `constexpr`-функции и всё со словом `inline`. Оно разрешает одинаковым определениям встречаться в разных файлах:\n```cpp\ninline int twice(int x) { return x * 2; }   // можно держать в заголовке\ninline constexpr int MAX_USERS = 100;       // и константу тоже\n```\n\n## Защита от повторного включения\nФайл `main.cpp` подключил `bank.h` и `user.h`, а тот сам подключает `bank.h`. Текст заголовка вставится дважды, и компилятор сообщит «redefinition of 'struct …'». Защититься можно двумя способами:\n```text\n#pragma once            // коротко, понимают все популярные компиляторы\n\n#ifndef BANK_H          // классический способ, есть в стандарте\n#define BANK_H\n// ... содержимое ...\n#endif\n```\nВторой читается так: «если имя BANK_H ещё не определено, определи его и вставь текст». При повторном включении имя уже есть, и текст пропускается.\n\nЗащита работает **внутри одной единицы трансляции**. От `multiple definition` в разных `.cpp` она не спасает.\n\n## Флаги предупреждений\nПредупреждение — это код, который собирается, но выглядит как ошибка. Включайте их с первого дня:\n- `-Wall` и `-Wextra` — основные наборы. Несмотря на имя, `-Wall` включает далеко не всё;\n- `-Wpedantic` — отклонения от стандарта;\n- `-Wshadow` — внутренняя переменная закрывает внешнюю с тем же именем;\n- `-Wconversion` — потеря данных при преобразовании;\n- `-Werror` — предупреждение считается ошибкой, удобно на сервере сборки.\n\n```text\nwarn.cpp:7:23: warning: comparison of integer expressions of different\nsignedness: 'int' and 'std::vector<int>::size_type' [-Wsign-compare]\n```\nЧитайте так: файл, строка, столбец, причина, а в скобках имя проверки. В Visual Studio похожую роль играет `/W4`.\n\n## CMake: CMakeLists.txt\nПисать длинные команды руками неудобно, а на другой системе они другие. **CMake** читает описание проекта и сам создаёт файлы сборки для Make, Ninja, Visual Studio или Xcode. Описание лежит в `CMakeLists.txt`:\n```text\ncmake_minimum_required(VERSION 3.20)\nproject(MiniBank LANGUAGES CXX)\n\nset(CMAKE_CXX_STANDARD 23)\nset(CMAKE_CXX_STANDARD_REQUIRED ON)\n\nadd_library(bank src/bank.cpp)\ntarget_include_directories(bank PUBLIC include)\n\nadd_executable(app src/main.cpp)\ntarget_link_libraries(app PRIVATE bank)\ntarget_compile_options(app PRIVATE -Wall -Wextra)\n```\nГлавное понятие — **цель**: программа (`add_executable`) или библиотека (`add_library`). Остальные команды описывают свойства целей. `PRIVATE` — нужно только самой цели, `PUBLIC` — ей и всем, кто её использует.\n\nСобирают в отдельной папке, чтобы не мусорить среди кода:\n```bash\ncmake -S . -B build -DCMAKE_BUILD_TYPE=Release   # настройка\ncmake --build build                              # сборка\n./build/app\n```\n`-S` — где код, `-B` — куда складывать результат. `Debug` даёт отладочную сборку, `Release` — быструю. При повторной сборке обрабатываются только изменённые файлы и те, кто от них зависит. Папку `build` в git не добавляют.\n\n## Библиотеки статические и динамические\n**Библиотека** — собранный код без `main`. Она бывает двух видов.\n\n**Статическая** (`.a`, в Windows `.lib`) копируется внутрь программы при линковке. Получается один самостоятельный файл, но он больше, а обновить библиотеку без пересборки нельзя.\n\n**Динамическая** (`.so` в Linux, `.dylib` в macOS, `.dll` в Windows) лежит отдельно и загружается при запуске. Её делят несколько программ, и заменить её можно отдельно. Зато она должна быть на компьютере пользователя:\n```text\n./app: error while loading shared libraries: libbank.so:\ncannot open shared object file: No such file or directory\n```\nВ CMake вид указывают в `add_library(bank STATIC …)` или `SHARED`. При ручной сборке пишут `-L` с папкой и `-l` с именем без `lib`: `g++ main.cpp -L. -lbank -o app`. Библиотеки ставят **после** файлов, которые ими пользуются.\n\n## vcpkg и Conan\nЧужие библиотеки тоже нужно скачать и собрать под вашу систему. Это делают менеджеры пакетов. Для **vcpkg** нужен файл `vcpkg.json`:\n```text\n{ \"dependencies\": [\"fmt\"] }\n```\nПри настройке CMake указывают файл vcpkg, и пакеты ставятся сами:\n```bash\ncmake -B build -DCMAKE_TOOLCHAIN_FILE=путь/vcpkg/scripts/buildsystems/vcpkg.cmake\n```\nДля **Conan** пишут `conanfile.txt` с разделами `[requires]` и `[generators]`, затем запускают `conan install . --build=missing`.\n\nВ `CMakeLists.txt` оба варианта выглядят одинаково:\n```text\nfind_package(fmt CONFIG REQUIRED)\ntarget_link_libraries(app PRIVATE fmt::fmt)\n```\nВерсии пишут тремя числами: 2.5.1. Первое меняется при несовместимых изменениях, второе при новых возможностях, третье при исправлениях. Числа сравнивают как числа: 1.10 новее, чем 1.9. Фиксируйте версии, чтобы у всех собиралось одно и то же.\n\n## Модули C++20\n`#include` вставляет текст заново в каждый файл. **Модуль** собирается один раз, а наружу видно только то, что помечено `export`:\n```text\n// math.cppm\nexport module math;\nexport int twice(int x) { return x * 2; }\nint secret() { return 7; }      // снаружи не видна\n\n// main.cpp\nimport math;\n```\nЗащита от повтора не нужна, а макросы не протекают наружу. В C++23 появился и `import std;` — вся стандартная библиотека одной строкой. Поддержка в компиляторах и системах сборки ещё неровная, поэтому большинство проектов пока живёт на заголовках.\n\n## Итоги\n- Шаги: препроцессор, компилятор, ассемблер, линковщик.\n- `undefined reference` — нет тела, `multiple definition` — тел несколько.\n- В `.h` объявления и `#pragma once`, в `.cpp` тела.\n- Собирайте с `-Wall -Wextra`.\n- CMake описывает цели; сборка идёт в папке `build`.\n- Статическая библиотека внутри программы, динамическая рядом с ней.\n- Пакеты ставят через vcpkg или Conan.",
  "tasks": [
   {
    "q": "Напишите команду, которая за один раз собирает программу app из двух файлов. Компилятор — g++ или clang++.\n\nЧто нужно написать:\nОдну команду. Файлы main.cpp и bank.cpp, имя программы app, стандарт C++23, предупреждения -Wall и -Wextra.",
    "lang": "bash",
    "starter": "# g++ ...",
    "solution": "g++ -std=c++23 -Wall -Wextra main.cpp bank.cpp -o app",
    "method": "Перечисляем только файлы .cpp: заголовки попадут в них через #include. Имя программы стоит сразу после -o. Порядок остальных флагов не важен.",
    "tests": [
     {
      "check": "has(/(^|\\s)(g\\+\\+|clang\\+\\+)(-\\d+)?\\s/) && has(/\\s[\"']?(\\.\\/)?main\\.cpp/) && has(/\\s[\"']?(\\.\\/)?bank\\.cpp/) && !has(/\\s-c(\\s|$)/m)",
      "label": "Компилятор получает оба файла .cpp"
     },
     {
      "check": "has(/\\s-o\\s*[\"']?(\\.\\/)?app[\"']?(\\s|$)/)",
      "label": "Программа называется app"
     },
     {
      "check": "has(/-std=(c|gnu)\\+\\+(23|2b)/) && has(/\\s-Wall(\\s|$)/m) && has(/\\s-Wextra(\\s|$)/m)",
      "label": "Указаны стандарт и предупреждения"
     }
    ]
   },
   {
    "q": "Три файла проекта сложены в один. В части bank.h класс только описан. Допишите в части bank.cpp тела всех методов вне класса. Метод withdraw снимает деньги и возвращает true, а если денег не хватает, ничего не меняет и возвращает false.\n\n\nВходные данные:\nВ первой строке два целых числа: начальный остаток (от 0 до 1000000) и количество операций n (от 1 до 100). Дальше n строк «deposit X» или «withdraw X», X от 1 до 1000000.\n\n\nВыходные данные:\nДля каждой неудачной операции withdraw строка «Отказ: X». В последней строке «Остаток: B».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\n// ----- bank.h -----\nclass Account {\npublic:\n    explicit Account(int balance);\n    void deposit(int amount);\n    bool withdraw(int amount);\n    int balance() const;\nprivate:\n    int balance_;\n};\n\n// ----- main.cpp -----\nint main() {\n    int start = 0, n = 0;\n    std::cin >> start >> n;\n    Account account(start);\n    for (int i = 0; i < n; i++) {\n        std::string command;\n        int amount = 0;\n        std::cin >> command >> amount;\n        if (command == \"deposit\") {\n            account.deposit(amount);\n        } else if (!account.withdraw(amount)) {\n            std::cout << \"Отказ: \" << amount << \"\\n\";\n        }\n    }\n    std::cout << \"Остаток: \" << account.balance() << \"\\n\";\n}\n\n// ----- bank.cpp -----\n// напишите тела методов: Account::...",
    "solution": "#include <iostream>\n#include <string>\n\n// ----- bank.h -----\nclass Account {\npublic:\n    explicit Account(int balance);\n    void deposit(int amount);\n    bool withdraw(int amount);\n    int balance() const;\nprivate:\n    int balance_;\n};\n\n// ----- main.cpp -----\nint main() {\n    int start = 0, n = 0;\n    std::cin >> start >> n;\n    Account account(start);\n    for (int i = 0; i < n; i++) {\n        std::string command;\n        int amount = 0;\n        std::cin >> command >> amount;\n        if (command == \"deposit\") {\n            account.deposit(amount);\n        } else if (!account.withdraw(amount)) {\n            std::cout << \"Отказ: \" << amount << \"\\n\";\n        }\n    }\n    std::cout << \"Остаток: \" << account.balance() << \"\\n\";\n}\n\n// ----- bank.cpp -----\nAccount::Account(int balance) : balance_(balance) {}\n\nvoid Account::deposit(int amount) {\n    balance_ += amount;\n}\n\nbool Account::withdraw(int amount) {\n    if (amount > balance_) {\n        return false;\n    }\n    balance_ -= amount;\n    return true;\n}\n\nint Account::balance() const {\n    return balance_;\n}",
    "method": "Функции main хватает описания класса, а тела методов линковщик найдёт в любом месте программы. Перед именем метода пишем Account::, слово const повторяем, а explicit — нет. Без тел вы увидите ошибку undefined symbol: так этот линковщик называет undefined reference.",
    "tests": [
     {
      "input": "100 3\nwithdraw 150\ndeposit 100\nwithdraw 150",
      "expected": "Отказ: 150\nОстаток: 50"
     },
     {
      "input": "0 1\ndeposit 7",
      "expected": "Остаток: 7"
     },
     {
      "input": "50 2\nwithdraw 50\nwithdraw 1",
      "expected": "Отказ: 1\nОстаток: 0"
     }
    ]
   },
   {
    "q": "Сосчитайте предупреждения в выводе компилятора. Предупреждение — строка, в которой есть « warning: », а имя проверки стоит в конце в квадратных скобках. Ошибка — строка с « error: ». Остальные строки пропускайте.\n\n\nВходные данные:\nСтроки вывода компилятора до конца ввода (от 1 до 1000).\n\n\nВыходные данные:\nСтроки «имя: количество» по убыванию количества, при равенстве по алфавиту. В последней строке «Ошибок: K».",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <iostream>\n#include <map>\n#include <string>\n#include <utility>\n#include <vector>\n\nint main() {\n    std::map<std::string, int> warnings;\n    int errors = 0;\n    std::string line;\n    while (std::getline(std::cin, line)) {\n        // найдите в строке « warning: » или « error: »\n    }\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <map>\n#include <string>\n#include <utility>\n#include <vector>\n\nint main() {\n    std::map<std::string, int> warnings;\n    int errors = 0;\n    std::string line;\n    while (std::getline(std::cin, line)) {\n        if (line.find(\" error: \") != std::string::npos) {\n            errors++;\n        } else if (line.find(\" warning: \") != std::string::npos) {\n            std::size_t open = line.rfind('[');\n            std::size_t close = line.rfind(']');\n            warnings[line.substr(open + 1, close - open - 1)]++;\n        }\n    }\n    std::vector<std::pair<std::string, int>> rows(warnings.begin(), warnings.end());\n    std::stable_sort(rows.begin(), rows.end(),\n                     [](const auto& a, const auto& b) { return a.second > b.second; });\n    for (const auto& [name, count] : rows) {\n        std::cout << name << \": \" << count << \"\\n\";\n    }\n    std::cout << \"Ошибок: \" << errors << \"\\n\";\n}",
    "method": "Имя проверки ищем с конца через rfind: скобки могут встретиться и в тексте сообщения, например operator[]. Словарь даёт алфавитный порядок, устойчивая сортировка сохраняет его при равных количествах.",
    "tests": [
     {
      "input": "main.cpp:7:23: warning: comparison of different signedness [-Wsign-compare]\n    7 |     for (int i = 0; i < v.size(); i++) {\nmain.cpp:6:9: warning: unused variable 'unused' [-Wunused-variable]\nbank.cpp:3:5: warning: unused variable 'x' [-Wunused-variable]",
      "expected": "-Wunused-variable: 2\n-Wsign-compare: 1\nОшибок: 0"
     },
     {
      "input": "main.cpp:4:5: error: 'addFee' was not declared in this scope",
      "expected": "Ошибок: 1"
     },
     {
      "input": "a.cpp:1:1: warning: value of operator[] is not used [-Wunused-value]\na.cpp:2:1: warning: declaration of 'x' shadows a local [-Wshadow]\na.cpp:3:1: error: expected ';'",
      "expected": "-Wshadow: 1\n-Wunused-value: 1\nОшибок: 1"
     }
    ]
   },
   {
    "q": "Напишите CMakeLists.txt для магазина: библиотека cart из файла cart.cpp и программа shop из файла main.cpp, которая использует эту библиотеку.\n\nЧто нужно написать:\nМинимальную версию CMake, проект Shop, стандарт C++23, обе цели и их связь. Каждая команда на своей строке.",
    "lang": "text",
    "starter": "# CMakeLists.txt",
    "solution": "cmake_minimum_required(VERSION 3.20)\nproject(Shop LANGUAGES CXX)\n\nset(CMAKE_CXX_STANDARD 23)\nset(CMAKE_CXX_STANDARD_REQUIRED ON)\n\nadd_library(cart cart.cpp)\nadd_executable(shop main.cpp)\ntarget_link_libraries(shop PRIVATE cart)",
    "method": "Каждая цель объявляется один раз вместе со своими файлами. Связь описывает target_link_libraries: сначала кто использует, потом кого. Библиотека нужна только внутри программы, поэтому PRIVATE. Вызывать эту команду можно лишь после объявления shop.",
    "tests": [
     {
      "check": "has(/cmake_minimum_required\\s*\\(\\s*VERSION\\s+\\d+\\.\\d+/i) && has(/project\\s*\\(\\s*\"?Shop\\b/) && (has(/set\\s*\\(\\s*CMAKE_CXX_STANDARD\\s+\"?23\"?\\s*\\)/i) || has(/cxx_std_23/))",
      "label": "Есть минимальная версия, проект Shop и стандарт C++23"
     },
     {
      "check": "has(/add_library\\s*\\(\\s*cart\\s+((STATIC|SHARED)\\s+)?\"?(\\.\\/)?cart\\.cpp\"?[^)]*\\)/i) && has(/add_executable\\s*\\(\\s*shop\\s+\"?(\\.\\/)?main\\.cpp\"?\\s*\\)/i)",
      "label": "Объявлены библиотека cart и программа shop"
     },
     {
      "check": "/add_executable\\s*\\(\\s*shop[\\s\\S]*target_link_libraries\\s*\\(\\s*shop\\s+((PRIVATE|PUBLIC)\\s+)?\"?cart\"?\\s*\\)/i.test(lines.join(\"\\n\"))",
      "label": "Программа связана с библиотекой"
     }
    ]
   },
   {
    "q": "Выберите версию библиотеки, как это делает менеджер пакетов. Подходит версия с тем же первым числом, что у нужной, и не старше неё. Из подходящих берут самую новую.\n\n\nВходные данные:\nВ первой строке минимальная версия вида «1.4.2» (три числа от 0 до 1000). Во второй целое число n (от 1 до 100), дальше n версий в том же виде, по одной в строке.\n\n\nВыходные данные:\nОдна строка: выбранная версия или «Нет».",
    "lang": "cpp",
    "starter": "#include <compare>\n#include <iostream>\n#include <string>\n\nstruct Version {\n    int major = 0, minor = 0, patch = 0;\n    auto operator<=>(const Version&) const = default;\n};",
    "solution": "#include <compare>\n#include <iostream>\n#include <optional>\n\nstruct Version {\n    int major = 0, minor = 0, patch = 0;\n    auto operator<=>(const Version&) const = default;\n};\n\nVersion readVersion() {\n    Version v;\n    char dot = '.';\n    std::cin >> v.major >> dot >> v.minor >> dot >> v.patch;\n    return v;\n}\n\nint main() {\n    Version wanted = readVersion();\n    int n = 0;\n    std::cin >> n;\n    std::optional<Version> best;\n    for (int i = 0; i < n; i++) {\n        Version v = readVersion();\n        if (v.major == wanted.major && v >= wanted && (!best || v > *best)) {\n            best = v;\n        }\n    }\n    if (best) {\n        std::cout << best->major << \".\" << best->minor << \".\" << best->patch << \"\\n\";\n    } else {\n        std::cout << \"Нет\\n\";\n    }\n}",
    "method": "Версии нельзя сравнивать как строки: «1.10.0» по алфавиту меньше «1.9.5». Структура с готовым operator<=> сравнивает поля по порядку, как раз как версии. Точку между числами читаем в переменную char.",
    "tests": [
     {
      "input": "1.4.2\n5\n1.3.9\n1.10.0\n1.9.5\n2.0.0\n1.4.2",
      "expected": "1.10.0"
     },
     {
      "input": "2.0.0\n2\n1.9.9\n3.0.0",
      "expected": "Нет"
     },
     {
      "input": "0.1.3\n3\n0.1.2\n0.1.3\n0.1.1",
      "expected": "0.1.3"
     }
    ]
   },
   {
    "q": "Определите, что пересоберёт CMake после правок. Файл .cpp собирают заново, если изменился он сам или любой из заголовков, которые он включает. Если пересобран хотя бы один файл, нужна и линковка.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: имя файла .cpp, количество заголовков k (от 0 до 20) и k имён. Затем целое число m (от 0 до 100) и m имён изменённых файлов через пробел.\n\n\nВыходные данные:\nВ первой строке «Компиляция: » и файлы через пробел в порядке ввода или слово «нет». Во второй «Линковка: да» или «Линковка: нет».",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <iostream>\n#include <set>\n#include <string>\n#include <vector>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<std::vector<std::string>> units(n);\n    for (auto& unit : units) {\n        std::string name;\n        int k = 0;\n        std::cin >> name >> k;\n        unit.push_back(name);\n        for (int i = 0; i < k; i++) {\n            std::cin >> name;\n            unit.push_back(name);\n        }\n    }\n    int m = 0;\n    std::cin >> m;\n    std::set<std::string> changed;\n    for (int i = 0; i < m; i++) {\n        std::string name;\n        std::cin >> name;\n        changed.insert(name);\n    }\n    std::string list;\n    for (const auto& unit : units) {\n        for (const auto& file : unit) {\n            if (changed.contains(file)) {\n                list += \" \" + unit[0];\n                break;\n            }\n        }\n    }\n    std::cout << \"Компиляция:\" << (list.empty() ? \" нет\" : list) << \"\\n\";\n    std::cout << \"Линковка: \" << (list.empty() ? \"нет\" : \"да\") << \"\\n\";\n}",
    "method": "Единица трансляции зависит от себя и от своих заголовков, поэтому храним их в одном списке. Команда break нужна, чтобы файл с двумя изменёнными заголовками не попал в ответ дважды. Отсюда и совет: правка популярного заголовка пересобирает почти всё.",
    "tests": [
     {
      "input": "3\nmain.cpp 2 bank.h log.h\nbank.cpp 1 bank.h\nlog.cpp 1 log.h\n1 bank.h",
      "expected": "Компиляция: main.cpp bank.cpp\nЛинковка: да"
     },
     {
      "input": "2\nmain.cpp 1 bank.h\nbank.cpp 1 bank.h\n1 README.md",
      "expected": "Компиляция: нет\nЛинковка: нет"
     },
     {
      "input": "2\na.cpp 2 x.h y.h\nb.cpp 0\n3 x.h y.h b.cpp",
      "expected": "Компиляция: a.cpp b.cpp\nЛинковка: да"
     }
    ]
   },
   {
    "q": "Напишите команды для проекта с CMake: настройка, сборка и запуск тестов. Код лежит в текущей папке, результат — в папке build, сборка нужна быстрая (Release). Тесты запускает команда ctest с ключом --test-dir и именем папки.\n\nЧто нужно написать:\nТри команды в правильном порядке, каждая на своей строке.",
    "lang": "bash",
    "starter": "# 1. настройка\n# 2. сборка\n# 3. тесты",
    "solution": "cmake -S . -B build -DCMAKE_BUILD_TYPE=Release\ncmake --build build\nctest --test-dir build",
    "method": "Настройка создаёт файлы сборки, и тип сборки задают именно здесь. Вторая команда собирает программу, какой бы инструмент ни был внутри. Тесты запускают последними, когда уже есть что запускать.",
    "tests": [
     {
      "check": "/cmake\\s(?!--build)[^\\n]*-B\\s*(\\.\\/)?build/.test(lines.join(\"\\n\").replace(/[\"']/g, \"\")) && /-D\\s*CMAKE_BUILD_TYPE(:STRING)?=Release/.test(lines.join(\"\\n\").replace(/[\"']/g, \"\"))",
      "label": "Настройка: папка build и тип Release"
     },
     {
      "check": "has(/cmake\\s+--build\\s+[\"']?(\\.\\/)?build/)",
      "label": "Сборка командой cmake"
     },
     {
      "check": "/-B\\s*[\"']?(\\.\\/)?build[\\s\\S]*cmake\\s+--build[\\s\\S]*(ctest|--target\\s+test)/.test(lines.join(\"\\n\"))",
      "label": "Тесты запускаются после сборки"
     }
    ]
   },
   {
    "q": "Поработайте линковщиком. Каждый объектный файл определяет одни имена и использует другие. Имя, которое используют, но нигде не определили, — это undefined reference. Имя, которое определили в нескольких файлах, — multiple definition.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: имя файла, число a и a определённых имён, затем число b и b используемых имён (a и b от 0 до 20). Внутри одного файла имена не повторяются.\n\n\nВыходные данные:\nОшибки по алфавиту имён: «undefined reference: имя» или «multiple definition: имя». Если ошибок нет, выведите «Программа собрана».",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <iostream>\n#include <map>\n#include <string>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::map<std::string, int> definitions;\n    for (int i = 0; i < n; i++) {\n        std::string file, name;\n        int count = 0;\n        std::cin >> file >> count;\n        for (int j = 0; j < count; j++) {\n            std::cin >> name;\n            definitions[name]++;\n        }\n        std::cin >> count;\n        for (int j = 0; j < count; j++) {\n            std::cin >> name;\n            definitions.try_emplace(name, 0);\n        }\n    }\n    bool ok = true;\n    for (const auto& [name, count] : definitions) {\n        if (count == 0) {\n            std::cout << \"undefined reference: \" << name << \"\\n\";\n            ok = false;\n        } else if (count > 1) {\n            std::cout << \"multiple definition: \" << name << \"\\n\";\n            ok = false;\n        }\n    }\n    if (ok) {\n        std::cout << \"Программа собрана\\n\";\n    }\n}",
    "method": "В одном словаре храним число определений каждого имени. Использование добавляет имя с нулём, но не меняет уже имеющийся счётчик: это делает try_emplace, а ещё проще написать definitions[name] += 0. Правильное число определений — ровно одно. Линковщик видит все файлы сразу, поэтому выводы делаем только в конце.",
    "tests": [
     {
      "input": "2\nmain.o 1 main 1 addFee\nbank.o 1 addFee 0",
      "expected": "Программа собрана"
     },
     {
      "input": "1\nmain.o 1 main 2 print addFee",
      "expected": "undefined reference: addFee\nundefined reference: print"
     },
     {
      "input": "3\nmain.o 1 main 1 twice\na.o 1 twice 0\nb.o 1 twice 1 log",
      "expected": "undefined reference: log\nmultiple definition: twice"
     }
    ]
   },
   {
    "q": "Поработайте препроцессором. Все #include стоят в начале файла, во всех заголовках есть #pragma once. Покажите, в каком порядке тексты файлов попадут в единицу трансляции и сколько включений будет пропущено.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: имя файла, количество включений k (от 0 до 20) и k имён. Первым записан файл .cpp, с него начинается сборка. Все включаемые файлы есть в списке.\n\n\nВыходные данные:\nВ первой строке имена файлов через пробел в порядке появления их текста. Во второй «Пропущено: K».",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <iostream>\n#include <map>\n#include <set>\n#include <string>\n#include <vector>\n\nstd::map<std::string, std::vector<std::string>> files;\nstd::set<std::string> seen;\nstd::vector<std::string> order;\nint skipped = 0;\n\nvoid include(const std::string& name) {\n    if (!seen.insert(name).second) {\n        skipped++;\n        return;\n    }\n    for (const auto& next : files[name]) {\n        include(next);\n    }\n    order.push_back(name);\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::string root;\n    for (int i = 0; i < n; i++) {\n        std::string name;\n        int k = 0;\n        std::cin >> name >> k;\n        if (i == 0) {\n            root = name;\n        }\n        files[name].resize(k);\n        for (auto& next : files[name]) {\n            std::cin >> next;\n        }\n    }\n    include(root);\n    for (std::size_t i = 0; i < order.size(); i++) {\n        std::cout << (i > 0 ? \" \" : \"\") << order[i];\n    }\n    std::cout << \"\\nПропущено: \" << skipped << \"\\n\";\n}",
    "method": "Включение рекурсивно: прежде чем появится текст файла, вставляется всё, что он включает. Файл отмечаем виденным сразу при входе, как #pragma once. Поэтому даже взаимное включение двух заголовков не приводит к бесконечной рекурсии. Метод insert возвращает пару, и second говорит, новый ли это элемент.",
    "tests": [
     {
      "input": "3\nmain.cpp 2 a.h b.h\na.h 1 b.h\nb.h 0",
      "expected": "b.h a.h main.cpp\nПропущено: 1"
     },
     {
      "input": "1\nmain.cpp 0",
      "expected": "main.cpp\nПропущено: 0"
     },
     {
      "input": "3\nmain.cpp 1 a.h\na.h 1 b.h\nb.h 1 a.h",
      "expected": "b.h a.h main.cpp\nПропущено: 1"
     }
    ]
   },
   {
    "q": "Найдите порядок сборки целей проекта. Цель можно собирать, когда готовы все, от которых она зависит. Если можно собрать несколько, берите первую по алфавиту. Цели, которые зависят друг от друга по кругу, и всё, что зависит от них, собрать нельзя.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: имя цели, количество зависимостей k (от 0 до 20) и k имён других целей из списка.\n\n\nВыходные данные:\nВ первой строке «Порядок: » и цели через пробел или слово «нет». Если остались цели, которые собрать нельзя, во второй строке «Не собрать: » и их имена по алфавиту через пробел.",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <iostream>\n#include <map>\n#include <set>\n#include <string>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::map<std::string, std::set<std::string>> waits;\n    for (int i = 0; i < n; i++) {\n        std::string name;\n        int k = 0;\n        std::cin >> name >> k;\n        waits[name];\n        for (int j = 0; j < k; j++) {\n            std::string other;\n            std::cin >> other;\n            waits[name].insert(other);\n        }\n    }\n    std::string order;\n    bool found = true;\n    while (found) {\n        found = false;\n        for (const auto& [name, needs] : waits) {\n            if (needs.empty()) {\n                std::string done = name;\n                order += \" \" + done;\n                waits.erase(done);\n                for (auto& [other, rest] : waits) {\n                    rest.erase(done);\n                }\n                found = true;\n                break;\n            }\n        }\n    }\n    std::cout << \"Порядок:\" << (order.empty() ? \" нет\" : order) << \"\\n\";\n    if (!waits.empty()) {\n        std::cout << \"Не собрать:\";\n        for (const auto& [name, needs] : waits) {\n            std::cout << \" \" << name;\n        }\n        std::cout << \"\\n\";\n    }\n}",
    "method": "Для каждой цели храним множество ещё не готовых зависимостей. Берём первую цель с пустым множеством, убираем её из словаря и из чужих множеств, потом ищем снова с начала. Имя копируем до erase, потому что ссылка на удалённый элемент станет висячей, и сразу выходим из цикла. Если готовых целей нет, а словарь не пуст, внутри круг.",
    "tests": [
     {
      "input": "4\napp 2 bank log\nbank 1 log\nlog 0\ntests 1 bank",
      "expected": "Порядок: log bank app tests"
     },
     {
      "input": "3\na 1 b\nb 1 a\nc 1 a",
      "expected": "Порядок: нет\nНе собрать: a b c"
     },
     {
      "input": "3\nx 1 y\ny 1 x\nlib 0",
      "expected": "Порядок: lib\nНе собрать: x y"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что делает линковщик?",
    "o": [
     "Вставляет тексты заголовков",
     "Соединяет объектные файлы и библиотеки в программу",
     "Проверяет типы переменных",
     "Запускает программу после сборки"
    ],
    "a": 1,
    "e": "Заголовки вставляет препроцессор, типы проверяет компилятор."
   },
   {
    "q": "Что означает ошибка undefined reference to `addFee(int)'?",
    "o": [
     "Функция описана два раза",
     "В коде забыта точка с запятой",
     "Функция объявлена, но её тело не нашлось",
     "Функция вызвана без аргументов"
    ],
    "a": 2,
    "e": "Чаще всего в команду сборки забыли добавить .cpp или библиотеку."
   },
   {
    "q": "Зачем в заголовке пишут #pragma once?",
    "o": [
     "Чтобы файл собирался один раз в день",
     "Чтобы функции работали быстрее",
     "Чтобы заголовок подключили только в одном .cpp",
     "Чтобы текст не вставился дважды в одну единицу трансляции"
    ],
    "a": 3,
    "e": "При повторном включении в том же файле препроцессор пропускает заголовок."
   },
   {
    "q": "Что случится, если тело обычной функции лежит в заголовке, а он подключён в двух .cpp?",
    "o": [
     "Ничего, #pragma once всё исправит",
     "Линковщик сообщит multiple definition",
     "Программа выполнит функцию дважды",
     "Останется только первое тело"
    ],
    "a": 1,
    "e": "Защита действует внутри одного файла. Нужны слово inline или перенос тела в .cpp."
   },
   {
    "q": "Как записать тело метода add класса Counter вне класса?",
    "o": [
     "void add() : Counter { ... }",
     "Counter void add() { ... }",
     "void Counter::add() { ... }",
     "void Counter.add() { ... }"
    ],
    "a": 2,
    "e": "Имя класса и два двоеточия показывают, чей это метод."
   },
   {
    "q": "Что делает флаг -Werror?",
    "o": [
     "Показывает только ошибки",
     "Исправляет предупреждения",
     "Считает предупреждения ошибками",
     "Отключает все проверки"
    ],
    "a": 2,
    "e": "Сборка не пройдёт, пока есть хоть одно предупреждение."
   },
   {
    "q": "Какая команда CMake объявляет программу?",
    "o": [
     "add_library",
     "add_executable",
     "target_link_libraries",
     "project"
    ],
    "a": 1,
    "e": "Цель-программу объявляет add_executable, библиотеку — add_library."
   },
   {
    "q": "Чем динамическая библиотека отличается от статической?",
    "o": [
     "Её нельзя использовать в C++",
     "Она всегда копируется внутрь программы",
     "Она лежит отдельным файлом и загружается при запуске",
     "Она содержит только заголовки"
    ],
    "a": 2,
    "e": "Поэтому файл .so, .dylib или .dll должен быть на компьютере пользователя."
   },
   {
    "q": "Для чего нужны vcpkg и Conan?",
    "o": [
     "Находить ошибки в памяти",
     "Форматировать исходный код",
     "Ускорять готовую программу",
     "Скачивать и собирать сторонние библиотеки"
    ],
    "a": 3,
    "e": "Это менеджеры пакетов для C++."
   },
   {
    "q": "Чем модуль лучше обычного заголовка?",
    "o": [
     "Он работает во всех старых компиляторах",
     "Он собирается один раз и показывает только export",
     "Его не нужно собирать",
     "Он вставляет текст в каждый файл"
    ],
    "a": 1,
    "e": "Имена без export снаружи не видны, а текст не разбирается заново в каждом файле."
   }
  ]
 },
 {
  "id": "cpp-6-4",
  "body": "## Как искать ошибки по порядку\nОтладка — это не гадание, а поиск по шагам:\n- **повторить** ошибку и записать, при каких данных она возникает;\n- **сузить** место: убрать лишние данные и код, пока ошибка ещё видна;\n- **понять причину**, а не просто изменить что-нибудь;\n- **исправить** и добавить тест, чтобы ошибка не вернулась.\n\nЕсли программа работала в версии 100 и сломалась к версии 200, не проверяйте все подряд. Проверьте 150, затем половину оставшегося отрезка. Хватит 7 проверок вместо 99. В git этот приём автоматизирует `git bisect`.\n\nВ C++ есть отличные помощники: отладчик, санитайзеры, тесты и анализаторы. Их запускают в терминале, поэтому часть примеров здесь — команды и настоящий вывод программ.\n\n## Отладчик gdb\n**Отладчик** останавливает программу в нужном месте и показывает переменные. Нужна сборка с флагом `-g`, который сохраняет имена и номера строк:\n```bash\ng++ -std=c++23 -g -O0 sum.cpp -o sum\ngdb ./sum\n```\nОсновные команды gdb, в скобках короткая форма:\n- `break sum.cpp:7` (`b`) — точка останова на строке, можно указать и имя функции;\n- `run` (`r`) — запустить;\n- `next` (`n`) — выполнить строку, не заходя в функции;\n- `step` (`s`) — то же, но с заходом внутрь функции;\n- `print total` (`p`) — показать значение;\n- `backtrace` (`bt`) — кто кого вызвал;\n- `info locals` — все местные переменные;\n- `continue` (`c`) — идти до следующей остановки;\n- `quit` (`q`) — выйти.\n\nДопустим, функция складывает элементы вектора, но в цикле стоит `i <= v.size()`. Остановимся только на подозрительном шаге — у точки останова бывает условие:\n```text\n(gdb) break sum.cpp:7 if i == 3\n(gdb) run\nBreakpoint 1, sum (v=std::vector of length 3, capacity 3 = {...}) at sum.cpp:7\n7\t        total += v[i];\n(gdb) print i\n$1 = 3\n(gdb) print v.size()\n$2 = 3\n```\nИндекс равен размеру — ошибка найдена. Если программа падает сама, просто запустите её в gdb и введите `bt`: он покажет строку падения.\n\nВ Visual Studio, VS Code, CLion и Xcode те же действия делают мышью. На macOS вместо gdb обычно работает `lldb` с похожими командами.\n\n## AddressSanitizer и UBSan\nОшибка с памятью опасна тем, что часто **не видна**. Программа с лишним шагом цикла спокойно напечатала у нас верный ответ 60. **Санитайзеры** — это проверки, которые компилятор встраивает в программу:\n```bash\ng++ -std=c++23 -g -fsanitize=address,undefined sum.cpp -o sum\n./sum\n```\nТеперь программа останавливается на месте ошибки (вывод сокращён):\n```text\nERROR: AddressSanitizer: heap-buffer-overflow on address 0x50200000001c\nREAD of size 4 at 0x50200000001c thread T0\n    #0 in sum(std::vector<int> const&) /home/anna/sum.cpp:7\n    #1 in main /home/anna/sum.cpp:14\n0x50200000001c is located 0 bytes after 12-byte region\n```\nЧитаем: чтение четырёх байт сразу **за** куском в 12 байт, то есть за вектором из трёх `int`. Место — строка 7. Если верхние строки списка указывают на файлы библиотеки, ищите ниже первую строку **своего** файла.\n\nЧастые сообщения:\n- `heap-buffer-overflow` — выход за границы;\n- `heap-use-after-free` — обращение к удалённой памяти, часто через старую ссылку в вектор;\n- `stack-use-after-return` — адрес переменной уже завершённой функции;\n- `detected memory leaks` — память не освободили.\n\n**UBSan** (`undefined`) ловит прочее неопределённое поведение:\n```text\nub.cpp:6:7: runtime error: signed integer overflow:\n2147483647 + 1 cannot be represented in type 'int'\nub.cpp:8:21: runtime error: shift exponent 40 is too large for 32-bit type 'int'\n```\nГонки данных между потоками ищет **ThreadSanitizer**, флаг `-fsanitize=thread`. Вместе с `address` его включить нельзя.\n\nПрограмма с санитайзерами работает в 2–3 раза медленнее, поэтому пользователям её не отдают. Зато все тесты стоит гонять именно так. Санитайзер видит только тот код, который выполнился.\n\n## Valgrind\n**Valgrind** проверяет память у готовой программы в Linux, без пересборки:\n```text\nvalgrind --leak-check=full ./leak\n\n40 bytes in 1 blocks are definitely lost in loss record 1 of 1\n   at operator new[](unsigned long)\n   by main (leak.cpp:2)\n```\nОн нашёл `new int[10]` без `delete[]`. Кроме утечек, Valgrind замечает чтение неинициализированных значений. Платить приходится временем: программа замедляется в десятки раз. Поэтому чаще берут санитайзеры, а Valgrind — когда пересобрать нельзя.\n\n## assert\n`assert` из `<cassert>` проверяет то, что **обязано** быть правдой, если программист не ошибся. Если условие ложно, программа сразу останавливается и называет файл и строку:\n```cpp\n#include <cassert>\n#include <iostream>\n\nint average(int sum, int count) {\n    assert(count > 0 && \"количество должно быть больше нуля\");\n    return sum / count;\n}\n\nint main() {\n    std::cout << average(10, 4) << \"\\n\"; // 2\n}\n```\nТекст после `&&` всегда «истинный», он нужен для подсказки. Сборка с `-DNDEBUG` (CMake добавляет его в `Release`) убирает все `assert`. Отсюда правила:\n- не помещайте в `assert` нужные действия: `assert(load())` в готовой программе исчезнет вместе с загрузкой;\n- не проверяйте им ввод пользователя, для этого есть исключения и коды ошибок.\n\nТо, что известно при компиляции, проверяйте через `static_assert`.\n\n## GoogleTest и Catch2\n**Модульный тест** вызывает маленький кусок программы и сравнивает ответ с ожидаемым. Суть можно показать в двадцати строках:\n```cpp\n#include <iostream>\n#include <string>\n\nint addFee(int amount) { return amount + amount / 100; }\n\nint failed = 0;\n\ntemplate <typename T>\nvoid check(const std::string& name, const T& actual, const T& expected) {\n    if (actual == expected) {\n        std::cout << \"OK \" << name << \"\\n\";\n    } else {\n        failed++;\n        std::cout << \"FAILED \" << name << \": \" << actual\n                  << \" вместо \" << expected << \"\\n\";\n    }\n}\n\nint main() {\n    check(\"один процент\", addFee(500), 505); // OK один процент\n    check(\"ноль\", addFee(0), 0);             // OK ноль\n    check(\"сумма 150\", addFee(150), 152);    // FAILED сумма 150: 151 вместо 152\n    return failed == 0 ? 0 : 1;\n}\n```\nКод возврата 1 сообщает серверу сборки, что есть упавшие тесты. Готовые библиотеки делают то же, но удобнее. **GoogleTest**:\n```text\n#include <gtest/gtest.h>\n\nTEST(AddFee, CountsOnePercent) {\n    EXPECT_EQ(addFee(500), 505);\n    EXPECT_EQ(addFee(0), 0);\n}\n```\n`EXPECT_EQ` при ошибке продолжает тест, `ASSERT_EQ` прерывает его. Есть `EXPECT_TRUE`, `EXPECT_THROW` и другие. То же на **Catch2**:\n```text\n#include <catch2/catch_test_macros.hpp>\n\nTEST_CASE(\"комиссия один процент\") {\n    REQUIRE(addFee(500) == 505);\n}\n```\nВ CMake программу с тестами связывают с `GTest::gtest_main`, включают `enable_testing()` и добавляют `gtest_discover_tests(bank_tests)`. Запуск: `ctest --test-dir build --output-on-failure`.\n\nЧто проверять: обычный случай, границы (ноль, пустой вектор, последний элемент), ошибочные данные. Отличный приём — сравнить быструю функцию с простой и медленной, но очевидно верной, на тысячах значений.\n\n## clang-tidy и clang-format\n**clang-tidy** читает код без запуска и находит подозрительные места:\n```text\nclang-tidy main.cpp --checks='modernize-*,performance-*,bugprone-*' -- -std=c++23\n\nmain.cpp:5:12: warning: use nullptr [modernize-use-nullptr]\nmain.cpp:8:24: warning: the parameter 'text' is copied for each invocation\nbut only used as a const reference [performance-unnecessary-value-param]\n```\nНабор проверок хранят в файле `.clang-tidy`.\n\n**clang-format** расставляет отступы и пробелы по правилам из `.clang-format`: команда `clang-format -i main.cpp` меняет файл на месте. Споры о стиле в команде заканчиваются.\n\n## CI для C++\n**CI** (непрерывная интеграция) — сервер, который собирает и проверяет проект при каждом изменении. Для GitHub правила пишут в файле `.github/workflows/ci.yml`:\n```yaml\nname: ci\non: [push, pull_request]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - run: cmake -B build -DCMAKE_BUILD_TYPE=Debug -DCMAKE_CXX_FLAGS=\"-fsanitize=address,undefined\"\n      - run: cmake --build build\n      - run: ctest --test-dir build --output-on-failure\n```\n`on` — когда запускать, `runs-on` — на какой системе, `steps` — шаги: `uses` берёт готовое действие, здесь скачивание кода, а `run` выполняет команду. Если шаг завершился с ошибкой, проверка красная, и изменение не принимают. Обычно собирают двумя компиляторами и на нескольких системах.\n\n## Итоги\n- Повторить, сузить, понять, исправить, добавить тест.\n- gdb: `break`, `run`, `next`, `print`, `bt`; сборка с `-g`.\n- Тесты запускайте с `-fsanitize=address,undefined`.\n- Valgrind проверяет готовую программу без пересборки, но медленно.\n- `assert` ловит ошибки программиста и исчезает при `NDEBUG`.\n- GoogleTest и Catch2 — тесты, clang-tidy — анализ, clang-format — стиль.\n- CI выполняет всё это при каждом изменении.",
  "tasks": [
   {
    "q": "Запишите команды для сеанса в gdb. Нужно остановиться на строке 42 файла bank.cpp, запустить программу, посмотреть переменную balance и продолжить работу.\n\nЧто нужно написать:\nЧетыре команды gdb по порядку, каждую на своей строке. Можно использовать короткие формы.",
    "lang": "text",
    "starter": "break ...",
    "solution": "break bank.cpp:42\nrun\nprint balance\ncontinue",
    "method": "Точку останова ставят до запуска, иначе программа успеет закончиться. Короткие формы b, r, p и c работают так же.",
    "tests": [
     {
      "check": "/^(\\(gdb\\)\\s*)?(b|br|break)\\s+bank\\.cpp:42$/.test(lines[0] || \"\") && /^(\\(gdb\\)\\s*)?(r|run)$/.test(lines[1] || \"\")",
      "label": "Точка останова на строке 42 файла bank.cpp, затем запуск"
     },
     {
      "check": "/^(\\(gdb\\)\\s*)?(p|print)\\s+balance$/.test(lines[2] || \"\")",
      "label": "Показана переменная balance"
     },
     {
      "check": "/^(\\(gdb\\)\\s*)?(c|cont|continue)$/.test(lines[3] || \"\") && lines.length === 4",
      "label": "Программа продолжает работу"
     }
    ]
   },
   {
    "q": "Соберите программу для поиска ошибок памяти и неопределённого поведения и запустите её. Компилятор — g++ или clang++.\n\nЧто нужно написать:\nДве команды на разных строках. Первая собирает main.cpp в программу app с отладочной информацией и санитайзерами адресов и неопределённого поведения. Вторая запускает app из текущей папки.",
    "lang": "bash",
    "starter": "# сборка\n# запуск",
    "solution": "g++ -std=c++23 -g -fsanitize=address,undefined main.cpp -o app\n./app",
    "method": "Флаг -g нужен, чтобы в отчёте были имена файлов и номера строк. Санитайзеры перечисляют через запятую или двумя отдельными флагами.",
    "tests": [
     {
      "check": "has(/(^|\\s)(g\\+\\+|clang\\+\\+)(-\\d+)?\\s[^\\n]*main\\.cpp/m) && has(/\\s-o\\s*(\\.\\/)?app(\\s|$)/m) && has(/\\s-g(gdb)?[0-3]?(\\s|$)/m)",
      "label": "main.cpp собирается в app с флагом -g"
     },
     {
      "check": "has(/-fsanitize=(\\w+,)*address/) && has(/-fsanitize=(\\w+,)*undefined/)",
      "label": "Включены оба санитайзера"
     },
     {
      "check": "/-fsanitize=[\\s\\S]*(\\n|&&|;)\\s*\\.\\/app\\s*$/.test(lines.join(\"\\n\"))",
      "label": "Программа запускается после сборки"
     }
    ]
   },
   {
    "q": "Программа считает среднее, но на больших числах ответ отрицательный. UBSan пишет: «signed integer overflow: 2000000000 + 2000000000 cannot be represented in type 'int'». Найдите причину и исправьте.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000), во второй n целых чисел через пробел (от -2000000000 до 2000000000).\n\n\nВыходные данные:\nОдно число с одним знаком после точки — среднее.",
    "lang": "cpp",
    "starter": "#include <iomanip>\n#include <iostream>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    int sum = 0;\n    for (int i = 0; i < n; i++) {\n        int x = 0;\n        std::cin >> x;\n        sum += x;\n    }\n    std::cout << std::fixed << std::setprecision(1) << sum / n << \"\\n\";\n}",
    "solution": "#include <iomanip>\n#include <iostream>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    long long sum = 0;\n    for (int i = 0; i < n; i++) {\n        int x = 0;\n        std::cin >> x;\n        sum += x;\n    }\n    std::cout << std::fixed << std::setprecision(1)\n              << static_cast<double>(sum) / n << \"\\n\";\n}",
    "method": "Каждое число помещается в int, а сумма уже нет, поэтому накопитель должен быть long long. В программе была и вторая ошибка: деление целых чисел отбрасывало дробную часть. Санитайзер о ней не скажет, её находит тест.",
    "tests": [
     {
      "input": "2\n2000000000 2000000000",
      "expected": "2000000000.0"
     },
     {
      "input": "3\n1 2 4",
      "expected": "2.3"
     },
     {
      "input": "2\n-5 -6",
      "expected": "-5.5"
     }
    ]
   },
   {
    "q": "Напишите маленькую систему тестов. Для каждого теста сравните полученный ответ с ожидаемым и в конце подведите итог.\n\n\nВходные данные:\nСтроки до конца ввода (от 1 до 1000): имя теста, полученный ответ и ожидаемый ответ — три слова через пробел.\n\n\nВыходные данные:\nДля каждого теста «OK имя» или «FAILED имя: X вместо Y», где X — полученный ответ. В последней строке «Пройдено: A из B».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\nclass TestRunner {\npublic:\n    void check(const std::string& name, const std::string& actual, const std::string& expected) {\n        // сравните и напечатайте результат\n    }\n    void report() const {\n        // напечатайте итог\n    }\nprivate:\n    int passed_ = 0;\n    int total_ = 0;\n};",
    "solution": "#include <iostream>\n#include <string>\n\nclass TestRunner {\npublic:\n    void check(const std::string& name, const std::string& actual, const std::string& expected) {\n        total_++;\n        if (actual == expected) {\n            passed_++;\n            std::cout << \"OK \" << name << \"\\n\";\n        } else {\n            std::cout << \"FAILED \" << name << \": \" << actual << \" вместо \" << expected << \"\\n\";\n        }\n    }\n    void report() const {\n        std::cout << \"Пройдено: \" << passed_ << \" из \" << total_ << \"\\n\";\n    }\nprivate:\n    int passed_ = 0;\n    int total_ = 0;\n};\n\nint main() {\n    TestRunner runner;\n    std::string name, actual, expected;\n    while (std::cin >> name >> actual >> expected) {\n        runner.check(name, actual, expected);\n    }\n    runner.report();\n}",
    "method": "Класс хранит счётчики, поэтому main не следит за ними. Упавший тест не останавливает остальные: так ведёт себя EXPECT_EQ. Хорошее сообщение показывает и полученное, и ожидаемое значение.",
    "tests": [
     {
      "input": "fee 505 505\nzero 0 0\nround 151 152",
      "expected": "OK fee\nOK zero\nFAILED round: 151 вместо 152\nПройдено: 2 из 3"
     },
     {
      "input": "empty no yes",
      "expected": "FAILED empty: no вместо yes\nПройдено: 0 из 1"
     },
     {
      "input": "a 1 1",
      "expected": "OK a\nПройдено: 1 из 1"
     }
    ]
   },
   {
    "q": "Санитайзер сообщает heap-use-after-free: программа держит ссылку на первый элемент вектора, а вектор при росте переезжает. Кроме того, через эту ссылку портится первое число. Исправьте программу.\n\n\nВходные данные:\nЦелые числа через пробел до конца ввода (от 1 до 10000 чисел, от -1000000 до 1000000).\n\n\nВыходные данные:\nТри строки: «Чисел: N», «Первое: F», «Максимум: M».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> v;\n    int x = 0;\n    std::cin >> x;\n    v.push_back(x);\n    int& best = v[0];\n    while (std::cin >> x) {\n        v.push_back(x);\n        if (x > best) {\n            best = x;\n        }\n    }\n    std::cout << \"Чисел: \" << v.size() << \"\\n\";\n    std::cout << \"Первое: \" << v[0] << \"\\n\";\n    std::cout << \"Максимум: \" << best << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> v;\n    int x = 0;\n    std::cin >> x;\n    v.push_back(x);\n    int best = v[0];\n    while (std::cin >> x) {\n        v.push_back(x);\n        if (x > best) {\n            best = x;\n        }\n    }\n    std::cout << \"Чисел: \" << v.size() << \"\\n\";\n    std::cout << \"Первое: \" << v[0] << \"\\n\";\n    std::cout << \"Максимум: \" << best << \"\\n\";\n}",
    "method": "Достаточно убрать знак &: теперь best — самостоятельная копия. Когда вектору не хватает места, он переносит элементы и освобождает старую память, а ссылки и указатели продолжают смотреть туда. Если нужна связь с элементом, храните его индекс.",
    "tests": [
     {
      "input": "3 9 2 7",
      "expected": "Чисел: 4\nПервое: 3\nМаксимум: 9"
     },
     {
      "input": "-5",
      "expected": "Чисел: 1\nПервое: -5\nМаксимум: -5"
     },
     {
      "input": "1 2 3 4 5 6 7 8 9 10",
      "expected": "Чисел: 10\nПервое: 1\nМаксимум: 10"
     }
    ]
   },
   {
    "q": "Быстрая функция isPrimeFast иногда ошибается. Напишите медленную, но простую проверку: число простое, если у него ровно два делителя. Сравните обе функции на отрезке и найдите числа, на которых ответы разные. Быструю функцию не меняйте.\n\n\nВходные данные:\nДва целых числа через пробел: начало и конец отрезка (от 1 до 5000, начало не больше конца).\n\n\nВыходные данные:\nВ первой строке числа с разными ответами через пробел по возрастанию или слово «нет». Во второй «Проверено: K» — количество чисел на отрезке.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\nbool isPrimeFast(int n) {\n    if (n < 2) {\n        return false;\n    }\n    for (int d = 2; d * d < n; d++) {\n        if (n % d == 0) {\n            return false;\n        }\n    }\n    return true;\n}\n\nbool isPrimeSlow(int n) {\n    // посчитайте все делители\n    return false;\n}",
    "solution": "#include <iostream>\n#include <string>\n\nbool isPrimeFast(int n) {\n    if (n < 2) {\n        return false;\n    }\n    for (int d = 2; d * d < n; d++) {\n        if (n % d == 0) {\n            return false;\n        }\n    }\n    return true;\n}\n\nbool isPrimeSlow(int n) {\n    int divisors = 0;\n    for (int d = 1; d <= n; d++) {\n        if (n % d == 0) {\n            divisors++;\n        }\n    }\n    return divisors == 2;\n}\n\nint main() {\n    int from = 0, to = 0;\n    std::cin >> from >> to;\n    std::string list;\n    for (int n = from; n <= to; n++) {\n        if (isPrimeFast(n) != isPrimeSlow(n)) {\n            if (!list.empty()) {\n                list += \" \";\n            }\n            list += std::to_string(n);\n        }\n    }\n    std::cout << (list.empty() ? \"нет\" : list) << \"\\n\";\n    std::cout << \"Проверено: \" << to - from + 1 << \"\\n\";\n}",
    "method": "Медленная функция повторяет определение и потому почти наверняка верна. Найденные числа 4, 9, 25 сразу подсказывают причину: это квадраты простых, значит, в условии цикла должно быть d * d <= n. Такой приём находит ошибки на границах, о которых автор теста не подумал.",
    "tests": [
     {
      "input": "1 30",
      "expected": "4 9 25\nПроверено: 30"
     },
     {
      "input": "10 20",
      "expected": "нет\nПроверено: 11"
     },
     {
      "input": "100 130",
      "expected": "121\nПроверено: 31"
     }
    ]
   },
   {
    "q": "Разберите отчёт AddressSanitizer. Вид ошибки стоит в строке с «ERROR: AddressSanitizer: » сразу после этих слов. Ниже идут строки вызовов вида «#0 0x55f6 in функция путь:строка». Найдите первую, где путь начинается с /home/: это ваш файл.\n\n\nВходные данные:\nСтроки вывода программы до конца ввода (от 1 до 1000). В путях нет пробелов.\n\n\nВыходные данные:\nТри строки: «Ошибка: вид», «Функция: имя», «Место: файл:строка» — файл без папок. Если строки с ошибкой нет, выведите «Ошибок нет».",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <iostream>\n#include <string>\n\nint main() {\n    const std::string mark = \"ERROR: AddressSanitizer: \";\n    std::string line, kind;\n    while (std::getline(std::cin, line)) {\n        std::size_t start = line.find(mark);\n        if (start != std::string::npos) {\n            start += mark.size();\n            kind = line.substr(start, line.find(' ', start) - start);\n            continue;\n        }\n        std::size_t in = line.find(\" in \");\n        std::size_t path = line.find(\" /home/\");\n        if (kind.empty() || in == std::string::npos || path == std::string::npos) {\n            continue;\n        }\n        std::cout << \"Ошибка: \" << kind << \"\\n\";\n        std::cout << \"Функция: \" << line.substr(in + 4, path - in - 4) << \"\\n\";\n        std::cout << \"Место: \" << line.substr(line.rfind('/') + 1) << \"\\n\";\n        return 0;\n    }\n    std::cout << \"Ошибок нет\\n\";\n}",
    "method": "Верхние вызовы часто относятся к стандартной библиотеке, а ошибку надо искать в своём коде. Имя функции может содержать пробелы, поэтому берём всё между « in » и началом пути. Имя файла — часть после последней косой черты.",
    "tests": [
     {
      "input": "==31420==ERROR: AddressSanitizer: heap-buffer-overflow on address 0x502\nREAD of size 4 at 0x502 thread T0\n    #0 0x5630 in sum(std::vector<int> const&) /home/anna/sum.cpp:7\n    #1 0x5631 in main /home/anna/sum.cpp:14",
      "expected": "Ошибка: heap-buffer-overflow\nФункция: sum(std::vector<int> const&)\nМесто: sum.cpp:7"
     },
     {
      "input": "Старт\n==7==ERROR: AddressSanitizer: heap-use-after-free on address 0x602\n    #0 0x1 in std::string::size() const /usr/include/c++/13/bits/basic_string.h:1071\n    #1 0x2 in printName /home/ali/app/src/user.cpp:120\n    #2 0x3 in main /home/ali/app/src/main.cpp:9",
      "expected": "Ошибка: heap-use-after-free\nФункция: printName\nМесто: user.cpp:120"
     },
     {
      "input": "Готово\n60",
      "expected": "Ошибок нет"
     }
    ]
   },
   {
    "q": "Поработайте Valgrind: проверьте журнал работы с памятью. Команда new выделяет блок с номером, команда delete освобождает его. Номер можно использовать снова только после освобождения.\n\n\nВходные данные:\nСтроки до конца ввода (от 1 до 10000): «new номер размер» или «delete номер». Номер — целое число от 1 до 1000000, размер от 1 до 1000000.\n\n\nВыходные данные:\nДля каждого ошибочного delete строка: «Повторное удаление: N», если блок уже освобождён, или «Чужой адрес: N», если такого не было. В последней строке «Утечка: S байт, блоков: K» или «Утечек нет».",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <iostream>\n#include <map>\n#include <string>\n\nint main() {\n    std::map<int, int> blocks;\n    std::string command;\n    while (std::cin >> command) {\n        int id = 0;\n        std::cin >> id;\n        if (command == \"new\") {\n            std::cin >> blocks[id];\n        } else if (!blocks.contains(id)) {\n            std::cout << \"Чужой адрес: \" << id << \"\\n\";\n        } else if (blocks[id] == 0) {\n            std::cout << \"Повторное удаление: \" << id << \"\\n\";\n        } else {\n            blocks[id] = 0;\n        }\n    }\n    long long bytes = 0;\n    int count = 0;\n    for (const auto& [id, size] : blocks) {\n        if (size > 0) {\n            bytes += size;\n            count++;\n        }\n    }\n    if (count == 0) {\n        std::cout << \"Утечек нет\\n\";\n    } else {\n        std::cout << \"Утечка: \" << bytes << \" байт, блоков: \" << count << \"\\n\";\n    }\n}",
    "method": "Освобождённый блок не убираем из словаря, а отмечаем размером ноль. Так можно отличить повторное удаление от чужого адреса. Всё, что осталось с ненулевым размером, и есть утечка. Сумма может не поместиться в int.",
    "tests": [
     {
      "input": "new 1 40\nnew 2 8\ndelete 2",
      "expected": "Утечка: 40 байт, блоков: 1"
     },
     {
      "input": "new 5 16\ndelete 5\ndelete 5\ndelete 9",
      "expected": "Повторное удаление: 5\nЧужой адрес: 9\nУтечек нет"
     },
     {
      "input": "new 1 100\ndelete 1\nnew 1 7\nnew 3 3",
      "expected": "Утечка: 10 байт, блоков: 2"
     }
    ]
   },
   {
    "q": "Напишите файл CI для GitHub Actions, который собирает проект с CMake и запускает тесты.\n\nЧто нужно написать:\n- запуск при push и pull_request;\n- одна задача на ubuntu-latest, первый шаг скачивает код действием actions/checkout;\n- дальше шаги run: настройка CMake в папку build, сборка, запуск тестов через ctest.",
    "lang": "yaml",
    "starter": "name: ci\non:\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:",
    "solution": "name: ci\non: [push, pull_request]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - run: cmake -B build\n      - run: cmake --build build\n      - run: ctest --test-dir build --output-on-failure",
    "method": "Без checkout на сервере нет вашего кода, поэтому он всегда первый. Порядок остальных шагов такой же, как на своём компьютере. Если любая команда вернёт код ошибки, следующие шаги не выполнятся.",
    "tests": [
     {
      "check": "y.on && [\"push\", \"pull_request\"].every(e => (Array.isArray(y.on) ? y.on : Object.keys(y.on)).includes(e))",
      "label": "Запуск при push и pull_request"
     },
     {
      "check": "Object.values(y.jobs).some(j => /^ubuntu/.test(j[\"runs-on\"]) && /^actions\\/checkout@/.test(((j.steps || [])[0] || {}).uses || \"\"))",
      "label": "Первый шаг на ubuntu скачивает код"
     },
     {
      "check": "Object.values(y.jobs).some(j => /cmake\\s(?!--build)[^\\n]*-B\\s*(\\.\\/)?build[\\s\\S]*cmake\\s+--build\\s+(\\.\\/)?build[\\s\\S]*ctest/.test((j.steps || []).map(s => s.run || \"\").join(\"\\n\")))",
      "label": "Настройка, сборка и тесты по порядку"
     }
    ]
   },
   {
    "q": "Найдите версию, в которой появилась ошибка, делением пополам. Версия 1 работает, версия n сломана. Храните последнюю рабочую L и первую сломанную R. Пока R - L больше 1, проверяйте версию (L + R) / 2 с отбрасыванием дробной части.\n\n\nВходные данные:\nДва целых числа через пробел: n (от 2 до 2000000000) и k — версия, где появилась ошибка (от 2 до n). Все версии до k работают, начиная с k сломаны.\n\n\nВыходные данные:\nДля каждой проверки строка «V: работает» или «V: сломана». В последней строке «Виновата версия K, проверок: C».",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <iostream>\n\nint main() {\n    int n = 0, k = 0;\n    std::cin >> n >> k;\n    int good = 1, bad = n, checks = 0;\n    while (bad - good > 1) {\n        int middle = good + (bad - good) / 2;\n        checks++;\n        if (middle >= k) {\n            std::cout << middle << \": сломана\\n\";\n            bad = middle;\n        } else {\n            std::cout << middle << \": работает\\n\";\n            good = middle;\n        }\n    }\n    std::cout << \"Виновата версия \" << bad << \", проверок: \" << checks << \"\\n\";\n}",
    "method": "После каждой проверки отрезок уменьшается вдвое, поэтому даже для двух миллиардов версий хватит 31 проверки. Сумма L + R может не поместиться в int: это известная ошибка в двоичном поиске. Запись L + (R - L) / 2 даёт то же число без переполнения.",
    "tests": [
     {
      "input": "10 7",
      "expected": "5: работает\n7: сломана\n6: работает\nВиновата версия 7, проверок: 3"
     },
     {
      "input": "2 2",
      "expected": "Виновата версия 2, проверок: 0"
     },
     {
      "input": "8 2",
      "expected": "4: сломана\n2: сломана\nВиновата версия 2, проверок: 2"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Зачем программу для отладчика собирают с флагом -g?",
    "o": [
     "Чтобы сохранить имена и номера строк",
     "Чтобы она работала быстрее",
     "Чтобы включить предупреждения",
     "Чтобы удалить комментарии"
    ],
    "a": 0,
    "e": "Без отладочной информации gdb не сможет связать команды процессора со строками кода."
   },
   {
    "q": "Какая команда gdb показывает, кто кого вызвал?",
    "o": [
     "backtrace",
     "print",
     "next",
     "continue"
    ],
    "a": 0,
    "e": "Короткая форма — bt. С неё начинают разбор падения."
   },
   {
    "q": "Чем next отличается от step?",
    "o": [
     "next запускает программу заново",
     "next показывает переменные",
     "next работает только в цикле",
     "next не заходит внутрь вызванной функции"
    ],
    "a": 3,
    "e": "step входит в функцию и останавливается на её первой строке."
   },
   {
    "q": "Что означает heap-use-after-free?",
    "o": [
     "Память забыли освободить",
     "Деление на ноль",
     "Обращение к уже освобождённой памяти",
     "Число не поместилось в int"
    ],
    "a": 2,
    "e": "Частая причина — ссылка или указатель на элемент вектора, который переехал."
   },
   {
    "q": "Какой санитайзер найдёт переполнение int?",
    "o": [
     "AddressSanitizer",
     "UBSan, флаг undefined",
     "ThreadSanitizer",
     "Никакой, это не ошибка"
    ],
    "a": 1,
    "e": "Переполнение знакового числа — неопределённое поведение."
   },
   {
    "q": "Почему программу с санитайзерами не отдают пользователям?",
    "o": [
     "Она работает заметно медленнее",
     "Она не запускается без gdb",
     "Она выводит текст на английском",
     "Она не читает файлы"
    ],
    "a": 0,
    "e": "Проверки стоят времени и памяти, зато на тестах они очень полезны."
   },
   {
    "q": "Что произойдёт с assert в сборке с NDEBUG?",
    "o": [
     "Он исчезнет из программы",
     "Он превратится в исключение",
     "Он напечатает предупреждение",
     "Ничего не изменится"
    ],
    "a": 0,
    "e": "Поэтому внутри assert нельзя писать нужные программе действия."
   },
   {
    "q": "Чем EXPECT_EQ отличается от ASSERT_EQ?",
    "o": [
     "EXPECT_EQ при неудаче продолжает тест",
     "EXPECT_EQ сравнивает только числа",
     "EXPECT_EQ останавливает все тесты",
     "EXPECT_EQ работает без GoogleTest"
    ],
    "a": 0,
    "e": "ASSERT_EQ прерывает текущий тест: его берут, когда дальше идти бессмысленно."
   },
   {
    "q": "Чем занимается clang-format?",
    "o": [
     "Ищет утечки памяти",
     "Запускает тесты на сервере",
     "Переводит код в машинные команды",
     "Расставляет отступы и пробелы по правилам"
    ],
    "a": 3,
    "e": "Ошибки ищет другой инструмент — clang-tidy."
   },
   {
    "q": "Зачем нужен CI?",
    "o": [
     "Собирать и проверять проект при каждом изменении",
     "Писать код вместо программиста",
     "Хранить пароли проекта",
     "Ускорять готовую программу"
    ],
    "a": 0,
    "e": "Поломка видна сразу, пока автор ещё помнит, что менял."
   }
  ]
 }
]);
