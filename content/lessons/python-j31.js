// Python с нуля до Junior — блок 16: наследование, переопределение, инкапсуляция; полиморфизм, super(), множественное наследование, property.
addLessons("python", [
  {
    id: "pyj-16-4",
    body: `## Зачем нужно наследование
В прошлых уроках вы научились описывать классы: задавать атрибуты в \`__init__()\`, хранить общие данные в атрибутах класса и писать методы экземпляра. Теперь представьте программу для зоопарка. Нужны классы \`Lion\`, \`Parrot\` и \`Snake\`. У каждого животного есть имя и возраст, у каждого есть метод \`info()\`, который возвращает строку с описанием, и метод \`eat()\`. Если описать каждый класс с нуля, одинаковый \`__init__()\` и одинаковые методы придётся написать три раза. А если в методе найдётся ошибка, её придётся исправлять в трёх местах — и легко забыть одно из них.

**Наследование** решает эту проблему. Оно позволяет создать новый класс на основе уже существующего: новый класс автоматически получает все атрибуты и методы старого, а дальше может добавить свои или изменить унаследованные. Общий код пишется один раз — в родительском классе.

В этом уроке три темы, на которых держится ООП:

- **наследование** — как создать класс на основе другого;
- **переопределение методов** — как изменить в наследнике поведение, полученное от родителя;
- **инкапсуляция** — как спрятать внутренние данные объекта и разрешить менять их только через методы.

## Наследование
### Родительский и дочерний класс
Класс, от которого наследуют, называют **родительским** (также: базовый класс, суперкласс). Класс, который наследует, — **дочерним** (наследник, подкласс). Чтобы указать родителя, его имя пишут в круглых скобках после имени нового класса:

\`\`\`python
class Animal:
    def __init__(self, name, age):
        self.name = name
        self.age = age

    def info(self):
        return f"{self.name}, возраст {self.age}"

    def eat(self):
        return f"{self.name} ест"


class Lion(Animal):
    def roar(self):
        return f"{self.name}: Р-р-р!"


leo = Lion("Лео", 5)
print(leo.info())   # Лео, возраст 5
print(leo.eat())    # Лео ест
print(leo.roar())   # Лео: Р-р-р!
\`\`\`

Обратите внимание: в классе \`Lion\` нет своего \`__init__()\`, и всё равно объект создаётся с именем и возрастом. Python взял конструктор у родителя \`Animal\`. Так же унаследованы методы \`info()\` и \`eat()\`. Метод \`roar()\` есть только у львов:

\`\`\`python
cat = Animal("Барсик", 3)
print(cat.info())   # Барсик, возраст 3
# cat.roar()        # AttributeError: 'Animal' object has no attribute 'roar'
\`\`\`

Наследование работает в одну сторону: потомок получает всё от родителя, а родитель ничего не знает о своих потомках.

Синтаксис записи в скобках вы уже встречали в уроке об исключениях: \`class NegativeError(Exception): pass\` — это и было наследование. Ваш класс ошибки становился потомком встроенного класса \`Exception\` и получал всё его поведение, поэтому его можно было использовать в \`raise\` и \`except\`.

### Как Python ищет атрибуты и методы
Когда вы пишете \`leo.eat()\`, Python ищет имя \`eat\` по цепочке:

- сначала среди атрибутов самого объекта \`leo\` (тех, что заданы через \`self.имя = ...\`);
- затем в его классе \`Lion\`;
- затем в родительском классе \`Animal\`;
- если не нашёл нигде — останавливается с ошибкой \`AttributeError\`.

Используется **первое найденное** имя. Это простое правило объясняет почти всё поведение наследования, включая переопределение методов, о котором речь пойдёт ниже.

### Наследник добавляет своё
Дочерний класс может добавлять новые методы и атрибуты класса. Родитель при этом не меняется:

\`\`\`python
class Bird(Animal):
    can_fly = True

    def fly(self):
        return f"{self.name} летит"


kesha = Bird("Кеша", 2)
print(kesha.fly())       # Кеша летит
print(kesha.can_fly)     # True
print(kesha.info())      # Кеша, возраст 2
\`\`\`

### Цепочка наследования
Наследник сам может быть родителем. Получается цепочка: внук получает всё и от родителя, и от «деда».

\`\`\`python
class Vehicle:
    def move(self):
        return "Едет"


class Car(Vehicle):
    def honk(self):
        return "Би-би!"


class SportCar(Car):
    def boost(self):
        return "Ускорение!"


s = SportCar()
print(s.move())    # Едет
print(s.honk())    # Би-би!
print(s.boost())   # Ускорение!
\`\`\`

Метод \`move()\` Python нашёл, пройдя по цепочке \`SportCar\` → \`Car\` → \`Vehicle\`. На практике цепочки длиннее трёх уровней встречаются редко: их трудно читать.

### isinstance() и issubclass() при наследовании
Функцию \`isinstance()\` вы знаете с первых уроков. Она учитывает наследование: объект дочернего класса считается также и объектом родительского класса — ведь лев **является** животным.

\`\`\`python
leo = Lion("Лео", 5)
print(isinstance(leo, Lion))     # True
print(isinstance(leo, Animal))   # True
print(isinstance(Animal("Рекс", 1), Lion))   # False
print(type(leo) == Animal)       # False — type() даёт точный класс
\`\`\`

Похожая функция \`issubclass(A, B)\` проверяет классы, а не объекты: является ли класс \`A\` наследником класса \`B\` (класс считается наследником самого себя).

\`\`\`python
print(issubclass(Lion, Animal))   # True
print(issubclass(Animal, Lion))   # False
print(issubclass(Lion, Lion))     # True
\`\`\`

### Класс object
Даже если родитель не указан, он всё равно есть: все классы Python наследуются от встроенного класса \`object\`. Запись \`class Animal:\` означает то же самое, что \`class Animal(object):\`. Поэтому \`isinstance(любой_объект, object)\` всегда даёт \`True\`.

### Когда наследование уместно
Наследование описывает отношение **«является»**: лев является животным, менеджер является сотрудником, квадрат является прямоугольником. Проверка простая — попробуйте произнести фразу «X является Y». Если фраза звучит нелепо («двигатель является машиной»), наследование не подходит. Тогда один объект просто хранят в атрибуте другого: у машины есть атрибут \`self.engine\`, в котором лежит объект-двигатель. Такой приём называют **композицией** («машина имеет двигатель»).

## Переопределение методов
### Что такое переопределение
Часто наследнику нужен метод родителя, но работающий по-другому. Для этого в дочернем классе пишут метод **с тем же именем**. Это называется **переопределением** (англ. override). По правилу поиска Python сначала находит метод в классе объекта, поэтому родительская версия для этого объекта уже не вызывается:

\`\`\`python
class Animal:
    def __init__(self, name):
        self.name = name

    def speak(self):
        return f"{self.name} издаёт звук"


class Cat(Animal):
    def speak(self):
        return f"{self.name}: Мяу!"


class Dog(Animal):
    def speak(self):
        return f"{self.name}: Гав!"


class Fish(Animal):
    pass


print(Cat("Мурка").speak())   # Мурка: Мяу!
print(Dog("Рекс").speak())    # Рекс: Гав!
print(Fish("Немо").speak())   # Немо издаёт звук
\`\`\`

\`Fish\` не переопределил \`speak()\`, поэтому использует версию родителя. Сам класс \`Animal\` при этом не изменился: \`Animal("Зверь").speak()\` по-прежнему вернёт «Зверь издаёт звук».

### Переопределение атрибутов класса
Переопределять можно не только методы, но и атрибуты класса. Это удобный приём: родитель пишет общий метод, а наследники лишь меняют данные.

\`\`\`python
class Transport:
    wheels = 0
    title = "Транспорт"

    def describe(self):
        return f"{self.title}: колёс {self.wheels}"


class Bicycle(Transport):
    wheels = 2
    title = "Велосипед"


class Truck(Transport):
    wheels = 6
    title = "Грузовик"


print(Bicycle().describe())   # Велосипед: колёс 2
print(Truck().describe())     # Грузовик: колёс 6
\`\`\`

Метод \`describe()\` написан один раз, но \`self.wheels\` у каждого объекта находится в его собственном классе.

### Родительский метод вызывает переопределённый
Это самый мощный эффект переопределения. Если метод родителя вызывает \`self.другой_метод()\`, то для объекта-наследника будет вызвана версия наследника — ведь поиск начинается с класса объекта:

\`\`\`python
class Greeter:
    def prefix(self):
        return "Привет"

    def greet(self, name):
        return f"{self.prefix()}, {name}!"


class FormalGreeter(Greeter):
    def prefix(self):
        return "Здравствуйте"


print(Greeter().greet("Аня"))         # Привет, Аня!
print(FormalGreeter().greet("Аня"))   # Здравствуйте, Аня!
\`\`\`

Метод \`greet()\` не переопределён, но результат разный: внутри него \`self.prefix()\` находит метод в классе \`FormalGreeter\`. Так родитель задаёт общую «схему», а наследники заполняют в ней детали.

### Переопределение __init__() и минимальный super()
Конструктор \`__init__()\` тоже можно переопределить. Допустим, у разработчика, кроме имени и зарплаты, есть язык программирования. Если просто написать новый \`__init__()\`, конструктор родителя **перестанет вызываться**, и его атрибуты не появятся:

\`\`\`python
class Employee:
    def __init__(self, name, salary):
        self.name = name
        self.salary = salary


class Developer(Employee):
    def __init__(self, name, salary, language):
        self.language = language     # name и salary никто не задал!


d = Developer("Ира", 200000, "Python")
print(d.language)   # Python
# print(d.name)     # AttributeError: 'Developer' object has no attribute 'name'
\`\`\`

Можно переписать в наследнике все присваивания \`self.name = name\` и \`self.salary = salary\`, но тогда код снова дублируется. Правильный способ — попросить родителя выполнить свою часть работы. Для этого пишут \`super().__init__(...)\`:

\`\`\`python
class Developer(Employee):
    def __init__(self, name, salary, language):
        super().__init__(name, salary)   # родитель задаёт name и salary
        self.language = language          # наследник добавляет своё


d = Developer("Ира", 200000, "Python")
print(d.name, d.salary, d.language)   # Ира 200000 Python
\`\`\`

Пока запомните эту строку как готовый шаблон: \`super()\` означает «родительский класс для этого объекта», а \`super().__init__(name, salary)\` вызывает конструктор родителя и передаёт ему нужные аргументы (\`self\` писать не нужно). Подробно \`super()\` — как он работает и как вызывать через него любые методы родителя — разберём в следующем уроке.

> Если наследник пишет свой __init__(), почти всегда первой строкой в нём вызывают super().__init__(...).

### Типичные ошибки при переопределении
- Опечатка в имени: \`def speek(self)\` не переопределяет \`speak()\`, а создаёт новый метод. Родительский \`speak()\` продолжит работать как раньше.
- Свой \`__init__()\` без вызова \`super().__init__(...)\` — атрибуты родителя не появятся, позже возникнет \`AttributeError\`.
- Ожидание, что переопределение в наследнике меняет родителя. Нет: объекты класса \`Animal\` по-прежнему используют свою версию метода.
- Разное количество параметров: если родительский метод вызывают как \`obj.speak()\`, переопределённая версия тоже должна принимать те же аргументы, иначе общий код сломается на объектах наследника.

## Инкапсуляция
### Что это и зачем
**Инкапсуляция** — это объединение данных и методов работы с ними внутри объекта и сокрытие внутреннего устройства от внешнего кода. Снаружи объектом пользуются через его методы, а как он хранит данные — его личное дело.

Пример проблемы без инкапсуляции:

\`\`\`python
class Account:
    def __init__(self, owner):
        self.owner = owner
        self.balance = 0


acc = Account("Анна")
acc.balance = -1000000    # никто не помешал
print(acc.balance)        # -1000000
\`\`\`

Баланс счёта стал отрицательным в обход любых правил. Чем больше программа, тем чаще такие «случайные» изменения портят данные. Инкапсуляция предлагает: менять баланс только через методы \`deposit()\` и \`withdraw()\`, которые проверяют правила.

### Публичные, «защищённые» и «приватные» имена
В Python нет строгих запретов доступа, как в некоторых других языках. Вместо этого есть **соглашения об именах**:

- \`name\` — **публичный** атрибут: им можно пользоваться откуда угодно;
- \`_name\` (одно подчёркивание) — **защищённый**: «это внутренняя деталь, снаружи не трогайте». Python ничего не запрещает, это договорённость между программистами. Наследники такими атрибутами пользоваться могут;
- \`__name\` (два подчёркивания в начале, без двух в конце) — **приватный**: Python меняет такое имя, и снаружи по нему обратиться уже нельзя.

\`\`\`python
class Box:
    def __init__(self):
        self.size = 10
        self._color = "красный"
        self.__secret = 42


b = Box()
print(b.size)      # 10
print(b._color)    # красный — работает, но так делать не принято
# print(b.__secret)   # AttributeError: 'Box' object has no attribute '__secret'
\`\`\`

### Как работают два подчёркивания
Внутри класса имя \`self.__secret\` Python тихо переименовывает в \`self._Box__secret\` — добавляет подчёркивание и имя класса. Это называют **искажением имён** (name mangling). Поэтому снаружи по имени \`__secret\` атрибут не находится:

\`\`\`python
print(b._Box__secret)   # 42 — «взлом», так делать нельзя
\`\`\`

Как видите, полностью спрятать данные нельзя — защита от случайных ошибок, а не от злого умысла. Внутри методов класса имя \`self.__secret\` работает обычным образом.

Искажение имени учитывает класс, в котором имя написано. Поэтому наследник **не видит** приватные атрибуты родителя по короткому имени:

\`\`\`python
class Parent:
    def __init__(self):
        self.__code = 7
        self._level = 1


class Child(Parent):
    def show(self):
        return self._level        # защищённый — доступен
        # return self.__code      # AttributeError: ищется _Child__code


print(Child().show())   # 1
\`\`\`

Отсюда практическое правило: если атрибут нужен наследникам — одно подчёркивание; если это строго внутренняя деталь одного класса — два.

### Методы доступа: геттеры и сеттеры
Раз атрибут спрятан, внешнему коду дают методы. Метод, который возвращает значение, называют **геттером** (от get — получить), метод, который меняет значение с проверкой, — **сеттером** (от set — установить):

\`\`\`python
class BankAccount:
    def __init__(self, owner):
        self.owner = owner
        self.__balance = 0

    def get_balance(self):
        return self.__balance

    def deposit(self, amount):
        if amount <= 0:
            raise ValueError("Сумма должна быть положительной")
        self.__balance += amount

    def withdraw(self, amount):
        if amount > self.__balance:
            return False
        self.__balance -= amount
        return True


acc = BankAccount("Анна")
acc.deposit(500)
print(acc.withdraw(200))    # True
print(acc.withdraw(1000))   # False
print(acc.get_balance())    # 300
try:
    acc.deposit(-50)
except ValueError as e:
    print("Ошибка:", e)     # Ошибка: Сумма должна быть положительной
\`\`\`

Теперь баланс невозможно сделать отрицательным через обычный интерфейс класса. Все правила собраны в одном месте: если правила изменятся (например, появится комиссия), достаточно поправить метод \`withdraw()\`, а весь остальной код останется прежним.

Сеттер может сообщать о неверном значении по-разному: вернуть \`False\`, как \`withdraw()\`, или выбросить исключение через \`raise\`, как \`deposit()\`. Исключение лучше, когда неверный вызов — ошибка программиста; возврат \`False\` — когда отказ — обычная ситуация (на счёте просто не хватило денег).

### Проверка в конструкторе
Правила стоит проверять и при создании объекта. Удобно, когда конструктор сам вызывает сеттер — тогда проверка написана один раз:

\`\`\`python
class Thermometer:
    def __init__(self, temp):
        self.__temp = 0
        self.set_temp(temp)

    def set_temp(self, value):
        if value < -273:
            raise ValueError("Ниже абсолютного нуля")
        self.__temp = value

    def get_temp(self):
        return self.__temp


t = Thermometer(20)
t.set_temp(-5)
print(t.get_temp())   # -5
\`\`\`

В следующем уроке вы узнаете о свойствах \`property\` — они позволяют писать \`t.temp = -5\` вместо \`t.set_temp(-5)\`, сохраняя проверку.

### Инкапсуляция и наследование вместе
Защищённые атрибуты особенно полезны в наследовании: родитель хранит данные в \`self._items\`, а наследник, переопределяя метод, может с ними работать.

\`\`\`python
class Counter:
    def __init__(self):
        self._count = 0

    def increment(self):
        self._count += 1

    def get(self):
        return self._count


class LimitedCounter(Counter):
    def __init__(self, limit):
        super().__init__()
        self._limit = limit

    def increment(self):
        if self._count < self._limit:
            self._count += 1


c = LimitedCounter(2)
for i in range(5):
    c.increment()
print(c.get())   # 2
\`\`\`

### Типичные ошибки инкапсуляции
- Обращаться снаружи к \`obj.__x\` и удивляться \`AttributeError\` — двойное подчёркивание для того и нужно.
- Делать приватным (\`__x\`) атрибут, которым должны пользоваться наследники, — у них он «пропадёт». Используйте \`_x\`.
- Писать геттер и сеттер для каждого атрибута «на всякий случай». Если у атрибута нет правил, обычный публичный атрибут — нормальное решение.
- Проверять правила в сеттере, но забыть о конструкторе: неверное значение проскочит при создании объекта.

## Итоги
- \`class Child(Parent):\` — наследование: потомок получает все атрибуты и методы родителя и может добавлять свои.
- Python ищет имя в объекте, затем в его классе, затем у родителей; используется первое найденное.
- \`isinstance(obj, Parent)\` даёт \`True\` и для объектов наследников; \`issubclass(A, B)\` проверяет классы. Все классы — наследники \`object\`.
- Переопределение — метод с тем же именем в наследнике; родительская версия для таких объектов не вызывается. Метод родителя, вызывающий \`self.метод()\`, использует версию наследника.
- Свой \`__init__()\` в наследнике начинают с \`super().__init__(...)\`, чтобы родитель задал свои атрибуты.
- Инкапсуляция: данные прячут (\`_x\` — соглашение, \`__x\` — искажение имени) и меняют через методы с проверками.`,
    tasks: [
      {
        q: "Опишите класс Animal с конструктором, который сохраняет имя в атрибут name, и методом info(), который возвращает строку «Животное: ИМЯ». Создайте дочерний класс Dog(Animal) без своего конструктора, но с методом bark(), который возвращает строку «ИМЯ: Гав!». Создайте объект Dog с введённым именем и напечатайте результаты info() и bark().\n\nВходные данные:\nОдна строка — имя собаки.\n\nВыходные данные:\nДве строки: результат info() и результат bark().",
        lang: "python",
        starter: "class Animal:\n    def __init__(self, name):\n        self.name = name\n\n    def info(self):\n        return f\"Животное: {self.name}\"\n\n\n# опишите класс Dog(Animal)\n",
        solution: "class Animal:\n    def __init__(self, name):\n        self.name = name\n\n    def info(self):\n        return f\"Животное: {self.name}\"\n\n\nclass Dog(Animal):\n    def bark(self):\n        return f\"{self.name}: Гав!\"\n\n\ndog = Dog(input())\nprint(dog.info())\nprint(dog.bark())",
        method: "Dog указывает родителя в скобках и поэтому получает конструктор и метод info() от Animal. Свой метод bark() есть только у Dog. Внутри bark() атрибут self.name доступен, потому что его задал унаследованный __init__().",
        tests: [
          { input: "Шарик", expected: "Животное: Шарик\nШарик: Гав!" },
          { input: "Рекс", expected: "Животное: Рекс\nРекс: Гав!" },
          { input: "Бобик", expected: "Животное: Бобик\nБобик: Гав!" }
        ]
      },
      {
        q: "Опишите класс Animal с атрибутом name и методом speak(), который возвращает «ИМЯ издаёт звук». Создайте наследников Cat и Dog, которые переопределяют speak(): кошка возвращает «ИМЯ: Мяу!», собака — «ИМЯ: Гав!». Для каждого животного из ввода создайте объект нужного класса и напечатайте результат speak(). Если тип не «кошка» и не «собака», создайте объект Animal.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10).\nДалее n строк: тип животного и имя через пробел (например, «кошка Мурка»).\n\nВыходные данные:\nn строк — результат speak() для каждого животного в порядке ввода.",
        lang: "python",
        solution: "class Animal:\n    def __init__(self, name):\n        self.name = name\n\n    def speak(self):\n        return f\"{self.name} издаёт звук\"\n\n\nclass Cat(Animal):\n    def speak(self):\n        return f\"{self.name}: Мяу!\"\n\n\nclass Dog(Animal):\n    def speak(self):\n        return f\"{self.name}: Гав!\"\n\n\nn = int(input())\nfor i in range(n):\n    kind, name = input().split()\n    if kind == \"кошка\":\n        a = Cat(name)\n    elif kind == \"собака\":\n        a = Dog(name)\n    else:\n        a = Animal(name)\n    print(a.speak())",
        method: "Метод с тем же именем в дочернем классе переопределяет метод родителя: для объектов Cat и Dog Python находит speak() в их собственном классе. Объект Animal использует исходную версию.",
        tests: [
          { input: "3\nкошка Мурка\nсобака Рекс\nёж Колючка", expected: "Мурка: Мяу!\nРекс: Гав!\nКолючка издаёт звук" },
          { input: "1\nсобака Бим", expected: "Бим: Гав!" },
          { input: "2\nкошка Том\nкошка Васька", expected: "Том: Мяу!\nВаська: Мяу!" }
        ]
      },
      {
        q: "Опишите класс Transport с атрибутами класса title = \"Транспорт\" и wheels = 0 и методом describe(), который возвращает строку «НАЗВАНИЕ: колёс N». Создайте наследников Bicycle (title «Велосипед», wheels 2), Car (title «Автомобиль», wheels 4) и Truck (title «Грузовик», wheels 6), которые переопределяют только атрибуты класса, а метод describe() не трогают. По слову из ввода создайте нужный объект и напечатайте describe().\n\nВходные данные:\nОдна строка — слово bicycle, car, truck или любое другое слово.\n\nВыходные данные:\nОдна строка — результат describe(). Для неизвестного слова используйте объект Transport.",
        lang: "python",
        solution: "class Transport:\n    title = \"Транспорт\"\n    wheels = 0\n\n    def describe(self):\n        return f\"{self.title}: колёс {self.wheels}\"\n\n\nclass Bicycle(Transport):\n    title = \"Велосипед\"\n    wheels = 2\n\n\nclass Car(Transport):\n    title = \"Автомобиль\"\n    wheels = 4\n\n\nclass Truck(Transport):\n    title = \"Грузовик\"\n    wheels = 6\n\n\nkind = input()\nif kind == \"bicycle\":\n    t = Bicycle()\nelif kind == \"car\":\n    t = Car()\nelif kind == \"truck\":\n    t = Truck()\nelse:\n    t = Transport()\nprint(t.describe())",
        method: "Метод describe() написан один раз в Transport. Атрибуты self.title и self.wheels Python ищет сначала в классе объекта, поэтому для Car находит значения Car, а для Transport — исходные.",
        tests: [
          { input: "car", expected: "Автомобиль: колёс 4" },
          { input: "truck", expected: "Грузовик: колёс 6" },
          { input: "boat", expected: "Транспорт: колёс 0" }
        ]
      },
      {
        q: "Опишите класс Employee(name, salary) с методом total(), который возвращает зарплату. Создайте наследника Manager(name, salary, bonus): его конструктор вызывает super().__init__(name, salary) и сохраняет bonus, а метод total() переопределён и возвращает salary + bonus. Для каждого сотрудника напечатайте строку «ИМЯ: СУММА».\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10).\nДалее n строк: либо «employee ИМЯ ЗАРПЛАТА», либо «manager ИМЯ ЗАРПЛАТА БОНУС» (числа целые).\n\nВыходные данные:\nn строк вида «ИМЯ: СУММА» в порядке ввода.",
        lang: "python",
        solution: "class Employee:\n    def __init__(self, name, salary):\n        self.name = name\n        self.salary = salary\n\n    def total(self):\n        return self.salary\n\n\nclass Manager(Employee):\n    def __init__(self, name, salary, bonus):\n        super().__init__(name, salary)\n        self.bonus = bonus\n\n    def total(self):\n        return self.salary + self.bonus\n\n\nn = int(input())\nfor i in range(n):\n    parts = input().split()\n    if parts[0] == \"manager\":\n        e = Manager(parts[1], int(parts[2]), int(parts[3]))\n    else:\n        e = Employee(parts[1], int(parts[2]))\n    print(f\"{e.name}: {e.total()}\")",
        method: "Свой __init__() у Manager заменяет родительский, поэтому первой строкой вызываем super().__init__(name, salary) — родитель задаёт name и salary, а наследник добавляет bonus. Метод total() переопределён: для менеджера к зарплате прибавляется бонус.",
        tests: [
          { input: "3\nemployee Анна 50000\nmanager Борис 70000 15000\nemployee Вера 45000", expected: "Анна: 50000\nБорис: 85000\nВера: 45000" },
          { input: "1\nmanager Глеб 100000 0", expected: "Глеб: 100000" },
          { input: "2\nmanager Дина 80000 20000\nmanager Егор 60000 5000", expected: "Дина: 100000\nЕгор: 65000" }
        ]
      },
      {
        q: "Опишите цепочку классов: Shape с методом name(), который возвращает «фигура»; Rectangle(Shape) с конструктором (w, h), методом area() и переопределённым name() — «прямоугольник»; Square(Rectangle) с конструктором (side), который вызывает super().__init__(side, side), и переопределённым name() — «квадрат». Создайте квадрат со стороной из ввода и напечатайте его name(), area() и три проверки isinstance: является ли он Square, Rectangle и Shape. Затем создайте прямоугольник 1 на 1 и напечатайте, является ли он Square.\n\nВходные данные:\nОдна строка — целое число side (от 1 до 1000).\n\nВыходные данные:\nТри строки:\n1) результат name() и area() квадрата через пробел;\n2) три значения True/False через пробел: isinstance(sq, Square), isinstance(sq, Rectangle), isinstance(sq, Shape);\n3) True/False — isinstance(Rectangle(1, 1), Square).",
        lang: "python",
        solution: "class Shape:\n    def name(self):\n        return \"фигура\"\n\n\nclass Rectangle(Shape):\n    def __init__(self, w, h):\n        self.w = w\n        self.h = h\n\n    def area(self):\n        return self.w * self.h\n\n    def name(self):\n        return \"прямоугольник\"\n\n\nclass Square(Rectangle):\n    def __init__(self, side):\n        super().__init__(side, side)\n\n    def name(self):\n        return \"квадрат\"\n\n\nside = int(input())\nsq = Square(side)\nprint(sq.name(), sq.area())\nprint(isinstance(sq, Square), isinstance(sq, Rectangle), isinstance(sq, Shape))\nprint(isinstance(Rectangle(1, 1), Square))",
        method: "Square получает метод area() от Rectangle, а Rectangle — всё от Shape. isinstance() учитывает всю цепочку: квадрат является и прямоугольником, и фигурой. В обратную сторону это не работает: прямоугольник не является квадратом, даже если его стороны равны.",
        tests: [
          { input: "5", expected: "квадрат 25\nTrue True True\nFalse" },
          { input: "12", expected: "квадрат 144\nTrue True True\nFalse" },
          { input: "1", expected: "квадрат 1\nTrue True True\nFalse" }
        ]
      },
      {
        q: "Опишите класс BankAccount с приватным атрибутом __balance (начальное значение 0) и методами deposit(amount) — пополнить счёт, withdraw(amount) — снять деньги, если их хватает (вернуть True), иначе ничего не менять и вернуть False, и get_balance() — вернуть баланс. Выполните команды из ввода.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20).\nДалее n строк — команды: «deposit СУММА», «withdraw СУММА» или «balance» (суммы — целые положительные числа).\n\nВыходные данные:\nДля каждой команды withdraw напечатайте «OK» или «Недостаточно средств», для каждой команды balance — текущий баланс. Команда deposit ничего не печатает.",
        lang: "python",
        solution: "class BankAccount:\n    def __init__(self):\n        self.__balance = 0\n\n    def deposit(self, amount):\n        self.__balance += amount\n\n    def withdraw(self, amount):\n        if amount > self.__balance:\n            return False\n        self.__balance -= amount\n        return True\n\n    def get_balance(self):\n        return self.__balance\n\n\nacc = BankAccount()\nn = int(input())\nfor i in range(n):\n    parts = input().split()\n    if parts[0] == \"deposit\":\n        acc.deposit(int(parts[1]))\n    elif parts[0] == \"withdraw\":\n        if acc.withdraw(int(parts[1])):\n            print(\"OK\")\n        else:\n            print(\"Недостаточно средств\")\n    else:\n        print(acc.get_balance())",
        method: "Баланс хранится в атрибуте с двумя подчёркиваниями, поэтому снаружи к нему не обратиться по имени acc.__balance. Изменить его можно только методами, а метод withdraw() проверяет правило «нельзя уйти в минус». Возврат True/False позволяет основной программе решить, что напечатать.",
        tests: [
          { input: "5\ndeposit 500\nwithdraw 200\nbalance\nwithdraw 1000\nbalance", expected: "OK\n300\nНедостаточно средств\n300" },
          { input: "2\nwithdraw 1\nbalance", expected: "Недостаточно средств\n0" },
          { input: "4\ndeposit 100\ndeposit 50\nwithdraw 150\nbalance", expected: "OK\n0" }
        ]
      },
      {
        q: "Опишите класс Thermometer с приватным атрибутом __temp и методами set_temp(value) и get_temp(). Метод set_temp() выбрасывает ValueError, если значение меньше -273, иначе сохраняет его. Конструктор принимает начальную температуру и сохраняет её через set_temp(). Обработайте значения из ввода: первое передайте в конструктор, остальные — в set_temp(). После каждой попытки печатайте текущую температуру или «Ошибка», если значение не принято.\n\nВходные данные:\nПервая строка — целое число n (от 2 до 10).\nДалее n строк — целые числа: первое — начальная температура (не меньше -273), остальные — новые значения.\n\nВыходные данные:\nn строк: после создания объекта и после каждой попытки set_temp() — текущая температура, а при ошибке — слово «Ошибка».",
        lang: "python",
        solution: "class Thermometer:\n    def __init__(self, temp):\n        self.__temp = 0\n        self.set_temp(temp)\n\n    def set_temp(self, value):\n        if value < -273:\n            raise ValueError(\"Ниже абсолютного нуля\")\n        self.__temp = value\n\n    def get_temp(self):\n        return self.__temp\n\n\nn = int(input())\nt = Thermometer(int(input()))\nprint(t.get_temp())\nfor i in range(n - 1):\n    value = int(input())\n    try:\n        t.set_temp(value)\n        print(t.get_temp())\n    except ValueError:\n        print(\"Ошибка\")",
        method: "Вся проверка собрана в одном методе set_temp(), и конструктор тоже пользуется им — так неверное значение не проскочит и при создании объекта. Если сеттер выбросил исключение, присваивание не выполнилось, и старая температура сохранилась.",
        tests: [
          { input: "4\n20\n-5\n-300\n100", expected: "20\n-5\nОшибка\n100" },
          { input: "2\n-273\n-274", expected: "-273\nОшибка" },
          { input: "3\n0\n36\n-273", expected: "0\n36\n-273" }
        ]
      },
      {
        q: "Опишите класс Counter с защищённым атрибутом _count (начинается с 0) и методами increment() — увеличить на 1 — и get() — вернуть значение. Создайте наследника LimitedCounter(limit): его конструктор вызывает super().__init__() и сохраняет _limit, а переопределённый increment() увеличивает _count, только если он меньше предела. Вызовите increment() k раз у обоих счётчиков и напечатайте их значения.\n\nВходные данные:\nОдна строка — два целых числа: limit (от 0 до 100) и k (от 0 до 100) через пробел.\n\nВыходные данные:\nДве строки: значение обычного счётчика и значение ограниченного счётчика.",
        lang: "python",
        solution: "class Counter:\n    def __init__(self):\n        self._count = 0\n\n    def increment(self):\n        self._count += 1\n\n    def get(self):\n        return self._count\n\n\nclass LimitedCounter(Counter):\n    def __init__(self, limit):\n        super().__init__()\n        self._limit = limit\n\n    def increment(self):\n        if self._count < self._limit:\n            self._count += 1\n\n\nlimit, k = input().split()\nc1 = Counter()\nc2 = LimitedCounter(int(limit))\nfor i in range(int(k)):\n    c1.increment()\n    c2.increment()\nprint(c1.get())\nprint(c2.get())",
        method: "Атрибут с одним подчёркиванием — внутренняя деталь, но наследнику он доступен, поэтому LimitedCounter может проверять и менять self._count. Если бы атрибут назывался __count, Python исказил бы имя, и в наследнике self.__count искался бы как _LimitedCounter__count — была бы ошибка.",
        tests: [
          { input: "3 5", expected: "5\n3" },
          { input: "10 4", expected: "4\n4" },
          { input: "0 7", expected: "7\n0" }
        ]
      },
      {
        q: "Опишите класс Greeter с методами prefix(), который возвращает «Привет», и greet(name), который возвращает строку «ПРИВЕТСТВИЕ, ИМЯ!», используя self.prefix(). Создайте наследников FormalGreeter (prefix() возвращает «Здравствуйте») и FriendGreeter (prefix() возвращает «Хай»), которые переопределяют только prefix(). Для каждой строки ввода создайте нужный объект и напечатайте результат greet().\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10).\nДалее n строк: режим (formal, friend или любое другое слово) и имя через пробел.\n\nВыходные данные:\nn строк — приветствия в порядке ввода. Для неизвестного режима используйте Greeter.",
        lang: "python",
        solution: "class Greeter:\n    def prefix(self):\n        return \"Привет\"\n\n    def greet(self, name):\n        return f\"{self.prefix()}, {name}!\"\n\n\nclass FormalGreeter(Greeter):\n    def prefix(self):\n        return \"Здравствуйте\"\n\n\nclass FriendGreeter(Greeter):\n    def prefix(self):\n        return \"Хай\"\n\n\nn = int(input())\nfor i in range(n):\n    mode, name = input().split()\n    if mode == \"formal\":\n        g = FormalGreeter()\n    elif mode == \"friend\":\n        g = FriendGreeter()\n    else:\n        g = Greeter()\n    print(g.greet(name))",
        method: "Метод greet() написан только в родителе, но внутри него self.prefix() ищется начиная с класса объекта. Поэтому для FormalGreeter вызывается его версия prefix(). Наследникам достаточно переопределить одну маленькую деталь.",
        tests: [
          { input: "3\nformal Анна\nfriend Боб\nplain Вера", expected: "Здравствуйте, Анна!\nХай, Боб!\nПривет, Вера!" },
          { input: "1\nfriend Макс", expected: "Хай, Макс!" },
          { input: "2\nformal Ольга\nformal Пётр", expected: "Здравствуйте, Ольга!\nЗдравствуйте, Пётр!" }
        ]
      },
      {
        q: "Опишите класс Stack (стопка) с защищённым списком _items и методами push(item) — положить элемент наверх, pop() — снять и вернуть верхний элемент или вернуть строку «пусто», если стопка пуста, и size() — количество элементов. Создайте наследника LimitedStack(capacity): конструктор вызывает super().__init__() и сохраняет вместимость, а переопределённый push(item) добавляет элемент, только если стопка не заполнена, иначе печатает «Переполнение». Выполните команды над объектом LimitedStack.\n\nВходные данные:\nПервая строка — целое число capacity (от 1 до 10).\nВторая строка — целое число n (от 1 до 20).\nДалее n строк — команды: «push СЛОВО», «pop» или «size».\n\nВыходные данные:\nДля команды pop — снятый элемент или «пусто», для size — число элементов, для push при заполненной стопке — «Переполнение». Успешный push ничего не печатает.",
        lang: "python",
        solution: "class Stack:\n    def __init__(self):\n        self._items = []\n\n    def push(self, item):\n        self._items.append(item)\n\n    def pop(self):\n        if len(self._items) == 0:\n            return \"пусто\"\n        return self._items.pop()\n\n    def size(self):\n        return len(self._items)\n\n\nclass LimitedStack(Stack):\n    def __init__(self, capacity):\n        super().__init__()\n        self._capacity = capacity\n\n    def push(self, item):\n        if self.size() >= self._capacity:\n            print(\"Переполнение\")\n        else:\n            self._items.append(item)\n\n\ncapacity = int(input())\ns = LimitedStack(capacity)\nn = int(input())\nfor i in range(n):\n    parts = input().split()\n    if parts[0] == \"push\":\n        s.push(parts[1])\n    elif parts[0] == \"pop\":\n        print(s.pop())\n    else:\n        print(s.size())",
        method: "LimitedStack наследует pop() и size() без изменений и переопределяет только push(). Список хранится в защищённом атрибуте _items, поэтому наследник может добавлять в него элементы. Метод pop() списка снимает последний элемент — это и есть верх стопки.",
        tests: [
          { input: "2\n6\npush a\npush b\npush c\nsize\npop\npop", expected: "Переполнение\n2\nb\na" },
          { input: "1\n4\npop\npush x\npush y\nsize", expected: "пусто\nПереполнение\n1" },
          { input: "3\n5\npush кот\npush пёс\npop\npush ёж\nsize", expected: "пёс\n2" }
        ]
      }
    ],
    quiz: [
      { q: "Как указать, что класс Dog наследуется от класса Animal?", o: ["class Dog extends Animal:", "class Dog(Animal):", "class Dog: Animal", "class Animal(Dog):"], a: 1, e: "Родительский класс пишут в круглых скобках после имени дочернего: class Dog(Animal):." },
      { q: "Что выведет программа?\n\nclass A:\n    def hi(self):\n        return \"A\"\n\nclass B(A):\n    pass\n\nprint(B().hi())", o: ["Ошибка: у B нет метода hi", "None", "B", "A"], a: 3, e: "У B нет своего метода hi(), поэтому Python находит его в родителе A." },
      { q: "В каком порядке Python ищет метод при вызове obj.method() (одиночное наследование)?", o: ["Родитель, затем класс объекта", "Только в классе объекта", "Объект, класс объекта, затем родители вверх по цепочке", "Случайно"], a: 2, e: "Сначала атрибуты самого объекта, затем его класс, затем родители; берётся первое найденное." },
      { q: "class Lion(Animal): ...\nleo = Lion()\nЧему равно isinstance(leo, Animal)?", o: ["True", "False", "Ошибка", "None"], a: 0, e: "isinstance() учитывает наследование: лев является животным." },
      { q: "Что такое переопределение метода?", o: ["Удаление метода родителя", "Изменение кода родительского класса", "Вызов метода два раза", "Метод с тем же именем в дочернем классе, который заменяет версию родителя для объектов наследника"], a: 3, e: "Наследник объявляет метод с тем же именем, и для его объектов вызывается новая версия; родитель не меняется." },
      { q: "Что выведет программа?\n\nclass A:\n    def name(self):\n        return \"A\"\n    def show(self):\n        return \"Я \" + self.name()\n\nclass B(A):\n    def name(self):\n        return \"B\"\n\nprint(B().show())", o: ["Я A", "Я B", "Ошибка", "Я AB"], a: 1, e: "show() вызывает self.name(), а поиск начинается с класса объекта B, поэтому вызывается B.name()." },
      { q: "Наследник объявил свой __init__(self, name, age) и не вызвал super().__init__(...). Что произойдёт с атрибутами, которые задавал конструктор родителя?", o: ["Они не будут созданы, обращение к ним вызовет AttributeError", "Они создадутся автоматически", "Python выдаст ошибку при объявлении класса", "Они станут равны None"], a: 0, e: "Свой __init__() заменяет родительский; без super().__init__(...) родительский конструктор не выполняется." },
      { q: "Что означает одно подчёркивание в имени self._count?", o: ["Python запрещает доступ к атрибуту снаружи", "Атрибут становится атрибутом класса", "Это соглашение: внутренняя деталь класса, снаружи лучше не трогать", "Атрибут нельзя изменять"], a: 2, e: "Одно подчёркивание — только договорённость программистов, Python ничего не запрещает." },
      { q: "class Box:\n    def __init__(self):\n        self.__secret = 42\n\nЧто произойдёт при print(Box().__secret)?", o: ["Выведется 42", "Выведется None", "AttributeError", "SyntaxError"], a: 2, e: "Имя с двумя подчёркиваниями искажается в _Box__secret, поэтому по имени __secret снаружи атрибут не найти." },
      { q: "Зачем прятать атрибут balance и менять его только методами deposit() и withdraw()?", o: ["Чтобы программа работала быстрее", "Чтобы класс нельзя было наследовать", "Потому что атрибуты нельзя менять напрямую", "Чтобы проверять правила при каждом изменении и не допустить неверных данных"], a: 3, e: "В этом суть инкапсуляции: изменения идут через методы, которые проверяют правила, например запрет отрицательного баланса." }
    ]
  },
  {
    id: "pyj-16-5",
    body: `## О чём этот урок
В прошлом уроке вы научились наследовать классы, переопределять методы и прятать данные внутри объекта. Осталось четыре важные идеи ООП, без которых не обходится ни один реальный проект:

- **полиморфизм** — один и тот же вызов метода работает с объектами разных классов;
- **\`super()\`** — как из наследника вызвать метод родителя и дополнить его, а не переписывать заново;
- **множественное наследование** — класс с несколькими родителями;
- **свойства \`property\`** — атрибуты, за которыми скрываются методы с проверками.

## Полиморфизм
### Один интерфейс — разные реализации
Слово «полиморфизм» означает «много форм». В программировании это способность кода работать одинаково с объектами разных типов: мы вызываем метод с одним и тем же именем, а каждый объект выполняет его по-своему.

\`\`\`python
class Circle:
    def __init__(self, r):
        self.r = r

    def area(self):
        return 3.14 * self.r * self.r


class Rectangle:
    def __init__(self, w, h):
        self.w = w
        self.h = h

    def area(self):
        return self.w * self.h


shapes = [Circle(1), Rectangle(2, 3), Circle(2)]
for s in shapes:
    print(s.area())
# 3.14
# 6
# 12.56
\`\`\`

Цикл не знает и не проверяет, какая фигура перед ним. Он просто вызывает \`area()\`, а нужную версию метода Python находит сам. Если завтра появится класс \`Triangle\` со своим \`area()\`, цикл менять не придётся — достаточно добавить треугольник в список.

### Полиморфизм через наследование
Чаще всего общий интерфейс задают в родительском классе, а наследники его переопределяют. Родитель описывает, какие методы есть у «любого животного», наследники — как именно каждое из них это делает:

\`\`\`python
class Animal:
    def __init__(self, name):
        self.name = name

    def speak(self):
        return "..."

    def introduce(self):
        return f"{self.name} говорит: {self.speak()}"


class Cat(Animal):
    def speak(self):
        return "Мяу"


class Cow(Animal):
    def speak(self):
        return "Му"


zoo = [Cat("Мурка"), Cow("Зорька"), Animal("Кто-то")]
for a in zoo:
    print(a.introduce())
# Мурка говорит: Мяу
# Зорька говорит: Му
# Кто-то говорит: ...
\`\`\`

### Без полиморфизма
Сравните с кодом, который проверяет тип каждого объекта:

\`\`\`python
for a in zoo:
    if isinstance(a, Cat):
        print("Мяу")
    elif isinstance(a, Cow):
        print("Му")
    else:
        print("...")
\`\`\`

Каждый новый вид животного требует новой ветки \`elif\` — и так во всех местах программы, где нужен звук. С полиморфизмом знание «как говорит корова» живёт в одном месте — в классе \`Cow\`. Длинная цепочка проверок \`isinstance()\` — частый признак того, что нужен полиморфный метод.

### Утиная типизация
В Python для полиморфизма даже не нужен общий родитель. Достаточно, чтобы у объектов был метод с нужным именем. Этот принцип называют **утиной типизацией**: «если оно ходит как утка и крякает как утка, значит, это утка».

\`\`\`python
class Duck:
    def move(self):
        return "Утка плывёт"


class Robot:
    def move(self):
        return "Робот едет на колёсах"


for thing in [Duck(), Robot()]:
    print(thing.move())
# Утка плывёт
# Робот едет на колёсах
\`\`\`

Классы \`Duck\` и \`Robot\` никак не связаны, но цикл работает с обоими. Если же у объекта нужного метода нет, возникнет \`AttributeError\`.

### Полиморфизм встроенных функций
Вы пользуетесь полиморфизмом с самых первых уроков. Функция \`len()\` работает со строками, списками, словарями и множествами. Оператор \`+\` складывает числа, склеивает строки и объединяет списки:

\`\`\`python
print(len("кот"), len([1, 2]), len({"a": 1}))   # 3 2 1
print(2 + 3)           # 5
print("ab" + "cd")     # abcd
print([1] + [2, 3])    # [1, 2, 3]
\`\`\`

Одна операция — разное поведение в зависимости от типа данных.

## super()
### Зачем нужен super()
При переопределении метода часто не нужно выбрасывать работу родителя целиком — нужно её **дополнить**. В прошлом уроке вы уже вызывали \`super().__init__(...)\` в конструкторе. Теперь разберёмся, что это такое.

\`super()\` возвращает специальный объект-посредника, через который можно вызвать методы **родительского класса** для текущего объекта. Запись \`super().method(...)\` означает: «выполни версию \`method\` из родителя, а не мою». \`self\` при этом передаётся автоматически.

### super() в конструкторе
\`\`\`python
class Person:
    def __init__(self, name, age):
        self.name = name
        self.age = age


class Student(Person):
    def __init__(self, name, age, group):
        super().__init__(name, age)
        self.group = group


s = Student("Олег", 19, "ИВТ-1")
print(s.name, s.age, s.group)   # Олег 19 ИВТ-1
\`\`\`

Родитель задаёт \`name\` и \`age\`, наследник добавляет \`group\`. Если в \`Person.__init__()\` позже появится новая логика (проверка возраста, счётчик людей), \`Student\` получит её автоматически.

### super() в обычных методах
Так же вызывают любой метод родителя. Типичный шаблон — взять результат родителя и дополнить его:

\`\`\`python
class Person:
    def __init__(self, name):
        self.name = name

    def info(self):
        return f"Имя: {self.name}"


class Student(Person):
    def __init__(self, name, group):
        super().__init__(name)
        self.group = group

    def info(self):
        base = super().info()
        return f"{base}, группа: {self.group}"


print(Student("Олег", "ИВТ-1").info())   # Имя: Олег, группа: ИВТ-1
\`\`\`

Если в \`Student.info()\` написать \`self.info()\` вместо \`super().info()\`, метод вызовет сам себя, и программа упадёт с \`RecursionError\` — вспомните урок о рекурсии.

### Цепочка вызовов super()
В цепочке наследования каждый класс вызывает \`super()\`, и вызовы «поднимаются» вверх по одному уровню:

\`\`\`python
class A:
    def hello(self):
        return "A"


class B(A):
    def hello(self):
        return super().hello() + "B"


class C(B):
    def hello(self):
        return super().hello() + "C"


print(C().hello())   # ABC
\`\`\`

\`C.hello()\` вызывает \`B.hello()\`, тот — \`A.hello()\`. Результаты собираются в обратном порядке: \`"A"\` → \`"AB"\` → \`"ABC"\`.

### Почему super(), а не имя родителя
Метод родителя можно вызвать и по имени класса: \`Person.info(self)\`. Но тогда \`self\` нужно передавать вручную, а если родитель сменится, придётся искать и исправлять все такие места. \`super()\` сам находит нужный класс — и, как вы увидите дальше, правильно работает при множественном наследовании.

### Типичные ошибки с super()
- Забыть скобки: \`super.__init__(name)\` — ошибка; правильно \`super().__init__(name)\`.
- Передать \`self\`: \`super().__init__(self, name)\` — лишний аргумент, будет \`TypeError\`.
- Вызвать \`super().info()\`, но не вернуть результат: метод без \`return\` вернёт \`None\`.
- Вызвать метод, которого у родителя нет: \`super().fly()\` при отсутствии \`fly\` у родителя даст \`AttributeError\`.

## Множественное наследование — основы
### Несколько родителей
В Python класс может иметь сразу несколько родителей — они перечисляются в скобках через запятую. Наследник получает методы всех родителей:

\`\`\`python
class Flyer:
    def fly(self):
        return f"{self.name} летит"


class Swimmer:
    def swim(self):
        return f"{self.name} плывёт"


class Duck(Flyer, Swimmer):
    def __init__(self, name):
        self.name = name


d = Duck("Дональд")
print(d.fly())    # Дональд летит
print(d.swim())   # Дональд плывёт
print(isinstance(d, Flyer), isinstance(d, Swimmer))   # True True
\`\`\`

### Примеси (mixins)
Самое частое и безопасное применение множественного наследования — **примеси** (англ. mixin). Примесь — маленький класс, который добавляет одну способность и не предназначен для самостоятельного использования. Обычно у такого класса нет своего \`__init__()\`, а в имени есть слово \`Mixin\`:

\`\`\`python
class Animal:
    def __init__(self, name):
        self.name = name


class DescribeMixin:
    def describe(self):
        return f"Объект с именем {self.name}"


class Dog(Animal, DescribeMixin):
    pass


print(Dog("Рекс").describe())   # Объект с именем Рекс
\`\`\`

Основной родитель (\`Animal\`) пишут первым, примеси — после него.

### Порядок поиска методов (MRO)
Что, если у двух родителей есть методы с одинаковым именем? Python ищет методы в строго определённом порядке — он называется **MRO** (Method Resolution Order, порядок разрешения методов). В простых случаях правило такое: сначала сам класс, затем родители **слева направо** в том порядке, в каком они записаны в скобках, затем их родители, и в самом конце \`object\`.

\`\`\`python
class A:
    def who(self):
        return "A"


class B:
    def who(self):
        return "B"


class AB(A, B):
    pass


class BA(B, A):
    pass


print(AB().who())   # A
print(BA().who())   # B
\`\`\`

Порядок можно посмотреть методом класса \`mro()\` — он возвращает список классов в порядке поиска:

\`\`\`python
print(AB.mro())
# [<class '__main__.AB'>, <class '__main__.A'>, <class '__main__.B'>, <class 'object'>]
\`\`\`

### Ромбовидное наследование и super()
Если два родителя сами наследуются от общего класса, получается «ромб»: \`D\` наследует \`B\` и \`C\`, а они оба — \`A\`. Python строит MRO так, что каждый класс встречается в нём **один раз**, а общий предок — после всех своих потомков. \`super()\` идёт не просто «к родителю», а к **следующему классу в MRO** — поэтому при правильном использовании \`super()\` метод общего предка выполняется ровно один раз:

\`\`\`python
class A:
    def hello(self):
        return "A"


class B(A):
    def hello(self):
        return "B" + super().hello()


class C(A):
    def hello(self):
        return "C" + super().hello()


class D(B, C):
    def hello(self):
        return "D" + super().hello()


print(D().hello())   # DBCA
\`\`\`

MRO для \`D\`: \`D\`, \`B\`, \`C\`, \`A\`, \`object\`. Обратите внимание: \`super()\` внутри \`B\` для объекта \`D\` ведёт в \`C\`, а не в \`A\`. Это главное отличие \`super()\` от явного вызова \`A.hello(self)\`.

### Когда множественное наследование уместно
- Примеси с одной небольшой способностью — хорошая практика.
- Сложные иерархии, где несколько родителей хранят данные и у каждого свой \`__init__()\`, трудно понимать и сопровождать. В таких случаях обычно лучше композиция — хранить объекты в атрибутах.
- Если у родителей совпадают имена методов, обязательно проверьте порядок через \`mro()\` — не полагайтесь на догадки.

## Свойства property
### Проблема геттеров и сеттеров
В прошлом уроке вы прятали атрибут и давали методы \`get_temp()\` и \`set_temp()\`. Это работает, но выглядит громоздко: \`t.set_temp(t.get_temp() + 5)\` вместо простого \`t.temp += 5\`. А если класс уже используется в сотне мест через обычный атрибут \`t.temp\`, переделать все эти места на вызовы методов очень трудно.

**Свойство** (\`property\`) решает обе проблемы: снаружи оно выглядит как обычный атрибут, а при чтении и записи на самом деле вызываются методы.

### Декоратор @property — геттер
Свойство создают, поставив строку \`@property\` над методом. Запись \`@что-то\` над \`def\` называется **декоратором**: она меняет поведение функции, которая идёт следом. Сами декораторы подробно изучают в продвинутом курсе; здесь достаточно знать, что \`@property\` превращает метод в свойство:

\`\`\`python
class Circle:
    def __init__(self, r):
        self.r = r

    @property
    def diameter(self):
        return self.r * 2


c = Circle(5)
print(c.diameter)   # 10 — без скобок!
c.r = 7
print(c.diameter)   # 14 — всегда вычисляется заново
\`\`\`

Метод \`diameter\` вызывается при каждом чтении \`c.diameter\`, поэтому значение всегда соответствует текущему радиусу. Такие свойства называют **вычисляемыми**. Изменить их нельзя:

\`\`\`python
# c.diameter = 20   # AttributeError: property 'diameter' of 'Circle' object has no setter
\`\`\`

### Сеттер свойства
Чтобы свойство можно было менять, добавляют второй метод **с тем же именем** и декоратором \`@имя.setter\`. Он получает новое значение и обычно проверяет его:

\`\`\`python
class Person:
    def __init__(self, name, age):
        self.name = name
        self.age = age          # здесь уже работает сеттер!

    @property
    def age(self):
        return self._age

    @age.setter
    def age(self, value):
        if value < 0:
            raise ValueError("Возраст не может быть отрицательным")
        self._age = value


p = Person("Аня", 20)
p.age += 1
print(p.age)    # 21
try:
    p.age = -5
except ValueError as e:
    print(e)    # Возраст не может быть отрицательным
\`\`\`

Разберём, что здесь происходит:

- значение хранится в «защищённом» атрибуте \`self._age\`, а свойство называется \`age\`;
- чтение \`p.age\` вызывает первый метод (геттер);
- запись \`p.age = ...\` вызывает метод с \`@age.setter\`;
- в \`__init__()\` строка \`self.age = age\` тоже проходит через сеттер, поэтому \`Person("Аня", -3)\` сразу вызовет ошибку — проверка написана один раз.

### Главная ошибка: одно имя для свойства и данных
Нельзя хранить значение в атрибуте с тем же именем, что у свойства:

\`\`\`python
class Bad:
    @property
    def x(self):
        return self.x      # вызывает сам себя!
\`\`\`

Чтение \`self.x\` внутри геттера снова вызывает геттер, тот — снова себя, и так до \`RecursionError\`. Поэтому данные хранят под другим именем — обычно с подчёркиванием: свойство \`x\`, данные \`self._x\`.

### Свойства на основе других атрибутов
Свойство может хранить данные в одних единицах, а показывать в других. Например, температура хранится в градусах Цельсия, а свойство \`fahrenheit\` пересчитывает значения в обе стороны:

\`\`\`python
class Temperature:
    def __init__(self, celsius):
        self.celsius = celsius

    @property
    def fahrenheit(self):
        return self.celsius * 9 / 5 + 32

    @fahrenheit.setter
    def fahrenheit(self, value):
        self.celsius = (value - 32) * 5 / 9


t = Temperature(100)
print(t.fahrenheit)   # 212.0
t.fahrenheit = 32
print(t.celsius)      # 0.0
\`\`\`

### Свойства и наследование
Свойства наследуются, как обычные методы. Наследник может использовать свойство родителя, и проверка в сеттере сработает и для его объектов:

\`\`\`python
class Product:
    def __init__(self, price):
        self.price = price

    @property
    def price(self):
        return self._price

    @price.setter
    def price(self, value):
        if value < 0:
            raise ValueError("Цена не может быть отрицательной")
        self._price = value


class DiscountProduct(Product):
    def __init__(self, price, discount):
        super().__init__(price)
        self.discount = discount

    def final_price(self):
        return self.price - self.price * self.discount // 100


item = DiscountProduct(1000, 15)
print(item.final_price())   # 850
\`\`\`

### Когда использовать свойства
- Значение нужно проверять при каждом изменении — свойство с сеттером.
- Значение вычисляется из других атрибутов — свойство только с геттером.
- Атрибут должен быть доступен только для чтения — свойство без сеттера.
- Для простого атрибута без правил свойство не нужно: начинайте с обычного атрибута. Если правила появятся позже, атрибут можно превратить в свойство, и код снаружи не изменится — в этом главное преимущество \`property\`.

## Итоги
- Полиморфизм — один вызов, разные реализации: цикл вызывает \`obj.area()\`, не проверяя тип объекта. В Python работает утиная типизация — важно наличие метода, а не общий родитель.
- \`super().method(...)\` вызывает версию метода из следующего класса по MRO; \`self\` передаётся сам. Шаблон: \`base = super().info()\`, затем дополнить результат.
- Множественное наследование: \`class C(A, B):\`; методы ищутся по MRO — сначала класс, затем родители слева направо; порядок показывает \`C.mro()\`. Основное применение — примеси.
- \`@property\` делает из метода свойство-геттер, \`@имя.setter\` — сеттер с проверкой; данные хранят под другим именем, например \`self._age\`.`,
    tasks: [
      {
        q: "Опишите три класса фигур с одинаковым методом perimeter(): Square(a) — квадрат со стороной a, Rectangle(w, h) — прямоугольник, Triangle(a, b, c) — треугольник со сторонами a, b, c. Прочитайте фигуры, сложите их в список, затем в одном цикле для каждой фигуры напечатайте её периметр, не проверяя тип фигуры. В конце напечатайте сумму всех периметров.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10) — количество фигур.\nДалее n строк: слово «квадрат» и одно целое число, или слово «прямоугольник» и два целых числа, или слово «треугольник» и три целых числа (все числа от 1 до 1000), через пробел.\n\nВыходные данные:\nn строк — периметры фигур в порядке ввода, затем строка «Итого: S», где S — сумма периметров.",
        lang: "python",
        solution: "class Square:\n    def __init__(self, a):\n        self.a = a\n\n    def perimeter(self):\n        return 4 * self.a\n\n\nclass Rectangle:\n    def __init__(self, w, h):\n        self.w = w\n        self.h = h\n\n    def perimeter(self):\n        return 2 * (self.w + self.h)\n\n\nclass Triangle:\n    def __init__(self, a, b, c):\n        self.a = a\n        self.b = b\n        self.c = c\n\n    def perimeter(self):\n        return self.a + self.b + self.c\n\n\nn = int(input())\nshapes = []\nfor i in range(n):\n    parts = input().split()\n    kind = parts[0]\n    nums = []\n    for x in parts[1:]:\n        nums.append(int(x))\n    if kind == \"квадрат\":\n        shapes.append(Square(nums[0]))\n    elif kind == \"прямоугольник\":\n        shapes.append(Rectangle(nums[0], nums[1]))\n    else:\n        shapes.append(Triangle(nums[0], nums[1], nums[2]))\n\ntotal = 0\nfor shape in shapes:\n    p = shape.perimeter()\n    print(p)\n    total += p\nprint(f\"Итого: {total}\")",
        method: "Тип фигуры проверяется только один раз — при создании объекта. Дальше работает полиморфизм: цикл вызывает shape.perimeter(), и каждый объект считает периметр по своей формуле. Добавить новую фигуру можно, не трогая цикл: достаточно класса с методом perimeter().",
        tests: [
          { input: "3\nквадрат 5\nпрямоугольник 2 3\nтреугольник 3 4 5", expected: "20\n10\n12\nИтого: 42" },
          { input: "1\nквадрат 1", expected: "4\nИтого: 4" },
          { input: "2\nтреугольник 10 10 10\nпрямоугольник 100 50", expected: "30\n300\nИтого: 330" }
        ]
      },
      {
        q: "Опишите три класса уведомлений без общего родителя: Email, Sms и Push. У каждого есть метод send(text): Email возвращает «Письмо: ТЕКСТ», Sms — «SMS: ТЕКСТ» (если в тексте больше 20 символов, берутся только первые 20 и добавляются три точки «...»), Push — «Push: ТЕКСТ» с текстом в верхнем регистре. Прочитайте текст и список каналов, создайте объекты и отправьте текст через каждый канал одним и тем же вызовом send().\n\nВходные данные:\nВ первой строке — текст сообщения (строка от 1 до 100 символов).\nВо второй строке — названия каналов через пробел: email, sms или push (от 1 до 5 слов).\n\nВыходные данные:\nДля каждого канала в порядке ввода — одна строка с результатом send().",
        lang: "python",
        solution: "class Email:\n    def send(self, text):\n        return \"Письмо: \" + text\n\n\nclass Sms:\n    def send(self, text):\n        if len(text) > 20:\n            text = text[:20] + \"...\"\n        return \"SMS: \" + text\n\n\nclass Push:\n    def send(self, text):\n        return \"Push: \" + text.upper()\n\n\ntext = input()\nchannels = []\nfor name in input().split():\n    if name == \"email\":\n        channels.append(Email())\n    elif name == \"sms\":\n        channels.append(Sms())\n    else:\n        channels.append(Push())\n\nfor channel in channels:\n    print(channel.send(text))",
        method: "Это утиная типизация: классы никак не связаны наследованием, но у всех есть метод send(text) с одинаковыми параметрами. Циклу этого достаточно — он вызывает send() у любого объекта. Обрезка текста для SMS сделана срезом text[:20].",
        tests: [
          { input: "Скидка 50% на всё до пятницы\nemail sms push", expected: "Письмо: Скидка 50% на всё до пятницы\nSMS: Скидка 50% на всё до...\nPush: СКИДКА 50% НА ВСЁ ДО ПЯТНИЦЫ" },
          { input: "Привет\nsms", expected: "SMS: Привет" },
          { input: "Встреча в 10:00\npush email push", expected: "Push: ВСТРЕЧА В 10:00\nПисьмо: Встреча в 10:00\nPush: ВСТРЕЧА В 10:00" }
        ]
      },
      {
        q: "Опишите класс Person(name, age) с методом info(), который возвращает «ИМЯ, ВОЗРАСТ лет». Опишите наследника Student(name, age, group): его конструктор вызывает super().__init__(name, age) и сохраняет группу, а метод info() дополняет результат родителя: «ИМЯ, ВОЗРАСТ лет, группа ГРУППА» (используйте super().info()). Создайте объекты обоих классов и напечатайте их info().\n\nВходные данные:\nВ первой строке — имя (строка).\nВо второй строке — возраст (целое число от 1 до 120).\nВ третьей строке — название группы (строка без пробелов).\n\nВыходные данные:\nДве строки: info() объекта Person и info() объекта Student с этими же данными.",
        lang: "python",
        starter: "class Person:\n    def __init__(self, name, age):\n        self.name = name\n        self.age = age\n\n    def info(self):\n        return f\"{self.name}, {self.age} лет\"\n\n\n# опишите класс Student(Person)\n",
        solution: "class Person:\n    def __init__(self, name, age):\n        self.name = name\n        self.age = age\n\n    def info(self):\n        return f\"{self.name}, {self.age} лет\"\n\n\nclass Student(Person):\n    def __init__(self, name, age, group):\n        super().__init__(name, age)\n        self.group = group\n\n    def info(self):\n        return super().info() + f\", группа {self.group}\"\n\n\nname = input()\nage = int(input())\ngroup = input()\nprint(Person(name, age).info())\nprint(Student(name, age, group).info())",
        method: "super().__init__(name, age) поручает родителю создать атрибуты name и age, а наследник добавляет только group. В info() наследник не повторяет формат родителя, а берёт его результат через super().info() и дописывает своё — если формат Person изменится, Student подхватит изменения автоматически.",
        tests: [
          { input: "Анна\n19\nИВТ-21", expected: "Анна, 19 лет\nАнна, 19 лет, группа ИВТ-21" },
          { input: "Борис\n22\nМАТ-3", expected: "Борис, 22 лет\nБорис, 22 лет, группа МАТ-3" },
          { input: "Вера\n18\nФИЗ-1", expected: "Вера, 18 лет\nВера, 18 лет, группа ФИЗ-1" }
        ]
      },
      {
        q: "Опишите класс Product(name, price) с методом final_price(), который возвращает цену, и методом label(), который возвращает «НАЗВАНИЕ: ЦЕНА» с ценой из self.final_price(). Опишите наследника SaleProduct(name, price, discount): конструктор вызывает super().__init__(name, price) и сохраняет скидку в процентах, а final_price() берёт цену родителя через super().final_price() и уменьшает её на скидку (целочисленно: цена * (100 - скидка) // 100). Для каждого товара напечатайте label(), а в конце — общую стоимость всех товаров.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10).\nДалее n строк: название (одно слово), цена (целое число от 1 до 100000) и скидка в процентах (целое число от 0 до 99) через пробел. Если скидка равна 0, создаётся обычный Product, иначе — SaleProduct.\n\nВыходные данные:\nn строк — результаты label() в порядке ввода, затем строка «Всего: S».",
        lang: "python",
        solution: "class Product:\n    def __init__(self, name, price):\n        self.name = name\n        self.price = price\n\n    def final_price(self):\n        return self.price\n\n    def label(self):\n        return f\"{self.name}: {self.final_price()}\"\n\n\nclass SaleProduct(Product):\n    def __init__(self, name, price, discount):\n        super().__init__(name, price)\n        self.discount = discount\n\n    def final_price(self):\n        return super().final_price() * (100 - self.discount) // 100\n\n\nn = int(input())\ntotal = 0\nfor i in range(n):\n    name, price, discount = input().split()\n    price = int(price)\n    discount = int(discount)\n    if discount == 0:\n        item = Product(name, price)\n    else:\n        item = SaleProduct(name, price, discount)\n    print(item.label())\n    total += item.final_price()\nprint(f\"Всего: {total}\")",
        method: "label() описан только в Product, но вызывает self.final_price(), поэтому для объекта SaleProduct сработает переопределённая версия — это полиморфизм. Сама скидочная версия не пересчитывает цену с нуля, а получает её у родителя через super().final_price().",
        tests: [
          { input: "3\nчайник 2000 0\nмиксер 5000 20\nтостер 3333 15", expected: "чайник: 2000\nмиксер: 4000\nтостер: 2833\nВсего: 8833" },
          { input: "1\nлампа 999 0", expected: "лампа: 999\nВсего: 999" },
          { input: "2\nстол 10000 50\nстул 1500 10", expected: "стол: 5000\nстул: 1350\nВсего: 6350" }
        ]
      },
      {
        q: "Опишите три класса, каждый следующий наследуется от предыдущего: Message(text) — метод render() возвращает текст; Tagged(Message) — render() добавляет перед результатом родителя метку «[ТЕГ] »; Loud(Tagged) — render() переводит результат родителя в верхний регистр и добавляет в конец «!». Конструкторы наследников вызывают super().__init__(...), методы render() — super().render(). Напечатайте render() трёх объектов с одними и теми же данными.\n\nВходные данные:\nВ первой строке — текст сообщения (строка).\nВо второй строке — тег (одно слово).\n\nВыходные данные:\nТри строки: render() объектов Message, Tagged и Loud.",
        lang: "python",
        solution: "class Message:\n    def __init__(self, text):\n        self.text = text\n\n    def render(self):\n        return self.text\n\n\nclass Tagged(Message):\n    def __init__(self, text, tag):\n        super().__init__(text)\n        self.tag = tag\n\n    def render(self):\n        return \"[\" + self.tag + \"] \" + super().render()\n\n\nclass Loud(Tagged):\n    def render(self):\n        return super().render().upper() + \"!\"\n\n\ntext = input()\ntag = input()\nprint(Message(text).render())\nprint(Tagged(text, tag).render())\nprint(Loud(text, tag).render())",
        method: "Вызовы super() образуют цепочку: Loud.render() вызывает Tagged.render(), тот — Message.render(). Каждый уровень добавляет своё к результату предыдущего. Loud не описывает конструктор: он наследует конструктор Tagged, поэтому принимает text и tag.",
        tests: [
          { input: "сервер запущен\ninfo", expected: "сервер запущен\n[info] сервер запущен\n[INFO] СЕРВЕР ЗАПУЩЕН!" },
          { input: "диск заполнен\nwarn", expected: "диск заполнен\n[warn] диск заполнен\n[WARN] ДИСК ЗАПОЛНЕН!" },
          { input: "ok\nlog", expected: "ok\n[log] ok\n[LOG] OK!" }
        ]
      },
      {
        q: "Опишите класс Animal(name) и два класса-примеси: Swimmer с методом swim(), который возвращает «ИМЯ плавает», и Flyer с методом fly(), который возвращает «ИМЯ летает». Создайте классы Duck(Animal, Swimmer, Flyer), Penguin(Animal, Swimmer) и Eagle(Animal, Flyer). Для каждого животного из ввода создайте объект и напечатайте всё, что оно умеет: сначала swim() (если объект — Swimmer), затем fly() (если объект — Flyer). Проверку делайте функцией isinstance().\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10).\nДалее n строк: вид («утка», «пингвин» или «орёл») и имя (одно слово) через пробел.\n\nВыходные данные:\nДля каждого животного в порядке ввода — его умения, каждое на отдельной строке.",
        lang: "python",
        solution: "class Animal:\n    def __init__(self, name):\n        self.name = name\n\n\nclass Swimmer:\n    def swim(self):\n        return f\"{self.name} плавает\"\n\n\nclass Flyer:\n    def fly(self):\n        return f\"{self.name} летает\"\n\n\nclass Duck(Animal, Swimmer, Flyer):\n    pass\n\n\nclass Penguin(Animal, Swimmer):\n    pass\n\n\nclass Eagle(Animal, Flyer):\n    pass\n\n\nn = int(input())\nfor i in range(n):\n    kind, name = input().split()\n    if kind == \"утка\":\n        a = Duck(name)\n    elif kind == \"пингвин\":\n        a = Penguin(name)\n    else:\n        a = Eagle(name)\n    if isinstance(a, Swimmer):\n        print(a.swim())\n    if isinstance(a, Flyer):\n        print(a.fly())",
        method: "Примеси Swimmer и Flyer не имеют конструктора и добавляют только по одному методу; атрибут name создаёт конструктор Animal. Класс собирается из нужных частей, как из кубиков. isinstance() учитывает всех родителей, поэтому объект Duck одновременно и Swimmer, и Flyer.",
        tests: [
          { input: "3\nутка Дональд\nпингвин Пинг\nорёл Гоша", expected: "Дональд плавает\nДональд летает\nПинг плавает\nГоша летает" },
          { input: "1\nпингвин Лоло", expected: "Лоло плавает" },
          { input: "2\nорёл Кеша\nутка Кря", expected: "Кеша летает\nКря плавает\nКря летает" }
        ]
      },
      {
        q: "Ромбовидное наследование: класс Base имеет метод path(), который возвращает список [\"Base\"]. Классы Left(Base) и Right(Base) переопределяют path(): берут список из super().path() и добавляют в конец своё имя. Класс Bottom(Left, Right) делает то же самое. Создайте объект класса, имя которого введено, и напечатайте его path() через « -> ». Обратите внимание: у Bottom вызов super() в Left ведёт в Right, а не сразу в Base.\n\nВходные данные:\nОдна строка — имя класса: Base, Left, Right или Bottom.\n\nВыходные данные:\nОдна строка — элементы списка path() через « -> ».",
        lang: "python",
        solution: "class Base:\n    def path(self):\n        return [\"Base\"]\n\n\nclass Left(Base):\n    def path(self):\n        result = super().path()\n        result.append(\"Left\")\n        return result\n\n\nclass Right(Base):\n    def path(self):\n        result = super().path()\n        result.append(\"Right\")\n        return result\n\n\nclass Bottom(Left, Right):\n    def path(self):\n        result = super().path()\n        result.append(\"Bottom\")\n        return result\n\n\nname = input()\nif name == \"Base\":\n    obj = Base()\nelif name == \"Left\":\n    obj = Left()\nelif name == \"Right\":\n    obj = Right()\nelse:\n    obj = Bottom()\nprint(\" -> \".join(obj.path()))",
        method: "super() вызывает следующий класс не «родителя», а по порядку MRO объекта. Для Bottom этот порядок: Bottom, Left, Right, Base, object. Поэтому Left.path() через super() попадает в Right.path(), и Base вызывается ровно один раз: Base -> Right -> Left -> Bottom. Для объекта Left порядок другой (Left, Base), и там super() ведёт прямо в Base.",
        tests: [
          { input: "Bottom", expected: "Base -> Right -> Left -> Bottom" },
          { input: "Left", expected: "Base -> Left" },
          { input: "Right", expected: "Base -> Right" }
        ]
      },
      {
        q: "Опишите класс Rectangle(width, height) со свойствами (через @property) area — площадь и perimeter — периметр. Свойства вычисляются заново при каждом чтении. Создайте прямоугольник, напечатайте площадь и периметр, затем измените ширину на новое значение и снова напечатайте площадь и периметр.\n\nВходные данные:\nВ первой строке — ширина и высота (целые числа от 1 до 1000) через пробел.\nВо второй строке — новая ширина (целое число от 1 до 1000).\n\nВыходные данные:\nДве строки в формате «Площадь: S, периметр: P» — до и после изменения ширины.",
        lang: "python",
        solution: "class Rectangle:\n    def __init__(self, width, height):\n        self.width = width\n        self.height = height\n\n    @property\n    def area(self):\n        return self.width * self.height\n\n    @property\n    def perimeter(self):\n        return 2 * (self.width + self.height)\n\n\nw, h = input().split()\nr = Rectangle(int(w), int(h))\nprint(f\"Площадь: {r.area}, периметр: {r.perimeter}\")\nr.width = int(input())\nprint(f\"Площадь: {r.area}, периметр: {r.perimeter}\")",
        method: "Свойство читается без скобок, как атрибут, но на самом деле вызывает метод. Поэтому площадь не нужно хранить и не нужно обновлять вручную: после изменения width следующее чтение r.area сразу даст новое значение.",
        tests: [
          { input: "3 4\n10", expected: "Площадь: 12, периметр: 14\nПлощадь: 40, периметр: 28" },
          { input: "1 1\n1", expected: "Площадь: 1, периметр: 4\nПлощадь: 1, периметр: 4" },
          { input: "7 2\n5", expected: "Площадь: 14, периметр: 18\nПлощадь: 10, периметр: 14" }
        ]
      },
      {
        q: "Опишите класс Person(name, age), у которого age — свойство с сеттером. Значение хранится в атрибуте _age. Сеттер выбрасывает ValueError, если возраст меньше 0 или больше 150, иначе сохраняет его; конструктор тоже присваивает через свойство (self.age = age). Создайте человека с возрастом 0, затем попробуйте по очереди установить каждый введённый возраст. После каждой попытки напечатайте «ИМЯ: ВОЗРАСТ» или «Ошибка: недопустимый возраст» (при ошибке возраст не меняется).\n\nВходные данные:\nВ первой строке — имя (строка).\nВо второй строке — целые числа через пробел (от -1000 до 1000, от 1 до 10 чисел) — возрасты, которые нужно установить.\n\nВыходные данные:\nПо одной строке на каждую попытку в порядке ввода.",
        lang: "python",
        solution: "class Person:\n    def __init__(self, name, age):\n        self.name = name\n        self.age = age\n\n    @property\n    def age(self):\n        return self._age\n\n    @age.setter\n    def age(self, value):\n        if value < 0 or value > 150:\n            raise ValueError(\"недопустимый возраст\")\n        self._age = value\n\n\np = Person(input(), 0)\nfor x in input().split():\n    try:\n        p.age = int(x)\n        print(f\"{p.name}: {p.age}\")\n    except ValueError:\n        print(\"Ошибка: недопустимый возраст\")",
        method: "Запись p.age = ... вызывает сеттер, а чтение p.age — геттер. Данные лежат в self._age: если бы геттер возвращал self.age, он вызывал бы сам себя бесконечно. Конструктор тоже пишет self.age = age, поэтому проверка срабатывает и при создании объекта. Исключение из сеттера ловится обычным try/except.",
        tests: [
          { input: "Анна\n25 -3 30 200", expected: "Анна: 25\nОшибка: недопустимый возраст\nАнна: 30\nОшибка: недопустимый возраст" },
          { input: "Борис\n150", expected: "Борис: 150" },
          { input: "Вера\n151 -1 0 77", expected: "Ошибка: недопустимый возраст\nОшибка: недопустимый возраст\nВера: 0\nВера: 77" }
        ]
      },
      {
        q: "Опишите класс Account(owner) с балансом в атрибуте _balance (начинается с 0), свойством balance только для чтения (без сеттера), методом deposit(amount) и методом withdraw(amount), который снимает деньги и возвращает True, если на счёте хватает средств, иначе ничего не меняет и возвращает False. Опишите наследника CreditAccount(owner, limit): конструктор вызывает super().__init__(owner), а withdraw() разрешает уходить в минус, но не ниже -limit. Выполните операции и напечатайте итоговый баланс через свойство balance.\n\nВходные данные:\nВ первой строке — тип счёта: слово «обычный» или слово «кредитный» и целое число limit (от 1 до 100000) через пробел.\nВо второй строке — целое число n (от 1 до 10).\nДалее n строк: знак «+» (пополнить) или «-» (снять) и сумма (целое число от 1 до 100000) через пробел.\n\nВыходные данные:\nДля каждой операции «-» — строка «OK» или «Отказ» (для «+» ничего не выводится). Последняя строка — «Баланс: B».",
        lang: "python",
        solution: "class Account:\n    def __init__(self, owner):\n        self.owner = owner\n        self._balance = 0\n\n    @property\n    def balance(self):\n        return self._balance\n\n    def deposit(self, amount):\n        self._balance += amount\n\n    def withdraw(self, amount):\n        if amount > self._balance:\n            return False\n        self._balance -= amount\n        return True\n\n\nclass CreditAccount(Account):\n    def __init__(self, owner, limit):\n        super().__init__(owner)\n        self.limit = limit\n\n    def withdraw(self, amount):\n        if self._balance - amount < -self.limit:\n            return False\n        self._balance -= amount\n        return True\n\n\nkind = input().split()\nif kind[0] == \"обычный\":\n    acc = Account(\"клиент\")\nelse:\n    acc = CreditAccount(\"клиент\", int(kind[1]))\n\nn = int(input())\nfor i in range(n):\n    sign, amount = input().split()\n    amount = int(amount)\n    if sign == \"+\":\n        acc.deposit(amount)\n    elif acc.withdraw(amount):\n        print(\"OK\")\n    else:\n        print(\"Отказ\")\nprint(f\"Баланс: {acc.balance}\")",
        method: "Здесь собраны все идеи урока. Свойство balance без сеттера защищает баланс от прямой записи (acc.balance = 100 вызовет AttributeError). CreditAccount переопределяет только withdraw(), а остальное наследует; его конструктор дополняет родительский через super(). Основной цикл работает со счётом любого типа одинаково — это полиморфизм.",
        tests: [
          { input: "обычный\n4\n+ 500\n- 200\n- 400\n+ 100", expected: "OK\nОтказ\nБаланс: 400" },
          { input: "кредитный 1000\n3\n- 700\n- 300\n- 1", expected: "OK\nOK\nОтказ\nБаланс: -1000" },
          { input: "кредитный 50\n2\n+ 10\n- 60", expected: "OK\nБаланс: -50" }
        ]
      }
    ],
    quiz: [
      { q: "Что такое полиморфизм?", o: ["Возможность наследоваться от нескольких классов", "Одинаковый вызов метода работает с объектами разных классов, и каждый объект выполняет его по-своему", "Запрет на изменение атрибутов", "Создание нескольких объектов одного класса"], a: 1, e: "Полиморфизм — «много форм»: код вызывает obj.area(), а нужную реализацию выбирает класс объекта." },
      { q: "Что такое утиная типизация в Python?", o: ["Проверка типа через type() перед каждым вызовом", "Объекты должны наследоваться от общего класса", "Важно не происхождение объекта, а наличие у него нужного метода", "Особый вид множественного наследования"], a: 2, e: "«Если крякает как утка — это утка»: если у объекта есть нужный метод, его можно использовать, общий родитель не нужен." },
      { q: "Что выведет программа?\n\nclass A:\n    def hi(self):\n        return \"A\"\n\nclass B(A):\n    def hi(self):\n        return super().hi() + \"B\"\n\nprint(B().hi())", o: ["B", "A", "AB", "BA"], a: 2, e: "super().hi() возвращает «A», к нему добавляется «B»." },
      { q: "Как правильно вызвать конструктор родителя в __init__() наследника?", o: ["super().__init__(name)", "super.__init__(self, name)", "self.super().__init__(name)", "__init__(super, name)"], a: 0, e: "super() вызывается со скобками, а self передаётся автоматически." },
      { q: "Почему лучше писать super().__init__(...), а не Parent.__init__(self, ...)?", o: ["super() работает быстрее в 10 раз", "Без super() нельзя наследоваться", "super() не зависит от имени родителя и правильно работает при множественном наследовании", "Parent.__init__ вызывает ошибку SyntaxError"], a: 2, e: "При переименовании родителя код с super() менять не нужно, а в ромбовидном наследовании super() вызывает каждый класс ровно один раз." },
      { q: "class C(A, B): pass\nУ A и B есть метод go(). Чью версию вызовет C().go()?", o: ["B", "A", "Обе по очереди", "Будет ошибка из-за конфликта"], a: 1, e: "Родители просматриваются слева направо, поэтому сначала находится A.go()." },
      { q: "Что показывает C.mro()?", o: ["Список методов класса", "Список объектов класса", "Количество родителей", "Порядок классов, в котором Python ищет атрибуты и методы"], a: 3, e: "MRO (Method Resolution Order) — порядок поиска: сам класс, затем родители по правилам Python, в конце object." },
      { q: "Что такое класс-примесь (mixin)?", o: ["Небольшой класс, который добавляет другим классам отдельную возможность через множественное наследование", "Класс без методов", "Класс, от которого нельзя создавать наследников", "Класс, который объединяет два объекта в один"], a: 0, e: "Примесь даёт одну функцию, например метод swim(); её подмешивают к основному родителю: class Duck(Animal, Swimmer)." },
      { q: "class Circle:\n    def __init__(self, r):\n        self.r = r\n    @property\n    def area(self):\n        return 3 * self.r * self.r\n\nКак получить площадь круга c = Circle(2)?", o: ["c.area()", "c.area", "Circle.area(c, 2)", "c.get_area()"], a: 1, e: "Свойство читается без скобок, как обычный атрибут: c.area даёт 12." },
      { q: "Почему в этом коде возникает бесконечная рекурсия (RecursionError)?\n\n@property\ndef age(self):\n    return self.age", o: ["Свойство нельзя называть age", "Не хватает сеттера", "Чтение self.age снова вызывает этот же геттер; данные нужно хранить под другим именем, например self._age", "Декоратор нужно писать после def"], a: 2, e: "Имя свойства и имя атрибута с данными должны различаться, обычно данные хранят в self._age." }
    ]
  }
]);
