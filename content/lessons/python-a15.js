// Продвинутый Python — блок 9 (окончание типизации): Callable, Final, ClassVar, Annotated; обобщённые классы и функции.
addLessons("python-pro", [
  {
    id: "pya-9-3",
    body: `## Зачем ещё четыре инструмента typing
В прошлых уроках блока вы научились описывать, **что лежит** в переменной: \`int | None\`, \`Literal["r", "w"]\`, \`TypedDict\`, \`Protocol\`, \`TypeVar\`. Но часть важной информации о коде так пока не выразить:

- параметр — это **функция**, причём с определённой сигнатурой (сколько аргументов, какого типа, что возвращает);
- значение — **константа**, её нельзя переприсваивать, а класс нельзя наследовать;
- атрибут принадлежит **классу целиком**, а не отдельным объектам;
- к типу нужно приложить **дополнительные сведения**: единицы измерения, допустимый диапазон, описание для документации.

Для этого в модуле \`typing\` есть \`Callable\`, \`Final\`, \`ClassVar\` и \`Annotated\`. Как и всё в \`typing\`, они в первую очередь адресованы анализаторам (\`mypy\`, \`pyright\`) и людям. Но у каждого есть и «видимая» сторона во время выполнения: её мы тоже разберём, потому что ей пользуются библиотеки и ваши собственные программы.

Напомним вспомогательную функцию, которая встретится много раз. \`typing.get_type_hints(obj)\` возвращает словарь аннотаций функции, класса или модуля — как \`__annotations__\`, но аккуратнее: строки-аннотации превращаются в настоящие объекты, а у класса собираются аннотации и всех его родителей.

\`\`\`python
from typing import get_type_hints

def area(w: float, h: float) -> float:
    return w * h

print(get_type_hints(area))
# {'w': <class 'float'>, 'h': <class 'float'>, 'return': <class 'float'>}
\`\`\`

## Callable
### Функция — тоже значение с типом
Из урока pya-2-1 вы знаете: функции в Python — обычные объекты. Их можно класть в переменные, списки и словари, передавать в другие функции и возвращать из них. Раз функцию можно передать как аргумент, нужно уметь записать и **тип** такого аргумента. Для этого служит \`Callable\` — «вызываемое».

\`\`\`python
from typing import Callable

def apply(f: Callable[[int], int], x: int) -> int:
    return f(x)

print(apply(abs, -7))              # 7
print(apply(lambda n: n * n, 5))   # 25
\`\`\`

Аннотация \`Callable[[int], int]\` читается так: «что-то, что можно вызвать с одним аргументом типа \`int\` и получить \`int\`».

### Синтаксис Callable[[аргументы], результат]
У \`Callable\` ровно два параметра в квадратных скобках:

- первый — **список** типов позиционных аргументов в квадратных скобках;
- второй — тип результата.

\`\`\`python
Callable[[], None]                 # без аргументов, ничего не возвращает
Callable[[str], bool]              # строка -> True/False (предикат)
Callable[[float, float], float]    # два числа -> число (бинарная операция)
Callable[[list[int]], dict[str, int]]
\`\`\`

Частая ошибка — забыть внутренние скобки: \`Callable[int, int]\`. Анализатор сообщит об ошибке, а \`collections.abc.Callable[int, int]\` (о нём ниже) вызовет \`TypeError\` прямо при выполнении: первым параметром должен быть список типов или многоточие.

Если сигнатура неважна или слишком сложна, вместо списка пишут многоточие: \`Callable[..., int]\` — «вызывается с любыми аргументами и возвращает \`int\`». А просто \`Callable\` без скобок означает «любой вызываемый объект».

\`\`\`python
def run_twice(f: Callable[..., None], *args: object) -> None:
    f(*args)
    f(*args)

run_twice(print, "эхо")
# эхо
# эхо
\`\`\`

### Где Callable встречается в реальном коде
**Функции высшего порядка** (урок pya-2-3) — сортировка по ключу, фильтры, преобразования:

\`\`\`python
def keep(items: list[str], pred: Callable[[str], bool]) -> list[str]:
    return [s for s in items if pred(s)]

print(keep(["кот", "", "ёж"], lambda s: s != ""))   # ['кот', 'ёж']
print(keep(["Да", "нет", "Ок"], str.istitle))      # ['Да', 'Ок']
\`\`\`

**Таблицы операций** — словарь «имя → функция» вместо длинной цепочки \`if/elif\`:

\`\`\`python
type BinOp = Callable[[float, float], float]

OPS: dict[str, BinOp] = {
    "+": lambda a, b: a + b,
    "-": lambda a, b: a - b,
    "*": lambda a, b: a * b,
}

print(OPS["*"](3, 4))   # 12
\`\`\`

**Фабрики функций и замыкания** — функция, которая **возвращает** функцию:

\`\`\`python
def make_adder(n: int) -> Callable[[int], int]:
    def add(x: int) -> int:
        return x + n
    return add

plus10 = make_adder(10)
print(plus10(5))   # 15
\`\`\`

**Обработчики событий (callback)** — функции, которые программа вызовет позже:

\`\`\`python
handlers: list[Callable[[str], None]] = []
handlers.append(lambda msg: print("лог:", msg))
handlers.append(lambda msg: print("длина:", len(msg)))

for h in handlers:
    h("готово")
# лог: готово
# длина: 6
\`\`\`

**Декораторы** (урок pya-2-2) — функция принимает \`Callable\` и возвращает \`Callable\`:

\`\`\`python
def logged(func: Callable[[int], int]) -> Callable[[int], int]:
    def wrapper(x: int) -> int:
        result = func(x)
        print(f"{func.__name__}({x}) = {result}")
        return result
    return wrapper

@logged
def square(x: int) -> int:
    return x * x

square(6)   # square(6) = 36
\`\`\`

### typing.Callable и collections.abc.Callable
Тот же тип есть в модуле \`collections.abc\`: \`from collections.abc import Callable\`. Начиная с Python 3.9 документация рекомендует именно его, а \`typing.Callable\` считается устаревшим псевдонимом. Пишутся и работают они одинаково, разница видна только в выводе:

\`\`\`python
import collections.abc
import typing

print(typing.Callable[[int], str])            # typing.Callable[[int], str]
print(collections.abc.Callable[[int], str])   # collections.abc.Callable[[int], str]
\`\`\`

В уроке мы используем \`typing.Callable\`, чтобы всё бралось из одного модуля; в своих проектах можете выбрать любой вариант.

### Что из этого видно во время выполнения
Сама аннотация \`Callable[[int], int]\` ничего не проверяет. Во время выполнения доступны две вещи.

Встроенная функция \`callable(obj)\` отвечает, можно ли объект вызвать. Вызываемы функции, \`lambda\`, встроенные функции, методы, **классы** (вызов создаёт объект) и объекты классов с методом \`__call__\` (урок pya-7-3):

\`\`\`python
class Greeter:
    def __call__(self, name: str) -> str:
        return "Привет, " + name

g = Greeter()
print(callable(len), callable(Greeter), callable(g))   # True True True
print(callable(42), callable("abc"))                   # False False
print(g("Аня"))                                        # Привет, Аня
\`\`\`

\`isinstance(obj, Callable)\` даёт тот же ответ. А вот **сигнатуру** проверить так нельзя: \`isinstance(f, Callable[[int], int])\` вызовет \`TypeError\`. Python не знает типов параметров обычной функции без аннотаций, поэтому подходит ли функция по сигнатуре, проверяет только анализатор.

Части параметризованного \`Callable\` можно достать функциями \`get_args\` и \`get_origin\`:

\`\`\`python
from typing import Callable, get_args

t = Callable[[int, str], bool]
print(get_args(t))   # ([<class 'int'>, <class 'str'>], <class 'bool'>)
\`\`\`

### Ограничения Callable
\`Callable[[...], R]\` описывает только **позиционные** параметры. Именованные аргументы, значения по умолчанию, \`*args\` записать нельзя. Для сложных сигнатур используют \`Protocol\` (урок pya-9-2) с методом \`__call__\`:

\`\`\`python
from typing import Protocol

class Formatter(Protocol):
    def __call__(self, value: float, *, digits: int = 2) -> str: ...

def fmt(value: float, *, digits: int = 2) -> str:
    return f"{value:.{digits}f}"

f: Formatter = fmt
print(f(3.14159, digits=3))   # 3.142
\`\`\`

Для декораторов, которые сохраняют **любую** сигнатуру исходной функции, существует \`ParamSpec\`; это более редкий инструмент, его достаточно узнавать в чужом коде.

## Final
### Константы, которые нельзя менять
В Python нет настоящих констант: имя в верхнем регистре \`MAX_SIZE = 100\` — лишь договорённость. \`Final\` превращает договорённость в правило для анализатора: «это имя присваивается **один раз**».

\`\`\`python
from typing import Final

MAX_SIZE: Final = 100            # тип выведется сам: int
API_URL: Final[str] = "https://example.com"

MAX_SIZE = 200   # mypy: Cannot assign to final name "MAX_SIZE"
\`\`\`

Две формы: \`Final\` (тип анализатор выводит из значения) и \`Final[тип]\` (тип указан явно). Значение нужно задать сразу при объявлении.

### Во время выполнения Final не защищает
Как и любая аннотация, \`Final\` не мешает Python переприсвоить имя:

\`\`\`python
from typing import Final

LIMIT: Final = 3
LIMIT = 5        # Python молча выполнит
print(LIMIT)     # 5
\`\`\`

Ошибку покажет только анализатор. Если константу нужно защитить и во время выполнения, используют другие средства: свойства только для чтения (\`property\` без сеттера), кортежи вместо списков, модуль \`enum\` (будет в уроке pya-17-9).

### Final не делает объект неизменяемым
\`Final\` запрещает **переприсваивать имя**, но не менять объект, на который оно ссылается. Это та же разница между «имя» и «объект», что и в уроке pya-1-1:

\`\`\`python
COLORS: Final = ["red", "green"]
COLORS.append("blue")   # анализатор не возражает: имя не переприсвоено
print(COLORS)           # ['red', 'green', 'blue']
\`\`\`

Чтобы содержимое тоже было неизменным, выбирайте неизменяемый тип: \`COLORS: Final = ("red", "green")\`.

### Final в классах
Атрибут с \`Final\` нельзя переприсвоить ни в экземпляре, ни в подклассе. Его объявляют в теле класса со значением или в \`__init__\`:

\`\`\`python
class Circle:
    PI: Final = 3.14159

    def __init__(self, r: float) -> None:
        self.r: Final = r            # задаётся один раз при создании

    def area(self) -> float:
        return self.PI * self.r ** 2

c = Circle(2)
print(round(c.area(), 2))   # 12.57
c.r = 5   # mypy: Cannot assign to final attribute "r"
\`\`\`

### Декоратор @final
Родственный инструмент — декоратор \`typing.final\`. Он говорит анализатору: этот **класс нельзя наследовать**, этот **метод нельзя переопределять**:

\`\`\`python
from typing import final

@final
class Token:
    pass

class Base:
    @final
    def save(self) -> None:
        print("сохранено")

class Special(Token):      # mypy: Cannot inherit from final class "Token"
    pass
\`\`\`

Python и здесь ничего не запрещает, но с версии 3.11 декоратор ставит объекту атрибут \`__final__ = True\`, который можно прочитать:

\`\`\`python
print(Token.__final__)                       # True
print(getattr(Base, "__final__", False))     # False
print(Base.save.__final__)                   # True
\`\`\`

### Как отличить Final при чтении аннотаций
\`Final\` сохраняется в аннотациях как есть: голый \`Final\` — это сам объект \`typing.Final\`, а у \`Final[int]\` «внешний» тип (origin) — \`Final\`:

\`\`\`python
from typing import Final, get_origin, get_type_hints

class Config:
    HOST: Final = "localhost"
    PORT: Final[int] = 8080

hints = get_type_hints(Config)
print(hints)   # {'HOST': typing.Final, 'PORT': typing.Final[int]}
for name, hint in hints.items():
    print(name, hint is Final or get_origin(hint) is Final)
# HOST True
# PORT True
\`\`\`

## ClassVar
### Атрибуты класса и атрибуты экземпляра
В junior-курсе вы видели оба вида атрибутов. Атрибут **экземпляра** у каждого объекта свой (\`self.name\`). Атрибут **класса** объявлен в теле класса и один на всех:

\`\`\`python
class User:
    count = 0                 # атрибут класса — общий счётчик

    def __init__(self, name: str) -> None:
        self.name = name      # атрибут экземпляра
        User.count += 1

User("Аня")
User("Борис")
print(User.count)   # 2
\`\`\`

Проблема начинается, когда мы добавляем аннотации. Запись \`name: str\` в теле класса принято понимать как «у каждого объекта будет атрибут \`name\`». Как тогда сказать, что \`count\` — это атрибут **класса**? Для этого есть \`ClassVar\`.

### ClassVar[тип]
\`\`\`python
from typing import ClassVar

class User:
    count: ClassVar[int] = 0              # общий для класса
    registry: ClassVar[dict[str, "User"]] = {}
    name: str                             # у каждого объекта свой

    def __init__(self, name: str) -> None:
        self.name = name
        User.count += 1
        User.registry[name] = self

u = User("Аня")
print(User.count, list(User.registry))   # 1 ['Аня']
u.count = 10   # mypy: Cannot assign to class variable "count" via instance
\`\`\`

\`ClassVar\` сообщает анализатору: значение живёт в классе, через экземпляр его **не переприсваивают**. Это предупреждает классическую ошибку: \`self.count += 1\` не меняет общий счётчик, а создаёт у объекта **новый** атрибут экземпляра, который заслоняет атрибут класса:

\`\`\`python
class Counter:
    total: ClassVar[int] = 0

    def hit(self) -> None:
        self.total += 1        # ошибка! правильно: Counter.total += 1

a = Counter()
a.hit()
a.hit()
print(a.total, Counter.total)   # 2 0
\`\`\`

Анализатор с \`ClassVar\` укажет на строку \`self.total += 1\`, а без \`ClassVar\` такую ошибку легко пропустить.

### Ловушка изменяемого атрибута класса
Обратный случай: список или словарь в теле класса **общий** для всех объектов. Если вы хотели у каждого объекта свой список, а объявили его в классе, все объекты будут менять один и тот же список:

\`\`\`python
class Bag:
    items: list[str] = []          # общий для всех объектов!

    def add(self, x: str) -> None:
        self.items.append(x)

a, b = Bag(), Bag()
a.add("яблоко")
print(b.items)   # ['яблоко'] — сюрприз
\`\`\`

Правило: собственный изменяемый атрибут создавайте в \`__init__\` (\`self.items = []\`), а если общий список действительно задуман — пометьте его \`ClassVar[list[str]]\`, чтобы это было видно читателю.

### ClassVar во время выполнения
Python сохраняет \`ClassVar\` в аннотациях класса, и по ним можно отличить атрибуты класса от полей объектов. Так поступают библиотеки, которые строят объекты по аннотациям: например, модуль \`dataclasses\` (урок pya-17-9) не делает полей из атрибутов с \`ClassVar\`.

\`\`\`python
from typing import ClassVar, get_origin, get_type_hints

class Product:
    tax: ClassVar[float] = 0.2
    title: str
    price: float

fields = []
for name, hint in get_type_hints(Product).items():
    if get_origin(hint) is not ClassVar:
        fields.append(name)
print(fields)   # ['title', 'price']
\`\`\`

Важно: \`ClassVar\` допускается **только** в теле класса. В функции или на уровне модуля он не имеет смысла, а анализатор сообщит об ошибке. Внутри \`ClassVar\` нельзя использовать переменные типа: \`ClassVar[T]\` запрещён, потому что общий для класса атрибут не может зависеть от того, каким типом параметризован объект.

## Annotated
### Тип плюс метаданные
Иногда типа мало. \`float\` ничего не говорит о единицах: метры это или километры? \`int\` не говорит, что возраст лежит от 0 до 150. \`Annotated\` позволяет **приложить к типу любые дополнительные данные** (метаданные):

\`\`\`python
from typing import Annotated

Meters = Annotated[float, "м"]
Age = Annotated[int, "от 0 до 150"]

def run(distance: Meters, runner_age: Age) -> None:
    print(distance, runner_age)
\`\`\`

Синтаксис: \`Annotated[тип, метаданные1, метаданные2, ...]\`. Первый параметр — обычный тип, дальше одно или больше значений **любого** вида: строки, числа, объекты ваших классов.

Ключевое свойство: **для анализатора \`Annotated[float, "м"]\` — это просто \`float\`**. Метаданные он игнорирует. Значит, \`Annotated\` можно добавлять куда угодно, не ломая проверку типов. Смысл метаданным придаёт тот, кто их читает: ваш код или библиотека.

### Как прочитать метаданные
У объекта \`Annotated\` есть атрибуты \`__origin__\` (исходный тип) и \`__metadata__\` (кортеж метаданных). То же самое отдаёт \`get_args\`:

\`\`\`python
from typing import Annotated, get_args

Price = Annotated[float, "руб", 0]
print(Price)                # typing.Annotated[float, 'руб', 0]
print(Price.__origin__)     # <class 'float'>
print(Price.__metadata__)   # ('руб', 0)
print(get_args(Price))      # (<class 'float'>, 'руб', 0)
\`\`\`

С аннотациями функций и классов есть тонкость: \`get_type_hints\` по умолчанию **снимает** \`Annotated\` и оставляет только тип. Чтобы метаданные сохранились, передают \`include_extras=True\`:

\`\`\`python
from typing import Annotated, get_type_hints

class Trip:
    distance: Annotated[float, "км"]
    days: int

print(get_type_hints(Trip))
# {'distance': <class 'float'>, 'days': <class 'int'>}
print(get_type_hints(Trip, include_extras=True))
# {'distance': typing.Annotated[float, 'км'], 'days': <class 'int'>}
\`\`\`

Проверить, что аннотация — это \`Annotated\`, удобнее всего по наличию атрибута \`__metadata__\`: \`hasattr(hint, "__metadata__")\`. Вложенные \`Annotated\` склеиваются: \`Annotated[Annotated[int, "a"], "b"]\` — это \`Annotated[int, 'a', 'b']\`.

### Метаданные-объекты: валидация по аннотациям
Строки в метаданных хороши для документации. Для логики удобнее **объекты своих классов** — по ним легко узнать, что за правило перед нами:

\`\`\`python
from typing import Annotated, get_type_hints

class Range:
    def __init__(self, lo: float, hi: float) -> None:
        self.lo = lo
        self.hi = hi

class MaxLen:
    def __init__(self, n: int) -> None:
        self.n = n

class Person:
    name: Annotated[str, MaxLen(10)]
    age: Annotated[int, Range(0, 150)]

def validate(cls: type, data: dict[str, object]) -> list[str]:
    errors = []
    for field, hint in get_type_hints(cls, include_extras=True).items():
        value = data[field]
        for rule in getattr(hint, "__metadata__", ()):
            if isinstance(rule, Range) and not rule.lo <= value <= rule.hi:
                errors.append(f"{field}: вне диапазона {rule.lo}..{rule.hi}")
            if isinstance(rule, MaxLen) and len(value) > rule.n:
                errors.append(f"{field}: длиннее {rule.n}")
    return errors

print(validate(Person, {"name": "Аня", "age": 30}))     # []
print(validate(Person, {"name": "Аня", "age": 200}))
# ['age: вне диапазона 0..150']
\`\`\`

Именно так устроены популярные библиотеки. В FastAPI пишут \`q: Annotated[str, Query(max_length=50)]\`, в Pydantic — \`age: Annotated[int, Field(ge=0)]\`: тип остаётся понятным анализатору, а библиотека читает метаданные и проверяет данные.

### Когда использовать Annotated
- Единицы измерения и смысл значения: \`Annotated[float, "секунды"]\`.
- Правила проверки, которые прочитает библиотека или ваш валидатор.
- Описание параметров для автодокументации (так делает FastAPI).

Не стоит хранить в метаданных то, что можно выразить самим типом: \`Annotated[int, "или None"]\` хуже, чем \`int | None\`.

## Практика: всё вместе
Небольшой «реестр команд», где встречаются все четыре инструмента:

\`\`\`python
from typing import Annotated, Callable, ClassVar, Final

VERSION: Final = "1.0"

type Handler = Callable[[list[str]], str]

class Shell:
    commands: ClassVar[dict[str, Handler]] = {}

    def run(self, line: Annotated[str, "команда и аргументы через пробел"]) -> str:
        name, *args = line.split()
        if name not in self.commands:
            return "неизвестная команда"
        return self.commands[name](args)

def command(name: str) -> Callable[[Handler], Handler]:
    def register(func: Handler) -> Handler:
        Shell.commands[name] = func
        return func
    return register

@command("sum")
def cmd_sum(args: list[str]) -> str:
    return str(sum(int(a) for a in args))

@command("upper")
def cmd_upper(args: list[str]) -> str:
    return " ".join(args).upper()

sh = Shell()
print(sh.run("sum 1 2 3"))        # 6
print(sh.run("upper всем привет"))  # ВСЕМ ПРИВЕТ
print(sh.run("rm -rf"))           # неизвестная команда
print(VERSION)                    # 1.0
\`\`\`

Здесь \`Callable\` описывает сигнатуру обработчика, \`ClassVar\` — общий для всех оболочек реестр, \`Final\` — версию, а \`Annotated\` документирует формат строки.

## Типичные ошибки
- \`Callable[int, str]\` вместо \`Callable[[int], str]\` — аргументы пишутся списком в квадратных скобках.
- Ожидать, что \`Callable[[int], int]\` проверит функцию при вызове: проверяет только анализатор, а \`isinstance(f, Callable[[int], int])\` вызывает \`TypeError\`.
- Думать, что \`Final\` запрещает менять список: он запрещает только переприсваивать имя.
- Писать \`self.total += 1\` для общего счётчика: появляется атрибут экземпляра, а атрибут класса не меняется. Пишите \`ИмяКласса.total += 1\`.
- Объявлять изменяемый атрибут в теле класса, имея в виду «у каждого объекта свой».
- Использовать \`ClassVar\` вне класса или с переменной типа (\`ClassVar[T]\`).
- Вызывать \`get_type_hints(cls)\` без \`include_extras=True\` и удивляться, что метаданные \`Annotated\` пропали.

## Практические советы
- Для параметров-функций всегда пишите \`Callable\` с сигнатурой — это лучшая документация для функций высшего порядка.
- Длинные сигнатуры выносите в псевдоним: \`type Handler = Callable[[Request], Response]\`.
- Отмечайте \`Final\` настоящие константы модуля и класса и \`@final\` — классы, не предназначенные для наследования.
- Всё, что в теле класса относится к классу целиком (счётчики, реестры, настройки), помечайте \`ClassVar\`.
- Метаданные \`Annotated\` делайте объектами небольших классов, а не строками, если их будет читать код.

## Итоги
- \`Callable[[A, B], R]\` — вызываемый объект с позиционными аргументами \`A\`, \`B\` и результатом \`R\`; \`Callable[..., R]\` — с любыми аргументами. Во время выполнения доступны только \`callable()\` и \`isinstance(x, Callable)\`.
- \`Final\` и \`Final[T]\` — имя присваивается один раз; \`@final\` — класс нельзя наследовать, метод нельзя переопределять. Python этого не проверяет, но ставит \`__final__ = True\`.
- \`ClassVar[T]\` — атрибут класса, общий для всех объектов; его не переприсваивают через \`self\`.
- \`Annotated[T, мета...]\` — тип \`T\` с метаданными; анализатор видит \`T\`, а код читает метаданные через \`__metadata__\`, \`get_args\` и \`get_type_hints(..., include_extras=True)\`.`,
    tasks: [
      {
        "q": "Напишите калькулятор на основе словаря операций OPS: dict[str, Callable[[int, int], int]]. Ключи — названия операций «+», «-», «*», «max», «min», значения — функции двух целых чисел (lambda или встроенные max и min). Для каждого выражения найдите функцию в словаре и вызовите её.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк, в каждой — выражение «a op b»: целое число, название операции и целое число через пробел (числа от -1000 до 1000). Операция может быть любым словом.\n\nВыходные данные:\nДля каждого выражения одна строка: результат операции или «неизвестная операция», если такой операции нет в словаре.",
        "lang": "python",
        "solution": "from typing import Callable\n\nOPS: dict[str, Callable[[int, int], int]] = {\n    \"+\": lambda a, b: a + b,\n    \"-\": lambda a, b: a - b,\n    \"*\": lambda a, b: a * b,\n    \"max\": max,\n    \"min\": min,\n}\n\nn = int(input())\nfor _ in range(n):\n    a, op, b = input().split()\n    if op in OPS:\n        print(OPS[op](int(a), int(b)))\n    else:\n        print(\"неизвестная операция\")",
        "method": "Аннотация Callable[[int, int], int] описывает любую функцию «два целых числа -> целое число». Подходят и lambda, и встроенные max и min: вызываются они одинаково — OPS[op](a, b). Словарь функций заменяет длинную цепочку if/elif, а проверка «op in OPS» обрабатывает неизвестные операции.",
        "tests": [
          {
            "input": "3\n2 + 3\n10 max 4\n7 * -2",
            "expected": "5\n10\n-14"
          },
          {
            "input": "2\n5 - 9\n1 / 2",
            "expected": "-4\nнеизвестная операция"
          },
          {
            "input": "4\n3 min 8\n0 * 100\n-4 + -6\n6 max 6",
            "expected": "3\n0\n-10\n6"
          }
        ]
      },
      {
        "q": "Напишите функцию apply_n(f: Callable[[int], int], n: int, x: int) -> int, которая применяет функцию f к числу x ровно n раз подряд: f(f(...f(x)...)). Функцию выберите по имени из словаря: «double» — удвоить, «inc» — прибавить 1, «square» — возвести в квадрат, «neg» — сменить знак.\n\nВходные данные:\nТри строки: имя функции (double, inc, square или neg); целое число n (от 0 до 10); целое число x (от -100 до 100).\n\nВыходные данные:\nОдно целое число — результат apply_n.",
        "lang": "python",
        "solution": "from typing import Callable\n\nFUNCS: dict[str, Callable[[int], int]] = {\n    \"double\": lambda v: v * 2,\n    \"inc\": lambda v: v + 1,\n    \"square\": lambda v: v * v,\n    \"neg\": lambda v: -v,\n}\n\n\ndef apply_n(f: Callable[[int], int], n: int, x: int) -> int:\n    for _ in range(n):\n        x = f(x)\n    return x\n\n\nname = input()\nn = int(input())\nx = int(input())\nprint(apply_n(FUNCS[name], n, x))",
        "method": "Параметр f имеет тип Callable[[int], int]: функция одного целого аргумента, возвращающая целое. Поэтому результат можно снова передать в f — типы входа и выхода совпадают. При n = 0 цикл не выполняется, и возвращается исходное x.",
        "tests": [
          {
            "input": "double\n3\n1",
            "expected": "8"
          },
          {
            "input": "inc\n0\n5",
            "expected": "5"
          },
          {
            "input": "square\n2\n3",
            "expected": "81"
          }
        ]
      },
      {
        "q": "Напишите фабрику make_rule(spec: str) -> Callable[[str], bool], которая по описанию правила возвращает функцию-предикат, и функцию keep(words: list[str], pred: Callable[[str], bool]) -> list[str], оставляющую только слова, для которых предикат вернул True.\nПравила: «longer N» — длина слова больше N; «starts X» — слово начинается со строки X; «title» — слово начинается с заглавной буквы, а остальные буквы строчные (метод istitle).\n\nВходные данные:\nПервая строка — правило в одном из трёх видов (N — целое число от 0 до 20, X — непустая строка без пробелов). Вторая строка — от 1 до 20 слов через пробел.\n\nВыходные данные:\nОдна строка — подходящие слова через пробел в исходном порядке или «пусто», если ни одно слово не подошло.",
        "lang": "python",
        "solution": "from typing import Callable\n\n\ndef make_rule(spec: str) -> Callable[[str], bool]:\n    parts = spec.split()\n    if parts[0] == \"longer\":\n        limit = int(parts[1])\n        return lambda w: len(w) > limit\n    if parts[0] == \"starts\":\n        prefix = parts[1]\n        return lambda w: w.startswith(prefix)\n    return str.istitle\n\n\ndef keep(words: list[str], pred: Callable[[str], bool]) -> list[str]:\n    return [w for w in words if pred(w)]\n\n\nrule = make_rule(input())\nresult = keep(input().split(), rule)\nprint(\" \".join(result) if result else \"пусто\")",
        "method": "make_rule возвращает функцию — её тип Callable[[str], bool]. Внутренние lambda запоминают limit или prefix через замыкание. Для правила «title» подходит готовый метод str.istitle: вызов str.istitle(w) — то же, что w.istitle(), и сигнатура у него та же «строка -> bool».",
        "tests": [
          {
            "input": "longer 3\nкот собака ёж черепаха",
            "expected": "собака черепаха"
          },
          {
            "input": "starts пр\nпривет мир проект код",
            "expected": "привет проект"
          },
          {
            "input": "title\nМосква nora Анна ИВАН",
            "expected": "Москва Анна"
          }
        ]
      },
      {
        "q": "Напишите функцию make_op(token: str) -> Callable[[int], int], которая превращает запись вида «+3», «-2», «*4», «^2» (сложение, вычитание, умножение, возведение в степень) в функцию одного аргумента, и функцию compose(funcs: list[Callable[[int], int]]) -> Callable[[int], int], которая возвращает новую функцию, применяющую все функции списка по очереди слева направо. Примените полученный конвейер к каждому числу.\n\nВходные данные:\nПервая строка — от 1 до 6 операций через пробел; каждая — символ +, -, * или ^ и сразу за ним целое неотрицательное число до 5. Вторая строка — от 1 до 10 целых чисел через пробел (от -50 до 50).\n\nВыходные данные:\nОдна строка — результаты конвейера для каждого числа через пробел.",
        "lang": "python",
        "solution": "from typing import Callable\n\n\ndef make_op(token: str) -> Callable[[int], int]:\n    sign = token[0]\n    k = int(token[1:])\n    if sign == \"+\":\n        return lambda x: x + k\n    if sign == \"-\":\n        return lambda x: x - k\n    if sign == \"*\":\n        return lambda x: x * k\n    return lambda x: x ** k\n\n\ndef compose(funcs: list[Callable[[int], int]]) -> Callable[[int], int]:\n    def run(x: int) -> int:\n        for f in funcs:\n            x = f(x)\n        return x\n    return run\n\n\npipeline = compose([make_op(t) for t in input().split()])\nprint(*[pipeline(int(v)) for v in input().split()])",
        "method": "Обе функции возвращают Callable[[int], int]. В make_op каждая lambda запоминает свои sign и k, потому что они — локальные переменные отдельного вызова make_op (так мы избегаем ловушки позднего связывания в цикле). compose возвращает замыкание run, которое помнит список funcs и прогоняет через него число.",
        "tests": [
          {
            "input": "+3 *2\n1 2 3",
            "expected": "8 10 12"
          },
          {
            "input": "^2 -1\n-3 0 4 5",
            "expected": "8 -1 15 24"
          },
          {
            "input": "*0 +7\n10 -10",
            "expected": "7 7"
          }
        ]
      },
      {
        "q": "Напишите класс EventBus — шину событий. В нём словарь handlers: dict[str, list[Callable[[str], str]]] (событие -> список обработчиков). Метод on(event: str, handler: Callable[[str], str]) -> None подписывает обработчик на событие, метод emit(event: str, text: str) -> list[str] вызывает все обработчики события по порядку подписки и возвращает список их результатов.\nОбработчики выбираются по имени: «upper» — текст заглавными буквами, «lower» — строчными, «reverse» — текст задом наперёд, «len» — длина текста строкой.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 15). Далее n команд, по одной в строке: «on СОБЫТИЕ ОБРАБОТЧИК» или «emit СОБЫТИЕ ТЕКСТ» (событие и текст — одно слово без пробелов).\n\nВыходные данные:\nДля каждой команды emit одна строка: результаты обработчиков через « | » или «нет обработчиков», если на событие никто не подписан.",
        "lang": "python",
        "solution": "from typing import Callable\n\nACTIONS: dict[str, Callable[[str], str]] = {\n    \"upper\": str.upper,\n    \"lower\": str.lower,\n    \"reverse\": lambda s: s[::-1],\n    \"len\": lambda s: str(len(s)),\n}\n\n\nclass EventBus:\n    def __init__(self) -> None:\n        self.handlers: dict[str, list[Callable[[str], str]]] = {}\n\n    def on(self, event: str, handler: Callable[[str], str]) -> None:\n        if event not in self.handlers:\n            self.handlers[event] = []\n        self.handlers[event].append(handler)\n\n    def emit(self, event: str, text: str) -> list[str]:\n        return [h(text) for h in self.handlers.get(event, [])]\n\n\nbus = EventBus()\nfor _ in range(int(input())):\n    cmd, event, arg = input().split()\n    if cmd == \"on\":\n        bus.on(event, ACTIONS[arg])\n    else:\n        results = bus.emit(event, arg)\n        print(\" | \".join(results) if results else \"нет обработчиков\")",
        "method": "Обработчики хранятся как значения типа Callable[[str], str]: метод emit не знает, что это за функции, — он просто вызывает каждую с текстом. Это типичная схема callback-ов. Метод get(event, []) возвращает пустой список для события без подписчиков, и emit возвращает пустой результат.",
        "tests": [
          {
            "input": "4\non save upper\non save len\nemit save Привет\nemit load x",
            "expected": "ПРИВЕТ | 6\nнет обработчиков"
          },
          {
            "input": "3\nemit click ok\non click reverse\nemit click abc",
            "expected": "нет обработчиков\ncba"
          },
          {
            "input": "5\non a lower\non b upper\non a reverse\nemit a ДоМ\nemit b ДоМ",
            "expected": "дом | МоД\nДОМ"
          }
        ]
      },
      {
        "q": "Напишите класс Multiplier с методом __call__(self, x: int) -> int, умножающим x на число, заданное при создании. Из слов входной строки соберите список объектов: слово вида «xK» (буква x и целое число K) превращается в Multiplier(K), слово «abs» — во встроенную функцию abs, слово из цифр (возможно, с минусом) — в целое число, остальные слова остаются строками. Затем для каждого объекта проверьте функцией callable, можно ли его вызвать, и если можно — вызовите его с числом v.\n\nВходные данные:\nПервая строка — от 1 до 10 слов через пробел. Вторая строка — целое число v (от -100 до 100).\n\nВыходные данные:\nДля каждого объекта одна строка: результат вызова или «нельзя вызвать: » и сам объект в виде repr (строки — в одинарных кавычках).",
        "lang": "python",
        "solution": "from typing import Callable\n\n\nclass Multiplier:\n    def __init__(self, k: int) -> None:\n        self.k = k\n\n    def __call__(self, x: int) -> int:\n        return x * self.k\n\n\ndef build(word: str) -> object:\n    if word.startswith(\"x\") and word[1:].lstrip(\"-\").isdigit():\n        return Multiplier(int(word[1:]))\n    if word == \"abs\":\n        return abs\n    if word.lstrip(\"-\").isdigit():\n        return int(word)\n    return word\n\n\nitems = [build(w) for w in input().split()]\nv = int(input())\nfor item in items:\n    if callable(item):\n        print(item(v))\n    else:\n        print(\"нельзя вызвать:\", repr(item))",
        "method": "callable(obj) — единственная проверка «вызываемости», доступная во время выполнения: она возвращает True для функций, встроенных функций, классов и объектов с методом __call__. Объекты Multiplier подходят под тип Callable[[int], int], хотя это не функции. Числа и строки вызвать нельзя, для них печатаем repr.",
        "tests": [
          {
            "input": "x3 abs 7 кот\n-4",
            "expected": "-12\n4\nнельзя вызвать: 7\nнельзя вызвать: 'кот'"
          },
          {
            "input": "x-2 x10\n5",
            "expected": "-10\n50"
          },
          {
            "input": "abs 0 x\n-9",
            "expected": "9\nнельзя вызвать: 0\nнельзя вызвать: 'x'"
          }
        ]
      },
      {
        "q": "Напишите класс Ticket (билет) с атрибутами класса count: ClassVar[int] = 0, prefix: ClassVar[str] = «T» и by_owner: ClassVar[dict[str, int]] = {} (сколько билетов у каждого владельца) и атрибутами экземпляра owner и code. При создании билета общий счётчик увеличивается на 1, код билета — префикс, дефис и номер, дополненный нулями до 3 цифр (например, T-007). Меняйте атрибуты класса через имя класса Ticket, а не через self.\n\nВходные данные:\nОдна строка — от 1 до 20 имён владельцев через пробел (имена могут повторяться).\n\nВыходные данные:\nСначала по строке на билет в порядке создания: «код владелец». Затем строка «Всего: N». Затем для каждого владельца в алфавитном порядке строка «имя: количество».",
        "lang": "python",
        "solution": "from typing import ClassVar\n\n\nclass Ticket:\n    count: ClassVar[int] = 0\n    prefix: ClassVar[str] = \"T\"\n    by_owner: ClassVar[dict[str, int]] = {}\n\n    def __init__(self, owner: str) -> None:\n        Ticket.count += 1\n        Ticket.by_owner[owner] = Ticket.by_owner.get(owner, 0) + 1\n        self.owner = owner\n        self.code = f\"{Ticket.prefix}-{Ticket.count:03d}\"\n\n\ntickets = [Ticket(name) for name in input().split()]\nfor t in tickets:\n    print(t.code, t.owner)\nprint(\"Всего:\", Ticket.count)\nfor name in sorted(Ticket.by_owner):\n    print(f\"{name}: {Ticket.by_owner[name]}\")",
        "method": "ClassVar отмечает атрибуты, общие для всех билетов. Изменять их нужно через Ticket.count: запись self.count += 1 создала бы у объекта собственный атрибут, и общий счётчик остался бы нулём. Словарь by_owner тоже общий — это задумано, поэтому он помечен ClassVar.",
        "tests": [
          {
            "input": "Аня Борис Аня",
            "expected": "T-001 Аня\nT-002 Борис\nT-003 Аня\nВсего: 3\nАня: 2\nБорис: 1"
          },
          {
            "input": "Вера",
            "expected": "T-001 Вера\nВсего: 1\nВера: 1"
          },
          {
            "input": "ken bob ann bob ken ken",
            "expected": "T-001 ken\nT-002 bob\nT-003 ann\nT-004 bob\nT-005 ken\nT-006 ken\nВсего: 6\nann: 1\nbob: 2\nken: 3"
          }
        ]
      },
      {
        "q": "Дан класс Settings (перепишите его в программу без изменений):\nclass Settings:\n    VERSION: Final = \"2.1\"\n    MAX_USERS: Final[int] = 100\n    instances: ClassVar[int] = 0\n    defaults: ClassVar[dict[str, str]] = {}\n    name: str\n    port: Annotated[int, \"1..65535\"]\n    debug: bool\nНапишите функцию kind(cls: type, attr: str) -> str, которая по аннотациям класса (get_type_hints с include_extras=True) определяет вид атрибута: «Final», «ClassVar», «поле» или «нет» (атрибута нет в аннотациях). Для поля с Annotated допишите в скобках первые метаданные, например «поле (1..65535)».\n\nВходные данные:\nОдна строка — от 1 до 10 имён атрибутов через пробел.\n\nВыходные данные:\nДля каждого имени строка «имя: вид».",
        "lang": "python",
        "solution": "from typing import Annotated, ClassVar, Final, get_origin, get_type_hints\n\n\nclass Settings:\n    VERSION: Final = \"2.1\"\n    MAX_USERS: Final[int] = 100\n    instances: ClassVar[int] = 0\n    defaults: ClassVar[dict[str, str]] = {}\n    name: str\n    port: Annotated[int, \"1..65535\"]\n    debug: bool\n\n\ndef kind(cls: type, attr: str) -> str:\n    hints = get_type_hints(cls, include_extras=True)\n    if attr not in hints:\n        return \"нет\"\n    hint = hints[attr]\n    if hint is Final or get_origin(hint) is Final:\n        return \"Final\"\n    if get_origin(hint) is ClassVar:\n        return \"ClassVar\"\n    if hasattr(hint, \"__metadata__\"):\n        return f\"поле ({hint.__metadata__[0]})\"\n    return \"поле\"\n\n\nfor attr in input().split():\n    print(f\"{attr}: {kind(Settings, attr)}\")",
        "method": "Голый Final хранится в аннотациях как сам объект typing.Final, поэтому проверяем «hint is Final»; у Final[int] и ClassVar[...] исходный тип возвращает get_origin. Аннотацию Annotated узнаём по атрибуту __metadata__ — но только если передать include_extras=True, иначе get_type_hints снимет обёртку и оставит int.",
        "tests": [
          {
            "input": "VERSION port name",
            "expected": "VERSION: Final\nport: поле (1..65535)\nname: поле"
          },
          {
            "input": "instances MAX_USERS debug defaults",
            "expected": "instances: ClassVar\nMAX_USERS: Final\ndebug: поле\ndefaults: ClassVar"
          },
          {
            "input": "host port VERSION",
            "expected": "host: нет\nport: поле (1..65535)\nVERSION: Final"
          }
        ]
      },
      {
        "q": "Дан класс Measurement с полями length: Annotated[float, «км»], time: Annotated[float, «ч»], mass: Annotated[float, «г»] и count: int. Напишите функцию to_si(cls: type, values: dict[str, float]) -> list[str], которая по метаданным Annotated переводит значения в единицы СИ по таблице: «км» -> «м» (умножить на 1000), «ч» -> «с» (умножить на 3600), «г» -> «кг» (умножить на 0.001). Поля без метаданных выводятся без изменений и без единиц.\n\nВходные данные:\nОдна строка — четыре числа через пробел: length, time, mass, count (дробные, count — целое; все от 0 до 1000).\n\nВыходные данные:\nЧетыре строки в порядке объявления полей: «имя = значение единица» (для count — «count = значение»). Значения выводите в формате :g.",
        "lang": "python",
        "solution": "from typing import Annotated, get_type_hints\n\nSI: dict[str, tuple[str, float]] = {\n    \"км\": (\"м\", 1000),\n    \"ч\": (\"с\", 3600),\n    \"г\": (\"кг\", 0.001),\n}\n\n\nclass Measurement:\n    length: Annotated[float, \"км\"]\n    time: Annotated[float, \"ч\"]\n    mass: Annotated[float, \"г\"]\n    count: int\n\n\ndef to_si(cls: type, values: dict[str, float]) -> list[str]:\n    lines = []\n    for name, hint in get_type_hints(cls, include_extras=True).items():\n        value = values[name]\n        if hasattr(hint, \"__metadata__\"):\n            unit, factor = SI[hint.__metadata__[0]]\n            lines.append(f\"{name} = {value * factor:g} {unit}\")\n        else:\n            lines.append(f\"{name} = {value:g}\")\n    return lines\n\n\nnums = input().split()\nvalues = {\n    \"length\": float(nums[0]),\n    \"time\": float(nums[1]),\n    \"mass\": float(nums[2]),\n    \"count\": int(nums[3]),\n}\nfor line in to_si(Measurement, values):\n    print(line)",
        "method": "Для анализатора все три поля — обычные float, а единицы измерения хранятся в метаданных Annotated. get_type_hints(cls, include_extras=True) возвращает аннотации в порядке объявления вместе с метаданными; первый элемент __metadata__ — строка единицы, по ней берём коэффициент из таблицы SI.",
        "tests": [
          {
            "input": "1.5 2 500 3",
            "expected": "length = 1500 м\ntime = 7200 с\nmass = 0.5 кг\ncount = 3"
          },
          {
            "input": "0 0.5 1000 0",
            "expected": "length = 0 м\ntime = 1800 с\nmass = 1 кг\ncount = 0"
          },
          {
            "input": "42 0.25 7 12",
            "expected": "length = 42000 м\ntime = 900 с\nmass = 0.007 кг\ncount = 12"
          }
        ]
      },
      {
        "q": "Напишите классы правил Range(lo, hi) (число от lo до hi включительно) и MaxLen(n) (длина строки не больше n) и декоратор validated, который читает аннотации функции через get_type_hints(func, include_extras=True) и перед вызовом проверяет каждый именованный аргумент по правилам из метаданных Annotated. При первом нарушении декоратор выбрасывает ValueError с текстом «имя: слишком длинное» или «имя: вне диапазона lo..hi».\nФункция register(name: Annotated[str, MaxLen(8)], age: Annotated[int, Range(14, 99)], city: str) -> str возвращает строку «name (age), city». Вызывайте её только с именованными аргументами.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк по три значения через пробел: имя, возраст (целое число от -100 до 1000), город.\n\nВыходные данные:\nДля каждой строки — результат register или «Ошибка: » и текст исключения. Проверка идёт в порядке параметров: name, age, city.",
        "lang": "python",
        "solution": "from typing import Annotated, Callable, get_type_hints\n\n\nclass Range:\n    def __init__(self, lo: int, hi: int) -> None:\n        self.lo = lo\n        self.hi = hi\n\n\nclass MaxLen:\n    def __init__(self, n: int) -> None:\n        self.n = n\n\n\ndef validated(func: Callable[..., str]) -> Callable[..., str]:\n    hints = get_type_hints(func, include_extras=True)\n\n    def wrapper(**kwargs: object) -> str:\n        for name, hint in hints.items():\n            if name == \"return\" or name not in kwargs:\n                continue\n            value = kwargs[name]\n            for rule in getattr(hint, \"__metadata__\", ()):\n                if isinstance(rule, MaxLen) and len(value) > rule.n:\n                    raise ValueError(f\"{name}: слишком длинное\")\n                if isinstance(rule, Range) and not rule.lo <= value <= rule.hi:\n                    raise ValueError(f\"{name}: вне диапазона {rule.lo}..{rule.hi}\")\n        return func(**kwargs)\n\n    return wrapper\n\n\n@validated\ndef register(name: Annotated[str, MaxLen(8)], age: Annotated[int, Range(14, 99)], city: str) -> str:\n    return f\"{name} ({age}), {city}\"\n\n\nfor _ in range(int(input())):\n    name, age, city = input().split()\n    try:\n        print(register(name=name, age=int(age), city=city))\n    except ValueError as e:\n        print(\"Ошибка:\", e)",
        "method": "Метаданные Annotated — объекты классов Range и MaxLen, поэтому правило узнаётся через isinstance и хранит свои параметры. Декоратор один раз читает аннотации функции (include_extras=True, иначе метаданные пропадут) и в wrapper сверяет с ними аргументы. Ключ «return» пропускаем: это аннотация результата. Для анализатора параметры остаются обычными str и int.",
        "tests": [
          {
            "input": "3\nАня 20 Москва\nБорис 7 Тверь\nКонстантин 30 Омск",
            "expected": "Аня (20), Москва\nОшибка: age: вне диапазона 14..99\nОшибка: name: слишком длинное"
          },
          {
            "input": "1\nЕва 99 Сочи",
            "expected": "Ева (99), Сочи"
          },
          {
            "input": "2\nАлександра 5 Ялта\nЛев 100 Курск",
            "expected": "Ошибка: name: слишком длинное\nОшибка: age: вне диапазона 14..99"
          }
        ]
      }
    ],
    quiz: [
      {
        "q": "Что означает аннотация Callable[[int, str], bool]?",
        "o": [
          "Кортеж из int, str и bool",
          "Вызываемый объект, принимающий int и str и возвращающий bool",
          "Функция, возвращающая список [int, str]",
          "Объединение типов int, str и bool"
        ],
        "a": 1,
        "e": "Первый параметр Callable — список типов позиционных аргументов, второй — тип результата."
      },
      {
        "q": "Как записать «вызываемый объект с любыми аргументами, возвращающий int»?",
        "o": [
          "Callable[int]",
          "Callable[[], int]",
          "Callable[[any], int]",
          "Callable[..., int]"
        ],
        "a": 3,
        "e": "Многоточие вместо списка аргументов означает, что сигнатура аргументов не уточняется. Callable[[], int] — функция без аргументов."
      },
      {
        "q": "Что вернёт isinstance(f, Callable[[int], int]) для обычной функции f?",
        "o": [
          "Ничего не вернёт: будет TypeError — параметризованный Callable в isinstance использовать нельзя",
          "True, если f принимает int",
          "Всегда True",
          "False, если у f нет аннотаций"
        ],
        "a": 0,
        "e": "Во время выполнения можно проверить только вызываемость (callable(f) или isinstance(f, Callable)), но не сигнатуру."
      },
      {
        "q": "Какой из объектов НЕ вызываемый (callable вернёт False)?",
        "o": [
          "Класс str",
          "Объект класса с методом __call__",
          "Строка \"abc\"",
          "Встроенная функция len"
        ],
        "a": 2,
        "e": "Классы, функции и объекты с __call__ можно вызвать; у строки метода __call__ нет."
      },
      {
        "q": "LIMIT: Final = 3, затем LIMIT = 5. Что произойдёт при запуске программы?",
        "o": [
          "SyntaxError",
          "TypeError при присваивании",
          "LIMIT останется равным 3",
          "Python выполнит присваивание, ошибку покажет только анализатор"
        ],
        "a": 3,
        "e": "Final — правило для анализатора; интерпретатор аннотации не проверяет."
      },
      {
        "q": "COLORS: Final = [\"red\"]; COLORS.append(\"blue\"). Сообщит ли анализатор об ошибке?",
        "o": [
          "Да, Final запрещает любые изменения",
          "Нет: Final запрещает переприсваивать имя, а не менять объект",
          "Да, но только для списков",
          "Нет, потому что Final работает только в классах"
        ],
        "a": 1,
        "e": "Final защищает имя от переприсваивания. Для неизменяемого содержимого используйте кортеж."
      },
      {
        "q": "Что сообщает декоратор @final, поставленный над классом?",
        "o": [
          "Что от класса нельзя наследоваться (проверяет анализатор)",
          "Что объекты класса неизменяемы",
          "Что класс нельзя создать",
          "Что все атрибуты класса — константы"
        ],
        "a": 0,
        "e": "@final запрещает наследование класса (или переопределение метода); во время выполнения он лишь ставит __final__ = True."
      },
      {
        "q": "В классе объявлено total: ClassVar[int] = 0, а метод делает self.total += 1. Что получится?",
        "o": [
          "Увеличится общий счётчик класса",
          "TypeError",
          "У объекта появится собственный атрибут total, а атрибут класса не изменится",
          "Счётчик увеличится у всех объектов сразу"
        ],
        "a": 2,
        "e": "Присваивание через self создаёт атрибут экземпляра. Общий счётчик меняют через имя класса; ClassVar помогает анализатору найти такую ошибку."
      },
      {
        "q": "Что вернёт get_type_hints(C) для поля x: Annotated[int, \"кг\"] без include_extras=True?",
        "o": [
          "{'x': typing.Annotated[int, 'кг']}",
          "{'x': <class 'int'>}",
          "{'x': 'кг'}",
          "Пустой словарь"
        ],
        "a": 1,
        "e": "По умолчанию get_type_hints снимает Annotated и оставляет базовый тип; метаданные сохраняются только с include_extras=True."
      },
      {
        "q": "Как анализатор (mypy) воспринимает тип Annotated[float, \"м\"]?",
        "o": [
          "Как строку \"м\"",
          "Как новый тип, несовместимый с float",
          "Как float | str",
          "Как обычный float — метаданные он игнорирует"
        ],
        "a": 3,
        "e": "Метаданные Annotated предназначены для вашего кода и библиотек; для проверки типов это просто float."
      }
    ]
  },
  {
    id: "pya-9-4",
    body: `## Зачем обобщённый код
Представьте, что вы написали класс «стек целых чисел», а через неделю понадобился стек строк, потом стек заказов. Писать три одинаковых класса \`IntStack\`, \`StrStack\`, \`OrderStack\` — бессмысленно: код у них одинаковый, отличается только тип элементов. Можно написать один стек без аннотаций — но тогда анализатор не знает, что лежит внутри, и не поможет найти ошибку \`orders.push("опечатка")\`.

**Обобщённый** (generic) код решает обе задачи: он пишется **один раз** для «какого-то типа T», а при использовании тип уточняется: \`Stack[int]\`, \`Stack[str]\`, \`Stack[Order]\`. Знакомство с идеей было в уроке pya-6-3, классические \`TypeVar\` и \`Generic\` — в уроке pya-9-2. Теперь разберём тему целиком: как параметризуются типы, как писать обобщённые функции и классы, какие бывают ограничения на параметры и что из этого видно во время выполнения.

## Параметризация типов
### Параметры и аргументы типа
\`list\` — обобщённый тип с одним **параметром типа**: «тип элементов». Когда вы пишете \`list[int]\`, вы подставляете **аргумент типа** \`int\` — так же, как при вызове функции подставляют аргумент вместо параметра. Это и называется **параметризацией**:

- \`list[int]\`, \`set[str]\` — один параметр;
- \`dict[str, float]\` — два параметра: тип ключей и тип значений;
- \`tuple[int, str]\` — по параметру на каждую позицию, \`tuple[int, ...]\` — любой длины;
- \`Callable[[int], str]\` — список аргументов и результат (прошлый урок).

Параметризованный тип — это тоже объект. Он хранит «исходный» тип и аргументы, их достают уже знакомые \`get_origin\` и \`get_args\`:

\`\`\`python
from typing import get_args, get_origin

t = dict[str, list[int]]
print(t)               # dict[str, list[int]]
print(get_origin(t))   # <class 'dict'>
print(get_args(t))     # (<class 'str'>, list[int])
print(get_args(get_args(t)[1]))   # (<class 'int'>,)
\`\`\`

### Параметризация не меняет поведение
\`list[int]\` можно даже вызвать — получится обычный список. Никакой проверки элементов не происходит:

\`\`\`python
nums = list[int]()
nums.append("не число")    # Python не возражает
print(nums, type(nums))    # ['не число'] <class 'list'>
\`\`\`

Поэтому параметризованный тип нельзя использовать в \`isinstance\`: проверить «список именно целых» Python не может, не перебрав все элементы, и честно отказывается.

\`\`\`python
print(isinstance([1, 2], list))   # True
# isinstance([1, 2], list[int])   # TypeError: isinstance() argument 2 cannot be a parameterized generic
\`\`\`

Это называют **стиранием типов**: аргументы типа нужны анализатору и людям, а во время выполнения объект «забывает», каким типом его параметризовали.

### Обобщённые псевдонимы типов
Псевдоним (\`type Имя = ...\`) тоже может иметь параметры. Тогда он работает как «шаблон» типа:

\`\`\`python
type Pair[T] = tuple[T, T]
type Grid[T] = list[list[T]]
type Mapping2[K, V] = dict[K, list[V]]

def middle(p: Pair[float]) -> float:
    return (p[0] + p[1]) / 2

print(middle((2.0, 5.0)))   # 3.5
print(Pair[int])            # Pair[int]
print(Pair.__value__)       # tuple[T, T]
print(Pair.__type_params__) # (T,)
\`\`\`

\`Pair[int]\` означает \`tuple[int, int]\`, а \`Grid[str]\` — \`list[list[str]]\`. До Python 3.12 то же самое записывали через \`TypeVar\`: \`T = TypeVar("T")\` и \`Pair = tuple[T, T]\` — такую форму вы встретите в старом коде.

### Свои типы можно параметризовать
Квадратные скобки после **вашего** класса работают, только если класс обобщённый — объявлен с параметрами \`class Box[T]\` или унаследован от \`Generic[T]\`. За этим стоит специальный метод класса \`__class_getitem__\`: его вызывает запись \`Box[int]\`. Писать его самим не нужно — Python создаёт его для обобщённых классов. У обычного класса квадратных скобок нет:

\`\`\`python
class Plain:
    pass

class Box[T]:
    pass

print(Box[int])    # __main__.Box[int]
# Plain[int]       # TypeError: type 'Plain' is not subscriptable
\`\`\`

## Обобщённые функции
### Объявление: def имя[T](...)
Функция обобщённая, если её параметры и результат связаны **общим неизвестным типом**. Синтаксис Python 3.12: параметры типа перечисляют в квадратных скобках сразу после имени функции.

\`\`\`python
def first[T](items: list[T]) -> T:
    return items[0]

def repeat[T](value: T, n: int) -> list[T]:
    return [value] * n

print(first([3, 1, 2]))       # 3
print(repeat("ab", 3))        # ['ab', 'ab', 'ab']
\`\`\`

Главное в обобщённой функции — **связь** между аннотациями. \`first(list[T]) -> T\` говорит: «вернётся элемент того же типа, что лежит в списке». Анализатор при каждом вызове сам **выводит** T из аргументов: для \`first([3, 1, 2])\` T = \`int\`, и результат он считает числом; для \`first(["a"])\` T = \`str\`. Подставлять T вручную не нужно и нельзя: \`first[int]([1, 2])\` вызовет \`TypeError: 'function' object is not subscriptable\`.

Сравните с вариантом без обобщения: \`def first(items: list[object]) -> object\` тоже работает, но теряет информацию. После \`x = first([3, 1, 2])\` анализатор знает лишь «какой-то объект», и \`x + 1\` уже считается ошибкой.

### Несколько параметров типа
Параметров может быть сколько угодно. Особенно часто обобщённые функции принимают **функцию** (\`Callable\` из прошлого урока), и тогда параметры типа связывают её вход и выход:

\`\`\`python
from typing import Callable

def map_list[T, R](items: list[T], f: Callable[[T], R]) -> list[R]:
    return [f(x) for x in items]

def group_by[T, K](items: list[T], key: Callable[[T], K]) -> dict[K, list[T]]:
    groups: dict[K, list[T]] = {}
    for item in items:
        groups.setdefault(key(item), []).append(item)
    return groups

print(map_list(["a", "bcd"], len))            # [1, 3]
print(group_by(["кот", "ёж", "лиса", "ум"], len))
# {3: ['кот'], 2: ['ёж', 'ум'], 4: ['лиса']}
\`\`\`

В \`map_list(["a", "bcd"], len)\` анализатор выводит T = \`str\` из списка и R = \`int\` из результата \`len\`, поэтому знает, что результат — \`list[int]\`.

Правило хорошего тона: параметр типа имеет смысл, только если он встречается **хотя бы дважды** (например, в аргументе и в результате). \`def show[T](x: T) -> None\` ничем не лучше \`def show(x: object) -> None\`.

### Ограничение сверху (bound)
Иногда функции нужен не «любой» тип, а тип с определёнными возможностями. Например, \`biggest\` сравнивает элементы, и ей подходит любой тип, «являющийся подтипом float» (\`int\` анализатор тоже считает подходящим для \`float\`). Это записывают через двоеточие: \`[T: float]\` — **верхняя граница** (bound):

\`\`\`python
def biggest[T: float](items: list[T]) -> T:
    best = items[0]
    for x in items[1:]:
        if x > best:
            best = x
    return best

print(biggest([3, 9, 4]))       # 9   (T = int)
print(biggest([0.5, 0.25]))     # 0.5 (T = float)
# biggest(["a", "b"])           # mypy: Value of type variable "T" cannot be "str"
\`\`\`

Граница — это любой тип, в том числе ваш класс или \`Protocol\`. Например, \`[T: Shape]\` — «любой подкласс \`Shape\`»: внутри функции можно вызывать методы \`Shape\`, а снаружи результат сохраняет точный тип (\`Circle\`, а не просто \`Shape\`).

### Ограничение набором типов (constraints)
Другой вариант — перечислить **допустимые типы** в скобках: \`[T: (str, bytes)]\`. Тогда T может быть **ровно одним** из них:

\`\`\`python
def concat[T: (str, bytes)](a: T, b: T) -> T:
    return a + b

print(concat("ab", "cd"))      # abcd
print(concat(b"ab", b"cd"))    # b'abcd'
# concat("ab", b"cd")          # mypy: оба аргумента должны быть одного типа
\`\`\`

Разница с границей: \`[T: float]\` разрешает \`float\` и **все его подтипы**, а \`[T: (int, str)]\` — только \`int\` или только \`str\`, и оба аргумента обязаны быть **одного** из этих типов. Набор нужен, когда функция работает с несколькими несвязанными типами одинаково (строки и байты), граница — когда нужна общая способность.

В старом стиле то же самое: \`T = TypeVar("T", bound=float)\` и \`T = TypeVar("T", str, bytes)\`.

### Параметры типа во время выполнения
Python сохраняет объявленные параметры в атрибуте \`__type_params__\`, а их границы — в атрибутах \`__bound__\` и \`__constraints__\`:

\`\`\`python
print(biggest.__type_params__)                       # (T,)
print(biggest.__type_params__[0].__bound__)          # <class 'float'>
print(concat.__type_params__[0].__constraints__)     # (<class 'str'>, <class 'bytes'>)
print(map_list.__annotations__)
# {'items': list[T], 'f': typing.Callable[[T], R], 'return': list[R]}
\`\`\`

Но **проверки нет**: \`biggest(["b", "a"])\` выполнится и вернёт \`'b'\`. Границы и наборы — правила для анализатора.

## Обобщённые классы
### Объявление: class Имя[T]
Обобщённый класс — контейнер или обёртка, работающая с элементами любого, но **одного** типа. Параметр T можно использовать в аннотациях всех методов и атрибутов:

\`\`\`python
class Stack[T]:
    def __init__(self) -> None:
        self._items: list[T] = []

    def push(self, item: T) -> None:
        self._items.append(item)

    def pop(self) -> T:
        if not self._items:
            raise IndexError("стек пуст")
        return self._items.pop()

    def peek(self) -> T | None:
        return self._items[-1] if self._items else None

    def __len__(self) -> int:
        return len(self._items)

s = Stack[int]()
s.push(1)
s.push(2)
print(s.pop(), len(s), s.peek())   # 2 1 1
\`\`\`

Записи \`s = Stack[int]()\` и \`s: Stack[int] = Stack()\` равноценны: обе говорят анализатору «стек целых». Если позже встретится \`s.push("x")\`, анализатор сообщит об ошибке, а Python выполнит.

### Несколько параметров и обобщённые методы
Класс может иметь несколько параметров типа, а метод — **собственные** параметры, которых нет у класса:

\`\`\`python
from typing import Callable

class Pair[K, V]:
    def __init__(self, key: K, value: V) -> None:
        self.key = key
        self.value = value

    def swap(self) -> "Pair[V, K]":
        return Pair(self.value, self.key)

    def map_value[R](self, f: Callable[[V], R]) -> "Pair[K, R]":
        return Pair(self.key, f(self.value))

p = Pair("возраст", 30)
q = p.map_value(lambda v: v + 1)
print(q.key, q.value)        # возраст 31
r = p.swap()
print(r.key, r.value)        # 30 возраст
\`\`\`

\`map_value[R]\` — обобщённый метод: R выводится из переданной функции. Кавычки в \`-> "Pair[V, K]"\` нужны потому, что аннотации метода вычисляются в момент его определения, а имя \`Pair\` появится только после выполнения всего тела класса. Без кавычек будет \`NameError\`. Аннотация-строка вычисляется «отложенно», анализатор её понимает.

### Обёртка с map: Box[T]
Частый приём — обёртка над значением, которая умеет применять функцию и возвращает новую обёртку **с другим типом**:

\`\`\`python
from typing import Callable

class Box[T]:
    def __init__(self, value: T) -> None:
        self.value = value

    def map[R](self, f: Callable[[T], R]) -> "Box[R]":
        return Box(f(self.value))

b = Box("  42 ").map(str.strip).map(int).map(lambda n: n * 2)
print(b.value)   # 84
\`\`\`

Анализатор отслеживает тип на каждом шаге: \`Box[str]\` → \`Box[str]\` → \`Box[int]\` → \`Box[int]\`.

### Наследование от обобщённых классов
От обобщённого класса можно наследоваться двумя способами.

**Зафиксировать тип**: подкласс работает только с одним конкретным типом.

\`\`\`python
class IntStack(Stack[int]):
    def total(self) -> int:
        return sum(self._items)

st = IntStack()
st.push(5)
st.push(7)
print(st.total())   # 12
\`\`\`

**Оставить параметр**: подкласс тоже обобщённый и передаёт свой T родителю.

\`\`\`python
class LimitedStack[T](Stack[T]):
    def __init__(self, limit: int) -> None:
        super().__init__()
        self.limit = limit

    def push(self, item: T) -> None:
        if len(self) >= self.limit:
            raise OverflowError("стек переполнен")
        super().push(item)

ls = LimitedStack[str](1)
ls.push("a")
try:
    ls.push("b")
except OverflowError as e:
    print(e)   # стек переполнен
\`\`\`

Сведения о параметризации сохраняются в атрибуте \`__orig_bases__\`:

\`\`\`python
print(IntStack.__orig_bases__)       # (__main__.Stack[int],)
print(Stack.__type_params__)         # (T,)
\`\`\`

### Старая запись через Generic
Для сравнения тот же класс в стиле до Python 3.12 (урок pya-9-2):

\`\`\`python
from typing import Generic, TypeVar

T = TypeVar("T")

class OldStack(Generic[T]):
    def __init__(self) -> None:
        self._items: list[T] = []

    def push(self, item: T) -> None:
        self._items.append(item)

print(OldStack[int])            # __main__.OldStack[int]
print(OldStack.__parameters__)  # (~T,)
\`\`\`

Новая запись короче, не требует импортов и создаёт отдельный T для каждого класса — нельзя случайно связать несвязанные классы одной глобальной переменной типа. Старую надо уметь читать: её много в библиотеках.

### Вариантность: почему list[int] — не list[float]
Кажется логичным: раз \`int\` подходит туда, где ждут \`float\`, то и \`list[int]\` подходит туда, где ждут \`list[float]\`. Но анализатор считает иначе:

\`\`\`python
def add_half(nums: list[float]) -> None:
    nums.append(0.5)

ints: list[int] = [1, 2]
add_half(ints)   # mypy: ошибка! иначе в list[int] попадёт 0.5
\`\`\`

Изменяемый контейнер **инвариантен**: \`list[int]\` и \`list[float]\` — несовместимые типы, потому что функция может положить в список «чужой» элемент. Неизменяемые контейнеры **ковариантны**: \`tuple[int, ...]\` можно передать туда, где ждут \`tuple[float, ...]\` — добавить в кортеж ничего нельзя. Поэтому для параметров, которые функция только читает, принято писать «читающие» типы (\`Sequence[float]\` из \`collections.abc\` вместо \`list[float]\`).

Для своих классов с новым синтаксисом вариантность анализатор **выводит сам** по тому, как T используется в методах; в старом стиле её указывали вручную: \`TypeVar("T_co", covariant=True)\`.

## Обобщённые типы во время выполнения
### Что остаётся от параметров
Как и у \`list[int]\`, у ваших классов аргументы типа почти полностью стираются: \`Stack[int]()\` создаёт обычный объект \`Stack\`.

\`\`\`python
s1 = Stack[int]()
s2 = Stack[str]()
print(type(s1) is type(s2))    # True — один и тот же класс
print(isinstance(s1, Stack))   # True
# isinstance(s1, Stack[int])   # TypeError
\`\`\`

Единственный след — атрибут \`__orig_class__\`: если объект создан через \`Stack[int]()\`, Python **после** выполнения \`__init__\` записывает в него параметризованный тип. Внутри \`__init__\` его ещё нет, а при создании \`Stack()\` без скобок — нет совсем.

\`\`\`python
from typing import get_args

class Typed[T]:
    def __init__(self) -> None:
        self.items: list[T] = []

    def add(self, item: T) -> bool:
        expected = get_args(self.__orig_class__)[0]
        if not isinstance(item, expected):
            return False
        self.items.append(item)
        return True

t = Typed[int]()
print(t.__orig_class__)       # __main__.Typed[int]
print(t.add(5), t.add("5"))   # True False
print(t.items)                # [5]
\`\`\`

Это редкий приём. Обычно, если тип нужен во время выполнения, его передают **явно** — параметром типа \`type[T]\` («сам класс T, а не его экземпляр»):

\`\`\`python
class TypedList[T]:
    def __init__(self, item_type: type[T]) -> None:
        self.item_type = item_type
        self.items: list[T] = []

    def add(self, item: object) -> None:
        if not isinstance(item, self.item_type):
            raise TypeError(f"ожидался {self.item_type.__name__}")
        self.items.append(item)

tl = TypedList(str)        # анализатор сам выводит TypedList[str]
tl.add("ok")
try:
    tl.add(1)
except TypeError as e:
    print(e)               # ожидался str
\`\`\`

## Практика: обобщённый репозиторий
Соберём обобщённый класс, обобщённые методы и \`Callable\` в одном примере — хранилище объектов любого типа с поиском:

\`\`\`python
from typing import Callable

class Repository[T]:
    def __init__(self) -> None:
        self._data: dict[int, T] = {}
        self._next_id = 1

    def add(self, item: T) -> int:
        item_id = self._next_id
        self._data[item_id] = item
        self._next_id += 1
        return item_id

    def get(self, item_id: int) -> T | None:
        return self._data.get(item_id)

    def find(self, pred: Callable[[T], bool]) -> list[T]:
        return [x for x in self._data.values() if pred(x)]

    def map[R](self, f: Callable[[T], R]) -> list[R]:
        return [f(x) for x in self._data.values()]

class User:
    def __init__(self, name: str, age: int) -> None:
        self.name = name
        self.age = age

users = Repository[User]()
users.add(User("Аня", 17))
users.add(User("Борис", 25))
adults = users.find(lambda u: u.age >= 18)
print([u.name for u in adults])       # ['Борис']
print(users.map(lambda u: u.age))     # [17, 25]
print(users.get(3))                   # None
\`\`\`

Один класс \`Repository\` годится для пользователей, заказов и чего угодно ещё, а анализатор в каждом случае знает точный тип элементов.

## Типичные ошибки
- Писать \`first[int]([1, 2])\` для функции — это \`TypeError\`: параметр типа функции выводится сам, явно его не подставляют.
- Использовать параметр типа один раз: \`def f[T](x: T) -> None\` — лишнее усложнение, хватит \`object\`.
- Ждать, что \`Stack[int]()\` не даст положить строку: проверку делает анализатор, а не Python.
- Писать \`isinstance(x, list[int])\` или \`isinstance(s, Stack[int])\` — это \`TypeError\`; проверяйте \`isinstance(x, list)\`.
- Обращаться к \`self.__orig_class__\` внутри \`__init__\` — его там ещё нет.
- Путать границу \`[T: float]\` (float и подтипы) с набором \`[T: (int, str)]\` (ровно один из перечисленных).
- Передавать \`list[int]\` в функцию, принимающую \`list[float]\`, и удивляться ошибке анализатора — списки инвариантны.

## Практические советы
- Делайте обобщённым код, который **не зависит** от конкретного типа элементов: контейнеры, кэши, репозитории, утилиты вроде \`first\`, \`chunk\`, \`group_by\`.
- Связывайте параметры типа: если T не встречается хотя бы в двух местах, он не нужен.
- Для параметров, которые функция только читает, предпочитайте неизменяемые типы — так функция принимает больше вариантов.
- Если тип нужен во время выполнения, передавайте его явно параметром \`type[T]\`.
- В новом коде используйте синтаксис \`def f[T]\`, \`class C[T]\`, \`type A[T] = ...\`; старый \`TypeVar\`/\`Generic\` нужен для поддержки Python ниже 3.12.

## Итоги
- Параметризация — подстановка аргументов типа: \`list[int]\`, \`dict[str, V]\`, \`Stack[User]\`; \`get_origin\` и \`get_args\` разбирают такой тип.
- Обобщённая функция \`def f[T, R](...)\` связывает типы аргументов и результата; T выводится из аргументов при каждом вызове. Ограничения: граница \`[T: float]\` и набор \`[T: (str, bytes)]\`.
- Обобщённый класс \`class C[T]\` использует T в атрибутах и методах; методы могут иметь собственные параметры; наследовать можно, фиксируя тип (\`C[int]\`) или передавая параметр дальше (\`class D[T](C[T])\`).
- Во время выполнения аргументы типа стираются: проверок нет, \`isinstance\` с параметризованным типом запрещён, следы остаются в \`__type_params__\`, \`__orig_bases__\` и \`__orig_class__\`.`,
    tasks: [
      {
        "q": "Напишите обобщённую функцию chunk[T](items: list[T], size: int) -> list[list[T]], которая разбивает список на части по size элементов (последняя часть может быть короче). Примените её к списку слов.\n\nВходные данные:\nПервая строка — от 1 до 20 слов через пробел. Вторая строка — целое число size (от 1 до 20).\n\nВыходные данные:\nПо одной строке на каждую часть: слова части через пробел.",
        "lang": "python",
        "solution": "def chunk[T](items: list[T], size: int) -> list[list[T]]:\n    result: list[list[T]] = []\n    for i in range(0, len(items), size):\n        result.append(items[i:i + size])\n    return result\n\n\nwords = input().split()\nsize = int(input())\nfor part in chunk(words, size):\n    print(\" \".join(part))",
        "method": "Параметр типа T связывает вход и выход: из list[str] получится list[list[str]], из list[int] — list[list[int]]. Сам алгоритм от типа элементов не зависит — срезы items[i:i + size] с шагом size. На выполнение [T] не влияет.",
        "tests": [
          {
            "input": "a b c d e\n2",
            "expected": "a b\nc d\ne"
          },
          {
            "input": "один два три\n5",
            "expected": "один два три"
          },
          {
            "input": "1 2 3 4 5 6\n2",
            "expected": "1 2\n3 4\n5 6"
          }
        ]
      },
      {
        "q": "Напишите обобщённый класс Stack[T] с методами push(item: T) -> None, pop() -> T | None (None, если стек пуст), peek() -> T | None и size() -> int. Создайте стек строк Stack[str]() и выполните команды.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). Далее n команд, по одной в строке: «push СЛОВО», «pop», «peek» или «size».\n\nВыходные данные:\nДля команд pop и peek — строка со словом или «пусто», если стек пуст; для size — число элементов. Команда push ничего не выводит.",
        "lang": "python",
        "solution": "class Stack[T]:\n    def __init__(self) -> None:\n        self.items: list[T] = []\n\n    def push(self, item: T) -> None:\n        self.items.append(item)\n\n    def pop(self) -> T | None:\n        if not self.items:\n            return None\n        return self.items.pop()\n\n    def peek(self) -> T | None:\n        if not self.items:\n            return None\n        return self.items[-1]\n\n    def size(self) -> int:\n        return len(self.items)\n\n\nstack = Stack[str]()\nfor _ in range(int(input())):\n    parts = input().split()\n    if parts[0] == \"push\":\n        stack.push(parts[1])\n    elif parts[0] == \"size\":\n        print(stack.size())\n    else:\n        value = stack.pop() if parts[0] == \"pop\" else stack.peek()\n        print(\"пусто\" if value is None else value)",
        "method": "Класс объявлен с параметром типа T, и все методы выражены через него: push принимает T, pop и peek возвращают T | None. Запись Stack[str]() сообщает анализатору, что в стеке строки, а во время выполнения создаёт обычный объект Stack. Пустой стек проверяем через «value is None».",
        "tests": [
          {
            "input": "5\npush a\npush b\npop\npeek\nsize",
            "expected": "b\na\n1"
          },
          {
            "input": "3\npop\nsize\npeek",
            "expected": "пусто\n0\nпусто"
          },
          {
            "input": "6\npush x\npop\npop\npush y\npush z\nsize",
            "expected": "x\nпусто\n2"
          }
        ]
      },
      {
        "q": "Напишите обобщённую функцию group_by[T, K](items: list[T], key: Callable[[T], K]) -> dict[K, list[T]], которая раскладывает элементы по группам по значению ключа. Ключ выбирается командой: «len» — длина слова, «first» — первая буква, «last» — последняя буква.\n\nВходные данные:\nПервая строка — название ключа (len, first или last). Вторая строка — от 1 до 20 слов через пробел.\n\nВыходные данные:\nПо строке на группу в порядке первого появления ключа: «ключ: слова группы через пробел».",
        "lang": "python",
        "solution": "from typing import Callable\n\n\ndef group_by[T, K](items: list[T], key: Callable[[T], K]) -> dict[K, list[T]]:\n    groups: dict[K, list[T]] = {}\n    for item in items:\n        k = key(item)\n        if k not in groups:\n            groups[k] = []\n        groups[k].append(item)\n    return groups\n\n\nKEYS: dict[str, Callable[[str], object]] = {\n    \"len\": len,\n    \"first\": lambda w: w[0],\n    \"last\": lambda w: w[-1],\n}\n\nmode = input()\nfor k, words in group_by(input().split(), KEYS[mode]).items():\n    print(f\"{k}: {' '.join(words)}\")",
        "method": "Два параметра типа: T — тип элементов, K — тип ключа, который возвращает функция key. Для len анализатор выведет K = int, для lambda w: w[0] — K = str. Словарь сохраняет порядок добавления, поэтому группы выводятся в порядке первого появления ключа.",
        "tests": [
          {
            "input": "len\nкот ёж лиса ум рысь",
            "expected": "3: кот\n2: ёж ум\n4: лиса рысь"
          },
          {
            "input": "first\nарбуз банан абрикос вишня брусника",
            "expected": "а: арбуз абрикос\nб: банан брусника\nв: вишня"
          },
          {
            "input": "last\nдом кот сом лот",
            "expected": "м: дом сом\nт: кот лот"
          }
        ]
      },
      {
        "q": "Напишите обобщённую функцию max_by[T](items: list[T], key: Callable[[T], float]) -> T | None, которая возвращает первый элемент с наибольшим значением key (или None для пустого списка), и функцию с верхней границей top[T: float](values: list[T]) -> T, возвращающую наибольшее число. Элементы — пары (имя, балл) типа tuple[str, int].\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк: имя (одно слово) и целый балл (от 0 до 100) через пробел.\n\nВыходные данные:\nТри строки: «Лучший: имя» — участник с наибольшим баллом (при равенстве — первый); «Длинное имя: имя» — участник с самым длинным именем (при равенстве — первый); «Максимум: балл».",
        "lang": "python",
        "solution": "from typing import Callable\n\n\ndef max_by[T](items: list[T], key: Callable[[T], float]) -> T | None:\n    best: T | None = None\n    best_key = 0.0\n    for item in items:\n        k = key(item)\n        if best is None or k > best_key:\n            best = item\n            best_key = k\n    return best\n\n\ndef top[T: float](values: list[T]) -> T:\n    result = values[0]\n    for v in values[1:]:\n        if v > result:\n            result = v\n    return result\n\n\npeople: list[tuple[str, int]] = []\nfor _ in range(int(input())):\n    name, score = input().split()\n    people.append((name, int(score)))\n\nleader = max_by(people, lambda p: p[1])\nlongest = max_by(people, lambda p: len(p[0]))\nprint(\"Лучший:\", leader[0])\nprint(\"Длинное имя:\", longest[0])\nprint(\"Максимум:\", top([p[1] for p in people]))",
        "method": "max_by не знает, что элементы — пары: тип T выводится из списка (tuple[str, int]), и результат имеет тот же тип, поэтому leader[0] — строка. Строгое сравнение «>» оставляет первого из равных. В top граница [T: float] разрешает только числа (int тоже подходит), зато результат сохраняет точный тип: для list[int] вернётся int.",
        "tests": [
          {
            "input": "3\nАня 80\nБорис 95\nВера 95",
            "expected": "Лучший: Борис\nДлинное имя: Борис\nМаксимум: 95"
          },
          {
            "input": "1\nЛев 0",
            "expected": "Лучший: Лев\nДлинное имя: Лев\nМаксимум: 0"
          },
          {
            "input": "4\nКсения 50\nОля 70\nМария 70\nИгорь 10",
            "expected": "Лучший: Оля\nДлинное имя: Ксения\nМаксимум: 70"
          }
        ]
      },
      {
        "q": "Напишите обобщённый класс Box[T] с атрибутом value и обобщённым методом map[R](self, f: Callable[[T], R]) -> \"Box[R]\", который возвращает новую коробку с результатом f(value). Начните с коробки со строкой и примените цепочку преобразований.\nПреобразования: «strip» — убрать пробелы по краям, «int» — превратить в целое число, «double» — умножить на 2, «neg» — сменить знак, «str» — превратить в строку, «len» — длина.\n\nВходные данные:\nПервая строка — начальная строка (может содержать пробелы по краям). Вторая строка — от 1 до 8 названий преобразований через пробел. Гарантируется, что цепочка выполнима (int применяется к строке из цифр, len — к строке, neg — к числу).\n\nВыходные данные:\nДве строки: итоговое значение в виде repr и имя его типа.",
        "lang": "python",
        "solution": "from typing import Callable\n\n\nclass Box[T]:\n    def __init__(self, value: T) -> None:\n        self.value = value\n\n    def map[R](self, f: Callable[[T], R]) -> \"Box[R]\":\n        return Box(f(self.value))\n\n\nSTEPS: dict[str, Callable[[object], object]] = {\n    \"strip\": str.strip,\n    \"int\": int,\n    \"double\": lambda v: v * 2,\n    \"neg\": lambda v: -v,\n    \"str\": str,\n    \"len\": len,\n}\n\nbox: Box[object] = Box(input())\nfor name in input().split():\n    box = box.map(STEPS[name])\nprint(repr(box.value))\nprint(type(box.value).__name__)",
        "method": "У метода map собственный параметр типа R: он выводится из переданной функции, поэтому из Box[str] через int получается Box[int]. Метод не меняет коробку, а возвращает новую — такие цепочки легко читать. Аннотация в кавычках нужна, потому что имя Box ещё не определено, пока выполняется тело класса.",
        "tests": [
          {
            "input": "  21 \nstrip int double",
            "expected": "42\nint"
          },
          {
            "input": "abc\ndouble len neg str",
            "expected": "'-6'\nstr"
          },
          {
            "input": "007\nint str len",
            "expected": "1\nint"
          }
        ]
      },
      {
        "q": "Напишите обобщённый класс TypedList[T], который при создании получает сам тип элементов: __init__(self, item_type: type[T]). Метод add(item: object) -> bool добавляет элемент, только если isinstance(item, item_type), и возвращает, добавлен ли он. Слова ввода превращайте в значения: сначала пробуйте int, затем float, иначе оставляйте строкой.\n\nВходные данные:\nПервая строка — имя типа: int, float или str. Вторая строка — от 1 до 15 слов через пробел.\n\nВыходные данные:\nДве строки: «Принято: » и принятые значения через пробел (или «Принято: -», если ничего не принято); «Отклонено: K» — сколько значений не подошло.",
        "lang": "python",
        "solution": "class TypedList[T]:\n    def __init__(self, item_type: type[T]) -> None:\n        self.item_type = item_type\n        self.items: list[T] = []\n\n    def add(self, item: object) -> bool:\n        if isinstance(item, self.item_type):\n            self.items.append(item)\n            return True\n        return False\n\n\ndef parse(word: str) -> object:\n    try:\n        return int(word)\n    except ValueError:\n        pass\n    try:\n        return float(word)\n    except ValueError:\n        return word\n\n\nTYPES: dict[str, type] = {\"int\": int, \"float\": float, \"str\": str}\n\ntl = TypedList(TYPES[input()])\nrejected = 0\nfor word in input().split():\n    if not tl.add(parse(word)):\n        rejected += 1\naccepted = \" \".join(str(x) for x in tl.items)\nprint(\"Принято:\", accepted if accepted else \"-\")\nprint(\"Отклонено:\", rejected)",
        "method": "Аргументы типа стираются при выполнении, поэтому, если тип нужен для проверки, его передают явно параметром type[T] — «сам класс T». Анализатор по TypedList(int) сам выведет TypedList[int], а isinstance(item, self.item_type) проверит значение во время работы программы.",
        "tests": [
          {
            "input": "int\n5 2.5 кот -3 7",
            "expected": "Принято: 5 -3 7\nОтклонено: 2"
          },
          {
            "input": "float\n1 2.0 3.5 x",
            "expected": "Принято: 2.0 3.5\nОтклонено: 2"
          },
          {
            "input": "str\n10 20",
            "expected": "Принято: -\nОтклонено: 2"
          }
        ]
      },
      {
        "q": "Напишите обобщённый кэш Cache[K, V] с ограниченной ёмкостью. Метод put(key: K, value: V) -> None сохраняет значение; если ключ новый, а кэш полон, сначала удаляется давно не использованный ключ. Метод get(key: K) -> V | None возвращает значение или None. И get, и put делают ключ «самым свежим». Используйте то, что словарь хранит ключи в порядке добавления: «освежить» ключ — удалить его и добавить заново.\n\nВходные данные:\nПервая строка — ёмкость кэша (целое число от 1 до 5). Вторая — целое число n (от 1 до 20). Далее n команд: «put КЛЮЧ ЗНАЧЕНИЕ» (значение — целое число) или «get КЛЮЧ».\n\nВыходные данные:\nДля каждой команды get — значение или «нет». В конце строка «Ключи: » и ключи кэша от самого старого к самому свежему через пробел.",
        "lang": "python",
        "solution": "class Cache[K, V]:\n    def __init__(self, capacity: int) -> None:\n        self.capacity = capacity\n        self.data: dict[K, V] = {}\n\n    def get(self, key: K) -> V | None:\n        if key not in self.data:\n            return None\n        value = self.data.pop(key)\n        self.data[key] = value\n        return value\n\n    def put(self, key: K, value: V) -> None:\n        if key in self.data:\n            self.data.pop(key)\n        elif len(self.data) >= self.capacity:\n            oldest = next(iter(self.data))\n            self.data.pop(oldest)\n        self.data[key] = value\n\n\ncache = Cache[str, int](int(input()))\nfor _ in range(int(input())):\n    parts = input().split()\n    if parts[0] == \"put\":\n        cache.put(parts[1], int(parts[2]))\n    else:\n        value = cache.get(parts[1])\n        print(\"нет\" if value is None else value)\nprint(\"Ключи:\", \" \".join(cache.data))",
        "method": "Два параметра типа: K для ключей и V для значений; Cache[str, int] — кэш «строка -> число». Самый старый ключ — первый в словаре, его даёт next(iter(self.data)). Возвращаемый тип V | None требует проверки «is None»: значение 0 — настоящее значение, а не промах кэша.",
        "tests": [
          {
            "input": "2\n5\nput a 1\nput b 2\nget a\nput c 3\nget b",
            "expected": "1\nнет\nКлючи: a c"
          },
          {
            "input": "1\n3\nget x\nput x 0\nget x",
            "expected": "нет\n0\nКлючи: x"
          },
          {
            "input": "3\n6\nput a 1\nput b 2\nput c 3\nput a 10\nput d 4\nget a",
            "expected": "10\nКлючи: c d a"
          }
        ]
      },
      {
        "q": "Напишите обобщённый класс Checked[T], который узнаёт свой аргумент типа во время выполнения: метод add(item: object) -> bool берёт тип из get_args(self.__orig_class__)[0] и добавляет элемент в список items, только если он этого типа. Объект создавайте выражением Checked[тип]() — например, Checked[int](). Слова ввода превращайте в значения: сначала пробуйте int, затем float, иначе строка.\n\nВходные данные:\nПервая строка — имя типа: int, float или str. Вторая строка — от 1 до 15 слов через пробел.\n\nВыходные данные:\nТри строки: «Тип: имя» (имя типа, взятое из __orig_class__); «Принято: N»; «Элементы: » и принятые значения через запятую с пробелом (или «Элементы: -», если их нет).",
        "lang": "python",
        "solution": "from typing import get_args\n\n\nclass Checked[T]:\n    def __init__(self) -> None:\n        self.items: list[T] = []\n\n    def item_type(self) -> type:\n        return get_args(self.__orig_class__)[0]\n\n    def add(self, item: object) -> bool:\n        if isinstance(item, self.item_type()):\n            self.items.append(item)\n            return True\n        return False\n\n\ndef parse(word: str) -> object:\n    try:\n        return int(word)\n    except ValueError:\n        pass\n    try:\n        return float(word)\n    except ValueError:\n        return word\n\n\nTYPES: dict[str, type] = {\"int\": int, \"float\": float, \"str\": str}\n\nbox = Checked[TYPES[input()]]()\ncount = 0\nfor word in input().split():\n    if box.add(parse(word)):\n        count += 1\nprint(\"Тип:\", box.item_type().__name__)\nprint(\"Принято:\", count)\nvalues = \", \".join(str(x) for x in box.items)\nprint(\"Элементы:\", values if values else \"-\")",
        "method": "Когда объект создан через Checked[int](), Python после __init__ записывает в него атрибут __orig_class__ = Checked[int]. get_args достаёт из него аргумент типа. Поэтому читать __orig_class__ можно в методах, но не в __init__. Квадратные скобки можно применять к классу и с типом из переменной: Checked[TYPES[name]].",
        "tests": [
          {
            "input": "int\n3 x 4.5 10",
            "expected": "Тип: int\nПринято: 2\nЭлементы: 3, 10"
          },
          {
            "input": "str\nкот 1 пёс 2.0",
            "expected": "Тип: str\nПринято: 2\nЭлементы: кот, пёс"
          },
          {
            "input": "float\n1 2 3",
            "expected": "Тип: float\nПринято: 0\nЭлементы: -"
          }
        ]
      },
      {
        "q": "Объявите обобщённый псевдоним type Grid[T] = list[list[T]] и напишите обобщённые функции transpose[T](g: Grid[T]) -> Grid[T] (поменять строки и столбцы местами) и map_grid[T, R](g: Grid[T], f: Callable[[T], R]) -> Grid[R] (применить f к каждой клетке). Прочитайте таблицу слов, транспонируйте её, затем получите таблицу длин слов транспонированной таблицы.\n\nВходные данные:\nПервая строка — два целых числа r и c (от 1 до 5): число строк и столбцов. Далее r строк по c слов через пробел.\n\nВыходные данные:\nСначала c строк транспонированной таблицы (слова через пробел), затем строка «---», затем c строк таблицы длин (числа через пробел).",
        "lang": "python",
        "solution": "from typing import Callable\n\ntype Grid[T] = list[list[T]]\n\n\ndef transpose[T](g: Grid[T]) -> Grid[T]:\n    return [[row[j] for row in g] for j in range(len(g[0]))]\n\n\ndef map_grid[T, R](g: Grid[T], f: Callable[[T], R]) -> Grid[R]:\n    return [[f(cell) for cell in row] for row in g]\n\n\nr, c = map(int, input().split())\ngrid: Grid[str] = [input().split() for _ in range(r)]\nt = transpose(grid)\nfor row in t:\n    print(\" \".join(row))\nprint(\"---\")\nfor row in map_grid(t, len):\n    print(*row)",
        "method": "Grid[T] — обобщённый псевдоним: Grid[str] означает list[list[str]]. transpose сохраняет тип клеток, а map_grid меняет его с T на R — для len получится Grid[int]. Вложенные comprehension строят новые списки и не меняют исходную таблицу.",
        "tests": [
          {
            "input": "2 3\nа бб ввв\nгггг д ее",
            "expected": "а гггг\nбб д\nввв ее\n---\n1 4\n2 1\n3 2"
          },
          {
            "input": "1 1\nслово",
            "expected": "слово\n---\n5"
          },
          {
            "input": "3 2\nкот ёж\nлиса ум\nрысь бобр",
            "expected": "кот лиса рысь\nёж ум бобр\n---\n3 4 4\n2 2 4"
          }
        ]
      },
      {
        "q": "Напишите обобщённый класс Repository[T] — хранилище объектов с автоматическими номерами: add(item: T) -> int (номера идут с 1), get(item_id: int) -> T | None, find(pred: Callable[[T], bool]) -> list[T], count() -> int. Создайте Repository[User] для класса User(name: str, age: int) и выполните запросы.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк: имя (одно слово) и возраст (целое число от 1 до 100). Затем строка с числом q (от 1 до 10) и q запросов: «get ID» (ID — целое число), «older N» (возраст строго больше N), «younger N» (возраст строго меньше N) или «count».\n\nВыходные данные:\nДля каждого запроса строка: для get — «имя возраст» или «не найден»; для older и younger — имена найденных пользователей через пробел в порядке добавления или «никого»; для count — число пользователей.",
        "lang": "python",
        "solution": "from typing import Callable\n\n\nclass Repository[T]:\n    def __init__(self) -> None:\n        self._data: dict[int, T] = {}\n        self._next_id = 1\n\n    def add(self, item: T) -> int:\n        item_id = self._next_id\n        self._data[item_id] = item\n        self._next_id += 1\n        return item_id\n\n    def get(self, item_id: int) -> T | None:\n        return self._data.get(item_id)\n\n    def find(self, pred: Callable[[T], bool]) -> list[T]:\n        return [x for x in self._data.values() if pred(x)]\n\n    def count(self) -> int:\n        return len(self._data)\n\n\nclass User:\n    def __init__(self, name: str, age: int) -> None:\n        self.name = name\n        self.age = age\n\n\nrepo = Repository[User]()\nfor _ in range(int(input())):\n    name, age = input().split()\n    repo.add(User(name, int(age)))\n\nfor _ in range(int(input())):\n    parts = input().split()\n    if parts[0] == \"count\":\n        print(repo.count())\n    elif parts[0] == \"get\":\n        user = repo.get(int(parts[1]))\n        print(\"не найден\" if user is None else f\"{user.name} {user.age}\")\n    else:\n        n = int(parts[1])\n        if parts[0] == \"older\":\n            found = repo.find(lambda u: u.age > n)\n        else:\n            found = repo.find(lambda u: u.age < n)\n        print(\" \".join(u.name for u in found) if found else \"никого\")",
        "method": "Repository ничего не знает о пользователях: все методы выражены через T, а условие поиска приходит снаружи функцией Callable[[T], bool]. Для Repository[User] анализатор знает, что get возвращает User | None, поэтому сначала проверяем None, а потом обращаемся к user.name.",
        "tests": [
          {
            "input": "3\nАня 17\nБорис 25\nВера 31\n4\nget 2\nolder 18\nyounger 10\ncount",
            "expected": "Борис 25\nБорис Вера\nникого\n3"
          },
          {
            "input": "1\nЛев 50\n3\nget 5\nyounger 51\nolder 50",
            "expected": "не найден\nЛев\nникого"
          },
          {
            "input": "4\nann 20\nbob 20\ncid 19\ndan 40\n3\nolder 19\nget 4\ncount",
            "expected": "ann bob dan\ndan 40\n4"
          }
        ]
      }
    ],
    quiz: [
      {
        "q": "Что такое параметризация типа?",
        "o": [
          "Подстановка аргументов типа в обобщённый тип, например list[int]",
          "Преобразование значения к нужному типу",
          "Проверка типа во время выполнения",
          "Объявление параметров функции"
        ],
        "a": 0,
        "e": "list — обобщённый тип с параметром «тип элементов», а list[int] — его параметризация аргументом int."
      },
      {
        "q": "Что напечатает get_args(dict[str, int])?",
        "o": [
          "dict",
          "(<class 'str'>, <class 'int'>)",
          "[str, int]",
          "<class 'dict'>"
        ],
        "a": 1,
        "e": "get_args возвращает кортеж аргументов типа, get_origin — исходный тип (dict)."
      },
      {
        "q": "Что произойдёт при выполнении isinstance([1, 2], list[int])?",
        "o": [
          "True",
          "False",
          "TypeError: параметризованный тип нельзя использовать в isinstance",
          "Python проверит все элементы и вернёт True"
        ],
        "a": 2,
        "e": "Аргументы типа стираются при выполнении; проверить можно только isinstance(x, list)."
      },
      {
        "q": "Как в Python 3.12 объявить обобщённую функцию с параметром типа T?",
        "o": [
          "def f(T)(x: T) -> T:",
          "def f<T>(x: T) -> T:",
          "def f(x: T) -> T: (без объявления)",
          "def f[T](x: T) -> T:"
        ],
        "a": 3,
        "e": "Параметры типа перечисляются в квадратных скобках сразу после имени функции."
      },
      {
        "q": "Чем граница [T: float] отличается от набора [T: (int, str)]?",
        "o": [
          "Ничем",
          "Граница разрешает float и его подтипы, набор — ровно один из перечисленных типов",
          "Набор разрешает любые подтипы int и str, граница — только float",
          "Граница проверяется при выполнении, набор — нет"
        ],
        "a": 1,
        "e": "bound задаёт верхнюю границу, constraints — закрытый список; ни то, ни другое Python при выполнении не проверяет."
      },
      {
        "q": "Что создаст выражение Stack[int]() для класса Stack[T]?",
        "o": [
          "Обычный объект Stack, проверки типа элементов нет",
          "Объект особого класса Stack_int",
          "Стек, в который нельзя положить строку",
          "TypeError"
        ],
        "a": 0,
        "e": "Квадратные скобки — подсказка анализатору; type(Stack[int]()) is Stack. Python лишь запишет __orig_class__."
      },
      {
        "q": "Почему list[int] нельзя передать туда, где ожидается list[float]?",
        "o": [
          "Потому что int и float несовместимы",
          "Можно, это всегда разрешено",
          "Изменяемый список инвариантен: функция могла бы добавить в него float",
          "Из-за стирания типов"
        ],
        "a": 2,
        "e": "Для чтения подходят ковариантные типы вроде Sequence[float] или tuple[float, ...]; list инвариантен."
      },
      {
        "q": "Как унаследовать обобщённый класс, оставив подкласс тоже обобщённым?",
        "o": [
          "class Sub(Base):",
          "class Sub(Base[int]):",
          "class Sub[T](Base):",
          "class Sub[T](Base[T]):"
        ],
        "a": 3,
        "e": "Подкласс объявляет свой T и передаёт его родителю; Sub(Base[int]) фиксирует тип int."
      },
      {
        "q": "Когда у объекта появляется атрибут __orig_class__?",
        "o": [
          "Всегда, при создании любого объекта",
          "Когда объект создан через параметризованный класс, например Box[int](), — после выполнения __init__",
          "Только внутри __init__",
          "Только у классов, унаследованных от Generic"
        ],
        "a": 1,
        "e": "Python записывает __orig_class__ после __init__ и только при вызове параметризованного класса; Box() без скобок его не получает."
      },
      {
        "q": "Что означает type Pair[T] = tuple[T, T]?",
        "o": [
          "Обобщённый псевдоним: Pair[int] — это tuple[int, int]",
          "Создание нового класса Pair",
          "Кортеж из двух переменных типа, доступный во время выполнения как значение",
          "Ошибку: псевдонимы не бывают обобщёнными"
        ],
        "a": 0,
        "e": "Команда type с параметрами создаёт обобщённый псевдоним; Pair.__value__ хранит tuple[T, T]."
      }
    ]
  }
]);
