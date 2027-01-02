addLessons("csharp", [
 {
  "id": "cs-4-2",
  "body": "## Зачем передавать поведение\nДо сих пор в методы мы передавали данные: числа, строки, объекты. Но иногда методы отличаются не данными, а **действием**. Представьте два метода: один собирает из списка чётные числа, другой — числа больше ста. Цикл, новый список и `return` в них одинаковые, разница только в условии. Копировать весь метод ради одной строки обидно.\n\nВыход — передать в метод само условие. Для этого в C# есть **делегаты**: переменные, в которых лежит не число, а метод.\n\n## Делегат\n**Делегат** — это тип, который описывает вид метода: какие у него параметры и что он возвращает. В переменную такого типа можно положить любой подходящий метод и потом его вызвать.\n\nОбъявление похоже на заголовок метода со словом `delegate` впереди:\n```csharp\nOperation op = Add;\nConsole.WriteLine(op(5, 3)); // 8\n\nop = Multiply;\nConsole.WriteLine(op(5, 3)); // 15\n\nint Add(int a, int b) => a + b;\nint Multiply(int a, int b) => a * b;\n\ndelegate int Operation(int a, int b);\n```\nРазберём по шагам:\n- `delegate int Operation(int a, int b);` создаёт тип `Operation`. Ему подходит любой метод, который берёт два `int` и возвращает `int`;\n- `op = Add` кладёт в переменную метод. Скобок после `Add` нет: мы не вызываем метод, а берём его самого;\n- `op(5, 3)` вызывает тот метод, который сейчас лежит в переменной.\n\nОбъявление делегата — это объявление типа, поэтому в файле оно стоит внизу, рядом с классами.\n\nЕсли параметры не совпадают, программа не соберётся:\n```csharp\nOperation op = Hello; // ошибка компиляции: метод Hello не подходит типу Operation\n\nvoid Hello() => Console.WriteLine(\"Привет\");\n\ndelegate int Operation(int a, int b);\n```\n\n## Func и Action\nОбъявлять свой делегат для каждого случая не нужно. В .NET есть готовые обобщённые делегаты, их хватает почти всегда:\n- `Action` — метод без параметров, который ничего не возвращает;\n- `Action<string>` — берёт строку, ничего не возвращает;\n- `Func<int>` — без параметров, возвращает `int`;\n- `Func<int, int, int>` — берёт два `int`, возвращает `int`;\n- `Predicate<int>` — берёт `int`, возвращает `bool`.\n\nГлавное правило: у `Func` **последний** тип в угловых скобках — это результат, а все остальные — параметры.\n```csharp\nFunc<int, int, int> op = Add;\nAction<string> show = Console.WriteLine;\n\nshow(\"Сумма: \" + op(2, 3)); // Сумма: 5\n\nint Add(int a, int b) => a + b;\n```\nГотовые методы тоже можно класть в переменные: `Console.WriteLine` отлично подошёл к `Action<string>`.\n\n### Делегат как параметр\nТеперь решим задачу из начала урока. Метод `Filter` содержит цикл, а условие получает снаружи:\n```csharp\nList<int> numbers = [5, 120, 8, 300];\nConsole.WriteLine(string.Join(\" \", Filter(numbers, IsEven))); // 120 8 300\nConsole.WriteLine(string.Join(\" \", Filter(numbers, IsBig)));  // 120 300\n\nList<int> Filter(List<int> source, Func<int, bool> condition)\n{\n    List<int> result = [];\n    foreach (int x in source)\n        if (condition(x)) result.Add(x);\n    return result;\n}\n\nbool IsEven(int x) => x % 2 == 0;\nbool IsBig(int x) => x > 100;\n```\nМетод, который принимает или возвращает другой метод, называют **функцией высшего порядка**.\n\n## Лямбда-выражения\nПридумывать имя для условия, которое нужно один раз, неудобно. **Лямбда-выражение** — это метод без имени, записанный прямо на месте. Слева от стрелки `=>` параметры, справа результат:\n```csharp\nFunc<int, int> square = x => x * x;\nFunc<int, int, int> max = (a, b) => a > b ? a : b;\nAction hello = () => Console.WriteLine(\"Привет!\");\n\nConsole.WriteLine(square(7)); // 49\nConsole.WriteLine(max(4, 9)); // 9\nhello();                      // Привет!\n```\nЧитается так: «x превращается в x умножить на x». Правила записи:\n- один параметр можно писать без скобок;\n- ноль или несколько параметров — только в скобках;\n- типы писать не нужно, компилятор берёт их из делегата.\n\nЕсли действий несколько, справа ставят блок в фигурных скобках. Тогда `return` обязателен:\n```csharp\nFunc<int, string> grade = points =>\n{\n    if (points >= 90) return \"отлично\";\n    if (points >= 60) return \"зачёт\";\n    return \"пересдача\";\n};\nConsole.WriteLine(grade(75)); // зачёт\n```\n\n### Лямбды в готовых методах\nМногие методы списков и массивов уже умеют принимать условие или действие:\n```csharp\nList<string> words = [\"груша\", \"ананас\", \"киви\"];\n\nConsole.WriteLine(words.Find(w => w.Length == 4));       // киви\nConsole.WriteLine(words.Exists(w => w.StartsWith(\"г\"))); // True\n\nwords.Sort((a, b) => a.Length.CompareTo(b.Length));\nConsole.WriteLine(string.Join(\", \", words)); // киви, груша, ананас\n\nwords.RemoveAll(w => w.Length > 5);\nwords.ForEach(w => Console.Write(w + \" \")); // киви груша\nConsole.WriteLine();\n\nint[] numbers = Array.ConvertAll(\"3 10 7\".Split(' '), int.Parse);\nConsole.WriteLine(numbers[1] * 2); // 20\n```\n`Sort` принимает сравнение: лямбда возвращает отрицательное число, если `a` должно стоять раньше. Чтобы сортировать по убыванию, поменяйте `a` и `b` местами. `Array.ConvertAll` применяет метод к каждому элементу — удобный способ превратить строку ввода в массив чисел.\n\n> Если лямбда только вызывает один метод с тем же параметром, как s => int.Parse(s), можно написать просто имя метода: int.Parse.\n\n## Замыкания\nЛямбда видит переменные вокруг себя. Она может читать их и даже менять. Такая связка «лямбда плюс захваченные переменные» называется **замыканием**:\n```csharp\nint limit = 10;\nFunc<int, bool> isBig = x => x > limit;\n\nConsole.WriteLine(isBig(15)); // True\nlimit = 20;\nConsole.WriteLine(isBig(15)); // False\n```\nВажно: захвачена сама **переменная**, а не копия её значения. Поэтому после `limit = 20` ответ изменился.\n\nЗахваченная переменная живёт столько, сколько живёт лямбда, даже если метод давно завершился. Так можно сделать счётчик со своей личной памятью:\n```csharp\nFunc<int> first = MakeCounter();\nFunc<int> second = MakeCounter();\nConsole.WriteLine(first());  // 1\nConsole.WriteLine(first());  // 2\nConsole.WriteLine(second()); // 1\n\nFunc<int> MakeCounter()\n{\n    int count = 0;\n    return () => ++count;\n}\n```\nУ каждого вызова `MakeCounter` своя переменная `count`, поэтому счётчики не мешают друг другу.\n\n### Ловушка цикла for\nПеременная `i` в цикле `for` одна на все шаги. Все лямбды захватят её общую и увидят последнее значение:\n```csharp\nList<Action> actions = [];\nfor (int i = 0; i < 3; i++)\n    actions.Add(() => Console.Write(i + \" \"));\nforeach (Action a in actions) a(); // 3 3 3\nConsole.WriteLine();\n\nactions.Clear();\nfor (int i = 0; i < 3; i++)\n{\n    int copy = i; // новая переменная на каждом шаге\n    actions.Add(() => Console.Write(copy + \" \"));\n}\nforeach (Action a in actions) a(); // 0 1 2\n```\nВ `foreach` такой проблемы нет: там переменная новая на каждом шаге.\n\n## Несколько методов в одном делегате\nДелегат умеет хранить целый список методов. Знак `+=` добавляет метод, `-=` убирает:\n```csharp\nAction<string>? log = m => Console.WriteLine(\"Экран: \" + m);\nlog += SaveToFile;\nlog(\"старт\");\n// Экран: старт\n// Файл: старт\nlog -= SaveToFile;\nlog?.Invoke(\"стоп\"); // Экран: стоп\n\nvoid SaveToFile(string m) => Console.WriteLine(\"Файл: \" + m);\n```\nМетоды вызываются в том порядке, в котором их добавили. Если убрать все методы, в переменной окажется `null`. Вызов упадёт с `NullReferenceException`, поэтому безопасно писать `log?.Invoke(\"текст\")`. Метод `Invoke` — это то же самое, что круглые скобки после имени.\n\n## События\nПредставьте кнопку. Она не знает, что должно случиться при нажатии: это решают другие части программы. Кнопка только сообщает: «меня нажали», а все желающие заранее подписываются. Для этого есть **события**, слово `event`:\n```csharp\nvar button = new Button();\nbutton.Clicked += () => Console.WriteLine(\"Открываю окно\");\nbutton.Clicked += () => Console.WriteLine(\"Записываю в журнал\");\nbutton.Press();\n// Открываю окно\n// Записываю в журнал\n\nclass Button\n{\n    public event Action? Clicked;\n    public void Press() => Clicked?.Invoke();\n}\n```\nСобытие — это делегат под защитой. Снаружи класса разрешены только `+=` и `-=`. Вызвать событие или стереть чужих подписчиков знаком `=` может лишь сам класс `Button`. Без слова `event` любой код смог бы «нажать» кнопку или отключить остальных.\n\nПока подписчиков нет, событие равно `null`, поэтому его вызывают через `?.Invoke`.\n\n### EventHandler\nВ .NET принят общий вид событий: обработчик получает **кто** отправил событие и **данные** о нём. Для этого есть готовый делегат `EventHandler<T>`, где `T` — класс с данными. Обычно его наследуют от `EventArgs`:\n```csharp\nvar account = new Account();\naccount.Changed += (sender, e) => Console.WriteLine($\"Было {e.Old}, стало {e.New}\");\naccount.Add(100); // Было 0, стало 100\naccount.Add(50);  // Было 100, стало 150\n\nclass ChangedArgs(int oldValue, int newValue) : EventArgs\n{\n    public int Old { get; } = oldValue;\n    public int New { get; } = newValue;\n}\n\nclass Account\n{\n    private int balance;\n    public event EventHandler<ChangedArgs>? Changed;\n\n    public void Add(int sum)\n    {\n        int old = balance;\n        balance += sum;\n        Changed?.Invoke(this, new ChangedArgs(old, balance));\n    }\n}\n```\nПараметры прямо после имени класса `ChangedArgs(int oldValue, int newValue)` — это **первичный конструктор**, короткая запись обычного. Если данных нет, берут просто `EventHandler` и передают `EventArgs.Empty`.\n\n### Отписка\nПока объект подписан, событие держит на него ссылку, и сборщик мусора не освободит память. Поэтому временные объекты должны отписываться. Но отписать лямбду второй такой же лямбдой нельзя: это разные методы. Сохраните обработчик в переменную или сделайте обычным методом — тогда `-=` сработает.\n```csharp\nvar timer = new Ticker();\nAction handler = () => Console.WriteLine(\"тик\");\ntimer.Tick += handler;\ntimer.Run(); // тик\ntimer.Tick -= handler;\ntimer.Run(); // ничего не печатает\n\nclass Ticker\n{\n    public event Action? Tick;\n    public void Run() => Tick?.Invoke();\n}\n```\n\n## Типичные ошибки\n- Поставить скобки: `op = Add()` вызывает метод, а нужно `op = Add`.\n- Перепутать порядок в `Func<int, string>`: это `int` на входе и `string` на выходе.\n- Забыть `return` в лямбде с фигурными скобками.\n- Захватить переменную цикла `for` без копии.\n- Вызвать событие без `?.` и получить `NullReferenceException`.\n\n## Итоги\n- Делегат хранит метод; `Func` возвращает результат, `Action` — нет.\n- Лямбда `x => x * 2` — метод без имени.\n- Замыкание захватывает саму переменную, а не её значение.\n- Один делегат может хранить несколько методов: `+=` и `-=`.\n- `event` разрешает снаружи только подписку и отписку.\n- `EventHandler<T>` передаёт отправителя и данные.",
  "tasks": [
   {
    "q": "Положите в переменную типа «Func<int, int>» лямбду, которая умножает число на 3 и прибавляет 1. Вызовите её для введённого числа.\n\n\nВходные данные:\nОдно целое число (от -1000 до 1000).\n\n\nВыходные данные:\nОдно целое число — результат вызова.",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nFunc<int, int> f = x => x; // исправьте лямбду\nConsole.WriteLine(f(n));",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nFunc<int, int> f = x => x * 3 + 1;\nConsole.WriteLine(f(n));",
    "method": "Слева от стрелки параметр, справа выражение, которое станет результатом. Переменную f вызывают как обычный метод.",
    "tests": [
     {
      "input": "5",
      "expected": "16"
     },
     {
      "input": "0",
      "expected": "1"
     },
     {
      "input": "-4",
      "expected": "-11"
     }
    ]
   },
   {
    "q": "Напишите метод «Apply», который принимает массив целых чисел и «Func<int, int>» и печатает результат для каждого числа. Вызовите его дважды: сначала с лямбдой для квадрата числа, затем с лямбдой, которая меняет знак числа.\n\n\nВходные данные:\nОдна строка — от 1 до 20 целых чисел через пробел (от -100 до 100), без нулей.\n\n\nВыходные данные:\nДве строки: квадраты через пробел и числа с обратным знаком через пробел.",
    "lang": "csharp",
    "starter": "int[] numbers = Array.ConvertAll(Console.ReadLine()!.Split(' '), int.Parse);\n// вызовите Apply два раза\n\nvoid Apply(int[] source, Func<int, int> change)\n{\n    // напечатайте change(x) для каждого x\n}",
    "solution": "int[] numbers = Array.ConvertAll(Console.ReadLine()!.Split(' '), int.Parse);\nApply(numbers, x => x * x);\nApply(numbers, x => -x);\n\nvoid Apply(int[] source, Func<int, int> change)\n{\n    int[] result = Array.ConvertAll(source, x => change(x));\n    Console.WriteLine(string.Join(\" \", result));\n}",
    "method": "Обход массива написан один раз, а меняется только действие. Его метод получает параметром change и вызывает для каждого числа.",
    "tests": [
     {
      "input": "1 2 3",
      "expected": "1 4 9\n-1 -2 -3"
     },
     {
      "input": "-5",
      "expected": "25\n5"
     },
     {
      "input": "10 7 -2",
      "expected": "100 49 4\n-10 -7 2"
     }
    ]
   },
   {
    "q": "Сделайте калькулятор без if и switch. Храните действия в словаре: ключ — знак, значение — «Func<int, int, int>».\n\n\nВходные данные:\nОдна строка вида «число знак число», части разделены пробелом. Числа целые (от -1000 до 1000), знак один из: + - * max. Знак max означает большее из двух чисел.\n\n\nВыходные данные:\nОдно целое число — результат.",
    "lang": "csharp",
    "starter": "var operations = new Dictionary<string, Func<int, int, int>>\n{\n    [\"+\"] = (a, b) => a + b,\n    // добавьте остальные действия\n};",
    "solution": "var operations = new Dictionary<string, Func<int, int, int>>\n{\n    [\"+\"] = (a, b) => a + b,\n    [\"-\"] = (a, b) => a - b,\n    [\"*\"] = (a, b) => a * b,\n    [\"max\"] = Math.Max\n};\nstring[] parts = Console.ReadLine()!.Split(' ');\nint x = int.Parse(parts[0]), y = int.Parse(parts[2]);\nConsole.WriteLine(operations[parts[1]](x, y));",
    "method": "По знаку достаём из словаря метод и сразу вызываем его скобками. Чтобы добавить действие, достаточно одной строки в словаре. Math.Max подходит без лямбды, потому что его параметры совпадают с делегатом.",
    "tests": [
     {
      "input": "12 * 3",
      "expected": "36"
     },
     {
      "input": "7 max 15",
      "expected": "15"
     },
     {
      "input": "4 - 10",
      "expected": "-6"
     }
    ]
   },
   {
    "q": "Отсортируйте слова по длине, а слова одинаковой длины — по алфавиту. Используйте метод Sort с лямбдой. Для сравнения строк возьмите «string.CompareOrdinal(a, b)».\n\n\nВходные данные:\nОдна строка — от 1 до 20 слов из маленьких латинских букв через пробел.\n\n\nВыходные данные:\nОдна строка — слова через пробел в нужном порядке.",
    "lang": "csharp",
    "starter": "List<string> words = [.. Console.ReadLine()!.Split(' ')];\n// words.Sort((a, b) => ...);\nConsole.WriteLine(string.Join(\" \", words));",
    "solution": "List<string> words = [.. Console.ReadLine()!.Split(' ')];\nwords.Sort((a, b) =>\n{\n    int byLength = a.Length.CompareTo(b.Length);\n    return byLength != 0 ? byLength : string.CompareOrdinal(a, b);\n});\nConsole.WriteLine(string.Join(\" \", words));",
    "method": "Лямбда возвращает отрицательное число, если a идёт раньше. Сначала сравниваем длины. Только если они равны, результат решает алфавит.",
    "tests": [
     {
      "input": "pear fig apple kiwi",
      "expected": "fig kiwi pear apple"
     },
     {
      "input": "b a c",
      "expected": "a b c"
     },
     {
      "input": "one",
      "expected": "one"
     }
    ]
   },
   {
    "q": "Напишите метод «MakeMultiplier(int k)», который возвращает функцию: она умножает своё число на k. Создайте две функции с разными множителями и примените первую, вторую, а потом вторую к результату первой.\n\n\nВходные данные:\nТри целых числа через пробел: первый множитель, второй множитель и число x (каждое от -100 до 100).\n\n\nВыходные данные:\nТри строки: первая функция от x, вторая функция от x, вторая функция от результата первой.",
    "lang": "csharp",
    "starter": "int[] p = Array.ConvertAll(Console.ReadLine()!.Split(' '), int.Parse);\n// создайте две функции и выведите результаты\n\nFunc<int, int> MakeMultiplier(int k)\n{\n    return x => 0; // исправьте\n}",
    "solution": "int[] p = Array.ConvertAll(Console.ReadLine()!.Split(' '), int.Parse);\nFunc<int, int> first = MakeMultiplier(p[0]);\nFunc<int, int> second = MakeMultiplier(p[1]);\nConsole.WriteLine(first(p[2]));\nConsole.WriteLine(second(p[2]));\nConsole.WriteLine(second(first(p[2])));\n\nFunc<int, int> MakeMultiplier(int k)\n{\n    return x => x * k;\n}",
    "method": "Лямбда захватывает параметр k и помнит его после завершения метода. У каждого вызова MakeMultiplier своё k, поэтому функции независимы.",
    "tests": [
     {
      "input": "2 10 5",
      "expected": "10\n50\n100"
     },
     {
      "input": "-1 3 7",
      "expected": "-7\n21\n-21"
     },
     {
      "input": "0 4 9",
      "expected": "0\n36\n0"
     }
    ]
   },
   {
    "q": "Текст проходит через цепочку обработчиков. Каждый обработчик — «Func<string, string>». Соберите по командам список функций и примените их по порядку. Команды: upper — заглавные буквы, reverse — строка наоборот, trim — убрать пробелы по краям, star — добавить по звёздочке в начало и в конец.\n\n\nВходные данные:\nВ первой строке текст (от 1 до 100 знаков). Во второй — от 1 до 10 команд через пробел.\n\n\nВыходные данные:\nОдна строка — результат всех обработок.",
    "lang": "csharp",
    "starter": "",
    "solution": "string text = Console.ReadLine()!;\nvar known = new Dictionary<string, Func<string, string>>\n{\n    [\"upper\"] = s => s.ToUpper(),\n    [\"trim\"] = s => s.Trim(),\n    [\"star\"] = s => \"*\" + s + \"*\",\n    [\"reverse\"] = s =>\n    {\n        char[] letters = s.ToCharArray();\n        Array.Reverse(letters);\n        return new string(letters);\n    }\n};\nList<Func<string, string>> steps = [];\nforeach (string name in Console.ReadLine()!.Split(' '))\n    steps.Add(known[name]);\nforeach (var step in steps)\n    text = step(text);\nConsole.WriteLine(text);",
    "method": "Функции — обычные значения, их можно хранить в списке. Результат одного шага становится входом следующего, поэтому порядок команд важен. Лямбда reverse состоит из нескольких действий, ей нужны фигурные скобки и return.",
    "tests": [
     {
      "input": "abc\nupper reverse star",
      "expected": "*CBA*"
     },
     {
      "input": "hi there\nstar star",
      "expected": "**hi there**"
     },
     {
      "input": "Level\nreverse",
      "expected": "leveL"
     }
    ]
   },
   {
    "q": "Создайте класс «Sensor» (датчик температуры) с событием «Overheated» типа «Action<int>». Метод «Set(int value)» вызывает событие, если температура больше 100. Подпишите два обработчика: первый печатает предупреждение, второй считает срабатывания.\n\n\nВходные данные:\nОдна строка — от 1 до 30 целых чисел через пробел, показания датчика (от -50 до 500).\n\n\nВыходные данные:\nНа каждое срабатывание строка «Перегрев: t», где t — температура. В последней строке «Всего: k», где k — число срабатываний.",
    "lang": "csharp",
    "starter": "int[] values = Array.ConvertAll(Console.ReadLine()!.Split(' '), int.Parse);\nvar sensor = new Sensor();\n// подпишите обработчики, передайте показания, выведите итог\n\nclass Sensor\n{\n    public event Action<int>? Overheated;\n    public void Set(int value)\n    {\n        // вызовите событие при перегреве\n    }\n}",
    "solution": "int[] values = Array.ConvertAll(Console.ReadLine()!.Split(' '), int.Parse);\nvar sensor = new Sensor();\nint count = 0;\nsensor.Overheated += t => Console.WriteLine($\"Перегрев: {t}\");\nsensor.Overheated += t => count++;\nforeach (int v in values) sensor.Set(v);\nConsole.WriteLine($\"Всего: {count}\");\n\nclass Sensor\n{\n    public event Action<int>? Overheated;\n    public void Set(int value)\n    {\n        if (value > 100) Overheated?.Invoke(value);\n    }\n}",
    "method": "Датчик не знает, кто его слушает, он лишь сообщает о перегреве. Второй обработчик меняет захваченную переменную count — это замыкание. Оператор ?. защищает от случая без подписчиков.",
    "tests": [
     {
      "input": "90 101 100 250",
      "expected": "Перегрев: 101\nПерегрев: 250\nВсего: 2"
     },
     {
      "input": "20 30",
      "expected": "Всего: 0"
     },
     {
      "input": "500",
      "expected": "Перегрев: 500\nВсего: 1"
     }
    ]
   },
   {
    "q": "Напишите класс «Stock» (склад) с событием «EventHandler<StockArgs>? Changed». В StockArgs лежат название товара, старое и новое количество. Метод Change прибавляет число к остатку товара (сначала он равен 0). Если остаток стал бы отрицательным, он не меняется и события нет. Если прибавка равна 0, события тоже нет.\n\n\nВходные данные:\nВ первой строке целое число n (от 1 до 50). В следующих n строках — название товара (одно слово) и целое число от -1000 до 1000 через пробел.\n\n\nВыходные данные:\nНа каждое изменение строка «название: было -> стало». Если изменений не было ни одного, выведите «Без изменений».",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nvar stock = new Stock();\nbool any = false;\nstock.Changed += (sender, e) =>\n{\n    any = true;\n    Console.WriteLine($\"{e.Name}: {e.Old} -> {e.New}\");\n};\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    stock.Change(p[0], int.Parse(p[1]));\n}\nif (!any) Console.WriteLine(\"Без изменений\");\n\nclass StockArgs(string name, int oldCount, int newCount) : EventArgs\n{\n    public string Name { get; } = name;\n    public int Old { get; } = oldCount;\n    public int New { get; } = newCount;\n}\n\nclass Stock\n{\n    private readonly Dictionary<string, int> items = [];\n    public event EventHandler<StockArgs>? Changed;\n\n    public void Change(string name, int delta)\n    {\n        int old = items.GetValueOrDefault(name);\n        if (delta == 0 || old + delta < 0) return;\n        items[name] = old + delta;\n        Changed?.Invoke(this, new StockArgs(name, old, old + delta));\n    }\n}",
    "method": "Событие вызывают после изменения данных, чтобы подписчик видел уже новое состояние. Все проверки стоят в начале метода. GetValueOrDefault возвращает 0, если товара ещё нет.",
    "tests": [
     {
      "input": "3\nчай 10\nчай -4\nкофе 5",
      "expected": "чай: 0 -> 10\nчай: 10 -> 6\nкофе: 0 -> 5"
     },
     {
      "input": "2\nчай -1\nкофе 0",
      "expected": "Без изменений"
     },
     {
      "input": "4\nсок 3\nсок -5\nсок -3\nсок 1",
      "expected": "сок: 0 -> 3\nсок: 3 -> 0\nсок: 0 -> 1"
     }
    ]
   },
   {
    "q": "Напишите метод «Memoize», который принимает «Func<int, long>» и возвращает новую функцию с памятью: для уже знакомого числа она берёт ответ из словаря и не вызывает исходную. Исходная функция считает сумму чисел от 1 до n и увеличивает счётчик своих вызовов.\n\n\nВходные данные:\nОдна строка — от 1 до 50 целых чисел через пробел (от 1 до 10000).\n\n\nВыходные данные:\nВ первой строке ответы для всех чисел через пробел. Во второй — «Вычислений: k», где k — сколько раз вызвана исходная функция.",
    "lang": "csharp",
    "starter": "int[] numbers = Array.ConvertAll(Console.ReadLine()!.Split(' '), int.Parse);\nint calls = 0;\nFunc<int, long> slow = n =>\n{\n    calls++;\n    long sum = 0;\n    for (int i = 1; i <= n; i++) sum += i;\n    return sum;\n};\n// Func<int, long> fast = Memoize(slow);",
    "solution": "int[] numbers = Array.ConvertAll(Console.ReadLine()!.Split(' '), int.Parse);\nint calls = 0;\nFunc<int, long> slow = n =>\n{\n    calls++;\n    long sum = 0;\n    for (int i = 1; i <= n; i++) sum += i;\n    return sum;\n};\nFunc<int, long> fast = Memoize(slow);\nConsole.WriteLine(string.Join(\" \", Array.ConvertAll(numbers, x => fast(x))));\nConsole.WriteLine($\"Вычислений: {calls}\");\n\nFunc<int, long> Memoize(Func<int, long> f)\n{\n    Dictionary<int, long> memory = [];\n    return x =>\n    {\n        if (!memory.TryGetValue(x, out long value))\n        {\n            value = f(x);\n            memory[x] = value;\n        }\n        return value;\n    };\n}",
    "method": "Возвращаемая лямбда захватывает и словарь, и исходную функцию. Словарь живёт, пока жива лямбда, но снаружи до него не добраться. Приём называется мемоизацией и ускоряет тяжёлые повторные вычисления.",
    "tests": [
     {
      "input": "3 4 3 3",
      "expected": "6 10 6 6\nВычислений: 2"
     },
     {
      "input": "100",
      "expected": "5050\nВычислений: 1"
     },
     {
      "input": "1 2 3",
      "expected": "1 3 6\nВычислений: 3"
     }
    ]
   },
   {
    "q": "Сделайте шину сообщений — класс «Bus». Метод Subscribe(тема, обработчик) добавляет «Action<string>» к теме, Unsubscribe(тема, обработчик) убирает его, Publish(тема, текст) вызывает всех подписчиков темы по порядку подписки. У каждого имени подписчика один обработчик: он печатает «имя получает: текст».\n\n\nВходные данные:\nВ первой строке число команд n (от 1 до 50). Дальше команды: «sub имя тема», «unsub имя тема», «pub тема слово». Один подписчик не подписывается на ту же тему дважды, отписка бывает только после подписки.\n\n\nВыходные данные:\nСтроки обработчиков. Если у темы нет подписчиков, публикация печатает «тема: никто не слушает».",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nvar bus = new Bus();\nDictionary<string, Action<string>> handlers = []; // имя -> обработчик\n\nclass Bus\n{\n    private readonly Dictionary<string, Action<string>?> topics = [];\n    // Subscribe, Unsubscribe, Publish\n}",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nvar bus = new Bus();\nDictionary<string, Action<string>> handlers = [];\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    if (p[0] == \"pub\")\n    {\n        bus.Publish(p[1], p[2]);\n        continue;\n    }\n    string name = p[1];\n    if (!handlers.ContainsKey(name))\n        handlers[name] = text => Console.WriteLine($\"{name} получает: {text}\");\n    if (p[0] == \"sub\") bus.Subscribe(p[2], handlers[name]);\n    else bus.Unsubscribe(p[2], handlers[name]);\n}\n\nclass Bus\n{\n    private readonly Dictionary<string, Action<string>?> topics = [];\n\n    public void Subscribe(string topic, Action<string> handler) =>\n        topics[topic] = topics.GetValueOrDefault(topic) + handler;\n\n    public void Unsubscribe(string topic, Action<string> handler) =>\n        topics[topic] = topics.GetValueOrDefault(topic) - handler;\n\n    public void Publish(string topic, string text)\n    {\n        Action<string>? all = topics.GetValueOrDefault(topic);\n        if (all == null) Console.WriteLine($\"{topic}: никто не слушает\");\n        else all(text);\n    }\n}",
    "method": "Делегаты складываются знаком + даже с null, поэтому первый подписчик не требует особого случая. Когда убран последний метод, остаётся null. Обработчики хранятся в словаре: для отписки нужен тот же самый объект, новая лямбда с таким же текстом не подойдёт. Переменная name создаётся на каждом шаге заново, иначе все обработчики печатали бы последнее имя.",
    "tests": [
     {
      "input": "4\nsub Анна news\nsub Олег news\npub news привет\npub sport гол",
      "expected": "Анна получает: привет\nОлег получает: привет\nsport: никто не слушает"
     },
     {
      "input": "4\nsub Анна a\nunsub Анна a\npub a x\npub b y",
      "expected": "a: никто не слушает\nb: никто не слушает"
     },
     {
      "input": "5\nsub Иван a\nsub Иван b\nunsub Иван a\npub b раз\npub a два",
      "expected": "Иван получает: раз\na: никто не слушает"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что хранит переменная-делегат?",
    "o": [
     "Текст программы",
     "Только число",
     "Ссылку на метод",
     "Имя класса"
    ],
    "a": 2,
    "e": "Делегат — тип для методов: метод кладут в переменную, передают и вызывают."
   },
   {
    "q": "Что означает тип Func<int, string>?",
    "o": [
     "Берёт int, возвращает string",
     "Берёт int и string, не возвращает ничего",
     "Берёт string, возвращает int",
     "Берёт два значения, возвращает bool"
    ],
    "a": 0,
    "e": "В Func последний тип — результат, остальные — параметры."
   },
   {
    "q": "Чем Action отличается от Func?",
    "o": [
     "Action работает быстрее",
     "Action ничего не возвращает",
     "Action не принимает параметры",
     "Action нельзя хранить в списке"
    ],
    "a": 1,
    "e": "Action<T> может иметь параметры, но результата у него нет."
   },
   {
    "q": "Какая запись лямбды с двумя параметрами верна?",
    "o": [
     "a, b => a + b",
     "=> (a, b) a + b",
     "(a, b) => a + b",
     "(a, b) -> a + b"
    ],
    "a": 2,
    "e": "Несколько параметров пишут в скобках, затем стрелка => и результат."
   },
   {
    "q": "Что напечатает код: int k = 2; Func<int, int> f = x => x * k; k = 5; Console.WriteLine(f(3));",
    "o": [
     "6",
     "10",
     "15",
     "Ошибку компиляции"
    ],
    "a": 2,
    "e": "Лямбда захватывает переменную, а не значение. В момент вызова k равно 5."
   },
   {
    "q": "Три лямбды созданы в цикле for (int i = 0; i < 3; i++) и печатают i. Что они выведут после цикла?",
    "o": [
     "0 1 2",
     "2 2 2",
     "3 3 3",
     "0 0 0"
    ],
    "a": 2,
    "e": "Переменная i общая для всех шагов, после цикла она равна 3."
   },
   {
    "q": "Что можно сделать с событием снаружи класса?",
    "o": [
     "Вызвать его через Invoke",
     "Только подписаться и отписаться",
     "Присвоить ему null",
     "Прочитать список подписчиков"
    ],
    "a": 1,
    "e": "Слово event оставляет внешнему коду только += и -=."
   },
   {
    "q": "Зачем при вызове события пишут Clicked?.Invoke()?",
    "o": [
     "Чтобы вызвать его дважды",
     "Чтобы не упасть без подписчиков",
     "Чтобы вызвать его в фоне",
     "Чтобы отписать всех после вызова"
    ],
    "a": 1,
    "e": "Событие без подписчиков равно null, обычный вызов дал бы NullReferenceException."
   },
   {
    "q": "Какие параметры получает обработчик EventHandler<T>?",
    "o": [
     "Только данные события",
     "Имя события и время",
     "Отправителя и результат",
     "Отправителя и данные события"
    ],
    "a": 3,
    "e": "Первый параметр sender — кто отправил, второй e — данные."
   },
   {
    "q": "Почему лямбду не удаётся отписать такой же лямбдой?",
    "o": [
     "У лямбд нет памяти",
     "Это два разных метода",
     "Отписка разрешена один раз",
     "Событие хранит только имена"
    ],
    "a": 1,
    "e": "Каждая запись лямбды создаёт свой метод. Сохраните обработчик в переменную."
   }
  ]
 },
 {
  "id": "cs-4-3",
  "body": "## Что такое LINQ\nПочти каждая программа делает с коллекциями одно и то же: отобрать нужное, превратить, отсортировать, посчитать. С циклами получается много строк, и за ними теряется смысл. **LINQ** (читается «линк», Language Integrated Query — запросы внутри языка) — набор готовых методов для таких действий.\n\nСравните. Нужны имена взрослых по алфавиту:\n```csharp\nList<User> users = [new(\"Олег\", 17), new(\"Вера\", 30), new(\"Анна\", 22)];\n\n// циклом\nList<string> names = [];\nforeach (User u in users)\n    if (u.Age >= 18) names.Add(u.Name);\nnames.Sort();\nConsole.WriteLine(string.Join(\", \", names)); // Анна, Вера\n\n// через LINQ\nvar result = users.Where(u => u.Age >= 18).Select(u => u.Name).Order();\nConsole.WriteLine(string.Join(\", \", result)); // Анна, Вера\n\nclass User(string name, int age)\n{\n    public string Name { get; } = name;\n    public int Age { get; } = age;\n}\n```\nВторая запись читается почти как предложение: «возьми пользователей, где возраст не меньше 18, выбери имена, упорядочи».\n\nМетоды LINQ работают со всем, что реализует `IEnumerable<T>`: с массивами, списками, словарями, строками. Они лежат в пространстве имён `System.Linq`. В современных проектах оно подключено само; если методов не видно, добавьте в начало файла `using System.Linq;`.\n\n> Методы LINQ не меняют исходную коллекцию. Они возвращают новую последовательность.\n\n## Where и Select\n### Where: отбор\n`Where` принимает условие — лямбду, которая возвращает `bool`, — и оставляет только подходящие элементы:\n```csharp\nint[] numbers = [5, 12, 8, 21, 4];\nvar even = numbers.Where(x => x % 2 == 0);\nConsole.WriteLine(string.Join(\" \", even)); // 12 8 4\n```\nПорядок элементов сохраняется. Если не подошёл ни один, получится пустая последовательность, а не ошибка.\n\n### Select: преобразование\n`Select` превращает каждый элемент во что-то другое. Количество не меняется, а тип может стать новым:\n```csharp\nstring[] words = [\"кот\", \"слон\", \"ёж\"];\nvar lengths = words.Select(w => w.Length);\nvar labels = words.Select((w, i) => $\"{i + 1}. {w}\");\nConsole.WriteLine(string.Join(\" \", lengths)); // 3 4 2\nConsole.WriteLine(string.Join(\"; \", labels)); // 1. кот; 2. слон; 3. ёж\n```\nВо втором случае лямбда с двумя параметрами получает ещё и номер элемента, начиная с нуля.\n\nСамое частое применение в задачах — чтение чисел из строки:\n```csharp\n// Ввод: 4 8 15\nint[] data = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nConsole.WriteLine(data.Sum()); // 27\n```\n\n### Цепочка\nКаждый метод возвращает последовательность, к которой можно применить следующий. Длинную цепочку пишут по одному методу в строке:\n```csharp\nint[] numbers = [3, -7, 10, -2, 8];\nvar result = numbers\n    .Where(x => x > 0)\n    .Select(x => x * 10)\n    .Where(x => x < 100);\nConsole.WriteLine(string.Join(\" \", result)); // 30 80\n```\nПорядок важен: второй `Where` видит уже умноженные числа.\n\n### Анонимные типы\nИногда на один шаг нужен объект с парой полей. Писать для него класс долго, есть **анонимный тип**: `new { ... }` без имени класса.\n```csharp\nstring[] words = [\"лимон\", \"дыня\"];\nvar info = words.Select(w => new { Word = w, Size = w.Length });\nforeach (var x in info)\n    Console.WriteLine($\"{x.Word}: {x.Size}\");\n// лимон: 5\n// дыня: 4\n```\nИмя типа знает только компилятор, поэтому здесь обязателен `var`. Вместо анонимного типа можно взять кортеж.\n\n## OrderBy и ThenBy\n`OrderBy` сортирует по ключу: лямбда говорит, **по чему** сравнивать. `OrderByDescending` — то же по убыванию. Если ключи совпали, решает `ThenBy` или `ThenByDescending`:\n```csharp\n(string Name, int Score)[] players = [(\"Вера\", 50), (\"Олег\", 70), (\"Анна\", 50)];\nvar table = players\n    .OrderByDescending(p => p.Score)\n    .ThenBy(p => p.Name);\nforeach (var p in table) Console.WriteLine($\"{p.Name} {p.Score}\");\n// Олег 70\n// Анна 50\n// Вера 50\n```\nВторой `OrderBy` вместо `ThenBy` — частая ошибка: он отсортирует всё заново, и главным станет имя, а не очки.\n\nЕсли сортировать нужно сами числа или строки, пишите коротко: `Order()` и `OrderDescending()`.\n\nСортировка LINQ **устойчивая**: элементы с равными ключами остаются в том порядке, в каком стояли.\n\n> Строки без уточнений сравниваются по правилам языка пользователя. Если нужен одинаковый порядок на любом компьютере, передайте StringComparer.Ordinal: OrderBy(w => w, StringComparer.Ordinal).\n\n### Take и Skip\nЧасть последовательности берут так:\n```csharp\nint[] a = [1, 2, 3, 4, 5, 6];\nConsole.WriteLine(string.Join(\" \", a.Take(2)));         // 1 2\nConsole.WriteLine(string.Join(\" \", a.Skip(4)));         // 5 6\nConsole.WriteLine(string.Join(\" \", a.Skip(2).Take(2))); // 3 4\nConsole.WriteLine(string.Join(\" \", a.TakeWhile(x => x < 4)));   // 1 2 3\nConsole.WriteLine(string.Join(\" \", Enumerable.Range(10, 3)));   // 10 11 12\n```\nПара `Skip` и `Take` — основа страниц: пропустить показанное, взять следующую порцию. Взять больше, чем есть, не ошибка. `TakeWhile` берёт элементы, пока условие верно, и останавливается на первом неподходящем. А `Enumerable.Range(10, 3)` сам создаёт последовательность: три числа, начиная с 10.\n\n## First, Any, All\nЭти методы возвращают не последовательность, а ответ.\n\nОдин элемент:\n- `First()` — первый, `First(условие)` — первый подходящий. Если такого нет, будет `InvalidOperationException`;\n- `FirstOrDefault()` — вместо ошибки вернёт значение по умолчанию: 0 для чисел, `null` для классов;\n- `Last()` и `LastOrDefault()` — то же с конца;\n- `Single()` — единственный элемент; если их ноль или больше одного, это ошибка.\n\nВопросы с ответом «да» или «нет»:\n- `Any(условие)` — есть ли хоть один подходящий, `Any()` — есть ли вообще элементы;\n- `All(условие)` — подходят ли все;\n- `Contains(x)` — есть ли такое значение.\n\n```csharp\nint[] marks = [4, 5, 3, 5];\nConsole.WriteLine(marks.First(m => m < 5));           // 4\nConsole.WriteLine(marks.FirstOrDefault(m => m == 2)); // 0\nConsole.WriteLine(marks.Any(m => m == 3));            // True\nConsole.WriteLine(marks.All(m => m >= 4));            // False\nConsole.WriteLine(marks.Contains(5));                 // True\n```\nДля пустой последовательности `All` возвращает `True`: нет ни одного элемента, который нарушил бы условие.\n\n> Ноль от FirstOrDefault бывает трудно отличить от настоящего нуля. Можно передать своё значение: marks.FirstOrDefault(m => m == 2, -1).\n\n## Count, Sum, Average, Max\nИтоговые вычисления называют **агрегатами**:\n```csharp\nint[] prices = [300, 120, 90];\nConsole.WriteLine(prices.Count());              // 3\nConsole.WriteLine(prices.Count(p => p > 100));  // 2\nConsole.WriteLine(prices.Sum());                // 510\nConsole.WriteLine(prices.Average());            // 170\nConsole.WriteLine(prices.Min() + \" \" + prices.Max()); // 90 300\n\nstring[] words = [\"кит\", \"верблюд\", \"лев\"];\nConsole.WriteLine(words.Sum(w => w.Length));   // 13\nConsole.WriteLine(words.Max(w => w.Length));   // 7\nConsole.WriteLine(words.MaxBy(w => w.Length)); // верблюд\n```\nОбратите внимание на разницу: `Max(w => w.Length)` возвращает наибольшую **длину**, а `MaxBy(w => w.Length)` — само **слово**. При равенстве `MaxBy` берёт первое. Для наименьшего есть `Min` и `MinBy`.\n\n`Average` для целых чисел возвращает `double`. На пустой последовательности `Sum` даёт 0, а `Average`, `Min` и `Max` для чисел бросают `InvalidOperationException`. Проверьте `Any()` или добавьте `DefaultIfEmpty(0)`.\n\nУ списка есть свойство `Count` без скобок, у массива — `Length`. Они мгновенны. Метод `Count()` нужен для последовательностей, у которых размер заранее неизвестен.\n\n## Отложенное выполнение\nСамая важная особенность LINQ. Строка с `Where` и `Select` **ничего не вычисляет**. Она только запоминает план. Работа начинается, когда результат начинают читать: в `foreach`, в `string.Join`, в `Count()`.\n```csharp\nList<int> numbers = [1, 2, 3];\nvar big = numbers.Where(x => x > 1);\n\nnumbers.Add(10);\nConsole.WriteLine(string.Join(\" \", big)); // 2 3 10\n```\nЧисло 10 добавлено после создания запроса, но попало в ответ: запрос прочитал список только при печати.\n\nВторое следствие: каждое чтение выполняет запрос **заново**.\n```csharp\nint calls = 0;\nint[] numbers = [1, 2, 3];\nvar query = numbers.Select(x => { calls++; return x * 2; });\n\nConsole.WriteLine(calls);       // 0\nConsole.WriteLine(query.Sum()); // 12\nConsole.WriteLine(query.Max()); // 6\nConsole.WriteLine(calls);       // 6\n```\nТри элемента обработаны дважды. Если внутри `Select` тяжёлая работа, это дорого.\n\n## ToList\nЧтобы выполнить запрос один раз и сохранить ответ, вызовите `ToList()` или `ToArray()`:\n```csharp\nList<int> numbers = [1, 2, 3];\nList<int> snapshot = numbers.Where(x => x > 1).ToList();\nnumbers.Add(10);\nConsole.WriteLine(string.Join(\" \", snapshot)); // 2 3\n```\nКогда это нужно:\n- результат читают несколько раз;\n- исходная коллекция изменится, а нужен снимок;\n- требуется список: обращение по номеру, `Add`, `Sort`.\n\nЕсли результат читают один раз в `foreach`, лишний `ToList` только тратит память. А добавлять элементы в список внутри `foreach` по запросу к нему же нельзя: будет `InvalidOperationException`. Здесь `ToList()` тоже помогает.\n\n## Синтаксис запросов\nУ LINQ есть вторая запись, похожая на SQL — язык запросов к базам данных:\n```csharp\nint[] numbers = [8, 3, 15, 6];\nvar result = from x in numbers\n             where x > 5\n             orderby x descending\n             select x * 10;\nConsole.WriteLine(string.Join(\" \", result)); // 150 80 60\n```\nНачинают с `from`, заканчивают `select`. Слово `let` вводит промежуточное значение:\n```csharp\nstring[] words = [\"Кот\", \"слон\", \"Кит\"];\nvar k = from w in words\n        let lower = w.ToLower()\n        where lower.StartsWith(\"к\")\n        select lower;\nConsole.WriteLine(string.Join(\" \", k)); // кот кит\n```\nКомпилятор превращает такой запрос в те же `Where`, `OrderBy` и `Select`. Скорость одинаковая. На практике чаще пишут цепочку методов, потому что `Count`, `First`, `Take` есть только там. Но читать обе записи нужно уметь.\n\n## Типичные ошибки\n- Вызвать `numbers.Where(...)` отдельной строкой и ждать, что `numbers` изменится. Результат нужно сохранить.\n- Взять `First` там, где элемента может не быть.\n- Написать `Count(...) > 0` вместо `Any(...)`: `Any` остановится на первом подходящем.\n- Забыть, что запрос выполняется при каждом чтении.\n\n## Итоги\n- `Where` отбирает, `Select` превращает, `OrderBy` и `ThenBy` сортируют.\n- `First`, `Any`, `All` отвечают на вопросы о коллекции.\n- `Count`, `Sum`, `Average`, `Max`, `MaxBy` считают итоги.\n- Запрос выполняется только при чтении и каждый раз заново.\n- `ToList` и `ToArray` сохраняют результат.\n- Запись `from … where … select` — другой вид тех же методов.",
  "tasks": [
   {
    "q": "Отберите из чисел только положительные и удвойте каждое. Используйте Where и Select.\n\n\nВходные данные:\nОдна строка — от 1 до 50 целых чисел через пробел (от -1000 до 1000). Хотя бы одно положительное.\n\n\nВыходные данные:\nОдна строка — удвоенные положительные числа через пробел в исходном порядке.",
    "lang": "csharp",
    "starter": "int[] numbers = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nvar result = numbers; // добавьте Where и Select\nConsole.WriteLine(string.Join(\" \", result));",
    "solution": "int[] numbers = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nvar result = numbers.Where(x => x > 0).Select(x => x * 2);\nConsole.WriteLine(string.Join(\" \", result));",
    "method": "Сначала отбираем, потом преобразуем. Каждый метод получает то, что вернул предыдущий.",
    "tests": [
     {
      "input": "3 -1 0 5",
      "expected": "6 10"
     },
     {
      "input": "7",
      "expected": "14"
     },
     {
      "input": "-2 10 -3 1 1",
      "expected": "20 2 2"
     }
    ]
   },
   {
    "q": "Выведите сводку по оценкам: количество, сумму, среднее, наименьшую и наибольшую.\n\n\nВходные данные:\nОдна строка — от 1 до 100 целых чисел через пробел (от 1 до 100).\n\n\nВыходные данные:\nОдна строка: пять чисел через пробел в указанном порядке. Среднее — с двумя знаками после точки.",
    "lang": "csharp",
    "starter": "int[] marks = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();",
    "solution": "int[] marks = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nConsole.WriteLine($\"{marks.Length} {marks.Sum()} {marks.Average():F2} {marks.Min()} {marks.Max()}\");",
    "method": "Все методы читают один и тот же массив. Average для целых чисел возвращает double, формат F2 оставляет два знака. Количество у массива есть готовое — Length.",
    "tests": [
     {
      "input": "4 5 3",
      "expected": "3 12 4.00 3 5"
     },
     {
      "input": "10",
      "expected": "1 10 10.00 10 10"
     },
     {
      "input": "1 2 2",
      "expected": "3 5 1.67 1 2"
     }
    ]
   },
   {
    "q": "Проверьте пароль. Хороший пароль не короче 8 знаков, содержит хотя бы одну цифру и не содержит пробелов. Строка — тоже последовательность символов, поэтому используйте Any и All.\n\n\nВходные данные:\nОдна строка — пароль (от 1 до 50 знаков).\n\n\nВыходные данные:\nТри строки «Длина: ответ», «Цифра: ответ», «Без пробелов: ответ», где ответ — да или нет.",
    "lang": "csharp",
    "starter": "string password = Console.ReadLine()!;\nstring Answer(bool ok) => ok ? \"да\" : \"нет\";",
    "solution": "string password = Console.ReadLine()!;\nConsole.WriteLine(\"Длина: \" + Answer(password.Length >= 8));\nConsole.WriteLine(\"Цифра: \" + Answer(password.Any(char.IsDigit)));\nConsole.WriteLine(\"Без пробелов: \" + Answer(password.All(c => c != ' ')));\n\nstring Answer(bool ok) => ok ? \"да\" : \"нет\";",
    "method": "Any ищет хотя бы один подходящий символ, All требует условия для каждого. Метод char.IsDigit подходит к Func<char, bool>, поэтому его передают без лямбды.",
    "tests": [
     {
      "input": "secret2027",
      "expected": "Длина: да\nЦифра: да\nБез пробелов: да"
     },
     {
      "input": "my cat",
      "expected": "Длина: нет\nЦифра: нет\nБез пробелов: нет"
     },
     {
      "input": "long password",
      "expected": "Длина: да\nЦифра: нет\nБез пробелов: нет"
     }
    ]
   },
   {
    "q": "Постройте турнирную таблицу: сортировка по очкам от большего к меньшему, при равенстве — по имени в порядке StringComparer.Ordinal.\n\n\nВходные данные:\nВ первой строке число игроков n (от 1 до 50). В следующих n строках — имя (одно слово) и очки (целое от 0 до 1000) через пробел. Имена разные.\n\n\nВыходные данные:\nn строк вида «место. имя — очки». Места идут подряд: 1, 2, 3 и так далее.",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nList<(string Name, int Score)> players = [];\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    players.Add((p[0], int.Parse(p[1])));\n}\n// отсортируйте и выведите",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nList<(string Name, int Score)> players = [];\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    players.Add((p[0], int.Parse(p[1])));\n}\nvar lines = players\n    .OrderByDescending(p => p.Score)\n    .ThenBy(p => p.Name, StringComparer.Ordinal)\n    .Select((p, i) => $\"{i + 1}. {p.Name} — {p.Score}\");\nConsole.WriteLine(string.Join(\"\\n\", lines));",
    "method": "Второй ключ задаёт ThenBy: новый OrderBy отсортировал бы всё заново. Select с двумя параметрами даёт номер элемента с нуля, место на единицу больше.",
    "tests": [
     {
      "input": "3\nВера 50\nОлег 70\nАнна 50",
      "expected": "1. Олег — 70\n2. Анна — 50\n3. Вера — 50"
     },
     {
      "input": "1\nMax 0",
      "expected": "1. Max — 0"
     },
     {
      "input": "4\nd 1\nc 2\nb 3\na 4",
      "expected": "1. a — 4\n2. b — 3\n3. c — 2\n4. d — 1"
     }
    ]
   },
   {
    "q": "Покажите страницу списка товаров. На странице 3 товара, страницы считаются с 1.\n\n\nВходные данные:\nВ первой строке от 1 до 50 названий (одно слово каждое) через пробел. Во второй — номер страницы (от 1 до 100).\n\n\nВыходные данные:\nНазвания с этой страницы через пробел. Если такой страницы нет, выведите «Пусто».",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] items = Console.ReadLine()!.Split(' ');\nint page = int.Parse(Console.ReadLine()!);\nstring[] part = items.Skip((page - 1) * 3).Take(3).ToArray();\nConsole.WriteLine(part.Any() ? string.Join(\" \", part) : \"Пусто\");",
    "method": "Перед страницей page стоит (page - 1) * 3 товаров, их пропускаем. Skip и Take не падают, если элементов не хватает. ToArray сохраняет результат, потому что он читается дважды.",
    "tests": [
     {
      "input": "чай кофе сок вода квас\n2",
      "expected": "вода квас"
     },
     {
      "input": "a b c\n1",
      "expected": "a b c"
     },
     {
      "input": "a b c\n2",
      "expected": "Пусто"
     }
    ]
   },
   {
    "q": "Найдите самый дешёвый товар, цена которого не меньше заданной. Если таких несколько, возьмите тот, что введён раньше.\n\n\nВходные данные:\nВ первой строке два целых числа через пробел: количество товаров n (от 1 до 50) и наименьшая цена (от 0 до 10000). В следующих n строках — название (одно слово) и цена (целое от 0 до 10000) через пробел.\n\n\nВыходные данные:\nСтрока «название цена» или «Не найдено».",
    "lang": "csharp",
    "starter": "",
    "solution": "int[] head = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nList<(string Name, int Price)> items = [];\nfor (int i = 0; i < head[0]; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    items.Add((p[0], int.Parse(p[1])));\n}\nvar found = items.Where(x => x.Price >= head[1]).ToList();\nif (found.Any())\n{\n    var best = found.MinBy(x => x.Price);\n    Console.WriteLine($\"{best.Name} {best.Price}\");\n}\nelse Console.WriteLine(\"Не найдено\");",
    "method": "MinBy возвращает сам товар, а не только его цену, и при равенстве берёт первый. Для пустого списка кортежей MinBy бросил бы исключение, поэтому сначала проверяем Any.",
    "tests": [
     {
      "input": "3 100\nчай 90\nкофе 300\nкакао 150",
      "expected": "какао 150"
     },
     {
      "input": "2 500\nчай 90\nкофе 300",
      "expected": "Не найдено"
     },
     {
      "input": "3 10\na 20\nb 10\nc 10",
      "expected": "b 10"
     }
    ]
   },
   {
    "q": "Решите задачу синтаксисом запросов: from, where, orderby, select. Выберите слова длиннее трёх букв, переведите в верхний регистр и отсортируйте по длине от длинных к коротким. Слова одной длины остаются в исходном порядке.\n\n\nВходные данные:\nОдна строка — от 1 до 30 слов из маленьких латинских букв через пробел.\n\n\nВыходные данные:\nСлова по одному в строке. В последней строке «Отобрано: k», где k — их количество (может быть 0).",
    "lang": "csharp",
    "starter": "string[] words = Console.ReadLine()!.Split(' ');\nvar query = from w in words\n            select w; // добавьте where и orderby",
    "solution": "string[] words = Console.ReadLine()!.Split(' ');\nvar query = from w in words\n            where w.Length > 3\n            orderby w.Length descending\n            select w.ToUpper();\nList<string> result = query.ToList();\nforeach (string w in result) Console.WriteLine(w);\nConsole.WriteLine($\"Отобрано: {result.Count}\");",
    "method": "Слово descending переключает сортировку на убывание. Сортировка LINQ устойчивая, поэтому слова одной длины не меняются местами. ToList нужен, чтобы не выполнять запрос второй раз ради количества.",
    "tests": [
     {
      "input": "red green blue violet",
      "expected": "VIOLET\nGREEN\nBLUE\nОтобрано: 3"
     },
     {
      "input": "a bb ccc",
      "expected": "Отобрано: 0"
     },
     {
      "input": "rose lily tulip",
      "expected": "TULIP\nROSE\nLILY\nОтобрано: 3"
     }
    ]
   },
   {
    "q": "Покажите отложенное выполнение. Создайте запрос «числа больше 10» к списку и снимок этого запроса через ToList. Затем добавьте в список числа из второй строки и выведите снимок и запрос.\n\n\nВходные данные:\nДве строки, в каждой от 1 до 20 целых чисел через пробел. В первой строке есть хотя бы одно число больше 10.\n\n\nВыходные данные:\nДве строки: «Снимок: числа» и «Запрос: числа», числа через пробел.",
    "lang": "csharp",
    "starter": "List<int> numbers = Console.ReadLine()!.Split(' ').Select(int.Parse).ToList();\nint[] more = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();",
    "solution": "List<int> numbers = Console.ReadLine()!.Split(' ').Select(int.Parse).ToList();\nint[] more = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nvar query = numbers.Where(x => x > 10);\nList<int> snapshot = query.ToList();\nnumbers.AddRange(more);\nConsole.WriteLine(\"Снимок: \" + string.Join(\" \", snapshot));\nConsole.WriteLine(\"Запрос: \" + string.Join(\" \", query));",
    "method": "ToList выполнил запрос сразу, поэтому новые числа в снимок не попали. Сама переменная query хранит только план и читает список заново во время печати. AddRange добавляет в список сразу все элементы массива.",
    "tests": [
     {
      "input": "5 20 30\n40 1",
      "expected": "Снимок: 20 30\nЗапрос: 20 30 40"
     },
     {
      "input": "11\n2 3",
      "expected": "Снимок: 11\nЗапрос: 11"
     },
     {
      "input": "100 9 10\n11 12",
      "expected": "Снимок: 100\nЗапрос: 100 11 12"
     }
    ]
   },
   {
    "q": "Посчитайте отчёт по заказам: общая сумма оплаченных, средний чек оплаченных и имя клиента с самым дорогим оплаченным заказом.\n\n\nВходные данные:\nВ первой строке число заказов n (от 1 до 50). В следующих n строках через пробел: имя клиента (одно слово), сумма (целое от 1 до 100000) и состояние: paid или new.\n\n\nВыходные данные:\nТри строки: «Сумма: s», «Средний чек: a» с двумя знаками после точки, «Лучший клиент: имя» (при равенстве — первый). Если оплаченных нет, выведите одну строку «Нет оплаченных заказов».",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nvar orders = Enumerable.Range(0, n)\n    .Select(i => Console.ReadLine()!.Split(' '))\n    .Select(p => new { Client = p[0], Sum = int.Parse(p[1]), Paid = p[2] == \"paid\" })\n    .ToList();\nvar paid = orders.Where(o => o.Paid).ToList();\nif (paid.Count == 0)\n{\n    Console.WriteLine(\"Нет оплаченных заказов\");\n}\nelse\n{\n    Console.WriteLine($\"Сумма: {paid.Sum(o => o.Sum)}\");\n    Console.WriteLine($\"Средний чек: {paid.Average(o => o.Sum):F2}\");\n    Console.WriteLine($\"Лучший клиент: {paid.MaxBy(o => o.Sum)!.Client}\");\n}",
    "method": "Range создаёт n шагов, на каждом читаем строку и собираем анонимный объект. Здесь ToList обязателен: без него повторный проход попытался бы читать ввод ещё раз. Average падает на пустой последовательности, поэтому этот случай проверен заранее.",
    "tests": [
     {
      "input": "3\nАнна 500 paid\nОлег 900 new\nВера 701 paid",
      "expected": "Сумма: 1201\nСредний чек: 600.50\nЛучший клиент: Вера"
     },
     {
      "input": "1\nОлег 10 new",
      "expected": "Нет оплаченных заказов"
     },
     {
      "input": "2\nЯн 100 paid\nИя 100 paid",
      "expected": "Сумма: 200\nСредний чек: 100.00\nЛучший клиент: Ян"
     }
    ]
   },
   {
    "q": "Изучите дневник погоды: сколько дней подряд с начала наблюдений было тепло, когда ударил первый мороз и какие температуры самые высокие. Тёплый день — температура выше нуля, мороз — ниже нуля.\n\n\nВходные данные:\nОдна строка — от 1 до 60 целых чисел через пробел, температуры по дням (от -50 до 50).\n\n\nВыходные данные:\nТри строки. Первая: «Тёплое начало: k», где k — число тёплых дней подряд с первого дня. Вторая: «Первый мороз: d t», где d — номер дня с 1, t — температура, или «Первый мороз: нет». Третья: «Лучшие: a b» — две самые высокие температуры по убыванию (если день один, одно число).",
    "lang": "csharp",
    "starter": "",
    "solution": "int[] t = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nConsole.WriteLine($\"Тёплое начало: {t.TakeWhile(x => x > 0).Count()}\");\nvar cold = t.Select((x, i) => (Day: i + 1, Value: x)).FirstOrDefault(d => d.Value < 0);\nConsole.WriteLine(cold.Day == 0 ? \"Первый мороз: нет\" : $\"Первый мороз: {cold.Day} {cold.Value}\");\nConsole.WriteLine(\"Лучшие: \" + string.Join(\" \", t.OrderDescending().Take(2)));",
    "method": "TakeWhile останавливается на первом неподходящем элементе, а Where прошёл бы весь массив. Чтобы узнать номер дня, сначала соединяем значение с индексом. FirstOrDefault для кортежа вернёт (0, 0), а дня с номером 0 не бывает — так мы узнаём, что мороза нет.",
    "tests": [
     {
      "input": "5 3 0 7 -2 4",
      "expected": "Тёплое начало: 2\nПервый мороз: 5 -2\nЛучшие: 7 5"
     },
     {
      "input": "10",
      "expected": "Тёплое начало: 1\nПервый мороз: нет\nЛучшие: 10"
     },
     {
      "input": "-1 -5 20 20",
      "expected": "Тёплое начало: 0\nПервый мороз: 1 -1\nЛучшие: 20 20"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что делает метод Where?",
    "o": [
     "Сортирует элементы",
     "Оставляет подходящие элементы",
     "Преобразует каждый элемент",
     "Удаляет элементы из списка"
    ],
    "a": 1,
    "e": "Where отбирает элементы по условию и не меняет исходную коллекцию."
   },
   {
    "q": "Сколько элементов вернёт Select для массива из 5 чисел?",
    "o": [
     "От 0 до 5",
     "5",
     "1",
     "10"
    ],
    "a": 1,
    "e": "Select превращает каждый элемент, количество не меняется."
   },
   {
    "q": "Как отсортировать по очкам, а при равенстве по имени?",
    "o": [
     "OrderBy(имя).ThenBy(очки)",
     "OrderBy(очки).ThenBy(имя)",
     "OrderBy(очки).OrderBy(имя)",
     "OrderBy(очки).Select(имя)"
    ],
    "a": 1,
    "e": "ThenBy уточняет порядок для равных ключей, второй OrderBy сортирует всё заново."
   },
   {
    "q": "Что будет, если First(условие) не нашёл элемент?",
    "o": [
     "Исключение InvalidOperationException",
     "Вернётся null",
     "Вернётся 0",
     "Вернётся последний элемент"
    ],
    "a": 0,
    "e": "Чтобы не получить исключение, используют FirstOrDefault."
   },
   {
    "q": "Когда выполняется запрос var q = a.Where(x => x > 1)?",
    "o": [
     "Сразу в этой строке",
     "При запуске программы",
     "Только после вызова ToList",
     "Когда результат начинают читать"
    ],
    "a": 3,
    "e": "Это отложенное выполнение: запрос хранит план и работает при чтении."
   },
   {
    "q": "Запрос прочитали в foreach два раза. Что произойдёт?",
    "o": [
     "Он выполнится дважды",
     "Второй раз результат возьмётся из памяти",
     "Второй раз он будет пустым",
     "Возникнет исключение"
    ],
    "a": 0,
    "e": "Каждое чтение запускает запрос заново. ToList сохраняет результат."
   },
   {
    "q": "Что вернёт words.MaxBy(w => w.Length)?",
    "o": [
     "Длину самого длинного слова",
     "Слова по убыванию длины",
     "Самое длинное слово",
     "Номер самого длинного слова"
    ],
    "a": 2,
    "e": "MaxBy возвращает элемент, а Max с лямбдой — наибольшее значение ключа."
   },
   {
    "q": "Что вернёт All(x => x > 0) для пустого массива?",
    "o": [
     "False",
     "True",
     "Исключение",
     "null"
    ],
    "a": 1,
    "e": "Нет элемента, который нарушает условие, поэтому ответ True."
   },
   {
    "q": "Как лучше проверить, есть ли в списке отрицательное число?",
    "o": [
     "list.Count(x => x < 0) > 0",
     "list.Where(x => x < 0).ToList().Count > 0",
     "list.Any(x => x < 0)",
     "list.First(x => x < 0) < 0"
    ],
    "a": 2,
    "e": "Any остановится на первом подходящем и не упадёт, если его нет."
   },
   {
    "q": "Чем запись from … where … select отличается от цепочки методов?",
    "o": [
     "Только видом, методы те же",
     "Она работает быстрее",
     "Она меняет исходный список",
     "Она выполняется сразу"
    ],
    "a": 0,
    "e": "Компилятор превращает синтаксис запросов в вызовы Where, OrderBy и Select."
   }
  ]
 },
 {
  "id": "cs-4-4",
  "body": "## От списка к отчёту\nВ прошлом уроке мы отбирали и сортировали. Но настоящие вопросы сложнее: «сколько продали **в каждом** городе», «покажи заказы **вместе с именами** клиентов», «какие теги встречаются **во всех** статьях». Для них нужно группировать, соединять и сворачивать данные. Этим методам LINQ и посвящён урок.\n\n## GroupBy\n`GroupBy` раскладывает элементы по группам. Лямбда возвращает **ключ** — признак, по которому элементы попадают в одну группу.\n\nПредставьте, что вы раскладываете письма по ящикам с названиями городов. Ящик — это группа, надпись на нём — ключ, письма внутри — элементы.\n```csharp\nstring[] words = [\"кот\", \"дом\", \"слон\", \"кит\", \"дыня\"];\nvar groups = words.GroupBy(w => w[0]);\n\nforeach (var g in groups)\n    Console.WriteLine($\"{g.Key}: {string.Join(\", \", g)} — {g.Count()} шт.\");\n// к: кот, кит — 2 шт.\n// д: дом, дыня — 2 шт.\n// с: слон — 1 шт.\n```\nКаждая группа имеет тип `IGrouping<TKey, TElement>`. У неё есть свойство `Key`, а сама она — обычная последовательность: к ней можно применить `Count`, `Sum`, `Max` и любой другой метод LINQ.\n\nГруппы идут в том порядке, в котором ключи встретились впервые. Внутри группы порядок элементов исходный.\n\n### Итоги по группам\nСамая частая связка: `GroupBy`, затем `Select` с вычислениями, затем сортировка.\n```csharp\n(string City, int Sum)[] sales =\n    [(\"Омск\", 300), (\"Тула\", 500), (\"Омск\", 250), (\"Тула\", 100), (\"Пермь\", 900)];\n\nvar report = sales\n    .GroupBy(s => s.City)\n    .Select(g => new { City = g.Key, Total = g.Sum(s => s.Sum), Best = g.Max(s => s.Sum) })\n    .Where(x => x.Total >= 600)\n    .OrderByDescending(x => x.Total);\n\nforeach (var r in report)\n    Console.WriteLine($\"{r.City}: всего {r.Total}, лучшая {r.Best}\");\n// Пермь: всего 900, лучшая 900\n// Тула: всего 600, лучшая 500\n```\n`Where` после `GroupBy` отбирает уже **группы**. `Where` до `GroupBy` отбирал бы отдельные продажи.\n\n### Группировка по нескольким признакам\nЕсли признаков два, ключом делают кортеж. Группа — одинаковые пары:\n```csharp\n(string Type, int Year)[] books = [(\"роман\", 2020), (\"стихи\", 2021), (\"роман\", 2020)];\nforeach (var g in books.GroupBy(b => (b.Type, b.Year)))\n    Console.WriteLine($\"{g.Key.Type} {g.Key.Year}: {g.Count()}\");\n// роман 2020: 2\n// стихи 2021: 1\n```\n\n### Когда нужно только число\nЕсли от группы нужно только количество, в .NET 9 и новее есть короткий `CountBy`. Он возвращает пары «ключ — количество»:\n```csharp\nstring[] votes = [\"да\", \"нет\", \"да\"];\nforeach (var pair in votes.CountBy(v => v))\n    Console.WriteLine($\"{pair.Key} = {pair.Value}\");\n// да = 2\n// нет = 1\n```\n\n## Join\nЧасто данные лежат в двух коллекциях и связаны общим номером. Клиенты хранятся отдельно, а в заказе записан только номер клиента. Соединить их помогает `Join`:\n```csharp\n(int Id, string Name)[] clients = [(1, \"Анна\"), (2, \"Олег\"), (3, \"Вера\")];\n(int ClientId, string Item)[] orders = [(2, \"лампа\"), (1, \"стол\"), (2, \"стул\")];\n\nvar rows = orders.Join(\n    clients,              // с чем соединяем\n    o => o.ClientId,      // ключ заказа\n    c => c.Id,            // ключ клиента\n    (o, c) => $\"{c.Name}: {o.Item}\"); // что получить из пары\nConsole.WriteLine(string.Join(\"; \", rows)); // Олег: лампа; Анна: стол; Олег: стул\n```\nДля каждого заказа нашёлся клиент с таким же ключом. Веры в ответе нет: у неё нет заказов. Такое соединение называют **внутренним** — остаются только пары. Если подходящих клиентов несколько, получится несколько строк.\n\nСинтаксис запросов здесь читается легче, слово `equals` пишут вместо `==`:\n```csharp\n(int Id, string Name)[] clients = [(1, \"Анна\"), (2, \"Олег\")];\n(int ClientId, string Item)[] orders = [(2, \"лампа\"), (1, \"стол\")];\nvar rows = from o in orders\n           join c in clients on o.ClientId equals c.Id\n           select c.Name + \": \" + o.Item;\nConsole.WriteLine(string.Join(\"; \", rows)); // Олег: лампа; Анна: стол\n```\n\n### GroupJoin: никого не потерять\nКогда нужны все клиенты, даже без заказов, берут `GroupJoin`. Он даёт каждому клиенту **список** его заказов, возможно пустой:\n```csharp\n(int Id, string Name)[] clients = [(1, \"Анна\"), (3, \"Вера\")];\n(int ClientId, int Sum)[] orders = [(1, 500), (1, 200)];\nvar totals = clients.GroupJoin(orders, c => c.Id, o => o.ClientId,\n    (c, list) => $\"{c.Name}: {list.Sum(o => o.Sum)}\");\nConsole.WriteLine(string.Join(\"; \", totals)); // Анна: 700; Вера: 0\n```\nВ .NET 10 появился также `LeftJoin`: он похож на `Join`, но для клиента без заказа вызывает лямбду со значением по умолчанию вместо заказа.\n\n## SelectMany\n`Select` превращает один элемент в один. А если внутри каждого элемента свой список и нужен один общий? `SelectMany` разворачивает вложенные списки в плоскую последовательность:\n```csharp\nstring[] lines = [\"кот дом\", \"дом лес река\"];\nvar words = lines.SelectMany(line => line.Split(' '));\nConsole.WriteLine(string.Join(\", \", words)); // кот, дом, дом, лес, река\nConsole.WriteLine(words.Count());            // 5\n```\nОбычный `Select` вернул бы два массива, а не пять слов.\n\nЕщё `SelectMany` строит все сочетания двух наборов:\n```csharp\nstring[] sizes = [\"S\", \"M\"];\nstring[] colors = [\"белый\", \"синий\"];\nvar all = sizes.SelectMany(s => colors.Select(c => s + \"-\" + c));\nConsole.WriteLine(string.Join(\" \", all)); // S-белый S-синий M-белый M-синий\n```\n\n## Distinct и DistinctBy\n`Distinct` убирает повторы, `DistinctBy` оставляет по одному элементу для каждого значения ключа — первый встреченный:\n```csharp\nint[] a = [3, 1, 3, 2, 1];\nConsole.WriteLine(string.Join(\" \", a.Distinct())); // 3 1 2\n\nstring[] names = [\"Анна\", \"Олег\", \"Алия\", \"Ольга\"];\nConsole.WriteLine(string.Join(\" \", names.DistinctBy(n => n[0]))); // Анна Олег\n```\nРядом живут операции над множествами. Они тоже убирают повторы:\n```csharp\nint[] x = [1, 2, 3, 4];\nint[] y = [3, 4, 5];\nConsole.WriteLine(string.Join(\" \", x.Intersect(y))); // 3 4\nConsole.WriteLine(string.Join(\" \", x.Except(y)));    // 1 2\nConsole.WriteLine(string.Join(\" \", x.Union(y)));     // 1 2 3 4 5\nConsole.WriteLine(string.Join(\" \", x.Concat(y)));    // 1 2 3 4 3 4 5\n```\n`Intersect` — общие элементы, `Except` — есть в первом, но нет во втором, `Union` — все без повторов. `Concat` просто склеивает, повторы остаются.\n\n> Distinct сравнивает элементы через Equals. Два разных объекта обычного класса с одинаковыми полями для него разные. Используйте DistinctBy с нужным ключом.\n\n## Aggregate\n`Sum` и `Max` — частные случаи общей идеи: пройти по элементам и накопить результат. `Aggregate` позволяет задать правило накопления самому. Лямбда получает накопленное и очередной элемент, а возвращает новое накопленное:\n```csharp\nint[] n = [2, 3, 4];\nint product = n.Aggregate((acc, x) => acc * x);\nConsole.WriteLine(product); // 24\n\nint code = n.Aggregate(0, (acc, x) => acc * 10 + x);\nConsole.WriteLine(code); // 234\n```\nПо шагам для второго примера: 0, затем 0·10+2 = 2, затем 2·10+3 = 23, затем 23·10+4 = 234. Первый аргумент `0` — начальное значение. Без него накопление начинается с первого элемента, а на пустой последовательности будет исключение.\n\nНе увлекайтесь: для сложных правил обычный цикл понятнее. А для склейки строк есть `string.Join`.\n\n## Zip и Chunk\n`Zip` идёт по двум последовательностям одновременно и соединяет элементы парами, как застёжка-молния. Лишний хвост более длинной отбрасывается:\n```csharp\nstring[] names = [\"Анна\", \"Олег\", \"Вера\"];\nint[] scores = [90, 75];\nforeach (var (name, score) in names.Zip(scores))\n    Console.WriteLine($\"{name} {score}\");\n// Анна 90\n// Олег 75\n```\n`Chunk` режет последовательность на массивы заданного размера. Последний может быть короче:\n```csharp\nint[] a = [1, 2, 3, 4, 5];\nforeach (int[] part in a.Chunk(2))\n    Console.WriteLine(string.Join(\"+\", part));\n// 1+2\n// 3+4\n// 5\n```\nТак отправляют данные порциями: например, письма по сто штук.\n\nПриём для соседних элементов: соединить последовательность с ней же без первого элемента.\n```csharp\nint[] t = [5, 8, 6];\nvar steps = t.Zip(t.Skip(1), (prev, next) => next - prev);\nConsole.WriteLine(string.Join(\" \", steps)); // 3 -2\n```\n\n## ToDictionary\nЕсли по ключу ищут много раз, превратите список в словарь. Первая лямбда выбирает ключ, вторая — значение:\n```csharp\n(string Code, int Price)[] goods = [(\"A1\", 100), (\"B2\", 250)];\nDictionary<string, int> prices = goods.ToDictionary(g => g.Code, g => g.Price);\nConsole.WriteLine(prices[\"B2\"]); // 250\n```\nКлючи должны быть разными, иначе будет `ArgumentException`. Если на один ключ приходится несколько значений, подойдёт `ToLookup`: он похож на словарь, где значение — группа. Для отсутствующего ключа `ToLookup` даёт пустую группу, а не ошибку. Есть и `ToHashSet()` — множество для быстрых проверок.\n\n## Производительность LINQ\nLINQ немного медленнее ручного цикла: на каждый элемент вызывается делегат. Обычно это незаметно. Гораздо опаснее неудачный алгоритм.\n\n**Поиск внутри поиска.** Здесь для каждого заказа просматривается весь список клиентов. При 10 000 заказов и 10 000 клиентов это до 100 миллионов сравнений:\n```text\nvar bad = orders.Select(o => clients.First(c => c.Id == o.ClientId).Name);\n```\nСловарь решает ту же задачу примерно за 20 000 шагов:\n```text\nvar byId = clients.ToDictionary(c => c.Id);\nvar good = orders.Select(o => byId[o.ClientId].Name);\n```\n`Join` и `GroupBy` внутри тоже строят таблицу ключей, поэтому работают быстро.\n\nДругие правила:\n- отбирайте (`Where`) раньше, чем сортируете: сортировать придётся меньше;\n- не выполняйте один запрос дважды, сохраните его через `ToList`;\n- для одного наибольшего берите `MaxBy`, а не `OrderByDescending(...).First()`;\n- не вызывайте `Contains` у длинного списка в цикле, сделайте `ToHashSet`.\n\n> Сначала пишите понятно. Ускоряйте только то место, которое действительно медленное, и проверяйте измерением.\n\n## Итоги\n- `GroupBy` раскладывает по ключу, у группы есть `Key` и все методы LINQ.\n- `Join` соединяет две коллекции по ключу, `GroupJoin` сохраняет элементы без пары.\n- `SelectMany` разворачивает вложенные списки.\n- `Distinct` убирает повторы, `DistinctBy` — по ключу.\n- `Aggregate` накапливает результат по вашему правилу.\n- `Zip` соединяет парами, `Chunk` режет на части.\n- `ToDictionary` ускоряет многократный поиск.",
  "tasks": [
   {
    "q": "Посчитайте, сколько раз встречается каждое слово. Используйте GroupBy.\n\n\nВходные данные:\nОдна строка — от 1 до 100 слов из маленьких латинских букв через пробел.\n\n\nВыходные данные:\nДля каждого разного слова строка «слово: количество» в порядке первого появления.",
    "lang": "csharp",
    "starter": "string[] words = Console.ReadLine()!.Split(' ');\n// foreach (var g in words.GroupBy(...)) ...",
    "solution": "string[] words = Console.ReadLine()!.Split(' ');\nforeach (var g in words.GroupBy(w => w))\n    Console.WriteLine($\"{g.Key}: {g.Count()}\");",
    "method": "Ключ группы — само слово. Группы идут в порядке первого появления ключа, поэтому сортировать не нужно.",
    "tests": [
     {
      "input": "tea milk tea",
      "expected": "tea: 2\nmilk: 1"
     },
     {
      "input": "a",
      "expected": "a: 1"
     },
     {
      "input": "b a b b a",
      "expected": "b: 3\na: 2"
     }
    ]
   },
   {
    "q": "Составьте отчёт по отделам: сколько сотрудников и средняя зарплата. Отделы отсортируйте по средней зарплате по убыванию, при равенстве — по названию (StringComparer.Ordinal).\n\n\nВходные данные:\nВ первой строке число сотрудников n (от 1 до 100). В следующих n строках через пробел: имя, отдел (по одному слову) и зарплата (целое от 1 до 100000).\n\n\nВыходные данные:\nНа каждый отдел строка «отдел: k чел., средняя s», где s — с одним знаком после точки.",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nvar people = Enumerable.Range(0, n)\n    .Select(i => Console.ReadLine()!.Split(' '))\n    .Select(p => (Name: p[0], Dept: p[1], Salary: int.Parse(p[2])))\n    .ToList();",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nvar people = Enumerable.Range(0, n)\n    .Select(i => Console.ReadLine()!.Split(' '))\n    .Select(p => (Name: p[0], Dept: p[1], Salary: int.Parse(p[2])))\n    .ToList();\nvar report = people\n    .GroupBy(p => p.Dept)\n    .Select(g => (Dept: g.Key, Count: g.Count(), Average: g.Average(p => p.Salary)))\n    .OrderByDescending(r => r.Average)\n    .ThenBy(r => r.Dept, StringComparer.Ordinal);\nforeach (var r in report)\n    Console.WriteLine($\"{r.Dept}: {r.Count} чел., средняя {r.Average:F1}\");",
    "method": "Сначала группируем, затем превращаем каждую группу в строку отчёта. Сортируем уже готовые итоги: так среднее вычисляется один раз.",
    "tests": [
     {
      "input": "3\nАнна IT 100\nОлег HR 90\nВера IT 105",
      "expected": "IT: 2 чел., средняя 102.5\nHR: 1 чел., средняя 90.0"
     },
     {
      "input": "2\na B 10\nb A 10",
      "expected": "A: 1 чел., средняя 10.0\nB: 1 чел., средняя 10.0"
     },
     {
      "input": "4\na X 1\nb X 2\nc X 2\nd Y 7",
      "expected": "Y: 1 чел., средняя 7.0\nX: 3 чел., средняя 1.7"
     }
    ]
   },
   {
    "q": "Соберите все теги статей в один список без повторов и отсортируйте по алфавиту (StringComparer.Ordinal). Используйте SelectMany.\n\n\nВходные данные:\nВ первой строке число статей n (от 1 до 30). В следующих n строках — теги статьи через запятую без пробелов (от 1 до 10 слов из маленьких латинских букв).\n\n\nВыходные данные:\nДве строки: разные теги через пробел; «Всего: a, разных: b», где a — число тегов с повторами.",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nList<string> lines = [];\nfor (int i = 0; i < n; i++) lines.Add(Console.ReadLine()!);\nList<string> all = lines.SelectMany(l => l.Split(',')).ToList();\nList<string> unique = all.Distinct().Order(StringComparer.Ordinal).ToList();\nConsole.WriteLine(string.Join(\" \", unique));\nConsole.WriteLine($\"Всего: {all.Count}, разных: {unique.Count}\");",
    "method": "SelectMany превращает каждую строку в несколько тегов и складывает их в одну последовательность. Distinct убирает повторы, Order сортирует сами строки.",
    "tests": [
     {
      "input": "2\nweb,csharp\ngo,web",
      "expected": "csharp go web\nВсего: 4, разных: 3"
     },
     {
      "input": "1\na",
      "expected": "a\nВсего: 1, разных: 1"
     },
     {
      "input": "3\nb,a\na,b\nb",
      "expected": "a b\nВсего: 5, разных: 2"
     }
    ]
   },
   {
    "q": "Соедините заказы с именами клиентов через Join. Заказы неизвестных клиентов в ответ не попадают.\n\n\nВходные данные:\nВ первой строке два целых числа через пробел: число клиентов a и число заказов b (от 1 до 50). Затем a строк «номер имя» и b строк «номер_клиента товар». Номера клиентов разные, имена и товары — одно слово.\n\n\nВыходные данные:\nСтроки «имя: товар» в порядке заказов. Если ни один заказ не подошёл, выведите «Нет пар».",
    "lang": "csharp",
    "starter": "int[] head = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\n(string Id, string Value)[] Read(int count) => Enumerable.Range(0, count)\n    .Select(i => Console.ReadLine()!.Split(' '))\n    .Select(p => (p[0], p[1]))\n    .ToArray();\nvar clients = Read(head[0]);\nvar orders = Read(head[1]);",
    "solution": "int[] head = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\n(string Id, string Value)[] Read(int count) => Enumerable.Range(0, count)\n    .Select(i => Console.ReadLine()!.Split(' '))\n    .Select(p => (p[0], p[1]))\n    .ToArray();\nvar clients = Read(head[0]);\nvar orders = Read(head[1]);\nvar rows = orders.Join(clients, o => o.Id, c => c.Id, (o, c) => $\"{c.Value}: {o.Value}\").ToList();\nConsole.WriteLine(rows.Count > 0 ? string.Join(\"\\n\", rows) : \"Нет пар\");",
    "method": "Порядок ответа задаёт первая последовательность, поэтому начинаем с заказов. Join оставляет только те, для которых нашлась пара. Сравнивать номера можно как строки: нам важно только совпадение.",
    "tests": [
     {
      "input": "2 3\n1 Анна\n2 Олег\n2 лампа\n1 стол\n7 стул",
      "expected": "Олег: лампа\nАнна: стол"
     },
     {
      "input": "1 1\n1 Анна\n2 стол",
      "expected": "Нет пар"
     },
     {
      "input": "1 2\n5 Ян\n5 a\n5 b",
      "expected": "Ян: a\nЯн: b"
     }
    ]
   },
   {
    "q": "Найдите клиентов без покупок и сумму покупок остальных. Используйте GroupJoin, чтобы не потерять никого.\n\n\nВходные данные:\nВ первой строке имена клиентов через пробел (от 1 до 20, все разные). Во второй — число покупок m (от 0 до 100). В следующих m строках — имя клиента из первой строки и сумма (целое от 1 до 10000) через пробел.\n\n\nВыходные данные:\nДля каждого клиента в исходном порядке строка «имя: сумма» или «имя: нет покупок».",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] clients = Console.ReadLine()!.Split(' ');\nint m = int.Parse(Console.ReadLine()!);\nvar buys = Enumerable.Range(0, m)\n    .Select(i => Console.ReadLine()!.Split(' '))\n    .Select(p => (Name: p[0], Sum: int.Parse(p[1])))\n    .ToList();\nvar rows = clients.GroupJoin(buys, c => c, b => b.Name,\n    (c, list) => c + \": \" + (list.Any() ? list.Sum(b => b.Sum) : \"нет покупок\"));\nforeach (string row in rows) Console.WriteLine(row);",
    "method": "Обычный Join выбросил бы клиентов без пары. GroupJoin вызывает лямбду для каждого клиента и передаёт список его покупок, возможно пустой. При склейке со строкой тернарная операция с числом и текстом допустима, потому что обе ветки приводятся к object.",
    "tests": [
     {
      "input": "Анна Олег Вера\n3\nАнна 100\nВера 50\nАнна 20",
      "expected": "Анна: 120\nОлег: нет покупок\nВера: 50"
     },
     {
      "input": "Ян\n0",
      "expected": "Ян: нет покупок"
     },
     {
      "input": "a b\n1\nb 7",
      "expected": "a: нет покупок\nb: 7"
     }
    ]
   },
   {
    "q": "Напечатайте чек колонками. Названия и цены лежат в разных строках, соедините их через Zip. Товары печатаются по два в строке, для этого используйте Chunk.\n\n\nВходные данные:\nВ первой строке от 1 до 20 названий через пробел. Во второй — столько же целых цен (от 1 до 10000) через пробел.\n\n\nВыходные данные:\nСтроки, в каждой до двух товаров вида «название=цена», разделённых « | ». В последней строке «Итого: s».",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] names = Console.ReadLine()!.Split(' ');\nint[] prices = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nvar items = names.Zip(prices, (name, price) => $\"{name}={price}\");\nforeach (string[] part in items.Chunk(2))\n    Console.WriteLine(string.Join(\" | \", part));\nConsole.WriteLine($\"Итого: {prices.Sum()}\");",
    "method": "Zip берёт по одному элементу из каждой последовательности и строит подпись. Chunk режет результат на массивы по два, последний может состоять из одного товара.",
    "tests": [
     {
      "input": "чай сыр хлеб\n50 120 30",
      "expected": "чай=50 | сыр=120\nхлеб=30\nИтого: 200"
     },
     {
      "input": "сок\n99",
      "expected": "сок=99\nИтого: 99"
     },
     {
      "input": "a b c d\n1 2 3 4",
      "expected": "a=1 | b=2\nc=3 | d=4\nИтого: 10"
     }
    ]
   },
   {
    "q": "Переведите двоичное число в десятичное через Aggregate: накопленное значение умножается на 2, затем прибавляется очередная цифра. Таким же способом найдите самую длинную строку из единиц.\n\n\nВходные данные:\nОдна строка из нулей и единиц (от 1 до 30 знаков).\n\n\nВыходные данные:\nДве строки: «Число: n» и «Единиц подряд: k» — наибольшее количество единиц, стоящих рядом.",
    "lang": "csharp",
    "starter": "string bits = Console.ReadLine()!;\n// c - '0' превращает символ цифры в число",
    "solution": "string bits = Console.ReadLine()!;\nint number = bits.Aggregate(0, (acc, c) => acc * 2 + (c - '0'));\nvar run = bits.Aggregate((Now: 0, Best: 0), (acc, c) =>\n{\n    int now = c == '1' ? acc.Now + 1 : 0;\n    return (now, Math.Max(acc.Best, now));\n});\nConsole.WriteLine($\"Число: {number}\");\nConsole.WriteLine($\"Единиц подряд: {run.Best}\");",
    "method": "Накопитель может быть любого типа. Во втором случае это кортеж: длина текущей серии и лучшая длина. На нуле текущая серия обрывается, а лучшая сохраняется.",
    "tests": [
     {
      "input": "1011",
      "expected": "Число: 11\nЕдиниц подряд: 2"
     },
     {
      "input": "0",
      "expected": "Число: 0\nЕдиниц подряд: 0"
     },
     {
      "input": "1110111100",
      "expected": "Число: 956\nЕдиниц подряд: 4"
     }
    ]
   },
   {
    "q": "Сравните два списка участников: кто был оба года, кто ушёл и кто новый.\n\n\nВходные данные:\nДве строки: участники прошлого года и участники этого года. В каждой от 1 до 50 имён через пробел, имена могут повторяться.\n\n\nВыходные данные:\nТри строки: «Остались: …», «Ушли: …», «Новые: …». Имена без повторов через пробел, в порядке появления в своей строке (для «Остались» — в первой). Если имён нет, вместо них пишется «никто».",
    "lang": "csharp",
    "starter": "string[] before = Console.ReadLine()!.Split(' ');\nstring[] now = Console.ReadLine()!.Split(' ');",
    "solution": "string[] before = Console.ReadLine()!.Split(' ');\nstring[] now = Console.ReadLine()!.Split(' ');\nShow(\"Остались\", before.Intersect(now));\nShow(\"Ушли\", before.Except(now));\nShow(\"Новые\", now.Except(before));\n\nvoid Show(string title, IEnumerable<string> names)\n{\n    string text = string.Join(\" \", names);\n    Console.WriteLine($\"{title}: {(text == \"\" ? \"никто\" : text)}\");\n}",
    "method": "Intersect и Except работают как операции над множествами и сами убирают повторы. Порядок в Except важен: слева то, что оставляем, справа то, что вычитаем.",
    "tests": [
     {
      "input": "Анна Олег Вера\nВера Ян Анна",
      "expected": "Остались: Анна Вера\nУшли: Олег\nНовые: Ян"
     },
     {
      "input": "a a b\na b",
      "expected": "Остались: a b\nУшли: никто\nНовые: никто"
     },
     {
      "input": "x\ny y",
      "expected": "Остались: никто\nУшли: x\nНовые: y"
     }
    ]
   },
   {
    "q": "Обработайте много запросов о товарах. Превратите список товаров в словарь через ToDictionary, чтобы поиск был быстрым. Если код повторяется, действует последняя строка с этим кодом.\n\n\nВходные данные:\nВ первой строке два целых числа: количество товаров n и запросов q (от 1 до 100). Затем n строк «код цена» и q строк «код количество». Коды — одно слово, цена и количество — целые от 1 до 1000.\n\n\nВыходные данные:\nНа каждый запрос строка: «код: стоимость» или «код: нет такого». В последней строке «Итого: s» — сумма найденных стоимостей.",
    "lang": "csharp",
    "starter": "",
    "solution": "int[] head = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nvar goods = Enumerable.Range(0, head[0]).Select(i => Console.ReadLine()!.Split(' ')).ToList();\nDictionary<string, int> prices = goods\n    .GroupBy(p => p[0])\n    .ToDictionary(g => g.Key, g => int.Parse(g.Last()[1]));\nint total = 0;\nfor (int i = 0; i < head[1]; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    if (prices.TryGetValue(p[0], out int price))\n    {\n        int cost = price * int.Parse(p[1]);\n        total += cost;\n        Console.WriteLine($\"{p[0]}: {cost}\");\n    }\n    else Console.WriteLine($\"{p[0]}: нет такого\");\n}\nConsole.WriteLine($\"Итого: {total}\");",
    "method": "ToDictionary падает на одинаковых ключах, поэтому сначала группируем по коду и берём из группы последнюю строку. После этого каждый запрос выполняется за один шаг, а не перебором всего списка.",
    "tests": [
     {
      "input": "2 2\nA1 100\nB2 30\nB2 3\nC3 1",
      "expected": "B2: 90\nC3: нет такого\nИтого: 90"
     },
     {
      "input": "3 1\nA 1\nA 5\nB 2\nA 2",
      "expected": "A: 10\nИтого: 10"
     },
     {
      "input": "1 2\nx 7\nx 1\nx 10",
      "expected": "x: 7\nx: 70\nИтого: 77"
     }
    ]
   },
   {
    "q": "Постройте отчёт о продажах. Товары принадлежат категориям. Для каждой категории нужна выручка и самый выгодный товар (с наибольшей выручкой по всем своим продажам, при равенстве — проданный раньше).\n\n\nВходные данные:\nВ первой строке два целых числа: количество товаров a и продаж b (от 1 до 50). Затем a строк «товар категория цена» и b строк «товар количество». Товары разные, в продажах встречаются только они. Цена и количество — целые от 1 до 1000.\n\n\nВыходные данные:\nНа каждую категорию, в которой были продажи, строка «категория: выручка (лучший товар)». Порядок — по выручке по убыванию, при равенстве — по названию категории (StringComparer.Ordinal).",
    "lang": "csharp",
    "starter": "int[] head = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nList<string[]> Read(int count) =>\n    Enumerable.Range(0, count).Select(i => Console.ReadLine()!.Split(' ')).ToList();\nvar goods = Read(head[0]);\nvar sales = Read(head[1]);",
    "solution": "int[] head = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nList<string[]> Read(int count) =>\n    Enumerable.Range(0, count).Select(i => Console.ReadLine()!.Split(' ')).ToList();\nvar goods = Read(head[0]);\nvar sales = Read(head[1]);\n\nvar report = sales\n    .Join(goods, s => s[0], g => g[0],\n        (s, g) => (Item: g[0], Category: g[1], Money: int.Parse(g[2]) * int.Parse(s[1])))\n    .GroupBy(x => x.Category)\n    .Select(c => (\n        Name: c.Key,\n        Total: c.Sum(x => x.Money),\n        Best: c.GroupBy(x => x.Item).MaxBy(i => i.Sum(x => x.Money))!.Key))\n    .OrderByDescending(r => r.Total)\n    .ThenBy(r => r.Name, StringComparer.Ordinal);\nforeach (var r in report)\n    Console.WriteLine($\"{r.Name}: {r.Total} ({r.Best})\");",
    "method": "Join добавляет к продаже категорию и цену. Затем группируем по категории, а внутри категории — ещё раз по товару: группа сама является последовательностью. MaxBy находит группу с наибольшей суммой и при равенстве берёт первую, то есть проданную раньше.",
    "tests": [
     {
      "input": "3 4\nчай напитки 50\nсок напитки 80\nхлеб еда 30\nчай 2\nхлеб 10\nсок 1\nчай 1",
      "expected": "еда: 300 (хлеб)\nнапитки: 230 (чай)"
     },
     {
      "input": "2 1\na x 5\nb y 5\nb 3",
      "expected": "y: 15 (b)"
     },
     {
      "input": "3 3\na k 10\nb k 20\nc d 40\nb 1\na 2\nc 1",
      "expected": "d: 40 (c)\nk: 40 (b)"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что такое Key у группы после GroupBy?",
    "o": [
     "Номер группы",
     "Значение, общее для всей группы",
     "Первый элемент группы",
     "Количество элементов"
    ],
    "a": 1,
    "e": "Key — то, что вернула лямбда группировки для элементов этой группы."
   },
   {
    "q": "В каком порядке GroupBy возвращает группы?",
    "o": [
     "По алфавиту ключей",
     "По размеру группы",
     "В порядке первого появления ключа",
     "В случайном порядке"
    ],
    "a": 2,
    "e": "Если нужен другой порядок, добавьте OrderBy после группировки."
   },
   {
    "q": "Что Join сделает с клиентом, у которого нет ни одного заказа?",
    "o": [
     "Добавит его с нулём",
     "Добавит его с null",
     "Бросит исключение",
     "Не включит его в ответ"
    ],
    "a": 3,
    "e": "Join — внутреннее соединение: остаются только найденные пары."
   },
   {
    "q": "Какой метод сохранит клиентов без заказов?",
    "o": [
     "Join",
     "GroupJoin",
     "Zip",
     "Intersect"
    ],
    "a": 1,
    "e": "GroupJoin даёт каждому клиенту список заказов, возможно пустой."
   },
   {
    "q": "Чем SelectMany отличается от Select?",
    "o": [
     "Он умеет сортировать",
     "Он выполняется сразу",
     "Он разворачивает вложенные списки",
     "Он удаляет повторы"
    ],
    "a": 2,
    "e": "Из нескольких вложенных последовательностей получается одна плоская."
   },
   {
    "q": "Что вернёт [1, 2, 3].Aggregate((a, x) => a * 10 + x)?",
    "o": [
     "6",
     "321",
     "123",
     "60"
    ],
    "a": 2,
    "e": "Накопление: 1, затем 12, затем 123."
   },
   {
    "q": "Длины последовательностей 5 и 3. Сколько пар вернёт Zip?",
    "o": [
     "5",
     "3",
     "8",
     "15"
    ],
    "a": 1,
    "e": "Zip останавливается, когда закончилась более короткая."
   },
   {
    "q": "Что будет, если в ToDictionary встретятся одинаковые ключи?",
    "o": [
     "Останется последнее значение",
     "Останется первое значение",
     "Исключение ArgumentException",
     "Значения сложатся"
    ],
    "a": 2,
    "e": "Ключи словаря уникальны. При повторах нужен ToLookup или GroupBy."
   },
   {
    "q": "Чем Union отличается от Concat?",
    "o": [
     "Union работает только с числами",
     "Union возвращает общие элементы",
     "Union сортирует результат",
     "Union убирает повторы"
    ],
    "a": 3,
    "e": "Concat просто склеивает последовательности, Union оставляет каждый элемент один раз."
   },
   {
    "q": "Список заказов и список клиентов велики. Как быстрее найти имя клиента для каждого заказа?",
    "o": [
     "Вызывать clients.First для каждого заказа",
     "Один раз построить словарь клиентов",
     "Отсортировать клиентов перед каждым поиском",
     "Вызывать clients.Where и Single"
    ],
    "a": 1,
    "e": "Поиск в словаре не зависит от размера, а First каждый раз просматривает список."
   }
  ]
 },
 {
  "id": "cs-4-5",
  "body": "## Классы, которые просто хранят данные\nМногим программам нужны маленькие типы: точка, адрес, строка заказа. У них нет сложного поведения, они только держат значения. С обычным классом приходится писать много одинакового кода: свойства, конструктор, сравнение, печать. Для таких случаев в C# есть **record** — запись.\n\n## record\nВся запись помещается в одну строку:\n```csharp\nvar p = new Product(\"Чай\", 250);\nConsole.WriteLine(p.Name);  // Чай\nConsole.WriteLine(p);       // Product { Name = Чай, Price = 250 }\n\nrecord Product(string Name, int Price);\n```\nИз этой строки компилятор сам создал:\n- конструктор с двумя параметрами;\n- свойства `Name` и `Price`, которые нельзя изменить после создания (`init`);\n- понятный `ToString`;\n- сравнение по значению;\n- метод для деконструкции.\n\nО каждом пункте поговорим подробнее. Параметры в скобках называют **позиционными**, по традиции их пишут с большой буквы, ведь они становятся свойствами.\n\nК записи можно добавить тело — свои свойства и методы:\n```csharp\nvar box = new Box(2, 3);\nConsole.WriteLine(box.Area);     // 6\nConsole.WriteLine(box.IsSquare()); // False\n\nrecord Box(int Width, int Height)\n{\n    public int Area => Width * Height;\n    public bool IsSquare() => Width == Height;\n}\n```\n\n### record class и record struct\nПросто `record` — это ссылочный тип, как класс. Полная запись — `record class`. Есть и `record struct`, значимый тип. У него позиционные свойства по умолчанию **изменяемые**, поэтому обычно пишут `readonly record struct`:\n```csharp\nvar a = new Point(1, 2);\nConsole.WriteLine(a); // Point { X = 1, Y = 2 }\n\nreadonly record struct Point(int X, int Y);\n```\nБерите `record` для обычных данных, а `readonly record struct` — для маленьких, вроде координат.\n\nЗаписи умеют наследоваться, но только от записей: `record Student(string Name, int Year) : Person(Name);`.\n\n## with: копия с изменением\nСвойства записи нельзя поменять. Это полезно: объект не испортят в другом месте программы. А если цена изменилась? Делают новую запись на основе старой. Слово `with` копирует всё и меняет только указанное:\n```csharp\nvar tea = new Product(\"Чай\", 250);\nvar sale = tea with { Price = 200 };\nConsole.WriteLine(sale); // Product { Name = Чай, Price = 200 }\nConsole.WriteLine(tea);  // Product { Name = Чай, Price = 250 }\n\nrecord Product(string Name, int Price);\n```\nИсходный объект остался прежним. Можно менять сразу несколько свойств через запятую.\n\n> Копия неглубокая. Если в записи лежит список, обе записи будут смотреть на один и тот же список. Добавление элемента через одну увидят обе.\n\n## Сравнение по значению\nДва объекта класса равны, только если это один и тот же объект. Две записи равны, если равны **все их свойства**:\n```csharp\nvar a = new City(\"Омск\", 1716);\nvar b = new City(\"Омск\", 1716);\nConsole.WriteLine(a == b);                // True\nConsole.WriteLine(ReferenceEquals(a, b)); // False\n\nHashSet<City> set = [a, b];\nConsole.WriteLine(set.Count); // 1\n\nrecord City(string Name, int Year);\n```\nОбъекты разные, но содержимое одинаковое, поэтому `==` даёт `True`. Записи удобно использовать как ключи словаря и элементы множества, с ними правильно работает `Distinct`.\n\nСписки внутри записи сравниваются как обычно, по ссылке. Две записи с одинаковыми, но разными списками **не равны**.\n\n## Деконструкция\nЗапись легко разобрать на части:\n```csharp\nvar (name, price) = new Product(\"Сыр\", 700);\nConsole.WriteLine($\"{name} стоит {price}\"); // Сыр стоит 700\n\nvar (_, onlyPrice) = new Product(\"Хлеб\", 60);\nConsole.WriteLine(onlyPrice); // 60\n\nrecord Product(string Name, int Price);\n```\nЗнак `_` означает «это значение не нужно». Порядок переменных — как в объявлении записи.\n\nОбычному классу деконструкцию добавляют сами: пишут метод `Deconstruct` с параметрами `out`.\n```csharp\nvar (h, m) = new Clock { Total = 135 };\nConsole.WriteLine(h + \":\" + m); // 2:15\n\nclass Clock\n{\n    public int Total { get; set; }\n    public void Deconstruct(out int hours, out int minutes)\n    {\n        hours = Total / 60;\n        minutes = Total % 60;\n    }\n}\n```\n\n## Сопоставление с образцом\nВы уже встречали `is` и выражение `switch`. Их настоящая сила — **образцы** (patterns): описания того, как должно выглядеть значение. Подошло — условие выполнено, и нужные части сразу лежат в переменных.\n\n### Образцы типов\nПроверяем тип и тут же получаем переменную этого типа:\n```csharp\nobject[] items = [5, \"пять\", true, 2.5];\nforeach (object x in items)\n{\n    string text = x switch\n    {\n        int n => $\"целое, вдвое больше: {n * 2}\",\n        string s => $\"строка из {s.Length} букв\",\n        bool => \"логическое значение\",\n        _ => \"что-то другое\"\n    };\n    Console.WriteLine(text);\n}\n// целое, вдвое больше: 10\n// строка из 4 букв\n// логическое значение\n// что-то другое\n```\nВетки проверяются сверху вниз, срабатывает первая подходящая. Знак `_` ловит всё остальное. Если ни одна ветка не подошла, будет `SwitchExpressionException`.\n\n### Образцы свойств\nВ фигурных скобках перечисляют, какими должны быть свойства:\n```csharp\nvar order = new Order(\"Анна\", 1500, new Address(\"Омск\"));\n\nif (order is { Sum: > 1000, Address.City: \"Омск\" })\n    Console.WriteLine(\"Бесплатная доставка\"); // Бесплатная доставка\n\nif (order is { Client: var who })\n    Console.WriteLine(who); // Анна\n\nrecord Address(string City);\nrecord Order(string Client, int Sum, Address Address);\n```\nПроверяются сразу несколько условий, а `var who` кладёт свойство в переменную. Если `order` равен `null`, образец не подойдёт, и ошибки не будет. Поэтому `x is { }` означает «не null»; понятнее писать `x is not null`.\n\nДля записей есть **позиционный** образец — по порядку частей:\n```csharp\nConsole.WriteLine(Where(new Point(0, 0))); // начало\nConsole.WriteLine(Where(new Point(0, 7))); // ось Y, 7\nConsole.WriteLine(Where(new Point(3, 4))); // точка\n\nstring Where(Point p) => p switch\n{\n    (0, 0) => \"начало\",\n    (0, var y) => $\"ось Y, {y}\",\n    (var x, 0) => $\"ось X, {x}\",\n    _ => \"точка\"\n};\n\nrecord Point(int X, int Y);\n```\nТак же можно сопоставлять кортеж из нескольких переменных: `(a, b) switch { ... }`.\n\n### Реляционные образцы\nЗнаки `<`, `>`, `<=`, `>=` сравнивают с константой. Их соединяют словами `and`, `or`, `not`:\n```csharp\nConsole.WriteLine(Grade(95)); // отлично\nConsole.WriteLine(Grade(70)); // хорошо\nConsole.WriteLine(Grade(-5)); // ошибка\n\nstring Grade(int points) => points switch\n{\n    < 0 or > 100 => \"ошибка\",\n    >= 90 => \"отлично\",\n    >= 60 and < 90 => \"хорошо\",\n    _ => \"пересдача\"\n};\n```\nУдобно и в обычном условии: `if (c is >= 'a' and <= 'z')` читается как диапазон. Справа могут стоять только константы, не переменные.\n\nЕсли нужна проверка с переменной, добавляют `when`:\n```csharp\nint limit = 50;\nstring text = 70 switch\n{\n    var x when x > limit => \"больше предела\",\n    _ => \"в пределах\"\n};\nConsole.WriteLine(text); // больше предела\n```\n\n### Образцы списков\nКвадратные скобки описывают массив или список по элементам:\n```csharp\nConsole.WriteLine(Describe([]));           // пусто\nConsole.WriteLine(Describe([7]));          // один: 7\nConsole.WriteLine(Describe([1, 2, 3, 9])); // от 1 до 9\nConsole.WriteLine(Describe([0, 5]));       // начинается с нуля\n\nstring Describe(int[] a) => a switch\n{\n    [] => \"пусто\",\n    [var one] => $\"один: {one}\",\n    [0, ..] => \"начинается с нуля\",\n    [var first, .., var last] => $\"от {first} до {last}\"\n};\n```\nДве точки `..` означают «сколько угодно элементов». Их можно сохранить: `[var head, .. var tail]`. Это удобно для разбора команд:\n```csharp\nRun(\"add чай 3\");  // добавить чай: 3\nRun(\"list\");       // показать всё\nRun(\"say привет всем\"); // сказать: привет всем\n\nvoid Run(string line)\n{\n    string text = line.Split(' ') switch\n    {\n        [\"list\"] => \"показать всё\",\n        [\"add\", var name, var count] => $\"добавить {name}: {count}\",\n        [\"say\", .. var words] => \"сказать: \" + string.Join(\" \", words),\n        _ => \"неизвестная команда\"\n    };\n    Console.WriteLine(text);\n}\n```\nСравните с цепочкой `if (p.Length == 3 && p[0] == \"add\")`: образец и короче, и не даёт выйти за границы массива.\n\n## Типичные ошибки\n- Писать общую ветку выше частной: `>= 60` перед `>= 90`. Компилятор сообщит, что нижняя ветка недостижима, или логика окажется неверной.\n- Ставить `is` с переменной: `x is limit` не скомпилируется, нужна константа.\n- Ждать, что `tea with { ... }` изменит `tea`. Результат нужно сохранить.\n- Надеяться на сравнение списков внутри записей.\n\n## Итоги\n- `record` за одну строку даёт свойства, `ToString`, сравнение и деконструкцию.\n- `with` создаёт изменённую копию.\n- Записи равны, если равны их свойства.\n- Образцы проверяют тип, свойства, диапазоны и состав списка.\n- `and`, `or`, `not` соединяют образцы, `when` добавляет условие.\n- Ветки `switch` проверяются сверху вниз.",
  "tasks": [
   {
    "q": "Объявите запись «Book» с названием, автором и годом. Создайте книгу и напечатайте её: ToString записи сам сделает нужный вид.\n\n\nВходные данные:\nТри строки: название, автор, год (целое число).\n\n\nВыходные данные:\nОдна строка вида «Book { Title = …, Author = …, Year = … }».",
    "lang": "csharp",
    "starter": "string title = Console.ReadLine()!;\nstring author = Console.ReadLine()!;\nint year = int.Parse(Console.ReadLine()!);\n// создайте и напечатайте книгу\n\n// record Book(...);",
    "solution": "string title = Console.ReadLine()!;\nstring author = Console.ReadLine()!;\nint year = int.Parse(Console.ReadLine()!);\nConsole.WriteLine(new Book(title, author, year));\n\nrecord Book(string Title, string Author, int Year);",
    "method": "Имена в выводе берутся из имён параметров записи, поэтому важно назвать их Title, Author и Year и в таком порядке. Само объявление стоит после основного кода.",
    "tests": [
     {
      "input": "Муму\nТургенев\n1854",
      "expected": "Book { Title = Муму, Author = Тургенев, Year = 1854 }"
     },
     {
      "input": "Dune\nHerbert\n1965",
      "expected": "Book { Title = Dune, Author = Herbert, Year = 1965 }"
     },
     {
      "input": "Мёртвые души\nГоголь\n1842",
      "expected": "Book { Title = Мёртвые души, Author = Гоголь, Year = 1842 }"
     }
    ]
   },
   {
    "q": "Игрок описан записью «Player(string Name, int Level, int Coins)». Сделайте через with новую запись: уровень на 1 больше, монет на 100 больше. Напечатайте сначала нового игрока, потом исходного.\n\n\nВходные данные:\nОдна строка: имя (одно слово), уровень и монеты (целые от 0 до 1000) через пробел.\n\n\nВыходные данные:\nДве строки: новая запись и исходная запись в стандартном виде.",
    "lang": "csharp",
    "starter": "string[] p = Console.ReadLine()!.Split(' ');\nvar player = new Player(p[0], int.Parse(p[1]), int.Parse(p[2]));\n\nrecord Player(string Name, int Level, int Coins);",
    "solution": "string[] p = Console.ReadLine()!.Split(' ');\nvar player = new Player(p[0], int.Parse(p[1]), int.Parse(p[2]));\nvar next = player with { Level = player.Level + 1, Coins = player.Coins + 100 };\nConsole.WriteLine(next);\nConsole.WriteLine(player);\n\nrecord Player(string Name, int Level, int Coins);",
    "method": "Внутри with доступны свойства исходной записи через её имя. Исходный игрок не меняется: его свойства нельзя изменить после создания.",
    "tests": [
     {
      "input": "Анна 3 50",
      "expected": "Player { Name = Анна, Level = 4, Coins = 150 }\nPlayer { Name = Анна, Level = 3, Coins = 50 }"
     },
     {
      "input": "Max 0 0",
      "expected": "Player { Name = Max, Level = 1, Coins = 100 }\nPlayer { Name = Max, Level = 0, Coins = 0 }"
     },
     {
      "input": "Ян 99 1000",
      "expected": "Player { Name = Ян, Level = 100, Coins = 1100 }\nPlayer { Name = Ян, Level = 99, Coins = 1000 }"
     }
    ]
   },
   {
    "q": "Робот ходит по клеткам из точки (0, 0). Сколько разных клеток он посетил, считая начальную? Храните клетки в HashSet с записью «Cell(int X, int Y)».\n\n\nВходные данные:\nОдна строка из букв U, D, L, R (от 1 до 1000 знаков): U увеличивает Y на 1, D уменьшает Y, R увеличивает X, L уменьшает X.\n\n\nВыходные данные:\nДве строки: количество разных клеток; последняя клетка в виде «x y».",
    "lang": "csharp",
    "starter": "",
    "solution": "string moves = Console.ReadLine()!;\nvar cell = new Cell(0, 0);\nHashSet<Cell> seen = [cell];\nforeach (char c in moves)\n{\n    cell = c switch\n    {\n        'U' => cell with { Y = cell.Y + 1 },\n        'D' => cell with { Y = cell.Y - 1 },\n        'L' => cell with { X = cell.X - 1 },\n        _ => cell with { X = cell.X + 1 }\n    };\n    seen.Add(cell);\n}\nConsole.WriteLine(seen.Count);\nConsole.WriteLine($\"{cell.X} {cell.Y}\");\n\nreadonly record struct Cell(int X, int Y);",
    "method": "Записи сравниваются по значению, поэтому вторая клетка с теми же координатами в множество не попадёт. С обычным классом каждая новая клетка считалась бы другой. Маленькую пару чисел удобно сделать readonly record struct.",
    "tests": [
     {
      "input": "URDL",
      "expected": "4\n0 0"
     },
     {
      "input": "UUU",
      "expected": "4\n0 3"
     },
     {
      "input": "LRLR",
      "expected": "2\n0 0"
     }
    ]
   },
   {
    "q": "Определите вид значения. Преобразуйте введённый текст: целое число станет int, дробное — double, слова true и false — bool, остальное останется строкой. Затем опишите значение через switch с образцами типов.\n\n\nВходные данные:\nВ первой строке количество значений n (от 1 до 20). В следующих n строках — по одному значению (непустая строка). Дробные числа записаны с точкой.\n\n\nВыходные данные:\nНа каждое значение строка: «int: удвоенное число», «double: половина числа» с двумя знаками после точки, «bool: противоположное значение» (True или False) или «string: длина».",
    "lang": "csharp",
    "starter": "using System.Globalization;\n\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    object value = Convert(Console.ReadLine()!);\n    // напечатайте описание через value switch\n}\n\nobject Convert(string s)\n{\n    if (int.TryParse(s, out int a)) return a;\n    if (double.TryParse(s, CultureInfo.InvariantCulture, out double d)) return d;\n    if (bool.TryParse(s, out bool b)) return b;\n    return s;\n}",
    "solution": "using System.Globalization;\n\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    object value = Convert(Console.ReadLine()!);\n    Console.WriteLine(value switch\n    {\n        int a => $\"int: {a * 2}\",\n        double d => $\"double: {d / 2:F2}\",\n        bool b => $\"bool: {!b}\",\n        string s => $\"string: {s.Length}\",\n        _ => \"неизвестно\"\n    });\n}\n\nobject Convert(string s)\n{\n    if (int.TryParse(s, out int a)) return a;\n    if (double.TryParse(s, CultureInfo.InvariantCulture, out double d)) return d;\n    if (bool.TryParse(s, out bool b)) return b;\n    return s;\n}",
    "method": "Переменная типа object может хранить что угодно. Образец типа проверяет, что внутри, и сразу даёт переменную нужного типа, поэтому приведение писать не нужно. CultureInfo.InvariantCulture означает «дробная часть отделена точкой» на любом компьютере.",
    "tests": [
     {
      "input": "4\n21\n2.5\ntrue\nкот",
      "expected": "int: 42\ndouble: 1.25\nbool: False\nstring: 3"
     },
     {
      "input": "1\n-7",
      "expected": "int: -14"
     },
     {
      "input": "2\nfalse\nhello world",
      "expected": "bool: True\nstring: 11"
     }
    ]
   },
   {
    "q": "Определите, сколько стоит билет, с помощью реляционных образцов. До 6 лет (не включая 6) — бесплатно, с 6 до 17 включительно — 200, с 18 до 64 — 400, с 65 — 150. Возраст меньше 0 или больше 120 — ошибка.\n\n\nВходные данные:\nОдна строка — от 1 до 20 целых чисел через пробел, возрасты посетителей.\n\n\nВыходные данные:\nНа каждый возраст строка: «бесплатно», число рублей или «ошибка». В последней строке «Итого: s» — сумма билетов.",
    "lang": "csharp",
    "starter": "int[] ages = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\n// int? Price(int age) => age switch { ... };  null — ошибка",
    "solution": "int[] ages = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint total = 0;\nforeach (int age in ages)\n{\n    int? price = Price(age);\n    total += price ?? 0;\n    Console.WriteLine(price switch\n    {\n        null => \"ошибка\",\n        0 => \"бесплатно\",\n        _ => price.ToString()\n    });\n}\nConsole.WriteLine($\"Итого: {total}\");\n\nint? Price(int age) => age switch\n{\n    < 0 or > 120 => null,\n    < 6 => 0,\n    < 18 => 200,\n    < 65 => 400,\n    _ => 150\n};",
    "method": "Ветки идут сверху вниз, поэтому в ветке < 18 уже известно, что возраст не меньше 6, и второй границы писать не нужно. Ошибку обозначаем null: ноль занят бесплатным билетом.",
    "tests": [
     {
      "input": "5 6 30",
      "expected": "бесплатно\n200\n400\nИтого: 600"
     },
     {
      "input": "-1 121 120",
      "expected": "ошибка\nошибка\n150\nИтого: 150"
     },
     {
      "input": "17 18 64 65",
      "expected": "200\n400\n400\n150\nИтого: 1150"
     }
    ]
   },
   {
    "q": "Вычислите площади фигур. Сделайте общую запись «Shape» и три её наследницы: «Circle(double R)», «Rect(double W, double H)», «Square(double A)». Площадь считает один метод с выражением switch.\n\n\nВходные данные:\nВ первой строке число фигур n (от 1 до 20). В следующих n строках: «circle r», «rect w h» или «square a». Размеры — целые от 0 до 100.\n\n\nВыходные данные:\nНа каждую фигуру площадь с двумя знаками после точки. Если какой-нибудь размер равен 0, вместо площади выводится «пустая фигура».",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\n\nabstract record Shape;\nrecord Circle(double R) : Shape;\nrecord Rect(double W, double H) : Shape;\nrecord Square(double A) : Shape;",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    Shape shape = p switch\n    {\n        [\"circle\", var r] => new Circle(int.Parse(r)),\n        [\"rect\", var w, var h] => new Rect(int.Parse(w), int.Parse(h)),\n        _ => new Square(int.Parse(p[1]))\n    };\n    Console.WriteLine(Area(shape) is > 0 and var area ? $\"{area:F2}\" : \"пустая фигура\");\n}\n\ndouble Area(Shape shape) => shape switch\n{\n    Circle { R: var r } => Math.PI * r * r,\n    Rect(var w, var h) => w * h,\n    Square s => s.A * s.A,\n    _ => throw new ArgumentException(\"Неизвестная фигура\")\n};\n\nabstract record Shape;\nrecord Circle(double R) : Shape;\nrecord Rect(double W, double H) : Shape;\nrecord Square(double A) : Shape;",
    "method": "Здесь три способа достать размеры: образец свойства, позиционный образец и образец типа. Любой из них подойдёт. Образец «> 0 and var area» одновременно проверяет площадь и сохраняет её: площадь равна нулю, только если нулевой хотя бы один размер.",
    "tests": [
     {
      "input": "3\ncircle 1\nrect 2 3\nsquare 4",
      "expected": "3.14\n6.00\n16.00"
     },
     {
      "input": "2\nrect 0 5\ncircle 0",
      "expected": "пустая фигура\nпустая фигура"
     },
     {
      "input": "1\ncircle 10",
      "expected": "314.16"
     }
    ]
   },
   {
    "q": "Разберите команды умного дома через образцы списков. Команды: «light on» и «light off»; «temp t», где t — целое от 10 до 30; «say …» с любым числом слов (не меньше одного); «stop» — закончить, дальше команды не выполняются.\n\n\nВходные данные:\nВ первой строке число команд n (от 1 до 30). В следующих n строках — команды, слова разделены одним пробелом.\n\n\nВыходные данные:\n«Свет включён», «Свет выключен», «Температура t», «Говорю: слова» или «Стоп». Для любой другой команды (в том числе с неподходящей температурой) — «Не понимаю».",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string answer = Console.ReadLine()!.Split(' ') switch\n    {\n        [\"light\", \"on\"] => \"Свет включён\",\n        [\"light\", \"off\"] => \"Свет выключен\",\n        [\"temp\", var t] when int.TryParse(t, out int v) && v is >= 10 and <= 30 => $\"Температура {v}\",\n        [\"say\", .. var words] when words.Length > 0 => \"Говорю: \" + string.Join(\" \", words),\n        [\"stop\"] => \"Стоп\",\n        _ => \"Не понимаю\"\n    };\n    Console.WriteLine(answer);\n    if (answer == \"Стоп\") break;\n}",
    "method": "Образец списка проверяет сразу и количество слов, и сами слова. Условие when нужно для температуры: превратить текст в число образец не умеет. В команде say две точки собирают все слова в массив words, а when требует хотя бы одно.",
    "tests": [
     {
      "input": "3\nlight on\ntemp 22\nsay добрый вечер",
      "expected": "Свет включён\nТемпература 22\nГоворю: добрый вечер"
     },
     {
      "input": "4\ntemp 50\nsay\nstop\nlight on",
      "expected": "Не понимаю\nНе понимаю\nСтоп"
     },
     {
      "input": "3\nlight off\nlight\ntemp жарко",
      "expected": "Свет выключен\nНе понимаю\nНе понимаю"
     }
    ]
   },
   {
    "q": "Две заявки считаются одинаковыми, если совпадают клиент и товар, а регистр букв в имени клиента не важен. Опишите заявку записью «Request(string Client, string Item)» и уберите повторы. Исходное написание имени печатать не нужно: имя выводится маленькими буквами.\n\n\nВходные данные:\nВ первой строке число заявок n (от 1 до 50). В следующих n строках — имя клиента и товар (по одному слову) через пробел.\n\n\nВыходные данные:\nРазные заявки по одной в строке в виде «клиент -> товар», в порядке первого появления. В последней строке «Повторов: k».",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nList<Request> all = [];\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    all.Add(new Request(p[0].ToLower(), p[1]));\n}\nList<Request> unique = all.Distinct().ToList();\nforeach (var (client, item) in unique)\n    Console.WriteLine($\"{client} -> {item}\");\nConsole.WriteLine($\"Повторов: {all.Count - unique.Count}\");\n\nrecord Request(string Client, string Item);",
    "method": "Имя приводим к одному виду ещё до создания записи, тогда встроенное сравнение записей работает само, и Distinct находит повторы. В foreach запись сразу разбирается на две переменные.",
    "tests": [
     {
      "input": "3\nАнна стол\nАННА стол\nОлег стол",
      "expected": "анна -> стол\nолег -> стол\nПовторов: 1"
     },
     {
      "input": "1\nMax pc",
      "expected": "max -> pc\nПовторов: 0"
     },
     {
      "input": "4\na x\nA X\na x\nA x",
      "expected": "a -> x\na -> X\nПовторов: 2"
     }
    ]
   },
   {
    "q": "Смоделируйте состояния заказа. Состояния: New, Paid, Sent, Done, Cancelled. Переходы: pay — из New в Paid; send — из Paid в Sent; finish — из Sent в Done; cancel — из New или Paid в Cancelled. Напишите переходы одним switch по кортежу (состояние, команда).\n\n\nВходные данные:\nОдна строка — от 1 до 20 команд через пробел: pay, send, finish, cancel.\n\n\nВыходные данные:\nНа каждую команду строка: новое состояние или «Нельзя: команда» — тогда состояние не меняется. В последней строке «Итог: состояние».",
    "lang": "csharp",
    "starter": "string[] commands = Console.ReadLine()!.Split(' ');\nState state = State.New;\n\nenum State { New, Paid, Sent, Done, Cancelled }",
    "solution": "string[] commands = Console.ReadLine()!.Split(' ');\nState state = State.New;\nforeach (string command in commands)\n{\n    State? next = (state, command) switch\n    {\n        (State.New, \"pay\") => State.Paid,\n        (State.Paid, \"send\") => State.Sent,\n        (State.Sent, \"finish\") => State.Done,\n        (State.New or State.Paid, \"cancel\") => State.Cancelled,\n        _ => null\n    };\n    if (next is State s)\n    {\n        state = s;\n        Console.WriteLine(state);\n    }\n    else Console.WriteLine($\"Нельзя: {command}\");\n}\nConsole.WriteLine($\"Итог: {state}\");\n\nenum State { New, Paid, Sent, Done, Cancelled }",
    "method": "Все правила видны в одной таблице, забыть вложенный if невозможно. Слово or объединяет два исходных состояния. Образец «next is State s» одновременно проверяет, что значение не null, и достаёт его.",
    "tests": [
     {
      "input": "pay send finish",
      "expected": "Paid\nSent\nDone\nИтог: Done"
     },
     {
      "input": "send pay cancel pay",
      "expected": "Нельзя: send\nPaid\nCancelled\nНельзя: pay\nИтог: Cancelled"
     },
     {
      "input": "pay send cancel",
      "expected": "Paid\nSent\nНельзя: cancel\nИтог: Sent"
     }
    ]
   },
   {
    "q": "Вычислите выражение, которое хранится деревом записей: «Num(int Value)», «Add(Expr Left, Expr Right)», «Mul(Expr Left, Expr Right)». Перед вычислением упростите его: умножение на 1 заменяется другим множителем, умножение на 0 — нулём, прибавление 0 — другим слагаемым.\n\n\nВходные данные:\nОдна строка — выражение в обратной записи через пробел: целые числа (от 0 до 100) и знаки + и *. Знак берёт два последних значения и заменяет их результатом. Например, «2 3 + 4 *» означает (2 + 3) * 4. Запись всегда правильная.\n\n\nВыходные данные:\nДве строки: упрощённое выражение (число печатается как есть, сумма и произведение — в скобках, например «((2 + 3) * 4)») и его значение.",
    "lang": "csharp",
    "starter": "string[] tokens = Console.ReadLine()!.Split(' ');\nList<Expr> stack = [];\n// постройте дерево, упростите, напечатайте\n\nabstract record Expr;\nrecord Num(int Value) : Expr;\nrecord Add(Expr Left, Expr Right) : Expr;\nrecord Mul(Expr Left, Expr Right) : Expr;",
    "solution": "string[] tokens = Console.ReadLine()!.Split(' ');\nList<Expr> stack = [];\nforeach (string t in tokens)\n{\n    if (t is \"+\" or \"*\")\n    {\n        Expr right = stack[^1], left = stack[^2];\n        stack.RemoveRange(stack.Count - 2, 2);\n        stack.Add(t == \"+\" ? new Add(left, right) : new Mul(left, right));\n    }\n    else stack.Add(new Num(int.Parse(t)));\n}\nExpr result = Simplify(stack[0]);\nConsole.WriteLine(Show(result));\nConsole.WriteLine(Eval(result));\n\nExpr Simplify(Expr e) => e switch\n{\n    Add(var l, var r) => (Simplify(l), Simplify(r)) switch\n    {\n        (Num(0), var x) => x,\n        (var x, Num(0)) => x,\n        (var x, var y) => new Add(x, y)\n    },\n    Mul(var l, var r) => (Simplify(l), Simplify(r)) switch\n    {\n        (Num(0), _) or (_, Num(0)) => new Num(0),\n        (Num(1), var x) => x,\n        (var x, Num(1)) => x,\n        (var x, var y) => new Mul(x, y)\n    },\n    _ => e\n};\n\nstring Show(Expr e) => e switch\n{\n    Num(var v) => v.ToString(),\n    Add(var l, var r) => $\"({Show(l)} + {Show(r)})\",\n    Mul(var l, var r) => $\"({Show(l)} * {Show(r)})\",\n    _ => \"?\"\n};\n\nlong Eval(Expr e) => e switch\n{\n    Num(var v) => v,\n    Add(var l, var r) => Eval(l) + Eval(r),\n    Mul(var l, var r) => Eval(l) * Eval(r),\n    _ => 0\n};\n\nabstract record Expr;\nrecord Num(int Value) : Expr;\nrecord Add(Expr Left, Expr Right) : Expr;\nrecord Mul(Expr Left, Expr Right) : Expr;",
    "method": "Каждый метод — рекурсивный switch по виду узла. Сначала упрощаем обе части, потом смотрим на пару результатов. Вложенный образец Num(0) проверяет и тип, и значение сразу. Так устроены настоящие компиляторы и калькуляторы.",
    "tests": [
     {
      "input": "2 3 + 4 *",
      "expected": "((2 + 3) * 4)\n20"
     },
     {
      "input": "5 1 * 0 +",
      "expected": "5\n5"
     },
     {
      "input": "7 8 + 0 * 9 1 * +",
      "expected": "9\n9"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что record создаёт автоматически?",
    "o": [
     "Свойства, сравнение, ToString",
     "Только конструктор",
     "Базу данных объектов",
     "Изменяемые поля и события"
    ],
    "a": 0,
    "e": "Ещё запись получает деконструкцию и поддержку with."
   },
   {
    "q": "Что делает выражение tea with { Price = 200 }?",
    "o": [
     "Создаёт копию с новой ценой",
     "Меняет цену у tea",
     "Сравнивает цену с 200",
     "Удаляет остальные свойства"
    ],
    "a": 0,
    "e": "Исходная запись остаётся прежней."
   },
   {
    "q": "Две записи одного типа с одинаковыми свойствами. Что вернёт ==?",
    "o": [
     "False",
     "Ошибку компиляции",
     "Зависит от порядка создания",
     "True"
    ],
    "a": 3,
    "e": "Записи сравниваются по значению, а не по ссылке."
   },
   {
    "q": "Какой образец проверяет, что число от 1 до 10 включительно?",
    "o": [
     "x is 1..10",
     "x is > 1 or < 10",
     "x is >= 1 and <= 10",
     "x is >= 1, <= 10"
    ],
    "a": 2,
    "e": "Реляционные образцы соединяются словом and."
   },
   {
    "q": "Какой массив подходит под образец [1, .., 5]?",
    "o": [
     "Только [1, 5]",
     "Любой, где первый 1, последний 5",
     "Любой, где есть числа 1 и 5",
     "Только из пяти элементов"
    ],
    "a": 1,
    "e": "Две точки означают любое число элементов, в том числе ноль."
   },
   {
    "q": "Что будет с условием order is { Sum: > 100 }, если order равен null?",
    "o": [
     "False",
     "NullReferenceException",
     "True",
     "Ошибка компиляции"
    ],
    "a": 0,
    "e": "Образец свойств сначала проверяет, что значение не null."
   },
   {
    "q": "В каком порядке проверяются ветки выражения switch?",
    "o": [
     "Сверху вниз до первой подходящей",
     "Снизу вверх",
     "Все сразу, берётся последняя",
     "В порядке алфавита"
    ],
    "a": 0,
    "e": "Поэтому частные случаи ставят выше общих."
   },
   {
    "q": "Что означает _ в последней ветке switch?",
    "o": [
     "Любое другое значение",
     "Пустую строку",
     "Значение null",
     "Ошибку"
    ],
    "a": 0,
    "e": "Это образец, который подходит всегда."
   },
   {
    "q": "Чем readonly record struct отличается от record?",
    "o": [
     "Не умеет сравниваться",
     "Нельзя печатать",
     "Нельзя добавить методы",
     "Это значимый тип"
    ],
    "a": 3,
    "e": "record — ссылочный тип, record struct хранит данные прямо в переменной."
   },
   {
    "q": "Запись содержит список, её скопировали через with. Что со списком?",
    "o": [
     "Он общий для обеих записей",
     "Он скопирован полностью",
     "Он стал пустым",
     "Он стал доступен только для чтения"
    ],
    "a": 0,
    "e": "Копирование неглубокое: копируется ссылка на список."
   }
  ]
 }
]);
