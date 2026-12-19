// Продвинутый Python — блок 7 (продолжение ООП): абстрактные классы, миксины, композиция; дескрипторы и метаклассы (введение).
addLessons("python-pro", [
  {
    id: "pya-7-5",
    body: `## О чём этот урок
Вы уже умеете наследовать классы, переопределять методы и вызывать \`super()\`, а в начале блока 7 научили свои объекты работать с \`print()\`, \`len()\`, \`for\`, операторами \`==\`, \`<\`, \`+\` и конструкцией \`with\`. Теперь пора поговорить не об отдельных методах, а о том, **как складывать классы в программу**, чтобы её было легко расширять и трудно сломать.

В этом уроке три инструмента проектирования:

- **абстрактные классы** — способ записать «контракт»: какие методы обязан иметь любой класс определённого вида. Python сам проверит, что контракт выполнен;
- **миксины** — маленькие классы-«добавки», которые через множественное наследование дают классу одну готовую способность (красивый \`repr\`, сравнение, журнал действий);
- **композиция** — объект собирается из других объектов и поручает им работу. Это отношение «имеет», а не «является».

Все три темы отвечают на один вопрос: как переиспользовать код и при этом не запутаться в иерархии классов. В конце урока будет раздел о том, когда что выбирать.

## Абстрактные классы
**Абстрактный класс** — это класс, который описывает общий интерфейс для группы классов, но сам по себе не предназначен для создания объектов. Пример из жизни — «фигура»: у любой фигуры есть площадь, но «просто фигуру» нарисовать нельзя, бывают только круги, квадраты, треугольники. Конкретные классы-наследники **обязаны** реализовать то, что объявил абстрактный класс.

### Проблема: «самодельный» абстрактный класс
Сначала попробуем обойтись без специальных инструментов. Встроенное исключение \`NotImplementedError\` («не реализовано») как раз придумано для методов, которые должен написать наследник:

\`\`\`python
class Shape:
    def area(self):
        raise NotImplementedError("наследник должен реализовать area()")


class Square(Shape):
    def __init__(self, side):
        self.side = side
    # area() забыли!


class Circle(Shape):
    def __init__(self, r):
        self.r = r

    def area(self):
        return round(3.14159 * self.r ** 2, 2)


print(Circle(1).area())   # 3.14
s = Square(3)             # объект создался, хотя area() не написан
print(s.area())           # NotImplementedError — но только сейчас
\`\`\`

У такого подхода две проблемы:

- можно создать объект \`Shape()\`, который ничего толком не умеет;
- можно создать неполный \`Square\`, и ошибка проявится только в момент вызова метода — возможно, через час работы программы или у пользователя.

Модуль \`abc\` решает обе проблемы: он **запрещает создавать объекты**, пока все обязательные методы не реализованы.

### Модуль abc: ABC и abstractmethod
\`abc\` (Abstract Base Classes, «абстрактные базовые классы») — модуль стандартной библиотеки. Из него берут две вещи:

- \`ABC\` — базовый класс; наследуясь от него, вы разрешаете классу иметь абстрактные методы;
- \`abstractmethod\` — декоратор, который помечает метод как **абстрактный**, то есть обязательный для реализации в наследниках.

\`\`\`python
from abc import ABC, abstractmethod


class Shape(ABC):
    @abstractmethod
    def area(self):
        """Вернуть площадь фигуры."""

    def describe(self):                 # обычный метод — общий для всех
        return f"{type(self).__name__} площадью {self.area()}"


class Rect(Shape):
    def __init__(self, w, h):
        self.w = w
        self.h = h

    def area(self):
        return self.w * self.h


print(Rect(2, 5).describe())   # Rect площадью 10

try:
    Shape()
except TypeError:
    print("Shape создать нельзя")   # Shape создать нельзя
\`\`\`

Что здесь происходит:

- тело абстрактного метода может состоять из одной строки документации (или \`pass\`, или \`...\`) — реализация не нужна, важен сам факт объявления;
- \`Shape()\` вызывает \`TypeError\`: у класса есть нереализованный абстрактный метод;
- \`Rect\` переопределил \`area\`, поэтому стал **конкретным** классом, и его объекты создаются без проблем;
- метод \`describe\` — обычный: абстрактный класс может содержать готовый общий код.

Главное отличие от самодельного варианта: проверка выполняется **при создании объекта**, а не при вызове метода. Неполный класс тоже нельзя создать:

\`\`\`python
class Triangle(Shape):
    pass                        # забыли area()


try:
    t = Triangle()
except TypeError:
    print("Triangle тоже абстрактный")   # Triangle тоже абстрактный
\`\`\`

Текст сообщения \`TypeError\` в разных версиях Python немного разный (например, «Can't instantiate abstract class Triangle ...»), но в нём всегда перечислены нереализованные методы — это удобно при отладке. Не стоит сравнивать этот текст в программах: проверяйте сам факт исключения.

### Что именно проверяет ABC
Наследование от \`ABC\` само по себе ничего не запрещает — запрет появляется, когда в классе есть хотя бы один абстрактный метод:

\`\`\`python
from abc import ABC


class Animal(ABC):
    pass


a = Animal()          # создаётся: абстрактных методов нет
print(type(a).__name__)   # Animal
\`\`\`

Список ещё не реализованных абстрактных методов Python хранит в атрибуте класса \`__abstractmethods__\` (это \`frozenset\` — неизменяемое множество имён). Его удобно отсортировать и напечатать:

\`\`\`python
print(sorted(Shape.__abstractmethods__))      # ['area']
print(sorted(Rect.__abstractmethods__))       # []
print(sorted(Triangle.__abstractmethods__))   # ['area']
\`\`\`

Если множество пустое — класс конкретный, объекты создавать можно. Абстрактных методов может быть несколько, и наследник обязан закрыть **все**. Можно закрывать их постепенно: промежуточный класс реализует часть методов и остаётся абстрактным, а «внук» дописывает остальное.

\`\`\`python
class Animal(ABC):
    @abstractmethod
    def sound(self): ...

    @abstractmethod
    def move(self): ...


class Bird(Animal):
    def move(self):
        return "летит"


class Sparrow(Bird):
    def sound(self):
        return "чик-чирик"


print(sorted(Bird.__abstractmethods__))   # ['sound']
sp = Sparrow()
print(sp.sound(), sp.move())              # чик-чирик летит
\`\`\`

### Шаблонный метод
Самый полезный приём с абстрактными классами называется **«шаблонный метод»**. Базовый класс описывает общий алгоритм в обычном методе, а отдельные шаги делает абстрактными. Наследники подменяют только шаги:

\`\`\`python
from abc import ABC, abstractmethod


class Report(ABC):
    def render(self):                         # общий алгоритм — один на всех
        lines = [self.header()]
        for row in self.rows():
            lines.append("- " + row)
        lines.append(f"Всего строк: {len(self.rows())}")
        return "\\n".join(lines)

    @abstractmethod
    def header(self): ...

    @abstractmethod
    def rows(self): ...


class SalesReport(Report):
    def header(self):
        return "Продажи"

    def rows(self):
        return ["молоко 3", "хлеб 5"]


print(SalesReport().render())
# Продажи
# - молоко 3
# - хлеб 5
# Всего строк: 2
\`\`\`

Порядок шагов, форматирование и подсчёт написаны один раз. Новый вид отчёта — это новый маленький класс с двумя методами.

### Абстрактный метод может иметь тело
У абстрактного метода бывает реализация по умолчанию. Наследник всё равно обязан его переопределить, но может вызвать родительскую версию через \`super()\`:

\`\`\`python
class Logger(ABC):
    @abstractmethod
    def write(self, msg):
        return "[" + msg + "]"


class ConsoleLogger(Logger):
    def write(self, msg):
        print("LOG", super().write(msg))


ConsoleLogger().write("старт")   # LOG [старт]
\`\`\`

### Абстрактные свойства
Свойство (\`@property\`) тоже можно сделать абстрактным. \`@property\` ставят сверху, а \`@abstractmethod\` — **непосредственно над функцией**:

\`\`\`python
from abc import ABC, abstractmethod


class Employee(ABC):
    def __init__(self, name):
        self.name = name

    @property
    @abstractmethod
    def salary(self):
        """Месячная зарплата."""

    def card(self):
        return f"{self.name}: {self.salary}"


class Manager(Employee):
    @property
    def salary(self):
        return 150000


class Intern(Employee):
    def __init__(self, name, hours):
        super().__init__(name)
        self.hours = hours

    @property
    def salary(self):
        return self.hours * 300


print(Manager("Ира").card())       # Ира: 150000
print(Intern("Петя", 80).card())   # Петя: 24000
\`\`\`

Наследник может реализовать абстрактное свойство своим свойством или просто атрибутом класса с тем же именем (\`salary = 100000\` в теле класса) — имя переопределено, и требование выполнено.

> Старые декораторы abstractproperty и подобные устарели. Используйте сочетание обычного декоратора и @abstractmethod, причём @abstractmethod — самый нижний.

### Интерфейсы
**Интерфейс** — набор методов, которые объект обязуется предоставить, без какой-либо реализации. В Java и C# для этого есть ключевое слово \`interface\`. В Python отдельной конструкции нет: интерфейс — это абстрактный класс, в котором **все** методы абстрактные. Класс может реализовать несколько интерфейсов через множественное наследование:

\`\`\`python
class Drawable(ABC):
    @abstractmethod
    def draw(self): ...


class Resizable(ABC):
    @abstractmethod
    def resize(self, k): ...


class Icon(Drawable, Resizable):
    def __init__(self, size):
        self.size = size

    def draw(self):
        return f"Иконка {self.size}px"

    def resize(self, k):
        self.size *= k


icon = Icon(16)
icon.resize(2)
print(icon.draw())                  # Иконка 32px
print(isinstance(icon, Drawable))   # True
\`\`\`

Код, который принимает объекты, может проверять \`isinstance(obj, Drawable)\` вместо проверки конкретного класса. Тогда любой новый класс, реализующий интерфейс, подойдёт автоматически.

### Регистрация и готовые ABC из collections.abc
Если класс уже написан (возможно, не вами) и подходит под интерфейс, но не наследуется от него, его можно **зарегистрировать** методом \`register\`. Это обещание с вашей стороны: Python не проверяет, что методы действительно есть.

\`\`\`python
class Printable(ABC):
    @abstractmethod
    def show(self): ...


class Ticket:                    # не наследуется от Printable
    def show(self):
        return "билет"


Printable.register(Ticket)
print(isinstance(Ticket(), Printable))   # True
\`\`\`

В модуле \`collections.abc\` лежат готовые абстрактные классы для стандартных протоколов: \`Sized\` (есть \`__len__\`), \`Iterable\` (есть \`__iter__\`), \`Container\` (есть \`__contains__\`), \`Sequence\`, \`Mapping\` и другие. Многие из них узнают подходящий класс **сами**, по наличию магического метода, без наследования и регистрации:

\`\`\`python
from collections.abc import Iterable, Sized


class Bag:
    def __init__(self):
        self.items = [1, 2, 3]

    def __len__(self):
        return len(self.items)


print(isinstance(Bag(), Sized))       # True — есть __len__
print(isinstance(Bag(), Iterable))    # False — нет __iter__
print(isinstance([1, 2], Iterable))   # True
\`\`\`

А если унаследоваться от такого ABC явно, можно получить готовые методы «в подарок». Например, \`Sequence\` требует только \`__getitem__\` и \`__len__\`, а взамен даёт \`in\`, \`index\`, \`count\`, перебор и \`reversed\`:

\`\`\`python
from collections.abc import Sequence


class Digits(Sequence):
    def __init__(self, text):
        self.text = text

    def __getitem__(self, i):
        return int(self.text[i])

    def __len__(self):
        return len(self.text)


d = Digits("40425")
print(d.count(4), d.index(2), 5 in d)   # 2 3 True
print(list(reversed(d)))                # [5, 2, 4, 0, 4]
\`\`\`

### Абстракция или duck typing?
В Python оба подхода нормальны. Duck typing («если крякает как утка — значит утка») проще и гибче: достаточно, чтобы нужный метод был. Абстрактные классы полезны, когда реализаций много, их пишут разные люди и важно поймать ошибку «забыли метод» как можно раньше. Хороший признак, что пора вводить ABC, — у вас есть функция, работающая с «любым хранилищем», «любым способом оплаты» или «любым экспортёром», и таких реализаций уже несколько.

### Типичные ошибки с абстрактными классами
- Забыть унаследоваться от \`ABC\`. Декоратор \`@abstractmethod\` в обычном классе ничего не запрещает — объект спокойно создастся.
- Опечатка в имени метода у наследника (\`aera\` вместо \`area\`). Класс останется абстрактным, и \`TypeError\` при создании объекта подскажет, какого метода не хватает.
- Неверный порядок декораторов: \`@abstractmethod\` должен быть самым нижним, ближе всего к \`def\`.
- Ожидать, что ABC проверит **сигнатуру**. Python проверяет только имена: метод \`area(self, x)\` в наследнике тоже «закроет» \`area(self)\`.

## Миксины
### Напоминание: множественное наследование и MRO
В курсе «Python с нуля до Junior» вы видели, что у класса может быть несколько родителей, а порядок поиска атрибутов задаёт **MRO** (Method Resolution Order). Посмотреть его можно через \`Класс.__mro__\`:

\`\`\`python
class A:
    def hello(self):
        return "A"


class B(A):
    def hello(self):
        return "B+" + super().hello()


class C(A):
    def hello(self):
        return "C+" + super().hello()


class D(B, C):
    pass


print([k.__name__ for k in D.__mro__])   # ['D', 'B', 'C', 'A', 'object']
print(D().hello())                       # B+C+A
\`\`\`

Важная деталь: \`super()\` ведёт **не к родителю**, а к **следующему классу в MRO объекта**. Внутри \`B\` вызов \`super().hello()\` для объекта класса \`D\` попал в \`C\`, а не в \`A\`. Именно на этом построены миксины.

### Что такое миксин
**Миксин** (mixin, «примесь») — небольшой класс, который добавляет **одну способность** и не предназначен для самостоятельного использования. У миксина обычно:

- нет \`__init__\` и нет собственных данных — он работает с атрибутами класса, к которому его «подмешали»;
- имя оканчивается на \`Mixin\`: \`ReprMixin\`, \`ComparableMixin\`, \`LogMixin\`;
- одна узкая задача, которую он решает одинаково для любых классов.

Чтобы написать универсальный миксин, нужно уметь получить атрибуты объекта, не зная их имён заранее. Для этого есть атрибут \`__dict__\`: у каждого обычного объекта это словарь «имя атрибута → значение», в который попадает всё, что вы присвоили через \`self.имя = ...\`.

\`\`\`python
class Point:
    def __init__(self, x, y):
        self.x = x
        self.y = y


p = Point(3, 4)
print(p.__dict__)    # {'x': 3, 'y': 4}
p.z = 5
print(p.__dict__)    # {'x': 3, 'y': 4, 'z': 5}
\`\`\`

Порядок ключей совпадает с порядком присваивания. Теперь напишем миксин, который даёт любому классу понятный \`__repr__\`:

\`\`\`python
class ReprMixin:
    def __repr__(self):
        parts = []
        for name, value in self.__dict__.items():
            parts.append(f"{name}={value!r}")
        return f"{type(self).__name__}({', '.join(parts)})"


class User(ReprMixin):
    def __init__(self, name, age):
        self.name = name
        self.age = age


class Order(ReprMixin):
    def __init__(self, number, total):
        self.number = number
        self.total = total


print(User("Аня", 20))       # User(name='Аня', age=20)
print([Order(7, 990)])       # [Order(number=7, total=990)]
\`\`\`

Код \`__repr__\` написан один раз, а работает для любых классов — \`type(self).__name__\` и \`self.__dict__\` берутся у конкретного объекта.

### Миксин, который опирается на метод класса
Часто миксин требует от класса одну простую вещь и за это даёт много готового. Например, \`ComparableMixin\` просит метод \`sort_key()\` и даёт все операторы сравнения:

\`\`\`python
class ComparableMixin:
    def __eq__(self, other):
        return self.sort_key() == other.sort_key()

    def __lt__(self, other):
        return self.sort_key() < other.sort_key()

    def __le__(self, other):
        return self.sort_key() <= other.sort_key()


class Version(ComparableMixin, ReprMixin):
    def __init__(self, text):
        self.text = text

    def sort_key(self):
        parts = []
        for p in self.text.split("."):
            parts.append(int(p))
        return parts


vs = [Version("1.10"), Version("1.2"), Version("1.9.1")]
print(sorted(vs))
# [Version(text='1.2'), Version(text='1.9.1'), Version(text='1.10')]
print(Version("2.0") == Version("2.0"))   # True
\`\`\`

Строки «1.10» и «1.2» как строки сравнились бы неправильно, а ключ из списка чисел даёт правильный порядок. \`sorted\` использует \`<\`, то есть \`__lt__\` из миксина. (\`>\` Python тоже вычислит сам: если у левого объекта нет \`__gt__\`, он пробует \`__lt__\` у правого.)

### Миксины и super(): цепочка поведения
Миксин может **дополнять** метод, а не только добавлять новый. Для этого он вызывает \`super()\` и передаёт работу дальше по MRO:

\`\`\`python
class Storage:
    def __init__(self):
        self.data = {}

    def save(self, key, value):
        self.data[key] = value
        return "сохранено"


class LogMixin:
    def save(self, key, value):
        print(f"лог: save {key}")
        return super().save(key, value)


class UpperMixin:
    def save(self, key, value):
        return super().save(key, value.upper())


class SmartStorage(LogMixin, UpperMixin, Storage):
    pass


s = SmartStorage()
print(s.save("a", "hello"))
# лог: save a
# сохранено
print(s.data)                     # {'a': 'HELLO'}
print([k.__name__ for k in SmartStorage.__mro__])
# ['SmartStorage', 'LogMixin', 'UpperMixin', 'Storage', 'object']
\`\`\`

Вызов идёт по MRO: \`LogMixin.save\` → \`UpperMixin.save\` → \`Storage.save\`. Ни один миксин не знает, кто стоит после него, — каждый просто делает свою часть и вызывает \`super()\`. Поэтому миксины можно свободно комбинировать.

Правила порядка: **миксины пишут слева, основной класс — справа**. Тогда методы миксинов стоят в MRO раньше и успевают «обернуть» метод основного класса. Если поставить \`Storage\` первым, его \`save\` найдётся сразу, и миксины не сработают.

### Миксины в стандартной библиотеке
Идея встречается в самом Python. Вы уже видели, что \`collections.abc.Sequence\` даёт готовые \`index\`, \`count\` и \`in\`, если вы реализовали \`__getitem__\` и \`__len__\`, — по сути это миксин с абстрактными требованиями. В веб-фреймворках (например, Django) миксинами добавляют проверку входа пользователя, пагинацию, вывод в JSON.

### Типичные ошибки с миксинами
- Миксин с собственным \`__init__\`, который не вызывает \`super().__init__()\`. Тогда \`__init__\` основного класса может не выполниться. Лучше обходиться без \`__init__\` в миксинах.
- Неверный порядок родителей: основной класс слева «перекрывает» миксины.
- Миксин, который «знает» про конкретный класс (\`if type(self).__name__ == "User"\`). Миксин должен быть универсальным.
- Слишком много миксинов: если класс собран из шести примесей, понять, откуда взялся метод, трудно. Тогда лучше подумать о композиции.

## Композиция
### «Является» или «имеет»
Наследование описывает отношение **«является»** (is-a): собака является животным, квадрат является фигурой. **Композиция** описывает отношение **«имеет»** (has-a): машина имеет двигатель, заказ имеет список позиций. При композиции объект хранит другие объекты в своих атрибутах и **поручает им работу** (делегирует).

\`\`\`python
class Engine:
    def __init__(self, power):
        self.power = power
        self.running = False

    def start(self):
        self.running = True
        return f"двигатель {self.power} л.с. запущен"


class Car:
    def __init__(self, model, power):
        self.model = model
        self.engine = Engine(power)      # часть создаётся внутри целого

    def start(self):
        return f"{self.model}: {self.engine.start()}"


car = Car("Лада", 106)
print(car.start())            # Лада: двигатель 106 л.с. запущен
print(car.engine.running)     # True
\`\`\`

Проверка простая: скажите фразу вслух. «Машина является двигателем» — нелепо, значит наследование здесь не подходит. «Машина имеет двигатель» — верно, значит композиция.

В строгом смысле **композицией** называют случай, когда целое само создаёт части и владеет ими (двигатель создан внутри \`Car\`). Если же часть создаётся снаружи и передаётся в объект (например, студент добавляется в группу, но существует и без неё), это называют **агрегацией**. В Python код выглядит почти одинаково — разница в том, кто создаёт объект и кто ещё на него ссылается.

### Композиция вместо наследования
Известный совет проектирования: **предпочитайте композицию наследованию**. Типичная ошибка — наследоваться только ради того, чтобы «получить нужные методы»:

\`\`\`python
# Плохо: стек «является» списком и получает лишние методы
class BadStack(list):
    def push(self, x):
        self.append(x)


s = BadStack()
s.push(1)
s.push(2)
s.insert(0, 99)        # нарушает идею стека, но работает
print(s)               # [99, 1, 2]


# Хорошо: стек «имеет» список и открывает только нужное
class Stack:
    def __init__(self):
        self._items = []

    def push(self, x):
        self._items.append(x)

    def pop(self):
        return self._items.pop()

    def __len__(self):
        return len(self._items)


st = Stack()
st.push(1)
st.push(2)
print(st.pop(), len(st))   # 2 1
\`\`\`

Преимущества композиции:

- **узкий интерфейс** — снаружи доступны только задуманные методы;
- **гибкость** — часть можно заменить другой реализацией (хранить данные в \`deque\` вместо списка), не меняя внешний код;
- **нет хрупкой иерархии** — изменения в «родителе» не ломают наследников неожиданным образом;
- **комбинации без взрыва классов**. Если у принтера бывает 3 способа печати и 3 способа подключения, наследованием пришлось бы писать 9 классов, а композицией — 3 + 3 маленьких класса, которые собираются в любом сочетании.

### Замена частей: стратегия и внедрение зависимостей
Самое сильное свойство композиции — части можно **передать снаружи** и **поменять** во время работы. Такой приём называют внедрением зависимостей (dependency injection), а взаимозаменяемые части — стратегиями. Здесь композиция отлично сочетается с абстрактным классом: он задаёт контракт для частей.

\`\`\`python
from abc import ABC, abstractmethod


class Discount(ABC):
    @abstractmethod
    def apply(self, total): ...


class NoDiscount(Discount):
    def apply(self, total):
        return total


class Percent(Discount):
    def __init__(self, p):
        self.p = p

    def apply(self, total):
        return total * (100 - self.p) // 100


class Order:
    def __init__(self, discount):
        self.items = []
        self.discount = discount          # часть передана снаружи

    def add(self, price):
        self.items.append(price)

    def total(self):
        return self.discount.apply(sum(self.items))


order = Order(NoDiscount())
order.add(500)
order.add(300)
print(order.total())          # 800
order.discount = Percent(10)  # заменили стратегию на ходу
print(order.total())          # 720
\`\`\`

\`Order\` ничего не знает о конкретных скидках: ему достаточно, что у объекта есть \`apply\`. Новая скидка — новый маленький класс, а \`Order\` менять не нужно. Для тестов можно подставить «поддельную» часть, которая, например, всегда возвращает 0.

### Делегирование и __getattr__
**Делегирование** — объект передаёт выполнение работы своей части. Выше \`Car.start()\` делегировал запуск двигателю, а \`Stack.push()\` — списку. Когда делегировать нужно много методов, писать их вручную утомительно. Python позволяет сделать делегирование автоматическим через магический метод \`__getattr__(self, name)\`.

\`__getattr__\` вызывается **только когда атрибут не найден обычным способом** (ни в объекте, ни в классе, ни в родителях). Он получает имя атрибута строкой и должен вернуть значение или выбросить \`AttributeError\`. Встроенная функция \`getattr(obj, name)\` делает обратное: читает атрибут по имени-строке (\`getattr(p, "x")\` — то же, что \`p.x\`).

\`\`\`python
class LoggedList:
    def __init__(self):
        self._data = []
        self.log = []

    def append(self, x):            # этот метод перехватываем
        self.log.append(f"append {x}")
        self._data.append(x)

    def __getattr__(self, name):    # всё остальное — списку
        return getattr(self._data, name)


lst = LoggedList()
lst.append(3)
lst.append(1)
lst.sort()                 # sort не найден в LoggedList -> взят у списка
print(lst.index(3))        # 1
print(lst.log)             # ['append 3', 'append 1']
\`\`\`

Обратите внимание: магические методы (\`len(lst)\`, \`lst[0]\`) через \`__getattr__\` **не** делегируются — Python ищет их сразу в классе. Их нужно писать явно.

> Автоматическое делегирование удобно, но прячет интерфейс: по коду класса не видно, что он умеет. Если методов немного, пишите делегирующие методы явно.

### Типичные ошибки с композицией
- Нарушать «закон Деметры» — лезть через цепочку объектов: \`order.customer.address.city.upper()\`. Лучше дать объекту метод \`order.city()\`, который сам спросит свои части.
- Создавать часть внутри класса, когда её нужно подменять (в тестах или по настройке). Если часть может меняться — принимайте её параметром \`__init__\`.
- Копировать в целое все методы части «на всякий случай». Открывайте только то, что действительно нужно.

## Как выбрать: наследование, миксин или композиция
- **Наследование** — когда верно «является», и наследник может заменить родителя везде, где тот используется. Хорошо работает в паре с абстрактным базовым классом.
- **Абстрактный класс** — когда реализаций несколько и нужно гарантировать, что каждая умеет обязательный набор методов. Общий алгоритм — в «шаблонный метод».
- **Миксин** — когда одна и та же небольшая способность (repr, сравнение, лог, экспорт) нужна многим не связанным между собой классам.
- **Композиция** — когда верно «имеет», когда части нужно заменять или когда наследование дало бы лишние методы. Если сомневаетесь — выбирайте композицию.

## Итоги
- \`from abc import ABC, abstractmethod\`: класс-наследник \`ABC\` с хотя бы одним \`@abstractmethod\` нельзя создать — \`TypeError\` при создании объекта.
- Наследник становится конкретным, когда реализует **все** абстрактные методы; список оставшихся — в \`__abstractmethods__\`.
- Абстрактное свойство: \`@property\` сверху, \`@abstractmethod\` снизу.
- Интерфейс в Python — абстрактный класс только с абстрактными методами; \`register\` добавляет виртуальных наследников; \`collections.abc\` даёт готовые ABC.
- Миксин — маленький класс без своего состояния, добавляющий одну способность; пишется слева от основного класса и вызывает \`super()\`, чтобы цепочка по MRO не прерывалась.
- \`obj.__dict__\` — словарь атрибутов объекта, удобен для универсальных миксинов.
- Композиция — «имеет»: объект хранит части и делегирует им работу; части можно передавать снаружи и заменять. \`__getattr__\` делегирует автоматически всё, чего нет у самого объекта.`,
    tasks: [
  {
    "q": "Создайте абстрактный класс Shape (наследник ABC) с абстрактным методом area() и обычным методом describe(), который возвращает строку «<имя класса>: <площадь>» (имя класса берите через type(self).__name__). Создайте два конкретных класса: Rect(w, h) и Square(side). Программа создаёт фигуры, печатает их описания и сумму площадей, а затем проверяет, что сам Shape создать нельзя.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20).\nВ следующих n строках — описание фигуры: «rect w h» или «square a» (w, h, a — целые числа от 1 до 1000).\n\nВыходные данные:\nn строк — результат describe() для каждой фигуры в порядке ввода, например «Rect: 6».\nЗатем строка «Сумма: <сумма площадей>».\nПоследняя строка — «Shape абстрактный», если попытка создать Shape() вызвала TypeError.",
    "lang": "python",
    "starter": "from abc import ABC, abstractmethod\n\n\nclass Shape(ABC):\n    pass\n",
    "solution": "from abc import ABC, abstractmethod\n\n\nclass Shape(ABC):\n    @abstractmethod\n    def area(self):\n        pass\n\n    def describe(self):\n        return f\"{type(self).__name__}: {self.area()}\"\n\n\nclass Rect(Shape):\n    def __init__(self, w, h):\n        self.w = w\n        self.h = h\n\n    def area(self):\n        return self.w * self.h\n\n\nclass Square(Shape):\n    def __init__(self, side):\n        self.side = side\n\n    def area(self):\n        return self.side ** 2\n\n\nn = int(input())\nshapes = []\nfor _ in range(n):\n    parts = input().split()\n    if parts[0] == \"rect\":\n        shapes.append(Rect(int(parts[1]), int(parts[2])))\n    else:\n        shapes.append(Square(int(parts[1])))\ntotal = 0\nfor s in shapes:\n    print(s.describe())\n    total += s.area()\nprint(f\"Сумма: {total}\")\ntry:\n    Shape()\nexcept TypeError:\n    print(\"Shape абстрактный\")",
    "method": "Shape объявляет контракт: у любой фигуры есть area(). Общий метод describe() написан один раз в базовом классе и вызывает self.area() — какой именно метод сработает, решает класс конкретного объекта. Наследники обязаны реализовать area(), иначе их нельзя создать. Попытка создать сам Shape() даёт TypeError, его мы ловим через try/except и печатаем фиксированную строку (текст сообщения Python не печатаем: он отличается в разных версиях).",
    "tests": [
      {
        "input": "2\nrect 2 3\nsquare 4",
        "expected": "Rect: 6\nSquare: 16\nСумма: 22\nShape абстрактный"
      },
      {
        "input": "1\nsquare 1",
        "expected": "Square: 1\nСумма: 1\nShape абстрактный"
      },
      {
        "input": "4\nrect 10 20\nrect 1 1\nsquare 7\nsquare 3",
        "expected": "Rect: 200\nRect: 1\nSquare: 49\nSquare: 9\nСумма: 259\nShape абстрактный"
      }
    ]
  },
  {
    "q": "Создайте абстрактный класс Animal (наследник ABC) с двумя абстрактными методами: sound() и move(). Затем создайте классы:\n- Dog(Animal): sound() возвращает «гав», move() — «бежит»;\n- Fish(Animal): только move(), возвращает «плывёт»;\n- Bird(Animal): только move(), возвращает «летит»;\n- Parrot(Bird): sound() возвращает «привет»;\n- Stone(Animal): без методов (в теле pass).\nПрограмма получает имена классов и для каждого пытается создать объект без аргументов.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10).\nВ следующих n строках — имя одного из классов: Dog, Fish, Bird, Parrot или Stone.\n\nВыходные данные:\nДля каждого имени одна строка:\n- если объект создался — «<Имя>: <sound()>, <move()>», например «Dog: гав, бежит»;\n- если возникла TypeError — «<Имя>: нельзя создать, не хватает: <методы>», где методы — отсортированные по алфавиту имена из __abstractmethods__ этого класса через запятую и пробел.",
    "lang": "python",
    "solution": "from abc import ABC, abstractmethod\n\n\nclass Animal(ABC):\n    @abstractmethod\n    def sound(self):\n        pass\n\n    @abstractmethod\n    def move(self):\n        pass\n\n\nclass Dog(Animal):\n    def sound(self):\n        return \"гав\"\n\n    def move(self):\n        return \"бежит\"\n\n\nclass Fish(Animal):\n    def move(self):\n        return \"плывёт\"\n\n\nclass Bird(Animal):\n    def move(self):\n        return \"летит\"\n\n\nclass Parrot(Bird):\n    def sound(self):\n        return \"привет\"\n\n\nclass Stone(Animal):\n    pass\n\n\nclasses = {\"Dog\": Dog, \"Fish\": Fish, \"Bird\": Bird, \"Parrot\": Parrot, \"Stone\": Stone}\nn = int(input())\nfor _ in range(n):\n    name = input().strip()\n    cls = classes[name]\n    try:\n        a = cls()\n        print(f\"{name}: {a.sound()}, {a.move()}\")\n    except TypeError:\n        missing = \", \".join(sorted(cls.__abstractmethods__))\n        print(f\"{name}: нельзя создать, не хватает: {missing}\")",
    "method": "Класс становится конкретным, только когда реализованы все абстрактные методы — неважно, в нём самом или в предках. Parrot получает move() от Bird и сам добавляет sound(), поэтому создаётся. Fish и Bird реализовали лишь половину, Stone — ничего. Множество __abstractmethods__ хранит оставшиеся абстрактные имена; оно неупорядоченное, поэтому перед печатью его сортируем.",
    "tests": [
      {
        "input": "3\nDog\nFish\nStone",
        "expected": "Dog: гав, бежит\nFish: нельзя создать, не хватает: sound\nStone: нельзя создать, не хватает: move, sound"
      },
      {
        "input": "2\nParrot\nBird",
        "expected": "Parrot: привет, летит\nBird: нельзя создать, не хватает: sound"
      },
      {
        "input": "5\nStone\nParrot\nDog\nBird\nFish",
        "expected": "Stone: нельзя создать, не хватает: move, sound\nParrot: привет, летит\nDog: гав, бежит\nBird: нельзя создать, не хватает: sound\nFish: нельзя создать, не хватает: sound"
      }
    ]
  },
  {
    "q": "Реализуйте шаблонный метод. Абстрактный класс Delivery (наследник ABC) имеет абстрактные методы title() и cost(weight) и обычный метод quote(weight), который:\n- если weight меньше или равен 0, возвращает «<title()>: ошибка веса»;\n- иначе возвращает «<title()>: <cost(weight)> руб.».\nКонкретные классы:\n- Courier: title() — «Курьер», cost = 300 + 50 * weight;\n- Post: title() — «Почта», cost = 200, если weight не больше 2, иначе 200 + 30 * (weight - 2);\n- Pickup: title() — «Самовывоз», cost = 0.\nПрограмма печатает расчёт для каждого запроса и в конце — самый дешёвый корректный вариант.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20).\nВ следующих n строках — «<способ> <вес>», где способ — courier, post или pickup, вес — целое число от -5 до 100.\n\nВыходные данные:\nn строк — результат quote(weight) для каждого запроса.\nПоследняя строка — «Дешевле всего: <результат quote>» для запроса с наименьшей стоимостью среди запросов с весом больше 0 (при равенстве — первый из них). Если таких запросов нет, выведите «Дешевле всего: нет».",
    "lang": "python",
    "solution": "from abc import ABC, abstractmethod\n\n\nclass Delivery(ABC):\n    @abstractmethod\n    def title(self):\n        pass\n\n    @abstractmethod\n    def cost(self, weight):\n        pass\n\n    def quote(self, weight):\n        if weight <= 0:\n            return f\"{self.title()}: ошибка веса\"\n        return f\"{self.title()}: {self.cost(weight)} руб.\"\n\n\nclass Courier(Delivery):\n    def title(self):\n        return \"Курьер\"\n\n    def cost(self, weight):\n        return 300 + 50 * weight\n\n\nclass Post(Delivery):\n    def title(self):\n        return \"Почта\"\n\n    def cost(self, weight):\n        if weight <= 2:\n            return 200\n        return 200 + 30 * (weight - 2)\n\n\nclass Pickup(Delivery):\n    def title(self):\n        return \"Самовывоз\"\n\n    def cost(self, weight):\n        return 0\n\n\nkinds = {\"courier\": Courier(), \"post\": Post(), \"pickup\": Pickup()}\nbest = None\nbest_text = \"нет\"\nn = int(input())\nfor _ in range(n):\n    kind, w = input().split()\n    w = int(w)\n    d = kinds[kind]\n    text = d.quote(w)\n    print(text)\n    if w > 0:\n        c = d.cost(w)\n        if best is None or c < best:\n            best = c\n            best_text = text\nprint(f\"Дешевле всего: {best_text}\")",
    "method": "Алгоритм оформления (проверка веса и формат строки) написан один раз в quote(), а различия спрятаны в двух абстрактных шагах title() и cost(). Новый способ доставки — новый маленький класс, quote() трогать не нужно. Для поиска минимума храним лучшую стоимость и строку; строгое сравнение «<» оставляет первый из равных.",
    "tests": [
      {
        "input": "3\ncourier 2\npost 5\npost 1",
        "expected": "Курьер: 400 руб.\nПочта: 290 руб.\nПочта: 200 руб.\nДешевле всего: Почта: 200 руб."
      },
      {
        "input": "2\npickup 0\ncourier -1",
        "expected": "Самовывоз: ошибка веса\nКурьер: ошибка веса\nДешевле всего: нет"
      },
      {
        "input": "4\ncourier 1\npickup 3\npost 2\npickup 1",
        "expected": "Курьер: 350 руб.\nСамовывоз: 0 руб.\nПочта: 200 руб.\nСамовывоз: 0 руб.\nДешевле всего: Самовывоз: 0 руб."
      }
    ]
  },
  {
    "q": "Создайте абстрактный класс Employee (наследник ABC) с __init__(self, name), абстрактным свойством salary (@property сверху, @abstractmethod снизу) и обычным методом card(), который возвращает «<name>: <salary>». Конкретные классы:\n- Manager(name, base): salary = base + base // 5 (оклад плюс 20% премии, целочисленно);\n- Developer(name, hours, rate): salary = hours * rate;\n- Intern(name): salary всегда 20000 (сделайте это атрибутом класса salary = 20000, а не свойством).\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20).\nВ следующих n строках — сотрудник: «manager <имя> <оклад>», «developer <имя> <часы> <ставка>» или «intern <имя>». Имя — одно слово, числа — целые от 0 до 1000000.\n\nВыходные данные:\nn строк — результат card() каждого сотрудника в порядке ввода.\nПоследняя строка — «Фонд: <сумма всех зарплат>».",
    "lang": "python",
    "solution": "from abc import ABC, abstractmethod\n\n\nclass Employee(ABC):\n    def __init__(self, name):\n        self.name = name\n\n    @property\n    @abstractmethod\n    def salary(self):\n        pass\n\n    def card(self):\n        return f\"{self.name}: {self.salary}\"\n\n\nclass Manager(Employee):\n    def __init__(self, name, base):\n        super().__init__(name)\n        self.base = base\n\n    @property\n    def salary(self):\n        return self.base + self.base // 5\n\n\nclass Developer(Employee):\n    def __init__(self, name, hours, rate):\n        super().__init__(name)\n        self.hours = hours\n        self.rate = rate\n\n    @property\n    def salary(self):\n        return self.hours * self.rate\n\n\nclass Intern(Employee):\n    salary = 20000\n\n\nstaff = []\nn = int(input())\nfor _ in range(n):\n    p = input().split()\n    if p[0] == \"manager\":\n        staff.append(Manager(p[1], int(p[2])))\n    elif p[0] == \"developer\":\n        staff.append(Developer(p[1], int(p[2]), int(p[3])))\n    else:\n        staff.append(Intern(p[1]))\ntotal = 0\nfor e in staff:\n    print(e.card())\n    total += e.salary\nprint(f\"Фонд: {total}\")",
    "method": "Абстрактное свойство объявляется сочетанием @property и @abstractmethod, причём @abstractmethod ближе к def. Наследник закрывает требование своим свойством (Manager, Developer) или просто атрибутом класса с тем же именем (Intern) — ABC проверяет только, что имя переопределено. Метод card() обращается к self.salary без скобок и одинаково работает для всех вариантов.",
    "tests": [
      {
        "input": "3\nmanager Ира 100000\ndeveloper Олег 160 900\nintern Петя",
        "expected": "Ира: 120000\nОлег: 144000\nПетя: 20000\nФонд: 284000"
      },
      {
        "input": "1\nintern Аня",
        "expected": "Аня: 20000\nФонд: 20000"
      },
      {
        "input": "4\ndeveloper Лиза 10 1000\nmanager Иван 99999\nintern Таня\nmanager Глеб 0",
        "expected": "Лиза: 10000\nИван: 119998\nТаня: 20000\nГлеб: 0\nФонд: 149998"
      }
    ]
  },
  {
    "q": "Напишите миксин ReprMixin с методом __repr__, который возвращает строку «<ИмяКласса>(<поле>=<repr значения>, ...)»: поля и значения берутся из self.__dict__ в порядке их создания, пары разделяются запятой и пробелом. Подмешайте его к двум классам без своего __repr__:\n- Point(x, y) — целые координаты;\n- Product(title, price) — название (строка) и цена (целое число).\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10).\nВ следующих n строках — «point x y» или «product <название> <цена>» (название — одно слово, числа целые).\n\nВыходные данные:\nn строк — repr каждого объекта (выводите через print(repr(obj))).\nПоследняя строка — список всех объектов, напечатанный одной командой print(список).",
    "lang": "python",
    "solution": "class ReprMixin:\n    def __repr__(self):\n        parts = []\n        for name, value in self.__dict__.items():\n            parts.append(f\"{name}={value!r}\")\n        return f\"{type(self).__name__}({', '.join(parts)})\"\n\n\nclass Point(ReprMixin):\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\n\nclass Product(ReprMixin):\n    def __init__(self, title, price):\n        self.title = title\n        self.price = price\n\n\nobjs = []\nn = int(input())\nfor _ in range(n):\n    p = input().split()\n    if p[0] == \"point\":\n        objs.append(Point(int(p[1]), int(p[2])))\n    else:\n        objs.append(Product(p[1], int(p[2])))\nfor o in objs:\n    print(repr(o))\nprint(objs)",
    "method": "Миксин не знает, к какому классу его подмешают: имя берёт через type(self).__name__, а поля — из словаря атрибутов self.__dict__ (порядок ключей совпадает с порядком присваивания в __init__). Модификатор !r ставит строки в кавычки, а числа оставляет как есть. print(список) вызывает repr для каждого элемента — то есть метод из миксина.",
    "tests": [
      {
        "input": "2\npoint 1 2\nproduct Чай 120",
        "expected": "Point(x=1, y=2)\nProduct(title='Чай', price=120)\n[Point(x=1, y=2), Product(title='Чай', price=120)]"
      },
      {
        "input": "1\npoint -5 0",
        "expected": "Point(x=-5, y=0)\n[Point(x=-5, y=0)]"
      },
      {
        "input": "3\nproduct Кофе 450\nproduct Сахар 90\npoint 10 20",
        "expected": "Product(title='Кофе', price=450)\nProduct(title='Сахар', price=90)\nPoint(x=10, y=20)\n[Product(title='Кофе', price=450), Product(title='Сахар', price=90), Point(x=10, y=20)]"
      }
    ]
  },
  {
    "q": "Соберите хранилище из основного класса и двух миксинов, которые дополняют метод save через super().\n- Storage: в __init__ создаёт пустой словарь self.data; save(key, value) записывает значение и возвращает «OK»; get(key) возвращает значение или «нет».\n- LogMixin: save(key, value) печатает «LOG save <key>» и возвращает результат super().save(key, value).\n- ValidateMixin: save(key, value) выбрасывает ValueError(\"пустое значение\"), если value — пустая строка; иначе возвращает super().save(key, value.strip()).\n- SmartStorage(LogMixin, ValidateMixin, Storage) — без своего кода.\n\nВходные данные:\nНесколько строк-команд, последняя — «end»:\n- «save <ключ> <значение>» — значение может быть пустым (строка тогда выглядит как «save <ключ>»); ключ — одно слово, значение — одно слово;\n- «get <ключ>».\n\nВыходные данные:\nДля save — сначала строка лога от LogMixin, затем «OK» или «Ошибка: пустое значение».\nДля get — значение или «нет».\nПоследняя строка — имена классов из SmartStorage.__mro__ через « -> ».",
    "lang": "python",
    "solution": "class Storage:\n    def __init__(self):\n        self.data = {}\n\n    def save(self, key, value):\n        self.data[key] = value\n        return \"OK\"\n\n    def get(self, key):\n        return self.data.get(key, \"нет\")\n\n\nclass LogMixin:\n    def save(self, key, value):\n        print(f\"LOG save {key}\")\n        return super().save(key, value)\n\n\nclass ValidateMixin:\n    def save(self, key, value):\n        if value == \"\":\n            raise ValueError(\"пустое значение\")\n        return super().save(key, value.strip())\n\n\nclass SmartStorage(LogMixin, ValidateMixin, Storage):\n    pass\n\n\ns = SmartStorage()\nwhile True:\n    line = input()\n    if line == \"end\":\n        break\n    p = line.split()\n    if p[0] == \"save\":\n        value = p[2] if len(p) > 2 else \"\"\n        try:\n            print(s.save(p[1], value))\n        except ValueError as e:\n            print(f\"Ошибка: {e}\")\n    else:\n        print(s.get(p[1]))\nnames = []\nfor k in SmartStorage.__mro__:\n    names.append(k.__name__)\nprint(\" -> \".join(names))",
    "method": "Вызов s.save идёт по MRO: SmartStorage -> LogMixin -> ValidateMixin -> Storage. LogMixin печатает строку и передаёт вызов дальше через super(); ValidateMixin проверяет значение и тоже передаёт дальше; Storage записывает. Поэтому лог печатается даже для ошибочного значения: исключение возникает уже после печати, в следующем звене цепочки. Миксины стоят слева от Storage — иначе его save нашёлся бы первым.",
    "tests": [
      {
        "input": "save a 1\nget a\nget b\nend",
        "expected": "LOG save a\nOK\n1\nнет\nSmartStorage -> LogMixin -> ValidateMixin -> Storage -> object"
      },
      {
        "input": "save x\nsave x 5\nget x\nend",
        "expected": "LOG save x\nОшибка: пустое значение\nLOG save x\nOK\n5\nSmartStorage -> LogMixin -> ValidateMixin -> Storage -> object"
      },
      {
        "input": "save k hello\nsave k\nsave m world\nget k\nget m\nend",
        "expected": "LOG save k\nOK\nLOG save k\nОшибка: пустое значение\nLOG save m\nOK\nhello\nworld\nSmartStorage -> LogMixin -> ValidateMixin -> Storage -> object"
      }
    ]
  },
  {
    "q": "Напишите миксин ComparableMixin с методами __eq__ и __lt__, которые сравнивают объекты по результату их метода sort_key(). Создайте класс Version(ComparableMixin) с атрибутом text (строка вида «1.10.2») и методом sort_key(), который возвращает список чисел из частей строки, разделённых точкой. Сравнение должно быть «числовым»: 1.2 меньше 1.10.\n\nВходные данные:\nВ первой строке — целое число n (от 2 до 20).\nВ следующих n строках — номер версии: от 1 до 4 целых неотрицательных чисел через точку.\n\nВыходные данные:\nПервая строка — версии в порядке возрастания через пробел (используйте sorted со списком объектов; для одинаковых версий порядок как во вводе).\nВторая строка — «Новейшая: <версия>».\nТретья строка — «Повторы: Да», если среди версий есть хотя бы две равные (по ==), иначе «Повторы: Нет».",
    "lang": "python",
    "solution": "class ComparableMixin:\n    def __eq__(self, other):\n        return self.sort_key() == other.sort_key()\n\n    def __lt__(self, other):\n        return self.sort_key() < other.sort_key()\n\n\nclass Version(ComparableMixin):\n    def __init__(self, text):\n        self.text = text\n\n    def sort_key(self):\n        parts = []\n        for p in self.text.split(\".\"):\n            parts.append(int(p))\n        return parts\n\n\nn = int(input())\nvs = []\nfor _ in range(n):\n    vs.append(Version(input().strip()))\nordered = sorted(vs)\ntexts = []\nfor v in ordered:\n    texts.append(v.text)\nprint(\" \".join(texts))\nprint(f\"Новейшая: {ordered[-1].text}\")\ndup = False\nfor i in range(len(ordered) - 1):\n    if ordered[i] == ordered[i + 1]:\n        dup = True\nprint(\"Повторы: Да\" if dup else \"Повторы: Нет\")",
    "method": "Миксин требует от класса одну вещь — метод sort_key() — и даёт взамен операторы сравнения. sorted использует только «<», то есть __lt__ из миксина. Ключ — список чисел, а списки сравниваются поэлементно, поэтому [1, 2] < [1, 10], хотя строка «1.2» больше «1.10». После сортировки равные версии стоят рядом, так что повторы достаточно искать среди соседей.",
    "tests": [
      {
        "input": "3\n1.10\n1.2\n1.9.1",
        "expected": "1.2 1.9.1 1.10\nНовейшая: 1.10\nПовторы: Нет"
      },
      {
        "input": "4\n2.0\n0.9\n2.0\n1.0.5",
        "expected": "0.9 1.0.5 2.0 2.0\nНовейшая: 2.0\nПовторы: Да"
      },
      {
        "input": "2\n10.0.0.1\n9.99",
        "expected": "9.99 10.0.0.1\nНовейшая: 10.0.0.1\nПовторы: Нет"
      }
    ]
  },
  {
    "q": "Используйте композицию. Класс Engine хранит флаг running (сначала False) и имеет методы start() и stop(). Класс Tank(capacity, fuel) хранит ёмкость и текущее топливо и имеет методы use(liters) и refuel(liters). Класс Car(capacity, fuel) создаёт внутри себя Engine и Tank, хранит пробег и выполняет команды, поручая работу своим частям:\n- start — «двигатель запущен» или «уже запущен»;\n- stop — «двигатель остановлен» или «уже остановлен»;\n- drive <км> — расход 1 литр на каждые 10 км (км кратно 10). Если двигатель не запущен — «сначала запустите двигатель»; если топлива не хватает — «мало топлива»; иначе топливо списывается, пробег растёт и выводится «проехали <км> км, осталось <топливо> л»;\n- refuel <л> — заливается столько, сколько помещается (не больше ёмкости), выводится «заправлено <сколько залили> л».\n\nВходные данные:\nПервая строка — два целых числа: ёмкость бака и начальное топливо (0 ≤ топливо ≤ ёмкость ≤ 200).\nДалее строки-команды (start, stop, drive <км>, refuel <л>; числа — целые от 0 до 1000), последняя строка — «end».\n\nВыходные данные:\nПо одной строке на каждую команду (тексты — как выше).\nПоследняя строка — «Пробег: <км>».",
    "lang": "python",
    "solution": "class Engine:\n    def __init__(self):\n        self.running = False\n\n    def start(self):\n        if self.running:\n            return \"уже запущен\"\n        self.running = True\n        return \"двигатель запущен\"\n\n    def stop(self):\n        if not self.running:\n            return \"уже остановлен\"\n        self.running = False\n        return \"двигатель остановлен\"\n\n\nclass Tank:\n    def __init__(self, capacity, fuel):\n        self.capacity = capacity\n        self.fuel = fuel\n\n    def use(self, liters):\n        if liters > self.fuel:\n            return False\n        self.fuel -= liters\n        return True\n\n    def refuel(self, liters):\n        added = min(liters, self.capacity - self.fuel)\n        self.fuel += added\n        return added\n\n\nclass Car:\n    def __init__(self, capacity, fuel):\n        self.engine = Engine()\n        self.tank = Tank(capacity, fuel)\n        self.mileage = 0\n\n    def start(self):\n        return self.engine.start()\n\n    def stop(self):\n        return self.engine.stop()\n\n    def drive(self, km):\n        if not self.engine.running:\n            return \"сначала запустите двигатель\"\n        if not self.tank.use(km // 10):\n            return \"мало топлива\"\n        self.mileage += km\n        return f\"проехали {km} км, осталось {self.tank.fuel} л\"\n\n    def refuel(self, liters):\n        return f\"заправлено {self.tank.refuel(liters)} л\"\n\n\ncap, fuel = map(int, input().split())\ncar = Car(cap, fuel)\nwhile True:\n    line = input()\n    if line == \"end\":\n        break\n    p = line.split()\n    if p[0] == \"start\":\n        print(car.start())\n    elif p[0] == \"stop\":\n        print(car.stop())\n    elif p[0] == \"drive\":\n        print(car.drive(int(p[1])))\n    else:\n        print(car.refuel(int(p[1])))\nprint(f\"Пробег: {car.mileage}\")",
    "method": "Машина «имеет» двигатель и бак, а не «является» ими. Car создаёт части в __init__ и делегирует им работу: состояние двигателя знает Engine, остаток топлива — Tank. Car только связывает части: проверяет двигатель, просит бак списать топливо и обновляет пробег. Метод use возвращает True/False, чтобы Car мог понять, хватило ли топлива, не заглядывая внутрь бака.",
    "tests": [
      {
        "input": "50 10\ndrive 50\nstart\ndrive 50\ndrive 100\nrefuel 100\nstart\nstop\nend",
        "expected": "сначала запустите двигатель\nдвигатель запущен\nпроехали 50 км, осталось 5 л\nмало топлива\nзаправлено 45 л\nуже запущен\nдвигатель остановлен\nПробег: 50"
      },
      {
        "input": "20 20\nstart\ndrive 200\ndrive 10\nrefuel 5\nstop\nstop\nend",
        "expected": "двигатель запущен\nпроехали 200 км, осталось 0 л\nмало топлива\nзаправлено 5 л\nдвигатель остановлен\nуже остановлен\nПробег: 200"
      },
      {
        "input": "100 0\nrefuel 30\nstart\ndrive 300\ndrive 0\nend",
        "expected": "заправлено 30 л\nдвигатель запущен\nпроехали 300 км, осталось 0 л\nпроехали 0 км, осталось 0 л\nПробег: 300"
      }
    ]
  },
  {
    "q": "Совместите композицию и абстрактный класс («стратегия»). Абстрактный класс Discount (наследник ABC) имеет абстрактный метод apply(total). Реализации:\n- NoDiscount — возвращает total без изменений;\n- Percent(p) — total * (100 - p) // 100;\n- Fixed(s) — total - s, но не меньше 0;\n- Threshold(limit, p) — если total не меньше limit, то total * (100 - p) // 100, иначе total.\nКласс Order хранит список цен и объект скидки (сначала NoDiscount()); метод add(price) добавляет цену, set_discount(d) заменяет скидку, total() возвращает итог со скидкой.\n\nВходные данные:\nСтроки-команды, последняя — «end»:\n- «add <цена>» — добавить позицию (целое число от 1 до 100000);\n- «discount none», «discount percent <p>», «discount fixed <s>», «discount threshold <limit> <p>» — заменить скидку (целые числа, 0 ≤ p ≤ 100);\n- «total» — вывести итог.\n\nВыходные данные:\nДля каждой команды total — одна строка «Итого: <сумма>». Другие команды ничего не печатают.",
    "lang": "python",
    "solution": "from abc import ABC, abstractmethod\n\n\nclass Discount(ABC):\n    @abstractmethod\n    def apply(self, total):\n        pass\n\n\nclass NoDiscount(Discount):\n    def apply(self, total):\n        return total\n\n\nclass Percent(Discount):\n    def __init__(self, p):\n        self.p = p\n\n    def apply(self, total):\n        return total * (100 - self.p) // 100\n\n\nclass Fixed(Discount):\n    def __init__(self, s):\n        self.s = s\n\n    def apply(self, total):\n        return max(0, total - self.s)\n\n\nclass Threshold(Discount):\n    def __init__(self, limit, p):\n        self.limit = limit\n        self.p = p\n\n    def apply(self, total):\n        if total >= self.limit:\n            return total * (100 - self.p) // 100\n        return total\n\n\nclass Order:\n    def __init__(self):\n        self.items = []\n        self.discount = NoDiscount()\n\n    def add(self, price):\n        self.items.append(price)\n\n    def set_discount(self, d):\n        self.discount = d\n\n    def total(self):\n        return self.discount.apply(sum(self.items))\n\n\norder = Order()\nwhile True:\n    line = input()\n    if line == \"end\":\n        break\n    p = line.split()\n    if p[0] == \"add\":\n        order.add(int(p[1]))\n    elif p[0] == \"total\":\n        print(f\"Итого: {order.total()}\")\n    else:\n        kind = p[1]\n        if kind == \"none\":\n            order.set_discount(NoDiscount())\n        elif kind == \"percent\":\n            order.set_discount(Percent(int(p[2])))\n        elif kind == \"fixed\":\n            order.set_discount(Fixed(int(p[2])))\n        else:\n            order.set_discount(Threshold(int(p[2]), int(p[3])))",
    "method": "Order не знает, какие бывают скидки: он хранит объект-стратегию и вызывает у него apply(). Абстрактный класс Discount фиксирует контракт для всех стратегий. Скидку можно заменить в любой момент, и Order при этом не меняется — в этом сила композиции. Новая скидка — это новый маленький класс.",
    "tests": [
      {
        "input": "add 500\nadd 300\ntotal\ndiscount percent 10\ntotal\ndiscount fixed 1000\ntotal\nend",
        "expected": "Итого: 800\nИтого: 720\nИтого: 0"
      },
      {
        "input": "add 100\ndiscount threshold 150 50\ntotal\nadd 100\ntotal\ndiscount none\ntotal\nend",
        "expected": "Итого: 100\nИтого: 100\nИтого: 200"
      },
      {
        "input": "total\nadd 999\ndiscount percent 33\ntotal\ndiscount threshold 999 100\ntotal\nend",
        "expected": "Итого: 0\nИтого: 669\nИтого: 0"
      }
    ]
  },
  {
    "q": "Сделайте класс SafeList, который хранит обычный список в атрибуте self.items (композиция) и через __getattr__ делегирует ему только разрешённые методы: append, pop, sort, count, index, reverse. Для любого другого имени __getattr__ выбрасывает AttributeError с текстом «метод <имя> запрещён». Программа выполняет команды, получая метод по имени через встроенную функцию getattr(объект, имя).\n\nВходные данные:\nСтроки-команды, последняя — «end». Каждая команда — имя метода и, возможно, целые аргументы через пробел, например «append 5», «insert 0 3», «sort», «count 5». Команда «show» печатает список. Гарантируется, что pop и index вызываются корректно (список не пуст, элемент есть).\n\nВыходные данные:\nДля show — список, напечатанный через print(self.items).\nДля разрешённого метода — его результат, если он не None (например, у pop, count, index); если результат None — ничего.\nДля запрещённого метода — «Ошибка: метод <имя> запрещён».",
    "lang": "python",
    "solution": "class SafeList:\n    ALLOWED = (\"append\", \"pop\", \"sort\", \"count\", \"index\", \"reverse\")\n\n    def __init__(self):\n        self.items = []\n\n    def __getattr__(self, name):\n        if name in SafeList.ALLOWED:\n            return getattr(self.items, name)\n        raise AttributeError(f\"метод {name} запрещён\")\n\n\nsl = SafeList()\nwhile True:\n    line = input()\n    if line == \"end\":\n        break\n    p = line.split()\n    if p[0] == \"show\":\n        print(sl.items)\n        continue\n    args = []\n    for a in p[1:]:\n        args.append(int(a))\n    try:\n        method = getattr(sl, p[0])\n    except AttributeError as e:\n        print(f\"Ошибка: {e}\")\n        continue\n    result = method(*args)\n    if result is not None:\n        print(result)",
    "method": "SafeList «имеет» список и открывает наружу только часть его методов. __getattr__ вызывается, лишь когда атрибут не найден обычным способом: items и ALLOWED находятся сразу, а append, insert, clear и прочие попадают в __getattr__. Разрешённые имена мы отдаём списку через getattr(self.items, name) — получаем связанный метод списка, — остальные отклоняем исключением AttributeError. Ловим исключение именно при получении метода, а вызываем его уже вне try.",
    "tests": [
      {
        "input": "append 5\nappend 3\ninsert 0 1\nsort\nshow\npop\nend",
        "expected": "Ошибка: метод insert запрещён\n[3, 5]\n5"
      },
      {
        "input": "append 2\nappend 2\nappend 7\ncount 2\nindex 7\nclear\nreverse\nshow\nend",
        "expected": "2\n2\nОшибка: метод clear запрещён\n[7, 2, 2]"
      },
      {
        "input": "remove 1\nappend 10\npop\nshow\nend",
        "expected": "Ошибка: метод remove запрещён\n10\n[]"
      }
    ]
  }
],
    quiz: [
  {
    "q": "Что произойдёт при попытке создать объект класса-наследника ABC, у которого остался нереализованный метод с @abstractmethod?",
    "o": [
      "Объект создастся, ошибка будет при вызове метода",
      "Возникнет TypeError при создании объекта",
      "Возникнет NotImplementedError при создании объекта",
      "Python молча пропустит метод"
    ],
    "a": 1,
    "e": "ABC проверяет абстрактные методы в момент создания объекта и выбрасывает TypeError, если хотя бы один не реализован."
  },
  {
    "q": "Класс Shape наследуется от ABC и не содержит ни одного абстрактного метода. Можно ли выполнить Shape()?",
    "o": [
      "Нет, наследники ABC никогда нельзя создавать",
      "Только с аргументами",
      "Да, запрет появляется только при наличии абстрактных методов",
      "Нет, нужно сначала вызвать register"
    ],
    "a": 2,
    "e": "Наследование от ABC само по себе ничего не запрещает: запрещает наличие нереализованных абстрактных методов."
  },
  {
    "q": "Как правильно объявить абстрактное свойство?",
    "o": [
      "@abstractmethod сверху, @property снизу",
      "@property сверху, @abstractmethod непосредственно над def",
      "Только через abstractproperty",
      "Свойства не могут быть абстрактными"
    ],
    "a": 1,
    "e": "@abstractmethod должен быть самым нижним (ближайшим к функции) декоратором; abstractproperty устарел."
  },
  {
    "q": "Что хранится в атрибуте класса __abstractmethods__?",
    "o": [
      "Имена ещё не реализованных абстрактных методов",
      "Все методы класса",
      "Список родительских классов",
      "Код абстрактных методов в виде строк"
    ],
    "a": 0,
    "e": "Это неизменяемое множество имён абстрактных методов, которые класс ещё не реализовал. Пустое множество — класс конкретный."
  },
  {
    "q": "Что делает метод register у абстрактного класса: Printable.register(Ticket)?",
    "o": [
      "Проверяет, что в Ticket есть все методы Printable",
      "Копирует методы Printable в Ticket",
      "Объявляет Ticket виртуальным наследником: isinstance вернёт True, но методы не проверяются",
      "Делает Ticket абстрактным"
    ],
    "a": 2,
    "e": "Регистрация — обещание программиста. Python ничего не проверяет, просто isinstance/issubclass начинают возвращать True."
  },
  {
    "q": "Какое описание лучше всего подходит миксину?",
    "o": [
      "Большой базовый класс со всеми данными программы",
      "Небольшой класс без своего состояния, добавляющий одну способность через множественное наследование",
      "Класс, который нельзя наследовать",
      "Любой класс с методом __init__"
    ],
    "a": 1,
    "e": "Миксин добавляет одну узкую способность (repr, сравнение, лог) и не предназначен для самостоятельного использования."
  },
  {
    "q": "class S(LogMixin, Storage): ... — в обоих классах есть save, а LogMixin.save вызывает super().save(...). Что вызовется при S().save(...)?",
    "o": [
      "Только Storage.save",
      "Только LogMixin.save",
      "Сначала Storage.save, потом LogMixin.save",
      "Сначала LogMixin.save, затем через super() — Storage.save"
    ],
    "a": 3,
    "e": "MRO: S -> LogMixin -> Storage. LogMixin.save найден первым, а super() передаёт вызов следующему классу в MRO."
  },
  {
    "q": "Куда принято ставить миксины в списке родителей?",
    "o": [
      "Левее основного класса",
      "Правее основного класса",
      "Порядок не имеет значения",
      "Миксин нельзя ставить в один список с основным классом"
    ],
    "a": 0,
    "e": "Тогда методы миксинов стоят в MRO раньше и могут дополнить метод основного класса через super()."
  },
  {
    "q": "Какое отношение описывает композиция?",
    "o": [
      "«является» (is-a)",
      "«имеет» (has-a): объект хранит другие объекты и поручает им работу",
      "«наследует от нескольких родителей»",
      "«не связан ни с чем»"
    ],
    "a": 1,
    "e": "Машина имеет двигатель — это композиция. «Является» — признак наследования."
  },
  {
    "q": "Когда вызывается метод __getattr__(self, name)?",
    "o": [
      "При каждом обращении к любому атрибуту",
      "Только при записи атрибута",
      "Только когда атрибут не найден обычным способом",
      "Только для магических методов вроде __len__"
    ],
    "a": 2,
    "e": "__getattr__ — запасной вариант: он срабатывает, когда атрибута нет ни в объекте, ни в классе, ни в родителях. Поэтому им удобно делегировать работу части."
  }
]
  },
  {
    id: "pya-7-6",
    body: `## О чём этот урок
Это урок-знакомство с двумя механизмами, на которых держится объектная модель Python: **дескрипторами** и **метаклассами**. Вы пользовались ими с первого урока про классы, сами того не зная: \`property\` — это дескриптор, обычные методы работают благодаря дескрипторам, а каждый класс создаётся метаклассом \`type\`. В прошлом уроке мы уже встретили один метакласс — \`ABCMeta\`, который стоит за \`ABC\` и запрещает создавать абстрактные классы.

Цель этого урока — понять, **как это работает**, и научиться писать простые дескрипторы и метаклассы. Более глубокое погружение (тонкости поиска атрибутов, динамическое изменение классов, интроспекция) ждёт вас в уроке pya-13-3.

## Подготовка: где живут атрибуты
У каждого обычного объекта есть словарь атрибутов \`__dict__\` (вы видели его в прошлом уроке), и у **класса** тоже есть свой \`__dict__\` — там лежат методы и атрибуты класса.

\`\`\`python
class Counter:
    step = 1                     # атрибут класса

    def __init__(self):
        self.value = 0           # атрибут экземпляра

    def inc(self):
        self.value += self.step


c = Counter()
print(c.__dict__)                  # {'value': 0}
print("step" in Counter.__dict__)  # True
print("inc" in Counter.__dict__)   # True
print("step" in c.__dict__)        # False
print(c.step)                      # 1 — найден в классе
\`\`\`

Когда вы пишете \`c.step\`, Python сначала смотрит в \`c.__dict__\`, а не найдя — в класс и его родителей (по MRO). Так вы привыкли думать об атрибутах. Но есть важное исключение: если найденный **в классе** объект — **дескриптор**, Python не возвращает его как есть, а вызывает его специальный метод. Об этом и пойдёт речь.

## Дескрипторы
**Дескриптор** — это объект, который хранится как **атрибут класса** и управляет тем, что происходит при чтении, записи или удалении одноимённого атрибута у экземпляров. Дескриптором объект делает наличие хотя бы одного из методов **протокола дескрипторов**:

- \`__get__(self, instance, owner)\` — вызывается при чтении \`obj.attr\`. \`instance\` — экземпляр, через который читают (или \`None\`, если читают через сам класс: \`Класс.attr\`), \`owner\` — класс-владелец;
- \`__set__(self, instance, value)\` — при записи \`obj.attr = value\`;
- \`__delete__(self, instance)\` — при удалении \`del obj.attr\`.

Здесь \`self\` — сам дескриптор (один объект на весь класс), а \`instance\` — конкретный экземпляр, с которым сейчас работают.

### Первый дескриптор
Начнём с самого простого: дескриптор, который при каждом чтении возвращает значение, вычисленное по экземпляру.

\`\`\`python
class Upper:
    def __get__(self, instance, owner):
        if instance is None:          # обращение через класс
            return self
        return instance.name.upper()


class Person:
    loud = Upper()                    # дескриптор — атрибут КЛАССА

    def __init__(self, name):
        self.name = name


p = Person("ann")
print(p.loud)                  # ANN — вызван Upper.__get__(дескриптор, p, Person)
p.name = "bob"
print(p.loud)                  # BOB
print(type(Person.loud).__name__)   # Upper — через класс вернули сам дескриптор
\`\`\`

Строка \`p.loud\` превратилась в вызов \`Upper.__get__(дескриптор, p, Person)\`. Проверка \`if instance is None: return self\` — общепринятая договорённость: при обращении через класс дескриптор возвращает сам себя.

Дескриптор работает, **только если он атрибут класса**. Если положить его в атрибут экземпляра (\`self.loud = Upper()\` внутри \`__init__\`), никакой магии не будет — вы получите просто объект \`Upper\`.

### Дескриптор данных: проверка значения
Главное практическое применение — **повторно используемая проверка атрибутов**. Вспомните \`property\` с сеттером: она проверяет одно поле. Если одинаковая проверка нужна для пяти полей, пришлось бы писать пять почти одинаковых свойств. Дескриптор пишется один раз:

\`\`\`python
class Positive:
    def __init__(self, name):
        self.name = name                       # ключ в __dict__ экземпляра

    def __get__(self, instance, owner):
        if instance is None:
            return self
        return instance.__dict__[self.name]

    def __set__(self, instance, value):
        if value <= 0:
            raise ValueError(f"{self.name} должно быть > 0")
        instance.__dict__[self.name] = value

    def __delete__(self, instance):
        raise AttributeError(f"{self.name} удалять нельзя")


class Product:
    price = Positive("price")
    qty = Positive("qty")

    def __init__(self, price, qty):
        self.price = price                     # вызывает Positive.__set__
        self.qty = qty


p = Product(100, 3)
print(p.price * p.qty)       # 300
try:
    p.qty = -1
except ValueError as e:
    print(e)                 # qty должно быть > 0
try:
    del p.price
except AttributeError as e:
    print(e)                 # price удалять нельзя
print(p.__dict__)            # {'price': 100, 'qty': 3}
\`\`\`

Обратите внимание на две вещи.

- Проверка срабатывает и в \`__init__\`: строка \`self.price = price\` — это обычная запись атрибута, и она проходит через \`__set__\`. Поэтому создать товар с отрицательной ценой тоже нельзя.
- Значение хранится в \`instance.__dict__\` — в словаре **конкретного экземпляра**, а не в дескрипторе.

### Главная ошибка: хранить значение в дескрипторе
Дескриптор — один объект на весь класс. Если хранить значение в \`self.value\`, все экземпляры будут делить одно значение:

\`\`\`python
class BadField:
    def __get__(self, instance, owner):
        return self.value

    def __set__(self, instance, value):
        self.value = value                 # ОШИБКА: общее для всех


class Box:
    size = BadField()


a = Box()
b = Box()
a.size = 10
b.size = 99
print(a.size)    # 99 — значение «утекло» из b в a!
\`\`\`

Правило: данные экземпляра храните в экземпляре (\`instance.__dict__[ключ]\`), а в дескрипторе — только настройки (имя, границы, тип).

### __set_name__: дескриптор узнаёт своё имя
В примере с \`Positive\` имя приходилось повторять дважды: \`price = Positive("price")\`. Метод \`__set_name__(self, owner, name)\` избавляет от этого. Python вызывает его автоматически **при создании класса** для каждого атрибута класса, у которого такой метод есть, и передаёт класс-владелец и имя атрибута:

\`\`\`python
class Field:
    def __set_name__(self, owner, name):
        self.name = name
        print(f"поле {name} в классе {owner.__name__}")

    def __get__(self, instance, owner):
        if instance is None:
            return self
        return instance.__dict__.get(self.name, "<пусто>")

    def __set__(self, instance, value):
        instance.__dict__[self.name] = str(value).strip()


class User:              # при создании класса печатается:
    login = Field()      # поле login в классе User
    email = Field()      # поле email в классе User


u = User()
u.login = "  ann  "
print(repr(u.login))     # 'ann'
print(u.email)           # <пусто>
\`\`\`

\`__set_name__\` срабатывает только для атрибутов, записанных в теле класса. Если добавить дескриптор позже (\`User.phone = Field()\`), метод сам не вызовется.

Дескриптор может принимать и настройки. Вот проверка типа, пригодная для любого поля любого класса:

\`\`\`python
class Typed:
    def __init__(self, kind):
        self.kind = kind

    def __set_name__(self, owner, name):
        self.name = name

    def __get__(self, instance, owner):
        if instance is None:
            return self
        return instance.__dict__[self.name]

    def __set__(self, instance, value):
        if not isinstance(value, self.kind):
            raise TypeError(f"{self.name}: ожидается {self.kind.__name__}")
        instance.__dict__[self.name] = value


class Book:
    title = Typed(str)
    pages = Typed(int)

    def __init__(self, title, pages):
        self.title = title
        self.pages = pages


b = Book("Дюна", 412)
try:
    b.pages = "много"
except TypeError as e:
    print(e)             # pages: ожидается int
\`\`\`

### Дескрипторы данных и не-данных
Дескрипторы делятся на два вида, и от вида зависит, кто «главнее» — дескриптор или словарь экземпляра.

- **Дескриптор данных** (data descriptor) — есть \`__set__\` или \`__delete__\`. Он **главнее** \`__dict__\` экземпляра: чтение всегда идёт через \`__get__\`, даже если в \`__dict__\` лежит значение с тем же именем. Так работают \`Positive\`, \`Typed\` и \`property\`.
- **Дескриптор не-данных** (non-data descriptor) — есть только \`__get__\`. Он **уступает** \`__dict__\` экземпляра: если там есть ключ с тем же именем, возвращается значение из словаря, а \`__get__\` не вызывается.

Итоговый порядок поиска при чтении \`obj.attr\`:

\`\`\`text
1. дескриптор ДАННЫХ в классе (и его родителях)  -> его __get__
2. obj.__dict__["attr"]                           -> значение экземпляра
3. дескриптор НЕ-данных или обычный атрибут класса -> __get__ или само значение
4. ничего не найдено                              -> __getattr__ или AttributeError
\`\`\`

Правило «не-данных уступает экземпляру» — не недостаток, а полезный инструмент. На нём строится **ленивое вычисление с кешем**: в первый раз \`__get__\` считает значение и кладёт его в \`__dict__\` экземпляра под тем же именем, а все следующие чтения берут готовое значение из словаря, и дескриптор больше не вызывается.

\`\`\`python
class Lazy:
    def __init__(self, func):
        self.func = func
        self.name = func.__name__

    def __get__(self, instance, owner):
        if instance is None:
            return self
        value = self.func(instance)              # считаем один раз
        instance.__dict__[self.name] = value     # кешируем в экземпляре
        return value


class Report:
    def __init__(self, numbers):
        self.numbers = numbers

    @Lazy
    def total(self):
        print("считаю...")
        return sum(self.numbers)


r = Report([1, 2, 3])
print(r.total)    # считаю...  затем 6
print(r.total)    # 6 — уже из r.__dict__, функция не вызывалась
\`\`\`

Запись \`@Lazy\` над функцией — это декоратор (вы их знаете из блока 2): \`total = Lazy(total)\`. Так что в классе лежит объект \`Lazy\` — дескриптор. В стандартной библиотеке есть готовый аналог: \`functools.cached_property\`.

### Вы уже пользовались дескрипторами
- **\`property\`** — встроенный дескриптор данных. \`@property\` создаёт объект с \`__get__\`, а \`.setter\` добавляет ему \`__set__\`. Всё, что вы делали через свойства, — частный случай дескрипторов.
- **Методы.** Обычная функция — дескриптор не-данных: у неё есть \`__get__\`. Когда вы пишете \`obj.method\`, функция из класса через \`__get__\` превращается в **связанный метод** (bound method), который помнит \`obj\` и подставит его как \`self\`. Поэтому \`self\` передаётся сам.

\`\`\`python
class Greeter:
    def hello(self):
        return "привет"


g = Greeter()
f = Greeter.__dict__["hello"]           # «сырая» функция из класса
print(type(f).__name__)                 # function
bound = f.__get__(g, Greeter)           # то, что делает Python при g.hello
print(type(bound).__name__)             # method
print(bound())                          # привет
\`\`\`

### Когда писать дескриптор
- Одна и та же логика нужна многим атрибутам многих классов (проверка типа, диапазона, формата, преобразование значения) — дескриптор вместо копий \`property\`.
- Нужно ленивое вычисление с кешем.
- Для одного-двух полей одного класса обычной \`property\` достаточно — она проще читается.

## Метаклассы
### Классы — тоже объекты
В Python всё является объектом, в том числе классы. Класс можно положить в переменную, передать в функцию, сохранить в список. А раз класс — объект, у него тоже есть тип. Посмотрим:

\`\`\`python
class Dog:
    pass


d = Dog()
print(type(d).__name__)      # Dog   — d создан классом Dog
print(type(Dog).__name__)    # type  — Dog создан классом type
print(type(int).__name__)    # type
print(type(type).__name__)   # type  — type создал сам себя
\`\`\`

**Метакласс** — это «класс класса»: объект, который создаёт классы. Как класс \`Dog\` описывает, какими будут собаки, так метакласс описывает, какими будут классы. По умолчанию метакласс всех классов — встроенный \`type\`.

\`\`\`text
d   --создан-->   Dog   --создан-->   type
(объект)          (класс)             (метакласс)
\`\`\`

### type(name, bases, namespace): класс без ключевого слова class
Вы знаете \`type(obj)\` с одним аргументом — он возвращает тип. С тремя аргументами \`type\` работает как конструктор и **создаёт новый класс**:

- \`name\` — имя класса (строка);
- \`bases\` — кортеж родителей;
- \`namespace\` — словарь атрибутов и методов класса.

\`\`\`python
def greet(self):
    return f"Я {self.name}"


def init(self, name):
    self.name = name


Cat = type("Cat", (), {"sound": "мяу", "__init__": init, "greet": greet})

c = Cat("Мурка")
print(c.greet())            # Я Мурка
print(c.sound)              # мяу
print(Cat.__name__)         # Cat
\`\`\`

Это ровно то, что делает Python, когда встречает инструкцию \`class\`:

- выполняет тело класса и собирает все имена (атрибуты, функции) в словарь;
- вызывает метакласс: \`type("Cat", (родители,), словарь)\`;
- присваивает результат переменной \`Cat\`.

Создание классов через \`type()\` полезно, когда набор полей становится известен только во время работы программы (например, читается из файла).

### Свой метакласс
Раз классы создаёт \`type\`, можно унаследоваться от \`type\` и вмешаться в создание классов. Свой метакласс указывают параметром \`metaclass=\` в заголовке класса:

\`\`\`python
class Meta(type):
    def __new__(mcls, name, bases, namespace):
        own = [k for k in namespace if not k.startswith("__")]
        print(f"создаю класс {name}, атрибуты: {sorted(own)}")
        return super().__new__(mcls, name, bases, namespace)


class Robot(metaclass=Meta):
    model = "R2"

    def beep(self):
        return "бип"

# при выполнении определения класса напечатается:
# создаю класс Robot, атрибуты: ['beep', 'model']

print(Robot().beep())        # бип
print(type(Robot).__name__)  # Meta
\`\`\`

Разберём:

- \`__new__\` метакласса вызывается **один раз, при создании класса** (когда Python выполняет инструкцию \`class\`), а не при создании объектов;
- первый параметр \`mcls\` — сам метакласс (как \`self\` у обычного метода, только здесь «объект» — метакласс); \`name\`, \`bases\`, \`namespace\` — те же три вещи, что у \`type()\`;
- метакласс обязан вернуть созданный класс — его делает \`super().__new__(...)\`, то есть \`type.__new__\`;
- Python сам добавляет в словарь служебные имена (\`__module__\`, \`__qualname__\` и другие, их набор зависит от версии Python), поэтому мы отфильтровали имена, начинающиеся с двух подчёркиваний (генератор списка из блока 4).

Свой метакласс, как и \`type\`, можно вызвать напрямую с тремя аргументами: \`Meta("Robot2", (), {"model": "R3"})\` создаст класс так же, как инструкция \`class\`, и тоже пройдёт через \`Meta.__new__\`. Это удобно, когда классы строятся по данным во время работы программы.

Метакласс **наследуется**: все потомки \`Robot\` тоже будут созданы через \`Meta\`, и \`__new__\` сработает для каждого из них.

### Пример: проверка класса при создании
Метакласс может проверить класс и не дать ему появиться, если правила нарушены. Пусть все классы-команды обязаны иметь метод \`run\`:

\`\`\`python
class CommandMeta(type):
    def __new__(mcls, name, bases, namespace):
        if bases and "run" not in namespace:
            raise TypeError(f"класс {name} должен определить run()")
        return super().__new__(mcls, name, bases, namespace)


class Command(metaclass=CommandMeta):     # базовый: bases пустой — проверки нет
    pass


class Hello(Command):
    def run(self):
        return "hello"


try:
    class Broken(Command):
        def go(self):
            return "?"
except TypeError as e:
    print(e)          # класс Broken должен определить run()
\`\`\`

Ошибка возникает **при определении класса**, ещё до создания каких-либо объектов. Это даже раньше, чем у \`ABC\`, который проверяет в момент создания экземпляра. Кстати, \`ABC\` устроен именно так: это класс с метаклассом \`ABCMeta\`, а \`ABCMeta\` при создании класса собирает имена абстрактных методов в \`__abstractmethods__\`.

### Пример: реестр классов
Частая задача — автоматически собрать все классы определённого вида, например все форматы экспорта, чтобы потом выбрать нужный по имени. Метакласс регистрирует каждый новый класс:

\`\`\`python
class PluginMeta(type):
    registry = {}

    def __new__(mcls, name, bases, namespace):
        cls = super().__new__(mcls, name, bases, namespace)
        if bases:                           # базовый класс не регистрируем
            PluginMeta.registry[namespace["code"]] = cls
        return cls


class Exporter(metaclass=PluginMeta):
    def export(self, data):
        return "?"


class CsvExporter(Exporter):
    code = "csv"

    def export(self, data):
        return ",".join(data)


class LineExporter(Exporter):
    code = "lines"

    def export(self, data):
        return "\\n".join(data)


print(sorted(PluginMeta.registry))           # ['csv', 'lines']
exporter = PluginMeta.registry["csv"]()       # выбрали класс по коду
print(exporter.export(["a", "b", "c"]))       # a,b,c
\`\`\`

Новый формат — новый класс, и он сам попадает в реестр: не нужно где-то вручную дописывать его в список.

### __call__ метакласса: управление созданием объектов
Вы знаете метод \`__call__\`: он делает объект вызываемым. Класс тоже вызывают — \`Robot()\`, — и этот вызов обрабатывает \`__call__\` **метакласса**. Обычно \`type.__call__\` создаёт объект и вызывает его \`__init__\`. Переопределив \`__call__\` в метаклассе, можно управлять созданием объектов, например сделать **одиночку** (singleton) — класс, у которого есть только один объект:

\`\`\`python
class SingletonMeta(type):
    def __call__(cls, *args, **kwargs):
        if "_instance" not in cls.__dict__:
            cls._instance = super().__call__(*args, **kwargs)   # обычное создание
        return cls._instance


class Config(metaclass=SingletonMeta):
    def __init__(self):
        print("загружаю настройки")
        self.debug = False


a = Config()      # загружаю настройки
b = Config()      # ничего не печатает — объект уже есть
print(a is b)     # True
\`\`\`

Здесь первый параметр назван \`cls\`, потому что в \`__call__\` метакласса «объект», у которого вызван метод, — это класс (\`Config\`).

### Более простая альтернатива: __init_subclass__
Многие задачи метаклассов (регистрация, проверка потомков) решаются проще — специальным методом \`__init_subclass__\` в обычном базовом классе. Python вызывает его автоматически каждый раз, когда создаётся **подкласс**, и передаёт этот подкласс первым параметром:

\`\`\`python
class Plugin:
    registry = []

    def __init_subclass__(cls):
        super().__init_subclass__()
        Plugin.registry.append(cls.__name__)


class Alpha(Plugin):
    pass


class Beta(Plugin):
    pass


print(Plugin.registry)    # ['Alpha', 'Beta']
\`\`\`

Никаких метаклассов — и код понятен любому, кто знает наследование. Правило из практики: **сначала попробуйте \`__init_subclass__\` или декоратор класса, и только если их не хватает — метакласс**.

### Когда метаклассы нужны, а когда нет
Известная фраза Тима Питерса: «Метаклассы — это глубокая магия, о которой 99% пользователей не стоит и беспокоиться». В прикладном коде свои метаклассы пишут редко. Их используют авторы фреймворков и библиотек: ORM (например, модели Django и SQLAlchemy), \`enum.Enum\`, \`abc.ABCMeta\`. Знать, как они работают, нужно, чтобы понимать такие библиотеки и читать их ошибки.

Типичные ошибки:

- путать \`__new__\` метакласса (вызывается при создании **класса**) с \`__init__\` класса (вызывается при создании **объекта**);
- забыть вернуть класс из \`__new__\` метакласса — тогда вместо класса в переменную попадёт \`None\`;
- смешивать классы с разными несовместимыми метаклассами в одном наследовании — Python выдаст \`TypeError: metaclass conflict\`;
- использовать метакласс там, где хватило бы дескриптора, декоратора или \`__init_subclass__\`.

## Итоги
- Дескриптор — объект-атрибут **класса** с методами \`__get__\`, \`__set__\`, \`__delete__\`; он управляет доступом к атрибуту экземпляров.
- \`__get__(self, instance, owner)\`: при обращении через класс \`instance\` равен \`None\` — принято возвращать сам дескриптор.
- Данные экземпляра храните в \`instance.__dict__\`, не в дескрипторе: дескриптор один на весь класс.
- \`__set_name__(self, owner, name)\` вызывается при создании класса и сообщает дескриптору его имя.
- Дескриптор данных (есть \`__set__\`/\`__delete__\`) главнее \`__dict__\` экземпляра; дескриптор не-данных (только \`__get__\`) ему уступает — на этом строится ленивый кеш.
- \`property\` и обычные методы устроены как дескрипторы.
- Метакласс создаёт классы; по умолчанию это \`type\`. \`type(name, bases, namespace)\` создаёт класс динамически.
- Свой метакласс — наследник \`type\`; \`__new__\` метакласса вмешивается в создание класса (проверки, реестры), \`__call__\` — в создание объектов.
- \`__init_subclass__\` — более простая замена метаклассу для большинства задач. Подробнее о дескрипторах, метаклассах и интроспекции — в уроке pya-13-3.`,
    tasks: [
  {
    "q": "Напишите дескриптор данных Positive(name) с методами __get__, __set__ и __delete__:\n- __get__ при обращении через класс возвращает сам дескриптор, иначе — значение из instance.__dict__[name];\n- __set__ выбрасывает ValueError(\"<name> должно быть > 0\"), если значение не больше 0, иначе сохраняет его в instance.__dict__[name];\n- __delete__ всегда выбрасывает AttributeError(\"<name> удалять нельзя\").\nИспользуйте его в классе Product с атрибутами класса price = Positive(\"price\") и qty = Positive(\"qty\"); __init__(price, qty) просто присваивает self.price и self.qty.\n\nВходные данные:\nПервая строка — два целых числа: цена и количество (оба больше 0).\nДалее строки-команды, последняя — «end»: «price <число>», «qty <число>» (целые от -1000 до 1000), «del price» или «del qty».\n\nВыходные данные:\nДля каждой команды — «OK» или «Ошибка: <текст исключения>».\nПоследняя строка — «Итого: <price * qty>».",
    "lang": "python",
    "solution": "class Positive:\n    def __init__(self, name):\n        self.name = name\n\n    def __get__(self, instance, owner):\n        if instance is None:\n            return self\n        return instance.__dict__[self.name]\n\n    def __set__(self, instance, value):\n        if value <= 0:\n            raise ValueError(f\"{self.name} должно быть > 0\")\n        instance.__dict__[self.name] = value\n\n    def __delete__(self, instance):\n        raise AttributeError(f\"{self.name} удалять нельзя\")\n\n\nclass Product:\n    price = Positive(\"price\")\n    qty = Positive(\"qty\")\n\n    def __init__(self, price, qty):\n        self.price = price\n        self.qty = qty\n\n\na, b = map(int, input().split())\np = Product(a, b)\nwhile True:\n    line = input()\n    if line == \"end\":\n        break\n    cmd, arg = line.split()\n    try:\n        if cmd == \"del\":\n            if arg == \"price\":\n                del p.price\n            else:\n                del p.qty\n        elif cmd == \"price\":\n            p.price = int(arg)\n        else:\n            p.qty = int(arg)\n        print(\"OK\")\n    except (ValueError, AttributeError) as e:\n        print(f\"Ошибка: {e}\")\nprint(f\"Итого: {p.price * p.qty}\")",
    "method": "Дескриптор лежит в атрибуте класса, поэтому запись p.price = ... вызывает Positive.__set__, а del p.price — Positive.__delete__. Значение хранится в словаре конкретного товара instance.__dict__, а дескриптор помнит только имя поля. Ошибочная запись не меняет старое значение, поэтому итог считается по последним корректным данным.",
    "tests": [
      {
        "input": "100 3\nqty -1\nprice 50\nend",
        "expected": "Ошибка: qty должно быть > 0\nOK\nИтого: 150"
      },
      {
        "input": "10 10\ndel price\nprice 0\nqty 7\nend",
        "expected": "Ошибка: price удалять нельзя\nОшибка: price должно быть > 0\nOK\nИтого: 70"
      },
      {
        "input": "1 1\nprice 1000\nqty 1000\ndel qty\nqty -5\nend",
        "expected": "OK\nOK\nОшибка: qty удалять нельзя\nОшибка: qty должно быть > 0\nИтого: 1000000"
      }
    ]
  },
  {
    "q": "Напишите дескриптор Typed(kind), который проверяет тип значения. Имя поля он узнаёт сам через __set_name__. При записи значения неподходящего типа (проверка через isinstance) он выбрасывает TypeError(\"<имя>: ожидается <kind.__name__>\"); иначе сохраняет значение в instance.__dict__. Класс Person: name = Typed(str), age = Typed(int); __init__(name, age) присваивает оба поля.\n\nПрограмма читает значения как строки: если строка состоит из цифр (возможно, с минусом в начале), её превращают в int, иначе оставляют строкой.\n\nВходные данные:\nПервая строка — начальное имя (слово из букв).\nВторая строка — начальный возраст (целое число).\nДалее строки «<поле> <значение>», где поле — name или age, значение — одно слово; последняя строка — «end».\n\nВыходные данные:\nДля каждой команды — «<поле> = <repr нового значения>» при успехе или «Ошибка: <текст исключения>».\nПоследняя строка — «Person: <name>, <age>».",
    "lang": "python",
    "solution": "class Typed:\n    def __init__(self, kind):\n        self.kind = kind\n\n    def __set_name__(self, owner, name):\n        self.name = name\n\n    def __get__(self, instance, owner):\n        if instance is None:\n            return self\n        return instance.__dict__[self.name]\n\n    def __set__(self, instance, value):\n        if not isinstance(value, self.kind):\n            raise TypeError(f\"{self.name}: ожидается {self.kind.__name__}\")\n        instance.__dict__[self.name] = value\n\n\nclass Person:\n    name = Typed(str)\n    age = Typed(int)\n\n    def __init__(self, name, age):\n        self.name = name\n        self.age = age\n\n\ndef parse(text):\n    if text.lstrip(\"-\").isdigit():\n        return int(text)\n    return text\n\n\nperson = Person(input().strip(), int(input()))\nwhile True:\n    line = input()\n    if line == \"end\":\n        break\n    field, raw = line.split()\n    value = parse(raw)\n    try:\n        if field == \"name\":\n            person.name = value\n            print(f\"name = {person.name!r}\")\n        else:\n            person.age = value\n            print(f\"age = {person.age!r}\")\n    except TypeError as e:\n        print(f\"Ошибка: {e}\")\nprint(f\"Person: {person.name}, {person.age}\")",
    "method": "__set_name__ вызывается при создании класса Person, поэтому каждый дескриптор узнаёт своё имя без повторения строки. В дескрипторе хранятся только настройки (тип и имя), а значения — в словаре экземпляра. Сообщение строится из kind.__name__: для str это «str», для int — «int». Модификатор !r в выводе ставит строки в кавычки, а числа печатает как есть.",
    "tests": [
      {
        "input": "Аня\n20\nage 21\nage старый\nname Мария\nend",
        "expected": "age = 21\nОшибка: age: ожидается int\nname = 'Мария'\nPerson: Мария, 21"
      },
      {
        "input": "Боб\n30\nname 42\nage -1\nend",
        "expected": "Ошибка: name: ожидается str\nage = -1\nPerson: Боб, -1"
      },
      {
        "input": "Ия\n5\nname Ия\nname Ева\nage 7\nage x\nname 0\nend",
        "expected": "name = 'Ия'\nname = 'Ева'\nage = 7\nОшибка: age: ожидается int\nОшибка: name: ожидается str\nPerson: Ева, 7"
      }
    ]
  },
  {
    "q": "Напишите дескриптор Clamped(low, high), который при записи не выбрасывает ошибок, а «прижимает» значение к границам: меньше low — сохраняется low, больше high — сохраняется high. Имя поля дескриптор узнаёт через __set_name__, значения хранит в instance.__dict__. Создайте класс Color с тремя полями r, g, b = Clamped(0, 255) и методом brightness(), который возвращает (r + g + b) // 3. Дополнительно в классе Color должно быть поле alpha = Clamped(0, 100).\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10).\nВ следующих n строках — четыре целых числа r g b alpha (от -1000 до 1000).\n\nВыходные данные:\nДля каждого цвета одна строка: «<r> <g> <b> alpha=<alpha> яркость=<brightness()>» — уже прижатые значения.",
    "lang": "python",
    "solution": "class Clamped:\n    def __init__(self, low, high):\n        self.low = low\n        self.high = high\n\n    def __set_name__(self, owner, name):\n        self.name = name\n\n    def __get__(self, instance, owner):\n        if instance is None:\n            return self\n        return instance.__dict__[self.name]\n\n    def __set__(self, instance, value):\n        value = max(self.low, min(self.high, value))\n        instance.__dict__[self.name] = value\n\n\nclass Color:\n    r = Clamped(0, 255)\n    g = Clamped(0, 255)\n    b = Clamped(0, 255)\n    alpha = Clamped(0, 100)\n\n    def __init__(self, r, g, b, alpha):\n        self.r = r\n        self.g = g\n        self.b = b\n        self.alpha = alpha\n\n    def brightness(self):\n        return (self.r + self.g + self.b) // 3\n\n\nn = int(input())\nfor _ in range(n):\n    r, g, b, a = map(int, input().split())\n    c = Color(r, g, b, a)\n    print(f\"{c.r} {c.g} {c.b} alpha={c.alpha} яркость={c.brightness()}\")",
    "method": "Один класс дескриптора обслуживает четыре поля с разными настройками: границы передаются в конструктор, имя приходит в __set_name__. Выражение max(low, min(high, value)) сначала обрезает сверху, потом снизу. Так как у каждого экземпляра свой __dict__, разные цвета не мешают друг другу.",
    "tests": [
      {
        "input": "2\n10 20 30 50\n300 -5 255 200",
        "expected": "10 20 30 alpha=50 яркость=20\n255 0 255 alpha=100 яркость=170"
      },
      {
        "input": "1\n0 0 0 0",
        "expected": "0 0 0 alpha=0 яркость=0"
      },
      {
        "input": "3\n-1 256 128 -100\n255 255 255 100\n1000 1000 -1000 99",
        "expected": "0 255 128 alpha=0 яркость=127\n255 255 255 alpha=100 яркость=255\n255 255 0 alpha=99 яркость=170"
      }
    ]
  },
  {
    "q": "Напишите дескриптор не-данных Lazy (только __get__) для ленивого вычисления с кешем: он хранит функцию и её имя (func.__name__); при первом чтении вычисляет значение, кладёт его в instance.__dict__ под тем же именем и возвращает. Следующие чтения берут значение из словаря экземпляра, и функция больше не вызывается. Класс Text(text) имеет два ленивых атрибута (оформите их декоратором @Lazy):\n- words — количество слов в тексте (split по пробелам);\n- longest — самое длинное слово (при равной длине — первое).\nКаждый запуск этих функций увеличивает глобальный счётчик вычислений на 1. Метод set_text(new) меняет текст и сбрасывает кеш: удаляет ключи words и longest из self.__dict__, если они там есть (dict.pop с значением по умолчанию).\n\nВходные данные:\nПервая строка — исходный текст (хотя бы одно слово).\nДалее строки-команды, последняя — «end»: «words», «longest» или «set <новый текст>».\n\nВыходные данные:\nДля words — число слов, для longest — самое длинное слово; set ничего не печатает.\nПоследняя строка — «Вычислений: <значение счётчика>».",
    "lang": "python",
    "solution": "calls = 0\n\n\nclass Lazy:\n    def __init__(self, func):\n        self.func = func\n        self.name = func.__name__\n\n    def __get__(self, instance, owner):\n        if instance is None:\n            return self\n        value = self.func(instance)\n        instance.__dict__[self.name] = value\n        return value\n\n\nclass Text:\n    def __init__(self, text):\n        self.text = text\n\n    @Lazy\n    def words(self):\n        global calls\n        calls += 1\n        return len(self.text.split())\n\n    @Lazy\n    def longest(self):\n        global calls\n        calls += 1\n        best = \"\"\n        for w in self.text.split():\n            if len(w) > len(best):\n                best = w\n        return best\n\n    def set_text(self, new):\n        self.text = new\n        self.__dict__.pop(\"words\", None)\n        self.__dict__.pop(\"longest\", None)\n\n\nt = Text(input())\nwhile True:\n    line = input()\n    if line == \"end\":\n        break\n    if line == \"words\":\n        print(t.words)\n    elif line == \"longest\":\n        print(t.longest)\n    else:\n        t.set_text(line[4:])\nprint(f\"Вычислений: {calls}\")",
    "method": "У Lazy нет __set__, значит это дескриптор не-данных, и значение в instance.__dict__ с тем же именем важнее него. Первое чтение t.words доходит до Lazy.__get__, тот считает и кладёт результат в словарь экземпляра; дальше Python находит words прямо в t.__dict__ и дескриптор не вызывает. Сброс кеша — удалить ключи из словаря: следующее чтение снова дойдёт до дескриптора. Запись @Lazy — обычный декоратор: words = Lazy(words).",
    "tests": [
      {
        "input": "мама мыла раму\nwords\nwords\nlongest\nlongest\nend",
        "expected": "3\n3\nмама\nмама\nВычислений: 2"
      },
      {
        "input": "один\nlongest\nset раз два три четыре\nwords\nlongest\nwords\nend",
        "expected": "один\n4\nчетыре\n4\nВычислений: 3"
      },
      {
        "input": "a bb ccc\nset x\nset y yy\nwords\nset zzz\nwords\nlongest\nend",
        "expected": "2\n1\nzzz\nВычислений: 3"
      }
    ]
  },
  {
    "q": "Напишите дескриптор Tracked, который запоминает историю значений поля отдельно для каждого объекта. Имя поля он получает в __set_name__. При записи он сохраняет значение в instance.__dict__[имя] и добавляет его в список instance.__dict__[имя + \"_history\"] (список создаётся при первой записи). Метод history(instance) дескриптора возвращает этот список (или пустой список). Класс Sensor: temp = Tracked(), hum = Tracked().\n\nПрограмма работает с датчиками, которые создаются при первом упоминании имени. Получить дескриптор можно через класс: Sensor.temp (так как __get__ при instance None возвращает сам дескриптор).\n\nВходные данные:\nСтроки «<датчик> <поле> <значение>», где датчик — одно слово, поле — temp или hum, значение — целое число; последняя строка — «end».\n\nВыходные данные:\nДля каждого датчика в алфавитном порядке имён — по одной строке на поле в порядке temp, hum, если у поля есть история: «<датчик>.<поле>: <значения через « -> »>; сейчас <текущее значение>».",
    "lang": "python",
    "solution": "class Tracked:\n    def __set_name__(self, owner, name):\n        self.name = name\n        self.hist = name + \"_history\"\n\n    def __get__(self, instance, owner):\n        if instance is None:\n            return self\n        return instance.__dict__[self.name]\n\n    def __set__(self, instance, value):\n        instance.__dict__[self.name] = value\n        if self.hist not in instance.__dict__:\n            instance.__dict__[self.hist] = []\n        instance.__dict__[self.hist].append(value)\n\n    def history(self, instance):\n        return instance.__dict__.get(self.hist, [])\n\n\nclass Sensor:\n    temp = Tracked()\n    hum = Tracked()\n\n\nsensors = {}\nwhile True:\n    line = input()\n    if line == \"end\":\n        break\n    name, field, value = line.split()\n    if name not in sensors:\n        sensors[name] = Sensor()\n    s = sensors[name]\n    if field == \"temp\":\n        s.temp = int(value)\n    else:\n        s.hum = int(value)\nfor name in sorted(sensors):\n    s = sensors[name]\n    for field, desc in ((\"temp\", Sensor.temp), (\"hum\", Sensor.hum)):\n        h = desc.history(s)\n        if h:\n            values = []\n            for v in h:\n                values.append(str(v))\n            print(f\"{name}.{field}: {' -> '.join(values)}; сейчас {h[-1]}\")",
    "method": "Дескриптор один на весь класс Sensor, поэтому и текущее значение, и историю нужно хранить в словаре каждого датчика, а не в self дескриптора — иначе истории разных датчиков смешались бы. Чтение Sensor.temp через класс передаёт instance=None, и дескриптор возвращает сам себя — так мы добираемся до его метода history().",
    "tests": [
      {
        "input": "A temp 20\nB temp 5\nA temp 22\nA hum 40\nend",
        "expected": "A.temp: 20 -> 22; сейчас 22\nA.hum: 40; сейчас 40\nB.temp: 5; сейчас 5"
      },
      {
        "input": "x hum 1\nx hum 2\nx hum 3\nend",
        "expected": "x.hum: 1 -> 2 -> 3; сейчас 3"
      },
      {
        "input": "k temp -3\nb hum 60\nk temp 0\nb temp 15\nb hum 61\nend",
        "expected": "b.temp: 15; сейчас 15\nb.hum: 60 -> 61; сейчас 61\nk.temp: -3 -> 0; сейчас 0"
      }
    ]
  },
  {
    "q": "Напишите дескриптор SetOnce: значение поля можно задать только один раз. Имя он узнаёт через __set_name__.\n- Чтение незаданного поля выбрасывает AttributeError(\"<имя> не задано\").\n- Первая запись сохраняет значение в instance.__dict__.\n- Повторная запись выбрасывает AttributeError(\"<имя> уже задано\").\nКласс Account: number = SetOnce(), owner = SetOnce(). Программа работает с одним счётом (создаётся без аргументов).\n\nВходные данные:\nСтроки-команды, последняя — «end»: «set <поле> <значение>» или «get <поле>», где поле — number или owner, значение — одно слово.\n\nВыходные данные:\nДля set — «OK» или «Ошибка: <текст>»; для get — значение или «Ошибка: <текст>».",
    "lang": "python",
    "solution": "class SetOnce:\n    def __set_name__(self, owner, name):\n        self.name = name\n\n    def __get__(self, instance, owner):\n        if instance is None:\n            return self\n        if self.name not in instance.__dict__:\n            raise AttributeError(f\"{self.name} не задано\")\n        return instance.__dict__[self.name]\n\n    def __set__(self, instance, value):\n        if self.name in instance.__dict__:\n            raise AttributeError(f\"{self.name} уже задано\")\n        instance.__dict__[self.name] = value\n\n\nclass Account:\n    number = SetOnce()\n    owner = SetOnce()\n\n\nacc = Account()\nwhile True:\n    line = input()\n    if line == \"end\":\n        break\n    p = line.split()\n    try:\n        if p[0] == \"set\":\n            if p[1] == \"number\":\n                acc.number = p[2]\n            else:\n                acc.owner = p[2]\n            print(\"OK\")\n        else:\n            if p[1] == \"number\":\n                print(acc.number)\n            else:\n                print(acc.owner)\n    except AttributeError as e:\n        print(f\"Ошибка: {e}\")",
    "method": "SetOnce — дескриптор данных (есть __set__), поэтому он главнее словаря экземпляра: даже когда значение уже лежит в acc.__dict__, чтение и запись всё равно проходят через дескриптор. Признак «уже задано» — наличие ключа в instance.__dict__. Своё AttributeError при чтении — тот же тип ошибки, что Python выдаёт для несуществующего атрибута.",
    "tests": [
      {
        "input": "get number\nset number 42\nget number\nset number 7\nend",
        "expected": "Ошибка: number не задано\nOK\n42\nОшибка: number уже задано"
      },
      {
        "input": "set owner Аня\nset number A1\nget owner\nget number\nset owner Боб\nend",
        "expected": "OK\nOK\nАня\nA1\nОшибка: owner уже задано"
      },
      {
        "input": "get owner\nset owner Ия\nset owner Ия\nget owner\nend",
        "expected": "Ошибка: owner не задано\nOK\nОшибка: owner уже задано\nИя"
      }
    ]
  },
  {
    "q": "Создайте класс динамически через type(name, bases, namespace). Имя класса и список полей становятся известны только из входных данных. В словарь атрибутов положите:\n- __init__(self, *values) — записывает значения в поля по порядку (через self.__dict__[поле] = значение);\n- describe(self) — возвращает «<ИмяКласса>(<поле>=<значение>, ...)», имя класса берите через type(self).__name__;\n- fields — кортеж имён полей.\n\nВходные данные:\nПервая строка — имя класса (одно слово).\nВторая строка — имена полей через пробел (от 1 до 5).\nТретья строка — целое число n (от 1 до 5).\nСледующие n строк — значения полей через пробел (столько же, сколько полей; значения — слова).\n\nВыходные данные:\nПервая строка — «Класс <имя>, тип: <type(класс).__name__>, поля: <поля через запятую и пробел>».\nДалее n строк — результат describe() для каждого созданного объекта.",
    "lang": "python",
    "solution": "name = input().strip()\nfields = tuple(input().split())\n\n\ndef init(self, *values):\n    for field, value in zip(self.fields, values):\n        self.__dict__[field] = value\n\n\ndef describe(self):\n    parts = []\n    for field in self.fields:\n        parts.append(f\"{field}={self.__dict__[field]}\")\n    return f\"{type(self).__name__}({', '.join(parts)})\"\n\n\nCls = type(name, (), {\"__init__\": init, \"describe\": describe, \"fields\": fields})\nprint(f\"Класс {Cls.__name__}, тип: {type(Cls).__name__}, поля: {', '.join(Cls.fields)}\")\nn = int(input())\nfor _ in range(n):\n    obj = Cls(*input().split())\n    print(obj.describe())",
    "method": "Инструкция class — это удобная запись вызова type(имя, родители, словарь). Здесь мы делаем то же самое руками: обычные функции становятся методами, как только попадают в словарь класса, а кортеж fields — атрибутом класса. Тип созданного класса — type, его метакласс. Внутри методов self.fields находится в классе, а type(self).__name__ даёт имя, переданное в type().",
    "tests": [
      {
        "input": "Point\nx y\n2\n1 2\n5 7",
        "expected": "Класс Point, тип: type, поля: x, y\nPoint(x=1, y=2)\nPoint(x=5, y=7)"
      },
      {
        "input": "User\nlogin\n1\nadmin",
        "expected": "Класс User, тип: type, поля: login\nUser(login=admin)"
      },
      {
        "input": "Book\ntitle author year\n2\nДюна Герберт 1965\nСолярис Лем 1961",
        "expected": "Класс Book, тип: type, поля: title, author, year\nBook(title=Дюна, author=Герберт, year=1965)\nBook(title=Солярис, author=Лем, year=1961)"
      }
    ]
  },
  {
    "q": "Напишите метакласс ShapeMeta(type), который в __new__ создаёт класс и регистрирует его в словаре ShapeMeta.registry по значению атрибута code из тела класса; базовый класс (у которого bases пустой) не регистрируется. Базовый класс Shape(metaclass=ShapeMeta) имеет __init__(self, *sides), сохраняющий числа в self.sides. Наследники с методом perimeter():\n- Square, code = \"square\": 4 * a;\n- Rect, code = \"rect\": 2 * (a + b);\n- Triangle, code = \"tri\": a + b + c.\nФигуры создаются по коду через реестр: ShapeMeta.registry[code](*числа).\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10).\nВ следующих n строках — код фигуры и целые числа через пробел (столько, сколько нужно фигуре). Код может быть неизвестным.\n\nВыходные данные:\nПервая строка — «Фигуры: <коды из реестра в алфавитном порядке через запятую и пробел>».\nЗатем n строк: «<ИмяКласса>: <периметр>» или «неизвестная фигура: <код>».",
    "lang": "python",
    "solution": "class ShapeMeta(type):\n    registry = {}\n\n    def __new__(mcls, name, bases, namespace):\n        cls = super().__new__(mcls, name, bases, namespace)\n        if bases:\n            ShapeMeta.registry[namespace[\"code\"]] = cls\n        return cls\n\n\nclass Shape(metaclass=ShapeMeta):\n    def __init__(self, *sides):\n        self.sides = sides\n\n\nclass Square(Shape):\n    code = \"square\"\n\n    def perimeter(self):\n        return 4 * self.sides[0]\n\n\nclass Rect(Shape):\n    code = \"rect\"\n\n    def perimeter(self):\n        return 2 * (self.sides[0] + self.sides[1])\n\n\nclass Triangle(Shape):\n    code = \"tri\"\n\n    def perimeter(self):\n        return self.sides[0] + self.sides[1] + self.sides[2]\n\n\nprint(f\"Фигуры: {', '.join(sorted(ShapeMeta.registry))}\")\nn = int(input())\nfor _ in range(n):\n    p = input().split()\n    code = p[0]\n    if code not in ShapeMeta.registry:\n        print(f\"неизвестная фигура: {code}\")\n        continue\n    nums = []\n    for x in p[1:]:\n        nums.append(int(x))\n    shape = ShapeMeta.registry[code](*nums)\n    print(f\"{type(shape).__name__}: {shape.perimeter()}\")",
    "method": "__new__ метакласса выполняется при определении каждого класса — и базового, и наследников (метакласс наследуется). У Shape кортеж bases пуст, поэтому его пропускаем; каждый наследник сам попадает в реестр по своему code. Программе не нужно вручную перечислять фигуры: новый класс-наследник автоматически становится доступен по коду.",
    "tests": [
      {
        "input": "3\nsquare 5\nrect 2 3\ntri 3 4 5",
        "expected": "Фигуры: rect, square, tri\nSquare: 20\nRect: 10\nTriangle: 12"
      },
      {
        "input": "2\ncircle 1\nsquare 1",
        "expected": "Фигуры: rect, square, tri\nнеизвестная фигура: circle\nSquare: 4"
      },
      {
        "input": "4\ntri 1 1 1\nrect 10 20\nhex 1\nrect 0 7",
        "expected": "Фигуры: rect, square, tri\nTriangle: 3\nRect: 60\nнеизвестная фигура: hex\nRect: 14"
      }
    ]
  },
  {
    "q": "Напишите метакласс CommandMeta(type), который проверяет классы при их создании. Для всех классов, кроме базового (bases пустой):\n- если имя класса не начинается с заглавной буквы — TypeError(\"имя <имя> должно начинаться с заглавной\");\n- иначе если в словаре атрибутов нет имени run — TypeError(\"класс <имя> должен определить run\").\nУспешно созданные классы-наследники метакласс добавляет в список CommandMeta.created (по имени). Базовый класс: Command(metaclass=CommandMeta) без атрибутов.\n\nКлассы создаются по входным данным прямым вызовом метакласса: CommandMeta(имя, (Command,), словарь), где словарь содержит перечисленные атрибуты, а значение каждого — строка «<имя>.<атрибут>».\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10).\nВ следующих n строках — имя класса и имена его атрибутов через пробел (атрибутов может не быть).\n\nВыходные данные:\nДля каждой строки — «<имя>: создан» или «Ошибка: <текст исключения>».\nПоследняя строка — «Создано: <число>», а затем через пробел имена созданных классов в порядке создания (если создано 0 — только «Создано: 0»).",
    "lang": "python",
    "solution": "class CommandMeta(type):\n    created = []\n\n    def __new__(mcls, name, bases, namespace):\n        if bases:\n            if not name[0].isupper():\n                raise TypeError(f\"имя {name} должно начинаться с заглавной\")\n            if \"run\" not in namespace:\n                raise TypeError(f\"класс {name} должен определить run\")\n        cls = super().__new__(mcls, name, bases, namespace)\n        if bases:\n            CommandMeta.created.append(name)\n        return cls\n\n\nclass Command(metaclass=CommandMeta):\n    pass\n\n\nn = int(input())\nfor _ in range(n):\n    p = input().split()\n    name = p[0]\n    namespace = {}\n    for attr in p[1:]:\n        namespace[attr] = f\"{name}.{attr}\"\n    try:\n        CommandMeta(name, (Command,), namespace)\n        print(f\"{name}: создан\")\n    except TypeError as e:\n        print(f\"Ошибка: {e}\")\nline = f\"Создано: {len(CommandMeta.created)}\"\nif CommandMeta.created:\n    line += \" \" + \" \".join(CommandMeta.created)\nprint(line)",
    "method": "Метакласс можно вызвать напрямую, как type(name, bases, namespace): вызов проходит через CommandMeta.__new__, и проверки срабатывают в момент создания класса, а не объекта. Если __new__ выбросил исключение, класс не создаётся и в список не попадает. Для базового Command кортеж bases пуст, поэтому он проверки не проходит и в список не добавляется.",
    "tests": [
      {
        "input": "3\nHello run\nbroken run\nSave go stop",
        "expected": "Hello: создан\nОшибка: имя broken должно начинаться с заглавной\nОшибка: класс Save должен определить run\nСоздано: 1 Hello"
      },
      {
        "input": "2\nA run help\nB run",
        "expected": "A: создан\nB: создан\nСоздано: 2 A B"
      },
      {
        "input": "3\nx\nY\nZ run",
        "expected": "Ошибка: имя x должно начинаться с заглавной\nОшибка: класс Y должен определить run\nZ: создан\nСоздано: 1 Z"
      }
    ]
  },
  {
    "q": "Напишите метакласс LimitMeta(type), который переопределяет __call__ и ограничивает число объектов каждого класса. У каждого класса есть атрибут класса limit. Метакласс ведёт счётчик созданных объектов в атрибуте класса count (заводится в __new__ метакласса со значением 0). При вызове класса:\n- если count уже равен limit — RuntimeError(\"лимит <ИмяКласса>: <limit>\");\n- иначе объект создаётся обычным способом (super().__call__(*args, **kwargs)), count увеличивается на 1, объект возвращается.\nКлассы: Connection (limit = 2) и Worker (limit = 3), оба с metaclass=LimitMeta; у Worker есть __init__(self, name), а у Connection — без __init__.\n\nВходные данные:\nСтроки-команды, последняя — «end»: «new Connection», «new Worker <имя>» или «count <Класс>».\n\nВыходные данные:\nДля new — «создан <Класс>» (для Worker — «создан Worker <имя>») или «Ошибка: <текст>».\nДля count — «<Класс>: <count>/<limit>».",
    "lang": "python",
    "solution": "class LimitMeta(type):\n    def __new__(mcls, name, bases, namespace):\n        cls = super().__new__(mcls, name, bases, namespace)\n        cls.count = 0\n        return cls\n\n    def __call__(cls, *args, **kwargs):\n        if cls.count == cls.limit:\n            raise RuntimeError(f\"лимит {cls.__name__}: {cls.limit}\")\n        obj = super().__call__(*args, **kwargs)\n        cls.count += 1\n        return obj\n\n\nclass Connection(metaclass=LimitMeta):\n    limit = 2\n\n\nclass Worker(metaclass=LimitMeta):\n    limit = 3\n\n    def __init__(self, name):\n        self.name = name\n\n\nclasses = {\"Connection\": Connection, \"Worker\": Worker}\nwhile True:\n    line = input()\n    if line == \"end\":\n        break\n    p = line.split()\n    cls = classes[p[1]]\n    if p[0] == \"count\":\n        print(f\"{cls.__name__}: {cls.count}/{cls.limit}\")\n        continue\n    try:\n        obj = cls(*p[2:])\n        if cls is Worker:\n            print(f\"создан Worker {obj.name}\")\n        else:\n            print(\"создан Connection\")\n    except RuntimeError as e:\n        print(f\"Ошибка: {e}\")",
    "method": "Вызов Worker(\"Аня\") обрабатывает __call__ метакласса: первым параметром приходит сам класс (cls). Мы проверяем счётчик и только потом создаём объект обычным способом через super().__call__, который вызывает __init__. Счётчик заводится в __new__ метакласса, поэтому у каждого класса он свой. Если лимит исчерпан, __init__ даже не вызывается.",
    "tests": [
      {
        "input": "new Connection\nnew Connection\nnew Connection\ncount Connection\nend",
        "expected": "создан Connection\nсоздан Connection\nОшибка: лимит Connection: 2\nConnection: 2/2"
      },
      {
        "input": "new Worker Аня\ncount Worker\nnew Worker Боб\nnew Worker Ия\nnew Worker Ева\ncount Worker\ncount Connection\nend",
        "expected": "создан Worker Аня\nWorker: 1/3\nсоздан Worker Боб\nсоздан Worker Ия\nОшибка: лимит Worker: 3\nWorker: 3/3\nConnection: 0/2"
      },
      {
        "input": "count Worker\nnew Connection\nnew Worker Олег\ncount Connection\nnew Connection\nnew Connection\nend",
        "expected": "Worker: 0/3\nсоздан Connection\nсоздан Worker Олег\nConnection: 1/2\nсоздан Connection\nОшибка: лимит Connection: 2"
      }
    ]
  }
],
    quiz: [
  {
    "q": "Что делает объект дескриптором?",
    "o": [
      "Наличие у него хотя бы одного из методов __get__, __set__, __delete__",
      "Наследование от класса descriptor",
      "Наличие метода __init__",
      "Хранение в атрибуте экземпляра"
    ],
    "a": 0,
    "e": "Дескриптор — любой объект с методами протокола дескрипторов; работает он, когда лежит в атрибуте класса."
  },
  {
    "q": "Дескриптор Upper() записан в __init__ как self.loud = Upper(). Что вернёт obj.loud?",
    "o": [
      "Результат Upper.__get__",
      "Сам объект Upper, без вызова __get__",
      "AttributeError",
      "None"
    ],
    "a": 1,
    "e": "Дескрипторы срабатывают, только если они атрибуты класса. В атрибуте экземпляра это обычный объект."
  },
  {
    "q": "Чему равен параметр instance в __get__(self, instance, owner) при обращении Product.price (через класс)?",
    "o": [
      "Классу Product",
      "Самому дескриптору",
      "None",
      "Пустой строке"
    ],
    "a": 2,
    "e": "При чтении через класс экземпляра нет, поэтому instance = None; по договорённости дескриптор тогда возвращает сам себя."
  },
  {
    "q": "Почему значение поля нельзя хранить в self.value дескриптора?",
    "o": [
      "Это запрещено синтаксисом",
      "Дескриптор один на весь класс, и все экземпляры будут делить одно значение",
      "self у дескриптора всегда None",
      "Значение исчезнет после первого чтения"
    ],
    "a": 1,
    "e": "Дескриптор создаётся один раз в теле класса. Данные экземпляров храните в instance.__dict__."
  },
  {
    "q": "Когда Python вызывает __set_name__(self, owner, name)?",
    "o": [
      "При каждой записи атрибута",
      "При создании экземпляра",
      "При создании класса, для атрибутов из тела класса",
      "Только при вызове setattr"
    ],
    "a": 2,
    "e": "Метод вызывается один раз, когда создаётся класс-владелец, и сообщает дескриптору имя его атрибута."
  },
  {
    "q": "У дескриптора есть только __get__, а в obj.__dict__ лежит ключ с тем же именем. Что вернёт obj.attr?",
    "o": [
      "Значение из obj.__dict__",
      "Результат __get__",
      "TypeError",
      "Сам дескриптор"
    ],
    "a": 0,
    "e": "Дескриптор не-данных уступает словарю экземпляра. На этом основан ленивый кеш."
  },
  {
    "q": "Какой встроенный механизм является дескриптором данных?",
    "o": [
      "list",
      "property",
      "print",
      "range"
    ],
    "a": 1,
    "e": "property реализует __get__, __set__ и __delete__ — это встроенный дескриптор данных."
  },
  {
    "q": "Что выведет print(type(int).__name__)?",
    "o": [
      "int",
      "object",
      "class",
      "type"
    ],
    "a": 3,
    "e": "Классы — тоже объекты, их создаёт метакласс. Метакласс по умолчанию — type."
  },
  {
    "q": "Когда выполняется __new__(mcls, name, bases, namespace) метакласса?",
    "o": [
      "При каждом создании объекта класса",
      "При создании класса, когда выполняется инструкция class",
      "При удалении класса",
      "Только при вызове type() с одним аргументом"
    ],
    "a": 1,
    "e": "__new__ метакласса создаёт сам класс. За создание объектов отвечает __call__ метакласса, который вызывает __init__."
  },
  {
    "q": "Какой способ рекомендуют попробовать раньше метакласса, чтобы, например, регистрировать всех наследников базового класса?",
    "o": [
      "Глобальную переменную и ручной список",
      "Метод __init_subclass__ в базовом классе",
      "Множественное наследование от type и object",
      "Метод __del__"
    ],
    "a": 1,
    "e": "__init_subclass__ вызывается при создании каждого подкласса и решает многие задачи метаклассов проще."
  }
]
  }
]);
