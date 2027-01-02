addLessons("cpp", [
 {
  "id": "cpp-6-5",
  "body": "## Функция, которую можно поставить на паузу\nОбычная функция работает от начала до `return`, и её переменные исчезают. **Корутина** умеет остановиться посередине, отдать управление и позже продолжить с того же места. Все её местные переменные при этом сохраняются.\n\nГде это полезно:\n- выдавать значения по одному, не создавая весь список;\n- ждать сеть, таймер или файл, не занимая поток;\n- описывать долгий диалог или сценарий игры обычным кодом, а не набором флагов.\n\nФункция становится корутиной, если в ней есть хотя бы одно из трёх слов:\n- `co_yield x` — отдать значение и остановиться;\n- `co_await x` — ждать чего-то;\n- `co_return x` — закончить и вернуть результат.\n\nОбычный `return` в корутине писать нельзя.\n\n## Генератор\n**Генератор** — корутина, которая выдаёт последовательность значений. C++20 добавил сами корутины, а готовый класс для генератора появился только в C++23. Поэтому сначала напишем свой. Этот код мы ещё разберём, а в задачах он уже готов:\n```cpp\n#include <coroutine>\n#include <exception>\n#include <iostream>\n#include <utility>\n\ntemplate <typename T>\nclass Generator {\npublic:\n    struct promise_type {\n        T value{};\n        Generator get_return_object() {\n            return Generator(std::coroutine_handle<promise_type>::from_promise(*this));\n        }\n        std::suspend_always initial_suspend() { return {}; }\n        std::suspend_always final_suspend() noexcept { return {}; }\n        std::suspend_always yield_value(T v) { value = std::move(v); return {}; }\n        void return_void() {}\n        void unhandled_exception() { std::terminate(); }\n    };\n    explicit Generator(std::coroutine_handle<promise_type> h) : handle_(h) {}\n    Generator(Generator&& other) noexcept : handle_(std::exchange(other.handle_, nullptr)) {}\n    ~Generator() { if (handle_) handle_.destroy(); }\n    bool next() {\n        if (!handle_.done()) handle_.resume();\n        return !handle_.done();\n    }\n    const T& value() const { return handle_.promise().value; }\nprivate:\n    std::coroutine_handle<promise_type> handle_;\n};\n\nGenerator<int> countTo(int n) {\n    for (int i = 1; i <= n; i++) {\n        co_yield i;\n    }\n}\n\nint main() {\n    auto numbers = countTo(3);\n    while (numbers.next()) {\n        std::cout << numbers.value() << \" \";\n    }\n    std::cout << \"\\n\"; // 1 2 3\n}\n```\nВызов `countTo(3)` ничего не печатает и даже не начинает цикл. Он лишь создаёт корутину на паузе. Метод `next()` продолжает её до следующего `co_yield` и говорит, есть ли новое значение.\n\nЗначения считаются **лениво**, по одному. Поэтому последовательность может быть и бесконечной:\n```text\nGenerator<long long> powers() {\n    long long x = 1;\n    while (true) {       // цикл без конца — это нормально\n        co_yield x;\n        x *= 2;\n    }\n}\n```\nСколько раз вызвать `next()`, решает тот, кто пользуется. Лишние числа никто не посчитает.\n\n## Как устроена корутина\nКомпилятор хранит состояние корутины в **кадре** — куске памяти, обычно в куче. Там лежат параметры, местные переменные и место остановки.\n\nУправляют корутиной через три вещи:\n- **возвращаемый тип**, у нас `Generator<int>`. Он нужен тому, кто вызывал;\n- **promise_type** внутри него. Это правила поведения корутины;\n- **std::coroutine_handle** — «пульт». У него есть `resume()` — продолжить, `done()` — закончилась ли, `destroy()` — удалить кадр.\n\nМетоды `promise_type` компилятор вызывает сам:\n- `get_return_object()` создаёт объект для вызывающего;\n- `initial_suspend()` решает, остановиться ли в самом начале. `std::suspend_always` — да, `std::suspend_never` — нет;\n- `yield_value(v)` срабатывает на `co_yield v`;\n- `return_void()` или `return_value(v)` — на конец функции или `co_return`. Оба сразу объявлять нельзя;\n- `unhandled_exception()` — если из корутины вылетело исключение;\n- `final_suspend()` решает, остановиться ли в конце. Остановка нужна, чтобы после конца можно было спросить `done()`.\n\nНаш `Generator` владеет кадром, как `std::unique_ptr` памятью: деструктор вызывает `destroy()`, копировать нельзя, а перемещать можно. Это обычный RAII.\n\n> Вызывать `resume()` у закончившейся корутины нельзя, это неопределённое поведение. Поэтому `next()` сначала проверяет `done()`.\n\n### Опасная ссылка\nКорутина живёт дольше, чем строка с её вызовом. Если параметр — ссылка на временный объект, к первому `next()` его уже не будет:\n```text\nGenerator<char> letters(const std::string& s);   // ОПАСНО\nauto g = letters(std::string(\"привет\"));          // строка умерла в конце строки\ng.next();                                         // чтение чужой памяти\n```\nПринимайте параметры корутин **по значению**: копия попадёт в кадр.\n\n## co_await и co_return\n`co_await` останавливает корутину, пока что-то не случится. Справа стоит объект с тремя методами:\n- `await_ready()` — если `true`, ждать не нужно;\n- `await_suspend(h)` — вызывается при остановке и получает пульт. Здесь решают, кто и когда продолжит корутину;\n- `await_resume()` — вызывается при продолжении, его результат становится значением всего `co_await`.\n\nСделаем простой планировщик: корутины по очереди уступают друг другу:\n```cpp\n#include <coroutine>\n#include <exception>\n#include <iostream>\n#include <queue>\n#include <string>\n\nstruct Job {\n    struct promise_type {\n        Job get_return_object() { return {}; }\n        std::suspend_never initial_suspend() { return {}; }\n        std::suspend_never final_suspend() noexcept { return {}; }\n        void return_void() {}\n        void unhandled_exception() { std::terminate(); }\n    };\n};\n\nstd::queue<std::coroutine_handle<>> ready;\n\nstruct Pause {\n    bool await_ready() { return false; }\n    void await_suspend(std::coroutine_handle<> h) { ready.push(h); }\n    void await_resume() {}\n};\n\nJob worker(std::string name, int steps) {\n    for (int i = 1; i <= steps; i++) {\n        std::cout << name << i << \" \";\n        co_await Pause{};\n    }\n}\n\nint main() {\n    worker(\"A\", 2);\n    worker(\"B\", 3);\n    while (!ready.empty()) {\n        auto h = ready.front();\n        ready.pop();\n        h.resume();\n    }\n    std::cout << \"\\n\"; // A1 B1 A2 B2 B3\n}\n```\nПоток один, а работы идут вперемешку. Так устроены серверы, которые держат тысячи соединений: пока одна корутина ждёт ответа, работают другие. Здесь `Job` начинает работу сразу и в конце сам удаляет свой кадр: обе остановки — `suspend_never`.\n\n`co_return x;` заканчивает корутину и передаёт `x` в `return_value(x)`. Обычно он встречается в классах вида `Task<T>`: корутина ждёт несколько операций и возвращает один результат. В самом языке `Task` нет, его берут из библиотек, например Asio или cppcoro.\n\n## std::generator\nВ C++23 генератор есть в заголовке `<generator>`, и его можно перебирать обычным циклом:\n```text\n#include <generator>\n\nstd::generator<int> countTo(int n) {\n    for (int i = 1; i <= n; i++) co_yield i;\n}\n\nfor (int x : countTo(3)) std::cout << x << \" \";\n```\nОн подходит и к `std::views`: `countTo(100) | std::views::take(5)`. Заголовок появился в GCC 14, а в компиляторе этого приложения его пока нет. Поэтому в задачах мы используем свой класс.\n\n## Что появилось в C++20 и C++23\nНовый стандарт выходит раз в три года. Многое вы уже знаете. Из **C++20**: концепты, `std::ranges`, корутины, модули, `<=>`, `std::span`, `std::format`, `std::jthread`. Ещё одна удобная вещь — имена полей при создании структуры:\n```cpp\n#include <iostream>\n#include <string>\n\nstruct Window {\n    int width = 800;\n    int height = 600;\n    std::string title = \"Окно\";\n};\n\nint main() {\n    Window w{.width = 1024, .title = \"Игра\"};\n    std::cout << w.width << \" \" << w.height << \" \" << w.title << \"\\n\"; // 1024 600 Игра\n}\n```\nПорядок имён должен совпадать с порядком полей.\n\nИз **C++23**: `std::expected`, `std::print`, `std::generator`, `std::ranges::to`, `contains` у строк. А ещё `operator[]` с несколькими индексами и **явный this**. Явный `this` — это параметр, в который попадает сам объект. Один шаблонный метод заменяет пару «обычный и `const`»:\n```cpp\n#include <iostream>\n#include <vector>\n\nclass Grid {\npublic:\n    Grid(int rows, int cols) : cols_(cols), data_(rows * cols) {}\n    template <typename Self>\n    auto&& operator[](this Self&& self, int r, int c) {\n        return self.data_[r * self.cols_ + c];\n    }\nprivate:\n    int cols_;\n    std::vector<int> data_;\n};\n\nint main() {\n    Grid g(2, 3);\n    g[1, 2] = 7;\n    const Grid& view = g;\n    std::cout << view[1, 2] << \" \" << view[0, 0] << \"\\n\"; // 7 0\n}\n```\nСтандарт выбирают флагом `-std=c++23`. Компиляторы добавляют новое постепенно, поэтому перед использованием проверяйте таблицу поддержки на cppreference.com.\n\n## C++ Core Guidelines\nЯзык большой, и в нём легко выбрать старый опасный способ. **C++ Core Guidelines** — открытый сборник советов, который начали Бьёрн Страуструп, автор C++, и Герб Саттер. У каждого правила есть номер, причина и примеры. Самые полезные:\n- ресурсы держите в объектах: RAII (R.1), без голых `new` и `delete` (R.11);\n- обычный указатель ничем не владеет (R.3);\n- всегда инициализируйте переменные (ES.20);\n- делайте `const` всё, что не меняется (Con.1);\n- интерфейс должен быть точным и со строгими типами (I.4);\n- если можно обойтись без деструктора и копирования, не пишите их (C.20);\n- возвращайте результат через `return`, а не через параметры (F.20).\n\nЧасть правил проверяет `clang-tidy` с набором `cppcoreguidelines-*`.\n\n## Типичные ошибки\n- Забыть `co_yield` или `co_return`: без них функция не корутина.\n- Передать в корутину ссылку на временный объект.\n- Читать `value()`, не проверив ответ `next()`.\n- Потерять пульт: кадр никто не удалит, и будет утечка.\n\n## Итоги\n- Корутина останавливается и продолжается, сохраняя переменные.\n- `co_yield` отдаёт значение, `co_await` ждёт, `co_return` завершает.\n- `promise_type` задаёт правила, `coroutine_handle` управляет.\n- В C++23 есть `std::generator`.\n- Параметры корутины берите по значению.\n- Core Guidelines подсказывают современный безопасный способ.",
  "tasks": [
   {
    "q": "Допишите корутину countdown, которая выдаёт числа от n до 1. Класс Generator уже готов.\n\n\nВходные данные:\nОдно целое число n (от 0 до 100).\n\n\nВыходные данные:\nЧисла от n до 1, каждое на своей строке, затем строка «Пуск!». Если n равно 0, только «Пуск!».",
    "lang": "cpp",
    "starter": "#include <coroutine>\n#include <exception>\n#include <iostream>\n#include <utility>\n\ntemplate <typename T>\nclass Generator {\npublic:\n    struct promise_type {\n        T value{};\n        Generator get_return_object() {\n            return Generator(std::coroutine_handle<promise_type>::from_promise(*this));\n        }\n        std::suspend_always initial_suspend() { return {}; }\n        std::suspend_always final_suspend() noexcept { return {}; }\n        std::suspend_always yield_value(T v) { value = std::move(v); return {}; }\n        void return_void() {}\n        void unhandled_exception() { std::terminate(); }\n    };\n    explicit Generator(std::coroutine_handle<promise_type> h) : handle_(h) {}\n    Generator(Generator&& other) noexcept : handle_(std::exchange(other.handle_, nullptr)) {}\n    ~Generator() { if (handle_) handle_.destroy(); }\n    bool next() {\n        if (!handle_.done()) handle_.resume();\n        return !handle_.done();\n    }\n    const T& value() const { return handle_.promise().value; }\nprivate:\n    std::coroutine_handle<promise_type> handle_;\n};\n\nGenerator<int> countdown(int n) {\n    co_return; // замените: выдавайте числа через co_yield\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    auto numbers = countdown(n);\n    while (numbers.next()) {\n        std::cout << numbers.value() << \"\\n\";\n    }\n    std::cout << \"Пуск!\\n\";\n}",
    "solution": "#include <coroutine>\n#include <exception>\n#include <iostream>\n#include <utility>\n\ntemplate <typename T>\nclass Generator {\npublic:\n    struct promise_type {\n        T value{};\n        Generator get_return_object() {\n            return Generator(std::coroutine_handle<promise_type>::from_promise(*this));\n        }\n        std::suspend_always initial_suspend() { return {}; }\n        std::suspend_always final_suspend() noexcept { return {}; }\n        std::suspend_always yield_value(T v) { value = std::move(v); return {}; }\n        void return_void() {}\n        void unhandled_exception() { std::terminate(); }\n    };\n    explicit Generator(std::coroutine_handle<promise_type> h) : handle_(h) {}\n    Generator(Generator&& other) noexcept : handle_(std::exchange(other.handle_, nullptr)) {}\n    ~Generator() { if (handle_) handle_.destroy(); }\n    bool next() {\n        if (!handle_.done()) handle_.resume();\n        return !handle_.done();\n    }\n    const T& value() const { return handle_.promise().value; }\nprivate:\n    std::coroutine_handle<promise_type> handle_;\n};\n\nGenerator<int> countdown(int n) {\n    for (int i = n; i > 0; i--) {\n        co_yield i;\n    }\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    auto numbers = countdown(n);\n    while (numbers.next()) {\n        std::cout << numbers.value() << \"\\n\";\n    }\n    std::cout << \"Пуск!\\n\";\n}",
    "method": "Корутина выглядит как обычный цикл, только вместо печати стоит co_yield. Печатает main: генератор не знает, что делают с его числами. Если цикл не выполнился ни разу, next() сразу вернёт false.",
    "tests": [
     {
      "input": "3",
      "expected": "3\n2\n1\nПуск!"
     },
     {
      "input": "0",
      "expected": "Пуск!"
     },
     {
      "input": "1",
      "expected": "1\nПуск!"
     }
    ]
   },
   {
    "q": "Напишите бесконечный генератор чисел Фибоначчи: 1, 1, 2, 3, 5, 8 и так далее, каждое равно сумме двух предыдущих. Возьмите из него числа, которые не больше границы, и найдите сумму чётных.\n\n\nВходные данные:\nОдно целое число — граница (от 1 до 1000000000000000).\n\n\nВыходные данные:\nДва числа через пробел: сколько всего чисел взято и сумма чётных среди них.",
    "lang": "cpp",
    "starter": "#include <coroutine>\n#include <exception>\n#include <iostream>\n#include <utility>\n\ntemplate <typename T>\nclass Generator {\npublic:\n    struct promise_type {\n        T value{};\n        Generator get_return_object() {\n            return Generator(std::coroutine_handle<promise_type>::from_promise(*this));\n        }\n        std::suspend_always initial_suspend() { return {}; }\n        std::suspend_always final_suspend() noexcept { return {}; }\n        std::suspend_always yield_value(T v) { value = std::move(v); return {}; }\n        void return_void() {}\n        void unhandled_exception() { std::terminate(); }\n    };\n    explicit Generator(std::coroutine_handle<promise_type> h) : handle_(h) {}\n    Generator(Generator&& other) noexcept : handle_(std::exchange(other.handle_, nullptr)) {}\n    ~Generator() { if (handle_) handle_.destroy(); }\n    bool next() {\n        if (!handle_.done()) handle_.resume();\n        return !handle_.done();\n    }\n    const T& value() const { return handle_.promise().value; }\nprivate:\n    std::coroutine_handle<promise_type> handle_;\n};\n\nGenerator<long long> fibonacci() {\n    while (true) {\n        co_yield 1; // напишите настоящую последовательность\n    }\n}",
    "solution": "#include <coroutine>\n#include <exception>\n#include <iostream>\n#include <utility>\n\ntemplate <typename T>\nclass Generator {\npublic:\n    struct promise_type {\n        T value{};\n        Generator get_return_object() {\n            return Generator(std::coroutine_handle<promise_type>::from_promise(*this));\n        }\n        std::suspend_always initial_suspend() { return {}; }\n        std::suspend_always final_suspend() noexcept { return {}; }\n        std::suspend_always yield_value(T v) { value = std::move(v); return {}; }\n        void return_void() {}\n        void unhandled_exception() { std::terminate(); }\n    };\n    explicit Generator(std::coroutine_handle<promise_type> h) : handle_(h) {}\n    Generator(Generator&& other) noexcept : handle_(std::exchange(other.handle_, nullptr)) {}\n    ~Generator() { if (handle_) handle_.destroy(); }\n    bool next() {\n        if (!handle_.done()) handle_.resume();\n        return !handle_.done();\n    }\n    const T& value() const { return handle_.promise().value; }\nprivate:\n    std::coroutine_handle<promise_type> handle_;\n};\n\nGenerator<long long> fibonacci() {\n    long long a = 1, b = 1;\n    while (true) {\n        co_yield a;\n        long long next = a + b;\n        a = b;\n        b = next;\n    }\n}\n\nint main() {\n    long long limit = 0;\n    std::cin >> limit;\n    auto numbers = fibonacci();\n    int count = 0;\n    long long sum = 0;\n    while (numbers.next() && numbers.value() <= limit) {\n        count++;\n        if (numbers.value() % 2 == 0) {\n            sum += numbers.value();\n        }\n    }\n    std::cout << count << \" \" << sum << \"\\n\";\n}",
    "method": "Переменные a и b живут в кадре корутины и сохраняются между вызовами. Цикл внутри бесконечный, а остановку решает main. Кадр удалит деструктор, хотя корутина так и не дошла до конца.",
    "tests": [
     {
      "input": "10",
      "expected": "6 10"
     },
     {
      "input": "1",
      "expected": "2 0"
     },
     {
      "input": "100",
      "expected": "11 44"
     }
    ]
   },
   {
    "q": "Напишите матрицу с доступом через два индекса в одних скобках: m[r, c]. Он должен работать и для чтения константной матрицы, и для записи. Данные храните в одном векторе.\n\n\nВходные данные:\nВ первой строке три целых числа: количество строк, столбцов (от 1 до 100) и команд n (от 1 до 1000). Дальше n строк «r c x»: прибавить x к ячейке (индексы с нуля, x от -1000 до 1000). Сначала все ячейки равны 0.\n\n\nВыходные данные:\nМатрица: строки по порядку, числа через пробел.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <vector>\n\nclass Matrix {\npublic:\n    Matrix(int rows, int cols) : rows_(rows), cols_(cols), data_(rows * cols) {}\n    int rows() const { return rows_; }\n    int cols() const { return cols_; }\n    // напишите operator[] с двумя индексами\nprivate:\n    int rows_;\n    int cols_;\n    std::vector<int> data_;\n};\n\nvoid print(const Matrix& m) {\n    // выведите матрицу\n}",
    "solution": "#include <iostream>\n#include <vector>\n\nclass Matrix {\npublic:\n    Matrix(int rows, int cols) : rows_(rows), cols_(cols), data_(rows * cols) {}\n    int rows() const { return rows_; }\n    int cols() const { return cols_; }\n    template <typename Self>\n    auto&& operator[](this Self&& self, int r, int c) {\n        return self.data_[r * self.cols_ + c];\n    }\nprivate:\n    int rows_;\n    int cols_;\n    std::vector<int> data_;\n};\n\nvoid print(const Matrix& m) {\n    for (int r = 0; r < m.rows(); r++) {\n        for (int c = 0; c < m.cols(); c++) {\n            std::cout << (c > 0 ? \" \" : \"\") << m[r, c];\n        }\n        std::cout << \"\\n\";\n    }\n}\n\nint main() {\n    int rows = 0, cols = 0, n = 0;\n    std::cin >> rows >> cols >> n;\n    Matrix m(rows, cols);\n    for (int i = 0; i < n; i++) {\n        int r = 0, c = 0, x = 0;\n        std::cin >> r >> c >> x;\n        m[r, c] += x;\n    }\n    print(m);\n}",
    "method": "Несколько индексов в operator[] разрешены с C++23. Явный this заменяет два метода: для обычной матрицы вернётся обычная ссылка, для константной — константная. Два отдельных метода, обычный и const, тоже были бы правильным решением.",
    "tests": [
     {
      "input": "2 3 3\n0 1 5\n1 2 -4\n0 1 2",
      "expected": "0 7 0\n0 0 -4"
     },
     {
      "input": "1 1 1\n0 0 9",
      "expected": "9"
     },
     {
      "input": "3 2 1\n2 0 1",
      "expected": "0 0\n0 0\n1 0"
     }
    ]
   },
   {
    "q": "Соедините генераторы в цепочку. Первый читает числа из ввода до конца, второй получает первый по значению и пропускает дальше только числа, которые делятся на k, причём умножает их на 10.\n\n\nВходные данные:\nВ первой строке целое число k (от 1 до 1000). Во второй целые числа через пробел до конца ввода (от 1 до 10000 чисел, от -1000000 до 1000000).\n\n\nВыходные данные:\nПодходящие числа, умноженные на 10, каждое на своей строке. В последней строке «Всего: K».",
    "lang": "cpp",
    "starter": "#include <coroutine>\n#include <exception>\n#include <iostream>\n#include <utility>\n\ntemplate <typename T>\nclass Generator {\npublic:\n    struct promise_type {\n        T value{};\n        Generator get_return_object() {\n            return Generator(std::coroutine_handle<promise_type>::from_promise(*this));\n        }\n        std::suspend_always initial_suspend() { return {}; }\n        std::suspend_always final_suspend() noexcept { return {}; }\n        std::suspend_always yield_value(T v) { value = std::move(v); return {}; }\n        void return_void() {}\n        void unhandled_exception() { std::terminate(); }\n    };\n    explicit Generator(std::coroutine_handle<promise_type> h) : handle_(h) {}\n    Generator(Generator&& other) noexcept : handle_(std::exchange(other.handle_, nullptr)) {}\n    ~Generator() { if (handle_) handle_.destroy(); }\n    bool next() {\n        if (!handle_.done()) handle_.resume();\n        return !handle_.done();\n    }\n    const T& value() const { return handle_.promise().value; }\nprivate:\n    std::coroutine_handle<promise_type> handle_;\n};\n\nGenerator<int> readNumbers() {\n    co_return; // читайте std::cin и выдавайте числа\n}\n\nGenerator<int> process(Generator<int> source, int k) {\n    co_return; // перебирайте source\n}",
    "solution": "#include <coroutine>\n#include <exception>\n#include <iostream>\n#include <utility>\n\ntemplate <typename T>\nclass Generator {\npublic:\n    struct promise_type {\n        T value{};\n        Generator get_return_object() {\n            return Generator(std::coroutine_handle<promise_type>::from_promise(*this));\n        }\n        std::suspend_always initial_suspend() { return {}; }\n        std::suspend_always final_suspend() noexcept { return {}; }\n        std::suspend_always yield_value(T v) { value = std::move(v); return {}; }\n        void return_void() {}\n        void unhandled_exception() { std::terminate(); }\n    };\n    explicit Generator(std::coroutine_handle<promise_type> h) : handle_(h) {}\n    Generator(Generator&& other) noexcept : handle_(std::exchange(other.handle_, nullptr)) {}\n    ~Generator() { if (handle_) handle_.destroy(); }\n    bool next() {\n        if (!handle_.done()) handle_.resume();\n        return !handle_.done();\n    }\n    const T& value() const { return handle_.promise().value; }\nprivate:\n    std::coroutine_handle<promise_type> handle_;\n};\n\nGenerator<int> readNumbers() {\n    int x = 0;\n    while (std::cin >> x) {\n        co_yield x;\n    }\n}\n\nGenerator<int> process(Generator<int> source, int k) {\n    while (source.next()) {\n        if (source.value() % k == 0) {\n            co_yield source.value() * 10;\n        }\n    }\n}\n\nint main() {\n    int k = 1, count = 0;\n    std::cin >> k;\n    auto result = process(readNumbers(), k);\n    while (result.next()) {\n        std::cout << result.value() << \"\\n\";\n        count++;\n    }\n    std::cout << \"Всего: \" << count << \"\\n\";\n}",
    "method": "Генератор нельзя копировать, но временный объект перемещается в параметр, а параметр хранится в кадре второй корутины. Числа проходят цепочку по одному, весь список в памяти не хранится. По той же схеме работают views::filter и views::transform.",
    "tests": [
     {
      "input": "3\n1 3 6 7 -9",
      "expected": "30\n60\n-90\nВсего: 3"
     },
     {
      "input": "5\n1 2 3",
      "expected": "Всего: 0"
     },
     {
      "input": "1\n0 8",
      "expected": "0\n80\nВсего: 2"
     }
    ]
   },
   {
    "q": "Корутина должна не только выдавать промежуточные остатки на счёте через co_yield, но и вернуть наименьший из них через co_return. Добавьте в promise_type метод return_value и допишите корутину.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000), во второй n целых чисел через пробел — изменения счёта (от -1000000 до 1000000). Сначала на счёте 0.\n\n\nВыходные данные:\nОстаток после каждого изменения, каждый на своей строке. В последней строке «Минимум: M» — наименьший из этих остатков.",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <coroutine>\n#include <exception>\n#include <iostream>\n#include <utility>\n#include <vector>\n\nclass Report {\npublic:\n    struct promise_type {\n        int value = 0;\n        int result = 0;\n        Report get_return_object() {\n            return Report(std::coroutine_handle<promise_type>::from_promise(*this));\n        }\n        std::suspend_always initial_suspend() { return {}; }\n        std::suspend_always final_suspend() noexcept { return {}; }\n        std::suspend_always yield_value(int v) { value = v; return {}; }\n        // напишите return_value: он сохраняет число в result\n        void unhandled_exception() { std::terminate(); }\n    };\n    explicit Report(std::coroutine_handle<promise_type> h) : handle_(h) {}\n    Report(Report&& other) noexcept : handle_(std::exchange(other.handle_, nullptr)) {}\n    ~Report() { if (handle_) handle_.destroy(); }\n    bool next() {\n        if (!handle_.done()) handle_.resume();\n        return !handle_.done();\n    }\n    int value() const { return handle_.promise().value; }\n    int result() const { return handle_.promise().result; }\nprivate:\n    std::coroutine_handle<promise_type> handle_;\n};\n\nReport balances(std::vector<int> changes) {\n    // выдайте остатки и верните наименьший\n}",
    "solution": "#include <algorithm>\n#include <coroutine>\n#include <exception>\n#include <iostream>\n#include <utility>\n#include <vector>\n\nclass Report {\npublic:\n    struct promise_type {\n        int value = 0;\n        int result = 0;\n        Report get_return_object() {\n            return Report(std::coroutine_handle<promise_type>::from_promise(*this));\n        }\n        std::suspend_always initial_suspend() { return {}; }\n        std::suspend_always final_suspend() noexcept { return {}; }\n        std::suspend_always yield_value(int v) { value = v; return {}; }\n        void return_value(int v) { result = v; }\n        void unhandled_exception() { std::terminate(); }\n    };\n    explicit Report(std::coroutine_handle<promise_type> h) : handle_(h) {}\n    Report(Report&& other) noexcept : handle_(std::exchange(other.handle_, nullptr)) {}\n    ~Report() { if (handle_) handle_.destroy(); }\n    bool next() {\n        if (!handle_.done()) handle_.resume();\n        return !handle_.done();\n    }\n    int value() const { return handle_.promise().value; }\n    int result() const { return handle_.promise().result; }\nprivate:\n    std::coroutine_handle<promise_type> handle_;\n};\n\nReport balances(std::vector<int> changes) {\n    int balance = 0;\n    int lowest = changes.front();\n    for (int change : changes) {\n        balance += change;\n        lowest = std::min(lowest, balance);\n        co_yield balance;\n    }\n    co_return lowest;\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<int> changes(n);\n    for (int& x : changes) {\n        std::cin >> x;\n    }\n    auto report = balances(std::move(changes));\n    while (report.next()) {\n        std::cout << report.value() << \"\\n\";\n    }\n    std::cout << \"Минимум: \" << report.result() << \"\\n\";\n}",
    "method": "co_return отдаёт число в return_value, а тот сохраняет его в promise. Читать результат можно только после конца, но до удаления кадра. Поэтому final_suspend останавливает корутину, а не удаляет её. Вектор принимаем по значению, чтобы он жил в кадре.",
    "tests": [
     {
      "input": "4\n100 -30 -90 50",
      "expected": "100\n70\n-20\n30\nМинимум: -20"
     },
     {
      "input": "1\n5",
      "expected": "5\nМинимум: 5"
     },
     {
      "input": "2\n-1 -1",
      "expected": "-1\n-2\nМинимум: -2"
     }
    ]
   },
   {
    "q": "Несколько загрузок идут в одном потоке. Каждая загрузка — корутина: она печатает номер части и уступает очередь другим через co_await Pause{}, а после последней части печатает, что закончила. Допишите корутину и цикл планировщика.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: имя загрузки (одно слово) и количество частей (от 1 до 100).\n\n\nВыходные данные:\nСтроки «имя: часть i» и «имя: готово» в том порядке, в каком они происходят. Загрузки запускаются в порядке ввода и продолжаются по кругу. После последней части загрузка тоже один раз уступает очередь. В последней строке «Продолжений: K» — сколько раз планировщик вызвал resume.",
    "lang": "cpp",
    "starter": "#include <coroutine>\n#include <exception>\n#include <iostream>\n#include <queue>\n#include <string>\n\nstruct Job {\n    struct promise_type {\n        Job get_return_object() { return {}; }\n        std::suspend_never initial_suspend() { return {}; }\n        std::suspend_never final_suspend() noexcept { return {}; }\n        void return_void() {}\n        void unhandled_exception() { std::terminate(); }\n    };\n};\n\nstd::queue<std::coroutine_handle<>> ready;\n\nstruct Pause {\n    bool await_ready() { return false; }\n    void await_suspend(std::coroutine_handle<> h) { ready.push(h); }\n    void await_resume() {}\n};\n\nJob download(std::string name, int parts) {\n    co_return; // напишите загрузку\n}",
    "solution": "#include <coroutine>\n#include <exception>\n#include <iostream>\n#include <queue>\n#include <string>\n\nstruct Job {\n    struct promise_type {\n        Job get_return_object() { return {}; }\n        std::suspend_never initial_suspend() { return {}; }\n        std::suspend_never final_suspend() noexcept { return {}; }\n        void return_void() {}\n        void unhandled_exception() { std::terminate(); }\n    };\n};\n\nstd::queue<std::coroutine_handle<>> ready;\n\nstruct Pause {\n    bool await_ready() { return false; }\n    void await_suspend(std::coroutine_handle<> h) { ready.push(h); }\n    void await_resume() {}\n};\n\nJob download(std::string name, int parts) {\n    for (int i = 1; i <= parts; i++) {\n        std::cout << name << \": часть \" << i << \"\\n\";\n        co_await Pause{};\n    }\n    std::cout << name << \": готово\\n\";\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string name;\n        int parts = 0;\n        std::cin >> name >> parts;\n        download(name, parts);\n    }\n    int resumed = 0;\n    while (!ready.empty()) {\n        auto h = ready.front();\n        ready.pop();\n        h.resume();\n        resumed++;\n    }\n    std::cout << \"Продолжений: \" << resumed << \"\\n\";\n}",
    "method": "Корутина начинает работу сразу при вызове, поэтому первые части печатаются ещё во время чтения ввода. Дальше очередь хранит приостановленные корутины и продолжает их по кругу. Имя передаём по значению: переменная из цикла main к моменту продолжения уже исчезнет.",
    "tests": [
     {
      "input": "2\nvideo 2\nmusic 1",
      "expected": "video: часть 1\nmusic: часть 1\nvideo: часть 2\nmusic: готово\nvideo: готово\nПродолжений: 3"
     },
     {
      "input": "1\na 1",
      "expected": "a: часть 1\na: готово\nПродолжений: 1"
     },
     {
      "input": "3\nx 1\ny 1\nz 2",
      "expected": "x: часть 1\ny: часть 1\nz: часть 1\nx: готово\ny: готово\nz: часть 2\nz: готово\nПродолжений: 4"
     }
    ]
   },
   {
    "q": "Опишите работу банкомата одной корутиной. Число от пользователя она получает так: int x = co_await Next{}. Сначала корутина ждёт ПИН-код 4321, на это есть три попытки. Потом она ждёт суммы для выдачи, а сумма 0 завершает работу.\n\n\nВходные данные:\nВ первой строке целое число — остаток на счёте (от 0 до 1000000). Во второй целые числа через пробел (от 1 до 1000 чисел, от 0 до 1000000) — всё, что ввёл пользователь. После завершения работы банкомата остальные числа не используются.\n\n\nВыходные данные:\nПосле каждого введённого числа одна строка. Неверный код: «Неверный ПИН», а на третий раз «Карта заблокирована», и работа закончена. Верный код: «Добро пожаловать». Сумма: «Выдано: X» или «Мало денег». Ноль вместо суммы: «Остаток: B».",
    "lang": "cpp",
    "starter": "#include <coroutine>\n#include <exception>\n#include <iostream>\n\nstruct Dialog {\n    struct promise_type {\n        Dialog get_return_object() { return {}; }\n        std::suspend_never initial_suspend() { return {}; }\n        std::suspend_never final_suspend() noexcept { return {}; }\n        void return_void() {}\n        void unhandled_exception() { std::terminate(); }\n    };\n};\n\nint mailbox = 0;                    // сюда main кладёт введённое число\nstd::coroutine_handle<> waiting;    // корутина, которая ждёт число\n\nstruct Next {\n    bool await_ready() { return false; }\n    void await_suspend(std::coroutine_handle<> h) { waiting = h; }\n    int await_resume() { waiting = nullptr; return mailbox; }\n};\n\nDialog atm(int balance) {\n    int x = co_await Next{};\n    // напишите диалог\n}\n\nint main() {\n    int balance = 0;\n    std::cin >> balance;\n    atm(balance);\n    while (waiting && std::cin >> mailbox) {\n        waiting.resume();\n    }\n}",
    "solution": "#include <coroutine>\n#include <exception>\n#include <iostream>\n\nstruct Dialog {\n    struct promise_type {\n        Dialog get_return_object() { return {}; }\n        std::suspend_never initial_suspend() { return {}; }\n        std::suspend_never final_suspend() noexcept { return {}; }\n        void return_void() {}\n        void unhandled_exception() { std::terminate(); }\n    };\n};\n\nint mailbox = 0;\nstd::coroutine_handle<> waiting;\n\nstruct Next {\n    bool await_ready() { return false; }\n    void await_suspend(std::coroutine_handle<> h) { waiting = h; }\n    int await_resume() { waiting = nullptr; return mailbox; }\n};\n\nDialog atm(int balance) {\n    int attempts = 0;\n    while (co_await Next{} != 4321) {\n        attempts++;\n        if (attempts == 3) {\n            std::cout << \"Карта заблокирована\\n\";\n            co_return;\n        }\n        std::cout << \"Неверный ПИН\\n\";\n    }\n    std::cout << \"Добро пожаловать\\n\";\n    while (true) {\n        int amount = co_await Next{};\n        if (amount == 0) {\n            std::cout << \"Остаток: \" << balance << \"\\n\";\n            co_return;\n        }\n        if (amount > balance) {\n            std::cout << \"Мало денег\\n\";\n        } else {\n            balance -= amount;\n            std::cout << \"Выдано: \" << amount << \"\\n\";\n        }\n    }\n}\n\nint main() {\n    int balance = 0;\n    std::cin >> balance;\n    atm(balance);\n    while (waiting && std::cin >> mailbox) {\n        waiting.resume();\n    }\n}",
    "method": "Число приходит из await_resume и становится значением выражения co_await. Без корутины пришлось бы хранить состояние в переменной: ждём код или сумму, какая попытка. Здесь состояние — просто место в коде. Когда корутина закончилась, waiting пуст, и main останавливается.",
    "tests": [
     {
      "input": "100\n1111 4321 70 50 0",
      "expected": "Неверный ПИН\nДобро пожаловать\nВыдано: 70\nМало денег\nОстаток: 30"
     },
     {
      "input": "500\n1 2 3 4321 100",
      "expected": "Неверный ПИН\nНеверный ПИН\nКарта заблокирована"
     },
     {
      "input": "0\n4321 0 5",
      "expected": "Добро пожаловать\nОстаток: 0"
     }
    ]
   },
   {
    "q": "Двоичное дерево поиска: меньшие числа уходят влево, большие вправо, повторы не добавляются. Напишите рекурсивный генератор, который выдаёт числа дерева по возрастанию: сначала левая часть, затем сам узел, затем правая. С его помощью выведите k наименьших чисел, не обходя остальные.\n\n\nВходные данные:\nВ первой строке два целых числа n и k (от 1 до 1000). Во второй n целых чисел через пробел (от -1000000 до 1000000), их добавляют в дерево по порядку.\n\n\nВыходные данные:\nНе больше k наименьших различных чисел по возрастанию через пробел.",
    "lang": "cpp",
    "starter": "#include <coroutine>\n#include <exception>\n#include <iostream>\n#include <memory>\n#include <utility>\n\ntemplate <typename T>\nclass Generator {\npublic:\n    struct promise_type {\n        T value{};\n        Generator get_return_object() {\n            return Generator(std::coroutine_handle<promise_type>::from_promise(*this));\n        }\n        std::suspend_always initial_suspend() { return {}; }\n        std::suspend_always final_suspend() noexcept { return {}; }\n        std::suspend_always yield_value(T v) { value = std::move(v); return {}; }\n        void return_void() {}\n        void unhandled_exception() { std::terminate(); }\n    };\n    explicit Generator(std::coroutine_handle<promise_type> h) : handle_(h) {}\n    Generator(Generator&& other) noexcept : handle_(std::exchange(other.handle_, nullptr)) {}\n    ~Generator() { if (handle_) handle_.destroy(); }\n    bool next() {\n        if (!handle_.done()) handle_.resume();\n        return !handle_.done();\n    }\n    const T& value() const { return handle_.promise().value; }\nprivate:\n    std::coroutine_handle<promise_type> handle_;\n};\n\nstruct Node {\n    int value = 0;\n    std::unique_ptr<Node> left, right;\n};\n\nvoid insert(std::unique_ptr<Node>& root, int value) {\n    // добавьте число в дерево\n}\n\nGenerator<int> walk(const Node* node) {\n    co_return; // обойдите дерево\n}",
    "solution": "#include <coroutine>\n#include <exception>\n#include <iostream>\n#include <memory>\n#include <utility>\n\ntemplate <typename T>\nclass Generator {\npublic:\n    struct promise_type {\n        T value{};\n        Generator get_return_object() {\n            return Generator(std::coroutine_handle<promise_type>::from_promise(*this));\n        }\n        std::suspend_always initial_suspend() { return {}; }\n        std::suspend_always final_suspend() noexcept { return {}; }\n        std::suspend_always yield_value(T v) { value = std::move(v); return {}; }\n        void return_void() {}\n        void unhandled_exception() { std::terminate(); }\n    };\n    explicit Generator(std::coroutine_handle<promise_type> h) : handle_(h) {}\n    Generator(Generator&& other) noexcept : handle_(std::exchange(other.handle_, nullptr)) {}\n    ~Generator() { if (handle_) handle_.destroy(); }\n    bool next() {\n        if (!handle_.done()) handle_.resume();\n        return !handle_.done();\n    }\n    const T& value() const { return handle_.promise().value; }\nprivate:\n    std::coroutine_handle<promise_type> handle_;\n};\n\nstruct Node {\n    int value = 0;\n    std::unique_ptr<Node> left, right;\n};\n\nvoid insert(std::unique_ptr<Node>& root, int value) {\n    if (!root) {\n        root = std::make_unique<Node>();\n        root->value = value;\n    } else if (value < root->value) {\n        insert(root->left, value);\n    } else if (value > root->value) {\n        insert(root->right, value);\n    }\n}\n\nGenerator<int> walk(const Node* node) {\n    if (node == nullptr) {\n        co_return;\n    }\n    auto left = walk(node->left.get());\n    while (left.next()) {\n        co_yield left.value();\n    }\n    co_yield node->value;\n    auto right = walk(node->right.get());\n    while (right.next()) {\n        co_yield right.value();\n    }\n}\n\nint main() {\n    int n = 0, k = 0;\n    std::cin >> n >> k;\n    std::unique_ptr<Node> root;\n    for (int i = 0; i < n; i++) {\n        int x = 0;\n        std::cin >> x;\n        insert(root, x);\n    }\n    auto numbers = walk(root.get());\n    for (int i = 0; i < k && numbers.next(); i++) {\n        std::cout << (i > 0 ? \" \" : \"\") << numbers.value();\n    }\n    std::cout << \"\\n\";\n}",
    "method": "Вложенный генератор выдаёт числа поддерева, а внешний передаёт их дальше. Мы берём k чисел и останавливаемся, правая часть дерева может остаться нетронутой. Деревом владеют unique_ptr, обход получает обычный указатель, который ничем не владеет. Условие цикла проверяет i до вызова next(), чтобы не делать лишний шаг.",
    "tests": [
     {
      "input": "6 3\n50 20 70 10 20 30",
      "expected": "10 20 30"
     },
     {
      "input": "2 10\n5 -5",
      "expected": "-5 5"
     },
     {
      "input": "3 5\n7 7 7",
      "expected": "7"
     }
    ]
   },
   {
    "q": "Слейте два упорядоченных потока чисел в один упорядоченный с помощью генератора merge. Он получает два генератора и каждый раз выдаёт меньшее из двух текущих чисел. При равенстве сначала идёт число из первого потока.\n\n\nВходные данные:\nВ первой строке целое число n и n целых чисел по неубыванию, во второй целое число m и m таких же чисел (n и m от 0 до 1000, числа от -1000000 до 1000000).\n\n\nВыходные данные:\nВ первой строке все числа по неубыванию через пробел или слово «пусто». Во второй — для каждого числа цифра 1 или 2, номер потока, без пробелов; если чисел нет, второй строки нет.",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <coroutine>\n#include <exception>\n#include <iostream>\n#include <string>\n#include <utility>\n#include <vector>\n\ntemplate <typename T>\nclass Generator {\npublic:\n    struct promise_type {\n        T value{};\n        Generator get_return_object() {\n            return Generator(std::coroutine_handle<promise_type>::from_promise(*this));\n        }\n        std::suspend_always initial_suspend() { return {}; }\n        std::suspend_always final_suspend() noexcept { return {}; }\n        std::suspend_always yield_value(T v) { value = std::move(v); return {}; }\n        void return_void() {}\n        void unhandled_exception() { std::terminate(); }\n    };\n    explicit Generator(std::coroutine_handle<promise_type> h) : handle_(h) {}\n    Generator(Generator&& other) noexcept : handle_(std::exchange(other.handle_, nullptr)) {}\n    ~Generator() { if (handle_) handle_.destroy(); }\n    bool next() {\n        if (!handle_.done()) handle_.resume();\n        return !handle_.done();\n    }\n    const T& value() const { return handle_.promise().value; }\nprivate:\n    std::coroutine_handle<promise_type> handle_;\n};\n\nstruct Item {\n    int value = 0;\n    int source = 0;\n};\n\nGenerator<Item> fromVector(std::vector<int> v, int source) {\n    for (int x : v) {\n        co_yield Item{.value = x, .source = source};\n    }\n}\n\nGenerator<Item> merge(Generator<Item> a, Generator<Item> b) {\n    bool hasA = a.next(), hasB = b.next();\n    while (hasA || hasB) {\n        if (hasA && (!hasB || a.value().value <= b.value().value)) {\n            co_yield a.value();\n            hasA = a.next();\n        } else {\n            co_yield b.value();\n            hasB = b.next();\n        }\n    }\n}\n\nstd::vector<int> readVector() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    return v;\n}\n\nint main() {\n    auto first = readVector();\n    auto second = readVector();\n    auto all = merge(fromVector(std::move(first), 1), fromVector(std::move(second), 2));\n    std::string values, sources;\n    while (all.next()) {\n        values += std::to_string(all.value().value) + \" \";\n        sources += std::to_string(all.value().source);\n    }\n    if (values.empty()) {\n        std::cout << \"пусто\\n\";\n    } else {\n        values.pop_back();\n        std::cout << values << \"\\n\" << sources << \"\\n\";\n    }\n}",
    "method": "Для каждого потока помним, есть ли в нём текущее число. Продвигаем только тот поток, из которого взяли. Номер потока едет вместе с числом в структуре Item. Сравнение через <= даёт первому потоку преимущество при равенстве.",
    "tests": [
     {
      "input": "3 1 4 9\n4 2 4 5 10",
      "expected": "1 2 4 4 5 9 10\n1212212"
     },
     {
      "input": "0\n0",
      "expected": "пусто"
     },
     {
      "input": "0\n2 -1 3",
      "expected": "-1 3\n22"
     }
    ]
   },
   {
    "q": "Напишите таймеры на корутинах с учебными часами. Выражение co_await Sleep{ms} кладёт корутину в очередь с временем пробуждения. Планировщик берёт самую раннюю, переводит часы на её время и продолжает её. При равном времени раньше просыпается та, что раньше заснула.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: имя (одно слово), интервал в мс и количество срабатываний (целые от 1 до 1000).\n\n\nВыходные данные:\nДля каждого срабатывания строка «[T] имя i», где T — время на часах, i — номер срабатывания с единицы. Часы начинают с 0, первое срабатывание происходит через один интервал. В последней строке «Время: T» — показания часов в конце.",
    "lang": "cpp",
    "starter": "#include <coroutine>\n#include <exception>\n#include <iostream>\n#include <queue>\n#include <string>\n#include <vector>\n\nstruct Job {\n    struct promise_type {\n        Job get_return_object() { return {}; }\n        std::suspend_never initial_suspend() { return {}; }\n        std::suspend_never final_suspend() noexcept { return {}; }\n        void return_void() {}\n        void unhandled_exception() { std::terminate(); }\n    };\n};\n\nint now = 0;       // учебные часы\nint counter = 0;   // порядок засыпания\n\nstruct Timer {\n    int time = 0;\n    int order = 0;\n    std::coroutine_handle<> handle;\n};\n// нужны очередь с приоритетом, Sleep, корутина и планировщик",
    "solution": "#include <coroutine>\n#include <exception>\n#include <iostream>\n#include <queue>\n#include <string>\n#include <vector>\n\nstruct Job {\n    struct promise_type {\n        Job get_return_object() { return {}; }\n        std::suspend_never initial_suspend() { return {}; }\n        std::suspend_never final_suspend() noexcept { return {}; }\n        void return_void() {}\n        void unhandled_exception() { std::terminate(); }\n    };\n};\n\nint now = 0;\nint counter = 0;\n\nstruct Timer {\n    int time = 0;\n    int order = 0;\n    std::coroutine_handle<> handle;\n};\n\nstruct Later {\n    bool operator()(const Timer& a, const Timer& b) const {\n        return a.time != b.time ? a.time > b.time : a.order > b.order;\n    }\n};\n\nstd::priority_queue<Timer, std::vector<Timer>, Later> timers;\n\nstruct Sleep {\n    int ms = 0;\n    bool await_ready() { return false; }\n    void await_suspend(std::coroutine_handle<> h) { timers.push({now + ms, counter++, h}); }\n    void await_resume() {}\n};\n\nJob repeat(std::string name, int interval, int times) {\n    for (int i = 1; i <= times; i++) {\n        co_await Sleep{interval};\n        std::cout << \"[\" << now << \"] \" << name << \" \" << i << \"\\n\";\n    }\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string name;\n        int interval = 0, times = 0;\n        std::cin >> name >> interval >> times;\n        repeat(name, interval, times);\n    }\n    while (!timers.empty()) {\n        Timer next = timers.top();\n        timers.pop();\n        now = next.time;\n        next.handle.resume();\n    }\n    std::cout << \"Время: \" << now << \"\\n\";\n}",
    "method": "Очередь с приоритетом по умолчанию отдаёт наибольший элемент, поэтому сравнение перевёрнуто. Поле order разрешает ничьи. Настоящие библиотеки устроены так же: вместо учебных часов они спрашивают время у системы, а вместе с таймерами ждут события сети.",
    "tests": [
     {
      "input": "2\ncat 100 3\ndog 250 1",
      "expected": "[100] cat 1\n[200] cat 2\n[250] dog 1\n[300] cat 3\nВремя: 300"
     },
     {
      "input": "1\ntick 5 1",
      "expected": "[5] tick 1\nВремя: 5"
     },
     {
      "input": "2\na 10 2\nb 20 1",
      "expected": "[10] a 1\n[20] b 1\n[20] a 2\nВремя: 20"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем корутина отличается от обычной функции?",
    "o": [
     "Она всегда работает в отдельном потоке",
     "Она не имеет параметров",
     "Она может остановиться и продолжить с того же места",
     "Она вызывается только один раз"
    ],
    "a": 2,
    "e": "Местные переменные сохраняются в кадре корутины между остановками."
   },
   {
    "q": "Что делает функцию корутиной?",
    "o": [
     "Одно из слов co_yield, co_await или co_return в теле",
     "Слово coroutine перед именем",
     "Тип результата auto",
     "Подключённый заголовок <coroutine>"
    ],
    "a": 0,
    "e": "Компилятор смотрит на тело функции, отдельной пометки в заголовке нет."
   },
   {
    "q": "Что делает co_yield x?",
    "o": [
     "Завершает корутину с результатом x",
     "Отдаёт x и приостанавливает корутину",
     "Запускает корутину x",
     "Печатает x"
    ],
    "a": 1,
    "e": "После продолжения работа пойдёт со следующей команды."
   },
   {
    "q": "Что сделает вызов countTo(3) для нашего Generator?",
    "o": [
     "Выдаст сразу три числа",
     "Напечатает первое число",
     "Создаст корутину, которая ждёт первого next()",
     "Вернёт вектор из трёх чисел"
    ],
    "a": 2,
    "e": "initial_suspend возвращает suspend_always, поэтому тело ещё не началось."
   },
   {
    "q": "Зачем нужен std::coroutine_handle?",
    "o": [
     "Чтобы хранить значения генератора",
     "Чтобы создать новый поток",
     "Чтобы продолжить корутину или удалить её кадр",
     "Чтобы перехватить исключение"
    ],
    "a": 2,
    "e": "Это пульт управления с методами resume, done и destroy."
   },
   {
    "q": "Почему опасно принимать параметр корутины по ссылке?",
    "o": [
     "Ссылки в корутинах запрещены",
     "Корутина станет медленнее",
     "Объект может исчезнуть раньше, чем корутина продолжится",
     "Ссылка превратится в указатель"
    ],
    "a": 2,
    "e": "Кадр хранит только саму ссылку. Параметр по значению копируется в кадр целиком."
   },
   {
    "q": "Что становится значением выражения co_await x?",
    "o": [
     "Всегда число ноль",
     "Результат await_resume()",
     "Результат await_ready()",
     "Пульт текущей корутины"
    ],
    "a": 1,
    "e": "Этот метод вызывается в момент продолжения корутины."
   },
   {
    "q": "В каком стандарте появился std::generator?",
    "o": [
     "C++11",
     "C++23",
     "C++17",
     "C++20"
    ],
    "a": 1,
    "e": "Корутины есть в C++20, а готовый генератор добавили в C++23."
   },
   {
    "q": "Что даёт запись Window w{.width = 1024}?",
    "o": [
     "Меняет тип поля width",
     "Создаёт 1024 окна",
     "Вызывает метод width",
     "Задаёт поле по имени, остальные берут значения по умолчанию"
    ],
    "a": 3,
    "e": "Имена полей при создании структуры разрешены с C++20."
   },
   {
    "q": "Что советуют C++ Core Guidelines о памяти?",
    "o": [
     "Вызывать delete как можно раньше",
     "Управлять ресурсами через RAII, без голых new и delete",
     "Хранить всё в глобальных переменных",
     "Не использовать стандартную библиотеку"
    ],
    "a": 1,
    "e": "Владельцем памяти должен быть объект: вектор, строка или умный указатель."
   }
  ]
 },
 {
  "id": "cpp-7-1",
  "body": "## Как подходить к алгоритмической задаче\nТакие задачи встречаются на собеседованиях и соревнованиях, а приёмы из них — в обычной работе. Порядок действий почти всегда один:\n- прочитать условие и **ограничения**;\n- решить пример руками;\n- придумать простое решение и оценить, сколько в нём шагов;\n- если шагов слишком много, подобрать приём быстрее;\n- проверить границы: один элемент, ноль, все одинаковые, самые большие числа.\n\nОбычный компьютер выполняет около ста миллионов простых шагов в секунду. Отсюда подсказка по размеру данных:\n- n до 20 — можно перебрать все наборы, O(2ⁿ);\n- n до нескольких тысяч — годится O(n²);\n- n до миллиона — нужно O(n log n) или O(n).\n\nСразу проверьте и **тип**: сумма ста тысяч чисел по миллиарду не помещается в `int`, нужен `long long`.\n\n## Два указателя\nДва индекса идут по массиву и никогда не возвращаются назад. Поэтому шагов не n², а около 2n.\n\nПервый вид — индексы идут **навстречу** по отсортированным данным. Есть ли два числа с суммой 15?\n```cpp\nstd::vector<int> v = {1, 3, 4, 6, 9, 11};\nstd::size_t left = 0, right = v.size() - 1;\nwhile (left < right) {\n    int sum = v[left] + v[right];\n    if (sum == 15) {\n        break;\n    }\n    if (sum < 15) {\n        left++;   // мало — берём число побольше\n    } else {\n        right--;  // много — берём число поменьше\n    }\n}\nstd::cout << v[left] << \" \" << v[right] << \"\\n\"; // 4 11\n```\nВторой вид — **скользящее окно**. Правая граница добавляет элемент, левая убирает лишние. Найдём самый длинный отрезок с суммой не больше 10. Все числа положительные:\n```cpp\nstd::vector<int> v = {4, 2, 3, 1, 7, 2};\nstd::size_t left = 0, best = 0;\nint sum = 0;\nfor (std::size_t right = 0; right < v.size(); right++) {\n    sum += v[right];\n    while (sum > 10) {\n        sum -= v[left];\n        left++;\n    }\n    best = std::max(best, right - left + 1);\n}\nstd::cout << best << \"\\n\"; // 4\n```\nХотя внутри есть `while`, левая граница за всё время сдвинется не больше n раз. Итог — O(n). С отрицательными числами приём не работает: добавление элемента может уменьшить сумму.\n\n## Префиксные суммы\nНужно много раз узнать сумму на отрезке. Складывать каждый раз заново долго. Посчитаем заранее суммы от начала: `p[i]` — сумма первых i элементов. Тогда сумма на отрезке — разность двух готовых чисел:\n```cpp\nstd::vector<int> v = {5, 1, 4, 2, 8};\nstd::vector<long long> p(v.size() + 1, 0);\nfor (std::size_t i = 0; i < v.size(); i++) {\n    p[i + 1] = p[i] + v[i];\n}\n// сумма элементов с индексами от 1 до 3 включительно\nstd::cout << p[4] - p[1] << \"\\n\"; // 7\n```\nПодготовка занимает O(n), каждый ответ — O(1). Нулевой элемент `p[0] = 0` избавляет от отдельного случая для отрезков с начала.\n\nТот же приём со словарём считает отрезки с суммой ровно K. Если сумма от начала сейчас равна S, то годится каждое начало, где сумма была S − K. Остаётся хранить, сколько раз встречалась каждая сумма.\n\n## Бинарный поиск по ответу\nДвоичный поиск нужен не только для массивов. Его применяют, если на вопрос «хватит ли X?» ответы идут так: нет, нет, нет, да, да, да. Ищем первое «да».\n\nПример: пакеты нельзя делить и менять местами, нужно развезти их за 3 рейса. Какая наименьшая грузоподъёмность подойдёт?\n```cpp\n#include <algorithm>\n#include <iostream>\n#include <numeric>\n#include <vector>\n\nbool enough(const std::vector<int>& packs, int trips, long long capacity) {\n    long long load = 0;\n    int used = 1;\n    for (int p : packs) {\n        if (load + p > capacity) {\n            used++;\n            load = 0;\n        }\n        load += p;\n    }\n    return used <= trips;\n}\n\nint main() {\n    std::vector<int> packs = {7, 2, 5, 10, 8};\n    long long low = *std::max_element(packs.begin(), packs.end());\n    long long high = std::accumulate(packs.begin(), packs.end(), 0LL);\n    while (low < high) {\n        long long middle = low + (high - low) / 2;\n        if (enough(packs, 3, middle)) {\n            high = middle;      // подходит, пробуем меньше\n        } else {\n            low = middle + 1;   // мало\n        }\n    }\n    std::cout << low << \"\\n\"; // 14\n}\n```\nПроверить один ответ просто, а найти сразу — трудно. Это и есть признак приёма. Число проверок — логарифм диапазона: для миллиарда около 30.\n\n## Обход графа: BFS и DFS\n**Граф** — это точки (**вершины**) и связи между ними (**рёбра**): города и дороги, люди и дружба, клетки поля. Хранят его списками соседей: `g[v]` — все, кто соединён с v.\n\n**BFS**, обход в ширину, идёт волнами: сначала соседи старта, потом соседи соседей. Он использует очередь и находит **кратчайший путь** по числу рёбер:\n```cpp\nstd::vector<std::vector<int>> g = {{1, 2}, {0, 3}, {0, 3}, {1, 2, 4}, {3}};\nstd::vector<int> dist(g.size(), -1); // -1 — ещё не были\nstd::queue<int> q;\ndist[0] = 0;\nq.push(0);\nwhile (!q.empty()) {\n    int v = q.front();\n    q.pop();\n    for (int to : g[v]) {\n        if (dist[to] == -1) {\n            dist[to] = dist[v] + 1;\n            q.push(to);\n        }\n    }\n}\nfor (int d : dist) {\n    std::cout << d << \" \";\n}\nstd::cout << \"\\n\"; // 0 1 1 2 3\n```\nВершину отмечают **при добавлении** в очередь, а не при извлечении. Иначе она попадёт туда много раз.\n\n**DFS**, обход в глубину, идёт по одной дороге до конца и возвращается. Его удобно писать рекурсией. Он отвечает на вопросы «можно ли дойти» и «сколько отдельных частей»:\n```cpp\n#include <iostream>\n#include <vector>\n\nstd::vector<std::vector<int>> g = {{1}, {0}, {3}, {2}, {}};\nstd::vector<bool> seen(5, false);\n\nvoid dfs(int v) {\n    seen[v] = true;\n    for (int to : g[v]) {\n        if (!seen[to]) {\n            dfs(to);\n        }\n    }\n}\n\nint main() {\n    int parts = 0;\n    for (int v = 0; v < 5; v++) {\n        if (!seen[v]) {\n            parts++;\n            dfs(v);\n        }\n    }\n    std::cout << parts << \"\\n\"; // 3\n}\n```\nОба обхода занимают O(вершины + рёбра). На очень длинной цепочке рекурсия может переполнить стек, тогда берут BFS или свой `std::stack`.\n\nДля клеток поля соседей не хранят, а вычисляют. Удобны два массива сдвигов: `dr = {1, -1, 0, 0}` и `dc = {0, 0, 1, -1}`. Не забывайте проверять границы.\n\n## Динамическое программирование\n**Динамическое программирование** (ДП) — это ответ на большую задачу через готовые ответы на меньшие. Каждый считается один раз и записывается в таблицу. План такой:\n- что означает `dp[i]`;\n- как получить его из предыдущих;\n- с чего начать;\n- где лежит ответ.\n\nСколькими способами можно подняться на n ступенек, если шагать по одной или по две? На ступеньку i приходят с i−1 или с i−2:\n```cpp\nint n = 5;\nstd::vector<long long> dp(n + 1, 0);\ndp[0] = 1; // стоять внизу — один способ\ndp[1] = 1;\nfor (int i = 2; i <= n; i++) {\n    dp[i] = dp[i - 1] + dp[i - 2];\n}\nstd::cout << dp[n] << \"\\n\"; // 8\n```\nОбычная рекурсия считала бы одни и те же ступеньки снова и снова, и при n = 50 ждать пришлось бы минуты.\n\nКлассика ДП — **рюкзак**. Каждую вещь можно взять один раз, нужно набрать наибольшую ценность при весе не больше W. `dp[w]` — лучшая ценность при весе до w:\n```cpp\nstd::vector<int> weight = {3, 4, 5}, price = {30, 50, 60};\nint limit = 8;\nstd::vector<int> dp(limit + 1, 0);\nfor (std::size_t i = 0; i < weight.size(); i++) {\n    for (int w = limit; w >= weight[i]; w--) {\n        dp[w] = std::max(dp[w], dp[w - weight[i]] + price[i]);\n    }\n}\nstd::cout << dp[limit] << \"\\n\"; // 90\n```\nВес перебирают **сверху вниз**. При движении снизу вверх вещь могла бы попасть в рюкзак несколько раз.\n\n## Быстрый ввод и вывод\nПотоки C++ по умолчанию согласуют себя со старыми функциями языка C. Если данных сотни тысяч, отключите это в начале `main`:\n```cpp\n#include <iostream>\n\nint main() {\n    std::ios::sync_with_stdio(false);\n    std::cin.tie(nullptr);\n    int n = 0;\n    std::cin >> n;\n}\n```\nВторая строка отменяет сброс вывода перед каждым чтением. Пишите `\"\\n\"`, а не `std::endl`: `endl` каждый раз заставляет систему выводить накопленное. После `sync_with_stdio(false)` не смешивайте `std::cout` и `printf`.\n\n## Типичные ошибки\n- Переполнение `int` в сумме или произведении.\n- Ошибка на единицу в границах отрезка: решите сразу, входят ли концы.\n- Бесконечный двоичный поиск: при `low = middle` отрезок из двух чисел не уменьшается.\n- Забытая отметка «уже были» в графе с циклом.\n\n## Итоги\n- Ограничения подсказывают нужную сложность.\n- Два указателя — отрезки и пары, префиксные суммы — много запросов суммы.\n- Если ответы «нет, нет, да, да», ищите границу двоичным поиском.\n- BFS — кратчайший путь, DFS — связные части.\n- ДП: смысл таблицы, переход, начало, ответ.\n- Для больших данных ускорьте ввод.",
  "tasks": [
   {
    "q": "Ответьте на много запросов о сумме чисел на отрезке. Складывать каждый отрезок заново слишком долго, используйте префиксные суммы.\n\n\nВходные данные:\nВ первой строке два целых числа n и q (от 1 до 100000). Во второй n целых чисел через пробел (от -1000000000 до 1000000000). Дальше q строк: номера начала и конца отрезка (с 1, начало не больше конца, концы входят).\n\n\nВыходные данные:\nДля каждого запроса сумма на своей строке.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <vector>\n\nint main() {\n    std::ios::sync_with_stdio(false);\n    std::cin.tie(nullptr);\n    int n = 0, q = 0;\n    std::cin >> n >> q;\n    std::vector<long long> p(n + 1, 0);\n    // заполните p и ответьте на запросы\n}",
    "solution": "#include <iostream>\n#include <vector>\n\nint main() {\n    std::ios::sync_with_stdio(false);\n    std::cin.tie(nullptr);\n    int n = 0, q = 0;\n    std::cin >> n >> q;\n    std::vector<long long> p(n + 1, 0);\n    for (int i = 1; i <= n; i++) {\n        long long x = 0;\n        std::cin >> x;\n        p[i] = p[i - 1] + x;\n    }\n    while (q-- > 0) {\n        int from = 0, to = 0;\n        std::cin >> from >> to;\n        std::cout << p[to] - p[from - 1] << \"\\n\";\n    }\n}",
    "method": "p[i] — сумма первых i чисел. Из суммы до конца отрезка вычитаем сумму всего, что стоит до его начала, поэтому индекс from - 1. Суммы достигают ста триллионов, нужен long long.",
    "tests": [
     {
      "input": "5 3\n5 1 4 2 8\n2 4\n1 5\n3 3",
      "expected": "7\n20\n4"
     },
     {
      "input": "1 1\n-7\n1 1",
      "expected": "-7"
     },
     {
      "input": "3 1\n1000000000 1000000000 1000000000\n1 3",
      "expected": "3000000000"
     }
    ]
   },
   {
    "q": "Найдите самый длинный отрезок подряд идущих дней, за которые потрачено не больше S. Используйте скользящее окно.\n\n\nВходные данные:\nВ первой строке два целых числа: n (от 1 до 100000) и S (от 1 до 1000000000). Во второй n целых чисел через пробел — траты по дням (от 1 до 1000000).\n\n\nВыходные данные:\nДва числа через пробел: длина отрезка и номер его первого дня (с 1). Если таких отрезков несколько, выведите самый ранний. Если нет ни одного, выведите 0 0.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <vector>\n\nint main() {\n    int n = 0;\n    long long limit = 0;\n    std::cin >> n >> limit;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    // правая граница добавляет день, левая убирает лишние\n}",
    "solution": "#include <iostream>\n#include <vector>\n\nint main() {\n    int n = 0;\n    long long limit = 0;\n    std::cin >> n >> limit;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    long long sum = 0;\n    int left = 0, best = 0, start = 0;\n    for (int right = 0; right < n; right++) {\n        sum += v[right];\n        while (sum > limit) {\n            sum -= v[left];\n            left++;\n        }\n        int length = right - left + 1;\n        if (length > best) {\n            best = length;\n            start = left + 1;\n        }\n    }\n    std::cout << best << \" \" << start << \"\\n\";\n}",
    "method": "Если добавленный день слишком дорогой, окно сжимается до пустого: left станет на единицу больше right, и длина равна нулю. Строгое сравнение оставляет самый ранний из равных отрезков. Каждый день входит в окно и выходит из него не больше одного раза.",
    "tests": [
     {
      "input": "6 10\n4 2 3 1 7 2",
      "expected": "4 1"
     },
     {
      "input": "3 5\n6 7 8",
      "expected": "0 0"
     },
     {
      "input": "5 4\n3 1 9 2 2",
      "expected": "2 1"
     }
    ]
   },
   {
    "q": "Посчитайте острова на карте. Знак # — земля, точка — вода. Клетки земли, соседние по вертикали или горизонтали, принадлежат одному острову.\n\n\nВходные данные:\nВ первой строке два целых числа: количество строк и столбцов (от 1 до 50). Дальше строки карты из знаков # и точек.\n\n\nВыходные данные:\nДва числа через пробел: количество островов и размер самого большого в клетках.",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <iostream>\n#include <string>\n#include <vector>\n\nstd::vector<std::string> field;\n\n// обходит остров и возвращает количество его клеток\nint dfs(int r, int c) {\n    return 0;\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <string>\n#include <vector>\n\nstd::vector<std::string> field;\n\nint dfs(int r, int c) {\n    int rows = field.size(), cols = field[0].size();\n    if (r < 0 || r >= rows || c < 0 || c >= cols || field[r][c] != '#') {\n        return 0;\n    }\n    field[r][c] = '.';\n    return 1 + dfs(r + 1, c) + dfs(r - 1, c) + dfs(r, c + 1) + dfs(r, c - 1);\n}\n\nint main() {\n    int rows = 0, cols = 0;\n    std::cin >> rows >> cols;\n    field.resize(rows);\n    for (auto& line : field) {\n        std::cin >> line;\n    }\n    int count = 0, biggest = 0;\n    for (int r = 0; r < rows; r++) {\n        for (int c = 0; c < cols; c++) {\n            int size = dfs(r, c);\n            if (size > 0) {\n                count++;\n                biggest = std::max(biggest, size);\n            }\n        }\n    }\n    std::cout << count << \" \" << biggest << \"\\n\";\n}",
    "method": "Каждый запуск из новой клетки земли находит целый остров. Вместо отдельного вектора отметок превращаем пройденную землю в воду, это делают до рекурсивных вызовов. Размер острова складывается из одной клетки и ответов четырёх соседей.",
    "tests": [
     {
      "input": "3 5\n##..#\n#...#\n..#..",
      "expected": "3 3"
     },
     {
      "input": "1 3\n...",
      "expected": "0 0"
     },
     {
      "input": "2 2\n#.\n.#",
      "expected": "2 1"
     }
    ]
   },
   {
    "q": "Робот стоит в лабиринте в левой верхней клетке и хочет попасть в правую нижнюю. За шаг он переходит в соседнюю по стороне свободную клетку. Найдите наименьшее число шагов.\n\n\nВходные данные:\nВ первой строке два целых числа: количество строк и столбцов (от 1 до 500). Дальше строки лабиринта: точка — свободно, # — стена. Обе нужные клетки свободны.\n\n\nВыходные данные:\nОдно число — количество шагов, или -1, если пройти нельзя.",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <array>\n#include <iostream>\n#include <queue>\n#include <string>\n#include <utility>\n#include <vector>\n\nint main() {\n    int rows = 0, cols = 0;\n    std::cin >> rows >> cols;\n    std::vector<std::string> field(rows);\n    for (auto& line : field) {\n        std::cin >> line;\n    }\n    std::vector<std::vector<int>> dist(rows, std::vector<int>(cols, -1));\n    const std::array<int, 4> dr = {1, -1, 0, 0}, dc = {0, 0, 1, -1};\n    std::queue<std::pair<int, int>> q;\n    dist[0][0] = 0;\n    q.push({0, 0});\n    while (!q.empty()) {\n        auto [r, c] = q.front();\n        q.pop();\n        for (int i = 0; i < 4; i++) {\n            int nr = r + dr[i], nc = c + dc[i];\n            if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) {\n                continue;\n            }\n            if (field[nr][nc] == '#' || dist[nr][nc] != -1) {\n                continue;\n            }\n            dist[nr][nc] = dist[r][c] + 1;\n            q.push({nr, nc});\n        }\n    }\n    std::cout << dist[rows - 1][cols - 1] << \"\\n\";\n}",
    "method": "Клетки — вершины графа, а соседей вычисляем по сдвигам. BFS проходит поле волнами, поэтому первое найденное расстояние наименьшее. Границы проверяем раньше, чем обращаемся к полю. Если до клетки не дошли, в ней остаётся -1, и это сразу ответ.",
    "tests": [
     {
      "input": "3 4\n..#.\n.#..\n....",
      "expected": "5"
     },
     {
      "input": "2 2\n.#\n#.",
      "expected": "-1"
     },
     {
      "input": "1 1\n.",
      "expected": "0"
     }
    ]
   },
   {
    "q": "Наберите сумму наименьшим количеством монет. Монет каждого достоинства сколько угодно. Брать каждый раз самую крупную нельзя: для монет 1, 3, 4 и суммы 6 это даст 4+1+1, а лучше 3+3.\n\n\nВходные данные:\nВ первой строке два целых числа: количество достоинств n (от 1 до 20) и сумма S (от 1 до 100000). Во второй n различных целых чисел через пробел — достоинства (от 1 до 100000).\n\n\nВыходные данные:\nНаименьшее количество монет или -1, если сумму набрать нельзя.",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <iostream>\n#include <vector>\n\nint main() {\n    int n = 0, sum = 0;\n    std::cin >> n >> sum;\n    std::vector<int> coins(n);\n    for (int& c : coins) {\n        std::cin >> c;\n    }\n    const int NONE = 1000000000; // набрать нельзя\n    std::vector<int> dp(sum + 1, NONE);\n    dp[0] = 0;\n    // dp[s] — наименьшее число монет для суммы s\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <vector>\n\nint main() {\n    int n = 0, sum = 0;\n    std::cin >> n >> sum;\n    std::vector<int> coins(n);\n    for (int& c : coins) {\n        std::cin >> c;\n    }\n    const int NONE = 1000000000;\n    std::vector<int> dp(sum + 1, NONE);\n    dp[0] = 0;\n    for (int s = 1; s <= sum; s++) {\n        for (int c : coins) {\n            if (c <= s && dp[s - c] != NONE) {\n                dp[s] = std::min(dp[s], dp[s - c] + 1);\n            }\n        }\n    }\n    std::cout << (dp[sum] == NONE ? -1 : dp[sum]) << \"\\n\";\n}",
    "method": "Последняя монета в наборе — одна из данных. Без неё остаётся меньшая сумма, ответ для которой уже готов. Пробуем каждую монету последней и берём лучший вариант. Сумма 0 набирается без монет, с неё всё начинается.",
    "tests": [
     {
      "input": "3 6\n1 3 4",
      "expected": "2"
     },
     {
      "input": "2 7\n4 6",
      "expected": "-1"
     },
     {
      "input": "4 99\n50 10 5 1",
      "expected": "10"
     }
    ]
   },
   {
    "q": "Верёвки разной длины нужно разрезать на одинаковые куски целой длины, чтобы кусков получилось не меньше k. Остатки выбрасывают. Найдите наибольшую возможную длину куска.\n\n\nВходные данные:\nВ первой строке два целых числа: количество верёвок n (от 1 до 10000) и k (от 1 до 1000000000). Во второй n целых чисел через пробел — длины в сантиметрах (от 1 до 1000000000).\n\n\nВыходные данные:\nОдно число — наибольшая длина куска в сантиметрах или 0, если даже куски по 1 см не дают k штук.",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <vector>\n\nlong long pieces(const std::vector<int>& ropes, long long length) {\n    long long count = 0;\n    for (int rope : ropes) {\n        count += rope / length;\n    }\n    return count;\n}\n\nint main() {\n    int n = 0, k = 0;\n    std::cin >> n >> k;\n    std::vector<int> ropes(n);\n    for (int& r : ropes) {\n        std::cin >> r;\n    }\n    long long good = 0;\n    long long bad = *std::max_element(ropes.begin(), ropes.end()) + 1LL;\n    while (bad - good > 1) {\n        long long middle = (good + bad) / 2;\n        if (pieces(ropes, middle) >= k) {\n            good = middle;\n        } else {\n            bad = middle;\n        }\n    }\n    std::cout << good << \"\\n\";\n}",
    "method": "Чем длиннее кусок, тем меньше кусков. Значит, ответы идут так: хватает, хватает, не хватает — и можно искать границу. Длина good всегда подходит, а bad никогда, при этом good начинается с нуля, и этот случай сразу даёт правильный ответ. Общее число кусков может быть большим, поэтому long long.",
    "tests": [
     {
      "input": "4 11\n802 743 457 539",
      "expected": "200"
     },
     {
      "input": "2 10\n3 4",
      "expected": "0"
     },
     {
      "input": "1 1\n1000000000",
      "expected": "1000000000"
     }
    ]
   },
   {
    "q": "Сколько отрезков подряд идущих чисел имеют сумму ровно K? Числа бывают отрицательными, поэтому скользящее окно не подойдёт. Храните, сколько раз уже встретилась каждая сумма от начала.\n\n\nВходные данные:\nВ первой строке два целых числа: n (от 1 до 100000) и K (от -1000000000 до 1000000000). Во второй n целых чисел через пробел (от -10000 до 10000).\n\n\nВыходные данные:\nОдно число — количество отрезков.",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <iostream>\n#include <unordered_map>\n\nint main() {\n    std::ios::sync_with_stdio(false);\n    std::cin.tie(nullptr);\n    int n = 0;\n    long long target = 0;\n    std::cin >> n >> target;\n    std::unordered_map<long long, int> seen;\n    seen[0] = 1;\n    long long sum = 0, count = 0;\n    for (int i = 0; i < n; i++) {\n        int x = 0;\n        std::cin >> x;\n        sum += x;\n        auto it = seen.find(sum - target);\n        if (it != seen.end()) {\n            count += it->second;\n        }\n        seen[sum]++;\n    }\n    std::cout << count << \"\\n\";\n}",
    "method": "Отрезок, который заканчивается здесь, имеет сумму K, если до его начала сумма была sum - K. Таких начал столько, сколько раз она встречалась. Ноль записываем заранее: он соответствует отрезкам с самого начала. Свою сумму добавляем после подсчёта, иначе при K = 0 сосчитается пустой отрезок. Отрезков бывает до пяти миллиардов.",
    "tests": [
     {
      "input": "5 3\n1 2 3 -3 3",
      "expected": "5"
     },
     {
      "input": "3 0\n0 0 0",
      "expected": "6"
     },
     {
      "input": "2 100\n1 2",
      "expected": "0"
     }
    ]
   },
   {
    "q": "На экране число a, нужно получить число b. Одним нажатием можно умножить число на 2 или вычесть 1. Число всегда должно оставаться от 1 до 20000. Найдите самую короткую последовательность чисел.\n\n\nВходные данные:\nДва целых числа a и b через пробел (от 1 до 10000).\n\n\nВыходные данные:\nВ первой строке наименьшее количество нажатий. Во второй все числа на экране от a до b через пробел. Если самых коротких путей несколько, на каждом шаге умножение пробуйте раньше вычитания и запоминайте первое число, из которого пришли.",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <queue>\n#include <vector>\n\nint main() {\n    const int LIMIT = 20000;\n    int a = 0, b = 0;\n    std::cin >> a >> b;\n    std::vector<int> from(LIMIT + 1, 0);\n    std::queue<int> q;\n    from[a] = a;\n    q.push(a);\n    while (from[b] == 0) {\n        int x = q.front();\n        q.pop();\n        for (int next : {x * 2, x - 1}) {\n            if (next >= 1 && next <= LIMIT && from[next] == 0) {\n                from[next] = x;\n                q.push(next);\n            }\n        }\n    }\n    std::vector<int> path = {b};\n    while (path.back() != a) {\n        path.push_back(from[path.back()]);\n    }\n    std::reverse(path.begin(), path.end());\n    std::cout << path.size() - 1 << \"\\n\";\n    for (std::size_t i = 0; i < path.size(); i++) {\n        std::cout << (i > 0 ? \" \" : \"\") << path[i];\n    }\n    std::cout << \"\\n\";\n}",
    "method": "Граф нигде не записан: вершины — числа, а рёбра — нажатия. BFS находит кратчайший путь. Чтобы показать его, для каждого числа запоминаем, откуда пришли, идём от b назад и переворачиваем. Число a указывает само на себя, на нём и останавливаемся.",
    "tests": [
     {
      "input": "3 10",
      "expected": "3\n3 6 5 10"
     },
     {
      "input": "7 7",
      "expected": "0\n7"
     },
     {
      "input": "5 3",
      "expected": "2\n5 4 3"
     }
    ]
   },
   {
    "q": "Турист собирает рюкзак. Каждую вещь можно взять не больше одного раза. Найдите наибольшую общую ценность при весе не больше W и номера взятых вещей.\n\n\nВходные данные:\nВ первой строке два целых числа: количество вещей n (от 1 до 100) и W (от 1 до 10000). Дальше n строк: вес и ценность вещи (целые от 1 до 10000).\n\n\nВыходные данные:\nВ первой строке наибольшая ценность. Во второй номера вещей (с 1) через пробел по возрастанию или слово «ничего». Тесты составлены так, что лучший набор единственный.",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <vector>\n\nint main() {\n    int n = 0, limit = 0;\n    std::cin >> n >> limit;\n    std::vector<int> weight(n + 1), price(n + 1);\n    std::vector<std::vector<int>> dp(n + 1, std::vector<int>(limit + 1, 0));\n    for (int i = 1; i <= n; i++) {\n        std::cin >> weight[i] >> price[i];\n        for (int w = 0; w <= limit; w++) {\n            dp[i][w] = dp[i - 1][w];\n            if (w >= weight[i]) {\n                dp[i][w] = std::max(dp[i][w], dp[i - 1][w - weight[i]] + price[i]);\n            }\n        }\n    }\n    std::cout << dp[n][limit] << \"\\n\";\n    std::vector<int> taken;\n    int w = limit;\n    for (int i = n; i >= 1; i--) {\n        if (dp[i][w] != dp[i - 1][w]) {\n            taken.push_back(i);\n            w -= weight[i];\n        }\n    }\n    if (taken.empty()) {\n        std::cout << \"ничего\\n\";\n        return 0;\n    }\n    std::reverse(taken.begin(), taken.end());\n    for (std::size_t i = 0; i < taken.size(); i++) {\n        std::cout << (i > 0 ? \" \" : \"\") << taken[i];\n    }\n    std::cout << \"\\n\";\n}",
    "method": "Чтобы восстановить набор, нужна вся таблица: dp[i][w] — лучшая ценность из первых i вещей при весе до w. Идём с конца: если без вещи i ответ другой, значит, её взяли, и доступный вес уменьшается. Одной строки таблицы хватило бы только для самой ценности.",
    "tests": [
     {
      "input": "3 8\n3 30\n4 50\n5 60",
      "expected": "90\n1 3"
     },
     {
      "input": "2 1\n5 10\n6 20",
      "expected": "0\nничего"
     },
     {
      "input": "4 10\n5 10\n4 40\n6 30\n3 50",
      "expected": "90\n2 4"
     }
    ]
   },
   {
    "q": "Альпинист идёт по карте высот из левой верхней клетки в правую нижнюю, переходя в соседние по стороне клетки. Ему важно, чтобы самая высокая клетка пути была как можно ниже. Найдите эту высоту. Подсказка: для заданной высоты легко проверить, есть ли путь.\n\n\nВходные данные:\nВ первой строке два целых числа: количество строк и столбцов (от 1 до 100). Дальше таблица высот: целые числа через пробел (от 0 до 1000000000).\n\n\nВыходные данные:\nОдно число — наименьшая возможная высота самой высокой клетки пути. Первая и последняя клетки тоже считаются.",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <algorithm>\n#include <array>\n#include <iostream>\n#include <queue>\n#include <utility>\n#include <vector>\n\nusing Grid = std::vector<std::vector<int>>;\n\nbool reachable(const Grid& h, int limit) {\n    int rows = h.size(), cols = h[0].size();\n    if (h[0][0] > limit) {\n        return false;\n    }\n    std::vector<std::vector<bool>> seen(rows, std::vector<bool>(cols, false));\n    const std::array<int, 4> dr = {1, -1, 0, 0}, dc = {0, 0, 1, -1};\n    std::queue<std::pair<int, int>> q;\n    seen[0][0] = true;\n    q.push({0, 0});\n    while (!q.empty()) {\n        auto [r, c] = q.front();\n        q.pop();\n        for (int i = 0; i < 4; i++) {\n            int nr = r + dr[i], nc = c + dc[i];\n            if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) {\n                continue;\n            }\n            if (!seen[nr][nc] && h[nr][nc] <= limit) {\n                seen[nr][nc] = true;\n                q.push({nr, nc});\n            }\n        }\n    }\n    return seen[rows - 1][cols - 1];\n}\n\nint main() {\n    int rows = 0, cols = 0;\n    std::cin >> rows >> cols;\n    Grid h(rows, std::vector<int>(cols));\n    for (auto& row : h) {\n        for (int& x : row) {\n            std::cin >> x;\n        }\n    }\n    int low = 0, high = 1000000000;\n    while (low < high) {\n        int middle = low + (high - low) / 2;\n        if (reachable(h, middle)) {\n            high = middle;\n        } else {\n            low = middle + 1;\n        }\n    }\n    std::cout << low << \"\\n\";\n}",
    "method": "Соединяем два приёма. Чем выше разрешено подниматься, тем легче пройти, поэтому ответ ищем двоичным поиском. Для каждой высоты BFS проверяет, есть ли путь по клеткам не выше неё. Проверок около 30, и каждая проходит поле один раз. Верхняя граница всегда подходит, поэтому поиск закончится правильным числом.",
    "tests": [
     {
      "input": "3 3\n1 9 1\n2 8 1\n3 4 2",
      "expected": "4"
     },
     {
      "input": "1 1\n7",
      "expected": "7"
     },
     {
      "input": "2 3\n0 5 0\n6 6 0",
      "expected": "5"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "На что указывает ограничение n до 1000000?",
    "o": [
     "Можно перебрать все пары",
     "Нужно решение за O(n) или O(n log n)",
     "Можно перебрать все наборы",
     "Сложность не важна"
    ],
    "a": 1,
    "e": "Для миллиона элементов n² — это триллион шагов, слишком долго."
   },
   {
    "q": "Почему скользящее окно работает за O(n), хотя внутри есть while?",
    "o": [
     "Компилятор убирает вложенный цикл",
     "Левая граница за всё время сдвинется не больше n раз",
     "while выполняется ровно один раз",
     "Окно всегда имеет одинаковый размер"
    ],
    "a": 1,
    "e": "Оба индекса идут только вперёд, всего около 2n шагов."
   },
   {
    "q": "p[i] — сумма первых i чисел. Чему равна сумма чисел с индексами от 2 до 5 включительно?",
    "o": [
     "p[5] - p[2]",
     "p[6] - p[2]",
     "p[5] - p[1]",
     "p[6] - p[1]"
    ],
    "a": 1,
    "e": "p[6] содержит индексы от 0 до 5, а p[2] — индексы 0 и 1."
   },
   {
    "q": "Когда применяют бинарный поиск по ответу?",
    "o": [
     "Когда после какого-то значения ответ «нет» навсегда меняется на «да»",
     "Когда массив не отсортирован",
     "Когда нужно найти все решения",
     "Когда данных очень мало"
    ],
    "a": 0,
    "e": "Тогда границу между «нет» и «да» находят делением пополам."
   },
   {
    "q": "Какой обход находит кратчайший путь по числу рёбер?",
    "o": [
     "DFS с рекурсией",
     "Любой из них",
     "Никакой, нужна сортировка",
     "BFS с очередью"
    ],
    "a": 3,
    "e": "BFS идёт волнами: сначала все вершины на расстоянии 1, затем 2 и так далее."
   },
   {
    "q": "Когда в BFS отмечают вершину как посещённую?",
    "o": [
     "Когда её добавляют в очередь",
     "После окончания обхода",
     "Когда её берут из очереди",
     "Когда у неё закончились соседи"
    ],
    "a": 0,
    "e": "Иначе одна вершина попадёт в очередь много раз."
   },
   {
    "q": "В чём суть динамического программирования?",
    "o": [
     "Программа меняет свой код",
     "Память выделяют через new",
     "Ответы на меньшие задачи сохраняют и используют",
     "Задачу решают случайным перебором"
    ],
    "a": 2,
    "e": "Каждая маленькая задача решается один раз."
   },
   {
    "q": "Почему в рюкзаке с одной строкой таблицы вес перебирают сверху вниз?",
    "o": [
     "Так быстрее работает кэш",
     "Чтобы не взять одну вещь несколько раз",
     "Чтобы не выйти за границу вектора",
     "Чтобы сначала взять тяжёлые вещи"
    ],
    "a": 1,
    "e": "При движении снизу вверх dp[w - вес] уже мог включать эту же вещь."
   },
   {
    "q": "Что делает std::ios::sync_with_stdio(false)?",
    "o": [
     "Включает многопоточность",
     "Отключает вывод на экран",
     "Отключает согласование с вводом-выводом языка C и ускоряет потоки",
     "Читает весь ввод заранее"
    ],
    "a": 2,
    "e": "После этого не смешивайте cout и printf."
   },
   {
    "q": "Почему для больших объёмов вывода берут \"\\n\" вместо std::endl?",
    "o": [
     "endl каждый раз сбрасывает накопленный вывод",
     "endl печатает две пустые строки",
     "endl не работает в цикле",
     "\"\\n\" занимает меньше места в файле"
    ],
    "a": 0,
    "e": "Частые сбросы заметно замедляют программу."
   }
  ]
 },
 {
  "id": "cpp-7-2",
  "body": "## Постановка задачи\nВ этом уроке вы соберёте целую программу — мини-банк, которым управляют командами. В ней встретится почти весь курс: классы, контейнеры, исключения, лямбды и тесты. Проект растёт по шагам, и каждая задача добавляет к нему новую часть.\n\nСначала договоримся, что программа умеет. Пользователь пишет по одной команде в строке:\n```text\nopen Анна\ndeposit Анна 100.50\nopen Борис\ntransfer Анна Борис 40\nbalance Анна\n```\nТребования записывают до кода:\n- у каждого счёта есть имя и остаток, имена не повторяются;\n- остаток не может стать меньше нуля;\n- деньги хранятся **точно**, до копейки;\n- ошибочная команда ничего не меняет, печатает понятное сообщение, и работа продолжается;\n- операции можно посмотреть и отменить.\n\nПоследние два пункта сильно влияют на устройство программы. Хорошо узнать о них до начала работы, а не после.\n\n## Разбиение на классы\nЕсли сложить всё в `main`, через сто строк в нём никто не разберётся. Разделим программу по **обязанностям**:\n- `Money` — число копеек, его чтение и печать;\n- `Account` — один счёт, который следит за своим остатком;\n- `Bank` — все счета и переводы между ними;\n- `split` — режет строку команды на слова;\n- `Interpreter` — понимает команды и вызывает банк.\n\nЗависимости идут в одну сторону: интерпретатор знает о банке, банк о счетах. Класс `Bank` ничего не печатает и не читает. Поэтому его можно проверить тестом, а команды заменить окном с кнопками, не трогая банк.\n\nВ настоящем проекте каждая часть лежит в своей паре файлов: `bank.h` и `bank.cpp`. Здесь всё будет в одном файле, но в том же порядке.\n\n### Шаг 1. Деньги\nТип `double` для денег не годится: 0.1 в двоичном виде хранится неточно, и копейки теряются. Храним целое число копеек:\n```cpp\n#include <format>\n#include <iostream>\n#include <string>\n\nusing Money = long long; // сумма в копейках\n\nstd::string formatMoney(Money m) {\n    return std::format(\"{}.{:02}\", m / 100, m % 100);\n}\n\nint main() {\n    std::cout << formatMoney(10050) << \"\\n\"; // 100.50\n    std::cout << formatMoney(7) << \"\\n\";     // 0.07\n    std::cout << (0.1 + 0.2 == 0.3) << \"\\n\"; // 0\n}\n```\nЗапись `{:02}` дополняет число нулём до двух цифр. Без неё 7 копеек стали бы «0.7».\n\n## Разбор команд\nРазбор удобно делать в два этапа. Сначала строка превращается в список слов:\n```cpp\n#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n\nstd::vector<std::string> split(const std::string& line) {\n    std::istringstream in(line);\n    std::vector<std::string> words;\n    std::string word;\n    while (in >> word) {\n        words.push_back(word);\n    }\n    return words;\n}\n\nint main() {\n    auto words = split(\"  deposit   Анна 100.50 \");\n    std::cout << words.size() << \" \" << words[0] << \" \" << words[2] << \"\\n\"; // 3 deposit 100.50\n}\n```\nЛишние пробелы исчезают сами. Затем первое слово ищем среди известных команд и проверяем число аргументов. Только после этого можно обращаться к `words[1]` и `words[2]`: иначе короткая команда приведёт к выходу за границы.\n\nСумму тоже проверяем целиком. `std::stoi(\"12abc\")` спокойно вернёт 12, а нам нужна ошибка.\n\n## Обработка ошибок\nОшибка возникает глубоко, в `Account`, а сообщение печатает интерпретатор. Между ними несколько вызовов. Для этого и нужны **исключения**. Заведём свой тип, чтобы отличать ошибки пользователя от поломок программы:\n```cpp\n#include <iostream>\n#include <stdexcept>\n#include <string>\n\nclass BankError : public std::runtime_error {\npublic:\n    using std::runtime_error::runtime_error; // берём готовые конструкторы\n};\n\nclass Account {\npublic:\n    void deposit(long long amount) { balance_ += amount; }\n    void withdraw(long long amount) {\n        if (amount > balance_) {\n            throw BankError(\"недостаточно средств\");\n        }\n        balance_ -= amount;\n    }\n    long long balance() const { return balance_; }\nprivate:\n    long long balance_ = 0;\n};\n\nint main() {\n    Account a;\n    a.deposit(500);\n    try {\n        a.withdraw(700);\n    } catch (const BankError& e) {\n        std::cout << \"Ошибка: \" << e.what() << \"\\n\"; // Ошибка: недостаточно средств\n    }\n    std::cout << a.balance() << \"\\n\"; // 500\n}\n```\nПравило: **сначала все проверки, потом изменения**. Тогда ошибка не оставит данные наполовину изменёнными. Особенно это важно в переводе. Посмотрите на опасный порядок:\n```text\nfind(from).withdraw(amount);   // деньги уже сняли\nfind(to).deposit(amount);      // а счёта нет — исключение, деньги пропали\n```\nПравильно сначала найти **оба** счёта, затем снять и только потом зачислить. Это сильная гарантия: либо всё получилось, либо ничего не изменилось.\n\n## Хранение истории\nКаждую удачную операцию записываем в `std::vector`. Запись — маленькая структура: что сделали, с каким счётом, на сколько. Записывать нужно **после** успеха, иначе в историю попадут неудачи.\n\nИз истории легко сделать отмену. Операция хранит изменения остатков, а отмена применяет их с обратным знаком. Отменённое складываем во второй стек, чтобы можно было повторить:\n```cpp\n#include <iostream>\n#include <vector>\n\nint main() {\n    long long balance = 0;\n    std::vector<long long> done, undone;\n    for (long long change : {100, 50, -30}) {\n        balance += change;\n        done.push_back(change);\n    }\n    std::cout << balance << \"\\n\"; // 120\n    balance -= done.back();       // отмена последней\n    undone.push_back(done.back());\n    done.pop_back();\n    std::cout << balance << \"\\n\"; // 150\n    balance += undone.back();     // повтор\n    done.push_back(undone.back());\n    undone.pop_back();\n    std::cout << balance << \" \" << done.size() << \"\\n\"; // 120 3\n}\n```\nПосле новой операции список отменённых очищают: повторять их поверх других данных уже нельзя.\n\nЕсть и второй способ — **снимок**. Банк — обычное значение, и его можно скопировать: `Bank saved = bank;`. Чтобы вернуться, достаточно написать `bank = saved;`. Это просто, но для миллиона счетов дорого.\n\n## Интерпретатор команд\nДлинная цепочка `if (name == \"open\") … else if …` быстро становится неудобной. Лучше хранить словарь: имя команды, число аргументов и функция. Новая команда — одна новая строка:\n```cpp\n#include <functional>\n#include <iostream>\n#include <map>\n#include <string>\n#include <vector>\n\nusing Args = std::vector<std::string>;\n\nstruct Handler {\n    std::size_t count = 0;                  // сколько аргументов нужно\n    std::function<void(const Args&)> action;\n};\n\nint main() {\n    int total = 0;\n    std::map<std::string, Handler> handlers;\n    handlers[\"add\"] = {1, [&total](const Args& a) { total += std::stoi(a[0]); }};\n    handlers[\"show\"] = {0, [&total](const Args&) { std::cout << total << \"\\n\"; }};\n\n    handlers.at(\"add\").action({\"5\"});\n    handlers.at(\"add\").action({\"7\"});\n    handlers.at(\"show\").action({});   // 12\n}\n```\nПроверка количества и обработка ошибок пишутся один раз для всех команд. Сам цикл короткий: прочитать строку, разрезать, найти в словаре, выполнить внутри `try`.\n\nПотоки передавайте параметрами: `run(std::istream& in, std::ostream& out)`. Тогда в программе туда попадут `std::cin` и `std::cout`, а в тесте — `std::istringstream` и `std::ostringstream`.\n\n## Тесты и расширение\nЧто проверить в первую очередь:\n- обычный путь: открыть, положить, перевести;\n- границы: снять ровно весь остаток, сумма 0.01;\n- ошибки: нет счёта, мало денег, сумма «-5», лишний аргумент;\n- **неизменность**: после неудачной команды всё осталось как было;\n- **инвариант**: перевод не меняет общую сумму денег в банке.\n\nУдобно писать тесты теми же командами: сценарий и ожидаемый результат. Такой тест поймёт даже человек без знания C++.\n\nКогда основа готова, программу расширяют: сохранение в файл, проценты, пароли, несколько валют. Хорошее устройство видно именно тут. Если для новой команды нужно поправить одно место, классы разделены удачно.\n\nПростой формат сохранения — те же команды. Программа пишет в файл строки `open` и `deposit`, а при запуске выполняет их своим же интерпретатором. Отдельный код для чтения не нужен.\n\n> Двигайтесь маленькими шагами: добавили команду, проверили, сохранили в git. Ошибка тогда всегда в последних двадцати строках.\n\n## Типичные ошибки\n- Деньги в `double`.\n- Печать внутри `Bank`: такой класс трудно проверить и использовать снова.\n- Изменение данных до проверок.\n- `catch (...)` без сообщения: ошибка исчезает, и найти её нельзя.\n- Написать всё сразу и запустить в первый раз через три дня.\n\n## Итоги\n- Сначала требования, потом классы, потом код.\n- Каждый класс отвечает за одно дело, ввод и вывод отделены от логики.\n- Проверки — до изменений, ошибки — через свой тип исключения.\n- История хранит изменения и даёт отмену.\n- Словарь обработчиков делает новые команды дешёвыми.\n- Тесты проверяют и успех, и неудачу.",
  "tasks": [
   {
    "q": "Шаг 1. Деньги. Напишите parseMoney: она превращает текст в целое число копеек. Верная сумма — от 1 до 9 цифр, затем может идти точка и одна или две цифры. Всё остальное — ошибка.\n\n\nВходные данные:\nОт 1 до 100 строк до конца ввода, в каждой одно слово.\n\n\nВыходные данные:\nДля каждой строки «копейки сумма», например «1250 12.50», или «Ошибка: неверная сумма X», где X — исходный текст.",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <format>\n#include <iostream>\n#include <stdexcept>\n#include <string>\n\nclass BankError : public std::runtime_error {\npublic:\n    using std::runtime_error::runtime_error;\n};\n\nusing Money = long long; // сумма в копейках\n\nMoney parseMoney(const std::string& text) {\n    // проверьте текст и верните копейки или бросьте BankError\n    return 0;\n}\n\nstd::string formatMoney(Money m) {\n    return std::format(\"{}.{:02}\", m / 100, m % 100);\n}\n\nint main() {\n    std::string text;\n    while (std::cin >> text) {\n        try {\n            Money m = parseMoney(text);\n            std::cout << m << \" \" << formatMoney(m) << \"\\n\";\n        } catch (const BankError& e) {\n            std::cout << \"Ошибка: \" << e.what() << \"\\n\";\n        }\n    }\n}",
    "solution": "#include <algorithm>\n#include <format>\n#include <iostream>\n#include <stdexcept>\n#include <string>\n\nclass BankError : public std::runtime_error {\npublic:\n    using std::runtime_error::runtime_error;\n};\n\nusing Money = long long; // сумма в копейках\n\nMoney parseMoney(const std::string& text) {\n    auto isNumber = [](const std::string& s) {\n        return !s.empty() && std::all_of(s.begin(), s.end(),\n                                         [](char c) { return c >= '0' && c <= '9'; });\n    };\n    std::size_t dot = text.find('.');\n    std::string whole = text.substr(0, dot);\n    std::string cents = dot == std::string::npos ? \"00\" : text.substr(dot + 1);\n    if (!isNumber(whole) || !isNumber(cents) || whole.size() > 9 || cents.size() > 2) {\n        throw BankError(\"неверная сумма \" + text);\n    }\n    if (cents.size() == 1) {\n        cents += \"0\";\n    }\n    return std::stoll(whole) * 100 + std::stoll(cents);\n}\n\nstd::string formatMoney(Money m) {\n    return std::format(\"{}.{:02}\", m / 100, m % 100);\n}\n\nint main() {\n    std::string text;\n    while (std::cin >> text) {\n        try {\n            Money m = parseMoney(text);\n            std::cout << m << \" \" << formatMoney(m) << \"\\n\";\n        } catch (const BankError& e) {\n            std::cout << \"Ошибка: \" << e.what() << \"\\n\";\n        }\n    }\n}",
    "method": "Делим текст точкой на две части и проверяем, что в каждой только цифры. Одну цифру после точки дополняем нулём: 12.5 — это 50 копеек, а не 5. Если точки нет, find возвращает npos, и substr(0, npos) берёт весь текст. Дробные типы не используем нигде.",
    "tests": [
     {
      "input": "12.5\n7\n0.05",
      "expected": "1250 12.50\n700 7.00\n5 0.05"
     },
     {
      "input": "1.234\n-5\n5.\n12abc",
      "expected": "Ошибка: неверная сумма 1.234\nОшибка: неверная сумма -5\nОшибка: неверная сумма 5.\nОшибка: неверная сумма 12abc"
     },
     {
      "input": "999999999.99\n.5",
      "expected": "99999999999 999999999.99\nОшибка: неверная сумма .5"
     }
    ]
   },
   {
    "q": "Шаг 2. Счёт. Напишите класс Account. Он сам следит, чтобы остаток не стал отрицательным, а неверная операция ничего не меняла.\n\n\nВходные данные:\nОт 1 до 100 строк до конца ввода: «deposit сумма» или «withdraw сумма». Сумма записана верно, но может быть равна нулю. Сначала на счёте 0.\n\n\nВыходные данные:\nПосле каждой операции «Остаток: X» или «Ошибка: сумма должна быть больше нуля», или «Ошибка: недостаточно средств».",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <format>\n#include <iostream>\n#include <stdexcept>\n#include <string>\n\nclass BankError : public std::runtime_error {\npublic:\n    using std::runtime_error::runtime_error;\n};\n\nusing Money = long long; // сумма в копейках\n\nMoney parseMoney(const std::string& text) {\n    auto isNumber = [](const std::string& s) {\n        return !s.empty() && std::all_of(s.begin(), s.end(),\n                                         [](char c) { return c >= '0' && c <= '9'; });\n    };\n    std::size_t dot = text.find('.');\n    std::string whole = text.substr(0, dot);\n    std::string cents = dot == std::string::npos ? \"00\" : text.substr(dot + 1);\n    if (!isNumber(whole) || !isNumber(cents) || whole.size() > 9 || cents.size() > 2) {\n        throw BankError(\"неверная сумма \" + text);\n    }\n    if (cents.size() == 1) {\n        cents += \"0\";\n    }\n    return std::stoll(whole) * 100 + std::stoll(cents);\n}\n\nstd::string formatMoney(Money m) {\n    return std::format(\"{}.{:02}\", m / 100, m % 100);\n}\n\nclass Account {\n    // остаток, deposit и withdraw с проверками\n};\n\nint main() {\n    // читайте команды и ловите BankError\n}",
    "solution": "#include <algorithm>\n#include <format>\n#include <iostream>\n#include <stdexcept>\n#include <string>\n\nclass BankError : public std::runtime_error {\npublic:\n    using std::runtime_error::runtime_error;\n};\n\nusing Money = long long; // сумма в копейках\n\nMoney parseMoney(const std::string& text) {\n    auto isNumber = [](const std::string& s) {\n        return !s.empty() && std::all_of(s.begin(), s.end(),\n                                         [](char c) { return c >= '0' && c <= '9'; });\n    };\n    std::size_t dot = text.find('.');\n    std::string whole = text.substr(0, dot);\n    std::string cents = dot == std::string::npos ? \"00\" : text.substr(dot + 1);\n    if (!isNumber(whole) || !isNumber(cents) || whole.size() > 9 || cents.size() > 2) {\n        throw BankError(\"неверная сумма \" + text);\n    }\n    if (cents.size() == 1) {\n        cents += \"0\";\n    }\n    return std::stoll(whole) * 100 + std::stoll(cents);\n}\n\nstd::string formatMoney(Money m) {\n    return std::format(\"{}.{:02}\", m / 100, m % 100);\n}\n\nclass Account {\npublic:\n    Money balance() const { return balance_; }\n    void deposit(Money amount) {\n        checkPositive(amount);\n        balance_ += amount;\n    }\n    void withdraw(Money amount) {\n        checkPositive(amount);\n        if (amount > balance_) {\n            throw BankError(\"недостаточно средств\");\n        }\n        balance_ -= amount;\n    }\nprivate:\n    static void checkPositive(Money amount) {\n        if (amount <= 0) {\n            throw BankError(\"сумма должна быть больше нуля\");\n        }\n    }\n    Money balance_ = 0;\n};\n\nint main() {\n    Account account;\n    std::string command, text;\n    while (std::cin >> command >> text) {\n        try {\n            Money amount = parseMoney(text);\n            if (command == \"deposit\") {\n                account.deposit(amount);\n            } else {\n                account.withdraw(amount);\n            }\n            std::cout << \"Остаток: \" << formatMoney(account.balance()) << \"\\n\";\n        } catch (const BankError& e) {\n            std::cout << \"Ошибка: \" << e.what() << \"\\n\";\n        }\n    }\n}",
    "method": "Проверки стоят до изменения остатка, поэтому исключение не портит данные. Общую проверку суммы выносим в отдельный метод. Счёт ничего не печатает: он сообщает об ошибке, а решает, что с ней делать, main.",
    "tests": [
     {
      "input": "deposit 100.50\nwithdraw 200\nwithdraw 100.50",
      "expected": "Остаток: 100.50\nОшибка: недостаточно средств\nОстаток: 0.00"
     },
     {
      "input": "withdraw 0\ndeposit 0.01",
      "expected": "Ошибка: сумма должна быть больше нуля\nОстаток: 0.01"
     },
     {
      "input": "deposit 5\ndeposit 0\nwithdraw 2.5",
      "expected": "Остаток: 5.00\nОшибка: сумма должна быть больше нуля\nОстаток: 2.50"
     }
    ]
   },
   {
    "q": "Шаг 3. Разбор строки. Научите split понимать кавычки: текст в двойных кавычках — одно слово, даже если внутри пробелы. Кавычка открывается только в начале слова, а после закрывающей всегда идёт пробел или конец строки.\n\n\nВходные данные:\nОт 1 до 100 строк до конца ввода, в каждой есть хотя бы одно слово.\n\n\nВыходные данные:\nДля каждой строки её слова в квадратных скобках через пробел или «Ошибка: не закрыта кавычка».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <sstream>\n#include <stdexcept>\n#include <string>\n#include <vector>\n\nstd::vector<std::string> split(const std::string& line) {\n    std::vector<std::string> words;\n    // пройдите по символам; помните, открыта ли кавычка\n    return words;\n}",
    "solution": "#include <iostream>\n#include <stdexcept>\n#include <string>\n#include <vector>\n\nstd::vector<std::string> split(const std::string& line) {\n    std::vector<std::string> words;\n    std::size_t i = 0;\n    while (i < line.size()) {\n        if (line[i] == ' ') {\n            i++;\n            continue;\n        }\n        bool quoted = line[i] == '\"';\n        if (quoted) {\n            i++;\n        }\n        std::size_t end = line.find(quoted ? '\"' : ' ', i);\n        if (end == std::string::npos) {\n            if (quoted) {\n                throw std::runtime_error(\"не закрыта кавычка\");\n            }\n            end = line.size();\n        }\n        words.push_back(line.substr(i, end - i));\n        i = end + 1;\n    }\n    return words;\n}\n\nint main() {\n    std::string line;\n    while (std::getline(std::cin, line)) {\n        try {\n            bool first = true;\n            for (const auto& word : split(line)) {\n                std::cout << (first ? \"\" : \" \") << \"[\" << word << \"]\";\n                first = false;\n            }\n            std::cout << \"\\n\";\n        } catch (const std::runtime_error& e) {\n            std::cout << \"Ошибка: \" << e.what() << \"\\n\";\n        }\n    }\n}",
    "method": "Конец слова — либо следующая кавычка, либо пробел, и его находит find. Если пробела нет, слово тянется до конца строки, а если нет кавычки — это ошибка. Пустые кавычки дают пустое слово: команда должна его увидеть, а не потерять.",
    "tests": [
     {
      "input": "open \"Анна Ли\"\ndeposit   \"Анна Ли\"  100",
      "expected": "[open] [Анна Ли]\n[deposit] [Анна Ли] [100]"
     },
     {
      "input": "open \"Анна\nbalance Али",
      "expected": "Ошибка: не закрыта кавычка\n[balance] [Али]"
     },
     {
      "input": "open \"\"",
      "expected": "[open] []"
     }
    ]
   },
   {
    "q": "Шаг 4. Проверка команд. Прежде чем выполнять команду, нужно убедиться, что она известна и аргументов столько, сколько надо: open — 1, deposit — 2, withdraw — 2, transfer — 3, balance — 1. Пустые строки и строки, где первое слово начинается с #, пропускайте.\n\n\nВходные данные:\nОт 1 до 100 строк до конца ввода. Слова разделены пробелами, кавычек нет.\n\n\nВыходные данные:\nДля каждой непропущенной строки «Строка N: верно», «Строка N: неизвестная команда X» или «Строка N: X ждёт A, получено B», где X — команда, A и B — количество аргументов. N — номер строки с 1, пропущенные строки тоже считаются.",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <iostream>\n#include <map>\n#include <sstream>\n#include <string>\n#include <vector>\n\nstd::vector<std::string> split(const std::string& line) {\n    std::istringstream in(line);\n    std::vector<std::string> words;\n    std::string word;\n    while (in >> word) {\n        words.push_back(word);\n    }\n    return words;\n}\n\nint main() {\n    const std::map<std::string, std::size_t> commands = {\n        {\"open\", 1}, {\"deposit\", 2}, {\"withdraw\", 2}, {\"transfer\", 3}, {\"balance\", 1}};\n    std::string line;\n    int number = 0;\n    while (std::getline(std::cin, line)) {\n        number++;\n        auto words = split(line);\n        if (words.empty() || words[0][0] == '#') {\n            continue;\n        }\n        std::cout << \"Строка \" << number << \": \";\n        auto it = commands.find(words[0]);\n        if (it == commands.end()) {\n            std::cout << \"неизвестная команда \" << words[0] << \"\\n\";\n        } else if (words.size() - 1 != it->second) {\n            std::cout << words[0] << \" ждёт \" << it->second\n                      << \", получено \" << words.size() - 1 << \"\\n\";\n        } else {\n            std::cout << \"верно\\n\";\n        }\n    }\n}",
    "method": "Число аргументов хранится в словаре, и проверка одна для всех команд. Номер увеличиваем до continue, иначе пропущенные строки не посчитаются. Проверка empty стоит первой: у пустого списка нельзя брать words[0].",
    "tests": [
     {
      "input": "open Анна\ndeposit Анна\n\npay Анна 5",
      "expected": "Строка 1: верно\nСтрока 2: deposit ждёт 2, получено 1\nСтрока 4: неизвестная команда pay"
     },
     {
      "input": "# настройка\ntransfer Анна Борис 10\nbalance",
      "expected": "Строка 2: верно\nСтрока 3: balance ждёт 1, получено 0"
     },
     {
      "input": "open a b c",
      "expected": "Строка 1: open ждёт 1, получено 3"
     }
    ]
   },
   {
    "q": "Шаг 5. Банк. Напишите класс Bank, который хранит много счетов. Метод find возвращает ссылку на счёт или бросает исключение.\n\n\nВходные данные:\nОт 1 до 1000 строк до конца ввода: «open имя», «deposit имя сумма», «withdraw имя сумма», «balance имя». Имя — одно слово, команды и суммы записаны верно.\n\n\nВыходные данные:\nДля open — «Счёт имя открыт», для остальных — «имя: остаток». Ошибки: «Ошибка: счёт X уже есть», «Ошибка: нет счёта X» и ошибки счёта из шага 2.",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <format>\n#include <iostream>\n#include <map>\n#include <stdexcept>\n#include <string>\n\nclass BankError : public std::runtime_error {\npublic:\n    using std::runtime_error::runtime_error;\n};\n\nusing Money = long long; // сумма в копейках\n\nMoney parseMoney(const std::string& text) {\n    auto isNumber = [](const std::string& s) {\n        return !s.empty() && std::all_of(s.begin(), s.end(),\n                                         [](char c) { return c >= '0' && c <= '9'; });\n    };\n    std::size_t dot = text.find('.');\n    std::string whole = text.substr(0, dot);\n    std::string cents = dot == std::string::npos ? \"00\" : text.substr(dot + 1);\n    if (!isNumber(whole) || !isNumber(cents) || whole.size() > 9 || cents.size() > 2) {\n        throw BankError(\"неверная сумма \" + text);\n    }\n    if (cents.size() == 1) {\n        cents += \"0\";\n    }\n    return std::stoll(whole) * 100 + std::stoll(cents);\n}\n\nstd::string formatMoney(Money m) {\n    return std::format(\"{}.{:02}\", m / 100, m % 100);\n}\n\nclass Account {\npublic:\n    Money balance() const { return balance_; }\n    void deposit(Money amount) {\n        checkPositive(amount);\n        balance_ += amount;\n    }\n    void withdraw(Money amount) {\n        checkPositive(amount);\n        if (amount > balance_) {\n            throw BankError(\"недостаточно средств\");\n        }\n        balance_ -= amount;\n    }\nprivate:\n    static void checkPositive(Money amount) {\n        if (amount <= 0) {\n            throw BankError(\"сумма должна быть больше нуля\");\n        }\n    }\n    Money balance_ = 0;\n};\n\nclass Bank {\npublic:\n    void open(const std::string& name) {\n        // новый счёт или исключение\n    }\n    Account& find(const std::string& name) {\n        // ссылка на счёт или исключение\n    }\nprivate:\n    std::map<std::string, Account> accounts_;\n};",
    "solution": "#include <algorithm>\n#include <format>\n#include <iostream>\n#include <map>\n#include <stdexcept>\n#include <string>\n\nclass BankError : public std::runtime_error {\npublic:\n    using std::runtime_error::runtime_error;\n};\n\nusing Money = long long; // сумма в копейках\n\nMoney parseMoney(const std::string& text) {\n    auto isNumber = [](const std::string& s) {\n        return !s.empty() && std::all_of(s.begin(), s.end(),\n                                         [](char c) { return c >= '0' && c <= '9'; });\n    };\n    std::size_t dot = text.find('.');\n    std::string whole = text.substr(0, dot);\n    std::string cents = dot == std::string::npos ? \"00\" : text.substr(dot + 1);\n    if (!isNumber(whole) || !isNumber(cents) || whole.size() > 9 || cents.size() > 2) {\n        throw BankError(\"неверная сумма \" + text);\n    }\n    if (cents.size() == 1) {\n        cents += \"0\";\n    }\n    return std::stoll(whole) * 100 + std::stoll(cents);\n}\n\nstd::string formatMoney(Money m) {\n    return std::format(\"{}.{:02}\", m / 100, m % 100);\n}\n\nclass Account {\npublic:\n    Money balance() const { return balance_; }\n    void deposit(Money amount) {\n        checkPositive(amount);\n        balance_ += amount;\n    }\n    void withdraw(Money amount) {\n        checkPositive(amount);\n        if (amount > balance_) {\n            throw BankError(\"недостаточно средств\");\n        }\n        balance_ -= amount;\n    }\nprivate:\n    static void checkPositive(Money amount) {\n        if (amount <= 0) {\n            throw BankError(\"сумма должна быть больше нуля\");\n        }\n    }\n    Money balance_ = 0;\n};\n\nclass Bank {\npublic:\n    void open(const std::string& name) {\n        if (!accounts_.try_emplace(name).second) {\n            throw BankError(\"счёт \" + name + \" уже есть\");\n        }\n    }\n    Account& find(const std::string& name) {\n        auto it = accounts_.find(name);\n        if (it == accounts_.end()) {\n            throw BankError(\"нет счёта \" + name);\n        }\n        return it->second;\n    }\nprivate:\n    std::map<std::string, Account> accounts_;\n};\n\nint main() {\n    Bank bank;\n    std::string command, name, text;\n    while (std::cin >> command >> name) {\n        if (command == \"deposit\" || command == \"withdraw\") {\n            std::cin >> text;\n        }\n        try {\n            if (command == \"open\") {\n                bank.open(name);\n                std::cout << \"Счёт \" << name << \" открыт\\n\";\n                continue;\n            }\n            Account& account = bank.find(name);\n            if (command == \"deposit\") {\n                account.deposit(parseMoney(text));\n            } else if (command == \"withdraw\") {\n                account.withdraw(parseMoney(text));\n            }\n            std::cout << name << \": \" << formatMoney(account.balance()) << \"\\n\";\n        } catch (const BankError& e) {\n            std::cout << \"Ошибка: \" << e.what() << \"\\n\";\n        }\n    }\n}",
    "method": "Квадратные скобки словаря здесь опасны: accounts_[name] молча создал бы счёт с опечаткой в имени. Метод try_emplace возвращает пару, и second говорит, появился ли новый элемент. Вся строка читается до try, чтобы ошибка не сбила чтение следующей команды.",
    "tests": [
     {
      "input": "open Анна\ndeposit Анна 100\nwithdraw Анна 30.5\nbalance Анна",
      "expected": "Счёт Анна открыт\nАнна: 100.00\nАнна: 69.50\nАнна: 69.50"
     },
     {
      "input": "deposit Али 5\nopen Али\nopen Али",
      "expected": "Ошибка: нет счёта Али\nСчёт Али открыт\nОшибка: счёт Али уже есть"
     },
     {
      "input": "open a\nwithdraw a 1\ndeposit a 0\nbalance a",
      "expected": "Счёт a открыт\nОшибка: недостаточно средств\nОшибка: сумма должна быть больше нуля\na: 0.00"
     }
    ]
   },
   {
    "q": "Шаг 6. Перевод. Метод transfer из заготовки при ошибке теряет деньги. Исправьте его: неудачный перевод не должен ничего менять. Перевод на тот же счёт — ошибка «нужны разные счета», её проверяют после поиска счетов.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк «имя остаток», остатки больше нуля, имена разные. Затем до конца ввода строки «откуда куда сумма». Суммы записаны верно.\n\n\nВыходные данные:\nДля каждого перевода «Переведено X» или «Ошибка: …». Затем все счета по алфавиту: «имя: остаток». В последней строке «Всего: S».",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <format>\n#include <iostream>\n#include <map>\n#include <stdexcept>\n#include <string>\n\nclass BankError : public std::runtime_error {\npublic:\n    using std::runtime_error::runtime_error;\n};\n\nusing Money = long long; // сумма в копейках\n\nMoney parseMoney(const std::string& text) {\n    auto isNumber = [](const std::string& s) {\n        return !s.empty() && std::all_of(s.begin(), s.end(),\n                                         [](char c) { return c >= '0' && c <= '9'; });\n    };\n    std::size_t dot = text.find('.');\n    std::string whole = text.substr(0, dot);\n    std::string cents = dot == std::string::npos ? \"00\" : text.substr(dot + 1);\n    if (!isNumber(whole) || !isNumber(cents) || whole.size() > 9 || cents.size() > 2) {\n        throw BankError(\"неверная сумма \" + text);\n    }\n    if (cents.size() == 1) {\n        cents += \"0\";\n    }\n    return std::stoll(whole) * 100 + std::stoll(cents);\n}\n\nstd::string formatMoney(Money m) {\n    return std::format(\"{}.{:02}\", m / 100, m % 100);\n}\n\nclass Account {\npublic:\n    Money balance() const { return balance_; }\n    void deposit(Money amount) {\n        checkPositive(amount);\n        balance_ += amount;\n    }\n    void withdraw(Money amount) {\n        checkPositive(amount);\n        if (amount > balance_) {\n            throw BankError(\"недостаточно средств\");\n        }\n        balance_ -= amount;\n    }\nprivate:\n    static void checkPositive(Money amount) {\n        if (amount <= 0) {\n            throw BankError(\"сумма должна быть больше нуля\");\n        }\n    }\n    Money balance_ = 0;\n};\n\nclass Bank {\npublic:\n    void open(const std::string& name) {\n        if (!accounts_.try_emplace(name).second) {\n            throw BankError(\"счёт \" + name + \" уже есть\");\n        }\n    }\n    Account& find(const std::string& name) {\n        auto it = accounts_.find(name);\n        if (it == accounts_.end()) {\n            throw BankError(\"нет счёта \" + name);\n        }\n        return it->second;\n    }\n    void transfer(const std::string& from, const std::string& to, Money amount) {\n        find(from).withdraw(amount);\n        find(to).deposit(amount);\n    }\n    const std::map<std::string, Account>& accounts() const { return accounts_; }\nprivate:\n    std::map<std::string, Account> accounts_;\n};",
    "solution": "#include <algorithm>\n#include <format>\n#include <iostream>\n#include <map>\n#include <stdexcept>\n#include <string>\n\nclass BankError : public std::runtime_error {\npublic:\n    using std::runtime_error::runtime_error;\n};\n\nusing Money = long long; // сумма в копейках\n\nMoney parseMoney(const std::string& text) {\n    auto isNumber = [](const std::string& s) {\n        return !s.empty() && std::all_of(s.begin(), s.end(),\n                                         [](char c) { return c >= '0' && c <= '9'; });\n    };\n    std::size_t dot = text.find('.');\n    std::string whole = text.substr(0, dot);\n    std::string cents = dot == std::string::npos ? \"00\" : text.substr(dot + 1);\n    if (!isNumber(whole) || !isNumber(cents) || whole.size() > 9 || cents.size() > 2) {\n        throw BankError(\"неверная сумма \" + text);\n    }\n    if (cents.size() == 1) {\n        cents += \"0\";\n    }\n    return std::stoll(whole) * 100 + std::stoll(cents);\n}\n\nstd::string formatMoney(Money m) {\n    return std::format(\"{}.{:02}\", m / 100, m % 100);\n}\n\nclass Account {\npublic:\n    Money balance() const { return balance_; }\n    void deposit(Money amount) {\n        checkPositive(amount);\n        balance_ += amount;\n    }\n    void withdraw(Money amount) {\n        checkPositive(amount);\n        if (amount > balance_) {\n            throw BankError(\"недостаточно средств\");\n        }\n        balance_ -= amount;\n    }\nprivate:\n    static void checkPositive(Money amount) {\n        if (amount <= 0) {\n            throw BankError(\"сумма должна быть больше нуля\");\n        }\n    }\n    Money balance_ = 0;\n};\n\nclass Bank {\npublic:\n    void open(const std::string& name) {\n        if (!accounts_.try_emplace(name).second) {\n            throw BankError(\"счёт \" + name + \" уже есть\");\n        }\n    }\n    Account& find(const std::string& name) {\n        auto it = accounts_.find(name);\n        if (it == accounts_.end()) {\n            throw BankError(\"нет счёта \" + name);\n        }\n        return it->second;\n    }\n    void transfer(const std::string& from, const std::string& to, Money amount) {\n        Account& source = find(from);\n        Account& target = find(to);\n        if (from == to) {\n            throw BankError(\"нужны разные счета\");\n        }\n        source.withdraw(amount);\n        target.deposit(amount);\n    }\n    const std::map<std::string, Account>& accounts() const { return accounts_; }\nprivate:\n    std::map<std::string, Account> accounts_;\n};\n\nint main() {\n    Bank bank;\n    int n = 0;\n    std::cin >> n;\n    std::string from, to, text;\n    for (int i = 0; i < n; i++) {\n        std::cin >> from >> text;\n        bank.open(from);\n        bank.find(from).deposit(parseMoney(text));\n    }\n    while (std::cin >> from >> to >> text) {\n        try {\n            Money amount = parseMoney(text);\n            bank.transfer(from, to, amount);\n            std::cout << \"Переведено \" << formatMoney(amount) << \"\\n\";\n        } catch (const BankError& e) {\n            std::cout << \"Ошибка: \" << e.what() << \"\\n\";\n        }\n    }\n    Money total = 0;\n    for (const auto& [name, account] : bank.accounts()) {\n        std::cout << name << \": \" << formatMoney(account.balance()) << \"\\n\";\n        total += account.balance();\n    }\n    std::cout << \"Всего: \" << formatMoney(total) << \"\\n\";\n}",
    "method": "Сначала находим оба счёта и сравниваем имена, потом снимаем и зачисляем. Если withdraw бросит исключение, до deposit дело не дойдёт, но и снятия ещё не было. Общая сумма — инвариант: она одинакова до и после любых переводов. По ней такую ошибку и находят.",
    "tests": [
     {
      "input": "2\nАнна 100\nБорис 50\nАнна Борис 30.25\nАнна Вера 10",
      "expected": "Переведено 30.25\nОшибка: нет счёта Вера\nАнна: 69.75\nБорис: 80.25\nВсего: 150.00"
     },
     {
      "input": "1\nАли 10\nАли Али 5",
      "expected": "Ошибка: нужны разные счета\nАли: 10.00\nВсего: 10.00"
     },
     {
      "input": "2\na 1\nb 2\na b 5\nb a 2",
      "expected": "Ошибка: недостаточно средств\nПереведено 2.00\na: 3.00\nb: 0.00\nВсего: 3.00"
     }
    ]
   },
   {
    "q": "Шаг 7. История. Записывайте каждую удачную операцию и показывайте выписку по счёту. Перевод попадает в выписку обоих счетов.\n\n\nВходные данные:\nОт 1 до 1000 строк до конца ввода: «open имя», «deposit имя сумма», «withdraw имя сумма», «transfer откуда куда сумма», «history имя K» (K от 1 до 100). Имена — одно слово, команды и суммы записаны верно.\n\n\nВыходные данные:\nПечатайте только ошибки («Ошибка: …») и выписки. Выписка — не больше K последних операций счёта от старых к новым: «+X взнос», «-X снятие», «-X перевод на имя», «+X перевод от имя». Если операций не было, выведите «операций нет».",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <format>\n#include <iostream>\n#include <map>\n#include <sstream>\n#include <stdexcept>\n#include <string>\n#include <vector>\n\nclass BankError : public std::runtime_error {\npublic:\n    using std::runtime_error::runtime_error;\n};\n\nusing Money = long long; // сумма в копейках\n\nMoney parseMoney(const std::string& text) {\n    auto isNumber = [](const std::string& s) {\n        return !s.empty() && std::all_of(s.begin(), s.end(),\n                                         [](char c) { return c >= '0' && c <= '9'; });\n    };\n    std::size_t dot = text.find('.');\n    std::string whole = text.substr(0, dot);\n    std::string cents = dot == std::string::npos ? \"00\" : text.substr(dot + 1);\n    if (!isNumber(whole) || !isNumber(cents) || whole.size() > 9 || cents.size() > 2) {\n        throw BankError(\"неверная сумма \" + text);\n    }\n    if (cents.size() == 1) {\n        cents += \"0\";\n    }\n    return std::stoll(whole) * 100 + std::stoll(cents);\n}\n\nstd::string formatMoney(Money m) {\n    return std::format(\"{}.{:02}\", m / 100, m % 100);\n}\n\nclass Account {\npublic:\n    Money balance() const { return balance_; }\n    void deposit(Money amount) {\n        checkPositive(amount);\n        balance_ += amount;\n    }\n    void withdraw(Money amount) {\n        checkPositive(amount);\n        if (amount > balance_) {\n            throw BankError(\"недостаточно средств\");\n        }\n        balance_ -= amount;\n    }\nprivate:\n    static void checkPositive(Money amount) {\n        if (amount <= 0) {\n            throw BankError(\"сумма должна быть больше нуля\");\n        }\n    }\n    Money balance_ = 0;\n};\n\nclass Bank {\npublic:\n    void open(const std::string& name) {\n        if (!accounts_.try_emplace(name).second) {\n            throw BankError(\"счёт \" + name + \" уже есть\");\n        }\n    }\n    Account& find(const std::string& name) {\n        auto it = accounts_.find(name);\n        if (it == accounts_.end()) {\n            throw BankError(\"нет счёта \" + name);\n        }\n        return it->second;\n    }\n    void transfer(const std::string& from, const std::string& to, Money amount) {\n        Account& source = find(from);\n        Account& target = find(to);\n        if (from == to) {\n            throw BankError(\"нужны разные счета\");\n        }\n        source.withdraw(amount);\n        target.deposit(amount);\n    }\n    const std::map<std::string, Account>& accounts() const { return accounts_; }\nprivate:\n    std::map<std::string, Account> accounts_;\n};\n\nstd::vector<std::string> split(const std::string& line) {\n    std::istringstream in(line);\n    std::vector<std::string> words;\n    std::string word;\n    while (in >> word) {\n        words.push_back(word);\n    }\n    return words;\n}\n\nstruct Entry {\n    std::string account;\n    std::string text;      // готовая строка выписки\n};",
    "solution": "#include <algorithm>\n#include <format>\n#include <iostream>\n#include <map>\n#include <sstream>\n#include <stdexcept>\n#include <string>\n#include <vector>\n\nclass BankError : public std::runtime_error {\npublic:\n    using std::runtime_error::runtime_error;\n};\n\nusing Money = long long; // сумма в копейках\n\nMoney parseMoney(const std::string& text) {\n    auto isNumber = [](const std::string& s) {\n        return !s.empty() && std::all_of(s.begin(), s.end(),\n                                         [](char c) { return c >= '0' && c <= '9'; });\n    };\n    std::size_t dot = text.find('.');\n    std::string whole = text.substr(0, dot);\n    std::string cents = dot == std::string::npos ? \"00\" : text.substr(dot + 1);\n    if (!isNumber(whole) || !isNumber(cents) || whole.size() > 9 || cents.size() > 2) {\n        throw BankError(\"неверная сумма \" + text);\n    }\n    if (cents.size() == 1) {\n        cents += \"0\";\n    }\n    return std::stoll(whole) * 100 + std::stoll(cents);\n}\n\nstd::string formatMoney(Money m) {\n    return std::format(\"{}.{:02}\", m / 100, m % 100);\n}\n\nclass Account {\npublic:\n    Money balance() const { return balance_; }\n    void deposit(Money amount) {\n        checkPositive(amount);\n        balance_ += amount;\n    }\n    void withdraw(Money amount) {\n        checkPositive(amount);\n        if (amount > balance_) {\n            throw BankError(\"недостаточно средств\");\n        }\n        balance_ -= amount;\n    }\nprivate:\n    static void checkPositive(Money amount) {\n        if (amount <= 0) {\n            throw BankError(\"сумма должна быть больше нуля\");\n        }\n    }\n    Money balance_ = 0;\n};\n\nclass Bank {\npublic:\n    void open(const std::string& name) {\n        if (!accounts_.try_emplace(name).second) {\n            throw BankError(\"счёт \" + name + \" уже есть\");\n        }\n    }\n    Account& find(const std::string& name) {\n        auto it = accounts_.find(name);\n        if (it == accounts_.end()) {\n            throw BankError(\"нет счёта \" + name);\n        }\n        return it->second;\n    }\n    void transfer(const std::string& from, const std::string& to, Money amount) {\n        Account& source = find(from);\n        Account& target = find(to);\n        if (from == to) {\n            throw BankError(\"нужны разные счета\");\n        }\n        source.withdraw(amount);\n        target.deposit(amount);\n    }\n    const std::map<std::string, Account>& accounts() const { return accounts_; }\nprivate:\n    std::map<std::string, Account> accounts_;\n};\n\nstd::vector<std::string> split(const std::string& line) {\n    std::istringstream in(line);\n    std::vector<std::string> words;\n    std::string word;\n    while (in >> word) {\n        words.push_back(word);\n    }\n    return words;\n}\n\nstruct Entry {\n    std::string account;\n    std::string text;\n};\n\nstd::vector<Entry> history;\n\nvoid printHistory(const std::string& name, std::size_t limit) {\n    std::vector<std::string> lines;\n    for (const auto& entry : history) {\n        if (entry.account == name) {\n            lines.push_back(entry.text);\n        }\n    }\n    if (lines.empty()) {\n        std::cout << \"операций нет\\n\";\n    }\n    std::size_t first = lines.size() > limit ? lines.size() - limit : 0;\n    for (std::size_t i = first; i < lines.size(); i++) {\n        std::cout << lines[i] << \"\\n\";\n    }\n}\n\nvoid execute(Bank& bank, const std::vector<std::string>& words) {\n    const std::string& command = words[0];\n    const std::string& name = words[1];\n    if (command == \"open\") {\n        bank.open(name);\n    } else if (command == \"history\") {\n        bank.find(name);\n        printHistory(name, std::stoi(words[2]));\n    } else {\n        Money amount = parseMoney(words.back());\n        std::string sum = formatMoney(amount);\n        if (command == \"deposit\") {\n            bank.find(name).deposit(amount);\n            history.push_back({name, \"+\" + sum + \" взнос\"});\n        } else if (command == \"withdraw\") {\n            bank.find(name).withdraw(amount);\n            history.push_back({name, \"-\" + sum + \" снятие\"});\n        } else {\n            bank.transfer(name, words[2], amount);\n            history.push_back({name, \"-\" + sum + \" перевод на \" + words[2]});\n            history.push_back({words[2], \"+\" + sum + \" перевод от \" + name});\n        }\n    }\n}\n\nint main() {\n    Bank bank;\n    std::string line;\n    while (std::getline(std::cin, line)) {\n        try {\n            execute(bank, split(line));\n        } catch (const BankError& e) {\n            std::cout << \"Ошибка: \" << e.what() << \"\\n\";\n        }\n    }\n}",
    "method": "Запись добавляем после операции: если она бросила исключение, до push_back программа не дойдёт. Вызов bank.find(name) в команде history нужен ради проверки, что счёт есть. Размеры беззнаковые, поэтому сначала сравниваем, а потом вычитаем.",
    "tests": [
     {
      "input": "open Анна\nopen Борис\ndeposit Анна 100\ntransfer Анна Борис 40\nwithdraw Анна 10.5\nhistory Анна 2\nhistory Борис 5",
      "expected": "-40.00 перевод на Борис\n-10.50 снятие\n+40.00 перевод от Анна"
     },
     {
      "input": "open a\nwithdraw a 5\nhistory a 3\nhistory b 1",
      "expected": "Ошибка: недостаточно средств\nопераций нет\nОшибка: нет счёта b"
     },
     {
      "input": "open x\ndeposit x 1\ndeposit x 2\ndeposit x 3\nhistory x 1",
      "expected": "+3.00 взнос"
     }
    ]
   },
   {
    "q": "Шаг 8. Отмена и повтор. Каждая операция хранит список изменений: имя счёта и на сколько изменился остаток. Отмена применяет их с обратным знаком, повтор — ещё раз. Новая операция очищает список отменённых.\n\n\nВходные данные:\nОт 1 до 1000 строк до конца ввода: «deposit имя сумма», «transfer откуда куда сумма», «undo», «redo», «show». Счёт появляется сам при первом зачислении. Имена — одно слово, суммы больше нуля и записаны целым числом копеек (до 1000000000). Счета в переводе разные, имя отправителя может быть неизвестным.\n\n\nВыходные данные:\nДля show — счета с ненулевым остатком по алфавиту в одну строку: «имя=копейки» через пробел, или «пусто». Ошибки: «мало денег», «нечего отменять», «нечего повторять». Остальные команды ничего не печатают.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <map>\n#include <string>\n#include <utility>\n#include <vector>\n\nusing Operation = std::vector<std::pair<std::string, long long>>;\n\nclass Bank {\npublic:\n    void apply(const Operation& op, int sign) {\n        // измените остатки: прибавьте sign * изменение\n    }\nprivate:\n    std::map<std::string, long long> balances_;\n    std::vector<Operation> done_, undone_;\n};",
    "solution": "#include <iostream>\n#include <map>\n#include <string>\n#include <utility>\n#include <vector>\n\nusing Operation = std::vector<std::pair<std::string, long long>>;\n\nclass Bank {\npublic:\n    void deposit(const std::string& name, long long amount) {\n        perform({{name, amount}});\n    }\n    bool transfer(const std::string& from, const std::string& to, long long amount) {\n        auto it = balances_.find(from);\n        if (it == balances_.end() || it->second < amount) {\n            return false;\n        }\n        perform({{from, -amount}, {to, amount}});\n        return true;\n    }\n    bool undo() { return move(done_, undone_, -1); }\n    bool redo() { return move(undone_, done_, 1); }\n    void show() const {\n        std::string line;\n        for (const auto& [name, balance] : balances_) {\n            if (balance != 0) {\n                line += (line.empty() ? \"\" : \" \") + name + \"=\" + std::to_string(balance);\n            }\n        }\n        std::cout << (line.empty() ? \"пусто\" : line) << \"\\n\";\n    }\nprivate:\n    void apply(const Operation& op, int sign) {\n        for (const auto& [name, change] : op) {\n            balances_[name] += sign * change;\n        }\n    }\n    void perform(const Operation& op) {\n        apply(op, 1);\n        done_.push_back(op);\n        undone_.clear();\n    }\n    bool move(std::vector<Operation>& from, std::vector<Operation>& to, int sign) {\n        if (from.empty()) {\n            return false;\n        }\n        apply(from.back(), sign);\n        to.push_back(from.back());\n        from.pop_back();\n        return true;\n    }\n    std::map<std::string, long long> balances_;\n    std::vector<Operation> done_, undone_;\n};\n\nint main() {\n    Bank bank;\n    std::string command, a, b;\n    long long amount = 0;\n    while (std::cin >> command) {\n        if (command == \"deposit\") {\n            std::cin >> a >> amount;\n            bank.deposit(a, amount);\n        } else if (command == \"transfer\") {\n            std::cin >> a >> b >> amount;\n            if (!bank.transfer(a, b, amount)) {\n                std::cout << \"мало денег\\n\";\n            }\n        } else if (command == \"undo\") {\n            if (!bank.undo()) {\n                std::cout << \"нечего отменять\\n\";\n            }\n        } else if (command == \"redo\") {\n            if (!bank.redo()) {\n                std::cout << \"нечего повторять\\n\";\n            }\n        } else {\n            bank.show();\n        }\n    }\n}",
    "method": "Перевод — одна операция из двух изменений, поэтому и отменяется целиком. Отмена и повтор отличаются только направлением и знаком, их выполняет один метод. Отменяем строго в обратном порядке, поэтому остатки не станут отрицательными. Неудачная операция в историю не попадает.",
    "tests": [
     {
      "input": "deposit Анна 100\ntransfer Анна Борис 40\nshow\nundo\nshow\nredo\nshow",
      "expected": "Анна=60 Борис=40\nАнна=100\nАнна=60 Борис=40"
     },
     {
      "input": "undo\ndeposit a 5\nundo\ndeposit a 7\nredo\nshow",
      "expected": "нечего отменять\nнечего повторять\na=7"
     },
     {
      "input": "transfer x y 1\ndeposit x 3\ntransfer x y 4\nundo\nshow",
      "expected": "мало денег\nмало денег\nпусто"
     }
    ]
   },
   {
    "q": "Шаг 9. Интерпретатор с тестами. Соберите команды в словарь обработчиков и добавьте команду expect: она проверяет остаток. Так сценарий сам становится тестом.\n\n\nВходные данные:\nОт 1 до 1000 строк до конца ввода. Команды: open имя; deposit имя сумма; withdraw имя сумма; transfer откуда куда сумма; expect имя сумма; help; exit. Пустые строки пропускаются. Команды, суммы и количество слов могут быть неверными.\n\n\nВыходные данные:\nhelp печатает все команды через пробел по алфавиту. Ошибки: «Строка N: …» с текстами из прошлых шагов («неизвестная команда X», «X ждёт A, получено B», «нет счёта X» и так далее). Неудачная проверка: «Строка N: ожидалось X, получено Y». После exit или конца ввода — «Проверок: A, упало: B». Команда expect с неверной суммой или без счёта — ошибка, а не проверка.",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <format>\n#include <functional>\n#include <iostream>\n#include <map>\n#include <sstream>\n#include <stdexcept>\n#include <string>\n#include <vector>\n\nclass BankError : public std::runtime_error {\npublic:\n    using std::runtime_error::runtime_error;\n};\n\nusing Money = long long; // сумма в копейках\n\nMoney parseMoney(const std::string& text) {\n    auto isNumber = [](const std::string& s) {\n        return !s.empty() && std::all_of(s.begin(), s.end(),\n                                         [](char c) { return c >= '0' && c <= '9'; });\n    };\n    std::size_t dot = text.find('.');\n    std::string whole = text.substr(0, dot);\n    std::string cents = dot == std::string::npos ? \"00\" : text.substr(dot + 1);\n    if (!isNumber(whole) || !isNumber(cents) || whole.size() > 9 || cents.size() > 2) {\n        throw BankError(\"неверная сумма \" + text);\n    }\n    if (cents.size() == 1) {\n        cents += \"0\";\n    }\n    return std::stoll(whole) * 100 + std::stoll(cents);\n}\n\nstd::string formatMoney(Money m) {\n    return std::format(\"{}.{:02}\", m / 100, m % 100);\n}\n\nclass Account {\npublic:\n    Money balance() const { return balance_; }\n    void deposit(Money amount) {\n        checkPositive(amount);\n        balance_ += amount;\n    }\n    void withdraw(Money amount) {\n        checkPositive(amount);\n        if (amount > balance_) {\n            throw BankError(\"недостаточно средств\");\n        }\n        balance_ -= amount;\n    }\nprivate:\n    static void checkPositive(Money amount) {\n        if (amount <= 0) {\n            throw BankError(\"сумма должна быть больше нуля\");\n        }\n    }\n    Money balance_ = 0;\n};\n\nclass Bank {\npublic:\n    void open(const std::string& name) {\n        if (!accounts_.try_emplace(name).second) {\n            throw BankError(\"счёт \" + name + \" уже есть\");\n        }\n    }\n    Account& find(const std::string& name) {\n        auto it = accounts_.find(name);\n        if (it == accounts_.end()) {\n            throw BankError(\"нет счёта \" + name);\n        }\n        return it->second;\n    }\n    void transfer(const std::string& from, const std::string& to, Money amount) {\n        Account& source = find(from);\n        Account& target = find(to);\n        if (from == to) {\n            throw BankError(\"нужны разные счета\");\n        }\n        source.withdraw(amount);\n        target.deposit(amount);\n    }\n    const std::map<std::string, Account>& accounts() const { return accounts_; }\nprivate:\n    std::map<std::string, Account> accounts_;\n};\n\nstd::vector<std::string> split(const std::string& line) {\n    std::istringstream in(line);\n    std::vector<std::string> words;\n    std::string word;\n    while (in >> word) {\n        words.push_back(word);\n    }\n    return words;\n}\n\nusing Args = std::vector<std::string>;\n\nclass Interpreter {\npublic:\n    Interpreter() {\n        // add(\"open\", 1, [this](const Args& a) { bank_.open(a[0]); });\n    }\n    void run(std::istream& in, std::ostream& out) {\n        // цикл по строкам\n    }\nprivate:\n    struct Handler {\n        std::size_t count = 0;\n        std::function<void(const Args&)> action;\n    };\n    void add(const std::string& name, std::size_t count, std::function<void(const Args&)> action) {\n        handlers_[name] = {count, std::move(action)};\n    }\n    Bank bank_;\n    std::map<std::string, Handler> handlers_;\n};\n\nint main() {\n    Interpreter interpreter;\n    interpreter.run(std::cin, std::cout);\n}",
    "solution": "#include <algorithm>\n#include <format>\n#include <functional>\n#include <iostream>\n#include <map>\n#include <sstream>\n#include <stdexcept>\n#include <string>\n#include <utility>\n#include <vector>\n\nclass BankError : public std::runtime_error {\npublic:\n    using std::runtime_error::runtime_error;\n};\n\nusing Money = long long; // сумма в копейках\n\nMoney parseMoney(const std::string& text) {\n    auto isNumber = [](const std::string& s) {\n        return !s.empty() && std::all_of(s.begin(), s.end(),\n                                         [](char c) { return c >= '0' && c <= '9'; });\n    };\n    std::size_t dot = text.find('.');\n    std::string whole = text.substr(0, dot);\n    std::string cents = dot == std::string::npos ? \"00\" : text.substr(dot + 1);\n    if (!isNumber(whole) || !isNumber(cents) || whole.size() > 9 || cents.size() > 2) {\n        throw BankError(\"неверная сумма \" + text);\n    }\n    if (cents.size() == 1) {\n        cents += \"0\";\n    }\n    return std::stoll(whole) * 100 + std::stoll(cents);\n}\n\nstd::string formatMoney(Money m) {\n    return std::format(\"{}.{:02}\", m / 100, m % 100);\n}\n\nclass Account {\npublic:\n    Money balance() const { return balance_; }\n    void deposit(Money amount) {\n        checkPositive(amount);\n        balance_ += amount;\n    }\n    void withdraw(Money amount) {\n        checkPositive(amount);\n        if (amount > balance_) {\n            throw BankError(\"недостаточно средств\");\n        }\n        balance_ -= amount;\n    }\nprivate:\n    static void checkPositive(Money amount) {\n        if (amount <= 0) {\n            throw BankError(\"сумма должна быть больше нуля\");\n        }\n    }\n    Money balance_ = 0;\n};\n\nclass Bank {\npublic:\n    void open(const std::string& name) {\n        if (!accounts_.try_emplace(name).second) {\n            throw BankError(\"счёт \" + name + \" уже есть\");\n        }\n    }\n    Account& find(const std::string& name) {\n        auto it = accounts_.find(name);\n        if (it == accounts_.end()) {\n            throw BankError(\"нет счёта \" + name);\n        }\n        return it->second;\n    }\n    void transfer(const std::string& from, const std::string& to, Money amount) {\n        Account& source = find(from);\n        Account& target = find(to);\n        if (from == to) {\n            throw BankError(\"нужны разные счета\");\n        }\n        source.withdraw(amount);\n        target.deposit(amount);\n    }\n    const std::map<std::string, Account>& accounts() const { return accounts_; }\nprivate:\n    std::map<std::string, Account> accounts_;\n};\n\nstd::vector<std::string> split(const std::string& line) {\n    std::istringstream in(line);\n    std::vector<std::string> words;\n    std::string word;\n    while (in >> word) {\n        words.push_back(word);\n    }\n    return words;\n}\n\nusing Args = std::vector<std::string>;\n\nclass Interpreter {\npublic:\n    Interpreter() {\n        add(\"open\", 1, [this](const Args& a) { bank_.open(a[0]); });\n        add(\"deposit\", 2, [this](const Args& a) { bank_.find(a[0]).deposit(parseMoney(a[1])); });\n        add(\"withdraw\", 2, [this](const Args& a) { bank_.find(a[0]).withdraw(parseMoney(a[1])); });\n        add(\"transfer\", 3, [this](const Args& a) { bank_.transfer(a[0], a[1], parseMoney(a[2])); });\n        add(\"expect\", 2, [this](const Args& a) { expect(a[0], parseMoney(a[1])); });\n        add(\"exit\", 0, [this](const Args&) { running_ = false; });\n        add(\"help\", 0, [this](const Args&) { help_ = true; });\n    }\n    void run(std::istream& in, std::ostream& out) {\n        std::string line;\n        int number = 0;\n        while (running_ && std::getline(in, line)) {\n            number++;\n            Args words = split(line);\n            if (words.empty()) {\n                continue;\n            }\n            try {\n                execute(words);\n            } catch (const BankError& e) {\n                out << \"Строка \" << number << \": \" << e.what() << \"\\n\";\n            }\n            if (help_) {\n                std::string names;\n                for (const auto& [name, handler] : handlers_) {\n                    names += (names.empty() ? \"\" : \" \") + name;\n                }\n                out << names << \"\\n\";\n                help_ = false;\n            }\n        }\n        out << \"Проверок: \" << checks_ << \", упало: \" << failed_ << \"\\n\";\n    }\nprivate:\n    struct Handler {\n        std::size_t count = 0;\n        std::function<void(const Args&)> action;\n    };\n    void add(const std::string& name, std::size_t count, std::function<void(const Args&)> action) {\n        handlers_[name] = {count, std::move(action)};\n    }\n    void execute(const Args& words) {\n        auto it = handlers_.find(words[0]);\n        if (it == handlers_.end()) {\n            throw BankError(\"неизвестная команда \" + words[0]);\n        }\n        Args args(words.begin() + 1, words.end());\n        if (args.size() != it->second.count) {\n            throw BankError(std::format(\"{} ждёт {}, получено {}\", words[0],\n                                        it->second.count, args.size()));\n        }\n        it->second.action(args);\n    }\n    void expect(const std::string& name, Money wanted) {\n        Money actual = bank_.find(name).balance();\n        checks_++;\n        if (actual != wanted) {\n            failed_++;\n            throw BankError(\"ожидалось \" + formatMoney(wanted) + \", получено \" + formatMoney(actual));\n        }\n    }\n    Bank bank_;\n    std::map<std::string, Handler> handlers_;\n    bool running_ = true;\n    bool help_ = false;\n    int checks_ = 0;\n    int failed_ = 0;\n};\n\nint main() {\n    Interpreter interpreter;\n    interpreter.run(std::cin, std::cout);\n}",
    "method": "Каждая команда — одна строка в конструкторе: имя, число аргументов и лямбда. Проверки и обработка ошибок написаны один раз. Сообщение об ошибке и упавшая проверка идут одним путём, через исключение, а счётчики их различают. Потоки переданы параметрами, поэтому интерпретатор можно запустить и на строке из теста. Осторожно: лямбды хранят this, поэтому копировать такой объект нельзя.",
    "tests": [
     {
      "input": "open Анна\nopen Борис\ndeposit Анна 100\ntransfer Анна Борис 40\nexpect Анна 60\nexpect Борис 50",
      "expected": "Строка 6: ожидалось 50.00, получено 40.00\nПроверок: 2, упало: 1"
     },
     {
      "input": "help\n\npay Анна\ndeposit Анна\ndeposit Анна 5\nexit\nopen Анна",
      "expected": "deposit exit expect help open transfer withdraw\nСтрока 3: неизвестная команда pay\nСтрока 4: deposit ждёт 2, получено 1\nСтрока 5: нет счёта Анна\nПроверок: 0, упало: 0"
     },
     {
      "input": "open a\ndeposit a 1.999\nexpect a 0",
      "expected": "Строка 2: неверная сумма 1.999\nПроверок: 1, упало: 0"
     }
    ]
   },
   {
    "q": "Шаг 10. Транзакции и сохранение. Добавьте команды begin, commit и rollback: всё между ними либо принимается целиком, либо отменяется. Команда save печатает сценарий, который заново создаст банк. Для возврата используйте снимок: копию банка.\n\n\nВходные данные:\nОт 1 до 1000 строк до конца ввода. Команды: open имя; deposit имя сумма; withdraw имя сумма; transfer откуда куда сумма; begin; commit; rollback; save. Названия команд и количество слов верные, остальные ошибки возможны. Пустых строк нет.\n\n\nВыходные данные:\nОшибки: «Строка N: …». Если внутри транзакции была хотя бы одна ошибка операции, commit отменяет всё и печатает «Отменено из-за ошибки», иначе «Принято». Команда rollback печатает «Отменено». Повторный begin — ошибка «транзакция уже начата», commit и rollback без begin — «транзакция не начата»; эти ошибки транзакцию не портят. save печатает для каждого счёта по алфавиту «open имя» и, если остаток не ноль, «deposit имя остаток».",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <format>\n#include <iostream>\n#include <map>\n#include <optional>\n#include <sstream>\n#include <stdexcept>\n#include <string>\n#include <vector>\n\nclass BankError : public std::runtime_error {\npublic:\n    using std::runtime_error::runtime_error;\n};\n\nusing Money = long long; // сумма в копейках\n\nMoney parseMoney(const std::string& text) {\n    auto isNumber = [](const std::string& s) {\n        return !s.empty() && std::all_of(s.begin(), s.end(),\n                                         [](char c) { return c >= '0' && c <= '9'; });\n    };\n    std::size_t dot = text.find('.');\n    std::string whole = text.substr(0, dot);\n    std::string cents = dot == std::string::npos ? \"00\" : text.substr(dot + 1);\n    if (!isNumber(whole) || !isNumber(cents) || whole.size() > 9 || cents.size() > 2) {\n        throw BankError(\"неверная сумма \" + text);\n    }\n    if (cents.size() == 1) {\n        cents += \"0\";\n    }\n    return std::stoll(whole) * 100 + std::stoll(cents);\n}\n\nstd::string formatMoney(Money m) {\n    return std::format(\"{}.{:02}\", m / 100, m % 100);\n}\n\nclass Account {\npublic:\n    Money balance() const { return balance_; }\n    void deposit(Money amount) {\n        checkPositive(amount);\n        balance_ += amount;\n    }\n    void withdraw(Money amount) {\n        checkPositive(amount);\n        if (amount > balance_) {\n            throw BankError(\"недостаточно средств\");\n        }\n        balance_ -= amount;\n    }\nprivate:\n    static void checkPositive(Money amount) {\n        if (amount <= 0) {\n            throw BankError(\"сумма должна быть больше нуля\");\n        }\n    }\n    Money balance_ = 0;\n};\n\nclass Bank {\npublic:\n    void open(const std::string& name) {\n        if (!accounts_.try_emplace(name).second) {\n            throw BankError(\"счёт \" + name + \" уже есть\");\n        }\n    }\n    Account& find(const std::string& name) {\n        auto it = accounts_.find(name);\n        if (it == accounts_.end()) {\n            throw BankError(\"нет счёта \" + name);\n        }\n        return it->second;\n    }\n    void transfer(const std::string& from, const std::string& to, Money amount) {\n        Account& source = find(from);\n        Account& target = find(to);\n        if (from == to) {\n            throw BankError(\"нужны разные счета\");\n        }\n        source.withdraw(amount);\n        target.deposit(amount);\n    }\n    const std::map<std::string, Account>& accounts() const { return accounts_; }\nprivate:\n    std::map<std::string, Account> accounts_;\n};\n\nstd::vector<std::string> split(const std::string& line) {\n    std::istringstream in(line);\n    std::vector<std::string> words;\n    std::string word;\n    while (in >> word) {\n        words.push_back(word);\n    }\n    return words;\n}\n\nclass Session {\npublic:\n    void execute(const std::vector<std::string>& words) {\n        // выполните команду\n    }\nprivate:\n    Bank bank_;\n    std::optional<Bank> snapshot_; // есть значение — транзакция начата\n    bool broken_ = false;          // внутри транзакции была ошибка\n};",
    "solution": "#include <algorithm>\n#include <format>\n#include <iostream>\n#include <map>\n#include <optional>\n#include <sstream>\n#include <stdexcept>\n#include <string>\n#include <vector>\n\nclass BankError : public std::runtime_error {\npublic:\n    using std::runtime_error::runtime_error;\n};\n\nusing Money = long long; // сумма в копейках\n\nMoney parseMoney(const std::string& text) {\n    auto isNumber = [](const std::string& s) {\n        return !s.empty() && std::all_of(s.begin(), s.end(),\n                                         [](char c) { return c >= '0' && c <= '9'; });\n    };\n    std::size_t dot = text.find('.');\n    std::string whole = text.substr(0, dot);\n    std::string cents = dot == std::string::npos ? \"00\" : text.substr(dot + 1);\n    if (!isNumber(whole) || !isNumber(cents) || whole.size() > 9 || cents.size() > 2) {\n        throw BankError(\"неверная сумма \" + text);\n    }\n    if (cents.size() == 1) {\n        cents += \"0\";\n    }\n    return std::stoll(whole) * 100 + std::stoll(cents);\n}\n\nstd::string formatMoney(Money m) {\n    return std::format(\"{}.{:02}\", m / 100, m % 100);\n}\n\nclass Account {\npublic:\n    Money balance() const { return balance_; }\n    void deposit(Money amount) {\n        checkPositive(amount);\n        balance_ += amount;\n    }\n    void withdraw(Money amount) {\n        checkPositive(amount);\n        if (amount > balance_) {\n            throw BankError(\"недостаточно средств\");\n        }\n        balance_ -= amount;\n    }\nprivate:\n    static void checkPositive(Money amount) {\n        if (amount <= 0) {\n            throw BankError(\"сумма должна быть больше нуля\");\n        }\n    }\n    Money balance_ = 0;\n};\n\nclass Bank {\npublic:\n    void open(const std::string& name) {\n        if (!accounts_.try_emplace(name).second) {\n            throw BankError(\"счёт \" + name + \" уже есть\");\n        }\n    }\n    Account& find(const std::string& name) {\n        auto it = accounts_.find(name);\n        if (it == accounts_.end()) {\n            throw BankError(\"нет счёта \" + name);\n        }\n        return it->second;\n    }\n    void transfer(const std::string& from, const std::string& to, Money amount) {\n        Account& source = find(from);\n        Account& target = find(to);\n        if (from == to) {\n            throw BankError(\"нужны разные счета\");\n        }\n        source.withdraw(amount);\n        target.deposit(amount);\n    }\n    const std::map<std::string, Account>& accounts() const { return accounts_; }\nprivate:\n    std::map<std::string, Account> accounts_;\n};\n\nstd::vector<std::string> split(const std::string& line) {\n    std::istringstream in(line);\n    std::vector<std::string> words;\n    std::string word;\n    while (in >> word) {\n        words.push_back(word);\n    }\n    return words;\n}\n\nclass Session {\npublic:\n    void execute(const std::vector<std::string>& words) {\n        const std::string& command = words[0];\n        if (command == \"begin\") {\n            if (snapshot_) {\n                throw BankError(\"транзакция уже начата\");\n            }\n            snapshot_ = bank_;\n            broken_ = false;\n        } else if (command == \"commit\" || command == \"rollback\") {\n            finish(command == \"commit\");\n        } else if (command == \"save\") {\n            save();\n        } else {\n            try {\n                change(words);\n            } catch (const BankError&) {\n                broken_ = true;\n                throw;\n            }\n        }\n    }\nprivate:\n    void change(const std::vector<std::string>& words) {\n        if (words[0] == \"open\") {\n            bank_.open(words[1]);\n        } else if (words[0] == \"deposit\") {\n            bank_.find(words[1]).deposit(parseMoney(words[2]));\n        } else if (words[0] == \"withdraw\") {\n            bank_.find(words[1]).withdraw(parseMoney(words[2]));\n        } else {\n            bank_.transfer(words[1], words[2], parseMoney(words[3]));\n        }\n    }\n    void finish(bool commit) {\n        if (!snapshot_) {\n            throw BankError(\"транзакция не начата\");\n        }\n        if (commit && !broken_) {\n            std::cout << \"Принято\\n\";\n        } else {\n            bank_ = *snapshot_;\n            std::cout << (commit ? \"Отменено из-за ошибки\\n\" : \"Отменено\\n\");\n        }\n        snapshot_.reset();\n    }\n    void save() const {\n        for (const auto& [name, account] : bank_.accounts()) {\n            std::cout << \"open \" << name << \"\\n\";\n            if (account.balance() > 0) {\n                std::cout << \"deposit \" << name << \" \" << formatMoney(account.balance()) << \"\\n\";\n            }\n        }\n    }\n    Bank bank_;\n    std::optional<Bank> snapshot_;\n    bool broken_ = false;\n};\n\nint main() {\n    Session session;\n    std::string line;\n    int number = 0;\n    while (std::getline(std::cin, line)) {\n        number++;\n        try {\n            session.execute(split(line));\n        } catch (const BankError& e) {\n            std::cout << \"Строка \" << number << \": \" << e.what() << \"\\n\";\n        }\n    }\n}",
    "method": "Классы Bank и Account состоят из обычных значений, поэтому копия банка получается одним присваиванием: работает правило нуля. Значение в optional заодно показывает, идёт ли транзакция. Ошибку операции отмечаем и бросаем дальше через throw без аргумента, чтобы сообщение напечаталось как обычно. Сохранённый сценарий выполнит тот же код, отдельный формат не нужен.",
    "tests": [
     {
      "input": "open Анна\ndeposit Анна 100\nopen Борис\nbegin\ntransfer Анна Борис 30\ncommit\nsave",
      "expected": "Принято\nopen Анна\ndeposit Анна 70.00\nopen Борис\ndeposit Борис 30.00"
     },
     {
      "input": "open a\ndeposit a 10\nbegin\nwithdraw a 5\nwithdraw a 50\ncommit\nsave",
      "expected": "Строка 5: недостаточно средств\nОтменено из-за ошибки\nopen a\ndeposit a 10.00"
     },
     {
      "input": "commit\nbegin\nopen x\nbegin\nrollback\nsave\nopen y\nsave",
      "expected": "Строка 1: транзакция не начата\nСтрока 4: транзакция уже начата\nОтменено\nopen y"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему деньги хранят в целых копейках, а не в double?",
    "o": [
     "double занимает больше памяти",
     "Многие дробные суммы double хранит неточно",
     "double нельзя напечатать с двумя знаками",
     "double не умеет складывать"
    ],
    "a": 1,
    "e": "Число 0.1 в двоичном виде бесконечное, и погрешности накапливаются."
   },
   {
    "q": "Почему класс Bank ничего не печатает?",
    "o": [
     "Печать внутри классов запрещена",
     "Так программа занимает меньше места",
     "Так его легко проверить тестом и использовать с другим интерфейсом",
     "std::cout виден только в main"
    ],
    "a": 2,
    "e": "Логика отделена от ввода и вывода."
   },
   {
    "q": "В каком порядке безопасно делать перевод?",
    "o": [
     "Снять, найти второй счёт, зачислить",
     "Зачислить, снять, найти счета",
     "Порядок не важен",
     "Найти оба счёта, снять, зачислить"
    ],
    "a": 3,
    "e": "Все проверки идут до первого изменения, и ошибка ничего не портит."
   },
   {
    "q": "Зачем нужен свой тип исключения BankError?",
    "o": [
     "Стандартные исключения нельзя ловить",
     "Чтобы отличать ошибки пользователя от поломок программы",
     "Он работает быстрее",
     "Он сам печатает сообщение"
    ],
    "a": 1,
    "e": "Ловим BankError и продолжаем работу, а неожиданная ошибка не будет скрыта."
   },
   {
    "q": "Когда операцию записывают в историю?",
    "o": [
     "До проверки суммы",
     "Перед каждой командой",
     "После того как она успешно выполнилась",
     "При выходе из программы"
    ],
    "a": 2,
    "e": "Иначе в истории окажутся операции, которых не было."
   },
   {
    "q": "Что происходит со списком отменённых операций после новой операции?",
    "o": [
     "Они выполняются снова",
     "Они переходят в начало истории",
     "Список очищается",
     "Ничего не меняется"
    ],
    "a": 2,
    "e": "Повторять старые изменения поверх новых данных уже нельзя."
   },
   {
    "q": "В чём удобство словаря обработчиков?",
    "o": [
     "Команды выполняются параллельно",
     "Новая команда добавляется одной записью",
     "Не нужно проверять аргументы",
     "Он занимает меньше памяти, чем if"
    ],
    "a": 1,
    "e": "Общий код проверки и обработки ошибок остаётся один."
   },
   {
    "q": "Почему число аргументов проверяют до выполнения команды?",
    "o": [
     "Чтобы команда работала быстрее",
     "Чтобы посчитать строки",
     "Иначе обращение к args[1] может выйти за границы",
     "Так требует std::map"
    ],
    "a": 2,
    "e": "В короткой команде нужного слова просто нет."
   },
   {
    "q": "Какое свойство верно для любого перевода?",
    "o": [
     "Остатки обоих счетов равны",
     "Остаток отправителя становится нулём",
     "Число счетов увеличивается",
     "Общая сумма денег в банке не меняется"
    ],
    "a": 3,
    "e": "Такое постоянное свойство называют инвариантом, его удобно проверять в тестах."
   },
   {
    "q": "Зачем передавать в run потоки std::istream и std::ostream?",
    "o": [
     "Чтобы ввод был быстрее",
     "Чтобы в тесте заменить клавиатуру и экран строками",
     "Чтобы не подключать <iostream>",
     "Чтобы запустить два интерпретатора сразу"
    ],
    "a": 1,
    "e": "В тест передают std::istringstream и std::ostringstream и сравнивают результат."
   }
  ]
 },
 {
  "id": "cpp-7-3",
  "body": "## Как проходит собеседование\nВы прошли курс от первой программы до своего проекта. Осталось показать знания другим. Обычно путь к работе разработчика C++ состоит из нескольких встреч:\n- короткий разговор об опыте и ожиданиях;\n- вопросы по языку и памяти;\n- задачи: написать код и оценить его сложность;\n- для опытных — проектирование системы;\n- разговор с командой.\n\nПроверяют не только ответ, но и ход мысли. Говорите вслух, уточняйте условие, начинайте с простого решения и называйте его сложность. Фраза «не знаю, но проверил бы так» лучше уверенной выдумки.\n\n## Частые вопросы\n**Чем указатель отличается от ссылки?** Ссылка — второе имя объекта: она всегда к чему-то привязана и не меняет цель. Указатель хранит адрес, может быть `nullptr` и может показывать на другой объект.\n\n**Чем стек отличается от кучи?** Стек быстрый и небольшой, переменные исчезают сами в конце блока. Куча большая, но выделение дороже, и у памяти должен быть владелец.\n\n**Что такое RAII?** Ресурс берут в конструкторе и отдают в деструкторе. Поэтому он освободится при любом выходе, в том числе при исключении.\n\n**Правила нуля, трёх и пяти?** Если класс сам управляет ресурсом, пишут все пять: деструктор, два конструктора и два присваивания, копирующие и перемещающие. Лучше этого избежать: держать ресурс в векторе или умном указателе и не писать ничего.\n\n**Зачем виртуальный деструктор?** Если удалить объект наследника через указатель на базовый класс без него, поведение не определено. Посмотрите на правильный порядок:\n```cpp\n#include <iostream>\n#include <memory>\n\nstruct Base {\n    Base() { std::cout << \"Base \"; }\n    virtual ~Base() { std::cout << \"~Base \"; }\n};\n\nstruct Derived : Base {\n    Derived() { std::cout << \"Derived \"; }\n    ~Derived() override { std::cout << \"~Derived \"; }\n};\n\nint main() {\n    std::unique_ptr<Base> p = std::make_unique<Derived>();\n    p.reset();\n    std::cout << \"\\n\"; // Base Derived ~Derived ~Base\n}\n```\nСоздание идёт от базы к наследнику, разрушение — в обратном порядке. Поля создаются после базы, но до тела конструктора самого класса, а разрушаются после тела его деструктора.\n\n**Как работает виртуальный вызов?** Обычно объект хранит скрытый указатель на таблицу функций своего класса. По ней программа при запуске находит нужную функцию.\n\n**Что делает `std::move`?** Сам ничего не перемещает. Он лишь разрешает забрать содержимое, а работу делает перемещающий конструктор или присваивание.\n\n**Какая сложность у операций?** `push_back` — в среднем O(1), вставка в начало вектора — O(n), поиск в `map` — O(log n), в `unordered_map` — в среднем O(1), а в худшем случае O(n).\n\n**Чем `shared_ptr` отличается от `unique_ptr`?** У `unique_ptr` один владелец и нет лишних расходов. `shared_ptr` ведёт счётчик владельцев, а циклы из них приводят к утечке, её разрывает `weak_ptr`.\n\n## Типичные ловушки\nНа собеседовании любят показать короткий код и спросить, что в нём не так. Вот популярные примеры.\n\n**Беззнаковые числа.** У `size_t` нет отрицательных значений:\n```cpp\nstd::vector<int> v;\nstd::cout << std::boolalpha << (v.size() - 1 > 100) << \"\\n\"; // true\nstd::cout << std::ssize(v) - 1 << \"\\n\";                      // -1\n```\nВместо −1 получается огромное число. По той же причине цикл `for (std::size_t i = n - 1; i >= 0; i--)` никогда не закончится. Функция `std::ssize` возвращает размер со знаком.\n\n**Копия вместо ссылки.** Слово `auto` отбрасывает ссылку:\n```cpp\nstd::vector<int> v = {1, 2};\nint& first = v[0];\nauto copy = first;   // новая переменная\ncopy = 50;\nauto& ref = v[1];    // настоящая ссылка\nref = 70;\nstd::cout << v[0] << \" \" << v[1] << \"\\n\"; // 1 70\n```\n**Порядок инициализации.** Поля создаются в порядке **объявления в классе**, а не в порядке списка инициализации:\n```text\nclass Range {\n    int length_;                 // создаётся первым\n    int start_;\npublic:\n    Range(int a, int b) : start_(a), length_(b - start_) {}  // start_ ещё мусор\n};\n```\n**Удаление в цикле.** После `v.erase(v.begin() + i)` следующий элемент встаёт на место i, а `i++` его пропускает. Используйте `std::erase_if`.\n\n**Сравнение текста.** Выражение `\"ab\" == \"ab\"` сравнивает адреса, а не буквы. Хотя бы одна сторона должна быть `std::string` или `std::string_view`.\n\n**Висячий string_view.** Он не владеет текстом. `std::string_view s = std::string(\"временная\");` показывает на уже удалённую строку.\n\n**Неопределённое поведение.** Не говорите «программа напечатает мусор». Правильный ответ: стандарт не обещает вообще ничего, даже если сейчас всё работает.\n\n## Чтение чужого кода\nРазработчик читает код гораздо чаще, чем пишет. Большой проект не читают подряд, как книгу. Действуйте так:\n- прочитайте README и соберите проект, запустите тесты;\n- найдите `main` и проследите **один** сценарий от начала до конца;\n- посмотрите на заголовки: они показывают устройство без подробностей;\n- поставьте точку останова и выполните `backtrace` — увидите, кто кого вызывает;\n- спросите историю: `git log -p файл` и `git blame файл` подскажут, зачем появилась строка;\n- проверьте догадку: измените мелочь и посмотрите, какой тест упал.\n\nПопробуйте понять функцию без комментариев:\n```cpp\n#include <iostream>\n#include <vector>\n\nint f(const std::vector<int>& a, int x) {\n    int l = 0, r = std::ssize(a);\n    while (l < r) {\n        int m = l + (r - l) / 2;\n        if (a[m] < x) l = m + 1; else r = m;\n    }\n    return l;\n}\n\nint main() {\n    std::vector<int> a = {2, 4, 4, 9};\n    std::cout << f(a, 4) << \" \" << f(a, 5) << \" \" << f(a, 10) << \"\\n\"; // 1 3 4\n}\n```\nОтрезок каждый раз делится пополам — значит, двоичный поиск. Остаётся первый элемент, который **не меньше** x. Это собственный `std::lower_bound`. Хороший первый шаг — дать функции честное имя.\n\n## Code review\n**Code review** — проверка изменений коллегой до того, как они попадут в общий код. Что смотреть, от важного к мелкому:\n- решает ли код задачу, что будет на границах и при ошибке;\n- кто владеет памятью, нет ли висячих ссылок, безопасны ли потоки;\n- есть ли тесты;\n- понятны ли имена, не слишком ли длинные функции;\n- нет ли лишних копий.\n\nОтступы и пробелы пусть проверяет `clang-format`, на них жалко времени человека.\n\nГоворите о коде, а не об авторе, и объясняйте причину. Плохо: «Ты опять написал ерунду». Хорошо: «Если список пуст, `back()` здесь — неопределённое поведение. Может, проверить `empty()` в начале?». Отмечайте и удачные места.\n\nКогда проверяют вас, не защищайтесь, а уточняйте. Присылайте небольшие изменения: сто строк проверят внимательно, две тысячи — по диагонали.\n\n## Направления: игры, системы, embedded, финансы\nC++ живёт там, где важны скорость и контроль:\n- **игры**: Unreal Engine, графика, физика. На кадр при 60 кадрах в секунду есть около 16 мс. Учите линейную алгебру и работу с кэшем;\n- **системы**: браузеры, базы данных, компиляторы, операционные системы. Учите Linux, сети, многопоточность;\n- **embedded**: приборы, автомобили, роботы. Памяти мало, кучу часто не используют совсем, исключения отключают. Учите C, микроконтроллеры, чтение схем;\n- **финансы**: биржевые системы, где считают микросекунды. Учите сети, алгоритмы, устройство процессора;\n- **вычисления**: научные программы, обработка изображений, ядра библиотек машинного обучения. Учите математику и программирование видеокарт.\n\nВыбирать навсегда не нужно. Возьмите то, что интересно, и сделайте в этой области маленький проект.\n\n## План развития\nПримерный план на первые полгода:\n- **месяцы 1–2**: расширьте мини-банк. Разнесите по файлам, соберите через CMake, напишите тесты, включите санитайзеры и CI;\n- **месяцы 3–4**: свой проект в выбранном направлении: игра «змейка» на SDL, сетевой чат на Asio, хранилище ключей и значений;\n- **месяц 5**: алгоритмы, по одной-две задачи в день;\n- **месяц 6**: маленькое исправление в открытом проекте и первые собеседования.\n\nЧто читать: cppreference.com — справочник на каждый день, C++ Core Guidelines — советы, книги Скотта Мейерса «Эффективный и современный C++» и Бьёрна Страуструпа «Язык программирования C++». Полезны доклады конференции CppCon.\n\nПокажите работу: репозиторий с понятным README, примером запуска и тестами говорит больше, чем список слов в резюме. Два законченных проекта лучше десяти брошенных.\n\nЧтобы знания не исчезали, повторяйте тему через день, через три дня, через неделю и через три недели.\n\n## Итоги\n- На собеседовании рассуждайте вслух и называйте сложность.\n- Знайте ответы о памяти, RAII, виртуальных функциях и контейнерах.\n- Помните о беззнаковых числах, копиях `auto` и висячих ссылках.\n- Чужой код изучают по одному сценарию, с отладчиком и историей.\n- В review говорят о коде и объясняют причину.\n- Выберите направление, сделайте проект и покажите его.\n\nПоздравляем! Вы дошли до конца курса C++. Дальше лучший учитель — собственный проект.",
  "tasks": [
   {
    "q": "Программа падает на пустом списке и не может закончить обратный обход. Виноваты беззнаковые числа. Исправьте обе ошибки.\n\n\nВходные данные:\nЦелые числа через пробел до конца ввода (от 0 до 1000 чисел, от -1000 до 1000). Ввод может быть пустым.\n\n\nВыходные данные:\nВ первой строке «Назад: » и числа в обратном порядке через пробел или слово «пусто». Во второй «Ростов: K» — сколько раз следующее число больше предыдущего.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> v;\n    int x = 0;\n    while (std::cin >> x) {\n        v.push_back(x);\n    }\n    std::cout << \"Назад:\";\n    for (std::size_t i = v.size() - 1; i >= 0; i--) {\n        std::cout << \" \" << v.at(i);\n    }\n    std::cout << \"\\n\";\n    int rises = 0;\n    for (std::size_t i = 0; i < v.size() - 1; i++) {\n        if (v.at(i + 1) > v.at(i)) {\n            rises++;\n        }\n    }\n    std::cout << \"Ростов: \" << rises << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> v;\n    int x = 0;\n    while (std::cin >> x) {\n        v.push_back(x);\n    }\n    std::cout << \"Назад:\";\n    if (v.empty()) {\n        std::cout << \" пусто\";\n    }\n    for (std::size_t i = v.size(); i > 0; i--) {\n        std::cout << \" \" << v[i - 1];\n    }\n    std::cout << \"\\n\";\n    int rises = 0;\n    for (std::size_t i = 1; i < v.size(); i++) {\n        if (v[i] > v[i - 1]) {\n            rises++;\n        }\n    }\n    std::cout << \"Ростов: \" << rises << \"\\n\";\n}",
    "method": "Условие i >= 0 для беззнакового числа верно всегда. Поэтому ведём i от размера до единицы и берём элемент i - 1. Во втором цикле начинаем с единицы и смотрим назад: вычитать из размера ничего не нужно, и пустой вектор не опасен.",
    "tests": [
     {
      "input": "1 5 3 4",
      "expected": "Назад: 4 3 5 1\nРостов: 2"
     },
     {
      "input": "",
      "expected": "Назад: пусто\nРостов: 0"
     },
     {
      "input": "7",
      "expected": "Назад: 7\nРостов: 0"
     }
    ]
   },
   {
    "q": "Популярный вопрос: что напечатает программа?\n\nstruct Log {\n    std::string name;\n    Log(std::string n) : name(n) { std::cout << \"+\" << name << \" \"; }\n    ~Log() { std::cout << \"-\" << name << \" \"; }\n};\nstruct Base {\n    Log a{\"A\"};\n    virtual ~Base() { std::cout << \"~Base \"; }\n};\nstruct Derived : Base {\n    Log b{\"B\"};\n    ~Derived() override { std::cout << \"~Derived \"; }\n};\nint main() {\n    std::unique_ptr<Base> p = std::make_unique<Derived>();\n    std::cout << \"работа \";\n}\n\nЧто нужно написать:\nОдну строку — вывод программы, слова через пробел.",
    "lang": "text",
    "starter": "",
    "solution": "+A +B работа ~Derived -B ~Base -A",
    "method": "Сначала создаётся база вместе со своим полем A, потом поле B. При разрушении всё наоборот: тело деструктора Derived, его поле B, тело деструктора Base, его поле A. Деструктор виртуальный, поэтому разрушение начинается с наследника, хотя указатель имеет тип Base.",
    "tests": [
     {
      "check": "/^\\s*\\+a\\s+\\+b\\s+работа\\s+~/i.test(code) && code.trim().split(/\\s+/).length === 7",
      "label": "Порядок создания верный"
     },
     {
      "check": "/работа\\s+~derived\\s+-b\\s/i.test(code)",
      "label": "Сначала разрушается наследник и его поле"
     },
     {
      "check": "/\\s-b\\s+~base\\s+-a\\s*$/i.test(code)",
      "label": "Затем база и её поле"
     }
    ]
   },
   {
    "q": "Функция должна удалить все числа меньше границы, но иногда пропускает соседние. Найдите причину и исправьте. Порядок остальных чисел должен сохраниться.\n\n\nВходные данные:\nВ первой строке целое число — граница (от -1000 до 1000). Во второй целые числа через пробел до конца ввода (от 1 до 10000 чисел, от -1000 до 1000).\n\n\nВыходные данные:\nВ первой строке оставшиеся числа через пробел или слово «пусто». Во второй «Удалено: K».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <vector>\n\nint removeSmall(std::vector<int>& v, int limit) {\n    int removed = 0;\n    for (std::size_t i = 0; i < v.size(); i++) {\n        if (v[i] < limit) {\n            v.erase(v.begin() + i);\n            removed++;\n        }\n    }\n    return removed;\n}\n\nint main() {\n    int limit = 0, x = 0;\n    std::cin >> limit;\n    std::vector<int> v;\n    while (std::cin >> x) {\n        v.push_back(x);\n    }\n    int removed = removeSmall(v, limit);\n    if (v.empty()) {\n        std::cout << \"пусто\";\n    }\n    for (std::size_t i = 0; i < v.size(); i++) {\n        std::cout << (i > 0 ? \" \" : \"\") << v[i];\n    }\n    std::cout << \"\\nУдалено: \" << removed << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <vector>\n\nint removeSmall(std::vector<int>& v, int limit) {\n    return std::erase_if(v, [limit](int x) { return x < limit; });\n}\n\nint main() {\n    int limit = 0, x = 0;\n    std::cin >> limit;\n    std::vector<int> v;\n    while (std::cin >> x) {\n        v.push_back(x);\n    }\n    int removed = removeSmall(v, limit);\n    if (v.empty()) {\n        std::cout << \"пусто\";\n    }\n    for (std::size_t i = 0; i < v.size(); i++) {\n        std::cout << (i > 0 ? \" \" : \"\") << v[i];\n    }\n    std::cout << \"\\nУдалено: \" << removed << \"\\n\";\n}",
    "method": "После удаления следующий элемент занимает место i, а цикл сразу идёт к i + 1. Функция erase_if решает это и возвращает количество удалённых. Она ещё и быстрее: каждый элемент сдвигается один раз, а не при каждом удалении.",
    "tests": [
     {
      "input": "5\n1 2 7 3 9",
      "expected": "7 9\nУдалено: 3"
     },
     {
      "input": "10\n1 2 3",
      "expected": "пусто\nУдалено: 3"
     },
     {
      "input": "0\n5 0 -1 4",
      "expected": "5 0 4\nУдалено: 1"
     }
    ]
   },
   {
    "q": "Классика собеседований: объедините пересекающиеся отрезки времени. Отрезки, которые только касаются концами, тоже объединяются.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100000). Дальше n строк: начало и конец отрезка (целые от 0 до 1000000000, начало не больше конца), порядок любой.\n\n\nВыходные данные:\nОтрезки после объединения по возрастанию начала, каждый на своей строке: два числа через пробел. В последней строке «Всего: S» — общая длина.",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <utility>\n#include <vector>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<std::pair<int, int>> parts(n);\n    for (auto& [from, to] : parts) {\n        std::cin >> from >> to;\n    }\n    std::sort(parts.begin(), parts.end());\n    std::vector<std::pair<int, int>> merged;\n    for (const auto& part : parts) {\n        if (!merged.empty() && part.first <= merged.back().second) {\n            merged.back().second = std::max(merged.back().second, part.second);\n        } else {\n            merged.push_back(part);\n        }\n    }\n    int total = 0;\n    for (const auto& [from, to] : merged) {\n        std::cout << from << \" \" << to << \"\\n\";\n        total += to - from;\n    }\n    std::cout << \"Всего: \" << total << \"\\n\";\n}",
    "method": "После сортировки по началу пересекаться можно только с последним готовым отрезком. Конец берём как наибольший из двух: новый отрезок может целиком лежать внутри старого, это частая ошибка. Сложность O(n log n) из-за сортировки, её обязательно назовите вслух.",
    "tests": [
     {
      "input": "4\n8 10\n1 3\n2 6\n15 18",
      "expected": "1 6\n8 10\n15 18\nВсего: 10"
     },
     {
      "input": "3\n1 10\n2 3\n10 12",
      "expected": "1 12\nВсего: 11"
     },
     {
      "input": "1\n5 5",
      "expected": "5 5\nВсего: 0"
     }
    ]
   },
   {
    "q": "Напишите робота-рецензента, который проверяет строки кода. Он ищет в строке куски текста и печатает замечания:\n«using namespace» — «пишите std:: явно»;\n« new » (с пробелами) — «используйте контейнер или умный указатель»;\n«endl» — «замените на \\n»;\n«catch (...)» — «не прячьте ошибку».\nСтроки, которые начинаются с // (возможно, после пробелов), он пропускает.\n\n\nВходные данные:\nСтроки кода до конца ввода (от 1 до 1000).\n\n\nВыходные данные:\nДля каждого замечания «Строка N: текст», номера с 1. Если в строке несколько замечаний, выводите их в порядке из условия. В последней строке «Замечаний: K» или «Одобрено», если их нет.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <utility>\n#include <vector>\n\nint main() {\n    const std::vector<std::pair<std::string, std::string>> rules = {\n        {\"using namespace\", \"пишите std:: явно\"},\n        {\" new \", \"используйте контейнер или умный указатель\"},\n        {\"endl\", \"замените на \\\\n\"},\n        {\"catch (...)\", \"не прячьте ошибку\"}};\n}",
    "solution": "#include <iostream>\n#include <string>\n#include <utility>\n#include <vector>\n\nint main() {\n    const std::vector<std::pair<std::string, std::string>> rules = {\n        {\"using namespace\", \"пишите std:: явно\"},\n        {\" new \", \"используйте контейнер или умный указатель\"},\n        {\"endl\", \"замените на \\\\n\"},\n        {\"catch (...)\", \"не прячьте ошибку\"}};\n    std::string line;\n    int number = 0, count = 0;\n    while (std::getline(std::cin, line)) {\n        number++;\n        std::size_t start = line.find_first_not_of(' ');\n        if (start != std::string::npos && line.compare(start, 2, \"//\") == 0) {\n            continue;\n        }\n        for (const auto& [part, advice] : rules) {\n            if (line.contains(part)) {\n                std::cout << \"Строка \" << number << \": \" << advice << \"\\n\";\n                count++;\n            }\n        }\n    }\n    if (count == 0) {\n        std::cout << \"Одобрено\\n\";\n    } else {\n        std::cout << \"Замечаний: \" << count << \"\\n\";\n    }\n}",
    "method": "Правила лежат в таблице, и новое добавляется одной строкой. Метод find_first_not_of находит первый символ, который не равен пробелу, а compare сравнивает часть строки. Чтобы напечатать обратную косую черту, в коде пишут две. Настоящие анализаторы разбирают язык целиком, поэтому не путают слово в тексте с командой.",
    "tests": [
     {
      "input": "#include <iostream>\nusing namespace std;\nint* p = new int(5);",
      "expected": "Строка 2: пишите std:: явно\nСтрока 3: используйте контейнер или умный указатель\nЗамечаний: 2"
     },
     {
      "input": "int main() {\n    // using namespace std;\n    std::cout << \"ok\\n\";\n}",
      "expected": "Одобрено"
     },
     {
      "input": "auto p = new int(1); std::cout << *p << std::endl;\n} catch (...) { }",
      "expected": "Строка 1: используйте контейнер или умный указатель\nСтрока 1: замените на \\n\nСтрока 2: не прячьте ошибку\nЗамечаний: 3"
     }
    ]
   },
   {
    "q": "Составьте план занятий на день. Каждый день изучается одна новая тема: в день 1 первая, в день 2 вторая и так далее, пока темы не кончатся. Каждую тему повторяют через 1, 3, 7 и 21 день после изучения.\n\n\nВходные данные:\nВ первой строке два целых числа: количество тем n (от 1 до 100) и номер дня D (от 1 до 200). Во второй n слов через пробел — названия тем.\n\n\nВыходные данные:\nДве строки: «Новая: X» или «Новая: нет» и «Повторить: …» — темы через пробел в порядке их изучения или слово «нет».",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <array>\n#include <iostream>\n#include <string>\n#include <vector>\n\nint main() {\n    int n = 0, day = 0;\n    std::cin >> n >> day;\n    std::vector<std::string> topics(n);\n    for (auto& topic : topics) {\n        std::cin >> topic;\n    }\n    const std::array<int, 4> pauses = {21, 7, 3, 1};\n    std::string repeat;\n    for (int pause : pauses) {\n        int learned = day - pause;\n        if (learned >= 1 && learned <= n) {\n            repeat += \" \" + topics[learned - 1];\n        }\n    }\n    std::cout << \"Новая: \" << (day <= n ? topics[day - 1] : \"нет\") << \"\\n\";\n    std::cout << \"Повторить:\" << (repeat.empty() ? \" нет\" : repeat) << \"\\n\";\n}",
    "method": "Сегодня повторяют то, что изучили ровно 1, 3, 7 или 21 день назад, поэтому перебираем паузы, а не темы. Если идти от большой паузы к маленькой, темы сами встают в порядке изучения. Номер дня проверяем с двух сторон.",
    "tests": [
     {
      "input": "5 4\nтипы циклы функции векторы ссылки",
      "expected": "Новая: векторы\nПовторить: типы функции"
     },
     {
      "input": "2 1\na b",
      "expected": "Новая: a\nПовторить: нет"
     },
     {
      "input": "3 8\nx y z",
      "expected": "Новая: нет\nПовторить: x"
     }
    ]
   },
   {
    "q": "Задача из embedded: кольцевой буфер на 4 числа без выделения памяти в куче. Если буфер полон, новое число заменяет самое старое. Напишите шаблон класса RingBuffer с типом и размером в параметрах, данные храните в std::array.\n\n\nВходные данные:\nОт 1 до 10000 строк до конца ввода: «push X» (X от -1000000 до 1000000) или «pop».\n\n\nВыходные данные:\nДля каждого pop строка с самым старым числом, которое при этом удаляется, или «пусто». После всех команд строка «Осталось: » и числа от старых к новым через пробел или слово «нет», затем «Потеряно: K» — сколько чисел было заменено.",
    "lang": "cpp",
    "starter": "#include <array>\n#include <iostream>\n#include <optional>\n#include <string>\n\ntemplate <typename T, std::size_t N>\nclass RingBuffer {\npublic:\n    void push(const T& value) {\n        // добавьте число, при необходимости замените старое\n    }\n    std::optional<T> pop() {\n        return std::nullopt;\n    }\nprivate:\n    std::array<T, N> data_{};\n    std::size_t first_ = 0; // индекс самого старого\n    std::size_t size_ = 0;\n};",
    "solution": "#include <array>\n#include <iostream>\n#include <optional>\n#include <string>\n\ntemplate <typename T, std::size_t N>\nclass RingBuffer {\npublic:\n    void push(const T& value) {\n        data_[(first_ + size_) % N] = value;\n        if (size_ == N) {\n            first_ = (first_ + 1) % N;\n            lost_++;\n        } else {\n            size_++;\n        }\n    }\n    std::optional<T> pop() {\n        if (size_ == 0) {\n            return std::nullopt;\n        }\n        T value = data_[first_];\n        first_ = (first_ + 1) % N;\n        size_--;\n        return value;\n    }\n    int lost() const { return lost_; }\nprivate:\n    std::array<T, N> data_{};\n    std::size_t first_ = 0;\n    std::size_t size_ = 0;\n    int lost_ = 0;\n};\n\nint main() {\n    RingBuffer<int, 4> buffer;\n    std::string command;\n    while (std::cin >> command) {\n        if (command == \"push\") {\n            int x = 0;\n            std::cin >> x;\n            buffer.push(x);\n        } else if (auto value = buffer.pop()) {\n            std::cout << *value << \"\\n\";\n        } else {\n            std::cout << \"пусто\\n\";\n        }\n    }\n    std::string rest;\n    while (auto value = buffer.pop()) {\n        rest += \" \" + std::to_string(*value);\n    }\n    std::cout << \"Осталось:\" << (rest.empty() ? \" нет\" : rest) << \"\\n\";\n    std::cout << \"Потеряно: \" << buffer.lost() << \"\\n\";\n}",
    "method": "Место для нового числа — first + size по кругу. В полном буфере это как раз самый старый элемент, поэтому начало сдвигается на один. Элементы никогда не переносятся, каждая операция занимает одинаковое время. Это важно в приборах, где данные приходят по расписанию.",
    "tests": [
     {
      "input": "push 1\npush 2\npush 3\npush 4\npush 5\npop",
      "expected": "2\nОсталось: 3 4 5\nПотеряно: 1"
     },
     {
      "input": "pop\npush 7\npop\npop",
      "expected": "пусто\n7\nпусто\nОсталось: нет\nПотеряно: 0"
     },
     {
      "input": "push 1\npop\npush 2\npush 3\npush 4\npush 5\npush 6\npush 7",
      "expected": "1\nОсталось: 4 5 6 7\nПотеряно: 2"
     }
    ]
   },
   {
    "q": "Напишите свой SharedPtr со счётчиком владельцев. Нужны копирование, перемещение, оба присваивания, reset, useCount и деструктор. Функцию main и структуру Item не меняйте.\n\n\nВходные данные:\nОт 1 до 1000 строк до конца ввода, номера ячеек от 0 до 4. Команды: «new i x» — новый объект с числом x в ячейке i; «copy i j» — ячейка j становится копией ячейки i; «move i j» — содержимое ячейки i перемещается в j (i и j разные); «reset i» — очистить ячейку; «count i» — напечатать число владельцев.\n\n\nВыходные данные:\nОтветы на команды count (для пустой ячейки 0) и строки «удалён x», когда объект уничтожается. После всех команд — «Живых: K», затем ячейки очищаются по порядку.",
    "lang": "cpp",
    "starter": "#include <array>\n#include <iostream>\n#include <string>\n#include <utility>\n\nstruct Item {\n    int value;\n    static inline int alive = 0;\n    explicit Item(int v) : value(v) { alive++; }\n    ~Item() { alive--; std::cout << \"удалён \" << value << \"\\n\"; }\n};\n\ntemplate <typename T>\nclass SharedPtr {\npublic:\n    SharedPtr() = default;\n    explicit SharedPtr(T* object) : object_(object), count_(new int(1)) {}\n    // копирование, перемещение, присваивания, деструктор\n    void reset() {}\n    int useCount() const { return count_ ? *count_ : 0; }\nprivate:\n    T* object_ = nullptr;\n    int* count_ = nullptr;\n};\n\nint main() {\n    std::array<SharedPtr<Item>, 5> slots;\n    std::string command;\n    int i = 0, x = 0;\n    while (std::cin >> command >> i) {\n        if (command == \"new\") {\n            std::cin >> x;\n            slots[i] = SharedPtr<Item>(new Item(x));\n        } else if (command == \"copy\") {\n            std::cin >> x;\n            slots[x] = slots[i];\n        } else if (command == \"move\") {\n            std::cin >> x;\n            slots[x] = std::move(slots[i]);\n        } else if (command == \"reset\") {\n            slots[i].reset();\n        } else {\n            std::cout << slots[i].useCount() << \"\\n\";\n        }\n    }\n    std::cout << \"Живых: \" << Item::alive << \"\\n\";\n    for (auto& slot : slots) {\n        slot.reset();\n    }\n}",
    "solution": "#include <array>\n#include <iostream>\n#include <string>\n#include <utility>\n\nstruct Item {\n    int value;\n    static inline int alive = 0;\n    explicit Item(int v) : value(v) { alive++; }\n    ~Item() { alive--; std::cout << \"удалён \" << value << \"\\n\"; }\n};\n\ntemplate <typename T>\nclass SharedPtr {\npublic:\n    SharedPtr() = default;\n    explicit SharedPtr(T* object) : object_(object), count_(new int(1)) {}\n    SharedPtr(const SharedPtr& other) : object_(other.object_), count_(other.count_) {\n        if (count_) {\n            ++*count_;\n        }\n    }\n    SharedPtr(SharedPtr&& other) noexcept\n        : object_(std::exchange(other.object_, nullptr)),\n          count_(std::exchange(other.count_, nullptr)) {}\n    SharedPtr& operator=(SharedPtr other) noexcept {\n        std::swap(object_, other.object_);\n        std::swap(count_, other.count_);\n        return *this;\n    }\n    ~SharedPtr() { reset(); }\n    void reset() {\n        if (count_ && --*count_ == 0) {\n            delete object_;\n            delete count_;\n        }\n        object_ = nullptr;\n        count_ = nullptr;\n    }\n    int useCount() const { return count_ ? *count_ : 0; }\nprivate:\n    T* object_ = nullptr;\n    int* count_ = nullptr;\n};\n\nint main() {\n    std::array<SharedPtr<Item>, 5> slots;\n    std::string command;\n    int i = 0, x = 0;\n    while (std::cin >> command >> i) {\n        if (command == \"new\") {\n            std::cin >> x;\n            slots[i] = SharedPtr<Item>(new Item(x));\n        } else if (command == \"copy\") {\n            std::cin >> x;\n            slots[x] = slots[i];\n        } else if (command == \"move\") {\n            std::cin >> x;\n            slots[x] = std::move(slots[i]);\n        } else if (command == \"reset\") {\n            slots[i].reset();\n        } else {\n            std::cout << slots[i].useCount() << \"\\n\";\n        }\n    }\n    std::cout << \"Живых: \" << Item::alive << \"\\n\";\n    for (auto& slot : slots) {\n        slot.reset();\n    }\n}",
    "method": "Счётчик лежит в куче, потому что он общий для всех копий. Присваивание принимает параметр по значению: он создаётся копированием или перемещением, затем меняется содержимым с текущим объектом, а старое удаляет деструктор параметра. Так одна функция заменяет два присваивания и безопасна для copy i i. Два отдельных оператора тоже верны, но тогда проверьте присваивание самому себе.",
    "tests": [
     {
      "input": "new 0 5\ncopy 0 1\ncount 0\nreset 0\ncount 1\nreset 1",
      "expected": "2\n1\nудалён 5\nЖивых: 0"
     },
     {
      "input": "new 0 1\nnew 1 2\nmove 0 1\ncount 0\ncopy 1 1\ncount 1",
      "expected": "удалён 2\n0\n1\nЖивых: 1\nудалён 1"
     },
     {
      "input": "new 2 7\nnew 2 8\ncopy 4 2\ncount 2\nnew 3 9\ncopy 3 0",
      "expected": "удалён 7\nудалён 8\n0\nЖивых: 1\nудалён 9"
     }
    ]
   },
   {
    "q": "LRU-кэш — один из самых частых вопросов. Он хранит не больше C пар «ключ — значение». Если места нет, удаляется ключ, который дольше всех не использовали. Обе операции должны работать за O(1): список хранит порядок, словарь — итераторы на элементы списка.\n\n\nВходные данные:\nВ первой строке целое число C (от 1 до 1000). Дальше до конца ввода команды «put K V» (записать или обновить) и «get K». Числа от 0 до 1000000, команд не больше 100000.\n\n\nВыходные данные:\nДля каждого get — значение или -1. В последней строке «Ключи: » и ключи через пробел от недавно использованного к давнему или слово «нет». Команды put и удачный get считаются использованием.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <list>\n#include <string>\n#include <unordered_map>\n#include <utility>\n\nclass LruCache {\npublic:\n    explicit LruCache(std::size_t capacity) : capacity_(capacity) {}\n    int get(int key) {\n        return -1;\n    }\n    void put(int key, int value) {\n    }\nprivate:\n    using Pair = std::pair<int, int>;\n    std::size_t capacity_;\n    std::list<Pair> order_;                                  // спереди самый свежий\n    std::unordered_map<int, std::list<Pair>::iterator> index_;\n};",
    "solution": "#include <iostream>\n#include <list>\n#include <string>\n#include <unordered_map>\n#include <utility>\n\nclass LruCache {\npublic:\n    explicit LruCache(std::size_t capacity) : capacity_(capacity) {}\n    int get(int key) {\n        auto it = index_.find(key);\n        if (it == index_.end()) {\n            return -1;\n        }\n        int value = it->second->second;\n        put(key, value);\n        return value;\n    }\n    void put(int key, int value) {\n        auto it = index_.find(key);\n        if (it != index_.end()) {\n            order_.erase(it->second);\n        } else if (order_.size() == capacity_) {\n            index_.erase(order_.back().first);\n            order_.pop_back();\n        }\n        order_.push_front({key, value});\n        index_[key] = order_.begin();\n    }\n    void print() const {\n        std::cout << \"Ключи:\";\n        if (order_.empty()) {\n            std::cout << \" нет\";\n        }\n        for (const auto& [key, value] : order_) {\n            std::cout << \" \" << key;\n        }\n        std::cout << \"\\n\";\n    }\nprivate:\n    using Pair = std::pair<int, int>;\n    std::size_t capacity_;\n    std::list<Pair> order_;\n    std::unordered_map<int, std::list<Pair>::iterator> index_;\n};\n\nint main() {\n    std::size_t capacity = 0;\n    std::cin >> capacity;\n    LruCache cache(capacity);\n    std::string command;\n    while (std::cin >> command) {\n        int key = 0, value = 0;\n        std::cin >> key;\n        if (command == \"put\") {\n            std::cin >> value;\n            cache.put(key, value);\n        } else {\n            std::cout << cache.get(key) << \"\\n\";\n        }\n    }\n    cache.print();\n}",
    "method": "Один контейнер не справится: словарь не помнит порядок, а список долго ищет. Итераторы std::list остаются верными при удалении других элементов, поэтому их можно хранить в словаре, с вектором так не выйдет. Вместо удаления и вставки элемент можно перенести вперёд методом splice, это ещё быстрее.",
    "tests": [
     {
      "input": "2\nput 1 10\nput 2 20\nget 1\nput 3 30\nget 2\nget 3",
      "expected": "10\n-1\n30\nКлючи: 3 1"
     },
     {
      "input": "1\nget 5",
      "expected": "-1\nКлючи: нет"
     },
     {
      "input": "2\nput 1 1\nput 2 2\nput 1 5\nput 3 3\nget 1\nget 2",
      "expected": "5\n-1\nКлючи: 1 3"
     }
    ]
   },
   {
    "q": "Задача из финансов: биржевой стакан. Новая заявка на покупку сначала сводится с самыми дешёвыми продажами, цена которых не выше её цены. Заявка на продажу сводится с самыми дорогими покупками, цена которых не ниже её цены. Сделка идёт по цене заявки, которая уже стояла. При равной цене раньше исполняется та, что пришла раньше. Остаток новой заявки встаёт в стакан.\n\n\nВходные данные:\nОт 1 до 10000 строк до конца ввода: «buy цена количество» или «sell цена количество», числа целые от 1 до 1000000.\n\n\nВыходные данные:\nДля каждой сделки строка «Сделка: Q по P», где Q — количество. В конце две строки: «Покупка: P x Q» с лучшей (самой высокой) ценой и общим количеством по ней и «Продажа: P x Q» с самой низкой ценой. Если заявок нет, вместо «P x Q» пишите «нет».",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <algorithm>\n#include <functional>\n#include <iostream>\n#include <map>\n#include <numeric>\n#include <deque>\n#include <string>\n\ntemplate <typename Side, typename Fits>\nint match(Side& side, int quantity, Fits fits) {\n    while (quantity > 0 && !side.empty() && fits(side.begin()->first)) {\n        auto best = side.begin();\n        int& resting = best->second.front();\n        int traded = std::min(quantity, resting);\n        std::cout << \"Сделка: \" << traded << \" по \" << best->first << \"\\n\";\n        quantity -= traded;\n        resting -= traded;\n        if (resting == 0) {\n            best->second.pop_front();\n            if (best->second.empty()) {\n                side.erase(best);\n            }\n        }\n    }\n    return quantity;\n}\n\ntemplate <typename Side>\nvoid printBest(const std::string& title, const Side& side) {\n    std::cout << title << \": \";\n    if (side.empty()) {\n        std::cout << \"нет\\n\";\n        return;\n    }\n    const auto& [price, orders] = *side.begin();\n    std::cout << price << \" x \" << std::accumulate(orders.begin(), orders.end(), 0LL) << \"\\n\";\n}\n\nint main() {\n    std::map<int, std::deque<int>, std::greater<>> buys;\n    std::map<int, std::deque<int>> sells;\n    std::string type;\n    int price = 0, quantity = 0;\n    while (std::cin >> type >> price >> quantity) {\n        if (type == \"buy\") {\n            quantity = match(sells, quantity, [price](int p) { return p <= price; });\n            if (quantity > 0) {\n                buys[price].push_back(quantity);\n            }\n        } else {\n            quantity = match(buys, quantity, [price](int p) { return p >= price; });\n            if (quantity > 0) {\n                sells[price].push_back(quantity);\n            }\n        }\n    }\n    printBest(\"Покупка\", buys);\n    printBest(\"Продажа\", sells);\n}",
    "method": "Каждая сторона — словарь «цена → очередь количеств». У покупок порядок обратный, поэтому лучшая цена у обеих сторон стоит первой, и один шаблон подходит обеим. Ссылка на первую заявку действует, пока её не удалили. Пустую цену сразу убираем из словаря, иначе begin() покажет на пустую очередь.",
    "tests": [
     {
      "input": "sell 105 10\nsell 100 5\nbuy 103 8\nsell 102 1",
      "expected": "Сделка: 5 по 100\nСделка: 1 по 103\nПокупка: 103 x 2\nПродажа: 105 x 10"
     },
     {
      "input": "buy 10 2\nbuy 10 3\nsell 9 4",
      "expected": "Сделка: 2 по 10\nСделка: 2 по 10\nПокупка: 10 x 1\nПродажа: нет"
     },
     {
      "input": "buy 7 5\nbuy 7 6",
      "expected": "Покупка: 7 x 11\nПродажа: нет"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем ссылка отличается от указателя?",
    "o": [
     "Ссылка всегда привязана к объекту и не меняет цель",
     "Ссылка занимает больше памяти",
     "Ссылка может быть nullptr",
     "Ссылку можно прибавлять к числу"
    ],
    "a": 0,
    "e": "Указатель хранит адрес, может быть пустым и может показывать на другой объект."
   },
   {
    "q": "Что делает std::move?",
    "o": [
     "Разрешает забрать содержимое объекта, сам ничего не перемещая",
     "Копирует объект в другое место памяти",
     "Удаляет исходный объект",
     "Меняет адрес переменной"
    ],
    "a": 0,
    "e": "Работу выполняет перемещающий конструктор или присваивание."
   },
   {
    "q": "В каком порядке создаются поля класса?",
    "o": [
     "В порядке списка инициализации",
     "По алфавиту",
     "От больших к маленьким",
     "В порядке их объявления в классе"
    ],
    "a": 3,
    "e": "Поэтому список инициализации пишут в том же порядке, иначе можно прочитать ещё не созданное поле."
   },
   {
    "q": "Что напечатает v.size() - 1 для пустого вектора?",
    "o": [
     "Число -1",
     "Ноль",
     "Очень большое положительное число",
     "Ничего, код не соберётся"
    ],
    "a": 2,
    "e": "Тип size_t беззнаковый, отрицательных значений у него нет."
   },
   {
    "q": "Чем опасен код std::string_view s = std::string(\"x\");?",
    "o": [
     "string_view не умеет хранить одну букву",
     "Временная строка исчезнет, и s покажет на чужую память",
     "Строка скопируется два раза",
     "Код не соберётся"
    ],
    "a": 1,
    "e": "string_view не владеет текстом, он только смотрит на него."
   },
   {
    "q": "С чего лучше начать знакомство с большим проектом?",
    "o": [
     "Собрать его и проследить один сценарий",
     "Прочитать все файлы по алфавиту",
     "Сразу переписать непонятные места",
     "Удалить старые тесты"
    ],
    "a": 0,
    "e": "Один путь от начала до конца показывает устройство быстрее, чем чтение подряд."
   },
   {
    "q": "Какое замечание в code review лучше?",
    "o": [
     "«Если список пуст, back() здесь опасен, давай проверим empty()»",
     "«Этот код никуда не годится»",
     "«Я бы написал по-другому»",
     "«Ты опять забыл проверку»"
    ],
    "a": 0,
    "e": "Хорошее замечание говорит о коде, объясняет причину и предлагает решение."
   },
   {
    "q": "Почему в embedded часто не используют кучу?",
    "o": [
     "Памяти мало, а время выделения трудно предсказать",
     "В приборах нет памяти совсем",
     "Компилятор её запрещает",
     "Куча работает только в Windows"
    ],
    "a": 0,
    "e": "Там берут массивы постоянного размера, например кольцевой буфер в std::array."
   },
   {
    "q": "Какие контейнеры дают LRU-кэш с операциями за O(1)?",
    "o": [
     "Два вектора",
     "Один std::set",
     "std::stack и std::queue",
     "std::list и std::unordered_map"
    ],
    "a": 3,
    "e": "Список хранит порядок использования, словарь сразу находит элемент в списке."
   },
   {
    "q": "Как правильно описать неопределённое поведение?",
    "o": [
     "Стандарт не обещает ничего, возможен любой результат",
     "Программа напечатает случайное число",
     "Программа всегда упадёт",
     "Компилятор выдаст ошибку"
    ],
    "a": 0,
    "e": "Даже если сейчас всё работает, другой компилятор или флаг может всё изменить."
   }
  ]
 }
]);
