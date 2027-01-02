addLessons("cpp", [
 {
  "id": "cpp-4-2",
  "body": "## Зачем нужны другие контейнеры\nВектор хранит элементы по номерам. Но часто нужен другой вопрос: «какой телефон у Анны?», «было ли уже такое слово?», «сколько раз встретилась каждая буква?». В векторе пришлось бы каждый раз просматривать всё подряд. На миллионе записей это медленно.\n\n**Контейнер** — это класс, который хранит много значений. В этом уроке разберём те, что умеют быстро **искать по ключу**:\n- `std::map` — словарь: по ключу находит значение;\n- `std::set` — множество: хранит ключи без повторов;\n- `std::unordered_map` и `std::unordered_set` — то же самое, но без порядка и обычно быстрее.\n\n## std::map\n`std::map` из библиотеки `<map>` хранит пары «ключ — значение». В угловых скобках указывают два типа: сначала ключ, потом значение.\n```cpp\n#include <iostream>\n#include <map>\n#include <string>\n\nint main() {\n    std::map<std::string, int> ages = {{\"Борис\", 41}, {\"Анна\", 30}};\n    ages[\"Вера\"] = 25;                  // добавить\n    ages[\"Анна\"] = 31;                  // изменить\n    std::cout << ages[\"Анна\"] << \"\\n\";  // 31\n    std::cout << ages.size() << \"\\n\";   // 3\n    for (const auto& [name, age] : ages) {\n        std::cout << name << \": \" << age << \"\\n\";\n    }\n}\n// Анна: 31\n// Борис: 41\n// Вера: 25\n```\nДобавляли мы в другом порядке, а вывод отсортирован. `std::map` всегда держит ключи **по возрастанию**: числа по величине, строки по алфавиту.\n\nВ цикле использовано структурное связывание `[name, age]`. Без него элемент — это пара с полями `first` (ключ) и `second` (значение):\n```cpp\nstd::map<int, std::string> days = {{2, \"вторник\"}, {1, \"понедельник\"}};\nfor (const auto& item : days) {\n    std::cout << item.first << \" \" << item.second << \"\\n\";\n}\n// 1 понедельник\n// 2 вторник\n```\nУ каждого ключа только одно значение. Повторное присваивание заменяет старое. Изменить сам ключ нельзя, можно только удалить запись и добавить новую.\n\n### Ловушка квадратных скобок\nЕсли ключа нет, `[]` **создаёт его** со значением по умолчанию: для чисел это 0, для строк — пустая строка.\n```cpp\nstd::map<std::string, int> stock = {{\"чай\", 5}};\nstd::cout << stock[\"кофе\"] << \"\\n\"; // 0\nstd::cout << stock.size() << \"\\n\";  // 2\n```\nМы только посмотрели, а в словаре появился «кофе». Если нужно прочитать, не добавляя, возьмите `at`: для отсутствующего ключа он бросит исключение `std::out_of_range`. В константном словаре скобки вообще не работают, только `at` и поиск.\n\n## contains, find, erase\nПроверить, есть ли ключ, можно методом `contains`. Он появился в C++20 и возвращает `bool`:\n```cpp\nstd::map<std::string, int> stock = {{\"чай\", 5}, {\"сок\", 2}};\nif (stock.contains(\"чай\")) {\n    std::cout << \"есть \" << stock.at(\"чай\") << \"\\n\"; // есть 5\n}\nstd::cout << stock.contains(\"кофе\") << \"\\n\"; // 0\nstd::cout << stock.count(\"сок\") << \"\\n\";     // 1\n```\nВ старом коде вместо него встречается `count`: он говорит, сколько таких ключей, то есть 0 или 1.\n\nМетод `find` ищет ключ и возвращает **итератор** — объект, который указывает на найденный элемент, похоже на указатель. Если ключа нет, он равен `end()`. К полям обращаются стрелкой:\n```cpp\nstd::map<std::string, int> stock = {{\"чай\", 5}, {\"сок\", 2}};\nauto it = stock.find(\"сок\");\nif (it != stock.end()) {\n    std::cout << it->first << \" = \" << it->second << \"\\n\"; // сок = 2\n    it->second = 10;\n}\nstd::cout << stock.at(\"сок\") << \"\\n\"; // 10\n```\nОдин вызов `find` заменяет два поиска: сначала `contains`, потом `at`. Разыменовывать `end()` нельзя, там нет элемента. Подробно итераторы разберём через урок.\n\nМетод `erase` удаляет запись по ключу и возвращает, сколько удалено:\n```cpp\nstd::map<std::string, int> stock = {{\"чай\", 5}, {\"сок\", 2}};\nstd::cout << stock.erase(\"чай\") << \"\\n\";  // 1\nstd::cout << stock.erase(\"кофе\") << \"\\n\"; // 0\nstd::cout << stock.size() << \"\\n\";        // 1\n```\nУдаление несуществующего ключа — не ошибка.\n\n> Не удаляйте записи методом `erase` внутри цикла `for (… : map)` по этому же словарю. Сначала соберите ключи в вектор, потом удалите.\n\n## Подсчёт частоты\nСамая частая задача для словаря — посчитать, сколько раз встретилось каждое значение. Здесь создание ключа с нулём как раз помогает:\n```cpp\n// Ввод: мир труд мир май мир\nstd::map<std::string, int> counts;\nstd::string word;\nwhile (std::cin >> word) {\n    counts[word]++;\n}\nfor (const auto& [text, count] : counts) {\n    std::cout << text << \" \" << count << \"\\n\";\n}\n// май 1\n// мир 3\n// труд 1\n```\nПервая встреча слова создаёт запись с нулём, и `++` сразу делает из неё единицу. Никаких проверок не нужно.\n\nНайти самое частое слово — это обычный поиск наибольшего при проходе по словарю. Знак `>` строгий, поэтому при равенстве останется слово, которое раньше по алфавиту.\n\nЗначением может быть что угодно, в том числе вектор. Так данные раскладывают **по группам**:\n```cpp\nstd::vector<std::string> words = {\"cat\", \"dog\", \"cow\", \"duck\", \"ant\"};\nstd::map<char, std::vector<std::string>> groups;\nfor (const std::string& w : words) {\n    groups[w[0]].push_back(w);\n}\nfor (const auto& [letter, list] : groups) {\n    std::cout << letter << \":\";\n    for (const std::string& w : list) {\n        std::cout << \" \" << w;\n    }\n    std::cout << \"\\n\";\n}\n// a: ant\n// c: cat cow\n// d: dog duck\n```\nОтсутствующая группа создаётся пустым вектором, и в него сразу добавляется слово.\n\n## std::set\n`std::set` из библиотеки `<set>` — множество. Он хранит только ключи, без значений, **без повторов** и по возрастанию:\n```cpp\nstd::set<int> numbers = {5, 1, 5, 3, 1};\nstd::cout << numbers.size() << \"\\n\"; // 3\nnumbers.insert(2);\nnumbers.insert(3);                   // уже есть, ничего не изменится\nnumbers.erase(5);\nfor (int x : numbers) {\n    std::cout << x << \" \";\n}\nstd::cout << \"\\n\"; // 1 2 3\nstd::cout << numbers.contains(2) << \"\\n\"; // 1\n```\nМетод `insert` возвращает пару. Её поле `second` равно `true`, если элемент добавился, и `false`, если он уже был. Удобно искать повторы:\n```cpp\nstd::set<std::string> seen;\nstd::cout << seen.insert(\"ann\").second << \"\\n\"; // 1\nstd::cout << seen.insert(\"ann\").second << \"\\n\"; // 0\n```\nМножества нужны, чтобы убрать повторы, посчитать разные значения или проверить «было ли уже». Обратиться по номеру, `numbers[0]`, нельзя. Первый, то есть наименьший элемент — это `*numbers.begin()`, а последний — `*numbers.rbegin()`. Множество при этом не должно быть пустым.\n\nЕсли повторы нужны, есть `std::multiset` и `std::multimap`. Они ведут себя так же, но хранят одинаковые ключи.\n\n## std::unordered_map\n`std::unordered_map` из `<unordered_map>` умеет почти то же, что `std::map`, но **не хранит порядок**. Внутри он устроен иначе:\n- `std::map` — это дерево. При поиске программа идёт от корня и каждый раз отбрасывает половину ключей;\n- `std::unordered_map` — это **хеш-таблица**. Специальная функция превращает ключ в число, **хеш**, а по нему сразу понятно, в каком «ящике» лежит запись. Просматривать остальные не нужно.\n\n```cpp\n#include <iostream>\n#include <string>\n#include <unordered_map>\n\nint main() {\n    std::unordered_map<std::string, int> price = {{\"чай\", 120}, {\"сок\", 90}};\n    price[\"вода\"] = 40;\n    price[\"чай\"] += 10;\n    std::cout << price.at(\"чай\") << \"\\n\";       // 130\n    std::cout << price.contains(\"кофе\") << \"\\n\"; // 0\n    std::cout << price.size() << \"\\n\";          // 3\n}\n```\nЦикл по такому словарю выдаёт записи в непредсказуемом порядке. Он может быть разным у разных компиляторов. Поэтому не выводите его напрямую, если порядок важен: переложите данные в `std::map`.\n\nТакой же вариант есть у множества — `std::unordered_set` из `<unordered_set>`.\n\n### Свой тип как ключ\nЧтобы структура стала ключом `std::map` или `std::set`, её нужно уметь сравнивать знаком «меньше». Проще всего добавить `operator<=>`:\n```cpp\n#include <compare>\n#include <iostream>\n#include <map>\n\nstruct Point {\n    int x;\n    int y;\n    auto operator<=>(const Point&) const = default;\n};\n\nint main() {\n    std::map<Point, int> visits;\n    visits[{1, 2}]++;\n    visits[{0, 5}]++;\n    visits[{1, 2}]++;\n    std::cout << visits.at({1, 2}) << \"\\n\"; // 2\n}\n```\nДля `unordered_map` пришлось бы написать ещё и функцию хеша, поэтому для своих ключей начинайте с `std::map`.\n\n## Сложность операций\nПрограммисты оценивают скорость так: как растёт число шагов, если данных становится больше. Количество элементов обозначают n.\n- **O(1)** — число шагов не зависит от n. Пример: `v[i]`, поиск в `unordered_map` в среднем;\n- **O(log n)** — растёт очень медленно: для миллиона элементов около 20 шагов. Пример: поиск, вставка и удаление в `std::map` и `std::set`;\n- **O(n)** — вдвое больше данных, вдвое больше работы. Пример: поиск нужного значения в векторе перебором.\n\nУ `unordered_map` есть оговорка «в среднем». Если многие ключи попали в один ящик, поиск замедляется вплоть до O(n). На обычных данных это редкость.\n\n## Какой контейнер выбрать\n- Список по порядку, доступ по номеру — `std::vector`. Начинайте с него.\n- Найти значение по ключу, порядок не нужен — `std::unordered_map`.\n- Нужен порядок по ключам, наименьший или наибольший ключ — `std::map`.\n- Только «есть или нет», без повторов — `std::unordered_set` или, если важен порядок, `std::set`.\n\nНа паре десятков элементов разница незаметна. Не усложняйте без причины.\n\n## Типичные ошибки\n- Проверка `if (m[\"ключ\"] == 0)` добавляет запись. Пишите `contains`.\n- Расчёт на порядок в `unordered_map`.\n- Обращение к `it->second` без проверки на `end()`.\n- Цикл `for (auto [k, v] : m)` копирует каждую запись. Пишите `const auto&`, а чтобы менять значения — `auto&`.\n\n## Итоги\n- `std::map` хранит пары по возрастанию ключей, `std::set` — ключи без повторов.\n- `m[key]` создаёт отсутствующую запись, `at` бросает исключение, `contains` и `find` только ищут.\n- Счётчик частоты — это `counts[x]++`.\n- `unordered_map` быстрее в среднем, но порядка в нём нет.\n- Поиск: O(log n) у `map`, O(1) в среднем у `unordered_map`, O(n) у вектора.",
  "tasks": [
   {
    "q": "Сколько разных слов в тексте? Сложите слова в std::set.\n\n\nВходные данные:\nОт 1 до 1000 слов из латинских букв через пробел, до конца ввода.\n\n\nВыходные данные:\nОдно число — количество разных слов. Большие и маленькие буквы различаются.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <set>\n#include <string>\n\nint main() {\n    std::set<std::string> words;\n    std::string word;\n    while (std::cin >> word) {\n        // добавьте слово в множество\n    }\n    // выведите количество\n}",
    "solution": "#include <iostream>\n#include <set>\n#include <string>\n\nint main() {\n    std::set<std::string> words;\n    std::string word;\n    while (std::cin >> word) {\n        words.insert(word);\n    }\n    std::cout << words.size() << \"\\n\";\n}",
    "method": "Множество само отбрасывает повторы, поэтому его размер и есть количество разных слов.",
    "tests": [
     {
      "input": "to be or not to be",
      "expected": "4"
     },
     {
      "input": "one",
      "expected": "1"
     },
     {
      "input": "Cat cat CAT cat",
      "expected": "3"
     }
    ]
   },
   {
    "q": "Составьте телефонную книгу. Сначала даны записи, потом имена, для которых нужен номер. Если имя записано несколько раз, верен последний номер.\n\n\nВходные данные:\nВ первой строке два целых числа: количество записей n и вопросов q (от 1 до 100). Дальше n строк «имя номер», затем q строк с одним именем. Имена и номера — слова без пробелов.\n\n\nВыходные данные:\nДля каждого вопроса номер или слово «неизвестно» на отдельной строке.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <map>\n#include <string>\n\nint main() {\n    int n = 0, q = 0;\n    std::cin >> n >> q;\n    std::map<std::string, std::string> book;\n    // прочитайте записи, затем ответьте на вопросы\n}",
    "solution": "#include <iostream>\n#include <map>\n#include <string>\n\nint main() {\n    int n = 0, q = 0;\n    std::cin >> n >> q;\n    std::map<std::string, std::string> book;\n    for (int i = 0; i < n; i++) {\n        std::string name, phone;\n        std::cin >> name >> phone;\n        book[name] = phone;\n    }\n    for (int i = 0; i < q; i++) {\n        std::string name;\n        std::cin >> name;\n        auto it = book.find(name);\n        if (it != book.end()) {\n            std::cout << it->second << \"\\n\";\n        } else {\n            std::cout << \"неизвестно\\n\";\n        }\n    }\n}",
    "method": "Присваивание через скобки заменяет старый номер новым, поэтому остаётся последний. Для вопросов берём find: он не создаёт лишних записей, а найденный номер уже доступен через it->second.",
    "tests": [
     {
      "input": "2 3\nAnna 111\nBob 222\nBob\nEve\nAnna",
      "expected": "222\nнеизвестно\n111"
     },
     {
      "input": "2 1\nAli 5\nAli 7\nAli",
      "expected": "7"
     },
     {
      "input": "1 2\nx 1\ny\ny",
      "expected": "неизвестно\nнеизвестно"
     }
    ]
   },
   {
    "q": "Посчитайте, сколько раз каждый символ встречается в строке.\n\n\nВходные данные:\nОдна непустая строка из латинских букв, цифр и пробелов (до 1000 символов).\n\n\nВыходные данные:\nДля каждого символа, кроме пробела, строка «символ - количество». Порядок — по возрастанию кода символа: цифры, большие буквы, маленькие буквы.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <map>\n#include <string>\n\nint main() {\n    std::string text;\n    std::getline(std::cin, text);\n    std::map<char, int> counts;\n    // посчитайте символы и выведите результат\n}",
    "solution": "#include <iostream>\n#include <map>\n#include <string>\n\nint main() {\n    std::string text;\n    std::getline(std::cin, text);\n    std::map<char, int> counts;\n    for (char c : text) {\n        if (c != ' ') {\n            counts[c]++;\n        }\n    }\n    for (const auto& [symbol, count] : counts) {\n        std::cout << symbol << \" - \" << count << \"\\n\";\n    }\n}",
    "method": "Скобки создают счётчик с нулём при первой встрече символа, и ++ делает из него единицу. Символы сравниваются по кодам, поэтому map сам даёт нужный порядок.",
    "tests": [
     {
      "input": "hello",
      "expected": "e - 1\nh - 1\nl - 2\no - 1"
     },
     {
      "input": "b B 2 b",
      "expected": "2 - 1\nB - 1\nb - 2"
     },
     {
      "input": "7",
      "expected": "7 - 1"
     }
    ]
   },
   {
    "q": "Программа проверяет, какие товары из заказа есть на складе, но после проверки в словаре появляются лишние товары. Найдите ошибку и исправьте её.\n\n\nВходные данные:\nВ первой строке два целых числа: количество товаров n и слов в заказе k (от 1 до 100). Дальше n строк «товар количество» (количество от 1 до 1000), названия не повторяются. В последней строке k названий через пробел.\n\n\nВыходные данные:\nДля каждого слова заказа строка «есть» или «нет». В последней строке «Товаров на складе: N».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <map>\n#include <string>\n\nint main() {\n    int n = 0, k = 0;\n    std::cin >> n >> k;\n    std::map<std::string, int> stock;\n    for (int i = 0; i < n; i++) {\n        std::string name;\n        int count = 0;\n        std::cin >> name >> count;\n        stock[name] = count;\n    }\n    for (int i = 0; i < k; i++) {\n        std::string name;\n        std::cin >> name;\n        if (stock[name] > 0) {\n            std::cout << \"есть\\n\";\n        } else {\n            std::cout << \"нет\\n\";\n        }\n    }\n    std::cout << \"Товаров на складе: \" << stock.size() << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <map>\n#include <string>\n\nint main() {\n    int n = 0, k = 0;\n    std::cin >> n >> k;\n    std::map<std::string, int> stock;\n    for (int i = 0; i < n; i++) {\n        std::string name;\n        int count = 0;\n        std::cin >> name >> count;\n        stock[name] = count;\n    }\n    for (int i = 0; i < k; i++) {\n        std::string name;\n        std::cin >> name;\n        if (stock.contains(name)) {\n            std::cout << \"есть\\n\";\n        } else {\n            std::cout << \"нет\\n\";\n        }\n    }\n    std::cout << \"Товаров на складе: \" << stock.size() << \"\\n\";\n}",
    "method": "Выражение stock[name] для неизвестного товара создаёт запись с нулём, и размер словаря растёт. Метод contains только проверяет и ничего не меняет.",
    "tests": [
     {
      "input": "2 3\ntea 5\nmilk 1\nmilk coffee juice",
      "expected": "есть\nнет\nнет\nТоваров на складе: 2"
     },
     {
      "input": "1 1\ntea 9\ntea",
      "expected": "есть\nТоваров на складе: 1"
     },
     {
      "input": "1 2\na 1\nb b",
      "expected": "нет\nнет\nТоваров на складе: 1"
     }
    ]
   },
   {
    "q": "Два друга составили списки любимых фильмов. Найдите общие фильмы и те, что есть только у первого.\n\n\nВходные данные:\nВ первой строке целое число n и n слов через пробел — список первого. Во второй строке так же список второго. Числа от 1 до 100, слова могут повторяться.\n\n\nВыходные данные:\nДве строки: «Общие:» и «Только у первого:», после двоеточия слова через пробел по алфавиту без повторов. Если слов нет, после двоеточия стоит пробел и слово «нет».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <set>\n#include <string>\n\nstd::set<std::string> readSet() {\n    // прочитайте количество и слова\n    return {};\n}\n\nvoid printWords(const std::string& title, const std::set<std::string>& words) {\n    // напечатайте заголовок и слова\n}\n\n\nint main() {\n    std::set<std::string> a = readSet();\n    std::set<std::string> b = readSet();\n    // разложите слова первого списка по двум множествам\n}",
    "solution": "#include <iostream>\n#include <set>\n#include <string>\n\nstd::set<std::string> readSet() {\n    int n = 0;\n    std::cin >> n;\n    std::set<std::string> result;\n    for (int i = 0; i < n; i++) {\n        std::string word;\n        std::cin >> word;\n        result.insert(word);\n    }\n    return result;\n}\n\nvoid printWords(const std::string& title, const std::set<std::string>& words) {\n    std::cout << title << \":\";\n    for (const std::string& w : words) {\n        std::cout << \" \" << w;\n    }\n    if (words.empty()) {\n        std::cout << \" нет\";\n    }\n    std::cout << \"\\n\";\n}\n\n\nint main() {\n    std::set<std::string> a = readSet();\n    std::set<std::string> b = readSet();\n    std::set<std::string> both, onlyA;\n    for (const std::string& w : a) {\n        if (b.contains(w)) {\n            both.insert(w);\n        } else {\n            onlyA.insert(w);\n        }\n    }\n    printWords(\"Общие\", both);\n    printWords(\"Только у первого\", onlyA);\n}",
    "method": "Каждое слово первого списка ищем во втором методом contains, это быстрый поиск за O(log n). Результаты кладём в множества: они сами упорядочены и без повторов.",
    "tests": [
     {
      "input": "4 Up Matrix Shrek Up\n3 Shrek Alien Up",
      "expected": "Общие: Shrek Up\nТолько у первого: Matrix"
     },
     {
      "input": "1 A\n1 B",
      "expected": "Общие: нет\nТолько у первого: A"
     },
     {
      "input": "2 x y\n3 y x z",
      "expected": "Общие: x y\nТолько у первого: нет"
     }
    ]
   },
   {
    "q": "Найдите два числа, которые в сумме дают заданное. Чисел много, поэтому перебор всех пар слишком медленный. Идите по числам один раз и храните позиции уже виденных в std::unordered_map.\n\n\nВходные данные:\nВ первой строке два целых числа: количество n (от 2 до 100000) и сумма (от -2000000 до 2000000). Во второй n разных целых чисел через пробел (от -1000000 до 1000000). Подходящая пара одна или её нет.\n\n\nВыходные данные:\nПозиции двух чисел через пробел, меньшая первой, счёт с 1. Если пары нет, выведите «нет».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <unordered_map>\n\nint main() {\n    int n = 0, target = 0;\n    std::cin >> n >> target;\n    std::unordered_map<int, int> position;\n    for (int i = 1; i <= n; i++) {\n        int x = 0;\n        std::cin >> x;\n        // какое число нужно в пару к x? встречалось ли оно?\n    }\n}",
    "solution": "#include <iostream>\n#include <unordered_map>\n\nint main() {\n    int n = 0, target = 0;\n    std::cin >> n >> target;\n    std::unordered_map<int, int> position;\n    for (int i = 1; i <= n; i++) {\n        int x = 0;\n        std::cin >> x;\n        auto it = position.find(target - x);\n        if (it != position.end()) {\n            std::cout << it->second << \" \" << i << \"\\n\";\n            return 0;\n        }\n        position[x] = i;\n    }\n    std::cout << \"нет\\n\";\n}",
    "method": "Для числа x нужна пара target - x. Ищем её среди уже прочитанных чисел за O(1) в среднем, и вся программа делает один проход. Число добавляем после проверки, чтобы оно не стало парой самому себе.",
    "tests": [
     {
      "input": "5 10\n1 4 7 6 20",
      "expected": "2 4"
     },
     {
      "input": "3 8\n4 1 2",
      "expected": "нет"
     },
     {
      "input": "2 0\n-5 5",
      "expected": "1 2"
     }
    ]
   },
   {
    "q": "В интернет-магазине нужно подвести итоги по категориям: сколько товаров куплено, на какую сумму и какая покупка была самой дорогой.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000). Дальше n строк «категория цена»: категория — слово из латинских букв, цена — целое число от 1 до 1000000.\n\n\nВыходные данные:\nДля каждой категории по алфавиту строка «категория: K шт., сумма S, максимум M».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <map>\n#include <string>\n\nstruct Total {\n    int count = 0;\n    long long sum = 0;\n    int best = 0;\n};\n\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::map<std::string, Total> totals;\n    // заполните итоги и выведите их\n}",
    "solution": "#include <iostream>\n#include <map>\n#include <string>\n\nstruct Total {\n    int count = 0;\n    long long sum = 0;\n    int best = 0;\n};\n\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::map<std::string, Total> totals;\n    for (int i = 0; i < n; i++) {\n        std::string category;\n        int price = 0;\n        std::cin >> category >> price;\n        Total& t = totals[category];\n        t.count++;\n        t.sum += price;\n        if (price > t.best) {\n            t.best = price;\n        }\n    }\n    for (const auto& [category, t] : totals) {\n        std::cout << category << \": \" << t.count << \" шт., сумма \" << t.sum\n                  << \", максимум \" << t.best << \"\\n\";\n    }\n}",
    "method": "Значением словаря служит структура. Ссылка t указывает прямо на запись в словаре, поэтому поиск по ключу выполняется один раз, а не три. Сумма может выйти за пределы int, для неё взят long long.",
    "tests": [
     {
      "input": "4\ntoys 500\nbooks 300\ntoys 700\nbooks 100",
      "expected": "books: 2 шт., сумма 400, максимум 300\ntoys: 2 шт., сумма 1200, максимум 700"
     },
     {
      "input": "1\nfood 1",
      "expected": "food: 1 шт., сумма 1, максимум 1"
     },
     {
      "input": "3\na 1000000\na 1000000\nb 5",
      "expected": "a: 2 шт., сумма 2000000, максимум 1000000\nb: 1 шт., сумма 5, максимум 5"
     }
    ]
   },
   {
    "q": "Робот ходит по клетчатому полю. Он начинает в точке (0, 0) и выполняет команды: U — вверх (y растёт), D — вниз, L — влево, R — вправо. Найдите, в скольких разных клетках он побывал и какую клетку посетил чаще всего.\n\n\nВходные данные:\nОдна строка из букв U, D, L, R (от 1 до 10000).\n\n\nВыходные данные:\nДве строки: количество разных клеток вместе с начальной и «x y раз» — самая посещаемая клетка и число посещений. Начало считается посещением. При равенстве выведите клетку с меньшим x, а при равных x — с меньшим y.",
    "lang": "cpp",
    "starter": "#include <compare>\n#include <iostream>\n#include <map>\n#include <string>\n\nstruct Point {\n    int x = 0;\n    int y = 0;\n    auto operator<=>(const Point&) const = default;\n};\n\n\nint main() {\n    std::string path;\n    std::cin >> path;\n    std::map<Point, int> visits;\n    // пройдите путь и найдите ответ\n}",
    "solution": "#include <compare>\n#include <iostream>\n#include <map>\n#include <string>\n\nstruct Point {\n    int x = 0;\n    int y = 0;\n    auto operator<=>(const Point&) const = default;\n};\n\n\nint main() {\n    std::string path;\n    std::cin >> path;\n    std::map<Point, int> visits;\n    Point p;\n    visits[p]++;\n    for (char c : path) {\n        if (c == 'U') {\n            p.y++;\n        } else if (c == 'D') {\n            p.y--;\n        } else if (c == 'L') {\n            p.x--;\n        } else {\n            p.x++;\n        }\n        visits[p]++;\n    }\n    Point best;\n    int most = 0;\n    for (const auto& [point, count] : visits) {\n        if (count > most) {\n            most = count;\n            best = point;\n        }\n    }\n    std::cout << visits.size() << \"\\n\";\n    std::cout << best.x << \" \" << best.y << \" \" << most << \"\\n\";\n}",
    "method": "Структура с оператором сравнения может быть ключом. Сравниваются сначала x, затем y, то есть как раз в порядке из условия. Словарь перебирается по возрастанию, и строгий знак больше оставляет первую клетку при равенстве.",
    "tests": [
     {
      "input": "RLR",
      "expected": "2\n0 0 2"
     },
     {
      "input": "UUU",
      "expected": "4\n0 0 1"
     },
     {
      "input": "LRLRU",
      "expected": "3\n0 0 3"
     }
    ]
   },
   {
    "q": "Слова, которые составлены из одинаковых букв, называются анаграммами: «listen» и «silent». Разбейте слова на группы анаграмм. Ключом группы может служить словарь «буква — сколько раз», ведь словари тоже можно сравнивать.\n\n\nВходные данные:\nОт 1 до 200 разных слов из маленьких латинских букв через пробел, до конца ввода.\n\n\nВыходные данные:\nГруппы, в которых не меньше двух слов. Каждая группа на своей строке, слова через пробел в порядке ввода. Группы идут в порядке появления их первого слова. Если таких групп нет, выведите «нет».",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <iostream>\n#include <map>\n#include <string>\n#include <vector>\n\nstd::map<char, int> countLetters(const std::string& word) {\n    std::map<char, int> counts;\n    for (char c : word) {\n        counts[c]++;\n    }\n    return counts;\n}\n\n\nint main() {\n    std::map<std::map<char, int>, std::size_t> groupNumber;\n    std::vector<std::vector<std::string>> groups;\n    std::string word;\n    while (std::cin >> word) {\n        std::map<char, int> key = countLetters(word);\n        if (!groupNumber.contains(key)) {\n            groupNumber[key] = groups.size();\n            groups.push_back({});\n        }\n        groups[groupNumber[key]].push_back(word);\n    }\n    bool found = false;\n    for (const std::vector<std::string>& group : groups) {\n        if (group.size() < 2) {\n            continue;\n        }\n        found = true;\n        for (std::size_t i = 0; i < group.size(); i++) {\n            if (i > 0) {\n                std::cout << \" \";\n            }\n            std::cout << group[i];\n        }\n        std::cout << \"\\n\";\n    }\n    if (!found) {\n        std::cout << \"нет\\n\";\n    }\n}",
    "method": "У анаграмм одинаковые счётчики букв, значит и ключи равны. Порядок в самом словаре нам не подходит, поэтому группы лежат в векторе в порядке появления, а словарь хранит только номер группы.",
    "tests": [
     {
      "input": "tea listen eat cat silent ate",
      "expected": "tea eat ate\nlisten silent"
     },
     {
      "input": "one two three",
      "expected": "нет"
     },
     {
      "input": "ab ba abb",
      "expected": "ab ba"
     }
    ]
   },
   {
    "q": "Напишите учёт посещений клуба. Человек может войти и выйти, повторный вход без выхода — ошибка, выход без входа тоже.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000). Дальше n строк: «in имя», «out имя» или «who». Имя — слово из латинских букв.\n\n\nВыходные данные:\nДля ошибочной команды in или out строка «ошибка: имя». Для who имена тех, кто внутри, через пробел по алфавиту или слово «пусто». В последней строке «Чаще всех: имя K» — кто вошёл успешно больше раз, при равенстве первый по алфавиту. Если никто не входил, последняя строка «Никто не приходил».",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <iostream>\n#include <map>\n#include <set>\n#include <string>\n\nvoid printInside(const std::set<std::string>& inside) {\n    if (inside.empty()) {\n        std::cout << \"пусто\\n\";\n        return;\n    }\n    bool first = true;\n    for (const std::string& name : inside) {\n        if (!first) {\n            std::cout << \" \";\n        }\n        std::cout << name;\n        first = false;\n    }\n    std::cout << \"\\n\";\n}\n\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::set<std::string> inside;\n    std::map<std::string, int> visits;\n    for (int i = 0; i < n; i++) {\n        std::string command, name;\n        std::cin >> command;\n        if (command == \"who\") {\n            printInside(inside);\n            continue;\n        }\n        std::cin >> name;\n        if (command == \"in\") {\n            if (inside.insert(name).second) {\n                visits[name]++;\n            } else {\n                std::cout << \"ошибка: \" << name << \"\\n\";\n            }\n        } else if (inside.erase(name) == 0) {\n            std::cout << \"ошибка: \" << name << \"\\n\";\n        }\n    }\n    std::string best;\n    int most = 0;\n    for (const auto& [name, count] : visits) {\n        if (count > most) {\n            most = count;\n            best = name;\n        }\n    }\n    if (most == 0) {\n        std::cout << \"Никто не приходил\\n\";\n    } else {\n        std::cout << \"Чаще всех: \" << best << \" \" << most << \"\\n\";\n    }\n}",
    "method": "Множество отвечает на вопрос «кто внутри», словарь считает входы. Методы insert и erase сами сообщают, изменилось ли множество, поэтому отдельная проверка contains не нужна.",
    "tests": [
     {
      "input": "7\nin bob\nin ann\nwho\nin bob\nout bob\nin bob\nwho",
      "expected": "ann bob\nошибка: bob\nann bob\nЧаще всех: bob 2"
     },
     {
      "input": "2\nwho\nout zed",
      "expected": "пусто\nошибка: zed\nНикто не приходил"
     },
     {
      "input": "4\nin y\nin x\nout y\nwho",
      "expected": "x\nЧаще всех: x 1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "В каком порядке цикл for обходит std::map?",
    "o": [
     "В порядке добавления записей",
     "По возрастанию значений",
     "По возрастанию ключей",
     "В случайном порядке"
    ],
    "a": 2,
    "e": "Внутри map — дерево поиска, и ключи в нём всегда упорядочены."
   },
   {
    "q": "Ключа \"x\" в словаре std::map<std::string, int> m нет. Что сделает m[\"x\"]?",
    "o": [
     "Создаст запись со значением 0",
     "Бросит исключение std::out_of_range",
     "Вернёт -1 и ничего не изменит",
     "Программа не соберётся"
    ],
    "a": 0,
    "e": "Квадратные скобки создают отсутствующую запись. Чтобы только прочитать, берут at, find или contains."
   },
   {
    "q": "Чему равен размер std::set<int> s = {4, 4, 2, 4}?",
    "o": [
     "4",
     "2",
     "3",
     "1"
    ],
    "a": 1,
    "e": "Повторы отбрасываются, остаются 2 и 4."
   },
   {
    "q": "Что вернёт m.find(key), если ключа нет?",
    "o": [
     "Нулевой указатель nullptr",
     "Пустую пару",
     "Итератор, равный m.end()",
     "Исключение"
    ],
    "a": 2,
    "e": "Поэтому результат сравнивают с end() перед обращением к it->second."
   },
   {
    "q": "Как посчитать частоту слов в std::map<std::string, int> counts?",
    "o": [
     "counts.insert(word)",
     "counts.at(word)++",
     "counts[word]++",
     "counts.contains(word)++"
    ],
    "a": 2,
    "e": "При первой встрече скобки создадут ноль. Метод at для нового слова бросил бы исключение."
   },
   {
    "q": "Чем unordered_map отличается от map?",
    "o": [
     "Хранит одинаковые ключи по несколько раз",
     "Не позволяет менять значения",
     "Не хранит порядок, но ищет обычно быстрее",
     "Работает только с целыми ключами"
    ],
    "a": 2,
    "e": "Внутри у него хеш-таблица: поиск в среднем O(1), а порядок обхода непредсказуем."
   },
   {
    "q": "Сколько примерно шагов нужно std::map для поиска среди миллиона ключей?",
    "o": [
     "Один",
     "Двадцать",
     "Тысяча",
     "Полмиллиона"
    ],
    "a": 1,
    "e": "Сложность O(log n), а логарифм миллиона по основанию 2 примерно равен 20."
   },
   {
    "q": "Что вернёт s.insert(5).second, если 5 уже есть в множестве?",
    "o": [
     "true",
     "false",
     "5",
     "Исключение"
    ],
    "a": 1,
    "e": "Поле second говорит, был ли элемент добавлен. Повтор не добавляется."
   },
   {
    "q": "Что нужно структуре, чтобы стать ключом std::map?",
    "o": [
     "Метод size()",
     "Виртуальный деструктор",
     "Только числовые поля",
     "Сравнение знаком «меньше»"
    ],
    "a": 3,
    "e": "Порядок в дереве строится сравнением. Его даёт operator< или operator<=>."
   },
   {
    "q": "Нужны уникальные имена, выведенные по алфавиту. Что выбрать?",
    "o": [
     "std::vector",
     "std::set",
     "std::unordered_set",
     "std::unordered_map"
    ],
    "a": 1,
    "e": "Множество set убирает повторы и само держит порядок."
   }
  ]
 },
 {
  "id": "cpp-4-3",
  "body": "## Порядок, в котором берут данные\nИногда важно не найти элемент, а взять **следующий по правилу**. Тарелку снимают с верха стопки. В магазине обслуживают того, кто пришёл раньше. В больнице первым принимают самого тяжёлого пациента. Для каждого такого правила в C++ есть готовый контейнер:\n- `std::stack` — последний пришёл, первый ушёл;\n- `std::queue` — первый пришёл, первый ушёл;\n- `std::priority_queue` — первым уходит самый важный;\n- `std::deque` — добавлять и убирать можно с обоих концов;\n- `std::list` — вставка и удаление в любом месте без сдвига остальных.\n\nВсё это можно изобразить на векторе. Но имя контейнера сразу говорит читателю, как устроена работа с данными, а лишние действия просто недоступны.\n\n## std::stack\n**Стек** — это стопка тарелок. Кладут сверху и берут сверху. Библиотека `<stack>`, основные методы — `push` (положить), `top` (посмотреть верхний), `pop` (убрать верхний):\n```cpp\n#include <iostream>\n#include <stack>\n#include <string>\n\nint main() {\n    std::stack<std::string> plates;\n    plates.push(\"белая\");\n    plates.push(\"синяя\");\n    plates.push(\"красная\");\n    std::cout << plates.size() << \"\\n\"; // 3\n    while (!plates.empty()) {\n        std::cout << plates.top() << \" \";\n        plates.pop();\n    }\n    std::cout << \"\\n\"; // красная синяя белая\n}\n```\nМетод `pop` **ничего не возвращает**. Чтобы взять элемент, сначала прочитайте `top()`, затем вызовите `pop()`. Для пустого стека оба вызова — неопределённое поведение, поэтому всегда проверяйте `empty()`.\n\nПеребрать стек циклом `for` нельзя: виден только верхний элемент.\n\nСтек нужен там, где последнее начатое заканчивается первым: отмена действий в редакторе, кнопка «назад» в браузере, проверка скобок, вычисление выражений. Вызовы функций тоже хранятся в стеке, отсюда и «переполнение стека» при бесконечной рекурсии.\n\n### Проверка скобок\nВ правильной записи `([])` последняя открытая скобка закрывается первой. Это в точности правило стека:\n```cpp\n#include <iostream>\n#include <stack>\n#include <string>\n\nbool balanced(const std::string& text) {\n    std::stack<char> open;\n    for (char c : text) {\n        if (c == '(') {\n            open.push(c);\n        } else if (c == ')') {\n            if (open.empty()) {\n                return false; // закрывать нечего\n            }\n            open.pop();\n        }\n    }\n    return open.empty(); // не осталось ли незакрытых\n}\n\nint main() {\n    std::cout << balanced(\"(a + b) * (c)\") << \"\\n\"; // 1\n    std::cout << balanced(\"(()\") << \"\\n\";           // 0\n    std::cout << balanced(\")(\") << \"\\n\";            // 0\n}\n```\n\n## std::queue\n**Очередь** работает честно: кто раньше встал, того раньше обслужат. Добавляют в конец, забирают из начала. Библиотека `<queue>`:\n```cpp\n#include <iostream>\n#include <queue>\n#include <string>\n\nint main() {\n    std::queue<std::string> line;\n    line.push(\"Анна\");\n    line.push(\"Борис\");\n    line.push(\"Вера\");\n    std::cout << line.front() << \"\\n\"; // Анна\n    std::cout << line.back() << \"\\n\";  // Вера\n    line.pop();                        // уходит Анна\n    std::cout << line.front() << \"\\n\"; // Борис\n}\n```\nОтличие от стека: вместо `top` здесь `front` — начало очереди. Метод `pop` убирает именно первого. Ограничения те же: `pop` не возвращает значение, пустую очередь трогать нельзя.\n\nОчереди нужны для заданий на печать, сообщений, запросов к серверу.\n\n## std::deque\n**Дек** (от английского double-ended queue) — двусторонняя очередь из библиотеки `<deque>`. Он похож на вектор, но быстро добавляет и убирает **с обоих концов**:\n```cpp\nstd::deque<int> d = {5, 6};\nd.push_back(7);\nd.push_front(4);\nstd::cout << d[0] << \" \" << d.back() << \"\\n\"; // 4 7\nd.pop_front();\nd.pop_back();\nfor (int x : d) {\n    std::cout << x << \" \";\n}\nstd::cout << \"\\n\"; // 5 6\n```\nУ вектора нет `push_front`: чтобы вставить в начало, пришлось бы сдвинуть все элементы, это O(n). У дека обе операции O(1), и при этом работают индексы.\n\nТипичная задача — хранить только последние несколько значений. Новое добавляем в конец, лишнее старое убираем из начала:\n```cpp\nstd::deque<int> last;\nfor (int t : {20, 22, 25, 21, 19}) {\n    last.push_back(t);\n    if (last.size() > 3) {\n        last.pop_front();\n    }\n}\nstd::cout << last.front() << \" \" << last.back() << \"\\n\"; // 25 19\n```\n\n> `std::stack` и `std::queue` внутри и есть дек, у которого спрятали лишние методы. Такие классы называют адаптерами.\n\n## std::list\n**Связный список** из библиотеки `<list>` хранит элементы не подряд, а по отдельности. Каждый знает адрес соседа слева и справа. Поэтому вставить элемент в середину легко: нужно лишь поменять связи. Сдвигать остальные не требуется.\n\nЗато индексов нет: чтобы попасть на пятый элемент, нужно пройти четыре предыдущих. По списку ходят **итератором**. Вы встречали его в методе `find` у словаря: это указатель на место в контейнере. `begin()` указывает на первый элемент, `end()` — на место после последнего, `++it` переходит вперёд, `--it` назад, `*it` даёт значение:\n```cpp\nstd::list<std::string> train = {\"A\", \"C\", \"D\"};\nauto it = train.begin();      // на A\n++it;                         // на C\ntrain.insert(it, \"B\");        // вставить перед C\nit = train.erase(it);         // удалить C, получить следующий\nstd::cout << *it << \"\\n\";     // D\ntrain.push_front(\"паровоз\");\nfor (const std::string& car : train) {\n    std::cout << car << \" \";\n}\nstd::cout << \"\\n\"; // паровоз A B D\n```\nМетод `insert(it, x)` вставляет **перед** указанным местом. Метод `erase(it)` удаляет элемент и возвращает итератор на следующий. Старый итератор после удаления использовать нельзя.\n\nНа практике список нужен редко. Его элементы разбросаны по памяти, и обход заметно медленнее, чем у вектора. Берите `std::list`, когда много вставляете и удаляете в середине и уже держите итератор на нужное место.\n\n## std::pair и std::tuple\nЧасто нужно держать вместе два значения: имя и балл, x и y. Для этого есть `std::pair` из `<utility>`. Вы уже видели пары внутри словаря:\n```cpp\nstd::pair<std::string, int> player = {\"Анна\", 95};\nstd::cout << player.first << \" \" << player.second << \"\\n\"; // Анна 95\nauto [name, score] = player;\nstd::cout << name << \"\\n\"; // Анна\nstd::pair<int, int> a = {1, 9}, b = {2, 0};\nstd::cout << (a < b) << \"\\n\"; // 1\n```\nПары сравниваются сначала по `first`, а при равенстве по `second`. Это очень удобно для сортировок и куч.\n\nКогда значений больше двух, берут `std::tuple` из `<tuple>` — **кортеж**. Он помогает вернуть из функции несколько результатов:\n```cpp\n#include <iostream>\n#include <string>\n#include <tuple>\n\nstd::tuple<int, int, std::string> parseTime(int total) {\n    std::string part = total < 720 ? \"утро\" : \"день\";\n    return {total / 60, total % 60, part};\n}\n\nint main() {\n    auto [hours, minutes, part] = parseTime(615);\n    std::cout << hours << \":\" << minutes << \" \" << part << \"\\n\"; // 10:15 утро\n    std::tuple<int, int, std::string> t = parseTime(800);\n    std::cout << std::get<0>(t) << \"\\n\"; // 13\n}\n```\nПоля достают функцией `std::get<номер>` или сразу все структурным связыванием. Номер должен быть известен при сборке, переменную туда подставить нельзя.\n\nИмена `first` и `std::get<2>` ничего не говорят о смысле. Если данные живут дольше пары строк, лучше описать обычную структуру с понятными полями.\n\n## std::priority_queue\n**Очередь с приоритетом** тоже лежит в `<queue>`. Первым из неё выходит не самый ранний, а **наибольший** элемент:\n```cpp\nstd::priority_queue<int> heap;\nfor (int x : {3, 9, 1, 7}) {\n    heap.push(x);\n}\nstd::cout << heap.top() << \"\\n\"; // 9\nheap.pop();\nstd::cout << heap.top() << \"\\n\"; // 7\n```\nВнутри она устроена как **куча** — дерево, где родитель не меньше детей. Посмотреть наибольший элемент — O(1), добавить и убрать — O(log n). Сортировать всё заново после каждой вставки не нужно.\n\nЧтобы первым выходил **наименьший**, тип записывают длиннее: элемент, внутренний контейнер и правило сравнения `std::greater` из `<functional>`:\n```cpp\nstd::priority_queue<int, std::vector<int>, std::greater<int>> heap;\nfor (int x : {3, 9, 1, 7}) {\n    heap.push(x);\n}\nstd::cout << heap.top() << \"\\n\"; // 1\n```\nДля задач с приоритетом кладите пару: сначала важность, потом данные. Пары сравниваются сами:\n```cpp\nstd::priority_queue<std::pair<int, std::string>> tasks;\ntasks.push({2, \"помыть пол\"});\ntasks.push({9, \"потушить пожар\"});\ntasks.push({5, \"ответить на письмо\"});\nwhile (!tasks.empty()) {\n    auto [priority, name] = tasks.top();\n    tasks.pop();\n    std::cout << priority << \" \" << name << \"\\n\";\n}\n// 9 потушить пожар\n// 5 ответить на письмо\n// 2 помыть пол\n```\nВ очередь можно положить и свою структуру. Для неё нужно описать `operator<`. Помните: первым выйдет тот, кто «больше» по вашему правилу.\n\nПри равном приоритете порядок прихода сам не сохраняется. Если он важен, добавьте номер прихода в сравнение.\n\n## Типичные ошибки\n- `top()`, `front()` или `pop()` у пустого контейнера. Сначала `empty()`.\n- `int x = s.pop();` не соберётся: метод ничего не возвращает.\n- Цикл `for (int i = 0; i < s.size(); i++) s.pop();` — размер уменьшается на ходу, и удалится только половина. Пишите `while (!s.empty())`.\n- Ожидание, что `priority_queue` выдаёт наименьший. По умолчанию — наибольший.\n\n## Итоги\n- Стек: `push`, `top`, `pop`, последний вошёл — первый вышел.\n- Очередь: `push`, `front`, `pop`, первый вошёл — первый вышел.\n- Дек быстро работает с обоих концов и имеет индексы.\n- Список быстро вставляет в середину по итератору, но не умеет обращаться по номеру.\n- Очередь с приоритетом отдаёт наибольший элемент, с `std::greater` — наименьший.\n- `std::pair` хранит два значения, `std::tuple` — любое количество.",
  "tasks": [
   {
    "q": "Выведите слова в обратном порядке с помощью стека.\n\n\nВходные данные:\nОт 1 до 1000 слов через пробел до конца ввода.\n\n\nВыходные данные:\nТе же слова в обратном порядке через пробел.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <stack>\n#include <string>\n\nint main() {\n    std::stack<std::string> words;\n    std::string word;\n    while (std::cin >> word) {\n        // положите слово в стек\n    }\n    // доставайте слова, пока стек не пуст\n}",
    "solution": "#include <iostream>\n#include <stack>\n#include <string>\n\nint main() {\n    std::stack<std::string> words;\n    std::string word;\n    while (std::cin >> word) {\n        words.push(word);\n    }\n    while (!words.empty()) {\n        std::cout << words.top();\n        words.pop();\n        if (!words.empty()) {\n            std::cout << \" \";\n        }\n    }\n    std::cout << \"\\n\";\n}",
    "method": "Последнее положенное слово лежит сверху и выходит первым. Сначала читаем top, потом вызываем pop: сам pop ничего не возвращает. Пробел печатаем, только если слова ещё остались.",
    "tests": [
     {
      "input": "one two three",
      "expected": "three two one"
     },
     {
      "input": "solo",
      "expected": "solo"
     },
     {
      "input": "a b c d",
      "expected": "d c b a"
     }
    ]
   },
   {
    "q": "Напишите электронную очередь в банке. Посетители получают талоны, а свободное окно вызывает следующего.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000). Дальше n строк: «come имя» — пришёл посетитель, «next» — окно вызывает следующего. Имя — одно слово.\n\n\nВыходные данные:\nДля каждой команды next строка «Подходит имя» или «Очередь пуста». В последней строке «Осталось: K».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <queue>\n#include <string>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::queue<std::string> line;\n    // выполните команды\n}",
    "solution": "#include <iostream>\n#include <queue>\n#include <string>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::queue<std::string> line;\n    for (int i = 0; i < n; i++) {\n        std::string command;\n        std::cin >> command;\n        if (command == \"come\") {\n            std::string name;\n            std::cin >> name;\n            line.push(name);\n        } else if (line.empty()) {\n            std::cout << \"Очередь пуста\\n\";\n        } else {\n            std::cout << \"Подходит \" << line.front() << \"\\n\";\n            line.pop();\n        }\n    }\n    std::cout << \"Осталось: \" << line.size() << \"\\n\";\n}",
    "method": "Очередь сама хранит порядок прихода. Проверка empty стоит до front и pop: обращение к пустой очереди — неопределённое поведение.",
    "tests": [
     {
      "input": "5\ncome Ann\ncome Bob\nnext\ncome Eve\nnext",
      "expected": "Подходит Ann\nПодходит Bob\nОсталось: 1"
     },
     {
      "input": "2\nnext\ncome Zed",
      "expected": "Очередь пуста\nОсталось: 1"
     },
     {
      "input": "3\ncome A\nnext\nnext",
      "expected": "Подходит A\nОчередь пуста\nОсталось: 0"
     }
    ]
   },
   {
    "q": "Напишите функцию stats, которая за один вызов возвращает наименьшее число, наибольшее число и сумму. Верните их в std::tuple и разложите по переменным.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000), во второй n целых чисел через пробел (от -1000 до 1000).\n\n\nВыходные данные:\nОдна строка вида «min=A max=B sum=C».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <tuple>\n#include <vector>\n\nstd::tuple<int, int, int> stats(const std::vector<int>& v) {\n    return {0, 0, 0};\n}\n\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    // вызовите stats и напечатайте три значения\n}",
    "solution": "#include <iostream>\n#include <tuple>\n#include <vector>\n\nstd::tuple<int, int, int> stats(const std::vector<int>& v) {\n    int low = v[0], high = v[0], sum = 0;\n    for (int x : v) {\n        if (x < low) {\n            low = x;\n        }\n        if (x > high) {\n            high = x;\n        }\n        sum += x;\n    }\n    return {low, high, sum};\n}\n\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    auto [low, high, sum] = stats(v);\n    std::cout << \"min=\" << low << \" max=\" << high << \" sum=\" << sum << \"\\n\";\n}",
    "method": "Функция возвращает одно значение, но кортеж вмещает сразу три. Структурное связывание даёт им понятные имена, и std::get с номерами не нужен.",
    "tests": [
     {
      "input": "4\n3 -2 8 1",
      "expected": "min=-2 max=8 sum=10"
     },
     {
      "input": "1\n5",
      "expected": "min=5 max=5 sum=5"
     },
     {
      "input": "3\n-1 -7 -3",
      "expected": "min=-7 max=-1 sum=-11"
     }
    ]
   },
   {
    "q": "Проверьте, правильно ли расставлены скобки трёх видов: круглые, квадратные и фигурные. Каждая закрывающая скобка должна быть того же вида, что и последняя открытая.\n\n\nВходные данные:\nОт 1 до 100 непустых строк до конца ввода. В строке могут быть любые символы, проверять нужно только скобки.\n\n\nВыходные данные:\nДля каждой строки слово «верно» или номер символа с первой ошибкой, считая с 1. Если остались незакрытые скобки, выведите «не закрыто: K», где K — их количество.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <stack>\n#include <string>\n\nvoid check(const std::string& text) {\n    std::stack<char> open;\n    // пройдите по символам\n}\n\n\nint main() {\n    std::string line;\n    while (std::getline(std::cin, line)) {\n        check(line);\n    }\n}",
    "solution": "#include <iostream>\n#include <stack>\n#include <string>\n\nvoid check(const std::string& text) {\n    std::stack<char> open;\n    for (std::size_t i = 0; i < text.size(); i++) {\n        char c = text[i];\n        if (c == '(' || c == '[' || c == '{') {\n            open.push(c);\n        } else if (c == ')' || c == ']' || c == '}') {\n            char need = c == ')' ? '(' : (c == ']' ? '[' : '{');\n            if (open.empty() || open.top() != need) {\n                std::cout << i + 1 << \"\\n\";\n                return;\n            }\n            open.pop();\n        }\n    }\n    if (open.empty()) {\n        std::cout << \"верно\\n\";\n    } else {\n        std::cout << \"не закрыто: \" << open.size() << \"\\n\";\n    }\n}\n\n\nint main() {\n    std::string line;\n    while (std::getline(std::cin, line)) {\n        check(line);\n    }\n}",
    "method": "В стеке лежат открытые скобки, сверху — последняя. Ошибка бывает двух видов: стек пуст или сверху скобка другого вида. Порядок в условии важен: сначала empty, потом top, тогда для пустого стека top не вызовется.",
    "tests": [
     {
      "input": "a[i] = (b + {c});\n(]",
      "expected": "верно\n2"
     },
     {
      "input": "((x",
      "expected": "не закрыто: 2"
     },
     {
      "input": "no brackets\n)(",
      "expected": "верно\n1"
     }
    ]
   },
   {
    "q": "Чат хранит только последние k сообщений. Сделайте это с помощью std::deque.\n\n\nВходные данные:\nВ первой строке два целых числа: k (от 1 до 100) и количество команд n (от 1 до 1000). Дальше n команд, каждая на своей строке: «send слово» — пришло сообщение, «undo» — удалить самое новое, «show» — показать.\n\n\nВыходные данные:\nДля каждой команды show хранимые сообщения через пробел от старых к новым или слово «пусто». Команда undo для пустого чата ничего не делает.",
    "lang": "cpp",
    "starter": "#include <deque>\n#include <iostream>\n#include <string>\n\nint main() {\n    std::size_t k = 0;\n    int n = 0;\n    std::cin >> k >> n;\n    std::deque<std::string> chat;\n    // выполните команды\n}",
    "solution": "#include <deque>\n#include <iostream>\n#include <string>\n\nint main() {\n    std::size_t k = 0;\n    int n = 0;\n    std::cin >> k >> n;\n    std::deque<std::string> chat;\n    for (int i = 0; i < n; i++) {\n        std::string command;\n        std::cin >> command;\n        if (command == \"send\") {\n            std::string text;\n            std::cin >> text;\n            chat.push_back(text);\n            if (chat.size() > k) {\n                chat.pop_front();\n            }\n        } else if (command == \"undo\") {\n            if (!chat.empty()) {\n                chat.pop_back();\n            }\n        } else if (chat.empty()) {\n            std::cout << \"пусто\\n\";\n        } else {\n            for (std::size_t j = 0; j < chat.size(); j++) {\n                if (j > 0) {\n                    std::cout << \" \";\n                }\n                std::cout << chat[j];\n            }\n            std::cout << \"\\n\";\n        }\n    }\n}",
    "method": "Новые сообщения приходят в конец, лишние старые уходят из начала, а отмена убирает с конца. Нужны оба конца, поэтому подходит дек, а не стек или очередь. Индексы у него тоже есть.",
    "tests": [
     {
      "input": "2 6\nsend a\nsend b\nsend c\nshow\nundo\nshow",
      "expected": "b c\nb"
     },
     {
      "input": "3 2\nundo\nshow",
      "expected": "пусто"
     },
     {
      "input": "1 4\nsend x\nshow\nsend y\nshow",
      "expected": "x\ny"
     }
    ]
   },
   {
    "q": "Нужно связать несколько верёвок в одну. Чтобы связать две верёвки, тратится столько секунд, какова их общая длина. Найдите наименьшее общее время. Каждый раз выгодно брать две самые короткие верёвки.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100000), во второй n целых чисел через пробел — длины (от 1 до 1000).\n\n\nВыходные данные:\nОдно целое число — наименьшее время. Для одной верёвки это 0.",
    "lang": "cpp",
    "starter": "#include <functional>\n#include <iostream>\n#include <queue>\n#include <vector>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::priority_queue<long long, std::vector<long long>, std::greater<long long>> ropes;\n    // прочитайте длины и связывайте по две самые короткие\n}",
    "solution": "#include <functional>\n#include <iostream>\n#include <queue>\n#include <vector>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::priority_queue<long long, std::vector<long long>, std::greater<long long>> ropes;\n    for (int i = 0; i < n; i++) {\n        long long x = 0;\n        std::cin >> x;\n        ropes.push(x);\n    }\n    long long total = 0;\n    while (ropes.size() > 1) {\n        long long a = ropes.top();\n        ropes.pop();\n        long long b = ropes.top();\n        ropes.pop();\n        total += a + b;\n        ropes.push(a + b);\n    }\n    std::cout << total << \"\\n\";\n}",
    "method": "Каждый раз нужны две наименьшие длины, а новая верёвка возвращается к остальным. Куча с std::greater отдаёт наименьшее за O(log n), сортировать заново не нужно. Сумма может быть большой, поэтому long long.",
    "tests": [
     {
      "input": "4\n4 3 2 6",
      "expected": "29"
     },
     {
      "input": "1\n50",
      "expected": "0"
     },
     {
      "input": "3\n10 10 10",
      "expected": "50"
     }
    ]
   },
   {
    "q": "Приёмное отделение принимает сначала самых тяжёлых пациентов. При одинаковой тяжести раньше идёт тот, кто раньше пришёл. Опишите структуру Patient с оператором сравнения и используйте std::priority_queue.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000). Дальше n строк: «arrive имя тяжесть» (тяжесть от 1 до 10) или «call».\n\n\nВыходные данные:\nДля каждой команды call имя пациента или слово «никого». В последней строке «Ждут: K».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <queue>\n#include <string>\n\nstruct Patient {\n    std::string name;\n    int severity;\n    int number; // номер прихода\n\n    bool operator<(const Patient& other) const {\n        // true, если этот пациент должен идти позже, чем other\n        return false;\n    }\n};\n\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::priority_queue<Patient> patients;\n    // выполните команды\n}",
    "solution": "#include <iostream>\n#include <queue>\n#include <string>\n\nstruct Patient {\n    std::string name;\n    int severity;\n    int number; // номер прихода\n\n    bool operator<(const Patient& other) const {\n        if (severity != other.severity) {\n            return severity < other.severity;\n        }\n        return number > other.number;\n    }\n};\n\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::priority_queue<Patient> patients;\n    for (int i = 0; i < n; i++) {\n        std::string command;\n        std::cin >> command;\n        if (command == \"arrive\") {\n            Patient p;\n            std::cin >> p.name >> p.severity;\n            p.number = i;\n            patients.push(p);\n        } else if (patients.empty()) {\n            std::cout << \"никого\\n\";\n        } else {\n            std::cout << patients.top().name << \"\\n\";\n            patients.pop();\n        }\n    }\n    std::cout << \"Ждут: \" << patients.size() << \"\\n\";\n}",
    "method": "Куча первым отдаёт «наибольший» элемент. Меньше тот, у кого тяжесть ниже, а при равенстве — кто пришёл позже. Поэтому во втором сравнении знак перевёрнут. Сама очередь с приоритетом порядок прихода не помнит, и его хранит поле number.",
    "tests": [
     {
      "input": "7\narrive Ann 3\narrive Bob 9\narrive Eve 9\ncall\ncall\ncall\ncall",
      "expected": "Bob\nEve\nAnn\nникого\nЖдут: 0"
     },
     {
      "input": "3\narrive A 1\narrive B 2\ncall",
      "expected": "B\nЖдут: 1"
     },
     {
      "input": "1\ncall",
      "expected": "никого\nЖдут: 0"
     }
    ]
   },
   {
    "q": "Вычислите выражение в обратной польской записи. В ней знак стоит после чисел: «3 4 +» означает 3 + 4, а «3 4 + 2 *» — (3 + 4) * 2. Число кладут в стек, а знак забирает два верхних числа и кладёт результат.\n\n\nВходные данные:\nОдна строка: целые числа (от -1000 до 1000) и знаки +, -, * через пробел. Не больше 100 элементов, все промежуточные результаты помещаются в long long.\n\n\nВыходные данные:\nЗначение выражения или слово «ошибка», если знаку не хватает чисел или в конце в стеке не ровно одно число.",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <iostream>\n#include <stack>\n#include <string>\n\nint main() {\n    std::stack<long long> numbers;\n    std::string token;\n    while (std::cin >> token) {\n        if (token == \"+\" || token == \"-\" || token == \"*\") {\n            if (numbers.size() < 2) {\n                std::cout << \"ошибка\\n\";\n                return 0;\n            }\n            long long b = numbers.top();\n            numbers.pop();\n            long long a = numbers.top();\n            numbers.pop();\n            if (token == \"+\") {\n                numbers.push(a + b);\n            } else if (token == \"-\") {\n                numbers.push(a - b);\n            } else {\n                numbers.push(a * b);\n            }\n        } else {\n            numbers.push(std::stoll(token));\n        }\n    }\n    if (numbers.size() == 1) {\n        std::cout << numbers.top() << \"\\n\";\n    } else {\n        std::cout << \"ошибка\\n\";\n    }\n}",
    "method": "Сверху лежит второе число, под ним первое. Для вычитания этот порядок важен: сначала достаём b, потом a. Функция stoll работает как stoi, но возвращает long long. Размер стека проверяем до того, как брать числа.",
    "tests": [
     {
      "input": "3 4 + 2 *",
      "expected": "14"
     },
     {
      "input": "10 2 -3 * -",
      "expected": "16"
     },
     {
      "input": "5 +",
      "expected": "ошибка"
     }
    ]
   },
   {
    "q": "Напишите строку ввода с курсором. Символы хранятся в std::list, а курсор — это итератор. Он стоит перед символом, на который указывает. Вначале текст пуст.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 10000). Во второй n команд через пробел: маленькая латинская буква — вставить её перед курсором, < — курсор влево, > — курсор вправо, # — удалить символ слева от курсора. Если действие невозможно, команда ничего не делает.\n\n\nВыходные данные:\nОдна строка: итоговый текст, в котором место курсора показано знаком |.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <list>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::list<char> text;\n    auto cursor = text.end();\n    // выполните команды\n}",
    "solution": "#include <iostream>\n#include <list>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::list<char> text;\n    auto cursor = text.end();\n    for (int i = 0; i < n; i++) {\n        char c = ' ';\n        std::cin >> c;\n        if (c == '<') {\n            if (cursor != text.begin()) {\n                --cursor;\n            }\n        } else if (c == '>') {\n            if (cursor != text.end()) {\n                ++cursor;\n            }\n        } else if (c == '#') {\n            if (cursor != text.begin()) {\n                --cursor;\n                cursor = text.erase(cursor);\n            }\n        } else {\n            text.insert(cursor, c);\n        }\n    }\n    for (auto it = text.begin(); it != text.end(); ++it) {\n        if (it == cursor) {\n            std::cout << \"|\";\n        }\n        std::cout << *it;\n    }\n    if (cursor == text.end()) {\n        std::cout << \"|\";\n    }\n    std::cout << \"\\n\";\n}",
    "method": "Вставка и удаление у курсора не сдвигают остальные символы, поэтому список здесь уместен. Вставка идёт перед итератором, и курсор сам остаётся справа от новой буквы. После erase старый итератор негоден, берём тот, что вернул метод.",
    "tests": [
     {
      "input": "6\nc a t < < o",
      "expected": "co|at"
     },
     {
      "input": "5\na b # # #",
      "expected": "|"
     },
     {
      "input": "7\nx y < z > > #",
      "expected": "xz|"
     }
    ]
   },
   {
    "q": "Датчик присылает температуру. Для каждых k показаний подряд найдите наибольшее. Данных много, и просматривать каждое окно заново слишком долго. Держите в std::deque позиции показаний, которые ещё могут стать наибольшими: перед добавлением нового уберите с конца все, что не больше него.\n\n\nВходные данные:\nВ первой строке два целых числа n и k (n от 1 до 200000, k от 1 до n). Во второй n целых чисел через пробел (от -1000 до 1000).\n\n\nВыходные данные:\nОдна строка: n - k + 1 чисел через пробел — наибольшее в каждом окне слева направо.",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <deque>\n#include <iostream>\n#include <vector>\n\nint main() {\n    int n = 0, k = 0;\n    std::cin >> n >> k;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    std::deque<int> best;\n    for (int i = 0; i < n; i++) {\n        while (!best.empty() && v[best.back()] <= v[i]) {\n            best.pop_back();\n        }\n        best.push_back(i);\n        if (best.front() <= i - k) {\n            best.pop_front();\n        }\n        if (i >= k - 1) {\n            if (i >= k) {\n                std::cout << \" \";\n            }\n            std::cout << v[best.front()];\n        }\n    }\n    std::cout << \"\\n\";\n}",
    "method": "Если новое число не меньше прежнего, прежнее уже никогда не станет наибольшим: оно раньше покинет окно. Поэтому в деке значения убывают, а наибольшее всегда в начале. Из начала убираем позицию, которая вышла из окна. Каждая позиция добавляется и удаляется один раз, всего O(n).",
    "tests": [
     {
      "input": "6 3\n1 3 2 5 4 0",
      "expected": "3 5 5 5"
     },
     {
      "input": "4 1\n7 -2 7 1",
      "expected": "7 -2 7 1"
     },
     {
      "input": "5 2\n9 8 7 6 5",
      "expected": "9 8 7 6"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "В стек положили 1, потом 2, потом 3. Что вернёт top()?",
    "o": [
     "1",
     "3",
     "2",
     "Все три числа"
    ],
    "a": 1,
    "e": "Сверху лежит последний добавленный элемент."
   },
   {
    "q": "Что делает метод pop() у std::stack?",
    "o": [
     "Возвращает верхний элемент и убирает его",
     "Убирает верхний элемент и ничего не возвращает",
     "Показывает верхний элемент, не убирая",
     "Удаляет все элементы стека"
    ],
    "a": 1,
    "e": "Чтобы взять значение, сначала читают top(), затем вызывают pop()."
   },
   {
    "q": "Какой контейнер подходит для заданий «кто раньше пришёл, того раньше обслужили»?",
    "o": [
     "std::stack",
     "std::queue",
     "std::priority_queue",
     "std::set"
    ],
    "a": 1,
    "e": "Очередь отдаёт элементы в порядке добавления."
   },
   {
    "q": "В std::priority_queue<int> положили 4, 10, 7. Что вернёт top()?",
    "o": [
     "10, он наибольший",
     "4, он добавлен первым",
     "7, он добавлен последним",
     "7, он средний"
    ],
    "a": 0,
    "e": "По умолчанию первым выходит наибольший элемент, порядок добавления не важен."
   },
   {
    "q": "Как получить кучу, которая отдаёт наименьший элемент?",
    "o": [
     "Вызвать у неё метод reverse()",
     "Взять std::priority_queue<int, min>",
     "Добавлять элементы методом push_front",
     "Указать std::vector и std::greater в типе"
    ],
    "a": 3,
    "e": "Полная запись: std::priority_queue<int, std::vector<int>, std::greater<int>>."
   },
   {
    "q": "Чем std::deque лучше вектора?",
    "o": [
     "Быстро добавляет элементы в начало",
     "Занимает меньше памяти",
     "Сам сортирует элементы",
     "Не имеет индексов"
    ],
    "a": 0,
    "e": "Вставка в начало вектора требует сдвинуть всё, а у дека push_front выполняется за O(1)."
   },
   {
    "q": "Почему нельзя написать myList[3] для std::list?",
    "o": [
     "Индексы списка начинаются с единицы",
     "Список хранит только строки",
     "Элементы лежат не подряд, по номеру их не найти",
     "Нужен метод at вместо скобок"
    ],
    "a": 2,
    "e": "До нужного места приходится идти по связям, поэтому индексов у списка нет."
   },
   {
    "q": "Чему равно сравнение std::pair<int,int>{1, 9} < std::pair<int,int>{2, 0}?",
    "o": [
     "false, потому что 9 больше 0",
     "true, потому что 1 меньше 2",
     "false, потому что сумма больше",
     "Такие пары сравнить нельзя"
    ],
    "a": 1,
    "e": "Сначала сравниваются поля first, и только при равенстве — second."
   },
   {
    "q": "Стек пуст. Что произойдёт при вызове top()?",
    "o": [
     "Вернётся ноль",
     "Вернётся пустой optional",
     "Неопределённое поведение",
     "Всегда будет исключение std::out_of_range"
    ],
    "a": 2,
    "e": "Проверок нет, поэтому перед top и pop нужен empty()."
   },
   {
    "q": "Что вернёт erase(it) у std::list?",
    "o": [
     "Итератор на следующий элемент",
     "Удалённое значение",
     "Новый размер списка",
     "Ничего"
    ],
    "a": 0,
    "e": "Старый итератор после удаления негоден, и работу продолжают с возвращённого."
   }
  ]
 },
 {
  "id": "cpp-4-4",
  "body": "## Зачем нужны готовые алгоритмы\nСортировка, поиск, подсчёт, сумма нужны почти в каждой программе. Можно писать циклы, но в библиотеках `<algorithm>` и `<numeric>` всё это уже есть. Они быстрые, проверенные, а имя сразу объясняет, что происходит.\n\nОдна и та же функция `std::sort` сортирует и вектор, и `std::array`, и дек. Как ей это удаётся? Она не знает о контейнере, она работает с **итераторами**.\n\n## Итераторы begin и end\n**Итератор** — это указатель на место в контейнере. Вы встречали его в словаре и списке. Главные действия:\n- `*it` — значение на этом месте;\n- `++it` — перейти к следующему;\n- `it1 == it2` — сравнить места.\n\n`begin()` указывает на первый элемент, `end()` — на границу **после последнего**. Разыменовывать `end()` нельзя.\n```cpp\nstd::vector<int> v = {10, 20, 30};\nfor (auto it = v.begin(); it != v.end(); ++it) {\n    std::cout << *it << \" \";\n}\nstd::cout << \"\\n\"; // 10 20 30\nauto it = v.begin();\n*it = 11;                          // меняем элемент\nstd::cout << v[0] << \"\\n\";         // 11\nstd::cout << *(v.begin() + 2) << \"\\n\"; // 30\nstd::cout << v.end() - v.begin() << \"\\n\"; // 3\n```\nИтераторы вектора, дека и массива умеют прыгать: `it + 2`. Их можно вычитать и получать расстояние. Итераторы списка, словаря и множества ходят только по одному шагу.\n\nАлгоритмам дают два итератора: начало и конец участка. Конец **не входит**. Поэтому `v.begin(), v.end()` — это весь вектор, а `v.begin(), v.begin() + 3` — первые три элемента.\n\n## std::sort и компаратор\n```cpp\nstd::vector<int> v = {5, 2, 9, 1};\nstd::sort(v.begin(), v.end());\nstd::cout << v[0] << \" \" << v[3] << \"\\n\"; // 1 9\nstd::sort(v.begin(), v.end(), std::greater<int>());\nstd::cout << v[0] << \" \" << v[3] << \"\\n\"; // 9 1\n```\nБез третьего аргумента сортировка идёт по возрастанию. Готовое правило `std::greater` из `<functional>` переворачивает порядок. Сложность — O(n log n).\n\nДля своего правила нужен **компаратор** — функция, которая отвечает на вопрос «должен ли a стоять раньше b?». В алгоритм передают её имя **без скобок**: мы не вызываем функцию, а отдаём её алгоритму.\n```cpp\n#include <algorithm>\n#include <iostream>\n#include <string>\n#include <vector>\n\nstruct Student {\n    std::string name;\n    int score;\n};\n\nbool byScore(const Student& a, const Student& b) {\n    if (a.score != b.score) {\n        return a.score > b.score; // больше баллов — раньше\n    }\n    return a.name < b.name;       // при равенстве по алфавиту\n}\n\nint main() {\n    std::vector<Student> group = {{\"Вера\", 80}, {\"Борис\", 95}, {\"Анна\", 80}};\n    std::sort(group.begin(), group.end(), byScore);\n    for (const Student& s : group) {\n        std::cout << s.name << \" \" << s.score << \"\\n\";\n    }\n}\n// Борис 95\n// Анна 80\n// Вера 80\n```\nКомпаратор обязан быть **строгим**: для равных элементов возвращать `false`. Знак `<=` или `>=` в нём — неопределённое поведение, программа может упасть.\n\n`std::sort` не обещает сохранить порядок равных элементов. Если он важен, возьмите `std::stable_sort`, вызов такой же.\n\n> Список сортируют его собственным методом: `myList.sort()`. Итераторы списка не умеют прыгать, и `std::sort` для них не соберётся.\n\n## std::find и std::count\n`std::find` ищет первое равное значение и возвращает итератор. Если не нашёл, вернёт конец участка:\n```cpp\nstd::vector<int> v = {4, 7, 1, 7};\nauto it = std::find(v.begin(), v.end(), 7);\nif (it != v.end()) {\n    std::cout << \"индекс \" << it - v.begin() << \"\\n\"; // индекс 1\n}\nstd::cout << std::count(v.begin(), v.end(), 7) << \"\\n\"; // 2\n```\nЕсли искать нужно не по значению, а по условию, есть варианты с `_if`. Им передают функцию, которая для элемента возвращает `bool`. Это **предикат**:\n```cpp\n#include <algorithm>\n#include <iostream>\n#include <vector>\n\nbool isNegative(int x) {\n    return x < 0;\n}\n\nint main() {\n    std::vector<int> v = {4, -7, 1, -2};\n    auto it = std::find_if(v.begin(), v.end(), isNegative);\n    std::cout << *it << \"\\n\"; // -7\n    std::cout << std::count_if(v.begin(), v.end(), isNegative) << \"\\n\"; // 2\n    std::cout << std::any_of(v.begin(), v.end(), isNegative) << \"\\n\";   // 1\n    std::cout << std::all_of(v.begin(), v.end(), isNegative) << \"\\n\";   // 0\n}\n```\n`std::any_of` спрашивает «есть ли хоть один?», `std::all_of` — «все ли?».\n\nЕщё два полезных алгоритма: `std::max_element` и `std::min_element` возвращают итератор на наибольший и наименьший элемент. Само значение даёт звёздочка: `*std::max_element(v.begin(), v.end())`.\n\nДля `std::map` и `std::set` используйте их собственный метод `find`: он намного быстрее.\n\n## std::accumulate\n`std::accumulate` из `<numeric>` складывает элементы. Третий аргумент — начальное значение:\n```cpp\nstd::vector<int> v = {1, 2, 3, 4};\nstd::cout << std::accumulate(v.begin(), v.end(), 0) << \"\\n\"; // 10\nstd::vector<double> prices = {1.5, 2.5, 0.75};\nstd::cout << std::accumulate(prices.begin(), prices.end(), 0.0) << \"\\n\"; // 4.75\nstd::cout << std::accumulate(prices.begin(), prices.end(), 0) << \"\\n\";   // 3\n```\nПочему в последней строке 3? Тип суммы берётся **из начального значения**. Ноль без точки — это `int`, и после каждого сложения дробная часть отбрасывалась. Для дробных пишите `0.0`, для больших целых сумм — `0LL`, это ноль типа `long long`.\n\nЧетвёртым аргументом можно дать функцию, которая объединяет накопленное со следующим элементом:\n```cpp\n#include <iostream>\n#include <numeric>\n#include <vector>\n\nint multiply(int total, int x) {\n    return total * x;\n}\n\nint main() {\n    std::vector<int> v = {2, 3, 7};\n    std::cout << std::accumulate(v.begin(), v.end(), 1, multiply) << \"\\n\"; // 42\n}\n```\n\n## std::transform\n`std::transform` применяет функцию к каждому элементу и складывает результаты в указанное место. Место задаёт третий аргумент:\n```cpp\n#include <algorithm>\n#include <iostream>\n#include <iterator>\n#include <string>\n#include <vector>\n\nint addTax(int price) {\n    return price + price / 10;\n}\n\nint lengthOf(const std::string& s) {\n    return static_cast<int>(s.size());\n}\n\nint main() {\n    std::vector<int> prices = {100, 250};\n    std::transform(prices.begin(), prices.end(), prices.begin(), addTax);\n    std::cout << prices[0] << \" \" << prices[1] << \"\\n\"; // 110 275\n\n    std::vector<std::string> words = {\"cat\", \"horse\"};\n    std::vector<int> sizes;\n    std::transform(words.begin(), words.end(), std::back_inserter(sizes), lengthOf);\n    std::cout << sizes[0] << \" \" << sizes[1] << \"\\n\"; // 3 5\n}\n```\nСначала результат пишется поверх исходных данных. Во втором случае вектор `sizes` пуст, и писать в `sizes.begin()` нельзя: алгоритм **не создаёт** элементы. Функция `std::back_inserter` из `<iterator>` даёт особый итератор, который вызывает `push_back`.\n\n## Удаление элементов и std::erase_if\nС C++20 удалить всё лишнее можно одной командой. Она сама меняет размер и возвращает количество удалённых:\n```cpp\n#include <iostream>\n#include <vector>\n\nbool isZero(int x) {\n    return x == 0;\n}\n\nint main() {\n    std::vector<int> v = {0, 5, 0, 3, 8, 3};\n    std::cout << std::erase_if(v, isZero) << \"\\n\"; // 2\n    std::erase(v, 3);                              // удалить все тройки\n    for (int x : v) {\n        std::cout << x << \" \";\n    }\n    std::cout << \"\\n\"; // 5 8\n}\n```\n`std::erase` удаляет по значению, `std::erase_if` — по условию. Вторая работает и со словарями, и с множествами.\n\nВ старом коде встретится `v.erase(std::remove(v.begin(), v.end(), 3), v.end());`. Функция `std::remove` только сдвигает нужные элементы к началу, а хвост удаляют отдельно.\n\nЧтобы удалить один элемент по месту, есть метод `v.erase(v.begin() + i)`.\n\n## Инвалидация итераторов\nИтератор указывает на конкретное место в памяти. Если контейнер изменился, место может исчезнуть, и итератор становится **негодным**. Пользоваться им дальше — неопределённое поведение.\n```text\nstd::vector<int> v = {1, 2, 3};\nauto it = v.begin();\nv.push_back(4);          // вектор мог переехать в другую память\nstd::cout << *it;        // ОШИБКА: неопределённое поведение\n\nfor (int x : v) {\n    if (x == 2) v.push_back(5);   // ОШИБКА: меняем вектор внутри цикла\n}\n```\nЗапомните правила:\n- у вектора `push_back` и `insert` могут испортить **все** итераторы, ссылки и указатели на элементы;\n- `erase` у вектора портит итераторы от места удаления и до конца;\n- у `std::map`, `std::set` и `std::list` портится только итератор на удалённый элемент.\n\nЕсли удалять нужно в цикле, берите итератор, который вернул `erase`, он указывает на следующий элемент:\n```cpp\nstd::map<std::string, int> stock = {{\"чай\", 0}, {\"сок\", 4}, {\"мёд\", 0}};\nfor (auto it = stock.begin(); it != stock.end();) {\n    if (it->second == 0) {\n        it = stock.erase(it); // уже на следующем\n    } else {\n        ++it;\n    }\n}\nstd::cout << stock.size() << \"\\n\"; // 1\n```\n\n## lower_bound\nЕсли данные **отсортированы**, искать можно гораздо быстрее. Смотрим в середину и сразу отбрасываем половину. Это **двоичный поиск**, O(log n).\n\n`std::lower_bound` возвращает итератор на первый элемент, который **не меньше** заданного. `std::upper_bound` — на первый, который **строго больше**:\n```cpp\nstd::vector<int> v = {10, 20, 20, 30, 50};\nauto low = std::lower_bound(v.begin(), v.end(), 20);\nauto high = std::upper_bound(v.begin(), v.end(), 20);\nstd::cout << low - v.begin() << \"\\n\";  // 1\nstd::cout << high - v.begin() << \"\\n\"; // 3\nstd::cout << high - low << \"\\n\";       // 2\nstd::cout << std::binary_search(v.begin(), v.end(), 30) << \"\\n\"; // 1\n```\nРазница между ними — количество равных элементов. Если все элементы меньше, вернётся `end()`. `std::binary_search` говорит только «есть или нет».\n\nНа неотсортированных данных ответ будет неверным.\n\n## Итоги\n- Алгоритму передают участок: начало и конец, конец не входит.\n- `std::sort` принимает компаратор со строгим сравнением.\n- `find` возвращает итератор, его сравнивают с `end()`.\n- Тип суммы в `accumulate` задаёт начальное значение.\n- `transform` не создаёт элементы, для пустого вектора нужен `std::back_inserter`.\n- Удаляйте через `std::erase_if`, а после изменения контейнера не используйте старые итераторы.\n- `lower_bound` работает только с отсортированными данными.",
  "tasks": [
   {
    "q": "Выведите числа по возрастанию, а затем по убыванию. Используйте std::sort.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000), во второй n целых чисел через пробел (от -1000 до 1000).\n\n\nВыходные данные:\nДве строки: числа по возрастанию и числа по убыванию через пробел.",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <functional>\n#include <iostream>\n#include <vector>\n\nvoid show(const std::vector<int>& v) {\n    for (std::size_t i = 0; i < v.size(); i++) {\n        if (i > 0) {\n            std::cout << \" \";\n        }\n        std::cout << v[i];\n    }\n    std::cout << \"\\n\";\n}\n\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    // отсортируйте и выведите дважды\n}",
    "solution": "#include <algorithm>\n#include <functional>\n#include <iostream>\n#include <vector>\n\nvoid show(const std::vector<int>& v) {\n    for (std::size_t i = 0; i < v.size(); i++) {\n        if (i > 0) {\n            std::cout << \" \";\n        }\n        std::cout << v[i];\n    }\n    std::cout << \"\\n\";\n}\n\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    std::sort(v.begin(), v.end());\n    show(v);\n    std::sort(v.begin(), v.end(), std::greater<int>());\n    show(v);\n}",
    "method": "Без третьего аргумента порядок возрастающий. Готовое правило std::greater переворачивает сравнение. Сортировка меняет сам вектор, копия не создаётся.",
    "tests": [
     {
      "input": "5\n3 1 4 1 5",
      "expected": "1 1 3 4 5\n5 4 3 1 1"
     },
     {
      "input": "1\n7",
      "expected": "7\n7"
     },
     {
      "input": "3\n0 -5 2",
      "expected": "-5 0 2\n2 0 -5"
     }
    ]
   },
   {
    "q": "Найдите число в списке: сколько раз оно встречается и на каком месте стоит впервые. Используйте std::count и std::find.\n\n\nВходные данные:\nВ первой строке два целых числа: количество n (от 1 до 1000) и искомое число x. Во второй n целых чисел через пробел. Все числа от -1000 до 1000.\n\n\nВыходные данные:\nДве строки: «Сколько: K» и «Первое место: P», места считаются с 1. Если числа нет, вторая строка «Первое место: нет».",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <iostream>\n#include <vector>\n\nint main() {\n    int n = 0, x = 0;\n    std::cin >> n >> x;\n    std::vector<int> v(n);\n    for (int& item : v) {\n        std::cin >> item;\n    }\n    // найдите количество и первое место\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <vector>\n\nint main() {\n    int n = 0, x = 0;\n    std::cin >> n >> x;\n    std::vector<int> v(n);\n    for (int& item : v) {\n        std::cin >> item;\n    }\n    std::cout << \"Сколько: \" << std::count(v.begin(), v.end(), x) << \"\\n\";\n    auto it = std::find(v.begin(), v.end(), x);\n    if (it == v.end()) {\n        std::cout << \"Первое место: нет\\n\";\n    } else {\n        std::cout << \"Первое место: \" << it - v.begin() + 1 << \"\\n\";\n    }\n}",
    "method": "Алгоритм find возвращает итератор. Сначала сравниваем его с end(), и только потом считаем расстояние от начала. Для людей прибавляем единицу.",
    "tests": [
     {
      "input": "5 7\n1 7 3 7 7",
      "expected": "Сколько: 3\nПервое место: 2"
     },
     {
      "input": "3 9\n1 2 3",
      "expected": "Сколько: 0\nПервое место: нет"
     },
     {
      "input": "1 4\n4",
      "expected": "Сколько: 1\nПервое место: 1"
     }
    ]
   },
   {
    "q": "Составьте таблицу результатов соревнований. Выше стоит тот, у кого больше очков. При равных очках выше тот, у кого меньше штрафов, а при равных штрафах — по алфавиту.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000). Дальше n строк: имя, очки и штрафы (целые от 0 до 1000) через пробел. Имена из латинских букв не повторяются.\n\n\nВыходные данные:\nn строк вида «место. имя очки штрафы».",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <iostream>\n#include <string>\n#include <vector>\n\nstruct Player {\n    std::string name;\n    int points = 0;\n    int fines = 0;\n};\n\nbool isHigher(const Player& a, const Player& b) {\n    // должен ли a стоять раньше b?\n    return false;\n}\n\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<Player> players(n);\n    // прочитайте, отсортируйте, выведите\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <string>\n#include <vector>\n\nstruct Player {\n    std::string name;\n    int points = 0;\n    int fines = 0;\n};\n\nbool isHigher(const Player& a, const Player& b) {\n    if (a.points != b.points) {\n        return a.points > b.points;\n    }\n    if (a.fines != b.fines) {\n        return a.fines < b.fines;\n    }\n    return a.name < b.name;\n}\n\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<Player> players(n);\n    for (Player& p : players) {\n        std::cin >> p.name >> p.points >> p.fines;\n    }\n    std::sort(players.begin(), players.end(), isHigher);\n    int place = 1;\n    for (const Player& p : players) {\n        std::cout << place << \". \" << p.name << \" \" << p.points << \" \" << p.fines << \"\\n\";\n        place++;\n    }\n}",
    "method": "Компаратор проверяет правила по очереди: следующее нужно, только если по предыдущему равенство. Знаки строгие, для одинаковых элементов функция вернёт false, как требует std::sort.",
    "tests": [
     {
      "input": "4\nBob 10 2\nAnn 10 2\nEve 12 9\nDan 10 0",
      "expected": "1. Eve 12 9\n2. Dan 10 0\n3. Ann 10 2\n4. Bob 10 2"
     },
     {
      "input": "1\nSolo 0 0",
      "expected": "1. Solo 0 0"
     },
     {
      "input": "2\na 1 5\nb 2 5",
      "expected": "1. b 2 5\n2. a 1 5"
     }
    ]
   },
   {
    "q": "Программа считает сумму чека и среднюю цену, но теряет копейки. Найдите ошибку и исправьте её.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000), во второй n дробных чисел через пробел — цены (от 0.01 до 10000).\n\n\nВыходные данные:\nДве строки: «Сумма: S» и «Средняя: A», числа с двумя знаками после точки.",
    "lang": "cpp",
    "starter": "#include <iomanip>\n#include <iostream>\n#include <numeric>\n#include <vector>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<double> prices(n);\n    for (double& p : prices) {\n        std::cin >> p;\n    }\n    double sum = std::accumulate(prices.begin(), prices.end(), 0);\n    std::cout << std::fixed << std::setprecision(2);\n    std::cout << \"Сумма: \" << sum << \"\\n\";\n    std::cout << \"Средняя: \" << sum / n << \"\\n\";\n}",
    "solution": "#include <iomanip>\n#include <iostream>\n#include <numeric>\n#include <vector>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<double> prices(n);\n    for (double& p : prices) {\n        std::cin >> p;\n    }\n    double sum = std::accumulate(prices.begin(), prices.end(), 0.0);\n    std::cout << std::fixed << std::setprecision(2);\n    std::cout << \"Сумма: \" << sum << \"\\n\";\n    std::cout << \"Средняя: \" << sum / n << \"\\n\";\n}",
    "method": "Тип суммы берётся из начального значения, а не из элементов и не из переменной sum. С нулём без точки дробная часть отбрасывалась на каждом шаге. Достаточно написать 0.0.",
    "tests": [
     {
      "input": "3\n1.50 2.75 0.80",
      "expected": "Сумма: 5.05\nСредняя: 1.68"
     },
     {
      "input": "2\n10 20",
      "expected": "Сумма: 30.00\nСредняя: 15.00"
     },
     {
      "input": "4\n0.25 0.25 0.25 0.25",
      "expected": "Сумма: 1.00\nСредняя: 0.25"
     }
    ]
   },
   {
    "q": "Зашифруйте слова шифром Цезаря: каждая буква заменяется следующей по алфавиту, а z превращается в a. Саму замену символа вынесите в функцию и примените её алгоритмом std::transform к каждому слову. Затем вторым вызовом transform соберите вектор из длин слов.\n\n\nВходные данные:\nОт 1 до 100 слов из маленьких латинских букв через пробел до конца ввода.\n\n\nВыходные данные:\nДве строки: зашифрованные слова через пробел и их длины через пробел.",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <iostream>\n#include <iterator>\n#include <string>\n#include <vector>\n\nchar nextLetter(char c) {\n    return c;\n}\n\nstd::size_t lengthOf(const std::string& s) {\n    return s.size();\n}\n\n\nint main() {\n    std::vector<std::string> words;\n    std::string word;\n    while (std::cin >> word) {\n        words.push_back(word);\n    }\n    std::vector<std::size_t> sizes;\n    // примените transform к буквам каждого слова, затем соберите длины\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <iterator>\n#include <string>\n#include <vector>\n\nchar nextLetter(char c) {\n    return c == 'z' ? 'a' : c + 1;\n}\n\nstd::size_t lengthOf(const std::string& s) {\n    return s.size();\n}\n\n\nint main() {\n    std::vector<std::string> words;\n    std::string word;\n    while (std::cin >> word) {\n        words.push_back(word);\n    }\n    for (std::string& w : words) {\n        std::transform(w.begin(), w.end(), w.begin(), nextLetter);\n    }\n    std::vector<std::size_t> sizes;\n    std::transform(words.begin(), words.end(), std::back_inserter(sizes), lengthOf);\n    for (std::size_t i = 0; i < words.size(); i++) {\n        std::cout << (i > 0 ? \" \" : \"\") << words[i];\n    }\n    std::cout << \"\\n\";\n    for (std::size_t i = 0; i < sizes.size(); i++) {\n        std::cout << (i > 0 ? \" \" : \"\") << sizes[i];\n    }\n    std::cout << \"\\n\";\n}",
    "method": "У строки тоже есть begin и end, поэтому алгоритмы работают с её символами. Буквы меняем на месте, а длины кладём в пустой вектор через std::back_inserter: сам transform элементы не создаёт. Цикл по словам идёт по ссылке, иначе изменились бы копии.",
    "tests": [
     {
      "input": "abc xyz",
      "expected": "bcd yza\n3 3"
     },
     {
      "input": "hello",
      "expected": "ifmmp\n5"
     },
     {
      "input": "a zz bob",
      "expected": "b aa cpc\n1 2 3"
     }
    ]
   },
   {
    "q": "Очистите список отзывов. Удалите слишком короткие слова (короче 3 букв) и слова, записанные целиком большими буквами. Используйте std::erase_if два раза.\n\n\nВходные данные:\nОт 1 до 1000 слов из латинских букв через пробел до конца ввода.\n\n\nВыходные данные:\nТри строки: «Коротких: A», «Крик: B» — сколько удалено на первом и на втором шаге, затем оставшиеся слова через пробел или «пусто».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <vector>\n\nbool isShort(const std::string& s) {\n    return false;\n}\n\nbool isShout(const std::string& s) {\n    return false;\n}\n\n\nint main() {\n    std::vector<std::string> words;\n    std::string word;\n    while (std::cin >> word) {\n        words.push_back(word);\n    }\n    // удалите лишнее и выведите результат\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <string>\n#include <vector>\n\nbool isBig(char c) {\n    return c >= 'A' && c <= 'Z';\n}\n\nbool isShort(const std::string& s) {\n    return s.size() < 3;\n}\n\nbool isShout(const std::string& s) {\n    return std::all_of(s.begin(), s.end(), isBig);\n}\n\n\nint main() {\n    std::vector<std::string> words;\n    std::string word;\n    while (std::cin >> word) {\n        words.push_back(word);\n    }\n    std::cout << \"Коротких: \" << std::erase_if(words, isShort) << \"\\n\";\n    std::cout << \"Крик: \" << std::erase_if(words, isShout) << \"\\n\";\n    if (words.empty()) {\n        std::cout << \"пусто\";\n    }\n    for (std::size_t i = 0; i < words.size(); i++) {\n        std::cout << (i > 0 ? \" \" : \"\") << words[i];\n    }\n    std::cout << \"\\n\";\n}",
    "method": "Функция std::erase_if сразу возвращает количество удалённых, считать отдельно не нужно. Предикат для «крика» сам построен на алгоритме all_of: все ли символы большие.",
    "tests": [
     {
      "input": "This is GREAT phone BUY it NOW",
      "expected": "Коротких: 2\nКрик: 3\nThis phone"
     },
     {
      "input": "OK NO",
      "expected": "Коротких: 2\nКрик: 0\nпусто"
     },
     {
      "input": "Good Nice",
      "expected": "Коротких: 0\nКрик: 0\nGood Nice"
     }
    ]
   },
   {
    "q": "Программа должна удалить из вектора все отрицательные числа, но пропускает некоторые из них. Исправьте цикл. Функцию std::erase_if здесь не используйте: потренируйтесь удалять по итератору.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000), во второй n целых чисел через пробел (от -1000 до 1000).\n\n\nВыходные данные:\nОставшиеся числа через пробел в исходном порядке или слово «пусто».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <vector>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    for (std::size_t i = 0; i < v.size(); i++) {\n        if (v[i] < 0) {\n            v.erase(v.begin() + i);\n        }\n    }\n    if (v.empty()) {\n        std::cout << \"пусто\";\n    }\n    for (std::size_t i = 0; i < v.size(); i++) {\n        std::cout << (i > 0 ? \" \" : \"\") << v[i];\n    }\n    std::cout << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <vector>\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    for (auto it = v.begin(); it != v.end();) {\n        if (*it < 0) {\n            it = v.erase(it);\n        } else {\n            ++it;\n        }\n    }\n    if (v.empty()) {\n        std::cout << \"пусто\";\n    }\n    for (std::size_t i = 0; i < v.size(); i++) {\n        std::cout << (i > 0 ? \" \" : \"\") << v[i];\n    }\n    std::cout << \"\\n\";\n}",
    "method": "После удаления следующий элемент встаёт на освободившееся место. Если тут же сделать шаг вперёд, он останется без проверки: так терялось второе из двух отрицательных подряд. Поэтому шаг делаем, только когда ничего не удалили, а после erase берём возвращённый итератор.",
    "tests": [
     {
      "input": "6\n1 -2 -3 4 -5 6",
      "expected": "1 4 6"
     },
     {
      "input": "3\n-1 -1 -1",
      "expected": "пусто"
     },
     {
      "input": "2\n0 5",
      "expected": "0 5"
     }
    ]
   },
   {
    "q": "Магазин хранит цены всех товаров и отвечает на вопросы: сколько товаров стоит от a до b включительно? Вопросов много, поэтому отсортируйте цены один раз и отвечайте двоичным поиском.\n\n\nВходные данные:\nВ первой строке два целых числа: количество цен n и вопросов q (от 1 до 100000). Во второй n целых чисел через пробел (от 1 до 1000000000). Дальше q строк, в каждой два числа a и b (от 1 до 1000000000, a не больше b).\n\n\nВыходные данные:\nДля каждого вопроса количество товаров на отдельной строке.",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <iostream>\n#include <vector>\n\nint main() {\n    int n = 0, q = 0;\n    std::cin >> n >> q;\n    std::vector<int> prices(n);\n    for (int& p : prices) {\n        std::cin >> p;\n    }\n    // отсортируйте цены и ответьте на вопросы\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <vector>\n\nint main() {\n    int n = 0, q = 0;\n    std::cin >> n >> q;\n    std::vector<int> prices(n);\n    for (int& p : prices) {\n        std::cin >> p;\n    }\n    std::sort(prices.begin(), prices.end());\n    for (int i = 0; i < q; i++) {\n        int a = 0, b = 0;\n        std::cin >> a >> b;\n        auto low = std::lower_bound(prices.begin(), prices.end(), a);\n        auto high = std::upper_bound(prices.begin(), prices.end(), b);\n        std::cout << high - low << \"\\n\";\n    }\n}",
    "method": "Первый подходящий товар — первый не меньше a, это lower_bound. Граница справа — первый строго больше b, это upper_bound. Разность итераторов и есть количество. Каждый вопрос стоит O(log n) вместо полного просмотра.",
    "tests": [
     {
      "input": "5 3\n30 10 20 20 50\n10 20\n21 29\n1 100",
      "expected": "3\n0\n5"
     },
     {
      "input": "1 2\n7\n7 7\n8 9",
      "expected": "1\n0"
     },
     {
      "input": "4 1\n5 5 5 5\n5 5",
      "expected": "4"
     }
    ]
   },
   {
    "q": "Найдите k самых частых слов в тексте. Посчитайте слова в std::map, переложите пары в вектор и отсортируйте их.\n\n\nВходные данные:\nВ первой строке целое число k (от 1 до 100). Дальше до конца ввода слова из маленьких латинских букв через пробел, от 1 до 10000.\n\n\nВыходные данные:\nНе больше k строк вида «слово количество», от частых к редким. При равном количестве слова идут по алфавиту.",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <iostream>\n#include <map>\n#include <string>\n#include <utility>\n#include <vector>\n\nbool isMoreFrequent(const std::pair<std::string, int>& a, const std::pair<std::string, int>& b) {\n    return false;\n}\n\n\nint main() {\n    std::size_t k = 0;\n    std::cin >> k;\n    std::map<std::string, int> counts;\n    // посчитайте, переложите в вектор, отсортируйте, выведите\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <map>\n#include <string>\n#include <utility>\n#include <vector>\n\nbool isMoreFrequent(const std::pair<std::string, int>& a, const std::pair<std::string, int>& b) {\n    if (a.second != b.second) {\n        return a.second > b.second;\n    }\n    return a.first < b.first;\n}\n\n\nint main() {\n    std::size_t k = 0;\n    std::cin >> k;\n    std::map<std::string, int> counts;\n    std::string word;\n    while (std::cin >> word) {\n        counts[word]++;\n    }\n    std::vector<std::pair<std::string, int>> items;\n    for (const auto& item : counts) {\n        items.push_back(item);\n    }\n    std::sort(items.begin(), items.end(), isMoreFrequent);\n    for (std::size_t i = 0; i < items.size() && i < k; i++) {\n        std::cout << items[i].first << \" \" << items[i].second << \"\\n\";\n    }\n}",
    "method": "Словарь всегда упорядочен по ключу, пересортировать его по значению нельзя. Поэтому пары копируем в вектор и сортируем уже его. Слов может быть меньше k, это проверяет условие цикла.",
    "tests": [
     {
      "input": "2\nb a c a b a",
      "expected": "a 3\nb 2"
     },
     {
      "input": "5\none two one",
      "expected": "one 2\ntwo 1"
     },
     {
      "input": "1\nz y x",
      "expected": "x 1"
     }
    ]
   },
   {
    "q": "В переговорной проходят встречи, некоторые пересекаются. Найдите промежутки, когда комната занята: объедините встречи, которые пересекаются или касаются краями.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100000). Дальше n строк: начало и конец встречи в минутах (целые от 0 до 1000000, начало меньше конца).\n\n\nВыходные данные:\nПромежутки по возрастанию, каждый на своей строке в виде «начало-конец». В последней строке «Всего занято: T» — сумма их длин.",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <vector>\n\nstruct Meeting {\n    int from = 0;\n    int to = 0;\n};\n\nbool startsEarlier(const Meeting& a, const Meeting& b) {\n    return a.from < b.from;\n}\n\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    std::vector<Meeting> meetings(n);\n    for (Meeting& m : meetings) {\n        std::cin >> m.from >> m.to;\n    }\n    std::sort(meetings.begin(), meetings.end(), startsEarlier);\n    std::vector<Meeting> busy;\n    for (const Meeting& m : meetings) {\n        if (!busy.empty() && m.from <= busy.back().to) {\n            if (m.to > busy.back().to) {\n                busy.back().to = m.to;\n            }\n        } else {\n            busy.push_back(m);\n        }\n    }\n    int total = 0;\n    for (const Meeting& m : busy) {\n        std::cout << m.from << \"-\" << m.to << \"\\n\";\n        total += m.to - m.from;\n    }\n    std::cout << \"Всего занято: \" << total << \"\\n\";\n}",
    "method": "После сортировки по началу встречу нужно сравнивать только с последним промежутком. Если она начинается не позже его конца, промежуток растягивается, иначе начинается новый. Конец меняем только на больший: короткая встреча внутри длинной не должна его уменьшить.",
    "tests": [
     {
      "input": "4\n60 90\n10 30\n20 45\n45 50",
      "expected": "10-50\n60-90\nВсего занято: 70"
     },
     {
      "input": "2\n0 100\n10 20",
      "expected": "0-100\nВсего занято: 100"
     },
     {
      "input": "1\n5 6",
      "expected": "5-6\nВсего занято: 1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "На что указывает v.end()?",
    "o": [
     "На последний элемент",
     "На место после последнего элемента",
     "На первый элемент",
     "На пустой элемент внутри вектора"
    ],
    "a": 1,
    "e": "Это граница участка, элемента там нет, и разыменовывать end() нельзя."
   },
   {
    "q": "Как отсортировать std::vector<int> v по убыванию?",
    "o": [
     "std::sort(v, std::less<int>())",
     "v.sort(std::greater<int>())",
     "std::sort(v.begin(), v.end(), std::greater<int>())",
     "std::sort(v.end(), v.begin())"
    ],
    "a": 2,
    "e": "Третий аргумент задаёт правило сравнения. Метода sort у вектора нет."
   },
   {
    "q": "Почему в компараторе нельзя писать return a <= b?",
    "o": [
     "Сортировка пойдёт в обратную сторону",
     "Знак <= работает медленнее",
     "Компаратор обязан возвращать число",
     "Для равных элементов нужен false, иначе поведение не определено"
    ],
    "a": 3,
    "e": "Сравнение должно быть строгим. Нарушение может привести даже к падению."
   },
   {
    "q": "Что вернёт std::find, если значения нет?",
    "o": [
     "-1",
     "Итератор конца участка",
     "nullptr",
     "Исключение std::out_of_range"
    ],
    "a": 1,
    "e": "Поэтому результат сначала сравнивают с v.end()."
   },
   {
    "q": "Вектор prices хранит 1.5 и 1.5. Чему равно std::accumulate(prices.begin(), prices.end(), 0)?",
    "o": [
     "3.0",
     "3",
     "2",
     "0"
    ],
    "a": 2,
    "e": "Начальное значение целое: 0 + 1.5 станет 1, затем 1 + 1.5 = 2.5 станет 2."
   },
   {
    "q": "Вектор result пуст. Как записать в него результат std::transform?",
    "o": [
     "Передать result.begin()",
     "Передать result.end()",
     "Передать std::back_inserter(result)",
     "Передать сам result"
    ],
    "a": 2,
    "e": "Алгоритм не создаёт элементы. Итератор back_inserter вызывает push_back."
   },
   {
    "q": "Что возвращает std::erase_if(v, isZero)?",
    "o": [
     "Новый вектор без нулей",
     "Количество удалённых элементов",
     "Итератор на последний элемент",
     "true, если что-то удалено"
    ],
    "a": 1,
    "e": "Функция меняет сам контейнер и сообщает, сколько элементов убрала."
   },
   {
    "q": "Сохранили it = v.begin(), затем вызвали v.push_back(5). Что с итератором it?",
    "o": [
     "Указывает на новый элемент",
     "Сам переходит на новое место",
     "Может стать негодным",
     "Становится равен v.end()"
    ],
    "a": 2,
    "e": "При росте вектор может переехать в другую память, и старые итераторы испортятся."
   },
   {
    "q": "Что вернёт std::lower_bound для числа 20 в векторе 10, 20, 20, 30?",
    "o": [
     "Итератор на 10",
     "Итератор на второе 20",
     "Итератор на 30",
     "Итератор на первое 20"
    ],
    "a": 3,
    "e": "Это первый элемент, который не меньше 20. На 30 указал бы upper_bound."
   },
   {
    "q": "Какое условие обязательно для std::lower_bound?",
    "o": [
     "Все элементы положительные",
     "Данные отсортированы",
     "В векторе нет повторов",
     "Элементов больше двух"
    ],
    "a": 1,
    "e": "Двоичный поиск отбрасывает половины, опираясь на порядок."
   }
  ]
 },
 {
  "id": "cpp-4-5",
  "body": "## Функция без имени\nВ прошлом уроке алгоритмам нужны были маленькие функции: `isNegative`, `byScore`. Каждую приходилось описывать отдельно, далеко от места, где она нужна. А ещё такая функция не видит переменных из `main`. Как найти числа больше `limit`, если `limit` ввёл пользователь?\n\n**Лямбда** — это функция без имени, которую пишут прямо там, где она нужна. И она умеет пользоваться переменными вокруг.\n\n## Синтаксис лямбды\n```cpp\nauto square = [](int x) { return x * x; };\nstd::cout << square(5) << \"\\n\"; // 25\n\nauto hello = [] { std::cout << \"Привет\\n\"; };\nhello(); // Привет\n```\nЛямбда состоит из трёх частей:\n- `[]` — **список захвата**: какие переменные снаружи ей нужны;\n- `(int x)` — параметры, как у обычной функции. Если их нет, скобки можно опустить;\n- `{ ... }` — тело.\n\nТип результата компилятор выводит сам по `return`. Если нужно указать его явно, пишут стрелку:\n```cpp\nauto divide = [](int a, int b) -> double {\n    if (b == 0) {\n        return 0;\n    }\n    return static_cast<double>(a) / b;\n};\nstd::cout << divide(7, 2) << \"\\n\"; // 3.5\n```\nБез стрелки эта лямбда не собралась бы: один `return` даёт `int`, другой `double`.\n\nУ каждой лямбды свой тип, имя которого знает только компилятор. Поэтому переменную объявляют со словом `auto`. Точка с запятой в конце обязательна: это обычная команда присваивания.\n\n> Сама запись лямбды ничего не выполняет. Код сработает, только когда её вызовут.\n\n## Лямбда в алгоритмах\nГлавное применение — передать правило прямо в алгоритм:\n```cpp\nstd::vector<std::string> words = {\"арбуз\", \"яблоко\", \"груша\", \"киви\"};\nstd::vector<int> v = {5, -2, 8, -7, 3};\n\nstd::cout << std::count_if(v.begin(), v.end(), [](int x) { return x < 0; }) << \"\\n\"; // 2\n\nstd::sort(v.begin(), v.end(), [](int a, int b) { return std::abs(a) < std::abs(b); });\nfor (int x : v) {\n    std::cout << x << \" \";\n}\nstd::cout << \"\\n\"; // -2 3 5 -7 8\n\nstd::erase_if(words, [](const std::string& w) { return w.ends_with(\"а\"); });\nstd::cout << words.size() << \"\\n\"; // 3\n```\nПравило стоит рядом с вызовом, его не нужно искать по файлу. Функция `std::abs` даёт модуль числа, а метод `ends_with` проверяет окончание строки.\n\nСтруктуры сортируют так же:\n```cpp\nstruct Item {\n    std::string name;\n    int price;\n};\nstd::vector<Item> items = {{\"чай\", 120}, {\"сок\", 90}};\nstd::sort(items.begin(), items.end(),\n          [](const Item& a, const Item& b) { return a.price < b.price; });\nstd::cout << items[0].name << \"\\n\"; // сок\n```\nЕсли лямбда длиннее пяти-шести строк или нужна в нескольких местах, дайте ей имя или сделайте обычной функцией.\n\n## Захват по значению и ссылке\nПо умолчанию лямбда **не видит** локальные переменные вокруг. Их перечисляют в квадратных скобках.\n\n### По значению\n`[limit]` кладёт внутрь лямбды **копию** переменной:\n```cpp\nstd::vector<int> v = {5, 12, 8, 20};\nint limit = 10;\nauto isBig = [limit](int x) { return x > limit; };\nlimit = 1000; // лямбда этого не заметит\nstd::cout << std::count_if(v.begin(), v.end(), isBig) << \"\\n\"; // 2\n```\nКопия делается в момент **создания** лямбды, а не вызова. Поэтому новое значение 1000 ничего не изменило.\n\n### По ссылке\n`[&total]` даёт доступ к самой переменной. Её можно менять:\n```cpp\nint total = 0;\nauto add = [&total](int x) { total += x; };\nadd(5);\nadd(7);\nstd::cout << total << \"\\n\"; // 12\n```\nМожно смешивать: `[limit, &total]`. Есть и короткие записи:\n- `[=]` — копии всех переменных, которые использует тело;\n- `[&]` — ссылки на все такие переменные;\n- `[this]` — внутри метода класса: доступ к полям объекта.\n\nПеречислять имена надёжнее: сразу видно, от чего зависит лямбда. Глобальные переменные и `std::cout` захватывать не нужно, они видны всегда.\n\n### Висячая ссылка\nСсылка опасна, если лямбда живёт дольше переменной:\n```text\nauto makeBad() {\n    int count = 0;\n    return [&count] { return ++count; }; // ОШИБКА: count исчезнет при выходе\n}\nauto f = makeBad();\nf(); // неопределённое поведение: ссылка ведёт в никуда\n```\nПравило простое: лямбда используется сразу, внутри той же функции — можно `[&]`. Лямбду возвращают или сохраняют на будущее — захватывайте по значению.\n\n## Замыкание со счётчиком\nЛямбда вместе с захваченными данными называется **замыканием**. Она может хранить своё состояние между вызовами. Но захваченные копии по умолчанию **нельзя менять**. Это разрешает слово `mutable`:\n```cpp\nauto counter = [count = 0]() mutable {\n    count++;\n    return count;\n};\nstd::cout << counter() << \"\\n\"; // 1\nstd::cout << counter() << \"\\n\"; // 2\nauto other = counter;           // копия со своим состоянием\nstd::cout << counter() << \"\\n\"; // 3\nstd::cout << other() << \"\\n\";   // 3\n```\nЗапись `[count = 0]` создаёт новую переменную прямо в захвате, снаружи её не существует. После копирования у каждой лямбды свой счётчик.\n\nФункция может выпускать такие счётчики с разными настройками:\n```cpp\n#include <iostream>\n\nauto makeCounter(int start, int step) {\n    return [value = start - step, step]() mutable {\n        value += step;\n        return value;\n    };\n}\n\nint main() {\n    auto tens = makeCounter(10, 10);\n    auto down = makeCounter(5, -1);\n    std::cout << tens() << \" \" << tens() << \"\\n\"; // 10 20\n    std::cout << down() << \" \" << down() << \"\\n\"; // 5 4\n}\n```\nСлово `auto` вместо типа результата просит компилятор определить его самостоятельно.\n\n> Передавая лямбду с состоянием в алгоритм, помните: он получает копию. Чтобы накапливать результат снаружи, захватывайте переменную по ссылке.\n\n## std::function\nУ каждой лямбды свой тип. Две разные лямбды нельзя положить в один вектор, даже если они похожи. Помогает `std::function` из `<functional>` — обёртка для всего, что можно вызвать. В угловых скобках пишут тип результата и типы параметров:\n```cpp\n#include <functional>\n#include <iostream>\n#include <map>\n#include <string>\n\nint multiply(int a, int b) {\n    return a * b;\n}\n\nint main() {\n    std::map<std::string, std::function<int(int, int)>> operations;\n    operations[\"+\"] = [](int a, int b) { return a + b; };\n    operations[\"*\"] = multiply; // обычная функция тоже подходит\n    std::cout << operations[\"+\"](6, 7) << \"\\n\"; // 13\n    std::cout << operations[\"*\"](6, 7) << \"\\n\"; // 42\n}\n```\nТакой словарь заменяет длинную цепочку `if` и легко дополняется.\n\n`std::function` можно сделать полем класса или параметром функции:\n```cpp\n#include <functional>\n#include <iostream>\n\nvoid repeat(int times, const std::function<void(int)>& action) {\n    for (int i = 1; i <= times; i++) {\n        action(i);\n    }\n}\n\nint main() {\n    int sum = 0;\n    repeat(4, [&sum](int i) { sum += i; });\n    std::cout << sum << \"\\n\"; // 10\n}\n```\nФункцию, которую передают, чтобы её вызвали позже, называют **колбэком**.\n\nОбёртка бывает пустой. Проверить это можно условием `if (action)`. Вызов пустой обёртки бросает исключение `std::bad_function_call`.\n\nЗа удобство есть плата: вызов через `std::function` немного медленнее. Если обёртка не нужна, берите `auto`.\n\n### Рекурсивная лямбда\nЛямбда из переменной `auto` не может вызвать саму себя: её тип ещё не известен. С `std::function` тип записан заранее, и захват по ссылке работает:\n```cpp\nstd::function<long long(int)> factorial = [&factorial](int n) -> long long {\n    return n <= 1 ? 1 : n * factorial(n - 1);\n};\nstd::cout << factorial(10) << \"\\n\"; // 3628800\n```\n\n## Обобщённая лямбда\nЕсли вместо типа параметра написать `auto`, лямбда примет разные типы:\n```cpp\nauto larger = [](const auto& a, const auto& b) { return a < b ? b : a; };\nstd::cout << larger(3, 8) << \"\\n\";     // 8\nstd::cout << larger(2.5, 1.5) << \"\\n\"; // 2.5\nstd::cout << larger(std::string(\"abc\"), std::string(\"abd\")) << \"\\n\"; // abd\n```\nКомпилятор создаст отдельную версию для каждого набора типов. Если для типа нет нужной операции, например знака `<`, программа не соберётся.\n\nУдобно и тогда, когда тип длинный, например пара из словаря:\n```cpp\nstd::map<std::string, int> ages = {{\"Анна\", 30}, {\"Борис\", 17}};\nauto it = std::find_if(ages.begin(), ages.end(),\n                       [](const auto& item) { return item.second < 18; });\nstd::cout << it->first << \"\\n\"; // Борис\n```\n\n## Типичные ошибки\n- Забыли захват: «variable cannot be implicitly captured». Добавьте имя в скобки.\n- Захват по значению, а переменную потом изменили и ждут нового результата.\n- Захват по ссылке в лямбде, которую возвращают из функции.\n- Написали лямбду, но не вызвали её: ничего не происходит.\n\n## Итоги\n- Лямбда: `[захват](параметры) { тело }`, хранят её в `auto`.\n- `[x]` — копия в момент создания, `[&x]` — ссылка на саму переменную.\n- `mutable` разрешает менять захваченные копии, так получается счётчик.\n- `std::function<int(int)>` хранит любую подходящую функцию: для словарей, векторов и колбэков.\n- `auto` в параметрах делает лямбду обобщённой.",
  "tasks": [
   {
    "q": "Посчитайте, сколько чисел больше заданного порога, с помощью std::count_if и лямбды, которая захватывает порог.\n\n\nВходные данные:\nВ первой строке два целых числа: количество n (от 1 до 1000) и порог (от -1000 до 1000). Во второй n целых чисел через пробел (от -1000 до 1000).\n\n\nВыходные данные:\nОдно число — количество.",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <iostream>\n#include <vector>\n\nint main() {\n    int n = 0, limit = 0;\n    std::cin >> n >> limit;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    // вызовите std::count_if с лямбдой\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <vector>\n\nint main() {\n    int n = 0, limit = 0;\n    std::cin >> n >> limit;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    std::cout << std::count_if(v.begin(), v.end(), [limit](int x) { return x > limit; }) << \"\\n\";\n}",
    "method": "Обычная функция не увидела бы переменную limit из main. Лямбда берёт её копию через список захвата, а параметр x получает от алгоритма.",
    "tests": [
     {
      "input": "5 10\n3 11 10 25 -4",
      "expected": "2"
     },
     {
      "input": "3 100\n1 2 3",
      "expected": "0"
     },
     {
      "input": "4 -1\n0 0 0 0",
      "expected": "4"
     }
    ]
   },
   {
    "q": "Отсортируйте слова тремя способами на выбор. Каждое правило запишите лямбдой.\n\n\nВходные данные:\nВ первой строке слово length, last или reverse. Во второй от 1 до 1000 слов из маленьких латинских букв через пробел до конца ввода.\n\n\nВыходные данные:\nСлова через пробел. Для length — от коротких к длинным, при равной длине по алфавиту. Для last — по последней букве, при равенстве по алфавиту. Для reverse — по алфавиту в обратном порядке.",
    "lang": "cpp",
    "starter": "#include <algorithm>\n#include <iostream>\n#include <string>\n#include <vector>\n\nint main() {\n    std::string mode, word;\n    std::cin >> mode;\n    std::vector<std::string> words;\n    while (std::cin >> word) {\n        words.push_back(word);\n    }\n    if (mode == \"length\") {\n        // std::sort с лямбдой\n    }\n    // другие правила и вывод\n}",
    "solution": "#include <algorithm>\n#include <iostream>\n#include <string>\n#include <vector>\n\nint main() {\n    std::string mode, word;\n    std::cin >> mode;\n    std::vector<std::string> words;\n    while (std::cin >> word) {\n        words.push_back(word);\n    }\n    if (mode == \"length\") {\n        std::sort(words.begin(), words.end(), [](const std::string& a, const std::string& b) {\n            if (a.size() != b.size()) {\n                return a.size() < b.size();\n            }\n            return a < b;\n        });\n    } else if (mode == \"last\") {\n        std::sort(words.begin(), words.end(), [](const std::string& a, const std::string& b) {\n            if (a.back() != b.back()) {\n                return a.back() < b.back();\n            }\n            return a < b;\n        });\n    } else {\n        std::sort(words.begin(), words.end(),\n                  [](const std::string& a, const std::string& b) { return a > b; });\n    }\n    for (std::size_t i = 0; i < words.size(); i++) {\n        std::cout << (i > 0 ? \" \" : \"\") << words[i];\n    }\n    std::cout << \"\\n\";\n}",
    "method": "Лямбда-компаратор отвечает, должен ли a стоять раньше b. Захват не нужен: все данные приходят параметрами. Сравнения строгие, иначе поведение сортировки не определено.",
    "tests": [
     {
      "input": "length\npear fig apple kiwi",
      "expected": "fig kiwi pear apple"
     },
     {
      "input": "last\ncat dog bee ant",
      "expected": "bee dog ant cat"
     },
     {
      "input": "reverse\na c b",
      "expected": "c b a"
     }
    ]
   },
   {
    "q": "Соберите слова в одну строку через указанный разделитель с помощью std::accumulate и лямбды.\n\n\nВходные данные:\nВ первой строке разделитель — один символ, не пробел. Дальше от 1 до 100 слов через пробел до конца ввода.\n\n\nВыходные данные:\nСлова в квадратных скобках, между ними разделитель, в начале и в конце строки разделителя нет.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <numeric>\n#include <string>\n#include <vector>\n\nint main() {\n    char separator = '-';\n    std::cin >> separator;\n    std::vector<std::string> words;\n    std::string word;\n    while (std::cin >> word) {\n        words.push_back(word);\n    }\n    // начальное значение — пустая строка std::string()\n}",
    "solution": "#include <iostream>\n#include <numeric>\n#include <string>\n#include <vector>\n\nint main() {\n    char separator = '-';\n    std::cin >> separator;\n    std::vector<std::string> words;\n    std::string word;\n    while (std::cin >> word) {\n        words.push_back(word);\n    }\n    std::string result = std::accumulate(\n        words.begin(), words.end(), std::string(),\n        [separator](const std::string& total, const std::string& w) {\n            std::string part = \"[\" + w + \"]\";\n            return total.empty() ? part : total + separator + part;\n        });\n    std::cout << result << \"\\n\";\n}",
    "method": "Лямбда получает накопленную строку и следующее слово, а возвращает новую накопленную. Если накопленное пусто, слово первое и разделитель не нужен. Начальное значение обязательно std::string(), иначе типом суммы станет указатель на текст.",
    "tests": [
     {
      "input": "-\nred green blue",
      "expected": "[red]-[green]-[blue]"
     },
     {
      "input": "/\none",
      "expected": "[one]"
     },
     {
      "input": "+\na b",
      "expected": "[a]+[b]"
     }
    ]
   },
   {
    "q": "Программа начисляет премию. Размер премии может меняться командой, но лямбда всё время использует старое значение. Найдите ошибку и исправьте её.\n\n\nВходные данные:\nВ первой строке целое число — начальная премия (от 0 до 1000). Дальше до конца ввода команды на отдельных строках: «bonus число» — изменить премию, «pay число» — выплатить зарплату. Числа целые от 0 до 1000000.\n\n\nВыходные данные:\nДля каждой команды pay сумма зарплаты и текущей премии. В последней строке «Выплачено: S» — сумма всех выплат.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\nint main() {\n    int bonus = 0;\n    std::cin >> bonus;\n    long long paid = 0;\n    auto pay = [bonus, &paid](int salary) {\n        int sum = salary + bonus;\n        paid += sum;\n        return sum;\n    };\n    std::string command;\n    int value = 0;\n    while (std::cin >> command >> value) {\n        if (command == \"bonus\") {\n            bonus = value;\n        } else {\n            std::cout << pay(value) << \"\\n\";\n        }\n    }\n    std::cout << \"Выплачено: \" << paid << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <string>\n\nint main() {\n    int bonus = 0;\n    std::cin >> bonus;\n    long long paid = 0;\n    auto pay = [&bonus, &paid](int salary) {\n        int sum = salary + bonus;\n        paid += sum;\n        return sum;\n    };\n    std::string command;\n    int value = 0;\n    while (std::cin >> command >> value) {\n        if (command == \"bonus\") {\n            bonus = value;\n        } else {\n            std::cout << pay(value) << \"\\n\";\n        }\n    }\n    std::cout << \"Выплачено: \" << paid << \"\\n\";\n}",
    "method": "Захват по значению копирует переменную в момент создания лямбды, и дальнейшие изменения она не видит. Нужна ссылка. Здесь это безопасно: лямбда и переменная живут в одной функции.",
    "tests": [
     {
      "input": "10\npay 100\nbonus 50\npay 100",
      "expected": "110\n150\nВыплачено: 260"
     },
     {
      "input": "0\npay 5",
      "expected": "5\nВыплачено: 5"
     },
     {
      "input": "7\nbonus 0\npay 1\npay 2",
      "expected": "1\n2\nВыплачено: 3"
     }
    ]
   },
   {
    "q": "Напишите функцию makeCounter, которая возвращает счётчик: каждый его вызов даёт следующее число. Создайте два независимых счётчика a и b.\n\n\nВходные данные:\nВ первой строке четыре целых числа: начало и шаг счётчика a, начало и шаг счётчика b (от -1000 до 1000). Во второй строка из букв a и b (от 1 до 1000 букв) — порядок вызовов.\n\n\nВыходные данные:\nРезультаты вызовов через пробел. Первый вызов счётчика даёт начало, каждый следующий больше на шаг.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\nauto makeCounter(int start, int step) {\n    // верните лямбду со своим состоянием\n}\n\n\nint main() {\n    int startA = 0, stepA = 0, startB = 0, stepB = 0;\n    std::string calls;\n    std::cin >> startA >> stepA >> startB >> stepB >> calls;\n    // создайте счётчики и вызывайте их\n}",
    "solution": "#include <iostream>\n#include <string>\n\nauto makeCounter(int start, int step) {\n    return [value = start, step]() mutable {\n        int result = value;\n        value += step;\n        return result;\n    };\n}\n\n\nint main() {\n    int startA = 0, stepA = 0, startB = 0, stepB = 0;\n    std::string calls;\n    std::cin >> startA >> stepA >> startB >> stepB >> calls;\n    auto a = makeCounter(startA, stepA);\n    auto b = makeCounter(startB, stepB);\n    for (std::size_t i = 0; i < calls.size(); i++) {\n        if (i > 0) {\n            std::cout << \" \";\n        }\n        std::cout << (calls[i] == 'a' ? a() : b());\n    }\n    std::cout << \"\\n\";\n}",
    "method": "Состояние лежит внутри лямбды, поэтому счётчики независимы. Захват только по значению: переменные функции исчезнут после возврата, и ссылки повисли бы. Слово mutable разрешает менять свою копию.",
    "tests": [
     {
      "input": "1 1 100 10\naabab",
      "expected": "1 2 100 3 110"
     },
     {
      "input": "5 -5 0 0\naaab",
      "expected": "5 0 -5 0"
     },
     {
      "input": "7 3 9 1\nb",
      "expected": "9"
     }
    ]
   },
   {
    "q": "Напишите калькулятор, в котором операции лежат в словаре из std::function. Цепочка if по названиям операций не нужна.\n\n\nВходные данные:\nОт 1 до 100 строк до конца ввода, в каждой название операции и два целых числа от -1000 до 1000. Операции: add — сумма, sub — разность, max — большее, pow — первое число в степени второго (для pow второе от 0 до 5).\n\n\nВыходные данные:\nДля каждой строки результат. Если операции нет в словаре, строка «нет операции НАЗВАНИЕ».",
    "lang": "cpp",
    "starter": "#include <functional>\n#include <iostream>\n#include <map>\n#include <string>\n\nint main() {\n    std::map<std::string, std::function<long long(long long, long long)>> operations;\n    operations[\"add\"] = [](long long a, long long b) { return a + b; };\n    // добавьте остальные операции, читайте команды\n}",
    "solution": "#include <functional>\n#include <iostream>\n#include <map>\n#include <string>\n\nint main() {\n    std::map<std::string, std::function<long long(long long, long long)>> operations;\n    operations[\"add\"] = [](long long a, long long b) { return a + b; };\n    operations[\"sub\"] = [](long long a, long long b) { return a - b; };\n    operations[\"max\"] = [](long long a, long long b) { return a > b ? a : b; };\n    operations[\"pow\"] = [](long long a, long long b) {\n        long long result = 1;\n        for (long long i = 0; i < b; i++) {\n            result *= a;\n        }\n        return result;\n    };\n    std::string name;\n    long long a = 0, b = 0;\n    while (std::cin >> name >> a >> b) {\n        auto it = operations.find(name);\n        if (it == operations.end()) {\n            std::cout << \"нет операции \" << name << \"\\n\";\n        } else {\n            std::cout << it->second(a, b) << \"\\n\";\n        }\n    }\n}",
    "method": "Все лямбды разных типов, но std::function с одинаковой подписью хранит их в одном словаре. Ищем через find: скобки создали бы для неизвестного имени пустую обёртку, и её вызов бросил бы исключение.",
    "tests": [
     {
      "input": "add 2 3\npow 2 5\nmax -4 -9",
      "expected": "5\n32\n-4"
     },
     {
      "input": "div 6 3\nsub 6 3",
      "expected": "нет операции div\n3"
     },
     {
      "input": "pow 7 0",
      "expected": "1"
     }
    ]
   },
   {
    "q": "Напишите одну обобщённую лямбду, которая для любых двух значений возвращает строку из трёх частей: меньшее, знак < или =, большее. Примените её к целым числам, к дробным числам и к словам.\n\n\nВходные данные:\nТри строки. В первой два целых числа, во второй два дробных, в третьей два слова из маленьких латинских букв. Числа от -1000 до 1000, дробных знаков не больше двух.\n\n\nВыходные данные:\nТри строки, в каждой меньшее значение, знак и большее значение через пробел. Если значения равны, знак =.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\nint main() {\n    int a = 0, b = 0;\n    double c = 0, d = 0;\n    std::string e, f;\n    std::cin >> a >> b >> c >> d >> e >> f;\n    // напишите лямбду show с параметрами auto и вызовите её три раза\n}",
    "solution": "#include <iostream>\n#include <string>\n\nint main() {\n    int a = 0, b = 0;\n    double c = 0, d = 0;\n    std::string e, f;\n    std::cin >> a >> b >> c >> d >> e >> f;\n    auto show = [](const auto& x, const auto& y) {\n        if (x < y) {\n            std::cout << x << \" < \" << y << \"\\n\";\n        } else if (y < x) {\n            std::cout << y << \" < \" << x << \"\\n\";\n        } else {\n            std::cout << x << \" = \" << y << \"\\n\";\n        }\n    };\n    show(a, b);\n    show(c, d);\n    show(e, f);\n}",
    "method": "Слово auto в параметрах заставляет компилятор создать три версии лямбды. Тип должен уметь только сравниваться знаком < и печататься. Константные ссылки избавляют от копирования строк.",
    "tests": [
     {
      "input": "8 3\n1.5 2.25\npear apple",
      "expected": "3 < 8\n1.5 < 2.25\napple < pear"
     },
     {
      "input": "4 4\n0.5 0.5\na a",
      "expected": "4 = 4\n0.5 = 0.5\na = a"
     },
     {
      "input": "-1 1\n7.5 -7.5\nb ba",
      "expected": "-1 < 1\n-7.5 < 7.5\nb < ba"
     }
    ]
   },
   {
    "q": "Соберите конвейер обработки чисел. Каждая команда добавляет в вектор функцию, которая меняет одно число. Затем каждое число проходит через все функции по порядку.\n\n\nВходные данные:\nВ первой строке целое число k — количество команд (от 0 до 20). Дальше k строк: «add число», «mul число», «cap число» (если больше числа, заменить на него) или «abs» — модуль. Последняя строка — от 1 до 100 целых чисел через пробел. Все числа от -1000 до 1000, промежуточные результаты помещаются в long long.\n\n\nВыходные данные:\nПолученные числа через пробел.",
    "lang": "cpp",
    "starter": "#include <functional>\n#include <iostream>\n#include <string>\n#include <vector>\n\nint main() {\n    int k = 0;\n    std::cin >> k;\n    std::vector<std::function<long long(long long)>> steps;\n    // заполните конвейер и прогоните через него числа\n}",
    "solution": "#include <functional>\n#include <iostream>\n#include <string>\n#include <vector>\n\nint main() {\n    int k = 0;\n    std::cin >> k;\n    std::vector<std::function<long long(long long)>> steps;\n    for (int i = 0; i < k; i++) {\n        std::string command;\n        std::cin >> command;\n        if (command == \"abs\") {\n            steps.push_back([](long long x) { return x < 0 ? -x : x; });\n            continue;\n        }\n        long long value = 0;\n        std::cin >> value;\n        if (command == \"add\") {\n            steps.push_back([value](long long x) { return x + value; });\n        } else if (command == \"mul\") {\n            steps.push_back([value](long long x) { return x * value; });\n        } else {\n            steps.push_back([value](long long x) { return x > value ? value : x; });\n        }\n    }\n    long long x = 0;\n    bool first = true;\n    while (std::cin >> x) {\n        for (const auto& step : steps) {\n            x = step(x);\n        }\n        if (!first) {\n            std::cout << \" \";\n        }\n        std::cout << x;\n        first = false;\n    }\n    std::cout << \"\\n\";\n}",
    "method": "Число value захвачено по значению, и каждая лямбда помнит своё. Захват по ссылке был бы ошибкой: переменная исчезает в конце шага цикла, а лямбды живут дольше.",
    "tests": [
     {
      "input": "3\nadd 5\nmul 2\ncap 30\n1 10 20",
      "expected": "12 30 30"
     },
     {
      "input": "1\nabs\n-7 0 7",
      "expected": "7 0 7"
     },
     {
      "input": "0\n4 5",
      "expected": "4 5"
     }
    ]
   },
   {
    "q": "Напишите класс EventBus — рассылку событий. Метод on добавляет обработчик для события, метод emit вызывает все обработчики этого события по порядку и возвращает, сколько их было.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк. «log событие» — добавить обработчик, который печатает «СОБЫТИЕ: ЗНАЧЕНИЕ». «sum событие» — обработчик, который прибавляет значение к общей сумме. «emit событие значение» — вызвать обработчики. Событие — слово, значение — целое от -1000 до 1000.\n\n\nВыходные данные:\nСтроки, которые печатают обработчики. Если у события обработчиков нет, строка «никто не слушает». В последней строке «Сумма: S».",
    "lang": "cpp",
    "starter": "#include <functional>\n#include <iostream>\n#include <map>\n#include <string>\n#include <vector>\n\nclass EventBus {\npublic:\n    void on(const std::string& event, const std::function<void(int)>& handler) {\n        // сохраните обработчик\n    }\n    std::size_t emit(const std::string& event, int value) {\n        // вызовите обработчики\n        return 0;\n    }\n\nprivate:\n    std::map<std::string, std::vector<std::function<void(int)>>> handlers_;\n};\n\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    EventBus bus;\n    int sum = 0;\n    // выполните команды\n}",
    "solution": "#include <functional>\n#include <iostream>\n#include <map>\n#include <string>\n#include <vector>\n\nclass EventBus {\npublic:\n    void on(const std::string& event, const std::function<void(int)>& handler) {\n        handlers_[event].push_back(handler);\n    }\n    std::size_t emit(const std::string& event, int value) {\n        auto it = handlers_.find(event);\n        if (it == handlers_.end()) {\n            return 0;\n        }\n        for (const auto& handler : it->second) {\n            handler(value);\n        }\n        return it->second.size();\n    }\n\nprivate:\n    std::map<std::string, std::vector<std::function<void(int)>>> handlers_;\n};\n\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    EventBus bus;\n    int sum = 0;\n    for (int i = 0; i < n; i++) {\n        std::string command, event;\n        std::cin >> command >> event;\n        if (command == \"log\") {\n            bus.on(event, [event](int value) { std::cout << event << \": \" << value << \"\\n\"; });\n        } else if (command == \"sum\") {\n            bus.on(event, [&sum](int value) { sum += value; });\n        } else {\n            int value = 0;\n            std::cin >> value;\n            if (bus.emit(event, value) == 0) {\n                std::cout << \"никто не слушает\\n\";\n            }\n        }\n    }\n    std::cout << \"Сумма: \" << sum << \"\\n\";\n}",
    "method": "Класс ничего не знает о том, что делают обработчики, он только хранит и вызывает их. Название события захвачено копией, потому что переменная event исчезнет после шага цикла. Сумма захвачена по ссылке: она живёт до конца main, дольше рассылки.",
    "tests": [
     {
      "input": "5\nlog buy\nsum buy\nemit buy 50\nemit buy 20\nemit sell 9",
      "expected": "buy: 50\nbuy: 20\nникто не слушает\nСумма: 70"
     },
     {
      "input": "4\nsum a\nsum a\nemit a 3\nlog a",
      "expected": "Сумма: 6"
     },
     {
      "input": "1\nemit x 1",
      "expected": "никто не слушает\nСумма: 0"
     }
    ]
   },
   {
    "q": "По лестнице из n ступенек можно подниматься на 1, 2 или 3 ступеньки за шаг. Некоторые ступеньки сломаны, на них вставать нельзя. Сколько есть способов подняться с пола на ступеньку n? Напишите рекурсивную лямбду в std::function. Уже найденные ответы запоминайте в std::map, который лямбда захватывает по ссылке, иначе она будет считать одно и то же много раз.\n\n\nВходные данные:\nВ первой строке два целых числа: n (от 1 до 60) и количество сломанных ступенек k (от 0 до n). Во второй k их номеров через пробел, если k больше 0.\n\n\nВыходные данные:\nОдно целое число — количество способов. Если последняя ступенька сломана, это 0.",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <functional>\n#include <iostream>\n#include <map>\n#include <set>\n\nint main() {\n    int n = 0, k = 0;\n    std::cin >> n >> k;\n    std::set<int> broken;\n    for (int i = 0; i < k; i++) {\n        int step = 0;\n        std::cin >> step;\n        broken.insert(step);\n    }\n    std::map<int, long long> known;\n    std::function<long long(int)> ways = [&ways, &known, &broken](int step) -> long long {\n        if (step == 0) {\n            return 1;\n        }\n        if (step < 0 || broken.contains(step)) {\n            return 0;\n        }\n        auto it = known.find(step);\n        if (it != known.end()) {\n            return it->second;\n        }\n        long long result = ways(step - 1) + ways(step - 2) + ways(step - 3);\n        known[step] = result;\n        return result;\n    };\n    std::cout << ways(n) << \"\\n\";\n}",
    "method": "На ступеньку можно прийти с трёх предыдущих, поэтому складываем три ответа. Без словаря число вызовов растёт почти вдвое на каждой ступеньке, и 60 ступенек не дождаться. С ним каждая считается один раз. Такой приём называют запоминанием, или мемоизацией.",
    "tests": [
     {
      "input": "4 0",
      "expected": "7"
     },
     {
      "input": "5 2\n2 4",
      "expected": "2"
     },
     {
      "input": "60 1\n60",
      "expected": "0"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что стоит в квадратных скобках лямбды?",
    "o": [
     "Захваченные переменные",
     "Параметры вызова",
     "Тип результата",
     "Размер массива"
    ],
    "a": 0,
    "e": "Список захвата говорит, какие переменные снаружи доступны внутри тела."
   },
   {
    "q": "int k = 2; auto f = [k](int x) { return x * k; }; k = 10; Чему равно f(3)?",
    "o": [
     "6",
     "30",
     "3",
     "Код не соберётся"
    ],
    "a": 0,
    "e": "Копия k сделана при создании лямбды, внутри осталась двойка."
   },
   {
    "q": "Как разрешить лямбде изменить внешнюю переменную total?",
    "o": [
     "[total]",
     "[=]",
     "(total)",
     "[&total]"
    ],
    "a": 3,
    "e": "Ссылка даёт доступ к самой переменной. Копия изменила бы только себя, и то с mutable."
   },
   {
    "q": "Зачем нужно слово mutable?",
    "o": [
     "Чтобы лямбду можно было вызвать дважды",
     "Чтобы захватить переменную по ссылке",
     "Чтобы менять переменные, захваченные по значению",
     "Чтобы лямбда могла ничего не возвращать"
    ],
    "a": 2,
    "e": "По умолчанию захваченные копии внутри лямбды константные."
   },
   {
    "q": "Функция возвращает лямбду с захватом [&] своей локальной переменной. Что не так?",
    "o": [
     "Лямбды нельзя возвращать из функций",
     "Ссылка повиснет, поведение не определено",
     "Переменная скопируется дважды",
     "Ничего, это обычный приём"
    ],
    "a": 1,
    "e": "Локальная переменная исчезает при выходе. В таких случаях захватывают по значению."
   },
   {
    "q": "Как записать тип «функция, которая берёт int и возвращает bool»?",
    "o": [
     "std::function<bool(int)>",
     "std::function<int, bool>",
     "std::function<int(bool)>",
     "std::function(bool, int)"
    ],
    "a": 0,
    "e": "Сначала тип результата, затем в круглых скобках типы параметров."
   },
   {
    "q": "Зачем хранить лямбды в std::function, а не в auto?",
    "o": [
     "Чтобы сложить разные лямбды в один контейнер",
     "Чтобы вызов стал быстрее",
     "Чтобы лямбда занимала меньше памяти",
     "Чтобы захватывать переменные по ссылке"
    ],
    "a": 0,
    "e": "У каждой лямбды свой тип, а std::function даёт им общий. Вызов при этом чуть медленнее."
   },
   {
    "q": "Что делает [](const auto& a) { std::cout << a; }?",
    "o": [
     "Принимает значение любого печатаемого типа",
     "Печатает только целые числа",
     "Не соберётся: тип не указан",
     "Принимает любое количество аргументов"
    ],
    "a": 0,
    "e": "Это обобщённая лямбда: для каждого типа компилятор создаёт свою версию."
   },
   {
    "q": "Строка [] { std::cout << \"Привет\"; }; стоит в программе отдельно. Что она напечатает?",
    "o": [
     "Привет",
     "Адрес функции",
     "Пустую строку",
     "Ничего"
    ],
    "a": 3,
    "e": "Лямбда создана, но не вызвана. Для вызова нужны круглые скобки после неё."
   },
   {
    "q": "Пустую обёртку std::function<void()> f вызвали как f(). Что будет?",
    "o": [
     "Исключение std::bad_function_call",
     "Ничего не произойдёт",
     "Неопределённое поведение",
     "Ошибка при сборке программы"
    ],
    "a": 0,
    "e": "Перед вызовом пустоту можно проверить условием if (f)."
   }
  ]
 }
]);
