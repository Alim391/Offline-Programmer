// ООП в Python: наследование, полиморфизм.
addLessons("oop", [
  {
    "id": "oop-57",
    "body": "## Зачем нужно наследование\nПредставьте, что вы пишете программу для зоопарка. У вас есть классы `Lion`, `Parrot`, `Snake`. У каждого животного есть имя, возраст, метод `eat()` и метод `info()`. Если описывать каждый класс с нуля, одни и те же строки кода будут повторяться три раза, а исправлять ошибку придётся в трёх местах.\n\n**Наследование** позволяет создать новый класс на основе существующего: новый класс автоматически получает все атрибуты и методы старого, а дальше может добавить свои или изменить унаследованные. Это один из главных принципов ООП наряду с инкапсуляцией (прошлый урок) и полиморфизмом (следующий урок).\n\nНаследование описывает отношение **«является»** (is-a): лев является животным, менеджер является сотрудником, квадрат является фигурой. Если такую фразу сказать нельзя («двигатель является машиной» — нет), наследование, скорее всего, выбрано неправильно — тогда используют **композицию**: объект хранит другой объект в атрибуте («машина имеет двигатель»).\n\n## Базовые классы\n**Базовый класс** (родительский, суперкласс) — класс, от которого наследуются другие. В нём собирают то, что общее для всех потомков.\n\n```python\nclass Animal:\n    def __init__(self, name, age):\n        self.name = name\n        self.age = age\n\n    def eat(self):\n        return f\"{self.name} ест\"\n\n    def info(self):\n        return f\"{self.name}, {self.age} лет\"\n```\n\nБазовый класс — самый обычный класс. Его можно использовать и сам по себе: `Animal(\"Безымянный\", 1)`. Если же создавать объекты базового класса бессмысленно (как «просто фигуру» без формы), его делают абстрактным — об этом будет отдельный урок.\n\nВ Python **все классы** в итоге наследуются от встроенного класса `object`. Запись `class Animal:` равносильна `class Animal(object):`. Именно от `object` приходят методы вроде `__init__`, `__str__`, `__eq__`, которые есть у любого объекта.\n\n## Дочерние классы\n**Дочерний класс** (подкласс, наследник) указывает родителя в скобках после имени:\n\n```python\nclass Lion(Animal):\n    def roar(self):\n        return f\"{self.name}: Р-р-р!\"\n\n\nleo = Lion(\"Лео\", 5)        # __init__ унаследован от Animal\nprint(leo.info())           # Лео, 5 лет\nprint(leo.eat())            # Лео ест\nprint(leo.roar())           # Лео: Р-р-р!\n```\n\nУ `Lion` нет своего `__init__`, поэтому Python использует `__init__` из `Animal`. Метод `roar` есть только у львов: у объекта `Animal` его нет.\n\n### Как Python ищет атрибут\nКогда вы пишете `leo.eat()`, Python ищет `eat` по цепочке: сначала в самом объекте (`leo.__dict__`), затем в его классе `Lion`, затем в родителе `Animal`, затем в `object`. Первое найденное и используется. Если не нашлось нигде — `AttributeError`.\n\n### isinstance и issubclass\n```python\nprint(isinstance(leo, Lion))       # True\nprint(isinstance(leo, Animal))     # True — лев является животным\nprint(isinstance(leo, object))     # True\nprint(issubclass(Lion, Animal))    # True\nprint(issubclass(Animal, Lion))    # False\nprint(type(leo) is Animal)         # False — type возвращает точный класс\nprint(Lion.__bases__)              # (<class '__main__.Animal'>,)\n```\n\n`isinstance` учитывает наследование, поэтому для проверок типа используйте его, а не `type(x) == ...`.\n\n## Одиночное наследование\n**Одиночное наследование** — у класса ровно один родитель. Это самый частый и самый простой вид:\n\n```python\nclass Employee:\n    def __init__(self, name, salary):\n        self.name = name\n        self.salary = salary\n\n    def yearly(self):\n        return self.salary * 12\n\n\nclass Developer(Employee):\n    def __init__(self, name, salary, language):\n        super().__init__(name, salary)   # родитель заполняет name и salary\n        self.language = language          # своё поле\n\n\ndev = Developer(\"Ира\", 200000, \"Python\")\nprint(dev.name, dev.language, dev.yearly())   # Ира Python 2400000\n```\n\n## Переопределение методов\n**Переопределение** (override) — дочерний класс объявляет метод с тем же именем, что у родителя. Тогда для объектов дочернего класса вызывается новая версия:\n\n```python\nclass Animal:\n    def __init__(self, name):\n        self.name = name\n\n    def sound(self):\n        return \"...\"\n\n    def speak(self):\n        return f\"{self.name} говорит: {self.sound()}\"\n\n\nclass Dog(Animal):\n    def sound(self):          # переопределили\n        return \"Гав\"\n\n\nclass Cat(Animal):\n    def sound(self):\n        return \"Мяу\"\n\n\nfor a in [Dog(\"Шарик\"), Cat(\"Мурка\"), Animal(\"Кто-то\")]:\n    print(a.speak())\n# Шарик говорит: Гав\n# Мурка говорит: Мяу\n# Кто-то говорит: ...\n```\n\nОбратите внимание: метод `speak` написан один раз в `Animal`, но внутри вызывает `self.sound()`. Так как `self` — это конкретная собака или кошка, вызывается **их** версия `sound`. Это очень мощный приём: базовый класс задаёт общий алгоритм, а потомки подменяют отдельные шаги (паттерн «шаблонный метод»).\n\nТипичная ошибка — опечатка в имени: `def sond(self)` в потомке не переопределит `sound`, а просто создаст новый метод, и вы получите родительское «...».\n\n## Расширение методов\nИногда нужно не заменить родительский метод целиком, а **дополнить** его: сделать то же, что родитель, и ещё что-то своё. Для этого внутри нового метода вызывают версию родителя через `super()`:\n\n```python\nclass Report:\n    def render(self):\n        return \"Отчёт\"\n\n\nclass SignedReport(Report):\n    def render(self):\n        base = super().render()          # результат родителя\n        return base + \" (подписан)\"\n\n\nprint(SignedReport().render())   # Отчёт (подписан)\n```\n\nЧаще всего расширяют `__init__`: родитель инициализирует общие поля, потомок — свои. Если в дочернем `__init__` забыть вызвать `super().__init__(...)`, общие атрибуты не будут созданы:\n\n```python\nclass Manager(Employee):\n    def __init__(self, name, salary, team):\n        self.team = team                 # забыли super().__init__!\n\n\nm = Manager(\"Олег\", 300000, [\"Ира\"])\nprint(m.team)       # ['Ира']\nprint(m.name)       # AttributeError: 'Manager' object has no attribute 'name'\n```\n\n## `super()`\n`super()` возвращает специальный объект-посредник, через который можно вызвать методы **следующего класса в цепочке поиска** (в MRO, о нём ниже). В одиночном наследовании это просто родитель.\n\n```python\nclass Manager(Employee):\n    def __init__(self, name, salary, bonus):\n        super().__init__(name, salary)\n        self.bonus = bonus\n\n    def yearly(self):\n        return super().yearly() + self.bonus    # расширили расчёт\n\n\nm = Manager(\"Олег\", 100000, 50000)\nprint(m.yearly())     # 1250000\n```\n\nМожно вызвать родителя и явно: `Employee.__init__(self, name, salary)`. Но это хуже: имя родителя «зашито» в код, и при множественном наследовании такой вызов ломает цепочку. Используйте `super()`.\n\n`super()` без аргументов работает только внутри метода класса. Полная форма `super(Manager, self)` означает «начни искать после `Manager` в MRO объекта `self`» — в Python 3 её пишут редко.\n\n## Многоуровневое наследование\n**Многоуровневое наследование** — цепочка: класс наследуется от класса, который сам является наследником.\n\n```python\nclass Vehicle:\n    def __init__(self, wheels):\n        self.wheels = wheels\n\n    def describe(self):\n        return f\"колёс: {self.wheels}\"\n\n\nclass Car(Vehicle):\n    def __init__(self, brand):\n        super().__init__(4)\n        self.brand = brand\n\n    def describe(self):\n        return f\"{self.brand}, \" + super().describe()\n\n\nclass ElectricCar(Car):\n    def __init__(self, brand, battery):\n        super().__init__(brand)\n        self.battery = battery\n\n    def describe(self):\n        return super().describe() + f\", батарея {self.battery} кВт·ч\"\n\n\nprint(ElectricCar(\"Tesla\", 75).describe())\n# Tesla, колёс: 4, батарея 75 кВт·ч\n```\n\nКаждый уровень добавляет немного своего и делегирует остальное наверх через `super()`. Не стоит делать цепочки слишком длинными: 5–6 уровней наследования трудно читать — чтобы понять, что делает метод, приходится прыгать по многим файлам.\n\n## Иерархическое наследование\n**Иерархическое наследование** — от одного базового класса наследуются несколько разных потомков. Это «дерево»:\n\n```python\nclass Shape:\n    def __init__(self, name):\n        self.name = name\n\n    def area(self):\n        return 0\n\n\nclass Rectangle(Shape):\n    def __init__(self, w, h):\n        super().__init__(\"прямоугольник\")\n        self.w, self.h = w, h\n\n    def area(self):\n        return self.w * self.h\n\n\nclass Triangle(Shape):\n    def __init__(self, a, h):\n        super().__init__(\"треугольник\")\n        self.a, self.h = a, h\n\n    def area(self):\n        return self.a * self.h / 2\n\n\nshapes = [Rectangle(2, 3), Triangle(4, 5)]\nprint(sum(s.area() for s in shapes))   # 16.0\n```\n\n`Rectangle` и `Triangle` — «братья»: они ничего не знают друг о друге, но оба являются `Shape`, поэтому их можно обрабатывать одним кодом.\n\n## Множественное наследование\n**Множественное наследование** — у класса несколько родителей, они перечисляются через запятую:\n\n```python\nclass Flyer:\n    def fly(self):\n        return \"лечу\"\n\n\nclass Swimmer:\n    def swim(self):\n        return \"плыву\"\n\n\nclass Duck(Flyer, Swimmer):\n    pass\n\n\nd = Duck()\nprint(d.fly(), d.swim())        # лечу плыву\n```\n\nСамое частое и безопасное применение — **миксины** (mixin): маленькие классы, которые добавляют одну способность и не предназначены для самостоятельного использования. Их принято называть с окончанием `Mixin` и ставить левее основного родителя:\n\n```python\nclass DescribeMixin:\n    def describe(self):\n        return f\"{type(self).__name__}: {self.__dict__}\"\n\n\nclass User:\n    def __init__(self, name):\n        self.name = name\n\n\nclass ApiUser(DescribeMixin, User):\n    pass\n\n\nprint(ApiUser(\"Аня\").describe())   # ApiUser: {'name': 'Аня'}\n```\n\nПроблема множественного наследования — **конфликт имён**: если в двух родителях есть метод с одним именем, какой вызвать? Ответ даёт MRO.\n\n## Гибридное наследование\n**Гибридное наследование** — комбинация нескольких видов в одной иерархии. Классический пример — **ромб** (diamond): `B` и `C` наследуются от `A`, а `D` — от `B` и `C`. Здесь сразу и иерархическое (B, C от A), и множественное (D от B и C) наследование.\n\n```python\nclass A:\n    def hello(self):\n        return \"A\"\n\n\nclass B(A):\n    def hello(self):\n        return \"B\"\n\n\nclass C(A):\n    def hello(self):\n        return \"C\"\n\n\nclass D(B, C):\n    pass\n\n\nprint(D().hello())    # B\n```\n\nБез чётких правил непонятно, вызывается ли `B.hello`, `C.hello` или `A.hello`, и сколько раз выполнится `A.__init__`. Python решает это с помощью MRO.\n\n## MRO — Method Resolution Order\n**MRO (Method Resolution Order, порядок разрешения методов)** — это линейный список классов, в котором Python ищет атрибуты. Для каждого класса он вычисляется один раз при создании класса алгоритмом **C3-линеаризации**. Правила, которые гарантирует C3:\n\n- класс всегда стоит раньше своих родителей;\n- родители идут в том порядке, в каком перечислены в скобках (слева направо);\n- общий предок стоит после всех своих потомков, поэтому в ромбе `A` встречается **один раз** и в самом конце (перед `object`).\n\nДля ромба выше MRO класса `D`: `D → B → C → A → object`. Именно поэтому `D().hello()` вернул `\"B\"`.\n\n### Как вычисляется C3\nMRO класса = сам класс + **слияние** (merge) списков: MRO каждого родителя и список самих родителей. Слияние на каждом шаге берёт первый элемент («голову») первого списка, если этот класс не встречается в «хвостах» (не на первой позиции) других списков; иначе пробует голову следующего списка. Выбранный класс удаляется из голов всех списков.\n\n```text\nL[A] = A, object\nL[B] = B, A, object\nL[C] = C, A, object\nL[D] = D + merge([B, A, object], [C, A, object], [B, C])\n     = D, B + merge([A, object], [C, A, object], [C])     # A в хвосте 2-го списка — нельзя\n     = D, B, C + merge([A, object], [A, object])\n     = D, B, C, A, object\n```\n\nЕсли на каком-то шаге ни одна голова не подходит, порядок построить невозможно, и Python выдаёт ошибку при создании класса:\n\n```python\nclass X: pass\nclass Y(X): pass\n\nclass Z(X, Y):   # TypeError: Cannot create a consistent method resolution order (MRO)\n    pass\n```\n\nЗдесь `X` указан раньше `Y`, но `Y` — потомок `X` и должен идти раньше него. Противоречие.\n\n## `__mro__` и `mro()`\nПосмотреть MRO можно двумя способами:\n\n```python\nprint(D.__mro__)\n# (<class '__main__.D'>, <class '__main__.B'>, <class '__main__.C'>, <class '__main__.A'>, <class 'object'>)\n\nprint(D.mro())\n# [<class '__main__.D'>, <class '__main__.B'>, <class '__main__.C'>, <class '__main__.A'>, <class 'object'>]\n\nprint([cls.__name__ for cls in D.__mro__])\n# ['D', 'B', 'C', 'A', 'object']\n```\n\n- `__mro__` — атрибут класса, **кортеж**, вычисленный при создании класса;\n- `mro()` — метод, возвращает **список** с тем же содержимым (его можно переопределить в метаклассе, но на практике это не нужно).\n\nУ объекта (экземпляра) этих атрибутов нет — спрашивайте класс: `type(obj).__mro__`.\n\n## super() и кооперативное наследование\nВажнейший факт: `super()` вызывает **не родителя**, а **следующий класс в MRO объекта**. В ромбе это позволяет каждому классу выполниться ровно один раз:\n\n```python\nclass A:\n    def __init__(self):\n        print(\"A\")\n\n\nclass B(A):\n    def __init__(self):\n        print(\"B\")\n        super().__init__()\n\n\nclass C(A):\n    def __init__(self):\n        print(\"C\")\n        super().__init__()\n\n\nclass D(B, C):\n    def __init__(self):\n        print(\"D\")\n        super().__init__()\n\n\nD()\n# D\n# B\n# C   <- super() в B вызвал C, а не A!\n# A\n```\n\nВнутри `B` вызов `super().__init__()` для объекта класса `D` переходит к `C`, потому что в MRO `D` после `B` стоит `C`. Если бы вместо `super()` везде были явные вызовы `A.__init__(self)`, `A` выполнился бы дважды, а `C` — ни разу.\n\nЧтобы такая «кооперация» работала с разными аргументами, методы принимают `**kwargs`, забирают свои параметры и передают остальное дальше:\n\n```python\nclass Base:\n    def __init__(self, **kwargs):\n        super().__init__(**kwargs)\n\n\nclass Named(Base):\n    def __init__(self, name, **kwargs):\n        self.name = name\n        super().__init__(**kwargs)\n\n\nclass Aged(Base):\n    def __init__(self, age, **kwargs):\n        self.age = age\n        super().__init__(**kwargs)\n\n\nclass Person(Named, Aged):\n    pass\n\n\np = Person(name=\"Аня\", age=20)\nprint(p.name, p.age)              # Аня 20\n```\n\n## Практические советы\n- Наследуйте, только если верно «является». Для «имеет» используйте композицию.\n- Всегда вызывайте `super().__init__(...)` в переопределённом `__init__`, если родителю нужна инициализация.\n- Сохраняйте «контракт» родителя: переопределённый метод должен принимать те же аргументы и возвращать то же по смыслу (принцип подстановки Лисков) — код, работающий с `Animal`, не должен ломаться на `Dog`.\n- Множественное наследование используйте в основном для миксинов; сложные ромбы — повод пересмотреть дизайн.\n- Если поведение непонятно — напечатайте `Класс.__mro__`.\n\n> Наследование — это способ переиспользовать код и выстроить иерархию типов. Переопределение заменяет поведение, расширение через super() дополняет его, а MRO определяет, где именно Python найдёт нужный метод.",
    "tasks": [
      {
        "q": "Создайте базовый класс «Animal» с атрибутом «name» (задаётся в «__init__»), методом «sound()», который возвращает «...», и методом «speak()», который возвращает строку «<name>: <sound()>». Создайте дочерние классы «Dog» (звук «Гав»), «Cat» («Мяу») и «Cow» («Му»), переопределив только «sound()».\n\nПрограмма создаёт животных по описанию и печатает, что каждое «говорит».\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20).\nСледующие n строк — «вид имя»: вид — dog, cat, cow или любое другое слово (тогда создаётся обычный Animal), имя — одно слово.\n\nВыходные данные:\nn строк — результат «speak()» каждого животного в порядке ввода, например «Шарик: Гав» или «Алиса: ...».",
        "lang": "python",
        "solution": "class Animal:\n    def __init__(self, name):\n        self.name = name\n\n    def sound(self):\n        return \"...\"\n\n    def speak(self):\n        return f\"{self.name}: {self.sound()}\"\n\n\nclass Dog(Animal):\n    def sound(self):\n        return \"Гав\"\n\n\nclass Cat(Animal):\n    def sound(self):\n        return \"Мяу\"\n\n\nclass Cow(Animal):\n    def sound(self):\n        return \"Му\"\n\n\nKINDS = {\"dog\": Dog, \"cat\": Cat, \"cow\": Cow}\nfor _ in range(int(input())):\n    kind, name = input().split()\n    animal = KINDS.get(kind, Animal)(name)\n    print(animal.speak())",
        "method": "Метод «speak()» написан один раз в базовом классе, но вызывает «self.sound()». Для собаки «self» — объект Dog, поэтому Python находит переопределённый «sound» в Dog раньше, чем в Animal. «__init__» потомки наследуют без изменений. Словарь «вид → класс» позволяет выбрать класс без цепочки if: классы в Python — обычные объекты, их можно хранить в словаре и вызывать.",
        "tests": [
          {
            "input": "2\ndog Шарик\nfox Алиса",
            "expected": "Шарик: Гав\nАлиса: ..."
          },
          {
            "input": "3\ncat Мурка\ncow Зорька\ndog Бобик",
            "expected": "Мурка: Мяу\nЗорька: Му\nБобик: Гав"
          },
          {
            "input": "1\nbird Кеша",
            "expected": "Кеша: ..."
          }
        ]
      },
      {
        "q": "Расширение «__init__» через super().\n\nКласс «Employee(name, salary)» хранит имя и месячную зарплату и имеет метод «yearly()» — годовой доход (salary × 12). Класс «Manager(Employee)» дополнительно принимает «bonus» (годовая премия): его «__init__» должен вызвать «super().__init__(name, salary)» и сохранить bonus, а «yearly()» — вернуть «super().yearly() + bonus».\n\nПрограмма создаёт сотрудников и печатает их годовой доход и общую сумму.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20).\nСледующие n строк — «emp имя зарплата» (обычный сотрудник) или «mgr имя зарплата премия» (менеджер). Имя — одно слово, числа — целые неотрицательные.\n\nВыходные данные:\nn строк «<имя>: <годовой доход>» в порядке ввода.\nПоследняя строка — «Итого: <сумма годовых доходов>».",
        "lang": "python",
        "solution": "class Employee:\n    def __init__(self, name, salary):\n        self.name = name\n        self.salary = salary\n\n    def yearly(self):\n        return self.salary * 12\n\n\nclass Manager(Employee):\n    def __init__(self, name, salary, bonus):\n        super().__init__(name, salary)\n        self.bonus = bonus\n\n    def yearly(self):\n        return super().yearly() + self.bonus\n\n\nstaff = []\nfor _ in range(int(input())):\n    parts = input().split()\n    if parts[0] == \"mgr\":\n        staff.append(Manager(parts[1], int(parts[2]), int(parts[3])))\n    else:\n        staff.append(Employee(parts[1], int(parts[2])))\nfor e in staff:\n    print(f\"{e.name}: {e.yearly()}\")\nprint(f\"Итого: {sum(e.yearly() for e in staff)}\")",
        "method": "Manager не копирует код Employee, а расширяет его: «super().__init__» заполняет общие поля, «super().yearly()» считает базовую часть. Если бы формула годового дохода в Employee изменилась, Manager автоматически получил бы новую версию. Итог считается одним выражением для всех сотрудников — каждый объект сам знает, как посчитать свой доход.",
        "tests": [
          {
            "input": "2\nemp Ира 100\nmgr Олег 200 500",
            "expected": "Ира: 1200\nОлег: 2900\nИтого: 4100"
          },
          {
            "input": "1\nmgr Анна 1000 0",
            "expected": "Анна: 12000\nИтого: 12000"
          },
          {
            "input": "3\nemp А 10\nemp Б 20\nmgr В 30 7",
            "expected": "А: 120\nБ: 240\nВ: 367\nИтого: 727"
          }
        ]
      },
      {
        "q": "Многоуровневое наследование: Vehicle → Car → ElectricCar.\n\n- «Vehicle(wheels)», метод «describe()» возвращает «колёс: <wheels>»;\n- «Car(brand)» — наследник Vehicle с 4 колёсами; «describe()» возвращает «<brand>, » + описание родителя;\n- «ElectricCar(brand, battery)» — наследник Car; «describe()» возвращает описание родителя + «, батарея <battery> кВт·ч».\nКаждый «__init__» и каждый «describe()» должны использовать super().\n\nПрограмма создаёт транспорт по описанию и для каждого объекта печатает описание и цепочку классов.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10).\nСледующие n строк — «vehicle колёса», «car марка» или «ecar марка батарея» (колёса и батарея — целые числа, марка — одно слово).\n\nВыходные данные:\nn строк вида «<describe()> | <классы MRO через « > »>». В цепочку классов не включайте object; берите её из «type(obj).__mro__». Например: «Tesla, колёс: 4, батарея 75 кВт·ч | ElectricCar > Car > Vehicle».",
        "lang": "python",
        "solution": "class Vehicle:\n    def __init__(self, wheels):\n        self.wheels = wheels\n\n    def describe(self):\n        return f\"колёс: {self.wheels}\"\n\n\nclass Car(Vehicle):\n    def __init__(self, brand):\n        super().__init__(4)\n        self.brand = brand\n\n    def describe(self):\n        return f\"{self.brand}, \" + super().describe()\n\n\nclass ElectricCar(Car):\n    def __init__(self, brand, battery):\n        super().__init__(brand)\n        self.battery = battery\n\n    def describe(self):\n        return super().describe() + f\", батарея {self.battery} кВт·ч\"\n\n\nfor _ in range(int(input())):\n    p = input().split()\n    if p[0] == \"vehicle\":\n        obj = Vehicle(int(p[1]))\n    elif p[0] == \"car\":\n        obj = Car(p[1])\n    else:\n        obj = ElectricCar(p[1], int(p[2]))\n    chain = \" > \".join(c.__name__ for c in type(obj).__mro__ if c is not object)\n    print(f\"{obj.describe()} | {chain}\")",
        "method": "Каждый уровень знает только о своём непосредственном родителе и добавляет свою часть описания, а остальное делегирует наверх через super(). Car сам решает, что колёс 4, и передаёт это число в Vehicle. MRO при многоуровневом наследовании — просто цепочка от класса объекта к корню; «type(obj).__mro__» спрашиваем у класса, потому что у экземпляра этого атрибута нет.",
        "tests": [
          {
            "input": "1\necar Tesla 75",
            "expected": "Tesla, колёс: 4, батарея 75 кВт·ч | ElectricCar > Car > Vehicle"
          },
          {
            "input": "3\nvehicle 2\ncar Lada\necar Nissan 40",
            "expected": "колёс: 2 | Vehicle\nLada, колёс: 4 | Car > Vehicle\nNissan, колёс: 4, батарея 40 кВт·ч | ElectricCar > Car > Vehicle"
          },
          {
            "input": "2\ncar Kia\nvehicle 18",
            "expected": "Kia, колёс: 4 | Car > Vehicle\nколёс: 18 | Vehicle"
          }
        ]
      },
      {
        "q": "Иерархическое наследование: фигуры.\n\nБазовый класс «Shape» с атрибутом «name» и методами «area()» (возвращает 0) и «info()» — возвращает «<name>: <area с 2 знаками после запятой>». Потомки:\n- «Rectangle(w, h)», name = «прямоугольник»;\n- «Square(side)» — наследник Rectangle (вызывает super().__init__(side, side)), но name = «квадрат»;\n- «Circle(r)», name = «круг», площадь math.pi * r * r.\n\nПрограмма создаёт фигуры и печатает их описание, число прямоугольников и самую большую фигуру.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20).\nСледующие n строк — «rect w h», «square a» или «circle r» (целые положительные числа).\n\nВыходные данные:\nn строк — результат «info()» каждой фигуры в порядке ввода (площадь с двумя знаками после точки).\nЗатем строка «Всего прямоугольников: k» — сколько фигур проходят проверку «isinstance(фигура, Rectangle)» (квадрат тоже прямоугольник).\nПоследняя строка — «Наибольшая: <name>» — фигура с наибольшей площадью (при равенстве — первая по порядку ввода).",
        "lang": "python",
        "solution": "import math\n\n\nclass Shape:\n    def __init__(self, name):\n        self.name = name\n\n    def area(self):\n        return 0\n\n    def info(self):\n        return f\"{self.name}: {self.area():.2f}\"\n\n\nclass Rectangle(Shape):\n    def __init__(self, w, h):\n        super().__init__(\"прямоугольник\")\n        self.w = w\n        self.h = h\n\n    def area(self):\n        return self.w * self.h\n\n\nclass Square(Rectangle):\n    def __init__(self, side):\n        super().__init__(side, side)\n        self.name = \"квадрат\"\n\n\nclass Circle(Shape):\n    def __init__(self, r):\n        super().__init__(\"круг\")\n        self.r = r\n\n    def area(self):\n        return math.pi * self.r * self.r\n\n\nshapes = []\nfor _ in range(int(input())):\n    p = input().split()\n    nums = list(map(int, p[1:]))\n    if p[0] == \"rect\":\n        shapes.append(Rectangle(*nums))\n    elif p[0] == \"square\":\n        shapes.append(Square(*nums))\n    else:\n        shapes.append(Circle(*nums))\nfor s in shapes:\n    print(s.info())\nprint(f\"Всего прямоугольников: {sum(isinstance(s, Rectangle) for s in shapes)}\")\nprint(f\"Наибольшая: {max(shapes, key=lambda s: s.area()).name}\")",
        "method": "От Shape наследуются два независимых класса — это иерархическое наследование, а Square продолжает ветку Rectangle (многоуровневое). Квадрат переиспользует формулу площади прямоугольника, лишь передав одинаковые стороны. Имя «квадрат» присваиваем после вызова super().__init__, иначе родитель перезапишет его на «прямоугольник». isinstance учитывает наследование, поэтому квадраты тоже считаются прямоугольниками.",
        "tests": [
          {
            "input": "2\nsquare 2\ncircle 1",
            "expected": "квадрат: 4.00\nкруг: 3.14\nВсего прямоугольников: 1\nНаибольшая: квадрат"
          },
          {
            "input": "3\nrect 2 3\ncircle 2\nsquare 3",
            "expected": "прямоугольник: 6.00\nкруг: 12.57\nквадрат: 9.00\nВсего прямоугольников: 2\nНаибольшая: круг"
          },
          {
            "input": "3\nrect 1 4\nsquare 2\nrect 10 1",
            "expected": "прямоугольник: 4.00\nквадрат: 4.00\nпрямоугольник: 10.00\nВсего прямоугольников: 3\nНаибольшая: прямоугольник"
          }
        ]
      },
      {
        "q": "Миксины и множественное наследование.\n\nСоздайте:\n- «DiscountMixin» с методом «with_discount(percent)» — возвращает цену со скидкой: price * (100 - percent) // 100 (целое число);\n- «ReprMixin» с методом «short()» — «<ИмяКласса>(<ключ=значение через запятую с пробелом, ключи по алфавиту>)» (имя класса через type(self).__name__, атрибуты — из self.__dict__);\n- базовый класс «Product(title, price)»;\n- «ApiProduct(DiscountMixin, ReprMixin, Product)» — без своего кода.\n\nПрограмма создаёт товары класса «ApiProduct» и печатает их описание и цену со скидкой.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10).\nСледующие n строк — «название;цена» (между ними точка с запятой; название может содержать пробелы, цена — целое число от 0 до 100000).\nПоследняя строка — скидка в процентах, целое число от 0 до 100.\n\nВыходные данные:\nДля каждого товара две строки:\n1) результат «short()», например «ApiProduct(price=250, title=Чай)»;\n2) «Со скидкой: <with_discount(скидка)>».\nПоследняя строка — «isinstance Product: True» или «isinstance Product: False» для последнего созданного объекта.",
        "lang": "python",
        "solution": "class DiscountMixin:\n    def with_discount(self, percent):\n        return self.price * (100 - percent) // 100\n\n\nclass ReprMixin:\n    def short(self):\n        fields = \", \".join(f\"{k}={v}\" for k, v in sorted(self.__dict__.items()))\n        return f\"{type(self).__name__}({fields})\"\n\n\nclass Product:\n    def __init__(self, title, price):\n        self.title = title\n        self.price = price\n\n\nclass ApiProduct(DiscountMixin, ReprMixin, Product):\n    pass\n\n\nn = int(input())\nlines = [input() for _ in range(n)]\ndiscount = int(input())\nobj = None\nfor line in lines:\n    title, price = line.split(\";\")\n    obj = ApiProduct(title, int(price))\n    print(obj.short())\n    print(f\"Со скидкой: {obj.with_discount(discount)}\")\nprint(f\"isinstance Product: {isinstance(obj, Product)}\")",
        "method": "Миксин — маленький класс с одной способностью, который работает с любым объектом через «self» («self.price», «self.__dict__», «type(self)»). ApiProduct собирает способности из трёх родителей и не содержит ни строчки своего кода; «__init__» он получает от Product, потому что в миксинах «__init__» нет и поиск по MRO доходит до Product. Миксины принято ставить левее основного класса. Скидку читаем после всех товаров, поэтому строки товаров сначала сохраняем в список.",
        "tests": [
          {
            "input": "1\nЧай;250\n10",
            "expected": "ApiProduct(price=250, title=Чай)\nСо скидкой: 225\nisinstance Product: True"
          },
          {
            "input": "2\nКофе \"Арабика\";900\nСахар;60\n25",
            "expected": "ApiProduct(price=900, title=Кофе \"Арабика\")\nСо скидкой: 675\nApiProduct(price=60, title=Сахар)\nСо скидкой: 45\nisinstance Product: True"
          },
          {
            "input": "1\nЛожка;0\n0",
            "expected": "ApiProduct(price=0, title=Ложка)\nСо скидкой: 0\nisinstance Product: True"
          }
        ]
      },
      {
        "q": "Порядок MRO в гибридной иерархии.\n\nОпределите классы (у каждого метод «who()» возвращает своё имя, кроме отмеченных):\nA; B(A); C(A); D(B, C) — без who; E(C); F(D, E) — без who.\n\nПрограмма читает имя класса и печатает его MRO и результат вызова «who()».\n\nВходные данные:\nОдна строка — имя класса: одна из букв A, B, C, D, E, F.\n\nВыходные данные:\nДве строки:\n1) MRO этого класса — имена через пробел, включая object (используйте «.mro()» и атрибут «__name__»);\n2) «who: <результат who() у экземпляра этого класса>».",
        "lang": "python",
        "solution": "class A:\n    def who(self):\n        return \"A\"\n\n\nclass B(A):\n    def who(self):\n        return \"B\"\n\n\nclass C(A):\n    def who(self):\n        return \"C\"\n\n\nclass D(B, C):\n    pass\n\n\nclass E(C):\n    def who(self):\n        return \"E\"\n\n\nclass F(D, E):\n    pass\n\n\nclasses = {\"A\": A, \"B\": B, \"C\": C, \"D\": D, \"E\": E, \"F\": F}\ncls = classes[input().strip()]\nprint(\" \".join(c.__name__ for c in cls.mro()))\nprint(f\"who: {cls().who()}\")",
        "method": "Python ищет «who» по MRO и берёт первый класс, где метод определён. Для F порядок C3: F D B E C A object — E стоит раньше C и A, потому что E — потомок C, а общий предок всегда идёт после всех своих потомков. При этом F().who() вернёт «B»: B стоит в MRO раньше E. Метод «mro()» возвращает список, а атрибут «__mro__» — кортеж с тем же содержимым.",
        "tests": [
          {
            "input": "D",
            "expected": "D B C A object\nwho: B"
          },
          {
            "input": "F",
            "expected": "F D B E C A object\nwho: B"
          },
          {
            "input": "E",
            "expected": "E C A object\nwho: E"
          }
        ]
      },
      {
        "q": "Кооперативный super() в ромбе.\n\nСоздайте классы Base, Left(Base), Right(Base), Child(Left, Right). У каждого «__init__(self, log)» добавляет своё имя в список log и вызывает «super().__init__(log)» (Base вызывает super() у object без аргументов: super().__init__()). Порядок: Child и Left/Right сначала добавляют имя, затем вызывают super; Base просто добавляет имя.\n\nПрограмма создаёт объект указанного класса, передавая ему пустой список, и печатает, в каком порядке сработали «__init__».\n\nВходные данные:\nОдна строка — имя класса: Base, Left, Right или Child.\n\nВыходные данные:\nДве строки:\n1) содержимое списка через « -> » (пробел, стрелка, пробел), например «Child -> Left -> Right -> Base»;\n2) «Base вызван раз: <сколько раз 'Base' встречается в списке>».",
        "lang": "python",
        "solution": "class Base:\n    def __init__(self, log):\n        log.append(\"Base\")\n        super().__init__()\n\n\nclass Left(Base):\n    def __init__(self, log):\n        log.append(\"Left\")\n        super().__init__(log)\n\n\nclass Right(Base):\n    def __init__(self, log):\n        log.append(\"Right\")\n        super().__init__(log)\n\n\nclass Child(Left, Right):\n    def __init__(self, log):\n        log.append(\"Child\")\n        super().__init__(log)\n\n\nclasses = {\"Base\": Base, \"Left\": Left, \"Right\": Right, \"Child\": Child}\nlog = []\nclasses[input().strip()](log)\nprint(\" -> \".join(log))\nprint(f\"Base вызван раз: {log.count('Base')}\")",
        "method": "super() вызывает следующий класс в MRO того объекта, который создаётся, а не «своего родителя». Для Child MRO — Child, Left, Right, Base, object, поэтому super() внутри Left переходит к Right, и Base выполняется ровно один раз. Для объекта Left тот же код в Left перейдёт сразу к Base, потому что у Left другой MRO. Явные вызовы «Base.__init__(self, log)» в Left и Right привели бы к двойному вызову Base.",
        "tests": [
          {
            "input": "Child",
            "expected": "Child -> Left -> Right -> Base\nBase вызван раз: 1"
          },
          {
            "input": "Left",
            "expected": "Left -> Base\nBase вызван раз: 1"
          },
          {
            "input": "Base",
            "expected": "Base\nBase вызван раз: 1"
          }
        ]
      },
      {
        "q": "Своя C3-линеаризация. Реализуйте алгоритм, который вычисляет MRO так же, как Python.\n\nАлгоритм: L[object] = [object]; L[C] = [C] + merge(L[P1], ..., L[Pk], [P1, ..., Pk]). merge: найти первый список, «голова» которого не встречается в хвостах (позициях кроме первой) никаких списков; добавить её в результат и удалить из начала всех списков, где она голова; пустые списки отбрасываются; повторять, пока списки не кончатся. Если подходящей головы нет — ошибка.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 15) — количество классов.\nСледующие n строк — описания классов в порядке объявления: «Имя: Родитель1 Родитель2 ...» или «Имя:» (без родителей — тогда единственный родитель object). Родители всегда объявлены раньше.\nПоследняя строка — имя класса, для которого нужно вывести MRO.\n\nВыходные данные:\nОдна строка — MRO этого класса: имена через пробел, последним идёт object. Если линеаризация невозможна, выведите «ошибка MRO».",
        "lang": "python",
        "solution": "def merge(seqs):\n    seqs = [list(s) for s in seqs if s]\n    result = []\n    while seqs:\n        for s in seqs:\n            head = s[0]\n            if not any(head in other[1:] for other in seqs):\n                break\n        else:\n            raise TypeError(\"ошибка MRO\")\n        result.append(head)\n        seqs = [[x for x in s if x != head] if s[0] == head else s for s in seqs]\n        seqs = [s for s in seqs if s]\n    return result\n\n\nparents = {}\nfor _ in range(int(input())):\n    name, rest = input().split(\":\")\n    parents[name.strip()] = rest.split() or [\"object\"]\ntarget = input().strip()\ncache = {\"object\": [\"object\"]}\n\n\ndef mro(cls):\n    if cls not in cache:\n        bases = parents[cls]\n        cache[cls] = [cls] + merge([mro(b) for b in bases] + [bases])\n    return cache[cls]\n\n\ntry:\n    print(\" \".join(mro(target)))\nexcept TypeError:\n    print(\"ошибка MRO\")",
        "method": "Это ровно тот алгоритм, который Python выполняет при создании каждого класса. Голову списка можно взять, только если ни один другой список не требует, чтобы перед ней шёл кто-то ещё (то есть она не стоит в чужом хвосте). Последний список в merge — сами родители — гарантирует порядок «слева направо». Результаты кэшируются, чтобы не пересчитывать MRO общих предков. Пример с «X:», «Y: X», «Z: X Y» даёт ошибку, как и в настоящем Python.",
        "tests": [
          {
            "input": "4\nA:\nB: A\nC: A\nD: B C\nD",
            "expected": "D B C A object"
          },
          {
            "input": "6\nA:\nB: A\nC: A\nD: B C\nE: C\nF: D E\nF",
            "expected": "F D B E C A object"
          },
          {
            "input": "3\nX:\nY: X\nZ: X Y\nZ",
            "expected": "ошибка MRO"
          }
        ]
      },
      {
        "q": "Переопределение с сохранением контракта: счета.\n\nБазовый класс «Account(owner, balance=0)» с методами «deposit(amount)» и «withdraw(amount)» — списывает, если хватает денег, и возвращает True, иначе возвращает False ничего не меняя. Потомки:\n- «CreditAccount(owner, limit)» — переопределяет «withdraw»: баланс может уйти в минус, но не ниже −limit;\n- «SavingsAccount(owner, fee)» — расширяет «withdraw»: списывает amount + fee, вызывая «super().withdraw(amount + fee)».\n\nПрограмма создаёт счёт нужного типа, выполняет операции и печатает итоговый баланс.\n\nВходные данные:\nПервая строка — тип счёта и параметр через пробел: «basic 0», «credit <limit>» или «savings <fee>» (целые неотрицательные числа).\nВторая строка — целое число n (от 1 до 20) — количество операций.\nСледующие n строк — операции «+ сумма» (пополнение) или «- сумма» (снятие); сумма — целое положительное число.\n\nВыходные данные:\nДля каждого неудачного снятия (withdraw вернул False) — строка «отказ: <сумма>».\nПоследняя строка — «<имя класса счёта>: <balance>», например «CreditAccount: -20».",
        "lang": "python",
        "solution": "class Account:\n    def __init__(self, owner, balance=0):\n        self.owner = owner\n        self.balance = balance\n\n    def deposit(self, amount):\n        self.balance += amount\n\n    def withdraw(self, amount):\n        if amount > self.balance:\n            return False\n        self.balance -= amount\n        return True\n\n\nclass CreditAccount(Account):\n    def __init__(self, owner, limit):\n        super().__init__(owner)\n        self.limit = limit\n\n    def withdraw(self, amount):\n        if self.balance - amount < -self.limit:\n            return False\n        self.balance -= amount\n        return True\n\n\nclass SavingsAccount(Account):\n    def __init__(self, owner, fee):\n        super().__init__(owner)\n        self.fee = fee\n\n    def withdraw(self, amount):\n        return super().withdraw(amount + self.fee)\n\n\nkind, param = input().split()\nparam = int(param)\nif kind == \"credit\":\n    acc = CreditAccount(\"user\", param)\nelif kind == \"savings\":\n    acc = SavingsAccount(\"user\", param)\nelse:\n    acc = Account(\"user\")\nn = int(input())\nfor _ in range(n):\n    op, amount = input().split()\n    amount = int(amount)\n    if op == \"+\":\n        acc.deposit(amount)\n    elif not acc.withdraw(amount):\n        print(f\"отказ: {amount}\")\nprint(f\"{type(acc).__name__}: {acc.balance}\")",
        "method": "CreditAccount полностью заменяет правило снятия (переопределение), а SavingsAccount переиспользует родительскую проверку, лишь добавив комиссию (расширение через super()). Оба сохраняют контракт родителя: принимают сумму и возвращают True/False, поэтому основной цикл программы работает с любым счётом одинаково — это и есть принцип подстановки.",
        "tests": [
          {
            "input": "credit 100\n3\n- 50\n- 60\n+ 30",
            "expected": "отказ: 60\nCreditAccount: -20"
          },
          {
            "input": "savings 5\n4\n+ 100\n- 90\n- 95\n- 10",
            "expected": "отказ: 95\nотказ: 10\nSavingsAccount: 5"
          },
          {
            "input": "basic 0\n4\n+ 10\n- 11\n- 10\n- 1",
            "expected": "отказ: 11\nотказ: 1\nAccount: 0"
          }
        ]
      },
      {
        "q": "Анализ иерархии: issubclass и общий предок.\n\nОпределите иерархию:\nclass Animal; class Mammal(Animal); class Bird(Animal); class Dog(Mammal); class Cat(Mammal); class Bat(Mammal, Bird) — летучая мышь; class Penguin(Bird).\n\nПрограмма для каждой пары классов печатает, как они связаны.\n\nВходные данные:\nПервая строка — целое число q (от 1 до 20).\nСледующие q строк — пары имён классов «X Y» через пробел (имена из иерархии выше). Чтобы получить класс по имени, сложите классы в словарь {\"Animal\": Animal, ...}.\n\nВыходные данные:\nДля каждой пары — одна строка:\n- «X — подкласс Y», если issubclass(X, Y) и X не Y;\n- «Y — подкласс X», если наоборот;\n- «X и Y — один класс», если это один и тот же класс;\n- иначе «общий предок: Z» — первый класс из X.__mro__, для которого issubclass(Y, Z) истинно.\nВместо X, Y, Z подставляются имена классов.",
        "lang": "python",
        "solution": "class Animal:\n    pass\n\n\nclass Mammal(Animal):\n    pass\n\n\nclass Bird(Animal):\n    pass\n\n\nclass Dog(Mammal):\n    pass\n\n\nclass Cat(Mammal):\n    pass\n\n\nclass Bat(Mammal, Bird):\n    pass\n\n\nclass Penguin(Bird):\n    pass\n\n\nCLASSES = {c.__name__: c for c in (Animal, Mammal, Bird, Dog, Cat, Bat, Penguin)}\nfor _ in range(int(input())):\n    xn, yn = input().split()\n    x, y = CLASSES[xn], CLASSES[yn]\n    if x is y:\n        print(f\"{xn} и {yn} — один класс\")\n    elif issubclass(x, y):\n        print(f\"{xn} — подкласс {yn}\")\n    elif issubclass(y, x):\n        print(f\"{yn} — подкласс {xn}\")\n    else:\n        common = next(c for c in x.__mro__ if issubclass(y, c))\n        print(f\"общий предок: {common.__name__}\")",
        "method": "issubclass учитывает всю иерархию, в том числе множественное наследование: Bat — подкласс и Mammal, и Bird. Ближайший общий предок ищем, проходя MRO первого класса от самого «близкого» к самому общему и останавливаясь на первом, от которого наследуется и второй класс. Поиск всегда завершится: в крайнем случае это object (здесь — Animal). Порядок проверок важен: сначала совпадение, иначе issubclass(X, X) дал бы «подкласс самого себя».",
        "tests": [
          {
            "input": "2\nDog Animal\nDog Cat",
            "expected": "Dog — подкласс Animal\nобщий предок: Mammal"
          },
          {
            "input": "4\nBat Bird\nPenguin Bat\nBird Penguin\nCat Cat",
            "expected": "Bat — подкласс Bird\nобщий предок: Bird\nPenguin — подкласс Bird\nCat и Cat — один класс"
          },
          {
            "input": "3\nPenguin Dog\nAnimal Bat\nBat Dog",
            "expected": "общий предок: Animal\nBat — подкласс Animal\nобщий предок: Mammal"
          }
        ]
      }
    ],
    "quiz": [
      {
        "q": "Какое отношение между классами описывает наследование?",
        "o": [
          "«имеет» (has-a)",
          "«является» (is-a)",
          "«использует» (uses)",
          "«создаёт» (creates)"
        ],
        "a": 1,
        "e": "Наследник является разновидностью родителя: собака является животным. Для «имеет» используют композицию."
      },
      {
        "q": "Что выведет print(issubclass(bool, int))?",
        "o": [
          "False",
          "Ошибку TypeError",
          "None",
          "True"
        ],
        "a": 3,
        "e": "bool — встроенный подкласс int, поэтому True + True == 2."
      },
      {
        "q": "В дочернем __init__ забыли вызвать super().__init__(name). Что будет при обращении к self.name?",
        "o": [
          "Python вызовет родительский __init__ автоматически",
          "name будет равен None",
          "AttributeError: атрибут не был создан",
          "Ошибка при объявлении класса"
        ],
        "a": 2,
        "e": "Переопределённый __init__ полностью заменяет родительский; если не вызвать его явно, родительские атрибуты не создаются."
      },
      {
        "q": "Чем расширение метода отличается от переопределения?",
        "o": [
          "Расширение вызывает версию родителя через super() и добавляет своё",
          "Расширение возможно только для __init__",
          "Переопределение требует super()",
          "Ничем"
        ],
        "a": 0,
        "e": "При переопределении новая версия полностью заменяет родительскую, при расширении — дополняет её, вызывая super()."
      },
      {
        "q": "class D(B, C), где B(A) и C(A). Каков D.__mro__ (без object)?",
        "o": [
          "D, B, A, C",
          "D, C, B, A",
          "D, B, C, A",
          "D, A, B, C"
        ],
        "a": 2,
        "e": "C3: класс перед родителями, родители слева направо, общий предок A — после всех потомков."
      },
      {
        "q": "Что вызывает super().method() внутри класса B, если объект относится к классу D(B, C)?",
        "o": [
          "Всегда родителя B, то есть A",
          "Метод из object",
          "Метод из следующего после B класса в MRO класса D, то есть C",
          "Метод самого B повторно"
        ],
        "a": 2,
        "e": "super() идёт по MRO объекта, а не по жёстко заданному родителю. Это делает возможным кооперативное наследование."
      },
      {
        "q": "Чем отличаются D.__mro__ и D.mro()?",
        "o": [
          "__mro__ — кортеж-атрибут, mro() — метод, возвращающий список",
          "mro() есть только у экземпляров",
          "__mro__ не включает object",
          "Они возвращают разный порядок"
        ],
        "a": 0,
        "e": "Содержимое одинаковое; __mro__ вычисляется при создании класса и хранится как кортеж, mro() возвращает список."
      },
      {
        "q": "Что произойдёт при объявлении class Z(X, Y), если Y наследуется от X?",
        "o": [
          "Z получит MRO Z, X, Y, object",
          "Python молча переставит родителей",
          "Z будет наследоваться только от Y",
          "TypeError: невозможно построить согласованный MRO"
        ],
        "a": 3,
        "e": "X указан раньше Y, но как предок Y должен идти после него. Противоречие — C3-линеаризация невозможна."
      },
      {
        "q": "Какой вид наследования: класс Square(Rectangle), где Rectangle(Shape)?",
        "o": [
          "Множественное",
          "Многоуровневое",
          "Иерархическое",
          "Гибридное"
        ],
        "a": 1,
        "e": "Цепочка Shape → Rectangle → Square — многоуровневое наследование."
      },
      {
        "q": "Что такое миксин?",
        "o": [
          "Абстрактный базовый класс с __init__",
          "Класс, который нельзя наследовать",
          "Небольшой класс, добавляющий одну способность через множественное наследование",
          "Синоним метакласса"
        ],
        "a": 2,
        "e": "Миксины (JsonMixin, LogMixin) добавляют одну функцию и не предназначены для самостоятельного использования."
      }
    ]
  },
  {
    "id": "oop-58",
    "body": "## Понятие полиморфизма\n**Полиморфизм** (от греческого «много форм») — возможность работать с объектами разных типов через **один и тот же интерфейс**. Код вызывает метод или операцию, не заботясь о точном типе объекта, а каждый объект выполняет её по-своему.\n\nВы пользуетесь полиморфизмом с первых уроков Python, даже не замечая этого:\n\n```python\nprint(len(\"привет\"))        # 6 — длина строки\nprint(len([1, 2, 3]))       # 3 — длина списка\nprint(len({\"a\": 1}))        # 1 — длина словаря\n\nprint(2 + 3)                # 5 — сложение чисел\nprint(\"ab\" + \"cd\")          # abcd — склейка строк\nprint([1] + [2, 3])         # [1, 2, 3] — объединение списков\n```\n\nОдна функция `len` и один оператор `+`, но поведение зависит от типа. Python не содержит внутри `len` гигантский `if` по всем типам — он просит **сам объект** сообщить свою длину. Именно поэтому `len` работает и с вашими собственными классами, если научить их этому.\n\nЗачем это нужно:\n\n- **меньше условий** — вместо цепочки `if isinstance(x, A) ... elif isinstance(x, B)` просто вызываем метод;\n- **расширяемость** — новый тип можно добавить, не трогая код, который с ним работает;\n- **единообразие** — ваши классы ведут себя как встроенные (складываются, сравниваются, перебираются в `for`).\n\nВ Python полиморфизм проявляется в нескольких формах, которые мы разберём по очереди: утиная типизация, переопределение методов, «перегрузка» методов, перегрузка операторов, полиморфные функции и протоколы объектов.\n\n## Duck Typing: утиная типизация\n> «Если что-то ходит как утка и крякает как утка, то это утка».\n\nВ Python важно не то, **какого класса** объект, а то, **что он умеет**. Функции не нужно, чтобы объект наследовался от определённого класса — достаточно, чтобы у него был нужный метод.\n\n```python\nclass Duck:\n    def speak(self):\n        return \"Кря\"\n\n\nclass Robot:\n    def speak(self):\n        return \"Бип-буп\"\n\n\nclass Person:\n    def speak(self):\n        return \"Здравствуйте\"\n\n\ndef make_noise(thing):\n    print(thing.speak())     # тип не проверяем — просто вызываем\n\n\nfor x in [Duck(), Robot(), Person()]:\n    make_noise(x)\n# Кря\n# Бип-буп\n# Здравствуйте\n```\n\nУ `Duck`, `Robot` и `Person` нет общего родителя, но для `make_noise` они взаимозаменяемы. Стандартная библиотека устроена так же: `print(..., file=f)` пишет в «любой объект с методом `write`» — открытый файл, `sys.stdout` и т. п.\n\n### EAFP вместо проверок\nС утиной типизацией связан стиль **EAFP** («проще попросить прощения, чем разрешения»): не проверять заранее, а попробовать и обработать ошибку.\n\n```python\ndef total_length(items):\n    result = 0\n    for item in items:\n        try:\n            result += len(item)\n        except TypeError:          # у объекта нет длины — пропускаем\n            pass\n    return result\n\n\nprint(total_length([\"abc\", [1, 2], 42, {\"k\": 1}]))   # 6\n```\n\nАльтернатива — `hasattr(obj, \"speak\")`, но она хуже: метод может существовать, но быть не тем, что вы ждёте. Минус утиной типизации — ошибки проявляются только при выполнении, поэтому важны тесты и аннотации типов.\n\n## Method Overriding: переопределение методов\nВ прошлом уроке вы переопределяли методы в дочерних классах. Это главный механизм полиморфизма через наследование: базовый класс задаёт **общий интерфейс**, потомки дают **свою реализацию**.\n\n```python\nclass Notification:\n    def __init__(self, text):\n        self.text = text\n\n    def send(self):\n        return f\"[?] {self.text}\"\n\n\nclass Email(Notification):\n    def send(self):\n        return f\"[email] {self.text}\"\n\n\nclass Sms(Notification):\n    def send(self):\n        return f\"[sms] {self.text[:20]}\"   # SMS короткие\n\n\ndef broadcast(notifications):\n    for n in notifications:\n        print(n.send())        # какой send — решается во время выполнения\n\n\nbroadcast([Email(\"Ваш заказ отправлен\"), Sms(\"Код подтверждения: 4821, никому не сообщайте\")])\n# [email] Ваш заказ отправлен\n# [sms] Код подтверждения: 4\n```\n\nФункция `broadcast` написана один раз и не знает о существовании `Email` и `Sms`. Добавьте завтра класс `Push(Notification)` — `broadcast` заработает с ним без изменений. Выбор нужной версии метода в момент вызова называют **динамической диспетчеризацией** (поздним связыванием).\n\nЧем переопределение отличается от утиной типизации? Здесь есть общий родитель, который документирует интерфейс и может дать реализацию по умолчанию. В Python оба подхода живут рядом; переопределение удобно, когда у объектов действительно есть общая логика.\n\n## Method Overloading: перегрузка методов\nВ Java или C++ **перегрузка** — это несколько методов с одним именем, но разными параметрами: `add(int, int)`, `add(double, double)`, `add(int, int, int)`. Компилятор выбирает версию по типам аргументов.\n\n**В Python классической перегрузки нет.** Если объявить два метода с одним именем, второй просто заменит первый:\n\n```python\nclass Calc:\n    def add(self, a, b):\n        return a + b\n\n    def add(self, a, b, c):      # перезаписал предыдущий add!\n        return a + b + c\n\n\nCalc().add(1, 2)   # TypeError: Calc.add() missing 1 required positional argument: 'c'\n```\n\nВместо перегрузки в Python используют гибкие параметры.\n\n### Значения по умолчанию и *args\n```python\nclass Calc:\n    def add(self, *numbers):\n        return sum(numbers)\n\n\nc = Calc()\nprint(c.add(1, 2))          # 3\nprint(c.add(1, 2, 3, 4))    # 10\nprint(c.add())              # 0\n\n\ndef greet(name, greeting=\"Привет\"):\n    return f\"{greeting}, {name}!\"\n\n\nprint(greet(\"Аня\"))                  # Привет, Аня!\nprint(greet(\"Аня\", \"Добрый вечер\"))  # Добрый вечер, Аня!\n```\n\n### Проверка типа внутри метода\nИногда поведение должно зависеть от типа аргумента:\n\n```python\ndef area(shape):\n    if isinstance(shape, (int, float)):          # число — сторона квадрата\n        return shape * shape\n    if isinstance(shape, tuple):                 # (w, h) — прямоугольник\n        w, h = shape\n        return w * h\n    raise TypeError(f\"Неизвестная фигура: {shape!r}\")\n```\n\n### functools.singledispatch\nСтандартная библиотека даёт аккуратный способ «перегрузить» функцию по типу **первого** аргумента:\n\n```python\nfrom functools import singledispatch\n\n\n@singledispatch\ndef describe(value):\n    return f\"что-то: {value!r}\"          # версия по умолчанию\n\n\n@describe.register\ndef _(value: int):\n    return f\"целое число {value}\"\n\n\n@describe.register\ndef _(value: list):\n    return f\"список из {len(value)} элементов\"\n\n\nprint(describe(5))          # целое число 5\nprint(describe([1, 2]))     # список из 2 элементов\nprint(describe(2.5))        # что-то: 2.5\n```\n\nТип берётся из аннотации параметра. Для методов класса есть `functools.singledispatchmethod`. Учтите, что `bool` — подкласс `int`, поэтому `describe(True)` выберет версию для `int`, если для `bool` нет своей.\n\nЕщё бывают **классовые методы как альтернативные конструкторы** — `Date.from_string(\"2024-05-01\")`, `Date.from_timestamp(...)`. Это тоже частая замена перегрузке конструктора, о `@classmethod` вы уже знаете.\n\n## Операторная перегрузка\n**Перегрузка операторов** — возможность задать, что делают `+`, `-`, `*`, `==`, `<`, `[]` и другие операторы с объектами вашего класса. За каждым оператором стоит **специальный метод** с двойными подчёркиваниями (dunder-метод). Выражение `a + b` Python превращает в вызов `a.__add__(b)`.\n\n> Подробно все такие методы разбираются в уроках про dunder-методы; здесь — только основные.\n\n- `__add__` — `+`, `__sub__` — `-`, `__mul__` — `*`, `__truediv__` — `/`;\n- `__eq__` — `==`, `__lt__` — `<`, `__le__` — `<=` (и `__gt__`, `__ge__`, `__ne__`);\n- `__neg__` — унарный минус `-a`, `__abs__` — `abs(a)`;\n- `__str__` — `str(a)` и `print(a)`, `__repr__` — представление для отладки.\n\n```python\nclass Vector:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\n    def __add__(self, other):\n        return Vector(self.x + other.x, self.y + other.y)\n\n    def __sub__(self, other):\n        return Vector(self.x - other.x, self.y - other.y)\n\n    def __mul__(self, k):                 # вектор * число\n        return Vector(self.x * k, self.y * k)\n\n    def __eq__(self, other):\n        return isinstance(other, Vector) and (self.x, self.y) == (other.x, other.y)\n\n    def __repr__(self):\n        return f\"Vector({self.x}, {self.y})\"\n\n\na = Vector(1, 2)\nb = Vector(3, 4)\nprint(a + b)            # Vector(4, 6)\nprint(b - a)            # Vector(2, 2)\nprint(a * 3)            # Vector(3, 6)\nprint(a == Vector(1, 2))  # True\n```\n\n### Отражённые операторы и NotImplemented\nВыражение `3 * a` Python сначала пробует как `int.__mul__(3, a)`. Целое число не умеет умножаться на `Vector` и возвращает специальное значение `NotImplemented`. Тогда Python пробует **отражённый** метод правого операнда: `a.__rmul__(3)`.\n\n```python\nclass Vector:\n    # ... как выше ...\n    def __mul__(self, k):\n        if not isinstance(k, (int, float)):\n            return NotImplemented          # «я так не умею» — пусть Python попробует другой вариант\n        return Vector(self.x * k, self.y * k)\n\n    __rmul__ = __mul__                     # 3 * v работает так же, как v * 3\n```\n\nЕсли оба варианта вернули `NotImplemented`, Python выбросит `TypeError: unsupported operand type(s)`. Возвращайте `NotImplemented` (не путать с исключением `NotImplementedError`!), когда операция с данным типом не поддерживается.\n\nПохожим образом `__radd__` нужен, чтобы ваш класс работал со встроенной `sum()`: она начинает с `0 + первый_элемент`, и для этого вызывается `первый_элемент.__radd__(0)`.\n\n### Сравнения и сортировка\nЕсли определить `__lt__`, объекты можно сортировать функцией `sorted` и искать `min`/`max`. Декоратор `functools.total_ordering` достраивает остальные сравнения по `__eq__` и одному из `__lt__`/`__le__`/`__gt__`/`__ge__`:\n\n```python\nfrom functools import total_ordering\n\n\n@total_ordering\nclass Money:\n    def __init__(self, kopecks):\n        self.kopecks = kopecks\n\n    def __eq__(self, other):\n        return self.kopecks == other.kopecks\n\n    def __lt__(self, other):\n        return self.kopecks < other.kopecks\n\n    def __repr__(self):\n        return f\"{self.kopecks // 100}.{self.kopecks % 100:02d} ₽\"\n\n\nprices = [Money(15000), Money(990), Money(4550)]\nprint(sorted(prices))          # [9.90 ₽, 45.50 ₽, 150.00 ₽]\nprint(Money(100) >= Money(50)) # True — >= достроен автоматически\n```\n\nПравила хорошей перегрузки: оператор должен вести себя **ожидаемо** (`+` не должен удалять файлы), не изменять операнды (возвращайте новый объект), сохранять привычные свойства (если `a == b`, то и `b == a`).\n\n## Полиморфизм функций\n**Полиморфная функция** — функция, которая корректно работает с аргументами разных типов. Встроенные функции Python почти все такие: `len`, `str`, `sorted`, `sum`, `max`, `iter`, `abs`. Секрет в том, что они делегируют работу специальным методам объекта:\n\n```python\n# len(x)   ->  x.__len__()\n# str(x)   ->  x.__str__()\n# abs(x)   ->  x.__abs__()\n# iter(x)  ->  x.__iter__()\n# x in y   ->  y.__contains__(x)\n```\n\nСвои функции тоже стоит писать полиморфными: опираться на поведение аргументов, а не на их конкретный тип.\n\n```python\ndef describe_all(items):\n    return [f\"{type(x).__name__}: {len(x)}\" for x in items]\n\n\nprint(describe_all([\"abc\", [1, 2], {1, 2, 3}, (7,)]))\n# ['str: 3', 'list: 2', 'set: 3', 'tuple: 1']\n```\n\nФункция не знает ни про строки, ни про множества — ей нужна лишь поддержка `len`. Для «кастомного» поведения по типу есть `singledispatch`, о котором шла речь выше.\n\n## Полиморфизм объектов\n**Полиморфизм объектов** — возможность обращаться с объектами разных классов одинаково, обычно храня их в одной коллекции:\n\n```python\nclass Circle:\n    def __init__(self, r):\n        self.r = r\n\n    def area(self):\n        return 3.14159 * self.r ** 2\n\n\nclass Square:\n    def __init__(self, a):\n        self.a = a\n\n    def area(self):\n        return self.a ** 2\n\n\nshapes = [Circle(1), Square(2), Circle(0.5)]\nprint(round(sum(s.area() for s in shapes), 2))   # 7.93\nbiggest = max(shapes, key=lambda s: s.area())\nprint(type(biggest).__name__)                     # Square\n```\n\nЭто позволяет заменять длинные цепочки `if/elif` по типу на вызов метода. Сравните:\n\n```python\n# Плохо: каждое добавление фигуры требует правки этой функции\ndef area(shape):\n    if shape[\"type\"] == \"circle\":\n        return 3.14159 * shape[\"r\"] ** 2\n    elif shape[\"type\"] == \"square\":\n        return shape[\"a\"] ** 2\n\n# Хорошо: каждая фигура сама знает свою площадь\ntotal = sum(s.area() for s in shapes)\n```\n\nЭтот приём называют «заменой условия полиморфизмом» — один из самых полезных рефакторингов.\n\n## Протоколы объектов\n**Протокол** — это набор специальных методов, реализовав которые, объект начинает поддерживать определённое поведение языка. Протокол не требует наследования — это формализованная утиная типизация.\n\n- **протокол размера**: `__len__` → работает `len(obj)` и проверка пустоты `if obj:` (если нет `__bool__`);\n- **протокол последовательности**: `__getitem__` (и `__len__`) → индексация `obj[i]`, а также `for` и `in` по старому механизму;\n- **протокол итерации**: `__iter__` (возвращает итератор) и `__next__` у итератора → `for x in obj`, `list(obj)`, распаковка;\n- **протокол вхождения**: `__contains__` → `x in obj`;\n- **протокол вызова**: `__call__` → `obj(...)`, объект ведёт себя как функция;\n- **протокол контекстного менеджера**: `__enter__` и `__exit__` → `with obj:`;\n- **протокол строкового представления**: `__str__`, `__repr__`;\n- **протокол истинности**: `__bool__` → `if obj:`.\n\n```python\nclass Playlist:\n    def __init__(self, name, songs):\n        self.name = name\n        self.songs = list(songs)\n\n    def __len__(self):\n        return len(self.songs)\n\n    def __getitem__(self, index):\n        return self.songs[index]\n\n    def __iter__(self):\n        return iter(self.songs)\n\n    def __contains__(self, song):\n        return song.lower() in (s.lower() for s in self.songs)\n\n    def __str__(self):\n        return f\"{self.name} ({len(self)} песен)\"\n\n\np = Playlist(\"Дорога\", [\"Кукушка\", \"Звезда\", \"Группа крови\"])\nprint(len(p))              # 3\nprint(p[0], p[-1])         # Кукушка Группа крови\nprint(\"звезда\" in p)       # True\nfor song in p:\n    print(song)            # три строки\nprint(p)                   # Дорога (3 песен)\nprint(sorted(p))           # ['Группа крови', 'Звезда', 'Кукушка']\n```\n\n`Playlist` не наследуется от `list`, но для остального кода выглядит как коллекция: работает `len`, индексация, `for`, `in`, `sorted`. Это и есть сила протоколов.\n\n### Протокол вызова: `__call__`\n\n```python\nclass Multiplier:\n    def __init__(self, k):\n        self.k = k\n\n    def __call__(self, x):\n        return x * self.k\n\n\ndouble = Multiplier(2)\nprint(double(21))                    # 42\nprint(list(map(double, [1, 2, 3])))  # [2, 4, 6] — объект работает как функция\n```\n\n### typing.Protocol\nДля статической проверки (mypy, IDE) протокол можно описать явно — без наследования:\n\n```python\nfrom typing import Protocol\n\n\nclass Speaker(Protocol):\n    def speak(self) -> str: ...\n\n\ndef make_noise(thing: Speaker) -> None:\n    print(thing.speak())\n```\n\nЛюбой класс с методом `speak() -> str` считается подходящим, даже если он ничего не знает о `Speaker`. Это «утиная типизация, проверяемая анализатором».\n\n## Практические советы\n- Пишите код в терминах поведения («у объекта есть `area()`»), а не конкретных классов.\n- Вместо цепочек `if isinstance` используйте переопределение методов или `singledispatch`.\n- Перегружайте операторы только там, где смысл очевиден (векторы, деньги, матрицы, даты).\n- В бинарных операторах возвращайте `NotImplemented` для неподдерживаемых типов.\n- Реализуя протокол, реализуйте его целиком: если есть `__eq__`, подумайте о `__hash__`; если есть `__len__` и `__getitem__`, поддержите отрицательные индексы.\n\n> Полиморфизм — это «один интерфейс, много реализаций». В Python он строится на утиной типизации и специальных методах: объект может быть чем угодно, если умеет то, что от него ждут.",
    "tasks": [
      {
        "q": "Утиная типизация.\n\nСоздайте три класса без общего родителя: «Duck» (метод «speak()» возвращает «Кря»), «Robot» («Бип-<номер>», номер задаётся в конструкторе) и «Radio» (у него НЕТ метода speak, есть только «play()», возвращающий «Музыка»). Напишите функцию «make_noise(thing)», которая пытается вызвать «thing.speak()» и возвращает результат, а если такого метода нет (AttributeError) — возвращает «<ИмяКласса> молчит».\n\nПрограмма создаёт объекты по словам и печатает результат «make_noise» для каждого.\n\nВходные данные:\nОдна строка — слова через пробел (от 1 до 10 слов): «duck», «robot<N>» (N — целое число без пробела, например robot7) или «radio».\n\nВыходные данные:\nПо одной строке на каждое слово, в порядке ввода: «Кря», «Бип-<N>» или «Radio молчит».",
        "lang": "python",
        "solution": "class Duck:\n    def speak(self):\n        return \"Кря\"\n\n\nclass Robot:\n    def __init__(self, number):\n        self.number = number\n\n    def speak(self):\n        return f\"Бип-{self.number}\"\n\n\nclass Radio:\n    def play(self):\n        return \"Музыка\"\n\n\ndef make_noise(thing):\n    try:\n        speak = thing.speak\n    except AttributeError:\n        return f\"{type(thing).__name__} молчит\"\n    return speak()\n\n\nthings = []\nfor word in input().split():\n    if word == \"duck\":\n        things.append(Duck())\n    elif word.startswith(\"robot\"):\n        things.append(Robot(int(word[5:])))\n    else:\n        things.append(Radio())\nfor t in things:\n    print(make_noise(t))",
        "method": "Функция не проверяет тип объекта — она просто пытается получить метод speak (стиль EAFP). Обратите внимание: в try находится только получение атрибута, а сам вызов — снаружи. Если бы speak() сам по ошибке выбросил AttributeError, мы бы не спрятали эту ошибку под видом «объект молчит».",
        "tests": [
          {
            "input": "duck robot7 radio",
            "expected": "Кря\nБип-7\nRadio молчит"
          },
          {
            "input": "radio radio",
            "expected": "Radio молчит\nRadio молчит"
          },
          {
            "input": "robot1 duck robot42",
            "expected": "Бип-1\nКря\nБип-42"
          }
        ]
      },
      {
        "q": "Переопределение методов: уведомления.\n\nБазовый класс «Notification(text)» с методом «send()», который возвращает «[?] <text>», и методом «cost()», возвращающим 0. Потомки:\n- «Email»: send() → «[email] <text>», cost() → 1;\n- «Sms»: send() → «[sms] <первые 10 символов text>» (если текст длиннее 10 символов, добавить «…» в конце), cost() → 5 за каждые начатые 10 символов текста;\n- «Push»: send() → «[push] <text в верхнем регистре>», cost() наследуется.\n\nПрограмма создаёт уведомления и печатает результат «send()» каждого и общую стоимость.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20).\nСледующие n строк — «тип:текст» (тип и текст разделены первым двоеточием). Тип — email, sms, push или любое другое слово (тогда создаётся базовый Notification). Текст может содержать пробелы и двоеточия.\n\nВыходные данные:\nn строк — результат «send()» каждого уведомления в порядке ввода.\nПоследняя строка — «Стоимость: <сумма cost() всех уведомлений>».",
        "lang": "python",
        "solution": "class Notification:\n    def __init__(self, text):\n        self.text = text\n\n    def send(self):\n        return f\"[?] {self.text}\"\n\n    def cost(self):\n        return 0\n\n\nclass Email(Notification):\n    def send(self):\n        return f\"[email] {self.text}\"\n\n    def cost(self):\n        return 1\n\n\nclass Sms(Notification):\n    def send(self):\n        short = self.text[:10] + (\"…\" if len(self.text) > 10 else \"\")\n        return f\"[sms] {short}\"\n\n    def cost(self):\n        return 5 * ((len(self.text) + 9) // 10)\n\n\nclass Push(Notification):\n    def send(self):\n        return f\"[push] {self.text.upper()}\"\n\n\nKINDS = {\"email\": Email, \"sms\": Sms, \"push\": Push}\nitems = []\nfor _ in range(int(input())):\n    kind, text = input().split(\":\", 1)\n    items.append(KINDS.get(kind, Notification)(text))\nfor n in items:\n    print(n.send())\nprint(f\"Стоимость: {sum(n.cost() for n in items)}\")",
        "method": "Основная программа вызывает send() и cost(), не зная, какой это класс, — выбор версии происходит во время выполнения (динамическая диспетчеризация). Push переопределяет только send(), а cost() берёт у родителя. «Каждые начатые 10 символов» — это округление вверх: (len + 9) // 10. split(\":\", 1) делит строку только по первому двоеточию, так что двоеточия внутри текста сохраняются.",
        "tests": [
          {
            "input": "2\nsms:Код подтверждения 1234\npush:скидка",
            "expected": "[sms] Код подтве…\n[push] СКИДКА\nСтоимость: 15"
          },
          {
            "input": "3\nemail:Заказ: отправлен\nfax:Привет\nsms:Коротко",
            "expected": "[email] Заказ: отправлен\n[?] Привет\n[sms] Коротко\nСтоимость: 6"
          },
          {
            "input": "1\nsms:ровно10сим",
            "expected": "[sms] ровно10сим\nСтоимость: 5"
          }
        ]
      },
      {
        "q": "«Перегрузка» метода через *args и значения по умолчанию.\n\nВ Python нет перегрузки методов по числу аргументов, поэтому создайте класс «Calc» с одним методом «add(self, *numbers, start=0)», который возвращает start + сумма всех numbers, и методом «describe(self, *numbers, start=0)», который возвращает строку «add(<аргументы через запятую с пробелом>) = <результат>», где в список аргументов последним добавляется «start=<start>», только если start не равен 0.\n\nПрограмма для каждой строки ввода вызывает «describe» и печатает результат.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10) — количество вызовов.\nСледующие n строк — аргументы вызова: целые числа через пробел и, возможно, в конце элемент вида «start=N» (N — целое число). Строка может быть пустой — это вызов без аргументов.\n\nВыходные данные:\nn строк — результат «describe» для каждой строки, например «add(1, 2, 3, start=10) = 16» или «add() = 0».",
        "lang": "python",
        "solution": "class Calc:\n    def add(self, *numbers, start=0):\n        return start + sum(numbers)\n\n    def describe(self, *numbers, start=0):\n        args = [str(n) for n in numbers]\n        if start != 0:\n            args.append(f\"start={start}\")\n        return f\"add({', '.join(args)}) = {self.add(*numbers, start=start)}\"\n\n\ncalc = Calc()\nn = int(input())\nfor _ in range(n):\n    parts = input().split()\n    start = 0\n    if parts and parts[-1].startswith(\"start=\"):\n        start = int(parts.pop()[6:])\n    print(calc.describe(*map(int, parts), start=start))",
        "method": "*numbers собирает любое количество позиционных аргументов в кортеж — один метод заменяет «add на 2, на 3, на N аргументов». Параметр после *numbers можно передать только по имени (keyword-only), поэтому start не перепутается с числами. Внутри describe числа снова распаковываются звёздочкой: self.add(*numbers, start=start). Пустая строка после split() даёт пустой список — это вызов без аргументов.",
        "tests": [
          {
            "input": "2\n1 2\n1 2 3 start=10",
            "expected": "add(1, 2) = 3\nadd(1, 2, 3, start=10) = 16"
          },
          {
            "input": "3\n5\n\nstart=7",
            "expected": "add(5) = 5\nadd() = 0\nadd(start=7) = 7"
          },
          {
            "input": "2\n-1 -2 -3 start=6\n100",
            "expected": "add(-1, -2, -3, start=6) = 0\nadd(100) = 100"
          }
        ]
      },
      {
        "q": "functools.singledispatch: описание значения по типу.\n\nНапишите функцию «describe(value)» с декоратором @singledispatch и отдельными реализациями:\n- по умолчанию: «другое: <repr(value)>»;\n- bool: «логическое: да» или «логическое: нет» (зарегистрируйте отдельно, иначе сработает версия для int);\n- int: «целое: <value>, чётное» или «..., нечётное»;\n- float: «дробное: <value с 2 знаками>»;\n- str: «строка из <len> символов»;\n- list: «список: » + описания элементов через « | » (рекурсивно вызывая describe); пустой список — «список: пусто».\n\nПрограмма превращает введённые слова в значения разных типов, собирает их в список и печатает описание этого списка.\n\nВходные данные:\nОдна строка — от 0 до 10 слов через пробел. Каждое слово превратите в значение по правилам:\n- «True» или «False» — bool;\n- «None» — None;\n- целое число (например «-4» или «12») — int;\n- число с точкой (например «2.5») — float;\n- всё остальное — str (само слово).\nЕсли строка пустая, список пуст.\n\nВыходные данные:\nОдна строка — результат «describe(список)», например «список: целое: 1, нечётное | строка из 2 символов | дробное: 2.50».",
        "lang": "python",
        "solution": "from functools import singledispatch\n\n\n@singledispatch\ndef describe(value):\n    return f\"другое: {value!r}\"\n\n\n@describe.register\ndef _(value: bool):\n    return \"логическое: \" + (\"да\" if value else \"нет\")\n\n\n@describe.register\ndef _(value: int):\n    return f\"целое: {value}, \" + (\"чётное\" if value % 2 == 0 else \"нечётное\")\n\n\n@describe.register\ndef _(value: float):\n    return f\"дробное: {value:.2f}\"\n\n\n@describe.register\ndef _(value: str):\n    return f\"строка из {len(value)} символов\"\n\n\n@describe.register\ndef _(value: list):\n    if not value:\n        return \"список: пусто\"\n    return \"список: \" + \" | \".join(describe(v) for v in value)\n\n\ndef parse(word):\n    if word == \"True\" or word == \"False\":\n        return word == \"True\"\n    if word == \"None\":\n        return None\n    if word.lstrip(\"-\").isdigit():\n        return int(word)\n    try:\n        return float(word)\n    except ValueError:\n        return word\n\n\nvalues = [parse(w) for w in input().split()]\nprint(describe(values))",
        "method": "singledispatch выбирает реализацию по типу первого аргумента, учитывая наследование: среди зарегистрированных типов берётся самый «близкий» в MRO типа значения. bool — подкласс int, поэтому без отдельной регистрации True описался бы как «целое: 1». Для типов без регистрации (None, кортеж) работает версия по умолчанию. Функция parse превращает слово в значение нужного типа: сначала проверяем особые слова, затем целое, затем пробуем float, а если не вышло — оставляем строку.",
        "tests": [
          {
            "input": "1 ab 2.5",
            "expected": "список: целое: 1, нечётное | строка из 2 символов | дробное: 2.50"
          },
          {
            "input": "True None -4 x",
            "expected": "список: логическое: да | другое: None | целое: -4, чётное | строка из 1 символов"
          },
          {
            "input": "False 7 3.14159 None слово 10",
            "expected": "список: логическое: нет | целое: 7, нечётное | дробное: 3.14 | другое: None | строка из 5 символов | целое: 10, чётное"
          }
        ]
      },
      {
        "q": "Перегрузка операторов: класс Vector.\n\nСоздайте класс «Vector(x, y)» с целыми координатами и методами:\n- «__add__» и «__sub__» — сложение и вычитание векторов (новый объект);\n- «__mul__» — умножение на целое число; для других типов вернуть NotImplemented; «__rmul__» — чтобы работало «число * вектор»;\n- «__neg__» — унарный минус;\n- «__eq__» — равенство координат;\n- «__abs__» — длина вектора (float);\n- «__repr__» — «Vector(x, y)».\n\nПрограмма создаёт векторы a и b и печатает результаты операций.\n\nВходные данные:\nПервая строка — координаты вектора a: два целых числа «x y».\nВторая строка — координаты вектора b: два целых числа «x y».\nТретья строка — целое число k.\n\nВыходные данные:\nДевять строк по порядку: a + b; a - b; a * k; k * b; -a; a == b; a + b == b + a; abs(a - b) с тремя знаками после точки; результат попытки «a * b» — перехватите TypeError и напечатайте «TypeError».\nВекторы печатаются в виде «Vector(x, y)», логические значения — True/False.",
        "lang": "python",
        "solution": "import math\n\n\nclass Vector:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\n    def __add__(self, other):\n        if not isinstance(other, Vector):\n            return NotImplemented\n        return Vector(self.x + other.x, self.y + other.y)\n\n    def __sub__(self, other):\n        if not isinstance(other, Vector):\n            return NotImplemented\n        return Vector(self.x - other.x, self.y - other.y)\n\n    def __mul__(self, k):\n        if not isinstance(k, int):\n            return NotImplemented\n        return Vector(self.x * k, self.y * k)\n\n    __rmul__ = __mul__\n\n    def __neg__(self):\n        return Vector(-self.x, -self.y)\n\n    def __eq__(self, other):\n        if not isinstance(other, Vector):\n            return NotImplemented\n        return self.x == other.x and self.y == other.y\n\n    def __abs__(self):\n        return math.hypot(self.x, self.y)\n\n    def __repr__(self):\n        return f\"Vector({self.x}, {self.y})\"\n\n\na = Vector(*map(int, input().split()))\nb = Vector(*map(int, input().split()))\nk = int(input())\nprint(a + b)\nprint(a - b)\nprint(a * k)\nprint(k * b)\nprint(-a)\nprint(a == b)\nprint(a + b == b + a)\nprint(f\"{abs(a - b):.3f}\")\ntry:\n    print(a * b)\nexcept TypeError:\n    print(\"TypeError\")",
        "method": "Каждый оператор — вызов специального метода: a + b → a.__add__(b), -a → a.__neg__(), abs(a) → a.__abs__(). Для «k * b» Python сначала пробует int.__mul__(k, b), получает NotImplemented и вызывает b.__rmul__(k). При «a * b» и __mul__, и __rmul__ возвращают NotImplemented, поэтому Python сам выбрасывает TypeError. Операции возвращают новые объекты и не меняют исходные векторы. Вектор с координатами-целыми удобно печатать через __repr__ — print использует его, если нет __str__.",
        "tests": [
          {
            "input": "1 2\n3 4\n2",
            "expected": "Vector(4, 6)\nVector(-2, -2)\nVector(2, 4)\nVector(6, 8)\nVector(-1, -2)\nFalse\nTrue\n2.828\nTypeError"
          },
          {
            "input": "0 0\n0 0\n5",
            "expected": "Vector(0, 0)\nVector(0, 0)\nVector(0, 0)\nVector(0, 0)\nVector(0, 0)\nTrue\nTrue\n0.000\nTypeError"
          },
          {
            "input": "-3 7\n2 -1\n-1",
            "expected": "Vector(-1, 6)\nVector(-5, 8)\nVector(3, -7)\nVector(-2, 1)\nVector(3, -7)\nFalse\nTrue\n9.434\nTypeError"
          }
        ]
      },
      {
        "q": "Сравнения и сортировка: класс Money с total_ordering.\n\nСоздайте класс «Money», хранящий сумму в копейках (int) в атрибуте «kopecks». Конструктор принимает строку вида «123.45» или «7» (рубли с необязательными копейками, 1–2 цифры после точки; «1.5» означает 1 рубль 50 копеек). Реализуйте «__eq__», «__lt__» (остальные сравнения — через @functools.total_ordering), «__add__» (сумма двух Money), «__radd__» (чтобы работала sum() со стартовым 0) и «__str__» — «<рубли>.<копейки двумя цифрами> ₽».\n\nПрограмма создаёт суммы из введённых строк и печатает сортировку, минимум, максимум, итог и наличие равных.\n\nВходные данные:\nОдна строка — от 1 до 10 сумм через пробел. Каждая сумма — рубли с необязательными копейками после точки (1–2 цифры), например «7», «10.5», «15.05».\n\nВыходные данные:\nПять строк:\n1) все суммы по возрастанию через «, » (запятая и пробел);\n2) «min: <наименьшая>»;\n3) «max: <наибольшая>»;\n4) «итого: <сумма через встроенную sum()>»;\n5) «есть равные: да» или «есть равные: нет».\nКаждая сумма печатается через «__str__»: «<рубли>.<копейки двумя цифрами> ₽», например «10.50 ₽».",
        "lang": "python",
        "solution": "from functools import total_ordering\n\n\n@total_ordering\nclass Money:\n    def __init__(self, text):\n        if isinstance(text, int):\n            self.kopecks = text\n            return\n        rub, _, kop = text.partition(\".\")\n        self.kopecks = int(rub) * 100 + int(kop.ljust(2, \"0\") or 0)\n\n    def __eq__(self, other):\n        if not isinstance(other, Money):\n            return NotImplemented\n        return self.kopecks == other.kopecks\n\n    def __lt__(self, other):\n        if not isinstance(other, Money):\n            return NotImplemented\n        return self.kopecks < other.kopecks\n\n    def __add__(self, other):\n        if isinstance(other, Money):\n            return Money(self.kopecks + other.kopecks)\n        if other == 0:\n            return Money(self.kopecks)\n        return NotImplemented\n\n    def __radd__(self, other):\n        return self.__add__(other)\n\n    def __str__(self):\n        return f\"{self.kopecks // 100}.{self.kopecks % 100:02d} ₽\"\n\n\nitems = [Money(s) for s in input().split()]\nprint(\", \".join(str(m) for m in sorted(items)))\nprint(f\"min: {min(items)}\")\nprint(f\"max: {max(items)}\")\nprint(f\"итого: {sum(items)}\")\nhas_equal = any(items[i] == items[j] for i in range(len(items)) for j in range(i + 1, len(items)))\nprint(\"есть равные: \" + (\"да\" if has_equal else \"нет\"))",
        "method": "Деньги хранятся в копейках целым числом — так нет ошибок округления float. sorted, min и max используют оператор <, то есть __lt__; total_ordering достраивает <=, > и >= из __eq__ и __lt__. Встроенная sum начинает с 0 и вычисляет 0 + первый элемент: int не умеет складываться с Money, поэтому вызывается Money.__radd__(0). «1.5» дополняем справа нулём до «50» копеек через ljust.",
        "tests": [
          {
            "input": "10.5 3 10.50",
            "expected": "3.00 ₽, 10.50 ₽, 10.50 ₽\nmin: 3.00 ₽\nmax: 10.50 ₽\nитого: 24.00 ₽\nесть равные: да"
          },
          {
            "input": "0.99 100 15.05",
            "expected": "0.99 ₽, 15.05 ₽, 100.00 ₽\nmin: 0.99 ₽\nmax: 100.00 ₽\nитого: 116.04 ₽\nесть равные: нет"
          },
          {
            "input": "7",
            "expected": "7.00 ₽\nmin: 7.00 ₽\nmax: 7.00 ₽\nитого: 7.00 ₽\nесть равные: нет"
          }
        ]
      },
      {
        "q": "Протоколы коллекции: класс Playlist.\n\nСоздайте класс «Playlist(name, songs)», который реализует:\n- «__len__» — число песен;\n- «__getitem__» — доступ по индексу (включая отрицательные) и по срезу (срез возвращает новый Playlist с именем «<name> (часть)»);\n- «__iter__» — перебор песен;\n- «__contains__» — проверка «песня in playlist» без учёта регистра;\n- «__bool__» — False для пустого плейлиста;\n- «__str__» — «<name>: <число> песен».\n\nПрограмма создаёт плейлист и печатает сведения о нём.\n\nВходные данные:\nПервая строка — название плейлиста.\nВторая строка — песни через точку с запятой «;» (без пробелов вокруг «;»). Строка может быть пустой — тогда плейлист пуст.\nТретья строка — название песни для проверки «in».\nЧетвёртая строка — два целых числа i j через пробел для среза [i:j].\n\nВыходные данные:\nПо порядку:\n1) str(p), например «Дорога: 3 песен»;\n2) «пустой» или «не пустой» (через «if p»);\n3) первая и последняя песни через « / » — эта строка печатается только если плейлист не пуст;\n4) «найдено» или «не найдено»;\n5) str(среза);\n6) песни среза через «, » (перебором for) — эта строка печатается только если срез не пуст.",
        "lang": "python",
        "solution": "class Playlist:\n    def __init__(self, name, songs):\n        self.name = name\n        self.songs = list(songs)\n\n    def __len__(self):\n        return len(self.songs)\n\n    def __getitem__(self, index):\n        if isinstance(index, slice):\n            return Playlist(f\"{self.name} (часть)\", self.songs[index])\n        return self.songs[index]\n\n    def __iter__(self):\n        return iter(self.songs)\n\n    def __contains__(self, song):\n        return song.lower() in (s.lower() for s in self.songs)\n\n    def __bool__(self):\n        return len(self.songs) > 0\n\n    def __str__(self):\n        return f\"{self.name}: {len(self)} песен\"\n\n\nname = input()\nraw = input()\nsongs = raw.split(\";\") if raw else []\nquery = input()\ni, j = map(int, input().split())\np = Playlist(name, songs)\nprint(p)\nprint(\"не пустой\" if p else \"пустой\")\nif p:\n    print(f\"{p[0]} / {p[-1]}\")\nprint(\"найдено\" if query in p else \"не найдено\")\npart = p[i:j]\nprint(part)\nprint(\", \".join(song for song in part))",
        "method": "Playlist не наследуется от list, но реализует протоколы, и поэтому с ним работают len, индексы, срезы, for, in и if. При срезе в __getitem__ приходит объект slice — по нему возвращаем новый Playlist, как это делают встроенные последовательности. Отрицательные индексы работают сами, потому что мы делегируем их списку. Если срез пуст, join вернёт пустую строку — последняя строка вывода будет пустой.",
        "tests": [
          {
            "input": "Дорога\nКукушка;Звезда;Группа крови\nзвезда\n0 2",
            "expected": "Дорога: 3 песен\nне пустой\nКукушка / Группа крови\nнайдено\nДорога (часть): 2 песен\nКукушка, Звезда"
          },
          {
            "input": "Пусто\n\nчто-то\n0 5",
            "expected": "Пусто: 0 песен\nпустой\nне найдено\nПусто (часть): 0 песен"
          },
          {
            "input": "Рок\nA;B;C;D;E\nf\n-3 10",
            "expected": "Рок: 5 песен\nне пустой\nA / E\nне найдено\nРок (часть): 3 песен\nC, D, E"
          }
        ]
      },
      {
        "q": "Полиморфизм объектов: «замена условия полиморфизмом».\n\nВ интернет-магазине разные способы доставки. Создайте классы с одинаковым интерфейсом «price(weight)» и «days()» (без общего родителя, утиная типизация):\n- «Courier»: price = 300 + 50 за каждый полный килограмм сверх первого (weight — вещественное, полные кг считаются как int(weight) - 1, но не меньше 0), days = 1;\n- «Post»: price = 150 + 20 × ceil(weight), days = 7;\n- «Pickup»: price = 0, days = 2.\n\nПрограмма считает цену и срок для каждого способа доставки и выбирает лучший по критерию.\n\nВходные данные:\nПервая строка — вес посылки, дробное положительное число (например «2.5»).\nВторая строка — критерий: «cheap» (самая низкая цена, при равенстве — меньше дней) или «fast» (меньше всего дней, при равенстве — дешевле).\n\nВыходные данные:\nТри строки в порядке Courier, Post, Pickup: «<Имя>: <цена> руб., <дни> дн.».\nПоследняя строка — «Выбор: <Имя>».",
        "lang": "python",
        "solution": "import math\n\n\nclass Courier:\n    def price(self, weight):\n        return 300 + 50 * max(int(weight) - 1, 0)\n\n    def days(self):\n        return 1\n\n\nclass Post:\n    def price(self, weight):\n        return 150 + 20 * math.ceil(weight)\n\n    def days(self):\n        return 7\n\n\nclass Pickup:\n    def price(self, weight):\n        return 0\n\n    def days(self):\n        return 2\n\n\nweight = float(input())\nmode = input().strip()\noptions = [Courier(), Post(), Pickup()]\nfor o in options:\n    print(f\"{type(o).__name__}: {o.price(weight)} руб., {o.days()} дн.\")\nif mode == \"cheap\":\n    best = min(options, key=lambda o: (o.price(weight), o.days()))\nelse:\n    best = min(options, key=lambda o: (o.days(), o.price(weight)))\nprint(f\"Выбор: {type(best).__name__}\")",
        "method": "Все способы доставки обрабатываются одним и тем же кодом: и печать, и выбор лучшего не содержат ни одного if по типу. Чтобы добавить, например, «Drone», достаточно написать новый класс с price и days и положить его в список. Ключ сортировки-кортеж (цена, дни) реализует «при равенстве — по второму критерию», потому что кортежи сравниваются поэлементно.",
        "tests": [
          {
            "input": "2.5\nfast",
            "expected": "Courier: 350 руб., 1 дн.\nPost: 210 руб., 7 дн.\nPickup: 0 руб., 2 дн.\nВыбор: Courier"
          },
          {
            "input": "0.3\ncheap",
            "expected": "Courier: 300 руб., 1 дн.\nPost: 170 руб., 7 дн.\nPickup: 0 руб., 2 дн.\nВыбор: Pickup"
          },
          {
            "input": "10\nfast",
            "expected": "Courier: 750 руб., 1 дн.\nPost: 350 руб., 7 дн.\nPickup: 0 руб., 2 дн.\nВыбор: Courier"
          }
        ]
      },
      {
        "q": "Протокол вызова и полиморфизм функций.\n\nСоздайте классы-«функции» с методом «__call__(self, x)»:\n- «Add(k)» — возвращает x + k;\n- «Mul(k)» — x * k;\n- «Pow(k)» — x ** k;\n- «Pipeline(*steps)» — применяет шаги по очереди: результат одного передаётся в следующий. Pipeline тоже вызываемый, поэтому его можно вкладывать в другой Pipeline. Метод «__len__» Pipeline возвращает общее число элементарных шагов (вложенные Pipeline разворачиваются рекурсивно).\n\nПрограмма собирает конвейер из описания и применяет его к числам.\n\nВходные данные:\nПервая строка — описание конвейера: шаги через пробел вида «add:3», «mul:2», «pow:2» (после двоеточия — целое число). Группа шагов в квадратных скобках «[ ... ]» — вложенный Pipeline; скобки отделены пробелами.\nВторая строка — целые числа через пробел.\n\nВыходные данные:\nДве строки:\n1) «шагов: <len(конвейера)>»;\n2) результаты применения конвейера к каждому числу, через пробел (используйте map — объект-конвейер ведёт себя как функция).",
        "lang": "python",
        "solution": "class Add:\n    def __init__(self, k):\n        self.k = k\n\n    def __call__(self, x):\n        return x + self.k\n\n\nclass Mul:\n    def __init__(self, k):\n        self.k = k\n\n    def __call__(self, x):\n        return x * self.k\n\n\nclass Pow:\n    def __init__(self, k):\n        self.k = k\n\n    def __call__(self, x):\n        return x ** self.k\n\n\nclass Pipeline:\n    def __init__(self, *steps):\n        self.steps = steps\n\n    def __call__(self, x):\n        for step in self.steps:\n            x = step(x)\n        return x\n\n    def __len__(self):\n        return sum(len(s) if isinstance(s, Pipeline) else 1 for s in self.steps)\n\n\nSTEPS = {\"add\": Add, \"mul\": Mul, \"pow\": Pow}\n\n\ndef parse(tokens, pos):\n    steps = []\n    while pos < len(tokens) and tokens[pos] != \"]\":\n        tok = tokens[pos]\n        if tok == \"[\":\n            inner, pos = parse(tokens, pos + 1)\n            steps.append(inner)\n        else:\n            name, k = tok.split(\":\")\n            steps.append(STEPS[name](int(k)))\n        pos += 1\n    return Pipeline(*steps), pos\n\n\npipeline, _ = parse(input().split(), 0)\nnumbers = list(map(int, input().split()))\nprint(f\"шагов: {len(pipeline)}\")\nprint(\" \".join(map(str, map(pipeline, numbers))))",
        "method": "Pipeline не знает, какие именно шаги у него внутри: он просто вызывает каждый как функцию. Поэтому шагом может быть Add, Mul, другой Pipeline или даже обычная функция Python — это полиморфизм через протокол вызова __call__. Тот же приём в __len__: вложенный Pipeline сам сообщает свою длину. map принимает любой вызываемый объект, а не только функции. Разбор скобок — рекурсивный: встретив «[», разбираем вложенный конвейер до «]».",
        "tests": [
          {
            "input": "add:1 [ mul:2 pow:2 ]\n1 2",
            "expected": "шагов: 3\n16 36"
          },
          {
            "input": "mul:3\n0 5 -2",
            "expected": "шагов: 1\n0 15 -6"
          },
          {
            "input": "[ add:2 [ pow:3 ] ] add:-1 mul:10\n-2 1 0",
            "expected": "шагов: 4\n-10 260 70"
          }
        ]
      },
      {
        "q": "Полином с перегрузкой операторов.\n\nСоздайте класс «Poly» — многочлен с целыми коэффициентами, хранящий список coeffs от младшей степени к старшей (без лишних нулей на конце, кроме случая нулевого многочлена [0]). Реализуйте:\n- «__add__», «__sub__», «__mul__» для двух многочленов (и для int через «__radd__»/«__rmul__» и проверку типа);\n- «__eq__»;\n- «__call__(x)» — значение в точке;\n- «__str__» — от старшей степени к младшей, нулевые члены пропускаются, формат членов: «3x^2», «x^2», «-x», «5», знаки между членами « + » / « - »; нулевой многочлен — «0».\n\nПрограмма создаёт многочлены a и b и печатает результаты операций.\n\nВходные данные:\nПервая строка — коэффициенты многочлена a от младшей степени к старшей, целые числа через пробел (например «1 1» — это x + 1).\nВторая строка — коэффициенты многочлена b в том же формате.\nТретья строка — целое число x.\n\nВыходные данные:\nВосемь строк по порядку: a; b; a + b; a - b; a * b; 2 * a; значение (a * b)(x); «a+b == b+a: True» или «a+b == b+a: False».\nМногочлены печатаются через «__str__» по правилам выше, например «x^2 - 1» или «0».",
        "lang": "python",
        "solution": "class Poly:\n    def __init__(self, coeffs):\n        c = list(coeffs) or [0]\n        while len(c) > 1 and c[-1] == 0:\n            c.pop()\n        self.coeffs = c\n\n    @staticmethod\n    def _wrap(other):\n        if isinstance(other, Poly):\n            return other\n        if isinstance(other, int):\n            return Poly([other])\n        return None\n\n    def __add__(self, other):\n        other = self._wrap(other)\n        if other is None:\n            return NotImplemented\n        n = max(len(self.coeffs), len(other.coeffs))\n        a = self.coeffs + [0] * (n - len(self.coeffs))\n        b = other.coeffs + [0] * (n - len(other.coeffs))\n        return Poly([x + y for x, y in zip(a, b)])\n\n    __radd__ = __add__\n\n    def __neg__(self):\n        return Poly([-c for c in self.coeffs])\n\n    def __sub__(self, other):\n        other = self._wrap(other)\n        if other is None:\n            return NotImplemented\n        return self + (-other)\n\n    def __mul__(self, other):\n        other = self._wrap(other)\n        if other is None:\n            return NotImplemented\n        res = [0] * (len(self.coeffs) + len(other.coeffs) - 1)\n        for i, x in enumerate(self.coeffs):\n            for j, y in enumerate(other.coeffs):\n                res[i + j] += x * y\n        return Poly(res)\n\n    __rmul__ = __mul__\n\n    def __eq__(self, other):\n        other = self._wrap(other)\n        if other is None:\n            return NotImplemented\n        return self.coeffs == other.coeffs\n\n    def __call__(self, x):\n        result = 0\n        for c in reversed(self.coeffs):\n            result = result * x + c\n        return result\n\n    def __str__(self):\n        parts = []\n        for power in range(len(self.coeffs) - 1, -1, -1):\n            c = self.coeffs[power]\n            if c == 0:\n                continue\n            a = abs(c)\n            if power == 0:\n                body = str(a)\n            else:\n                body = (\"\" if a == 1 else str(a)) + (\"x\" if power == 1 else f\"x^{power}\")\n            if not parts:\n                parts.append((\"-\" if c < 0 else \"\") + body)\n            else:\n                parts.append((\" - \" if c < 0 else \" + \") + body)\n        return \"\".join(parts) or \"0\"\n\n\na = Poly(map(int, input().split()))\nb = Poly(map(int, input().split()))\nx = int(input())\nprint(a)\nprint(b)\nprint(a + b)\nprint(a - b)\nprint(a * b)\nprint(2 * a)\nprint((a * b)(x))\nprint(f\"a+b == b+a: {a + b == b + a}\")",
        "method": "Каждый оператор реализован специальным методом, а _wrap превращает int в многочлен-константу, поэтому 2 * a работает через __rmul__. Вычитание выражено через сложение и унарный минус — меньше дублирования. Умножение — классическая свёртка: коэффициент при x^(i+j) накапливает произведения. __call__ использует схему Горнера, и объект-многочлен можно вызывать как функцию. Конструктор убирает старшие нули, чтобы, например, (x + 1) - (x + 1) превращалось в «0», а равенство сравнивало канонические списки.",
        "tests": [
          {
            "input": "1 1\n-1 1\n2",
            "expected": "x + 1\nx - 1\n2x\n2\nx^2 - 1\n2x + 2\n3\na+b == b+a: True"
          },
          {
            "input": "0 0 3\n5 -1\n-1",
            "expected": "3x^2\n-x + 5\n3x^2 - x + 5\n3x^2 + x - 5\n-3x^3 + 15x^2\n6x^2\n18\na+b == b+a: True"
          },
          {
            "input": "2 -3 1\n-2 3 -1\n10",
            "expected": "x^2 - 3x + 2\n-x^2 + 3x - 2\n0\n2x^2 - 6x + 4\n-x^4 + 6x^3 - 13x^2 + 12x - 4\n2x^2 - 6x + 4\n-5184\na+b == b+a: True"
          }
        ]
      }
    ],
    "quiz": [
      {
        "q": "Что такое полиморфизм?",
        "o": [
          "Возможность скрыть атрибуты объекта",
          "Создание класса на основе другого",
          "Работа с объектами разных типов через единый интерфейс",
          "Хранение объектов в списке"
        ],
        "a": 2,
        "e": "Один интерфейс — много реализаций: код вызывает метод, а каждый объект выполняет его по-своему."
      },
      {
        "q": "Что важно при утиной типизации?",
        "o": [
          "Наличие у объекта нужных методов и поведения",
          "Наследование от общего базового класса",
          "Совпадение имени класса",
          "Аннотации типов у всех параметров"
        ],
        "a": 0,
        "e": "«Если крякает как утка — это утка»: Python не проверяет класс, ему важно, что объект умеет."
      },
      {
        "q": "Что произойдёт, если в классе объявить два метода add с разным числом параметров?",
        "o": [
          "Python выберет нужный по числу аргументов",
          "Ошибка при объявлении класса",
          "Оба будут доступны как add_1 и add_2",
          "Второе объявление заменит первое"
        ],
        "a": 3,
        "e": "Тело класса выполняется как обычный код: второе присваивание имени add перезаписывает первое. Классической перегрузки в Python нет."
      },
      {
        "q": "Какой метод вызывается для выражения a + b?",
        "o": [
          "a.__plus__(b)",
          "a.__add__(b)",
          "b.__add__(a)",
          "add(a, b)"
        ],
        "a": 1,
        "e": "Оператор + вызывает a.__add__(b); если тот вернул NotImplemented, Python пробует b.__radd__(a)."
      },
      {
        "q": "Зачем методу __mul__ возвращать NotImplemented?",
        "o": [
          "Чтобы сообщить: «с этим типом не умею», и дать Python попробовать __rmul__ другого операнда",
          "Чтобы остановить программу с ошибкой",
          "Это то же самое, что raise NotImplementedError",
          "Чтобы вернуть None"
        ],
        "a": 0,
        "e": "NotImplemented — специальное значение для бинарных операторов. Если оба операнда его вернут, Python выбросит TypeError."
      },
      {
        "q": "Почему встроенная sum() не работает с объектами без __radd__?",
        "o": [
          "sum работает только со списками",
          "sum требует __len__",
          "sum начинает с 0, а 0 + obj вызывает obj.__radd__(0)",
          "sum вызывает __iadd__"
        ],
        "a": 2,
        "e": "int.__add__(0, obj) возвращает NotImplemented, и Python обращается к obj.__radd__(0)."
      },
      {
        "q": "Что делает декоратор functools.total_ordering?",
        "o": [
          "Сортирует атрибуты класса",
          "Достраивает недостающие методы сравнения по __eq__ и одному из __lt__/__le__/__gt__/__ge__",
          "Запрещает сравнение объектов",
          "Делает объекты хешируемыми"
        ],
        "a": 1,
        "e": "Достаточно определить __eq__ и, например, __lt__ — остальные сравнения появятся автоматически."
      },
      {
        "q": "Какой метод нужен, чтобы работала проверка «x in obj» напрямую?",
        "o": [
          "__in__",
          "__has__",
          "__find__",
          "__contains__"
        ],
        "a": 3,
        "e": "Оператор in вызывает __contains__. Без него Python попробует перебрать объект через __iter__ или __getitem__."
      },
      {
        "q": "Что делает @singledispatch?",
        "o": [
          "Выбирает реализацию функции по типу первого аргумента",
          "Запрещает вызывать функцию дважды",
          "Кэширует результат функции",
          "Выбирает реализацию по числу аргументов"
        ],
        "a": 0,
        "e": "singledispatch — способ «перегрузить» функцию по типу первого аргумента: реализации регистрируются через .register."
      },
      {
        "q": "Объект какого класса можно вызывать как функцию obj(5)?",
        "o": [
          "Любого класса",
          "Класса с методом __call__",
          "Только наследника function",
          "Класса с методом __init__"
        ],
        "a": 1,
        "e": "Протокол вызова: obj(5) превращается в obj.__call__(5)."
      }
    ]
  }
]);
