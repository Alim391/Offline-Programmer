// ООП в Python: абстракция, специальные методы (dunder) — части 1–3.
addLessons("oop", [
  {
    id: "oop-59",
    body: `## Что такое абстракция
**Абстракция** — это умение работать с объектом через небольшой понятный набор действий, не думая о том, как они устроены внутри. Водитель знает, что у машины есть руль, педали и коробка передач, и этого достаточно, чтобы ехать. Как именно топливо превращается в движение — деталь реализации, которая ему не нужна.

В программировании абстракция решает ту же задачу: мы описываем, **что** объект умеет, и отделяем это от того, **как** он это делает. Код, который пользуется объектом, опирается только на описание. Благодаря этому реализацию можно менять и добавлять новые варианты, не трогая остальную программу.

В прошлых уроках вы уже видели основу для этого: полиморфизм и duck typing позволяют вызывать один и тот же метод у разных объектов. Но в duck typing нет никакой гарантии: если в новом классе забыли написать нужный метод, ошибка всплывёт только в момент вызова — иногда через час работы программы. Абстрактные классы делают «контракт» явным и проверяемым.

## Абстрактные классы
**Абстрактный класс** — это класс, который описывает общий интерфейс для группы классов, но сам по себе не предназначен для создания объектов. Например, «Фигура»: у любой фигуры есть площадь, но «просто фигуру» нарисовать нельзя — бывают круги, квадраты, треугольники. Конкретные классы-наследники обязаны реализовать то, что абстрактный класс объявил.

Попробуем сначала сделать «самодельный» абстрактный класс, без специальных инструментов:

\`\`\`python
class Shape:
    def area(self):
        raise NotImplementedError("Наследник должен реализовать area()")

class Square(Shape):
    def __init__(self, side):
        self.side = side

class Circle(Shape):
    def __init__(self, r):
        self.r = r
    def area(self):
        return 3.14159 * self.r ** 2

s = Square(3)            # объект создался, хотя area() не написан!
print(Circle(1).area())  # 3.14159
s.area()                 # NotImplementedError — но только сейчас
\`\`\`

У такого подхода две проблемы: можно создать объект \`Shape()\`, который ничего не умеет, и можно создать неполный \`Square\`, а ошибка проявится только при вызове метода. Модуль \`abc\` решает обе: он запрещает создавать объекты, пока все абстрактные методы не реализованы.

## Модуль abc
\`abc\` (Abstract Base Classes) — модуль стандартной библиотеки для создания абстрактных базовых классов. Из него чаще всего импортируют три вещи:

- \`ABC\` — вспомогательный базовый класс; наследуясь от него, вы делаете класс абстрактным;
- \`abstractmethod\` — декоратор, помечающий метод как абстрактный (обязательный для реализации);
- \`ABCMeta\` — метакласс, который на самом деле выполняет всю проверку (\`ABC\` — просто удобная обёртка над ним).

\`\`\`python
from abc import ABC, abstractmethod
\`\`\`

Кроме того, в модуле \`collections.abc\` лежат готовые абстрактные классы для стандартных протоколов: \`Iterable\`, \`Sized\`, \`Container\`, \`Sequence\`, \`Mapping\` и другие. С ними удобно проверять, «похож ли объект на список» или «можно ли его перебирать».

## Класс ABC
Чтобы класс стал абстрактным, достаточно унаследовать его от \`ABC\`:

\`\`\`python
from abc import ABC

class Animal(ABC):
    pass

a = Animal()      # создаётся! абстрактных методов пока нет
print(type(a))    # <class '__main__.Animal'>
\`\`\`

Обратите внимание: наследование от \`ABC\` само по себе ещё ничего не запрещает. Запрет появляется, когда в классе есть хотя бы один абстрактный метод. Запись \`class Animal(ABC)\` равносильна \`class Animal(metaclass=ABCMeta)\` — метакласс отвечает за то, как создаются классы и их экземпляры. Подробно метаклассы разбираются позже; сейчас достаточно знать, что именно он проверяет «все ли абстрактные методы реализованы».

## Декоратор abstractmethod
Декоратор \`@abstractmethod\` помечает метод, который **обязан** быть переопределён в наследнике:

\`\`\`python
from abc import ABC, abstractmethod

class Shape(ABC):
    @abstractmethod
    def area(self):
        """Вернуть площадь фигуры."""

    def describe(self):              # обычный метод — общий для всех
        return f"{type(self).__name__} площадью {self.area()}"

class Rect(Shape):
    def __init__(self, w, h):
        self.w, self.h = w, h
    def area(self):
        return self.w * self.h

print(Rect(2, 5).describe())   # Rect площадью 10

try:
    Shape()
except TypeError as e:
    print(e)
# Can't instantiate abstract class Shape ... abstract method 'area'
# (точный текст сообщения немного отличается в разных версиях Python)
\`\`\`

Что здесь происходит:

- \`Shape()\` вызывает \`TypeError\`: у класса есть нереализованный абстрактный метод;
- \`Rect\` переопределил \`area\`, поэтому стал **конкретным** классом, и его можно создавать;
- метод \`describe\` — обычный: абстрактный класс может содержать готовый общий код, который опирается на абстрактные методы. Это очень частый приём — «шаблонный метод».

Проверка выполняется **при создании объекта**, а не при вызове метода. Это и есть главное преимущество: ошибка видна сразу.

\`\`\`python
class Triangle(Shape):
    pass               # забыли area()

try:
    t = Triangle()
except TypeError:
    print("Triangle тоже абстрактный")   # Triangle тоже абстрактный
\`\`\`

Список нереализованных абстрактных методов хранится в атрибуте класса \`__abstractmethods__\`:

\`\`\`python
print(sorted(Shape.__abstractmethods__))     # ['area']
print(sorted(Rect.__abstractmethods__))      # []
\`\`\`

### Абстрактный метод может иметь тело
У абстрактного метода может быть реализация по умолчанию. Наследник всё равно обязан его переопределить, но может вызвать родительскую версию через \`super()\`:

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

### Типичные ошибки
- Забыть унаследоваться от \`ABC\`: декоратор \`@abstractmethod\` без \`ABC\` (или \`ABCMeta\`) ничего не запрещает.
- Опечатка в имени метода у наследника (\`aera\` вместо \`area\`) — класс останется абстрактным, и \`TypeError\` подскажет, какой метод не реализован.
- \`@abstractmethod\` должен стоять **ближе всего к функции** (самым внутренним), если он комбинируется с другими декораторами, например \`@property\` или \`@classmethod\`.

\`\`\`python
class Factory(ABC):
    @classmethod
    @abstractmethod
    def create(cls):
        ...
\`\`\`

## Интерфейсы
**Интерфейс** — это набор методов, которые объект обязуется предоставить, без какой-либо реализации. В Java или C# для этого есть отдельное ключевое слово \`interface\`. В Python отдельной конструкции нет: интерфейс — это абстрактный класс, в котором **все** методы абстрактные.

\`\`\`python
class Drawable(ABC):
    @abstractmethod
    def draw(self): ...

class Resizable(ABC):
    @abstractmethod
    def resize(self, k): ...

class Icon(Drawable, Resizable):     # реализует два интерфейса
    def __init__(self, size):
        self.size = size
    def draw(self):
        return f"Иконка {self.size}px"
    def resize(self, k):
        self.size *= k

icon = Icon(16)
icon.resize(2)
print(icon.draw())                     # Иконка 32px
print(isinstance(icon, Drawable))      # True
\`\`\`

Класс может «реализовывать» несколько интерфейсов через множественное наследование — именно так в Python выражают «объект умеет и это, и это». Код, принимающий объекты, может проверять \`isinstance(obj, Drawable)\` вместо проверки конкретного класса.

### Регистрация виртуальных наследников
Иногда класс уже написан (возможно, не вами) и подходит под интерфейс, но не наследуется от него. Его можно **зарегистрировать**:

\`\`\`python
class Printable(ABC):
    @abstractmethod
    def show(self): ...

class Report:                 # не наследуется от Printable
    def show(self):
        return "отчёт"

Printable.register(Report)
print(isinstance(Report(), Printable))   # True
print(issubclass(Report, Printable))     # True
\`\`\`

Регистрация — это обещание с вашей стороны: Python не проверяет, что методы действительно есть.

### Готовые интерфейсы collections.abc
Многие стандартные абстрактные классы проверяют наличие методов автоматически, без регистрации. Например, любой класс с методом \`__len__\` считается \`Sized\`, а с \`__iter__\` — \`Iterable\`:

\`\`\`python
from collections.abc import Iterable, Sized

class Bag:
    def __init__(self):
        self.items = [1, 2, 3]
    def __len__(self):
        return len(self.items)

print(isinstance(Bag(), Sized))      # True
print(isinstance(Bag(), Iterable))   # False
print(isinstance([1, 2], Iterable))  # True
\`\`\`

### Абстракция против duck typing
В Python оба подхода нормальны. Duck typing проще и гибче: достаточно, чтобы метод был. Абстрактные классы полезны, когда классов-реализаций много, их пишут разные люди, и важно, чтобы ошибка «забыли метод» ловилась как можно раньше. Хороший признак, что пора вводить ABC, — у вас есть функция, которая работает с «любым хранилищем», «любым платёжным способом» или «любым экспортёром», и таких реализаций уже несколько.

## Абстрактные свойства
Свойства (\`@property\`) тоже можно сделать абстрактными. Для этого \`@property\` ставят сверху, а \`@abstractmethod\` — непосредственно над функцией:

\`\`\`python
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
        return 150_000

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

Наследник может реализовать абстрактное свойство как свойство (\`@property\`) — тогда значение вычисляется. Допустимо и просто завести атрибут класса с тем же именем: \`salary = 100_000\` в теле класса тоже «закрывает» абстрактное свойство, потому что имя переопределено.

Абстрактное свойство может требовать и сеттер:

\`\`\`python
class Shape(ABC):
    @property
    @abstractmethod
    def size(self): ...

    @size.setter
    @abstractmethod
    def size(self, value): ...
\`\`\`

> Старые декораторы \`abstractproperty\`, \`abstractclassmethod\` и \`abstractstaticmethod\` устарели — используйте комбинацию обычного декоратора и \`@abstractmethod\`.

## Практические советы
- Делайте абстрактный класс маленьким: 1–3 обязательных метода. Чем больше требований, тем сложнее писать реализации.
- Общий код (проверки, форматирование, «шаблонные методы») выносите в обычные методы абстрактного класса — наследники получат его бесплатно.
- Называйте интерфейсы по способности: \`Drawable\`, \`Storage\`, \`Exporter\`, \`PaymentMethod\`.
- Функции принимают абстрактный тип, а не конкретный: \`def save_all(storage: Storage)\`. Тогда для тестов легко подставить «фейковую» реализацию.
- Не превращайте каждый класс в абстрактный «на всякий случай». Абстракция окупается, когда реализаций действительно несколько.`,
    tasks: [
      {
        q: "Создайте абстрактный класс «Shape» (наследник «ABC») с абстрактным методом «area()» и обычным методом «describe()», который возвращает строку «<имя класса>: <площадь>» (имя класса берите через «type(self).__name__»). Создайте два конкретных класса: «Rect(w, h)» и «Square(side)».\n\nВвод: число n, затем n строк вида «rect 2 3» или «square 4» (целые числа). Для каждой фигуры напечатайте результат «describe()», а в конце строку «Сумма: <сумма площадей>».\n\nПример ввода:\n2\nrect 2 3\nsquare 4\nВывод:\nRect: 6\nSquare: 16\nСумма: 22",
        lang: "python",
        starter: "from abc import ABC, abstractmethod\n\n\nclass Shape(ABC):\n    pass\n",
        solution: "from abc import ABC, abstractmethod\n\n\nclass Shape(ABC):\n    @abstractmethod\n    def area(self):\n        pass\n\n    def describe(self):\n        return f\"{type(self).__name__}: {self.area()}\"\n\n\nclass Rect(Shape):\n    def __init__(self, w, h):\n        self.w = w\n        self.h = h\n\n    def area(self):\n        return self.w * self.h\n\n\nclass Square(Shape):\n    def __init__(self, side):\n        self.side = side\n\n    def area(self):\n        return self.side ** 2\n\n\nn = int(input())\nshapes = []\nfor _ in range(n):\n    parts = input().split()\n    if parts[0] == \"rect\":\n        shapes.append(Rect(int(parts[1]), int(parts[2])))\n    else:\n        shapes.append(Square(int(parts[1])))\nfor s in shapes:\n    print(s.describe())\nprint(f\"Сумма: {sum(s.area() for s in shapes)}\")",
        method: "«Shape» объявляет контракт: у любой фигуры есть «area()». Общий метод «describe()» написан один раз в базовом классе и вызывает «self.area()» — какой именно метод сработает, решает класс конкретного объекта. Наследники обязаны реализовать «area()», иначе их нельзя будет создать.",
        tests: [
          { input: "2\nrect 2 3\nsquare 4", expected: "Rect: 6\nSquare: 16\nСумма: 22" },
          { input: "1\nsquare 1", expected: "Square: 1\nСумма: 1" },
          { input: "3\nrect 10 2\nrect 1 7\nsquare 5", expected: "Rect: 20\nRect: 7\nSquare: 25\nСумма: 52" }
        ]
      },
      {
        q: "Создайте абстрактный класс «Animal» с двумя абстрактными методами «speak()» и «move()». Создайте наследников:\n- «Dog» — реализует оба метода («Гав» и «бегает»);\n- «Fish» — реализует только «move()» («плавает»);\n- «Bird» — реализует оба («Чирик» и «летает»).\n\nПрограмма читает строку с именами классов через пробел (Animal, Dog, Fish, Bird). Для каждого имени попробуйте создать объект. Если получилось, напечатайте «<Имя>: <speak()>, <move()>», если возникла ошибка «TypeError» — «<Имя>: абстрактный».\nПодсказка: классы удобно положить в словарь {\"Dog\": Dog, ...}.\n\nПример ввода:\nDog Fish\nВывод:\nDog: Гав, бегает\nFish: абстрактный",
        lang: "python",
        solution: "from abc import ABC, abstractmethod\n\n\nclass Animal(ABC):\n    @abstractmethod\n    def speak(self):\n        pass\n\n    @abstractmethod\n    def move(self):\n        pass\n\n\nclass Dog(Animal):\n    def speak(self):\n        return \"Гав\"\n\n    def move(self):\n        return \"бегает\"\n\n\nclass Fish(Animal):\n    def move(self):\n        return \"плавает\"\n\n\nclass Bird(Animal):\n    def speak(self):\n        return \"Чирик\"\n\n    def move(self):\n        return \"летает\"\n\n\nclasses = {\"Animal\": Animal, \"Dog\": Dog, \"Fish\": Fish, \"Bird\": Bird}\nfor name in input().split():\n    try:\n        obj = classes[name]()\n    except TypeError:\n        print(f\"{name}: абстрактный\")\n    else:\n        print(f\"{name}: {obj.speak()}, {obj.move()}\")",
        method: "Класс остаётся абстрактным, пока не реализованы ВСЕ его абстрактные методы. «Fish» реализовал только один, поэтому попытка создать объект вызывает «TypeError» — прямо в момент создания, а не при вызове «speak()». Ловим ошибку в «try/except», а ветка «else» выполняется, только если исключения не было.",
        tests: [
          { input: "Dog Fish", expected: "Dog: Гав, бегает\nFish: абстрактный" },
          { input: "Animal Bird Dog", expected: "Animal: абстрактный\nBird: Чирик, летает\nDog: Гав, бегает" },
          { input: "Fish Fish Bird", expected: "Fish: абстрактный\nFish: абстрактный\nBird: Чирик, летает" }
        ]
      },
      {
        q: "Шаблонный метод. Создайте абстрактный класс «Greeter» с абстрактным методом «greeting(name)», который возвращает строку приветствия, и обычным методом «greet_all(names)», который возвращает список приветствий для всех имён.\n\nНаследники:\n- «Formal» — «Здравствуйте, <name>!»;\n- «Friendly» — «Привет, <name>!».\n\nВвод: первая строка — стиль (formal или friendly), вторая — имена через пробел. Напечатайте каждое приветствие на отдельной строке.\n\nПример ввода:\nformal\nАнна Борис\nВывод:\nЗдравствуйте, Анна!\nЗдравствуйте, Борис!",
        lang: "python",
        solution: "from abc import ABC, abstractmethod\n\n\nclass Greeter(ABC):\n    @abstractmethod\n    def greeting(self, name):\n        pass\n\n    def greet_all(self, names):\n        return [self.greeting(n) for n in names]\n\n\nclass Formal(Greeter):\n    def greeting(self, name):\n        return f\"Здравствуйте, {name}!\"\n\n\nclass Friendly(Greeter):\n    def greeting(self, name):\n        return f\"Привет, {name}!\"\n\n\nstyle = input().strip()\nnames = input().split()\ngreeter = Formal() if style == \"formal\" else Friendly()\nfor line in greeter.greet_all(names):\n    print(line)",
        method: "Алгоритм «пройти по всем именам и собрать результаты» записан один раз в базовом классе, а изменяемая часть — сам текст приветствия — вынесена в абстрактный метод. Наследникам достаточно реализовать одну маленькую функцию. Такой приём называется «шаблонный метод».",
        tests: [
          { input: "formal\nАнна Борис", expected: "Здравствуйте, Анна!\nЗдравствуйте, Борис!" },
          { input: "friendly\nОля", expected: "Привет, Оля!" },
          { input: "friendly\nИван Пётр Мария", expected: "Привет, Иван!\nПривет, Пётр!\nПривет, Мария!" }
        ]
      },
      {
        q: "Интерфейс хранилища. Создайте абстрактный класс «Storage» с абстрактными методами «get(key)» (возвращает значение или None) и «set(key, value)». Реализуйте «MemoryStorage», хранящий данные в словаре.\nНапишите функцию «run(storage, commands)», которая работает с ЛЮБЫМ хранилищем: выполняет команды и печатает результаты.\n\nВвод: число n, затем n команд:\n- «set <ключ> <значение>» — сохранить;\n- «get <ключ>» — напечатать значение или «нет», если ключа нет.\n\nПример ввода:\n3\nset a 10\nget a\nget b\nВывод:\n10\nнет",
        lang: "python",
        solution: "from abc import ABC, abstractmethod\n\n\nclass Storage(ABC):\n    @abstractmethod\n    def get(self, key):\n        pass\n\n    @abstractmethod\n    def set(self, key, value):\n        pass\n\n\nclass MemoryStorage(Storage):\n    def __init__(self):\n        self.data = {}\n\n    def get(self, key):\n        return self.data.get(key)\n\n    def set(self, key, value):\n        self.data[key] = value\n\n\ndef run(storage, commands):\n    for cmd in commands:\n        parts = cmd.split()\n        if parts[0] == \"set\":\n            storage.set(parts[1], parts[2])\n        else:\n            value = storage.get(parts[1])\n            print(\"нет\" if value is None else value)\n\n\nn = int(input())\nrun(MemoryStorage(), [input() for _ in range(n)])",
        method: "Функция «run» знает только об интерфейсе «Storage»: она вызывает «get» и «set» и не догадывается, что внутри словарь. Завтра можно написать «FileStorage» или хранилище в базе данных — «run» менять не придётся. В этом и смысл интерфейса: код зависит от описания, а не от реализации.",
        tests: [
          { input: "3\nset a 10\nget a\nget b", expected: "10\nнет" },
          { input: "1\nget x", expected: "нет" },
          { input: "5\nset x 1\nset x 2\nget x\nset y 7\nget y", expected: "2\n7" }
        ]
      },
      {
        q: "Абстрактное свойство. Создайте абстрактный класс «Employee» с атрибутом «name», абстрактным свойством «salary» (объявите через «@property» и «@abstractmethod») и обычным методом «card()», возвращающим «<name>: <salary>».\nНаследники:\n- «Manager(name)» — зарплата всегда 150000;\n- «Intern(name, hours)» — зарплата hours * 300.\n\nВвод: число n, затем n строк «manager <имя>» или «intern <имя> <часы>». Напечатайте карточку каждого сотрудника и строку «Итого: <сумма зарплат>».\n\nПример ввода:\n2\nmanager Ира\nintern Петя 80\nВывод:\nИра: 150000\nПетя: 24000\nИтого: 174000",
        lang: "python",
        solution: "from abc import ABC, abstractmethod\n\n\nclass Employee(ABC):\n    def __init__(self, name):\n        self.name = name\n\n    @property\n    @abstractmethod\n    def salary(self):\n        pass\n\n    def card(self):\n        return f\"{self.name}: {self.salary}\"\n\n\nclass Manager(Employee):\n    @property\n    def salary(self):\n        return 150000\n\n\nclass Intern(Employee):\n    def __init__(self, name, hours):\n        super().__init__(name)\n        self.hours = hours\n\n    @property\n    def salary(self):\n        return self.hours * 300\n\n\nn = int(input())\nstaff = []\nfor _ in range(n):\n    parts = input().split()\n    if parts[0] == \"manager\":\n        staff.append(Manager(parts[1]))\n    else:\n        staff.append(Intern(parts[1], int(parts[2])))\nfor e in staff:\n    print(e.card())\nprint(f\"Итого: {sum(e.salary for e in staff)}\")",
        method: "Порядок декораторов важен: «@property» сверху, «@abstractmethod» — сразу над функцией. Наследник «закрывает» абстрактное свойство, объявив своё «@property salary». Обращаемся к свойству без скобок: «self.salary». «Intern» расширяет «__init__» и вызывает родительский через «super().__init__(name)».",
        tests: [
          { input: "2\nmanager Ира\nintern Петя 80", expected: "Ира: 150000\nПетя: 24000\nИтого: 174000" },
          { input: "1\nintern Аня 0", expected: "Аня: 0\nИтого: 0" },
          { input: "3\nmanager А\nmanager Б\nintern В 10", expected: "А: 150000\nБ: 150000\nВ: 3000\nИтого: 303000" }
        ]
      },
      {
        q: "Платёжные способы. Создайте абстрактный класс «PaymentMethod» с абстрактным методом «fee(amount)» (комиссия в рублях, целое число) и обычным методом «total(amount)», возвращающим amount + fee(amount).\nРеализации:\n- «Card» — комиссия 2% (amount * 2 // 100);\n- «Cash» — без комиссии;\n- «Crypto» — фиксированная комиссия 15.\n\nВвод: число n, затем n строк «<способ> <сумма>», где способ — card, cash или crypto. Для каждой строки напечатайте «<способ>: <total>», в конце — «Комиссия всего: <сумма комиссий>».\n\nПример ввода:\n2\ncard 1000\ncash 500\nВывод:\ncard: 1020\ncash: 500\nКомиссия всего: 20",
        lang: "python",
        solution: "from abc import ABC, abstractmethod\n\n\nclass PaymentMethod(ABC):\n    @abstractmethod\n    def fee(self, amount):\n        pass\n\n    def total(self, amount):\n        return amount + self.fee(amount)\n\n\nclass Card(PaymentMethod):\n    def fee(self, amount):\n        return amount * 2 // 100\n\n\nclass Cash(PaymentMethod):\n    def fee(self, amount):\n        return 0\n\n\nclass Crypto(PaymentMethod):\n    def fee(self, amount):\n        return 15\n\n\nmethods = {\"card\": Card(), \"cash\": Cash(), \"crypto\": Crypto()}\nn = int(input())\nfees = 0\nfor _ in range(n):\n    name, amount = input().split()\n    amount = int(amount)\n    m = methods[name]\n    fees += m.fee(amount)\n    print(f\"{name}: {m.total(amount)}\")\nprint(f\"Комиссия всего: {fees}\")",
        method: "Словарь «имя → объект» заменяет цепочку if/elif: выбор реализации происходит один раз, дальше код работает с общим интерфейсом. Новый способ оплаты добавляется одним классом и одной записью в словаре. Метод «total» общий — он написан в абстрактном классе и опирается на «fee».",
        tests: [
          { input: "2\ncard 1000\ncash 500", expected: "card: 1020\ncash: 500\nКомиссия всего: 20" },
          { input: "1\ncrypto 10", expected: "crypto: 25\nКомиссия всего: 15" },
          { input: "4\ncard 250\ncrypto 100\ncash 7\ncard 99", expected: "card: 255\ncrypto: 115\ncash: 7\ncard: 100\nКомиссия всего: 21" }
        ]
      },
      {
        q: "Несколько интерфейсов. Создайте два интерфейса (абстрактных класса из одного абстрактного метода):\n- «Drawable» с методом «draw()»;\n- «Resizable» с методом «resize(k)».\nКласс «Icon(size)» реализует оба: «draw()» возвращает «Иконка <size>px», «resize(k)» умножает размер на k. Класс «Label(text)» реализует только «Drawable»: «draw()» возвращает «Надпись: <text>».\n\nВвод: первая строка — размер иконки, вторая — текст надписи, третья — множитель k. Программа создаёт оба объекта, кладёт их в список и для каждого: если объект «Resizable» (проверка «isinstance»), вызывает «resize(k)»; затем печатает «draw()». В конце напечатайте «Resizable: <сколько объектов списка являются Resizable>».\n\nПример ввода:\n16\nOK\n2\nВывод:\nИконка 32px\nНадпись: OK\nResizable: 1",
        lang: "python",
        solution: "from abc import ABC, abstractmethod\n\n\nclass Drawable(ABC):\n    @abstractmethod\n    def draw(self):\n        pass\n\n\nclass Resizable(ABC):\n    @abstractmethod\n    def resize(self, k):\n        pass\n\n\nclass Icon(Drawable, Resizable):\n    def __init__(self, size):\n        self.size = size\n\n    def draw(self):\n        return f\"Иконка {self.size}px\"\n\n    def resize(self, k):\n        self.size *= k\n\n\nclass Label(Drawable):\n    def __init__(self, text):\n        self.text = text\n\n    def draw(self):\n        return f\"Надпись: {self.text}\"\n\n\nsize = int(input())\ntext = input()\nk = int(input())\nitems = [Icon(size), Label(text)]\nfor item in items:\n    if isinstance(item, Resizable):\n        item.resize(k)\n    print(item.draw())\nprint(f\"Resizable: {sum(isinstance(i, Resizable) for i in items)}\")",
        method: "В Python интерфейс — это абстрактный класс, где все методы абстрактные. Класс реализует несколько интерфейсов через множественное наследование: «class Icon(Drawable, Resizable)». Проверка «isinstance(item, Resizable)» спрашивает о способности объекта, а не о его конкретном классе. «sum» по логическим значениям считает количество True.",
        tests: [
          { input: "16\nOK\n2", expected: "Иконка 32px\nНадпись: OK\nResizable: 1" },
          { input: "10\nОтмена\n1", expected: "Иконка 10px\nНадпись: Отмена\nResizable: 1" },
          { input: "8\nСохранить\n4", expected: "Иконка 32px\nНадпись: Сохранить\nResizable: 1" }
        ]
      },
      {
        q: "Стандартные интерфейсы «collections.abc». Создайте класс «Bag», который хранит список элементов (передаётся в «__init__») и реализует «__len__» (количество элементов), «__iter__» (возвращает «iter(self.items)») и «__contains__(x)» (есть ли элемент).\n\nВвод: первая строка — элементы через пробел (может быть пустой), вторая — искомое слово. Напечатайте:\n- «Sized: True/False», «Iterable: True/False», «Container: True/False» — результаты «isinstance» для «Bag»;\n- «Размер: <len>»;\n- «Есть: да» или «Есть: нет» (через оператор «in»);\n- элементы через запятую с пробелом, полученные перебором «for» (или «-», если мешок пуст).\n\nПример ввода:\nяблоко груша\nгруша\nВывод:\nSized: True\nIterable: True\nContainer: True\nРазмер: 2\nЕсть: да\nяблоко, груша",
        lang: "python",
        solution: "from collections.abc import Sized, Iterable, Container\n\n\nclass Bag:\n    def __init__(self, items):\n        self.items = list(items)\n\n    def __len__(self):\n        return len(self.items)\n\n    def __iter__(self):\n        return iter(self.items)\n\n    def __contains__(self, x):\n        return x in self.items\n\n\nbag = Bag(input().split())\nword = input()\nprint(f\"Sized: {isinstance(bag, Sized)}\")\nprint(f\"Iterable: {isinstance(bag, Iterable)}\")\nprint(f\"Container: {isinstance(bag, Container)}\")\nprint(f\"Размер: {len(bag)}\")\nprint(\"Есть: да\" if word in bag else \"Есть: нет\")\nprint(\", \".join(x for x in bag) if len(bag) else \"-\")",
        method: "Абстрактные классы из «collections.abc» умеют сами проверять наличие нужных методов: «Bag» не наследуется от «Sized», но благодаря «__len__» считается его «виртуальным наследником». Обратите внимание: пустая первая строка даёт пустой список после «split()», и тогда печатаем «-».",
        tests: [
          { input: "яблоко груша\nгруша", expected: "Sized: True\nIterable: True\nContainer: True\nРазмер: 2\nЕсть: да\nяблоко, груша" },
          { input: "\nкот", expected: "Sized: True\nIterable: True\nContainer: True\nРазмер: 0\nЕсть: нет\n-" },
          { input: "a b c d\nz", expected: "Sized: True\nIterable: True\nContainer: True\nРазмер: 4\nЕсть: нет\na, b, c, d" }
        ]
      },
      {
        q: "Абстрактный метод класса. Создайте абстрактный класс «Parser» с абстрактным методом класса «parse(text)» (комбинация «@classmethod» и «@abstractmethod», последний — ближе к функции) и абстрактным методом «show()». Реализации:\n- «Point» — «parse(\"3,4\")» создаёт точку с x=3, y=4; «show()» возвращает «Point(3, 4)»;\n- «Color» — «parse(\"255,0,128\")» создаёт цвет; «show()» возвращает «Color(r=255, g=0, b=128)».\n\nВвод: число n, затем n строк вида «point 3,4» или «color 255,0,128». Напечатайте «show()» каждого созданного объекта.\n\nПример ввода:\n2\npoint 3,4\ncolor 255,0,128\nВывод:\nPoint(3, 4)\nColor(r=255, g=0, b=128)",
        lang: "python",
        solution: "from abc import ABC, abstractmethod\n\n\nclass Parser(ABC):\n    @classmethod\n    @abstractmethod\n    def parse(cls, text):\n        pass\n\n    @abstractmethod\n    def show(self):\n        pass\n\n\nclass Point(Parser):\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\n    @classmethod\n    def parse(cls, text):\n        x, y = map(int, text.split(\",\"))\n        return cls(x, y)\n\n    def show(self):\n        return f\"Point({self.x}, {self.y})\"\n\n\nclass Color(Parser):\n    def __init__(self, r, g, b):\n        self.r, self.g, self.b = r, g, b\n\n    @classmethod\n    def parse(cls, text):\n        r, g, b = map(int, text.split(\",\"))\n        return cls(r, g, b)\n\n    def show(self):\n        return f\"Color(r={self.r}, g={self.g}, b={self.b})\"\n\n\nkinds = {\"point\": Point, \"color\": Color}\nn = int(input())\nfor _ in range(n):\n    kind, text = input().split()\n    print(kinds[kind].parse(text).show())",
        method: "Абстрактным может быть и метод класса: каждая реализация обязана уметь «собирать себя из строки». Внутри «parse» используем «cls(...)», а не имя класса — так метод корректно работает и у возможных наследников. Метод вызывается у класса, без создания объекта: «Point.parse(\"3,4\")».",
        tests: [
          { input: "2\npoint 3,4\ncolor 255,0,128", expected: "Point(3, 4)\nColor(r=255, g=0, b=128)" },
          { input: "1\npoint -1,0", expected: "Point(-1, 0)" },
          { input: "3\ncolor 0,0,0\npoint 10,20\npoint 7,7", expected: "Color(r=0, g=0, b=0)\nPoint(10, 20)\nPoint(7, 7)" }
        ]
      },
      {
        q: "Система экспорта. Создайте абстрактный класс «Exporter» с абстрактным свойством «ext» (расширение файла) и абстрактным методом «export(rows)», который принимает список строк-записей (каждая запись — список полей) и возвращает текст. Обычный метод «filename(name)» возвращает «<name>.<ext>».\nРеализации:\n- «CsvExporter»: ext = \"csv\", каждая запись — поля через запятую;\n- «TsvExporter»: ext = \"tsv\", поля через « | » (пробел, черта, пробел);\n- «MdExporter»: ext = \"md\", каждая запись — «- » и поля через пробел.\nЗаписи в результате разделяются переводом строки.\n\nВвод: первая строка — формат (csv, tsv или md), вторая — имя отчёта, третья — n, затем n строк с полями через пробел. Напечатайте имя файла, а затем текст экспорта.\n\nПример ввода:\ncsv\nreport\n2\nАнна 30\nБорис 25\nВывод:\nreport.csv\nАнна,30\nБорис,25",
        lang: "python",
        solution: "from abc import ABC, abstractmethod\n\n\nclass Exporter(ABC):\n    @property\n    @abstractmethod\n    def ext(self):\n        pass\n\n    @abstractmethod\n    def export(self, rows):\n        pass\n\n    def filename(self, name):\n        return f\"{name}.{self.ext}\"\n\n\nclass CsvExporter(Exporter):\n    ext = \"csv\"\n\n    def export(self, rows):\n        return \"\\n\".join(\",\".join(r) for r in rows)\n\n\nclass TsvExporter(Exporter):\n    ext = \"tsv\"\n\n    def export(self, rows):\n        return \"\\n\".join(\" | \".join(r) for r in rows)\n\n\nclass MdExporter(Exporter):\n    @property\n    def ext(self):\n        return \"md\"\n\n    def export(self, rows):\n        return \"\\n\".join(\"- \" + \" \".join(r) for r in rows)\n\n\nexporters = {\"csv\": CsvExporter, \"tsv\": TsvExporter, \"md\": MdExporter}\nfmt = input().strip()\nname = input().strip()\nn = int(input())\nrows = [input().split() for _ in range(n)]\nexp = exporters[fmt]()\nprint(exp.filename(name))\nprint(exp.export(rows))",
        method: "Абстрактное свойство «ext» можно закрыть двумя способами: обычным атрибутом класса («ext = \"csv\"») или своим «@property» — оба варианта переопределяют имя, и класс становится конкретным. Общая логика (имя файла) живёт в базовом классе, различается только формат записи. Новый формат = новый класс + запись в словаре.",
        tests: [
          { input: "csv\nreport\n2\nАнна 30\nБорис 25", expected: "report.csv\nАнна,30\nБорис,25" },
          { input: "md\nlist\n1\nхлеб", expected: "list.md\n- хлеб" },
          { input: "tsv\ndata\n3\na b c\nd e f\n1 2 3", expected: "data.tsv\na | b | c\nd | e | f\n1 | 2 | 3" }
        ]
      }
    ],
    quiz: [
      { q: "Что произойдёт при создании объекта класса-наследника ABC, в котором остался нереализованный абстрактный метод?", o: ["Объект создастся, ошибка будет при вызове метода", "Возникнет TypeError при создании объекта", "Метод автоматически вернёт None", "Возникнет NotImplementedError"], a: 1, e: "Проверка выполняется в момент создания экземпляра: класс с хотя бы одним нереализованным абстрактным методом создать нельзя." },
      { q: "Что нужно импортировать, чтобы объявить абстрактный класс с абстрактным методом?", o: ["from abc import ABC, abstractmethod", "from abstract import Abstract", "import interface", "from typing import abstract"], a: 0, e: "Модуль стандартной библиотеки abc содержит класс ABC и декоратор abstractmethod." },
      { q: "Класс наследуется от ABC, но не содержит ни одного абстрактного метода. Можно ли создать его объект?", o: ["Нет, ABC всегда запрещает создание", "Только через super()", "Да, запрет появляется только при наличии абстрактных методов", "Только если определён __init__"], a: 2, e: "Само наследование от ABC ничего не запрещает; TypeError возникает, только если есть нереализованные абстрактные методы." },
      { q: "Как правильно объявить абстрактное свойство?", o: ["@abstractmethod над @property", "@property сверху, @abstractmethod сразу над функцией", "@abstractproperty — единственный способ", "Свойства не могут быть абстрактными"], a: 1, e: "@abstractmethod должен быть самым внутренним декоратором: сначала @property, под ним @abstractmethod." },
      { q: "Что такое интерфейс в Python?", o: ["Специальное ключевое слово interface", "Модуль из стандартной библиотеки", "Класс без атрибутов", "Абстрактный класс, все методы которого абстрактные"], a: 3, e: "Отдельной конструкции нет: интерфейс выражают абстрактным классом только с абстрактными методами." },
      { q: "Может ли абстрактный класс содержать обычные (неабстрактные) методы?", o: ["Да, и наследники получают их готовыми", "Нет, все методы должны быть абстрактными", "Только статические", "Только если нет абстрактных свойств"], a: 0, e: "Абстрактный класс часто содержит общий код (шаблонный метод), который опирается на абстрактные методы." },
      { q: "Что делает Printable.register(Report)?", o: ["Копирует методы Printable в Report", "Проверяет, что Report реализует все методы", "Делает Report виртуальным наследником: isinstance(Report(), Printable) вернёт True", "Удаляет абстрактные методы из Printable"], a: 2, e: "register объявляет класс виртуальным подклассом без проверки методов — это обещание программиста." },
      { q: "Почему isinstance(obj, collections.abc.Sized) может вернуть True для класса, который не наследует Sized?", o: ["Это ошибка Python", "Sized автоматически проверяет наличие метода __len__", "Все классы наследуют Sized", "Только для встроенных типов"], a: 1, e: "Многие ABC из collections.abc распознают классы по наличию нужных методов (__len__, __iter__ и т.д.)." },
      { q: "Чем абстрактный метод отличается от метода, который просто делает raise NotImplementedError?", o: ["Ничем", "NotImplementedError запрещает создание объекта", "Абстрактный метод нельзя вызвать через super()", "Абстрактный метод не даёт создать неполный класс, а NotImplementedError срабатывает лишь при вызове"], a: 3, e: "Ошибка из-за abstractmethod видна сразу при создании объекта, а NotImplementedError — только когда метод вызвали." },
      { q: "Где хранится набор имён нереализованных абстрактных методов класса?", o: ["В атрибуте __abstractmethods__", "В __dict__ экземпляра", "В __mro__", "Нигде, он вычисляется при каждом вызове"], a: 0, e: "ABCMeta сохраняет frozenset имён в атрибуте класса __abstractmethods__." }
    ]
  },
  {
    id: "oop-60-1",
    body: `## Что такое dunder-методы
**Специальные методы** (их называют **dunder-методами** — от «double underscore», «двойное подчёркивание») — это методы с именами вида \`__имя__\`. Вы почти никогда не вызываете их напрямую. Их вызывает сам Python, когда вы пользуетесь встроенным синтаксисом: создаёте объект, печатаете его, сравниваете через \`==\`, кладёте в множество.

\`\`\`python
x = 5
print(x + 3)          # 8   — на самом деле x.__add__(3)
print(len("abc"))     # 3   — "abc".__len__()
print(str(x))         # 5   — x.__str__()
\`\`\`

Определяя такие методы в своих классах, вы учите свои объекты вести себя как встроенные типы. В этом уроке разберём методы жизненного цикла, строковые представления, сравнения и хеширование. Следующие два урока посвящены арифметике и битовым операциям.

> Не придумывайте собственные имена в формате \`__имя__\` — они зарезервированы для языка.

## __new__() — создание объекта
Когда вы пишете \`Point(1, 2)\`, Python выполняет два шага: сначала \`Point.__new__(Point, 1, 2)\` **создаёт** пустой объект, затем \`__init__\` его **настраивает**. \`__new__\` — это статический метод (декоратор писать не нужно), который получает класс \`cls\` и должен вернуть новый экземпляр. Обычно он делегирует работу родителю через \`super().__new__(cls)\`.

\`\`\`python
class Point:
    def __new__(cls, *args):
        print("__new__: создаю объект", cls.__name__)
        return super().__new__(cls)

    def __init__(self, x, y):
        print("__init__: заполняю атрибуты")
        self.x, self.y = x, y

p = Point(1, 2)
# __new__: создаю объект Point
# __init__: заполняю атрибуты
\`\`\`

Переопределять \`__new__\` нужно редко. Типичные случаи:

- **одиночка (singleton)** — класс, у которого существует только один экземпляр;
- **кеширование** объектов — вернуть уже созданный объект вместо нового;
- наследование от **неизменяемых** типов (\`int\`, \`str\`, \`tuple\`): их значение задаётся при создании, и в \`__init__\` менять его уже поздно.

\`\`\`python
class Singleton:
    _instance = None
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

a = Singleton()
b = Singleton()
print(a is b)        # True

class UpperStr(str):
    def __new__(cls, value):
        return super().__new__(cls, value.upper())

print(UpperStr("привет"))   # ПРИВЕТ
\`\`\`

Если \`__new__\` возвращает объект не своего класса, \`__init__\` не вызывается.

## __init__() — инициализация
\`__init__\` получает уже созданный объект \`self\` и заполняет его атрибуты. Он **ничего не возвращает** (точнее, должен вернуть \`None\`; попытка вернуть значение вызовет \`TypeError\`). Здесь же удобно проверять входные данные:

\`\`\`python
class Temperature:
    def __init__(self, celsius):
        if celsius < -273.15:
            raise ValueError("Ниже абсолютного нуля")
        self.celsius = celsius

t = Temperature(20)
print(t.celsius)     # 20
\`\`\`

При наследовании не забывайте вызывать \`super().__init__(...)\`, иначе атрибуты родителя не будут созданы.

## __del__() — финализатор
\`__del__\` вызывается, когда объект уничтожается сборщиком мусора — обычно в момент, когда на него не осталось ссылок. Важно: \`del x\` удаляет **имя**, а не объект; если на объект ссылается кто-то ещё, \`__del__\` не сработает.

\`\`\`python
class Resource:
    def __init__(self, name):
        self.name = name
        print("открыт", name)
    def __del__(self):
        print("закрыт", self.name)

r = Resource("файл")    # открыт файл
r2 = r
del r                   # ничего: есть ещё ссылка r2
del r2                  # закрыт файл
\`\`\`

На \`__del__\` нельзя полагаться для важных действий: момент вызова не гарантирован (циклические ссылки, завершение программы). Для освобождения ресурсов используйте \`with\` и менеджеры контекста.

## __repr__() и __str__() — строковые представления
У объекта два строковых представления:

- \`__str__\` — «для людей»: вызывается функциями \`print()\`, \`str()\`, f-строками;
- \`__repr__\` — «для разработчиков»: однозначное описание, по возможности такое, чтобы его можно было вставить в код и получить равный объект. Его показывают \`repr()\`, интерактивная консоль, а также \`print\` для объектов **внутри списков и словарей**.

\`\`\`python
class Money:
    def __init__(self, amount, currency):
        self.amount, self.currency = amount, currency
    def __repr__(self):
        return f"Money({self.amount!r}, {self.currency!r})"
    def __str__(self):
        return f"{self.amount} {self.currency}"

m = Money(100, "RUB")
print(m)            # 100 RUB
print(repr(m))      # Money(100, 'RUB')
print([m])          # [Money(100, 'RUB')]
print(f"{m!r}")     # Money(100, 'RUB')
\`\`\`

Если \`__str__\` не определён, Python использует \`__repr__\`. Обратное неверно. Поэтому правило: **всегда определяйте \`__repr__\`**, а \`__str__\` — когда нужен отдельный «красивый» вид. Без них объект печатается как \`<__main__.Money object at 0x7f...>\`.

Пометка \`!r\` в f-строке вызывает \`repr()\` для значения — так строки попадают в результат в кавычках.

## __format__() — форматирование
\`__format__(self, spec)\` вызывается функцией \`format(obj, spec)\` и f-строками вида \`f"{obj:spec}"\`. Аргумент \`spec\` — всё, что стоит после двоеточия. Вы сами решаете, что он означает.

\`\`\`python
class Money:
    def __init__(self, amount):
        self.amount = amount
    def __format__(self, spec):
        if spec == "short":
            return f"{self.amount // 1000}k"
        if spec == "":
            return f"{self.amount} ₽"
        return format(self.amount, spec) + " ₽"   # стандартные форматы чисел

m = Money(25000)
print(f"{m}")          # 25000 ₽
print(f"{m:short}")    # 25k
print(f"{m:,}")        # 25,000 ₽
print(format(m, ">8")) #    25000 ₽
\`\`\`

Без своего \`__format__\` объект поддерживает только пустую спецификацию (результат совпадает с \`str()\`); \`f"{obj:>10}"\` вызовет \`TypeError\`.

## __bytes__() — преобразование в байты
\`__bytes__\` вызывается функцией \`bytes(obj)\` и должен вернуть объект типа \`bytes\`. Это нужно для записи объекта в бинарный файл или отправки по сети.

\`\`\`python
class Packet:
    def __init__(self, cmd, value):
        self.cmd, self.value = cmd, value
    def __bytes__(self):
        return bytes([self.cmd, self.value])

p = Packet(1, 255)
print(bytes(p))          # b'\\x01\\xff'
print(list(bytes(p)))    # [1, 255]

class Note:
    def __init__(self, text):
        self.text = text
    def __bytes__(self):
        return self.text.encode("utf-8")

print(len(bytes(Note("Привет"))))   # 12 — кириллица занимает 2 байта на букву
\`\`\`

## Сравнения: __eq__() и __ne__()
По умолчанию \`a == b\` для ваших объектов сравнивает **идентичность** (то же, что \`a is b\`). Чтобы сравнивать по значению, определите \`__eq__\`:

\`\`\`python
class Point:
    def __init__(self, x, y):
        self.x, self.y = x, y
    def __eq__(self, other):
        if not isinstance(other, Point):
            return NotImplemented
        return (self.x, self.y) == (other.x, other.y)

print(Point(1, 2) == Point(1, 2))   # True
print(Point(1, 2) != Point(3, 4))   # True — __ne__ получен автоматически
print(Point(1, 2) == "текст")       # False
\`\`\`

Обратите внимание на \`NotImplemented\` (это специальное значение, не исключение!). Им метод сообщает «я не умею сравнивать с таким типом». Тогда Python попробует отражённую операцию у второго объекта, а если и она не сработает — для \`==\` вернёт \`False\` (сравнит идентичность).

\`__ne__\` (для \`!=\`) обычно писать не нужно: по умолчанию он вызывает \`__eq__\` и инвертирует результат. Определяйте его, только если логика действительно особая.

## Сравнения порядка: __lt__(), __le__(), __gt__(), __ge__()
Операторы \`<\`, \`<=\`, \`>\`, \`>=\` вызывают \`__lt__\`, \`__le__\`, \`__gt__\` и \`__ge__\` (less than, less or equal, greater than, greater or equal). Если определён \`__lt__\`, работают \`sorted()\`, \`min()\`, \`max()\` и \`list.sort()\`.

\`\`\`python
class Version:
    def __init__(self, text):
        self.parts = tuple(int(p) for p in text.split("."))
    def __repr__(self):
        return "Version(" + repr(".".join(map(str, self.parts))) + ")"
    def __eq__(self, other):
        return self.parts == other.parts
    def __lt__(self, other):
        return self.parts < other.parts
    def __le__(self, other):
        return self.parts <= other.parts
    def __gt__(self, other):
        return self.parts > other.parts
    def __ge__(self, other):
        return self.parts >= other.parts

a, b = Version("1.10.0"), Version("1.9.3")
print(a > b)                 # True (как строки было бы False!)
print(sorted([a, b]))        # [Version('1.9.3'), Version('1.10.0')]
print(max([a, b]))           # Version('1.10.0')
\`\`\`

Python умеет «отражать» сравнения: если для \`a > b\` у \`a\` нет \`__gt__\` (или он вернул \`NotImplemented\`), будет вызван \`b.__lt__(a)\`. Поэтому для сортировки достаточно одного \`__lt__\`.

### functools.total_ordering
Писать все шесть методов утомительно. Декоратор \`functools.total_ordering\` достраивает недостающие методы по \`__eq__\` и одному из методов порядка:

\`\`\`python
from functools import total_ordering

@total_ordering
class Student:
    def __init__(self, name, score):
        self.name, self.score = name, score
    def __eq__(self, other):
        return self.score == other.score
    def __lt__(self, other):
        return self.score < other.score

a, b = Student("Аня", 90), Student("Боря", 85)
print(a >= b, a <= b)        # True False
\`\`\`

Типичная ошибка — сравнение по одному полю в \`__eq__\` и по другому в \`__lt__\`: тогда может оказаться, что \`a == b\`, но \`a < b\`. Сравнивайте по одному и тому же ключу, удобнее всего — по кортежу полей.

## __hash__() — хеширование
Чтобы объект можно было положить в \`set\` или использовать ключом словаря, он должен быть **хешируемым**: у него есть \`__hash__\`, возвращающий целое число, которое не меняется, пока объект живёт. Главное правило: **равные объекты обязаны иметь равные хеши** (\`a == b\` → \`hash(a) == hash(b)\`).

Важная деталь: если вы определили \`__eq__\`, но не \`__hash__\`, Python ставит \`__hash__ = None\` — объект становится нехешируемым:

\`\`\`python
class P:
    def __init__(self, x):
        self.x = x
    def __eq__(self, other):
        return self.x == other.x

try:
    {P(1)}
except TypeError as e:
    print(e)          # unhashable type: 'P'
\`\`\`

Правильный способ — хешировать тот же кортеж полей, по которому сравниваете:

\`\`\`python
class Point:
    def __init__(self, x, y):
        self._x, self._y = x, y
    def __eq__(self, other):
        return isinstance(other, Point) and (self._x, self._y) == (other._x, other._y)
    def __hash__(self):
        return hash((self._x, self._y))

pts = {Point(1, 2), Point(1, 2), Point(3, 4)}
print(len(pts))                  # 2 — дубликаты убраны
d = {Point(0, 0): "начало"}
print(d[Point(0, 0)])            # начало
\`\`\`

Хешируемыми имеет смысл делать только **неизменяемые** объекты. Если поменять поле объекта, лежащего в множестве, его хеш изменится, и множество перестанет его находить. Поэтому поля в примере сделаны «защищёнными» (\`_x\`) и не меняются после создания.

## Итоги и советы
- \`__new__\` создаёт объект, \`__init__\` настраивает, \`__del__\` вызывается при уничтожении (без гарантий момента).
- Всегда пишите \`__repr__\`; \`__str__\` — для красивого вывода; \`__format__\` — для своих спецификаций в f-строках; \`__bytes__\` — для \`bytes(obj)\`.
- \`__eq__\` + \`NotImplemented\` для чужих типов; \`__ne__\` обычно получается сам.
- Для сортировки хватит \`__lt__\`; полный набор сравнений даёт \`@total_ordering\`.
- Определили \`__eq__\` — решите судьбу \`__hash__\`: либо хеш от тех же полей (для неизменяемых объектов), либо оставьте объект нехешируемым.`,
    tasks: [
      {
        q: "Создайте класс «Book(title, author)» с методами:\n- «__str__» — возвращает «<title> — <author>»;\n- «__repr__» — возвращает «Book('<title>', '<author>')» (используйте «!r» в f-строке).\n\nВвод: число n, затем n пар строк (название, автор). Напечатайте каждую книгу через «print(book)», а в последней строке — весь список книг через «print(books)».\n\nПример ввода:\n1\nНос\nГоголь\nВывод:\nНос — Гоголь\n[Book('Нос', 'Гоголь')]",
        lang: "python",
        solution: "class Book:\n    def __init__(self, title, author):\n        self.title = title\n        self.author = author\n\n    def __str__(self):\n        return f\"{self.title} — {self.author}\"\n\n    def __repr__(self):\n        return f\"Book({self.title!r}, {self.author!r})\"\n\n\nn = int(input())\nbooks = [Book(input(), input()) for _ in range(n)]\nfor b in books:\n    print(b)\nprint(books)",
        method: "«print(b)» вызывает «__str__», а печать списка показывает элементы через «__repr__». Пометка «!r» вставляет «repr()» строки — с кавычками, поэтому получается запись, похожая на код создания объекта.",
        tests: [
          { input: "1\nНос\nГоголь", expected: "Нос — Гоголь\n[Book('Нос', 'Гоголь')]" },
          { input: "0", expected: "[]" },
          { input: "2\nМуму\nТургенев\nОбломов\nГончаров", expected: "Муму — Тургенев\nОбломов — Гончаров\n[Book('Муму', 'Тургенев'), Book('Обломов', 'Гончаров')]" }
        ]
      },
      {
        q: "Создайте класс «Point(x, y)» с методом «__eq__»: точки равны, если совпадают обе координаты; если второй объект — не «Point», верните «NotImplemented». Метод «__ne__» не пишите — он получится автоматически.\n\nВвод: три строки с координатами точек p1, p2, p3 в формате «x y». Напечатайте четыре строки: результат «p1 == p2», результат «p1 != p3», результат «p1 == \"точка\"» и «Совпадений: <k>», где k = [p2, p3].count(p1) (метод «count» сравнивает элементы через «==»).\n\nПример ввода:\n1 2\n1 2\n3 4\nВывод:\nTrue\nTrue\nFalse\nСовпадений: 1",
        lang: "python",
        solution: "class Point:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\n    def __eq__(self, other):\n        if not isinstance(other, Point):\n            return NotImplemented\n        return (self.x, self.y) == (other.x, other.y)\n\n\np1 = Point(*map(int, input().split()))\np2 = Point(*map(int, input().split()))\np3 = Point(*map(int, input().split()))\nprint(p1 == p2)\nprint(p1 != p3)\nprint(p1 == \"точка\")\nprint(f\"Совпадений: {[p2, p3].count(p1)}\")",
        method: "Сравниваем кортежи координат — это короче, чем «self.x == other.x and self.y == other.y». «NotImplemented» говорит Python «не умею сравнивать с этим типом»; для «==» Python тогда вернёт False. Оператор «!=» по умолчанию вызывает «__eq__» и инвертирует результат. Метод списка «count» тоже пользуется «==», поэтому без «__eq__» он нашёл бы только тот же самый объект.",
        tests: [
          { input: "1 2\n1 2\n3 4", expected: "True\nTrue\nFalse\nСовпадений: 1" },
          { input: "0 0\n0 1\n0 0", expected: "False\nFalse\nFalse\nСовпадений: 1" },
          { input: "7 -3\n7 -3\n7 -3", expected: "True\nFalse\nFalse\nСовпадений: 2" }
        ]
      },
      {
        q: "Создайте класс «Version», который принимает строку вида «1.10.2» и хранит кортеж целых чисел. Определите «__eq__» и «__lt__» (сравнение кортежей) и «__str__», возвращающий исходную запись через точки.\n\nВвод: строка с версиями через пробел. Напечатайте версии, отсортированные по возрастанию (через пробел), затем строку «max: <наибольшая>».\n\nПример ввода:\n1.10.0 1.9.3 1.2\nВывод:\n1.2 1.9.3 1.10.0\nmax: 1.10.0",
        lang: "python",
        solution: "class Version:\n    def __init__(self, text):\n        self.parts = tuple(int(p) for p in text.split(\".\"))\n\n    def __eq__(self, other):\n        return self.parts == other.parts\n\n    def __lt__(self, other):\n        return self.parts < other.parts\n\n    def __str__(self):\n        return \".\".join(str(p) for p in self.parts)\n\n\nversions = [Version(v) for v in input().split()]\nprint(\" \".join(str(v) for v in sorted(versions)))\nprint(f\"max: {max(versions)}\")",
        method: "Строки сравниваются посимвольно, поэтому «\"1.10\" < \"1.9\"». Кортежи чисел сравниваются поэлементно как числа: (1, 10) > (1, 9). Для «sorted()» и «max()» достаточно «__lt__» — «max» тоже пользуется оператором «<» (и отражённым «>»).",
        tests: [
          { input: "1.10.0 1.9.3 1.2", expected: "1.2 1.9.3 1.10.0\nmax: 1.10.0" },
          { input: "2.0", expected: "2.0\nmax: 2.0" },
          { input: "0.1.1 0.1 3.0.0 0.10 0.9.9", expected: "0.1 0.1.1 0.9.9 0.10 3.0.0\nmax: 3.0.0" }
        ]
      },
      {
        q: "Создайте класс «Money(rubles, kopecks)», который хранит сумму в копейках. Определите ВСЕ шесть методов сравнения явно: «__eq__», «__ne__», «__lt__», «__le__», «__gt__», «__ge__» (сравнение по сумме в копейках). Метод «__str__» возвращает «<рубли>.<копейки двумя цифрами> ₽».\n\nВвод: две строки, в каждой — рубли и копейки через пробел. Напечатайте обе суммы через « и », затем строку из шести результатов через пробел в порядке: ==, !=, <, <=, >, >=.\n\nПример ввода:\n10 50\n10 5\nВывод:\n10.50 ₽ и 10.05 ₽\nFalse True False False True True",
        lang: "python",
        solution: "class Money:\n    def __init__(self, rubles, kopecks):\n        self.total = rubles * 100 + kopecks\n\n    def __str__(self):\n        return f\"{self.total // 100}.{self.total % 100:02d} ₽\"\n\n    def __eq__(self, other):\n        return self.total == other.total\n\n    def __ne__(self, other):\n        return self.total != other.total\n\n    def __lt__(self, other):\n        return self.total < other.total\n\n    def __le__(self, other):\n        return self.total <= other.total\n\n    def __gt__(self, other):\n        return self.total > other.total\n\n    def __ge__(self, other):\n        return self.total >= other.total\n\n\na = Money(*map(int, input().split()))\nb = Money(*map(int, input().split()))\nprint(f\"{a} и {b}\")\nprint(a == b, a != b, a < b, a <= b, a > b, a >= b)",
        method: "Хранить деньги в копейках (целым числом) удобно: сравнения становятся сравнением целых чисел, нет проблем с дробями. Каждый оператор вызывает свой метод: «<» — «__lt__», «<=» — «__le__» и т.д. Формат «:02d» дополняет копейки нулём слева: 5 → «05».",
        tests: [
          { input: "10 50\n10 5", expected: "10.50 ₽ и 10.05 ₽\nFalse True False False True True" },
          { input: "3 0\n3 0", expected: "3.00 ₽ и 3.00 ₽\nTrue False False True False True" },
          { input: "0 99\n1 0", expected: "0.99 ₽ и 1.00 ₽\nFalse True True True False False" }
        ]
      },
      {
        q: "Создайте неизменяемый класс «Point(x, y)» (координаты храните в «_x» и «_y») с «__eq__» и «__hash__», чтобы точки можно было складывать в множество и использовать ключами словаря. Хеш считайте от кортежа координат.\n\nВвод: число n, затем n строк «x y». Напечатайте:\n- «Уникальных: <количество разных точек>» (через множество);\n- затем для каждой уникальной точки в порядке первого появления строку «(x, y): <сколько раз встретилась>» (используйте словарь с ключами-точками).\n\nПример ввода:\n3\n1 2\n3 4\n1 2\nВывод:\nУникальных: 2\n(1, 2): 2\n(3, 4): 1",
        lang: "python",
        solution: "class Point:\n    def __init__(self, x, y):\n        self._x = x\n        self._y = y\n\n    def __eq__(self, other):\n        return isinstance(other, Point) and (self._x, self._y) == (other._x, other._y)\n\n    def __hash__(self):\n        return hash((self._x, self._y))\n\n    def __repr__(self):\n        return f\"({self._x}, {self._y})\"\n\n\nn = int(input())\npoints = [Point(*map(int, input().split())) for _ in range(n)]\nprint(f\"Уникальных: {len(set(points))}\")\ncounts = {}\nfor p in points:\n    counts[p] = counts.get(p, 0) + 1\nfor p, c in counts.items():\n    print(f\"{p}: {c}\")",
        method: "Если определить только «__eq__», Python сделает объект нехешируемым («__hash__ = None»), и «set(points)» упадёт с TypeError. Хеш обязан согласовываться с равенством: равные точки дают одинаковый «hash((x, y))». Словарь сохраняет порядок вставки, поэтому точки выводятся в порядке первого появления.",
        tests: [
          { input: "3\n1 2\n3 4\n1 2", expected: "Уникальных: 2\n(1, 2): 2\n(3, 4): 1" },
          { input: "1\n0 0", expected: "Уникальных: 1\n(0, 0): 1" },
          { input: "5\n1 1\n2 2\n1 1\n1 1\n2 2", expected: "Уникальных: 2\n(1, 1): 3\n(2, 2): 2" }
        ]
      },
      {
        q: "Создайте класс «Money(amount)» (целое число рублей) с методом «__format__(spec)»:\n- пустая спецификация — «<amount> ₽»;\n- «short» — тысячи с буквой k: «<amount // 1000>k»;\n- «words» — «<amount> руб.»;\n- любая другая спецификация применяется к числу стандартно (format(self.amount, spec)) и к результату добавляется « ₽».\n\nВвод: первая строка — сумма, вторая — спецификации через пробел (может быть пустой). Напечатайте «f\"{m}\"», а затем для каждой спецификации — результат «format(m, spec)» на отдельной строке.\n\nПример ввода:\n25000\nshort ,\nВывод:\n25000 ₽\n25k\n25,000 ₽",
        lang: "python",
        solution: "class Money:\n    def __init__(self, amount):\n        self.amount = amount\n\n    def __format__(self, spec):\n        if spec == \"\":\n            return f\"{self.amount} ₽\"\n        if spec == \"short\":\n            return f\"{self.amount // 1000}k\"\n        if spec == \"words\":\n            return f\"{self.amount} руб.\"\n        return format(self.amount, spec) + \" ₽\"\n\n\nm = Money(int(input()))\nprint(f\"{m}\")\nfor spec in input().split():\n    print(format(m, spec))",
        method: "Всё, что стоит после двоеточия в f-строке, попадает в «__format__» строкой «spec». Свои ключевые слова обрабатываем сами, а остальные делегируем встроенному форматированию чисел через «format(self.amount, spec)» — так работают «,», «>10», «08d» и другие стандартные форматы.",
        tests: [
          { input: "25000\nshort ,", expected: "25000 ₽\n25k\n25,000 ₽" },
          { input: "999\nshort", expected: "999 ₽\n0k" },
          { input: "1234567\nwords >10 short 012,", expected: "1234567 ₽\n1234567 руб.\n   1234567 ₽\n1234k\n0,001,234,567 ₽" }
        ]
      },
      {
        q: "Создайте класс «Note(text)» с методом «__bytes__», который возвращает текст в кодировке UTF-8, и класс «Packet(cmd, values)» (cmd — число 0–255, values — список чисел 0–255), у которого «__bytes__» возвращает байты: сначала cmd, затем длина списка values, затем сами values.\n\nВвод: первая строка — текст заметки, вторая — числа пакета через пробел (первое — cmd, остальные — values). Напечатайте:\n- «Заметка: <количество байт>»;\n- «Пакет: <bytes(packet).hex()>» (шестнадцатеричная запись);\n- «Длина пакета: <количество байт>».\n\nПример ввода:\nHi\n1 255 16\nВывод:\nЗаметка: 2\nПакет: 0102ff10\nДлина пакета: 4",
        lang: "python",
        solution: "class Note:\n    def __init__(self, text):\n        self.text = text\n\n    def __bytes__(self):\n        return self.text.encode(\"utf-8\")\n\n\nclass Packet:\n    def __init__(self, cmd, values):\n        self.cmd = cmd\n        self.values = values\n\n    def __bytes__(self):\n        return bytes([self.cmd, len(self.values)] + self.values)\n\n\nnote = Note(input())\nnums = list(map(int, input().split()))\npacket = Packet(nums[0], nums[1:])\nprint(f\"Заметка: {len(bytes(note))}\")\nprint(f\"Пакет: {bytes(packet).hex()}\")\nprint(f\"Длина пакета: {len(bytes(packet))}\")",
        method: "Функция «bytes(obj)» вызывает «obj.__bytes__()», и метод обязан вернуть именно «bytes». «bytes([1, 2, 255])» строит байты из списка чисел 0–255. Обратите внимание: в UTF-8 кириллическая буква занимает 2 байта, поэтому «Привет» — это 12 байт, а не 6.",
        tests: [
          { input: "Hi\n1 255 16", expected: "Заметка: 2\nПакет: 0102ff10\nДлина пакета: 4" },
          { input: "Привет\n7", expected: "Заметка: 12\nПакет: 0700\nДлина пакета: 2" },
          { input: "Ёж!\n200 0 1 2 3", expected: "Заметка: 5\nПакет: c80400010203\nДлина пакета: 6" }
        ]
      },
      {
        q: "Кеширование через «__new__». Создайте класс «Color(name)», у которого для одного и того же имени всегда возвращается один и тот же объект. Храните созданные объекты в атрибуте класса «_cache» (словарь), а в «__new__» возвращайте объект из кеша, если он там есть. Также ведите атрибут класса «created» — сколько объектов действительно создано через «super().__new__(cls)».\n\nВвод: строка с названиями цветов через пробел. Создайте «Color» для каждого названия и напечатайте:\n- «Создано: <Color.created>»;\n- «Первый и последний — один объект: True/False» (через «is»).\n\nПример ввода:\nred green red\nВывод:\nСоздано: 2\nПервый и последний — один объект: True",
        lang: "python",
        solution: "class Color:\n    _cache = {}\n    created = 0\n\n    def __new__(cls, name):\n        if name not in cls._cache:\n            obj = super().__new__(cls)\n            obj.name = name\n            cls._cache[name] = obj\n            cls.created += 1\n        return cls._cache[name]\n\n\ncolors = [Color(n) for n in input().split()]\nprint(f\"Создано: {Color.created}\")\nprint(f\"Первый и последний — один объект: {colors[0] is colors[-1]}\")",
        method: "«__new__» вызывается раньше «__init__» и решает, какой объект вернуть. Если имя уже есть в кеше, возвращаем старый объект — новый не создаётся. Атрибут «name» задаём прямо в «__new__», а «__init__» не пишем: иначе он вызывался бы заново для объекта из кеша. «is» проверяет, что это один и тот же объект.",
        tests: [
          { input: "red green red", expected: "Создано: 2\nПервый и последний — один объект: True" },
          { input: "blue", expected: "Создано: 1\nПервый и последний — один объект: True" },
          { input: "a b c a b d", expected: "Создано: 4\nПервый и последний — один объект: False" }
        ]
      },
      {
        q: "Наследование от неизменяемого типа. Создайте класс «Percent(int)», который при создании ограничивает значение диапазоном 0..100 (меньше 0 → 0, больше 100 → 100). Так как «int» неизменяемый, значение нужно подставить в «__new__»: «super().__new__(cls, value)». Добавьте «__str__», возвращающий «<число>%».\n\nВвод: числа через пробел. Создайте из каждого «Percent» и напечатайте:\n- все значения через пробел (через «str»);\n- «Сумма: <сумма>» — объекты остаются числами, «sum» работает;\n- «Тип: <имя класса первого элемента>».\n\nПример ввода:\n50 120 -5\nВывод:\n50% 100% 0%\nСумма: 150\nТип: Percent",
        lang: "python",
        solution: "class Percent(int):\n    def __new__(cls, value):\n        value = max(0, min(100, value))\n        return super().__new__(cls, value)\n\n    def __str__(self):\n        return f\"{int(self)}%\"\n\n\nvalues = [Percent(int(x)) for x in input().split()]\nprint(\" \".join(str(v) for v in values))\nprint(f\"Сумма: {sum(values)}\")\nprint(f\"Тип: {type(values[0]).__name__}\")",
        method: "Значение «int» фиксируется в момент создания, поэтому в «__init__» его уже не изменить — корректировать нужно в «__new__». Внутри «__str__» пишем «int(self)», а не «f\"{self}%\"»: f-строка вызвала бы «__format__» → «__str__» снова, и получилась бы бесконечная рекурсия. Сумма объектов «Percent» — обычное «int».",
        tests: [
          { input: "50 120 -5", expected: "50% 100% 0%\nСумма: 150\nТип: Percent" },
          { input: "100", expected: "100%\nСумма: 100\nТип: Percent" },
          { input: "7 -100 33 200", expected: "7% 0% 33% 100%\nСумма: 140\nТип: Percent" }
        ]
      },
      {
        q: "Финализатор «__del__». Создайте класс «Resource(name)»: при создании он печатает «открыт <name>», а в «__del__» — «закрыт <name>».\n\nВвод: число n, затем n команд «open <имя>» или «close <имя>». Храните ресурсы в словаре «registry» (имя → объект) и не сохраняйте их в других переменных. «open» создаёт ресурс и кладёт в словарь, «close» удаляет запись из словаря через «del registry[name]» — после этого на объект не остаётся ссылок и срабатывает «__del__».\nПосле команд напечатайте «активно: <число ресурсов в словаре>», затем «завершение» и очистите словарь методом «clear()» (оставшиеся ресурсы закроются в порядке открытия).\n\nПример ввода:\n3\nopen db\nopen log\nclose db\nВывод:\nоткрыт db\nоткрыт log\nзакрыт db\nактивно: 1\nзавершение\nзакрыт log",
        lang: "python",
        solution: "class Resource:\n    def __init__(self, name):\n        self.name = name\n        print(f\"открыт {name}\")\n\n    def __del__(self):\n        print(f\"закрыт {self.name}\")\n\n\nregistry = {}\nn = int(input())\nfor _ in range(n):\n    cmd, name = input().split()\n    if cmd == \"open\":\n        registry[name] = Resource(name)\n    else:\n        del registry[name]\nprint(f\"активно: {len(registry)}\")\nprint(\"завершение\")\nregistry.clear()",
        method: "«__del__» вызывается, когда исчезает последняя ссылка на объект. Поэтому мы создаём объект прямо в словаре, без промежуточной переменной: иначе переменная продолжала бы ссылаться на объект, и «close» не привёл бы к его уничтожению. На практике полагаться на «__del__» для важных действий не стоит — для ресурсов есть «with».",
        tests: [
          { input: "3\nopen db\nopen log\nclose db", expected: "открыт db\nоткрыт log\nзакрыт db\nактивно: 1\nзавершение\nзакрыт log" },
          { input: "1\nopen x", expected: "открыт x\nактивно: 1\nзавершение\nзакрыт x" },
          { input: "4\nopen a\nopen b\nclose b\nopen c", expected: "открыт a\nоткрыт b\nзакрыт b\nоткрыт c\nактивно: 2\nзавершение\nзакрыт a\nзакрыт c" }
        ]
      }
    ],
    quiz: [
      { q: "Какой метод вызывается первым при выполнении Point(1, 2)?", o: ["__init__", "__new__", "__call__", "__repr__"], a: 1, e: "Сначала __new__ создаёт объект, затем __init__ его инициализирует." },
      { q: "Что покажет print([obj]) для объекта с методами __str__ и __repr__?", o: ["Результат __str__ в квадратных скобках", "Адрес объекта", "Результат __repr__ в квадратных скобках", "Ошибку"], a: 2, e: "Контейнеры показывают элементы через repr(), даже если print вызывает str() для самого списка." },
      { q: "Если в классе определён только __repr__, что выведет print(obj)?", o: ["Результат __repr__", "<__main__.X object at ...>", "Пустую строку", "Ошибку AttributeError"], a: 0, e: "Стандартный __str__ использует __repr__, поэтому достаточно определить только его." },
      { q: "Что передаётся в __format__ при записи f\"{m:>10}\"?", o: ["Строка \"{m:>10}\"", "Число 10", "Ничего", "Строка \">10\""], a: 3, e: "Аргумент spec — всё, что стоит после двоеточия в фигурных скобках." },
      { q: "Что должен вернуть метод __bytes__?", o: ["str", "bytes", "list чисел", "int"], a: 1, e: "bytes(obj) требует, чтобы __bytes__ вернул объект типа bytes, иначе будет TypeError." },
      { q: "Что делает return NotImplemented в __eq__?", o: ["Возбуждает исключение", "Возвращает False немедленно", "Сообщает, что сравнение с этим типом не поддерживается, и Python пробует другие варианты", "Удаляет метод __eq__"], a: 2, e: "NotImplemented — специальное значение: Python попробует отражённую операцию, а для == в итоге сравнит идентичность." },
      { q: "Класс определяет __eq__, но не __hash__. Что произойдёт при {obj}?", o: ["TypeError: unhashable type", "Хеш будет взят от id объекта", "Множество будет пустым", "Ничего особенного"], a: 0, e: "Определение __eq__ без __hash__ делает __hash__ = None — объект становится нехешируемым." },
      { q: "Какое правило обязательно для __hash__?", o: ["Хеш должен быть уникальным для каждого объекта", "Хеш должен быть положительным", "Хеш должен меняться при изменении объекта", "Равные объекты должны иметь равные хеши"], a: 3, e: "Если a == b, то hash(a) == hash(b); обратное не требуется (коллизии допустимы)." },
      { q: "Какого минимального набора методов достаточно, чтобы работал sorted() для списка ваших объектов?", o: ["Все шесть методов сравнения", "__lt__", "__eq__ и __hash__", "__gt__ и __ge__"], a: 1, e: "Сортировка использует оператор <, то есть __lt__." },
      { q: "Когда гарантированно вызывается __del__ после del x?", o: ["Всегда сразу после del x", "Никогда", "Когда на объект не осталось ссылок (и момент не гарантирован при циклах и завершении программы)", "Только при вызове gc.collect()"], a: 2, e: "del удаляет имя, а не объект; финализатор срабатывает при уничтожении объекта, когда ссылок не осталось." }
    ]
  },
  {
    id: "oop-60-2",
    body: `## Арифметические dunder-методы
В уроке о полиморфизме вы уже видели, что оператор \`+\` для ваших объектов вызывает метод \`__add__\`. В этом уроке разберём весь набор арифметических специальных методов. Общая схема одинакова для всех бинарных операторов: выражение \`a OP b\` превращается в вызов \`a.__метод__(b)\`, а результат метода становится значением выражения.

Соответствие операторов и методов:

- \`a + b\` → \`a.__add__(b)\`
- \`a - b\` → \`a.__sub__(b)\`
- \`a * b\` → \`a.__mul__(b)\`
- \`a @ b\` → \`a.__matmul__(b)\`
- \`a / b\` → \`a.__truediv__(b)\`
- \`a // b\` → \`a.__floordiv__(b)\`
- \`a % b\` → \`a.__mod__(b)\`
- \`divmod(a, b)\` → \`a.__divmod__(b)\`
- \`a ** b\` и \`pow(a, b)\` → \`a.__pow__(b)\`
- \`-a\`, \`+a\`, \`abs(a)\` → \`__neg__\`, \`__pos__\`, \`__abs__\`
- \`round(a)\`, \`math.floor(a)\` → \`__round__\`, \`__floor__\`

Три правила, которые действуют для всех арифметических методов:

- **Возвращайте новый объект**, а не меняйте \`self\`. Выражение \`a + b\` не должно портить \`a\` — так ведут себя числа и строки.
- Если тип второго операнда не поддерживается, **возвращайте \`NotImplemented\`**. Тогда Python попробует «отражённый» метод второго операнда (о них — в следующем уроке), а если и его нет, выдаст понятный \`TypeError\`.
- Создавайте результат через \`type(self)(...)\` или имя класса — так результат будет того же типа.

Во всех примерах ниже будем использовать двумерный вектор:

\`\`\`python
class Vector:
    def __init__(self, x, y):
        self.x, self.y = x, y
    def __repr__(self):
        return f"Vector({self.x}, {self.y})"
\`\`\`

## __add__() — сложение
\`\`\`python
class Vector:
    def __init__(self, x, y):
        self.x, self.y = x, y
    def __repr__(self):
        return f"Vector({self.x}, {self.y})"
    def __add__(self, other):
        if not isinstance(other, Vector):
            return NotImplemented
        return Vector(self.x + other.x, self.y + other.y)

a, b = Vector(1, 2), Vector(3, 4)
print(a + b)        # Vector(4, 6)
print(a)            # Vector(1, 2) — a не изменился
v = a
v += b              # без __iadd__ Python выполнит v = v + b
print(v, a)         # Vector(4, 6) Vector(1, 2)
\`\`\`

Оператор \`+=\` сначала ищет метод \`__iadd__\` (изменение «на месте»), а если его нет — использует \`__add__\` и присваивает результат. Для неизменяемых объектов этого достаточно.

Попытка сложить вектор с числом даст \`TypeError: unsupported operand type(s) for +: 'Vector' and 'int'\` — именно благодаря \`NotImplemented\`. Если бы метод просто упал на \`other.x\`, сообщение было бы непонятным (\`AttributeError\`).

## __sub__() — вычитание
\`\`\`python
    def __sub__(self, other):
        if not isinstance(other, Vector):
            return NotImplemented
        return Vector(self.x - other.x, self.y - other.y)

print(Vector(5, 5) - Vector(1, 2))   # Vector(4, 3)
\`\`\`

Вычитание не коммутативно: \`a - b\` и \`b - a\` — разные вещи. Следите за порядком: \`self\` — левый операнд, \`other\` — правый.

## __mul__() — умножение
Оператор \`*\` часто означает разное в зависимости от типа второго операнда. Для вектора естественно умножение на число (масштабирование):

\`\`\`python
    def __mul__(self, k):
        if isinstance(k, (int, float)):
            return Vector(self.x * k, self.y * k)
        return NotImplemented

print(Vector(1, 2) * 3)     # Vector(3, 6)
3 * Vector(1, 2)            # TypeError! нужен __rmul__ (следующий урок)
\`\`\`

Встроенные типы используют \`*\` по-разному: \`"ab" * 3\` повторяет строку, \`[0] * 4\` создаёт список. Ваш класс сам решает, что значит умножение.

## __matmul__() — оператор @
Оператор \`@\` появился в Python 3.5 специально для **матричного умножения**. Встроенные типы его не используют; он нужен библиотекам вроде numpy и вашим собственным классам. Для векторов естественно сделать \`@\` скалярным произведением:

\`\`\`python
    def __matmul__(self, other):
        if not isinstance(other, Vector):
            return NotImplemented
        return self.x * other.x + self.y * other.y

print(Vector(1, 2) @ Vector(3, 4))   # 11 = 1*3 + 2*4
\`\`\`

Пример с матрицами 2×2, где \`@\` — настоящее матричное умножение:

\`\`\`python
class Matrix:
    def __init__(self, rows):
        self.rows = rows
    def __matmul__(self, other):
        n, m, p = len(self.rows), len(other.rows), len(other.rows[0])
        return Matrix([[sum(self.rows[i][k] * other.rows[k][j] for k in range(m))
                        for j in range(p)] for i in range(n)])

A = Matrix([[1, 2], [3, 4]])
B = Matrix([[0, 1], [1, 0]])
print((A @ B).rows)     # [[2, 1], [4, 3]]
\`\`\`

## __truediv__() — деление
Оператор \`/\` вызывает \`__truediv__\` («истинное деление», результат обычно дробный):

\`\`\`python
    def __truediv__(self, k):
        if not isinstance(k, (int, float)):
            return NotImplemented
        if k == 0:
            raise ZeroDivisionError("деление вектора на ноль")
        return Vector(self.x / k, self.y / k)

print(Vector(3, 6) / 3)     # Vector(1.0, 2.0)
\`\`\`

Деление на ноль лучше сигнализировать тем же исключением, что и у чисел, — \`ZeroDivisionError\`. Тогда код, который ловит эту ошибку для чисел, сработает и для ваших объектов.

## __floordiv__() — целочисленное деление
Оператор \`//\` вызывает \`__floordiv__\`. Для чисел он округляет результат **вниз** (к минус бесконечности): \`7 // 2 == 3\`, \`-7 // 2 == -4\`.

\`\`\`python
class Duration:
    def __init__(self, seconds):
        self.seconds = seconds
    def __repr__(self):
        return f"Duration({self.seconds})"
    def __floordiv__(self, other):
        if isinstance(other, Duration):      # сколько целых раз помещается
            return self.seconds // other.seconds
        if isinstance(other, int):           # разделить на равные части
            return Duration(self.seconds // other)
        return NotImplemented

day, hour = Duration(86400), Duration(3600)
print(day // hour)      # 24
print(day // 7)         # Duration(12342)
\`\`\`

Обратите внимание: тип результата может зависеть от типа операнда — это нормально, так устроено и для встроенных типов.

## __mod__() — остаток
Оператор \`%\` вызывает \`__mod__\`. Для \`Duration\` логично вернуть «остаток времени»:

\`\`\`python
    def __mod__(self, other):
        if isinstance(other, Duration):
            return Duration(self.seconds % other.seconds)
        return NotImplemented

print(Duration(4000) % Duration(3600))   # Duration(400)
\`\`\`

Помните, что у строк \`%\` означает старое форматирование: \`"%d шт." % 5\`. Ваш класс тоже может придать \`%\` любой смысл, но лучше держаться интуитивного.

## __divmod__() — частное и остаток вместе
Встроенная функция \`divmod(a, b)\` возвращает кортеж \`(a // b, a % b)\`. Её поведение для ваших объектов задаёт \`__divmod__\`:

\`\`\`python
    def __divmod__(self, other):
        if isinstance(other, Duration):
            return self // other, self % other
        return NotImplemented

hours, rest = divmod(Duration(7384), Duration(3600))
print(hours, rest)       # 2 Duration(184)
\`\`\`

Хорошая практика — реализовать \`__divmod__\` через уже написанные \`__floordiv__\` и \`__mod__\`, чтобы результаты гарантированно совпадали.

## __pow__() — возведение в степень
Оператор \`**\` и функция \`pow(a, b)\` вызывают \`__pow__\`. Метод может принимать необязательный третий аргумент \`modulo\` для \`pow(a, b, m)\`:

\`\`\`python
class Mod:
    """Число по модулю m."""
    def __init__(self, value, m):
        self.m = m
        self.value = value % m
    def __repr__(self):
        return f"{self.value} (mod {self.m})"
    def __pow__(self, n, modulo=None):
        return Mod(pow(self.value, n, self.m), self.m)

print(Mod(3, 7) ** 4)       # 4 (mod 7) — 81 % 7 = 4
print(pow(Mod(2, 10), 5))   # 2 (mod 10) — 32 % 10 = 2
\`\`\`

## Унарные операторы: __neg__(), __pos__(), __abs__()
Унарные методы принимают только \`self\`:

- \`-a\` → \`a.__neg__()\` — противоположный объект;
- \`+a\` → \`a.__pos__()\` — обычно копия самого объекта (для \`Decimal\` при этом применяется округление контекста);
- \`abs(a)\` → \`a.__abs__()\` — «модуль», длина, абсолютная величина.

\`\`\`python
import math

class Vector:
    def __init__(self, x, y):
        self.x, self.y = x, y
    def __repr__(self):
        return f"Vector({self.x}, {self.y})"
    def __neg__(self):
        return Vector(-self.x, -self.y)
    def __pos__(self):
        return Vector(self.x, self.y)
    def __abs__(self):
        return math.hypot(self.x, self.y)

v = Vector(3, -4)
print(-v)          # Vector(-3, 4)
print(+v)          # Vector(3, -4)
print(+v is v)     # False — новый объект
print(abs(v))      # 5.0
\`\`\`

\`abs()\` не обязан возвращать объект того же класса: для вектора естественно вернуть число — его длину.

## __round__() — округление
\`round(a)\` вызывает \`a.__round__()\`, а \`round(a, n)\` — \`a.__round__(n)\`. Поэтому параметр \`ndigits\` делают необязательным. По соглашению \`round(x)\` без второго аргумента возвращает целое, а \`round(x, n)\` — объект исходного типа.

\`\`\`python
class Price:
    def __init__(self, value):
        self.value = value
    def __repr__(self):
        return f"Price({self.value})"
    def __round__(self, ndigits=None):
        if ndigits is None:
            return round(self.value)
        return Price(round(self.value, ndigits))

p = Price(19.987)
print(round(p))       # 20
print(round(p, 1))    # Price(20.0)
print(round(Price(2.5)), round(Price(3.5)))   # 2 4 — «банковское» округление
\`\`\`

Встроенный \`round\` округляет половины к **чётному** числу (\`round(2.5) == 2\`). Это уменьшает накопление ошибки при суммировании, но часто удивляет новичков.

## __floor__() — округление вниз
Функция \`math.floor(a)\` вызывает \`a.__floor__()\` и должна вернуть целое число, ближайшее снизу (к минус бесконечности):

\`\`\`python
import math

class Temperature:
    def __init__(self, deg):
        self.deg = deg
    def __floor__(self):
        return math.floor(self.deg)

print(math.floor(Temperature(36.6)))    # 36
print(math.floor(Temperature(-0.5)))    # -1 — вниз, а не к нулю
\`\`\`

Близкие методы \`__ceil__\` (вверх) и \`__trunc__\` (отбросить дробную часть) разберём в следующем уроке.

## Собираем всё вместе
Класс дробей использует почти все изученные методы. Для сокращения дробей пригодится \`math.gcd\` (наибольший общий делитель):

\`\`\`python
from math import gcd

class Fraction:
    def __init__(self, num, den=1):
        if den == 0:
            raise ZeroDivisionError("знаменатель 0")
        if den < 0:
            num, den = -num, -den
        g = gcd(num, den)
        self.num, self.den = num // g, den // g
    def __repr__(self):
        return f"{self.num}/{self.den}"
    def __add__(self, o):
        return Fraction(self.num * o.den + o.num * self.den, self.den * o.den)
    def __sub__(self, o):
        return self + (-o)
    def __mul__(self, o):
        return Fraction(self.num * o.num, self.den * o.den)
    def __truediv__(self, o):
        return Fraction(self.num * o.den, self.den * o.num)
    def __neg__(self):
        return Fraction(-self.num, self.den)
    def __pow__(self, n):
        return Fraction(self.num ** n, self.den ** n)

a, b = Fraction(1, 2), Fraction(1, 3)
print(a + b, a - b, a * b, a / b, a ** 2)   # 5/6 1/6 1/6 3/2 1/4
\`\`\`

Обратите внимание, как \`__sub__\` реализован через \`__add__\` и \`__neg__\`: меньше кода — меньше ошибок. В стандартной библиотеке есть готовый \`fractions.Fraction\`, устроенный по тем же принципам.

## Типичные ошибки
- Изменять \`self\` внутри \`__add__\` и возвращать \`self\`: тогда \`c = a + b\` незаметно испортит \`a\`.
- Забывать \`return\`: метод вернёт \`None\`, и \`a + b\` окажется \`None\`.
- Возбуждать \`TypeError\` вручную вместо \`return NotImplemented\` — это лишает второй операнд шанса обработать операцию.
- Путать \`__truediv__\` (\`/\`) и \`__floordiv__\` (\`//\`). Старое имя \`__div__\` из Python 2 не работает.
- Ожидать, что \`3 * v\` заработает от одного \`__mul__\`: для числа слева нужен \`__rmul__\`.`,
    tasks: [
      {
        q: "Создайте класс «Vector(x, y)» с методом «__repr__» (возвращает «Vector(x, y)»), а также «__add__» и «__sub__» (покоординатно). Если второй операнд — не «Vector», возвращайте «NotImplemented».\n\nВвод: две строки с целыми координатами векторов a и b. Напечатайте три строки: «a + b», «a - b» и сам «a» (чтобы убедиться, что он не изменился).\n\nПример ввода:\n1 2\n3 5\nВывод:\nVector(4, 7)\nVector(-2, -3)\nVector(1, 2)",
        lang: "python",
        starter: "class Vector:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\n    def __repr__(self):\n        return f\"Vector({self.x}, {self.y})\"\n",
        solution: "class Vector:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\n    def __repr__(self):\n        return f\"Vector({self.x}, {self.y})\"\n\n    def __add__(self, other):\n        if not isinstance(other, Vector):\n            return NotImplemented\n        return Vector(self.x + other.x, self.y + other.y)\n\n    def __sub__(self, other):\n        if not isinstance(other, Vector):\n            return NotImplemented\n        return Vector(self.x - other.x, self.y - other.y)\n\n\na = Vector(*map(int, input().split()))\nb = Vector(*map(int, input().split()))\nprint(a + b)\nprint(a - b)\nprint(a)",
        method: "Арифметический метод должен возвращать НОВЫЙ объект, не изменяя «self», — так ведут себя числа. В «__sub__» важен порядок: «self» — левый операнд, «other» — правый. Проверка «isinstance» и «NotImplemented» дают понятную ошибку TypeError при попытке сложить вектор, например, со строкой.",
        tests: [
          { input: "1 2\n3 5", expected: "Vector(4, 7)\nVector(-2, -3)\nVector(1, 2)" },
          { input: "0 0\n0 0", expected: "Vector(0, 0)\nVector(0, 0)\nVector(0, 0)" },
          { input: "-4 10\n6 -1", expected: "Vector(2, 9)\nVector(-10, 11)\nVector(-4, 10)" }
        ]
      },
      {
        q: "Добавьте в «Vector(x, y)» два метода:\n- «__mul__(k)» — умножение на число (int или float), результат — новый вектор; для других типов — «NotImplemented»;\n- «__matmul__(other)» — оператор «@», скалярное произведение двух векторов (x1*x2 + y1*y2).\n\nВвод: первая строка — вектор a, вторая — вектор b, третья — целое k. Напечатайте «a * k», затем «a @ b», затем «(a * k) @ b».\n\nПример ввода:\n1 2\n3 4\n2\nВывод:\nVector(2, 4)\n11\n22",
        lang: "python",
        starter: "class Vector:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\n    def __repr__(self):\n        return f\"Vector({self.x}, {self.y})\"\n",
        solution: "class Vector:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\n    def __repr__(self):\n        return f\"Vector({self.x}, {self.y})\"\n\n    def __mul__(self, k):\n        if isinstance(k, (int, float)):\n            return Vector(self.x * k, self.y * k)\n        return NotImplemented\n\n    def __matmul__(self, other):\n        if not isinstance(other, Vector):\n            return NotImplemented\n        return self.x * other.x + self.y * other.y\n\n\na = Vector(*map(int, input().split()))\nb = Vector(*map(int, input().split()))\nk = int(input())\nprint(a * k)\nprint(a @ b)\nprint((a * k) @ b)",
        method: "Оператор «@» вызывает «__matmul__». Встроенные типы его не используют, поэтому смысл задаёт ваш класс: для векторов удобно скалярное произведение. Результат «__mul__» — вектор, поэтому к нему снова можно применить «@». Скобки в «(a * k) @ b» не обязательны («*» и «@» одного приоритета и выполняются слева направо), но делают код понятнее.",
        tests: [
          { input: "1 2\n3 4\n2", expected: "Vector(2, 4)\n11\n22" },
          { input: "0 5\n7 0\n3", expected: "Vector(0, 15)\n0\n0" },
          { input: "-1 3\n2 2\n-4", expected: "Vector(4, -12)\n4\n-16" }
        ]
      },
      {
        q: "Создайте класс «Matrix(rows)» (rows — список списков целых чисел) с методом «__matmul__», реализующим матричное умножение. Результат — новый «Matrix».\n\nВвод: число n, затем n строк матрицы A (по n чисел через пробел), затем n строк матрицы B. Напечатайте строки матрицы «A @ B» (числа через пробел).\n\nПример ввода:\n2\n1 2\n3 4\n0 1\n1 0\nВывод:\n2 1\n4 3",
        lang: "python",
        solution: "class Matrix:\n    def __init__(self, rows):\n        self.rows = rows\n\n    def __matmul__(self, other):\n        if not isinstance(other, Matrix):\n            return NotImplemented\n        n = len(self.rows)\n        m = len(other.rows)\n        p = len(other.rows[0])\n        result = []\n        for i in range(n):\n            row = []\n            for j in range(p):\n                row.append(sum(self.rows[i][k] * other.rows[k][j] for k in range(m)))\n            result.append(row)\n        return Matrix(result)\n\n\nn = int(input())\nA = Matrix([list(map(int, input().split())) for _ in range(n)])\nB = Matrix([list(map(int, input().split())) for _ in range(n)])\nC = A @ B\nfor row in C.rows:\n    print(\" \".join(map(str, row)))",
        method: "Элемент результата C[i][j] — сумма произведений i-й строки A на j-й столбец B. Именно для такой операции в Python и добавили оператор «@». Метод не изменяет исходные матрицы, а строит новую.",
        tests: [
          { input: "2\n1 2\n3 4\n0 1\n1 0", expected: "2 1\n4 3" },
          { input: "1\n5\n-3", expected: "-15" },
          { input: "3\n1 0 0\n0 1 0\n0 0 1\n2 3 4\n5 6 7\n8 9 1", expected: "2 3 4\n5 6 7\n8 9 1" }
        ]
      },
      {
        q: "Создайте класс «Duration(seconds)» с методами:\n- «__floordiv__(other)»: если other — «Duration», возвращает целое число (сколько раз помещается); если other — int, возвращает новый «Duration» (деление на части);\n- «__mod__(other)» для «Duration» — новый «Duration» с остатком;\n- «__divmod__(other)» — кортеж из «//» и «%» (реализуйте через них);\n- «__repr__» — «Duration(<seconds>)».\n\nВвод: число секунд. Используя «divmod» с «Duration(3600)» и затем с «Duration(60)», напечатайте время в формате «Ч:ММ:СС». Второй строкой напечатайте «Duration(seconds) // 4».\n\nПример ввода:\n7384\nВывод:\n2:03:04\nDuration(1846)",
        lang: "python",
        solution: "class Duration:\n    def __init__(self, seconds):\n        self.seconds = seconds\n\n    def __repr__(self):\n        return f\"Duration({self.seconds})\"\n\n    def __floordiv__(self, other):\n        if isinstance(other, Duration):\n            return self.seconds // other.seconds\n        if isinstance(other, int):\n            return Duration(self.seconds // other)\n        return NotImplemented\n\n    def __mod__(self, other):\n        if isinstance(other, Duration):\n            return Duration(self.seconds % other.seconds)\n        return NotImplemented\n\n    def __divmod__(self, other):\n        return self // other, self % other\n\n\nd = Duration(int(input()))\nhours, rest = divmod(d, Duration(3600))\nminutes, rest = divmod(rest, Duration(60))\nprint(f\"{hours}:{minutes:02d}:{rest.seconds:02d}\")\nprint(d // 4)",
        method: "«divmod(a, b)» вызывает «a.__divmod__(b)». Реализуя его через уже готовые «//» и «%», мы гарантируем согласованность результатов. Обратите внимание: тип результата «//» зависит от второго операнда — для Duration это число, для int — новый Duration.",
        tests: [
          { input: "7384", expected: "2:03:04\nDuration(1846)" },
          { input: "59", expected: "0:00:59\nDuration(14)" },
          { input: "90061", expected: "25:01:01\nDuration(22515)" }
        ]
      },
      {
        q: "Создайте класс «Vector(x, y)» с методом «__truediv__(k)»: делит обе координаты на число k (оператор «/»). Если k равно нулю, возбуждайте «ZeroDivisionError». Метод «__repr__» должен выводить координаты с одним знаком после запятой: «Vector(1.5, 2.0)».\n\nВвод: первая строка — координаты вектора, вторая — делители через пробел. Для каждого делителя напечатайте результат деления или строку «Ошибка: деление на ноль».\n\nПример ввода:\n3 6\n2 0\nВывод:\nVector(1.5, 3.0)\nОшибка: деление на ноль",
        lang: "python",
        solution: "class Vector:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\n    def __repr__(self):\n        return f\"Vector({self.x:.1f}, {self.y:.1f})\"\n\n    def __truediv__(self, k):\n        if not isinstance(k, (int, float)):\n            return NotImplemented\n        if k == 0:\n            raise ZeroDivisionError(\"деление вектора на ноль\")\n        return Vector(self.x / k, self.y / k)\n\n\nv = Vector(*map(int, input().split()))\nfor k in map(int, input().split()):\n    try:\n        print(v / k)\n    except ZeroDivisionError:\n        print(\"Ошибка: деление на ноль\")",
        method: "Оператор «/» вызывает «__truediv__» (в Python 2 был «__div__», сейчас он не работает). Для ошибки деления на ноль используем то же исключение, что и у чисел, — тогда привычный «except ZeroDivisionError» работает и с нашими объектами.",
        tests: [
          { input: "3 6\n2 0", expected: "Vector(1.5, 3.0)\nОшибка: деление на ноль" },
          { input: "10 -5\n4", expected: "Vector(2.5, -1.2)" },
          { input: "1 1\n0 3 -2", expected: "Ошибка: деление на ноль\nVector(0.3, 0.3)\nVector(-0.5, -0.5)" }
        ]
      },
      {
        q: "Создайте класс «Mod(value, m)» — число по модулю m (в «__init__» сохраните value % m). Методы:\n- «__mul__(other)» — произведение двух чисел по тому же модулю;\n- «__pow__(n)» — возведение в степень n по модулю (используйте встроенный «pow(value, n, m)»);\n- «__repr__» — «<value> (mod <m>)».\n\nВвод: строка «a m n». Напечатайте «Mod(a, m) * Mod(a, m)», затем «Mod(a, m) ** n», затем «pow(Mod(a, m), n)».\n\nПример ввода:\n3 7 4\nВывод:\n2 (mod 7)\n4 (mod 7)\n4 (mod 7)",
        lang: "python",
        solution: "class Mod:\n    def __init__(self, value, m):\n        self.m = m\n        self.value = value % m\n\n    def __repr__(self):\n        return f\"{self.value} (mod {self.m})\"\n\n    def __mul__(self, other):\n        if not isinstance(other, Mod):\n            return NotImplemented\n        return Mod(self.value * other.value, self.m)\n\n    def __pow__(self, n):\n        return Mod(pow(self.value, n, self.m), self.m)\n\n\na, m, n = map(int, input().split())\nx = Mod(a, m)\nprint(x * x)\nprint(x ** n)\nprint(pow(x, n))",
        method: "И оператор «**», и функция «pow(a, b)» вызывают «__pow__». Встроенный «pow» с тремя аргументами считает степень по модулю очень быстро, даже для огромных n, — не нужно вычислять гигантское число целиком.",
        tests: [
          { input: "3 7 4", expected: "2 (mod 7)\n4 (mod 7)\n4 (mod 7)" },
          { input: "2 10 5", expected: "4 (mod 10)\n2 (mod 10)\n2 (mod 10)" },
          { input: "123 1000 1000000", expected: "129 (mod 1000)\n1 (mod 1000)\n1 (mod 1000)" }
        ]
      },
      {
        q: "Добавьте в «Vector(x, y)» унарные методы:\n- «__neg__» — вектор с противоположными координатами;\n- «__pos__» — новый вектор с теми же координатами (копия);\n- «__abs__» — длина вектора (используйте «math.hypot(x, y)»).\n\nВвод: координаты вектора. Напечатайте «-v», «+v», результат «+v is v» и длину «abs(v)» с двумя знаками после запятой.\n\nПример ввода:\n3 -4\nВывод:\nVector(-3, 4)\nVector(3, -4)\nFalse\n5.00",
        lang: "python",
        starter: "import math\n\n\nclass Vector:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\n    def __repr__(self):\n        return f\"Vector({self.x}, {self.y})\"\n",
        solution: "import math\n\n\nclass Vector:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\n    def __repr__(self):\n        return f\"Vector({self.x}, {self.y})\"\n\n    def __neg__(self):\n        return Vector(-self.x, -self.y)\n\n    def __pos__(self):\n        return Vector(self.x, self.y)\n\n    def __abs__(self):\n        return math.hypot(self.x, self.y)\n\n\nv = Vector(*map(int, input().split()))\nprint(-v)\nprint(+v)\nprint(+v is v)\nprint(f\"{abs(v):.2f}\")",
        method: "Унарные методы получают только «self». «abs()» не обязан возвращать объект того же класса: для вектора естественно вернуть число — длину. «+v» возвращает новый объект, поэтому «is» даёт False. «math.hypot» вычисляет корень из суммы квадратов.",
        tests: [
          { input: "3 -4", expected: "Vector(-3, 4)\nVector(3, -4)\nFalse\n5.00" },
          { input: "0 0", expected: "Vector(0, 0)\nVector(0, 0)\nFalse\n0.00" },
          { input: "1 1", expected: "Vector(-1, -1)\nVector(1, 1)\nFalse\n1.41" }
        ]
      },
      {
        q: "Создайте класс «Price(value)» (value — дробное число) с методами:\n- «__round__(ndigits=None)»: без аргумента возвращает целое «round(value)», с аргументом — новый «Price» с округлённым значением;\n- «__floor__»: целое, округлённое вниз («math.floor»);\n- «__repr__» — «Price(<value>)».\n\nВвод: первая строка — дробное число, вторая — целое n. Напечатайте «round(p)», «round(p, n)» и «math.floor(p)».\n\nПример ввода:\n19.987\n1\nВывод:\n20\nPrice(20.0)\n19",
        lang: "python",
        solution: "import math\n\n\nclass Price:\n    def __init__(self, value):\n        self.value = value\n\n    def __repr__(self):\n        return f\"Price({self.value})\"\n\n    def __round__(self, ndigits=None):\n        if ndigits is None:\n            return round(self.value)\n        return Price(round(self.value, ndigits))\n\n    def __floor__(self):\n        return math.floor(self.value)\n\n\np = Price(float(input()))\nn = int(input())\nprint(round(p))\nprint(round(p, n))\nprint(math.floor(p))",
        method: "«round(p)» вызывает «p.__round__()», а «round(p, n)» — «p.__round__(n)», поэтому параметр «ndigits» делаем необязательным. «math.floor(p)» вызывает «p.__floor__()» и округляет к минус бесконечности: для -2.5 получится -3. Помните, что встроенный «round» округляет половины к чётному: round(2.5) == 2.",
        tests: [
          { input: "19.987\n1", expected: "20\nPrice(20.0)\n19" },
          { input: "-2.5\n0", expected: "-2\nPrice(-2.0)\n-3" },
          { input: "3.14159\n3", expected: "3\nPrice(3.142)\n3" }
        ]
      },
      {
        q: "Калькулятор дробей. Создайте класс «Fraction(num, den)», который хранит дробь в сокращённом виде (через «math.gcd»), со знаком в числителе. Реализуйте «__add__», «__sub__» (через сложение и «__neg__»), «__mul__», «__truediv__», «__neg__» и «__repr__» («num/den», а если den == 1 — просто «num»).\n\nВвод: число n, затем n строк вида «1/2 + 1/3» (дроби и операция через пробел; операция — + - * /). Для каждой строки напечатайте результат.\n\nПример ввода:\n2\n1/2 + 1/3\n3/4 / 3/8\nВывод:\n5/6\n2",
        lang: "python",
        solution: "from math import gcd\n\n\nclass Fraction:\n    def __init__(self, num, den=1):\n        if den < 0:\n            num, den = -num, -den\n        g = gcd(num, den)\n        self.num = num // g\n        self.den = den // g\n\n    def __repr__(self):\n        if self.den == 1:\n            return str(self.num)\n        return f\"{self.num}/{self.den}\"\n\n    def __add__(self, o):\n        return Fraction(self.num * o.den + o.num * self.den, self.den * o.den)\n\n    def __neg__(self):\n        return Fraction(-self.num, self.den)\n\n    def __sub__(self, o):\n        return self + (-o)\n\n    def __mul__(self, o):\n        return Fraction(self.num * o.num, self.den * o.den)\n\n    def __truediv__(self, o):\n        return Fraction(self.num * o.den, self.den * o.num)\n\n\ndef parse(text):\n    a, b = text.split(\"/\")\n    return Fraction(int(a), int(b))\n\n\nn = int(input())\nfor _ in range(n):\n    left, op, right = input().split()\n    a, b = parse(left), parse(right)\n    if op == \"+\":\n        print(a + b)\n    elif op == \"-\":\n        print(a - b)\n    elif op == \"*\":\n        print(a * b)\n    else:\n        print(a / b)",
        method: "Сокращение и нормализацию знака делаем один раз — в «__init__», тогда каждый результат операции автоматически получается в правильном виде. Вычитание выражено через сложение и унарный минус: «self + (-o)» — меньше кода и меньше мест для ошибки. Деление на дробь — умножение на перевёрнутую дробь.",
        tests: [
          { input: "2\n1/2 + 1/3\n3/4 / 3/8", expected: "5/6\n2" },
          { input: "1\n1/3 - 1/2", expected: "-1/6" },
          { input: "4\n2/3 * 9/4\n5/6 - 5/6\n-1/2 + 1/4\n1/5 / -2/3", expected: "3/2\n0\n-1/4\n-3/10" }
        ]
      },
      {
        q: "Деньги в одной валюте. Создайте класс «Money(amount, currency)» (amount — целое) с методами:\n- «__add__» и «__sub__» с другим «Money»: при разных валютах возбуждайте «ValueError»; если второй операнд — не «Money», возвращайте «NotImplemented»;\n- «__mul__» на целое число;\n- «__floordiv__» и «__mod__» на целое число (деление суммы на части и остаток);\n- «__repr__» — «<amount> <currency>».\n\nВвод: число n, затем n строк одного из видов: «100 RUB + 50 RUB», «100 RUB - 30 USD», «100 RUB * 3», «100 RUB // 3», «100 RUB % 3», «100 RUB + 5». Если правая часть состоит из двух слов — это «Money», иначе — целое число. Для каждой строки напечатайте результат, а при ошибке — «ValueError» или «TypeError» (имя класса исключения).\n\nПример ввода:\n3\n100 RUB + 50 RUB\n100 RUB // 3\n100 RUB + 5\nВывод:\n150 RUB\n33 RUB\nTypeError",
        lang: "python",
        solution: "class Money:\n    def __init__(self, amount, currency):\n        self.amount = amount\n        self.currency = currency\n\n    def __repr__(self):\n        return f\"{self.amount} {self.currency}\"\n\n    def _check(self, other):\n        if other.currency != self.currency:\n            raise ValueError(\"разные валюты\")\n\n    def __add__(self, other):\n        if not isinstance(other, Money):\n            return NotImplemented\n        self._check(other)\n        return Money(self.amount + other.amount, self.currency)\n\n    def __sub__(self, other):\n        if not isinstance(other, Money):\n            return NotImplemented\n        self._check(other)\n        return Money(self.amount - other.amount, self.currency)\n\n    def __mul__(self, k):\n        if not isinstance(k, int):\n            return NotImplemented\n        return Money(self.amount * k, self.currency)\n\n    def __floordiv__(self, k):\n        if not isinstance(k, int):\n            return NotImplemented\n        return Money(self.amount // k, self.currency)\n\n    def __mod__(self, k):\n        if not isinstance(k, int):\n            return NotImplemented\n        return Money(self.amount % k, self.currency)\n\n\nn = int(input())\nfor _ in range(n):\n    parts = input().split()\n    left = Money(int(parts[0]), parts[1])\n    op = parts[2]\n    if len(parts) == 5:\n        right = Money(int(parts[3]), parts[4])\n    else:\n        right = int(parts[3])\n    try:\n        if op == \"+\":\n            result = left + right\n        elif op == \"-\":\n            result = left - right\n        elif op == \"*\":\n            result = left * right\n        elif op == \"//\":\n            result = left // right\n        else:\n            result = left % right\n        print(result)\n    except (ValueError, TypeError) as e:\n        print(type(e).__name__)",
        method: "Различайте два вида ошибок. Разные валюты — это корректные типы, но недопустимое значение: «ValueError». Сложение денег с числом — неподдерживаемый тип: метод возвращает «NotImplemented», и Python сам возбуждает «TypeError» с понятным сообщением. «type(e).__name__» даёт имя класса исключения.",
        tests: [
          { input: "3\n100 RUB + 50 RUB\n100 RUB // 3\n100 RUB + 5", expected: "150 RUB\n33 RUB\nTypeError" },
          { input: "2\n100 RUB - 30 USD\n7 EUR * 6", expected: "ValueError\n42 EUR" },
          { input: "4\n100 RUB % 3\n10 USD - 25 USD\n1 RUB * 0\n5 EUR - 5", expected: "1 RUB\n-15 USD\n0 RUB\nTypeError" }
        ]
      }
    ],
    quiz: [
      { q: "Какой метод вызывается для выражения a @ b?", o: ["__at__", "__mul__", "__matmul__", "__dot__"], a: 2, e: "Оператор @ (матричное умножение) вызывает __matmul__." },
      { q: "Что должен вернуть __add__, если тип второго операнда не поддерживается?", o: ["NotImplemented", "None", "False", "Возбудить NotImplementedError"], a: 0, e: "NotImplemented позволяет Python попробовать отражённый метод второго операнда, а затем выдать TypeError." },
      { q: "Какой метод вызывается для a // b?", o: ["__truediv__", "__div__", "__mod__", "__floordiv__"], a: 3, e: "// — целочисленное деление, метод __floordiv__; / — __truediv__." },
      { q: "Что вернёт divmod(a, b) для объекта с правильно реализованным __divmod__?", o: ["Только частное", "Кортеж (a // b, a % b)", "Кортеж (a / b, a % b)", "Только остаток"], a: 1, e: "По соглашению divmod возвращает пару из целочисленного частного и остатка." },
      { q: "Почему плохо писать в __add__: self.x += other.x; return self?", o: ["Это медленно", "Python запрещает менять self", "Выражение a + b изменит объект a", "return self вызывает рекурсию"], a: 2, e: "Арифметические операции должны возвращать новый объект и не портить операнды." },
      { q: "Какой метод вызывает выражение -v?", o: ["__neg__", "__sub__", "__minus__", "__invert__"], a: 0, e: "Унарный минус вызывает __neg__; __invert__ отвечает за ~." },
      { q: "Что вызывает round(p, 2) для объекта p?", o: ["p.__round__()", "p.__floor__(2)", "p.__format__('.2f')", "p.__round__(2)"], a: 3, e: "Второй аргумент round передаётся в __round__ как ndigits." },
      { q: "Чему равно math.floor(-2.5)?", o: ["-2", "-3", "-2.5", "2"], a: 1, e: "floor округляет к минус бесконечности, поэтому получается -3." },
      { q: "Есть только __mul__(self, k) для умножения на число. Что даст 3 * v?", o: ["То же, что v * 3", "Vector, умноженный на 3", "TypeError — для числа слева нужен __rmul__", "Тройную копию объекта"], a: 2, e: "3 * v сначала вызывает int.__mul__(3, v), получает NotImplemented, затем ищет v.__rmul__; без него будет TypeError." },
      { q: "Что должен вернуть abs(v) для вектора?", o: ["Число — длину вектора (это разумный выбор; тип результата не обязан совпадать)", "Обязательно новый Vector", "Всегда int", "Всегда None"], a: 0, e: "__abs__ может вернуть значение любого типа; для вектора естественно вернуть его длину." }
    ]
  },
  {
    id: "oop-60-3",
    body: `## О чём этот урок
Это третья часть о специальных методах. Сначала закончим с округлением (\`__ceil__\`, \`__trunc__\`), затем разберём битовые операторы (\`&\`, \`|\`, \`^\`, \`~\`, \`<<\`, \`>>\`), которые в своих классах часто используют для работы с множествами флагов и прав доступа. Последняя и самая важная часть урока — **отражённые** (reflected) методы \`__radd__\`, \`__rsub__\` и другие: без них выражения вида \`3 * vector\` или \`sum(список_объектов)\` не работают.

## Округление: __ceil__() и __trunc__()
В прошлом уроке вы видели \`__round__\` и \`__floor__\`. Модуль \`math\` предлагает ещё две функции округления, и у каждой есть свой специальный метод:

- \`math.ceil(x)\` → \`x.__ceil__()\` — округление **вверх**, к плюс бесконечности;
- \`math.trunc(x)\` → \`x.__trunc__()\` — **отбрасывание дробной части**, округление к нулю.

\`\`\`python
import math

for v in (2.7, -2.7):
    print(v, math.floor(v), math.ceil(v), math.trunc(v), round(v))
# 2.7 2 3 2 3
# -2.7 -3 -2 -2 -3
\`\`\`

Разница между \`floor\` и \`trunc\` видна только на отрицательных числах: \`floor(-2.7) == -3\` (вниз), а \`trunc(-2.7) == -2\` (к нулю).

### __ceil__()
Типичный пример — подсчёт, сколько «целых упаковок» нужно для дробного количества:

\`\`\`python
import math

class Amount:
    def __init__(self, value):
        self.value = value
    def __ceil__(self):
        return math.ceil(self.value)

print(math.ceil(Amount(3.2)))     # 4 — нужно 4 коробки
print(math.ceil(Amount(-3.2)))    # -3
\`\`\`

### __trunc__()
\`math.trunc\` отбрасывает дробную часть. Раньше \`int(obj)\` тоже пытался вызвать \`__trunc__\`, если у объекта не было \`__int__\`, но это поведение устарело (в Python 3.11 выдаёт предупреждение, в новых версиях удалено). Поэтому, если нужен \`int(obj)\`, определяйте отдельно \`__int__\`.

\`\`\`python
import math

class Measure:
    def __init__(self, value):
        self.value = value
    def __trunc__(self):
        return math.trunc(self.value)
    def __int__(self):
        return math.trunc(self.value)

m = Measure(-7.9)
print(math.trunc(m))   # -7
print(int(m))          # -7
\`\`\`

Полный набор округлений класса, похожего на число, — \`__round__\`, \`__floor__\`, \`__ceil__\`, \`__trunc__\`. Все они, кроме \`round(x, n)\`, должны возвращать \`int\`.

## Битовые операторы
Для целых чисел битовые операторы работают с отдельными битами двоичной записи:

\`\`\`python
a, b = 0b1100, 0b1010     # 12 и 10
print(bin(a & b))   # 0b1000  — И: бит есть в обоих
print(bin(a | b))   # 0b1110  — ИЛИ: бит есть хотя бы в одном
print(bin(a ^ b))   # 0b110   — исключающее ИЛИ: бит только в одном
print(~a)           # -13     — инверсия всех битов: ~x == -x - 1
print(a << 2)       # 48      — сдвиг влево: умножение на 2**2
print(a >> 2)       # 3       — сдвиг вправо: деление на 2**2 нацело
\`\`\`

У множеств те же операторы означают операции над множествами: \`&\` — пересечение, \`|\` — объединение, \`^\` — симметрическая разность. Именно этим смыслом чаще всего пользуются в своих классах. Методы называются так:

- \`a & b\` → \`a.__and__(b)\`
- \`a | b\` → \`a.__or__(b)\`
- \`a ^ b\` → \`a.__xor__(b)\`
- \`~a\` → \`a.__invert__()\` (унарный)
- \`a << b\` → \`a.__lshift__(b)\`
- \`a >> b\` → \`a.__rshift__(b)\`

Разберём их на примере класса прав доступа, который хранит набор прав в битовой маске.

\`\`\`python
class Perm:
    NAMES = ["read", "write", "exec"]          # бит 0, бит 1, бит 2
    ALL = 0b111

    def __init__(self, mask=0):
        self.mask = mask & Perm.ALL
    @classmethod
    def of(cls, *names):
        mask = 0
        for n in names:
            mask |= 1 << cls.NAMES.index(n)
        return cls(mask)
    def __repr__(self):
        names = [n for i, n in enumerate(Perm.NAMES) if self.mask >> i & 1]
        return "Perm(" + ", ".join(names) + ")"
\`\`\`

### __and__() — пересечение
\`\`\`python
    def __and__(self, other):
        if not isinstance(other, Perm):
            return NotImplemented
        return Perm(self.mask & other.mask)

user = Perm.of("read", "write")
need = Perm.of("write", "exec")
print(user & need)      # Perm(write) — общие права
\`\`\`

### __or__() — объединение
\`\`\`python
    def __or__(self, other):
        if not isinstance(other, Perm):
            return NotImplemented
        return Perm(self.mask | other.mask)

print(user | need)      # Perm(read, write, exec)
\`\`\`

С Python 3.9 оператор \`|\` объединяет и словари: \`{"a": 1} | {"b": 2}\`. Это тоже реализовано через \`__or__\` у \`dict\`.

### __xor__() — исключающее ИЛИ
\`\`\`python
    def __xor__(self, other):
        if not isinstance(other, Perm):
            return NotImplemented
        return Perm(self.mask ^ other.mask)

print(user ^ need)      # Perm(read, exec) — права, которые есть только у одного
\`\`\`

### __invert__() — инверсия
\`~\` — унарный оператор, метод принимает только \`self\`. Для прав логично вернуть «все права, которых нет»:

\`\`\`python
    def __invert__(self):
        return Perm(~self.mask & Perm.ALL)

print(~user)            # Perm(exec)
\`\`\`

Обратите внимание на \`& Perm.ALL\`: для целых чисел \`~0b011 == -4\` (бесконечная цепочка единиц слева в дополнительном коде), поэтому результат нужно «обрезать» маской до трёх битов.

### __lshift__() и __rshift__() — сдвиги
Операторы \`<<\` и \`>>\` в своих классах тоже можно наполнить любым смыслом. Классический пример из других языков — «отправить в поток» (\`cout << x\` в C++). В Python сдвиги чаще используют для «перемещения» элементов. Например, циклический сдвиг строки или очереди:

\`\`\`python
class Ring:
    def __init__(self, items):
        self.items = list(items)
    def __repr__(self):
        return f"Ring({self.items})"
    def __lshift__(self, n):
        n %= len(self.items)
        return Ring(self.items[n:] + self.items[:n])
    def __rshift__(self, n):
        return self << -n

r = Ring([1, 2, 3, 4, 5])
print(r << 2)     # Ring([3, 4, 5, 1, 2])
print(r >> 1)     # Ring([5, 1, 2, 3, 4])
\`\`\`

\`__rshift__\` реализован через \`__lshift__\` с отрицательным сдвигом: остаток от деления в Python всегда неотрицателен (\`-1 % 5 == 4\`), поэтому всё работает.

> Как и арифметика, битовые операторы должны возвращать новый объект. Для изменения на месте есть отдельные методы \`__iand__\`, \`__ior__\`, \`__ixor__\`, \`__ilshift__\`, \`__irshift__\` (операторы \`&=\`, \`|=\` и т.д.).

## Отражённые методы: как Python выполняет a + b
Когда Python видит \`a + b\`, он действует так:

- вызывает \`a.__add__(b)\`; если метод есть и вернул не \`NotImplemented\` — это ответ;
- иначе вызывает **отражённый** метод правого операнда \`b.__radd__(a)\`;
- если и он отсутствует или вернул \`NotImplemented\` — возбуждает \`TypeError\`.

(Особый случай: если тип \`b\` — наследник типа \`a\` и переопределяет отражённый метод, то \`b.__radd__(a)\` пробуется **первым**.)

Буква \`r\` означает «reflected» или «right»: метод вызывается у **правого** операнда, а \`self\` в нём — это правый операнд, \`other\` — левый. Именно поэтому \`3 * v\` не работал в прошлом уроке: \`int.__mul__(3, v)\` возвращает \`NotImplemented\`, а у вектора не было \`__rmul__\`.

## __radd__() — отражённое сложение
Самое частое применение — функция \`sum()\`. Она начинает с \`0\` и выполняет \`0 + первый_элемент\`, поэтому без \`__radd__\` сумма списка объектов не работает:

\`\`\`python
class Money:
    def __init__(self, amount):
        self.amount = amount
    def __repr__(self):
        return f"Money({self.amount})"
    def __add__(self, other):
        if isinstance(other, Money):
            return Money(self.amount + other.amount)
        if isinstance(other, int):
            return Money(self.amount + other)
        return NotImplemented
    def __radd__(self, other):
        return self.__add__(other)      # сложение коммутативно

wallet = [Money(100), Money(250), Money(50)]
print(sum(wallet))        # Money(400)
print(10 + Money(5))      # Money(15) — int.__add__ не справился, сработал __radd__
\`\`\`

Для коммутативных операций (\`+\`, \`*\`) отражённый метод обычно просто вызывает прямой. Часто пишут ещё короче: \`__radd__ = __add__\` прямо в теле класса.

## __rsub__() — отражённое вычитание
Вычитание не коммутативно, поэтому здесь нельзя просто вызвать \`__sub__\`: в \`__rsub__\` объект стоит **справа**, то есть нужно вычислить \`other - self\`.

\`\`\`python
class Temp:
    def __init__(self, deg):
        self.deg = deg
    def __repr__(self):
        return f"Temp({self.deg})"
    def __sub__(self, other):          # Temp - число
        if isinstance(other, (int, float)):
            return Temp(self.deg - other)
        return NotImplemented
    def __rsub__(self, other):         # число - Temp
        if isinstance(other, (int, float)):
            return Temp(other - self.deg)
        return NotImplemented

t = Temp(30)
print(t - 5)       # Temp(25)
print(100 - t)     # Temp(70) — не Temp(-70)!
\`\`\`

Самая частая ошибка — написать \`__rsub__ = __sub__\`: результат получится с противоположным знаком.

## __rmul__() — отражённое умножение
\`\`\`python
class Vector:
    def __init__(self, x, y):
        self.x, self.y = x, y
    def __repr__(self):
        return f"Vector({self.x}, {self.y})"
    def __mul__(self, k):
        if isinstance(k, (int, float)):
            return Vector(self.x * k, self.y * k)
        return NotImplemented
    __rmul__ = __mul__

v = Vector(1, 2)
print(v * 3)      # Vector(3, 6)
print(3 * v)      # Vector(3, 6) — теперь работает
\`\`\`

Встроенные последовательности тоже используют эту пару: \`3 * "ab"\` работает потому, что \`int.__mul__\` вернул \`NotImplemented\`, а \`str.__rmul__\` выполнил повторение.

## __rmatmul__() — отражённый @
\`__rmatmul__\` вызывается для \`a @ b\`, когда у \`a\` нет подходящего \`__matmul__\`. Например, умножение обычного списка-строки на матрицу: слева — список, у которого нет оператора \`@\`.

\`\`\`python
class Matrix:
    def __init__(self, rows):
        self.rows = rows
    def __rmatmul__(self, vec):          # vec @ matrix, vec — список чисел
        if not isinstance(vec, list):
            return NotImplemented
        cols = len(self.rows[0])
        return [sum(vec[k] * self.rows[k][j] for k in range(len(vec)))
                for j in range(cols)]

M = Matrix([[1, 2], [3, 4]])
print([1, 1] @ M)     # [4, 6]
\`\`\`

\`list\` не умеет \`@\`, поэтому Python обращается к \`M.__rmatmul__([1, 1])\`. Порядок множителей в матричном умножении важен, поэтому \`__rmatmul__\` реализует именно «строка слева».

## __rtruediv__() — отражённое деление
Выражение \`число / объект\` вызывает \`__rtruediv__\`. Как и в вычитании, порядок важен: вычисляем \`other / self\`.

\`\`\`python
class Speed:
    """Скорость в км/ч."""
    def __init__(self, kmh):
        self.kmh = kmh
    def __truediv__(self, k):          # Speed / число
        return Speed(self.kmh / k)
    def __rtruediv__(self, distance):  # расстояние / скорость = время
        if not isinstance(distance, (int, float)):
            return NotImplemented
        return distance / self.kmh

v = Speed(60)
print(120 / v)          # 2.0 — часа в пути
print((v / 2).kmh)      # 30.0
\`\`\`

Заметьте: результат отражённого метода может быть другого типа. «Расстояние, делённое на скорость» — это время, обычное число.

## __rfloordiv__() — отражённое целочисленное деление
\`число // объект\` вызывает \`__rfloordiv__\`:

\`\`\`python
class Box:
    def __init__(self, capacity):
        self.capacity = capacity
    def __rfloordiv__(self, items):     # сколько полных коробок
        if not isinstance(items, int):
            return NotImplemented
        return items // self.capacity

print(25 // Box(6))     # 4
\`\`\`

## Как это всё сочетается
Полная схема для арифметического и битового оператора состоит из трёх методов: прямого (\`__add__\`), отражённого (\`__radd__\`) и изменения на месте (\`__iadd__\`). У битовых операторов тоже есть отражённые версии: \`__rand__\`, \`__ror__\`, \`__rxor__\`, \`__rlshift__\`, \`__rrshift__\`, а у остальных арифметических — \`__rmod__\`, \`__rdivmod__\`, \`__rpow__\`.

Советы:

- Пишите отражённый метод, если ваш объект может оказаться **справа** от встроенного типа: \`sum()\`, \`3 * v\`, \`1 / x\`.
- Для коммутативных операций используйте \`__rop__ = __op__\`; для некоммутативных (\`-\`, \`/\`, \`//\`, \`@\`) аккуратно меняйте порядок операндов.
- Всегда возвращайте \`NotImplemented\` для неподдерживаемых типов — это позволяет механизму отражения работать.
- Не вызывайте отражённые методы вручную: Python сделает это сам.`,
    tasks: [
      {
        q: "Создайте класс «Measure(value)» (value — дробное число) с методами «__ceil__», «__trunc__» и «__floor__», которые возвращают соответственно «math.ceil», «math.trunc» и «math.floor» от значения.\n\nВвод: дробные числа через пробел. Для каждого числа напечатайте строку «<число>: floor=<...> ceil=<...> trunc=<...>», вызывая функции модуля «math» для объекта «Measure».\n\nПример ввода:\n2.7 -2.7\nВывод:\n2.7: floor=2 ceil=3 trunc=2\n-2.7: floor=-3 ceil=-2 trunc=-2",
        lang: "python",
        solution: "import math\n\n\nclass Measure:\n    def __init__(self, value):\n        self.value = value\n\n    def __ceil__(self):\n        return math.ceil(self.value)\n\n    def __trunc__(self):\n        return math.trunc(self.value)\n\n    def __floor__(self):\n        return math.floor(self.value)\n\n\nfor text in input().split():\n    m = Measure(float(text))\n    print(f\"{text}: floor={math.floor(m)} ceil={math.ceil(m)} trunc={math.trunc(m)}\")",
        method: "«math.ceil(m)» вызывает «m.__ceil__()» — округление вверх, «math.trunc(m)» — «m.__trunc__()», отбрасывание дробной части (к нулю). Для положительных чисел trunc совпадает с floor, для отрицательных — с ceil. Исходную запись числа печатаем как строку из ввода, чтобы не зависеть от форматирования float.",
        tests: [
          { input: "2.7 -2.7", expected: "2.7: floor=2 ceil=3 trunc=2\n-2.7: floor=-3 ceil=-2 trunc=-2" },
          { input: "5.0", expected: "5.0: floor=5 ceil=5 trunc=5" },
          { input: "-0.5 0.5 -3.99 10.01", expected: "-0.5: floor=-1 ceil=0 trunc=0\n0.5: floor=0 ceil=1 trunc=0\n-3.99: floor=-4 ceil=-3 trunc=-3\n10.01: floor=10 ceil=11 trunc=10" }
        ]
      },
      {
        q: "Права доступа. Возьмите класс «Perm» из заготовки (маска из трёх битов: read, write, exec) и добавьте методы «__and__» (пересечение), «__or__» (объединение) и «__xor__» (права, которые есть только у одного). Для операнда не типа «Perm» возвращайте «NotImplemented».\n\nВвод: две строки с названиями прав через пробел (строка может быть пустой). Напечатайте «a & b», «a | b» и «a ^ b».\n\nПример ввода:\nread write\nwrite exec\nВывод:\nPerm(write)\nPerm(read, write, exec)\nPerm(read, exec)",
        lang: "python",
        starter: "class Perm:\n    NAMES = [\"read\", \"write\", \"exec\"]\n    ALL = 0b111\n\n    def __init__(self, mask=0):\n        self.mask = mask & Perm.ALL\n\n    @classmethod\n    def of(cls, names):\n        mask = 0\n        for n in names:\n            mask |= 1 << cls.NAMES.index(n)\n        return cls(mask)\n\n    def __repr__(self):\n        names = [n for i, n in enumerate(Perm.NAMES) if self.mask >> i & 1]\n        return \"Perm(\" + \", \".join(names) + \")\"\n",
        solution: "class Perm:\n    NAMES = [\"read\", \"write\", \"exec\"]\n    ALL = 0b111\n\n    def __init__(self, mask=0):\n        self.mask = mask & Perm.ALL\n\n    @classmethod\n    def of(cls, names):\n        mask = 0\n        for n in names:\n            mask |= 1 << cls.NAMES.index(n)\n        return cls(mask)\n\n    def __repr__(self):\n        names = [n for i, n in enumerate(Perm.NAMES) if self.mask >> i & 1]\n        return \"Perm(\" + \", \".join(names) + \")\"\n\n    def __and__(self, other):\n        if not isinstance(other, Perm):\n            return NotImplemented\n        return Perm(self.mask & other.mask)\n\n    def __or__(self, other):\n        if not isinstance(other, Perm):\n            return NotImplemented\n        return Perm(self.mask | other.mask)\n\n    def __xor__(self, other):\n        if not isinstance(other, Perm):\n            return NotImplemented\n        return Perm(self.mask ^ other.mask)\n\n\na = Perm.of(input().split())\nb = Perm.of(input().split())\nprint(a & b)\nprint(a | b)\nprint(a ^ b)",
        method: "Каждое право — отдельный бит маски, поэтому операции над множествами прав сводятся к битовым операциям над целыми числами: «&» оставляет общие биты, «|» — все, «^» — различающиеся. Методы возвращают новый объект «Perm», не изменяя исходные.",
        tests: [
          { input: "read write\nwrite exec", expected: "Perm(write)\nPerm(read, write, exec)\nPerm(read, exec)" },
          { input: "\nread exec", expected: "Perm()\nPerm(read, exec)\nPerm(read, exec)" },
          { input: "exec read\nwrite read exec", expected: "Perm(read, exec)\nPerm(read, write, exec)\nPerm(write)" }
        ]
      },
      {
        q: "Добавьте в класс «Perm» из заготовки метод «__invert__»: оператор «~» возвращает все права, которых нет у объекта. Не забудьте обрезать результат маской «Perm.ALL» (иначе получится отрицательное число).\nТакже добавьте «__and__», чтобы проверять наличие прав.\n\nВвод: первая строка — права пользователя, вторая — требуемые права (через пробел). Напечатайте:\n- «Нет прав: <~user>»;\n- «Не хватает: <~user & need>»;\n- «Доступ: да», если не хватающих прав нет (маска равна 0), иначе «Доступ: нет».\n\nПример ввода:\nread write\nwrite exec\nВывод:\nНет прав: Perm(exec)\nНе хватает: Perm(exec)\nДоступ: нет",
        lang: "python",
        starter: "class Perm:\n    NAMES = [\"read\", \"write\", \"exec\"]\n    ALL = 0b111\n\n    def __init__(self, mask=0):\n        self.mask = mask & Perm.ALL\n\n    @classmethod\n    def of(cls, names):\n        mask = 0\n        for n in names:\n            mask |= 1 << cls.NAMES.index(n)\n        return cls(mask)\n\n    def __repr__(self):\n        names = [n for i, n in enumerate(Perm.NAMES) if self.mask >> i & 1]\n        return \"Perm(\" + \", \".join(names) + \")\"\n",
        solution: "class Perm:\n    NAMES = [\"read\", \"write\", \"exec\"]\n    ALL = 0b111\n\n    def __init__(self, mask=0):\n        self.mask = mask & Perm.ALL\n\n    @classmethod\n    def of(cls, names):\n        mask = 0\n        for n in names:\n            mask |= 1 << cls.NAMES.index(n)\n        return cls(mask)\n\n    def __repr__(self):\n        names = [n for i, n in enumerate(Perm.NAMES) if self.mask >> i & 1]\n        return \"Perm(\" + \", \".join(names) + \")\"\n\n    def __and__(self, other):\n        if not isinstance(other, Perm):\n            return NotImplemented\n        return Perm(self.mask & other.mask)\n\n    def __invert__(self):\n        return Perm(~self.mask & Perm.ALL)\n\n\nuser = Perm.of(input().split())\nneed = Perm.of(input().split())\nmissing = ~user & need\nprint(f\"Нет прав: {~user}\")\nprint(f\"Не хватает: {missing}\")\nprint(\"Доступ: да\" if missing.mask == 0 else \"Доступ: нет\")",
        method: "«~» — унарный оператор, «__invert__» получает только «self». Для целых чисел «~x == -x - 1», то есть «~0b011» даёт -4: слева «бесконечные» единицы. Маска «& Perm.ALL» оставляет только три нужных бита. Выражение «~user & need» читается как «то, что нужно, но чего нет».",
        tests: [
          { input: "read write\nwrite exec", expected: "Нет прав: Perm(exec)\nНе хватает: Perm(exec)\nДоступ: нет" },
          { input: "read write exec\nread", expected: "Нет прав: Perm()\nНе хватает: Perm()\nДоступ: да" },
          { input: "exec\nread write", expected: "Нет прав: Perm(read, write)\nНе хватает: Perm(read, write)\nДоступ: нет" }
        ]
      },
      {
        q: "Создайте класс «Ring(items)» — циклическая последовательность, с методами:\n- «__lshift__(n)» — циклический сдвиг влево на n позиций (первые n элементов уходят в конец), результат — новый «Ring»;\n- «__rshift__(n)» — сдвиг вправо (реализуйте через «__lshift__» с отрицательным n);\n- «__repr__» — элементы через пробел.\n\nВвод: первая строка — элементы через пробел, вторая — команды вида «<< 2» или «>> 1» через запятую с пробелом. Применяйте команды по очереди к текущему кольцу и печатайте результат после каждой.\n\nПример ввода:\n1 2 3 4 5\n<< 2, >> 1\nВывод:\n3 4 5 1 2\n2 3 4 5 1",
        lang: "python",
        solution: "class Ring:\n    def __init__(self, items):\n        self.items = list(items)\n\n    def __repr__(self):\n        return \" \".join(self.items)\n\n    def __lshift__(self, n):\n        if not isinstance(n, int):\n            return NotImplemented\n        n %= len(self.items)\n        return Ring(self.items[n:] + self.items[:n])\n\n    def __rshift__(self, n):\n        if not isinstance(n, int):\n            return NotImplemented\n        return self << -n\n\n\nring = Ring(input().split())\nfor cmd in input().split(\", \"):\n    op, n = cmd.split()\n    ring = ring << int(n) if op == \"<<\" else ring >> int(n)\n    print(ring)",
        method: "«<<» вызывает «__lshift__», «>>» — «__rshift__». Остаток «n %= len» делает сдвиг корректным и для n больше длины, и для отрицательных n: в Python «-1 % 5 == 4». Поэтому сдвиг вправо — это просто сдвиг влево на «-n».",
        tests: [
          { input: "1 2 3 4 5\n<< 2, >> 1", expected: "3 4 5 1 2\n2 3 4 5 1" },
          { input: "a b c\n<< 3", expected: "a b c" },
          { input: "x y z w\n>> 1, >> 1, << 7", expected: "w x y z\nz w x y\ny z w x" }
        ]
      },
      {
        q: "Создайте класс «IntSet(numbers)» — множество неотрицательных целых чисел (храните в «set»), с методами:\n- «__lshift__(k)» — все числа увеличиваются на k;\n- «__rshift__(k)» — все числа уменьшаются на k, отрицательные результаты отбрасываются;\n- «__or__» и «__and__» с другим «IntSet» — объединение и пересечение;\n- «__repr__» — числа по возрастанию через пробел в фигурных скобках, например «{1 3}» (пустое — «{}»).\n\nВвод: две строки с числами множеств A и B (через пробел), третья — целое k. Напечатайте «A << k», «A >> k», «A | B» и «(A << k) & B».\n\nПример ввода:\n1 3\n3 4 5\n2\nВывод:\n{3 5}\n{1}\n{1 3 4 5}\n{3 5}",
        lang: "python",
        solution: "class IntSet:\n    def __init__(self, numbers):\n        self.items = set(numbers)\n\n    def __repr__(self):\n        return \"{\" + \" \".join(str(x) for x in sorted(self.items)) + \"}\"\n\n    def __lshift__(self, k):\n        return IntSet(x + k for x in self.items)\n\n    def __rshift__(self, k):\n        return IntSet(x - k for x in self.items if x - k >= 0)\n\n    def __or__(self, other):\n        if not isinstance(other, IntSet):\n            return NotImplemented\n        return IntSet(self.items | other.items)\n\n    def __and__(self, other):\n        if not isinstance(other, IntSet):\n            return NotImplemented\n        return IntSet(self.items & other.items)\n\n\na = IntSet(map(int, input().split()))\nb = IntSet(map(int, input().split()))\nk = int(input())\nprint(a << k)\nprint(a >> k)\nprint(a | b)\nprint((a << k) & b)",
        method: "Битовые операторы в своих классах не обязаны работать с битами: здесь «<<» и «>>» сдвигают все элементы множества, а «|» и «&» — объединение и пересечение, как у встроенного «set». Внутри методов мы пользуемся операторами встроенного множества. Скобки в «(a << k) & b» нужны: у «&» приоритет ниже, но так понятнее.",
        tests: [
          { input: "1 3\n3 4 5\n2", expected: "{3 5}\n{1}\n{1 3 4 5}\n{3 5}" },
          { input: "0\n0\n5", expected: "{5}\n{}\n{0}\n{}" },
          { input: "2 4 6 8\n1 5 9\n3", expected: "{5 7 9 11}\n{1 3 5}\n{1 2 4 5 6 8 9}\n{5 9}" }
        ]
      },
      {
        q: "Создайте класс «Money(amount)» с методами «__add__» (с «Money» или с int), «__radd__» и «__repr__» («Money(<amount>)»), чтобы работала встроенная функция «sum()» и выражения вида «10 + Money(5)».\n\nВвод: первая строка — суммы через пробел, вторая — целое число бонуса. Напечатайте «sum(список_объектов)», затем «бонус + сумма» (число слева!), затем «сумма + бонус».\n\nПример ввода:\n100 250 50\n10\nВывод:\nMoney(400)\nMoney(410)\nMoney(410)",
        lang: "python",
        solution: "class Money:\n    def __init__(self, amount):\n        self.amount = amount\n\n    def __repr__(self):\n        return f\"Money({self.amount})\"\n\n    def __add__(self, other):\n        if isinstance(other, Money):\n            return Money(self.amount + other.amount)\n        if isinstance(other, int):\n            return Money(self.amount + other)\n        return NotImplemented\n\n    def __radd__(self, other):\n        return self.__add__(other)\n\n\nwallet = [Money(int(x)) for x in input().split()]\nbonus = int(input())\ntotal = sum(wallet)\nprint(total)\nprint(bonus + total)\nprint(total + bonus)",
        method: "«sum()» начинает с 0 и вычисляет «0 + первый_элемент». «int.__add__» не умеет складывать с «Money» и возвращает «NotImplemented», после чего Python вызывает «Money.__radd__(0)». Сложение коммутативно, поэтому «__radd__» просто вызывает «__add__».",
        tests: [
          { input: "100 250 50\n10", expected: "Money(400)\nMoney(410)\nMoney(410)" },
          { input: "7\n0", expected: "Money(7)\nMoney(7)\nMoney(7)" },
          { input: "1 2 3 4 5\n-15", expected: "Money(15)\nMoney(0)\nMoney(0)" }
        ]
      },
      {
        q: "Создайте класс «Temp(deg)» с методами:\n- «__sub__(other)» — «Temp - число» → новый «Temp(deg - other)»;\n- «__rsub__(other)» — «число - Temp» → новый «Temp(other - deg)» (порядок важен!);\n- «__repr__» — «Temp(<deg>)».\n\nВвод: два целых числа: температура и число x. Напечатайте «t - x», затем «x - t».\n\nПример ввода:\n30 100\nВывод:\nTemp(-70)\nTemp(70)",
        lang: "python",
        solution: "class Temp:\n    def __init__(self, deg):\n        self.deg = deg\n\n    def __repr__(self):\n        return f\"Temp({self.deg})\"\n\n    def __sub__(self, other):\n        if isinstance(other, (int, float)):\n            return Temp(self.deg - other)\n        return NotImplemented\n\n    def __rsub__(self, other):\n        if isinstance(other, (int, float)):\n            return Temp(other - self.deg)\n        return NotImplemented\n\n\ndeg, x = map(int, input().split())\nt = Temp(deg)\nprint(t - x)\nprint(x - t)",
        method: "В отражённом методе объект стоит СПРАВА: «x - t» превращается в «t.__rsub__(x)», где «self» — это t, а «other» — x. Значит, нужно вычислить «other - self.deg». Частая ошибка — написать «__rsub__ = __sub__»: результат выйдет с противоположным знаком.",
        tests: [
          { input: "30 100", expected: "Temp(-70)\nTemp(70)" },
          { input: "0 0", expected: "Temp(0)\nTemp(0)" },
          { input: "-5 12", expected: "Temp(-17)\nTemp(17)" }
        ]
      },
      {
        q: "Создайте класс «Vector(x, y)» с методом «__mul__(k)» (умножение на число) и «__rmul__», чтобы работали и «v * k», и «k * v». Метод «__repr__» — «Vector(x, y)».\n\nВвод: первая строка — координаты, вторая — числа через пробел. Для каждого числа k напечатайте в одной строке «v * k» и «k * v» через « | ». Последней строкой напечатайте «3 * v * 2».\n\nПример ввода:\n1 2\n3\nВывод:\nVector(3, 6) | Vector(3, 6)\nVector(6, 12)",
        lang: "python",
        solution: "class Vector:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\n    def __repr__(self):\n        return f\"Vector({self.x}, {self.y})\"\n\n    def __mul__(self, k):\n        if isinstance(k, (int, float)):\n            return Vector(self.x * k, self.y * k)\n        return NotImplemented\n\n    __rmul__ = __mul__\n\n\nv = Vector(*map(int, input().split()))\nfor k in map(int, input().split()):\n    print(f\"{v * k} | {k * v}\")\nprint(3 * v * 2)",
        method: "Умножение на число коммутативно, поэтому отражённый метод может быть тем же самым: «__rmul__ = __mul__» в теле класса просто даёт функции второе имя. «3 * v * 2» вычисляется слева направо: сначала «3 * v» (через «__rmul__»), затем результат «* 2» (через «__mul__»).",
        tests: [
          { input: "1 2\n3", expected: "Vector(3, 6) | Vector(3, 6)\nVector(6, 12)" },
          { input: "0 -1\n5 0", expected: "Vector(0, -5) | Vector(0, -5)\nVector(0, 0) | Vector(0, 0)\nVector(0, -6)" },
          { input: "-2 7\n1 -1 10", expected: "Vector(-2, 7) | Vector(-2, 7)\nVector(2, -7) | Vector(2, -7)\nVector(-20, 70) | Vector(-20, 70)\nVector(-12, 42)" }
        ]
      },
      {
        q: "Создайте класс «Matrix(rows)» с методом «__rmatmul__(vec)»: выражение «список @ матрица», где список — строка-вектор чисел, возвращает список: элемент j равен сумме vec[k] * rows[k][j]. Если левый операнд — не list, возвращайте «NotImplemented».\n\nВвод: первая строка — числа r и c (размер матрицы), затем r строк матрицы, затем строка из r чисел — вектор. Напечатайте результат «vec @ M» — числа через пробел.\n\nПример ввода:\n2 2\n1 2\n3 4\n1 1\nВывод:\n4 6",
        lang: "python",
        solution: "class Matrix:\n    def __init__(self, rows):\n        self.rows = rows\n\n    def __rmatmul__(self, vec):\n        if not isinstance(vec, list):\n            return NotImplemented\n        cols = len(self.rows[0])\n        return [sum(vec[k] * self.rows[k][j] for k in range(len(vec))) for j in range(cols)]\n\n\nr, c = map(int, input().split())\nm = Matrix([list(map(int, input().split())) for _ in range(r)])\nvec = list(map(int, input().split()))\nprint(\" \".join(map(str, vec @ m)))",
        method: "У списка нет оператора «@», поэтому для «vec @ m» Python сразу обращается к правому операнду: «m.__rmatmul__(vec)». Матричное умножение не коммутативно, поэтому в отражённом методе реализуем именно «вектор-строка слева, матрица справа».",
        tests: [
          { input: "2 2\n1 2\n3 4\n1 1", expected: "4 6" },
          { input: "1 3\n2 0 -1\n5", expected: "10 0 -5" },
          { input: "3 2\n1 0\n0 1\n1 1\n2 3 4", expected: "6 7" }
        ]
      },
      {
        q: "Создайте класс «Box(capacity)» (вместимость коробки) с отражёнными методами:\n- «__rfloordiv__(items)» — «items // box»: сколько коробок заполнится полностью;\n- «__rtruediv__(items)» — «items / box»: сколько коробок нужно в дробном выражении (число).\nДля операнда не типа int возвращайте «NotImplemented».\n\nВвод: первая строка — вместимость коробки, вторая — количества товаров через пробел. Для каждого количества n напечатайте строку:\n«<n>: полных <n // box>, загрузка <n / box с двумя знаками>, нужно <math.ceil(n / box)>»\n\nПример ввода:\n6\n25 12\nВывод:\n25: полных 4, загрузка 4.17, нужно 5\n12: полных 2, загрузка 2.00, нужно 2",
        lang: "python",
        solution: "import math\n\n\nclass Box:\n    def __init__(self, capacity):\n        self.capacity = capacity\n\n    def __rfloordiv__(self, items):\n        if not isinstance(items, int):\n            return NotImplemented\n        return items // self.capacity\n\n    def __rtruediv__(self, items):\n        if not isinstance(items, int):\n            return NotImplemented\n        return items / self.capacity\n\n\nbox = Box(int(input()))\nfor n in map(int, input().split()):\n    print(f\"{n}: полных {n // box}, загрузка {n / box:.2f}, нужно {math.ceil(n / box)}\")",
        method: "В выражениях «n // box» и «n / box» объект стоит справа, поэтому вызываются «box.__rfloordiv__(n)» и «box.__rtruediv__(n)», где «other» — делимое. Результат отражённого метода не обязан быть «Box» — здесь это числа. «math.ceil» округляет количество коробок вверх: 4.17 коробки — это 5 коробок.",
        tests: [
          { input: "6\n25 12", expected: "25: полных 4, загрузка 4.17, нужно 5\n12: полных 2, загрузка 2.00, нужно 2" },
          { input: "10\n0", expected: "0: полных 0, загрузка 0.00, нужно 0" },
          { input: "3\n1 7 9 100", expected: "1: полных 0, загрузка 0.33, нужно 1\n7: полных 2, загрузка 2.33, нужно 3\n9: полных 3, загрузка 3.00, нужно 3\n100: полных 33, загрузка 33.33, нужно 34" }
        ]
      }
    ],
    quiz: [
      { q: "Чем отличается math.trunc(-2.7) от math.floor(-2.7)?", o: ["Ничем, оба дают -3", "trunc даёт -2 (к нулю), floor даёт -3 (вниз)", "trunc даёт -3, floor даёт -2", "trunc возвращает float"], a: 1, e: "trunc отбрасывает дробную часть (к нулю), floor округляет к минус бесконечности." },
      { q: "Какой метод вызывает math.ceil(x)?", o: ["x.__round__()", "x.__floor__()", "x.__trunc__()", "x.__ceil__()"], a: 3, e: "math.ceil вызывает __ceil__ — округление вверх." },
      { q: "Какой метод отвечает за оператор ~a?", o: ["__invert__", "__neg__", "__not__", "__xor__"], a: 0, e: "~ — побитовая инверсия, метод __invert__; унарный минус — __neg__." },
      { q: "Чему равно ~5 для целых чисел?", o: ["-5", "2", "-6", "250"], a: 2, e: "Для целых ~x == -x - 1, поэтому ~5 == -6." },
      { q: "Какой метод вызывается для a ^ b?", o: ["__pow__", "__xor__", "__or__", "__and__"], a: 1, e: "^ — исключающее ИЛИ (__xor__); возведение в степень — ** (__pow__)." },
      { q: "Когда Python вызывает b.__radd__(a) при вычислении a + b?", o: ["Всегда вместо a.__add__(b)", "Только если a и b одного типа", "Никогда, его вызывают вручную", "Если у a нет __add__ или он вернул NotImplemented"], a: 3, e: "Отражённый метод правого операнда — запасной вариант, когда левый не справился." },
      { q: "Почему sum(список_объектов) не работает без __radd__?", o: ["sum начинает с 0 и выполняет 0 + объект", "sum вызывает только __iadd__", "sum работает только с числами", "sum вызывает __len__"], a: 0, e: "Первая операция — int + объект; int.__add__ возвращает NotImplemented, нужен __radd__ объекта." },
      { q: "В методе __rsub__(self, other) для выражения 10 - t что нужно вычислить?", o: ["self - other", "other + self", "other - self", "-(self - other) всегда неверно"], a: 2, e: "Объект стоит справа: 10 - t → t.__rsub__(10), т.е. other - self." },
      { q: "Когда допустимо писать __rmul__ = __mul__?", o: ["Всегда", "Когда операция коммутативна (k * v == v * k)", "Никогда", "Только для матриц"], a: 1, e: "Для коммутативного умножения на число результат не зависит от порядка; для матриц это неверно." },
      { q: "Что вызовется для [1, 2] @ M, где M — объект вашего класса?", o: ["list.__matmul__", "M.__matmul__([1, 2])", "TypeError сразу", "M.__rmatmul__([1, 2])"], a: 3, e: "У списка нет @, поэтому Python пробует отражённый метод правого операнда — __rmatmul__." }
    ]
  }
]);
