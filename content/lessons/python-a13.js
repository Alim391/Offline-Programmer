// Продвинутый Python — блок 8: протокол контекстного менеджера; contextlib и управление ресурсами.
addLessons("python-pro", [
  {
    id: "pya-8-1",
    body: `## Что мы уже знаем и что узнаем
Конструкцию \`with\` вы знаете ещё с работы с файлами: \`with open(...) as f:\` открывает файл, а после блока файл закрывается сам — даже если внутри произошла ошибка. В уроке про \`__enter__\` и \`__exit__\` вы увидели, что за этим стоят два магических метода, и написали первые классы, которые можно ставить после \`with\`.

В этом уроке мы разберём механизм целиком и строго: что такое **протокол контекстного менеджера**, какие шаги Python выполняет при входе в \`with\` и выходе из него, что именно получает \`__exit__()\`, как подавить исключение и как не подавить его случайно, что будет при ошибке в самом \`__enter__()\`, как работают несколько менеджеров в одной строке. А во второй половине урока напишем несколько полезных менеджеров «из жизни»: временную настройку, транзакцию с откатом, менеджер отступов и замок.

## Протокол контекстного менеджера
**Протокол** в Python — это договорённость: «если у объекта есть такие-то методы, с ним можно делать то-то». Вы уже встречали протокол итерации: объект с \`__iter__\` можно перебирать в \`for\`. Точно так же **контекстный менеджер** — это любой объект, у класса которого есть два метода:

- \`__enter__(self)\` — вызывается при входе в блок \`with\`;
- \`__exit__(self, exc_type, exc_value, traceback)\` — вызывается при выходе из блока, как бы он ни завершился.

Никакого специального базового класса не нужно: Python смотрит только на наличие методов. Это так называемая «утиная типизация»: если объект умеет входить и выходить, он годится для \`with\`.

Зачем вообще нужен такой протокол? Почти любая программа работает с **ресурсами**, которые нужно сначала получить, а потом обязательно вернуть: открыть и закрыть файл, захватить и отпустить замок, начать и завершить транзакцию, поменять настройку и восстановить её. Если «вернуть» забыть или если между «получить» и «вернуть» случится исключение, ресурс утечёт. Контекстный менеджер упаковывает пару «получить/вернуть» в один объект, а \`with\` гарантирует, что вторая половина выполнится.

### Что делает with по шагам
Запись

\`\`\`python
with EXPR as VAR:
    BODY
\`\`\`

Python выполняет примерно так (это упрощённая, но честная схема):

\`\`\`text
1. manager = EXPR                      вычислить выражение после with
2. enter = type(manager).__enter__     найти методы у КЛАССА объекта
   exit = type(manager).__exit__
3. VAR = enter(manager)                вызвать __enter__, результат — в VAR
4. try:
       BODY                            выполнить тело блока
   except BaseException as e:
       if not exit(manager, type(e), e, e.__traceback__):
           raise                       __exit__ вернул «ложь» — ошибка летит дальше
   else:
       exit(manager, None, None, None) тело завершилось без ошибки
\`\`\`

Из этой схемы следуют все важные правила протокола:

- в \`VAR\` попадает **результат \`__enter__()\`**, а не сам объект после \`with\`;
- \`__exit__()\` вызывается **всегда**, если \`__enter__()\` завершился успешно: при обычном окончании блока, при исключении, при \`return\`, \`break\` или \`continue\` внутри блока;
- если в блоке было исключение, \`__exit__()\` получает его описание и **решает**, лететь ли ему дальше;
- если ошибка случилась в самом \`__enter__()\`, до \`try\` дело не дошло — \`__exit__()\` **не вызывается**.

Посмотрим на всё это вживую с менеджером-«шпионом», который печатает каждый вызов:

\`\`\`python
class Spy:
    def __enter__(self):
        print("__enter__")
        return "значение для as"

    def __exit__(self, exc_type, exc_value, traceback):
        print("__exit__:", exc_type)
        return False


with Spy() as v:
    print("тело, v =", v)
# __enter__
# тело, v = значение для as
# __exit__: None
\`\`\`

### Выход через return, break и continue
\`__exit__()\` срабатывает при любом способе покинуть блок — это и делает \`with\` таким надёжным:

\`\`\`python
class Spy:
    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        print("выход из блока")


def find_first_even(numbers):
    with Spy():
        for n in numbers:
            if n % 2 == 0:
                return n          # return внутри with — __exit__ всё равно вызван
    return None


print(find_first_even([3, 5, 8, 9]))
# выход из блока
# 8

for i in range(3):
    with Spy():
        if i == 1:
            continue
        print("шаг", i)
# шаг 0
# выход из блока
# выход из блока
# шаг 2
# выход из блока
\`\`\`

Обратите внимание на порядок в первом примере: сначала печатается «выход из блока», и только потом \`print\` получает результат функции — \`__exit__()\` отработал до того, как функция вернула значение.

### Методы ищутся у класса
На шаге 2 Python ищет \`__enter__\` и \`__exit__\` у **класса** объекта, а не в самом объекте. Поэтому «прикрутить» методы к готовому объекту через присваивание атрибута не получится:

\`\`\`python
class Box:
    pass


b = Box()
b.__enter__ = lambda: print("вход")
b.__exit__ = lambda *args: print("выход")

try:
    with b:
        pass
except TypeError as e:
    print("ошибка:", type(e).__name__)
# ошибка: TypeError
\`\`\`

Это общее правило для магических методов: \`len(x)\`, \`x + y\`, \`with x\` — все обращаются к методам типа.

### Несколько менеджеров в одном with
В одном \`with\` можно перечислить несколько менеджеров через запятую. Это то же самое, что вложенные \`with\`: входят слева направо, выходят **в обратном порядке** — последний вошедший выходит первым.

\`\`\`python
class Res:
    def __init__(self, name):
        self.name = name

    def __enter__(self):
        print("открыт", self.name)
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        print("закрыт", self.name)


with Res("A") as a, Res("B") as b:
    print("работаем с", a.name, "и", b.name)
# открыт A
# открыт B
# работаем с A и B
# закрыт B
# закрыт A
\`\`\`

Если менеджеров много и строка получается длинной, начиная с Python 3.10 их можно взять в круглые скобки и расположить по одному на строке:

\`\`\`python
with (
    open("in.txt", encoding="utf-8") as src,
    open("out.txt", "w", encoding="utf-8") as dst,
):
    dst.write(src.read())
\`\`\`

Порядок выхода в обратном порядке — не случайность. Второй ресурс часто зависит от первого (например, курсор базы данных от соединения), поэтому освобождать их нужно «изнутри наружу».

## __enter__()
Метод \`__enter__(self)\` не принимает аргументов, кроме \`self\`. Его задача — **получить ресурс** или подготовить состояние, а возвращаемое значение достаётся переменной после \`as\`.

### Что возвращать
Есть три типичных варианта:

- \`return self\` — самый частый: менеджер сам и есть рабочий объект. Так делает файл: \`open()\` возвращает файл, а его \`__enter__\` возвращает его же;
- вернуть **другой объект** — когда менеджер лишь «обёртка», а работать нужно с чем-то ещё (например, менеджер транзакции может вернуть курсор);
- ничего не возвращать (то есть \`None\`) — когда \`as\` просто не нужен: менеджер меняет какое-то состояние и потом восстанавливает его.

\`\`\`python
class Collector:
    def __enter__(self):
        self.items = []
        return self.items          # в as попадает список, а не менеджер

    def __exit__(self, exc_type, exc_value, traceback):
        print("собрано:", len(self.items))


with Collector() as bag:
    bag.append("яблоко")
    bag.append("груша")
# собрано: 2
\`\`\`

Частая ошибка — забыть \`return self\`. Тогда переменная после \`as\` будет равна \`None\`, и первая же попытка вызвать у неё метод даст \`AttributeError: 'NoneType' object has no attribute ...\`.

### Ошибка внутри __enter__()
Если \`__enter__()\` выбросил исключение, считается, что вход не состоялся, и \`__exit__()\` **не вызывается**. Значит, \`__enter__()\` должен либо полностью получить ресурс, либо, падая, сам прибрать то, что успел получить.

\`\`\`python
class Door:
    def __init__(self, locked):
        self.locked = locked

    def __enter__(self):
        if self.locked:
            raise RuntimeError("дверь заперта")
        print("вошли")
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        print("вышли")


try:
    with Door(locked=True):
        print("внутри")
except RuntimeError as e:
    print("ошибка:", e)
# ошибка: дверь заперта
\`\`\`

Ни «внутри», ни «вышли» не напечатано: тело не выполнялось, и выход не вызывался.

## __exit__()
Сигнатура метода всегда одна и та же: \`__exit__(self, exc_type, exc_value, traceback)\`. Имена параметров можно выбрать любые (часто пишут \`exc_type, exc, tb\`), но их должно быть ровно три после \`self\`.

### Три аргумента
- \`exc_type\` — **класс** исключения (например, \`ZeroDivisionError\`) или \`None\`, если блок завершился без ошибки;
- \`exc_value\` — сам объект исключения (у него можно взять текст через \`str(exc_value)\`) или \`None\`;
- \`traceback\` — объект трассировки (откуда прилетела ошибка) или \`None\`. Он нужен редко, в основном для логирования.

Если ошибки не было, все три аргумента равны \`None\`. Поэтому проверку обычно пишут так: \`if exc_type is None:\` — «всё прошло хорошо».

\`\`\`python
class Report:
    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        if exc_type is None:
            print("успех")
        else:
            print("ошибка", exc_type.__name__, "-", exc_value)
        return False


for text in ["10", "0", "abc"]:
    try:
        with Report():
            print(100 // int(text))
    except Exception:
        pass
# 10
# успех
# ошибка ZeroDivisionError - integer division or modulo by zero
# ошибка ValueError - invalid literal for int() with base 10: 'abc'
\`\`\`

### Возвращаемое значение: подавить или пропустить
Значение, которое вернул \`__exit__()\`, Python проверяет на истинность **только если было исключение**:

- вернули истинное значение (обычно \`True\`) — исключение **подавлено**: программа продолжается со строки после блока \`with\`, как будто ошибки не было;
- вернули ложное значение (\`False\`, \`None\` или просто ничего не вернули) — исключение **летит дальше**, как обычно.

Подавление — мощный и опасный инструмент. Хороший менеджер подавляет только те ошибки, которые он ожидает и умеет обработать, а остальные пропускает. Для проверки «эта ошибка — нужного типа или его наследник» используется встроенная функция \`issubclass(класс, базовый_класс)\`, которая отвечает \`True\` или \`False\`:

\`\`\`python
class Ignore:
    def __init__(self, *exc_types):
        self.exc_types = exc_types

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        if exc_type is not None and issubclass(exc_type, self.exc_types):
            print("пропускаем", exc_type.__name__)
            return True
        return False


with Ignore(ValueError, KeyError):
    int("сорок два")
print("программа продолжается")
# пропускаем ValueError
# программа продолжается

try:
    with Ignore(ValueError):
        1 / 0
except ZeroDivisionError:
    print("ZeroDivisionError не подавлена")
# ZeroDivisionError не подавлена
\`\`\`

\`issubclass\` принимает вторым аргументом и кортеж классов — тогда ответ \`True\`, если подходит хотя бы один. Именно поэтому мы храним \`*exc_types\` как кортеж.

Обратите внимание: строка после ошибки внутри блока **не выполняется** даже при подавлении. Подавление не «возвращает» выполнение внутрь блока — оно продолжает программу после него.

### Не выбрасывайте исключение повторно
Если \`__exit__()\` хочет, чтобы ошибка полетела дальше, он должен просто вернуть \`False\`. Писать в нём \`raise exc_value\` не нужно: это лишняя работа, и в трассировке появятся странные лишние строки. А вот выбросить **другое**, новое исключение можно — например, обернуть низкоуровневую ошибку в свою. Тогда новое исключение заменит старое, а старое сохранится в его атрибуте \`__context__\`:

\`\`\`python
class StorageError(Exception):
    pass


class Storage:
    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        if exc_type is KeyError:
            raise StorageError("нет такой записи")
        return False


try:
    with Storage():
        {}["user"]
except StorageError as e:
    print(type(e).__name__, e)
    print("причина:", type(e.__context__).__name__)
# StorageError нет такой записи
# причина: KeyError
\`\`\`

Если же ошибка в \`__exit__()\` случилась **нечаянно** (баг в коде очистки), она тоже заменит исходную — и вы будете искать не ту проблему. Поэтому код в \`__exit__()\` должен быть простым и надёжным.

## Создание собственных контекстных менеджеров
Теперь соберём знания и напишем несколько менеджеров, которые реально встречаются в проектах. У всех одна схема: в \`__enter__()\` — «получить/изменить», в \`__exit__()\` — «вернуть/восстановить», с учётом того, была ли ошибка.

### Временное изменение атрибута
Нужно на время поменять настройку объекта, а потом обязательно вернуть старое значение. Для работы с атрибутом по имени-строке используются встроенные функции \`getattr(obj, имя)\` и \`setattr(obj, имя, значение)\`:

\`\`\`python
class Temporary:
    def __init__(self, obj, name, value):
        self.obj = obj
        self.name = name
        self.value = value

    def __enter__(self):
        self.old = getattr(self.obj, self.name)
        setattr(self.obj, self.name, self.value)
        return self.obj

    def __exit__(self, exc_type, exc_value, traceback):
        setattr(self.obj, self.name, self.old)
        return False


class Config:
    def __init__(self):
        self.debug = False


cfg = Config()
with Temporary(cfg, "debug", True):
    print("внутри:", cfg.debug)
print("после:", cfg.debug)
# внутри: True
# после: False
\`\`\`

Старое значение запоминается именно в \`__enter__()\`, а не в \`__init__()\`: между созданием менеджера и входом в блок значение могло измениться.

### Транзакция с откатом
Транзакция — это «всё или ничего»: если в середине группы операций случилась ошибка, все изменения отменяются. Менеджер запоминает копию данных при входе и восстанавливает её, если блок завершился исключением:

\`\`\`python
class Transaction:
    def __init__(self, data):
        self.data = data

    def __enter__(self):
        self.backup = dict(self.data)
        return self.data

    def __exit__(self, exc_type, exc_value, traceback):
        if exc_type is not None:
            self.data.clear()
            self.data.update(self.backup)
            print("откат:", exc_value)
        return False


balances = {"anna": 100, "boris": 50}
try:
    with Transaction(balances) as b:
        b["anna"] -= 70
        b["boris"] += 70
        if b["anna"] < 50:
            raise ValueError("слишком мало денег")
except ValueError:
    pass
print(balances)
# откат: слишком мало денег
# {'anna': 100, 'boris': 50}
\`\`\`

Менеджер возвращает \`False\`: он откатил изменения, но о самой ошибке должен узнать вызывающий код. Это частый и правильный приём — «прибраться и пропустить ошибку дальше».

### Менеджер отступов: повторный вход
Менеджер не обязан быть одноразовым. Этот объект можно использовать во вложенных \`with\` много раз, и каждый вход увеличивает уровень отступа:

\`\`\`python
class Indenter:
    def __init__(self):
        self.level = 0

    def __enter__(self):
        self.level += 1
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        self.level -= 1

    def say(self, text):
        print("  " * (self.level - 1) + text)


ind = Indenter()
with ind:
    ind.say("глава")
    with ind:
        ind.say("раздел")
        with ind:
            ind.say("пункт")
    ind.say("ещё глава")
# глава
#   раздел
#     пункт
# ещё глава
\`\`\`

### Одноразовые, многоразовые и реентерабельные
По тому, как менеджер переносит повторное использование, их делят на три вида:

- **одноразовые** — после выхода использовать снова нельзя. Пример — файл: после \`with open(...) as f\` файл закрыт, и второй \`with f:\` даст \`ValueError\`;
- **многоразовые** — можно войти снова после выхода, но не внутри уже открытого блока (пример — простой замок);
- **реентерабельные** (повторно входимые) — можно входить даже во вложенных блоках, как в \`Indenter\` выше.

Посмотрим на разницу на примере двух замков: обычный не даёт войти второй раз, пока занят, а реентерабельный считает уровни входа:

\`\`\`python
class SimpleLock:
    def __init__(self):
        self.locked = False

    def __enter__(self):
        if self.locked:
            raise RuntimeError("замок уже захвачен")
        self.locked = True
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        self.locked = False


class ReentrantLock:
    def __init__(self):
        self.depth = 0

    def __enter__(self):
        self.depth += 1
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        self.depth -= 1


lock = SimpleLock()
with lock:
    print("первый вход")
with lock:
    print("снова можно")
try:
    with lock:
        with lock:
            print("сюда не попадём")
except RuntimeError as e:
    print(e)
print("замок свободен:", not lock.locked)

r = ReentrantLock()
with r:
    with r:
        print("глубина", r.depth)
print("глубина", r.depth)
# первый вход
# снова можно
# замок уже захвачен
# замок свободен: True
# глубина 2
# глубина 0
\`\`\`

Заметьте: после неудачного вложенного входа замок всё равно освободился — внешний \`with\` успешно вошёл, значит, его \`__exit__()\` гарантированно отработал.

### Типичные ошибки
- Забыли \`return self\` в \`__enter__()\` — в \`as\` оказывается \`None\`.
- У \`__exit__()\` не три параметра после \`self\` — при выходе получите \`TypeError\`.
- \`__exit__()\` случайно возвращает \`True\` (например, \`return self.ok\`, где \`ok\` истинно) — все ошибки в блоке молча проглатываются. Подавляйте только явно и только нужные типы.
- Ресурс получен в \`__init__()\`, а не в \`__enter__()\`. Если между созданием объекта и \`with\` что-то упадёт, ресурс никто не освободит. Получайте ресурсы в \`__enter__()\`.
- Сложный код в \`__exit__()\`, который сам может упасть и заменить исходную ошибку.
- Ожидание, что после подавленной ошибки выполнится остаток блока. Нет: выполнение продолжится после \`with\`.

> Простое правило: \`__enter__()\` получает, \`__exit__()\` возвращает, и возвращает \`True\` только тогда, когда вы сознательно решили «эту ошибку я обработал».

## Итоги
- Контекстный менеджер — объект, у класса которого есть \`__enter__()\` и \`__exit__()\`. Это протокол: базовый класс не нужен.
- \`with\` вызывает \`__enter__()\`, кладёт его результат в переменную после \`as\`, выполняет тело и при любом выходе вызывает \`__exit__()\`.
- \`__exit__()\` получает тип, объект и трассировку исключения или три \`None\`; истинный результат подавляет исключение, ложный — пропускает.
- При ошибке в \`__enter__()\` метод \`__exit__()\` не вызывается.
- Несколько менеджеров в одном \`with\` входят слева направо, а выходят в обратном порядке.
- Свои менеджеры удобны для временных изменений, транзакций, замков, отступов — везде, где «после» обязательно должно последовать за «до».

В следующем уроке вы узнаете, как писать такие менеджеры намного короче — функцией-генератором с декоратором из модуля \`contextlib\`, и познакомитесь с готовыми менеджерами стандартной библиотеки.`,
    tasks: [
  {
    "q": "Создайте класс-контекстный менеджер Tag. Его конструктор принимает имя тега. При входе в блок with менеджер печатает открывающий тег <имя>, при выходе — закрывающий </имя>. С помощью двух вложенных блоков with оберните текст сначала во внешний тег, затем во внутренний.\n\nВходные данные:\nТри строки: имя внешнего тега, имя внутреннего тега и текст (непустые строки без пробелов в именах тегов).\n\nВыходные данные:\nПять строк: открывающий внешний тег, открывающий внутренний тег, текст, закрывающий внутренний тег, закрывающий внешний тег.",
    "lang": "python",
    "solution": "class Tag:\n    def __init__(self, name):\n        self.name = name\n\n    def __enter__(self):\n        print(f\"<{self.name}>\")\n        return self\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        print(f\"</{self.name}>\")\n        return False\n\n\nouter = input()\ninner = input()\ntext = input()\nwith Tag(outer):\n    with Tag(inner):\n        print(text)",
    "method": "__enter__ печатает открывающий тег, __exit__ — закрывающий. Вложенные with выходят в обратном порядке: сначала закрывается внутренний тег, потом внешний. __exit__ принимает ровно три аргумента после self.",
    "tests": [
      {
        "input": "html\nbody\nПривет",
        "expected": "<html>\n<body>\nПривет\n</body>\n</html>"
      },
      {
        "input": "ul\nli\nпункт",
        "expected": "<ul>\n<li>\nпункт\n</li>\n</ul>"
      },
      {
        "input": "div\np\nтекст_абзаца",
        "expected": "<div>\n<p>\nтекст_абзаца\n</p>\n</div>"
      }
    ]
  },
  {
    "q": "Создайте менеджер Trace, который при входе печатает строку вход, а при выходе — строку выход: и через пробел имя класса исключения или None, если ошибки не было. Менеджер не подавляет исключения. Внутри блока with программа делит 100 нацело на введённое число и печатает результат. Ошибку, которая вылетит из блока, перехватите снаружи через try/except Exception и напечатайте строку перехвачено.\n\nВходные данные:\nОдна строка — текст, который нужно превратить в целое число (может оказаться не числом или нулём).\n\nВыходные данные:\nЕсли ошибки нет: строки вход, результат деления, выход: None.\nЕсли ошибка есть: строки вход, выход: ИмяИсключения, перехвачено.",
    "lang": "python",
    "solution": "class Trace:\n    def __enter__(self):\n        print(\"вход\")\n        return self\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        if exc_type is None:\n            print(\"выход: None\")\n        else:\n            print(\"выход:\", exc_type.__name__)\n        return False\n\n\ntext = input()\ntry:\n    with Trace():\n        print(100 // int(text))\nexcept Exception:\n    print(\"перехвачено\")",
    "method": "Если блок завершился без ошибки, exc_type равен None. Иначе это класс исключения, его имя хранится в атрибуте __name__. Менеджер возвращает False, поэтому исключение летит дальше и ловится внешним try.",
    "tests": [
      {
        "input": "7",
        "expected": "вход\n14\nвыход: None"
      },
      {
        "input": "0",
        "expected": "вход\nвыход: ZeroDivisionError\nперехвачено"
      },
      {
        "input": "сто",
        "expected": "вход\nвыход: ValueError\nперехвачено"
      }
    ]
  },
  {
    "q": "Создайте менеджер Ignore(*exc_types), который подавляет исключения перечисленных типов (и их наследников), а остальные пропускает. Для каждой введённой строки в отдельном блоке with Ignore(ValueError, ZeroDivisionError) вычислите 60 // int(строка) и добавьте результат в список. Строки, на которых случилась ошибка, просто пропускаются.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк — произвольный текст (числа, ноль или не числа).\n\nВыходные данные:\nДве строки: количество успешно обработанных строк и сумма полученных результатов.",
    "lang": "python",
    "solution": "class Ignore:\n    def __init__(self, *exc_types):\n        self.exc_types = exc_types\n\n    def __enter__(self):\n        return self\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        return exc_type is not None and issubclass(exc_type, self.exc_types)\n\n\nn = int(input())\nresults = []\nfor _ in range(n):\n    line = input()\n    with Ignore(ValueError, ZeroDivisionError):\n        results.append(60 // int(line))\nprint(len(results))\nprint(sum(results))",
    "method": "issubclass(exc_type, кортеж) проверяет, относится ли ошибка к одному из нужных типов. Истинное значение из __exit__ подавляет ошибку, и цикл продолжается со следующей строки. append не выполнится, если int() или деление упали.",
    "tests": [
      {
        "input": "4\n5\n0\nабв\n12",
        "expected": "2\n17"
      },
      {
        "input": "3\n1\n2\n3",
        "expected": "3\n110"
      },
      {
        "input": "3\n0\nx\n0",
        "expected": "0\n0"
      }
    ]
  },
  {
    "q": "Напишите менеджер Transaction для словаря счетов. При входе он запоминает копию словаря и возвращает сам словарь. Если блок завершился ошибкой, менеджер восстанавливает словарь из копии и печатает откат, а ошибку пропускает дальше (её перехватит внешний код). Каждая операция — перевод суммы между двумя счетами — выполняется в своём блоке with. Если после списания баланс отправителя стал меньше нуля, внутри блока выбрасывается ValueError (после того как деньги уже списаны и зачислены). Если всё хорошо — печатается ок.\n\nВходные данные:\nВ первой строке — счета в формате имя:баланс через пробел (балансы — целые числа). Во второй — целое число n (от 1 до 10). Далее n строк: отправитель, получатель и сумма через пробел.\n\nВыходные данные:\nДля каждой операции одна строка: ок или откат. Затем одна строка — счета в исходном порядке в формате имя:баланс через пробел.",
    "lang": "python",
    "solution": "class Transaction:\n    def __init__(self, data):\n        self.data = data\n\n    def __enter__(self):\n        self.backup = dict(self.data)\n        return self.data\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        if exc_type is not None:\n            self.data.clear()\n            self.data.update(self.backup)\n            print(\"откат\")\n        return False\n\n\naccounts = {}\nfor item in input().split():\n    name, money = item.split(\":\")\n    accounts[name] = int(money)\n\nn = int(input())\nfor _ in range(n):\n    src, dst, amount = input().split()\n    amount = int(amount)\n    try:\n        with Transaction(accounts) as acc:\n            acc[src] -= amount\n            acc[dst] += amount\n            if acc[src] < 0:\n                raise ValueError(\"недостаточно средств\")\n        print(\"ок\")\n    except ValueError:\n        pass\n\nparts = []\nfor name in accounts:\n    parts.append(f\"{name}:{accounts[name]}\")\nprint(\" \".join(parts))",
    "method": "Копия делается в __enter__. При ошибке словарь очищается и заполняется из копии через clear() и update() — так сохраняется тот же объект, на который ссылается внешний код, и порядок ключей. Менеджер возвращает False, ошибка уходит во внешний try, а print(\"ок\") после with не выполняется.",
    "tests": [
      {
        "input": "a:100 b:50\n3\na b 30\nb a 200\na b 70",
        "expected": "ок\nоткат\nок\na:0 b:150"
      },
      {
        "input": "x:10 y:0 z:5\n2\nx y 10\ny z 10",
        "expected": "ок\nок\nx:0 y:0 z:15"
      },
      {
        "input": "p:1 q:1\n1\np q 2",
        "expected": "откат\np:1 q:1"
      }
    ]
  },
  {
    "q": "Напишите менеджер Temporary(obj, name, value), который на время блока with заменяет атрибут объекта с именем name на value, а при выходе восстанавливает прежнее значение — даже если внутри блока произошла ошибка (ошибку менеджер не подавляет). Есть класс Printer с атрибутом sep (по умолчанию пробел) и методом show(words), который печатает слова, соединённые через sep. Выполните три вызова: show до блока, show внутри блока с временным разделителем, и show после блока. Затем ещё раз войдите в блок с другим разделителем, выбросьте внутри ValueError, перехватите его снаружи и снова вызовите show.\n\nВходные данные:\nТри строки: слова через пробел; первый временный разделитель; второй временный разделитель.\n\nВыходные данные:\nЧетыре строки: результат show до блока, внутри первого блока, после первого блока и после второго блока (с ошибкой).",
    "lang": "python",
    "solution": "class Temporary:\n    def __init__(self, obj, name, value):\n        self.obj = obj\n        self.name = name\n        self.value = value\n\n    def __enter__(self):\n        self.old = getattr(self.obj, self.name)\n        setattr(self.obj, self.name, self.value)\n        return self.obj\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        setattr(self.obj, self.name, self.old)\n        return False\n\n\nclass Printer:\n    def __init__(self):\n        self.sep = \" \"\n\n    def show(self, words):\n        print(self.sep.join(words))\n\n\nwords = input().split()\nfirst = input()\nsecond = input()\np = Printer()\np.show(words)\nwith Temporary(p, \"sep\", first):\n    p.show(words)\np.show(words)\ntry:\n    with Temporary(p, \"sep\", second):\n        raise ValueError(\"сбой\")\nexcept ValueError:\n    pass\np.show(words)",
    "method": "getattr и setattr работают с атрибутом по имени-строке. Старое значение запоминается в __enter__, а восстанавливается в __exit__, который вызывается и при ошибке. Возврат False оставляет ValueError внешнему try.",
    "tests": [
      {
        "input": "раз два три\n-\n+",
        "expected": "раз два три\nраз-два-три\nраз два три\nраз два три"
      },
      {
        "input": "a b\n, \n;",
        "expected": "a b\na, b\na b\na b"
      },
      {
        "input": "один\n|\n#",
        "expected": "один\nодин\nодин\nодин"
      }
    ]
  },
  {
    "q": "Напишите реентерабельный менеджер Indenter: каждый вход в with увеличивает уровень отступа на 1, каждый выход — уменьшает. Метод say(text) печатает текст с отступом из двух пробелов на каждый уровень сверх первого. Напишите рекурсивную функцию outline(ind, k, n), которая внутри with ind печатает «уровень k» и, если k < n, вызывает себя для k + 1. После всей рекурсии напечатайте текущий уровень отступа.\n\nВходные данные:\nОдна строка — целое число n (от 1 до 6).\n\nВыходные данные:\nn строк вида уровень k с отступом 2·(k − 1) пробелов (k от 1 до n), затем строка итоговый уровень: 0.",
    "lang": "python",
    "solution": "class Indenter:\n    def __init__(self):\n        self.level = 0\n\n    def __enter__(self):\n        self.level += 1\n        return self\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        self.level -= 1\n        return False\n\n    def say(self, text):\n        print(\"  \" * (self.level - 1) + text)\n\n\ndef outline(ind, k, n):\n    with ind:\n        ind.say(f\"уровень {k}\")\n        if k < n:\n            outline(ind, k + 1, n)\n\n\nn = int(input())\nind = Indenter()\noutline(ind, 1, n)\nprint(f\"итоговый уровень: {ind.level}\")",
    "method": "Один и тот же объект используется во вложенных with — это реентерабельный менеджер. Уровень растёт при входе и уменьшается при выходе, поэтому после рекурсии он снова 0.",
    "tests": [
      {
        "input": "1",
        "expected": "уровень 1\nитоговый уровень: 0"
      },
      {
        "input": "3",
        "expected": "уровень 1\n  уровень 2\n    уровень 3\nитоговый уровень: 0"
      },
      {
        "input": "5",
        "expected": "уровень 1\n  уровень 2\n    уровень 3\n      уровень 4\n        уровень 5\nитоговый уровень: 0"
      }
    ]
  },
  {
    "q": "Напишите менеджер Stats, который считает, сколько раз в него входили, сколько блоков завершилось успешно и сколько — с ошибкой каждого типа. Менеджер подавляет любые исключения, наследники Exception. Для каждой введённой строки в блоке with stats вычислите 1000 // int(строка) и добавьте результат к общей сумме.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк — произвольный текст.\n\nВыходные данные:\nСтроки в таком порядке: всего: N, успешно: K, сумма: S, затем для каждого типа ошибки, который встретился, строка ИмяИсключения: количество — типы в алфавитном порядке.",
    "lang": "python",
    "solution": "class Stats:\n    def __init__(self):\n        self.total = 0\n        self.ok = 0\n        self.errors = {}\n\n    def __enter__(self):\n        self.total += 1\n        return self\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        if exc_type is None:\n            self.ok += 1\n            return False\n        if issubclass(exc_type, Exception):\n            name = exc_type.__name__\n            self.errors[name] = self.errors.get(name, 0) + 1\n            return True\n        return False\n\n\nstats = Stats()\ntotal = 0\nn = int(input())\nfor _ in range(n):\n    line = input()\n    with stats:\n        total += 1000 // int(line)\nprint(f\"всего: {stats.total}\")\nprint(f\"успешно: {stats.ok}\")\nprint(f\"сумма: {total}\")\nfor name in sorted(stats.errors):\n    print(f\"{name}: {stats.errors[name]}\")",
    "method": "Один объект-менеджер переиспользуется много раз и копит статистику в атрибутах. Ошибки подавляются только для наследников Exception — так не проглатываются KeyboardInterrupt и SystemExit. Типы печатаются через sorted для стабильного порядка.",
    "tests": [
      {
        "input": "5\n10\n0\nx\n3\n0",
        "expected": "всего: 5\nуспешно: 2\nсумма: 433\nValueError: 1\nZeroDivisionError: 2"
      },
      {
        "input": "2\n1\n2",
        "expected": "всего: 2\nуспешно: 2\nсумма: 1500"
      },
      {
        "input": "3\nа\nб\n0",
        "expected": "всего: 3\nуспешно: 0\nсумма: 0\nValueError: 2\nZeroDivisionError: 1"
      }
    ]
  },
  {
    "q": "Напишите менеджер Res(name): при входе он печатает открыт имя и возвращает себя, при выходе печатает закрыт имя. Если имя равно bad, __enter__ вместо открытия выбрасывает RuntimeError. Откройте три ресурса одним оператором with Res(a), Res(b), Res(c): и внутри напечатайте работа. Ошибку перехватите снаружи и напечатайте ошибка входа.\n\nВходные данные:\nОдна строка — три имени через пробел (среди них может быть слово bad).\n\nВыходные данные:\nСтроки, которые печатают менеджеры и программа, в порядке их появления.",
    "lang": "python",
    "solution": "class Res:\n    def __init__(self, name):\n        self.name = name\n\n    def __enter__(self):\n        if self.name == \"bad\":\n            raise RuntimeError(\"не удалось открыть\")\n        print(\"открыт\", self.name)\n        return self\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        print(\"закрыт\", self.name)\n        return False\n\n\na, b, c = input().split()\ntry:\n    with Res(a), Res(b), Res(c):\n        print(\"работа\")\nexcept RuntimeError:\n    print(\"ошибка входа\")",
    "method": "Несколько менеджеров в одном with — то же, что вложенные блоки. Если __enter__ какого-то из них падает, его __exit__ не вызывается, а уже открытые ресурсы закрываются в обратном порядке. Тело блока при этом не выполняется.",
    "tests": [
      {
        "input": "db file net",
        "expected": "открыт db\nоткрыт file\nоткрыт net\nработа\nзакрыт net\nзакрыт file\nзакрыт db"
      },
      {
        "input": "db bad net",
        "expected": "открыт db\nзакрыт db\nошибка входа"
      },
      {
        "input": "x y bad",
        "expected": "открыт x\nоткрыт y\nзакрыт y\nзакрыт x\nошибка входа"
      }
    ]
  },
  {
    "q": "Напишите менеджер Collector: в __enter__ он создаёт пустой список и возвращает именно его (а не себя), а в __exit__, если ошибки не было, сохраняет в атрибут result сумму элементов списка; если ошибка была — сохраняет в result None и не подавляет её. В блоке with Collector() as bag добавляйте в bag введённые числа. Если встретилась строка stop, выбросьте ValueError. Ошибку перехватите снаружи.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк: целые числа или слово stop.\n\nВыходные данные:\nДве строки: тип переменной bag (имя типа, например list) и значение атрибута result у менеджера.",
    "lang": "python",
    "solution": "class Collector:\n    def __enter__(self):\n        self.items = []\n        return self.items\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        if exc_type is None:\n            self.result = sum(self.items)\n        else:\n            self.result = None\n        return False\n\n\nn = int(input())\nlines = []\nfor _ in range(n):\n    lines.append(input())\n\nmanager = Collector()\ntry:\n    with manager as bag:\n        for line in lines:\n            if line == \"stop\":\n                raise ValueError(\"остановка\")\n            bag.append(int(line))\nexcept ValueError:\n    pass\nprint(type(bag).__name__)\nprint(manager.result)",
    "method": "В переменную после as попадает то, что вернул __enter__, — здесь это список. Чтобы потом прочитать атрибут result, менеджер нужно сохранить в переменную до with. __exit__ различает успех и ошибку по exc_type.",
    "tests": [
      {
        "input": "3\n1\n2\n3",
        "expected": "list\n6"
      },
      {
        "input": "3\n5\nstop\n7",
        "expected": "list\nNone"
      },
      {
        "input": "1\n-4",
        "expected": "list\n-4"
      }
    ]
  },
  {
    "q": "Смоделируйте два замка. SimpleLock — многоразовый, но не реентерабельный: повторный вход, пока замок захвачен, выбрасывает RuntimeError. ReentrantLock — реентерабельный: считает глубину входов. Напишите рекурсивную функцию nest(lock, depth), которая входит в with lock и, если depth > 1, вызывает nest(lock, depth - 1); на самом глубоком уровне она возвращает строку готово. Каждый замок считает успешные входы в атрибуте enters. Запустите функцию с выбранным замком: напечатайте готово или, если вылетел RuntimeError, напечатайте ошибка. Затем напечатайте число успешных входов и свободен ли замок.\n\nВходные данные:\nДве строки: тип замка (simple или reentrant) и глубина вложенности — целое число от 1 до 5.\n\nВыходные данные:\nТри строки: готово или ошибка; затем входов: N — сколько раз вход в замок прошёл успешно; затем свободен: True или свободен: False.",
    "lang": "python",
    "solution": "class SimpleLock:\n    def __init__(self):\n        self.locked = False\n        self.enters = 0\n\n    def __enter__(self):\n        if self.locked:\n            raise RuntimeError(\"уже захвачен\")\n        self.locked = True\n        self.enters += 1\n        return self\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        self.locked = False\n        return False\n\n    def is_free(self):\n        return not self.locked\n\n\nclass ReentrantLock:\n    def __init__(self):\n        self.depth = 0\n        self.enters = 0\n\n    def __enter__(self):\n        self.depth += 1\n        self.enters += 1\n        return self\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        self.depth -= 1\n        return False\n\n    def is_free(self):\n        return self.depth == 0\n\n\ndef nest(lock, depth):\n    with lock:\n        if depth > 1:\n            return nest(lock, depth - 1)\n        return \"готово\"\n\n\nkind = input()\ndepth = int(input())\nif kind == \"simple\":\n    lock = SimpleLock()\nelse:\n    lock = ReentrantLock()\ntry:\n    print(nest(lock, depth))\nexcept RuntimeError:\n    print(\"ошибка\")\nprint(f\"входов: {lock.enters}\")\nprint(f\"свободен: {lock.is_free()}\")",
    "method": "return внутри with всё равно вызывает __exit__, поэтому после рекурсии замок освобождён. У простого замка вложенный вход падает в __enter__ — его __exit__ не вызывается, но внешний вход уже состоялся, и его __exit__ снимает блокировку.",
    "tests": [
      {
        "input": "simple\n1",
        "expected": "готово\nвходов: 1\nсвободен: True"
      },
      {
        "input": "simple\n3",
        "expected": "ошибка\nвходов: 1\nсвободен: True"
      },
      {
        "input": "reentrant\n4",
        "expected": "готово\nвходов: 4\nсвободен: True"
      }
    ]
  }
],
    quiz: [
  {
    "q": "Что такое контекстный менеджер в Python?",
    "o": [
      "Любой объект, у класса которого есть методы __enter__ и __exit__",
      "Только объект, который вернула функция open()",
      "Объект, унаследованный от специального класса ContextManager",
      "Функция, которую вызывают внутри блока with"
    ],
    "a": 0,
    "e": "Это протокол: достаточно двух методов у класса, базовый класс не нужен."
  },
  {
    "q": "Что попадает в переменную после as в записи with M() as x?",
    "o": [
      "Сам объект M()",
      "Значение, которое вернул метод __enter__",
      "Значение, которое вернул __exit__",
      "Всегда None"
    ],
    "a": 1,
    "e": "as получает результат __enter__. Часто это self, но может быть и другой объект."
  },
  {
    "q": "Какие аргументы получает __exit__, если блок завершился без ошибки?",
    "o": [
      "Ни одного аргумента",
      "Тип исключения Exception и пустые строки",
      "Три значения None",
      "Только self"
    ],
    "a": 2,
    "e": "При успешном завершении exc_type, exc_value и traceback равны None."
  },
  {
    "q": "Что произойдёт, если __exit__ вернёт True после исключения в блоке?",
    "o": [
      "Исключение полетит дальше",
      "Блок with выполнится заново",
      "Python выполнит оставшиеся строки блока",
      "Исключение будет подавлено, программа продолжится после блока with"
    ],
    "a": 3,
    "e": "Истинный результат подавляет исключение; оставшиеся строки блока не выполняются, работа продолжается после with."
  },
  {
    "q": "Метод __exit__ ничего не возвращает (нет return). Что будет с исключением из блока?",
    "o": [
      "Оно будет подавлено",
      "Оно полетит дальше, потому что None — ложное значение",
      "Возникнет TypeError",
      "Python выведет предупреждение и продолжит"
    ],
    "a": 1,
    "e": "Отсутствие return означает None, а None — ложь, поэтому исключение не подавляется."
  },
  {
    "q": "Что произойдёт, если исключение возникло внутри __enter__?",
    "o": [
      "__exit__ не вызывается, тело блока не выполняется",
      "Сначала выполнится тело блока, потом __exit__",
      "__exit__ вызывается с этим исключением",
      "Исключение автоматически подавляется"
    ],
    "a": 0,
    "e": "Вход не состоялся, поэтому и выход не вызывается. __enter__ должен сам убирать за собой при неудаче."
  },
  {
    "q": "В каком порядке выходят менеджеры в with A() as a, B() as b:?",
    "o": [
      "Сначала A, потом B",
      "В случайном порядке",
      "Сначала B, потом A",
      "Одновременно"
    ],
    "a": 2,
    "e": "Это равносильно вложенным with: последний вошедший выходит первым."
  },
  {
    "q": "Вызывается ли __exit__, если внутри блока with выполняется return?",
    "o": [
      "Нет, return сразу завершает функцию",
      "Да, __exit__ вызывается при любом выходе из блока",
      "Только если __exit__ возвращает True",
      "Только если блок находится в цикле"
    ],
    "a": 1,
    "e": "return, break, continue и исключения — всё это выход из блока, и __exit__ срабатывает в каждом случае."
  },
  {
    "q": "Почему не работает b.__enter__ = ...; b.__exit__ = ...; with b: для обычного объекта?",
    "o": [
      "Потому что атрибуты с подчёркиваниями запрещены",
      "Потому что lambda нельзя использовать как метод",
      "Потому что with работает только с файлами",
      "Потому что Python ищет __enter__ и __exit__ у класса объекта, а не у самого объекта"
    ],
    "a": 3,
    "e": "Магические методы ищутся у типа, поэтому методы, записанные в сам объект, игнорируются."
  },
  {
    "q": "Как правильно поступить в __exit__, если вы хотите прибраться, но не скрывать ошибку?",
    "o": [
      "Выполнить очистку и вернуть False (или ничего не вернуть)",
      "Выполнить очистку и вернуть True",
      "Написать raise exc_value",
      "Вызвать __enter__ ещё раз"
    ],
    "a": 0,
    "e": "Ложный результат оставляет исключение как есть; повторно выбрасывать его вручную не нужно."
  }
]
  },
  {
    id: "pya-8-2",
    body: `## Зачем нужен contextlib
В прошлом уроке каждый контекстный менеджер был классом с двумя методами. Это честный и гибкий способ, но для простых случаев он многословен: ради «напечатать до, напечатать после» приходится писать класс, \`__init__\`, \`__enter__\`, \`__exit__\` с тремя параметрами. Модуль стандартной библиотеки **contextlib** решает эту проблему: он даёт декоратор, превращающий обычную функцию-генератор в контекстный менеджер, и набор готовых менеджеров для частых задач.

Модуль подключается как обычно; можно импортировать только нужные имена:

\`\`\`python
from contextlib import contextmanager, suppress, closing, ExitStack, redirect_stdout, nullcontext
\`\`\`

Во второй части урока мы поговорим об **управлении ресурсами** в целом: какие ресурсы бывают, как гарантировать их освобождение и в каком порядке это делать.

## Контекстные менеджеры через contextlib
### @contextmanager: менеджер из генератора
Декоратор \`contextmanager\` принимает функцию-генератор, в которой ровно один \`yield\`. Всё, что написано **до** \`yield\`, работает как \`__enter__()\`, значение после \`yield\` попадает в переменную после \`as\`, а всё, что **после** \`yield\`, работает как \`__exit__()\`.

\`\`\`python
from contextlib import contextmanager


@contextmanager
def tag(name):
    print(f"<{name}>")
    yield
    print(f"</{name}>")


with tag("b"):
    print("жирный текст")
# <b>
# жирный текст
# </b>
\`\`\`

Как это устроено внутри? \`tag("b")\` не выполняет тело функции, а создаёт объект-менеджер. При входе в \`with\` он вызывает \`next()\` у генератора — код выполняется до \`yield\` и замирает. При выходе менеджер «будит» генератор снова, и выполняется остаток функции. Вы уже знаете из уроков о генераторах, что генератор умеет приостанавливаться на \`yield\` — здесь именно это и используется.

Значение после \`yield\` — это то, что получит \`as\`:

\`\`\`python
from contextlib import contextmanager


@contextmanager
def collector():
    items = []
    yield items
    print("собрано:", items)


with collector() as bag:
    bag.append(1)
    bag.append(2)
# собрано: [1, 2]
\`\`\`

### Обязательный try/finally
Самая важная деталь. Если в блоке \`with\` произошло исключение, менеджер **выбрасывает его внутри генератора, прямо в точке \`yield\`** (с помощью метода \`throw()\`, который вы видели в уроке про send/throw/close). Значит, код после \`yield\` при ошибке просто не выполнится — если не обернуть \`yield\` в \`try/finally\`:

\`\`\`python
from contextlib import contextmanager


@contextmanager
def bad_resource():
    print("получили ресурс")
    yield
    print("освободили ресурс")      # при ошибке сюда не дойдём!


@contextmanager
def good_resource():
    print("получили ресурс")
    try:
        yield
    finally:
        print("освободили ресурс")  # выполнится всегда


for make in (bad_resource, good_resource):
    try:
        with make():
            raise ValueError("сбой")
    except ValueError:
        print("ошибка поймана")
# получили ресурс
# ошибка поймана
# получили ресурс
# освободили ресурс
# ошибка поймана
\`\`\`

> Правило: в любом менеджере на \`@contextmanager\`, который что-то освобождает или восстанавливает, \`yield\` стоит внутри \`try\`, а очистка — в \`finally\`.

### Обработка и подавление исключений в генераторе
Раз исключение появляется в точке \`yield\`, его можно перехватить обычным \`try/except\`. Если генератор перехватил ошибку и не выбросил её снова, исключение **подавлено** — это аналог \`return True\` в \`__exit__()\`. Если нужно что-то сделать и пропустить ошибку дальше, пишут \`raise\` без аргументов:

\`\`\`python
from contextlib import contextmanager


@contextmanager
def ignore_value_errors(log):
    try:
        yield
    except ValueError as e:
        log.append(type(e).__name__)   # перехватили — значит, подавили


log = []
for text in ["5", "пять", "7"]:
    with ignore_value_errors(log):
        print(int(text) * 2)
print(log)
# 10
# 14
# ['ValueError']


@contextmanager
def rollback(data):
    backup = dict(data)
    try:
        yield data
    except Exception:
        data.clear()
        data.update(backup)
        raise                          # откатили и пропустили ошибку дальше
\`\`\`

### Ограничения @contextmanager
- В генераторе должен выполниться **ровно один** \`yield\`. Если генератор закончится, не дойдя до \`yield\`, при входе будет \`RuntimeError: generator didn't yield\`; если после выхода он снова дойдёт до \`yield\`, будет \`RuntimeError: generator didn't stop\`.
- Менеджер одноразовый: каждый вызов \`tag("b")\` создаёт новый объект, и войти в один и тот же объект дважды нельзя. Просто вызывайте функцию заново для каждого \`with\`.
- Если менеджеру нужно хранить много состояния, предоставлять методы или быть реентерабельным, класс удобнее.

### Менеджер как декоратор
Объекты, созданные через \`@contextmanager\`, можно использовать ещё и как **декоратор**: тогда всё тело функции выполняется «внутри with». Это даёт класс \`ContextDecorator\`, от которого такие менеджеры унаследованы:

\`\`\`python
from contextlib import contextmanager


@contextmanager
def section(title):
    print(f"--- {title} ---")
    try:
        yield
    finally:
        print("--- конец ---")


@section("отчёт")
def report():
    print("всё хорошо")


report()
# --- отчёт ---
# всё хорошо
# --- конец ---
\`\`\`

Свой класс-менеджер тоже можно сделать таким: достаточно унаследовать его от \`contextlib.ContextDecorator\`.

### suppress: молча пропустить ошибку
\`suppress(*исключения)\` подавляет перечисленные типы исключений — и только их. Это короткая замена конструкции \`try: ... except X: pass\`:

\`\`\`python
from contextlib import suppress

data = {"a": 1}
with suppress(KeyError):
    del data["нет такого"]
print("продолжаем")
# продолжаем

total = 0
for text in ["3", "x", "4"]:
    with suppress(ValueError):
        total += int(text)
print(total)
# 7
\`\`\`

Помните то же правило, что и с \`__exit__()\`: после ошибки остаток блока не выполняется. И не злоупотребляйте: \`suppress(Exception)\` прячет любые баги. Используйте его, когда ошибка действительно ожидаема и не важна — например, «удалить файл, если он есть».

### closing: вызвать close() в конце
Многие объекты умеют закрываться методом \`close()\`, но не являются контекстными менеджерами. \`closing(obj)\` оборачивает такой объект: при входе возвращает сам \`obj\`, при выходе вызывает \`obj.close()\`:

\`\`\`python
from contextlib import closing


class Connection:
    def __init__(self, host):
        self.host = host
        print("подключение к", self.host)

    def query(self, sql):
        return f"результат «{sql}»"

    def close(self):
        print("соединение закрыто")


with closing(Connection("db.local")) as conn:
    print(conn.query("SELECT 1"))
# подключение к db.local
# результат «SELECT 1»
# соединение закрыто
\`\`\`

Классический пример из стандартной библиотеки — соединение \`sqlite3\`. Его собственный \`with conn:\` управляет **транзакцией** (фиксирует изменения или откатывает их при ошибке), но **не закрывает** соединение. Чтобы закрыть, используют \`closing\`:

\`\`\`python
import sqlite3
from contextlib import closing

with closing(sqlite3.connect(":memory:")) as conn:
    with conn:                                      # транзакция
        conn.execute("CREATE TABLE t (x INTEGER)")
        conn.execute("INSERT INTO t VALUES (42)")
    print(conn.execute("SELECT x FROM t").fetchone())
# (42,)
\`\`\`

### nullcontext: менеджер, который ничего не делает
Иногда менеджер нужен не всегда: например, замок нужен только при работе с общими данными, а вывод в тег — только по флагу. Чтобы не писать один и тот же код дважды (с \`with\` и без), используют \`nullcontext(значение)\`: при входе он просто возвращает значение (по умолчанию \`None\`) и ничего не делает при выходе.

\`\`\`python
from contextlib import contextmanager, nullcontext


@contextmanager
def tag(name):
    print(f"<{name}>")
    try:
        yield
    finally:
        print(f"</{name}>")


def show(text, bold):
    if bold:
        manager = tag("b")
    else:
        manager = nullcontext()
    with manager:
        print(text)


show("важно", True)
show("обычно", False)
# <b>
# важно
# </b>
# обычно
\`\`\`

Ещё один частый приём: функция принимает либо имя файла, либо уже открытый файл. Если пришёл открытый файл, закрывать его не наша забота — оборачиваем его в \`nullcontext(f)\`, и код дальше один для обоих случаев.

### redirect_stdout и redirect_stderr: перехват вывода
\`print()\` пишет в стандартный вывод — объект \`sys.stdout\`. Менеджер \`redirect_stdout(цель)\` на время блока подменяет \`sys.stdout\` на другой объект с методом \`write\`, а при выходе возвращает настоящий. Чаще всего цель — \`io.StringIO\` из модуля \`io\`: это «файл в памяти», в который можно писать как в файл, а потом получить весь текст методом \`getvalue()\`.

\`\`\`python
import io
from contextlib import redirect_stdout


def noisy():
    print("строка 1")
    print("строка 2")


buffer = io.StringIO()
with redirect_stdout(buffer):
    noisy()                 # на экран ничего не попадёт
text = buffer.getvalue()
print(repr(text))
print(len(text.splitlines()))
# 'строка 1\\nстрока 2\\n'
# 2
\`\`\`

Так перехватывают вывод чужих функций, которые печатают, вместо того чтобы возвращать результат, — например, в тестах. \`redirect_stderr\` делает то же для потока ошибок \`sys.stderr\`. Помните, что подмена глобальная: на время блока весь \`print\` программы уходит в буфер.

### ExitStack: динамический набор менеджеров
Что делать, если количество ресурсов заранее неизвестно — например, нужно открыть все файлы из списка? Написать заранее нужное число \`with\` нельзя. Для этого есть \`ExitStack\` — «стек выходов». Он сам является контекстным менеджером и собирает внутри другие:

- \`stack.enter_context(cm)\` — входит в менеджер \`cm\`, возвращает результат его \`__enter__()\` и запоминает, что при выходе нужно вызвать его \`__exit__()\`;
- \`stack.callback(функция, *аргументы)\` — регистрирует произвольную функцию очистки;
- при выходе из \`with ExitStack()\` всё зарегистрированное вызывается **в обратном порядке**, даже при ошибке.

\`\`\`python
from contextlib import ExitStack, contextmanager


@contextmanager
def resource(name):
    print("открыт", name)
    try:
        yield name.upper()
    finally:
        print("закрыт", name)


names = ["a", "b", "c"]
with ExitStack() as stack:
    opened = []
    for name in names:
        opened.append(stack.enter_context(resource(name)))
    stack.callback(print, "финальная уборка")
    print("работаем с", opened)
# открыт a
# открыт b
# открыт c
# работаем с ['A', 'B', 'C']
# финальная уборка
# закрыт c
# закрыт b
# закрыт a
\`\`\`

Если при открытии очередного ресурса случится ошибка, \`ExitStack\` закроет все уже открытые — точно как вложенные \`with\`.

Есть ещё приём «всё или ничего» — метод \`pop_all()\`. Он переносит все зарегистрированные действия в **новый** \`ExitStack\` и очищает текущий. Типичное применение: открыть несколько ресурсов, и если всё получилось — забрать их «на потом», а если нет — закрыть открытое:

\`\`\`python
from contextlib import ExitStack, contextmanager


@contextmanager
def resource(name):
    print("открыт", name)
    try:
        yield name
    finally:
        print("закрыт", name)


def open_all(names):
    with ExitStack() as stack:
        for name in names:
            stack.enter_context(resource(name))
        return stack.pop_all()    # успех: уборку забираем с собой


later = open_all(["x", "y"])
print("ресурсы ещё открыты")
later.close()                     # закрываем, когда они больше не нужны
# открыт x
# открыт y
# ресурсы ещё открыты
# закрыт y
# закрыт x
\`\`\`

### Другие инструменты модуля
- \`contextlib.chdir(путь)\` (Python 3.11+) — временно меняет текущую папку и возвращает прежнюю.
- \`contextlib.AbstractContextManager\` — базовый класс, у которого \`__enter__()\` уже возвращает \`self\`; достаточно написать \`__exit__()\`.
- \`contextlib.asynccontextmanager\` и \`AsyncExitStack\` — то же самое для асинхронного кода (\`async with\`), о нём поговорим в блоке про asyncio.

## Управление ресурсами
### Что такое ресурс
**Ресурс** — всё, что программа берёт у системы или у другой части программы на время и обязана вернуть: открытые файлы, сетевые соединения, соединения с базой данных, замки, временные файлы и папки, изменённые глобальные настройки, подменённый \`sys.stdout\`. Ресурсы ограничены: у процесса есть лимит открытых файлов, у базы — лимит соединений, а не отпущенный замок навсегда заблокирует другие части программы.

Главный принцип: **получение и освобождение ресурса должны быть связаны**, так чтобы освобождение произошло при любом исходе. В Python для этого есть два инструмента: \`try/finally\` и \`with\`. Контекстный менеджер — это \`try/finally\`, упакованный в объект, который можно переиспользовать.

\`\`\`python
f = open("data.txt", "w", encoding="utf-8")
try:
    f.write("привет")
finally:
    f.close()

# то же самое короче и надёжнее
with open("data.txt", "w", encoding="utf-8") as f:
    f.write("привет")
\`\`\`

### Ресурсы стандартной библиотеки — уже менеджеры
Многие объекты стандартной библиотеки сами являются контекстными менеджерами, и правильный способ работы с ними — \`with\`:

- файлы из \`open()\` — закрываются при выходе;
- \`threading.Lock()\` — захватывается при входе и отпускается при выходе (о потоках — в отдельном блоке);
- \`sqlite3\`-соединение — \`with conn:\` фиксирует или откатывает транзакцию (но не закрывает соединение — для этого \`closing\`);
- \`tempfile.TemporaryDirectory()\` — создаёт временную папку и удаляет её со всем содержимым при выходе;
- \`decimal.localcontext()\` — временно меняет точность вычислений с \`Decimal\`.

### Порядок освобождения
Ресурсы освобождаются в порядке, **обратном** получению: последний полученный — первым отпущенным (принцип стека, LIFO). Вложенные \`with\`, несколько менеджеров в одном \`with\` и \`ExitStack\` делают это автоматически. Если писать очистку вручную, этот порядок легко нарушить — ещё одна причина пользоваться менеджерами.

### Как выбрать инструмент
- Один стандартный ресурс — просто \`with\` (файл, замок, соединение).
- Объект с \`close()\`, но без протокола — \`closing\`.
- Своя пара «до/после» в пару строк — функция с \`@contextmanager\` и \`try/finally\`.
- Менеджер с большим состоянием, методами или повторным входом — класс с \`__enter__\`/\`__exit__\`.
- Заранее неизвестное число ресурсов или условная очистка — \`ExitStack\`.
- Менеджер нужен не всегда — \`nullcontext\`.
- Ожидаемую и неважную ошибку нужно пропустить — \`suppress\`.

### Типичные ошибки
- Нет \`try/finally\` вокруг \`yield\` — при ошибке очистка не выполняется.
- Ресурс используется **после** выхода из \`with\`: например, файл читают после блока, а он уже закрыт (\`ValueError: I/O operation on closed file\`).
- Функция возвращает объект, который зависит от закрытого ресурса, — например, ленивый генератор строк файла, возвращённый из \`with open(...)\`.
- Думают, что \`with sqlite3.connect(...) as conn:\` закрывает соединение. Он только завершает транзакцию.
- Используют \`suppress(Exception)\` и теряют информацию о настоящих ошибках.
- Забывают, что \`redirect_stdout\` меняет вывод всей программы, а не одной функции.

## Итоги
- \`@contextmanager\` превращает генератор с одним \`yield\` в менеджер: до \`yield\` — вход, после — выход; \`yield\` оборачивают в \`try/finally\`.
- Перехваченное в генераторе исключение подавлено; \`raise\` без аргументов пропускает его дальше.
- \`suppress\` — подавить ожидаемые исключения, \`closing\` — вызвать \`close()\`, \`nullcontext\` — менеджер-заглушка, \`redirect_stdout\` — перехват \`print\`.
- \`ExitStack\` управляет заранее неизвестным числом менеджеров и колбэков и освобождает всё в обратном порядке; \`pop_all()\` позволяет передать ответственность дальше.
- Ресурс нужно освобождать при любом исходе и в обратном порядке получения; \`with\` и \`contextlib\` делают это надёжно и коротко.`,
    tasks: [
  {
    "q": "С помощью декоратора contextmanager напишите функцию-менеджер tag(name), которая при входе печатает <name>, а при выходе — </name> (закрывающий тег печатается в finally). Оберните текст в теги из входных данных, вложив блоки with друг в друга: первый тег — самый внешний.\n\nВходные данные:\nВ первой строке — имена тегов через пробел (от 1 до 5 имён). Во второй строке — текст.\n\nВыходные данные:\nОткрывающие теги по одному в строке (от внешнего к внутреннему), затем текст, затем закрывающие теги (от внутреннего к внешнему).",
    "lang": "python",
    "solution": "from contextlib import contextmanager\n\n\n@contextmanager\ndef tag(name):\n    print(f\"<{name}>\")\n    try:\n        yield\n    finally:\n        print(f\"</{name}>\")\n\n\ndef wrap(names, text):\n    if not names:\n        print(text)\n        return\n    with tag(names[0]):\n        wrap(names[1:], text)\n\n\nnames = input().split()\ntext = input()\nwrap(names, text)",
    "method": "Код до yield работает как вход, после — как выход. Произвольное число вложенных with удобно получить рекурсией: функция открывает первый тег и вызывает себя для остальных. Закрывающие теги печатаются в обратном порядке автоматически.",
    "tests": [
      {
        "input": "b\nтекст",
        "expected": "<b>\nтекст\n</b>"
      },
      {
        "input": "html body p\nабзац",
        "expected": "<html>\n<body>\n<p>\nабзац\n</p>\n</body>\n</html>"
      },
      {
        "input": "ul li\nпункт списка",
        "expected": "<ul>\n<li>\nпункт списка\n</li>\n</ul>"
      }
    ]
  },
  {
    "q": "Прочитайте строки и сложите все, которые являются целыми числами. Для пропуска некорректных строк используйте contextlib.suppress(ValueError) — без try/except. Отдельно посчитайте, сколько строк было пропущено.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк — произвольный текст.\n\nВыходные данные:\nДве строки: сумма: S и пропущено: K.",
    "lang": "python",
    "solution": "from contextlib import suppress\n\nn = int(input())\ntotal = 0\ngood = 0\nfor _ in range(n):\n    line = input()\n    with suppress(ValueError):\n        total += int(line)\n        good += 1\nprint(f\"сумма: {total}\")\nprint(f\"пропущено: {n - good}\")",
    "method": "suppress подавляет только ValueError. Если int() упал, строки после него в блоке не выполнятся, поэтому good увеличивается только для корректных чисел.",
    "tests": [
      {
        "input": "4\n10\nабв\n-3\n2.5",
        "expected": "сумма: 7\nпропущено: 2"
      },
      {
        "input": "2\n1\n1",
        "expected": "сумма: 2\nпропущено: 0"
      },
      {
        "input": "3\nx\ny\n9",
        "expected": "сумма: 9\nпропущено: 2"
      }
    ]
  },
  {
    "q": "Функция countdown(n) печатает числа от n до 1, каждое в своей строке, а затем строку старт!. Перехватите весь её вывод в io.StringIO с помощью redirect_stdout и не показывайте его на экране. Затем напечатайте: сколько строк функция вывела, последнюю выведенную строку и все перехваченные строки в одну строку через запятую с пробелом.\n\nВходные данные:\nОдна строка — целое число n (от 1 до 9).\n\nВыходные данные:\nТри строки: строк: K, последняя: ТЕКСТ, затем перехваченные строки через «, ».",
    "lang": "python",
    "solution": "import io\nfrom contextlib import redirect_stdout\n\n\ndef countdown(n):\n    for i in range(n, 0, -1):\n        print(i)\n    print(\"старт!\")\n\n\nn = int(input())\nbuffer = io.StringIO()\nwith redirect_stdout(buffer):\n    countdown(n)\nlines = buffer.getvalue().splitlines()\nprint(f\"строк: {len(lines)}\")\nprint(f\"последняя: {lines[-1]}\")\nprint(\", \".join(lines))",
    "method": "redirect_stdout подменяет sys.stdout на время блока, поэтому print внутри countdown пишет в буфер. getvalue() возвращает весь текст, splitlines() делит его на строки. После блока print снова печатает на экран.",
    "tests": [
      {
        "input": "3",
        "expected": "строк: 4\nпоследняя: старт!\n3, 2, 1, старт!"
      },
      {
        "input": "1",
        "expected": "строк: 2\nпоследняя: старт!\n1, старт!"
      },
      {
        "input": "5",
        "expected": "строк: 6\nпоследняя: старт!\n5, 4, 3, 2, 1, старт!"
      }
    ]
  },
  {
    "q": "Напишите менеджер errors_to(log) на основе contextmanager: он перехватывает исключения ValueError и ZeroDivisionError внутри блока, добавляет имя типа ошибки в список log и подавляет её. Другие ошибки он не трогает. Для каждой строки выполните в блоке with errors_to(log): печать 120 // int(строка). Если в строке слово key, вместо деления выполните обращение к несуществующему ключу словаря — эту ошибку (KeyError) перехватите внешним try/except и напечатайте KeyError снаружи.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк — произвольный текст.\n\nВыходные данные:\nРезультаты делений и сообщения KeyError снаружи в порядке строк; затем строка журнал: и через пробел имена типов из log (или журнал: пусто, если ошибок не было).",
    "lang": "python",
    "solution": "from contextlib import contextmanager\n\n\n@contextmanager\ndef errors_to(log):\n    try:\n        yield\n    except (ValueError, ZeroDivisionError) as e:\n        log.append(type(e).__name__)\n\n\nlog = []\nn = int(input())\nfor _ in range(n):\n    line = input()\n    try:\n        with errors_to(log):\n            if line == \"key\":\n                {}[\"нет\"]\n            print(120 // int(line))\n    except KeyError:\n        print(\"KeyError снаружи\")\nif log:\n    print(\"журнал: \" + \" \".join(log))\nelse:\n    print(\"журнал: пусто\")",
    "method": "Исключение из блока появляется в генераторе в точке yield. Перехваченная там ошибка подавлена, а тип, не указанный в except, проходит дальше и ловится снаружи.",
    "tests": [
      {
        "input": "5\n4\n0\nа\nkey\n7",
        "expected": "30\nKeyError снаружи\n17\nжурнал: ZeroDivisionError ValueError"
      },
      {
        "input": "2\n12\n-5",
        "expected": "10\n-24\nжурнал: пусто"
      },
      {
        "input": "3\nkey\n0\n0",
        "expected": "KeyError снаружи\nжурнал: ZeroDivisionError ZeroDivisionError"
      }
    ]
  },
  {
    "q": "Дан класс Connection: конструктор печатает подключение к ХОСТ, метод query(text) возвращает строку ответ на ТЕКСТ, метод close() печатает отключение от ХОСТ. Класс не является контекстным менеджером. Используйте contextlib.closing, чтобы соединение закрывалось автоматически. Выполните запросы; если запрос равен fail, внутри блока выбросьте RuntimeError, перехватите его снаружи и напечатайте сбой. Соединение должно закрыться и в этом случае.\n\nВходные данные:\nВ первой строке — имя хоста. Во второй — запросы через пробел (от 1 до 5 слов).\n\nВыходные данные:\nСтроки в порядке появления: подключение, ответы на запросы (по одному в строке), отключение и при ошибке — строка сбой.",
    "lang": "python",
    "solution": "from contextlib import closing\n\n\nclass Connection:\n    def __init__(self, host):\n        self.host = host\n        print(\"подключение к\", host)\n\n    def query(self, text):\n        return f\"ответ на {text}\"\n\n    def close(self):\n        print(\"отключение от\", self.host)\n\n\nhost = input()\nqueries = input().split()\ntry:\n    with closing(Connection(host)) as conn:\n        for q in queries:\n            if q == \"fail\":\n                raise RuntimeError(\"ошибка запроса\")\n            print(conn.query(q))\nexcept RuntimeError:\n    print(\"сбой\")",
    "method": "closing(obj) при входе возвращает сам объект, а при выходе вызывает obj.close() — в любом случае. Исключение не подавляется, поэтому сбой печатается после отключения.",
    "tests": [
      {
        "input": "db.local\nusers orders",
        "expected": "подключение к db.local\nответ на users\nответ на orders\nотключение от db.local"
      },
      {
        "input": "api\nping fail pong",
        "expected": "подключение к api\nответ на ping\nотключение от api\nсбой"
      },
      {
        "input": "x\nfail",
        "expected": "подключение к x\nотключение от x\nсбой"
      }
    ]
  },
  {
    "q": "Напишите функцию show(words, mode). Если mode равен upper, вывод слов идёт внутри менеджера section, созданного через contextmanager, — он печатает === перед блоком и === после; если mode равен plain, используется nullcontext() и рамки нет. Внутри блока печатаются слова по одному в строке (в режиме upper — заглавными буквами). Код печати слов должен быть написан один раз, в одном блоке with.\n\nВходные данные:\nДве строки: режим (upper или plain) и слова через пробел.\n\nВыходные данные:\nСлова по одному в строке; в режиме upper — заглавными и в рамке из строк === сверху и снизу.",
    "lang": "python",
    "solution": "from contextlib import contextmanager, nullcontext\n\n\n@contextmanager\ndef section():\n    print(\"===\")\n    try:\n        yield str.upper\n    finally:\n        print(\"===\")\n\n\ndef show(words, mode):\n    if mode == \"upper\":\n        manager = section()\n    else:\n        manager = nullcontext(str)\n    with manager as convert:\n        for w in words:\n            print(convert(w))\n\n\nmode = input()\nwords = input().split()\nshow(words, mode)",
    "method": "nullcontext(значение) ничего не делает и при входе возвращает значение. Здесь оба менеджера возвращают функцию-преобразователь: section — str.upper, nullcontext — str. Благодаря этому тело with одно для обоих режимов.",
    "tests": [
      {
        "input": "upper\nпривет мир",
        "expected": "===\nПРИВЕТ\nМИР\n==="
      },
      {
        "input": "plain\nпривет мир",
        "expected": "привет\nмир"
      },
      {
        "input": "upper\nok",
        "expected": "===\nOK\n==="
      }
    ]
  },
  {
    "q": "Напишите менеджер resource(name) на основе contextmanager: при входе печатает открыт имя и возвращает имя в верхнем регистре, при выходе (в finally) печатает закрыт имя. С помощью ExitStack откройте все ресурсы из входных данных, соберите полученные значения в список, зарегистрируйте через callback печать строки уборка, затем внутри блока напечатайте значения через пробел.\n\nВходные данные:\nОдна строка — имена ресурсов через пробел (от 1 до 6).\n\nВыходные данные:\nСтроки открыт для каждого ресурса по порядку, строка со значениями через пробел, строка уборка, затем строки закрыт в обратном порядке.",
    "lang": "python",
    "solution": "from contextlib import ExitStack, contextmanager\n\n\n@contextmanager\ndef resource(name):\n    print(\"открыт\", name)\n    try:\n        yield name.upper()\n    finally:\n        print(\"закрыт\", name)\n\n\nnames = input().split()\nwith ExitStack() as stack:\n    values = []\n    for name in names:\n        values.append(stack.enter_context(resource(name)))\n    stack.callback(print, \"уборка\")\n    print(\" \".join(values))",
    "method": "enter_context входит в менеджер и возвращает результат входа, а ExitStack запоминает выход. При выходе из стека всё вызывается в обратном порядке регистрации: callback зарегистрирован последним, поэтому выполняется первым.",
    "tests": [
      {
        "input": "a b c",
        "expected": "открыт a\nоткрыт b\nоткрыт c\nA B C\nуборка\nзакрыт c\nзакрыт b\nзакрыт a"
      },
      {
        "input": "db",
        "expected": "открыт db\nDB\nуборка\nзакрыт db"
      },
      {
        "input": "x y",
        "expected": "открыт x\nоткрыт y\nX Y\nуборка\nзакрыт y\nзакрыт x"
      }
    ]
  },
  {
    "q": "Функция open_all(names) должна открыть все ресурсы «всё или ничего». Ресурс — менеджер resource(name) на основе contextmanager: при входе печатает открыт имя, при выходе — закрыт имя, а если имя начинается с !, при входе выбрасывает OSError, ничего не напечатав. Внутри open_all используйте ExitStack: откройте ресурсы и при успехе верните stack.pop_all(). Основная программа вызывает open_all; при успехе печатает все открыты, а затем закрывает ресурсы методом close() у полученного объекта; при OSError печатает не удалось.\n\nВходные данные:\nОдна строка — имена ресурсов через пробел (от 1 до 5).\n\nВыходные данные:\nСтроки в порядке появления.",
    "lang": "python",
    "solution": "from contextlib import ExitStack, contextmanager\n\n\n@contextmanager\ndef resource(name):\n    if name.startswith(\"!\"):\n        raise OSError(\"нет доступа\")\n    print(\"открыт\", name)\n    try:\n        yield name\n    finally:\n        print(\"закрыт\", name)\n\n\ndef open_all(names):\n    with ExitStack() as stack:\n        for name in names:\n            stack.enter_context(resource(name))\n        return stack.pop_all()\n\n\nnames = input().split()\ntry:\n    later = open_all(names)\nexcept OSError:\n    print(\"не удалось\")\nelse:\n    print(\"все открыты\")\n    later.close()",
    "method": "Если очередной ресурс не открылся, ExitStack при выходе из блока закрывает уже открытые в обратном порядке. При успехе pop_all() переносит действия выхода в новый стек, и обычный выход из with ничего не закрывает — ресурсы закроет later.close().",
    "tests": [
      {
        "input": "a b c",
        "expected": "открыт a\nоткрыт b\nоткрыт c\nвсе открыты\nзакрыт c\nзакрыт b\nзакрыт a"
      },
      {
        "input": "a !b c",
        "expected": "открыт a\nзакрыт a\nне удалось"
      },
      {
        "input": "!x",
        "expected": "не удалось"
      }
    ]
  },
  {
    "q": "Создайте в памяти базу sqlite3 (sqlite3.connect(\":memory:\")) с таблицей items(name TEXT, qty INTEGER), соединение закрывайте через closing. Каждую операцию выполняйте в своей транзакции with conn:. Операция add имя количество добавляет строку; если количество отрицательное, после вставки выбросите ValueError внутри транзакции — вставка должна откатиться (перехватите ошибку снаружи и напечатайте отклонено имя). В конце выведите содержимое таблицы.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк: add, имя и целое количество через пробел.\n\nВыходные данные:\nСтроки отклонено для отклонённых операций в порядке появления; затем строка всего: K (число строк в таблице); затем строки таблицы в формате имя количество, отсортированные по имени.",
    "lang": "python",
    "solution": "import sqlite3\nfrom contextlib import closing\n\nwith closing(sqlite3.connect(\":memory:\")) as conn:\n    with conn:\n        conn.execute(\"CREATE TABLE items (name TEXT, qty INTEGER)\")\n    n = int(input())\n    for _ in range(n):\n        op, name, qty = input().split()\n        qty = int(qty)\n        try:\n            with conn:\n                conn.execute(\"INSERT INTO items VALUES (?, ?)\", (name, qty))\n                if qty < 0:\n                    raise ValueError(\"отрицательное количество\")\n        except ValueError:\n            print(\"отклонено\", name)\n    rows = conn.execute(\"SELECT name, qty FROM items ORDER BY name\").fetchall()\n    print(f\"всего: {len(rows)}\")\n    for name, qty in rows:\n        print(name, qty)",
    "method": "with conn: у соединения sqlite3 фиксирует транзакцию при успехе и откатывает её при исключении, но не закрывает соединение и не подавляет ошибку. Закрытие обеспечивает closing. Порядок вывода фиксирует ORDER BY.",
    "tests": [
      {
        "input": "3\nadd apple 5\nadd pear -2\nadd banana 3",
        "expected": "отклонено pear\nвсего: 2\napple 5\nbanana 3"
      },
      {
        "input": "1\nadd x 1",
        "expected": "всего: 1\nx 1"
      },
      {
        "input": "2\nadd a -1\nadd b -1",
        "expected": "отклонено a\nотклонено b\nвсего: 0"
      }
    ]
  },
  {
    "q": "Напишите менеджер override(settings, changes) на основе contextmanager. На время блока он применяет к словарю settings изменения из словаря changes, а при выходе (даже при ошибке) восстанавливает словарь: старым ключам возвращает прежние значения, а ключи, которых раньше не было, удаляет. Возьмите исходные настройки, затем два набора изменений: первый примените во внешнем блоке, второй — во вложенном. Во вложенном блоке напечатайте настройки, затем выбросьте RuntimeError; перехватите её между внешним и вложенным блоками, после чего во внешнем блоке снова напечатайте настройки. После всех блоков напечатайте настройки ещё раз. Печать настроек: пары ключ=значение через пробел, ключи по алфавиту.\n\nВходные данные:\nТри строки: исходные настройки, первые изменения, вторые изменения — каждая в формате ключ=значение через пробел (значения — строки без пробелов; строка изменений может содержать от 1 до 4 пар).\n\nВыходные данные:\nТри строки: настройки во вложенном блоке, во внешнем блоке после ошибки и после всех блоков.",
    "lang": "python",
    "solution": "from contextlib import contextmanager\n\n\n@contextmanager\ndef override(settings, changes):\n    missing = object()\n    saved = {}\n    for key in changes:\n        saved[key] = settings.get(key, missing)\n    settings.update(changes)\n    try:\n        yield settings\n    finally:\n        for key in saved:\n            if saved[key] is missing:\n                del settings[key]\n            else:\n                settings[key] = saved[key]\n\n\ndef parse(line):\n    result = {}\n    for pair in line.split():\n        key, value = pair.split(\"=\")\n        result[key] = value\n    return result\n\n\ndef show(settings):\n    parts = []\n    for key in sorted(settings):\n        parts.append(f\"{key}={settings[key]}\")\n    print(\" \".join(parts))\n\n\nsettings = parse(input())\nfirst = parse(input())\nsecond = parse(input())\nwith override(settings, first):\n    try:\n        with override(settings, second):\n            show(settings)\n            raise RuntimeError(\"сбой\")\n    except RuntimeError:\n        pass\n    show(settings)\nshow(settings)",
    "method": "Старые значения запоминаются до изменения. Для отсутствовавших ключей нужен особый маркер — уникальный объект object(), который не совпадёт ни с одним настоящим значением (даже с None). Восстановление стоит в finally, поэтому работает и при ошибке; вложенные блоки откатываются по очереди.",
    "tests": [
      {
        "input": "mode=prod level=1\nlevel=2 debug=on\nmode=test",
        "expected": "debug=on level=2 mode=test\ndebug=on level=2 mode=prod\nlevel=1 mode=prod"
      },
      {
        "input": "a=1\nb=2\nb=3 c=4",
        "expected": "a=1 b=3 c=4\na=1 b=2\na=1"
      },
      {
        "input": "x=0 y=0\nx=1\ny=1 z=1",
        "expected": "x=1 y=1 z=1\nx=1 y=0\nx=0 y=0"
      }
    ]
  }
],
    quiz: [
  {
    "q": "Что делает декоратор contextlib.contextmanager?",
    "o": [
      "Превращает функцию-генератор с одним yield в контекстный менеджер",
      "Добавляет классу методы __iter__ и __next__",
      "Перехватывает все исключения в функции",
      "Запускает функцию в отдельном потоке"
    ],
    "a": 0,
    "e": "Код до yield становится входом, код после — выходом, значение yield попадает в as."
  },
  {
    "q": "Почему yield в @contextmanager оборачивают в try/finally?",
    "o": [
      "Без этого генератор не запустится",
      "Чтобы значение yield попало в as",
      "Потому что при ошибке в блоке исключение выбрасывается в точке yield, и код после yield без finally не выполнится",
      "Это нужно только для асинхронных функций"
    ],
    "a": 2,
    "e": "Исключение блока появляется внутри генератора на yield; finally гарантирует очистку."
  },
  {
    "q": "Генератор в @contextmanager перехватил исключение в except и не выбросил его снова. Что будет?",
    "o": [
      "Исключение всё равно полетит дальше",
      "Исключение подавлено, программа продолжится после with",
      "Возникнет RuntimeError",
      "Блок with выполнится повторно"
    ],
    "a": 1,
    "e": "Перехват в генераторе — аналог возврата True из __exit__. Чтобы пропустить ошибку дальше, нужен raise."
  },
  {
    "q": "Что делает with suppress(KeyError):?",
    "o": [
      "Подавляет все исключения в блоке",
      "Запрещает использовать словари в блоке",
      "Превращает KeyError в ValueError",
      "Подавляет только KeyError (и наследников), остальные ошибки летят дальше"
    ],
    "a": 3,
    "e": "suppress — короткая замена try/except X: pass для перечисленных типов."
  },
  {
    "q": "Для чего нужен contextlib.closing?",
    "o": [
      "Чтобы закрыть программу после блока",
      "Чтобы при выходе из блока вызвать close() у объекта без протокола контекстного менеджера",
      "Чтобы закрыть все открытые файлы процесса",
      "Чтобы запретить вход в блок дважды"
    ],
    "a": 1,
    "e": "closing(obj) возвращает obj при входе и вызывает obj.close() при выходе."
  },
  {
    "q": "Что делает with sqlite3.connect(...) as conn: при выходе из блока?",
    "o": [
      "Фиксирует транзакцию или откатывает её при ошибке, но соединение не закрывает",
      "Закрывает соединение",
      "Удаляет базу данных",
      "Ничего не делает"
    ],
    "a": 0,
    "e": "Менеджер соединения sqlite3 управляет транзакцией; чтобы закрыть соединение, нужен closing или conn.close()."
  },
  {
    "q": "Когда полезен nullcontext?",
    "o": [
      "Когда нужно подавить все ошибки",
      "Когда нужно перехватить вывод",
      "Когда менеджер нужен только при некотором условии, а код блока должен быть один",
      "Когда нужно закрыть файл"
    ],
    "a": 2,
    "e": "nullcontext ничего не делает и возвращает переданное значение — это заглушка вместо настоящего менеджера."
  },
  {
    "q": "Что делает redirect_stdout(buffer)?",
    "o": [
      "Записывает буфер в файл",
      "Отключает вывод навсегда",
      "Перенаправляет ввод input() из буфера",
      "На время блока подменяет sys.stdout, и print пишет в buffer"
    ],
    "a": 3,
    "e": "При выходе из блока настоящий sys.stdout возвращается на место."
  },
  {
    "q": "В каком порядке ExitStack вызывает зарегистрированные выходы и колбэки?",
    "o": [
      "В порядке регистрации",
      "В обратном порядке регистрации",
      "В алфавитном порядке",
      "Только последний"
    ],
    "a": 1,
    "e": "Как и вложенные with: последний зарегистрированный — первым."
  },
  {
    "q": "Зачем нужен метод ExitStack.pop_all()?",
    "o": [
      "Чтобы перенести зарегистрированные действия в новый ExitStack и не выполнять их при выходе из текущего",
      "Чтобы немедленно закрыть все ресурсы",
      "Чтобы удалить последний ресурс",
      "Чтобы подавить все исключения"
    ],
    "a": 0,
    "e": "Приём «всё или ничего»: при успехе ответственность за закрытие передаётся дальше, при ошибке всё закроется само."
  }
]
  }
]);
