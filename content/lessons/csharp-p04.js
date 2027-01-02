addLessons("csharp", [
 {
  "id": "cs-3-5",
  "body": "## Зачем нужно наследование\nВ игре есть воин, маг и лучник. У всех есть имя, здоровье и метод получения урона. Если написать три отдельных класса, общий код повторится трижды, и ошибку придётся исправлять в трёх местах.\n\n**Наследование** позволяет вынести общее в один класс и построить на его основе другие. Исходный класс называют **базовым**, новый — **производным** или наследником. Базовый класс пишут после двоеточия:\n```csharp\nDog dog = new Dog();\ndog.Name = \"Рекс\";\ndog.Eat();  // Рекс ест\ndog.Bark(); // Рекс: гав!\n\nclass Animal\n{\n    public string Name = \"\";\n    public void Eat() => Console.WriteLine($\"{Name} ест\");\n}\n\nclass Dog : Animal\n{\n    public void Bark() => Console.WriteLine($\"{Name}: гав!\");\n}\n```\nСобака получила всё, что есть у животного, и добавила своё. Проверьте себя фразой «X — это Y»: собака — это животное, значит, наследование подходит. «Машина — это двигатель» звучит неверно: у машины **есть** двигатель, он должен быть её полем.\n\nУ класса в C# может быть только один базовый класс. Зато цепочка может быть длинной: `Puppy : Dog : Animal` — щенок умеет всё, что умеют собака и животное.\n\n### Кто что видит\nНаследник не видит `private` члены базового класса. Для «открыто только наследникам» есть третье слово — **protected**:\n- `private` — только сам класс;\n- `protected` — сам класс и его наследники;\n- `public` — все.\n\n## Конструкторы и base\nКонструкторы не наследуются. Если базовый класс требует параметры, наследник обязан их передать. Для этого служит слово **base**:\n```csharp\nStudent s = new Student(\"Анна\", \"Физика\");\nConsole.WriteLine($\"{s.Name}, {s.Faculty}\"); // Анна, Физика\n\nclass Person\n{\n    public string Name { get; }\n    public Person(string name)\n    {\n        Name = name;\n        Console.WriteLine(\"1. Создан человек\"); // 1. Создан человек\n    }\n}\n\nclass Student : Person\n{\n    public string Faculty { get; }\n    public Student(string name, string faculty) : base(name)\n    {\n        Faculty = faculty;\n        Console.WriteLine(\"2. Создан студент\"); // 2. Создан студент\n    }\n}\n```\nСначала всегда работает конструктор базового класса, потом свой: фундамент строят раньше стен. С первичным конструктором запись короче: `class Student(string name) : Person(name)`.\n\n## Полиморфизм: virtual и override\nВсе животные издают звуки, но разные. Базовый класс помечает метод словом **virtual**: «наследник может заменить». Наследник пишет свою версию со словом **override**:\n```csharp\nAnimal[] zoo = [new Cat(), new Dog(), new Animal()];\nforeach (Animal a in zoo)\n    Console.WriteLine(a.Sound());\n// мяу\n// гав\n// ...\n\nclass Animal\n{\n    public virtual string Sound() => \"...\";\n}\nclass Cat : Animal\n{\n    public override string Sound() => \"мяу\";\n}\nclass Dog : Animal\n{\n    public override string Sound() => \"гав\";\n}\n```\nЗдесь самое важное. Переменная `a` имеет тип `Animal`, но в ней лежит кот или собака. C# смотрит на **настоящий** объект и вызывает его версию метода. Это **полиморфизм** — «много форм»: одна строка кода работает с разными объектами.\n\nПольза огромная. Завтра появится корова — вы напишете один новый класс, а цикл менять не придётся. Без полиморфизма пришлось бы искать по программе все `if (kind == \"cat\")`.\n\n### Дополнить, а не заменить\nЧасто нужно добавить что-то к поведению базового класса. Его версию вызывают через `base.`:\n```csharp\nEmployee e = new Manager();\nConsole.WriteLine(e.Salary()); // 1500\n\nclass Employee\n{\n    public virtual int Salary() => 1000;\n}\nclass Manager : Employee\n{\n    public override int Salary() => base.Salary() + 500;\n}\n```\n\n> Если забыть override и просто написать метод с тем же именем, компилятор предупредит: метод «скрывает» базовый. Тогда через переменную базового типа вызовется старая версия. Видите предупреждение CS0114 — скорее всего, забыто слово override.\n\n## Абстрактные классы\nЧему равна площадь «просто фигуры»? Ответа нет, он есть только у круга или квадрата. Такой класс помечают словом **abstract**. Абстрактный метод не имеет тела: он требует, чтобы каждый наследник написал свой.\n```csharp\nShape[] shapes = [new Circle(1), new Box(2, 3)];\nforeach (Shape s in shapes) s.Print();\n// Круг: 3.14\n// Прямоугольник: 6.00\n\nabstract class Shape\n{\n    public abstract string Title { get; }\n    public abstract double Area();\n    public void Print() => Console.WriteLine($\"{Title}: {Area():F2}\");\n}\n\nclass Circle(double r) : Shape\n{\n    public override string Title => \"Круг\";\n    public override double Area() => Math.PI * r * r;\n}\n\nclass Box(double w, double h) : Shape\n{\n    public override string Title => \"Прямоугольник\";\n    public override double Area() => w * h;\n}\n```\nСоздать объект абстрактного класса нельзя:\n```csharp\nShape s = new Shape(); // ошибка компиляции: нельзя создать экземпляр абстрактного класса\n\nabstract class Shape\n{\n    public abstract double Area();\n}\n```\nЧем `abstract` отличается от `virtual`? У виртуального метода есть поведение по умолчанию, и менять его необязательно. У абстрактного поведения нет, и наследник обязан его написать.\n\nОбратите внимание на метод `Print`. Он написан один раз в базовом классе, но использует `Title` и `Area`, которых там ещё нет. Это частый приём: базовый класс задаёт порядок действий, наследники заполняют шаги.\n\n## sealed: запрет наследования\nСлово **sealed** («запечатан») запрещает наследоваться от класса. Так защищают код, который нельзя безопасно менять. Например, `string` запечатан.\n```csharp\nclass MyString : string { } // ошибка компиляции: от запечатанного типа string наследоваться нельзя\n```\nЗапечатать можно и один метод: `public sealed override string Sound()` — дальше по цепочке его уже не заменят. Многие команды помечают `sealed` все классы, которые не готовились для наследования.\n\n## Приведение типов: is и as\nПеременная базового типа видит только члены базового класса. Кота можно положить в `Animal` без всяких слов, но обратно — только явно, ведь там может оказаться и не кот.\n\nБезопасный способ — **is**. Он проверяет тип и сразу создаёт переменную:\n```csharp\nAnimal[] zoo = [new Cat(), new Fish()];\nforeach (Animal a in zoo)\n{\n    if (a is Cat cat) cat.Purr();      // мурр\n    else Console.WriteLine(\"не кот\");  // не кот\n}\n\nclass Animal { }\nclass Cat : Animal { public void Purr() => Console.WriteLine(\"мурр\"); }\nclass Fish : Animal { }\n```\nЕсть ещё два способа:\n- `a as Cat` — возвращает кота или null, если это не кот: `(a as Cat)?.Purr()`;\n- `(Cat)a` — приведение в скобках, при ошибке программа остановится с `InvalidCastException`.\n\nИспользуйте `(Cat)a`, только если уверены в типе. Проверка `is` верна и для наследников: щенок `is Animal` даст `true`. Если же нужен точный тип, сравнивают `a.GetType() == typeof(Cat)`.\n\n> Длинная цепочка if (a is Cat) … else if (a is Dog) … — повод задуматься. Обычно её лучше заменить виртуальным методом: пусть каждый объект сам знает, что делать.\n\n## object и ToString\nЕсли базовый класс не указан, им становится **object**. Поэтому у любого объекта в C# есть несколько методов. Самый полезный — `ToString()`: его вызывают `Console.WriteLine`, интерполяция строк и `string.Join`. По умолчанию он печатает имя типа, и это редко то, что нужно:\n```csharp\nConsole.WriteLine(new Point1(3, 4)); // Point1\nConsole.WriteLine(new Point2(3, 4)); // (3; 4)\n\nList<Point2> path = [new Point2(0, 0), new Point2(1, 5)];\nConsole.WriteLine(string.Join(\" \", path)); // (0; 0) (1; 5)\n\nclass Point1(int x, int y)\n{\n    public int Sum => x + y;\n}\nclass Point2(int x, int y)\n{\n    public override string ToString() => $\"({x}; {y})\";\n}\n```\nПереопределяйте `ToString` у своих классов: это сильно помогает искать ошибки.\n\n### Equals и GetHashCode\nЕщё два метода `object` отвечают за сравнение. Их переопределяют, чтобы словарь и `HashSet` считали равными объекты с одинаковым содержимым. Правило одно: меняете `Equals` — меняйте и `GetHashCode`.\n```csharp\nHashSet<City> set = [new City(\"Куляб\"), new City(\"Куляб\")];\nConsole.WriteLine(set.Count); // 1\n\nclass City(string name)\n{\n    public string Name { get; } = name;\n    public override bool Equals(object? obj) => obj is City c && c.Name == Name;\n    public override int GetHashCode() => Name.GetHashCode();\n}\n```\nЕсли полей несколько, хеш считают так: `HashCode.Combine(Name, Year)`.\n\n## Итоги\n- Наследник получает члены базового класса и добавляет свои, проверка — фраза «X — это Y».\n- `base(...)` передаёт параметры базовому конструктору, `base.Method()` вызывает базовую версию.\n- `virtual` разрешает замену, `override` заменяет, вызывается версия настоящего объекта.\n- `abstract` требует написать метод в наследнике, объект абстрактного класса создать нельзя.\n- `sealed` запрещает наследование или дальнейшую замену.\n- Тип проверяют через `is`, `as` возвращает null при неудаче.\n- Все классы происходят от `object`, переопределяйте `ToString`.",
  "tasks": [
   {
    "q": "Создайте базовый класс Animal с виртуальным методом Sound и наследников Cat («мяу»), Dog («гав») и Cow («му»). Для неизвестного животного метод базового класса возвращает «...».\n\n\nВходные данные:\nОдна строка — слова через пробел (от 1 до 100): cat, dog, cow или любое другое слово из латинских букв.\n\nВыходные данные:\nДля каждого слова отдельная строка со звуком животного.",
    "lang": "csharp",
    "starter": "foreach (string kind in Console.ReadLine()!.Split(' '))\n{\n    Animal a = kind switch\n    {\n        \"cat\" => new Cat(),\n        // добавьте dog и cow\n        _ => new Animal()\n    };\n    Console.WriteLine(a.Sound());\n}\n\nclass Animal\n{\n    public virtual string Sound() => \"...\";\n}\n\nclass Cat : Animal\n{\n    public override string Sound() => \"мяу\";\n}",
    "solution": "foreach (string kind in Console.ReadLine()!.Split(' '))\n{\n    Animal a = kind switch\n    {\n        \"cat\" => new Cat(),\n        \"dog\" => new Dog(),\n        \"cow\" => new Cow(),\n        _ => new Animal()\n    };\n    Console.WriteLine(a.Sound());\n}\n\nclass Animal\n{\n    public virtual string Sound() => \"...\";\n}\n\nclass Cat : Animal\n{\n    public override string Sound() => \"мяу\";\n}\n\nclass Dog : Animal\n{\n    public override string Sound() => \"гав\";\n}\n\nclass Cow : Animal\n{\n    public override string Sound() => \"му\";\n}",
    "method": "Переменная имеет тип Animal, но вызывается версия настоящего объекта. Слово override обязательно: без него через переменную базового типа вызвалась бы старая версия.",
    "tests": [
     {
      "input": "cat dog cow",
      "expected": "мяу\nгав\nму"
     },
     {
      "input": "fox",
      "expected": "..."
     },
     {
      "input": "dog cat dog",
      "expected": "гав\nмяу\nгав"
     }
    ]
   },
   {
    "q": "Класс Person хранит имя и возраст, его метод Describe возвращает «Имя, N лет». Наследник Student добавляет название вуза: его Describe вызывает базовую версию через base и дописывает «, студент: Вуз».\n\n\nВходные данные:\nДве строки: имя и возраст через пробел, затем название вуза (может содержать пробелы).\n\nВыходные данные:\nДве строки: описание обычного человека с этими данными и описание студента.",
    "lang": "csharp",
    "starter": "string[] p = Console.ReadLine()!.Split(' ');\nstring university = Console.ReadLine()!;\nPerson person = new Person(p[0], int.Parse(p[1]));\nPerson student = new Student(p[0], int.Parse(p[1]), university);\nConsole.WriteLine(person.Describe());\nConsole.WriteLine(student.Describe());\n\n// классы Person и Student",
    "solution": "string[] p = Console.ReadLine()!.Split(' ');\nstring university = Console.ReadLine()!;\nPerson person = new Person(p[0], int.Parse(p[1]));\nPerson student = new Student(p[0], int.Parse(p[1]), university);\nConsole.WriteLine(person.Describe());\nConsole.WriteLine(student.Describe());\n\nclass Person\n{\n    private string name;\n    private int age;\n\n    public Person(string name, int age)\n    {\n        this.name = name;\n        this.age = age;\n    }\n\n    public virtual string Describe() => $\"{name}, {age} лет\";\n}\n\nclass Student : Person\n{\n    private string university;\n\n    public Student(string name, int age, string university) : base(name, age)\n    {\n        this.university = university;\n    }\n\n    public override string Describe() => $\"{base.Describe()}, студент: {university}\";\n}",
    "method": "Имя и возраст закрыты, наследник передаёт их базовому конструктору и больше о них не заботится. base.Describe() берёт готовую часть строки: если её формат изменится, студент обновится сам.",
    "tests": [
     {
      "input": "Анна 20\nТНУ",
      "expected": "Анна, 20 лет\nАнна, 20 лет, студент: ТНУ"
     },
     {
      "input": "Ян 18\nПолитехнический институт",
      "expected": "Ян, 18 лет\nЯн, 18 лет, студент: Политехнический институт"
     },
     {
      "input": "Ия 35\nМГУ",
      "expected": "Ия, 35 лет\nИя, 35 лет, студент: МГУ"
     }
    ]
   },
   {
    "q": "Создайте абстрактный класс Shape с методом Area и наследников Circle, Rect и Triangle (прямоугольный треугольник, площадь — половина произведения катетов). Найдите общую площадь и самую большую фигуру.\n\n\nВходные данные:\nВ первой строке — число фигур n (от 1 до 100). В следующих n строках — фигура: «circle r», «rect a b» или «triangle a b», размеры — целые числа от 1 до 1000.\n\nВыходные данные:\nДве строки: «Всего: S» с двумя знаками после точки и «Больше всех: N», где N — номер фигуры с наибольшей площадью, считая с 1. Если таких несколько — первый номер.",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\ndouble total = 0, best = 0;\nint bestIndex = 0;\nfor (int i = 1; i <= n; i++)\n{\n    Shape shape = Read();\n    double area = shape.Area();\n    total += area;\n    if (area > best)\n    {\n        best = area;\n        bestIndex = i;\n    }\n}\nConsole.WriteLine($\"Всего: {total:F2}\");\nConsole.WriteLine($\"Больше всех: {bestIndex}\");\n\nShape Read()\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    int a = int.Parse(p[1]);\n    if (p[0] == \"circle\") return new Circle(a);\n    int b = int.Parse(p[2]);\n    return p[0] == \"rect\" ? new Rect(a, b) : new Triangle(a, b);\n}\n\nabstract class Shape\n{\n    public abstract double Area();\n}\n\nclass Circle(int r) : Shape\n{\n    public override double Area() => Math.PI * r * r;\n}\n\nclass Rect(int a, int b) : Shape\n{\n    public override double Area() => a * b;\n}\n\nclass Triangle(int a, int b) : Shape\n{\n    public override double Area() => a * b / 2.0;\n}",
    "method": "О виде фигуры знает только метод Read, остальная программа работает с Shape. Новая фигура потребует одного класса и одной строки в Read. В треугольнике делим на 2.0, чтобы не потерять половину.",
    "tests": [
     {
      "input": "3\ncircle 1\nrect 2 3\ntriangle 3 5",
      "expected": "Всего: 16.64\nБольше всех: 3"
     },
     {
      "input": "1\nrect 10 10",
      "expected": "Всего: 100.00\nБольше всех: 1"
     },
     {
      "input": "2\ntriangle 1 1\ntriangle 1 1",
      "expected": "Всего: 1.00\nБольше всех: 1"
     }
    ]
   },
   {
    "q": "Опишите класс Time с часами и минутами. Переопределите ToString, чтобы время печаталось в виде Ч:ММ, например 9:05. Выведите расписание уроков через string.Join.\n\n\nВходные данные:\nВ первой строке — начало первого урока: часы (от 0 до 23) и минуты (от 0 до 59) через пробел. Во второй — число уроков n (от 1 до 10). Урок вместе с переменой занимает 55 минут. Все уроки начинаются до полуночи.\n\nВыходные данные:\nОдна строка — время начала каждого урока через запятую с пробелом.",
    "lang": "csharp",
    "starter": "string[] p = Console.ReadLine()!.Split(' ');\nint start = int.Parse(p[0]) * 60 + int.Parse(p[1]);\nint n = int.Parse(Console.ReadLine()!);\nList<Time> lessons = [];\n// заполните список\nConsole.WriteLine(string.Join(\", \", lessons));\n\nclass Time(int minutes)\n{\n    // переопределите ToString\n}",
    "solution": "string[] p = Console.ReadLine()!.Split(' ');\nint start = int.Parse(p[0]) * 60 + int.Parse(p[1]);\nint n = int.Parse(Console.ReadLine()!);\nList<Time> lessons = [];\nfor (int i = 0; i < n; i++)\n    lessons.Add(new Time(start + i * 55));\nConsole.WriteLine(string.Join(\", \", lessons));\n\nclass Time(int minutes)\n{\n    public override string ToString()\n    {\n        int m = minutes % 60;\n        return $\"{minutes / 60}:{(m < 10 ? \"0\" : \"\")}{m}\";\n    }\n}",
    "method": "string.Join сам вызывает ToString у каждого элемента. Без переопределения он напечатал бы «Time, Time, Time». Внутри фигурных скобок интерполяции тернарную операцию берут в круглые скобки.",
    "tests": [
     {
      "input": "8 0\n3",
      "expected": "8:00, 8:55, 9:50"
     },
     {
      "input": "13 10\n1",
      "expected": "13:10"
     },
     {
      "input": "9 5\n2",
      "expected": "9:05, 10:00"
     }
    ]
   },
   {
    "q": "Рассчитайте зарплату. У класса Employee метод Pay возвращает оклад. Manager получает оклад и премию 20% от оклада (дробная часть отбрасывается). Seller получает оклад и 5% от продаж (дробная часть отбрасывается).\n\n\nВходные данные:\nВ первой строке — число сотрудников n (от 1 до 100). В следующих n строках — должность, имя и оклад (целое число до 1000000) через пробел. Должность: employee, manager или seller. У seller в конце строки ещё сумма продаж (целое число до 1000000).\n\nВыходные данные:\nДля каждого сотрудника строка «Имя: сумма», затем строка «Итого: сумма».",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nint total = 0;\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    int salary = int.Parse(p[2]);\n    Employee e = p[0] switch\n    {\n        \"manager\" => new Manager(p[1], salary),\n        \"seller\" => new Seller(p[1], salary, int.Parse(p[3])),\n        _ => new Employee(p[1], salary)\n    };\n    Console.WriteLine($\"{e.Name}: {e.Pay()}\");\n    total += e.Pay();\n}\nConsole.WriteLine($\"Итого: {total}\");\n\nclass Employee(string name, int salary)\n{\n    public string Name { get; } = name;\n    protected int Salary { get; } = salary;\n    public virtual int Pay() => Salary;\n}\n\nclass Manager(string name, int salary) : Employee(name, salary)\n{\n    public override int Pay() => base.Pay() + Salary * 20 / 100;\n}\n\nclass Seller(string name, int salary, int sales) : Employee(name, salary)\n{\n    public override int Pay() => base.Pay() + sales * 5 / 100;\n}",
    "method": "Оклад открыт только наследникам через protected. Каждый класс знает лишь свою надбавку, а основу берёт из base.Pay(). Общий расчёт не проверяет должность: нужную версию выбирает полиморфизм.",
    "tests": [
     {
      "input": "3\nemployee Анна 1000\nmanager Олег 2000\nseller Ия 800 5000",
      "expected": "Анна: 1000\nОлег: 2400\nИя: 1050\nИтого: 4450"
     },
     {
      "input": "1\nmanager Ян 99",
      "expected": "Ян: 118\nИтого: 118"
     },
     {
      "input": "2\nseller Ева 500 0\nseller Ада 500 19",
      "expected": "Ева: 500\nАда: 500\nИтого: 1000"
     }
    ]
   },
   {
    "q": "В списке List<object> лежат целые числа и строки. Используя is, посчитайте сумму чисел и общую длину строк.\n\n\nВходные данные:\nОдна строка — слова через пробел (от 1 до 1000). Целые числа (от -1000 до 1000) кладите в список как int, остальное — как string.\n\nВыходные данные:\nДве строки: «Сумма: S» и «Длина: L».",
    "lang": "csharp",
    "starter": "List<object> items = [];\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    if (int.TryParse(s, out int x)) items.Add(x);\n    else items.Add(s);\n}\n// обойдите items и проверьте тип каждого элемента",
    "solution": "List<object> items = [];\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    if (int.TryParse(s, out int x)) items.Add(x);\n    else items.Add(s);\n}\nint sum = 0, length = 0;\nforeach (object item in items)\n{\n    if (item is int number) sum += number;\n    else if (item is string text) length += text.Length;\n}\nConsole.WriteLine($\"Сумма: {sum}\");\nConsole.WriteLine($\"Длина: {length}\");",
    "method": "Всё в C# происходит от object, поэтому в список помещаются разные типы. is проверяет настоящий тип и сразу даёт переменную. В реальном коде такой список — исключение: если тип известен, нужен обычный List<int> или List<string>.",
    "tests": [
     {
      "input": "5 кот 10 дом",
      "expected": "Сумма: 15\nДлина: 6"
     },
     {
      "input": "-3 3",
      "expected": "Сумма: 0\nДлина: 0"
     },
     {
      "input": "один",
      "expected": "Сумма: 0\nДлина: 4"
     }
    ]
   },
   {
    "q": "Счёт Account не даёт уйти в минус. Наследник CreditAccount разрешает минус до указанного лимита, а наследник ChildAccount не даёт снять больше 100 за один раз. Правило проверяет виртуальный метод CanWithdraw, а метод Withdraw написан один раз в базовом классе.\n\n\nВходные данные:\nВ первой строке — вид счёта: «normal», «child» или «credit L», где L — лимит (от 1 до 10000). Во второй — начальный баланс (от 0 до 10000). В третьей — суммы снятия через пробел (от 1 до 100 чисел, от 1 до 10000).\n\nВыходные данные:\nДля каждой суммы строка: «OK, баланс B» или «Отказ».",
    "lang": "csharp",
    "starter": "string[] kind = Console.ReadLine()!.Split(' ');\nint balance = int.Parse(Console.ReadLine()!);\nAccount acc = kind[0] switch\n{\n    \"credit\" => new CreditAccount(balance, int.Parse(kind[1])),\n    \"child\" => new ChildAccount(balance),\n    _ => new Account(balance)\n};\nforeach (string s in Console.ReadLine()!.Split(' '))\n    Console.WriteLine(acc.Withdraw(int.Parse(s)) ? $\"OK, баланс {acc.Balance}\" : \"Отказ\");\n\nclass Account(int balance)\n{\n    public int Balance { get; private set; } = balance;\n    // CanWithdraw и Withdraw\n}",
    "solution": "string[] kind = Console.ReadLine()!.Split(' ');\nint balance = int.Parse(Console.ReadLine()!);\nAccount acc = kind[0] switch\n{\n    \"credit\" => new CreditAccount(balance, int.Parse(kind[1])),\n    \"child\" => new ChildAccount(balance),\n    _ => new Account(balance)\n};\nforeach (string s in Console.ReadLine()!.Split(' '))\n    Console.WriteLine(acc.Withdraw(int.Parse(s)) ? $\"OK, баланс {acc.Balance}\" : \"Отказ\");\n\nclass Account(int balance)\n{\n    public int Balance { get; private set; } = balance;\n\n    protected virtual bool CanWithdraw(int sum) => sum <= Balance;\n\n    public bool Withdraw(int sum)\n    {\n        if (!CanWithdraw(sum)) return false;\n        Balance -= sum;\n        return true;\n    }\n}\n\nclass CreditAccount(int balance, int limit) : Account(balance)\n{\n    protected override bool CanWithdraw(int sum) => Balance - sum >= -limit;\n}\n\nclass ChildAccount(int balance) : Account(balance)\n{\n    protected override bool CanWithdraw(int sum) => sum <= 100 && base.CanWithdraw(sum);\n}",
    "method": "Базовый класс задаёт порядок: проверить, потом снять. Наследники меняют только правило проверки и не могут испортить баланс, ведь его set закрыт. Детский счёт не отменяет общее правило, а дополняет его через base.",
    "tests": [
     {
      "input": "normal\n100\n60 60 40",
      "expected": "OK, баланс 40\nОтказ\nOK, баланс 0"
     },
     {
      "input": "credit 50\n100\n120 30 1",
      "expected": "OK, баланс -20\nOK, баланс -50\nОтказ"
     },
     {
      "input": "child\n150\n101 100 100 50",
      "expected": "Отказ\nOK, баланс 50\nОтказ\nOK, баланс 0"
     }
    ]
   },
   {
    "q": "Один и тот же отчёт нужно печатать в разных форматах. Абстрактный класс Report имеет готовый метод Print, который выводит начало, каждую строку данных и конец. Наследники TextReport, HtmlReport и CsvReport решают, как выглядит каждая часть.\n\n\nВходные данные:\nВ первой строке — формат: text, html или csv. Во второй — число записей n (от 1 до 100). В следующих n строках — название (одно слово) и количество (целое число) через пробел.\n\nВыходные данные:\nДля text: строка «Отчёт», затем «- название: количество» для каждой записи. Для html: строка «<ul>», затем «<li>название — количество</li>» для каждой записи, затем «</ul>». Для csv: строка «name;count», затем «название;количество» для каждой записи.",
    "lang": "csharp",
    "starter": "string format = Console.ReadLine()!;\nint n = int.Parse(Console.ReadLine()!);\nList<(string name, int count)> rows = [];\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    rows.Add((p[0], int.Parse(p[1])));\n}\n// создайте отчёт нужного вида и вызовите Print(rows)\n\nabstract class Report\n{\n    protected abstract string Header { get; }\n    protected virtual string? Footer => null;\n    protected abstract string Row(string name, int count);\n\n    public void Print(List<(string name, int count)> rows)\n    {\n        // начало, строки, конец (если он есть)\n    }\n}",
    "solution": "string format = Console.ReadLine()!;\nint n = int.Parse(Console.ReadLine()!);\nList<(string name, int count)> rows = [];\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    rows.Add((p[0], int.Parse(p[1])));\n}\nReport report = format switch\n{\n    \"html\" => new HtmlReport(),\n    \"csv\" => new CsvReport(),\n    _ => new TextReport()\n};\nreport.Print(rows);\n\nabstract class Report\n{\n    protected abstract string Header { get; }\n    protected virtual string? Footer => null;\n    protected abstract string Row(string name, int count);\n\n    public void Print(List<(string name, int count)> rows)\n    {\n        Console.WriteLine(Header);\n        foreach (var (name, count) in rows)\n            Console.WriteLine(Row(name, count));\n        if (Footer != null) Console.WriteLine(Footer);\n    }\n}\n\nclass TextReport : Report\n{\n    protected override string Header => \"Отчёт\";\n    protected override string Row(string name, int count) => $\"- {name}: {count}\";\n}\n\nclass HtmlReport : Report\n{\n    protected override string Header => \"<ul>\";\n    protected override string? Footer => \"</ul>\";\n    protected override string Row(string name, int count) => $\"<li>{name} — {count}</li>\";\n}\n\nclass CsvReport : Report\n{\n    protected override string Header => \"name;count\";\n    protected override string Row(string name, int count) => $\"{name};{count}\";\n}",
    "method": "Порядок печати описан один раз, наследники дают только части. Конец нужен не всем, поэтому он виртуальный и по умолчанию null, а начало и строка абстрактные: забыть их не позволит компилятор. Такой приём называют «шаблонный метод».",
    "tests": [
     {
      "input": "text\n2\nчай 5\nсок 3",
      "expected": "Отчёт\n- чай: 5\n- сок: 3"
     },
     {
      "input": "html\n1\nмел 10",
      "expected": "<ul>\n<li>мел — 10</li>\n</ul>"
     },
     {
      "input": "csv\n2\na 1\nb 2",
      "expected": "name;count\na;1\nb;2"
     }
    ]
   },
   {
    "q": "Переопределите Equals и GetHashCode у класса Contact: контакты равны, если совпадают телефоны, имя не важно. Затем с помощью HashSet<Contact> уберите повторы из телефонной книги, оставив первую запись с каждым номером.\n\n\nВходные данные:\nВ первой строке — число контактов n (от 1 до 10000). В следующих n строках — имя и телефон через пробел.\n\nВыходные данные:\nОставшиеся контакты в исходном порядке, по одному в строке, в виде «Имя (телефон)».",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nHashSet<Contact> seen = [];\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    Contact c = new Contact(p[0], p[1]);\n    if (seen.Add(c)) Console.WriteLine(c);\n}\n\nclass Contact(string name, string phone)\n{\n    public string Phone { get; } = phone;\n    // ToString, Equals, GetHashCode\n}",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nHashSet<Contact> seen = [];\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    Contact c = new Contact(p[0], p[1]);\n    if (seen.Add(c)) Console.WriteLine(c);\n}\n\nclass Contact(string name, string phone)\n{\n    public string Phone { get; } = phone;\n    public override string ToString() => $\"{name} ({Phone})\";\n    public override bool Equals(object? obj) => obj is Contact c && c.Phone == Phone;\n    public override int GetHashCode() => Phone.GetHashCode();\n}",
    "method": "Множество сначала сравнивает хеши, потом вызывает Equals. Хеш обязан строиться из тех же данных, что и сравнение: если забыть GetHashCode, равные контакты попадут в разные места, и повторы останутся.",
    "tests": [
     {
      "input": "3\nАнна 101\nОлег 202\nАня 101",
      "expected": "Анна (101)\nОлег (202)"
     },
     {
      "input": "1\nИя 5",
      "expected": "Ия (5)"
     },
     {
      "input": "4\nА 1\nА 2\nБ 2\nВ 1",
      "expected": "А (1)\nА (2)"
     }
    ]
   },
   {
    "q": "Вычислите выражение в префиксной записи: знак стоит перед двумя своими частями. Например, «+ 2 * 3 4» — это 2 + 3 * 4. Постройте дерево из объектов: абстрактный класс Node, наследники Number и Operation. Метод Eval вычисляет значение, ToString возвращает обычную запись, где каждая операция взята в скобки.\n\n\nВходные данные:\nОдна строка — части выражения через пробел: целые числа от 0 до 100 и знаки +, -, * (от 1 до 100 частей). Запись всегда правильная, результат помещается в int.\n\nВыходные данные:\nДве строки: обычная запись и значение.",
    "lang": "csharp",
    "starter": "string[] tokens = Console.ReadLine()!.Split(' ');\nint pos = 0;\nNode root = Parse();\nConsole.WriteLine(root);\nConsole.WriteLine(root.Eval());\n\nNode Parse()\n{\n    string t = tokens[pos++];\n    // число — вернуть Number, знак — разобрать левую и правую части\n    return new Number(0);\n}\n\nabstract class Node\n{\n    public abstract int Eval();\n}\n\nclass Number(int value) : Node\n{\n    public override int Eval() => value;\n    public override string ToString() => $\"{value}\";\n}",
    "solution": "string[] tokens = Console.ReadLine()!.Split(' ');\nint pos = 0;\nNode root = Parse();\nConsole.WriteLine(root);\nConsole.WriteLine(root.Eval());\n\nNode Parse()\n{\n    string t = tokens[pos++];\n    if (int.TryParse(t, out int value)) return new Number(value);\n    Node left = Parse();\n    Node right = Parse();\n    return new Operation(t, left, right);\n}\n\nabstract class Node\n{\n    public abstract int Eval();\n}\n\nclass Number(int value) : Node\n{\n    public override int Eval() => value;\n    public override string ToString() => $\"{value}\";\n}\n\nclass Operation(string sign, Node left, Node right) : Node\n{\n    public override int Eval() => sign switch\n    {\n        \"+\" => left.Eval() + right.Eval(),\n        \"-\" => left.Eval() - right.Eval(),\n        _ => left.Eval() * right.Eval()\n    };\n\n    public override string ToString() => $\"({left} {sign} {right})\";\n}",
    "method": "Операция хранит две части типа Node и не знает, число там или другая операция: вызов Eval сам найдёт нужную версию. Parse рекурсивно читает ровно одно выражение и сдвигает pos. Так же устроены настоящие калькуляторы и компиляторы.",
    "tests": [
     {
      "input": "+ 2 * 3 4",
      "expected": "(2 + (3 * 4))\n14"
     },
     {
      "input": "7",
      "expected": "7\n7"
     },
     {
      "input": "- * 2 5 - 3 8",
      "expected": "((2 * 5) - (3 - 8))\n15"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Какая фраза подсказывает, что наследование подходит?",
    "o": [
     "«У X есть Y»",
     "«X использует Y»",
     "«X — это Y»",
     "«X похож на Y»"
    ],
    "a": 2,
    "e": "Собака — это животное. Если же у машины есть двигатель, он должен быть её полем."
   },
   {
    "q": "Сколько базовых классов может быть у класса в C#?",
    "o": [
     "Один",
     "Два",
     "Сколько угодно",
     "Ни одного, если он sealed"
    ],
    "a": 0,
    "e": "Множественного наследования классов в C# нет, но цепочка может быть длинной."
   },
   {
    "q": "Чей конструктор сработает первым при new Student(...), если Student : Person?",
    "o": [
     "Student",
     "Person",
     "Оба одновременно",
     "Только Student"
    ],
    "a": 1,
    "e": "Сначала создаётся базовая часть объекта, затем часть наследника."
   },
   {
    "q": "Animal a = new Dog(); Метод Sound виртуальный и переопределён в Dog. Что вызовет a.Sound()?",
    "o": [
     "Версию Animal: таков тип переменной",
     "Обе версии по очереди",
     "Версию Dog: таков настоящий объект",
     "Ошибку компиляции"
    ],
    "a": 2,
    "e": "Для виртуальных методов важен тип объекта, а не тип переменной."
   },
   {
    "q": "Чем abstract метод отличается от virtual?",
    "o": [
     "Его нельзя переопределить в наследнике",
     "Он работает быстрее виртуального",
     "У него нет тела, и наследник обязан его написать",
     "Он виден только внутри базового класса"
    ],
    "a": 2,
    "e": "У виртуального метода есть поведение по умолчанию, у абстрактного его нет."
   },
   {
    "q": "Кому доступен член с модификатором protected?",
    "o": [
     "Только самому классу",
     "Всем классам программы",
     "Классу и его наследникам",
     "Только объектам того же файла"
    ],
    "a": 2,
    "e": "protected — промежуточный вариант между private и public."
   },
   {
    "q": "Что вернёт a as Cat, если в a лежит собака?",
    "o": [
     "false",
     "null",
     "Новый объект Cat",
     "InvalidCastException"
    ],
    "a": 1,
    "e": "as не останавливает программу, а сообщает о неудаче через null. Ошибку вызвало бы (Cat)a."
   },
   {
    "q": "Что напечатает Console.WriteLine для объекта, у которого ToString не переопределён?",
    "o": [
     "Значения всех полей",
     "Имя типа",
     "Пустую строку",
     "Адрес в памяти"
    ],
    "a": 1,
    "e": "Версия из object возвращает имя типа, поэтому её часто заменяют."
   },
   {
    "q": "Что запрещает слово sealed перед классом?",
    "o": [
     "Создавать объекты класса",
     "Менять поля объектов",
     "Вызывать методы снаружи",
     "Наследоваться от класса"
    ],
    "a": 3,
    "e": "Запечатанный класс, например string, нельзя сделать базовым."
   },
   {
    "q": "Что нужно переопределить вместе с Equals, чтобы HashSet работал верно?",
    "o": [
     "ToString",
     "GetHashCode",
     "GetType",
     "CompareTo"
    ],
    "a": 1,
    "e": "Множество ищет элемент по хешу, равные объекты обязаны иметь равный хеш."
   }
  ]
 },
 {
  "id": "cs-3-6",
  "body": "## Что такое интерфейс\nРозетка в стене — это договор. Ей неважно, что вы включите: лампу, чайник или зарядку. Важно одно: у прибора есть подходящая вилка. Прибору тоже всё равно, откуда идёт ток.\n\n**Интерфейс** в C# — такой же договор. Он перечисляет, что объект **умеет делать**, но не говорит, как именно. Класс, который подписал договор, обязан выполнить каждый пункт:\n```csharp\nIPlayable[] items = [new Song(\"Гимн\"), new Video()];\nforeach (IPlayable item in items)\n    item.Play();\n// Играет песня: Гимн\n// Показываю видео\n\ninterface IPlayable\n{\n    void Play();\n}\n\nclass Song(string title) : IPlayable\n{\n    public void Play() => Console.WriteLine($\"Играет песня: {title}\");\n}\n\nclass Video : IPlayable\n{\n    public void Play() => Console.WriteLine(\"Показываю видео\");\n}\n```\nПравила простые:\n- имя интерфейса по традиции начинается с буквы `I`: `IPlayable`, `IStorage`;\n- члены интерфейса открыты, слово `public` в нём не пишут;\n- в классе эти методы должны быть `public`, слово `override` не нужно;\n- объект интерфейса создать нельзя, но переменная такого типа хранит любой подходящий объект.\n\nЕсли класс пропустит хотя бы один метод, программа не соберётся:\n```csharp\nclass Radio : IPlayable { } // ошибка компиляции: не реализован метод Play\n\ninterface IPlayable { void Play(); }\n```\nВ интерфейсе бывают и свойства: запись `string Name { get; }` требует, чтобы у класса было свойство, которое можно прочитать.\n\n### Интерфейс или абстрактный класс\nОба задают требования, но по-разному:\n- абстрактный класс отвечает на вопрос «**кто** это»: он хранит поля, общий код и может быть только один;\n- интерфейс отвечает на вопрос «**что** умеет»: он не хранит данных, зато их может быть сколько угодно.\n\nУтка и самолёт летают, но общего предка у них нет. Здесь нужен интерфейс `IFlying`, а не базовый класс.\n\n## Несколько интерфейсов\nКласс может наследоваться от одного класса и подписать много договоров. Их перечисляют через запятую, базовый класс идёт первым:\n```csharp\nAnimal[] zoo = [new Duck(), new Fish()];\nforeach (Animal a in zoo)\n{\n    if (a is ISwimming s) Console.WriteLine(s.Swim());\n    if (a is IFlying f) Console.WriteLine(f.Fly());\n}\n// утка плывёт\n// утка летит\n// рыба плывёт\n\ninterface ISwimming { string Swim(); }\ninterface IFlying { string Fly(); }\nclass Animal { }\n\nclass Duck : Animal, ISwimming, IFlying\n{\n    public string Swim() => \"утка плывёт\";\n    public string Fly() => \"утка летит\";\n}\nclass Fish : Animal, ISwimming\n{\n    public string Swim() => \"рыба плывёт\";\n}\n```\nПроверка `is` работает и с интерфейсами: «умеет ли этот объект летать?».\n\nДелайте интерфейсы маленькими. Если в `IAnimal` поместить и `Swim`, и `Fly`, рыбе придётся писать бессмысленный метод полёта. Два интерфейса по одному методу лучше одного на десять.\n\n## Сравнение: IComparable\nКак `Sort()` узнаёт порядок? Числа и строки он сравнивать умеет, а ваш класс `Student` — нет. Класс может подписать договор `IComparable<Student>` с единственным методом `CompareTo`. Он возвращает число:\n- меньше нуля — этот объект идёт раньше другого;\n- ноль — порядок одинаковый;\n- больше нуля — этот объект идёт позже.\n\n```csharp\nList<Student> list = [new(\"Олег\", 70), new(\"Анна\", 95), new(\"Ия\", 70)];\nlist.Sort();\nConsole.WriteLine(string.Join(\", \", list)); // Анна 95, Ия 70, Олег 70\n\nclass Student(string name, int score) : IComparable<Student>\n{\n    public string Name { get; } = name;\n    public int Score { get; } = score;\n\n    public int CompareTo(Student? other)\n    {\n        if (other is null) return 1;\n        int byScore = other.Score.CompareTo(Score); // по убыванию\n        return byScore != 0 ? byScore : Name.CompareTo(other.Name);\n    }\n\n    public override string ToString() => $\"{Name} {Score}\";\n}\n```\nНе считайте порядок вручную: у чисел и строк уже есть свой `CompareTo`. Для убывания меняют местами участников: `other.Score.CompareTo(Score)`. Если баллы равны, сравниваем имена.\n\n### Другой порядок: IComparer\n`IComparable` задаёт один, главный порядок. А если сегодня нужно сортировать по цене, завтра по названию? Тогда порядок выносят в отдельный класс с интерфейсом `IComparer<T>` и передают его в `Sort`:\n```csharp\nList<Product> items = [new(\"сок\", 90), new(\"чай\", 50), new(\"мёд\", 300)];\nitems.Sort(new ByPrice());\nforeach (Product p in items) Console.Write($\"{p.Name} \"); // чай сок мёд\nConsole.WriteLine();\nitems.Sort(new ByName());\nforeach (Product p in items) Console.Write($\"{p.Name} \"); // мёд сок чай\nConsole.WriteLine();\n\nclass Product(string name, int price)\n{\n    public string Name { get; } = name;\n    public int Price { get; } = price;\n}\nclass ByPrice : IComparer<Product>\n{\n    public int Compare(Product? a, Product? b) => a!.Price.CompareTo(b!.Price);\n}\nclass ByName : IComparer<Product>\n{\n    public int Compare(Product? a, Product? b) => a!.Name.CompareTo(b!.Name);\n}\n```\nЗдесь знак `!` уместен: мы знаем, что в списке нет null.\n\n> Метод Sort у списка не обещает сохранить порядок равных элементов. Если порядок важен, добавьте второе сравнение, например по имени или номеру.\n\n## Перебор: IEnumerable\nЦикл `foreach` работает со всем, что выполняет договор `IEnumerable<T>`: «у меня можно взять элементы по одному». Его подписали массивы, списки, словари и множества. Поэтому метод с параметром `IEnumerable<int>` примет любую из этих коллекций:\n```csharp\nConsole.WriteLine(Sum([1, 2, 3]));                   // 6\nConsole.WriteLine(Sum(new HashSet<int> { 5, 5, 7 })); // 12\n\nint Sum(IEnumerable<int> numbers)\n{\n    int total = 0;\n    foreach (int n in numbers) total += n;\n    return total;\n}\n```\nСвой класс тоже можно сделать перебираемым. Если внутри лежит список, просто отдаём его **перечислитель** — объект, который ходит по элементам:\n```csharp\nusing System.Collections;\n\nTeam team = new Team();\nteam.Add(\"Анна\");\nteam.Add(\"Олег\");\nforeach (string name in team)\n    Console.Write($\"{name} \"); // Анна Олег\nConsole.WriteLine();\n\nclass Team : IEnumerable<string>\n{\n    private List<string> members = [];\n    public void Add(string name) => members.Add(name);\n\n    public IEnumerator<string> GetEnumerator() => members.GetEnumerator();\n    IEnumerator IEnumerable.GetEnumerator() => GetEnumerator();\n}\n```\nВторой метод нужен для старой версии интерфейса без `<T>`, которая появилась раньше обобщённых типов. Строка всегда одинаковая, а `using System.Collections;` ставят в начало файла. Список остаётся закрытым: перебирать команду можно, а очистить снаружи нельзя.\n\nЗапись `IEnumerable.GetEnumerator` с именем интерфейса перед методом — **явная реализация**. Такой метод виден только через переменную типа интерфейса. Она помогает, когда два интерфейса требуют методы с одинаковыми именами.\n\n## Реализация по умолчанию\nМетод интерфейса может иметь тело. Класс вправе его не писать и получить готовое поведение:\n```csharp\nILog log = new ConsoleLog();\nlog.Write(\"старт\");    // старт\nlog.Error(\"нет сети\"); // [ошибка] нет сети\n\ninterface ILog\n{\n    void Write(string text);\n    void Error(string text) => Write($\"[ошибка] {text}\");\n}\nclass ConsoleLog : ILog\n{\n    public void Write(string text) => Console.WriteLine(text);\n}\n```\nТак в уже существующий интерфейс добавляют методы, не ломая чужие классы. Тонкость: метод по умолчанию виден только через тип интерфейса. Если бы переменная была объявлена как `ConsoleLog log`, вызов `log.Error` не собрался бы.\n\n## Композиция\n**Композиция** — это когда объект собирают из других объектов: «у X есть Y». Попробуем через наследование описать героев с разным оружием: `SwordWarrior`, `BowWarrior`, `SwordElf`, `BowElf`… Каждый новый вид оружия умножает число классов. А ещё герой не сможет сменить меч на лук во время игры.\n\nВынесем оружие в отдельный объект:\n```csharp\nHero hero = new Hero(\"Рустам\", new Sword());\nhero.Attack(); // Рустам: удар мечом, урон 10\nhero.Weapon = new Bow();\nhero.Attack(); // Рустам: выстрел из лука, урон 7\n\ninterface IWeapon\n{\n    string Use();\n}\nclass Sword : IWeapon { public string Use() => \"удар мечом, урон 10\"; }\nclass Bow : IWeapon { public string Use() => \"выстрел из лука, урон 7\"; }\n\nclass Hero(string name, IWeapon weapon)\n{\n    public IWeapon Weapon { get; set; } = weapon;\n    public void Attack() => Console.WriteLine($\"{name}: {Weapon.Use()}\");\n}\n```\nОтсюда известный совет: **предпочитайте композицию наследованию**. Наследование берите, когда действительно верно «X — это Y», а базовый класс готов к этому.\n\n## Зависимость от интерфейса\nМагазин отправляет покупателю сообщение. Если внутри магазина написать `new EmailSender()`, он навсегда привязан к почте. Проверить его без настоящей отправки писем тоже не получится. Пусть магазин требует не конкретный класс, а договор, и получает его снаружи, через конструктор:\n```csharp\nShop shop = new Shop(new SmsSender());\nshop.Buy(\"чай\"); // SMS: Вы купили чай\n\nFakeSender fake = new FakeSender();\nnew Shop(fake).Buy(\"сок\");\nConsole.WriteLine(fake.Messages.Count); // 1\n\ninterface ISender { void Send(string text); }\n\nclass SmsSender : ISender\n{\n    public void Send(string text) => Console.WriteLine($\"SMS: {text}\");\n}\nclass FakeSender : ISender\n{\n    public List<string> Messages { get; } = [];\n    public void Send(string text) => Messages.Add(text);\n}\nclass Shop(ISender sender)\n{\n    public void Buy(string product) => sender.Send($\"Вы купили {product}\");\n}\n```\n`FakeSender` — заглушка для проверки: она никуда не отправляет, а только запоминает. Этот приём называется **внедрение зависимостей**, на нём построены все большие приложения .NET. Мы вернёмся к нему в отдельном уроке.\n\n> Не создавайте интерфейс для каждого класса на всякий случай. Он нужен, когда реализаций несколько или когда класс нужно подменить при проверке.\n\n## Итоги\n- Интерфейс — договор: что объект умеет, без указания как.\n- Класс наследует один класс, но выполняет сколько угодно интерфейсов.\n- `IComparable<T>` задаёт главный порядок сортировки, `IComparer<T>` — дополнительный.\n- `IEnumerable<T>` позволяет перебирать объект через `foreach`.\n- Метод интерфейса может иметь тело — реализацию по умолчанию.\n- Композиция гибче наследования: части можно менять на ходу.\n- Требуйте в конструкторе интерфейс, а не конкретный класс.",
  "tasks": [
   {
    "q": "Создайте интерфейс ISender с методом Format(string text), который возвращает готовое сообщение, и три класса. EmailSender: «Письмо: текст». SmsSender: «SMS: текст», но текст обрезается до 10 символов. PushSender: «Уведомление: ТЕКСТ» большими буквами.\n\n\nВходные данные:\nВ первой строке — текст (от 1 до 200 символов). Во второй — каналы через пробел (от 1 до 100): email, sms или push.\n\nВыходные данные:\nДля каждого канала отдельная строка с готовым сообщением.",
    "lang": "csharp",
    "starter": "string text = Console.ReadLine()!;\nforeach (string kind in Console.ReadLine()!.Split(' '))\n{\n    ISender sender = kind switch\n    {\n        \"email\" => new EmailSender(),\n        \"sms\" => new SmsSender(),\n        _ => new PushSender()\n    };\n    Console.WriteLine(sender.Format(text));\n}\n\ninterface ISender\n{\n    string Format(string text);\n}\n\n// три класса",
    "solution": "string text = Console.ReadLine()!;\nforeach (string kind in Console.ReadLine()!.Split(' '))\n{\n    ISender sender = kind switch\n    {\n        \"email\" => new EmailSender(),\n        \"sms\" => new SmsSender(),\n        _ => new PushSender()\n    };\n    Console.WriteLine(sender.Format(text));\n}\n\ninterface ISender\n{\n    string Format(string text);\n}\n\nclass EmailSender : ISender\n{\n    public string Format(string text) => $\"Письмо: {text}\";\n}\n\nclass SmsSender : ISender\n{\n    public string Format(string text) =>\n        $\"SMS: {(text.Length > 10 ? text.Substring(0, 10) : text)}\";\n}\n\nclass PushSender : ISender\n{\n    public string Format(string text) => $\"Уведомление: {text.ToUpper()}\";\n}",
    "method": "Цикл работает с договором ISender и не знает, какой класс ему достался. Методы в классах обязаны быть public, а override не пишут. В SMS проверяем длину: Substring на коротком тексте остановил бы программу.",
    "tests": [
     {
      "input": "Заказ готов к выдаче\nemail sms push",
      "expected": "Письмо: Заказ готов к выдаче\nSMS: Заказ гото\nУведомление: ЗАКАЗ ГОТОВ К ВЫДАЧЕ"
     },
     {
      "input": "Привет\nsms",
      "expected": "SMS: Привет"
     },
     {
      "input": "код 1234\npush push",
      "expected": "Уведомление: КОД 1234\nУведомление: КОД 1234"
     }
    ]
   },
   {
    "q": "Опишите интерфейсы IWalking, ISwimming и IFlying (методы без тела можно не добавлять) и классы Duck (ходит, плавает, летает), Fish (плавает), Dog (ходит, плавает), Sparrow (ходит, летает). По названию животного выведите, что оно умеет, проверяя интерфейсы через is.\n\n\nВходные данные:\nОдна строка — слова через пробел (от 1 до 100): duck, fish, dog, sparrow.\n\nВыходные данные:\nДля каждого животного строка «название: умения», умения через запятую с пробелом в порядке «ходит», «плавает», «летает».",
    "lang": "csharp",
    "starter": "foreach (string name in Console.ReadLine()!.Split(' '))\n{\n    object animal = name switch\n    {\n        \"duck\" => new Duck(),\n        \"fish\" => new Fish(),\n        \"dog\" => new Dog(),\n        _ => new Sparrow()\n    };\n    List<string> skills = [];\n    // проверьте интерфейсы\n    Console.WriteLine($\"{name}: {string.Join(\", \", skills)}\");\n}\n\ninterface IWalking { }\n// остальные интерфейсы и классы",
    "solution": "foreach (string name in Console.ReadLine()!.Split(' '))\n{\n    object animal = name switch\n    {\n        \"duck\" => new Duck(),\n        \"fish\" => new Fish(),\n        \"dog\" => new Dog(),\n        _ => new Sparrow()\n    };\n    List<string> skills = [];\n    if (animal is IWalking) skills.Add(\"ходит\");\n    if (animal is ISwimming) skills.Add(\"плавает\");\n    if (animal is IFlying) skills.Add(\"летает\");\n    Console.WriteLine($\"{name}: {string.Join(\", \", skills)}\");\n}\n\ninterface IWalking { }\ninterface ISwimming { }\ninterface IFlying { }\n\nclass Duck : IWalking, ISwimming, IFlying { }\nclass Fish : ISwimming { }\nclass Dog : IWalking, ISwimming { }\nclass Sparrow : IWalking, IFlying { }",
    "method": "Умения независимы, и через наследование их не выразить: утка должна быть наследником и «летающих», и «плавающих». Интерфейсы свободно сочетаются. Условия идут подряд без else, потому что умений может быть несколько.",
    "tests": [
     {
      "input": "duck fish",
      "expected": "duck: ходит, плавает, летает\nfish: плавает"
     },
     {
      "input": "dog",
      "expected": "dog: ходит, плавает"
     },
     {
      "input": "sparrow dog sparrow",
      "expected": "sparrow: ходит, летает\ndog: ходит, плавает\nsparrow: ходит, летает"
     }
    ]
   },
   {
    "q": "Реализуйте IComparable<Version> у класса Version с тремя числами: сравниваются сначала первые числа, при равенстве вторые, затем третьи. Отсортируйте версии по возрастанию.\n\n\nВходные данные:\nОдна строка — версии вида «a.b.c» через пробел (от 1 до 1000), числа от 0 до 10000.\n\nВыходные данные:\nОдна строка — версии по возрастанию через пробел.",
    "lang": "csharp",
    "starter": "List<Version> list = [];\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    string[] p = s.Split('.');\n    list.Add(new Version(int.Parse(p[0]), int.Parse(p[1]), int.Parse(p[2])));\n}\nlist.Sort();\nConsole.WriteLine(string.Join(\" \", list));\n\nclass Version(int major, int minor, int patch) : IComparable<Version>\n{\n    public int Major { get; } = major;\n    public int Minor { get; } = minor;\n    public int Patch { get; } = patch;\n    // CompareTo и ToString\n}",
    "solution": "List<Version> list = [];\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    string[] p = s.Split('.');\n    list.Add(new Version(int.Parse(p[0]), int.Parse(p[1]), int.Parse(p[2])));\n}\nlist.Sort();\nConsole.WriteLine(string.Join(\" \", list));\n\nclass Version(int major, int minor, int patch) : IComparable<Version>\n{\n    public int Major { get; } = major;\n    public int Minor { get; } = minor;\n    public int Patch { get; } = patch;\n\n    public int CompareTo(Version? other)\n    {\n        if (other is null) return 1;\n        int c = Major.CompareTo(other.Major);\n        if (c == 0) c = Minor.CompareTo(other.Minor);\n        if (c == 0) c = Patch.CompareTo(other.Patch);\n        return c;\n    }\n\n    public override string ToString() => $\"{Major}.{Minor}.{Patch}\";\n}",
    "method": "Каждое следующее сравнение нужно, только если предыдущее дало 0. Сортировать версии как строки нельзя: строка «1.10.0» идёт раньше «1.9.0», а версия 1.10 новее.",
    "tests": [
     {
      "input": "1.10.0 1.9.0 1.9.5",
      "expected": "1.9.0 1.9.5 1.10.0"
     },
     {
      "input": "2.0.0",
      "expected": "2.0.0"
     },
     {
      "input": "3.1.2 0.5.9 3.1.1 3.0.9",
      "expected": "0.5.9 3.0.9 3.1.1 3.1.2"
     }
    ]
   },
   {
    "q": "Отсортируйте товары в порядке, который выбрал пользователь. Напишите три класса с интерфейсом IComparer<Product>: по названию (по алфавиту), по цене (по возрастанию) и по рейтингу (по убыванию). При равной цене или рейтинге сравнивайте названия.\n\n\nВходные данные:\nВ первой строке — порядок: name, price или rating. Во второй — число товаров n (от 1 до 1000). В следующих n строках — название (маленькие буквы, не повторяются), цена и рейтинг (целые числа от 0 до 100000) через пробел.\n\nВыходные данные:\nОдна строка — названия товаров в нужном порядке через пробел.",
    "lang": "csharp",
    "starter": "",
    "solution": "string order = Console.ReadLine()!;\nint n = int.Parse(Console.ReadLine()!);\nList<Product> items = [];\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    items.Add(new Product(p[0], int.Parse(p[1]), int.Parse(p[2])));\n}\nIComparer<Product> comparer = order switch\n{\n    \"price\" => new ByPrice(),\n    \"rating\" => new ByRating(),\n    _ => new ByName()\n};\nitems.Sort(comparer);\nConsole.WriteLine(string.Join(\" \", items));\n\nclass Product(string name, int price, int rating)\n{\n    public string Name { get; } = name;\n    public int Price { get; } = price;\n    public int Rating { get; } = rating;\n    public override string ToString() => Name;\n}\n\nclass ByName : IComparer<Product>\n{\n    public int Compare(Product? a, Product? b) => a!.Name.CompareTo(b!.Name);\n}\n\nclass ByPrice : IComparer<Product>\n{\n    public int Compare(Product? a, Product? b)\n    {\n        int c = a!.Price.CompareTo(b!.Price);\n        return c != 0 ? c : a.Name.CompareTo(b.Name);\n    }\n}\n\nclass ByRating : IComparer<Product>\n{\n    public int Compare(Product? a, Product? b)\n    {\n        int c = b!.Rating.CompareTo(a!.Rating);\n        return c != 0 ? c : a.Name.CompareTo(b.Name);\n    }\n}",
    "method": "Главного порядка у товара нет, поэтому каждый порядок — отдельный класс, а Product о них не знает. Для убывания сравниваем b с a. Второе сравнение по названию делает ответ однозначным, ведь Sort не сохраняет порядок равных.",
    "tests": [
     {
      "input": "price\n3\nсок 90 5\nчай 50 5\nмёд 90 9",
      "expected": "чай мёд сок"
     },
     {
      "input": "rating\n3\nсок 90 5\nчай 50 5\nмёд 90 9",
      "expected": "мёд сок чай"
     },
     {
      "input": "name\n2\nюла 1 1\nарбуз 2 2",
      "expected": "арбуз юла"
     }
    ]
   },
   {
    "q": "Сделайте класс Playlist перебираемым: реализуйте IEnumerable<string>. Метод Add добавляет песню, но не принимает повторы и возвращает для них false. Список песен снаружи не виден.\n\n\nВходные данные:\nВ первой строке — число песен n (от 1 до 1000). В следующих n строках — названия, могут содержать пробелы.\n\nВыходные данные:\nДля каждого повтора строка «Уже есть: название». Затем с помощью foreach по объекту Playlist — строки «номер. название», нумерация с 1.",
    "lang": "csharp",
    "starter": "using System.Collections;\n\nPlaylist list = new Playlist();\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string song = Console.ReadLine()!;\n    if (!list.Add(song)) Console.WriteLine($\"Уже есть: {song}\");\n}\nint number = 1;\nforeach (string song in list)\n    Console.WriteLine($\"{number++}. {song}\");\n\nclass Playlist : IEnumerable<string>\n{\n    private List<string> songs = [];\n    // Add и два метода GetEnumerator\n}",
    "solution": "using System.Collections;\n\nPlaylist list = new Playlist();\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string song = Console.ReadLine()!;\n    if (!list.Add(song)) Console.WriteLine($\"Уже есть: {song}\");\n}\nint number = 1;\nforeach (string song in list)\n    Console.WriteLine($\"{number++}. {song}\");\n\nclass Playlist : IEnumerable<string>\n{\n    private List<string> songs = [];\n\n    public bool Add(string song)\n    {\n        if (songs.Contains(song)) return false;\n        songs.Add(song);\n        return true;\n    }\n\n    public IEnumerator<string> GetEnumerator() => songs.GetEnumerator();\n    IEnumerator IEnumerable.GetEnumerator() => GetEnumerator();\n}",
    "method": "foreach требует от объекта перечислитель, и мы отдаём готовый перечислитель списка. Сам список закрыт, поэтому добавить повтор в обход метода Add нельзя. Второй GetEnumerator нужен для старого интерфейса без <T>.",
    "tests": [
     {
      "input": "3\nУтро\nДорога домой\nУтро",
      "expected": "Уже есть: Утро\n1. Утро\n2. Дорога домой"
     },
     {
      "input": "1\nГимн",
      "expected": "1. Гимн"
     },
     {
      "input": "4\nА\nА\nА\nБ",
      "expected": "Уже есть: А\nУже есть: А\n1. А\n2. Б"
     }
    ]
   },
   {
    "q": "В интерфейсе ILog есть метод Write и методы с реализацией по умолчанию: Info пишет «[INFO] текст», Error пишет «[ERROR] текст» через Write. Класс PlainLog реализует только Write. Класс LoudLog дополнительно пишет свою версию Error: «!!! ТЕКСТ !!!» большими буквами.\n\n\nВходные данные:\nВ первой строке — вид журнала: plain или loud. Во второй — число сообщений n (от 1 до 100). В следующих n строках — сообщения вида «info текст» или «error текст», текст — одно слово.\n\nВыходные данные:\nДля каждого сообщения одна строка в нужном виде.",
    "lang": "csharp",
    "starter": "ILog log = Console.ReadLine()! == \"loud\" ? new LoudLog() : new PlainLog();\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    if (p[0] == \"error\") log.Error(p[1]);\n    else log.Info(p[1]);\n}\n\ninterface ILog\n{\n    void Write(string text);\n    // Info и Error с телом\n}",
    "solution": "ILog log = Console.ReadLine()! == \"loud\" ? new LoudLog() : new PlainLog();\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    if (p[0] == \"error\") log.Error(p[1]);\n    else log.Info(p[1]);\n}\n\ninterface ILog\n{\n    void Write(string text);\n    void Info(string text) => Write($\"[INFO] {text}\");\n    void Error(string text) => Write($\"[ERROR] {text}\");\n}\n\nclass PlainLog : ILog\n{\n    public void Write(string text) => Console.WriteLine(text);\n}\n\nclass LoudLog : ILog\n{\n    public void Write(string text) => Console.WriteLine(text);\n    public void Error(string text) => Write($\"!!! {text.ToUpper()} !!!\");\n}",
    "method": "PlainLog получил Info и Error бесплатно. LoudLog заменил только то, что хотел изменить. Переменная обязана иметь тип ILog: через тип PlainLog методы по умолчанию не видны.",
    "tests": [
     {
      "input": "plain\n2\ninfo старт\nerror сбой",
      "expected": "[INFO] старт\n[ERROR] сбой"
     },
     {
      "input": "loud\n2\ninfo старт\nerror сбой",
      "expected": "[INFO] старт\n!!! СБОЙ !!!"
     },
     {
      "input": "loud\n1\nerror диск",
      "expected": "!!! ДИСК !!!"
     }
    ]
   },
   {
    "q": "Герой хранит оружие как часть — объект с интерфейсом IWeapon. Урон: меч (sword) всегда 10; лук (bow) 7; кинжал (dagger) 4, но каждый третий удар этим кинжалом наносит 12. По команде take герой берёт новый предмет. Сначала у героя в руках кулаки (fists) с уроном 1.\n\n\nВходные данные:\nВ первой строке — число команд n (от 1 до 1000). В следующих n строках — «hit» или «take оружие», где оружие — sword, bow или dagger.\n\nВыходные данные:\nДля каждой команды hit строка «оружие: урон». В последней строке — «Всего: S».",
    "lang": "csharp",
    "starter": "Hero hero = new Hero();\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    // выполните команду\n}\nConsole.WriteLine($\"Всего: {hero.Total}\");\n\ninterface IWeapon\n{\n    string Name { get; }\n    int Hit();\n}\n\nclass Hero\n{\n    public IWeapon Weapon { get; set; } = new SimpleWeapon(\"fists\", 1);\n    public int Total { get; private set; }\n    // метод Attack\n}\n\nclass SimpleWeapon(string name, int damage) : IWeapon\n{\n    public string Name => name;\n    public int Hit() => damage;\n}",
    "solution": "Hero hero = new Hero();\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    if (p[0] == \"hit\") hero.Attack();\n    else hero.Weapon = p[1] switch\n    {\n        \"sword\" => new SimpleWeapon(\"sword\", 10),\n        \"bow\" => new SimpleWeapon(\"bow\", 7),\n        _ => new Dagger()\n    };\n}\nConsole.WriteLine($\"Всего: {hero.Total}\");\n\ninterface IWeapon\n{\n    string Name { get; }\n    int Hit();\n}\n\nclass Hero\n{\n    public IWeapon Weapon { get; set; } = new SimpleWeapon(\"fists\", 1);\n    public int Total { get; private set; }\n\n    public void Attack()\n    {\n        int damage = Weapon.Hit();\n        Total += damage;\n        Console.WriteLine($\"{Weapon.Name}: {damage}\");\n    }\n}\n\nclass SimpleWeapon(string name, int damage) : IWeapon\n{\n    public string Name => name;\n    public int Hit() => damage;\n}\n\nclass Dagger : IWeapon\n{\n    private int count;\n    public string Name => \"dagger\";\n\n    public int Hit()\n    {\n        count++;\n        return count % 3 == 0 ? 12 : 4;\n    }\n}",
    "method": "Это композиция: герой не наследуется от оружия, а держит его в свойстве и может сменить на ходу. Кинжал сам считает свои удары, герою об этом знать не нужно. Новый кинжал начинает счёт заново, потому что это новый объект.",
    "tests": [
     {
      "input": "4\nhit\ntake sword\nhit\nhit",
      "expected": "fists: 1\nsword: 10\nsword: 10\nВсего: 21"
     },
     {
      "input": "6\ntake dagger\nhit\nhit\nhit\ntake dagger\nhit",
      "expected": "dagger: 4\ndagger: 4\ndagger: 12\ndagger: 4\nВсего: 24"
     },
     {
      "input": "1\ntake bow",
      "expected": "Всего: 0"
     }
    ]
   },
   {
    "q": "Программа приветствует по времени суток. Класс Greeter не должен сам узнавать время: он получает его через интерфейс IClock в конструкторе. Реализуйте FixedClock, который всегда показывает заданный час. Приветствия: с 5 до 11 — «Доброе утро», с 12 до 17 — «Добрый день», с 18 до 22 — «Добрый вечер», иначе «Доброй ночи».\n\n\nВходные данные:\nВ первой строке — имя. Во второй — часы через пробел (от 1 до 24 целых чисел от 0 до 23).\n\nВыходные данные:\nДля каждого часа строка «Приветствие, Имя!».",
    "lang": "csharp",
    "starter": "string name = Console.ReadLine()!;\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    Greeter greeter = new Greeter(new FixedClock(int.Parse(s)));\n    Console.WriteLine(greeter.Greet(name));\n}\n\ninterface IClock\n{\n    int Hour { get; }\n}\n\n// классы FixedClock и Greeter",
    "solution": "string name = Console.ReadLine()!;\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    Greeter greeter = new Greeter(new FixedClock(int.Parse(s)));\n    Console.WriteLine(greeter.Greet(name));\n}\n\ninterface IClock\n{\n    int Hour { get; }\n}\n\nclass FixedClock(int hour) : IClock\n{\n    public int Hour => hour;\n}\n\nclass Greeter(IClock clock)\n{\n    public string Greet(string name)\n    {\n        int h = clock.Hour;\n        string hello = h < 5 ? \"Доброй ночи\"\n            : h < 12 ? \"Доброе утро\"\n            : h < 18 ? \"Добрый день\"\n            : h < 23 ? \"Добрый вечер\"\n            : \"Доброй ночи\";\n        return $\"{hello}, {name}!\";\n    }\n}",
    "method": "Если бы Greeter сам смотрел на часы компьютера, проверить вечернее приветствие можно было бы только вечером. Интерфейс позволяет подставить любое время. В настоящей программе в конструктор передадут другой класс, который показывает реальный час.",
    "tests": [
     {
      "input": "Анна\n8 13 20 2",
      "expected": "Доброе утро, Анна!\nДобрый день, Анна!\nДобрый вечер, Анна!\nДоброй ночи, Анна!"
     },
     {
      "input": "Олег\n23",
      "expected": "Доброй ночи, Олег!"
     },
     {
      "input": "Ия\n5 12 18",
      "expected": "Доброе утро, Ия!\nДобрый день, Ия!\nДобрый вечер, Ия!"
     }
    ]
   },
   {
    "q": "Сделайте редактор с отменой действий. Каждая команда — объект с интерфейсом ICommand: метод Execute принимает текст и возвращает новый, Undo возвращает текст к прежнему виду. AddCommand дописывает слово в конец, CutCommand удаляет последние k символов (если символов меньше, удаляет все).\n\n\nВходные данные:\nВ первой строке — число действий n (от 1 до 1000). В следующих n строках: «add слово», «cut k» (k от 1 до 1000) или «undo» — отменить последнее неотменённое действие. Если отменять нечего, undo ничего не делает.\n\nВыходные данные:\nОдна строка — итоговый текст в квадратных скобках.",
    "lang": "csharp",
    "starter": "string text = \"\";\nList<ICommand> history = [];\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    // undo: взять последнюю команду из history\n    // иначе: создать команду, выполнить и запомнить\n}\nConsole.WriteLine($\"[{text}]\");\n\ninterface ICommand\n{\n    string Execute(string text);\n    string Undo(string text);\n}",
    "solution": "string text = \"\";\nList<ICommand> history = [];\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    if (p[0] == \"undo\")\n    {\n        if (history.Count == 0) continue;\n        text = history[^1].Undo(text);\n        history.RemoveAt(history.Count - 1);\n        continue;\n    }\n    ICommand command = p[0] == \"add\" ? new AddCommand(p[1]) : new CutCommand(int.Parse(p[1]));\n    text = command.Execute(text);\n    history.Add(command);\n}\nConsole.WriteLine($\"[{text}]\");\n\ninterface ICommand\n{\n    string Execute(string text);\n    string Undo(string text);\n}\n\nclass AddCommand(string word) : ICommand\n{\n    public string Execute(string text) => text + word;\n    public string Undo(string text) => text.Substring(0, text.Length - word.Length);\n}\n\nclass CutCommand(int count) : ICommand\n{\n    private string removed = \"\";\n\n    public string Execute(string text)\n    {\n        int start = Math.Max(0, text.Length - count);\n        removed = text.Substring(start);\n        return text.Substring(0, start);\n    }\n\n    public string Undo(string text) => text + removed;\n}",
    "method": "Команда помнит всё, что нужно для отмены: AddCommand знает слово, CutCommand хранит вырезанный кусок. Редактор не различает виды команд, он лишь ведёт список и берёт последнюю. Так отмена устроена во многих программах.",
    "tests": [
     {
      "input": "4\nadd кот\nadd пёс\ncut 2\nundo",
      "expected": "[котпёс]"
     },
     {
      "input": "5\nadd abc\ncut 10\nundo\nundo\nundo",
      "expected": "[]"
     },
     {
      "input": "3\nadd hello\ncut 1\nadd p",
      "expected": "[hellp]"
     }
    ]
   },
   {
    "q": "Чтение из хранилища медленное, поэтому его результат стоит запоминать. Напишите класс CachedStorage с интерфейсом IStorage, который получает другое хранилище в конструкторе, обращается к нему только за новыми ключами, а повторные ответы берёт из своего словаря.\n\n\nВходные данные:\nОдна строка — ключи через пробел (от 1 до 1000 слов).\n\nВыходные данные:\nДля каждого ключа строка со значением (его возвращает SlowStorage), затем строка «Медленных чтений: k».",
    "lang": "csharp",
    "starter": "SlowStorage slow = new SlowStorage();\nIStorage storage = new CachedStorage(slow);\nforeach (string key in Console.ReadLine()!.Split(' '))\n    Console.WriteLine(storage.Get(key));\nConsole.WriteLine($\"Медленных чтений: {slow.Reads}\");\n\ninterface IStorage\n{\n    string Get(string key);\n}\n\nclass SlowStorage : IStorage\n{\n    public int Reads { get; private set; }\n\n    public string Get(string key)\n    {\n        Reads++;\n        return $\"{key}#{key.Length}\";\n    }\n}\n\n// класс CachedStorage",
    "solution": "SlowStorage slow = new SlowStorage();\nIStorage storage = new CachedStorage(slow);\nforeach (string key in Console.ReadLine()!.Split(' '))\n    Console.WriteLine(storage.Get(key));\nConsole.WriteLine($\"Медленных чтений: {slow.Reads}\");\n\ninterface IStorage\n{\n    string Get(string key);\n}\n\nclass SlowStorage : IStorage\n{\n    public int Reads { get; private set; }\n\n    public string Get(string key)\n    {\n        Reads++;\n        return $\"{key}#{key.Length}\";\n    }\n}\n\nclass CachedStorage(IStorage inner) : IStorage\n{\n    private Dictionary<string, string> cache = new();\n\n    public string Get(string key)\n    {\n        if (!cache.ContainsKey(key))\n            cache[key] = inner.Get(key);\n        return cache[key];\n    }\n}",
    "method": "CachedStorage выполняет тот же договор, что и хранилище внутри него, поэтому остальная программа не заметит подмены. Обёртка добавляет поведение, не меняя ни строчки в SlowStorage. Этот приём называют «декоратор».",
    "tests": [
     {
      "input": "ab c ab ab",
      "expected": "ab#2\nc#1\nab#2\nab#2\nМедленных чтений: 2"
     },
     {
      "input": "x",
      "expected": "x#1\nМедленных чтений: 1"
     },
     {
      "input": "код код код",
      "expected": "код#3\nкод#3\nкод#3\nМедленных чтений: 1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что описывает интерфейс?",
    "o": [
     "Как объект хранит свои данные",
     "Что объект умеет делать",
     "Сколько объектов можно создать",
     "В каком файле лежит класс"
    ],
    "a": 1,
    "e": "Интерфейс — договор: список умений без указания, как они устроены."
   },
   {
    "q": "Сколько интерфейсов может реализовать один класс?",
    "o": [
     "Только один",
     "Сколько угодно",
     "Не больше двух",
     "Ни одного, если есть базовый класс"
    ],
    "a": 1,
    "e": "Базовый класс один, а интерфейсы перечисляют через запятую без ограничений."
   },
   {
    "q": "Класс указал интерфейс, но не написал один из его методов без тела. Что будет?",
    "o": [
     "Метод вернёт значение по умолчанию",
     "Программа не соберётся",
     "Вызов метода будет пропущен",
     "Программа упадёт при вызове"
    ],
    "a": 1,
    "e": "Компилятор проверяет, что выполнены все пункты договора."
   },
   {
    "q": "Что должен вернуть a.CompareTo(b), если a идёт раньше b?",
    "o": [
     "Отрицательное число",
     "Ноль",
     "true",
     "Положительное число"
    ],
    "a": 0,
    "e": "Меньше нуля — раньше, ноль — одинаково, больше нуля — позже."
   },
   {
    "q": "Когда нужен IComparer<T>, а не IComparable<T>?",
    "o": [
     "Когда сортируют только числа",
     "Когда в списке мало элементов",
     "Когда класс помечен словом sealed",
     "Когда порядков сортировки несколько"
    ],
    "a": 3,
    "e": "Каждый порядок выносят в отдельный класс и передают в Sort."
   },
   {
    "q": "Какой интерфейс позволяет перебирать объект через foreach?",
    "o": [
     "IEnumerable<T>",
     "IComparable<T>",
     "IDisposable",
     "IComparer<T>"
    ],
    "a": 0,
    "e": "Он требует метод GetEnumerator, который отдаёт элементы по одному."
   },
   {
    "q": "Класс ConsoleLog не пишет метод Error, а в интерфейсе ILog у него есть тело. Как вызвать Error?",
    "o": [
     "Через переменную типа ConsoleLog",
     "Через имя интерфейса: ILog.Error()",
     "Через переменную типа ILog",
     "Никак, нужно переписать метод"
    ],
    "a": 2,
    "e": "Реализация по умолчанию видна только через тип интерфейса."
   },
   {
    "q": "Что такое композиция?",
    "o": [
     "Наследование от двух классов сразу",
     "Сборка объекта из других объектов",
     "Сортировка объектов по нескольким полям",
     "Объединение двух интерфейсов в один"
    ],
    "a": 1,
    "e": "Отношение «у X есть Y»: часть хранится в поле или свойстве и её можно заменить."
   },
   {
    "q": "Почему в конструктор Shop передают ISender, а не создают EmailSender внутри?",
    "o": [
     "Интерфейсы работают быстрее классов",
     "Внутри класса нельзя писать new",
     "Отправителя можно заменить или подставить заглушку",
     "Так магазин занимает меньше памяти"
    ],
    "a": 2,
    "e": "Магазин зависит от договора, а не от конкретного способа отправки."
   },
   {
    "q": "Чем интерфейс отличается от абстрактного класса?",
    "o": [
     "Интерфейс не хранит поля объекта",
     "Интерфейс можно создать через new",
     "Интерфейс обязан быть только один",
     "Интерфейс нельзя проверить через is"
    ],
    "a": 0,
    "e": "Данные и общее состояние хранит класс, а интерфейс описывает только умения."
   }
  ]
 },
 {
  "id": "cs-3-7",
  "body": "## Что такое исключение\nПрограмма просит число, а человек вводит «абв». Файл удалили, сеть пропала, ключа нет в словаре. Метод не может выполнить свою работу и должен об этом сообщить. В C# для этого есть **исключения**.\n\nИсключение — это объект с описанием ошибки. Его «бросают», и обычный ход программы сразу прерывается. Исключение летит вверх: из метода в тот, который его вызвал, и дальше, пока кто-нибудь его не поймает. Если не поймал никто, программа останавливается и печатает текст ошибки:\n```csharp\nConsole.WriteLine(\"Начало\"); // Начало\nint n = int.Parse(\"абв\");    // остановка: System.FormatException\nConsole.WriteLine(\"Конец\");  // эта строка не выполнится\n```\nВместе с ошибкой печатается **стек вызовов** — список методов, через которые она прошла. Читайте его сверху: первая строка с вашим методом показывает, где всё случилось.\n\n## try и catch\nОпасный код помещают в блок `try`, а обработку — в `catch`:\n```csharp\ntry\n{\n    int n = int.Parse(\"абв\");\n    Console.WriteLine($\"Число {n}\"); // пропускается\n}\ncatch (FormatException)\n{\n    Console.WriteLine(\"Это не число\"); // Это не число\n}\nConsole.WriteLine(\"Работаем дальше\"); // Работаем дальше\n```\nКак только возникла ошибка, остаток `try` пропускается и выполняется `catch`. Если ошибки не было, `catch` не выполняется вовсе. В обоих случаях программа продолжает работу после блока.\n\nЧтобы узнать подробности, исключению дают имя. Свойство `Message` хранит описание:\n```csharp\ntry\n{\n    Check(-5);\n}\ncatch (ArgumentException ex)\n{\n    Console.WriteLine($\"Ошибка: {ex.Message}\"); // Ошибка: возраст меньше нуля\n}\n\nvoid Check(int age)\n{\n    if (age < 0) throw new ArgumentException(\"возраст меньше нуля\");\n}\n```\n\n### Несколько catch\nРазные ошибки обрабатывают по-разному. Блоки проверяются сверху вниз, срабатывает **первый подходящий**:\n```csharp\nDivide(\"10\", \"0\");   // делить на ноль нельзя\nDivide(\"10\", \"x\");   // нужны числа\nDivide(\"10\", \"4\");   // 2\n\nvoid Divide(string a, string b)\n{\n    try\n    {\n        Console.WriteLine(int.Parse(a) / int.Parse(b));\n    }\n    catch (DivideByZeroException)\n    {\n        Console.WriteLine(\"делить на ноль нельзя\");\n    }\n    catch (FormatException)\n    {\n        Console.WriteLine(\"нужны числа\");\n    }\n}\n```\n\n## Типы исключений\nВсе исключения — классы, наследники `Exception`. Самые частые:\n- `FormatException` — строку не удалось разобрать, например `int.Parse(\"абв\")`;\n- `OverflowException` — число не помещается в тип;\n- `DivideByZeroException` — целое деление на ноль;\n- `NullReferenceException` — обращение к null;\n- `IndexOutOfRangeException` — неверный индекс массива;\n- `ArgumentException` и его наследники `ArgumentNullException`, `ArgumentOutOfRangeException` — метод получил плохой аргумент;\n- `KeyNotFoundException` — в словаре нет ключа;\n- `InvalidOperationException` — действие сейчас невозможно;\n- `InvalidCastException` — неверное приведение типа.\n\n`catch` ловит указанный тип **и всех его наследников**. Поэтому `catch (Exception)` ловит всё. Отсюда порядок: сначала частные типы, потом общие. Наоборот не соберётся:\n```csharp\ntry { int.Parse(\"?\"); }\ncatch (Exception) { }\ncatch (FormatException) { } // ошибка компиляции: этот тип уже пойман выше\n```\n\n> Не ловите Exception с пустым блоком. Ошибка исчезнет без следа, и вы потратите часы на поиски. Ловите только то, что умеете исправить.\n\nПереполнение по умолчанию происходит молча. Чтобы получить исключение, расчёт помещают в `checked`:\n```csharp\nint big = int.MaxValue;\ntry\n{\n    int r = checked(big + 1);\n}\ncatch (OverflowException)\n{\n    Console.WriteLine(\"не помещается\"); // не помещается\n}\n```\n\n## finally\nБлок `finally` выполняется **всегда**: была ошибка или нет, поймали её или нет, и даже если внутри `try` стоит `return`. В нём наводят порядок: закрывают файл, отпускают соединение.\n```csharp\nWork(true);  // открыл работаю закрыл\nWork(false); // открыл ошибка закрыл\n\nvoid Work(bool ok)\n{\n    Console.Write(\"открыл \");\n    try\n    {\n        if (!ok) throw new InvalidOperationException();\n        Console.Write(\"работаю \");\n    }\n    catch (InvalidOperationException)\n    {\n        Console.Write(\"ошибка \");\n    }\n    finally\n    {\n        Console.WriteLine(\"закрыл\");\n    }\n}\n```\nМожно писать и `try` с `finally` без `catch`: порядок наведём, а ошибка полетит дальше.\n\n## throw: бросаем сами\nЕсли метод не может выполнить обещанное, бросьте исключение словом **throw**. Выбирайте подходящий готовый тип: плохой параметр — `ArgumentException`, неподходящий момент — `InvalidOperationException`.\n\nИмя параметра пишут через `nameof`: он превращает имя переменной в строку, и при переименовании ничего не забудется:\n```csharp\nConsole.WriteLine(nameof(Console)); // Console\ntry\n{\n    SetAge(200);\n}\ncatch (ArgumentOutOfRangeException ex)\n{\n    Console.WriteLine(ex.ParamName); // age\n}\n\nvoid SetAge(int age)\n{\n    if (age > 150)\n        throw new ArgumentOutOfRangeException(nameof(age), \"слишком большой возраст\");\n}\n```\n`throw` можно писать и внутри выражения, обычно вместе с `??`: `this.name = name ?? throw new ArgumentNullException(nameof(name));`.\n\n### Бросить дальше\nИногда нужно записать ошибку в журнал и отправить её дальше. Пишите просто `throw;` без имени. Запись `throw ex;` сотрёт стек вызовов, и место ошибки станет не найти.\n\nДругой вариант — обернуть ошибку в более понятную. Исходную передают вторым параметром, она попадёт в свойство `InnerException`:\n```csharp\ntry\n{\n    LoadPort(\"80a\");\n}\ncatch (InvalidOperationException ex)\n{\n    Console.WriteLine(ex.Message); // неверные настройки\n    Console.WriteLine(ex.InnerException is FormatException); // True\n}\n\nint LoadPort(string text)\n{\n    try { return int.Parse(text); }\n    catch (FormatException ex)\n    {\n        throw new InvalidOperationException(\"неверные настройки\", ex);\n    }\n}\n```\n\n## Фильтры when\nУсловие после `catch` уточняет, какие ошибки брать. Если условие ложно, исключение летит дальше, словно блока нет:\n```csharp\nforeach (int code in new[] { 404, 503 })\n{\n    try\n    {\n        throw new WebError(code);\n    }\n    catch (WebError e) when (e.Code >= 500)\n    {\n        Console.WriteLine($\"{e.Code}: повторим позже\"); // 503: повторим позже\n    }\n    catch (WebError e)\n    {\n        Console.WriteLine($\"{e.Code}: сдаёмся\"); // 404: сдаёмся\n    }\n}\n\nclass WebError(int code) : Exception($\"код {code}\")\n{\n    public int Code { get; } = code;\n}\n```\n\n## Свои исключения\nВ примере выше мы уже создали своё исключение. Это обычный класс-наследник `Exception`, имя которого принято заканчивать словом `Exception`. Свой тип полезен в двух случаях: ошибку нужно отличать от остальных или передать вместе с ней данные.\n```csharp\ntry\n{\n    Pay(100, 250);\n}\ncatch (NotEnoughMoneyException ex)\n{\n    Console.WriteLine($\"{ex.Message}: {ex.Missing}\"); // не хватает денег: 150\n}\n\nvoid Pay(int balance, int price)\n{\n    if (price > balance) throw new NotEnoughMoneyException(price - balance);\n}\n\nclass NotEnoughMoneyException : Exception\n{\n    public int Missing { get; }\n    public NotEnoughMoneyException(int missing) : base(\"не хватает денег\")\n    {\n        Missing = missing;\n    }\n}\n```\nЕсли подходит готовый тип, свой не нужен.\n\n## using и IDisposable\nФайлы, соединения с базой и сетью нужно закрывать. Такие классы реализуют интерфейс `IDisposable` с одним методом `Dispose`. Писать `finally` каждый раз утомительно, поэтому есть слово **using**: оно вызовет `Dispose` само, даже при ошибке.\n```csharp\nusing (Door d = new Door(\"кухня\"))\n{\n    Console.WriteLine(\"внутри\");\n}\nConsole.WriteLine(\"снаружи\");\n// открыта кухня\n// внутри\n// закрыта кухня\n// снаружи\n\nclass Door : IDisposable\n{\n    private string name;\n    public Door(string name)\n    {\n        this.name = name;\n        Console.WriteLine($\"открыта {name}\");\n    }\n    public void Dispose() => Console.WriteLine($\"закрыта {name}\");\n}\n```\nКороткая форма без скобок закроет объект в конце метода или блока. Если объектов несколько, они закрываются в обратном порядке:\n```csharp\nVisit();\nConsole.WriteLine(\"конец\");\n// +A +B работа -B -A конец\n\nvoid Visit()\n{\n    using Step a = new Step(\"A\");\n    using Step b = new Step(\"B\");\n    Console.Write(\"работа \");\n}\n\nclass Step : IDisposable\n{\n    private string name;\n    public Step(string name)\n    {\n        this.name = name;\n        Console.Write($\"+{name} \");\n    }\n    public void Dispose() => Console.Write($\"-{name} \");\n}\n```\n\n> Простое правило: видите, что класс реализует IDisposable, — создавайте его через using.\n\n## Когда исключения не нужны\nИсключение — для **неожиданных** ситуаций. Опечатка человека в поле ввода — дело обычное, и тут лучше подходят другие средства:\n- `int.TryParse` вместо `int.Parse` с `catch`;\n- `TryGetValue` вместо чтения словаря наугад;\n- проверка `if (b == 0)` вместо ловли `DivideByZeroException`;\n- результат `bool` или null, если «не найдено» — нормальный ответ.\n\nПричин две. Во-первых, код с проверкой проще читать. Во-вторых, бросок исключения в тысячи раз медленнее обычного `if`: система собирает стек вызовов. Один раз это незаметно, в цикле на миллион строк — очень заметно.\n\nА вот если метод обещал результат и не может его дать, молчать нельзя. Вернуть 0 вместо ошибки — значит спрятать проблему.\n\n## Итоги\n- `try` — опасный код, `catch` — обработка, `finally` — выполняется всегда.\n- Ловится указанный тип и его наследники, частные типы пишут раньше общих.\n- `throw new …` бросает ошибку, `throw;` передаёт пойманную дальше.\n- `when` добавляет к `catch` условие.\n- Своё исключение — наследник `Exception`, оно может нести данные.\n- `using` сам вызывает `Dispose`, даже при ошибке.\n- Для обычных ситуаций берите `TryParse`, `TryGetValue` и проверки.",
  "tasks": [
   {
    "q": "Разделите первое число на второе нацело. Ошибки обработайте через try и catch.\n\n\nВходные данные:\nОдна строка — два слова через пробел, обычно это целые числа от -1000000 до 1000000.\n\nВыходные данные:\nОдна строка: результат деления; «Деление на ноль», если второе число 0; «Не число», если хотя бы одно слово не является целым числом.",
    "lang": "csharp",
    "starter": "string[] p = Console.ReadLine()!.Split(' ');\ntry\n{\n    Console.WriteLine(int.Parse(p[0]) / int.Parse(p[1]));\n}\n// добавьте два блока catch",
    "solution": "string[] p = Console.ReadLine()!.Split(' ');\ntry\n{\n    Console.WriteLine(int.Parse(p[0]) / int.Parse(p[1]));\n}\ncatch (DivideByZeroException)\n{\n    Console.WriteLine(\"Деление на ноль\");\n}\ncatch (FormatException)\n{\n    Console.WriteLine(\"Не число\");\n}",
    "method": "В try возможны две разные ошибки, и для каждой нужен свой catch. WriteLine не успевает ничего напечатать: аргумент вычисляется раньше, чем вызывается метод.",
    "tests": [
     {
      "input": "17 5",
      "expected": "3"
     },
     {
      "input": "8 0",
      "expected": "Деление на ноль"
     },
     {
      "input": "8 ноль",
      "expected": "Не число"
     }
    ]
   },
   {
    "q": "Напишите метод GetItem, который принимает массив и текст индекса и возвращает элемент. Ошибки перехватывайте в основной программе, а не в методе. После каждого запроса, удачного или нет, в блоке finally печатайте «***».\n\n\nВходные данные:\nВ первой строке — слова массива через пробел (от 1 до 100). Во второй — индексы через пробел (от 1 до 100 слов).\n\nВыходные данные:\nДля каждого запроса две строки. Первая: найденное слово, «Нет такого индекса» или «Индекс не число». Вторая: «***».",
    "lang": "csharp",
    "starter": "string[] items = Console.ReadLine()!.Split(' ');\nforeach (string text in Console.ReadLine()!.Split(' '))\n{\n    // try, два catch и finally\n    Console.WriteLine(GetItem(items, text));\n}\n\nstring GetItem(string[] a, string index) => a[int.Parse(index)];",
    "solution": "string[] items = Console.ReadLine()!.Split(' ');\nforeach (string text in Console.ReadLine()!.Split(' '))\n{\n    try\n    {\n        Console.WriteLine(GetItem(items, text));\n    }\n    catch (IndexOutOfRangeException)\n    {\n        Console.WriteLine(\"Нет такого индекса\");\n    }\n    catch (FormatException)\n    {\n        Console.WriteLine(\"Индекс не число\");\n    }\n    finally\n    {\n        Console.WriteLine(\"***\");\n    }\n}\n\nstring GetItem(string[] a, string index) => a[int.Parse(index)];",
    "method": "Исключение вылетает из метода и попадает в catch того, кто его вызвал. Блок try стоит внутри цикла: ошибка одного запроса не мешает следующим. Если обернуть весь цикл, первая же ошибка закончит работу.",
    "tests": [
     {
      "input": "чай сок мёд\n1 5 x",
      "expected": "сок\n***\nНет такого индекса\n***\nИндекс не число\n***"
     },
     {
      "input": "один\n0",
      "expected": "один\n***"
     },
     {
      "input": "а б\n-1 1",
      "expected": "Нет такого индекса\n***\nб\n***"
     }
    ]
   },
   {
    "q": "Напишите метод Register, который проверяет имя и возраст и при ошибке бросает ArgumentException с нужным текстом. Имя короче 2 букв — «короткое имя». Возраст меньше 18 — «доступ с 18 лет». Сначала проверяется имя. Основная программа ловит исключение и печатает его Message.\n\n\nВходные данные:\nВ первой строке — число заявок n (от 1 до 100). В следующих n строках — имя и возраст (целое число от 0 до 150) через пробел.\n\nВыходные данные:\nДля каждой заявки строка «Имя: принято» или «Имя: отказ, текст ошибки».",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    // вызовите Register и обработайте ошибку\n}\n\nvoid Register(string name, int age)\n{\n    // проверки и throw\n}",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    try\n    {\n        Register(p[0], int.Parse(p[1]));\n        Console.WriteLine($\"{p[0]}: принято\");\n    }\n    catch (ArgumentException ex)\n    {\n        Console.WriteLine($\"{p[0]}: отказ, {ex.Message}\");\n    }\n}\n\nvoid Register(string name, int age)\n{\n    if (name.Length < 2) throw new ArgumentException(\"короткое имя\");\n    if (age < 18) throw new ArgumentException(\"доступ с 18 лет\");\n}",
    "method": "Метод только сообщает о проблеме, а решает, что с ней делать, вызывающий код. Строка «принято» стоит после вызова в try: при ошибке она пропускается сама, флаги не нужны.",
    "tests": [
     {
      "input": "3\nАнна 20\nЯ 30\nОлег 17",
      "expected": "Анна: принято\nЯ: отказ, короткое имя\nОлег: отказ, доступ с 18 лет"
     },
     {
      "input": "1\nЯн 18",
      "expected": "Ян: принято"
     },
     {
      "input": "1\nЭ 5",
      "expected": "Э: отказ, короткое имя"
     }
    ]
   },
   {
    "q": "Создайте исключение NotEnoughException со свойством Missing — сколько не хватает. Метод Buy бросает его, если денег меньше цены, иначе вычитает цену из кошелька. Покупатель идёт по списку цен и покупает всё, что может.\n\n\nВходные данные:\nВ первой строке — деньги (целое число от 0 до 1000000). Во второй — цены через пробел (от 1 до 100 целых чисел от 1 до 1000000).\n\nВыходные данные:\nДля каждой цены строка: «Куплено за P» или «Не хватает M». В последней строке — «Осталось: S».",
    "lang": "csharp",
    "starter": "int money = int.Parse(Console.ReadLine()!);\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    int price = int.Parse(s);\n    // вызовите Buy(price) и обработайте NotEnoughException\n}\nConsole.WriteLine($\"Осталось: {money}\");\n\nvoid Buy(int price)\n{\n    // проверка и покупка\n}\n\nclass NotEnoughException : Exception\n{\n    // свойство Missing и конструктор\n}",
    "solution": "int money = int.Parse(Console.ReadLine()!);\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    int price = int.Parse(s);\n    try\n    {\n        Buy(price);\n        Console.WriteLine($\"Куплено за {price}\");\n    }\n    catch (NotEnoughException ex)\n    {\n        Console.WriteLine($\"Не хватает {ex.Missing}\");\n    }\n}\nConsole.WriteLine($\"Осталось: {money}\");\n\nvoid Buy(int price)\n{\n    if (price > money) throw new NotEnoughException(price - money);\n    money -= price;\n}\n\nclass NotEnoughException : Exception\n{\n    public int Missing { get; }\n\n    public NotEnoughException(int missing) : base(\"не хватает денег\")\n    {\n        Missing = missing;\n    }\n}",
    "method": "Своё исключение несёт не только текст, но и число, с которым удобно работать дальше. Проверка стоит до вычитания, поэтому после ошибки кошелёк остаётся в прежнем состоянии.",
    "tests": [
     {
      "input": "100\n30 90 70",
      "expected": "Куплено за 30\nНе хватает 20\nКуплено за 70\nОсталось: 0"
     },
     {
      "input": "0\n5",
      "expected": "Не хватает 5\nОсталось: 0"
     },
     {
      "input": "50\n50 1",
      "expected": "Куплено за 50\nНе хватает 1\nОсталось: 0"
     }
    ]
   },
   {
    "q": "Напишите класс Resource с интерфейсом IDisposable: при создании он печатает «открыт имя», в Dispose — «закрыт имя». Откройте через using два ресурса и обработайте слова. Слово «стоп» вызывает исключение InvalidOperationException, но ресурсы всё равно должны закрыться.\n\n\nВходные данные:\nВ первой строке — имена двух ресурсов через пробел. Во второй — слова через пробел (от 1 до 100).\n\nВыходные данные:\nДве строки об открытии по порядку. Затем каждое слово в отдельной строке до слова «стоп» (само «стоп» не печатается). Затем две строки о закрытии в обратном порядке. В последней строке — «готово», а если встретилось «стоп» — «прервано».",
    "lang": "csharp",
    "starter": "string[] names = Console.ReadLine()!.Split(' ');\nstring[] words = Console.ReadLine()!.Split(' ');\ntry\n{\n    Work();\n    Console.WriteLine(\"готово\");\n}\ncatch (InvalidOperationException)\n{\n    Console.WriteLine(\"прервано\");\n}\n\nvoid Work()\n{\n    // откройте два ресурса через using и обработайте слова\n}\n\nclass Resource : IDisposable\n{\n    // конструктор и Dispose\n    public void Dispose() { }\n}",
    "solution": "string[] names = Console.ReadLine()!.Split(' ');\nstring[] words = Console.ReadLine()!.Split(' ');\ntry\n{\n    Work();\n    Console.WriteLine(\"готово\");\n}\ncatch (InvalidOperationException)\n{\n    Console.WriteLine(\"прервано\");\n}\n\nvoid Work()\n{\n    using Resource a = new Resource(names[0]);\n    using Resource b = new Resource(names[1]);\n    foreach (string w in words)\n    {\n        if (w == \"стоп\") throw new InvalidOperationException();\n        Console.WriteLine(w);\n    }\n}\n\nclass Resource : IDisposable\n{\n    private string name;\n\n    public Resource(string name)\n    {\n        this.name = name;\n        Console.WriteLine($\"открыт {name}\");\n    }\n\n    public void Dispose() => Console.WriteLine($\"закрыт {name}\");\n}",
    "method": "using закрывает объекты при любом выходе из метода, даже через исключение. Порядок обратный: второй ресурс мог пользоваться первым, поэтому его закрывают раньше. Сначала сработает Dispose, и только потом catch напечатает «прервано».",
    "tests": [
     {
      "input": "база файл\nраз стоп два",
      "expected": "открыт база\nоткрыт файл\nраз\nзакрыт файл\nзакрыт база\nпрервано"
     },
     {
      "input": "а б\nок",
      "expected": "открыт а\nоткрыт б\nок\nзакрыт б\nзакрыт а\nготово"
     },
     {
      "input": "x y\nстоп",
      "expected": "открыт x\nоткрыт y\nзакрыт y\nзакрыт x\nпрервано"
     }
    ]
   },
   {
    "q": "Сервер отвечает кодами. Код 200 — успех. На коды от 500 до 599 запрос повторяют, но всего не больше трёх попыток. На остальные коды сразу сдаются. Метод Call бросает HttpException с кодом, если ответ не 200. Используйте фильтр when.\n\n\nВходные данные:\nОдна строка — коды ответов на первую, вторую и третью попытки через пробел (ровно 3 целых числа от 200 до 599).\n\nВыходные данные:\nДля каждого повтора строка «Повтор после K». В конце строка «Успех с попытки N» или «Ошибка K».",
    "lang": "csharp",
    "starter": "string[] codes = Console.ReadLine()!.Split(' ');\nfor (int attempt = 1; ; attempt++)\n{\n    // вызовите Call(attempt); добавьте catch с фильтром и обычный catch\n    break;\n}\n\nvoid Call(int attempt)\n{\n    int code = int.Parse(codes[attempt - 1]);\n    if (code != 200) throw new HttpException(code);\n}\n\nclass HttpException(int code) : Exception($\"код {code}\")\n{\n    public int Code { get; } = code;\n}",
    "solution": "string[] codes = Console.ReadLine()!.Split(' ');\nfor (int attempt = 1; ; attempt++)\n{\n    try\n    {\n        Call(attempt);\n        Console.WriteLine($\"Успех с попытки {attempt}\");\n        break;\n    }\n    catch (HttpException ex) when (ex.Code >= 500 && attempt < 3)\n    {\n        Console.WriteLine($\"Повтор после {ex.Code}\");\n    }\n    catch (HttpException ex)\n    {\n        Console.WriteLine($\"Ошибка {ex.Code}\");\n        break;\n    }\n}\n\nvoid Call(int attempt)\n{\n    int code = int.Parse(codes[attempt - 1]);\n    if (code != 200) throw new HttpException(code);\n}\n\nclass HttpException(int code) : Exception($\"код {code}\")\n{\n    public int Code { get; } = code;\n}",
    "method": "Фильтр описывает, какие ошибки стоит повторять: сбой сервера и ещё есть попытки. Всё остальное попадает во второй catch. Ошибку 404 повторять бессмысленно: страницы не появится.",
    "tests": [
     {
      "input": "500 503 200",
      "expected": "Повтор после 500\nПовтор после 503\nУспех с попытки 3"
     },
     {
      "input": "404 200 200",
      "expected": "Ошибка 404"
     },
     {
      "input": "500 502 504",
      "expected": "Повтор после 500\nПовтор после 502\nОшибка 504"
     }
    ]
   },
   {
    "q": "Прочитайте настройки программы. Метод Load разбирает строки «ключ=число». Если значение не число, он ловит FormatException и бросает InvalidOperationException с текстом «ключ: неверное значение», передавая исходную ошибку вторым параметром. Если в строке нет знака =, бросает InvalidOperationException с текстом «строка N: нет знака =» без исходной ошибки.\n\n\nВходные данные:\nВ первой строке — число настроек n (от 1 до 100). В следующих n строках — настройки без пробелов, в строке не больше одного знака =.\n\nВыходные данные:\nЕсли всё верно — строка «Загружено: n, сумма: S», где S — сумма чисел. Иначе две строки: «Ошибка: текст» и «Причина: есть» либо «Причина: нет» — есть ли InnerException.",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nstring[] lines = new string[n];\nfor (int i = 0; i < n; i++) lines[i] = Console.ReadLine()!;\n// вызовите Load и обработайте ошибку\n\nint Load(string[] lines)\n{\n    // верните сумму значений или бросьте исключение\n    return 0;\n}",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nstring[] lines = new string[n];\nfor (int i = 0; i < n; i++) lines[i] = Console.ReadLine()!;\ntry\n{\n    int sum = Load(lines);\n    Console.WriteLine($\"Загружено: {n}, сумма: {sum}\");\n}\ncatch (InvalidOperationException ex)\n{\n    Console.WriteLine($\"Ошибка: {ex.Message}\");\n    Console.WriteLine($\"Причина: {(ex.InnerException is null ? \"нет\" : \"есть\")}\");\n}\n\nint Load(string[] lines)\n{\n    int sum = 0;\n    for (int i = 0; i < lines.Length; i++)\n    {\n        string[] p = lines[i].Split('=');\n        if (p.Length < 2)\n            throw new InvalidOperationException($\"строка {i + 1}: нет знака =\");\n        try\n        {\n            sum += int.Parse(p[1]);\n        }\n        catch (FormatException ex)\n        {\n            throw new InvalidOperationException($\"{p[0]}: неверное значение\", ex);\n        }\n    }\n    return sum;\n}",
    "method": "Сообщение FormatException ничего не говорит о настройках. Обёртка добавляет понятный смысл, а InnerException сохраняет подробности для программиста. Первая же ошибка прекращает загрузку, поэтому сумма не печатается.",
    "tests": [
     {
      "input": "2\nport=80\nsize=20",
      "expected": "Загружено: 2, сумма: 100"
     },
     {
      "input": "3\nport=80\nsize=big\nx",
      "expected": "Ошибка: size: неверное значение\nПричина: есть"
     },
     {
      "input": "2\na=1\nb",
      "expected": "Ошибка: строка 2: нет знака =\nПричина: нет"
     }
    ]
   },
   {
    "q": "Сложите числа типа int по порядку и поймайте момент, когда сумма перестанет помещаться в int. Сложение выполняйте в checked.\n\n\nВходные данные:\nОдна строка — целые числа через пробел (от 1 до 1000 чисел), каждое помещается в int.\n\nВыходные данные:\nОдна строка: «Сумма: S», если переполнения не было, иначе «Переполнение на числе N», где N — номер числа, считая с 1.",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] parts = Console.ReadLine()!.Split(' ');\nint sum = 0, number = 0;\ntry\n{\n    foreach (string s in parts)\n    {\n        number++;\n        sum = checked(sum + int.Parse(s));\n    }\n    Console.WriteLine($\"Сумма: {sum}\");\n}\ncatch (OverflowException)\n{\n    Console.WriteLine($\"Переполнение на числе {number}\");\n}",
    "method": "Без checked сумма молча перескочила бы в отрицательные числа. Номер объявлен до try: переменные, созданные внутри try, в catch не видны. Здесь try обнимает весь цикл, потому что после переполнения продолжать нет смысла.",
    "tests": [
     {
      "input": "2147483647 1 5",
      "expected": "Переполнение на числе 2"
     },
     {
      "input": "1000000000 1000000000 100",
      "expected": "Сумма: 2000000100"
     },
     {
      "input": "-2147483648 5 -6",
      "expected": "Переполнение на числе 3"
     }
    ]
   },
   {
    "q": "Программа ниже работает верно, но на каждую опечатку тратит дорогое исключение. Перепишите её без try, catch и throw: используйте int.TryParse и TryGetValue. Программа считает стоимость заказа по прайсу.\n\n\nВходные данные:\nВ первой строке — прайс: пары «товар:цена» через пробел (от 1 до 100, цена — целое число). Во второй — заказ: пары «товар:количество» через пробел (от 1 до 100), в заказе возможны опечатки.\n\nВыходные данные:\nДля каждой ошибки заказа строка: «Нет товара: имя», а если товар есть, но количество не число, — «Неверное количество: текст». В последней строке — «Сумма: S» по правильным позициям.",
    "lang": "csharp",
    "starter": "Dictionary<string, int> prices = new();\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    string[] p = s.Split(':');\n    prices[p[0]] = int.Parse(p[1]);\n}\nint sum = 0;\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    string[] p = s.Split(':');\n    try\n    {\n        sum += prices[p[0]] * int.Parse(p[1]);\n    }\n    catch (KeyNotFoundException)\n    {\n        Console.WriteLine($\"Нет товара: {p[0]}\");\n    }\n    catch (FormatException)\n    {\n        Console.WriteLine($\"Неверное количество: {p[1]}\");\n    }\n}\nConsole.WriteLine($\"Сумма: {sum}\");",
    "solution": "Dictionary<string, int> prices = new();\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    string[] p = s.Split(':');\n    prices[p[0]] = int.Parse(p[1]);\n}\nint sum = 0;\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    string[] p = s.Split(':');\n    if (!prices.TryGetValue(p[0], out int price))\n        Console.WriteLine($\"Нет товара: {p[0]}\");\n    else if (!int.TryParse(p[1], out int count))\n        Console.WriteLine($\"Неверное количество: {p[1]}\");\n    else\n        sum += price * count;\n}\nConsole.WriteLine($\"Сумма: {sum}\");",
    "method": "Опечатка в заказе — обычная ситуация, её проверяют условием. Цепочка if читается сверху вниз и сразу показывает порядок проверок. Прайс готовит сам магазин, там ошибка действительно неожиданна, поэтому Parse в первом цикле оставлен.",
    "tests": [
     {
      "input": "чай:50 сок:90\nчай:2 мёд:1 сок:много",
      "expected": "Нет товара: мёд\nНеверное количество: много\nСумма: 100"
     },
     {
      "input": "мел:5\nмел:3 мел:1",
      "expected": "Сумма: 20"
     },
     {
      "input": "а:1\nб:x",
      "expected": "Нет товара: б\nСумма: 0"
     }
    ]
   },
   {
    "q": "Банк выполняет пачку переводов по принципу «всё или ничего». Если хотя бы один перевод невозможен, все счета возвращаются к состоянию до пачки. Метод Transfer бросает InvalidOperationException с текстом «нет счёта X» (проверяются сначала отправитель, потом получатель) или «на счёте X мало денег».\n\n\nВходные данные:\nВ первой строке — счета: пары «имя:баланс» через пробел (от 1 до 100). Во второй — число переводов n (от 1 до 100). В следующих n строках — «откуда куда сумма» через пробел, сумма — целое число от 1 до 1000000.\n\nВыходные данные:\nЕсли всё удалось — строка «Выполнено», иначе «Отмена: текст ошибки». Затем все счета в исходном порядке: «имя баланс», по одному в строке.",
    "lang": "csharp",
    "starter": "Dictionary<string, int> accounts = new();\nList<string> order = [];\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    string[] p = s.Split(':');\n    accounts[p[0]] = int.Parse(p[1]);\n    order.Add(p[0]);\n}\nint n = int.Parse(Console.ReadLine()!);\n// запомните копию счетов, выполните переводы, при ошибке верните копию\nforeach (string name in order)\n    Console.WriteLine($\"{name} {accounts[name]}\");\n\nvoid Transfer(string from, string to, int sum)\n{\n    // проверки и перевод\n}",
    "solution": "Dictionary<string, int> accounts = new();\nList<string> order = [];\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    string[] p = s.Split(':');\n    accounts[p[0]] = int.Parse(p[1]);\n    order.Add(p[0]);\n}\nint n = int.Parse(Console.ReadLine()!);\nDictionary<string, int> backup = new Dictionary<string, int>(accounts);\ntry\n{\n    for (int i = 0; i < n; i++)\n    {\n        string[] p = Console.ReadLine()!.Split(' ');\n        Transfer(p[0], p[1], int.Parse(p[2]));\n    }\n    Console.WriteLine(\"Выполнено\");\n}\ncatch (InvalidOperationException ex)\n{\n    accounts = backup;\n    Console.WriteLine($\"Отмена: {ex.Message}\");\n}\nforeach (string name in order)\n    Console.WriteLine($\"{name} {accounts[name]}\");\n\nvoid Transfer(string from, string to, int sum)\n{\n    if (!accounts.ContainsKey(from)) throw new InvalidOperationException($\"нет счёта {from}\");\n    if (!accounts.ContainsKey(to)) throw new InvalidOperationException($\"нет счёта {to}\");\n    if (accounts[from] < sum) throw new InvalidOperationException($\"на счёте {from} мало денег\");\n    accounts[from] -= sum;\n    accounts[to] += sum;\n}",
    "method": "Копию словаря делаем до первого перевода через new Dictionary(accounts): простое присваивание скопировало бы только ссылку. Все проверки в Transfer стоят раньше изменений. Один try вокруг цикла нужен намеренно: первая ошибка отменяет всю пачку. Так же работают транзакции в базах данных.",
    "tests": [
     {
      "input": "А:100 Б:0\n2\nА Б 60\nБ А 10",
      "expected": "Выполнено\nА 50\nБ 50"
     },
     {
      "input": "А:100 Б:0\n2\nА Б 60\nА Б 60",
      "expected": "Отмена: на счёте А мало денег\nА 100\nБ 0"
     },
     {
      "input": "А:5 Б:5\n2\nА Б 5\nБ В 1",
      "expected": "Отмена: нет счёта В\nА 5\nБ 5"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что произойдёт с остатком блока try после возникновения исключения?",
    "o": [
     "Он выполнится после catch",
     "Он будет пропущен",
     "Он выполнится ещё раз сначала",
     "Он выполнится в finally"
    ],
    "a": 1,
    "e": "Управление сразу переходит к подходящему catch."
   },
   {
    "q": "Когда выполняется блок finally?",
    "o": [
     "Только если была ошибка",
     "Только если ошибки не было",
     "Всегда, с ошибкой и без неё",
     "Только если нет блока catch"
    ],
    "a": 2,
    "e": "Поэтому в нём освобождают ресурсы."
   },
   {
    "q": "Какие ошибки ловит catch (ArgumentException)?",
    "o": [
     "Только точно этот тип",
     "Вообще любые исключения",
     "Exception и всех его предков",
     "ArgumentException и его наследников"
    ],
    "a": 3,
    "e": "Например, ArgumentNullException тоже будет пойман."
   },
   {
    "q": "Почему catch (Exception) ставят последним?",
    "o": [
     "Он работает медленнее остальных",
     "Он ловит всё, и блоки ниже не сработают",
     "Он не умеет показывать Message",
     "Он выполняется после finally"
    ],
    "a": 1,
    "e": "Компилятор даже не соберёт программу, если частный тип стоит после общего."
   },
   {
    "q": "Чем throw; лучше, чем throw ex;?",
    "o": [
     "Он не останавливает программу",
     "Он превращает ошибку в предупреждение",
     "Он сохраняет исходный стек вызовов",
     "Он создаёт новое исключение"
    ],
    "a": 2,
    "e": "Запись throw ex; стирает место, где ошибка возникла на самом деле."
   },
   {
    "q": "Что делает catch (WebError e) when (e.Code >= 500), если код равен 404?",
    "o": [
     "Ловит ошибку и ничего не делает",
     "Меняет код ошибки на 500",
     "Пропускает ошибку дальше",
     "Останавливает программу сразу"
    ],
    "a": 2,
    "e": "При ложном условии блок не подходит, и исключение ищет другой обработчик."
   },
   {
    "q": "От какого класса наследуют своё исключение?",
    "o": [
     "IDisposable",
     "Exception",
     "ErrorBase",
     "Console"
    ],
    "a": 1,
    "e": "Обычно хватает Exception или его готового наследника."
   },
   {
    "q": "Что делает using при создании объекта?",
    "o": [
     "Подключает пространство имён к классу",
     "Ловит все ошибки внутри блока",
     "Сам вызывает Dispose в конце",
     "Запрещает менять объект"
    ],
    "a": 2,
    "e": "Dispose вызывается и при обычном выходе, и при исключении."
   },
   {
    "q": "Открыты using A, затем using B. В каком порядке они закроются?",
    "o": [
     "A, затем B",
     "Одновременно",
     "В случайном порядке",
     "B, затем A"
    ],
    "a": 3,
    "e": "Последний открытый закрывается первым: он мог зависеть от предыдущего."
   },
   {
    "q": "Человек часто вводит в поле возраста буквы. Что лучше использовать?",
    "o": [
     "int.Parse и catch (Exception)",
     "int.TryParse и условие if",
     "int.Parse без проверки",
     "Своё исключение для каждой буквы"
    ],
    "a": 1,
    "e": "Ошибка ввода — обычная ситуация, а бросок исключения дорогой."
   }
  ]
 },
 {
  "id": "cs-4-1",
  "body": "## Зачем нужны обобщения\nНапишем метод, который печатает массив чисел. Потом понадобится такой же для строк, потом для `double`. Тело одинаковое, отличается только тип:\n```text\nvoid PrintInts(int[] items) { ... }\nvoid PrintStrings(string[] items) { ... }\nvoid PrintDoubles(double[] items) { ... }\n```\nМожно принять `object[]`, но тогда компилятор перестанет следить за типами, а числа придётся упаковывать. **Обобщения** (generics) решают задачу иначе: тип становится параметром. Вы уже пользовались ими: `List<int>` и `Dictionary<string, int>` — обобщённые классы. Теперь научимся писать свои.\n\n## Обобщённый метод\nПосле имени метода в угловых скобках пишут **параметр типа**. Внутри метода он используется как обычный тип:\n```csharp\nPrint<int>([1, 2, 3]);        // [1, 2, 3]\nPrint<string>([\"а\", \"б\"]);    // [а, б]\nPrint([1.5, 2.5]);            // [1.5, 2.5]\n\nvoid Print<T>(T[] items)\n{\n    Console.WriteLine($\"[{string.Join(\", \", items)}]\");\n}\n```\nБуква `T` (от type) — просто имя, его можно заменить любым. При вызове `Print<int>` вместо `T` подставляется `int`. В третьей строке тип не указан: компилятор сам понял его по аргументу. Это **вывод типа**, и обычно угловые скобки при вызове не пишут.\n\nОбобщённый метод может возвращать `T` и иметь несколько параметров типа:\n```csharp\nConsole.WriteLine(Last([5, 6, 7]));       // 7\nConsole.WriteLine(Last([\"да\", \"нет\"]));   // нет\n\nint a = 1, b = 2;\nSwap(ref a, ref b);\nConsole.WriteLine($\"{a} {b}\"); // 2 1\n\nT Last<T>(T[] items) => items[^1];\n\nvoid Swap<T>(ref T x, ref T y)\n{\n    (x, y) = (y, x);\n}\n```\nКомпилятор следит, чтобы типы совпадали. Вызов `Swap` для числа и строки не соберётся.\n\n## Обобщённый класс\nКласс тоже может иметь параметр типа. Он пишется после имени и доступен во всех полях и методах:\n```csharp\nBox<int> number = new Box<int>(5);\nBox<string> text = new(\"привет\");\nConsole.WriteLine(number.Value + 1);        // 6\nConsole.WriteLine(text.Value.ToUpper());    // ПРИВЕТ\nConsole.WriteLine(number);                  // коробка: 5\n\nclass Box<T>\n{\n    public T Value { get; }\n    public Box(T value)\n    {\n        Value = value;\n    }\n    public override string ToString() => $\"коробка: {Value}\";\n}\n```\n`Box<int>` и `Box<string>` — два разных типа. Положить строку в `Box<int>` нельзя, и никаких приведений при чтении не нужно. У класса тип всегда указывают явно, хотя бы с одной стороны.\n\nЕсли параметров несколько, им дают говорящие имена с буквой `T`: `TKey`, `TValue`, `TResult`. Сделаем кэш — словарь с ограниченным размером:\n```csharp\nCache<string, int> cache = new(2);\ncache.Put(\"a\", 1);\ncache.Put(\"b\", 2);\ncache.Put(\"c\", 3); // места нет, самая старая запись удаляется\nConsole.WriteLine(cache.Has(\"a\")); // False\nConsole.WriteLine(cache.Has(\"c\")); // True\n\nclass Cache<TKey, TValue>(int limit) where TKey : notnull\n{\n    private Dictionary<TKey, TValue> data = new();\n    private List<TKey> order = [];\n\n    public void Put(TKey key, TValue value)\n    {\n        if (!data.ContainsKey(key)) order.Add(key);\n        data[key] = value;\n        if (order.Count > limit)\n        {\n            data.Remove(order[0]);\n            order.RemoveAt(0);\n        }\n    }\n    public bool Has(TKey key) => data.ContainsKey(key);\n}\n```\nЗапись `where TKey : notnull` — это ограничение, о них следующий раздел. Обобщёнными бывают также структуры и интерфейсы, например `IComparable<T>`.\n\n## Ограничения where\nВнутри обобщённого метода о типе `T` ничего не известно. Может быть, это число, а может, кот. Поэтому сравнить два значения нельзя:\n```csharp\nT Max<T>(T a, T b) => a > b ? a : b; // ошибка компиляции: для T нет оператора >\n```\nНужно пообещать, что тип умеет сравниваться. Это делает **ограничение** после слова `where`:\n```csharp\nConsole.WriteLine(Max(3, 8));          // 8\nConsole.WriteLine(Max(\"арбуз\", \"яблоко\")); // яблоко\n\nT Max<T>(T a, T b) where T : IComparable<T>\n{\n    return a.CompareTo(b) > 0 ? a : b;\n}\n```\nТеперь можно вызывать `CompareTo`, зато передать в `Max` тип без `IComparable<T>` не получится: компилятор проверит это при вызове.\n\nОсновные ограничения:\n- `where T : IComparable<T>` — реализует интерфейс;\n- `where T : Animal` — класс `Animal` или его наследник, доступны его методы;\n- `where T : class` — только ссылочный тип;\n- `where T : struct` — только значимый тип, кроме `int?` и подобных;\n- `where T : new()` — есть конструктор без параметров, можно писать `new T()`;\n- `where T : notnull` — тип не допускает null.\n\nИх соединяют через запятую, `new()` пишут последним:\n```csharp\nCat cat = Create<Cat>(\"Мурка\");\nConsole.WriteLine(cat.Name); // Мурка\n\nT Create<T>(string name) where T : class, INamed, new()\n{\n    T item = new T();\n    item.Name = name;\n    return item;\n}\n\ninterface INamed { string Name { get; set; } }\nclass Cat : INamed { public string Name { get; set; } = \"\"; }\n```\n\n> Не добавляйте ограничения «на всякий случай»: каждое сужает круг типов. Нужен только перебор — ограничения не нужны вовсе.\n\n### Сравнение на равенство\nОператор `==` для произвольного `T` тоже недоступен. Для проверки равенства есть готовый помощник: `EqualityComparer<T>.Default.Equals(a, b)`. Он сравнит числа, строки, null и любые объекты с методом `Equals`.\n\n## Слово default\nЧто вернуть, если элемент не найден? Для чисел — 0, для классов — null. Внутри обобщённого кода мы не знаем, какой случай перед нами. Слово **default** даёт значение по умолчанию для любого типа:\n```csharp\nint[] nums = [10, 20];\nstring[] words = [\"да\"];\nConsole.WriteLine(At(nums, 1)); // 20\nConsole.WriteLine(At(nums, 5)); // 0\nConsole.WriteLine(At(words, 5) is null); // True\nConsole.WriteLine(default(bool)); // False\n\nT? At<T>(T[] items, int index)\n{\n    if (index < 0 || index >= items.Length) return default;\n    return items[index];\n}\n```\nЗнак `?` в `T?` предупреждает: результат может быть null. Но для чисел без ограничений он ничего не меняет: `At(nums, 5)` вернул обычный 0, а не null. Отличить «не нашли» от «нашли ноль» так нельзя. Поэтому методы вроде `TryGetValue` возвращают `bool` и отдают значение через `out`.\n\n## Ковариантность\nКот — это животное. А список котов — это список животных? Кажется, что да, но C# не согласен:\n```csharp\nList<Cat> cats = [new Cat()];\nList<Animal> animals = cats; // ошибка компиляции: списки разных типов\n\nclass Animal { }\nclass Cat : Animal { }\n```\nЗапрет правильный. Будь это разрешено, через `animals.Add(new Dog())` мы положили бы собаку в список котов.\n\nА вот если коллекцию можно только **читать**, опасности нет. Интерфейс `IEnumerable<T>` отдаёт элементы, но не принимает их, поэтому здесь замена разрешена:\n```csharp\nList<Cat> cats = [new Cat(), new Cat()];\nIEnumerable<Animal> animals = cats;\nforeach (Animal a in animals) Console.Write(a.Sound() + \" \"); // мяу мяу\nConsole.WriteLine();\n\nclass Animal { public virtual string Sound() => \"...\"; }\nclass Cat : Animal { public override string Sound() => \"мяу\"; }\n```\nЭто **ковариантность**: производный тип подходит там, где ждут базовый. В объявлении интерфейса её обозначает слово `out`: `interface IEnumerable<out T>`. Оно означает «T только выходит наружу».\n\nБывает и наоборот. Сравнитель животных сумеет сравнить и котов, поэтому `IComparer<Animal>` подходит там, где нужен `IComparer<Cat>`. Это **контравариантность**, слово `in`: «T только входит». Свои интерфейсы размечают так же:\n```csharp\nISource<string> source = new Hello();\nISource<object> general = source; // можно благодаря out\nConsole.WriteLine(general.Get()); // привет\n\ninterface ISource<out T> { T Get(); }\nclass Hello : ISource<string> { public string Get() => \"привет\"; }\n```\nЗапомните: вариантность бывает только у интерфейсов и делегатов (о них следующий урок) и только для ссылочных типов. `IEnumerable<int>` не превратится в `IEnumerable<object>`.\n\n## Обобщённая математика\nДолгое время написать один метод `Sum` для `int`, `double` и `decimal` было нельзя: оператор `+` не описывался интерфейсом. Начиная с .NET 7 есть интерфейс `INumber<T>` из пространства имён `System.Numerics`. Он обещает, что у типа есть арифметика, сравнения, ноль и единица:\n```csharp\nusing System.Numerics;\n\nConsole.WriteLine(Sum([1, 2, 3]));        // 6\nConsole.WriteLine(Sum([1.5, 2.25]));      // 3.75\nConsole.WriteLine(Sum([0.1m, 0.2m]));     // 0.3\nConsole.WriteLine(Average([1, 2]));       // 1.5\n\nT Sum<T>(T[] items) where T : INumber<T>\n{\n    T total = T.Zero;\n    foreach (T item in items) total += item;\n    return total;\n}\n\ndouble Average<T>(T[] items) where T : INumber<T>\n{\n    return double.CreateChecked(Sum(items)) / items.Length;\n}\n```\nЗдесь новое: к `T` обращаются как к классу. `T.Zero` и `T.One` — ноль и единица нужного типа. `double.CreateChecked(x)` превращает число любого типа в `double`, а `T.CreateChecked(5)` — наоборот.\n\nСтроку в число типа `T` превращает `T.Parse(text, null)`. Второй параметр — настройки языка, null означает «взять текущие».\n\n> Обычным программам обобщённая математика нужна редко. Она полезна в библиотеках для расчётов, где один алгоритм должен работать с разными числами.\n\n## Когда писать обобщённый код\nПризнак один: вы копируете метод или класс и меняете в нём только тип. Тогда `T` уместен. Если же тип всегда один, обобщение лишь усложнит чтение.\n\nПрежде чем писать свою коллекцию, проверьте готовые: `List`, `Dictionary`, `HashSet` уже отлично сделаны.\n\n## Итоги\n- Параметр типа `T` позволяет написать код один раз для многих типов.\n- При вызове метода тип обычно выводится сам.\n- `where` обещает возможности типа: интерфейс, базовый класс, `new()`, `class`, `struct`.\n- `default` — значение по умолчанию: 0, `false` или null.\n- `List<Cat>` нельзя считать `List<Animal>`, а `IEnumerable<Cat>` можно считать `IEnumerable<Animal>`.\n- `INumber<T>` разрешает арифметику с любым числовым типом.",
  "tasks": [
   {
    "q": "Напишите обобщённый метод Reverse, который возвращает новый массив с элементами в обратном порядке. Вызовите его для массива чисел и для массива слов.\n\n\nВходные данные:\nДве строки: в первой целые числа через пробел (от 1 до 100), во второй слова через пробел (от 1 до 100).\n\nВыходные данные:\nДве строки: числа в обратном порядке через пробел; слова в обратном порядке через пробел. Числа печатаются как int, без лишних нулей впереди.",
    "lang": "csharp",
    "starter": "string[] parts = Console.ReadLine()!.Split(' ');\nint[] nums = new int[parts.Length];\nfor (int i = 0; i < parts.Length; i++) nums[i] = int.Parse(parts[i]);\nstring[] words = Console.ReadLine()!.Split(' ');\n\nConsole.WriteLine(string.Join(\" \", Reverse(nums)));\nConsole.WriteLine(string.Join(\" \", Reverse(words)));\n\nT[] Reverse<T>(T[] items)\n{\n    T[] result = new T[items.Length];\n    // заполните result\n    return result;\n}",
    "solution": "string[] parts = Console.ReadLine()!.Split(' ');\nint[] nums = new int[parts.Length];\nfor (int i = 0; i < parts.Length; i++) nums[i] = int.Parse(parts[i]);\nstring[] words = Console.ReadLine()!.Split(' ');\n\nConsole.WriteLine(string.Join(\" \", Reverse(nums)));\nConsole.WriteLine(string.Join(\" \", Reverse(words)));\n\nT[] Reverse<T>(T[] items)\n{\n    T[] result = new T[items.Length];\n    for (int i = 0; i < items.Length; i++)\n        result[i] = items[items.Length - 1 - i];\n    return result;\n}",
    "method": "Методу неважно, что лежит в массиве: он только переставляет элементы, поэтому ограничения не нужны. Тип T компилятор выводит из аргумента. Исходный массив остаётся прежним.",
    "tests": [
     {
      "input": "1 2 3\nа б",
      "expected": "3 2 1\nб а"
     },
     {
      "input": "007\nодин",
      "expected": "7\nодин"
     },
     {
      "input": "5 5 1\nx y z",
      "expected": "1 5 5\nz y x"
     }
    ]
   },
   {
    "q": "Напишите метод Max с ограничением IComparable<T>, который находит наибольший элемент списка любого сравнимого типа.\n\n\nВходные данные:\nВ первой строке — тип данных: int или string. Во второй — значения через пробел (от 1 до 1000): целые числа от -1000000 до 1000000 или слова из маленьких букв.\n\nВыходные данные:\nОдна строка — наибольшее значение. Слова сравниваются по алфавиту.",
    "lang": "csharp",
    "starter": "string type = Console.ReadLine()!;\nstring[] parts = Console.ReadLine()!.Split(' ');\nif (type == \"int\")\n{\n    List<int> nums = [];\n    foreach (string s in parts) nums.Add(int.Parse(s));\n    Console.WriteLine(Max(nums));\n}\nelse\n{\n    Console.WriteLine(Max([.. parts]));\n}\n\nT Max<T>(List<T> items) where T : IComparable<T>\n{\n    // найдите наибольший элемент\n    return items[0];\n}",
    "solution": "string type = Console.ReadLine()!;\nstring[] parts = Console.ReadLine()!.Split(' ');\nif (type == \"int\")\n{\n    List<int> nums = [];\n    foreach (string s in parts) nums.Add(int.Parse(s));\n    Console.WriteLine(Max(nums));\n}\nelse\n{\n    Console.WriteLine(Max([.. parts]));\n}\n\nT Max<T>(List<T> items) where T : IComparable<T>\n{\n    T best = items[0];\n    foreach (T item in items)\n        if (item.CompareTo(best) > 0) best = item;\n    return best;\n}",
    "method": "Оператор > для произвольного T недоступен, но ограничение обещает метод CompareTo. Одни и те же символы дают разный ответ: как числа 9 меньше 10, а как строки «9» больше «10».",
    "tests": [
     {
      "input": "int\n9 10 -3",
      "expected": "10"
     },
     {
      "input": "string\n9 10",
      "expected": "9"
     },
     {
      "input": "string\nвишня груша абрикос",
      "expected": "груша"
     }
    ]
   },
   {
    "q": "Создайте класс Pair<TFirst, TSecond> со свойствами First и Second. Метод Swap возвращает новую пару, где части и их типы поменялись местами. ToString возвращает запись «(a; b)».\n\n\nВходные данные:\nОдна строка — слово и целое число через пробел.\n\nВыходные данные:\nТри строки: пара «слово и число», пара после Swap, число из второй пары, увеличенное на 1.",
    "lang": "csharp",
    "starter": "string[] p = Console.ReadLine()!.Split(' ');\nPair<string, int> pair = new(p[0], int.Parse(p[1]));\nConsole.WriteLine(pair);\nPair<int, string> swapped = pair.Swap();\nConsole.WriteLine(swapped);\nConsole.WriteLine(swapped.First + 1);\n\nclass Pair<TFirst, TSecond>(TFirst first, TSecond second)\n{\n    public TFirst First { get; } = first;\n    public TSecond Second { get; } = second;\n    // Swap и ToString\n}",
    "solution": "string[] p = Console.ReadLine()!.Split(' ');\nPair<string, int> pair = new(p[0], int.Parse(p[1]));\nConsole.WriteLine(pair);\nPair<int, string> swapped = pair.Swap();\nConsole.WriteLine(swapped);\nConsole.WriteLine(swapped.First + 1);\n\nclass Pair<TFirst, TSecond>(TFirst first, TSecond second)\n{\n    public TFirst First { get; } = first;\n    public TSecond Second { get; } = second;\n\n    public Pair<TSecond, TFirst> Swap() => new(Second, First);\n    public override string ToString() => $\"({First}; {Second})\";\n}",
    "method": "Тип результата Swap — Pair<TSecond, TFirst>, параметры стоят в другом порядке. Компилятор точно знает, что у новой пары First — число, поэтому прибавить 1 можно без приведения.",
    "tests": [
     {
      "input": "чай 50",
      "expected": "(чай; 50)\n(50; чай)\n51"
     },
     {
      "input": "x -1",
      "expected": "(x; -1)\n(-1; x)\n0"
     },
     {
      "input": "год 2027",
      "expected": "(год; 2027)\n(2027; год)\n2028"
     }
    ]
   },
   {
    "q": "Напишите свой стек — класс MyStack<T>, где последний положенный элемент берут первым. Методы: Push — положить, TryPop — взять верхний элемент: возвращает false, если стек пуст, а элемент отдаёт через out. Готовый класс Stack не используйте. Проверьте стеком, правильно ли расставлены скобки.\n\n\nВходные данные:\nОдна строка (от 1 до 10000 символов), в которой могут быть скобки ( ) [ ] { } и любые другие символы.\n\nВыходные данные:\nОдна строка: «Да», если каждая закрывающая скобка соответствует последней открытой и все скобки закрыты, иначе «Нет».",
    "lang": "csharp",
    "starter": "string text = Console.ReadLine()!;\nMyStack<char> stack = new();\n// проверьте скобки\n\nclass MyStack<T>\n{\n    private List<T> items = [];\n    public int Count => items.Count;\n\n    public void Push(T item) => items.Add(item);\n\n    public bool TryPop(out T? item)\n    {\n        // верните верхний элемент\n        item = default;\n        return false;\n    }\n}",
    "solution": "string text = Console.ReadLine()!;\nMyStack<char> stack = new();\nbool ok = true;\nforeach (char c in text)\n{\n    if (c == '(') stack.Push(')');\n    else if (c == '[') stack.Push(']');\n    else if (c == '{') stack.Push('}');\n    else if (c == ')' || c == ']' || c == '}')\n    {\n        if (!stack.TryPop(out char expected) || expected != c)\n        {\n            ok = false;\n            break;\n        }\n    }\n}\nConsole.WriteLine(ok && stack.Count == 0 ? \"Да\" : \"Нет\");\n\nclass MyStack<T>\n{\n    private List<T> items = [];\n    public int Count => items.Count;\n\n    public void Push(T item) => items.Add(item);\n\n    public bool TryPop(out T? item)\n    {\n        if (items.Count == 0)\n        {\n            item = default;\n            return false;\n        }\n        item = items[^1];\n        items.RemoveAt(items.Count - 1);\n        return true;\n    }\n}",
    "method": "Для открывающей скобки кладём в стек ту закрывающую, которую ждём. Пришла закрывающая — она должна совпасть с верхней. Параметр out обязан получить значение при любом исходе, для пустого стека подходит default. В конце стек должен остаться пустым, иначе что-то не закрыли.",
    "tests": [
     {
      "input": "(a[1] + {b})",
      "expected": "Да"
     },
     {
      "input": "([)]",
      "expected": "Нет"
     },
     {
      "input": "((x)",
      "expected": "Нет"
     }
    ]
   },
   {
    "q": "Напишите класс History<T>, который помнит только последние k значений. Метод Add добавляет значение, а если их стало больше k, забывает самое старое. Используйте его для чисел: после каждого нового числа выводите среднее последних k.\n\n\nВходные данные:\nВ первой строке — k (от 1 до 100). Во второй — целые числа через пробел (от 1 до 1000 чисел, от -1000 до 1000).\n\nВыходные данные:\nПосле каждого числа отдельная строка — среднее не более чем k последних чисел с двумя знаками после точки.",
    "lang": "csharp",
    "starter": "int k = int.Parse(Console.ReadLine()!);\nHistory<int> history = new(k);\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    history.Add(int.Parse(s));\n    // посчитайте среднее значений history.Items\n}\n\nclass History<T>(int limit)\n{\n    private List<T> items = [];\n    public IEnumerable<T> Items => items;\n    public int Count => items.Count;\n    // метод Add\n}",
    "solution": "int k = int.Parse(Console.ReadLine()!);\nHistory<int> history = new(k);\nforeach (string s in Console.ReadLine()!.Split(' '))\n{\n    history.Add(int.Parse(s));\n    int sum = 0;\n    foreach (int x in history.Items) sum += x;\n    Console.WriteLine($\"{(double)sum / history.Count:F2}\");\n}\n\nclass History<T>(int limit)\n{\n    private List<T> items = [];\n    public IEnumerable<T> Items => items;\n    public int Count => items.Count;\n\n    public void Add(T item)\n    {\n        items.Add(item);\n        if (items.Count > limit) items.RemoveAt(0);\n    }\n}",
    "method": "Класс не знает, что внутри числа: он только хранит последние значения, а среднее считает программа. Поэтому его можно взять и для строк, и для сообщений чата. Свойство Items отдаёт коллекцию как IEnumerable<T>: перебрать можно, добавить в обход правила — нет.",
    "tests": [
     {
      "input": "3\n1 2 3 4",
      "expected": "1.00\n1.50\n2.00\n3.00"
     },
     {
      "input": "1\n5 -5",
      "expected": "5.00\n-5.00"
     },
     {
      "input": "5\n1 2",
      "expected": "1.00\n1.50"
     }
    ]
   },
   {
    "q": "Напишите класс Repository<T> для хранения любых объектов с номером. Ограничение: T реализует IEntity со свойством Id. Методы: Add — добавить, false при повторном Id; Find — найти или вернуть default; Remove — удалить, true при успехе. Проверьте его на классе User.\n\n\nВходные данные:\nВ первой строке — число команд n (от 1 до 1000). В следующих n строках: «add id имя», «find id» или «remove id». Id — целое число от 1 до 1000000.\n\nВыходные данные:\nДля каждой команды строка. add: «OK» или «Id занят». find: имя или «Не найден». remove: «OK» или «Не найден».",
    "lang": "csharp",
    "starter": "Repository<User> users = new();\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    int id = int.Parse(p[1]);\n    // выполните команду p[0]\n}\n\ninterface IEntity\n{\n    int Id { get; }\n}\n\nclass User(int id, string name) : IEntity\n{\n    public int Id { get; } = id;\n    public string Name { get; } = name;\n}\n\nclass Repository<T> where T : IEntity\n{\n    private Dictionary<int, T> items = new();\n    // Add, Find, Remove\n}",
    "solution": "Repository<User> users = new();\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    int id = int.Parse(p[1]);\n    Console.WriteLine(p[0] switch\n    {\n        \"add\" => users.Add(new User(id, p[2])) ? \"OK\" : \"Id занят\",\n        \"find\" => users.Find(id)?.Name ?? \"Не найден\",\n        _ => users.Remove(id) ? \"OK\" : \"Не найден\"\n    });\n}\n\ninterface IEntity\n{\n    int Id { get; }\n}\n\nclass User(int id, string name) : IEntity\n{\n    public int Id { get; } = id;\n    public string Name { get; } = name;\n}\n\nclass Repository<T> where T : IEntity\n{\n    private Dictionary<int, T> items = new();\n\n    public bool Add(T item) => items.TryAdd(item.Id, item);\n    public T? Find(int id) => items.GetValueOrDefault(id);\n    public bool Remove(int id) => items.Remove(id);\n}",
    "method": "Ограничение where T : IEntity позволяет обратиться к item.Id, хотя сам тип неизвестен. Для класса User значение по умолчанию — null, поэтому в программе удобно работает ?. вместе с ??. Завтра появится Product с номером, и хранилище менять не придётся.",
    "tests": [
     {
      "input": "5\nadd 1 Анна\nadd 1 Олег\nfind 1\nremove 1\nfind 1",
      "expected": "OK\nId занят\nАнна\nOK\nНе найден"
     },
     {
      "input": "1\nremove 7",
      "expected": "Не найден"
     },
     {
      "input": "3\nadd 5 Ия\nadd 6 Ян\nfind 6",
      "expected": "OK\nOK\nЯн"
     }
    ]
   },
   {
    "q": "Создавать объекты дорого, поэтому их используют повторно. Напишите класс Pool<T> с ограничениями IReusable и new(). Метод Get берёт из запаса последний возвращённый объект, а если запас пуст, создаёт новый через new T(). Метод Return вызывает у объекта Reset и кладёт его в запас.\n\n\nВходные данные:\nОдна строка — команды через пробел (от 1 до 1000): get — взять объект, дать ему следующий номер использования и запомнить; back — вернуть в запас объект, взятый последним. Команда back встречается, только если есть взятые объекты.\n\nВыходные данные:\nДля каждой команды get строка «объект N», где N — номер объекта по порядку создания. В последней строке — «Создано: k».",
    "lang": "csharp",
    "starter": "Pool<Bullet> pool = new();\nList<Bullet> taken = [];\nforeach (string cmd in Console.ReadLine()!.Split(' '))\n{\n    if (cmd == \"get\")\n    {\n        Bullet b = pool.Get();\n        b.InUse = true;\n        taken.Add(b);\n        Console.WriteLine($\"объект {b.Number}\");\n    }\n    else\n    {\n        pool.Return(taken[^1]);\n        taken.RemoveAt(taken.Count - 1);\n    }\n}\nConsole.WriteLine($\"Создано: {Bullet.Created}\");\n\ninterface IReusable\n{\n    void Reset();\n}\n\nclass Bullet : IReusable\n{\n    public static int Created { get; private set; }\n    public int Number { get; } = ++Created;\n    public bool InUse { get; set; }\n    public void Reset() => InUse = false;\n}\n\n// класс Pool<T>",
    "solution": "Pool<Bullet> pool = new();\nList<Bullet> taken = [];\nforeach (string cmd in Console.ReadLine()!.Split(' '))\n{\n    if (cmd == \"get\")\n    {\n        Bullet b = pool.Get();\n        b.InUse = true;\n        taken.Add(b);\n        Console.WriteLine($\"объект {b.Number}\");\n    }\n    else\n    {\n        pool.Return(taken[^1]);\n        taken.RemoveAt(taken.Count - 1);\n    }\n}\nConsole.WriteLine($\"Создано: {Bullet.Created}\");\n\ninterface IReusable\n{\n    void Reset();\n}\n\nclass Bullet : IReusable\n{\n    public static int Created { get; private set; }\n    public int Number { get; } = ++Created;\n    public bool InUse { get; set; }\n    public void Reset() => InUse = false;\n}\n\nclass Pool<T> where T : IReusable, new()\n{\n    private List<T> free = [];\n\n    public T Get()\n    {\n        if (free.Count == 0) return new T();\n        T item = free[^1];\n        free.RemoveAt(free.Count - 1);\n        return item;\n    }\n\n    public void Return(T item)\n    {\n        item.Reset();\n        free.Add(item);\n    }\n}",
    "method": "Без ограничения new() запись new T() не соберётся: у типа может не быть пустого конструктора. IReusable гарантирует метод Reset, который очищает следы прошлого использования. Берём с конца списка: так не приходится сдвигать остальные элементы.",
    "tests": [
     {
      "input": "get back get get",
      "expected": "объект 1\nобъект 1\nобъект 2\nСоздано: 2"
     },
     {
      "input": "get get get",
      "expected": "объект 1\nобъект 2\nобъект 3\nСоздано: 3"
     },
     {
      "input": "get get back back get",
      "expected": "объект 1\nобъект 2\nобъект 1\nСоздано: 2"
     }
    ]
   },
   {
    "q": "Напишите метод Sum с ограничением INumber<T>, который принимает массив строк, превращает их в числа типа T и складывает. Вызовите его для нужного типа.\n\n\nВходные данные:\nВ первой строке — тип: int, double или decimal. Во второй — числа этого типа через пробел (от 1 до 100), дробная часть отделена точкой. Сумма помещается в тип.\n\nВыходные данные:\nДве строки: сумма и сумма, умноженная на 2. Для int — обычная запись, для double и decimal — два знака после точки.",
    "lang": "csharp",
    "starter": "using System.Numerics;\n\nstring type = Console.ReadLine()!;\nstring[] parts = Console.ReadLine()!.Split(' ');\n// выберите тип, посчитайте сумму и выведите две строки\n\nT Sum<T>(string[] items) where T : INumber<T>\n{\n    T total = T.Zero;\n    // T.Parse(text, null) превращает строку в число\n    return total;\n}",
    "solution": "using System.Numerics;\n\nstring type = Console.ReadLine()!;\nstring[] parts = Console.ReadLine()!.Split(' ');\nif (type == \"int\")\n{\n    int s = Sum<int>(parts);\n    Console.WriteLine(s);\n    Console.WriteLine(s * 2);\n}\nelse if (type == \"double\")\n{\n    double s = Sum<double>(parts);\n    Console.WriteLine($\"{s:F2}\");\n    Console.WriteLine($\"{s * 2:F2}\");\n}\nelse\n{\n    decimal s = Sum<decimal>(parts);\n    Console.WriteLine($\"{s:F2}\");\n    Console.WriteLine($\"{s * 2:F2}\");\n}\n\nT Sum<T>(string[] items) where T : INumber<T>\n{\n    T total = T.Zero;\n    foreach (string item in items) total += T.Parse(item, null);\n    return total;\n}",
    "method": "Аргумент метода — строки, по ним тип T не угадать, поэтому его пишут явно: Sum<int>. Сложение и ноль даёт интерфейс INumber<T>. Один метод заменил три одинаковых.",
    "tests": [
     {
      "input": "int\n1 2 3",
      "expected": "6\n12"
     },
     {
      "input": "double\n1.5 2.25",
      "expected": "3.75\n7.50"
     },
     {
      "input": "decimal\n0.1 0.2 -1",
      "expected": "-0.70\n-1.40"
     }
    ]
   },
   {
    "q": "Есть классы Animal, Cat и Dog с весом. Напишите метод TotalWeight, который принимает IEnumerable<Animal>, и класс ByWeight с интерфейсом IComparer<Animal>. Используйте их для списков List<Cat> и List<Dog>, не копируя списки в List<Animal>.\n\n\nВходные данные:\nВ первой строке — веса котов через пробел, во второй — веса собак (в каждой строке от 1 до 100 целых чисел от 1 до 100).\n\nВыходные данные:\nДве строки: «Коты: веса по возрастанию, всего S» и «Собаки: веса по возрастанию, всего S». Веса разделены пробелом.",
    "lang": "csharp",
    "starter": "List<Cat> cats = [];\nforeach (string s in Console.ReadLine()!.Split(' ')) cats.Add(new Cat(int.Parse(s)));\nList<Dog> dogs = [];\nforeach (string s in Console.ReadLine()!.Split(' ')) dogs.Add(new Dog(int.Parse(s)));\n\n// отсортируйте списки через ByWeight и выведите результат\n\nint TotalWeight(IEnumerable<Animal> animals)\n{\n    return 0;\n}\n\nclass Animal(int weight)\n{\n    public int Weight { get; } = weight;\n    public override string ToString() => $\"{Weight}\";\n}\nclass Cat(int weight) : Animal(weight) { }\nclass Dog(int weight) : Animal(weight) { }\n\n// класс ByWeight",
    "solution": "List<Cat> cats = [];\nforeach (string s in Console.ReadLine()!.Split(' ')) cats.Add(new Cat(int.Parse(s)));\nList<Dog> dogs = [];\nforeach (string s in Console.ReadLine()!.Split(' ')) dogs.Add(new Dog(int.Parse(s)));\n\nByWeight order = new();\ncats.Sort(order);\ndogs.Sort(order);\nConsole.WriteLine($\"Коты: {string.Join(\" \", cats)}, всего {TotalWeight(cats)}\");\nConsole.WriteLine($\"Собаки: {string.Join(\" \", dogs)}, всего {TotalWeight(dogs)}\");\n\nint TotalWeight(IEnumerable<Animal> animals)\n{\n    int sum = 0;\n    foreach (Animal a in animals) sum += a.Weight;\n    return sum;\n}\n\nclass Animal(int weight)\n{\n    public int Weight { get; } = weight;\n    public override string ToString() => $\"{Weight}\";\n}\nclass Cat(int weight) : Animal(weight) { }\nclass Dog(int weight) : Animal(weight) { }\n\nclass ByWeight : IComparer<Animal>\n{\n    public int Compare(Animal? a, Animal? b) => a!.Weight.CompareTo(b!.Weight);\n}",
    "method": "TotalWeight только читает элементы, поэтому список котов подходит как IEnumerable<Animal>: это ковариантность. Сравнитель, наоборот, принимает животных, и ему можно дать котов: это контравариантность. Если бы метод требовал List<Animal>, программа не собралась бы.",
    "tests": [
     {
      "input": "5 3 4\n20 10",
      "expected": "Коты: 3 4 5, всего 12\nСобаки: 10 20, всего 30"
     },
     {
      "input": "1\n1",
      "expected": "Коты: 1, всего 1\nСобаки: 1, всего 1"
     },
     {
      "input": "7 7\n100 9 30",
      "expected": "Коты: 7 7, всего 14\nСобаки: 9 30 100, всего 139"
     }
    ]
   },
   {
    "q": "Напишите двоичное дерево поиска Tree<T>, где T можно сравнивать. У каждого узла значения слева меньше, справа больше; повторы не добавляются. Методы: Add — возвращает false для повтора, Items — список значений по возрастанию, Depth — глубина (число уровней). Программа строит дерево из чисел или из слов.\n\n\nВходные данные:\nВ первой строке — тип: int или string. Во второй — значения через пробел (от 1 до 1000): целые числа или слова из маленьких букв.\n\nВыходные данные:\nТри строки: значения по возрастанию через пробел, глубина дерева и число отброшенных повторов.",
    "lang": "csharp",
    "starter": "string type = Console.ReadLine()!;\nstring[] parts = Console.ReadLine()!.Split(' ');\nif (type == \"int\")\n{\n    List<int> nums = [];\n    foreach (string s in parts) nums.Add(int.Parse(s));\n    Show(nums);\n}\nelse Show(parts);\n\nvoid Show<T>(IEnumerable<T> values) where T : IComparable<T>\n{\n    // постройте Tree<T> и выведите три строки\n}\n\nclass Node<T>(T value)\n{\n    public T Value { get; } = value;\n    public Node<T>? Left { get; set; }\n    public Node<T>? Right { get; set; }\n}\n\nclass Tree<T> where T : IComparable<T>\n{\n    private Node<T>? root;\n    // Add, Items, Depth\n}",
    "solution": "string type = Console.ReadLine()!;\nstring[] parts = Console.ReadLine()!.Split(' ');\nif (type == \"int\")\n{\n    List<int> nums = [];\n    foreach (string s in parts) nums.Add(int.Parse(s));\n    Show(nums);\n}\nelse Show(parts);\n\nvoid Show<T>(IEnumerable<T> values) where T : IComparable<T>\n{\n    Tree<T> tree = new();\n    int repeats = 0;\n    foreach (T v in values)\n        if (!tree.Add(v)) repeats++;\n    Console.WriteLine(string.Join(\" \", tree.Items()));\n    Console.WriteLine(tree.Depth());\n    Console.WriteLine(repeats);\n}\n\nclass Node<T>(T value)\n{\n    public T Value { get; } = value;\n    public Node<T>? Left { get; set; }\n    public Node<T>? Right { get; set; }\n}\n\nclass Tree<T> where T : IComparable<T>\n{\n    private Node<T>? root;\n\n    public bool Add(T value)\n    {\n        if (root is null)\n        {\n            root = new Node<T>(value);\n            return true;\n        }\n        Node<T> node = root;\n        while (true)\n        {\n            int c = value.CompareTo(node.Value);\n            if (c == 0) return false;\n            Node<T>? next = c < 0 ? node.Left : node.Right;\n            if (next is null)\n            {\n                if (c < 0) node.Left = new Node<T>(value);\n                else node.Right = new Node<T>(value);\n                return true;\n            }\n            node = next;\n        }\n    }\n\n    public List<T> Items()\n    {\n        List<T> result = [];\n        Walk(root, result);\n        return result;\n    }\n\n    public int Depth() => Depth(root);\n\n    private static void Walk(Node<T>? node, List<T> result)\n    {\n        if (node is null) return;\n        Walk(node.Left, result);\n        result.Add(node.Value);\n        Walk(node.Right, result);\n    }\n\n    private static int Depth(Node<T>? node) =>\n        node is null ? 0 : 1 + Math.Max(Depth(node.Left), Depth(node.Right));\n}",
    "method": "При добавлении спускаемся от корня: меньше — налево, больше — направо, пока не найдём пустое место. Обход «левая часть, сам узел, правая часть» даёт значения по порядку. Тип T внутри дерева не важен, нужен только CompareTo, поэтому одно дерево служит и числам, и словам.",
    "tests": [
     {
      "input": "int\n5 3 8 1 3 9",
      "expected": "1 3 5 8 9\n3\n1"
     },
     {
      "input": "string\nмир дом мир",
      "expected": "дом мир\n2\n1"
     },
     {
      "input": "int\n1 2 3 4",
      "expected": "1 2 3 4\n4\n0"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Зачем нужны обобщения?",
    "o": [
     "Чтобы писать один код для разных типов",
     "Чтобы программа запускалась быстрее",
     "Чтобы хранить в списке всё подряд",
     "Чтобы не писать типы переменных"
    ],
    "a": 0,
    "e": "Тип становится параметром, а компилятор продолжает за ним следить."
   },
   {
    "q": "Чем List<int> лучше, чем List<object> для чисел?",
    "o": [
     "Нет упаковки, и типы проверяет компилятор",
     "Он хранит больше элементов",
     "Он сам сортирует числа",
     "В него можно добавить строку"
    ],
    "a": 0,
    "e": "Числа лежат без коробок, а чужой тип в список просто не попадёт."
   },
   {
    "q": "Почему вызов Last([5, 6, 7]) работает без <int>?",
    "o": [
     "Без скобок всегда подставляется int",
     "Метод вызывается для типа object",
     "Тип определяется во время работы",
     "Компилятор выводит тип из аргумента"
    ],
    "a": 3,
    "e": "Если по аргументам тип не угадать, его придётся указать явно."
   },
   {
    "q": "Какое ограничение разрешает вызвать a.CompareTo(b) для T?",
    "o": [
     "where T : class",
     "where T : struct",
     "where T : IComparable<T>",
     "where T : new()"
    ],
    "a": 2,
    "e": "Ограничение обещает, что у типа есть методы этого интерфейса."
   },
   {
    "q": "Что разрешает ограничение where T : new()?",
    "o": [
     "Сравнивать значения через ==",
     "Создавать объекты записью new T()",
     "Хранить в T значение null",
     "Наследоваться от типа T"
    ],
    "a": 1,
    "e": "Ограничение требует открытый конструктор без параметров."
   },
   {
    "q": "Чему равно default(T), если T — это int?",
    "o": [
     "0",
     "null",
     "-1",
     "Ошибке компиляции"
    ],
    "a": 0,
    "e": "Для чисел значение по умолчанию — ноль, для классов — null."
   },
   {
    "q": "Почему List<Cat> нельзя присвоить переменной List<Animal>?",
    "o": [
     "В список котов попала бы собака",
     "Список котов занимает больше места",
     "Cat не является наследником Animal",
     "Списки вообще нельзя присваивать"
    ],
    "a": 0,
    "e": "Через List<Animal> можно вызвать Add с любым животным, и список котов испортился бы."
   },
   {
    "q": "Что означает out в interface ISource<out T>?",
    "o": [
     "T только возвращается из методов",
     "T нужно передавать со словом ref",
     "T может быть только числом",
     "Методы ничего не возвращают"
    ],
    "a": 0,
    "e": "Поэтому ISource<string> можно использовать там, где ждут ISource<object>."
   },
   {
    "q": "Какой интерфейс позволяет складывать значения типа T?",
    "o": [
     "IComparable<T>",
     "IEnumerable<T>",
     "IDisposable",
     "INumber<T>"
    ],
    "a": 3,
    "e": "Он описывает арифметику, сравнения, T.Zero и T.One."
   },
   {
    "q": "Когда обобщённый метод не нужен?",
    "o": [
     "Когда метод всегда работает с одним типом",
     "Когда код повторяется для трёх типов",
     "Когда тип элемента заранее неизвестен",
     "Когда метод возвращает значение"
    ],
    "a": 0,
    "e": "Лишний параметр типа только усложняет чтение."
   }
  ]
 }
]);
