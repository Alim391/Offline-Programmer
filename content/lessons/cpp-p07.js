addLessons("cpp", [
 {
  "id": "cpp-5-4",
  "body": "## Типы, которые говорят правду\nФункция ищет товар и не находит. Что вернуть: -1, пустую строку, `nullptr`? Любое такое «особое» значение легко забыть проверить, а по заголовку функции о нём не узнать.\n\nСовременный C++ предлагает типы, в которых это видно сразу:\n- `std::optional<T>` — значение есть или его нет;\n- `std::variant<A, B, C>` — ровно один из нескольких типов;\n- `std::any` — значение любого типа;\n- `std::expected<T, E>` — результат или ошибка;\n- `std::string_view` и `std::span<T>` — «окно» в чужие данные без копирования.\n\n## std::optional\nС `std::optional` вы встречались в уроке об ошибках. Вспомним и добавим новое. Он лежит в `<optional>`, пустое значение называется `std::nullopt`:\n```cpp\n#include <iostream>\n#include <optional>\n#include <string>\n#include <vector>\n\nstd::optional<int> findFirstEven(const std::vector<int>& v) {\n    for (int x : v) {\n        if (x % 2 == 0) {\n            return x;\n        }\n    }\n    return std::nullopt;\n}\n\nint main() {\n    if (auto r = findFirstEven({3, 8, 5})) {\n        std::cout << *r << \"\\n\";                            // 8\n    }\n    std::cout << findFirstEven({1, 3}).value_or(-1) << \"\\n\"; // -1\n}\n```\nДостать значение можно тремя способами:\n- `*r` — без проверки; если пусто, поведение не определено;\n- `r.value()` — с проверкой; если пусто, исключение `std::bad_optional_access`;\n- `r.value_or(x)` — значение или запасной вариант.\n\nВ C++23 появились методы, которые избавляют от лестницы из `if`. Метод `transform` применяет функцию к значению, если оно есть. Метод `and_then` делает то же, но функция сама возвращает `optional`:\n```cpp\nstd::optional<int> age = 20;\nstd::optional<int> none;\nauto next = [](int x) { return x + 1; };\nstd::cout << age.transform(next).value_or(0) << \"\\n\";  // 21\nstd::cout << none.transform(next).value_or(0) << \"\\n\"; // 0\n```\n\n> Поле структуры тоже бывает необязательным: `std::optional<std::string> phone;` честнее, чем пустая строка.\n\n## std::variant и std::visit\n`std::variant<int, std::string>` хранит **либо** `int`, **либо** строку, и всегда помнит, что именно:\n```cpp\n#include <iostream>\n#include <string>\n#include <variant>\n\nint main() {\n    std::variant<int, std::string> v = 42;\n    std::cout << v.index() << \"\\n\";                           // 0\n    v = std::string(\"привет\");\n    std::cout << v.index() << \"\\n\";                           // 1\n    std::cout << std::holds_alternative<int>(v) << \"\\n\";      // 0\n    std::cout << std::get<std::string>(v) << \"\\n\";            // привет\n    if (const int* p = std::get_if<int>(&v)) {\n        std::cout << *p << \"\\n\";   // не выполнится: сейчас там строка\n    }\n}\n```\nМетод `index()` говорит номер текущего типа с нуля. `std::get<T>` достаёт значение, а при неверном типе бросает `std::bad_variant_access`. `std::get_if<T>` получает адрес и возвращает указатель или `nullptr`.\n\nПроверять типы по одному неудобно: легко забыть новый. Функция `std::visit` сама вызывает подходящий обработчик. Им служит структура с перегрузками `operator()`:\n```cpp\n#include <iostream>\n#include <string>\n#include <variant>\n#include <vector>\n\nstruct Circle { double r; };\nstruct Rect { double a, b; };\nusing Shape = std::variant<Circle, Rect>;\n\nstruct Area {\n    double operator()(const Circle& c) const { return 3.14 * c.r * c.r; }\n    double operator()(const Rect& s) const { return s.a * s.b; }\n};\n\nint main() {\n    std::vector<Shape> shapes = {Circle{10}, Rect{2, 5}};\n    for (const Shape& s : shapes) {\n        std::cout << std::visit(Area{}, s) << \"\\n\";\n    }\n}\n// 314\n// 10\n```\nДобавите в `Shape` треугольник и забудете про `Area` — программа **не соберётся**. Это главный плюс: компилятор следит, чтобы все случаи были обработаны.\n\nЕсли для всех типов действие одинаково, хватит обобщённой лямбды:\n```cpp\nstd::vector<std::variant<int, double, std::string>> items = {1, 2.5, std::string(\"три\")};\nfor (const auto& item : items) {\n    std::visit([](const auto& x) { std::cout << x << \" \"; }, item);\n}\nstd::cout << \"\\n\"; // 1 2.5 три\n```\nКогда `variant`, а когда наследование? Список типов известен и меняется редко — `variant`: объекты хранятся по значению, без кучи. Новые типы добавляют постоянно — базовый класс с виртуальными функциями.\n\nЕщё `variant` хорош для **состояний**: заказ либо «новый», либо «отправлен» с номером посылки. Невозможное сочетание полей просто нельзя записать. Для состояния без данных есть пустой тип `std::monostate`.\n\n## std::any\n`std::any` хранит значение **любого** копируемого типа. Достают его через `std::any_cast`, и тип надо угадать точно:\n```cpp\n#include <any>\n#include <iostream>\n#include <string>\n\nint main() {\n    std::any a = 5;\n    std::cout << std::any_cast<int>(a) << \"\\n\"; // 5\n    a = std::string(\"текст\");\n    if (auto* s = std::any_cast<std::string>(&a)) {\n        std::cout << *s << \"\\n\";                // текст\n    }\n    try {\n        std::cout << std::any_cast<double>(a) << \"\\n\";\n    } catch (const std::bad_any_cast&) {\n        std::cout << \"другой тип\\n\";            // другой тип\n    }\n}\n```\nС адресом `any_cast` возвращает указатель (или `nullptr`), без адреса — значение (или исключение). Пуст ли объект, скажет `has_value()`.\n\nКомпилятор здесь ничем не помогает, поэтому `any` нужен редко: например, в библиотеке, которая хранит чужие данные, ничего о них не зная. Если типы можно перечислить, берите `variant`.\n\n## std::string_view\nФункции, которая только читает текст, не нужна своя копия. `std::string_view` хранит лишь **адрес начала и длину** чужой строки. Он принимает и `std::string`, и текст в кавычках, а `substr` у него не создаёт новой строки:\n```cpp\n#include <iostream>\n#include <string>\n#include <string_view>\n\nstd::string_view firstWord(std::string_view text) {\n    return text.substr(0, text.find(' '));\n}\n\nint main() {\n    std::string s = \"большой город\";\n    std::cout << firstWord(s) << \"\\n\";          // большой\n    std::cout << firstWord(\"одно\") << \"\\n\";     // одно\n    std::string_view v = \"  данные\";\n    v.remove_prefix(2);                         // сдвинуть начало окна\n    std::cout << v << \" \" << v.starts_with(\"дан\") << \"\\n\"; // данные 1\n}\n```\nМетоды знакомы по `std::string`: `size`, `find`, `substr`, `starts_with`, `ends_with`, сравнения. Менять символы нельзя. Передают `string_view` по значению: он маленький. Если нужна своя строка, создайте её явно: `std::string(v)`.\n\nОкно не владеет домом. Строка исчезла — вид стал **висячим**:\n```text\nstd::string_view bad() {\n    std::string local = \"временный текст\";\n    return local;     // ОШИБКА: local удалится, вид смотрит в никуда\n}\nstd::string_view v = std::string(\"a\") + \"b\"; // ОШИБКА: временная строка уже удалена\n```\nПравило: `string_view` — для параметров и коротких вычислений. Хранить его в классе опасно, там нужен `std::string`.\n\n## std::span\n`std::span<T>` — такое же окно, но в любой **непрерывный массив**: `std::vector`, `std::array`, обычный массив. Одна функция подходит для всех:\n```cpp\n#include <array>\n#include <iostream>\n#include <span>\n#include <vector>\n\nint sum(std::span<const int> s) {\n    int total = 0;\n    for (int x : s) {\n        total += x;\n    }\n    return total;\n}\n\nvoid clear(std::span<int> s) {\n    for (int& x : s) {\n        x = 0;\n    }\n}\n\nint main() {\n    std::vector<int> v = {1, 2, 3, 4, 5};\n    std::array<int, 3> a = {10, 20, 30};\n    std::cout << sum(v) << \" \" << sum(a) << \"\\n\";      // 15 60\n    std::span<int> all(v);\n    std::cout << sum(all.subspan(1, 3)) << \"\\n\";       // 9\n    std::cout << all.first(2).size() << \" \" << all.last(1)[0] << \"\\n\"; // 2 5\n    clear(all.first(2));\n    std::cout << v[0] << v[1] << v[2] << \"\\n\";         // 003\n}\n```\n`span<const int>` — только чтение, `span<int>` разрешает менять элементы **оригинала**. Метод `subspan(начало, длина)` вырезает часть без копирования. Границы квадратные скобки не проверяют. Висячим `span` становится так же: вектор вырос и переехал — старым окном пользоваться нельзя.\n\n## std::expected\n`optional` говорит «не вышло», но не говорит **почему**. `std::expected<T, E>` из C++23 хранит либо результат типа `T`, либо ошибку типа `E`:\n```cpp\n#include <expected>\n#include <iostream>\n#include <string>\n\nstd::expected<int, std::string> divide(int a, int b) {\n    if (b == 0) {\n        return std::unexpected(\"деление на ноль\");\n    }\n    return a / b;\n}\n\nint main() {\n    for (int b : {4, 0}) {\n        auto r = divide(20, b);\n        if (r) {\n            std::cout << \"ответ \" << *r << \"\\n\";\n        } else {\n            std::cout << \"ошибка: \" << r.error() << \"\\n\";\n        }\n    }\n    auto twice = divide(9, 3).transform([](int x) { return x * 2; });\n    std::cout << *twice << \"\\n\";\n}\n// ответ 5\n// ошибка: деление на ноль\n// 6\n```\nОшибку возвращают через `std::unexpected(...)`, читают методом `error()`. Есть и знакомые `value_or`, `transform`, `and_then`: первая же ошибка проходит всю цепочку до конца. Типом ошибки удобно сделать `enum class`.\n\nЧто выбрать для ошибок? Сбой обычен и ожидаем (неверный ввод) — `expected`. Отсутствие — нормальный ответ (поиск) — `optional`. Сбой редкий и обработать его здесь нельзя — исключение.\n\n## Итоги\n- `optional` — значение или пусто; проверяйте перед `*`, удобен `value_or`.\n- `variant` — один из перечисленных типов; `visit` заставляет обработать все.\n- `any` — любой тип, но без помощи компилятора.\n- `string_view` и `span` — окна без копирования; они не должны пережить данные.\n- `expected` — результат или причина ошибки.",
  "tasks": [
   {
    "q": "Напишите функцию firstNegative, которая возвращает индекс первого отрицательного числа в виде std::optional<std::size_t>.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000), во второй n целых чисел через пробел (от -1000 до 1000).\n\nВыходные данные:\nСтрока «Индекс: I» (счёт с нуля) или «Все числа неотрицательные».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <optional>\n#include <vector>\n\n// функция firstNegative\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    // вызовите функцию и проверьте результат\n}",
    "solution": "#include <iostream>\n#include <optional>\n#include <vector>\n\nstd::optional<std::size_t> firstNegative(const std::vector<int>& v) {\n    for (std::size_t i = 0; i < v.size(); i++) {\n        if (v[i] < 0) {\n            return i;\n        }\n    }\n    return std::nullopt;\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    if (auto index = firstNegative(v)) {\n        std::cout << \"Индекс: \" << *index << \"\\n\";\n    } else {\n        std::cout << \"Все числа неотрицательные\\n\";\n    }\n}",
    "method": "Индекс 0 — обычный ответ, и optional не путает его с «не нашли»: условие проверяет наличие значения, а не само значение.",
    "tests": [
     {
      "input": "4\n5 0 -2 -3",
      "expected": "Индекс: 2"
     },
     {
      "input": "2\n-1 4",
      "expected": "Индекс: 0"
     },
     {
      "input": "3\n1 2 3",
      "expected": "Все числа неотрицательные"
     }
    ]
   },
   {
    "q": "Настройку ищут в трёх местах по очереди: настройки пользователя, настройки системы, значение по умолчанию «нет». Напишите функцию find, которая возвращает std::optional, и не используйте contains в main.\n\nВходные данные:\nВ первой строке три целых числа: a, b и q (от 0 до 100, q не меньше 1). Дальше a строк «ключ значение» — настройки пользователя, b таких же строк — системы, затем q строк по одному ключу. Ключи и значения — слова без пробелов.\n\nВыходные данные:\nДля каждого запроса строка «ключ = значение».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <map>\n#include <optional>\n#include <string>\n\nusing Settings = std::map<std::string, std::string>;\n\nstd::optional<std::string> find(const Settings& s, const std::string& key) {\n    return std::nullopt;\n}\n\nint main() {\n    int a = 0, b = 0, q = 0;\n    std::cin >> a >> b >> q;\n    Settings user, system;\n}",
    "solution": "#include <iostream>\n#include <map>\n#include <optional>\n#include <string>\n\nusing Settings = std::map<std::string, std::string>;\n\nstd::optional<std::string> find(const Settings& s, const std::string& key) {\n    auto it = s.find(key);\n    if (it == s.end()) {\n        return std::nullopt;\n    }\n    return it->second;\n}\n\nSettings read(int count) {\n    Settings s;\n    for (int i = 0; i < count; i++) {\n        std::string key, value;\n        std::cin >> key >> value;\n        s[key] = value;\n    }\n    return s;\n}\n\nint main() {\n    int a = 0, b = 0, q = 0;\n    std::cin >> a >> b >> q;\n    Settings user = read(a);\n    Settings system = read(b);\n    for (int i = 0; i < q; i++) {\n        std::string key;\n        std::cin >> key;\n        auto value = find(user, key);\n        if (!value) {\n            value = find(system, key);\n        }\n        std::cout << key << \" = \" << value.value_or(\"нет\") << \"\\n\";\n    }\n}",
    "method": "Функция честно сообщает, что ключа нет, а что делать дальше, решает вызывающий код. Если первый поиск пуст, пробуем второй, а последний запасной вариант даёт value_or.",
    "tests": [
     {
      "input": "1 2 3\ncolor red\ncolor blue\nfont arial\ncolor\nfont\nsize",
      "expected": "color = red\nfont = arial\nsize = нет"
     },
     {
      "input": "0 0 1\nx",
      "expected": "x = нет"
     },
     {
      "input": "2 1 2\na 1\nb 2\nb 3\nb\na",
      "expected": "b = 2\na = 1"
     }
    ]
   },
   {
    "q": "Ячейка таблицы хранит целое число, дробное число или текст. Определите вид каждой ячейки, сложите её в std::variant и опишите через std::visit. Целое — это только цифры, возможно, с минусом впереди. Дробное — то же самое, но ровно с одной точкой между цифрами. Остальное — текст.\n\nВходные данные:\nСлова через пробел до конца ввода (от 1 до 100), числа от -1000000 до 1000000.\n\nВыходные данные:\nДля каждой ячейки строка: «целое N», «дробное X» с двумя знаками после точки или «текст S». Значение печатайте из variant.",
    "lang": "cpp",
    "starter": "#include <iomanip>\n#include <iostream>\n#include <string>\n#include <variant>\n\nusing Cell = std::variant<int, double, std::string>;\n\nstruct Print {\n    void operator()(int x) const { std::cout << \"целое \" << x << \"\\n\"; }\n    // ещё две перегрузки\n};\n\nCell parse(const std::string& s) {\n    return s;\n}\n\nint main() {\n    std::cout << std::fixed << std::setprecision(2);\n    std::string word;\n    while (std::cin >> word) {\n        std::visit(Print{}, parse(word));\n    }\n}",
    "solution": "#include <iomanip>\n#include <iostream>\n#include <string>\n#include <variant>\n\nusing Cell = std::variant<int, double, std::string>;\n\nstruct Print {\n    void operator()(int x) const { std::cout << \"целое \" << x << \"\\n\"; }\n    void operator()(double x) const { std::cout << \"дробное \" << x << \"\\n\"; }\n    void operator()(const std::string& s) const { std::cout << \"текст \" << s << \"\\n\"; }\n};\n\nCell parse(const std::string& s) {\n    std::size_t start = s[0] == '-' ? 1 : 0;\n    int dots = 0;\n    for (std::size_t i = start; i < s.size(); i++) {\n        if (s[i] == '.') {\n            dots++;\n        } else if (s[i] < '0' || s[i] > '9') {\n            return s;\n        }\n    }\n    if (start == s.size() || dots > 1 || s[start] == '.' || s.back() == '.') {\n        return s;\n    }\n    if (dots == 1) {\n        return std::stod(s);\n    }\n    return std::stoi(s);\n}\n\nint main() {\n    std::cout << std::fixed << std::setprecision(2);\n    std::string word;\n    while (std::cin >> word) {\n        std::visit(Print{}, parse(word));\n    }\n}",
    "method": "Функция parse возвращает один тип Cell, хотя внутри три разных варианта: int, double и строка превращаются в variant сами. Перегрузку выбирает visit. Если забыть одну из них, программа не соберётся.",
    "tests": [
     {
      "input": "42 -3.5 hello",
      "expected": "целое 42\nдробное -3.50\nтекст hello"
     },
     {
      "input": "- 1.2.3 .5 7.",
      "expected": "текст -\nтекст 1.2.3\nтекст .5\nтекст 7."
     },
     {
      "input": "-8 0.25 2a",
      "expected": "целое -8\nдробное 0.25\nтекст 2a"
     }
    ]
   },
   {
    "q": "Разберите строки вида «ключ=значение» без создания новых строк: функции trim и разбор должны работать с std::string_view. Пробелы вокруг ключа и значения уберите, пробелы внутри оставьте.\n\nВходные данные:\nОдна или несколько непустых строк до конца ввода. Знак = в строке может стоять несколько раз, разделителем служит первый.\n\nВыходные данные:\nДля каждой строки «[ключ] -> [значение]» или «пропуск», если знака = нет или ключ пустой.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <string_view>\n\nstd::string_view trim(std::string_view s) {\n    // уберите пробелы: remove_prefix(1) и remove_suffix(1)\n    return s;\n}\n\nint main() {\n    std::string line;\n    while (std::getline(std::cin, line)) {\n        std::string_view view = line;\n    }\n}",
    "solution": "#include <iostream>\n#include <string>\n#include <string_view>\n\nstd::string_view trim(std::string_view s) {\n    while (!s.empty() && s.front() == ' ') {\n        s.remove_prefix(1);\n    }\n    while (!s.empty() && s.back() == ' ') {\n        s.remove_suffix(1);\n    }\n    return s;\n}\n\nint main() {\n    std::string line;\n    while (std::getline(std::cin, line)) {\n        std::string_view view = line;\n        std::size_t pos = view.find('=');\n        if (pos == std::string_view::npos || trim(view.substr(0, pos)).empty()) {\n            std::cout << \"пропуск\\n\";\n            continue;\n        }\n        std::cout << \"[\" << trim(view.substr(0, pos)) << \"] -> [\"\n                  << trim(view.substr(pos + 1)) << \"]\\n\";\n    }\n}",
    "method": "Методы remove_prefix и remove_suffix двигают границы окна, сама строка не меняется и не копируется. Пока мы внутри цикла, line жива, поэтому вид безопасен. Сохранить его до следующей строки было бы ошибкой.",
    "tests": [
     {
      "input": "name = Ali\n  city=New York",
      "expected": "[name] -> [Ali]\n[city] -> [New York]"
     },
     {
      "input": "just text\n= 5\na=",
      "expected": "пропуск\nпропуск\n[a] -> []"
     },
     {
      "input": "x = a = b",
      "expected": "[x] -> [a = b]"
     }
    ]
   },
   {
    "q": "Найдите отрезок из k соседних дней с наибольшей суммой продаж. Сумму считайте функцией, которая принимает std::span<const int>, а отрезок вырезайте через subspan. Затем обнулите этот отрезок функцией, которая принимает std::span<int>.\n\nВходные данные:\nВ первой строке два целых числа n и k (k от 1 до n, n до 1000). Во второй n целых чисел через пробел (от 0 до 1000).\n\nВыходные данные:\nДве строки: наибольшая сумма и все числа после обнуления через пробел. Если таких отрезков несколько, берите первый.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <span>\n#include <vector>\n\nint sum(std::span<const int> s) {\n    return 0;\n}\n\nvoid clear(std::span<int> s) {\n}\n\nint main() {\n    int n = 0, k = 0;\n    std::cin >> n >> k;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    std::span<int> all(v);\n}",
    "solution": "#include <iostream>\n#include <span>\n#include <vector>\n\nint sum(std::span<const int> s) {\n    int total = 0;\n    for (int x : s) {\n        total += x;\n    }\n    return total;\n}\n\nvoid clear(std::span<int> s) {\n    for (int& x : s) {\n        x = 0;\n    }\n}\n\nint main() {\n    int n = 0, k = 0;\n    std::cin >> n >> k;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    std::span<int> all(v);\n    int best = 0;\n    for (int i = 1; i + k <= n; i++) {\n        if (sum(all.subspan(i, k)) > sum(all.subspan(best, k))) {\n            best = i;\n        }\n    }\n    std::cout << sum(all.subspan(best, k)) << \"\\n\";\n    clear(all.subspan(best, k));\n    for (int i = 0; i < n; i++) {\n        std::cout << (i > 0 ? \" \" : \"\") << v[i];\n    }\n    std::cout << \"\\n\";\n}",
    "method": "Функции не нужно знать про начало и конец отрезка: она получает готовое окно. Обнуление через span меняет сам вектор, потому что данные общие. Условие i + k <= n не даёт окну выйти за край.",
    "tests": [
     {
      "input": "5 2\n1 5 4 2 7",
      "expected": "9\n1 0 0 2 7"
     },
     {
      "input": "3 3\n1 2 3",
      "expected": "6\n0 0 0"
     },
     {
      "input": "4 1\n3 8 8 1",
      "expected": "8\n3 0 8 1"
     }
    ]
   },
   {
    "q": "Напишите калькулятор, который возвращает std::expected<int, Error>, где Error — это enum class с двумя ошибками: деление на ноль и неизвестная операция.\n\nВходные данные:\nОдна или несколько строк до конца ввода вида «a op b»: целые числа от -10000 до 10000 и один символ операции между ними через пробелы. Поддерживаются + - * /, деление целочисленное.\n\nВыходные данные:\nДля каждой строки результат или текст «деление на ноль» либо «неизвестная операция». В последней строке «Ошибок: K».",
    "lang": "cpp",
    "starter": "#include <expected>\n#include <iostream>\n\nenum class Error { DivisionByZero, UnknownOperation };\n\nstd::expected<int, Error> calculate(int a, char op, int b) {\n    return std::unexpected(Error::UnknownOperation);\n}\n\nint main() {\n    int a = 0, b = 0;\n    char op = '+';\n    while (std::cin >> a >> op >> b) {\n    }\n}",
    "solution": "#include <expected>\n#include <iostream>\n\nenum class Error { DivisionByZero, UnknownOperation };\n\nstd::expected<int, Error> calculate(int a, char op, int b) {\n    switch (op) {\n        case '+': return a + b;\n        case '-': return a - b;\n        case '*': return a * b;\n        case '/':\n            if (b == 0) {\n                return std::unexpected(Error::DivisionByZero);\n            }\n            return a / b;\n        default:\n            return std::unexpected(Error::UnknownOperation);\n    }\n}\n\nint main() {\n    int a = 0, b = 0, errors = 0;\n    char op = '+';\n    while (std::cin >> a >> op >> b) {\n        auto result = calculate(a, op, b);\n        if (result) {\n            std::cout << *result << \"\\n\";\n        } else {\n            errors++;\n            std::cout << (result.error() == Error::DivisionByZero ? \"деление на ноль\"\n                                                                  : \"неизвестная операция\")\n                      << \"\\n\";\n        }\n    }\n    std::cout << \"Ошибок: \" << errors << \"\\n\";\n}",
    "method": "Функция считает и сообщает причину сбоя, но ничего не печатает: слова для человека выбирает main. Тип enum class не даёт перепутать ошибку с результатом, даже если результат — ноль.",
    "tests": [
     {
      "input": "7 + 5\n9 / 0\n9 / 2",
      "expected": "12\nделение на ноль\n4\nОшибок: 1"
     },
     {
      "input": "2 ^ 3\n-4 * 6",
      "expected": "неизвестная операция\n-24\nОшибок: 1"
     },
     {
      "input": "0 - 0",
      "expected": "0\nОшибок: 0"
     }
    ]
   },
   {
    "q": "Опишите заказ через std::variant из трёх состояний: New (новый), Sent с номером посылки, Cancelled с причиной. Команда «send N» переводит новый заказ в отправленный, «cancel причина» отменяет новый заказ. Отправленный или отменённый заказ больше не меняется.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n команд: «send N» (N от 1 до 1000000) или «cancel слово».\n\nВыходные данные:\nПосле каждой команды строка: «отправлен, посылка N», «отменён: причина» или «нельзя», если команда не подходит к состоянию. В последней строке окончательное состояние в том же виде.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <variant>\n\nstruct New {};\nstruct Sent { int parcel; };\nstruct Cancelled { std::string reason; };\nusing Order = std::variant<New, Sent, Cancelled>;\n\n// структура с перегрузками operator() для вывода\n\nint main() {\n    Order order = New{};\n}",
    "solution": "#include <iostream>\n#include <string>\n#include <variant>\n\nstruct New {};\nstruct Sent { int parcel; };\nstruct Cancelled { std::string reason; };\nusing Order = std::variant<New, Sent, Cancelled>;\n\nstruct Describe {\n    std::string operator()(const New&) const { return \"новый\"; }\n    std::string operator()(const Sent& s) const {\n        return \"отправлен, посылка \" + std::to_string(s.parcel);\n    }\n    std::string operator()(const Cancelled& c) const { return \"отменён: \" + c.reason; }\n};\n\nint main() {\n    Order order = New{};\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string command, value;\n        std::cin >> command >> value;\n        if (!std::holds_alternative<New>(order)) {\n            std::cout << \"нельзя\\n\";\n            continue;\n        }\n        if (command == \"send\") {\n            order = Sent{std::stoi(value)};\n        } else {\n            order = Cancelled{value};\n        }\n        std::cout << std::visit(Describe{}, order) << \"\\n\";\n    }\n    std::cout << std::visit(Describe{}, order) << \"\\n\";\n}",
    "method": "Номер посылки есть только у отправленного заказа, причина — только у отменённого, и «отменённый с номером посылки» записать невозможно. Смена состояния — это присваивание другого типа. Перед ней проверяем текущее через holds_alternative.",
    "tests": [
     {
      "input": "2\nsend 105\ncancel дорого",
      "expected": "отправлен, посылка 105\nнельзя\nотправлен, посылка 105"
     },
     {
      "input": "1\ncancel передумал",
      "expected": "отменён: передумал\nотменён: передумал"
     },
     {
      "input": "3\ncancel a\nsend 1\ncancel b",
      "expected": "отменён: a\nнельзя\nнельзя\nотменён: a"
     }
    ]
   },
   {
    "q": "Хранилище свойств держит значения разных типов в словаре std::map<std::string, std::any>. Запрос называет ключ и тип, который хочет получить. Преобразовывать типы нельзя.\n\nВходные данные:\nВ первой строке два целых числа n и q (от 1 до 100). Дальше n строк «тип ключ значение», где тип — int, bool или text, bool записан как 0 или 1, значение — одно слово. Если ключ повторился, новое значение заменяет старое. Затем q строк «тип ключ».\n\nВыходные данные:\nДля каждого запроса значение (для bool слова «да» или «нет»), «нет ключа» или «другой тип».",
    "lang": "cpp",
    "starter": "#include <any>\n#include <iostream>\n#include <map>\n#include <string>\n\nint main() {\n    int n = 0, q = 0;\n    std::cin >> n >> q;\n    std::map<std::string, std::any> props;\n}",
    "solution": "#include <any>\n#include <iostream>\n#include <map>\n#include <string>\n\nint main() {\n    int n = 0, q = 0;\n    std::cin >> n >> q;\n    std::map<std::string, std::any> props;\n    for (int i = 0; i < n; i++) {\n        std::string type, key, value;\n        std::cin >> type >> key >> value;\n        if (type == \"int\") {\n            props[key] = std::stoi(value);\n        } else if (type == \"bool\") {\n            props[key] = (value == \"1\");\n        } else {\n            props[key] = value;\n        }\n    }\n    for (int i = 0; i < q; i++) {\n        std::string type, key;\n        std::cin >> type >> key;\n        auto it = props.find(key);\n        if (it == props.end()) {\n            std::cout << \"нет ключа\\n\";\n            continue;\n        }\n        const int* number = std::any_cast<int>(&it->second);\n        const bool* flag = std::any_cast<bool>(&it->second);\n        const std::string* text = std::any_cast<std::string>(&it->second);\n        if (type == \"int\" && number) {\n            std::cout << *number << \"\\n\";\n        } else if (type == \"bool\" && flag) {\n            std::cout << (*flag ? \"да\" : \"нет\") << \"\\n\";\n        } else if (type == \"text\" && text) {\n            std::cout << *text << \"\\n\";\n        } else {\n            std::cout << \"другой тип\\n\";\n        }\n    }\n}",
    "method": "С адресом any_cast не бросает исключений, а возвращает указатель или nullptr. Тип должен совпасть точно: bool не превратится в int, хотя в обычном коде это возможно. Обратите внимание, сколько проверок легло на нас: с variant часть работы сделал бы компилятор.",
    "tests": [
     {
      "input": "3 4\nint age 20\nbool admin 1\ntext name Ali\nint age\nbool admin\nint name\ntext city",
      "expected": "20\nда\nдругой тип\nнет ключа"
     },
     {
      "input": "2 2\nint x 1\ntext x one\nint x\ntext x",
      "expected": "другой тип\none"
     },
     {
      "input": "1 1\nbool ok 0\nint ok",
      "expected": "другой тип"
     }
    ]
   },
   {
    "q": "Проверьте анкету цепочкой из функций, которые возвращают std::expected. Правила по порядку: имя не короче 2 символов, возраст состоит из цифр, возраст от 18 до 120. Сообщать нужно о первой же ошибке. Соедините проверки через and_then.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: имя латинскими буквами и возраст — слово длиной от 1 до 5 символов.\n\nВыходные данные:\nДля каждой анкеты «принято: ИМЯ, ВОЗРАСТ» или «ошибка: » и текст: «короткое имя», «возраст не число» или «возраст не подходит».",
    "lang": "cpp",
    "starter": "#include <expected>\n#include <iostream>\n#include <string>\n\nstruct Form {\n    std::string name;\n    std::string ageText;\n    int age = 0;\n};\n\nusing Result = std::expected<Form, std::string>;\n\nResult checkName(Form f) {\n    return f;\n}\n\nint main() {\n    // цепочка: checkName(form).and_then(parseAge).and_then(checkAge)\n}",
    "solution": "#include <expected>\n#include <iostream>\n#include <string>\n\nstruct Form {\n    std::string name;\n    std::string ageText;\n    int age = 0;\n};\n\nusing Result = std::expected<Form, std::string>;\n\nResult checkName(Form f) {\n    if (f.name.size() < 2) {\n        return std::unexpected(\"короткое имя\");\n    }\n    return f;\n}\n\nResult parseAge(Form f) {\n    for (char c : f.ageText) {\n        if (c < '0' || c > '9') {\n            return std::unexpected(\"возраст не число\");\n        }\n    }\n    f.age = std::stoi(f.ageText);\n    return f;\n}\n\nResult checkAge(Form f) {\n    if (f.age < 18 || f.age > 120) {\n        return std::unexpected(\"возраст не подходит\");\n    }\n    return f;\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        Form form;\n        std::cin >> form.name >> form.ageText;\n        Result r = checkName(form).and_then(parseAge).and_then(checkAge);\n        if (r) {\n            std::cout << \"принято: \" << r->name << \", \" << r->age << \"\\n\";\n        } else {\n            std::cout << \"ошибка: \" << r.error() << \"\\n\";\n        }\n    }\n}",
    "method": "Каждая функция проверяет одно правило. Метод and_then вызывает следующую, только если ошибки ещё не было, иначе первая ошибка проходит до конца. Лестница из вложенных if не нужна, а новое правило — это ещё одно звено.",
    "tests": [
     {
      "input": "3\nAli 30\nB 15\nVera 2x",
      "expected": "принято: Ali, 30\nошибка: короткое имя\nошибка: возраст не число"
     },
     {
      "input": "2\nOmar 17\nLena 18",
      "expected": "ошибка: возраст не подходит\nпринято: Lena, 18"
     },
     {
      "input": "1\nZed 99999",
      "expected": "ошибка: возраст не подходит"
     }
    ]
   },
   {
    "q": "Разберите вложенный список вида [1,[2,abc],[]] и храните его в структуре Value, внутри которой std::variant из числа, текста и вектора таких же Value. Строку разбирайте рекурсивно, передвигая std::string_view.\n\nВходные данные:\nОдна строка без пробелов — список в квадратных скобках. Элементы разделены запятыми: неотрицательное целое число (до 1000000), слово из маленьких латинских букв или вложенный список. Запись всегда правильная.\n\nВыходные данные:\nТри строки: «Сумма: S» — сумма всех чисел на всех уровнях, «Слов: W», «Глубина: D» (у списка без вложенных списков глубина 1).",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <string_view>\n#include <variant>\n#include <vector>\n\nstruct Value {\n    std::variant<int, std::string, std::vector<Value>> data;\n};\n\n// снимает с начала s одно значение и возвращает его\nValue parse(std::string_view& s) {\n    return Value{0};\n}\n\nint main() {\n    std::string line;\n    std::cin >> line;\n    std::string_view view = line;\n    Value root = parse(view);\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <string>\n#include <string_view>\n#include <variant>\n#include <vector>\n\nstruct Value {\n    std::variant<int, std::string, std::vector<Value>> data;\n};\n\nValue parse(std::string_view& s) {\n    if (s.front() == '[') {\n        std::vector<Value> items;\n        s.remove_prefix(1);\n        while (s.front() != ']') {\n            if (s.front() == ',') {\n                s.remove_prefix(1);\n            }\n            items.push_back(parse(s));\n        }\n        s.remove_prefix(1);\n        return Value{items};\n    }\n    std::size_t length = 0;\n    while (s[length] != ',' && s[length] != ']') {\n        length++;\n    }\n    std::string word(s.substr(0, length));\n    s.remove_prefix(length);\n    if (word[0] >= '0' && word[0] <= '9') {\n        return Value{std::stoi(word)};\n    }\n    return Value{word};\n}\n\nstruct Stats {\n    long long sum = 0;\n    int words = 0;\n    int depth = 0;\n    int level = 0;\n\n    void operator()(int x) { sum += x; }\n    void operator()(const std::string&) { words++; }\n    void operator()(const std::vector<Value>& items) {\n        level++;\n        depth = std::max(depth, level);\n        for (const Value& v : items) {\n            std::visit(*this, v.data);\n        }\n        level--;\n    }\n};\n\nint main() {\n    std::string line;\n    std::cin >> line;\n    std::string_view view = line;\n    Value root = parse(view);\n    Stats stats;\n    std::visit(stats, root.data);\n    std::cout << \"Сумма: \" << stats.sum << \"\\n\";\n    std::cout << \"Слов: \" << stats.words << \"\\n\";\n    std::cout << \"Глубина: \" << stats.depth << \"\\n\";\n}",
    "method": "Функция parse получает ссылку на string_view и отрезает прочитанное, поэтому вызывающий сразу видит остаток. Список читается циклом, в котором parse вызывает сама себя. Обработчик для visit хранит накопленные итоги, а для списка снова запускает visit. Так устроены настоящие программы чтения JSON.",
    "tests": [
     {
      "input": "[1,[2,abc],[]]",
      "expected": "Сумма: 3\nСлов: 1\nГлубина: 2"
     },
     {
      "input": "[]",
      "expected": "Сумма: 0\nСлов: 0\nГлубина: 1"
     },
     {
      "input": "[[[10,x],y],5,z]",
      "expected": "Сумма: 15\nСлов: 3\nГлубина: 3"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что вернёт r.value_or(0), если optional r пуст?",
    "o": [
     "Исключение bad_optional_access",
     "std::nullopt",
     "Число 0",
     "Случайное число"
    ],
    "a": 2,
    "e": "value_or отдаёт значение или указанный запасной вариант."
   },
   {
    "q": "Что произойдёт при вызове r.value() у пустого optional?",
    "o": [
     "Возникнет исключение",
     "Вернётся ноль",
     "Программа не соберётся",
     "Вернётся nullptr"
    ],
    "a": 0,
    "e": "Метод value проверяет наличие и бросает std::bad_optional_access, а операция * не проверяет ничего."
   },
   {
    "q": "Сколько значений одновременно хранит std::variant<int, double, std::string>?",
    "o": [
     "Два",
     "Одно",
     "Три",
     "Сколько добавят"
    ],
    "a": 1,
    "e": "variant хранит ровно один из перечисленных типов и помнит какой."
   },
   {
    "q": "Какое главное достоинство std::visit с набором перегрузок?",
    "o": [
     "Он хранит значения в куче",
     "Он переводит все типы в строку",
     "Компилятор требует обработать все типы",
     "Он работает без библиотеки variant"
    ],
    "a": 2,
    "e": "Забытый тип — это ошибка компиляции, а не сюрприз во время работы."
   },
   {
    "q": "Чем std::any отличается от std::variant?",
    "o": [
     "Хранит сразу несколько значений",
     "Не может хранить строки",
     "Список возможных типов не задан",
     "Работает только с указателями"
    ],
    "a": 2,
    "e": "Поэтому компилятор не может проверить, что тип угадан верно."
   },
   {
    "q": "Что хранит внутри std::string_view?",
    "o": [
     "Копию всей строки",
     "Только первый символ строки",
     "Адрес начала и длину",
     "Указатель и счётчик владельцев"
    ],
    "a": 2,
    "e": "Вид не копирует текст и не владеет им."
   },
   {
    "q": "Функция возвращает string_view на свою локальную строку. В чём беда?",
    "o": [
     "Строка скопируется дважды",
     "Строка исчезнет, и вид станет висячим",
     "Программа станет медленнее",
     "Вид нельзя возвращать из функций"
    ],
    "a": 1,
    "e": "Вид не продлевает жизнь строке. Верните std::string."
   },
   {
    "q": "Зачем параметру функции тип std::span<const int>?",
    "o": [
     "Автоматически отсортировать числа",
     "Принять вектор, array и массив без копии",
     "Проверять границы при каждом обращении",
     "Запретить передачу пустых данных"
    ],
    "a": 1,
    "e": "span — это окно в любые данные, которые лежат в памяти подряд."
   },
   {
    "q": "Что изменится после записи в элемент std::span<int>, созданного из вектора?",
    "o": [
     "Только копия внутри span",
     "Ничего, запись запрещена",
     "Размер вектора",
     "Сам элемент вектора"
    ],
    "a": 3,
    "e": "Данные общие: span смотрит прямо в память вектора."
   },
   {
    "q": "Чем std::expected<int, Error> полезнее, чем std::optional<int>?",
    "o": [
     "Занимает меньше памяти",
     "Сообщает причину неудачи",
     "Хранит несколько результатов",
     "Никогда не бывает пустым внутри"
    ],
    "a": 1,
    "e": "При неудаче внутри лежит значение типа Error, его читают через error()."
   }
  ]
 },
 {
  "id": "cpp-5-5",
  "body": "## Работа, которую делает компилятор\nЧасть вычислений можно выполнить ещё до запуска: таблицу квадратов, размер буфера, проверку настроек. Программа получит готовый ответ, а ошибка обнаружится при сборке, а не у пользователя.\n\nВ этом уроке две связанные темы:\n- вычисления при компиляции: `constexpr`, `consteval`, `static_assert`;\n- шаблоны, которые выбирают код по типу и принимают сколько угодно аргументов.\n\n## constexpr\nСлово `const` обещает: «значение не изменится». Слово `constexpr` обещает больше: «значение **известно при компиляции**»:\n```cpp\n#include <array>\n#include <iostream>\n\nconstexpr int square(int x) {\n    return x * x;\n}\n\nint main() {\n    constexpr int size = square(4);  // посчитано при сборке\n    std::array<int, size> a{};       // размер обязан быть известен заранее\n    std::cout << a.size() << \"\\n\";   // 16\n\n    int n = 5;\n    std::cout << square(n) << \"\\n\";  // 25, обычный вызов во время работы\n}\n```\nФункция с `constexpr` умеет работать **в обоих режимах**. Если результат нужен при сборке (размер массива, `constexpr`-переменная), её выполнит компилятор. Иначе это обычная функция.\n\nВнутри разрешены переменные, циклы, условия, даже `std::vector` и `std::string`, если они не переживают вычисление. Нельзя вводить и выводить данные.\n\nЧастый приём — таблица, готовая к началу работы:\n```cpp\n#include <array>\n#include <iostream>\n\nconstexpr std::array<int, 10> makeCubes() {\n    std::array<int, 10> t{};\n    for (int i = 0; i < 10; i++) {\n        t[i] = i * i * i;\n    }\n    return t;\n}\n\nconstexpr auto cubes = makeCubes();\n\nint main() {\n    std::cout << cubes[3] << \" \" << cubes[9] << \"\\n\"; // 27 729\n}\n```\nЕсть и приятный побочный эффект: неопределённое поведение при вычислениях во время сборки **запрещено**. Выход за границу массива станет ошибкой компиляции.\n\n> Пишите `constexpr` вместо `const` для всех констант, которые известны заранее.\n\n## consteval\nФункция с `consteval` работает **только** при компиляции. Вызвать её с обычной переменной нельзя:\n```cpp\n#include <iostream>\n\nconsteval int minutes(int hours) {\n    return hours * 60;\n}\n\nint main() {\n    std::cout << minutes(2) << \"\\n\"; // 120\n    int h = 3;\n    std::cout << minutes(h) << \"\\n\"; // ошибка компиляции: h неизвестна заранее\n}\n```\nБерите её, когда вычисление во время работы было бы ошибкой или лишней тратой: например, проверка строки формата в `std::format` устроена именно так.\n\n## static_assert\n`static_assert(условие, \"сообщение\")` проверяет условие при сборке. Ложь останавливает компиляцию с вашим сообщением, а в готовой программе от проверки не остаётся ничего:\n```cpp\n#include <iostream>\n\nconstexpr int factorial(int n) {\n    return n <= 1 ? 1 : n * factorial(n - 1);\n}\n\nstatic_assert(factorial(5) == 120, \"факториал считается неверно\");\nstatic_assert(sizeof(int) >= 4, \"нужен int не меньше 4 байт\");\n\nint main() {\n    std::cout << \"проверки пройдены\\n\"; // проверки пройдены\n}\n```\nЭто маленькие тесты прямо в коде. Условие должно вычисляться при компиляции, поэтому ввод пользователя так не проверить.\n\n## type_traits\nБиблиотека `<type_traits>` отвечает на вопросы **о типах**. Ответ — константа `true` или `false`:\n```cpp\n#include <iostream>\n#include <string>\n#include <type_traits>\n\nint main() {\n    std::cout << std::is_integral_v<int> << \"\\n\";          // 1\n    std::cout << std::is_integral_v<double> << \"\\n\";       // 0\n    std::cout << std::is_floating_point_v<double> << \"\\n\"; // 1\n    std::cout << std::is_same_v<int, long long> << \"\\n\";   // 0\n    std::cout << std::is_pointer_v<int*> << \"\\n\";          // 1\n    using Clean = std::remove_cvref_t<const std::string&>;\n    std::cout << std::is_same_v<Clean, std::string> << \"\\n\"; // 1\n}\n```\nОкончание `_v` означает значение, `_t` — тип. Запись `remove_cvref_t` убирает `const` и ссылку. Учтите: `bool` и `char` тоже считаются целыми, `is_integral_v<bool>` — правда.\n\nСвою проверку строят специализацией шаблона: общий случай — «нет», особый — «да»:\n```cpp\n#include <iostream>\n#include <vector>\n\ntemplate <typename T>\nconstexpr bool isVector = false;\n\ntemplate <typename T>\nconstexpr bool isVector<std::vector<T>> = true;\n\nint main() {\n    std::cout << isVector<int> << isVector<std::vector<int>> << \"\\n\"; // 01\n}\n```\n\n## if constexpr\nОбычный `if` внутри шаблона не спасает от ошибок: компилятор проверяет обе ветки. Конструкция `if constexpr` **выбрасывает** ненужную ветку ещё при сборке:\n```cpp\n#include <iostream>\n#include <string>\n#include <type_traits>\n\ntemplate <typename T>\nstd::string describe(const T& x) {\n    if constexpr (std::is_same_v<T, bool>) {\n        return x ? \"да\" : \"нет\";\n    } else if constexpr (std::is_arithmetic_v<T>) {\n        return \"число \" + std::to_string(x);\n    } else {\n        return \"текст \" + x;\n    }\n}\n\nint main() {\n    std::cout << describe(true) << \"\\n\";                // да\n    std::cout << describe(7) << \"\\n\";                   // число 7\n    std::cout << describe(std::string(\"кот\")) << \"\\n\";  // текст кот\n}\n```\nС обычным `if` вызов `describe(7)` не собрался бы: сложить текст и число нельзя. Порядок важен: `bool` проверяем раньше чисел, потому что он тоже арифметический тип.\n\nРаньше для этого писали несколько специализаций. Теперь вся логика в одном месте. Правило: условие про **тип** — `if constexpr`, условие про **значение** — обычный `if`.\n\n## Вариативные шаблоны\nВы уже вызывали функции с любым числом аргументов: `std::format`, `make_unique`, `emplace_back`. Это **вариативные шаблоны**. Три точки обозначают **пакет** — список из нуля и более элементов:\n```cpp\n#include <iostream>\n#include <string>\n\nvoid print() {              // остановка: аргументы кончились\n    std::cout << \"\\n\";\n}\n\ntemplate <typename First, typename... Rest>\nvoid print(const First& first, const Rest&... rest) {\n    std::cout << first << \" \";\n    print(rest...);         // остальные, на один меньше\n}\n\ntemplate <typename... Args>\nstd::size_t count(const Args&...) {\n    return sizeof...(Args);\n}\n\nint main() {\n    print(1, 2.5, \"три\");              // 1 2.5 три\n    std::cout << count('a', 2) << \"\\n\"; // 2\n}\n```\nРазберём по частям:\n- `typename... Rest` — пакет **типов**;\n- `const Rest&... rest` — пакет **параметров**;\n- `rest...` — **раскрытие**: элементы подставляются через запятую;\n- `sizeof...(Args)` — количество элементов.\n\nПервый аргумент отделяется, остальные идут в следующий вызов. Функция-остановка должна стоять **выше** шаблона. Это похоже на рекурсию, но все версии функции создаёт компилятор.\n\nПакет можно передать дальше без копий, так внутри устроен `make_unique`:\n```cpp\n#include <iostream>\n#include <string>\n#include <utility>\n\ntemplate <typename T, typename... Args>\nT build(Args&&... args) {\n    return T(std::forward<Args>(args)...);\n}\n\nint main() {\n    std::cout << build<std::string>(3, 'z') << \"\\n\"; // zzz\n}\n```\n\n## Свёртки\nЧасто рекурсия не нужна. **Свёртка** ставит операцию между всеми элементами пакета. Она всегда пишется в круглых скобках:\n```cpp\n#include <iostream>\n\ntemplate <typename... Args>\nauto sum(Args... args) {\n    return (args + ...);\n}\n\ntemplate <typename... Args>\nbool allPositive(Args... args) {\n    return ((args > 0) && ...);\n}\n\ntemplate <typename... Args>\nvoid show(const Args&... args) {\n    ((std::cout << args << \";\"), ...);\n    std::cout << \"\\n\";\n}\n\nint main() {\n    std::cout << sum(1, 2, 3, 4) << \"\\n\";         // 10\n    std::cout << allPositive(5, -1, 2) << \"\\n\";   // 0\n    show(\"a\", 7, 1.5);                            // a;7;1.5;\n}\n```\nПоследняя запись — свёртка **через запятую**: действие выполняется для каждого аргумента слева направо. Самый полезный приём из всех.\n\nВызов `sum()` без аргументов не соберётся: непонятно, чему равна пустая сумма. Дайте начальное значение: `(0 + ... + args)`. Для `&&` пустой пакет даёт `true`, для `||` — `false`.\n\n## Типичные ошибки\n- Ждать, что `constexpr`-функция всегда выполняется при сборке. Гарантию дают только `constexpr`-переменная, `static_assert` и `consteval`.\n- Проверять тип обычным `if`: лишняя ветка не соберётся.\n- Забыть скобки вокруг свёртки: `return args + ...;` — ошибка.\n- Считать всё подряд при компиляции: сборка замедляется, а выигрыш может быть незаметен.\n\n## Итоги\n- `constexpr` — может быть посчитано при сборке, `consteval` — только при сборке.\n- `static_assert` проверяет условие и ничего не стоит при работе.\n- `type_traits` отвечает на вопросы о типах.\n- `if constexpr` выбрасывает ненужную ветку шаблона.\n- `typename... Args` — пакет, `sizeof...` — его размер.\n- Свёртка `(args + ...)` применяет операцию ко всем, `((действие), ...)` повторяет действие.",
  "tasks": [
   {
    "q": "Напишите constexpr-функцию triangle, которая возвращает сумму чисел от 1 до n с помощью цикла. Проверки static_assert в заготовке должны пройти, иначе программа не соберётся.\n\nВходные данные:\nОдно целое число n (от 0 до 1000000).\n\nВыходные данные:\nОдно целое число — сумма.",
    "lang": "cpp",
    "starter": "#include <iostream>\n\nconstexpr long long triangle(int n) {\n    return 0;\n}\n\nstatic_assert(triangle(4) == 10, \"1 + 2 + 3 + 4 должно быть 10\");\nstatic_assert(triangle(0) == 0, \"пустая сумма равна 0\");\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::cout << triangle(n) << \"\\n\";\n}",
    "solution": "#include <iostream>\n\nconstexpr long long triangle(int n) {\n    long long sum = 0;\n    for (int i = 1; i <= n; i++) {\n        sum += i;\n    }\n    return sum;\n}\n\nstatic_assert(triangle(4) == 10, \"1 + 2 + 3 + 4 должно быть 10\");\nstatic_assert(triangle(0) == 0, \"пустая сумма равна 0\");\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::cout << triangle(n) << \"\\n\";\n}",
    "method": "Одна функция работает дважды: при сборке её вызывает static_assert, а во время работы — main с числом пользователя. Ошибка в цикле обнаружится ещё до запуска.",
    "tests": [
     {
      "input": "4",
      "expected": "10"
     },
     {
      "input": "0",
      "expected": "0"
     },
     {
      "input": "1000000",
      "expected": "500000500000"
     }
    ]
   },
   {
    "q": "Постройте при компиляции таблицу простых чисел до 10000: constexpr-функция возвращает std::array<bool, 10001>, где true стоит у простых чисел. Отвечайте на запросы по таблице.\n\nВходные данные:\nЦелые числа через пробел до конца ввода (от 1 до 100 чисел, от 0 до 10000).\n\nВыходные данные:\nДля каждого числа слово «простое» или «нет» на отдельной строке. В последней строке «Простых: K» — сколько их было в запросах.",
    "lang": "cpp",
    "starter": "#include <array>\n#include <iostream>\n\nconstexpr std::array<bool, 10001> makePrimes() {\n    std::array<bool, 10001> prime{};\n    // вычёркивайте кратные\n    return prime;\n}\n\nconstexpr auto primes = makePrimes();\n\nint main() {\n}",
    "solution": "#include <array>\n#include <iostream>\n\nconstexpr std::array<bool, 10001> makePrimes() {\n    std::array<bool, 10001> prime{};\n    for (int i = 2; i <= 10000; i++) {\n        prime[i] = true;\n    }\n    for (int i = 2; i * i <= 10000; i++) {\n        if (prime[i]) {\n            for (int j = i * i; j <= 10000; j += i) {\n                prime[j] = false;\n            }\n        }\n    }\n    return prime;\n}\n\nconstexpr auto primes = makePrimes();\nstatic_assert(primes[97] && !primes[91]);\n\nint main() {\n    int x = 0, count = 0;\n    while (std::cin >> x) {\n        if (primes[x]) {\n            count++;\n            std::cout << \"простое\\n\";\n        } else {\n            std::cout << \"нет\\n\";\n        }\n    }\n    std::cout << \"Простых: \" << count << \"\\n\";\n}",
    "method": "Это решето Эратосфена: для каждого простого вычёркиваем кратные, начиная с его квадрата. Таблица попадает в программу готовой, и ответ на запрос — одно обращение к массиву. Число 1 простым не считается.",
    "tests": [
     {
      "input": "2 1 9973",
      "expected": "простое\nнет\nпростое\nПростых: 2"
     },
     {
      "input": "0 4",
      "expected": "нет\nнет\nПростых: 0"
     },
     {
      "input": "10000 7",
      "expected": "нет\nпростое\nПростых: 1"
     }
    ]
   },
   {
    "q": "Оператор switch не работает со строками, но работает с числами. Напишите constexpr-функцию hash от std::string_view и выбирайте команду через switch, где в case стоят hash(\"add\") и другие. Правило: начните с числа 5381, для каждого символа умножайте на 33 и прибавляйте код символа, тип unsigned int.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n команд: «add X», «mul X», «neg» или любое другое слово без числа. X от -100 до 100. Результат помещается в long long.\n\nВыходные данные:\nПосле каждой команды значение счётчика, который сначала равен 0. Для незнакомой команды слово «неизвестно».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <string_view>\n\nconstexpr unsigned int hash(std::string_view s) {\n    return 0;\n}\n\nint main() {\n    long long value = 0;\n    // switch (hash(command)) { case hash(\"add\"): ... }\n}",
    "solution": "#include <iostream>\n#include <string>\n#include <string_view>\n\nconstexpr unsigned int hash(std::string_view s) {\n    unsigned int h = 5381;\n    for (char c : s) {\n        h = h * 33 + static_cast<unsigned char>(c);\n    }\n    return h;\n}\n\nint main() {\n    long long value = 0;\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string command;\n        std::cin >> command;\n        long long x = 0;\n        switch (hash(command)) {\n            case hash(\"add\"):\n                std::cin >> x;\n                value += x;\n                break;\n            case hash(\"mul\"):\n                std::cin >> x;\n                value *= x;\n                break;\n            case hash(\"neg\"):\n                value = -value;\n                break;\n            default:\n                std::cout << \"неизвестно\\n\";\n                continue;\n        }\n        std::cout << value << \"\\n\";\n    }\n}",
    "method": "В case разрешены только константы времени компиляции, и constexpr-функция их даёт. Та же функция считает число для введённой команды во время работы. Если две команды в case случайно получат одинаковое число, компилятор сообщит об ошибке.",
    "tests": [
     {
      "input": "4\nadd 5\nmul 3\nneg\nstop",
      "expected": "5\n15\n-15\nнеизвестно"
     },
     {
      "input": "2\ndda\nadd -7",
      "expected": "неизвестно\n-7"
     },
     {
      "input": "1\nneg",
      "expected": "0"
     }
    ]
   },
   {
    "q": "Напишите одну шаблонную функцию toText, которая превращает значение в текст: bool — слова true или false, целое число — как есть, дробное — с одним знаком после точки, строка — в двойных кавычках. Выберите код через if constexpr.\n\nВходные данные:\nВ первой строке 0 или 1, во второй целое число, в третьей дробное, в четвёртой слово.\n\nВыходные данные:\nОдна строка: четыре текста через запятую и пробел внутри квадратных скобок.",
    "lang": "cpp",
    "starter": "#include <format>\n#include <iostream>\n#include <string>\n#include <type_traits>\n\ntemplate <typename T>\nstd::string toText(const T& x) {\n    // if constexpr ...\n    return \"\";\n}\n\nint main() {\n    bool flag = false;\n    int number = 0;\n    double real = 0;\n    std::string word;\n    std::cin >> flag >> number >> real >> word;\n    std::cout << \"[\" << toText(flag) << \", \" << toText(number) << \", \"\n              << toText(real) << \", \" << toText(word) << \"]\\n\";\n}",
    "solution": "#include <format>\n#include <iostream>\n#include <string>\n#include <type_traits>\n\ntemplate <typename T>\nstd::string toText(const T& x) {\n    if constexpr (std::is_same_v<T, bool>) {\n        return x ? \"true\" : \"false\";\n    } else if constexpr (std::is_integral_v<T>) {\n        return std::to_string(x);\n    } else if constexpr (std::is_floating_point_v<T>) {\n        return std::format(\"{:.1f}\", x);\n    } else {\n        return \"\\\"\" + x + \"\\\"\";\n    }\n}\n\nint main() {\n    bool flag = false;\n    int number = 0;\n    double real = 0;\n    std::string word;\n    std::cin >> flag >> number >> real >> word;\n    std::cout << \"[\" << toText(flag) << \", \" << toText(number) << \", \"\n              << toText(real) << \", \" << toText(word) << \"]\\n\";\n}",
    "method": "С обычным if функция не собралась бы: к числу нельзя приклеить кавычки. Ветка с bool стоит первой, потому что bool тоже считается целым типом.",
    "tests": [
     {
      "input": "1\n42\n2.5\ncat",
      "expected": "[true, 42, 2.5, \"cat\"]"
     },
     {
      "input": "0\n-1\n3\nx",
      "expected": "[false, -1, 3.0, \"x\"]"
     },
     {
      "input": "1\n0\n-0.75\nдом",
      "expected": "[true, 0, -0.8, \"дом\"]"
     }
    ]
   },
   {
    "q": "Напишите вариативный шаблон join: первый параметр — разделитель, дальше любое количество значений разных типов. Функция возвращает строку, где значения соединены разделителем. Лишнего разделителя в конце быть не должно.\n\nВходные данные:\nВ первой строке разделитель — один символ без пробелов. Во второй имя (слово), возраст (целое число) и город (слово) через пробел.\n\nВыходные данные:\nТри строки: соединены все три значения; соединены имя и город; одно имя.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <sstream>\n#include <string>\n\n// template <typename First, typename... Rest>\n// std::string join(...)\n\nint main() {\n    std::string sep, name, city;\n    int age = 0;\n    std::cin >> sep >> name >> age >> city;\n    std::cout << join(sep, name, age, city) << \"\\n\";\n    std::cout << join(sep, name, city) << \"\\n\";\n    std::cout << join(sep, name) << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <sstream>\n#include <string>\n\ntemplate <typename First, typename... Rest>\nstd::string join(const std::string& sep, const First& first, const Rest&... rest) {\n    std::ostringstream out;\n    out << first;\n    ((out << sep << rest), ...);\n    return out.str();\n}\n\nint main() {\n    std::string sep, name, city;\n    int age = 0;\n    std::cin >> sep >> name >> age >> city;\n    std::cout << join(sep, name, age, city) << \"\\n\";\n    std::cout << join(sep, name, city) << \"\\n\";\n    std::cout << join(sep, name) << \"\\n\";\n}",
    "method": "Первое значение печатаем отдельно, а перед каждым следующим ставим разделитель. Свёртка через запятую повторяет действие для всего пакета, и для пустого пакета не делает ничего.",
    "tests": [
     {
      "input": ";\nAli 20 Dushanbe",
      "expected": "Ali;20;Dushanbe\nAli;Dushanbe\nAli"
     },
     {
      "input": "-\nx 0 y",
      "expected": "x-0-y\nx-y\nx"
     },
     {
      "input": "/\nАнна 35 Казань",
      "expected": "Анна/35/Казань\nАнна/Казань\nАнна"
     }
    ]
   },
   {
    "q": "Напишите три функции на свёртках, которые принимают границы lo и hi и любое количество чисел: countInside — сколько чисел попало в отрезок, allInside — все ли попали, clampedSum — сумма, в которой число меньше lo считается как lo, а больше hi — как hi.\n\nВходные данные:\nВ первой строке два целых числа lo и hi (lo не больше hi), во второй пять целых чисел. Все от -1000 до 1000.\n\nВыходные данные:\nТри строки: «Внутри: K», «Все: да» или «Все: нет», «Сумма: S».",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <iostream>\n\ntemplate <typename... Args>\nint countInside(int lo, int hi, Args... args) {\n    return 0; // начальное значение: (0 + ... + действие)\n}\n\nint main() {\n    int lo = 0, hi = 0, a = 0, b = 0, c = 0, d = 0, e = 0;\n    std::cin >> lo >> hi >> a >> b >> c >> d >> e;\n    std::cout << \"Внутри: \" << countInside(lo, hi, a, b, c, d, e) << \"\\n\";\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n\ntemplate <typename... Args>\nint countInside(int lo, int hi, Args... args) {\n    return (0 + ... + (args >= lo && args <= hi ? 1 : 0));\n}\n\ntemplate <typename... Args>\nbool allInside(int lo, int hi, Args... args) {\n    return ((args >= lo && args <= hi) && ...);\n}\n\ntemplate <typename... Args>\nint clampedSum(int lo, int hi, Args... args) {\n    return (0 + ... + std::clamp(args, lo, hi));\n}\n\nint main() {\n    int lo = 0, hi = 0, a = 0, b = 0, c = 0, d = 0, e = 0;\n    std::cin >> lo >> hi >> a >> b >> c >> d >> e;\n    std::cout << \"Внутри: \" << countInside(lo, hi, a, b, c, d, e) << \"\\n\";\n    std::cout << \"Все: \" << (allInside(lo, hi, a, b, c, d, e) ? \"да\" : \"нет\") << \"\\n\";\n    std::cout << \"Сумма: \" << clampedSum(lo, hi, a, b, c, d, e) << \"\\n\";\n}",
    "method": "Под свёртку попадает не только сам элемент, но и любое выражение с ним. Начальный ноль позволяет вызвать функцию и без чисел. Функция std::clamp(x, lo, hi) из библиотеки algorithm прижимает число к границам, но то же самое можно написать тернарной операцией.",
    "tests": [
     {
      "input": "0 10\n5 -3 12 10 0",
      "expected": "Внутри: 3\nВсе: нет\nСумма: 25"
     },
     {
      "input": "-5 5\n1 2 3 4 5",
      "expected": "Внутри: 5\nВсе: да\nСумма: 15"
     },
     {
      "input": "7 7\n0 0 0 0 100",
      "expected": "Внутри: 0\nВсе: нет\nСумма: 35"
     }
    ]
   },
   {
    "q": "Напишите шаблон Matrix с размерами-параметрами и умножение матриц. Размеры должны проверяться при компиляции: умножать можно, только если столбцов первой матрицы столько же, сколько строк у второй. Каждый элемент результата — сумма произведений строки первой на столбец второй.\n\nВходные данные:\nДве строки по три целых числа — матрица 2 на 3. Затем три строки по два числа — матрица 3 на 2. Числа от -100 до 100.\n\nВыходные данные:\nПроизведение первой на вторую: две строки по два числа через пробел. Затем произведение второй на первую: три строки по три числа.",
    "lang": "cpp",
    "starter": "#include <array>\n#include <iostream>\n\ntemplate <std::size_t R, std::size_t C>\nstruct Matrix {\n    static_assert(R > 0 && C > 0, \"размеры должны быть больше нуля\");\n    std::array<std::array<int, C>, R> cells{};\n};\n\n// operator* с тремя параметрами шаблона: R, N, C\n\nint main() {\n    Matrix<2, 3> a;\n    Matrix<3, 2> b;\n}",
    "solution": "#include <array>\n#include <iostream>\n\ntemplate <std::size_t R, std::size_t C>\nstruct Matrix {\n    static_assert(R > 0 && C > 0, \"размеры должны быть больше нуля\");\n    std::array<std::array<int, C>, R> cells{};\n\n    void read() {\n        for (auto& row : cells) {\n            for (int& x : row) {\n                std::cin >> x;\n            }\n        }\n    }\n    void print() const {\n        for (const auto& row : cells) {\n            for (std::size_t c = 0; c < C; c++) {\n                std::cout << (c > 0 ? \" \" : \"\") << row[c];\n            }\n            std::cout << \"\\n\";\n        }\n    }\n};\n\ntemplate <std::size_t R, std::size_t N, std::size_t C>\nconstexpr Matrix<R, C> operator*(const Matrix<R, N>& a, const Matrix<N, C>& b) {\n    Matrix<R, C> result;\n    for (std::size_t r = 0; r < R; r++) {\n        for (std::size_t c = 0; c < C; c++) {\n            for (std::size_t k = 0; k < N; k++) {\n                result.cells[r][c] += a.cells[r][k] * b.cells[k][c];\n            }\n        }\n    }\n    return result;\n}\n\nint main() {\n    Matrix<2, 3> a;\n    Matrix<3, 2> b;\n    a.read();\n    b.read();\n    (a * b).print();\n    (b * a).print();\n}",
    "method": "Общий размер N стоит в обоих параметрах, поэтому для неподходящих матриц оператора просто не существует, и ошибка видна при сборке. Размер результата компилятор выводит сам. Проверять размеры во время работы не нужно.",
    "tests": [
     {
      "input": "1 2 3\n4 5 6\n1 0\n0 1\n1 1",
      "expected": "4 5\n10 11\n1 2 3\n4 5 6\n5 7 9"
     },
     {
      "input": "1 0 0\n0 1 0\n7 8\n9 10\n11 12",
      "expected": "7 8\n9 10\n7 8 0\n9 10 0\n11 12 0"
     },
     {
      "input": "0 0 0\n0 0 0\n1 1\n1 1\n1 1",
      "expected": "0 0\n0 0\n0 0 0\n0 0 0\n0 0 0"
     }
    ]
   },
   {
    "q": "Напишите шаблонные функции total и depth для числа, вектора чисел, вектора векторов и так далее. Первая возвращает сумму всех чисел, вторая — глубину вложенности: у числа 0, у вектора чисел 1. Понадобятся своя проверка isVector и if constexpr.\n\nВходные данные:\nВ первой строке два целых числа n и m (от 1 до 50). Дальше n строк по m целых чисел (от -1000 до 1000).\n\nВыходные данные:\nЧетыре строки: сумма первой строки таблицы, сумма всей таблицы, глубина первого числа таблицы и глубина всей таблицы.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <vector>\n\ntemplate <typename T>\nconstexpr bool isVector = false;\n\n// специализация isVector\n\ntemplate <typename T>\nint total(const T& x) {\n    return 0;\n}\n\ntemplate <typename T>\nconstexpr int depth() {\n    return 0; // для вектора: 1 + глубина его элемента, тип элемента — typename T::value_type\n}\n\nint main() {\n    int n = 0, m = 0;\n    std::cin >> n >> m;\n    std::vector<std::vector<int>> table(n, std::vector<int>(m));\n}",
    "solution": "#include <iostream>\n#include <vector>\n\ntemplate <typename T>\nconstexpr bool isVector = false;\n\ntemplate <typename T>\nconstexpr bool isVector<std::vector<T>> = true;\n\ntemplate <typename T>\nint total(const T& x) {\n    if constexpr (isVector<T>) {\n        int sum = 0;\n        for (const auto& item : x) {\n            sum += total(item);\n        }\n        return sum;\n    } else {\n        return x;\n    }\n}\n\ntemplate <typename T>\nconstexpr int depth() {\n    if constexpr (isVector<T>) {\n        return 1 + depth<typename T::value_type>();\n    } else {\n        return 0;\n    }\n}\n\nstatic_assert(depth<std::vector<std::vector<std::vector<int>>>>() == 3);\n\nint main() {\n    int n = 0, m = 0;\n    std::cin >> n >> m;\n    std::vector<std::vector<int>> table(n, std::vector<int>(m));\n    for (auto& row : table) {\n        for (int& x : row) {\n            std::cin >> x;\n        }\n    }\n    std::cout << total(table[0]) << \"\\n\";\n    std::cout << total(table) << \"\\n\";\n    std::cout << depth<int>() << \"\\n\";\n    std::cout << depth<std::vector<std::vector<int>>>() << \"\\n\";\n}",
    "method": "Функция вызывает сама себя для элементов, и на каждом уровне тип проще. Остановку задаёт if constexpr: для числа цикл по элементам даже не попадает в программу. Глубина зависит только от типа, поэтому её можно проверить через static_assert.",
    "tests": [
     {
      "input": "2 3\n1 2 3\n4 5 6",
      "expected": "6\n21\n0\n2"
     },
     {
      "input": "1 1\n-7",
      "expected": "-7\n-7\n0\n2"
     },
     {
      "input": "3 2\n10 20\n0 0\n-5 -5",
      "expected": "30\n20\n0\n2"
     }
    ]
   },
   {
    "q": "Напишите упрощённый std::format — вариативную функцию fill. Она по очереди заменяет пары символов {} в тексте на аргументы. Если аргументов не хватило, лишние {} остаются как есть. Если аргументы остались, в конец добавляется текст « (лишних: K)».\n\nВходные данные:\nВ первой строке шаблон текста. Во второй имя (слово), целое число и дробное число через пробел, дробное имеет не больше двух знаков после точки.\n\nВыходные данные:\nДве строки: шаблон, заполненный всеми тремя значениями, и шаблон, заполненный только именем.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <sstream>\n#include <string>\n\n// остановка: аргументов больше нет\nstd::string fill(std::string text) {\n    return text;\n}\n\n// вариативный шаблон fill(text, first, rest...)\n\nint main() {\n    std::string text, name;\n    int number = 0;\n    double real = 0;\n    std::getline(std::cin, text);\n    std::cin >> name >> number >> real;\n}",
    "solution": "#include <iostream>\n#include <sstream>\n#include <string>\n\nstd::string fill(std::string text) {\n    return text;\n}\n\ntemplate <typename First, typename... Rest>\nstd::string fill(std::string text, const First& first, const Rest&... rest) {\n    std::size_t pos = text.find(\"{}\");\n    if (pos == std::string::npos) {\n        return text + \" (лишних: \" + std::to_string(1 + sizeof...(rest)) + \")\";\n    }\n    std::ostringstream out;\n    out << text.substr(0, pos) << first;\n    return out.str() + fill(text.substr(pos + 2), rest...);\n}\n\nint main() {\n    std::string text, name;\n    int number = 0;\n    double real = 0;\n    std::getline(std::cin, text);\n    std::cin >> name >> number >> real;\n    std::cout << fill(text, name, number, real) << \"\\n\";\n    std::cout << fill(text, name) << \"\\n\";\n}",
    "method": "Первый аргумент встаёт на место первых скобок, остальной текст заполняет следующий вызов с меньшим пакетом. Готовую часть не просматриваем повторно, поэтому скобки внутри имени не испортят результат. Размер оставшегося пакета даёт sizeof...",
    "tests": [
     {
      "input": "{}: {} шт. по {}\nХлеб 3 4.5",
      "expected": "Хлеб: 3 шт. по 4.5\nХлеб: {} шт. по {}"
     },
     {
      "input": "Привет, {}!\nАли 1 2.25",
      "expected": "Привет, Али! (лишних: 2)\nПривет, Али!"
     },
     {
      "input": "Пусто\nx 0 0.5",
      "expected": "Пусто (лишних: 3)\nПусто (лишних: 1)"
     }
    ]
   },
   {
    "q": "Напишите вариативную функцию check: она принимает пароль и любое количество правил-лямбд, каждая возвращает bool. Функция применяет все правила по порядку и печатает номера нарушенных. Правила: 1 — длина не меньше 8; 2 — есть цифра; 3 — есть большая латинская буква; 4 — нет двух одинаковых символов подряд.\n\nВходные данные:\nОдна или несколько строк до конца ввода, в каждой один пароль из латинских букв, цифр и знаков без пробелов.\n\nВыходные данные:\nДля каждого пароля «ПАРОЛЬ: ок» или «ПАРОЛЬ: нарушены N N» с номерами правил по возрастанию.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <vector>\n\ntemplate <typename... Rules>\nstd::vector<int> check(const std::string& password, const Rules&... rules) {\n    std::vector<int> broken;\n    int number = 0;\n    // свёртка через запятую\n    return broken;\n}\n\nint main() {\n    std::string password;\n    while (std::cin >> password) {\n    }\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <string>\n#include <vector>\n\ntemplate <typename... Rules>\nstd::vector<int> check(const std::string& password, const Rules&... rules) {\n    std::vector<int> broken;\n    int number = 0;\n    auto apply = [&](const auto& rule) {\n        number++;\n        if (!rule(password)) {\n            broken.push_back(number);\n        }\n    };\n    (apply(rules), ...);\n    return broken;\n}\n\nint main() {\n    auto longEnough = [](const std::string& s) { return s.size() >= 8; };\n    auto hasDigit = [](const std::string& s) {\n        return std::any_of(s.begin(), s.end(), [](char c) { return c >= '0' && c <= '9'; });\n    };\n    auto hasUpper = [](const std::string& s) {\n        return std::any_of(s.begin(), s.end(), [](char c) { return c >= 'A' && c <= 'Z'; });\n    };\n    auto noPairs = [](const std::string& s) {\n        for (std::size_t i = 1; i < s.size(); i++) {\n            if (s[i] == s[i - 1]) {\n                return false;\n            }\n        }\n        return true;\n    };\n    std::string password;\n    while (std::cin >> password) {\n        auto broken = check(password, longEnough, hasDigit, hasUpper, noPairs);\n        std::cout << password << \": \";\n        if (broken.empty()) {\n            std::cout << \"ок\";\n        } else {\n            std::cout << \"нарушены\";\n            for (int number : broken) {\n                std::cout << \" \" << number;\n            }\n        }\n        std::cout << \"\\n\";\n    }\n}",
    "method": "У каждой лямбды свой тип, поэтому в обычный вектор их без std::function не сложить, а пакет принимает любые. Свёртка через запятую выполняет правила строго слева направо, и номера получаются верными. Новое правило добавляется одним аргументом.",
    "tests": [
     {
      "input": "Secret12\nhello",
      "expected": "Secret12: ок\nhello: нарушены 1 2 3 4"
     },
     {
      "input": "AAaabbcc11",
      "expected": "AAaabbcc11: нарушены 4"
     },
     {
      "input": "password1\nAb1",
      "expected": "password1: нарушены 3 4\nAb1: нарушены 1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем constexpr-переменная отличается от const-переменной?",
    "o": [
     "Её можно менять один раз",
     "Её значение известно при компиляции",
     "Она хранится в куче",
     "Она видна во всех файлах"
    ],
    "a": 1,
    "e": "Значение const может стать известно только при запуске, например после ввода."
   },
   {
    "q": "Когда выполняется constexpr-функция с обычной переменной в аргументе?",
    "o": [
     "Никогда, программа не соберётся",
     "Во время работы программы",
     "Только при компиляции",
     "Один раз перед main"
    ],
    "a": 1,
    "e": "constexpr-функция умеет работать в обоих режимах."
   },
   {
    "q": "Что особенного в consteval-функции?",
    "o": [
     "Она не может иметь параметров",
     "Её можно вызвать только при компиляции",
     "Она всегда возвращает bool",
     "Её результат можно изменить"
    ],
    "a": 1,
    "e": "Аргументы такой функции должны быть известны заранее."
   },
   {
    "q": "Что делает static_assert(sizeof(int) >= 4)?",
    "o": [
     "Останавливает сборку, если условие ложно",
     "Проверяет условие при каждом запуске",
     "Бросает исключение, если условие ложно",
     "Увеличивает размер типа int"
    ],
    "a": 0,
    "e": "В готовой программе от этой проверки не остаётся ничего."
   },
   {
    "q": "Чем if constexpr отличается от обычного if в шаблоне?",
    "o": [
     "Проверяет условие дважды",
     "Работает только с числами",
     "Не может иметь ветку else",
     "Ненужная ветка не компилируется"
    ],
    "a": 3,
    "e": "Поэтому в ветках можно писать код, который годится не для всех типов."
   },
   {
    "q": "Чему равно std::is_integral_v<bool>?",
    "o": [
     "true",
     "false",
     "Ошибка компиляции",
     "Зависит от значения"
    ],
    "a": 0,
    "e": "bool и char считаются целыми типами, поэтому bool проверяют раньше."
   },
   {
    "q": "Что обозначает sizeof...(Args)?",
    "o": [
     "Сумму размеров типов в байтах",
     "Размер первого типа в пакете",
     "Количество типов в пакете",
     "Самый большой размер в пакете"
    ],
    "a": 2,
    "e": "Это число аргументов, а не байты."
   },
   {
    "q": "Чему равно sum(2, 3, 4), если тело функции — return (args * ...);?",
    "o": [
     "9",
     "24",
     "234",
     "20"
    ],
    "a": 1,
    "e": "Свёртка ставит знак умножения между всеми аргументами: 2 * 3 * 4."
   },
   {
    "q": "Что делает запись ((std::cout << args << \" \"), ...)?",
    "o": [
     "Печатает только первый аргумент",
     "Складывает все аргументы",
     "Печатает каждый аргумент с пробелом",
     "Печатает количество аргументов"
    ],
    "a": 2,
    "e": "Это свёртка через запятую: действие повторяется для каждого элемента пакета."
   },
   {
    "q": "Почему вызов sum() без аргументов не соберётся, если внутри (args + ...)?",
    "o": [
     "Пустая сумма не имеет значения",
     "Функции нельзя вызывать без аргументов",
     "Пакет не бывает пустым",
     "Свёртка работает только с двумя числами"
    ],
    "a": 0,
    "e": "Помогает начальное значение: (0 + ... + args)."
   }
  ]
 },
 {
  "id": "cpp-5-6",
  "body": "## Две идеи C++20\nШаблон принимает любой тип, и в этом его слабость: неподходящий тип вызывает страницу непонятных ошибок. **Концепты** позволяют написать требования к типу прямо в заголовке.\n\nВторая идея — **ranges**, новая версия алгоритмов. Вместо пары `v.begin(), v.end()` передаётся весь контейнер, а действия соединяются в цепочку, которая читается слева направо.\n\n## concept и requires\n**Концепт** — это именованное условие о типе. Оно вычисляется при компиляции и равно `true` или `false`:\n```cpp\n#include <iostream>\n#include <string>\n#include <type_traits>\n\ntemplate <typename T>\nconcept Number = std::is_arithmetic_v<T>;\n\ntemplate <Number T>\nT twice(T x) {\n    return x * 2;\n}\n\nint main() {\n    std::cout << twice(21) << \" \" << twice(1.5) << \"\\n\"; // 42 3\n    std::cout << Number<std::string> << \"\\n\";            // 0\n}\n```\nСлово `Number` стоит на месте `typename`: «T — не любой тип, а число». Попробуем нарушить требование:\n```cpp\n#include <string>\n#include <type_traits>\n\ntemplate <typename T>\nconcept Number = std::is_arithmetic_v<T>;\n\ntemplate <Number T>\nT twice(T x) { return x * 2; }\n\nint main() {\n    twice(std::string(\"два\")); // ошибка компиляции: std::string не Number\n}\n```\nКомпилятор скажет коротко: требование `Number` не выполнено. Без концепта он жаловался бы на умножение где-то внутри функции.\n\nОдно и то же требование можно записать по-разному:\n```text\ntemplate <Number T> T f(T x);                    // вместо typename\ntemplate <typename T> requires Number<T> T f(T x); // отдельное условие\nauto f(Number auto x);                           // короткая запись\n```\n\n### Выражение requires\nЧаще важен не тип сам по себе, а что он **умеет**. Выражение `requires` перечисляет действия, которые обязаны собираться:\n```cpp\n#include <concepts>\n#include <iostream>\n#include <string>\n\ntemplate <typename T>\nconcept Animal = requires(const T& a) {\n    a.walk();                                       // есть такой метод\n    { a.name() } -> std::convertible_to<std::string>; // и такой, с таким результатом\n};\n\nstruct Cat {\n    void walk() const { std::cout << \"кот идёт\\n\"; }\n    std::string name() const { return \"Мурка\"; }\n};\n\nvoid stroll(const Animal auto& a) {\n    std::cout << a.name() << \": \";\n    a.walk();\n}\n\nint main() {\n    stroll(Cat{});                       // Мурка: кот идёт\n    std::cout << Animal<int> << \"\\n\";    // 0\n}\n```\nКод внутри `requires` **не выполняется**, проверяется только возможность. Наследовать `Cat` от общего класса не нужно: подходит любой тип с нужными методами.\n\nКонцепты соединяют через `&&` и `||`. По ним работает и перегрузка: из двух подходящих функций выбирается та, у которой требования строже.\n\n## Стандартные концепты\nГотовые концепты лежат в `<concepts>`:\n- `std::integral<T>` — целый тип, `std::floating_point<T>` — дробный;\n- `std::same_as<T, U>` — типы совпадают;\n- `std::convertible_to<T, U>` — T превращается в U;\n- `std::equality_comparable<T>` — есть `==`, `std::totally_ordered<T>` — ещё и `<`, `>`;\n- `std::copyable<T>`, `std::movable<T>` — копируется, перемещается;\n- `std::invocable<F, Args...>` — F можно вызвать с такими аргументами;\n- `std::predicate<F, Args...>` — можно вызвать, и результат логический.\n\n```cpp\n#include <concepts>\n#include <iostream>\n#include <string>\n\nvoid info(std::integral auto x) { std::cout << \"целое \" << x << \"\\n\"; }\nvoid info(std::floating_point auto x) { std::cout << \"дробное \" << x << \"\\n\"; }\n\ntemplate <std::totally_ordered T>\nconst T& larger(const T& a, const T& b) {\n    return a < b ? b : a;\n}\n\nint main() {\n    info(5);    // целое 5\n    info(2.5);  // дробное 2.5\n    std::string a = \"кит\", b = \"кот\";\n    std::cout << larger(a, b) << \"\\n\"; // кот\n}\n```\n> Начинайте с готовых концептов. Свой пишите, когда нужен набор методов из вашей задачи.\n\n## std::ranges\n**Диапазон** (range) — всё, у чего есть начало и конец: вектор, строка, словарь, `span`. В пространстве имён `std::ranges` живут знакомые алгоритмы, которые принимают диапазон целиком:\n```cpp\n#include <algorithm>\n#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> v = {5, 2, 8, 1};\n    std::ranges::sort(v);\n    std::cout << v.front() << \" \" << v.back() << \"\\n\";        // 1 8\n    std::cout << std::ranges::count_if(v, [](int x) { return x > 2; }) << \"\\n\"; // 2\n    std::cout << std::ranges::max(v) << \"\\n\";                 // 8\n    auto it = std::ranges::find(v, 5);\n    std::cout << it - v.begin() << \"\\n\";                      // 2\n    std::cout << std::ranges::binary_search(v, 3) << \"\\n\";    // 0\n}\n```\nЗапись короче, и нельзя случайно передать начало одного вектора и конец другого. Ещё эти алгоритмы проверяют типы концептами, поэтому сообщения об ошибках понятнее.\n\n## views::filter и views::transform\n**Вид** (view) — это взгляд на данные через «очки»: сами данные не копируются и не меняются. Виды лежат в `<ranges>` и соединяются знаком `|`:\n```cpp\n#include <iostream>\n#include <ranges>\n#include <vector>\n\nint main() {\n    std::vector<int> v = {1, 2, 3, 4, 5, 6};\n    auto result = v | std::views::filter([](int x) { return x % 2 == 0; })\n                    | std::views::transform([](int x) { return x * x; });\n    for (int x : result) {\n        std::cout << x << \" \";\n    }\n    std::cout << \"\\n\"; // 4 16 36\n}\n```\nЧитается как конвейер: взять `v`, оставить чётные, возвести в квадрат. Функция `filter` отбирает, `transform` преобразует.\n\nДругие полезные виды:\n- `take(n)` — первые n, `drop(n)` — всё, кроме первых n;\n- `take_while(условие)` — пока условие верно;\n- `reverse` — с конца;\n- `iota(a, b)` — числа от a до b, не включая b; `iota(a)` — без конца;\n- `keys`, `values` — ключи и значения словаря;\n- `split(символ)` — части строки между разделителями.\n\nЧтобы получить настоящий контейнер, закончите цепочку `std::ranges::to`:\n```cpp\n#include <iostream>\n#include <map>\n#include <ranges>\n#include <string>\n#include <vector>\n\nint main() {\n    std::map<std::string, int> stock = {{\"чай\", 3}, {\"сок\", 0}, {\"мёд\", 7}};\n    auto names = stock | std::views::keys | std::ranges::to<std::vector<std::string>>();\n    std::cout << names.size() << \" \" << names[0] << \"\\n\"; // 3 мёд\n\n    std::string line = \"10:20:30\";\n    int sum = 0;\n    for (auto part : line | std::views::split(':')) {\n        sum += std::stoi(part | std::ranges::to<std::string>());\n    }\n    std::cout << sum << \"\\n\"; // 60\n}\n```\n\n## Ленивые вычисления\nСоздание вида **ничего не считает**. Работа идёт по одному элементу, когда цикл его попросит. Добавим печать и увидим порядок:\n```cpp\n#include <iostream>\n#include <ranges>\n#include <vector>\n\nint main() {\n    std::vector<int> v = {1, 2, 3, 4, 5, 6};\n    auto view = v | std::views::transform([](int x) {\n                        std::cout << \"[\" << x << \"]\";\n                        return x * 10;\n                    })\n                  | std::views::take(2);\n    std::cout << \"вид создан\\n\";\n    for (int x : view) {\n        std::cout << x << \" \";\n    }\n    std::cout << \"\\n\";\n}\n// вид создан\n// [1]10 [2]20\n```\nЧисла 3, 4, 5, 6 не обработаны совсем: `take` попросил только два. Промежуточных векторов тоже нет. Благодаря лени возможны **бесконечные** последовательности:\n```cpp\nauto odd = std::views::iota(1) | std::views::filter([](int x) { return x % 2 == 1; });\nfor (int x : odd | std::views::drop(2) | std::views::take(3)) {\n    std::cout << x << \" \";\n}\nstd::cout << \"\\n\"; // 5 7 9\n```\nУ лени есть обратная сторона:\n- обошли вид дважды — функция вызвана дважды для каждого элемента. Нужен результат много раз — сохраните его в вектор;\n- вид не владеет данными. Вектор исчез или вырос — видом пользоваться нельзя;\n- если `filter` стоит после дорогого `transform`, функция может вызываться лишний раз. Сначала отбирайте, потом преобразуйте.\n\n## Проекции\nОтсортировать сотрудников по возрасту — частая задача. Раньше писали компаратор с двумя параметрами. Алгоритмы из `std::ranges` принимают **проекцию** — что взять у элемента перед сравнением:\n```cpp\n#include <algorithm>\n#include <functional>\n#include <iostream>\n#include <string>\n#include <vector>\n\nstruct Worker {\n    std::string name;\n    int age;\n};\n\nint main() {\n    std::vector<Worker> team = {{\"Вера\", 41}, {\"Али\", 25}, {\"Олег\", 33}};\n    std::ranges::sort(team, {}, &Worker::age);\n    std::cout << team[0].name << \"\\n\";               // Али\n    std::ranges::sort(team, std::greater{}, &Worker::age);\n    std::cout << team[0].name << \"\\n\";               // Вера\n    auto it = std::ranges::find(team, \"Олег\", &Worker::name);\n    std::cout << it->age << \"\\n\";                    // 33\n    auto oldest = std::ranges::max(team, {}, &Worker::age);\n    std::cout << oldest.name << \"\\n\";                // Вера\n}\n```\nЗапись `&Worker::age` — указатель на поле: «бери возраст». Пустые скобки `{}` означают обычное сравнение «меньше», `std::greater{}` — по убыванию. Проекцией бывает и метод, и лямбда: `[](const Worker& w) { return w.name.size(); }`.\n\nСортировка по двум полям тоже возможна: пусть лямбда вернёт `std::pair` или `std::tuple`. Ключ «баллы по убыванию, имя по возрастанию» — это пара из минус баллов и имени.\n\n> Обычная сортировка не обещает сохранить порядок равных элементов. Если он важен, берите `std::ranges::stable_sort`.\n\n## Итоги\n- Концепт — именованное требование к типу, ошибка видна сразу в вызове.\n- `requires` проверяет, что выражения собираются, но не выполняет их.\n- Алгоритмы `std::ranges` принимают контейнер целиком и понимают проекции.\n- Виды соединяют знаком `|`, они ленивы и не владеют данными.\n- `std::ranges::to` превращает вид в контейнер.",
  "tasks": [
   {
    "q": "Напишите концепт Number (целые и дробные типы) и шаблонную функцию average с этим концептом: она возвращает среднее двух чисел типа double. Проверки static_assert должны пройти.\n\nВходные данные:\nДва целых числа, затем два дробных, все через пробел (от -1000 до 1000).\n\nВыходные данные:\nДве строки: среднее целых и среднее дробных, с двумя знаками после точки.",
    "lang": "cpp",
    "starter": "#include <concepts>\n#include <iomanip>\n#include <iostream>\n#include <string>\n\n// концепт Number и функция average\n\nstatic_assert(Number<int> && Number<double>);\nstatic_assert(!Number<std::string>);\n\nint main() {\n    int a = 0, b = 0;\n    double x = 0, y = 0;\n    std::cin >> a >> b >> x >> y;\n    std::cout << std::fixed << std::setprecision(2);\n    std::cout << average(a, b) << \"\\n\" << average(x, y) << \"\\n\";\n}",
    "solution": "#include <concepts>\n#include <iomanip>\n#include <iostream>\n#include <string>\n\ntemplate <typename T>\nconcept Number = std::integral<T> || std::floating_point<T>;\n\ntemplate <Number T>\ndouble average(T a, T b) {\n    return (static_cast<double>(a) + b) / 2;\n}\n\nstatic_assert(Number<int> && Number<double>);\nstatic_assert(!Number<std::string>);\n\nint main() {\n    int a = 0, b = 0;\n    double x = 0, y = 0;\n    std::cin >> a >> b >> x >> y;\n    std::cout << std::fixed << std::setprecision(2);\n    std::cout << average(a, b) << \"\\n\" << average(x, y) << \"\\n\";\n}",
    "method": "Концепт собран из двух готовых через «или». Для целых чисел важно перейти к double до деления, иначе дробная часть пропадёт.",
    "tests": [
     {
      "input": "1 2 1.5 2.5",
      "expected": "1.50\n2.00"
     },
     {
      "input": "-3 -4 0 0.5",
      "expected": "-3.50\n0.25"
     },
     {
      "input": "10 10 -1 1",
      "expected": "10.00\n0.00"
     }
    ]
   },
   {
    "q": "Постройте конвейер из видов: из чисел оставьте положительные, возьмите первые k из них и умножьте каждое на 10.\n\nВходные данные:\nВ первой строке два целых числа n и k (от 1 до 1000), во второй n целых чисел через пробел (от -1000 до 1000).\n\nВыходные данные:\nПолученные числа через пробел. Если положительных нет, слово «пусто».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <ranges>\n#include <vector>\n\nint main() {\n    int n = 0, k = 0;\n    std::cin >> n >> k;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    // auto view = v | std::views::filter(...) | ...\n}",
    "solution": "#include <iostream>\n#include <ranges>\n#include <vector>\n\nint main() {\n    int n = 0, k = 0;\n    std::cin >> n >> k;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    auto view = v | std::views::filter([](int x) { return x > 0; })\n                  | std::views::take(k)\n                  | std::views::transform([](int x) { return x * 10; });\n    bool first = true;\n    for (int x : view) {\n        std::cout << (first ? \"\" : \" \") << x;\n        first = false;\n    }\n    std::cout << (first ? \"пусто\\n\" : \"\\n\");\n}",
    "method": "Порядок звеньев важен: take после filter берёт k положительных, а take до filter взял бы k любых чисел. Если элементов меньше k, take просто отдаст все.",
    "tests": [
     {
      "input": "5 2\n-1 4 0 7 9",
      "expected": "40 70"
     },
     {
      "input": "3 10\n1 2 3",
      "expected": "10 20 30"
     },
     {
      "input": "2 1\n-5 0",
      "expected": "пусто"
     }
    ]
   },
   {
    "q": "Отсортируйте участников соревнования: сначала по баллам по убыванию, при равных баллах — по имени по алфавиту. Используйте std::ranges::sort с проекцией.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000). Дальше n строк: имя латинскими буквами и баллы (целое от 0 до 1000). Имена разные.\n\nВыходные данные:\nn строк вида «МЕСТО. имя БАЛЛЫ», места идут подряд с 1.",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <iostream>\n#include <string>\n#include <utility>\n#include <vector>\n\nstruct Player {\n    std::string name;\n    int score;\n};\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<Player> players(n);\n    for (Player& p : players) {\n        std::cin >> p.name >> p.score;\n    }\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <string>\n#include <utility>\n#include <vector>\n\nstruct Player {\n    std::string name;\n    int score;\n};\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<Player> players(n);\n    for (Player& p : players) {\n        std::cin >> p.name >> p.score;\n    }\n    std::ranges::sort(players, {}, [](const Player& p) { return std::pair(-p.score, p.name); });\n    for (int i = 0; i < n; i++) {\n        std::cout << i + 1 << \". \" << players[i].name << \" \" << players[i].score << \"\\n\";\n    }\n}",
    "method": "Проекция превращает участника в ключ — пару из минус баллов и имени. Пары сравниваются сначала по первому значению, потом по второму. Минус меняет порядок баллов на обратный, и отдельный компаратор не нужен.",
    "tests": [
     {
      "input": "4\nOleg 50\nAnna 70\nAli 50\nVera 90",
      "expected": "1. Vera 90\n2. Anna 70\n3. Ali 50\n4. Oleg 50"
     },
     {
      "input": "1\nZed 0",
      "expected": "1. Zed 0"
     },
     {
      "input": "3\nc 1\na 1\nb 1",
      "expected": "1. a 1\n2. b 1\n3. c 1"
     }
    ]
   },
   {
    "q": "Опишите концепт Shape: у типа есть методы area и name, результат area превращается в double, результат name — в std::string. Напишите шаблон printShape с этим концептом и две структуры, Square и Circle, без общего базового класса. Число пи возьмите 3.14.\n\nВходные данные:\nОдна или несколько строк до конца ввода: «square a» или «circle r», числа целые от 1 до 1000.\n\nВыходные данные:\nДля каждой фигуры строка «квадрат: S» или «круг: S» с двумя знаками после точки.",
    "lang": "cpp",
    "starter": "#include <concepts>\n#include <iomanip>\n#include <iostream>\n#include <string>\n\n// концепт Shape, структуры Square и Circle, функция printShape\n\nint main() {\n    std::cout << std::fixed << std::setprecision(2);\n    std::string kind;\n    int size = 0;\n    while (std::cin >> kind >> size) {\n    }\n}",
    "solution": "#include <concepts>\n#include <iomanip>\n#include <iostream>\n#include <string>\n\ntemplate <typename T>\nconcept Shape = requires(const T& s) {\n    { s.area() } -> std::convertible_to<double>;\n    { s.name() } -> std::convertible_to<std::string>;\n};\n\nstruct Square {\n    int side;\n    int area() const { return side * side; }\n    std::string name() const { return \"квадрат\"; }\n};\n\nstruct Circle {\n    int radius;\n    double area() const { return 3.14 * radius * radius; }\n    const char* name() const { return \"круг\"; }\n};\n\nstatic_assert(Shape<Square> && Shape<Circle> && !Shape<int>);\n\nvoid printShape(const Shape auto& s) {\n    std::cout << s.name() << \": \" << static_cast<double>(s.area()) << \"\\n\";\n}\n\nint main() {\n    std::cout << std::fixed << std::setprecision(2);\n    std::string kind;\n    int size = 0;\n    while (std::cin >> kind >> size) {\n        if (kind == \"square\") {\n            printShape(Square{size});\n        } else {\n            printShape(Circle{size});\n        }\n    }\n}",
    "method": "Концепт описывает умения, а не родство: у методов даже могут быть разные типы результата, лишь бы они превращались в нужные. В отличие от виртуальных функций, выбор делается при компиляции. Площадь приводим к double, чтобы целое число тоже напечаталось с двумя знаками.",
    "tests": [
     {
      "input": "square 3\ncircle 10",
      "expected": "квадрат: 9.00\nкруг: 314.00"
     },
     {
      "input": "circle 1",
      "expected": "круг: 3.14"
     },
     {
      "input": "square 1000\nsquare 1",
      "expected": "квадрат: 1000000.00\nквадрат: 1.00"
     }
    ]
   },
   {
    "q": "Возьмите бесконечный ряд чисел 1, 2, 3 и так далее через std::views::iota. Оставьте числа, которые делятся на сумму своих цифр, пропустите первые s таких чисел и выведите следующие k.\n\nВходные данные:\nДва целых числа через пробел: s и k (s от 0 до 1000, k от 1 до 100).\n\nВыходные данные:\nВ первой строке k чисел через пробел, во второй их сумма.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <ranges>\n\nbool isGood(int x) {\n    return false; // x делится на сумму своих цифр\n}\n\nint main() {\n    int s = 0, k = 0;\n    std::cin >> s >> k;\n}",
    "solution": "#include <iostream>\n#include <ranges>\n\nbool isGood(int x) {\n    int digits = 0;\n    for (int y = x; y > 0; y /= 10) {\n        digits += y % 10;\n    }\n    return x % digits == 0;\n}\n\nint main() {\n    int s = 0, k = 0;\n    std::cin >> s >> k;\n    auto numbers = std::views::iota(1) | std::views::filter(isGood)\n                                       | std::views::drop(s)\n                                       | std::views::take(k);\n    int sum = 0;\n    bool first = true;\n    for (int x : numbers) {\n        std::cout << (first ? \"\" : \" \") << x;\n        first = false;\n        sum += x;\n    }\n    std::cout << \"\\n\" << sum << \"\\n\";\n}",
    "method": "Гадать, до какого числа перебирать, не нужно: вид ленив и остановится сам, когда take получит k чисел. Без take цикл по бесконечному ряду не закончился бы. Сумма считается в том же проходе.",
    "tests": [
     {
      "input": "0 12",
      "expected": "1 2 3 4 5 6 7 8 9 10 12 18\n85"
     },
     {
      "input": "9 3",
      "expected": "10 12 18\n40"
     },
     {
      "input": "12 2",
      "expected": "20 21\n41"
     }
    ]
   },
   {
    "q": "Напишите шаблонную функцию show с тремя перегрузками на концептах: для целых чисел печатается «целое X», для строк — «строка S (длина L)», для остальных диапазонов — «набор из K: » и элементы через пробел.\n\nВходные данные:\nВ первой строке целое число, во второй слово латинскими буквами, в третьей целое число n (от 1 до 100), в четвёртой n целых чисел через пробел.\n\nВыходные данные:\nТри строки: число, слово и набор чисел в указанном виде.",
    "lang": "cpp",
    "starter": "#include <concepts>\n#include <iostream>\n#include <ranges>\n#include <string>\n#include <vector>\n\nvoid show(std::integral auto x) {\n    std::cout << \"целое \" << x << \"\\n\";\n}\n\n// перегрузка для std::string и перегрузка с std::ranges::sized_range\n\nint main() {\n    int x = 0, n = 0;\n    std::string word;\n    std::cin >> x >> word >> n;\n    std::vector<int> v(n);\n    for (int& item : v) {\n        std::cin >> item;\n    }\n    show(x);\n    show(word);\n    show(v);\n}",
    "solution": "#include <concepts>\n#include <iostream>\n#include <ranges>\n#include <string>\n#include <vector>\n\ntemplate <typename T>\nconcept Text = std::same_as<T, std::string>;\n\ntemplate <typename T>\nconcept Collection = std::ranges::sized_range<T> && !Text<T>;\n\nvoid show(std::integral auto x) {\n    std::cout << \"целое \" << x << \"\\n\";\n}\n\nvoid show(const Text auto& s) {\n    std::cout << \"строка \" << s << \" (длина \" << s.size() << \")\\n\";\n}\n\nvoid show(const Collection auto& items) {\n    std::cout << \"набор из \" << std::ranges::size(items) << \":\";\n    for (const auto& item : items) {\n        std::cout << \" \" << item;\n    }\n    std::cout << \"\\n\";\n}\n\nint main() {\n    int x = 0, n = 0;\n    std::string word;\n    std::cin >> x >> word >> n;\n    std::vector<int> v(n);\n    for (int& item : v) {\n        std::cin >> item;\n    }\n    show(x);\n    show(word);\n    show(v);\n}",
    "method": "Строка — тоже диапазон символов, поэтому из «наборов» её исключаем явно. Концепт sized_range означает диапазон, у которого можно узнать размер. Подойдут и set, и array, менять функцию не придётся.",
    "tests": [
     {
      "input": "5\ncat\n3\n1 2 3",
      "expected": "целое 5\nстрока cat (длина 3)\nнабор из 3: 1 2 3"
     },
     {
      "input": "-10\na\n1\n0",
      "expected": "целое -10\nстрока a (длина 1)\nнабор из 1: 0"
     },
     {
      "input": "0\nconcept\n2\n7 7",
      "expected": "целое 0\nстрока concept (длина 7)\nнабор из 2: 7 7"
     }
    ]
   },
   {
    "q": "Проверка числа стоит дорого, и программа считает, сколько раз её вызвали. Нужны первые k чисел, которые проходят проверку. Сейчас программа проверяет все числа. Перепишите выбор на ленивые виды, чтобы проверок было не больше, чем нужно. Функцию check не меняйте.\n\nВходные данные:\nВ первой строке два целых числа n и k (k от 1 до n, n до 1000), во второй n целых чисел через пробел (от 1 до 1000). Подходящих чисел не меньше k.\n\nВыходные данные:\nДве строки: найденные числа через пробел и «Проверок: C», где C — номер места, на котором стоит последнее найденное число (считая с 1).",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <vector>\n\nint calls = 0;\n\nbool check(int x) {\n    calls++;\n    return x % 7 == 0;\n}\n\nint main() {\n    int n = 0, k = 0;\n    std::cin >> n >> k;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    std::vector<int> good;\n    for (int x : v) {\n        if (check(x)) {\n            good.push_back(x);\n        }\n    }\n    for (int i = 0; i < k; i++) {\n        std::cout << (i > 0 ? \" \" : \"\") << good[i];\n    }\n    std::cout << \"\\nПроверок: \" << calls << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <ranges>\n#include <vector>\n\nint calls = 0;\n\nbool check(int x) {\n    calls++;\n    return x % 7 == 0;\n}\n\nint main() {\n    int n = 0, k = 0;\n    std::cin >> n >> k;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    int found = 0;\n    for (int x : v | std::views::filter(check)) {\n        std::cout << (found > 0 ? \" \" : \"\") << x;\n        found++;\n        if (found == k) {\n            break;\n        }\n    }\n    std::cout << \"\\nПроверок: \" << calls << \"\\n\";\n}",
    "method": "Вид filter проверяет числа по одному, когда цикл просит следующее. Выходим сразу после k-го числа. Есть тонкость: цепочка filter и take(k) сделала бы лишний шаг, потому что после последнего элемента цикл сначала двигает filter вперёд, а уже потом узнаёт от take, что пора закончить.",
    "tests": [
     {
      "input": "6 2\n1 7 3 14 21 28",
      "expected": "7 14\nПроверок: 4"
     },
     {
      "input": "3 1\n70 1 1",
      "expected": "70\nПроверок: 1"
     },
     {
      "input": "5 3\n7 7 2 7 9",
      "expected": "7 7 7\nПроверок: 4"
     }
    ]
   },
   {
    "q": "Разберите отчёт о продажах. Каждая строка разделена точкой с запятой на три поля: товар, количество, цена. Разбейте строки через std::views::split, посчитайте выручку по товарам и выведите их по убыванию выручки.\n\nВходные данные:\nОдна или несколько строк до конца ввода вида «товар;количество;цена». Товар — слово латинскими буквами, числа целые от 1 до 1000. Товары могут повторяться.\n\nВыходные данные:\nСтроки «товар: ВЫРУЧКА» по убыванию выручки, при равной выручке — по алфавиту. В последней строке «Всего: S».",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <iostream>\n#include <map>\n#include <ranges>\n#include <string>\n#include <vector>\n\nstd::vector<std::string> split(const std::string& line) {\n    std::vector<std::string> fields;\n    // for (auto part : line | std::views::split(';')) ...\n    return fields;\n}\n\nint main() {\n    std::map<std::string, int> revenue;\n    std::string line;\n    while (std::getline(std::cin, line)) {\n    }\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <map>\n#include <ranges>\n#include <string>\n#include <utility>\n#include <vector>\n\nstd::vector<std::string> split(const std::string& line) {\n    std::vector<std::string> fields;\n    for (auto part : line | std::views::split(';')) {\n        fields.push_back(part | std::ranges::to<std::string>());\n    }\n    return fields;\n}\n\nint main() {\n    std::map<std::string, int> revenue;\n    std::string line;\n    while (std::getline(std::cin, line)) {\n        auto fields = split(line);\n        revenue[fields[0]] += std::stoi(fields[1]) * std::stoi(fields[2]);\n    }\n    auto rows = revenue | std::ranges::to<std::vector<std::pair<std::string, int>>>();\n    std::ranges::stable_sort(rows, std::ranges::greater{}, &std::pair<std::string, int>::second);\n    int total = 0;\n    for (const auto& [name, money] : rows) {\n        std::cout << name << \": \" << money << \"\\n\";\n        total += money;\n    }\n    std::cout << \"Всего: \" << total << \"\\n\";\n}",
    "method": "Словарь складывает выручку и сразу упорядочивает товары по алфавиту. Отсортировать сам словарь по значению нельзя, поэтому переносим его в вектор пар. Устойчивая сортировка stable_sort сохраняет порядок равных, и алфавит не сбивается.",
    "tests": [
     {
      "input": "tea;2;50\nmilk;1;30\ntea;1;50",
      "expected": "tea: 150\nmilk: 30\nВсего: 180"
     },
     {
      "input": "b;1;10\na;10;1",
      "expected": "a: 10\nb: 10\nВсего: 20"
     },
     {
      "input": "x;1000;1000",
      "expected": "x: 1000000\nВсего: 1000000"
     }
    ]
   },
   {
    "q": "Напишите свой алгоритм bestBy: он принимает любой диапазон и проекцию и возвращает элемент, у которого проекция наибольшая (при равенстве первый). Ограничьте параметры концептами: диапазон — std::ranges::input_range, проекция вызывается с элементом диапазона. Готовые max и max_element не используйте.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: имя латинскими буквами, возраст и зарплата (целые от 1 до 1000000).\n\nВыходные данные:\nТри строки: имя самого старшего, имя самого высокооплачиваемого и имя человека с самым длинным именем.",
    "lang": "cpp",
    "starter": "#include <concepts>\n#include <functional>\n#include <iostream>\n#include <ranges>\n#include <string>\n#include <vector>\n\nstruct Person {\n    std::string name;\n    int age;\n    int salary;\n};\n\n// std::ranges::range_reference_t<R> — тип, который даёт диапазон при обходе\n// std::invoke(proj, item) вызывает и лямбду, и указатель на поле\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<Person> people(n);\n    for (Person& p : people) {\n        std::cin >> p.name >> p.age >> p.salary;\n    }\n}",
    "solution": "#include <concepts>\n#include <functional>\n#include <iostream>\n#include <ranges>\n#include <string>\n#include <vector>\n\nstruct Person {\n    std::string name;\n    int age;\n    int salary;\n};\n\ntemplate <std::ranges::input_range R, typename Proj>\n    requires std::invocable<Proj&, std::ranges::range_reference_t<R>>\nauto bestBy(R&& range, Proj proj) {\n    auto it = std::ranges::begin(range);\n    auto best = *it;\n    for (const auto& item : range) {\n        if (std::invoke(proj, best) < std::invoke(proj, item)) {\n            best = item;\n        }\n    }\n    return best;\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<Person> people(n);\n    for (Person& p : people) {\n        std::cin >> p.name >> p.age >> p.salary;\n    }\n    std::cout << bestBy(people, &Person::age).name << \"\\n\";\n    std::cout << bestBy(people, &Person::salary).name << \"\\n\";\n    std::cout << bestBy(people, [](const Person& p) { return p.name.size(); }).name << \"\\n\";\n}",
    "method": "Функция std::invoke из библиотеки functional одинаково вызывает лямбду и указатель на поле, поэтому подходит любая проекция. Строгое сравнение оставляет первого из равных. Если передать не диапазон, ошибка появится в строке вызова, а не внутри алгоритма.",
    "tests": [
     {
      "input": "3\nAli 30 500\nKonstantin 25 700\nVera 41 600",
      "expected": "Vera\nKonstantin\nKonstantin"
     },
     {
      "input": "2\nBob 20 100\nAnn 20 100",
      "expected": "Bob\nBob\nBob"
     },
     {
      "input": "1\nX 1 1",
      "expected": "X\nX\nX"
     }
    ]
   },
   {
    "q": "Напишите шаблон очереди с приоритетом TopK: он хранит только k самых больших элементов из всех добавленных. Тип элемента ограничьте концептами std::totally_ordered и std::copyable. Один и тот же шаблон используйте для чисел и для слов.\n\nВходные данные:\nВ первой строке слово int или word и целое число k (от 1 до 100). Дальше до конца ввода значения через пробел: целые числа или слова латинскими буквами (не меньше одного).\n\nВыходные данные:\nПосле каждого добавления наименьший из хранимых элементов на своей строке. В последней строке все хранимые элементы по убыванию через пробел.",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <concepts>\n#include <functional>\n#include <iostream>\n#include <string>\n#include <vector>\n\ntemplate <typename T>\n    requires std::totally_ordered<T> && std::copyable<T>\nclass TopK {\n    std::vector<T> items; // по убыванию, не больше limit\n    std::size_t limit;\npublic:\n    explicit TopK(std::size_t k) : limit(k) {}\n};\n\nint main() {\n}",
    "solution": "#include <algorithm>\n#include <concepts>\n#include <functional>\n#include <iostream>\n#include <string>\n#include <vector>\n\ntemplate <typename T>\n    requires std::totally_ordered<T> && std::copyable<T>\nclass TopK {\n    std::vector<T> items;\n    std::size_t limit;\npublic:\n    explicit TopK(std::size_t k) : limit(k) {}\n\n    void add(const T& x) {\n        auto place = std::ranges::upper_bound(items, x, std::greater{});\n        items.insert(place, x);\n        if (items.size() > limit) {\n            items.pop_back();\n        }\n    }\n    const T& smallest() const { return items.back(); }\n    const std::vector<T>& all() const { return items; }\n};\n\ntemplate <typename T>\nvoid run(std::size_t k) {\n    TopK<T> top(k);\n    T x{};\n    while (std::cin >> x) {\n        top.add(x);\n        std::cout << top.smallest() << \"\\n\";\n    }\n    bool first = true;\n    for (const T& item : top.all()) {\n        std::cout << (first ? \"\" : \" \") << item;\n        first = false;\n    }\n    std::cout << \"\\n\";\n}\n\nint main() {\n    std::string kind;\n    std::size_t k = 0;\n    std::cin >> kind >> k;\n    if (kind == \"int\") {\n        run<int>(k);\n    } else {\n        run<std::string>(k);\n    }\n}",
    "method": "Вектор всегда отсортирован по убыванию, место для нового элемента находит двоичный поиск, а лишний элемент — всегда последний. Концепт totally_ordered гарантирует, что элементы можно сравнивать, и шаблон честно сообщает об этом в заголовке. Обработка ввода тоже вынесена в шаблон, чтобы не писать её дважды.",
    "tests": [
     {
      "input": "int 2\n5 1 8 3 9",
      "expected": "5\n1\n5\n5\n8\n9 8"
     },
     {
      "input": "word 3\nkiwi apple plum",
      "expected": "kiwi\napple\napple\nplum kiwi apple"
     },
     {
      "input": "int 1\n4 4 2",
      "expected": "4\n4\n4\n4"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что такое концепт?",
    "o": [
     "Класс, от которого наследуют другие",
     "Именованное требование к типу",
     "Функция с любым числом аргументов",
     "Особый вид контейнера"
    ],
    "a": 1,
    "e": "Концепт вычисляется при компиляции и говорит, подходит ли тип."
   },
   {
    "q": "Что происходит с кодом внутри выражения requires(T a) { a.size(); }?",
    "o": [
     "Он выполняется при каждом вызове",
     "Он выполняется один раз при запуске",
     "Проверяется, что он собирается",
     "Он удаляет лишние перегрузки"
    ],
    "a": 2,
    "e": "Код внутри requires никогда не выполняется."
   },
   {
    "q": "Какой концепт подходит для параметра «любое целое число»?",
    "o": [
     "std::floating_point",
     "std::invocable",
     "std::same_as",
     "std::integral"
    ],
    "a": 3,
    "e": "std::integral верен для int, long long, char и других целых типов."
   },
   {
    "q": "Чем std::ranges::sort(v) удобнее, чем std::sort(v.begin(), v.end())?",
    "o": [
     "Сортирует, не меняя вектор",
     "Принимает контейнер целиком",
     "Возвращает новый контейнер",
     "Всегда сохраняет порядок равных"
    ],
    "a": 1,
    "e": "Нельзя перепутать итераторы, и есть проекции. Порядок равных сохраняет только stable_sort."
   },
   {
    "q": "Что делает views::transform?",
    "o": [
     "Отбирает подходящие элементы",
     "Меняет элементы исходного вектора",
     "Применяет функцию к каждому элементу",
     "Сортирует элементы по ключу"
    ],
    "a": 2,
    "e": "Отбирает filter, а transform показывает преобразованные значения, не трогая оригинал."
   },
   {
    "q": "Когда вызывается лямбда внутри вида filter?",
    "o": [
     "При создании вида, сразу для всех",
     "При компиляции программы",
     "При обходе, по мере надобности",
     "После удаления контейнера"
    ],
    "a": 2,
    "e": "Виды ленивы: пока элемент не попросили, никакой работы нет."
   },
   {
    "q": "Что даёт запись v | std::views::drop(2) | std::views::take(3)?",
    "o": [
     "Первые два элемента",
     "Элементы с индексами 2, 3 и 4",
     "Последние три элемента",
     "Элементы с индексами 0, 1 и 2"
    ],
    "a": 1,
    "e": "Сначала пропускаем два, затем берём три следующих."
   },
   {
    "q": "Что означает &Worker::age в вызове std::ranges::sort(team, {}, &Worker::age)?",
    "o": [
     "Сортировать только элемент age",
     "Передать адрес первого работника",
     "Сравнивать элементы по полю age",
     "Удалить поле age перед сортировкой"
    ],
    "a": 2,
    "e": "Это проекция: алгоритм берёт у каждого элемента возраст и сравнивает его."
   },
   {
    "q": "Почему опасно вернуть из функции вид на её локальный вектор?",
    "o": [
     "Вид занимает слишком много памяти",
     "Вид нельзя копировать",
     "Вид изменит порядок элементов",
     "Вид не владеет данными"
    ],
    "a": 3,
    "e": "Вектор исчезнет при выходе из функции, и вид станет висячим."
   },
   {
    "q": "Как превратить вид в настоящий вектор?",
    "o": [
     "Вызвать std::move для вида",
     "Закончить цепочку std::ranges::to",
     "Присвоить вид переменной auto",
     "Добавить в цепочку views::take"
    ],
    "a": 1,
    "e": "Запись | std::ranges::to<std::vector<int>>() вычисляет элементы и складывает их в вектор."
   }
  ]
 },
 {
  "id": "cpp-5-7",
  "body": "## Что такое хороший дизайн\nПрограмма растёт, требования меняются. **Хороший дизайн** — это когда новая возможность добавляется в одном месте и не ломает остальное. Плохой — когда ради новой скидки правят десять файлов.\n\n**Паттерн** — проверенное решение частой задачи, у которого есть имя. Слово «Observer» заменяет длинное объяснение. Паттерны не цель, а инструмент: если хватает простой функции, паттерн не нужен.\n\n## Принципы SOLID\nПять правил о том, как делить код на классы. Название составлено из первых букв:\n- **S** — единственная ответственность. У класса одна причина для изменений. Класс «Отчёт» считает данные, а печатает и сохраняет их кто-то другой.\n- **O** — открытость и закрытость. Новое поведение добавляют новым кодом, а не правкой старого. Длинный `switch` по типам — признак нарушения.\n- **L** — подстановка Лисков. Наследник обязан работать везде, где ждут базовый класс. Если `Penguin` от `Bird` бросает исключение в методе `fly`, иерархия построена неверно.\n- **I** — разделение интерфейсов. Лучше несколько маленьких интерфейсов, чем один огромный, где половина методов не нужна.\n- **D** — инверсия зависимостей. Важный код зависит от интерфейса, а не от конкретного класса.\n\nПоследний принцип покажем на примере. Класс `Shop` не знает, куда уходит сообщение:\n```cpp\n#include <iostream>\n#include <string>\n#include <vector>\n\nclass Notifier {                         // интерфейс\npublic:\n    virtual ~Notifier() = default;\n    virtual void send(const std::string& text) = 0;\n};\n\nclass ConsoleNotifier : public Notifier {\npublic:\n    void send(const std::string& text) override { std::cout << text << \"\\n\"; }\n};\n\nclass TestNotifier : public Notifier {   // для тестов: только запоминает\npublic:\n    std::vector<std::string> sent;\n    void send(const std::string& text) override { sent.push_back(text); }\n};\n\nclass Shop {\n    Notifier& notifier;\npublic:\n    explicit Shop(Notifier& n) : notifier(n) {}\n    void buy(const std::string& item) { notifier.send(\"Куплено: \" + item); }\n};\n\nint main() {\n    ConsoleNotifier console;\n    Shop(console).buy(\"чай\");                   // Куплено: чай\n    TestNotifier test;\n    Shop(test).buy(\"сок\");\n    std::cout << test.sent.size() << \"\\n\";      // 1\n}\n```\nЭто называют **внедрением зависимости**: нужный объект приходит снаружи, через конструктор. Завтра появится отправка по почте, и `Shop` не изменится.\n\n## Strategy\n**Стратегия** — это сменный алгоритм. Вместо `if` по видам скидки класс хранит объект, который умеет считать. В современном C++ для этого часто хватает `std::function`:\n```cpp\n#include <functional>\n#include <iostream>\n#include <utility>\n\nclass Cart {\n    std::function<int(int)> discount;\npublic:\n    explicit Cart(std::function<int(int)> d) : discount(std::move(d)) {}\n    int total(int price) const { return discount(price); }\n};\n\nint main() {\n    Cart usual([](int p) { return p; });\n    Cart sale([](int p) { return p - p * 20 / 100; });\n    int bonus = 50;\n    Cart card([bonus](int p) { return p > bonus ? p - bonus : 0; });\n    std::cout << usual.total(200) << \" \" << sale.total(200) << \" \" << card.total(200) << \"\\n\"; // 200 160 150\n}\n```\nЕсли у стратегии несколько методов или много данных, заведите интерфейс с виртуальными функциями. Если она известна при компиляции, передайте её параметром шаблона: так делает `std::sort` с компаратором.\n\n## Factory\n**Фабрика** прячет создание объектов. Остальной код просит «создай circle» и получает указатель на базовый класс:\n```cpp\n#include <functional>\n#include <iostream>\n#include <map>\n#include <memory>\n#include <string>\n\nclass Enemy {\npublic:\n    virtual ~Enemy() = default;\n    virtual int power() const = 0;\n};\nclass Wolf : public Enemy { public: int power() const override { return 5; } };\nclass Dragon : public Enemy { public: int power() const override { return 90; } };\n\nclass EnemyFactory {\n    std::map<std::string, std::function<std::unique_ptr<Enemy>()>> makers;\npublic:\n    template <typename T>\n    void add(const std::string& name) {\n        makers[name] = [] { return std::make_unique<T>(); };\n    }\n    std::unique_ptr<Enemy> create(const std::string& name) const {\n        auto it = makers.find(name);\n        return it == makers.end() ? nullptr : it->second();\n    }\n};\n\nint main() {\n    EnemyFactory factory;\n    factory.add<Wolf>(\"волк\");\n    factory.add<Dragon>(\"дракон\");\n    std::cout << factory.create(\"дракон\")->power() << \"\\n\";          // 90\n    std::cout << (factory.create(\"гном\") == nullptr) << \"\\n\";        // 1\n}\n```\nНовый враг — это новый класс и одна строка регистрации. Принцип открытости соблюдён. Для двух-трёх типов подойдёт и простая функция с `if`.\n\n## Observer\n**Наблюдатель**: один объект сообщает о событии всем, кто подписался, и ничего о них не знает. Так работают кнопки, датчики, уведомления:\n```cpp\n#include <functional>\n#include <iostream>\n#include <map>\n#include <utility>\n\nclass Button {\n    std::map<int, std::function<void(int)>> listeners;\n    int nextId = 1;\npublic:\n    int subscribe(std::function<void(int)> f) {\n        listeners[nextId] = std::move(f);\n        return nextId++;\n    }\n    void unsubscribe(int id) { listeners.erase(id); }\n    void click(int x) const {\n        for (const auto& [id, f] : listeners) {\n            f(x);\n        }\n    }\n};\n\nint main() {\n    Button b;\n    int sum = 0;\n    b.subscribe([&sum](int x) { sum += x; });\n    int log = b.subscribe([](int x) { std::cout << \"нажали \" << x << \"\\n\"; });\n    b.click(3);                 // нажали 3\n    b.unsubscribe(log);\n    b.click(4);\n    std::cout << sum << \"\\n\";   // 7\n}\n```\nДве ловушки:\n- подписчик удалён, а подписка осталась — обращение к мёртвому объекту. Отписывайтесь в деструкторе или храните `std::weak_ptr`;\n- подписчик отписывается прямо во время оповещения — контейнер меняется под циклом. Обходите копию списка.\n\n## Pimpl\n**Pimpl** (pointer to implementation) прячет закрытые поля класса из заголовочного файла. В нём остаётся лишь указатель на объявленную, но не описанную структуру:\n```text\n// player.h — видят все\nclass Player {\npublic:\n    Player();\n    ~Player();                    // только объявление\n    void play();\nprivate:\n    struct Impl;                  // описания здесь нет\n    std::unique_ptr<Impl> impl;\n};\n\n// player.cpp — видит только компилятор этого файла\nstruct Player::Impl { std::string song; int volume = 5; };\nPlayer::Player() : impl(std::make_unique<Impl>()) {}\nPlayer::~Player() = default;      // здесь Impl уже описан\nvoid Player::play() { impl->volume++; }\n```\nЗачем это нужно:\n- поменяли поля — пересобирается один файл, а не весь проект;\n- тяжёлые заголовки подключаются только в `.cpp`.\n\nДеструктор обязательно описывают там, где известно содержимое `Impl`: `unique_ptr` не умеет удалять объект неизвестного типа. Цена приёма — лишнее выделение памяти и переход по указателю.\n\n## CRTP\n**CRTP** — необычный, но частый приём: класс наследует шаблон, которому передаёт **самого себя**. Базовый класс узнаёт тип наследника при компиляции и вызывает его методы без `virtual`:\n```cpp\n#include <iostream>\n#include <string>\n\ntemplate <typename Derived>\nclass Printable {\npublic:\n    void print() const {\n        const Derived& self = static_cast<const Derived&>(*this);\n        std::cout << \"<\" << self.text() << \">\\n\";\n    }\n};\n\nclass Date : public Printable<Date> {\npublic:\n    std::string text() const { return \"1 мая\"; }\n};\n\nclass Money : public Printable<Money> {\npublic:\n    std::string text() const { return \"50 сомони\"; }\n};\n\nint main() {\n    Date().print();   // <1 мая>\n    Money().print();  // <50 сомони>\n}\n```\nНаследник описал один метод и получил другой в подарок. Вызов быстрый: выбор сделан при сборке. Но `Printable<Date>` и `Printable<Money>` — **разные** классы, положить их в один вектор нельзя. Нужен общий вектор — берите виртуальные функции.\n\n## Visitor\n**Посетитель** добавляет новые действия к готовой иерархии, не меняя её классов. Каждый класс умеет одно: принять посетителя и вызвать его метод для своего типа:\n```cpp\n#include <iostream>\n#include <memory>\n#include <vector>\n\nstruct Text;\nstruct Picture;\n\nstruct Visitor {\n    virtual ~Visitor() = default;\n    virtual void visit(const Text& t) = 0;\n    virtual void visit(const Picture& p) = 0;\n};\n\nstruct Element {\n    virtual ~Element() = default;\n    virtual void accept(Visitor& v) const = 0;\n};\nstruct Text : Element {\n    int letters = 100;\n    void accept(Visitor& v) const override { v.visit(*this); }\n};\nstruct Picture : Element {\n    int width = 30, height = 20;\n    void accept(Visitor& v) const override { v.visit(*this); }\n};\n\nstruct SizeCounter : Visitor {            // новое действие — новый класс\n    int bytes = 0;\n    void visit(const Text& t) override { bytes += t.letters; }\n    void visit(const Picture& p) override { bytes += p.width * p.height; }\n};\n\nint main() {\n    std::vector<std::unique_ptr<Element>> page;\n    page.push_back(std::make_unique<Text>());\n    page.push_back(std::make_unique<Picture>());\n    SizeCounter counter;\n    for (const auto& e : page) {\n        e->accept(counter);\n    }\n    std::cout << counter.bytes << \"\\n\"; // 700\n}\n```\nСначала виртуальный `accept` находит тип элемента, затем перегрузка `visit` — нужное действие. Добавить действие легко, добавить новый класс трудно: придётся дополнить всех посетителей. Если список типов закрыт, берите `std::variant` и `std::visit`: это тот же паттерн, но короче.\n\n## Как не переусердствовать\n- Сначала простое решение. Паттерн вводят, когда изменения уже повторяются.\n- Композиция гибче наследования: часть легче заменить, чем предка.\n- Глобальный объект «один на всех» (Singleton) прячет зависимости и мешает тестам. Передавайте объект через конструктор.\n\n## Итоги\n- SOLID: одна ответственность, расширение без правок, честные наследники, маленькие интерфейсы, зависимость от интерфейсов.\n- Strategy — сменный алгоритм, Factory — создание по имени, Observer — оповещение подписчиков.\n- Pimpl прячет поля и ускоряет сборку, CRTP даёт общий код без `virtual`.\n- Visitor добавляет действия к готовым классам.",
  "tasks": [
   {
    "q": "Магазин считает цену по выбранной стратегии. Сложите стратегии в словарь из имени в std::function<int(int)>, чтобы в main не было цепочки if. Стратегии: full — цена без изменений; half — половина, деление целочисленное; minus100 — на 100 меньше, но не ниже нуля; round — вниз до десятков.\n\nВходные данные:\nОдна или несколько строк до конца ввода: имя стратегии и цена (целое от 0 до 100000).\n\nВыходные данные:\nДля каждой строки итоговая цена или «нет стратегии».",
    "lang": "cpp",
    "starter": "#include <functional>\n#include <iostream>\n#include <map>\n#include <string>\n\nint main() {\n    std::map<std::string, std::function<int(int)>> strategies;\n    strategies[\"full\"] = [](int p) { return p; };\n    // остальные стратегии и чтение команд\n}",
    "solution": "#include <functional>\n#include <iostream>\n#include <map>\n#include <string>\n\nint main() {\n    std::map<std::string, std::function<int(int)>> strategies;\n    strategies[\"full\"] = [](int p) { return p; };\n    strategies[\"half\"] = [](int p) { return p / 2; };\n    strategies[\"minus100\"] = [](int p) { return p > 100 ? p - 100 : 0; };\n    strategies[\"round\"] = [](int p) { return p - p % 10; };\n    std::string name;\n    int price = 0;\n    while (std::cin >> name >> price) {\n        auto it = strategies.find(name);\n        if (it == strategies.end()) {\n            std::cout << \"нет стратегии\\n\";\n        } else {\n            std::cout << it->second(price) << \"\\n\";\n        }\n    }\n}",
    "method": "Словарь превращает выбор алгоритма в поиск по ключу. Новая стратегия — одна новая строка, остальной код не меняется. Ищем через find, а не через [], иначе для незнакомого имени создалась бы пустая функция, и её вызов бросил бы исключение.",
    "tests": [
     {
      "input": "half 99\nfull 7\nmagic 1",
      "expected": "49\n7\nнет стратегии"
     },
     {
      "input": "minus100 250\nminus100 40",
      "expected": "150\n0"
     },
     {
      "input": "round 128\nhalf 0",
      "expected": "120\n0"
     }
    ]
   },
   {
    "q": "Напишите кнопку-наблюдаемый объект. Подписчик — это имя. При нажатии каждый подписчик получает сообщение в порядке подписки. Повторная подписка того же имени ничего не меняет.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n команд: «sub имя», «unsub имя» или «click текст» (имя и текст — одно слово).\n\nВыходные данные:\nНа каждый click для каждого подписчика строка «имя: текст», а если подписчиков нет, строка «никто не слышит». Команды sub и unsub ничего не печатают.",
    "lang": "cpp",
    "starter": "#include <functional>\n#include <iostream>\n#include <string>\n#include <vector>\n\nclass Button {\n    struct Listener {\n        std::string name;\n        std::function<void(const std::string&)> react;\n    };\n    std::vector<Listener> listeners;\npublic:\n    // subscribe, unsubscribe, click\n};\n\nint main() {\n    Button button;\n}",
    "solution": "#include <algorithm>\n#include <functional>\n#include <iostream>\n#include <string>\n#include <utility>\n#include <vector>\n\nclass Button {\n    struct Listener {\n        std::string name;\n        std::function<void(const std::string&)> react;\n    };\n    std::vector<Listener> listeners;\npublic:\n    void subscribe(const std::string& name, std::function<void(const std::string&)> react) {\n        if (std::ranges::find(listeners, name, &Listener::name) == listeners.end()) {\n            listeners.push_back({name, std::move(react)});\n        }\n    }\n    void unsubscribe(const std::string& name) {\n        std::erase_if(listeners, [&](const Listener& l) { return l.name == name; });\n    }\n    void click(const std::string& text) const {\n        if (listeners.empty()) {\n            std::cout << \"никто не слышит\\n\";\n        }\n        for (const Listener& l : listeners) {\n            l.react(text);\n        }\n    }\n};\n\nint main() {\n    Button button;\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string command, word;\n        std::cin >> command >> word;\n        if (command == \"sub\") {\n            button.subscribe(word, [word](const std::string& text) {\n                std::cout << word << \": \" << text << \"\\n\";\n            });\n        } else if (command == \"unsub\") {\n            button.unsubscribe(word);\n        } else {\n            button.click(word);\n        }\n    }\n}",
    "method": "Кнопка знает только функции, а не то, кто за ними стоит. Порядок подписки сохраняет вектор, словарь отсортировал бы имена. Имя захвачено лямбдой по значению: ссылка на переменную цикла стала бы висячей.",
    "tests": [
     {
      "input": "5\nsub Oleg\nsub Ann\nclick hi\nunsub Oleg\nclick bye",
      "expected": "Oleg: hi\nAnn: hi\nAnn: bye"
     },
     {
      "input": "2\nunsub X\nclick test",
      "expected": "никто не слышит"
     },
     {
      "input": "4\nsub A\nsub A\nclick one\nclick two",
      "expected": "A: one\nA: two"
     }
    ]
   },
   {
    "q": "Напишите фабрику фигур с регистрацией. Каждый создатель получает размер и возвращает std::unique_ptr на базовый класс Figure с методом area. Зарегистрируйте square (площадь a*a), cube (площадь поверхности 6*a*a) и stair (сумма 1 + 2 + … + a).\n\nВходные данные:\nОдна или несколько строк до конца ввода: имя фигуры и размер a (целое от 1 до 1000).\n\nВыходные данные:\nДля каждой строки площадь или «неизвестная фигура ИМЯ». В последней строке «Создано: K».",
    "lang": "cpp",
    "starter": "#include <functional>\n#include <iostream>\n#include <map>\n#include <memory>\n#include <string>\n\nclass Figure {\npublic:\n    virtual ~Figure() = default;\n    virtual long long area() const = 0;\n};\n\nclass Factory {\n    std::map<std::string, std::function<std::unique_ptr<Figure>(int)>> makers;\npublic:\n    // шаблонный метод add<T>(имя) и метод create(имя, размер)\n};\n\nint main() {\n}",
    "solution": "#include <functional>\n#include <iostream>\n#include <map>\n#include <memory>\n#include <string>\n\nclass Figure {\npublic:\n    virtual ~Figure() = default;\n    virtual long long area() const = 0;\n};\n\nclass Square : public Figure {\n    long long a;\npublic:\n    explicit Square(int size) : a(size) {}\n    long long area() const override { return a * a; }\n};\n\nclass Cube : public Figure {\n    long long a;\npublic:\n    explicit Cube(int size) : a(size) {}\n    long long area() const override { return 6 * a * a; }\n};\n\nclass Stair : public Figure {\n    long long a;\npublic:\n    explicit Stair(int size) : a(size) {}\n    long long area() const override { return a * (a + 1) / 2; }\n};\n\nclass Factory {\n    std::map<std::string, std::function<std::unique_ptr<Figure>(int)>> makers;\npublic:\n    template <typename T>\n    void add(const std::string& name) {\n        makers[name] = [](int size) { return std::make_unique<T>(size); };\n    }\n    std::unique_ptr<Figure> create(const std::string& name, int size) const {\n        auto it = makers.find(name);\n        if (it == makers.end()) {\n            return nullptr;\n        }\n        return it->second(size);\n    }\n};\n\nint main() {\n    Factory factory;\n    factory.add<Square>(\"square\");\n    factory.add<Cube>(\"cube\");\n    factory.add<Stair>(\"stair\");\n    std::string name;\n    int size = 0, created = 0;\n    while (std::cin >> name >> size) {\n        if (auto figure = factory.create(name, size)) {\n            created++;\n            std::cout << figure->area() << \"\\n\";\n        } else {\n            std::cout << \"неизвестная фигура \" << name << \"\\n\";\n        }\n    }\n    std::cout << \"Создано: \" << created << \"\\n\";\n}",
    "method": "Main и create не знают ни одного конкретного класса. Связь имени с типом задаётся в одном месте — в регистрации. Для незнакомого имени фабрика возвращает пустой указатель, и его нужно проверить.",
    "tests": [
     {
      "input": "square 5\ncube 2\nball 3",
      "expected": "25\n24\nнеизвестная фигура ball\nСоздано: 2"
     },
     {
      "input": "stair 4",
      "expected": "10\nСоздано: 1"
     },
     {
      "input": "cone 1",
      "expected": "неизвестная фигура cone\nСоздано: 0"
     }
    ]
   },
   {
    "q": "Фильтры товаров должны комбинироваться без новых классов. Правило — это std::function<bool(const Item&)>. Напишите функции-строители color(c), cheaper(p), both(a, b) и negate(a), каждая возвращает правило. Соберите из них правило «нужный цвет, дешевле p, но не исключённого вида».\n\nВходные данные:\nВ первой строке цвет, цена p и исключённый вид через пробел. Во второй целое число n (от 1 до 100). Дальше n строк: вид, цвет, цена. Слова латинскими буквами, цены целые от 1 до 100000.\n\nВыходные данные:\nСтроки «вид ЦЕНА» для подходящих товаров в порядке ввода или слово «ничего».",
    "lang": "cpp",
    "starter": "#include <functional>\n#include <iostream>\n#include <string>\n\nstruct Item {\n    std::string kind, color;\n    int price;\n};\n\nusing Rule = std::function<bool(const Item&)>;\n\nRule color(std::string c) {\n    return [c](const Item& i) { return i.color == c; };\n}\n\n// cheaper, kind, both, negate\n\nint main() {\n}",
    "solution": "#include <functional>\n#include <iostream>\n#include <string>\n\nstruct Item {\n    std::string kind, color;\n    int price;\n};\n\nusing Rule = std::function<bool(const Item&)>;\n\nRule color(std::string c) {\n    return [c](const Item& i) { return i.color == c; };\n}\n\nRule kind(std::string k) {\n    return [k](const Item& i) { return i.kind == k; };\n}\n\nRule cheaper(int p) {\n    return [p](const Item& i) { return i.price < p; };\n}\n\nRule both(Rule a, Rule b) {\n    return [a, b](const Item& i) { return a(i) && b(i); };\n}\n\nRule negate(Rule a) {\n    return [a](const Item& i) { return !a(i); };\n}\n\nint main() {\n    std::string wantedColor, excluded;\n    int limit = 0, n = 0;\n    std::cin >> wantedColor >> limit >> excluded >> n;\n    Rule rule = both(both(color(wantedColor), cheaper(limit)), negate(kind(excluded)));\n    bool found = false;\n    for (int i = 0; i < n; i++) {\n        Item item;\n        std::cin >> item.kind >> item.color >> item.price;\n        if (rule(item)) {\n            found = true;\n            std::cout << item.kind << \" \" << item.price << \"\\n\";\n        }\n    }\n    if (!found) {\n        std::cout << \"ничего\\n\";\n    }\n}",
    "method": "Каждое правило делает одно простое дело, а сложное собирается из готовых. Это принцип открытости: новый фильтр не требует менять старые. Захват по значению обязателен, потому что параметры функции исчезнут, а правило останется.",
    "tests": [
     {
      "input": "red 100 hat\n4\nshirt red 90\nhat red 50\nshirt blue 10\nsocks red 100",
      "expected": "shirt 90"
     },
     {
      "input": "blue 5 x\n1\npen red 1",
      "expected": "ничего"
     },
     {
      "input": "green 1000 car\n3\ncup green 1\nbag green 999\ncar green 5",
      "expected": "cup 1\nbag 999"
     }
    ]
   },
   {
    "q": "Допишите класс Player с приёмом Pimpl. Часть выше черты — это будущий файл player.h, менять её нельзя. Опишите структуру Impl и все методы ниже черты. Громкость сначала 5 и всегда остаётся от 0 до 10.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n команд: «play песня» (одно слово), «volume X» — изменить громкость на X (от -100 до 100), «info».\n\nВыходные данные:\nДля каждой команды info строка «песня, громкость G». Пока ничего не включали, вместо песни слово «тишина».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <memory>\n#include <string>\n\n// ---------- player.h ----------\nclass Player {\npublic:\n    Player();\n    ~Player();\n    void play(const std::string& song);\n    void volume(int delta);\n    std::string info() const;\nprivate:\n    struct Impl;\n    std::unique_ptr<Impl> impl;\n};\n// ---------- player.cpp ----------\n\nint main() {\n    Player player;\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <memory>\n#include <string>\n\n// ---------- player.h ----------\nclass Player {\npublic:\n    Player();\n    ~Player();\n    void play(const std::string& song);\n    void volume(int delta);\n    std::string info() const;\nprivate:\n    struct Impl;\n    std::unique_ptr<Impl> impl;\n};\n// ---------- player.cpp ----------\nstruct Player::Impl {\n    std::string song = \"тишина\";\n    int volume = 5;\n};\n\nPlayer::Player() : impl(std::make_unique<Impl>()) {}\nPlayer::~Player() = default;\n\nvoid Player::play(const std::string& song) {\n    impl->song = song;\n}\n\nvoid Player::volume(int delta) {\n    impl->volume = std::max(0, std::min(10, impl->volume + delta));\n}\n\nstd::string Player::info() const {\n    return impl->song + \", громкость \" + std::to_string(impl->volume);\n}\n\nint main() {\n    Player player;\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string command;\n        std::cin >> command;\n        if (command == \"play\") {\n            std::string song;\n            std::cin >> song;\n            player.play(song);\n        } else if (command == \"volume\") {\n            int delta = 0;\n            std::cin >> delta;\n            player.volume(delta);\n        } else {\n            std::cout << player.info() << \"\\n\";\n        }\n    }\n}",
    "method": "Класс Player не показывает ни одного поля: всё лежит в Impl. Деструктор объявлен в классе, а описан после Impl, потому что для удаления нужен полный тип. Если записать деструктор прямо в классе, программа не соберётся.",
    "tests": [
     {
      "input": "4\ninfo\nplay jazz\nvolume 3\ninfo",
      "expected": "тишина, громкость 5\njazz, громкость 8"
     },
     {
      "input": "3\nvolume 50\nvolume -2\ninfo",
      "expected": "тишина, громкость 8"
     },
     {
      "input": "4\nplay a\nvolume -9\nplay b\ninfo",
      "expected": "b, громкость 0"
     }
    ]
   },
   {
    "q": "Напишите CRTP-класс Counted, который считает живые и все созданные объекты каждого класса отдельно. Унаследуйте от него Cat и Dog. Учитывайте и копирование: копия — это тоже новый объект.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n команд: «cat» или «dog» — создать объект, «uncat» или «undog» — удалить последний созданный объект этого вида. Удаление без объектов ничего не делает.\n\nВыходные данные:\nДве строки: «кошки: живых A, всего B» и «собаки: живых C, всего D».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <memory>\n#include <string>\n#include <vector>\n\ntemplate <typename Derived>\nclass Counted {\n    inline static int alive = 0;\n    inline static int total = 0;\npublic:\n    // конструктор, копирующий конструктор, деструктор, статические методы\n};\n\nclass Cat : public Counted<Cat> {};\nclass Dog : public Counted<Dog> {};\n\nint main() {\n    std::vector<std::unique_ptr<Cat>> cats;\n    std::vector<std::unique_ptr<Dog>> dogs;\n}",
    "solution": "#include <iostream>\n#include <memory>\n#include <string>\n#include <vector>\n\ntemplate <typename Derived>\nclass Counted {\n    inline static int alive = 0;\n    inline static int total = 0;\npublic:\n    Counted() {\n        alive++;\n        total++;\n    }\n    Counted(const Counted&) {\n        alive++;\n        total++;\n    }\n    Counted& operator=(const Counted&) = default;\n    ~Counted() { alive--; }\n    static int aliveCount() { return alive; }\n    static int totalCount() { return total; }\n};\n\nclass Cat : public Counted<Cat> {};\nclass Dog : public Counted<Dog> {};\n\nint main() {\n    std::vector<std::unique_ptr<Cat>> cats;\n    std::vector<std::unique_ptr<Dog>> dogs;\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string command;\n        std::cin >> command;\n        if (command == \"cat\") {\n            cats.push_back(std::make_unique<Cat>());\n        } else if (command == \"dog\") {\n            dogs.push_back(std::make_unique<Dog>());\n        } else if (command == \"uncat\" && !cats.empty()) {\n            cats.pop_back();\n        } else if (command == \"undog\" && !dogs.empty()) {\n            dogs.pop_back();\n        }\n    }\n    std::cout << \"кошки: живых \" << Cat::aliveCount() << \", всего \" << Cat::totalCount() << \"\\n\";\n    std::cout << \"собаки: живых \" << Dog::aliveCount() << \", всего \" << Dog::totalCount() << \"\\n\";\n}",
    "method": "Counted<Cat> и Counted<Dog> — два разных класса, поэтому у каждого свои статические счётчики. Обычный базовый класс без шаблона считал бы всех животных вместе. Слова inline static позволяют задать начальное значение прямо в классе.",
    "tests": [
     {
      "input": "4\ncat\ncat\ndog\nuncat",
      "expected": "кошки: живых 1, всего 2\nсобаки: живых 1, всего 1"
     },
     {
      "input": "2\nundog\ndog",
      "expected": "кошки: живых 0, всего 0\nсобаки: живых 1, всего 1"
     },
     {
      "input": "5\ncat\nuncat\ncat\nuncat\nuncat",
      "expected": "кошки: живых 0, всего 2\nсобаки: живых 0, всего 0"
     }
    ]
   },
   {
    "q": "Сервис заказов нельзя проверить: время и отправка писем вшиты в него. Примените инверсию зависимостей: класс OrderService получает через конструктор интерфейсы Clock (метод hour) и Mailer (метод send). Правило: заказ с 9 до 17 часов включительно обрабатывается сразу, иначе откладывается до утра.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: час (от 0 до 23) и имя клиента.\n\nВыходные данные:\nСначала для каждого заказа строка «принят» или «отложен». Затем письма, которые запомнил поддельный Mailer, в порядке отправки: «письмо N: имя, ваш заказ принят» или «письмо N: имя, ответим утром», N с 1.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <vector>\n\nclass Clock {\npublic:\n    virtual ~Clock() = default;\n    virtual int hour() const = 0;\n};\n\nclass Mailer {\npublic:\n    virtual ~Mailer() = default;\n    virtual void send(const std::string& text) = 0;\n};\n\n// FakeClock, FakeMailer, OrderService\n\nint main() {\n}",
    "solution": "#include <iostream>\n#include <string>\n#include <vector>\n\nclass Clock {\npublic:\n    virtual ~Clock() = default;\n    virtual int hour() const = 0;\n};\n\nclass Mailer {\npublic:\n    virtual ~Mailer() = default;\n    virtual void send(const std::string& text) = 0;\n};\n\nclass FakeClock : public Clock {\npublic:\n    int now = 0;\n    int hour() const override { return now; }\n};\n\nclass FakeMailer : public Mailer {\npublic:\n    std::vector<std::string> sent;\n    void send(const std::string& text) override { sent.push_back(text); }\n};\n\nclass OrderService {\n    const Clock& clock;\n    Mailer& mailer;\npublic:\n    OrderService(const Clock& c, Mailer& m) : clock(c), mailer(m) {}\n\n    bool order(const std::string& client) {\n        int h = clock.hour();\n        bool open = h >= 9 && h <= 17;\n        mailer.send(client + (open ? \", ваш заказ принят\" : \", ответим утром\"));\n        return open;\n    }\n};\n\nint main() {\n    FakeClock clock;\n    FakeMailer mailer;\n    OrderService service(clock, mailer);\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string client;\n        std::cin >> clock.now >> client;\n        std::cout << (service.order(client) ? \"принят\" : \"отложен\") << \"\\n\";\n    }\n    for (std::size_t i = 0; i < mailer.sent.size(); i++) {\n        std::cout << \"письмо \" << i + 1 << \": \" << mailer.sent[i] << \"\\n\";\n    }\n}",
    "method": "Сервис не знает, настоящие ли у него часы. В работе туда передадут системные часы и почту, а в проверке — подделки, где любое время задаётся одной строкой. Сам класс при этом не меняется.",
    "tests": [
     {
      "input": "2\n10 Ali\n20 Vera",
      "expected": "принят\nотложен\nписьмо 1: Ali, ваш заказ принят\nписьмо 2: Vera, ответим утром"
     },
     {
      "input": "1\n9 Bob",
      "expected": "принят\nписьмо 1: Bob, ваш заказ принят"
     },
     {
      "input": "2\n18 A\n17 B",
      "expected": "отложен\nпринят\nписьмо 1: A, ответим утром\nписьмо 2: B, ваш заказ принят"
     }
    ]
   },
   {
    "q": "Подписчики живут в std::shared_ptr, а издатель хранит на них std::weak_ptr. Удалённый подписчик должен исчезать из рассылки сам, без отписки: при рассылке издатель пропускает мёртвых и чистит список.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n команд: «join имя» — создать подписчика и подписать, «leave имя» — удалить подписчика, «news слово» — рассылка. Имена не повторяются, leave называет только живых.\n\nВыходные данные:\nНа каждую рассылку строка «слово -> имена через пробел в порядке подписки (убрано K)», где K — сколько мёртвых ссылок вычищено сейчас. Если живых нет, вместо имён слово «никому».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <map>\n#include <memory>\n#include <string>\n#include <vector>\n\nstruct Reader {\n    std::string name;\n};\n\nclass Publisher {\n    std::vector<std::weak_ptr<Reader>> readers;\npublic:\n    void subscribe(const std::shared_ptr<Reader>& r) { readers.push_back(r); }\n    void publish(const std::string& word) {\n    }\n};\n\nint main() {\n    Publisher publisher;\n    std::map<std::string, std::shared_ptr<Reader>> people;\n}",
    "solution": "#include <iostream>\n#include <map>\n#include <memory>\n#include <string>\n#include <vector>\n\nstruct Reader {\n    std::string name;\n};\n\nclass Publisher {\n    std::vector<std::weak_ptr<Reader>> readers;\npublic:\n    void subscribe(const std::shared_ptr<Reader>& r) { readers.push_back(r); }\n    void publish(const std::string& word) {\n        auto removed = std::erase_if(readers, [](const auto& r) { return r.expired(); });\n        std::cout << word << \" ->\";\n        for (const auto& weak : readers) {\n            if (auto reader = weak.lock()) {\n                std::cout << \" \" << reader->name;\n            }\n        }\n        if (readers.empty()) {\n            std::cout << \" никому\";\n        }\n        std::cout << \" (убрано \" << removed << \")\\n\";\n    }\n};\n\nint main() {\n    Publisher publisher;\n    std::map<std::string, std::shared_ptr<Reader>> people;\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string command, word;\n        std::cin >> command >> word;\n        if (command == \"join\") {\n            auto reader = std::make_shared<Reader>();\n            reader->name = word;\n            people[word] = reader;\n            publisher.subscribe(reader);\n        } else if (command == \"leave\") {\n            people.erase(word);\n        } else {\n            publisher.publish(word);\n        }\n    }\n}",
    "method": "Издатель не владеет подписчиками, поэтому не продлевает им жизнь и не хранит висячих указателей. Функция std::erase_if возвращает количество удалённых элементов, его и печатаем. Так решается самая частая беда паттерна Observer.",
    "tests": [
     {
      "input": "6\njoin Ann\njoin Bob\nnews one\nleave Ann\nnews two\nnews three",
      "expected": "one -> Ann Bob (убрано 0)\ntwo -> Bob (убрано 1)\nthree -> Bob (убрано 0)"
     },
     {
      "input": "1\nnews x",
      "expected": "x -> никому (убрано 0)"
     },
     {
      "input": "4\njoin A\nleave A\njoin B\nnews y",
      "expected": "y -> B (убрано 1)"
     }
    ]
   },
   {
    "q": "Постройте дерево выражения и обойдите его двумя посетителями: первый записывает выражение со скобками, второй вычисляет его. Узлы: число, сложение, умножение. Выражение дано в префиксной записи: знак стоит перед двумя своими частями.\n\nВходные данные:\nОдна строка: знаки + и *, целые числа (от 0 до 100) через пробел. Запись правильная, в ней не больше 100 элементов, ответ помещается в long long.\n\nВыходные данные:\nДве строки: выражение вида «((2 + 3) * 4)», где в скобках каждая операция, и его значение.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <memory>\n#include <string>\n\nstruct Number;\nstruct Binary;\n\nstruct Visitor {\n    virtual ~Visitor() = default;\n    virtual void visit(const Number& n) = 0;\n    virtual void visit(const Binary& b) = 0;\n};\n\nstruct Node {\n    virtual ~Node() = default;\n    virtual void accept(Visitor& v) const = 0;\n};\n\n// Number, Binary (знак и две части), посетители Writer и Evaluator\n\nint main() {\n}",
    "solution": "#include <iostream>\n#include <memory>\n#include <string>\n\nstruct Number;\nstruct Binary;\n\nstruct Visitor {\n    virtual ~Visitor() = default;\n    virtual void visit(const Number& n) = 0;\n    virtual void visit(const Binary& b) = 0;\n};\n\nstruct Node {\n    virtual ~Node() = default;\n    virtual void accept(Visitor& v) const = 0;\n};\n\nstruct Number : Node {\n    long long value = 0;\n    void accept(Visitor& v) const override { v.visit(*this); }\n};\n\nstruct Binary : Node {\n    char op = '+';\n    std::unique_ptr<Node> left, right;\n    void accept(Visitor& v) const override { v.visit(*this); }\n};\n\nstruct Writer : Visitor {\n    std::string text;\n    void visit(const Number& n) override { text += std::to_string(n.value); }\n    void visit(const Binary& b) override {\n        text += \"(\";\n        b.left->accept(*this);\n        text += std::string(\" \") + b.op + \" \";\n        b.right->accept(*this);\n        text += \")\";\n    }\n};\n\nstruct Evaluator : Visitor {\n    long long result = 0;\n    void visit(const Number& n) override { result = n.value; }\n    void visit(const Binary& b) override {\n        b.left->accept(*this);\n        long long left = result;\n        b.right->accept(*this);\n        result = b.op == '+' ? left + result : left * result;\n    }\n};\n\nstd::unique_ptr<Node> read() {\n    std::string token;\n    std::cin >> token;\n    if (token == \"+\" || token == \"*\") {\n        auto node = std::make_unique<Binary>();\n        node->op = token[0];\n        node->left = read();\n        node->right = read();\n        return node;\n    }\n    auto node = std::make_unique<Number>();\n    node->value = std::stoll(token);\n    return node;\n}\n\nint main() {\n    auto root = read();\n    Writer writer;\n    root->accept(writer);\n    Evaluator evaluator;\n    root->accept(evaluator);\n    std::cout << writer.text << \"\\n\" << evaluator.result << \"\\n\";\n}",
    "method": "Узлы ничего не знают о печати и вычислении, каждое действие собрано в своём классе. Метод visit возвращает void, поэтому результат хранится в поле посетителя. Левое значение нужно сохранить до обхода правой части, иначе оно будет перезаписано.",
    "tests": [
     {
      "input": "* + 2 3 4",
      "expected": "((2 + 3) * 4)\n20"
     },
     {
      "input": "7",
      "expected": "7\n7"
     },
     {
      "input": "+ * 1 2 + 3 * 4 5",
      "expected": "((1 * 2) + (3 + (4 * 5)))\n25"
     }
    ]
   },
   {
    "q": "Соберите систему тревог из трёх паттернов. Датчик — наблюдаемый объект. Тревоги подписываются на него. Условие тревоги — стратегия, которую создаёт фабрика по имени: above N (значение больше N), below N (меньше N), jump N (отличается от прошлого больше чем на N; для первого значения не срабатывает).\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). Дальше n строк: название тревоги (слово), вид условия и число N (от 0 до 1000). Затем до конца ввода показания датчика — целые числа от -1000 до 1000, хотя бы одно.\n\nВыходные данные:\nПри неизвестном виде сразу строка «пропущена НАЗВАНИЕ», и такая тревога не создаётся. Для каждого показания строка «X: названия сработавших тревог через пробел» в порядке подписки или «X: спокойно». В последней строке «Сработало: K» — сколько раз всего.",
    "lang": "cpp",
    "starter": "#include <functional>\n#include <iostream>\n#include <map>\n#include <string>\n#include <vector>\n\n// стратегия получает показание и говорит, сработала ли тревога\nusing Condition = std::function<bool(int)>;\n\n// фабрика: имя вида -> функция, которая по числу N создаёт стратегию\n\nint main() {\n}",
    "solution": "#include <cmath>\n#include <functional>\n#include <iostream>\n#include <map>\n#include <optional>\n#include <string>\n#include <utility>\n#include <vector>\n\nusing Condition = std::function<bool(int)>;\n\nclass ConditionFactory {\n    std::map<std::string, std::function<Condition(int)>> makers;\npublic:\n    ConditionFactory() {\n        makers[\"above\"] = [](int n) -> Condition { return [n](int x) { return x > n; }; };\n        makers[\"below\"] = [](int n) -> Condition { return [n](int x) { return x < n; }; };\n        makers[\"jump\"] = [](int n) -> Condition {\n            return [n, last = std::optional<int>()](int x) mutable {\n                bool fired = last && std::abs(x - *last) > n;\n                last = x;\n                return fired;\n            };\n        };\n    }\n    std::optional<Condition> create(const std::string& kind, int n) const {\n        auto it = makers.find(kind);\n        if (it == makers.end()) {\n            return std::nullopt;\n        }\n        return it->second(n);\n    }\n};\n\nclass Sensor {\n    std::vector<std::function<bool(int)>> alarms;\npublic:\n    void subscribe(std::function<bool(int)> alarm) { alarms.push_back(std::move(alarm)); }\n    int update(int x) {\n        std::cout << x << \":\";\n        int fired = 0;\n        for (auto& alarm : alarms) {\n            fired += alarm(x) ? 1 : 0;\n        }\n        std::cout << (fired == 0 ? \" спокойно\\n\" : \"\\n\");\n        return fired;\n    }\n};\n\nint main() {\n    ConditionFactory factory;\n    Sensor sensor;\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string name, kind;\n        int limit = 0;\n        std::cin >> name >> kind >> limit;\n        auto condition = factory.create(kind, limit);\n        if (!condition) {\n            std::cout << \"пропущена \" << name << \"\\n\";\n            continue;\n        }\n        sensor.subscribe([name, check = *condition](int x) mutable {\n            bool fired = check(x);\n            if (fired) {\n                std::cout << \" \" << name;\n            }\n            return fired;\n        });\n    }\n    int x = 0, total = 0;\n    while (std::cin >> x) {\n        total += sensor.update(x);\n    }\n    std::cout << \"Сработало: \" << total << \"\\n\";\n}",
    "method": "Каждая часть отвечает за своё: датчик оповещает, стратегия решает, фабрика создаёт. Новое условие — одна новая запись в фабрике. Стратегии jump нужна память о прошлом значении: её хранит сама лямбда в захваченной переменной, поэтому она помечена mutable. То же самое можно сделать классом с полем.",
    "tests": [
     {
      "input": "3\nhot above 30\ncold below 5\nshock jump 20\n25 31 4 4",
      "expected": "25: спокойно\n31: hot\n4: cold shock\n4: cold\nСработало: 4"
     },
     {
      "input": "2\na magic 1\nb above 0\n-5 1",
      "expected": "пропущена a\n-5: спокойно\n1: b\nСработало: 1"
     },
     {
      "input": "1\nj jump 0\n7 7 8",
      "expected": "7: спокойно\n7: спокойно\n8: j\nСработало: 1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "О чём говорит принцип единственной ответственности?",
    "o": [
     "У класса одна причина для изменений",
     "В классе должен быть один метод",
     "У класса должен быть один объект",
     "Класс не должен иметь наследников"
    ],
    "a": 0,
    "e": "Методов может быть много, но все они служат одному делу."
   },
   {
    "q": "Какой код нарушает принцип открытости и закрытости?",
    "o": [
     "switch по видам фигур, который правят при каждой новой",
     "Новый класс, который реализует готовый интерфейс",
     "Функция, которая принимает стратегию как параметр",
     "Словарь создателей, куда добавляют новую запись"
    ],
    "a": 0,
    "e": "Новое поведение должно добавляться новым кодом, без правки старого."
   },
   {
    "q": "Что такое инверсия зависимостей?",
    "o": [
     "Базовый класс зависит от наследника",
     "Все зависимости хранят в глобальных переменных",
     "Функции вызываются в обратном порядке",
     "Важный код зависит от интерфейса"
    ],
    "a": 3,
    "e": "Конкретную реализацию передают снаружи, например через конструктор."
   },
   {
    "q": "Какой паттерн позволяет менять алгоритм, не меняя класс, который его использует?",
    "o": [
     "Pimpl",
     "Observer",
     "Strategy",
     "Visitor"
    ],
    "a": 2,
    "e": "Стратегия — это сменный алгоритм, в C++ часто просто std::function."
   },
   {
    "q": "Что делает фабрика?",
    "o": [
     "Удаляет объекты по расписанию",
     "Создаёт объекты и прячет их точные типы",
     "Оповещает подписчиков о событии",
     "Считает количество живых объектов"
    ],
    "a": 1,
    "e": "Остальной код получает указатель на базовый класс и не знает, какой именно объект создан."
   },
   {
    "q": "Чем опасен Observer с обычными указателями на подписчиков?",
    "o": [
     "Подписчик удалён, а указатель остался",
     "Издатель может удалить сам себя",
     "Подписчиков нельзя хранить в векторе",
     "Сообщения придут в случайном порядке"
    ],
    "a": 0,
    "e": "Помогают отписка в деструкторе или weak_ptr."
   },
   {
    "q": "Какую пользу даёт Pimpl?",
    "o": [
     "Меняются поля — пересобирается один файл",
     "Ускоряет каждый вызов метода",
     "Запрещает создавать объекты в куче",
     "Позволяет обойтись без деструктора"
    ],
    "a": 0,
    "e": "Поля спрятаны в .cpp. Вызовы при этом чуть медленнее из-за перехода по указателю."
   },
   {
    "q": "Почему в Pimpl деструктор описывают после структуры Impl?",
    "o": [
     "Для удаления нужен полный тип Impl",
     "Иначе он вызовется дважды",
     "Так быстрее работает программа",
     "Деструктор не может стоять в классе"
    ],
    "a": 0,
    "e": "unique_ptr не может удалить объект, содержимое которого компилятор ещё не видел."
   },
   {
    "q": "Как выглядит CRTP?",
    "o": [
     "class Date : public Date",
     "class Date : virtual Printable",
     "template <Date> class Printable",
     "class Date : public Printable<Date>"
    ],
    "a": 3,
    "e": "Класс передаёт самого себя шаблону базового класса."
   },
   {
    "q": "Что легко добавить, если используется классический Visitor?",
    "o": [
     "Новое действие над элементами",
     "Новый класс элемента",
     "Новое поле в каждый элемент",
     "Новый базовый класс"
    ],
    "a": 0,
    "e": "Новое действие — это ещё один посетитель. А новый класс элемента потребует дополнить всех посетителей."
   }
  ]
 }
]);
