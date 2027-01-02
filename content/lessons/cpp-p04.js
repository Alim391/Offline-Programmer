addLessons("cpp", [
 {
  "id": "cpp-3-5",
  "body": "## Рождение и смерть объекта\nУ каждого объекта есть начало и конец жизни. Начало вы уже знаете: это конструктор. Конец наступает, когда закрывается блок `{ }`, в котором объект создан. В этот момент тоже можно выполнить свой код. Для этого есть **деструктор**.\n\n## Деструктор\nДеструктор — метод, который вызывается **сам**, когда объект исчезает. Его имя — знак `~` и имя класса. Параметров и типа результата у него нет:\n```cpp\n#include <iostream>\n#include <string>\n\nclass Guest {\npublic:\n    Guest(const std::string& name) : name(name) {\n        std::cout << name << \" пришёл\\n\";\n    }\n    ~Guest() {\n        std::cout << name << \" ушёл\\n\";\n    }\nprivate:\n    std::string name;\n};\n\nint main() {\n    Guest a(\"Али\");\n    {\n        Guest b(\"Борис\");\n        std::cout << \"внутри блока\\n\";\n    }\n    std::cout << \"конец main\\n\";\n}\n// Али пришёл\n// Борис пришёл\n// внутри блока\n// Борис ушёл\n// конец main\n// Али ушёл\n```\nВызывать деструктор самим не нужно. Он сработает, как бы ни закончился блок: до конца, через `return` или `break`.\n\nОбъект в куче живёт иначе: блок ему не указ. Деструктор вызовет только `delete`. Забыли `delete` — не будет ни деструктора, ни освобождения памяти.\n\nДеструктор нужен не каждому классу. Поля-строки и поля-векторы убирают за собой сами.\n\n## RAII\nМногие вещи нужно не только взять, но и вернуть: память, открытый файл, соединение с базой. Люди забывают возвращать. Особенно легко забыть, когда из функции есть несколько выходов.\n\nИдея C++ проста: **взять в конструкторе, вернуть в деструкторе**. Раз деструктор вызывается сам, забыть невозможно. Этот приём называют **RAII** (от английского «получение ресурса — это инициализация»).\n\nЗавернём массив из кучи в класс:\n```cpp\n#include <iostream>\n\nclass IntArray {\npublic:\n    IntArray(int size) : size(size), data(new int[size]{}) {\n    }\n    ~IntArray() {\n        delete[] data; // вернули память\n    }\n    void set(int i, int value) {\n        data[i] = value;\n    }\n    int sum() const {\n        int total = 0;\n        for (int i = 0; i < size; i++) {\n            total += data[i];\n        }\n        return total;\n    }\nprivate:\n    int size = 0;\n    int* data = nullptr;\n};\n\nint main() {\n    IntArray a(3);\n    a.set(0, 10);\n    a.set(2, 5);\n    std::cout << a.sum() << \"\\n\"; // 15\n}   // здесь память освобождается сама\n```\nТот, кто пользуется `IntArray`, не видит ни `new`, ни `delete`. Именно так устроены `std::vector` и `std::string`.\n\nRAII подходит не только для памяти. Вот объект, который в начале блока включает режим, а в конце обязательно выключает:\n```cpp\n#include <iostream>\n\nclass SilentMode {\npublic:\n    SilentMode(bool& sound) : sound(sound) {\n        sound = false;\n    }\n    ~SilentMode() {\n        sound = true;\n    }\nprivate:\n    bool& sound;\n};\n\nint main() {\n    bool sound = true;\n    {\n        SilentMode guard(sound);\n        std::cout << sound << \"\\n\"; // 0\n    }\n    std::cout << sound << \"\\n\";     // 1\n}\n```\nТакие объекты называют **стражами** (по-английски guard). Дайте стражу имя: безымянный объект `SilentMode(sound);` исчез бы в той же строке.\n\n## Копирующий конструктор и присваивание\nОбъекты можно копировать. За это отвечают два специальных метода:\n- **копирующий конструктор** создаёт **новый** объект по образцу другого;\n- **копирующее присваивание** заменяет содержимое **уже существующего** объекта.\n\n```cpp\n#include <iostream>\n#include <string>\n\nclass Note {\npublic:\n    Note() {\n    }\n    Note(const Note& other) : text(other.text) {\n        std::cout << \"копия\\n\";\n    }\n    Note& operator=(const Note& other) {\n        text = other.text;\n        std::cout << \"присваивание\\n\";\n        return *this;\n    }\nprivate:\n    std::string text;\n};\n\nvoid show(Note n) {\n}\n\nint main() {\n    Note a;\n    Note b = a; // копия\n    b = a;      // присваивание\n    show(a);    // копия\n}\n```\nЗнак `=` в строке `Note b = a;` не должен сбивать с толку: объекта `b` ещё нет, поэтому работает конструктор. А в строке `b = a;` он уже есть. Передача по значению тоже создаёт копию, вот почему большие объекты передают по `const` ссылке.\n\nЕсли эти методы не написать, компилятор создаст их сам. Его версия копирует поля одно за другим. Для чисел, строк и векторов это именно то, что нужно.\n\n## Глубокое копирование\nА теперь вспомним `IntArray`, в котором поле — указатель. Автоматическая копия скопирует **адрес**, а не сам массив:\n```text\nIntArray a(3);\nIntArray b = a;   // b.data и a.data — один и тот же массив!\nb.set(0, 99);     // изменился и a\n// в конце оба деструктора сделают delete[] для одного адреса:\n// двойное освобождение, неопределённое поведение\n```\nЭто **поверхностное копирование**. Представьте, что вместо второй квартиры вам сделали второй ключ от той же. Двое жильцов будут мешать друг другу, а потом каждый попробует её продать.\n\nНужно **глубокое копирование**: взять новую память и перенести значения.\n```cpp\n#include <iostream>\n\nclass IntArray {\npublic:\n    IntArray(int size) : size(size), data(new int[size]{}) {\n    }\n    ~IntArray() {\n        delete[] data;\n    }\n    IntArray(const IntArray& other) : size(other.size), data(new int[other.size]) {\n        for (int i = 0; i < size; i++) {\n            data[i] = other.data[i];\n        }\n    }\n    IntArray& operator=(const IntArray& other) {\n        if (this == &other) {\n            return *this; // присваивание самому себе\n        }\n        int* fresh = new int[other.size];\n        for (int i = 0; i < other.size; i++) {\n            fresh[i] = other.data[i];\n        }\n        delete[] data;    // старый массив больше не нужен\n        data = fresh;\n        size = other.size;\n        return *this;\n    }\n    void set(int i, int value) {\n        data[i] = value;\n    }\n    int get(int i) const {\n        return data[i];\n    }\nprivate:\n    int size = 0;\n    int* data = nullptr;\n};\n\nint main() {\n    IntArray a(3);\n    a.set(0, 1);\n    IntArray b = a;\n    b.set(0, 99);\n    std::cout << a.get(0) << \" \" << b.get(0) << \"\\n\"; // 1 99\n    a = b;\n    std::cout << a.get(0) << \"\\n\"; // 99\n}\n```\nВ присваивании три обязательные части:\n- проверка `this == &other` — на случай `a = a`;\n- освобождение старой памяти, иначе она утечёт;\n- `return *this`, чтобы работала цепочка `a = b = c`.\n\nСначала берём новую память, потом отпускаем старую. Если память вдруг не дадут, объект останется целым.\n\n## Правило трёх и правило нуля\nДеструктор, копирующий конструктор и копирующее присваивание ходят вместе. **Правило трёх**: если вам понадобился один из них, почти наверняка нужны все три. Написали `delete` в деструкторе и забыли про копирование — получите двойное освобождение.\n\nИногда копировать объект вообще бессмысленно: что такое копия открытого файла или стража? Тогда копирование запрещают словом `delete`:\n```cpp\nclass Guard {\npublic:\n    Guard() {}\n    ~Guard() {}\n    Guard(const Guard&) = delete;\n    Guard& operator=(const Guard&) = delete;\n};\nGuard a;\nGuard b = a; // ошибка компиляции: копирование запрещено\n```\nЗдесь `= delete` не освобождает память, а говорит: «такого метода нет». Бывает и обратная запись, `= default`: «сделай обычную версию сам».\n\nА лучше всего **правило нуля**: устройте класс так, чтобы не писать ни одного из трёх методов. Храните данные в полях, которые умеют всё сами:\n```cpp\n#include <iostream>\n#include <vector>\n\nclass Marks {\npublic:\n    void add(int x) {\n        data.push_back(x);\n    }\n    std::size_t count() const {\n        return data.size();\n    }\nprivate:\n    std::vector<int> data; // сам копируется и сам освобождается\n};\n\nint main() {\n    Marks a;\n    a.add(5);\n    Marks b = a;\n    b.add(4);\n    std::cout << a.count() << \" \" << b.count() << \"\\n\"; // 1 2\n}\n```\n\n> В обычной работе следуйте правилу нуля. Правило трёх понадобится, когда вы сами пишете класс, который чем-то владеет.\n\n## Порядок разрушения\nОбъекты исчезают в порядке, **обратном** созданию. Это похоже на стопку книг: положили последней — сняли первой.\n```cpp\n#include <iostream>\n#include <string>\n\nclass Part {\npublic:\n    Part(const std::string& name) : name(name) {\n        std::cout << \"+\" << name << \" \";\n    }\n    ~Part() {\n        std::cout << \"-\" << name << \" \";\n    }\nprivate:\n    std::string name;\n};\n\nclass Car {\npublic:\n    Car() : engine(\"мотор\"), wheels(\"колёса\") {\n        std::cout << \"+машина \";\n    }\n    ~Car() {\n        std::cout << \"-машина \";\n    }\nprivate:\n    Part engine;\n    Part wheels;\n};\n\nint main() {\n    Car c;\n}\n// +мотор +колёса +машина -машина -колёса -мотор\n```\nСначала создаются поля в порядке описания, затем выполняется тело конструктора. При разрушении всё наоборот: тело деструктора, потом поля с конца.\n\nТакой порядок логичен. Объект, созданный позже, мог пользоваться тем, что создано раньше. Значит, и уйти он должен первым.\n\n## Типичные ошибки\n- В классе есть `delete`, но копирование не написано и не запрещено.\n- В присваивании нет проверки на самого себя.\n- Память взята через `new[]`, а деструктор пишет `delete` без скобок.\n- Поле с `new` выделяют в конструкторе, а в деструкторе о нём забывают.\n- Классу без ресурсов пишут пустой деструктор. Он не нужен.\n\n## Итоги\n- Деструктор `~Имя()` выполняется сам, когда объект исчезает.\n- RAII: взять ресурс в конструкторе, вернуть в деструкторе.\n- `T b = a;` — копирующий конструктор, `b = a;` — присваивание.\n- Если поле — указатель на свою память, нужна глубокая копия.\n- Правило трёх: деструктор, копирующий конструктор и присваивание пишут вместе.\n- Правило нуля: с векторами и строками не нужен ни один из них.\n- Разрушение идёт в порядке, обратном созданию.",
  "tasks": [
   {
    "q": "Напишите класс Lamp. Конструктор принимает название комнаты и печатает «название: свет включён», деструктор печатает «название: свет выключен». Функция main уже готова.\n\n\nВходные данные:\nДва слова через пробел — названия комнат.\n\n\nВыходные данные:\nПять строк, которые получаются при работе готовой функции main.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\n// напишите класс Lamp\n\nint main() {\n    std::string a, b;\n    std::cin >> a >> b;\n    Lamp first(a);\n    {\n        Lamp second(b);\n    }\n    std::cout << \"спокойной ночи\\n\";\n}",
    "solution": "#include <iostream>\n#include <string>\n\nclass Lamp {\npublic:\n    Lamp(const std::string& room) : room(room) {\n        std::cout << room << \": свет включён\\n\";\n    }\n    ~Lamp() {\n        std::cout << room << \": свет выключен\\n\";\n    }\nprivate:\n    std::string room;\n};\n\nint main() {\n    std::string a, b;\n    std::cin >> a >> b;\n    Lamp first(a);\n    {\n        Lamp second(b);\n    }\n    std::cout << \"спокойной ночи\\n\";\n}",
    "method": "Второй объект создан во внутреннем блоке и исчезает вместе с ним, до прощания. Первый живёт до конца main. Вызывать деструктор самим не нужно.",
    "tests": [
     {
      "input": "кухня спальня",
      "expected": "кухня: свет включён\nспальня: свет включён\nспальня: свет выключен\nспокойной ночи\nкухня: свет выключен"
     },
     {
      "input": "a b",
      "expected": "a: свет включён\nb: свет включён\nb: свет выключен\nспокойной ночи\na: свет выключен"
     },
     {
      "input": "зал зал",
      "expected": "зал: свет включён\nзал: свет включён\nзал: свет выключен\nспокойной ночи\nзал: свет выключен"
     }
    ]
   },
   {
    "q": "Напишите класс Tag для печати вложенных тегов. Конструктор печатает открывающий тег <имя>, деструктор — закрывающий </имя>. Затем рекурсивная функция строит вложенность: для каждого имени создаёт объект и вызывает себя для следующего. В самой середине печатается слово text.\n\n\nВходные данные:\nОдна строка: имена тегов через пробел (от 1 до 20 слов).\n\n\nВыходные данные:\nОдна строка без пробелов: теги в порядке вложенности, слово text и закрывающие теги.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <vector>\n\nclass Tag {\npublic:\n    // конструктор и деструктор\nprivate:\n    std::string name;\n};\n\nvoid build(const std::vector<std::string>& names, std::size_t i) {\n    // если имена кончились, напечатайте text\n    // иначе создайте Tag и вызовите build для i + 1\n}\n\nint main() {\n    std::vector<std::string> names;\n    std::string name;\n    while (std::cin >> name) {\n        names.push_back(name);\n    }\n    build(names, 0);\n    std::cout << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <string>\n#include <vector>\n\nclass Tag {\npublic:\n    Tag(const std::string& name) : name(name) {\n        std::cout << \"<\" << name << \">\";\n    }\n    ~Tag() {\n        std::cout << \"</\" << name << \">\";\n    }\nprivate:\n    std::string name;\n};\n\nvoid build(const std::vector<std::string>& names, std::size_t i) {\n    if (i == names.size()) {\n        std::cout << \"text\";\n        return;\n    }\n    Tag tag(names[i]);\n    build(names, i + 1);\n}\n\nint main() {\n    std::vector<std::string> names;\n    std::string name;\n    while (std::cin >> name) {\n        names.push_back(name);\n    }\n    build(names, 0);\n    std::cout << \"\\n\";\n}",
    "method": "Объект tag живёт до конца своего вызова функции, а тот ждёт окончания вложенного. Поэтому теги закрываются в обратном порядке сами, и забыть закрывающий тег невозможно. Это и есть RAII.",
    "tests": [
     {
      "input": "div p",
      "expected": "<div><p>text</p></div>"
     },
     {
      "input": "b",
      "expected": "<b>text</b>"
     },
     {
      "input": "ul li a",
      "expected": "<ul><li><a>text</a></li></ul>"
     }
    ]
   },
   {
    "q": "Напишите стража ValueGuard. Он запоминает в конструкторе ссылку на число и его старое значение, а в деструкторе возвращает старое значение. Копирование запретите. Функция tryOn временно меняет цену и печатает её.\n\n\nВходные данные:\nДва целых числа через пробел: обычная цена и праздничная (от 1 до 100000).\n\n\nВыходные данные:\nТри строки: «сейчас: » с праздничной ценой, «сейчас: 0» и «после: » с обычной ценой.",
    "lang": "cpp",
    "starter": "#include <iostream>\n\nclass ValueGuard {\npublic:\n    // конструктор, деструктор, запрет копирования\nprivate:\n    int& target;\n    int old = 0;\n};\n\nvoid tryOn(int& price, int temporary) {\n    ValueGuard guard(price);\n    price = temporary;\n    std::cout << \"сейчас: \" << price << \"\\n\";\n    price = 0;\n    std::cout << \"сейчас: \" << price << \"\\n\";\n}\n\nint main() {\n    int price = 0, holiday = 0;\n    std::cin >> price >> holiday;\n    tryOn(price, holiday);\n    std::cout << \"после: \" << price << \"\\n\";\n}",
    "solution": "#include <iostream>\n\nclass ValueGuard {\npublic:\n    ValueGuard(int& target) : target(target), old(target) {\n    }\n    ~ValueGuard() {\n        target = old;\n    }\n    ValueGuard(const ValueGuard&) = delete;\n    ValueGuard& operator=(const ValueGuard&) = delete;\nprivate:\n    int& target;\n    int old = 0;\n};\n\nvoid tryOn(int& price, int temporary) {\n    ValueGuard guard(price);\n    price = temporary;\n    std::cout << \"сейчас: \" << price << \"\\n\";\n    price = 0;\n    std::cout << \"сейчас: \" << price << \"\\n\";\n}\n\nint main() {\n    int price = 0, holiday = 0;\n    std::cin >> price >> holiday;\n    tryOn(price, holiday);\n    std::cout << \"после: \" << price << \"\\n\";\n}",
    "method": "Поле-ссылку можно заполнить только в списке инициализации. Сколько бы раз цену ни меняли внутри функции, деструктор вернёт исходное значение. Копия стража восстановила бы значение второй раз, поэтому копирование запрещено.",
    "tests": [
     {
      "input": "500 450",
      "expected": "сейчас: 450\nсейчас: 0\nпосле: 500"
     },
     {
      "input": "1 2",
      "expected": "сейчас: 2\nсейчас: 0\nпосле: 1"
     },
     {
      "input": "99999 100",
      "expected": "сейчас: 100\nсейчас: 0\nпосле: 99999"
     }
    ]
   },
   {
    "q": "Напишите класс DoubleArray, который владеет массивом дробных чисел в куче: конструктор берёт память, деструктор возвращает. Копирование запретите. Методы: set, average (среднее) и aboveAverage (сколько чисел строго больше среднего).\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 1000). Во второй n дробных чисел через пробел (от -1000 до 1000).\n\n\nВыходные данные:\nДве строки: среднее с двумя знаками после точки и количество чисел больше среднего.",
    "lang": "cpp",
    "starter": "#include <iomanip>\n#include <iostream>\n\nclass DoubleArray {\npublic:\n    // конструктор, деструктор, запрет копирования и методы\nprivate:\n    int size = 0;\n    double* data = nullptr;\n};\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    DoubleArray a(n);\n    for (int i = 0; i < n; i++) {\n        double x = 0;\n        std::cin >> x;\n        a.set(i, x);\n    }\n    std::cout << std::fixed << std::setprecision(2) << a.average() << \"\\n\";\n    std::cout << a.aboveAverage() << \"\\n\";\n}",
    "solution": "#include <iomanip>\n#include <iostream>\n\nclass DoubleArray {\npublic:\n    DoubleArray(int size) : size(size), data(new double[size]{}) {\n    }\n    ~DoubleArray() {\n        delete[] data;\n    }\n    DoubleArray(const DoubleArray&) = delete;\n    DoubleArray& operator=(const DoubleArray&) = delete;\n    void set(int i, double value) {\n        data[i] = value;\n    }\n    double average() const {\n        double sum = 0;\n        for (int i = 0; i < size; i++) {\n            sum += data[i];\n        }\n        return sum / size;\n    }\n    int aboveAverage() const {\n        double middle = average();\n        int count = 0;\n        for (int i = 0; i < size; i++) {\n            if (data[i] > middle) {\n                count++;\n            }\n        }\n        return count;\n    }\nprivate:\n    int size = 0;\n    double* data = nullptr;\n};\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    DoubleArray a(n);\n    for (int i = 0; i < n; i++) {\n        double x = 0;\n        std::cin >> x;\n        a.set(i, x);\n    }\n    std::cout << std::fixed << std::setprecision(2) << a.average() << \"\\n\";\n    std::cout << a.aboveAverage() << \"\\n\";\n}",
    "method": "Вся работа с new и delete спрятана в классе, main о ней не знает. Раз класс владеет памятью, с копированием нужно решить явно: здесь копии не нужны, и мы их запретили. Иначе автоматическая копия привела бы к двойному освобождению.",
    "tests": [
     {
      "input": "4\n1 2 3 4",
      "expected": "2.50\n2"
     },
     {
      "input": "1\n-7.5",
      "expected": "-7.50\n0"
     },
     {
      "input": "3\n0.5 0.5 2",
      "expected": "1.00\n1"
     }
    ]
   },
   {
    "q": "Класс Document владеет массивом чисел, но копирующий конструктор не написан: копия и оригинал делят одну память. Добавьте глубокое копирование. Функцию main не меняйте.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Во второй n целых чисел (от -1000 до 1000). В третьей два целых числа: индекс (от 0 до n-1) и новое значение.\n\n\nВыходные данные:\nДве строки: «оригинал: » и числа через пробел, затем «копия: » и числа копии, в которой заменён один элемент.",
    "lang": "cpp",
    "starter": "#include <iostream>\n\nclass Document {\npublic:\n    Document(int size) : size(size), data(new int[size]{}) {\n    }\n    ~Document() {\n        delete[] data;\n    }\n    // добавьте копирующий конструктор\n    Document& operator=(const Document&) = delete;\n    void set(int i, int value) {\n        data[i] = value;\n    }\n    void show() const {\n        for (int i = 0; i < size; i++) {\n            std::cout << \" \" << data[i];\n        }\n        std::cout << \"\\n\";\n    }\nprivate:\n    int size = 0;\n    int* data = nullptr;\n};\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    Document original(n);\n    for (int i = 0; i < n; i++) {\n        int x = 0;\n        std::cin >> x;\n        original.set(i, x);\n    }\n    int index = 0, value = 0;\n    std::cin >> index >> value;\n    Document copy = original;\n    copy.set(index, value);\n    std::cout << \"оригинал:\";\n    original.show();\n    std::cout << \"копия:\";\n    copy.show();\n}",
    "solution": "#include <iostream>\n\nclass Document {\npublic:\n    Document(int size) : size(size), data(new int[size]{}) {\n    }\n    ~Document() {\n        delete[] data;\n    }\n    Document(const Document& other) : size(other.size), data(new int[other.size]) {\n        for (int i = 0; i < size; i++) {\n            data[i] = other.data[i];\n        }\n    }\n    Document& operator=(const Document&) = delete;\n    void set(int i, int value) {\n        data[i] = value;\n    }\n    void show() const {\n        for (int i = 0; i < size; i++) {\n            std::cout << \" \" << data[i];\n        }\n        std::cout << \"\\n\";\n    }\nprivate:\n    int size = 0;\n    int* data = nullptr;\n};\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    Document original(n);\n    for (int i = 0; i < n; i++) {\n        int x = 0;\n        std::cin >> x;\n        original.set(i, x);\n    }\n    int index = 0, value = 0;\n    std::cin >> index >> value;\n    Document copy = original;\n    copy.set(index, value);\n    std::cout << \"оригинал:\";\n    original.show();\n    std::cout << \"копия:\";\n    copy.show();\n}",
    "method": "Автоматическая копия взяла бы только адрес, и изменение копии испортило бы оригинал, а память освободилась бы дважды. Копирующий конструктор берёт новый массив такого же размера и переносит числа.",
    "tests": [
     {
      "input": "3\n1 2 3\n1 99",
      "expected": "оригинал: 1 2 3\nкопия: 1 99 3"
     },
     {
      "input": "1\n5\n0 -5",
      "expected": "оригинал: 5\nкопия: -5"
     },
     {
      "input": "4\n0 0 0 0\n3 7",
      "expected": "оригинал: 0 0 0 0\nкопия: 0 0 0 7"
     }
    ]
   },
   {
    "q": "Посчитайте лишние копии. Напишите класс Photo, у которого копирующий конструктор увеличивает статический счётчик копий. Функция byValue принимает фото по значению, функция byReference — по константной ссылке. Команда value вызывает первую, ref — вторую, twin создаёт новое фото из готового.\n\n\nВходные данные:\nКоманды через пробел до конца ввода (от 1 до 100 слов): value, ref или twin.\n\n\nВыходные данные:\nОдна строка «Копий: K».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\nclass Photo {\npublic:\n    // конструктор по умолчанию, копирующий конструктор, метод getCopies\nprivate:\n    inline static int copies = 0;\n};\n\n// напишите функции byValue и byReference\n\nint main() {\n    Photo photo;\n    std::string command;\n    while (std::cin >> command) {\n        // выполните команду\n    }\n}",
    "solution": "#include <iostream>\n#include <string>\n\nclass Photo {\npublic:\n    Photo() {\n    }\n    Photo(const Photo&) {\n        copies++;\n    }\n    static int getCopies() {\n        return copies;\n    }\nprivate:\n    inline static int copies = 0;\n};\n\nvoid byValue(Photo p) {\n}\n\nvoid byReference(const Photo& p) {\n}\n\nint main() {\n    Photo photo;\n    std::string command;\n    while (std::cin >> command) {\n        if (command == \"value\") {\n            byValue(photo);\n        } else if (command == \"ref\") {\n            byReference(photo);\n        } else {\n            Photo twin = photo;\n        }\n    }\n    std::cout << \"Копий: \" << Photo::getCopies() << \"\\n\";\n}",
    "method": "Копирующий конструктор работает при создании объекта из другого и при передаче по значению. Передача по ссылке копии не делает. Как только написан любой конструктор, пустой компилятор сам не добавит, поэтому конструктор по умолчанию пишем явно.",
    "tests": [
     {
      "input": "value ref value",
      "expected": "Копий: 2"
     },
     {
      "input": "ref ref ref",
      "expected": "Копий: 0"
     },
     {
      "input": "twin value ref twin",
      "expected": "Копий: 3"
     }
    ]
   },
   {
    "q": "Напишите класс Session, который считает живые объекты. Счётчик увеличивают обычный и копирующий конструкторы, а уменьшает деструктор. Сессии хранятся в векторе. Команда open добавляет сессию, close убирает последнюю (если она есть), clear закрывает все.\n\n\nВходные данные:\nКоманды через пробел до конца ввода (от 1 до 100 слов): open, close или clear.\n\n\nВыходные данные:\nПосле каждой команды количество живых объектов. Числа через пробел в одной строке.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <vector>\n\nclass Session {\npublic:\n    // два конструктора, деструктор и метод getAlive\nprivate:\n    inline static int alive = 0;\n};\n\nint main() {\n    std::vector<Session> sessions;\n    // выполните команды; после каждой выведите Session::getAlive()\n}",
    "solution": "#include <iostream>\n#include <string>\n#include <vector>\n\nclass Session {\npublic:\n    Session() {\n        alive++;\n    }\n    Session(const Session&) {\n        alive++;\n    }\n    ~Session() {\n        alive--;\n    }\n    static int getAlive() {\n        return alive;\n    }\nprivate:\n    inline static int alive = 0;\n};\n\nint main() {\n    std::vector<Session> sessions;\n    std::string command;\n    bool first = true;\n    while (std::cin >> command) {\n        if (command == \"open\") {\n            sessions.push_back(Session());\n        } else if (command == \"close\") {\n            if (!sessions.empty()) {\n                sessions.pop_back();\n            }\n        } else {\n            sessions.clear();\n        }\n        if (!first) {\n            std::cout << \" \";\n        }\n        first = false;\n        std::cout << Session::getAlive();\n    }\n    std::cout << \"\\n\";\n}",
    "method": "Вектор при росте копирует элементы на новое место и разрушает старые. Поэтому копирующий конструктор тоже обязан увеличивать счётчик, иначе число ушло бы в минус. Временный объект Session() исчезает сразу после команды, и остаётся только его копия в векторе.",
    "tests": [
     {
      "input": "open open close",
      "expected": "1 2 1"
     },
     {
      "input": "close open clear",
      "expected": "0 1 0"
     },
     {
      "input": "open open open open open clear open",
      "expected": "1 2 3 4 5 0 1"
     }
    ]
   },
   {
    "q": "Сделайте редактор с отменой. Класс Editor хранит строки текста в векторе. Он следует правилу нуля, поэтому копируется сам. Перед каждым изменением программа сохраняет копию редактора в историю. Команда undo возвращает последнее сохранённое состояние.\n\n\nВходные данные:\nВ первой строке целое число m (от 1 до 100). Дальше m команд: «add слово» — добавить строку, «del» — удалить последнюю строку, «undo» — отменить последнее изменение. Команды del при пустом тексте и undo при пустой истории ничего не делают и в историю не попадают.\n\n\nВыходные данные:\nСтроки текста после всех команд, каждая на своей строке. В последней строке «Отмен доступно: K».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <vector>\n\nclass Editor {\npublic:\n    // add, removeLast, empty, show\nprivate:\n    std::vector<std::string> lines;\n};\n\nint main() {\n    Editor editor;\n    std::vector<Editor> history;\n    // выполните команды\n}",
    "solution": "#include <iostream>\n#include <string>\n#include <vector>\n\nclass Editor {\npublic:\n    void add(const std::string& line) {\n        lines.push_back(line);\n    }\n    void removeLast() {\n        lines.pop_back();\n    }\n    bool empty() const {\n        return lines.empty();\n    }\n    void show() const {\n        for (const std::string& line : lines) {\n            std::cout << line << \"\\n\";\n        }\n    }\nprivate:\n    std::vector<std::string> lines;\n};\n\nint main() {\n    Editor editor;\n    std::vector<Editor> history;\n    int m = 0;\n    std::cin >> m;\n    for (int i = 0; i < m; i++) {\n        std::string command;\n        std::cin >> command;\n        if (command == \"add\") {\n            std::string line;\n            std::cin >> line;\n            history.push_back(editor);\n            editor.add(line);\n        } else if (command == \"del\") {\n            if (!editor.empty()) {\n                history.push_back(editor);\n                editor.removeLast();\n            }\n        } else if (!history.empty()) {\n            editor = history.back();\n            history.pop_back();\n        }\n    }\n    editor.show();\n    std::cout << \"Отмен доступно: \" << history.size() << \"\\n\";\n}",
    "method": "Копия редактора независима, потому что вектор внутри копируется глубоко. Ни деструктора, ни копирующих методов писать не пришлось. В push_back работает копирующий конструктор, а в строке editor = history.back() — присваивание.",
    "tests": [
     {
      "input": "5\nadd one\nadd two\ndel\nundo\nadd three",
      "expected": "one\ntwo\nthree\nОтмен доступно: 3"
     },
     {
      "input": "3\nundo\ndel\nadd x",
      "expected": "x\nОтмен доступно: 1"
     },
     {
      "input": "4\nadd a\nundo\nundo\ndel",
      "expected": "Отмен доступно: 0"
     }
    ]
   },
   {
    "q": "Покажите порядок рождения и разрушения. У класса Room есть название, конструктор печатает «+название», деструктор «-название». Класс House содержит два поля Room, а его конструктор и деструктор печатают «+дом» и «-дом». Создайте дом, затем во внутреннем блоке отдельную комнату, затем после блока ещё одну.\n\n\nВходные данные:\nЧетыре слова через пробел: первая и вторая комнаты дома, комната из внутреннего блока, комната после блока.\n\n\nВыходные данные:\nДесять строк с событиями в том порядке, в котором они происходят.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\n// напишите классы Room и House\n\nint main() {\n    std::string a, b, c, d;\n    std::cin >> a >> b >> c >> d;\n    House house(a, b);\n    {\n        Room inner(c);\n    }\n    Room last(d);\n}",
    "solution": "#include <iostream>\n#include <string>\n\nclass Room {\npublic:\n    Room(const std::string& name) : name(name) {\n        std::cout << \"+\" << name << \"\\n\";\n    }\n    ~Room() {\n        std::cout << \"-\" << name << \"\\n\";\n    }\nprivate:\n    std::string name;\n};\n\nclass House {\npublic:\n    House(const std::string& a, const std::string& b) : first(a), second(b) {\n        std::cout << \"+дом\\n\";\n    }\n    ~House() {\n        std::cout << \"-дом\\n\";\n    }\nprivate:\n    Room first;\n    Room second;\n};\n\nint main() {\n    std::string a, b, c, d;\n    std::cin >> a >> b >> c >> d;\n    House house(a, b);\n    {\n        Room inner(c);\n    }\n    Room last(d);\n}",
    "method": "Поля создаются до тела конструктора, поэтому дом сообщает о себе после комнат. У Room нет конструктора по умолчанию, и заполнить такие поля можно только в списке инициализации. В конце main всё идёт в обратном порядке: сначала last, затем дом и его поля с конца.",
    "tests": [
     {
      "input": "кухня зал чулан гараж",
      "expected": "+кухня\n+зал\n+дом\n+чулан\n-чулан\n+гараж\n-гараж\n-дом\n-зал\n-кухня"
     },
     {
      "input": "a b c d",
      "expected": "+a\n+b\n+дом\n+c\n-c\n+d\n-d\n-дом\n-b\n-a"
     },
     {
      "input": "1 2 3 4",
      "expected": "+1\n+2\n+дом\n+3\n-3\n+4\n-4\n-дом\n-2\n-1"
     }
    ]
   },
   {
    "q": "Напишите свой вектор целых чисел MyVector по правилу трёх. Память в куче: вначале место для 1 числа, при нехватке оно удваивается. Нужны деструктор, глубокие копирующий конструктор и присваивание, методы push и show. Вектор std::vector не используйте. В программе два объекта: a и b.\n\n\nВходные данные:\nВ первой строке целое число m (от 1 до 100). Дальше m команд: «push a x» — добавить число x в a (или в b), «copy a b» — записать в b содержимое a (возможно «copy b a» и даже «copy a a»), «show a» — вывести вектор. Числа от -1000 до 1000.\n\n\nВыходные данные:\nДля каждой команды show строка: числа через пробел или слово «пусто».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\nclass MyVector {\npublic:\n    MyVector() : size(0), capacity(1), data(new int[1]) {\n    }\n    // деструктор, копирующий конструктор, присваивание, push, show\nprivate:\n    int size;\n    int capacity;\n    int* data;\n};\n\nint main() {\n    MyVector a;\n    MyVector b = a;\n    // выполните команды\n}",
    "solution": "#include <iostream>\n#include <string>\n\nclass MyVector {\npublic:\n    MyVector() : size(0), capacity(1), data(new int[1]) {\n    }\n    ~MyVector() {\n        delete[] data;\n    }\n    MyVector(const MyVector& other)\n        : size(other.size), capacity(other.capacity), data(copyOf(other)) {\n    }\n    MyVector& operator=(const MyVector& other) {\n        if (this == &other) {\n            return *this;\n        }\n        int* fresh = copyOf(other);\n        delete[] data;\n        data = fresh;\n        size = other.size;\n        capacity = other.capacity;\n        return *this;\n    }\n    void push(int x) {\n        if (size == capacity) {\n            capacity *= 2;\n            int* bigger = copyOf(*this);\n            delete[] data;\n            data = bigger;\n        }\n        data[size] = x;\n        size++;\n    }\n    void show() const {\n        if (size == 0) {\n            std::cout << \"пусто\";\n        }\n        for (int i = 0; i < size; i++) {\n            if (i > 0) {\n                std::cout << \" \";\n            }\n            std::cout << data[i];\n        }\n        std::cout << \"\\n\";\n    }\nprivate:\n    static int* copyOf(const MyVector& v) {\n        int* fresh = new int[v.capacity];\n        for (int i = 0; i < v.size; i++) {\n            fresh[i] = v.data[i];\n        }\n        return fresh;\n    }\n    int size;\n    int capacity;\n    int* data;\n};\n\nint main() {\n    MyVector a;\n    MyVector b = a;\n    int m = 0;\n    std::cin >> m;\n    for (int i = 0; i < m; i++) {\n        std::string command, name;\n        std::cin >> command >> name;\n        MyVector& v = name == \"a\" ? a : b;\n        if (command == \"push\") {\n            int x = 0;\n            std::cin >> x;\n            v.push(x);\n        } else if (command == \"copy\") {\n            std::string target;\n            std::cin >> target;\n            (target == \"a\" ? a : b) = v;\n        } else {\n            v.show();\n        }\n    }\n}",
    "method": "Перенос чисел в новую память нужен трижды, поэтому он вынесен в закрытый метод copyOf. В присваивании проверяем this == &other: без этого «copy a a» делало бы пустую работу, а в другом порядке команд испортило бы данные. Новую память берём до освобождения старой. Поля описаны в том же порядке, что и в списке инициализации.",
    "tests": [
     {
      "input": "6\npush a 1\npush a 2\ncopy a b\npush a 3\nshow a\nshow b",
      "expected": "1 2 3\n1 2"
     },
     {
      "input": "4\nshow b\npush b 7\ncopy b b\nshow b",
      "expected": "пусто\n7"
     },
     {
      "input": "8\npush a 1\npush b 5\npush b 6\npush b 7\ncopy b a\npush a 8\nshow a\nshow b",
      "expected": "5 6 7 8\n5 6 7"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Когда вызывается деструктор обычного объекта?",
    "o": [
     "Когда его вызовет программист",
     "Сразу после конструктора",
     "Когда заканчивается блок, в котором он создан",
     "Только при ошибке"
    ],
    "a": 2,
    "e": "Компилятор вставляет вызов сам, в том числе перед ранним return."
   },
   {
    "q": "Как записать деструктор класса File?",
    "o": [
     "~File()",
     "delete File()",
     "void File()",
     "File::end()"
    ],
    "a": 0,
    "e": "Знак ~ и имя класса, без параметров и типа результата."
   },
   {
    "q": "В чём идея RAII?",
    "o": [
     "Писать delete в конце каждой функции",
     "Взять ресурс в конструкторе, вернуть в деструкторе",
     "Хранить все данные в одном классе",
     "Никогда не создавать объекты в функции"
    ],
    "a": 1,
    "e": "Раз деструктор вызывается сам, забыть освободить ресурс нельзя."
   },
   {
    "q": "Что работает в строке Note b = a;, если a — объект класса Note?",
    "o": [
     "Копирующее присваивание",
     "Деструктор объекта a",
     "Копирующий конструктор",
     "Конструктор по умолчанию"
    ],
    "a": 2,
    "e": "Объекта b ещё не было, он создаётся по образцу a."
   },
   {
    "q": "Чем опасна автоматическая копия класса с полем int* data и delete[] в деструкторе?",
    "o": [
     "Копия получится слишком большой",
     "Копия будет пустой",
     "Две копии освободят одну и ту же память",
     "Программа не соберётся"
    ],
    "a": 2,
    "e": "Скопируется только адрес, и память освободится дважды."
   },
   {
    "q": "Что такое глубокое копирование?",
    "o": [
     "Копирование всех файлов программы",
     "Копирование только указателя",
     "Новая память и перенос в неё значений",
     "Копирование с проверкой типов"
    ],
    "a": 2,
    "e": "После него копия и оригинал не зависят друг от друга."
   },
   {
    "q": "Что входит в правило трёх?",
    "o": [
     "Конструктор, геттер и сеттер",
     "Деструктор, копирующий конструктор и присваивание",
     "public, private и protected",
     "new, delete и nullptr"
    ],
    "a": 1,
    "e": "Если нужен один из них, почти всегда нужны все."
   },
   {
    "q": "Что советует правило нуля?",
    "o": [
     "Обнулять все поля в деструкторе",
     "Хранить данные в полях, которые всё умеют сами",
     "Не использовать классы",
     "Инициализировать числа нулём"
    ],
    "a": 1,
    "e": "С std::vector и std::string специальные методы писать не нужно."
   },
   {
    "q": "Объекты a, b, c созданы в одном блоке по порядку. Как они разрушатся?",
    "o": [
     "a, b, c",
     "Все одновременно",
     "В случайном порядке",
     "c, b, a"
    ],
    "a": 3,
    "e": "Порядок разрушения обратен порядку создания."
   },
   {
    "q": "Что означает Guard(const Guard&) = delete;?",
    "o": [
     "Освобождение памяти объекта",
     "Копирование объектов запрещено",
     "Удаление класса из программы",
     "Вызов деструктора"
    ],
    "a": 1,
    "e": "Попытка скопировать такой объект не пройдёт компиляцию."
   }
  ]
 },
 {
  "id": "cpp-3-6",
  "body": "## Зачем перегружать операторы\nСложить два числа легко: `a + b`. Строки тоже складываются знаком `+`, хотя строка — это класс. Значит, можно научить этому и свои классы. Сравните две записи:\n```text\nMoney total = price.plus(tax).plus(delivery);\nMoney total = price + tax + delivery;\n```\nВторая читается сразу. **Перегрузка операторов** — это возможность сказать компилятору, что означают знаки `+`, `==`, `<<` и другие для ваших типов.\n\nОператор — обычная функция с особым именем: слово `operator` и знак. Компилятор заменяет `a + b` на вызов `operator+(a, b)`.\n\nОграничения такие:\n- новый знак придумать нельзя, только наделить смыслом существующий;\n- хотя бы один операнд должен быть вашим типом: сложение двух `int` не переделать;\n- порядок действий остаётся прежним: `*` по-прежнему раньше `+`.\n\n> Оператор должен делать то, чего от него ждут. Если + вычитает или печатает на экран, коллеги вас не поймут. Сомневаетесь — дайте обычному методу понятное имя.\n\n## operator+ и operator-\nНачнём с вектора на плоскости. Сумма двух векторов — новый вектор, а слагаемые не меняются. Поэтому метод помечен `const` и возвращает результат по значению:\n```cpp\n#include <iostream>\n\nstruct Vec {\n    int x = 0;\n    int y = 0;\n    Vec operator+(const Vec& other) const {\n        return {x + other.x, y + other.y};\n    }\n    Vec operator-(const Vec& other) const {\n        return {x - other.x, y - other.y};\n    }\n    Vec operator-() const { // знак минус перед вектором\n        return {-x, -y};\n    }\n    Vec& operator+=(const Vec& other) {\n        x += other.x;\n        y += other.y;\n        return *this;       // изменили себя\n    }\n};\n\nVec operator*(const Vec& v, int k) { // свободная функция\n    return {v.x * k, v.y * k};\n}\n\nint main() {\n    Vec a{1, 2}, b{3, 4};\n    Vec c = a + b * 2;\n    std::cout << c.x << \" \" << c.y << \"\\n\"; // 7 10\n    a += b;\n    std::cout << a.x << \" \" << (-a).y << \"\\n\"; // 4 -6\n}\n```\nОператор можно описать двумя способами:\n- **метод класса**: левый операнд — сам объект, в параметре только правый;\n- **свободная функция**: в параметрах оба операнда.\n\nВыражение `a + b` — это `a.operator+(b)`, если `+` описан как метод.\n\nОператор `+=` не следует из `+` сам по себе, его пишут отдельно. Он меняет левый операнд и возвращает ссылку на него.\n\nЕщё два полезных знака — `++` и `--`. Префиксный `++x` записывают как `operator++()`. Он увеличивает объект и возвращает `*this` по ссылке:\n```cpp\nstruct Level {\n    int value = 1;\n    Level& operator++() {\n        value++;\n        return *this;\n    }\n};\nLevel l;\n++l;\n++l;\nstd::cout << l.value << \"\\n\"; // 3\n```\n\n## operator== и operator<=>\nСами по себе структуры не сравниваются: `a == b` не соберётся. Чаще всего объекты равны, когда равны все поля. Компилятор напишет такое сравнение сам, если его попросить словом `= default`:\n```cpp\nstruct Point {\n    int x = 0;\n    int y = 0;\n    bool operator==(const Point& other) const = default;\n};\nPoint a{1, 2}, b{1, 2}, c{1, 5};\nstd::cout << (a == b) << (a == c) << (a != c) << \"\\n\"; // 101\n```\nОператор `!=` описывать не нужно: он получается из `==`.\n\nДля сравнений `<`, `>`, `<=`, `>=` есть один общий оператор `<=>`. За форму его прозвали «космическим кораблём». Он отвечает сразу на три вопроса: меньше, равно или больше. С `= default` поля сравниваются по порядку описания: сначала первые, при равенстве — вторые и так далее:\n```cpp\n#include <compare>\n#include <iostream>\n\nstruct Version {\n    int major = 0;\n    int minor = 0;\n    int patch = 0;\n    auto operator<=>(const Version& other) const = default;\n};\n\nint main() {\n    Version a{1, 9, 5}, b{1, 10, 0};\n    std::cout << (a < b) << (a >= b) << (a == b) << \"\\n\"; // 100\n}\n```\nОдна строка дала все шесть сравнений, включая `==`. Поэтому важные поля описывайте первыми. Библиотека `<compare>` нужна для типа результата.\n\nЕсли порядок особый, напишите тело сами. Тогда `==` придётся описать отдельно:\n```cpp\n#include <compare>\n#include <iostream>\n#include <string>\n\nstruct Player {\n    std::string name;\n    int score = 0;\n    auto operator<=>(const Player& other) const {\n        return score <=> other.score; // сравниваем только очки\n    }\n    bool operator==(const Player& other) const {\n        return score == other.score;\n    }\n};\n\nint main() {\n    Player a{\"Анна\", 70}, b{\"Али\", 90};\n    std::cout << (a < b) << \"\\n\"; // 1\n}\n```\n\n## operator<< для вывода\nХочется писать `std::cout << point`. Слева стоит `std::cout`, это чужой класс, добавить в него метод нельзя. Значит, нужна свободная функция:\n```cpp\n#include <iostream>\n\nstruct Point {\n    int x = 0;\n    int y = 0;\n};\n\nstd::ostream& operator<<(std::ostream& out, const Point& p) {\n    out << \"(\" << p.x << \", \" << p.y << \")\";\n    return out;\n}\n\nint main() {\n    Point a{1, 2}, b{3, 4};\n    std::cout << a << \" и \" << b << \"\\n\"; // (1, 2) и (3, 4)\n}\n```\nРазберём:\n- `std::ostream` — тип потока вывода, `std::cout` — один из таких потоков;\n- поток передают по ссылке, копировать его нельзя;\n- внутри пишут в `out`, а не в `std::cout`: позже тот же код выведет объект и в файл;\n- `return out` нужен для цепочки: следующий `<<` продолжит в тот же поток.\n\nПеревод строки внутри не ставьте, пусть решает тот, кто печатает. Для ввода так же пишут `operator>>` с типом `std::istream&` и неконстантным объектом.\n\n## friend\nЕсли поля закрыты, свободная функция их не увидит. Класс может назвать её **другом**, и тогда доступ откроется:\n```cpp\n#include <iostream>\n\nclass Money {\npublic:\n    Money(long long rubles, int kopecks) : total(rubles * 100 + kopecks) {\n    }\n    friend std::ostream& operator<<(std::ostream& out, const Money& m) {\n        out << m.total / 100 << \".\" << m.total % 100 / 10 << m.total % 10;\n        return out;\n    }\nprivate:\n    long long total = 0;\n};\n\nint main() {\n    std::cout << Money(12, 5) << \"\\n\"; // 12.05\n}\n```\nФункция с `friend` — не метод, хотя и записана внутри класса: у неё нет `this`. Дружба — исключение из правил, поэтому не раздавайте её без нужды. Обычно она нужна именно для `<<` и `>>`.\n\n## operator[] и operator()\nКвадратные скобки делают из вашего класса контейнер. Обычно пишут две версии: одна возвращает ссылку и позволяет менять, вторая `const` и только читает:\n```cpp\n#include <iostream>\n#include <vector>\n\nclass Shelf {\npublic:\n    Shelf(int size) : items(size, 0) {\n    }\n    int& operator[](int i) {\n        return items.at(i);\n    }\n    int operator[](int i) const {\n        return items.at(i);\n    }\nprivate:\n    std::vector<int> items;\n};\n\nint main() {\n    Shelf s(3);\n    s[1] = 42; // работает, потому что вернулась ссылка\n    const Shelf& view = s;\n    std::cout << view[1] << \" \" << view[0] << \"\\n\"; // 42 0\n}\n```\nКруглые скобки позволяют **вызывать объект как функцию**. Такой объект называют **функтором**. От обычной функции он отличается тем, что помнит свои данные:\n```cpp\n#include <iostream>\n\nclass Discount {\npublic:\n    Discount(int percent) : percent(percent) {\n    }\n    int operator()(int price) const {\n        return price - price * percent / 100;\n    }\nprivate:\n    int percent = 0;\n};\n\nint main() {\n    Discount sale(20), vip(50);\n    std::cout << sale(1000) << \" \" << vip(1000) << \"\\n\"; // 800 500\n}\n```\nПараметров у `operator()` может быть сколько угодно. Поэтому раньше через него брали элемент таблицы: `m(1, 2)`. Функторы ещё встретятся вам, когда мы дойдём до алгоритмов и лямбд.\n\n## explicit\nКонструктор с одним параметром умеет больше, чем кажется. Компилятор пользуется им, чтобы **незаметно** превратить один тип в другой:\n```cpp\n#include <iostream>\n\nclass Meters {\npublic:\n    Meters(int value) : value(value) {\n    }\n    int get() const {\n        return value;\n    }\nprivate:\n    int value = 0;\n};\n\nvoid run(Meters distance) {\n    std::cout << \"бежим \" << distance.get() << \" м\\n\";\n}\n\nint main() {\n    run(5); // бежим 5 м\n}\n```\nЧисло 5 само стало объектом `Meters`. Иногда это удобно, но часто прячет ошибку: человек мог иметь в виду километры. Слово `explicit` («явный») запрещает такие превращения:\n```cpp\nclass Meters {\npublic:\n    explicit Meters(int value) : value(value) {}\nprivate:\n    int value = 0;\n};\nMeters a(5);  // можно: написано явно\nMeters b = 5; // ошибка компиляции: неявно нельзя\n```\nТеперь пришлось бы написать `run(Meters(5))`, и читателю всё ясно. Возьмите за правило ставить `explicit` у конструкторов с одним параметром и убирать его, только если превращение действительно естественно.\n\n## Типичные ошибки\n- `operator+` меняет левый операнд. Менять его должен `+=`.\n- Забыли `return *this` в `+=` или `return out` в `<<`.\n- Возвращают ссылку на временный результат сложения. Результат `+` возвращают по значению.\n- Забыли скобки при печати сравнения: `std::cout << a == b` не соберётся, нужно `(a == b)`.\n\n## Итоги\n- Оператор — это функция с именем `operator` и знаком.\n- `+` возвращает новое значение, `+=` меняет себя и возвращает `*this`.\n- `= default` создаёт `==` и `<=>` сам, сравнивая поля по порядку.\n- `operator<<` — свободная функция, возвращает поток. Закрытые поля ей откроет `friend`.\n- `operator[]` возвращает ссылку на элемент, `operator()` превращает объект в функцию.\n- `explicit` запрещает незаметные превращения типов.",
  "tasks": [
   {
    "q": "Допишите структуру Vec: операторы + и - для двух векторов. Функция main уже готова.\n\n\nВходные данные:\nДве строки, в каждой два целых числа через пробел — координаты вектора (от -1000 до 1000).\n\n\nВыходные данные:\nДве строки: координаты суммы и координаты разности (первый минус второй), числа через пробел.",
    "lang": "cpp",
    "starter": "#include <iostream>\n\nstruct Vec {\n    int x = 0;\n    int y = 0;\n    // напишите operator+ и operator-\n};\n\nint main() {\n    Vec a, b;\n    std::cin >> a.x >> a.y >> b.x >> b.y;\n    Vec sum = a + b;\n    Vec diff = a - b;\n    std::cout << sum.x << \" \" << sum.y << \"\\n\";\n    std::cout << diff.x << \" \" << diff.y << \"\\n\";\n}",
    "solution": "#include <iostream>\n\nstruct Vec {\n    int x = 0;\n    int y = 0;\n    Vec operator+(const Vec& other) const {\n        return {x + other.x, y + other.y};\n    }\n    Vec operator-(const Vec& other) const {\n        return {x - other.x, y - other.y};\n    }\n};\n\nint main() {\n    Vec a, b;\n    std::cin >> a.x >> a.y >> b.x >> b.y;\n    Vec sum = a + b;\n    Vec diff = a - b;\n    std::cout << sum.x << \" \" << sum.y << \"\\n\";\n    std::cout << diff.x << \" \" << diff.y << \"\\n\";\n}",
    "method": "Левый операнд — сам объект, правый приходит параметром. Оба остаются прежними, поэтому метод const, а параметр — константная ссылка. Новый вектор возвращаем по значению.",
    "tests": [
     {
      "input": "1 2\n3 5",
      "expected": "4 7\n-2 -3"
     },
     {
      "input": "0 0\n-4 4",
      "expected": "-4 4\n4 -4"
     },
     {
      "input": "10 10\n10 10",
      "expected": "20 20\n0 0"
     }
    ]
   },
   {
    "q": "Программа ищет, сколько раз карта встречается в колоде, но карты нельзя сравнить. Добавьте в структуру Card одно сравнение с помощью = default.\n\n\nВходные данные:\nВ первой строке искомая карта: масть (одно слово) и номер (целое число от 1 до 13). Во второй целое число n (от 1 до 100). Дальше n строк с картами в том же виде.\n\n\nВыходные данные:\nОдно целое число — сколько раз карта встретилась.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\nstruct Card {\n    std::string suit;\n    int number = 0;\n    // добавьте operator==\n};\n\nint main() {\n    Card wanted;\n    int n = 0, count = 0;\n    std::cin >> wanted.suit >> wanted.number >> n;\n    for (int i = 0; i < n; i++) {\n        Card c;\n        std::cin >> c.suit >> c.number;\n        if (c == wanted) {\n            count++;\n        }\n    }\n    std::cout << count << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <string>\n\nstruct Card {\n    std::string suit;\n    int number = 0;\n    bool operator==(const Card& other) const = default;\n};\n\nint main() {\n    Card wanted;\n    int n = 0, count = 0;\n    std::cin >> wanted.suit >> wanted.number >> n;\n    for (int i = 0; i < n; i++) {\n        Card c;\n        std::cin >> c.suit >> c.number;\n        if (c == wanted) {\n            count++;\n        }\n    }\n    std::cout << count << \"\\n\";\n}",
    "method": "Карты равны, когда совпали и масть, и номер, то есть все поля. Именно такое сравнение создаёт = default. Если позже добавить поле, оно тоже попадёт в сравнение.",
    "tests": [
     {
      "input": "пики 7\n4\nпики 7\nчерви 7\nпики 8\nпики 7",
      "expected": "2"
     },
     {
      "input": "бубны 1\n1\nтрефы 1",
      "expected": "0"
     },
     {
      "input": "черви 13\n2\nчерви 13\nчерви 3",
      "expected": "1"
     }
    ]
   },
   {
    "q": "Напишите класс Money. Сумма хранится в копейках в закрытом поле. Нужны конструктор из рублей и копеек, операторы + и - и дружественный operator<<, который печатает сумму в виде R.KK.\n\n\nВходные данные:\nДве строки, в каждой два целых числа через пробел: рубли (от 0 до 1000000) и копейки (от 0 до 99). Первая сумма не меньше второй.\n\n\nВыходные данные:\nДве строки: сумма и разность. Копейки всегда двумя цифрами.",
    "lang": "cpp",
    "starter": "#include <iostream>\n\nclass Money {\npublic:\n    Money(long long rubles, int kopecks) : total(rubles * 100 + kopecks) {\n    }\n    // operator+, operator-, operator<<\nprivate:\n    long long total = 0;\n};\n\nint main() {\n    long long r1 = 0, r2 = 0;\n    int k1 = 0, k2 = 0;\n    std::cin >> r1 >> k1 >> r2 >> k2;\n    Money a(r1, k1), b(r2, k2);\n    std::cout << a + b << \"\\n\";\n    std::cout << a - b << \"\\n\";\n}",
    "solution": "#include <iostream>\n\nclass Money {\npublic:\n    Money(long long rubles, int kopecks) : total(rubles * 100 + kopecks) {\n    }\n    Money operator+(const Money& other) const {\n        Money result = *this;\n        result.total += other.total;\n        return result;\n    }\n    Money operator-(const Money& other) const {\n        Money result = *this;\n        result.total -= other.total;\n        return result;\n    }\n    friend std::ostream& operator<<(std::ostream& out, const Money& m) {\n        out << m.total / 100 << \".\" << m.total % 100 / 10 << m.total % 10;\n        return out;\n    }\nprivate:\n    long long total = 0;\n};\n\nint main() {\n    long long r1 = 0, r2 = 0;\n    int k1 = 0, k2 = 0;\n    std::cin >> r1 >> k1 >> r2 >> k2;\n    Money a(r1, k1), b(r2, k2);\n    std::cout << a + b << \"\\n\";\n    std::cout << a - b << \"\\n\";\n}",
    "method": "Одно число в копейках избавляет от переносов между рублями и копейками. Для результата копируем себя и меняем копию. Оператор << объявлен другом, потому что поле закрыто, и возвращает поток, иначе не сработал бы следующий <<.",
    "tests": [
     {
      "input": "10 50\n2 75",
      "expected": "13.25\n7.75"
     },
     {
      "input": "1 0\n0 99",
      "expected": "1.99\n0.01"
     },
     {
      "input": "5 5\n5 5",
      "expected": "10.10\n0.00"
     }
    ]
   },
   {
    "q": "Найдите самую раннюю и самую позднюю дату. Опишите структуру Date с оператором <=>, который создан через = default. Подумайте, в каком порядке описать поля.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк по три целых числа: день, месяц и год.\n\n\nВыходные данные:\nДве строки: самая ранняя и самая поздняя дата в виде «день.месяц.год» без лишних нулей.",
    "lang": "cpp",
    "starter": "#include <compare>\n#include <iostream>\n\nstruct Date {\n    // поля и operator<=>\n};\n\nint main() {\n    // прочитайте даты и сравнивайте их знаками < и >\n}",
    "solution": "#include <compare>\n#include <iostream>\n\nstruct Date {\n    int year = 0;\n    int month = 0;\n    int day = 0;\n    auto operator<=>(const Date& other) const = default;\n};\n\nstd::ostream& operator<<(std::ostream& out, const Date& d) {\n    out << d.day << \".\" << d.month << \".\" << d.year;\n    return out;\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    Date first, last;\n    for (int i = 0; i < n; i++) {\n        Date d;\n        std::cin >> d.day >> d.month >> d.year;\n        if (i == 0 || d < first) {\n            first = d;\n        }\n        if (i == 0 || d > last) {\n            last = d;\n        }\n    }\n    std::cout << first << \"\\n\" << last << \"\\n\";\n}",
    "method": "Автоматический <=> сравнивает поля в порядке описания, поэтому первым идёт год, затем месяц и день. Порядок чтения из ввода другой, и это не мешает. Первую дату принимаем без сравнения.",
    "tests": [
     {
      "input": "3\n31 1 2024\n1 2 2024\n15 12 2023",
      "expected": "15.12.2023\n1.2.2024"
     },
     {
      "input": "1\n9 9 1999",
      "expected": "9.9.1999\n9.9.1999"
     },
     {
      "input": "2\n5 3 2020\n4 3 2020",
      "expected": "4.3.2020\n5.3.2020"
     }
    ]
   },
   {
    "q": "Напишите класс Ring — кольцо из слов. Оператор [] принимает любой целый индекс, даже отрицательный: после последнего слова снова идёт первое, а индекс -1 означает последнее. Оператор возвращает ссылку, чтобы слово можно было заменить.\n\n\nВходные данные:\nВ первой строке слова через пробел (от 1 до 100). Во второй целое число m (от 1 до 100). Дальше m строк: «get индекс» или «set индекс слово». Индексы от -1000000 до 1000000.\n\n\nВыходные данные:\nДля каждой команды get слово на отдельной строке.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <vector>\n\nclass Ring {\npublic:\n    void add(const std::string& word) {\n        words.push_back(word);\n    }\n    // operator[]\nprivate:\n    std::vector<std::string> words;\n};\n\nint main() {\n    std::string line;\n    std::getline(std::cin, line);\n    // разберите слова строки, затем выполните команды\n}",
    "solution": "#include <iostream>\n#include <string>\n#include <vector>\n\nclass Ring {\npublic:\n    void add(const std::string& word) {\n        words.push_back(word);\n    }\n    std::string& operator[](int i) {\n        int n = static_cast<int>(words.size());\n        return words[(i % n + n) % n];\n    }\nprivate:\n    std::vector<std::string> words;\n};\n\nint main() {\n    std::string line;\n    std::getline(std::cin, line);\n    Ring ring;\n    std::string word;\n    for (char c : line) {\n        if (c != ' ') {\n            word += c;\n        } else if (!word.empty()) {\n            ring.add(word);\n            word.clear();\n        }\n    }\n    if (!word.empty()) {\n        ring.add(word);\n    }\n    int m = 0;\n    std::cin >> m;\n    for (int i = 0; i < m; i++) {\n        std::string command;\n        int index = 0;\n        std::cin >> command >> index;\n        if (command == \"get\") {\n            std::cout << ring[index] << \"\\n\";\n        } else {\n            std::string value;\n            std::cin >> value;\n            ring[index] = value;\n        }\n    }\n}",
    "method": "Размер беззнаковый, поэтому сначала переводим его в int, иначе остаток от отрицательного числа будет неверным. Прибавка n и второй остаток приводят индекс в диапазон от 0 до n-1. Запись ring[index] = value работает, потому что оператор возвращает ссылку.",
    "tests": [
     {
      "input": "a b c\n4\nget 0\nget -1\nset 4 X\nget 1",
      "expected": "a\nc\nX"
     },
     {
      "input": "solo\n2\nget 999\nget -7",
      "expected": "solo\nsolo"
     },
     {
      "input": "зима весна лето осень\n3\nget 5\nget -2\nget 4",
      "expected": "весна\nлето\nзима"
     }
    ]
   },
   {
    "q": "Напишите функтор Line для прямой y = k * x + b. Коэффициенты передаются в конструктор, а оператор () принимает x и возвращает y. Найдите, при каких целых x из отрезка две прямые дают одинаковый y.\n\n\nВходные данные:\nВ первой строке четыре целых числа: k и b первой прямой, затем k и b второй (от -100 до 100). Во второй два целых числа — концы отрезка (от -1000 до 1000, первый не больше второго).\n\n\nВыходные данные:\nПодходящие x через пробел по возрастанию или слово «нет».",
    "lang": "cpp",
    "starter": "#include <iostream>\n\nclass Line {\npublic:\n    // конструктор и operator()\nprivate:\n    int k = 0;\n    int b = 0;\n};\n\nint main() {\n    // создайте два объекта и вызывайте их как функции\n}",
    "solution": "#include <iostream>\n\nclass Line {\npublic:\n    Line(int k, int b) : k(k), b(b) {\n    }\n    int operator()(int x) const {\n        return k * x + b;\n    }\nprivate:\n    int k = 0;\n    int b = 0;\n};\n\nint main() {\n    int k1 = 0, b1 = 0, k2 = 0, b2 = 0, from = 0, to = 0;\n    std::cin >> k1 >> b1 >> k2 >> b2 >> from >> to;\n    Line f(k1, b1), g(k2, b2);\n    bool found = false;\n    for (int x = from; x <= to; x++) {\n        if (f(x) == g(x)) {\n            if (found) {\n                std::cout << \" \";\n            }\n            std::cout << x;\n            found = true;\n        }\n    }\n    std::cout << (found ? \"\\n\" : \"нет\\n\");\n}",
    "method": "Объекты f и g вызываются как функции, но каждый помнит свои коэффициенты. Обычной функции пришлось бы передавать k и b при каждом вызове.",
    "tests": [
     {
      "input": "2 1 1 4\n-5 5",
      "expected": "3"
     },
     {
      "input": "1 0 1 1\n0 10",
      "expected": "нет"
     },
     {
      "input": "3 2 3 2\n-1 2",
      "expected": "-1 0 1 2"
     }
    ]
   },
   {
    "q": "Конструкторы Meters и Kilograms отмечены словом explicit, чтобы никто не перепутал рост и вес. Программа не собирается, потому что в main передают просто числа. Исправьте только вызов функции bmi.\n\n\nВходные данные:\nДва числа через пробел: рост в метрах (дробное, от 0.5 до 2.5) и вес в килограммах (дробное, от 2 до 300).\n\n\nВыходные данные:\nИндекс массы тела с одним знаком после точки.",
    "lang": "cpp",
    "starter": "#include <iomanip>\n#include <iostream>\n\nclass Meters {\npublic:\n    explicit Meters(double value) : value(value) {\n    }\n    double get() const {\n        return value;\n    }\nprivate:\n    double value = 0;\n};\n\nclass Kilograms {\npublic:\n    explicit Kilograms(double value) : value(value) {\n    }\n    double get() const {\n        return value;\n    }\nprivate:\n    double value = 0;\n};\n\ndouble bmi(const Kilograms& weight, const Meters& height) {\n    return weight.get() / (height.get() * height.get());\n}\n\nint main() {\n    double height = 0, weight = 0;\n    std::cin >> height >> weight;\n    std::cout << std::fixed << std::setprecision(1);\n    std::cout << bmi(height, weight) << \"\\n\";\n}",
    "solution": "#include <iomanip>\n#include <iostream>\n\nclass Meters {\npublic:\n    explicit Meters(double value) : value(value) {\n    }\n    double get() const {\n        return value;\n    }\nprivate:\n    double value = 0;\n};\n\nclass Kilograms {\npublic:\n    explicit Kilograms(double value) : value(value) {\n    }\n    double get() const {\n        return value;\n    }\nprivate:\n    double value = 0;\n};\n\ndouble bmi(const Kilograms& weight, const Meters& height) {\n    return weight.get() / (height.get() * height.get());\n}\n\nint main() {\n    double height = 0, weight = 0;\n    std::cin >> height >> weight;\n    std::cout << std::fixed << std::setprecision(1);\n    std::cout << bmi(Kilograms(weight), Meters(height)) << \"\\n\";\n}",
    "method": "В исходном вызове аргументы ещё и стоят не в том порядке. Без explicit программа собралась бы и молча посчитала чепуху. Явные типы заставили заметить ошибку и сделали вызов понятным.",
    "tests": [
     {
      "input": "2 80",
      "expected": "20.0"
     },
     {
      "input": "1.6 64",
      "expected": "25.0"
     },
     {
      "input": "1 15.5",
      "expected": "15.5"
     }
    ]
   },
   {
    "q": "Напишите класс Clock с операторами ++ (прибавить минуту), += (прибавить число минут), == и <<. Время суток идёт по кругу. Посчитайте, сколько раз нужно применить ++, чтобы дойти от первого времени до второго, и покажите время после += .\n\n\nВходные данные:\nВ первой строке четыре целых числа: часы и минуты первого времени, часы и минуты второго. Во второй целое число — сколько минут прибавить ко второму времени (от 0 до 100000).\n\n\nВыходные данные:\nДве строки: «Минут: K» и новое второе время в виде HH:MM.",
    "lang": "cpp",
    "starter": "#include <iostream>\n\nclass Clock {\npublic:\n    Clock(int h, int m) : total(h * 60 + m) {\n    }\n    // operator++, operator+=, operator==, operator<<\nprivate:\n    int total = 0;\n};\n\nint main() {\n    int h1 = 0, m1 = 0, h2 = 0, m2 = 0, extra = 0;\n    std::cin >> h1 >> m1 >> h2 >> m2 >> extra;\n    Clock a(h1, m1), b(h2, m2);\n    int count = 0;\n    while (a != b) {\n        ++a;\n        count++;\n    }\n    std::cout << \"Минут: \" << count << \"\\n\";\n    b += extra;\n    std::cout << b << \"\\n\";\n}",
    "solution": "#include <iostream>\n\nclass Clock {\npublic:\n    Clock(int h, int m) : total(h * 60 + m) {\n    }\n    Clock& operator+=(int minutes) {\n        total = (total + minutes) % 1440;\n        return *this;\n    }\n    Clock& operator++() {\n        return *this += 1;\n    }\n    bool operator==(const Clock& other) const = default;\n    friend std::ostream& operator<<(std::ostream& out, const Clock& c) {\n        int h = c.total / 60;\n        int m = c.total % 60;\n        out << h / 10 << h % 10 << \":\" << m / 10 << m % 10;\n        return out;\n    }\nprivate:\n    int total = 0;\n};\n\nint main() {\n    int h1 = 0, m1 = 0, h2 = 0, m2 = 0, extra = 0;\n    std::cin >> h1 >> m1 >> h2 >> m2 >> extra;\n    Clock a(h1, m1), b(h2, m2);\n    int count = 0;\n    while (a != b) {\n        ++a;\n        count++;\n    }\n    std::cout << \"Минут: \" << count << \"\\n\";\n    b += extra;\n    std::cout << b << \"\\n\";\n}",
    "method": "Оператор ++ выражен через +=, поэтому правило перехода через полночь написано один раз. Оба возвращают ссылку на себя. Знак != в main работает сам, раз есть ==.",
    "tests": [
     {
      "input": "23 50 0 10\n60",
      "expected": "Минут: 20\n01:10"
     },
     {
      "input": "8 0 8 0\n0",
      "expected": "Минут: 0\n08:00"
     },
     {
      "input": "12 30 12 29\n1441",
      "expected": "Минут: 1439\n12:30"
     }
    ]
   },
   {
    "q": "Напишите класс Matrix для квадратной таблицы чисел. Оператор () с двумя параметрами даёт доступ к элементу, оператор * перемножает две таблицы, оператор << печатает таблицу. Элемент произведения в строке i и столбце j — это сумма произведений элементов строки i первой таблицы на элементы столбца j второй.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 10). Дальше n строк первой таблицы, затем n строк второй, в каждой n целых чисел (от -100 до 100).\n\n\nВыходные данные:\nПроизведение: n строк, числа через пробел.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <vector>\n\nclass Matrix {\npublic:\n    explicit Matrix(int n) : n(n), cells(n * n, 0) {\n    }\n    // две версии operator(), operator*, operator<<\nprivate:\n    int n = 0;\n    std::vector<int> cells; // строки лежат подряд: индекс i * n + j\n};\n\nint main() {\n    // прочитайте две таблицы и выведите a * b\n}",
    "solution": "#include <iostream>\n#include <vector>\n\nclass Matrix {\npublic:\n    explicit Matrix(int n) : n(n), cells(n * n, 0) {\n    }\n    int& operator()(int i, int j) {\n        return cells[i * n + j];\n    }\n    int operator()(int i, int j) const {\n        return cells[i * n + j];\n    }\n    Matrix operator*(const Matrix& other) const {\n        Matrix result(n);\n        for (int i = 0; i < n; i++) {\n            for (int j = 0; j < n; j++) {\n                for (int k = 0; k < n; k++) {\n                    result(i, j) += (*this)(i, k) * other(k, j);\n                }\n            }\n        }\n        return result;\n    }\n    friend std::ostream& operator<<(std::ostream& out, const Matrix& m) {\n        for (int i = 0; i < m.n; i++) {\n            for (int j = 0; j < m.n; j++) {\n                if (j > 0) {\n                    out << \" \";\n                }\n                out << m(i, j);\n            }\n            out << \"\\n\";\n        }\n        return out;\n    }\nprivate:\n    int n = 0;\n    std::vector<int> cells;\n};\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    Matrix a(n), b(n);\n    for (int i = 0; i < n; i++) {\n        for (int j = 0; j < n; j++) {\n            std::cin >> a(i, j);\n        }\n    }\n    for (int i = 0; i < n; i++) {\n        for (int j = 0; j < n; j++) {\n            std::cin >> b(i, j);\n        }\n    }\n    std::cout << a * b;\n}",
    "method": "Версия operator() без const возвращает ссылку, поэтому в элемент можно читать через std::cin. Версия с const нужна для параметра other, который пришёл по константной ссылке. К самому себе внутри метода обращаемся как (*this)(i, k).",
    "tests": [
     {
      "input": "2\n1 2\n3 4\n0 1\n1 0",
      "expected": "2 1\n4 3"
     },
     {
      "input": "1\n5\n-3",
      "expected": "-15"
     },
     {
      "input": "2\n1 0\n0 1\n7 8\n9 10",
      "expected": "7 8\n9 10"
     }
    ]
   },
   {
    "q": "Напишите класс BigNumber для очень длинных неотрицательных чисел. Цифры хранятся в строке. Нужны операторы + (сложение столбиком), == и < и оператор <<.\n\n\nВходные данные:\nДве строки, в каждой целое неотрицательное число без лишних нулей впереди (от 1 до 1000 цифр).\n\n\nВыходные данные:\nДве строки: сумма чисел и знак сравнения первого со вторым: «<», «>» или «=».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n#include <utility>\n\nclass BigNumber {\npublic:\n    explicit BigNumber(const std::string& digits) : digits(digits) {\n    }\n    // operator+, operator==, operator<, operator<<\nprivate:\n    std::string digits;\n};\n\nint main() {\n    std::string a, b;\n    std::cin >> a >> b;\n    BigNumber x(a), y(b);\n    std::cout << x + y << \"\\n\";\n    // выведите знак сравнения\n}",
    "solution": "#include <iostream>\n#include <string>\n#include <utility>\n\nclass BigNumber {\npublic:\n    explicit BigNumber(const std::string& digits) : digits(digits) {\n    }\n    BigNumber operator+(const BigNumber& other) const {\n        std::string result;\n        int i = static_cast<int>(digits.size()) - 1;\n        int j = static_cast<int>(other.digits.size()) - 1;\n        int carry = 0;\n        while (i >= 0 || j >= 0 || carry > 0) {\n            int sum = carry;\n            if (i >= 0) {\n                sum += digits[i] - '0';\n            }\n            if (j >= 0) {\n                sum += other.digits[j] - '0';\n            }\n            result += static_cast<char>('0' + sum % 10);\n            carry = sum / 10;\n            i--;\n            j--;\n        }\n        for (std::size_t k = 0; k < result.size() / 2; k++) {\n            std::swap(result[k], result[result.size() - 1 - k]);\n        }\n        return BigNumber(result);\n    }\n    bool operator==(const BigNumber& other) const = default;\n    bool operator<(const BigNumber& other) const {\n        if (digits.size() != other.digits.size()) {\n            return digits.size() < other.digits.size();\n        }\n        return digits < other.digits;\n    }\n    friend std::ostream& operator<<(std::ostream& out, const BigNumber& n) {\n        out << n.digits;\n        return out;\n    }\nprivate:\n    std::string digits;\n};\n\nint main() {\n    std::string a, b;\n    std::cin >> a >> b;\n    BigNumber x(a), y(b);\n    std::cout << x + y << \"\\n\";\n    if (x == y) {\n        std::cout << \"=\\n\";\n    } else if (x < y) {\n        std::cout << \"<\\n\";\n    } else {\n        std::cout << \">\\n\";\n    }\n}",
    "method": "Складываем с последних цифр и помним перенос в следующий разряд, он может остаться и после последней цифры. Цифры результата получаются задом наперёд, поэтому в конце переворачиваем строку. При сравнении длинное число больше короткого, а при равной длине годится обычное сравнение строк. Просто <=> по умолчанию дал бы ошибку: строка 9 больше строки 10.",
    "tests": [
     {
      "input": "999\n1",
      "expected": "1000\n>"
     },
     {
      "input": "9\n10",
      "expected": "19\n<"
     },
     {
      "input": "123456789012345678901234567890\n123456789012345678901234567890",
      "expected": "246913578024691357802469135780\n="
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что такое перегрузка оператора?",
    "o": [
     "Создание нового математического знака",
     "Описание действия знака для своего типа",
     "Ускорение обычных вычислений",
     "Запрет использовать знак"
    ],
    "a": 1,
    "e": "Используются только существующие знаки, а смысл им задаёте вы."
   },
   {
    "q": "Что должен вернуть operator+ для двух объектов?",
    "o": [
     "Ссылку на левый операнд",
     "Новый объект с результатом",
     "Указатель на правый операнд",
     "Ничего, он печатает результат"
    ],
    "a": 1,
    "e": "Слагаемые не меняются, как и при сложении чисел."
   },
   {
    "q": "Чем += отличается от + в правильно написанном классе?",
    "o": [
     "Ничем, это одно и то же",
     "+= меняет левый операнд",
     "+= работает только с числами",
     "+= создаёт третий объект"
    ],
    "a": 1,
    "e": "Поэтому он возвращает *this по ссылке."
   },
   {
    "q": "Что делает bool operator==(const Point&) const = default;?",
    "o": [
     "Сравнивает все поля по очереди",
     "Запрещает сравнение",
     "Сравнивает адреса объектов",
     "Сравнивает только первое поле"
    ],
    "a": 0,
    "e": "Компилятор пишет такое сравнение сам."
   },
   {
    "q": "Какие сравнения даёт operator<=> с = default?",
    "o": [
     "Только < и >",
     "Только ==",
     "Только <= и >=",
     "Все шесть, включая == и !="
    ],
    "a": 3,
    "e": "Поля сравниваются в порядке описания."
   },
   {
    "q": "Почему operator<< для вывода не делают методом своего класса?",
    "o": [
     "Слева стоит поток, а не объект этого класса",
     "Методы не умеют печатать",
     "Так программа работает быстрее",
     "Метод нельзя пометить const"
    ],
    "a": 0,
    "e": "Левым операндом метода всегда был бы ваш объект."
   },
   {
    "q": "Зачем operator<< возвращает поток?",
    "o": [
     "Чтобы закрыть поток",
     "Чтобы узнать длину текста",
     "Чтобы работала цепочка вывода",
     "Чтобы напечатать перевод строки"
    ],
    "a": 2,
    "e": "Следующий << продолжает писать в тот же поток."
   },
   {
    "q": "Что даёт слово friend?",
    "o": [
     "Функция становится методом класса",
     "Функция видит закрытые поля класса",
     "Функция вызывается автоматически",
     "Поля становятся открытыми для всех"
    ],
    "a": 1,
    "e": "Доступ получает только названный друг."
   },
   {
    "q": "Как называют объект, который можно вызвать как функцию?",
    "o": [
     "Итератор",
     "Деструктор",
     "Функтор",
     "Указатель"
    ],
    "a": 2,
    "e": "Для этого в классе описывают operator()."
   },
   {
    "q": "Что запрещает explicit у конструктора с одним параметром?",
    "o": [
     "Незаметно превращать значение в объект",
     "Создавать объекты в куче",
     "Передавать объект в функцию",
     "Вызывать конструктор дважды"
    ],
    "a": 0,
    "e": "Запись Meters a(5) останется рабочей, а Meters b = 5 — нет."
   }
  ]
 },
 {
  "id": "cpp-3-7",
  "body": "## Зачем нужно наследование\nВ игре есть воин, лучник и маг. У всех есть имя и здоровье, все получают урон. Если писать три отдельных класса, общий код придётся повторить трижды и трижды исправлять.\n\n**Наследование** позволяет вынести общее в один класс, а остальные построить на его основе. Общий класс называют **базовым**, а построенный на нём — **производным** или наследником.\n\n## Наследование\nБазовый класс указывают после двоеточия со словом `public`:\n```cpp\n#include <iostream>\n#include <string>\n\nclass Unit {\npublic:\n    Unit(const std::string& name, int health) : name(name), health(health) {\n    }\n    void hit(int damage) {\n        health -= damage;\n    }\n    void show() const {\n        std::cout << name << \": \" << health << \"\\n\";\n    }\nprivate:\n    std::string name;\n    int health = 0;\n};\n\nclass Archer : public Unit {\npublic:\n    Archer(const std::string& name, int arrows) : Unit(name, 70), arrows(arrows) {\n    }\n    bool shoot() {\n        if (arrows == 0) {\n            return false;\n        }\n        arrows--;\n        return true;\n    }\nprivate:\n    int arrows = 0;\n};\n\nint main() {\n    Archer a(\"Робин\", 1);\n    a.hit(20);  // метод базового класса\n    a.show();   // Робин: 50\n    std::cout << a.shoot() << a.shoot() << \"\\n\"; // 10\n}\n```\nЛучник получил всё, что умеет `Unit`, и добавил своё: стрелы и выстрел. В списке инициализации первым стоит `Unit(name, 70)` — это вызов конструктора базового класса. Сначала создаётся базовая часть объекта, затем собственная. Разрушаются они в обратном порядке.\n\nНаследование означает «**является**»: лучник является юнитом. Поэтому лучника можно передать туда, где ждут юнита:\n```cpp\nclass Unit {\npublic:\n    int level = 1;\n};\nclass Archer : public Unit {\npublic:\n    int arrows = 10;\n};\nArcher a;\nUnit& u = a;  // ссылка базового типа на наследника\nu.level = 5;\nstd::cout << a.level << \"\\n\"; // 5\n```\nЧерез `u` видно только то, что есть у `Unit`. Обратное неверно: не каждый юнит — лучник, поэтому `Archer& x = unit;` не соберётся.\n\nСлово `public` после двоеточия не пропускайте. У классов по умолчанию наследование закрытое, и снаружи методы базового класса станут недоступны.\n\n## protected\nЗакрытые поля базового класса не видны даже наследнику. В примере выше `Archer` не смог бы написать `health -= 5`. Между `private` и `public` есть средний вариант — **protected**: видно самому классу и его наследникам, но не остальным.\n```cpp\n#include <iostream>\n\nclass Unit {\npublic:\n    int getHealth() const {\n        return health;\n    }\nprotected:\n    void heal(int points) {\n        health += points;\n    }\nprivate:\n    int health = 50;\n};\n\nclass Healer : public Unit {\npublic:\n    void rest() {\n        heal(10); // защищённый метод доступен наследнику\n    }\n};\n\nint main() {\n    Healer h;\n    h.rest();\n    std::cout << h.getHealth() << \"\\n\"; // 60\n}\n```\nВызов `h.heal(10)` из `main` не собрался бы. Старайтесь оставлять поля закрытыми, а наследникам давать защищённые методы. Тогда правила базового класса никто не обойдёт.\n\n## Виртуальные функции и override\nНаследники часто делают одно и то же по-разному. Каждый зверь издаёт звук, но свой. Попробуем описать одинаковый метод в обоих классах:\n```cpp\n#include <iostream>\n\nclass Animal {\npublic:\n    void speak() const {\n        std::cout << \"...\\n\";\n    }\n};\n\nclass Cat : public Animal {\npublic:\n    void speak() const {\n        std::cout << \"мяу\\n\";\n    }\n};\n\nvoid meet(const Animal& a) {\n    a.speak();\n}\n\nint main() {\n    Cat c;\n    c.speak(); // мяу\n    meet(c);   // ...\n}\n```\nФункция `meet` напечатала точки. Компилятор видит тип `Animal` и выбирает метод ещё при сборке, не зная, кто придёт на самом деле.\n\nСлово `virtual` меняет правило: метод выбирается **при запуске**, по настоящему типу объекта.\n```cpp\n#include <iostream>\n\nclass Animal {\npublic:\n    virtual ~Animal() = default;\n    virtual void speak() const {\n        std::cout << \"...\\n\";\n    }\n};\n\nclass Cat : public Animal {\npublic:\n    void speak() const override {\n        std::cout << \"мяу\\n\";\n    }\n};\n\nclass Dog : public Animal {\npublic:\n    void speak() const override {\n        std::cout << \"гав\\n\";\n    }\n};\n\nvoid meet(const Animal& a) {\n    a.speak();\n}\n\nint main() {\n    meet(Cat()); // мяу\n    meet(Dog()); // гав\n}\n```\nЭто **полиморфизм**: один и тот же вызов ведёт себя по-разному. Функция `meet` написана один раз и будет работать даже с теми животными, которых придумают через год. Он действует через **ссылку или указатель** на базовый класс.\n\nСлово `override` говорит: «я заменяю виртуальный метод базового класса». Оно не обязательно, но ловит опечатки:\n```cpp\nclass Animal {\npublic:\n    virtual ~Animal() = default;\n    virtual void speak() const {}\n};\nclass Cow : public Animal {\npublic:\n    void speak() override {} // ошибка компиляции: забыли const\n};\n```\nБез `override` программа собралась бы, но появился бы новый, посторонний метод, а корова бы молчала. Пишите `override` всегда.\n\nВнутри своей версии можно вызвать базовую: `Animal::speak();`.\n\n## Абстрактный класс\nКакую площадь вернуть у «просто фигуры»? Никакую: такой фигуры не бывает. Метод без тела помечают `= 0` и называют **чисто виртуальным**. Класс, в котором он есть, становится **абстрактным**: создать его объект нельзя, он только задаёт требования.\n```cpp\n#include <iostream>\n#include <vector>\n\nclass Shape {\npublic:\n    virtual ~Shape() = default;\n    virtual double area() const = 0;\n};\n\nclass Square : public Shape {\npublic:\n    explicit Square(double side) : side(side) {\n    }\n    double area() const override {\n        return side * side;\n    }\nprivate:\n    double side = 0;\n};\n\nclass Circle : public Shape {\npublic:\n    explicit Circle(double r) : r(r) {\n    }\n    double area() const override {\n        return 3.14 * r * r;\n    }\nprivate:\n    double r = 0;\n};\n\nint main() {\n    Square s(3);\n    Circle c(10);\n    std::vector<const Shape*> shapes = {&s, &c};\n    double total = 0;\n    for (const Shape* shape : shapes) {\n        total += shape->area();\n    }\n    std::cout << total << \"\\n\"; // 323\n}\n```\nСтрока `Shape x;` не соберётся. Наследник обязан описать все чисто виртуальные методы, иначе он тоже останется абстрактным. Класс, где есть только такие методы, называют **интерфейсом**.\n\nОбратите внимание на вектор. Хранить в нём сами фигуры разных типов нельзя, поэтому он хранит **указатели** на базовый класс.\n\n## Виртуальный деструктор\nЧасто неизвестно заранее, какие объекты понадобятся. Тогда их создают в куче, а освобождают через указатель на базовый класс:\n```cpp\n#include <iostream>\n#include <vector>\n\nclass Task {\npublic:\n    virtual ~Task() {\n        std::cout << \"~Task\\n\";\n    }\n};\n\nclass Download : public Task {\npublic:\n    ~Download() override {\n        std::cout << \"~Download\\n\";\n    }\n};\n\nint main() {\n    std::vector<Task*> tasks;\n    tasks.push_back(new Download());\n    for (Task* t : tasks) {\n        delete t;\n    }\n}\n// ~Download\n// ~Task\n```\nСначала сработал деструктор наследника, затем базового. А если убрать `virtual`, то `delete t` знает только о `Task`. Это неопределённое поведение: обычно деструктор наследника просто не вызывается, и его память утекает.\n\nПравило: **есть хотя бы один виртуальный метод — нужен виртуальный деструктор**. Если делать ему нечего, хватит строки `virtual ~Shape() = default;`.\n\n> Ручной delete легко забыть. В уроке об умных указателях вы научитесь хранить такие объекты без него.\n\n## Срезка объекта\nЧто будет, если передать наследника **по значению** туда, где ждут базовый класс?\n```cpp\n#include <iostream>\n\nclass Animal {\npublic:\n    virtual ~Animal() = default;\n    virtual void speak() const {\n        std::cout << \"...\\n\";\n    }\n};\n\nclass Cat : public Animal {\npublic:\n    void speak() const override {\n        std::cout << \"мяу\\n\";\n    }\n};\n\nint main() {\n    Cat cat;\n    Animal copy = cat;  // скопировалась только часть Animal\n    copy.speak();       // ...\n    Animal& ref = cat;\n    ref.speak();        // мяу\n}\n```\nПеременная `copy` — это настоящий `Animal`, места для кошачьей части в ней нет. Всё лишнее отрезалось, поэтому это называют **срезкой**. Ошибки компиляции нет, и в этом коварство. То же случится с `std::vector<Animal>` и с параметром `Animal a`.\n\nЗащита простая: с наследниками работайте через ссылки и указатели. А если базовый класс абстрактный, срезка невозможна: программа не соберётся.\n\n## Композиция вместо наследования\nНаследование хочется применить везде, где есть общий код. Но сначала задайте вопрос: «X **является** Y» или «у X **есть** Y»?\n- Кошка является животным — наследование.\n- У машины есть двигатель — **композиция**, то есть двигатель становится полем.\n\n```cpp\n#include <iostream>\n\nclass Engine {\npublic:\n    explicit Engine(int power) : power(power) {\n    }\n    int getPower() const {\n        return power;\n    }\nprivate:\n    int power = 0;\n};\n\nclass Car {\npublic:\n    Car(int power, int weight) : engine(power), weight(weight) {\n    }\n    int speed() const {\n        return engine.getPower() * 1000 / weight;\n    }\nprivate:\n    Engine engine; // у машины есть двигатель\n    int weight = 0;\n};\n\nint main() {\n    Car c(150, 1000);\n    std::cout << c.speed() << \"\\n\"; // 150\n}\n```\nНаследуя `Car` от `Engine`, мы бы сказали «машина — это двигатель» и открыли бы все его методы наружу.\n\nКомпозиция гибче: часть можно заменить, не трогая остальное. Наследование связывает классы намного крепче: изменение базового задевает всех наследников. Поэтому совет опытных программистов такой: **сначала композиция, а наследование — когда нужен полиморфизм**. И не стройте длинных цепочек, двух уровней почти всегда достаточно.\n\n## Итоги\n- `class B : public A` — B получает всё, что есть у A.\n- `protected` видно наследникам, но не всем остальным.\n- `virtual` выбирает метод по настоящему типу, `override` проверяет, что замена удалась.\n- `= 0` делает метод чисто виртуальным, а класс абстрактным.\n- Классу с виртуальными методами нужен виртуальный деструктор.\n- Копия наследника в базовый тип срезает его часть: берите ссылки и указатели.\n- «Является» — наследование, «имеет» — композиция.",
  "tasks": [
   {
    "q": "Класс Person хранит имя и печатает приветствие. Напишите наследника Student: он добавляет номер курса и метод next, который переводит на следующий курс, но не дальше четвёртого.\n\n\nВходные данные:\nИмя (одно слово), курс (от 1 до 4) и количество переводов (от 0 до 10) через пробел.\n\n\nВыходные данные:\nДве строки: «Привет, я ИМЯ» и «Курс: K».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\nclass Person {\npublic:\n    explicit Person(const std::string& name) : name(name) {\n    }\n    void hello() const {\n        std::cout << \"Привет, я \" << name << \"\\n\";\n    }\nprivate:\n    std::string name;\n};\n\n// напишите класс Student с методами next и getYear\n\nint main() {\n    std::string name;\n    int year = 0, times = 0;\n    std::cin >> name >> year >> times;\n    Student s(name, year);\n    for (int i = 0; i < times; i++) {\n        s.next();\n    }\n    s.hello();\n    std::cout << \"Курс: \" << s.getYear() << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <string>\n\nclass Person {\npublic:\n    explicit Person(const std::string& name) : name(name) {\n    }\n    void hello() const {\n        std::cout << \"Привет, я \" << name << \"\\n\";\n    }\nprivate:\n    std::string name;\n};\n\nclass Student : public Person {\npublic:\n    Student(const std::string& name, int year) : Person(name), year(year) {\n    }\n    void next() {\n        if (year < 4) {\n            year++;\n        }\n    }\n    int getYear() const {\n        return year;\n    }\nprivate:\n    int year = 1;\n};\n\nint main() {\n    std::string name;\n    int year = 0, times = 0;\n    std::cin >> name >> year >> times;\n    Student s(name, year);\n    for (int i = 0; i < times; i++) {\n        s.next();\n    }\n    s.hello();\n    std::cout << \"Курс: \" << s.getYear() << \"\\n\";\n}",
    "method": "Имя закрыто в Person, поэтому наследник передаёт его в конструктор базового класса через список инициализации. Метод hello достался готовым, повторять его не нужно.",
    "tests": [
     {
      "input": "Анна 1 2",
      "expected": "Привет, я Анна\nКурс: 3"
     },
     {
      "input": "Али 3 10",
      "expected": "Привет, я Али\nКурс: 4"
     },
     {
      "input": "Зафар 2 0",
      "expected": "Привет, я Зафар\nКурс: 2"
     }
    ]
   },
   {
    "q": "Напишите наследников класса Transport: Bus, Taxi и Bike. Метод cost возвращает цену поездки: автобус всегда 40, такси — 100 и ещё 20 за каждый километр, велосипед — 5 за километр. Функция printCost уже готова.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: слово bus, taxi или bike и расстояние в километрах (целое от 1 до 100).\n\n\nВыходные данные:\nДля каждой строки цена поездки на отдельной строке.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\nclass Transport {\npublic:\n    virtual ~Transport() = default;\n    virtual int cost(int km) const = 0;\n};\n\n// напишите Bus, Taxi и Bike\n\nvoid printCost(const Transport& t, int km) {\n    std::cout << t.cost(km) << \"\\n\";\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string kind;\n        int km = 0;\n        std::cin >> kind >> km;\n        // вызовите printCost с нужным объектом\n    }\n}",
    "solution": "#include <iostream>\n#include <string>\n\nclass Transport {\npublic:\n    virtual ~Transport() = default;\n    virtual int cost(int km) const = 0;\n};\n\nclass Bus : public Transport {\npublic:\n    int cost(int) const override {\n        return 40;\n    }\n};\n\nclass Taxi : public Transport {\npublic:\n    int cost(int km) const override {\n        return 100 + 20 * km;\n    }\n};\n\nclass Bike : public Transport {\npublic:\n    int cost(int km) const override {\n        return 5 * km;\n    }\n};\n\nvoid printCost(const Transport& t, int km) {\n    std::cout << t.cost(km) << \"\\n\";\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string kind;\n        int km = 0;\n        std::cin >> kind >> km;\n        if (kind == \"bus\") {\n            printCost(Bus(), km);\n        } else if (kind == \"taxi\") {\n            printCost(Taxi(), km);\n        } else {\n            printCost(Bike(), km);\n        }\n    }\n}",
    "method": "Функция printCost не знает, какой транспорт ей дали, но вызов попадает в нужный класс. Автобусу расстояние не важно, поэтому имя параметра можно не писать. Слово override следит, чтобы заголовки совпали с базовым.",
    "tests": [
     {
      "input": "3\nbus 10\ntaxi 10\nbike 10",
      "expected": "40\n300\n50"
     },
     {
      "input": "1\ntaxi 1",
      "expected": "120"
     },
     {
      "input": "2\nbike 100\nbus 1",
      "expected": "500\n40"
     }
    ]
   },
   {
    "q": "Программа должна печатать сообщение с украшением, но всегда печатает простой текст. Причин две: наследник не заменил метод базового класса, а функция show срезает объект. Исправьте обе ошибки и добавьте override.\n\n\nВходные данные:\nСлово loud или frame и через пробел ещё одно слово — текст.\n\n\nВыходные данные:\nДля loud текст с тремя восклицательными знаками, для frame текст в квадратных скобках.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\nclass Style {\npublic:\n    virtual ~Style() = default;\n    virtual std::string apply(const std::string& text) const {\n        return text;\n    }\n};\n\nclass Loud : public Style {\npublic:\n    std::string apply(const std::string& text) {\n        return text + \"!!!\";\n    }\n};\n\nclass Frame : public Style {\npublic:\n    std::string apply(const std::string& text) {\n        return \"[\" + text + \"]\";\n    }\n};\n\nvoid show(Style style, const std::string& text) {\n    std::cout << style.apply(text) << \"\\n\";\n}\n\nint main() {\n    std::string kind, text;\n    std::cin >> kind >> text;\n    if (kind == \"loud\") {\n        show(Loud(), text);\n    } else {\n        show(Frame(), text);\n    }\n}",
    "solution": "#include <iostream>\n#include <string>\n\nclass Style {\npublic:\n    virtual ~Style() = default;\n    virtual std::string apply(const std::string& text) const {\n        return text;\n    }\n};\n\nclass Loud : public Style {\npublic:\n    std::string apply(const std::string& text) const override {\n        return text + \"!!!\";\n    }\n};\n\nclass Frame : public Style {\npublic:\n    std::string apply(const std::string& text) const override {\n        return \"[\" + text + \"]\";\n    }\n};\n\nvoid show(const Style& style, const std::string& text) {\n    std::cout << style.apply(text) << \"\\n\";\n}\n\nint main() {\n    std::string kind, text;\n    std::cin >> kind >> text;\n    if (kind == \"loud\") {\n        show(Loud(), text);\n    } else {\n        show(Frame(), text);\n    }\n}",
    "method": "У методов наследников не хватало const, поэтому они были новыми методами, а не заменой. Слово override сразу показало бы эту ошибку. А параметр Style по значению копировал только базовую часть. Со ссылкой объект остаётся целым.",
    "tests": [
     {
      "input": "loud hello",
      "expected": "hello!!!"
     },
     {
      "input": "frame hello",
      "expected": "[hello]"
     },
     {
      "input": "loud ok",
      "expected": "ok!!!"
     }
    ]
   },
   {
    "q": "Вычислите общую площадь фигур. Абстрактный класс Shape требует метод area. Наследники: Rect (ширина и высота) и Triangle (основание и высота, площадь — половина произведения). Фигуры создавайте в куче, храните в векторе указателей и обязательно освободите.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: слово rect или triangle и два целых числа (от 1 до 1000).\n\n\nВыходные данные:\nДве строки: «Всего: S» и «Самая большая: M». Числа с одним знаком после точки.",
    "lang": "cpp",
    "starter": "#include <iomanip>\n#include <iostream>\n#include <string>\n#include <vector>\n\nclass Shape {\npublic:\n    virtual ~Shape() = default;\n    virtual double area() const = 0;\n};\n\n// напишите Rect и Triangle\n\nint main() {\n    std::vector<Shape*> shapes;\n    // прочитайте фигуры, посчитайте ответ, вызовите delete для каждой\n}",
    "solution": "#include <iomanip>\n#include <iostream>\n#include <string>\n#include <vector>\n\nclass Shape {\npublic:\n    virtual ~Shape() = default;\n    virtual double area() const = 0;\n};\n\nclass Rect : public Shape {\npublic:\n    Rect(int w, int h) : w(w), h(h) {\n    }\n    double area() const override {\n        return w * h;\n    }\nprivate:\n    int w = 0;\n    int h = 0;\n};\n\nclass Triangle : public Shape {\npublic:\n    Triangle(int base, int h) : base(base), h(h) {\n    }\n    double area() const override {\n        return base * h / 2.0;\n    }\nprivate:\n    int base = 0;\n    int h = 0;\n};\n\nint main() {\n    std::vector<Shape*> shapes;\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string kind;\n        int a = 0, b = 0;\n        std::cin >> kind >> a >> b;\n        if (kind == \"rect\") {\n            shapes.push_back(new Rect(a, b));\n        } else {\n            shapes.push_back(new Triangle(a, b));\n        }\n    }\n    double total = 0, best = 0;\n    for (const Shape* s : shapes) {\n        double area = s->area();\n        total += area;\n        if (area > best) {\n            best = area;\n        }\n    }\n    std::cout << std::fixed << std::setprecision(1);\n    std::cout << \"Всего: \" << total << \"\\n\";\n    std::cout << \"Самая большая: \" << best << \"\\n\";\n    for (Shape* s : shapes) {\n        delete s;\n    }\n}",
    "method": "Вектор хранит указатели на базовый класс, поэтому в нём уживаются разные фигуры. После заполнения код уже не спрашивает, какая это фигура. Деструктор базового класса виртуальный, и delete через указатель на Shape безопасен. Делим на 2.0, чтобы не потерять половину.",
    "tests": [
     {
      "input": "3\nrect 2 3\ntriangle 3 3\nrect 1 1",
      "expected": "Всего: 11.5\nСамая большая: 6.0"
     },
     {
      "input": "1\ntriangle 1 1",
      "expected": "Всего: 0.5\nСамая большая: 0.5"
     },
     {
      "input": "2\nrect 1000 1000\ntriangle 1000 1000",
      "expected": "Всего: 1500000.0\nСамая большая: 1000000.0"
     }
    ]
   },
   {
    "q": "Рассчитайте зарплаты. Базовый класс Employee хранит имя и оклад в protected-полях. У Employee зарплата равна окладу. Manager получает ещё 10 за каждого подчинённого. Seller получает ещё 5 процентов от суммы продаж (целая часть). Каждый наследник вызывает базовый метод salary и прибавляет своё.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: тип (employee, manager или seller), имя, оклад (от 1 до 100000) и ещё одно целое число (от 0 до 1000000): для manager — количество подчинённых, для seller — сумма продаж, для employee оно всегда 0.\n\n\nВыходные данные:\nДля каждого сотрудника строка «имя: зарплата». В последней строке «Итого: S».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\nclass Employee {\npublic:\n    Employee(const std::string& name, int base) : name(name), base(base) {\n    }\n    virtual ~Employee() = default;\n    virtual int salary() const {\n        return base;\n    }\n    std::string getName() const {\n        return name;\n    }\nprotected:\n    std::string name;\n    int base = 0;\n};\n\n// напишите Manager и Seller\n\nint main() {\n    // прочитайте сотрудников и выведите зарплаты\n}",
    "solution": "#include <iostream>\n#include <string>\n\nclass Employee {\npublic:\n    Employee(const std::string& name, int base) : name(name), base(base) {\n    }\n    virtual ~Employee() = default;\n    virtual int salary() const {\n        return base;\n    }\n    std::string getName() const {\n        return name;\n    }\nprotected:\n    std::string name;\n    int base = 0;\n};\n\nclass Manager : public Employee {\npublic:\n    Manager(const std::string& name, int base, int team) : Employee(name, base), team(team) {\n    }\n    int salary() const override {\n        return Employee::salary() + team * 10;\n    }\nprivate:\n    int team = 0;\n};\n\nclass Seller : public Employee {\npublic:\n    Seller(const std::string& name, int base, int sales) : Employee(name, base), sales(sales) {\n    }\n    int salary() const override {\n        return Employee::salary() + sales * 5 / 100;\n    }\nprivate:\n    int sales = 0;\n};\n\nint report(const Employee& e) {\n    std::cout << e.getName() << \": \" << e.salary() << \"\\n\";\n    return e.salary();\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    long long total = 0;\n    for (int i = 0; i < n; i++) {\n        std::string kind, name;\n        int base = 0, extra = 0;\n        std::cin >> kind >> name >> base >> extra;\n        if (kind == \"manager\") {\n            total += report(Manager(name, base, extra));\n        } else if (kind == \"seller\") {\n            total += report(Seller(name, base, extra));\n        } else {\n            total += report(Employee(name, base));\n        }\n    }\n    std::cout << \"Итого: \" << total << \"\\n\";\n}",
    "method": "Запись Employee::salary() вызывает версию базового класса. Если правило оклада изменится, наследники менять не придётся. Отчёт принимает Employee по ссылке и подходит всем трём типам.",
    "tests": [
     {
      "input": "3\nemployee Анна 1000 0\nmanager Али 2000 5\nseller Зафар 500 10000",
      "expected": "Анна: 1000\nАли: 2050\nЗафар: 1000\nИтого: 4050"
     },
     {
      "input": "1\nseller x 100 19",
      "expected": "x: 100\nИтого: 100"
     },
     {
      "input": "2\nmanager a 1 0\nemployee b 2 0",
      "expected": "a: 1\nb: 2\nИтого: 3"
     }
    ]
   },
   {
    "q": "Класс Report наследуется от Document. Оба печатают сообщения в конструкторе и деструкторе. Объект создаётся в куче и удаляется через указатель на Document, но сейчас деструктор Report не вызывается, и программа содержит неопределённое поведение. Исправьте класс Document.\n\n\nВходные данные:\nСлова через пробел до конца ввода (от 1 до 10) — названия отчётов.\n\n\nВыходные данные:\nДля каждого отчёта четыре строки: «документ создан», «отчёт НАЗВАНИЕ создан», «отчёт НАЗВАНИЕ удалён», «документ удалён».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\nclass Document {\npublic:\n    Document() {\n        std::cout << \"документ создан\\n\";\n    }\n    ~Document() {\n        std::cout << \"документ удалён\\n\";\n    }\n};\n\nclass Report : public Document {\npublic:\n    explicit Report(const std::string& title) : title(title) {\n        std::cout << \"отчёт \" << title << \" создан\\n\";\n    }\n    ~Report() {\n        std::cout << \"отчёт \" << title << \" удалён\\n\";\n    }\nprivate:\n    std::string title;\n};\n\nint main() {\n    std::string title;\n    while (std::cin >> title) {\n        Document* d = new Report(title);\n        delete d;\n    }\n}",
    "solution": "#include <iostream>\n#include <string>\n\nclass Document {\npublic:\n    Document() {\n        std::cout << \"документ создан\\n\";\n    }\n    virtual ~Document() {\n        std::cout << \"документ удалён\\n\";\n    }\n};\n\nclass Report : public Document {\npublic:\n    explicit Report(const std::string& title) : title(title) {\n        std::cout << \"отчёт \" << title << \" создан\\n\";\n    }\n    ~Report() override {\n        std::cout << \"отчёт \" << title << \" удалён\\n\";\n    }\nprivate:\n    std::string title;\n};\n\nint main() {\n    std::string title;\n    while (std::cin >> title) {\n        Document* d = new Report(title);\n        delete d;\n    }\n}",
    "method": "Базовая часть создаётся первой, а разрушается последней. Без virtual команда delete видит только тип Document. Со словом virtual деструктор выбирается по настоящему типу. В Report полезно добавить override: тогда компилятор проверит базовый класс.",
    "tests": [
     {
      "input": "май",
      "expected": "документ создан\nотчёт май создан\nотчёт май удалён\nдокумент удалён"
     },
     {
      "input": "a b",
      "expected": "документ создан\nотчёт a создан\nотчёт a удалён\nдокумент удалён\nдокумент создан\nотчёт b создан\nотчёт b удалён\nдокумент удалён"
     },
     {
      "input": "x",
      "expected": "документ создан\nотчёт x создан\nотчёт x удалён\nдокумент удалён"
     }
    ]
   },
   {
    "q": "Соберите робота композицией. Класс Battery хранит заряд (от 0 до 100) и метод use, который отнимает заряд и возвращает false, если его не хватает. Класс Arm хранит, сколько ящиков он перенёс. Класс Robot содержит батарею и руку полями, а не наследует их. Перенос ящика стоит 15 заряда, команда charge заряжает батарею до 100.\n\n\nВходные данные:\nВ первой строке целое число — начальный заряд (от 0 до 100). Во второй команды через пробел (от 1 до 100 слов): move или charge.\n\n\nВыходные данные:\nДля каждой команды move, на которую не хватило заряда, строка «мало заряда». В последней строке «Ящиков: K, заряд: Z».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\nclass Battery {\n    // заряд, use, charge, get\n};\n\nclass Arm {\n    // счётчик ящиков\n};\n\nclass Robot {\n    // поля battery и arm, методы move, charge, show\n};\n\nint main() {\n    // выполните команды\n}",
    "solution": "#include <iostream>\n#include <string>\n\nclass Battery {\npublic:\n    explicit Battery(int level) : level(level) {\n    }\n    bool use(int amount) {\n        if (level < amount) {\n            return false;\n        }\n        level -= amount;\n        return true;\n    }\n    void charge() {\n        level = 100;\n    }\n    int get() const {\n        return level;\n    }\nprivate:\n    int level = 0;\n};\n\nclass Arm {\npublic:\n    void carry() {\n        boxes++;\n    }\n    int getBoxes() const {\n        return boxes;\n    }\nprivate:\n    int boxes = 0;\n};\n\nclass Robot {\npublic:\n    explicit Robot(int level) : battery(level) {\n    }\n    bool move() {\n        if (!battery.use(15)) {\n            return false;\n        }\n        arm.carry();\n        return true;\n    }\n    void charge() {\n        battery.charge();\n    }\n    void show() const {\n        std::cout << \"Ящиков: \" << arm.getBoxes() << \", заряд: \" << battery.get() << \"\\n\";\n    }\nprivate:\n    Battery battery;\n    Arm arm;\n};\n\nint main() {\n    int level = 0;\n    std::cin >> level;\n    Robot robot(level);\n    std::string command;\n    while (std::cin >> command) {\n        if (command == \"charge\") {\n            robot.charge();\n        } else if (!robot.move()) {\n            std::cout << \"мало заряда\\n\";\n        }\n    }\n    robot.show();\n}",
    "method": "Робот не является батареей, у него есть батарея, поэтому она стала полем. Каждая часть отвечает за своё, а Robot только согласует их. Заменить руку или батарею можно, не трогая остальное.",
    "tests": [
     {
      "input": "40\nmove move move charge move",
      "expected": "мало заряда\nЯщиков: 3, заряд: 85"
     },
     {
      "input": "0\nmove",
      "expected": "мало заряда\nЯщиков: 0, заряд: 0"
     },
     {
      "input": "15\nmove",
      "expected": "Ящиков: 1, заряд: 0"
     }
    ]
   },
   {
    "q": "Проверьте ходы шахматных фигур на пустой доске. Абстрактный класс Piece требует метод canMove, который принимает сдвиг по столбцам и по строкам. Ладья (rook) ходит по прямой, слон (bishop) — по диагонали, конь (knight) — буквой Г, король (king) — на соседнюю клетку. Остаться на месте нельзя никому.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 100). Дальше n строк: название фигуры и четыре целых числа от 1 до 8: столбец и строка начала, столбец и строка конца.\n\n\nВыходные данные:\nДля каждой строки «да» или «нет».",
    "lang": "cpp",
    "starter": "#include <cstdlib>\n#include <iostream>\n#include <string>\n\nclass Piece {\npublic:\n    virtual ~Piece() = default;\n    // dx и dy уже без знака\n    virtual bool canMove(int dx, int dy) const = 0;\n};\n\n// напишите Rook, Bishop, Knight и King\n\n// возвращает указатель на подходящую фигуру\nconst Piece* findPiece(const std::string& name) {\n    return nullptr;\n}\n\nint main() {\n    // прочитайте ходы и проверьте их\n}",
    "solution": "#include <cstdlib>\n#include <iostream>\n#include <string>\n\nclass Piece {\npublic:\n    virtual ~Piece() = default;\n    virtual bool canMove(int dx, int dy) const = 0;\n};\n\nclass Rook : public Piece {\npublic:\n    bool canMove(int dx, int dy) const override {\n        return dx == 0 || dy == 0;\n    }\n};\n\nclass Bishop : public Piece {\npublic:\n    bool canMove(int dx, int dy) const override {\n        return dx == dy;\n    }\n};\n\nclass Knight : public Piece {\npublic:\n    bool canMove(int dx, int dy) const override {\n        return dx * dy == 2;\n    }\n};\n\nclass King : public Piece {\npublic:\n    bool canMove(int dx, int dy) const override {\n        return dx <= 1 && dy <= 1;\n    }\n};\n\nconst Rook rook;\nconst Bishop bishop;\nconst Knight knight;\nconst King king;\n\nconst Piece* findPiece(const std::string& name) {\n    if (name == \"rook\") {\n        return &rook;\n    }\n    if (name == \"bishop\") {\n        return &bishop;\n    }\n    if (name == \"knight\") {\n        return &knight;\n    }\n    return &king;\n}\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    for (int i = 0; i < n; i++) {\n        std::string name;\n        int x1 = 0, y1 = 0, x2 = 0, y2 = 0;\n        std::cin >> name >> x1 >> y1 >> x2 >> y2;\n        int dx = std::abs(x1 - x2);\n        int dy = std::abs(y1 - y2);\n        const Piece* piece = findPiece(name);\n        bool ok = (dx != 0 || dy != 0) && piece->canMove(dx, dy);\n        std::cout << (ok ? \"да\" : \"нет\") << \"\\n\";\n    }\n}",
    "method": "Каждая фигура знает только своё правило. Общая проверка «не стоим на месте» вынесена из них и написана один раз. Фигуры созданы вне функций и живут до конца программы, поэтому указатель на них не повиснет. Конь сдвигается на 1 и 2, а произведение 2 бывает только в этом случае.",
    "tests": [
     {
      "input": "4\nrook 1 1 1 8\nbishop 1 1 3 4\nknight 2 1 3 3\nking 5 5 6 6",
      "expected": "да\nнет\nда\nда"
     },
     {
      "input": "2\nrook 4 4 4 4\nking 1 1 3 1",
      "expected": "нет\nнет"
     },
     {
      "input": "3\nbishop 8 1 1 8\nknight 1 1 3 3\nrook 1 1 2 2",
      "expected": "да\nнет\nнет"
     }
    ]
   },
   {
    "q": "Сделайте обработку слова цепочкой фильтров. Абстрактный класс Filter требует метод apply, который возвращает изменённую строку. Фильтры: upper делает буквы большими, reverse переворачивает, «cut k» оставляет первые k букв. Класс Pipeline хранит указатели на фильтры, применяет их по порядку и удаляет в деструкторе. Копирование Pipeline запретите.\n\n\nВходные данные:\nВ первой строке слово из латинских букв (от 1 до 100). Во второй целое число n (от 0 до 20). Дальше n строк: upper, reverse или «cut k» (k от 1 до 100).\n\n\nВыходные данные:\nСлово после каждого фильтра на отдельной строке. Если фильтров нет, выведите исходное слово.",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <cctype>\n#include <iostream>\n#include <string>\n#include <vector>\n\nclass Filter {\npublic:\n    virtual ~Filter() = default;\n    virtual std::string apply(const std::string& text) const = 0;\n};\n\nclass Upper : public Filter {\npublic:\n    std::string apply(const std::string& text) const override {\n        std::string result = text;\n        for (char& c : result) {\n            c = std::toupper(c);\n        }\n        return result;\n    }\n};\n\nclass Reverse : public Filter {\npublic:\n    std::string apply(const std::string& text) const override {\n        std::string result;\n        for (char c : text) {\n            result = c + result;\n        }\n        return result;\n    }\n};\n\nclass Cut : public Filter {\npublic:\n    explicit Cut(int length) : length(length) {\n    }\n    std::string apply(const std::string& text) const override {\n        return text.substr(0, length);\n    }\nprivate:\n    int length = 0;\n};\n\nclass Pipeline {\npublic:\n    Pipeline() {\n    }\n    ~Pipeline() {\n        for (Filter* f : filters) {\n            delete f;\n        }\n    }\n    Pipeline(const Pipeline&) = delete;\n    Pipeline& operator=(const Pipeline&) = delete;\n    void add(Filter* f) {\n        filters.push_back(f);\n    }\n    void run(std::string text) const {\n        if (filters.empty()) {\n            std::cout << text << \"\\n\";\n        }\n        for (const Filter* f : filters) {\n            text = f->apply(text);\n            std::cout << text << \"\\n\";\n        }\n    }\nprivate:\n    std::vector<Filter*> filters;\n};\n\nint main() {\n    std::string word;\n    int n = 0;\n    std::cin >> word >> n;\n    Pipeline pipeline;\n    for (int i = 0; i < n; i++) {\n        std::string command;\n        std::cin >> command;\n        if (command == \"upper\") {\n            pipeline.add(new Upper());\n        } else if (command == \"reverse\") {\n            pipeline.add(new Reverse());\n        } else {\n            int k = 0;\n            std::cin >> k;\n            pipeline.add(new Cut(k));\n        }\n    }\n    pipeline.run(word);\n}",
    "method": "Pipeline владеет фильтрами: получает их через add и удаляет в деструкторе, это RAII. Копия удалила бы их второй раз, поэтому копирование запрещено. Чтобы добавить новый фильтр, нужен только новый класс, а Pipeline не изменится. Метод substr сам останавливается в конце строки.",
    "tests": [
     {
      "input": "hello\n3\nupper\ncut 3\nreverse",
      "expected": "HELLO\nHEL\nLEH"
     },
     {
      "input": "word\n0",
      "expected": "word"
     },
     {
      "input": "ab\n2\ncut 10\nreverse",
      "expected": "ab\nba"
     }
    ]
   },
   {
    "q": "Вычислите выражение, построив из него дерево объектов. Выражение записано так, что знак стоит перед двумя своими частями: «+ 2 * 3 4» означает 2 + 3 * 4. Абстрактный класс Node требует методы value (вычислить) и text (обычная запись со скобками). Наследники: Number и Operation, которая хранит знак и два указателя на Node и удаляет их в деструкторе.\n\n\nВходные данные:\nОдна строка: числа (целые от 0 до 1000) и знаки +, -, * через пробел. Выражение правильное, знаков не больше 20, результат помещается в long long.\n\n\nВыходные данные:\nОдна строка: запись выражения, где каждая операция взята в скобки, затем « = » и значение.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <string>\n\nclass Node {\npublic:\n    virtual ~Node() = default;\n    virtual long long value() const = 0;\n    virtual std::string text() const = 0;\n};\n\n// напишите Number и Operation\n\n// читает одно выражение и возвращает его дерево\nNode* read() {\n    std::string word;\n    std::cin >> word;\n    // знак: прочитайте рекурсивно две части; число: создайте Number\n    return nullptr;\n}\n\nint main() {\n    Node* root = read();\n    std::cout << root->text() << \" = \" << root->value() << \"\\n\";\n    delete root;\n}",
    "solution": "#include <iostream>\n#include <string>\n\nclass Node {\npublic:\n    virtual ~Node() = default;\n    virtual long long value() const = 0;\n    virtual std::string text() const = 0;\n};\n\nclass Number : public Node {\npublic:\n    explicit Number(long long number) : number(number) {\n    }\n    long long value() const override {\n        return number;\n    }\n    std::string text() const override {\n        return std::to_string(number);\n    }\nprivate:\n    long long number = 0;\n};\n\nclass Operation : public Node {\npublic:\n    Operation(char sign, Node* left, Node* right) : sign(sign), left(left), right(right) {\n    }\n    ~Operation() override {\n        delete left;\n        delete right;\n    }\n    Operation(const Operation&) = delete;\n    Operation& operator=(const Operation&) = delete;\n    long long value() const override {\n        long long a = left->value();\n        long long b = right->value();\n        switch (sign) {\n            case '+':\n                return a + b;\n            case '-':\n                return a - b;\n            default:\n                return a * b;\n        }\n    }\n    std::string text() const override {\n        return \"(\" + left->text() + \" \" + sign + \" \" + right->text() + \")\";\n    }\nprivate:\n    char sign;\n    Node* left;\n    Node* right;\n};\n\nNode* read() {\n    std::string word;\n    std::cin >> word;\n    if (word == \"+\" || word == \"-\" || word == \"*\") {\n        Node* left = read();\n        Node* right = read();\n        return new Operation(word[0], left, right);\n    }\n    return new Number(std::stoi(word));\n}\n\nint main() {\n    Node* root = read();\n    std::cout << root->text() << \" = \" << root->value() << \"\\n\";\n    delete root;\n}",
    "method": "Операция не знает, что лежит в её частях: число или другая операция. Ей достаточно вызвать value, и полиморфизм сделает остальное. Левую часть читаем отдельной строкой до правой: порядок вычисления аргументов функции в C++ не определён. Удаление корня по цепочке удаляет всё дерево.",
    "tests": [
     {
      "input": "+ 2 * 3 4",
      "expected": "(2 + (3 * 4)) = 14"
     },
     {
      "input": "7",
      "expected": "7 = 7"
     },
     {
      "input": "- * 2 5 + 10 1",
      "expected": "((2 * 5) - (10 + 1)) = -1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что получает класс B, если он описан как class B : public A?",
    "o": [
     "Только имя класса A",
     "Поля и методы класса A",
     "Копию одного объекта A",
     "Доступ к private-полям A"
    ],
    "a": 1,
    "e": "Закрытые поля тоже есть внутри объекта, но обратиться к ним напрямую наследник не может."
   },
   {
    "q": "Кому видны protected-члены?",
    "o": [
     "Всем частям программы",
     "Только функции main",
     "Самому классу и его наследникам",
     "Только другим объектам в векторе"
    ],
    "a": 2,
    "e": "Это средний вариант между private и public."
   },
   {
    "q": "Что меняет слово virtual у метода?",
    "o": [
     "Метод выполняется быстрее",
     "Метод нельзя вызвать снаружи",
     "Метод создаёт копию объекта",
     "Метод выбирается по настоящему типу объекта"
    ],
    "a": 3,
    "e": "Выбор происходит при запуске программы, а не при сборке."
   },
   {
    "q": "Зачем писать override?",
    "o": [
     "Чтобы метод стал закрытым",
     "Чтобы компилятор проверил, что замена удалась",
     "Чтобы вызвать метод базового класса",
     "Чтобы метод выполнился дважды"
    ],
    "a": 1,
    "e": "При опечатке или забытом const программа не соберётся, и ошибка найдётся сразу."
   },
   {
    "q": "Что означает virtual double area() const = 0;?",
    "o": [
     "Метод всегда возвращает ноль",
     "Метод удалён и запрещён",
     "Тела нет, его обязаны написать наследники",
     "Метод можно вызвать ноль раз"
    ],
    "a": 2,
    "e": "Класс с таким методом становится абстрактным."
   },
   {
    "q": "Можно ли создать объект абстрактного класса?",
    "o": [
     "Да, как обычный объект",
     "Да, но только в куче",
     "Нет, можно создать только наследника",
     "Да, если нет конструктора"
    ],
    "a": 2,
    "e": "Зато ссылки и указатели на абстрактный класс разрешены."
   },
   {
    "q": "Зачем базовому классу виртуальный деструктор?",
    "o": [
     "Чтобы объект жил дольше",
     "Чтобы delete через базовый указатель удалял объект правильно",
     "Чтобы деструктор можно было не писать в наследнике",
     "Чтобы память выделялась в стеке"
    ],
    "a": 1,
    "e": "Без него это неопределённое поведение, и деструктор наследника может не сработать."
   },
   {
    "q": "Что такое срезка объекта?",
    "o": [
     "Удаление лишних полей класса",
     "Деление вектора на две части",
     "При копировании в базовый тип теряется часть наследника",
     "Вызов деструктора раньше времени"
    ],
    "a": 2,
    "e": "Чтобы её избежать, передавайте объекты по ссылке или указателю."
   },
   {
    "q": "Как хранить в одном векторе фигуры разных классов?",
    "o": [
     "std::vector<Shape>",
     "std::vector<Square>",
     "std::vector<double>",
     "std::vector<Shape*>"
    ],
    "a": 3,
    "e": "Указатели на базовый класс одинаковы по типу, а объекты за ними разные."
   },
   {
    "q": "Что выбрать для связи «у машины есть двигатель»?",
    "o": [
     "Наследовать машину от двигателя",
     "Сделать двигатель полем машины",
     "Наследовать двигатель от машины",
     "Объявить двигатель другом машины"
    ],
    "a": 1,
    "e": "«Есть» — это композиция, «является» — наследование."
   }
  ]
 },
 {
  "id": "cpp-4-1",
  "body": "## Зачем нужны исключения\nПрограмма живёт в неидеальном мире. Пользователь вместо числа вводит «abc», на счёте не хватает денег, файл удалили. Функция замечает беду, но часто **не знает, что с ней делать**. Функция деления не решает, показать ли сообщение или спросить число ещё раз. Это решает тот, кто её вызвал.\n\n**Исключение** — это сигнал об ошибке, который функция посылает наверх, тому, кто её вызвал. Обычная работа прерывается, и управление переходит к месту, где ошибку умеют обработать. Это как пожарная тревога: кнопку жмёт любой, а что делать, решает дежурный.\n\nТакой сигнал нельзя не заметить случайно. Если его никто не обработал, программа остановится, а не продолжит работу с испорченными данными.\n\n## throw, try, catch\nНужны три слова:\n- `throw` — бросить исключение;\n- `try` — блок, в котором ошибка возможна;\n- `catch` — обработчик, который её ловит.\n\n```cpp\n#include <iostream>\n#include <stdexcept>\n\nint divide(int a, int b) {\n    if (b == 0) {\n        throw std::runtime_error(\"деление на ноль\");\n    }\n    return a / b;\n}\n\nint main() {\n    try {\n        std::cout << divide(10, 2) << \"\\n\"; // 5\n        std::cout << divide(7, 0) << \"\\n\";  // ничего не напечатает\n        std::cout << \"конец блока\\n\";       // сюда не дойдём\n    } catch (const std::runtime_error& e) {\n        std::cout << \"Ошибка: \" << e.what() << \"\\n\"; // Ошибка: деление на ноль\n    }\n    std::cout << \"Работаем дальше\\n\"; // Работаем дальше\n}\n```\nВторой вызов бросил исключение. Функция `divide` сразу закончилась, остаток блока `try` пропущен, выполнился `catch`. Дальше программа идёт как обычно. Без ошибки `catch` пропускается.\n\nМетод `what()` возвращает текст, который передали при создании исключения.\n\n> Ловите исключения по константной ссылке: `const std::runtime_error& e`. Так не создаётся копия и не теряется настоящий тип объекта.\n\nЕсли подходящего `catch` нет нигде, даже в `main`, программа аварийно завершается.\n\n## Стандартные исключения\nВ библиотеке `<stdexcept>` есть готовые классы. Все они наследуют от `std::exception`, у которого есть виртуальный метод `what()`:\n- `std::invalid_argument` — неподходящий аргумент;\n- `std::out_of_range` — выход за границы;\n- `std::runtime_error` — ошибка, которая видна только во время работы;\n- `std::logic_error` — ошибка в логике самой программы.\n\nПервые два наследуют от `std::logic_error`. Библиотека и сама бросает исключения. Например, `v.at(10)` бросает `std::out_of_range`, а `std::stoi` — `std::invalid_argument` для текста без числа и `std::out_of_range` для слишком большого числа:\n```cpp\nstd::vector<std::string> inputs = {\"42\", \"abc\", \"99999999999\"};\nfor (const std::string& text : inputs) {\n    try {\n        int n = std::stoi(text);\n        std::cout << n << \"\\n\";\n    } catch (const std::invalid_argument& e) {\n        std::cout << \"не число\\n\";\n    } catch (const std::out_of_range& e) {\n        std::cout << \"слишком большое\\n\";\n    }\n}\n// 42\n// не число\n// слишком большое\n```\nОбработчиков может быть несколько. Они проверяются **сверху вниз**, срабатывает первый подходящий. Обработчик базового класса ловит и всех наследников. Поэтому сначала пишут частные типы, а `std::exception` — последним:\n```cpp\ntry {\n    std::vector<int> v = {1, 2};\n    std::cout << v.at(5) << \"\\n\";\n} catch (const std::out_of_range& e) {\n    std::cout << \"нет такого индекса\\n\"; // нет такого индекса\n} catch (const std::exception& e) {\n    std::cout << \"другая ошибка: \" << e.what() << \"\\n\";\n}\n```\nЗапись `catch (...)` ловит вообще всё, но не знает, что именно. Её ставят самой последней.\n\nТекст `what()` у библиотечных исключений зависит от компилятора. Различайте ошибки по типу, а не по тексту.\n\n## Свои исключения\nБросить можно даже число: `throw 5;`, но смысл его неясен. Лучше создать класс-наследник, в который можно положить подробности:\n```cpp\n#include <iostream>\n#include <stdexcept>\n#include <string>\n\nclass NotEnoughMoney : public std::runtime_error {\npublic:\n    explicit NotEnoughMoney(int missing)\n        : std::runtime_error(\"не хватает денег\"), missing_(missing) {}\n    int missing() const { return missing_; }\n\nprivate:\n    int missing_;\n};\n\nint withdraw(int balance, int amount) {\n    if (amount > balance) {\n        throw NotEnoughMoney(amount - balance);\n    }\n    return balance - amount;\n}\n\nint main() {\n    try {\n        withdraw(100, 250);\n    } catch (const NotEnoughMoney& e) {\n        std::cout << e.what() << \": \" << e.missing() << \"\\n\"; // не хватает денег: 150\n    }\n}\n```\nТекст передаём конструктору базового класса, и `what()` уже работает. Своё поле хранит то, что пригодится обработчику.\n\n### Пробросить дальше\nИногда обработчик делает только часть работы, например пишет в журнал. Тогда команда `throw;` без значения отправляет то же исключение дальше, наверх:\n```cpp\n#include <iostream>\n#include <stdexcept>\n\nvoid load() {\n    try {\n        throw std::runtime_error(\"файл пуст\");\n    } catch (const std::exception& e) {\n        std::cout << \"в журнал: \" << e.what() << \"\\n\";\n        throw; // то же исключение идёт дальше\n    }\n}\n\nint main() {\n    try {\n        load();\n    } catch (const std::exception& e) {\n        std::cout << \"main: \" << e.what() << \"\\n\";\n    }\n}\n// в журнал: файл пуст\n// main: файл пуст\n```\nПишите именно `throw;`. Вариант `throw e;` создаст копию базового типа без подробностей наследника.\n\n## Раскрутка стека\nИсключение поднимается через все вызванные функции, пока не найдёт `catch`. По дороге оно закрывает каждую функцию и **вызывает деструкторы** её локальных объектов. Это называется **раскруткой стека**:\n```cpp\n#include <iostream>\n#include <stdexcept>\n#include <string>\n\nclass Door {\npublic:\n    explicit Door(std::string name) : name_(name) { std::cout << \"открыта \" << name_ << \"\\n\"; }\n    ~Door() { std::cout << \"закрыта \" << name_ << \"\\n\"; }\n\nprivate:\n    std::string name_;\n};\n\nvoid inner() {\n    Door b(\"кухня\");\n    throw std::runtime_error(\"пожар\");\n}\n\nvoid outer() {\n    Door a(\"прихожая\");\n    inner();\n    std::cout << \"сюда не дойдём\\n\";\n}\n\nint main() {\n    try {\n        outer();\n    } catch (const std::exception& e) {\n        std::cout << \"ошибка: \" << e.what() << \"\\n\";\n    }\n}\n// открыта прихожая\n// открыта кухня\n// закрыта кухня\n// закрыта прихожая\n// ошибка: пожар\n```\nПоэтому так важен RAII: память в `std::vector` освободится сама. А ручной `delete` в конце функции при исключении не выполнится, и память утечёт.\n\n## noexcept\nСлово `noexcept` после параметров обещает: функция не бросает исключений.\n```cpp\n#include <iostream>\n\nint twice(int x) noexcept {\n    return x * 2;\n}\n\nint main() {\n    std::cout << twice(4) << \"\\n\";          // 8\n    std::cout << noexcept(twice(4)) << \"\\n\"; // 1, то есть не бросает\n}\n```\nОбещание серьёзное: если исключение всё же вылетит из такой функции, программа **сразу аварийно завершится**, и `catch` снаружи не поможет.\n\nДеструкторы считаются `noexcept` по умолчанию. Не выпускайте из них исключений: во время раскрутки стека второе исключение остановит программу.\n\n## Гарантии безопасности\nЧто останется с объектом, если его метод бросил исключение? Различают уровни:\n- **базовая гарантия** — ничего не утекло, объект исправен, но данные могли измениться;\n- **строгая гарантия** — либо всё получилось, либо всё осталось как было;\n- **гарантия отсутствия исключений** — ошибок не бывает, это `noexcept`.\n\nСтрогую гарантию легко получить приёмом «сделай на копии, потом подмени»:\n```cpp\n#include <iostream>\n#include <stdexcept>\n#include <vector>\n\nvoid addAll(std::vector<int>& target, const std::vector<int>& items) {\n    std::vector<int> copy = target;\n    for (int x : items) {\n        if (x < 0) {\n            throw std::invalid_argument(\"отрицательное число\");\n        }\n        copy.push_back(x);\n    }\n    target.swap(copy); // обмен содержимым не бросает исключений\n}\n\nint main() {\n    std::vector<int> data = {1, 2};\n    try {\n        addAll(data, {3, -1, 4});\n    } catch (const std::exception& e) {\n        std::cout << data.size() << \"\\n\"; // 2\n    }\n}\n```\nЕсли бы мы добавляли сразу в `target`, там осталась бы лишняя тройка. Метод `swap` меняет содержимое двух векторов местами.\n\n## Ошибка вместо исключения: коды и std::optional\nЕсли неудача — **обычное дело**, например поиск ничего не нашёл, проще вернуть ответ. Старый способ — код ошибки: вернуть -1 или `false`. Но -1 легко принять за настоящий результат.\n\nСовременный способ — `std::optional` из библиотеки `<optional>`. Это коробка, в которой либо лежит значение, либо пусто. В угловых скобках пишут тип значения:\n```cpp\n#include <iostream>\n#include <optional>\n#include <vector>\n\nstd::optional<int> firstEven(const std::vector<int>& v) {\n    for (int x : v) {\n        if (x % 2 == 0) {\n            return x;\n        }\n    }\n    return std::nullopt; // пусто\n}\n\nint main() {\n    std::optional<int> a = firstEven({3, 8, 5});\n    if (a) {\n        std::cout << *a << \"\\n\"; // 8\n    }\n    std::optional<int> b = firstEven({1, 3});\n    std::cout << b.has_value() << \"\\n\"; // 0\n    std::cout << b.value_or(-1) << \"\\n\"; // -1\n}\n```\nПроверка `if (a)` говорит, есть ли значение, `*a` достаёт его. Метод `value_or(x)` даёт запасной вариант. Писать `*b` для пустой коробки нельзя, это неопределённое поведение. Метод `b.value()` в таком случае бросит исключение.\n\nКак выбрать:\n- отсутствие результата — норма: `std::optional`;\n- случилось то, чего не должно быть, и продолжать нельзя: исключение.\n\n## Типичные ошибки\n- Пустой `catch`: ошибка исчезла, и никто о ней не узнает.\n- Исключения вместо `if` в обычной логике. Бросок намного медленнее проверки.\n- `try` вокруг каждой строки. Ловите там, где понятно, что делать.\n\n## Итоги\n- `throw` бросает, `try` окружает опасный код, `catch` ловит по константной ссылке.\n- Обработчики проверяются сверху вниз: от частных типов к общим.\n- Своё исключение наследует от `std::runtime_error` и хранит подробности.\n- При раскрутке стека вызываются деструкторы, поэтому RAII защищает от утечек.\n- `noexcept` — обещание не бросать исключений.\n- `std::optional` подходит, когда результата может не быть.",
  "tasks": [
   {
    "q": "Напишите функцию divide, которая делит первое число на второе нацело и бросает std::runtime_error с текстом «деление на ноль», если второе число равно нулю. Программа должна поймать исключение и напечатать его текст.\n\n\nВходные данные:\nДва целых числа через пробел (от -1000 до 1000).\n\n\nВыходные данные:\nРезультат деления нацело или строка «Ошибка: деление на ноль».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <stdexcept>\n\nint divide(int a, int b) {\n    // бросьте исключение, если b равно нулю\n    return a / b;\n}\n\n\nint main() {\n    int a = 0, b = 0;\n    std::cin >> a >> b;\n    // вызовите divide внутри try\n}",
    "solution": "#include <iostream>\n#include <stdexcept>\n\nint divide(int a, int b) {\n    if (b == 0) {\n        throw std::runtime_error(\"деление на ноль\");\n    }\n    return a / b;\n}\n\n\nint main() {\n    int a = 0, b = 0;\n    std::cin >> a >> b;\n    try {\n        std::cout << divide(a, b) << \"\\n\";\n    } catch (const std::runtime_error& e) {\n        std::cout << \"Ошибка: \" << e.what() << \"\\n\";\n    }\n}",
    "method": "Функция только сообщает о беде, а печатает сообщение main. Исключение ловим по константной ссылке, текст достаём методом what().",
    "tests": [
     {
      "input": "17 5",
      "expected": "3"
     },
     {
      "input": "8 0",
      "expected": "Ошибка: деление на ноль"
     },
     {
      "input": "-20 4",
      "expected": "-5"
     }
    ]
   },
   {
    "q": "В анкетах вместо возраста иногда пишут что попало. Переведите каждое слово в число функцией std::stoi и посчитайте, сколько слов оказались числами, сколько не числами и сколько слишком большими.\n\n\nВходные данные:\nОт 1 до 100 слов через пробел до конца ввода. Слово — либо целое число, возможно со знаком минус, либо набор латинских букв.\n\n\nВыходные данные:\nТри строки: «Числа: A», «Не числа: B», «Слишком большие: C».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <stdexcept>\n#include <string>\n\nint main() {\n    std::string word;\n    int good = 0, bad = 0, big = 0;\n    while (std::cin >> word) {\n        // переведите слово в число внутри try и поймайте два вида исключений\n    }\n    std::cout << \"Числа: \" << good << \"\\n\";\n    std::cout << \"Не числа: \" << bad << \"\\n\";\n    std::cout << \"Слишком большие: \" << big << \"\\n\";\n}",
    "solution": "#include <iostream>\n#include <stdexcept>\n#include <string>\n\nint main() {\n    std::string word;\n    int good = 0, bad = 0, big = 0;\n    while (std::cin >> word) {\n        try {\n            std::stoi(word);\n            good++;\n        } catch (const std::invalid_argument& e) {\n            bad++;\n        } catch (const std::out_of_range& e) {\n            big++;\n        }\n    }\n    std::cout << \"Числа: \" << good << \"\\n\";\n    std::cout << \"Не числа: \" << bad << \"\\n\";\n    std::cout << \"Слишком большие: \" << big << \"\\n\";\n}",
    "method": "Функция stoi бросает invalid_argument для текста без числа и out_of_range для числа, которое не помещается в int. Блок try стоит внутри цикла, поэтому одна ошибка не прерывает чтение остальных слов.",
    "tests": [
     {
      "input": "12 abc -5 99999999999",
      "expected": "Числа: 2\nНе числа: 1\nСлишком большие: 1"
     },
     {
      "input": "x y z",
      "expected": "Числа: 0\nНе числа: 3\nСлишком большие: 0"
     },
     {
      "input": "2147483647 2147483648",
      "expected": "Числа: 1\nНе числа: 0\nСлишком большие: 1"
     }
    ]
   },
   {
    "q": "Проверьте данные нового пользователя. Функция check должна бросать std::invalid_argument с подходящим текстом при первой найденной ошибке. Проверки идут по порядку: имя короче 3 символов — «короткое имя», возраст меньше 18 — «рано регистрироваться», пароль без единой цифры — «слабый пароль».\n\n\nВходные данные:\nИмя, возраст и пароль через пробел. Имя и пароль — слова из латинских букв и цифр, возраст — целое число от 0 до 120.\n\n\nВыходные данные:\nСтрока «Добро пожаловать, ИМЯ» или «Отказ: ТЕКСТ».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <stdexcept>\n#include <string>\n\nvoid check(const std::string& name, int age, const std::string& password) {\n    // три проверки по порядку\n}\n\n\nint main() {\n    std::string name, password;\n    int age = 0;\n    std::cin >> name >> age >> password;\n    // вызовите check и напечатайте результат\n}",
    "solution": "#include <iostream>\n#include <stdexcept>\n#include <string>\n\nvoid check(const std::string& name, int age, const std::string& password) {\n    if (name.size() < 3) {\n        throw std::invalid_argument(\"короткое имя\");\n    }\n    if (age < 18) {\n        throw std::invalid_argument(\"рано регистрироваться\");\n    }\n    for (char c : password) {\n        if (c >= '0' && c <= '9') {\n            return;\n        }\n    }\n    throw std::invalid_argument(\"слабый пароль\");\n}\n\n\nint main() {\n    std::string name, password;\n    int age = 0;\n    std::cin >> name >> age >> password;\n    try {\n        check(name, age, password);\n        std::cout << \"Добро пожаловать, \" << name << \"\\n\";\n    } catch (const std::invalid_argument& e) {\n        std::cout << \"Отказ: \" << e.what() << \"\\n\";\n    }\n}",
    "method": "Бросок сразу завершает функцию, поэтому следующие проверки не выполняются и порядок соблюдается сам. Приветствие стоит внутри try после вызова: до него дойдём, только если исключения не было.",
    "tests": [
     {
      "input": "Alice 30 cat7",
      "expected": "Добро пожаловать, Alice"
     },
     {
      "input": "Al 15 abc",
      "expected": "Отказ: короткое имя"
     },
     {
      "input": "Bobur 18 secret",
      "expected": "Отказ: слабый пароль"
     }
    ]
   },
   {
    "q": "Функция должна найти позицию первого числа, которое больше заданного. Такого числа может не быть, поэтому верните std::optional.\n\n\nВходные данные:\nВ первой строке два целых числа: количество n (от 1 до 1000) и порог (от -1000 до 1000). Во второй n целых чисел через пробел (от -1000 до 1000).\n\n\nВыходные данные:\nСтрока «Позиция: P», где P считается с 1, или «Не найдено».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <optional>\n#include <vector>\n\nstd::optional<int> findGreater(const std::vector<int>& v, int limit) {\n    // верните позицию или std::nullopt\n    return std::nullopt;\n}\n\n\nint main() {\n    int n = 0, limit = 0;\n    std::cin >> n >> limit;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    // вызовите функцию и проверьте результат\n}",
    "solution": "#include <iostream>\n#include <optional>\n#include <vector>\n\nstd::optional<int> findGreater(const std::vector<int>& v, int limit) {\n    int position = 1;\n    for (int x : v) {\n        if (x > limit) {\n            return position;\n        }\n        position++;\n    }\n    return std::nullopt;\n}\n\n\nint main() {\n    int n = 0, limit = 0;\n    std::cin >> n >> limit;\n    std::vector<int> v(n);\n    for (int& x : v) {\n        std::cin >> x;\n    }\n    std::optional<int> found = findGreater(v, limit);\n    if (found) {\n        std::cout << \"Позиция: \" << *found << \"\\n\";\n    } else {\n        std::cout << \"Не найдено\\n\";\n    }\n}",
    "method": "Не найти — обычный исход, а не авария, поэтому исключение здесь лишнее. Тип optional прямо в заголовке функции говорит, что ответа может не быть. Звёздочку ставим только после проверки.",
    "tests": [
     {
      "input": "5 10\n3 10 15 20 7",
      "expected": "Позиция: 3"
     },
     {
      "input": "3 100\n1 2 3",
      "expected": "Не найдено"
     },
     {
      "input": "1 -5\n0",
      "expected": "Позиция: 1"
     }
    ]
   },
   {
    "q": "Обработчики исключений стоят в неправильном порядке, и программа всегда печатает «Ошибка». Исправьте порядок. Функции check и main не меняйте, правьте только обработчики в функции describe.\n\n\nВходные данные:\nОдно целое число — температура (от -1000 до 1000).\n\n\nВыходные данные:\nСтрока «Слишком холодно: нужно ещё N», если число меньше 15, где N — сколько градусов не хватает. Строка «Ошибка: перегрев», если число больше 30. Иначе «Хорошо».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <stdexcept>\n\nclass TooCold : public std::runtime_error {\npublic:\n    explicit TooCold(int missing) : std::runtime_error(\"холодно\"), missing_(missing) {}\n    int missing() const { return missing_; }\n\nprivate:\n    int missing_;\n};\n\nvoid check(int t) {\n    if (t < 15) {\n        throw TooCold(15 - t);\n    }\n    if (t > 30) {\n        throw std::runtime_error(\"перегрев\");\n    }\n}\n\nvoid describe(int t) {\n    try {\n        check(t);\n        std::cout << \"Хорошо\\n\";\n    } catch (const std::exception& e) {\n        std::cout << \"Ошибка: \" << e.what() << \"\\n\";\n    } catch (const TooCold& e) {\n        std::cout << \"Слишком холодно: нужно ещё \" << e.missing() << \"\\n\";\n    }\n}\n\n\nint main() {\n    int t = 0;\n    std::cin >> t;\n    describe(t);\n}",
    "solution": "#include <iostream>\n#include <stdexcept>\n\nclass TooCold : public std::runtime_error {\npublic:\n    explicit TooCold(int missing) : std::runtime_error(\"холодно\"), missing_(missing) {}\n    int missing() const { return missing_; }\n\nprivate:\n    int missing_;\n};\n\nvoid check(int t) {\n    if (t < 15) {\n        throw TooCold(15 - t);\n    }\n    if (t > 30) {\n        throw std::runtime_error(\"перегрев\");\n    }\n}\n\nvoid describe(int t) {\n    try {\n        check(t);\n        std::cout << \"Хорошо\\n\";\n    } catch (const TooCold& e) {\n        std::cout << \"Слишком холодно: нужно ещё \" << e.missing() << \"\\n\";\n    } catch (const std::exception& e) {\n        std::cout << \"Ошибка: \" << e.what() << \"\\n\";\n    }\n}\n\n\nint main() {\n    int t = 0;\n    std::cin >> t;\n    describe(t);\n}",
    "method": "Обработчики проверяются сверху вниз, и обработчик базового класса ловит всех наследников. TooCold — наследник std::exception, поэтому его обработчик должен стоять раньше. Компилятор об этой ошибке предупреждает.",
    "tests": [
     {
      "input": "10",
      "expected": "Слишком холодно: нужно ещё 5"
     },
     {
      "input": "45",
      "expected": "Ошибка: перегрев"
     },
     {
      "input": "15",
      "expected": "Хорошо"
     }
    ]
   },
   {
    "q": "Покажите раскрутку стека. Рекурсивная функция go спускается на этажи 1, 2, 3 и так далее. На каждом этаже создаётся объект Lamp: конструктор печатает «включена N», деструктор — «выключена N». На опасном этаже функция после создания лампы бросает исключение с текстом «стоп». Если опасный этаж больше последнего, исключения не будет.\n\n\nВходные данные:\nДва целых числа через пробел: последний этаж (от 1 до 20) и опасный этаж (от 1 до 100).\n\n\nВыходные данные:\nСтроки конструкторов и деструкторов в порядке их работы. В последней строке «поймано: стоп» или «дошли до конца».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <stdexcept>\n\nclass Lamp {\npublic:\n    // конструктор и деструктор\n\nprivate:\n    int floor_;\n};\n\nvoid go(int floor, int last, int danger) {\n    // создайте лампу, проверьте опасность, идите дальше\n}\n\n\nint main() {\n    int last = 0, danger = 0;\n    std::cin >> last >> danger;\n    // вызовите go(1, last, danger)\n}",
    "solution": "#include <iostream>\n#include <stdexcept>\n\nclass Lamp {\npublic:\n    explicit Lamp(int floor) : floor_(floor) { std::cout << \"включена \" << floor_ << \"\\n\"; }\n    ~Lamp() { std::cout << \"выключена \" << floor_ << \"\\n\"; }\n\nprivate:\n    int floor_;\n};\n\nvoid go(int floor, int last, int danger) {\n    Lamp lamp(floor);\n    if (floor == danger) {\n        throw std::runtime_error(\"стоп\");\n    }\n    if (floor < last) {\n        go(floor + 1, last, danger);\n    }\n}\n\n\nint main() {\n    int last = 0, danger = 0;\n    std::cin >> last >> danger;\n    try {\n        go(1, last, danger);\n        std::cout << \"дошли до конца\\n\";\n    } catch (const std::exception& e) {\n        std::cout << \"поймано: \" << e.what() << \"\\n\";\n    }\n}",
    "method": "Исключение закрывает функции одну за другой от самой глубокой к первой и вызывает деструкторы. Поэтому лампы гаснут в обратном порядке, а сообщение из catch появляется только после них. Без исключения порядок такой же: деструкторы работают при обычном выходе.",
    "tests": [
     {
      "input": "3 2",
      "expected": "включена 1\nвключена 2\nвыключена 2\nвыключена 1\nпоймано: стоп"
     },
     {
      "input": "2 9",
      "expected": "включена 1\nвключена 2\nвыключена 2\nвыключена 1\nдошли до конца"
     },
     {
      "input": "5 1",
      "expected": "включена 1\nвыключена 1\nпоймано: стоп"
     }
    ]
   },
   {
    "q": "Создайте класс исключения NotEnoughMoney, который хранит недостающую сумму, и класс Account с методами deposit и withdraw. Снятие суммы больше остатка бросает это исключение, остаток при этом не меняется.\n\n\nВходные данные:\nВ первой строке целое число n — количество команд (от 1 до 100). Дальше n строк: «deposit сумма» или «withdraw сумма», сумма от 1 до 1000000. Сначала на счёте 0.\n\n\nВыходные данные:\nДля каждого неудачного снятия строка «Не хватает: N». В последней строке «Остаток: B».",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <stdexcept>\n#include <string>\n\n// класс NotEnoughMoney\n\n// класс Account\n\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    // выполните команды\n}",
    "solution": "#include <iostream>\n#include <stdexcept>\n#include <string>\n\nclass NotEnoughMoney : public std::runtime_error {\npublic:\n    explicit NotEnoughMoney(int missing)\n        : std::runtime_error(\"не хватает денег\"), missing_(missing) {}\n    int missing() const { return missing_; }\n\nprivate:\n    int missing_;\n};\n\nclass Account {\npublic:\n    void deposit(int sum) { balance_ += sum; }\n    void withdraw(int sum) {\n        if (sum > balance_) {\n            throw NotEnoughMoney(sum - balance_);\n        }\n        balance_ -= sum;\n    }\n    int balance() const { return balance_; }\n\nprivate:\n    int balance_ = 0;\n};\n\n\nint main() {\n    int n = 0;\n    std::cin >> n;\n    Account account;\n    for (int i = 0; i < n; i++) {\n        std::string command;\n        int sum = 0;\n        std::cin >> command >> sum;\n        try {\n            if (command == \"deposit\") {\n                account.deposit(sum);\n            } else {\n                account.withdraw(sum);\n            }\n        } catch (const NotEnoughMoney& e) {\n            std::cout << \"Не хватает: \" << e.missing() << \"\\n\";\n        }\n    }\n    std::cout << \"Остаток: \" << account.balance() << \"\\n\";\n}",
    "method": "Своё исключение несёт число, а не только текст, и обработчику не нужно ничего вычислять. Проверка стоит до изменения остатка, поэтому метод withdraw даёт строгую гарантию: при ошибке счёт не меняется.",
    "tests": [
     {
      "input": "3\ndeposit 100\nwithdraw 30\nwithdraw 100",
      "expected": "Не хватает: 30\nОстаток: 70"
     },
     {
      "input": "1\nwithdraw 5",
      "expected": "Не хватает: 5\nОстаток: 0"
     },
     {
      "input": "2\ndeposit 50\nwithdraw 50",
      "expected": "Остаток: 0"
     }
    ]
   },
   {
    "q": "Склад принимает поставку целиком или не принимает совсем. Изменения поставки применяются к вектору остатков по порядку. Если после какого-то изменения остаток товара станет отрицательным или номера товара нет, бросьте исключение. Остатки тогда должны быть такими, как до поставки.\n\n\nВходные данные:\nВ первой строке два целых числа: количество товаров n (от 1 до 100) и количество поставок m (от 1 до 100). Во второй n целых чисел — остатки (от 0 до 1000). Дальше m строк: сначала число изменений k (от 1 до 10), затем k пар «номер изменение», номер от 1 до 1000, изменение от -1000 до 1000.\n\n\nВыходные данные:\nДля каждой поставки строка «принята» или «отклонена». В последней строке остатки через пробел.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <stdexcept>\n#include <vector>\n\nstruct Change {\n    int item;\n    int delta;\n};\n\nvoid applyDelivery(std::vector<int>& stock, const std::vector<Change>& changes) {\n    // работайте с копией и подмените stock в самом конце\n}\n\n\nint main() {\n    int n = 0, m = 0;\n    std::cin >> n >> m;\n    std::vector<int> stock(n);\n    for (int& x : stock) {\n        std::cin >> x;\n    }\n    // прочитайте поставки и примените их\n}",
    "solution": "#include <iostream>\n#include <stdexcept>\n#include <vector>\n\nstruct Change {\n    int item;\n    int delta;\n};\n\nvoid applyDelivery(std::vector<int>& stock, const std::vector<Change>& changes) {\n    std::vector<int> copy = stock;\n    for (const Change& c : changes) {\n        int& value = copy.at(c.item - 1);\n        value += c.delta;\n        if (value < 0) {\n            throw std::runtime_error(\"не хватает товара\");\n        }\n    }\n    stock.swap(copy);\n}\n\n\nint main() {\n    int n = 0, m = 0;\n    std::cin >> n >> m;\n    std::vector<int> stock(n);\n    for (int& x : stock) {\n        std::cin >> x;\n    }\n    for (int i = 0; i < m; i++) {\n        int k = 0;\n        std::cin >> k;\n        std::vector<Change> changes(k);\n        for (Change& c : changes) {\n            std::cin >> c.item >> c.delta;\n        }\n        try {\n            applyDelivery(stock, changes);\n            std::cout << \"принята\\n\";\n        } catch (const std::exception& e) {\n            std::cout << \"отклонена\\n\";\n        }\n    }\n    for (std::size_t i = 0; i < stock.size(); i++) {\n        if (i > 0) {\n            std::cout << \" \";\n        }\n        std::cout << stock[i];\n    }\n    std::cout << \"\\n\";\n}",
    "method": "Это строгая гарантия: меняем копию, а настоящие остатки подменяем в самом конце, когда ошибок уже быть не может. Неверный номер находит метод at: он бросает std::out_of_range, который тоже наследует от std::exception.",
    "tests": [
     {
      "input": "3 3\n10 0 5\n2 1 -4 2 7\n2 3 5 1 -100\n1 4 1",
      "expected": "принята\nотклонена\nотклонена\n6 7 5"
     },
     {
      "input": "1 1\n0\n1 1 -1",
      "expected": "отклонена\n0"
     },
     {
      "input": "2 2\n1 1\n2 1 -1 2 -1\n1 2 3",
      "expected": "принята\nпринята\n0 3"
     }
    ]
   },
   {
    "q": "Напишите калькулятор с собственной иерархией ошибок. Базовый класс CalcError наследует от std::runtime_error и имеет виртуальный метод code(). Наследники: DivisionByZero (код 1) и UnknownOperation (код 2). Если строка не начинается с числа или после знака нет числа, это BadNumber (код 3).\n\n\nВходные данные:\nОт 1 до 100 строк до конца ввода. Каждая строка — три слова через пробел: число, операция, число. Числа целые от -10000 до 10000, но вместо числа могут стоять латинские буквы. Операции +, -, * и / правильные, любая другая неизвестна. Сначала проверяются числа, затем операция.\n\n\nВыходные данные:\nДля каждой строки результат (деление нацело) или «Ошибка K», где K — код.",
    "lang": "cpp",
    "starter": "#include <iostream>\n#include <stdexcept>\n#include <string>\n\nclass CalcError : public std::runtime_error {\npublic:\n    explicit CalcError(const std::string& text) : std::runtime_error(text) {}\n    virtual int code() const = 0;\n};\n\n// три наследника\n\nint calculate(const std::string& a, const std::string& op, const std::string& b) {\n    return 0;\n}\n\n\nint main() {\n    std::string a, op, b;\n    while (std::cin >> a >> op >> b) {\n        // вызовите calculate и поймайте CalcError\n    }\n}",
    "solution": "#include <iostream>\n#include <stdexcept>\n#include <string>\n\nclass CalcError : public std::runtime_error {\npublic:\n    explicit CalcError(const std::string& text) : std::runtime_error(text) {}\n    virtual int code() const = 0;\n};\n\nclass DivisionByZero : public CalcError {\npublic:\n    DivisionByZero() : CalcError(\"деление на ноль\") {}\n    int code() const override { return 1; }\n};\n\nclass UnknownOperation : public CalcError {\npublic:\n    UnknownOperation() : CalcError(\"неизвестная операция\") {}\n    int code() const override { return 2; }\n};\n\nclass BadNumber : public CalcError {\npublic:\n    BadNumber() : CalcError(\"не число\") {}\n    int code() const override { return 3; }\n};\n\nint toNumber(const std::string& text) {\n    try {\n        return std::stoi(text);\n    } catch (const std::exception& e) {\n        throw BadNumber();\n    }\n}\n\nint calculate(const std::string& a, const std::string& op, const std::string& b) {\n    int x = toNumber(a);\n    int y = toNumber(b);\n    if (op == \"+\") {\n        return x + y;\n    }\n    if (op == \"-\") {\n        return x - y;\n    }\n    if (op == \"*\") {\n        return x * y;\n    }\n    if (op == \"/\") {\n        if (y == 0) {\n            throw DivisionByZero();\n        }\n        return x / y;\n    }\n    throw UnknownOperation();\n}\n\n\nint main() {\n    std::string a, op, b;\n    while (std::cin >> a >> op >> b) {\n        try {\n            std::cout << calculate(a, op, b) << \"\\n\";\n        } catch (const CalcError& e) {\n            std::cout << \"Ошибка \" << e.code() << \"\\n\";\n        }\n    }\n}",
    "method": "В main хватает одного обработчика базового класса: нужный код выбирает виртуальный метод. Функция toNumber ловит чужое исключение от stoi и бросает своё, понятное для калькулятора. Ловить обязательно по ссылке, иначе объект абстрактного класса и не создать.",
    "tests": [
     {
      "input": "6 * 7\n8 / 0\n5 ^ 2",
      "expected": "42\nОшибка 1\nОшибка 2"
     },
     {
      "input": "x + 1\n2 ^ y\n-9 / 2",
      "expected": "Ошибка 3\nОшибка 3\n-4"
     },
     {
      "input": "10 - 25",
      "expected": "-15"
     }
    ]
   },
   {
    "q": "Разберите файл настроек. Функция parseLine получает строку «имя=значение» и бросает std::invalid_argument: «нет знака равно», «пустое имя» или «значение не число». Функция parseAll вызывает её для всех строк, ловит ошибку и бросает новую, добавив впереди номер строки.\n\n\nВходные данные:\nОт 1 до 100 непустых строк из латинских букв, цифр и знаков. Имя — всё до первого знака =, значение — всё после него. Значение верно, если оно состоит только из цифр (от 1 до 9 цифр).\n\n\nВыходные данные:\nЕсли ошибок нет, одна строка «Сумма значений: S». Иначе только сообщение о первой ошибке: «строка N: ТЕКСТ», строки считаются с 1.",
    "lang": "cpp",
    "starter": "",
    "solution": "#include <iostream>\n#include <stdexcept>\n#include <string>\n#include <vector>\n\nint parseLine(const std::string& line) {\n    std::size_t pos = line.find('=');\n    if (pos == std::string::npos) {\n        throw std::invalid_argument(\"нет знака равно\");\n    }\n    if (pos == 0) {\n        throw std::invalid_argument(\"пустое имя\");\n    }\n    std::string value = line.substr(pos + 1);\n    if (value.empty()) {\n        throw std::invalid_argument(\"значение не число\");\n    }\n    for (char c : value) {\n        if (c < '0' || c > '9') {\n            throw std::invalid_argument(\"значение не число\");\n        }\n    }\n    return std::stoi(value);\n}\n\nlong long parseAll(const std::vector<std::string>& lines) {\n    long long sum = 0;\n    for (std::size_t i = 0; i < lines.size(); i++) {\n        try {\n            sum += parseLine(lines[i]);\n        } catch (const std::invalid_argument& e) {\n            throw std::runtime_error(\"строка \" + std::to_string(i + 1) + \": \" + e.what());\n        }\n    }\n    return sum;\n}\n\n\nint main() {\n    std::vector<std::string> lines;\n    std::string line;\n    while (std::getline(std::cin, line)) {\n        lines.push_back(line);\n    }\n    try {\n        long long sum = parseAll(lines);\n        std::cout << \"Сумма значений: \" << sum << \"\\n\";\n    } catch (const std::exception& e) {\n        std::cout << e.what() << \"\\n\";\n    }\n}",
    "method": "Функция parseLine не знает номера строки, а parseAll знает. Поэтому она ловит ошибку, дополняет её и бросает новую. Сумму сначала сохраняем в переменную: если вызвать parseAll прямо в команде вывода, начало строки успеет напечататься до ошибки. Проверка цифр нужна потому, что stoi молча примет строку 12abc как 12.",
    "tests": [
     {
      "input": "width=100\nheight=50",
      "expected": "Сумма значений: 150"
     },
     {
      "input": "width=100\nheight\n=5",
      "expected": "строка 2: нет знака равно"
     },
     {
      "input": "a=12abc",
      "expected": "строка 1: значение не число"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что происходит сразу после команды throw?",
    "o": [
     "Работа функции прерывается, ищется подходящий catch",
     "Программа печатает текст ошибки и продолжает работу",
     "Функция возвращает ноль, а ошибка ждёт в журнале",
     "Блок try начинает выполняться с самого начала"
    ],
    "a": 0,
    "e": "Исключение прерывает обычный ход и поднимается вверх по вызовам, пока не найдёт обработчик."
   },
   {
    "q": "Как правильно ловить стандартное исключение?",
    "o": [
     "catch (const std::exception& e)",
     "catch (std::exception* e)",
     "catch (std::exception)",
     "catch (e : std::exception)"
    ],
    "a": 0,
    "e": "По константной ссылке: нет копии, сохраняется настоящий тип объекта, и виртуальные методы работают верно."
   },
   {
    "q": "Обработчик std::exception стоит выше обработчика std::out_of_range. Что будет при ошибке индекса?",
    "o": [
     "Сработают оба по очереди",
     "Сработает более точный, то есть второй",
     "Не сработает ни один, программа упадёт",
     "Сработает первый, с std::exception"
    ],
    "a": 3,
    "e": "Обработчики проверяются сверху вниз, а базовый класс ловит и наследников. Частные типы надо ставить раньше."
   },
   {
    "q": "Что бросит std::stoi(\"hello\")?",
    "o": [
     "std::out_of_range",
     "std::runtime_error",
     "std::invalid_argument",
     "Ничего, вернёт ноль"
    ],
    "a": 2,
    "e": "В тексте нет числа, значит аргумент неподходящий. Исключение out_of_range бывает для слишком больших чисел."
   },
   {
    "q": "Что происходит с локальными объектами при раскрутке стека?",
    "o": [
     "Они остаются в памяти до конца программы",
     "Для них вызываются деструкторы",
     "Их копии передаются в catch",
     "Они удаляются без вызова деструкторов"
    ],
    "a": 1,
    "e": "Деструкторы вызываются в обратном порядке создания. На этом держится RAII."
   },
   {
    "q": "Функция с noexcept всё-таки выпустила исключение. Что случится?",
    "o": [
     "Программа аварийно завершится",
     "Его поймает ближайший catch",
     "Исключение будет тихо отброшено",
     "Функция вернёт значение по умолчанию"
    ],
    "a": 0,
    "e": "Нарушенное обещание noexcept приводит к вызову std::terminate, обработчики снаружи не помогут."
   },
   {
    "q": "Чем throw; внутри catch отличается от throw e;?",
    "o": [
     "Пробрасывает исходный объект, а не его копию",
     "Ничем, это две записи одного действия",
     "Бросает новое пустое исключение",
     "Завершает программу, минуя все catch"
    ],
    "a": 0,
    "e": "Запись throw e; создаёт копию типа из catch, и данные наследника теряются."
   },
   {
    "q": "Что означает строгая гарантия безопасности?",
    "o": [
     "Либо операция выполнена, либо состояние прежнее",
     "Функция никогда не бросает исключений",
     "После ошибки объект исправен, но мог измениться",
     "Ошибка обязательно попадёт в журнал"
    ],
    "a": 0,
    "e": "Это правило «всё или ничего». Его получают работой с копией и обменом в конце."
   },
   {
    "q": "Поиск по каталогу часто ничего не находит. Что лучше вернуть?",
    "o": [
     "Исключение std::runtime_error",
     "Число -1 вместо товара",
     "Случайный товар из каталога",
     "std::optional с товаром"
    ],
    "a": 3,
    "e": "Отсутствие результата здесь норма, и optional прямо говорит о ней в типе функции."
   },
   {
    "q": "Переменная b — пустой std::optional<int>. Что вернёт b.value_or(7)?",
    "o": [
     "Семь",
     "Ноль",
     "Исключение",
     "Случайное число"
    ],
    "a": 0,
    "e": "Метод value_or отдаёт запасное значение, если внутри пусто."
   }
  ]
 }
]);
