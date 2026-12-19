// Продвинутый Python — блок 7: __call__, сравнение и арифметика объектов; __enter__ и __exit__ в классах.
addLessons("python-pro", [
  {
    id: "pya-7-3",
    body: `## Объекты, которые ведут себя как встроенные
В двух прошлых уроках ваши классы научились печататься (\`__str__\`, \`__repr__\`), сообщать длину (\`__len__\`), отдавать элементы по индексу и перебираться в цикле \`for\`. Но с числами и строками можно делать ещё многое, чего пока не умеют ваши объекты:

- функцию можно **вызвать**: \`f(10)\`;
- два числа можно **сравнить**: \`a == b\`, \`a < b\`, а список чисел — отсортировать через \`sorted()\`;
- два числа можно **сложить**: \`a + b\`, а список чисел — просуммировать через \`sum()\`.

Попробуйте сделать то же самое с обычным объектом — и получите ошибки:

\`\`\`python
class Money:
    def __init__(self, amount):
        self.amount = amount

a = Money(100)
b = Money(100)
print(a == b)    # False — сравниваются объекты, а не суммы
# a + b          # TypeError: unsupported operand type(s) for +: 'Money' and 'Money'
# a < b          # TypeError: '<' not supported between instances of 'Money' and 'Money'
# a()            # TypeError: 'Money' object is not callable
\`\`\`

Все четыре операции Python выполняет через магические методы. В этом уроке мы разберём четыре главных:

\`\`\`text
Что вы пишете     Что вызывает Python
obj(1, 2)    ->   obj.__call__(1, 2)
a == b       ->   a.__eq__(b)
a < b        ->   a.__lt__(b)
a + b        ->   a.__add__(b)
\`\`\`

А заодно — их «родственников»: \`!=\`, \`>\`, \`<=\`, \`>=\`, \`-\`, \`*\`, \`+=\` и правую версию сложения \`__radd__\`, без которой не работает \`sum()\`.

## __call__() — объект, который можно вызвать
### Что такое «вызываемый» объект
Круглые скобки после имени — это операция **вызова**. Вызывать можно функции, классы (\`Book(...)\` создаёт объект), методы, \`lambda\`. Всё это — **вызываемые** (callable) объекты. Проверить, можно ли вызвать объект, помогает встроенная функция \`callable()\`:

\`\`\`python
print(callable(len))          # True
print(callable(print))        # True
print(callable(int))          # True — класс тоже можно вызвать
print(callable(42))           # False
print(callable("строка"))     # False
\`\`\`

Когда Python видит \`obj(аргументы)\`, он ищет у класса объекта метод \`__call__\` и вызывает его: \`obj(1, 2)\` превращается в \`type(obj).__call__(obj, 1, 2)\`. Если метода нет — \`TypeError: '...' object is not callable\`.

### Первый пример
Определим метод \`__call__\` — и экземпляр класса станет вызываемым, как функция:

\`\`\`python
class Multiplier:
    def __init__(self, factor):
        self.factor = factor

    def __call__(self, x):
        return x * self.factor


double = Multiplier(2)
triple = Multiplier(3)
print(double(5))           # 10
print(triple(5))           # 15
print(callable(double))    # True
print(double.factor)       # 2 — у «функции» есть видимые атрибуты
\`\`\`

Обратите внимание на две разные пары скобок:

- \`Multiplier(2)\` — вызов **класса**: создаётся объект, срабатывает \`__init__\`;
- \`double(5)\` — вызов **объекта**: срабатывает \`__call__\`.

\`__call__\` — обычный метод: он может принимать любые параметры, в том числе значения по умолчанию, \`*args\` и \`**kwargs\`, и возвращать что угодно.

\`\`\`python
class Greeter:
    def __init__(self, greeting):
        self.greeting = greeting

    def __call__(self, *names, punct="!"):
        return f"{self.greeting}, {', '.join(names)}{punct}"


hello = Greeter("Привет")
print(hello("Аня"))                 # Привет, Аня!
print(hello("Аня", "Боря", punct="."))   # Привет, Аня, Боря.
\`\`\`

### Зачем это нужно: функция с памятью
В уроке о замыканиях вы делали функции, которые «помнят» данные между вызовами. Вызываемый объект решает ту же задачу, но его состояние хранится в обычных атрибутах — его видно, его легко прочитать, сбросить или дополнить методами.

\`\`\`python
class Counter:
    def __init__(self):
        self.calls = 0

    def __call__(self):
        self.calls += 1
        return self.calls

    def reset(self):
        self.calls = 0


tick = Counter()
tick()
tick()
print(tick())        # 3
print(tick.calls)    # 3 — состояние доступно снаружи
tick.reset()
print(tick())        # 1
\`\`\`

Сравните с замыканием: чтобы узнать число вызовов или сбросить счётчик, пришлось бы писать дополнительные вложенные функции и \`nonlocal\`. Правило выбора простое: если у «функции» одно действие и немного состояния — хватит замыкания; если состояние нужно читать, менять или у объекта несколько действий — делайте класс с \`__call__\`.

### Вызываемый объект вместо функции
Раз объект можно вызвать, его можно передать туда, где ожидается функция: в \`map()\`, \`filter()\`, в \`key=\` у \`sorted()\`, в свою функцию высшего порядка.

\`\`\`python
class InRange:
    def __init__(self, low, high):
        self.low = low
        self.high = high

    def __call__(self, x):
        return self.low <= x <= self.high


teen = InRange(13, 19)
ages = [10, 14, 19, 25, 16]
print(list(filter(teen, ages)))          # [14, 19, 16]
print(list(map(Multiplier(10), [1, 2]))) # [10, 20]
\`\`\`

\`filter()\` не знает и не хочет знать, что ему передали — функцию или объект. Ему важно лишь одно: объект можно вызвать с одним аргументом. Такой подход называют **утиной типизацией**: «если оно вызывается как функция — значит, это функция».

### Класс с __call__ как декоратор
В уроке о декораторах декоратор был функцией, возвращающей обёртку. Тот же результат можно получить классом: в \`__init__\` он получает исходную функцию, а \`__call__\` играет роль обёртки. Это удобно, когда декоратору нужно хранить данные:

\`\`\`python
class CountCalls:
    def __init__(self, func):
        self.func = func
        self.count = 0

    def __call__(self, *args, **kwargs):
        self.count += 1
        return self.func(*args, **kwargs)


@CountCalls
def square(x):
    return x * x


print(square(3))       # 9
print(square(4))       # 16
print(square.count)    # 2
\`\`\`

После \`@CountCalls\` имя \`square\` указывает уже не на функцию, а на объект \`CountCalls\`. Вызов \`square(3)\` идёт в \`__call__\`, который считает вызов и передаёт аргументы настоящей функции.

### Типичные ошибки с __call__
- **Путать вызов класса и вызов объекта.** \`Multiplier(5)\` создаёт объект, а не умножает 5. Умножение — это \`Multiplier(2)(5)\` или \`double(5)\`.
- **Забыть \`return\`.** Как и любой метод, \`__call__\` без \`return\` возвращает \`None\`.
- **Забыть \`self\`.** \`def __call__(x):\` — ошибка: первым параметром всегда идёт сам объект.

## __eq__() — равенство объектов
### Как сравниваются объекты по умолчанию
Оператор \`==\` спрашивает «равны ли значения?». Но Python не знает, что такое «значение» вашего объекта, поэтому по умолчанию \`==\` для объектов вашего класса работает как \`is\` — объект равен только самому себе:

\`\`\`python
class Point:
    def __init__(self, x, y):
        self.x = x
        self.y = y

p1 = Point(1, 2)
p2 = Point(1, 2)
print(p1 == p2)    # False — разные объекты
print(p1 == p1)    # True
print(p1 in [Point(1, 2)])   # False — in тоже использует ==
\`\`\`

### Определяем __eq__
Метод \`__eq__(self, other)\` получает второй операнд и возвращает \`True\` или \`False\`. Запись \`a == b\` превращается в \`a.__eq__(b)\`:

\`\`\`python
class Point:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __eq__(self, other):
        if not isinstance(other, Point):
            return NotImplemented
        return self.x == other.x and self.y == other.y

    def __repr__(self):
        return f"Point({self.x}, {self.y})"


p1 = Point(1, 2)
p2 = Point(1, 2)
p3 = Point(5, 5)
print(p1 == p2)                     # True
print(p1 == p3)                     # False
print(p1 != p3)                     # True — != получили бесплатно
print(p2 in [p3, Point(1, 2)])      # True
print([p1, p3].index(Point(5, 5)))  # 1
print([p1, p2, p3].count(p1))       # 2
\`\`\`

Теперь \`==\` сравнивает координаты, а вместе с ним заработали все места, где Python использует равенство: оператор \`in\` для списков, методы \`index()\`, \`count()\` и \`remove()\` у списка.

Оператор \`!=\` отдельно определять не нужно: если у класса нет \`__ne__\`, Python берёт результат \`__eq__\` и переворачивает его.

### Что такое NotImplemented
Что делать, если объект сравнивают с чем-то совсем другим — с числом, строкой, \`None\`? Хороший \`__eq__\` в этом случае не падает с ошибкой и не отвечает \`False\` сам, а возвращает специальное значение **\`NotImplemented\`** («не умею»). Это встроенная константа, как \`None\`.

Получив \`NotImplemented\`, Python не сдаётся: он пробует спросить **второй** операнд — вызывает \`other.__eq__(self)\`. Если и второй отвечает «не умею», для \`==\` Python сравнивает объекты по идентичности, то есть результат будет \`False\`:

\`\`\`python
p = Point(1, 2)
print(p == 5)          # False — оба «не умеют», объекты разные
print(p == None)       # False
print(p == "Point")    # False
\`\`\`

Проверка «правильного типа» делается встроенной функцией \`isinstance(obj, Class)\`, которую вы видели в первом блоке курса. Она учитывает наследование: объект класса-наследника тоже пройдёт проверку.

> Не путайте \`NotImplemented\` (значение, которое возвращают из магических методов) и \`NotImplementedError\` (исключение «метод ещё не написан»). Возвращать \`NotImplementedError\` или выбрасывать его из \`__eq__\` — ошибка.

### Сравнение по нескольким полям
Удобный приём — сравнивать кортежи из полей. Кортежи равны, если равны все элементы по порядку:

\`\`\`python
class Card:
    def __init__(self, rank, suit):
        self.rank = rank
        self.suit = suit

    def __eq__(self, other):
        if not isinstance(other, Card):
            return NotImplemented
        return (self.rank, self.suit) == (other.rank, other.suit)


print(Card(10, "♥") == Card(10, "♥"))   # True
print(Card(10, "♥") == Card(10, "♠"))   # False
\`\`\`

Равенство не обязано учитывать все атрибуты. Например, две дроби \`1/2\` и \`2/4\` равны, хотя числители разные, — сравнивать нужно «перекрёстным умножением»: \`a/b == c/d\`, если \`a*d == c*b\`. Решать, что значит «равны», — задача автора класса.

### __eq__ и хеш: объекты в множествах и ключах словаря
Здесь есть важная ловушка. Вспомните урок об объектах: ключами словаря и элементами множества могут быть только **хешируемые** объекты, а у равных объектов обязан быть равный хеш. Объекты вашего класса по умолчанию хешируемы (хеш строится по идентичности). Но как только вы определяете \`__eq__\`, Python **отключает** хеш: старый хеш противоречил бы новому равенству.

\`\`\`python
s = {Point(1, 2)}
# TypeError: unhashable type: 'Point'
\`\`\`

Если объекты такого класса нужно класть в множество или использовать как ключи, определите метод \`__hash__\`, который возвращает хеш тех же полей, что участвуют в \`__eq__\`. Проще всего — хеш кортежа:

\`\`\`python
class Point:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __eq__(self, other):
        if not isinstance(other, Point):
            return NotImplemented
        return (self.x, self.y) == (other.x, other.y)

    def __hash__(self):
        return hash((self.x, self.y))


points = {Point(1, 2), Point(1, 2), Point(3, 4)}
print(len(points))             # 2 — дубликаты схлопнулись
visited = {Point(0, 0): "старт"}
print(visited[Point(0, 0)])    # старт
\`\`\`

Правило: \`__hash__\` определяют только для объектов, которые **не меняются** после создания. Если поменять \`x\` у точки, которая уже лежит в множестве, множество потеряет её — она окажется «не в той ячейке».

### Типичные ошибки с __eq__
- **Обращаться к атрибутам \`other\` без проверки типа.** \`p == 5\` упадёт с \`AttributeError: 'int' object has no attribute 'x'\`. Сначала \`isinstance\`, затем сравнение.
- **Возвращать \`False\` вместо \`NotImplemented\`.** Работать будет, но второй операнд лишится шанса сравнить сам.
- **Удивляться \`unhashable type\`.** Определили \`__eq__\` — потеряли хеш. Нужен \`__hash__\` по тем же полям.
- **Печатать вместо возврата.** \`__eq__\` должен вернуть \`True\`/\`False\`, а не вызывать \`print\`.

## __lt__() — сравнение «меньше»
### Метод __lt__
Имя \`__lt__\` — от английского less than, «меньше чем». Запись \`a < b\` превращается в \`a.__lt__(b)\`. Метод возвращает \`True\`, если \`self\` меньше \`other\`:

\`\`\`python
class Student:
    def __init__(self, name, score):
        self.name = name
        self.score = score

    def __lt__(self, other):
        if not isinstance(other, Student):
            return NotImplemented
        return self.score < other.score

    def __repr__(self):
        return f"{self.name}({self.score})"


a = Student("Аня", 90)
b = Student("Боря", 75)
print(a < b)    # False
print(b < a)    # True
print(a > b)    # True — хотя __gt__ мы не писали!
\`\`\`

### Отражённые сравнения
Почему сработало \`a > b\`? Python знает, что \`a > b\` — то же самое, что \`b < a\`. Если у \`a\` нет метода \`__gt__\` (или он вернул \`NotImplemented\`), Python вызывает **отражённый** метод второго операнда: \`b.__lt__(a)\`. Такие пары зеркальны:

\`\`\`text
a < b    a.__lt__(b)   или отражённо   b.__gt__(a)
a > b    a.__gt__(b)   или отражённо   b.__lt__(a)
a <= b   a.__le__(b)   или отражённо   b.__ge__(a)
a >= b   a.__ge__(b)   или отражённо   b.__le__(a)
a == b   a.__eq__(b)   или отражённо   b.__eq__(a)
\`\`\`

А вот \`a <= b\` по одному \`__lt__\` Python **не** выведет: «меньше или равно» — это отдельный метод \`__le__\` (less or equal). Нужны также \`__gt__\` (greater than) и \`__ge__\` (greater or equal), если хотите все шесть операторов.

\`\`\`python
# print(a <= b)   # TypeError: '<=' not supported between instances of 'Student' and 'Student'
\`\`\`

### sorted(), min(), max() используют __lt__
Самое полезное следствие: объекты с \`__lt__\` можно сортировать без параметра \`key\`. \`sorted()\`, \`list.sort()\`, \`min()\` и \`max()\` сравнивают элементы только оператором \`<\`:

\`\`\`python
group = [Student("Аня", 90), Student("Боря", 75), Student("Вера", 82)]
print(sorted(group))                 # [Боря(75), Вера(82), Аня(90)]
print(sorted(group, reverse=True))   # [Аня(90), Вера(82), Боря(75)]
print(min(group))                    # Боря(75)
print(max(group))                    # Аня(90)
\`\`\`

Без \`__lt__\` попытка \`sorted(group)\` закончилась бы \`TypeError: '<' not supported...\`. Параметр \`key=\` по-прежнему работает и имеет приоритет: если нужен другой порядок «на один раз», передайте \`key\`, а \`__lt__\` задаёт **естественный** порядок объектов класса.

### Сравнение по нескольким признакам
Кортежи сравниваются **лексикографически**: сначала первые элементы, при равенстве — вторые и так далее. Поэтому сложный порядок удобно выражать сравнением кортежей:

\`\`\`python
class Version:
    def __init__(self, text):
        self.text = text
        self.parts = tuple(map(int, text.split(".")))

    def __eq__(self, other):
        if not isinstance(other, Version):
            return NotImplemented
        return self.parts == other.parts

    def __lt__(self, other):
        if not isinstance(other, Version):
            return NotImplemented
        return self.parts < other.parts

    def __repr__(self):
        return self.text


print(Version("1.10") < Version("1.9"))   # False — 10 > 9 как числа
print("1.10" < "1.9")                      # True — а строки сравниваются посимвольно!
print(sorted([Version("2.0"), Version("1.10"), Version("1.9")]))  # [1.9, 1.10, 2.0]
\`\`\`

Если нужен порядок «по убыванию баллов, а при равенстве — по имени», можно сравнивать кортежи \`(-self.score, self.name)\` и \`(-other.score, other.name)\`: минус переворачивает порядок чисел.

### functools.total_ordering: все сравнения из двух
Писать шесть методов сравнения утомительно. Модуль \`functools\` (стандартный модуль с инструментами для функций и классов) содержит декоратор класса \`total_ordering\`. Определите \`__eq__\` и **один** из методов \`__lt__\`, \`__le__\`, \`__gt__\`, \`__ge__\` — остальные декоратор допишет сам:

\`\`\`python
from functools import total_ordering


@total_ordering
class Weight:
    def __init__(self, kg):
        self.kg = kg

    def __eq__(self, other):
        if not isinstance(other, Weight):
            return NotImplemented
        return self.kg == other.kg

    def __lt__(self, other):
        if not isinstance(other, Weight):
            return NotImplemented
        return self.kg < other.kg


a, b = Weight(5), Weight(7)
print(a <= b, a >= b, a > b)   # True False False
print(Weight(5) <= Weight(5))  # True
\`\`\`

Декоратор здесь применяется к **классу**, а не к функции — это та же запись \`@имя\`, просто \`total_ordering\` получает класс, добавляет в него методы и возвращает его.

### Типичные ошибки с __lt__
- **Ожидать, что заработает \`<=\`.** Из одного \`__lt__\` получаются \`<\` и \`>\`, но не \`<=\` и \`>=\`. Используйте \`total_ordering\`.
- **Несогласованные \`__eq__\` и \`__lt__\`.** Если \`a < b\` и \`a == b\` одновременно \`True\` — сортировка и поиск будут вести себя странно.
- **Сравнивать строки вместо чисел.** \`"10" < "9"\` — \`True\`. Перед сравнением превращайте числа в \`int\`.

## __add__() — арифметика объектов
### Метод __add__
Запись \`a + b\` превращается в \`a.__add__(b)\`. Метод должен **вернуть новый объект** — результат сложения — и не менять ни \`self\`, ни \`other\`. Именно так работают числа и строки: \`x + y\` не портит \`x\`.

\`\`\`python
class Vector:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __add__(self, other):
        if not isinstance(other, Vector):
            return NotImplemented
        return Vector(self.x + other.x, self.y + other.y)

    def __repr__(self):
        return f"Vector({self.x}, {self.y})"


v1 = Vector(1, 2)
v2 = Vector(10, 20)
v3 = v1 + v2
print(v3)            # Vector(11, 22)
print(v1)            # Vector(1, 2) — исходный не изменился
print(v1 + v2 + v3)  # Vector(22, 44) — цепочка: (v1 + v2) + v3
\`\`\`

Если \`__add__\` вернёт \`NotImplemented\`, Python попробует правую версию у второго операнда (о ней ниже), а если и она не поможет — выбросит \`TypeError: unsupported operand type(s) for +\`.

### Другие арифметические операторы
Каждому оператору соответствует свой метод. Устроены они одинаково — получают второй операнд и возвращают новый объект:

\`\`\`text
a + b     __add__        a // b    __floordiv__
a - b     __sub__        a % b     __mod__
a * b     __mul__        a ** b    __pow__
a / b     __truediv__    -a        __neg__ (один операнд)
abs(a)    __abs__        +a        __pos__
\`\`\`

Второй операнд не обязан быть того же класса. Например, вектор можно умножать на число:

\`\`\`python
class Vector:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __add__(self, other):
        if not isinstance(other, Vector):
            return NotImplemented
        return Vector(self.x + other.x, self.y + other.y)

    def __sub__(self, other):
        if not isinstance(other, Vector):
            return NotImplemented
        return Vector(self.x - other.x, self.y - other.y)

    def __mul__(self, k):
        if not isinstance(k, (int, float)):
            return NotImplemented
        return Vector(self.x * k, self.y * k)

    def __rmul__(self, k):
        return self.__mul__(k)

    def __neg__(self):
        return Vector(-self.x, -self.y)

    def __repr__(self):
        return f"Vector({self.x}, {self.y})"


v = Vector(3, 4)
print(v - Vector(1, 1))   # Vector(2, 3)
print(v * 2)              # Vector(6, 8)
print(3 * v)              # Vector(9, 12) — сработал __rmul__
print(-v)                 # Vector(-3, -4)
\`\`\`

\`isinstance(k, (int, float))\` — проверка сразу на несколько типов: вторым аргументом передаётся кортеж классов.

### Правые методы: __radd__, __rmul__
Почему \`3 * v\` потребовал отдельного метода? Python сначала вызывает \`(3).__mul__(v)\` — метод **левого** операнда, целого числа. Число ничего не знает о векторах и возвращает \`NotImplemented\`. Тогда Python пробует **правый** (reflected) метод второго операнда: \`v.__rmul__(3)\`. Буква \`r\` означает right — «объект стоит справа».

Самый важный правый метод — \`__radd__\`. Без него не работает встроенная \`sum()\`: она начинает с числа \`0\` и прибавляет элементы по одному, то есть первым делом вычисляет \`0 + первый_элемент\`:

\`\`\`python
class Money:
    def __init__(self, amount):
        self.amount = amount

    def __add__(self, other):
        if isinstance(other, Money):
            return Money(self.amount + other.amount)
        if other == 0:
            return Money(self.amount)
        return NotImplemented

    def __radd__(self, other):
        return self.__add__(other)

    def __repr__(self):
        return f"Money({self.amount})"


wallet = [Money(100), Money(250), Money(50)]
print(sum(wallet))    # Money(400)
\`\`\`

Шаг за шагом: \`0 + Money(100)\` → у \`int\` не получилось → \`Money(100).__radd__(0)\` → \`Money(100)\`; дальше \`Money(100) + Money(250)\` работает через обычный \`__add__\`. Другой путь — передать начальное значение: \`sum(wallet, Money(0))\`, тогда \`__radd__\` не нужен.

### Операторы «на месте»: __iadd__
Запись \`a += b\` Python сначала пытается выполнить методом \`__iadd__\` (in-place add, «сложение на месте»). Если его нет, \`a += b\` превращается в \`a = a + b\` через \`__add__\`. Для неизменяемых объектов (как наш \`Vector\`) это правильное поведение: создаётся новый объект, имя перепривязывается.

Если же объект изменяемый — корзина, журнал, список задач, — \`__iadd__\` может изменить сам объект и **обязательно вернуть \`self\`**:

\`\`\`python
class Cart:
    def __init__(self):
        self.items = []

    def __iadd__(self, item):
        self.items.append(item)
        return self


cart = Cart()
same = cart
cart += "хлеб"
cart += "молоко"
print(cart.items)      # ['хлеб', 'молоко']
print(cart is same)    # True — объект тот же
\`\`\`

Если забыть \`return self\`, после \`cart += "хлеб"\` в переменной \`cart\` окажется \`None\`: Python присваивает имени то, что вернул \`__iadd__\`.

### Типичные ошибки с арифметикой
- **Менять \`self\` внутри \`__add__\`.** \`self.x += other.x; return self\` — испортит левый операнд: после \`c = a + b\` изменится и \`a\`. Создавайте новый объект.
- **Забыть \`__radd__\`** и удивляться, что \`sum()\` падает с \`unsupported operand type(s) for +: 'int' and 'Money'\`.
- **Выбрасывать \`TypeError\` вручную** вместо \`return NotImplemented\`: так вы лишаете второй операнд возможности обработать операцию.
- **Перегружать операторы «не по смыслу».** \`a + b\` у банковских счетов, которое переводит деньги с одного на другой, удивит любого читателя. Используйте операторы только там, где их смысл очевиден: векторы, деньги, дроби, время, матрицы.

## Собираем всё вместе
Класс «отрезок времени» объединяет всё, что было в уроке: сравнение, сортировку, сложение, \`sum()\` и вызов:

\`\`\`python
from functools import total_ordering


@total_ordering
class Duration:
    def __init__(self, minutes):
        self.minutes = minutes

    def __eq__(self, other):
        if not isinstance(other, Duration):
            return NotImplemented
        return self.minutes == other.minutes

    def __lt__(self, other):
        if not isinstance(other, Duration):
            return NotImplemented
        return self.minutes < other.minutes

    def __add__(self, other):
        if isinstance(other, Duration):
            return Duration(self.minutes + other.minutes)
        if other == 0:
            return self
        return NotImplemented

    def __radd__(self, other):
        return self.__add__(other)

    def __call__(self, unit="мин"):
        if unit == "ч":
            return self.minutes / 60
        return self.minutes

    def __repr__(self):
        return f"{self.minutes // 60}:{self.minutes % 60:02d}"


lessons = [Duration(90), Duration(45), Duration(120)]
print(sorted(lessons))           # [0:45, 1:30, 2:00]
total = sum(lessons)
print(total)                     # 4:15
print(total("ч"))                # 4.25
print(max(lessons) >= Duration(120))   # True
\`\`\`

## Итоги
- \`__call__(self, ...)\` делает экземпляр вызываемым: \`obj(...)\`. Это «функция с состоянием»; такие объекты передают в \`map\`, \`filter\`, \`key=\` и используют как декораторы-классы. Проверка — \`callable(obj)\`.
- \`__eq__(self, other)\` задаёт \`==\` (и автоматически \`!=\`), а с ним \`in\`, \`index\`, \`count\`, \`remove\` у списков. Для чужих типов возвращайте \`NotImplemented\`. Определив \`__eq__\`, добавьте \`__hash__\`, если объекты нужны в множествах и ключах словаря.
- \`__lt__(self, other)\` задаёт \`<\`, отражённо даёт \`>\` и включает \`sorted()\`, \`min()\`, \`max()\`. Остальные сравнения — \`__le__\`, \`__gt__\`, \`__ge__\` или декоратор \`functools.total_ordering\`.
- \`__add__(self, other)\` задаёт \`+\` и возвращает **новый** объект; похожие методы — \`__sub__\`, \`__mul__\`, \`__truediv__\`, \`__neg__\`. Правые версии (\`__radd__\`, \`__rmul__\`) срабатывают, когда объект стоит справа, — \`__radd__\` нужен для \`sum()\`. \`__iadd__\` задаёт \`+=\` и должен вернуть \`self\`.

> В следующем уроке разберём ещё одну пару магических методов — \`__enter__\` и \`__exit__\`, которые позволяют использовать ваш объект в конструкции \`with\`.`,
    tasks: [
  {
    "q": "Создайте класс Multiplier: при создании он получает множитель k, а его экземпляр можно вызывать как функцию — вызов m(x) возвращает x * k (метод __call__). Создайте объект и примените его к каждому числу.\n\nВходные данные:\nДве строки: в первой — целое число k (от -100 до 100), во второй — целые числа через пробел (хотя бы одно, каждое от -1000 до 1000).\n\nВыходные данные:\nДве строки:\n1) результаты m(x) для каждого числа по порядку, через пробел;\n2) результат callable(m) — True или False.",
    "lang": "python",
    "solution": "class Multiplier:\n    def __init__(self, k):\n        self.k = k\n\n    def __call__(self, x):\n        return x * self.k\n\n\nm = Multiplier(int(input()))\nresult = []\nfor part in input().split():\n    result.append(str(m(int(part))))\nprint(\" \".join(result))\nprint(callable(m))",
    "method": "Multiplier(k) — вызов класса, он создаёт объект. m(x) — вызов объекта, Python выполняет m.__call__(x). Раз у класса есть __call__, функция callable() возвращает True.",
    "tests": [
      {
        "input": "3\n1 2 3",
        "expected": "3 6 9\nTrue"
      },
      {
        "input": "-2\n5 0 -7 10",
        "expected": "-10 0 14 -20\nTrue"
      },
      {
        "input": "0\n9",
        "expected": "0\nTrue"
      }
    ]
  },
  {
    "q": "Создайте класс RunningTotal — «накопитель». Каждый вызов total(x) прибавляет x к внутренней сумме, запоминает x в истории и возвращает текущую сумму. Метод reset() обнуляет сумму и историю. Выполните команды.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). Далее n строк-команд:\nadd x — вызвать total(x) и вывести то, что он вернул (x — целое число от -1000 до 1000);\nreset — вызвать total.reset() и ничего не выводить;\nhistory — вывести историю чисел через пробел или слово пусто, если история пуста.\n\nВыходные данные:\nПо одной строке для каждой команды add и history.",
    "lang": "python",
    "solution": "class RunningTotal:\n    def __init__(self):\n        self.reset()\n\n    def reset(self):\n        self.total = 0\n        self.history = []\n\n    def __call__(self, x):\n        self.total += x\n        self.history.append(x)\n        return self.total\n\n\ntotal = RunningTotal()\nfor _ in range(int(input())):\n    parts = input().split()\n    if parts[0] == \"add\":\n        print(total(int(parts[1])))\n    elif parts[0] == \"reset\":\n        total.reset()\n    else:\n        if total.history:\n            print(\" \".join(map(str, total.history)))\n        else:\n            print(\"пусто\")",
    "method": "Объект с __call__ — это «функция с памятью»: сумма и история лежат в атрибутах, поэтому их легко прочитать и сбросить отдельным методом. __init__ может просто вызвать reset(), чтобы не повторять код.",
    "tests": [
      {
        "input": "5\nadd 5\nadd 10\nhistory\nreset\nhistory",
        "expected": "5\n15\n5 10\nпусто"
      },
      {
        "input": "4\nadd -3\nadd 3\nadd 7\nhistory",
        "expected": "-3\n0\n7\n-3 3 7"
      },
      {
        "input": "6\nadd 100\nreset\nadd 1\nadd 2\nhistory\nadd -10",
        "expected": "100\n1\n3\n1 2\n-7"
      }
    ]
  },
  {
    "q": "Создайте класс Point с координатами x и y и методом __eq__: точки равны, если совпадают обе координаты. Если второй операнд — не Point, метод возвращает NotImplemented. Для каждой пары точек выведите результат сравнения, а в конце — сравнение первой точки с числом 0.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк, в каждой — четыре целых числа x1 y1 x2 y2 через пробел (от -100 до 100): координаты двух точек.\n\nВыходные данные:\nn строк: для каждой пары — результат p1 == p2 и через пробел результат p1 != p2. Последняя строка — результат сравнения первой точки первой пары с числом 0 (через ==).",
    "lang": "python",
    "solution": "class Point:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\n    def __eq__(self, other):\n        if not isinstance(other, Point):\n            return NotImplemented\n        return self.x == other.x and self.y == other.y\n\n\nfirst = None\nfor _ in range(int(input())):\n    x1, y1, x2, y2 = map(int, input().split())\n    p1 = Point(x1, y1)\n    p2 = Point(x2, y2)\n    if first is None:\n        first = p1\n    print(p1 == p2, p1 != p2)\nprint(first == 0)",
    "method": "a == b вызывает a.__eq__(b). Оператор != Python получает сам, переворачивая результат __eq__. Для числа метод возвращает NotImplemented, число тоже «не умеет» сравниваться с точкой, и Python отвечает False, не обращаясь к атрибутам x и y у числа.",
    "tests": [
      {
        "input": "2\n1 2 1 2\n0 0 0 1",
        "expected": "True False\nFalse True\nFalse"
      },
      {
        "input": "1\n-5 3 3 -5",
        "expected": "False True\nFalse"
      },
      {
        "input": "3\n7 7 7 7\n1 1 1 1\n2 3 2 3",
        "expected": "True False\nTrue False\nTrue False\nFalse"
      }
    ]
  },
  {
    "q": "Создайте класс Fraction (дробь) с числителем и знаменателем (знаменатель положительный). Дроби равны, если a/b и c/d задают одно число: a*d == c*b (метод __eq__). Чтобы дроби можно было класть в множество, определите __hash__: сократите дробь на наибольший общий делитель и верните хеш кортежа (числитель, знаменатель). Наибольший общий делитель вычисляет функция gcd из модуля math: from math import gcd; gcd(6, 4) == 2.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). Далее n строк, в каждой — дробь в виде a/b (a — целое число от -100 до 100, b — целое число от 1 до 100).\n\nВыходные данные:\nДве строки:\n1) Равна первой: и через пробел количество дробей списка (включая первую), равных первой дроби;\n2) Разных: и через пробел количество различных чисел среди дробей (размер множества).",
    "lang": "python",
    "solution": "from math import gcd\n\n\nclass Fraction:\n    def __init__(self, num, den):\n        self.num = num\n        self.den = den\n\n    def __eq__(self, other):\n        if not isinstance(other, Fraction):\n            return NotImplemented\n        return self.num * other.den == other.num * self.den\n\n    def __hash__(self):\n        g = gcd(self.num, self.den)\n        return hash((self.num // g, self.den // g))\n\n\nfractions = []\nfor _ in range(int(input())):\n    a, b = input().split(\"/\")\n    fractions.append(Fraction(int(a), int(b)))\nprint(\"Равна первой:\", fractions.count(fractions[0]))\nprint(\"Разных:\", len(set(fractions)))",
    "method": "count() у списка сравнивает элементы через ==, поэтому использует ваш __eq__. Множество сначала смотрит на хеш, а потом на ==, поэтому у равных дробей (1/2 и 2/4) хеш обязан совпадать — для этого дробь сокращаем перед хешированием. gcd(0, b) равен b, так что ноль превращается в 0/1.",
    "tests": [
      {
        "input": "4\n1/2\n2/4\n3/4\n5/10",
        "expected": "Равна первой: 3\nРазных: 2"
      },
      {
        "input": "3\n0/1\n0/5\n-2/4",
        "expected": "Равна первой: 2\nРазных: 2"
      },
      {
        "input": "5\n2/3\n4/6\n6/9\n1/3\n-1/3",
        "expected": "Равна первой: 3\nРазных: 3"
      }
    ]
  },
  {
    "q": "Создайте класс Student с именем и баллом. Определите __lt__ так, чтобы студент считался «меньше», если у него БОЛЬШЕ балл, а при равных баллах — если его имя раньше по алфавиту (тогда sorted() выстроит рейтинг от лучшего). Определите __repr__ вида имя:балл. Отсортируйте студентов без параметра key и найдите лучшего через min().\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 15). Далее n строк: имя (одно слово) и балл (целое число от 0 до 100) через пробел.\n\nВыходные данные:\nДве строки:\n1) список студентов после sorted(), напечатанный через print;\n2) Лучший: и через пробел результат min() для списка.",
    "lang": "python",
    "solution": "class Student:\n    def __init__(self, name, score):\n        self.name = name\n        self.score = score\n\n    def __lt__(self, other):\n        if not isinstance(other, Student):\n            return NotImplemented\n        return (-self.score, self.name) < (-other.score, other.name)\n\n    def __repr__(self):\n        return f\"{self.name}:{self.score}\"\n\n\ngroup = []\nfor _ in range(int(input())):\n    name, score = input().split()\n    group.append(Student(name, int(score)))\nprint(sorted(group))\nprint(\"Лучший:\", min(group))",
    "method": "sorted() и min() сравнивают элементы только оператором <, то есть вызывают __lt__. Кортежи сравниваются по очереди: сначала -балл (минус переворачивает порядок, больший балл идёт раньше), при равенстве — имя по алфавиту.",
    "tests": [
      {
        "input": "3\nАня 90\nБоря 75\nВера 90",
        "expected": "[Аня:90, Вера:90, Боря:75]\nЛучший: Аня:90"
      },
      {
        "input": "1\nОля 50",
        "expected": "[Оля:50]\nЛучший: Оля:50"
      },
      {
        "input": "4\nd 10\nc 20\nb 20\na 5",
        "expected": "[b:20, c:20, d:10, a:5]\nЛучший: b:20"
      }
    ]
  },
  {
    "q": "Создайте класс Version для номеров версий вида 1.10.2. Храните части как кортеж целых чисел; определите __eq__ и __lt__ через сравнение кортежей и примените декоратор total_ordering из модуля functools, чтобы заработали <=, > и >=. Для каждой пары версий выведите результаты сравнений.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк: две версии через пробел. Версия — от 1 до 4 неотрицательных целых чисел через точку.\n\nВыходные данные:\nn строк, в каждой через пробел результаты a < b, a <= b, a == b, a >= b, a > b.",
    "lang": "python",
    "solution": "from functools import total_ordering\n\n\n@total_ordering\nclass Version:\n    def __init__(self, text):\n        self.parts = tuple(map(int, text.split(\".\")))\n\n    def __eq__(self, other):\n        if not isinstance(other, Version):\n            return NotImplemented\n        return self.parts == other.parts\n\n    def __lt__(self, other):\n        if not isinstance(other, Version):\n            return NotImplemented\n        return self.parts < other.parts\n\n\nfor _ in range(int(input())):\n    s1, s2 = input().split()\n    a, b = Version(s1), Version(s2)\n    print(a < b, a <= b, a == b, a >= b, a > b)",
    "method": "Части версии превращаем в числа: как строки 10 < 9, а как числа — нет. total_ordering по __eq__ и __lt__ дописывает __le__, __gt__ и __ge__. Кортеж (1, 2) меньше (1, 2, 0), поэтому версии 1.2 и 1.2.0 разные — так устроено сравнение кортежей.",
    "tests": [
      {
        "input": "2\n1.10 1.9\n2.0 2.0",
        "expected": "False False False True True\nFalse True True True False"
      },
      {
        "input": "1\n0.9.1 1.0",
        "expected": "True True False False False"
      },
      {
        "input": "3\n1.2 1.2.0\n3 3\n10.0.1 10.0.0",
        "expected": "True True False False False\nFalse True True True False\nFalse False False True True"
      }
    ]
  },
  {
    "q": "Создайте класс Vector с координатами x и y. Определите:\n__add__ и __sub__ — сложение и вычитание векторов;\n__mul__ — умножение вектора на целое число, и __rmul__, чтобы работало число * вектор;\n__neg__ — вектор с противоположными координатами;\n__repr__ вида (x, y).\nВычислите выражения для двух векторов и числа.\n\nВходные данные:\nТри строки: в первой — два целых числа (координаты вектора a), во второй — два целых числа (вектор b), в третьей — целое число k. Все числа от -100 до 100.\n\nВыходные данные:\nПять строк: значения a + b, a - b, a * k, k * b и -a.",
    "lang": "python",
    "solution": "class Vector:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\n    def __add__(self, other):\n        if not isinstance(other, Vector):\n            return NotImplemented\n        return Vector(self.x + other.x, self.y + other.y)\n\n    def __sub__(self, other):\n        if not isinstance(other, Vector):\n            return NotImplemented\n        return Vector(self.x - other.x, self.y - other.y)\n\n    def __mul__(self, k):\n        if not isinstance(k, int):\n            return NotImplemented\n        return Vector(self.x * k, self.y * k)\n\n    def __rmul__(self, k):\n        return self.__mul__(k)\n\n    def __neg__(self):\n        return Vector(-self.x, -self.y)\n\n    def __repr__(self):\n        return f\"({self.x}, {self.y})\"\n\n\na = Vector(*map(int, input().split()))\nb = Vector(*map(int, input().split()))\nk = int(input())\nprint(a + b)\nprint(a - b)\nprint(a * k)\nprint(k * b)\nprint(-a)",
    "method": "Каждый оператор возвращает новый вектор и не меняет исходные. Для k * b Python сначала спрашивает int.__mul__, получает NotImplemented и вызывает правый метод b.__rmul__(k). Унарный минус -a вызывает a.__neg__().",
    "tests": [
      {
        "input": "1 2\n3 4\n2",
        "expected": "(4, 6)\n(-2, -2)\n(2, 4)\n(6, 8)\n(-1, -2)"
      },
      {
        "input": "0 0\n-5 5\n-1",
        "expected": "(-5, 5)\n(5, -5)\n(0, 0)\n(5, -5)\n(0, 0)"
      },
      {
        "input": "10 -3\n2 7\n0",
        "expected": "(12, 4)\n(8, -10)\n(0, 0)\n(0, 0)\n(-10, 3)"
      }
    ]
  },
  {
    "q": "Создайте класс Money — сумму в одной валюте: целое число копеек amount и код валюты. Метод __add__ складывает суммы одной валюты; если валюты разные, он выбрасывает ValueError с текстом разные валюты. Метод __radd__ позволяет использовать sum(): прибавление числа 0 возвращает сумму без изменений. __repr__ возвращает строку вида 12.05 RUB (рубли, точка, ровно две цифры копеек). Посчитайте итог каждой группы платежей через sum().\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10) — количество групп. Далее n строк: в каждой — платежи через пробел, каждый в виде копейки:ВАЛЮТА (копейки — целое число от 0 до 1000000, валюта — три заглавные латинские буквы).\n\nВыходные данные:\nn строк: итог группы или Ошибка: разные валюты.",
    "lang": "python",
    "solution": "class Money:\n    def __init__(self, amount, currency):\n        self.amount = amount\n        self.currency = currency\n\n    def __add__(self, other):\n        if isinstance(other, Money):\n            if other.currency != self.currency:\n                raise ValueError(\"разные валюты\")\n            return Money(self.amount + other.amount, self.currency)\n        if other == 0:\n            return self\n        return NotImplemented\n\n    def __radd__(self, other):\n        return self.__add__(other)\n\n    def __repr__(self):\n        return f\"{self.amount // 100}.{self.amount % 100:02d} {self.currency}\"\n\n\nfor _ in range(int(input())):\n    payments = []\n    for item in input().split():\n        amount, currency = item.split(\":\")\n        payments.append(Money(int(amount), currency))\n    try:\n        print(sum(payments))\n    except ValueError as e:\n        print(\"Ошибка:\", e)",
    "method": "sum() начинает с 0, поэтому первым шагом считает 0 + Money: int не умеет складываться с Money, и Python вызывает Money.__radd__(0). Дальше работает обычный __add__. Хранить деньги в целых копейках надёжнее, чем в дробных рублях: нет ошибок округления.",
    "tests": [
      {
        "input": "2\n1050:RUB 2000:RUB 5:RUB\n100:USD 1:EUR",
        "expected": "30.55 RUB\nОшибка: разные валюты"
      },
      {
        "input": "1\n99:EUR",
        "expected": "0.99 EUR"
      },
      {
        "input": "3\n0:RUB\n150:USD 150:USD\n1:RUB 2:RUB 3:USD",
        "expected": "0.00 RUB\n3.00 USD\nОшибка: разные валюты"
      }
    ]
  },
  {
    "q": "Создайте класс Polynomial — многочлен, заданный списком коэффициентов от младшей степени к старшей ([1, 0, 2] означает 1 + 0·x + 2·x²). Определите:\n__add__ — сумма многочленов (коэффициенты при одинаковых степенях складываются; более короткий список дополняется нулями);\n__call__ — значение многочлена в точке: p(x);\n__eq__ — многочлены равны, если равны их списки коэффициентов после удаления нулевых старших коэффициентов.\n\nВходные данные:\nТри строки: в первой и второй — коэффициенты многочленов p и q (целые числа от -50 до 50 через пробел, хотя бы одно), в третьей — целое число x (от -10 до 10).\n\nВыходные данные:\nЧетыре строки:\n1) коэффициенты p + q через пробел (без удаления нулей, длина — как у более длинного);\n2) значение p(x);\n3) значение (p + q)(x);\n4) результат p == q.",
    "lang": "python",
    "solution": "class Polynomial:\n    def __init__(self, coeffs):\n        self.coeffs = coeffs\n\n    def _trimmed(self):\n        c = list(self.coeffs)\n        while len(c) > 1 and c[-1] == 0:\n            c.pop()\n        return c\n\n    def __add__(self, other):\n        if not isinstance(other, Polynomial):\n            return NotImplemented\n        n = max(len(self.coeffs), len(other.coeffs))\n        a = self.coeffs + [0] * (n - len(self.coeffs))\n        b = other.coeffs + [0] * (n - len(other.coeffs))\n        result = []\n        for i in range(n):\n            result.append(a[i] + b[i])\n        return Polynomial(result)\n\n    def __call__(self, x):\n        total = 0\n        for power, c in enumerate(self.coeffs):\n            total += c * x ** power\n        return total\n\n    def __eq__(self, other):\n        if not isinstance(other, Polynomial):\n            return NotImplemented\n        return self._trimmed() == other._trimmed()\n\n\np = Polynomial(list(map(int, input().split())))\nq = Polynomial(list(map(int, input().split())))\nx = int(input())\ns = p + q\nprint(\" \".join(map(str, s.coeffs)))\nprint(p(x))\nprint(s(x))\nprint(p == q)",
    "method": "Один класс сочетает три магических метода: + создаёт новый многочлен, вызов p(x) считает значение, == сравнивает «по смыслу». Нули в старших степенях не меняют многочлен, поэтому перед сравнением их отбрасываем; список копируем, чтобы не испортить исходные коэффициенты.",
    "tests": [
      {
        "input": "1 0 2\n3 4\n2",
        "expected": "4 4 2\n9\n20\nFalse"
      },
      {
        "input": "1 2 0\n1 2\n-1",
        "expected": "2 4 0\n-1\n-2\nTrue"
      },
      {
        "input": "5\n-5 0 1\n3",
        "expected": "0 0 1\n5\n9\nFalse"
      }
    ]
  },
  {
    "q": "Создайте класс Duration — отрезок времени в минутах. Определите __eq__ и __lt__ (с декоратором total_ordering), __add__ и __radd__ (для sum()), __call__(unit) — вызов d(\"ч\") возвращает число часов, округлённое до 2 знаков через round, а d(\"мин\") — число минут; и __repr__ вида ч:мм (часы без ведущего нуля, минуты — две цифры). Обработайте список занятий.\n\nВходные данные:\nВ первой строке — длительности занятий через пробел (целые числа минут от 1 до 600, хотя бы одна). Во второй строке — целое число limit (минуты, от 1 до 3000).\n\nВыходные данные:\nПять строк:\n1) длительности в порядке возрастания (sorted) через пробел в формате ч:мм;\n2) Самое длинное: и через пробел max() списка;\n3) Всего: и через пробел сумма (sum) в формате ч:мм;\n4) Часов: и через пробел результат вызова суммы с аргументом \"ч\";\n5) Укладываемся или Перебор — сравните сумму с Duration(limit) оператором <=.",
    "lang": "python",
    "solution": "from functools import total_ordering\n\n\n@total_ordering\nclass Duration:\n    def __init__(self, minutes):\n        self.minutes = minutes\n\n    def __eq__(self, other):\n        if not isinstance(other, Duration):\n            return NotImplemented\n        return self.minutes == other.minutes\n\n    def __lt__(self, other):\n        if not isinstance(other, Duration):\n            return NotImplemented\n        return self.minutes < other.minutes\n\n    def __add__(self, other):\n        if isinstance(other, Duration):\n            return Duration(self.minutes + other.minutes)\n        if other == 0:\n            return self\n        return NotImplemented\n\n    def __radd__(self, other):\n        return self.__add__(other)\n\n    def __call__(self, unit=\"мин\"):\n        if unit == \"ч\":\n            return round(self.minutes / 60, 2)\n        return self.minutes\n\n    def __repr__(self):\n        return f\"{self.minutes // 60}:{self.minutes % 60:02d}\"\n\n\nitems = []\nfor part in input().split():\n    items.append(Duration(int(part)))\nlimit = Duration(int(input()))\ntotal = sum(items)\nprint(\" \".join(map(repr, sorted(items))))\nprint(\"Самое длинное:\", max(items))\nprint(\"Всего:\", total)\nprint(\"Часов:\", total(\"ч\"))\nprint(\"Укладываемся\" if total <= limit else \"Перебор\")",
    "method": "sorted() и max() работают через __lt__, sum() — через __radd__ и __add__, оператор <= дописал total_ordering, а вызов total(\"ч\") идёт в __call__. map(repr, ...) превращает каждый объект в строку его __repr__ для join.",
    "tests": [
      {
        "input": "90 45 120\n300",
        "expected": "0:45 1:30 2:00\nСамое длинное: 2:00\nВсего: 4:15\nЧасов: 4.25\nУкладываемся"
      },
      {
        "input": "30\n29",
        "expected": "0:30\nСамое длинное: 0:30\nВсего: 0:30\nЧасов: 0.5\nПеребор"
      },
      {
        "input": "600 15 15 59\n689",
        "expected": "0:15 0:15 0:59 10:00\nСамое длинное: 10:00\nВсего: 11:29\nЧасов: 11.48\nУкладываемся"
      }
    ]
  }
],
    quiz: [
  {
    "q": "Что делает метод __call__?",
    "o": [
      "Вызывается при создании объекта вместо __init__",
      "Позволяет вызывать экземпляр класса как функцию: obj(...)",
      "Вызывает все методы объекта по очереди",
      "Делает класс невызываемым"
    ],
    "a": 1,
    "e": "obj(аргументы) превращается в вызов type(obj).__call__(obj, аргументы). Создание объекта — это вызов класса и __init__."
  },
  {
    "q": "Что выведет код?\n\nclass Add:\n    def __init__(self, n):\n        self.n = n\n    def __call__(self, x):\n        return x + self.n\n\nprint(Add(5)(10))",
    "o": [
      "5",
      "10",
      "15",
      "TypeError"
    ],
    "a": 2,
    "e": "Add(5) создаёт объект с n = 5, а вызов этого объекта с аргументом 10 вызывает __call__ и возвращает 10 + 5."
  },
  {
    "q": "Какой результат даст p1 == p2 для двух разных объектов класса без __eq__, у которых одинаковые атрибуты?",
    "o": [
      "False — по умолчанию == сравнивает идентичность объектов",
      "True — атрибуты равны",
      "TypeError",
      "None"
    ],
    "a": 0,
    "e": "Без __eq__ объект равен только самому себе: == для объектов вашего класса по умолчанию работает как is."
  },
  {
    "q": "Что должен вернуть __eq__, если второй операнд другого, незнакомого типа?",
    "o": [
      "Выбросить TypeError",
      "NotImplementedError",
      "None",
      "NotImplemented"
    ],
    "a": 3,
    "e": "NotImplemented говорит Python «не умею», и тот спрашивает второй операнд. NotImplementedError — это исключение, его здесь не используют."
  },
  {
    "q": "Класс определил __eq__, но не __hash__. Что случится при попытке положить его объект в множество?",
    "o": [
      "Объект добавится, хеш возьмётся по идентичности",
      "TypeError: unhashable type",
      "Множество сравнит объекты через __eq__ без хеша",
      "Ничего не произойдёт, set останется пустым"
    ],
    "a": 1,
    "e": "Определив __eq__, класс теряет хеш по умолчанию (__hash__ становится None). Чтобы класть объекты в set или ключи dict, нужен свой __hash__ по тем же полям."
  },
  {
    "q": "У класса определён только __lt__. Какие сравнения заработают?",
    "o": [
      "Только <",
      "Все шесть",
      "< и > (через отражение), но не <= и >=",
      "<, <=, ==, но не >"
    ],
    "a": 2,
    "e": "a > b Python выполнит как b < a — это отражённый вызов. Для <= и >= нужны __le__ и __ge__ или декоратор total_ordering."
  },
  {
    "q": "Какой магический метод нужен, чтобы sorted(список_объектов) работал без параметра key?",
    "o": [
      "__lt__",
      "__len__",
      "__eq__",
      "__iter__"
    ],
    "a": 0,
    "e": "sorted(), list.sort(), min() и max() сравнивают элементы только оператором <, то есть методом __lt__."
  },
  {
    "q": "Что делает декоратор functools.total_ordering?",
    "o": [
      "Сортирует атрибуты класса по алфавиту",
      "Запрещает сравнивать объекты разных классов",
      "Делает объекты класса хешируемыми",
      "Дописывает недостающие методы сравнения по __eq__ и одному из __lt__/__le__/__gt__/__ge__"
    ],
    "a": 3,
    "e": "Достаточно __eq__ и одного метода порядка — остальные сравнения декоратор выведет сам."
  },
  {
    "q": "Почему без __radd__ вызов sum([Money(1), Money(2)]) падает с TypeError?",
    "o": [
      "sum() работает только с числами и никогда не вызывает магические методы",
      "sum() начинает с 0, и выражение 0 + Money(1) требует правого метода Money.__radd__",
      "sum() вызывает __iadd__, а не __add__",
      "У Money нет __len__"
    ],
    "a": 1,
    "e": "Первый шаг sum() — 0 + первый элемент. int.__add__ возвращает NotImplemented, и Python вызывает правый метод элемента — __radd__. Можно также передать начальное значение: sum(список, Money(0))."
  },
  {
    "q": "Что не так с таким методом?\n\ndef __add__(self, other):\n    self.x += other.x\n    return self",
    "o": [
      "Всё правильно",
      "Он должен возвращать NotImplemented",
      "Он меняет левый операнд: после c = a + b изменится и a",
      "__add__ не может обращаться к other.x"
    ],
    "a": 2,
    "e": "Оператор + должен возвращать новый объект и не трогать операнды. Изменение «на месте» — задача __iadd__ (оператор +=), который возвращает self."
  }
]
  },
  {
    id: "pya-7-4",
    body: `## Конструкция with и ваши классы
С конструкцией \`with\` вы познакомились ещё в первом курсе, когда работали с файлами:

\`\`\`text
with open("data.txt", encoding="utf-8") as f:
    text = f.read()
# здесь файл уже закрыт — даже если внутри блока случилась ошибка
\`\`\`

Главное достоинство \`with\`: файл **гарантированно** закрывается, когда блок заканчивается, — неважно, дошёл ли код до конца, сработал ли \`return\` или вылетело исключение. Без \`with\` пришлось бы писать \`try/finally\` и не забывать \`f.close()\`.

Файлы — не единственное, что нужно «открыть и обязательно закрыть». Похожие пары действий встречаются постоянно:

- подключиться к базе данных — отключиться;
- начать транзакцию — подтвердить её или откатить при ошибке;
- захватить блокировку — освободить её;
- временно поменять настройку — вернуть старое значение;
- напечатать открывающий тег — напечатать закрывающий;
- запустить секундомер — остановить и вывести время.

Объект, который умеет работать в \`with\`, называется **контекстным менеджером**. Как и всё остальное в этом блоке, умение работать с \`with\` даётся двумя магическими методами:

\`\`\`text
with obj as x:      ->   x = obj.__enter__()
    тело блока           ...тело блока...
                    ->   obj.__exit__(тип_ошибки, ошибка, трассировка)
\`\`\`

Определите в своём классе \`__enter__()\` и \`__exit__()\` — и его объекты можно использовать в \`with\` точно так же, как файлы. В этом уроке мы разберём оба метода на практике. Формальный протокол контекстного менеджера целиком, а также модуль \`contextlib\`, который позволяет писать менеджеры короче, ждут вас в следующем блоке.

## Первый контекстный менеджер
Начнём с самого простого: объект печатает сообщение при входе в блок и при выходе из него.

\`\`\`python
class Section:
    def __init__(self, title):
        self.title = title

    def __enter__(self):
        print(f"=== {self.title} ===")
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        print(f"=== конец: {self.title} ===")
        return False


with Section("Отчёт"):
    print("строка 1")
    print("строка 2")
print("после with")
# === Отчёт ===
# строка 1
# строка 2
# === конец: Отчёт ===
# после with
\`\`\`

Порядок действий Python при выполнении \`with Section("Отчёт"):\`:

- вычисляет выражение после \`with\` — создаёт объект \`Section("Отчёт")\` (срабатывает \`__init__\`);
- вызывает у него \`__enter__()\`;
- выполняет тело блока;
- вызывает \`__exit__(...)\` — **всегда**, как бы ни закончилось тело.

Чтобы увидеть это своими глазами, добавим печать в каждый метод:

\`\`\`python
class Trace:
    def __init__(self):
        print("1. __init__")

    def __enter__(self):
        print("2. __enter__")
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        print("4. __exit__")
        return False


with Trace():
    print("3. тело блока")
# 1. __init__
# 2. __enter__
# 3. тело блока
# 4. __exit__
\`\`\`

## __enter__() — вход в блок
### Что делает __enter__
Метод \`__enter__(self)\` вызывается в момент входа в блок \`with\`. Параметров у него нет, кроме \`self\`. Здесь выполняют подготовку: открывают ресурс, запоминают старое значение настройки, печатают открывающий тег, засекают время.

### Значение после as
То, что **возвращает** \`__enter__\`, попадает в переменную после \`as\`. Это ключевой момент, который часто упускают: в переменную после \`as\` попадает не сам объект из \`with\`, а результат его \`__enter__\`.

Чаще всего \`__enter__\` возвращает \`self\` — тогда после \`as\` оказывается сам менеджер:

\`\`\`python
class Account:
    def __init__(self, owner):
        self.owner = owner
        self.balance = 0

    def __enter__(self):
        print(f"Сессия {self.owner} открыта")
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        print(f"Сессия {self.owner} закрыта, баланс {self.balance}")
        return False


with Account("Аня") as acc:
    acc.balance += 100
    acc.balance -= 30
# Сессия Аня открыта
# Сессия Аня закрыта, баланс 70
\`\`\`

Но вернуть можно что угодно — например, вспомогательный объект, с которым удобно работать внутри блока. Так устроен \`open()\`: менеджер возвращает сам файл. Вот менеджер-«накопитель», который отдаёт в блок список, а при выходе печатает всё собранное одной строкой:

\`\`\`python
class Collector:
    def __init__(self, sep):
        self.sep = sep
        self.parts = []

    def __enter__(self):
        return self.parts          # в as попадёт список, а не Collector

    def __exit__(self, exc_type, exc_value, traceback):
        print(self.sep.join(self.parts))
        return False


with Collector(", ") as items:
    items.append("яблоки")
    items.append("груши")
    print(type(items).__name__)    # list
# list
# яблоки, груши
\`\`\`

### Если __enter__ ничего не возвращает
Если забыть \`return\`, метод вернёт \`None\` — и переменная после \`as\` будет \`None\`. Это одна из самых частых ошибок:

\`\`\`python
class Broken:
    def __enter__(self):
        print("вход")              # забыли return self

    def __exit__(self, exc_type, exc_value, traceback):
        return False


with Broken() as b:
    print(b)                       # None
# вход
# None
\`\`\`

Если переменная после \`as\` не нужна, \`as\` можно не писать вовсе — как в примере с \`Section\`. Тогда возвращаемое значение \`__enter__\` просто отбрасывается.

### Ошибка внутри __enter__
Если исключение возникло в самом \`__enter__\`, Python считает, что вход в блок не состоялся: тело не выполняется, и **\`__exit__\` не вызывается**. Поэтому в \`__enter__\` не стоит делать «половину работы» — если ресурс не удалось подготовить, ничего не должно остаться открытым.

\`\`\`python
class Picky:
    def __init__(self, ok):
        self.ok = ok

    def __enter__(self):
        if not self.ok:
            raise ValueError("не удалось открыть")
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        print("__exit__")
        return False


try:
    with Picky(False):
        print("тело")
except ValueError as e:
    print("Ошибка:", e)
# Ошибка: не удалось открыть
\`\`\`

## __exit__() — выход из блока
### Три параметра __exit__
Метод \`__exit__\` получает, кроме \`self\`, ровно **три** параметра. Они описывают исключение, если оно произошло в теле блока:

- \`exc_type\` — **класс** исключения, например \`ValueError\` или \`ZeroDivisionError\`;
- \`exc_value\` — **сам объект** исключения (то, что в \`except ... as e\` попало бы в \`e\`); \`str(exc_value)\` — текст ошибки;
- \`traceback\` — объект **трассировки**: информация о том, в какой строке случилась ошибка. На практике он нужен редко — для подробных логов.

Если блок завершился **нормально**, все три параметра равны \`None\`. Имена параметров можно выбрать любые, важны только их количество и порядок. Часто пишут коротко: \`def __exit__(self, exc_type, exc, tb):\`.

\`\`\`python
class Inspector:
    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        if exc_type is None:
            print("Блок завершился без ошибок")
        else:
            print("Тип:", exc_type.__name__)
            print("Текст:", exc_value)
            print("Трассировка:", type(traceback).__name__)
        return False


with Inspector():
    x = 1 + 1
# Блок завершился без ошибок

try:
    with Inspector():
        int("abc")
except ValueError:
    print("Ошибка пошла дальше")
# Тип: ValueError
# Текст: invalid literal for int() with base 10: 'abc'
# Трассировка: traceback
# Ошибка пошла дальше
\`\`\`

\`exc_type.__name__\` — имя класса строкой. Этот атрибут есть у любого класса: \`ValueError.__name__\` — это \`"ValueError"\`.

### __exit__ вызывается всегда
Это главная гарантия \`with\`. \`__exit__\` выполнится, если:

- тело закончилось обычным образом;
- внутри тела сработал \`return\` (в функции), \`break\` или \`continue\` (в цикле);
- внутри тела возникло исключение.

\`\`\`python
class Door:
    def __init__(self, name):
        self.name = name

    def __enter__(self):
        print(f"{self.name}: открыта")
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        print(f"{self.name}: закрыта")
        return False


def find_first_even(numbers):
    with Door("кладовая"):
        for n in numbers:
            if n % 2 == 0:
                return n      # выходим из функции прямо из with
    return None


print(find_first_even([3, 5, 8, 9]))
# кладовая: открыта
# кладовая: закрыта
# 8
\`\`\`

По сути, \`with\` — это короткая и надёжная запись шаблона \`try/finally\`. Код выше Python выполняет примерно так:

\`\`\`text
mgr = Door("кладовая")
mgr.__enter__()
try:
    ...тело...
except BaseException as e:
    if not mgr.__exit__(type(e), e, e.__traceback__):
        raise
else:
    mgr.__exit__(None, None, None)
\`\`\`

### Возвращаемое значение: подавить исключение или нет
Значение, которое возвращает \`__exit__\`, важно только когда в блоке произошло исключение:

- вернул **ложное** значение (\`False\`, \`None\` или ничего не вернул) — исключение **продолжает лететь** дальше, как будто \`with\` не было, — его поймает внешний \`try/except\` или оно остановит программу;
- вернул **истинное** значение (\`True\`) — исключение **подавлено**: Python считает его обработанным, и программа продолжается со строки **после** блока \`with\`.

\`\`\`python
class Shield:
    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        if exc_type is not None:
            print("Перехвачено:", exc_value)
        return True                   # подавляем любое исключение


with Shield():
    print("до ошибки")
    x = 1 / 0
    print("эта строка не выполнится")
print("программа продолжается")
# до ошибки
# Перехвачено: division by zero
# программа продолжается
\`\`\`

Заметьте: после исключения остаток тела блока **не выполняется** — подавление не «возвращает» вас в место ошибки, а лишь не даёт ей вылететь за пределы \`with\`.

### Подавлять только нужные исключения
Подавлять всё подряд — плохая идея: так спрячутся и настоящие ошибки, например опечатки (\`NameError\`). Правильно — подавлять только те исключения, которые менеджер действительно умеет обработать. Проверка «подходит ли тип исключения» делается встроенной функцией \`issubclass(класс, родитель)\`: она отвечает, является ли первый класс тем же самым или наследником второго. Вторым аргументом, как и у \`isinstance\`, можно передать кортеж классов.

\`\`\`python
print(issubclass(ZeroDivisionError, ArithmeticError))   # True — наследник
print(issubclass(ValueError, (KeyError, ValueError)))   # True
print(issubclass(KeyError, ValueError))                 # False
\`\`\`

Менеджер, который подавляет только перечисленные исключения:

\`\`\`python
class Ignore:
    def __init__(self, *errors):
        self.errors = errors           # кортеж классов исключений

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        if exc_type is None:
            return False
        return issubclass(exc_type, self.errors)


data = {"a": 1}
with Ignore(KeyError):
    print(data["b"])                   # KeyError — подавлено
print("дальше")                        # дальше

try:
    with Ignore(KeyError):
        int("x")                       # ValueError — не подавлено
except ValueError:
    print("ValueError прошёл сквозь with")
# дальше
# ValueError прошёл сквозь with
\`\`\`

Почти этот же менеджер есть в стандартной библиотеке — \`contextlib.suppress\`; его мы разберём в уроке о \`contextlib\`.

### Исключение в самом __exit__
Если \`__exit__\` сам выбросит исключение, оно заменит исходное. Поэтому код в \`__exit__\` должен быть максимально простым и надёжным: закрыть, вернуть, восстановить — и всё.

## Типовые применения
### Восстановление состояния
Очень частая задача — «временно поменять, а потом обязательно вернуть как было». \`__enter__\` запоминает старое значение, \`__exit__\` его восстанавливает — даже если в блоке была ошибка:

\`\`\`python
class Settings:
    def __init__(self):
        self.values = {"lang": "ru", "debug": False}


class Override:
    def __init__(self, settings, key, value):
        self.settings = settings
        self.key = key
        self.value = value

    def __enter__(self):
        self.old = self.settings.values[self.key]
        self.settings.values[self.key] = self.value
        return self.settings

    def __exit__(self, exc_type, exc_value, traceback):
        self.settings.values[self.key] = self.old
        return False


cfg = Settings()
with Override(cfg, "debug", True) as s:
    print(s.values["debug"])    # True
print(cfg.values["debug"])      # False — значение вернулось
\`\`\`

### Транзакция: всё или ничего
Менеджер может по-разному вести себя при успехе и при ошибке. Классический пример — транзакция: если блок прошёл без ошибок, изменения сохраняются; если случилась ошибка — всё **откатывается** к состоянию до входа.

\`\`\`python
class Transaction:
    def __init__(self, account):
        self.account = account

    def __enter__(self):
        self.saved = self.account["balance"]      # снимок состояния
        return self.account

    def __exit__(self, exc_type, exc_value, traceback):
        if exc_type is None:
            print("Сохранено")
            return False
        self.account["balance"] = self.saved      # откат
        print("Откат:", exc_value)
        return issubclass(exc_type, ValueError)   # ValueError считаем обработанной


def withdraw(acc, amount):
    if amount > acc["balance"]:
        raise ValueError("недостаточно средств")
    acc["balance"] -= amount


acc = {"balance": 100}
with Transaction(acc) as a:
    withdraw(a, 30)
    withdraw(a, 20)
print(acc["balance"])

with Transaction(acc) as a:
    withdraw(a, 40)
    withdraw(a, 40)       # ошибка — и первое списание тоже отменится
print(acc["balance"])
# Сохранено
# 50
# Откат: недостаточно средств
# 50
\`\`\`

### Счётчик ресурсов
Менеджер может считать, сколько ресурсов сейчас «открыто». Это пригодится, например, для пула подключений:

\`\`\`python
class Connection:
    active = 0                      # атрибут класса — общий для всех

    def __init__(self, name):
        self.name = name

    def __enter__(self):
        Connection.active += 1
        print(f"+ {self.name} (активно: {Connection.active})")
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        Connection.active -= 1
        print(f"- {self.name} (активно: {Connection.active})")
        return False


with Connection("db"):
    with Connection("cache"):
        print("работаем")
print(Connection.active)            # 0
# + db (активно: 1)
# + cache (активно: 2)
# работаем
# - cache (активно: 1)
# - db (активно: 0)
# 0
\`\`\`

## Несколько менеджеров и вложенность
### Вложенные with
Блоки \`with\` можно вкладывать друг в друга. Выходят из них в **обратном** порядке: последний вошедший выходит первым — как с матрёшками или скобками. Это видно в примере с \`Connection\` выше.

### Несколько менеджеров в одной строке
Вместо вложенных блоков можно перечислить менеджеры через запятую — поведение будет тем же самым:

\`\`\`python
class Tag:
    def __init__(self, name):
        self.name = name

    def __enter__(self):
        print(f"<{self.name}>")
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        print(f"</{self.name}>")
        return False


with Tag("html"), Tag("body"), Tag("p"):
    print("Привет!")
# <html>
# <body>
# <p>
# Привет!
# </p>
# </body>
# </html>
\`\`\`

Если менеджеров много, их можно взять в круглые скобки и разнести по строкам (Python 3.10+):

\`\`\`python
with (
    Tag("ul"),
    Tag("li"),
):
    print("пункт")
# <ul>
# <li>
# пункт
# </li>
# </ul>
\`\`\`

Если один из менеджеров в цепочке не смог войти (ошибка в его \`__enter__\`), то для уже вошедших менеджеров \`__exit__\` всё равно будет вызван — Python корректно закроет то, что успел открыть.

### Менеджер, который помнит глубину
Состояние менеджера может меняться при каждом входе и выходе. Вот «отступщик», который увеличивает отступ при каждом вложенном \`with\`:

\`\`\`python
class Indenter:
    def __init__(self):
        self.level = 0

    def __enter__(self):
        self.level += 1
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        self.level -= 1
        return False

    def line(self, text):
        print("    " * self.level + text)


ind = Indenter()
with ind:
    ind.line("уровень 1")
    with ind:
        ind.line("уровень 2")
    ind.line("снова 1")
# всего вывода:
#     уровень 1
#         уровень 2
#     снова 1
\`\`\`

Один и тот же объект \`ind\` здесь используется в \`with\` несколько раз — в том числе вложенно. Такой менеджер называют **повторно входимым**. Не каждый менеджер на это способен: файл после закрытия использовать повторно нельзя. Если ваш менеджер одноразовый, честно сообщите об этом — например, выбрасывайте \`RuntimeError\` при повторном входе.

## Типичные ошибки
- **Забыли \`return self\` в \`__enter__\`.** Переменная после \`as\` становится \`None\`, и следующая же строка падает с \`AttributeError: 'NoneType' object has no attribute ...\`.
- **Неправильное число параметров \`__exit__\`.** Нужно ровно четыре: \`self\` и три параметра исключения. \`def __exit__(self):\` приведёт к \`TypeError\` при выходе из блока.
- **Случайно подавили все ошибки.** \`return True\` без проверок прячет любые исключения, даже опечатки в коде блока. Подавляйте только конкретные типы через \`issubclass\`.
- **Думать, что после подавления выполнение продолжится с места ошибки.** Нет: остаток тела пропускается, программа идёт дальше со строки после \`with\`.
- **Сложная логика в \`__exit__\`.** Исключение внутри \`__exit__\` заменит исходное, и вы потеряете информацию о первой ошибке.
- **Путать объект менеджера и значение после \`as\`.** В \`as\` попадает результат \`__enter__\`, а он может быть совсем другим объектом.

## Итоги
- Объект, который можно использовать в \`with\`, называется контекстным менеджером. Для этого классу нужны два метода: \`__enter__\` и \`__exit__\`.
- \`__enter__(self)\` вызывается при входе в блок; его возвращаемое значение попадает в переменную после \`as\` (обычно это \`self\`). Если \`__enter__\` выбросил исключение, тело и \`__exit__\` не выполняются.
- \`__exit__(self, exc_type, exc_value, traceback)\` вызывается при выходе из блока всегда — при обычном завершении, \`return\`, \`break\` и исключении. Без ошибки все три параметра — \`None\`.
- Если \`__exit__\` вернул \`True\`, исключение подавлено, программа продолжается после блока; если \`False\`/\`None\` — исключение летит дальше. Подавляйте только нужные типы через \`issubclass\`.
- Типовые применения: освобождение ресурсов, восстановление состояния, транзакции с откатом, парные действия (открыть/закрыть, тег/закрывающий тег), подсчёт активных ресурсов.
- Несколько менеджеров перечисляют через запятую; выход идёт в обратном порядке.

> В уроке «Протокол контекстного менеджера» мы вернёмся к этой теме глубже: разберём формальный протокол целиком и научимся писать менеджеры одной функцией с помощью модуля \`contextlib\`.`,
    tasks: [
  {
    "q": "Создайте класс Tag — контекстный менеджер, который при входе в блок with печатает открывающий тег <имя>, а при выходе — закрывающий </имя>. Внутри блока выведите текст.\n\nВходные данные:\nДве строки: в первой — имя тега (одно слово из латинских букв), во второй — текст (непустая строка).\n\nВыходные данные:\nТри строки: открывающий тег, текст, закрывающий тег.",
    "lang": "python",
    "solution": "class Tag:\n    def __init__(self, name):\n        self.name = name\n\n    def __enter__(self):\n        print(f\"<{self.name}>\")\n        return self\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        print(f\"</{self.name}>\")\n        return False\n\n\nname = input()\ntext = input()\nwith Tag(name):\n    print(text)",
    "method": "with Tag(name): вызывает __enter__ перед телом блока и __exit__ после него. __exit__ принимает self и ровно три параметра исключения; return False значит «ошибки не подавлять».",
    "tests": [
      {
        "input": "b\nважно",
        "expected": "<b>\nважно\n</b>"
      },
      {
        "input": "h1\nЗаголовок страницы",
        "expected": "<h1>\nЗаголовок страницы\n</h1>"
      },
      {
        "input": "p\nПривет, мир!",
        "expected": "<p>\nПривет, мир!\n</p>"
      }
    ]
  },
  {
    "q": "Создайте класс Tag, как в предыдущей задаче, и выведите текст внутри нескольких вложенных тегов. Количество тегов заранее неизвестно, поэтому напишите рекурсивную функцию wrap(tags, text): если список тегов пуст — печатает текст, иначе входит в with Tag(tags[0]) и вызывает себя для остальных тегов.\n\nВходные данные:\nДве строки: в первой — имена тегов через пробел (от 1 до 6 слов, от внешнего к внутреннему), во второй — текст.\n\nВыходные данные:\nОткрывающие теги по порядку (каждый на своей строке), затем текст, затем закрывающие теги в обратном порядке.",
    "lang": "python",
    "solution": "class Tag:\n    def __init__(self, name):\n        self.name = name\n\n    def __enter__(self):\n        print(f\"<{self.name}>\")\n        return self\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        print(f\"</{self.name}>\")\n        return False\n\n\ndef wrap(tags, text):\n    if not tags:\n        print(text)\n        return\n    with Tag(tags[0]):\n        wrap(tags[1:], text)\n\n\ntags = input().split()\nwrap(tags, input())",
    "method": "Каждый вызов wrap открывает один тег и внутри блока with делает рекурсивный вызов для остальных. Выход из блоков идёт в обратном порядке — последний открытый тег закрывается первым, как у вложенных with.",
    "tests": [
      {
        "input": "html body p\nПривет",
        "expected": "<html>\n<body>\n<p>\nПривет\n</p>\n</body>\n</html>"
      },
      {
        "input": "div\nодин",
        "expected": "<div>\nодин\n</div>"
      },
      {
        "input": "ul li b i\nглубоко",
        "expected": "<ul>\n<li>\n<b>\n<i>\nглубоко\n</i>\n</b>\n</li>\n</ul>"
      }
    ]
  },
  {
    "q": "Создайте контекстный менеджер Report. Его __exit__ печатает, чем закончился блок: OK, если ошибок не было, иначе имя класса исключения и через двоеточие с пробелом текст ошибки (например ValueError: ...). Исключение ZeroDivisionError менеджер подавляет, все остальные пропускает дальше. Для каждой пары чисел выполните внутри with Report() целочисленное деление int(a) // int(b) и выведите результат, а пропущенные дальше ошибки ловите снаружи через try/except и печатайте Снаружи поймано.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк: два значения через пробел. Каждое значение — целое число или произвольное слово (тогда int() выбросит ValueError).\n\nВыходные данные:\nДля каждой пары: если деление удалось — строка с результатом int(a) // int(b) и строка OK; если b равно 0 — строка ZeroDivisionError: integer division or modulo by zero; если значение не число — строка ValueError: и текст ошибки, затем строка Снаружи поймано.",
    "lang": "python",
    "solution": "class Report:\n    def __enter__(self):\n        return self\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        if exc_type is None:\n            print(\"OK\")\n            return False\n        print(f\"{exc_type.__name__}: {exc_value}\")\n        return issubclass(exc_type, ZeroDivisionError)\n\n\nfor _ in range(int(input())):\n    a, b = input().split()\n    try:\n        with Report():\n            print(int(a) // int(b))\n    except ValueError:\n        print(\"Снаружи поймано\")",
    "method": "Параметры __exit__ описывают исключение: exc_type — его класс (имя — в exc_type.__name__), exc_value — сам объект, его текст печатается через f-строку. Возврат True подавляет ошибку; issubclass проверяет, что это именно ZeroDivisionError. ValueError проходит сквозь with и попадает во внешний except.",
    "tests": [
      {
        "input": "3\n10 3\n5 0\nx 2",
        "expected": "3\nOK\nZeroDivisionError: integer division or modulo by zero\nValueError: invalid literal for int() with base 10: 'x'\nСнаружи поймано"
      },
      {
        "input": "1\n-7 2",
        "expected": "-4\nOK"
      },
      {
        "input": "2\n8 abc\n0 0",
        "expected": "ValueError: invalid literal for int() with base 10: 'abc'\nСнаружи поймано\nZeroDivisionError: integer division or modulo by zero"
      }
    ]
  },
  {
    "q": "Создайте контекстный менеджер Ignore(*errors), который подавляет только перечисленные классы исключений (проверка через issubclass), а остальные пропускает. Обработайте команды для словаря цен: каждая команда выполняется внутри with Ignore(KeyError, ZeroDivisionError). Если ошибка подавлена, команда просто ничего не выводит.\n\nВходные данные:\nВ первой строке — пары товар=цена через пробел (цена — целое число от 0 до 1000). Во второй — целое число n (от 1 до 10). Далее n команд:\nprice товар — вывести цену товара;\nper товар k — вывести цену // k (k — целое число от 0 до 10);\nadd товар цена — добавить или заменить товар, ничего не выводить.\n\nВыходные данные:\nСтроки, выведенные командами price и per. В конце — строка Готово.",
    "lang": "python",
    "solution": "class Ignore:\n    def __init__(self, *errors):\n        self.errors = errors\n\n    def __enter__(self):\n        return self\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        if exc_type is None:\n            return False\n        return issubclass(exc_type, self.errors)\n\n\nprices = {}\nfor pair in input().split():\n    name, value = pair.split(\"=\")\n    prices[name] = int(value)\nfor _ in range(int(input())):\n    cmd = input().split()\n    with Ignore(KeyError, ZeroDivisionError):\n        if cmd[0] == \"price\":\n            print(prices[cmd[1]])\n        elif cmd[0] == \"per\":\n            print(prices[cmd[1]] // int(cmd[2]))\n        else:\n            prices[cmd[1]] = int(cmd[2])\nprint(\"Готово\")",
    "method": "*errors собирает классы исключений в кортеж, а issubclass(exc_type, кортеж) проверяет, подходит ли хоть один. Когда __exit__ возвращает True, остаток блока пропускается, и цикл переходит к следующей команде.",
    "tests": [
      {
        "input": "хлеб=45 сыр=300\n4\nprice хлеб\nprice молоко\nper сыр 0\nper сыр 4",
        "expected": "45\n75\nГотово"
      },
      {
        "input": "чай=100\n3\nadd кофе 250\nprice кофе\nper чай 3",
        "expected": "250\n33\nГотово"
      },
      {
        "input": "a=0\n2\nprice b\nper a 5",
        "expected": "0\nГотово"
      }
    ]
  },
  {
    "q": "Создайте контекстный менеджер Transaction для банковского счёта (словарь с ключом balance). В __enter__ он запоминает баланс и возвращает счёт. В __exit__: без ошибки печатает Сохранено; при ValueError восстанавливает запомненный баланс, печатает Откат: и текст ошибки и подавляет исключение. Каждая строка операций выполняется как одна транзакция. Операция снятия больше баланса выбрасывает ValueError с текстом недостаточно средств.\n\nВходные данные:\nВ первой строке — целое число начальный баланс (от 0 до 10000). Во второй — целое число n (от 1 до 10). Далее n строк, в каждой — операции через пробел: +x (пополнение) или -x (снятие), x — целое число от 1 до 10000.\n\nВыходные данные:\nДля каждой строки операций — Сохранено или Откат: недостаточно средств. Последняя строка — Баланс: и через пробел итоговый баланс.",
    "lang": "python",
    "solution": "class Transaction:\n    def __init__(self, account):\n        self.account = account\n\n    def __enter__(self):\n        self.saved = self.account[\"balance\"]\n        return self.account\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        if exc_type is None:\n            print(\"Сохранено\")\n            return False\n        self.account[\"balance\"] = self.saved\n        print(\"Откат:\", exc_value)\n        return issubclass(exc_type, ValueError)\n\n\ndef apply(acc, op):\n    amount = int(op[1:])\n    if op[0] == \"+\":\n        acc[\"balance\"] += amount\n    else:\n        if amount > acc[\"balance\"]:\n            raise ValueError(\"недостаточно средств\")\n        acc[\"balance\"] -= amount\n\n\naccount = {\"balance\": int(input())}\nfor _ in range(int(input())):\n    ops = input().split()\n    with Transaction(account) as acc:\n        for op in ops:\n            apply(acc, op)\nprint(\"Баланс:\", account[\"balance\"])",
    "method": "Снимок баланса в __enter__ позволяет откатить все операции строки, если хоть одна из них не прошла, — «всё или ничего». Ошибку подавляем только ValueError: другую (например, опечатку) прятать нельзя.",
    "tests": [
      {
        "input": "100\n3\n-30 -20\n+10 -200\n-50",
        "expected": "Сохранено\nОткат: недостаточно средств\nСохранено\nБаланс: 0"
      },
      {
        "input": "0\n2\n+5 -5 +1\n-2",
        "expected": "Сохранено\nОткат: недостаточно средств\nБаланс: 1"
      },
      {
        "input": "1000\n1\n+500 -1500",
        "expected": "Сохранено\nБаланс: 0"
      }
    ]
  },
  {
    "q": "Создайте класс Settings (словарь values внутри) и контекстный менеджер Override(settings, key, value): при входе он запоминает старое значение настройки, ставит новое и возвращает settings, при выходе — возвращает старое значение (даже при ошибке). Выполните сценарий: внутри with Override(...) as s выведите значение настройки, затем, если пятая строка равна ошибка, выбросьте ValueError; снаружи блока выведите значение снова.\n\nВходные данные:\nПять строк:\n1) настройки в виде ключ=значение через пробел (ключи и значения — слова);\n2) ключ, который меняем (есть среди настроек);\n3) новое значение (одно слово);\n4) ключ, значение которого выводится снаружи (есть среди настроек);\n5) слово ошибка или ок.\n\nВыходные данные:\nСтроки:\n1) Внутри: и через пробел значение изменённой настройки внутри блока;\n2) Поймано, если была ошибка (только в этом случае);\n3) Снаружи: и через пробел значение изменённой настройки после блока;\n4) значение настройки из четвёртой строки входа после блока, в виде ключ=значение.",
    "lang": "python",
    "solution": "class Settings:\n    def __init__(self, values):\n        self.values = values\n\n\nclass Override:\n    def __init__(self, settings, key, value):\n        self.settings = settings\n        self.key = key\n        self.value = value\n\n    def __enter__(self):\n        self.old = self.settings.values[self.key]\n        self.settings.values[self.key] = self.value\n        return self.settings\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        self.settings.values[self.key] = self.old\n        return False\n\n\nvalues = {}\nfor pair in input().split():\n    k, v = pair.split(\"=\")\n    values[k] = v\ncfg = Settings(values)\nkey = input()\nnew_value = input()\nother = input()\nmode = input()\ntry:\n    with Override(cfg, key, new_value) as s:\n        print(\"Внутри:\", s.values[key])\n        if mode == \"ошибка\":\n            raise ValueError(\"сбой\")\nexcept ValueError:\n    print(\"Поймано\")\nprint(\"Снаружи:\", cfg.values[key])\nprint(f\"{other}={cfg.values[other]}\")",
    "method": "Восстановление стоит в __exit__, который вызывается всегда, поэтому настройка возвращается и при ошибке. __exit__ возвращает False — ошибку он не прячет, её ловит внешний try/except. В as попадает то, что вернул __enter__, — здесь объект настроек, а не сам Override.",
    "tests": [
      {
        "input": "lang=ru debug=off\ndebug\non\nlang\nок",
        "expected": "Внутри: on\nСнаружи: off\nlang=ru"
      },
      {
        "input": "lang=ru debug=off theme=light\ntheme\ndark\ntheme\nошибка",
        "expected": "Внутри: dark\nПоймано\nСнаружи: light\ntheme=light"
      },
      {
        "input": "a=1\na\n2\na\nошибка",
        "expected": "Внутри: 2\nПоймано\nСнаружи: 1\na=1"
      }
    ]
  },
  {
    "q": "Создайте контекстный менеджер Connection с атрибутом класса active — сколько подключений сейчас открыто. __enter__ увеличивает счётчик и печатает + имя (активно: N), __exit__ уменьшает и печатает - имя (активно: N). Откройте подключения вложенными блоками with: первое имя — самый внешний блок. Внутри самого вложенного блока выведите строку работаем. Используйте рекурсивную функцию, как в задаче с тегами.\n\nВходные данные:\nОдна строка — имена подключений через пробел (от 1 до 6 слов).\n\nВыходные данные:\nСтроки входа для каждого подключения по порядку, строка работаем, строки выхода в обратном порядке, и последней строкой — значение Connection.active после всех блоков.",
    "lang": "python",
    "solution": "class Connection:\n    active = 0\n\n    def __init__(self, name):\n        self.name = name\n\n    def __enter__(self):\n        Connection.active += 1\n        print(f\"+ {self.name} (активно: {Connection.active})\")\n        return self\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        Connection.active -= 1\n        print(f\"- {self.name} (активно: {Connection.active})\")\n        return False\n\n\ndef open_all(names):\n    if not names:\n        print(\"работаем\")\n        return\n    with Connection(names[0]):\n        open_all(names[1:])\n\n\nopen_all(input().split())\nprint(Connection.active)",
    "method": "Атрибут класса active общий для всех объектов, поэтому меняем его через Connection.active, а не self.active (иначе появится отдельный атрибут у объекта). Каждый __enter__ уравновешен своим __exit__, поэтому в конце счётчик снова 0.",
    "tests": [
      {
        "input": "db cache",
        "expected": "+ db (активно: 1)\n+ cache (активно: 2)\nработаем\n- cache (активно: 1)\n- db (активно: 0)\n0"
      },
      {
        "input": "main",
        "expected": "+ main (активно: 1)\nработаем\n- main (активно: 0)\n0"
      },
      {
        "input": "a b c d",
        "expected": "+ a (активно: 1)\n+ b (активно: 2)\n+ c (активно: 3)\n+ d (активно: 4)\nработаем\n- d (активно: 3)\n- c (активно: 2)\n- b (активно: 1)\n- a (активно: 0)\n0"
      }
    ]
  },
  {
    "q": "Создайте контекстный менеджер Collector(sep): его __enter__ возвращает не сам менеджер, а пустой список, в который тело блока добавляет строки; __exit__ печатает все строки через разделитель sep одной строкой. Если в блоке случилась ошибка, __exit__ вместо этого печатает Отменено и количество уже собранных строк через пробел, и пропускает ошибку дальше. Внутри блока добавляйте в список слова в верхнем регистре; слово стоп выбрасывает ValueError.\n\nВходные данные:\nДве строки: в первой — разделитель (непустая строка без пробелов), во второй — слова через пробел (хотя бы одно).\n\nВыходные данные:\nСтрока, напечатанная __exit__. Если ошибка была, затем строка Ошибка: и текст ошибки (стоп-слово) — её печатает внешний обработчик.",
    "lang": "python",
    "solution": "class Collector:\n    def __init__(self, sep):\n        self.sep = sep\n        self.parts = []\n\n    def __enter__(self):\n        return self.parts\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        if exc_type is None:\n            print(self.sep.join(self.parts))\n        else:\n            print(\"Отменено\", len(self.parts))\n        return False\n\n\nsep = input()\nwords = input().split()\ntry:\n    with Collector(sep) as items:\n        for w in words:\n            if w == \"стоп\":\n                raise ValueError(\"стоп-слово\")\n            items.append(w.upper())\nexcept ValueError as e:\n    print(\"Ошибка:\", e)",
    "method": "В переменную после as попадает результат __enter__ — здесь список self.parts. Тело блока заполняет тот же объект-список, поэтому __exit__ видит всё собранное. Разделитель читаем целиком через input(), без split.",
    "tests": [
      {
        "input": "<>\nраз два три",
        "expected": "РАЗ<>ДВА<>ТРИ"
      },
      {
        "input": "-\nа б стоп в",
        "expected": "Отменено 2\nОшибка: стоп-слово"
      },
      {
        "input": "/\nодно",
        "expected": "ОДНО"
      }
    ]
  },
  {
    "q": "Создайте контекстный менеджер Indenter для печати с отступами: у него есть уровень level (сначала 0); __enter__ увеличивает уровень на 1 и возвращает self, __exit__ уменьшает; метод line(text) печатает текст с отступом из 2 * level пробелов. Один и тот же объект используется во вложенных with. Выведите дерево по командам.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 30). Далее n строк-команд:\nopen заголовок — напечатать заголовок на текущем уровне и войти в новый блок with (все следующие строки печатаются глубже);\nclose — выйти из текущего блока;\nitem текст — напечатать текст на текущем уровне.\nЗаголовок и текст — одно слово. Команды close всегда парные к open, но в конце часть блоков может остаться незакрытой.\n\nВыходные данные:\nСтроки, напечатанные командами open и item, с отступами. Последняя строка — Уровень: и через пробел значение level после выхода из всех блоков (должно быть 0).",
    "lang": "python",
    "solution": "class Indenter:\n    def __init__(self):\n        self.level = 0\n\n    def __enter__(self):\n        self.level += 1\n        return self\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        self.level -= 1\n        return False\n\n    def line(self, text):\n        print(\"  \" * self.level + text)\n\n\ndef run(ind, commands):\n    while commands:\n        cmd = commands.pop(0).split()\n        if cmd[0] == \"close\":\n            return\n        if cmd[0] == \"item\":\n            ind.line(cmd[1])\n        else:\n            ind.line(cmd[1])\n            with ind:\n                run(ind, commands)\n\n\nn = int(input())\ncommands = []\nfor _ in range(n):\n    commands.append(input())\nind = Indenter()\nrun(ind, commands)\nprint(\"Уровень:\", ind.level)",
    "method": "Каждая команда open — это вход в with ind: и рекурсивный вызов, который обрабатывает команды до парной close (или до конца списка). Выход из функции завершает блок with, и __exit__ уменьшает уровень — даже для незакрытых блоков. Объект Indenter повторно входимый: один и тот же ind используется во всех вложенных with.",
    "tests": [
      {
        "input": "6\nopen src\nitem main\nopen utils\nitem io\nclose\nitem app",
        "expected": "src\n  main\n  utils\n    io\n  app\nУровень: 0"
      },
      {
        "input": "2\nitem a\nitem b",
        "expected": "a\nb\nУровень: 0"
      },
      {
        "input": "5\nopen x\nopen y\nopen z\nitem deep\nclose",
        "expected": "x\n  y\n    z\n      deep\nУровень: 0"
      }
    ]
  },
  {
    "q": "Создайте контекстный менеджер Lock — «замок» для общего ресурса. У него атрибут locked (сначала False). __enter__: если замок уже захвачен, выбрасывает RuntimeError с текстом уже захвачен, иначе ставит locked = True, печатает захвачен имя и возвращает self. __exit__ печатает освобождён имя, ставит locked = False и не подавляет ошибки. Выполните сценарии.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк-сценариев, в каждой — имя замка и режим через пробел:\nsimple — один блок with lock, внутри напечатать работа;\nnested — внутри with lock попытаться ещё раз войти в with lock (ошибку RuntimeError поймать снаружи внешнего блока и напечатать Ошибка: и текст);\ntwice — два блока with lock подряд, в каждом напечатать работа.\n\nВыходные данные:\nСтроки, напечатанные менеджером и сценариями. После каждого сценария — строка Свободен: и значение not lock.locked.",
    "lang": "python",
    "solution": "class Lock:\n    def __init__(self, name):\n        self.name = name\n        self.locked = False\n\n    def __enter__(self):\n        if self.locked:\n            raise RuntimeError(\"уже захвачен\")\n        self.locked = True\n        print(\"захвачен\", self.name)\n        return self\n\n    def __exit__(self, exc_type, exc_value, traceback):\n        print(\"освобождён\", self.name)\n        self.locked = False\n        return False\n\n\nfor _ in range(int(input())):\n    name, mode = input().split()\n    lock = Lock(name)\n    if mode == \"simple\":\n        with lock:\n            print(\"работа\")\n    elif mode == \"nested\":\n        try:\n            with lock:\n                with lock:\n                    print(\"сюда не дойдём\")\n        except RuntimeError as e:\n            print(\"Ошибка:\", e)\n    else:\n        for _ in range(2):\n            with lock:\n                print(\"работа\")\n    print(\"Свободен:\", not lock.locked)",
    "method": "Если исключение возникает в __enter__, вход не состоялся: внутренний __exit__ не вызывается. Но внешний блок уже вошёл, поэтому его __exit__ сработает и освободит замок до того, как ошибку поймает except. После любого сценария замок свободен — в этом и есть гарантия with.",
    "tests": [
      {
        "input": "2\nA simple\nB nested",
        "expected": "захвачен A\nработа\nосвобождён A\nСвободен: True\nзахвачен B\nосвобождён B\nОшибка: уже захвачен\nСвободен: True"
      },
      {
        "input": "1\nC twice",
        "expected": "захвачен C\nработа\nосвобождён C\nзахвачен C\nработа\nосвобождён C\nСвободен: True"
      },
      {
        "input": "3\nX nested\nY simple\nZ nested",
        "expected": "захвачен X\nосвобождён X\nОшибка: уже захвачен\nСвободен: True\nзахвачен Y\nработа\nосвобождён Y\nСвободен: True\nзахвачен Z\nосвобождён Z\nОшибка: уже захвачен\nСвободен: True"
      }
    ]
  }
],
    quiz: [
  {
    "q": "Какие два магических метода нужны классу, чтобы его объект можно было использовать в конструкции with?",
    "o": [
      "__init__ и __del__",
      "__open__ и __close__",
      "__enter__ и __exit__",
      "__call__ и __exit__"
    ],
    "a": 2,
    "e": "При входе в блок Python вызывает __enter__, при выходе — __exit__. Объект с этими методами называют контекстным менеджером."
  },
  {
    "q": "Что попадает в переменную x в записи with Manager() as x: ?",
    "o": [
      "Значение, которое вернул метод __enter__",
      "Всегда сам объект Manager()",
      "Значение, которое вернул __init__",
      "Результат __exit__"
    ],
    "a": 0,
    "e": "as получает результат __enter__. Обычно это self, но может быть и другой объект — как файл у open() или список у менеджера-накопителя."
  },
  {
    "q": "Метод __enter__ не содержит return. Чему будет равна переменная после as?",
    "o": [
      "Объекту-менеджеру",
      "Произойдёт SyntaxError",
      "True",
      "None"
    ],
    "a": 3,
    "e": "Функция без return возвращает None, и это значение попадает в переменную после as."
  },
  {
    "q": "Сколько параметров (включая self) принимает __exit__?",
    "o": [
      "1",
      "2",
      "3",
      "4"
    ],
    "a": 3,
    "e": "self, exc_type, exc_value и traceback. При нормальном завершении блока три последних равны None."
  },
  {
    "q": "Чему равен exc_type в __exit__, если блок with завершился без ошибок?",
    "o": [
      "None",
      "Exception",
      "False",
      "Пустой строке"
    ],
    "a": 0,
    "e": "Без исключения все три параметра — exc_type, exc_value, traceback — равны None."
  },
  {
    "q": "Что произойдёт, если __exit__ вернул True после исключения в теле блока?",
    "o": [
      "Исключение будет выброшено повторно",
      "Выполнение продолжится со строки, следующей за ошибкой внутри блока",
      "Исключение подавлено; программа продолжится со строки после блока with",
      "Python вызовет __enter__ ещё раз"
    ],
    "a": 2,
    "e": "Истинное значение означает «ошибка обработана». Остаток тела блока не выполняется, программа идёт дальше после with."
  },
  {
    "q": "Вызывается ли __exit__, если внутри блока with сработал return (в функции)?",
    "o": [
      "Нет, return сразу выходит из функции",
      "Да, __exit__ вызывается при любом выходе из блока",
      "Только если __enter__ вернул self",
      "Только при исключении"
    ],
    "a": 1,
    "e": "__exit__ гарантированно вызывается при нормальном завершении, return, break, continue и исключении — это главное свойство with."
  },
  {
    "q": "Исключение возникло внутри __enter__. Что будет с __exit__ этого менеджера?",
    "o": [
      "Он будет вызван с параметрами исключения",
      "Он будет вызван с тремя None",
      "Он вызовется дважды",
      "Он не будет вызван: вход в блок не состоялся"
    ],
    "a": 3,
    "e": "Если __enter__ не завершился, Python считает, что в блок не вошли: тело и __exit__ этого менеджера не выполняются."
  },
  {
    "q": "Как правильно подавить в __exit__ только ZeroDivisionError?",
    "o": [
      "return exc_type is not None and issubclass(exc_type, ZeroDivisionError)",
      "return exc_type is not None",
      "return True",
      "return isinstance(exc_type, ZeroDivisionError)"
    ],
    "a": 0,
    "e": "exc_type — это класс, поэтому нужен issubclass. Проверка на None обязательна: issubclass(None, ...) вызовет TypeError. return True подавит вообще всё, даже опечатки."
  },
  {
    "q": "В каком порядке вызываются методы в записи with A() as a, B() as b: ... ?",
    "o": [
      "A.__enter__, B.__enter__, тело, A.__exit__, B.__exit__",
      "A.__enter__, B.__enter__, тело, B.__exit__, A.__exit__",
      "A.__enter__, A.__exit__, B.__enter__, B.__exit__",
      "B.__enter__, A.__enter__, тело, A.__exit__, B.__exit__"
    ],
    "a": 1,
    "e": "Несколько менеджеров через запятую работают как вложенные with: входят слева направо, выходят в обратном порядке."
  }
]
  }
]);
