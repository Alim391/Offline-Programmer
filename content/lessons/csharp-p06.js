addLessons("csharp", [
 {
  "id": "cs-4-6",
  "body": "## Свои последовательности и своё удобство\nВ уроках о LINQ запросы работали «по требованию»: элемент вычислялся, только когда его просили. Сейчас вы научитесь создавать такие последовательности сами. А затем — добавлять новые методы чужим типам и делать свои классы такими же удобными, как встроенные: с квадратными скобками и знаком `+`.\n\n## yield return\nОбычный метод с `return` возвращает один ответ и заканчивается. Метод со словами `yield return` выдаёт значения **по одному**. Он возвращает `IEnumerable<T>`, и его результат перебирают в `foreach`:\n```csharp\nforeach (int x in Countdown(3))\n    Console.Write(x + \" \"); // 3 2 1 0\nConsole.WriteLine();\n\nIEnumerable<int> Countdown(int from)\n{\n    for (int i = from; i >= 0; i--)\n        yield return i;\n}\n```\nТакой метод называют **итератором**. Никакого списка он не создаёт. После каждого `yield return` метод «засыпает» и запоминает своё место. Когда `foreach` просит следующее значение, он просыпается и продолжает с той же строки.\n\nУбедимся, что выполнение действительно чередуется:\n```csharp\nforeach (string s in Steps())\n    Console.WriteLine(\"получили \" + s);\n// готовлю А\n// получили А\n// готовлю Б\n// получили Б\n\nIEnumerable<string> Steps()\n{\n    Console.WriteLine(\"готовлю А\");\n    yield return \"А\";\n    Console.WriteLine(\"готовлю Б\");\n    yield return \"Б\";\n}\n```\n\n### yield break\nЗакончить последовательность раньше времени помогает `yield break`:\n```csharp\nConsole.WriteLine(string.Join(\" \", UntilZero([4, 7, 0, 9]))); // 4 7\n\nIEnumerable<int> UntilZero(int[] source)\n{\n    foreach (int x in source)\n    {\n        if (x == 0) yield break;\n        yield return x;\n    }\n}\n```\nОбычный `return значение` в итераторе писать нельзя.\n\n## Ленивые последовательности\nВызов итератора **не запускает** его тело. Оно начнёт работать при первом чтении:\n```csharp\nvar items = Load();\nConsole.WriteLine(\"метод вызван\");\nint first = items.First();\nConsole.WriteLine(first);\n// метод вызван\n// читаю 1\n// 1\n\nIEnumerable<int> Load()\n{\n    for (int i = 1; i <= 1000; i++)\n    {\n        Console.WriteLine(\"читаю \" + i);\n        yield return i;\n    }\n}\n```\nИз тысячи элементов прочитан один: `First` больше не просил. Такой подход называют **ленивым**. Его выгоды:\n- память: огромный файл обрабатывают по строке, не загружая целиком;\n- скорость: лишнее не вычисляется;\n- удобство: методы соединяются в цепочку, как в LINQ.\n\nСобственный «`Where`» пишется в несколько строк — теперь вы знаете, как он устроен внутри:\n```csharp\nint[] a = [1, 8, 3, 6];\nConsole.WriteLine(string.Join(\" \", MyWhere(a, x => x > 2))); // 8 3 6\n\nIEnumerable<T> MyWhere<T>(IEnumerable<T> source, Func<T, bool> test)\n{\n    foreach (T x in source)\n        if (test(x)) yield return x;\n}\n```\n\n> Ленивость откладывает и проверки. Если итератор в начале проверяет аргумент и бросает исключение, оно появится не при вызове, а при первом чтении. Поэтому проверку выносят в обычный метод, который затем вызывает итератор.\n\nКак и запрос LINQ, итератор выполняется заново при каждом чтении. Нужен результат несколько раз — сохраните через `ToList()`.\n\n## Бесконечные последовательности\nРаз элементы вычисляются по одному, последовательность может не иметь конца:\n```csharp\nvar even = Naturals().Where(x => x % 2 == 0);\nConsole.WriteLine(string.Join(\" \", even.Take(4)));              // 2 4 6 8\nConsole.WriteLine(Naturals().First(x => x * x > 200));          // 15\nConsole.WriteLine(string.Join(\" \", Fibonacci().TakeWhile(x => x < 30))); // 1 1 2 3 5 8 13 21\n\nIEnumerable<int> Naturals()\n{\n    int n = 1;\n    while (true) yield return n++;\n}\n\nIEnumerable<long> Fibonacci()\n{\n    long a = 1, b = 1;\n    while (true)\n    {\n        yield return a;\n        (a, b) = (b, a + b);\n    }\n}\n```\nЦикл `while (true)` здесь не опасен, пока читатель умеет остановиться: через `Take`, `TakeWhile`, `First` или `break`. А вот `Count()`, `ToList()`, `OrderBy` попытаются дойти до конца и не вернутся никогда.\n\n## Методы расширения\nХочется писать `text.WordCount()`, но у `string` такого метода нет, и класс `string` нам не принадлежит. **Метод расширения** добавляет его снаружи. Это статический метод в статическом классе, у первого параметра стоит слово `this`:\n```csharp\nConsole.WriteLine(\"кот и пёс\".WordCount()); // 3\nConsole.WriteLine(7.IsBetween(5, 10));      // True\n\nstatic class Extensions\n{\n    public static int WordCount(this string s) =>\n        s.Split(' ', StringSplitOptions.RemoveEmptyEntries).Length;\n\n    public static bool IsBetween(this int x, int min, int max) =>\n        x >= min && x <= max;\n}\n```\nНа самом деле класс `string` не изменился. Компилятор видит `\"кот и пёс\".WordCount()` и превращает запись в обычный вызов `Extensions.WordCount(\"кот и пёс\")`. Отсюда правила:\n- закрытые (`private`) поля типа методу расширения недоступны;\n- если у типа есть свой метод с таким же именем и параметрами, победит он;\n- когда класс лежит в другом пространстве имён, нужен `using`.\n\nВесь LINQ сделан именно так: `Where`, `Select` и другие — методы расширения для `IEnumerable<T>`. Добавим свой, обобщённый:\n```csharp\nint[] a = [10, 20, 30, 40, 50];\nConsole.WriteLine(string.Join(\" \", a.EveryNth(2))); // 10 30 50\n\nstatic class SequenceExtensions\n{\n    public static IEnumerable<T> EveryNth<T>(this IEnumerable<T> source, int n)\n    {\n        int i = 0;\n        foreach (T x in source)\n            if (i++ % n == 0) yield return x;\n    }\n}\n```\n\n> Не добавляйте расширения ради мелочей: десятки методов у string засоряют подсказки редактора. Хорошее расширение полезно во многих местах программы.\n\n## Члены-расширения C# 14\nВ C# 14 появился новый вид записи — блок `extension`. В скобках указывают, что расширяем, а внутри пишут члены, как в обычном классе. Главное новшество: теперь можно добавлять **свойства**, а не только методы, и даже статические члены:\n```csharp\nConsole.WriteLine(\"шалаш\".IsPalindrome); // True\nConsole.WriteLine(\"шалаш\".Repeat(2));    // шалашшалаш\nConsole.WriteLine(int.Dozen);            // 12\n\nstatic class TextExtensions\n{\n    extension(string s)\n    {\n        public bool IsPalindrome => s.SequenceEqual(s.Reverse());\n        public string Repeat(int n) => string.Concat(Enumerable.Repeat(s, n));\n    }\n\n    extension(int)\n    {\n        public static int Dozen => 12;\n    }\n}\n```\n`IsPalindrome` вызывается без скобок, ведь это свойство. В блоке `extension(int)` имя переменной не указано: статическим членам объект не нужен.\n\nСтарая запись с `this` никуда не делась, обе работают одинаково. В проектах на старых версиях .NET вы встретите только её.\n\n## Индексаторы\nУ списка и словаря элемент берут квадратными скобками. **Индексатор** даёт такую возможность вашему классу. Он похож на свойство с именем `this` и параметром:\n```csharp\nvar week = new Schedule();\nweek[\"пн\"] = \"бассейн\";\nConsole.WriteLine(week[\"пн\"]); // бассейн\nConsole.WriteLine(week[\"вт\"]); // свободно\n\nclass Schedule\n{\n    private readonly Dictionary<string, string> plans = [];\n\n    public string this[string day]\n    {\n        get => plans.GetValueOrDefault(day, \"свободно\");\n        set => plans[day] = value;\n    }\n}\n```\nСлово `value` — то, что присваивают. Параметров может быть несколько: для доски удобно `board[row, column]`. Если писать в объект нельзя, оставьте только `get`.\n\nВ индексаторе можно проверять границы, считать обращения или менять формат хранения. Тот, кто им пользуется, этого не заметит.\n\n## Перегрузка операторов\nДля денег, дробей или векторов хочется писать `a + b`, а не `a.Add(b)`. Тип может сам объяснить, что означает знак. Это статический метод с именем `operator` и знаком:\n```csharp\nvar a = new Vector(1, 2);\nvar b = new Vector(3, 4);\nConsole.WriteLine(a + b);  // Vector { X = 4, Y = 6 }\nConsole.WriteLine(a * 10); // Vector { X = 10, Y = 20 }\nConsole.WriteLine(-a);     // Vector { X = -1, Y = -2 }\n\na += b;\nConsole.WriteLine(a); // Vector { X = 4, Y = 6 }\n\nreadonly record struct Vector(int X, int Y)\n{\n    public static Vector operator +(Vector l, Vector r) => new(l.X + r.X, l.Y + r.Y);\n    public static Vector operator *(Vector v, int k) => new(v.X * k, v.Y * k);\n    public static Vector operator -(Vector v) => new(-v.X, -v.Y);\n}\n```\nОператор `+=` получился бесплатно: он использует ваш `+`. Типы слева и справа могут быть разными, но порядок важен: `a * 10` мы описали, а `10 * a` — нет.\n\nОператоры сравнения объявляют только парами: `<` вместе с `>`, `<=` вместе с `>=`, `==` вместе с `!=`. Если меняете `==` у класса, переопределите `Equals` и `GetHashCode`. У записей это уже сделано.\n\n### Преобразование типов\nТем же словом `operator` описывают приведение. `implicit` — само, `explicit` — только с указанием типа в скобках:\n```csharp\nMeters m = 5;         // implicit\ndouble d = (double)m; // explicit\nConsole.WriteLine(m.Value + \" \" + d); // 5 5\n\nreadonly record struct Meters(double Value)\n{\n    public static implicit operator Meters(double v) => new(v);\n    public static explicit operator double(Meters m) => m.Value;\n}\n```\nНеявное преобразование делайте, только если оно не теряет данных и не удивит читателя.\n\n> Перегружайте операторы там, где смысл знака очевиден. Сложение двух векторов понятно всем, а user + order — загадка.\n\n## Итоги\n- `yield return` выдаёт значения по одному, `yield break` заканчивает.\n- Итератор ленивый: работает при чтении и только сколько нужно.\n- Бесконечную последовательность ограничивает читатель: `Take`, `First`.\n- Метод расширения — статический метод с `this` у первого параметра.\n- Блок `extension` из C# 14 добавляет ещё и свойства.\n- Индексатор `this[...]` даёт классу квадратные скобки.\n- `operator` задаёт смысл знаков для вашего типа.",
  "tasks": [
   {
    "q": "Напишите итератор «Range(int from, int to, int step)», который выдаёт числа от from до to включительно с заданным шагом. Обойдите его в foreach.\n\n\nВходные данные:\nТри целых числа через пробел: from и to (от -1000 до 1000, from не больше to) и шаг (от 1 до 100).\n\n\nВыходные данные:\nОдна строка — числа через пробел.",
    "lang": "csharp",
    "starter": "int[] p = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nConsole.WriteLine(string.Join(\" \", Range(p[0], p[1], p[2])));\n\nIEnumerable<int> Range(int from, int to, int step)\n{\n    yield return from; // нужен цикл\n}",
    "solution": "int[] p = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nConsole.WriteLine(string.Join(\" \", Range(p[0], p[1], p[2])));\n\nIEnumerable<int> Range(int from, int to, int step)\n{\n    for (int i = from; i <= to; i += step)\n        yield return i;\n}",
    "method": "Обычный цикл, но вместо добавления в список стоит yield return. string.Join сам обойдёт последовательность.",
    "tests": [
     {
      "input": "1 10 3",
      "expected": "1 4 7 10"
     },
     {
      "input": "5 5 1",
      "expected": "5"
     },
     {
      "input": "-4 3 2",
      "expected": "-4 -2 0 2"
     }
    ]
   },
   {
    "q": "Добавьте к string метод расширения «Capitalize»: первая буква становится заглавной, остальные строчными. Примените его к каждому слову.\n\n\nВходные данные:\nОдна строка — от 1 до 30 слов из латинских букв через один пробел.\n\n\nВыходные данные:\nОдна строка — изменённые слова через пробел.",
    "lang": "csharp",
    "starter": "string[] words = Console.ReadLine()!.Split(' ');\n// Console.WriteLine(string.Join(\" \", words.Select(w => w.Capitalize())));\n\nstatic class StringExtensions\n{\n    // public static string Capitalize(this string s) ...\n}",
    "solution": "string[] words = Console.ReadLine()!.Split(' ');\nConsole.WriteLine(string.Join(\" \", words.Select(w => w.Capitalize())));\n\nstatic class StringExtensions\n{\n    public static string Capitalize(this string s) =>\n        s == \"\" ? s : char.ToUpper(s[0]) + s[1..].ToLower();\n}",
    "method": "Слово this перед первым параметром позволяет вызвать метод через точку. Пустую строку проверяем отдельно: у неё нет символа с номером 0.",
    "tests": [
     {
      "input": "hello WORLD",
      "expected": "Hello World"
     },
     {
      "input": "a",
      "expected": "A"
     },
     {
      "input": "c sharp iS fUn",
      "expected": "C Sharp Is Fun"
     }
    ]
   },
   {
    "q": "Последовательность Коллатца начинается с числа n. Если число чётное, его делят на 2, если нечётное — умножают на 3 и прибавляют 1. Она заканчивается на 1. Напишите итератор и найдите её свойства через LINQ.\n\n\nВходные данные:\nОдно целое число n (от 1 до 10000).\n\n\nВыходные данные:\nТри строки: первые пять чисел через пробел (или меньше, если их нет), количество чисел во всей последовательности и наибольшее число.",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nList<long> all = Collatz(n).ToList();\nConsole.WriteLine(string.Join(\" \", all.Take(5)));\nConsole.WriteLine(all.Count);\nConsole.WriteLine(all.Max());\n\nIEnumerable<long> Collatz(long x)\n{\n    while (x != 1)\n    {\n        yield return x;\n        x = x % 2 == 0 ? x / 2 : x * 3 + 1;\n    }\n    yield return 1;\n}",
    "method": "Количество шагов заранее неизвестно, поэтому итератор удобнее массива. Единицу выдаём после цикла. Последовательность читается три раза, и ToList избавляет от повторных вычислений.",
    "tests": [
     {
      "input": "6",
      "expected": "6 3 10 5 16\n9\n16"
     },
     {
      "input": "1",
      "expected": "1\n1\n1"
     },
     {
      "input": "7",
      "expected": "7 22 11 34 17\n17\n52"
     }
    ]
   },
   {
    "q": "Напишите бесконечный итератор простых чисел «Primes()». Простое число больше 1 и делится только на 1 и на себя. Найдите с его помощью первые k простых чисел и первое простое, которое больше m.\n\n\nВходные данные:\nДва целых числа через пробел: k (от 1 до 50) и m (от 1 до 10000).\n\n\nВыходные данные:\nДве строки: первые k простых через пробел и первое простое больше m.",
    "lang": "csharp",
    "starter": "int[] p = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\n\nIEnumerable<int> Primes()\n{\n    int n = 2;\n    while (true)\n    {\n        // если n простое — yield return n;\n        n++;\n    }\n}",
    "solution": "int[] p = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nConsole.WriteLine(string.Join(\" \", Primes().Take(p[0])));\nConsole.WriteLine(Primes().First(x => x > p[1]));\n\nIEnumerable<int> Primes()\n{\n    int n = 2;\n    while (true)\n    {\n        if (IsPrime(n)) yield return n;\n        n++;\n    }\n}\n\nbool IsPrime(int n)\n{\n    for (int d = 2; d * d <= n; d++)\n        if (n % d == 0) return false;\n    return true;\n}",
    "method": "Итератор не знает, сколько чисел понадобится: это решает читатель. Take остановится после k чисел, First — на первом подходящем. Делители достаточно проверять до квадратного корня.",
    "tests": [
     {
      "input": "5 10",
      "expected": "2 3 5 7 11\n11"
     },
     {
      "input": "1 1",
      "expected": "2\n2"
     },
     {
      "input": "3 7900",
      "expected": "2 3 5\n7901"
     }
    ]
   },
   {
    "q": "Сделайте расширения в стиле C# 14: в блоке «extension(string s)» опишите свойство «Vowels» — число гласных латинских букв (a, e, i, o, u в любом регистре) и метод «Mask(int n)» — первые n знаков остаются, остальные заменяются звёздочками.\n\n\nВходные данные:\nВ первой строке слово из латинских букв (от 1 до 50 знаков). Во второй — целое n (от 0 до 50).\n\n\nВыходные данные:\nДве строки: число гласных и замаскированное слово.",
    "lang": "csharp",
    "starter": "string word = Console.ReadLine()!;\nint n = int.Parse(Console.ReadLine()!);\n// Console.WriteLine(word.Vowels);\n// Console.WriteLine(word.Mask(n));\n\nstatic class WordExtensions\n{\n    extension(string s)\n    {\n        // свойство Vowels и метод Mask\n    }\n}",
    "solution": "string word = Console.ReadLine()!;\nint n = int.Parse(Console.ReadLine()!);\nConsole.WriteLine(word.Vowels);\nConsole.WriteLine(word.Mask(n));\n\nstatic class WordExtensions\n{\n    extension(string s)\n    {\n        public int Vowels => s.ToLower().Count(c => \"aeiou\".Contains(c));\n\n        public string Mask(int n) =>\n            n >= s.Length ? s : s[..n] + new string('*', s.Length - n);\n    }\n}",
    "method": "Свойство вызывается без скобок, такое расширение появилось только в C# 14. Если n не меньше длины, прятать нечего, и без этой проверки срез s[..n] вышел бы за границу строки.",
    "tests": [
     {
      "input": "Banana\n2",
      "expected": "3\nBa****"
     },
     {
      "input": "sky\n10",
      "expected": "0\nsky"
     },
     {
      "input": "AUDIO\n0",
      "expected": "4\n*****"
     }
    ]
   },
   {
    "q": "Создайте класс «Board» — поле для крестиков-ноликов 3 на 3 с индексатором «this[int row, int column]». Пустая клетка читается как точка. Если клетка занята или находится вне поля, запись бросает «InvalidOperationException».\n\n\nВходные данные:\nВ первой строке число ходов n (от 1 до 20). В следующих n строках — строка, столбец (целые от 0 до 5) и знак X или O через пробел.\n\n\nВыходные данные:\nНа каждый неудачный ход строка «Ход i невозможен», где i — номер хода с 1. Затем три строки поля без пробелов.",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nvar board = new Board();\n\nclass Board\n{\n    private readonly char[,] cells = new char[3, 3];\n    // public char this[int row, int column] { get ...; set ... }\n}",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nvar board = new Board();\nfor (int i = 1; i <= n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    try\n    {\n        board[int.Parse(p[0]), int.Parse(p[1])] = p[2][0];\n    }\n    catch (InvalidOperationException)\n    {\n        Console.WriteLine($\"Ход {i} невозможен\");\n    }\n}\nfor (int r = 0; r < 3; r++)\n    Console.WriteLine($\"{board[r, 0]}{board[r, 1]}{board[r, 2]}\");\n\nclass Board\n{\n    private readonly char[,] cells = new char[3, 3];\n\n    public char this[int row, int column]\n    {\n        get => cells[row, column] == '\\0' ? '.' : cells[row, column];\n        set\n        {\n            if (row is < 0 or > 2 || column is < 0 or > 2 || cells[row, column] != '\\0')\n                throw new InvalidOperationException(\"Клетка недоступна\");\n            cells[row, column] = value;\n        }\n    }\n}",
    "method": "Индексатор прячет массив и следит за правилами. Новый массив char заполнен символом с кодом 0, он пишется '\\0', а наружу отдаём точку. Проверка границ стоит раньше обращения к массиву: оператор || не вычисляет остальное, если ответ уже ясен.",
    "tests": [
     {
      "input": "4\n0 0 X\n1 1 O\n0 0 O\n3 1 X",
      "expected": "Ход 3 невозможен\nХод 4 невозможен\nX..\n.O.\n..."
     },
     {
      "input": "1\n2 2 O",
      "expected": "...\n...\n..O"
     },
     {
      "input": "3\n0 2 X\n1 2 X\n2 2 X",
      "expected": "..X\n..X\n..X"
     }
    ]
   },
   {
    "q": "Сделайте тип «Money» с целым числом копеек. Опишите операторы + и - для двух сумм, умножение суммы на целое число и сравнение < и >. Метод ToString печатает сумму в виде «12.05».\n\n\nВходные данные:\nВ первой строке две суммы в копейках (целые от 0 до 1000000) через пробел, первая не меньше второй. Во второй — целое число k (от 0 до 100).\n\n\nВыходные данные:\nЧетыре строки: сумма, разность, первая сумма, умноженная на k, и слово True или False — верно ли, что первая больше второй.",
    "lang": "csharp",
    "starter": "int[] p = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint k = int.Parse(Console.ReadLine()!);\n\nreadonly record struct Money(long Cents)\n{\n    public override string ToString() => $\"{Cents / 100}.{Cents % 100:D2}\";\n}",
    "solution": "int[] p = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint k = int.Parse(Console.ReadLine()!);\nMoney a = new(p[0]), b = new(p[1]);\nConsole.WriteLine(a + b);\nConsole.WriteLine(a - b);\nConsole.WriteLine(a * k);\nConsole.WriteLine(a > b);\n\nreadonly record struct Money(long Cents)\n{\n    public static Money operator +(Money l, Money r) => new(l.Cents + r.Cents);\n    public static Money operator -(Money l, Money r) => new(l.Cents - r.Cents);\n    public static Money operator *(Money m, int k) => new(m.Cents * k);\n    public static bool operator >(Money l, Money r) => l.Cents > r.Cents;\n    public static bool operator <(Money l, Money r) => l.Cents < r.Cents;\n    public override string ToString() => $\"{Cents / 100}.{Cents % 100:D2}\";\n}",
    "method": "Операторы > и < объявляют парой, иначе программа не соберётся. Каждый оператор возвращает новую сумму, исходные не меняются. Формат D2 печатает целое число не меньше чем двумя цифрами.",
    "tests": [
     {
      "input": "1205 200\n3",
      "expected": "14.05\n10.05\n36.15\nTrue"
     },
     {
      "input": "5 5\n0",
      "expected": "0.10\n0.00\n0.00\nFalse"
     },
     {
      "input": "1000000 1\n100",
      "expected": "10000.01\n9999.99\n1000000.00\nTrue"
     }
    ]
   },
   {
    "q": "Напишите обобщённый метод расширения «RunLengths», который сжимает последовательность: вместо повторов подряд выдаёт пары (значение, количество). Он должен быть ленивым, то есть использовать yield return.\n\n\nВходные данные:\nОдна строка — от 1 до 100 маленьких латинских букв без пробелов.\n\n\nВыходные данные:\nОдна строка: для каждой серии буква и количество, например a3b1. Число пишется всегда.",
    "lang": "csharp",
    "starter": "string text = Console.ReadLine()!;\n// Console.WriteLine(string.Concat(text.RunLengths().Select(r => $\"{r.Value}{r.Count}\")));\n\nstatic class SequenceExtensions\n{\n    // public static IEnumerable<(T Value, int Count)> RunLengths<T>(this IEnumerable<T> source)\n}",
    "solution": "string text = Console.ReadLine()!;\nConsole.WriteLine(string.Concat(text.RunLengths().Select(r => $\"{r.Value}{r.Count}\")));\n\nstatic class SequenceExtensions\n{\n    public static IEnumerable<(T Value, int Count)> RunLengths<T>(this IEnumerable<T> source)\n    {\n        T current = default!;\n        int count = 0;\n        foreach (T x in source)\n        {\n            if (count > 0 && Equals(x, current))\n            {\n                count++;\n                continue;\n            }\n            if (count > 0) yield return (current, count);\n            current = x;\n            count = 1;\n        }\n        if (count > 0) yield return (current, count);\n    }\n}",
    "method": "Пара выдаётся, когда серия закончилась: либо встретилось другое значение, либо кончился источник. Последнюю серию легко забыть, её выдаёт строка после цикла. Метод обобщённый, поэтому работает и со строкой, и с массивом чисел.",
    "tests": [
     {
      "input": "aaab",
      "expected": "a3b1"
     },
     {
      "input": "z",
      "expected": "z1"
     },
     {
      "input": "aabbaa",
      "expected": "a2b2a2"
     }
    ]
   },
   {
    "q": "Программа читает журнал, но строк может быть очень много. Напишите ленивый итератор «ReadLines()», который читает ввод до строки END, и второй итератор «Errors», который оставляет только строки, начинающиеся с «ERROR », и отрезает это начало. Остановитесь после двух найденных ошибок: остальные строки читать нельзя.\n\n\nВходные данные:\nОт 0 до 1000 строк журнала, затем строка END.\n\n\nВыходные данные:\nНе больше двух строк с текстом ошибок, затем строка «Прочитано строк: k», где k — сколько строк журнала прочитал итератор (END не считается).",
    "lang": "csharp",
    "starter": "int read = 0;\n\nIEnumerable<string> ReadLines()\n{\n    // читайте строки, увеличивайте read\n    yield break;\n}\n\nIEnumerable<string> Errors(IEnumerable<string> lines)\n{\n    yield break;\n}",
    "solution": "int read = 0;\nforeach (string error in Errors(ReadLines()).Take(2))\n    Console.WriteLine(error);\nConsole.WriteLine($\"Прочитано строк: {read}\");\n\nIEnumerable<string> ReadLines()\n{\n    while (true)\n    {\n        string line = Console.ReadLine()!;\n        if (line == \"END\") yield break;\n        read++;\n        yield return line;\n    }\n}\n\nIEnumerable<string> Errors(IEnumerable<string> lines)\n{\n    const string prefix = \"ERROR \";\n    foreach (string line in lines)\n        if (line.StartsWith(prefix))\n            yield return line[prefix.Length..];\n}",
    "method": "Итераторы соединены в трубу: Errors просит строку у ReadLines, только когда следующую ошибку попросил Take. После второй ошибки Take прекращает чтение, поэтому лишние строки остаются непрочитанными. Если бы мы вызвали ToList до Take, прочитался бы весь журнал.",
    "tests": [
     {
      "input": "INFO старт\nERROR диск\nINFO работа\nERROR сеть\nINFO конец\nEND",
      "expected": "диск\nсеть\nПрочитано строк: 4"
     },
     {
      "input": "INFO всё хорошо\nEND",
      "expected": "Прочитано строк: 1"
     },
     {
      "input": "ERROR один\nWARN два\nEND",
      "expected": "один\nПрочитано строк: 2"
     }
    ]
   },
   {
    "q": "Создайте тип «Fraction» — обыкновенную дробь. Дробь всегда хранится сокращённой, знаменатель положительный. Опишите операторы +, -, * и / и неявное преобразование из int. Дробь печатается как «числитель/знаменатель», а если знаменатель равен 1 — только числитель.\n\n\nВходные данные:\nОдна строка вида «дробь знак дробь», части разделены пробелом. Каждая дробь записана как a/b или целое число (числа от -1000 до 1000, знаменатель от 1 до 1000). Знак: + - * /. Деления на ноль нет.\n\n\nВыходные данные:\nОдна строка — результат.",
    "lang": "csharp",
    "starter": "string[] p = Console.ReadLine()!.Split(' ');\n\nFraction Parse(string s) => s.Split('/') switch\n{\n    [var a, var b] => new Fraction(int.Parse(a), int.Parse(b)),\n    _ => int.Parse(s) // сработает неявное преобразование\n};",
    "solution": "string[] p = Console.ReadLine()!.Split(' ');\nFraction x = Parse(p[0]), y = Parse(p[2]);\nConsole.WriteLine(p[1] switch\n{\n    \"+\" => x + y,\n    \"-\" => x - y,\n    \"*\" => x * y,\n    _ => x / y\n});\n\nFraction Parse(string s) => s.Split('/') switch\n{\n    [var a, var b] => new Fraction(int.Parse(a), int.Parse(b)),\n    _ => int.Parse(s)\n};\n\nreadonly struct Fraction\n{\n    private readonly long top, bottom;\n\n    public Fraction(long a, long b)\n    {\n        long d = Gcd(Math.Abs(a), Math.Abs(b));\n        if (b < 0) d = -d;\n        top = a / d;\n        bottom = b / d;\n    }\n\n    private static long Gcd(long a, long b) => b == 0 ? a : Gcd(b, a % b);\n\n    public static implicit operator Fraction(int n) => new(n, 1);\n    public static Fraction operator +(Fraction l, Fraction r) =>\n        new(l.top * r.bottom + r.top * l.bottom, l.bottom * r.bottom);\n    public static Fraction operator -(Fraction l, Fraction r) => l + r * -1;\n    public static Fraction operator *(Fraction l, Fraction r) => new(l.top * r.top, l.bottom * r.bottom);\n    public static Fraction operator /(Fraction l, Fraction r) => new(l.top * r.bottom, l.bottom * r.top);\n\n    public override string ToString() => bottom == 1 ? $\"{top}\" : $\"{top}/{bottom}\";\n}",
    "method": "Сокращение стоит в конструкторе, поэтому несокращённой дроби просто не может появиться. Наибольший общий делитель ищем алгоритмом Евклида: он повторяет остаток от деления, пока не получит ноль. Вычитание выражено через сложение и умножение, причём -1 становится дробью само благодаря неявному преобразованию.",
    "tests": [
     {
      "input": "1/2 + 1/3",
      "expected": "5/6"
     },
     {
      "input": "3/4 - 7/4",
      "expected": "-1"
     },
     {
      "input": "2 / -4/6",
      "expected": "-3"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что делает yield return?",
    "o": [
     "Завершает метод и возвращает список",
     "Запускает метод заново",
     "Выдаёт значение и приостанавливает метод",
     "Возвращает значение дважды"
    ],
    "a": 2,
    "e": "При запросе следующего значения метод продолжит с того же места."
   },
   {
    "q": "Когда начнёт выполняться тело итератора?",
    "o": [
     "При первом чтении результата",
     "При вызове метода",
     "При объявлении переменной",
     "При запуске программы"
    ],
    "a": 0,
    "e": "Вызов только создаёт последовательность, работу запускает foreach или метод LINQ."
   },
   {
    "q": "Какой вызов не закончится для бесконечной последовательности Naturals()?",
    "o": [
     "Naturals().First()",
     "Naturals().Count()",
     "Naturals().Take(5)",
     "Naturals().First(x => x > 9)"
    ],
    "a": 1,
    "e": "Count должен дойти до конца, а конца нет."
   },
   {
    "q": "Как закончить итератор досрочно?",
    "o": [
     "return null;",
     "break return;",
     "yield break;",
     "yield null;"
    ],
    "a": 2,
    "e": "yield break завершает последовательность."
   },
   {
    "q": "Что обязательно для классического метода расширения?",
    "o": [
     "Он лежит внутри расширяемого класса",
     "Он объявлен как virtual",
     "Он статический, у первого параметра есть this",
     "Он возвращает тот же тип"
    ],
    "a": 2,
    "e": "Кроме того, он должен находиться в статическом классе."
   },
   {
    "q": "Что нового дают блоки extension из C# 14?",
    "o": [
     "Доступ к закрытым полям типа",
     "Возможность удалять методы типа",
     "Свойства-расширения",
     "Ускорение всех вызовов"
    ],
    "a": 2,
    "e": "Раньше можно было добавить только методы, теперь ещё свойства и статические члены."
   },
   {
    "q": "У типа есть свой метод Print(), и вы написали расширение Print(). Что вызовется?",
    "o": [
     "Метод расширения",
     "Собственный метод типа",
     "Оба по очереди",
     "Ошибка компиляции"
    ],
    "a": 1,
    "e": "Методы самого типа всегда важнее расширений."
   },
   {
    "q": "Как объявляется индексатор?",
    "o": [
     "public int index(int i)",
     "public int this[int i]",
     "public int get[int i]",
     "public int operator [](int i)"
    ],
    "a": 1,
    "e": "Индексатор — свойство с именем this и параметрами в квадратных скобках."
   },
   {
    "q": "Вы описали operator < для своего типа. Что ещё обязательно?",
    "o": [
     "operator ==",
     "operator +",
     "Метод CompareTo",
     "operator >"
    ],
    "a": 3,
    "e": "Операторы сравнения объявляют парами, иначе будет ошибка компиляции."
   },
   {
    "q": "Описан operator +(Vector, Vector). Будет ли работать a += b?",
    "o": [
     "Нет, нужен отдельный метод",
     "Да, он использует оператор +",
     "Да, но только для классов",
     "Нет, += нельзя использовать со своими типами"
    ],
    "a": 1,
    "e": "Компилятор превращает a += b в a = a + b."
   }
  ]
 },
 {
  "id": "cs-4-7",
  "body": "## Данные, которые живут дольше программы\nПеременные исчезают, когда программа закончилась. Чтобы сохранить данные, их записывают в файл. А чтобы другая программа их поняла, нужен общий формат. В этом уроке мы соберём три темы, которые в работе всегда рядом: файлы, даты и JSON.\n\n> В этом приложении у программы есть своя временная файловая система: файлы создаются в памяти и не попадают на диск. Настоящие файлы вашего компьютера она не видит, поэтому экспериментируйте смело.\n\n## File и Path\nКласс `File` умеет прочитать или записать файл одной командой:\n```csharp\nFile.WriteAllText(\"note.txt\", \"Купить чай\\nПозвонить Анне\");\n\nstring text = File.ReadAllText(\"note.txt\");\nConsole.WriteLine(text.Length); // 25\n\nstring[] lines = File.ReadAllLines(\"note.txt\");\nConsole.WriteLine(lines[1]); // Позвонить Анне\n\nFile.AppendAllText(\"note.txt\", \"\\nОтдохнуть\");\nConsole.WriteLine(File.ReadAllLines(\"note.txt\").Length); // 3\n```\nЗапомните разницу: `WriteAllText` и `WriteAllLines` **стирают** старое содержимое, `AppendAllText` и `AppendAllLines` дописывают в конец.\n\nДругие полезные методы:\n- `File.Exists(путь)` — есть ли файл;\n- `File.Delete(путь)` — удалить, если есть;\n- `File.Copy(откуда, куда)` и `File.Move(откуда, куда)`;\n- `Directory.CreateDirectory(путь)` — создать папку;\n- `Directory.GetFiles(путь, \"*.txt\")` — список файлов.\n\n### Что может пойти не так\nФайл — внешний мир, с ним всегда возможны неприятности. Если файла нет, чтение бросит `FileNotFoundException`, если нет папки — `DirectoryNotFoundException`. Обе наследуются от `IOException`:\n```csharp\ntry\n{\n    Console.WriteLine(File.ReadAllText(\"нет-такого.txt\"));\n}\ncatch (FileNotFoundException)\n{\n    Console.WriteLine(\"Файл не найден\"); // Файл не найден\n}\n```\nПроверка `File.Exists` удобна, но не заменяет `try`: между проверкой и чтением файл могут удалить.\n\n### Path: работа с путями\nВ Windows папки разделяет `\\`, в Linux и macOS — `/`. Не склеивайте пути знаком `+`, пусть это сделает `Path.Combine`:\n```csharp\nstring path = Path.Combine(\"data\", \"2027\", \"report.txt\");\nConsole.WriteLine(path); // data/2027/report.txt\nConsole.WriteLine(Path.GetFileName(path));                 // report.txt\nConsole.WriteLine(Path.GetFileNameWithoutExtension(path)); // report\nConsole.WriteLine(Path.GetExtension(path));                // .txt\nConsole.WriteLine(Path.ChangeExtension(path, \".bak\"));     // data/2027/report.bak\n```\nЭти методы работают только с текстом пути, сам файл может не существовать. Путь без диска или начального `/` называют **относительным**: он считается от текущей папки программы.\n\n## StreamReader и StreamWriter\n`ReadAllText` загружает весь файл в память. Для файла в несколько гигабайт это не подходит. Тогда читают **потоком** — по строке. `StreamWriter` пишет, `StreamReader` читает, команды те же, что у `Console`:\n```csharp\nusing (var writer = new StreamWriter(\"log.txt\"))\n{\n    writer.WriteLine(\"10:00 старт\");\n    writer.WriteLine(\"10:05 ошибка\");\n}\n\nusing var reader = new StreamReader(\"log.txt\");\nwhile (reader.ReadLine() is string line)\n    Console.WriteLine(\"> \" + line);\n// > 10:00 старт\n// > 10:05 ошибка\n```\n`ReadLine` возвращает `null`, когда файл закончился. Образец `is string line` одновременно проверяет это и сохраняет строку.\n\nСлово `using` здесь обязательно. `StreamWriter` сначала копит текст в памяти и только потом отправляет на диск. Если не закрыть его, конец файла может потеряться, а сам файл останется занятым. Второй аргумент `true` включает дописывание: `new StreamWriter(\"log.txt\", true)`.\n\nДля чтения есть ещё более короткий путь: `File.ReadLines` возвращает ленивую последовательность и дружит с LINQ.\n```csharp\nFile.WriteAllLines(\"n.txt\", [\"5\", \"12\", \"7\"]);\nConsole.WriteLine(File.ReadLines(\"n.txt\").Select(int.Parse).Sum()); // 24\n```\n\n## Кодировки\nВ файле лежат не буквы, а байты — числа от 0 до 255. **Кодировка** — правило, какими байтами записан каждый символ. Сегодня стандарт — **UTF-8**, .NET использует его по умолчанию. Латинская буква занимает в нём один байт, русская — два:\n```csharp\nusing System.Text;\n\nbyte[] bytes = Encoding.UTF8.GetBytes(\"Aж\");\nConsole.WriteLine(string.Join(\" \", bytes)); // 65 208 182\nConsole.WriteLine(Encoding.UTF8.GetString(bytes)); // Aж\n```\nЕсли прочитать файл не в той кодировке, вместо букв появятся «кракозябры» вроде `РїСЂРёРІРµС‚`. Данные при этом целы, просто указано неверное правило. Кодировку можно передать явно: `File.ReadAllText(путь, Encoding.Unicode)`. Старые русские файлы Windows часто записаны в кодировке 1251. Её сначала включают:\n```text\nEncoding.RegisterProvider(CodePagesEncodingProvider.Instance);\nstring old = File.ReadAllText(\"old.txt\", Encoding.GetEncoding(1251));\n```\n\n## Даты и время\n### DateTime\n`DateTime` хранит дату вместе со временем. Порядок в конструкторе: год, месяц, день, часы, минуты, секунды.\n```csharp\nvar start = new DateTime(2027, 1, 30, 18, 45, 0);\nConsole.WriteLine(start.Year);                    // 2027\nConsole.WriteLine(start.DayOfWeek);               // Saturday\nConsole.WriteLine(start.AddDays(3).Day);          // 2\nConsole.WriteLine(start.AddMonths(1).Day);        // 28\nConsole.WriteLine(start < start.AddMinutes(1));   // True\n```\nДата не меняется: `AddDays` возвращает новую. При прибавлении месяца к 30 января получилось 28 февраля — последний день месяца.\n\nТекущее время даёт `DateTime.Now`, а `DateTime.UtcNow` — время по Гринвичу. На серверах хранят UTC: оно одинаково во всём мире. Если важен часовой пояс, берут `DateTimeOffset`, он хранит ещё и сдвиг от UTC.\n\n### DateOnly и TimeOnly\nДля дня рождения время не нужно, для будильника не нужна дата. Есть отдельные типы:\n```csharp\nvar birthday = new DateOnly(2000, 2, 29);\nvar alarm = new TimeOnly(7, 30);\nConsole.WriteLine(birthday.AddYears(1).ToString(\"yyyy-MM-dd\")); // 2001-02-28\nConsole.WriteLine(alarm.AddHours(20).ToString(\"HH:mm\"));        // 03:30\n\nvar a = new DateOnly(2027, 1, 1);\nvar b = new DateOnly(2027, 3, 1);\nConsole.WriteLine(b.DayNumber - a.DayNumber); // 59\n```\n`DayNumber` — порядковый номер дня, разность двух номеров даёт число дней между датами.\n\n### TimeSpan\nРазность двух `DateTime` — это промежуток времени, тип `TimeSpan`:\n```csharp\nvar from = new DateTime(2027, 5, 1, 22, 0, 0);\nvar to = new DateTime(2027, 5, 3, 1, 30, 0);\nTimeSpan trip = to - from;\nConsole.WriteLine(trip);            // 1.03:30:00\nConsole.WriteLine(trip.Hours);      // 3\nConsole.WriteLine(trip.TotalHours); // 27.5\nConsole.WriteLine(TimeSpan.FromMinutes(90)); // 01:30:00\n```\nНе путайте: `Hours` — только часы **сверх полных суток**, `TotalHours` — весь промежуток в часах.\n\n## Форматы и культура\nВид даты задаёт строка формата:\n- `yyyy` год, `MM` месяц, `dd` день;\n- `HH` часы от 00 до 23, `hh` от 01 до 12, `mm` минуты, `ss` секунды.\n\nБольшая `MM` — месяц, маленькая `mm` — минуты. Это самая частая путаница.\n```csharp\nvar d = new DateTime(2027, 3, 8, 9, 5, 0);\nConsole.WriteLine($\"{d:dd.MM.yyyy HH:mm}\"); // 08.03.2027 09:05\nConsole.WriteLine($\"{d:yyyy-MM-dd}\");       // 2027-03-08\n\nstring text = \"31.12.2027\";\nif (DateOnly.TryParseExact(text, \"dd.MM.yyyy\", out DateOnly day))\n    Console.WriteLine(day.DayOfYear); // 365\n```\n`TryParseExact` требует точного совпадения с образцом и не падает на неверных данных.\n\n**Культура** — настройки языка и страны. От неё зависят разделитель дробной части, порядок в дате, названия месяцев. На русском компьютере `2.5` напечатается как `2,5`, а `double.Parse(\"2.5\")` может упасть. Поэтому есть простое правило:\n- человеку показывайте в его культуре;\n- в файлы и другим программам пишите с `CultureInfo.InvariantCulture`.\n\n```csharp\nusing System.Globalization;\n\nstring s = 2.5.ToString(CultureInfo.InvariantCulture);\ndouble x = double.Parse(\"2.5\", CultureInfo.InvariantCulture);\nConsole.WriteLine(s + \" \" + x * 2); // 2.5 5\n```\nРусский вид получают так (в этом приложении доступна только инвариантная культура, поэтому запускайте на компьютере):\n```text\nvar ru = new CultureInfo(\"ru-RU\");\nConsole.WriteLine(1234.5.ToString(\"N2\", ru));                       // 1 234,50\nConsole.WriteLine(new DateTime(2027, 3, 8).ToString(\"d MMMM\", ru)); // 8 марта\n```\n\n## JSON\n**JSON** — текстовый формат обмена данными, им пользуется почти весь интернет. Объект записывают в фигурных скобках парами «имя: значение», список — в квадратных. Превратить объект в текст называется **сериализация**, обратно — **десериализация**. В .NET этим занимается `JsonSerializer`:\n```csharp\nusing System.Text.Json;\n\nvar user = new User(\"Anna\", 20, [\"tea\", \"books\"]);\nstring json = JsonSerializer.Serialize(user);\nConsole.WriteLine(json); // {\"Name\":\"Anna\",\"Age\":20,\"Likes\":[\"tea\",\"books\"]}\n\nUser? copy = JsonSerializer.Deserialize<User>(json);\nConsole.WriteLine(copy!.Likes[1]); // books\n\nrecord User(string Name, int Age, List<string> Likes);\n```\nСохраняются открытые **свойства**. Поля и `private` не попадают. Результат `Deserialize` может быть `null`: так выглядит текст `null`. Если текст испорчен, будет `JsonException`.\n\n### Настройки\nПоведение меняет `JsonSerializerOptions`. Во многих программах имена пишут с маленькой буквы, это `CamelCase`. А чтобы русские буквы не превращались в коды вида `\\u0410`, нужен другой кодировщик:\n```csharp\nusing System.Text.Encodings.Web;\nusing System.Text.Json;\n\nvar options = new JsonSerializerOptions\n{\n    WriteIndented = true,\n    PropertyNamingPolicy = JsonNamingPolicy.CamelCase,\n    Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping\n};\nConsole.WriteLine(JsonSerializer.Serialize(new City(\"Омск\", 1716), options));\n// {\n//   \"name\": \"Омск\",\n//   \"year\": 1716\n// }\n\nrecord City(string Name, int Year);\n```\nСоздайте настройки один раз и используйте везде: каждое создание стоит времени. Слово `Unsafe` предупреждает: такой текст нельзя вставлять прямо в HTML-страницу.\n\nПо умолчанию регистр имён важен: `\"name\"` не попадёт в свойство `Name`. Помогут та же политика имён или `PropertyNameCaseInsensitive = true`.\n\n## Атрибуты JSON\n**Атрибут** — пометка в квадратных скобках перед свойством или типом. Сама она ничего не делает, но её читает сериализатор:\n```csharp\nusing System.Text.Json;\nusing System.Text.Json.Serialization;\n\nvar a = new Account { Login = \"anna\", Password = \"123\", Role = Role.Admin };\nConsole.WriteLine(JsonSerializer.Serialize(a)); // {\"user_name\":\"anna\",\"Role\":\"Admin\"}\n\nclass Account\n{\n    [JsonPropertyName(\"user_name\")]\n    public string Login { get; set; } = \"\";\n\n    [JsonIgnore]\n    public string Password { get; set; } = \"\";\n\n    [JsonConverter(typeof(JsonStringEnumConverter))]\n    public Role Role { get; set; }\n}\n\nenum Role { User, Admin }\n```\n- `JsonPropertyName` задаёт имя в тексте;\n- `JsonIgnore` не пускает свойство в JSON — так прячут пароли;\n- `JsonStringEnumConverter` пишет `enum` словом, а не числом.\n\n## Типичные ошибки\n- Забыть `using` у `StreamWriter` и получить пустой файл.\n- Написать `mm` вместо `MM` в формате даты.\n- Сохранять числа в культуре пользователя: на другом компьютере файл не прочитается.\n- Не проверить результат `Deserialize` на `null`.\n\n## Итоги\n- `File` читает и пишет целиком, `StreamReader` и `StreamWriter` — по строкам.\n- Пути собирает `Path.Combine`.\n- `DateTime` — дата и время, `DateOnly` — только дата, `TimeSpan` — промежуток.\n- Для файлов и обмена используйте инвариантную культуру и UTF-8.\n- `JsonSerializer` превращает объекты в текст и обратно, атрибуты настраивают вид.",
  "tasks": [
   {
    "q": "Запишите введённые строки в файл «notes.txt» через File, затем прочитайте файл и выведите строки с номерами.\n\n\nВходные данные:\nВ первой строке число n (от 1 до 20). В следующих n строках — заметки (непустые).\n\n\nВыходные данные:\nn строк вида «1) текст».",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nList<string> notes = [];\nfor (int i = 0; i < n; i++) notes.Add(Console.ReadLine()!);\n// запишите notes в файл, прочитайте и напечатайте",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nList<string> notes = [];\nfor (int i = 0; i < n; i++) notes.Add(Console.ReadLine()!);\nFile.WriteAllLines(\"notes.txt\", notes);\nstring[] lines = File.ReadAllLines(\"notes.txt\");\nfor (int i = 0; i < lines.Length; i++)\n    Console.WriteLine($\"{i + 1}) {lines[i]}\");",
    "method": "WriteAllLines принимает любую последовательность строк и сам ставит переводы строки. Печатаем то, что прочитано из файла, а не исходный список.",
    "tests": [
     {
      "input": "2\nКупить чай\nПозвонить Анне",
      "expected": "1) Купить чай\n2) Позвонить Анне"
     },
     {
      "input": "1\nтест",
      "expected": "1) тест"
     },
     {
      "input": "3\na\nb\nc",
      "expected": "1) a\n2) b\n3) c"
     }
    ]
   },
   {
    "q": "Разберите пути к файлам с помощью класса Path. Папки разделены знаком /.\n\n\nВходные данные:\nВ первой строке число n (от 1 до 20). В следующих n строках — пути. У каждого файла есть имя и расширение.\n\n\nВыходные данные:\nНа каждый путь строка «имя | расширение | копия», где имя — без расширения, расширение — с точкой, копия — имя файла (без папок) с расширением .bak.",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string path = Console.ReadLine()!;\n    string name = Path.GetFileNameWithoutExtension(path);\n    string copy = Path.ChangeExtension(Path.GetFileName(path), \".bak\");\n    Console.WriteLine($\"{name} | {Path.GetExtension(path)} | {copy}\");\n}",
    "method": "Path разбирает текст и не обращается к диску. Расширением считается часть после последней точки, поэтому у archive.tar.gz это .gz. Самостоятельный поиск точек и знаков / дал бы больше ошибок.",
    "tests": [
     {
      "input": "2\ndata/2027/report.txt\nphoto.jpeg",
      "expected": "report | .txt | report.bak\nphoto | .jpeg | photo.bak"
     },
     {
      "input": "1\nhome/archive.tar.gz",
      "expected": "archive.tar | .gz | archive.tar.bak"
     },
     {
      "input": "1\na.b/c.d",
      "expected": "c | .d | c.bak"
     }
    ]
   },
   {
    "q": "Сколько дней между двумя датами и какой это день недели? Используйте DateOnly.\n\n\nВходные данные:\nДве строки — даты в виде ДД.ММ.ГГГГ (правильные, годы от 1900 до 2100).\n\n\nВыходные данные:\nДве строки: число дней между датами (без минуса, порядок дат любой) и день недели второй даты по-английски, например Monday.",
    "lang": "csharp",
    "starter": "DateOnly a = DateOnly.ParseExact(Console.ReadLine()!, \"dd.MM.yyyy\");\nDateOnly b = DateOnly.ParseExact(Console.ReadLine()!, \"dd.MM.yyyy\");",
    "solution": "DateOnly a = DateOnly.ParseExact(Console.ReadLine()!, \"dd.MM.yyyy\");\nDateOnly b = DateOnly.ParseExact(Console.ReadLine()!, \"dd.MM.yyyy\");\nConsole.WriteLine(Math.Abs(b.DayNumber - a.DayNumber));\nConsole.WriteLine(b.DayOfWeek);",
    "method": "DayNumber учитывает високосные годы и длину месяцев, считать их вручную не нужно. Math.Abs убирает минус, если вторая дата раньше.",
    "tests": [
     {
      "input": "01.01.2027\n01.03.2027",
      "expected": "59\nMonday"
     },
     {
      "input": "02.01.2027\n01.01.2027",
      "expected": "1\nFriday"
     },
     {
      "input": "28.02.2024\n01.03.2024",
      "expected": "2\nFriday"
     }
    ]
   },
   {
    "q": "Рассчитайте прибытие поезда. Время в пути дано в минутах.\n\n\nВходные данные:\nВ первой строке отправление в виде ДД.ММ.ГГГГ ЧЧ:ММ. Во второй — время в пути в минутах (целое от 1 до 100000).\n\n\nВыходные данные:\nДве строки: прибытие в том же виде и время в пути «k дн. ЧЧ:ММ», где k — полные сутки.",
    "lang": "csharp",
    "starter": "",
    "solution": "DateTime start = DateTime.ParseExact(Console.ReadLine()!, \"dd.MM.yyyy HH:mm\", null);\nTimeSpan way = TimeSpan.FromMinutes(int.Parse(Console.ReadLine()!));\nConsole.WriteLine($\"{start + way:dd.MM.yyyy HH:mm}\");\nConsole.WriteLine($\"{way.Days} дн. {way.Hours:D2}:{way.Minutes:D2}\");",
    "method": "Дата плюс промежуток даёт новую дату, переход через полночь и конец года происходит сам. У TimeSpan свойства Days, Hours и Minutes — это части промежутка, а не полное число. В формате MM — месяцы, mm — минуты. У DateTime.ParseExact третий аргумент — культура, null означает текущую.",
    "tests": [
     {
      "input": "31.12.2027 23:30\n45",
      "expected": "01.01.2028 00:15\n0 дн. 00:45"
     },
     {
      "input": "28.02.2027 10:00\n1500",
      "expected": "01.03.2027 11:00\n1 дн. 01:00"
     },
     {
      "input": "05.06.2027 08:05\n4325",
      "expected": "08.06.2027 08:10\n3 дн. 00:05"
     }
    ]
   },
   {
    "q": "Проверьте введённые даты. Правильная дата записана строго в виде ГГГГ-ММ-ДД и существует в календаре.\n\n\nВходные данные:\nВ первой строке число n (от 1 до 20). В следующих n строках — тексты (непустые).\n\n\nВыходные данные:\nНа каждый текст строка: для правильной даты — она же в виде ДД.ММ.ГГ, иначе «ошибка». В последней строке самая ранняя правильная дата в виде ГГГГ-ММ-ДД или «нет дат».",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nList<DateOnly> good = [];\nfor (int i = 0; i < n; i++)\n{\n    if (DateOnly.TryParseExact(Console.ReadLine()!, \"yyyy-MM-dd\", out DateOnly d))\n    {\n        good.Add(d);\n        Console.WriteLine($\"{d:dd.MM.yy}\");\n    }\n    else Console.WriteLine(\"ошибка\");\n}\nConsole.WriteLine(good.Count > 0 ? $\"{good.Min():yyyy-MM-dd}\" : \"нет дат\");",
    "method": "TryParseExact проверяет и вид записи, и существование даты, причём без исключений. Даты можно сравнивать, поэтому для них работает Min из LINQ.",
    "tests": [
     {
      "input": "3\n2027-03-08\n2027-02-29\n2026-12-31",
      "expected": "08.03.27\nошибка\n31.12.26\n2026-12-31"
     },
     {
      "input": "1\n08.03.2027",
      "expected": "ошибка\nнет дат"
     },
     {
      "input": "2\n2024-02-29\n2024-2-1",
      "expected": "29.02.24\nошибка\n2024-02-29"
     }
    ]
   },
   {
    "q": "Превратите товар в JSON. Опишите запись «Product(string Name, int Price, bool InStock)» и напечатайте объект в одну строку, имена свойств — с маленькой буквы (CamelCase).\n\n\nВходные данные:\nОдна строка: название латинскими буквами (одно слово), цена (целое от 1 до 100000) и слово yes или no — есть ли товар.\n\n\nВыходные данные:\nОдна строка с JSON без пробелов.",
    "lang": "csharp",
    "starter": "using System.Text.Json;\n\nstring[] p = Console.ReadLine()!.Split(' ');\nvar options = new JsonSerializerOptions { }; // настройте имена\n\nrecord Product(string Name, int Price, bool InStock);",
    "solution": "using System.Text.Json;\n\nstring[] p = Console.ReadLine()!.Split(' ');\nvar options = new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };\nvar product = new Product(p[0], int.Parse(p[1]), p[2] == \"yes\");\nConsole.WriteLine(JsonSerializer.Serialize(product, options));\n\nrecord Product(string Name, int Price, bool InStock);",
    "method": "CamelCase меняет только первую букву: InStock станет inStock. Логические значения в JSON пишутся как true и false, числа — без кавычек.",
    "tests": [
     {
      "input": "Tea 250 yes",
      "expected": "{\"name\":\"Tea\",\"price\":250,\"inStock\":true}"
     },
     {
      "input": "Lamp 1 no",
      "expected": "{\"name\":\"Lamp\",\"price\":1,\"inStock\":false}"
     },
     {
      "input": "pc 100000 yes",
      "expected": "{\"name\":\"pc\",\"price\":100000,\"inStock\":true}"
     }
    ]
   },
   {
    "q": "Прочитайте заказ из JSON и посчитайте его сумму. Имена в тексте написаны маленькими буквами: id, client, items, а у товара — name, price, count. Если текст испорчен, программа не должна падать.\n\n\nВходные данные:\nОдна строка — JSON заказа, например {\"id\":1,\"client\":\"Anna\",\"items\":[{\"name\":\"tea\",\"price\":50,\"count\":2}]}. Строка может оказаться неправильным JSON.\n\n\nВыходные данные:\nДве строки: «Заказ id, клиент client» и «Сумма: s». Если JSON неправильный, одна строка «Ошибка JSON».",
    "lang": "csharp",
    "starter": "using System.Text.Json;\n\nstring json = Console.ReadLine()!;\n\nrecord Item(string Name, int Price, int Count);\nrecord Order(int Id, string Client, List<Item> Items);",
    "solution": "using System.Text.Json;\n\nstring json = Console.ReadLine()!;\nvar options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };\ntry\n{\n    Order order = JsonSerializer.Deserialize<Order>(json, options)!;\n    Console.WriteLine($\"Заказ {order.Id}, клиент {order.Client}\");\n    Console.WriteLine($\"Сумма: {order.Items.Sum(i => i.Price * i.Count)}\");\n}\ncatch (JsonException)\n{\n    Console.WriteLine(\"Ошибка JSON\");\n}\n\nrecord Item(string Name, int Price, int Count);\nrecord Order(int Id, string Client, List<Item> Items);",
    "method": "Типы повторяют строение текста: список объектов становится списком записей. PropertyNameCaseInsensitive позволяет не совпадать регистру имён. Данные снаружи всегда могут быть испорчены, поэтому ловим именно JsonException, а не все исключения подряд.",
    "tests": [
     {
      "input": "{\"id\":1,\"client\":\"Anna\",\"items\":[{\"name\":\"tea\",\"price\":50,\"count\":2},{\"name\":\"jam\",\"price\":70,\"count\":1}]}",
      "expected": "Заказ 1, клиент Anna\nСумма: 170"
     },
     {
      "input": "{\"id\":2,\"client\":",
      "expected": "Ошибка JSON"
     },
     {
      "input": "{\"id\":7,\"client\":\"Олег\",\"items\":[]}",
      "expected": "Заказ 7, клиент Олег\nСумма: 0"
     }
    ]
   },
   {
    "q": "Настройте вид JSON атрибутами. У пользователя есть логин, пароль и роль. В тексте логин называется user_name, пароль не попадает в JSON, роль называется role и пишется словом.\n\n\nВходные данные:\nОдна строка: логин (латинские буквы), пароль (без пробелов) и роль: User, Editor или Admin.\n\n\nВыходные данные:\nОдна строка с JSON: сначала user_name, затем role.",
    "lang": "csharp",
    "starter": "using System.Text.Json;\nusing System.Text.Json.Serialization;\n\nstring[] p = Console.ReadLine()!.Split(' ');\n\nclass Account\n{\n    // добавьте атрибуты\n    public string Login { get; set; } = \"\";\n    public string Password { get; set; } = \"\";\n    public Role Role { get; set; }\n}\n\nenum Role { User, Editor, Admin }",
    "solution": "using System.Text.Json;\nusing System.Text.Json.Serialization;\n\nstring[] p = Console.ReadLine()!.Split(' ');\nvar account = new Account { Login = p[0], Password = p[1], Role = Enum.Parse<Role>(p[2]) };\nConsole.WriteLine(JsonSerializer.Serialize(account));\n\nclass Account\n{\n    [JsonPropertyName(\"user_name\")]\n    public string Login { get; set; } = \"\";\n\n    [JsonIgnore]\n    public string Password { get; set; } = \"\";\n\n    [JsonPropertyName(\"role\")]\n    [JsonConverter(typeof(JsonStringEnumConverter))]\n    public Role Role { get; set; }\n}\n\nenum Role { User, Editor, Admin }",
    "method": "Атрибуты действуют на следующее за ними свойство, их может быть несколько. Enum.Parse превращает слово в значение перечисления. Имена в программе остаются удобными, а вид текста задан отдельно.",
    "tests": [
     {
      "input": "anna 12345 Admin",
      "expected": "{\"user_name\":\"anna\",\"role\":\"Admin\"}"
     },
     {
      "input": "max q User",
      "expected": "{\"user_name\":\"max\",\"role\":\"User\"}"
     },
     {
      "input": "Lev secret Editor",
      "expected": "{\"user_name\":\"Lev\",\"role\":\"Editor\"}"
     }
    ]
   },
   {
    "q": "Сохраните журнал в файл потоком и проанализируйте его. Запишите записи в «log.txt» через StreamWriter, потом прочитайте по одной строке через StreamReader, не загружая файл целиком.\n\n\nВходные данные:\nВ первой строке число записей n (от 1 до 100). В следующих n строках — время ЧЧ:ММ, уровень (INFO, WARN или ERROR) и сообщение через пробел. Записи идут по возрастанию времени в пределах одних суток.\n\n\nВыходные данные:\nТри строки: «ERROR: k» — число ошибок; «Байт: b» — размер файла в кодировке UTF-8, если каждая строка заканчивается знаком \\n; «Длительность: m мин» — сколько минут между первой и последней записью.",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nusing (var writer = new StreamWriter(\"log.txt\"))\n{\n    writer.NewLine = \"\\n\";\n    // запишите n строк\n}\n// new FileInfo(\"log.txt\").Length — размер файла в байтах",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nusing (var writer = new StreamWriter(\"log.txt\"))\n{\n    writer.NewLine = \"\\n\";\n    for (int i = 0; i < n; i++) writer.WriteLine(Console.ReadLine());\n}\n\nint errors = 0;\nTimeOnly? first = null;\nTimeOnly last = default;\nusing (var reader = new StreamReader(\"log.txt\"))\n{\n    while (reader.ReadLine() is string line)\n    {\n        string[] p = line.Split(' ', 3);\n        last = TimeOnly.ParseExact(p[0], \"HH:mm\");\n        first ??= last;\n        if (p[1] == \"ERROR\") errors++;\n    }\n}\nConsole.WriteLine($\"ERROR: {errors}\");\nConsole.WriteLine($\"Байт: {new FileInfo(\"log.txt\").Length}\");\nConsole.WriteLine($\"Длительность: {(last - first!.Value).TotalMinutes} мин\");",
    "method": "Блок using закрывает файл до начала чтения, иначе часть текста осталась бы в памяти. Split с числом 3 делит строку не больше чем на три части, поэтому сообщение может содержать пробелы. Русская буква в UTF-8 занимает два байта, размер файла учитывает это сам.",
    "tests": [
     {
      "input": "3\n09:00 INFO start\n09:30 ERROR disk full\n11:05 ERROR net",
      "expected": "ERROR: 2\nБайт: 55\nДлительность: 125 мин"
     },
     {
      "input": "1\n10:00 INFO да",
      "expected": "ERROR: 0\nБайт: 16\nДлительность: 0 мин"
     },
     {
      "input": "2\n00:00 WARN a\n23:59 INFO b",
      "expected": "ERROR: 0\nБайт: 26\nДлительность: 1439 мин"
     }
    ]
   },
   {
    "q": "Сделайте список дел с сохранением. Дела хранятся в файле «tasks.json». Команда save записывает текущий список в файл, load заменяет список содержимым файла, add добавляет дело, done отмечает дело выполненным, overdue показывает просроченные.\n\n\nВходные данные:\nВ первой строке сегодняшняя дата ГГГГ-ММ-ДД. Во второй — число команд n (от 1 до 50). Дальше команды: «add название срок» (название — одно слово, срок ГГГГ-ММ-ДД), «done название», «save», «load», «overdue». Команда load бывает только после save.\n\n\nВыходные данные:\nТолько на команду overdue: строка с названиями невыполненных дел, срок которых раньше сегодняшней даты, через пробел, в порядке срока, при равенстве — в порядке добавления; если таких нет — «нет». В самом конце строка «Дел: a, выполнено: b».",
    "lang": "csharp",
    "starter": "using System.Text.Json;\n\nDateOnly today = DateOnly.ParseExact(Console.ReadLine()!, \"yyyy-MM-dd\");\nint n = int.Parse(Console.ReadLine()!);\nList<Todo> todos = [];\n\nrecord Todo(string Name, DateOnly Due, bool Done);",
    "solution": "using System.Text.Json;\n\nconst string file = \"tasks.json\";\nDateOnly today = DateOnly.ParseExact(Console.ReadLine()!, \"yyyy-MM-dd\");\nint n = int.Parse(Console.ReadLine()!);\nList<Todo> todos = [];\nfor (int i = 0; i < n; i++)\n{\n    switch (Console.ReadLine()!.Split(' '))\n    {\n        case [\"add\", var name, var due]:\n            todos.Add(new Todo(name, DateOnly.ParseExact(due, \"yyyy-MM-dd\"), false));\n            break;\n        case [\"done\", var name]:\n            todos = todos.Select(t => t.Name == name ? t with { Done = true } : t).ToList();\n            break;\n        case [\"save\"]:\n            File.WriteAllText(file, JsonSerializer.Serialize(todos));\n            break;\n        case [\"load\"]:\n            todos = JsonSerializer.Deserialize<List<Todo>>(File.ReadAllText(file)) ?? [];\n            break;\n        case [\"overdue\"]:\n            string late = string.Join(\" \", todos\n                .Where(t => !t.Done && t.Due < today)\n                .OrderBy(t => t.Due)\n                .Select(t => t.Name));\n            Console.WriteLine(late == \"\" ? \"нет\" : late);\n            break;\n    }\n}\nConsole.WriteLine($\"Дел: {todos.Count}, выполнено: {todos.Count(t => t.Done)}\");\n\nrecord Todo(string Name, DateOnly Due, bool Done);",
    "method": "Сериализатор сам умеет сохранять списки записей и даты. Запись неизменяема, поэтому отметка о выполнении создаёт её копию через with. Команды разбирают образцы списков. Сортировка OrderBy устойчивая, и порядок добавления при равных сроках сохраняется без дополнительных усилий.",
    "tests": [
     {
      "input": "2027-01-10\n7\nadd отчёт 2027-01-05\nadd письмо 2027-01-03\nsave\ndone письмо\noverdue\nload\noverdue",
      "expected": "отчёт\nписьмо отчёт\nДел: 2, выполнено: 0"
     },
     {
      "input": "2027-01-10\n5\nadd чай 2027-01-10\nsave\noverdue\nadd сок 2027-01-01\nload",
      "expected": "нет\nДел: 1, выполнено: 0"
     },
     {
      "input": "2027-06-01\n4\nadd a 2027-05-01\nadd b 2027-05-01\ndone a\noverdue",
      "expected": "b\nДел: 2, выполнено: 1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем File.WriteAllText отличается от File.AppendAllText?",
    "o": [
     "Пишет только числа",
     "Стирает старое содержимое",
     "Не создаёт новый файл",
     "Дописывает в начало"
    ],
    "a": 1,
    "e": "WriteAllText заменяет файл целиком, AppendAllText дописывает в конец."
   },
   {
    "q": "Зачем собирать путь через Path.Combine?",
    "o": [
     "Он создаёт недостающие папки",
     "Он ставит верный разделитель",
     "Он проверяет, что файл есть",
     "Он ускоряет чтение файла"
    ],
    "a": 1,
    "e": "В Windows и Linux разделители папок разные, Path.Combine это учитывает."
   },
   {
    "q": "Почему для StreamWriter нужен using?",
    "o": [
     "Иначе файл нельзя создать",
     "Иначе часть текста может не записаться",
     "Иначе текст запишется дважды",
     "Иначе изменится кодировка"
    ],
    "a": 1,
    "e": "Текст копится в памяти и попадает на диск при закрытии."
   },
   {
    "q": "Что возвращает StreamReader.ReadLine() в конце файла?",
    "o": [
     "null",
     "Пустую строку",
     "Исключение",
     "Строку EOF"
    ],
    "a": 0,
    "e": "Поэтому удобна запись while (reader.ReadLine() is string line)."
   },
   {
    "q": "Что означает mm в строке формата даты?",
    "o": [
     "Месяц",
     "Миллисекунды",
     "Название месяца",
     "Минуты"
    ],
    "a": 3,
    "e": "Месяц — большие буквы MM, минуты — маленькие mm."
   },
   {
    "q": "Промежуток равен 27 часам. Чему равны Hours и TotalHours?",
    "o": [
     "3 и 27",
     "27 и 27",
     "27 и 3",
     "0 и 27"
    ],
    "a": 0,
    "e": "Hours показывает часы сверх полных суток, TotalHours — весь промежуток."
   },
   {
    "q": "Как записывать дробные числа в файл для других программ?",
    "o": [
     "В культуре пользователя",
     "В русской культуре",
     "С CultureInfo.InvariantCulture",
     "Без дробной части"
    ],
    "a": 2,
    "e": "Тогда разделитель всегда точка и файл прочитается на любом компьютере."
   },
   {
    "q": "Что делает атрибут [JsonIgnore]?",
    "o": [
     "Пропускает ошибки в тексте",
     "Не записывает свойство в JSON",
     "Удаляет свойство из класса",
     "Игнорирует регистр имён"
    ],
    "a": 1,
    "e": "Так скрывают пароли и другие внутренние данные."
   },
   {
    "q": "Что будет, если передать в Deserialize испорченный текст?",
    "o": [
     "Вернётся null",
     "Вернётся пустой объект",
     "Исключение JsonException",
     "Текст исправится сам"
    ],
    "a": 2,
    "e": "Данные снаружи читают внутри try и ловят JsonException."
   },
   {
    "q": "Сколько байтов занимает русская буква в UTF-8?",
    "o": [
     "2",
     "1",
     "4",
     "8"
    ],
    "a": 0,
    "e": "Латинские буквы занимают один байт, русские — два."
   }
  ]
 },
 {
  "id": "cs-5-1",
  "body": "## Зачем нужна асинхронность\nПрограмма часто ждёт: ответа сервера, чтения файла, результата из базы данных. Такое ожидание для компьютера огромно: за 100 миллисекунд процессор успел бы выполнить сотни миллионов действий.\n\nПредставьте официанта. Он принял заказ и встал у кухни ждать, пока блюдо готово. Остальные столы сидят без внимания. Хороший официант отдаёт заказ и идёт к другим столам, а когда кухня позовёт — возвращается. **Асинхронность** — это поведение хорошего официанта: пока операция идёт, поток занимается другой работой.\n\n**Поток** — это исполнитель, который выполняет команды программы одну за другой. Если он просто стоит и ждёт, говорят, что он **заблокирован**. В программе с окнами заблокированный поток — это «зависшее» окно. На сервере — клиент, которому не хватило исполнителя.\n\n> Асинхронность не делает саму операцию быстрее. Она не даёт тратить поток на ожидание.\n\n## Task и await\nОперация, которая закончится позже, представлена объектом `Task` — задача. Если у неё будет результат, это `Task<T>`. Слово `await` означает «дождись задачи, не занимая поток, и достань результат»:\n```csharp\nConsole.WriteLine(\"Заказываю\");\nstring dish = await CookAsync(\"суп\");\nConsole.WriteLine(dish);\n// Заказываю\n// Готово: суп\n\nasync Task<string> CookAsync(string name)\n{\n    await Task.Delay(50); // изображаем долгую работу\n    return \"Готово: \" + name;\n}\n```\nРазберём метод:\n- `async` разрешает использовать внутри `await`;\n- тип результата — `Task<string>`, а в `return` пишут обычную строку, в задачу её завернёт компилятор;\n- если возвращать нечего, пишут `Task` вместо `void`;\n- имя по традиции заканчивается на `Async`.\n\n`Task.Delay(50)` — задача, которая завершится через 50 миллисекунд. В уроке она заменяет сеть и диск. В настоящих программах на её месте были бы `File.ReadAllTextAsync(путь)` или `client.GetStringAsync(адрес)`.\n\n### Что происходит на await\nДо первого `await` метод выполняется как обычный, сразу. Когда он доходит до незавершённой задачи, управление возвращается тому, кто его вызвал. Остаток метода продолжится, когда задача закончится:\n```csharp\nTask work = WorkAsync();\nConsole.WriteLine(\"2. вызвавший код идёт дальше\");\nawait work;\nConsole.WriteLine(\"4. всё готово\");\n\nasync Task WorkAsync()\n{\n    Console.WriteLine(\"1. начало метода\");\n    await Task.Delay(30);\n    Console.WriteLine(\"3. продолжение после ожидания\");\n}\n```\nПорядок строк — ровно как их номера. Заметьте: вызов `WorkAsync()` **уже запустил** работу. `await` не запускает задачу, а ждёт её.\n\nКомпилятор превращает такой метод в автомат с состояниями: запоминает переменные и место, где остановился. Вы уже видели похожее в `yield return`.\n\n## Task.WhenAll и Task.WhenAny\n### Одновременно, а не по очереди\nЕсли задачи независимы, ждать их по одной невыгодно:\n```csharp\nint a = await LoadAsync(1); // 100 мс\nint b = await LoadAsync(2); // ещё 100 мс\nConsole.WriteLine(a + b); // 30\n\nasync Task<int> LoadAsync(int id)\n{\n    await Task.Delay(100);\n    return id * 10;\n}\n```\nВместе около 200 мс. Запустим обе сразу и подождём вместе с `Task.WhenAll`:\n```csharp\nTask<int> first = LoadAsync(1);\nTask<int> second = LoadAsync(2);\nint[] results = await Task.WhenAll(first, second); // около 100 мс на обе\nConsole.WriteLine(string.Join(\" \", results)); // 10 20\n\nasync Task<int> LoadAsync(int id)\n{\n    await Task.Delay(100);\n    return id * 10;\n}\n```\nРезультаты идут в порядке **задач**, а не в порядке завершения. Для списка удобно соединить это с LINQ:\n```csharp\nint[] ids = [1, 2, 3];\nint[] sizes = await Task.WhenAll(ids.Select(LoadAsync));\nConsole.WriteLine(sizes.Sum()); // 60\n\nasync Task<int> LoadAsync(int id)\n{\n    await Task.Delay(20);\n    return id * 10;\n}\n```\n\n### Кто первый\n`Task.WhenAny` ждёт только одну, самую быструю задачу, и возвращает **её саму**. Поэтому нужен ещё один `await`, чтобы достать результат:\n```csharp\nTask<string> near = AskAsync(\"ближний\", 20);\nTask<string> far = AskAsync(\"дальний\", 200);\nTask<string> winner = await Task.WhenAny(near, far);\nConsole.WriteLine(await winner); // ближний\n\nasync Task<string> AskAsync(string name, int delay)\n{\n    await Task.Delay(delay);\n    return name;\n}\n```\nОстальные задачи при этом не отменяются, они продолжают работать. Чтобы обрабатывать задачи по мере готовности, в .NET 9 добавили `Task.WhenEach`: его перебирают через `await foreach`.\n\n## Отмена: CancellationToken\nПользователь закрыл страницу — продолжать загрузку незачем. Убить задачу снаружи нельзя, её можно только **попросить** остановиться. Для этого есть пара:\n- `CancellationTokenSource` — пульт, у него есть `Cancel()`;\n- `CancellationToken` — сигнал, который передают в методы.\n\n```csharp\nusing var source = new CancellationTokenSource();\nTask work = CountAsync(source.Token);\nawait Task.Delay(20);\nsource.Cancel();\ntry\n{\n    await work;\n}\ncatch (OperationCanceledException)\n{\n    Console.WriteLine(\"Работа отменена\"); // Работа отменена\n}\n\nasync Task CountAsync(CancellationToken token)\n{\n    while (true)\n    {\n        token.ThrowIfCancellationRequested();\n        await Task.Delay(5, token);\n    }\n}\n```\nОтменённая задача бросает `OperationCanceledException`. Это не поломка, а обычный конец, поэтому её ловят отдельно. Токен принимают последним параметром и передают дальше во все вызовы: `Task.Delay(5, token)` прервётся сразу, не дожидаясь конца паузы.\n\nВ долгом вычислении без `await` проверяйте сигнал сами: `token.ThrowIfCancellationRequested()` или свойство `token.IsCancellationRequested`.\n\n### Ограничение времени\nПульт умеет нажать себя сам через заданное время:\n```csharp\nusing var source = new CancellationTokenSource(TimeSpan.FromMilliseconds(30));\ntry\n{\n    await Task.Delay(5000, source.Token);\n}\ncatch (OperationCanceledException)\n{\n    Console.WriteLine(\"Слишком долго\"); // Слишком долго\n}\n```\nЕсли чужой метод не принимает токен, помогает `await task.WaitAsync(время)`: он бросит `TimeoutException`. Сама задача при этом продолжит работу.\n\n## Исключения в задачах\nИсключение из асинхронного метода хранится в задаче и выходит наружу в момент `await`. Ловят его обычным `try`:\n```csharp\ntry\n{\n    await FailAsync();\n}\ncatch (InvalidOperationException e)\n{\n    Console.WriteLine(\"Поймали: \" + e.Message); // Поймали: нет связи\n}\n\nasync Task FailAsync()\n{\n    await Task.Delay(10);\n    throw new InvalidOperationException(\"нет связи\");\n}\n```\nЕсли забыть `await`, исключение останется внутри задачи, и вы о нём не узнаете.\n\n`Task.WhenAll` дожидается **всех** задач, даже если одна упала. Но `await` бросит только первое исключение. Остальные смотрят у самих задач, через свойства `IsFaulted` и `Exception`:\n```csharp\nTask[] tasks = [Job(\"А\", false), Job(\"Б\", true), Job(\"В\", true)];\ntry { await Task.WhenAll(tasks); }\ncatch (Exception e) { Console.WriteLine(e.Message); } // сбой Б\nConsole.WriteLine(tasks.Count(t => t.IsFaulted));         // 2\nConsole.WriteLine(tasks[2].Exception!.InnerException!.Message); // сбой В\n\nasync Task Job(string name, bool fail)\n{\n    await Task.Delay(10);\n    if (fail) throw new Exception(\"сбой \" + name);\n}\n```\nСвойство `Exception` хранит `AggregateException` — обёртку, в которой может быть несколько исключений.\n\n## IAsyncEnumerable\nЧто, если данные приходят порциями, с паузами? Обычный `yield return` не умеет ждать, а `Task<List<T>>` отдаст всё только в конце. `IAsyncEnumerable<T>` соединяет обе идеи: выдаёт элементы по одному и может ждать между ними. Читают его через `await foreach`:\n```csharp\nawait foreach (int page in LoadPagesAsync(3))\n    Console.WriteLine(\"страница \" + page);\n// страница 1\n// страница 2\n// страница 3\n\nasync IAsyncEnumerable<int> LoadPagesAsync(int count)\n{\n    for (int i = 1; i <= count; i++)\n    {\n        await Task.Delay(10); // запрос следующей страницы\n        yield return i;\n    }\n}\n```\nПоследовательность ленивая: если выйти через `break`, следующие страницы не загрузятся. Начиная с .NET 10 к ней можно применять и методы LINQ: `Where`, `Take`, `ToListAsync`.\n\n## Ошибки: async void и .Result\n### async void\nМетод `async void` нельзя дождаться, и его исключение нельзя поймать снаружи — оно обрушит программу:\n```text\nasync void Save() { ... }     // плохо: нельзя ждать, нельзя поймать ошибку\nasync Task SaveAsync() { ... } // правильно\n```\nЕдинственное место для `async void` — обработчики событий в программах с окнами, там этого требует делегат.\n\n### .Result и .Wait()\nСвойство `Result` и метод `Wait()` ждут задачу, **блокируя** поток. Это возвращает нас к официанту, который стоит у кухни. Хуже того, в программах с окнами возможен тупик: поток ждёт задачу, а задача ждёт, когда освободится этот же поток.\n```text\nstring s = LoadAsync().Result;  // плохо: поток заблокирован, возможен тупик\nstring t = await LoadAsync();   // правильно\n```\nПравило простое: **асинхронность до самого верха**. Если внутри метода нужен `await`, сделайте асинхронным и его, и тех, кто его вызывает.\n\n### Другие ошибки\n- `Thread.Sleep` внутри асинхронного метода блокирует поток. Нужен `await Task.Delay`.\n- `await` в цикле там, где запросы независимы. Подумайте о `Task.WhenAll`.\n- Тысяча запросов сразу через `WhenAll` перегрузит сервер. Как ограничить их число, покажет следующий урок.\n- В библиотеках пишут `await task.ConfigureAwait(false)`: продолжению не нужен исходный поток, и тупик с окнами исключён.\n\n## Итоги\n- `Task` — операция, которая закончится позже, `await` ждёт её, не занимая поток.\n- Вызов асинхронного метода сразу начинает работу.\n- `WhenAll` ждёт всех, `WhenAny` — первую.\n- Отмена — это просьба через `CancellationToken`.\n- Исключение выходит наружу при `await`.\n- `IAsyncEnumerable` выдаёт данные порциями.\n- Избегайте `async void`, `.Result` и `.Wait()`.",
  "tasks": [
   {
    "q": "Напишите метод «DoubleAsync(int x)», который ждёт 10 миллисекунд через Task.Delay и возвращает x, умноженное на 2. Дождитесь его и выведите ответ.\n\n\nВходные данные:\nОдно целое число (от -1000 до 1000).\n\n\nВыходные данные:\nДве строки: слово «Считаю» и результат.",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nConsole.WriteLine(\"Считаю\");\n// вызовите DoubleAsync и выведите результат\n\nasync Task<int> DoubleAsync(int x)\n{\n    await Task.Delay(10);\n    return 0; // исправьте\n}",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nConsole.WriteLine(\"Считаю\");\nConsole.WriteLine(await DoubleAsync(n));\n\nasync Task<int> DoubleAsync(int x)\n{\n    await Task.Delay(10);\n    return x * 2;\n}",
    "method": "Метод возвращает Task<int>, а await достаёт из задачи само число. Без await на экран попало бы имя типа задачи.",
    "tests": [
     {
      "input": "5",
      "expected": "Считаю\n10"
     },
     {
      "input": "0",
      "expected": "Считаю\n0"
     },
     {
      "input": "-20",
      "expected": "Считаю\n-40"
     }
    ]
   },
   {
    "q": "Загрузите цены всех товаров одновременно через Task.WhenAll. Метод PriceAsync(товар) ждёт 10 мс и возвращает длину названия, умноженную на 10.\n\n\nВходные данные:\nОдна строка — от 1 до 20 названий через пробел.\n\n\nВыходные данные:\nСтроки «название: цена» в исходном порядке и последняя строка «Итого: s».",
    "lang": "csharp",
    "starter": "string[] items = Console.ReadLine()!.Split(' ');\n\nasync Task<int> PriceAsync(string item)\n{\n    await Task.Delay(10);\n    return item.Length * 10;\n}",
    "solution": "string[] items = Console.ReadLine()!.Split(' ');\nint[] prices = await Task.WhenAll(items.Select(PriceAsync));\nfor (int i = 0; i < items.Length; i++)\n    Console.WriteLine($\"{items[i]}: {prices[i]}\");\nConsole.WriteLine($\"Итого: {prices.Sum()}\");\n\nasync Task<int> PriceAsync(string item)\n{\n    await Task.Delay(10);\n    return item.Length * 10;\n}",
    "method": "Select запускает все задачи, WhenAll ждёт их вместе, поэтому общее время почти равно времени одной. Результаты стоят в порядке задач, и их можно сопоставить с названиями по номеру.",
    "tests": [
     {
      "input": "чай хлеб",
      "expected": "чай: 30\nхлеб: 40\nИтого: 70"
     },
     {
      "input": "a",
      "expected": "a: 10\nИтого: 10"
     },
     {
      "input": "сыр сок молоко",
      "expected": "сыр: 30\nсок: 30\nмолоко: 60\nИтого: 120"
     }
    ]
   },
   {
    "q": "Покажите порядок выполнения. Напишите метод «StepAsync(string name)»: он печатает «имя: начало», ждёт 20 мс и печатает «имя: конец». Запустите его для каждого имени, не дожидаясь предыдущего, затем напечатайте «Все запущены» и дождитесь всех. Чтобы порядок концов был ясен, пусть метод для имени с номером i (с нуля) ждёт 20 + 40·i мс.\n\n\nВходные данные:\nОдна строка — от 1 до 5 имён через пробел.\n\n\nВыходные данные:\nСтроки «имя: начало», затем «Все запущены», затем строки «имя: конец» в том же порядке.",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] names = Console.ReadLine()!.Split(' ');\nList<Task> tasks = [];\nfor (int i = 0; i < names.Length; i++)\n    tasks.Add(StepAsync(names[i], 20 + 40 * i));\nConsole.WriteLine(\"Все запущены\");\nawait Task.WhenAll(tasks);\n\nasync Task StepAsync(string name, int delay)\n{\n    Console.WriteLine($\"{name}: начало\");\n    await Task.Delay(delay);\n    Console.WriteLine($\"{name}: конец\");\n}",
    "method": "До первого await метод работает сразу, при вызове. Поэтому все начала напечатаны раньше строки «Все запущены», а концы — позже, когда закончились паузы.",
    "tests": [
     {
      "input": "А Б",
      "expected": "А: начало\nБ: начало\nВсе запущены\nА: конец\nБ: конец"
     },
     {
      "input": "один",
      "expected": "один: начало\nВсе запущены\nодин: конец"
     },
     {
      "input": "x y z",
      "expected": "x: начало\ny: начало\nz: начало\nВсе запущены\nx: конец\ny: конец\nz: конец"
     }
    ]
   },
   {
    "q": "Данные есть на нескольких серверах. Спросите всех сразу и возьмите самый быстрый ответ через Task.WhenAny.\n\n\nВходные данные:\nВ первой строке число серверов n (от 1 до 5). В следующих n строках — имя сервера и время ответа в десятых долях секунды (целое от 1 до 9) через пробел. Времена разные.\n\n\nВыходные данные:\nОдна строка «Ответил: имя».",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nList<Task<string>> tasks = [];\n\nasync Task<string> AskAsync(string name, int tenths)\n{\n    await Task.Delay(tenths * 100);\n    return name;\n}",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nList<Task<string>> tasks = [];\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    tasks.Add(AskAsync(p[0], int.Parse(p[1])));\n}\nTask<string> fastest = await Task.WhenAny(tasks);\nConsole.WriteLine($\"Ответил: {await fastest}\");\n\nasync Task<string> AskAsync(string name, int tenths)\n{\n    await Task.Delay(tenths * 100);\n    return name;\n}",
    "method": "WhenAny возвращает завершённую задачу, а не её результат. Второй await ничего не ждёт: задача уже закончена, он только достаёт строку.",
    "tests": [
     {
      "input": "3\nМосква 4\nДушанбе 1\nТашкент 6",
      "expected": "Ответил: Душанбе"
     },
     {
      "input": "1\none 2",
      "expected": "Ответил: one"
     },
     {
      "input": "2\na 5\nb 2",
      "expected": "Ответил: b"
     }
    ]
   },
   {
    "q": "Связь ненадёжна. Напишите метод «RetryAsync», который повторяет операцию до успеха, но не больше заданного числа попыток. Операция — «Func<Task<string>>», она падает с исключением InvalidOperationException первые f раз, а потом возвращает «данные».\n\n\nВходные данные:\nДва целых числа через пробел: f — сколько раз операция упадёт (от 0 до 10) и m — наибольшее число попыток (от 1 до 10).\n\n\nВыходные данные:\nНа каждую неудачную попытку строка «Попытка i: сбой» (i с 1). Затем «Успех: данные» или «Не удалось».",
    "lang": "csharp",
    "starter": "int[] p = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint calls = 0;\nFunc<Task<string>> operation = async () =>\n{\n    await Task.Delay(1);\n    if (++calls <= p[0]) throw new InvalidOperationException(\"нет связи\");\n    return \"данные\";\n};",
    "solution": "int[] p = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint calls = 0;\nFunc<Task<string>> operation = async () =>\n{\n    await Task.Delay(1);\n    if (++calls <= p[0]) throw new InvalidOperationException(\"нет связи\");\n    return \"данные\";\n};\nstring? result = await RetryAsync(operation, p[1]);\nConsole.WriteLine(result == null ? \"Не удалось\" : $\"Успех: {result}\");\n\nasync Task<string?> RetryAsync(Func<Task<string>> action, int attempts)\n{\n    for (int i = 1; i <= attempts; i++)\n    {\n        try\n        {\n            return await action();\n        }\n        catch (InvalidOperationException)\n        {\n            Console.WriteLine($\"Попытка {i}: сбой\");\n            await Task.Delay(5);\n        }\n    }\n    return null;\n}",
    "method": "Лямбда тоже бывает асинхронной. Слово await перед action() обязательно: без него метод вернул бы задачу раньше, чем исключение успеет попасть в catch. Между попытками делают паузу, в настоящих программах она растёт с каждым разом.",
    "tests": [
     {
      "input": "2 5",
      "expected": "Попытка 1: сбой\nПопытка 2: сбой\nУспех: данные"
     },
     {
      "input": "0 1",
      "expected": "Успех: данные"
     },
     {
      "input": "3 2",
      "expected": "Попытка 1: сбой\nПопытка 2: сбой\nНе удалось"
     }
    ]
   },
   {
    "q": "Обрабатывайте файлы по очереди, пока пользователь не отменит работу. Метод «ProcessAsync» принимает CancellationToken и перед каждым файлом вызывает ThrowIfCancellationRequested. Отмена происходит сразу после обработки файла с заданным именем.\n\n\nВходные данные:\nВ первой строке от 1 до 20 имён файлов через пробел (все разные). Во второй — имя файла, после которого нажмут отмену, или знак - (отмены не будет).\n\n\nВыходные данные:\nСтроки «Готов: имя». Затем «Отменено, осталось: k», если работа прервана до конца списка, или «Все файлы готовы».",
    "lang": "csharp",
    "starter": "string[] files = Console.ReadLine()!.Split(' ');\nstring stopAfter = Console.ReadLine()!;\nusing var source = new CancellationTokenSource();",
    "solution": "string[] files = Console.ReadLine()!.Split(' ');\nstring stopAfter = Console.ReadLine()!;\nusing var source = new CancellationTokenSource();\nint done = 0;\ntry\n{\n    await ProcessAsync(source.Token);\n    Console.WriteLine(\"Все файлы готовы\");\n}\ncatch (OperationCanceledException)\n{\n    Console.WriteLine($\"Отменено, осталось: {files.Length - done}\");\n}\n\nasync Task ProcessAsync(CancellationToken token)\n{\n    foreach (string file in files)\n    {\n        token.ThrowIfCancellationRequested();\n        await Task.Delay(1, token);\n        done++;\n        Console.WriteLine($\"Готов: {file}\");\n        if (file == stopAfter) source.Cancel();\n    }\n}",
    "method": "Cancel только включает сигнал, метод останавливается сам при следующей проверке. Если отменили после последнего файла, проверок больше нет, и работа считается законченной. OperationCanceledException ловим отдельно: отмена — не поломка.",
    "tests": [
     {
      "input": "a.txt b.txt c.txt\nb.txt",
      "expected": "Готов: a.txt\nГотов: b.txt\nОтменено, осталось: 1"
     },
     {
      "input": "a b\n-",
      "expected": "Готов: a\nГотов: b\nВсе файлы готовы"
     },
     {
      "input": "one two\ntwo",
      "expected": "Готов: one\nГотов: two\nВсе файлы готовы"
     }
    ]
   },
   {
    "q": "Задайте каждой работе предел времени с помощью CancellationTokenSource. Работа — это «Task.Delay(t * 20, token)», предел — limit * 20 миллисекунд.\n\n\nВходные данные:\nВ первой строке целое число limit (от 5 до 10). Во второй — от 1 до 10 целых чисел t через пробел: каждое от 1 до limit - 4 или от limit + 10 до 100.\n\n\nВыходные данные:\nНа каждую работу по порядку строка «t: успела» или «t: слишком долго».",
    "lang": "csharp",
    "starter": "",
    "solution": "int limit = int.Parse(Console.ReadLine()!);\nint[] works = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nforeach (int t in works)\n    Console.WriteLine($\"{t}: {await RunAsync(t)}\");\n\nasync Task<string> RunAsync(int t)\n{\n    using var source = new CancellationTokenSource(limit * 20);\n    try\n    {\n        await Task.Delay(t * 20, source.Token);\n        return \"успела\";\n    }\n    catch (OperationCanceledException)\n    {\n        return \"слишком долго\";\n    }\n}",
    "method": "Каждой работе нужен свой источник отмены: сработавший нельзя использовать снова. Слово using освобождает внутренний таймер. Долгая работа прерывается сразу, её полного времени мы не ждём.",
    "tests": [
     {
      "input": "5\n1 50 1",
      "expected": "1: успела\n50: слишком долго\n1: успела"
     },
     {
      "input": "10\n100",
      "expected": "100: слишком долго"
     },
     {
      "input": "8\n4 2",
      "expected": "4: успела\n2: успела"
     }
    ]
   },
   {
    "q": "Читайте страницы каталога через «IAsyncEnumerable<int[]>». Итератор «PagesAsync» ждёт 5 мс перед каждой страницей, печатает «Загрузка i» и выдаёт до трёх чисел. Складывайте числа и прекратите чтение, как только сумма достигнет цели.\n\n\nВходные данные:\nВ первой строке от 1 до 30 целых чисел через пробел (от 1 до 100) — все данные каталога. Во второй — цель (от 1 до 10000).\n\n\nВыходные данные:\nСтроки «Загрузка i» для загруженных страниц (i с 1), затем «Сумма: s», где s — сумма полностью прочитанных страниц.",
    "lang": "csharp",
    "starter": "int[] data = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint goal = int.Parse(Console.ReadLine()!);\n\nasync IAsyncEnumerable<int[]> PagesAsync()\n{\n    await Task.Delay(5);\n    yield break; // data.Chunk(3) делит данные на страницы\n}",
    "solution": "int[] data = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint goal = int.Parse(Console.ReadLine()!);\nint sum = 0;\nawait foreach (int[] page in PagesAsync())\n{\n    sum += page.Sum();\n    if (sum >= goal) break;\n}\nConsole.WriteLine($\"Сумма: {sum}\");\n\nasync IAsyncEnumerable<int[]> PagesAsync()\n{\n    int number = 0;\n    foreach (int[] page in data.Chunk(3))\n    {\n        await Task.Delay(5);\n        Console.WriteLine($\"Загрузка {++number}\");\n        yield return page;\n    }\n}",
    "method": "Последовательность ленивая: после break итератор больше не продолжается, и лишние страницы не загружаются. С Task<List<int>> пришлось бы ждать весь каталог.",
    "tests": [
     {
      "input": "1 2 3 4 5 6 7\n10",
      "expected": "Загрузка 1\nЗагрузка 2\nСумма: 21"
     },
     {
      "input": "5\n100",
      "expected": "Загрузка 1\nСумма: 5"
     },
     {
      "input": "10 10 10 1 1 1\n30",
      "expected": "Загрузка 1\nСумма: 30"
     }
    ]
   },
   {
    "q": "Запустите все проверки сразу и соберите полный отчёт, даже если часть упала. Проверка — метод «CheckAsync(int n)»: ждёт 5 мс, для отрицательного числа бросает ArgumentException с текстом «отрицательное», для нуля — DivideByZeroException с текстом «ноль», иначе возвращает 100 / n (деление целых).\n\n\nВходные данные:\nОдна строка — от 1 до 20 целых чисел через пробел (от -100 до 100).\n\n\nВыходные данные:\nНа каждое число по порядку строка «n -> результат» или «n -> ошибка: текст». В последней строке «Успешно: a из b».",
    "lang": "csharp",
    "starter": "int[] numbers = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\n\nasync Task<int> CheckAsync(int n)\n{\n    await Task.Delay(5);\n    if (n < 0) throw new ArgumentException(\"отрицательное\");\n    if (n == 0) throw new DivideByZeroException(\"ноль\");\n    return 100 / n;\n}",
    "solution": "int[] numbers = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nTask<int>[] tasks = numbers.Select(CheckAsync).ToArray();\ntry\n{\n    await Task.WhenAll(tasks);\n}\ncatch (Exception)\n{\n    // подробности посмотрим у каждой задачи\n}\nfor (int i = 0; i < tasks.Length; i++)\n{\n    string text = tasks[i].IsFaulted\n        ? \"ошибка: \" + tasks[i].Exception!.InnerException!.Message\n        : (await tasks[i]).ToString();\n    Console.WriteLine($\"{numbers[i]} -> {text}\");\n}\nConsole.WriteLine($\"Успешно: {tasks.Count(t => t.IsCompletedSuccessfully)} из {tasks.Length}\");\n\nasync Task<int> CheckAsync(int n)\n{\n    await Task.Delay(5);\n    if (n < 0) throw new ArgumentException(\"отрицательное\");\n    if (n == 0) throw new DivideByZeroException(\"ноль\");\n    return 100 / n;\n}",
    "method": "WhenAll дожидается всех задач, но await бросает только первое исключение. Поэтому после ожидания смотрим каждую задачу отдельно. ToArray нужен, чтобы Select не запустил проверки второй раз. await для готовой задачи сразу отдаёт результат.",
    "tests": [
     {
      "input": "5 -1 0",
      "expected": "5 -> 20\n-1 -> ошибка: отрицательное\n0 -> ошибка: ноль\nУспешно: 1 из 3"
     },
     {
      "input": "3",
      "expected": "3 -> 33\nУспешно: 1 из 1"
     },
     {
      "input": "0 -5",
      "expected": "0 -> ошибка: ноль\n-5 -> ошибка: отрицательное\nУспешно: 0 из 2"
     }
    ]
   },
   {
    "q": "Сделайте асинхронный кэш — класс «AsyncCache». Метод «GetAsync(string key)» загружает значение (пауза 10 мс, значение — ключ заглавными буквами). Если тот же ключ уже загружен или загружается прямо сейчас, вторая загрузка не начинается: вызывающий получает ту же задачу. Запустите все запросы одновременно.\n\n\nВходные данные:\nОдна строка — от 1 до 50 ключей через пробел (латинские буквы), могут повторяться.\n\n\nВыходные данные:\nТри строки: значения для всех запросов через пробел; «Загрузок: k»; «Из кэша: m», где m — число запросов без новой загрузки.",
    "lang": "csharp",
    "starter": "string[] keys = Console.ReadLine()!.Split(' ');\nvar cache = new AsyncCache();\n\nclass AsyncCache\n{\n    public int Loads { get; private set; }\n    // храните в словаре задачи, а не готовые значения\n}",
    "solution": "string[] keys = Console.ReadLine()!.Split(' ');\nvar cache = new AsyncCache();\nstring[] values = await Task.WhenAll(keys.Select(cache.GetAsync));\nConsole.WriteLine(string.Join(\" \", values));\nConsole.WriteLine($\"Загрузок: {cache.Loads}\");\nConsole.WriteLine($\"Из кэша: {keys.Length - cache.Loads}\");\n\nclass AsyncCache\n{\n    private readonly Dictionary<string, Task<string>> tasks = [];\n    public int Loads { get; private set; }\n\n    public Task<string> GetAsync(string key)\n    {\n        if (!tasks.TryGetValue(key, out Task<string>? task))\n        {\n            task = LoadAsync(key);\n            tasks[key] = task;\n        }\n        return task;\n    }\n\n    private async Task<string> LoadAsync(string key)\n    {\n        Loads++;\n        await Task.Delay(10);\n        return key.ToUpper();\n    }\n}",
    "method": "Если хранить готовые значения, одновременные запросы не увидят друг друга: значение появится только через 10 мс. Задача же существует сразу, и её можно ждать из многих мест. Метод GetAsync сам не ждёт, поэтому слово async ему не нужно. Если запросы идут из нескольких потоков, вместо Dictionary берут потокобезопасный словарь из следующего урока.",
    "tests": [
     {
      "input": "a b a a",
      "expected": "A B A A\nЗагрузок: 2\nИз кэша: 2"
     },
     {
      "input": "key",
      "expected": "KEY\nЗагрузок: 1\nИз кэша: 0"
     },
     {
      "input": "x x x",
      "expected": "X X X\nЗагрузок: 1\nИз кэша: 2"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что даёт асинхронность при ожидании ответа сервера?",
    "o": [
     "Сервер отвечает быстрее",
     "Поток не простаивает во время ожидания",
     "Ответ занимает меньше памяти",
     "Ошибки сети исчезают"
    ],
    "a": 1,
    "e": "Сама операция длится столько же, но поток в это время свободен для другой работы."
   },
   {
    "q": "Какой тип должен вернуть асинхронный метод, который считает int?",
    "o": [
     "int",
     "async int",
     "Task<int>",
     "void"
    ],
    "a": 2,
    "e": "В return пишут число, а компилятор заворачивает его в задачу."
   },
   {
    "q": "Когда начинается работа асинхронного метода?",
    "o": [
     "В момент await",
     "После Task.Run",
     "После выхода из программы",
     "В момент вызова"
    ],
    "a": 3,
    "e": "await только ждёт уже начатую задачу."
   },
   {
    "q": "Три независимых запроса по 1 секунде запущены вместе, их ждут через WhenAll. Сколько это займёт?",
    "o": [
     "Около 3 секунд",
     "Около 1 секунды",
     "Около 0,3 секунды",
     "Около 6 секунд"
    ],
    "a": 1,
    "e": "Паузы идут одновременно, общее время определяет самая долгая задача."
   },
   {
    "q": "Что возвращает await Task.WhenAny(a, b)?",
    "o": [
     "Результаты обеих задач",
     "Номер первой задачи",
     "Задачу, которая завершилась первой",
     "true или false"
    ],
    "a": 2,
    "e": "Чтобы получить результат, нужен ещё один await этой задачи."
   },
   {
    "q": "Что происходит при вызове Cancel()?",
    "o": [
     "Поток немедленно уничтожается",
     "Программа закрывается",
     "Включается сигнал, задача должна его проверить",
     "Задача удаляется из памяти"
    ],
    "a": 2,
    "e": "Отмена — просьба. Метод сам проверяет токен или передаёт его дальше."
   },
   {
    "q": "Почему async void опасен?",
    "o": [
     "Он всегда работает медленнее",
     "Его нельзя дождаться и поймать ошибку",
     "Он не компилируется в новых версиях",
     "Он запускается дважды"
    ],
    "a": 1,
    "e": "Исключение из такого метода обрушит программу. Исключение из правила — обработчики событий."
   },
   {
    "q": "Чем плохо LoadAsync().Result?",
    "o": [
     "Возвращает задачу вместо значения",
     "Теряет результат",
     "Блокирует поток и может вызвать тупик",
     "Запускает метод повторно"
    ],
    "a": 2,
    "e": "Вместо этого пишут await LoadAsync()."
   },
   {
    "q": "Как читают IAsyncEnumerable<T>?",
    "o": [
     "foreach",
     "while (await)",
     "Task.WhenAll",
     "await foreach"
    ],
    "a": 3,
    "e": "await foreach умеет ждать следующий элемент, не занимая поток."
   },
   {
    "q": "Две задачи из WhenAll упали с исключениями. Что бросит await?",
    "o": [
     "Оба исключения по очереди",
     "Только первое исключение",
     "Ничего, ошибки пропадут",
     "Всегда AggregateException"
    ],
    "a": 1,
    "e": "Остальные ошибки доступны через свойство Exception у самих задач."
   }
  ]
 },
 {
  "id": "cs-5-2",
  "body": "## Асинхронность и параллельность\nВ прошлом уроке один исполнитель успевал много, потому что не стоял без дела. Но если задача — тяжёлые вычисления, ждать нечего: процессор занят всё время. Тогда помогают несколько исполнителей сразу. Это **параллельность**.\n\nСравнение с кухней:\n- асинхронность — один повар ставит суп и, пока он варится, режет салат;\n- параллельность — несколько поваров режут салаты одновременно.\n\nСовременный процессор имеет несколько ядер, и каждое может выполнять свой поток. Но вместе с поварами появляется новая проблема: они мешают друг другу, если берут один и тот же нож. Об этом и будет урок.\n\n> Это приложение работает в браузере с одним потоком. Примеры с настоящими потоками показаны как текст: запускайте их на компьютере с установленным .NET. Остальные примеры и все задачи работают здесь.\n\n## Thread и пул потоков\nСамый прямой способ — создать поток вручную:\n```text\nvar thread = new Thread(() => Console.WriteLine(\"Работаю в другом потоке\"));\nthread.Start();   // запустить\nthread.Join();    // дождаться конца\n```\nТак делают редко. Создание потока стоит времени, и каждый занимает около мегабайта памяти. Поэтому в .NET есть **пул потоков** — группа готовых исполнителей. Вы отдаёте работу, свободный поток её берёт, а потом возвращается за следующей. В пул работу отправляет `Task.Run`:\n```csharp\nTask<long> task = Task.Run(() => SumTo(1000));\nConsole.WriteLine(await task); // 500500\n\nlong SumTo(int n)\n{\n    long sum = 0;\n    for (int i = 1; i <= n; i++) sum += i;\n    return sum;\n}\n```\nКогда что выбирать:\n- **ждём** сеть, диск, базу — `async` и `await` без `Task.Run`;\n- **считаем** долго — `Task.Run`, чтобы не занимать главный поток;\n- обрабатываем большой набор данных на всех ядрах — класс `Parallel`.\n\n## Гонка данных и lock\n### Откуда берётся ошибка\nДва потока увеличивают один счётчик по миллиону раз. Ожидаем два миллиона:\n```text\nint counter = 0;\nParallel.For(0, 2_000_000, i => counter++);\nConsole.WriteLine(counter); // каждый раз другое число, например 1 247 903\n```\nПочему? `counter++` — это три действия: прочитать, прибавить, записать. Пусть в счётчике 5. Оба потока прочитали 5, оба получили 6, оба записали 6. Два увеличения, а результат вырос на один. Это **гонка данных**: итог зависит от того, кто успел раньше.\n\nОшибку можно увидеть и на одном потоке, если между чтением и записью стоит `await`:\n```csharp\nint balance = 0;\nawait Task.WhenAll(AddAsync(), AddAsync(), AddAsync());\nConsole.WriteLine(balance); // 1, а не 3\n\nasync Task AddAsync()\n{\n    int old = balance;     // все трое прочитали 0\n    await Task.Delay(10);  // пока один ждёт, работают другие\n    balance = old + 1;     // все трое записали 1\n}\n```\nТакие ошибки коварны: они появляются редко, под нагрузкой, и не повторяются при проверке.\n\n### lock\nУчасток, где нельзя быть двоим, называют **критической секцией**. Его защищает `lock`: внутрь входит один поток, остальные ждут у двери.\n```text\nclass Counter\n{\n    private readonly Lock door = new();   // .NET 9 и новее; раньше писали object\n    private int value;\n\n    public void Add()\n    {\n        lock (door)\n        {\n            value++;\n        }\n    }\n\n    public int Value { get { lock (door) return value; } }\n}\n```\nПравила:\n- объект замка закрытый и `readonly`, отдельный для каждых общих данных;\n- и запись, и **чтение** общих данных идут через один и тот же замок;\n- внутри `lock` делайте как можно меньше: остальные ждут;\n- внутри `lock` нельзя писать `await`, это ошибка компиляции.\n\nЛучшая защита — не иметь общих данных. Пусть каждая задача считает свою часть и **возвращает** результат, а сложит их один поток:\n```csharp\nint[] data = Enumerable.Range(1, 100).ToArray();\nint[] parts = await Task.WhenAll(\n    data.Chunk(25).Select(part => Task.Run(() => part.Sum())));\nConsole.WriteLine(string.Join(\" + \", parts)); // 325 + 950 + 1575 + 2200\nConsole.WriteLine(parts.Sum()); // 5050\n```\n\n## Interlocked\nДля простых действий с одним числом замок не нужен. Класс `Interlocked` выполняет их **атомарно**, то есть как одно неделимое действие:\n```csharp\nint count = 0;\nlong total = 0;\nawait Task.WhenAll(Enumerable.Range(1, 10).Select(i => Task.Run(() =>\n{\n    Interlocked.Increment(ref count);\n    Interlocked.Add(ref total, i);\n})));\nConsole.WriteLine(count + \" \" + total); // 10 55\n```\nСамый важный метод — `CompareExchange(ref x, новое, ожидаемое)`: записать новое, только если сейчас там ожидаемое. Он возвращает то, что было раньше. Так удобно поручить работу ровно одному:\n```csharp\nint started = 0;\nConsole.WriteLine(TryStart()); // True\nConsole.WriteLine(TryStart()); // False\n\nbool TryStart() => Interlocked.CompareExchange(ref started, 1, 0) == 0;\n```\nЕсли нужно изменить два связанных значения, `Interlocked` не поможет: между двумя вызовами вмешается другой поток. Тогда берите `lock`.\n\n## SemaphoreSlim\n`lock` пускает одного и не дружит с `await`. **Семафор** — это турникет со счётчиком: он пускает не больше заданного числа. `WaitAsync` ждёт места, `Release` освобождает его:\n```csharp\nvar gate = new SemaphoreSlim(2); // одновременно не больше двух\nint now = 0, max = 0;\nawait Task.WhenAll(Enumerable.Range(1, 6).Select(DownloadAsync));\nConsole.WriteLine(max); // 2\n\nasync Task DownloadAsync(int id)\n{\n    await gate.WaitAsync();\n    try\n    {\n        now++;\n        max = Math.Max(max, now);\n        await Task.Delay(10);\n        now--;\n    }\n    finally\n    {\n        gate.Release();\n    }\n}\n```\nОсвобождать обязательно в `finally`. Иначе после исключения место пропадёт навсегда, и однажды программа встанет. Здесь `now++` безопасен, потому что поток один; на нескольких потоках понадобился бы `Interlocked`.\n\nСемафор на одно место — это асинхронный замок. Он исправляет пример с балансом:\n```csharp\nvar door = new SemaphoreSlim(1, 1);\nint balance = 0;\nawait Task.WhenAll(AddAsync(), AddAsync(), AddAsync());\nConsole.WriteLine(balance); // 3\n\nasync Task AddAsync()\n{\n    await door.WaitAsync();\n    try\n    {\n        int old = balance;\n        await Task.Delay(10);\n        balance = old + 1;\n    }\n    finally { door.Release(); }\n}\n```\n\n## ConcurrentDictionary\nОбычные `List` и `Dictionary` ломаются, если их меняют несколько потоков: теряются данные или возникает исключение. Для этого есть коллекции из `System.Collections.Concurrent`. Главная — `ConcurrentDictionary`:\n```csharp\nusing System.Collections.Concurrent;\n\nvar votes = new ConcurrentDictionary<string, int>();\nstring[] names = [\"Анна\", \"Олег\", \"Анна\"];\nawait Task.WhenAll(names.Select(n => Task.Run(() =>\n    votes.AddOrUpdate(n, 1, (key, old) => old + 1))));\n\nConsole.WriteLine(votes[\"Анна\"]); // 2\nConsole.WriteLine(votes.GetOrAdd(\"Вера\", 0)); // 0\nConsole.WriteLine(votes.Count); // 3\n```\n- `AddOrUpdate(ключ, начальное, (ключ, старое) => новое)` — добавить или изменить одним действием;\n- `GetOrAdd(ключ, значение)` — взять, а если нет — добавить;\n- `TryAdd`, `TryRemove` — получилось или нет.\n\n> Каждый метод безопасен, но их пара — уже нет. Код «если ContainsKey, то dict[key] = dict[key] + 1» содержит ту же гонку. Используйте один метод AddOrUpdate.\n\nЛямбда может выполниться несколько раз, если потоки столкнулись, поэтому она не должна ничего менять снаружи.\n\nЕсть также `ConcurrentQueue<T>` и `ConcurrentBag<T>`.\n\n## Parallel.ForEachAsync\nКласс `Parallel` сам делит работу между потоками пула. Для вычислений подходят `Parallel.For` и `Parallel.ForEach`, для операций с `await` — `Parallel.ForEachAsync`. Он запускает не больше заданного числа операций сразу:\n```text\nvar options = new ParallelOptions { MaxDegreeOfParallelism = 4 };\nawait Parallel.ForEachAsync(urls, options, async (url, token) =>\n{\n    string page = await client.GetStringAsync(url, token);\n    await SaveAsync(page, token);\n});\n```\nЭто готовая замена паре «`WhenAll` плюс семафор». Порядок обработки не определён, а результаты он не возвращает: складывайте их в потокобезопасную коллекцию.\n\nВ LINQ есть похожее средство — `data.AsParallel().Where(...)`, его называют PLINQ. Помните, что раздача работы тоже стоит времени: на маленьких наборах параллельный код **медленнее** обычного. Измеряйте.\n\n## Channel\nЧасто одни задачи создают данные, а другие обрабатывают. Такую схему называют «производитель — потребитель». Между ними ставят очередь, и лучший её вид в .NET — `Channel<T>`, конвейерная лента:\n```csharp\nusing System.Threading.Channels;\n\nvar channel = Channel.CreateBounded<int>(2); // на ленте не больше двух\nTask producer = ProduceAsync();\n\nawait foreach (int x in channel.Reader.ReadAllAsync())\n    Console.WriteLine(\"обработал \" + x);\nawait producer;\n// обработал 1\n// обработал 2\n// обработал 3\n\nasync Task ProduceAsync()\n{\n    for (int i = 1; i <= 3; i++)\n        await channel.Writer.WriteAsync(i);\n    channel.Writer.Complete(); // больше ничего не будет\n}\n```\n- `CreateBounded(n)` — лента с пределом. Если она полна, `WriteAsync` подождёт. Так быстрый производитель не завалит медленного потребителя и не займёт всю память;\n- `CreateUnbounded` — без предела;\n- `Complete()` сообщает, что данных больше нет. Без него `await foreach` будет ждать вечно.\n\nПотребителей может быть несколько: каждый элемент достанется только одному.\n\n## Взаимная блокировка\n**Взаимная блокировка** (deadlock) — два потока ждут друг друга, и никто не уступает. Первый держит замок А и хочет Б, второй держит Б и хочет А:\n```text\n// Поток 1                 // Поток 2\nlock (a)                   lock (b)\n{                          {\n    lock (b) { ... }           lock (a) { ... }\n}                          }\n```\nПрограмма не падает, она просто замирает. Как этого избежать:\n- берите замки всегда в **одном порядке**. При переводе денег — сначала счёт с меньшим номером, потом с большим;\n- по возможности держите только один замок;\n- не вызывайте чужой код и события внутри `lock`;\n- ставьте предел ожидания: `await gate.WaitAsync(TimeSpan.FromSeconds(5))` вернёт `false`, если не дождался;\n- не блокируйте поток через `.Result` — это тоже источник тупиков.\n\n## Итоги\n- Асинхронность — для ожидания, параллельность — для вычислений.\n- `Task.Run` отправляет работу в пул потоков, `Thread` вручную почти не нужен.\n- Гонка возникает, когда несколько потоков меняют общие данные без защиты.\n- `lock` пускает одного, `Interlocked` атомарно меняет число, `SemaphoreSlim` пускает не больше n и работает с `await`.\n- `ConcurrentDictionary` безопасен, если каждое изменение — один вызов.\n- `Channel<T>` соединяет производителей и потребителей.\n- Берите замки в одном порядке, чтобы не было взаимной блокировки.",
  "tasks": [
   {
    "q": "Разделите массив на части по 3 элемента, для каждой части найдите сумму в отдельной задаче через Task.Run и соберите результаты через WhenAll.\n\n\nВходные данные:\nОдна строка — от 1 до 100 целых чисел через пробел (от -1000 до 1000).\n\n\nВыходные данные:\nДве строки: суммы частей через пробел по порядку и общая сумма.",
    "lang": "csharp",
    "starter": "int[] data = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\n// data.Chunk(3) делит массив на части",
    "solution": "int[] data = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint[] sums = await Task.WhenAll(data.Chunk(3).Select(part => Task.Run(() => part.Sum())));\nConsole.WriteLine(string.Join(\" \", sums));\nConsole.WriteLine(sums.Sum());",
    "method": "Задачи ничего не меняют снаружи, а возвращают результат, поэтому защищать нечего. WhenAll сохраняет порядок частей.",
    "tests": [
     {
      "input": "1 2 3 4 5",
      "expected": "6 9\n15"
     },
     {
      "input": "7",
      "expected": "7\n7"
     },
     {
      "input": "1 1 1 -2 -2 -2 5",
      "expected": "3 -6 5\n2"
     }
    ]
   },
   {
    "q": "Посчитайте в параллельных задачах, сколько чисел чётных, и сумму всех чисел. Для каждого числа запустите Task.Run. Общие счётчики меняйте только через Interlocked.\n\n\nВходные данные:\nОдна строка — от 1 до 100 целых чисел через пробел (от -1000 до 1000).\n\n\nВыходные данные:\nОдна строка: количество чётных и сумма через пробел.",
    "lang": "csharp",
    "starter": "int[] data = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint even = 0;\nlong sum = 0;",
    "solution": "int[] data = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint even = 0;\nlong sum = 0;\nawait Task.WhenAll(data.Select(x => Task.Run(() =>\n{\n    if (x % 2 == 0) Interlocked.Increment(ref even);\n    Interlocked.Add(ref sum, x);\n})));\nConsole.WriteLine($\"{even} {sum}\");",
    "method": "Обычный ++ состоит из чтения, сложения и записи, и на настоящих потоках часть увеличений потерялась бы. Interlocked делает это одним неделимым действием. Слово ref передаёт саму переменную.",
    "tests": [
     {
      "input": "1 2 3 4",
      "expected": "2 10"
     },
     {
      "input": "-3",
      "expected": "0 -3"
     },
     {
      "input": "0 0 10 -5",
      "expected": "3 5"
     }
    ]
   },
   {
    "q": "Покажите гонку данных на бумаге. Потоки увеличивают общий счётчик (сначала 0) на 1. Каждый поток выполняет два шага: чтение счётчика, затем запись прочитанного значения плюс 1. Дан порядок шагов.\n\n\nВходные данные:\nОдна строка — от 2 до 40 латинских букв через пробел. Буква — имя потока. Каждая буква встречается ровно два раза: первый раз это чтение, второй — запись.\n\n\nВыходные данные:\nДве строки: «Получилось: x» и «Потеряно: y», где y — сколько увеличений пропало.",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] steps = Console.ReadLine()!.Split(' ');\nDictionary<string, int> read = [];\nint counter = 0;\nforeach (string thread in steps)\n{\n    if (read.TryGetValue(thread, out int old)) counter = old + 1;\n    else read[thread] = counter;\n}\nConsole.WriteLine($\"Получилось: {counter}\");\nConsole.WriteLine($\"Потеряно: {steps.Length / 2 - counter}\");",
    "method": "Словарь хранит, что прочитал каждый поток. Запись берёт старое прочитанное значение, даже если счётчик с тех пор изменился, — в этом и состоит гонка. Запись затирает чужую работу, и счётчик может даже уменьшиться.",
    "tests": [
     {
      "input": "A B A B",
      "expected": "Получилось: 1\nПотеряно: 1"
     },
     {
      "input": "A A B B",
      "expected": "Получилось: 2\nПотеряно: 0"
     },
     {
      "input": "A B B C C A",
      "expected": "Получилось: 1\nПотеряно: 2"
     }
    ]
   },
   {
    "q": "Ограничьте число одновременных загрузок через SemaphoreSlim. Каждая загрузка ждёт 10 мс. Измерьте, сколько загрузок шло одновременно в самый загруженный момент.\n\n\nВходные данные:\nДва целых числа через пробел: количество загрузок n (от 1 до 30) и предел k (от 1 до 10).\n\n\nВыходные данные:\nДве строки: «Загружено: n» и «Одновременно: m».",
    "lang": "csharp",
    "starter": "int[] p = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nvar gate = new SemaphoreSlim(p[1]);\nint done = 0, now = 0, max = 0;\n\nasync Task LoadAsync(int id)\n{\n    // дождитесь места, измерьте, подождите 10 мс, освободите место\n    await Task.Delay(10);\n}",
    "solution": "int[] p = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nvar gate = new SemaphoreSlim(p[1]);\nint done = 0, now = 0, max = 0;\nawait Task.WhenAll(Enumerable.Range(1, p[0]).Select(LoadAsync));\nConsole.WriteLine($\"Загружено: {done}\");\nConsole.WriteLine($\"Одновременно: {max}\");\n\nasync Task LoadAsync(int id)\n{\n    await gate.WaitAsync();\n    try\n    {\n        now++;\n        max = Math.Max(max, now);\n        await Task.Delay(10);\n        now--;\n        done++;\n    }\n    finally\n    {\n        gate.Release();\n    }\n}",
    "method": "WaitAsync уменьшает число свободных мест или ждёт, Release возвращает место. Блок finally гарантирует освобождение даже при исключении. Если загрузок меньше предела, одновременно идут все.",
    "tests": [
     {
      "input": "6 2",
      "expected": "Загружено: 6\nОдновременно: 2"
     },
     {
      "input": "3 10",
      "expected": "Загружено: 3\nОдновременно: 3"
     },
     {
      "input": "30 1",
      "expected": "Загружено: 30\nОдновременно: 1"
     }
    ]
   },
   {
    "q": "Посчитайте слова в нескольких строках. Каждую строку обрабатывает своя задача, общий результат — ConcurrentDictionary с методом AddOrUpdate.\n\n\nВходные данные:\nВ первой строке число строк n (от 1 до 20). В следующих n строках — слова из маленьких латинских букв через пробел.\n\n\nВыходные данные:\nСтроки «слово: количество» по убыванию количества, при равенстве — по алфавиту (StringComparer.Ordinal).",
    "lang": "csharp",
    "starter": "using System.Collections.Concurrent;\n\nint n = int.Parse(Console.ReadLine()!);\nList<string> lines = [];\nfor (int i = 0; i < n; i++) lines.Add(Console.ReadLine()!);\nvar counts = new ConcurrentDictionary<string, int>();",
    "solution": "using System.Collections.Concurrent;\n\nint n = int.Parse(Console.ReadLine()!);\nList<string> lines = [];\nfor (int i = 0; i < n; i++) lines.Add(Console.ReadLine()!);\nvar counts = new ConcurrentDictionary<string, int>();\nawait Task.WhenAll(lines.Select(line => Task.Run(() =>\n{\n    foreach (string word in line.Split(' '))\n        counts.AddOrUpdate(word, 1, (key, old) => old + 1);\n})));\nforeach (var pair in counts.OrderByDescending(x => x.Value).ThenBy(x => x.Key, StringComparer.Ordinal))\n    Console.WriteLine($\"{pair.Key}: {pair.Value}\");",
    "method": "AddOrUpdate читает и записывает значение одним безопасным действием. Порядок элементов в таком словаре не определён, поэтому перед печатью сортируем.",
    "tests": [
     {
      "input": "2\ntea milk tea\nmilk sugar tea",
      "expected": "tea: 3\nmilk: 2\nsugar: 1"
     },
     {
      "input": "1\nb a",
      "expected": "a: 1\nb: 1"
     },
     {
      "input": "3\nx\nx\ny",
      "expected": "x: 2\ny: 1"
     }
    ]
   },
   {
    "q": "Несколько покупателей одновременно снимают деньги с одного счёта, каждый — одинаковую сумму. Метод сначала проверяет остаток, потом ждёт 5 мс (запрос в банк), потом списывает. Без защиты остаток станет отрицательным. Защитите метод семафором на одно место.\n\n\nВходные данные:\nТри целых числа через пробел: остаток (от 0 до 10000), сумма одного снятия (от 1 до 1000) и число покупателей (от 1 до 30).\n\n\nВыходные данные:\nТри строки: «Успешно: a», «Отказов: b», «Остаток: c».",
    "lang": "csharp",
    "starter": "int[] p = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint balance = p[0];\n// здесь нужен семафор\n\nasync Task<bool> WithdrawAsync(int sum)\n{\n    if (balance < sum) return false;\n    await Task.Delay(5);\n    balance -= sum;\n    return true;\n}",
    "solution": "int[] p = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint balance = p[0];\nvar door = new SemaphoreSlim(1, 1);\nbool[] results = await Task.WhenAll(Enumerable.Range(0, p[2]).Select(i => WithdrawAsync(p[1])));\nConsole.WriteLine($\"Успешно: {results.Count(r => r)}\");\nConsole.WriteLine($\"Отказов: {results.Count(r => !r)}\");\nConsole.WriteLine($\"Остаток: {balance}\");\n\nasync Task<bool> WithdrawAsync(int sum)\n{\n    await door.WaitAsync();\n    try\n    {\n        if (balance < sum) return false;\n        await Task.Delay(5);\n        balance -= sum;\n        return true;\n    }\n    finally\n    {\n        door.Release();\n    }\n}",
    "method": "Проверка и списание должны быть одним целым, поэтому замок берём до проверки. Обычный lock не подошёл бы: внутри него нельзя писать await. При return из try блок finally всё равно выполнится и откроет дверь.",
    "tests": [
     {
      "input": "100 30 5",
      "expected": "Успешно: 3\nОтказов: 2\nОстаток: 10"
     },
     {
      "input": "50 100 2",
      "expected": "Успешно: 0\nОтказов: 2\nОстаток: 50"
     },
     {
      "input": "1000 10 4",
      "expected": "Успешно: 4\nОтказов: 0\nОстаток: 960"
     }
    ]
   },
   {
    "q": "Соедините производителя и потребителя через Channel с пределом 2. Производитель пишет в канал все числа и закрывает его. Потребитель читает числа, печатает квадрат каждого и в конце сумму квадратов.\n\n\nВходные данные:\nОдна строка — от 1 до 50 целых чисел через пробел (от -100 до 100).\n\n\nВыходные данные:\nПо одной строке на число: «n -> квадрат», затем «Сумма: s».",
    "lang": "csharp",
    "starter": "using System.Threading.Channels;\n\nint[] data = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nvar channel = Channel.CreateBounded<int>(2);",
    "solution": "using System.Threading.Channels;\n\nint[] data = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nvar channel = Channel.CreateBounded<int>(2);\nTask producer = ProduceAsync();\nint sum = 0;\nawait foreach (int x in channel.Reader.ReadAllAsync())\n{\n    Console.WriteLine($\"{x} -> {x * x}\");\n    sum += x * x;\n}\nawait producer;\nConsole.WriteLine($\"Сумма: {sum}\");\n\nasync Task ProduceAsync()\n{\n    foreach (int x in data)\n        await channel.Writer.WriteAsync(x);\n    channel.Writer.Complete();\n}",
    "method": "Производителя запускаем, но не ждём сразу: канал вмещает два числа, и без потребителя он остановился бы навсегда. Complete заканчивает цикл чтения. Потребитель один, поэтому порядок чисел сохраняется.",
    "tests": [
     {
      "input": "1 2 3",
      "expected": "1 -> 1\n2 -> 4\n3 -> 9\nСумма: 14"
     },
     {
      "input": "-5",
      "expected": "-5 -> 25\nСумма: 25"
     },
     {
      "input": "0 10 0 -1",
      "expected": "0 -> 0\n10 -> 100\n0 -> 0\n-1 -> 1\nСумма: 101"
     }
    ]
   },
   {
    "q": "Постройте конвейер из трёх ступеней на двух каналах. Первая ступень пишет строки в первый канал. Вторая читает их, пропускает то, что не является целым числом, и пишет числа во второй канал. Третья считает количество, сумму и наибольшее число.\n\n\nВходные данные:\nОдна строка — от 1 до 50 слов через пробел, среди них могут быть целые числа (от -1000 до 1000).\n\n\nВыходные данные:\nОдна строка: «Чисел: a, сумма: b, наибольшее: c» или «Чисел нет».",
    "lang": "csharp",
    "starter": "",
    "solution": "using System.Threading.Channels;\n\nstring[] words = Console.ReadLine()!.Split(' ');\nvar raw = Channel.CreateBounded<string>(4);\nvar numbers = Channel.CreateBounded<int>(4);\nTask first = SendAsync();\nTask second = ParseAsync();\nint count = 0, sum = 0, max = int.MinValue;\nawait foreach (int x in numbers.Reader.ReadAllAsync())\n{\n    count++;\n    sum += x;\n    max = Math.Max(max, x);\n}\nawait Task.WhenAll(first, second);\nConsole.WriteLine(count == 0 ? \"Чисел нет\" : $\"Чисел: {count}, сумма: {sum}, наибольшее: {max}\");\n\nasync Task SendAsync()\n{\n    foreach (string w in words) await raw.Writer.WriteAsync(w);\n    raw.Writer.Complete();\n}\n\nasync Task ParseAsync()\n{\n    await foreach (string w in raw.Reader.ReadAllAsync())\n        if (int.TryParse(w, out int x)) await numbers.Writer.WriteAsync(x);\n    numbers.Writer.Complete();\n}",
    "method": "Каждая ступень закрывает свой выходной канал, когда закончился входной, и конец данных сам проходит по всему конвейеру. Если забыть одно из Complete, следующая ступень будет ждать вечно. Наибольшее начинаем с int.MinValue, чтобы правильно работать с отрицательными числами.",
    "tests": [
     {
      "input": "чай 5 сок -2 10",
      "expected": "Чисел: 3, сумма: 13, наибольшее: 10"
     },
     {
      "input": "a b c",
      "expected": "Чисел нет"
     },
     {
      "input": "-7 2.5 -3",
      "expected": "Чисел: 2, сумма: -10, наибольшее: -3"
     }
    ]
   },
   {
    "q": "Смоделируйте пул потоков. Работы берутся из очереди по порядку. Каждую получает поток, который освободится раньше всех, а если таких несколько — с меньшим номером. Найдите, кто что сделал и когда всё закончится.\n\n\nВходные данные:\nВ первой строке число потоков k (от 1 до 10). Во второй — от 1 до 50 целых чисел через пробел: длительности работ в миллисекундах (от 1 до 1000).\n\n\nВыходные данные:\nДля каждого потока строка «Поток i: номера работ» (потоки и работы считаются с 1, номера через пробел; если работ не было — «Поток i: простой»). Затем «Время: t» — когда закончится последняя работа, и «Ускорение: x» — сумма длительностей, делённая на t, с двумя знаками после точки.",
    "lang": "csharp",
    "starter": "int k = int.Parse(Console.ReadLine()!);\nint[] works = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint[] free = new int[k]; // когда освободится каждый поток",
    "solution": "int k = int.Parse(Console.ReadLine()!);\nint[] works = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint[] free = new int[k];\nList<int>[] jobs = Enumerable.Range(0, k).Select(i => new List<int>()).ToArray();\nfor (int i = 0; i < works.Length; i++)\n{\n    int thread = Array.IndexOf(free, free.Min());\n    free[thread] += works[i];\n    jobs[thread].Add(i + 1);\n}\nfor (int i = 0; i < k; i++)\n    Console.WriteLine($\"Поток {i + 1}: {(jobs[i].Count == 0 ? \"простой\" : string.Join(\" \", jobs[i]))}\");\nint time = free.Max();\nConsole.WriteLine($\"Время: {time}\");\nConsole.WriteLine($\"Ускорение: {(double)works.Sum() / time:F2}\");",
    "method": "Для каждого потока храним момент, когда он освободится. IndexOf находит первый из наименьших, то есть меньший номер. Ускорение редко равно числу потоков: одна длинная работа в конце задерживает всех.",
    "tests": [
     {
      "input": "2\n30 10 20 10",
      "expected": "Поток 1: 1 4\nПоток 2: 2 3\nВремя: 40\nУскорение: 1.75"
     },
     {
      "input": "3\n50",
      "expected": "Поток 1: 1\nПоток 2: простой\nПоток 3: простой\nВремя: 50\nУскорение: 1.00"
     },
     {
      "input": "2\n10 10 100",
      "expected": "Поток 1: 1 3\nПоток 2: 2\nВремя: 110\nУскорение: 1.09"
     }
    ]
   },
   {
    "q": "Определите, возможна ли взаимная блокировка двух потоков. Каждый поток берёт замки по списку и держит их, пока не возьмёт все. Блокировка возможна, если есть момент, когда первый уже взял несколько замков, второй — несколько других, и следующий нужный первому держит второй, а следующий нужный второму держит первый.\n\n\nВходные данные:\nДве строки: списки замков первого и второго потока. В каждой от 1 до 8 разных целых чисел (от 1 до 100) через пробел.\n\n\nВыходные данные:\nВ первой строке «Возможна: x и y», где x — следующий замок, которого ждёт первый поток, y — которого ждёт второй; если моментов несколько, возьмите тот, где первый поток взял меньше замков, затем тот, где второй взял меньше. Если блокировка невозможна, «Безопасно». Во второй строке — безопасный порядок для первого потока: его замки по возрастанию через пробел.",
    "lang": "csharp",
    "starter": "int[] Read() => Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint[] a = Read();\nint[] b = Read();",
    "solution": "int[] Read() => Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint[] a = Read();\nint[] b = Read();\nConsole.WriteLine(Find());\nConsole.WriteLine(string.Join(\" \", a.Order()));\n\nstring Find()\n{\n    for (int i = 1; i < a.Length; i++)\n        for (int j = 1; j < b.Length; j++)\n        {\n            int[] heldA = a[..i], heldB = b[..j];\n            bool reachable = !heldA.Intersect(heldB).Any();\n            if (reachable && heldB.Contains(a[i]) && heldA.Contains(b[j]))\n                return $\"Возможна: {a[i]} и {b[j]}\";\n        }\n    return \"Безопасно\";\n}",
    "method": "Перебираем, сколько замков взял каждый поток. Один замок не могут держать двое, поэтому взятые наборы не должны пересекаться. Тупик есть, если каждый ждёт замок другого. Если оба потока берут замки по возрастанию, такого момента не бывает. Общий первый замок тоже спасает: второй поток не войдёт, пока первый его держит.",
    "tests": [
     {
      "input": "1 2\n2 1",
      "expected": "Возможна: 2 и 1\n1 2"
     },
     {
      "input": "1 2 3\n1 3 2",
      "expected": "Безопасно\n1 2 3"
     },
     {
      "input": "5 7 3\n4 3 9 5",
      "expected": "Возможна: 3 и 5\n3 5 7"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что выбрать для ожидания ответа от базы данных?",
    "o": [
     "async и await",
     "Новый Thread",
     "Parallel.For",
     "lock"
    ],
    "a": 0,
    "e": "При ожидании процессор не нужен, отдельный поток только простаивал бы."
   },
   {
    "q": "Почему counter++ из двух потоков даёт неверный результат?",
    "o": [
     "Это чтение, сложение и запись",
     "Потоки работают с разной скоростью",
     "int слишком мал для двух потоков",
     "Компилятор удаляет лишние сложения"
    ],
    "a": 0,
    "e": "Между чтением и записью может вмешаться другой поток, и его увеличение пропадёт."
   },
   {
    "q": "Что произойдёт, если написать await внутри lock?",
    "o": [
     "Замок откроется на время ожидания",
     "Возникнет взаимная блокировка",
     "Код выполнится как обычно",
     "Ошибка компиляции"
    ],
    "a": 3,
    "e": "Для защиты асинхронного кода берут SemaphoreSlim и WaitAsync."
   },
   {
    "q": "Чем SemaphoreSlim(3) отличается от lock?",
    "o": [
     "Запускает три потока",
     "Ждёт ровно три секунды",
     "Пускает до трёх одновременно",
     "Защищает три переменные"
    ],
    "a": 2,
    "e": "Семафор ограничивает число входов, lock пускает только одного."
   },
   {
    "q": "Где нужно вызывать Release() у семафора?",
    "o": [
     "Перед WaitAsync",
     "В блоке finally",
     "В конце программы",
     "В блоке catch"
    ],
    "a": 1,
    "e": "Тогда место освободится и при исключении, и при обычном завершении."
   },
   {
    "q": "Что делает Interlocked.Increment(ref x)?",
    "o": [
     "Увеличивает x одним неделимым действием",
     "Увеличивает x в новом потоке",
     "Создаёт копию x",
     "Ждёт, пока x изменится"
    ],
    "a": 0,
    "e": "Другой поток не может вмешаться посередине такого действия."
   },
   {
    "q": "Как безопасно увеличить счётчик в ConcurrentDictionary?",
    "o": [
     "dict.AddOrUpdate(key, 1, (k, old) => old + 1)",
     "dict[key] = dict[key] + 1",
     "if (dict.ContainsKey(key)) dict[key]++",
     "dict.TryAdd(key, 1)"
    ],
    "a": 0,
    "e": "Чтение и запись должны быть одним вызовом, иначе между ними возможна гонка."
   },
   {
    "q": "Что сделает WriteAsync, если канал с пределом заполнен?",
    "o": [
     "Подождёт свободного места",
     "Бросит исключение",
     "Удалит старый элемент",
     "Увеличит канал"
    ],
    "a": 0,
    "e": "Поэтому быстрый производитель не переполнит память."
   },
   {
    "q": "Потребитель читает канал через await foreach, но цикл не заканчивается. Что забыли?",
    "o": [
     "Вызвать Release",
     "Создать второй канал",
     "Добавить lock",
     "Вызвать Writer.Complete"
    ],
    "a": 3,
    "e": "Complete сообщает, что данных больше не будет."
   },
   {
    "q": "Как надёжнее всего избежать взаимной блокировки двух замков?",
    "o": [
     "Всегда брать их в одном порядке",
     "Использовать больше потоков",
     "Брать замки в случайном порядке",
     "Держать замки дольше"
    ],
    "a": 0,
    "e": "Тогда невозможно, чтобы два потока держали по замку и ждали друг друга."
   }
  ]
 }
]);
