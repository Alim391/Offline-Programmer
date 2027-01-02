addLessons("csharp", [
 {
  "id": "cs-7-2",
  "body": "## Постановка задачи\nВ этом уроке вы соберёте целую программу: систему заказов маленького магазина. Здесь пригодится почти всё, чему вы научились: классы, коллекции, LINQ, сопоставление с образцом, результат вместо исключений, тесты. Проект растёт по шагам: в теории — основа, в задачах вы дописываете части, а десятая задача — готовая система.\n\nСначала выясняем, что должна уметь программа. Разговор с владельцем магазина превращаем в короткие требования:\n- менеджер добавляет товары: код, цена, остаток на складе;\n- покупатель создаёт заказ и кладёт в него товары, склад при этом резервирует их;\n- заказ можно оплатить, отправить или отменить;\n- от 1000 и выше действует скидка 10 %;\n- нужен отчёт: выручка и самые популярные товары.\n\nНе менее важны вопросы о границах. Можно ли менять оплаченный заказ? Нет. Можно ли отменить отправленный? Нет. Что если товара не хватает? Отказать и ничего не менять. Каждый ответ станет правилом в коде и тестом.\n\nИнтерфейс простой — текстовые команды:\n```text\nproduct tea 250 10       добавить товар\norder Анна               создать заказ, ответ: номер\nadd 1 tea 2              положить товар в заказ\npay 1 / ship 1 / cancel 1\nreport\n```\n### План частей\nДелим программу так, чтобы каждую часть можно было понять отдельно:\n- **модель**: товар, строка заказа, заказ и его правила;\n- **склад и служба заказов**: действия, в которых участвуют несколько объектов;\n- **разбор команд**: текст превращается в объекты;\n- **отчёты**: только чтение;\n- **оболочка**: цикл ввода и вывода.\n\nМодель не знает о командах, а команды не содержат правил. Позже консоль можно заменить на веб-API, не трогая остальное.\n\n## Модель предметной области\nНачинаем с существительных из требований. Деньги храним в `decimal`: в `double` копейки теряются. Строка заказа запоминает **цену в момент покупки**: если завтра чай подорожает, старый заказ измениться не должен.\n```csharp\nvar order = new Order(1, \"Анна\");\norder.Add(\"tea\", 250m, 2);\norder.Add(\"cup\", 300m, 1);\norder.Add(\"tea\", 250m, 1);\nConsole.WriteLine($\"{order.Lines.Count} строки, сумма {order.Sum}\"); // 2 строки, сумма 1050\n\nrecord OrderLine(string Sku, decimal Price, int Count)\n{\n    public decimal Sum => Price * Count;\n}\n\nclass Order(int id, string customer)\n{\n    private readonly List<OrderLine> _lines = [];\n    public int Id { get; } = id;\n    public string Customer { get; } = customer;\n    public IReadOnlyList<OrderLine> Lines => _lines;\n    public decimal Sum => _lines.Sum(l => l.Sum);\n\n    public void Add(string sku, decimal price, int count)\n    {\n        int i = _lines.FindIndex(l => l.Sku == sku);\n        if (i < 0) _lines.Add(new OrderLine(sku, price, count));\n        else _lines[i] = _lines[i] with { Count = _lines[i].Count + count };\n    }\n}\n```\nОбратите внимание на три решения:\n- список скрыт, наружу отдаётся `IReadOnlyList`, поэтому добавить строку можно только через `Add`;\n- сумма не хранится, а вычисляется, значит не может разойтись со строками;\n- повторный товар не создаёт вторую строку, а увеличивает количество.\n\nСлово **Sku** — принятое в торговле имя для кода товара.\n\n### Жизнь заказа\nУ заказа четыре состояния: New, Paid, Shipped, Cancelled. Разрешённые переходы удобно собрать в одном месте и записать таблицей:\n```csharp\nConsole.WriteLine(Next(Status.New, \"pay\"));      // Paid\nConsole.WriteLine(Next(Status.New, \"ship\") is null); // True\n\nStatus? Next(Status now, string action) => (now, action) switch\n{\n    (Status.New, \"pay\") => Status.Paid,\n    (Status.Paid, \"ship\") => Status.Shipped,\n    (Status.New or Status.Paid, \"cancel\") => Status.Cancelled,\n    _ => null,\n};\n\nenum Status { New, Paid, Shipped, Cancelled }\n```\nВсё, что не перечислено, запрещено. Это надёжнее, чем россыпь `if`: новый статус не получит лишних прав случайно.\n\n## Разбор команд\nПользователь вводит текст, а текст бывает любым. Граница программы — единственное место, где его проверяют. Дальше идут уже правильные объекты. Каждой команде соответствует `record`, а образцы списков делают разбор наглядным:\n```csharp\nforeach (string text in new[] { \"add 1 tea 2\", \"add 1 tea много\", \"fly\" })\n    Console.WriteLine(Parse(text));\n// Add { OrderId = 1, Sku = tea, Count = 2 }\n// Bad { Reason = неверная команда: add }\n// Bad { Reason = неизвестная команда: fly }\n\nCommand Parse(string line) => line.Split(' ', StringSplitOptions.RemoveEmptyEntries) switch\n{\n    [\"add\", var id, var sku, var n] when int.TryParse(id, out int i) && int.TryParse(n, out int c) && c > 0\n        => new Add(i, sku, c),\n    [\"pay\", var id] when int.TryParse(id, out int i) => new Pay(i),\n    [\"add\" or \"pay\", ..] => new Bad($\"неверная команда: {line.Split(' ')[0]}\"),\n    [var name, ..] => new Bad($\"неизвестная команда: {name}\"),\n    [] => new Bad(\"пустая строка\"),\n};\n\nabstract record Command;\nrecord Add(int OrderId, string Sku, int Count) : Command;\nrecord Pay(int OrderId) : Command;\nrecord Bad(string Reason) : Command;\n```\nОбразец `[\"add\", var id, var sku, var n]` подходит только массиву из четырёх элементов с первым словом add. Условие `when` проверяет числа. Отрицательное количество отсекается здесь же: без этой проверки команда «add 1 tea -5» увеличила бы склад.\n\nЦены читайте с `CultureInfo.InvariantCulture`, иначе на русской системе «12.50» не прочитается.\n\n## Бизнес-правила и ошибки\nНехватка товара — ожидаемая ситуация, поэтому возвращаем результат, а не бросаем исключение. Главное правило службы: **сначала проверить всё, потом менять**. Если сначала уменьшить остаток, а потом обнаружить, что заказ уже оплачен, данные испортятся.\n```csharp\nvar shop = new Shop();\nshop.Stock[\"tea\"] = 5;\nshop.Open.Add(1);\nConsole.WriteLine(shop.Reserve(1, \"tea\", 3)); // готово\nConsole.WriteLine(shop.Reserve(1, \"tea\", 3)); // не хватает товара: есть 2\nConsole.WriteLine(shop.Reserve(9, \"tea\", 1)); // нет открытого заказа 9\n\nclass Shop\n{\n    public Dictionary<string, int> Stock { get; } = [];\n    public HashSet<int> Open { get; } = [];\n\n    public string Reserve(int orderId, string sku, int count)\n    {\n        if (!Open.Contains(orderId)) return $\"нет открытого заказа {orderId}\";\n        if (!Stock.TryGetValue(sku, out int have)) return $\"неизвестный товар {sku}\";\n        if (have < count) return $\"не хватает товара: есть {have}\";\n        Stock[sku] = have - count; // меняем только после всех проверок\n        return \"готово\";\n    }\n}\n```\nХорошее сообщение говорит, что случилось и что с этим делать: «есть 2» полезнее, чем «ошибка».\n\n### Скидки\nСегодня скидка одна, завтра появятся промокоды и праздники. Паттерн Strategy здесь — просто список функций, из которых берём самую выгодную покупателю:\n```csharp\nList<Func<decimal, int, decimal>> rules =\n[\n    (sum, count) => sum >= 1000 ? sum * 0.10m : 0, // крупный заказ\n    (sum, count) => count >= 10 ? 150m : 0,         // много штук\n];\ndecimal Discount(decimal sum, int count) => rules.Max(r => r(sum, count));\nConsole.WriteLine($\"{Discount(1200, 12):F2}\"); // 150.00\nConsole.WriteLine($\"{Discount(3000, 2):F2}\");  // 300.00\n```\nОкругляйте деньги явно и в одном месте: `Math.Round(x, 2, MidpointRounding.AwayFromZero)`. Без последнего аргумента 0,125 превратится в 0,12: по умолчанию половина округляется к чётной цифре.\n\n## Отчёты через LINQ\nОтчёт ничего не меняет, поэтому это чистая функция от списка заказов. Перед кодом ответьте: какие заказы считать? Отменённые и неоплаченные — точно нет.\n```csharp\nList<Sale> sales =\n[\n    new(\"Анна\", \"tea\", 500m, 2, true), new(\"Олег\", \"cup\", 300m, 1, true),\n    new(\"Анна\", \"cup\", 600m, 2, true), new(\"Мира\", \"tea\", 250m, 1, false),\n];\nvar paid = sales.Where(s => s.Paid).ToList();\nConsole.WriteLine($\"Выручка: {paid.Sum(s => s.Sum)}\"); // Выручка: 1400\nforeach (var g in paid.GroupBy(s => s.Sku)\n                      .OrderByDescending(g => g.Sum(s => s.Count)).ThenBy(g => g.Key))\n    Console.WriteLine($\"{g.Key}: {g.Sum(s => s.Count)}\");\n// cup: 3\n// tea: 2\n\nrecord Sale(string Customer, string Sku, decimal Sum, int Count, bool Paid);\n```\nВторое условие сортировки обязательно: без него порядок при равенстве зависел бы от порядка ввода, и отчёт нельзя было бы сравнить с прошлым. Строку «Анна» в двух заказах объединит другая группировка — по `Customer`, вы напишете её в задаче.\n\n## Тесты и развитие\nПравила отделены от консоли, поэтому проверяются без неё. В настоящем проекте это xUnit, а здесь хватит маленького метода:\n```csharp\nint failed = 0;\nCheck(\"скидка с 1000\", Total(1000m), 900m);\nCheck(\"без скидки\", Total(999.99m), 999.99m);\nCheck(\"пустой заказ\", Total(0m), 0m);\nConsole.WriteLine($\"ошибок: {failed}\"); // ошибок: 0\n\ndecimal Total(decimal sum) => sum >= 1000 ? sum * 0.9m : sum;\nvoid Check(string name, decimal actual, decimal expected)\n{\n    if (actual == expected) return;\n    failed++;\n    Console.WriteLine($\"{name}: ждали {expected}, получили {actual}\");\n}\n```\nПроверяйте прежде всего **границы**: ровно 1000, чуть меньше, ноль. И каждую найденную ошибку сначала повторите тестом, затем исправляйте.\n\n### Сохранение\nПока всё живёт в памяти. Простейший следующий шаг — записать состояние в JSON через `JsonSerializer`, затем перейти на базу. Для этого доступ к заказам прячут за интерфейсом `IOrders` с методами `Find` и `Save`: служба не заметит замены.\n\n### Куда развивать проект\n- Перенесите модель и службу в библиотеку `Orders.Domain`, а консоль оставьте отдельным проектом.\n- Добавьте проект тестов на xUnit.\n- Подключите EF Core с SQLite.\n- Сделайте веб-API: команда `add` станет `POST /orders/1/lines`.\n- Добавьте вход с JWT, журнал и Dockerfile.\n\nКаждый шаг делайте так, чтобы программа продолжала работать. Такой проект с понятным README — хорошая первая работа в портфолио.\n\n## Типичные ошибки\n- Писать всё сразу и запустить через неделю. Двигайтесь маленькими работающими шагами.\n- Хранить сумму отдельно от строк заказа.\n- Менять данные до окончания проверок.\n- Печатать в консоль изнутри модели.\n\n## Итоги\n- Требования и границы выясняют до кода.\n- Модель сама охраняет свои правила и не знает о вводе и выводе.\n- Разбор команд превращает текст в проверенные объекты.\n- Сначала проверки, потом изменения.\n- Отчёты — чистые функции на LINQ.\n- Тесты на границы дают спокойно развивать проект.",
  "tasks": [
   {
    "q": "Шаг 1. Строка заказа. Создайте record OrderLine с кодом товара, ценой и количеством и вычисляемым свойством Sum. Выведите строку чека.\n\n\nВходные данные:\nОдна строка: код товара, цена (дробное число с точкой) и количество (целое от 1 до 1000) через пробел.\n\nВыходные данные:\nОдна строка вида «tea x3 = 751.50», сумма с двумя знаками после точки.",
    "lang": "csharp",
    "starter": "using System.Globalization;\n\nstring[] p = Console.ReadLine()!.Split(' ');\ndecimal price = decimal.Parse(p[1], CultureInfo.InvariantCulture);\n// создайте OrderLine и выведите чек\n\nrecord OrderLine(string Sku, decimal Price, int Count)\n{\n    // свойство Sum\n}",
    "solution": "using System.Globalization;\n\nstring[] p = Console.ReadLine()!.Split(' ');\ndecimal price = decimal.Parse(p[1], CultureInfo.InvariantCulture);\nvar line = new OrderLine(p[0], price, int.Parse(p[2]));\nConsole.WriteLine($\"{line.Sku} x{line.Count} = {line.Sum:F2}\");\n\nrecord OrderLine(string Sku, decimal Price, int Count)\n{\n    public decimal Sum => Price * Count;\n}",
    "method": "Сумма вычисляется при каждом обращении, поэтому всегда соответствует цене и количеству. Тип decimal хранит копейки точно. InvariantCulture гарантирует, что точка будет понята на любом компьютере.",
    "tests": [
     {
      "input": "tea 250.50 3",
      "expected": "tea x3 = 751.50"
     },
     {
      "input": "cup 0.1 3",
      "expected": "cup x3 = 0.30"
     },
     {
      "input": "book 1999 1",
      "expected": "book x1 = 1999.00"
     }
    ]
   },
   {
    "q": "Шаг 2. Заказ. Напишите класс Order, который собирает товары. Повторный товар не создаёт новую строку, а увеличивает количество. Количество 0 удаляет строку с этим товаром, если она есть. Список строк наружу отдавайте только для чтения.\n\n\nВходные данные:\nДо конца ввода строки: код товара, цена (целое число) и количество (от 0 до 100) через пробел. Цена одного товара не меняется.\n\nВыходные данные:\nСтроки заказа в порядке первого добавления в виде «tea x3 = 750». Последняя строка — «Итого: » и сумма.",
    "lang": "csharp",
    "starter": "var order = new Order();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    order.Add(p[0], decimal.Parse(p[1]), int.Parse(p[2]));\n}\nforeach (OrderLine l in order.Lines) Console.WriteLine($\"{l.Sku} x{l.Count} = {l.Sum}\");\nConsole.WriteLine($\"Итого: {order.Sum}\");\n\nrecord OrderLine(string Sku, decimal Price, int Count)\n{\n    public decimal Sum => Price * Count;\n}\n\nclass Order\n{\n    // скрытый список, свойства Lines и Sum, метод Add\n}",
    "solution": "var order = new Order();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    order.Add(p[0], decimal.Parse(p[1]), int.Parse(p[2]));\n}\nforeach (OrderLine l in order.Lines) Console.WriteLine($\"{l.Sku} x{l.Count} = {l.Sum}\");\nConsole.WriteLine($\"Итого: {order.Sum}\");\n\nrecord OrderLine(string Sku, decimal Price, int Count)\n{\n    public decimal Sum => Price * Count;\n}\n\nclass Order\n{\n    private readonly List<OrderLine> _lines = [];\n    public IReadOnlyList<OrderLine> Lines => _lines;\n    public decimal Sum => _lines.Sum(l => l.Sum);\n\n    public void Add(string sku, decimal price, int count)\n    {\n        int i = _lines.FindIndex(l => l.Sku == sku);\n        if (count == 0)\n        {\n            if (i >= 0) _lines.RemoveAt(i);\n        }\n        else if (i < 0) _lines.Add(new OrderLine(sku, price, count));\n        else _lines[i] = _lines[i] with { Count = _lines[i].Count + count };\n    }\n}",
    "method": "FindIndex возвращает -1, если товара ещё нет. OrderLine неизменяем, поэтому вместо правки кладём на то же место копию с новым количеством. Порядок строк при этом сохраняется.",
    "tests": [
     {
      "input": "tea 250 2\ncup 300 1\ntea 250 1",
      "expected": "tea x3 = 750\ncup x1 = 300\nИтого: 1050"
     },
     {
      "input": "tea 250 2\ncup 300 1\ntea 250 0\npen 15 0",
      "expected": "cup x1 = 300\nИтого: 300"
     },
     {
      "input": "pen 15 1\npen 15 0\npen 15 4",
      "expected": "pen x4 = 60\nИтого: 60"
     }
    ]
   },
   {
    "q": "Шаг 3. Слова команды. Имена покупателей могут содержать пробелы, поэтому их берут в двойные кавычки. Напишите метод Tokens, который делит строку на слова: пробелы внутри кавычек сохраняются, сами кавычки убираются. Лишние пробелы между словами пропускаются.\n\n\nВходные данные:\nОдна непустая строка — команда.\n\nВыходные данные:\nКаждое слово в отдельной строке в квадратных скобках. Если кавычка не закрыта, одна строка «Ошибка: кавычка не закрыта».",
    "lang": "csharp",
    "starter": "using System.Text;\n\nList<string>? words = Tokens(Console.ReadLine()!);\nif (words == null) Console.WriteLine(\"Ошибка: кавычка не закрыта\");\nelse foreach (string w in words) Console.WriteLine($\"[{w}]\");\n\nList<string>? Tokens(string text)\n{\n    var result = new List<string>();\n    // идите по символам; помните, внутри ли вы кавычек\n    return result;\n}",
    "solution": "using System.Text;\n\nList<string>? words = Tokens(Console.ReadLine()!);\nif (words == null) Console.WriteLine(\"Ошибка: кавычка не закрыта\");\nelse foreach (string w in words) Console.WriteLine($\"[{w}]\");\n\nList<string>? Tokens(string text)\n{\n    var result = new List<string>();\n    var word = new StringBuilder();\n    bool quoted = false, started = false;\n    foreach (char c in text)\n    {\n        if (c == '\"')\n        {\n            quoted = !quoted;\n            started = true;\n        }\n        else if (c == ' ' && !quoted)\n        {\n            if (started) result.Add(word.ToString());\n            word.Clear();\n            started = false;\n        }\n        else\n        {\n            word.Append(c);\n            started = true;\n        }\n    }\n    if (quoted) return null;\n    if (started) result.Add(word.ToString());\n    return result;\n}",
    "method": "Идём по символам и помним два флага: внутри кавычек и началось ли слово. Второй нужен, чтобы пустые кавычки дали пустое слово, а лишние пробелы — ничего. После цикла не забудьте последнее слово.",
    "tests": [
     {
      "input": "order \"Анна Каримова\"",
      "expected": "[order]\n[Анна Каримова]"
     },
     {
      "input": "add   1  tea 2",
      "expected": "[add]\n[1]\n[tea]\n[2]"
     },
     {
      "input": "order \"Олег",
      "expected": "Ошибка: кавычка не закрыта"
     }
    ]
   },
   {
    "q": "Шаг 4. Разбор команд. Превратите строку в объект-команду с помощью образцов списков. Команды: «product код цена остаток» (цена от 1, остаток от 0), «order имя», «add номер код количество» (количество от 1), «pay номер». Все числа целые.\n\n\nВходные данные:\nДо конца ввода строки, слова разделены одним пробелом. Строки не пустые.\n\nВыходные данные:\nДля правильной команды — её record (его печатает ToString сам). Для известной команды с неверными данными — «Ошибка: неверная команда имя», для неизвестной — «Ошибка: неизвестная команда имя».",
    "lang": "csharp",
    "starter": "string? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    try\n    {\n        Console.WriteLine(Parse(line));\n    }\n    catch (FormatException e)\n    {\n        Console.WriteLine($\"Ошибка: {e.Message}\");\n    }\n}\n\nCommand Parse(string line) => line.Split(' ') switch\n{\n    [\"order\", var name] => new CreateOrder(name),\n    // остальные образцы\n    [var name, ..] => throw new FormatException($\"неизвестная команда {name}\"),\n    [] => throw new FormatException(\"пустая строка\"),\n};\n\nabstract record Command;\nrecord AddProduct(string Sku, int Price, int Stock) : Command;\nrecord CreateOrder(string Customer) : Command;\nrecord AddLine(int OrderId, string Sku, int Count) : Command;\nrecord Pay(int OrderId) : Command;",
    "solution": "string? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    try\n    {\n        Console.WriteLine(Parse(line));\n    }\n    catch (FormatException e)\n    {\n        Console.WriteLine($\"Ошибка: {e.Message}\");\n    }\n}\n\nCommand Parse(string line) => line.Split(' ') switch\n{\n    [\"product\", var sku, var a, var b]\n        when int.TryParse(a, out int price) && price >= 1 && int.TryParse(b, out int stock) && stock >= 0\n        => new AddProduct(sku, price, stock),\n    [\"order\", var name] => new CreateOrder(name),\n    [\"add\", var a, var sku, var b]\n        when int.TryParse(a, out int id) && int.TryParse(b, out int count) && count >= 1\n        => new AddLine(id, sku, count),\n    [\"pay\", var a] when int.TryParse(a, out int id) => new Pay(id),\n    [\"product\" or \"order\" or \"add\" or \"pay\", ..]\n        => throw new FormatException($\"неверная команда {line.Split(' ')[0]}\"),\n    [var name, ..] => throw new FormatException($\"неизвестная команда {name}\"),\n    [] => throw new FormatException(\"пустая строка\"),\n};\n\nabstract record Command;\nrecord AddProduct(string Sku, int Price, int Stock) : Command;\nrecord CreateOrder(string Customer) : Command;\nrecord AddLine(int OrderId, string Sku, int Count) : Command;\nrecord Pay(int OrderId) : Command;",
    "method": "Образцы проверяются сверху вниз: сначала правильные формы, затем известные имена с любым хвостом, затем всё остальное. Если условие when не выполнено, проверка идёт дальше. Дальше этой границы программа работает только с правильными данными.",
    "tests": [
     {
      "input": "product tea 250 10\norder Анна\nadd 1 tea 2\npay 1",
      "expected": "AddProduct { Sku = tea, Price = 250, Stock = 10 }\nCreateOrder { Customer = Анна }\nAddLine { OrderId = 1, Sku = tea, Count = 2 }\nPay { OrderId = 1 }"
     },
     {
      "input": "add 1 tea -5\nadd 1 tea\npay один\nrefund 1",
      "expected": "Ошибка: неверная команда add\nОшибка: неверная команда add\nОшибка: неверная команда pay\nОшибка: неизвестная команда refund"
     },
     {
      "input": "product tea 0 5\nproduct tea 5 0\norder",
      "expected": "Ошибка: неверная команда product\nAddProduct { Sku = tea, Price = 5, Stock = 0 }\nОшибка: неверная команда order"
     }
    ]
   },
   {
    "q": "Шаг 5. Жизнь заказа. Действия: pay (New в Paid), ship (Paid в Shipped), cancel (New или Paid в Cancelled). Остальное запрещено и состояние не меняет. Если отменяют оплаченный заказ, покупателю нужно вернуть деньги.\n\n\nВходные данные:\nПервая строка — сумма заказа (целое число). Вторая строка — действия через пробел. Сначала заказ в состоянии New.\n\nВыходные данные:\nДля каждого действия новое состояние или строка «нельзя: действие в состоянии Имя». При отмене оплаченного заказа строка «Cancelled, вернуть сумма».",
    "lang": "csharp",
    "starter": "",
    "solution": "int sum = int.Parse(Console.ReadLine()!);\nvar status = Status.New;\nforeach (string action in Console.ReadLine()!.Split(' '))\n{\n    Status? next = Next(status, action);\n    if (next == null)\n    {\n        Console.WriteLine($\"нельзя: {action} в состоянии {status}\");\n        continue;\n    }\n    bool refund = status == Status.Paid && next == Status.Cancelled;\n    status = next.Value;\n    Console.WriteLine(refund ? $\"{status}, вернуть {sum}\" : $\"{status}\");\n}\n\nStatus? Next(Status now, string action) => (now, action) switch\n{\n    (Status.New, \"pay\") => Status.Paid,\n    (Status.Paid, \"ship\") => Status.Shipped,\n    (Status.New or Status.Paid, \"cancel\") => Status.Cancelled,\n    _ => null,\n};\n\nenum Status { New, Paid, Shipped, Cancelled }",
    "method": "Все разрешённые переходы видны в одном выражении switch, а null означает запрет. О возврате денег решаем до смены состояния: потом уже не узнать, был ли заказ оплачен.",
    "tests": [
     {
      "input": "500\npay ship cancel",
      "expected": "Paid\nShipped\nнельзя: cancel в состоянии Shipped"
     },
     {
      "input": "1200\nship pay cancel pay",
      "expected": "нельзя: ship в состоянии New\nPaid\nCancelled, вернуть 1200\nнельзя: pay в состоянии Cancelled"
     },
     {
      "input": "70\ncancel cancel",
      "expected": "Cancelled\nнельзя: cancel в состоянии Cancelled"
     }
    ]
   },
   {
    "q": "Шаг 6. Склад. Заказ приходит целиком: список товаров с количеством. Зарезервировать нужно всё или ничего. Один товар может встретиться в заказе несколько раз, тогда количества складываются. Если чего-то не хватает, перечислите все недостающие товары.\n\n\nВходные данные:\nПервая строка — склад в виде код=остаток через пробел. Затем до конца ввода заказы: код:количество через пробел. Товара может не быть на складе, тогда его остаток 0.\n\nВыходные данные:\nДля каждого заказа «ok» или «не хватает: » и коды с нехваткой в виде код(сколько не хватает) через пробел по алфавиту. В конце склад в исходном порядке в виде код=остаток.",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] start = Console.ReadLine()!.Split(' ');\nvar stock = start.Select(x => x.Split('=')).ToDictionary(p => p[0], p => int.Parse(p[1]));\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var need = line.Split(' ')\n        .Select(x => x.Split(':'))\n        .GroupBy(p => p[0], p => int.Parse(p[1]))\n        .ToDictionary(g => g.Key, g => g.Sum());\n    var missing = need\n        .Select(n => (Sku: n.Key, Lack: n.Value - stock.GetValueOrDefault(n.Key)))\n        .Where(m => m.Lack > 0)\n        .OrderBy(m => m.Sku, StringComparer.Ordinal)\n        .ToList();\n    if (missing.Count > 0)\n    {\n        Console.WriteLine(\"не хватает: \" + string.Join(' ', missing.Select(m => $\"{m.Sku}({m.Lack})\")));\n        continue;\n    }\n    foreach (var (sku, count) in need) stock[sku] -= count;\n    Console.WriteLine(\"ok\");\n}\nConsole.WriteLine(string.Join(' ', start.Select(x => x.Split('=')[0]).Select(s => $\"{s}={stock[s]}\")));",
    "method": "Сначала складываем повторы: по отдельности 3 и 3 прошли бы проверку при остатке 5, а вместе нет. Затем проверяем всё и только потом меняем склад. Покупателю полезно увидеть сразу все недостающие товары, а не по одному.",
    "tests": [
     {
      "input": "tea=5 cup=2\ntea:3 cup:1\ntea:3 cup:2\ntea:2",
      "expected": "ok\nне хватает: cup(1) tea(1)\nok\ntea=0 cup=1"
     },
     {
      "input": "pen=5\npen:3 pen:3\npen:2 pen:3",
      "expected": "не хватает: pen(1)\nok\npen=0"
     },
     {
      "input": "a=1\na:1 zzz:4",
      "expected": "не хватает: zzz(4)\na=1"
     }
    ]
   },
   {
    "q": "Шаг 7. Скидки. Действует самая выгодная для покупателя из скидок: 10 % при сумме от 1000; 150 при количестве товаров от 10; промокод. Промокоды: SALE5 — 5 %, MINUS200 — 200. Неизвестный промокод не действует. Скидка не может быть больше суммы. Скидка округляется до копеек, половина копейки — вверх.\n\n\nВходные данные:\nДо конца ввода строки: сумма (дробное число с точкой), количество товаров и промокод (или знак -) через пробел.\n\nВыходные данные:\nДля каждой строки «скидка к_оплате» — два числа через пробел с двумя знаками после точки.",
    "lang": "csharp",
    "starter": "using System.Globalization;\n\nvar promo = new Dictionary<string, Func<decimal, decimal>>\n{\n    [\"SALE5\"] = sum => sum * 0.05m,\n    // MINUS200\n};\n// прочитайте строки и посчитайте лучшую скидку",
    "solution": "using System.Globalization;\n\nvar promo = new Dictionary<string, Func<decimal, decimal>>\n{\n    [\"SALE5\"] = sum => sum * 0.05m,\n    [\"MINUS200\"] = sum => 200m,\n};\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    decimal sum = decimal.Parse(p[0], CultureInfo.InvariantCulture);\n    int count = int.Parse(p[1]);\n    decimal[] offers =\n    [\n        sum >= 1000 ? sum * 0.10m : 0,\n        count >= 10 ? 150m : 0,\n        promo.TryGetValue(p[2], out var rule) ? rule(sum) : 0,\n    ];\n    decimal discount = Math.Min(offers.Max(), sum);\n    discount = Math.Round(discount, 2, MidpointRounding.AwayFromZero);\n    Console.WriteLine($\"{discount:F2} {sum - discount:F2}\");\n}",
    "method": "Каждая скидка — отдельное правило, новое добавляется одной строкой. Ноль означает «не подходит», поэтому достаточно взять максимум. Ограничение суммой не даёт цене стать отрицательной. Округление выполняем один раз, в конце.",
    "tests": [
     {
      "input": "1000 2 -\n999.99 10 -",
      "expected": "100.00 900.00\n150.00 849.99"
     },
     {
      "input": "1500 1 MINUS200\n150 1 MINUS200\n100 1 HELLO",
      "expected": "200.00 1300.00\n150.00 0.00\n0.00 100.00"
     },
     {
      "input": "10.10 1 SALE5\n4000 12 SALE5",
      "expected": "0.51 9.59\n400.00 3600.00"
     }
    ]
   },
   {
    "q": "Шаг 8. Отчёты. По списку заказов постройте отчёт с помощью LINQ. Учитываются только заказы в состоянии Paid и Shipped.\n\n\nВходные данные:\nДо конца ввода строки: покупатель, состояние (New, Paid, Shipped или Cancelled) и товары в виде код:цена:количество, всё через пробел. Цены и количества — целые числа.\n\nВыходные данные:\nСтрока «Выручка: s». Строка «Средний чек: a» с двумя знаками после точки (0.00, если заказов нет). Затем покупатели в виде «имя: сумма» по убыванию суммы, при равенстве по имени. Затем строка «Лучший товар: код (штук)» — наибольшее число проданных штук, при равенстве первый по алфавиту; если продаж нет, знак - вместо кода и скобок.",
    "lang": "csharp",
    "starter": "var orders = new List<Order>();\n// прочитайте заказы\n\nrecord Line(string Sku, int Price, int Count);\nrecord Order(string Customer, string Status, List<Line> Lines)\n{\n    public int Sum => Lines.Sum(l => l.Price * l.Count);\n}",
    "solution": "var orders = new List<Order>();\nstring? text;\nwhile ((text = Console.ReadLine()) != null)\n{\n    string[] p = text.Split(' ');\n    var lines = p.Skip(2).Select(x => x.Split(':'))\n        .Select(x => new Line(x[0], int.Parse(x[1]), int.Parse(x[2]))).ToList();\n    orders.Add(new Order(p[0], p[1], lines));\n}\nvar sold = orders.Where(o => o.Status is \"Paid\" or \"Shipped\").ToList();\nConsole.WriteLine($\"Выручка: {sold.Sum(o => o.Sum)}\");\nConsole.WriteLine($\"Средний чек: {sold.Select(o => (decimal)o.Sum).DefaultIfEmpty(0).Average():F2}\");\n\nvar customers = sold.GroupBy(o => o.Customer)\n    .Select(g => (Name: g.Key, Sum: g.Sum(o => o.Sum)))\n    .OrderByDescending(c => c.Sum).ThenBy(c => c.Name, StringComparer.Ordinal);\nforeach (var c in customers) Console.WriteLine($\"{c.Name}: {c.Sum}\");\n\nstring best = sold.SelectMany(o => o.Lines)\n    .GroupBy(l => l.Sku)\n    .Select(g => (Sku: g.Key, Count: g.Sum(l => l.Count)))\n    .OrderByDescending(x => x.Count).ThenBy(x => x.Sku, StringComparer.Ordinal)\n    .Select(x => $\"{x.Sku} ({x.Count})\")\n    .FirstOrDefault(\"-\");\nConsole.WriteLine($\"Лучший товар: {best}\");\n\nrecord Line(string Sku, int Price, int Count);\nrecord Order(string Customer, string Status, List<Line> Lines)\n{\n    public int Sum => Lines.Sum(l => l.Price * l.Count);\n}",
    "method": "Отбор выполняем один раз и дальше работаем с готовым списком sold. SelectMany превращает заказы в общий список строк. Average от пустой последовательности бросает исключение, поэтому подставляем ноль через DefaultIfEmpty. Второй ключ сортировки делает отчёт одинаковым при каждом запуске.",
    "tests": [
     {
      "input": "Anna Paid tea:250:2 cup:300:1\nOleg Shipped cup:300:2\nAnna Paid pen:15:2\nMira New tea:250:100",
      "expected": "Выручка: 1430\nСредний чек: 476.67\nAnna: 830\nOleg: 600\nЛучший товар: cup (3)"
     },
     {
      "input": "Anna Cancelled tea:250:2",
      "expected": "Выручка: 0\nСредний чек: 0.00\nЛучший товар: -"
     },
     {
      "input": "Bob Paid b:10:5\nAda Shipped a:10:5",
      "expected": "Выручка: 100\nСредний чек: 50.00\nAda: 50\nBob: 50\nЛучший товар: a (5)"
     }
    ]
   },
   {
    "q": "Шаг 9. Сохранение. Состояние хранится в JSON. Загрузите заказы, выполните команды оплаты и снова сохраните. Команда «pay номер» меняет статус New на Paid, иначе выводится «отказ номер» (в том числе когда такого заказа нет).\n\n\nВходные данные:\nПервая строка — JSON-массив заказов с полями id, customer, status (текст New или Paid) и total (целое число). Затем до конца ввода команды pay.\n\nВыходные данные:\nСтроки «отказ номер» по мере выполнения. Последняя строка — JSON-массив с теми же полями в том же порядке, без пробелов и переносов.",
    "lang": "csharp",
    "starter": "using System.Text.Json;\nusing System.Text.Json.Serialization;\n\nvar options = new JsonSerializerOptions(JsonSerializerDefaults.Web);\noptions.Converters.Add(new JsonStringEnumConverter());\nList<Order> orders = JsonSerializer.Deserialize<List<Order>>(Console.ReadLine()!, options)!;\n// выполните команды и выведите JsonSerializer.Serialize(orders, options)\n\nenum Status { New, Paid }\nclass Order\n{\n    public int Id { get; set; }\n    public string Customer { get; set; } = \"\";\n    public Status Status { get; set; }\n    public int Total { get; set; }\n}",
    "solution": "using System.Text.Json;\nusing System.Text.Json.Serialization;\n\nvar options = new JsonSerializerOptions(JsonSerializerDefaults.Web);\noptions.Converters.Add(new JsonStringEnumConverter());\nList<Order> orders = JsonSerializer.Deserialize<List<Order>>(Console.ReadLine()!, options)!;\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    int id = int.Parse(line.Split(' ')[1]);\n    Order? order = orders.Find(o => o.Id == id);\n    if (order is { Status: Status.New }) order.Status = Status.Paid;\n    else Console.WriteLine($\"отказ {id}\");\n}\nConsole.WriteLine(JsonSerializer.Serialize(orders, options));\n\nenum Status { New, Paid }\nclass Order\n{\n    public int Id { get; set; }\n    public string Customer { get; set; } = \"\";\n    public Status Status { get; set; }\n    public int Total { get; set; }\n}",
    "method": "JsonSerializerDefaults.Web пишет имена полей с маленькой буквы, а JsonStringEnumConverter хранит статус словом: число стало бы непонятным, если позже изменить порядок в enum. Образец { Status: Status.New } сразу проверяет и null, и состояние.",
    "tests": [
     {
      "input": "[{\"id\":1,\"customer\":\"Anna\",\"status\":\"New\",\"total\":500},{\"id\":2,\"customer\":\"Oleg\",\"status\":\"Paid\",\"total\":70}]\npay 1\npay 2",
      "expected": "отказ 2\n[{\"id\":1,\"customer\":\"Anna\",\"status\":\"Paid\",\"total\":500},{\"id\":2,\"customer\":\"Oleg\",\"status\":\"Paid\",\"total\":70}]"
     },
     {
      "input": "[]\npay 1",
      "expected": "отказ 1\n[]"
     },
     {
      "input": "[{\"id\":7,\"customer\":\"Mira\",\"status\":\"New\",\"total\":0}]\npay 7\npay 7\npay 8",
      "expected": "отказ 7\nотказ 8\n[{\"id\":7,\"customer\":\"Mira\",\"status\":\"Paid\",\"total\":0}]"
     }
    ]
   },
   {
    "q": "Шаг 10. Вся система. Команды: «product код цена остаток», «order имя», «add номер код количество», «pay номер», «ship номер», «cancel номер», «report». Заказы нумеруются с 1. Товар резервируется при add, при cancel возвращается на склад. При оплате от суммы 1000 и выше отнимается 10 %, результат запоминается как оплаченная сумма. Выручка — оплаченные суммы заказов в состоянии Paid и Shipped.\n\nПравила и тексты ошибок, проверяются в таком порядке: «нет заказа номер»; «нельзя в состоянии Имя» (add и pay — только New, ship — только Paid, cancel — New или Paid); для add — «нет товара код», затем «не хватает, есть k»; для pay — «заказ пуст».\n\n\nВходные данные:\nДо конца ввода команды, по одной в строке. Формат команд всегда правильный, имена без пробелов, цены и количества — целые положительные числа. Каждый товар добавляется один раз.\n\nВыходные данные:\nНа каждую команду одна строка: product — «ok»; order — «заказ номер»; add — «сумма s» (сумма заказа без скидки); pay — «оплачено s.ss»; ship и cancel — новое состояние; report — «выручка s.ss, заказов k», где k — число заказов в выручке. Ошибка — «ошибка: » и текст.",
    "lang": "csharp",
    "starter": "var service = new OrderService();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    try\n    {\n        Console.WriteLine(Run(line.Split(' ')));\n    }\n    catch (RuleException e)\n    {\n        Console.WriteLine($\"ошибка: {e.Message}\");\n    }\n}\n\nstring Run(string[] p) => p switch\n{\n    [\"order\", var name] => $\"заказ {service.Create(name).Id}\",\n    // остальные команды\n    _ => throw new RuleException(\"неизвестная команда\"),\n};\n\nclass RuleException(string message) : Exception(message);\nenum Status { New, Paid, Shipped, Cancelled }\n// Product, Order, OrderService",
    "solution": "var service = new OrderService();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    try\n    {\n        Console.WriteLine(Run(line.Split(' ')));\n    }\n    catch (RuleException e)\n    {\n        Console.WriteLine($\"ошибка: {e.Message}\");\n    }\n}\n\nstring Run(string[] p)\n{\n    switch (p)\n    {\n        case [\"product\", var sku, var price, var stock]:\n            service.AddProduct(sku, int.Parse(price), int.Parse(stock));\n            return \"ok\";\n        case [\"order\", var name]:\n            return $\"заказ {service.Create(name).Id}\";\n        case [\"add\", var id, var sku, var count]:\n            return $\"сумма {service.AddLine(int.Parse(id), sku, int.Parse(count)).Sum}\";\n        case [\"pay\", var id]:\n            return $\"оплачено {service.Pay(int.Parse(id)).Paid:F2}\";\n        case [\"ship\", var id]:\n            return $\"{service.Ship(int.Parse(id)).Status}\";\n        case [\"cancel\", var id]:\n            return $\"{service.Cancel(int.Parse(id)).Status}\";\n        case [\"report\"]:\n            var (sum, count2) = service.Report();\n            return $\"выручка {sum:F2}, заказов {count2}\";\n        default:\n            throw new RuleException(\"неизвестная команда\");\n    }\n}\n\nclass RuleException(string message) : Exception(message);\n\nenum Status { New, Paid, Shipped, Cancelled }\n\nclass Product(int price, int stock)\n{\n    public int Price { get; } = price;\n    public int Stock { get; private set; } = stock;\n    public void Take(int count)\n    {\n        if (count > Stock) throw new RuleException($\"не хватает, есть {Stock}\");\n        Stock -= count;\n    }\n    public void Return(int count) => Stock += count;\n}\n\nclass Order(int id, string customer)\n{\n    private readonly List<(Product Product, int Price, int Count)> _lines = [];\n    public int Id { get; } = id;\n    public string Customer { get; } = customer;\n    public Status Status { get; private set; } = Status.New;\n    public decimal Paid { get; private set; }\n    public int Sum => _lines.Sum(l => l.Price * l.Count);\n\n    public void Require(params Status[] allowed)\n    {\n        if (!allowed.Contains(Status)) throw new RuleException($\"нельзя в состоянии {Status}\");\n    }\n    public void Add(Product product, int count)\n    {\n        Require(Status.New);\n        product.Take(count);\n        _lines.Add((product, product.Price, count));\n    }\n    public void Pay()\n    {\n        Require(Status.New);\n        if (_lines.Count == 0) throw new RuleException(\"заказ пуст\");\n        Paid = Sum >= 1000 ? Sum * 0.9m : Sum;\n        Status = Status.Paid;\n    }\n    public void Ship()\n    {\n        Require(Status.Paid);\n        Status = Status.Shipped;\n    }\n    public void Cancel()\n    {\n        Require(Status.New, Status.Paid);\n        foreach (var l in _lines) l.Product.Return(l.Count);\n        Status = Status.Cancelled;\n    }\n}\n\nclass OrderService\n{\n    private readonly Dictionary<string, Product> _products = [];\n    private readonly List<Order> _orders = [];\n\n    public void AddProduct(string sku, int price, int stock) => _products[sku] = new Product(price, stock);\n\n    public Order Create(string customer)\n    {\n        var order = new Order(_orders.Count + 1, customer);\n        _orders.Add(order);\n        return order;\n    }\n    public Order AddLine(int id, string sku, int count)\n    {\n        Order order = Find(id);\n        order.Require(Status.New);\n        if (!_products.TryGetValue(sku, out Product? product)) throw new RuleException($\"нет товара {sku}\");\n        order.Add(product, count);\n        return order;\n    }\n    public Order Pay(int id) { Order o = Find(id); o.Pay(); return o; }\n    public Order Ship(int id) { Order o = Find(id); o.Ship(); return o; }\n    public Order Cancel(int id) { Order o = Find(id); o.Cancel(); return o; }\n\n    public (decimal Sum, int Count) Report()\n    {\n        var sold = _orders.Where(o => o.Status is Status.Paid or Status.Shipped).ToList();\n        return (sold.Sum(o => o.Paid), sold.Count);\n    }\n    private Order Find(int id) => id >= 1 && id <= _orders.Count\n        ? _orders[id - 1]\n        : throw new RuleException($\"нет заказа {id}\");\n}",
    "method": "Каждый класс охраняет свои правила: Product — остаток, Order — состояние, служба находит объекты. Здесь удобно одно своё исключение RuleException: его ловит только оболочка, а настоящие ошибки программы не скрываются. Можно сделать то же через Result. Порядок проверок взят из условия: сначала состояние заказа, затем товар. Сравните длину частей: правила занимают половину программы, а ввод и вывод — несколько строк, которые легко заменить на веб-API.",
    "tests": [
     {
      "input": "product tea 250 10\nproduct cup 300 2\norder Anna\nadd 1 tea 2\nadd 1 cup 2\npay 1\nship 1\ncancel 1\nreport",
      "expected": "ok\nok\nзаказ 1\nсумма 500\nсумма 1100\nоплачено 990.00\nShipped\nошибка: нельзя в состоянии Shipped\nвыручка 990.00, заказов 1"
     },
     {
      "input": "product pen 15 5\norder Oleg\npay 1\nadd 1 pen 4\norder Mira\nadd 2 pen 2\ncancel 1\nadd 2 pen 2\npay 2\nreport",
      "expected": "ok\nзаказ 1\nошибка: заказ пуст\nсумма 60\nзаказ 2\nошибка: не хватает, есть 1\nCancelled\nсумма 30\nоплачено 30.00\nвыручка 30.00, заказов 1"
     },
     {
      "input": "pay 3\norder A\nadd 1 book 1\ncancel 1\nadd 1 book 1\nship 1\nreport",
      "expected": "ошибка: нет заказа 3\nзаказ 1\nошибка: нет товара book\nCancelled\nошибка: нельзя в состоянии Cancelled\nошибка: нельзя в состоянии Cancelled\nвыручка 0.00, заказов 0"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что делают до начала написания кода?",
    "o": [
     "Выбирают цвет окна",
     "Пишут тесты производительности",
     "Выясняют требования и граничные случаи",
     "Разворачивают микросервисы"
    ],
    "a": 2,
    "e": "Ответы на вопросы о границах потом становятся правилами и тестами."
   },
   {
    "q": "Почему строка заказа хранит цену, а не только код товара?",
    "o": [
     "Цена товара может измениться, а старый заказ — нет",
     "Так быстрее работает поиск",
     "Иначе record не скомпилируется",
     "Цена нужна для сортировки"
    ],
    "a": 0,
    "e": "Заказ фиксирует условия, на которых была сделана покупка."
   },
   {
    "q": "Почему Order.Sum вычисляется, а не хранится в поле?",
    "o": [
     "Поля нельзя читать снаружи",
     "Сумма не сможет разойтись со строками заказа",
     "Вычисление экономит память компьютера",
     "Так требует тип decimal"
    ],
    "a": 1,
    "e": "Один источник данных — меньше способов получить противоречие."
   },
   {
    "q": "Какой тип выбрать для денег?",
    "o": [
     "double",
     "float",
     "decimal",
     "string"
    ],
    "a": 2,
    "e": "decimal хранит десятичные дроби точно, а double — приблизительно."
   },
   {
    "q": "Где проверяют, что количество в команде — положительное число?",
    "o": [
     "При построении отчёта",
     "При выводе ответа",
     "На границе, при разборе команды",
     "Нигде, пользователь не ошибётся"
    ],
    "a": 2,
    "e": "Дальше границы программа работает уже с проверенными объектами."
   },
   {
    "q": "Что соответствует образцу [\"pay\", var id]?",
    "o": [
     "Любой массив, где есть слово pay",
     "Строка pay без аргументов",
     "Массив ровно из двух элементов, первый — pay",
     "Массив из двух любых элементов"
    ],
    "a": 2,
    "e": "Без среза .. образец списка требует точной длины."
   },
   {
    "q": "Почему сначала выполняют все проверки, а потом меняют данные?",
    "o": [
     "Так код короче",
     "Отказ на середине не оставит данные испорченными",
     "Компилятор этого требует",
     "Проверки после изменений запрещены в C#"
    ],
    "a": 1,
    "e": "Действие должно выполниться целиком или не выполниться совсем."
   },
   {
    "q": "Какие заказы попадают в выручку нашей системы?",
    "o": [
     "Все созданные",
     "Оплаченные и отправленные",
     "Только отправленные",
     "Новые и отменённые"
    ],
    "a": 1,
    "e": "Новые ещё не оплачены, а за отменённые деньги возвращают."
   },
   {
    "q": "Какой тест полезнее всего для скидки «от 1000»?",
    "o": [
     "Сумма 5000",
     "Сумма 10",
     "Случайная сумма",
     "Суммы 999.99 и 1000"
    ],
    "a": 3,
    "e": "Ошибки чаще всего прячутся на границе: >= вместо > и наоборот."
   },
   {
    "q": "Что придётся менять при замене консоли на веб-API?",
    "o": [
     "Классы Order и Product",
     "Только оболочку, которая принимает команды",
     "Правила скидок",
     "Всю программу целиком"
    ],
    "a": 1,
    "e": "Правила не знают, откуда пришла команда, поэтому остаются прежними."
   }
  ]
 },
 {
  "id": "cs-7-3",
  "body": "## Чем занят .NET-разработчик\nНаписать новый код — лишь часть работы. Много времени уходит на чтение чужого кода, уточнение задач, проверку изменений коллег, поиск причин сбоев. Этот урок собирает то, что ценят на собеседовании и в первый год работы.\n\nОбычный день задачи выглядит так: прочитать описание и задать вопросы, создать ветку в Git, написать код и тесты, открыть запрос на слияние (pull request), исправить замечания, проследить за выпуском. Уровни отличаются не числом известных слов, а самостоятельностью: junior решает понятную задачу с подсказками, middle ведёт её сам, senior выбирает решение и отвечает за последствия.\n\n## Частые вопросы собеседования\nОтвечайте по схеме: короткое определение, зачем это нужно, пример из своей практики. Если не знаете — скажите честно и порассуждайте вслух.\n\n**Чем class отличается от struct?** Класс — ссылочный тип: при присваивании копируется ссылка. Структура — значимый: копируется всё содержимое. Структуры хороши для маленьких неизменяемых данных.\n\n**Чем IEnumerable отличается от IQueryable?** Первый перебирает объекты в памяти, второй хранит описание запроса, которое EF Core переводит в SQL.\n\n**Что делает await?** Не блокирует поток, а освобождает его: метод приостанавливается и продолжится, когда задача закончится. Новый поток при этом не создаётся.\n\n**Зачем нужен using?** Он вызывает `Dispose` даже при исключении и сразу освобождает файл или соединение, не дожидаясь сборщика мусора.\n\n**Что такое Singleton, Scoped и Transient?** Один объект на приложение, один на запрос, новый при каждом обращении. Классическая ошибка — Scoped-контекст базы внутри Singleton.\n\n**Как работает Dictionary?** По `GetHashCode` выбирает корзину, внутри сравнивает через `Equals`. Поэтому эти методы переопределяют вместе:\n```csharp\nvar good = new Dictionary<Point, string> { [new Point(1, 2)] = \"дом\" };\nConsole.WriteLine(good.ContainsKey(new Point(1, 2))); // True\nvar bad = new Dictionary<Cell, string> { [new Cell(1, 2)] = \"дом\" };\nConsole.WriteLine(bad.ContainsKey(new Cell(1, 2)));   // False\n\nrecord Point(int X, int Y);                 // сравнение по значению\nclass Cell(int x, int y) { public int X = x, Y = y; } // сравнение по ссылке\n```\nНа практической части обычно дают задачу на массивы или строки и просят оценить сложность, а ещё SQL-запрос и обсуждение: «как бы вы сделали сокращатель ссылок?». В таком обсуждении сначала выясняют нагрузку и требования, потом рисуют части.\n\n> Готовьте два-три рассказа о своих проектах: что было трудно, какие были варианты, что вы выбрали и почему. Итоговый проект этого курса подойдёт.\n\n## Ловушки языка\nЭти примеры любят спрашивать, но важнее то, что они правда встречаются в коде.\n\n### Переменная цикла в лямбде\nЛямбда захватывает саму переменную, а не её значение. У `for` переменная одна на все шаги, у `foreach` — новая на каждом:\n```csharp\nvar actions = new List<Func<int>>();\nfor (int i = 0; i < 3; i++) actions.Add(() => i);\nConsole.WriteLine(string.Join(' ', actions.Select(a => a()))); // 3 3 3\n\nactions.Clear();\nfor (int i = 0; i < 3; i++) { int copy = i; actions.Add(() => copy); }\nConsole.WriteLine(string.Join(' ', actions.Select(a => a()))); // 0 1 2\n```\n### Отложенный LINQ\nЗапрос — не результат, а рецепт. Он выполнится при переборе, причём каждый раз заново:\n```csharp\nvar numbers = new List<int> { 1, 2, 3 };\nvar big = numbers.Where(n => n > 1);\nvar fixedList = numbers.Where(n => n > 1).ToList();\nnumbers.Add(10);\nConsole.WriteLine($\"{big.Count()} {fixedList.Count}\"); // 3 2\n```\n### Округление и деление\nПо умолчанию `Math.Round` округляет половину к **чётному** числу:\n```csharp\nConsole.WriteLine($\"{Math.Round(2.5)} {Math.Round(3.5)}\"); // 2 4\nConsole.WriteLine(Math.Round(2.5, MidpointRounding.AwayFromZero)); // 3\nConsole.WriteLine(5 / 2 * 2.0); // 4\n```\n### Копия структуры\nСвойство и элемент `List<T>` возвращают копию структуры, и правка копии пропадает. Поэтому структуры делают неизменяемыми (`readonly record struct`).\n```csharp\nvar list = new List<Counter> { new() };\nCounter c = list[0]; // копия\nc.Value++;\nConsole.WriteLine($\"{c.Value} {list[0].Value}\"); // 1 0\n\nstruct Counter { public int Value; }\n```\n### Ещё несколько\n- `throw;` сохраняет путь ошибки, а `throw ex;` начинает его заново и прячет причину.\n- Нельзя менять список внутри `foreach` по нему: будет `InvalidOperationException`.\n- `DateTime.Now` зависит от часового пояса. Храните `DateTimeOffset.UtcNow`, а местное время считайте при показе.\n- `string.ToLower()` зависит от языка системы. Для сравнения берите `StringComparison.OrdinalIgnoreCase`.\n- `async void` допустим только в обработчиках событий: исключение из него не поймать.\n- `HttpClient` не создают на каждый запрос, а берут из `IHttpClientFactory`.\n\n## Чтение чужого кода\nВ первый рабочий день перед вами будет проект на сотни файлов. Читать его подряд бесполезно. Лучше идти по следу:\n- запустите проект и тесты по README;\n- откройте `Program.cs`: какие службы и маршруты зарегистрированы;\n- выберите одну возможность и пройдите её от маршрута до базы;\n- запишите непонятные слова предметной области и спросите;\n- посмотрите историю файла через `git log` и `git blame`: причина странной строки часто в описании изменения.\n\nСообщение об исключении тоже надо уметь читать. **Трассировка стека** идёт сверху вниз: наверху место падения, ниже — кто его вызвал.\n```text\nSystem.NullReferenceException: Object reference not set to an instance of an object.\n   at System.Linq.Enumerable.Sum(...)\n   at Shop.Orders.PriceService.Total(Order order) in PriceService.cs:line 42\n   at Shop.Web.OrderEndpoints.Get(Int32 id) in OrderEndpoints.cs:line 17\n```\nНайдите самую верхнюю строку **своего** проекта, здесь это `PriceService.cs:line 42`. Почти всегда начинать надо с неё.\n\nПрежде чем менять старый код без тестов, напишите тесты, которые фиксируют его нынешнее поведение, даже странное. Потом меняйте маленькими шагами. Такое изменение без новых возможностей называется **рефакторингом**.\n\n## Code review\nПеред слиянием изменения читает коллега. Это не экзамен: вместе находят ошибки и делятся знаниями.\n\nНа что смотреть, от важного к мелкому:\n- решает ли код задачу и учтены ли края;\n- безопасность: параметры в SQL, проверка прав, секреты;\n- ошибки: пустой `catch`, забытый `await`, `.Result`;\n- данные: N+1, транзакции, отмена через `CancellationToken`;\n- есть ли тесты;\n- понятны ли имена. Пробелы и скобки пусть проверяет программа.\n\nПосмотрите на код до и после замечаний:\n```csharp\nConsole.WriteLine(Discount(\"VIP\", 100)); // 80.0\nConsole.WriteLine(Discount(\"vip\", 100)); // 80.0\n\n// было: if (t.ToLower() == \"vip\") { return p * 0.8; } else { return p; }\ndecimal Discount(string customerType, decimal price)\n{\n    const decimal VipRate = 0.8m;\n    bool isVip = customerType.Equals(\"VIP\", StringComparison.OrdinalIgnoreCase);\n    return isVip ? price * VipRate : price;\n}\n```\nКак писать замечания: говорите о коде, а не о человеке, объясняйте причину и предлагайте вариант. «Здесь будет запрос на каждый заказ, может, добавим Include?» лучше, чем «это плохо». Мелочи помечайте словом «необязательно». Автору: держите изменение небольшим, до нескольких сотен строк, и опишите, что и зачем сделано.\n\n## Чек-лист готового сервиса\nПеред выпуском пройдите по списку:\n- **Код**: сборка без предупреждений, тесты проходят в CI.\n- **Безопасность**: HTTPS, проверка ввода, права на каждом маршруте, секреты вне репозитория, `dotnet list package --vulnerable` ничего не находит.\n- **Данные**: миграции проверены на копии, резервная копия есть и её **пробовали восстановить**.\n- **Надёжность**: тайм-ауты и повторы для внешних вызовов, корректная остановка, health checks.\n- **Наблюдение**: структурный журнал, метрики, трассировка (OpenTelemetry), оповещения.\n- **Выпуск**: понятно, как откатиться на прошлую версию.\n\nСкорость ответа оценивают не средним, а **перцентилями**. p95 = 300 мс значит, что 95 % запросов уложились в 300 мс. Среднее скрывает медленные ответы:\n```csharp\nint[] ms = [20, 21, 22, 23, 24, 25, 26, 27, 28, 2000];\nConsole.WriteLine(ms.Average());           // 221.6\nint[] sorted = ms.Order().ToArray();\nint P(int p) => sorted[(int)Math.Ceiling(p / 100.0 * sorted.Length) - 1];\nConsole.WriteLine($\"{P(50)} {P(95)}\");     // 24 2000\n```\nПочти все получают ответ за 25 мс, а среднее говорит о 221. Перцентили показывают правду: обычно быстро, но есть очень медленные.\n\n## План развития\nВерсии выходят каждый ноябрь. Чётные — **LTS** с поддержкой три года, нечётные — **STS** с поддержкой два года. .NET 10 вышла в ноябре 2025 года как LTS, .NET 11 — в ноябре 2026 года как STS, и обе поддерживаются до ноября 2028 года. Для спокойного проекта берут LTS.\n\nКуда двигаться после курса:\n- первый месяц: доведите итоговый проект до веб-API с базой и тестами, выложите на GitHub с README;\n- затем закрепите основы вокруг C#: SQL, Git, HTTP, Docker, основы Linux;\n- решайте по одной алгоритмической задаче в день, этого хватит;\n- читайте официальную документацию Microsoft Learn и исходный код .NET, он открыт;\n- разберите чужой открытый проект и предложите маленькое исправление;\n- откликайтесь на вакансии, когда подходите на 60–70 %, остальному учатся на работе.\n\nПомощники на основе ИИ пишут код быстро, но отвечаете за него вы. Читайте каждую строку, запускайте тесты и не отправляйте им чужие секреты.\n\n> Один законченный проект ценнее десяти начатых. Лучше сделать меньше, но с тестами, описанием и работающим запуском.\n\n## Итоги\n- На собеседовании важны ясные объяснения и рассказ о своём проекте.\n- Ловушки: захват переменной `for`, отложенный LINQ, округление к чётному, копия структуры.\n- Чужой код читают по следу одной возможности, трассировку — с верхней своей строки.\n- Ревью начинается с правильности и безопасности, а не с пробелов.\n- Готовый сервис наблюдаем, защищён и умеет откатываться.\n- Вы прошли путь от первой строки до архитектуры. Дальше растут через проекты.",
  "tasks": [
   {
    "q": "Классический вопрос на собеседовании. Для чисел от a до b выведите Fizz, если число делится на 3, Buzz — если на 5, FizzBuzz — если и на 3, и на 5, иначе само число.\n\n\nВходные данные:\nДва целых числа через пробел: a и b (от 1 до 1000, a не больше b).\n\nВыходные данные:\nОтветы для всех чисел через пробел в одной строке.",
    "lang": "csharp",
    "starter": "int[] p = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\n// переберите числа от p[0] до p[1]",
    "solution": "int[] p = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nvar words = Enumerable.Range(p[0], p[1] - p[0] + 1).Select(n => (n % 3, n % 5) switch\n{\n    (0, 0) => \"FizzBuzz\",\n    (0, _) => \"Fizz\",\n    (_, 0) => \"Buzz\",\n    _ => n.ToString(),\n});\nConsole.WriteLine(string.Join(' ', words));",
    "method": "Случай с обоими делителями проверяют первым, иначе сработает Fizz. Второй аргумент Enumerable.Range — количество чисел, а не последнее число: это частая ошибка на единицу.",
    "tests": [
     {
      "input": "1 5",
      "expected": "1 2 Fizz 4 Buzz"
     },
     {
      "input": "14 16",
      "expected": "14 FizzBuzz 16"
     },
     {
      "input": "9 10",
      "expected": "Fizz Buzz"
     }
    ]
   },
   {
    "q": "Исправьте ошибку коллеги. Список кнопок создаётся в цикле, каждая должна печатать свой номер, умноженный на k. Сейчас все печатают одно и то же. Исправьте код так, чтобы лямбды по-прежнему сохранялись в список и вызывались после цикла.\n\n\nВходные данные:\nДва целых числа через пробел: количество кнопок n (от 1 до 100) и k (от 1 до 100).\n\nВыходные данные:\nЧисла в строках: k, 2k, 3k и так далее до n умножить на k.",
    "lang": "csharp",
    "starter": "int[] p = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint n = p[0], k = p[1];\nvar buttons = new List<Action>();\nfor (int i = 1; i <= n; i++)\n{\n    buttons.Add(() => Console.WriteLine(i * k));\n}\nforeach (Action click in buttons) click();",
    "solution": "int[] p = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint n = p[0], k = p[1];\nvar buttons = new List<Action>();\nfor (int i = 1; i <= n; i++)\n{\n    int number = i;\n    buttons.Add(() => Console.WriteLine(number * k));\n}\nforeach (Action click in buttons) click();",
    "method": "Переменная цикла for одна на все шаги, и к моменту вызова она уже равна n + 1. Копия number создаётся заново на каждом шаге, поэтому каждая лямбда помнит свою. Переменная k общая, но она не меняется.",
    "tests": [
     {
      "input": "3 10",
      "expected": "10\n20\n30"
     },
     {
      "input": "1 7",
      "expected": "7"
     },
     {
      "input": "2 1",
      "expected": "1\n2"
     }
    ]
   },
   {
    "q": "Найдите причину расхождения в отчёте. Одна программа округляет суммы до целых методом Math.Round по умолчанию (половина — к чётному), другая — половину от нуля. Сравните итоги двух способов.\n\n\nВходные данные:\nОдна строка — дробные числа с точкой через пробел.\n\nВыходные данные:\nТри строки: сумма чисел, округлённых первым способом; сумма чисел, округлённых вторым; количество чисел, для которых способы дали разный результат.",
    "lang": "csharp",
    "starter": "",
    "solution": "using System.Globalization;\n\ndecimal[] a = Console.ReadLine()!.Split(' ')\n    .Select(x => decimal.Parse(x, CultureInfo.InvariantCulture)).ToArray();\ndecimal first = 0, second = 0;\nint different = 0;\nforeach (decimal x in a)\n{\n    decimal even = Math.Round(x, 0, MidpointRounding.ToEven);\n    decimal away = Math.Round(x, 0, MidpointRounding.AwayFromZero);\n    first += even;\n    second += away;\n    if (even != away) different++;\n}\nConsole.WriteLine(first);\nConsole.WriteLine(second);\nConsole.WriteLine(different);",
    "method": "Способы расходятся только на точной половине и только если целая часть чётная: 2.5 даёт 2 и 3, а 3.5 в обоих случаях 4. Округление к чётному не накапливает ошибку в одну сторону, поэтому его и выбрали по умолчанию. Берём decimal, чтобы половина была точной.",
    "tests": [
     {
      "input": "0.5 1.5 2.5",
      "expected": "4\n6\n2"
     },
     {
      "input": "-2.5 3.5",
      "expected": "2\n1\n1"
     },
     {
      "input": "1.2 7.9 10",
      "expected": "19\n19\n0"
     }
    ]
   },
   {
    "q": "Прочитайте трассировку исключения. Найдите самую верхнюю строку, которая относится к проекту Shop: имя метода в ней начинается с «Shop.». С неё начинают поиск ошибки.\n\n\nВходные данные:\nПервая строка — «Тип: сообщение». Дальше до конца ввода строки вида «at Имя.Метода in Файл.cs:line 42» или «at Имя.Метода» без файла. У строк проекта Shop файл есть всегда, в имени файла нет пробелов.\n\nВыходные данные:\nДве строки: тип исключения без пространства имён (часть после последней точки), затем «Файл.cs, строка 42, метод Имя», где Имя — часть после последней точки. Если строк проекта нет, вторая строка — «чужой код».",
    "lang": "csharp",
    "starter": "",
    "solution": "string header = Console.ReadLine()!;\nstring type = header[..header.IndexOf(':')];\nConsole.WriteLine(type[(type.LastIndexOf('.') + 1)..]);\n\nstring answer = \"чужой код\";\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    if (!line.StartsWith(\"at Shop.\", StringComparison.Ordinal)) continue;\n    string[] p = line.Split(\" in \");\n    string method = p[0][(p[0].LastIndexOf('.') + 1)..];\n    string[] place = p[1].Split(\":line \");\n    answer = $\"{place[0]}, строка {place[1]}, метод {method}\";\n    break;\n}\nConsole.WriteLine(answer);",
    "method": "Верхние строки часто принадлежат библиотеке: она упала, потому что получила плохие данные от нас. Первая своя строка показывает, где эти данные передали. LastIndexOf плюс единица даёт начало последней части, а если точки нет, получится 0 и вся строка.",
    "tests": [
     {
      "input": "System.NullReferenceException: Object reference not set\nat System.Linq.Enumerable.Sum\nat Shop.Orders.PriceService.Total in PriceService.cs:line 42\nat Shop.Web.OrderEndpoints.Get in OrderEndpoints.cs:line 17",
      "expected": "NullReferenceException\nPriceService.cs, строка 42, метод Total"
     },
     {
      "input": "System.IO.FileNotFoundException: config.json\nat System.IO.File.OpenRead",
      "expected": "FileNotFoundException\nчужой код"
     },
     {
      "input": "TimeoutException: no answer\nat Shopping.Client.Send in Client.cs:line 5\nat Shop.Mail.Worker.Run in Worker.cs:line 108",
      "expected": "TimeoutException\nWorker.cs, строка 108, метод Run"
     }
    ]
   },
   {
    "q": "Посчитайте показатели сервиса по журналу. Перцентиль p: отсортируйте времена и возьмите элемент с номером ceil(p / 100 * n), считая с единицы. Ошибкой считается код от 500.\n\n\nВходные данные:\nДо конца ввода строки: код ответа и время в миллисекундах через пробел (от 1 до 100000 строк).\n\nВыходные данные:\nЧетыре строки: «p50: x», «p95: x», «p99: x» и «ошибок: y%» с одним знаком после точки.",
    "lang": "csharp",
    "starter": "",
    "solution": "var times = new List<int>();\nint errors = 0;\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    if (int.Parse(p[0]) >= 500) errors++;\n    times.Add(int.Parse(p[1]));\n}\ntimes.Sort();\nforeach (int p in new[] { 50, 95, 99 })\n    Console.WriteLine($\"p{p}: {Percentile(p)}\");\nConsole.WriteLine($\"ошибок: {100.0 * errors / times.Count:F1}%\");\n\nint Percentile(int p)\n{\n    int number = (p * times.Count + 99) / 100; // деление с округлением вверх\n    return times[number - 1];\n}",
    "method": "Округление вверх сделано в целых числах: прибавляем 99 и делим на 100, так не мешает погрешность double. Номер считается с единицы, а индекс с нуля, поэтому минус один. Коды 4xx — ошибки клиента, в надёжность сервиса их обычно не включают.",
    "tests": [
     {
      "input": "200 20\n200 30\n500 900\n200 25",
      "expected": "p50: 25\np95: 900\np99: 900\nошибок: 25.0%"
     },
     {
      "input": "200 15",
      "expected": "p50: 15\np95: 15\np99: 15\nошибок: 0.0%"
     },
     {
      "input": "503 10\n404 20\n500 30",
      "expected": "p50: 20\np95: 30\np99: 30\nошибок: 66.7%"
     }
    ]
   },
   {
    "q": "Напишите помощника для code review. Он просматривает строки кода и отмечает подозрительные места. Правила в таком порядке: строка содержит «async void» — «async void»; содержит «.Result» или «.Wait()» — «блокировка потока»; содержит «throw ex;» — «теряется стек»; содержит «DateTime.Now» — «местное время»; содержит «catch» и сразу пустые скобки «{ }» в той же строке — «пустой catch». Строки, которые начинаются с // (после пробелов), пропускаются.\n\n\nВходные данные:\nДо конца ввода строки кода.\n\nВыходные данные:\nДля каждой находки «строка k: текст», где k — номер строки с 1. В одной строке может быть несколько находок, они идут в порядке правил. Если находок нет — «замечаний нет».",
    "lang": "csharp",
    "starter": "(string Message, Func<string, bool> Test)[] rules =\n[\n    (\"async void\", s => s.Contains(\"async void\")),\n    // остальные правила\n];\n// прочитайте строки и примените правила",
    "solution": "(string Message, Func<string, bool> Test)[] rules =\n[\n    (\"async void\", s => s.Contains(\"async void\")),\n    (\"блокировка потока\", s => s.Contains(\".Result\") || s.Contains(\".Wait()\")),\n    (\"теряется стек\", s => s.Contains(\"throw ex;\")),\n    (\"местное время\", s => s.Contains(\"DateTime.Now\")),\n    (\"пустой catch\", s => s.Contains(\"catch\") && s.Contains(\"{ }\")),\n];\nint number = 0, found = 0;\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    number++;\n    if (line.TrimStart().StartsWith(\"//\")) continue;\n    foreach (var (message, test) in rules)\n    {\n        if (!test(line)) continue;\n        found++;\n        Console.WriteLine($\"строка {number}: {message}\");\n    }\n}\nif (found == 0) Console.WriteLine(\"замечаний нет\");",
    "method": "Правила лежат в таблице, новое добавляется одной строкой. Номер строки увеличиваем до проверки комментария, иначе нумерация собьётся. Поиск по тексту может ошибаться, поэтому настоящие анализаторы .NET разбирают код полностью, но идея списка правил та же.",
    "tests": [
     {
      "input": "public async void Save()\n{\n    var x = Load().Result;\n    try { Run(); } catch { }\n}",
      "expected": "строка 1: async void\nстрока 3: блокировка потока\nстрока 4: пустой catch"
     },
     {
      "input": "// DateTime.Now здесь нельзя\nvar t = DateTimeOffset.UtcNow;\nawait SaveAsync(t);",
      "expected": "замечаний нет"
     },
     {
      "input": "catch (Exception ex) { throw ex; }\n  // task.Wait()\ntask.Wait(); Log(DateTime.Now);",
      "expected": "строка 1: теряется стек\nстрока 3: блокировка потока\nстрока 3: местное время"
     }
    ]
   },
   {
    "q": "Рефакторинг с сохранением поведения. В старом коде есть запутанный метод расчёта доставки. Он работает верно, но его трудно читать. Перепишите метод Calc без вложенных if (например, выражением switch), дайте понятные имена. Результат для любых данных должен остаться прежним.\n\n\nВходные данные:\nДо конца ввода строки: вес посылки в килограммах (целое число от 0 до 100), зона (1, 2 или 3) и срочность (да или нет) через пробел.\n\nВыходные данные:\nДля каждой строки стоимость — целое число, или «отказ», если метод вернул -1.",
    "lang": "csharp",
    "starter": "string? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    int r = Calc(int.Parse(p[0]), int.Parse(p[1]), p[2] == \"да\");\n    Console.WriteLine(r == -1 ? \"отказ\" : r.ToString());\n}\n\nint Calc(int w, int z, bool f)\n{\n    // старый код:\n    // int r = 0;\n    // if (w > 0) {\n    //   if (w <= 30) {\n    //     if (z == 1) { r = 100; } else { if (z == 2) { r = 200; } else { r = 400; } }\n    //     if (w > 10) { r = r + (w - 10) * 5; }\n    //     if (f) { if (z != 3) { r = r * 2; } else { r = -1; } }\n    //   } else { r = -1; }\n    // } else { r = -1; }\n    // return r;\n    return 0;\n}",
    "solution": "const int Refused = -1, MaxWeight = 30, FreeWeight = 10, ExtraKgPrice = 5;\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    int price = DeliveryPrice(int.Parse(p[0]), int.Parse(p[1]), p[2] == \"да\");\n    Console.WriteLine(price == Refused ? \"отказ\" : price.ToString());\n}\n\nint DeliveryPrice(int weight, int zone, bool urgent)\n{\n    if (weight is <= 0 or > MaxWeight) return Refused;\n    if (urgent && zone == 3) return Refused;\n\n    int basePrice = zone switch { 1 => 100, 2 => 200, _ => 400 };\n    int extra = Math.Max(0, weight - FreeWeight) * ExtraKgPrice;\n    return (basePrice + extra) * (urgent ? 2 : 1);\n}",
    "method": "Сначала отсекаем отказы ранним возвратом, тогда вложенность исчезает. Числа получили имена, поэтому правила видны без комментариев. Проверяйте границы: веса 0, 10, 11, 30 и 31. В старом коде удваивается цена вместе с доплатой за вес, это поведение нужно сохранить.",
    "tests": [
     {
      "input": "5 1 нет\n10 2 нет\n11 2 нет\n12 1 да",
      "expected": "100\n200\n205\n220"
     },
     {
      "input": "30 3 нет\n30 3 да\n31 1 нет\n0 1 нет",
      "expected": "500\nотказ\nотказ\nотказ"
     },
     {
      "input": "1 3 нет\n30 1 да",
      "expected": "400\n400"
     }
    ]
   },
   {
    "q": "Чужие календари. Даны занятые промежутки нескольких людей. Объедините те, которые пересекаются или касаются, и найдите самый длинный перерыв между ними. Это одна из самых частых задач собеседования.\n\n\nВходные данные:\nДо конца ввода строки: начало и конец промежутка в минутах через пробел (целые числа, начало меньше конца).\n\nВыходные данные:\nПервая строка — объединённые промежутки по порядку в виде «60-120» через пробел. Вторая строка — длина самого длинного перерыва между ними или 0, если промежуток остался один.",
    "lang": "csharp",
    "starter": "",
    "solution": "var busy = new List<(int Start, int End)>();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    int[] p = line.Split(' ').Select(int.Parse).ToArray();\n    busy.Add((p[0], p[1]));\n}\nvar merged = new List<(int Start, int End)>();\nforeach (var (start, end) in busy.OrderBy(b => b.Start))\n{\n    if (merged.Count > 0 && start <= merged[^1].End)\n        merged[^1] = (merged[^1].Start, Math.Max(merged[^1].End, end));\n    else\n        merged.Add((start, end));\n}\nint longest = merged.Zip(merged.Skip(1), (a, b) => b.Start - a.End).DefaultIfEmpty(0).Max();\nConsole.WriteLine(string.Join(' ', merged.Select(m => $\"{m.Start}-{m.End}\")));\nConsole.WriteLine(longest);",
    "method": "После сортировки по началу каждый промежуток нужно сравнить только с последним объединённым. Максимум концов важен: новый промежуток может целиком лежать внутри старого. Zip со сдвигом на один даёт соседние пары. Сложность O(n log n) из-за сортировки.",
    "tests": [
     {
      "input": "60 120\n100 180\n300 360",
      "expected": "60-180 300-360\n120"
     },
     {
      "input": "10 100\n20 30\n100 110",
      "expected": "10-110\n0"
     },
     {
      "input": "500 600\n0 50\n200 210",
      "expected": "0-50 200-210 500-600\n290"
     }
    ]
   },
   {
    "q": "Проверьте готовность сервиса к выпуску. Обязательные пункты: tests, https, secrets, migrations, backup, health. Желательные: metrics, tracing, ratelimit, docs. Каждый обязательный пункт весит 10 баллов, желательный — 5. Выпуск разрешён, если выполнены все обязательные пункты. Если пункт встретился несколько раз, действует последняя запись. Не указанный пункт считается невыполненным, незнакомые пункты пропускаются.\n\n\nВходные данные:\nДо конца ввода строки: название пункта и да или нет через пробел.\n\nВыходные данные:\nПервая строка — «Готовность: p%», где p — доля набранных баллов от возможных, дробная часть отброшена. Вторая — «Выпуск: можно» или «Выпуск: нельзя». Если нельзя, третья строка — невыполненные обязательные пункты через запятую с пробелом в порядке из условия.",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] required = [\"tests\", \"https\", \"secrets\", \"migrations\", \"backup\", \"health\"];\nstring[] optional = [\"metrics\", \"tracing\", \"ratelimit\", \"docs\"];\nvar done = new HashSet<string>();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    if (p[1] == \"да\") done.Add(p[0]);\n    else done.Remove(p[0]);\n}\nint score = required.Count(done.Contains) * 10 + optional.Count(done.Contains) * 5;\nint max = required.Length * 10 + optional.Length * 5;\nConsole.WriteLine($\"Готовность: {score * 100 / max}%\");\n\nvar missing = required.Where(r => !done.Contains(r)).ToList();\nConsole.WriteLine($\"Выпуск: {(missing.Count == 0 ? \"можно\" : \"нельзя\")}\");\nif (missing.Count > 0) Console.WriteLine(string.Join(\", \", missing));",
    "method": "Множество хранит выполненные пункты: «нет» удаляет запись, поэтому действует последнее слово. Незнакомые пункты попадут в множество, но на подсчёт не влияют. Процент — лишь ориентир: при 93 % без резервной копии выпускать всё равно нельзя.",
    "tests": [
     {
      "input": "tests да\nhttps да\nsecrets да\nmigrations да\nbackup да\nhealth да",
      "expected": "Готовность: 75%\nВыпуск: можно"
     },
     {
      "input": "tests да\nhttps да\nmetrics да\ndocs да\nbackup нет\ntests нет",
      "expected": "Готовность: 25%\nВыпуск: нельзя\ntests, secrets, migrations, backup, health"
     },
     {
      "input": "tests да\nhttps да\nsecrets да\nmigrations да\nhealth да\nmetrics да\ntracing да\nratelimit да\ndocs да\ncolor да",
      "expected": "Готовность: 87%\nВыпуск: нельзя\nbackup"
     }
    ]
   },
   {
    "q": "Напишите LRU-кэш — любимую задачу собеседований. Он хранит не больше capacity записей. При переполнении удаляется запись, к которой дольше всего не обращались (чтение и запись считаются обращением). Обе операции должны работать за O(1). Используйте словарь и LinkedList: это двусвязный список, где AddFirst(node) добавляет узел в начало, Remove(node) удаляет узел, Last — последний узел, а node.Value — значение в узле.\n\n\nВходные данные:\nПервая строка — capacity (от 1 до 1000). Затем до конца ввода команды «put ключ значение» и «get ключ».\n\nВыходные данные:\nДля get — значение или -1, если ключа нет. Для put — «вытеснен ключ», если пришлось удалить запись, иначе ничего.",
    "lang": "csharp",
    "starter": "int capacity = int.Parse(Console.ReadLine()!);\nvar cache = new LruCache(capacity);\n// прочитайте команды\n\nclass LruCache(int capacity)\n{\n    private readonly LinkedList<(string Key, string Value)> _order = new(); // свежие в начале\n    private readonly Dictionary<string, LinkedListNode<(string Key, string Value)>> _nodes = [];\n    // Get и Put\n}",
    "solution": "int capacity = int.Parse(Console.ReadLine()!);\nvar cache = new LruCache(capacity);\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    if (p[0] == \"get\")\n    {\n        Console.WriteLine(cache.Get(p[1]) ?? \"-1\");\n    }\n    else\n    {\n        string? removed = cache.Put(p[1], p[2]);\n        if (removed != null) Console.WriteLine($\"вытеснен {removed}\");\n    }\n}\n\nclass LruCache(int capacity)\n{\n    private readonly LinkedList<(string Key, string Value)> _order = new(); // свежие в начале\n    private readonly Dictionary<string, LinkedListNode<(string Key, string Value)>> _nodes = [];\n\n    public string? Get(string key)\n    {\n        if (!_nodes.TryGetValue(key, out var node)) return null;\n        _order.Remove(node);\n        _order.AddFirst(node);\n        return node.Value.Value;\n    }\n\n    public string? Put(string key, string value)\n    {\n        string? removed = null;\n        if (_nodes.TryGetValue(key, out var old))\n        {\n            _order.Remove(old);\n        }\n        else if (_nodes.Count == capacity)\n        {\n            var last = _order.Last!;\n            removed = last.Value.Key;\n            _order.Remove(last);\n            _nodes.Remove(removed);\n        }\n        _nodes[key] = _order.AddFirst((key, value));\n        return removed;\n    }\n}",
    "method": "Словарь находит узел за O(1), а список хранит порядок обращений и умеет убрать известный узел за O(1). Обычный List здесь не подходит: удаление из середины сдвигает элементы. Ключ хранится и в узле, чтобы при вытеснении удалить его из словаря. Обновление существующего ключа никого не вытесняет.",
    "tests": [
     {
      "input": "2\nput a 1\nput b 2\nget a\nput c 3\nget b\nget a",
      "expected": "1\nвытеснен b\n-1\n1"
     },
     {
      "input": "1\nput x 1\nput x 2\nget x\nput y 3\nget x",
      "expected": "2\nвытеснен x\n-1"
     },
     {
      "input": "2\nput a 1\nput b 2\nput a 5\nput c 3\nget a\nget b",
      "expected": "вытеснен b\n5\n-1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что напечатают лямбды () => i, собранные в цикле for (int i = 0; i < 3; i++) и вызванные после него?",
    "o": [
     "0 1 2",
     "3 3 3",
     "1 2 3",
     "0 0 0"
    ],
    "a": 1,
    "e": "Переменная одна на весь цикл, после него она равна 3."
   },
   {
    "q": "Чему равно Math.Round(2.5)?",
    "o": [
     "3",
     "2",
     "2.5",
     "0"
    ],
    "a": 1,
    "e": "По умолчанию половина округляется к чётному числу."
   },
   {
    "q": "Почему класс с Equals должен переопределять и GetHashCode?",
    "o": [
     "Иначе он не скомпилируется",
     "Иначе Dictionary и HashSet не найдут равный объект",
     "Чтобы работал ToString",
     "Чтобы объект занимал меньше памяти"
    ],
    "a": 1,
    "e": "Сначала корзина выбирается по хешу, и у равных объектов он обязан совпадать."
   },
   {
    "q": "Запрос Where сохранили в переменную, потом добавили в список элемент. Что будет при переборе?",
    "o": [
     "Новый элемент тоже будет проверен",
     "Исключение при переборе",
     "Новый элемент не попадёт в результат",
     "Запрос вернёт пустой результат"
    ],
    "a": 0,
    "e": "LINQ выполняется при переборе. Зафиксировать результат помогает ToList."
   },
   {
    "q": "Чем throw; лучше throw ex; внутри catch?",
    "o": [
     "Он работает быстрее",
     "Он меняет тип исключения",
     "Он не останавливает метод",
     "Он сохраняет исходную трассировку стека"
    ],
    "a": 3,
    "e": "Запись throw ex начинает трассировку заново и скрывает место ошибки."
   },
   {
    "q": "С какой строки трассировки обычно начинают поиск?",
    "o": [
     "С верхней строки своего проекта",
     "С самой нижней строки",
     "С любой строки System.Linq",
     "Со строки с самым длинным именем"
    ],
    "a": 0,
    "e": "Библиотека чаще всего падает из-за данных, которые передали мы."
   },
   {
    "q": "Что важнее всего проверить на code review?",
    "o": [
     "Число пустых строк",
     "Длину имён переменных",
     "Правильность решения и безопасность",
     "Порядок директив using"
    ],
    "a": 2,
    "e": "Оформление проверяют инструменты, а внимание человека нужнее для смысла."
   },
   {
    "q": "Что означает p95 = 300 мс?",
    "o": [
     "Среднее время ответа равно 300 мс",
     "95 % запросов уложились в 300 мс",
     "95 запросов заняли 300 мс",
     "Самый долгий запрос занял 300 мс"
    ],
    "a": 1,
    "e": "Остальные 5 % были медленнее. Среднее такие ответы скрывает."
   },
   {
    "q": "С чего начать изменение старого кода без тестов?",
    "o": [
     "Переписать его целиком",
     "Удалить непонятные строки",
     "Написать тесты на его нынешнее поведение",
     "Сменить версию .NET"
    ],
    "a": 2,
    "e": "Тогда станет видно, если рефакторинг что-то изменил."
   },
   {
    "q": "Какая версия .NET из этих относится к LTS?",
    "o": [
     ".NET 10",
     ".NET 11",
     ".NET 9",
     ".NET 7"
    ],
    "a": 0,
    "e": "Чётные версии получают поддержку три года, нечётные — два года."
   }
  ]
 }
]);
