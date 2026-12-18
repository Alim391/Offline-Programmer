// ООП в Python: дополнительные концепции ООП, dataclasses, Enum.
addLessons("oop", [
  {
    id: "oop-61",
    body: `## Зачем нужны «дополнительные» концепции
Вы уже знаете основные инструменты ООП: классы, инкапсуляцию, наследование, полиморфизм, абстрактные классы и специальные методы. Но знать инструменты — ещё не значит уметь строить из них хорошие программы. Можно написать код, где всё сделано через классы, и при этом его будет страшно менять: одно исправление ломает три других места, классы знают друг о друге слишком много, а один «главный» класс на 2000 строк делает всё подряд.

В этом уроке собраны идеи, которые отвечают на вопрос «как связывать объекты между собой и как раскладывать обязанности по классам». Первая группа — виды связей между объектами: **ассоциация**, **агрегация**, **композиция**, а также приём **делегирования** и **внедрение зависимостей**. Вторая группа — критерии качества: **связанность (coupling)** и **связность (cohesion)**. Третья — принципы проектирования: **SOLID**, **DRY**, **KISS**, **YAGNI**, **закон Деметры** и **Tell Don't Ask**.

> Принципы — это не законы природы, а сжатый опыт. Применяйте их, когда они делают код проще, а не ради галочки.

## Ассоциация
**Ассоциация** — самая общая связь «объект A как-то пользуется объектом B». Объекты существуют независимо, ни один не «владеет» другим. Связь может быть постоянной (ссылка хранится в атрибуте) или временной (объект передан в метод как аргумент).

\`\`\`python
class Teacher:
    def __init__(self, name):
        self.name = name

    def grade(self, student, mark):
        # временная связь: student пришёл аргументом
        print(f"{self.name} ставит {student.name} оценку {mark}")


class Student:
    def __init__(self, name):
        self.name = name


t = Teacher("Ирина")
s = Student("Петя")
t.grade(s, 5)   # Ирина ставит Петя оценку 5
\`\`\`

Учитель и студент живут сами по себе: удаление одного никак не влияет на другого. Это и есть ассоциация. Агрегация и композиция — её более строгие частные случаи, где появляется отношение «целое — часть».

## Агрегация
**Агрегация** — отношение «целое содержит части», но части могут существовать отдельно от целого и даже принадлежать нескольким целым одновременно. Целое получает уже готовые объекты снаружи и лишь хранит ссылки на них.

\`\`\`python
class Player:
    def __init__(self, name):
        self.name = name


class Team:
    def __init__(self, title):
        self.title = title
        self.players = []          # ссылки на чужие объекты

    def add(self, player):
        self.players.append(player)


anna = Player("Анна")
red = Team("Красные")
blue = Team("Синие")
red.add(anna)
blue.add(anna)                     # один игрок в двух командах
del red                            # команда исчезла...
print(anna.name)                   # Анна — игрок продолжает жить
\`\`\`

Признаки агрегации: части создаются **вне** целого, передаются в него (через конструктор или метод), и время их жизни не зависит от целого.

## Композиция
**Композиция** — строгая форма «целое — часть»: целое само создаёт свои части и управляет их жизнью. Части не имеют смысла без целого и никому больше не отдаются. Когда целое перестаёт существовать, исчезают и части (если на них не осталось других ссылок).

\`\`\`python
class Engine:
    def __init__(self, power):
        self.power = power

    def start(self):
        return f"двигатель {self.power} л.с. запущен"


class Car:
    def __init__(self, model, power):
        self.model = model
        self.engine = Engine(power)    # часть создаётся внутри целого

    def start(self):
        return f"{self.model}: {self.engine.start()}"


car = Car("Лада", 106)
print(car.start())   # Лада: двигатель 106 л.с. запущен
\`\`\`

### Композиция вместо наследования
Известный совет звучит так: **предпочитайте композицию наследованию**. Наследование задаёт отношение «является» (is-a): \`Dog\` является \`Animal\`. Композиция задаёт отношение «имеет» (has-a): \`Car\` имеет \`Engine\`. Типичная ошибка — наследоваться ради того, чтобы «получить нужные методы».

\`\`\`python
# Плохо: стек «является» списком и получает лишние методы
class BadStack(list):
    def push(self, x):
        self.append(x)

s = BadStack()
s.push(1); s.push(2)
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
st.push(1); st.push(2)
print(st.pop(), len(st))   # 2 1
\`\`\`

Композиция гибче: часть можно заменить другой реализацией (например, хранить данные в \`deque\`), не меняя внешний интерфейс, и класс не тащит за собой чужие методы.

## Делегирование
**Делегирование** — объект передаёт (делегирует) выполнение работы другому объекту, которым он владеет или на который ссылается. Выше \`Car.start()\` уже делегировал запуск двигателю. Это естественное продолжение композиции.

В Python делегирование можно сделать «автоматическим» с помощью \`__getattr__\`, который вы знаете из уроков про специальные методы: он вызывается, только если атрибут не найден обычным способом.

\`\`\`python
class LoggedList:
    def __init__(self):
        self._data = []
        self.log = []

    def append(self, x):           # перехватываем один метод
        self.log.append(f"append {x}")
        self._data.append(x)

    def __getattr__(self, name):   # всё остальное — списку
        return getattr(self._data, name)


lst = LoggedList()
lst.append(3)
lst.append(1)
lst.sort()                 # sort делегирован списку
print(lst.index(3))        # 1
print(lst.log)             # ['append 3', 'append 1']
\`\`\`

> Автоматическое делегирование удобно, но скрывает интерфейс. Если методов немного, лучше написать делегирующие методы явно.

## Dependency Injection (внедрение зависимостей)
**Зависимость** — это объект, который нужен классу для работы: база данных, отправщик писем, часы, генератор случайных чисел. Если класс сам создаёт свою зависимость внутри, его невозможно проверить без настоящей базы или почты и нельзя подменить реализацию.

\`\`\`python
class EmailSender:
    def send(self, to, text):
        print(f"[SMTP] {to}: {text}")


class BadRegistration:
    def __init__(self):
        self.sender = EmailSender()    # жёстко зашито

    def register(self, email):
        self.sender.send(email, "Добро пожаловать!")
\`\`\`

**Внедрение зависимостей (DI)** — зависимость передаётся классу снаружи, чаще всего через конструктор. Класс знает только, что у объекта есть метод \`send\`, — это duck typing.

\`\`\`python
class Registration:
    def __init__(self, sender):        # зависимость внедряется
        self.sender = sender

    def register(self, email):
        self.sender.send(email, "Добро пожаловать!")


class FakeSender:                      # подделка для тестов
    def __init__(self):
        self.sent = []

    def send(self, to, text):
        self.sent.append(to)


fake = FakeSender()
reg = Registration(fake)
reg.register("a@b.ru")
print(fake.sent)                       # ['a@b.ru']

Registration(EmailSender()).register("c@d.ru")   # [SMTP] c@d.ru: Добро пожаловать!
\`\`\`

Способы внедрения: через конструктор (самый частый и явный), через параметр метода (\`report.render(formatter)\`), через атрибут после создания. Можно дать значение по умолчанию: \`def __init__(self, sender=None): self.sender = sender or EmailSender()\`.

## Coupling — связанность
**Связанность (coupling)** — насколько сильно один модуль или класс зависит от внутреннего устройства другого. Чем она **ниже**, тем лучше: изменения в одном классе не расползаются по программе.

Признаки сильной связанности:
- класс напрямую лезет в атрибуты другого класса (\`order.customer._address.city\`);
- класс создаёт конкретные объекты-зависимости внутри себя;
- один класс знает, в каком порядке надо вызывать методы другого;
- изменение формата данных в одном месте требует правок в десяти других.

\`\`\`python
# Сильная связанность: отчёт знает, как устроен склад
class Report:
    def total(self, store):
        return sum(item[1] * item[2] for item in store._rows)

# Слабая: склад сам отвечает за свои данные
class Store:
    def __init__(self):
        self._rows = []

    def add(self, name, qty, price):
        self._rows.append((name, qty, price))

    def total_value(self):
        return sum(q * p for _, q, p in self._rows)

class Report2:
    def total(self, store):
        return store.total_value()

s = Store()
s.add("ручка", 10, 15)
print(Report2().total(s))   # 150
\`\`\`

Теперь склад может хранить данные хоть в словаре — \`Report2\` этого не заметит. Снижают связанность инкапсуляция, внедрение зависимостей, абстрактные интерфейсы и закон Деметры.

## Cohesion — связность
**Связность (cohesion)** — насколько обязанности внутри одного класса связаны общей целью. Чем она **выше**, тем лучше. Высокая связность: класс \`Thermometer\` хранит температуру и умеет её конвертировать. Низкая связность: класс \`Utils\` с методами «отправить письмо», «посчитать НДС» и «нарисовать график».

Хорошее правило-проверка: опишите класс одним предложением без слова «и». «Корзина хранит товары и считает их сумму» — нормально, это одна цель. «Корзина хранит товары, и шлёт письма, и пишет в файл логов» — сигнал, что класс пора разделить.

> Цель хорошего дизайна: **низкая связанность (low coupling) и высокая связность (high cohesion)**.

## SOLID
**SOLID** — пять принципов объектно-ориентированного проектирования, названных по первым буквам.

### S — Single Responsibility Principle
**Принцип единственной ответственности**: у класса должна быть одна причина для изменения. Если класс и считает зарплату, и сохраняет её в файл, и форматирует отчёт, то изменение формата отчёта заставит трогать код расчёта.

\`\`\`python
class Salary:
    def __init__(self, base, bonus):
        self.base, self.bonus = base, bonus

    def total(self):
        return self.base + self.bonus


class SalaryPrinter:                     # отдельная ответственность
    def render(self, salary):
        return f"Итого: {salary.total()} руб."


print(SalaryPrinter().render(Salary(50000, 7000)))   # Итого: 57000 руб.
\`\`\`

### O — Open/Closed Principle
**Принцип открытости/закрытости**: классы открыты для расширения, но закрыты для изменения. Новое поведение добавляется новым кодом (новым классом), а не правкой старого \`if ... elif\` в десяти местах.

\`\`\`python
class Discount:
    def apply(self, price):
        return price

class Percent(Discount):
    def __init__(self, p):
        self.p = p
    def apply(self, price):
        return price * (100 - self.p) // 100

class Fixed(Discount):
    def __init__(self, amount):
        self.amount = amount
    def apply(self, price):
        return max(0, price - self.amount)

def checkout(price, discount):          # не меняется при новых скидках
    return discount.apply(price)

print(checkout(1000, Percent(10)))      # 900
print(checkout(1000, Fixed(300)))       # 700
\`\`\`

### L — Liskov Substitution Principle
**Принцип подстановки Барбары Лисков**: объект наследника должен корректно работать везде, где ожидается объект базового класса. Наследник не должен ослаблять обещания родителя: бросать исключения там, где родитель работал, или менять смысл метода.

Классический пример нарушения — \`Square(Rectangle)\`: если у прямоугольника можно независимо менять ширину и высоту, то квадрат этого «обещания» выполнить не может. Код, который делает \`r.width = 5; r.height = 2\` и ждёт площадь 10, сломается на квадрате. Другой пример — \`Penguin(Bird)\` с методом \`fly()\`, который бросает \`NotImplementedError\`. Решение — пересмотреть иерархию: например, \`Bird\` без \`fly()\` и отдельный \`FlyingBird\`.

### I — Interface Segregation Principle
**Принцип разделения интерфейсов**: лучше несколько маленьких специализированных интерфейсов, чем один огромный. Класс не должен быть вынужден реализовывать методы, которые ему не нужны.

\`\`\`python
from abc import ABC, abstractmethod

class Printer(ABC):
    @abstractmethod
    def print_doc(self, doc): ...

class Scanner(ABC):
    @abstractmethod
    def scan(self): ...

class SimplePrinter(Printer):            # не обязан уметь сканировать
    def print_doc(self, doc):
        return f"печать: {doc}"

class MFU(Printer, Scanner):             # многофункциональное устройство
    def print_doc(self, doc):
        return f"МФУ печать: {doc}"
    def scan(self):
        return "скан готов"

print(SimplePrinter().print_doc("отчёт"))   # печать: отчёт
print(MFU().scan())                         # скан готов
\`\`\`

### D — Dependency Inversion Principle
**Принцип инверсии зависимостей**: модули верхнего уровня (бизнес-логика) не должны зависеть от модулей нижнего уровня (база, файлы, сеть). Оба должны зависеть от абстракций. На практике это значит: бизнес-класс принимает «что-то с методом \`save\`» (абстракцию), а конкретное хранилище внедряется снаружи. Именно поэтому DIP и Dependency Injection часто идут рядом: DIP — принцип, DI — способ его реализовать.

\`\`\`python
class Storage(ABC):
    @abstractmethod
    def save(self, key, value): ...

class MemoryStorage(Storage):
    def __init__(self):
        self.data = {}
    def save(self, key, value):
        self.data[key] = value

class Notes:                              # зависит от абстракции Storage
    def __init__(self, storage: Storage):
        self.storage = storage
    def add(self, title, text):
        self.storage.save(title, text)

mem = MemoryStorage()
Notes(mem).add("план", "выучить SOLID")
print(mem.data)                          # {'план': 'выучить SOLID'}
\`\`\`

## DRY — Don't Repeat Yourself
**«Не повторяйся»**: каждое знание о системе должно иметь одно авторитетное место в коде. Если формула НДС скопирована в пять функций, то при её изменении вы обязательно забудете поправить одну из копий.

\`\`\`python
# Повтор
def price_book(p):  return round(p * 1.2, 2)
def price_pen(p):   return round(p * 1.2, 2)

# DRY
VAT = 1.2
def with_vat(p):
    return round(p * VAT, 2)

print(with_vat(100))   # 120.0
\`\`\`

Важно: DRY — про повторение **знания**, а не просто похожих строк. Два куска кода могут выглядеть одинаково случайно и меняться по разным причинам — тогда объединять их не нужно.

## KISS — Keep It Simple, Stupid
**«Делай проще»**: из двух решений, которые одинаково хорошо решают задачу, выбирайте более простое. Не стройте иерархию из пяти абстрактных классов и фабрики фабрик там, где хватит одной функции.

\`\`\`python
# Переусложнено
class EvenCheckerFactory:
    def create(self):
        return EvenChecker()
class EvenChecker:
    def check(self, n):
        return n % 2 == 0
print(EvenCheckerFactory().create().check(4))   # True

# KISS
def is_even(n):
    return n % 2 == 0
print(is_even(4))                               # True
\`\`\`

## YAGNI — You Aren't Gonna Need It
**«Вам это не понадобится»**: не пишите код «на будущее», пока в нём нет реальной потребности. Поддержка пяти форматов экспорта, когда нужен один, настройки, которые никто не меняет, параметры «на всякий случай» — всё это нужно тестировать, документировать и поддерживать, а пользы нет. Когда потребность действительно появится, вы будете знать о ней больше и сделаете лучше.

YAGNI не означает «пиши как попало». Код должен быть чистым и легко расширяемым (здесь помогают SOLID и слабая связанность) — просто само расширение откладывается до момента, когда оно понадобится.

## Law of Demeter — закон Деметры
**Закон Деметры** («принцип наименьшего знания»): метод объекта должен обращаться только к «ближайшим друзьям»:
- к самому объекту (\`self\`) и его атрибутам;
- к параметрам метода;
- к объектам, которые метод сам создал.

Неформально: «не разговаривай с незнакомцами» и «используй одну точку». Цепочка \`order.customer.wallet.balance\` означает, что код знает устройство трёх чужих классов.

\`\`\`python
class Wallet:
    def __init__(self, money):
        self.money = money

class Customer:
    def __init__(self, money):
        self.wallet = Wallet(money)

    def pay(self, amount):                 # клиент сам работает с кошельком
        if self.wallet.money < amount:
            return False
        self.wallet.money -= amount
        return True

c = Customer(500)
# Нарушение: продавец лезет в чужой кошелёк
# c.wallet.money -= 200
print(c.pay(200), c.wallet.money)           # True 300
\`\`\`

Закон Деметры не запрещает цепочки методов строк или «текучие» интерфейсы вроде \`text.strip().lower()\` — там каждый вызов возвращает новый объект того же простого типа, а не раскрывает чужую структуру.

## Tell Don't Ask
**«Говори, а не спрашивай»**: вместо того чтобы спрашивать у объекта данные, принимать решение снаружи и записывать результат обратно, **скажите** объекту, что сделать, — пусть решение принимает тот, у кого данные.

\`\`\`python
# Ask: решение принимается снаружи
class Lamp:
    def __init__(self):
        self.on = False

lamp = Lamp()
if not lamp.on:
    lamp.on = True

# Tell: объект сам знает, как переключиться
class Lamp2:
    def __init__(self):
        self._on = False

    def toggle(self):
        self._on = not self._on
        return "вкл" if self._on else "выкл"

l2 = Lamp2()
print(l2.toggle(), l2.toggle())   # вкл выкл
\`\`\`

Tell Don't Ask и закон Деметры работают вместе: в примере с кошельком мы **сказали** клиенту «заплати», а не спрашивали у него кошелёк, чтобы проверить баланс самим. Логика оказалась там же, где и данные, — это повышает связность и снижает связанность.

## Типичные ошибки
- Наследование ради переиспользования методов там, где подходит композиция.
- Создание зависимостей внутри класса (\`self.db = PostgresDB()\`), из-за чего класс невозможно протестировать.
- «Божественный объект», который делает всё: низкая связность и нарушение SRP.
- Слепое следование DRY: объединение похожих, но по смыслу разных кусков кода в одну функцию с десятком флагов.
- Абстракции «на вырост», которые нарушают KISS и YAGNI.
- Длинные цепочки \`a.b.c.d\` — признак нарушения закона Деметры.

## Практические советы
- При проектировании класса спросите: «что он **имеет**, а чем он **является**?» Это подскажет выбор между композицией и наследованием.
- Передавайте зависимости через конструктор — так их видно и легко подменить в тестах.
- Если метод в основном работает с данными другого объекта, вероятно, он должен жить в том объекте (Tell Don't Ask).
- Принципы иногда спорят друг с другом (DRY против KISS). Выбирайте то, что делает код понятнее для следующего читателя.
`,
    tasks: [
      {"q": "Композиция. Создайте класс «Engine(power)» с методами «start()» (возвращает «двигатель <power> л.с. запущен») и «stop()» (возвращает «двигатель остановлен»). Создайте класс «Car(model, power)», который САМ создаёт свой двигатель в «__init__» и делегирует ему работу: «Car.start()» возвращает «<model>: <результат engine.start()>», «Car.stop()» — «<model>: <результат engine.stop()>».\n\nВвод: число n, затем n строк «модель мощность». Для каждой машины напечатайте результат «start()», затем «stop()».\n\nПример ввода:\n1\nЛада 106\nВывод:\nЛада: двигатель 106 л.с. запущен\nЛада: двигатель остановлен", "lang": "python", "starter": "class Engine:\n    pass\n\n\nclass Car:\n    pass\n", "solution": "class Engine:\n    def __init__(self, power):\n        self.power = power\n\n    def start(self):\n        return f\"двигатель {self.power} л.с. запущен\"\n\n    def stop(self):\n        return \"двигатель остановлен\"\n\n\nclass Car:\n    def __init__(self, model, power):\n        self.model = model\n        self.engine = Engine(power)\n\n    def start(self):\n        return f\"{self.model}: {self.engine.start()}\"\n\n    def stop(self):\n        return f\"{self.model}: {self.engine.stop()}\"\n\n\nn = int(input())\nfor _ in range(n):\n    model, power = input().split()\n    car = Car(model, int(power))\n    print(car.start())\n    print(car.stop())", "method": "Это композиция: «Car» создаёт «Engine» внутри конструктора и полностью управляет его жизнью — снаружи двигатель никто не передаёт. Методы машины делегируют работу двигателю и лишь добавляют к результату название модели.", "tests": [{"input": "1\nЛада 106", "expected": "Лада: двигатель 106 л.с. запущен\nЛада: двигатель остановлен"}, {"input": "2\nВолга 150\nОка 33", "expected": "Волга: двигатель 150 л.с. запущен\nВолга: двигатель остановлен\nОка: двигатель 33 л.с. запущен\nОка: двигатель остановлен"}, {"input": "3\nA 1\nB 2\nC 300", "expected": "A: двигатель 1 л.с. запущен\nA: двигатель остановлен\nB: двигатель 2 л.с. запущен\nB: двигатель остановлен\nC: двигатель 300 л.с. запущен\nC: двигатель остановлен"}]},
      {"q": "Агрегация. Создайте классы «Player(name)» и «Team(title)» со списком игроков и методом «add(player)». Игроки создаются вне команд и могут состоять в нескольких командах сразу: если игрок с таким именем уже есть, в команду добавляется ТОТ ЖЕ объект (храните игроков в словаре по имени).\n\nВвод: число n, затем n строк «команда игрок». Команды выводите в порядке первого появления в формате «<команда>: <игрок1>, <игрок2>» (игроки в порядке добавления). В последней строке напечатайте «Игроков: <число разных объектов Player>».\n\nПример ввода:\n3\nКрасные Анна\nСиние Анна\nКрасные Борис\nВывод:\nКрасные: Анна, Борис\nСиние: Анна\nИгроков: 2", "lang": "python", "solution": "class Player:\n    def __init__(self, name):\n        self.name = name\n\n\nclass Team:\n    def __init__(self, title):\n        self.title = title\n        self.players = []\n\n    def add(self, player):\n        self.players.append(player)\n\n\nplayers = {}\nteams = {}\nn = int(input())\nfor _ in range(n):\n    team_name, player_name = input().split()\n    if player_name not in players:\n        players[player_name] = Player(player_name)\n    if team_name not in teams:\n        teams[team_name] = Team(team_name)\n    teams[team_name].add(players[player_name])\n\nfor team in teams.values():\n    print(f\"{team.title}: {', '.join(p.name for p in team.players)}\")\nprint(f\"Игроков: {len(players)}\")", "method": "Команда не создаёт игроков — она получает готовые объекты и хранит ссылки на них. Один и тот же объект «Player» может лежать в списках нескольких команд, и его жизнь не зависит от команды. Словари сохраняют порядок вставки, поэтому команды выводятся в порядке первого появления.", "tests": [{"input": "3\nКрасные Анна\nСиние Анна\nКрасные Борис", "expected": "Красные: Анна, Борис\nСиние: Анна\nИгроков: 2"}, {"input": "1\nА Ян", "expected": "А: Ян\nИгроков: 1"}, {"input": "5\nX Петя\nY Петя\nZ Петя\nX Оля\nY Ира", "expected": "X: Петя, Оля\nY: Петя, Ира\nZ: Петя\nИгроков: 3"}]},
      {"q": "Композиция вместо наследования. Создайте класс «Stack», который НЕ наследует «list», а хранит список во внутреннем атрибуте «_items». Методы: «push(x)», «pop()» (возвращает верхний элемент или None, если стек пуст), «peek()» (верхний элемент без удаления или None), «__len__».\n\nВвод: команды по одной в строке до строки «end»: «push X», «pop», «peek», «size». Для «pop» и «peek» печатайте элемент или «пусто», для «size» — длину стека.\n\nПример ввода:\npush 5\npush 7\npop\nsize\nend\nВывод:\n7\n1", "lang": "python", "solution": "class Stack:\n    def __init__(self):\n        self._items = []\n\n    def push(self, x):\n        self._items.append(x)\n\n    def pop(self):\n        if not self._items:\n            return None\n        return self._items.pop()\n\n    def peek(self):\n        if not self._items:\n            return None\n        return self._items[-1]\n\n    def __len__(self):\n        return len(self._items)\n\n\nst = Stack()\nwhile True:\n    line = input()\n    if line == \"end\":\n        break\n    parts = line.split()\n    cmd = parts[0]\n    if cmd == \"push\":\n        st.push(parts[1])\n    elif cmd in (\"pop\", \"peek\"):\n        x = st.pop() if cmd == \"pop\" else st.peek()\n        print(\"пусто\" if x is None else x)\n    elif cmd == \"size\":\n        print(len(st))", "method": "Стек «имеет» список, а не «является» списком. Наружу открыты только операции стека, поэтому нельзя случайно вызвать «insert» в середину. Если позже захочется заменить список на «deque», внешний интерфейс не изменится.", "tests": [{"input": "push 5\npush 7\npop\nsize\nend", "expected": "7\n1"}, {"input": "pop\npeek\nsize\nend", "expected": "пусто\nпусто\n0"}, {"input": "push a\npush b\npeek\npop\npop\npop\npush c\nsize\nend", "expected": "b\nb\na\nпусто\n1"}]},
      {"q": "Автоматическое делегирование. Создайте класс «LoggedList», который хранит обычный список «_data» и список строк «log». Метод «append(x)» добавляет элемент и записывает в журнал «append <x>». Все остальные методы списка («sort», «reverse», «count», «index», «pop» …) должны работать через «__getattr__», который делегирует их внутреннему списку.\n\nВвод: строка целых чисел через пробел (каждое добавьте через «append»), затем строка с командой «sort» или «reverse», затем число x. Напечатайте: список «_data» после команды, затем «count(x)», затем количество записей в журнале.\n\nПример ввода:\n3 1 3\nsort\n3\nВывод:\n[1, 3, 3]\n2\n3", "lang": "python", "solution": "class LoggedList:\n    def __init__(self):\n        self._data = []\n        self.log = []\n\n    def append(self, x):\n        self.log.append(f\"append {x}\")\n        self._data.append(x)\n\n    def __getattr__(self, name):\n        return getattr(self._data, name)\n\n\nlst = LoggedList()\nfor v in input().split():\n    lst.append(int(v))\ncmd = input()\ngetattr(lst, cmd)()\nx = int(input())\nprint(lst._data)\nprint(lst.count(x))\nprint(len(lst.log))", "method": "«__getattr__» вызывается только тогда, когда атрибут не найден обычным способом. «append» определён в классе — он перехватывается и логируется, а «sort», «reverse» и «count» не найдены и потому передаются внутреннему списку. Вызов «getattr(lst, cmd)()» получает метод по имени из строки.", "tests": [{"input": "3 1 3\nsort\n3", "expected": "[1, 3, 3]\n2\n3"}, {"input": "5 4 2\nreverse\n7", "expected": "[2, 4, 5]\n0\n3"}, {"input": "9\nsort\n9", "expected": "[9]\n1\n1"}]},
      {"q": "Dependency Injection. Класс «Notifier» получает отправщика через конструктор и в методе «notify(to, text)» вызывает «sender.send(to, text)». Отправщики:\n- «SmsSender» — печатает «SMS -> <to>: <text>»;\n- «EmailSender» — печатает «EMAIL -> <to>: <text>»;\n- «FakeSender» — ничего не печатает, а сохраняет адресатов в список «sent».\n\nВвод: первая строка — тип отправщика (sms, email или fake), вторая — число n, далее n строк «адресат текст» (текст может содержать пробелы). Отправьте все сообщения. Если отправщик fake, в конце напечатайте «Фейк: <адресаты через запятую>».\n\nПример ввода:\nsms\n1\nanna Привет\nВывод:\nSMS -> anna: Привет", "lang": "python", "solution": "class SmsSender:\n    def send(self, to, text):\n        print(f\"SMS -> {to}: {text}\")\n\n\nclass EmailSender:\n    def send(self, to, text):\n        print(f\"EMAIL -> {to}: {text}\")\n\n\nclass FakeSender:\n    def __init__(self):\n        self.sent = []\n\n    def send(self, to, text):\n        self.sent.append(to)\n\n\nclass Notifier:\n    def __init__(self, sender):\n        self.sender = sender\n\n    def notify(self, to, text):\n        self.sender.send(to, text)\n\n\nsenders = {\"sms\": SmsSender, \"email\": EmailSender, \"fake\": FakeSender}\nkind = input()\nsender = senders[kind]()\nnotifier = Notifier(sender)\nn = int(input())\nfor _ in range(n):\n    to, text = input().split(\" \", 1)\n    notifier.notify(to, text)\nif kind == \"fake\":\n    print(f\"Фейк: {', '.join(sender.sent)}\")", "method": "«Notifier» не знает, какой отправщик ему достался, — ему важно лишь наличие метода «send» (duck typing). Конкретный объект создаётся снаружи и внедряется через конструктор, поэтому в тестах легко подставить «FakeSender» и проверить, кому ушли сообщения, без реальной отправки.", "tests": [{"input": "sms\n1\nanna Привет", "expected": "SMS -> anna: Привет"}, {"input": "email\n2\nboss@x.ru Отчёт готов\nhr@x.ru Отпуск с понедельника", "expected": "EMAIL -> boss@x.ru: Отчёт готов\nEMAIL -> hr@x.ru: Отпуск с понедельника"}, {"input": "fake\n3\na Раз\nb Два\nc Три", "expected": "Фейк: a, b, c"}]},
      {"q": "Внедрение «часов». Класс «Greeter» получает в конструкторе объект-часы с методом «hour()» и в методе «greet(name)» возвращает приветствие по времени суток:\n- 5–11 → «Доброе утро, <name>!»;\n- 12–17 → «Добрый день, <name>!»;\n- 18–22 → «Добрый вечер, <name>!»;\n- иначе → «Доброй ночи, <name>!».\nНастоящие часы брали бы время из системы, а для проверки напишите класс «FixedClock(h)», который всегда возвращает заданный час.\n\nВвод: имя, затем строка часов через пробел. Для каждого часа создайте «Greeter(FixedClock(h))» и напечатайте приветствие.\n\nПример ввода:\nАня\n8 13\nВывод:\nДоброе утро, Аня!\nДобрый день, Аня!", "lang": "python", "solution": "class FixedClock:\n    def __init__(self, h):\n        self.h = h\n\n    def hour(self):\n        return self.h\n\n\nclass Greeter:\n    def __init__(self, clock):\n        self.clock = clock\n\n    def greet(self, name):\n        h = self.clock.hour()\n        if 5 <= h <= 11:\n            part = \"Доброе утро\"\n        elif 12 <= h <= 17:\n            part = \"Добрый день\"\n        elif 18 <= h <= 22:\n            part = \"Добрый вечер\"\n        else:\n            part = \"Доброй ночи\"\n        return f\"{part}, {name}!\"\n\n\nname = input()\nfor h in map(int, input().split()):\n    print(Greeter(FixedClock(h)).greet(name))", "method": "Если бы «Greeter» сам вызывал системное время, проверить ветку «ночь» можно было бы только ночью. Внедрение зависимости позволяет подставить «FixedClock» с любым часом. Это тот же принцип инверсии зависимостей: логика зависит от абстракции «что-то с методом hour()».", "tests": [{"input": "Аня\n8 13", "expected": "Доброе утро, Аня!\nДобрый день, Аня!"}, {"input": "Олег\n0 4 5 11 12 17 18 22 23", "expected": "Доброй ночи, Олег!\nДоброй ночи, Олег!\nДоброе утро, Олег!\nДоброе утро, Олег!\nДобрый день, Олег!\nДобрый день, Олег!\nДобрый вечер, Олег!\nДобрый вечер, Олег!\nДоброй ночи, Олег!"}, {"input": "Мир\n20", "expected": "Добрый вечер, Мир!"}]},
      {"q": "Принцип открытости/закрытости. Создайте базовый класс «Discount» с методом «apply(price)» и наследников:\n- «NoDiscount» — цена без изменений;\n- «Percent(p)» — цена * (100 - p) // 100;\n- «Fixed(amount)» — цена минус amount, но не меньше 0;\n- «BuyMore(threshold, p)» — если цена ≥ threshold, скидка p процентов (целочисленно, как в Percent), иначе без изменений.\nФункция «checkout(price, discount)» не должна содержать if по типам скидок. Создание скидки по строке сделайте через словарь «имя → класс».\n\nВвод: цена (целое), затем n, затем n строк описаний скидок: «none», «percent 10», «fixed 300», «buymore 1000 15». Для каждой напечатайте итоговую цену.\n\nПример ввода:\n1000\n2\npercent 10\nfixed 300\nВывод:\n900\n700", "lang": "python", "solution": "class Discount:\n    def apply(self, price):\n        return price\n\n\nclass NoDiscount(Discount):\n    pass\n\n\nclass Percent(Discount):\n    def __init__(self, p):\n        self.p = p\n\n    def apply(self, price):\n        return price * (100 - self.p) // 100\n\n\nclass Fixed(Discount):\n    def __init__(self, amount):\n        self.amount = amount\n\n    def apply(self, price):\n        return max(0, price - self.amount)\n\n\nclass BuyMore(Discount):\n    def __init__(self, threshold, p):\n        self.threshold = threshold\n        self.p = p\n\n    def apply(self, price):\n        if price >= self.threshold:\n            return price * (100 - self.p) // 100\n        return price\n\n\nKINDS = {\"none\": NoDiscount, \"percent\": Percent, \"fixed\": Fixed, \"buymore\": BuyMore}\n\n\ndef checkout(price, discount):\n    return discount.apply(price)\n\n\nprice = int(input())\nn = int(input())\nfor _ in range(n):\n    name, *args = input().split()\n    discount = KINDS[name](*map(int, args))\n    print(checkout(price, discount))", "method": "Каждая скидка — отдельный класс со своим «apply». Чтобы добавить новый вид, достаточно написать новый класс и одну строку в словаре; «checkout» при этом не меняется — код открыт для расширения и закрыт для изменения. Распаковка «name, *args» и «*map(int, args)» передаёт в конструктор столько чисел, сколько было в строке.", "tests": [{"input": "1000\n2\npercent 10\nfixed 300", "expected": "900\n700"}, {"input": "500\n4\nnone\nfixed 800\nbuymore 1000 15\nbuymore 500 20", "expected": "500\n0\n500\n400"}, {"input": "1999\n3\npercent 33\nbuymore 1000 50\nfixed 1", "expected": "1339\n999\n1998"}]},
      {"q": "Закон Деметры и Tell Don't Ask. Создайте класс «Wallet(money)» и класс «Customer(name, money)», который сам создаёт свой кошелёк. Продавец НЕ должен обращаться к «customer.wallet» напрямую: у «Customer» есть метод «pay(amount)», который сам проверяет баланс, списывает деньги и возвращает True или False, и метод «balance()».\n\nВвод: имя и начальная сумма, затем строка цен покупок через пробел. Для каждой покупки напечатайте «оплачено <цена>» или «отказ <цена>». В конце — «<имя>: остаток <баланс>».\n\nПример ввода:\nАнна 500\n200 400 100\nВывод:\nоплачено 200\nотказ 400\nоплачено 100\nАнна: остаток 200", "lang": "python", "solution": "class Wallet:\n    def __init__(self, money):\n        self.money = money\n\n\nclass Customer:\n    def __init__(self, name, money):\n        self.name = name\n        self.wallet = Wallet(money)\n\n    def pay(self, amount):\n        if self.wallet.money < amount:\n            return False\n        self.wallet.money -= amount\n        return True\n\n    def balance(self):\n        return self.wallet.money\n\n\nname, money = input().split()\ncustomer = Customer(name, int(money))\nfor price in map(int, input().split()):\n    if customer.pay(price):\n        print(f\"оплачено {price}\")\n    else:\n        print(f\"отказ {price}\")\nprint(f\"{customer.name}: остаток {customer.balance()}\")", "method": "Код снаружи «говорит» клиенту «заплати», а не «спрашивает» у него кошелёк, чтобы проверить и уменьшить баланс самостоятельно. Решение принимает тот, у кого данные, и цепочек вида «customer.wallet.money» вне класса нет — устройство кошелька можно поменять, не трогая остальной код.", "tests": [{"input": "Анна 500\n200 400 100", "expected": "оплачено 200\nотказ 400\nоплачено 100\nАнна: остаток 200"}, {"input": "Боб 0\n1 0", "expected": "отказ 1\nоплачено 0\nБоб: остаток 0"}, {"input": "Ира 1000\n1000 1 999", "expected": "оплачено 1000\nотказ 1\nотказ 999\nИра: остаток 0"}]},
      {"q": "Единственная ответственность (SRP) и высокая связность. Разделите обязанности между двумя классами:\n- «Cart» — хранит позиции (название, количество, цена за штуку), метод «add(name, qty, price)», метод «total()» и метод «items()», возвращающий список позиций;\n- «ReceiptPrinter» — только форматирует: метод «render(cart)» возвращает список строк чека «<название> x<кол-во> = <сумма>» и последнюю строку «ИТОГО: <total>».\nЕсли товар с тем же названием добавляют повторно, количество суммируется (цена остаётся первой).\n\nВвод: число n, затем n строк «название количество цена». Напечатайте строки чека (позиции в порядке первого добавления).\n\nПример ввода:\n3\nчай 2 100\nсахар 1 80\nчай 1 100\nВывод:\nчай x3 = 300\nсахар x1 = 80\nИТОГО: 380", "lang": "python", "solution": "class Cart:\n    def __init__(self):\n        self._items = {}\n\n    def add(self, name, qty, price):\n        if name in self._items:\n            old_qty, old_price = self._items[name]\n            self._items[name] = (old_qty + qty, old_price)\n        else:\n            self._items[name] = (qty, price)\n\n    def items(self):\n        return [(name, q, p) for name, (q, p) in self._items.items()]\n\n    def total(self):\n        return sum(q * p for _, q, p in self.items())\n\n\nclass ReceiptPrinter:\n    def render(self, cart):\n        lines = [f\"{name} x{q} = {q * p}\" for name, q, p in cart.items()]\n        lines.append(f\"ИТОГО: {cart.total()}\")\n        return lines\n\n\ncart = Cart()\nn = int(input())\nfor _ in range(n):\n    name, qty, price = input().split()\n    cart.add(name, int(qty), int(price))\nfor line in ReceiptPrinter().render(cart):\n    print(line)", "method": "У «Cart» одна причина для изменения — правила хранения и подсчёта товаров, у «ReceiptPrinter» — формат чека. Если завтра чек понадобится в HTML, вы напишете новый принтер, не трогая корзину. Принтер работает с корзиной только через её публичные методы, поэтому связанность низкая.", "tests": [{"input": "3\nчай 2 100\nсахар 1 80\nчай 1 100", "expected": "чай x3 = 300\nсахар x1 = 80\nИТОГО: 380"}, {"input": "0", "expected": "ИТОГО: 0"}, {"input": "4\na 1 1\nb 2 2\na 5 1\nc 10 3", "expected": "a x6 = 6\nb x2 = 4\nc x10 = 30\nИТОГО: 40"}]},
      {"q": "Инверсия зависимостей, делегирование и композиция вместе. Опишите абстрактный класс «Storage» (модуль abc) с абстрактными методами «save(key, value)», «load(key)» (возвращает значение или None) и «keys()». Реализуйте:\n- «MemoryStorage» — хранит данные в словаре;\n- «LoggingStorage(inner)» — оборачивает ЛЮБОЕ другое хранилище: каждый метод делегирует «inner», а «save» и «load» ещё и добавляют в список «log» строки «save <key>» / «load <key>».\nКласс «Notes(storage)» (зависит только от абстракции) имеет методы «add(title, text)», «get(title)» и «titles()» (отсортированный список).\n\nВвод: команды до строки «end»: «add заголовок текст» (текст может содержать пробелы), «get заголовок» (печатает текст или «нет заметки»), «list» (печатает заголовки через запятую или «пусто»). Хранилище: «LoggingStorage(MemoryStorage())». В конце напечатайте «Журнал: <число записей в log>».\n\nПример ввода:\nadd план выучить SOLID\nget план\nlist\nend\nВывод:\nвыучить SOLID\nплан\nЖурнал: 2", "lang": "python", "solution": "from abc import ABC, abstractmethod\n\n\nclass Storage(ABC):\n    @abstractmethod\n    def save(self, key, value):\n        pass\n\n    @abstractmethod\n    def load(self, key):\n        pass\n\n    @abstractmethod\n    def keys(self):\n        pass\n\n\nclass MemoryStorage(Storage):\n    def __init__(self):\n        self._data = {}\n\n    def save(self, key, value):\n        self._data[key] = value\n\n    def load(self, key):\n        return self._data.get(key)\n\n    def keys(self):\n        return list(self._data)\n\n\nclass LoggingStorage(Storage):\n    def __init__(self, inner):\n        self.inner = inner\n        self.log = []\n\n    def save(self, key, value):\n        self.log.append(f\"save {key}\")\n        self.inner.save(key, value)\n\n    def load(self, key):\n        self.log.append(f\"load {key}\")\n        return self.inner.load(key)\n\n    def keys(self):\n        return self.inner.keys()\n\n\nclass Notes:\n    def __init__(self, storage):\n        self.storage = storage\n\n    def add(self, title, text):\n        self.storage.save(title, text)\n\n    def get(self, title):\n        return self.storage.load(title)\n\n    def titles(self):\n        return sorted(self.storage.keys())\n\n\nstorage = LoggingStorage(MemoryStorage())\nnotes = Notes(storage)\nwhile True:\n    line = input()\n    if line == \"end\":\n        break\n    parts = line.split(\" \", 2)\n    if parts[0] == \"add\":\n        notes.add(parts[1], parts[2])\n    elif parts[0] == \"get\":\n        text = notes.get(parts[1])\n        print(\"нет заметки\" if text is None else text)\n    elif parts[0] == \"list\":\n        titles = notes.titles()\n        print(\", \".join(titles) if titles else \"пусто\")\nprint(f\"Журнал: {len(storage.log)}\")", "method": "«Notes» знает только интерфейс «Storage», поэтому ему всё равно, получил он память, файл или обёртку с логированием (принцип инверсии зависимостей). «LoggingStorage» построен на композиции: он хранит другое хранилище и делегирует ему работу, добавляя своё поведение. Такие обёртки можно вкладывать друг в друга, не меняя ни одного существующего класса.", "tests": [{"input": "add план выучить SOLID\nget план\nlist\nend", "expected": "выучить SOLID\nплан\nЖурнал: 2"}, {"input": "list\nget x\nend", "expected": "пусто\nнет заметки\nЖурнал: 1"}, {"input": "add b второе\nadd a первое дело\nadd b обновлено\nget b\nget c\nlist\nend", "expected": "обновлено\nнет заметки\na, b\nЖурнал: 5"}]}
    ],
    quiz: [
      {"q": "Чем композиция отличается от агрегации?", "o": ["При композиции целое само создаёт части и управляет их жизнью, при агрегации части приходят снаружи и живут независимо", "Композиция — это вид наследования, а агрегация — нет", "При агрегации части нельзя передать в другой объект", "Разницы нет, это синонимы"], "a": 0, "e": "Композиция — строгое «целое — часть»: двигатель создаётся внутри машины. При агрегации команда лишь хранит ссылки на игроков, созданных вне её."},
      {"q": "Какое отношение описывает ассоциация?", "o": ["Объект является частным случаем другого класса", "Один объект как-то пользуется другим, но оба существуют независимо", "Класс содержит только статические методы", "Объект копирует все атрибуты другого"], "a": 1, "e": "Ассоциация — самая общая связь «использует». Агрегация и композиция — её более строгие разновидности."},
      {"q": "Что означает совет «предпочитайте композицию наследованию»?", "o": ["Наследование запрещено в Python", "Нужно всегда использовать множественное наследование", "Если класс «имеет» что-то, а не «является» чем-то, лучше хранить объект в атрибуте, чем наследоваться от него", "Композиция работает быстрее наследования"], "a": 2, "e": "Наследование ради получения методов тащит лишний интерфейс и жёстко связывает классы. Композиция гибче: часть можно заменить."},
      {"q": "Когда вызывается «__getattr__», который используют для автоматического делегирования?", "o": ["При каждом обращении к любому атрибуту", "Только при создании объекта", "Только при присваивании атрибута", "Только если атрибут не найден обычным способом"], "a": 3, "e": "Поэтому методы, определённые в самом классе, работают как обычно, а остальные можно перенаправить во внутренний объект."},
      {"q": "Что такое Dependency Injection?", "o": ["Класс получает нужные ему объекты-зависимости снаружи, например через конструктор", "Класс сам создаёт все объекты, которые ему нужны", "Импорт модуля внутри функции", "Наследование от абстрактного класса"], "a": 0, "e": "Внедрение зависимостей позволяет подменять реализации (например, подставить фейк в тестах) без изменения класса."},
      {"q": "Какое сочетание считается признаком хорошего дизайна?", "o": ["Высокая связанность и низкая связность", "Низкая связанность (coupling) и высокая связность (cohesion)", "Высокая связанность и высокая связность", "Низкая связанность и низкая связность"], "a": 1, "e": "Классы должны мало знать друг о друге (low coupling), а обязанности внутри класса — служить одной цели (high cohesion)."},
      {"q": "Какой принцип SOLID нарушает класс «Square», унаследованный от «Rectangle», у которого ширину и высоту можно менять независимо?", "o": ["Single Responsibility", "Interface Segregation", "Liskov Substitution", "Open/Closed"], "a": 2, "e": "Код, рассчитанный на прямоугольник, ломается при подстановке квадрата — наследник не выполняет обещаний базового класса."},
      {"q": "Что говорит принцип YAGNI?", "o": ["Каждое знание должно быть записано в коде один раз", "Из двух решений выбирай более простое", "Обращайся только к ближайшим объектам", "Не пиши функциональность «на будущее», пока она реально не нужна"], "a": 3, "e": "YAGNI — «вам это не понадобится». DRY — про повторение знания, KISS — про простоту, закон Деметры — про «ближайших друзей»."},
      {"q": "Какая строка явно нарушает закон Деметры?", "o": ["order.customer.wallet.balance -= 100", "self.items.append(x)", "customer.pay(100)", "text.strip().lower()"], "a": 0, "e": "Код лезет через три чужих объекта и знает их внутреннее устройство. Лучше «сказать» клиенту заплатить: customer.pay(100)."},
      {"q": "Как принцип Tell Don't Ask советует поступить с лампой, которую нужно включить, если она выключена?", "o": ["Прочитать lamp.on, проверить снаружи и записать lamp.on = True", "Вызвать метод лампы, например lamp.turn_on(), а решение и изменение состояния оставить ей", "Создать глобальную переменную с состоянием лампы", "Унаследовать лампу от bool"], "a": 1, "e": "Логика должна жить рядом с данными: объект сам решает, как изменить своё состояние, а внешний код лишь отдаёт команду."}
    ]
  },
  {
    id: "oop-62",
    body: `## Зачем нужны dataclasses
Очень многие классы в программах — это просто «контейнеры данных»: точка с координатами, товар с ценой, пользователь с именем и почтой. Для каждого такого класса приходится писать один и тот же шаблонный код: \`__init__\`, который присваивает поля, \`__repr__\` для удобной печати, \`__eq__\` для сравнения. Вы уже писали всё это вручную в уроках про специальные методы:

\`\`\`python
class Point:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __repr__(self):
        return f"Point(x={self.x}, y={self.y})"

    def __eq__(self, other):
        if not isinstance(other, Point):
            return NotImplemented
        return (self.x, self.y) == (other.x, other.y)
\`\`\`

Три метода ради двух полей. Добавили третье поле — правим все три метода (и легко забываем один). Модуль стандартной библиотеки \`dataclasses\` генерирует этот код автоматически по аннотациям типов.

## @dataclass
Декоратор \`@dataclass\` смотрит на **аннотированные атрибуты класса** (\`имя: тип\`) и по ним создаёт \`__init__\`, \`__repr__\` и \`__eq__\`.

\`\`\`python
from dataclasses import dataclass

@dataclass
class Point:
    x: int
    y: int

p = Point(1, 2)
print(p)                    # Point(x=1, y=2)
print(p == Point(1, 2))     # True
print(p.x + p.y)            # 3
q = Point(y=5, x=0)         # именованные аргументы тоже работают
print(q)                    # Point(x=0, y=5)
\`\`\`

Важные детали:
- Полем становится только атрибут **с аннотацией**. Строка \`count = 0\` без аннотации — обычный атрибут класса, в \`__init__\` он не попадёт.
- Аннотации Python **не проверяет**: \`Point("a", None)\` создастся без ошибок. Тип — подсказка для человека и для инструментов вроде mypy.
- Порядок параметров \`__init__\` совпадает с порядком объявления полей.
- Методы в dataclass пишутся как обычно — это нормальный класс.

### Значения по умолчанию
Полю можно задать значение по умолчанию. Как и в обычных функциях, поля со значением по умолчанию должны идти **после** полей без него.

\`\`\`python
@dataclass
class Product:
    name: str
    price: float
    qty: int = 1

    def total(self):
        return self.price * self.qty

print(Product("ручка", 15.5))           # Product(name='ручка', price=15.5, qty=1)
print(Product("тетрадь", 40, 3).total())  # 120
\`\`\`

Если написать \`qty: int = 1\` перед \`price: float\`, получите \`TypeError: non-default argument 'price' follows default argument\`.

### Параметры декоратора
\`@dataclass\` можно вызывать с параметрами: \`@dataclass(init=True, repr=True, eq=True, order=False, frozen=False, slots=False, kw_only=False, ...)\`. Значения выше — значения по умолчанию. Самые важные из них разобраны ниже.

## field()
Функция \`field()\` настраивает **отдельное поле**. Основные параметры:
- \`default\` — значение по умолчанию;
- \`default_factory\` — функция без аргументов, которая создаёт значение по умолчанию;
- \`repr=False\` — не показывать поле в \`__repr__\`;
- \`compare=False\` — не учитывать поле при сравнении;
- \`init=False\` — не принимать поле в \`__init__\` (его значение задают иначе);
- \`kw_only=True\` — поле передаётся только по имени.

\`\`\`python
from dataclasses import dataclass, field

@dataclass
class User:
    name: str
    password: str = field(repr=False)
    visits: int = field(default=0, init=False)

u = User("anna", "secret")
print(u)            # User(name='anna', visits=0)
u.visits += 1
print(u.visits)     # 1
\`\`\`

Пароль не попал в вывод, а \`visits\` нельзя передать в конструктор: \`User("anna", "s", 5)\` вызовет \`TypeError\`.

## default_factory
Почему нельзя написать \`tags: list = []\`? Значение по умолчанию вычисляется **один раз** и было бы общим для всех объектов — та же ловушка, что и с изменяемыми аргументами по умолчанию у функций. \`dataclasses\` защищает от этой ошибки: для \`list\`, \`dict\` и \`set\` он сразу бросает \`ValueError: mutable default <class 'list'> for field tags is not allowed: use default_factory\`.

Правильный способ — \`default_factory\`: функция будет вызываться заново для каждого объекта.

\`\`\`python
@dataclass
class Order:
    customer: str
    items: list = field(default_factory=list)
    meta: dict = field(default_factory=dict)

a = Order("Анна")
b = Order("Борис")
a.items.append("чай")
print(a.items, b.items)   # ['чай'] []
\`\`\`

Фабрикой может быть любая функция без аргументов, в том числе \`lambda\`:

\`\`\`python
import itertools
counter = itertools.count(1)

@dataclass
class Ticket:
    title: str
    id: int = field(default_factory=lambda: next(counter))

print(Ticket("баг"), Ticket("фича"))
# Ticket(title='баг', id=1) Ticket(title='фича', id=2)
\`\`\`

## repr
Параметр \`repr\` бывает на двух уровнях. \`@dataclass(repr=False)\` отключает генерацию \`__repr__\` целиком (останется стандартный \`<__main__.X object at 0x...>\` или ваш собственный метод). \`field(repr=False)\` убирает из вывода одно поле — удобно для паролей, токенов и больших массивов данных.

\`\`\`python
@dataclass
class Image:
    name: str
    pixels: list = field(default_factory=list, repr=False)

print(Image("cat.png", [0] * 1_000_000))   # Image(name='cat.png')
\`\`\`

Если вы сами определили \`__repr__\` в классе, \`@dataclass\` его не перезапишет.

## compare
Сгенерированный \`__eq__\` сравнивает объекты как кортежи их полей: \`(self.x, self.y) == (other.x, other.y)\`, причём только объекты **одного и того же класса**. Параметр \`field(compare=False)\` исключает поле из сравнения (а также из упорядочивания и хеша).

\`\`\`python
@dataclass
class Measurement:
    value: float
    unit: str
    comment: str = field(default="", compare=False)

m1 = Measurement(1.5, "кг", "утро")
m2 = Measurement(1.5, "кг", "вечер")
print(m1 == m2)    # True — комментарий не учитывается
\`\`\`

Параметр декоратора \`eq=False\` отключает генерацию \`__eq__\` вообще: тогда объекты сравниваются по идентичности, как у обычных классов.

## order
По умолчанию dataclass-объекты нельзя сравнивать на \`<\`/\`>\`. \`@dataclass(order=True)\` генерирует \`__lt__\`, \`__le__\`, \`__gt__\`, \`__ge__\`, которые сравнивают кортежи полей **в порядке объявления**. Это позволяет сортировать объекты без \`key=\`.

\`\`\`python
@dataclass(order=True)
class Version:
    major: int
    minor: int
    patch: int = 0

vs = [Version(1, 10), Version(1, 2, 5), Version(0, 9)]
print(sorted(vs))
# [Version(major=0, minor=9, patch=0), Version(major=1, minor=2, patch=5), Version(major=1, minor=10, patch=0)]
print(Version(2, 0) > Version(1, 99))   # True
\`\`\`

Порядок полей становится важен: сортировка идёт сначала по первому полю, затем по второму и так далее. Если какое-то поле не должно влиять на порядок, исключите его через \`field(compare=False)\`. Частый приём — поместить первым «ключ сортировки»:

\`\`\`python
@dataclass(order=True)
class Task:
    priority: int
    title: str = field(compare=False)

print(sorted([Task(3, "почта"), Task(1, "пожар")]))
# [Task(priority=1, title='пожар'), Task(priority=3, title='почта')]
\`\`\`

> \`order=True\` требует \`eq=True\` (это значение по умолчанию). Если сами определите \`__lt__\` при \`order=True\`, получите \`TypeError\`.

## frozen
\`@dataclass(frozen=True)\` делает объекты **неизменяемыми**: любая попытка присвоить или удалить поле бросает \`dataclasses.FrozenInstanceError\` (наследник \`AttributeError\`).

\`\`\`python
from dataclasses import dataclass, FrozenInstanceError

@dataclass(frozen=True)
class Color:
    r: int
    g: int
    b: int

red = Color(255, 0, 0)
try:
    red.g = 100
except FrozenInstanceError as e:
    print("нельзя:", e)     # нельзя: cannot assign to field 'g'

print(hash(red) == hash(Color(255, 0, 0)))   # True
print({red: "красный"}[Color(255, 0, 0)])    # красный
\`\`\`

Зачем это нужно:
- неизменяемый объект безопасно передавать куда угодно — никто его не испортит;
- при \`frozen=True\` и \`eq=True\` dataclass генерирует \`__hash__\`, поэтому объект можно класть в \`set\` и использовать как ключ словаря. Обычный (не frozen) dataclass с \`eq=True\` получает \`__hash__ = None\` и **нехешируем** — ведь его поля могут измениться.

Чтобы «изменить» замороженный объект, создают копию с новыми значениями функцией \`dataclasses.replace()\`:

\`\`\`python
from dataclasses import replace
pink = replace(red, g=150, b=150)
print(pink)   # Color(r=255, g=150, b=150)
print(red)    # Color(r=255, g=0, b=0) — оригинал не изменился
\`\`\`

Заморозка неглубокая: если поле — список, сам список менять можно (\`obj.items.append(1)\` сработает).

## slots
\`@dataclass(slots=True)\` (Python 3.10+) автоматически добавляет классу \`__slots__\` с именами полей. Вы знаете \`__slots__\` из урока про специальные методы: объекты занимают меньше памяти, доступ к атрибутам чуть быстрее, а создать новый атрибут «по опечатке» нельзя.

\`\`\`python
@dataclass(slots=True)
class Pixel:
    x: int
    y: int

px = Pixel(1, 2)
try:
    px.z = 3
except AttributeError:
    print("новых атрибутов нет")    # новых атрибутов нет
print(hasattr(px, "__dict__"))      # False
\`\`\`

Учтите: у таких объектов нет \`__dict__\`, поэтому динамически добавлять атрибуты нельзя, а писать \`__slots__\` вручную в таком классе не нужно — декоратор создаёт новый класс с готовыми слотами.

## InitVar
Иногда конструктору нужно значение, которое **не должно** становиться полем объекта: пароль, из которого считают хеш, или «сырые» данные для вычислений. Для этого есть псевдотип \`InitVar\`. Такой параметр появляется в \`__init__\`, передаётся в \`__post_init__\`, но не сохраняется в объекте и не попадает в \`__repr__\` и сравнение.

\`\`\`python
from dataclasses import dataclass, field, InitVar
import hashlib

@dataclass
class Account:
    login: str
    password: InitVar[str]
    pw_hash: str = field(init=False, repr=False)

    def __post_init__(self, password):
        self.pw_hash = hashlib.sha256(password.encode()).hexdigest()[:8]

acc = Account("anna", "qwerty")
print(acc)                         # Account(login='anna')
print(hasattr(acc, "password"))    # False
print(len(acc.pw_hash))            # 8
\`\`\`

## __post_init__()
Сгенерированный \`__init__\` в самом конце вызывает метод \`__post_init__()\`, если он определён. Это место для:
- **проверки** (валидации) значений;
- **вычисления** зависимых полей (с \`field(init=False)\`);
- **нормализации** данных (обрезать пробелы, привести к нижнему регистру).

\`\`\`python
@dataclass
class Rectangle:
    width: float
    height: float
    area: float = field(init=False)

    def __post_init__(self):
        if self.width <= 0 or self.height <= 0:
            raise ValueError("стороны должны быть положительными")
        self.area = self.width * self.height

print(Rectangle(3, 4))          # Rectangle(width=3, height=4, area=12)
try:
    Rectangle(-1, 2)
except ValueError as e:
    print(e)                    # стороны должны быть положительными
\`\`\`

Параметры \`InitVar\` передаются в \`__post_init__\` позиционно в порядке их объявления. В frozen-классе присвоить поле в \`__post_init__\` обычным способом нельзя; используют обход \`object.__setattr__(self, "area", value)\`.

## Наследование Dataclasses
Dataclass можно наследовать. Поля дочернего класса **добавляются после** полей родителя, а поле с тем же именем переопределяет родительское, сохраняя его место.

\`\`\`python
@dataclass
class Animal:
    name: str
    age: int

@dataclass
class Dog(Animal):
    breed: str

d = Dog("Шарик", 3, "дворняга")
print(d)   # Dog(name='Шарик', age=3, breed='дворняга')
print(isinstance(d, Animal))   # True
\`\`\`

Главная ловушка — значения по умолчанию. Если у родителя есть поле со значением по умолчанию, а у наследника — без него, итоговый порядок «поле с default, потом без default» недопустим:

\`\`\`python
@dataclass
class Base:
    id: int = 0

# @dataclass
# class Child(Base):
#     name: str        # TypeError: non-default argument 'name' follows default argument
\`\`\`

Решения: дать значения по умолчанию всем полям наследника или использовать \`kw_only=True\` — тогда поля передаются только по имени, и порядок перестаёт мешать.

\`\`\`python
@dataclass(kw_only=True)
class Child(Base):
    name: str

print(Child(name="x", id=7))   # Child(id=7, name='x')
\`\`\`

\`__post_init__\` наследуется как обычный метод. Если и родитель, и потомок его определяют, не забудьте вызвать \`super().__post_init__()\`.

## Dataclass vs NamedTuple
\`typing.NamedTuple\` тоже создаёт класс по аннотациям, но результат — **кортеж**:

\`\`\`python
from typing import NamedTuple

class PointNT(NamedTuple):
    x: int
    y: int = 0

p = PointNT(3)
print(p)              # PointNT(x=3, y=0)
x, y = p              # распаковка, как у кортежа
print(p[0], len(p))   # 3 2
print(p == (3, 0))    # True — сравнивается с любым кортежем!
\`\`\`

Сравнение:
- **Изменяемость.** NamedTuple всегда неизменяем. Dataclass изменяем по умолчанию, неизменяем с \`frozen=True\`.
- **Поведение кортежа.** NamedTuple поддерживает индексы, распаковку, \`len()\` и равен обычному кортежу с теми же значениями. Dataclass — не кортеж; \`Point(1, 2) == (1, 2)\` даёт \`False\`.
- **Возможности.** У dataclass есть \`field()\`, \`default_factory\`, \`__post_init__\`, \`InitVar\`, \`order\`, \`slots\`, удобное наследование с добавлением полей. NamedTuple проще и легче.
- **Память.** NamedTuple компактен, как кортеж; dataclass со \`slots=True\` сопоставим по памяти.

Когда что выбирать: NamedTuple — для небольших неизменяемых записей, которые удобно распаковывать (результат функции, строка из CSV). Dataclass — для полноценных объектов предметной области с методами, проверками и изменяемым состоянием.

## Полезные функции модуля
- \`asdict(obj)\` — превращает объект в словарь (рекурсивно, вложенные dataclass тоже);
- \`astuple(obj)\` — в кортеж;
- \`fields(cls_or_obj)\` — список описаний полей (\`f.name\`, \`f.type\`, \`f.default\`);
- \`replace(obj, **changes)\` — копия с изменёнными полями;
- \`is_dataclass(x)\` — проверка.

\`\`\`python
from dataclasses import asdict, astuple, fields

@dataclass
class Book:
    title: str
    pages: int

b = Book("Нос", 40)
print(asdict(b))                    # {'title': 'Нос', 'pages': 40}
print(astuple(b))                   # ('Нос', 40)
print([f.name for f in fields(b)])  # ['title', 'pages']
\`\`\`

## Типичные ошибки
- Забыли аннотацию: \`x = 0\` вместо \`x: int = 0\` — поле не появится в \`__init__\`.
- Изменяемое значение по умолчанию вместо \`default_factory\`.
- Поле без значения по умолчанию после поля со значением (в том числе через наследование).
- Ожидание, что аннотации проверяются: для проверки нужен \`__post_init__\`.
- Попытка положить обычный dataclass в \`set\`: он нехешируем, пока не \`frozen=True\`.

## Практические советы
- Начинайте с простого \`@dataclass\`; добавляйте \`frozen=True\` для значений, которые не должны меняться (деньги, координаты, настройки).
- Валидацию держите в \`__post_init__\`, вычисляемые поля помечайте \`field(init=False)\`.
- Для сортировки по одному полю удобнее \`order=True\` плюс \`compare=False\` у остальных полей.
- Скрывайте секреты из \`repr\` — логи часто печатают объекты целиком.
`,
    tasks: [
      {"q": "@dataclass. Опишите dataclass «Book» с полями «title: str», «author: str», «pages: int». Не пишите «__init__» и «__repr__» вручную.\n\nВвод: число n, затем n строк вида «название;автор;страницы». Напечатайте каждую книгу через print (сработает сгенерированный «__repr__»), а последней строкой — общее число страниц.\n\nПример ввода:\n1\nНос;Гоголь;40\nВывод:\nBook(title='Нос', author='Гоголь', pages=40)\n40", "lang": "python", "starter": "from dataclasses import dataclass\n\n\n@dataclass\nclass Book:\n    pass\n", "solution": "from dataclasses import dataclass\n\n\n@dataclass\nclass Book:\n    title: str\n    author: str\n    pages: int\n\n\nn = int(input())\nbooks = []\nfor _ in range(n):\n    title, author, pages = input().split(\";\")\n    books.append(Book(title, author, int(pages)))\nfor b in books:\n    print(b)\nprint(sum(b.pages for b in books))", "method": "Декоратор «@dataclass» читает аннотации полей и сам создаёт конструктор, «__repr__» и «__eq__». Не забудьте превратить страницы в int — иначе в repr попадут кавычки ('40'), а сумма не посчитается.", "tests": [{"input": "1\nНос;Гоголь;40", "expected": "Book(title='Нос', author='Гоголь', pages=40)\n40"}, {"input": "2\nВий;Гоголь;60\nМу-му;Тургенев;35", "expected": "Book(title='Вий', author='Гоголь', pages=60)\nBook(title='Му-му', author='Тургенев', pages=35)\n95"}, {"input": "3\nA;X;1\nB;Y;2\nC;Z;1000", "expected": "Book(title='A', author='X', pages=1)\nBook(title='B', author='Y', pages=2)\nBook(title='C', author='Z', pages=1000)\n1003"}]},
      {"q": "default_factory. Опишите dataclass «Student» с полями «name: str» и «grades: list[int]», у которого по умолчанию — НОВЫЙ пустой список для каждого студента (используйте «field(default_factory=list)»). Добавьте метод «average()», возвращающий средний балл, округлённый до 2 знаков (для пустого списка — 0).\n\nВвод: число n, затем n строк «имя оценка». Студенты создаются при первом упоминании. Выведите студентов в порядке первого появления: «<имя>: <оценки через пробел> | <средний>».\n\nПример ввода:\n3\nАня 5\nБоря 3\nАня 4\nВывод:\nАня: 5 4 | 4.5\nБоря: 3 | 3.0", "lang": "python", "starter": "from dataclasses import dataclass, field\n", "solution": "from dataclasses import dataclass, field\n\n\n@dataclass\nclass Student:\n    name: str\n    grades: list[int] = field(default_factory=list)\n\n    def average(self):\n        if not self.grades:\n            return 0\n        return round(sum(self.grades) / len(self.grades), 2)\n\n\nstudents = {}\nn = int(input())\nfor _ in range(n):\n    name, grade = input().split()\n    if name not in students:\n        students[name] = Student(name)\n    students[name].grades.append(int(grade))\nfor s in students.values():\n    print(f\"{s.name}: {' '.join(map(str, s.grades))} | {s.average()}\")", "method": "Написать «grades: list = []» dataclass не позволит (ValueError: mutable default), и это правильно: один список делили бы все объекты. «default_factory=list» вызывает «list()» при создании каждого объекта, поэтому у каждого студента свой список. Словарь сохраняет порядок вставки, так что студенты выводятся в порядке первого появления.", "tests": [{"input": "3\nАня 5\nБоря 3\nАня 4", "expected": "Аня: 5 4 | 4.5\nБоря: 3 | 3.0"}, {"input": "1\nОля 2", "expected": "Оля: 2 | 2.0"}, {"input": "5\nA 5\nB 5\nC 3\nA 4\nC 4", "expected": "A: 5 4 | 4.5\nB: 5 | 5.0\nC: 3 4 | 3.5"}]},
      {"q": "order и compare. Опишите dataclass «Task» с параметром «order=True» и полями «priority: int» и «title: str». Название не должно участвовать в сравнении (используйте «field(compare=False)»), поэтому задачи с одинаковым приоритетом сохраняют исходный порядок при сортировке.\n\nВвод: число n, затем n строк «приоритет название» (название может содержать пробелы). Отсортируйте задачи функцией sorted и напечатайте «<приоритет> <название>». Последней строкой напечатайте результат сравнения первой и последней задачи ВВОДА: «first < last: True/False».\n\nПример ввода:\n3\n2 почта\n1 пожар\n2 обед\nВывод:\n1 пожар\n2 почта\n2 обед\nfirst < last: False", "lang": "python", "starter": "from dataclasses import dataclass, field\n", "solution": "from dataclasses import dataclass, field\n\n\n@dataclass(order=True)\nclass Task:\n    priority: int\n    title: str = field(compare=False)\n\n\nn = int(input())\ntasks = []\nfor _ in range(n):\n    p, title = input().split(maxsplit=1)\n    tasks.append(Task(int(p), title))\nfor t in sorted(tasks):\n    print(t.priority, t.title)\nprint(f\"first < last: {tasks[0] < tasks[-1]}\")", "method": "«order=True» генерирует «__lt__», «__le__», «__gt__», «__ge__», которые сравнивают кортежи полей с «compare=True». Мы исключили title, поэтому сравнивается только priority. Сортировка в Python устойчивая: задачи с равным приоритетом остаются в порядке ввода. «split(maxsplit=1)» сохраняет пробелы внутри названия.", "tests": [{"input": "3\n2 почта\n1 пожар\n2 обед", "expected": "1 пожар\n2 почта\n2 обед\nfirst < last: False"}, {"input": "2\n5 позвонить маме\n1 купить хлеб", "expected": "1 купить хлеб\n5 позвонить маме\nfirst < last: False"}, {"input": "4\n3 c\n3 b\n3 a\n3 d", "expected": "3 c\n3 b\n3 a\n3 d\nfirst < last: False"}]},
      {"q": "frozen. Опишите неизменяемый dataclass «Point» («frozen=True») с полями «x: int» и «y: int». Благодаря frozen объекты хешируемы и подходят как элементы множества.\n\nВвод: число n, затем n строк «x y». Напечатайте количество РАЗНЫХ точек. Затем попробуйте изменить x у первой точки (присвоить 0) и перехватите «FrozenInstanceError»: напечатайте «изменить нельзя: <первая точка>».\n\nПример ввода:\n3\n1 2\n1 2\n3 4\nВывод:\n2\nизменить нельзя: Point(x=1, y=2)", "lang": "python", "starter": "from dataclasses import dataclass, FrozenInstanceError\n", "solution": "from dataclasses import dataclass, FrozenInstanceError\n\n\n@dataclass(frozen=True)\nclass Point:\n    x: int\n    y: int\n\n\nn = int(input())\npoints = []\nfor _ in range(n):\n    x, y = map(int, input().split())\n    points.append(Point(x, y))\nprint(len(set(points)))\ntry:\n    points[0].x = 0\nexcept FrozenInstanceError:\n    print(f\"изменить нельзя: {points[0]}\")", "method": "С «frozen=True» dataclass генерирует «__setattr__», который бросает FrozenInstanceError, и вместе с «eq=True» — «__hash__» на основе полей. Поэтому равные точки дают одинаковый хеш и множество оставляет одну из них. Обычный (не frozen) dataclass с «eq=True» нехешируем: «set(points)» упал бы с TypeError.", "tests": [{"input": "3\n1 2\n1 2\n3 4", "expected": "2\nизменить нельзя: Point(x=1, y=2)"}, {"input": "1\n-5 7", "expected": "1\nизменить нельзя: Point(x=-5, y=7)"}, {"input": "5\n0 0\n0 1\n1 0\n0 0\n1 0", "expected": "3\nизменить нельзя: Point(x=0, y=0)"}]},
      {"q": "replace() для неизменяемых объектов. Опишите dataclass «Config» с «frozen=True» и полями «host: str», «port: int», «debug: bool». Объект менять нельзя, поэтому каждое изменение создаёт НОВЫЙ объект функцией «dataclasses.replace».\n\nВвод: первая строка — «host port debug» (debug — 1 или 0). Затем число k и k строк «поле значение». Для port значение — целое, для debug — 1/0, для host — строка. Напечатайте исходную конфигурацию, итоговую и число РАЗНЫХ версий конфигурации, которые встретились (включая исходную; одинаковые по полям версии считаются одной).\n\nПример ввода:\nlocalhost 8000 0\n2\nport 9000\ndebug 1\nВывод:\nConfig(host='localhost', port=8000, debug=False)\nConfig(host='localhost', port=9000, debug=True)\n3", "lang": "python", "starter": "from dataclasses import dataclass, replace\n", "solution": "from dataclasses import dataclass, replace\n\n\n@dataclass(frozen=True)\nclass Config:\n    host: str\n    port: int\n    debug: bool\n\n\ndef convert(name, value):\n    if name == \"port\":\n        return int(value)\n    if name == \"debug\":\n        return value == \"1\"\n    return value\n\n\nhost, port, debug = input().split()\noriginal = Config(host, int(port), debug == \"1\")\ncurrent = original\nversions = {original}\nk = int(input())\nfor _ in range(k):\n    name, value = input().split()\n    current = replace(current, **{name: convert(name, value)})\n    versions.add(current)\nprint(original)\nprint(current)\nprint(len(versions))", "method": "«replace(obj, **changes)» создаёт копию с изменёнными полями и не трогает оригинал — это стандартный способ «менять» frozen-объекты. Имя поля приходит строкой, поэтому изменения передаются распаковкой словаря «**{name: value}». Frozen-объекты хешируемы, так что версии удобно собирать во множество.", "tests": [{"input": "localhost 8000 0\n2\nport 9000\ndebug 1", "expected": "Config(host='localhost', port=8000, debug=False)\nConfig(host='localhost', port=9000, debug=True)\n3"}, {"input": "example.org 80 1\n0", "expected": "Config(host='example.org', port=80, debug=True)\nConfig(host='example.org', port=80, debug=True)\n1"}, {"input": "a 1 0\n4\nport 2\nport 1\nhost b\nhost a", "expected": "Config(host='a', port=1, debug=False)\nConfig(host='a', port=1, debug=False)\n3"}]},
      {"q": "__post_init__ и field(init=False). Опишите dataclass «Product» с полями «name: str», «price: int», «qty: int» и вычисляемым полем «total: int = field(init=False)». В «__post_init__»:\n- если price < 0, бросьте ValueError(\"цена не может быть отрицательной\");\n- если qty <= 0, бросьте ValueError(\"количество должно быть положительным\");\n- иначе вычислите total = price * qty.\n\nВвод: число n, затем n строк «название цена количество». Для каждой строки напечатайте созданный объект или «ошибка: <текст исключения>». Последней строкой — «итого: <сумма total успешно созданных>».\n\nПример ввода:\n2\nчай 100 3\nсок -5 1\nВывод:\nProduct(name='чай', price=100, qty=3, total=300)\nошибка: цена не может быть отрицательной\nитого: 300", "lang": "python", "starter": "from dataclasses import dataclass, field\n", "solution": "from dataclasses import dataclass, field\n\n\n@dataclass\nclass Product:\n    name: str\n    price: int\n    qty: int\n    total: int = field(init=False)\n\n    def __post_init__(self):\n        if self.price < 0:\n            raise ValueError(\"цена не может быть отрицательной\")\n        if self.qty <= 0:\n            raise ValueError(\"количество должно быть положительным\")\n        self.total = self.price * self.qty\n\n\nn = int(input())\ns = 0\nfor _ in range(n):\n    name, price, qty = input().split()\n    try:\n        p = Product(name, int(price), int(qty))\n    except ValueError as e:\n        print(f\"ошибка: {e}\")\n    else:\n        print(p)\n        s += p.total\nprint(f\"итого: {s}\")", "method": "Сгенерированный «__init__» присваивает поля и в конце вызывает «__post_init__» — там удобно проверять данные и считать производные поля. «field(init=False)» убирает total из параметров конструктора, но поле остаётся в repr и сравнении. Блок «else» у try выполняется, только если исключения не было.", "tests": [{"input": "2\nчай 100 3\nсок -5 1", "expected": "Product(name='чай', price=100, qty=3, total=300)\nошибка: цена не может быть отрицательной\nитого: 300"}, {"input": "3\nхлеб 50 0\nмолоко 80 2\nсыр 300 1", "expected": "ошибка: количество должно быть положительным\nProduct(name='молоко', price=80, qty=2, total=160)\nProduct(name='сыр', price=300, qty=1, total=300)\nитого: 460"}, {"input": "1\nвода -1 0", "expected": "ошибка: цена не может быть отрицательной\nитого: 0"}]},
      {"q": "InitVar и repr=False. Опишите dataclass «User» с полями:\n- «login: str»;\n- «password: InitVar[str]» — передаётся в конструктор, но НЕ сохраняется в объекте;\n- «pw_hash: str = field(init=False, repr=False)» — в «__post_init__(self, password)» запишите туда первые 8 символов «hashlib.sha256(password.encode()).hexdigest()».\nДобавьте метод «check(password)», возвращающий True, если хеш пароля совпадает.\n\nВвод: первая строка «логин пароль», затем число k и k строк — попытки ввода пароля. Напечатайте объект (пароль и хеш не должны попасть в вывод), затем для каждой попытки «ok» или «fail», и последней строкой — есть ли у объекта атрибут password: «hasattr password: True/False».\n\nПример ввода:\nanna qwerty\n2\nqwerty\n12345\nВывод:\nUser(login='anna')\nok\nfail\nhasattr password: False", "lang": "python", "starter": "import hashlib\nfrom dataclasses import dataclass, field, InitVar\n", "solution": "import hashlib\nfrom dataclasses import dataclass, field, InitVar\n\n\ndef short_hash(text):\n    return hashlib.sha256(text.encode()).hexdigest()[:8]\n\n\n@dataclass\nclass User:\n    login: str\n    password: InitVar[str]\n    pw_hash: str = field(init=False, repr=False)\n\n    def __post_init__(self, password):\n        self.pw_hash = short_hash(password)\n\n    def check(self, password):\n        return short_hash(password) == self.pw_hash\n\n\nlogin, password = input().split()\nuser = User(login, password)\nprint(user)\nk = int(input())\nfor _ in range(k):\n    print(\"ok\" if user.check(input()) else \"fail\")\nprint(f\"hasattr password: {hasattr(user, 'password')}\")", "method": "Поле с аннотацией «InitVar[...]» становится параметром «__init__» и передаётся в «__post_init__», но атрибутом объекта не становится и в repr не попадает. Хеш нужен объекту, но его тоже не стоит печатать в логах — для этого «repr=False».", "tests": [{"input": "anna qwerty\n2\nqwerty\n12345", "expected": "User(login='anna')\nok\nfail\nhasattr password: False"}, {"input": "root toor\n1\nroot", "expected": "User(login='root')\nfail\nhasattr password: False"}, {"input": "bob pass\n3\npass\nPass\npass", "expected": "User(login='bob')\nok\nfail\nok\nhasattr password: False"}]},
      {"q": "Наследование dataclasses. Опишите dataclass «Employee» с полями «name: str», «salary: int» и методом «yearly()» (зарплата * 12). Опишите наследника-dataclass «Manager(Employee)» с дополнительным полем «team: int = 0» и переопределённым «yearly()»: к годовой зарплате родителя (вызовите «super().yearly()») добавляется 10000 за каждого человека в команде.\n\nВвод: число n, затем n строк: «E имя зарплата» или «M имя зарплата размер_команды». Напечатайте каждого сотрудника и его годовой доход в формате «<repr> -> <yearly>», а последней строкой — имя сотрудника с наибольшим годовым доходом.\n\nПример ввода:\n2\nE Анна 100\nM Борис 90 3\nВывод:\nEmployee(name='Анна', salary=100) -> 1200\nManager(name='Борис', salary=90, team=3) -> 31080\nБорис", "lang": "python", "starter": "from dataclasses import dataclass\n", "solution": "from dataclasses import dataclass\n\n\n@dataclass\nclass Employee:\n    name: str\n    salary: int\n\n    def yearly(self):\n        return self.salary * 12\n\n\n@dataclass\nclass Manager(Employee):\n    team: int = 0\n\n    def yearly(self):\n        return super().yearly() + 10000 * self.team\n\n\nn = int(input())\nstaff = []\nfor _ in range(n):\n    kind, name, salary, *rest = input().split()\n    if kind == \"M\":\n        staff.append(Manager(name, int(salary), int(rest[0])))\n    else:\n        staff.append(Employee(name, int(salary)))\nfor e in staff:\n    print(f\"{e!r} -> {e.yearly()}\")\nprint(max(staff, key=lambda e: e.yearly()).name)", "method": "Поля наследника добавляются ПОСЛЕ полей родителя, поэтому конструктор Manager принимает (name, salary, team), и repr показывает все три. У поля team есть значение по умолчанию, а у родительских полей нет — порядок «без умолчания, потом с умолчанием» соблюдён. Методы наследуются и переопределяются как в обычных классах.", "tests": [{"input": "2\nE Анна 100\nM Борис 90 3", "expected": "Employee(name='Анна', salary=100) -> 1200\nManager(name='Борис', salary=90, team=3) -> 31080\nБорис"}, {"input": "1\nM Ира 5000 0", "expected": "Manager(name='Ира', salary=5000, team=0) -> 60000\nИра"}, {"input": "3\nE A 50000\nM B 40000 5\nE C 45000", "expected": "Employee(name='A', salary=50000) -> 600000\nManager(name='B', salary=40000, team=5) -> 530000\nEmployee(name='C', salary=45000) -> 540000\nA"}]},
      {"q": "Dataclass vs NamedTuple. Опишите «Point» через «typing.NamedTuple» с полями «x: int», «y: int». NamedTuple — это кортеж: его можно распаковывать, индексировать и сравнивать с обычным кортежем, а «изменение» делается методом «_replace».\n\nВвод: число n, затем n строк «x y». Для каждой точки p:\n- распакуйте её «x, y = p» и напечатайте «<x> <y> -> <x + y>»;\n- создайте отражённую точку «p._replace(y=-p.y)».\nЗатем напечатайте список отражённых точек (print списка) и последней строкой — сколько исходных точек равны кортежу «(0, 0)».\n\nПример ввода:\n2\n1 2\n0 0\nВывод:\n1 2 -> 3\n0 0 -> 0\n[Point(x=1, y=-2), Point(x=0, y=0)]\n1", "lang": "python", "starter": "from typing import NamedTuple\n", "solution": "from typing import NamedTuple\n\n\nclass Point(NamedTuple):\n    x: int\n    y: int\n\n\nn = int(input())\npoints = []\nfor _ in range(n):\n    a, b = map(int, input().split())\n    points.append(Point(a, b))\n\nmirrored = []\nfor p in points:\n    x, y = p\n    print(f\"{x} {y} -> {x + y}\")\n    mirrored.append(p._replace(y=-p.y))\nprint(mirrored)\nprint(sum(1 for p in points if p == (0, 0)))", "method": "NamedTuple неизменяем и остаётся кортежем: распаковка и сравнение с «(0, 0)» работают «из коробки». Dataclass по умолчанию изменяем, не распаковывается и с кортежем не равен. Метод «_replace» — аналог «dataclasses.replace»: возвращает новый кортеж. Выбирайте NamedTuple для лёгких неизменяемых записей, совместимых с кортежами, а dataclass — когда нужны изменяемость, методы, наследование и тонкая настройка полей.", "tests": [{"input": "2\n1 2\n0 0", "expected": "1 2 -> 3\n0 0 -> 0\n[Point(x=1, y=-2), Point(x=0, y=0)]\n1"}, {"input": "1\n-3 5", "expected": "-3 5 -> 2\n[Point(x=-3, y=-5)]\n0"}, {"input": "4\n0 0\n0 0\n7 -7\n2 3", "expected": "0 0 -> 0\n0 0 -> 0\n7 -7 -> 0\n2 3 -> 5\n[Point(x=0, y=0), Point(x=0, y=0), Point(x=7, y=7), Point(x=2, y=-3)]\n2"}]},
      {"q": "Итоговая: slots, asdict и вложенные dataclasses. Опишите:\n- «Item» — dataclass с «slots=True», поля «name: str», «price: int», «qty: int», метод «cost()»;\n- «Order» — dataclass с полями «id: int», «items: list[Item] = field(default_factory=list)» и методом «total()».\n\nВвод: число n, затем n строк «номер_заказа товар цена количество» (строки разных заказов перемешаны). Соберите заказы (в порядке первого появления номера). Напечатайте для каждого заказа «заказ <id>: <total>», затем последней строкой — «dataclasses.asdict» заказа с наибольшей суммой (при равенстве — того, что появился раньше), выведенный через «json.dumps(..., ensure_ascii=False)».\n\nПример ввода:\n3\n1 чай 100 2\n2 сок 90 1\n1 мёд 300 1\nВывод:\nзаказ 1: 500\nзаказ 2: 90\n{\"id\": 1, \"items\": [{\"name\": \"чай\", \"price\": 100, \"qty\": 2}, {\"name\": \"мёд\", \"price\": 300, \"qty\": 1}]}", "lang": "python", "starter": "import json\nfrom dataclasses import dataclass, field, asdict\n", "solution": "import json\nfrom dataclasses import dataclass, field, asdict\n\n\n@dataclass(slots=True)\nclass Item:\n    name: str\n    price: int\n    qty: int\n\n    def cost(self):\n        return self.price * self.qty\n\n\n@dataclass\nclass Order:\n    id: int\n    items: list[Item] = field(default_factory=list)\n\n    def total(self):\n        return sum(item.cost() for item in self.items)\n\n\norders = {}\nn = int(input())\nfor _ in range(n):\n    oid, name, price, qty = input().split()\n    oid = int(oid)\n    if oid not in orders:\n        orders[oid] = Order(oid)\n    orders[oid].items.append(Item(name, int(price), int(qty)))\nfor o in orders.values():\n    print(f\"заказ {o.id}: {o.total()}\")\nbest = max(orders.values(), key=lambda o: o.total())\nprint(json.dumps(asdict(best), ensure_ascii=False))", "method": "«slots=True» создаёт класс со «__slots__»: объекты Item экономят память и не позволяют завести опечаточный атрибут. «asdict» рекурсивно превращает dataclass и вложенные в него dataclass-объекты (в том числе внутри списков) в словари, которые json умеет сериализовать. «max» возвращает первый из равных максимумов, что даёт нужное правило при равенстве.", "tests": [{"input": "3\n1 чай 100 2\n2 сок 90 1\n1 мёд 300 1", "expected": "заказ 1: 500\nзаказ 2: 90\n{\"id\": 1, \"items\": [{\"name\": \"чай\", \"price\": 100, \"qty\": 2}, {\"name\": \"мёд\", \"price\": 300, \"qty\": 1}]}"}, {"input": "1\n7 хлеб 40 1", "expected": "заказ 7: 40\n{\"id\": 7, \"items\": [{\"name\": \"хлеб\", \"price\": 40, \"qty\": 1}]}"}, {"input": "4\n5 a 10 10\n3 b 100 1\n3 c 1 1\n5 d 1 1", "expected": "заказ 5: 101\nзаказ 3: 101\n{\"id\": 5, \"items\": [{\"name\": \"a\", \"price\": 10, \"qty\": 10}, {\"name\": \"d\", \"price\": 1, \"qty\": 1}]}"}]}
    ],
    quiz: [
      {"q": "Какие методы «@dataclass» генерирует по умолчанию (без параметров)?", "o": ["Только __init__", "__init__, __repr__ и __eq__", "__init__, __repr__, __eq__ и __lt__", "__init__, __hash__ и __str__"], "a": 1, "e": "По умолчанию init=True, repr=True, eq=True. Методы сравнения порядка появляются только с order=True."},
      {"q": "Что произойдёт при объявлении поля «tags: list = []» в dataclass?", "o": ["Каждый объект получит свой список", "Все объекты разделят один список", "Возникнет ValueError: изменяемое значение по умолчанию запрещено", "Поле станет атрибутом класса и не попадёт в __init__"], "a": 2, "e": "dataclass защищает от общей изменяемой ссылки и требует field(default_factory=list)."},
      {"q": "Зачем нужен параметр «default_factory» у «field()»?", "o": ["Чтобы вызвать функцию и получить новое значение по умолчанию для каждого объекта", "Чтобы запретить изменение поля", "Чтобы исключить поле из repr", "Чтобы задать тип поля"], "a": 0, "e": "Фабрика (list, dict, lambda: ...) вызывается при создании каждого объекта, поэтому значения не разделяются."},
      {"q": "Что даёт «@dataclass(frozen=True)»?", "o": ["Объект нельзя скопировать", "Поля нельзя читать снаружи", "Класс нельзя наследовать", "Присваивание полям бросает FrozenInstanceError, а объект становится хешируемым"], "a": 3, "e": "frozen генерирует __setattr__/__delattr__ с ошибкой и вместе с eq — __hash__ по полям."},
      {"q": "Поле объявлено как «title: str = field(compare=False)» в классе с «order=True». Что это значит?", "o": ["title не будет в __init__", "title не учитывается в ==, <, > и других сравнениях", "title нельзя менять", "title не печатается в repr"], "a": 1, "e": "compare=False исключает поле из кортежа, по которому работают __eq__ и методы порядка."},
      {"q": "Чем поле «InitVar[str]» отличается от обычного поля?", "o": ["Оно передаётся в __init__ и __post_init__, но не сохраняется как атрибут объекта", "Оно не передаётся в __init__", "Оно становится атрибутом класса", "Оно обязательно должно иметь значение по умолчанию"], "a": 0, "e": "InitVar — псевдополе только для инициализации: его получает __post_init__, в объекте и repr его нет."},
      {"q": "Когда вызывается «__post_init__»?", "o": ["Перед __init__", "При каждом изменении поля", "В конце сгенерированного __init__, после присвоения полей", "При вызове repr"], "a": 2, "e": "Сгенерированный __init__ сначала присваивает поля, затем вызывает __post_init__ — там удобно проверять и вычислять."},
      {"q": "Базовый dataclass имеет поле «x: int = 0». Наследник добавляет поле «y: int» без значения по умолчанию. Что произойдёт?", "o": ["Всё работает, y станет первым параметром", "TypeError: поле без значения по умолчанию идёт после поля со значением", "y автоматически получит значение 0", "Поле y будет проигнорировано"], "a": 1, "e": "Поля наследника добавляются после полей родителя. Решения: дать y значение по умолчанию или использовать kw_only=True."},
      {"q": "Что даёт «@dataclass(slots=True)»?", "o": ["Объекты становятся неизменяемыми", "Появляется сортировка", "Поля становятся приватными", "Класс получает __slots__: меньше памяти и нельзя добавить новый атрибут"], "a": 3, "e": "slots=True создаёт класс со __slots__ вместо __dict__ — экономия памяти и защита от опечаток в именах атрибутов."},
      {"q": "Чем «typing.NamedTuple» отличается от обычного dataclass?", "o": ["NamedTuple изменяем, dataclass — нет", "NamedTuple не поддерживает значения по умолчанию", "NamedTuple — неизменяемый кортеж: распаковывается, индексируется и равен обычному кортежу с теми же значениями", "Ничем, это синонимы"], "a": 2, "e": "NamedTuple наследует tuple. Dataclass по умолчанию изменяем, не индексируется и с кортежем не равен."}
    ]
  },
  {
    id: "oop-63",
    body: `## Зачем нужны перечисления
В программах постоянно встречаются величины, которые принимают значения из **фиксированного набора**: день недели, статус заказа, цвет светофора, уровень логирования, права доступа. Новички обычно кодируют их строками или числами:

\`\`\`python
status = "paid"
if status == "payed":      # опечатка — условие просто никогда не выполнится
    print("отправляем")
\`\`\`

Такие «магические» строки и числа опасны: опечатку никто не заметит, IDE не подскажет список допустимых значений, а число \`2\` в коде ничего не говорит читателю. **Перечисление (enumeration, enum)** — это тип, у которого есть конечный набор именованных значений-констант. Модуль \`enum\` стандартной библиотеки даёт для этого классы \`Enum\`, \`IntEnum\`, \`StrEnum\`, \`Flag\`, \`IntFlag\` и вспомогательные инструменты.

## Enum
Перечисление объявляется как класс-наследник \`Enum\`. Каждый атрибут класса становится **членом перечисления** (member).

\`\`\`python
from enum import Enum

class Color(Enum):
    RED = 1
    GREEN = 2
    BLUE = 3

print(Color.RED)            # Color.RED
print(repr(Color.RED))      # <Color.RED: 1>
print(Color.RED.name)       # RED
print(Color.RED.value)      # 1
print(type(Color.RED))      # <enum 'Color'>
print(isinstance(Color.GREEN, Color))   # True
\`\`\`

У каждого члена есть \`name\` (имя-строка) и \`value\` (значение). Члены — это **единственные экземпляры** своего класса: создать новый «цвет» вызовом \`Color()\` нельзя, а сравнивать члены можно и через \`==\`, и через \`is\`.

### Доступ к членам
\`\`\`python
print(Color(2))             # Color.GREEN — по значению
print(Color["BLUE"])        # Color.BLUE — по имени
print(Color.RED is Color(1))   # True

try:
    Color(7)
except ValueError as e:
    print(e)                # 7 is not a valid Color
\`\`\`

Поиск по значению \`Color(x)\` удобен при чтении данных из файла или базы, по имени \`Color["X"]\` — при разборе конфигурации. Несуществующее имя даёт \`KeyError\`.

### Перебор, длина, проверка принадлежности
Класс перечисления итерируемый: члены перебираются в порядке объявления.

\`\`\`python
for c in Color:
    print(c.name, c.value)
# RED 1
# GREEN 2
# BLUE 3

print(len(Color))               # 3
print(Color.RED in Color)       # True
print([c.name for c in Color])  # ['RED', 'GREEN', 'BLUE']
\`\`\`

### Сравнение
Члены обычного \`Enum\` **не равны** своим значениям и не поддерживают \`<\`, \`>\`:

\`\`\`python
print(Color.RED == 1)           # False
print(Color.RED == Color.RED)   # True
# Color.RED < Color.BLUE        # TypeError
\`\`\`

Это сделано намеренно: цвет — не число, и случайное сравнение со строкой или числом должно давать \`False\`, а не «случайно совпадать». Члены хешируемы, поэтому их можно использовать как ключи словарей.

### Методы и свойства в перечислении
Enum — это класс, в нём можно определять методы. Внутри метода \`self\` — конкретный член.

\`\`\`python
class Planet(Enum):
    MERCURY = (3.303e23, 2.4397e6)
    EARTH = (5.976e24, 6.37814e6)

    def __init__(self, mass, radius):
        self.mass = mass
        self.radius = radius

    def gravity(self):
        G = 6.673e-11
        return G * self.mass / self.radius ** 2

print(round(Planet.EARTH.gravity(), 2))   # 9.8
print(Planet.EARTH.value)                 # (5.976e+24, 6378140.0)
\`\`\`

Если значение — кортеж, а в классе определён \`__init__\`, элементы кортежа передаются в него как аргументы. Методы делают перечисление «умным»: логика, относящаяся к значениям, живёт рядом с ними.

### Псевдонимы
Если два имени имеют одинаковое значение, второе становится **псевдонимом** (alias) первого, а не отдельным членом:

\`\`\`python
class Status(Enum):
    ACTIVE = 1
    ENABLED = 1          # псевдоним ACTIVE
    BLOCKED = 2

print(Status.ENABLED)            # Status.ACTIVE
print(list(Status))              # [<Status.ACTIVE: 1>, <Status.BLOCKED: 2>]
print(list(Status.__members__))  # ['ACTIVE', 'ENABLED', 'BLOCKED']
\`\`\`

Перебор пропускает псевдонимы, а словарь \`__members__\` содержит все имена.

### Перечисления нельзя наследовать «с членами»
От перечисления, в котором уже есть члены, наследоваться нельзя (\`TypeError: ... cannot extend ...\`). Можно только создать базовый Enum **без членов**, но с общими методами, и наследовать от него.

### Функциональный API
Перечисление можно создать и без оператора \`class\` — вызовом \`Enum(имя, члены)\`. Члены передают строкой с именами, списком имён или списком пар «имя — значение». Это удобно, когда набор значений известен только во время работы программы (например, прочитан из файла).

\`\`\`python
Animal = Enum("Animal", "CAT DOG")
print(list(Animal))          # [<Animal.CAT: 1>, <Animal.DOG: 2>]

Grade = Enum("Grade", [("A", 5), ("B", 4), ("C", 3)])
print(Grade(4).name)         # B
\`\`\`

## auto()
Часто конкретные значения неважны — важны только имена. Функция \`auto()\` подставляет значения автоматически. Для \`Enum\` это 1, 2, 3, … (точнее, «последнее значение + 1»).

\`\`\`python
from enum import Enum, auto

class Direction(Enum):
    NORTH = auto()
    EAST = auto()
    SOUTH = auto()
    WEST = auto()

print([d.value for d in Direction])   # [1, 2, 3, 4]
\`\`\`

Поведение \`auto()\` задаётся методом \`_generate_next_value_(name, start, count, last_values)\`. Его можно переопределить — например, чтобы значением было имя в нижнем регистре:

\`\`\`python
class Lang(Enum):
    @staticmethod
    def _generate_next_value_(name, start, count, last_values):
        return name.lower()

    PYTHON = auto()
    GO = auto()

print(Lang.GO.value)   # go
\`\`\`

Метод \`_generate_next_value_\` должен быть определён **до** членов. Для \`StrEnum\` \`auto()\` уже даёт имя в нижнем регистре, а для \`Flag\` — степени двойки 1, 2, 4, 8, …

## unique()
Псевдонимы бывают полезны, но чаще повтор значения — ошибка копирования. Декоратор \`@unique\` запрещает псевдонимы: при их наличии класс не создастся.

\`\`\`python
from enum import Enum, unique

try:
    @unique
    class Mistake(Enum):
        ONE = 1
        TWO = 2
        THREE = 2
except ValueError as e:
    print(e)   # duplicate values found in <enum 'Mistake'>: THREE -> TWO
\`\`\`

## verify()
Начиная с Python 3.11 есть более общий декоратор \`@verify(...)\`, который проверяет перечисление по набору правил из \`enum.EnumCheck\`:
- \`UNIQUE\` — нет псевдонимов (то же, что \`@unique\`);
- \`CONTINUOUS\` — целые значения идут подряд без пропусков;
- \`NAMED_FLAGS\` — для \`Flag\`: каждый составной флаг состоит только из именованных одиночных флагов.

\`\`\`python
from enum import Enum, verify, UNIQUE, CONTINUOUS

@verify(UNIQUE, CONTINUOUS)
class Level(Enum):
    LOW = 1
    MID = 2
    HIGH = 3

print(len(Level))   # 3

try:
    @verify(CONTINUOUS)
    class Gap(Enum):
        A = 1
        B = 2
        D = 4
except ValueError as e:
    print("ошибка:", e)   # ошибка: invalid enum 'Gap': missing values 3
\`\`\`

## IntEnum
\`IntEnum\` — перечисление, члены которого **являются целыми числами** (\`IntEnum\` наследует \`int\`). Их можно сравнивать с числами, складывать, использовать как индексы.

\`\`\`python
from enum import IntEnum

class Priority(IntEnum):
    LOW = 1
    NORMAL = 2
    HIGH = 3

print(Priority.HIGH == 3)             # True
print(Priority.LOW < Priority.HIGH)   # True
print(Priority.NORMAL + 10)           # 12
print(sorted([Priority.HIGH, Priority.LOW]))   # [<Priority.LOW: 1>, <Priority.HIGH: 3>]
print(Priority(2).name)               # NORMAL
print(str(Priority.HIGH))             # 3
print(f"{Priority.HIGH}")             # 3
\`\`\`

\`IntEnum\` полезен, когда надо работать с внешним кодом, который ожидает числа (коды HTTP, протоколы, старые API), или когда нужны сравнения. Цена — меньше защиты: \`Priority.HIGH == 3\` истинно, и перечисление можно случайно смешать с другими числами. Если такие свойства не нужны, выбирайте обычный \`Enum\`.

## StrEnum
\`StrEnum\` (Python 3.11+) — члены являются **строками**. С \`auto()\` значением становится имя в нижнем регистре.

\`\`\`python
from enum import StrEnum, auto

class Method(StrEnum):
    GET = auto()
    POST = auto()
    DELETE = "delete"

print(Method.GET.value)        # get
print(Method.POST == "post")   # True
print(f"метод: {Method.POST}") # метод: post
print(Method("delete").name)   # DELETE
print(Method.GET.upper())      # GET — работают все методы str
\`\`\`

\`StrEnum\` удобен для значений, которые записываются в JSON, базы данных, URL и конфигурации: член можно передать туда, где ожидается строка, и он будет выглядеть как обычная строка.

## Flag
\`Flag\` — перечисление для **битовых флагов**, которые можно объединять. Значения — степени двойки (их и даёт \`auto()\`), а операторы \`|\`, \`&\`, \`^\`, \`~\` создают комбинации.

\`\`\`python
from enum import Flag, auto

class Perm(Flag):
    READ = auto()      # 1
    WRITE = auto()     # 2
    EXEC = auto()      # 4

rw = Perm.READ | Perm.WRITE
print(rw)                       # Perm.READ|WRITE
print(rw.value)                 # 3
print(Perm.WRITE in rw)         # True
print(Perm.EXEC in rw)          # False
print(bool(rw & Perm.EXEC))     # False
print([p.name for p in rw])     # ['READ', 'WRITE']
print(~Perm.READ)               # Perm.WRITE|EXEC
print(Perm(0))                  # Perm(0)
print(bool(Perm(0)))            # False
\`\`\`

Основные операции:
- \`a | b\` — объединение (добавить флаг);
- \`a & b\` — пересечение (общие флаги);
- \`a & ~b\` — убрать флаг \`b\`;
- \`flag in combo\` — проверка, что флаг входит в комбинацию;
- \`Perm(5)\` — восстановить комбинацию из числа (например, прочитанного из файла);
- перебор комбинации выдаёт входящие в неё одиночные флаги (Python 3.11+).

Можно объявлять готовые комбинации прямо в классе: \`ALL = READ | WRITE | EXEC\`.

## IntFlag
\`IntFlag\` — то же самое, что \`Flag\`, но члены являются **целыми числами**: их можно смешивать с числами в битовых операциях и сравнивать с \`int\`.

\`\`\`python
from enum import IntFlag

class Mode(IntFlag):
    R = 4
    W = 2
    X = 1

m = Mode.R | Mode.W
print(m == 6)                # True
print(m | 1)                 # 7
print(Mode(5))               # 5
print(repr(Mode(5)))         # <Mode.R|X: 5>
print(Mode(5).name)          # R|X
print(Mode.W in Mode(7))     # True
\`\`\`

Классический пример — права доступа Unix (\`rwx\` = 4+2+1). \`IntFlag\` удобен там, где внешние API требуют число с битовой маской. Обратите внимание: \`str()\` и f-строки у \`IntEnum\` и \`IntFlag\` (с Python 3.11) выводят само число, а \`repr\` — полное описание.

## member и nonmember
Внутри класса-перечисления по умолчанию **каждый** атрибут (кроме функций, дескрипторов и имён вида \`_sunder_\`/\`__dunder__\`) становится членом. Иногда нужно иначе. Python 3.11 добавил два помощника:
- \`nonmember(value)\` — атрибут остаётся **обычным атрибутом класса**, а не членом;
- \`member(value)\` — превратить в член то, что иначе им бы не стало (например, функцию).

\`\`\`python
from enum import Enum, member, nonmember

class Size(Enum):
    S = 1
    M = 2
    L = 3
    MAX_ITEMS = nonmember(10)     # константа, а не размер

print(list(Size))         # [<Size.S: 1>, <Size.M: 2>, <Size.L: 3>]
print(Size.MAX_ITEMS)     # 10
print(type(Size.MAX_ITEMS))   # <class 'int'>
\`\`\`

Без \`nonmember\` константа \`MAX_ITEMS\` стала бы четвёртым размером, и её показывали бы в списке размеров.

\`member\` применяют реже — когда значением члена должна быть функция:

\`\`\`python
class Op(Enum):
    ADD = member(lambda a, b: a + b)
    MUL = member(lambda a, b: a * b)

    def __call__(self, a, b):
        return self.value(a, b)

print(Op.ADD(2, 3), Op.MUL(2, 3))   # 5 6
print([o.name for o in Op])         # ['ADD', 'MUL']
\`\`\`

Без \`member\` лямбды стали бы обычными методами класса, а не членами.

## Практические приёмы
### Enum в match/case
Члены перечисления — хорошие образцы для \`match\`: пишется полное имя через точку.

\`\`\`python
class Light(Enum):
    RED = auto()
    YELLOW = auto()
    GREEN = auto()

def action(light):
    match light:
        case Light.RED:
            return "стоять"
        case Light.YELLOW:
            return "ждать"
        case Light.GREEN:
            return "идти"

print(action(Light.GREEN))   # идти
\`\`\`

### Разбор входных данных
\`\`\`python
text = "yellow"
light = Light[text.upper()]
print(light, light.value)    # Light.YELLOW 2
\`\`\`

## Типичные ошибки
- Сравнение члена обычного \`Enum\` со значением: \`Color.RED == 1\` всегда \`False\`. Сравнивайте с членом или используйте \`.value\`.
- Ожидание, что повтор значения создаст новый член: на самом деле это псевдоним. Используйте \`@unique\`.
- Использование \`IntEnum\`/\`StrEnum\` там, где не нужна совместимость с числами/строками: теряется защита от случайных сравнений.
- Значения \`Flag\`, не являющиеся степенями двойки, — комбинации получаются непредсказуемыми. Используйте \`auto()\`.
- Изменяемые значения членов (списки): значение члена должно быть константой.

## Практические советы
- Используйте Enum вместо «магических» строк и чисел везде, где набор значений фиксирован.
- Если важны только имена — \`auto()\`.
- Для набора независимых опций, которые комбинируются, — \`Flag\`, а не несколько булевых полей.
- Перечисления отлично сочетаются с dataclasses из прошлого урока: поле \`status: Status = Status.NEW\`.
`,
    tasks: [
      {"q": "Enum: доступ к членам. Опишите перечисление «Color» с членами RED = 1, GREEN = 2, BLUE = 3.\n\nВвод: число n, затем n строк. Строка — либо число (значение), либо имя члена в любом регистре. Найдите член: число — через «Color(число)», имя — через «Color[ИМЯ]». Напечатайте «<имя> = <значение>» или «нет такого цвета», если член не найден (перехватите ValueError и KeyError).\n\nПример ввода:\n3\n2\nblue\n7\nВывод:\nGREEN = 2\nBLUE = 3\nнет такого цвета", "lang": "python", "starter": "from enum import Enum\n", "solution": "from enum import Enum\n\n\nclass Color(Enum):\n    RED = 1\n    GREEN = 2\n    BLUE = 3\n\n\nn = int(input())\nfor _ in range(n):\n    s = input().strip()\n    try:\n        if s.lstrip(\"-\").isdigit():\n            c = Color(int(s))\n        else:\n            c = Color[s.upper()]\n    except (ValueError, KeyError):\n        print(\"нет такого цвета\")\n    else:\n        print(f\"{c.name} = {c.value}\")", "method": "«Color(значение)» ищет член по значению и при неудаче бросает ValueError, а «Color[имя]» ищет по имени и бросает KeyError. У каждого члена есть «.name» (строка-имя) и «.value» (значение).", "tests": [{"input": "3\n2\nblue\n7", "expected": "GREEN = 2\nBLUE = 3\nнет такого цвета"}, {"input": "2\nRed\n3", "expected": "RED = 1\nBLUE = 3"}, {"input": "4\n1\nPURPLE\n-1\ngreen", "expected": "RED = 1\nнет такого цвета\nнет такого цвета\nGREEN = 2"}]},
      {"q": "Методы и свойства в Enum. Опишите перечисление «Weekday» с членами MON = 1 … SUN = 7. Добавьте свойство «is_weekend» (True для SAT и SUN) и метод «next()», возвращающий следующий день (после SUN идёт MON).\n\nВвод: имя дня (например, «FRI») и число k. Начиная с этого дня, напечатайте k следующих дней в формате «<имя> выходной» или «<имя> рабочий» (сам начальный день не печатается).\n\nПример ввода:\nFRI\n3\nВывод:\nSAT выходной\nSUN выходной\nMON рабочий", "lang": "python", "starter": "from enum import Enum\n", "solution": "from enum import Enum\n\n\nclass Weekday(Enum):\n    MON = 1\n    TUE = 2\n    WED = 3\n    THU = 4\n    FRI = 5\n    SAT = 6\n    SUN = 7\n\n    @property\n    def is_weekend(self):\n        return self in (Weekday.SAT, Weekday.SUN)\n\n    def next(self):\n        return Weekday(self.value % 7 + 1)\n\n\nday = Weekday[input().strip()]\nk = int(input())\nfor _ in range(k):\n    day = day.next()\n    print(day.name, \"выходной\" if day.is_weekend else \"рабочий\")", "method": "Перечисление — обычный класс, поэтому в нём можно объявлять методы и свойства; внутри них «self» — это конкретный член. Формула «value % 7 + 1» переводит 7 в 1, а остальные значения увеличивает на единицу.", "tests": [{"input": "FRI\n3", "expected": "SAT выходной\nSUN выходной\nMON рабочий"}, {"input": "MON\n1", "expected": "TUE рабочий"}, {"input": "SUN\n9", "expected": "MON рабочий\nTUE рабочий\nWED рабочий\nTHU рабочий\nFRI рабочий\nSAT выходной\nSUN выходной\nMON рабочий\nTUE рабочий"}]},
      {"q": "auto(). Опишите перечисление «Status» с членами NEW, IN_PROGRESS, REVIEW, DONE, значения которых задаёт «auto()». Добавьте метод «advance()»: возвращает следующий статус по порядку объявления, а DONE остаётся DONE.\n\nВвод: число шагов k. Начиная с NEW, сделайте k шагов и после каждого напечатайте «<имя> (<значение>)». Если статус уже DONE и не изменился, напечатайте «<имя> (<значение>) — без изменений».\n\nПример ввода:\n2\nВывод:\nIN_PROGRESS (2)\nREVIEW (3)", "lang": "python", "starter": "from enum import Enum, auto\n", "solution": "from enum import Enum, auto\n\n\nclass Status(Enum):\n    NEW = auto()\n    IN_PROGRESS = auto()\n    REVIEW = auto()\n    DONE = auto()\n\n    def advance(self):\n        members = list(Status)\n        i = members.index(self)\n        return members[min(i + 1, len(members) - 1)]\n\n\nk = int(input())\ns = Status.NEW\nfor _ in range(k):\n    new = s.advance()\n    note = \" — без изменений\" if new is s else \"\"\n    s = new\n    print(f\"{s.name} ({s.value}){note}\")", "method": "«auto()» в обычном Enum выдаёт 1, 2, 3 … в порядке объявления, так что числа не нужно придумывать вручную. «list(Status)» перечисляет члены в порядке объявления — по нему удобно найти следующий. Члены — одиночки, поэтому их сравнивают через «is».", "tests": [{"input": "2", "expected": "IN_PROGRESS (2)\nREVIEW (3)"}, {"input": "5", "expected": "IN_PROGRESS (2)\nREVIEW (3)\nDONE (4)\nDONE (4) — без изменений\nDONE (4) — без изменений"}, {"input": "3", "expected": "IN_PROGRESS (2)\nREVIEW (3)\nDONE (4)"}]},
      {"q": "unique() и функциональный API. Перечисление можно создать вызовом «Enum(\"Code\", [(\"A\", 1), (\"B\", 2)])». Прочитайте описание перечисления и проверьте его декоратором-функцией «unique».\n\nВвод: число n, затем n строк «ИМЯ значение» (значение — целое). Создайте перечисление «Code» функциональным API. Затем:\n- напечатайте имена всех членов через пробел (перебор перечисления не показывает псевдонимы);\n- примените «unique(Code)»: если всё хорошо, напечатайте «уникально», иначе — текст ValueError.\n\nПример ввода:\n3\nOK 200\nSUCCESS 200\nNOT_FOUND 404\nВывод:\nOK NOT_FOUND\nduplicate values found in <enum 'Code'>: SUCCESS -> OK", "lang": "python", "solution": "from enum import Enum, unique\n\nn = int(input())\npairs = []\nfor _ in range(n):\n    name, value = input().split()\n    pairs.append((name, int(value)))\nCode = Enum(\"Code\", pairs)\nprint(\" \".join(c.name for c in Code))\ntry:\n    unique(Code)\nexcept ValueError as e:\n    print(e)\nelse:\n    print(\"уникально\")", "method": "Если два имени получают одно значение, второе становится псевдонимом первого и при переборе не появляется. «@unique» — обычная функция-декоратор: её можно вызвать и как «unique(Code)». Она бросает ValueError со списком псевдонимов вида «ПСЕВДОНИМ -> ОРИГИНАЛ».", "tests": [{"input": "3\nOK 200\nSUCCESS 200\nNOT_FOUND 404", "expected": "OK NOT_FOUND\nduplicate values found in <enum 'Code'>: SUCCESS -> OK"}, {"input": "2\nA 1\nB 2", "expected": "A B\nуникально"}, {"input": "4\nX 1\nY 1\nZ 2\nW 2", "expected": "X Z\nduplicate values found in <enum 'Code'>: Y -> X, W -> Z"}]},
      {"q": "verify(). Проверьте перечисление уровней правилами «UNIQUE» и «CONTINUOUS» из модуля enum.\n\nВвод: число n, затем n строк «ИМЯ значение». Создайте «Level = Enum(\"Level\", пары)». Затем по очереди проверьте:\n- «verify(UNIQUE)(Level)» — напечатайте «UNIQUE: ok» или «UNIQUE: ошибка»;\n- «verify(CONTINUOUS)(Level)» — напечатайте «CONTINUOUS: ok» или «CONTINUOUS: ошибка».\nПоследней строкой напечатайте минимальное и максимальное значение членов через пробел.\n\nПример ввода:\n3\nLOW 1\nMID 2\nHIGH 4\nВывод:\nUNIQUE: ok\nCONTINUOUS: ошибка\n1 4", "lang": "python", "starter": "from enum import Enum, verify, UNIQUE, CONTINUOUS\n", "solution": "from enum import Enum, verify, UNIQUE, CONTINUOUS\n\nn = int(input())\npairs = []\nfor _ in range(n):\n    name, value = input().split()\n    pairs.append((name, int(value)))\nLevel = Enum(\"Level\", pairs)\n\nfor rule, title in ((UNIQUE, \"UNIQUE\"), (CONTINUOUS, \"CONTINUOUS\")):\n    try:\n        verify(rule)(Level)\n    except ValueError:\n        print(f\"{title}: ошибка\")\n    else:\n        print(f\"{title}: ok\")\n\nvalues = [m.value for m in Level]\nprint(min(values), max(values))", "method": "«verify(...)» принимает правила из «EnumCheck» и возвращает декоратор, поэтому его можно применить и к готовому классу: «verify(rule)(Level)». UNIQUE запрещает псевдонимы, CONTINUOUS требует, чтобы целые значения шли без пропусков. При нарушении бросается ValueError.", "tests": [{"input": "3\nLOW 1\nMID 2\nHIGH 4", "expected": "UNIQUE: ok\nCONTINUOUS: ошибка\n1 4"}, {"input": "4\nA 5\nB 6\nC 7\nD 8", "expected": "UNIQUE: ok\nCONTINUOUS: ok\n5 8"}, {"input": "3\nX 1\nY 1\nZ 3", "expected": "UNIQUE: ошибка\nCONTINUOUS: ошибка\n1 3"}]},
      {"q": "IntEnum. Опишите «Priority(IntEnum)» с членами LOW = 1, NORMAL = 2, HIGH = 3, CRITICAL = 4. Члены IntEnum — это целые числа: их можно сравнивать и складывать.\n\nВвод: число n, затем n строк «ПРИОРИТЕТ название задачи». Напечатайте задачи, отсортированные по убыванию приоритета (при равенстве — в порядке ввода), в формате «[<имя приоритета>] <название>». Затем напечатайте «сумма: <сумма приоритетов>» и «срочных: <число задач с приоритетом >= 3>» (сравнивайте с числом 3).\n\nПример ввода:\n3\nLOW почта\nCRITICAL сервер упал\nNORMAL отчёт\nВывод:\n[CRITICAL] сервер упал\n[NORMAL] отчёт\n[LOW] почта\nсумма: 7\nсрочных: 1", "lang": "python", "starter": "from enum import IntEnum\n", "solution": "from enum import IntEnum\n\n\nclass Priority(IntEnum):\n    LOW = 1\n    NORMAL = 2\n    HIGH = 3\n    CRITICAL = 4\n\n\nn = int(input())\ntasks = []\nfor _ in range(n):\n    p, title = input().split(maxsplit=1)\n    tasks.append((Priority[p], title))\nfor p, title in sorted(tasks, key=lambda t: t[0], reverse=True):\n    print(f\"[{p.name}] {title}\")\nprint(f\"сумма: {sum(p for p, _ in tasks)}\")\nprint(f\"срочных: {sum(1 for p, _ in tasks if p >= 3)}\")", "method": "IntEnum наследует int, поэтому «p >= 3», «sum(...)» и сортировка работают как с числами. Сортировка с «reverse=True» тоже устойчива: равные элементы сохраняют исходный порядок. Для печати используем «p.name», потому что str() у IntEnum даёт число.", "tests": [{"input": "3\nLOW почта\nCRITICAL сервер упал\nNORMAL отчёт", "expected": "[CRITICAL] сервер упал\n[NORMAL] отчёт\n[LOW] почта\nсумма: 7\nсрочных: 1"}, {"input": "1\nHIGH обзор кода", "expected": "[HIGH] обзор кода\nсумма: 3\nсрочных: 1"}, {"input": "4\nHIGH a\nLOW b\nHIGH c\nCRITICAL d", "expected": "[CRITICAL] d\n[HIGH] a\n[HIGH] c\n[LOW] b\nсумма: 11\nсрочных: 3"}]},
      {"q": "StrEnum. Опишите «Method(StrEnum)» с членами GET, POST, PUT, DELETE, значения которых задаёт «auto()» (получатся строки в нижнем регистре).\n\nВвод: число n, затем n строк запросов «метод путь» (метод в любом регистре). Неизвестные методы пропускайте, но посчитайте. Напечатайте для каждого метода, по порядку объявления, «<метод>: <число запросов>» (через f-строку с самим членом — получится значение), затем «неизвестных: <число>».\n\nПример ввода:\n3\nGET /\npost /login\nPATCH /x\nВывод:\nget: 1\npost: 1\nput: 0\ndelete: 0\nнеизвестных: 1", "lang": "python", "starter": "from enum import StrEnum, auto\n", "solution": "from enum import StrEnum, auto\n\n\nclass Method(StrEnum):\n    GET = auto()\n    POST = auto()\n    PUT = auto()\n    DELETE = auto()\n\n\ncounts = {m: 0 for m in Method}\nunknown = 0\nn = int(input())\nfor _ in range(n):\n    method, path = input().split()\n    try:\n        m = Method(method.lower())\n    except ValueError:\n        unknown += 1\n    else:\n        counts[m] += 1\nfor m in Method:\n    print(f\"{m}: {counts[m]}\")\nprint(f\"неизвестных: {unknown}\")", "method": "В StrEnum «auto()» даёт имя члена в нижнем регистре, а f-строка и str() выводят само значение. «Method(строка)» находит член по значению или бросает ValueError — удобная проверка входных данных.", "tests": [{"input": "3\nGET /\npost /login\nPATCH /x", "expected": "get: 1\npost: 1\nput: 0\ndelete: 0\nнеизвестных: 1"}, {"input": "4\ndelete /a\nDELETE /b\nput /c\nget /d", "expected": "get: 1\npost: 0\nput: 1\ndelete: 2\nнеизвестных: 0"}, {"input": "2\nHEAD /\nOPTIONS /", "expected": "get: 0\npost: 0\nput: 0\ndelete: 0\nнеизвестных: 2"}]},
      {"q": "Flag. Опишите «Perm(Flag)» с членами READ, WRITE, EXEC (значения — «auto()»). Права пользователя изначально пустые: «Perm(0)».\n\nВвод: число n, затем n команд:\n- «grant ИМЯ» — добавить право (|);\n- «revoke ИМЯ» — убрать право (& ~);\n- «check ИМЯ» — напечатать «да» или «нет» (оператор in).\nВ конце напечатайте имена текущих прав через «+» в порядке объявления (или «нет прав») и числовое значение комбинации в формате «<имена> (<value>)».\n\nПример ввода:\n4\ngrant READ\ngrant EXEC\ncheck WRITE\nrevoke READ\nВывод:\nнет\nEXEC (4)", "lang": "python", "starter": "from enum import Flag, auto\n", "solution": "from enum import Flag, auto\n\n\nclass Perm(Flag):\n    READ = auto()\n    WRITE = auto()\n    EXEC = auto()\n\n\nperms = Perm(0)\nn = int(input())\nfor _ in range(n):\n    cmd, name = input().split()\n    p = Perm[name]\n    if cmd == \"grant\":\n        perms |= p\n    elif cmd == \"revoke\":\n        perms &= ~p\n    else:\n        print(\"да\" if p in perms else \"нет\")\nnames = \"+\".join(p.name for p in Perm if p in perms) or \"нет прав\"\nprint(f\"{names} ({perms.value})\")", "method": "Значения «auto()» у Flag — степени двойки (1, 2, 4), поэтому каждый член — отдельный бит. «|» включает бит, «& ~p» выключает, «p in perms» проверяет. Пустая комбинация «Perm(0)» ложна, а пустая строка от join заменяется через «or».", "tests": [{"input": "4\ngrant READ\ngrant EXEC\ncheck WRITE\nrevoke READ", "expected": "нет\nEXEC (4)"}, {"input": "5\ngrant WRITE\ngrant READ\ngrant EXEC\ncheck EXEC\ncheck READ", "expected": "да\nда\nREAD+WRITE+EXEC (7)"}, {"input": "3\ngrant READ\nrevoke READ\ncheck READ", "expected": "нет\nнет прав (0)"}]},
      {"q": "IntFlag. Права Unix: опишите «Mode(IntFlag)» с членами R = 4, W = 2, X = 1. Члены IntFlag — числа, поэтому «Mode(число)» даёт комбинацию, а с числами можно делать битовые операции.\n\nВвод: строка из трёх цифр 0–7 (например, «754» — права владельца, группы и остальных). Для каждой цифры d создайте «Mode(d)» и постройте строку из трёх символов: «r» если R входит в комбинацию, иначе «-»; так же «w» и «x». Напечатайте полную строку прав (9 символов). Второй строкой напечатайте «общие: <строка>» — права, которые есть у всех трёх (побитовое & трёх комбинаций, тоже в виде трёх символов).\n\nПример ввода:\n754\nВывод:\nrwxr-xr--\nобщие: r--", "lang": "python", "starter": "from enum import IntFlag\n", "solution": "from enum import IntFlag\n\n\nclass Mode(IntFlag):\n    R = 4\n    W = 2\n    X = 1\n\n\ndef to_text(mode):\n    return \"\".join(ch if flag in mode else \"-\" for ch, flag in ((\"r\", Mode.R), (\"w\", Mode.W), (\"x\", Mode.X)))\n\n\nmodes = [Mode(int(d)) for d in input().strip()]\nprint(\"\".join(to_text(m) for m in modes))\ncommon = modes[0] & modes[1] & modes[2]\nprint(f\"общие: {to_text(common)}\")", "method": "«Mode(5)» восстанавливает комбинацию R|X из числа — так обычно читают битовые маски из файлов и системных API. «flag in mode» проверяет бит, а «&» оставляет только общие биты. Поскольку IntFlag — это int, результат операций можно сравнивать и с обычными числами.", "tests": [{"input": "754", "expected": "rwxr-xr--\nобщие: r--"}, {"input": "777", "expected": "rwxrwxrwx\nобщие: rwx"}, {"input": "640", "expected": "rw-r-----\nобщие: ---"}]},
      {"q": "member и nonmember. Опишите перечисление «Op» — калькулятор:\n- ADD, SUB, MUL — члены, значения которых — функции двух аргументов (оберните лямбды в «member(...)»);\n- SYMBOLS = nonmember({\"ADD\": \"+\", \"SUB\": \"-\", \"MUL\": \"*\"}) — обычный атрибут класса, не член;\n- метод «__call__(self, a, b)», вызывающий «self.value(a, b)».\n\nВвод: число n, затем n строк «ОПЕРАЦИЯ a b» (целые). Для каждой напечатайте «<a> <символ> <b> = <результат>». Если операции нет, напечатайте «неизвестная операция <имя>». Последней строкой напечатайте количество членов перечисления: «членов: <len(Op)>».\n\nПример ввода:\n2\nADD 2 3\nDIV 1 1\nВывод:\n2 + 3 = 5\nнеизвестная операция DIV\nчленов: 3", "lang": "python", "starter": "from enum import Enum, member, nonmember\n", "solution": "from enum import Enum, member, nonmember\n\n\nclass Op(Enum):\n    ADD = member(lambda a, b: a + b)\n    SUB = member(lambda a, b: a - b)\n    MUL = member(lambda a, b: a * b)\n    SYMBOLS = nonmember({\"ADD\": \"+\", \"SUB\": \"-\", \"MUL\": \"*\"})\n\n    def __call__(self, a, b):\n        return self.value(a, b)\n\n\nn = int(input())\nfor _ in range(n):\n    name, a, b = input().split()\n    a, b = int(a), int(b)\n    try:\n        op = Op[name]\n    except KeyError:\n        print(f\"неизвестная операция {name}\")\n        continue\n    print(f\"{a} {Op.SYMBOLS[name]} {b} = {op(a, b)}\")\nprint(f\"членов: {len(Op)}\")", "method": "Функции внутри класса обычно становятся методами, поэтому лямбды нужно явно сделать членами через «member». Словарь SYMBOLS, наоборот, стал бы членом, но «nonmember» оставляет его обычным атрибутом: «len(Op)» равно 3, а «Op.SYMBOLS» — просто словарь. Попытка «Op[\"SYMBOLS\"]» тоже даст KeyError — это не член.", "tests": [{"input": "2\nADD 2 3\nDIV 1 1", "expected": "2 + 3 = 5\nнеизвестная операция DIV\nчленов: 3"}, {"input": "3\nMUL 6 7\nSUB 1 10\nADD -5 5", "expected": "6 * 7 = 42\n1 - 10 = -9\n-5 + 5 = 0\nчленов: 3"}, {"input": "2\nSYMBOLS 1 2\nMUL 0 9", "expected": "неизвестная операция SYMBOLS\n0 * 9 = 0\nчленов: 3"}]}
    ],
    quiz: [
      {"q": "Что выведет «print(Color.RED == 1)», если «class Color(Enum): RED = 1»?", "o": ["True", "False", "TypeError", "1"], "a": 1, "e": "Члены обычного Enum не равны своим значениям. Сравнивайте с членом или используйте Color.RED.value == 1."},
      {"q": "Как получить член перечисления по его имени, записанному в строке s?", "o": ["Color[s]", "Color(s)", "Color.get(s)", "Color.name(s)"], "a": 0, "e": "Квадратные скобки ищут по имени (KeyError при неудаче), круглые — по значению (ValueError)."},
      {"q": "Что произойдёт, если в Enum два имени получат одно и то же значение (без декоратора)?", "o": ["Ошибка при создании класса", "Второе значение увеличится на 1", "Будут два независимых члена", "Второе имя станет псевдонимом первого члена"], "a": 3, "e": "Повтор значения создаёт псевдоним. Чтобы это запретить, используют @unique или @verify(UNIQUE)."},
      {"q": "Какие значения выдаёт auto() в StrEnum?", "o": ["1, 2, 3 …", "Степени двойки", "Имя члена в нижнем регистре", "Имя члена как есть"], "a": 2, "e": "В StrEnum auto() возвращает name.lower(). В обычном Enum — 1, 2, 3, во Flag — степени двойки."},
      {"q": "Чем IntEnum отличается от Enum?", "o": ["Члены IntEnum являются целыми числами: их можно сравнивать и складывать с int", "IntEnum хранит только положительные числа", "IntEnum не поддерживает auto()", "Ничем"], "a": 0, "e": "IntEnum наследует int, поэтому Priority.HIGH == 3 истинно. Плата — меньше защиты от случайного смешения с числами."},
      {"q": "Как убрать флаг WRITE из комбинации p типа Flag?", "o": ["p - Perm.WRITE", "p & ~Perm.WRITE", "p | ~Perm.WRITE", "del p.WRITE"], "a": 1, "e": "& ~flag оставляет все биты, кроме указанного. | добавляет флаг, in проверяет его наличие."},
      {"q": "Что проверяет «@verify(CONTINUOUS)»?", "o": ["Что нет псевдонимов", "Что значения — степени двойки", "Что все члены имеют имена в верхнем регистре", "Что целые значения идут подряд без пропусков"], "a": 3, "e": "CONTINUOUS требует непрерывного диапазона; UNIQUE — отсутствия псевдонимов; NAMED_FLAGS — для Flag."},
      {"q": "Зачем нужен «nonmember(...)» внутри Enum?", "o": ["Чтобы атрибут остался обычным атрибутом класса и не стал членом", "Чтобы сделать член приватным", "Чтобы удалить член", "Чтобы превратить функцию в член"], "a": 0, "e": "Без nonmember любой простой атрибут (константа, словарь) стал бы членом перечисления."},
      {"q": "Чем IntFlag отличается от Flag?", "o": ["IntFlag не поддерживает операцию |", "Члены IntFlag — целые числа, их можно смешивать с int в битовых операциях", "IntFlag допускает только одно значение", "IntFlag нельзя перебирать"], "a": 1, "e": "IntFlag наследует int: Mode.R | 1 и сравнение с числом работают. Flag с числами напрямую не смешивается."},
      {"q": "Что делает «member(...)» в теле перечисления?", "o": ["Объявляет обычный метод", "Создаёт псевдоним", "Превращает в член то, что иначе им бы не стало, например функцию", "Проверяет уникальность значений"], "a": 2, "e": "Функции в классе становятся методами; member(lambda ...) делает функцию значением члена."}
    ]
  }
]);
