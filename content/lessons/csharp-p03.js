addLessons("csharp", [
 {
  "id": "cs-3-1",
  "body": "## Зачем нужны классы\nДо сих пор данные лежали в отдельных переменных: имя в одной, возраст в другой. Если пользователей сто, понадобятся два массива, и нужно следить, чтобы имя номер 5 соответствовало возрасту номер 5. Стоит отсортировать один массив, и всё перепутается.\n\n**Класс** объединяет связанные данные и действия над ними в новый тип. Вы словно расширяете язык: к `int` и `string` добавляются `User`, `Order`, `Car`.\n\n### Класс и объект\nКласс — это чертёж. По одному чертежу можно построить много домов. **Объект** (ещё говорят «экземпляр») — конкретный дом, построенный по чертежу. Объект создают словом `new`:\n```csharp\nCat first = new Cat();\nfirst.Name = \"Барсик\";\nfirst.Age = 3;\n\nCat second = new Cat();\nsecond.Name = \"Мурка\";\nsecond.Age = 5;\n\nConsole.WriteLine($\"{first.Name}: {first.Age}\");   // Барсик: 3\nConsole.WriteLine($\"{second.Name}: {second.Age}\"); // Мурка: 5\n\nclass Cat\n{\n    public string Name = \"\";\n    public int Age;\n}\n```\nУ каждого объекта своя копия данных: изменение `first` не затрагивает `second`. К содержимому обращаются через точку.\n\n> В файле с операторами верхнего уровня классы пишут после всех команд. Если поставить класс в начало, компилятор сообщит об ошибке. В больших проектах каждый класс кладут в отдельный файл.\n\nИмена классов начинают с большой буквы и выбирают в единственном числе: `Cat`, а не `cats`.\n\n## Поля и методы\n**Поле** — переменная внутри класса. Если не дать полю значение, оно получит значение по умолчанию: 0 для чисел, `false` для `bool`. Текстовым полям лучше сразу писать `= \"\"`, иначе компилятор предупредит, что в поле пока нет строки.\n\n**Метод** класса — это действие объекта. Он видит поля своего объекта без всяких параметров:\n```csharp\nCounter clicks = new Counter();\nclicks.Add();\nclicks.Add();\nclicks.Show(); // Счёт: 2\n\nCounter other = new Counter();\nother.Show();  // Счёт: 0\n\nclass Counter\n{\n    public int Value;\n\n    public void Add()\n    {\n        Value++;\n    }\n\n    public void Show()\n    {\n        Console.WriteLine($\"Счёт: {Value}\");\n    }\n}\n```\nВызов `clicks.Add()` увеличивает `Value` именно у `clicks`.\n\n### Короткая запись метода\nЕсли метод состоит из одного выражения, фигурные скобки и `return` заменяют стрелкой `=>`:\n```csharp\nSquare s = new Square();\ns.Side = 4;\nConsole.WriteLine(s.Area()); // 16\n\nclass Square\n{\n    public int Side;\n    public int Area() => Side * Side;\n}\n```\nЗапись читается так: «Area возвращает Side * Side». Смысл тот же, строк меньше.\n\n## Конструктор\nЗаполнять поля по одному неудобно, и легко что-нибудь забыть. **Конструктор** — особый метод, который выполняется в момент создания объекта. Его имя совпадает с именем класса, а тип результата не пишут:\n```csharp\nProduct tea = new Product(\"Чай\", 150);\nProduct milk = new(\"Молоко\", 90);\nConsole.WriteLine($\"{tea.Name} {tea.Price}\");   // Чай 150\nConsole.WriteLine($\"{milk.Name} {milk.Price}\"); // Молоко 90\n\nclass Product\n{\n    public string Name;\n    public int Price;\n\n    public Product(string name, int price)\n    {\n        Name = name;\n        Price = price;\n    }\n}\n```\nВо второй строке тип после `new` пропущен: слева уже написано `Product`, и компилятор догадался сам.\n\nПока конструктора нет, C# добавляет пустой, поэтому работало `new Cat()`. Как только вы написали свой конструктор с параметрами, пустой исчезает, и `new Product()` не скомпилируется. Это хорошо: товар без названия создать нельзя.\n\nКонструкторов может быть несколько с разными параметрами. Один может вызвать другой через `: this(...)`:\n```csharp\nTimer a = new Timer(2, 30);\nTimer b = new Timer(5);\nConsole.WriteLine(a.Total); // 150\nConsole.WriteLine(b.Total); // 300\n\nclass Timer\n{\n    public int Total;\n\n    public Timer(int minutes, int seconds)\n    {\n        Total = minutes * 60 + seconds;\n    }\n\n    public Timer(int minutes) : this(minutes, 0)\n    {\n    }\n}\n```\n\n## private и public\nСлово перед полем или методом — **модификатор доступа**:\n- `public` — доступно всем;\n- `private` — доступно только внутри класса. Если ничего не написать, будет `private`.\n\nЗачем что-то прятать? Представьте счёт в банке с открытым полем `Balance`. Любая строка программы сможет написать `account.Balance = -500`. Спрячем поле и разрешим менять его только через методы с проверкой:\n```csharp\nAccount acc = new Account();\nacc.Deposit(100);\nConsole.WriteLine(acc.Withdraw(30));  // True\nConsole.WriteLine(acc.Withdraw(500)); // False\nConsole.WriteLine(acc.GetBalance());  // 70\n\nclass Account\n{\n    private int balance;\n\n    public void Deposit(int sum)\n    {\n        if (sum > 0) balance += sum;\n    }\n\n    public bool Withdraw(int sum)\n    {\n        if (sum <= 0 || sum > balance) return false;\n        balance -= sum;\n        return true;\n    }\n\n    public int GetBalance() => balance;\n}\n```\nЭто называется **инкапсуляция**: объект сам отвечает за правильность своих данных. Обращение к закрытому полю снаружи не пройдёт:\n```csharp\nSafe safe = new Safe();\nsafe.code = 1; // ошибка компиляции: поле code закрыто\n\nclass Safe\n{\n    private int code = 777;\n    public bool Check(int value) => value == code;\n}\n```\n\n## Свойства\nПисать пару методов для чтения и записи каждого поля утомительно. В C# есть **свойства**: снаружи они выглядят как поле, а внутри работают как методы. Часть `get` отвечает за чтение, `set` — за запись:\n```csharp\nPlayer p = new Player(\"Рустам\");\np.Score = 10;\np.Score += 5;\nConsole.WriteLine($\"{p.Name}: {p.Score}\"); // Рустам: 15\n\nclass Player\n{\n    public string Name { get; }\n    public int Score { get; set; }\n\n    public Player(string name)\n    {\n        Name = name;\n    }\n}\n```\nЭто **автосвойства**: поле для хранения C# создаёт сам. Варианты:\n- `{ get; set; }` — читать и менять могут все;\n- `{ get; private set; }` — читают все, меняет только сам класс;\n- `{ get; }` — значение задаёт конструктор, потом оно не меняется.\n\nОткрытые данные в C# принято делать свойствами, а не полями. Поля обычно закрыты.\n\n### Проверка при записи\nЕсли нужна проверка, пишут полную форму. Слово `value` — это значение, которое пытаются записать:\n```csharp\nLamp lamp = new Lamp();\nlamp.Brightness = 250;\nConsole.WriteLine(lamp.Brightness); // 100\nlamp.Brightness = -5;\nConsole.WriteLine(lamp.Brightness); // 0\n\nclass Lamp\n{\n    private int brightness;\n\n    public int Brightness\n    {\n        get { return brightness; }\n        set { brightness = Math.Clamp(value, 0, 100); }\n    }\n}\n```\n`Math.Clamp` возвращает число, зажатое в границы. В C# 14 отдельное поле можно не объявлять: внутри свойства есть слово `field`, оно означает скрытое поле. Тогда хватит записи `public int Brightness { get; set => field = Math.Clamp(value, 0, 100); }`.\n\n### Вычисляемое свойство\nСвойство может ничего не хранить, а считать ответ при каждом чтении:\n```csharp\nBox box = new Box { Width = 3, Height = 4 };\nConsole.WriteLine(box.Area); // 12\nbox.Width = 10;\nConsole.WriteLine(box.Area); // 40\n\nclass Box\n{\n    public int Width { get; set; }\n    public int Height { get; set; }\n    public int Area => Width * Height;\n}\n```\nПлощадь никогда не устареет. Здесь же показан **инициализатор объекта**: в фигурных скобках после `new Box` перечислены свойства и их значения. Он удобен, когда конструктор не нужен.\n\n## Слово this\n`this` означает «этот самый объект», у которого вызвали метод. Чаще всего оно нужно, когда имя параметра совпало с именем поля:\n```csharp\nRobot r = new Robot(\"R2\");\nr.Step().Step().Step();\nConsole.WriteLine($\"{r.Name()} прошёл {r.Steps}\"); // R2 прошёл 3\n\nclass Robot\n{\n    private string name;\n    public int Steps { get; private set; }\n\n    public Robot(string name)\n    {\n        this.name = name; // слева поле, справа параметр\n    }\n\n    public string Name() => name;\n\n    public Robot Step()\n    {\n        Steps++;\n        return this;\n    }\n}\n```\nБез `this` строка `name = name` записала бы параметр сам в себя. Метод `Step` возвращает тот же объект, поэтому вызовы можно писать цепочкой.\n\n## Слово static\nОбычные поля и методы принадлежат объекту. Слово `static` привязывает их к самому **классу**: статическое поле одно на всех.\n```csharp\nTicket a = new Ticket();\nTicket b = new Ticket();\nConsole.WriteLine($\"{a.Number} {b.Number}\"); // 1 2\nConsole.WriteLine(Ticket.Created);           // 2\nConsole.WriteLine(Distance.ToKm(2500));      // 2.5\n\nclass Ticket\n{\n    public static int Created { get; private set; }\n    public int Number { get; }\n\n    public Ticket()\n    {\n        Created++;\n        Number = Created;\n    }\n}\n\nstatic class Distance\n{\n    public static double ToKm(int meters) => meters / 1000.0;\n}\n```\nК статическому обращаются через имя класса: `Ticket.Created`. Вы давно так делаете: `Math.Max`, `Console.WriteLine`, `int.Parse`. Класс с пометкой `static` содержит только статические члены, объект такого класса создать нельзя.\n\nСтатический метод не видит обычных полей: у него нет своего объекта, нет и `this`. Делайте статическим то, чему объект не нужен.\n\n## Короткий конструктор\nС C# 12 параметры можно написать прямо после имени класса. Это **первичный конструктор**, его параметры видны во всём классе. Заодно посмотрим на массив объектов:\n```csharp\nItem[] items = { new Item(\"Ручка\", 20), new Item(\"Тетрадь\", 45) };\nint sum = 0;\nforeach (Item item in items) sum += item.Price;\nConsole.WriteLine(sum); // 65\n\nclass Item(string name, int price)\n{\n    public string Name { get; } = name;\n    public int Price { get; } = price;\n}\n```\nОбе формы конструктора встречаются в настоящем коде.\n\n> Частая ошибка: new Item[3] создаёт массив из трёх пустых мест, но не сами объекты. Каждое место нужно заполнить через new, иначе обращение к свойству остановит программу.\n\n## Итоги\n- Класс описывает новый тип, объект — конкретный экземпляр, его создаёт `new`.\n- Поля хранят данные, методы описывают действия.\n- Конструктор заполняет объект при создании.\n- Свойства дают доступ к данным и умеют проверять значения.\n- Внутренности прячьте через `private`, наружу отдавайте минимум.\n- `this` — текущий объект, `static` — то, что принадлежит всему классу.",
  "tasks": [
   {
    "q": "Опишите класс Book с полями Title (название) и Pages (число страниц). Создайте объект, заполните его из ввода и выведите описание.\n\n\nВходные данные:\nВ первой строке — название книги. Во второй — целое число страниц (от 1 до 5000).\n\nВыходные данные:\nОдна строка вида «Название (N стр.)», например: Три мушкетёра (700 стр.)",
    "lang": "csharp",
    "starter": "Book book = new Book();\n// прочитайте данные в book.Title и book.Pages\n// выведите описание\n\nclass Book\n{\n    public string Title = \"\";\n    public int Pages;\n}",
    "solution": "Book book = new Book();\nbook.Title = Console.ReadLine()!;\nbook.Pages = int.Parse(Console.ReadLine()!);\nConsole.WriteLine($\"{book.Title} ({book.Pages} стр.)\");\n\nclass Book\n{\n    public string Title = \"\";\n    public int Pages;\n}",
    "method": "Класс описывает, из чего состоит книга, а new создаёт конкретную книгу. К полям обращаемся через точку. Команды стоят выше класса: в одном файле типы пишут последними.",
    "tests": [
     {
      "input": "Три мушкетёра\n700",
      "expected": "Три мушкетёра (700 стр.)"
     },
     {
      "input": "Азбука\n32",
      "expected": "Азбука (32 стр.)"
     },
     {
      "input": "1984\n1",
      "expected": "1984 (1 стр.)"
     }
    ]
   },
   {
    "q": "Создайте класс Rectangle с конструктором, который принимает ширину и высоту, и методами Area (площадь) и Perimeter (периметр).\n\n\nВходные данные:\nДва целых числа в двух строках: ширина и высота (от 1 до 1000).\n\nВыходные данные:\nДве строки: «Площадь: S» и «Периметр: P».",
    "lang": "csharp",
    "starter": "int w = int.Parse(Console.ReadLine()!);\nint h = int.Parse(Console.ReadLine()!);\nRectangle r = new Rectangle(w, h);\nConsole.WriteLine($\"Площадь: {r.Area()}\");\nConsole.WriteLine($\"Периметр: {r.Perimeter()}\");\n\nclass Rectangle\n{\n    // поля, конструктор и два метода\n}",
    "solution": "int w = int.Parse(Console.ReadLine()!);\nint h = int.Parse(Console.ReadLine()!);\nRectangle r = new Rectangle(w, h);\nConsole.WriteLine($\"Площадь: {r.Area()}\");\nConsole.WriteLine($\"Периметр: {r.Perimeter()}\");\n\nclass Rectangle\n{\n    private int width;\n    private int height;\n\n    public Rectangle(int width, int height)\n    {\n        this.width = width;\n        this.height = height;\n    }\n\n    public int Area() => width * height;\n    public int Perimeter() => 2 * (width + height);\n}",
    "method": "Конструктор сохраняет параметры в поля. Имена совпадают, поэтому слева нужен this. Методы сами видят поля своего объекта, передавать им размеры не нужно.",
    "tests": [
     {
      "input": "3\n4",
      "expected": "Площадь: 12\nПериметр: 14"
     },
     {
      "input": "1\n1",
      "expected": "Площадь: 1\nПериметр: 4"
     },
     {
      "input": "20\n50",
      "expected": "Площадь: 1000\nПериметр: 140"
     }
    ]
   },
   {
    "q": "Напишите класс Account, баланс которого снаружи можно только читать. Сначала баланс равен 0. Метод Deposit пополняет счёт, метод Withdraw снимает деньги и возвращает false, если их не хватает. Обработайте операции.\n\n\nВходные данные:\nВ первой строке — число операций n (от 1 до 100). В каждой из следующих n строк — операция: «+ сумма» или «- сумма» (знак и целое число от 1 до 10000 через пробел).\n\nВыходные данные:\nДля каждого неудачного снятия — строка «Недостаточно средств». В последней строке — «Баланс: B».",
    "lang": "csharp",
    "starter": "Account acc = new Account();\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] parts = Console.ReadLine()!.Split(' ');\n    int sum = int.Parse(parts[1]);\n    // выполните операцию parts[0]\n}\nConsole.WriteLine($\"Баланс: {acc.Balance}\");\n\nclass Account\n{\n    public int Balance { get; private set; }\n    // методы Deposit и Withdraw\n}",
    "solution": "Account acc = new Account();\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] parts = Console.ReadLine()!.Split(' ');\n    int sum = int.Parse(parts[1]);\n    if (parts[0] == \"+\")\n        acc.Deposit(sum);\n    else if (!acc.Withdraw(sum))\n        Console.WriteLine(\"Недостаточно средств\");\n}\nConsole.WriteLine($\"Баланс: {acc.Balance}\");\n\nclass Account\n{\n    public int Balance { get; private set; }\n\n    public void Deposit(int sum) => Balance += sum;\n\n    public bool Withdraw(int sum)\n    {\n        if (sum > Balance) return false;\n        Balance -= sum;\n        return true;\n    }\n}",
    "method": "Свойство с private set можно читать снаружи, но менять его умеет только сам класс. Withdraw сообщает об успехе через bool, а печатает сообщение основная программа: так класс можно использовать и там, где консоли нет.",
    "tests": [
     {
      "input": "3\n+ 100\n- 30\n- 100",
      "expected": "Недостаточно средств\nБаланс: 70"
     },
     {
      "input": "1\n- 5",
      "expected": "Недостаточно средств\nБаланс: 0"
     },
     {
      "input": "4\n+ 50\n+ 50\n- 100\n+ 1",
      "expected": "Баланс: 1"
     }
    ]
   },
   {
    "q": "Громкость плеера всегда находится в пределах от 0 до 100. Создайте класс Player со свойством Volume, которое при записи само возвращает значение в эти границы. Меняйте громкость на каждое введённое число.\n\n\nВходные данные:\nВ первой строке — начальная громкость (целое число от -1000 до 1000). Во второй — изменения: целые числа через пробел (от 1 до 50 чисел, каждое от -1000 до 1000).\n\nВыходные данные:\nГромкость после установки начального значения и после каждого изменения, каждое число в отдельной строке.",
    "lang": "csharp",
    "starter": "",
    "solution": "Player player = new Player();\nplayer.Volume = int.Parse(Console.ReadLine()!);\nConsole.WriteLine(player.Volume);\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    player.Volume += int.Parse(s);\n    Console.WriteLine(player.Volume);\n}\n\nclass Player\n{\n    private int volume;\n\n    public int Volume\n    {\n        get { return volume; }\n        set { volume = Math.Clamp(value, 0, 100); }\n    }\n}",
    "method": "Проверка живёт в одном месте, в set. Запись player.Volume += 5 сначала вызывает get, затем set, поэтому граница сработает и здесь. Основной программе не нужно помнить о правиле.",
    "tests": [
     {
      "input": "50\n20 40 -5",
      "expected": "50\n70\n100\n95"
     },
     {
      "input": "-10\n5",
      "expected": "0\n5"
     },
     {
      "input": "300\n-100 -1 1",
      "expected": "100\n0\n0\n1"
     }
    ]
   },
   {
    "q": "Создайте класс Temperature со свойством Celsius и двумя вычисляемыми свойствами: Fahrenheit (градусы Цельсия умножить на 9, разделить на 5 и прибавить 32) и State — состояние воды: «лёд» при температуре ниже 0, «пар» от 100 и выше, иначе «вода».\n\n\nВходные данные:\nОдно целое число — градусы Цельсия (от -200 до 1000).\n\nВыходные данные:\nДве строки: градусы Фаренгейта с одним знаком после точки и состояние воды.",
    "lang": "csharp",
    "starter": "",
    "solution": "Temperature t = new Temperature { Celsius = int.Parse(Console.ReadLine()!) };\nConsole.WriteLine($\"{t.Fahrenheit:F1}\");\nConsole.WriteLine(t.State);\n\nclass Temperature\n{\n    public int Celsius { get; set; }\n    public double Fahrenheit => Celsius * 9 / 5.0 + 32;\n    public string State => Celsius < 0 ? \"лёд\" : Celsius >= 100 ? \"пар\" : \"вода\";\n}",
    "method": "Хранится только одно число, остальное вычисляется при чтении и поэтому всегда верно. Делим на 5.0, а не на 5, чтобы не потерять дробную часть.",
    "tests": [
     {
      "input": "36",
      "expected": "96.8\nвода"
     },
     {
      "input": "-40",
      "expected": "-40.0\nлёд"
     },
     {
      "input": "100",
      "expected": "212.0\nпар"
     }
    ]
   },
   {
    "q": "В очереди каждому посетителю выдают талон. Номер талона назначается сам: первый созданный талон получает 1, следующий 2 и так далее. Используйте статическое свойство класса Ticket.\n\n\nВходные данные:\nВ первой строке — количество посетителей n (от 1 до 100). В следующих n строках — имена.\n\nВыходные данные:\nДля каждого посетителя строка «№K Имя», затем строка «Выдано: n», где число взято из статического свойства класса.",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    Ticket t = new Ticket(Console.ReadLine()!);\n    Console.WriteLine($\"№{t.Number} {t.Name}\");\n}\nConsole.WriteLine($\"Выдано: {Ticket.Count}\");\n\nclass Ticket\n{\n    // статическое свойство Count, свойства Number и Name, конструктор\n}",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    Ticket t = new Ticket(Console.ReadLine()!);\n    Console.WriteLine($\"№{t.Number} {t.Name}\");\n}\nConsole.WriteLine($\"Выдано: {Ticket.Count}\");\n\nclass Ticket\n{\n    public static int Count { get; private set; }\n    public int Number { get; }\n    public string Name { get; }\n\n    public Ticket(string name)\n    {\n        Count++;\n        Number = Count;\n        Name = name;\n    }\n}",
    "method": "Count один на весь класс, его увеличивает каждый новый талон. Number у каждого объекта свой и запоминает значение счётчика в момент создания. Если сделать статическим и Number, у всех талонов окажется один и тот же номер.",
    "tests": [
     {
      "input": "2\nАнна\nФаррух",
      "expected": "№1 Анна\n№2 Фаррух\nВыдано: 2"
     },
     {
      "input": "1\nОлег",
      "expected": "№1 Олег\nВыдано: 1"
     },
     {
      "input": "3\nИя\nИя\nЯн",
      "expected": "№1 Ия\n№2 Ия\n№3 Ян\nВыдано: 3"
     }
    ]
   },
   {
    "q": "Создайте класс Student с именем и тремя оценками. Добавьте свойство Average — среднюю оценку. Прочитайте студентов в массив и найдите лучшего. Если лучших несколько, выберите того, кто введён раньше.\n\n\nВходные данные:\nВ первой строке — число студентов n (от 1 до 100). В следующих n строках — имя и три целые оценки (от 2 до 5) через пробел.\n\nВыходные данные:\nДве строки: имя лучшего студента и его средняя оценка с двумя знаками после точки.",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nStudent[] students = new Student[n];\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    students[i] = new Student(p[0], int.Parse(p[1]), int.Parse(p[2]), int.Parse(p[3]));\n}\nStudent best = students[0];\nforeach (Student s in students)\n    if (s.Average > best.Average) best = s;\nConsole.WriteLine(best.Name);\nConsole.WriteLine($\"{best.Average:F2}\");\n\nclass Student\n{\n    private int a, b, c;\n    public string Name { get; }\n    public double Average => (a + b + c) / 3.0;\n\n    public Student(string name, int a, int b, int c)\n    {\n        Name = name;\n        this.a = a;\n        this.b = b;\n        this.c = c;\n    }\n}",
    "method": "Храним в переменной best сам объект, а не отдельно имя и балл: они всегда остаются вместе. Строгое сравнение > оставляет первого из одинаковых. Место в массиве нужно заполнить через new, иначе там пусто.",
    "tests": [
     {
      "input": "3\nАнна 5 4 4\nТимур 5 5 4\nОлег 3 3 3",
      "expected": "Тимур\n4.67"
     },
     {
      "input": "2\nИя 4 4 4\nЯн 5 4 3",
      "expected": "Ия\n4.00"
     },
     {
      "input": "1\nМадина 2 2 3",
      "expected": "Мадина\n2.33"
     }
    ]
   },
   {
    "q": "Два бойца сражаются. Класс Fighter хранит имя, здоровье и силу удара. Метод Hit принимает другого бойца и уменьшает его здоровье на силу своего удара, но не ниже нуля. Первый боец бьёт первым, затем удары чередуются, пока у кого-нибудь здоровье не станет равно 0.\n\n\nВходные данные:\nДве строки, в каждой имя бойца, здоровье (от 1 до 1000) и сила (от 1 до 100) через пробел.\n\nВыходные данные:\nПосле каждого удара строка «Имя: H» — здоровье того, кого ударили. Последняя строка — «Победил: Имя».",
    "lang": "csharp",
    "starter": "Fighter Read()\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    return new Fighter(p[0], int.Parse(p[1]), int.Parse(p[2]));\n}\n\nFighter attacker = Read();\nFighter target = Read();\n// цикл боя\n\nclass Fighter\n{\n    // имя, здоровье, сила, конструктор, метод Hit(Fighter other)\n}",
    "solution": "Fighter Read()\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    return new Fighter(p[0], int.Parse(p[1]), int.Parse(p[2]));\n}\n\nFighter attacker = Read();\nFighter target = Read();\nwhile (true)\n{\n    attacker.Hit(target);\n    Console.WriteLine($\"{target.Name}: {target.Health}\");\n    if (target.Health == 0) break;\n    Fighter temp = attacker;\n    attacker = target;\n    target = temp;\n}\nConsole.WriteLine($\"Победил: {attacker.Name}\");\n\nclass Fighter\n{\n    public string Name { get; }\n    public int Health { get; private set; }\n    private int power;\n\n    public Fighter(string name, int health, int power)\n    {\n        Name = name;\n        Health = health;\n        this.power = power;\n    }\n\n    public void Hit(Fighter other)\n    {\n        other.Health = Math.Max(0, other.Health - power);\n    }\n}",
    "method": "Закрытое доступно всему коду класса, поэтому метод Hit может менять Health другого объекта того же класса. После удара меняем роли: атакующий становится целью. Проверка на ноль стоит до обмена, значит, победитель — текущий attacker.",
    "tests": [
     {
      "input": "Алп 10 4\nБек 9 3",
      "expected": "Бек: 5\nАлп: 7\nБек: 1\nАлп: 4\nБек: 0\nПобедил: Алп"
     },
     {
      "input": "Кот 1 1\nПёс 5 7",
      "expected": "Пёс: 4\nКот: 0\nПобедил: Пёс"
     },
     {
      "input": "А 100 50\nБ 50 100",
      "expected": "Б: 0\nПобедил: А"
     }
    ]
   },
   {
    "q": "Создайте статический класс TextTools с двумя методами: CountVowels считает русские гласные (а, е, ё, и, о, у, ы, э, ю, я) в любом регистре, IsPalindrome проверяет, читается ли слово одинаково слева направо и справа налево без учёта регистра.\n\n\nВходные данные:\nОдна строка — слово из русских букв (от 1 до 100 букв).\n\nВыходные данные:\nДве строки: количество гласных и «Да» или «Нет» — палиндром ли это.",
    "lang": "csharp",
    "starter": "",
    "solution": "string word = Console.ReadLine()!;\nConsole.WriteLine(TextTools.CountVowels(word));\nConsole.WriteLine(TextTools.IsPalindrome(word) ? \"Да\" : \"Нет\");\n\nstatic class TextTools\n{\n    private const string Vowels = \"аеёиоуыэюя\";\n\n    public static int CountVowels(string text)\n    {\n        int count = 0;\n        foreach (char c in text.ToLower())\n            if (Vowels.IndexOf(c) >= 0) count++;\n        return count;\n    }\n\n    public static bool IsPalindrome(string text)\n    {\n        text = text.ToLower();\n        for (int i = 0; i < text.Length / 2; i++)\n            if (text[i] != text[text.Length - 1 - i]) return false;\n        return true;\n    }\n}",
    "method": "Этим методам не нужен объект с данными, поэтому они статические и вызываются через имя класса. Список гласных спрятан как private: это деталь реализации. IndexOf возвращает -1, если буквы в строке нет.",
    "tests": [
     {
      "input": "Шалаш",
      "expected": "2\nДа"
     },
     {
      "input": "программа",
      "expected": "3\nНет"
     },
     {
      "input": "Ё",
      "expected": "1\nДа"
     }
    ]
   },
   {
    "q": "Создайте класс Fraction — обыкновенная дробь. Конструктор сокращает дробь: делит числитель и знаменатель на их наибольший общий делитель. Метод Add возвращает новую дробь — сумму двух дробей, метод Text возвращает запись «числитель/знаменатель», а если знаменатель равен 1 — только числитель.\n\n\nВходные данные:\nДве строки, в каждой дробь вида «a/b» без пробелов (a и b — целые числа от 1 до 1000).\n\nВыходные данные:\nТри строки: первая дробь после сокращения, вторая дробь после сокращения и их сумма.",
    "lang": "csharp",
    "starter": "Fraction Read()\n{\n    string[] p = Console.ReadLine()!.Split('/');\n    return new Fraction(int.Parse(p[0]), int.Parse(p[1]));\n}\n\nFraction a = Read();\nFraction b = Read();\nConsole.WriteLine(a.Text());\nConsole.WriteLine(b.Text());\nConsole.WriteLine(a.Add(b).Text());\n\nclass Fraction\n{\n    // конструктор, Add, Text и закрытый статический метод Gcd\n}",
    "solution": "Fraction Read()\n{\n    string[] p = Console.ReadLine()!.Split('/');\n    return new Fraction(int.Parse(p[0]), int.Parse(p[1]));\n}\n\nFraction a = Read();\nFraction b = Read();\nConsole.WriteLine(a.Text());\nConsole.WriteLine(b.Text());\nConsole.WriteLine(a.Add(b).Text());\n\nclass Fraction\n{\n    private int top, bottom;\n\n    public Fraction(int top, int bottom)\n    {\n        int g = Gcd(top, bottom);\n        this.top = top / g;\n        this.bottom = bottom / g;\n    }\n\n    public Fraction Add(Fraction other) =>\n        new Fraction(top * other.bottom + other.top * bottom, bottom * other.bottom);\n\n    public string Text() => bottom == 1 ? $\"{top}\" : $\"{top}/{bottom}\";\n\n    private static int Gcd(int x, int y)\n    {\n        while (y != 0)\n        {\n            int rest = x % y;\n            x = y;\n            y = rest;\n        }\n        return x;\n    }\n}",
    "method": "Сокращение стоит в конструкторе, поэтому несокращённых дробей просто не бывает, и сумма сократится сама. Add не меняет слагаемые, а создаёт новый объект. Gcd не использует поля, его место — закрытый статический метод; он работает по алгоритму Евклида: заменяет пару чисел вторым числом и остатком, пока остаток не станет нулём.",
    "tests": [
     {
      "input": "2/4\n1/3",
      "expected": "1/2\n1/3\n5/6"
     },
     {
      "input": "1/2\n3/6",
      "expected": "1/2\n1/2\n1"
     },
     {
      "input": "10/5\n7/9",
      "expected": "2\n7/9\n25/9"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем объект отличается от класса?",
    "o": [
     "Объект — это метод внутри класса",
     "Объект хранит код, класс хранит данные",
     "Класс — описание, объект — экземпляр по нему",
     "Это два названия одного и того же"
    ],
    "a": 2,
    "e": "По одному классу можно создать сколько угодно объектов, у каждого свои данные."
   },
   {
    "q": "Какой модификатор доступа у поля, если его не написать?",
    "o": [
     "private",
     "public",
     "static",
     "const"
    ],
    "a": 0,
    "e": "Внутри класса всё по умолчанию закрыто: лучше открыть нужное, чем забыть спрятать лишнее."
   },
   {
    "q": "Как узнать конструктор среди методов?",
    "o": [
     "Перед ним стоит слово constructor",
     "Имя как у класса и нет типа результата",
     "Он всегда возвращает тип void",
     "Он обязательно помечен словом static"
    ],
    "a": 1,
    "e": "Конструктор называется так же, как класс, и не указывает тип результата, даже void."
   },
   {
    "q": "В классе есть только конструктор Product(string name). Что даст new Product()?",
    "o": [
     "Товар с пустым названием",
     "Товар с названием Product",
     "Ошибку компиляции",
     "Ошибку во время работы"
    ],
    "a": 2,
    "e": "Пустой конструктор добавляется сам, только пока вы не написали свой."
   },
   {
    "q": "Что означает public int Score { get; private set; }?",
    "o": [
     "Свойство нельзя прочитать снаружи класса",
     "Значение можно задать только один раз",
     "Читают все, а меняет только сам класс",
     "Менять могут все, а читает только класс"
    ],
    "a": 2,
    "e": "get открыт, а set закрыт и доступен лишь коду самого класса."
   },
   {
    "q": "Зачем пишут this.name = name в конструкторе?",
    "o": [
     "Чтобы поле стало статическим",
     "Чтобы создать новое поле name",
     "Чтобы отличить поле от параметра",
     "Чтобы скопировать весь объект"
    ],
    "a": 2,
    "e": "Слева поле объекта, справа параметр с тем же именем."
   },
   {
    "q": "Сколько копий статического поля будет после создания десяти объектов?",
    "o": [
     "Десять",
     "Одна",
     "Одиннадцать",
     "Ни одной"
    ],
    "a": 1,
    "e": "Статическое поле принадлежит классу, а не объектам."
   },
   {
    "q": "Почему статический метод не может обратиться к обычному полю?",
    "o": [
     "Статические методы не работают с числами",
     "У него нет объекта, чьё поле можно взять",
     "Обычные поля всегда имеют доступ private",
     "Статический метод выполняется раньше программы"
    ],
    "a": 1,
    "e": "Статический метод вызывают через класс, и непонятно, поле какого объекта имеется в виду."
   },
   {
    "q": "Что такое value внутри set?",
    "o": [
     "Старое значение свойства",
     "Имя закрытого поля класса",
     "Значение по умолчанию типа",
     "Значение, которое записывают"
    ],
    "a": 3,
    "e": "При записи lamp.Brightness = 50 слово value равно 50."
   },
   {
    "q": "Свойство объявлено как public int Area => Width * Height. Когда вычисляется площадь?",
    "o": [
     "Один раз при создании объекта",
     "При каждом чтении Area",
     "При каждом изменении Width",
     "Один раз при первом чтении"
    ],
    "a": 1,
    "e": "Такое свойство ничего не хранит и считает результат всякий раз заново."
   }
  ]
 },
 {
  "id": "cs-3-2",
  "body": "## Почему массивов мало\nРазмер массива задаётся при создании и больше не меняется. Но часто мы не знаем заранее, сколько будет данных: покупатель добавляет товары, приходят новые сообщения. Для этого есть **коллекции** — готовые классы, которые сами увеличиваются и умеют искать, удалять и проверять.\n\nВ этом уроке три главные коллекции:\n- `List<T>` — список, «растущий массив»;\n- `Dictionary<TKey, TValue>` — словарь, хранит пары «ключ — значение»;\n- `HashSet<T>` — множество, хранит только разные элементы.\n\nБуква `T` в угловых скобках — место для типа. `List<int>` — список чисел, `List<string>` — список строк. Положить в список чисел строку компилятор не даст.\n\n## List: список\nСоздаём пустой список и добавляем элементы методом `Add`:\n```csharp\nList<string> cart = new List<string>();\ncart.Add(\"хлеб\");\ncart.Add(\"молоко\");\ncart.Add(\"сыр\");\n\nConsole.WriteLine(cart.Count); // 3\nConsole.WriteLine(cart[0]);    // хлеб\ncart[1] = \"кефир\";\nConsole.WriteLine(string.Join(\", \", cart)); // хлеб, кефир, сыр\n```\nПо индексу список работает так же, как массив: с нуля, можно читать и менять, `cart[^1]` — последний элемент. Но длина называется `Count`, а не `Length`.\n\n> Запись cart[3] = \"чай\" в списке из трёх элементов не добавит новый элемент, а остановит программу с ошибкой ArgumentOutOfRangeException. Новый элемент добавляет метод Add.\n\n### Вставка, удаление, поиск\n```csharp\nList<int> nums = new List<int> { 10, 20, 30, 20 };\nnums.Insert(1, 15);          // вставить 15 на место с индексом 1\nConsole.WriteLine(string.Join(\" \", nums)); // 10 15 20 30 20\nnums.Remove(20);             // удалить первое значение 20\nConsole.WriteLine(string.Join(\" \", nums)); // 10 15 30 20\nnums.RemoveAt(0);            // удалить элемент с индексом 0\nConsole.WriteLine(string.Join(\" \", nums)); // 15 30 20\n\nConsole.WriteLine(nums.Contains(30)); // True\nConsole.WriteLine(nums.IndexOf(20));  // 2\nConsole.WriteLine(nums.IndexOf(99));  // -1\n\nnums.Sort();\nConsole.WriteLine(string.Join(\" \", nums)); // 15 20 30\nnums.Reverse();\nConsole.WriteLine(string.Join(\" \", nums)); // 30 20 15\nnums.Clear();\nConsole.WriteLine(nums.Count); // 0\n```\nРазличайте `Remove` и `RemoveAt`: первый ищет **значение**, второй удаляет по **индексу**. `Remove` возвращает `true`, если нашёл и удалил.\n\n### Обход и удаление\nСписок перебирают через `foreach` или `for`. Но менять список внутри `foreach` по нему же нельзя: программа остановится с ошибкой `InvalidOperationException`. Если нужно удалять, идите по индексам с конца:\n```csharp\nList<int> nums = new List<int> { 4, 7, 8, 10, 3 };\nfor (int i = nums.Count - 1; i >= 0; i--)\n    if (nums[i] % 2 == 0) nums.RemoveAt(i);\nConsole.WriteLine(string.Join(\" \", nums)); // 7 3\n```\nПочему с конца? После удаления элементы справа сдвигаются влево. При движении слева направо мы перескочили бы через соседа удалённого, а при движении справа сдвигаются только уже проверенные.\n\n### Как список растёт\nВнутри `List<T>` спрятан обычный массив с запасом. Когда место кончается, создаётся массив вдвое больше, и элементы копируются. Поэтому `Add` почти всегда быстрый. А вот `Insert(0, x)` на большом списке медленный: нужно сдвинуть все элементы.\n\n## Выражения коллекций\nС C# 12 коллекцию можно записать квадратными скобками. Тип слева обязателен, `var` тут не подойдёт:\n```csharp\nList<int> a = [1, 2, 3];\nint[] b = [10, 20];\nList<string> empty = [];\n\nList<int> all = [0, .. a, .. b, 99];\nConsole.WriteLine(string.Join(\" \", all)); // 0 1 2 3 10 20 99\nConsole.WriteLine(empty.Count);           // 0\n```\nДве точки `..` — «разложить»: вставить все элементы другой коллекции. Так удобно и копировать: `List<int> copy = [.. a];`.\n\n## Dictionary: словарь\nПредставьте телефонную книгу: по имени быстро находим номер. Имя — **ключ**, номер — **значение**. Ключи не повторяются, значения могут быть любыми.\n```csharp\nDictionary<string, int> ages = new Dictionary<string, int>();\nages[\"Анна\"] = 20;\nages[\"Фаррух\"] = 25;\nages[\"Анна\"] = 21; // ключ уже есть, значение заменится\n\nConsole.WriteLine(ages[\"Анна\"]); // 21\nConsole.WriteLine(ages.Count);   // 2\nConsole.WriteLine(ages.ContainsKey(\"Олег\")); // False\nages.Remove(\"Фаррух\");\nConsole.WriteLine(ages.Count);   // 1\n```\nСразу с данными словарь создают так:\n```csharp\nDictionary<string, string> capitals = new()\n{\n    [\"Таджикистан\"] = \"Душанбе\",\n    [\"Япония\"] = \"Токио\"\n};\nConsole.WriteLine(capitals[\"Япония\"]); // Токио\n```\n\n### Если ключа нет\nЧтение по несуществующему ключу останавливает программу с ошибкой `KeyNotFoundException`. Надёжный способ — `TryGetValue`. Он похож на `int.TryParse`: возвращает `true` или `false`, а значение кладёт в переменную `out`:\n```csharp\nDictionary<string, int> prices = new() { [\"чай\"] = 150, [\"кофе\"] = 300 };\n\nif (prices.TryGetValue(\"чай\", out int price))\n    Console.WriteLine($\"Цена {price}\"); // Цена 150\nif (!prices.TryGetValue(\"сок\", out int other))\n    Console.WriteLine($\"Нет такого, other = {other}\"); // Нет такого, other = 0\n\nConsole.WriteLine(prices.GetValueOrDefault(\"сок\", -1)); // -1\n```\n`GetValueOrDefault` ещё короче: возвращает запасное значение, если ключа нет.\n\nМетод `Add(key, value)` отличается от записи через скобки: если ключ уже есть, `Add` остановит программу с ошибкой. `TryAdd` в этом случае просто вернёт `false` и ничего не изменит.\n\n### Обход словаря\nКаждый элемент словаря — пара со свойствами `Key` и `Value`. Её можно сразу разложить на две переменные:\n```csharp\nDictionary<string, int> stock = new() { [\"яблоки\"] = 5, [\"груши\"] = 2 };\nforeach (KeyValuePair<string, int> pair in stock)\n    Console.WriteLine($\"{pair.Key}: {pair.Value}\");\nforeach (var (name, count) in stock)\n    Console.WriteLine($\"{name} = {count}\");\n// яблоки: 5\n// груши: 2\n// яблоки = 5\n// груши = 2\n```\nПорядок элементов в словаре **не гарантирован**. Если нужен определённый порядок, возьмите ключи в список и отсортируйте их:\n```csharp\nDictionary<string, int> votes = new() { [\"в\"] = 3, [\"а\"] = 7, [\"б\"] = 1 };\nList<string> keys = new List<string>(votes.Keys);\nkeys.Sort();\nforeach (string key in keys) Console.Write($\"{key}:{votes[key]} \");\nConsole.WriteLine(); // а:7 б:1 в:3\n```\nЕсть и готовый `SortedDictionary<TKey, TValue>`: он всегда держит ключи по порядку, но работает чуть медленнее.\n\n## Подсчёт частоты\nСамое частое применение словаря — посчитать, сколько раз что встретилось. Ключ — элемент, значение — счётчик:\n```csharp\nstring[] words = \"да нет да да может нет\".Split(' ');\nDictionary<string, int> count = new();\nforeach (string w in words)\n    count[w] = count.GetValueOrDefault(w) + 1;\n\nConsole.WriteLine($\"{count[\"да\"]} {count[\"нет\"]} {count[\"может\"]}\"); // 3 2 1\n```\n`GetValueOrDefault(w)` без второго параметра возвращает 0 для чисел. Поэтому новое слово начинается с нуля и становится единицей. Просто написать `count[w]++` нельзя: для нового слова ключа ещё нет, и чтение вызовет ошибку.\n\nПохожий приём — словарь списков, когда одному ключу соответствует много значений:\n```csharp\nstring[] names = [\"Анна\", \"Борис\", \"Артём\"];\nDictionary<char, List<string>> byLetter = new();\nforeach (string name in names)\n{\n    if (!byLetter.ContainsKey(name[0]))\n        byLetter[name[0]] = new List<string>();\n    byLetter[name[0]].Add(name);\n}\nConsole.WriteLine(string.Join(\", \", byLetter['А'])); // Анна, Артём\n```\n\n## HashSet: множество\n`HashSet<T>` хранит только разные элементы. Повторное добавление ничего не меняет, а `Add` возвращает `false`:\n```csharp\nHashSet<string> visitors = new HashSet<string>();\nConsole.WriteLine(visitors.Add(\"Анна\"));  // True\nConsole.WriteLine(visitors.Add(\"Олег\"));  // True\nConsole.WriteLine(visitors.Add(\"Анна\"));  // False\nConsole.WriteLine(visitors.Count);        // 2\nConsole.WriteLine(visitors.Contains(\"Олег\")); // True\n```\nИндексов у множества нет, порядок не гарантирован. Зато есть операции из математики. Они меняют само множество:\n```csharp\nHashSet<int> a = [1, 2, 3, 4];\nHashSet<int> b = [3, 4, 5];\n\nHashSet<int> common = [.. a];\ncommon.IntersectWith(b);           // общие элементы\nConsole.WriteLine(common.Count);   // 2\n\nHashSet<int> union = [.. a];\nunion.UnionWith(b);                // все элементы\nConsole.WriteLine(union.Count);    // 5\n\nHashSet<int> onlyA = [.. a];\nonlyA.ExceptWith(b);               // есть в a, но нет в b\nConsole.WriteLine(onlyA.Count);    // 2\n```\nМы сначала делаем копию, чтобы не испортить `a`.\n\n## Какую коллекцию выбрать\nГлавное отличие — скорость поиска. `Contains` у списка просматривает элементы по одному: в списке из миллиона имён это до миллиона сравнений. Словарь и множество вычисляют по ключу число (**хеш**) и по нему сразу находят нужное место. Размер коллекции почти не влияет на время.\n\nПодсказка для выбора:\n- размер известен и не меняется — массив;\n- важен порядок, нужен индекс, элементы добавляются — `List<T>`;\n- ищем значение по ключу или считаем частоту — `Dictionary<TKey, TValue>`;\n- нужны только уникальные элементы или быстрый ответ «есть или нет» — `HashSet<T>`.\n\n> Если внутри цикла вы вызываете list.Contains, подумайте о HashSet. На больших данных такая замена может ускорить программу в сотни раз.\n\n## Итоги\n- `List<T>` растёт сам: `Add`, `Insert`, `Remove`, `RemoveAt`, `Count`.\n- Не меняйте список внутри `foreach`, удаляйте по индексам с конца.\n- `Dictionary` находит значение по ключу, безопасное чтение — `TryGetValue` и `GetValueOrDefault`.\n- Частоту считают записью `count[x] = count.GetValueOrDefault(x) + 1`.\n- `HashSet<T>` хранит только уникальное и быстро отвечает на `Contains`.\n- `[1, 2, .. other]` создаёт коллекцию, `..` раскладывает другую.\n- Порядок в словаре и множестве не гарантирован.",
  "tasks": [
   {
    "q": "Читайте числа, пока не встретите 0, и сложите их в список. Затем выведите числа в обратном порядке. Сам ноль в список не входит.\n\n\nВходные данные:\nЦелые числа, каждое в отдельной строке (от 1 до 1000 чисел, от -1000 до 1000). Последняя строка — 0. Хотя бы одно число перед ним есть.\n\nВыходные данные:\nДве строки: количество чисел и сами числа в обратном порядке через пробел.",
    "lang": "csharp",
    "starter": "List<int> nums = new List<int>();\nint x = int.Parse(Console.ReadLine()!);\n// пока x не 0, добавляйте его в список и читайте следующее число\n// выведите ответ",
    "solution": "List<int> nums = new List<int>();\nint x = int.Parse(Console.ReadLine()!);\nwhile (x != 0)\n{\n    nums.Add(x);\n    x = int.Parse(Console.ReadLine()!);\n}\nnums.Reverse();\nConsole.WriteLine(nums.Count);\nConsole.WriteLine(string.Join(\" \", nums));",
    "method": "Количество чисел заранее неизвестно, поэтому массив не подходит, а список растёт сам. Reverse переворачивает список на месте, string.Join печатает его через пробел.",
    "tests": [
     {
      "input": "5\n7\n-2\n0",
      "expected": "3\n-2 7 5"
     },
     {
      "input": "1\n0",
      "expected": "1\n1"
     },
     {
      "input": "3\n3\n4\n10\n0",
      "expected": "4\n10 4 3 3"
     }
    ]
   },
   {
    "q": "Выполните команды над списком покупок. Сначала список пуст.\n\n\nВходные данные:\nВ первой строке — число команд n (от 1 до 100). Дальше n команд, по одной в строке: «add товар» — добавить в конец, «del товар» — удалить первое вхождение, «top товар» — вставить в начало. Товар — одно слово.\n\nВыходные данные:\nЕсли удаляемого товара нет, сразу выведите «Нет: товар». В последней строке — список через запятую с пробелом или слово «пусто», если список пуст.",
    "lang": "csharp",
    "starter": "List<string> list = [];\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    // p[0] — команда, p[1] — товар\n}",
    "solution": "List<string> list = [];\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    switch (p[0])\n    {\n        case \"add\":\n            list.Add(p[1]);\n            break;\n        case \"top\":\n            list.Insert(0, p[1]);\n            break;\n        case \"del\":\n            if (!list.Remove(p[1])) Console.WriteLine($\"Нет: {p[1]}\");\n            break;\n    }\n}\nConsole.WriteLine(list.Count == 0 ? \"пусто\" : string.Join(\", \", list));",
    "method": "Remove сам ищет значение и возвращает false, если не нашёл, поэтому отдельная проверка Contains не нужна. Insert с индексом 0 ставит товар в начало.",
    "tests": [
     {
      "input": "4\nadd хлеб\nadd сыр\ntop чай\ndel хлеб",
      "expected": "чай, сыр"
     },
     {
      "input": "2\nadd соль\ndel соль",
      "expected": "пусто"
     },
     {
      "input": "3\ndel мёд\nadd мёд\nadd мёд",
      "expected": "Нет: мёд\nмёд, мёд"
     }
    ]
   },
   {
    "q": "Удалите из списка все числа, которые меньше среднего арифметического исходного списка. Порядок остальных сохраните. Удаляйте элементы из самого списка.\n\n\nВходные данные:\nОдна строка — целые числа через пробел (от 1 до 1000 чисел, от -1000 до 1000).\n\nВыходные данные:\nОдна строка — оставшиеся числа через пробел.",
    "lang": "csharp",
    "starter": "",
    "solution": "List<int> nums = [];\nint sum = 0;\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    int x = int.Parse(s);\n    nums.Add(x);\n    sum += x;\n}\ndouble avg = (double)sum / nums.Count;\nfor (int i = nums.Count - 1; i >= 0; i--)\n    if (nums[i] < avg) nums.RemoveAt(i);\nConsole.WriteLine(string.Join(\" \", nums));",
    "method": "Среднее нужно посчитать до удаления, иначе оно будет меняться. Идём с конца: после RemoveAt сдвигаются только уже проверенные элементы. Внутри foreach удалять нельзя, программа остановится с ошибкой.",
    "tests": [
     {
      "input": "1 2 3 4 5",
      "expected": "3 4 5"
     },
     {
      "input": "7",
      "expected": "7"
     },
     {
      "input": "10 0 0 10 1 2",
      "expected": "10 10"
     }
    ]
   },
   {
    "q": "Сделайте телефонную книгу. Сначала вводятся записи, потом запросы. Если имя вводится повторно, действует последний номер.\n\n\nВходные данные:\nВ первой строке — число записей n (от 0 до 1000). В следующих n строках — имя и номер через пробел. Затем число запросов m (от 1 до 1000) и m строк с именами.\n\nВыходные данные:\nДля каждого запроса в отдельной строке: номер или «Не найдено».",
    "lang": "csharp",
    "starter": "Dictionary<string, string> book = new();\nint n = int.Parse(Console.ReadLine()!);\n// заполните книгу\nint m = int.Parse(Console.ReadLine()!);\n// ответьте на запросы",
    "solution": "Dictionary<string, string> book = new();\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    book[p[0]] = p[1];\n}\nint m = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < m; i++)\n    Console.WriteLine(book.GetValueOrDefault(Console.ReadLine()!, \"Не найдено\"));",
    "method": "Запись через квадратные скобки заменяет старое значение, а Add остановил бы программу на повторном имени. Номер храним как строку: с ним не считают, а ноль в начале терять нельзя. GetValueOrDefault со вторым параметром сразу подставляет ответ для отсутствующего ключа.",
    "tests": [
     {
      "input": "2\nАнна 0551\nОлег 777\n2\nАнна\nИя",
      "expected": "0551\nНе найдено"
     },
     {
      "input": "3\nЯн 1\nЯн 2\nЯн 3\n1\nЯн",
      "expected": "3"
     },
     {
      "input": "0\n1\nАнна",
      "expected": "Не найдено"
     }
    ]
   },
   {
    "q": "Посчитайте, сколько раз встретилось каждое слово, и выведите слова по алфавиту.\n\n\nВходные данные:\nОдна строка — слова из маленьких русских букв через пробел (от 1 до 1000 слов).\n\nВыходные данные:\nДля каждого разного слова строка «слово: k», слова отсортированы по алфавиту.",
    "lang": "csharp",
    "starter": "",
    "solution": "Dictionary<string, int> count = new();\nforeach (string w in Console.ReadLine()!.Split(' '))\n    count[w] = count.GetValueOrDefault(w) + 1;\nList<string> keys = new List<string>(count.Keys);\nkeys.Sort();\nforeach (string key in keys)\n    Console.WriteLine($\"{key}: {count[key]}\");",
    "method": "GetValueOrDefault возвращает 0 для нового слова, поэтому отдельная проверка не нужна. Порядок в словаре не гарантирован: берём ключи в список и сортируем его.",
    "tests": [
     {
      "input": "пёс кот кот",
      "expected": "кот: 2\nпёс: 1"
     },
     {
      "input": "я",
      "expected": "я: 1"
     },
     {
      "input": "б а в а б а",
      "expected": "а: 3\nб: 2\nв: 1"
     }
    ]
   },
   {
    "q": "В списке номеров заказов есть повторы из-за ошибки. Выведите номера без повторов в том порядке, в котором они появились впервые, и количество лишних записей.\n\n\nВходные данные:\nОдна строка — целые числа через пробел (от 1 до 100000 чисел, от 1 до 1000000000).\n\nВыходные данные:\nДве строки: номера без повторов через пробел и количество удалённых повторов.",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] parts = Console.ReadLine()!.Split(' ');\nHashSet<int> seen = [];\nList<int> result = [];\nforeach (string s in parts)\n{\n    int id = int.Parse(s);\n    if (seen.Add(id)) result.Add(id);\n}\nConsole.WriteLine(string.Join(\" \", result));\nConsole.WriteLine(parts.Length - result.Count);",
    "method": "Add у множества возвращает true только для нового элемента: проверка и добавление — одно действие. Множество не обещает порядок, поэтому ответ собираем в отдельный список. Проверка result.Contains тоже сработала бы, но на ста тысячах чисел была бы очень медленной.",
    "tests": [
     {
      "input": "5 3 5 7 3",
      "expected": "5 3 7\n2"
     },
     {
      "input": "1",
      "expected": "1\n0"
     },
     {
      "input": "9 9 9 9",
      "expected": "9\n3"
     }
    ]
   },
   {
    "q": "Два друга составили списки любимых фильмов. Найдите фильмы, которые нравятся обоим, и фильмы, которые нравятся только первому.\n\n\nВходные данные:\nДве строки: в первой фильмы первого друга, во второй — второго. Названия — слова из маленьких букв через пробел (от 1 до 100 в строке, внутри строки не повторяются).\n\nВыходные данные:\nДве строки: «Общие: …» и «Только первый: …». Фильмы отсортированы по алфавиту и записаны через пробел. Если фильмов нет, вместо них выведите «нет».",
    "lang": "csharp",
    "starter": "HashSet<string> a = [.. Console.ReadLine()!.Split(' ')];\nHashSet<string> b = [.. Console.ReadLine()!.Split(' ')];\n\nstring Show(HashSet<string> set)\n{\n    // верните слова по алфавиту через пробел или «нет»\n    return \"\";\n}",
    "solution": "HashSet<string> a = [.. Console.ReadLine()!.Split(' ')];\nHashSet<string> b = [.. Console.ReadLine()!.Split(' ')];\n\nstring Show(HashSet<string> set)\n{\n    if (set.Count == 0) return \"нет\";\n    List<string> list = [.. set];\n    list.Sort();\n    return string.Join(\" \", list);\n}\n\nHashSet<string> common = [.. a];\ncommon.IntersectWith(b);\nHashSet<string> onlyFirst = [.. a];\nonlyFirst.ExceptWith(b);\nConsole.WriteLine($\"Общие: {Show(common)}\");\nConsole.WriteLine($\"Только первый: {Show(onlyFirst)}\");",
    "method": "IntersectWith оставляет общие элементы, ExceptWith убирает элементы второго множества. Оба метода меняют само множество, поэтому работаем с копиями a. Вывод одинаковый для двух строк, и мы вынесли его в метод.",
    "tests": [
     {
      "input": "шрек аватар матрица\nшрек матрица титаник",
      "expected": "Общие: матрица шрек\nТолько первый: аватар"
     },
     {
      "input": "тайна\nморе",
      "expected": "Общие: нет\nТолько первый: тайна"
     },
     {
      "input": "рокки чужой\nчужой рокки",
      "expected": "Общие: рокки чужой\nТолько первый: нет"
     }
    ]
   },
   {
    "q": "Найдите два числа, сумма которых равна заданной. Гарантируется, что такая пара ровно одна. Решите задачу за один проход с помощью словаря «число — индекс».\n\n\nВходные данные:\nВ первой строке — целые числа через пробел (от 2 до 100000 чисел, от -1000000 до 1000000, все разные). Во второй — нужная сумма, целое число.\n\nВыходные данные:\nИндексы двух чисел через пробел, сначала меньший. Индексы начинаются с 0.",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] parts = Console.ReadLine()!.Split(' ');\nint target = int.Parse(Console.ReadLine()!);\nDictionary<int, int> index = new();\nfor (int i = 0; i < parts.Length; i++)\n{\n    int x = int.Parse(parts[i]);\n    if (index.TryGetValue(target - x, out int j))\n    {\n        Console.WriteLine($\"{j} {i}\");\n        break;\n    }\n    index[x] = i;\n}",
    "method": "Для каждого числа x нужна пара target - x. Если она уже встречалась, словарь сразу вернёт её индекс. Записываем x после проверки, чтобы число не составило пару само с собой. Два вложенных цикла на ста тысячах чисел сделали бы миллиарды сравнений, здесь хватает ста тысяч шагов.",
    "tests": [
     {
      "input": "2 7 11 15\n9",
      "expected": "0 1"
     },
     {
      "input": "3 2 4\n6",
      "expected": "1 2"
     },
     {
      "input": "-5 10 1 5\n0",
      "expected": "0 3"
     }
    ]
   },
   {
    "q": "Сгруппируйте учеников по классам. Классы выведите по возрастанию номера, имена внутри класса — по алфавиту.\n\n\nВходные данные:\nВ первой строке — число учеников n (от 1 до 1000). В следующих n строках — имя и номер класса (целое число от 1 до 11) через пробел.\n\nВыходные данные:\nДля каждого класса, где есть ученики, строка «N: имя, имя, …».",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nDictionary<int, List<string>> classes = new();\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    // добавьте имя p[0] в список класса p[1]\n}",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nDictionary<int, List<string>> classes = new();\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    int number = int.Parse(p[1]);\n    if (!classes.ContainsKey(number))\n        classes[number] = new List<string>();\n    classes[number].Add(p[0]);\n}\nList<int> keys = [.. classes.Keys];\nkeys.Sort();\nforeach (int key in keys)\n{\n    classes[key].Sort();\n    Console.WriteLine($\"{key}: {string.Join(\", \", classes[key])}\");\n}",
    "method": "Значением словаря может быть список. Перед первым добавлением его нужно создать, иначе ключа ещё нет. Ключи — числа, поэтому сортировка правильно ставит 10 после 9; со строками было бы наоборот.",
    "tests": [
     {
      "input": "4\nОлег 10\nАнна 9\nБорис 10\nЗоя 9",
      "expected": "9: Анна, Зоя\n10: Борис, Олег"
     },
     {
      "input": "1\nИя 1",
      "expected": "1: Ия"
     },
     {
      "input": "3\nЯн 5\nЕва 2\nАда 5",
      "expected": "2: Ева\n5: Ада, Ян"
     }
    ]
   },
   {
    "q": "Напишите класс Warehouse — склад. Внутри спрятан словарь «товар — количество». Метод Add добавляет товар, метод Take забирает: он возвращает false и ничего не меняет, если товара не хватает. Когда количество становится равным 0, товар убирают из словаря.\n\n\nВходные данные:\nВ первой строке — число команд n (от 1 до 1000). Дальше n строк вида «add товар k» или «take товар k», где товар — слово из маленьких букв, k — целое число от 1 до 1000.\n\nВыходные данные:\nДля каждой неудачной команды take — строка «Не хватает: товар». Затем остатки по алфавиту в виде «товар k», по одному в строке. Если склад пуст — строка «Склад пуст».",
    "lang": "csharp",
    "starter": "Warehouse w = new Warehouse();\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    int k = int.Parse(p[2]);\n    if (p[0] == \"add\") w.Add(p[1], k);\n    else if (!w.Take(p[1], k)) Console.WriteLine($\"Не хватает: {p[1]}\");\n}\nw.Print();\n\nclass Warehouse\n{\n    private Dictionary<string, int> stock = new();\n    // методы Add, Take и Print\n}",
    "solution": "Warehouse w = new Warehouse();\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    int k = int.Parse(p[2]);\n    if (p[0] == \"add\") w.Add(p[1], k);\n    else if (!w.Take(p[1], k)) Console.WriteLine($\"Не хватает: {p[1]}\");\n}\nw.Print();\n\nclass Warehouse\n{\n    private Dictionary<string, int> stock = new();\n\n    public void Add(string name, int count)\n    {\n        stock[name] = stock.GetValueOrDefault(name) + count;\n    }\n\n    public bool Take(string name, int count)\n    {\n        int have = stock.GetValueOrDefault(name);\n        if (have < count) return false;\n        if (have == count) stock.Remove(name);\n        else stock[name] = have - count;\n        return true;\n    }\n\n    public void Print()\n    {\n        if (stock.Count == 0)\n        {\n            Console.WriteLine(\"Склад пуст\");\n            return;\n        }\n        List<string> names = [.. stock.Keys];\n        names.Sort();\n        foreach (string name in names)\n            Console.WriteLine($\"{name} {stock[name]}\");\n    }\n}",
    "method": "Словарь закрыт, и правила склада нельзя обойти снаружи. GetValueOrDefault даёт 0 для неизвестного товара, поэтому случаи «товара нет» и «товара мало» проверяются одним сравнением. Нулевые остатки удаляем сразу, тогда печать остаётся простой.",
    "tests": [
     {
      "input": "4\nadd мел 10\ntake мел 3\nadd клей 1\ntake клей 2",
      "expected": "Не хватает: клей\nклей 1\nмел 7"
     },
     {
      "input": "2\nadd лампа 5\ntake лампа 5",
      "expected": "Склад пуст"
     },
     {
      "input": "3\ntake лак 1\nadd лак 2\nadd лак 3",
      "expected": "Не хватает: лак\nлак 5"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем List<T> отличается от массива?",
    "o": [
     "Хранит элементы только по алфавиту",
     "Может менять размер после создания",
     "Не позволяет обращаться по индексу",
     "Не хранит повторяющиеся значения"
    ],
    "a": 1,
    "e": "Список сам увеличивает внутренний массив, когда место кончается."
   },
   {
    "q": "Список [10, 20, 30]. Что сделает RemoveAt(1)?",
    "o": [
     "Удалит число 1",
     "Удалит число 20",
     "Удалит число 10",
     "Вызовет ошибку"
    ],
    "a": 1,
    "e": "RemoveAt удаляет по индексу, под индексом 1 стоит 20."
   },
   {
    "q": "Что произойдёт при удалении элементов списка внутри foreach по этому же списку?",
    "o": [
     "Элементы удалятся без последствий",
     "Программа остановится с ошибкой",
     "Цикл начнётся с самого начала",
     "Удаление отложится до конца цикла"
    ],
    "a": 1,
    "e": "Изменение коллекции во время перебора вызывает InvalidOperationException."
   },
   {
    "q": "В словаре нет ключа «сок». Что сделает чтение prices[\"сок\"]?",
    "o": [
     "Остановит программу с ошибкой",
     "Вернёт 0",
     "Добавит ключ с нулём",
     "Вернёт пустую строку"
    ],
    "a": 0,
    "e": "Возникнет KeyNotFoundException. Безопасно читать через TryGetValue."
   },
   {
    "q": "Ключ уже есть в словаре. Что делает запись dict[key] = value?",
    "o": [
     "Добавляет вторую пару с тем же ключом",
     "Останавливает программу с ошибкой",
     "Ничего не меняет в словаре",
     "Заменяет старое значение новым"
    ],
    "a": 3,
    "e": "Ошибку на повторном ключе вызывает метод Add, а скобки просто заменяют значение."
   },
   {
    "q": "Какая строка правильно считает, сколько раз встретилось слово w?",
    "o": [
     "count[w] = count.GetValueOrDefault(w) + 1",
     "count[w]++",
     "count.Add(w, 1)",
     "count[w] = count.Count + 1"
    ],
    "a": 0,
    "e": "Для нового слова GetValueOrDefault вернёт 0, а count[w]++ вызовет ошибку: ключа ещё нет."
   },
   {
    "q": "Что вернёт Add у HashSet, если элемент уже есть?",
    "o": [
     "true",
     "Индекс элемента",
     "false",
     "Количество элементов"
    ],
    "a": 2,
    "e": "Множество не хранит повторы и сообщает об этом результатом false."
   },
   {
    "q": "Какие элементы в списке [0, .. a], если a — это [5, 6]?",
    "o": [
     "0 2",
     "0 5 6",
     "5 6 0",
     "0 и вложенный список"
    ],
    "a": 1,
    "e": "Две точки раскладывают коллекцию: её элементы вставляются по одному."
   },
   {
    "q": "Нужно миллион раз проверить, есть ли имя среди ста тысяч имён. Что выбрать?",
    "o": [
     "string[]",
     "List<string>",
     "HashSet<string>",
     "Одну длинную строку"
    ],
    "a": 2,
    "e": "Множество находит элемент по хешу, а список и массив просматривают всё подряд."
   },
   {
    "q": "Какой порядок элементов при обходе Dictionary?",
    "o": [
     "Порядок не гарантирован",
     "Всегда по возрастанию ключей",
     "Всегда по возрастанию значений",
     "Всегда от последнего к первому"
    ],
    "a": 0,
    "e": "Если порядок важен, отсортируйте ключи или возьмите SortedDictionary."
   }
  ]
 },
 {
  "id": "cs-3-3",
  "body": "## Зачем знать, где лежат данные\nИногда программа ведёт себя странно: вы изменили одну переменную, а изменилась и другая. Или наоборот, метод «изменил» число, а снаружи оно осталось прежним. Причина в том, что типы C# делятся на две группы: **значимые** и **ссылочные**. Поняв разницу, вы избежите целого класса ошибок.\n\n## Значение и ссылка\nПеременная **значимого** типа хранит само значение. Присваивание копирует его целиком, получаются две независимые копии. Значимые типы — это `int`, `double`, `decimal`, `bool`, `char`, а также `struct`, `enum` и кортежи из этого урока.\n\nПеременная **ссылочного** типа хранит **ссылку** — адрес, по которому лежит объект. Присваивание копирует только адрес, сам объект остаётся один. Ссылочные типы — это классы, массивы, строки, `List<T>` и другие коллекции.\n```csharp\nint a = 5;\nint b = a;    // скопировано число\nb = 100;\nConsole.WriteLine(a); // 5\n\nint[] x = [1, 2, 3];\nint[] y = x;  // скопирован адрес, массив один\ny[0] = 100;\nConsole.WriteLine(x[0]); // 100\n```\nЗначимый тип похож на листок с записью: вы отдали копию, и друг может черкать в ней сколько угодно. Ссылочный тип похож на адрес дома: у двоих записан один адрес, и если один перекрасит дверь, второй увидит новую.\n\n### Передача в метод\nПри вызове метода происходит то же самое присваивание:\n```csharp\nint n = 1;\nList<int> list = [1];\nChange(n, list);\nConsole.WriteLine(n);          // 1\nConsole.WriteLine(list.Count); // 2\n\nvoid Change(int number, List<int> items)\n{\n    number = 99;   // изменилась копия\n    items.Add(2);  // изменился общий список\n}\n```\nПоэтому метод может изменить переданный список или объект без `ref`, а число — нет.\n\n> Чтобы получить отдельный список или массив, создайте копию явно: List<int> copy = [.. list]. Если внутри лежат объекты классов, скопируются только ссылки на них, сами объекты останутся общими.\n\n## Стек и куча\nПамять программы делится на две части:\n- **стек** — небольшая и очень быстрая область. В ней живут локальные переменные метода. Метод закончился — его переменные исчезли;\n- **куча** — большая область для объектов. Всё, что создано через `new` у класса, лежит здесь. За порядком следит **сборщик мусора**: он находит объекты, на которые больше никто не ссылается, и освобождает память.\n\nЛокальная переменная `int` хранит число прямо в стеке. Локальная переменная типа `List<int>` хранит в стеке адрес, а сам список лежит в куче. Если же `int` — поле класса, он лежит в куче внутри своего объекта. Поэтому правило «значимые типы всегда в стеке» неверно: они лежат там, где лежит их владелец.\n\n## struct: свой значимый тип\nСтруктура похожа на класс: в ней есть поля, свойства, методы и конструкторы. Но это значимый тип, и при присваивании она копируется:\n```csharp\nPointS s1 = new PointS { X = 1 };\nPointS s2 = s1;\ns2.X = 50;\nConsole.WriteLine(s1.X); // 1\n\nPointC c1 = new PointC { X = 1 };\nPointC c2 = c1;\nc2.X = 50;\nConsole.WriteLine(c1.X); // 50\n\nstruct PointS { public int X; }\nclass PointC { public int X; }\n```\nСтруктуры выбирают для маленьких значений, у которых нет собственной «личности»: координаты, цвет, деньги, интервал. Если важно, что это **именно тот** пользователь или заказ, нужен класс. По умолчанию берите класс.\n\nСтруктуры лучше делать неизменяемыми. Слово `readonly` запрещает менять поля после конструктора:\n```csharp\nMoney price = new Money(150, \"TJS\");\nMoney sum = price.Add(50);\nConsole.WriteLine($\"{price.Amount} {sum.Amount}\"); // 150 200\n\nreadonly struct Money\n{\n    public int Amount { get; }\n    public string Currency { get; }\n\n    public Money(int amount, string currency)\n    {\n        Amount = amount;\n        Currency = currency;\n    }\n\n    public Money Add(int value) => new Money(Amount + value, Currency);\n}\n```\nТак ведут себя и числа: `5 + 1` не портит пятёрку, а даёт новое значение.\n\nЧастая ловушка — структура в списке. `points[0]` у списка возвращает **копию**, и компилятор не даст менять её поле:\n```csharp\nList<Dot> points = [new Dot { X = 1 }];\npoints[0].X = 5; // ошибка компиляции: нельзя изменить копию\n\nstruct Dot { public int X; }\n```\nНужно взять копию в переменную, изменить и положить обратно: `Dot d = points[0]; d.X = 5; points[0] = d;`.\n\n## enum: набор вариантов\nСтатус заказа можно хранить числом: 0 — новый, 1 — оплачен. Но через месяц никто не вспомнит, что значит 1. **Перечисление** даёт вариантам имена:\n```csharp\nStatus s = Status.Paid;\nConsole.WriteLine(s);        // Paid\nConsole.WriteLine((int)s);   // 1\nConsole.WriteLine((Status)2); // Sent\nif (s == Status.Paid) Console.WriteLine(\"Можно отправлять\"); // Можно отправлять\n\nenum Status { New, Paid, Sent }\n```\nВнутри это целые числа, счёт начинается с нуля. Номера можно задать самим: `enum Level { Low = 1, High = 10 }`. В скобках `(int)s` превращает вариант в число, `(Status)2` — число в вариант.\n\nПеречисления отлично сочетаются со `switch`:\n```csharp\nstring text = Describe(Light.Yellow);\nConsole.WriteLine(text); // готовься\n\nstring Describe(Light light) => light switch\n{\n    Light.Red => \"стой\",\n    Light.Yellow => \"готовься\",\n    Light.Green => \"иди\",\n    _ => \"неизвестно\"\n};\n\nenum Light { Red, Yellow, Green }\n```\nСтроку превращает в вариант `Enum.TryParse`, он работает как `int.TryParse`. Все варианты можно получить через `Enum.GetValues`:\n```csharp\nif (Enum.TryParse(\"Green\", out Color color))\n    Console.WriteLine($\"Нашли: {color}\"); // Нашли: Green\nConsole.WriteLine(Enum.TryParse(\"Pink\", out Color other)); // False\n\nforeach (Color c in Enum.GetValues<Color>())\n    Console.Write($\"{c} \"); // Red Green Blue\nConsole.WriteLine();\n\nenum Color { Red, Green, Blue }\n```\n\n> Осторожно: TryParse принимает и числа. Строка \"77\" превратится в несуществующий вариант с номером 77. Проверить вариант помогает Enum.IsDefined(color).\n\n## Кортежи\nМетод возвращает одно значение. А если нужно два — например, минимум и максимум? Можно написать класс или использовать `out`, но удобнее **кортеж**: несколько значений в круглых скобках.\n```csharp\n(int min, int max) result = MinMax([4, 9, 2, 7]);\nConsole.WriteLine($\"{result.min} {result.max}\"); // 2 9\n\nvar (low, high) = MinMax([5, 1]);\nConsole.WriteLine($\"{low} {high}\"); // 1 5\n\n(int min, int max) MinMax(int[] nums)\n{\n    int min = nums[0], max = nums[0];\n    foreach (int n in nums)\n    {\n        if (n < min) min = n;\n        if (n > max) max = n;\n    }\n    return (min, max);\n}\n```\nЗапись `var (low, high) = …` раскладывает кортеж на отдельные переменные, это **деконструкция**. Ненужную часть пропускают подчёркиванием: `var (_, high2) = …`.\n\nЕсли имён не дать, части называются `Item1`, `Item2`. С кортежами есть красивый приём — обмен значений без третьей переменной:\n```csharp\nint a = 1, b = 2;\n(a, b) = (b, a);\nConsole.WriteLine($\"{a} {b}\"); // 2 1\n\n(string, int) pair = (\"Анна\", 20);\nConsole.WriteLine(pair.Item1); // Анна\n```\nИмена частям можно дать и прямо в значении: после `var pos = (x: 1, y: 2);` пишут `pos.x` и `pos.y`.\n\nКортеж удобен и как ключ словаря, например для клетки поля: `Dictionary<(int, int), string>`. Но если набор данных живёт долго и ходит по всей программе, лучше завести тип с именем.\n\n## Сравнение объектов\nЧто значит «равны»? Для чисел, `enum` и кортежей `==` сравнивает содержимое. Для классов `==` по умолчанию проверяет, **один ли это объект**:\n```csharp\nCat a = new Cat { Name = \"Мурка\" };\nCat b = new Cat { Name = \"Мурка\" };\nCat c = a;\nConsole.WriteLine(a == b); // False\nConsole.WriteLine(a == c); // True\nConsole.WriteLine((1, \"x\") == (1, \"x\")); // True\n\nint[] x = [1, 2], y = [1, 2];\nConsole.WriteLine(x == y); // False\n\nclass Cat { public string Name = \"\"; }\n```\nМассивы и списки — тоже ссылочные типы: два массива с одинаковыми числами не равны. Чтобы сравнить их, нужно пройти по элементам.\n\n**Строки** — исключение. Это ссылочный тип, но `==` у них сравнивает текст. Поэтому `\"кот\" == \"кот\"` всегда верно.\n\nДля своего класса удобно написать обычный метод, например `bool SameAs(Cat other) => Name == other.Name;`. У структур оператора `==` нет совсем, но есть метод `Equals`, он сравнивает все поля:\n```csharp\nPair p = new Pair { A = 1, B = 2 };\nPair q = new Pair { A = 1, B = 2 };\nConsole.WriteLine(p.Equals(q)); // True\n\nstruct Pair { public int A, B; }\n```\n\n## Упаковка\nТип `object` может хранить что угодно. Но это ссылочный тип, поэтому для числа приходится создать в куче коробку и положить копию туда. Это **упаковка** (boxing), обратное действие — **распаковка**:\n```csharp\nint n = 5;\nobject box = n;     // упаковка: копия уходит в кучу\nn = 10;\nConsole.WriteLine(box); // 5\nint back = (int)box;    // распаковка\nConsole.WriteLine(back + 1); // 6\n```\nРаспаковывать нужно точно в тот же тип: `(long)box` остановит программу с ошибкой `InvalidCastException`. Каждая упаковка занимает память и время, в цикле на миллион повторов это заметно. Поэтому используйте `List<int>`, а не `List<object>`: в нём числа лежат без коробок.\n\n## Итоги\n- Значимый тип копируется целиком, у ссылочного копируется только адрес.\n- Метод может изменить переданный список или объект класса, но не число.\n- Объекты классов живут в куче, их убирает сборщик мусора.\n- `struct` — для маленьких неизменяемых значений, в остальных случаях берите `class`.\n- `enum` даёт именам вариантов смысл вместо загадочных чисел.\n- Кортеж возвращает из метода несколько значений.\n- `==` у классов, массивов и списков сравнивает ссылки, у строк — текст.",
  "tasks": [
   {
    "q": "Программа должна увеличить все числа копии массива на 10, а исходный массив оставить прежним. Сейчас она портит исходный. Исправьте ошибку.\n\n\nВходные данные:\nОдна строка — целые числа через пробел (от 1 до 100 чисел, от -1000 до 1000).\n\nВыходные данные:\nДве строки: исходный массив и изменённая копия, числа через пробел.",
    "lang": "csharp",
    "starter": "string[] parts = Console.ReadLine()!.Split(' ');\nint[] source = new int[parts.Length];\nfor (int i = 0; i < parts.Length; i++) source[i] = int.Parse(parts[i]);\n\nint[] copy = source; // здесь ошибка\nfor (int i = 0; i < copy.Length; i++) copy[i] += 10;\n\nConsole.WriteLine(string.Join(\" \", source));\nConsole.WriteLine(string.Join(\" \", copy));",
    "solution": "string[] parts = Console.ReadLine()!.Split(' ');\nint[] source = new int[parts.Length];\nfor (int i = 0; i < parts.Length; i++) source[i] = int.Parse(parts[i]);\n\nint[] copy = [.. source];\nfor (int i = 0; i < copy.Length; i++) copy[i] += 10;\n\nConsole.WriteLine(string.Join(\" \", source));\nConsole.WriteLine(string.Join(\" \", copy));",
    "method": "Массив — ссылочный тип, присваивание копирует только адрес, и обе переменные смотрят на одни данные. Запись [.. source] создаёт новый массив и переносит в него элементы.",
    "tests": [
     {
      "input": "1 2 3",
      "expected": "1 2 3\n11 12 13"
     },
     {
      "input": "0",
      "expected": "0\n10"
     },
     {
      "input": "-10 5",
      "expected": "-10 5\n0 15"
     }
    ]
   },
   {
    "q": "Напишите метод Analyze, который принимает массив чисел и возвращает кортеж из трёх значений: минимум, максимум и сумма.\n\n\nВходные данные:\nОдна строка — целые числа через пробел (от 1 до 1000 чисел, от -1000 до 1000).\n\nВыходные данные:\nОдна строка вида «min=A max=B sum=C».",
    "lang": "csharp",
    "starter": "string[] parts = Console.ReadLine()!.Split(' ');\nint[] nums = new int[parts.Length];\nfor (int i = 0; i < parts.Length; i++) nums[i] = int.Parse(parts[i]);\n\nvar (min, max, sum) = Analyze(nums);\nConsole.WriteLine($\"min={min} max={max} sum={sum}\");\n\n(int min, int max, int sum) Analyze(int[] a)\n{\n    // верните три значения\n    return (0, 0, 0);\n}",
    "solution": "string[] parts = Console.ReadLine()!.Split(' ');\nint[] nums = new int[parts.Length];\nfor (int i = 0; i < parts.Length; i++) nums[i] = int.Parse(parts[i]);\n\nvar (min, max, sum) = Analyze(nums);\nConsole.WriteLine($\"min={min} max={max} sum={sum}\");\n\n(int min, int max, int sum) Analyze(int[] a)\n{\n    int low = a[0], high = a[0], total = 0;\n    foreach (int x in a)\n    {\n        low = Math.Min(low, x);\n        high = Math.Max(high, x);\n        total += x;\n    }\n    return (low, high, total);\n}",
    "method": "Кортеж собирается в круглых скобках после return и раскладывается на переменные при вызове. Начальные значения минимума и максимума берём из массива: ноль дал бы неверный ответ для только положительных или только отрицательных чисел.",
    "tests": [
     {
      "input": "4 9 2 7",
      "expected": "min=2 max=9 sum=22"
     },
     {
      "input": "-5",
      "expected": "min=-5 max=-5 sum=-5"
     },
     {
      "input": "-3 -1 -8",
      "expected": "min=-8 max=-1 sum=-12"
     }
    ]
   },
   {
    "q": "Опишите перечисление Season со значениями Winter, Spring, Summer, Autumn. По номеру месяца определите время года. Зима — месяцы 12, 1 и 2, весна — 3, 4, 5 и так далее.\n\n\nВходные данные:\nОдно целое число — номер месяца (от 1 до 12).\n\nВыходные данные:\nОдна строка: английское имя варианта и его номер в перечислении через пробел, например «Spring 1».",
    "lang": "csharp",
    "starter": "int month = int.Parse(Console.ReadLine()!);\nSeason season = Season.Winter; // определите по месяцу\nConsole.WriteLine($\"{season} {(int)season}\");\n\nenum Season { Winter, Spring, Summer, Autumn }",
    "solution": "int month = int.Parse(Console.ReadLine()!);\nSeason season = (Season)(month % 12 / 3);\nConsole.WriteLine($\"{season} {(int)season}\");\n\nenum Season { Winter, Spring, Summer, Autumn }",
    "method": "Остаток от деления на 12 превращает декабрь в 0, и зимние месяцы становятся числами 0, 1, 2. Деление на 3 даёт номер времени года, а приведение (Season) превращает номер в вариант. Можно решить и через switch, это длиннее, но тоже правильно.",
    "tests": [
     {
      "input": "12",
      "expected": "Winter 0"
     },
     {
      "input": "4",
      "expected": "Spring 1"
     },
     {
      "input": "9",
      "expected": "Autumn 3"
     }
    ]
   },
   {
    "q": "Робот стоит в точке (0, 0) и смотрит на север. Команда L поворачивает его налево, R — направо, F — один шаг вперёд. На север растёт y, на восток растёт x. Направление храните в перечислении.\n\n\nВходные данные:\nОдна строка из букв L, R, F без пробелов (от 1 до 1000 букв).\n\nВыходные данные:\nОдна строка вида «x y Направление», где направление — North, East, South или West.",
    "lang": "csharp",
    "starter": "int x = 0, y = 0;\nDirection d = Direction.North;\nforeach (char c in Console.ReadLine()!)\n{\n    // выполните команду\n}\nConsole.WriteLine($\"{x} {y} {d}\");\n\nenum Direction { North, East, South, West }",
    "solution": "int x = 0, y = 0;\nDirection d = Direction.North;\nforeach (char c in Console.ReadLine()!)\n{\n    if (c == 'R') d = (Direction)(((int)d + 1) % 4);\n    else if (c == 'L') d = (Direction)(((int)d + 3) % 4);\n    else\n    {\n        var (dx, dy) = Step(d);\n        x += dx;\n        y += dy;\n    }\n}\nConsole.WriteLine($\"{x} {y} {d}\");\n\n(int, int) Step(Direction dir) => dir switch\n{\n    Direction.North => (0, 1),\n    Direction.East => (1, 0),\n    Direction.South => (0, -1),\n    _ => (-1, 0)\n};\n\nenum Direction { North, East, South, West }",
    "method": "Варианты перечислены по часовой стрелке, поэтому поворот направо — прибавить 1, а налево — прибавить 3 (то же, что отнять 1, но без отрицательных чисел). Остаток от деления на 4 замыкает круг. Метод Step возвращает сдвиг кортежем.",
    "tests": [
     {
      "input": "FFRFF",
      "expected": "2 2 East"
     },
     {
      "input": "LF",
      "expected": "-1 0 West"
     },
     {
      "input": "RRFLLL",
      "expected": "0 -1 West"
     }
    ]
   },
   {
    "q": "Опишите неизменяемую структуру Money (readonly struct) с рублями и копейками. Метод Add возвращает новую сумму. Копеек в результате всегда меньше 100.\n\n\nВходные данные:\nДве строки, в каждой рубли (от 0 до 1000000) и копейки (от 0 до 99) через пробел.\n\nВыходные данные:\nТри строки: первая сумма, вторая сумма и их сумма в виде «R руб. K коп.».",
    "lang": "csharp",
    "starter": "Money Read()\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    return new Money(int.Parse(p[0]), int.Parse(p[1]));\n}\n\nMoney a = Read();\nMoney b = Read();\nMoney sum = a.Add(b);\nConsole.WriteLine(a.Text());\nConsole.WriteLine(b.Text());\nConsole.WriteLine(sum.Text());\n\nreadonly struct Money\n{\n    // свойства, конструктор, Add и Text\n}",
    "solution": "Money Read()\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    return new Money(int.Parse(p[0]), int.Parse(p[1]));\n}\n\nMoney a = Read();\nMoney b = Read();\nMoney sum = a.Add(b);\nConsole.WriteLine(a.Text());\nConsole.WriteLine(b.Text());\nConsole.WriteLine(sum.Text());\n\nreadonly struct Money\n{\n    public int Rub { get; }\n    public int Kop { get; }\n\n    public Money(int rub, int kop)\n    {\n        Rub = rub + kop / 100;\n        Kop = kop % 100;\n    }\n\n    public Money Add(Money other) => new Money(Rub + other.Rub, Kop + other.Kop);\n\n    public string Text() => $\"{Rub} руб. {Kop} коп.\";\n}",
    "method": "Конструктор переводит лишние копейки в рубли, поэтому правильность суммы обеспечена в одном месте. Add не меняет ни одно из слагаемых: первая строка вывода после сложения осталась прежней.",
    "tests": [
     {
      "input": "10 60\n5 70",
      "expected": "10 руб. 60 коп.\n5 руб. 70 коп.\n16 руб. 30 коп."
     },
     {
      "input": "0 0\n0 99",
      "expected": "0 руб. 0 коп.\n0 руб. 99 коп.\n0 руб. 99 коп."
     },
     {
      "input": "1 50\n2 50",
      "expected": "1 руб. 50 коп.\n2 руб. 50 коп.\n4 руб. 0 коп."
     }
    ]
   },
   {
    "q": "Напишите метод Same, который сравнивает два списка чисел по содержимому: одинаковая длина и равные элементы на тех же местах.\n\n\nВходные данные:\nДве строки, в каждой целые числа через пробел (от 1 до 1000 чисел, от -1000 до 1000).\n\nВыходные данные:\nДве строки: результат сравнения a == b и результат метода Same (True или False).",
    "lang": "csharp",
    "starter": "List<int> Read()\n{\n    List<int> list = [];\n    foreach (string s in Console.ReadLine()!.Split(' ')) list.Add(int.Parse(s));\n    return list;\n}\n\nList<int> a = Read();\nList<int> b = Read();\nConsole.WriteLine(a == b);\n// напишите и вызовите метод Same",
    "solution": "List<int> Read()\n{\n    List<int> list = [];\n    foreach (string s in Console.ReadLine()!.Split(' ')) list.Add(int.Parse(s));\n    return list;\n}\n\nbool Same(List<int> x, List<int> y)\n{\n    if (x.Count != y.Count) return false;\n    for (int i = 0; i < x.Count; i++)\n        if (x[i] != y[i]) return false;\n    return true;\n}\n\nList<int> a = Read();\nList<int> b = Read();\nConsole.WriteLine(a == b);\nConsole.WriteLine(Same(a, b));",
    "method": "Оператор == у списков проверяет, один ли это объект, поэтому для двух созданных отдельно списков он всегда даёт False. Сравнение содержимого пишем сами: сначала длина, иначе цикл выйдет за границу короткого списка.",
    "tests": [
     {
      "input": "1 2 3\n1 2 3",
      "expected": "False\nTrue"
     },
     {
      "input": "1 2 3\n1 2",
      "expected": "False\nFalse"
     },
     {
      "input": "5\n6",
      "expected": "False\nFalse"
     }
    ]
   },
   {
    "q": "Кафе принимает заказы на напитки из перечисления Drink: Tea, Coffee, Juice. Посчитайте заказы каждого вида. Неизвестные напитки считайте отдельно. Числа вместо названий не вводят.\n\n\nВходные данные:\nОдна строка — слова через пробел (от 1 до 1000 слов из латинских букв). Регистр важен: «tea» — неизвестный напиток.\n\nВыходные данные:\nЧетыре строки: «Tea: k», «Coffee: k», «Juice: k» и «Unknown: k».",
    "lang": "csharp",
    "starter": "",
    "solution": "Dictionary<Drink, int> count = new();\nint unknown = 0;\nforeach (string word in Console.ReadLine()!.Split(' '))\n{\n    if (Enum.TryParse(word, out Drink drink))\n        count[drink] = count.GetValueOrDefault(drink) + 1;\n    else\n        unknown++;\n}\nforeach (Drink d in Enum.GetValues<Drink>())\n    Console.WriteLine($\"{d}: {count.GetValueOrDefault(d)}\");\nConsole.WriteLine($\"Unknown: {unknown}\");\n\nenum Drink { Tea, Coffee, Juice }",
    "method": "TryParse не останавливает программу на неизвестном слове, а возвращает false. Вариант перечисления может быть ключом словаря. Список напитков для вывода берём из самого перечисления: добавите новый напиток — отчёт обновится без правок.",
    "tests": [
     {
      "input": "Tea Coffee Tea Water",
      "expected": "Tea: 2\nCoffee: 1\nJuice: 0\nUnknown: 1"
     },
     {
      "input": "Juice",
      "expected": "Tea: 0\nCoffee: 0\nJuice: 1\nUnknown: 0"
     },
     {
      "input": "tea TEA Cola",
      "expected": "Tea: 0\nCoffee: 0\nJuice: 0\nUnknown: 3"
     }
    ]
   },
   {
    "q": "По полю ходит фишка. Сколько разных клеток она посетила, считая начальную клетку (0, 0)? Посещённые клетки храните в множестве кортежей.\n\n\nВходные данные:\nОдна строка из букв U (вверх, y + 1), D (вниз, y - 1), L (влево, x - 1), R (вправо, x + 1) без пробелов (от 1 до 100000 букв).\n\nВыходные данные:\nДве строки: количество разных клеток и «Да», если фишка вернулась в клетку (0, 0) в конце пути, иначе «Нет».",
    "lang": "csharp",
    "starter": "",
    "solution": "var pos = (x: 0, y: 0);\nHashSet<(int, int)> seen = [pos];\nforeach (char c in Console.ReadLine()!)\n{\n    pos = c switch\n    {\n        'U' => (pos.x, pos.y + 1),\n        'D' => (pos.x, pos.y - 1),\n        'L' => (pos.x - 1, pos.y),\n        _ => (pos.x + 1, pos.y)\n    };\n    seen.Add(pos);\n}\nConsole.WriteLine(seen.Count);\nConsole.WriteLine(pos == (0, 0) ? \"Да\" : \"Нет\");",
    "method": "Кортежи сравниваются по содержимому, поэтому множество само узнаёт уже посещённую клетку. Будь клетка объектом обычного класса, каждый новый объект считался бы другим, и повторы не нашлись бы.",
    "tests": [
     {
      "input": "URDL",
      "expected": "4\nДа"
     },
     {
      "input": "RRL",
      "expected": "3\nНет"
     },
     {
      "input": "UDUD",
      "expected": "2\nДа"
     }
    ]
   },
   {
    "q": "В списке лежат структуры Item с названием и ценой. Поднимите цену товаров с указанным названием на заданную сумму. Помните: элемент списка нельзя изменить напрямую, индекс возвращает копию.\n\n\nВходные данные:\nВ первой строке — число товаров n (от 1 до 100). В следующих n строках — название (одно слово) и цена (целое число от 1 до 10000) через пробел. В последней строке — название и сумма повышения (от 1 до 1000) через пробел.\n\nВыходные данные:\nСписок товаров после изменения: «название цена», по одному в строке, в исходном порядке.",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nList<Item> items = [];\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    items.Add(new Item { Name = p[0], Price = int.Parse(p[1]) });\n}\nstring[] q = Console.ReadLine()!.Split(' ');\n// измените цены и выведите список\n\nstruct Item\n{\n    public string Name;\n    public int Price;\n}",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nList<Item> items = [];\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    items.Add(new Item { Name = p[0], Price = int.Parse(p[1]) });\n}\nstring[] q = Console.ReadLine()!.Split(' ');\nfor (int i = 0; i < items.Count; i++)\n{\n    if (items[i].Name != q[0]) continue;\n    Item item = items[i];\n    item.Price += int.Parse(q[1]);\n    items[i] = item;\n}\nforeach (Item item in items)\n    Console.WriteLine($\"{item.Name} {item.Price}\");\n\nstruct Item\n{\n    public string Name;\n    public int Price;\n}",
    "method": "Три шага: взять копию, изменить её, положить на место. Если забыть последний шаг, изменится только копия, а список останется старым. С классом вместо структуры хватило бы items[i].Price += …, потому что индекс вернул бы ссылку.",
    "tests": [
     {
      "input": "3\nчай 100\nсок 50\nчай 120\nчай 10",
      "expected": "чай 110\nсок 50\nчай 130"
     },
     {
      "input": "1\nмел 5\nклей 7",
      "expected": "мел 5"
     },
     {
      "input": "2\nа 1\nб 2\nб 1000",
      "expected": "а 1\nб 1002"
     }
    ]
   },
   {
    "q": "Найдите самую популярную пару соседних слов в тексте. Считайте пары с помощью словаря, ключ которого — кортеж из двух слов. Если самых частых пар несколько, выберите ту, что встретилась раньше.\n\n\nВходные данные:\nОдна строка — слова из маленьких букв через пробел (от 2 до 1000 слов).\n\nВыходные данные:\nОдна строка вида «слово1 слово2: k», где k — сколько раз пара встретилась.",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] w = Console.ReadLine()!.Split(' ');\nDictionary<(string, string), int> count = new();\nfor (int i = 0; i + 1 < w.Length; i++)\n{\n    var key = (w[i], w[i + 1]);\n    count[key] = count.GetValueOrDefault(key) + 1;\n}\n(string a, string b) best = (w[0], w[1]);\nfor (int i = 0; i + 1 < w.Length; i++)\n{\n    var key = (w[i], w[i + 1]);\n    if (count[key] > count[best]) best = key;\n}\nConsole.WriteLine($\"{best.a} {best.b}: {count[best]}\");",
    "method": "Кортеж подходит в ключи, потому что сравнивается по содержимому. Порядок обхода словаря не гарантирован, поэтому второй раз идём по самим словам слева направо, а строгое сравнение оставляет более раннюю пару.",
    "tests": [
     {
      "input": "я иду домой и я иду быстро",
      "expected": "я иду: 2"
     },
     {
      "input": "один два",
      "expected": "один два: 1"
     },
     {
      "input": "да да да нет да нет",
      "expected": "да да: 2"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "int[] x = [1, 2]; int[] y = x; y[0] = 9. Чему равен x[0]?",
    "o": [
     "1",
     "9",
     "2",
     "Ошибка компиляции"
    ],
    "a": 1,
    "e": "Массив — ссылочный тип, обе переменные указывают на один массив."
   },
   {
    "q": "Какой из типов значимый?",
    "o": [
     "string",
     "List<int>",
     "decimal",
     "int[]"
    ],
    "a": 2,
    "e": "Числовые типы значимые. Строки, списки и массивы — ссылочные."
   },
   {
    "q": "Где лежит int, если он объявлен как поле класса?",
    "o": [
     "Всегда в стеке",
     "В отдельном файле",
     "В коробке типа object",
     "В куче внутри объекта"
    ],
    "a": 3,
    "e": "Значимый тип хранится там же, где его владелец, а объект класса живёт в куче."
   },
   {
    "q": "Для чего лучше всего подходит struct?",
    "o": [
     "Для объекта, который меняют из разных мест",
     "Для маленького неизменяемого значения",
     "Для больших данных с десятками полей",
     "Для списка, который должен расти"
    ],
    "a": 1,
    "e": "Структура копируется целиком, поэтому она должна быть небольшой и простой."
   },
   {
    "q": "enum Status { New, Paid, Sent }. Чему равно (int)Status.Sent?",
    "o": [
     "0",
     "1",
     "2",
     "3"
    ],
    "a": 2,
    "e": "Счёт начинается с нуля: New — 0, Paid — 1, Sent — 2."
   },
   {
    "q": "Что вернёт Enum.TryParse для строки, которой нет среди вариантов?",
    "o": [
     "Первый вариант",
     "null",
     "false",
     "Ошибку во время работы"
    ],
    "a": 2,
    "e": "Методы Try сообщают о неудаче результатом false и не останавливают программу."
   },
   {
    "q": "Как разложить кортеж из метода MinMax на две переменные?",
    "o": [
     "int low, high = MinMax(nums);",
     "var (low, high) = MinMax(nums);",
     "[low, high] = MinMax(nums);",
     "var low = var high = MinMax(nums);"
    ],
    "a": 1,
    "e": "Круглые скобки слева от знака равенства создают две переменные сразу."
   },
   {
    "q": "Два разных объекта класса Cat имеют одинаковые имена. Что даст a == b?",
    "o": [
     "True",
     "Ошибку компиляции",
     "False",
     "Сравнит имена и даст True"
    ],
    "a": 2,
    "e": "У классов == по умолчанию проверяет, один ли это объект."
   },
   {
    "q": "Почему сравнение строк через == даёт ожидаемый результат?",
    "o": [
     "Строки — значимый тип",
     "Все строки хранятся в одной ячейке",
     "Компилятор заменяет строки числами",
     "У строк == сравнивает текст"
    ],
    "a": 3,
    "e": "Строка — ссылочный тип, но оператор == для неё сравнивает содержимое."
   },
   {
    "q": "Что такое упаковка?",
    "o": [
     "Сжатие массива в памяти",
     "Помещение значимого типа в object",
     "Объединение двух значений в кортеж",
     "Запись структуры в список структур"
    ],
    "a": 1,
    "e": "Для числа создаётся объект в куче, и в него копируется значение."
   }
  ]
 },
 {
  "id": "cs-3-4",
  "body": "## Что такое null\nПеременная ссылочного типа хранит адрес объекта. Но иногда объекта нет: покупателя не нашли, отчество не указали, у директора нет начальника. Для этого есть особое значение **null** — «ссылка ни на что».\n\nПредставьте записную книжку, где на месте адреса стоит прочерк. Сама запись есть, но ехать по ней некуда. Если программа всё-таки попробует «поехать», то есть обратиться к свойству или методу, она остановится с ошибкой `NullReferenceException`:\n```csharp\nstring? name = null;\nConsole.WriteLine(name == null); // True\nConsole.WriteLine(name.Length);  // остановка: System.NullReferenceException\n```\nЭто одна из самых частых ошибок в программах на C#. Создатель идеи null Тони Хоар назвал её своей «ошибкой на миллиард долларов». Современный C# помогает находить такие места заранее, и в этом уроке вы научитесь этим пользоваться.\n\nОткуда берётся null в реальных программах:\n- `Console.ReadLine()` возвращает null, когда ввод закончился;\n- метод поиска ничего не нашёл;\n- массив объектов создан через `new Cat[3]`, но места не заполнены;\n- в базе данных или в ответе сервера поле пустое.\n\n## Проверка на null\nОбычная проверка — `== null` и `!= null`. Чаще пишут словами `is null` и `is not null`, смысл тот же:\n```csharp\nPrint(\"чай\");  // Товар: чай\nPrint(null);   // Товара нет\n\nvoid Print(string? product)\n{\n    if (product is null)\n    {\n        Console.WriteLine(\"Товара нет\");\n        return;\n    }\n    Console.WriteLine($\"Товар: {product}\");\n}\n```\nПустая строка `\"\"` и null — разные вещи. Пустая строка — это объект, у неё есть длина 0. У null нет ничего. Часто нужно отсеять оба случая сразу:\n```csharp\nstring?[] values = [\"Анна\", \"\", null, \"   \"];\nforeach (string? v in values)\n    Console.Write($\"{string.IsNullOrEmpty(v)} {string.IsNullOrWhiteSpace(v)}; \");\nConsole.WriteLine(); // False False; True True; True True; False True;\n```\n`IsNullOrWhiteSpace` считает пустой и строку из одних пробелов. Для проверки ввода она обычно подходит лучше.\n\n## Числа без значения: int?\nЗначимые типы null не принимают: `int x = null` не скомпилируется. Но «числа нет» — обычная ситуация. Например, оценку ещё не поставили. Ноль использовать нельзя: 0 — это тоже оценка. Добавьте к типу вопросительный знак:\n```csharp\nint? grade = null;\nConsole.WriteLine(grade.HasValue); // False\ngrade = 5;\nConsole.WriteLine(grade.HasValue); // True\nConsole.WriteLine(grade.Value + 1); // 6\nConsole.WriteLine(grade.GetValueOrDefault()); // 5\n```\nЭто работает для любого значимого типа: `double?`, `bool?`, `char?`, своих структур и перечислений. `HasValue` говорит, есть ли значение, `Value` его достаёт. Если значения нет, `Value` остановит программу с ошибкой `InvalidOperationException`.\n\nПосле проверки удобно сразу получить обычное число в новую переменную:\n```csharp\nint? found = 42;\nif (found is int number)\n    Console.WriteLine(number * 2); // 84\n```\nЗапись `found is int number` читается так: «если внутри есть int, назови его number».\n\nВ вычислениях null «заражает» результат: если одно из чисел неизвестно, неизвестна и сумма. Сравнения `<` и `>` с null всегда дают `false`:\n```csharp\nint? a = 10, b = null;\nint? sum = a + b;\nConsole.WriteLine(sum is null); // True\nConsole.WriteLine(a > b);       // False\nConsole.WriteLine(a < b);       // False\n```\n\n## Строки: string? и предупреждения\nДля ссылочных типов вопросительный знак тоже есть, но работает иначе. Строка может быть null и без него, знак — это **обещание**, которое проверяет компилятор:\n- `string name` — здесь никогда не должно быть null;\n- `string? name` — здесь null возможен, проверяйте.\n\nЕсли нарушить обещание, компилятор выдаст **предупреждение**. Программа соберётся, но место подозрительное:\n```csharp\nstring? city = Find(2);\n// Console.WriteLine(city.Length); — предупреждение CS8602: возможно обращение к null\nif (city != null)\n    Console.WriteLine(city.Length); // предупреждения нет, а код не выполнится\nConsole.WriteLine(Find(1)); // Душанбе\n\nstring? Find(int id) => id == 1 ? \"Душанбе\" : null;\n```\nКомпилятор следит за проверками: внутри `if (city != null)` он уже уверен, что значение есть.\n\n> Не отключайте эти предупреждения и не привыкайте к ним. Каждое указывает на место, где программа может упасть у пользователя.\n\n### Восклицательный знак\nТеперь понятно, зачем мы всегда писали `Console.ReadLine()!`. Метод возвращает `string?`, а знак `!` говорит компилятору: «я уверен, здесь не null, не предупреждай». Он ничего не проверяет во время работы. Если вы ошиблись, программа всё равно упадёт. В задачах ввод гарантирован условием, а в настоящем коде лучше честная проверка.\n\n## Операторы ?. и ?? и ??=\nТри коротких оператора заменяют почти все проверки.\n\n### ?. — обратиться, если есть\n`user?.Name` означает: если `user` не null, возьми имя, иначе результат null. Цепочка останавливается на первом null:\n```csharp\nPerson anna = new Person { Name = \"Анна\", Home = new Address { City = \"Худжанд\" } };\nPerson oleg = new Person { Name = \"Олег\" };\n\nConsole.WriteLine(anna.Home?.City?.ToUpper()); // ХУДЖАНД\nConsole.WriteLine(oleg.Home?.City is null);    // True\nint? length = oleg.Home?.City?.Length;\nConsole.WriteLine(length.HasValue);            // False\n\nclass Address { public string? City { get; set; } }\nclass Person\n{\n    public string Name { get; set; } = \"\";\n    public Address? Home { get; set; }\n}\n```\nОбратите внимание: `Length` — это `int`, но через `?.` получается `int?`, ведь значения может не быть. Для индекса есть похожая запись: `items?[0]`. Она спасает от null, но не от выхода за границы.\n\nВ C# 14 знак `?.` разрешён и слева от присваивания: `user?.Name = \"Ия\"` запишет имя, только если пользователь есть.\n\n### ?? — запасное значение\n`a ?? b` даёт `a`, если оно не null, иначе `b`. Операторы можно соединять:\n```csharp\nstring? nick = null;\nstring? fullName = null;\nConsole.WriteLine(nick ?? fullName ?? \"Гость\"); // Гость\n\nint? discount = null;\nint percent = discount ?? 0;\nConsole.WriteLine(percent); // 0\n```\nСочетание `?.` и `??` встречается постоянно: `string city = person.Home?.City ?? \"не указан\";`.\n\n> Оператор ?? слабее сложения и сравнения. Выражение a ?? 0 + 1 означает a ?? (0 + 1). Ставьте скобки: (a ?? 0) + 1.\n\n### ??= — заполнить, если пусто\n`x ??= value` присваивает значение, только если в `x` сейчас null. Так откладывают тяжёлую работу до первого обращения:\n```csharp\nReport r = new Report();\nConsole.WriteLine(r.Text); // считаю... готово\nConsole.WriteLine(r.Text); // готово\n\nclass Report\n{\n    private string? text;\n    public string Text => text ??= Build();\n\n    private string Build()\n    {\n        Console.Write(\"считаю... \");\n        return \"готово\";\n    }\n}\n```\nВторой раз `Build` не вызывается: результат уже сохранён.\n\n## Проверка аргументов\nЕсли метод получил неправильные данные, лучше сообщить об этом сразу, на входе. Иначе ошибка всплывёт далеко от настоящей причины. В .NET есть готовые проверки, они останавливают программу с понятным сообщением:\n```csharp\nOrder order = new Order(\"Анна\", 3);\nConsole.WriteLine($\"{order.Client}: {order.Count}\"); // Анна: 3\nOrder bad = new Order(\"Олег\", -1); // остановка: ArgumentOutOfRangeException\n\nclass Order\n{\n    public string Client { get; }\n    public int Count { get; }\n\n    public Order(string client, int count)\n    {\n        ArgumentException.ThrowIfNullOrWhiteSpace(client);\n        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(count);\n        Client = client;\n        Count = count;\n    }\n}\n```\nСамая простая проверка — `ArgumentNullException.ThrowIfNull(x)`. Такие строки в начале метода называют **защитными условиями**. После них можно спокойно работать: данные точно хорошие. Как перехватывать такие ошибки и продолжать работу, вы узнаете в уроке об исключениях.\n\nЕсли же неверные данные — обычное дело, например их ввёл человек, останавливать программу не нужно. Верните `bool`, null или текст ошибки.\n\n## required и init\nИнициализатор `new Product { Name = \"Чай\" }` удобен, но про свойство легко забыть. Слово **required** делает его обязательным: без него программа не соберётся.\n```csharp\nProduct tea = new Product { Name = \"Чай\", Price = 150 };\nConsole.WriteLine($\"{tea.Name} {tea.Price}\"); // Чай 150\n\nclass Product\n{\n    public required string Name { get; init; }\n    public int Price { get; init; }\n    public string? Note { get; set; }\n}\n```\nСлово **init** вместо `set` разрешает записать значение только при создании объекта. Дальше свойство доступно лишь для чтения:\n```csharp\nTicket t = new Ticket { Seat = 5 };\nt.Seat = 6; // ошибка компиляции: свойство init нельзя менять после создания\n\nclass Ticket\n{\n    public required int Seat { get; init; }\n}\n```\nВместе они дают то, что нужно: строка `Name` не может оказаться null, и писать `= \"\"` ради компилятора больше не надо.\n\nПодведём правило для свойств-строк:\n- значение обязательно — `required string`;\n- значения может не быть — `string?`;\n- есть разумное значение по умолчанию — `string Name { get; set; } = \"Гость\"`.\n\n## Итоги\n- null — отсутствие объекта, обращение к нему вызывает `NullReferenceException`.\n- `int?` — число, которого может не быть; `HasValue`, `Value`, `is int x`.\n- `string?` разрешает null, `string` запрещает; следите за предупреждениями.\n- `?.` безопасно обращается, `??` даёт запасное значение, `??=` заполняет пустое.\n- Знак `!` ничего не проверяет, а только убирает предупреждение.\n- Аргументы проверяйте в начале метода: `ArgumentNullException.ThrowIfNull`.\n- `required` — обязательно заполнить, `init` — заполнить только при создании.",
  "tasks": [
   {
    "q": "Поприветствуйте посетителя. Если имя не указано, вместо него стоит знак «-». Метод Read уже превращает такой знак в null. Используйте оператор ??.\n\n\nВходные данные:\nДве строки: имя и город посетителя. Вместо любого значения может стоять «-».\n\nВыходные данные:\nОдна строка вида «Привет, Имя! Город: Город». Вместо отсутствующего имени — «Гость», вместо отсутствующего города — «не указан».",
    "lang": "csharp",
    "starter": "string? Read()\n{\n    string line = Console.ReadLine()!;\n    return line == \"-\" ? null : line;\n}\n\nstring? name = Read();\nstring? city = Read();\n// выведите приветствие",
    "solution": "string? Read()\n{\n    string line = Console.ReadLine()!;\n    return line == \"-\" ? null : line;\n}\n\nstring? name = Read();\nstring? city = Read();\nConsole.WriteLine($\"Привет, {name ?? \"Гость\"}! Город: {city ?? \"не указан\"}\");",
    "method": "Тип string? честно говорит, что значения может не быть. Оператор ?? подставляет запасной текст вместо null, и отдельные if не нужны.",
    "tests": [
     {
      "input": "Анна\nХуджанд",
      "expected": "Привет, Анна! Город: Худжанд"
     },
     {
      "input": "-\nТокио",
      "expected": "Привет, Гость! Город: Токио"
     },
     {
      "input": "-\n-",
      "expected": "Привет, Гость! Город: не указан"
     }
    ]
   },
   {
    "q": "Напишите метод ToInt, который превращает строку в число, а если это не число — возвращает null. Сложите все числа и посчитайте, сколько слов числами не были.\n\n\nВходные данные:\nОдна строка — слова через пробел (от 1 до 1000 слов). Числа целые, от -1000 до 1000.\n\nВыходные данные:\nДве строки: «Сумма: S» и «Не числа: k».",
    "lang": "csharp",
    "starter": "int sum = 0, bad = 0;\nforeach (string word in Console.ReadLine()!.Split(' '))\n{\n    int? value = ToInt(word);\n    // учтите значение\n}\nConsole.WriteLine($\"Сумма: {sum}\");\nConsole.WriteLine($\"Не числа: {bad}\");\n\nint? ToInt(string text)\n{\n    // верните число или null\n    return null;\n}",
    "solution": "int sum = 0, bad = 0;\nforeach (string word in Console.ReadLine()!.Split(' '))\n{\n    int? value = ToInt(word);\n    if (value is int x) sum += x;\n    else bad++;\n}\nConsole.WriteLine($\"Сумма: {sum}\");\nConsole.WriteLine($\"Не числа: {bad}\");\n\nint? ToInt(string text) => int.TryParse(text, out int x) ? x : null;",
    "method": "Вернуть 0 вместо null нельзя: тогда слово «кот» не отличить от настоящего нуля. Проверка value is int x сразу даёт обычное число.",
    "tests": [
     {
      "input": "5 кот 7 x1",
      "expected": "Сумма: 12\nНе числа: 2"
     },
     {
      "input": "0 0",
      "expected": "Сумма: 0\nНе числа: 0"
     },
     {
      "input": "нет",
      "expected": "Сумма: 0\nНе числа: 1"
     }
    ]
   },
   {
    "q": "Настройка громкости ищется в трёх местах по порядку: у пользователя, у проекта, у системы. Берётся первое указанное значение. Если его нет нигде, используется 50. Учтите, что 0 — это указанное значение.\n\n\nВходные данные:\nТри строки: значения пользователя, проекта и системы. Каждое — целое число от 0 до 100 или «-», если не указано.\n\nВыходные данные:\nОдно число — итоговая громкость.",
    "lang": "csharp",
    "starter": "",
    "solution": "int? Read()\n{\n    string line = Console.ReadLine()!;\n    return line == \"-\" ? null : int.Parse(line);\n}\n\nint? user = Read();\nint? project = Read();\nint? system = Read();\nConsole.WriteLine(user ?? project ?? system ?? 50);",
    "method": "Цепочка ?? просматривает значения слева направо и останавливается на первом, которое не null. Ноль не равен null, поэтому он побеждает, как и требует условие. Проверка вида «если больше нуля» дала бы неверный ответ.",
    "tests": [
     {
      "input": "-\n30\n70",
      "expected": "30"
     },
     {
      "input": "0\n30\n70",
      "expected": "0"
     },
     {
      "input": "-\n-\n-",
      "expected": "50"
     }
    ]
   },
   {
    "q": "Проверьте регистрацию. Напишите метод Validate, который возвращает текст первой найденной ошибки или null, если всё в порядке. Проверки по порядку: логин не короче 3 символов («Короткий логин»), пароль не короче 8 символов («Короткий пароль»), пароль не совпадает с логином («Пароль равен логину»).\n\n\nВходные данные:\nВ первой строке — число заявок n (от 1 до 100). В следующих n строках — логин и пароль через пробел.\n\nВыходные данные:\nДля каждой заявки строка: «OK» или текст ошибки.",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    // вызовите Validate и выведите результат\n}\n\nstring? Validate(string login, string password)\n{\n    return null;\n}",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    Console.WriteLine(Validate(p[0], p[1]) ?? \"OK\");\n}\n\nstring? Validate(string login, string password)\n{\n    if (login.Length < 3) return \"Короткий логин\";\n    if (password.Length < 8) return \"Короткий пароль\";\n    if (password == login) return \"Пароль равен логину\";\n    return null;\n}",
    "method": "Здесь null означает «ошибки нет». Ошибки ввода — обычное дело, поэтому метод возвращает текст, а не останавливает программу. Каждая проверка сразу выходит из метода, вложенные if не нужны.",
    "tests": [
     {
      "input": "3\nян 12345678\nanna 123\nanna secret2027",
      "expected": "Короткий логин\nКороткий пароль\nOK"
     },
     {
      "input": "1\nsuperuser superuser",
      "expected": "Пароль равен логину"
     },
     {
      "input": "2\na b\nleo 87654321",
      "expected": "Короткий логин\nOK"
     }
    ]
   },
   {
    "q": "У сотрудника может не быть отдела, а у отдела может не быть телефона. Выведите телефон каждого сотрудника, используя цепочку ?. и ??.\n\n\nВходные данные:\nВ первой строке — число сотрудников n (от 1 до 100). В следующих n строках — имя, отдел и телефон отдела через пробел. Вместо отдела или телефона может стоять «-». Если отдела нет, телефона тоже нет.\n\nВыходные данные:\nДля каждого сотрудника строка «Имя: телефон» или «Имя: нет телефона».",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    Employee e = new Employee { Name = p[0] };\n    if (p[1] != \"-\")\n        e.Department = new Department { Title = p[1], Phone = p[2] == \"-\" ? null : p[2] };\n    // выведите телефон\n}\n\nclass Department\n{\n    public required string Title { get; init; }\n    public string? Phone { get; init; }\n}\n\nclass Employee\n{\n    public required string Name { get; init; }\n    public Department? Department { get; set; }\n}",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    Employee e = new Employee { Name = p[0] };\n    if (p[1] != \"-\")\n        e.Department = new Department { Title = p[1], Phone = p[2] == \"-\" ? null : p[2] };\n    Console.WriteLine($\"{e.Name}: {e.Department?.Phone ?? \"нет телефона\"}\");\n}\n\nclass Department\n{\n    public required string Title { get; init; }\n    public string? Phone { get; init; }\n}\n\nclass Employee\n{\n    public required string Name { get; init; }\n    public Department? Department { get; set; }\n}",
    "method": "Если отдела нет, выражение e.Department?.Phone сразу равно null. Если отдел есть, а телефона нет, результат тоже null. Оба случая закрывает один оператор ??.",
    "tests": [
     {
      "input": "3\nАнна Продажи 101\nОлег Склад -\nИя - -",
      "expected": "Анна: 101\nОлег: нет телефона\nИя: нет телефона"
     },
     {
      "input": "1\nЯн IT 007",
      "expected": "Ян: 007"
     },
     {
      "input": "2\nЕва - -\nАда HR 5",
      "expected": "Ева: нет телефона\nАда: 5"
     }
    ]
   },
   {
    "q": "Датчик иногда не присылает температуру. Заполните пропуски последним известным значением. Пропуски в самом начале заполнить нечем, они остаются. Затем посчитайте среднее всех известных после заполнения значений.\n\n\nВходные данные:\nОдна строка — показания через пробел (от 1 до 1000): целые числа от -50 до 50 или «-» вместо пропуска.\n\nВыходные данные:\nДве строки: показания после заполнения (пропуски снова обозначены «-») через пробел и среднее с одним знаком после точки. Если известных значений нет, вместо среднего — «нет данных».",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] parts = Console.ReadLine()!.Split(' ');\nint? last = null;\nint sum = 0, count = 0;\nList<string> result = [];\nforeach (string s in parts)\n{\n    if (s != \"-\") last = int.Parse(s);\n    if (last is int value)\n    {\n        sum += value;\n        count++;\n        result.Add(s == \"-\" ? $\"{value}\" : s);\n    }\n    else result.Add(\"-\");\n}\ndouble? average = count == 0 ? null : (double)sum / count;\nConsole.WriteLine(string.Join(\" \", result));\nConsole.WriteLine(average is double a ? $\"{a:F1}\" : \"нет данных\");",
    "method": "Переменная last типа int? помнит последнее показание, а null означает, что показаний ещё не было. Нулём это обозначить нельзя: 0 градусов — обычная температура. Среднее тоже может отсутствовать, поэтому его тип double?.",
    "tests": [
     {
      "input": "- 10 - 12 -",
      "expected": "- 10 10 12 12\n11.0"
     },
     {
      "input": "- -",
      "expected": "- -\nнет данных"
     },
     {
      "input": "0 - 5",
      "expected": "0 0 5\n1.7"
     }
    ]
   },
   {
    "q": "Отчёт строится долго, поэтому класс Report должен построить его только при первом обращении и запомнить. После команды change данные изменились, и готовый отчёт нужно забыть. Используйте ??=.\n\n\nВходные данные:\nВ первой строке — начальное число x (от 1 до 1000). Во второй — команды через пробел (от 1 до 100): show — показать отчёт, change — увеличить x на 1.\n\nВыходные данные:\nДля каждой команды show строка «Отчёт: x*x» с вычисленным числом. В последней строке — «Построений: k», сколько раз отчёт строился заново.",
    "lang": "csharp",
    "starter": "Report r = new Report(int.Parse(Console.ReadLine()!));\nforeach (string cmd in Console.ReadLine()!.Split(' '))\n{\n    if (cmd == \"show\") Console.WriteLine(r.Text);\n    else r.Change();\n}\nConsole.WriteLine($\"Построений: {r.Builds}\");\n\nclass Report(int x)\n{\n    private string? text;\n    public int Builds { get; private set; }\n    // свойство Text, методы Change и Build\n}",
    "solution": "Report r = new Report(int.Parse(Console.ReadLine()!));\nforeach (string cmd in Console.ReadLine()!.Split(' '))\n{\n    if (cmd == \"show\") Console.WriteLine(r.Text);\n    else r.Change();\n}\nConsole.WriteLine($\"Построений: {r.Builds}\");\n\nclass Report(int x)\n{\n    private string? text;\n    public int Builds { get; private set; }\n\n    public string Text => text ??= Build();\n\n    public void Change()\n    {\n        x++;\n        text = null;\n    }\n\n    private string Build()\n    {\n        Builds++;\n        return $\"Отчёт: {x * x}\";\n    }\n}",
    "method": "Оператор ??= вызывает Build, только когда text равен null. Change сбрасывает готовый текст, и следующее обращение построит отчёт заново. Если никто не просит отчёт, он не строится вовсе.",
    "tests": [
     {
      "input": "3\nshow show change show",
      "expected": "Отчёт: 9\nОтчёт: 9\nОтчёт: 16\nПостроений: 2"
     },
     {
      "input": "5\nchange change",
      "expected": "Построений: 0"
     },
     {
      "input": "1\nshow change change show show",
      "expected": "Отчёт: 1\nОтчёт: 9\nОтчёт: 9\nПостроений: 2"
     }
    ]
   },
   {
    "q": "Опишите класс Product: обязательное название (required, init), цена (init) и необязательная скидка в процентах типа int?. Добавьте вычисляемое свойство FinalPrice — цена со скидкой, дробная часть отбрасывается.\n\n\nВходные данные:\nВ первой строке — число товаров n (от 1 до 100). В следующих n строках — название, цена (от 1 до 100000) и скидка (от 0 до 99 или «-») через пробел.\n\nВыходные данные:\nДля каждого товара строка «Название: цена». Если скидка указана и не равна 0, строка имеет вид «Название: цена (скидка P%)». Цена — уже со скидкой.",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    Product item = new Product\n    {\n        Name = p[0],\n        Price = int.Parse(p[1]),\n        Discount = p[2] == \"-\" ? null : int.Parse(p[2])\n    };\n    string note = item.Discount > 0 ? $\" (скидка {item.Discount}%)\" : \"\";\n    Console.WriteLine($\"{item.Name}: {item.FinalPrice}{note}\");\n}\n\nclass Product\n{\n    public required string Name { get; init; }\n    public int Price { get; init; }\n    public int? Discount { get; init; }\n    public int FinalPrice => Price * (100 - (Discount ?? 0)) / 100;\n}",
    "method": "Сравнение Discount > 0 с null даёт false, поэтому оба случая без скидки попадают в одну ветку. В формуле нужны скобки вокруг Discount ?? 0: этот оператор слабее вычитания.",
    "tests": [
     {
      "input": "3\nчай 200 10\nсок 99 -\nмёд 500 0",
      "expected": "чай: 180 (скидка 10%)\nсок: 99\nмёд: 500"
     },
     {
      "input": "1\nмел 10 99",
      "expected": "мел: 0 (скидка 99%)"
     },
     {
      "input": "1\nстол 9999 50",
      "expected": "стол: 4999 (скидка 50%)"
     }
    ]
   },
   {
    "q": "Постройте связный список: каждый узел Node хранит число и ссылку Next на следующий узел, у последнего Next равен null. Добавьте все числа в конец, затем удалите первый узел с указанным числом. List и массив для хранения узлов не используйте.\n\n\nВходные данные:\nВ первой строке — целые числа через пробел (от 1 до 1000 чисел). Во второй — число, которое нужно удалить.\n\nВыходные данные:\nЧисла списка после удаления, соединённые знаками « -> », в конце всегда « -> null». Если список пуст, выведите «null».",
    "lang": "csharp",
    "starter": "Node? head = null, tail = null;\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    Node node = new Node { Value = int.Parse(s) };\n    // присоедините узел в конец\n}\nint target = int.Parse(Console.ReadLine()!);\n// удалите первый узел со значением target\nfor (Node? n = head; n != null; n = n.Next)\n    Console.Write($\"{n.Value} -> \");\nConsole.WriteLine(\"null\");\n\nclass Node\n{\n    public required int Value { get; init; }\n    public Node? Next { get; set; }\n}",
    "solution": "Node? head = null, tail = null;\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    Node node = new Node { Value = int.Parse(s) };\n    if (tail is null) head = node;\n    else tail.Next = node;\n    tail = node;\n}\nint target = int.Parse(Console.ReadLine()!);\nNode? prev = null, cur = head;\nwhile (cur != null && cur.Value != target)\n{\n    prev = cur;\n    cur = cur.Next;\n}\nif (cur != null)\n{\n    if (prev is null) head = cur.Next;\n    else prev.Next = cur.Next;\n}\nfor (Node? n = head; n != null; n = n.Next)\n    Console.Write($\"{n.Value} -> \");\nConsole.WriteLine(\"null\");\n\nclass Node\n{\n    public required int Value { get; init; }\n    public Node? Next { get; set; }\n}",
    "method": "null отмечает конец цепочки. Чтобы удалить узел, предыдущий узел связываем со следующим. Особый случай — удаление первого узла: предыдущего нет, и меняется сама голова списка. Если число не найдено, cur дойдёт до null, и удалять нечего.",
    "tests": [
     {
      "input": "1 2 3 2\n2",
      "expected": "1 -> 3 -> 2 -> null"
     },
     {
      "input": "7\n7",
      "expected": "null"
     },
     {
      "input": "4 5\n9",
      "expected": "4 -> 5 -> null"
     }
    ]
   },
   {
    "q": "В компании у каждого сотрудника есть начальник, кроме директора. Для каждого запроса выведите цепочку от сотрудника до директора.\n\n\nВходные данные:\nВ первой строке — число сотрудников n (от 1 до 1000). В следующих n строках — имя и имя начальника через пробел, у директора вместо начальника стоит «-». Начальник всегда описан раньше подчинённого. Затем число запросов m (от 1 до 100) и m строк с именами.\n\nВыходные данные:\nДля каждого запроса строка с именами через « > » от сотрудника до директора. Если сотрудника нет — «Не найден».",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nDictionary<string, Worker> staff = new();\n// создайте сотрудников и ответьте на запросы\n\nclass Worker\n{\n    public required string Name { get; init; }\n    public Worker? Boss { get; init; }\n}",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nDictionary<string, Worker> staff = new();\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    staff[p[0]] = new Worker { Name = p[0], Boss = staff.GetValueOrDefault(p[1]) };\n}\nint m = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < m; i++)\n{\n    Worker? w = staff.GetValueOrDefault(Console.ReadLine()!);\n    if (w is null)\n    {\n        Console.WriteLine(\"Не найден\");\n        continue;\n    }\n    List<string> chain = [];\n    while (w != null)\n    {\n        chain.Add(w.Name);\n        w = w.Boss;\n    }\n    Console.WriteLine(string.Join(\" > \", chain));\n}\n\nclass Worker\n{\n    public required string Name { get; init; }\n    public Worker? Boss { get; init; }\n}",
    "method": "Для классов GetValueOrDefault возвращает null, если ключа нет. Поэтому у директора с прочерком Boss сам станет null. Поднимаемся по ссылкам, пока начальник есть. Тип Worker? заставляет помнить о директоре и о ненайденном имени.",
    "tests": [
     {
      "input": "3\nАнна -\nОлег Анна\nИя Олег\n2\nИя\nАнна",
      "expected": "Ия > Олег > Анна\nАнна"
     },
     {
      "input": "1\nЯн -\n1\nЕва",
      "expected": "Не найден"
     },
     {
      "input": "4\nА -\nБ А\nВ А\nГ В\n2\nГ\nБ",
      "expected": "Г > В > А\nБ > А"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что произойдёт при обращении name.Length, если name равно null?",
    "o": [
     "Возникнет NullReferenceException",
     "Вернётся 0",
     "Вернётся null",
     "Программа не соберётся"
    ],
    "a": 0,
    "e": "Объекта нет, поэтому взять у него свойство невозможно. Компилятор лишь предупреждает об этом заранее."
   },
   {
    "q": "Чем пустая строка отличается от null?",
    "o": [
     "Пустая строка — объект с длиной 0",
     "Ничем, это одно и то же значение",
     "null — это строка из одних пробелов",
     "У пустой строки нельзя взять длину"
    ],
    "a": 0,
    "e": "У \"\" можно вызвать любой метод, а null — отсутствие объекта."
   },
   {
    "q": "int? a = 5, b = null. Чему равно a + b?",
    "o": [
     "5",
     "0",
     "Будет ошибка во время работы",
     "null"
    ],
    "a": 3,
    "e": "Если одна часть неизвестна, неизвестен и результат вычисления."
   },
   {
    "q": "Что даёт выражение a ?? b?",
    "o": [
     "true, если a и b равны",
     "b, если a не равно null",
     "a, если оно не null, иначе b",
     "Сумму a и b без учёта null"
    ],
    "a": 2,
    "e": "Оператор ?? подставляет запасное значение вместо null."
   },
   {
    "q": "Что вернёт user?.Name, если user равен null?",
    "o": [
     "Пустую строку",
     "null",
     "Слово «null»",
     "Ошибку во время работы"
    ],
    "a": 1,
    "e": "Оператор ?. останавливает обращение и возвращает null."
   },
   {
    "q": "Что делает знак ! в записи Console.ReadLine()!?",
    "o": [
     "Убирает предупреждение компилятора",
     "Проверяет строку и заменяет null на \"\"",
     "Останавливает программу при пустом вводе",
     "Ждёт, пока человек введёт текст"
    ],
    "a": 0,
    "e": "Во время работы знак ничего не делает, это лишь обещание программиста."
   },
   {
    "q": "Когда выполняется присваивание в x ??= 10?",
    "o": [
     "Только если x равен null",
     "Всегда",
     "Только если x равен 10",
     "Только если x равен нулю"
    ],
    "a": 0,
    "e": "Ноль — это уже значение, поэтому он не заменяется."
   },
   {
    "q": "Что означает тип string? в параметре метода?",
    "o": [
     "Здесь может прийти null, нужна проверка",
     "Метод принимает только пустые строки",
     "Строка будет проверена автоматически",
     "Параметр можно не использовать"
    ],
    "a": 0,
    "e": "Вопросительный знак предупреждает и читателя, и компилятор."
   },
   {
    "q": "Что делает слово required у свойства?",
    "o": [
     "Запрещает менять значение после создания",
     "Делает свойство видимым всем классам",
     "Проверяет, что строка не пустая",
     "Требует указать значение при создании"
    ],
    "a": 3,
    "e": "Без такого свойства в инициализаторе программа не соберётся. Менять значение запрещает init."
   },
   {
    "q": "Чему равно (a ?? 0) + 1, если a равно null?",
    "o": [
     "1",
     "null",
     "0",
     "Ошибка"
    ],
    "a": 0,
    "e": "В скобках получится 0, затем прибавится 1."
   }
  ]
 }
]);
