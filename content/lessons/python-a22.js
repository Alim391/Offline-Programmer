// Продвинутый Python — блок 13: globals, locals, vars, dir, type; дескрипторы, метаклассы и интроспекция (inspect).
addLessons("python-pro", [
  {
    id: "pya-13-2",
    body: `## О чём этот урок
В уроке про пространства имён (pya-12-2) вы узнали, что каждое имя в Python живёт в каком-то пространстве имён: локальном (внутри функции), объемлющем, глобальном (уровень модуля) или встроенном. В прошлом уроке (pya-13-1) вы научились читать и менять атрибуты по имени-строке через \`getattr\`, \`setattr\`, \`hasattr\` и \`delattr\`.

Теперь соберём набор встроенных функций, которые позволяют программе **заглянуть внутрь самой себя** — увидеть, какие имена существуют прямо сейчас, какие атрибуты есть у объекта и какого он типа:

- \`globals()\` — словарь глобальных имён модуля;
- \`locals()\` — словарь локальных имён текущей области;
- \`vars()\` — словарь атрибутов объекта (его \`__dict__\`);
- \`dir()\` — отсортированный список доступных имён или атрибутов;
- \`type()\` — тип объекта (и, с тремя аргументами, создание нового класса).

Всё это — инструменты **интроспекции** (от латинского «смотреть внутрь»). Они нужны отладчикам, IDE, фреймворкам тестирования, системам плагинов, сериализаторам — и вам, когда вы исследуете незнакомый объект в интерактивной консоли. В следующем уроке (pya-13-3) интроспекция продолжится модулем \`inspect\`.

> В приложении программа запускается не из файла, поэтому служебных имён в глобальной области меньше, чем при запуске \`python script.py\`. Во всех примерах мы отфильтровываем имена, начинающиеся с подчёркивания, — так вывод одинаков везде.

## globals()
\`globals()\` возвращает **словарь глобального пространства имён текущего модуля**: ключи — имена (строки), значения — объекты, к которым они привязаны. Это не копия, а **настоящий словарь**, в котором Python хранит глобальные переменные модуля.

\`\`\`python
limit = 10
title = "Отчёт"


def show():
    return "show"


names = []
for name in list(globals()):     # list(): копия ключей, см. ниже
    if not name.startswith("_"):
        names.append(name)
print(sorted(names))          # ['limit', 'names', 'show', 'title']
print(globals()["limit"])     # 10
print(globals()["show"]())    # show
\`\`\`

Обратите внимание: в словаре оказались и переменные, и функция \`show\` (функция — тоже объект, привязанный к имени), и даже сам список \`names\`, потому что к моменту перебора он уже был создан. А вот \`name\` в списке нет: копию ключей \`list(globals())\` сделали до того, как цикл впервые присвоил переменную \`name\`. В реальном скрипте вы увидите и служебные имена: \`__name__\`, \`__doc__\`, \`__file__\`, \`__builtins__\` и другие — их набор зависит от способа запуска.

### globals() внутри функции
Важная деталь: \`globals()\` всегда возвращает глобальные имена **того модуля, где написана функция**, а не того места, откуда её вызвали. Внутри функции \`globals()\` не видит её локальных переменных:

\`\`\`python
counter = 0


def check():
    local_value = 5
    print("counter" in globals())       # True
    print("local_value" in globals())   # False — это локальное имя


check()
\`\`\`

### Запись в globals()
Поскольку это настоящий словарь модуля, запись в него создаёт или меняет глобальную переменную:

\`\`\`python
globals()["speed"] = 120
print(speed)                 # 120

for i in range(3):
    globals()[f"item_{i}"] = i * i
print(item_0, item_1, item_2)   # 0 1 4
\`\`\`

Это работает, но так делать почти никогда не нужно. Создание переменных с именами «из воздуха» запутывает код: редактор не знает про \`item_1\`, поиск по проекту его не найдёт, линтер подчеркнёт как неопределённое. Если нужны «переменные с вычисляемыми именами», используйте **обычный словарь**: \`items = {}\` и \`items[f"item_{i}"] = ...\`.

Сравните с оператором \`global\`, который вы знаете из базового курса: \`global x\` внутри функции говорит «присваивание \`x\` меняет глобальное имя». \`globals()["x"] = ...\` делает то же самое без объявления, но менее явно.

### Практическое применение: поиск функции по имени
Законное и частое применение \`globals()\` — найти функцию по строке, например при разборе команд:

\`\`\`python
def cmd_add(a, b):
    return a + b


def cmd_mul(a, b):
    return a * b


line = "mul 6 7"
parts = line.split()
func = globals().get("cmd_" + parts[0])
if callable(func):
    print(func(int(parts[1]), int(parts[2])))   # 42
else:
    print("неизвестная команда")
\`\`\`

Префикс \`cmd_\` важен: без него пользователь мог бы «вызвать» любую глобальную функцию программы. Ещё надёжнее — явный словарь команд \`{"add": cmd_add, "mul": cmd_mul}\`; \`globals()\` удобен, когда команд много и они добавляются часто.

Ещё одно применение — **автоматический сбор** функций по соглашению об именах. Так, например, тестовые фреймворки находят функции, начинающиеся с \`test_\`:

\`\`\`python
def test_sum():
    return sum([1, 2]) == 3


def test_upper():
    return "a".upper() == "A"


def helper():
    return None


found = []
for name, obj in list(globals().items()):
    if name.startswith("test_") and callable(obj):
        found.append(name)
for name in sorted(found):
    print(name, globals()[name]())
# test_sum True
# test_upper True
\`\`\`

Мы перебираем \`list(globals().items())\`, а не сам словарь: в цикле создаются новые глобальные имена (\`name\`, \`obj\`), а менять словарь во время перебора нельзя — будет \`RuntimeError: dictionary changed size during iteration\`. Это типичная ошибка при работе с \`globals()\`.

## locals()
\`locals()\` возвращает словарь **локальных имён текущей области**. Где вы её вызываете, то она и показывает:

- **внутри функции** — параметры и локальные переменные этой функции;
- **на уровне модуля** — то же, что \`globals()\`;
- **в теле класса** — имена, уже определённые в теле класса.

\`\`\`python
def area(width, height, unit="см"):
    result = width * height
    print(locals())


area(3, 4)
# {'width': 3, 'height': 4, 'unit': 'см', 'result': 12}
\`\`\`

Имена идут в порядке появления: сначала параметры, потом локальные переменные по мере присваивания. Если вызвать \`locals()\` в начале функции, вы увидите **только параметры** — удобный способ «запомнить, с чем функцию вызвали»:

\`\`\`python
def connect(host, port=5432, timeout=10):
    params = dict(locals())       # копия снимка: только параметры
    print(params)
    attempts = 3


connect("db.local", timeout=30)
# {'host': 'db.local', 'port': 5432, 'timeout': 30}
\`\`\`

### locals() для форматирования
Иногда \`locals()\` передают в \`str.format\`, чтобы подставить локальные переменные по имени:

\`\`\`python
def card(name, age):
    city = "Казань"
    template = "{name}, {age} лет, город {city}"
    return template.format(**locals())


print(card("Анна", 30))    # Анна, 30 лет, город Казань
\`\`\`

Распаковка \`**locals()\` передаёт все локальные имена как именованные аргументы, а \`format\` берёт нужные. Лишние (\`template\`) он просто игнорирует. В обычном коде лучше f-строка, но если **шаблон приходит извне** (из файла настроек или от пользователя), приём с \`format(**locals())\` полезен.

### Изменять locals() внутри функции нельзя
Главное отличие от \`globals()\`: словарь, полученный из \`locals()\` внутри функции, — это **снимок**. Запись в него **не создаёт и не меняет** локальные переменные функции:

\`\`\`python
def demo():
    x = 1
    locals()["x"] = 100      # не влияет на x
    locals()["y"] = 5        # не создаёт y
    print(x)                 # 1
    try:
        print(y)
    except NameError as e:
        print("NameError:", e)


demo()
# 1
# NameError: name 'y' is not defined
\`\`\`

Причина в устройстве интерпретатора (вспомните урок о байткоде): локальные переменные функции хранятся не в словаре, а в массиве «быстрых» слотов, и компилятор заранее знает все локальные имена. Словарь \`locals()\` строится по запросу. Подробности поведения различаются между версиями Python, поэтому правило простое: **используйте \`locals()\` внутри функций только для чтения**.

### Снимок лучше копировать: dict(locals())
Есть тонкость, о которую легко споткнуться. В Python 3.12 и раньше каждый вызов \`locals()\` внутри функции возвращает **один и тот же** словарь и при каждом вызове дописывает в него текущие локальные имена. В Python 3.13 (PEP 667) каждый вызов возвращает **новый** независимый снимок. Код, который сохраняет результат \`locals()\` и потом снова вызывает \`locals()\`, ведёт себя по-разному:

\`\`\`python
def f(a):
    first = locals()
    b = 2
    second = locals()
    print(sorted(first))


f(1)
# Python 3.12: ['a', 'b', 'first']  — first «дописался» вторым вызовом
# Python 3.13: ['a']
\`\`\`

Надёжный способ, одинаковый во всех версиях, — сразу сделать копию: \`params = dict(locals())\`. Тогда снимок не изменится, что бы ни происходило дальше.

На уровне модуля \`locals() is globals()\` — это один и тот же словарь, и запись в него работает. Но полагаться на это не стоит: читатель кода ожидает, что \`locals()\` только читают.

### locals() в теле класса
Тело класса выполняется как обычный блок кода со своим пространством имён. \`locals()\` в теле класса показывает, что уже определено:

\`\`\`python
class Settings:
    debug = False
    level = 3
    names = []
    for key in list(locals()):
        if not key.startswith("_"):
            names.append(key)


print(Settings.names)    # ['debug', 'level', 'names']
\`\`\`

Список \`names\` тоже попал в результат — к моменту вызова \`locals()\` он уже был определён. Пример учебный, но он показывает важную вещь: пока выполняется тело, класса ещё нет — есть только словарь имён, который потом станет атрибутами класса (именно этот словарь получает метакласс, о чём подробнее в следующем уроке).

## vars()
\`vars(obj)\` возвращает **атрибут \`__dict__\` объекта** — словарь его собственных атрибутов. \`vars()\` без аргумента работает как \`locals()\`.

\`\`\`python
class Point:
    dims = 2                      # атрибут класса

    def __init__(self, x, y):
        self.x = x                # атрибуты экземпляра
        self.y = y


p = Point(3, 4)
print(vars(p))                    # {'x': 3, 'y': 4}
print(vars(p) is p.__dict__)      # True — тот же словарь
\`\`\`

В \`vars(p)\` нет \`dims\`: атрибут класса принадлежит классу, а не экземпляру. Нет там и методов — они тоже живут в классе.

### Изменение через vars()
В отличие от \`locals()\` в функции, \`vars(obj)\` возвращает **живой** словарь объекта. Изменения сразу видны как атрибуты:

\`\`\`python
p = Point(1, 2)
vars(p)["x"] = 10
vars(p).update({"y": 20, "label": "A"})
print(p.x, p.y, p.label)          # 10 20 A
\`\`\`

Это удобно, чтобы заполнить объект из словаря (например, из настроек). Но учтите: запись прямо в \`__dict__\` **обходит** \`property\` и дескрипторы данных с их проверками (\`setattr\` их не обходит). Если в классе есть свойства с валидацией, заполняйте объект через \`setattr(obj, key, value)\`.

### vars() у класса
У класса тоже есть \`__dict__\`, но это не обычный словарь, а **\`mappingproxy\`** — обёртка только для чтения. Читать можно, менять напрямую — нет (для изменения класса используйте \`setattr\`):

\`\`\`python
own = []
for name in vars(Point):
    if not name.startswith("_"):
        own.append(name)
print(own)                              # ['dims']
print(type(vars(Point)).__name__)       # mappingproxy
try:
    vars(Point)["z"] = 0
except TypeError as e:
    print("TypeError")                  # TypeError
setattr(Point, "z", 0)
print(Point.z)                          # 0
\`\`\`

Сочетание \`vars(obj)\` и \`vars(type(obj))\` позволяет понять, **откуда берётся атрибут** — из экземпляра или из класса:

\`\`\`python
class Config:
    color = "серый"
    size = 10


c = Config()
c.size = 12
for name in ["color", "size"]:
    where = "экземпляр" if name in vars(c) else "класс"
    print(name, getattr(c, name), where)
# color серый класс
# size 12 экземпляр
\`\`\`

### Когда vars() не работает
У объектов без \`__dict__\` функция \`vars\` выбрасывает \`TypeError\`. Это встроенные типы (числа, строки, списки) и классы со \`__slots__\`:

\`\`\`python
try:
    vars(42)
except TypeError as e:
    print(e)              # vars() argument must have __dict__ attribute


class Slim:
    __slots__ = ("a",)

    def __init__(self):
        self.a = 1


try:
    vars(Slim())
except TypeError:
    print("у Slim нет __dict__")
\`\`\`

\`vars()\` показывает **только собственные** атрибуты объекта. Чтобы увидеть всё, что доступно через точку (включая унаследованное), нужен \`dir()\`.

## dir()
\`dir()\` возвращает **отсортированный список имён**:

- \`dir()\` без аргумента — имена текущей локальной области (как ключи \`locals()\`, но отсортированные);
- \`dir(obj)\` — атрибуты объекта: собственные, класса и всех родителей.

\`\`\`python
def f():
    b = 2
    a = 1
    print(dir())      # ['a', 'b'] — отсортировано


f()
\`\`\`

### dir(obj): всё, что доступно через точку
\`\`\`python
class Animal:
    legs = 4

    def speak(self):
        return "..."


class Dog(Animal):
    def fetch(self):
        return "несу мяч"


d = Dog()
d.name = "Шарик"

public = []
for name in dir(d):
    if not name.startswith("_"):
        public.append(name)
print(public)     # ['fetch', 'legs', 'name', 'speak']
print(len(dir(d)) > len(public))   # True — много служебных имён
\`\`\`

Здесь есть и атрибут экземпляра \`name\`, и метод \`fetch\` из \`Dog\`, и \`legs\` со \`speak\`, унаследованные от \`Animal\`. А ещё — десятки «магических» имён от \`object\`: \`__init__\`, \`__eq__\`, \`__repr__\`… Их список зависит от версии Python, поэтому в программах почти всегда фильтруют имена по подчёркиванию.

Сравните \`vars\` и \`dir\`:

\`\`\`text
vars(d)  -> {'name': 'Шарик'}              словарь, только свои атрибуты
dir(d)   -> [..., 'fetch', 'legs', 'name', 'speak']   список имён, всё доступное
\`\`\`

### dir() встроенных типов
\`dir\` — отличный способ быстро вспомнить методы типа:

\`\`\`python
methods = []
for name in dir(list):
    if not name.startswith("_"):
        methods.append(name)
print(methods)
# ['append', 'clear', 'copy', 'count', 'extend', 'index', 'insert', 'pop', 'remove', 'reverse', 'sort']

for name in dir(str):
    if name.startswith("is"):
        print(name, end=" ")
# isalnum isalpha isascii isdecimal isdigit isidentifier islower isnumeric isprintable isspace istitle isupper
\`\`\`

Применённая к модулю (\`import math; dir(math)\`), функция покажет его функции и константы. Но учтите: в новых версиях Python в модули добавляют функции, так что полный список \`dir(math)\` в 3.12 и 3.13 отличается. Опирайтесь на конкретные имена (\`"sqrt" in dir(math)\` или \`hasattr(math, "sqrt")\`), а не на весь список.

### Своё поведение: __dir__
Класс может определить метод \`__dir__\`, и \`dir(obj)\` вызовет его, а результат **отсортирует**. Это полезно для объектов с «виртуальными» атрибутами, которые обрабатывает \`__getattr__\` (вы видели его в прошлом уроке): без \`__dir__\` их не увидит ни \`dir\`, ни автодополнение в редакторе.

\`\`\`python
class Record:
    def __init__(self, data):
        self._data = data

    def __getattr__(self, name):
        try:
            return self._data[name]
        except KeyError:
            raise AttributeError(name) from None

    def __dir__(self):
        return list(self._data) + ["keys_count"]

    @property
    def keys_count(self):
        return len(self._data)


r = Record({"title": "Дюна", "author": "Герберт"})
print(r.title)       # Дюна
print(dir(r))        # ['author', 'keys_count', 'title']
\`\`\`

Типичные ошибки с \`dir\`:

- считать, что \`dir\` показывает **все** атрибуты. Документация прямо говорит: это список «для удобства», а не точный. Атрибуты из \`__getattr__\` в нём не появятся без \`__dir__\`;
- проверять \`"x" in dir(obj)\` там, где честнее \`hasattr(obj, "x")\`;
- сравнивать полный вывод \`dir()\` между версиями Python.

## type()
\`type()\` с одним аргументом возвращает **тип объекта** — класс, экземпляром которого он является:

\`\`\`python
print(type(42))             # <class 'int'>
print(type("hi").__name__)  # str
print(type([1, 2]) is list) # True


class User:
    pass


u = User()
print(type(u) is User)          # True
print(type(u).__name__)         # User
print(u.__class__ is type(u))   # True — тот же класс
\`\`\`

Атрибут \`__name__\` даёт имя класса строкой, а \`__class__\` у объекта указывает на его класс — \`type(obj)\` возвращает именно его.

### type() против isinstance()
\`type(x) is C\` проверяет **точное совпадение** класса, а \`isinstance(x, C)\` учитывает **наследование**. Классический пример — \`bool\`, который является подклассом \`int\`:

\`\`\`python
values = [5, True, 2.5]
for v in values:
    print(type(v).__name__, type(v) is int, isinstance(v, int))
# int True True
# bool False True
# float False False
\`\`\`

\`\`\`python
class Animal:
    pass


class Cat(Animal):
    pass


c = Cat()
print(type(c) is Animal)       # False
print(isinstance(c, Animal))   # True
\`\`\`

Правило: для проверок «можно ли так обращаться с объектом» используйте \`isinstance\` — он не ломается, когда кто-то передаст наследника. \`type(x) is C\` нужен, когда важен именно точный класс — например, чтобы отличить \`True\` от \`1\` или выбрать обработчик из словаря по типу:

\`\`\`python
handlers = {
    int: lambda v: f"целое {v}",
    float: lambda v: f"дробное {v}",
    str: lambda v: f"строка '{v}'",
}
for v in [7, 3.5, "ok", True]:
    handler = handlers.get(type(v))
    print(handler(v) if handler else f"нет обработчика для {type(v).__name__}")
# целое 7
# дробное 3.5
# строка 'ok'
# нет обработчика для bool
\`\`\`

### Тип типа
Класс — тоже объект, и его тип — \`type\` (метакласс по умолчанию, урок pya-7-6):

\`\`\`python
print(type(int))       # <class 'type'>
print(type(User))      # <class 'type'>
print(type(type))      # <class 'type'>
print(isinstance(User, type))   # True — User является классом
\`\`\`

Проверка \`isinstance(obj, type)\` — простой способ узнать, **класс ли перед нами**, а не обычный объект. Вместе с \`type(x).__mro__\` (кортеж классов в порядке поиска атрибутов) это даёт полную картину происхождения объекта:

\`\`\`python
for cls in type(True).__mro__:
    print(cls.__name__, end=" ")
# bool int object
\`\`\`

### type(name, bases, namespace)
С тремя аргументами \`type\` **создаёт новый класс** — вы уже делали это в уроках pya-7-6 и pya-13-1. Здесь удобно связать это с \`vars\` и \`dir\`:

\`\`\`python
def describe(self):
    return f"{type(self).__name__}: {vars(self)}"


Base = type("Base", (), {"describe": describe, "kind": "base"})
Car = type("Car", (Base,), {"wheels": 4})

car = Car()
car.model = "Лада"
print(car.describe())          # Car: {'model': 'Лада'}
print(type(car).__name__)      # Car
print(type(Car).__name__)      # type
print([n for n in vars(Car) if not n.startswith("_")])   # ['wheels']
print(car.kind, car.wheels)    # base 4
\`\`\`

Словарь \`namespace\` становится \`__dict__\` класса (его видно через \`vars(Car)\`), а методы из \`Base\` доступны через наследование — \`dir(car)\` покажет и \`describe\`, и \`kind\`, хотя в \`vars(Car)\` их нет.

## Сводная таблица
\`\`\`text
функция      что возвращает                         можно менять?
globals()    dict глобальных имён модуля            да, это настоящий словарь модуля
locals()     dict локальных имён текущей области    в функции — нет (снимок)
vars(obj)    obj.__dict__ — собственные атрибуты    у экземпляра да; у класса — mappingproxy
vars()       то же, что locals()                     как locals()
dir(obj)     отсортированный list имён, с наследованием   —
dir()        отсортированный list локальных имён     —
type(obj)    класс объекта                          —
type(n,b,d)  новый класс                            —
\`\`\`

## Практические советы
- Интроспекция — инструмент для **инструментов**: отладки, тестовых фреймворков, плагинов, сериализации. В бизнес-логике чаще достаточно обычных словарей, атрибутов и \`isinstance\`.
- Фильтруйте служебные имена (\`not name.startswith("_")\`) и сортируйте результат — вывод станет стабильным и читаемым.
- При переборе \`globals()\` или \`vars(obj)\` в цикле, который может создавать имена, делайте копию: \`list(globals().items())\`.
- Пишите в \`globals()\` только в крайнем случае, в \`locals()\` внутри функции — никогда.
- Помните разницу: \`vars\` — **свои** атрибуты (словарь), \`dir\` — **все доступные** имена (список).

## Итоги
- \`globals()\` — живой словарь глобального пространства имён модуля; через него можно найти объект по имени и (осторожно) создать переменную.
- \`locals()\` — словарь локальных имён; в функции это снимок только для чтения, в начале функции он содержит только параметры, в теле класса — уже определённые имена.
- \`vars(obj)\` — это \`obj.__dict__\`; изменения видны как атрибуты; у класса это \`mappingproxy\`; у объектов без \`__dict__\` — \`TypeError\`.
- \`dir(obj)\` — отсортированный список всех доступных имён, включая унаследованные; настраивается методом \`__dir__\`; полный список зависит от версии Python.
- \`type(obj)\` — точный класс объекта, \`isinstance\` учитывает наследование; \`type\` с тремя аргументами создаёт класс.`,
    tasks: [
      {"q": "Программа получает строки вида «имя=целое число» и создаёт глобальные переменные с этими именами через словарь globals(). После этого выведите все глобальные имена программы, которые не начинаются с подчёркивания и значения которых — целые числа (type(значение) is int), в алфавитном порядке. Если одно имя встречается несколько раз, остаётся последнее значение.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк вида «имя=число»: имя — корректный идентификатор из строчных латинских букв (не совпадает с именами из вашей программы и не начинается с подчёркивания), число — целое.\n\nВыходные данные:\nДля каждой подходящей глобальной переменной в алфавитном порядке выведите строку «имя = значение». В программе не должно быть других глобальных переменных типа int, кроме созданных из ввода: служебные целые (счётчик цикла, n) храните в именах, начинающихся с подчёркивания.", "lang": "python", "solution": "_n = int(input())\nfor _i in range(_n):\n    _name, _value = input().split(\"=\")\n    globals()[_name] = int(_value)\n\nfor _key in sorted(list(globals())):\n    if not _key.startswith(\"_\") and type(globals()[_key]) is int:\n        print(_key, \"=\", globals()[_key])", "method": "globals() возвращает настоящий словарь глобальных имён модуля, поэтому запись globals()[имя] = значение создаёт переменную. Свои служебные переменные мы называем с подчёркиванием, чтобы они не попали в отчёт. При переборе берём копию ключей sorted(list(globals())): цикл создаёт новое имя _key, а менять словарь во время перебора нельзя. Проверка type(...) is int отсекает функции, модули и прочие объекты.", "tests": [{"input": "3\nspeed=120\nlimit=5\nage=30", "expected": "age = 30\nlimit = 5\nspeed = 120"}, {"input": "2\nx=1\nx=7", "expected": "x = 7"}, {"input": "4\nzeta=-3\nalpha=0\nmid=15\nbeta=2", "expected": "alpha = 0\nbeta = 2\nmid = 15\nzeta = -3"}]},
      {"q": "Напишите калькулятор, который находит функцию-команду по имени через globals(). Определите функции cmd_add(a, b), cmd_sub(a, b), cmd_mul(a, b) и cmd_max(a, b). Для каждой строки ввода найдите в globals() объект с именем «cmd_» + команда; если он есть и вызываем (callable), выведите результат вызова, иначе — «неизвестная команда: <команда>».\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк вида «команда a b», где команда — слово из латинских букв, a и b — целые числа.\n\nВыходные данные:\nn строк: результат команды (целое число) или сообщение «неизвестная команда: <команда>».", "lang": "python", "solution": "def cmd_add(a, b):\n    return a + b\n\n\ndef cmd_sub(a, b):\n    return a - b\n\n\ndef cmd_mul(a, b):\n    return a * b\n\n\ndef cmd_max(a, b):\n    return max(a, b)\n\n\nn = int(input())\nfor _ in range(n):\n    name, a, b = input().split()\n    func = globals().get(\"cmd_\" + name)\n    if callable(func):\n        print(func(int(a), int(b)))\n    else:\n        print(\"неизвестная команда:\", name)", "method": "globals().get(имя) возвращает объект или None. Префикс «cmd_» защищает от вызова посторонних функций программы, а callable() — от случая, когда под таким именем лежит не функция. Обратите внимание: команда «div» не найдена, а «max» работает, потому что функция называется cmd_max, а встроенная max нам не мешает.", "tests": [{"input": "3\nadd 2 3\nmul 4 5\nsub 10 4", "expected": "5\n20\n6"}, {"input": "2\ndiv 8 2\nmax 3 9", "expected": "неизвестная команда: div\n9"}, {"input": "4\nmax -1 -5\nadd 0 0\npow 2 3\nmul -3 7", "expected": "-1\n0\nнеизвестная команда: pow\n-21"}]},
      {"q": "Напишите функцию order(item, qty, price=100, currency=\"руб\"), которая первой строкой сохраняет копию снимка своих параметров: params = dict(locals()), затем вычисляет total = qty * price и возвращает строку, построенную из шаблона методом format с распаковкой **locals(). Шаблон и аргументы приходят из ввода. В шаблоне могут встречаться поля {item}, {qty}, {price}, {currency} и {total}.\n\nКроме того, после строки-результата выведите имена параметров из снимка через запятую с пробелом.\n\nВходные данные:\nПервая строка — шаблон (строка с полями в фигурных скобках).\nВторая строка — название товара (одно слово) и количество (целое число) через пробел.\nТретья строка — либо «-» (цена и валюта по умолчанию), либо цена (целое число), либо цена и валюта через пробел.\n\nВыходные данные:\nДве строки: заполненный шаблон и список имён параметров «item, qty, price, currency».", "lang": "python", "solution": "def order(item, qty, price=100, currency=\"руб\"):\n    params = dict(locals())\n    total = qty * price\n    return template.format(**locals()), list(params)\n\n\ntemplate = input()\nitem, qty = input().split()\nextra = input().split()\nif extra == [\"-\"]:\n    text, names = order(item, int(qty))\nelif len(extra) == 1:\n    text, names = order(item, int(qty), int(extra[0]))\nelse:\n    text, names = order(item, int(qty), int(extra[0]), extra[1])\nprint(text)\nprint(\", \".join(names))", "method": "Вызов locals() в самом начале функции содержит только параметры — это удобный снимок «с чем функцию вызвали». Копия dict(...) обязательна: в Python 3.12 и раньше повторный вызов locals() возвращает тот же самый словарь и дописывает в него новые локальные имена, так что без копии в params позже появились бы params и total. Второй вызов locals() уже содержит и params, и total; распаковка ** передаёт их в format как именованные аргументы, а format берёт только те, что упомянуты в шаблоне. Переменная template глобальная, функция читает её из глобальной области.", "tests": [{"input": "{qty} x {item} = {total} {currency}\nкнига 3\n-", "expected": "3 x книга = 300 руб\nitem, qty, price, currency"}, {"input": "{item}: {price} * {qty} = {total}\nручка 10\n15", "expected": "ручка: 15 * 10 = 150\nitem, qty, price, currency"}, {"input": "Итого {total} {currency} за {item}\nчай 2\n250 тенге", "expected": "Итого 500 тенге за чай\nitem, qty, price, currency"}]},
      {"q": "Создайте класс Profile с пустым __init__ (только pass). Заполните объект из ввода через vars(obj).update(словарь). Затем выведите vars(obj) построчно и проверьте, что атрибуты действительно появились: для каждого ключа в порядке ввода выведите значение, полученное через getattr.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 8). Далее n строк вида «ключ=значение»: ключ — идентификатор из латинских букв, значение — строка без пробелов. Ключи не повторяются.\n\nВыходные данные:\nСначала строка «атрибутов: N», где N — длина vars(obj). Затем n строк «ключ -> значение» (значение прочитано через getattr) в порядке ввода.", "lang": "python", "solution": "class Profile:\n    def __init__(self):\n        pass\n\n\ndata = {}\nn = int(input())\nfor _ in range(n):\n    key, value = input().split(\"=\", 1)\n    data[key] = value\n\np = Profile()\nvars(p).update(data)\nprint(\"атрибутов:\", len(vars(p)))\nfor key in data:\n    print(key, \"->\", getattr(p, key))", "method": "vars(p) — это p.__dict__, живой словарь атрибутов экземпляра. Метод update добавляет в него все пары сразу, и они тут же доступны как обычные атрибуты через точку или getattr. Помните, что такой способ обходит property и дескрипторы данных — для классов с проверками используйте setattr.", "tests": [{"input": "2\nname=Анна\ncity=Казань", "expected": "атрибутов: 2\nname -> Анна\ncity -> Казань"}, {"input": "1\nrole=admin", "expected": "атрибутов: 1\nrole -> admin"}, {"input": "4\nlogin=bob\nlevel=3\nlang=ru\ntheme=dark", "expected": "атрибутов: 4\nlogin -> bob\nlevel -> 3\nlang -> ru\ntheme -> dark"}]},
      {"q": "Дан класс Config с атрибутами класса color = \"серый\", size = 10, mode = \"auto\", limit = 5. Программа создаёт объект и меняет некоторые его атрибуты (атрибуты экземпляра). Для каждого из четырёх атрибутов в алфавитном порядке выведите его значение и источник: «экземпляр», если имя есть в vars(объекта), иначе «класс». Последней строкой выведите собственные публичные атрибуты класса через vars(Config) (имена без подчёркивания в начале, по алфавиту, через пробел).\n\nВходные данные:\nВ первой строке — целое число n (от 0 до 4). Далее n строк «имя значение», где имя — один из color, size, mode, limit, значение — слово без пробелов (сохраняйте его строкой).\n\nВыходные данные:\nЧетыре строки «имя значение источник» в алфавитном порядке имён и пятая строка «класс: color limit mode size».", "lang": "python", "solution": "class Config:\n    color = \"серый\"\n    size = 10\n    mode = \"auto\"\n    limit = 5\n\n\nc = Config()\nn = int(input())\nfor _ in range(n):\n    name, value = input().split()\n    setattr(c, name, value)\n\nfor name in sorted([\"color\", \"size\", \"mode\", \"limit\"]):\n    where = \"экземпляр\" if name in vars(c) else \"класс\"\n    print(name, getattr(c, name), where)\n\nown = []\nfor name in vars(Config):\n    if not name.startswith(\"_\"):\n        own.append(name)\nprint(\"класс:\", \" \".join(sorted(own)))", "method": "Присваивание через экземпляр кладёт значение в vars(c), а атрибуты класса остаются в vars(Config). Чтение c.атрибут сначала ищет в словаре экземпляра, затем в классе — поэтому проверка «name in vars(c)» точно говорит, откуда пришло значение. В vars(Config) есть служебные имена (__module__, __dict__ и другие, их набор зависит от версии Python), поэтому мы фильтруем их по подчёркиванию.", "tests": [{"input": "2\nsize 12\ncolor синий", "expected": "color синий экземпляр\nlimit 5 класс\nmode auto класс\nsize 12 экземпляр\nкласс: color limit mode size"}, {"input": "0", "expected": "color серый класс\nlimit 5 класс\nmode auto класс\nsize 10 класс\nкласс: color limit mode size"}, {"input": "4\nmode manual\nlimit 0\nsize 1\ncolor red", "expected": "color red экземпляр\nlimit 0 экземпляр\nmode manual экземпляр\nsize 1 экземпляр\nкласс: color limit mode size"}]},
      {"q": "Выведите публичные методы встроенного типа, начинающиеся с заданного префикса, с помощью dir(). Тип выбирается по имени из словаря {\"list\": list, \"dict\": dict, \"str\": str, \"set\": set}.\n\nВходные данные:\nВ первой строке — имя типа: list, dict, str или set.\nВо второй строке — префикс (от 1 до 10 строчных латинских букв).\n\nВыходные данные:\nЕсли ни одно имя не подходит — строка «нет». Иначе — количество найденных имён в первой строке и сами имена через пробел во второй (в порядке dir, то есть по алфавиту). Имена, начинающиеся с подчёркивания, не учитываются.", "lang": "python", "solution": "types = {\"list\": list, \"dict\": dict, \"str\": str, \"set\": set}\nkind = types[input()]\nprefix = input()\nfound = []\nfor name in dir(kind):\n    if not name.startswith(\"_\") and name.startswith(prefix):\n        found.append(name)\nif found:\n    print(len(found))\n    print(\" \".join(found))\nelse:\n    print(\"нет\")", "method": "dir(тип) возвращает уже отсортированный список имён, включая служебные вида __len__. Фильтр по подчёркиванию оставляет публичные методы, а startswith — нужные. Полный список dir может отличаться между версиями Python, но методы с конкретными префиксами у этих типов стабильны.", "tests": [{"input": "str\nis", "expected": "12\nisalnum isalpha isascii isdecimal isdigit isidentifier islower isnumeric isprintable isspace istitle isupper"}, {"input": "list\nre", "expected": "2\nremove reverse"}, {"input": "dict\nx", "expected": "нет"}]},
      {"q": "Создайте класс Record, который хранит словарь данных в атрибуте _data. Метод __getattr__ возвращает значение из словаря или выбрасывает AttributeError, а метод __dir__ возвращает ключи словаря и имя метода \"total\" — чтобы dir() показывал «виртуальные» атрибуты. Метод total() возвращает сумму всех значений.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 8). Далее n строк «ключ число», ключ — слово из латинских букв (не total и не _data), число — целое. Ключи не повторяются. Последняя строка — имя атрибута для запроса.\n\nВыходные данные:\nПервая строка — результат dir(объекта) через пробел (dir сам сортирует имена). Вторая строка — значение запрошенного атрибута, полученное через getattr, или «нет атрибута <имя>», если возникла AttributeError. Третья строка — результат вызова total().", "lang": "python", "solution": "class Record:\n    def __init__(self, data):\n        self._data = data\n\n    def __getattr__(self, name):\n        try:\n            return self._data[name]\n        except KeyError:\n            raise AttributeError(name) from None\n\n    def __dir__(self):\n        return list(self._data) + [\"total\"]\n\n    def total(self):\n        return sum(self._data.values())\n\n\ndata = {}\nn = int(input())\nfor _ in range(n):\n    key, value = input().split()\n    data[key] = int(value)\nquery = input()\n\nr = Record(data)\nprint(\" \".join(dir(r)))\ntry:\n    print(getattr(r, query))\nexcept AttributeError:\n    print(\"нет атрибута\", query)\nprint(r.total())", "method": "__getattr__ вызывается только тогда, когда обычный поиск атрибута не дал результата, поэтому _data и total находятся обычным способом, а ключи словаря — через __getattr__. Без __dir__ функция dir() не знала бы о ключах. dir() вызывает __dir__ и сортирует результат, поэтому сортировать самому не нужно.", "tests": [{"input": "3\nprice 100\nqty 3\nbonus 7\nqty", "expected": "bonus price qty total\n3\n110"}, {"input": "1\nx 5\ny", "expected": "total x\nнет атрибута y\n5"}, {"input": "2\nb 1\na 2\na", "expected": "a b total\n2\n3"}]},
      {"q": "Для каждого значения из ввода определите его тип и сравните две проверки: type(v) is int и isinstance(v, int). Значения преобразуйте так: «True»/«False» — в логическое значение, «None» — в None, строку, которую понимает int(), — в целое, строку, которую понимает float(), — в дробное, остальное оставьте строкой.\n\nВходные данные:\nОдна строка — значения через пробел (от 1 до 10 штук).\n\nВыходные данные:\nДля каждого значения строка «значение: имя_типа type_is_int isinstance_int», где имя типа — type(v).__name__, а две проверки печатаются как True/False. Последней строкой выведите «точно int: K», где K — количество значений, у которых type(v) is int.", "lang": "python", "solution": "def convert(text):\n    if text == \"True\":\n        return True\n    if text == \"False\":\n        return False\n    if text == \"None\":\n        return None\n    try:\n        return int(text)\n    except ValueError:\n        pass\n    try:\n        return float(text)\n    except ValueError:\n        return text\n\n\nexact = 0\nfor token in input().split():\n    v = convert(token)\n    print(f\"{token}: {type(v).__name__} {type(v) is int} {isinstance(v, int)}\")\n    if type(v) is int:\n        exact += 1\nprint(\"точно int:\", exact)", "method": "bool — подкласс int, поэтому isinstance(True, int) даёт True, а type(True) is int — False: тип True — именно bool. type(v) is C проверяет точный класс, isinstance учитывает наследование. type(v).__name__ даёт имя класса строкой, в том числе NoneType для None.", "tests": [{"input": "5 True 2.5 hello", "expected": "5: int True True\nTrue: bool False True\n2.5: float False False\nhello: str False False\nточно int: 1"}, {"input": "False None -7", "expected": "False: bool False True\nNone: NoneType False False\n-7: int True True\nточно int: 1"}, {"input": "0 1 1.0 True x 3e2", "expected": "0: int True True\n1: int True True\n1.0: float False False\nTrue: bool False True\nx: str False False\n3e2: float False False\nточно int: 2"}]},
      {"q": "Создайте класс динамически: type(имя, (Base,), словарь), где Base — заранее написанный класс с методом describe(self), возвращающим строку «<имя класса>: <vars(self)>», и атрибутом класса kind = \"base\". Словарь нового класса заполните парами из ввода (значения — целые числа). Затем создайте объект, задайте ему атрибут экземпляра note и выведите сведения.\n\nВходные данные:\nПервая строка — имя класса (латинские буквы).\nВторая строка — пары «имя=число» через пробел (от 1 до 5; имена из строчных латинских букв, не kind, не note, не describe).\nТретья строка — значение атрибута note (слово).\n\nВыходные данные:\nПять строк:\n1) результат obj.describe();\n2) «тип: <имя класса>, метакласс: <имя типа класса>»;\n3) «свои: » и публичные имена из vars(нового класса) через пробел по алфавиту;\n4) «доступно: » и публичные имена из dir(obj) через пробел (dir уже сортирует);\n5) «kind = » и значение obj.kind.", "lang": "python", "solution": "class Base:\n    kind = \"base\"\n\n    def describe(self):\n        return f\"{type(self).__name__}: {vars(self)}\"\n\n\nname = input()\nnamespace = {}\nfor pair in input().split():\n    key, value = pair.split(\"=\")\n    namespace[key] = int(value)\nnote = input()\n\nNew = type(name, (Base,), namespace)\nobj = New()\nobj.note = note\nprint(obj.describe())\nprint(f\"тип: {type(obj).__name__}, метакласс: {type(New).__name__}\")\nown = sorted([n for n in vars(New) if not n.startswith(\"_\")])\nprint(\"свои:\", \" \".join(own))\nprint(\"доступно:\", \" \".join([n for n in dir(obj) if not n.startswith(\"_\")]))\nprint(\"kind =\", obj.kind)", "method": "type с тремя аргументами создаёт класс: словарь становится vars(New), а Base даёт унаследованные describe и kind. vars показывает только собственные атрибуты класса, а dir(obj) — всё, что доступно объекту: атрибут экземпляра note, атрибуты нового класса и унаследованные. Тип любого класса, созданного через type, — сам type.", "tests": [{"input": "Car\nwheels=4 doors=5\nсиний", "expected": "Car: {'note': 'синий'}\nтип: Car, метакласс: type\nсвои: doors wheels\nдоступно: describe doors kind note wheels\nkind = base"}, {"input": "Box\nsize=10\nпустая", "expected": "Box: {'note': 'пустая'}\nтип: Box, метакласс: type\nсвои: size\nдоступно: describe kind note size\nkind = base"}, {"input": "Plane\nwings=2 engines=4 seats=180\nрейс", "expected": "Plane: {'note': 'рейс'}\nтип: Plane, метакласс: type\nсвои: engines seats wings\nдоступно: describe engines kind note seats wings\nkind = base"}]},
      {"q": "Напишите мини-фреймворк тестов. В программе определены функции test_sum, test_upper, test_split и test_max, а также вспомогательная helper(). Каждая тест-функция принимает строку s и возвращает True или False:\n- test_sum: сумма чисел строки (числа через пробел) больше 10;\n- test_upper: s.upper() == s;\n- test_split: в строке больше двух слов;\n- test_max: максимальная длина слова не больше 5.\nНайдите все глобальные функции, имя которых начинается с «test_», с помощью globals() и callable(), и запустите их по алфавиту на строке из ввода. Функция test_sum при нечисловых словах должна возвращать False (используйте try/except ValueError).\n\nВходные данные:\nОдна строка s (слова через пробел).\n\nВыходные данные:\nДля каждого теста в алфавитном порядке — строка «имя: OK» или «имя: FAIL». Последней строкой — «пройдено X из Y».", "lang": "python", "solution": "def test_sum(s):\n    try:\n        return sum([int(w) for w in s.split()]) > 10\n    except ValueError:\n        return False\n\n\ndef test_upper(s):\n    return s.upper() == s\n\n\ndef test_split(s):\n    return len(s.split()) > 2\n\n\ndef test_max(s):\n    return max([len(w) for w in s.split()]) <= 5\n\n\ndef helper():\n    return None\n\n\ns = input()\ntests = []\nfor name, obj in list(globals().items()):\n    if name.startswith(\"test_\") and callable(obj):\n        tests.append(name)\n\npassed = 0\nfor name in sorted(tests):\n    ok = globals()[name](s)\n    print(f\"{name}: {'OK' if ok else 'FAIL'}\")\n    if ok:\n        passed += 1\nprint(f\"пройдено {passed} из {len(tests)}\")", "method": "Так работают тестовые фреймворки: они не требуют регистрировать тесты, а находят их по соглашению об именах. Перебираем копию list(globals().items()), потому что сам цикл создаёт новые глобальные имена. helper не начинается с test_, поэтому не запускается.", "tests": [{"input": "5 6 7", "expected": "test_max: OK\ntest_split: OK\ntest_sum: OK\ntest_upper: OK\nпройдено 4 из 4"}, {"input": "HELLO WORLD", "expected": "test_max: OK\ntest_split: FAIL\ntest_sum: FAIL\ntest_upper: OK\nпройдено 2 из 4"}, {"input": "a quick brown fox", "expected": "test_max: OK\ntest_split: OK\ntest_sum: FAIL\ntest_upper: FAIL\nпройдено 2 из 4"}]},
    ],
    quiz: [
      {"q": "Что возвращает globals() на уровне модуля?", "o": ["Копию словаря глобальных имён, изменения которой ни на что не влияют", "Список имён глобальной области", "Настоящий словарь глобального пространства имён модуля: запись в него создаёт или меняет переменную", "Словарь встроенных функций"], "a": 2, "e": "globals() — живой словарь модуля. globals()[\"x\"] = 1 действительно создаёт глобальную переменную x."},
      {"q": "Функция f определена в модуле m и вызвана из другого модуля. Что вернёт globals() внутри f?", "o": ["Глобальные имена модуля m, где написана функция", "Глобальные имена модуля, откуда её вызвали", "Локальные имена f", "Пустой словарь"], "a": 0, "e": "Функция помнит глобальное пространство имён модуля, в котором она определена; globals() возвращает именно его."},
      {"q": "Почему перебор «for name in globals():» с присваиваниями внутри цикла может упасть?", "o": ["globals() нельзя перебирать циклом", "Цикл создаёт новые глобальные имена, а словарь нельзя менять во время перебора — RuntimeError", "Ключи globals() — не строки", "Перебор globals() запрещён вне функций"], "a": 1, "e": "Переменная цикла сама становится глобальным именем, и словарь меняет размер. Перебирайте копию: list(globals())."},
      {"q": "Что напечатает код?\ndef f():\n    x = 1\n    locals()[\"x\"] = 5\n    print(x)\nf()", "o": ["5", "NameError", "None", "1"], "a": 3, "e": "Внутри функции locals() — снимок; запись в него не меняет настоящие локальные переменные."},
      {"q": "Как надёжно (одинаково в Python 3.12 и 3.13) сохранить снимок параметров функции в её первой строке?", "o": ["params = locals", "params = dict(locals())", "params = globals()", "params = vars"], "a": 1, "e": "В 3.12 повторный вызов locals() дописывает имена в тот же словарь, а в 3.13 возвращает новый. Копия dict(locals()) не зависит от версии."},
      {"q": "Чем vars(obj) отличается от dir(obj)?", "o": ["vars возвращает словарь собственных атрибутов (obj.__dict__), dir — отсортированный список всех доступных имён, включая унаследованные", "Ничем, это синонимы", "vars возвращает список, dir — словарь", "vars показывает и унаследованные атрибуты, dir — только свои"], "a": 0, "e": "vars(obj) is obj.__dict__; dir собирает имена объекта, его класса и всех родителей."},
      {"q": "Что произойдёт при вызове vars(42)?", "o": ["Вернётся {}", "Вернётся {'real': 42}", "TypeError: у int нет атрибута __dict__", "Вернётся список методов int"], "a": 2, "e": "vars требует атрибут __dict__. Его нет у встроенных чисел, строк, списков и у классов со __slots__."},
      {"q": "Какой тип у vars(SomeClass) для обычного класса?", "o": ["dict", "list", "tuple", "mappingproxy — словарь только для чтения"], "a": 3, "e": "Словарь класса защищён обёрткой mappingproxy; изменять класс нужно через setattr."},
      {"q": "Как сделать, чтобы dir(obj) показывал «виртуальные» атрибуты, которые обрабатывает __getattr__?", "o": ["Определить метод __dir__, возвращающий нужные имена", "Ничего, dir сам вызывает __getattr__ для всех имён", "Переопределить __dict__", "Вызвать dir(obj, True)"], "a": 0, "e": "dir(obj) вызывает obj.__dir__() и сортирует результат."},
      {"q": "Что выведет print(type(True) is int, isinstance(True, int))?", "o": ["True True", "False False", "False True", "True False"], "a": 2, "e": "Тип True — bool. bool — подкласс int, поэтому isinstance даёт True, а точная проверка type(...) is int — False."},
    ],
  },
  {
    id: "pya-13-3",
    body: `## О чём этот урок
В уроке pya-7-6 вы познакомились с дескрипторами и метаклассами: написали проверяющий дескриптор, ленивый кеш, метакласс-реестр и одиночку. В прошлом уроке (pya-13-2) научились заглядывать в объекты через \`vars\`, \`dir\` и \`type\`. Теперь соберём всё вместе и пойдём глубже:

- **дескрипторы** — как именно Python ищет атрибут, как устроены \`property\`, \`classmethod\`, \`staticmethod\` и \`__slots__\`, где хранить данные дескриптора;
- **метаклассы** — полный порядок создания класса: \`__prepare__\`, тело класса, \`__new__\`, \`__set_name__\`, \`__init_subclass__\`, \`__init__\`; аргументы класса, наследование метаклассов и их конфликт;
- **динамическая модификация классов** — добавление и замена методов «на лету», декораторы классов, создание классов функцией;
- **интроспекция** с модулем \`inspect\` — члены объекта, сигнатуры функций, проверка аргументов до вызова, безопасное чтение атрибутов, стек вызовов.

Это знания уровня «как устроен Python изнутри». Они нужны, чтобы понимать фреймворки (ORM, валидаторы, системы плагинов, тестовые библиотеки), читать их ошибки и писать собственные небольшие инструменты.

## Дескрипторы
### Напоминание: протокол
Дескриптор — объект, лежащий **в классе**, у которого есть хотя бы один из методов \`__get__(self, instance, owner)\`, \`__set__(self, instance, value)\`, \`__delete__(self, instance)\`. Есть \`__set__\` или \`__delete__\` — это **дескриптор данных**, есть только \`__get__\` — **дескриптор не-данных**.

### Как на самом деле работает obj.attr
Чтение атрибута выполняет метод \`object.__getattribute__\`. Упрощённо он делает вот что:

\`\`\`python
def find_attr(obj, name):
    # 1. ищем имя в классе и его родителях (по MRO)
    cls_attr = None
    found = False
    for klass in type(obj).__mro__:
        if name in vars(klass):
            cls_attr = vars(klass)[name]
            found = True
            break
    kind = type(cls_attr)
    # 2. дескриптор данных в классе главнее всего
    if found and hasattr(kind, "__get__") and (hasattr(kind, "__set__") or hasattr(kind, "__delete__")):
        return kind.__get__(cls_attr, obj, type(obj))
    # 3. затем словарь экземпляра
    if hasattr(obj, "__dict__") and name in vars(obj):
        return vars(obj)[name]
    # 4. дескриптор не-данных или обычный атрибут класса
    if found and hasattr(kind, "__get__"):
        return kind.__get__(cls_attr, obj, type(obj))
    if found:
        return cls_attr
    raise AttributeError(name)


class Demo:
    color = "синий"

    def hello(self):
        return "привет"


d = Demo()
d.size = 3
print(find_attr(d, "size"))       # 3
print(find_attr(d, "color"))      # синий
print(find_attr(d, "hello")())    # привет
\`\`\`

Если и это не нашло атрибут, Python вызывает \`__getattr__\` (если он определён). Отсюда несколько важных следствий:

- методы протокола ищутся **у типа** дескриптора (\`type(cls_attr)\`), а не у самого объекта;
- дескриптор работает, только если он лежит **в классе**. Положите тот же объект в словарь экземпляра — и он станет обычным значением, \`__get__\` никто не вызовет;
- запись \`obj.attr = value\` устроена похоже: если в классе есть дескриптор с \`__set__\`, вызывается он, иначе значение кладётся в \`obj.__dict__\`.

\`\`\`python
class Ten:
    def __get__(self, instance, owner):
        return 10


class A:
    x = Ten()          # в классе — работает


a = A()
a.y = Ten()            # в экземпляре — просто объект
print(a.x)                     # 10
print(type(a.y).__name__)      # Ten
\`\`\`

### Дескриптор, прочитанный через класс
При обращении через класс (\`A.x\`) вызывается \`__get__(None, A)\`: экземпляра нет. Принято возвращать сам дескриптор — так до него можно «достучаться» для интроспекции. А чтобы взять объект из класса **без** вызова \`__get__\`, читайте словарь класса напрямую:

\`\`\`python
class Field:
    def __init__(self, default):
        self.default = default

    def __set_name__(self, owner, name):
        self.name = name

    def __get__(self, instance, owner):
        if instance is None:
            return self                      # доступ через класс
        return instance.__dict__.get(self.name, self.default)

    def __set__(self, instance, value):
        instance.__dict__[self.name] = value


class User:
    age = Field(18)


u = User()
print(u.age)                             # 18
u.age = 30
print(u.age, vars(u))                    # 30 {'age': 30}
print(type(User.age).__name__)           # Field — __get__ вернул себя
print(User.__dict__["age"].default)      # 18 — без вызова __get__
\`\`\`

Обратите внимание на хранение: дескриптор данных кладёт значение в \`instance.__dict__\` **под тем же именем** \`age\`. Это безопасно, потому что дескриптор данных главнее словаря экземпляра — при чтении \`u.age\` всё равно вызовется \`__get__\`. Для дескриптора не-данных так нельзя: значение в \`__dict__\` «перекроет» дескриптор (на этом построен ленивый кеш из урока pya-7-6).

### property своими руками
\`property\` — обычный дескриптор данных, только написанный на C. Его легко повторить на Python — это лучший способ понять, как работают \`@property\` и \`.setter\`:

\`\`\`python
class MyProperty:
    def __init__(self, fget=None, fset=None):
        self.fget = fget
        self.fset = fset

    def __get__(self, instance, owner):
        if instance is None:
            return self
        return self.fget(instance)

    def __set__(self, instance, value):
        if self.fset is None:
            raise AttributeError("атрибут только для чтения")
        self.fset(instance, value)

    def setter(self, fset):
        return MyProperty(self.fget, fset)   # новый объект с обеими функциями


class Temperature:
    def __init__(self, celsius):
        self._c = celsius

    @MyProperty
    def celsius(self):
        return self._c

    @celsius.setter
    def celsius(self, value):
        if value < -273.15:
            raise ValueError("ниже абсолютного нуля")
        self._c = value

    @MyProperty
    def fahrenheit(self):
        return self._c * 9 / 5 + 32


t = Temperature(20)
print(t.celsius, t.fahrenheit)   # 20 68.0
t.celsius = 100
print(t.fahrenheit)              # 212.0
try:
    t.fahrenheit = 0
except AttributeError as e:
    print(e)                     # атрибут только для чтения
\`\`\`

Разберём, что происходит. \`@MyProperty\` над \`celsius\` — это \`celsius = MyProperty(celsius)\`: в классе лежит дескриптор с геттером. Затем \`@celsius.setter\` вызывает метод \`setter\` у этого дескриптора и получает **новый** дескриптор с геттером и сеттером — он и заменяет имя \`celsius\`. Именно поэтому функции-сеттеру нужно давать то же имя, что и свойству. Настоящий \`property\` устроен так же (у него ещё есть \`deleter\` и \`__delete__\`). Заметьте: \`MyProperty\` — дескриптор данных даже без сеттера, потому что у класса есть метод \`__set__\`. Поэтому запись в «свойство только для чтения» даёт ошибку, а не тихо создаёт атрибут экземпляра.

### Функции, classmethod и staticmethod
Любая функция — дескриптор не-данных. \`classmethod\` и \`staticmethod\` — тоже дескрипторы, только их \`__get__\` возвращает другое:

\`\`\`python
class Tool:
    def run(self):
        return "run"

    @classmethod
    def make(cls):
        return cls.__name__

    @staticmethod
    def helper():
        return "helper"


raw = vars(Tool)
for name in ["run", "make", "helper"]:
    print(name, type(raw[name]).__name__)
# run function
# make classmethod
# helper staticmethod

t = Tool()
m = t.run
print(type(m).__name__, m.__self__ is t, m.__func__ is raw["run"])
# method True True
print(type(Tool.make).__name__, Tool.make.__self__ is Tool)
# method True
print(type(Tool.helper).__name__)
# function
\`\`\`

- \`function.__get__(obj, cls)\` возвращает **связанный метод**: в \`__self__\` лежит объект, в \`__func__\` — исходная функция;
- \`classmethod.__get__\` связывает функцию **с классом** — поэтому первым аргументом приходит \`cls\`, даже при вызове через экземпляр;
- \`staticmethod.__get__\` возвращает функцию как есть — ничего не подставляется.

Через класс \`Tool.run\` — это просто функция (связывать не с чем), поэтому \`Tool.run(t)\` тоже работает.

### __slots__ — тоже дескрипторы
В уроке про память вы видели \`__slots__\`: объект хранит атрибуты не в словаре, а в фиксированных ячейках. Доступ к этим ячейкам обеспечивают дескрипторы данных, которые Python сам кладёт в класс:

\`\`\`python
class Point:
    __slots__ = ("x", "y")

    def __init__(self, x, y):
        self.x = x
        self.y = y


p = Point(1, 2)
d = vars(Point)["x"]
print(type(d).__name__)                  # member_descriptor
print(d.__get__(p, Point))               # 1
print(hasattr(type(d), "__set__"))       # True — дескриптор данных
print(hasattr(p, "__dict__"))            # False
\`\`\`

### Где хранить данные дескриптора
Дескриптор один на весь класс, поэтому данные каждого объекта нужно хранить отдельно. Варианты:

- **в \`instance.__dict__\` под тем же именем** — только для дескрипторов данных (как \`Field\` выше). Самый простой и быстрый способ, \`vars(obj)\` показывает «настоящие» значения;
- **в \`instance.__dict__\` под служебным именем** (\`"_" + name\`) — подходит и для не-данных, но имя может конфликтовать с другими атрибутами;
- **в словаре внутри дескриптора** по ключу-объекту — плохая идея: объекты никогда не удалятся из памяти и должны быть хешируемыми (решается \`weakref.WeakKeyDictionary\`, но это редкий случай);
- для классов со \`__slots__\` словаря нет — дескриптору придётся использовать отдельный слот с другим именем.

### Пример: дескриптор с __delete__ и общей проверкой
Соберём «взрослый» дескриптор: проверка типа и диапазона, значение по умолчанию, удаление возвращает к умолчанию.

\`\`\`python
class Ranged:
    def __init__(self, low, high, default):
        self.low = low
        self.high = high
        self.default = default

    def __set_name__(self, owner, name):
        self.name = name

    def __get__(self, instance, owner):
        if instance is None:
            return self
        return instance.__dict__.get(self.name, self.default)

    def __set__(self, instance, value):
        if type(value) is not int:
            raise TypeError(f"{self.name}: нужно целое число")
        if not self.low <= value <= self.high:
            raise ValueError(f"{self.name}: от {self.low} до {self.high}")
        instance.__dict__[self.name] = value

    def __delete__(self, instance):
        instance.__dict__.pop(self.name, None)


class Volume:
    level = Ranged(0, 10, 5)


v = Volume()
v.level = 8
print(v.level)          # 8
del v.level
print(v.level)          # 5 — снова значение по умолчанию
for bad in [11, "3"]:
    try:
        v.level = bad
    except (TypeError, ValueError) as e:
        print(type(e).__name__, e)
# ValueError level: от 0 до 10
# TypeError level: нужно целое число
\`\`\`

## Метаклассы
### Полный порядок создания класса
Когда Python выполняет инструкцию \`class\`, происходит целая цепочка событий. Проследим её на примере, где каждый шаг печатает сообщение:

\`\`\`python
class Tracer:
    def __set_name__(self, owner, name):
        print("4. __set_name__:", name)


class Meta(type):
    @classmethod
    def __prepare__(mcls, name, bases, **kwargs):
        print("1. __prepare__:", name, kwargs)
        return {}

    def __new__(mcls, name, bases, namespace, **kwargs):
        print("3. Meta.__new__:", name)
        cls = super().__new__(mcls, name, bases, namespace, **kwargs)
        print("6. класс создан")
        return cls

    def __init__(cls, name, bases, namespace, **kwargs):
        print("7. Meta.__init__:", name)
        super().__init__(name, bases, namespace)


class Base(metaclass=Meta):
    def __init_subclass__(cls, **kwargs):
        print("5. __init_subclass__:", cls.__name__, kwargs)


print("--- создаём Child")


class Child(Base, tag="demo"):
    print("2. выполняется тело класса")
    field = Tracer()
\`\`\`

Вывод (часть до разделителя — создание \`Base\`):

\`\`\`text
1. __prepare__: Base {}
3. Meta.__new__: Base
6. класс создан
7. Meta.__init__: Base
--- создаём Child
1. __prepare__: Child {'tag': 'demo'}
2. выполняется тело класса
3. Meta.__new__: Child
4. __set_name__: field
5. __init_subclass__: Child {'tag': 'demo'}
6. класс создан
7. Meta.__init__: Child
\`\`\`

По шагам:

- **Выбор метакласса.** Берётся \`metaclass=...\` из заголовка, иначе — метакласс родителей (\`Child\` унаследовал \`Meta\` от \`Base\`), иначе \`type\`.
- **\`__prepare__\`** возвращает словарь, в который будет выполняться тело класса. Сюда же приходят именованные аргументы из заголовка (\`tag="demo"\`).
- **Тело класса** выполняется как обычный код; все присваивания и \`def\` пишут в этот словарь.
- **\`Meta.__new__\`** получает имя, кортеж родителей и заполненный словарь и вызывает \`type.__new__\`, который создаёт класс. Внутри \`type.__new__\` для каждого атрибута с методом \`__set_name__\` вызывается этот метод, затем вызывается \`__init_subclass__\` ближайшего родителя (с теми же именованными аргументами).
- **\`Meta.__init__\`** получает уже готовый класс — можно донастроить его.

Именованные аргументы класса (\`tag="demo"\`) приходят и в \`__prepare__\`, и в \`__new__\`/\`__init__\` метакласса. Если метакласс передаёт их в \`type.__new__\` (как в примере, \`**kwargs\`), тот отдаёт их в \`__init_subclass__\` родителя. Базовый \`object.__init_subclass__\` лишних аргументов не принимает, поэтому кто-то по пути обязан их «съесть»: либо метакласс не передаёт их дальше, либо \`__init_subclass__\` принимает их своими параметрами. Иначе — \`TypeError\`.

### __init_subclass__ с параметрами
Аргументы класса позволяют настраивать потомков без метакласса — достаточно \`__init_subclass__\`:

\`\`\`python
class Shape:
    registry = {}

    def __init_subclass__(cls, code, sides=0, **kwargs):
        super().__init_subclass__(**kwargs)
        cls.sides = sides
        Shape.registry[code] = cls


class Triangle(Shape, code="tri", sides=3):
    pass


class Circle(Shape, code="circle"):
    pass


for code in sorted(Shape.registry):
    cls = Shape.registry[code]
    print(code, cls.__name__, cls.sides)
# circle Circle 0
# tri Triangle 3
\`\`\`

### __prepare__: свой словарь для тела класса
\`__prepare__\` может вернуть не обычный \`dict\`, а свой объект-словарь. Классический пример — запретить случайное повторное определение одного имени в теле класса (по ошибке скопированный метод тихо заменил бы первый):

\`\`\`python
class NoDupDict(dict):
    def __setitem__(self, key, value):
        if key in self and not key.startswith("__"):
            raise TypeError(f"имя {key} определено дважды")
        super().__setitem__(key, value)


class StrictMeta(type):
    @classmethod
    def __prepare__(mcls, name, bases, **kwargs):
        return NoDupDict()

    def __new__(mcls, name, bases, namespace, **kwargs):
        return super().__new__(mcls, name, bases, dict(namespace))


try:
    class Api(metaclass=StrictMeta):
        def get(self):
            return 1

        def get(self):
            return 2
except TypeError as e:
    print(e)          # имя get определено дважды
\`\`\`

В \`type.__new__\` передаём обычный \`dict(namespace)\` — так надёжнее. Тело класса пишет в словарь через \`__setitem__\`, поэтому мы перехватываем каждое присваивание и каждый \`def\`.

### Методы метакласса и методы класса
Метод, определённый в метаклассе, доступен **у класса**, но **не у его экземпляров** — поиск атрибута экземпляра идёт по MRO его класса, а метакласс туда не входит:

\`\`\`python
class Countable(type):
    def count_methods(cls):
        names = []
        for name, value in vars(cls).items():
            if callable(value) and not name.startswith("_"):
                names.append(name)
        return sorted(names)


class Robot(metaclass=Countable):
    def walk(self):
        pass

    def talk(self):
        pass


print(Robot.count_methods())             # ['talk', 'walk']
print(hasattr(Robot(), "count_methods")) # False
\`\`\`

Это отличие от \`@classmethod\`, который доступен и через класс, и через экземпляр.

### Наследование и конфликт метаклассов
Метакласс наследуется: потомки класса с метаклассом \`M\` тоже создаются \`M\`. Если у родителей разные метаклассы, Python выбирает **самый производный** — тот, который является наследником всех остальных. Если такого нет — ошибка:

\`\`\`python
class MetaA(type):
    pass


class MetaB(type):
    pass


class A(metaclass=MetaA):
    pass


class B(metaclass=MetaB):
    pass


try:
    class C(A, B):
        pass
except TypeError as e:
    print("TypeError:", str(e).split(":")[0])    # TypeError: metaclass conflict


class MetaAB(MetaA, MetaB):
    pass


class C(A, B, metaclass=MetaAB):
    pass


print(type(C).__name__)      # MetaAB
\`\`\`

Решение — общий метакласс-наследник обоих. На практике конфликт чаще всего встречается при смешивании \`ABC\` (метакласс \`ABCMeta\`) с классами фреймворка, у которых свой метакласс.

### Метакласс или что-то проще?
Сравним инструменты по силе (от простого к сложному):

\`\`\`text
декоратор класса     — меняет уже готовый класс; не наследуется
__init_subclass__    — срабатывает для каждого подкласса; наследуется
__set_name__         — дескриптор узнаёт имя и класс
метакласс            — полный контроль: __prepare__, создание класса,
                       методы у классов, __call__ (создание объектов)
\`\`\`

Метакласс нужен, когда требуется вмешаться **до** выполнения тела (\`__prepare__\`), изменить создание объектов (\`__call__\`) или дать классам собственные методы и операторы. Для регистрации, проверок и настройки потомков хватает \`__init_subclass__\`.

## Динамическая модификация классов
### Добавление и замена методов на лету
Класс — изменяемый объект. Добавленная в класс функция сразу становится методом **всех** объектов, включая уже созданные: при поиске атрибута Python каждый раз заглядывает в класс.

\`\`\`python
class Cart:
    def __init__(self, items):
        self.items = items


c = Cart([100, 250])


def total(self):
    return sum(self.items)


Cart.total = total                 # то же, что setattr(Cart, "total", total)
print(c.total())                   # 350 — объект создан раньше, но метод видит

Cart.count = property(lambda self: len(self.items))
print(c.count)                     # 2

del Cart.total
print(hasattr(c, "total"))         # False
\`\`\`

Обратите внимание на разницу: функция, присвоенная **экземпляру** (\`c.f = func\`), методом не становится — дескрипторы работают только из класса, \`self\` не подставится.

### Monkey patching
Замена методов чужого класса во время работы программы называется **monkey patching** («обезьянья заплатка»). Её используют в тестах (подменить обращение к сети), в отладке (добавить печать) и для срочных исправлений библиотек. Хорошая заплатка сохраняет оригинал и умеет откатываться:

\`\`\`python
class Mailer:
    def send(self, to):
        return f"письмо отправлено: {to}"


original = Mailer.send


def fake_send(self, to):
    return f"[тест] письмо не отправлено: {to}"


Mailer.send = fake_send
print(Mailer().send("ann@example.com"))   # [тест] письмо не отправлено: ann@example.com
Mailer.send = original                     # обязательно возвращаем
print(Mailer().send("ann@example.com"))   # письмо отправлено: ann@example.com
\`\`\`

Заплатки опасны: они меняют поведение для **всего** кода программы, их трудно найти при чтении. Возвращайте оригинал в \`try/finally\` или контекстном менеджере (в тестах для этого есть \`unittest.mock.patch\`).

### Дескриптор, добавленный после создания класса
\`__set_name__\` вызывает \`type.__new__\` **только при создании класса**. Если добавить дескриптор позже через \`setattr\`, метод не вызовется — его надо вызвать вручную:

\`\`\`python
class Named:
    def __set_name__(self, owner, name):
        self.name = name

    def __get__(self, instance, owner):
        return f"я атрибут {self.name}"


class Box:
    pass


d = Named()
setattr(Box, "label", d)
d.__set_name__(Box, "label")    # без этой строки self.name не существует
print(Box().label)              # я атрибут label
\`\`\`

### Декораторы классов
Декоратор класса — функция, которая получает готовый класс, меняет его (или создаёт новый) и возвращает. Это самый простой способ «дописать» классу методы. Например, автоматический \`__repr__\` по атрибутам, перечисленным в \`fields\`:

\`\`\`python
def auto_repr(cls):
    def __repr__(self):
        parts = []
        for name in cls.fields:
            parts.append(f"{name}={getattr(self, name)!r}")
        return f"{type(self).__name__}({', '.join(parts)})"

    cls.__repr__ = __repr__
    return cls


@auto_repr
class Point:
    fields = ("x", "y")

    def __init__(self, x, y):
        self.x = x
        self.y = y


print(Point(1, 2))         # Point(x=1, y=2)
\`\`\`

Так устроены многие инструменты стандартной библиотеки — например, \`dataclasses.dataclass\`, с которым вы познакомитесь позже: он читает описание полей и генерирует \`__init__\`, \`__repr__\` и \`__eq__\`.

### Создание классов функцией
Классы можно строить по данным: \`type(name, bases, namespace)\` вы уже знаете. Когда нужен метакласс или аргументы класса, используют \`types.new_class\` (модуль \`types\` — служебные типы и функции для работы с ними):

\`\`\`python
import types


def make_model(name, fields):
    def __init__(self, **kwargs):
        for field in fields:
            setattr(self, field, kwargs.get(field))

    def fill(namespace):
        namespace["__init__"] = __init__
        namespace["fields"] = tuple(fields)

    return types.new_class(name, (), {}, fill)


Book = make_model("Book", ["title", "year"])
b = Book(title="Дюна", year=1965)
print(Book.__name__, Book.fields, vars(b))
# Book ('title', 'year') {'title': 'Дюна', 'year': 1965}
\`\`\`

Четвёртый аргумент \`new_class\` — функция, которая заполняет словарь класса (аналог тела класса), третий — именованные аргументы, включая \`metaclass\`.

## Интроспекция
**Интроспекция** — способность программы исследовать объекты во время выполнения: их тип, атрибуты, параметры функций, происхождение. Встроенные инструменты (\`type\`, \`isinstance\`, \`vars\`, \`dir\`, \`getattr\`, \`callable\`) вы уже знаете. Для серьёзной работы в стандартной библиотеке есть модуль **\`inspect\`**.

### Служебные атрибуты
Многое можно узнать без модулей — по «дандер»-атрибутам:

\`\`\`python
class Outer:
    class Inner:
        def method(self):
            """Делает полезное."""


f = Outer.Inner.method
print(f.__name__)         # method
print(f.__qualname__)     # Outer.Inner.method — полный путь внутри модуля
print(f.__doc__)          # Делает полезное.
print(Outer.Inner.__module__)          # __main__
print([c.__name__ for c in Outer.Inner.__mro__])   # ['Inner', 'object']
\`\`\`

### inspect.getmembers и предикаты
\`inspect.getmembers(obj, predicate)\` возвращает **отсортированный** список пар \`(имя, значение)\` всех атрибутов объекта (как \`dir\`, но со значениями). Второй аргумент — функция-фильтр. В \`inspect\` их много готовых: \`isfunction\`, \`ismethod\`, \`isclass\`, \`ismodule\`, \`isbuiltin\`, \`isroutine\` (любая функция или метод), \`isdatadescriptor\`, \`isgeneratorfunction\`, \`iscoroutinefunction\` и другие.

\`\`\`python
import inspect


class Account:
    rate = 0.05

    def __init__(self, balance):
        self.balance = balance

    def deposit(self, amount):
        self.balance += amount

    @classmethod
    def empty(cls):
        return cls(0)

    @staticmethod
    def check(amount):
        return amount > 0

    @property
    def rich(self):
        return self.balance > 1000


def public(pairs):
    return [name for name, value in pairs if not name.startswith("_")]


print(public(inspect.getmembers(Account, inspect.isfunction)))
# ['check', 'deposit']
print(public(inspect.getmembers(Account, inspect.ismethod)))
# ['empty']
print(public(inspect.getmembers(Account, inspect.isdatadescriptor)))
# ['rich']
acc = Account(5)
print(public(inspect.getmembers(acc, inspect.ismethod)))
# ['deposit', 'empty']
\`\`\`

Результаты показывают работу дескрипторов: через **класс** обычный метод и \`staticmethod\` выглядят как функции, а \`classmethod\` — уже как связанный метод. Через **экземпляр** и \`deposit\` становится методом. Обратите внимание: \`getmembers\` читает атрибуты через \`getattr\`, поэтому вызывает \`__get__\` дескрипторов и даже геттеры свойств объекта.

### inspect.getattr_static
Иногда нужно посмотреть атрибут, **не запуская** никакого кода (свойство может быть «тяжёлым» или с побочными эффектами). \`inspect.getattr_static\` ищет атрибут по тем же правилам, что и обычный поиск, но не вызывает \`__get__\` и \`__getattr__\`:

\`\`\`python
import inspect


class Lazy:
    @property
    def data(self):
        print("загружаю...")
        return [1, 2, 3]


obj = Lazy()
raw = inspect.getattr_static(obj, "data")
print(type(raw).__name__)                  # property — ничего не загружено
print(obj.data)                            # загружаю...  затем [1, 2, 3]
print(inspect.getattr_static(obj, "nope", "нет"))   # нет
\`\`\`

### inspect.signature: параметры функции
\`inspect.signature(func)\` возвращает объект \`Signature\` — полное описание параметров. Его словарь \`parameters\` хранит объекты \`Parameter\` с полями \`name\`, \`default\` (или \`Parameter.empty\`), \`annotation\` и \`kind\` — видом параметра:

\`\`\`python
import inspect


def report(title: str, *items, sep=", ", limit: int = 10, **options) -> str:
    return title


sig = inspect.signature(report)
print(sig)        # (title: str, *items, sep=', ', limit: int = 10, **options) -> str
for p in sig.parameters.values():
    default = "-" if p.default is p.empty else repr(p.default)
    print(p.name, p.kind.name, default)
# title POSITIONAL_OR_KEYWORD -
# items VAR_POSITIONAL -
# sep KEYWORD_ONLY ', '
# limit KEYWORD_ONLY 10
# options VAR_KEYWORD -
print(sig.return_annotation.__name__)    # str
\`\`\`

Виды параметров (\`Parameter.kind\`):

\`\`\`text
POSITIONAL_ONLY        до / в заголовке:  def f(a, /)
POSITIONAL_OR_KEYWORD  обычный:           def f(a)
VAR_POSITIONAL         *args
KEYWORD_ONLY           после * или *args: def f(*, a)
VAR_KEYWORD            **kwargs
\`\`\`

\`signature\` работает и с классами (показывает параметры \`__init__\` без \`self\`), и со связанными методами (тоже без \`self\`), и с большинством встроенных функций.

### Signature.bind: проверить вызов до вызова
\`sig.bind(*args, **kwargs)\` сопоставляет аргументы с параметрами **по правилам Python**, но саму функцию не вызывает. Если вызов был бы некорректным, \`bind\` выбросит \`TypeError\` с понятным текстом. Результат — объект \`BoundArguments\` с упорядоченным словарём \`arguments\`; метод \`apply_defaults()\` дописывает значения по умолчанию:

\`\`\`python
import inspect


def connect(host, port=5432, *, timeout=10):
    pass


sig = inspect.signature(connect)
ba = sig.bind("db.local", timeout=3)
print(dict(ba.arguments))     # {'host': 'db.local', 'timeout': 3}
ba.apply_defaults()
print(dict(ba.arguments))     # {'host': 'db.local', 'port': 5432, 'timeout': 3}

for args, kwargs in [((), {}), (("a", 1, 2), {}), (("a",), {"user": "x"})]:
    try:
        sig.bind(*args, **kwargs)
    except TypeError as e:
        print("ошибка:", e)
# ошибка: missing a required argument: 'host'
# ошибка: too many positional arguments
# ошибка: got an unexpected keyword argument 'user'
\`\`\`

На \`bind\` строятся валидаторы аргументов, системы внедрения зависимостей, диспетчеры команд: можно проверить, подходят ли данные к функции, и вызвать её только тогда. А вместе с аннотациями — проверить и типы:

\`\`\`python
import inspect


def typed(func):
    sig = inspect.signature(func)

    def wrapper(*args, **kwargs):
        ba = sig.bind(*args, **kwargs)
        for name, value in ba.arguments.items():
            expected = sig.parameters[name].annotation
            if isinstance(expected, type) and not isinstance(value, expected):
                raise TypeError(f"{name}: ожидается {expected.__name__}")
        return func(*args, **kwargs)

    return wrapper


@typed
def repeat(text: str, times: int):
    return text * times


print(repeat("ab", 3))       # ababab
try:
    repeat("ab", "3")
except TypeError as e:
    print(e)                 # times: ожидается int
\`\`\`

### Классы, документация и исходный код
- \`inspect.getmro(cls)\` — то же, что \`cls.__mro__\`;
- \`inspect.getdoc(obj)\` — строка документации без лишних отступов; если у метода её нет, ищет у родителей;
- \`inspect.isabstract(cls)\` — есть ли у класса нереализованные абстрактные методы;
- \`inspect.getsource(obj)\`, \`inspect.getsourcefile(obj)\` — исходный код и файл. Они читают **файл** с исходником, поэтому работают для модулей с диска, но не для кода, введённого в консоли или запущенного из строки (как в этом приложении), — тогда будет \`OSError\`.

\`\`\`python
import inspect


class Base:
    def area(self):
        """Площадь фигуры.

        Возвращает число.
        """


class Square(Base):
    def area(self):
        return 4


print([c.__name__ for c in inspect.getmro(Square)])   # ['Square', 'Base', 'object']
print(inspect.getdoc(Square().area))
# Площадь фигуры.
#
# Возвращает число.
print(Square.area.__doc__)    # None
\`\`\`

У \`Square.area\` своей документации нет (\`__doc__\` равен \`None\`), а \`getdoc\` для метода объекта нашёл её у метода родителя и убрал лишние отступы.

### Стек вызовов и фреймы
Каждый выполняющийся вызов функции — это **фрейм** (frame): объект с локальными переменными, ссылкой на код и на фрейм вызвавшей функции. \`inspect.currentframe()\` возвращает текущий фрейм, \`frame.f_back\` — фрейм вызывающего, \`frame.f_code.co_name\` — имя функции, \`frame.f_locals\` — её локальные имена:

\`\`\`python
import inspect


def who_called_me():
    frame = inspect.currentframe()
    caller = frame.f_back
    name = caller.f_code.co_name
    del frame, caller          # не держим ссылки на фреймы
    return name


def load_data():
    return who_called_me()


def save_data():
    return who_called_me()


print(load_data())    # load_data
print(save_data())    # save_data
\`\`\`

\`inspect.stack()\` возвращает весь стек — список записей с полями \`function\`, \`lineno\`, \`filename\`. Так работают логгеры (имя функции в сообщении), отладчики и тестовые фреймворки. Ссылки на фреймы стоит удалять (\`del frame\`) — фрейм держит все локальные переменные и может создать циклическую ссылку.

### Типичные ошибки
- Класть дескриптор в экземпляр, а не в класс, — он не сработает.
- Хранить значение дескриптора не-данных в \`instance.__dict__\` под его же именем и удивляться, что \`__get__\` больше не вызывается (иногда это и нужно — для кеша).
- Добавлять дескриптор через \`setattr\` после создания класса и забыть вызвать \`__set_name__\`.
- В метаклассе передавать аргументы класса (\`tag="demo"\`) в \`type.__new__\` или забыть принять их в \`__init_subclass__\` — \`TypeError\`.
- Делать monkey patching без отката — ломаются другие части программы.
- Использовать \`inspect.getmembers\` на объекте с «тяжёлыми» свойствами — он вызовет их все; для «тихого» осмотра есть \`getattr_static\`.
- Полагаться на \`inspect.getsource\` для кода без файла.

## Итоги
- Чтение \`obj.attr\`: дескриптор данных класса → словарь экземпляра → дескриптор не-данных или атрибут класса → \`__getattr__\`. Методы протокола ищутся у типа дескриптора, а сам дескриптор должен лежать в классе.
- \`property\`, функции, \`classmethod\`, \`staticmethod\` и слоты \`__slots__\` — дескрипторы; \`property\` легко повторить на Python.
- Создание класса: выбор метакласса → \`__prepare__\` → тело → \`metaclass.__new__\` (внутри \`type.__new__\`: \`__set_name__\`, \`__init_subclass__\`) → \`metaclass.__init__\`. Аргументы из заголовка класса передаются на все этапы.
- Методы метакласса доступны классу, но не его экземпляру. Разные метаклассы родителей требуют общего метакласса-наследника.
- Классы можно менять на лету: \`setattr\`, \`del\`, monkey patching с откатом, декораторы классов, \`type()\` и \`types.new_class()\`.
- \`inspect\`: \`getmembers\` с предикатами, \`getattr_static\`, \`signature\`/\`Parameter\`/\`bind\`, \`getmro\`, \`getdoc\`, \`currentframe\` и \`stack\`.`,
    tasks: [
      {"q": "Проверьте на практике порядок поиска атрибута. Создайте дескриптор данных DataDesc (методы __get__ и __set__; __get__ возвращает строку «data», __set__ ничего не делает) и дескриптор не-данных NonDataDesc (только __get__, возвращает строку «nondata»). В классе K задайте a = DataDesc(), b = NonDataDesc(), c = \"class\". Создайте объект и запишите значения из ввода ПРЯМО в его словарь: vars(obj)[имя] = значение (минуя дескрипторы). Затем для имён a, b, c, d выведите, что возвращает обычное чтение getattr(obj, имя, \"нет\"), и тип объекта, который находит inspect.getattr_static(obj, имя, None) — без вызова __get__.\n\nВходные данные:\nВ первой строке — целое число n (от 0 до 4). Далее n строк «имя значение»: имя — одно из a, b, c, d (имена не повторяются), значение — слово без пробелов.\n\nВыходные данные:\nЧетыре строки для имён a, b, c, d по порядку: «имя: результат_getattr / имя_типа», где имя типа — type(...).__name__ результата getattr_static (для отсутствующего атрибута это NoneType).", "lang": "python", "solution": "import inspect\n\n\nclass DataDesc:\n    def __get__(self, instance, owner):\n        return \"data\"\n\n    def __set__(self, instance, value):\n        pass\n\n\nclass NonDataDesc:\n    def __get__(self, instance, owner):\n        return \"nondata\"\n\n\nclass K:\n    a = DataDesc()\n    b = NonDataDesc()\n    c = \"class\"\n\n\nobj = K()\nn = int(input())\nfor _ in range(n):\n    name, value = input().split()\n    vars(obj)[name] = value\n\nfor name in [\"a\", \"b\", \"c\", \"d\"]:\n    found = inspect.getattr_static(obj, name, None)\n    print(f\"{name}: {getattr(obj, name, 'нет')} / {type(found).__name__}\")", "method": "Порядок поиска: дескриптор данных в классе → словарь экземпляра → дескриптор не-данных или обычный атрибут класса. Поэтому a всегда даёт «data», даже если в vars(obj) лежит значение, а b и c уступают словарю экземпляра. getattr_static ищет по тем же правилам, но возвращает найденный объект как есть, не вызывая __get__: для a это сам DataDesc, для b без значения в словаре — NonDataDesc.", "tests": [{"input": "0", "expected": "a: data / DataDesc\nb: nondata / NonDataDesc\nc: class / str\nd: нет / NoneType"}, {"input": "3\na x\nb y\nc z", "expected": "a: data / DataDesc\nb: y / str\nc: z / str\nd: нет / NoneType"}, {"input": "2\nd 5\nb hello", "expected": "a: data / DataDesc\nb: hello / str\nc: class / str\nd: 5 / str"}]},
      {"q": "Напишите свой аналог property — класс MyProperty с методами __get__, __set__, __delete__ и методами setter и deleter, которые возвращают НОВЫЙ MyProperty с добавленной функцией. При чтении через класс __get__ возвращает сам дескриптор. Если сеттера нет, запись выбрасывает AttributeError(\"только чтение\"); если нет делитера — удаление выбрасывает AttributeError(\"нельзя удалить\").\n\nС его помощью опишите класс Rect(width, height): свойство width с геттером, сеттером (значение должно быть больше 0, иначе ValueError(\"ширина должна быть > 0\")) и делитером (возвращает ширину к 1); свойство area только для чтения (width * height). Значения храните в атрибутах _w и _h.\n\nВходные данные:\nПервая строка — ширина и высота (целые положительные числа). Далее строки-команды до конца ввода: «get width», «get area», «set width N», «set area N» или «del width» (N — целое число), «del area».\n\nВыходные данные:\nДля команды get — значение атрибута. Для set и del — «ok» или «ошибка: <текст исключения>» (при ValueError и AttributeError). Последней строкой выведите имя типа Rect.width (через класс).", "lang": "python", "solution": "class MyProperty:\n    def __init__(self, fget=None, fset=None, fdel=None):\n        self.fget = fget\n        self.fset = fset\n        self.fdel = fdel\n\n    def __get__(self, instance, owner):\n        if instance is None:\n            return self\n        return self.fget(instance)\n\n    def __set__(self, instance, value):\n        if self.fset is None:\n            raise AttributeError(\"только чтение\")\n        self.fset(instance, value)\n\n    def __delete__(self, instance):\n        if self.fdel is None:\n            raise AttributeError(\"нельзя удалить\")\n        self.fdel(instance)\n\n    def setter(self, fset):\n        return MyProperty(self.fget, fset, self.fdel)\n\n    def deleter(self, fdel):\n        return MyProperty(self.fget, self.fset, fdel)\n\n\nclass Rect:\n    def __init__(self, width, height):\n        self._w = width\n        self._h = height\n\n    @MyProperty\n    def width(self):\n        return self._w\n\n    @width.setter\n    def width(self, value):\n        if value <= 0:\n            raise ValueError(\"ширина должна быть > 0\")\n        self._w = value\n\n    @width.deleter\n    def width(self):\n        self._w = 1\n\n    @MyProperty\n    def area(self):\n        return self._w * self._h\n\n\nw, h = input().split()\nr = Rect(int(w), int(h))\nwhile True:\n    try:\n        line = input()\n    except EOFError:\n        break\n    parts = line.split()\n    try:\n        if parts[0] == \"get\":\n            print(getattr(r, parts[1]))\n        elif parts[0] == \"set\":\n            setattr(r, parts[1], int(parts[2]))\n            print(\"ok\")\n        else:\n            delattr(r, parts[1])\n            print(\"ok\")\n    except (ValueError, AttributeError) as e:\n        print(\"ошибка:\", e)\nprint(type(Rect.width).__name__)", "method": "@MyProperty над функцией создаёт дескриптор с геттером, а @width.setter вызывает метод setter у этого дескриптора и получает новый объект с геттером и сеттером — он заменяет имя width; так же работает deleter. Поскольку у MyProperty есть __set__ и __delete__, это дескриптор данных даже для area: запись в area идёт в __set__ и даёт ошибку, а не создаёт атрибут экземпляра. setattr и delattr вызывают те же __set__ и __delete__, что и обычные присваивание и del.", "tests": [{"input": "3 4\nget area\nset width 5\nget area\nget width", "expected": "12\nok\n20\n5\nMyProperty"}, {"input": "2 10\nset width 0\nset area 7\ndel area\nget area", "expected": "ошибка: ширина должна быть > 0\nошибка: только чтение\nошибка: нельзя удалить\n20\nMyProperty"}, {"input": "6 2\ndel width\nget width\nget area\nset width 3\nget area", "expected": "ok\n1\n2\nok\n6\nMyProperty"}]},
      {"q": "Напишите дескриптор данных Tracked, который хранит значение в словаре экземпляра под тем же именем (имя узнаёт через __set_name__) и ведёт историю всех присвоенных значений в словаре экземпляра под именем «_history_<имя>» (список). Методы: __get__ (через класс возвращает сам дескриптор; если значение ещё не присваивали — возвращает None), __set__ (сохраняет значение и добавляет его в историю), __delete__ (удаляет текущее значение, история остаётся). Добавьте функцию history(obj, name), которая возвращает список истории или пустой список.\n\nВ классе Order объявите status = Tracked() и amount = Tracked().\n\nВходные данные:\nСтроки-команды до конца ввода: «set имя значение» (значение — слово), «get имя», «del имя», «hist имя». Имя — status или amount.\n\nВыходные данные:\nДля get — текущее значение (или None). Для hist — значения истории через « -> » или «пусто». Для set и del ничего не выводится. В конце выведите отсортированный список ключей vars(объекта) через пробел.", "lang": "python", "solution": "class Tracked:\n    def __set_name__(self, owner, name):\n        self.name = name\n        self.hist_name = \"_history_\" + name\n\n    def __get__(self, instance, owner):\n        if instance is None:\n            return self\n        return instance.__dict__.get(self.name)\n\n    def __set__(self, instance, value):\n        instance.__dict__[self.name] = value\n        instance.__dict__.setdefault(self.hist_name, []).append(value)\n\n    def __delete__(self, instance):\n        instance.__dict__.pop(self.name, None)\n\n\ndef history(obj, name):\n    return vars(obj).get(\"_history_\" + name, [])\n\n\nclass Order:\n    status = Tracked()\n    amount = Tracked()\n\n\no = Order()\nwhile True:\n    try:\n        parts = input().split()\n    except EOFError:\n        break\n    if parts[0] == \"set\":\n        setattr(o, parts[1], parts[2])\n    elif parts[0] == \"get\":\n        print(getattr(o, parts[1]))\n    elif parts[0] == \"del\":\n        delattr(o, parts[1])\n    else:\n        items = history(o, parts[1])\n        print(\" -> \".join(items) if items else \"пусто\")\nprint(\" \".join(sorted(vars(o))))", "method": "Дескриптор данных может хранить значение в instance.__dict__ под своим же именем: при чтении он всё равно главнее словаря экземпляра, поэтому __get__ вызывается всегда. История лежит рядом, под служебным именем, — у каждого объекта своя. __set_name__ сообщает дескриптору имя атрибута, поэтому один класс Tracked обслуживает и status, и amount.", "tests": [{"input": "set status new\nset status paid\nget status\nhist status", "expected": "paid\nnew -> paid\n_history_status status"}, {"input": "get amount\nhist amount\nset amount 100\nset amount 90\ndel amount\nget amount\nhist amount", "expected": "None\nпусто\nNone\n100 -> 90\n_history_amount"}, {"input": "set status new\nset amount 5\nset status sent\nset status done\ndel status\nhist status\nget amount", "expected": "new -> sent -> done\n5\n_history_amount _history_status amount"}]},
      {"q": "Исследуйте, во что превращаются разные виды методов при чтении через класс и через экземпляр. Дан класс:\n\nclass Tool:\n    kind = \"tool\"\n    def run(self): ...\n    @classmethod\n    def make(cls): ...\n    @staticmethod\n    def helper(): ...\n    @property\n    def size(self): return 1\n\nДля каждого имени из ввода выведите три имени типов: объекта в словаре класса (vars(Tool)[имя]), результата getattr(Tool, имя) и результата getattr(Tool(), имя). Затем выведите публичные имена (без подчёркивания в начале) из inspect.getmembers(Tool, предикат) для предикатов inspect.isfunction, inspect.ismethod и inspect.isdatadescriptor.\n\nВходные данные:\nОдна строка — имена через пробел (от 1 до 5, каждое из run, make, helper, size, kind).\n\nВыходные данные:\nДля каждого имени строка «имя: тип_в_классе | тип_через_класс | тип_через_объект». Затем три строки «isfunction: …», «ismethod: …», «isdatadescriptor: …» с именами через пробел.", "lang": "python", "solution": "import inspect\n\n\nclass Tool:\n    kind = \"tool\"\n\n    def run(self):\n        return \"run\"\n\n    @classmethod\n    def make(cls):\n        return cls()\n\n    @staticmethod\n    def helper():\n        return \"help\"\n\n    @property\n    def size(self):\n        return 1\n\n\nobj = Tool()\nfor name in input().split():\n    raw = type(vars(Tool)[name]).__name__\n    via_class = type(getattr(Tool, name)).__name__\n    via_obj = type(getattr(obj, name)).__name__\n    print(f\"{name}: {raw} | {via_class} | {via_obj}\")\n\nfor label, pred in [(\"isfunction\", inspect.isfunction), (\"ismethod\", inspect.ismethod), (\"isdatadescriptor\", inspect.isdatadescriptor)]:\n    names = [n for n, v in inspect.getmembers(Tool, pred) if not n.startswith(\"_\")]\n    print(f\"{label}: {' '.join(names)}\")", "method": "В словаре класса лежат «сырые» объекты: function, classmethod, staticmethod, property. При чтении Python вызывает их __get__: функция через класс остаётся функцией, а через объект становится связанным методом; classmethod всегда связывается с классом (method); staticmethod отдаёт функцию как есть; property через класс возвращает себя, через объект — результат геттера (int). getmembers читает атрибуты через getattr, поэтому видит уже результат __get__.", "tests": [{"input": "run make helper", "expected": "run: function | function | method\nmake: classmethod | method | method\nhelper: staticmethod | function | function\nisfunction: helper run\nismethod: make\nisdatadescriptor: size"}, {"input": "size kind", "expected": "size: property | property | int\nkind: str | str | str\nisfunction: helper run\nismethod: make\nisdatadescriptor: size"}, {"input": "helper run size make", "expected": "helper: staticmethod | function | function\nrun: function | function | method\nsize: property | property | int\nmake: classmethod | method | method\nisfunction: helper run\nismethod: make\nisdatadescriptor: size"}]},
      {"q": "Сделайте реестр фигур на __init_subclass__ с аргументами класса. Базовый класс Shape содержит словарь registry. Его __init_subclass__(cls, code, sides=0, **kwargs) вызывает super().__init_subclass__(**kwargs), записывает cls.sides = sides и регистрирует класс: Shape.registry[code] = cls. Если код уже занят, выбросите TypeError(f\"код {code} занят\").\n\nКлассы создавайте из ввода функцией types.new_class(имя, (Shape,), аргументы), где аргументы — словарь {\"code\": код} и, если задано, \"sides\": число.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 6). Далее n строк «ИмяКласса код» или «ИмяКласса код число_сторон». Последняя строка — код для поиска.\n\nВыходные данные:\nДля каждого класса из ввода строка «создан ИмяКласса» или «ошибка: код ... занят». Затем строка со всеми кодами реестра через пробел по алфавиту. Последняя строка — «код -> ИмяКласса, сторон: N» для искомого кода или «код не найден».", "lang": "python", "solution": "import types\n\n\nclass Shape:\n    registry = {}\n\n    def __init_subclass__(cls, code, sides=0, **kwargs):\n        super().__init_subclass__(**kwargs)\n        if code in Shape.registry:\n            raise TypeError(f\"код {code} занят\")\n        cls.sides = sides\n        Shape.registry[code] = cls\n\n\nn = int(input())\nfor _ in range(n):\n    parts = input().split()\n    kwds = {\"code\": parts[1]}\n    if len(parts) == 3:\n        kwds[\"sides\"] = int(parts[2])\n    try:\n        types.new_class(parts[0], (Shape,), kwds)\n        print(\"создан\", parts[0])\n    except TypeError as e:\n        print(\"ошибка:\", e)\n\nprint(\" \".join(sorted(Shape.registry)))\nquery = input()\nif query in Shape.registry:\n    cls = Shape.registry[query]\n    print(f\"{query} -> {cls.__name__}, сторон: {cls.sides}\")\nelse:\n    print(query, \"не найден\")", "method": "Именованные аргументы из заголовка класса (в types.new_class — третий аргумент) передаются в __init_subclass__ родителя. Лишние аргументы нужно передать в super().__init_subclass__(**kwargs), чтобы не сломать цепочку наследования. Исключение в __init_subclass__ прерывает создание класса, и он не попадает в реестр.", "tests": [{"input": "3\nTriangle tri 3\nSquare sq 4\nCircle circle\ntri", "expected": "создан Triangle\nсоздан Square\nсоздан Circle\ncircle sq tri\ntri -> Triangle, сторон: 3"}, {"input": "2\nA x 1\nB x 2\ny", "expected": "создан A\nошибка: код x занят\nx\ny не найден"}, {"input": "4\nHex hex 6\nDot dot\nPent pent 5\nHexagon hex 6\ndot", "expected": "создан Hex\nсоздан Dot\nсоздан Pent\nошибка: код hex занят\ndot hex pent\ndot -> Dot, сторон: 0"}]},
      {"q": "Напишите метакласс OrderedMeta, который с помощью __prepare__ подставляет для тела класса свой словарь RecordingDict (наследник dict). RecordingDict.__setitem__ запоминает в списке order публичные имена (без подчёркивания в начале) в порядке первого определения, а при повторном определении публичного имени выбрасывает TypeError(f\"имя {key} определено дважды\"). Метакласс в __new__ создаёт класс из dict(namespace) и записывает в атрибут класса fields_order кортеж запомненных имён.\n\nКлассы создавайте из ввода функцией types.new_class(имя, (), {\"metaclass\": OrderedMeta}, fill), где fill(ns) по очереди выполняет ns[имя] = значение для пар из ввода.\n\nВходные данные:\nПервая строка — имя класса. Вторая строка — пары «имя=число» через пробел (от 1 до 8; имена из латинских букв).\n\nВыходные данные:\nЕсли имя повторилось — одна строка «ошибка: имя ... определено дважды». Иначе две строки: «Имя: f1, f2, ...» (порядок определения) и сумма значений атрибутов класса в этом порядке, полученных через getattr.", "lang": "python", "solution": "import types\n\n\nclass RecordingDict(dict):\n    def __init__(self):\n        super().__init__()\n        self.order = []\n\n    def __setitem__(self, key, value):\n        if not key.startswith(\"_\"):\n            if key in self:\n                raise TypeError(f\"имя {key} определено дважды\")\n            self.order.append(key)\n        super().__setitem__(key, value)\n\n\nclass OrderedMeta(type):\n    @classmethod\n    def __prepare__(mcls, name, bases, **kwargs):\n        return RecordingDict()\n\n    def __new__(mcls, name, bases, namespace, **kwargs):\n        cls = super().__new__(mcls, name, bases, dict(namespace))\n        cls.fields_order = tuple(namespace.order)\n        return cls\n\n\nname = input()\npairs = []\nfor item in input().split():\n    key, value = item.split(\"=\")\n    pairs.append((key, int(value)))\n\n\ndef fill(ns):\n    for key, value in pairs:\n        ns[key] = value\n\n\ntry:\n    cls = types.new_class(name, (), {\"metaclass\": OrderedMeta}, fill)\n    print(f\"{cls.__name__}: {', '.join(cls.fields_order)}\")\n    print(sum([getattr(cls, f) for f in cls.fields_order]))\nexcept TypeError as e:\n    print(\"ошибка:\", e)", "method": "__prepare__ выполняется до тела класса и решает, в какой словарь будут записываться его имена. Каждое присваивание и def в теле (здесь — каждая запись в fill) проходит через __setitem__ нашего словаря, поэтому мы видим порядок и повторы. Служебные имена вроде __module__ и __qualname__ Python записывает сам, их мы пропускаем. В type.__new__ надёжнее передать обычный dict.", "tests": [{"input": "Config\nzeta=3 alpha=1 mid=10", "expected": "Config: zeta, alpha, mid\n14"}, {"input": "Dup\nx=1 y=2 x=3", "expected": "ошибка: имя x определено дважды"}, {"input": "Big\nb=5 a=-2 c=7 d=0 e=1", "expected": "Big: b, a, c, d, e\n11"}]},
      {"q": "Напишите метакласс InterfaceMeta, который проверяет классы при создании. Если в словаре нового класса есть кортеж required (имена обязательных методов), он запоминается как требования. Для каждого класса, у которого среди родителей (по MRO, кроме самого класса) есть требования, метакласс проверяет: каждое обязательное имя должно быть вызываемым атрибутом класса (с учётом наследования, через getattr). Если чего-то нет — TypeError(f\"{имя класса}: не реализовано {имена через запятую с пробелом в порядке required}\"). Кроме того, у метакласса есть метод describe(cls), который возвращает «<имя класса>: <публичные вызываемые атрибуты из vars(cls), по алфавиту через пробел>».\n\nБазовый класс: class Storage(metaclass=InterfaceMeta): required = (\"load\", \"save\", \"close\").\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 4). Далее n строк: «ИмяКласса метод1 метод2 ...» — класс-наследник Storage с этими методами (каждый метод — функция, возвращающая имя метода); методов может не быть.\n\nВыходные данные:\nДля каждого класса — результат ИмяКласса.describe() или «ошибка: ...». Последняя строка — «у объекта есть describe: True/False» для объекта последнего успешно созданного класса (или для Storage(), если успешных нет).", "lang": "python", "solution": "import types\n\n\nclass InterfaceMeta(type):\n    def __new__(mcls, name, bases, namespace, **kwargs):\n        cls = super().__new__(mcls, name, bases, namespace, **kwargs)\n        required = ()\n        for parent in cls.__mro__[1:]:\n            if \"required\" in vars(parent):\n                required = vars(parent)[\"required\"]\n                break\n        missing = []\n        for method in required:\n            if not callable(getattr(cls, method, None)):\n                missing.append(method)\n        if missing:\n            raise TypeError(f\"{name}: не реализовано {', '.join(missing)}\")\n        return cls\n\n    def describe(cls):\n        names = []\n        for key, value in vars(cls).items():\n            if callable(value) and not key.startswith(\"_\"):\n                names.append(key)\n        return f\"{cls.__name__}: {' '.join(sorted(names))}\"\n\n\nclass Storage(metaclass=InterfaceMeta):\n    required = (\"load\", \"save\", \"close\")\n\n\ndef make_method(method_name):\n    def method(self):\n        return method_name\n    return method\n\n\nlast = Storage\nn = int(input())\nfor _ in range(n):\n    parts = input().split()\n\n    def fill(ns):\n        for m in parts[1:]:\n            ns[m] = make_method(m)\n\n    try:\n        cls = types.new_class(parts[0], (Storage,), {}, fill)\n        print(cls.describe())\n        last = cls\n    except TypeError as e:\n        print(\"ошибка:\", e)\nprint(\"у объекта есть describe:\", hasattr(last(), \"describe\"))", "method": "Метакласс наследуется: все наследники Storage создаются InterfaceMeta, поэтому проверка срабатывает автоматически. Требования ищем в родителях по MRO, начиная со второго элемента (сам класс пропускаем), — так сам Storage не проверяется. Метод describe определён в метаклассе, поэтому доступен у класса (cls.describe()), но не у его объектов: поиск атрибута объекта идёт по MRO его класса, а метакласс туда не входит.", "tests": [{"input": "2\nFileStorage load save close\nBroken load", "expected": "FileStorage: close load save\nошибка: Broken: не реализовано save, close\nу объекта есть describe: False"}, {"input": "1\nNothing", "expected": "ошибка: Nothing: не реализовано load, save, close\nу объекта есть describe: False"}, {"input": "3\nA close save load extra\nB save\nC load save close", "expected": "A: close extra load save\nошибка: B: не реализовано load, close\nC: close load save\nу объекта есть describe: False"}]},
      {"q": "Реализуйте monkey patching с откатом. Дан класс Calculator с методами add(a, b) и mul(a, b). Команда «patch имя» заменяет метод класса обёрткой, которая сначала выводит «[log] имя(a, b)», а затем вызывает исходный метод и возвращает его результат; оригинал сохраняется в словаре originals. Повторный patch уже заменённого метода ничего не меняет (выведите «уже заменён»). Команда «unpatch имя» возвращает оригинал (или выводит «не заменён»). Объект калькулятора создаётся ОДИН раз в начале — замена в классе должна действовать и на него.\n\nВходные данные:\nСтроки-команды до конца ввода: «call имя a b» (a, b — целые), «patch имя», «unpatch имя». Имя — add или mul.\n\nВыходные данные:\nДля call — (возможно, строка лога и) результат. Для patch и unpatch — «ok» или сообщение. В конце — «заменены: ...» с именами текущих заменённых методов по алфавиту через пробел или «заменены: нет».", "lang": "python", "solution": "class Calculator:\n    def add(self, a, b):\n        return a + b\n\n    def mul(self, a, b):\n        return a * b\n\n\noriginals = {}\n\n\ndef make_wrapper(name, original):\n    def wrapper(self, a, b):\n        print(f\"[log] {name}({a}, {b})\")\n        return original(self, a, b)\n    return wrapper\n\n\ncalc = Calculator()\nwhile True:\n    try:\n        parts = input().split()\n    except EOFError:\n        break\n    cmd, name = parts[0], parts[1]\n    if cmd == \"call\":\n        print(getattr(calc, name)(int(parts[2]), int(parts[3])))\n    elif cmd == \"patch\":\n        if name in originals:\n            print(\"уже заменён\")\n        else:\n            originals[name] = vars(Calculator)[name]\n            setattr(Calculator, name, make_wrapper(name, originals[name]))\n            print(\"ok\")\n    else:\n        if name in originals:\n            setattr(Calculator, name, originals.pop(name))\n            print(\"ok\")\n        else:\n            print(\"не заменён\")\nprint(\"заменены:\", \" \".join(sorted(originals)) if originals else \"нет\")", "method": "Методы ищутся в классе при каждом обращении, поэтому замена функции в классе сразу действует на все объекты, включая созданные раньше. Оригинал берём из vars(Calculator) — это «сырая» функция, её можно вызвать как original(self, a, b). Обёртку создаём фабрикой make_wrapper, чтобы замыкание запомнило именно своё имя и свой оригинал. Откат — обратное присваивание сохранённой функции.", "tests": [{"input": "call add 2 3\npatch add\ncall add 2 3\nunpatch add\ncall add 2 3", "expected": "5\nok\n[log] add(2, 3)\n5\nok\n5\nзаменены: нет"}, {"input": "patch mul\npatch mul\ncall mul 4 5\ncall add 1 1\nunpatch add", "expected": "ok\nуже заменён\n[log] mul(4, 5)\n20\n2\nне заменён\nзаменены: mul"}, {"input": "patch add\npatch mul\ncall mul -2 6\nunpatch mul\ncall mul 3 3", "expected": "ok\nok\n[log] mul(-2, 6)\n-12\nok\n9\nзаменены: add"}]},
      {"q": "Напишите декоратор класса auto_methods, который по сигнатуре __init__ (inspect.signature(cls) — параметры без self) запоминает в cls.fields кортеж имён параметров и добавляет классу методы __repr__ (формат «Имя(поле=repr(значение), ...)») и __eq__ (объекты равны, если они одного класса — type(other) is type(self) — и все поля равны; иначе NotImplemented). Значения берутся из атрибутов объекта с теми же именами.\n\nПримените декоратор к классу Item(name, price, qty=1), который просто сохраняет параметры в одноимённые атрибуты.\n\nВходные данные:\nДве строки, каждая описывает объект: название (слово), цена (целое) и, возможно, количество (целое) через пробел.\n\nВыходные данные:\nЧетыре строки: Item.fields через запятую с пробелом; repr первого объекта; repr второго; результат сравнения объектов (True/False).", "lang": "python", "solution": "import inspect\n\n\ndef auto_methods(cls):\n    fields = tuple(inspect.signature(cls).parameters)\n    cls.fields = fields\n\n    def __repr__(self):\n        parts = []\n        for name in fields:\n            parts.append(f\"{name}={getattr(self, name)!r}\")\n        return f\"{type(self).__name__}({', '.join(parts)})\"\n\n    def __eq__(self, other):\n        if type(other) is not type(self):\n            return NotImplemented\n        for name in fields:\n            if getattr(self, name) != getattr(other, name):\n                return False\n        return True\n\n    cls.__repr__ = __repr__\n    cls.__eq__ = __eq__\n    return cls\n\n\n@auto_methods\nclass Item:\n    def __init__(self, name, price, qty=1):\n        self.name = name\n        self.price = price\n        self.qty = qty\n\n\ndef make(line):\n    parts = line.split()\n    values = [parts[0]] + [int(p) for p in parts[1:]]\n    return Item(*values)\n\n\na = make(input())\nb = make(input())\nprint(\", \".join(Item.fields))\nprint(repr(a))\nprint(repr(b))\nprint(a == b)", "method": "inspect.signature(cls) показывает параметры __init__ уже без self — это готовый список полей. Декоратор получает готовый класс, дописывает ему методы через присваивание атрибутов класса и возвращает его. Так, в упрощённом виде, устроен dataclasses.dataclass. Функции __repr__ и __eq__ — замыкания: они видят переменную fields из декоратора.", "tests": [{"input": "книга 300\nкнига 300 1", "expected": "name, price, qty\nItem(name='книга', price=300, qty=1)\nItem(name='книга', price=300, qty=1)\nTrue"}, {"input": "ручка 20 5\nручка 25 5", "expected": "name, price, qty\nItem(name='ручка', price=20, qty=5)\nItem(name='ручка', price=25, qty=5)\nFalse"}, {"input": "чай 150 2\nкофе 150 2", "expected": "name, price, qty\nItem(name='чай', price=150, qty=2)\nItem(name='кофе', price=150, qty=2)\nFalse"}]},
      {"q": "Напишите диспетчер команд, который проверяет аргументы через inspect.signature(...).bind до вызова функции. Определены функции:\n- greet(name, greeting=\"Привет\") — возвращает «<greeting>, <name>!»;\n- power(base, exp=2) — возвращает base ** exp (аргументы — целые);\n- join(*words, sep=\"-\") — возвращает words, соединённые через sep.\nСтрока команды: имя функции, затем аргументы через пробел; аргумент вида «ключ=значение» — именованный, остальные — позиционные. Для power все значения преобразуйте в int.\n\nВходные данные:\nСтроки-команды до конца ввода (от 1 до 8).\n\nВыходные данные:\nДля каждой команды: если функции нет — «нет функции <имя>». Если bind выбросил TypeError — «ошибка: <текст ошибки>». Иначе — «<словарь аргументов после apply_defaults> -> <результат>», где словарь печатается как dict(ba.arguments).", "lang": "python", "solution": "import inspect\n\n\ndef greet(name, greeting=\"Привет\"):\n    return f\"{greeting}, {name}!\"\n\n\ndef power(base, exp=2):\n    return base ** exp\n\n\ndef join(*words, sep=\"-\"):\n    return sep.join(words)\n\n\nfunctions = {\"greet\": greet, \"power\": power, \"join\": join}\n\nwhile True:\n    try:\n        parts = input().split()\n    except EOFError:\n        break\n    name = parts[0]\n    if name not in functions:\n        print(\"нет функции\", name)\n        continue\n    func = functions[name]\n    args = []\n    kwargs = {}\n    for token in parts[1:]:\n        if \"=\" in token:\n            key, value = token.split(\"=\", 1)\n            kwargs[key] = int(value) if name == \"power\" else value\n        else:\n            args.append(int(token) if name == \"power\" else token)\n    try:\n        ba = inspect.signature(func).bind(*args, **kwargs)\n    except TypeError as e:\n        print(\"ошибка:\", e)\n        continue\n    ba.apply_defaults()\n    print(dict(ba.arguments), \"->\", func(*ba.args, **ba.kwargs))", "method": "bind сопоставляет аргументы с параметрами по тем же правилам, что и настоящий вызов, но саму функцию не вызывает — поэтому ошибка «missing a required argument» или «too many positional arguments» появляется до выполнения кода функции. apply_defaults дописывает значения по умолчанию, а ba.args и ba.kwargs позволяют сделать сам вызов. Обратите внимание: *words собирается в кортеж.", "tests": [{"input": "greet Анна\ngreet Борис greeting=Здравствуй\npower 3\npower 2 10", "expected": "{'name': 'Анна', 'greeting': 'Привет'} -> Привет, Анна!\n{'name': 'Борис', 'greeting': 'Здравствуй'} -> Здравствуй, Борис!\n{'base': 3, 'exp': 2} -> 9\n{'base': 2, 'exp': 10} -> 1024"}, {"input": "power\npower 1 2 3\ngreet name=Ира extra=1\nsum 1 2", "expected": "ошибка: missing a required argument: 'base'\nошибка: too many positional arguments\nошибка: got an unexpected keyword argument 'extra'\nнет функции sum"}, {"input": "join a b c\njoin x y sep=+\njoin\npower exp=3 base=2", "expected": "{'words': ('a', 'b', 'c'), 'sep': '-'} -> a-b-c\n{'words': ('x', 'y'), 'sep': '+'} -> x+y\n{'words': (), 'sep': '-'} ->\n{'base': 2, 'exp': 3} -> 8"}]},
    ],
    quiz: [
      {"q": "В каком порядке Python ищет значение при чтении obj.attr (без __getattr__)?", "o": ["Словарь экземпляра → дескриптор данных → атрибут класса", "Дескриптор данных в классе → словарь экземпляра → дескриптор не-данных или атрибут класса", "Атрибут класса → словарь экземпляра → дескриптор данных", "Дескриптор не-данных → дескриптор данных → словарь экземпляра"], "a": 1, "e": "Дескриптор данных главнее словаря экземпляра, а дескриптор не-данных ему уступает."},
      {"q": "Объект с методом __get__ положили в словарь экземпляра: obj.x = Desc(). Что вернёт obj.x?", "o": ["Результат Desc.__get__", "AttributeError", "Сам объект Desc — дескрипторы работают, только если лежат в классе", "None"], "a": 2, "e": "Протокол дескрипторов применяется только к атрибутам, найденным в классе (и его родителях)."},
      {"q": "Почему у класса MyProperty без сеттера запись t.prop = 1 вызывает ошибку, а не создаёт атрибут экземпляра?", "o": ["Потому что у класса MyProperty есть метод __set__, значит это дескриптор данных и запись идёт в __set__", "Потому что у экземпляра нет __dict__", "Потому что property запрещает запись на уровне интерпретатора", "Потому что __get__ вернул None"], "a": 0, "e": "Вид дескриптора определяется наличием метода в его классе, а не тем, задан ли сеттер. __set__ есть — запись всегда идёт в него."},
      {"q": "Что вернёт type(Tool.__dict__['make']).__name__, если make объявлен с @classmethod?", "o": ["method", "function", "staticmethod", "classmethod"], "a": 3, "e": "В словаре класса лежит сам объект classmethod; связанный метод получается только при чтении через __get__."},
      {"q": "В каком порядке выполняются шаги при создании класса с метаклассом Meta?", "o": ["тело класса → __prepare__ → Meta.__init__ → Meta.__new__", "__prepare__ → тело класса → Meta.__new__ (внутри: __set_name__, __init_subclass__) → Meta.__init__", "Meta.__new__ → __prepare__ → тело класса → __init_subclass__", "__init_subclass__ → __prepare__ → тело → Meta.__new__"], "a": 1, "e": "Сначала готовится словарь, затем выполняется тело, затем метакласс создаёт класс; type.__new__ вызывает __set_name__ и __init_subclass__, потом идёт Meta.__init__."},
      {"q": "Метод info определён в метаклассе M, класс A создан с metaclass=M. Что верно?", "o": ["A.info() работает, а A().info — AttributeError", "A().info() работает, а A.info — нет", "Оба варианта работают", "Ни один не работает"], "a": 0, "e": "Атрибуты экземпляра ищутся по MRO его класса, метакласс туда не входит; у самого класса метакласс — это его тип."},
      {"q": "У классов A и B разные несвязанные метаклассы. Что произойдёт при class C(A, B): pass?", "o": ["Будет выбран метакласс первого родителя", "Будет выбран type", "TypeError: metaclass conflict — нужен общий метакласс-наследник обоих", "Метаклассы объединятся автоматически"], "a": 2, "e": "Python ищет самый производный метакласс. Если ни один не наследует другой, возникает конфликт."},
      {"q": "Дескриптор с __set_name__ добавили в готовый класс через setattr. Что нужно учесть?", "o": ["Ничего, Python вызовет __set_name__ сам", "Добавить дескриптор в готовый класс нельзя", "Нужно пересоздать класс", "__set_name__ не будет вызван автоматически — его надо вызвать вручную"], "a": 3, "e": "__set_name__ вызывает type.__new__ только при создании класса."},
      {"q": "Чем inspect.getattr_static(obj, name) отличается от getattr(obj, name)?", "o": ["Ничем", "Находит атрибут по тем же правилам, но не вызывает __get__ и __getattr__", "Ищет только в словаре экземпляра", "Работает только с классами"], "a": 1, "e": "getattr_static позволяет осмотреть объект, не запуская код свойств и дескрипторов."},
      {"q": "Что делает inspect.signature(f).bind(*args, **kwargs)?", "o": ["Вызывает f и возвращает результат", "Меняет значения по умолчанию у f", "Сопоставляет аргументы с параметрами без вызова f и выбрасывает TypeError, если вызов был бы некорректным", "Возвращает исходный код f"], "a": 2, "e": "bind возвращает BoundArguments (arguments, args, kwargs, apply_defaults()) — удобно для проверки аргументов до вызова."},
    ],
  },
]);
