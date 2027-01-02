addLessons("cpp", [
 {
  "id": "cpp-4-6",
  "body": "## Что такое поток\nВы давно пишете `std::cin >> x` и `std::cout << x`. Это **потоки**: данные текут в программу или из неё. Клавиатура, экран, файл и даже строка в памяти — всё это потоки, и работают они одинаково. Научились одному — умеете все.\n\nВ этом уроке мы разберём строку на части, выведем ровную таблицу, сохраним данные в файл и научимся не ломаться от неверного ввода.\n\n## std::stringstream\n**Строковый поток** из `<sstream>` превращает строку в источник ввода. Есть три варианта:\n- `std::istringstream` — только читать из строки;\n- `std::ostringstream` — только писать в строку;\n- `std::stringstream` — и то и другое.\n\n```cpp\nstd::istringstream in(\"Анна 30 1.65\");\nstd::string name;\nint age = 0;\ndouble height = 0;\nin >> name >> age >> height;\nstd::cout << name << \" \" << age + 1 << \"\\n\"; // Анна 31\n\nstd::ostringstream out;\nout << \"Итого: \" << 5 * 3 << \" шт.\";\nstd::string text = out.str();\nstd::cout << text << \"\\n\"; // Итого: 15 шт.\n```\nОператор `>>` пропускает пробелы и сам превращает текст в число. Метод `str()` отдаёт накопленную строку.\n\nЧастая связка: прочитать строку целиком, потом разобрать её. Так можно узнать, где закончилась каждая строка ввода:\n```cpp\n// Ввод: 1 2 3 / 10 20\nstd::string line;\nwhile (std::getline(std::cin, line)) {\n    std::istringstream in(line);\n    int x = 0, sum = 0;\n    while (in >> x) {\n        sum += x;\n    }\n    std::cout << sum << \"\\n\";\n}\n// 6\n// 30\n```\n\n## Разбор строки на части\nУ `std::getline` есть третий параметр — **разделитель**. Чтение остановится на нём, а сам он в результат не попадёт. Так разбирают данные вида «a;b;c»:\n```cpp\nstd::string line = \"Анна;Москва;1998\";\nstd::istringstream in(line);\nstd::vector<std::string> parts;\nstd::string part;\nwhile (std::getline(in, part, ';')) {\n    parts.push_back(part);\n}\nstd::cout << parts.size() << \" \" << parts[1] << \"\\n\"; // 3 Москва\n```\nПустые части между двумя разделителями сохраняются. А вот пустая часть в самом конце, как в `a;b;`, потеряется: после последнего разделителя читать нечего.\n\nВокруг частей часто остаются лишние пробелы. Их удаляют с помощью методов `find_first_not_of` и `find_last_not_of`: они ищут первый и последний символ, который **не** равен заданному.\n```cpp\nstd::string text = \"  мой город \";\nstd::size_t from = text.find_first_not_of(' ');\nstd::size_t to = text.find_last_not_of(' ');\nstd::cout << \"[\" << text.substr(from, to - from + 1) << \"]\\n\"; // [мой город]\n```\nЕсли строка пуста или состоит из одних пробелов, оба метода вернут `std::string::npos`.\n\nКогда разделители известны заранее, удобно читать их в переменную `char`:\n```cpp\nstd::istringstream in(\"14:35\");\nint hours = 0, minutes = 0;\nchar colon = ' ';\nif (in >> hours >> colon >> minutes && colon == ':') {\n    std::cout << hours * 60 + minutes << \"\\n\"; // 875\n}\n```\n\n## Манипуляторы ширины\nБиблиотека `<iomanip>` даёт команды, которые меняют вид вывода. `std::setw(n)` задаёт ширину поля: недостающее место заполняется пробелами.\n```cpp\nstd::cout << \"[\" << std::setw(6) << 42 << \"]\\n\";               // [    42]\nstd::cout << \"[\" << std::left << std::setw(6) << 42 << \"]\\n\";  // [42    ]\nstd::cout << std::right << std::setfill('0') << std::setw(5) << 42 << \"\\n\"; // 00042\nstd::cout << std::setfill(' ') << std::hex << 255 << std::dec << \"\\n\"; // ff\n```\nЗапомните важное отличие:\n- `std::setw` действует **только на следующий** вывод;\n- `std::left`, `std::right`, `std::setfill`, `std::fixed`, `std::setprecision`, `std::hex` остаются включёнными, пока их не сменят.\n\nМанипулятор `std::hex` печатает целые числа в шестнадцатеричной системе, `std::dec` возвращает десятичную.\n\nЛинию из одинаковых символов создаёт запись `std::string(10, '-')`: десять знаков минус.\n\n> `std::setw` считает байты, а русская буква в UTF-8 занимает два. Столбцы с русским текстом могут съехать.\n\n## std::format и std::print\nС манипуляторами строка вывода становится длинной. В C++20 появилась функция `std::format` из `<format>`. Она берёт шаблон с фигурными скобками и подставляет значения:\n```cpp\nstd::string s = std::format(\"{} купил {} шт. за {:.2f}\", \"Али\", 3, 45.5);\nstd::cout << s << \"\\n\"; // Али купил 3 шт. за 45.50\nstd::cout << std::format(\"{1} и {0}\", \"A\", \"B\") << \"\\n\"; // B и A\n```\nПосле двоеточия пишут настройки:\n```cpp\nstd::cout << std::format(\"[{:6}]\", 42) << \"\\n\";    // [    42]\nstd::cout << std::format(\"[{:<6}]\", 42) << \"\\n\";   // [42    ]\nstd::cout << std::format(\"[{:^6}]\", 42) << \"\\n\";   // [  42  ]\nstd::cout << std::format(\"[{:*>6}]\", 42) << \"\\n\";  // [****42]\nstd::cout << std::format(\"[{:06.2f}]\", 3.14159) << \"\\n\"; // [003.14]\nstd::cout << std::format(\"{:x} {:b}\", 255, 5) << \"\\n\";   // ff 101\nint width = 8;\nstd::cout << std::format(\"[{:>{}}]\", \"cat\", width) << \"\\n\"; // [     cat]\n```\nЗнаки `<`, `>` и `^` прижимают влево, вправо и к центру. Числа по умолчанию стоят справа, строки слева. Символ перед знаком — заполнитель. Последняя строка берёт ширину из переменной. Чтобы напечатать сами фигурные скобки, их удваивают: `{{` и `}}`.\n\nШаблон проверяется при сборке: лишняя скобка или неподходящая настройка — это ошибка компиляции, а не сюрприз у пользователя.\n\nВ C++23 добавили `std::print` и `std::println` из `<print>`. Они сразу печатают, вторая ещё и переводит строку:\n```cpp\n#include <print>\n\nint main() {\n    std::print(\"{} + {} = \", 2, 3);\n    std::println(\"{}\", 2 + 3); // 2 + 3 = 5\n}\n```\nДля них нужен свежий компилятор. Если его нет, пишите `std::cout << std::format(...)`.\n\n## std::ofstream и std::ifstream\nПеременные исчезают вместе с программой, а **файл** остаётся. Библиотека `<fstream>`: `std::ofstream` пишет в файл, `std::ifstream` читает из него.\n```cpp\n#include <fstream>\n#include <iostream>\n#include <string>\n\nint main() {\n    {\n        std::ofstream out(\"notes.txt\");\n        out << \"молоко\\n\" << \"хлеб\\n\";\n    } // здесь файл закрылся\n\n    std::ifstream in(\"notes.txt\");\n    if (!in) {\n        std::cout << \"не удалось открыть файл\\n\";\n        return 1;\n    }\n    std::string line;\n    int number = 1;\n    while (std::getline(in, line)) {\n        std::cout << number++ << \". \" << line << \"\\n\";\n    }\n}\n// 1. молоко\n// 2. хлеб\n```\nФайл закрывается в деструкторе — это RAII, с которым вы знакомы. Фигурные скобки ограничили жизнь `out`, чтобы всё записалось до чтения.\n\nВсегда проверяйте, открылся ли файл: его может не быть, или нет прав. Если проверку забыть, чтение просто ничего не вернёт.\n\nОбычный `std::ofstream` **стирает** старое содержимое. Чтобы дописать в конец, укажите режим:\n```cpp\nstd::ofstream(\"log.txt\") << \"старт\\n\";\nstd::ofstream(\"log.txt\", std::ios::app) << \"стоп\\n\";\nstd::ifstream in(\"log.txt\");\nstd::stringstream all;\nall << in.rdbuf(); // весь файл сразу\nstd::cout << all.str();\n// старт\n// стоп\n```\n\n## std::filesystem\nБиблиотека `<filesystem>` работает с самими файлами и папками: проверяет, создаёт, переименовывает, удаляет. Имя длинное, его сокращают:\n```cpp\n#include <filesystem>\n#include <fstream>\n#include <iostream>\n\nnamespace fs = std::filesystem;\n\nint main() {\n    fs::create_directories(\"data/logs\");\n    fs::path file = fs::path(\"data\") / \"logs\" / \"day.txt\";\n    std::ofstream(file) << \"12345\";\n    std::cout << fs::exists(file) << \"\\n\";            // 1\n    std::cout << fs::file_size(file) << \"\\n\";         // 5\n    std::cout << file.filename().string() << \"\\n\";    // day.txt\n    std::cout << file.stem().string() << \"\\n\";        // day\n    std::cout << file.extension().string() << \"\\n\";   // .txt\n    std::cout << file.parent_path().string() << \"\\n\"; // data/logs\n    for (const auto& entry : fs::directory_iterator(\"data\")) {\n        std::cout << entry.path().filename().string() << \"\\n\"; // logs\n    }\n    fs::remove_all(\"data\"); // удалить папку со всем содержимым\n}\n```\nПути соединяют оператором `/`: он сам ставит правильный разделитель для Windows и Linux. Ошибки функции сообщают исключением `fs::filesystem_error`. С `remove_all` будьте осторожны: корзины здесь нет.\n\n## Состояние потока и проверка ввода\nЕсли попросить число, а пришло «abc», поток переходит в состояние ошибки и **перестаёт читать**. Все следующие `>>` ничего не делают. Поэтому без проверки легко получить бесконечный цикл.\n\nПоток можно проверить как условие: `if (std::cin >> x)`. Методы уточняют причину:\n- `fail()` — чтение не удалось;\n- `eof()` — данные закончились.\n\nЧтобы продолжить, нужны два шага: `clear()` снимает ошибку, а `ignore` выбрасывает застрявший текст до конца строки:\n```cpp\n// Ввод: abc / 250 / 42\nint age = 0;\nwhile (true) {\n    if (std::cin >> age && age >= 0 && age <= 150) {\n        break;\n    }\n    if (std::cin.eof()) {\n        std::cout << \"ввод закончился\\n\";\n        break;\n    }\n    std::cout << \"нужно число от 0 до 150\\n\";\n    std::cin.clear();\n    std::cin.ignore(std::numeric_limits<std::streamsize>::max(), '\\n');\n}\nstd::cout << \"возраст \" << age << \"\\n\";\n// нужно число от 0 до 150\n// нужно число от 0 до 150\n// возраст 42\n```\nДлинное выражение с `numeric_limits` из `<limits>` означает «сколько угодно символов». Проверка `eof` обязательна, иначе при конце ввода цикл не остановится.\n\nЕщё надёжнее читать строку целиком и разбирать её в `std::istringstream`: настоящий поток тогда не ломается никогда.\n\n> Цикл `while (!in.eof())` — известная ошибка: последняя строка обработается дважды. Пишите `while (std::getline(in, line))`.\n\n## Итоги\n- `std::istringstream` разбирает строку, `std::getline` с третьим параметром режет по разделителю.\n- `std::setw` действует на один вывод, остальные манипуляторы остаются включёнными.\n- `std::format` собирает строку по шаблону, `std::print` сразу печатает.\n- Файл закрывается сам, но проверять его открытие нужно вам.\n- `std::filesystem` управляет файлами и папками.\n- После ошибки ввода вызывают `clear()` и `ignore()`.",
  "tasks": [
   {
    "q": "В каждой строке записаны числа. Найдите сумму чисел отдельно для каждой строки.\n\n\nВходные данные:\nОт 1 до 100 строк до конца ввода. В каждой от 1 до 50 целых чисел через пробел (от -1000 до 1000).\n\n\nВыходные данные:\nДля каждой строки её номер, двоеточие, пробел и сумма. Номера с 1.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <sstream>\n#include <string>\n\nint main() {\n    std::string line;\n    int number = 1;\n    while (std::getline(std::cin, line)) {\n        // создайте поток из строки и сложите числа\n    }\n}",
    "solution": "#include <iostream>\n#include <sstream>\n#include <string>\n\nint main() {\n    std::string line;\n    int number = 1;\n    while (std::getline(std::cin, line)) {\n        std::istringstream in(line);\n        int x = 0, sum = 0;\n        while (in >> x) {\n            sum += x;\n        }\n        std::cout << number << \": \" << sum << \"\\n\";\n        number++;\n    }\n}",
    "method": "Оператор >> не различает пробел и перевод строки. Поэтому сначала берём строку целиком, а потом читаем числа уже из неё: поток строки закончится вместе со строкой.",
    "tests": [
     {
      "input": "1 2 3\n10",
      "expected": "1: 6\n2: 10"
     },
     {
      "input": "-5 5",
      "expected": "1: 0"
     },
     {
      "input": "1 1\n2 2\n3 3",
      "expected": "1: 2\n2: 4\n3: 6"
     }
    ]
   },
   {
    "q": "Напечатайте прайс-лист ровными столбцами с помощью манипуляторов.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: название товара (слово из латинских букв, до 10 символов) и цена (дробное число от 0.01 до 99999).\n\n\nВыходные данные:\nn строк: название прижато влево в поле шириной 12, где пустое место заполнено точками, затем цена прижата вправо в поле шириной 9, где пустое место заполнено пробелами, с двумя знаками после точки.",
    "lang": "cpp",
    "starter": "#include <iomanip>\n#include <iostream>\n#include <string>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::cout << std::fixed << std::setprecision(2);\n    // прочитайте и напечатайте товары\n}",
    "solution": "#include <iomanip>\n#include <iostream>\n#include <string>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::cout << std::fixed << std::setprecision(2);\n    for (int i = 0; i < n; i++) {\n        std::string name;\n        double price = 0;\n        std::cin >> name >> price;\n        std::cout << std::left << std::setfill('.') << std::setw(12) << name;\n        std::cout << std::right << std::setfill(' ') << std::setw(9) << price << \"\\n\";\n    }\n}",
    "method": "Ширина setw действует только на следующее значение, её пишем каждый раз. Заполнитель и сторона, наоборот, остаются включёнными, поэтому перед каждым столбцом их переключаем.",
    "tests": [
     {
      "input": "2\ntea 120.5\nchocolate 89.99",
      "expected": "tea.........   120.50\nchocolate...    89.99"
     },
     {
      "input": "1\nx 5",
      "expected": "x...........     5.00"
     },
     {
      "input": "1\nstrawberry 99999",
      "expected": "strawberry.. 99999.00"
     }
    ]
   },
   {
    "q": "Составьте строки отчёта с помощью std::format или std::print.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: номер заказа (целое от 1 до 9999), имя (слово из латинских букв до 8 символов) и процент выполнения (дробное число от 0 до 100).\n\n\nВыходные данные:\nДля каждого заказа строка вида «#НОМЕР |ИМЯ| ПРОЦЕНТ%», например «#0007 |  Ann   |  45.5%». Номер — четыре цифры с нулями впереди. Имя — по центру поля шириной 8. Процент прижат вправо в поле шириной 5, один знак после точки. Пробелы между частями — как в образце.",
    "lang": "cpp",
    "starter": "#include <format>\n#include <iostream>\n#include <string>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        int id = 0;\n        std::string name;\n        double percent = 0;\n        std::cin >> id >> name >> percent;\n        // шаблон: номер {:04}, имя {:^8}, процент {:5.1f}\n    }\n}",
    "solution": "#include <format>\n#include <iostream>\n#include <string>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        int id = 0;\n        std::string name;\n        double percent = 0;\n        std::cin >> id >> name >> percent;\n        std::cout << std::format(\"#{:04} |{:^8}| {:5.1f}%\\n\", id, name, percent);\n    }\n}",
    "method": "Весь вид строки задан одним шаблоном, и его легко сравнить с образцом. Ноль перед шириной заполняет поле нулями, знак ^ ставит текст по центру, а 5.1f — ширина 5 и один знак после точки.",
    "tests": [
     {
      "input": "2\n7 Anna 45.5\n1234 Bob 100",
      "expected": "#0007 |  Anna  |  45.5%\n#1234 |  Bob   | 100.0%"
     },
     {
      "input": "1\n1 Zarina 0",
      "expected": "#0001 | Zarina |   0.0%"
     },
     {
      "input": "1\n9999 Abcdefgh 99.94",
      "expected": "#9999 |Abcdefgh|  99.9%"
     }
    ]
   },
   {
    "q": "Разберите таблицу в формате CSV: поля в строке разделены точкой с запятой. Посчитайте среднюю зарплату по каждому городу.\n\n\nВходные данные:\nВ первой строке заголовок, его нужно пропустить. Дальше от 1 до 1000 строк до конца ввода вида «имя;город;зарплата». Имя и город могут состоять из нескольких слов и никогда не пусты. Зарплата — целое число от 0 до 1000000 или пустое поле, если она неизвестна: такая строка заканчивается точкой с запятой.\n\n\nВыходные данные:\nДля каждого города по алфавиту строка «город: среднее» с одним знаком после точки. Люди без зарплаты в среднем не участвуют. Если в городе нет ни одной известной зарплаты, вместо числа пишется «нет данных».",
    "lang": "cpp",
    "starter": "#include <format>\n#include <iostream>\n#include <map>\n#include <sstream>\n#include <string>\n\nstruct City {\n    long long sum = 0;\n    int count = 0;\n};\n\n\nint main() {\n    std::string line;\n    std::getline(std::cin, line); // заголовок\n    std::map<std::string, City> cities;\n    // разберите строки\n}",
    "solution": "#include <format>\n#include <iostream>\n#include <map>\n#include <sstream>\n#include <string>\n\nstruct City {\n    long long sum = 0;\n    int count = 0;\n};\n\n\nint main() {\n    std::string line;\n    std::getline(std::cin, line); // заголовок\n    std::map<std::string, City> cities;\n    while (std::getline(std::cin, line)) {\n        std::istringstream in(line);\n        std::string name, city, salary;\n        std::getline(in, name, ';');\n        std::getline(in, city, ';');\n        std::getline(in, salary, ';');\n        City& c = cities[city];\n        if (!salary.empty()) {\n            c.sum += std::stoi(salary);\n            c.count++;\n        }\n    }\n    for (const auto& [name, c] : cities) {\n        if (c.count == 0) {\n            std::cout << name << \": нет данных\\n\";\n        } else {\n            std::cout << std::format(\"{}: {:.1f}\\n\", name, static_cast<double>(c.sum) / c.count);\n        }\n    }\n}",
    "method": "Третий параметр getline режет строку по точке с запятой, и пробелы внутри имён не мешают. Для пустого последнего поля чтение не удастся, а переменная salary останется пустой, это и проверяем. Обращение cities[city] создаёт город, даже если зарплаты нет.",
    "tests": [
     {
      "input": "name;city;salary\nAnn Lee;New York;100\nBob;Paris;\nEve;New York;201",
      "expected": "New York: 150.5\nParis: нет данных"
     },
     {
      "input": "n;c;s\nA;X;0",
      "expected": "X: 0.0"
     },
     {
      "input": "h;h;h\na;B;10\nb;A;20\nc;B;",
      "expected": "A: 20.0\nB: 10.0"
     }
    ]
   },
   {
    "q": "Проверьте и сложите отрезки времени. Правильная запись — «Ч:ММ:СС» из трёх целых чисел через двоеточие: часы от 0 до 99, минуты и секунды от 0 до 59. После секунд ничего быть не должно.\n\n\nВходные данные:\nОт 1 до 100 строк без пробелов до конца ввода.\n\n\nВыходные данные:\nДля каждой неправильной строки «неверно: СТРОКА». В последней строке сумма правильных отрезков в виде Ч:ММ:СС, минуты и секунды всегда из двух цифр.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <sstream>\n#include <string>\n\nint main() {\n    std::string text;\n    long long total = 0;\n    while (std::cin >> text) {\n        std::istringstream in(text);\n        int h = 0, m = 0, s = 0;\n        char c1 = ' ', c2 = ' ';\n        // прочитайте части и проверьте их\n    }\n    // выведите сумму\n}",
    "solution": "#include <format>\n#include <iostream>\n#include <sstream>\n#include <string>\n\nint main() {\n    std::string text;\n    long long total = 0;\n    while (std::cin >> text) {\n        std::istringstream in(text);\n        int h = 0, m = 0, s = 0;\n        char c1 = ' ', c2 = ' ', extra = ' ';\n        bool ok = static_cast<bool>(in >> h >> c1 >> m >> c2 >> s);\n        ok = ok && c1 == ':' && c2 == ':';\n        ok = ok && h >= 0 && h <= 99 && m >= 0 && m <= 59 && s >= 0 && s <= 59;\n        if (ok && in >> extra) {\n            ok = false;\n        }\n        if (ok) {\n            total += h * 3600 + m * 60 + s;\n        } else {\n            std::cout << \"неверно: \" << text << \"\\n\";\n        }\n    }\n    std::cout << std::format(\"{}:{:02}:{:02}\\n\", total / 3600, total / 60 % 60, total % 60);\n}",
    "method": "Числа и разделители читаются одной цепочкой, и если где-то не число, вся цепочка даст ложь. Лишний хвост ловим так: если после секунд прочитался ещё символ, запись неверна. Сам поток std::cin при этом не ломается, потому что разбираем отдельную строку.",
    "tests": [
     {
      "input": "1:30:00\n0:45:30",
      "expected": "2:15:30"
     },
     {
      "input": "5:61:00\n1-20-30\n0:00:07x\n0:00:09",
      "expected": "неверно: 5:61:00\nневерно: 1-20-30\nневерно: 0:00:07x\n0:00:09"
     },
     {
      "input": "abc",
      "expected": "неверно: abc\n0:00:00"
     }
    ]
   },
   {
    "q": "Спрашивайте у пользователя число от 1 до 10, пока он не введёт правильное. Используйте clear и ignore, чтобы восстановить поток после ошибки.\n\n\nВходные данные:\nОт 1 до 100 строк. В каждой целое число от -1000000 до 1000000 или слово из латинских букв. Правильного числа может и не быть.\n\n\nВыходные данные:\nДля каждого слова строка «это не число», для числа вне границ «вне границ». После правильного числа строка «принято N», и программа останавливается. Если ввод закончился раньше, последняя строка «ввод закончился».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <limits>\n\nint main() {\n    int n = 0;\n    while (true) {\n        std::cin >> n;\n        // удача, конец ввода или ошибка?\n        break;\n    }\n}",
    "solution": "#include <iostream>\n#include <limits>\n\nint main() {\n    int n = 0;\n    while (true) {\n        if (std::cin >> n) {\n            if (n >= 1 && n <= 10) {\n                std::cout << \"принято \" << n << \"\\n\";\n                break;\n            }\n            std::cout << \"вне границ\\n\";\n        } else if (std::cin.eof()) {\n            std::cout << \"ввод закончился\\n\";\n            break;\n        } else {\n            std::cout << \"это не число\\n\";\n            std::cin.clear();\n            std::cin.ignore(std::numeric_limits<std::streamsize>::max(), '\\n');\n        }\n    }\n}",
    "method": "После неудачного чтения поток закрыт для работы, пока не вызван clear. Но плохое слово всё ещё стоит в начале, и без ignore программа читала бы его бесконечно. Конец ввода проверяем отдельно: его не исправить.",
    "tests": [
     {
      "input": "abc\n50\n7\n3",
      "expected": "это не число\nвне границ\nпринято 7"
     },
     {
      "input": "x\ny\n0",
      "expected": "это не число\nэто не число\nвне границ\nввод закончился"
     },
     {
      "input": "10",
      "expected": "принято 10"
     }
    ]
   },
   {
    "q": "Сохраните заметки в файл и прочитайте их обратно. Сначала запишите первую часть заметок, создав файл notes.txt заново. Потом откройте его ещё раз и допишите вторую часть. Затем прочитайте файл и напечатайте его.\n\n\nВходные данные:\nВ первой строке два целых числа: количество заметок в первой и во второй части (от 0 до 50). Дальше сами заметки, каждая на своей строке, в них могут быть пробелы.\n\n\nВыходные данные:\nСтроки файла с номерами: «1) текст». В последней строке «Строк: K, символов: M», где M — общая длина строк в байтах без переводов строки.",
    "lang": "cpp",
    "starter": "#include <fstream>\n#include <iostream>\n#include <string>\n\nvoid copyLines(std::ostream& out, int count) {\n    // прочитайте count строк из std::cin и запишите их в out\n}\n\n\nint main() {\n    int first = 0, second = 0;\n    std::cin >> first >> second;\n    std::cin.ignore(); // перевод строки после чисел\n    // запись, дозапись, чтение\n}",
    "solution": "#include <fstream>\n#include <iostream>\n#include <string>\n\nvoid copyLines(std::ostream& out, int count) {\n    std::string line;\n    for (int i = 0; i < count; i++) {\n        std::getline(std::cin, line);\n        out << line << \"\\n\";\n    }\n}\n\n\nint main() {\n    int first = 0, second = 0;\n    std::cin >> first >> second;\n    std::cin.ignore(); // перевод строки после чисел\n    {\n        std::ofstream out(\"notes.txt\");\n        copyLines(out, first);\n    }\n    {\n        std::ofstream out(\"notes.txt\", std::ios::app);\n        copyLines(out, second);\n    }\n    std::ifstream in(\"notes.txt\");\n    std::string line;\n    int count = 0;\n    std::size_t length = 0;\n    while (std::getline(in, line)) {\n        count++;\n        length += line.size();\n        std::cout << count << \") \" << line << \"\\n\";\n    }\n    std::cout << \"Строк: \" << count << \", символов: \" << length << \"\\n\";\n}",
    "method": "Без std::ios::app второе открытие стёрло бы первую часть. Фигурные скобки закрывают файл до следующего открытия. Функция принимает std::ostream — это базовый класс всех потоков вывода, поэтому ей подойдут и файл, и std::cout.",
    "tests": [
     {
      "input": "2 1\nbuy milk\ncall mom\ngo home",
      "expected": "1) buy milk\n2) call mom\n3) go home\nСтрок: 3, символов: 23"
     },
     {
      "input": "0 1\nonly",
      "expected": "1) only\nСтрок: 1, символов: 4"
     },
     {
      "input": "0 0",
      "expected": "Строк: 0, символов: 0"
     }
    ]
   },
   {
    "q": "Наведите порядок в списке файлов. С помощью std::filesystem::path определите расширение каждого файла и посчитайте, сколько файлов каждого вида. Сами файлы на диске не нужны.\n\n\nВходные данные:\nОт 1 до 100 путей до конца ввода, каждый на своей строке, в них могут быть пробелы. Папки разделены знаком /.\n\n\nВыходные данные:\nДля каждого расширения по алфавиту строка «расширение: K» (расширение вместе с точкой). Файлы без расширения считаются под именем «без расширения», эта строка идёт последней, если такие файлы есть. В самой последней строке самое короткое имя файла без папки и расширения, при равенстве первое.",
    "lang": "cpp",
    "starter": "#include <filesystem>\n#include <iostream>\n#include <map>\n#include <string>\n\nint main() {\n    std::map<std::string, int> counts;\n    std::string line;\n    while (std::getline(std::cin, line)) {\n        std::filesystem::path p = line;\n        // используйте extension и stem\n    }\n}",
    "solution": "#include <filesystem>\n#include <iostream>\n#include <map>\n#include <string>\n\nint main() {\n    std::map<std::string, int> counts;\n    int noExtension = 0;\n    std::string line, shortest;\n    bool first = true;\n    while (std::getline(std::cin, line)) {\n        std::filesystem::path p = line;\n        std::string extension = p.extension().string();\n        if (extension.empty()) {\n            noExtension++;\n        } else {\n            counts[extension]++;\n        }\n        std::string name = p.stem().string();\n        if (first || name.size() < shortest.size()) {\n            shortest = name;\n            first = false;\n        }\n    }\n    for (const auto& [extension, count] : counts) {\n        std::cout << extension << \": \" << count << \"\\n\";\n    }\n    if (noExtension > 0) {\n        std::cout << \"без расширения: \" << noExtension << \"\\n\";\n    }\n    std::cout << shortest << \"\\n\";\n}",
    "method": "Класс path сам находит последнюю точку и последний разделитель, точка в имени папки его не обманет. Искать их вручную через find легко с ошибками. Файл на диске для этого не нужен: path — просто разобранный текст.",
    "tests": [
     {
      "input": "home/ann/photo.jpg\nhome/my.docs/readme\nhome/ann/cat.jpg\nwork/plan 2.txt",
      "expected": ".jpg: 2\n.txt: 1\nбез расширения: 1\ncat"
     },
     {
      "input": "a.tar.gz",
      "expected": ".gz: 1\na.tar"
     },
     {
      "input": "bin/run",
      "expected": "без расширения: 1\nrun"
     }
    ]
   },
   {
    "q": "Напишите чтение файла настроек с разделами. Строка «[имя]» начинает раздел, строка «ключ = значение» задаёт настройку. Вокруг имени, ключа и значения могут быть лишние пробелы. Пустые строки и строки, которые начинаются с #, пропускаются.\n\n\nВходные данные:\nСначала строки настроек, потом строка «===», затем до конца ввода запросы по одному на строке: «раздел ключ». Имена и ключи — слова без пробелов, значения могут содержать пробелы внутри и не бывают пустыми. Настроек до первого раздела нет. Всего строк не больше 1000.\n\n\nВыходные данные:\nДля каждого запроса значение или «не найдено».",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <iostream>\n#include <map>\n#include <sstream>\n#include <string>\n\nstd::string trim(const std::string& text) {\n    std::size_t from = text.find_first_not_of(' ');\n    if (from == std::string::npos) {\n        return \"\";\n    }\n    std::size_t to = text.find_last_not_of(' ');\n    return text.substr(from, to - from + 1);\n}\n\n\nint main() {\n    std::map<std::string, std::map<std::string, std::string>> settings;\n    std::string line, section;\n    while (std::getline(std::cin, line) && line != \"===\") {\n        line = trim(line);\n        if (line.empty() || line[0] == '#') {\n            continue;\n        }\n        if (line[0] == '[') {\n            section = trim(line.substr(1, line.size() - 2));\n            continue;\n        }\n        std::istringstream in(line);\n        std::string key, value;\n        std::getline(in, key, '=');\n        std::getline(in, value);\n        settings[section][trim(key)] = trim(value);\n    }\n    std::string key;\n    while (std::cin >> section >> key) {\n        auto s = settings.find(section);\n        if (s == settings.end()) {\n            std::cout << \"не найдено\\n\";\n            continue;\n        }\n        auto item = s->second.find(key);\n        if (item == s->second.end()) {\n            std::cout << \"не найдено\\n\";\n        } else {\n            std::cout << item->second << \"\\n\";\n        }\n    }\n}",
    "method": "Строку режем по первому знаку равно: первый getline берёт ключ, второй — весь остаток, даже если в нём есть ещё один знак =. Методы find_first_not_of и find_last_not_of находят первый и последний символ, который не пробел. Словарь словарей хранит разделы.",
    "tests": [
     {
      "input": "# main settings\n[window]\ntitle = My first app\nwidth=800\n\n[user]\nname =  Ann\n===\nwindow title\nuser name\nuser width",
      "expected": "My first app\nAnn\nне найдено"
     },
     {
      "input": "[ a ]\nf = x=y+1\nf2=2\n===\na f\nb f",
      "expected": "x=y+1\nне найдено"
     },
     {
      "input": "[s]\nk = 1\nk = 2\n===\ns k",
      "expected": "2"
     }
    ]
   },
   {
    "q": "Напечатайте таблицу с рамкой. Ширина каждого столбца — длина самого длинного значения в нём.\n\n\nВходные данные:\nОт 1 до 50 строк до конца ввода. Поля в строке разделены запятой, их количество во всех строках одинаковое (от 1 до 10). Поля непустые, из латинских букв, цифр и пробелов. Первая строка — заголовки.\n\n\nВыходные данные:\nЛиния, заголовки, линия, остальные строки, линия. Если кроме заголовков строк нет, последняя линия не повторяется. Линия состоит из знаков + на границах столбцов и знаков - между ними. В строках поле отделено знаками | и пробелами с двух сторон. Поле прижато влево, а если состоит только из цифр — вправо.",
    "lang": "cpp",
    "starter": "#include <format>\n#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n\nstd::vector<std::string> split(const std::string& line) {\n    // разрежьте строку по запятым\n    return {};\n}\n\n\nint main() {\n    std::vector<std::vector<std::string>> rows;\n    std::string line;\n    while (std::getline(std::cin, line)) {\n        rows.push_back(split(line));\n    }\n    // найдите ширину столбцов и напечатайте таблицу\n}",
    "solution": "#include <algorithm>\n#include <format>\n#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n\nstd::vector<std::string> split(const std::string& line) {\n    std::vector<std::string> parts;\n    std::istringstream in(line);\n    std::string part;\n    while (std::getline(in, part, ',')) {\n        parts.push_back(part);\n    }\n    return parts;\n}\n\nbool isNumber(const std::string& text) {\n    return std::all_of(text.begin(), text.end(), [](char c) { return c >= '0' && c <= '9'; });\n}\n\n\nint main() {\n    std::vector<std::vector<std::string>> rows;\n    std::string line;\n    while (std::getline(std::cin, line)) {\n        rows.push_back(split(line));\n    }\n    std::vector<std::size_t> widths(rows[0].size(), 0);\n    for (const auto& row : rows) {\n        for (std::size_t i = 0; i < row.size(); i++) {\n            if (row[i].size() > widths[i]) {\n                widths[i] = row[i].size();\n            }\n        }\n    }\n    std::string border = \"+\";\n    for (std::size_t w : widths) {\n        border += std::string(w + 2, '-') + \"+\";\n    }\n    std::cout << border << \"\\n\";\n    for (std::size_t r = 0; r < rows.size(); r++) {\n        std::cout << \"|\";\n        for (std::size_t i = 0; i < rows[r].size(); i++) {\n            const std::string& cell = rows[r][i];\n            if (isNumber(cell)) {\n                std::cout << std::format(\" {:>{}} |\", cell, widths[i]);\n            } else {\n                std::cout << std::format(\" {:<{}} |\", cell, widths[i]);\n            }\n        }\n        std::cout << \"\\n\";\n        if (r == 0) {\n            std::cout << border << \"\\n\";\n        }\n    }\n    if (rows.size() > 1) {\n        std::cout << border << \"\\n\";\n    }\n}",
    "method": "Ширину нужно знать до печати, поэтому сначала читаем всё в память и проходим по таблице дважды. Ширина меняется во время работы, и в шаблоне std::format она задаётся вложенными скобками. Запись std::string(w, '-') создаёт строку из одинаковых символов.",
    "tests": [
     {
      "input": "name,age\nAnn,30\nChristopher,7",
      "expected": "+-------------+-----+\n| name        | age |\n+-------------+-----+\n| Ann         |  30 |\n| Christopher |   7 |\n+-------------+-----+"
     },
     {
      "input": "a",
      "expected": "+---+\n| a |\n+---+"
     },
     {
      "input": "id,full title,x\n100,war 1,5",
      "expected": "+-----+------------+---+\n| id  | full title | x |\n+-----+------------+---+\n| 100 | war 1      | 5 |\n+-----+------------+---+"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Для чего нужен std::istringstream?",
    "o": [
     "Чтобы читать файл с диска",
     "Чтобы сортировать символы строки",
     "Чтобы читать данные из строки как из потока",
     "Чтобы переводить строку в верхний регистр"
    ],
    "a": 2,
    "e": "Строка становится источником ввода, и к ней применимы >> и std::getline."
   },
   {
    "q": "Что делает std::getline(in, part, ',')?",
    "o": [
     "Читает до запятой, а саму запятую выбрасывает",
     "Читает строку и удаляет из неё запятые",
     "Ищет запятую и возвращает её номер",
     "Читает до запятой и оставляет её в конце part"
    ],
    "a": 0,
    "e": "Третий параметр — разделитель, он извлекается из потока, но в результат не попадает."
   },
   {
    "q": "На сколько выводов действует std::setw(8)?",
    "o": [
     "На все до конца строки",
     "На один следующий",
     "На все до конца программы",
     "На два следующих"
    ],
    "a": 1,
    "e": "Ширина сбрасывается после каждого значения, в отличие от setfill, left и setprecision."
   },
   {
    "q": "Что вернёт std::format(\"{:05.1f}\", 2.5)?",
    "o": [
     "00002.5",
     "2.50000",
     "002.5",
     "2.500"
    ],
    "a": 2,
    "e": "Вся строка занимает 5 символов вместе с точкой, после точки один знак, пустое место заполнено нулями."
   },
   {
    "q": "Открыли std::ofstream out(\"log.txt\") для существующего файла. Что будет с его содержимым?",
    "o": [
     "Сохранится, новые данные допишутся в конец",
     "Сохранится, новые данные встанут в начало",
     "Будет стёрто",
     "Произойдёт исключение"
    ],
    "a": 2,
    "e": "Для дозаписи нужен режим std::ios::app."
   },
   {
    "q": "Когда закрывается файл, открытый через std::ifstream in?",
    "o": [
     "Только после вызова in.close()",
     "При следующем запуске программы",
     "В деструкторе, когда in выходит из области видимости",
     "Сразу после чтения первой строки"
    ],
    "a": 2,
    "e": "Это RAII: поток сам освобождает свой ресурс."
   },
   {
    "q": "Пользователь ввёл abc, а программа делает std::cin >> n. Что дальше?",
    "o": [
     "В n попадёт код первой буквы",
     "Поток в состоянии ошибки, следующие чтения не работают",
     "Программа сама спросит ещё раз",
     "Слово abc пропускается, читается следующее"
    ],
    "a": 1,
    "e": "Нужны clear() и ignore(), иначе застрявшее слово так и останется первым."
   },
   {
    "q": "Что вернёт path(\"a/b/photo.jpg\").stem() из std::filesystem?",
    "o": [
     "photo.jpg",
     "photo",
     ".jpg",
     "a/b"
    ],
    "a": 1,
    "e": "Метод stem даёт имя без расширения, filename — с расширением, extension — только расширение."
   },
   {
    "q": "Почему цикл while (!in.eof()) — плохая идея?",
    "o": [
     "Метод eof() работает слишком медленно",
     "Метод eof() есть только у std::cin",
     "Цикл никогда не начнётся",
     "Конец виден только после неудачного чтения"
    ],
    "a": 3,
    "e": "Последняя строка обработается дважды. Условием делают само чтение."
   },
   {
    "q": "Чем std::println отличается от std::format?",
    "o": [
     "Работает только с числами",
     "Сразу печатает и переводит строку",
     "Возвращает строку, а не печатает",
     "Не поддерживает ширину поля"
    ],
    "a": 1,
    "e": "Функция format только создаёт строку, print и println из C++23 выводят её на экран."
   }
  ]
 },
 {
  "id": "cpp-5-1",
  "body": "## Одна функция для разных типов\nНапишем функцию, которая возвращает большее из двух чисел `int`. Потом понадобится такая же для `double`, потом для `std::string`. Тела у них одинаковые, меняется только тип:\n```cpp\nint larger(int a, int b) { return a < b ? b : a; }\ndouble larger(double a, double b) { return a < b ? b : a; }\n```\nОшибку придётся чинить в каждой копии. **Шаблон** решает эту задачу. Вы пишете код один раз, а вместо типа ставите имя-заготовку. Нужные версии компилятор создаст сам.\n\nШаблонами вы пользуетесь давно: `std::vector<int>` и `std::map<std::string, int>` — это шаблоны классов, `std::sort` — шаблон функции. Теперь научимся писать свои.\n\n## Шаблон функции\n```cpp\n#include <iostream>\n#include <string>\n\ntemplate <typename T>\nT larger(const T& a, const T& b) {\n    return a < b ? b : a;\n}\n\nint main() {\n    std::cout << larger(3, 8) << \"\\n\";     // 8\n    std::cout << larger(2.5, 1.5) << \"\\n\"; // 2.5\n    std::string x = \"cat\", y = \"dog\";\n    std::cout << larger(x, y) << \"\\n\";     // dog\n}\n```\nСтрока `template <typename T>` говорит: дальше идёт шаблон, и `T` в нём — какой-то тип. Имя может быть любым, но для одного типа обычно пишут `T`. Вместо `typename` можно встретить слово `class`, здесь это одно и то же.\n\nКогда компилятор видит `larger(3, 8)`, он подставляет `int` вместо `T` и создаёт обычную функцию. Это называется **инстанцированием**. Для трёх разных типов получатся три функции, и каждая работает так же быстро, как написанная вручную. Если шаблон ни разу не вызвали, кода в программе не будет.\n\nПараметры принимаем по `const T&`. Мы не знаем, будет ли тип маленьким, и ссылка защищает от лишней копии.\n\nШаблонных типов может быть несколько:\n```cpp\n#include <iostream>\n#include <string>\n#include <vector>\n\ntemplate <typename T, typename Predicate>\nint countWhere(const std::vector<T>& items, Predicate test) {\n    int count = 0;\n    for (const T& item : items) {\n        if (test(item)) {\n            count++;\n        }\n    }\n    return count;\n}\n\nint main() {\n    std::vector<int> v = {4, 11, 8, 15};\n    std::cout << countWhere(v, [](int x) { return x > 5; }) << \"\\n\"; // 3\n    std::vector<std::string> w = {\"a\", \"bcd\"};\n    std::cout << countWhere(w, [](const std::string& s) { return s.size() > 1; }) << \"\\n\"; // 1\n}\n```\nВторой тип здесь — любая функция или лямбда. Так устроены алгоритмы стандартной библиотеки. В отличие от `std::function`, обёртки нет, и вызов ничего не стоит.\n\n## Вывод типов\nМы не писали, чему равно `T`: компилятор понял это по аргументам. Это **вывод типов**. Он не всегда возможен:\n```cpp\ntemplate <typename T>\nT larger(const T& a, const T& b) {\n    return a < b ? b : a;\n}\n\nint main() {\n    auto x = larger(3, 2.5); // ошибка компиляции: T — это int или double?\n}\n```\nДля первого аргумента `T` — это `int`, для второго `double`. Компилятор не выбирает за нас. Тип можно указать самим, в угловых скобках:\n```cpp\n#include <iostream>\n\ntemplate <typename T>\nT larger(const T& a, const T& b) {\n    return a < b ? b : a;\n}\n\ntemplate <typename Result>\nResult half(int x) {\n    return static_cast<Result>(x) / 2;\n}\n\nint main() {\n    std::cout << larger<double>(3, 2.5) << \"\\n\"; // 3\n    std::cout << half<double>(7) << \"\\n\";        // 3.5\n    std::cout << half<int>(7) << \"\\n\";           // 3\n}\n```\nУ функции `half` тип результата не связан с параметрами, поэтому вывести его нельзя и указывать нужно всегда. Знакомая запись `static_cast<double>(x)` выглядит так же.\n\nЕсли типы разные по замыслу, объявите два параметра, а результат поручите слову `auto`:\n```cpp\n#include <iostream>\n\ntemplate <typename A, typename B>\nauto sum(const A& a, const B& b) {\n    return a + b;\n}\n\nint main() {\n    std::cout << sum(3, 2.5) << \"\\n\"; // 5.5\n}\n```\n\n> Ещё одна ловушка: текст в кавычках — это не `std::string`, а массив символов. Вызов `larger(\"cat\", \"dog\")` не соберётся. Пишите `larger<std::string>(\"cat\", \"dog\")`.\n\n## Шаблон класса\nКласс тоже может зависеть от типа. Напишем коробку, которая помнит наименьшее и наибольшее значение:\n```cpp\n#include <iostream>\n#include <string>\n\ntemplate <typename T>\nclass Range {\npublic:\n    explicit Range(const T& first) : low_(first), high_(first) {}\n    void add(const T& value) {\n        if (value < low_) {\n            low_ = value;\n        }\n        if (high_ < value) {\n            high_ = value;\n        }\n    }\n    const T& low() const { return low_; }\n    const T& high() const;\n\nprivate:\n    T low_;\n    T high_;\n};\n\n// метод можно описать и снаружи класса\ntemplate <typename T>\nconst T& Range<T>::high() const {\n    return high_;\n}\n\nint main() {\n    Range<int> temperature(20);\n    temperature.add(25);\n    temperature.add(17);\n    std::cout << temperature.low() << \"..\" << temperature.high() << \"\\n\"; // 17..25\n\n    Range<std::string> names(\"Вера\");\n    names.add(\"Анна\");\n    std::cout << names.low() << \"\\n\"; // Анна\n}\n```\n`Range` — это ещё не тип, а заготовка. Типами становятся `Range<int>` и `Range<std::string>`, и они никак не связаны: присвоить один другому нельзя.\n\nМетод снаружи начинается со своей строки `template`, а имя класса пишут вместе с параметром: `Range<T>::`.\n\nЕсли тип ясен из аргументов конструктора, его можно не указывать. Это работает с C++17:\n```cpp\nstd::vector v = {1, 2, 3};      // std::vector<int>\nstd::pair p = {7, 2.5};         // std::pair<int, double>\nstd::cout << v.size() << \" \" << p.second << \"\\n\"; // 3 2.5\n```\n\n## Параметры-значения\nПараметром шаблона бывает не только тип, но и **число**. Вы видели это в `std::array<int, 5>`. Значение должно быть известно при сборке:\n```cpp\n#include <array>\n#include <iostream>\n\ntemplate <typename T, std::size_t Size = 4>\nclass FixedStack {\npublic:\n    bool push(const T& value) {\n        if (count_ == Size) {\n            return false; // места нет\n        }\n        data_[count_] = value;\n        count_++;\n        return true;\n    }\n    std::size_t size() const { return count_; }\n    static constexpr std::size_t capacity() { return Size; }\n\nprivate:\n    std::array<T, Size> data_{};\n    std::size_t count_ = 0;\n};\n\nint main() {\n    FixedStack<int, 2> s;\n    std::cout << s.push(1) << s.push(2) << s.push(3) << \"\\n\"; // 110\n    FixedStack<char> letters; // Size = 4 по умолчанию\n    std::cout << letters.capacity() << \"\\n\"; // 4\n}\n```\nПамять выделяется сразу внутри объекта, без кучи. Слово `constexpr` разрешает вычислить функцию ещё при сборке, подробнее о нём позже.\n\n`FixedStack<int, 2>` и `FixedStack<int, 3>` — **разные типы**. Это полезно: перепутать матрицу 2 на 3 с матрицей 3 на 2 не даст сам компилятор. У параметров шаблона бывают значения по умолчанию, как у параметров функции.\n\n## Специализация\nИногда для одного типа нужно особое поведение. Например, `bool` хочется печатать словами. **Специализация** — отдельная версия шаблона для конкретного типа:\n```cpp\n#include <iostream>\n#include <string>\n\ntemplate <typename T>\nstruct Printer {\n    static std::string text(const T& value) { return std::to_string(value); }\n};\n\ntemplate <>\nstruct Printer<bool> {\n    static std::string text(bool value) { return value ? \"да\" : \"нет\"; }\n};\n\ntemplate <typename T>\nstruct Printer<T*> { // частичная: для любых указателей\n    static std::string text(T* value) { return value ? \"указатель\" : \"пусто\"; }\n};\n\nint main() {\n    std::cout << Printer<int>::text(42) << \"\\n\";         // 42\n    std::cout << Printer<bool>::text(true) << \"\\n\";      // да\n    std::cout << Printer<int*>::text(nullptr) << \"\\n\";   // пусто\n}\n```\nПустые скобки `template <>` означают: свободных параметров не осталось, это версия ровно для `bool`. Третий вариант — **частичная специализация**: она подходит целой группе типов. Компилятор берёт самую точную версию.\n\nДля функций проще написать обычную перегрузку. Если подходит и обычная функция, и шаблон, при равной точности компилятор выберет **обычную**:\n```cpp\n#include <iostream>\n#include <string>\n\ntemplate <typename T>\nstd::string toText(const T& value) { return std::to_string(value); }\n\nstd::string toText(bool value) { return value ? \"да\" : \"нет\"; }\n\nint main() {\n    std::cout << toText(5) << \" \" << toText(false) << \"\\n\"; // 5 нет\n}\n```\n\n## Где хранить шаблоны\nОбычный класс делят на две части: объявление в `.h`, тела методов в `.cpp`. С шаблоном так не получится. Чтобы создать `Range<int>`, компилятору нужен **весь код** шаблона, а соседний `.cpp` он в этот момент не видит. Итог — ошибка линковщика «undefined reference».\n\nПоэтому шаблоны целиком пишут в заголовочном файле:\n```text\n// range.h\n#pragma once\ntemplate <typename T>\nclass Range { /* объявления и тела методов */ };\n\n// main.cpp\n#include \"range.h\"\nRange<int> r(5);\n```\nМинус такого подхода: шаблон заново разбирается в каждом файле, где он подключён, и сборка идёт дольше.\n\n## Ошибки шаблонов\nШаблон проверяется дважды. Сначала синтаксис, затем — при подстановке типа — все операции. Поэтому ошибка может скрываться, пока кто-то не использует неудачный тип:\n```cpp\nstruct Point {\n    int x;\n    int y;\n};\n\ntemplate <typename T>\nT larger(const T& a, const T& b) {\n    return a < b ? b : a;\n}\n\nint main() {\n    Point p = larger(Point{1, 2}, Point{3, 4}); // ошибка компиляции: у Point нет <\n}\n```\nШаблон молча требует от `T` умения сравниваться знаком `<`. Сообщения об ошибках бывают на целый экран. Читайте их так:\n- найдите первую строку со словом `error`;\n- найдите строку «in instantiation of … requested here»: она показывает место в **вашем** коде, где подставлен тип;\n- подумайте, какой операции этому типу не хватает.\n\nВ C++20 появились концепты: они называют требования к типу прямо в заголовке. Им посвящён отдельный урок.\n\n## Итоги\n- `template <typename T>` превращает функцию или класс в заготовку для разных типов.\n- Тип функции обычно выводится из аргументов, но его можно указать: `larger<double>(3, 2.5)`.\n- Параметром шаблона бывает и число: `FixedStack<int, 2>`.\n- Специализация задаёт особую версию для типа, для функций лучше перегрузка.\n- Код шаблона целиком живёт в заголовочном файле.\n- Ошибка проявляется при подстановке типа, которому не хватает операции.",
  "tasks": [
   {
    "q": "Напишите шаблон функции largest, которая возвращает наибольшее из трёх значений одного типа. Он должен работать для целых чисел, дробных чисел и слов.\n\n\nВходные данные:\nВ первой строке слово int, double или string — тип данных. Во второй три значения этого типа через пробел: числа от -1000 до 1000, слова из маленьких латинских букв.\n\n\nВыходные данные:\nНаибольшее значение. Для слов — последнее по алфавиту.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\n// напишите шаблон largest\n\n\nint main() {\n    std::string type;\n    std::cin >> type;\n    if (type == \"int\") {\n        int a = 0, b = 0, c = 0;\n        std::cin >> a >> b >> c;\n        std::cout << largest(a, b, c) << \"\\n\";\n    } else if (type == \"double\") {\n        double a = 0, b = 0, c = 0;\n        std::cin >> a >> b >> c;\n        std::cout << largest(a, b, c) << \"\\n\";\n    } else {\n        std::string a, b, c;\n        std::cin >> a >> b >> c;\n        std::cout << largest(a, b, c) << \"\\n\";\n    }\n}",
    "solution": "#include <iostream>\n#include <string>\n\ntemplate <typename T>\nT largest(const T& a, const T& b, const T& c) {\n    T best = a;\n    if (best < b) {\n        best = b;\n    }\n    if (best < c) {\n        best = c;\n    }\n    return best;\n}\n\n\nint main() {\n    std::string type;\n    std::cin >> type;\n    if (type == \"int\") {\n        int a = 0, b = 0, c = 0;\n        std::cin >> a >> b >> c;\n        std::cout << largest(a, b, c) << \"\\n\";\n    } else if (type == \"double\") {\n        double a = 0, b = 0, c = 0;\n        std::cin >> a >> b >> c;\n        std::cout << largest(a, b, c) << \"\\n\";\n    } else {\n        std::string a, b, c;\n        std::cin >> a >> b >> c;\n        std::cout << largest(a, b, c) << \"\\n\";\n    }\n}",
    "method": "Код одинаков для всех типов, нужен только знак <. Компилятор создаст три функции по типам аргументов. Переменная best имеет тип T, а параметры приходят по константной ссылке, чтобы не копировать строки.",
    "tests": [
     {
      "input": "int\n3 9 5",
      "expected": "9"
     },
     {
      "input": "double\n1.5 -2 1.25",
      "expected": "1.5"
     },
     {
      "input": "string\npear zebra apple",
      "expected": "zebra"
     }
    ]
   },
   {
    "q": "Программа не собирается: в шаблон передают int и double, и компилятор не может вывести один тип. Исправьте вызов в main, сам шаблон не меняйте. Ответ должен сохранить дробную часть.\n\n\nВходные данные:\nЦелое число и дробное число через пробел (от -1000 до 1000).\n\n\nВыходные данные:\nРазность большего и меньшего числа с двумя знаками после точки.",
    "lang": "cpp",
    "starter": "#include <iomanip>\n#include <iostream>\n\ntemplate <typename T>\nT distance(const T& a, const T& b) {\n    return a < b ? b - a : a - b;\n}\n\n\nint main() {\n    int a = 0;\n    double b = 0;\n    std::cin >> a >> b;\n    std::cout << std::fixed << std::setprecision(2);\n    std::cout << distance(a, b) << \"\\n\";\n}",
    "solution": "#include <iomanip>\n#include <iostream>\n\ntemplate <typename T>\nT distance(const T& a, const T& b) {\n    return a < b ? b - a : a - b;\n}\n\n\nint main() {\n    int a = 0;\n    double b = 0;\n    std::cin >> a >> b;\n    std::cout << std::fixed << std::setprecision(2);\n    std::cout << distance<double>(a, b) << \"\\n\";\n}",
    "method": "Когда тип указан явно, вывод не нужен, и целое число само превращается в double. Вариант distance<int> тоже собрался бы, но отбросил бы дробную часть.",
    "tests": [
     {
      "input": "5 2.25",
      "expected": "2.75"
     },
     {
      "input": "-3 1.5",
      "expected": "4.50"
     },
     {
      "input": "7 7",
      "expected": "0.00"
     }
    ]
   },
   {
    "q": "Напишите шаблон функции join, которая соединяет элементы вектора любого печатаемого типа в строку через разделитель. Удобно собирать её в std::ostringstream.\n\n\nВходные данные:\nВ первой строке разделитель — слово из одного или нескольких знаков. Во второй от 1 до 100 целых чисел через пробел. В третьей от 1 до 100 слов через пробел.\n\n\nВыходные данные:\nДве строки: соединённые числа и соединённые слова.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n\n// напишите шаблон join\n\n\nint main() {\n    std::string separator, line;\n    std::getline(std::cin, separator);\n    // прочитайте две строки, разберите их и вызовите join\n}",
    "solution": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <vector>\n\ntemplate <typename T>\nstd::string join(const std::vector<T>& items, const std::string& separator) {\n    std::ostringstream out;\n    for (std::size_t i = 0; i < items.size(); i++) {\n        if (i > 0) {\n            out << separator;\n        }\n        out << items[i];\n    }\n    return out.str();\n}\n\ntemplate <typename T>\nstd::vector<T> readLine() {\n    std::string line;\n    std::getline(std::cin, line);\n    std::istringstream in(line);\n    std::vector<T> items;\n    T item{};\n    while (in >> item) {\n        items.push_back(item);\n    }\n    return items;\n}\n\n\nint main() {\n    std::string separator;\n    std::getline(std::cin, separator);\n    std::vector<int> numbers = readLine<int>();\n    std::vector<std::string> words = readLine<std::string>();\n    std::cout << join(numbers, separator) << \"\\n\";\n    std::cout << join(words, separator) << \"\\n\";\n}",
    "method": "По аргументу типа std::vector<T> компилятор сам понимает, чему равно T. У функции чтения аргументов нет, поэтому тип указывают в угловых скобках. Запись T item{} создаёт значение по умолчанию: ноль или пустую строку.",
    "tests": [
     {
      "input": ",\n1 2 3\na b",
      "expected": "1,2,3\na,b"
     },
     {
      "input": "->\n7\ngo stop go",
      "expected": "7\ngo->stop->go"
     },
     {
      "input": "+\n-1 -2\nx",
      "expected": "-1+-2\nx"
     }
    ]
   },
   {
    "q": "Напишите шаблон класса Tracker, который принимает значения любого типа и помнит наименьшее, наибольшее и их количество. Пока значений нет, методы low и high возвращают пустой std::optional.\n\n\nВходные данные:\nВ первой строке от 1 до 100 целых чисел через пробел. Во второй от 0 до 100 слов через пробел: слов может не быть совсем.\n\n\nВыходные данные:\nДве строки — для чисел и для слов — вида «K: MIN..MAX», где K — количество. Если значений нет, строка «0: пусто».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <optional>\n#include <sstream>\n#include <string>\n\ntemplate <typename T>\nclass Tracker {\npublic:\n    void add(const T& value) {\n        // обновите данные\n    }\n    // методы low, high, count\n\nprivate:\n    std::optional<T> low_;\n    std::optional<T> high_;\n    int count_ = 0;\n};\n\n\nint main() {\n    // прочитайте две строки и заполните два объекта\n}",
    "solution": "#include <iostream>\n#include <optional>\n#include <sstream>\n#include <string>\n\ntemplate <typename T>\nclass Tracker {\npublic:\n    void add(const T& value) {\n        if (!low_ || value < *low_) {\n            low_ = value;\n        }\n        if (!high_ || *high_ < value) {\n            high_ = value;\n        }\n        count_++;\n    }\n    const std::optional<T>& low() const { return low_; }\n    const std::optional<T>& high() const { return high_; }\n    int count() const { return count_; }\n\nprivate:\n    std::optional<T> low_;\n    std::optional<T> high_;\n    int count_ = 0;\n};\n\ntemplate <typename T>\nvoid process() {\n    std::string line;\n    std::getline(std::cin, line);\n    std::istringstream in(line);\n    Tracker<T> tracker;\n    T value{};\n    while (in >> value) {\n        tracker.add(value);\n    }\n    std::cout << tracker.count() << \": \";\n    if (tracker.low() && tracker.high()) {\n        std::cout << *tracker.low() << \"..\" << *tracker.high() << \"\\n\";\n    } else {\n        std::cout << \"пусто\\n\";\n    }\n}\n\n\nint main() {\n    process<int>();\n    process<std::string>();\n}",
    "method": "Класс требует от T только знака <. Пустой optional честно показывает, что значений ещё не было: число 0 на его месте можно было бы принять за настоящее. Чтение и вывод тоже вынесены в шаблон, чтобы не писать их дважды.",
    "tests": [
     {
      "input": "5 -3 12\npear fig",
      "expected": "3: -3..12\n2: fig..pear"
     },
     {
      "input": "4 4",
      "expected": "2: 4..4\n0: пусто"
     },
     {
      "input": "0\nb a c b",
      "expected": "1: 0..0\n4: a..c"
     }
    ]
   },
   {
    "q": "Напишите класс RingBuffer с двумя параметрами шаблона: тип элемента и размер. Он хранит последние Size значений: когда место кончается, новое занимает место самого старого. Внутри используйте std::array.\n\n\nВходные данные:\nВ первой строке слово small (размер 3) или big (размер 5). Дальше до конца ввода целые числа через пробел (от 1 до 1000 чисел).\n\n\nВыходные данные:\nДве строки: хранимые числа от старого к новому через пробел и их сумма.",
    "lang": "cpp",
    "starter": "#include <array>\n#include <iostream>\n#include <string>\n\ntemplate <typename T, std::size_t Size>\nclass RingBuffer {\npublic:\n    void push(const T& value) {\n        // запишите значение на место next_ и сдвиньте next_ по кругу\n    }\n    std::size_t size() const { return count_; }\n    const T& at(std::size_t i) const {\n        // i-е значение, считая от самого старого\n        return data_[0];\n    }\n\nprivate:\n    std::array<T, Size> data_{};\n    std::size_t next_ = 0;\n    std::size_t count_ = 0;\n};\n\n\nint main() {\n    std::string mode;\n    std::cin >> mode;\n    // RingBuffer<int, 3> или RingBuffer<int, 5>\n}",
    "solution": "#include <array>\n#include <iostream>\n#include <string>\n\ntemplate <typename T, std::size_t Size>\nclass RingBuffer {\npublic:\n    void push(const T& value) {\n        data_[next_] = value;\n        next_ = (next_ + 1) % Size;\n        if (count_ < Size) {\n            count_++;\n        }\n    }\n    std::size_t size() const { return count_; }\n    const T& at(std::size_t i) const {\n        return data_[(next_ + Size - count_ + i) % Size];\n    }\n\nprivate:\n    std::array<T, Size> data_{};\n    std::size_t next_ = 0;\n    std::size_t count_ = 0;\n};\n\ntemplate <std::size_t Size>\nvoid run() {\n    RingBuffer<int, Size> buffer;\n    int x = 0;\n    while (std::cin >> x) {\n        buffer.push(x);\n    }\n    int sum = 0;\n    for (std::size_t i = 0; i < buffer.size(); i++) {\n        if (i > 0) {\n            std::cout << \" \";\n        }\n        std::cout << buffer.at(i);\n        sum += buffer.at(i);\n    }\n    std::cout << \"\\n\" << sum << \"\\n\";\n}\n\n\nint main() {\n    std::string mode;\n    std::cin >> mode;\n    if (mode == \"small\") {\n        run<3>();\n    } else {\n        run<5>();\n    }\n}",
    "method": "Размер — часть типа, поэтому прочитать его из ввода нельзя: он нужен при сборке. Мы заранее создаём две версии и выбираем одну. Остаток от деления возвращает номер в начало массива. Самое старое значение стоит на count_ мест раньше, чем next_, а прибавка Size не даёт беззнаковому числу уйти ниже нуля.",
    "tests": [
     {
      "input": "small\n1 2 3 4 5",
      "expected": "3 4 5\n12"
     },
     {
      "input": "big\n7 8",
      "expected": "7 8\n15"
     },
     {
      "input": "big\n1 2 3 4 5 6",
      "expected": "2 3 4 5 6\n20"
     }
    ]
   },
   {
    "q": "Напишите шаблон структуры Formatter с методом text, который превращает значение в строку. Общая версия использует std::to_string. Сделайте специализации: для bool — «да» или «нет», для std::string — текст в кавычках, для char — символ в апострофах.\n\n\nВходные данные:\nДо 100 строк до конца ввода вида «тип значение». Типы: int (целое число), bool (0 или 1), string (слово), char (один символ, не пробел).\n\n\nВыходные данные:\nДля каждой строки полученный текст. Кавычки обычные, вида \".",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\ntemplate <typename T>\nstruct Formatter {\n    static std::string text(const T& value) { return std::to_string(value); }\n};\n\n// специализации\n\ntemplate <typename T>\nvoid readAndShow() {\n    T value{};\n    std::cin >> value;\n    std::cout << Formatter<T>::text(value) << \"\\n\";\n}\n\n\nint main() {\n    std::string type;\n    while (std::cin >> type) {\n        // вызовите readAndShow с нужным типом\n    }\n}",
    "solution": "#include <iostream>\n#include <string>\n\ntemplate <typename T>\nstruct Formatter {\n    static std::string text(const T& value) { return std::to_string(value); }\n};\n\ntemplate <>\nstruct Formatter<bool> {\n    static std::string text(bool value) { return value ? \"да\" : \"нет\"; }\n};\n\ntemplate <>\nstruct Formatter<std::string> {\n    static std::string text(const std::string& value) { return \"\\\"\" + value + \"\\\"\"; }\n};\n\ntemplate <>\nstruct Formatter<char> {\n    static std::string text(char value) { return std::string(\"'\") + value + \"'\"; }\n};\n\ntemplate <typename T>\nvoid readAndShow() {\n    T value{};\n    std::cin >> value;\n    std::cout << Formatter<T>::text(value) << \"\\n\";\n}\n\n\nint main() {\n    std::string type;\n    while (std::cin >> type) {\n        if (type == \"int\") {\n            readAndShow<int>();\n        } else if (type == \"bool\") {\n            readAndShow<bool>();\n        } else if (type == \"string\") {\n            readAndShow<std::string>();\n        } else {\n            readAndShow<char>();\n        }\n    }\n}",
    "method": "Функция readAndShow одна для всех типов, а различия спрятаны в специализациях. Без версии для char общий шаблон напечатал бы код символа, а для std::string не собрался бы: to_string не умеет работать со строкой. Если забыть версию для bool, ошибки не будет, но вместо слова напечатается 1.",
    "tests": [
     {
      "input": "int 42\nbool 1\nstring cat\nchar z",
      "expected": "42\nда\n\"cat\"\n'z'"
     },
     {
      "input": "bool 0\nint -7",
      "expected": "нет\n-7"
     },
     {
      "input": "string int",
      "expected": "\"int\""
     }
    ]
   },
   {
    "q": "Напишите шаблон функции groupBy. Она принимает вектор элементов любого типа и функцию, которая по элементу вычисляет ключ, и возвращает std::map из ключа в вектор элементов. Примените её трижды: сгруппируйте слова по длине, затем по первой букве, а числа — по остатку от деления на 3.\n\n\nВходные данные:\nВ первой строке от 1 до 100 слов из маленьких латинских букв через пробел. Во второй от 1 до 100 целых чисел от 0 до 1000 через пробел.\n\n\nВыходные данные:\nТри группы строк подряд. Каждая строка вида «ключ: элементы через пробел», ключи по возрастанию, элементы в порядке ввода. Перед каждой группой строка «по длине», «по букве» или «по остатку».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <map>\n#include <sstream>\n#include <string>\n#include <vector>\n\ntemplate <typename Key, typename T, typename Function>\nstd::map<Key, std::vector<T>> groupBy(const std::vector<T>& items, Function keyOf) {\n    // разложите элементы по ключам\n    return {};\n}\n\n\nint main() {\n    std::string line;\n    std::vector<std::string> words;\n    std::vector<int> numbers;\n    // прочитайте данные; вызов: groupBy<std::size_t>(words, лямбда)\n}",
    "solution": "#include <iostream>\n#include <map>\n#include <sstream>\n#include <string>\n#include <vector>\n\ntemplate <typename Key, typename T, typename Function>\nstd::map<Key, std::vector<T>> groupBy(const std::vector<T>& items, Function keyOf) {\n    std::map<Key, std::vector<T>> groups;\n    for (const T& item : items) {\n        groups[keyOf(item)].push_back(item);\n    }\n    return groups;\n}\n\ntemplate <typename Key, typename T>\nvoid show(const std::string& title, const std::map<Key, std::vector<T>>& groups) {\n    std::cout << title << \"\\n\";\n    for (const auto& [key, items] : groups) {\n        std::cout << key << \":\";\n        for (const T& item : items) {\n            std::cout << \" \" << item;\n        }\n        std::cout << \"\\n\";\n    }\n}\n\ntemplate <typename T>\nstd::vector<T> readLine() {\n    std::string line;\n    std::getline(std::cin, line);\n    std::istringstream in(line);\n    std::vector<T> items;\n    T item{};\n    while (in >> item) {\n        items.push_back(item);\n    }\n    return items;\n}\n\n\nint main() {\n    std::vector<std::string> words = readLine<std::string>();\n    std::vector<int> numbers = readLine<int>();\n    show(\"по длине\", groupBy<std::size_t>(words, [](const std::string& w) { return w.size(); }));\n    show(\"по букве\", groupBy<char>(words, [](const std::string& w) { return w[0]; }));\n    show(\"по остатку\", groupBy<int>(numbers, [](int x) { return x % 3; }));\n}",
    "method": "Тип ключа вывести из параметров нельзя, поэтому он стоит первым и указывается явно, а T и Function компилятор находит сам. Функция ничего не знает о словах и числах, всё особенное приходит в лямбде.",
    "tests": [
     {
      "input": "cat dog mouse cow\n4 9 7 2",
      "expected": "по длине\n3: cat dog cow\n5: mouse\nпо букве\nc: cat cow\nd: dog\nm: mouse\nпо остатку\n0: 9\n1: 4 7\n2: 2"
     },
     {
      "input": "a\n0",
      "expected": "по длине\n1: a\nпо букве\na: a\nпо остатку\n0: 0"
     },
     {
      "input": "bb aa b\n3 6 5",
      "expected": "по длине\n1: b\n2: bb aa\nпо букве\na: aa\nb: bb b\nпо остатку\n0: 3 6\n2: 5"
     }
    ]
   },
   {
    "q": "Напишите шаблон класса Table с параметрами: тип ключа, тип значения. Он хранит пары в порядке добавления и умеет: set — записать значение (для существующего ключа заменить, место не меняется), get — вернуть std::optional со значением, remove — удалить ключ и сообщить, был ли он.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: «set ключ значение», «get ключ» или «remove ключ». Ключ — слово, значение — целое число от -1000 до 1000.\n\n\nВыходные данные:\nДля get — значение или «нет». Для remove — «удалено» или «нет». В последней строке все пары «ключ=значение» через пробел в порядке добавления или «пусто».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <optional>\n#include <string>\n#include <utility>\n#include <vector>\n\ntemplate <typename Key, typename Value>\nclass Table {\npublic:\n    void set(const Key& key, const Value& value) {\n        // замените или добавьте\n    }\n    std::optional<Value> get(const Key& key) const {\n        return std::nullopt;\n    }\n    bool remove(const Key& key) {\n        return false;\n    }\n    const std::vector<std::pair<Key, Value>>& items() const { return items_; }\n\nprivate:\n    std::vector<std::pair<Key, Value>> items_;\n};\n\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    Table<std::string, int> table;\n    // выполните команды\n}",
    "solution": "#include <iostream>\n#include <optional>\n#include <string>\n#include <utility>\n#include <vector>\n\ntemplate <typename Key, typename Value>\nclass Table {\npublic:\n    void set(const Key& key, const Value& value) {\n        for (auto& item : items_) {\n            if (item.first == key) {\n                item.second = value;\n                return;\n            }\n        }\n        items_.push_back({key, value});\n    }\n    std::optional<Value> get(const Key& key) const {\n        for (const auto& item : items_) {\n            if (item.first == key) {\n                return item.second;\n            }\n        }\n        return std::nullopt;\n    }\n    bool remove(const Key& key) {\n        return std::erase_if(items_, [&key](const auto& item) { return item.first == key; }) > 0;\n    }\n    const std::vector<std::pair<Key, Value>>& items() const { return items_; }\n\nprivate:\n    std::vector<std::pair<Key, Value>> items_;\n};\n\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    Table<std::string, int> table;\n    for (int i = 0; i < n; i++) {\n        std::string command, key;\n        std::cin >> command >> key;\n        if (command == \"set\") {\n            int value = 0;\n            std::cin >> value;\n            table.set(key, value);\n        } else if (command == \"get\") {\n            std::optional<int> value = table.get(key);\n            if (value) {\n                std::cout << *value << \"\\n\";\n            } else {\n                std::cout << \"нет\\n\";\n            }\n        } else {\n            std::cout << (table.remove(key) ? \"удалено\" : \"нет\") << \"\\n\";\n        }\n    }\n    if (table.items().empty()) {\n        std::cout << \"пусто\";\n    }\n    for (std::size_t i = 0; i < table.items().size(); i++) {\n        const auto& [key, value] = table.items()[i];\n        std::cout << (i > 0 ? \" \" : \"\") << key << \"=\" << value;\n    }\n    std::cout << \"\\n\";\n}",
    "method": "Словарь std::map упорядочил бы ключи, а здесь нужен порядок добавления, поэтому внутри вектор пар. От Key требуется только сравнение ==, а от Value — копирование. Поиск занимает O(n), для маленьких таблиц это не страшно.",
    "tests": [
     {
      "input": "6\nset b 2\nset a 1\nset b 5\nget b\nget z\nremove z",
      "expected": "5\nнет\nнет\nb=5 a=1"
     },
     {
      "input": "3\nset x 1\nremove x\nget x",
      "expected": "удалено\nнет\nпусто"
     },
     {
      "input": "4\nset a 1\nset b 2\nremove a\nset a 3",
      "expected": "удалено\nb=2 a=3"
     }
    ]
   },
   {
    "q": "Напишите шаблон структуры Matrix с параметрами: тип элемента, количество строк и столбцов. Напишите умножение так, чтобы матрицы с неподходящими размерами не давали программе собраться. Элемент ответа в строке i и столбце j — сумма произведений элементов строки i первой матрицы на элементы столбца j второй.\n\n\nВходные данные:\nСначала матрица A: 2 строки по 3 целых числа. Затем матрица B: 3 строки по 2 целых числа. Числа от -100 до 100.\n\n\nВыходные данные:\nМатрица A * B (2 на 2), затем строка «===», затем матрица B * A (3 на 3). Числа в строке через пробел.",
    "lang": "cpp",
    "starter": "#include <array>\n#include <iostream>\n\ntemplate <typename T, std::size_t Rows, std::size_t Cols>\nstruct Matrix {\n    std::array<std::array<T, Cols>, Rows> data{};\n};\n\n// напишите operator* с параметрами T, R, N, C\n\n\nint main() {\n    Matrix<int, 2, 3> a;\n    Matrix<int, 3, 2> b;\n    // прочитайте, умножьте, выведите\n}",
    "solution": "#include <array>\n#include <iostream>\n\ntemplate <typename T, std::size_t Rows, std::size_t Cols>\nstruct Matrix {\n    std::array<std::array<T, Cols>, Rows> data{};\n};\n\ntemplate <typename T, std::size_t R, std::size_t N, std::size_t C>\nMatrix<T, R, C> operator*(const Matrix<T, R, N>& a, const Matrix<T, N, C>& b) {\n    Matrix<T, R, C> result;\n    for (std::size_t i = 0; i < R; i++) {\n        for (std::size_t j = 0; j < C; j++) {\n            for (std::size_t k = 0; k < N; k++) {\n                result.data[i][j] += a.data[i][k] * b.data[k][j];\n            }\n        }\n    }\n    return result;\n}\n\ntemplate <typename T, std::size_t R, std::size_t C>\nvoid readMatrix(Matrix<T, R, C>& m) {\n    for (auto& row : m.data) {\n        for (T& x : row) {\n            std::cin >> x;\n        }\n    }\n}\n\ntemplate <typename T, std::size_t R, std::size_t C>\nvoid show(const Matrix<T, R, C>& m) {\n    for (const auto& row : m.data) {\n        for (std::size_t j = 0; j < C; j++) {\n            std::cout << (j > 0 ? \" \" : \"\") << row[j];\n        }\n        std::cout << \"\\n\";\n    }\n}\n\n\nint main() {\n    Matrix<int, 2, 3> a;\n    Matrix<int, 3, 2> b;\n    readMatrix(a);\n    readMatrix(b);\n    show(a * b);\n    std::cout << \"===\\n\";\n    show(b * a);\n}",
    "method": "Размер N стоит сразу в двух параметрах, и компилятор проверяет, что он совпадает. Выражение a * a не соберётся, и ошибка найдётся раньше запуска. Размер ответа тоже выводится сам. Пустые скобки у data заполняют ответ нулями.",
    "tests": [
     {
      "input": "1 2 3\n4 5 6\n1 0\n0 1\n1 1",
      "expected": "4 5\n10 11\n===\n1 2 3\n4 5 6\n5 7 9"
     },
     {
      "input": "0 0 0\n0 0 0\n1 2\n3 4\n5 6",
      "expected": "0 0\n0 0\n===\n0 0 0\n0 0 0\n0 0 0"
     },
     {
      "input": "1 0 0\n0 1 0\n2 3\n4 5\n6 7",
      "expected": "2 3\n4 5\n===\n2 3 0\n4 5 0\n6 7 0"
     }
    ]
   },
   {
    "q": "Напишите свою очередь с приоритетом — шаблон класса Heap с параметрами: тип элемента и тип правила сравнения. Правило передаётся в конструктор и отвечает, должен ли первый элемент выйти раньше второго. Внутри вектор. Добавление ставит элемент в конец и поднимает его, пока он важнее родителя: у элемента i родитель стоит на месте (i - 1) / 2. Удаление ставит последний элемент на первое место и опускает его, меняя с более важным из детей 2 * i + 1 и 2 * i + 2.\n\n\nВходные данные:\nВ первой строке от 1 до 1000 целых чисел через пробел. Во второй от 1 до 1000 слов через пробел.\n\n\nВыходные данные:\nДве строки: числа в порядке выхода из кучи «меньшее раньше» и слова в порядке выхода из кучи «длинное раньше, при равной длине по алфавиту».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <utility>\n#include <vector>\n\ntemplate <typename T, typename Before>\nclass Heap {\npublic:\n    explicit Heap(Before before) : before_(before) {}\n    bool empty() const { return items_.empty(); }\n    const T& top() const { return items_.front(); }\n    void push(const T& value) {\n        // добавьте в конец и поднимите\n    }\n    void pop() {\n        // последний на первое место и опустите\n    }\n\nprivate:\n    std::vector<T> items_;\n    Before before_;\n};\n\n\nint main() {\n    // тип лямбды поможет вывести шаблон функции с параметром Before\n}",
    "solution": "#include <iostream>\n#include <sstream>\n#include <string>\n#include <utility>\n#include <vector>\n\ntemplate <typename T, typename Before>\nclass Heap {\npublic:\n    explicit Heap(Before before) : before_(before) {}\n    bool empty() const { return items_.empty(); }\n    const T& top() const { return items_.front(); }\n    void push(const T& value) {\n        items_.push_back(value);\n        std::size_t i = items_.size() - 1;\n        while (i > 0 && before_(items_[i], items_[(i - 1) / 2])) {\n            std::swap(items_[i], items_[(i - 1) / 2]);\n            i = (i - 1) / 2;\n        }\n    }\n    void pop() {\n        items_.front() = items_.back();\n        items_.pop_back();\n        std::size_t i = 0;\n        while (true) {\n            std::size_t best = i;\n            for (std::size_t child = 2 * i + 1; child <= 2 * i + 2; child++) {\n                if (child < items_.size() && before_(items_[child], items_[best])) {\n                    best = child;\n                }\n            }\n            if (best == i) {\n                return;\n            }\n            std::swap(items_[i], items_[best]);\n            i = best;\n        }\n    }\n\nprivate:\n    std::vector<T> items_;\n    Before before_;\n};\n\ntemplate <typename T, typename Before>\nvoid process(Before before) {\n    std::string line;\n    std::getline(std::cin, line);\n    std::istringstream in(line);\n    Heap<T, Before> heap(before);\n    T item{};\n    while (in >> item) {\n        heap.push(item);\n    }\n    bool first = true;\n    while (!heap.empty()) {\n        std::cout << (first ? \"\" : \" \") << heap.top();\n        heap.pop();\n        first = false;\n    }\n    std::cout << \"\\n\";\n}\n\n\nint main() {\n    process<int>([](int a, int b) { return a < b; });\n    process<std::string>([](const std::string& a, const std::string& b) {\n        if (a.size() != b.size()) {\n            return a.size() > b.size();\n        }\n        return a < b;\n    });\n}",
    "method": "Имя типа лямбды знает только компилятор, поэтому её передаём в шаблон функции, и тип Before выводится сам. Порядок задаёт только правило, сама куча одна для всех типов. Функция std::swap меняет два значения местами. И подъём, и спуск идут по одной ветке дерева, это O(log n).",
    "tests": [
     {
      "input": "5 1 4 1 3\nkiwi fig banana plum",
      "expected": "1 1 3 4 5\nbanana kiwi plum fig"
     },
     {
      "input": "7\na",
      "expected": "7\na"
     },
     {
      "input": "2 -2 0\nbb ab abc c",
      "expected": "-2 0 2\nabc ab bb c"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что такое шаблон функции?",
    "o": [
     "Функция, которую можно вызвать только один раз",
     "Заготовка, по которой компилятор создаёт функции для разных типов",
     "Функция, которая определяет тип во время работы",
     "Функция без имени, записанная в месте вызова"
    ],
    "a": 1,
    "e": "Версия для каждого типа создаётся при сборке, во время работы ничего не определяется."
   },
   {
    "q": "Почему larger(3, 2.5) для шаблона с одним T не собирается?",
    "o": [
     "Шаблоны не работают с дробными числами",
     "Из аргументов получаются два разных T",
     "Тройку нельзя сравнить с числом 2.5",
     "Не хватает точки с запятой"
    ],
    "a": 1,
    "e": "Из первого аргумента выводится int, из второго double. Помогает larger<double>(3, 2.5)."
   },
   {
    "q": "Когда тип шаблона функции обязательно указывать явно?",
    "o": [
     "Когда параметров больше одного",
     "Когда он не встречается в типах параметров",
     "Когда функция возвращает значение",
     "Всегда, если тип не int"
    ],
    "a": 1,
    "e": "Вывод идёт по аргументам. Если T стоит только в типе результата, подсказать его нечему."
   },
   {
    "q": "Как связаны Range<int> и Range<double>?",
    "o": [
     "Это два разных, не связанных типа",
     "Это один тип с разными данными",
     "Range<double> наследует от Range<int>",
     "Один неявно превращается в другой"
    ],
    "a": 0,
    "e": "Компилятор создаёт из шаблона отдельный класс для каждого набора параметров."
   },
   {
    "q": "Можно ли прочитать n из ввода и написать FixedStack<int, n>?",
    "o": [
     "Да, если n положительное",
     "Да, если n имеет тип std::size_t",
     "Нет, параметром шаблона бывает только тип",
     "Нет, значение нужно уже при сборке"
    ],
    "a": 3,
    "e": "Параметры-значения — часть типа, поэтому они должны быть известны компилятору."
   },
   {
    "q": "Что означает запись template <> struct Printer<bool>?",
    "o": [
     "Отдельная версия шаблона для типа bool",
     "Шаблон без единого метода",
     "Запрет использовать Printer с типом bool",
     "Ошибка: пропущено имя типа"
    ],
    "a": 0,
    "e": "Это полная специализация: свободных параметров не осталось."
   },
   {
    "q": "Есть шаблон toText(const T&) и обычная функция toText(bool). Какую выберет вызов toText(true)?",
    "o": [
     "Шаблон",
     "Обе по очереди",
     "Обычную функцию",
     "Код не соберётся"
    ],
    "a": 2,
    "e": "При равной точности обычная функция побеждает шаблон."
   },
   {
    "q": "Почему тело шаблона обычно пишут в заголовочном файле?",
    "o": [
     "Так программа быстрее работает",
     "Компилятору нужен весь код, чтобы подставить тип",
     "В файлах .cpp слово template запрещено",
     "Так код скрыт от других программистов"
    ],
    "a": 1,
    "e": "Если тело осталось в другом .cpp, нужная версия не создастся и линковщик сообщит об ошибке."
   },
   {
    "q": "Шаблон использует a < b, а у структуры Point такого оператора нет. Когда это обнаружится?",
    "o": [
     "При объявлении шаблона",
     "Во время работы программы",
     "При сборке вызова с Point",
     "Никогда, сравнятся адреса"
    ],
    "a": 2,
    "e": "Операции проверяются, когда вместо T подставлен конкретный тип."
   },
   {
    "q": "Шаблон класса ни разу не использован в программе. Что с ним будет?",
    "o": [
     "Кода для него в программе не появится",
     "Компилятор создаст версию для int",
     "Сборка закончится ошибкой",
     "Создадутся версии для всех типов"
    ],
    "a": 0,
    "e": "Инстанцирование происходит только для тех типов, которые действительно понадобились."
   }
  ]
 },
 {
  "id": "cpp-5-2",
  "body": "## Чем плох обычный указатель\nВ уроке о памяти вы создавали объекты в куче через `new` и удаляли через `delete`. На словах просто, а на деле опасно:\n```text\nvoid process(int n) {\n    Report* r = new Report(n);\n    if (n < 0) {\n        return;          // забыли delete: утечка\n    }\n    r->check();          // вылетело исключение: снова утечка\n    delete r;\n}\n```\nОбычный указатель не говорит, **кто владеет** объектом, то есть кто обязан его удалить. Никто не удалил — утечка. Удалили дважды — неопределённое поведение.\n\nРешение вы уже знаете: это **RAII**. Ресурсом должен владеть объект, который освобождает его в деструкторе. Для памяти такие объекты готовы в библиотеке `<memory>`. Их называют **умными указателями**:\n- `std::unique_ptr` — у объекта один владелец;\n- `std::shared_ptr` — владельцев несколько, объект живёт, пока есть хоть один;\n- `std::weak_ptr` — наблюдатель, который не владеет.\n\n## std::unique_ptr\n`std::unique_ptr<T>` хранит указатель и сам вызывает `delete`, когда выходит из области видимости:\n```cpp\n#include <iostream>\n#include <memory>\n#include <string>\n\nstruct Robot {\n    std::string name;\n    explicit Robot(std::string n) : name(n) { std::cout << \"Создан \" << name << \"\\n\"; }\n    ~Robot() { std::cout << \"Удалён \" << name << \"\\n\"; }\n    void hello() const { std::cout << \"Я \" << name << \"\\n\"; }\n};\n\nint main() {\n    {\n        std::unique_ptr<Robot> r = std::make_unique<Robot>(\"R2\");\n        r->hello();\n        std::cout << (*r).name << \"\\n\";\n    }\n    std::cout << \"Конец\\n\";\n}\n// Создан R2\n// Я R2\n// R2\n// Удалён R2\n// Конец\n```\nПользоваться им можно как обычным указателем: есть `*` и `->`. Писать `delete` не нужно. Деструктор сработает и при раннем `return`, и при исключении. По размеру и скорости он равен обычному указателю.\n\nПустой умный указатель равен `nullptr`. Проверяют его обычным условием:\n```cpp\nstd::unique_ptr<int> p;\nstd::cout << (p ? \"есть\" : \"пусто\") << \"\\n\"; // пусто\np = std::make_unique<int>(7);\nif (p) {\n    std::cout << *p << \"\\n\"; // 7\n}\np.reset();                   // удалить объект раньше срока\nstd::cout << (p == nullptr) << \"\\n\"; // 1\n```\nМетоды:\n- `reset()` удаляет объект и делает указатель пустым;\n- `get()` отдаёт обычный указатель, но владение остаётся у `unique_ptr`;\n- `release()` отдаёт обычный указатель **вместе** с владением, и удалять придётся вручную. Нужен редко.\n\n> Разыменовать пустой умный указатель так же нельзя, как и обычный `nullptr`. Сначала проверьте его.\n\n## std::make_unique\nФункция `std::make_unique<T>(аргументы)` создаёт объект в куче и сразу отдаёт его во владение. Аргументы попадают в конструктор. Тип слева тогда удобно заменить на `auto`:\n```cpp\nauto number = std::make_unique<int>(42);\nauto text = std::make_unique<std::string>(3, 'x'); // конструктор std::string(3, 'x')\nauto block = std::make_unique<int[]>(5);           // массив из пяти нулей\nblock[2] = 9;\nstd::cout << *number << \" \" << *text << \" \" << block[1] + block[2] << \"\\n\"; // 42 xxx 9\n```\nПочему не `std::unique_ptr<int> p(new int(42))`? Так тоже можно, но с `make_unique` слово `new` в программе не встречается совсем, тип не пишется дважды, и нет мига, когда памятью никто не владеет.\n\nДля массивов обычно лучше `std::vector`.\n\n## Передача владения\nВладелец один, поэтому **копировать** `unique_ptr` запрещено:\n```cpp\n#include <memory>\n\nint main() {\n    auto a = std::make_unique<int>(5);\n    auto b = a; // ошибка компиляции: копирование удалено\n}\n```\nЗато владение можно **передать**. Для этого пишут `std::move` из `<utility>`. Старый указатель становится пустым:\n```cpp\nauto a = std::make_unique<int>(5);\nauto b = std::move(a);\nstd::cout << (a ? \"есть\" : \"пусто\") << \" \" << *b << \"\\n\"; // пусто 5\n```\nЭто как единственный ключ от квартиры: отдали — сами войти уже не можете. Как устроен `std::move`, расскажет следующий урок.\n\nВид параметра функции говорит, что она сделает с объектом:\n```cpp\n#include <iostream>\n#include <memory>\n#include <string>\n#include <vector>\n\nstruct Task {\n    std::string title;\n};\n\nstd::unique_ptr<Task> makeTask(std::string title) { // создаёт и отдаёт\n    return std::make_unique<Task>(title);\n}\n\nvoid show(const Task& t) {                          // только смотрит\n    std::cout << t.title << \"\\n\";\n}\n\nvoid store(std::vector<std::unique_ptr<Task>>& list, std::unique_ptr<Task> t) { // забирает\n    list.push_back(std::move(t));\n}\n\nint main() {\n    std::vector<std::unique_ptr<Task>> list;\n    auto t = makeTask(\"Купить хлеб\");\n    show(*t);                       // Купить хлеб\n    store(list, std::move(t));\n    std::cout << list.size() << \" \" << (t == nullptr) << \"\\n\"; // 1 1\n}\n```\nПри `return` писать `std::move` не нужно: локальная переменная и так исчезает, и компилятор передаёт её сам. А функции, которой объект нужен лишь на время, передавайте ссылку `const Task&`, а не умный указатель.\n\nПеребирать вектор таких указателей можно только по ссылке: `for (const auto& p : list)`. Без `&` цикл попытался бы копировать.\n\n## std::shared_ptr и счётчик\nИногда одним объектом пользуются несколько частей программы, и заранее неясно, кто закончит последним. Тогда нужен `std::shared_ptr`. Рядом с объектом хранится **счётчик владельцев**. Копия указателя увеличивает его, уничтожение копии уменьшает. Когда счётчик доходит до нуля, объект удаляется.\n```cpp\n#include <iostream>\n#include <memory>\n\nstruct Image {\n    ~Image() { std::cout << \"Картинка удалена\\n\"; }\n};\n\nint main() {\n    auto a = std::make_shared<Image>();\n    std::cout << a.use_count() << \"\\n\"; // 1\n    {\n        auto b = a;                     // копия: тот же объект\n        std::cout << a.use_count() << \"\\n\"; // 2\n    }\n    std::cout << a.use_count() << \"\\n\"; // 1\n    a.reset();                          // Картинка удалена\n    std::cout << \"Конец\\n\";             // Конец\n}\n```\nЦена удобства: счётчик занимает память, а его изменение — время. Поэтому `shared_ptr` берут, только когда владельцев действительно несколько.\n\nОшибка — создать два независимых `shared_ptr` из одного обычного указателя:\n```text\nint* raw = new int(5);\nstd::shared_ptr<int> a(raw);\nstd::shared_ptr<int> b(raw); // ОШИБКА: два счётчика, память удалят дважды\n```\nВторого владельца получайте только копированием: `auto b = a;`. С `std::make_shared` такая ошибка невозможна.\n\n## std::weak_ptr и циклы\nПусть врач хранит `shared_ptr` на пациента, а пациент — `shared_ptr` на врача. Каждый держит другого, счётчики никогда не станут нулём, и оба объекта останутся в памяти. Это **циклическая ссылка** — утечка даже с умными указателями.\n\nРазорвать круг помогает `std::weak_ptr`. Он знает об объекте, но счётчик не увеличивает:\n```cpp\n#include <iostream>\n#include <memory>\n#include <string>\n#include <vector>\n\nstruct Node {\n    std::string name;\n    std::vector<std::shared_ptr<Node>> children; // родитель владеет детьми\n    std::weak_ptr<Node> parent;                  // ребёнок только помнит родителя\n    explicit Node(std::string n) : name(n) {}\n    ~Node() { std::cout << \"Удалён \" << name << \"\\n\"; }\n};\n\nint main() {\n    auto root = std::make_shared<Node>(\"корень\");\n    auto leaf = std::make_shared<Node>(\"лист\");\n    root->children.push_back(leaf);\n    leaf->parent = root;\n    if (auto p = leaf->parent.lock()) {\n        std::cout << \"Родитель: \" << p->name << \"\\n\"; // Родитель: корень\n    }\n    std::cout << root.use_count() << \" \" << leaf.use_count() << \"\\n\"; // 1 2\n}\n// Удалён корень\n// Удалён лист\n```\nБудь `parent` типа `shared_ptr`, строк «Удалён» не было бы.\n\nОбратиться к объекту через `weak_ptr` напрямую нельзя: вдруг его уже нет. Метод `lock()` возвращает `shared_ptr` — настоящий, если объект жив, и пустой, если удалён. Метод `expired()` просто отвечает, удалён ли объект:\n```cpp\nstd::weak_ptr<int> w;\n{\n    auto s = std::make_shared<int>(10);\n    w = s;\n    std::cout << w.expired() << \" \" << *w.lock() << \"\\n\"; // 0 10\n}\nstd::cout << w.expired() << \"\\n\"; // 1\n```\nЕщё `weak_ptr` удобен для кэша.\n\n## Полиморфизм через указатели\nВектор `std::vector<Animal>` срезал бы наследников до базовой части. Поэтому разные объекты одной иерархии хранят через `unique_ptr` на базовый класс:\n```cpp\n#include <iostream>\n#include <memory>\n#include <string>\n#include <vector>\n\nclass Animal {\npublic:\n    virtual ~Animal() = default; // обязательно\n    virtual std::string voice() const = 0;\n};\n\nclass Cat : public Animal {\npublic:\n    std::string voice() const override { return \"Мяу\"; }\n};\n\nclass Dog : public Animal {\npublic:\n    std::string voice() const override { return \"Гав\"; }\n};\n\nint main() {\n    std::vector<std::unique_ptr<Animal>> pets;\n    pets.push_back(std::make_unique<Cat>());\n    pets.push_back(std::make_unique<Dog>());\n    for (const auto& p : pets) {\n        std::cout << p->voice() << \" \";\n    }\n    std::cout << \"\\n\"; // Мяу Гав\n}\n```\n`unique_ptr<Cat>` сам превращается в `unique_ptr<Animal>`. Виртуальный деструктор здесь обязателен: удаление идёт через указатель на базовый класс, и без него поведение не определено.\n\n## Какой указатель выбрать\n- Можно обойтись без указателя? Храните объект по значению: `Robot r;`. Это лучший вариант.\n- Нужна куча, полиморфизм или поздний срок жизни — берите `unique_ptr`. Это выбор по умолчанию.\n- Владельцев действительно несколько — `shared_ptr`.\n- Нужно помнить общий объект, но не продлевать ему жизнь — `weak_ptr`.\n- Функция только пользуется объектом — ссылка `T&` или `const T&`. Если объекта может не быть — обычный указатель `T*`. Обычный указатель в современном коде означает «смотрю, но не владею».\n\n> Из `unique_ptr` легко сделать `shared_ptr`: `std::shared_ptr<T> s = std::move(u);`. Обратно нельзя, поэтому начинайте с `unique_ptr`.\n\n## Итоги\n- Умный указатель — это RAII для памяти: `delete` вызывается сам.\n- `unique_ptr` не копируется, владение передают через `std::move`, и старый указатель пустеет.\n- Создавайте объекты через `std::make_unique` и `std::make_shared`.\n- `shared_ptr` считает владельцев, объект удаляется при нуле.\n- `weak_ptr` не владеет; доступ только через `lock()` с проверкой.\n- Круг из `shared_ptr` — утечка, одну сторону делают `weak_ptr`.",
  "tasks": [
   {
    "q": "В программе объект создаётся через new, и при отрицательном числе память утекает: слово «Удалён» не печатается. Замените обычный указатель на std::unique_ptr и уберите delete.\n\nВходные данные:\nОдно целое число (от -1000 до 1000).\n\nВыходные данные:\nСтрока «Создан N». Затем строка «Корень: R» с целой частью квадратного корня или строка «Ошибка», если число отрицательное. В конце всегда строка «Удалён N».",
    "lang": "cpp",
    "starter": "#include <cmath>\n#include <iostream>\n\nstruct Number {\n    int value;\n    explicit Number(int v) : value(v) { std::cout << \"Создан \" << value << \"\\n\"; }\n    ~Number() { std::cout << \"Удалён \" << value << \"\\n\"; }\n};\n\nvoid process(int n) {\n    Number* p = new Number(n);\n    if (p->value < 0) {\n        std::cout << \"Ошибка\\n\";\n        return;\n    }\n    std::cout << \"Корень: \" << static_cast<int>(std::sqrt(p->value)) << \"\\n\";\n    delete p;\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    process(n);\n}",
    "solution": "#include <cmath>\n#include <iostream>\n#include <memory>\n\nstruct Number {\n    int value;\n    explicit Number(int v) : value(v) { std::cout << \"Создан \" << value << \"\\n\"; }\n    ~Number() { std::cout << \"Удалён \" << value << \"\\n\"; }\n};\n\nvoid process(int n) {\n    auto p = std::make_unique<Number>(n);\n    if (p->value < 0) {\n        std::cout << \"Ошибка\\n\";\n        return;\n    }\n    std::cout << \"Корень: \" << static_cast<int>(std::sqrt(p->value)) << \"\\n\";\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    process(n);\n}",
    "method": "Умный указатель — обычная локальная переменная. При любом выходе из функции её деструктор удаляет объект, поэтому о раннем return думать не нужно.",
    "tests": [
     {
      "input": "-4",
      "expected": "Создан -4\nОшибка\nУдалён -4"
     },
     {
      "input": "17",
      "expected": "Создан 17\nКорень: 4\nУдалён 17"
     },
     {
      "input": "0",
      "expected": "Создан 0\nКорень: 0\nУдалён 0"
     }
    ]
   },
   {
    "q": "Бегуны передают эстафетную палочку. У каждого бегуна есть указатель std::unique_ptr на палочку, сначала она у первого. Выполните все передачи. Передача возможна, только если палочка есть у того, кто отдаёт.\n\nВходные данные:\nВ первой строке два целых числа: количество бегунов n и количество передач m (от 1 до 100). Дальше m строк по два разных номера (от 1 до n): кто отдаёт и кому.\n\nВыходные данные:\nДля каждой передачи строка «A -> B» или «у A нет палочки». В последней строке «Палочка у K».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <memory>\n#include <vector>\n\nstruct Baton {};\n\nint main() {\n    int n = 0, m = 0;\n    std::cin >> n >> m;\n    std::vector<std::unique_ptr<Baton>> runners(n + 1); // номера с 1, все указатели пустые\n    runners[1] = std::make_unique<Baton>();\n    // выполните передачи\n}",
    "solution": "#include <iostream>\n#include <memory>\n#include <utility>\n#include <vector>\n\nstruct Baton {};\n\nint main() {\n    int n = 0, m = 0;\n    std::cin >> n >> m;\n    std::vector<std::unique_ptr<Baton>> runners(n + 1);\n    runners[1] = std::make_unique<Baton>();\n    for (int i = 0; i < m; i++) {\n        int a = 0, b = 0;\n        std::cin >> a >> b;\n        if (runners[a]) {\n            runners[b] = std::move(runners[a]);\n            std::cout << a << \" -> \" << b << \"\\n\";\n        } else {\n            std::cout << \"у \" << a << \" нет палочки\\n\";\n        }\n    }\n    for (int i = 1; i <= n; i++) {\n        if (runners[i]) {\n            std::cout << \"Палочка у \" << i << \"\\n\";\n        }\n    }\n}",
    "method": "После std::move старый указатель пуст, и условие if (runners[a]) честно отвечает, есть ли палочка. Отдельная переменная «у кого сейчас» не нужна: владелец единственный по самой природе unique_ptr.",
    "tests": [
     {
      "input": "3 3\n1 2\n1 3\n2 3",
      "expected": "1 -> 2\nу 1 нет палочки\n2 -> 3\nПалочка у 3"
     },
     {
      "input": "2 1\n2 1",
      "expected": "у 2 нет палочки\nПалочка у 1"
     },
     {
      "input": "2 2\n1 2\n2 1",
      "expected": "1 -> 2\n2 -> 1\nПалочка у 1"
     }
    ]
   },
   {
    "q": "Посчитайте общую площадь фигур. Создайте абстрактный класс Shape с методом area и наследников: квадрат, прямоугольник, прямоугольный треугольник. Храните фигуры в векторе умных указателей на Shape.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: «square a», «rect a b» или «triangle a b» (a и b — катеты). Числа целые, от 1 до 1000.\n\nВыходные данные:\nПлощадь каждой фигуры на своей строке и последняя строка «Всего: S». Все числа с одним знаком после точки.",
    "lang": "cpp",
    "starter": "#include <iomanip>\n#include <iostream>\n#include <memory>\n#include <string>\n#include <vector>\n\nclass Shape {\npublic:\n    virtual ~Shape() = default;\n    virtual double area() const = 0;\n};\n\n// наследники\n\nint main() {\n    std::vector<std::unique_ptr<Shape>> shapes;\n    std::cout << std::fixed << std::setprecision(1);\n    // прочитайте фигуры, затем обойдите вектор\n}",
    "solution": "#include <iomanip>\n#include <iostream>\n#include <memory>\n#include <string>\n#include <vector>\n\nclass Shape {\npublic:\n    virtual ~Shape() = default;\n    virtual double area() const = 0;\n};\n\nclass Rect : public Shape {\n    double a, b;\npublic:\n    Rect(double x, double y) : a(x), b(y) {}\n    double area() const override { return a * b; }\n};\n\nclass Square : public Shape {\n    double a;\npublic:\n    explicit Square(double x) : a(x) {}\n    double area() const override { return a * a; }\n};\n\nclass Triangle : public Shape {\n    double a, b;\npublic:\n    Triangle(double x, double y) : a(x), b(y) {}\n    double area() const override { return a * b / 2; }\n};\n\nint main() {\n    std::vector<std::unique_ptr<Shape>> shapes;\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string kind;\n        double a = 0, b = 0;\n        std::cin >> kind >> a;\n        if (kind == \"square\") {\n            shapes.push_back(std::make_unique<Square>(a));\n        } else {\n            std::cin >> b;\n            if (kind == \"rect\") {\n                shapes.push_back(std::make_unique<Rect>(a, b));\n            } else {\n                shapes.push_back(std::make_unique<Triangle>(a, b));\n            }\n        }\n    }\n    std::cout << std::fixed << std::setprecision(1);\n    double total = 0;\n    for (const auto& s : shapes) {\n        std::cout << s->area() << \"\\n\";\n        total += s->area();\n    }\n    std::cout << \"Всего: \" << total << \"\\n\";\n}",
    "method": "Вектор самих Shape невозможен: класс абстрактный, да и наследников он бы срезал. Указатель на базовый класс вместе с virtual выбирает нужный метод area. Перебираем по ссылке: копировать unique_ptr нельзя.",
    "tests": [
     {
      "input": "3\nsquare 4\nrect 2 5\ntriangle 3 5",
      "expected": "16.0\n10.0\n7.5\nВсего: 33.5"
     },
     {
      "input": "1\ntriangle 1 1",
      "expected": "0.5\nВсего: 0.5"
     },
     {
      "input": "2\nrect 10 1\nsquare 1",
      "expected": "10.0\n1.0\nВсего: 11.0"
     }
    ]
   },
   {
    "q": "Общий документ открыт у нескольких читателей. Команда open добавляет читателя: он получает копию std::shared_ptr. Команда close забирает указатель у последнего открывшего. Сначала документ держит только переменная doc в main. Команда drop освобождает её.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n команд по одной в строке: open, close, drop. Команда drop встречается не больше одного раза, open после неё не бывает, close даётся только при наличии читателей.\n\nВыходные данные:\nПосле каждой команды количество владельцев документа. Деструктор документа печатает строку «Документ удалён»: она появляется перед нулём, если ушёл последний владелец, или самой последней, если документ дожил до конца программы.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <memory>\n#include <string>\n#include <vector>\n\nstruct Document {\n    ~Document() { std::cout << \"Документ удалён\\n\"; }\n};\n\nint main() {\n    auto doc = std::make_shared<Document>();\n    std::weak_ptr<Document> watcher = doc; // следит, но не владеет\n    std::vector<std::shared_ptr<Document>> readers;\n    // watcher.use_count() показывает количество владельцев\n}",
    "solution": "#include <iostream>\n#include <memory>\n#include <string>\n#include <vector>\n\nstruct Document {\n    ~Document() { std::cout << \"Документ удалён\\n\"; }\n};\n\nint main() {\n    auto doc = std::make_shared<Document>();\n    std::weak_ptr<Document> watcher = doc;\n    std::vector<std::shared_ptr<Document>> readers;\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string command;\n        std::cin >> command;\n        if (command == \"open\") {\n            readers.push_back(doc);\n        } else if (command == \"close\") {\n            readers.pop_back();\n        } else {\n            doc.reset();\n        }\n        std::cout << watcher.use_count() << \"\\n\";\n    }\n}",
    "method": "Счётчик растёт при копировании и падает, когда копия исчезает: push_back копирует указатель, pop_back уничтожает копию. Количество спрашиваем у weak_ptr: после drop переменная doc пуста и ничего не знает об объекте.",
    "tests": [
     {
      "input": "5\nopen\nopen\nclose\ndrop\nclose",
      "expected": "2\n3\n2\n1\nДокумент удалён\n0"
     },
     {
      "input": "1\ndrop",
      "expected": "Документ удалён\n0"
     },
     {
      "input": "2\nopen\ndrop",
      "expected": "2\n1\nДокумент удалён"
     }
    ]
   },
   {
    "q": "Игра хранит кэш картинок: словарь из имени в std::weak_ptr. Персонаж просит картинку командой take. Если она ещё жива у кого-то из персонажей, берём её из кэша, иначе загружаем заново. Команда free забирает картинку у одного из персонажей, которые её держат.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: «take имя» или «free имя». Имя — одно слово. Команда free даётся, только если картинку кто-то держит.\n\nВыходные данные:\nДля каждой команды take строка «загрузка имя» или «кэш имя». В последней строке «Загрузок: K».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <map>\n#include <memory>\n#include <string>\n#include <vector>\n\nstruct Image {\n    std::string name;\n};\n\nint main() {\n    std::map<std::string, std::weak_ptr<Image>> cache;\n    std::map<std::string, std::vector<std::shared_ptr<Image>>> heroes; // кто что держит\n    // обработайте команды\n}",
    "solution": "#include <iostream>\n#include <map>\n#include <memory>\n#include <string>\n#include <vector>\n\nstruct Image {\n    std::string name;\n};\n\nint main() {\n    std::map<std::string, std::weak_ptr<Image>> cache;\n    std::map<std::string, std::vector<std::shared_ptr<Image>>> heroes;\n    int n = 0, loads = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string command, name;\n        std::cin >> command >> name;\n        if (command == \"take\") {\n            std::shared_ptr<Image> image = cache[name].lock();\n            if (image) {\n                std::cout << \"кэш \" << name << \"\\n\";\n            } else {\n                image = std::make_shared<Image>(name);\n                cache[name] = image;\n                loads++;\n                std::cout << \"загрузка \" << name << \"\\n\";\n            }\n            heroes[name].push_back(image);\n        } else {\n            heroes[name].pop_back();\n        }\n    }\n    std::cout << \"Загрузок: \" << loads << \"\\n\";\n}",
    "method": "Кэш не должен владеть картинками, иначе они никогда не удалятся, поэтому в нём weak_ptr. Метод lock возвращает живой shared_ptr или пустой. Для нового имени словарь создаёт пустой weak_ptr, и lock тоже вернёт пустой указатель.",
    "tests": [
     {
      "input": "5\ntake cat\ntake cat\nfree cat\nfree cat\ntake cat",
      "expected": "загрузка cat\nкэш cat\nзагрузка cat\nЗагрузок: 2"
     },
     {
      "input": "4\ntake a\ntake b\nfree a\ntake b",
      "expected": "загрузка a\nзагрузка b\nкэш b\nЗагрузок: 2"
     },
     {
      "input": "1\ntake hero",
      "expected": "загрузка hero\nЗагрузок: 1"
     }
    ]
   },
   {
    "q": "Дети встали в круг, и каждый запомнил соседа справа. Программа работает, но в конце печатает «Удалено: 0»: указатели shared_ptr держат друг друга по кругу. Исправьте утечку.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100), во второй n имён через пробел.\n\nВыходные данные:\nДля каждого ребёнка строка «имя -> сосед», сосед последнего — первый. В последней строке «Удалено: K», где K — число вызванных деструкторов.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <memory>\n#include <string>\n#include <vector>\n\nint destroyed = 0;\n\nstruct Child {\n    std::string name;\n    std::shared_ptr<Child> next;\n    ~Child() { destroyed++; }\n};\n\nvoid play() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<std::shared_ptr<Child>> circle;\n    for (int i = 0; i < n; i++) {\n        circle.push_back(std::make_shared<Child>());\n        std::cin >> circle[i]->name;\n    }\n    for (int i = 0; i < n; i++) {\n        circle[i]->next = circle[(i + 1) % n];\n    }\n    for (const auto& c : circle) {\n        std::cout << c->name << \" -> \" << c->next->name << \"\\n\";\n    }\n}\n\nint main() {\n    play();\n    std::cout << \"Удалено: \" << destroyed << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <memory>\n#include <string>\n#include <vector>\n\nint destroyed = 0;\n\nstruct Child {\n    std::string name;\n    std::weak_ptr<Child> next;\n    ~Child() { destroyed++; }\n};\n\nvoid play() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<std::shared_ptr<Child>> circle;\n    for (int i = 0; i < n; i++) {\n        circle.push_back(std::make_shared<Child>());\n        std::cin >> circle[i]->name;\n    }\n    for (int i = 0; i < n; i++) {\n        circle[i]->next = circle[(i + 1) % n];\n    }\n    for (const auto& c : circle) {\n        if (auto neighbour = c->next.lock()) {\n            std::cout << c->name << \" -> \" << neighbour->name << \"\\n\";\n        }\n    }\n}\n\nint main() {\n    play();\n    std::cout << \"Удалено: \" << destroyed << \"\\n\";\n}",
    "method": "Детьми владеет вектор, а сосед — это только знакомство, а не владение, значит, weak_ptr. Когда вектор исчезает, все счётчики доходят до нуля. К соседу обращаемся через lock с проверкой.",
    "tests": [
     {
      "input": "3\nАня Боря Вика",
      "expected": "Аня -> Боря\nБоря -> Вика\nВика -> Аня\nУдалено: 3"
     },
     {
      "input": "1\nАли",
      "expected": "Али -> Али\nУдалено: 1"
     },
     {
      "input": "2\nx y",
      "expected": "x -> y\ny -> x\nУдалено: 2"
     }
    ]
   },
   {
    "q": "Напишите односвязный список: каждый узел хранит число и std::unique_ptr на следующий узел. Команда push добавляет число в начало, pop убирает первый узел, reverse разворачивает список, не создавая новых узлов.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n команд: «push x» (x от -1000 до 1000), «pop» или «reverse». Если список пуст, pop и reverse ничего не делают.\n\nВыходные данные:\nПосле каждой команды числа списка от начала к концу через пробел или слово «пусто».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <memory>\n#include <string>\n\nstruct Node {\n    int value;\n    std::unique_ptr<Node> next;\n};\n\nclass List {\n    std::unique_ptr<Node> head;\npublic:\n    void push(int x);\n    void pop();\n    void reverse();\n    void print() const;\n};\n\n// опишите методы: void List::push(int x) { ... }\n\nint main() {\n    List list;\n    // обработайте команды\n}",
    "solution": "#include <iostream>\n#include <memory>\n#include <string>\n#include <utility>\n\nstruct Node {\n    int value;\n    std::unique_ptr<Node> next;\n};\n\nclass List {\n    std::unique_ptr<Node> head;\npublic:\n    void push(int x) {\n        auto node = std::make_unique<Node>();\n        node->value = x;\n        node->next = std::move(head);\n        head = std::move(node);\n    }\n    void pop() {\n        if (head) {\n            auto rest = std::move(head->next);\n            head = std::move(rest);\n        }\n    }\n    void reverse() {\n        std::unique_ptr<Node> done;\n        while (head) {\n            auto rest = std::move(head->next);\n            head->next = std::move(done);\n            done = std::move(head);\n            head = std::move(rest);\n        }\n        head = std::move(done);\n    }\n    void print() const {\n        if (!head) {\n            std::cout << \"пусто\";\n        }\n        for (const Node* p = head.get(); p != nullptr; p = p->next.get()) {\n            std::cout << (p == head.get() ? \"\" : \" \") << p->value;\n        }\n        std::cout << \"\\n\";\n    }\n};\n\nint main() {\n    List list;\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string command;\n        std::cin >> command;\n        if (command == \"push\") {\n            int x = 0;\n            std::cin >> x;\n            list.push(x);\n        } else if (command == \"pop\") {\n            list.pop();\n        } else {\n            list.reverse();\n        }\n        list.print();\n    }\n}",
    "method": "Каждым узлом владеет предыдущий, первым — сам список. Чтобы переставить узлы, владение перекладывают из рук в руки через std::move. Для обхода берём обычный указатель get(): он только смотрит. При развороте снимаем узлы с головы по одному и кладём в начало нового списка.",
    "tests": [
     {
      "input": "5\npush 1\npush 2\npush 3\nreverse\npop",
      "expected": "1\n2 1\n3 2 1\n1 2 3\n2 3"
     },
     {
      "input": "3\npop\nreverse\npush -5",
      "expected": "пусто\nпусто\n-5"
     },
     {
      "input": "2\npush 7\npop",
      "expected": "7\nпусто"
     }
    ]
   },
   {
    "q": "Постройте двоичное дерево поиска на std::unique_ptr. Меньшие числа идут в левое поддерево, большие — в правое, повторы пропускаются. Числа вставляются в порядке ввода, без перестройки дерева.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000). Во второй n целых чисел через пробел (от -10000 до 10000).\n\nВыходные данные:\nВ первой строке числа дерева по возрастанию через пробел. Во второй высота дерева: количество узлов на самом длинном пути от корня вниз.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <memory>\n#include <vector>\n\nstruct Node {\n    int value;\n    std::unique_ptr<Node> left, right;\n    explicit Node(int v) : value(v) {}\n};\n\nvoid insert(std::unique_ptr<Node>& node, int x) {\n    // если node пуст, создайте узел здесь, иначе спускайтесь влево или вправо\n}\n\nint main() {\n    std::unique_ptr<Node> root;\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <memory>\n#include <vector>\n\nstruct Node {\n    int value;\n    std::unique_ptr<Node> left, right;\n    explicit Node(int v) : value(v) {}\n};\n\nvoid insert(std::unique_ptr<Node>& node, int x) {\n    if (!node) {\n        node = std::make_unique<Node>(x);\n    } else if (x < node->value) {\n        insert(node->left, x);\n    } else if (x > node->value) {\n        insert(node->right, x);\n    }\n}\n\nvoid collect(const Node* node, std::vector<int>& out) {\n    if (node != nullptr) {\n        collect(node->left.get(), out);\n        out.push_back(node->value);\n        collect(node->right.get(), out);\n    }\n}\n\nint height(const Node* node) {\n    if (node == nullptr) {\n        return 0;\n    }\n    return 1 + std::max(height(node->left.get()), height(node->right.get()));\n}\n\nint main() {\n    std::unique_ptr<Node> root;\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        int x = 0;\n        std::cin >> x;\n        insert(root, x);\n    }\n    std::vector<int> sorted;\n    collect(root.get(), sorted);\n    for (std::size_t i = 0; i < sorted.size(); i++) {\n        std::cout << (i > 0 ? \" \" : \"\") << sorted[i];\n    }\n    std::cout << \"\\n\" << height(root.get()) << \"\\n\";\n}",
    "method": "Функция insert получает ссылку на сам умный указатель, поэтому может записать туда новый узел: неважно, корень это или чья-то ветка. Функции, которые только смотрят, принимают обычный указатель. Обход «левое, узел, правое» даёт порядок по возрастанию. Удалять дерево вручную не нужно.",
    "tests": [
     {
      "input": "5\n5 3 8 1 4",
      "expected": "1 3 4 5 8\n3"
     },
     {
      "input": "4\n1 2 3 3",
      "expected": "1 2 3\n3"
     },
     {
      "input": "1\n-7",
      "expected": "-7\n1"
     }
    ]
   },
   {
    "q": "Напишите свой упрощённый shared_ptr — шаблон класса Shared. Он хранит указатель на объект и указатель на общий счётчик. Нужны конструктор, конструктор копирования, присваивание, деструктор, метод count и операция разыменования. Готовые умные указатели не используйте.\n\nВходные данные:\nВ первой строке целое число n — сколько переменных типа Shared создать (от 1 до 20). Переменная номер i владеет своим числом i. Во второй строке целое число m (от 1 до 100), дальше m строк по два номера a и b: выполнить присваивание «a = b», то есть переменная a начинает владеть тем же числом, что и b. Номера могут совпадать.\n\nВыходные данные:\nПосле каждого присваивания строка «V C»: число, которым владеет a, и счётчик его владельцев. Когда у числа не осталось владельцев, деструктор Shared удаляет его и печатает «удалено V» — до строки с ответом. После команд напечатайте строку «конец». Сами объекты Shared, которые остались к концу программы, ничего печатать не должны.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <vector>\n\nbool quiet = false; // true — больше не печатать про удаление\n\ntemplate <typename T>\nclass Shared {\n    T* object;\n    int* counter;\n\n    void release() {\n        // уменьшите счётчик; если владельцев нет, сообщите и удалите оба объекта\n    }\n\npublic:\n    explicit Shared(T value) : object(new T(value)), counter(new int(1)) {}\n    // копирование, присваивание, деструктор, count, operator*\n};\n\nint main() {\n}",
    "solution": "#include <iostream>\n#include <vector>\n\nbool quiet = false;\n\ntemplate <typename T>\nclass Shared {\n    T* object;\n    int* counter;\n\n    void release() {\n        (*counter)--;\n        if (*counter == 0) {\n            if (!quiet) {\n                std::cout << \"удалено \" << *object << \"\\n\";\n            }\n            delete object;\n            delete counter;\n        }\n    }\n\npublic:\n    explicit Shared(T value) : object(new T(value)), counter(new int(1)) {}\n\n    Shared(const Shared& other) : object(other.object), counter(other.counter) {\n        (*counter)++;\n    }\n\n    Shared& operator=(const Shared& other) {\n        if (object != other.object) {\n            release();\n            object = other.object;\n            counter = other.counter;\n            (*counter)++;\n        }\n        return *this;\n    }\n\n    ~Shared() { release(); }\n\n    int count() const { return *counter; }\n    T& operator*() const { return *object; }\n};\n\nint main() {\n    int n = 0, m = 0;\n    std::cin >> n >> m;\n    std::vector<Shared<int>> v;\n    for (int i = 1; i <= n; i++) {\n        v.push_back(Shared<int>(i));\n    }\n    for (int i = 0; i < m; i++) {\n        int a = 0, b = 0;\n        std::cin >> a >> b;\n        v[a - 1] = v[b - 1];\n        std::cout << *v[a - 1] << \" \" << v[a - 1].count() << \"\\n\";\n    }\n    std::cout << \"конец\\n\";\n    quiet = true;\n}",
    "method": "Счётчик лежит в куче отдельно, потому что он общий для всех копий. Копирование прибавляет единицу, деструктор отнимает. В присваивании сначала отпускаем старый объект, потом берём новый. Без проверки на тот же объект присваивание самому себе удалило бы данные.",
    "tests": [
     {
      "input": "3\n3\n1 2\n3 2\n2 2",
      "expected": "удалено 1\n2 2\nудалено 3\n2 3\n2 3\nконец"
     },
     {
      "input": "1\n1\n1 1",
      "expected": "1 1\nконец"
     },
     {
      "input": "2\n2\n1 2\n2 1",
      "expected": "удалено 1\n2 2\n2 2\nконец"
     }
    ]
   },
   {
    "q": "Напишите дерево папок. Родитель владеет вложенными папками через shared_ptr, папка помнит родителя через weak_ptr. Отдельный словарь находит папку по имени и ею не владеет. Корень называется root и есть с самого начала.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n команд: «mkdir имя родитель», «rm имя», «path имя». Имена — слова без пробелов, имя папки не повторяется, пока она существует. Папку root не удаляют и не создают.\n\nВыходные данные:\nДля path полный путь вида «root/a/b» или слова «нет папки». Для mkdir, если родителя нет, строка «нет родителя». Для rm число удалённых папок вместе со всеми вложенными (0, если папки нет). Удачный mkdir ничего не печатает.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <map>\n#include <memory>\n#include <string>\n\nint destroyed = 0;\n\nstruct Folder {\n    std::string name;\n    std::weak_ptr<Folder> parent;\n    std::map<std::string, std::shared_ptr<Folder>> children;\n    ~Folder() { destroyed++; }\n};\n\nint main() {\n    auto root = std::make_shared<Folder>();\n    root->name = \"root\";\n    std::map<std::string, std::weak_ptr<Folder>> index;\n    index[\"root\"] = root;\n    // обработайте команды\n}",
    "solution": "#include <iostream>\n#include <map>\n#include <memory>\n#include <string>\n\nint destroyed = 0;\n\nstruct Folder {\n    std::string name;\n    std::weak_ptr<Folder> parent;\n    std::map<std::string, std::shared_ptr<Folder>> children;\n    ~Folder() { destroyed++; }\n};\n\nint main() {\n    auto root = std::make_shared<Folder>();\n    root->name = \"root\";\n    std::map<std::string, std::weak_ptr<Folder>> index;\n    index[\"root\"] = root;\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string command, name;\n        std::cin >> command >> name;\n        if (command == \"mkdir\") {\n            std::string parentName;\n            std::cin >> parentName;\n            auto parent = index[parentName].lock();\n            if (!parent) {\n                std::cout << \"нет родителя\\n\";\n                continue;\n            }\n            auto folder = std::make_shared<Folder>();\n            folder->name = name;\n            folder->parent = parent;\n            parent->children[name] = folder;\n            index[name] = folder;\n        } else if (command == \"rm\") {\n            destroyed = 0;\n            std::shared_ptr<Folder> parent;\n            if (auto folder = index[name].lock()) {\n                parent = folder->parent.lock();\n            }\n            if (parent) {\n                parent->children.erase(name);\n            }\n            std::cout << destroyed << \"\\n\";\n        } else {\n            auto folder = index[name].lock();\n            if (!folder) {\n                std::cout << \"нет папки\\n\";\n                continue;\n            }\n            std::string path = folder->name;\n            while (auto up = folder->parent.lock()) {\n                path = up->name + \"/\" + path;\n                folder = up;\n            }\n            std::cout << path << \"\\n\";\n        }\n    }\n}",
    "method": "Стираем папку у её родителя — счётчик падает до нуля, деструктор папки уничтожает словарь детей, и так до самого низа. Удалённые считает деструктор. Словарь index хранит weak_ptr, поэтому для исчезнувших вложенных папок lock сам вернёт пустой указатель, чистить словарь не надо. Важно не держать в rm лишний shared_ptr на папку, иначе она проживёт дольше нужного.",
    "tests": [
     {
      "input": "7\nmkdir a root\nmkdir b a\nmkdir c b\npath c\nrm a\npath c\nmkdir d b",
      "expected": "root/a/b/c\n3\nнет папки\nнет родителя"
     },
     {
      "input": "3\npath root\nrm x\npath x",
      "expected": "root\n0\nнет папки"
     },
     {
      "input": "6\nmkdir docs root\nmkdir img root\nrm docs\nmkdir docs img\npath docs\nrm docs",
      "expected": "1\nroot/img/docs\n1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что делает std::unique_ptr, когда выходит из области видимости?",
    "o": [
     "Только обнуляет указатель",
     "Удаляет объект, которым владеет",
     "Передаёт объект функции main",
     "Печатает предупреждение об утечке"
    ],
    "a": 1,
    "e": "Деструктор unique_ptr вызывает delete: это RAII для памяти."
   },
   {
    "q": "Чем закончится строка auto b = a;, если a — это std::unique_ptr<int>?",
    "o": [
     "Указатели станут общими",
     "Число скопируется в новую память",
     "Программа не соберётся",
     "Указатель a станет пустым"
    ],
    "a": 2,
    "e": "Копирование unique_ptr запрещено, потому что владелец только один."
   },
   {
    "q": "Чему равен a после auto b = std::move(a);, если a — unique_ptr?",
    "o": [
     "Прежнему адресу",
     "Случайному адресу",
     "Адресу переменной b",
     "nullptr"
    ],
    "a": 3,
    "e": "Владение ушло к b, а старый указатель стал пустым."
   },
   {
    "q": "Почему std::make_unique<T>(...) предпочитают записи с new?",
    "o": [
     "Объект создаётся в стеке",
     "Памятью сразу владеет указатель",
     "Объект никогда не удаляется",
     "Так можно копировать указатель"
    ],
    "a": 1,
    "e": "Нет ни слова new, ни мига, когда объект остался без владельца."
   },
   {
    "q": "Когда std::shared_ptr удаляет объект?",
    "o": [
     "Когда исчезает первый владелец",
     "Когда вызван метод use_count",
     "Когда счётчик владельцев равен нулю",
     "Когда программа возвращается в main"
    ],
    "a": 2,
    "e": "Объект живёт, пока им владеет хотя бы один shared_ptr."
   },
   {
    "q": "Зачем нужен std::weak_ptr?",
    "o": [
     "Чтобы удалить объект раньше срока",
     "Чтобы хранить массивы в куче",
     "Чтобы помнить объект и не владеть им",
     "Чтобы объект нельзя было менять"
    ],
    "a": 2,
    "e": "weak_ptr не увеличивает счётчик и этим разрывает циклы."
   },
   {
    "q": "Что вернёт метод lock(), если объект уже удалён?",
    "o": [
     "Старый адрес объекта",
     "Пустой shared_ptr",
     "Новый объект по умолчанию",
     "Число ноль типа int"
    ],
    "a": 1,
    "e": "Поэтому результат lock() всегда проверяют условием."
   },
   {
    "q": "Два объекта хранят shared_ptr друг на друга. Что случится?",
    "o": [
     "Они удалятся дважды",
     "Программа не соберётся",
     "Они останутся в памяти: утечка",
     "Один из указателей станет пустым"
    ],
    "a": 2,
    "e": "Счётчики не дойдут до нуля. Одну из сторон делают weak_ptr."
   },
   {
    "q": "Функции нужно только прочитать поля объекта. Какой параметр лучше?",
    "o": [
     "std::unique_ptr<Task> t",
     "std::shared_ptr<Task> t",
     "std::weak_ptr<Task> t",
     "const Task& t"
    ],
    "a": 3,
    "e": "Функция не владеет объектом, поэтому умный указатель ей не нужен."
   },
   {
    "q": "Что обязательно для базового класса, если наследников удаляют через unique_ptr<Base>?",
    "o": [
     "Закрытый конструктор",
     "Виртуальный деструктор",
     "Метод release",
     "Счётчик владельцев"
    ],
    "a": 1,
    "e": "Без virtual у деструктора удаление через базовый указатель — неопределённое поведение."
   }
  ]
 },
 {
  "id": "cpp-5-3",
  "body": "## Зачем нужно перемещение\nПредставьте вектор из миллиона чисел. Копия — это новая память и миллион присваиваний. Но часто копия не нужна: старый объект сейчас исчезнет или больше не понадобится. Тогда выгоднее **забрать** у него память, переписав один указатель.\n\nЭто и есть **перемещение** (move). Сравните с переездом: можно купить такую же мебель в новую квартиру, а можно перевезти старую. Прошлый урок показал это на `unique_ptr`. Теперь разберёмся, как всё устроено, и научим перемещаться свои классы.\n\n## lvalue и rvalue\nКаждое выражение в C++ относится к одному из двух видов:\n- **lvalue** — у объекта есть имя или постоянное место: `x`, `v[0]`, `*p`. К нему можно обратиться ещё раз;\n- **rvalue** — временное значение, которое скоро исчезнет: `5`, `a + b`, результат функции `makeName()`.\n\nПростая проверка: если от выражения можно взять адрес через `&`, это lvalue.\n\nОбычная ссылка `T&` связывается только с lvalue. Для временных значений есть **rvalue-ссылка** `T&&`. По двум перегрузкам компилятор понимает, можно ли забрать содержимое:\n```cpp\n#include <iostream>\n#include <string>\n\nvoid take(const std::string& s) { std::cout << \"копируем \" << s << \"\\n\"; }\nvoid take(std::string&& s) { std::cout << \"забираем \" << s << \"\\n\"; }\n\nstd::string makeName() { return \"Али\"; }\n\nint main() {\n    std::string name = \"Анна\";\n    take(name);             // копируем Анна\n    take(makeName());       // забираем Али\n    take(name + \"!\");       // забираем Анна!\n}\n```\nПеременную `name` трогать нельзя: вдруг она ещё нужна. А временную строку никто больше не увидит.\n\n## std::move\nИногда вы сами знаете, что переменная больше не нужна. Об этом говорит `std::move(x)` из библиотеки `<utility>`. Важно: **сам он ничего не перемещает**. Это лишь преобразование типа: «считай x временным значением». Забирает содержимое тот, кто получил такую ссылку, — конструктор или присваивание.\n```cpp\nstd::vector<int> a = {1, 2, 3};\nstd::vector<int> b = std::move(a);   // b забрал память у a\nstd::cout << b.size() << \" \" << a.size() << \"\\n\"; // 3 0\na = {7, 8};                          // присвоить новое значение можно\nstd::cout << a.size() << \"\\n\";       // 2\n```\nПосле перемещения старый объект остаётся **рабочим, но с неизвестным содержимым**. Его можно уничтожить или записать в него новое значение. Читать старое значение нельзя. Точное состояние обещают только некоторые типы: `unique_ptr` станет `nullptr`, а вектор после такого конструктора будет пуст.\n\nЕщё две особенности:\n- у `int`, `double` и других простых типов забирать нечего, их перемещение — обычная копия;\n- `std::move` от `const`-объекта молча **копирует**: из константы нельзя ничего забрать.\n\n> Написали `std::move(x)` — считайте, что с `x` вы попрощались.\n\n## Перемещающий конструктор\nКласс, который сам владеет памятью, учат перемещаться отдельным конструктором. Он принимает `T&&` и делает два шага: **забирает** указатель и **обнуляет** его у старого объекта:\n```cpp\n#include <iostream>\n#include <utility>\n\nclass Buffer {\n    int* data;\n    int size;\npublic:\n    explicit Buffer(int n) : data(new int[n]{}), size(n) {}\n    ~Buffer() { delete[] data; }\n\n    Buffer(const Buffer& other) : data(new int[other.size]), size(other.size) {\n        for (int i = 0; i < size; i++) {\n            data[i] = other.data[i];\n        }\n        std::cout << \"копия\\n\";\n    }\n    Buffer(Buffer&& other) noexcept : data(other.data), size(other.size) {\n        other.data = nullptr;   // иначе память удалят дважды\n        other.size = 0;\n        std::cout << \"перемещение\\n\";\n    }\n    int length() const { return size; }\n};\n\nint main() {\n    Buffer a(1000);\n    Buffer b = a;              // копия\n    Buffer c = std::move(a);   // перемещение\n    std::cout << a.length() << \" \" << c.length() << \"\\n\"; // 0 1000\n}\n```\nЕсли забыть про обнуление, оба деструктора удалят одну и ту же память. А `delete[] nullptr` безопасен и ничего не делает.\n\nЗабрать и обнулить одной командой помогает `std::exchange(x, новое)`: записывает в `x` новое значение и возвращает старое. Список инициализации станет таким: `data(std::exchange(other.data, nullptr))`.\n\n### Зачем noexcept\nКогда `std::vector` растёт, он переносит элементы в новую память. Перемещать он станет, только если конструктор обещает не бросать исключений. Иначе вектор выберет копирование: при ошибке посередине старые данные останутся целы. Поэтому перемещающие операции всегда помечают `noexcept`.\n\n## Правило пяти\nВы помните правило трёх: пишете деструктор — пишите и копирующие конструктор с присваиванием. С перемещением функций стало пять:\n- деструктор;\n- копирующий конструктор и копирующее присваивание;\n- перемещающий конструктор и перемещающее присваивание.\n\nВот перемещающее присваивание. У объекта слева уже есть память, её нужно освободить:\n```cpp\n#include <iostream>\n#include <utility>\n\nclass Box {\n    int* value;\npublic:\n    explicit Box(int v) : value(new int(v)) {}\n    ~Box() { delete value; }\n    Box(const Box&) = delete;            // копировать запрещаем\n    Box& operator=(const Box&) = delete;\n    Box(Box&& other) noexcept : value(std::exchange(other.value, nullptr)) {}\n    Box& operator=(Box&& other) noexcept {\n        if (this != &other) {            // защита от a = std::move(a)\n            delete value;\n            value = std::exchange(other.value, nullptr);\n        }\n        return *this;\n    }\n    bool empty() const { return value == nullptr; }\n    int get() const { return *value; }\n};\n\nint main() {\n    Box a(1), b(2);\n    a = std::move(b);\n    std::cout << a.get() << \" \" << b.empty() << \"\\n\"; // 2 1\n}\n```\nТакой класс **только перемещается**, как `unique_ptr`. Так описывают вещи в единственном экземпляре: открытый файл, соединение, блокировку.\n\nЛовушка: если в классе объявлен деструктор или копирование, компилятор **не создаёт** перемещение сам, и `std::move` молча копирует.\n\n> Лучше всего правило нуля: храните данные в `std::vector`, `std::string`, `std::unique_ptr`, и все пять функций компилятор напишет сам, причём правильно.\n\n## RVO и возврат по значению\nДорого ли вернуть из функции большой вектор? Нет. Компилятор строит результат сразу на месте будущей переменной. Это называют **RVO** — оптимизация возвращаемого значения:\n```cpp\n#include <iostream>\n\nstruct Big {\n    Big() { std::cout << \"создан\\n\"; }\n    Big(const Big&) { std::cout << \"копия\\n\"; }\n    Big(Big&&) noexcept { std::cout << \"перемещение\\n\"; }\n};\n\nBig direct() { return Big(); }\n\nBig wrong() {\n    Big b;\n    return std::move(b); // так делать не надо\n}\n\nint main() {\n    Big x = direct(); // создан\n    Big y = wrong();  // создан, затем перемещение\n}\n// создан\n// создан\n// перемещение\n```\nКогда в `return` создаётся временный объект, отсутствие копий **гарантировано** с C++17. Для локальной переменной (`return b;`) компилятор обычно делает то же самое, а если не смог — перемещает. Команда `return std::move(b);` эту оптимизацию отключает.\n\nИтак, пишите просто: `return result;`.\n\n## Идеальная передача std::forward\nШаблонная функция-обёртка часто должна передать аргумент дальше «как есть»: временное — как временное, обычное — как обычное. Но внутри функции параметр имеет имя, а всё, что имеет имя, — lvalue. Вид аргумента теряется. Возвращает его `std::forward<T>`:\n```cpp\n#include <iostream>\n#include <string>\n#include <utility>\n\nvoid take(const std::string&) { std::cout << \"копия\\n\"; }\nvoid take(std::string&&) { std::cout << \"перемещение\\n\"; }\n\ntemplate <typename T>\nvoid wrapper(T&& x) {\n    take(std::forward<T>(x));\n}\n\nint main() {\n    std::string s = \"привет\";\n    wrapper(s);                   // копия\n    wrapper(std::string(\"пока\")); // перемещение\n}\n```\nЗапись `T&&`, где `T` выводится из аргумента, — это **универсальная ссылка**: она принимает и lvalue, и rvalue. Правило: для обычного `std::string&&` пишите `std::move`, для универсальной ссылки `T&&` — `std::forward<T>`.\n\n## emplace_back\nКоманда `push_back(Point(1, 2))` создаёт временный объект и перемещает его в вектор. Метод `emplace_back(1, 2)` принимает **аргументы конструктора** и строит элемент прямо в памяти вектора. Внутри работает `std::forward`:\n```cpp\n#include <iostream>\n#include <vector>\n\nstruct Point {\n    int x, y;\n    Point(int a, int b) : x(a), y(b) { std::cout << \"создан\\n\"; }\n    Point(Point&& p) noexcept : x(p.x), y(p.y) { std::cout << \"перемещение\\n\"; }\n};\n\nint main() {\n    std::vector<Point> v;\n    v.reserve(2);              // место сразу на два элемента\n    v.push_back(Point(1, 2));\n    v.emplace_back(3, 4);\n    std::cout << v[1].x << \"\\n\";\n}\n// создан\n// перемещение\n// создан\n// 3\n```\nМетод `reserve(n)` заранее выделяет память, и вектору не приходится переезжать при росте. Если готовый объект уже есть, разницы между `push_back(std::move(p))` и `emplace_back(std::move(p))` нет.\n\n## Приём: принять по значению и переместить\nКонструктору, который сохраняет строку, удобно принимать её по значению:\n```cpp\n#include <iostream>\n#include <string>\n#include <utility>\n\nclass User {\n    std::string name;\npublic:\n    explicit User(std::string n) : name(std::move(n)) {}\n    const std::string& getName() const { return name; }\n};\n\nint main() {\n    std::string s = \"Зафар\";\n    User a(s);             // одна копия\n    User b(std::move(s));  // ни одной копии\n    std::cout << a.getName() << \" \" << b.getName() << \"\\n\"; // Зафар Зафар\n}\n```\n\n## Итоги\n- lvalue имеет имя, rvalue временное; `T&&` принимает временные значения.\n- `std::move` только разрешает забрать содержимое, сам он ничего не переносит.\n- Перемещающий конструктор забирает указатель, обнуляет старый и помечается `noexcept`.\n- Правило пяти — для классов с ручным управлением ресурсом, в остальных случаях правило нуля.\n- Возвращайте по значению и не пишите `std::move` в `return`.\n- `std::forward<T>` сохраняет вид аргумента, `emplace_back` строит элемент на месте.",
  "tasks": [
   {
    "q": "Напишите две перегрузки функции accept: для const std::string& она печатает «имя: ТЕКСТ», для std::string&& — «временная: ТЕКСТ». Первое слово каждой строки ввода говорит, что передать в функцию: переменную word или выражение word + \"!\".\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: «var слово» или «temp слово».\n\nВыходные данные:\nДля var строка «имя: слово», для temp строка «временная: слово!».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\n// две перегрузки функции accept\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string kind, word;\n        std::cin >> kind >> word;\n        if (kind == \"var\") {\n            accept(word);\n        } else {\n            accept(word + \"!\");\n        }\n    }\n}",
    "solution": "#include <iostream>\n#include <string>\n\nvoid accept(const std::string& s) {\n    std::cout << \"имя: \" << s << \"\\n\";\n}\n\nvoid accept(std::string&& s) {\n    std::cout << \"временная: \" << s << \"\\n\";\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string kind, word;\n        std::cin >> kind >> word;\n        if (kind == \"var\") {\n            accept(word);\n        } else {\n            accept(word + \"!\");\n        }\n    }\n}",
    "method": "Переменная word — lvalue, у неё есть имя. Сумма строк — временное значение, и для него точнее подходит перегрузка с двумя амперсандами. Выбор делает компилятор, а не условие внутри функции.",
    "tests": [
     {
      "input": "2\nvar cat\ntemp dog",
      "expected": "имя: cat\nвременная: dog!"
     },
     {
      "input": "1\ntemp x",
      "expected": "временная: x!"
     },
     {
      "input": "3\nvar a\nvar b\ntemp c",
      "expected": "имя: a\nимя: b\nвременная: c!"
     }
    ]
   },
   {
    "q": "Класс Text считает свои копии. Программа переносит тексты из вектора drafts в вектор published, но каждый раз копирует. Добейтесь, чтобы копий не было совсем: исправьте функцию publish и её вызов. Класс Text не меняйте.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100), во второй n слов через пробел.\n\nВыходные данные:\nВ первой строке слова через пробел, во второй «Копий: 0».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <utility>\n#include <vector>\n\nint copies = 0;\n\nstruct Text {\n    std::string value;\n    explicit Text(std::string v) : value(std::move(v)) {}\n    Text(const Text& other) : value(other.value) { copies++; }\n    Text(Text&& other) noexcept : value(std::move(other.value)) {}\n};\n\nvoid publish(std::vector<Text>& published, Text t) {\n    published.push_back(t);\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<Text> drafts, published;\n    for (int i = 0; i < n; i++) {\n        std::string word;\n        std::cin >> word;\n        drafts.push_back(Text(word));\n    }\n    for (Text& t : drafts) {\n        publish(published, t);\n    }\n    for (int i = 0; i < n; i++) {\n        std::cout << (i > 0 ? \" \" : \"\") << published[i].value;\n    }\n    std::cout << \"\\nКопий: \" << copies << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <string>\n#include <utility>\n#include <vector>\n\nint copies = 0;\n\nstruct Text {\n    std::string value;\n    explicit Text(std::string v) : value(std::move(v)) {}\n    Text(const Text& other) : value(other.value) { copies++; }\n    Text(Text&& other) noexcept : value(std::move(other.value)) {}\n};\n\nvoid publish(std::vector<Text>& published, Text t) {\n    published.push_back(std::move(t));\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<Text> drafts, published;\n    for (int i = 0; i < n; i++) {\n        std::string word;\n        std::cin >> word;\n        drafts.push_back(Text(word));\n    }\n    for (Text& t : drafts) {\n        publish(published, std::move(t));\n    }\n    for (int i = 0; i < n; i++) {\n        std::cout << (i > 0 ? \" \" : \"\") << published[i].value;\n    }\n    std::cout << \"\\nКопий: \" << copies << \"\\n\";\n}",
    "method": "Копий было две на каждый текст: при передаче аргумента и при добавлении в вектор. Параметр t имеет имя, поэтому внутри функции он lvalue, и std::move нужен ещё раз. Рост вектора копий не даёт, потому что перемещающий конструктор помечен noexcept.",
    "tests": [
     {
      "input": "3\none two three",
      "expected": "one two three\nКопий: 0"
     },
     {
      "input": "1\nпривет",
      "expected": "привет\nКопий: 0"
     },
     {
      "input": "2\nb a",
      "expected": "b a\nКопий: 0"
     }
    ]
   },
   {
    "q": "Класс Buffer владеет массивом чисел через обычный указатель. Допишите перемещающий конструктор. Старый объект после перемещения должен иметь размер 0.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000), во второй n целых чисел через пробел (от -1000 до 1000).\n\nВыходные данные:\nДве строки: «Старый: 0» и «Новый: N, сумма S».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <utility>\n\nclass Buffer {\n    int* data;\n    int count;\npublic:\n    explicit Buffer(int n) : data(new int[n]{}), count(n) {}\n    ~Buffer() { delete[] data; }\n    Buffer(const Buffer&) = delete;\n    Buffer& operator=(const Buffer&) = delete;\n    // перемещающий конструктор\n\n    int& operator[](int i) { return data[i]; }\n    int size() const { return count; }\n};\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    Buffer a(n);\n    for (int i = 0; i < n; i++) {\n        std::cin >> a[i];\n    }\n    Buffer b = std::move(a);\n    int sum = 0;\n    for (int i = 0; i < b.size(); i++) {\n        sum += b[i];\n    }\n    std::cout << \"Старый: \" << a.size() << \"\\n\";\n    std::cout << \"Новый: \" << b.size() << \", сумма \" << sum << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <utility>\n\nclass Buffer {\n    int* data;\n    int count;\npublic:\n    explicit Buffer(int n) : data(new int[n]{}), count(n) {}\n    ~Buffer() { delete[] data; }\n    Buffer(const Buffer&) = delete;\n    Buffer& operator=(const Buffer&) = delete;\n    Buffer(Buffer&& other) noexcept\n        : data(std::exchange(other.data, nullptr)), count(std::exchange(other.count, 0)) {}\n\n    int& operator[](int i) { return data[i]; }\n    int size() const { return count; }\n};\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    Buffer a(n);\n    for (int i = 0; i < n; i++) {\n        std::cin >> a[i];\n    }\n    Buffer b = std::move(a);\n    int sum = 0;\n    for (int i = 0; i < b.size(); i++) {\n        sum += b[i];\n    }\n    std::cout << \"Старый: \" << a.size() << \"\\n\";\n    std::cout << \"Новый: \" << b.size() << \", сумма \" << sum << \"\\n\";\n}",
    "method": "Забираем указатель и размер, а старому объекту оставляем nullptr и ноль. Без обнуления указателя оба деструктора удалили бы одну память. Функция std::exchange делает оба шага сразу.",
    "tests": [
     {
      "input": "3\n1 2 3",
      "expected": "Старый: 0\nНовый: 3, сумма 6"
     },
     {
      "input": "1\n-5",
      "expected": "Старый: 0\nНовый: 1, сумма -5"
     },
     {
      "input": "4\n10 -10 7 0",
      "expected": "Старый: 0\nНовый: 4, сумма 7"
     }
    ]
   },
   {
    "q": "Вектор при росте копирует элементы, хотя в классе Item есть перемещающий конструктор. Найдите причину и исправьте одно место, чтобы копий не стало.\n\nВходные данные:\nЦелые числа через пробел до конца ввода (от 1 до 1000 чисел, от -1000 до 1000).\n\nВыходные данные:\nДве строки: «Элементов: N, последний X» и «Копий: 0».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <utility>\n#include <vector>\n\nint copies = 0;\n\nstruct Item {\n    std::string text;\n    explicit Item(int x) : text(std::to_string(x)) {}\n    Item(const Item& other) : text(other.text) { copies++; }\n    Item(Item&& other) : text(std::move(other.text)) {}\n};\n\nint main() {\n    std::vector<Item> items;\n    int x = 0;\n    while (std::cin >> x) {\n        items.emplace_back(x);\n    }\n    std::cout << \"Элементов: \" << items.size() << \", последний \" << items.back().text << \"\\n\";\n    std::cout << \"Копий: \" << copies << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <string>\n#include <utility>\n#include <vector>\n\nint copies = 0;\n\nstruct Item {\n    std::string text;\n    explicit Item(int x) : text(std::to_string(x)) {}\n    Item(const Item& other) : text(other.text) { copies++; }\n    Item(Item&& other) noexcept : text(std::move(other.text)) {}\n};\n\nint main() {\n    std::vector<Item> items;\n    int x = 0;\n    while (std::cin >> x) {\n        items.emplace_back(x);\n    }\n    std::cout << \"Элементов: \" << items.size() << \", последний \" << items.back().text << \"\\n\";\n    std::cout << \"Копий: \" << copies << \"\\n\";\n}",
    "method": "Не хватало слова noexcept. Вектор должен сохранить данные, если при переезде случится исключение, поэтому без обещания noexcept он выбирает копирование. Метод reserve копии бы спрятал, но причину не устранил.",
    "tests": [
     {
      "input": "1 2 3 4 5",
      "expected": "Элементов: 5, последний 5\nКопий: 0"
     },
     {
      "input": "-7 8",
      "expected": "Элементов: 2, последний 8\nКопий: 0"
     },
     {
      "input": "10 20 30 40 50 60 70 80 90",
      "expected": "Элементов: 9, последний 90\nКопий: 0"
     }
    ]
   },
   {
    "q": "Функция makeReport возвращает отчёт, но из-за лишних действий объект перемещается. Перепишите функцию так, чтобы в каждой ветке объект создавался сразу в return. Тогда не будет ни копий, ни перемещений. Структуру Report не меняйте.\n\nВходные данные:\nОдно целое число — количество ошибок (от 0 до 1000).\n\nВыходные данные:\nДве строки: «Всё хорошо», если ошибок нет, иначе «Ошибок: N»; затем «Копий: 0, перемещений: 0».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <utility>\n\nint copies = 0, moves = 0;\n\nstruct Report {\n    std::string text;\n    explicit Report(std::string t) : text(std::move(t)) {}\n    Report(const Report& r) : text(r.text) { copies++; }\n    Report(Report&& r) noexcept : text(std::move(r.text)) { moves++; }\n};\n\nReport makeReport(int errors) {\n    Report good(\"Всё хорошо\");\n    Report bad(\"Ошибок: \" + std::to_string(errors));\n    if (errors == 0) {\n        return std::move(good);\n    }\n    return std::move(bad);\n}\n\nint main() {\n    int errors = 0;\n    std::cin >> errors;\n    Report r = makeReport(errors);\n    std::cout << r.text << \"\\n\";\n    std::cout << \"Копий: \" << copies << \", перемещений: \" << moves << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <string>\n#include <utility>\n\nint copies = 0, moves = 0;\n\nstruct Report {\n    std::string text;\n    explicit Report(std::string t) : text(std::move(t)) {}\n    Report(const Report& r) : text(r.text) { copies++; }\n    Report(Report&& r) noexcept : text(std::move(r.text)) { moves++; }\n};\n\nReport makeReport(int errors) {\n    if (errors == 0) {\n        return Report(\"Всё хорошо\");\n    }\n    return Report(\"Ошибок: \" + std::to_string(errors));\n}\n\nint main() {\n    int errors = 0;\n    std::cin >> errors;\n    Report r = makeReport(errors);\n    std::cout << r.text << \"\\n\";\n    std::cout << \"Копий: \" << copies << \", перемещений: \" << moves << \"\\n\";\n}",
    "method": "Временный объект в return строится сразу на месте переменной r, это гарантирует стандарт начиная с C++17. Команда std::move в return такую возможность отнимает. Заодно не создаётся лишний отчёт, который не пригодится.",
    "tests": [
     {
      "input": "0",
      "expected": "Всё хорошо\nКопий: 0, перемещений: 0"
     },
     {
      "input": "3",
      "expected": "Ошибок: 3\nКопий: 0, перемещений: 0"
     },
     {
      "input": "1000",
      "expected": "Ошибок: 1000\nКопий: 0, перемещений: 0"
     }
    ]
   },
   {
    "q": "Напишите шаблонную функцию logged с универсальной ссылкой: она печатает номер вызова и передаёт аргумент в функцию save, сохраняя его вид. Функция save уже готова и менять её нельзя.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: «keep слово» — слово ещё понадобится, передайте переменную; «give слово» — больше не нужно, передайте std::move.\n\nВыходные данные:\nДля каждой строки «K: копия слово» или «K: перемещение слово», где K — номер вызова с 1.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <utility>\n\nvoid save(const std::string& s) { std::cout << \"копия \" << s << \"\\n\"; }\nvoid save(std::string&& s) { std::cout << \"перемещение \" << s << \"\\n\"; }\n\nint calls = 0;\n\n// шаблонная функция logged\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string kind, word;\n        std::cin >> kind >> word;\n        // вызовите logged\n    }\n}",
    "solution": "#include <iostream>\n#include <string>\n#include <utility>\n\nvoid save(const std::string& s) { std::cout << \"копия \" << s << \"\\n\"; }\nvoid save(std::string&& s) { std::cout << \"перемещение \" << s << \"\\n\"; }\n\nint calls = 0;\n\ntemplate <typename T>\nvoid logged(T&& value) {\n    calls++;\n    std::cout << calls << \": \";\n    save(std::forward<T>(value));\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string kind, word;\n        std::cin >> kind >> word;\n        if (kind == \"keep\") {\n            logged(word);\n        } else {\n            logged(std::move(word));\n        }\n    }\n}",
    "method": "Параметр value имеет имя, поэтому save(value) всегда выбирал бы копию, а save(std::move(value)) испортил бы чужую переменную. Команда std::forward<T> возвращает аргументу его исходный вид.",
    "tests": [
     {
      "input": "2\nkeep a\ngive b",
      "expected": "1: копия a\n2: перемещение b"
     },
     {
      "input": "1\ngive отчёт",
      "expected": "1: перемещение отчёт"
     },
     {
      "input": "3\nkeep x\nkeep y\nkeep z",
      "expected": "1: копия x\n2: копия y\n3: копия z"
     }
    ]
   },
   {
    "q": "Найдите точку, самую далёкую от начала координат. Точки храните в векторе. Класс Point считает перемещения, и их должно быть ноль: выделите память заранее и создавайте точки прямо в векторе.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000). Дальше n строк по два целых числа x и y (от -1000 до 1000).\n\nВыходные данные:\nДве строки: координаты самой далёкой точки через пробел (если таких несколько, первая) и «Перемещений: 0».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <vector>\n\nint moves = 0;\n\nstruct Point {\n    int x, y;\n    Point(int a, int b) : x(a), y(b) {}\n    Point(Point&& p) noexcept : x(p.x), y(p.y) { moves++; }\n};\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<Point> points;\n    for (int i = 0; i < n; i++) {\n        int x = 0, y = 0;\n        std::cin >> x >> y;\n        points.push_back(Point(x, y));\n    }\n    // найдите самую далёкую\n    std::cout << \"Перемещений: \" << moves << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <vector>\n\nint moves = 0;\n\nstruct Point {\n    int x, y;\n    Point(int a, int b) : x(a), y(b) {}\n    Point(Point&& p) noexcept : x(p.x), y(p.y) { moves++; }\n};\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<Point> points;\n    points.reserve(n);\n    for (int i = 0; i < n; i++) {\n        int x = 0, y = 0;\n        std::cin >> x >> y;\n        points.emplace_back(x, y);\n    }\n    std::size_t best = 0;\n    for (std::size_t i = 1; i < points.size(); i++) {\n        const Point& p = points[i];\n        const Point& q = points[best];\n        if (p.x * p.x + p.y * p.y > q.x * q.x + q.y * q.y) {\n            best = i;\n        }\n    }\n    std::cout << points[best].x << \" \" << points[best].y << \"\\n\";\n    std::cout << \"Перемещений: \" << moves << \"\\n\";\n}",
    "method": "Перемещения появлялись по двум причинам: временный объект в push_back и переезд вектора при росте. Первую убирает emplace_back, вторую reserve. Сравнивать можно квадраты расстояний, корень не нужен.",
    "tests": [
     {
      "input": "3\n1 1\n-3 4\n5 0",
      "expected": "-3 4\nПеремещений: 0"
     },
     {
      "input": "1\n0 0",
      "expected": "0 0\nПеремещений: 0"
     },
     {
      "input": "4\n2 2\n0 9\n-9 1\n8 -3",
      "expected": "-9 1\nПеремещений: 0"
     }
    ]
   },
   {
    "q": "Карты копировать запрещено, их можно только перемещать. Отсортируйте их по возрастанию вставками и посчитайте перемещения. Правило: карту i берут в руку, если слева от неё лежит карта больше (1 перемещение), все большие карты сдвигают вправо (по 1 перемещению), карту из руки кладут на место (1 перемещение). Если сдвигать нечего, карту не трогают.\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000), во второй n целых чисел через пробел (от 1 до 1000).\n\nВыходные данные:\nДве строки: отсортированные числа через пробел и «Перемещений: K».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <memory>\n#include <utility>\n#include <vector>\n\n// карта — это std::unique_ptr<int>, копировать её нельзя\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<std::unique_ptr<int>> cards;\n    for (int i = 0; i < n; i++) {\n        int x = 0;\n        std::cin >> x;\n        cards.push_back(std::make_unique<int>(x));\n    }\n    int moves = 0;\n    // отсортируйте вставками\n}",
    "solution": "#include <iostream>\n#include <memory>\n#include <utility>\n#include <vector>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<std::unique_ptr<int>> cards;\n    for (int i = 0; i < n; i++) {\n        int x = 0;\n        std::cin >> x;\n        cards.push_back(std::make_unique<int>(x));\n    }\n    int moves = 0;\n    for (int i = 1; i < n; i++) {\n        if (*cards[i - 1] <= *cards[i]) {\n            continue;\n        }\n        auto hand = std::move(cards[i]);\n        moves++;\n        int j = i;\n        while (j > 0 && *cards[j - 1] > *hand) {\n            cards[j] = std::move(cards[j - 1]);\n            moves++;\n            j--;\n        }\n        cards[j] = std::move(hand);\n        moves++;\n    }\n    for (int i = 0; i < n; i++) {\n        std::cout << (i > 0 ? \" \" : \"\") << *cards[i];\n    }\n    std::cout << \"\\nПеремещений: \" << moves << \"\\n\";\n}",
    "method": "После std::move на месте i пусто, и туда можно сдвинуть соседа слева. Сравнивать нужно с картой в руке, а не с cards[i]: там уже nullptr или чужая карта. Так устроена работа любого алгоритма с объектами, которые нельзя копировать.",
    "tests": [
     {
      "input": "4\n3 1 2 4",
      "expected": "1 2 3 4\nПеремещений: 6"
     },
     {
      "input": "3\n1 2 3",
      "expected": "1 2 3\nПеремещений: 0"
     },
     {
      "input": "3\n3 2 1",
      "expected": "1 2 3\nПеремещений: 7"
     }
    ]
   },
   {
    "q": "Класс Handle владеет соединением с номером. Соединение закрывает деструктор, печатая «закрыто N»; пустой объект (номер 0) не печатает ничего. Напишите перемещающие конструктор и присваивание, копирование запретите. Присваивание сначала закрывает своё соединение, а перемещение самому себе ничего не меняет.\n\nВходные данные:\nВ первой строке два целых числа: количество ячеек n и команд m (от 1 до 100). Все ячейки сначала пусты. Дальше m строк: «open i id» — записать в ячейку i новое соединение с номером id (от 1 до 1000); «move i j» — переместить из ячейки i в ячейку j; «show» — показать ячейки. Ячейки нумеруются с 1.\n\nВыходные данные:\nСтроки «закрыто N» в момент закрытия и для каждой команды show номера во всех ячейках через пробел. Соединения, которые дожили до конца, закрываются в порядке ячеек.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <utility>\n#include <vector>\n\nclass Handle {\n    int id = 0;\npublic:\n    Handle() = default;\n    explicit Handle(int n) : id(n) {}\n    int get() const { return id; }\n    // остальное напишите сами\n};\n\nint main() {\n    int n = 0, m = 0;\n    std::cin >> n >> m;\n    std::vector<Handle> cells(n);\n    // обработайте команды, затем закройте оставшиеся по порядку\n}",
    "solution": "#include <iostream>\n#include <string>\n#include <utility>\n#include <vector>\n\nclass Handle {\n    int id = 0;\n\n    void close() {\n        if (id != 0) {\n            std::cout << \"закрыто \" << id << \"\\n\";\n            id = 0;\n        }\n    }\n\npublic:\n    Handle() = default;\n    explicit Handle(int n) : id(n) {}\n    Handle(const Handle&) = delete;\n    Handle& operator=(const Handle&) = delete;\n    Handle(Handle&& other) noexcept : id(std::exchange(other.id, 0)) {}\n    Handle& operator=(Handle&& other) noexcept {\n        if (this != &other) {\n            close();\n            id = std::exchange(other.id, 0);\n        }\n        return *this;\n    }\n    ~Handle() { close(); }\n    int get() const { return id; }\n};\n\nint main() {\n    int n = 0, m = 0;\n    std::cin >> n >> m;\n    std::vector<Handle> cells(n);\n    for (int k = 0; k < m; k++) {\n        std::string command;\n        std::cin >> command;\n        if (command == \"open\") {\n            int i = 0, id = 0;\n            std::cin >> i >> id;\n            cells[i - 1] = Handle(id);\n        } else if (command == \"move\") {\n            int i = 0, j = 0;\n            std::cin >> i >> j;\n            cells[j - 1] = std::move(cells[i - 1]);\n        } else {\n            for (int i = 0; i < n; i++) {\n                std::cout << (i > 0 ? \" \" : \"\") << cells[i].get();\n            }\n            std::cout << \"\\n\";\n        }\n    }\n    for (Handle& h : cells) {\n        h = Handle();\n    }\n}",
    "method": "Это полное правило пяти для ресурса в одном экземпляре. Обнуление старого объекта гарантирует, что соединение закроется один раз. Без проверки this != &other перемещение ячейки в саму себя закрыло бы живое соединение. В конце присваиваем пустые объекты, чтобы порядок закрытия был известен точно.",
    "tests": [
     {
      "input": "2 5\nopen 1 7\nopen 2 8\nmove 1 2\nshow\nopen 1 9",
      "expected": "закрыто 8\n0 7\nзакрыто 9\nзакрыто 7"
     },
     {
      "input": "1 3\nopen 1 5\nmove 1 1\nshow",
      "expected": "5\nзакрыто 5"
     },
     {
      "input": "3 2\nmove 1 3\nshow",
      "expected": "0 0 0"
     }
    ]
   },
   {
    "q": "Напишите шаблон класса DynArray — упрощённый вектор на new[] и delete[]. Место под элементы растёт так: 1, 2, 4, 8 и дальше вдвое, при росте элементы перемещаются. Нужны push, size, операция индексирования, перемещающие конструктор и присваивание, деструктор. Копирование запретите.\n\nВходные данные:\nСлова через пробел до конца ввода (от 1 до 1000).\n\nВыходные данные:\nПри каждом выделении памяти строка «место C». Затем массив a перемещается в массив b, и печатается строка «a: 0, b: N». В последней строке слова из b в обратном порядке через пробел.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <utility>\n\ntemplate <typename T>\nclass DynArray {\n    T* data = nullptr;\n    int count = 0;\n    int capacity = 0;\npublic:\n    DynArray() = default;\n    void push(T value);\n    int size() const { return count; }\n    T& operator[](int i) { return data[i]; }\n    // правило пяти\n};\n\nint main() {\n    DynArray<std::string> a;\n}",
    "solution": "#include <iostream>\n#include <string>\n#include <utility>\n\ntemplate <typename T>\nclass DynArray {\n    T* data = nullptr;\n    int count = 0;\n    int capacity = 0;\n\n    void grow() {\n        int bigger = capacity == 0 ? 1 : capacity * 2;\n        std::cout << \"место \" << bigger << \"\\n\";\n        T* fresh = new T[bigger];\n        for (int i = 0; i < count; i++) {\n            fresh[i] = std::move(data[i]);\n        }\n        delete[] data;\n        data = fresh;\n        capacity = bigger;\n    }\n\npublic:\n    DynArray() = default;\n    DynArray(const DynArray&) = delete;\n    DynArray& operator=(const DynArray&) = delete;\n    DynArray(DynArray&& other) noexcept\n        : data(std::exchange(other.data, nullptr)),\n          count(std::exchange(other.count, 0)),\n          capacity(std::exchange(other.capacity, 0)) {}\n    DynArray& operator=(DynArray&& other) noexcept {\n        if (this != &other) {\n            delete[] data;\n            data = std::exchange(other.data, nullptr);\n            count = std::exchange(other.count, 0);\n            capacity = std::exchange(other.capacity, 0);\n        }\n        return *this;\n    }\n    ~DynArray() { delete[] data; }\n\n    void push(T value) {\n        if (count == capacity) {\n            grow();\n        }\n        data[count] = std::move(value);\n        count++;\n    }\n    int size() const { return count; }\n    T& operator[](int i) { return data[i]; }\n};\n\nint main() {\n    DynArray<std::string> a;\n    std::string word;\n    while (std::cin >> word) {\n        a.push(word);\n    }\n    DynArray<std::string> b;\n    b = std::move(a);\n    std::cout << \"a: \" << a.size() << \", b: \" << b.size() << \"\\n\";\n    for (int i = b.size() - 1; i >= 0; i--) {\n        std::cout << b[i] << (i > 0 ? \" \" : \"\\n\");\n    }\n}",
    "method": "При росте выделяем массив побольше, перемещаем элементы и удаляем старый. Перемещение самого массива — это всего три обмена, сколько бы в нём ни было слов. Параметр push принимается по значению и перемещается внутрь, поэтому временное слово не копируется. Место удваивается, чтобы переезды случались редко.",
    "tests": [
     {
      "input": "a b c",
      "expected": "место 1\nместо 2\nместо 4\na: 0, b: 3\nc b a"
     },
     {
      "input": "один",
      "expected": "место 1\na: 0, b: 1\nодин"
     },
     {
      "input": "p q r s t",
      "expected": "место 1\nместо 2\nместо 4\nместо 8\na: 0, b: 5\nt s r q p"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что из перечисленного является rvalue, если a и b — переменные типа int?",
    "o": [
     "a + b",
     "a",
     "b",
     "*(&a)"
    ],
    "a": 0,
    "e": "Сумма — временное значение без имени, у остальных выражений есть постоянное место."
   },
   {
    "q": "Что на самом деле делает std::move(x)?",
    "o": [
     "Преобразует x к rvalue-ссылке",
     "Копирует x в новую память",
     "Удаляет объект x",
     "Меняет адрес переменной x"
    ],
    "a": 0,
    "e": "Само перемещение выполняет конструктор или присваивание, которые получили эту ссылку."
   },
   {
    "q": "Что можно безопасно делать со строкой после std::move(s), если её содержимое забрали?",
    "o": [
     "Читать прежний текст",
     "Взять первый символ",
     "Сравнить с прежним текстом",
     "Присвоить ей новое значение"
    ],
    "a": 3,
    "e": "Объект рабочий, но его содержимое неизвестно. Новое значение записать можно."
   },
   {
    "q": "Что обязан сделать перемещающий конструктор класса с обычным указателем?",
    "o": [
     "Скопировать весь массив",
     "Вызвать delete для старого объекта",
     "Обнулить указатель старого объекта",
     "Вернуть ссылку на старый объект"
    ],
    "a": 2,
    "e": "Иначе оба деструктора удалят одну и ту же память."
   },
   {
    "q": "Зачем перемещающему конструктору слово noexcept?",
    "o": [
     "Без него программа не соберётся",
     "Чтобы вектор при росте перемещал элементы",
     "Чтобы объект нельзя было копировать",
     "Чтобы деструктор не вызывался"
    ],
    "a": 1,
    "e": "Без обещания не бросать исключений вектор выбирает безопасное копирование."
   },
   {
    "q": "Что входит в правило пяти?",
    "o": [
     "Деструктор, две копирующие и две перемещающие операции",
     "Пять обычных конструкторов с параметрами",
     "Операторы +, -, *, / и %",
     "Конструктор по умолчанию и четыре метода get"
    ],
    "a": 0,
    "e": "Если класс сам управляет ресурсом, нужно продумать все пять функций."
   },
   {
    "q": "Как правильно вернуть локальную переменную result из функции?",
    "o": [
     "return result;",
     "return std::move(result);",
     "return &result;",
     "return std::forward(result);"
    ],
    "a": 0,
    "e": "Компилятор сам построит её на месте или переместит. std::move мешает этой оптимизации."
   },
   {
    "q": "Зачем нужен std::forward<T>(x) в шаблоне с параметром T&& x?",
    "o": [
     "Чтобы сохранить вид аргумента",
     "Чтобы всегда копировать x",
     "Чтобы всегда перемещать x",
     "Чтобы вызвать функцию в другом потоке"
    ],
    "a": 0,
    "e": "Временное передастся как временное, а переменная — как переменная."
   },
   {
    "q": "Чем v.emplace_back(1, 2) отличается от v.push_back(Point(1, 2))?",
    "o": [
     "Добавляет элемент в начало",
     "Добавляет два элемента",
     "Не увеличивает размер вектора",
     "Строит элемент прямо в векторе"
    ],
    "a": 3,
    "e": "emplace_back передаёт аргументы конструктору, и временный объект не нужен."
   },
   {
    "q": "Что произойдёт при std::move от объекта const std::string?",
    "o": [
     "Строка будет скопирована",
     "Программа не соберётся",
     "Строка станет пустой",
     "Строка потеряет const"
    ],
    "a": 0,
    "e": "Из константы нельзя забрать содержимое, поэтому подходит только копирующий конструктор."
   }
  ]
 }
]);
