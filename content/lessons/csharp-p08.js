addLessons("csharp", [
 {
  "id": "cs-6-1",
  "body": "## От одного файла к проекту\nДо сих пор программа помещалась в один файл и запускалась прямо в приложении. Рабочая программа — это десятки файлов, чужие библиотеки, тесты и сборка для сервера. Всем этим управляет **.NET SDK** — набор инструментов, который ставят на компьютер с сайта dotnet.microsoft.com. Главный инструмент — команда `dotnet` в терминале.\n\nПроверить установку можно так:\n```text\ndotnet --version     # версия SDK, например 10.0.100\ndotnet --list-sdks   # все установленные SDK\ndotnet --info        # подробности о системе\n```\nКоманды этого урока выполняют на своём компьютере. В приложении вы потренируетесь в их записи и напишете на C# части того, что делает SDK внутри.\n\n## dotnet new, build, run\nСоздадим программу:\n```text\ndotnet new console -n Hello   # папка Hello с готовым проектом\ncd Hello\ndotnet run                    # собрать и запустить\n```\nСлово после `new` — **шаблон**. Нужные на первое время:\n- `console` — консольная программа;\n- `classlib` — библиотека классов, сама не запускается;\n- `webapi` — веб-API;\n- `xunit` — проект с тестами;\n- `sln` — решение; `gitignore` — файл `.gitignore` для .NET.\n\nПолный список покажет `dotnet new list`. Параметр `-n` задаёт имя, `-o` — папку.\n\nОстальные ежедневные команды:\n- `dotnet build` — только собрать; ошибки и предупреждения видны здесь;\n- `dotnet run` — собрать, если что-то изменилось, и запустить; аргументы программе пишут после `--`: `dotnet run -- file.txt`;\n- `dotnet watch` — запустить и перезапускать при каждом сохранении файла;\n- `dotnet test` — выполнить тесты;\n- `dotnet clean` — удалить результаты сборки.\n\nСборка бывает двух видов. **Debug** — по умолчанию, удобна для отладки. **Release** — с оптимизациями, её выбирают так: `dotnet run -c Release`.\n\nРезультат лежит в папке `bin`, промежуточные файлы — в `obj`. Их не хранят в Git: они всегда создаются заново.\n\n## Файл .csproj\nПроект — это папка с файлом `.csproj`. Он написан на XML: данные окружают парные метки. Вот что создаёт шаблон консольной программы:\n```text\n<Project Sdk=\"Microsoft.NET.Sdk\">\n\n  <PropertyGroup>\n    <OutputType>Exe</OutputType>\n    <TargetFramework>net10.0</TargetFramework>\n    <ImplicitUsings>enable</ImplicitUsings>\n    <Nullable>enable</Nullable>\n  </PropertyGroup>\n\n</Project>\n```\n- `Sdk` — какие правила сборки нужны; для веба будет `Microsoft.NET.Sdk.Web`;\n- `OutputType` со значением `Exe` — запускаемая программа, без этой строки получится библиотека;\n- `TargetFramework` — версия .NET;\n- `ImplicitUsings` — частые `using` подключаются сами;\n- `Nullable` — предупреждения о `null`.\n\nФайлы `.cs` перечислять не нужно: все файлы из папки проекта попадают в сборку сами.\n\nЕсли проектов много, общие настройки выносят в файл `Directory.Build.props` в корне: он действует на все проекты ниже.\n\n## Решение и несколько проектов\nКод делят на проекты, чтобы части не смешивались: логика отдельно, запуск отдельно, тесты отдельно. **Решение** (solution) — список проектов, которые открывают и собирают вместе.\n```text\ndotnet new sln -n Shop\ndotnet new classlib -n Shop.Core\ndotnet new console -n Shop.App\ndotnet sln add Shop.Core Shop.App\ndotnet reference add Shop.Core --project Shop.App\ndotnet build\n```\nВ .NET 10 команда `dotnet new sln` создаёт файл `Shop.slnx` — короткий и понятный XML. В старых проектах встретится формат `.sln`, он тоже работает.\n\nПоследняя команда добавляет **ссылку**: теперь `Shop.App` видит открытые (`public`) классы из `Shop.Core`. В `.csproj` появится строка:\n```text\n<ItemGroup>\n  <ProjectReference Include=\"..\\Shop.Core\\Shop.Core.csproj\" />\n</ItemGroup>\n```\nСсылка работает в одну сторону. Круговые ссылки запрещены: если A зависит от B, то B не может зависеть от A. SDK сначала собирает то, от чего зависят остальные.\n\n> В .NET 10 у команд появился порядок «что — действие»: dotnet package add, dotnet reference add. Прежние dotnet add package и dotnet add reference тоже работают, их вы увидите в старых статьях.\n\nКласс без слова `public` виден только внутри своего проекта: это уровень `internal`.\n\n## NuGet\n**NuGet** — хранилище готовых библиотек (пакетов) на сайте nuget.org и система их установки.\n```text\ndotnet package add Serilog              # последняя стабильная версия\ndotnet package add Serilog --version 4.3.0\ndotnet package list                     # что подключено\ndotnet package list --outdated          # что устарело\ndotnet package list --vulnerable        # где есть известные уязвимости\ndotnet package remove Serilog\n```\nВ `.csproj` пакет записан так:\n```text\n<PackageReference Include=\"Serilog\" Version=\"4.3.0\" />\n```\nСкачивает пакеты `dotnet restore`; `build` и `run` вызывают её сами.\n\n### Номера версий\nВерсия состоит из трёх чисел: `4.3.0`. По договорённости **SemVer** первое число растёт при несовместимых изменениях, второе — при новых возможностях, третье — при исправлениях. Хвост вроде `5.0.0-beta1` означает предварительную версию, она считается **младше**, чем `5.0.0`.\n\nСравнивать версии как текст нельзя. Для трёх чисел есть класс `Version`:\n```csharp\nConsole.WriteLine(string.CompareOrdinal(\"1.10.0\", \"1.9.0\") > 0);          // False\nConsole.WriteLine(Version.Parse(\"1.10.0\") > Version.Parse(\"1.9.0\"));      // True\nVersion v = Version.Parse(\"4.3.1\");\nConsole.WriteLine($\"{v.Major} {v.Minor} {v.Build}\"); // 4 3 1\n```\nТретье число в этом классе называется `Build`.\n\n### Как NuGet выбирает версию\n`Version=\"4.3.0\"` означает «не ниже 4.3.0». У пакета есть свои зависимости, и правила такие:\n- берётся **наименьшая** версия, которая подходит: так сборка повторяется и завтра;\n- версия, указанная прямо в вашем проекте, важнее той, что просит чужой пакет;\n- если два пакета на одном уровне просят разные версии третьего, берётся большая из них.\n\nЕсли проектов много, версии удобно держать в одном файле `Directory.Packages.props`. Это называют централизованным управлением.\n\nПеред установкой посмотрите, кто автор, когда было обновление и какая лицензия. Имя проверяйте по буквам: злоумышленники публикуют пакеты с похожими названиями.\n\n## dotnet publish\n`dotnet build` готовит файлы для разработчика. Для сервера или пользователя нужна **публикация**: программа вместе со всеми библиотеками в одной папке.\n```text\ndotnet publish -o out                       # нужен установленный .NET\ndotnet publish -r linux-x64 --self-contained # .NET лежит внутри\ndotnet publish -r win-x64 --self-contained -p:PublishSingleFile=true\n```\nПубликация по умолчанию идёт в режиме Release. Параметр `-r` называет систему: `win-x64`, `linux-x64`, `osx-arm64`.\n\nВарианты:\n- **зависимая от платформы** — маленькая, но на компьютере должен стоять .NET;\n- **самодостаточная** (`--self-contained`) — больше по размеру, зато ничего не требует;\n- **один файл** — то же в одном файле;\n- **Native AOT** — машинный код, о нём было в уроке о рефлексии.\n\nЧтобы вся команда работала с одной версией SDK, её записывают в файл `global.json`.\n\n## .editorconfig и анализаторы\nСпоры о пробелах решает файл `.editorconfig` в корне. Его понимают все популярные редакторы:\n```text\nroot = true\n\n[*.cs]\nindent_style = space\nindent_size = 4\ncsharp_style_namespace_declarations = file_scoped:warning\ndotnet_diagnostic.CA1822.severity = warning\n```\nКоманда `dotnet format` приводит код к этим правилам, а `dotnet format --verify-no-changes` только проверяет: её удобно запускать на сервере сборки.\n\n**Анализаторы** ищут подозрительные места прямо при сборке. Часть встроена в SDK, их коды начинаются с `CA` (качество) и `IDE` (стиль). Полезные настройки в `.csproj`:\n```text\n<AnalysisLevel>latest-recommended</AnalysisLevel>\n<TreatWarningsAsErrors>true</TreatWarningsAsErrors>\n```\nВторая превращает предупреждения в ошибки. Новый проект стоит начинать так сразу: потом исправлять сотню накопленных предупреждений никто не захочет.\n\n## Запуск одного файла\nДля маленького скрипта проект не нужен. В .NET 10 можно запустить один файл:\n```text\ndotnet run hello.cs\ndotnet hello.cs          # короче\n```\nНастройки пишут в начале файла строками с `#:`:\n```text\n#:package Spectre.Console@*\n#:property PublishAot=false\n\nusing Spectre.Console;\nAnsiConsole.MarkupLine(\"[green]Готово[/]\");\n```\n- `#:package Имя@Версия` подключает пакет, звёздочка — последняя версия;\n- `#:property Имя=Значение` задаёт свойство проекта;\n- `#:project путь` — ссылка на проект;\n- `#:sdk Microsoft.NET.Sdk.Web` — другой SDK.\n\nПубликация такого файла по умолчанию использует Native AOT. Когда скрипт вырос, `dotnet project convert hello.cs` сделает из него обычный проект.\n\nЕсли в папке уже есть `.csproj`, пишите `dotnet run --file hello.cs`, иначе запустится проект.\n\n## Типичные ошибки\n- Папки `bin` и `obj` попали в Git.\n- `dotnet run` не из той папки: «Couldn't find a project to run». Перейдите в папку проекта или укажите `--project`.\n- На сервер скопировали папку `bin/Debug` вместо результата `publish`.\n- Пакет обновили на новую первую цифру версии, не прочитав список изменений.\n\n## Итоги\n- `dotnet new` создаёт, `build` собирает, `run` запускает, `publish` готовит к отправке.\n- `.csproj` хранит версию .NET, настройки, пакеты и ссылки на проекты.\n- Решение объединяет проекты; круговые ссылки запрещены.\n- NuGet берёт наименьшую подходящую версию, прямое указание важнее.\n- `.editorconfig` и анализаторы держат код в порядке.\n- Один файл запускается командой `dotnet run file.cs`.",
  "tasks": [
   {
    "q": "Создайте консольный проект в папке Hello и запустите его.\n\nЧто нужно написать:\nКоманды терминала по одной в строке: создание консольного проекта с именем Hello, затем его запуск. Запустить можно из папки проекта или с указанием проекта.",
    "lang": "bash",
    "starter": "",
    "solution": "dotnet new console -n Hello\ncd Hello\ndotnet run",
    "method": "Шаблон console создаёт папку Hello с файлами Hello.csproj и Program.cs. Команда run ищет проект в текущей папке, поэтому сначала переходим туда. Другой путь — dotnet run --project Hello.",
    "tests": [
     {
      "check": "cmd(\"dotnet\", c => /^dotnet new console\\b/.test(c.text) && /\\s(-n|--name|-o|--output)[ =:](\\.\\/)?Hello\\/?(\\s|$)/.test(c.text))",
      "label": "Создан консольный проект Hello"
     },
     {
      "check": "cmd(\"dotnet\", c => /^dotnet run(\\s|$)/.test(c.text) || /^dotnet watch(\\s|$)/.test(c.text))",
      "label": "Проект запускается командой run"
     },
     {
      "check": "(order(at(\"dotnet\", c => /^dotnet new console/.test(c.text)), at(\"cd\", c => /^cd (\\.\\/)?Hello\\/?$/.test(c.text)), at(\"dotnet\", c => /^dotnet (run|watch)(\\s|$)/.test(c.text)))) || order(at(\"dotnet\", c => /^dotnet new console/.test(c.text)), at(\"dotnet\", c => /^dotnet (run|watch)\\b.*--project[ =:](\\.\\/)?Hello(\\/|\\/Hello\\.csproj)?(\\s|$)/.test(c.text)))",
      "label": "Запуск идёт в папке Hello или с указанием проекта, после создания"
     }
    ]
   },
   {
    "q": "Найдите самую новую версию пакета. Предварительные версии, в которых есть дефис, не учитывайте.\n\n\nВходные данные:\nОдна строка: версии через пробел (от 1 до 100), каждая вида 1.2.3 или 1.2.3-beta. Числа от 0 до 1000.\n\nВыходные данные:\nСамая новая стабильная версия или слово «нет», если стабильных версий нет.",
    "lang": "csharp",
    "starter": "var versions = Console.ReadLine()!.Split(' ');\n// отбросьте версии с дефисом и сравните остальные через Version.Parse",
    "solution": "var versions = Console.ReadLine()!.Split(' ');\nvar stable = versions.Where(v => !v.Contains('-')).Select(Version.Parse).ToList();\nConsole.WriteLine(stable.Count == 0 ? \"нет\" : stable.Max()!.ToString());",
    "method": "Как текст 1.9.0 больше, чем 1.10.0, поэтому нужен класс Version: он сравнивает числа. Пустой список проверяем отдельно, у него нет наибольшего элемента.",
    "tests": [
     {
      "input": "1.9.0 1.10.0 1.2.15",
      "expected": "1.10.0"
     },
     {
      "input": "2.0.0 3.0.0-beta1 2.0.1",
      "expected": "2.0.1"
     },
     {
      "input": "0.1.0-alpha",
      "expected": "нет"
     }
    ]
   },
   {
    "q": "Напишите файл Shop.csproj для консольной программы на .NET 10. Включите неявные using и проверки null, подключите пакет Serilog версии 4.3.0.\n\nЧто нужно написать:\nВесь текст файла: метка Project с нужным Sdk, группа PropertyGroup с OutputType, TargetFramework, ImplicitUsings и Nullable, группа ItemGroup с PackageReference.",
    "lang": "text",
    "starter": "<Project Sdk=\"Microsoft.NET.Sdk\">\n\n  <PropertyGroup>\n    <!-- настройки -->\n  </PropertyGroup>\n\n</Project>",
    "solution": "<Project Sdk=\"Microsoft.NET.Sdk\">\n\n  <PropertyGroup>\n    <OutputType>Exe</OutputType>\n    <TargetFramework>net10.0</TargetFramework>\n    <ImplicitUsings>enable</ImplicitUsings>\n    <Nullable>enable</Nullable>\n  </PropertyGroup>\n\n  <ItemGroup>\n    <PackageReference Include=\"Serilog\" Version=\"4.3.0\" />\n  </ItemGroup>\n\n</Project>",
    "method": "Свойства лежат в PropertyGroup, пакеты и ссылки — в ItemGroup. Без OutputType со значением Exe проект стал бы библиотекой. Обычно эту строку с пакетом добавляет команда dotnet package add.",
    "tests": [
     {
      "check": "/<Project\\s+Sdk\\s*=\\s*[\"']Microsoft\\.NET\\.Sdk[\"']\\s*>/.test(code) && /<\\/Project>\\s*$/.test(code)",
      "label": "Метка Project с обычным Sdk открыта и закрыта"
     },
     {
      "check": "[/<PropertyGroup>[\\s\\S]*<OutputType>\\s*exe\\s*<\\/OutputType>[\\s\\S]*<\\/PropertyGroup>/i, /<TargetFramework>\\s*net10\\.0\\s*<\\/TargetFramework>/, /<ImplicitUsings>\\s*(enable|true)\\s*<\\/ImplicitUsings>/i, /<Nullable>\\s*enable\\s*<\\/Nullable>/i].every(r => r.test(code.replace(/<!--[\\s\\S]*?-->/g, \"\")))",
      "label": "Свойства: Exe, net10.0, ImplicitUsings и Nullable"
     },
     {
      "check": "/<ItemGroup>[\\s\\S]*<PackageReference\\s+(Include\\s*=\\s*[\"']Serilog[\"']\\s+Version\\s*=\\s*[\"']4\\.3\\.0[\"']|Version\\s*=\\s*[\"']4\\.3\\.0[\"']\\s+Include\\s*=\\s*[\"']Serilog[\"'])\\s*(\\/>|>\\s*<\\/PackageReference>)[\\s\\S]*<\\/ItemGroup>/.test(code.replace(/<!--[\\s\\S]*?-->/g, \"\"))",
      "label": "Пакет Serilog 4.3.0 внутри ItemGroup"
     }
    ]
   },
   {
    "q": "Определите, насколько опасно обновление пакета по правилам SemVer. Если изменилось первое число — «несовместимые изменения», только второе (и, возможно, третье) — «новые возможности», только третье — «исправления». Если новая версия меньше старой — «откат», если равна — «без изменений».\n\n\nВходные данные:\nДве версии вида 1.2.3 через пробел: старая и новая.\n\nВыходные данные:\nОдна из пяти фраз.",
    "lang": "csharp",
    "starter": "",
    "solution": "var p = Console.ReadLine()!.Split(' ').Select(Version.Parse).ToArray();\nVersion old = p[0], fresh = p[1];\nstring answer;\nif (fresh == old) answer = \"без изменений\";\nelse if (fresh < old) answer = \"откат\";\nelse if (fresh.Major > old.Major) answer = \"несовместимые изменения\";\nelse if (fresh.Minor > old.Minor) answer = \"новые возможности\";\nelse answer = \"исправления\";\nConsole.WriteLine(answer);",
    "method": "Сначала отсекаем равенство и откат. После этого новая версия точно больше, и остаётся найти самое старшее изменившееся число. Перед несовместимым обновлением читают список изменений пакета.",
    "tests": [
     {
      "input": "4.3.0 5.0.0",
      "expected": "несовместимые изменения"
     },
     {
      "input": "1.9.5 1.10.0",
      "expected": "новые возможности"
     },
     {
      "input": "2.1.0 2.0.9",
      "expected": "откат"
     }
    ]
   },
   {
    "q": "Прочитайте файл .csproj и выведите подключённые пакеты. Каждый пакет записан в отдельной строке, в которой есть PackageReference и атрибуты Include и Version, порядок атрибутов может быть любым.\n\n\nВходные данные:\nСтроки файла .csproj до конца ввода.\n\nВыходные данные:\nПо строке на пакет: «имя версия», по алфавиту имён. В конце строка «пакетов: k».",
    "lang": "csharp",
    "starter": "var packages = new List<string>();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    if (!line.Contains(\"<PackageReference\")) continue;\n    // достаньте значения атрибутов\n}\n\nstatic string Attr(string line, string name)\n{\n    // найдите name=\" и возьмите текст до следующей кавычки\n    return \"\";\n}",
    "solution": "var packages = new List<string>();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    if (!line.Contains(\"<PackageReference\")) continue;\n    packages.Add($\"{Attr(line, \"Include\")} {Attr(line, \"Version\")}\");\n}\nforeach (var p in packages.OrderBy(x => x)) Console.WriteLine(p);\nConsole.WriteLine($\"пакетов: {packages.Count}\");\n\nstatic string Attr(string line, string name)\n{\n    string key = name + \"=\\\"\";\n    int start = line.IndexOf(key) + key.Length;\n    return line[start..line.IndexOf('\"', start)];\n}",
    "method": "Ищем начало вида Include=\" и берём текст до следующей кавычки. Отдельный метод избавляет от повторения и не зависит от порядка атрибутов. Для настоящего XML надёжнее готовый разбор, например класс XDocument.",
    "tests": [
     {
      "input": "<Project Sdk=\"Microsoft.NET.Sdk\">\n  <ItemGroup>\n    <PackageReference Include=\"Serilog\" Version=\"4.3.0\" />\n    <PackageReference Version=\"2.1.66\" Include=\"Dapper\" />\n  </ItemGroup>\n</Project>",
      "expected": "Dapper 2.1.66\nSerilog 4.3.0\nпакетов: 2"
     },
     {
      "input": "<Project Sdk=\"Microsoft.NET.Sdk\">\n</Project>",
      "expected": "пакетов: 0"
     },
     {
      "input": "<ItemGroup>\n<PackageReference Include=\"Moq\" Version=\"4.20.72\" />\n<ProjectReference Include=\"a.csproj\" />\n</ItemGroup>",
      "expected": "Moq 4.20.72\nпакетов: 1"
     }
    ]
   },
   {
    "q": "Соберите решение из двух проектов: библиотека Core и консольная программа App, которая использует Core.\n\nЧто нужно написать:\nКоманды по одной в строке: создать решение Shop, создать библиотеку классов Core и консольный проект App, добавить оба проекта в решение, добавить в App ссылку на Core. Все команды выполняются из одной папки.",
    "lang": "bash",
    "starter": "",
    "solution": "dotnet new sln -n Shop\ndotnet new classlib -n Core\ndotnet new console -n App\ndotnet sln add Core App\ndotnet reference add Core --project App",
    "method": "Решение — только список, видимость классов даёт ссылка. Направление важно: App ссылается на Core, а не наоборот. Старая запись dotnet add App reference Core тоже правильная.",
    "tests": [
     {
      "check": "[[\"sln|solution\", \"Shop\"], [\"classlib\", \"Core\"], [\"console\", \"App\"]].every(([t, n]) => cmd(\"dotnet\", c => new RegExp(\"^dotnet new (\" + t + \")\\\\b\").test(c.text) && new RegExp(\"\\\\s(-n|--name|-o|--output)[ =:](\\\\./)?\" + n + \"/?(\\\\s|$)\").test(c.text)))",
      "label": "Созданы решение Shop, библиотека Core и программа App"
     },
     {
      "check": "[\"Core\", \"App\"].every(n => cmd(\"dotnet\", c => /^dotnet (sln|solution)( \\S+)? add\\b/.test(c.text) && c.words.slice(c.words.indexOf(\"add\") + 1).some(w => new RegExp(\"^(\\\\./)?\" + n + \"([/\\\\\\\\]?|[/\\\\\\\\]\" + n + \"\\\\.csproj)$\").test(w))))",
      "label": "Оба проекта добавлены в решение"
     },
     {
      "check": "cmd(\"dotnet\", c => /^dotnet reference add\\b/.test(c.text) && /\\s--project[ =:](\\.\\/)?App(\\/|\\/App\\.csproj)?(\\s|$)/.test(c.text) && /\\s(\\.\\/)?Core(\\/|\\/Core\\.csproj)?(\\s|$)/.test(c.text.replace(/--project[ =:]\\S+/, \"\"))) || cmd(\"dotnet\", c => /^dotnet add (\\.\\/)?App(\\/|\\/App\\.csproj)? reference (\\.\\/)?Core(\\/|\\/Core\\.csproj)?$/.test(c.text))",
      "label": "App ссылается на Core"
     }
    ]
   },
   {
    "q": "Найдите порядок сборки проектов: проект собирают после всех, на кого он ссылается. Если готовы несколько проектов, первым идёт тот, чьё имя раньше по алфавиту. Если есть круговая ссылка, сборка невозможна.\n\n\nВходные данные:\nВ первой строке количество проектов n (от 1 до 50). Дальше n строк: имя проекта и имена проектов, на которые он ссылается, через пробел; ссылок может не быть.\n\nВыходные данные:\nИмена проектов через пробел в порядке сборки или фраза «круговая ссылка».",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nvar refs = new Dictionary<string, string[]>();\nfor (int i = 0; i < n; i++)\n{\n    var p = Console.ReadLine()!.Split(' ');\n    refs[p[0]] = p[1..];\n}\nvar done = new List<string>();\nwhile (done.Count < n)\n{\n    var next = refs.Keys\n        .Where(k => !done.Contains(k) && refs[k].All(done.Contains))\n        .Order()\n        .FirstOrDefault();\n    if (next == null) break;\n    done.Add(next);\n}\nConsole.WriteLine(done.Count == n ? string.Join(\" \", done) : \"круговая ссылка\");",
    "method": "На каждом шаге ищем проекты, у которых все ссылки уже собраны, и берём первый по алфавиту. Если такого нет, а проекты остались, они ждут друг друга по кругу. Метод Order() — сортировка самих значений, короткая запись OrderBy(x => x).",
    "tests": [
     {
      "input": "3\nApp Core Data\nData Core\nCore",
      "expected": "Core Data App"
     },
     {
      "input": "2\nA B\nB A",
      "expected": "круговая ссылка"
     },
     {
      "input": "4\nWeb Api\nTests Api\nApi\nDocs",
      "expected": "Api Docs Tests Web"
     }
    ]
   },
   {
    "q": "Выберите версию пакета так, как это делает NuGet: наименьшую из доступных, которая не ниже запрошенной.\n\n\nВходные данные:\nВ первой строке доступные версии через пробел (от 1 до 100, вида 1.2.3). Во второй строке запрошенные версии через пробел (от 1 до 20).\n\nВыходные данные:\nДля каждого запроса строка «запрос -> выбранная версия» или «запрос -> не найдено».",
    "lang": "csharp",
    "starter": "",
    "solution": "var available = Console.ReadLine()!.Split(' ').Select(Version.Parse).Order().ToList();\nforeach (var text in Console.ReadLine()!.Split(' '))\n{\n    var wanted = Version.Parse(text);\n    var found = available.FirstOrDefault(v => v >= wanted);\n    Console.WriteLine($\"{text} -> {found?.ToString() ?? \"не найдено\"}\");\n}",
    "method": "После сортировки по возрастанию первая подходящая версия и есть наименьшая. Выбор наименьшей делает сборку повторяемой: выход новой версии пакета ничего не изменит. Чаще всего запрошенная версия есть, и берётся именно она.",
    "tests": [
     {
      "input": "2.0.0 1.0.0 1.10.0 1.2.0\n1.0.0 1.3.0 3.0.0",
      "expected": "1.0.0 -> 1.0.0\n1.3.0 -> 1.10.0\n3.0.0 -> не найдено"
     },
     {
      "input": "4.3.0\n4.0.0",
      "expected": "4.0.0 -> 4.3.0"
     },
     {
      "input": "1.0.0 1.0.1\n1.0.1 0.9.0",
      "expected": "1.0.1 -> 1.0.1\n0.9.0 -> 1.0.0"
     }
    ]
   },
   {
    "q": "Решите конфликт версий. Если пакет указан прямо в вашем проекте (кто просит — app), берётся эта версия. Иначе берётся наибольшая из запрошенных. Если прямая версия ниже той, что просит другой пакет, это понижение: о нём нужно предупредить.\n\n\nВходные данные:\nВ первой строке количество запросов n (от 1 до 100). Дальше n строк: кто просит, имя пакета, версия вида 1.2.3 через пробел. Сам app просит каждый пакет не больше одного раза.\n\nВыходные данные:\nДля каждого пакета по алфавиту строка «пакет версия», а при понижении «пакет версия (понижение)».",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nvar asks = new List<(string Who, string Package, Version Version)>();\nfor (int i = 0; i < n; i++)\n{\n    var p = Console.ReadLine()!.Split(' ');\n    asks.Add((p[0], p[1], Version.Parse(p[2])));\n}\nforeach (var g in asks.GroupBy(a => a.Package).OrderBy(g => g.Key))\n{\n    var max = g.Max(a => a.Version)!;\n    var direct = g.Where(a => a.Who == \"app\").Select(a => a.Version).FirstOrDefault();\n    var chosen = direct ?? max;\n    Console.WriteLine($\"{g.Key} {chosen}{(chosen < max ? \" (понижение)\" : \"\")}\");\n}",
    "method": "Группируем запросы по пакету, ищем прямую версию и наибольшую. Операция ?? берёт наибольшую, если прямой нет. NuGet в случае понижения выдаёт предупреждение NU1605: чужой пакет может вызвать метод, которого в старой версии ещё нет.",
    "tests": [
     {
      "input": "4\napp Serilog 4.0.0\nLibA Json 2.1.0\nLibB Json 2.3.0\nLibB Serilog 3.1.0",
      "expected": "Json 2.3.0\nSerilog 4.0.0"
     },
     {
      "input": "2\napp Core 1.0.0\nLib Core 1.2.0",
      "expected": "Core 1.0.0 (понижение)"
     },
     {
      "input": "1\nX Y 1.10.0",
      "expected": "Y 1.10.0"
     }
    ]
   },
   {
    "q": "Разберите начало скрипта для запуска одним файлом. Строки, которые начинаются с #:, — настройки: package (имя@версия), property (имя=значение), project (путь), sdk (имя). Остальные непустые строки — код.\n\n\nВходные данные:\nСтроки файла .cs до конца ввода.\n\nВыходные данные:\nСначала по строке на каждую настройку в порядке ввода: «пакет имя, версия v», «свойство имя = значение», «проект путь» или «sdk имя»; если версия пакета не указана, вместо неё слово «любая». Для неизвестной настройки строка «ошибка: слово». Последняя строка: «строк кода: k».",
    "lang": "csharp",
    "starter": "",
    "solution": "int code = 0;\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    if (line.Trim() == \"\") continue;\n    if (!line.StartsWith(\"#:\"))\n    {\n        code++;\n        continue;\n    }\n    var p = line[2..].Split(' ', 2);\n    Console.WriteLine(p switch\n    {\n        [\"package\", var v] when v.Contains('@') => $\"пакет {v.Split('@')[0]}, версия {v.Split('@')[1]}\",\n        [\"package\", var v] => $\"пакет {v}, версия любая\",\n        [\"property\", var v] => $\"свойство {v.Split('=', 2)[0]} = {v.Split('=', 2)[1]}\",\n        [\"project\", var v] => $\"проект {v}\",\n        [\"sdk\", var v] => $\"sdk {v}\",\n        _ => $\"ошибка: {p[0]}\"\n    });\n}\nConsole.WriteLine($\"строк кода: {code}\");",
    "method": "Отрезаем #: и делим остаток на слово и значение. Образцы списков сразу проверяют и слово, и наличие значения. Так SDK превращает строки настроек в содержимое невидимого файла проекта.",
    "tests": [
     {
      "input": "#:package Spectre.Console@0.50.0\n#:property PublishAot=false\n\nusing Spectre.Console;\nConsole.WriteLine(\"Привет\");",
      "expected": "пакет Spectre.Console, версия 0.50.0\nсвойство PublishAot = false\nстрок кода: 2"
     },
     {
      "input": "#:sdk Microsoft.NET.Sdk.Web\n#:project ../Core/Core.csproj\n#:color red",
      "expected": "sdk Microsoft.NET.Sdk.Web\nпроект ../Core/Core.csproj\nошибка: color\nстрок кода: 0"
     },
     {
      "input": "#:package Humanizer\n// комментарий",
      "expected": "пакет Humanizer, версия любая\nстрок кода: 1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем dotnet build отличается от dotnet run?",
    "o": [
     "build работает только в Release",
     "run не показывает ошибок",
     "build только собирает, а run ещё и запускает",
     "build создаёт новый проект"
    ],
    "a": 2,
    "e": "run сначала делает то же, что build, если код изменился, а затем запускает программу."
   },
   {
    "q": "Что задаёт TargetFramework в файле .csproj?",
    "o": [
     "Версию .NET, под которую собирается проект",
     "Операционную систему",
     "Имя программы",
     "Папку для готовых файлов"
    ],
    "a": 0,
    "e": "Например, net10.0."
   },
   {
    "q": "Какие папки не нужно хранить в Git?",
    "o": [
     "src и tests",
     "bin и obj",
     "Properties и wwwroot",
     "docs и samples"
    ],
    "a": 1,
    "e": "Это результаты сборки, они создаются заново."
   },
   {
    "q": "Что такое решение (solution)?",
    "o": [
     "Готовая программа для пользователя",
     "Исправление ошибки в коде",
     "Список проектов, с которыми работают вместе",
     "Набор пакетов NuGet"
    ],
    "a": 2,
    "e": "Решение позволяет одной командой собрать и проверить все проекты."
   },
   {
    "q": "Проект App использует классы проекта Core. Что нужно сделать?",
    "o": [
     "Скопировать файлы Core в App",
     "Только добавить оба проекта в решение",
     "Добавить в App ссылку на Core",
     "Добавить в Core ссылку на App"
    ],
    "a": 2,
    "e": "Решение само по себе видимости не даёт, нужна ProjectReference в App."
   },
   {
    "q": "Какие изменения обещает переход с 2.4.1 на 3.0.0 по SemVer?",
    "o": [
     "Только исправления ошибок",
     "Новые возможности без поломок",
     "Возможны несовместимые изменения",
     "Изменения в документации"
    ],
    "a": 2,
    "e": "Первое число растёт, когда старый код может перестать работать."
   },
   {
    "q": "В проекте написано Version=\"4.3.0\". На сервере есть 4.3.0 и 4.5.0. Какую возьмёт NuGet?",
    "o": [
     "4.5.0",
     "4.3.0",
     "Обе",
     "Спросит у пользователя"
    ],
    "a": 1,
    "e": "Берётся наименьшая подходящая версия, поэтому сборка повторяема."
   },
   {
    "q": "Какую публикацию запустит сервер без установленного .NET?",
    "o": [
     "Обычную dotnet publish",
     "С параметром --self-contained",
     "Папку bin/Debug",
     "Папку obj"
    ],
    "a": 1,
    "e": "Самодостаточная публикация содержит .NET внутри."
   },
   {
    "q": "Зачем включают TreatWarningsAsErrors?",
    "o": [
     "Чтобы программа работала быстрее",
     "Чтобы отключить анализаторы",
     "Чтобы скрыть ошибки от пользователя",
     "Чтобы предупреждения нельзя было накапливать"
    ],
    "a": 3,
    "e": "Сборка не пройдёт, пока предупреждение не исправлено."
   },
   {
    "q": "Как подключить пакет в программе из одного файла .cs?",
    "o": [
     "using package Имя;",
     "#:package Имя@Версия",
     "[Package(\"Имя\")]",
     "#include <Имя>"
    ],
    "a": 1,
    "e": "Строки #: в начале файла заменяют содержимое .csproj."
   }
  ]
 },
 {
  "id": "cs-6-2",
  "body": "## Зачем писать тесты\nВы исправили расчёт скидки и проверили его вручную. Через неделю кто-то поменял соседний метод, и скидка снова считается неверно, но никто этого не заметил. **Автоматический тест** — маленькая программа, которая вызывает ваш код и сравнивает результат с ожидаемым. Сотни таких проверок проходят за секунды после каждого изменения.\n\nТесты дают три вещи: вы быстро узнаёте о поломке, не боитесь улучшать код и видите живой пример того, как им пользоваться.\n\nВиды тестов:\n- **модульные** (unit) — проверяют один класс или метод без базы и сети; их больше всего, они быстрые;\n- **интеграционные** — проверяют, что части работают вместе: код и база, запрос и ответ;\n- **сквозные** (end-to-end) — проходят путь пользователя целиком; они медленные, их немного.\n\n> Библиотек xUnit и Moq в приложении нет, поэтому примеры с ними даны как текст. В задачах вы напишете собственные маленькие проверки и увидите, что внутри нет магии.\n\n## Первый тест: идея без библиотек\nТест — это вызов и сравнение:\n```csharp\nCheck(\"скидка 10%\", 90m, Discount(100m, 10));\nCheck(\"без скидки\", 100m, Discount(100m, 0));\n// ок: скидка 10%\n// ок: без скидки\n\nstatic decimal Discount(decimal price, int percent) => price * (100 - percent) / 100;\n\nstatic void Check<T>(string name, T expected, T actual)\n{\n    if (EqualityComparer<T>.Default.Equals(expected, actual))\n        Console.WriteLine($\"ок: {name}\");\n    else\n        Console.WriteLine($\"ОШИБКА: {name}: ждали {expected}, получили {actual}\");\n}\n```\nБиблиотека добавляет к этому удобства: сама находит тесты, запускает их отдельно друг от друга, показывает понятный отчёт и связана с редактором.\n\n## xUnit: Fact и Theory\n**xUnit** — одна из самых популярных библиотек. Другие известные — NUnit и MSTest, идеи в них те же.\n```text\ndotnet new xunit -n Shop.Tests\ndotnet reference add Shop.Core --project Shop.Tests\ndotnet test\n```\nТесты живут в отдельном проекте, который ссылается на проверяемый. Тест — открытый метод с атрибутом `[Fact]`:\n```text\npublic class DiscountTests\n{\n    [Fact]\n    public void Ten_percent_reduces_price()\n    {\n        decimal result = PriceCalculator.Discount(100m, 10);\n        Assert.Equal(90m, result); // сначала ожидаемое, потом полученное\n    }\n}\n```\nЕсли одну проверку нужно повторить для разных данных, пишут `[Theory]` и строки `[InlineData]`. Каждая строка — отдельный тест в отчёте:\n```text\n[Theory]\n[InlineData(100, 0, 100)]\n[InlineData(100, 10, 90)]\n[InlineData(100, 100, 0)]\npublic void Discount_is_calculated(int price, int percent, int expected)\n{\n    Assert.Equal(expected, PriceCalculator.Discount(price, percent));\n}\n```\nЗначения в `InlineData` — аргументы атрибута, поэтому `decimal` и обычные объекты туда не поместить. Для них есть `[MemberData(nameof(Cases))]`, который берёт данные из статического свойства.\n\nПолезные проверки: `Assert.True(условие)`, `Assert.Null(x)`, `Assert.Contains(\"текст\", строка)`, `Assert.Empty(список)`, `Assert.Equal(3.14, x, precision: 2)` для дробных чисел.\n\nДля **каждого** теста xUnit создаёт новый объект класса. Общая подготовка пишется в конструкторе, уборка — в `Dispose`. Поэтому поля одного теста не мешают другому.\n\nЗапустить часть тестов поможет фильтр: `dotnet test --filter Discount`.\n\n## Arrange, Act, Assert\nХороший тест читается как короткая история из трёх частей:\n- **Arrange** — подготовить данные и объекты;\n- **Act** — выполнить одно действие;\n- **Assert** — проверить результат.\n```text\n[Fact]\npublic void Withdraw_reduces_balance()\n{\n    // Arrange\n    var account = new Account(100);\n\n    // Act\n    account.Withdraw(30);\n\n    // Assert\n    Assert.Equal(70, account.Balance);\n}\n```\nНесколько правил:\n- один тест — одно поведение; если в нём два действия, разделите его;\n- имя говорит, что проверяется: `Withdraw_more_than_balance_throws`, а не `Test1`;\n- внутри теста нет условий и сложных циклов, иначе тестировать придётся сам тест;\n- тесты не зависят от порядка запуска, текущей даты и случайных чисел.\n\n### Какие данные выбирать\nОшибки любят границы. Если скидка положена от 1000, проверьте 999, 1000 и 1001. Не забудьте пустую строку, пустой список, ноль, отрицательное число и `null`.\n\n## Проверка исключений\nИногда правильное поведение — это ошибка. Действие передают лямбдой, иначе исключение вылетит раньше проверки:\n```text\nvar ex = Assert.Throws<InvalidOperationException>(() => account.Withdraw(500));\nAssert.Equal(\"мало денег\", ex.Message);\n\n// для асинхронного кода\nawait Assert.ThrowsAsync<TimeoutException>(() => client.LoadAsync());\n```\nТест не пройдёт, если исключения не было или его тип другой. Сам `Throws` устроен несложно:\n```csharp\nConsole.WriteLine(Throws<FormatException>(() => int.Parse(\"x\")));   // True\nConsole.WriteLine(Throws<FormatException>(() => int.Parse(\"5\")));   // False\n\nstatic bool Throws<T>(Action action) where T : Exception\n{\n    try { action(); }\n    catch (T) { return true; }\n    return false;\n}\n```\n\n## Заглушки и Moq\nСервис отправляет письма, смотрит на часы и ходит в базу. В модульном тесте этого быть не должно. Помогает то, чему вы научились раньше: зависимость от интерфейса и внедрение через конструктор. В тесте вместо настоящей службы передают **дублёра**:\n- **заглушка** (stub) возвращает заранее заданные ответы;\n- **мок** (mock) запоминает вызовы, чтобы проверить, что они были;\n- **подделка** (fake) — упрощённая рабочая версия, например хранилище в памяти.\n\nСамая частая заглушка — часы. В .NET есть готовый класс `TimeProvider`, от которого можно наследоваться:\n```csharp\nvar morning = new FixedTime(new DateTimeOffset(2027, 1, 15, 8, 0, 0, TimeSpan.Zero));\nConsole.WriteLine(new Greeter(morning).Hello()); // Доброе утро\nvar night = new FixedTime(new DateTimeOffset(2027, 1, 15, 23, 0, 0, TimeSpan.Zero));\nConsole.WriteLine(new Greeter(night).Hello());   // Добрый день\n\nclass FixedTime(DateTimeOffset now) : TimeProvider\n{\n    public override DateTimeOffset GetUtcNow() => now;\n}\nclass Greeter(TimeProvider time)\n{\n    public string Hello() => time.GetUtcNow().Hour < 12 ? \"Доброе утро\" : \"Добрый день\";\n}\n```\nТест сразу показал недочёт: в 23 часа «Добрый день» звучит странно. В рабочей программе передают `TimeProvider.System`.\n\nБиблиотека **Moq** создаёт дублёров сама, без отдельных классов:\n```text\nvar sender = new Mock<ISender>();\nsender.Setup(s => s.Send(\"anna\", It.IsAny<string>())).Returns(true);\n\nvar service = new OrderService(sender.Object);\nservice.Pay(7);\n\nsender.Verify(s => s.Send(\"anna\", It.IsAny<string>()), Times.Once);\n```\n`Setup` задаёт ответ, `Object` — готовый дублёр, `Verify` проверяет, что вызов был ровно один. Похожая библиотека — NSubstitute.\n\n> Не превращайте в моки всё подряд. Тест, который проверяет только то, что метод А вызвал метод Б, сломается при любой перестановке кода, а настоящую ошибку пропустит. Сначала проверяйте результат.\n\n## Покрытие\n**Покрытие** (coverage) — доля строк или ветвей кода, которые выполнились во время тестов:\n```text\ndotnet test --collect:\"XPlat Code Coverage\"\n```\nПокрытие показывает места, которые точно никто не проверял. Но высокая цифра не обещает качества: строка могла выполниться, а результат никто не сравнил. Покрытие **ветвей** честнее покрытия строк. Посмотрите:\n```csharp\nConsole.WriteLine(Fee(50, false)); // 60\n\nstatic int Fee(int sum, bool vip)\n{\n    int fee = 10;\n    if (vip) fee = 0; // строка выполнилась, но ветвь vip не проверена\n    return sum + fee;\n}\n```\nОдин вызов прошёл по всем строкам, но ветвь `true` осталась без проверки. Цель в 100% редко оправдана. Важнее покрыть правила, деньги и права доступа.\n\n## Интеграционные тесты\nМодульные тесты не заметят ошибку в SQL-запросе или в настройке маршрутов. Для этого проверяют несколько частей вместе. В ASP.NET Core приложение запускают прямо в памяти:\n```text\npublic class ApiTests(WebApplicationFactory<Program> factory)\n    : IClassFixture<WebApplicationFactory<Program>>\n{\n    [Fact]\n    public async Task Unknown_book_returns_404()\n    {\n        var client = factory.CreateClient();\n        var response = await client.GetAsync(\"/books/999\");\n        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);\n    }\n}\n```\n`IClassFixture` создаёт дорогой объект один раз на все тесты класса. Базу берут настоящую, той же марки, что и на сервере: библиотека Testcontainers запускает её в Docker на время тестов. Каждый тест должен начинать с известных данных и не мешать соседям.\n\n### Красный, зелёный, чистый\nЕсть приём **TDD** — разработка через тестирование: сначала пишут тест, который не проходит, затем простейший код, чтобы он прошёл, затем улучшают код. Даже если вы так не работаете, один случай обязателен: нашли ошибку — сначала напишите тест, который её показывает, потом исправляйте. Больше она незаметно не вернётся.\n\n## Типичные ошибки\n- В `Assert.Equal` перепутаны ожидаемое и полученное: сообщение об ошибке вводит в заблуждение.\n- Тест без единой проверки: он всегда «зелёный».\n- `async void` вместо `async Task` у асинхронного теста.\n- Тесты используют общий статический список и падают через раз.\n- Тест, который никто не видел «красным»: возможно, он не может упасть.\n\n## Итоги\n- Тест вызывает код и сравнивает результат с ожидаемым.\n- `[Fact]` — один случай, `[Theory]` с `[InlineData]` — много.\n- Arrange, Act, Assert: подготовка, одно действие, проверка.\n- Исключения проверяют через `Assert.Throws`.\n- Дублёры заменяют часы, почту и базу; Moq создаёт их сам.\n- Покрытие показывает непроверенное, но не доказывает качество.\n- Интеграционные тесты проверяют части вместе.",
  "tasks": [
   {
    "q": "Напишите метод Check, который сравнивает ожидаемое и полученное. С его помощью проверьте метод Square (квадрат числа).\n\n\nВходные данные:\nНесколько строк до конца ввода, в каждой два целых числа через пробел: аргумент (от -1000 до 1000) и ожидаемый ответ.\n\nВыходные данные:\nДля каждой строки «ок» или «ошибка: ждали a, получили b».",
    "lang": "csharp",
    "starter": "string? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var p = line.Split(' ').Select(int.Parse).ToArray();\n    Check(p[1], Square(p[0]));\n}\n\nstatic int Square(int x) => x * x;\n\nstatic void Check(int expected, int actual)\n{\n    // сравните и напечатайте\n}",
    "solution": "string? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var p = line.Split(' ').Select(int.Parse).ToArray();\n    Check(p[1], Square(p[0]));\n}\n\nstatic int Square(int x) => x * x;\n\nstatic void Check(int expected, int actual)\n{\n    if (expected == actual) Console.WriteLine(\"ок\");\n    else Console.WriteLine($\"ошибка: ждали {expected}, получили {actual}\");\n}",
    "method": "Порядок аргументов важен для сообщения: сначала ожидаемое, затем полученное. Так же устроен Assert.Equal. Ошибка может быть и в самом тесте, если ожидаемый ответ записан неверно.",
    "tests": [
     {
      "input": "3 9\n-2 4",
      "expected": "ок\nок"
     },
     {
      "input": "5 24",
      "expected": "ошибка: ждали 24, получили 25"
     },
     {
      "input": "0 0\n1 2",
      "expected": "ок\nошибка: ждали 2, получили 1"
     }
    ]
   },
   {
    "q": "Сделайте проверку по таблице, как Theory. Проверяется метод IsLeap: год високосный, если делится на 4, но не на 100, либо делится на 400. Напишите IsLeap сами и проверьте его на данных.\n\n\nВходные данные:\nВ первой строке количество случаев n (от 1 до 100). Дальше n строк: год (от 1 до 9999) и ожидаемый ответ true или false через пробел.\n\nВыходные данные:\nДля каждого случая строка «IsLeap(год): пройден» или «IsLeap(год): не пройден». В конце строка «пройдено k из n».",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nint passed = 0;\nfor (int i = 0; i < n; i++)\n{\n    var p = Console.ReadLine()!.Split(' ');\n    int year = int.Parse(p[0]);\n    bool ok = IsLeap(year) == bool.Parse(p[1]);\n    if (ok) passed++;\n    Console.WriteLine($\"IsLeap({year}): {(ok ? \"пройден\" : \"не пройден\")}\");\n}\nConsole.WriteLine($\"пройдено {passed} из {n}\");\n\nstatic bool IsLeap(int y) => y % 4 == 0 && y % 100 != 0 || y % 400 == 0;",
    "method": "Проверяющий код один, меняются только данные: в этом смысл Theory. Хороший набор содержит все ветви правила: обычный год, кратный 4, кратный 100 и кратный 400.",
    "tests": [
     {
      "input": "4\n2024 true\n2023 false\n1900 false\n2000 true",
      "expected": "IsLeap(2024): пройден\nIsLeap(2023): пройден\nIsLeap(1900): пройден\nIsLeap(2000): пройден\nпройдено 4 из 4"
     },
     {
      "input": "1\n2100 true",
      "expected": "IsLeap(2100): не пройден\nпройдено 0 из 1"
     },
     {
      "input": "2\n4 true\n100 true",
      "expected": "IsLeap(4): пройден\nIsLeap(100): не пройден\nпройдено 1 из 2"
     }
    ]
   },
   {
    "q": "Напишите метод Throws<T>, который выполняет действие и говорит, было ли исключение точно типа T. Если возникло исключение другого типа, сообщите какого. Проверяется Parse: для пустой строки он бросает ArgumentException, для не числа FormatException, для слишком большого числа OverflowException.\n\n\nВходные данные:\nНесколько строк до конца ввода. Каждая содержит ожидаемое исключение (Argument, Format или Overflow), двоеточие и текст для Parse; текст может быть пустым.\n\nВыходные данные:\nДля каждой строки: «пройден», «нет исключения» или «другое: имя типа».",
    "lang": "csharp",
    "starter": "string? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var p = line.Split(':', 2);\n    Action act = () => Parse(p[1]);\n    Console.WriteLine(p[0] switch\n    {\n        \"Argument\" => Throws<ArgumentException>(act),\n        \"Format\" => Throws<FormatException>(act),\n        _ => Throws<OverflowException>(act)\n    });\n}\n\nstatic int Parse(string s)\n{\n    if (s == \"\") throw new ArgumentException(\"пустая строка\");\n    return int.Parse(s);\n}\n\nstatic string Throws<T>(Action action) where T : Exception\n{\n    return \"\";\n}",
    "solution": "string? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var p = line.Split(':', 2);\n    Action act = () => Parse(p[1]);\n    Console.WriteLine(p[0] switch\n    {\n        \"Argument\" => Throws<ArgumentException>(act),\n        \"Format\" => Throws<FormatException>(act),\n        _ => Throws<OverflowException>(act)\n    });\n}\n\nstatic int Parse(string s)\n{\n    if (s == \"\") throw new ArgumentException(\"пустая строка\");\n    return int.Parse(s);\n}\n\nstatic string Throws<T>(Action action) where T : Exception\n{\n    try\n    {\n        action();\n    }\n    catch (Exception e)\n    {\n        return e.GetType() == typeof(T) ? \"пройден\" : $\"другое: {e.GetType().Name}\";\n    }\n    return \"нет исключения\";\n}",
    "method": "Действие передаётся делегатом и выполняется внутри try. Assert.Throws тоже требует точный тип: наследник не подойдёт, для него есть Assert.ThrowsAny. Самая частая ошибка — забыть случай, когда исключения не было.",
    "tests": [
     {
      "input": "Format:abc\nArgument:\nOverflow:99999999999",
      "expected": "пройден\nпройден\nпройден"
     },
     {
      "input": "Format:12\nFormat:",
      "expected": "нет исключения\nдругое: ArgumentException"
     },
     {
      "input": "Argument:x",
      "expected": "другое: FormatException"
     }
    ]
   },
   {
    "q": "Сделайте зависимость от времени проверяемой. Класс Shop получает IClock и сообщает, открыт ли магазин: он работает с 9:00 включительно до 18:00 не включительно, кроме воскресенья. Вместо настоящих часов подставьте заглушку с заданным временем.\n\n\nВходные данные:\nНесколько строк до конца ввода, в каждой дата и время вида 2027-01-15 08:30.\n\nВыходные данные:\nДля каждой строки «открыто» или «закрыто».",
    "lang": "csharp",
    "starter": "using System.Globalization;\n\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var now = DateTime.Parse(line, CultureInfo.InvariantCulture);\n    var shop = new Shop(new FixedClock(now));\n    Console.WriteLine(shop.IsOpen() ? \"открыто\" : \"закрыто\");\n}\n\ninterface IClock { DateTime Now { get; } }\n// напишите FixedClock и Shop",
    "solution": "using System.Globalization;\n\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var now = DateTime.Parse(line, CultureInfo.InvariantCulture);\n    var shop = new Shop(new FixedClock(now));\n    Console.WriteLine(shop.IsOpen() ? \"открыто\" : \"закрыто\");\n}\n\ninterface IClock { DateTime Now { get; } }\n\nclass FixedClock(DateTime now) : IClock { public DateTime Now => now; }\n\nclass Shop(IClock clock)\n{\n    public bool IsOpen()\n    {\n        var now = clock.Now;\n        return now.DayOfWeek != DayOfWeek.Sunday && now.Hour >= 9 && now.Hour < 18;\n    }\n}",
    "method": "Если бы Shop вызывал DateTime.Now, тест днём проходил бы, а ночью нет. Время читаем один раз: между двумя чтениями настоящие часы могли бы перейти границу. В примерах есть обе границы, 9:00 и 18:00. 17 января 2027 года — воскресенье.",
    "tests": [
     {
      "input": "2027-01-15 08:59\n2027-01-15 09:00",
      "expected": "закрыто\nоткрыто"
     },
     {
      "input": "2027-01-15 17:59\n2027-01-15 18:00",
      "expected": "открыто\nзакрыто"
     },
     {
      "input": "2027-01-17 12:00",
      "expected": "закрыто"
     }
    ]
   },
   {
    "q": "Напишите мок отправителя писем: он запоминает все вызовы. Метод Verify(to, times) проверяет, что письма адресату to отправлены ровно times раз. Проверяемый сервис Notifier шлёт письмо каждому адресату из списка, но не больше одного раза каждому.\n\n\nВходные данные:\nВ первой строке адресаты через пробел, возможны повторы. Дальше до конца ввода строки проверок: адресат и ожидаемое число писем.\n\nВыходные данные:\nДля каждой проверки «ок» или «ошибка: имя, ждали a, было b».",
    "lang": "csharp",
    "starter": "",
    "solution": "var sender = new MockSender();\nnew Notifier(sender).NotifyAll(Console.ReadLine()!.Split(' '));\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var p = line.Split(' ');\n    Console.WriteLine(sender.Verify(p[0], int.Parse(p[1])));\n}\n\ninterface ISender { void Send(string to, string text); }\n\nclass MockSender : ISender\n{\n    readonly List<(string To, string Text)> calls = new();\n    public void Send(string to, string text) => calls.Add((to, text));\n    public string Verify(string to, int times)\n    {\n        int actual = calls.Count(c => c.To == to);\n        return actual == times ? \"ок\" : $\"ошибка: {to}, ждали {times}, было {actual}\";\n    }\n}\n\nclass Notifier(ISender sender)\n{\n    public void NotifyAll(IEnumerable<string> people)\n    {\n        foreach (var p in people.Distinct()) sender.Send(p, \"Здравствуйте!\");\n    }\n}",
    "method": "Мок ничего не отправляет, только копит вызовы в списке, а Verify считает подходящие. Сервис работает через интерфейс и не замечает подмены. В Moq то же самое записывают через Verify и Times.Exactly.",
    "tests": [
     {
      "input": "anna bob anna\nanna 1\nbob 1\neve 0",
      "expected": "ок\nок\nок"
     },
     {
      "input": "x\nx 2",
      "expected": "ошибка: x, ждали 2, было 1"
     },
     {
      "input": "a b\nc 1\nb 1",
      "expected": "ошибка: c, ждали 1, было 0\nок"
     }
    ]
   },
   {
    "q": "Напишите маленький запускатель тестов. Он через рефлексию находит в классе DiscountTests открытые методы с атрибутом Fact, для каждого создаёт новый объект класса, вызывает метод и сообщает итог. Тест не пройден, если метод бросил исключение. Тесты проверяют метод Discount(price, percent) = price - price * percent / 100 для введённых значений: Less_or_equal — результат не больше цены, Not_negative — результат не меньше нуля, Zero_keeps_price — при скидке 0 цена не меняется.\n\n\nВходные данные:\nДва целых числа через пробел: цена (от 0 до 100000) и процент (от -100 до 200).\n\nВыходные данные:\nПо строке на тест, по алфавиту имён: «имя: пройден» или «имя: не пройден». В конце «пройдено k из n».",
    "lang": "csharp",
    "starter": "using System.Reflection;\n\nvar p = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nDiscountTests.Price = p[0];\nDiscountTests.Percent = p[1];\n// найдите методы с FactAttribute и выполните их\n\nclass FactAttribute : Attribute { }\n\nstatic class Calc\n{\n    public static int Discount(int price, int percent) => price - price * percent / 100;\n}\n\nclass DiscountTests\n{\n    public static int Price, Percent;\n    static void True(bool ok) { if (!ok) throw new Exception(\"проверка не прошла\"); }\n\n    [Fact] public void Less_or_equal() => True(Calc.Discount(Price, Percent) <= Price);\n    [Fact] public void Not_negative() => True(Calc.Discount(Price, Percent) >= 0);\n    [Fact] public void Zero_keeps_price() => True(Calc.Discount(Price, 0) == Price);\n    public void Helper() { }\n}",
    "solution": "using System.Reflection;\n\nvar p = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nDiscountTests.Price = p[0];\nDiscountTests.Percent = p[1];\nvar tests = typeof(DiscountTests).GetMethods()\n    .Where(m => m.GetCustomAttribute<FactAttribute>() != null)\n    .OrderBy(m => m.Name)\n    .ToList();\nint passed = 0;\nforeach (var test in tests)\n{\n    var instance = Activator.CreateInstance(typeof(DiscountTests));\n    try\n    {\n        test.Invoke(instance, null);\n        passed++;\n        Console.WriteLine($\"{test.Name}: пройден\");\n    }\n    catch (TargetInvocationException)\n    {\n        Console.WriteLine($\"{test.Name}: не пройден\");\n    }\n}\nConsole.WriteLine($\"пройдено {passed} из {tests.Count}\");\n\nclass FactAttribute : Attribute { }\n\nstatic class Calc\n{\n    public static int Discount(int price, int percent) => price - price * percent / 100;\n}\n\nclass DiscountTests\n{\n    public static int Price, Percent;\n    static void True(bool ok) { if (!ok) throw new Exception(\"проверка не прошла\"); }\n\n    [Fact] public void Less_or_equal() => True(Calc.Discount(Price, Percent) <= Price);\n    [Fact] public void Not_negative() => True(Calc.Discount(Price, Percent) >= 0);\n    [Fact] public void Zero_keeps_price() => True(Calc.Discount(Price, 0) == Price);\n    public void Helper() { }\n}",
    "method": "Метод Helper без атрибута не запускается. Исключение из теста Invoke заворачивает в TargetInvocationException, его и ловим: один упавший тест не мешает остальным. Примеры показывают, что методу Discount не хватает проверки процента.",
    "tests": [
     {
      "input": "100 10",
      "expected": "Less_or_equal: пройден\nNot_negative: пройден\nZero_keeps_price: пройден\nпройдено 3 из 3"
     },
     {
      "input": "100 150",
      "expected": "Less_or_equal: пройден\nNot_negative: не пройден\nZero_keeps_price: пройден\nпройдено 2 из 3"
     },
     {
      "input": "50 -10",
      "expected": "Less_or_equal: не пройден\nNot_negative: пройден\nZero_keeps_price: пройден\nпройдено 2 из 3"
     }
    ]
   },
   {
    "q": "Посчитайте покрытие строк. Для каждого файла известны номера строк с кодом и номера строк, которые выполнились во время тестов. Выполнившиеся строки всегда есть среди строк с кодом, но могут повторяться.\n\n\nВходные данные:\nВ первой строке количество файлов n (от 1 до 20). Дальше на каждый файл две строки: имя файла и номера строк с кодом через пробел; затем номера выполнившихся строк через пробел или знак минус, если не выполнилась ни одна.\n\nВыходные данные:\nНа каждый файл строка «имя: p%», а если есть непокрытые строки, ещё « (нет: номера через запятую)» по возрастанию. В конце строка «всего: p%» по всем файлам вместе. Проценты целые, дробная часть отбрасывается.",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nint allLines = 0, allHit = 0;\nfor (int i = 0; i < n; i++)\n{\n    var p = Console.ReadLine()!.Split(' ');\n    var code = p[1..].Select(int.Parse).ToHashSet();\n    string text = Console.ReadLine()!;\n    var hit = text == \"-\" ? new HashSet<int>() : text.Split(' ').Select(int.Parse).ToHashSet();\n    var missed = code.Except(hit).Order().ToList();\n    int covered = code.Count - missed.Count;\n    allLines += code.Count;\n    allHit += covered;\n    string tail = missed.Count == 0 ? \"\" : $\" (нет: {string.Join(\",\", missed)})\";\n    Console.WriteLine($\"{p[0]}: {covered * 100 / code.Count}%{tail}\");\n}\nConsole.WriteLine($\"всего: {allHit * 100 / allLines}%\");",
    "method": "Множества убирают повторы, Except даёт непокрытые строки. Общий процент считаем по всем строкам, а не как среднее по файлам: маленький файл не должен весить столько же, сколько большой.",
    "tests": [
     {
      "input": "2\nPrice.cs 3 4 5 8\n3 4 3 8\nUser.cs 1 2\n-",
      "expected": "Price.cs: 75% (нет: 5)\nUser.cs: 0% (нет: 1,2)\nвсего: 50%"
     },
     {
      "input": "1\nA.cs 10\n10",
      "expected": "A.cs: 100%\nвсего: 100%"
     },
     {
      "input": "1\nB.cs 1 2 3\n2",
      "expected": "B.cs: 33% (нет: 1,3)\nвсего: 33%"
     }
    ]
   },
   {
    "q": "Проверьте, насколько хороши тесты. Правило: доставка бесплатна при сумме от 1000 включительно, иначе стоит 200. Есть три испорченные версии: A — условие «больше 1000», B — доставка всегда стоит 200, C — платная доставка стоит 300. Для данных сумм скажите, какие испорченные версии поймает такой набор тестов. Версия поймана, если хотя бы для одной суммы её ответ отличается от правильного.\n\n\nВходные данные:\nОдна строка: суммы через пробел, целые числа от 0 до 100000 (от 1 до 100).\n\nВыходные данные:\nТри строки: «A: поймана» или «A: пропущена», то же для B и C.",
    "lang": "csharp",
    "starter": "",
    "solution": "var sums = Console.ReadLine()!.Split(' ').Select(int.Parse).ToList();\nFunc<int, int> correct = s => s >= 1000 ? 0 : 200;\nvar broken = new Dictionary<string, Func<int, int>>\n{\n    [\"A\"] = s => s > 1000 ? 0 : 200,\n    [\"B\"] = s => 200,\n    [\"C\"] = s => s >= 1000 ? 0 : 300\n};\nforeach (var (name, version) in broken.OrderBy(x => x.Key))\n{\n    bool caught = sums.Any(s => version(s) != correct(s));\n    Console.WriteLine($\"{name}: {(caught ? \"поймана\" : \"пропущена\")}\");\n}",
    "method": "Версию A ловит только граничное значение 1000. Приём с намеренной порчей кода называется мутационным тестированием: он проверяет сами тесты, тогда как покрытие показывает лишь, что строки выполнились.",
    "tests": [
     {
      "input": "500 2000",
      "expected": "A: пропущена\nB: поймана\nC: поймана"
     },
     {
      "input": "999 1000",
      "expected": "A: поймана\nB: поймана\nC: поймана"
     },
     {
      "input": "100",
      "expected": "A: пропущена\nB: пропущена\nC: поймана"
     }
    ]
   },
   {
    "q": "Напишите подделку хранилища и проверьте на ней сервис. Transfer(from, to, sum) в классе Bank переводит деньги: бросает InvalidOperationException с текстом «нет счёта», если какого-то счёта нет, и «мало денег», если не хватает. При ошибке остатки не меняются.\n\n\nВходные данные:\nВ первой строке счета вида имя:остаток через пробел. Дальше до конца ввода переводы: от кого, кому и сумма через пробел. Сумма больше нуля.\n\nВыходные данные:\nНа каждый перевод строка «ок» или текст ошибки. В конце остатки по алфавиту имён в виде имя:остаток через пробел.",
    "lang": "csharp",
    "starter": "var store = new FakeAccounts();\nforeach (var a in Console.ReadLine()!.Split(' '))\n{\n    var p = a.Split(':');\n    store.Save(p[0], int.Parse(p[1]));\n}\nvar bank = new Bank(store);\n// выполните переводы и выведите остатки\n\ninterface IAccounts\n{\n    int? Find(string name);\n    void Save(string name, int balance);\n}\n// напишите FakeAccounts и Bank",
    "solution": "var store = new FakeAccounts();\nforeach (var a in Console.ReadLine()!.Split(' '))\n{\n    var p = a.Split(':');\n    store.Save(p[0], int.Parse(p[1]));\n}\nvar bank = new Bank(store);\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var p = line.Split(' ');\n    try\n    {\n        bank.Transfer(p[0], p[1], int.Parse(p[2]));\n        Console.WriteLine(\"ок\");\n    }\n    catch (InvalidOperationException e)\n    {\n        Console.WriteLine(e.Message);\n    }\n}\nConsole.WriteLine(store.Dump());\n\ninterface IAccounts\n{\n    int? Find(string name);\n    void Save(string name, int balance);\n}\n\nclass FakeAccounts : IAccounts\n{\n    readonly Dictionary<string, int> data = new();\n    public int? Find(string name) => data.TryGetValue(name, out int v) ? v : null;\n    public void Save(string name, int balance) => data[name] = balance;\n    public string Dump() => string.Join(\" \", data.OrderBy(x => x.Key).Select(x => $\"{x.Key}:{x.Value}\"));\n}\n\nclass Bank(IAccounts accounts)\n{\n    public void Transfer(string from, string to, int sum)\n    {\n        if (accounts.Find(from) is not int a || accounts.Find(to) is null)\n            throw new InvalidOperationException(\"нет счёта\");\n        if (a < sum) throw new InvalidOperationException(\"мало денег\");\n        accounts.Save(from, a - sum);\n        accounts.Save(to, accounts.Find(to)!.Value + sum);\n    }\n}",
    "method": "Сначала все проверки, потом изменения: тогда при ошибке ничего не испортится. Остаток получателя читаем после списания, чтобы перевод самому себе не создал денег из воздуха. Подделка хранит данные в словаре, а сервис об этом не знает.",
    "tests": [
     {
      "input": "anna:100 bob:50\nanna bob 30\nanna bob 100\nanna eve 1",
      "expected": "ок\nмало денег\nнет счёта\nanna:70 bob:80"
     },
     {
      "input": "a:10\na a 5",
      "expected": "ок\na:10"
     },
     {
      "input": "x:5 y:0\nx y 5\ny x 2",
      "expected": "ок\nок\nx:2 y:3"
     }
    ]
   },
   {
    "q": "Разберите журнал запуска тестов и составьте отчёт. Тест, у которого в разных запусках были разные результаты, называется нестабильным.\n\n\nВходные данные:\nНесколько строк до конца ввода. Каждая: имя теста, результат (pass, fail или skip) и время в миллисекундах (целое) через пробел. Имя может встречаться несколько раз.\n\nВыходные данные:\nПервая строка: «пройдено a, упало b, пропущено c» — по всем строкам журнала. Вторая: «нестабильные: имена» через запятую и пробел по алфавиту, или слово «нет» вместо имён; нестабильным считайте тест, у которого есть и pass, и fail. Третья: «самый долгий: имя (t мс)», при равном времени — тот, что встретился раньше.",
    "lang": "csharp",
    "starter": "",
    "solution": "var runs = new List<(string Name, string Result, int Ms)>();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var p = line.Split(' ');\n    runs.Add((p[0], p[1], int.Parse(p[2])));\n}\nint Count(string result) => runs.Count(r => r.Result == result);\nConsole.WriteLine($\"пройдено {Count(\"pass\")}, упало {Count(\"fail\")}, пропущено {Count(\"skip\")}\");\nvar flaky = runs.GroupBy(r => r.Name)\n    .Where(g => g.Any(r => r.Result == \"pass\") && g.Any(r => r.Result == \"fail\"))\n    .Select(g => g.Key)\n    .Order()\n    .ToList();\nConsole.WriteLine(\"нестабильные: \" + (flaky.Count == 0 ? \"нет\" : string.Join(\", \", flaky)));\nvar slow = runs.MaxBy(r => r.Ms);\nConsole.WriteLine($\"самый долгий: {slow.Name} ({slow.Ms} мс)\");",
    "method": "Группируем запуски по имени и ищем группы, где есть и успех, и падение. MaxBy возвращает первый элемент с наибольшим значением. Нестабильные тесты нужно чинить сразу: иначе команда привыкает не верить красному цвету. Обычные причины — время, общие данные и порядок запуска.",
    "tests": [
     {
      "input": "Login pass 120\nPay fail 300\nLogin fail 90\nExport skip 0",
      "expected": "пройдено 1, упало 2, пропущено 1\nнестабильные: Login\nсамый долгий: Pay (300 мс)"
     },
     {
      "input": "A pass 5\nB pass 5",
      "expected": "пройдено 2, упало 0, пропущено 0\nнестабильные: нет\nсамый долгий: A (5 мс)"
     },
     {
      "input": "Z fail 1\nZ pass 2\nC pass 3\nC fail 1",
      "expected": "пройдено 2, упало 2, пропущено 0\nнестабильные: C, Z\nсамый долгий: C (3 мс)"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем Theory отличается от Fact в xUnit?",
    "o": [
     "Theory выполняется только на сервере",
     "Theory повторяет проверку для разных данных",
     "Theory не может упасть",
     "Theory проверяет только исключения"
    ],
    "a": 1,
    "e": "Данные приходят из InlineData или MemberData, каждая строка — отдельный тест."
   },
   {
    "q": "Что делают в части Act?",
    "o": [
     "Готовят данные",
     "Выполняют одно проверяемое действие",
     "Сравнивают результат с ожидаемым",
     "Закрывают ресурсы"
    ],
    "a": 1,
    "e": "Arrange готовит, Act выполняет, Assert проверяет."
   },
   {
    "q": "В каком порядке передают аргументы в Assert.Equal?",
    "o": [
     "Сначала полученное, затем ожидаемое",
     "Сначала ожидаемое, затем полученное",
     "Порядок задают атрибутом",
     "Сначала имя теста, затем результат"
    ],
    "a": 1,
    "e": "При неверном порядке тест работает, но сообщение об ошибке запутает."
   },
   {
    "q": "Почему в Assert.Throws передают лямбду?",
    "o": [
     "Чтобы исключение возникло внутри проверки",
     "Чтобы тест работал асинхронно",
     "Чтобы действие выполнилось дважды",
     "Так тест работает быстрее"
    ],
    "a": 0,
    "e": "Без лямбды исключение вылетит раньше, чем Throws начнёт работу."
   },
   {
    "q": "Чем мок отличается от заглушки?",
    "o": [
     "Мок работает с настоящей базой",
     "Заглушка всегда бросает исключение",
     "Заглушку создаёт только Moq",
     "Мок запоминает вызовы, чтобы их проверить"
    ],
    "a": 3,
    "e": "Заглушка лишь возвращает заданные ответы, а мок позволяет проверить сами обращения."
   },
   {
    "q": "Почему код с DateTime.Now внутри трудно проверить?",
    "o": [
     "Результат зависит от момента запуска",
     "DateTime.Now запрещён в тестах",
     "Он возвращает строку",
     "Он работает только в Release"
    ],
    "a": 0,
    "e": "Время передают снаружи, например через TimeProvider, а в тесте подставляют фиксированное."
   },
   {
    "q": "Покрытие строк равно 100%. Что это доказывает?",
    "o": [
     "В программе нет ошибок",
     "Все ветви проверены",
     "Каждая строка выполнилась хотя бы раз",
     "Все результаты сравнены с ожидаемыми"
    ],
    "a": 2,
    "e": "Строка могла выполниться без проверки результата, поэтому покрытие не гарантирует качества."
   },
   {
    "q": "Скидка действует от 1000. Какие суммы важнее всего проверить?",
    "o": [
     "1, 2 и 3",
     "999, 1000 и 1001",
     "5000, 6000 и 7000",
     "Только 1000000"
    ],
    "a": 1,
    "e": "Ошибки вроде > вместо >= видны только на границе."
   },
   {
    "q": "Что проверяет интеграционный тест?",
    "o": [
     "Один метод без зависимостей",
     "Оформление кода",
     "Совместную работу нескольких частей",
     "Скорость компиляции"
    ],
    "a": 2,
    "e": "Например, что запрос доходит до базы и возвращается правильный ответ."
   },
   {
    "q": "Вы нашли ошибку в рабочей программе. Что сделать первым делом?",
    "o": [
     "Написать тест, который её показывает",
     "Удалить старые тесты",
     "Увеличить покрытие до 100%",
     "Заменить все службы моками"
    ],
    "a": 0,
    "e": "Такой тест сначала падает, после исправления проходит и не даёт ошибке вернуться."
   }
  ]
 },
 {
  "id": "cs-6-3",
  "body": "## Что такое веб-API\nМобильное приложение показывает список книг. Сами книги лежат на сервере, и приложение просит их по сети. Программа на сервере, которая принимает такие просьбы и отвечает данными, называется **веб-API**. В мире .NET их пишут на **ASP.NET Core**.\n\nПриложение и сервер говорят на языке **HTTP**. Сначала идёт **запрос**:\n```text\nPOST /books?notify=true HTTP/1.1\nHost: example.com\nContent-Type: application/json\n\n{\"title\": \"Муму\", \"pages\": 48}\n```\nВ нём есть:\n- **метод** — что сделать: `GET` прочитать, `POST` создать, `PUT` заменить, `PATCH` изменить часть, `DELETE` удалить;\n- **путь** — с чем работаем: `/books`;\n- **строка запроса** (query) после знака `?` — уточнения: `notify=true`, несколько пар соединяют знаком `&`;\n- **заголовки** — сведения о запросе;\n- **тело** — сами данные, обычно в формате JSON.\n\nСервер присылает **ответ**: код состояния, заголовки и тело.\n\n> ASP.NET Core в приложении не установлен, поэтому его код дан как текст: запустите его у себя командой dotnet run. В задачах вы напишете на обычном C# то, что фреймворк делает внутри: разбор пути, проверку данных, цепочку обработчиков.\n\n## Minimal API\nСамый короткий способ создать API — **Minimal API**. Проект создаёт команда `dotnet new web -n Books` (почти пустой) или `dotnet new webapi -n Books` (с примером). Весь сервер помещается в `Program.cs`:\n```text\nvar builder = WebApplication.CreateBuilder(args);\n// здесь регистрируют службы: builder.Services.Add...\n\nvar app = builder.Build();\n// здесь описывают обработку запросов\n\napp.MapGet(\"/\", () => \"Привет, API!\");\n\napp.Run();\n```\nФайл делится на две половины. До `Build()` — настройка контейнера зависимостей, который вы уже знаете. После — что делать с запросами. `app.Run()` запускает сервер, и он работает, пока его не остановят. Адрес, например `http://localhost:5000`, появится в терминале.\n\nСтрока `MapGet(\"/\", ...)` создаёт **конечную точку** (endpoint): для метода GET и пути `/` выполнить лямбду. Для других методов есть `MapPost`, `MapPut`, `MapPatch`, `MapDelete`.\n\nСтроку сервер вернёт как текст, а объект сам превратит в JSON:\n```text\napp.MapGet(\"/book\", () => new Book(1, \"Муму\"));\n// {\"id\":1,\"title\":\"Муму\"}\n```\nСвойства `Id` и `Title` стали `id` и `title`: в вебе принято начинать имена с маленькой буквы.\n\nНужные службы просто указывают параметрами обработчика, контейнер их подставит:\n```text\nbuilder.Services.AddScoped<IBookRepository, SqlBooks>();\napp.MapGet(\"/books\", (IBookRepository books) => books.All());\n```\n\n## Маршруты и параметры\n**Маршрут** — шаблон пути. Часть в фигурных скобках — параметр:\n```text\napp.MapGet(\"/books/{id:int}\", (int id) => $\"книга {id}\");\n// GET /books/7    -> книга 7\n// GET /books/abc  -> 404\n```\n`:int` — **ограничение**: маршрут подходит, только если там целое число. Бывают и другие: `{id:guid}`, `{name:minlength(3)}`, `{page:int:min(1)}`. Необязательный параметр помечают знаком вопроса: `{lang?}`.\n\nОстальные простые параметры берутся из строки запроса:\n```text\napp.MapGet(\"/books\", (string? author, int page = 1, int size = 20) => ...);\n// GET /books?author=Чехов&page=2\n```\nЕсли `page` не передали, сработает значение по умолчанию. Если параметр не имеет ни знака `?`, ни значения по умолчанию, запрос без него получит ответ 400. То же будет, если вместо числа пришёл текст.\n\nОткуда берётся значение, можно указать явно: `[FromRoute]`, `[FromQuery]`, `[FromHeader]`, `[FromBody]`.\n\nОбщее начало пути выносят в группу:\n```text\nvar books = app.MapGroup(\"/books\");\nbooks.MapGet(\"/\", ...);        // /books\nbooks.MapGet(\"/{id:int}\", ...); // /books/5\n```\n\n> Пути называют существительными во множественном числе: /books, /books/5/reviews. Действие уже выражено методом, поэтому /getBooks и /deleteBook — плохие имена.\n\n## Тело запроса и JSON\nЕсли параметр обработчика — ваш класс или `record`, ASP.NET Core прочитает его из тела запроса:\n```text\napp.MapPost(\"/books\", (CreateBook input, IBookRepository books) =>\n{\n    var book = books.Add(input.Title, input.Pages);\n    return Results.Created($\"/books/{book.Id}\", book);\n});\n\nrecord CreateBook(string Title, int Pages);\n```\nВнутри работает знакомый `JsonSerializer` с настройками для веба. Их можно попробовать и здесь:\n```csharp\nusing System.Text.Json;\n\nvar web = new JsonSerializerOptions(JsonSerializerDefaults.Web);\nvar input = JsonSerializer.Deserialize<CreateBook>(\"{\\\"title\\\":\\\"Mumu\\\",\\\"PAGES\\\":48}\", web)!;\nConsole.WriteLine($\"{input.Title} {input.Pages}\");        // Mumu 48\nConsole.WriteLine(JsonSerializer.Serialize(input, web));  // {\"title\":\"Mumu\",\"pages\":48}\ntry\n{\n    JsonSerializer.Deserialize<CreateBook>(\"{\\\"title\\\":\", web);\n}\ncatch (JsonException)\n{\n    Console.WriteLine(\"неверный JSON\"); // неверный JSON\n}\n\nrecord CreateBook(string Title, int Pages);\n```\nПри чтении регистр имён не важен. Испорченный JSON сервер отклонит с кодом 400, обработчик даже не вызовется.\n\nДля входных данных заводят отдельный тип, а не берут класс из базы. Такой тип называют **DTO** (объект для передачи данных). Иначе клиент сможет прислать лишнее, например `\"isAdmin\": true`, и это попадёт в базу.\n\n## Коды ответов\nПо коду клиент понимает, что случилось. Первая цифра задаёт группу: 2 — успех, 3 — перенаправление, 4 — ошибка в запросе, 5 — ошибка сервера. Чаще всего нужны:\n- `200 OK` — готово, данные в теле;\n- `201 Created` — создано, в заголовке `Location` адрес нового объекта;\n- `204 No Content` — готово, тела нет, например после удаления;\n- `400 Bad Request` — данные неверны;\n- `401 Unauthorized` — неизвестно, кто вы; `403 Forbidden` — известно, но нельзя;\n- `404 Not Found` — такого нет; `405 Method Not Allowed` — путь есть, но метод не подходит;\n- `409 Conflict` — мешает текущее состояние, например такое имя уже занято;\n- `500 Internal Server Error` — ошибка в программе сервера.\n\nВ обработчике их создают методы `Results`:\n```text\napp.MapGet(\"/books/{id:int}\", (int id, IBookRepository books) =>\n    books.Find(id) is { } book ? Results.Ok(book) : Results.NotFound());\n\napp.MapDelete(\"/books/{id:int}\", (int id, IBookRepository books) =>\n    books.Remove(id) ? Results.NoContent() : Results.NotFound());\n```\nЕсть и `TypedResults` с теми же методами: он сохраняет точный тип ответа, это удобно для тестов и документации.\n\nНе отвечайте кодом 200 с текстом «ошибка» внутри: программы смотрят прежде всего на код. Для подробностей есть стандартный вид ответа — **ProblemDetails**: JSON с полями `title`, `status`, `detail`.\n\n## Middleware\nПрежде чем запрос попадёт в обработчик, он проходит через цепочку **middleware** — промежуточных слоёв. Каждый может сделать что-то до, передать запрос дальше и сделать что-то после:\n```text\napp.Use(async (context, next) =>\n{\n    var watch = Stopwatch.StartNew();\n    await next(context); // следующий слой\n    Console.WriteLine($\"{context.Request.Path}: {watch.ElapsedMilliseconds} мс\");\n});\n```\nСлой может и не вызвать `next`, тогда запрос дальше не пойдёт: так поступает проверка доступа. Вот как работает цепочка, на простых делегатах:\n```csharp\nFunc<string, string> handler = path => $\"ответ для {path}\";\nhandler = WithLog(handler);\nhandler = WithGuard(handler);\nConsole.WriteLine(handler(\"/books\"));\nConsole.WriteLine(handler(\"/admin\"));\n// вход /books\n// выход /books\n// ответ для /books\n// 403\n\nstatic Func<string, string> WithLog(Func<string, string> next) => path =>\n{\n    Console.WriteLine($\"вход {path}\");\n    string result = next(path);\n    Console.WriteLine($\"выход {path}\");\n    return result;\n};\nstatic Func<string, string> WithGuard(Func<string, string> next) =>\n    path => path == \"/admin\" ? \"403\" : next(path);\n```\nЭто знакомый вам декоратор. Запрос `/admin` остановила охрана, и журнал о нём не узнал.\n\n**Порядок важен.** Слои срабатывают в том порядке, в котором записаны. Обработчик ошибок ставят первым, чтобы он ловил исключения из всех остальных:\n```text\napp.UseExceptionHandler();\napp.UseHttpsRedirection();\napp.UseAuthentication(); // кто это\napp.UseAuthorization();  // что ему можно\napp.MapGet(\"/books\", ...);\n```\nЧтобы `UseExceptionHandler()` отвечал в виде ProblemDetails, в службы добавляют `builder.Services.AddProblemDetails()`. Подробности исключения клиенту не показывают: они помогают злоумышленнику. Их место в журнале.\n\n## Проверка данных\nНикогда не верьте данным от клиента. В .NET 10 Minimal API умеет проверять их сам по атрибутам:\n```text\nusing System.ComponentModel.DataAnnotations;\n\nbuilder.Services.AddValidation();\n\napp.MapPost(\"/books\", (CreateBook input) => ...);\n\npublic record CreateBook(\n    [Required, StringLength(100)] string Title,\n    [Range(1, 5000)] int Pages);\n```\nЕсли данные не подходят, клиент получит 400 и список ошибок по полям, а обработчик не запустится. Полезные атрибуты: `Required`, `StringLength`, `Range`, `EmailAddress`, `RegularExpression`.\n\nАтрибуты проверяют форму данных. Правила вроде «такая книга уже есть» требуют базы, их проверяют в коде и возвращают, например, `Results.Conflict()` или `Results.ValidationProblem(errors)`.\n\n## Контроллеры\nДо появления Minimal API все писали **контроллеры** — классы, где собраны связанные обработчики. В больших и старых проектах вы встретите именно их:\n```text\n// Program.cs: builder.Services.AddControllers(); ... app.MapControllers();\n\n[ApiController]\n[Route(\"api/[controller]\")]\npublic class BooksController(IBookRepository books) : ControllerBase\n{\n    [HttpGet(\"{id:int}\")]\n    public ActionResult<Book> Get(int id) =>\n        books.Find(id) is { } book ? book : NotFound();\n\n    [HttpPost]\n    public IActionResult Create(CreateBook input)\n    {\n        var book = books.Add(input.Title, input.Pages);\n        return CreatedAtAction(nameof(Get), new { id = book.Id }, book);\n    }\n}\n```\n`[controller]` заменяется именем класса без слова `Controller`, получается `api/Books`; регистр букв в пути не важен. `[ApiController]` включает автоматический ответ 400 при ошибках проверки. Методы находятся через рефлексию по атрибутам.\n\nЧто выбрать? Для новых проектов и небольших служб удобен Minimal API. Контроллеры хороши, если команда к ним привыкла или нужны их возможности, например фильтры и общие базовые классы. Обработчик в обоих случаях должен быть коротким: разобрал запрос, вызвал службу, вернул код.\n\n## OpenAPI\nКак другим узнать, что умеет ваш API? **OpenAPI** — стандартное описание путей, параметров и ответов в JSON. По нему строят страницу документации и создают код клиента.\n```text\n// dotnet package add Microsoft.AspNetCore.OpenApi\nbuilder.Services.AddOpenApi();\n\nif (app.Environment.IsDevelopment())\n    app.MapOpenApi(); // документ: /openapi/v1.json\n```\nПакет создаёт только документ. Страницу, где можно нажимать кнопки, добавляют отдельно: Scalar или Swagger UI. Описание дополняют методами `.WithName(\"GetBook\")`, `.WithSummary(\"Книга по номеру\")`, `.WithTags(\"Books\")`.\n\nПроверить запросы можно и без страницы: командой `curl http://localhost:5000/books` или файлом `.http`, который поддерживают Visual Studio, Rider и VS Code с расширением.\n\n## Типичные ошибки\n- Изменение данных по GET: браузер или кэш может повторить такой запрос сам.\n- Одна модель и для базы, и для клиента.\n- Обработчик ошибок стоит в конце цепочки и ничего не ловит.\n- Долгий синхронный запрос к базе: используйте `async`, тогда поток не ждёт зря.\n\n## Итоги\n- Запрос — метод, путь, строка запроса, заголовки, тело; ответ — код и данные.\n- `MapGet`, `MapPost` и другие связывают метод и путь с обработчиком.\n- Простые параметры берутся из пути и строки запроса, объекты — из тела.\n- Код ответа должен честно говорить о результате.\n- Middleware — цепочка слоёв, порядок важен.\n- `AddValidation` проверяет атрибуты, правила с базой проверяют в коде.\n- Контроллеры — классы с теми же обработчиками; OpenAPI описывает API для других.",
  "tasks": [
   {
    "q": "Выберите код ответа для каждой ситуации: read — данные найдены и прочитаны; created — создан новый объект; deleted — объект удалён, тела в ответе нет; invalid — данные неверны; anonymous — неизвестно, кто прислал запрос; forbidden — пользователь известен, но ему нельзя; missing — объект не найден; duplicate — такое имя уже занято; crash — ошибка в программе сервера.\n\n\nВходные данные:\nОдна строка: названия ситуаций через пробел (от 1 до 20).\n\nВыходные данные:\nДля каждой ситуации строка «код группа», где группа — «успех», «ошибка клиента» или «ошибка сервера».",
    "lang": "csharp",
    "starter": "foreach (var s in Console.ReadLine()!.Split(' '))\n{\n    int code = s switch\n    {\n        \"read\" => 200,\n        // остальные ситуации\n        _ => 500\n    };\n    // определите группу по первой цифре\n}",
    "solution": "foreach (var s in Console.ReadLine()!.Split(' '))\n{\n    int code = s switch\n    {\n        \"read\" => 200,\n        \"created\" => 201,\n        \"deleted\" => 204,\n        \"invalid\" => 400,\n        \"anonymous\" => 401,\n        \"forbidden\" => 403,\n        \"missing\" => 404,\n        \"duplicate\" => 409,\n        _ => 500\n    };\n    string group = (code / 100) switch\n    {\n        2 => \"успех\",\n        4 => \"ошибка клиента\",\n        _ => \"ошибка сервера\"\n    };\n    Console.WriteLine($\"{code} {group}\");\n}",
    "method": "Первую цифру даёт деление на 100. Не путайте 401 и 403: в первом случае нужно войти, во втором вход уже не поможет.",
    "tests": [
     {
      "input": "read missing crash",
      "expected": "200 успех\n404 ошибка клиента\n500 ошибка сервера"
     },
     {
      "input": "created deleted duplicate",
      "expected": "201 успех\n204 успех\n409 ошибка клиента"
     },
     {
      "input": "anonymous forbidden invalid",
      "expected": "401 ошибка клиента\n403 ошибка клиента\n400 ошибка клиента"
     }
    ]
   },
   {
    "q": "Разберите строку запроса для списка книг. Параметры: page — номер страницы, по умолчанию 1; size — размер страницы, по умолчанию 20; author — автор, может отсутствовать. Если page или size не целое число либо меньше 1, ответ 400. Если size больше 100, используйте 100.\n\n\nВходные данные:\nОдна строка: путь с параметрами, например /books?page=2&size=10. Части после знака ? может не быть.\n\nВыходные данные:\nСтрока «page=p size=s author=a», вместо отсутствующего автора знак минус, или строка «400 имя» — первый неверный параметр, page проверяется раньше size.",
    "lang": "csharp",
    "starter": "string url = Console.ReadLine()!;\nvar query = new Dictionary<string, string>();\nint mark = url.IndexOf('?');\nif (mark >= 0)\n{\n    // разделите часть после ? по знаку &\n}",
    "solution": "string url = Console.ReadLine()!;\nvar query = new Dictionary<string, string>();\nint mark = url.IndexOf('?');\nif (mark >= 0)\n    foreach (var pair in url[(mark + 1)..].Split('&'))\n    {\n        var kv = pair.Split('=', 2);\n        query[kv[0]] = kv.Length > 1 ? kv[1] : \"\";\n    }\n\nif (!TryRead(\"page\", 1, out int page)) Console.WriteLine(\"400 page\");\nelse if (!TryRead(\"size\", 20, out int size)) Console.WriteLine(\"400 size\");\nelse Console.WriteLine($\"page={page} size={Math.Min(size, 100)} author={query.GetValueOrDefault(\"author\", \"-\")}\");\n\nbool TryRead(string name, int byDefault, out int value)\n{\n    value = byDefault;\n    if (!query.TryGetValue(name, out var text)) return true;\n    return int.TryParse(text, out value) && value >= 1;\n}",
    "method": "Отсутствующий параметр — не ошибка, а неверный — ошибка: эти случаи нужно различать. Верхняя граница size защищает сервер: иначе один запрос с size=1000000 нагрузит базу.",
    "tests": [
     {
      "input": "/books?page=2&size=10",
      "expected": "page=2 size=10 author=-"
     },
     {
      "input": "/books?size=500&author=Chekhov",
      "expected": "page=1 size=100 author=Chekhov"
     },
     {
      "input": "/books?page=abc&size=0",
      "expected": "400 page"
     }
    ]
   },
   {
    "q": "Напишите программу Program.cs на Minimal API: GET /books/{id}, где id — целое число, возвращает строку «книга» и номер, а GET /health возвращает строку ok.\n\nЧто нужно написать:\nПолный текст Program.cs: создание builder и app, две конечные точки методом MapGet (в маршруте книги ограничение int), запуск приложения.",
    "lang": "text",
    "starter": "var builder = WebApplication.CreateBuilder(args);\n// создайте приложение, опишите маршруты и запустите",
    "solution": "var builder = WebApplication.CreateBuilder(args);\nvar app = builder.Build();\n\napp.MapGet(\"/health\", () => \"ok\");\napp.MapGet(\"/books/{id:int}\", (int id) => $\"книга {id}\");\n\napp.Run();",
    "method": "Маршруты описывают между Build и Run. Ограничение :int отвечает 404 на /books/abc, а параметр обработчика называется так же, как часть маршрута, поэтому значение подставится само.",
    "tests": [
     {
      "check": "/WebApplication\\.CreateBuilder\\(\\s*(args)?\\s*\\)/.test(code) && /\\.Build\\(\\)/.test(code) && /\\bapp\\.Run(Async)?\\(\\s*\\)\\s*;\\s*$/.test(code.trim())",
      "label": "Приложение создано и запущено последней командой"
     },
     {
      "check": "/\\.MapGet\\(\\s*\"\\/?health\\/?\"\\s*,\\s*(static\\s+)?\\(\\s*\\)\\s*=>\\s*(\\{\\s*return\\s+)?((Typed)?Results\\.(Ok|Text)\\(\\s*)?\"ok\"/.test(code.replace(/^\\s*\\/\\/.*$/gm, \"\"))",
      "label": "GET /health возвращает ok"
     },
     {
      "check": "(m => !!m && /книга/i.test(m[1]) && /\\bid\\b/.test(m[1]))(code.replace(/^\\s*\\/\\/.*$/gm, \"\").match(/\\.MapGet\\(\\s*\"\\/?books\\/\\{id:int(?::min\\(\\d+\\))?\\}\\/?\"\\s*,\\s*(?:static\\s+)?\\(\\s*(?:\\[FromRoute\\]\\s*)?int\\s+id\\s*\\)\\s*=>([^;]*;)/))",
      "label": "GET /books/{id:int} с параметром int id, который попадает в ответ"
     }
    ]
   },
   {
    "q": "Проверьте, подходит ли путь к шаблону маршрута, и достаньте параметры. Часть {имя} подходит к любому непустому значению, {имя:int} — только к целому числу. Остальные части должны совпадать без учёта регистра. Число частей должно быть одинаковым.\n\n\nВходные данные:\nВ первой строке шаблон, например /books/{id:int}/reviews. Дальше до конца ввода пути, по одному в строке, без строки запроса.\n\nВыходные данные:\nДля каждого пути: параметры в виде имя=значение через пробел, в порядке шаблона; «ок», если путь подошёл, но параметров нет; «404», если не подошёл.",
    "lang": "csharp",
    "starter": "var template = Console.ReadLine()!.Trim('/').Split('/');\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n    Console.WriteLine(Match(template, line.Trim('/').Split('/')));\n\nstatic string Match(string[] template, string[] path)\n{\n    return \"404\";\n}",
    "solution": "var template = Console.ReadLine()!.Trim('/').Split('/');\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n    Console.WriteLine(Match(template, line.Trim('/').Split('/')));\n\nstatic string Match(string[] template, string[] path)\n{\n    if (template.Length != path.Length) return \"404\";\n    var found = new List<string>();\n    for (int i = 0; i < template.Length; i++)\n    {\n        string t = template[i], value = path[i];\n        if (!t.StartsWith('{'))\n        {\n            if (!t.Equals(value, StringComparison.OrdinalIgnoreCase)) return \"404\";\n            continue;\n        }\n        var p = t.Trim('{', '}').Split(':');\n        if (value == \"\") return \"404\";\n        if (p.Length > 1 && p[1] == \"int\" && !int.TryParse(value, out _)) return \"404\";\n        found.Add($\"{p[0]}={value}\");\n    }\n    return found.Count == 0 ? \"ок\" : string.Join(\" \", found);\n}",
    "method": "Делим шаблон и путь на части и сравниваем попарно. Ограничение int решает, подходит ли маршрут, поэтому /books/abc даёт 404, а не 400. Сравнение с OrdinalIgnoreCase не зависит от регистра букв и языка системы.",
    "tests": [
     {
      "input": "/books/{id:int}\n/books/7\n/Books/8\n/books/abc\n/books",
      "expected": "id=7\nid=8\n404\n404"
     },
     {
      "input": "/users/{name}/orders/{id:int}\n/users/anna/orders/5\n/users/anna/orders/x",
      "expected": "name=anna id=5\n404"
     },
     {
      "input": "/health\n/health\n/healthy",
      "expected": "ок\n404"
     }
    ]
   },
   {
    "q": "Напишите обработчик POST /books. Тело — JSON с полями title (строка) и pages (целое число). Прочитайте его с настройками JsonSerializerDefaults.Web и ответьте созданной книгой с очередным номером, начиная с 1.\n\n\nВходные данные:\nНесколько строк до конца ввода, каждая — тело одного запроса. Строки латинскими буквами.\n\nВыходные данные:\nНа каждый запрос строка: «201 /books/номер JSON книги» с полями id, title, pages или «400», если JSON испорчен, имеет поле не того типа или title отсутствует либо пуст.",
    "lang": "csharp",
    "starter": "using System.Text.Json;\n\nvar web = new JsonSerializerOptions(JsonSerializerDefaults.Web);\nint nextId = 1;\nstring? body;\nwhile ((body = Console.ReadLine()) != null)\n{\n    // прочитайте CreateBook, проверьте, создайте Book\n}\n\nrecord CreateBook(string? Title, int Pages);\nrecord Book(int Id, string Title, int Pages);",
    "solution": "using System.Text.Json;\n\nvar web = new JsonSerializerOptions(JsonSerializerDefaults.Web);\nint nextId = 1;\nstring? body;\nwhile ((body = Console.ReadLine()) != null)\n{\n    try\n    {\n        var input = JsonSerializer.Deserialize<CreateBook>(body, web);\n        if (input == null || string.IsNullOrWhiteSpace(input.Title))\n        {\n            Console.WriteLine(\"400\");\n            continue;\n        }\n        var book = new Book(nextId++, input.Title, input.Pages);\n        Console.WriteLine($\"201 /books/{book.Id} {JsonSerializer.Serialize(book, web)}\");\n    }\n    catch (JsonException)\n    {\n        Console.WriteLine(\"400\");\n    }\n}\n\nrecord CreateBook(string? Title, int Pages);\nrecord Book(int Id, string Title, int Pages);",
    "method": "Для входа и для ответа разные типы: номер назначает сервер, клиент прислать его не может. JsonException возникает и при испорченном тексте, и при неподходящем типе поля. Лишние поля по умолчанию просто пропускаются.",
    "tests": [
     {
      "input": "{\"title\":\"Mumu\",\"pages\":48}\n{\"title\":\"Nose\",\"pages\":60,\"id\":99}",
      "expected": "201 /books/1 {\"id\":1,\"title\":\"Mumu\",\"pages\":48}\n201 /books/2 {\"id\":2,\"title\":\"Nose\",\"pages\":60}"
     },
     {
      "input": "{\"title\":\"A\",\"pages\":\"many\"}\n{\"title\":\n{\"TITLE\":\"B\"}",
      "expected": "400\n400\n201 /books/1 {\"id\":1,\"title\":\"B\",\"pages\":0}"
     },
     {
      "input": "{\"pages\":5}\n{\"title\":\" \",\"pages\":5}",
      "expected": "400\n400"
     }
    ]
   },
   {
    "q": "Проверьте данные регистрации и верните ошибки по полям. Правила: name — длина от 2 до 20; email — ровно один знак @, не первый и не последний; age — целое число от 14 до 120. Проверяются все поля сразу, а не до первой ошибки.\n\n\nВходные данные:\nТри строки: name, email и age. Строки могут быть пустыми.\n\nВыходные данные:\nЕсли всё верно, строка «200». Иначе строка «400», затем по строке на каждую ошибку в порядке name, email, age: «name: длина от 2 до 20», «email: неверный адрес», «age: число от 14 до 120».",
    "lang": "csharp",
    "starter": "",
    "solution": "string name = Console.ReadLine() ?? \"\";\nstring email = Console.ReadLine() ?? \"\";\nstring ageText = Console.ReadLine() ?? \"\";\n\nvar errors = new List<string>();\nif (name.Length is < 2 or > 20) errors.Add(\"name: длина от 2 до 20\");\nint at = email.IndexOf('@');\nif (at <= 0 || at == email.Length - 1 || email.LastIndexOf('@') != at)\n    errors.Add(\"email: неверный адрес\");\nif (!int.TryParse(ageText, out int age) || age is < 14 or > 120)\n    errors.Add(\"age: число от 14 до 120\");\n\nConsole.WriteLine(errors.Count == 0 ? \"200\" : \"400\");\nforeach (var e in errors) Console.WriteLine(e);",
    "method": "Список ошибок удобнее исключения: человек исправит все поля за один раз. IndexOf вернёт -1, если знака нет, и 0, если он первый; оба случая ловит условие at <= 0. Полностью проверить адрес можно только письмом.",
    "tests": [
     {
      "input": "Anna\nanna@mail.tj\n20",
      "expected": "200"
     },
     {
      "input": "A\nmail.tj\nabc",
      "expected": "400\nname: длина от 2 до 20\nemail: неверный адрес\nage: число от 14 до 120"
     },
     {
      "input": "Bob\nbob@\n121",
      "expected": "400\nemail: неверный адрес\nage: число от 14 до 120"
     }
    ]
   },
   {
    "q": "Соберите цепочку middleware. Слои: log печатает «вход путь» до следующего слоя и «выход код» после него; auth отвечает 401, если путь начинается с /admin, и не вызывает следующий слой; errors ловит исключение из следующих слоёв и отвечает 500. Конечный обработчик отвечает 200, для пути /crash бросает исключение InvalidOperationException, для остальных путей, которые начинаются с /no, отвечает 404.\n\n\nВходные данные:\nВ первой строке слои через пробел в порядке от внешнего к внутреннему (каждый не больше одного раза, errors есть всегда). Дальше до конца ввода пути запросов.\n\nВыходные данные:\nСтроки слоя log, а после обработки каждого запроса строка «ответ код».",
    "lang": "csharp",
    "starter": "var names = Console.ReadLine()!.Split(' ');\nFunc<string, int> app = Handler;\nforeach (var name in names.Reverse())\n    app = Wrap(name, app);\n// обработайте запросы\n\nstatic int Handler(string path)\n{\n    if (path == \"/crash\") throw new InvalidOperationException(\"сбой\");\n    return path.StartsWith(\"/no\") ? 404 : 200;\n}\n\nstatic Func<string, int> Wrap(string name, Func<string, int> next)\n{\n    return next;\n}",
    "solution": "var names = Console.ReadLine()!.Split(' ');\nFunc<string, int> app = Handler;\nforeach (var name in names.Reverse())\n    app = Wrap(name, app);\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n    Console.WriteLine($\"ответ {app(line)}\");\n\nstatic int Handler(string path)\n{\n    if (path == \"/crash\") throw new InvalidOperationException(\"сбой\");\n    return path.StartsWith(\"/no\") ? 404 : 200;\n}\n\nstatic Func<string, int> Wrap(string name, Func<string, int> next) => name switch\n{\n    \"log\" => path =>\n    {\n        Console.WriteLine($\"вход {path}\");\n        int code = next(path);\n        Console.WriteLine($\"выход {code}\");\n        return code;\n    },\n    \"auth\" => path => path.StartsWith(\"/admin\") ? 401 : next(path),\n    \"errors\" => path =>\n    {\n        try { return next(path); }\n        catch (InvalidOperationException) { return 500; }\n    },\n    _ => next\n};",
    "method": "Собираем цепочку с конца, поэтому первый слой оказывается снаружи. Сравните первые два примера: если log стоит внутри errors, исключение пролетает сквозь него, и строки «выход» нет. Чтобы журнал видел код 500, он должен быть снаружи обработчика ошибок.",
    "tests": [
     {
      "input": "log errors auth\n/books\n/crash",
      "expected": "вход /books\nвыход 200\nответ 200\nвход /crash\nвыход 500\nответ 500"
     },
     {
      "input": "errors log\n/crash",
      "expected": "вход /crash\nответ 500"
     },
     {
      "input": "errors auth log\n/admin/users\n/none",
      "expected": "ответ 401\nвход /none\nвыход 404\nответ 404"
     }
    ]
   },
   {
    "q": "Отличите 404 от 405. Если путь известен, но метод для него не описан, ответ 405 и список разрешённых методов. Если путь неизвестен, ответ 404.\n\n\nВходные данные:\nВ первой строке количество конечных точек n (от 1 до 50). Дальше n строк: метод и путь через пробел, без параметров в пути. Затем до конца ввода запросы в таком же виде.\n\nВыходные данные:\nДля каждого запроса «200», «404» или «405 методы» — методы через запятую и пробел по алфавиту.",
    "lang": "csharp",
    "starter": "",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nvar routes = new Dictionary<string, SortedSet<string>>();\nfor (int i = 0; i < n; i++)\n{\n    var p = Console.ReadLine()!.Split(' ');\n    if (!routes.ContainsKey(p[1])) routes[p[1]] = new SortedSet<string>();\n    routes[p[1]].Add(p[0]);\n}\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var p = line.Split(' ');\n    if (!routes.TryGetValue(p[1], out var methods)) Console.WriteLine(\"404\");\n    else if (methods.Contains(p[0])) Console.WriteLine(\"200\");\n    else Console.WriteLine($\"405 {string.Join(\", \", methods)}\");\n}",
    "method": "Словарь по пути хранит множество его методов. SortedSet — это HashSet, который держит элементы по порядку, поэтому сортировать отдельно не нужно. Настоящий сервер передаёт разрешённые методы в заголовке Allow.",
    "tests": [
     {
      "input": "3\nGET /books\nPOST /books\nGET /health\nGET /books\nDELETE /books\nGET /users",
      "expected": "200\n405 GET, POST\n404"
     },
     {
      "input": "1\nPOST /login\nGET /login\nPOST /login",
      "expected": "405 POST\n200"
     },
     {
      "input": "2\nPUT /a\nDELETE /a\nPOST /a\nPOST /b",
      "expected": "405 DELETE, PUT\n404"
     }
    ]
   },
   {
    "q": "Постройте таблицу маршрутов контроллера через рефлексию. Имя класса без слова Controller заменяет часть [controller] в шаблоне класса и пишется маленькими буквами. К нему через косую черту добавляется шаблон метода, если он есть. В программе два контроллера: BooksController (шаблон api/[controller]: List — GET, Get — GET {id:int}, Create — POST) и HealthController (шаблон [controller]: Check — GET).\n\n\nВходные данные:\nОдна строка: слово all или метод HTTP (GET, POST), по которому нужно отобрать маршруты.\n\nВыходные данные:\nСтроки вида «метод /путь -> Класс.Метод», отсортированные по пути, при равном пути — по методу HTTP. Если подходящих нет, слово «пусто».",
    "lang": "csharp",
    "starter": "using System.Reflection;\n\nstring filter = Console.ReadLine()!;\n// найдите классы с RouteAttribute и методы с HttpAttribute\n\n[AttributeUsage(AttributeTargets.Class)]\nclass RouteAttribute(string template) : Attribute { public string Template => template; }\n\n[AttributeUsage(AttributeTargets.Method)]\nclass HttpAttribute(string method, string template = \"\") : Attribute\n{\n    public string Method => method;\n    public string Template => template;\n}\n\n[Route(\"api/[controller]\")]\nclass BooksController\n{\n    [Http(\"GET\")] public void List() { }\n    [Http(\"GET\", \"{id:int}\")] public void Get(int id) { }\n    [Http(\"POST\")] public void Create() { }\n}\n\n[Route(\"[controller]\")]\nclass HealthController\n{\n    [Http(\"GET\")] public void Check() { }\n}",
    "solution": "using System.Reflection;\n\nstring filter = Console.ReadLine()!;\nvar rows =\n    from type in Assembly.GetExecutingAssembly().GetTypes()\n    let route = type.GetCustomAttribute<RouteAttribute>()\n    where route != null\n    from m in type.GetMethods()\n    let http = m.GetCustomAttribute<HttpAttribute>()\n    where http != null && (filter == \"all\" || http.Method == filter)\n    let start = \"/\" + route.Template.Replace(\"[controller]\", type.Name.Replace(\"Controller\", \"\").ToLower())\n    let path = http.Template == \"\" ? start : $\"{start}/{http.Template}\"\n    select (http.Method, Path: path, Target: $\"{type.Name}.{m.Name}\");\nvar list = rows\n    .OrderBy(r => r.Path, StringComparer.Ordinal)\n    .ThenBy(r => r.Method, StringComparer.Ordinal)\n    .ToList();\nif (list.Count == 0) Console.WriteLine(\"пусто\");\nforeach (var r in list) Console.WriteLine($\"{r.Method} {r.Path} -> {r.Target}\");\n\n[AttributeUsage(AttributeTargets.Class)]\nclass RouteAttribute(string template) : Attribute { public string Template => template; }\n\n[AttributeUsage(AttributeTargets.Method)]\nclass HttpAttribute(string method, string template = \"\") : Attribute\n{\n    public string Method => method;\n    public string Template => template;\n}\n\n[Route(\"api/[controller]\")]\nclass BooksController\n{\n    [Http(\"GET\")] public void List() { }\n    [Http(\"GET\", \"{id:int}\")] public void Get(int id) { }\n    [Http(\"POST\")] public void Create() { }\n}\n\n[Route(\"[controller]\")]\nclass HealthController\n{\n    [Http(\"GET\")] public void Check() { }\n}",
    "method": "Атрибуты хранят шаблоны, рефлексия собирает их в таблицу один раз при запуске: примерно так работает MapControllers. Слово let в запросе LINQ даёт имя промежуточному значению, чтобы не вычислять его дважды.",
    "tests": [
     {
      "input": "all",
      "expected": "GET /api/books -> BooksController.List\nPOST /api/books -> BooksController.Create\nGET /api/books/{id:int} -> BooksController.Get\nGET /health -> HealthController.Check"
     },
     {
      "input": "POST",
      "expected": "POST /api/books -> BooksController.Create"
     },
     {
      "input": "DELETE",
      "expected": "пусто"
     }
    ]
   },
   {
    "q": "Соберите маленький API списка дел. Запросы: GET /todos — все дела; GET /todos/N — одно дело; POST /todos текст — создать; PUT /todos/N done — отметить выполненным; DELETE /todos/N — удалить. Номера выдаются по порядку с 1 и не используются повторно. Текст от 1 до 30 символов. Дело с таким же текстом (среди существующих) создать нельзя: ответ 409.\n\n\nВходные данные:\nНесколько строк до конца ввода, каждая — один запрос. Часть N — всегда целое число. Текст дела может содержать пробелы. Метод и путь всегда из списка выше.\n\nВыходные данные:\nНа каждый запрос строка: код и, если есть данные, пробел и данные. Дело печатается как «N [ ] текст» или «N [x] текст», список — через точку с запятой и пробел, пустой список — «200 пусто». Создание — 201 и дело, изменение — 200 и дело, удаление — 204, нет дела — 404, неверный текст — 400.",
    "lang": "csharp",
    "starter": "var api = new TodoApi();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var p = line.Split(' ', 3);\n    string body = p.Length > 2 ? p[2] : \"\";\n    var path = p[1].Trim('/').Split('/');\n    int? id = path.Length > 1 ? int.Parse(path[1]) : null;\n    Console.WriteLine(api.Handle(p[0], id, body));\n}\n\nclass TodoApi\n{\n    public string Handle(string method, int? id, string body)\n    {\n        return \"500\";\n    }\n}",
    "solution": "var api = new TodoApi();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    var p = line.Split(' ', 3);\n    string body = p.Length > 2 ? p[2] : \"\";\n    var path = p[1].Trim('/').Split('/');\n    int? id = path.Length > 1 ? int.Parse(path[1]) : null;\n    Console.WriteLine(api.Handle(p[0], id, body));\n}\n\nrecord Todo(int Id, string Text, bool Done)\n{\n    public override string ToString() => $\"{Id} [{(Done ? \"x\" : \" \")}] {Text}\";\n}\n\nclass TodoApi\n{\n    readonly SortedDictionary<int, Todo> data = new();\n    int nextId = 1;\n\n    public string Handle(string method, int? id, string body) => (method, id) switch\n    {\n        (\"GET\", null) => data.Count == 0 ? \"200 пусто\" : $\"200 {string.Join(\"; \", data.Values)}\",\n        (\"POST\", null) => Create(body),\n        (_, int n) when !data.ContainsKey(n) => \"404\",\n        (\"GET\", int n) => $\"200 {data[n]}\",\n        (\"PUT\", int n) => Complete(n),\n        (\"DELETE\", int n) => Delete(n),\n        _ => \"405\"\n    };\n\n    string Create(string text)\n    {\n        if (text.Length is < 1 or > 30) return \"400\";\n        if (data.Values.Any(t => t.Text == text)) return \"409\";\n        var todo = new Todo(nextId++, text, false);\n        data[todo.Id] = todo;\n        return $\"201 {todo}\";\n    }\n\n    string Complete(int id)\n    {\n        data[id] = data[id] with { Done = true };\n        return $\"200 {data[id]}\";\n    }\n\n    string Delete(int id)\n    {\n        data.Remove(id);\n        return \"204\";\n    }\n}",
    "method": "Образец по паре (метод, номер) работает как таблица маршрутов, а проверка на существование записана один раз для всех действий с номером. SortedDictionary — словарь, который перебирается по возрастанию ключей. Счётчик nextId отдельный, поэтому номер удалённого дела не достанется новому.",
    "tests": [
     {
      "input": "GET /todos\nPOST /todos купить чай\nPOST /todos купить чай\nPUT /todos/1 done\nGET /todos",
      "expected": "200 пусто\n201 1 [ ] купить чай\n409\n200 1 [x] купить чай\n200 1 [x] купить чай"
     },
     {
      "input": "POST /todos a\nDELETE /todos/1\nGET /todos/1\nPOST /todos a\nGET /todos/2",
      "expected": "201 1 [ ] a\n204\n404\n201 2 [ ] a\n200 2 [ ] a"
     },
     {
      "input": "POST /todos\nPUT /todos/5 done\nPOST /todos b\nPOST /todos c\nGET /todos",
      "expected": "400\n404\n201 1 [ ] b\n201 2 [ ] c\n200 1 [ ] b; 2 [ ] c"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что делает строка app.MapGet(\"/books\", ...)?",
    "o": [
     "Загружает файл books с диска",
     "Связывает GET-запрос на /books с обработчиком",
     "Отправляет запрос на другой сервер",
     "Создаёт таблицу books в базе"
    ],
    "a": 1,
    "e": "Метод создаёт конечную точку: для этого метода и пути выполнится указанная лямбда."
   },
   {
    "q": "Маршрут /books/{id:int}, запрос GET /books/abc. Какой будет ответ?",
    "o": [
     "200 с пустым телом",
     "400",
     "404",
     "500"
    ],
    "a": 2,
    "e": "Ограничение int не выполнено, значит, маршрут не подошёл и обработчик не найден."
   },
   {
    "q": "Откуда Minimal API возьмёт параметр int page, которого нет в шаблоне пути?",
    "o": [
     "Из тела запроса",
     "Из файла appsettings.json",
     "Из заголовка Host",
     "Из строки запроса после знака ?"
    ],
    "a": 3,
    "e": "Простые типы вне маршрута читаются из query, а классы и record — из тела."
   },
   {
    "q": "Какой код вернуть после успешного создания объекта?",
    "o": [
     "200",
     "201",
     "204",
     "302"
    ],
    "a": 1,
    "e": "Вместе с кодом 201 Created передают адрес нового объекта в заголовке Location."
   },
   {
    "q": "Чем 401 отличается от 403?",
    "o": [
     "401 — ошибка сервера, 403 — ошибка клиента",
     "401 — нет страницы, 403 — нет сервера",
     "401 — пользователь неизвестен, 403 — известен, но не имеет права",
     "Ничем, коды взаимозаменяемы"
    ],
    "a": 2,
    "e": "При 401 поможет вход в систему, при 403 нужны другие права."
   },
   {
    "q": "Что будет, если middleware не вызовет next?",
    "o": [
     "Сервер остановится",
     "Запрос повторится",
     "Следующие слои и обработчик не выполнятся",
     "Клиент всегда получит код 200"
    ],
    "a": 2,
    "e": "Так останавливают запрос, например, при проверке доступа."
   },
   {
    "q": "Где в цепочке ставят обработчик исключений?",
    "o": [
     "В конце, после всех маршрутов",
     "В начале, чтобы он охватывал остальные слои",
     "Внутри каждого обработчика",
     "Порядок не имеет значения"
    ],
    "a": 1,
    "e": "Слой ловит только то, что произошло в слоях после него."
   },
   {
    "q": "Зачем для входных данных заводят отдельный тип, а не класс из базы?",
    "o": [
     "Так JSON занимает меньше места",
     "Иначе программа не соберётся",
     "Чтобы клиент не мог изменить лишние поля",
     "Чтобы не писать конструктор"
    ],
    "a": 2,
    "e": "Если принять класс из базы, в нём могут прийти поля вроде isAdmin."
   },
   {
    "q": "Что включает builder.Services.AddValidation() в .NET 10?",
    "o": [
     "Проверку паролей пользователей",
     "Проверку синтаксиса C#",
     "Проверку подключения к базе",
     "Проверку данных запроса по атрибутам в Minimal API"
    ],
    "a": 3,
    "e": "При ошибке клиент получит 400 со списком ошибок, а обработчик не запустится."
   },
   {
    "q": "Что такое OpenAPI-документ?",
    "o": [
     "Лицензия на использование API",
     "Описание путей, параметров и ответов API",
     "Журнал всех запросов к серверу",
     "Страница входа в систему"
    ],
    "a": 1,
    "e": "По нему строят документацию и создают код клиентов. В .NET 10 его отдаёт MapOpenApi."
   }
  ]
 },
 {
  "id": "cs-6-4",
  "body": "## От рабочего API к готовому сервису\nВ прошлом уроке вы написали веб-API: маршруты, тело запроса, коды ответов. Но такой сервис открыт всем подряд, не выдержит наплыва запросов и не умеет сообщить, что ему плохо. Этот урок о том, что отделяет учебный API от настоящего.\n\nASP.NET Core в приложении курса нет, поэтому фрагменты сервера показаны как текст. Логику, которая работает внутри, мы соберём в маленьких консольных программах: их можно запускать.\n\nСначала два похожих слова:\n- **аутентификация** отвечает на вопрос «кто вы?»;\n- **авторизация** отвечает на вопрос «что вам можно?».\n\nЕсли сервер не понял, кто пришёл, он отвечает 401. Если понял, но доступа нет — 403.\n\n## JWT\nHTTP не помнит прошлых запросов. Поэтому после входа сервер выдаёт клиенту **токен** — строку, которую клиент прикладывает к каждому запросу в заголовке `Authorization: Bearer <токен>`. Самый распространённый формат — **JWT** (JSON Web Token).\n\nJWT состоит из трёх частей через точку: `заголовок.данные.подпись`. Первые две части — обычный JSON, записанный в кодировке Base64Url (буквы, цифры, `-` и `_`, безопасные для адресов). Данные внутри называют **утверждениями** (claims): `sub` — кто это, `role` — роль, `exp` — когда токен перестанет действовать, в секундах от 1 января 1970 года.\n\nПрочитаем среднюю часть. Класс `Base64Url` переводит такую строку в байты:\n```csharp\nusing System.Buffers.Text;\nusing System.Text;\n\nstring part = Base64Url.EncodeToString(Encoding.UTF8.GetBytes(\"{\\\"sub\\\":\\\"anna\\\"}\"));\nConsole.WriteLine(part); // eyJzdWIiOiJhbm5hIn0\nbyte[] bytes = Base64Url.DecodeFromChars(part);\nConsole.WriteLine(Encoding.UTF8.GetString(bytes)); // {\"sub\":\"anna\"}\n```\nОбратите внимание: ключ для чтения не понадобился. **JWT не зашифрован**, его содержимое видит любой. Пароли и номера карт туда не кладут.\n\n### Подпись\nЧто мешает исправить `\"role\":\"user\"` на `\"role\":\"admin\"`? Третья часть. Сервер вычисляет подпись от первых двух частей с секретным ключом. Изменился хотя бы один знак — подпись другая, а без ключа правильную не посчитать. Для алгоритма HS256 это функция HMAC-SHA256:\n```csharp\nusing System.Buffers.Text;\nusing System.Security.Cryptography;\nusing System.Text;\n\nbyte[] key = Encoding.UTF8.GetBytes(\"offline-course-demo-key-32-bytes!\");\nstring Sign(string data) =>\n    Base64Url.EncodeToString(HMACSHA256.HashData(key, Encoding.UTF8.GetBytes(data)));\n\nstring good = Sign(\"header.user\");\nConsole.WriteLine(good.Length);                   // 43\nConsole.WriteLine(good == Sign(\"header.user\"));   // True\nConsole.WriteLine(good == Sign(\"header.admin\"));  // False\n```\nВ настоящем коде подписи сравнивают методом `CryptographicOperations.FixedTimeEquals(a, b)`. Он всегда работает одинаковое время, поэтому злоумышленник не угадает подпись по скорости ответа.\n\nСамому проверять токены в рабочем проекте не нужно, это делает готовый пакет:\n```text\nbuilder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)\n    .AddJwtBearer(o => o.TokenValidationParameters = new TokenValidationParameters\n    {\n        ValidIssuer = \"https://auth.example.com\",   // кто выдал\n        ValidAudience = \"orders-api\",               // для кого\n        IssuerSigningKey = new SymmetricSecurityKey(keyBytes)\n    });\nbuilder.Services.AddAuthorization();\n\napp.UseAuthentication();   // сначала узнаём, кто пришёл\napp.UseAuthorization();    // потом решаем, можно ли\napp.MapGet(\"/me\", (ClaimsPrincipal user) => user.Identity!.Name).RequireAuthorization();\n```\nПрактические правила:\n- ключ хранят в секретах или переменных среды, а не в коде;\n- токен живёт недолго, минуты, а для продления выдают отдельный refresh-токен;\n- отозвать JWT до срока трудно, в этом его слабость.\n\n> Пароли в базе хранят только в виде медленного хеша с солью. В .NET для этого есть PasswordHasher из ASP.NET Core Identity и Rfc2898DeriveBytes.Pbkdf2.\n\n## Роли и политики\n**Роль** — простая метка: admin, manager, user. Проверка по роли:\n```text\napp.MapDelete(\"/orders/{id}\", Delete).RequireAuthorization(p => p.RequireRole(\"admin\"));\n```\nСо временем правила усложняются: «менеджер отдела продаж со стажем от года». Тогда удобнее **политика** — правило с именем. Его описывают один раз, а на маршрутах указывают только имя:\n```text\nbuilder.Services.AddAuthorizationBuilder()\n    .AddPolicy(\"CanRefund\", p => p.RequireRole(\"manager\").RequireClaim(\"department\", \"sales\"));\n\napp.MapPost(\"/refunds\", Refund).RequireAuthorization(\"CanRefund\");\n```\nПо сути политика — это функция от утверждений пользователя:\n```csharp\nvar policies = new Dictionary<string, Func<Dictionary<string, string>, bool>>\n{\n    [\"CanRefund\"] = c => c.GetValueOrDefault(\"role\") == \"manager\"\n                      && c.GetValueOrDefault(\"department\") == \"sales\",\n};\nvar user = new Dictionary<string, string> { [\"role\"] = \"manager\", [\"department\"] = \"hr\" };\nConsole.WriteLine(policies[\"CanRefund\"](user)); // False\n```\nРоли мало: пользователь с правильной ролью может подставить в адрес чужой номер заказа. Поэтому всегда проверяйте и **владельца** записи.\n\n## CORS\nБраузер защищает людей: страница с адреса `https://shop.com` не может прочитать ответ сервера `https://api.com`, пока тот не разрешит. Разрешение называется **CORS**. Источник (origin) — это схема, имя и порт вместе: `http://localhost:3000` и `http://localhost:5000` — разные источники.\n```text\nbuilder.Services.AddCors(o => o.AddPolicy(\"web\", p => p\n    .WithOrigins(\"https://shop.com\")   // без косой черты в конце\n    .WithMethods(\"GET\", \"POST\")\n    .AllowAnyHeader()));\napp.UseCors(\"web\");                    // до UseAuthentication\n```\nПеред «непростым» запросом (например, с методом DELETE или с JSON) браузер сам шлёт пробный запрос `OPTIONS`. Он называется preflight.\n\n> CORS не защищает сервер. Программа, curl и Postman это правило не соблюдают, его выполняет только браузер. Доступ всё равно проверяет авторизация.\n\n## Кэширование\nЕсли список городов меняется раз в месяц, незачем каждый раз читать его из базы. **Кэш** хранит готовый ответ рядом и отдаёт быстро. Главный вопрос кэша — когда ответ устарел. Простейшее решение — срок жизни (TTL):\n```csharp\nvar cache = new Dictionary<string, (string Value, int Expires)>();\nstring Get(string key, int now)\n{\n    if (cache.TryGetValue(key, out var e) && now < e.Expires) return \"из кэша\";\n    cache[key] = (\"данные\", now + 60); // храним 60 секунд\n    return \"из базы\";\n}\nConsole.WriteLine(Get(\"cities\", 0));   // из базы\nConsole.WriteLine(Get(\"cities\", 59));  // из кэша\nConsole.WriteLine(Get(\"cities\", 60));  // из базы\n```\nВ ASP.NET Core есть готовые варианты:\n- `IMemoryCache` — в памяти одного сервера;\n- `IDistributedCache` — общий, обычно в Redis, когда серверов несколько;\n- `HybridCache` — оба уровня сразу и защита от «лавины», когда сотня запросов одновременно бежит за одним значением;\n- Output Cache — хранит ответ целиком: `app.MapGet(\"/cities\", ...).CacheOutput(p => p.Expire(TimeSpan.FromMinutes(5)))`.\n\nНикогда не кладите личные данные под общий ключ: включите в него номер пользователя.\n\n## Ограничение запросов\nОдин клиент с ошибочным циклом может занять весь сервер. **Ограничитель** (rate limiter) считает запросы и отвечает 429 Too Many Requests, если их слишком много.\n\nОсновные способы:\n- фиксированное окно: не больше N за минуту, затем счётчик обнуляется;\n- скользящее окно: то же, но без скачка на границе минут;\n- ведро жетонов: жетоны капают с постоянной скоростью, запрос забирает один, накопленный запас позволяет короткий всплеск;\n- ограничение одновременных запросов.\n\n```text\nbuilder.Services.AddRateLimiter(o =>\n{\n    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests; // по умолчанию 503\n    o.AddFixedWindowLimiter(\"api\", w => { w.PermitLimit = 100; w.Window = TimeSpan.FromMinutes(1); });\n});\napp.UseRateLimiter();\napp.MapGet(\"/search\", Search).RequireRateLimiting(\"api\");\n```\nТакой именованный счётчик общий для всех. Чтобы считать каждого клиента отдельно, правило разбивают по ключу: имени пользователя или адресу. Модель ведра:\n```csharp\ndouble tokens = 2; // запас\nint last = 0;\nbool Allow(int now)\n{\n    tokens = Math.Min(2, tokens + (now - last) * 0.5); // полжетона в секунду\n    last = now;\n    if (tokens < 1) return false;\n    tokens--;\n    return true;\n}\nConsole.WriteLine($\"{Allow(0)} {Allow(0)} {Allow(0)} {Allow(2)}\"); // True True False True\n```\n\n## Фоновые службы\nОтправка письма занимает секунды. Незачем заставлять человека ждать: кладём задание в очередь, сразу отвечаем 202 Accepted, а письмо отправит **фоновая служба**. Это класс-наследник `BackgroundService`, его регистрируют через `AddHostedService`.\n```text\nclass MailWorker(Channel<Mail> queue, ILogger<MailWorker> log) : BackgroundService\n{\n    protected override async Task ExecuteAsync(CancellationToken stop)\n    {\n        await foreach (var mail in queue.Reader.ReadAllAsync(stop))\n        {\n            try { await SendAsync(mail, stop); }\n            catch (Exception e) when (e is not OperationCanceledException)\n            { log.LogError(e, \"Письмо не отправлено\"); }\n        }\n    }\n}\n```\nНеобработанное исключение в `ExecuteAsync` по умолчанию останавливает всё приложение, поэтому ошибка одного письма ловится внутри цикла. Служба живёт как Singleton: нужный ей `DbContext` получают через `IServiceScopeFactory`, создавая область на каждое задание. И помните: очередь в памяти пропадёт при перезапуске, важные задания хранят в базе или брокере сообщений.\n\n## Health checks\nСистема запуска (Kubernetes, балансировщик) должна знать, жив ли сервис. Для этого открывают адреса проверки:\n```text\nbuilder.Services.AddHealthChecks()\n    .AddCheck(\"self\", () => HealthCheckResult.Healthy())\n    .AddDbContextCheck<ShopDb>(tags: [\"ready\"]);\n\napp.MapHealthChecks(\"/live\", new() { Predicate = c => !c.Tags.Contains(\"ready\") });\napp.MapHealthChecks(\"/ready\", new() { Predicate = c => c.Tags.Contains(\"ready\") });\n```\n- **liveness**: процесс не завис? Если нет ответа, его перезапускают;\n- **readiness**: готов ли принимать запросы? Если нет, на него временно не шлют трафик.\n\nНе проверяйте базу в liveness: при её сбое система начнёт бессмысленно перезапускать здоровые серверы. Состояний три: `Healthy` и `Degraded` дают код 200, `Unhealthy` — 503. Общий итог равен худшему из результатов.\n\n## Docker\nDocker упаковывает сервис со всем нужным в **образ**, который одинаково работает везде. Для .NET образ собирают в два этапа: большой образ с SDK компилирует, маленький только запускает.\n```text\nFROM mcr.microsoft.com/dotnet/sdk:10.0 AS build\nWORKDIR /src\nCOPY *.csproj .\nRUN dotnet restore\nCOPY . .\nRUN dotnet publish -c Release -o /app\n\nFROM mcr.microsoft.com/dotnet/aspnet:10.0\nWORKDIR /app\nCOPY --from=build /app .\nUSER $APP_UID\nENTRYPOINT [\"dotnet\", \"Shop.dll\"]\n```\nФайл проекта копируют отдельно, чтобы при изменении кода не скачивать пакеты заново. `USER $APP_UID` запускает сервис без прав администратора. Внутри контейнера приложение слушает порт 8080. Настройки передают переменными среды: `ConnectionStrings__Shop` превращается в `ConnectionStrings:Shop`.\n\n## Типичные ошибки\n- `UseAuthorization` стоит раньше `UseAuthentication`.\n- Код 403 там, где нужен 401, и наоборот.\n- Секретный ключ лежит в репозитории.\n- CORS с разрешением всем подряд «чтобы заработало».\n- Кэш без срока жизни и без ограничения размера.\n\n## Итоги\n- 401 — не знаем, кто вы; 403 — знаем, но нельзя.\n- JWT подписан, но не зашифрован; срок и подпись проверяются всегда.\n- Политика — правило доступа с именем.\n- CORS выполняет браузер, он не заменяет авторизацию.\n- Кэш экономит время, ограничитель отвечает 429, фоновая служба делает долгую работу.\n- `/live` и `/ready` отвечают на разные вопросы, а Docker делает запуск одинаковым.",
  "tasks": [
   {
    "q": "Сервер решает, каким кодом ответить на запрос к защищённому адресу. Если пользователь не вошёл — 401. Если вошёл, но его роль не совпадает с нужной — 403. Иначе — 200. Напишите эту проверку.\n\n\nВходные данные:\nДве строки: роль пользователя (или знак -, если он не вошёл) и роль, нужная для адреса. Каждая — одно слово.\n\nВыходные данные:\nОдно число: 200, 401 или 403.",
    "lang": "csharp",
    "starter": "string user = Console.ReadLine()!;\nstring needed = Console.ReadLine()!;\n// выведите код ответа",
    "solution": "string user = Console.ReadLine()!;\nstring needed = Console.ReadLine()!;\nint code = user == \"-\" ? 401 : user != needed ? 403 : 200;\nConsole.WriteLine(code);",
    "method": "Порядок проверок важен: сначала узнаём, кто пришёл, и только потом сравниваем роль. Так же устроены UseAuthentication и UseAuthorization.",
    "tests": [
     {
      "input": "admin\nadmin",
      "expected": "200"
     },
     {
      "input": "-\nadmin",
      "expected": "401"
     },
     {
      "input": "user\nadmin",
      "expected": "403"
     }
    ]
   },
   {
    "q": "Прочитайте данные из JWT. Токен состоит из трёх частей через точку, средняя часть — JSON в кодировке Base64Url с полями sub (имя), role (роль) и exp (срок, целое число). Подпись в этой задаче не проверяйте.\n\n\nВходные данные:\nОдна строка — токен.\n\nВыходные данные:\nДве строки: «Имя: » и значение sub, затем «Роль: » и значение role.",
    "lang": "csharp",
    "starter": "using System.Buffers.Text;\nusing System.Text;\nusing System.Text.Json;\n\nstring token = Console.ReadLine()!;\n// возьмите среднюю часть, раскодируйте и разберите JSON\n\nrecord Claims(string sub, string role, long exp);",
    "solution": "using System.Buffers.Text;\nusing System.Text;\nusing System.Text.Json;\n\nstring token = Console.ReadLine()!;\nstring part = token.Split('.')[1];\nstring json = Encoding.UTF8.GetString(Base64Url.DecodeFromChars(part));\nClaims c = JsonSerializer.Deserialize<Claims>(json)!;\nConsole.WriteLine($\"Имя: {c.sub}\");\nConsole.WriteLine($\"Роль: {c.role}\");\n\nrecord Claims(string sub, string role, long exp);",
    "method": "Split делит токен на три части, берём вторую. Base64Url возвращает байты, Encoding.UTF8 — текст. Ключ не понадобился: содержимое JWT может прочитать каждый, поэтому секреты туда не кладут.",
    "tests": [
     {
      "input": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhbm5hIiwicm9sZSI6ImFkbWluIiwiZXhwIjoxODAwMDAwMDAwfQ.8v2KICTfHpuFi4tBKZOOzQGOjeH_dnLGtKkI9_LAVVs",
      "expected": "Имя: anna\nРоль: admin"
     },
     {
      "input": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJib2IiLCJyb2xlIjoidXNlciIsImV4cCI6MTcwMDAwMDAwMH0.v1JlhLR1QINR8EgcSQTTYLCiE2pQEzJXK1vhYL192To",
      "expected": "Имя: bob\nРоль: user"
     },
     {
      "input": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ0aW11ciIsInJvbGUiOiJtYW5hZ2VyIiwiZXhwIjoxOTAwMDAwMDAwfQ.wc0mZ4MyMuHzKjEvNMBE1Myp69x5b9ky0ncqkY2XfYE",
      "expected": "Имя: timur\nРоль: manager"
     }
    ]
   },
   {
    "q": "Браузер сообщает серверу источник страницы. Сервер разрешает запрос, если источник есть в списке. Источники сравниваются целиком: схема, имя и порт. Если вместо списка указана звёздочка, разрешены все.\n\n\nВходные данные:\nПервая строка — разрешённые источники через пробел или одна звёздочка. Вторая строка — источник страницы.\n\nВыходные данные:\nЕсли запрос разрешён — строка «Access-Control-Allow-Origin: » и источник страницы (или звёздочка, если разрешены все). Если нет — слово «Запрещено».",
    "lang": "csharp",
    "starter": "",
    "solution": "string[] allowed = Console.ReadLine()!.Split(' ');\nstring origin = Console.ReadLine()!;\nif (allowed.Contains(\"*\"))\n    Console.WriteLine(\"Access-Control-Allow-Origin: *\");\nelse if (allowed.Contains(origin))\n    Console.WriteLine($\"Access-Control-Allow-Origin: {origin}\");\nelse\n    Console.WriteLine(\"Запрещено\");",
    "method": "Сравниваем строки целиком. Другой порт или http вместо https — уже другой источник. Опасная ошибка — проверять через StartsWith: тогда адрес https://shop.com.evil.org прошёл бы проверку.",
    "tests": [
     {
      "input": "https://shop.com https://admin.shop.com\nhttps://shop.com",
      "expected": "Access-Control-Allow-Origin: https://shop.com"
     },
     {
      "input": "https://shop.com\nhttps://shop.com:8443",
      "expected": "Запрещено"
     },
     {
      "input": "*\nhttp://localhost:3000",
      "expected": "Access-Control-Allow-Origin: *"
     }
    ]
   },
   {
    "q": "У сервиса несколько проверок здоровья. Каждая возвращает Healthy, Degraded или Unhealthy. Общее состояние равно худшему из результатов. Для Unhealthy код ответа 503, иначе 200.\n\n\nВходные данные:\nПервая строка — количество проверок n (от 1 до 20). Дальше n строк: название проверки и её состояние через пробел.\n\nВыходные данные:\nПервая строка — общее состояние и код через пробел. Затем названия проверок, которые не Healthy, по одному в строке в порядке ввода. Если таких нет, больше ничего не выводится.",
    "lang": "csharp",
    "starter": "int n = int.Parse(Console.ReadLine()!);\nvar checks = new List<(string Name, Health State)>();\n// прочитайте проверки: Enum.Parse<Health>(text) превращает текст в значение\n\nenum Health { Healthy, Degraded, Unhealthy }",
    "solution": "int n = int.Parse(Console.ReadLine()!);\nvar checks = new List<(string Name, Health State)>();\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    checks.Add((p[0], Enum.Parse<Health>(p[1])));\n}\nHealth total = checks.Max(c => c.State);\nConsole.WriteLine($\"{total} {(total == Health.Unhealthy ? 503 : 200)}\");\nforeach (var c in checks.Where(c => c.State != Health.Healthy))\n    Console.WriteLine(c.Name);\n\nenum Health { Healthy, Degraded, Unhealthy }",
    "method": "Состояния расположены в enum от лучшего к худшему, поэтому худшее — это просто максимум. Degraded означает «работает, но плохо», и код остаётся 200.",
    "tests": [
     {
      "input": "3\ndb Healthy\nredis Degraded\ndisk Healthy",
      "expected": "Degraded 200\nredis"
     },
     {
      "input": "2\nself Healthy\ndb Healthy",
      "expected": "Healthy 200"
     },
     {
      "input": "3\nredis Degraded\ndb Unhealthy\nmail Healthy",
      "expected": "Unhealthy 503\nredis\ndb"
     }
    ]
   },
   {
    "q": "Смоделируйте кэш со сроком жизни. При запросе ключа в момент t: если в кэше есть запись и её срок не вышел, это попадание (hit). Иначе это промах (miss): значение берётся из базы и хранится ttl секунд, то есть действует, пока время меньше t + ttl. Команда del сразу удаляет запись.\n\n\nВходные данные:\nПервая строка — ttl (от 1 до 1000). Затем до конца ввода команды: «t get ключ» или «t del ключ», где t — целое время, оно не убывает.\n\nВыходные данные:\nДля каждой команды get слово hit или miss в отдельной строке. В конце строка вида «Из базы: k», где k — число промахов.",
    "lang": "csharp",
    "starter": "",
    "solution": "int ttl = int.Parse(Console.ReadLine()!);\nvar cache = new Dictionary<string, int>(); // ключ -> когда устареет\nint misses = 0;\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    int now = int.Parse(p[0]);\n    string key = p[2];\n    if (p[1] == \"del\")\n    {\n        cache.Remove(key);\n    }\n    else if (cache.TryGetValue(key, out int expires) && now < expires)\n    {\n        Console.WriteLine(\"hit\");\n    }\n    else\n    {\n        misses++;\n        cache[key] = now + ttl;\n        Console.WriteLine(\"miss\");\n    }\n}\nConsole.WriteLine($\"Из базы: {misses}\");",
    "method": "Достаточно хранить момент устаревания. Граница строгая: при времени ровно t + ttl запись уже не действует. Команда del — это сброс кэша после изменения данных, без него читатели увидят старое значение до конца срока.",
    "tests": [
     {
      "input": "60\n0 get cities\n30 get cities\n60 get cities",
      "expected": "miss\nhit\nmiss\nИз базы: 2"
     },
     {
      "input": "100\n5 get a\n6 get b\n7 del a\n8 get a\n9 get b",
      "expected": "miss\nmiss\nmiss\nhit\nИз базы: 3"
     },
     {
      "input": "10\n0 get x\n9 get x\n18 get x",
      "expected": "miss\nhit\nmiss\nИз базы: 2"
     }
    ]
   },
   {
    "q": "Напишите ограничитель с фиксированным окном для каждого клиента отдельно. Время делится на окна длиной w секунд: от 0 до w-1, от w до 2w-1 и так далее. В каждом окне клиенту разрешено не больше limit запросов, остальные получают код 429. Отклонённые запросы на счётчик не влияют.\n\n\nВходные данные:\nПервая строка — limit и w через пробел (каждое от 1 до 1000). Затем до конца ввода строки: время (целое, не убывает) и имя клиента через пробел.\n\nВыходные данные:\nДля каждого запроса код 200 или 429 в отдельной строке.",
    "lang": "csharp",
    "starter": "",
    "solution": "int[] s = Console.ReadLine()!.Split(' ').Select(int.Parse).ToArray();\nint limit = s[0], window = s[1];\nvar counts = new Dictionary<(string, int), int>();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    var key = (p[1], int.Parse(p[0]) / window);\n    int used = counts.GetValueOrDefault(key);\n    if (used < limit)\n    {\n        counts[key] = used + 1;\n        Console.WriteLine(200);\n    }\n    else\n    {\n        Console.WriteLine(429);\n    }\n}",
    "method": "Номер окна — целое деление времени на длину. Пара «клиент и номер окна» — готовый ключ словаря, обнулять счётчики не нужно. В долгоживущем сервере старые окна пришлось бы удалять, иначе словарь растёт бесконечно.",
    "tests": [
     {
      "input": "2 60\n0 anna\n10 anna\n20 anna\n30 bob\n60 anna",
      "expected": "200\n200\n429\n200\n200"
     },
     {
      "input": "1 10\n9 a\n10 a\n11 a",
      "expected": "200\n200\n429"
     },
     {
      "input": "3 5\n0 x\n0 x\n0 x\n0 x\n4 x\n5 x",
      "expected": "200\n200\n200\n429\n429\n200"
     }
    ]
   },
   {
    "q": "Политика доступа — это набор требований, и выполнены должны быть все. Требование «role=admin|manager» значит: утверждение role есть у пользователя и равно одному из вариантов. Требование «age>=18» значит: утверждение age есть и не меньше числа. Определите, разрешён ли доступ.\n\n\nВходные данные:\nПервая строка — требования через пробел, каждое в одном из двух видов. Вторая строка — утверждения пользователя через пробел в виде имя=значение. Значения для числовых требований всегда целые.\n\nВыходные данные:\nЕсли всё выполнено — слово «Разрешено». Иначе — «Отказ: » и первое невыполненное требование в том виде, в каком оно записано.",
    "lang": "csharp",
    "starter": "string[] policy = Console.ReadLine()!.Split(' ');\nvar claims = Console.ReadLine()!.Split(' ')\n    .Select(x => x.Split('='))\n    .ToDictionary(p => p[0], p => p[1]);\n\nbool Check(string rule)\n{\n    // верните true, если требование выполнено\n    return false;\n}",
    "solution": "string[] policy = Console.ReadLine()!.Split(' ');\nvar claims = Console.ReadLine()!.Split(' ')\n    .Select(x => x.Split('='))\n    .ToDictionary(p => p[0], p => p[1]);\n\nbool Check(string rule)\n{\n    if (rule.Contains(\">=\"))\n    {\n        string[] n = rule.Split(\">=\");\n        return claims.TryGetValue(n[0], out var v) && int.Parse(v) >= int.Parse(n[1]);\n    }\n    string[] p = rule.Split('=');\n    return claims.TryGetValue(p[0], out var value) && p[1].Split('|').Contains(value);\n}\n\nstring? failed = policy.FirstOrDefault(r => !Check(r));\nConsole.WriteLine(failed == null ? \"Разрешено\" : $\"Отказ: {failed}\");",
    "method": "Сначала проверяем вид «>=», потому что в нём тоже есть знак равенства. Отсутствие утверждения — это отказ, а не ошибка: TryGetValue не бросает исключение. FirstOrDefault вернёт null, если все требования выполнены.",
    "tests": [
     {
      "input": "role=admin|manager age>=18\nrole=manager age=30",
      "expected": "Разрешено"
     },
     {
      "input": "role=admin|manager age>=18\nrole=admin",
      "expected": "Отказ: age>=18"
     },
     {
      "input": "department=sales role=manager\nrole=user department=sales",
      "expected": "Отказ: role=manager"
     }
    ]
   },
   {
    "q": "Проверьте токен полностью. Ключ: offline-course-demo-key-32-bytes! Подпись — это HMAC-SHA256 от первых двух частей вместе с точкой между ними, записанная в Base64Url. Если подпись неверна, токен отклоняется. Если подпись верна, но текущее время не меньше exp, токен просрочен.\n\n\nВходные данные:\nПервая строка — текущее время в секундах (целое число). Вторая строка — токен, в его данных есть поля sub, role и exp.\n\nВыходные данные:\nОдна строка: «401 подпись неверна», «401 токен просрочен» или «200 » и имя из поля sub.",
    "lang": "csharp",
    "starter": "using System.Buffers.Text;\nusing System.Security.Cryptography;\nusing System.Text;\nusing System.Text.Json;\n\nbyte[] key = Encoding.UTF8.GetBytes(\"offline-course-demo-key-32-bytes!\");\nlong now = long.Parse(Console.ReadLine()!);\nstring[] parts = Console.ReadLine()!.Split('.');\n// вычислите подпись, сравните её с parts[2], затем проверьте срок\n\nrecord Claims(string sub, string role, long exp);",
    "solution": "using System.Buffers.Text;\nusing System.Security.Cryptography;\nusing System.Text;\nusing System.Text.Json;\n\nbyte[] key = Encoding.UTF8.GetBytes(\"offline-course-demo-key-32-bytes!\");\nlong now = long.Parse(Console.ReadLine()!);\nstring[] parts = Console.ReadLine()!.Split('.');\n\nbyte[] data = Encoding.UTF8.GetBytes(parts[0] + \".\" + parts[1]);\nbyte[] expected = Encoding.UTF8.GetBytes(Base64Url.EncodeToString(HMACSHA256.HashData(key, data)));\nbyte[] actual = Encoding.UTF8.GetBytes(parts[2]);\n\nif (!CryptographicOperations.FixedTimeEquals(expected, actual))\n{\n    Console.WriteLine(\"401 подпись неверна\");\n    return;\n}\nClaims c = JsonSerializer.Deserialize<Claims>(Base64Url.DecodeFromChars(parts[1]))!;\nConsole.WriteLine(now >= c.exp ? \"401 токен просрочен\" : $\"200 {c.sub}\");\n\nrecord Claims(string sub, string role, long exp);",
    "method": "Подпись проверяем первой: пока она не подтверждена, данным токена нельзя верить. Deserialize умеет читать и байты в UTF-8. FixedTimeEquals сравнивает за одинаковое время. В третьем примере кто-то подписал роль admin своим ключом, и сервер это заметил.",
    "tests": [
     {
      "input": "1799999999\neyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhbm5hIiwicm9sZSI6ImFkbWluIiwiZXhwIjoxODAwMDAwMDAwfQ.8v2KICTfHpuFi4tBKZOOzQGOjeH_dnLGtKkI9_LAVVs",
      "expected": "200 anna"
     },
     {
      "input": "1750000000\neyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJib2IiLCJyb2xlIjoidXNlciIsImV4cCI6MTcwMDAwMDAwMH0.v1JlhLR1QINR8EgcSQTTYLCiE2pQEzJXK1vhYL192To",
      "expected": "401 токен просрочен"
     },
     {
      "input": "1750000000\neyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJib2IiLCJyb2xlIjoiYWRtaW4iLCJleHAiOjE5MDAwMDAwMDB9.pwYduuNXWpnouPmkuppWbrqKxPxqzyWwSppBrO1bNJA",
      "expected": "401 подпись неверна"
     }
    ]
   },
   {
    "q": "Напишите фоновую службу отправки писем. Письма лежат в канале Channel, служба читает их через await foreach. Для каждого письма известно, сколько первых попыток закончатся неудачей. Всего делается не больше трёх попыток подряд. Сбой одного письма не должен останавливать службу.\n\n\nВходные данные:\nПервая строка — количество писем n (от 1 до 50). Дальше n строк: адрес и число неудачных попыток (от 0 до 10) через пробел.\n\nВыходные данные:\nДля каждого письма строка: «адрес: отправлено, попытка k» или «адрес: не отправлено». В конце строка «Итог: a из n», где a — число отправленных.",
    "lang": "csharp",
    "starter": "using System.Threading.Channels;\n\nvar queue = Channel.CreateUnbounded<(string Address, int Fails)>();\nint n = int.Parse(Console.ReadLine()!);\n// положите письма в queue.Writer и вызовите queue.Writer.Complete()\n// обработайте письма из queue.Reader.ReadAllAsync()\n\n// имитация отправки: первые fails попыток бросают исключение\nasync Task SendAsync(int attempt, int fails)\n{\n    await Task.Delay(1);\n    if (attempt <= fails) throw new IOException(\"Почтовый сервер не отвечает\");\n}",
    "solution": "using System.Threading.Channels;\n\nvar queue = Channel.CreateUnbounded<(string Address, int Fails)>();\nint n = int.Parse(Console.ReadLine()!);\nint sent = 0;\nTask worker = WorkAsync();\nfor (int i = 0; i < n; i++)\n{\n    string[] p = Console.ReadLine()!.Split(' ');\n    await queue.Writer.WriteAsync((p[0], int.Parse(p[1])));\n}\nqueue.Writer.Complete();\nawait worker;\nConsole.WriteLine($\"Итог: {sent} из {n}\");\n\nasync Task WorkAsync()\n{\n    await foreach (var (address, fails) in queue.Reader.ReadAllAsync())\n    {\n        string result = \"не отправлено\";\n        for (int attempt = 1; attempt <= 3; attempt++)\n        {\n            try\n            {\n                await SendAsync(attempt, fails);\n                result = $\"отправлено, попытка {attempt}\";\n                sent++;\n                break;\n            }\n            catch (IOException)\n            {\n                // пробуем ещё раз\n            }\n        }\n        Console.WriteLine($\"{address}: {result}\");\n    }\n}\n\n// имитация отправки: первые fails попыток бросают исключение\nasync Task SendAsync(int attempt, int fails)\n{\n    await Task.Delay(1);\n    if (attempt <= fails) throw new IOException(\"Почтовый сервер не отвечает\");\n}",
    "method": "Исключение ловим внутри цикла попыток, поэтому служба переходит к следующему письму. Complete сообщает, что писем больше не будет, и цикл чтения заканчивается. Итог печатаем после await worker, когда вся очередь обработана. В жизни между попытками делают растущую паузу.",
    "tests": [
     {
      "input": "2\na@mail.tj 0\nb@mail.tj 2",
      "expected": "a@mail.tj: отправлено, попытка 1\nb@mail.tj: отправлено, попытка 3\nИтог: 2 из 2"
     },
     {
      "input": "3\nx@m.ru 3\ny@m.ru 1\nz@m.ru 10",
      "expected": "x@m.ru: не отправлено\ny@m.ru: отправлено, попытка 2\nz@m.ru: не отправлено\nИтог: 1 из 3"
     },
     {
      "input": "1\none@m.ru 5",
      "expected": "one@m.ru: не отправлено\nИтог: 0 из 1"
     }
    ]
   },
   {
    "q": "Соберите конвейер защищённого API. Каждый запрос проходит проверки в таком порядке. Ограничитель: первые limit запросов от одного пользователя проходят, остальные получают 429 (гости с именем - считаются одним пользователем). Аутентификация: гость получает 401, кроме адреса /live, который открыт всем. Авторизация: метод DELETE разрешён только роли admin, иначе 403. Кэш: для GET первый успешный ответ по адресу отмечается как «200 miss», следующие «200 hit»; успешный DELETE даёт 204 и удаляет адрес из кэша. Адрес /live не кэшируется и отвечает просто «200».\n\n\nВходные данные:\nПервая строка — limit (от 1 до 100). Затем до конца ввода строки: имя, роль, метод (GET или DELETE) и адрес через пробел. У гостя имя и роль — знак -. К /live приходят только GET.\n\nВыходные данные:\nДля каждого запроса ответ в отдельной строке: 429, 401, 403, 204, 200, «200 miss» или «200 hit».",
    "lang": "csharp",
    "starter": "",
    "solution": "int limit = int.Parse(Console.ReadLine()!);\nvar used = new Dictionary<string, int>();\nvar cache = new HashSet<string>();\nstring? line;\nwhile ((line = Console.ReadLine()) != null)\n{\n    string[] p = line.Split(' ');\n    Console.WriteLine(Handle(new Request(p[0], p[1], p[2], p[3])));\n}\n\nstring Handle(Request r)\n{\n    int count = used.GetValueOrDefault(r.User);\n    if (count >= limit) return \"429\";\n    used[r.User] = count + 1;\n\n    if (r.Path == \"/live\") return \"200\";\n    if (r.User == \"-\") return \"401\";\n    if (r.Method == \"DELETE\")\n    {\n        if (r.Role != \"admin\") return \"403\";\n        cache.Remove(r.Path);\n        return \"204\";\n    }\n    return cache.Add(r.Path) ? \"200 miss\" : \"200 hit\";\n}\n\nrecord Request(string User, string Role, string Method, string Path);",
    "method": "Каждая проверка либо сразу возвращает ответ, либо пропускает запрос дальше — так же работает цепочка middleware. Ограничитель стоит первым, поэтому даже запросы с отказом 401 и 403 расходуют лимит. HashSet.Add возвращает true, только если адреса ещё не было.",
    "tests": [
     {
      "input": "10\n- - GET /live\n- - GET /orders\nanna user GET /orders\nbob admin GET /orders\nanna user DELETE /orders\nbob admin DELETE /orders\nanna user GET /orders",
      "expected": "200\n401\n200 miss\n200 hit\n403\n204\n200 miss"
     },
     {
      "input": "2\nanna user GET /a\nanna user GET /a\nanna user GET /a\nbob user GET /a",
      "expected": "200 miss\n200 hit\n429\n200 hit"
     },
     {
      "input": "1\n- - GET /x\n- - GET /live\neve admin DELETE /x",
      "expected": "401\n429\n204"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Пользователь вошёл, но прав на действие у него нет. Какой код вернуть?",
    "o": [
     "403",
     "400",
     "401",
     "429"
    ],
    "a": 0,
    "e": "401 означает «не знаем, кто вы», а 403 — «знаем, но доступ запрещён»."
   },
   {
    "q": "Что верно о содержимом обычного подписанного JWT?",
    "o": [
     "Его может прочитать любой, но нельзя незаметно изменить",
     "Его может прочитать только сервер с ключом",
     "Его можно изменить, если знать алгоритм",
     "Оно хранится на сервере, а в токене лишь номер"
    ],
    "a": 0,
    "e": "Данные лишь закодированы в Base64Url. Подпись защищает от изменения, а не от чтения."
   },
   {
    "q": "В каком порядке подключают middleware?",
    "o": [
     "UseAuthorization, затем UseAuthentication",
     "Порядок не имеет значения",
     "Их нельзя использовать вместе",
     "UseAuthentication, затем UseAuthorization"
    ],
    "a": 3,
    "e": "Сначала нужно узнать, кто пришёл, и только потом проверять его права."
   },
   {
    "q": "Чем политика удобнее проверки роли на каждом маршруте?",
    "o": [
     "Она работает без аутентификации",
     "Она шифрует утверждения пользователя",
     "Сложное правило описано один раз и имеет имя",
     "Она отменяет срок действия токена"
    ],
    "a": 2,
    "e": "При изменении правила его правят в одном месте."
   },
   {
    "q": "Кто выполняет правила CORS?",
    "o": [
     "База данных",
     "Браузер пользователя",
     "Сервер, он отклоняет чужие программы",
     "Сетевой экран"
    ],
    "a": 1,
    "e": "curl и серверные программы CORS не соблюдают, поэтому он не заменяет авторизацию."
   },
   {
    "q": "Какой код означает, что клиент прислал слишком много запросов?",
    "o": [
     "429",
     "404",
     "503",
     "202"
    ],
    "a": 0,
    "e": "429 Too Many Requests. У ограничителя ASP.NET Core по умолчанию 503, поэтому код задают явно."
   },
   {
    "q": "Чем хорошо «ведро жетонов»?",
    "o": [
     "Оно допускает короткий всплеск, но держит среднюю скорость",
     "Оно не требует хранить никаких данных",
     "Оно пропускает любое число запросов",
     "Оно шифрует запросы клиента"
    ],
    "a": 0,
    "e": "Накопленные жетоны тратятся на всплеск, затем запросы идут со скоростью пополнения."
   },
   {
    "q": "Что произойдёт по умолчанию при необработанном исключении в ExecuteAsync фоновой службы?",
    "o": [
     "Приложение остановится",
     "Исключение будет молча забыто",
     "Служба сама начнёт работу заново",
     "Клиент получит код 500"
    ],
    "a": 0,
    "e": "Поэтому ошибки отдельных заданий ловят внутри цикла и пишут в журнал."
   },
   {
    "q": "Почему базу данных не проверяют в liveness?",
    "o": [
     "База не умеет отвечать на проверки",
     "Проверка раскроет пароль базы",
     "Такая проверка всегда возвращает 200",
     "При сбое базы начнутся бесполезные перезапуски сервиса"
    ],
    "a": 3,
    "e": "Перезапуск сервиса базу не починит. Её проверяют в readiness."
   },
   {
    "q": "Зачем в Dockerfile для .NET два этапа FROM?",
    "o": [
     "Чтобы в итоговом образе не было SDK и исходного кода",
     "Чтобы запустить сразу два сервиса",
     "Чтобы сервис работал от администратора",
     "Без этого dotnet publish не работает"
    ],
    "a": 0,
    "e": "Сборка идёт в большом образе SDK, а запускается маленький образ только с нужными файлами."
   }
  ]
 }
]);
