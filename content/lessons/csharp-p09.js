addLessons("csharp", [
 {
  "id": "cs-6-5",
  "body": "## Зачем приложению база данных\nСписок `List<T>` живёт, пока работает программа. Файл JSON переживёт перезапуск, но если два человека сохранят его одновременно, одно из изменений пропадёт. **Реляционная база данных** (PostgreSQL, SQL Server, MySQL, SQLite) хранит данные в таблицах на диске, быстро ищет и следит за порядком при одновременной работе.\n\nТаблица похожа на лист с колонками: колонка — это свойство, строка — один объект. У каждой строки есть **первичный ключ** — уникальный номер `Id`. С базой говорят на языке **SQL**. Для этого урока достаточно узнавать четыре команды:\n```text\nSELECT Name, Price FROM Products WHERE Price > 100 ORDER BY Name   -- прочитать\nINSERT INTO Products (Name, Price) VALUES ('Чай', 250)             -- добавить\nUPDATE Products SET Price = 260 WHERE Id = 7                       -- изменить\nDELETE FROM Products WHERE Id = 7                                  -- удалить\n```\n**ORM** — библиотека, которая связывает классы и таблицы: вы пишете на C#, она составляет SQL. Главная ORM в .NET — **Entity Framework Core** (EF Core). В приложении курса её нет, поэтому её код показан как текст, а принципы мы проверим на обычных коллекциях.\n\n## DbContext и DbSet\nТаблицу описывает обычный класс — **сущность**. `DbSet<T>` представляет таблицу, а `DbContext` — сеанс работы с базой.\n```text\npublic class Product\n{\n    public int Id { get; set; }              // станет первичным ключом\n    public required string Name { get; set; }\n    public decimal Price { get; set; }\n}\n\npublic class ShopDb(DbContextOptions<ShopDb> options) : DbContext(options)\n{\n    public DbSet<Product> Products => Set<Product>();\n}\n\n// регистрация в Program.cs\nbuilder.Services.AddDbContext<ShopDb>(o =>\n    o.UseNpgsql(builder.Configuration.GetConnectionString(\"Shop\")));\n```\nКонтекст регистрируется как Scoped: один на запрос. Он не потокобезопасен, поэтому нельзя запускать два запроса на одном контексте через `Task.WhenAll`.\n\n### Отслеживание изменений\nКонтекст помнит каждый прочитанный объект и замечает, что с ним сделали. Команды в базу уходят только при вызове `SaveChangesAsync`, все вместе:\n```text\ndb.Products.Add(new Product { Name = \"Чай\", Price = 250 });  // состояние Added\nvar p = await db.Products.FindAsync(7);                      // Unchanged\np!.Price = 260;                                              // станет Modified\nawait db.SaveChangesAsync();                                 // INSERT и UPDATE\n```\nИдею легко повторить: запоминаем копию и сравниваем с ней.\n```csharp\nvar loaded = new Product(7, \"Чай\", 250m);\nvar snapshot = loaded with { }; // копия на момент чтения\nloaded.Price = 260m;\nConsole.WriteLine(loaded == snapshot ? \"Unchanged\" : \"Modified\"); // Modified\n\nrecord Product(int Id, string Name, decimal Price) { public decimal Price { get; set; } = Price; }\n```\nЕсли данные нужны только для показа, добавьте `AsNoTracking()`: копии не создаются, чтение быстрее.\n\n## Миграции\nЗавтра у товара появится колонка «Остаток». Таблицу в рабочей базе нельзя удалить и создать заново, там данные. **Миграция** — это класс с описанием шага от старой схемы к новой. EF Core сравнивает классы с прошлым снимком модели и пишет его сам:\n```text\ndotnet ef migrations add AddStock      # создать миграцию\ndotnet ef database update              # применить к базе\ndotnet ef migrations script --idempotent   # SQL-сценарий для рабочей базы\n```\nВ базе есть служебная таблица `__EFMigrationsHistory` со списком применённых миграций. Команда `update` выполняет только те, которых в ней нет.\n\nВсегда читайте созданную миграцию: переименование свойства EF может понять как «удалить колонку и создать новую», и данные пропадут. Применённую на сервере миграцию не правят, а добавляют следующую.\n\n## Запросы LINQ в SQL\n`DbSet<T>` реализует `IQueryable<T>`. Внешне это тот же LINQ, но лямбда передаётся не как готовый код, а как **дерево выражения** — описание, которое EF Core читает и переводит в SQL:\n```csharp\nusing System.Linq.Expressions;\n\nExpression<Func<int, bool>> e = x => x > 5;\nvar body = (BinaryExpression)e.Body;\nConsole.WriteLine(body.NodeType); // GreaterThan\nConsole.WriteLine(body.Right);    // 5\n```\nЗапрос и его перевод:\n```text\nvar names = await db.Products\n    .Where(p => p.Price > 100)\n    .OrderBy(p => p.Name)\n    .Select(p => p.Name)\n    .Skip(20).Take(10)\n    .ToListAsync();\n\nSELECT p.\"Name\" FROM \"Products\" AS p WHERE p.\"Price\" > 100.0\nORDER BY p.\"Name\" LIMIT 10 OFFSET 20        -- для PostgreSQL, упрощённо\n```\nSQL выполняется только в момент `ToListAsync`, `FirstOrDefaultAsync`, `CountAsync` и похожих вызовов. Отсюда три правила:\n- не вызывайте `ToList()` до `Where`: вся таблица приедет в память;\n- выбирайте через `Select` только нужные колонки;\n- свой метод внутри `Where` EF перевести не сможет и бросит `InvalidOperationException`.\n\nДля массовых изменений есть команды без загрузки объектов:\n```text\nawait db.Products.Where(p => p.Stock == 0)\n    .ExecuteUpdateAsync(s => s.SetProperty(p => p.IsHidden, true));\n```\n\n## Связи\nУ автора много книг, у книги один автор. В таблице книг хранится **внешний ключ** `AuthorId`, а в классах — ссылки друг на друга, навигационные свойства:\n```text\npublic class Author { public int Id { get; set; } public List<Book> Books { get; } = []; }\npublic class Book\n{\n    public int Id { get; set; }\n    public int AuthorId { get; set; }            // внешний ключ\n    public Author Author { get; set; } = null!;  // навигационное свойство\n}\n```\nТри вида связей: один ко многим (автор и книги), один к одному (пользователь и профиль), многие ко многим (книги и жанры, через промежуточную таблицу — EF Core создаст её сам). Тонкости задают в `OnModelCreating`: `modelBuilder.Entity<Book>().HasIndex(b => b.Title)`. **Индекс** ускоряет поиск по колонке, как алфавитный указатель в книге, но немного замедляет запись.\n\n## Include и проблема N+1\nСвязанные данные сами не загружаются: `author.Books` будет пустым. Их просят явно: `db.Authors.Include(a => a.Books)`.\n\nСамая известная ошибка ORM — **N+1**: один запрос за списком, а потом по запросу на каждый элемент. Посчитаем запросы в модели:\n```csharp\nint queries = 0;\nstring[] books = [\"1 Ромашка\", \"1 Клён\", \"2 Река\"];\nList<int> LoadAuthors() { queries++; return [1, 2, 3]; }\nList<string> LoadBooks(int id) { queries++; return books.Where(b => b.StartsWith($\"{id} \")).ToList(); }\nILookup<string, string> LoadAll() { queries++; return books.ToLookup(b => b.Split(' ')[0]); }\n\nforeach (int id in LoadAuthors()) LoadBooks(id);\nConsole.WriteLine(queries); // 4\n\nqueries = 0;\nvar authors = LoadAuthors();\nvar all = LoadAll();\nConsole.WriteLine($\"{queries} {all[\"1\"].Count()}\"); // 2 2\n```\nНа тысяче авторов это 1001 запрос против двух. В EF Core проблему решают `Include` (один запрос с соединением JOIN), `AsSplitQuery()` (несколько запросов, по одному на связь) или `Select` с нужными полями. Ищите её в журнале: одинаковые SQL-команды подряд.\n\n## Транзакции\nПеревод денег — это два изменения: списать и зачислить. Если между ними случится сбой, деньги исчезнут. **Транзакция** объединяет команды: либо выполнятся все, либо ни одной.\n\nОдин вызов `SaveChangesAsync` уже выполняется в транзакции. Явная нужна, когда вызовов несколько:\n```text\nawait using var tx = await db.Database.BeginTransactionAsync();\nawait db.SaveChangesAsync();\nawait db.Orders.ExecuteDeleteAsync();\nawait tx.CommitAsync();   // без Commit при выходе всё откатится\n```\n### Одновременная правка\nДвое открыли один товар и оба сохранили. Победит последний, а чужая правка молча пропадёт. Против этого добавляют колонку версии. При сохранении выполняется `UPDATE ... WHERE Id = 7 AND Version = 3`. Если версия уже другая, изменено 0 строк, и EF Core бросает `DbUpdateConcurrencyException`. Это **оптимистичная блокировка**.\n\n## Dapper и ADO.NET\n**ADO.NET** — нижний уровень, на нём стоят остальные: открыть соединение, создать команду, читать строки по одной.\n```text\nawait using var con = new NpgsqlConnection(connectionString);\nawait con.OpenAsync();\nawait using var cmd = new NpgsqlCommand(\"SELECT name FROM products WHERE price > @min\", con);\ncmd.Parameters.AddWithValue(\"min\", 100m);\nawait using var reader = await cmd.ExecuteReaderAsync();\nwhile (await reader.ReadAsync()) Console.WriteLine(reader.GetString(0));\n```\n**Dapper** — маленькая библиотека: SQL пишете вы, а она раскладывает колонки по свойствам с такими же именами.\n```text\nvar list = await con.QueryAsync<Product>(\n    \"SELECT id, name, price FROM products WHERE price > @min\", new { min = 100m });\n```\nВыбор простой: EF Core для обычной работы и изменений, Dapper для сложных отчётов. Их можно держать в одном проекте.\n\n## SQL-инъекции\nОпасный код вклеивает ввод пользователя прямо в команду:\n```csharp\nstring name = \"' OR '1'='1\";\nstring sql = \"SELECT * FROM Users WHERE Name = '\" + name + \"'\"; // так нельзя\nConsole.WriteLine(sql); // SELECT * FROM Users WHERE Name = '' OR '1'='1'\n```\nКавычка закончила текст, и условие стало верным для всех строк. Это **SQL-инъекция**: посторонний прочитает или удалит чужие данные. Защита — **параметры**: команда и значения передаются отдельно, и значение никогда не станет частью команды.\n\nЗапросы LINQ параметризуются сами. Для своего SQL есть `FromSql($\"... {name}\")`. Он выглядит как склейка, но принимает тип `FormattableString`, где шаблон и значения лежат раздельно:\n```csharp\nstring name = \"Анна\";\nFormattableString f = $\"WHERE Name = {name} AND Age > {18}\";\nConsole.WriteLine(f.Format);           // WHERE Name = {0} AND Age > {1}\nConsole.WriteLine(f.GetArgument(0));   // Анна\nConsole.WriteLine(f.ArgumentCount);    // 2\n```\nА `FromSqlRaw(\"...\" + name)` получает готовую строку и не защищает. Имя колонки параметром передать нельзя, поэтому для сортировки сверяйте его со списком разрешённых.\n\n## Итоги\n- `DbContext` — сеанс работы, `DbSet<T>` — таблица, `SaveChangesAsync` отправляет все изменения разом.\n- Схему меняют миграциями, применённые не правят.\n- LINQ переводится в SQL, фильтр ставят до `ToListAsync`.\n- `Include` или `Select` спасают от N+1.\n- Транзакция: всё или ничего. Версия строки ловит одновременные правки.\n- Ввод пользователя передают только параметрами.",
  "tasks": [
   {
    "q": "В EF Core страницу списка получают методами Skip и Take. Составьте окончание SQL-запроса для PostgreSQL: LIMIT — сколько строк взять, OFFSET — сколько пропустить.\n\n\nВходные данные:\nДва целых числа через пробел: номер страницы (от 1 до 1000) и размер страницы (от 1 до 100).\n\nВыходные данные:\nОдна строка вида «ORDER BY Id LIMIT 10 OFFSET 20».",
    "lang": "csharp",
    "starter": "int[] a = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint page = a[0], size = a[1];\n// выведите окончание запроса",
    "solution": "int[] a = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint page = a[0], size = a[1];\nConsole.WriteLine($\"ORDER BY Id LIMIT {size} OFFSET {(page - 1) * size}\");",
    "method": "На первой странице ничего не пропускаем, поэтому вычитаем единицу. Без ORDER BY порядок строк в базе не обещан, и страницы могли бы пересекаться.",
    "tests": [
     {
      "input": "3 10",
      "expected": "ORDER BY Id LIMIT 10 OFFSET 20"
     },
     {
      "input": "1 25",
      "expected": "ORDER BY Id LIMIT 25 OFFSET 0"
     },
     {
      "input": "8 7",
      "expected": "ORDER BY Id LIMIT 7 OFFSET 49"
     }
    ]
   },
   {
    "q": "База хранит список применённых миграций. Определите, какие миграции проекта ещё нужно применить, и выведите их в порядке имён. Имена начинаются с даты, поэтому порядок имён — это порядок создания.\n\n\nВходные данные:\nПервая строка — все миграции проекта через пробел в любом порядке. Вторая строка — применённые миграции через пробел или знак -, если их нет.\n\nВыходные данные:\nИмена непримененных миграций по одному в строке или «База обновлена», если применять нечего.",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] all = Console.ReadLine()!.Split(' ');\nvar applied = Console.ReadLine()!.Split(' ').ToHashSet();\nvar pending = all.Where(m => !applied.Contains(m)).Order(StringComparer.Ordinal).ToList();\nif (pending.Count == 0) Console.WriteLine(\"База обновлена\");\nforeach (string m in pending) Console.WriteLine(m);",
    "method": "Так работает dotnet ef database update: сравнивает проект с таблицей __EFMigrationsHistory. Знак - просто не совпадёт ни с одним именем, отдельная проверка не нужна. StringComparer.Ordinal сравнивает по кодам символов и не зависит от языка системы.",
    "tests": [
     {
      "input": "20270105_AddStock 20270101_Init 20270110_AddIndex\n20270101_Init",
      "expected": "20270105_AddStock\n20270110_AddIndex"
     },
     {
      "input": "20270101_Init\n20270101_Init",
      "expected": "База обновлена"
     },
     {
      "input": "20270203_Users 20270101_Init\n-",
      "expected": "20270101_Init\n20270203_Users"
     }
    ]
   },
   {
    "q": "Превратите интерполированную строку в безопасную команду. Метод Show получает FormattableString. Замените метки {0}, {1} на имена параметров @p0, @p1 и выведите команду, а затем сами параметры.\n\n\nВходные данные:\nДве строки: имя для поиска (любой текст) и минимальный возраст (целое число).\n\nВыходные данные:\nПервая строка — команда с @p0 и @p1. Затем по строке на параметр: «p0 = значение», «p1 = значение».",
    "lang": "csharp",
    "starter": "string name = Console.ReadLine()!;\nint age = int.Parse(Console.ReadLine()!);\nShow($\"SELECT * FROM Users WHERE Name = {name} AND Age >= {age}\");\n\nvoid Show(FormattableString sql)\n{\n    // sql.Format — шаблон, sql.ArgumentCount — число значений, sql.GetArgument(i) — значение\n}",
    "solution": "string name = Console.ReadLine()!;\nint age = int.Parse(Console.ReadLine()!);\nShow($\"SELECT * FROM Users WHERE Name = {name} AND Age >= {age}\");\n\nvoid Show(FormattableString sql)\n{\n    string text = sql.Format;\n    for (int i = 0; i < sql.ArgumentCount; i++)\n        text = text.Replace(\"{\" + i + \"}\", \"@p\" + i);\n    Console.WriteLine(text);\n    for (int i = 0; i < sql.ArgumentCount; i++)\n        Console.WriteLine($\"p{i} = {sql.GetArgument(i)}\");\n}",
    "method": "Компилятор передаёт шаблон и значения раздельно, если параметр метода имеет тип FormattableString. Именно так FromSql защищает от инъекций. Во втором примере опасный текст остаётся просто значением и в команду не попадает.",
    "tests": [
     {
      "input": "Анна\n18",
      "expected": "SELECT * FROM Users WHERE Name = @p0 AND Age >= @p1\np0 = Анна\np1 = 18"
     },
     {
      "input": "' OR '1'='1\n0",
      "expected": "SELECT * FROM Users WHERE Name = @p0 AND Age >= @p1\np0 = ' OR '1'='1\np1 = 0"
     },
     {
      "input": "O'Brien\n65",
      "expected": "SELECT * FROM Users WHERE Name = @p0 AND Age >= @p1\np0 = O'Brien\np1 = 65"
     }
    ]
   },
   {
    "q": "Соедините две таблицы, как это делает Include: для каждого автора выведите его книги. Таблицу книг просмотрите один раз, сгруппировав её по ключу автора.\n\n\nВходные данные:\nПервая строка — число авторов n и число книг m через пробел (от 1 до 100 каждое). Затем n строк «номер имя», затем m строк «номер_автора название». Имена и названия — по одному слову.\n\nВыходные данные:\nДля каждого автора в порядке ввода строка «Имя: книга, книга» — книги по алфавиту. Если книг нет — «Имя: нет книг».",
    "lang": "csharp",
    "starter": "",
    "solution": "int[] s = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nvar authors = new List<(int Id, string Name)>();\nfor (int i = 0; i < s[0]; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    authors.Add((int.Parse(p[0]), p[1]));\n}\nvar books = new List<(int AuthorId, string Title)>();\nfor (int i = 0; i < s[1]; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    books.Add((int.Parse(p[0]), p[1]));\n}\nvar byAuthor = books.ToLookup(b => b.AuthorId, b => b.Title);\nforeach (var a in authors)\n{\n    var titles = byAuthor[a.Id].Order(StringComparer.Ordinal).ToList();\n    Console.WriteLine($\"{a.Name}: {(titles.Count == 0 ? \"нет книг\" : string.Join(\", \", titles))}\");\n}",
    "method": "ToLookup похож на словарь, где у ключа список значений. Для отсутствующего ключа он вернёт пустую последовательность, а не ошибку, поэтому автор без книг обрабатывается просто.",
    "tests": [
     {
      "input": "2 3\n1 Анна\n2 Олег\n1 Река\n2 Клён\n1 Ветер",
      "expected": "Анна: Ветер, Река\nОлег: Клён"
     },
     {
      "input": "2 1\n5 Мира\n3 Карим\n3 Горы",
      "expected": "Мира: нет книг\nКарим: Горы"
     },
     {
      "input": "1 2\n1 Ada\n1 Beta\n1 Alpha",
      "expected": "Ada: Alpha, Beta"
     }
    ]
   },
   {
    "q": "Найдите в журнале SQL-команд проблему N+1. Команды, которые отличаются только числом в конце, считаются одинаковыми. Если одинаковые команды встретились не меньше трёх раз, это подозрительно.\n\n\nВходные данные:\nДо конца ввода строки журнала, каждая — одна команда. Последнее слово команды может быть целым числом.\n\nВыходные данные:\nДля каждой подозрительной команды строка «k раз: команда», где число в конце заменено на ?. Порядок — от частых к редким, при равенстве — в порядке первого появления. Последняя строка: «Всего запросов: n».",
    "lang": "csharp",
    "starter": "",
    "solution": "var log = new List<string>();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] words = line.Split(' ');\n    if (int.TryParse(words[^1], out _)) words[^1] = \"?\";\n    log.Add(string.Join(' ', words));\n}\nvar suspicious = log.GroupBy(q => q)\n    .Where(g => g.Count() >= 3)\n    .OrderByDescending(g => g.Count());\nforeach (var g in suspicious) Console.WriteLine($\"{g.Count()} раз: {g.Key}\");\nConsole.WriteLine($\"Всего запросов: {log.Count}\");",
    "method": "Сначала приводим команды к общему виду, потом группируем. GroupBy сохраняет порядок первого появления, а OrderByDescending устойчив, поэтому равные группы останутся на местах. Похожим образом проблему ищут и в настоящем журнале.",
    "tests": [
     {
      "input": "SELECT * FROM Authors\nSELECT * FROM Books WHERE AuthorId = 1\nSELECT * FROM Books WHERE AuthorId = 2\nSELECT * FROM Books WHERE AuthorId = 3",
      "expected": "3 раз: SELECT * FROM Books WHERE AuthorId = ?\nВсего запросов: 4"
     },
     {
      "input": "SELECT * FROM Authors\nSELECT * FROM Books WHERE AuthorId = 7",
      "expected": "Всего запросов: 2"
     },
     {
      "input": "SELECT * FROM A WHERE Id = 1\nSELECT * FROM B WHERE Id = 1\nSELECT * FROM B WHERE Id = 2\nSELECT * FROM A WHERE Id = 2\nSELECT * FROM B WHERE Id = 3\nSELECT * FROM A WHERE Id = 3\nSELECT * FROM B WHERE Id = 4",
      "expected": "4 раз: SELECT * FROM B WHERE Id = ?\n3 раз: SELECT * FROM A WHERE Id = ?\nВсего запросов: 7"
     }
    ]
   },
   {
    "q": "Смоделируйте отслеживание изменений. Контекст хранит товары с состоянием: Unchanged, Added, Modified, Deleted. Команды: add id — новый товар, состояние Added; set id — изменить товар; del id — удалить; save — отправить изменения. Правила: изменённый Unchanged становится Modified, но Added остаётся Added. Удалённый Added исчезает из контекста совсем, остальные становятся Deleted. После save удалённые исчезают, остальные становятся Unchanged.\n\n\nВходные данные:\nПервая строка — номера уже прочитанных товаров (Unchanged) через пробел. Затем до конца ввода команды. Команды всегда корректны: del и set относятся к товарам, которые есть в контексте и не удалены.\n\nВыходные данные:\nДля каждой команды save строка «INSERT a, UPDATE b, DELETE c».",
    "lang": "csharp",
    "starter": "var items = Console.ReadLine()!.Split(' ').ToDictionary(x => x, x => State.Unchanged);\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    // обработайте команду p[0]\n}\n\nenum State { Unchanged, Added, Modified, Deleted }",
    "solution": "var items = Console.ReadLine()!.Split(' ').ToDictionary(x => x, x => State.Unchanged);\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    switch (p[0])\n    {\n        case \"add\":\n            items[p[1]] = State.Added;\n            break;\n        case \"set\":\n            if (items[p[1]] == State.Unchanged) items[p[1]] = State.Modified;\n            break;\n        case \"del\":\n            if (items[p[1]] == State.Added) items.Remove(p[1]);\n            else items[p[1]] = State.Deleted;\n            break;\n        case \"save\":\n            int Count(State s) => items.Values.Count(v => v == s);\n            Console.WriteLine($\"INSERT {Count(State.Added)}, UPDATE {Count(State.Modified)}, DELETE {Count(State.Deleted)}\");\n            items = items.Where(x => x.Value != State.Deleted).ToDictionary(x => x.Key, x => State.Unchanged);\n            break;\n    }\n}\n\nenum State { Unchanged, Added, Modified, Deleted }",
    "method": "Изменения копятся в памяти и превращаются в команды только при сохранении. Если добавить товар и сразу удалить, базе вообще ничего не нужно сообщать. Десять правок одного товара — это один UPDATE.",
    "tests": [
     {
      "input": "1 2 3\nset 1\nset 1\ndel 2\nadd 4\nsave\nsave",
      "expected": "INSERT 1, UPDATE 1, DELETE 1\nINSERT 0, UPDATE 0, DELETE 0"
     },
     {
      "input": "1\nadd 5\nset 5\nadd 6\ndel 6\nsave\nset 5\nsave",
      "expected": "INSERT 1, UPDATE 0, DELETE 0\nINSERT 0, UPDATE 1, DELETE 0"
     },
     {
      "input": "7 8\nset 7\ndel 7\ndel 8\nsave",
      "expected": "INSERT 0, UPDATE 0, DELETE 2"
     }
    ]
   },
   {
    "q": "Переводы выполняются транзакциями: пачка переводов применяется целиком или не применяется совсем. Пачка отменяется, если в какой-то момент на счёте отправителя не хватает денег.\n\n\nВходные данные:\nПервая строка — начальные остатки в виде имя=сумма через пробел. Затем до конца ввода пачки, по одной в строке: переводы «от>кому:сумма» через пробел. Суммы — целые числа, все имена есть в первой строке.\n\nВыходные данные:\nДля каждой пачки слово commit или rollback. Последняя строка — итоговые остатки в виде имя=сумма через пробел в исходном порядке.",
    "lang": "csharp",
    "starter": "",
    "solution": "var names = new List<string>();\nvar balance = new Dictionary<string, int>();\nforeach (string item in Console.ReadLine()!.Split(' '))\n{\n    string[] p = item.Split('=');\n    names.Add(p[0]);\n    balance[p[0]] = int.Parse(p[1]);\n}\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var draft = new Dictionary<string, int>(balance); // черновик транзакции\n    bool ok = true;\n    foreach (string transfer in line.Split(' '))\n    {\n        string[] p = transfer.Split('>', ':');\n        int sum = int.Parse(p[2]);\n        if (draft[p[0]] < sum) { ok = false; break; }\n        draft[p[0]] -= sum;\n        draft[p[1]] += sum;\n    }\n    if (ok) balance = draft;\n    Console.WriteLine(ok ? \"commit\" : \"rollback\");\n}\nConsole.WriteLine(string.Join(' ', names.Select(n => $\"{n}={balance[n]}\")));",
    "method": "Работаем с копией остатков. Commit заменяет настоящие данные черновиком, rollback просто забывает черновик. Split с двумя разделителями сразу даёт отправителя, получателя и сумму.",
    "tests": [
     {
      "input": "anna=100 bob=50\nanna>bob:30 bob>anna:80\nanna>bob:200",
      "expected": "commit\nrollback\nanna=150 bob=0"
     },
     {
      "input": "a=10 b=0 c=0\na>b:10 b>c:5 a>c:1",
      "expected": "rollback\na=10 b=0 c=0"
     },
     {
      "input": "x=5 y=5\nx>y:5\ny>x:10\nx>y:3",
      "expected": "commit\ncommit\ncommit\nx=7 y=3"
     }
    ]
   },
   {
    "q": "Напишите часть маленького Dapper: превратите таблицу в объекты. Колонки сопоставляются со свойствами класса Product по имени без учёта регистра, лишние колонки пропускаются. Используйте рефлексию, чтобы метод Map работал с любым классом.\n\n\nВходные данные:\nПервая строка — имена колонок через точку с запятой. Затем до конца ввода строки таблицы, значения тоже через точку с запятой.\n\nВыходные данные:\nДля каждой строки «Id|Name|Price», где Price с двумя знаками после точки. Если колонки нет, остаётся значение по умолчанию: 0, слово none для Name.",
    "lang": "csharp",
    "starter": "using System.Globalization;\nusing System.Reflection;\n\nstring[] columns = Console.ReadLine()!.Split(';');\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    Product p = Map<Product>(columns, line.Split(';'));\n    Console.WriteLine($\"{p.Id}|{p.Name}|{p.Price:F2}\");\n}\n\nT Map<T>(string[] columns, string[] values) where T : new()\n{\n    var item = new T();\n    // для каждой колонки найдите свойство: typeof(T).GetProperty(имя, флаги)\n    // значение: Convert.ChangeType(текст, prop.PropertyType, CultureInfo.InvariantCulture)\n    return item;\n}\n\nclass Product\n{\n    public int Id { get; set; }\n    public string Name { get; set; } = \"none\";\n    public decimal Price { get; set; }\n}",
    "solution": "using System.Globalization;\nusing System.Reflection;\n\nstring[] columns = Console.ReadLine()!.Split(';');\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    Product p = Map<Product>(columns, line.Split(';'));\n    Console.WriteLine($\"{p.Id}|{p.Name}|{p.Price:F2}\");\n}\n\nT Map<T>(string[] columns, string[] values) where T : new()\n{\n    var item = new T();\n    const BindingFlags flags = BindingFlags.Public | BindingFlags.Instance | BindingFlags.IgnoreCase;\n    for (int i = 0; i < columns.Length; i++)\n    {\n        PropertyInfo? prop = typeof(T).GetProperty(columns[i], flags);\n        if (prop == null) continue;\n        prop.SetValue(item, Convert.ChangeType(values[i], prop.PropertyType, CultureInfo.InvariantCulture));\n    }\n    return item;\n}\n\nclass Product\n{\n    public int Id { get; set; }\n    public string Name { get; set; } = \"none\";\n    public decimal Price { get; set; }\n}",
    "method": "Флаг IgnoreCase находит свойство Price по имени колонки price, но вместе с ним нужно указать Public и Instance. Convert.ChangeType превращает текст в нужный тип. Настоящий Dapper один раз создаёт быстрый код для каждого запроса, потому что рефлексия на каждой строке медленная.",
    "tests": [
     {
      "input": "id;name;price\n1;Чай;250\n2;Кофе;499.5",
      "expected": "1|Чай|250.00\n2|Кофе|499.50"
     },
     {
      "input": "PRICE;color;ID\n10.25;red;7",
      "expected": "7|none|10.25"
     },
     {
      "input": "name\nСок",
      "expected": "0|Сок|0.00"
     }
    ]
   },
   {
    "q": "Реализуйте оптимистичную блокировку. У записи есть значение и версия (сначала 1). Пользователь командой read запоминает текущую версию. При write запись меняется, только если её версия та же, что он прочитал; версия при этом растёт на 1, и писавший запоминает новую. Иначе запись отклоняется с исключением ConcurrencyException, которое нужно поймать и вывести его сообщение.\n\n\nВходные данные:\nПервая строка — начальное значение, одно слово. Затем до конца ввода команды «имя read» и «имя write значение». Перед первой записью каждый пользователь читает.\n\nВыходные данные:\nДля read — «имя: значение (v версия)», для write — «имя: сохранено (v новая версия)» или «имя: конфликт, сейчас v версия».",
    "lang": "csharp",
    "starter": "var doc = new Doc(Console.ReadLine()!);\nvar seen = new Dictionary<string, int>(); // имя -> прочитанная версия\n// обработайте команды\n\nclass ConcurrencyException(string message) : Exception(message);\n\nclass Doc(string value)\n{\n    public string Value { get; private set; } = value;\n    public int Version { get; private set; } = 1;\n    // метод Save(string value, int expectedVersion)\n}",
    "solution": "var doc = new Doc(Console.ReadLine()!);\nvar seen = new Dictionary<string, int>(); // имя -> прочитанная версия\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    string user = p[0];\n    if (p[1] == \"read\")\n    {\n        seen[user] = doc.Version;\n        Console.WriteLine($\"{user}: {doc.Value} (v {doc.Version})\");\n        continue;\n    }\n    try\n    {\n        doc.Save(p[2], seen[user]);\n        seen[user] = doc.Version;\n        Console.WriteLine($\"{user}: сохранено (v {doc.Version})\");\n    }\n    catch (ConcurrencyException e)\n    {\n        Console.WriteLine($\"{user}: {e.Message}\");\n    }\n}\n\nclass ConcurrencyException(string message) : Exception(message);\n\nclass Doc(string value)\n{\n    public string Value { get; private set; } = value;\n    public int Version { get; private set; } = 1;\n\n    public void Save(string value, int expectedVersion)\n    {\n        if (expectedVersion != Version)\n            throw new ConcurrencyException($\"конфликт, сейчас v {Version}\");\n        Value = value;\n        Version++;\n    }\n}",
    "method": "Проверка и запись находятся в одном методе, как условие WHERE Id = ... AND Version = ... в команде UPDATE. После конфликта пользователь должен прочитать запись снова и решить, что делать со своими изменениями.",
    "tests": [
     {
      "input": "черновик\nanna read\nbob read\nanna write готово\nbob write отмена\nbob read\nbob write отмена",
      "expected": "anna: черновик (v 1)\nbob: черновик (v 1)\nanna: сохранено (v 2)\nbob: конфликт, сейчас v 2\nbob: готово (v 2)\nbob: сохранено (v 3)"
     },
     {
      "input": "a\nx read\nx write b\nx write c\nx read",
      "expected": "x: a (v 1)\nx: сохранено (v 2)\nx: сохранено (v 3)\nx: c (v 3)"
     },
     {
      "input": "1\nu read\nw read\nw write 5\nu write 6\nu write 7",
      "expected": "u: 1 (v 1)\nw: 1 (v 1)\nw: сохранено (v 2)\nu: конфликт, сейчас v 2\nu: конфликт, сейчас v 2"
     }
    ]
   },
   {
    "q": "Постройте безопасный поиск. Из фильтров пользователя нужно составить SQL с параметрами. Разрешены только колонки name, price, stock. Операции: = (равно), > (больше), < (меньше), ~ (содержит, в SQL это LIKE со значением %текст%). Если колонка не разрешена, запрос отклоняется целиком.\n\n\nВходные данные:\nПервая строка — колонка сортировки, перед ней может стоять минус (по убыванию). Затем до конца ввода фильтры по одному: колонка, операция, значение через пробел. Значение может содержать пробелы. Фильтров может не быть.\n\nВыходные данные:\nЕсли какая-то колонка (сначала проверяются фильтры по порядку, затем сортировка) не разрешена — «Недопустимая колонка: имя». Иначе команда «SELECT * FROM products WHERE … ORDER BY …», условия соединены через AND, вместо значений @p0, @p1 и так далее; без фильтров части WHERE нет; при убывании в конце DESC. Затем параметры строками «@p0 = значение».",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] allowed = [\"name\", \"price\", \"stock\"];\nstring sort = Console.ReadLine()!;\nvar conditions = new List<string>();\nvar parameters = new List<string>();\ntry\n{\n    string? line;\n    while ((line = Console.ReadLine()) != null)\n    {\n        string[] p = line.Split(' ', 3);\n        string column = Safe(p[0]);\n        string name = $\"@p{parameters.Count}\";\n        conditions.Add(p[1] == \"~\" ? $\"{column} LIKE {name}\" : $\"{column} {Operation(p[1])} {name}\");\n        parameters.Add(p[1] == \"~\" ? $\"%{p[2]}%\" : p[2]);\n    }\n    bool desc = sort.StartsWith('-');\n    string order = Safe(desc ? sort[1..] : sort);\n\n    string sql = \"SELECT * FROM products\";\n    if (conditions.Count > 0) sql += \" WHERE \" + string.Join(\" AND \", conditions);\n    sql += $\" ORDER BY {order}\" + (desc ? \" DESC\" : \"\");\n    Console.WriteLine(sql);\n    for (int i = 0; i < parameters.Count; i++) Console.WriteLine($\"@p{i} = {parameters[i]}\");\n}\ncatch (ArgumentException e)\n{\n    Console.WriteLine(e.Message);\n}\n\nstring Safe(string column) => allowed.Contains(column)\n    ? column\n    : throw new ArgumentException($\"Недопустимая колонка: {column}\");\n\nstring Operation(string op) => op is \"=\" or \">\" or \"<\"\n    ? op\n    : throw new ArgumentException($\"Недопустимая операция: {op}\");",
    "method": "Значения идут только в параметры. Имена колонок параметром передать нельзя, поэтому сверяем их со списком: в команду попадает лишь то, что разрешено нами. Split с числом 3 оставляет пробелы внутри значения. Операцию тоже проверяем, ведь и она попадает в текст команды.",
    "tests": [
     {
      "input": "-price\nname ~ зелёный чай\nprice < 500",
      "expected": "SELECT * FROM products WHERE name LIKE @p0 AND price < @p1 ORDER BY price DESC\n@p0 = %зелёный чай%\n@p1 = 500"
     },
     {
      "input": "name",
      "expected": "SELECT * FROM products ORDER BY name"
     },
     {
      "input": "name;DROP\nstock = 0",
      "expected": "Недопустимая колонка: name;DROP"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что представляет собой DbSet<T>?",
    "o": [
     "Соединение с сервером базы",
     "Список применённых миграций",
     "Таблицу с сущностями типа T",
     "Копию базы в памяти"
    ],
    "a": 2,
    "e": "Запросы к DbSet переводятся в SQL к соответствующей таблице."
   },
   {
    "q": "Когда EF Core отправляет накопленные изменения в базу?",
    "o": [
     "При вызове SaveChangesAsync",
     "Сразу при изменении свойства",
     "При вызове метода Add",
     "При уничтожении DbContext"
    ],
    "a": 0,
    "e": "До этого изменения живут только в памяти контекста."
   },
   {
    "q": "Что такое миграция?",
    "o": [
     "Перенос данных на другой сервер",
     "Описание шага от старой схемы базы к новой",
     "Резервная копия базы",
     "Отмена последней транзакции"
    ],
    "a": 1,
    "e": "Миграции хранят вместе с кодом и применяют по порядку."
   },
   {
    "q": "Что не так с db.Products.ToList().Where(p => p.Price > 100)?",
    "o": [
     "Такой код не скомпилируется",
     "Фильтр выполнится дважды",
     "Вся таблица загрузится в память до фильтра",
     "Изменится порядок строк в таблице"
    ],
    "a": 2,
    "e": "После ToList работает обычный LINQ по памяти. Фильтр нужно ставить раньше."
   },
   {
    "q": "Загрузили 50 авторов и в цикле отдельно запросили книги каждого. Сколько запросов?",
    "o": [
     "1",
     "2",
     "51",
     "50"
    ],
    "a": 2,
    "e": "Один за авторами и по одному на каждого. Это и есть проблема N+1."
   },
   {
    "q": "Для чего нужен Include?",
    "o": [
     "Добавить новую запись в таблицу",
     "Подключить пространство имён",
     "Загрузить связанные данные вместе с основными",
     "Создать индекс по колонке"
    ],
    "a": 2,
    "e": "Без него навигационное свойство останется незагруженным."
   },
   {
    "q": "Что произойдёт, если не вызвать CommitAsync у транзакции?",
    "o": [
     "Изменения сохранятся сразу",
     "Изменения откатятся",
     "Сохранится только первая команда",
     "База будет удалена"
    ],
    "a": 1,
    "e": "При освобождении неподтверждённая транзакция отменяется."
   },
   {
    "q": "Какой код защищён от SQL-инъекции?",
    "o": [
     "FromSqlRaw(\"... Name = '\" + name + \"'\")",
     "FromSql($\"... Name = {name}\")",
     "cmd.CommandText = \"... \" + name",
     "FromSqlRaw(string.Concat(sql, name))"
    ],
    "a": 1,
    "e": "FromSql получает FormattableString и превращает значения в параметры."
   },
   {
    "q": "О чём говорит DbUpdateConcurrencyException?",
    "o": [
     "Закончились соединения с базой",
     "Запрос нельзя перевести в SQL",
     "Не применена миграция",
     "Запись успел изменить кто-то другой"
    ],
    "a": 3,
    "e": "Ожидаемая версия строки не совпала, команда изменила 0 строк."
   },
   {
    "q": "Чем Dapper отличается от EF Core?",
    "o": [
     "Он сам создаёт миграции",
     "SQL пишет программист, а Dapper раскладывает результат по объектам",
     "Он работает только с SQLite",
     "Он запрещает параметры в запросах"
    ],
    "a": 1,
    "e": "Dapper — тонкий слой над ADO.NET без отслеживания изменений."
   }
  ]
 },
 {
  "id": "cs-6-6",
  "body": "## Что такое архитектура\nМаленькую программу можно написать в одном файле. Но через год в ней сто экранов, пять разработчиков и новые требования каждую неделю. Если расчёт скидки перемешан с SQL и разбором HTTP, любое изменение ломает что-то соседнее.\n\n**Архитектура** — это решения о том, из каких частей состоит программа и кто от кого зависит. Хорошая архитектура отвечает на практические вопросы: где искать правило, что придётся менять при смене базы, можно ли проверить расчёт без сервера. Она не бесплатна: каждый слой — это дополнительный код. Поэтому сложность вводят тогда, когда она решает настоящую проблему.\n\n## Слои\nКлассическое деление состоит из трёх слоёв:\n- **представление** — HTTP-маршруты, экран или консоль: принять запрос, показать ответ;\n- **бизнес-логика** — правила: скидки, проверки, расчёты;\n- **доступ к данным** — SQL, файлы, чужие API.\n\nКаждый слой обращается только к следующему. Вот плохой вариант, где всё вместе, и исправленный:\n```csharp\n// плохо: ввод, правило и вывод в одной строке\nConsole.WriteLine($\"К оплате: {1200 - (1200 > 1000 ? 120 : 0)}\"); // К оплате: 1080\n\n// лучше: правило отдельно, его можно проверить и использовать снова\nConsole.WriteLine($\"К оплате: {PriceRules.Total(1200)}\"); // К оплате: 1080.0\n\nstatic class PriceRules\n{\n    public static decimal Total(decimal sum) => sum > 1000 ? sum * 0.9m : sum;\n}\n```\nУ простых слоёв есть слабость: логика зависит от слоя данных. Сменить базу или проверить правило без неё трудно.\n\n## Чистая архитектура\n**Чистая архитектура** разворачивает зависимость. В центре стоит бизнес, а база и веб — детали снаружи. Главное правило: **зависимости направлены только внутрь**.\n- **Domain** — сущности и правила. Ни от чего не зависит.\n- **Application** — сценарии («оформить заказ») и интерфейсы того, что им нужно. Знает только Domain.\n- **Infrastructure** — EF Core, почта, файлы. Реализует интерфейсы из Application.\n- **Web** — маршруты и настройка контейнера. Соединяет всё вместе.\n\nКаждый слой — отдельный проект, поэтому правило проверяет сам компилятор:\n```text\nShop.sln\n  src/Shop.Domain           (ссылок нет)\n  src/Shop.Application      -> Domain\n  src/Shop.Infrastructure   -> Application\n  src/Shop.Web              -> Application, Infrastructure\n  tests/Shop.Tests          -> Application\n```\nПриём, на котором это держится, — инверсия зависимостей: интерфейс принадлежит тому, кто им пользуется.\n```csharp\nvar service = new PlaceOrder(new MemoryOrders());\nConsole.WriteLine(service.Execute(\"Анна\", 500m)); // Заказ 1: Анна, 500\n\n// Application: сценарий и интерфейс\ninterface IOrders { int Add(string customer, decimal sum); }\nclass PlaceOrder(IOrders orders)\n{\n    public string Execute(string customer, decimal sum) =>\n        $\"Заказ {orders.Add(customer, sum)}: {customer}, {sum}\";\n}\n// Infrastructure: в настоящем проекте здесь был бы EF Core\nclass MemoryOrders : IOrders\n{\n    private readonly List<(string, decimal)> _items = [];\n    public int Add(string customer, decimal sum) { _items.Add((customer, sum)); return _items.Count; }\n}\n```\n### Модель с поведением\nПравила держат рядом с данными, внутри сущности. Если у `Order` открыты все `set`, любой код может поставить статус «Отправлен» неоплаченному заказу. Сущность с закрытыми `set` и методом `Ship()` этого не позволит. Классы без поведения называют **анемичной моделью**.\n\nМаленькие типы без номера, которые сравниваются по значению и сами проверяют себя, называются **объектами-значениями**: `Money`, `Email`, `Address`. Для них удобен `record`.\n\nАльтернатива слоям — **вертикальные срезы**: весь код одной возможности (запрос, проверка, обработчик) лежит в одной папке `Features/PlaceOrder`. Изменение обычно касается одной папки, а не четырёх проектов.\n\n## DTO и отображение\n**DTO** (data transfer object) — простой класс для передачи данных наружу. Почему не отдать саму сущность?\n- В ней есть лишнее: хеш пароля, внутренние пометки.\n- Клиент сможет прислать поле, которое менять нельзя, например `IsAdmin`.\n- Переименование свойства сломает всех клиентов API.\n- Взаимные ссылки «автор — книги — автор» зациклят JSON.\n\nПревращение сущности в DTO называют **отображением** (mapping). Чаще всего хватает метода расширения:\n```csharp\nvar user = new User { Id = 1, Name = \"Анна\", PasswordHash = \"x9f\" };\nConsole.WriteLine(user.ToDto()); // UserDto { Id = 1, Name = Анна }\n\nclass User\n{\n    public int Id { get; init; }\n    public required string Name { get; init; }\n    public required string PasswordHash { get; init; }\n}\nrecord UserDto(int Id, string Name);\nstatic class UserMapping\n{\n    public static UserDto ToDto(this User u) => new(u.Id, u.Name);\n}\n```\nРучной код прост: компилятор заметит забытый параметр. Есть и библиотеки: Mapperly создаёт такие методы при сборке, AutoMapper сопоставляет свойства через настройки (с 2025 года новые версии для компаний платные).\n\n## CQRS и медиатор\n**CQRS** — разделение команд и запросов. **Команда** меняет данные («оформить заказ»), **запрос** только читает («показать заказы»). Требования к ним разные: команде нужны правила и транзакция, запросу — скорость и готовая форма для экрана. Поэтому запрос может идти прямо к базе через `Select` или Dapper, минуя сущности. Две отдельные базы для этого не обязательны.\n\nКаждая операция — отдельный `record` и отдельный обработчик. **Медиатор** находит обработчик по типу сообщения, и маршруту не нужно знать, кто выполнит работу:\n```csharp\nvar m = new Mediator();\nm.Register<GetPrice, decimal>(q => q.Product == \"чай\" ? 250m : 0m);\nConsole.WriteLine(m.Send(new GetPrice(\"чай\"))); // 250\n\ninterface IRequest<TResult>;\nrecord GetPrice(string Product) : IRequest<decimal>;\n\nclass Mediator\n{\n    private readonly Dictionary<Type, Func<object, object>> _handlers = [];\n    public void Register<TRequest, TResult>(Func<TRequest, TResult> h)\n        where TRequest : IRequest<TResult> where TResult : notnull =>\n        _handlers[typeof(TRequest)] = r => h((TRequest)r);\n    public TResult Send<TResult>(IRequest<TResult> r) => (TResult)_handlers[r.GetType()](r);\n}\n```\nГлавная польза медиатора — **конвейер**: журнал, проверку и транзакцию можно обернуть вокруг всех обработчиков сразу. Это тот же паттерн Decorator. Цена — по коду труднее перейти от вызова к обработчику. Известная библиотека MediatR с 2025 года тоже стала платной для крупных компаний, а свой медиатор, как видите, занимает десяток строк.\n\n## Результат вместо исключений\nНеверный пароль или нехватка товара — не авария, а обычный исход. Исключение для него плохо подходит: по сигнатуре метода его не видно, его легко забыть поймать, и оно намного медленнее обычного возврата. Вместо него возвращают **результат** — значение или ошибку:\n```csharp\nConsole.WriteLine(Show(Withdraw(100, 30)));  // Остаток 70\nConsole.WriteLine(Show(Withdraw(100, 300))); // Ошибка: не хватает денег\n\nResult<int> Withdraw(int balance, int sum) =>\n    sum > balance ? Result<int>.Fail(\"не хватает денег\") : Result<int>.Ok(balance - sum);\nstring Show(Result<int> r) => r.IsOk ? $\"Остаток {r.Value}\" : $\"Ошибка: {r.Error}\";\n\nrecord Result<T>(bool IsOk, T? Value, string? Error)\n{\n    public static Result<T> Ok(T value) => new(true, value, null);\n    public static Result<T> Fail(string error) => new(false, default, error);\n    public Result<TNext> Then<TNext>(Func<T, Result<TNext>> next) =>\n        IsOk ? next(Value!) : Result<TNext>.Fail(Error!);\n}\n```\nМетод `Then` соединяет шаги: первый сбой проходит до конца, остальные шаги не выполняются. На границе результат превращают в ответ: успех — 200, «не найдено» — 404, нарушение правила — 409.\n\nИсключения остаются для неожиданного: пропала связь, испорчен файл, ошибка в самой программе.\n\n## Модульный монолит и микросервисы\n**Монолит** — одно приложение, которое запускается целиком. Это не ругательство: его легко запустить, отладить и развернуть, а транзакция работает сразу для всех данных. Плох не монолит, а путаница внутри.\n\n**Модульный монолит** разделён на части по бизнесу: Заказы, Склад, Оплата. У модуля свои таблицы и открытый интерфейс, внутренние классы помечены `internal`. Модули общаются через этот интерфейс или **события**: Заказы сообщают «заказ оформлен», Склад сам решает, что делать.\n\n**Микросервисы** — отдельные программы со своими базами, которые общаются по сети (HTTP, gRPC) или через брокер сообщений (RabbitMQ, Kafka). Они дают независимый выпуск и масштабирование, но добавляют трудности:\n- вызов по сети может не удаться, нужны тайм-ауты и повторы;\n- общей транзакции нет, данные согласуются не мгновенно;\n- нужны сбор журналов, трассировка, автоматическое развёртывание.\n\n### Outbox и повторная доставка\nЧто если заказ сохранён, а сообщение о нём отправить не удалось? Приём **Outbox**: сообщение пишут в таблицу той же базы в той же транзакции, а фоновая служба отправляет его потом. Сообщение может прийти дважды, поэтому получатель должен быть **идемпотентным**: повтор ничего не меняет. Для этого он запоминает номера обработанных сообщений.\n```csharp\nvar done = new HashSet<int>();\nint stock = 10;\nforeach (int messageId in new[] { 1, 2, 2 })\n    if (done.Add(messageId)) stock--;\nConsole.WriteLine(stock); // 8\n```\n> Начинайте с модульного монолита. Выделить готовый модуль в сервис намного проще, чем склеивать неудачно разрезанные микросервисы.\n\n## Типичные ошибки\n- Пять слоёв в программе из трёх экранов.\n- Domain ссылается на EF Core или ASP.NET Core.\n- Сущность базы уходит клиенту как ответ API.\n- Микросервисы с одной общей базой: все сложности и ни одного преимущества.\n\n## Итоги\n- Слои разделяют показ, правила и данные.\n- В чистой архитектуре зависимости направлены внутрь, к Domain.\n- DTO — договор с внешним миром, сущность наружу не отдают.\n- Команда меняет, запрос читает; медиатор находит обработчик.\n- Ожидаемую неудачу возвращают как Result, исключения — для неожиданной.\n- Сначала модули, микросервисы — когда есть причина.",
  "tasks": [
   {
    "q": "Превратите сущность User в DTO для ответа API. Хеш пароля наружу не отдаётся, а почта скрывается: от части до знака @ остаётся первая буква и три звёздочки.\n\n\nВходные данные:\nОдна строка: номер, имя, почта и хеш пароля через точку с запятой.\n\nВыходные данные:\nОдна строка вида «1 Анна a***@mail.tj».",
    "lang": "csharp",
    "starter": "string[] p = Console.ReadLine()!.Split(';');\nvar user = new User(int.Parse(p[0]), p[1], p[2], p[3]);\nUserDto dto = user.ToDto();\nConsole.WriteLine($\"{dto.Id} {dto.Name} {dto.Email}\");\n\nrecord User(int Id, string Name, string Email, string PasswordHash);\nrecord UserDto(int Id, string Name, string Email);\n\nstatic class UserMapping\n{\n    public static UserDto ToDto(this User u)\n    {\n        // создайте UserDto со скрытой почтой\n        return null!;\n    }\n}",
    "solution": "string[] p = Console.ReadLine()!.Split(';');\nvar user = new User(int.Parse(p[0]), p[1], p[2], p[3]);\nUserDto dto = user.ToDto();\nConsole.WriteLine($\"{dto.Id} {dto.Name} {dto.Email}\");\n\nrecord User(int Id, string Name, string Email, string PasswordHash);\nrecord UserDto(int Id, string Name, string Email);\n\nstatic class UserMapping\n{\n    public static UserDto ToDto(this User u)\n    {\n        string domain = u.Email[u.Email.IndexOf('@')..];\n        return new UserDto(u.Id, u.Name, $\"{u.Email[0]}***{domain}\");\n    }\n}",
    "method": "В UserDto просто нет поля для хеша, поэтому отдать его случайно невозможно. Диапазон [i..] берёт строку от знака @ до конца.",
    "tests": [
     {
      "input": "1;Анна;anna@mail.tj;x9f3",
      "expected": "1 Анна a***@mail.tj"
     },
     {
      "input": "25;Bob;b@site.com;zzz",
      "expected": "25 Bob b***@site.com"
     },
     {
      "input": "300;Тимур;timur.k@firma.uz;00aa",
      "expected": "300 Тимур t***@firma.uz"
     }
    ]
   },
   {
    "q": "Проверьте направление зависимостей. Слои от внутреннего к внешнему: Domain, Application, Infrastructure, Web. Слой может ссылаться только на более внутренние слои.\n\n\nВходные данные:\nДо конца ввода строки вида «Web -> Domain»: кто и на кого ссылается. Слова разделены пробелами.\n\nВыходные данные:\nДля каждого нарушения строка «Нарушение: A -> B» в порядке ввода. Если нарушений нет — «Архитектура в порядке».",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] layers = [\"Domain\", \"Application\", \"Infrastructure\", \"Web\"];\nint errors = 0;\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    if (Array.IndexOf(layers, p[2]) >= Array.IndexOf(layers, p[0]))\n    {\n        errors++;\n        Console.WriteLine($\"Нарушение: {p[0]} -> {p[2]}\");\n    }\n}\nif (errors == 0) Console.WriteLine(\"Архитектура в порядке\");",
    "method": "Номер слоя в массиве — это его расстояние от центра. Ссылка правильная, если номер цели строго меньше. Такие проверки пишут и в настоящих проектах, например с библиотекой NetArchTest.",
    "tests": [
     {
      "input": "Application -> Domain\nInfrastructure -> Application\nWeb -> Infrastructure",
      "expected": "Архитектура в порядке"
     },
     {
      "input": "Domain -> Infrastructure\nWeb -> Domain\nApplication -> Web",
      "expected": "Нарушение: Domain -> Infrastructure\nНарушение: Application -> Web"
     },
     {
      "input": "Application -> Infrastructure",
      "expected": "Нарушение: Application -> Infrastructure"
     }
    ]
   },
   {
    "q": "Сделайте объект-значение Money. Складывать можно только суммы в одной валюте, иначе метод Add бросает InvalidOperationException с текстом «Разные валюты: A и B». Сложите все суммы по порядку.\n\n\nВходные данные:\nОдна строка: суммы через точку с запятой, каждая в виде «100 TJS» (целое число и валюта через пробел).\n\nВыходные данные:\nИтог в виде «350 TJS» или текст исключения.",
    "lang": "csharp",
    "starter": "var sums = Console.ReadLine()!.Split(';').Select(Money.Parse).ToList();\n// сложите суммы и поймайте исключение\n\nrecord Money(int Amount, string Currency)\n{\n    public static Money Parse(string text)\n    {\n        string[] p = text.Split(' ');\n        return new Money(int.Parse(p[0]), p[1]);\n    }\n    // метод Add и ToString\n}",
    "solution": "var sums = Console.ReadLine()!.Split(';').Select(Money.Parse).ToList();\ntry\n{\n    Money total = sums.Aggregate((a, b) => a.Add(b));\n    Console.WriteLine(total);\n}\ncatch (InvalidOperationException e)\n{\n    Console.WriteLine(e.Message);\n}\n\nrecord Money(int Amount, string Currency)\n{\n    public static Money Parse(string text)\n    {\n        string[] p = text.Split(' ');\n        return new Money(int.Parse(p[0]), p[1]);\n    }\n\n    public Money Add(Money other) => other.Currency == Currency\n        ? this with { Amount = Amount + other.Amount }\n        : throw new InvalidOperationException($\"Разные валюты: {Currency} и {other.Currency}\");\n\n    public override string ToString() => $\"{Amount} {Currency}\";\n}",
    "method": "Тип Money не даёт перепутать сомони с долларами: правило живёт внутри типа, и обойти его нельзя. Это ошибка программиста, а не обычный исход, поэтому здесь исключение уместно. record даёт with и сравнение по значению.",
    "tests": [
     {
      "input": "100 TJS;250 TJS",
      "expected": "350 TJS"
     },
     {
      "input": "10 USD;5 USD;7 EUR;1 USD",
      "expected": "Разные валюты: USD и EUR"
     },
     {
      "input": "42 UZS",
      "expected": "42 UZS"
     }
    ]
   },
   {
    "q": "Регистрация проверяет данные шагами и останавливается на первой ошибке. Шаги: имя не короче 2 знаков (иначе «короткое имя»), возраст — целое число (иначе «возраст не число»), возраст от 18 (иначе «только с 18 лет»). Допишите метод Then и соедините шаги. Исключения не используйте.\n\n\nВходные данные:\nДо конца ввода строки: имя и возраст через точку с запятой.\n\nВыходные данные:\nДля каждой строки «OK имя возраст» или «Ошибка: текст».",
    "lang": "csharp",
    "starter": "string? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(';');\n    Result<int> r = CheckName(p[0]); // добавьте .Then(...) с остальными шагами\n    Console.WriteLine(r.IsOk ? $\"OK {p[0]} {r.Value}\" : $\"Ошибка: {r.Error}\");\n}\n\nrecord Result<T>(bool IsOk, T? Value, string? Error)\n{\n    public static Result<T> Ok(T value) => new(true, value, null);\n    public static Result<T> Fail(string error) => new(false, default, error);\n    // метод Then<TNext>\n}",
    "solution": "string? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(';');\n    Result<int> r = CheckName(p[0]).Then(_ => ParseAge(p[1])).Then(CheckAge);\n    Console.WriteLine(r.IsOk ? $\"OK {p[0]} {r.Value}\" : $\"Ошибка: {r.Error}\");\n}\n\nResult<string> CheckName(string name) =>\n    name.Length >= 2 ? Result<string>.Ok(name) : Result<string>.Fail(\"короткое имя\");\n\nResult<int> ParseAge(string text) =>\n    int.TryParse(text, out int age) ? Result<int>.Ok(age) : Result<int>.Fail(\"возраст не число\");\n\nResult<int> CheckAge(int age) =>\n    age >= 18 ? Result<int>.Ok(age) : Result<int>.Fail(\"только с 18 лет\");\n\nrecord Result<T>(bool IsOk, T? Value, string? Error)\n{\n    public static Result<T> Ok(T value) => new(true, value, null);\n    public static Result<T> Fail(string error) => new(false, default, error);\n\n    public Result<TNext> Then<TNext>(Func<T, Result<TNext>> next) =>\n        IsOk ? next(Value!) : Result<TNext>.Fail(Error!);\n}",
    "method": "Then вызывает следующий шаг только после успеха, а ошибку передаёт дальше без изменений. Цепочка читается как список правил. Если шаг уже имеет нужный вид, в Then можно передать само имя метода.",
    "tests": [
     {
      "input": "Анна;25\nЯ;30\nОлег;17",
      "expected": "OK Анна 25\nОшибка: короткое имя\nОшибка: только с 18 лет"
     },
     {
      "input": "Bob;abc\nBob;18",
      "expected": "Ошибка: возраст не число\nOK Bob 18"
     },
     {
      "input": "X;много",
      "expected": "Ошибка: короткое имя"
     }
    ]
   },
   {
    "q": "Разделите команды и запросы. Команда «add имя количество» добавляет товар на склад, «take имя количество» забирает, если хватает. Запрос «get имя» показывает остаток, «low n» — имена товаров с остатком меньше n по алфавиту. Команды ничего не возвращают, кроме успеха, а запросы не меняют данные: для них передавайте в обработчик только IReadOnlyDictionary.\n\n\nВходные данные:\nДо конца ввода строки с командами и запросами. Количества — целые числа от 1 до 1000, имена без пробелов.\n\nВыходные данные:\nДля команд «ok» или «отказ» (если товара не хватает). Для get — число (0, если товара нет). Для low — имена через пробел или знак -, если таких нет.",
    "lang": "csharp",
    "starter": "",
    "solution": "var stock = new Dictionary<string, int>();\nvar commands = new Commands(stock);\nvar queries = new Queries(stock);\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    string answer = p[0] switch\n    {\n        \"add\" => commands.Add(p[1], int.Parse(p[2])) ? \"ok\" : \"отказ\",\n        \"take\" => commands.Take(p[1], int.Parse(p[2])) ? \"ok\" : \"отказ\",\n        \"get\" => queries.Get(p[1]).ToString(),\n        _ => queries.Low(int.Parse(p[1])),\n    };\n    Console.WriteLine(answer);\n}\n\nclass Commands(Dictionary<string, int> stock)\n{\n    public bool Add(string name, int count)\n    {\n        stock[name] = stock.GetValueOrDefault(name) + count;\n        return true;\n    }\n    public bool Take(string name, int count)\n    {\n        int have = stock.GetValueOrDefault(name);\n        if (have < count) return false;\n        stock[name] = have - count;\n        return true;\n    }\n}\n\nclass Queries(IReadOnlyDictionary<string, int> stock)\n{\n    public int Get(string name) => stock.GetValueOrDefault(name);\n    public string Low(int limit)\n    {\n        var names = stock.Where(x => x.Value < limit).Select(x => x.Key).Order(StringComparer.Ordinal).ToList();\n        return names.Count == 0 ? \"-\" : string.Join(' ', names);\n    }\n}",
    "method": "Класс Queries получает словарь как IReadOnlyDictionary, поэтому компилятор не позволит ему изменить остаток. По названию класса сразу понятно, безопасно ли повторять вызов. Товар с остатком 0 остаётся в словаре и попадает в low.",
    "tests": [
     {
      "input": "add tea 5\ntake tea 3\nget tea\ntake tea 3\nlow 10",
      "expected": "ok\nok\n2\nотказ\ntea"
     },
     {
      "input": "get milk\nlow 5\nadd milk 5\nlow 5",
      "expected": "0\n-\nok\n-"
     },
     {
      "input": "add b 1\nadd a 2\nadd c 9\ntake b 1\nlow 3",
      "expected": "ok\nok\nok\nok\na b"
     }
    ]
   },
   {
    "q": "Допишите медиатор. Метод Register запоминает обработчик для типа запроса, Send находит его по типу. Если обработчика нет, Send бросает InvalidOperationException с текстом «Нет обработчика: ИмяТипа».\n\n\nВходные данные:\nДо конца ввода строки: «sum a b» (сложить), «len слово» (длина) или «ping». Числа целые.\n\nВыходные данные:\nОтвет обработчика: сумма или длина. Для ping обработчика нет, выведите текст исключения.",
    "lang": "csharp",
    "starter": "var m = new Mediator();\nm.Register<Sum, int>(r => r.A + r.B);\nm.Register<Len, int>(r => r.Word.Length);\n// прочитайте строки, создайте запросы и отправьте их через m.Send\n\ninterface IRequest<TResult>;\nrecord Sum(int A, int B) : IRequest<int>;\nrecord Len(string Word) : IRequest<int>;\nrecord Ping : IRequest<int>;\n\nclass Mediator\n{\n    // словарь обработчиков, Register и Send\n}",
    "solution": "var m = new Mediator();\nm.Register<Sum, int>(r => r.A + r.B);\nm.Register<Len, int>(r => r.Word.Length);\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    IRequest<int> request = p[0] switch\n    {\n        \"sum\" => new Sum(int.Parse(p[1]), int.Parse(p[2])),\n        \"len\" => new Len(p[1]),\n        _ => new Ping(),\n    };\n    try\n    {\n        Console.WriteLine(m.Send(request));\n    }\n    catch (InvalidOperationException e)\n    {\n        Console.WriteLine(e.Message);\n    }\n}\n\ninterface IRequest<TResult>;\nrecord Sum(int A, int B) : IRequest<int>;\nrecord Len(string Word) : IRequest<int>;\nrecord Ping : IRequest<int>;\n\nclass Mediator\n{\n    private readonly Dictionary<Type, Func<object, object>> _handlers = [];\n\n    public void Register<TRequest, TResult>(Func<TRequest, TResult> handler)\n        where TRequest : IRequest<TResult> where TResult : notnull =>\n        _handlers[typeof(TRequest)] = r => handler((TRequest)r);\n\n    public TResult Send<TResult>(IRequest<TResult> request)\n    {\n        if (!_handlers.TryGetValue(request.GetType(), out var handler))\n            throw new InvalidOperationException($\"Нет обработчика: {request.GetType().Name}\");\n        return (TResult)handler(request);\n    }\n}",
    "method": "Ключ словаря — тип запроса. В словаре лежат функции одного вида, от object к object, а преобразование типов спрятано внутри медиатора. Берём request.GetType(), а не typeof: переменная объявлена как интерфейс. Отсутствие обработчика — ошибка программиста, поэтому исключение.",
    "tests": [
     {
      "input": "sum 2 3\nlen архитектура",
      "expected": "5\n11"
     },
     {
      "input": "ping\nsum -5 5",
      "expected": "Нет обработчика: Ping\n0"
     },
     {
      "input": "len a\nping\nlen net",
      "expected": "1\nНет обработчика: Ping\n3"
     }
    ]
   },
   {
    "q": "Постройте конвейер вокруг обработчика. Обработчик считает частное двух целых чисел (деление нацело). Обёртка Validation возвращает «ошибка: деление на ноль», не вызывая обработчик, если делитель 0. Обёртка Cache запоминает ответы для пары чисел. Обёртка Log печатает «-> a b» до и «<- ответ» после. Вызов снаружи внутрь: Log, Cache, Validation, обработчик. Обработчик при каждом вызове увеличивает счётчик.\n\n\nВходные данные:\nДо конца ввода строки: два целых числа через пробел.\n\nВыходные данные:\nДля каждой строки две строки журнала. В конце «Вызовов обработчика: k».",
    "lang": "csharp",
    "starter": "int calls = 0;\nFunc<(int A, int B), string> handler = r => { calls++; return (r.A / r.B).ToString(); };\n// соберите конвейер: handler = Log(Cache(Validation(handler)));\n\nFunc<(int A, int B), string> Log(Func<(int A, int B), string> next) => r =>\n{\n    // печать до, вызов next, печать после\n    return next(r);\n};",
    "solution": "int calls = 0;\nFunc<(int A, int B), string> handler = r => { calls++; return (r.A / r.B).ToString(); };\nhandler = Log(Cache(Validation(handler)));\n\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    int[] n = line.Split(' ').Select(int.Parse).ToArray();\n    handler((n[0], n[1]));\n}\nConsole.WriteLine($\"Вызовов обработчика: {calls}\");\n\nFunc<(int A, int B), string> Log(Func<(int A, int B), string> next) => r =>\n{\n    Console.WriteLine($\"-> {r.A} {r.B}\");\n    string answer = next(r);\n    Console.WriteLine($\"<- {answer}\");\n    return answer;\n};\n\nFunc<(int A, int B), string> Cache(Func<(int A, int B), string> next)\n{\n    var saved = new Dictionary<(int, int), string>();\n    return r =>\n    {\n        if (!saved.TryGetValue(r, out string? answer))\n        {\n            answer = next(r);\n            saved[r] = answer;\n        }\n        return answer;\n    };\n}\n\nFunc<(int A, int B), string> Validation(Func<(int A, int B), string> next) => r =>\n    r.B == 0 ? \"ошибка: деление на ноль\" : next(r);",
    "method": "Каждая обёртка получает следующую функцию и возвращает новую с тем же видом, поэтому их можно вкладывать в любом порядке. Словарь кэша создаётся один раз вне лямбды и живёт благодаря замыканию. Так же работают middleware и конвейер медиатора.",
    "tests": [
     {
      "input": "10 3\n10 3\n7 0",
      "expected": "-> 10 3\n<- 3\n-> 10 3\n<- 3\n-> 7 0\n<- ошибка: деление на ноль\nВызовов обработчика: 1"
     },
     {
      "input": "8 2\n9 3",
      "expected": "-> 8 2\n<- 4\n-> 9 3\n<- 3\nВызовов обработчика: 2"
     },
     {
      "input": "1 0",
      "expected": "-> 1 0\n<- ошибка: деление на ноль\nВызовов обработчика: 0"
     }
    ]
   },
   {
    "q": "Модули монолита не должны зависеть друг от друга по кругу. Найдите порядок, в котором их можно собрать: модуль собирается после всех, от кого он зависит. Если готовых к сборке несколько, выбирайте первый по алфавиту.\n\n\nВходные данные:\nДо конца ввода строки вида «Orders: Catalog Users»: модуль и его зависимости через пробел. Если зависимостей нет, после двоеточия ничего нет. Каждый модуль описан ровно один раз.\n\nВыходные данные:\nИмена модулей через пробел в порядке сборки. Если сборка невозможна из-за круга — «Цикл: » и оставшиеся модули по алфавиту через пробел.",
    "lang": "csharp",
    "starter": "",
    "solution": "var deps = new Dictionary<string, HashSet<string>>();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(':');\n    deps[p[0]] = p[1].Split(' ', StringSplitOptions.RemoveEmptyEntries).ToHashSet();\n}\nvar order = new List<string>();\nwhile (deps.Count > 0)\n{\n    string? ready = deps.Where(d => d.Value.Count == 0).Select(d => d.Key).Min(StringComparer.Ordinal);\n    if (ready == null) break;\n    order.Add(ready);\n    deps.Remove(ready);\n    foreach (var set in deps.Values) set.Remove(ready);\n}\nConsole.WriteLine(deps.Count == 0\n    ? string.Join(' ', order)\n    : \"Цикл: \" + string.Join(' ', deps.Keys.Order(StringComparer.Ordinal)));",
    "method": "Берём модуль без зависимостей, убираем его из чужих списков и повторяем. Если свободных нет, а модули остались, среди них есть круг. Min для пустой последовательности строк возвращает null. Круг между модулями разрывают событием или интерфейсом.",
    "tests": [
     {
      "input": "Orders: Catalog Users\nCatalog:\nUsers:\nPayments: Orders",
      "expected": "Catalog Users Orders Payments"
     },
     {
      "input": "A: B\nB: C\nC: A\nD:",
      "expected": "Цикл: A B C"
     },
     {
      "input": "Web: App\nApp: Domain\nDomain:",
      "expected": "Domain App Web"
     }
    ]
   },
   {
    "q": "Модули общаются событиями, и одно событие может прийти дважды. Склад получает события «номер placed товар количество» (заказ оформлен — резерв уменьшает остаток) и «номер cancelled товар количество» (заказ отменён — остаток возвращается). Повтор события с тем же номером нужно пропустить. Если товара для резерва не хватает, склад не меняет остаток и публикует событие rejected.\n\n\nВходные данные:\nПервая строка — остатки в виде товар=число через пробел. Затем до конца ввода события. Все товары есть в первой строке. Отклонённые заказы не отменяют.\n\nВыходные данные:\nДля каждого события строка: «номер reserved», «номер returned», «номер rejected» или «номер duplicate». В конце остатки в исходном порядке в виде товар=число через пробел.",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] start = Console.ReadLine()!.Split(' ');\nvar stock = start.Select(x => x.Split('=')).ToDictionary(p => p[0], p => int.Parse(p[1]));\nvar processed = new HashSet<string>();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    Console.WriteLine($\"{p[0]} {Handle(p[0], p[1], p[2], int.Parse(p[3]))}\");\n}\nConsole.WriteLine(string.Join(' ', start.Select(x => x.Split('=')[0]).Select(n => $\"{n}={stock[n]}\")));\n\nstring Handle(string id, string type, string product, int count)\n{\n    if (!processed.Add(id)) return \"duplicate\";\n    if (type == \"cancelled\")\n    {\n        stock[product] += count;\n        return \"returned\";\n    }\n    if (stock[product] < count) return \"rejected\";\n    stock[product] -= count;\n    return \"reserved\";\n}",
    "method": "Номер запоминаем раньше всего остального, поэтому повтор ничего не изменит: обработчик идемпотентен. В настоящей системе номер записывают в базу в одной транзакции с остатком, иначе сбой между двумя записями всё испортит.",
    "tests": [
     {
      "input": "tea=10 milk=2\n1 placed tea 4\n1 placed tea 4\n2 placed milk 3\n3 cancelled tea 4",
      "expected": "1 reserved\n1 duplicate\n2 rejected\n3 returned\ntea=10 milk=2"
     },
     {
      "input": "pen=5\n10 placed pen 5\n11 placed pen 1",
      "expected": "10 reserved\n11 rejected\npen=0"
     },
     {
      "input": "a=1 b=1\n5 placed b 1\n6 cancelled b 1\n6 cancelled b 1\n7 placed b 1",
      "expected": "5 reserved\n6 returned\n6 duplicate\n7 reserved\na=1 b=0"
     }
    ]
   },
   {
    "q": "Напишите сценарий «оформить заказ» по правилам чистой архитектуры. Класс PlaceOrder зависит только от интерфейсов IProducts (найти цену и остаток, списать товар) и IOrders (сохранить заказ и вернуть его номер, начиная с 1). Он возвращает Result. Ошибки проверяются по порядку: «NotFound» — товара нет, «Conflict» — не хватает остатка. Внешний слой превращает результат в ответ: успех — «201 номер сумма», NotFound — «404», Conflict — «409».\n\n\nВходные данные:\nПервая строка — число товаров n (от 1 до 50). Дальше n строк: название, цена и остаток через пробел (целые числа). Затем до конца ввода заказы: название и количество через пробел.\n\nВыходные данные:\nДля каждого заказа ответ в отдельной строке.",
    "lang": "csharp",
    "starter": "// внешний слой: чтение ввода, создание классов, превращение Result в код ответа\n\nenum Error { None, NotFound, Conflict }\nrecord Result(Error Error, int OrderId = 0, int Total = 0);\n\ninterface IProducts\n{\n    (int Price, int Stock)? Find(string name);\n    void Take(string name, int count);\n}\ninterface IOrders { int Add(string product, int count, int total); }\n\nclass PlaceOrder(IProducts products, IOrders orders)\n{\n    public Result Execute(string product, int count)\n    {\n        // сценарий\n        return new Result(Error.NotFound);\n    }\n}\n// MemoryProducts и MemoryOrders",
    "solution": "var products = new MemoryProducts();\nint n = int.Parse(Console.ReadLine()!);\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    products.Add(p[0], int.Parse(p[1]), int.Parse(p[2]));\n}\nvar useCase = new PlaceOrder(products, new MemoryOrders());\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    Result r = useCase.Execute(p[0], int.Parse(p[1]));\n    Console.WriteLine(r.Error switch\n    {\n        Error.None => $\"201 {r.OrderId} {r.Total}\",\n        Error.NotFound => \"404\",\n        _ => \"409\",\n    });\n}\n\nenum Error { None, NotFound, Conflict }\nrecord Result(Error Error, int OrderId = 0, int Total = 0);\n\ninterface IProducts\n{\n    (int Price, int Stock)? Find(string name);\n    void Take(string name, int count);\n}\ninterface IOrders { int Add(string product, int count, int total); }\n\nclass PlaceOrder(IProducts products, IOrders orders)\n{\n    public Result Execute(string product, int count)\n    {\n        var found = products.Find(product);\n        if (found == null) return new Result(Error.NotFound);\n        var (price, stock) = found.Value;\n        if (stock < count) return new Result(Error.Conflict);\n        products.Take(product, count);\n        int total = price * count;\n        return new Result(Error.None, orders.Add(product, count, total), total);\n    }\n}\n\nclass MemoryProducts : IProducts\n{\n    private readonly Dictionary<string, (int Price, int Stock)> _items = [];\n    public void Add(string name, int price, int stock) => _items[name] = (price, stock);\n    public (int Price, int Stock)? Find(string name) =>\n        _items.TryGetValue(name, out var item) ? item : null;\n    public void Take(string name, int count)\n    {\n        var (price, stock) = _items[name];\n        _items[name] = (price, stock - count);\n    }\n}\n\nclass MemoryOrders : IOrders\n{\n    private readonly List<(string, int, int)> _orders = [];\n    public int Add(string product, int count, int total)\n    {\n        _orders.Add((product, count, total));\n        return _orders.Count;\n    }\n}",
    "method": "PlaceOrder не знает ни о консоли, ни о кодах HTTP, ни о способе хранения. Классы Memory легко заменить на EF Core, не трогая сценарий, а в тестах использовать как заглушки. Код 409 выбирает внешний слой, потому что это понятие веба.",
    "tests": [
     {
      "input": "2\ntea 250 3\nmilk 100 10\ntea 2\ntea 2\nmilk 10",
      "expected": "201 1 500\n409\n201 2 1000"
     },
     {
      "input": "1\npen 15 1\nbook 1\npen 1\npen 1",
      "expected": "404\n201 1 15\n409"
     },
     {
      "input": "1\ncup 300 0\ncup 1",
      "expected": "409"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Куда направлены зависимости в чистой архитектуре?",
    "o": [
     "От Domain к Infrastructure",
     "Внутрь, к Domain",
     "Во все стороны одинаково",
     "От Application к Web"
    ],
    "a": 1,
    "e": "Центр с бизнес-правилами не знает ни о базе, ни о вебе."
   },
   {
    "q": "В каком слое объявляют интерфейс IOrders, если им пользуется сценарий?",
    "o": [
     "Infrastructure, рядом с EF Core",
     "Application, рядом со сценарием",
     "Web, рядом с маршрутами",
     "В тестовом проекте"
    ],
    "a": 1,
    "e": "Интерфейс принадлежит тому, кому он нужен, а реализация приходит снаружи."
   },
   {
    "q": "Почему сущность базы не отдают клиенту напрямую?",
    "o": [
     "JSON не поддерживает классы",
     "Наружу попадут лишние поля, а API привяжется к таблицам",
     "Это запрещает EF Core",
     "Сущность нельзя прочитать дважды"
    ],
    "a": 1,
    "e": "DTO содержит только то, что обещано клиенту."
   },
   {
    "q": "Чем команда отличается от запроса в CQRS?",
    "o": [
     "Команда меняет данные, запрос только читает",
     "Команда работает быстрее",
     "Запрос всегда асинхронный",
     "Команда не проходит проверку"
    ],
    "a": 0,
    "e": "Поэтому их можно развивать и ускорять по-разному."
   },
   {
    "q": "Что делает медиатор?",
    "o": [
     "Переводит LINQ в SQL",
     "Создаёт DTO из сущности",
     "Управляет транзакциями базы",
     "Находит обработчик по типу сообщения"
    ],
    "a": 3,
    "e": "Отправитель не знает, какой класс выполнит работу."
   },
   {
    "q": "Когда лучше вернуть Result, а не бросить исключение?",
    "o": [
     "Когда неудача ожидаема, например товар закончился",
     "Когда пропала связь с базой",
     "Когда в коде ошибка",
     "Когда нужно остановить программу"
    ],
    "a": 0,
    "e": "Исключения оставляют для неожиданных ситуаций."
   },
   {
    "q": "Что такое анемичная модель?",
    "o": [
     "Модель без первичного ключа",
     "Модель, которая занимает мало памяти",
     "Сущности только с данными, а правила разбросаны снаружи",
     "Модель без навигационных свойств"
    ],
    "a": 2,
    "e": "Тогда любой код может привести объект в неверное состояние."
   },
   {
    "q": "Главная трудность микросервисов по сравнению с монолитом?",
    "o": [
     "Их нельзя написать на C#",
     "Вызовы идут по сети, и общей транзакции нет",
     "Их нельзя запускать в Docker",
     "В них нельзя хранить данные"
    ],
    "a": 1,
    "e": "Нужны тайм-ауты, повторы и согласование данных."
   },
   {
    "q": "Что решает приём Outbox?",
    "o": [
     "Ускоряет чтение из базы",
     "Сжимает сообщения для сети",
     "Сообщение не потеряется, если данные уже сохранены",
     "Проверяет права пользователя"
    ],
    "a": 2,
    "e": "Сообщение пишется в той же транзакции и отправляется позже."
   },
   {
    "q": "Что значит «идемпотентный обработчик»?",
    "o": [
     "Повтор того же сообщения ничего не меняет",
     "Он работает без ошибок",
     "Он обрабатывает сообщения по алфавиту",
     "Он вызывается только один раз"
    ],
    "a": 0,
    "e": "Сообщения могут приходить повторно, и это не должно портить данные."
   }
  ]
 },
 {
  "id": "cs-6-7",
  "body": "## Один язык — много платформ\nСерверы — только одна из дорог в C#. Тот же язык работает в играх, программах для Windows, мобильных приложениях и прямо в браузере. Классы, LINQ, `async` и тесты везде одинаковы, а меняется то, **кто вызывает ваш код**: сервер, игровой движок или окно с кнопками.\n\nВ этом уроке вы познакомитесь с главной идеей каждой платформы. Самих платформ в приложении курса нет, поэтому их код показан как текст, а идеи мы запустим в консоли.\n\n## Unity и игровой цикл\n**Unity** — популярный игровой движок. Он рисует графику, считает физику, играет звук, а поведение вы пишете на C#. Ещё два движка с C# — Godot и MonoGame.\n\nСцена состоит из **игровых объектов** (GameObject). Сам объект пуст, свойства дают **компоненты**: положение `Transform`, картинка, физическое тело, ваш скрипт. Это композиция, о которой вы читали в уроке об интерфейсах. Скрипт — класс-наследник `MonoBehaviour`:\n```text\nusing UnityEngine;\n\npublic class Player : MonoBehaviour\n{\n    [SerializeField] private float speed = 5f;   // число видно в редакторе\n    private Rigidbody2D body;\n\n    private void Awake() => body = GetComponent<Rigidbody2D>();\n    private void Update() { /* каждый кадр */ }\n    private void OnTriggerEnter2D(Collider2D other)\n    {\n        if (other.CompareTag(\"Coin\")) Destroy(other.gameObject);\n    }\n}\n```\nМетода `Main` здесь нет. Движок сам крутит **игровой цикл**: прочитать ввод, обновить мир, нарисовать кадр, повторить. В нужные моменты он вызывает ваши методы: `Awake` и `Start` — один раз в начале, `Update` — каждый кадр, `FixedUpdate` — с постоянным шагом для физики, `OnDestroy` — в конце.\n\n> Unity 6 поддерживает C# 9, а не C# 14. Первичных конструкторов классов и выражений коллекций там ещё нет. Перед работой проверьте версию в документации вашего Unity.\n\n### Сопрограммы\nЧтобы подождать две секунды, нельзя останавливать `Update`: замрёт вся игра. Unity использует `yield return`, который вы знаете по итераторам. Движок продолжает метод в следующем кадре:\n```csharp\nIEnumerator<string> Blink()\n{\n    yield return \"погас\";\n    yield return \"горит\";\n}\nvar step = Blink();\nint frame = 0;\nwhile (step.MoveNext()) Console.WriteLine($\"кадр {++frame}: {step.Current}\");\n// кадр 1: погас\n// кадр 2: горит\n```\n\n## Update и deltaTime\nСамая частая ошибка новичка — сдвигать героя на одинаковое расстояние каждый кадр. На быстром компьютере 120 кадров в секунду, на слабом 30, и герой побежит в четыре раза медленнее. Поэтому скорость задают **в секунду** и умножают на `Time.deltaTime` — время, прошедшее с прошлого кадра:\n```csharp\ndouble Run(int fps, double seconds)\n{\n    double x = 0, speed = 5, deltaTime = 1.0 / fps;\n    for (int i = 0; i < fps * seconds; i++) x += speed * deltaTime;\n    return x;\n}\nConsole.WriteLine($\"{Run(30, 2):F2}\");  // 10.00\nConsole.WriteLine($\"{Run(120, 2):F2}\"); // 10.00\n```\nТак же считают таймеры: `cooldown -= Time.deltaTime`, и когда значение не больше нуля, можно стрелять снова.\n\nФизике нужен ровный шаг, иначе при долгом кадре пуля пролетит сквозь стену. Движок **накапливает** время и делает столько одинаковых шагов, сколько поместилось:\n```csharp\ndouble stock = 0, step = 0.02;\nforeach (double dt in new[] { 0.05, 0.01 })\n{\n    stock += dt;\n    int count = 0;\n    while (stock >= step - 1e-9) { stock -= step; count++; }\n    Console.WriteLine($\"шагов физики: {count}\");\n}\n// шагов физики: 2\n// шагов физики: 1\n```\nМаленькая поправка `1e-9` нужна, потому что `double` хранит дроби приблизительно.\n\nВнутри `Update` не создавайте лишние объекты: LINQ, склейка строк и `new` каждый кадр загружают сборщик мусора, и игра дёргается. Пули и врагов берут из **пула объектов**: не уничтожают, а выключают и используют снова.\n\n## WPF и MVVM\n**WPF** — технология для программ Windows с окнами. Рядом стоят более старая и простая Windows Forms, новая WinUI 3 и Avalonia, которая работает ещё на Linux и macOS. Внешний вид описывают на языке разметки **XAML**:\n```text\n<TextBox Text=\"{Binding Name, UpdateSourceTrigger=PropertyChanged}\" />\n<TextBlock Text=\"{Binding Greeting}\" />\n<Button Content=\"Сохранить\" Command=\"{Binding SaveCommand}\" />\n```\nСлово `Binding` — **привязка**: поле на экране связано со свойством объекта. Отсюда паттерн **MVVM**:\n- **Model** — данные и правила;\n- **View** — разметка, окно;\n- **ViewModel** — свойства и команды для экрана. Она ничего не знает об окнах, поэтому её легко проверять тестами.\n\nКак экран узнаёт, что свойство изменилось? ViewModel сообщает об этом событием из интерфейса `INotifyPropertyChanged`:\n```csharp\nusing System.ComponentModel;\nusing System.Runtime.CompilerServices;\n\nvar vm = new UserVm();\nvm.PropertyChanged += (_, e) => Console.WriteLine($\"обновить {e.PropertyName}\");\nvm.Name = \"Анна\"; // обновить Name\nvm.Name = \"Анна\"; // ничего: значение то же\n\nclass UserVm : INotifyPropertyChanged\n{\n    public event PropertyChangedEventHandler? PropertyChanged;\n    public string Name { get; set => Set(ref field, value); } = \"\";\n\n    private void Set<T>(ref T place, T value, [CallerMemberName] string? name = null)\n    {\n        if (EqualityComparer<T>.Default.Equals(place, value)) return;\n        place = value;\n        PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(name));\n    }\n}\n```\nСлово `field` — это скрытое поле самого свойства, его не нужно объявлять. Атрибут `CallerMemberName` подставляет имя свойства, из которого вызван метод.\n\nКнопка привязана не к методу, а к **команде** — объекту с интерфейсом `ICommand`. У неё есть `Execute` (сделать) и `CanExecute` (можно ли сейчас): если нельзя, кнопка сама становится серой. Библиотека CommunityToolkit.Mvvm создаёт весь этот код по атрибутам `[ObservableProperty]` и `[RelayCommand]`.\n\nДля списков используют `ObservableCollection<T>`: она сообщает о добавлении и удалении элементов.\n\n> Менять элементы экрана можно только из главного потока. Долгую работу запускайте через await, тогда окно не зависнет, а после await код вернётся в главный поток.\n\n## .NET MAUI\n**.NET MAUI** — один проект для Android, iOS, macOS и Windows. Разметка — тоже XAML, идея та же: привязки и MVVM. Кнопка превращается в настоящую кнопку каждой системы. То, что отличается, доступно через общие классы:\n```text\n<VerticalStackLayout Padding=\"20\">\n    <Label Text=\"{Binding Total, StringFormat='Итого: {0}'}\" />\n    <Button Text=\"Добавить\" Command=\"{Binding AddCommand}\" />\n</VerticalStackLayout>\n\nif (Connectivity.Current.NetworkAccess != NetworkAccess.Internet)\n    await DisplayAlertAsync(\"Нет сети\", \"Данные сохранены на телефоне\", \"OK\");\n```\nНа телефоне учитывают то, чего нет на сервере: связь пропадает, система может закрыть приложение в любой момент, экраны разные. Для сборки под iOS и macOS нужен компьютер Mac.\n\n## Blazor\n**Blazor** позволяет писать веб-интерфейс на C# вместо JavaScript. Страница состоит из компонентов — файлов `.razor`, где HTML смешан с кодом:\n```text\n@page \"/counter\"\n<p>Нажато: @count</p>\n<button @onclick=\"Add\">Ещё</button>\n\n@code {\n    private int count;\n    private void Add() => count++;\n}\n```\nПосле события Blazor заново строит описание страницы, сравнивает с прежним и меняет в браузере только отличия.\n\nГде выполняется код, решает режим отрисовки:\n- **Static** — сервер один раз отдаёт готовый HTML, кнопки на C# не работают;\n- **InteractiveServer** — код на сервере, события идут по постоянному соединению: быстрый старт, но без связи страница не живёт;\n- **InteractiveWebAssembly** — среда .NET загружается в браузер: работает без связи, но первая загрузка больше;\n- **InteractiveAuto** — сначала сервер, потом браузер.\n\n**WebAssembly** — формат быстрых программ для браузера. Компилятор C# внутри этого курса работает именно на нём.\n\n> Код WebAssembly скачивает каждый посетитель, его можно разобрать. Не храните в нём пароли и проверяйте права на сервере.\n\n## Консольные утилиты\nСамый короткий путь к полезной программе — утилита командной строки: переименовать файлы, проверить отчёт. Аргументы лежат в переменной `args`, а код выхода сообщает, удачно ли всё прошло: 0 — успех, другое число — ошибка.\n```csharp\nstring[] line = [\"report.csv\", \"--top\", \"5\", \"--verbose\"]; // обычно это args\nstring file = line.First(a => !a.StartsWith(\"--\"));\nint i = Array.IndexOf(line, \"--top\");\nint top = i >= 0 ? int.Parse(line[i + 1]) : 10;\nConsole.WriteLine($\"{file} {top} {line.Contains(\"--verbose\")}\"); // report.csv 5 True\n```\nПравила хорошей утилиты:\n- есть `--help` с примером;\n- результат идёт в `Console.Out`, ошибки — в `Console.Error`, чтобы вывод можно было передать другой программе;\n- код выхода не 0 при ошибке: `return 1;` или `Environment.ExitCode = 1;`.\n\nДля серьёзных утилит берут библиотеки System.CommandLine (разбор аргументов) и Spectre.Console (таблицы и цвета). Готовую утилиту раздают через NuGet: `dotnet tool install --global имя`, а Native AOT превращает её в один быстро стартующий файл.\n\n## Что выбрать\n- Хотите делать игры — Unity или Godot.\n- Внутренние программы для Windows — WPF.\n- Мобильное приложение командой .NET — MAUI.\n- Веб-интерфейс без большого JavaScript — Blazor.\n- Автоматизация — консоль.\n\n## Итоги\n- В Unity ваш код вызывает движок, `Update` работает каждый кадр.\n- Движение умножают на `deltaTime`, физику считают ровными шагами.\n- В MVVM экран привязан к ViewModel, а она сообщает о переменах через `PropertyChanged`.\n- MAUI — один проект для телефонов и компьютеров.\n- Blazor выполняет C# на сервере или в браузере через WebAssembly.\n- Утилита читает `args` и возвращает код выхода.",
  "tasks": [
   {
    "q": "Герой игры бежит с постоянной скоростью. Известна длительность каждого кадра. Найдите, где он окажется, умножая скорость на время кадра. Герой начинает с нуля.\n\n\nВходные данные:\nПервая строка — скорость в метрах в секунду (целое число от 1 до 100). Вторая строка — длительности кадров в миллисекундах через пробел (целые числа от 1 до 1000).\n\nВыходные данные:\nПоложение в метрах с двумя знаками после точки.",
    "lang": "csharp",
    "starter": "double speed = double.Parse(Console.ReadLine()!);\nint[] frames = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\ndouble x = 0;\n// для каждого кадра найдите deltaTime в секундах и сдвиньте героя\nConsole.WriteLine($\"{x:F2}\");",
    "solution": "double speed = double.Parse(Console.ReadLine()!);\nint[] frames = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\ndouble x = 0;\nforeach (int ms in frames)\n{\n    double deltaTime = ms / 1000.0;\n    x += speed * deltaTime;\n}\nConsole.WriteLine($\"{x:F2}\");",
    "method": "Делим на 1000.0, а не на 1000, иначе получится целочисленный ноль. Результат зависит от прошедшего времени, а не от числа кадров: десять коротких кадров дают то же, что один длинный.",
    "tests": [
     {
      "input": "5\n500 500 1000",
      "expected": "10.00"
     },
     {
      "input": "5\n16 17 16",
      "expected": "0.24"
     },
     {
      "input": "100\n33",
      "expected": "3.30"
     }
    ]
   },
   {
    "q": "Разберите аргументы утилиты. Формат: первое слово без -- впереди — имя файла. Ключ --top требует после себя целое число (по умолчанию 10). Ключ --verbose числа не требует. Остальные ключи неизвестны.\n\n\nВходные данные:\nОдна строка — аргументы через пробел. Имя файла есть всегда, после --top всегда есть слово.\n\nВыходные данные:\nПри успехе «файл top verbose», где verbose — да или нет. При ошибке одна строка: «Неизвестный ключ: X» или «Не число: X» (для первой ошибки слева направо).",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] a = Console.ReadLine()!.Split(' ');\nstring file = \"\";\nint top = 10;\nbool verbose = false;\nfor (int i = 0; i < a.Length; i++)\n{\n    if (a[i] == \"--top\")\n    {\n        i++;\n        if (!int.TryParse(a[i], out top))\n        {\n            Console.WriteLine($\"Не число: {a[i]}\");\n            return;\n        }\n    }\n    else if (a[i] == \"--verbose\") verbose = true;\n    else if (a[i].StartsWith(\"--\"))\n    {\n        Console.WriteLine($\"Неизвестный ключ: {a[i]}\");\n        return;\n    }\n    else if (file == \"\") file = a[i];\n}\nConsole.WriteLine($\"{file} {top} {(verbose ? \"да\" : \"нет\")}\");",
    "method": "Ключ со значением забирает и следующее слово, поэтому дополнительно увеличиваем i. В настоящей утилите ошибки пишут в Console.Error и возвращают код 1, чтобы сценарий, который её запустил, узнал о неудаче.",
    "tests": [
     {
      "input": "report.csv --top 5 --verbose",
      "expected": "report.csv 5 да"
     },
     {
      "input": "--verbose data.txt",
      "expected": "data.txt 10 да"
     },
     {
      "input": "a.txt --top five --color",
      "expected": "Не число: five"
     }
    ]
   },
   {
    "q": "Напишите ViewModel с привязкой. Свойства First и Last сообщают об изменении через PropertyChanged, но только если значение действительно новое. После каждого из них нужно сообщить и о свойстве FullName, потому что оно зависит от обоих.\n\n\nВходные данные:\nДо конца ввода строки «First значение» или «Last значение». Значения — одно слово.\n\nВыходные данные:\nНа каждое событие строка «Имя свойства: новое значение». FullName — это First и Last через пробел, пробелы по краям убраны. Сначала оба свойства пустые.",
    "lang": "csharp",
    "starter": "using System.ComponentModel;\nusing System.Runtime.CompilerServices;\n\nvar vm = new PersonVm();\n// подпишитесь на vm.PropertyChanged и меняйте свойства\n\nclass PersonVm : INotifyPropertyChanged\n{\n    public event PropertyChangedEventHandler? PropertyChanged;\n    // свойства First, Last, FullName\n}",
    "solution": "using System.ComponentModel;\nusing System.Runtime.CompilerServices;\n\nvar vm = new PersonVm();\nvm.PropertyChanged += (_, e) =>\n{\n    string value = e.PropertyName switch\n    {\n        nameof(PersonVm.First) => vm.First,\n        nameof(PersonVm.Last) => vm.Last,\n        _ => vm.FullName,\n    };\n    Console.WriteLine($\"{e.PropertyName}: {value}\");\n};\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    if (p[0] == \"First\") vm.First = p[1];\n    else vm.Last = p[1];\n}\n\nclass PersonVm : INotifyPropertyChanged\n{\n    public event PropertyChangedEventHandler? PropertyChanged;\n    public string First { get; set => Set(ref field, value); } = \"\";\n    public string Last { get; set => Set(ref field, value); } = \"\";\n    public string FullName => $\"{First} {Last}\".Trim();\n\n    private void Set(ref string place, string value, [CallerMemberName] string? name = null)\n    {\n        if (place == value) return;\n        place = value;\n        PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(name));\n        PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(nameof(FullName)));\n    }\n}",
    "method": "Сначала меняем значение, затем сообщаем: экран сразу прочитает свойство и должен увидеть новое. Вычисляемое свойство само о себе не сообщит, об этом часто забывают. Проверка на равенство спасает от лишней перерисовки.",
    "tests": [
     {
      "input": "First Анна\nLast Каримова",
      "expected": "First: Анна\nFullName: Анна\nLast: Каримова\nFullName: Анна Каримова"
     },
     {
      "input": "Last Ли\nLast Ли\nFirst Бо",
      "expected": "Last: Ли\nFullName: Ли\nFirst: Бо\nFullName: Бо Ли"
     },
     {
      "input": "First A\nFirst B",
      "expected": "First: A\nFullName: A\nFirst: B\nFullName: B"
     }
    ]
   },
   {
    "q": "Игрок стреляет, но между выстрелами должно пройти не меньше cooldown миллисекунд. В каждом кадре сначала таймер уменьшается на длительность кадра, затем проверяется кнопка. Если она нажата и таймер не больше нуля, происходит выстрел, и таймер снова равен cooldown. В начале таймер равен нулю.\n\n\nВходные данные:\nПервая строка — cooldown (целое число от 1 до 10000). Затем до конца ввода кадры: длительность в миллисекундах и 1 или 0 (нажата ли кнопка) через пробел.\n\nВыходные данные:\nНомера кадров с выстрелом через пробел (счёт с 1) или «нет выстрелов».",
    "lang": "csharp",
    "starter": "",
    "solution": "int cooldown = int.Parse(Console.ReadLine()!);\nint timer = 0, frame = 0;\nvar shots = new List<int>();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    frame++;\n    timer -= int.Parse(p[0]);\n    if (p[1] == \"1\" && timer <= 0)\n    {\n        shots.Add(frame);\n        timer = cooldown;\n    }\n}\nConsole.WriteLine(shots.Count == 0 ? \"нет выстрелов\" : string.Join(' ', shots));",
    "method": "Таймер уменьшается в каждом кадре, даже если кнопка не нажата. Он может уйти в минус, это не мешает: важно лишь условие «не больше нуля». При выстреле присваиваем cooldown, а не прибавляем, иначе долгая пауза дала бы несколько выстрелов подряд.",
    "tests": [
     {
      "input": "100\n16 1\n50 1\n50 1\n60 1",
      "expected": "1 3"
     },
     {
      "input": "500\n100 0\n100 0",
      "expected": "нет выстрелов"
     },
     {
      "input": "30\n10 0\n10 1\n20 1\n10 0\n5 1",
      "expected": "2 5"
     }
    ]
   },
   {
    "q": "Напишите команду с проверкой для кнопки, как в WPF. Класс RelayCommand получает действие и условие. Execute выполняет действие, только если CanExecute возвращает true. У счёта есть остаток, кнопка Withdraw снимает 50 и доступна, пока остаток не меньше 50. Кнопка Deposit добавляет 20 и доступна всегда.\n\n\nВходные данные:\nПервая строка — начальный остаток (целое число от 0 до 1000). Вторая строка — нажатия через пробел: W (Withdraw) или D (Deposit).\n\nВыходные данные:\nДля каждого нажатия остаток после него, а если кнопка недоступна — слово «серая». Каждый ответ в отдельной строке.",
    "lang": "csharp",
    "starter": "int balance = int.Parse(Console.ReadLine()!);\n// создайте команды withdraw и deposit, выполните нажатия\n\nclass RelayCommand(Action execute, Func<bool>? canExecute = null)\n{\n    // CanExecute и Execute\n}",
    "solution": "int balance = int.Parse(Console.ReadLine()!);\nvar buttons = new Dictionary<string, RelayCommand>\n{\n    [\"W\"] = new(() => balance -= 50, () => balance >= 50),\n    [\"D\"] = new(() => balance += 20),\n};\nforeach (string key in Console.ReadLine()!.Split(' '))\n{\n    RelayCommand command = buttons[key];\n    if (command.CanExecute())\n    {\n        command.Execute();\n        Console.WriteLine(balance);\n    }\n    else\n    {\n        Console.WriteLine(\"серая\");\n    }\n}\n\nclass RelayCommand(Action execute, Func<bool>? canExecute = null)\n{\n    public bool CanExecute() => canExecute?.Invoke() ?? true;\n    public void Execute()\n    {\n        if (CanExecute()) execute();\n    }\n}",
    "method": "Лямбды захватывают переменную balance, поэтому условие каждый раз видит свежее значение. Если условия нет, выражение canExecute?.Invoke() ?? true даёт true. Экран вызывает CanExecute сам и делает кнопку серой.",
    "tests": [
     {
      "input": "60\nW W D D D W",
      "expected": "10\nсерая\n30\n50\n70\n20"
     },
     {
      "input": "0\nW D",
      "expected": "серая\n20"
     },
     {
      "input": "150\nW W W W",
      "expected": "100\n50\n0\nсерая"
     }
    ]
   },
   {
    "q": "Физика в игре считается ровными шагами по 20 миллисекунд, а кадры длятся по-разному. Накапливайте время кадров и выполняйте шаги, пока накопленного хватает. На каждом шаге к скорости падения прибавляется 1, затем скорость прибавляется к пройденному пути. Чтобы долгая пауза не заморозила игру, за один кадр делается не больше 5 шагов, а лишние полные шаги отбрасываются (остаток меньше 20 сохраняется).\n\n\nВходные данные:\nОдна строка — длительности кадров в миллисекундах через пробел (целые числа от 1 до 5000).\n\nВыходные данные:\nДля каждого кадра строка «шагов k, путь s», где k — шаги в этом кадре, s — весь путь.",
    "lang": "csharp",
    "starter": "",
    "solution": "const int Step = 20;\nint stock = 0, speed = 0, path = 0;\nforeach (int ms in Console.ReadLine()!.Split(' ').Select(int.Parse))\n{\n    stock += ms;\n    int steps = Math.Min(stock / Step, 5);\n    stock %= Step;\n    for (int i = 0; i < steps; i++)\n    {\n        speed += 1;\n        path += speed;\n    }\n    Console.WriteLine($\"шагов {steps}, путь {path}\");\n}",
    "method": "Целые миллисекунды избавляют от погрешности double. Число шагов — целое деление, остаток переходит в следующий кадр. Ограничение спасает от «спирали смерти»: физика занимает время, кадр становится длиннее, шагов нужно ещё больше.",
    "tests": [
     {
      "input": "16 16 16 16",
      "expected": "шагов 0, путь 0\nшагов 1, путь 1\nшагов 1, путь 3\nшагов 1, путь 6"
     },
     {
      "input": "50 10",
      "expected": "шагов 2, путь 3\nшагов 1, путь 6"
     },
     {
      "input": "1010 10",
      "expected": "шагов 5, путь 15\nшагов 1, путь 21"
     }
    ]
   },
   {
    "q": "Герой ходит по полю и собирает монеты. Герой и монеты — круги. Монета собрана, если расстояние между центрами не больше суммы радиусов. Герой начинает в точке 0 0, команды сдвигают его, после каждого сдвига проверяются монеты. Собранная монета исчезает.\n\n\nВходные данные:\nПервая строка — радиус героя, радиус монеты и число монет n (от 1 до 100) через пробел. Дальше n строк — координаты монет. Последняя строка — сдвиги через пробел в виде «3:0» (сдвиг по x и по y). Все числа целые от -1000 до 1000, радиусы от 1 до 50.\n\nВыходные данные:\nДля каждого сдвига, при котором собраны монеты, строка «x y: +k», где x y — положение героя. В конце строка «Монет: a из n».",
    "lang": "csharp",
    "starter": "",
    "solution": "int[] h = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint reach = h[0] + h[1];\nvar coins = new List<(int X, int Y)>();\nfor (int i = 0; i < h[2]; i++)\n{\n    int[] c = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\n    coins.Add((c[0], c[1]));\n}\nint x = 0, y = 0;\nforeach (string move in Console.ReadLine()!.Split(' '))\n{\n    int[] d = move.Split(':').Select(int.Parse).ToArray();\n    x += d[0];\n    y += d[1];\n    int got = coins.RemoveAll(c =>\n    {\n        int dx = c.X - x, dy = c.Y - y;\n        return dx * dx + dy * dy <= reach * reach;\n    });\n    if (got > 0) Console.WriteLine($\"{x} {y}: +{got}\");\n}\nConsole.WriteLine($\"Монет: {h[2] - coins.Count} из {h[2]}\");",
    "method": "Сравниваем квадраты расстояний: корень не нужен, числа остаются целыми, и это быстрее. RemoveAll удаляет подходящие элементы и сразу возвращает их количество. Удалять из списка внутри foreach нельзя.",
    "tests": [
     {
      "input": "2 1 3\n5 0\n5 3\n100 100\n3:0 2:0 0:10",
      "expected": "3 0: +1\n5 0: +1\nМонет: 2 из 3"
     },
     {
      "input": "1 1 1\n50 50\n1:1 2:2",
      "expected": "Монет: 0 из 1"
     },
     {
      "input": "5 5 2\n0 15\n-6 13\n0:5 0:0 1:1",
      "expected": "0 5: +2\nМонет: 2 из 2"
     }
    ]
   },
   {
    "q": "Blazor после события сравнивает старое и новое описание страницы и меняет только отличия. Сделайте упрощённое сравнение двух списков строк по номерам. Если на одном месте тексты разные — «заменить». Если в новом списке строк больше — «добавить», если меньше — «удалить».\n\n\nВходные данные:\nДве строки: старые и новые элементы через точку с запятой. В каждом списке хотя бы один элемент.\n\nВыходные данные:\nКоманды в порядке номеров (счёт с 0): «заменить i: текст», «добавить i: текст», «удалить i». Если отличий нет — «без изменений».",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] before = Console.ReadLine()!.Split(';');\nstring[] after = Console.ReadLine()!.Split(';');\nint changes = 0;\nfor (int i = 0; i < Math.Max(before.Length, after.Length); i++)\n{\n    string? patch = null;\n    if (i >= before.Length) patch = $\"добавить {i}: {after[i]}\";\n    else if (i >= after.Length) patch = $\"удалить {i}\";\n    else if (before[i] != after[i]) patch = $\"заменить {i}: {after[i]}\";\n    if (patch == null) continue;\n    changes++;\n    Console.WriteLine(patch);\n}\nif (changes == 0) Console.WriteLine(\"без изменений\");",
    "method": "Идём до конца более длинного списка и сначала проверяем границы. Посмотрите на третий пример: вставка в начало заставила заменить всё. Поэтому в Blazor элементам списка дают ключ через @key, и сравнение идёт по ключу, а не по номеру.",
    "tests": [
     {
      "input": "Счёт: 1;Кнопка\nСчёт: 2;Кнопка",
      "expected": "заменить 0: Счёт: 2"
     },
     {
      "input": "чай;кофе;сок\nчай",
      "expected": "удалить 1\nудалить 2"
     },
     {
      "input": "чай;кофе\nсок;чай;кофе",
      "expected": "заменить 0: сок\nзаменить 1: чай\nдобавить 2: кофе"
     }
    ]
   },
   {
    "q": "У врага три состояния: Patrol (ходит), Chase (преследует), Attack (атакует). Каждый кадр известно расстояние до игрока. Из Patrol враг переходит в Chase, если расстояние не больше 10. Из Chase — в Attack, если расстояние не больше 2, или обратно в Patrol, если оно больше 15. Из Attack — в Chase, если расстояние больше 2. За кадр возможен только один переход. В каждом кадре, который враг закончил в состоянии Attack, он наносит 5 урона.\n\n\nВходные данные:\nОдна строка — расстояния по кадрам через пробел (целые числа от 0 до 100).\n\nВыходные данные:\nДля каждого перехода строка «кадр k: Старое -> Новое» (счёт с 1). В конце строка «Урон: d».",
    "lang": "csharp",
    "starter": "int[] distances = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nState state = State.Patrol;\n// пройдите по кадрам; удобно выражение switch по кортежу (state, d)\n\nenum State { Patrol, Chase, Attack }",
    "solution": "int[] distances = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nState state = State.Patrol;\nint damage = 0;\nfor (int i = 0; i < distances.Length; i++)\n{\n    State next = (state, distances[i]) switch\n    {\n        (State.Patrol, <= 10) => State.Chase,\n        (State.Chase, <= 2) => State.Attack,\n        (State.Chase, > 15) => State.Patrol,\n        (State.Attack, > 2) => State.Chase,\n        _ => state,\n    };\n    if (next != state) Console.WriteLine($\"кадр {i + 1}: {state} -> {next}\");\n    state = next;\n    if (state == State.Attack) damage += 5;\n}\nConsole.WriteLine($\"Урон: {damage}\");\n\nenum State { Patrol, Chase, Attack }",
    "method": "Это конечный автомат: новое состояние зависит от текущего и от расстояния. Границы 10 и 15 разные нарочно: если бы обе были 10, враг на этой границе дёргался бы между состояниями каждый кадр.",
    "tests": [
     {
      "input": "20 9 5 2 1 4",
      "expected": "кадр 2: Patrol -> Chase\nкадр 4: Chase -> Attack\nкадр 6: Attack -> Chase\nУрон: 10"
     },
     {
      "input": "1 12 16 11",
      "expected": "кадр 1: Patrol -> Chase\nкадр 3: Chase -> Patrol\nУрон: 0"
     },
     {
      "input": "50 40 30",
      "expected": "Урон: 0"
     }
    ]
   },
   {
    "q": "Соберите игру «Змейка» без графики. Поле w на h клеток, левая верхняя клетка 0 0, y растёт вниз. Змейка начинает одной клеткой в 0 0. В каждом кадре голова сдвигается по команде U, D, L или R. Если голова попала на еду, змейка вырастает, и появляется следующая еда из списка (если она есть). Иначе последняя клетка хвоста уходит. Игра заканчивается, если голова вышла за поле или попала в тело. Клетка хвоста, которая уходит в этом же кадре, столкновением не считается.\n\n\nВходные данные:\nПервая строка — w и h через пробел (от 2 до 50). Вторая — места еды по порядку в виде «x:y» через пробел. Третья — команды подряд без пробелов.\n\nВыходные данные:\nЕсли игра закончилась столкновением — «Конец на кадре k», иначе «Жива». Вторая строка — «Длина: n» (длина перед столкновением или в конце). Третья — клетки змейки от головы к хвосту в виде x:y через пробел.",
    "lang": "csharp",
    "starter": "",
    "solution": "int[] size = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nvar food = Console.ReadLine()!.Split(' ').Select(Parse).ToArray();\nint eaten = 0; // номер следующей еды\nstring commands = Console.ReadLine()!;\nvar snake = new List<(int X, int Y)> { (0, 0) };\nstring result = \"Жива\";\n\nfor (int i = 0; i < commands.Length; i++)\n{\n    if (!Update(commands[i]))\n    {\n        result = $\"Конец на кадре {i + 1}\";\n        break;\n    }\n}\nConsole.WriteLine(result);\nConsole.WriteLine($\"Длина: {snake.Count}\");\nConsole.WriteLine(string.Join(' ', snake.Select(c => $\"{c.X}:{c.Y}\")));\n\nbool Update(char command)\n{\n    var (x, y) = snake[0];\n    var head = command switch\n    {\n        'U' => (x, y - 1),\n        'D' => (x, y + 1),\n        'L' => (x - 1, y),\n        _ => (x + 1, y),\n    };\n    bool eats = eaten < food.Length && food[eaten] == head;\n    int solid = eats ? snake.Count : snake.Count - 1; // хвост уйдёт, если не едим\n    bool outside = head.Item1 < 0 || head.Item2 < 0 || head.Item1 >= size[0] || head.Item2 >= size[1];\n    if (outside || snake.Take(solid).Contains(head)) return false;\n\n    snake.Insert(0, head);\n    if (eats) eaten++;\n    else snake.RemoveAt(snake.Count - 1);\n    return true;\n}\n\n(int X, int Y) Parse(string text)\n{\n    int[] p = text.Split(':').Select(int.Parse).ToArray();\n    return (p[0], p[1]);\n}",
    "method": "Метод Update — один кадр игрового цикла, ввод и вывод отделены от правил. Переменная eaten — номер еды, которая сейчас лежит на поле. Сначала проверяем столкновение, потом меняем список, иначе пришлось бы возвращать всё назад. В Unity та же логика вызывалась бы по таймеру, а клетки рисовал бы движок.",
    "tests": [
     {
      "input": "5 5\n1:0 2:0\nRRRD",
      "expected": "Жива\nДлина: 3\n3:1 3:0 2:0"
     },
     {
      "input": "3 3\n1:0\nRRR",
      "expected": "Конец на кадре 3\nДлина: 2\n2:0 1:0"
     },
     {
      "input": "4 4\n1:0 1:1 0:1 2:2\nRDLURDLU",
      "expected": "Жива\nДлина: 4\n0:0 0:1 1:1 1:0"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Кто вызывает метод Update в Unity?",
    "o": [
     "Метод Main вашей программы",
     "Движок, один раз в каждом кадре",
     "Операционная система раз в секунду",
     "Сборщик мусора"
    ],
    "a": 1,
    "e": "Игровой цикл принадлежит движку, скрипт лишь описывает поведение."
   },
   {
    "q": "Зачем умножать скорость на Time.deltaTime?",
    "o": [
     "Чтобы игра занимала меньше памяти",
     "Чтобы включить физику",
     "Чтобы движение не зависело от частоты кадров",
     "Чтобы округлить координаты"
    ],
    "a": 2,
    "e": "Скорость задана в секунду, а deltaTime — доля секунды, прошедшая за кадр."
   },
   {
    "q": "Где в Unity обычно работают с физикой?",
    "o": [
     "В Awake",
     "В Start",
     "В OnDestroy",
     "В FixedUpdate"
    ],
    "a": 3,
    "e": "Он вызывается с постоянным шагом, поэтому расчёт устойчив."
   },
   {
    "q": "Какая часть MVVM хранит свойства и команды для экрана?",
    "o": [
     "View",
     "ViewModel",
     "Model",
     "Migration"
    ],
    "a": 1,
    "e": "ViewModel не знает об окнах, поэтому её удобно проверять тестами."
   },
   {
    "q": "Для чего нужен INotifyPropertyChanged?",
    "o": [
     "Чтобы сохранить свойство в файл",
     "Чтобы запретить изменение свойства",
     "Чтобы экран узнал, что свойство изменилось",
     "Чтобы проверить права пользователя"
    ],
    "a": 2,
    "e": "Привязка подписывается на событие PropertyChanged и обновляет элемент."
   },
   {
    "q": "Что делает CanExecute у команды?",
    "o": [
     "Выполняет действие в фоне",
     "Отменяет последнее действие",
     "Сообщает, доступна ли кнопка сейчас",
     "Повторяет действие при ошибке"
    ],
    "a": 2,
    "e": "Если вернулось false, элемент управления становится неактивным."
   },
   {
    "q": "Для каких систем собирают один проект .NET MAUI?",
    "o": [
     "Только для Android",
     "Для Android, iOS, macOS и Windows",
     "Только для Windows и Linux",
     "Только для браузера"
    ],
    "a": 1,
    "e": "Общий код один, а кнопки и окна — родные для каждой системы."
   },
   {
    "q": "Где выполняется код в режиме InteractiveWebAssembly?",
    "o": [
     "На сервере ASP.NET Core",
     "В базе данных",
     "В браузере пользователя",
     "В Visual Studio"
    ],
    "a": 2,
    "e": "Среда .NET загружается в браузер в формате WebAssembly."
   },
   {
    "q": "Почему секретный ключ нельзя хранить в Blazor WebAssembly?",
    "o": [
     "Он сотрётся при обновлении страницы",
     "WebAssembly не поддерживает строки",
     "Ключ замедлит загрузку",
     "Программу скачивает каждый, и её можно разобрать"
    ],
    "a": 3,
    "e": "Всё, что попало в браузер, доступно пользователю."
   },
   {
    "q": "Что означает код выхода 0 у консольной программы?",
    "o": [
     "Программа не запускалась",
     "Программа завершилась успешно",
     "Произошла ошибка",
     "Не хватило аргументов"
    ],
    "a": 1,
    "e": "Любое другое число обычно означает ошибку, его проверяют сценарии."
   }
  ]
 },
 {
  "id": "cs-7-1",
  "body": "## Как решать алгоритмические задачи\nТакие задачи дают на собеседованиях и соревнованиях, но польза от них шире: вы учитесь видеть, что программа будет медленной, ещё до запуска. Полезный порядок работы:\n- прочитайте ограничения: насколько велико n;\n- придумайте простое решение и оцените, сколько в нём действий;\n- если действий слишком много, найдите лишнюю повторную работу;\n- проверьте края: пустой ввод, один элемент, все одинаковые.\n\n### Сложность\nСкорость описывают записью **O(...)**: как растёт число действий с ростом n. Поиск перебором — O(n), два вложенных цикла — O(n²), сортировка — O(n log n), поиск в `HashSet` — в среднем O(1). За секунду C# выполняет примерно сто миллионов простых действий. Значит, при n = 100 000 квадратичное решение (десять миллиардов) не успеет, а O(n log n) справится мгновенно.\n\n## Stack и Queue\n**Стек** `Stack<T>` — стопка тарелок: последний положенный элемент забирают первым. `Push` кладёт, `Pop` забирает, `Peek` показывает верхний. **Очередь** `Queue<T>` — как в магазине: первый пришёл, первый ушёл. Методы `Enqueue`, `Dequeue`, `Peek`.\n```csharp\nvar stack = new Stack<int>();\nstack.Push(1); stack.Push(2); stack.Push(3);\nConsole.WriteLine($\"{stack.Pop()} {stack.Peek()} {stack.Count}\"); // 3 2 2\n\nvar queue = new Queue<string>();\nqueue.Enqueue(\"Анна\"); queue.Enqueue(\"Олег\");\nConsole.WriteLine(queue.Dequeue()); // Анна\nConsole.WriteLine(queue.TryDequeue(out var next) ? next : \"пусто\"); // Олег\nConsole.WriteLine(queue.TryDequeue(out next) ? next : \"пусто\");     // пусто\n```\n`Pop` и `Dequeue` для пустой коллекции бросают `InvalidOperationException`, поэтому проверяйте `Count` или берите `TryPop` и `TryDequeue`.\n\nСтек нужен там, где важно последнее незакрытое: скобки, отмена действий, обход в глубину. Классический приём — **монотонный стек**. Найдём для каждого дня, когда станет теплее:\n```csharp\nint[] t = [20, 18, 19, 25];\nint[] answer = new int[t.Length];      // 0 — теплее не станет\nvar waiting = new Stack<int>();         // дни, которые ещё ждут\nfor (int i = 0; i < t.Length; i++)\n{\n    while (waiting.Count > 0 && t[waiting.Peek()] < t[i])\n    {\n        int day = waiting.Pop();\n        answer[day] = i - day;\n    }\n    waiting.Push(i);\n}\nConsole.WriteLine(string.Join(' ', answer)); // 3 1 1 0\n```\nВложенный цикл здесь не даёт O(n²): каждый день один раз кладут и не больше раза забирают, поэтому всего O(n).\n\n## PriorityQueue\n`PriorityQueue<TElement, TPriority>` выдаёт не первого, а элемент с **наименьшим** приоритетом. Внутри лежит куча: добавление и извлечение занимают O(log n).\n```csharp\nvar pq = new PriorityQueue<string, int>();\npq.Enqueue(\"отчёт\", 5);\npq.Enqueue(\"авария\", 1);\npq.Enqueue(\"письмо\", 3);\nwhile (pq.TryDequeue(out string? name, out int priority))\n    Console.Write($\"{name}:{priority} \"); // авария:1 письмо:3 отчёт:5\nConsole.WriteLine();\n```\nДве особенности:\n- чтобы первым шёл наибольший, передайте приоритет со знаком минус;\n- порядок элементов с равным приоритетом не обещан. Если он важен, сделайте приоритетом кортеж `(priority, number)`: кортежи сравниваются по частям.\n\nЕщё один приём: чтобы найти k наибольших чисел, держите в очереди только k элементов и выбрасывайте наименьший. Это O(n log k) и мало памяти.\n\n## Два указателя\nВ отсортированном массиве нужно найти пару с заданной суммой. Перебор всех пар — O(n²). Поставим указатели на края: сумма мала — двигаем левый, велика — двигаем правый:\n```csharp\nint[] a = [1, 3, 4, 7, 11];\nint l = 0, r = a.Length - 1, target = 10;\nwhile (l < r && a[l] + a[r] != target)\n{\n    if (a[l] + a[r] < target) l++;\n    else r--;\n}\nConsole.WriteLine(l < r ? $\"{a[l]} {a[r]}\" : \"нет\"); // 3 7\n```\nКаждый шаг отбрасывает одно число, которое точно не подойдёт, поэтому всего O(n).\n\n**Скользящее окно** — те же указатели, но в одну сторону. Найдём самый длинный отрезок с суммой не больше 8 (числа неотрицательные):\n```csharp\nint[] a = [3, 1, 2, 7, 1, 4, 2];\nint left = 0, sum = 0, best = 0;\nfor (int right = 0; right < a.Length; right++)\n{\n    sum += a[right];\n    while (sum > 8) sum -= a[left++];\n    best = Math.Max(best, right - left + 1);\n}\nConsole.WriteLine(best); // 3\n```\n\n## Бинарный поиск\nЗагадано число от 1 до 1000. Спрашивая «больше 500?», мы каждый раз отбрасываем половину и угадываем за 10 вопросов. Это **бинарный поиск**, O(log n). Массив должен быть отсортирован.\n\nСамая полезная форма — первое место, где элемент **не меньше** x:\n```csharp\nint[] a = [2, 5, 5, 5, 9];\nConsole.WriteLine($\"{LowerBound(a, 5)} {LowerBound(a, 6)} {LowerBound(a, 100)}\"); // 1 4 5\n\nint LowerBound(int[] a, int x)\n{\n    int lo = 0, hi = a.Length;       // ответ лежит в [lo, hi]\n    while (lo < hi)\n    {\n        int mid = lo + (hi - lo) / 2; // не переполнится\n        if (a[mid] < x) lo = mid + 1;\n        else hi = mid;\n    }\n    return lo;\n}\n```\nГотовый `Array.BinarySearch` возвращает индекс найденного элемента, а если его нет — отрицательное число, из которого место вставки получают знаком `~`. При повторах он вернёт любой из них, поэтому свой `LowerBound` надёжнее.\n\n**Поиск по ответу** — сильный приём. Если условие «за t минут успеем» сначала ложно, а с некоторого t всегда истинно, это t можно найти делением пополам, хотя никакого массива нет.\n\n## Обход графа\n**Граф** — точки (вершины) и связи (рёбра): города и дороги, люди и знакомства. Обычно его хранят как список соседей: `List<int>[]` или словарь.\n\n**Обход в ширину** (BFS) идёт волнами: сначала все соседи, потом соседи соседей. Поэтому он находит кратчайший путь по числу рёбер. Нужны очередь и отметка о посещении:\n```csharp\nList<int>[] graph = [[1, 2], [0, 3], [0, 3], [1, 2, 4], [3]];\nint[] dist = new int[graph.Length];\nArray.Fill(dist, -1);                // -1 — ещё не были\ndist[0] = 0;\nvar queue = new Queue<int>();\nqueue.Enqueue(0);\nwhile (queue.TryDequeue(out int v))\n    foreach (int to in graph[v])\n        if (dist[to] == -1)\n        {\n            dist[to] = dist[v] + 1;\n            queue.Enqueue(to);\n        }\nConsole.WriteLine(string.Join(' ', dist)); // 0 1 1 2 3\n```\nОтмечайте вершину, когда **кладёте** её в очередь, а не когда забираете, иначе она попадёт туда много раз.\n\n**Обход в глубину** (DFS) идёт до упора и возвращается. Его пишут рекурсией или стеком. Он удобен для поиска связных частей и кругов. Рекурсия глубиной в сотни тысяч вызовов переполнит стек, тогда берут `Stack<T>`.\n\nКлетчатое поле — тоже граф: соседи клетки — четыре клетки вокруг. Если у дорог разная длина, вместо обычной очереди берут `PriorityQueue` с расстоянием в роли приоритета. Это **алгоритм Дейкстры**:\n```csharp\nList<(int To, int Len)>[] roads = [[(1, 7), (2, 2)], [], [(1, 3)]];\nint[] d = [0, int.MaxValue, int.MaxValue];\nvar pq = new PriorityQueue<int, int>();\npq.Enqueue(0, 0);\nwhile (pq.TryDequeue(out int v, out int cur))\n{\n    if (cur > d[v]) continue;        // устаревшая запись\n    foreach (var (to, len) in roads[v])\n        if (cur + len < d[to])\n        {\n            d[to] = cur + len;\n            pq.Enqueue(to, d[to]);\n        }\n}\nConsole.WriteLine(d[1]); // 5\n```\n\n## Динамическое программирование\n**Динамическое программирование** (ДП) — разбить задачу на меньшие и запомнить их ответы. Сколькими способами подняться на n ступенек, шагая через одну или через две? На ступеньку i приходят с i-1 или с i-2, значит ответы складываются:\n```csharp\nint n = 10;\nlong[] ways = new long[n + 1];\nways[0] = 1;\nways[1] = 1;\nfor (int i = 2; i <= n; i++) ways[i] = ways[i - 1] + ways[i - 2];\nConsole.WriteLine(ways[n]); // 89\n```\nПростая рекурсия считала бы одно и то же много раз. План решения:\n- что означает `dp[i]` — скажите это одним предложением;\n- как получить его из меньших;\n- каковы начальные значения;\n- в каком порядке считать.\n\nВ задаче о размене монет жадный выбор самой крупной монеты ошибается: для суммы 6 и монет 1, 3, 4 он даёт 4+1+1, а лучше 3+3. ДП проверяет все варианты последней монеты и находит 2.\n\n## Быстрый ввод\nПри сотнях тысяч чисел `Console.ReadLine` и `Console.WriteLine` на каждой строке становятся самым медленным местом. Читают весь ввод сразу, а вывод копят в `StringBuilder`:\n```csharp\nusing System.Text;\n// Ввод: 3 / 10 20 30\nint[] data = Console.In.ReadToEnd()\n    .Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries)\n    .Select(int.Parse).ToArray();\nvar sb = new StringBuilder();\nfor (int i = 1; i <= data[0]; i++) sb.Append(data[i] * 2).Append('\\n');\nConsole.Write(sb);\n// 20\n// 40\n// 60\n```\n`Split` с `null` делит по любым пробелам и переводам строк. На обычном компьютере быстрее всего буферизованные потоки:\n```text\nusing var input = new StreamReader(Console.OpenStandardInput(), bufferSize: 65536);\nusing var output = new StreamWriter(Console.OpenStandardOutput(), bufferSize: 65536);\n```\nПри использовании `StreamWriter` не забудьте `using` или `Flush`, иначе конец вывода потеряется.\n\n## Типичные ошибки\n- Сумма миллиона чисел не помещается в `int` — берите `long`.\n- `list.Contains` внутри цикла незаметно даёт O(n²), нужен `HashSet`.\n- `list.RemoveAt(0)` сдвигает все элементы, для этого есть `Queue`.\n- В бинарном поиске `lo = mid` без `+ 1` зацикливается.\n\n## Итоги\n- Сначала оцените сложность, потом пишите код.\n- Стек — последнее незакрытое, очередь — порядок и BFS, `PriorityQueue` — наименьший.\n- Два указателя и окно превращают O(n²) в O(n).\n- Бинарный поиск работает и по массиву, и по ответу.\n- ДП: смысл `dp[i]`, переход, начало, порядок.",
  "tasks": [
   {
    "q": "Проверьте, правильно ли расставлены скобки трёх видов: (), [] и {}. Каждая открытая скобка должна закрываться скобкой того же вида в правильном порядке. Остальные символы не важны.\n\n\nВходные данные:\nОдна строка длиной от 1 до 100000 символов.\n\nВыходные данные:\nСлово «Да» или «Нет».",
    "lang": "csharp",
    "starter": "string text = Console.ReadLine()!;\nvar stack = new Stack<char>();\nbool ok = true;\n// открывающую скобку кладите в стек, для закрывающей проверяйте верхнюю\nConsole.WriteLine(ok ? \"Да\" : \"Нет\");",
    "solution": "string text = Console.ReadLine()!;\nvar stack = new Stack<char>();\nbool ok = true;\nforeach (char c in text)\n{\n    if (c is '(' or '[' or '{') stack.Push(c);\n    else if (c is ')' or ']' or '}')\n    {\n        char open = c switch { ')' => '(', ']' => '[', _ => '{' };\n        if (!stack.TryPop(out char top) || top != open)\n        {\n            ok = false;\n            break;\n        }\n    }\n}\nConsole.WriteLine(ok && stack.Count == 0 ? \"Да\" : \"Нет\");",
    "method": "На вершине стека лежит последняя незакрытая скобка, закрывать нужно именно её. Не забудьте два края: закрывающая при пустом стеке и оставшиеся открытыми в конце.",
    "tests": [
     {
      "input": "if (a[0] > 1) { f(); }",
      "expected": "Да"
     },
     {
      "input": "([)]",
      "expected": "Нет"
     },
     {
      "input": "((1+2)",
      "expected": "Нет"
     }
    ]
   },
   {
    "q": "Процессор выполняет программы по кругу. Каждой даётся квант времени q. Если программа не закончилась, она встаёт в конец очереди. Выведите, в каком порядке и когда программы завершатся.\n\n\nВходные данные:\nПервая строка — квант q (от 1 до 100). Вторая строка — программы в виде имя:время через пробел, время от 1 до 1000.\n\nВыходные данные:\nДля каждой программы строка «имя момент» в порядке завершения. Отсчёт времени с нуля.",
    "lang": "csharp",
    "starter": "",
    "solution": "int q = int.Parse(Console.ReadLine()!);\nvar queue = new Queue<(string Name, int Left)>();\nforeach (string item in Console.ReadLine()!.Split(' '))\n{\n    string[] p = item.Split(':');\n    queue.Enqueue((p[0], int.Parse(p[1])));\n}\nint time = 0;\nwhile (queue.TryDequeue(out var job))\n{\n    int work = Math.Min(q, job.Left);\n    time += work;\n    if (job.Left > work) queue.Enqueue((job.Name, job.Left - work));\n    else Console.WriteLine($\"{job.Name} {time}\");\n}",
    "method": "Очередь сама хранит порядок: забираем первого и, если работа осталась, ставим его в конец. Последний кусок может быть короче кванта, поэтому берём минимум.",
    "tests": [
     {
      "input": "2\na:3 b:2 c:5",
      "expected": "b 4\na 7\nc 10"
     },
     {
      "input": "10\nx:5 y:5",
      "expected": "x 5\ny 10"
     },
     {
      "input": "1\np:1 q:3 r:2",
      "expected": "p 1\nr 5\nq 6"
     }
    ]
   },
   {
    "q": "В больнице пациентов принимают по срочности: сначала меньший номер срочности, а при равной — кто пришёл раньше. Обработайте события прихода и приёма.\n\n\nВходные данные:\nДо конца ввода строки: «in имя срочность» (срочность от 1 до 5) или «call» — врач зовёт следующего.\n\nВыходные данные:\nДля каждой команды call имя пациента или «никого нет».",
    "lang": "csharp",
    "starter": "",
    "solution": "var queue = new PriorityQueue<string, (int, int)>();\nint number = 0;\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    if (p[0] == \"in\") queue.Enqueue(p[1], (int.Parse(p[2]), number++));\n    else Console.WriteLine(queue.TryDequeue(out string? name, out _) ? name : \"никого нет\");\n}",
    "method": "PriorityQueue не обещает порядок для равных приоритетов. Кортеж из срочности и номера прихода решает это: сначала сравнивается срочность, затем номер.",
    "tests": [
     {
      "input": "in Анна 3\nin Олег 1\nin Мира 3\ncall\ncall\ncall\ncall",
      "expected": "Олег\nАнна\nМира\nникого нет"
     },
     {
      "input": "call\nin A 5\nin B 5\nin C 4\ncall\ncall",
      "expected": "никого нет\nC\nA"
     },
     {
      "input": "in x 2\ncall\nin y 3\nin z 2\ncall\ncall",
      "expected": "x\nz\ny"
     }
    ]
   },
   {
    "q": "Найдите длину самого длинного отрезка строки, в котором нет повторяющихся символов. Решение должно пройти строку один раз.\n\n\nВходные данные:\nОдна строка от 1 до 100000 символов.\n\nВыходные данные:\nОдно целое число.",
    "lang": "csharp",
    "starter": "",
    "solution": "string s = Console.ReadLine()!;\nvar last = new Dictionary<char, int>(); // символ -> где встретился последний раз\nint left = 0, best = 0;\nfor (int right = 0; right < s.Length; right++)\n{\n    if (last.TryGetValue(s[right], out int seen) && seen >= left)\n        left = seen + 1;\n    last[s[right]] = right;\n    best = Math.Max(best, right - left + 1);\n}\nConsole.WriteLine(best);",
    "method": "Окно от left до right всегда без повторов. Встретив повтор внутри окна, переносим левый край сразу за прошлое место символа. Проверка seen >= left нужна, чтобы символ за пределами окна не сдвинул край назад.",
    "tests": [
     {
      "input": "abcabcbb",
      "expected": "3"
     },
     {
      "input": "abba",
      "expected": "2"
     },
     {
      "input": "ааааа",
      "expected": "1"
     }
    ]
   },
   {
    "q": "Дан отсортированный массив. Для каждого запроса скажите, сколько раз число встречается в массиве. Используйте бинарный поиск: запросов много.\n\n\nВходные данные:\nПервая строка — целые числа по неубыванию через пробел (от 1 до 100000 чисел). Вторая строка — запросы, целые числа через пробел.\n\nВыходные данные:\nОтветы на запросы через пробел.",
    "lang": "csharp",
    "starter": "int[] a = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint[] queries = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\n\nint LowerBound(int x)\n{\n    // первое место, где a[i] >= x\n    return 0;\n}",
    "solution": "int[] a = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint[] queries = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nConsole.WriteLine(string.Join(' ', queries.Select(x => LowerBound(x + 1) - LowerBound(x))));\n\nint LowerBound(int x)\n{\n    int lo = 0, hi = a.Length;\n    while (lo < hi)\n    {\n        int mid = lo + (hi - lo) / 2;\n        if (a[mid] < x) lo = mid + 1;\n        else hi = mid;\n    }\n    return lo;\n}",
    "method": "Начало чисел, равных x, — первое место с элементом не меньше x. Конец — первое место с элементом не меньше x + 1. Разность — количество. Для отсутствующего числа обе границы совпадут и получится 0.",
    "tests": [
     {
      "input": "1 2 2 2 5\n2 5 3",
      "expected": "3 1 0"
     },
     {
      "input": "7 7 7 7\n7 8 6",
      "expected": "4 0 0"
     },
     {
      "input": "-3 -1 0 0 4\n0 -3 4 100",
      "expected": "2 1 1 0"
     }
    ]
   },
   {
    "q": "Несколько принтеров печатают одинаковые листы одновременно. Принтер номер i тратит на лист t секунд. За какое наименьшее время все вместе напечатают n листов? Примените бинарный поиск по ответу.\n\n\nВходные данные:\nПервая строка — n (от 1 до 1000000000). Вторая строка — время одного листа для каждого принтера через пробел (целые числа от 1 до 1000, принтеров от 1 до 1000).\n\nВыходные данные:\nОдно целое число — время в секундах.",
    "lang": "csharp",
    "starter": "",
    "solution": "long n = long.Parse(Console.ReadLine()!);\nlong[] t = Console.ReadLine()!.Split(' ').Select(long.Parse).ToArray();\nlong lo = 0, hi = n * t.Min(); // за hi точно успеет один самый быстрый\nwhile (lo < hi)\n{\n    long mid = lo + (hi - lo) / 2;\n    if (t.Sum(x => mid / x) >= n) hi = mid;\n    else lo = mid + 1;\n}\nConsole.WriteLine(lo);",
    "method": "За время T принтер успеет T / t целых листов. Чем больше T, тем больше листов, поэтому условие «успели» меняется с ложного на истинное один раз, и его границу ищем делением пополам. Числа доходят до триллиона, нужен long.",
    "tests": [
     {
      "input": "5\n1 2",
      "expected": "4"
     },
     {
      "input": "1\n7 3 9",
      "expected": "3"
     },
     {
      "input": "1000000000\n1000",
      "expected": "1000000000000"
     }
    ]
   },
   {
    "q": "Найдите кратчайший путь по лабиринту от S до F. Ходить можно вверх, вниз, влево и вправо по свободным клеткам, стены обозначены знаком #.\n\n\nВходные данные:\nПервая строка — число строк и столбцов через пробел (от 1 до 200). Дальше строки лабиринта из знаков «.», «#», S и F.\n\nВыходные данные:\nНаименьшее число шагов или -1, если пройти нельзя.",
    "lang": "csharp",
    "starter": "",
    "solution": "int[] size = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint rows = size[0], cols = size[1];\nstring[] map = new string[rows];\nint[,] dist = new int[rows, cols];\nvar queue = new Queue<(int R, int C)>();\nfor (int r = 0; r < rows; r++)\n{\n    map[r] = Console.ReadLine()!;\n    for (int c = 0; c < cols; c++)\n    {\n        dist[r, c] = -1;\n        if (map[r][c] == 'S')\n        {\n            dist[r, c] = 0;\n            queue.Enqueue((r, c));\n        }\n    }\n}\n(int, int)[] moves = [(1, 0), (-1, 0), (0, 1), (0, -1)];\nint answer = -1;\nwhile (queue.TryDequeue(out var cell))\n{\n    var (r, c) = cell;\n    if (map[r][c] == 'F')\n    {\n        answer = dist[r, c];\n        break;\n    }\n    foreach (var (dr, dc) in moves)\n    {\n        int nr = r + dr, nc = c + dc;\n        if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) continue;\n        if (map[nr][nc] == '#' || dist[nr, nc] != -1) continue;\n        dist[nr, nc] = dist[r, c] + 1;\n        queue.Enqueue((nr, nc));\n    }\n}\nConsole.WriteLine(answer);",
    "method": "Обход в ширину открывает клетки по возрастанию расстояния, поэтому первый приход в F — кратчайший. Массив dist одновременно хранит расстояние и отметку о посещении. Границы поля проверяем раньше, чем обращаемся к клетке.",
    "tests": [
     {
      "input": "3 4\nS..#\n.#..\n...F",
      "expected": "5"
     },
     {
      "input": "1 3\nS#F",
      "expected": "-1"
     },
     {
      "input": "2 2\nFS\n..",
      "expected": "1"
     }
    ]
   },
   {
    "q": "Людей связывают знакомства. Группа — это люди, связанные друг с другом напрямую или через общих знакомых. Найдите число групп и размер самой большой. Используйте обход в глубину со стеком.\n\n\nВходные данные:\nПервая строка — число людей n (от 1 до 10000) и число знакомств m через пробел. Дальше m строк: два номера через пробел (от 1 до n).\n\nВыходные данные:\nДва числа через пробел: количество групп и размер наибольшей.",
    "lang": "csharp",
    "starter": "",
    "solution": "int[] first = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint n = first[0], m = first[1];\nvar graph = new List<int>[n + 1];\nfor (int i = 1; i <= n; i++) graph[i] = [];\nfor (int i = 0; i < m; i++)\n{\n    int[] e = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\n    graph[e[0]].Add(e[1]);\n    graph[e[1]].Add(e[0]);\n}\nbool[] visited = new bool[n + 1];\nint groups = 0, biggest = 0;\nfor (int start = 1; start <= n; start++)\n{\n    if (visited[start]) continue;\n    groups++;\n    int count = 0;\n    var stack = new Stack<int>();\n    stack.Push(start);\n    visited[start] = true;\n    while (stack.TryPop(out int v))\n    {\n        count++;\n        foreach (int to in graph[v])\n        {\n            if (visited[to]) continue;\n            visited[to] = true;\n            stack.Push(to);\n        }\n    }\n    biggest = Math.Max(biggest, count);\n}\nConsole.WriteLine($\"{groups} {biggest}\");",
    "method": "Каждый новый обход от непосещённого человека — новая группа. Знакомство взаимно, поэтому добавляем ребро в обе стороны. Свой стек вместо рекурсии не боится длинной цепочки людей.",
    "tests": [
     {
      "input": "5 3\n1 2\n2 3\n4 5",
      "expected": "2 3"
     },
     {
      "input": "4 0",
      "expected": "4 1"
     },
     {
      "input": "6 6\n1 2\n2 3\n3 1\n4 5\n5 6\n3 4",
      "expected": "1 6"
     }
    ]
   },
   {
    "q": "Какое наименьшее число монет нужно, чтобы набрать сумму ровно? Монет каждого вида сколько угодно.\n\n\nВходные данные:\nПервая строка — сумма (от 0 до 100000). Вторая строка — виды монет через пробел (от 1 до 20 разных целых чисел от 1 до 10000).\n\nВыходные данные:\nДве строки. Первая — наименьшее число монет или -1, если набрать нельзя. Вторая — сами монеты по убыванию через пробел; если ответ -1 или 0, вторая строка — знак -. Если наборов с наименьшим числом монет несколько, подойдёт тот, который получается, если с конца каждый раз брать самую крупную подходящую монету.",
    "lang": "csharp",
    "starter": "",
    "solution": "int sum = int.Parse(Console.ReadLine()!);\nint[] coins = Console.ReadLine()!.Split(' ').Select(int.Parse).OrderDescending().ToArray();\nconst int Inf = int.MaxValue;\nint[] dp = new int[sum + 1];   // наименьшее число монет для суммы s\nint[] last = new int[sum + 1]; // какую монету взяли последней\nfor (int s = 1; s <= sum; s++)\n{\n    dp[s] = Inf;\n    foreach (int c in coins)\n    {\n        if (c <= s && dp[s - c] != Inf && dp[s - c] + 1 < dp[s])\n        {\n            dp[s] = dp[s - c] + 1;\n            last[s] = c;\n        }\n    }\n}\nConsole.WriteLine(dp[sum] == Inf ? -1 : dp[sum]);\nvar used = new List<int>();\nif (dp[sum] != Inf)\n    for (int s = sum; s > 0; s -= last[s]) used.Add(last[s]);\nConsole.WriteLine(used.Count == 0 ? \"-\" : string.Join(' ', used.OrderDescending()));",
    "method": "dp[s] — наименьшее число монет для суммы s. Последней может быть любая монета c, тогда остальное — ответ для s - c. Чтобы восстановить набор, запоминаем последнюю монету и идём назад от всей суммы. Монеты перебираем от крупной к мелкой, а сравнение строгое, поэтому при равенстве остаётся крупная.",
    "tests": [
     {
      "input": "6\n1 3 4",
      "expected": "2\n3 3"
     },
     {
      "input": "7\n2 4",
      "expected": "-1\n-"
     },
     {
      "input": "0\n5",
      "expected": "0\n-"
     }
    ]
   },
   {
    "q": "Между городами есть дороги с двусторонним движением разной длины. Найдите длину кратчайшего пути из первого города в последний и сам путь. Гарантируется, что кратчайший путь единственный, если он есть.\n\n\nВходные данные:\nПервая строка — число городов n (от 2 до 1000) и число дорог m через пробел. Дальше m строк: два города (от 1 до n) и длина (от 1 до 10000) через пробел. Нужен путь из города 1 в город n.\n\nВыходные данные:\nЕсли пути нет — слово «нет». Иначе две строки: длина пути и города через « -> ».",
    "lang": "csharp",
    "starter": "",
    "solution": "int[] head = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint n = head[0], m = head[1];\nvar graph = new List<(int To, int Len)>[n + 1];\nfor (int i = 1; i <= n; i++) graph[i] = [];\nfor (int i = 0; i < m; i++)\n{\n    int[] e = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\n    graph[e[0]].Add((e[1], e[2]));\n    graph[e[1]].Add((e[0], e[2]));\n}\nint[] dist = new int[n + 1], from = new int[n + 1];\nArray.Fill(dist, int.MaxValue);\ndist[1] = 0;\nvar queue = new PriorityQueue<int, int>();\nqueue.Enqueue(1, 0);\nwhile (queue.TryDequeue(out int v, out int d))\n{\n    if (d > dist[v]) continue;\n    foreach (var (to, len) in graph[v])\n    {\n        if (d + len >= dist[to]) continue;\n        dist[to] = d + len;\n        from[to] = v;\n        queue.Enqueue(to, dist[to]);\n    }\n}\nif (dist[n] == int.MaxValue)\n{\n    Console.WriteLine(\"нет\");\n    return;\n}\nvar path = new List<int>();\nfor (int v = n; v != 0; v = from[v]) path.Add(v);\npath.Reverse();\nConsole.WriteLine(dist[n]);\nConsole.WriteLine(string.Join(\" -> \", path));",
    "method": "Это алгоритм Дейкстры. Из очереди всегда выходит ближайший город, и его расстояние уже окончательное. Устаревшие записи пропускаем сравнением с dist. Массив from помнит, откуда пришли: идём от конца к началу и переворачиваем.",
    "tests": [
     {
      "input": "4 4\n1 2 1\n2 3 2\n1 3 5\n3 4 1",
      "expected": "4\n1 -> 2 -> 3 -> 4"
     },
     {
      "input": "3 1\n1 2 10",
      "expected": "нет"
     },
     {
      "input": "3 3\n1 2 4\n2 3 4\n1 3 7",
      "expected": "7\n1 -> 3"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Какой элемент вернёт Pop у Stack<T>?",
    "o": [
     "Положенный последним",
     "Самый маленький",
     "Положенный первым",
     "Случайный"
    ],
    "a": 0,
    "e": "Стек работает по правилу «последним пришёл — первым ушёл»."
   },
   {
    "q": "Какой элемент первым выдаёт PriorityQueue?",
    "o": [
     "С наименьшим приоритетом",
     "С наибольшим приоритетом",
     "Добавленный первым",
     "Добавленный последним"
    ],
    "a": 0,
    "e": "Чтобы получить наибольший, приоритет передают со знаком минус."
   },
   {
    "q": "Как сохранить порядок прихода при равных приоритетах?",
    "o": [
     "Он сохраняется сам",
     "Вызвать метод Sort",
     "Использовать Stack вместо очереди",
     "Взять приоритетом кортеж из приоритета и номера"
    ],
    "a": 3,
    "e": "Порядок равных элементов в PriorityQueue не обещан."
   },
   {
    "q": "Что нужно для бинарного поиска в массиве?",
    "o": [
     "Массив без повторов",
     "Массив чётной длины",
     "Отсортированный массив",
     "Только положительные числа"
    ],
    "a": 2,
    "e": "Иначе нельзя понять, какую половину отбросить."
   },
   {
    "q": "Сколько примерно сравнений нужно бинарному поиску на миллионе элементов?",
    "o": [
     "1000",
     "20",
     "500000",
     "1000000"
    ],
    "a": 1,
    "e": "Два в двадцатой степени — чуть больше миллиона."
   },
   {
    "q": "Почему BFS находит кратчайший путь по числу шагов?",
    "o": [
     "Он открывает вершины волнами по возрастанию расстояния",
     "Он перебирает все возможные пути",
     "Он использует рекурсию",
     "Он сортирует вершины"
    ],
    "a": 0,
    "e": "Если у рёбер разная длина, нужен уже алгоритм Дейкстры."
   },
   {
    "q": "Когда отмечать вершину посещённой в BFS?",
    "o": [
     "Когда кладём её в очередь",
     "Когда достаём её из очереди",
     "После окончания обхода",
     "Отмечать не нужно"
    ],
    "a": 0,
    "e": "Иначе одна вершина попадёт в очередь много раз."
   },
   {
    "q": "С чего начинают решение динамическим программированием?",
    "o": [
     "С ответа на вопрос, что означает dp[i]",
     "С выбора самой крупной монеты",
     "С сортировки входных данных",
     "С создания графа"
    ],
    "a": 0,
    "e": "Затем ищут переход, начальные значения и порядок вычисления."
   },
   {
    "q": "n = 200000. Какое решение точно не успеет за секунду?",
    "o": [
     "O(n)",
     "O(n log n)",
     "O(log n)",
     "O(n²)"
    ],
    "a": 3,
    "e": "Сорок миллиардов действий — это минуты работы."
   },
   {
    "q": "Как ускорить вывод ста тысяч строк?",
    "o": [
     "Собрать текст в StringBuilder и вывести один раз",
     "Писать каждую через Console.Write",
     "Добавить Task.Delay",
     "Выводить строки в обратном порядке"
    ],
    "a": 0,
    "e": "Дорого стоит каждое обращение к консоли, а не сам текст."
   }
  ]
 }
]);
