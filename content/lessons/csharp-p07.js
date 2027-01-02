addLessons("csharp", [
 {
  "id": "cs-5-3",
  "body": "## Зачем думать о памяти\nПрограмма на C# сама выделяет память под объекты и сама её освобождает. Для большинства программ этого достаточно. Но если сервер обрабатывает тысячи запросов в секунду и на каждый создаёт тысячи мелких объектов, уборка начинает занимать заметное время. Ответы приходят с задержкой, хотя процессор занят не вашей логикой, а чисткой памяти.\n\nВ этом уроке вы узнаете, как работает уборка, как вовремя закрывать ресурсы и как обрабатывать данные без лишних объектов.\n\n> Главное правило: сначала напишите понятный код, потом измерьте, и только потом ускоряйте то место, которое действительно тормозит.\n\n## Сборщик мусора и поколения\nВы уже знаете: экземпляры классов, строки и массивы лежат в **куче**. Слово `new` выделяет там место. Освобождает его **сборщик мусора** (garbage collector, GC).\n\nGC ищет объекты, до которых ещё можно добраться: из локальных переменных, статических полей, полей других живых объектов. До кого добраться нельзя, тот мусор, и его память используют заново.\n```csharp\nvar list = new List<int> { 1, 2, 3 };\nlist = new List<int> { 4 }; // до первого списка больше не добраться\nConsole.WriteLine(list[0]); // 4\n```\nПервый список стал мусором. Когда именно его уберут, неизвестно: GC решает сам, обычно когда новым объектам не хватает места.\n\n### Поколения\nЗамечено, что большинство объектов живёт очень недолго: временная строка, список внутри метода. А то, что прожило долго, скорее всего, проживёт ещё. Поэтому объекты делят на **поколения**:\n- поколение 0 — новые объекты; его проверяют часто, и это быстро;\n- поколение 1 — пережившие одну уборку, промежуточная зона;\n- поколение 2 — долгожители: кэши, настройки, общие службы; его проверяют редко, потому что это дорого.\n\nОбъект, переживший уборку своего поколения, переходит в следующее. Когда убирают поколение 1, заодно убирают и 0. Уборка поколения 2 проверяет всё и называется полной.\n\nБольшие объекты, от 85 000 байт, сразу попадают в отдельную область — **кучу больших объектов** (LOH). Её убирают вместе с поколением 2. Поэтому часто создавать большие массивы особенно невыгодно.\n\nПосмотреть на работу GC можно так:\n```text\nConsole.WriteLine(GC.MaxGeneration);          // 2\nConsole.WriteLine(GC.GetGeneration(obj));     // поколение объекта\nConsole.WriteLine(GC.CollectionCount(0));     // сколько раз убирали поколение 0\nConsole.WriteLine(GC.GetTotalMemory(false));  // примерно занято байт\n```\n\n> Не вызывайте GC.Collect() в рабочем коде. Сборщик лучше знает момент, а лишняя полная уборка останавливает программу и переводит временные объекты в старшие поколения.\n\n### Утечка памяти при живом GC\nУтечка в C# возможна: это объект, который вам не нужен, но на него кто-то ссылается. Частые причины: статический список, куда только добавляют; кэш без ограничения размера; подписка на событие, от которой не отписались. Издатель события хранит ссылку на подписчика, и тот не умирает.\n\n## IDisposable и финализаторы\nGC заботится только о памяти. Открытый файл, соединение с базой, сокет — ресурсы операционной системы. Их нужно закрывать сразу, не дожидаясь уборки. Для этого есть интерфейс `IDisposable` и `using`:\n```csharp\nusing (var a = new Resource(\"файл\"))\n{\n    using var b = new Resource(\"сеть\");\n    Console.WriteLine(\"работаем\");\n}\nConsole.WriteLine(\"конец\");\n// открыт файл\n// открыт сеть\n// работаем\n// закрыт сеть\n// закрыт файл\n// конец\n\nclass Resource : IDisposable\n{\n    readonly string name;\n    bool disposed;\n    public Resource(string name)\n    {\n        this.name = name;\n        Console.WriteLine($\"открыт {name}\");\n    }\n    public void Dispose()\n    {\n        if (disposed) return; // второй вызов ничего не делает\n        disposed = true;\n        Console.WriteLine($\"закрыт {name}\");\n    }\n}\n```\nЗакрытие идёт в обратном порядке. Метод `Dispose` должен спокойно переносить повторный вызов, а остальные методы после закрытия обычно бросают `ObjectDisposedException`. Для этого есть готовая проверка: `ObjectDisposedException.ThrowIf(disposed, this)`.\n\nЕсли закрытие само асинхронное, класс реализует `IAsyncDisposable`, а вызывают его через `await using`.\n\n### Финализатор\n**Финализатор** — метод `~ИмяКласса()`. GC вызывает его перед удалением объекта как последнюю страховку:\n```text\nclass NativeBuffer : IDisposable\n{\n    public void Dispose()\n    {\n        Free();\n        GC.SuppressFinalize(this); // страховка больше не нужна\n    }\n    ~NativeBuffer() => Free();\n    void Free() { /* освободить ресурс ОС */ }\n}\n```\nУ финализатора есть минусы: неизвестно, когда он сработает, при завершении программы его могут не вызвать совсем, а объект живёт на одну уборку дольше. Поэтому обычному классу финализатор не нужен. Если внутри лежат только чужие `IDisposable`, достаточно вызвать их `Dispose`. Для ресурсов ОС берут готовый `SafeHandle`.\n\n## Span<T> и Memory<T>\nМетод `Substring` создаёт новую строку и копирует в неё символы. `Span<T>` решает задачу иначе: это **окно** в уже существующую память. Он хранит ссылку на начало и длину, а данные не копирует:\n```csharp\nint[] data = { 10, 20, 30, 40, 50 };\nSpan<int> middle = data.AsSpan(1, 3); // с индекса 1, три элемента\nmiddle[0] = 99;                       // меняем сам массив\nConsole.WriteLine(string.Join(\" \", data)); // 10 99 30 40 50\nConsole.WriteLine(middle.Length);          // 3\n\nSpan<int> tail = middle[1..]; // срез среза, снова без копирования\ntail.Fill(0);\nConsole.WriteLine(string.Join(\" \", data)); // 10 99 0 0 50\n```\nСтроку менять нельзя, поэтому для неё есть вариант только для чтения — `ReadOnlySpan<char>`. Многие методы, например `int.Parse`, умеют принимать его вместо строки:\n```csharp\nstring date = \"2027-01-15\";\nReadOnlySpan<char> s = date; // преобразование без копирования\nint year = int.Parse(s[..4]);\nint month = int.Parse(s[5..7]);\nint day = int.Parse(s[8..]);\nConsole.WriteLine(year + month + day); // 2043\nConsole.WriteLine(s.IndexOf('-'));     // 4\n```\nС `Substring` здесь появились бы три лишние строки, а со срезами — ни одной.\n\n### stackalloc\nМаленький временный буфер можно взять прямо на стеке. Он исчезнет при выходе из метода, GC о нём даже не узнает:\n```csharp\nSpan<int> counts = stackalloc int[10]; // десять нулей\nforeach (char c in \"2027-01-15\")\n    if (char.IsDigit(c)) counts[c - '0']++;\nConsole.WriteLine(counts[0]); // 2\nConsole.WriteLine(counts[1]); // 2\n```\nСтек небольшой, обычно около мегабайта. Поэтому `stackalloc` берут для сотен байт, с заранее известным пределом, и не вызывают в цикле.\n\n### Ограничения и Memory<T>\n`Span<T>` живёт только на стеке. Его нельзя сохранить в поле обычного класса, захватить лямбдой, держать через `await`. Если окно нужно хранить или передавать в асинхронный метод, берут `Memory<T>`, а `Span` получают из него в момент работы:\n```csharp\nbyte[] buffer = new byte[4];\nawait FillAsync(buffer.AsMemory(1, 2));\nConsole.WriteLine(string.Join(\" \", buffer)); // 0 7 7 0\n\nstatic async Task FillAsync(Memory<byte> target)\n{\n    await Task.Delay(1);\n    target.Span.Fill(7);\n}\n```\n\n## ArrayPool<T>\nЕсли большой буфер нужен часто, но ненадолго, его выгодно не создавать, а брать напрокат:\n```csharp\nusing System.Buffers;\n\nint[] rented = ArrayPool<int>.Shared.Rent(100);\ntry\n{\n    Console.WriteLine(rented.Length >= 100); // True\n    Span<int> work = rented.AsSpan(0, 100);  // берём ровно сколько нужно\n    work.Clear();                            // внутри мог остаться чужой мусор\n    work[0] = 5;\n    Console.WriteLine(work[0] + work[99]);   // 5\n}\nfinally\n{\n    ArrayPool<int>.Shared.Return(rented);\n}\n```\nТри важных правила:\n- массив может быть **длиннее**, чем просили, поэтому не используйте `rented.Length` как число данных;\n- в массиве лежат старые значения;\n- после `Return` пользоваться массивом нельзя: он уже может принадлежать другому коду. Если внутри были пароли, верните с `clearArray: true`.\n\n## ref struct\nСам `Span<T>` объявлен как `ref struct` — структура, которой запрещено попадать в кучу. Такой тип можно написать и самому, если ему нужно хранить `Span` в поле:\n```csharp\nvar reader = new WordReader(\"раз два три\");\nwhile (reader.Next())\n    Console.WriteLine(reader.Current.Length);\n// 3\n// 3\n// 3\n\nref struct WordReader\n{\n    ReadOnlySpan<char> rest;\n    public ReadOnlySpan<char> Current { get; private set; }\n    public WordReader(ReadOnlySpan<char> text) { rest = text; }\n\n    public bool Next()\n    {\n        rest = rest.TrimStart(' ');\n        if (rest.Length == 0) return false;\n        int end = rest.IndexOf(' ');\n        if (end < 0) end = rest.Length;\n        Current = rest[..end];\n        rest = rest[end..];\n        return true;\n    }\n}\n```\nТакой разбор не создаёт ни одной строки. Обычный класс со `Span` в поле не соберётся:\n```csharp\nclass Holder\n{\n    Span<int> data; // ошибка компиляции CS8345\n}\n```\n\n## Лишние выделения памяти\nВот самые частые источники ненужных объектов:\n- склеивание строк в цикле: каждый `+=` копирует всё накопленное; берите `StringBuilder`;\n- `Split` и `Substring` там, где хватит среза;\n- упаковка: `object o = 5` или `ArrayList` вместо `List<int>`;\n- `List<T>` без начальной ёмкости: при росте он несколько раз копирует массив; если размер известен, пишите `new List<int>(1000)`;\n- лямбда, которая захватывает переменную в горячем цикле: для захвата создаётся объект;\n- лишний `ToList()` в середине цепочки LINQ.\n\nПосмотрим, что даёт ёмкость:\n```csharp\nvar a = new List<int>();\nint copies = 0, last = a.Capacity;\nfor (int i = 0; i < 100; i++)\n{\n    a.Add(i);\n    if (a.Capacity != last) { copies++; last = a.Capacity; }\n}\nConsole.WriteLine($\"{copies} {last}\"); // 6 128\nConsole.WriteLine(new List<int>(100).Capacity); // 100\n```\nСписок рос шесть раз: 4, 8, 16, 32, 64, 128.\n\n## BenchmarkDotNet\nИзмерять скорость одним `Stopwatch` ненадёжно: первый запуск включает компиляцию, мешают другие программы и GC. Библиотека **BenchmarkDotNet** сама прогревает код, повторяет его много раз и считает статистику. В приложении её нет, но выглядит это так:\n```text\n// dotnet package add BenchmarkDotNet\nusing System.Text;\nusing BenchmarkDotNet.Attributes;\nusing BenchmarkDotNet.Running;\n\nBenchmarkRunner.Run<JoinBench>();\n\n[MemoryDiagnoser] // показать выделенную память\npublic class JoinBench\n{\n    [Params(10, 1000)] public int N;\n\n    [Benchmark(Baseline = true)]\n    public string Plus()\n    {\n        var s = \"\";\n        for (int i = 0; i < N; i++) s += \"x\";\n        return s;\n    }\n\n    [Benchmark]\n    public string Builder()\n    {\n        var sb = new StringBuilder();\n        for (int i = 0; i < N; i++) sb.Append('x');\n        return sb.ToString();\n    }\n}\n// запуск: dotnet run -c Release\n```\nВ отчёте смотрят на столбцы `Mean` (среднее время), `Error` и `StdDev` (разброс), `Ratio` (во сколько раз отличается от базового), `Gen0` (уборки на 1000 вызовов) и `Allocated` (байт на один вызов).\n\nЗамер делают только в режиме **Release**: в Debug оптимизации отключены. Метод должен возвращать результат, иначе компилятор может выбросить «бесполезную» работу.\n\n## Типичные ошибки\n- Оптимизация наугад, без замера.\n- Возврат `Span`, который указывает на `stackalloc` этого же метода: компилятор такое запретит.\n- Забытый `Return` в пул или использование массива после него.\n- Финализатор «на всякий случай».\n- Вызов `GC.Collect()` для «ускорения».\n\n## Итоги\n- GC убирает объекты, до которых нельзя добраться; молодое поколение проверяется чаще.\n- Ресурсы ОС закрывают через `IDisposable` и `using`, финализатор — только страховка.\n- `Span<T>` — окно в память без копирования, `Memory<T>` — то же для полей и `async`.\n- `stackalloc` подходит для маленьких буферов, `ArrayPool<T>` — для больших временных.\n- `ref struct` живёт только на стеке.\n- Скорость и память измеряют BenchmarkDotNet в Release.",
  "tasks": [
   {
    "q": "Найдите сумму двух чисел, записанных через знак «+». Не используйте Split и Substring: возьмите ReadOnlySpan<char> и срезы.\n\n\nВходные данные:\nОдна строка вида 12+30 без пробелов. Числа целые, от 0 до 1000000.\n\nВыходные данные:\nОдно целое число — сумма.",
    "lang": "csharp",
    "starter": "ReadOnlySpan<char> s = Console.ReadLine()!;\nint plus = s.IndexOf('+');\n// возьмите срезы до и после знака и передайте их в int.Parse",
    "solution": "ReadOnlySpan<char> s = Console.ReadLine()!;\nint plus = s.IndexOf('+');\nConsole.WriteLine(int.Parse(s[..plus]) + int.Parse(s[(plus + 1)..]));",
    "method": "IndexOf находит знак, срезы слева и справа указывают на ту же строку. int.Parse принимает ReadOnlySpan<char>, поэтому новые строки не создаются.",
    "tests": [
     {
      "input": "12+30",
      "expected": "42"
     },
     {
      "input": "0+7",
      "expected": "7"
     },
     {
      "input": "999999+1",
      "expected": "1000000"
     }
    ]
   },
   {
    "q": "Посчитайте, сколько раз каждая цифра встречается в строке. Счётчики храните в буфере stackalloc из 10 чисел.\n\n\nВходные данные:\nОдна строка (от 1 до 1000 символов), могут встречаться любые символы.\n\nВыходные данные:\nДля каждой встретившейся цифры по возрастанию строка вида «цифра: количество». Если цифр нет, выведите слово «нет».",
    "lang": "csharp",
    "starter": "string text = Console.ReadLine()!;\nSpan<int> counts = stackalloc int[10];\n// заполните счётчики и выведите те, что больше нуля",
    "solution": "string text = Console.ReadLine()!;\nSpan<int> counts = stackalloc int[10];\nbool any = false;\nforeach (char c in text)\n    if (c >= '0' && c <= '9') counts[c - '0']++;\nfor (int i = 0; i < counts.Length; i++)\n    if (counts[i] > 0)\n    {\n        Console.WriteLine($\"{i}: {counts[i]}\");\n        any = true;\n    }\nif (!any) Console.WriteLine(\"нет\");",
    "method": "Буфер маленький и известного размера, поэтому подходит stackalloc: в куче ничего не появляется. Номер счётчика получаем вычитанием символа '0'.",
    "tests": [
     {
      "input": "дом 12, кв. 21",
      "expected": "1: 2\n2: 2"
     },
     {
      "input": "привет",
      "expected": "нет"
     },
     {
      "input": "9009",
      "expected": "0: 2\n9: 2"
     }
    ]
   },
   {
    "q": "Напишите класс Resource с интерфейсом IDisposable. При создании он печатает «открыт имя», при закрытии «закрыт имя». Откройте все ресурсы по порядку, затем напечатайте «работа» и закройте их в обратном порядке. Повторный вызов Dispose ничего не печатает: для проверки закройте первый ресурс дважды.\n\n\nВходные данные:\nОдна строка — имена ресурсов через пробел (от 1 до 10 слов).\n\nВыходные данные:\nСтроки об открытии по порядку, строка «работа», затем строки о закрытии в обратном порядке.",
    "lang": "csharp",
    "starter": "var names = Console.ReadLine()!.Split(' ');\nvar items = new List<Resource>();\n// откройте, поработайте, закройте\n\nclass Resource : IDisposable\n{\n    public void Dispose()\n    {\n    }\n}",
    "solution": "var names = Console.ReadLine()!.Split(' ');\nvar items = new List<Resource>();\nforeach (var n in names) items.Add(new Resource(n));\nConsole.WriteLine(\"работа\");\nfor (int i = items.Count - 1; i >= 0; i--) items[i].Dispose();\nitems[0].Dispose();\n\nclass Resource : IDisposable\n{\n    readonly string name;\n    bool disposed;\n    public Resource(string name)\n    {\n        this.name = name;\n        Console.WriteLine($\"открыт {name}\");\n    }\n    public void Dispose()\n    {\n        if (disposed) return;\n        disposed = true;\n        Console.WriteLine($\"закрыт {name}\");\n    }\n}",
    "method": "Флаг disposed делает повторное закрытие безвредным. Обратный порядок важен: поздний ресурс может зависеть от раннего, так же работает и вложенный using.",
    "tests": [
     {
      "input": "файл сеть",
      "expected": "открыт файл\nоткрыт сеть\nработа\nзакрыт сеть\nзакрыт файл"
     },
     {
      "input": "база",
      "expected": "открыт база\nработа\nзакрыт база"
     },
     {
      "input": "a b c",
      "expected": "открыт a\nоткрыт b\nоткрыт c\nработа\nзакрыт c\nзакрыт b\nзакрыт a"
     }
    ]
   },
   {
    "q": "Сравните два способа собрать строку из n символов. При s += \"x\" каждый раз создаётся новая строка и в неё записываются все её символы. Сколько символов будет записано всего? При StringBuilder достаточной ёмкости каждый символ записывается один раз, и ещё раз все символы копирует ToString.\n\n\nВходные данные:\nОдно целое число n (от 1 до 1000000).\n\nВыходные данные:\nДве строки: «+=: число» и «StringBuilder: число» — сколько символов записано каждым способом.",
    "lang": "csharp",
    "starter": "",
    "solution": "long n = long.Parse(Console.ReadLine()!);\nConsole.WriteLine($\"+=: {n * (n + 1) / 2}\");\nConsole.WriteLine($\"StringBuilder: {2 * n}\");",
    "method": "На первом шаге записывается 1 символ, на втором 2, на последнем n. Сумма 1 + 2 + ... + n равна n(n + 1) / 2, она растёт как квадрат. Нужен long: для миллиона получается 500 миллиардов.",
    "tests": [
     {
      "input": "10",
      "expected": "+=: 55\nStringBuilder: 20"
     },
     {
      "input": "1",
      "expected": "+=: 1\nStringBuilder: 2"
     },
     {
      "input": "1000000",
      "expected": "+=: 500000500000\nStringBuilder: 2000000"
     }
    ]
   },
   {
    "q": "Возьмите массив из ArrayPool и прочитайте в него числа. Найдите наибольшую сумму трёх соседних чисел, работая только со срезом нужной длины. Верните массив в пул в блоке finally.\n\n\nВходные данные:\nВ первой строке целое число n (от 3 до 1000). Во второй строке n целых чисел через пробел (от -1000 до 1000).\n\nВыходные данные:\nОдно целое число — наибольшая сумма трёх соседних чисел.",
    "lang": "csharp",
    "starter": "using System.Buffers;\n\nint n = int.Parse(Console.ReadLine()!);\nint[] rented = ArrayPool<int>.Shared.Rent(n);\ntry\n{\n    Span<int> data = rented.AsSpan(0, n);\n    // прочитайте числа и найдите ответ\n}\nfinally\n{\n    ArrayPool<int>.Shared.Return(rented);\n}",
    "solution": "using System.Buffers;\n\nint n = int.Parse(Console.ReadLine()!);\nint[] rented = ArrayPool<int>.Shared.Rent(n);\ntry\n{\n    Span<int> data = rented.AsSpan(0, n);\n    var parts = Console.ReadLine()!.Split(' ');\n    for (int i = 0; i < n; i++) data[i] = int.Parse(parts[i]);\n    int best = int.MinValue;\n    for (int i = 0; i + 3 <= data.Length; i++)\n    {\n        int sum = 0;\n        foreach (int x in data.Slice(i, 3)) sum += x;\n        best = Math.Max(best, sum);\n    }\n    Console.WriteLine(best);\n}\nfinally\n{\n    ArrayPool<int>.Shared.Return(rented);\n}",
    "method": "Арендованный массив может быть длиннее n, поэтому сразу берём срез. Slice(i, 3) даёт окно из трёх чисел без копирования. Начальное значение best — наименьшее возможное, иначе отрицательные суммы проиграют нулю.",
    "tests": [
     {
      "input": "5\n1 2 3 4 5",
      "expected": "12"
     },
     {
      "input": "3\n-1 -2 -3",
      "expected": "-6"
     },
     {
      "input": "6\n10 -5 7 7 -20 30",
      "expected": "17"
     }
    ]
   },
   {
    "q": "Переверните каждое слово строки на месте. Порядок слов не меняется. Переведите строку в массив символов методом ToCharArray и переворачивайте срезы через Span: у него есть метод Reverse.\n\n\nВходные данные:\nОдна строка: слова через один пробел (от 1 до 1000 символов).\n\nВыходные данные:\nТа же строка, в которой каждое слово записано наоборот.",
    "lang": "csharp",
    "starter": "",
    "solution": "char[] letters = Console.ReadLine()!.ToCharArray();\nSpan<char> all = letters;\nint start = 0;\nwhile (start < all.Length)\n{\n    int len = all[start..].IndexOf(' ');\n    if (len < 0) len = all.Length - start;\n    all.Slice(start, len).Reverse();\n    start += len + 1;\n}\nConsole.WriteLine(new string(letters));",
    "method": "Ищем пробел в оставшейся части, переворачиваем срез до него и переходим дальше. Reverse меняет сам массив, потому что Span — это окно в него, а не копия.",
    "tests": [
     {
      "input": "мама мыла раму",
      "expected": "амам алым умар"
     },
     {
      "input": "a",
      "expected": "a"
     },
     {
      "input": "один 12 слон",
      "expected": "нидо 21 нолс"
     }
    ]
   },
   {
    "q": "Напишите ref struct NumberReader, который перебирает целые числа в строке и не создаёт строк: метод Next находит следующее число и кладёт его в свойство Value. С его помощью найдите количество чисел и их сумму.\n\n\nВходные данные:\nОдна строка: целые числа от 0 до 1000000 через запятые, вокруг чисел могут быть пробелы. Чисел от 1 до 1000.\n\nВыходные данные:\nДва числа через пробел: количество и сумма.",
    "lang": "csharp",
    "starter": "var reader = new NumberReader(Console.ReadLine()!);\nint count = 0;\nlong sum = 0;\nwhile (reader.Next())\n{\n    // учтите reader.Value\n}\nConsole.WriteLine($\"{count} {sum}\");\n\nref struct NumberReader\n{\n    ReadOnlySpan<char> rest;\n    public int Value { get; private set; }\n    public NumberReader(ReadOnlySpan<char> text) { rest = text; }\n    public bool Next()\n    {\n        return false;\n    }\n}",
    "solution": "var reader = new NumberReader(Console.ReadLine()!);\nint count = 0;\nlong sum = 0;\nwhile (reader.Next())\n{\n    count++;\n    sum += reader.Value;\n}\nConsole.WriteLine($\"{count} {sum}\");\n\nref struct NumberReader\n{\n    ReadOnlySpan<char> rest;\n    public int Value { get; private set; }\n    public NumberReader(ReadOnlySpan<char> text) { rest = text; }\n    public bool Next()\n    {\n        if (rest.Length == 0) return false;\n        int comma = rest.IndexOf(',');\n        ReadOnlySpan<char> part = comma < 0 ? rest : rest[..comma];\n        rest = comma < 0 ? default : rest[(comma + 1)..];\n        Value = int.Parse(part.Trim());\n        return true;\n    }\n}",
    "method": "Поле типа ReadOnlySpan<char> разрешено только в ref struct. После каждого числа окно rest сдвигается за запятую, а когда запятых не осталось, становится пустым. Trim у Span тоже не копирует, а лишь сужает окно.",
    "tests": [
     {
      "input": "1, 2, 3",
      "expected": "3 6"
     },
     {
      "input": "1000000",
      "expected": "1 1000000"
     },
     {
      "input": "10,20 , 30,0",
      "expected": "4 60"
     }
    ]
   },
   {
    "q": "Напишите пул объектов. Метод Rent отдаёт свободный буфер, который вернули последним, а если свободных нет, создаёт новый с очередным номером (с 1). Метод Return принимает буфер обратно, но хранит не больше max свободных, лишние отбрасывает.\n\n\nВходные данные:\nВ первой строке целое число max (от 1 до 100). Во второй строке команды через пробел: rent — взять буфер, return — вернуть буфер, взятый последним из ещё не возвращённых. Возвращать нечего не бывает.\n\nВыходные данные:\nДля каждой команды rent строка «буфер номер». В конце строка «создано: k», где k — сколько буферов создано.",
    "lang": "csharp",
    "starter": "",
    "solution": "int max = int.Parse(Console.ReadLine()!);\nvar pool = new BufferPool(max);\nvar taken = new List<PooledBuffer>();\nforeach (var cmd in Console.ReadLine()!.Split(' '))\n{\n    if (cmd == \"rent\")\n    {\n        var b = pool.Rent();\n        taken.Add(b);\n        Console.WriteLine($\"буфер {b.Id}\");\n    }\n    else\n    {\n        pool.Return(taken[^1]);\n        taken.RemoveAt(taken.Count - 1);\n    }\n}\nConsole.WriteLine($\"создано: {pool.Created}\");\n\nrecord PooledBuffer(int Id);\n\nclass BufferPool(int max)\n{\n    readonly List<PooledBuffer> free = new();\n    public int Created { get; private set; }\n    public PooledBuffer Rent()\n    {\n        if (free.Count == 0) return new PooledBuffer(++Created);\n        var b = free[^1];\n        free.RemoveAt(free.Count - 1);\n        return b;\n    }\n    public void Return(PooledBuffer b)\n    {\n        if (free.Count < max) free.Add(b);\n    }\n}",
    "method": "Пул хранит свободные объекты в списке и отдаёт последний возвращённый: он, скорее всего, ещё находится в быстрой памяти процессора. Ограничение max нужно, чтобы пул сам не стал утечкой памяти.",
    "tests": [
     {
      "input": "2\nrent return rent return rent",
      "expected": "буфер 1\nбуфер 1\nбуфер 1\nсоздано: 1"
     },
     {
      "input": "1\nrent rent return return rent rent",
      "expected": "буфер 1\nбуфер 2\nбуфер 2\nбуфер 3\nсоздано: 3"
     },
     {
      "input": "5\nrent rent rent",
      "expected": "буфер 1\nбуфер 2\nбуфер 3\nсоздано: 3"
     }
    ]
   },
   {
    "q": "Смоделируйте поколения сборщика мусора. Новый объект попадает в поколение 0. Уборка поколения g удаляет ненужные объекты поколений от 0 до g, а выжившие в этих поколениях переходят на одно поколение выше, но не выше второго.\n\n\nВходные данные:\nВ первой строке количество команд n (от 1 до 100). Дальше n строк: «new имя» — создать объект, «drop имя» — объект больше не нужен, «gc g» — уборка поколения g (0, 1 или 2). Имена не повторяются.\n\nВыходные данные:\nПосле каждой команды gc строка: объекты, оставшиеся в памяти, в порядке создания в виде имя:поколение через пробел. Если объектов нет, слово «пусто».",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nvar heap = new List<Obj>();\nfor (int i = 0; i < n; i++)\n{\n    var p = Console.ReadLine()!.Split(' ');\n    if (p[0] == \"new\") heap.Add(new Obj { Name = p[1] });\n    else if (p[0] == \"drop\") heap.First(o => o.Name == p[1]).Alive = false;\n    else\n    {\n        int g = int.Parse(p[1]);\n        heap.RemoveAll(o => o.Gen <= g && !o.Alive);\n        foreach (var o in heap)\n            if (o.Gen <= g) o.Gen = Math.Min(2, o.Gen + 1);\n        Console.WriteLine(heap.Count == 0 ? \"пусто\" : string.Join(\" \", heap.Select(o => $\"{o.Name}:{o.Gen}\")));\n    }\n}\n\nclass Obj\n{\n    public string Name = \"\";\n    public int Gen;\n    public bool Alive = true;\n}",
    "method": "Сначала удаляем мусор проверяемых поколений, потом повышаем выживших. Обратите внимание на ненужный объект в поколении 2: уборка поколения 0 его не трогает, он ждёт полной уборки. Поэтому объекты «средней» жизни самые дорогие.",
    "tests": [
     {
      "input": "5\nnew a\nnew b\ndrop a\ngc 0\ngc 0",
      "expected": "b:1\nb:1"
     },
     {
      "input": "7\nnew cache\ngc 0\ngc 1\ndrop cache\nnew tmp\ngc 1\ngc 2",
      "expected": "cache:1\ncache:2\ncache:2 tmp:1\ntmp:2"
     },
     {
      "input": "3\nnew x\ndrop x\ngc 0",
      "expected": "пусто"
     }
    ]
   },
   {
    "q": "Напишите класс Account, который следит за своим состоянием. Метод Add прибавляет сумму, Dispose закрывает счёт. Обращение к закрытому счёту бросает ObjectDisposedException: используйте ObjectDisposedException.ThrowIf. Исключение поймайте в основной программе. Повторное закрытие ошибкой не считается.\n\n\nВходные данные:\nОдна строка: команды через пробел. Целое число — прибавить его к счёту, слово close — закрыть счёт.\n\nВыходные данные:\nДля каждого числа строка: новый остаток или «счёт закрыт». Для команды close ничего не выводится. В конце строка «ошибок: k» — сколько обращений отклонено.",
    "lang": "csharp",
    "starter": "",
    "solution": "var account = new Account();\nint errors = 0;\nforeach (var cmd in Console.ReadLine()!.Split(' '))\n{\n    if (cmd == \"close\")\n    {\n        account.Dispose();\n        continue;\n    }\n    try\n    {\n        Console.WriteLine(account.Add(int.Parse(cmd)));\n    }\n    catch (ObjectDisposedException)\n    {\n        errors++;\n        Console.WriteLine(\"счёт закрыт\");\n    }\n}\nConsole.WriteLine($\"ошибок: {errors}\");\n\nclass Account : IDisposable\n{\n    long total;\n    bool disposed;\n    public long Add(int sum)\n    {\n        ObjectDisposedException.ThrowIf(disposed, this);\n        total += sum;\n        return total;\n    }\n    public void Dispose() => disposed = true;\n}",
    "method": "ThrowIf проверяет условие и сам создаёт исключение с именем класса. Проверка стоит первой строкой метода, чтобы закрытый объект не успел измениться. Метод Dispose только ставит флаг, поэтому его можно вызывать сколько угодно раз.",
    "tests": [
     {
      "input": "10 20 close 5",
      "expected": "10\n30\nсчёт закрыт\nошибок: 1"
     },
     {
      "input": "close close 1 2",
      "expected": "счёт закрыт\nсчёт закрыт\nошибок: 2"
     },
     {
      "input": "7 -2",
      "expected": "7\n5\nошибок: 0"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Какие объекты удаляет сборщик мусора?",
    "o": [
     "Созданные раньше остальных",
     "Самые большие по размеру",
     "Те, до которых нельзя добраться по ссылкам",
     "Те, у которых вызван Dispose"
    ],
    "a": 2,
    "e": "GC проходит по ссылкам от живых переменных. Dispose закрывает ресурс, но память не освобождает."
   },
   {
    "q": "Почему поколение 0 убирают чаще других?",
    "o": [
     "Большинство новых объектов живёт недолго",
     "В нём лежат самые большие объекты",
     "Оно хранится на диске",
     "В нём находятся статические поля"
    ],
    "a": 0,
    "e": "Среди новых объектов больше всего мусора, а проверка маленькой области проходит быстро."
   },
   {
    "q": "Что происходит при срезе data.AsSpan(1, 3)?",
    "o": [
     "Копируются три элемента в новый массив",
     "Получается окно в тот же массив без копирования",
     "Массив data укорачивается до трёх элементов",
     "Создаётся новый List<T>"
    ],
    "a": 1,
    "e": "Span хранит ссылку и длину, поэтому запись через него меняет исходный массив."
   },
   {
    "q": "Какой тип выбрать, чтобы хранить окно в память через await?",
    "o": [
     "Span<T>",
     "ReadOnlySpan<T>",
     "Memory<T>",
     "stackalloc"
    ],
    "a": 2,
    "e": "Span живёт только на стеке. Memory<T> — обычная структура, её можно хранить в полях и асинхронных методах."
   },
   {
    "q": "Вы вызвали ArrayPool<int>.Shared.Rent(100). Что верно?",
    "o": [
     "Длина массива ровно 100, все элементы равны нулю",
     "Длина может быть меньше 100",
     "Длина не меньше 100, внутри могут быть старые данные",
     "Массив вернётся в пул сам в конце метода"
    ],
    "a": 2,
    "e": "Пул отдаёт подходящий готовый массив. Размер учитывайте сами, возвращайте через Return."
   },
   {
    "q": "Зачем в Dispose вызывают GC.SuppressFinalize(this)?",
    "o": [
     "Чтобы немедленно освободить память объекта",
     "Чтобы запретить повторный вызов Dispose",
     "Чтобы GC не запускал уже ненужный финализатор",
     "Чтобы запустить уборку поколения 2"
    ],
    "a": 2,
    "e": "Ресурс уже закрыт, страховка не нужна, и объект можно убрать за один проход."
   },
   {
    "q": "Что запрещено для ref struct?",
    "o": [
     "Иметь методы и свойства",
     "Быть полем обычного класса",
     "Хранить поле типа Span<T>",
     "Передаваться в метод как параметр"
    ],
    "a": 1,
    "e": "Поле класса лежит в куче, а ref struct туда попадать не может."
   },
   {
    "q": "Почему замеры BenchmarkDotNet запускают с -c Release?",
    "o": [
     "В Debug библиотека не работает с памятью",
     "В Debug отключены оптимизации, и числа не показательны",
     "В Release программа использует больше потоков",
     "Так отчёт получается короче"
    ],
    "a": 1,
    "e": "Пользователи получают Release-сборку, её и нужно измерять."
   },
   {
    "q": "Какой код создаёт больше всего лишних объектов при большом n?",
    "o": [
     "sb.Append(\"x\") в цикле",
     "span[i] = 'x' в цикле",
     "array[i] = 'x' в цикле",
     "s += \"x\" в цикле"
    ],
    "a": 3,
    "e": "Каждое += создаёт новую строку и копирует в неё всё накопленное."
   },
   {
    "q": "Как в C# возникает утечка памяти?",
    "o": [
     "GC случайно пропускает объекты",
     "Ненужный объект остаётся доступен по ссылке",
     "Объект слишком долго находится в поколении 0",
     "Метод завершился раньше времени"
    ],
    "a": 1,
    "e": "Например, он лежит в статическом списке или подписан на событие живого объекта."
   }
  ]
 },
 {
  "id": "cs-5-4",
  "body": "## Программа, которая изучает сама себя\nОбычно вы пишете `user.Name` и точно знаете, что у объекта есть такое свойство. Но как работает `JsonSerializer`? Его авторы ничего не знали о вашем классе, а он находит все свойства и записывает их в JSON.\n\nОтвет — **рефлексия**: возможность во время работы спросить у типа, как он устроен, и обратиться к его частям по имени. На ней построены сериализаторы, тестовые библиотеки и веб-фреймворки. В этом уроке вы научитесь читать устройство типов, добавлять к коду свои пометки и узнаете, почему современный .NET всё чаще заменяет рефлексию генерацией кода.\n\n## Type и typeof\nОписание типа хранит объект класса `Type`. Получить его можно двумя способами:\n```csharp\nType a = typeof(string);     // тип известен при написании кода\nobject value = 42;\nType b = value.GetType();    // настоящий тип объекта во время работы\n\nConsole.WriteLine(a.Name);       // String\nConsole.WriteLine(a.FullName);   // System.String\nConsole.WriteLine(b.Name);       // Int32\nConsole.WriteLine(b.IsValueType); // True\nConsole.WriteLine(b == typeof(int)); // True\n```\n`int` — короткое имя, которое даёт язык, а настоящее имя типа в .NET — `Int32`.\n\nПолезные свойства `Type`: `IsClass`, `IsInterface`, `IsEnum`, `IsAbstract`, `IsGenericType`, `BaseType` (родитель), `Namespace`.\n\nСравните проверки: `x is Animal` верно и для наследников, а `x.GetType() == typeof(Animal)` — только для точного типа. Чтобы спросить о самих типах, есть `IsAssignableFrom`:\n```csharp\nType shape = typeof(IShape);\nConsole.WriteLine(shape.IsAssignableFrom(typeof(Circle))); // True\nConsole.WriteLine(shape.IsAssignableFrom(typeof(string))); // False\n\ninterface IShape { }\nclass Circle : IShape { }\n```\nЧитается так: «можно ли положить `Circle` в переменную типа `IShape`».\n\n## Свойства через рефлексию\nМетод `GetProperties()` возвращает описания открытых свойств. Каждое описание — объект `PropertyInfo`: у него есть имя, тип и методы для чтения и записи.\n```csharp\nusing System.Reflection;\n\nvar book = new Book { Title = \"Муму\", Pages = 48 };\nforeach (PropertyInfo p in typeof(Book).GetProperties())\n    Console.WriteLine($\"{p.Name} ({p.PropertyType.Name}) = {p.GetValue(book)}\");\n// Title (String) = Муму\n// Pages (Int32) = 48\n\nclass Book\n{\n    public string Title { get; set; } = \"\";\n    public int Pages { get; set; }\n}\n```\nКод в цикле ничего не знает о классе `Book`: он сработает с любым объектом.\n\n> Порядок свойств в документации не обещан. Если он важен, отсортируйте свойства по имени или по своей пометке.\n\n### Запись по имени\n`GetProperty(\"Имя\")` находит одно свойство или возвращает `null`. `SetValue` записывает значение. Тип значения должен подходить, поэтому текст сначала преобразуют методом `Convert.ChangeType`:\n```csharp\nvar book = new Book();\nvar prop = typeof(Book).GetProperty(\"Pages\");\nif (prop != null)\n{\n    object value = Convert.ChangeType(\"120\", prop.PropertyType);\n    prop.SetValue(book, value);\n}\nConsole.WriteLine(book.Pages); // 120\nConsole.WriteLine(typeof(Book).GetProperty(\"Color\") == null); // True\n\nclass Book { public int Pages { get; set; } }\n```\n\n### Создание объектов и вызов методов\n`Activator.CreateInstance(type)` создаёт объект через конструктор без параметров, а `MethodInfo.Invoke` вызывает метод. Первый аргумент `Invoke` — объект (`null` для статического метода), второй — массив аргументов:\n```csharp\nType t = typeof(Calculator);\nobject calc = Activator.CreateInstance(t)!;\nvar method = t.GetMethod(\"Add\")!;\nobject? result = method.Invoke(calc, new object[] { 2, 3 });\nConsole.WriteLine(result); // 5\n\nclass Calculator\n{\n    public int Add(int a, int b) => a + b;\n}\n```\nЕсли сам метод бросит исключение, `Invoke` завернёт его в `TargetInvocationException`; настоящая причина лежит в `InnerException`.\n\n### Поиск типов в сборке\n**Сборка** (assembly) — собранный файл программы. Из неё можно получить все типы и, например, найти все реализации интерфейса. Так устроены плагины:\n```csharp\nusing System.Reflection;\n\nvar types = Assembly.GetExecutingAssembly().GetTypes()\n    .Where(t => typeof(ICommand).IsAssignableFrom(t) && !t.IsInterface && !t.IsAbstract)\n    .OrderBy(t => t.Name);\nforeach (var t in types)\n{\n    var command = (ICommand)Activator.CreateInstance(t)!;\n    Console.WriteLine($\"{t.Name}: {command.Run()}\");\n}\n// Hello: привет\n// Time: полдень\n\ninterface ICommand { string Run(); }\nclass Time : ICommand { public string Run() => \"полдень\"; }\nclass Hello : ICommand { public string Run() => \"привет\"; }\n```\n\n### Цена рефлексии\nРефлексия медленнее прямого обращения, а ошибки видны только при запуске: опечатку в `\"Pages\"` компилятор не заметит. Закрытые члены она тоже достаёт, через `BindingFlags.NonPublic`, но это ломает инкапсуляцию. Описания свойств стоит получить один раз и сохранить, а не искать для каждого объекта. Вместо строки с именем там, где можно, пишите `nameof(Book.Pages)`.\n\n## Свои атрибуты\n**Атрибут** — пометка в квадратных скобках над классом, свойством или методом. Вы уже видели их в JSON: `[JsonPropertyName(\"title\")]`. Сам по себе атрибут ничего не делает: это данные, которые кто-то прочитает через рефлексию.\n\nСвой атрибут — это класс-наследник `Attribute`. Имя принято заканчивать словом `Attribute`, при использовании его опускают:\n```csharp\nusing System.Reflection;\n\nforeach (var p in typeof(User).GetProperties())\n{\n    var label = p.GetCustomAttribute<LabelAttribute>();\n    if (label != null)\n        Console.WriteLine($\"{p.Name} -> {label.Text}, обязательно: {label.Required}\");\n}\n// Name -> Имя, обязательно: True\n// City -> Город, обязательно: False\n\n[AttributeUsage(AttributeTargets.Property)]\nclass LabelAttribute : Attribute\n{\n    public string Text { get; }\n    public bool Required { get; set; }\n    public LabelAttribute(string text) { Text = text; }\n}\n\nclass User\n{\n    [Label(\"Имя\", Required = true)] public string Name { get; set; } = \"\";\n    [Label(\"Город\")] public string City { get; set; } = \"\";\n    public int Id { get; set; }\n}\n```\nПараметры конструктора пишут по порядку, остальные открытые свойства — через `Имя = значение`. Значения должны быть известны при компиляции: числа, строки, `bool`, `enum`, `typeof(...)`, массивы из них. Переменную передать нельзя.\n\n`AttributeUsage` говорит, где атрибут разрешён: `Class`, `Method`, `Property` и так далее. Если его можно ставить несколько раз, добавляют `AllowMultiple = true`, а читают методом `GetCustomAttributes`.\n\nПолезные готовые атрибуты:\n- `[Obsolete(\"Используйте NewSave\")]` — компилятор предупредит всех, кто вызывает старый метод;\n- `[Flags]` — значения `enum` можно объединять;\n- `[Conditional(\"DEBUG\")]` — вызовы метода исчезнут из Release-сборки.\n\n## dynamic\nДля переменной типа `dynamic` компилятор не проверяет, есть ли у объекта нужный метод. Проверка переносится на время работы:\n```csharp\ndynamic x = 10;\nConsole.WriteLine(x + 5);     // 15\nx = \"привет\";\nConsole.WriteLine(x + 5);     // привет5\nConsole.WriteLine(x.Length);  // 6\ntry\n{\n    x.Fly();\n}\ncatch (Microsoft.CSharp.RuntimeBinder.RuntimeBinderException)\n{\n    Console.WriteLine(\"такого метода нет\"); // такого метода нет\n}\n```\nНе путайте с `var`: там тип определяет компилятор, и он больше не меняется. С `object` тоже есть разница: для `object` вызов `x.Length` не скомпилируется, нужно приведение.\n\n`dynamic` нужен редко: для Office через COM, скриптов, данных без известной формы. В обычном коде берите обобщения, интерфейсы или сопоставление с образцом: они проверяются при сборке и работают быстрее.\n\n## Генераторы исходного кода\nЧто делать, если нужна гибкость рефлексии, но без её цены? Выполнить анализ **во время сборки**. **Генератор исходного кода** (source generator) подключается к компилятору, читает ваш код и добавляет к нему новые файлы на C#. Они компилируются вместе с программой.\n\nПисать генераторы приходится немногим, а вот готовые встретятся быстро. Вы пишете часть класса со словом `partial`, вторую часть создаёт генератор:\n```text\n// 1. Регулярное выражение разбирается при сборке\npartial class Checks\n{\n    [GeneratedRegex(@\"^\\d{6}$\")]\n    private static partial Regex PostCode();\n}\n\n// 2. JSON без рефлексии\n[JsonSerializable(typeof(Order))]\npartial class AppJson : JsonSerializerContext { }\n// JsonSerializer.Serialize(order, AppJson.Default.Order);\n\n// 3. Быстрые сообщения журнала\nstatic partial class Log\n{\n    [LoggerMessage(Level = LogLevel.Information, Message = \"Заказ {Id} оплачен\")]\n    public static partial void Paid(ILogger logger, int id);\n}\n```\n`partial` разрешает разделить один класс на части. Это обычная возможность языка:\n```csharp\nvar p = new Point3 { X = 1, Y = 2 };\nConsole.WriteLine(p.Sum()); // 3\n\npartial class Point3 { public int X; public int Y; }\npartial class Point3 { public int Sum() => X + Y; }\n```\nГенератор только **добавляет** код, менять написанный вами он не может. Сам генератор — отдельный проект, класс с атрибутом `[Generator]` и интерфейсом `IIncrementalGenerator`. Созданный код можно открыть в редакторе в разделе анализаторов проекта.\n\n## Native AOT\nОбычная программа .NET содержит промежуточный код IL, который JIT-компилятор превращает в машинный при запуске. **Native AOT** (ahead of time) делает это заранее, при публикации:\n```text\n<PropertyGroup>\n  <PublishAot>true</PublishAot>\n</PropertyGroup>\n\ndotnet publish -c Release -r linux-x64\n```\nПолучается самостоятельный файл под одну систему. Он стартует быстрее, занимает меньше памяти и не требует установленного .NET. Это удобно для консольных утилит, контейнеров и облачных функций.\n\nЗа это приходится платить:\n- нельзя загружать сборки во время работы и создавать код на лету;\n- неиспользуемый код вырезается (**trimming**), поэтому рефлексия может не найти тип, на который нет явных ссылок;\n- сборка идёт дольше, для каждой системы нужна своя;\n- часть библиотек не поддерживается.\n\nПри публикации появятся предупреждения вида IL2026 и IL3050. Не отключайте их: они показывают места, которые могут сломаться. Именно поэтому генераторы так важны: сгенерированный код виден компилятору, и ничего лишнего не вырезается.\n\n## Типичные ошибки\n- Рефлексия там, где хватило бы интерфейса или обобщения.\n- Забытая проверка на `null` после `GetProperty` или `GetMethod`.\n- Ожидание, что атрибут сам что-то проверит: его должен кто-то прочитать.\n- `dynamic` вместо понятного типа «чтобы компилятор не ругался».\n\n## Итоги\n- `typeof(T)` и `GetType()` дают описание типа `Type`.\n- `GetProperties`, `GetValue`, `SetValue`, `Invoke` работают с членами по имени.\n- Атрибут — данные о коде; его читают через `GetCustomAttribute<T>()`.\n- `dynamic` откладывает проверку до запуска, берите его в крайнем случае.\n- Генераторы создают код при сборке и заменяют рефлексию.\n- Native AOT даёт быстрый старт, но ограничивает рефлексию.",
  "tasks": [
   {
    "q": "Покажите настоящее имя типа в .NET и скажите, значимый он или ссылочный.\n\n\nВходные данные:\nОдно слово: int, long, double, bool, char или string.\n\nВыходные данные:\nОдна строка: полное имя типа (FullName), двоеточие, пробел и слово «значимый» или «ссылочный».",
    "lang": "csharp",
    "starter": "string word = Console.ReadLine()!;\nType type = word switch\n{\n    \"int\" => typeof(int),\n    // добавьте остальные типы\n    _ => typeof(string)\n};\n// выведите ответ",
    "solution": "string word = Console.ReadLine()!;\nType type = word switch\n{\n    \"int\" => typeof(int),\n    \"long\" => typeof(long),\n    \"double\" => typeof(double),\n    \"bool\" => typeof(bool),\n    \"char\" => typeof(char),\n    _ => typeof(string)\n};\nConsole.WriteLine($\"{type.FullName}: {(type.IsValueType ? \"значимый\" : \"ссылочный\")}\");",
    "method": "typeof даёт описание типа. FullName содержит пространство имён, а IsValueType отличает структуры от классов. Тернарную операцию внутри интерполяции берут в скобки из-за двоеточия.",
    "tests": [
     {
      "input": "int",
      "expected": "System.Int32: значимый"
     },
     {
      "input": "string",
      "expected": "System.String: ссылочный"
     },
     {
      "input": "long",
      "expected": "System.Int64: значимый"
     }
    ]
   },
   {
    "q": "Напишите метод Describe(object obj), который печатает все открытые свойства любого объекта по алфавиту имён. Метод не должен знать, какой объект ему передали.\n\n\nВходные данные:\nОдна строка: слово cat, за ним имя и возраст кота, или слово city, за ним название и население города. Части разделены пробелом.\n\nВыходные данные:\nВ первой строке имя класса (Cat или City). Дальше по строке на свойство: «Имя = значение», по алфавиту имён свойств.",
    "lang": "csharp",
    "starter": "var p = Console.ReadLine()!.Split(' ');\nobject obj = p[0] == \"cat\"\n    ? new Cat { Name = p[1], Age = int.Parse(p[2]) }\n    : new City { Title = p[1], People = int.Parse(p[2]) };\nDescribe(obj);\n\nstatic void Describe(object obj)\n{\n    // используйте obj.GetType().GetProperties()\n}\n\nclass Cat { public string Name { get; set; } = \"\"; public int Age { get; set; } }\nclass City { public string Title { get; set; } = \"\"; public int People { get; set; } }",
    "solution": "var p = Console.ReadLine()!.Split(' ');\nobject obj = p[0] == \"cat\"\n    ? new Cat { Name = p[1], Age = int.Parse(p[2]) }\n    : new City { Title = p[1], People = int.Parse(p[2]) };\nDescribe(obj);\n\nstatic void Describe(object obj)\n{\n    Type type = obj.GetType();\n    Console.WriteLine(type.Name);\n    foreach (var prop in type.GetProperties().OrderBy(x => x.Name))\n        Console.WriteLine($\"{prop.Name} = {prop.GetValue(obj)}\");\n}\n\nclass Cat { public string Name { get; set; } = \"\"; public int Age { get; set; } }\nclass City { public string Title { get; set; } = \"\"; public int People { get; set; } }",
    "method": "GetType возвращает настоящий тип, хотя переменная объявлена как object. Сортировка по имени делает порядок предсказуемым. GetValue читает свойство у переданного объекта.",
    "tests": [
     {
      "input": "cat Барсик 3",
      "expected": "Cat\nAge = 3\nName = Барсик"
     },
     {
      "input": "city Худжанд 200000",
      "expected": "City\nPeople = 200000\nTitle = Худжанд"
     },
     {
      "input": "cat Мурка 0",
      "expected": "Cat\nAge = 0\nName = Мурка"
     }
    ]
   },
   {
    "q": "Загрузите настройки по именам свойств. Класс Settings содержит свойства Host (строка, сначала localhost), Port (целое, сначала 80) и Debug (bool, сначала false). Записывайте значения через рефлексию и Convert.ChangeType.\n\n\nВходные данные:\nВ первой строке количество настроек n (от 1 до 20). Дальше n строк вида Имя=значение. Значение всегда подходит по типу, но такого имени может не быть.\n\nВыходные данные:\nДля каждого неизвестного имени строка «нет свойства Имя». В конце строка: Host, Port и Debug через пробел.",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nvar s = new Settings();\nfor (int i = 0; i < n; i++)\n{\n    var kv = Console.ReadLine()!.Split('=', 2);\n    // найдите свойство kv[0] и запишите в него kv[1]\n}\nConsole.WriteLine($\"{s.Host} {s.Port} {s.Debug}\");\n\nclass Settings\n{\n    public string Host { get; set; } = \"localhost\";\n    public int Port { get; set; } = 80;\n    public bool Debug { get; set; }\n}",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nvar s = new Settings();\nfor (int i = 0; i < n; i++)\n{\n    var kv = Console.ReadLine()!.Split('=', 2);\n    var prop = typeof(Settings).GetProperty(kv[0]);\n    if (prop == null)\n    {\n        Console.WriteLine($\"нет свойства {kv[0]}\");\n        continue;\n    }\n    prop.SetValue(s, Convert.ChangeType(kv[1], prop.PropertyType));\n}\nConsole.WriteLine($\"{s.Host} {s.Port} {s.Debug}\");\n\nclass Settings\n{\n    public string Host { get; set; } = \"localhost\";\n    public int Port { get; set; } = 80;\n    public bool Debug { get; set; }\n}",
    "method": "GetProperty возвращает null для неизвестного имени, это нужно проверить. SetValue не преобразует текст сам, поэтому сначала Convert.ChangeType приводит его к типу свойства. Похоже работает привязка настроек в ASP.NET Core.",
    "tests": [
     {
      "input": "2\nPort=8080\nDebug=true",
      "expected": "localhost 8080 True"
     },
     {
      "input": "2\nColor=red\nHost=example.com",
      "expected": "нет свойства Color\nexample.com 80 False"
     },
     {
      "input": "1\nport=5",
      "expected": "нет свойства port\nlocalhost 80 False"
     }
    ]
   },
   {
    "q": "Создайте атрибут Column с заголовком и номером столбца и напечатайте товар в виде таблицы CSV. Свойства без атрибута в таблицу не попадают. В классе Product: Name — заголовок «Товар», номер 1; Price (целое) — «Цена», номер 3; Count (целое) — «Количество», номер 2; Secret (строка \"x\") — без атрибута.\n\n\nВходные данные:\nОдна строка: название (одно слово), цена и количество через пробел.\n\nВыходные данные:\nДве строки: заголовки и значения. Столбцы идут по номерам, разделитель — точка с запятой.",
    "lang": "csharp",
    "starter": "using System.Reflection;\n\nvar p = Console.ReadLine()!.Split(' ');\nvar item = new Product { Name = p[0], Price = int.Parse(p[1]), Count = int.Parse(p[2]) };\n// соберите столбцы через GetCustomAttribute<ColumnAttribute>()\n\nclass ColumnAttribute : Attribute\n{\n    // заголовок и номер\n}\n\nclass Product\n{\n    public string Name { get; set; } = \"\";\n    public int Price { get; set; }\n    public int Count { get; set; }\n    public string Secret { get; set; } = \"x\";\n}",
    "solution": "using System.Reflection;\n\nvar p = Console.ReadLine()!.Split(' ');\nvar item = new Product { Name = p[0], Price = int.Parse(p[1]), Count = int.Parse(p[2]) };\nvar columns = typeof(Product).GetProperties()\n    .Select(prop => (prop, col: prop.GetCustomAttribute<ColumnAttribute>()))\n    .Where(x => x.col != null)\n    .OrderBy(x => x.col!.Order)\n    .ToList();\nConsole.WriteLine(string.Join(\";\", columns.Select(x => x.col!.Title)));\nConsole.WriteLine(string.Join(\";\", columns.Select(x => x.prop.GetValue(item))));\n\n[AttributeUsage(AttributeTargets.Property)]\nclass ColumnAttribute : Attribute\n{\n    public string Title { get; }\n    public int Order { get; }\n    public ColumnAttribute(string title, int order)\n    {\n        Title = title;\n        Order = order;\n    }\n}\n\nclass Product\n{\n    [Column(\"Товар\", 1)] public string Name { get; set; } = \"\";\n    [Column(\"Цена\", 3)] public int Price { get; set; }\n    [Column(\"Количество\", 2)] public int Count { get; set; }\n    public string Secret { get; set; } = \"x\";\n}",
    "method": "Для каждого свойства получаем пару «свойство и атрибут», отбрасываем пары без атрибута и сортируем по номеру. Вид таблицы описан прямо рядом со свойствами, а код вывода подойдёт любому классу.",
    "tests": [
     {
      "input": "Чай 120 5",
      "expected": "Товар;Количество;Цена\nЧай;5;120"
     },
     {
      "input": "Кофе 0 0",
      "expected": "Товар;Количество;Цена\nКофе;0;0"
     },
     {
      "input": "Tea 7 100",
      "expected": "Товар;Количество;Цена\nTea;100;7"
     }
    ]
   },
   {
    "q": "Сделайте проверку данных на атрибутах. Атрибут Between хранит наименьшее и наибольшее допустимое целое значение. Метод Validate проверяет все свойства с этим атрибутом у любого объекта. В классе Player: Age от 7 до 99, Level от 1 до 50, Score от 0 до 1000.\n\n\nВходные данные:\nТри целых числа через пробел: Age, Level, Score.\n\nВыходные данные:\nДля каждой ошибки строка «Имя: значение не от min до max», по алфавиту имён свойств. Если ошибок нет, слово «верно».",
    "lang": "csharp",
    "starter": "",
    "solution": "using System.Reflection;\n\nvar v = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nvar errors = Validate(new Player { Age = v[0], Level = v[1], Score = v[2] });\nConsole.WriteLine(errors.Count == 0 ? \"верно\" : string.Join(\"\\n\", errors));\n\nstatic List<string> Validate(object obj)\n{\n    var errors = new List<string>();\n    foreach (var p in obj.GetType().GetProperties().OrderBy(x => x.Name))\n    {\n        var rule = p.GetCustomAttribute<BetweenAttribute>();\n        if (rule == null) continue;\n        int value = (int)p.GetValue(obj)!;\n        if (value < rule.Min || value > rule.Max)\n            errors.Add($\"{p.Name}: {value} не от {rule.Min} до {rule.Max}\");\n    }\n    return errors;\n}\n\nclass BetweenAttribute : Attribute\n{\n    public int Min { get; }\n    public int Max { get; }\n    public BetweenAttribute(int min, int max) { Min = min; Max = max; }\n}\n\nclass Player\n{\n    [Between(7, 99)] public int Age { get; set; }\n    [Between(1, 50)] public int Level { get; set; }\n    [Between(0, 1000)] public int Score { get; set; }\n}",
    "method": "Атрибут только хранит границы, проверяет их метод Validate. GetValue возвращает object, поэтому нужно приведение к int. Так же устроены готовые атрибуты проверки, например Range в ASP.NET Core.",
    "tests": [
     {
      "input": "10 5 100",
      "expected": "верно"
     },
     {
      "input": "5 60 1000",
      "expected": "Age: 5 не от 7 до 99\nLevel: 60 не от 1 до 50"
     },
     {
      "input": "7 50 -1",
      "expected": "Score: -1 не от 0 до 1000"
     }
    ]
   },
   {
    "q": "Напишите один метод Twice(dynamic x), который возвращает x + x. Вызовите его с целым числом, дробным числом или строкой: какой тип подойдёт, такое и будет сложение.\n\n\nВходные данные:\nОдна строка: слово int, double или string, пробел и значение без пробелов.\n\nВыходные данные:\nДве строки: результат сложения и имя типа результата (Name).",
    "lang": "csharp",
    "starter": "",
    "solution": "var p = Console.ReadLine()!.Split(' ');\ndynamic value = p[0] switch\n{\n    \"int\" => (object)int.Parse(p[1]),\n    \"double\" => double.Parse(p[1]),\n    _ => p[1]\n};\ndynamic result = Twice(value);\nConsole.WriteLine(result);\nConsole.WriteLine(result.GetType().Name);\n\nstatic dynamic Twice(dynamic x) => x + x;",
    "method": "Какой именно плюс выполнить, решается во время работы по настоящему типу. Приведение первой ветви к object нужно, чтобы выражение switch не превратило int в double. Для чисел в новом коде лучше обобщённая математика с INumber<T>.",
    "tests": [
     {
      "input": "int 21",
      "expected": "42\nInt32"
     },
     {
      "input": "string ха",
      "expected": "хаха\nString"
     },
     {
      "input": "double 1.25",
      "expected": "2.5\nDouble"
     }
    ]
   },
   {
    "q": "Сделайте обработчик команд. Методы класса Bot помечены атрибутом Command с именем команды: hi — Hello возвращает «Привет, аргумент!», up — Shout возвращает аргумент большими буквами, len — Size возвращает длину аргумента. Каждый метод принимает и возвращает строку. Находите метод по атрибуту через рефлексию, а не цепочкой условий.\n\n\nВходные данные:\nВ первой строке количество команд n (от 1 до 50). Дальше n строк: имя команды и аргумент (одно слово) через пробел.\n\nВыходные данные:\nn строк: ответ команды или «нет команды имя».",
    "lang": "csharp",
    "starter": "using System.Reflection;\n\nvar bot = new Bot();\n// соберите словарь: имя команды -> MethodInfo\nint n = int.Parse(Console.ReadLine()!);\n\nclass CommandAttribute : Attribute\n{\n    public string Name { get; }\n    public CommandAttribute(string name) { Name = name; }\n}\n\nclass Bot\n{\n    [Command(\"hi\")] public string Hello(string s) => $\"Привет, {s}!\";\n}",
    "solution": "using System.Reflection;\n\nvar bot = new Bot();\nvar commands = new Dictionary<string, MethodInfo>();\nforeach (var m in typeof(Bot).GetMethods())\n{\n    var attr = m.GetCustomAttribute<CommandAttribute>();\n    if (attr != null) commands[attr.Name] = m;\n}\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    var p = Console.ReadLine()!.Split(' ');\n    if (commands.TryGetValue(p[0], out var method))\n        Console.WriteLine(method.Invoke(bot, new object[] { p[1] }));\n    else\n        Console.WriteLine($\"нет команды {p[0]}\");\n}\n\n[AttributeUsage(AttributeTargets.Method)]\nclass CommandAttribute : Attribute\n{\n    public string Name { get; }\n    public CommandAttribute(string name) { Name = name; }\n}\n\nclass Bot\n{\n    [Command(\"hi\")] public string Hello(string s) => $\"Привет, {s}!\";\n    [Command(\"up\")] public string Shout(string s) => s.ToUpper();\n    [Command(\"len\")] public string Size(string s) => s.Length.ToString();\n}",
    "method": "Словарь строим один раз, а не ищем метод для каждой команды. GetMethods вернёт и методы object, но атрибута у них нет. Новая команда добавляется одним методом, остальной код не меняется. Так ASP.NET Core находит методы контроллеров.",
    "tests": [
     {
      "input": "3\nhi Анна\nup мяу\nlen слово",
      "expected": "Привет, Анна!\nМЯУ\n5"
     },
     {
      "input": "1\nfly высоко",
      "expected": "нет команды fly"
     },
     {
      "input": "2\nlen a\nHello b",
      "expected": "1\nнет команды Hello"
     }
    ]
   },
   {
    "q": "Найдите все фигуры программы сами. В программе есть интерфейс IFigure с методом Area(int a) и классы Square (a * a), Cube (6 * a * a — площадь поверхности) и Strip (10 * a). Получите из сборки все классы с этим интерфейсом, создайте объекты через Activator и посчитайте площади.\n\n\nВходные данные:\nОдно целое число a (от 1 до 1000).\n\nВыходные данные:\nПо строке на класс «Имя площадь», по возрастанию площади. При равной площади — по алфавиту имён. В последней строке «классов: k».",
    "lang": "csharp",
    "starter": "",
    "solution": "using System.Reflection;\n\nint a = int.Parse(Console.ReadLine()!);\nvar figures = Assembly.GetExecutingAssembly().GetTypes()\n    .Where(t => typeof(IFigure).IsAssignableFrom(t) && !t.IsInterface && !t.IsAbstract)\n    .Select(t => (t.Name, Area: ((IFigure)Activator.CreateInstance(t)!).Area(a)))\n    .OrderBy(x => x.Area).ThenBy(x => x.Name)\n    .ToList();\nforeach (var f in figures) Console.WriteLine($\"{f.Name} {f.Area}\");\nConsole.WriteLine($\"классов: {figures.Count}\");\n\ninterface IFigure { int Area(int a); }\nclass Square : IFigure { public int Area(int a) => a * a; }\nclass Cube : IFigure { public int Area(int a) => 6 * a * a; }\nclass Strip : IFigure { public int Area(int a) => 10 * a; }",
    "method": "Интерфейс сам себе тоже подходит, поэтому его отбрасываем условием !t.IsInterface. Если добавить новый класс фигуры, он появится в ответе без изменений в основном коде. Но при Native AOT такой поиск ненадёжен: неиспользуемые типы могут быть вырезаны.",
    "tests": [
     {
      "input": "2",
      "expected": "Square 4\nStrip 20\nCube 24\nклассов: 3"
     },
     {
      "input": "10",
      "expected": "Square 100\nStrip 100\nCube 600\nклассов: 3"
     },
     {
      "input": "1",
      "expected": "Square 1\nCube 6\nStrip 10\nклассов: 3"
     }
    ]
   },
   {
    "q": "Напишите маленький генератор кода. По описанию класса он печатает готовый текст класса на C# с методом Print, который обращается к свойствам напрямую, без рефлексии.\n\n\nВходные данные:\nВ первой строке имя класса. Во второй строке от 1 до 10 свойств через пробел в виде имя:тип.\n\nВыходные данные:\nТекст класса. Строка «partial class Имя», строка «{», по строке на свойство «    public тип Имя { get; set; }», строка «    public string Print() => $\"Имя={Имя}; Имя={Имя}\";», строка «}». Отступ — 4 пробела, части внутри Print разделены точкой с запятой и пробелом.",
    "lang": "csharp",
    "starter": "string name = Console.ReadLine()!;\nvar props = Console.ReadLine()!.Split(' ').Select(x => x.Split(':')).ToList();\nConsole.WriteLine($\"partial class {name}\");\nConsole.WriteLine(\"{\");\n// свойства и метод Print; в интерполяции фигурная скобка пишется дважды: {{\nConsole.WriteLine(\"}\");",
    "solution": "string name = Console.ReadLine()!;\nvar props = Console.ReadLine()!.Split(' ').Select(x => x.Split(':')).ToList();\nConsole.WriteLine($\"partial class {name}\");\nConsole.WriteLine(\"{\");\nforeach (var p in props)\n    Console.WriteLine($\"    public {p[1]} {p[0]} {{ get; set; }}\");\nvar body = string.Join(\"; \", props.Select(p => p[0] + \"={\" + p[0] + \"}\"));\nConsole.WriteLine(\"    public string Print() => $\\\"\" + body + \"\\\";\");\nConsole.WriteLine(\"}\");",
    "method": "Генератор — это программа, которая печатает программу. Сложность только в скобках и кавычках: внутри интерполяции {{ даёт одну скобку, кавычку экранируем как \\\". Настоящие генераторы получают описание класса не из ввода, а от компилятора.",
    "tests": [
     {
      "input": "Point\nX:int Y:int",
      "expected": "partial class Point\n{\n    public int X { get; set; }\n    public int Y { get; set; }\n    public string Print() => $\"X={X}; Y={Y}\";\n}"
     },
     {
      "input": "User\nName:string",
      "expected": "partial class User\n{\n    public string Name { get; set; }\n    public string Print() => $\"Name={Name}\";\n}"
     },
     {
      "input": "Order\nId:long Total:decimal Paid:bool",
      "expected": "partial class Order\n{\n    public long Id { get; set; }\n    public decimal Total { get; set; }\n    public bool Paid { get; set; }\n    public string Print() => $\"Id={Id}; Total={Total}; Paid={Paid}\";\n}"
     }
    ]
   },
   {
    "q": "Напишите обобщённый метод Map<T>(object source), который создаёт объект T и копирует в него свойства с одинаковыми именами и одинаковыми типами. Переведите User (Id — int, Name — string, Age — int, Password — string) в UserDto (Id — int, Name — string, Age — string со значением «?», City — string со значением «не указан»).\n\n\nВходные данные:\nОдна строка: номер, имя, возраст и пароль через пробел.\n\nВыходные данные:\nДве строки. В первой свойства UserDto: Id, Name, Age и City через запятую и пробел. Во второй «скопировано: k» — сколько свойств скопировано.",
    "lang": "csharp",
    "starter": "",
    "solution": "var p = Console.ReadLine()!.Split(' ');\nvar user = new User { Id = int.Parse(p[0]), Name = p[1], Age = int.Parse(p[2]), Password = p[3] };\nvar dto = Mapper.Map<UserDto>(user);\nConsole.WriteLine($\"{dto.Id}, {dto.Name}, {dto.Age}, {dto.City}\");\nConsole.WriteLine($\"скопировано: {Mapper.Copied}\");\n\nstatic class Mapper\n{\n    public static int Copied { get; private set; }\n\n    public static T Map<T>(object source) where T : new()\n    {\n        var target = new T();\n        foreach (var to in typeof(T).GetProperties())\n        {\n            var from = source.GetType().GetProperty(to.Name);\n            if (from == null || from.PropertyType != to.PropertyType) continue;\n            to.SetValue(target, from.GetValue(source));\n            Copied++;\n        }\n        return target;\n    }\n}\n\nclass User\n{\n    public int Id { get; set; }\n    public string Name { get; set; } = \"\";\n    public int Age { get; set; }\n    public string Password { get; set; } = \"\";\n}\n\nclass UserDto\n{\n    public int Id { get; set; }\n    public string Name { get; set; } = \"\";\n    public string Age { get; set; } = \"?\";\n    public string City { get; set; } = \"не указан\";\n}",
    "method": "Перебираем свойства результата и ищем такое же в источнике. Age совпадает по имени, но не по типу, поэтому остаётся прежним: молчаливый пропуск — известная беда автоматического копирования. Пароль в результат не попадает, потому что в UserDto его нет.",
    "tests": [
     {
      "input": "1 Анна 20 qwerty",
      "expected": "1, Анна, ?, не указан\nскопировано: 2"
     },
     {
      "input": "77 Bob 5 x",
      "expected": "77, Bob, ?, не указан\nскопировано: 2"
     },
     {
      "input": "0 Зарина 99 secret",
      "expected": "0, Зарина, ?, не указан\nскопировано: 2"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем typeof отличается от GetType()?",
    "o": [
     "typeof работает только для чисел",
     "typeof берёт имя типа, а GetType() вызывают у объекта",
     "typeof возвращает строку с именем",
     "Ничем, это одно и то же"
    ],
    "a": 1,
    "e": "typeof(string) известен при сборке, value.GetType() показывает настоящий тип во время работы."
   },
   {
    "q": "Что напечатает Console.WriteLine(typeof(int).Name)?",
    "o": [
     "int",
     "Int32",
     "Integer",
     "System.Int32"
    ],
    "a": 1,
    "e": "int — имя в языке, настоящее имя типа Int32. С пространством имён его показывает FullName."
   },
   {
    "q": "Что вернёт GetProperty(\"Color\"), если такого свойства нет?",
    "o": [
     "Пустую строку",
     "null",
     "Ошибку компиляции",
     "Новое свойство"
    ],
    "a": 1,
    "e": "Имя проверяется только во время работы, поэтому результат нужно сравнить с null."
   },
   {
    "q": "Что делает атрибут сам по себе?",
    "o": [
     "Ничего, это данные, которые должен прочитать другой код",
     "Проверяет значение при каждом присваивании",
     "Запускает метод при старте программы",
     "Ускоряет работу свойства"
    ],
    "a": 0,
    "e": "Без кода, который вызовет GetCustomAttribute, пометка ни на что не влияет."
   },
   {
    "q": "Какое значение нельзя передать в атрибут?",
    "o": [
     "Строку \"Имя\"",
     "Число 5",
     "typeof(string)",
     "Значение обычной переменной"
    ],
    "a": 3,
    "e": "Аргументы атрибута должны быть известны при компиляции."
   },
   {
    "q": "Чем dynamic отличается от var?",
    "o": [
     "Для dynamic члены проверяются во время работы",
     "var медленнее",
     "dynamic подходит только для строк",
     "var разрешает менять тип переменной"
    ],
    "a": 0,
    "e": "При var тип определяет компилятор, и ошибки видны сразу. При dynamic опечатка проявится только при запуске."
   },
   {
    "q": "Когда работает генератор исходного кода?",
    "o": [
     "При каждом вызове метода",
     "При установке .NET",
     "Во время сборки проекта",
     "При первом запуске у пользователя"
    ],
    "a": 2,
    "e": "Он добавляет файлы на C#, которые компилируются вместе с вашим кодом."
   },
   {
    "q": "Зачем классу слово partial при использовании генератора?",
    "o": [
     "Чтобы класс нельзя было наследовать",
     "Чтобы вторую часть класса мог дописать генератор",
     "Чтобы класс хранился на стеке",
     "Чтобы включить рефлексию"
    ],
    "a": 1,
    "e": "Части partial-класса из разных файлов компилятор объединяет в один класс."
   },
   {
    "q": "Чем рискует рефлексия при Native AOT?",
    "o": [
     "Она начинает требовать интернет",
     "Она превращает int в double",
     "Нужный тип может быть вырезан как неиспользуемый",
     "Она запускается только в Debug"
    ],
    "a": 2,
    "e": "Trimming убирает код без явных ссылок, а поиск по имени компилятор не видит."
   },
   {
    "q": "Какое преимущество даёт Native AOT?",
    "o": [
     "Программа быстро стартует и не требует установленного .NET",
     "Один файл работает на всех системах",
     "Сборка проекта становится быстрее",
     "Можно загружать плагины на лету"
    ],
    "a": 0,
    "e": "Код уже машинный. Но файл собирают отдельно под каждую систему."
   }
  ]
 },
 {
  "id": "cs-5-5",
  "body": "## Почему код становится трудно менять\nМаленькую программу легко держать в голове. Потом требования растут: появились скидки, второй способ оплаты, отправка писем. Если каждое изменение заставляет править десять старых мест и что-то ломает, дело не в новой функции, а в устройстве кода.\n\nОпытные разработчики собрали два вида подсказок. **Принципы SOLID** говорят, к чему стремиться. **Паттерны проектирования** — это проверенные решения частых задач, у которых есть общепринятые имена. Коллега скажет «здесь стратегия», и вы сразу поймёте устройство.\n\n> Паттерн — ответ на проблему. Если проблемы нет, простая функция лучше красивой схемы из пяти классов.\n\n## Принципы SOLID\nЭто пять правил, по одному на букву.\n\n### S — единственная ответственность\nУ класса должна быть одна причина для изменений. Класс `Report`, который считает суммы, рисует таблицу и шлёт письмо, придётся править и бухгалтеру, и дизайнеру, и администратору почты. Разделите его на три.\n```text\n// плохо: всё в одном\nclass Report { decimal Count(); string ToHtml(); void SendEmail(); }\n\n// лучше: каждый отвечает за своё\nclass ReportCalculator { }\nclass ReportHtmlView { }\nclass EmailSender { }\n```\n\n### O — открыт для расширения, закрыт для изменения\nНовое поведение добавляют новым кодом, а не правкой старого. Признак нарушения — длинный `switch` по типу, который дописывают при каждой новинке, причём в нескольких местах сразу. Лекарство — интерфейс и отдельный класс на каждый вариант. Пример будет в разделе о стратегии.\n\n### L — принцип подстановки Лисков\nНаследник должен работать везде, где ждут родителя, без сюрпризов. Если `Penguin : Bird` на вызов `Fly()` бросает исключение, подстановка сломана. Обычно это значит, что наследование выбрано неверно:\n```csharp\nList<IFlying> flock = [new Swallow()];\nforeach (var b in flock) Console.WriteLine(b.Fly()); // ласточка летит\nConsole.WriteLine(new Penguin().Name);               // пингвин\n\nabstract class Bird { public abstract string Name { get; } }\ninterface IFlying { string Fly(); }\nclass Swallow : Bird, IFlying\n{\n    public override string Name => \"ласточка\";\n    public string Fly() => $\"{Name} летит\";\n}\nclass Penguin : Bird { public override string Name => \"пингвин\"; }\n```\nЛетать умеют не все птицы, поэтому полёт вынесен в отдельный интерфейс. Положить пингвина в `flock` не даст компилятор.\n\n### I — разделение интерфейсов\nНесколько маленьких интерфейсов лучше одного огромного. Если простому принтеру приходится реализовывать `Scan()` и `Fax()` заглушками с `NotSupportedException`, интерфейс пора делить на `IPrinter`, `IScanner` и `IFax`.\n\n### D — инверсия зависимостей\nВажная логика зависит от интерфейса, а не от конкретной базы или почты. Сервис заказов говорит: «мне нужен кто-то, кто умеет сохранять», и не знает, что это PostgreSQL. В тестах вместо базы подставят список. Подробно это разберём в следующем уроке.\n\n## Strategy: сменный алгоритм\n**Задача.** Есть несколько способов сделать одно и то же, и выбор происходит во время работы: способ доставки, сортировки, расчёта скидки.\n\n**Решение.** Общий интерфейс и по классу на каждый способ. Основной код получает нужный объект и не знает деталей:\n```csharp\nvar cart = new Cart(new Seasonal(10));\nConsole.WriteLine(cart.Total(1000)); // 900\ncart = new Cart(new NoDiscount());\nConsole.WriteLine(cart.Total(1000)); // 1000\n\ninterface IDiscount { decimal Apply(decimal sum); }\nclass NoDiscount : IDiscount { public decimal Apply(decimal sum) => sum; }\nclass Seasonal(int percent) : IDiscount\n{\n    public decimal Apply(decimal sum) => sum * (100 - percent) / 100;\n}\nclass Cart(IDiscount discount)\n{\n    public decimal Total(decimal sum) => discount.Apply(sum);\n}\n```\nЗдесь `class Cart(IDiscount discount)` — **первичный конструктор**: параметры пишут сразу после имени класса, и они доступны во всех его методах.\n\nЕсли стратегия состоит из одного действия без настроек, хватит делегата. Словарь функций — та же стратегия в коротком виде:\n```csharp\nvar tariffs = new Dictionary<string, Func<int, int>>\n{\n    [\"пешком\"] = km => km * 50,\n    [\"авто\"] = km => 200 + km * 20\n};\nConsole.WriteLine(tariffs[\"пешком\"](3)); // 150\nConsole.WriteLine(tariffs[\"авто\"](3));   // 260\n```\n\n## Factory: создание в одном месте\n**Задача.** Выбор класса зависит от данных: строки в настройках, расширения файла. Если `new` с условиями разбросан по программе, при появлении нового класса легко забыть одно из мест.\n\n**Решение.** Вынести создание в фабрику. Остальной код получает готовый объект через интерфейс:\n```csharp\nforeach (var file in new[] { \"a.csv\", \"b.json\" })\n    Console.WriteLine(ParserFactory.Create(file).Name);\n// разбор CSV\n// разбор JSON\n\ninterface IParser { string Name { get; } }\nclass CsvParser : IParser { public string Name => \"разбор CSV\"; }\nclass JsonParser : IParser { public string Name => \"разбор JSON\"; }\n\nstatic class ParserFactory\n{\n    public static IParser Create(string file) => Path.GetExtension(file) switch\n    {\n        \".csv\" => new CsvParser(),\n        \".json\" => new JsonParser(),\n        var ext => throw new ArgumentException($\"неизвестный формат {ext}\")\n    };\n}\n```\n`switch` остался, но он один на всю программу. Родственный приём — **фабричный метод**: статический метод самого класса с понятным именем, например `TimeSpan.FromMinutes(5)`.\n\n## Decorator: обёртка с добавкой\n**Задача.** Нужно добавить к объекту поведение — журнал, кэш, повтор при ошибке — и не трогать его код.\n\n**Решение.** Декоратор реализует тот же интерфейс и хранит внутри другой объект с этим интерфейсом. Он вызывает его и добавляет своё:\n```csharp\nIPrice price = new LogPrice(new CachePrice(new SlowPrice()));\nConsole.WriteLine(price.Get(\"чай\"));\nConsole.WriteLine(price.Get(\"чай\"));\n// запрос: чай\n// считаю долго\n// 300\n// запрос: чай\n// 300\n\ninterface IPrice { int Get(string name); }\nclass SlowPrice : IPrice\n{\n    public int Get(string name)\n    {\n        Console.WriteLine(\"считаю долго\");\n        return name.Length * 100;\n    }\n}\nclass CachePrice(IPrice inner) : IPrice\n{\n    readonly Dictionary<string, int> cache = new();\n    public int Get(string name)\n    {\n        if (!cache.TryGetValue(name, out int value))\n            cache[name] = value = inner.Get(name);\n        return value;\n    }\n}\nclass LogPrice(IPrice inner) : IPrice\n{\n    public int Get(string name)\n    {\n        Console.WriteLine($\"запрос: {name}\");\n        return inner.Get(name);\n    }\n}\n```\nВторой раз долгий расчёт не понадобился. Порядок обёрток важен: если поменять местами кэш и журнал, повторные запросы в журнал не попадут. В .NET так устроены потоки: `GZipStream` оборачивает `FileStream`.\n\n## Observer: оповещение подписчиков\n**Задача.** Когда что-то произошло, об этом должны узнать несколько частей программы. Но источник не хочет знать их по именам.\n\n**Решение.** Подписка. В C# паттерн встроен в язык — это события:\n```csharp\nvar shop = new Shop();\nshop.Sold += name => Console.WriteLine($\"склад: минус один {name}\");\nshop.Sold += name => Console.WriteLine($\"чек: {name}\");\nshop.Sell(\"чайник\");\n// склад: минус один чайник\n// чек: чайник\n\nclass Shop\n{\n    public event Action<string>? Sold;\n    public void Sell(string name) => Sold?.Invoke(name);\n}\n```\nНе забывайте отписываться через `-=`, если подписчик живёт меньше источника: иначе источник будет удерживать его в памяти. И помните, что исключение в одном обработчике прерывает остальных.\n\n## Builder: сборка по шагам\n**Задача.** У объекта много необязательных частей. Конструктор с десятью параметрами читать невозможно.\n\n**Решение.** Отдельный строитель копит настройки, а метод `Build` проверяет их и создаёт готовый объект. Каждый метод возвращает `this`, поэтому вызовы идут цепочкой:\n```csharp\nvar mail = new MailBuilder()\n    .To(\"anna@example.com\")\n    .Subject(\"Отчёт\")\n    .Attach(\"a.pdf\")\n    .Attach(\"b.pdf\")\n    .Build();\nConsole.WriteLine($\"{mail.To} {mail.Subject} {mail.Files.Count}\"); // anna@example.com Отчёт 2\n\nrecord Mail(string To, string Subject, List<string> Files);\n\nclass MailBuilder\n{\n    string to = \"\", subject = \"(без темы)\";\n    readonly List<string> files = new();\n    public MailBuilder To(string v) { to = v; return this; }\n    public MailBuilder Subject(string v) { subject = v; return this; }\n    public MailBuilder Attach(string v) { files.Add(v); return this; }\n    public Mail Build()\n    {\n        if (to == \"\") throw new InvalidOperationException(\"не указан адрес\");\n        return new Mail(to, subject, [.. files]);\n    }\n}\n```\nЗнакомый пример — `StringBuilder`. Скоро вы встретите `WebApplication.CreateBuilder`. Для простых объектов строитель не нужен: в C# есть именованные аргументы и инициализаторы со свойствами `required`.\n\n## Repository: хранилище как коллекция\n**Задача.** Бизнес-логика не должна знать, где лежат данные: в памяти, в файле или в базе.\n\n**Решение.** Интерфейс с понятными действиями: найти, добавить, удалить. Реализаций может быть несколько:\n```csharp\nIUserRepository users = new MemoryUsers();\nusers.Add(new User(1, \"Анна\"));\nConsole.WriteLine(users.Find(1)?.Name ?? \"нет\"); // Анна\nConsole.WriteLine(users.Find(2)?.Name ?? \"нет\"); // нет\n\nrecord User(int Id, string Name);\ninterface IUserRepository\n{\n    User? Find(int id);\n    void Add(User user);\n}\nclass MemoryUsers : IUserRepository\n{\n    readonly Dictionary<int, User> data = new();\n    public User? Find(int id) => data.GetValueOrDefault(id);\n    public void Add(User user) => data[user.Id] = user;\n}\n```\nМетоды называйте языком задачи: `FindOverdueOrders()`, а не `ExecuteQuery(sql)`. Если вы работаете с Entity Framework Core, помните: его `DbSet` уже похож на хранилище, и лишняя обёртка нужна не всегда.\n\n## Типичные ошибки\n- Паттерн ради паттерна: интерфейс с единственной реализацией, которую никогда не заменят и не подменят в тестах.\n- Огромный класс с именем `Manager` или `Helper`: за таким именем часто прячутся пять обязанностей.\n- Наследование ради повторного использования пары методов: чаще подходит композиция.\n- Декоратор, который забыл вызвать вложенный объект.\n\n## Итоги\n- SOLID: одна обязанность, расширение без правок, честные наследники, маленькие интерфейсы, зависимость от интерфейса.\n- Strategy — сменный алгоритм; короткий вариант — делегат.\n- Factory — выбор класса в одном месте.\n- Decorator — та же роль плюс добавка вокруг.\n- Observer — подписка; в C# это `event`.\n- Builder — сборка сложного объекта по шагам.\n- Repository — данные за интерфейсом.",
  "tasks": [
   {
    "q": "Рассчитайте доставку паттерном Strategy. Способы: post — 200 плюс 10 за каждый килограмм; courier — 500, а свыше 10 кг ещё по 50 за каждый лишний килограмм; pickup — 0. Для каждого способа создайте класс с общим интерфейсом.\n\n\nВходные данные:\nОдна строка: способ (post, courier или pickup) и вес в килограммах, целое число от 1 до 1000.\n\nВыходные данные:\nОдно целое число — стоимость.",
    "lang": "csharp",
    "starter": "var p = Console.ReadLine()!.Split(' ');\nint kg = int.Parse(p[1]);\nIDelivery delivery = p[0] switch\n{\n    \"post\" => new Post(),\n    // остальные способы\n    _ => throw new ArgumentException(\"неизвестный способ\")\n};\nConsole.WriteLine(delivery.Cost(kg));\n\ninterface IDelivery { int Cost(int kg); }\nclass Post : IDelivery { public int Cost(int kg) => 200 + 10 * kg; }",
    "solution": "var p = Console.ReadLine()!.Split(' ');\nint kg = int.Parse(p[1]);\nIDelivery delivery = p[0] switch\n{\n    \"post\" => new Post(),\n    \"courier\" => new Courier(),\n    \"pickup\" => new Pickup(),\n    _ => throw new ArgumentException(\"неизвестный способ\")\n};\nConsole.WriteLine(delivery.Cost(kg));\n\ninterface IDelivery { int Cost(int kg); }\nclass Post : IDelivery { public int Cost(int kg) => 200 + 10 * kg; }\nclass Courier : IDelivery { public int Cost(int kg) => 500 + 50 * Math.Max(0, kg - 10); }\nclass Pickup : IDelivery { public int Cost(int kg) => 0; }",
    "method": "Каждый расчёт живёт в своём классе, а строка с выводом о способах не знает. Math.Max(0, kg - 10) убирает отрицательный «лишний» вес.",
    "tests": [
     {
      "input": "post 5",
      "expected": "250"
     },
     {
      "input": "courier 12",
      "expected": "600"
     },
     {
      "input": "pickup 100",
      "expected": "0"
     }
    ]
   },
   {
    "q": "Напишите фабрику уведомлений. Она по виду получателя создаёт нужный класс: адрес со знаком @ — Email, строка, которая начинается с + — Sms, остальное — Push. Каждый класс сам оформляет сообщение: «письмо на X: текст», «смс на X: текст», «пуш для X: текст».\n\n\nВходные данные:\nВ первой строке текст сообщения. Во второй строке получатели через пробел (от 1 до 20).\n\nВыходные данные:\nПо строке на каждого получателя, в порядке ввода.",
    "lang": "csharp",
    "starter": "",
    "solution": "string text = Console.ReadLine()!;\nforeach (var to in Console.ReadLine()!.Split(' '))\n    Console.WriteLine(NotificationFactory.Create(to).Format(text));\n\nabstract class Notification(string to)\n{\n    protected string To => to;\n    public abstract string Format(string text);\n}\nclass Email(string to) : Notification(to)\n{\n    public override string Format(string text) => $\"письмо на {To}: {text}\";\n}\nclass Sms(string to) : Notification(to)\n{\n    public override string Format(string text) => $\"смс на {To}: {text}\";\n}\nclass Push(string to) : Notification(to)\n{\n    public override string Format(string text) => $\"пуш для {To}: {text}\";\n}\n\nstatic class NotificationFactory\n{\n    public static Notification Create(string to)\n    {\n        if (to.Contains('@')) return new Email(to);\n        if (to.StartsWith('+')) return new Sms(to);\n        return new Push(to);\n    }\n}",
    "method": "Правила выбора класса собраны в одном методе Create. Основной код работает с общим типом Notification и не изменится, когда появится новый вид уведомлений.",
    "tests": [
     {
      "input": "Заказ готов\nanna@mail.tj +992900 bob",
      "expected": "письмо на anna@mail.tj: Заказ готов\nсмс на +992900: Заказ готов\nпуш для bob: Заказ готов"
     },
     {
      "input": "Привет\nuser1",
      "expected": "пуш для user1: Привет"
     },
     {
      "input": "Код 1234\n+1 a@b",
      "expected": "смс на +1: Код 1234\nписьмо на a@b: Код 1234"
     }
    ]
   },
   {
    "q": "Соберите обработку текста из декораторов. Базовый объект возвращает текст как есть. Обёртки: upper — большие буквы, trim — убрать пробелы по краям, star — добавить * с обеих сторон, twice — повторить текст два раза подряд. Обёртки надевают в порядке ввода: первая ближе всех к тексту.\n\n\nВходные данные:\nВ первой строке текст. Во второй строке названия обёрток через пробел (от 1 до 10).\n\nВыходные данные:\nОдна строка — результат.",
    "lang": "csharp",
    "starter": "string text = Console.ReadLine()!;\nIText result = new Plain(text);\nforeach (var name in Console.ReadLine()!.Split(' '))\n{\n    // оберните result\n}\nConsole.WriteLine(result.Get());\n\ninterface IText { string Get(); }\nclass Plain(string text) : IText { public string Get() => text; }\nclass Upper(IText inner) : IText { public string Get() => inner.Get().ToUpper(); }",
    "solution": "string text = Console.ReadLine()!;\nIText result = new Plain(text);\nforeach (var name in Console.ReadLine()!.Split(' '))\n    result = name switch\n    {\n        \"upper\" => new Upper(result),\n        \"trim\" => new Trim(result),\n        \"star\" => new Star(result),\n        \"twice\" => new Twice(result),\n        _ => result\n    };\nConsole.WriteLine(result.Get());\n\ninterface IText { string Get(); }\nclass Plain(string text) : IText { public string Get() => text; }\nclass Upper(IText inner) : IText { public string Get() => inner.Get().ToUpper(); }\nclass Trim(IText inner) : IText { public string Get() => inner.Get().Trim(); }\nclass Star(IText inner) : IText { public string Get() => $\"*{inner.Get()}*\"; }\nclass Twice(IText inner) : IText\n{\n    public string Get()\n    {\n        string s = inner.Get();\n        return s + s;\n    }\n}",
    "method": "Каждая обёртка реализует IText и хранит другой IText, поэтому их можно надевать в любом количестве. Порядок меняет ответ: star twice и twice star дают разный текст. Twice вызывает вложенный объект один раз, чтобы не делать работу дважды.",
    "tests": [
     {
      "input": "чай\nstar twice",
      "expected": "*чай**чай*"
     },
     {
      "input": "чай\ntwice star",
      "expected": "*чайчай*"
     },
     {
      "input": " go \ntrim upper star",
      "expected": "*GO*"
     }
    ]
   },
   {
    "q": "Термометр оповещает подписчиков паттерном Observer. Подписчик «тревога» печатает «тревога: t», если температура выше 30. Подписчик «журнал» печатает «журнал: t» для каждого значения. Сначала подписана тревога, затем журнал. После третьего измерения журнал отписывается.\n\n\nВходные данные:\nОдна строка: целые числа через пробел (от 1 до 100 измерений).\n\nВыходные данные:\nСообщения подписчиков в порядке их появления. В последней строке «измерений: k».",
    "lang": "csharp",
    "starter": "",
    "solution": "var sensor = new Sensor();\nint count = 0;\nAction<int> log = t => Console.WriteLine($\"журнал: {t}\");\nsensor.Changed += t => { if (t > 30) Console.WriteLine($\"тревога: {t}\"); };\nsensor.Changed += log;\nforeach (var s in Console.ReadLine()!.Split(' '))\n{\n    sensor.Measure(int.Parse(s));\n    count++;\n    if (count == 3) sensor.Changed -= log;\n}\nConsole.WriteLine($\"измерений: {count}\");\n\nclass Sensor\n{\n    public event Action<int>? Changed;\n    public void Measure(int t) => Changed?.Invoke(t);\n}",
    "method": "Датчик не знает, кто его слушает. Обработчики вызываются в порядке подписки. Для отписки лямбду нужно сохранить в переменной: вторая точно такая же лямбда — уже другой объект, и -= её не найдёт.",
    "tests": [
     {
      "input": "20 35 10 40 5",
      "expected": "журнал: 20\nтревога: 35\nжурнал: 35\nжурнал: 10\nтревога: 40\nизмерений: 5"
     },
     {
      "input": "31",
      "expected": "тревога: 31\nжурнал: 31\nизмерений: 1"
     },
     {
      "input": "1 2 3 4",
      "expected": "журнал: 1\nжурнал: 2\nжурнал: 3\nизмерений: 4"
     }
    ]
   },
   {
    "q": "Напишите строитель запроса QueryBuilder с методами From, Where, OrderBy, Take и Build. Методы возвращают this. Части могут прийти в любом порядке, но в готовом запросе порядок всегда один: таблица, условия, сортировка, количество.\n\n\nВходные данные:\nНесколько строк до конца ввода, каждая вида «часть значение»: from таблица, where условие, order столбец, take число. Части where может быть несколько, остальные — не больше одного раза.\n\nВыходные данные:\nОдна строка: «SELECT * FROM таблица», затем, если есть, « WHERE условия через AND», « ORDER BY столбец», « LIMIT число». Если from не было, выведите «ошибка: нет таблицы».",
    "lang": "csharp",
    "starter": "var q = new QueryBuilder();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var p = line.Split(' ', 2);\n    // вызовите нужный метод строителя\n}\n\nclass QueryBuilder\n{\n    string table = \"\";\n    public QueryBuilder From(string v) { table = v; return this; }\n}",
    "solution": "var q = new QueryBuilder();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var p = line.Split(' ', 2);\n    q = p[0] switch\n    {\n        \"from\" => q.From(p[1]),\n        \"where\" => q.Where(p[1]),\n        \"order\" => q.OrderBy(p[1]),\n        \"take\" => q.Take(int.Parse(p[1])),\n        _ => q\n    };\n}\ntry\n{\n    Console.WriteLine(q.Build());\n}\ncatch (InvalidOperationException e)\n{\n    Console.WriteLine($\"ошибка: {e.Message}\");\n}\n\nclass QueryBuilder\n{\n    string table = \"\", order = \"\";\n    int? limit;\n    readonly List<string> conditions = new();\n    public QueryBuilder From(string v) { table = v; return this; }\n    public QueryBuilder Where(string v) { conditions.Add(v); return this; }\n    public QueryBuilder OrderBy(string v) { order = v; return this; }\n    public QueryBuilder Take(int v) { limit = v; return this; }\n    public string Build()\n    {\n        if (table == \"\") throw new InvalidOperationException(\"нет таблицы\");\n        string sql = \"SELECT * FROM \" + table;\n        if (conditions.Count > 0) sql += \" WHERE \" + string.Join(\" AND \", conditions);\n        if (order != \"\") sql += \" ORDER BY \" + order;\n        if (limit != null) sql += \" LIMIT \" + limit;\n        return sql;\n    }\n}",
    "method": "Строитель копит части, а собирает и проверяет их только Build. Поэтому порядок вызовов не важен. Это учебная модель: в настоящей программе значения от пользователя нельзя вставлять в текст запроса, об этом будет урок о базах данных.",
    "tests": [
     {
      "input": "take 5\nwhere age > 18\nfrom users\nwhere city = 1",
      "expected": "SELECT * FROM users WHERE age > 18 AND city = 1 LIMIT 5"
     },
     {
      "input": "where a = 1",
      "expected": "ошибка: нет таблицы"
     },
     {
      "input": "from books\norder title",
      "expected": "SELECT * FROM books ORDER BY title"
     }
    ]
   },
   {
    "q": "Напишите хранилище книг с интерфейсом IBookRepository: Add возвращает false, если номер занят; Find возвращает книгу или null; Remove возвращает, была ли книга удалена. Реализация хранит книги в словаре. Основная программа работает только через интерфейс.\n\n\nВходные данные:\nВ первой строке количество команд n (от 1 до 100). Дальше n строк: «add номер название», «find номер» или «remove номер». Название может содержать пробелы.\n\nВыходные данные:\nНа каждую команду строка. Для add и remove: «ок» или «отказ». Для find: название или «не найдено».",
    "lang": "csharp",
    "starter": "",
    "solution": "IBookRepository books = new MemoryBooks();\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    var p = Console.ReadLine()!.Split(' ', 3);\n    int id = int.Parse(p[1]);\n    Console.WriteLine(p[0] switch\n    {\n        \"add\" => books.Add(new Book(id, p[2])) ? \"ок\" : \"отказ\",\n        \"remove\" => books.Remove(id) ? \"ок\" : \"отказ\",\n        _ => books.Find(id)?.Title ?? \"не найдено\"\n    });\n}\n\nrecord Book(int Id, string Title);\n\ninterface IBookRepository\n{\n    bool Add(Book book);\n    Book? Find(int id);\n    bool Remove(int id);\n}\n\nclass MemoryBooks : IBookRepository\n{\n    readonly Dictionary<int, Book> data = new();\n    public bool Add(Book book) => data.TryAdd(book.Id, book);\n    public Book? Find(int id) => data.GetValueOrDefault(id);\n    public bool Remove(int id) => data.Remove(id);\n}",
    "method": "TryAdd не перезаписывает существующую запись и сообщает об успехе. Split с числом 3 оставляет пробелы внутри названия. Чтобы перейти на файл или базу, достаточно заменить одну первую строку.",
    "tests": [
     {
      "input": "4\nadd 1 Война и мир\nadd 1 Муму\nfind 1\nfind 2",
      "expected": "ок\nотказ\nВойна и мир\nне найдено"
     },
     {
      "input": "3\nadd 5 Шинель\nremove 5\nfind 5",
      "expected": "ок\nок\nне найдено"
     },
     {
      "input": "1\nremove 9",
      "expected": "отказ"
     }
    ]
   },
   {
    "q": "Сделайте расчёт скидок по принципу открытости: каждое правило — отдельный класс с интерфейсом IRule, а расчёт перебирает список правил и ничего не знает о них. Правила: при сумме от 1000 скидка 5 процентов от суммы; если товаров не меньше 10, скидка 100; при промокоде SALE скидка 200. Скидки складываются, но итог не бывает меньше нуля.\n\n\nВходные данные:\nОдна строка: сумма (целое от 0 до 100000), количество товаров (целое от 1 до 1000) и промокод (слово, минус означает, что его нет).\n\nВыходные данные:\nПо строке на каждое сработавшее правило: «название: скидка», названия «сумма», «опт», «промокод», в этом порядке. Скидка в процентах считается в целых числах с отбрасыванием дробной части. В конце строка «итог: число».",
    "lang": "csharp",
    "starter": "var p = Console.ReadLine()!.Split(' ');\nvar order = new Order(int.Parse(p[0]), int.Parse(p[1]), p[2]);\nList<IRule> rules = [new SumRule()];\n// переберите правила\n\nrecord Order(int Sum, int Count, string Code);\ninterface IRule\n{\n    string Name { get; }\n    int Discount(Order o);\n}\nclass SumRule : IRule\n{\n    public string Name => \"сумма\";\n    public int Discount(Order o) => 0;\n}",
    "solution": "var p = Console.ReadLine()!.Split(' ');\nvar order = new Order(int.Parse(p[0]), int.Parse(p[1]), p[2]);\nList<IRule> rules = [new SumRule(), new CountRule(), new CodeRule()];\nint total = order.Sum;\nforeach (var rule in rules)\n{\n    int d = rule.Discount(order);\n    if (d == 0) continue;\n    Console.WriteLine($\"{rule.Name}: {d}\");\n    total -= d;\n}\nConsole.WriteLine($\"итог: {Math.Max(0, total)}\");\n\nrecord Order(int Sum, int Count, string Code);\ninterface IRule\n{\n    string Name { get; }\n    int Discount(Order o);\n}\nclass SumRule : IRule\n{\n    public string Name => \"сумма\";\n    public int Discount(Order o) => o.Sum >= 1000 ? o.Sum * 5 / 100 : 0;\n}\nclass CountRule : IRule\n{\n    public string Name => \"опт\";\n    public int Discount(Order o) => o.Count >= 10 ? 100 : 0;\n}\nclass CodeRule : IRule\n{\n    public string Name => \"промокод\";\n    public int Discount(Order o) => o.Code == \"SALE\" ? 200 : 0;\n}",
    "method": "Чтобы добавить правило, пишут новый класс и вписывают его в список. Цикл расчёта не меняется, значит, старые скидки не сломаются. Правило само решает, подходит ли ему заказ.",
    "tests": [
     {
      "input": "2000 10 SALE",
      "expected": "сумма: 100\nопт: 100\nпромокод: 200\nитог: 1600"
     },
     {
      "input": "150 1 SALE",
      "expected": "промокод: 200\nитог: 0"
     },
     {
      "input": "999 9 -",
      "expected": "итог: 999"
     }
    ]
   },
   {
    "q": "Разделите большой интерфейс устройства на маленькие: IPrinter, IScanner, IFax, у каждого один метод с параметром string, который возвращает строку. Устройства: printer умеет print; mfu умеет print и scan; office умеет print, scan и fax. Проверяйте возможности через is, без исключений и без проверки названия устройства.\n\n\nВходные данные:\nВ первой строке устройство: printer, mfu или office. Во второй строке действия через пробел (от 1 до 20) вида действие:документ, действия print, scan, fax.\n\nВыходные данные:\nДля каждого действия строка: «печать документ», «скан документ», «факс документ» или «не умеет действие».",
    "lang": "csharp",
    "starter": "",
    "solution": "object device = Console.ReadLine() switch\n{\n    \"printer\" => new SimplePrinter(),\n    \"mfu\" => new Mfu(),\n    _ => new Office()\n};\nforeach (var job in Console.ReadLine()!.Split(' '))\n{\n    var p = job.Split(':');\n    Console.WriteLine(p[0] switch\n    {\n        \"print\" when device is IPrinter d => d.Print(p[1]),\n        \"scan\" when device is IScanner d => d.Scan(p[1]),\n        \"fax\" when device is IFax d => d.Fax(p[1]),\n        _ => $\"не умеет {p[0]}\"\n    });\n}\n\ninterface IPrinter { string Print(string doc); }\ninterface IScanner { string Scan(string doc); }\ninterface IFax { string Fax(string doc); }\n\nclass SimplePrinter : IPrinter\n{\n    public string Print(string doc) => $\"печать {doc}\";\n}\nclass Mfu : IPrinter, IScanner\n{\n    public string Print(string doc) => $\"печать {doc}\";\n    public string Scan(string doc) => $\"скан {doc}\";\n}\nclass Office : IPrinter, IScanner, IFax\n{\n    public string Print(string doc) => $\"печать {doc}\";\n    public string Scan(string doc) => $\"скан {doc}\";\n    public string Fax(string doc) => $\"факс {doc}\";\n}",
    "method": "Каждый класс обещает только то, что умеет, поэтому заглушек с исключениями нет. Образец device is IScanner d сразу проверяет возможность и даёт переменную нужного типа.",
    "tests": [
     {
      "input": "mfu\nprint:a scan:b fax:c",
      "expected": "печать a\nскан b\nне умеет fax"
     },
     {
      "input": "printer\nscan:x",
      "expected": "не умеет scan"
     },
     {
      "input": "office\nfax:договор print:договор",
      "expected": "факс договор\nпечать договор"
     }
    ]
   },
   {
    "q": "Напишите декоратор с повтором. Сервис отвечает по заранее заданному сценарию: ok — успех, fail — ошибка IOException. Декоратор RetryService при ошибке повторяет вызов, всего не больше 3 попыток на один запрос. Если все попытки неудачны, ошибка уходит дальше, и программа её ловит.\n\n\nВходные данные:\nВ первой строке количество запросов n (от 1 до 20). Во второй строке сценарий: слова ok и fail через пробел, по одному на каждую попытку; попыток хватает на все запросы.\n\nВыходные данные:\nn строк: «запрос i: успех» или «запрос i: ошибка». Последняя строка «попыток: k» — сколько раз вызван настоящий сервис.",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nvar real = new ScriptService(Console.ReadLine()!.Split(' '));\nIService service = new RetryService(real, 3);\n// выполните n запросов\n\ninterface IService { void Call(); }\n\nclass ScriptService(string[] script) : IService\n{\n    public int Calls { get; private set; }\n    public void Call()\n    {\n        if (script[Calls++] == \"fail\") throw new IOException(\"сбой сети\");\n    }\n}\n\nclass RetryService(IService inner, int attempts) : IService\n{\n    public void Call()\n    {\n        // повторяйте вызов inner\n    }\n}",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nvar real = new ScriptService(Console.ReadLine()!.Split(' '));\nIService service = new RetryService(real, 3);\nfor (int i = 1; i <= n; i++)\n{\n    try\n    {\n        service.Call();\n        Console.WriteLine($\"запрос {i}: успех\");\n    }\n    catch (IOException)\n    {\n        Console.WriteLine($\"запрос {i}: ошибка\");\n    }\n}\nConsole.WriteLine($\"попыток: {real.Calls}\");\n\ninterface IService { void Call(); }\n\nclass ScriptService(string[] script) : IService\n{\n    public int Calls { get; private set; }\n    public void Call()\n    {\n        if (script[Calls++] == \"fail\") throw new IOException(\"сбой сети\");\n    }\n}\n\nclass RetryService(IService inner, int attempts) : IService\n{\n    public void Call()\n    {\n        for (int i = 1; ; i++)\n        {\n            try\n            {\n                inner.Call();\n                return;\n            }\n            catch (IOException) when (i < attempts)\n            {\n                // попробуем ещё раз\n            }\n        }\n    }\n}",
    "method": "Фильтр when (i < attempts) ловит ошибку, только пока попытки остались. На последней попытке исключение не перехватывается и уходит наружу со своим исходным местом. Сервис о повторах ничего не знает. В настоящей программе между попытками делают паузу.",
    "tests": [
     {
      "input": "2\nfail ok ok",
      "expected": "запрос 1: успех\nзапрос 2: успех\nпопыток: 3"
     },
     {
      "input": "2\nfail fail fail ok",
      "expected": "запрос 1: ошибка\nзапрос 2: успех\nпопыток: 4"
     },
     {
      "input": "1\nfail fail ok",
      "expected": "запрос 1: успех\nпопыток: 3"
     }
    ]
   },
   {
    "q": "Соберите заказ кофе из нескольких паттернов. Напиток создаёт фабрика: espresso 100, latte 180, tea 80. Добавки — декораторы: milk 30, syrup 40, shot 50. Цена зависит от стратегии: normal — без изменений, happy — половина цены с отбрасыванием дробной части.\n\n\nВходные данные:\nОдна строка: стратегия, напиток и от 0 до 10 добавок через пробел.\n\nВыходные данные:\nДве строки: описание (напиток и добавки через « + ») и цена.",
    "lang": "csharp",
    "starter": "",
    "solution": "var p = Console.ReadLine()!.Split(' ');\nFunc<int, int> pricing = p[0] == \"happy\" ? x => x / 2 : x => x;\nIDrink drink = DrinkFactory.Create(p[1]);\nforeach (var name in p[2..])\n    drink = new Extra(drink, name, DrinkFactory.ExtraPrice(name));\nConsole.WriteLine(drink.Title);\nConsole.WriteLine(pricing(drink.Price));\n\ninterface IDrink\n{\n    string Title { get; }\n    int Price { get; }\n}\nrecord Drink(string Title, int Price) : IDrink;\nclass Extra(IDrink inner, string name, int price) : IDrink\n{\n    public string Title => $\"{inner.Title} + {name}\";\n    public int Price => inner.Price + price;\n}\nstatic class DrinkFactory\n{\n    public static IDrink Create(string name) => name switch\n    {\n        \"espresso\" => new Drink(name, 100),\n        \"latte\" => new Drink(name, 180),\n        \"tea\" => new Drink(name, 80),\n        _ => throw new ArgumentException($\"нет напитка {name}\")\n    };\n    public static int ExtraPrice(string name) => name switch\n    {\n        \"milk\" => 30,\n        \"syrup\" => 40,\n        \"shot\" => 50,\n        _ => throw new ArgumentException($\"нет добавки {name}\")\n    };\n}",
    "method": "Каждый паттерн решает свою часть: фабрика знает цены, декоратор складывает добавки, стратегия меняет итог. Стратегия здесь — просто делегат, отдельные классы для одного действия не нужны. Одна обёртка Extra заменяет три одинаковых класса добавок.",
    "tests": [
     {
      "input": "normal latte milk syrup",
      "expected": "latte + milk + syrup\n250"
     },
     {
      "input": "happy espresso shot shot milk",
      "expected": "espresso + shot + shot + milk\n115"
     },
     {
      "input": "normal tea",
      "expected": "tea\n80"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что означает принцип единственной ответственности?",
    "o": [
     "В классе должен быть только один метод",
     "У класса должна быть одна причина для изменений",
     "Класс может использовать только один другой класс",
     "У класса должен быть один экземпляр"
    ],
    "a": 1,
    "e": "Если класс меняют по разным поводам разные люди, его стоит разделить."
   },
   {
    "q": "Наследник Penguin бросает исключение в методе Fly() родителя Bird. Что нарушено?",
    "o": [
     "Единственная ответственность",
     "Открытость и закрытость",
     "Принцип подстановки Лисков",
     "Инверсия зависимостей"
    ],
    "a": 2,
    "e": "Код, который ждёт Bird, сломается на пингвине. Полёт лучше вынести в отдельный интерфейс."
   },
   {
    "q": "Признак нарушения принципа открытости и закрытости — это...",
    "o": [
     "Использование интерфейсов",
     "Закрытые поля класса",
     "Большое число маленьких классов",
     "switch по типам, который правят при каждой новинке"
    ],
    "a": 3,
    "e": "Новое поведение лучше добавлять новым классом, не трогая проверенный код."
   },
   {
    "q": "Какой паттерн подходит, чтобы менять алгоритм расчёта во время работы?",
    "o": [
     "Builder",
     "Strategy",
     "Repository",
     "Observer"
    ],
    "a": 1,
    "e": "Алгоритмы прячут за общим интерфейсом или делегатом и подставляют нужный."
   },
   {
    "q": "Что верно для декоратора?",
    "o": [
     "Он наследует конкретный класс и меняет его поля",
     "Он создаёт объекты по названию",
     "Он реализует тот же интерфейс и хранит вложенный объект",
     "Он оповещает подписчиков"
    ],
    "a": 2,
    "e": "Поэтому обёртку можно подставить вместо исходного объекта и надеть несколько сразу."
   },
   {
    "q": "Какая возможность C# реализует паттерн Observer?",
    "o": [
     "Ключевое слово using",
     "Индексаторы",
     "События event",
     "Операторы верхнего уровня"
    ],
    "a": 2,
    "e": "Источник вызывает событие, а подписчиков он по именам не знает."
   },
   {
    "q": "Зачем методы строителя возвращают this?",
    "o": [
     "Чтобы объект не убрал сборщик мусора",
     "Чтобы вызовы можно было писать цепочкой",
     "Чтобы создать копию строителя",
     "Чтобы запретить наследование"
    ],
    "a": 1,
    "e": "Каждый вызов возвращает тот же строитель, и следующий метод вызывают сразу через точку."
   },
   {
    "q": "Что даёт Repository?",
    "o": [
     "Ускоряет запросы к базе в несколько раз",
     "Заменяет собой базу данных",
     "Отделяет логику от способа хранения данных",
     "Проверяет права пользователя"
    ],
    "a": 2,
    "e": "За интерфейсом может стоять список в памяти, файл или база, логика этого не заметит."
   },
   {
    "q": "Простому принтеру приходится писать метод Fax() с исключением NotSupportedException. Что сделать?",
    "o": [
     "Добавить пустое тело метода",
     "Сделать метод статическим",
     "Поймать исключение в каждом вызове",
     "Разделить большой интерфейс на маленькие"
    ],
    "a": 3,
    "e": "Это принцип разделения интерфейсов: класс обещает только то, что умеет."
   },
   {
    "q": "Когда паттерн применять не стоит?",
    "o": [
     "Когда в команде больше двух человек",
     "Когда проблемы, которую он решает, нет",
     "Когда в проекте есть тесты",
     "Когда вариантов поведения много"
    ],
    "a": 1,
    "e": "Лишние классы усложняют чтение. Начинайте с простого и добавляйте паттерн, когда он понадобится."
   }
  ]
 },
 {
  "id": "cs-5-6",
  "body": "## Кто создаёт объекты\nСервис заказов сохраняет заказ, отправляет письмо и пишет в журнал. Для этого ему нужны три помощника — **зависимости**. Если он создаёт их сам через `new`, он навсегда связан с конкретной базой и конкретной почтой. Проверить его без настоящей почты нельзя, а смена базы потребует правок внутри.\n\n**Внедрение зависимостей** (dependency injection, DI) переворачивает дело: класс объявляет, что ему нужно, а готовые объекты ему передают снаружи. На этом построены все современные приложения .NET, поэтому урок важен для всего раздела о веб-разработке.\n\n> Библиотек Microsoft.Extensions в приложении нет. Примеры с ними отмечены как текст, а в задачах вы сами напишете маленькие версии контейнера, настроек и журнала и поймёте, что у них внутри.\n\n## Внедрение через конструктор\nСамый частый способ — параметры конструктора:\n```csharp\nvar service = new OrderService(new ConsoleSender());\nservice.Pay(7); // отправлено: заказ 7 оплачен\n\ninterface ISender { void Send(string text); }\nclass ConsoleSender : ISender\n{\n    public void Send(string text) => Console.WriteLine($\"отправлено: {text}\");\n}\n\nclass OrderService\n{\n    private readonly ISender sender;\n    public OrderService(ISender sender) { this.sender = sender; }\n    public void Pay(int id) => sender.Send($\"заказ {id} оплачен\");\n}\n```\nЧто мы получили:\n- по конструктору сразу видно, что нужно классу;\n- объект нельзя создать «наполовину», без зависимости;\n- в тесте можно передать поддельный `ISender`, который просто запоминает сообщения.\n\nТо же самое короче пишут первичным конструктором: `class OrderService(ISender sender)`.\n\nЕсли у конструктора восемь параметров, это сигнал: класс делает слишком много, его пора разделить.\n\n### Корень композиции\nГде-то объекты всё же нужно создать. Это делают в одном месте, при старте программы. Такое место называют **корнем композиции**. В нём — и только в нём — пишут `new` для служб.\n\n## Контейнер ServiceCollection\nКогда служб становится сто, собирать их вручную утомительно. **Контейнер** делает это сам: вы перечисляете, какой интерфейс какому классу соответствует, а он создаёт объекты вместе со всеми зависимостями.\n```text\n// dotnet package add Microsoft.Extensions.DependencyInjection\nusing Microsoft.Extensions.DependencyInjection;\n\nvar services = new ServiceCollection();\nservices.AddSingleton<ISender, EmailSender>();\nservices.AddScoped<IOrderRepository, SqlOrders>();\nservices.AddTransient<OrderService>();\n\nusing var provider = services.BuildServiceProvider();\nusing var scope = provider.CreateScope();\nvar orders = scope.ServiceProvider.GetRequiredService<OrderService>();\n```\nПорядок работы: `ServiceCollection` — список правил, `BuildServiceProvider` превращает его в готовый контейнер, `GetRequiredService` просит объект. Если правила нет, `GetRequiredService` бросит `InvalidOperationException`, а `GetService` вернёт `null`.\n\nПолезные возможности:\n- зарегистрировать создание вручную: `services.AddSingleton<ISender>(sp => new EmailSender(\"host\"))`;\n- зарегистрировать несколько реализаций одного интерфейса и получить все сразу через `IEnumerable<IRule>` в конструкторе; при запросе одного `IRule` придёт последняя;\n- дать реализациям имена: `AddKeyedSingleton<ISender, SmsSender>(\"sms\")`.\n\n### Что внутри\nИдея контейнера проста: словарь «тип → как создать» и рефлексия, которая смотрит на конструктор. Вот рабочая модель в несколько строк:\n```csharp\nvar box = new Dictionary<Type, Type>\n{\n    [typeof(IClock)] = typeof(NoonClock),\n    [typeof(Greeter)] = typeof(Greeter)\n};\nvar greeter = (Greeter)Create(typeof(Greeter));\nConsole.WriteLine(greeter.Hello()); // Сейчас 12:00\n\nobject Create(Type type)\n{\n    var ctor = box[type].GetConstructors()[0];\n    var args = ctor.GetParameters().Select(p => Create(p.ParameterType)).ToArray();\n    return ctor.Invoke(args);\n}\n\ninterface IClock { string Now(); }\nclass NoonClock : IClock { public string Now() => \"12:00\"; }\nclass Greeter(IClock clock) { public string Hello() => $\"Сейчас {clock.Now()}\"; }\n```\nМетод `Create` рекурсивно создаёт всё, что просит конструктор.\n\n> Не передавайте сам контейнер в классы, чтобы они доставали из него что захотят. Это приём Service Locator: зависимости снова скрыты, и ошибка проявится только при запуске.\n\n## Время жизни: Singleton, Scoped, Transient\nПри регистрации выбирают, как долго живёт объект:\n- **Singleton** — один объект на всю программу: кэш, часы, настройки. К нему обращаются из разных потоков, поэтому он должен быть потокобезопасным;\n- **Scoped** — один объект на **область** (scope). В веб-приложении область — это один HTTP-запрос. Так живут подключение к базе и всё, что с ним связано;\n- **Transient** — новый объект при каждом обращении: лёгкие службы без состояния.\n\nОбласти можно создавать и самому через `CreateScope()`. Когда область закрывается, контейнер вызывает `Dispose` у созданных в ней объектов. Singleton закроется вместе с контейнером. Самому вызывать `Dispose` у полученных из контейнера служб не нужно.\n\n### Захваченная зависимость\nСамая известная ошибка: Singleton получает в конструктор Scoped-службу. Singleton живёт всегда и держит её тоже всегда. Подключение к базе, рассчитанное на один запрос, становится общим для всех. Правило: служба не должна зависеть от того, кто живёт **меньше** неё.\n\nВ режиме разработки хост проверяет это при запуске и сообщит об ошибке. Если одиночке нужна Scoped-служба, внедряют `IServiceScopeFactory` и создают область на время работы.\n\n## IConfiguration и IOptions\nАдрес сервера и пароль не должны лежать в коде: у разработчика и у рабочего сервера они разные. **Конфигурация** собирает пары «ключ — значение» из нескольких источников. Обычный порядок такой:\n- `appsettings.json`;\n- `appsettings.Development.json` или другой файл по имени окружения;\n- секреты пользователя (user secrets) — только при разработке;\n- переменные окружения;\n- аргументы командной строки.\n\nКаждый следующий источник **перекрывает** предыдущий. Вложенность записывают двоеточием: `Smtp:Port`. В переменных окружения вместо двоеточия ставят два подчёркивания: `Smtp__Port`. Регистр букв в ключах не важен.\n```text\n// appsettings.json\n{ \"Smtp\": { \"Host\": \"localhost\", \"Port\": 25 } }\n\n// чтение напрямую\nstring? host = builder.Configuration[\"Smtp:Host\"];\nint port = builder.Configuration.GetValue<int>(\"Smtp:Port\");\n```\n> Пароли и ключи не кладут в appsettings.json: файл попадёт в Git. Для разработки есть dotnet user-secrets, для сервера — переменные окружения или хранилище секретов.\n\n### Настройки как класс\nСтроковые ключи по всей программе — источник опечаток. Удобнее описать класс и связать его с разделом:\n```text\nclass SmtpOptions\n{\n    [Required] public string Host { get; set; } = \"\";\n    [Range(1, 65535)] public int Port { get; set; } = 25;\n}\n\nbuilder.Services.AddOptions<SmtpOptions>()\n    .BindConfiguration(\"Smtp\")\n    .ValidateDataAnnotations()\n    .ValidateOnStart();\n\nclass EmailSender(IOptions<SmtpOptions> options) : ISender\n{\n    private readonly SmtpOptions smtp = options.Value;\n}\n```\n`ValidateOnStart` останавливает запуск, если настройки неверны. Это лучше, чем узнать об ошибке ночью при первом письме.\n\nЕсть три интерфейса:\n- `IOptions<T>` — значение читается один раз;\n- `IOptionsSnapshot<T>` — Scoped, свежее значение на каждый запрос;\n- `IOptionsMonitor<T>` — Singleton, `CurrentValue` всегда актуально, есть подписка на изменения.\n\n## ILogger\n**Журнал** (log) — записи о работе программы. На сервере некому смотреть в консоль, и журнал часто остаётся единственным свидетелем ошибки. Класс просит `ILogger<T>`, где `T` — он сам; имя станет **категорией** записи:\n```text\nclass OrderService(ILogger<OrderService> logger)\n{\n    public void Pay(int id, decimal sum)\n    {\n        logger.LogInformation(\"Заказ {OrderId} оплачен на {Sum}\", id, sum);\n        try { /* ... */ }\n        catch (Exception ex)\n        {\n            logger.LogError(ex, \"Не удалось оплатить заказ {OrderId}\", id);\n            throw;\n        }\n    }\n}\n```\nУровни по возрастанию важности:\n- `Trace` и `Debug` — подробности для разработчика;\n- `Information` — обычные события: заказ создан;\n- `Warning` — странно, но работаем: повтор запроса;\n- `Error` — действие не выполнено;\n- `Critical` — программа не может работать.\n\nВ настройках задают наименьший уровень, причём для разных категорий свой: для `Default` — `Information`, для `Microsoft.AspNetCore` — `Warning`. Всё, что ниже, отбрасывается.\n\n### Структурные сообщения\nОбратите внимание: в примере нет знака `$`. Метки `{OrderId}` заполняются по порядку аргументов, а журнал хранит их отдельно от текста. Потом можно найти все записи, где `OrderId` равен 7. При интерполяции получится просто строка: поиск по полю пропадёт, а строка будет собрана, даже если уровень выключен.\n\nНе пишите в журнал пароли, номера карт и токены.\n\n## Generic Host\n**Хост** объединяет всё сказанное: контейнер, настройки, журнал, запуск и остановку. Его используют и веб-приложения, и фоновые службы:\n```text\n// dotnet package add Microsoft.Extensions.Hosting\nvar builder = Host.CreateApplicationBuilder(args);\nbuilder.Services.AddSingleton<IClock, SystemClock>();\nbuilder.Services.AddHostedService<CleanupWorker>();\nusing var host = builder.Build();\nawait host.RunAsync(); // работает до Ctrl+C или сигнала остановки\n\nclass CleanupWorker(ILogger<CleanupWorker> logger) : BackgroundService\n{\n    protected override async Task ExecuteAsync(CancellationToken stop)\n    {\n        while (!stop.IsCancellationRequested)\n        {\n            logger.LogInformation(\"Уборка\");\n            await Task.Delay(TimeSpan.FromMinutes(1), stop);\n        }\n    }\n}\n```\nФоновые службы запускаются в порядке регистрации, а останавливаются в обратном. При остановке токен `stop` отменяется: служба должна быстро закончить работу. Это называют **мягкой остановкой** (graceful shutdown).\n\nОкружение задаёт переменная `DOTNET_ENVIRONMENT`. Обычные значения — `Development`, `Staging` и `Production`; если переменной нет, считается `Production`.\n\n## Итоги\n- Зависимости передают через конструктор, создают их в одном месте при старте.\n- Контейнер хранит правила «интерфейс → класс» и собирает объекты сам.\n- Singleton — один на программу, Scoped — один на запрос, Transient — каждый раз новый.\n- Долгоживущая служба не должна зависеть от короткоживущей.\n- Поздние источники настроек перекрывают ранние; настройки удобно читать классом через `IOptions<T>`.\n- В журнал пишут шаблоны с метками, а не интерполированные строки.\n- Хост соединяет контейнер, настройки, журнал и фоновые службы.",
  "tasks": [
   {
    "q": "Класс Welcome получает через конструктор интерфейс ILanguage и строит приветствие. Напишите реализации Russian («Привет, имя!») и English («Hello, имя!»). Выбор языка сделайте в основной программе, класс Welcome о нём не знает.\n\n\nВходные данные:\nДве строки: в первой язык ru или en, во второй имя.\n\nВыходные данные:\nДве строки: приветствие и длина приветствия.",
    "lang": "csharp",
    "starter": "ILanguage language = Console.ReadLine() == \"ru\" ? new Russian() : new English();\nvar welcome = new Welcome(language);\nstring text = welcome.For(Console.ReadLine()!);\nConsole.WriteLine(text);\nConsole.WriteLine(text.Length);\n\ninterface ILanguage { string Hello { get; } }\n// напишите Russian, English и Welcome",
    "solution": "ILanguage language = Console.ReadLine() == \"ru\" ? new Russian() : new English();\nvar welcome = new Welcome(language);\nstring text = welcome.For(Console.ReadLine()!);\nConsole.WriteLine(text);\nConsole.WriteLine(text.Length);\n\ninterface ILanguage { string Hello { get; } }\nclass Russian : ILanguage { public string Hello => \"Привет\"; }\nclass English : ILanguage { public string Hello => \"Hello\"; }\nclass Welcome(ILanguage language)\n{\n    public string For(string name) => $\"{language.Hello}, {name}!\";\n}",
    "method": "Основная программа — корень композиции: здесь выбирают реализацию. Welcome пользуется только интерфейсом, поэтому новый язык не потребует его менять.",
    "tests": [
     {
      "input": "ru\nАнна",
      "expected": "Привет, Анна!\n13"
     },
     {
      "input": "en\nBob",
      "expected": "Hello, Bob!\n11"
     },
     {
      "input": "en\nЗарина",
      "expected": "Hello, Зарина!\n14"
     }
    ]
   },
   {
    "q": "Соберите настройки из нескольких источников: поздний перекрывает ранний. Регистр букв в ключах не важен.\n\n\nВходные данные:\nНесколько строк до конца ввода. Строка вида [имя] начинает новый источник, остальные строки — пары ключ=значение.\n\nВыходные данные:\nДля каждого ключа строка «ключ = значение (источник)», где источник — тот, который дал последнее значение. Ключи маленькими буквами, по алфавиту.",
    "lang": "csharp",
    "starter": "var settings = new Dictionary<string, (string Value, string Source)>();\nstring source = \"\";\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    // разберите строку\n}",
    "solution": "var settings = new Dictionary<string, (string Value, string Source)>();\nstring source = \"\";\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    if (line.StartsWith('['))\n    {\n        source = line.Trim('[', ']');\n        continue;\n    }\n    var kv = line.Split('=', 2);\n    settings[kv[0].ToLower()] = (kv[1], source);\n}\nforeach (var (key, v) in settings.OrderBy(x => x.Key))\n    Console.WriteLine($\"{key} = {v.Value} ({v.Source})\");",
    "method": "Присваивание по ключу заменяет старое значение, поэтому побеждает последний источник. Имя источника храним рядом: при поиске ошибки важно знать, откуда взялась настройка. Split с числом 2 не разрежет значение, внутри которого есть знак =.",
    "tests": [
     {
      "input": "[appsettings]\nPort=80\nHost=localhost\n[env]\nPORT=8080",
      "expected": "host = localhost (appsettings)\nport = 8080 (env)"
     },
     {
      "input": "[json]\nkey=a=b",
      "expected": "key = a=b (json)"
     },
     {
      "input": "[a]\nx=1\n[b]\nx=2\n[args]\nx=3",
      "expected": "x = 3 (args)"
     }
    ]
   },
   {
    "q": "Напишите журнал с наименьшим уровнем. Уровни по возрастанию: Trace, Debug, Information, Warning, Error, Critical. Сообщения ниже заданного уровня не печатаются.\n\n\nВходные данные:\nВ первой строке наименьший уровень. Дальше до конца ввода строки: уровень, пробел, текст сообщения.\n\nВыходные данные:\nНапечатанные сообщения в виде «[уровень] текст», затем строка «пропущено: k».",
    "lang": "csharp",
    "starter": "",
    "solution": "var min = Enum.Parse<Level>(Console.ReadLine()!);\nint skipped = 0;\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var p = line.Split(' ', 2);\n    var level = Enum.Parse<Level>(p[0]);\n    if (level < min) skipped++;\n    else Console.WriteLine($\"[{level}] {p[1]}\");\n}\nConsole.WriteLine($\"пропущено: {skipped}\");\n\nenum Level { Trace, Debug, Information, Warning, Error, Critical }",
    "method": "Значения enum — числа по порядку, поэтому уровни можно сравнивать знаком меньше. Порядок объявления здесь важен. Enum.Parse превращает текст в значение перечисления.",
    "tests": [
     {
      "input": "Warning\nInformation старт\nError нет связи\nWarning медленный ответ",
      "expected": "[Error] нет связи\n[Warning] медленный ответ\nпропущено: 1"
     },
     {
      "input": "Trace\nDebug шаг 1",
      "expected": "[Debug] шаг 1\nпропущено: 0"
     },
     {
      "input": "Critical\nError a\nWarning b",
      "expected": "пропущено: 2"
     }
    ]
   },
   {
    "q": "Подставьте значения в структурное сообщение журнала. Метки в фигурных скобках заполняются по порядку аргументов, а не по имени. Кроме текста выведите сами поля.\n\n\nВходные данные:\nВ первой строке шаблон с метками (от 1 до 10, имена разные). Во второй строке значения через пробел, их столько же, сколько меток.\n\nВыходные данные:\nВ первой строке готовый текст. Дальше по строке на метку: «имя=значение», в порядке меток.",
    "lang": "csharp",
    "starter": "",
    "solution": "string template = Console.ReadLine()!;\nvar values = Console.ReadLine()!.Split(' ');\nvar fields = new List<string>();\nstring text = \"\";\nint pos = 0;\nwhile (true)\n{\n    int open = template.IndexOf('{', pos);\n    if (open < 0) break;\n    int close = template.IndexOf('}', open);\n    string value = values[fields.Count];\n    text += template[pos..open] + value;\n    fields.Add($\"{template[(open + 1)..close]}={value}\");\n    pos = close + 1;\n}\ntext += template[pos..];\nConsole.WriteLine(text);\nforeach (var f in fields) Console.WriteLine(f);",
    "method": "Идём от скобки к скобке, копируем текст между ними и берём очередное значение. Список полей — то, ради чего нужны метки: система журналов сможет искать записи по OrderId. При обычной интерполяции остался бы только текст.",
    "tests": [
     {
      "input": "Заказ {OrderId} оплачен на {Sum} руб.\n7 150",
      "expected": "Заказ 7 оплачен на 150 руб.\nOrderId=7\nSum=150"
     },
     {
      "input": "{User} вошёл\nanna",
      "expected": "anna вошёл\nUser=anna"
     },
     {
      "input": "из {B} в {A}\n1 2",
      "expected": "из 1 в 2\nB=1\nA=2"
     }
    ]
   },
   {
    "q": "Напишите контейнер с временем жизни Singleton и Transient. Служба — это имя; экземпляр получает общий для всех номер по порядку создания, начиная с 1. Singleton создаётся при первом обращении и потом возвращается тот же, Transient каждый раз новый.\n\n\nВходные данные:\nВ первой строке службы через пробел в виде имя:singleton или имя:transient. Во второй строке обращения — имена через пробел.\n\nВыходные данные:\nДля каждого обращения строка «имя #номер». Если служба не зарегистрирована: «нет службы имя».",
    "lang": "csharp",
    "starter": "var box = new Container();\nforeach (var s in Console.ReadLine()!.Split(' '))\n{\n    var p = s.Split(':');\n    box.Add(p[0], p[1] == \"singleton\");\n}\nforeach (var name in Console.ReadLine()!.Split(' '))\n    Console.WriteLine(box.Get(name));\n\nclass Container\n{\n    public void Add(string name, bool singleton) { }\n    public string Get(string name) => \"\";\n}",
    "solution": "var box = new Container();\nforeach (var s in Console.ReadLine()!.Split(' '))\n{\n    var p = s.Split(':');\n    box.Add(p[0], p[1] == \"singleton\");\n}\nforeach (var name in Console.ReadLine()!.Split(' '))\n    Console.WriteLine(box.Get(name));\n\nclass Container\n{\n    readonly Dictionary<string, bool> rules = new();\n    readonly Dictionary<string, int> singles = new();\n    int created;\n\n    public void Add(string name, bool singleton) => rules[name] = singleton;\n\n    public string Get(string name)\n    {\n        if (!rules.TryGetValue(name, out bool singleton)) return $\"нет службы {name}\";\n        if (!singleton) return $\"{name} #{++created}\";\n        if (!singles.TryGetValue(name, out int id))\n            singles[name] = id = ++created;\n        return $\"{name} #{id}\";\n    }\n}",
    "method": "Правила и готовые одиночки хранятся отдельно. Одиночка создаётся лениво, при первом обращении: так же поступает и настоящий контейнер.",
    "tests": [
     {
      "input": "clock:singleton mail:transient\nclock mail mail clock",
      "expected": "clock #1\nmail #2\nmail #3\nclock #1"
     },
     {
      "input": "a:transient\na b a",
      "expected": "a #1\nнет службы b\na #2"
     },
     {
      "input": "x:singleton y:singleton\ny x y",
      "expected": "y #1\nx #2\ny #1"
     }
    ]
   },
   {
    "q": "Добавьте третий срок жизни — Scoped. Есть службы: cache — singleton, db — scoped, mail — transient. Команда begin начинает новый запрос (новую область), предыдущая область при этом закрывается. Экземпляры нумеруются отдельно для каждой службы, с 1.\n\n\nВходные данные:\nОдна строка: команды через пробел: begin, cache, db или mail. Первая команда всегда begin.\n\nВыходные данные:\nДля каждой команды begin строка «запрос k», для остальных «имя #номер».",
    "lang": "csharp",
    "starter": "",
    "solution": "var counters = new Dictionary<string, int>();\nvar singles = new Dictionary<string, int>();\nvar scope = new Dictionary<string, int>();\nint request = 0;\nforeach (var cmd in Console.ReadLine()!.Split(' '))\n{\n    if (cmd == \"begin\")\n    {\n        scope = new();\n        Console.WriteLine($\"запрос {++request}\");\n        continue;\n    }\n    int id = cmd switch\n    {\n        \"cache\" => GetOrCreate(singles, cmd),\n        \"db\" => GetOrCreate(scope, cmd),\n        _ => Create(cmd)\n    };\n    Console.WriteLine($\"{cmd} #{id}\");\n}\n\nint Create(string name) => counters[name] = counters.GetValueOrDefault(name) + 1;\n\nint GetOrCreate(Dictionary<string, int> store, string name)\n{\n    if (!store.TryGetValue(name, out int id)) store[name] = id = Create(name);\n    return id;\n}",
    "method": "Разница между сроками жизни — только в том, где хранится готовый объект: в общем словаре, в словаре текущей области или нигде. Новый запрос получает пустой словарь области, поэтому db создаётся заново.",
    "tests": [
     {
      "input": "begin db db cache begin db cache",
      "expected": "запрос 1\ndb #1\ndb #1\ncache #1\nзапрос 2\ndb #2\ncache #1"
     },
     {
      "input": "begin mail mail",
      "expected": "запрос 1\nmail #1\nmail #2"
     },
     {
      "input": "begin begin db begin db db",
      "expected": "запрос 1\nзапрос 2\ndb #1\nзапрос 3\ndb #2\ndb #2"
     }
    ]
   },
   {
    "q": "Найдите захваченные зависимости. Служба не должна зависеть от той, что живёт меньше: singleton живёт дольше scoped, scoped дольше transient. Ошибкой считайте только зависимость singleton от scoped: именно её запрещает настоящий контейнер. Проверяйте прямые зависимости.\n\n\nВходные данные:\nВ первой строке количество служб n (от 1 до 50). Дальше n строк: имя, срок жизни (singleton, scoped или transient) и имена зависимостей через пробел; зависимостей может не быть. Все зависимости есть в списке.\n\nВыходные данные:\nДля каждой ошибки строка «A (singleton) держит B (scoped)», в порядке ввода. Если ошибок нет, слово «верно».",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nvar rows = new List<string[]>();\nfor (int i = 0; i < n; i++) rows.Add(Console.ReadLine()!.Split(' '));\nvar life = rows.ToDictionary(r => r[0], r => r[1]);\nvar errors =\n    from r in rows\n    where r[1] == \"singleton\"\n    from dep in r.Skip(2)\n    where life[dep] == \"scoped\"\n    select $\"{r[0]} (singleton) держит {dep} (scoped)\";\nvar list = errors.ToList();\nConsole.WriteLine(list.Count == 0 ? \"верно\" : string.Join(\"\\n\", list));",
    "method": "Сначала нужен словарь сроков жизни: зависимость может быть описана позже. Затем для каждого singleton проверяем его список. Настоящий контейнер делает такую проверку при запуске, если включена ValidateScopes.",
    "tests": [
     {
      "input": "3\nCache singleton Db\nDb scoped\nOrders scoped Db Cache",
      "expected": "Cache (singleton) держит Db (scoped)"
     },
     {
      "input": "2\nClock singleton\nMail transient Clock",
      "expected": "верно"
     },
     {
      "input": "4\nA singleton B C D\nB scoped\nC transient\nD scoped",
      "expected": "A (singleton) держит B (scoped)\nA (singleton) держит D (scoped)"
     }
    ]
   },
   {
    "q": "Напишите метод Bind<T>, который создаёт объект настроек и заполняет его свойства из словаря по ключам раздел:Свойство. Класс SmtpOptions: Host (строка, сначала localhost), Port (целое, сначала 25), Ssl (bool, сначала false). После привязки проверьте: Host не пустой, Port от 1 до 65535.\n\n\nВходные данные:\nСтроки ключ=значение до конца ввода, например Smtp:Port=587. Ключи других разделов нужно пропустить. Значения подходят по типу, регистр ключей точный.\n\nВыходные данные:\nЕсли всё верно, строка «Host:Port ssl=Ssl». Иначе строки «неверный Host» и (или) «неверный Port».",
    "lang": "csharp",
    "starter": "var config = new Dictionary<string, string>();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var kv = line.Split('=', 2);\n    config[kv[0]] = kv[1];\n}\nvar o = Bind<SmtpOptions>(\"Smtp\");\n// проверьте и выведите\n\nT Bind<T>(string section) where T : new()\n{\n    var result = new T();\n    // переберите typeof(T).GetProperties()\n    return result;\n}\n\nclass SmtpOptions\n{\n    public string Host { get; set; } = \"localhost\";\n    public int Port { get; set; } = 25;\n    public bool Ssl { get; set; }\n}",
    "solution": "var config = new Dictionary<string, string>();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var kv = line.Split('=', 2);\n    config[kv[0]] = kv[1];\n}\nvar o = Bind<SmtpOptions>(\"Smtp\");\nbool ok = true;\nif (o.Host == \"\") { ok = false; Console.WriteLine(\"неверный Host\"); }\nif (o.Port is < 1 or > 65535) { ok = false; Console.WriteLine(\"неверный Port\"); }\nif (ok) Console.WriteLine($\"{o.Host}:{o.Port} ssl={o.Ssl}\");\n\nT Bind<T>(string section) where T : new()\n{\n    var result = new T();\n    foreach (var p in typeof(T).GetProperties())\n        if (config.TryGetValue($\"{section}:{p.Name}\", out var text))\n            p.SetValue(result, Convert.ChangeType(text, p.PropertyType));\n    return result;\n}\n\nclass SmtpOptions\n{\n    public string Host { get; set; } = \"localhost\";\n    public int Port { get; set; } = 25;\n    public bool Ssl { get; set; }\n}",
    "method": "Перебираем свойства и ищем ключ раздел:имя. Если ключа нет, остаётся значение по умолчанию из класса. Проверка сразу после чтения — то же, что ValidateOnStart: неверные настройки видны при запуске.",
    "tests": [
     {
      "input": "Smtp:Host=mail.tj\nSmtp:Port=587\nDb:Host=sql",
      "expected": "mail.tj:587 ssl=False"
     },
     {
      "input": "Smtp:Ssl=true",
      "expected": "localhost:25 ssl=True"
     },
     {
      "input": "Smtp:Host=\nSmtp:Port=70000",
      "expected": "неверный Host\nневерный Port"
     }
    ]
   },
   {
    "q": "Напишите контейнер, который сам создаёт зависимости через рефлексию. Метод Resolve смотрит на параметры единственного конструктора и рекурсивно создаёт их. Все службы — одиночки. При создании каждая служба печатает «создан имя». Классы: Database без зависимостей; Logger без зависимостей; UserStore(Database, Logger); Shop(UserStore, Logger).\n\n\nВходные данные:\nОдна строка: имена классов через пробел, которые нужно получить по очереди (от 1 до 10).\n\nВыходные данные:\nСтроки о создании в том порядке, в котором объекты создаются (параметры создаются слева направо). В конце строка «всего: k» — количество созданных объектов.",
    "lang": "csharp",
    "starter": "var types = new[] { typeof(Database), typeof(Logger), typeof(UserStore), typeof(Shop) };\nvar ready = new Dictionary<Type, object>();\nforeach (var name in Console.ReadLine()!.Split(' '))\n    Resolve(types.First(t => t.Name == name));\nConsole.WriteLine($\"всего: {ready.Count}\");\n\nobject Resolve(Type type)\n{\n    // верните готовый объект или создайте новый\n    return new object();\n}\n\nclass Database { public Database() => Console.WriteLine(\"создан Database\"); }\nclass Logger { public Logger() => Console.WriteLine(\"создан Logger\"); }\nclass UserStore { public UserStore(Database db, Logger log) => Console.WriteLine(\"создан UserStore\"); }\nclass Shop { public Shop(UserStore users, Logger log) => Console.WriteLine(\"создан Shop\"); }",
    "solution": "var types = new[] { typeof(Database), typeof(Logger), typeof(UserStore), typeof(Shop) };\nvar ready = new Dictionary<Type, object>();\nforeach (var name in Console.ReadLine()!.Split(' '))\n    Resolve(types.First(t => t.Name == name));\nConsole.WriteLine($\"всего: {ready.Count}\");\n\nobject Resolve(Type type)\n{\n    if (ready.TryGetValue(type, out var found)) return found;\n    var ctor = type.GetConstructors()[0];\n    var args = new List<object>();\n    foreach (var p in ctor.GetParameters()) args.Add(Resolve(p.ParameterType));\n    return ready[type] = ctor.Invoke(args.ToArray());\n}\n\nclass Database { public Database() => Console.WriteLine(\"создан Database\"); }\nclass Logger { public Logger() => Console.WriteLine(\"создан Logger\"); }\nclass UserStore { public UserStore(Database db, Logger log) => Console.WriteLine(\"создан UserStore\"); }\nclass Shop { public Shop(UserStore users, Logger log) => Console.WriteLine(\"создан Shop\"); }",
    "method": "Сначала смотрим готовые объекты, затем создаём аргументы конструктора тем же методом Resolve и вызываем конструктор. Logger нужен дважды, но создаётся один раз. Если бы два класса требовали друг друга, рекурсия не закончилась бы: настоящий контейнер сообщает о такой циклической зависимости.",
    "tests": [
     {
      "input": "Shop",
      "expected": "создан Database\nсоздан Logger\nсоздан UserStore\nсоздан Shop\nвсего: 4"
     },
     {
      "input": "Logger UserStore Logger",
      "expected": "создан Logger\nсоздан Database\nсоздан UserStore\nвсего: 3"
     },
     {
      "input": "Database",
      "expected": "создан Database\nвсего: 1"
     }
    ]
   },
   {
    "q": "Смоделируйте хост. Фоновые службы запускаются по порядку регистрации, затем каждая работает, пока не отменён токен, и при остановке завершается. Остановка идёт в обратном порядке. Если при запуске службы bad происходит ошибка, остальные не запускаются, а уже запущенные останавливаются.\n\n\nВходные данные:\nВ первой строке имена служб через пробел (от 1 до 10, имена разные). Служба с именем bad не может запуститься.\n\nВыходные данные:\nДля каждой запущенной службы строка «старт имя». Если дошли до bad, строка «ошибка bad», иначе строка «работаем». Затем строки «стоп имя» в обратном порядке запуска.",
    "lang": "csharp",
    "starter": "var host = new MiniHost();\nforeach (var name in Console.ReadLine()!.Split(' ')) host.Add(new Worker(name));\nawait host.RunAsync();\n\ninterface IHostedService\n{\n    Task StartAsync();\n    Task StopAsync();\n}\n// напишите Worker и MiniHost",
    "solution": "var host = new MiniHost();\nforeach (var name in Console.ReadLine()!.Split(' ')) host.Add(new Worker(name));\nawait host.RunAsync();\n\ninterface IHostedService\n{\n    Task StartAsync();\n    Task StopAsync();\n}\n\nclass Worker(string name) : IHostedService\n{\n    public async Task StartAsync()\n    {\n        await Task.Delay(1);\n        if (name == \"bad\") throw new InvalidOperationException(name);\n        Console.WriteLine($\"старт {name}\");\n    }\n    public async Task StopAsync()\n    {\n        await Task.Delay(1);\n        Console.WriteLine($\"стоп {name}\");\n    }\n}\n\nclass MiniHost\n{\n    readonly List<IHostedService> services = new();\n    public void Add(IHostedService s) => services.Add(s);\n\n    public async Task RunAsync()\n    {\n        var started = new Stack<IHostedService>();\n        try\n        {\n            foreach (var s in services)\n            {\n                await s.StartAsync();\n                started.Push(s);\n            }\n            Console.WriteLine(\"работаем\");\n        }\n        catch (InvalidOperationException e)\n        {\n            Console.WriteLine($\"ошибка {e.Message}\");\n        }\n        while (started.Count > 0) await started.Pop().StopAsync();\n    }\n}",
    "method": "В список запущенных служба попадает только после удачного старта, поэтому останавливаем ровно то, что работает. Обратный порядок нужен, потому что поздние службы могут зависеть от ранних. Ожидание await по очереди сохраняет порядок сообщений.",
    "tests": [
     {
      "input": "web queue",
      "expected": "старт web\nстарт queue\nработаем\nстоп queue\nстоп web"
     },
     {
      "input": "db bad web",
      "expected": "старт db\nошибка bad\nстоп db"
     },
     {
      "input": "bad",
      "expected": "ошибка bad"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что такое внедрение зависимостей?",
    "o": [
     "Класс получает нужные объекты снаружи",
     "Класс сам создаёт всё нужное через new",
     "Класс наследует все нужные методы",
     "Класс хранит все объекты в статических полях"
    ],
    "a": 0,
    "e": "Обычно зависимости передают через конструктор, и класс не знает их конкретных типов."
   },
   {
    "q": "Сколько объектов создаст контейнер для Singleton за 100 запросов?",
    "o": [
     "1",
     "100",
     "По одному на поток",
     "0"
    ],
    "a": 0,
    "e": "Singleton создаётся один раз и живёт до конца программы."
   },
   {
    "q": "Чему соответствует область (scope) в веб-приложении?",
    "o": [
     "Одному пользователю",
     "Одному контроллеру",
     "Всему времени работы сервера",
     "Одному HTTP-запросу"
    ],
    "a": 3,
    "e": "Все Scoped-службы внутри одного запроса общие, следующий запрос получит новые."
   },
   {
    "q": "Почему опасно внедрять Scoped-службу в Singleton?",
    "o": [
     "Программа не соберётся",
     "Scoped-служба станет работать медленнее",
     "Scoped-служба останется жить вместе с Singleton",
     "Singleton будет создаваться для каждого запроса"
    ],
    "a": 2,
    "e": "Объект, рассчитанный на один запрос, станет общим для всех. Это захваченная зависимость."
   },
   {
    "q": "Что делает GetRequiredService, если служба не зарегистрирована?",
    "o": [
     "Возвращает null",
     "Бросает исключение",
     "Создаёт объект по умолчанию",
     "Ждёт регистрации"
    ],
    "a": 1,
    "e": "null в таком случае возвращает GetService."
   },
   {
    "q": "Порт указан в appsettings.json и в переменной окружения. Какой победит?",
    "o": [
     "Из переменной окружения",
     "Из appsettings.json",
     "Тот, что больше",
     "Возникнет ошибка запуска"
    ],
    "a": 0,
    "e": "Поздние источники перекрывают ранние, а переменные окружения читаются после файлов."
   },
   {
    "q": "Как записать ключ Smtp:Port в переменной окружения?",
    "o": [
     "Smtp__Port",
     "Smtp-Port",
     "Smtp/Port",
     "SmtpPort"
    ],
    "a": 0,
    "e": "Два подчёркивания заменяют двоеточие, оно разрешено не во всех системах."
   },
   {
    "q": "Как правильно записать сообщение в журнал?",
    "o": [
     "logger.LogInformation(\"Заказ {OrderId} оплачен\", id)",
     "logger.LogInformation($\"Заказ {id} оплачен\")",
     "logger.LogInformation(\"Заказ \" + id + \" оплачен\")",
     "logger.LogInformation(\"Заказ id оплачен\")"
    ],
    "a": 0,
    "e": "Шаблон с меткой сохраняет OrderId отдельным полем, и по нему можно искать."
   },
   {
    "q": "Какой уровень подходит для события «заказ не удалось сохранить»?",
    "o": [
     "Trace",
     "Information",
     "Debug",
     "Error"
    ],
    "a": 3,
    "e": "Действие не выполнено, но программа продолжает работать. Critical оставляют для полного отказа."
   },
   {
    "q": "Что делает Generic Host?",
    "o": [
     "Соединяет контейнер, настройки, журнал и запуск служб",
     "Хранит файлы сайта в интернете",
     "Заменяет собой операционную систему",
     "Компилирует проект перед запуском"
    ],
    "a": 0,
    "e": "Он управляет жизнью приложения: от чтения настроек до мягкой остановки."
   }
  ]
 }
]);
