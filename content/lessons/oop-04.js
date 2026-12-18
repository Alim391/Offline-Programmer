// ООП в Python: специальные методы (dunder) — части 4–6.
addLessons("oop", [
 {
  "id": "oop-60-4",
  "body": "## О чём этот урок\nВ прошлой части вы познакомились с **отражёнными** методами (`__radd__`, `__rsub__`, `__rmul__` и другими): Python вызывает их у правого операнда, когда левый не умеет выполнить операцию. В этом уроке мы закончим список отражённых методов (`__rmod__`, `__rdivmod__`, `__rpow__`) и перейдём к большой новой группе — методам **составного присваивания** (in-place): `__iadd__`, `__isub__`, `__imul__` и так далее. Именно они срабатывают, когда вы пишете `x += 1`, `items *= 2` или `flags |= mask`.\n\nНапомним общую схему вычисления `a OP b`:\n\n- сначала Python вызывает `a.__op__(b)`;\n- если такого метода нет или он вернул `NotImplemented`, вызывается `b.__rop__(a)`;\n- если и это не помогло — возникает `TypeError`.\n\n> Особый случай: если тип правого операнда — подкласс типа левого и переопределяет отражённый метод, Python сначала спрашивает правый операнд.\n\n## Отражённые методы: завершаем список\n### __rmod__() — отражённый остаток от деления\nВыражение `a % b` сначала пробует `a.__mod__(b)`. Если левый операнд — обычное число, а правый — ваш объект, `int.__mod__` вернёт `NotImplemented`, и Python вызовет `b.__rmod__(a)`. Внутри `__rmod__` объект стоит **справа**, поэтому вычислять нужно `other % self`, а не наоборот.\n\n```python\nclass Mod:\n    \"\"\"Модуль для арифметики по модулю: 17 % Mod(5).\"\"\"\n    def __init__(self, n):\n        self.n = n\n\n    def __rmod__(self, other):\n        if not isinstance(other, int):\n            return NotImplemented\n        return other % self.n      # объект справа: other % self\n\n    def __repr__(self):\n        return f\"Mod({self.n})\"\n\nm = Mod(5)\nprint(17 % m)    # 2   -> int.__mod__ вернул NotImplemented, затем m.__rmod__(17)\nprint(-3 % m)    # 2   -> остаток в Python имеет знак делителя\n```\n\nСамая частая ошибка — перепутать порядок: написать `self.n % other`. Для сложения и умножения это не важно (они коммутативны), а для `%` результат станет совершенно другим.\n\n### __rdivmod__() — отражённый divmod\nВстроенная функция `divmod(a, b)` возвращает пару `(a // b, a % b)`. Она вызывает `a.__divmod__(b)`, а при неудаче — `b.__rdivmod__(a)`. Метод должен вернуть кортеж из двух значений.\n\n```python\nclass Minutes:\n    \"\"\"Сколько полных часов и минут в числе минут: divmod(130, Minutes(60)).\"\"\"\n    def __init__(self, size):\n        self.size = size\n\n    def __rdivmod__(self, other):\n        if not isinstance(other, int):\n            return NotImplemented\n        return other // self.size, other % self.size\n\nhour = Minutes(60)\nprint(divmod(130, hour))   # (2, 10)\nprint(divmod(59, hour))    # (0, 59)\n```\n\nОбратите внимание: у `divmod` нет оператора-символа, поэтому `__rdivmod__` вызывается только через функцию `divmod()`. Если вы реализуете и `__rfloordiv__`, и `__rmod__`, хорошая практика — сделать так, чтобы `divmod(a, x)` совпадал с `(a // x, a % x)`.\n\n### __rpow__() — отражённое возведение в степень\n`a ** b` вызывает `a.__pow__(b)`, затем `b.__rpow__(a)`. Значит, внутри `__rpow__` нужно вычислить `other ** self`: число в степени нашего объекта.\n\n```python\nclass Exp:\n    \"\"\"Показатель степени: 2 ** Exp(10).\"\"\"\n    def __init__(self, k):\n        self.k = k\n\n    def __rpow__(self, base):\n        if not isinstance(base, (int, float)):\n            return NotImplemented\n        return base ** self.k     # основание пришло слева\n\nprint(2 ** Exp(10))   # 1024\nprint(3 ** Exp(0))    # 1\n```\n\nУ `__pow__` есть необязательный третий аргумент: `pow(a, b, mod)` вызывает `a.__pow__(b, mod)`. Начиная с Python 3.8 `__rpow__` тоже может принимать `mod=None`, но тернарный `pow()` никогда не пробует отражённый метод, поэтому на практике третий параметр в `__rpow__` почти не используется.\n\n### Типичные ошибки с отражёнными методами\n- Перепутан порядок операндов: в `__rmod__`, `__rpow__`, `__rdivmod__` объект стоит **справа**.\n- Возврат `None` вместо `NotImplemented` для неподдерживаемых типов: `None` будет принят как результат, и ошибка останется незамеченной.\n- Вызов исключения `TypeError` вручную вместо `NotImplemented`: тогда у Python не будет шанса попробовать другой способ.\n\n## Составное присваивание: что такое in-place операторы\nЗапись `x += y` называется **составным (расширенным) присваиванием**. Кажется, что это просто сокращение для `x = x + y`, но на самом деле у неё есть собственные специальные методы. Python выполняет `x += y` так:\n\n- если у объекта `x` есть `__iadd__`, вызывается `x.__iadd__(y)`, и **результат присваивается** переменной `x`;\n- если метода нет или он вернул `NotImplemented`, Python откатывается к обычному `x = x + y` (то есть к `__add__`, а затем `__radd__`).\n\nБуква `i` означает **in-place** — «на месте». Смысл таких методов в том, что изменяемый объект может **изменить себя**, не создавая новый объект. Это быстрее (не нужно копировать данные) и меняет поведение для всех, кто ссылается на тот же объект.\n\n```python\na = [1, 2]\nb = a           # b и a — один и тот же список\na += [3]        # list.__iadd__ меняет список на месте\nprint(b)        # [1, 2, 3]  -> изменение видно через b\n\ns = (1, 2)\nt = s\ns += (3,)       # у кортежа нет __iadd__, работает s = s + (3,)\nprint(t)        # (1, 2)     -> t указывает на старый кортеж\nprint(s)        # (1, 2, 3)\n```\n\nЭто главное, что нужно понять: для **изменяемых** типов `+=` меняет объект, для **неизменяемых** (int, str, tuple) создаёт новый.\n\n### Правило: in-place метод должен вернуть результат\nРезультат `__iadd__` присваивается переменной. Поэтому изменяемый объект почти всегда возвращает `self`. Если забыть `return`, метод вернёт `None`, и переменная станет равна `None`:\n\n```python\nclass Bad:\n    def __init__(self):\n        self.items = []\n    def __iadd__(self, x):\n        self.items.append(x)     # забыли return self!\n\nb = Bad()\nb += 5\nprint(b)        # None  -> объект потерян\n```\n\n## __iadd__() — сложение на месте\nКлассический пример — корзина или накопитель, к которому добавляют элементы оператором `+=`.\n\n```python\nclass Cart:\n    def __init__(self):\n        self.items = []\n\n    def __iadd__(self, item):\n        if not isinstance(item, str):\n            return NotImplemented\n        self.items.append(item)\n        return self                 # обязательно!\n\n    def __repr__(self):\n        return f\"Cart({self.items})\"\n\ncart = Cart()\nsame = cart\ncart += \"хлеб\"\ncart += \"молоко\"\nprint(cart)          # Cart(['хлеб', 'молоко'])\nprint(same is cart)  # True -> объект тот же, он изменился на месте\n```\n\nЕсли `__iadd__` вернул `NotImplemented`, а `__add__` не определён, получится `TypeError: unsupported operand type(s) for +=`.\n\n### Откат к __add__\nЕсли вы определили только `__add__`, оператор `+=` всё равно работает, но создаёт новый объект:\n\n```python\nclass Money:\n    def __init__(self, cents):\n        self.cents = cents\n    def __add__(self, other):\n        return Money(self.cents + other.cents)\n\na = Money(100)\nold = a\na += Money(50)\nprint(a.cents, old.cents)   # 150 100\nprint(a is old)             # False -> новый объект\n```\n\nДля неизменяемых «значений» (деньги, точки, векторы-значения) это правильное поведение: **не определяйте** `__iadd__`, и `+=` будет безопасно создавать новые объекты.\n\n## __isub__() — вычитание на месте\n`x -= y` вызывает `x.__isub__(y)`. Пример — склад, с которого списывают товар, с проверкой остатка:\n\n```python\nclass Stock:\n    def __init__(self, qty):\n        self.qty = qty\n\n    def __isub__(self, n):\n        if n > self.qty:\n            raise ValueError(\"Недостаточно товара\")\n        self.qty -= n\n        return self\n\ns = Stock(10)\ns -= 3\nprint(s.qty)   # 7\n```\n\n## __imul__() — умножение на месте\n`x *= y` вызывает `__imul__`. У списков `items *= 3` повторяет содержимое на месте. В своём классе это может быть, например, масштабирование:\n\n```python\nclass Recipe:\n    def __init__(self, **amounts):\n        self.amounts = amounts\n\n    def __imul__(self, k):\n        for name in self.amounts:\n            self.amounts[name] *= k\n        return self\n\nr = Recipe(мука=200, сахар=50)\nr *= 2\nprint(r.amounts)   # {'мука': 400, 'сахар': 100}\n```\n\n## __imatmul__() — матричное умножение на месте\nОператор `@=` вызывает `__imatmul__`. Встроенные типы Python его не используют, но он нужен библиотекам вроде numpy. Пример с матрицей 2×2:\n\n```python\nclass M2:\n    def __init__(self, a, b, c, d):\n        self.v = [a, b, c, d]\n\n    def __imatmul__(self, o):\n        a, b, c, d = self.v\n        e, f, g, h = o.v\n        self.v = [a*e + b*g, a*f + b*h, c*e + d*g, c*f + d*h]\n        return self\n\nm = M2(1, 1, 1, 0)\nm @= M2(1, 1, 1, 0)\nprint(m.v)   # [2, 1, 1, 1]\n```\n\n## __itruediv__() и __ifloordiv__() — деление на месте\n`x /= y` вызывает `__itruediv__`, `x //= y` — `__ifloordiv__`. Удобно для «нормализации» данных, хранящихся внутри объекта:\n\n```python\nclass Scores:\n    def __init__(self, values):\n        self.values = list(values)\n\n    def __itruediv__(self, k):\n        self.values = [v / k for v in self.values]\n        return self\n\n    def __ifloordiv__(self, k):\n        self.values = [v // k for v in self.values]\n        return self\n\ns = Scores([10, 15, 20])\ns //= 4\nprint(s.values)   # [2, 3, 5]\ns /= 2\nprint(s.values)   # [1.0, 1.5, 2.5]\n```\n\n## __imod__() — остаток на месте\n`x %= y` вызывает `__imod__`. Пример — угол, который всегда хранится в диапазоне 0–359:\n\n```python\nclass Angle:\n    def __init__(self, deg):\n        self.deg = deg\n\n    def __imod__(self, n):\n        self.deg %= n\n        return self\n\na = Angle(725)\na %= 360\nprint(a.deg)   # 5\n```\n\nВнутри метода `self.deg %= n` — это обычное составное присваивание для числа `int`, оно создаёт новое число и записывает его в атрибут.\n\n## __ipow__() — возведение в степень на месте\n`x **= y` вызывает `__ipow__`. Как и у остальных методов, результат нужно вернуть:\n\n```python\nclass Growth:\n    def __init__(self, factor):\n        self.factor = factor\n\n    def __ipow__(self, n):\n        self.factor = self.factor ** n\n        return self\n\ng = Growth(2)\ng **= 5\nprint(g.factor)   # 32\n```\n\n## Битовые in-place операторы: __iand__(), __ior__(), __ixor__()\nОператоры `&=`, `|=` и `^=` вызывают `__iand__`, `__ior__` и `__ixor__`. Их обожают множества: `s |= {4}` добавляет элементы в то же самое множество, а у словарей (Python 3.9+) `d |= other` обновляет словарь на месте.\n\n```python\ntags = {\"python\"}\nalias = tags\ntags |= {\"oop\"}         # set.__ior__ — изменение на месте\nprint(alias)            # {'python', 'oop'} (порядок элементов множества может отличаться)\n\nconf = {\"debug\": False}\nconf |= {\"debug\": True, \"port\": 8080}\nprint(conf)             # {'debug': True, 'port': 8080}\n```\n\nСделаем класс флагов доступа, где права хранятся битами одного числа:\n\n```python\nclass Flags:\n    NAMES = [\"read\", \"write\", \"exec\"]\n\n    def __init__(self, mask=0):\n        self.mask = mask\n\n    def _m(self, other):\n        return other.mask if isinstance(other, Flags) else other\n\n    def __ior__(self, other):      # добавить права\n        self.mask |= self._m(other)\n        return self\n\n    def __iand__(self, other):     # оставить только общие\n        self.mask &= self._m(other)\n        return self\n\n    def __ixor__(self, other):     # переключить права\n        self.mask ^= self._m(other)\n        return self\n\n    def __repr__(self):\n        on = [n for i, n in enumerate(Flags.NAMES) if self.mask >> i & 1]\n        return \"Flags(\" + \", \".join(on) + \")\"\n\nf = Flags()\nf |= 0b011\nprint(f)        # Flags(read, write)\nf ^= 0b110\nprint(f)        # Flags(read, exec)\nf &= 0b001\nprint(f)        # Flags(read)\n```\n\n## Подводные камни составного присваивания\n### Кортеж со списком внутри\nИзвестная головоломка: элемент кортежа — список, и мы пишем `t[0] += [1]`. Python выполняет это в два шага: сначала `t[0].__iadd__([1])` (список успешно меняется), затем присваивание `t[0] = результат` — и тут кортеж выбрасывает `TypeError`. В итоге и ошибка, и изменённый список:\n\n```python\nt = ([0],)\ntry:\n    t[0] += [1]\nexcept TypeError as e:\n    print(\"Ошибка:\", e)   # Ошибка: 'tuple' object does not support item assignment\nprint(t)                  # ([0, 1],)\n```\n\n### Аргумент функции по умолчанию и общие ссылки\nЕсли функция получила список и делает `items += [...]`, она меняет **список вызывающего кода**, а `items = items + [...]` — нет. Помните об этом, когда пишете `__iadd__` для своих контейнеров: это осознанное решение «изменяемый объект меняется для всех владельцев ссылки».\n\n### Когда определять in-place методы\n- Класс **изменяемый** (контейнер, накопитель, буфер) — определяйте `__iadd__` и подобные, меняйте `self` и возвращайте `self`.\n- Класс **неизменяемый** (значение: деньги, дата, точка) — не определяйте их; `+=` откатится к `__add__` и создаст новый объект.\n- Для неподдерживаемого типа операнда возвращайте `NotImplemented`, а не `None`.\n\n> Короткое правило: in-place метод = изменить self + вернуть self.\n\n## Итоговая таблица соответствий\n- `x %= y` → `__imod__`, отражённый `y.__rmod__` используется для `a % x`\n- `divmod(a, x)` → `x.__rdivmod__(a)`, если у `a` нет подходящего `__divmod__`\n- `a ** x` → `x.__rpow__(a)`\n- `x += y` → `__iadd__`, `x -= y` → `__isub__`, `x *= y` → `__imul__`, `x @= y` → `__imatmul__`\n- `x /= y` → `__itruediv__`, `x //= y` → `__ifloordiv__`, `x **= y` → `__ipow__`\n- `x &= y` → `__iand__`, `x |= y` → `__ior__`, `x ^= y` → `__ixor__`\n\nВо всех in-place случаях при отсутствии метода Python использует обычный оператор и присваивает новый объект. В следующей части мы закончим in-place операторы сдвигами и перейдём к протоколам контейнеров и доступа к атрибутам.",
  "tasks": [
   {
    "q": "Создайте класс «Mod» с атрибутом n и методом «__rmod__», чтобы выражение «a % Mod(n)» (слева — обычное целое число) возвращало остаток от деления a на n. Если левый операнд — не целое число, метод возвращает «NotImplemented».\n\nВходные данные:\nПервая строка — целое число n (от 1 до 100) — делитель.\nВторая строка — целые числа через пробел (от 1 до 20 чисел, каждое от -1000 до 1000).\n\nВыходные данные:\nДля каждого числа a в порядке ввода — одна строка «a % n = r», где r вычислен именно как «a % Mod(n)». Например: «17 % 5 = 2».",
    "lang": "python",
    "solution": "class Mod:\n    def __init__(self, n):\n        self.n = n\n\n    def __rmod__(self, other):\n        if not isinstance(other, int):\n            return NotImplemented\n        return other % self.n\n\n\nn = int(input())\nm = Mod(n)\nfor a in map(int, input().split()):\n    print(f\"{a} % {n} = {a % m}\")",
    "method": "У «int» нет способа поделить себя на объект «Mod», поэтому «int.__mod__» возвращает «NotImplemented», и Python вызывает «m.__rmod__(a)». Объект стоит справа, значит считаем «other % self.n», а не наоборот. Остаток в Python имеет знак делителя: «-3 % 5» равно 2.",
    "tests": [
     {
      "input": "5\n17 -3 10",
      "expected": "17 % 5 = 2\n-3 % 5 = 2\n10 % 5 = 0"
     },
     {
      "input": "3\n0 1 2 3 4",
      "expected": "0 % 3 = 0\n1 % 3 = 1\n2 % 3 = 2\n3 % 3 = 0\n4 % 3 = 1"
     },
     {
      "input": "7\n100 -100 7 -1",
      "expected": "100 % 7 = 2\n-100 % 7 = 5\n7 % 7 = 0\n-1 % 7 = 6"
     }
    ]
   },
   {
    "q": "Создайте класс «Box» (коробка вместимостью size предметов) с методом «__rdivmod__», чтобы «divmod(количество, Box(size))» возвращал пару: сколько коробок заполнено целиком и сколько предметов осталось.\n\nВходные данные:\nПервая строка — целое число size (от 1 до 100) — вместимость коробки.\nВторая строка — целые неотрицательные количества предметов через пробел (от 1 до 20 чисел, каждое до 10 000).\n\nВыходные данные:\nДля каждого количества в порядке ввода — одна строка «<количество>: коробок <q>, осталось <r>», где q и r получены как «divmod(количество, box)». Например: «30: коробок 2, осталось 6».",
    "lang": "python",
    "solution": "class Box:\n    def __init__(self, size):\n        self.size = size\n\n    def __rdivmod__(self, other):\n        if not isinstance(other, int):\n            return NotImplemented\n        return other // self.size, other % self.size\n\n\nbox = Box(int(input()))\nfor total in map(int, input().split()):\n    q, r = divmod(total, box)\n    print(f\"{total}: коробок {q}, осталось {r}\")",
    "method": "Функция «divmod(a, b)» сначала пробует «a.__divmod__(b)»; для int и чужого объекта получается «NotImplemented», и вызывается «b.__rdivmod__(a)». Метод возвращает кортеж из двух значений, который удобно сразу распаковать в q и r.",
    "tests": [
     {
      "input": "12\n30 12 5",
      "expected": "30: коробок 2, осталось 6\n12: коробок 1, осталось 0\n5: коробок 0, осталось 5"
     },
     {
      "input": "1\n0 7",
      "expected": "0: коробок 0, осталось 0\n7: коробок 7, осталось 0"
     },
     {
      "input": "6\n100 6 11 0",
      "expected": "100: коробок 16, осталось 4\n6: коробок 1, осталось 0\n11: коробок 1, осталось 5\n0: коробок 0, осталось 0"
     }
    ]
   },
   {
    "q": "Создайте класс «Exp» (показатель степени k) с методом «__rpow__», чтобы «основание ** Exp(k)» возвращало основание в степени k. Если основание — не число (int или float), метод возвращает «NotImplemented».\n\nВходные данные:\nПервая строка — целое число k (от 0 до 100).\nВторая строка — целые основания через пробел (от 1 до 20 чисел, каждое от -100 до 100).\n\nВыходные данные:\nОдна строка — результаты «основание ** Exp(k)» для всех оснований в порядке ввода, через пробел.",
    "lang": "python",
    "solution": "class Exp:\n    def __init__(self, k):\n        self.k = k\n\n    def __rpow__(self, base):\n        if not isinstance(base, (int, float)):\n            return NotImplemented\n        return base ** self.k\n\n\ne = Exp(int(input()))\nprint(*[b ** e for b in map(int, input().split())])",
    "method": "В выражении «b ** e» левый операнд — int, он не умеет возводить в степень объект «Exp» и возвращает «NotImplemented». Тогда вызывается «e.__rpow__(b)», где основание пришло в параметре: считаем «base ** self.k».",
    "tests": [
     {
      "input": "10\n2 3",
      "expected": "1024 59049"
     },
     {
      "input": "0\n5 -7 0",
      "expected": "1 1 1"
     },
     {
      "input": "3\n-2 4 10 1",
      "expected": "-8 64 1000 1"
     }
    ]
   },
   {
    "q": "Создайте класс «Cart» (корзина) со списком «items» и методом «__iadd__»: «cart += \"товар\"» добавляет строку в список и возвращает тот же объект (self). Если операнд — не строка, метод возвращает «NotImplemented». Перед добавлением сохраните ссылку «alias = cart», а в конце проверьте, что «alias is cart» — оператор «+=» не создал новый объект.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20) — количество товаров.\nСледующие n строк — по одному названию товара в строке (слово без пробелов).\n\nВыходные данные:\nТри строки:\n1) «Товаров: <количество>»;\n2) названия товаров в порядке добавления через запятую с пробелом;\n3) «Тот же объект: True» или «Тот же объект: False» — результат «alias is cart».",
    "lang": "python",
    "solution": "class Cart:\n    def __init__(self):\n        self.items = []\n\n    def __iadd__(self, item):\n        if not isinstance(item, str):\n            return NotImplemented\n        self.items.append(item)\n        return self\n\n\ncart = Cart()\nalias = cart\nn = int(input())\nfor _ in range(n):\n    line = input()\n    if line.strip():\n        cart += line.strip()\nprint(f\"Товаров: {len(cart.items)}\")\nprint(\", \".join(cart.items))\nprint(f\"Тот же объект: {alias is cart}\")",
    "method": "«cart += x» вызывает «cart.__iadd__(x)» и присваивает результат обратно в «cart». Метод меняет список на месте и возвращает «self», поэтому переменная продолжает указывать на тот же объект — «alias is cart» даёт True. Без «return self» переменная стала бы равна None.",
    "tests": [
     {
      "input": "2\nхлеб\nмолоко",
      "expected": "Товаров: 2\nхлеб, молоко\nТот же объект: True"
     },
     {
      "input": "1\nсыр",
      "expected": "Товаров: 1\nсыр\nТот же объект: True"
     },
     {
      "input": "4\nяблоки\nгруши\nсливы\nчай",
      "expected": "Товаров: 4\nяблоки, груши, сливы, чай\nТот же объект: True"
     }
    ]
   },
   {
    "q": "Создайте класс «Stock» (складской остаток qty) с методом «__isub__»: «stock -= n» уменьшает остаток на n и возвращает self. Если n больше остатка, метод выбрасывает «ValueError(\"Недостаточно товара\")», и остаток не меняется.\n\nВходные данные:\nПервая строка — целое число — начальный остаток (от 0 до 1000).\nВторая строка — целые положительные списания через пробел (от 1 до 20 чисел).\n\nВыходные данные:\nДля каждого списания n в порядке ввода выполните «stock -= n» и напечатайте одну строку:\n- «-n: осталось <остаток>», если списание прошло;\n- «-n: Недостаточно товара (осталось <остаток>)», если возникла ошибка (текст берите из исключения).",
    "lang": "python",
    "solution": "class Stock:\n    def __init__(self, qty):\n        self.qty = qty\n\n    def __isub__(self, n):\n        if n > self.qty:\n            raise ValueError(\"Недостаточно товара\")\n        self.qty -= n\n        return self\n\n\nstock = Stock(int(input()))\nfor n in map(int, input().split()):\n    try:\n        stock -= n\n        print(f\"-{n}: осталось {stock.qty}\")\n    except ValueError as e:\n        print(f\"-{n}: {e} (осталось {stock.qty})\")",
    "method": "Проверку делаем до изменения состояния: если выбросить исключение, «-=» не выполнит присваивание, и переменная «stock» останется прежним объектом с прежним остатком. При успехе меняем «self.qty» и возвращаем «self».",
    "tests": [
     {
      "input": "10\n3 4 5 3",
      "expected": "-3: осталось 7\n-4: осталось 3\n-5: Недостаточно товара (осталось 3)\n-3: осталось 0"
     },
     {
      "input": "5\n5 1",
      "expected": "-5: осталось 0\n-1: Недостаточно товара (осталось 0)"
     },
     {
      "input": "100\n150 50 49 2 1",
      "expected": "-150: Недостаточно товара (осталось 100)\n-50: осталось 50\n-49: осталось 1\n-2: Недостаточно товара (осталось 1)\n-1: осталось 0"
     }
    ]
   },
   {
    "q": "Создайте изменяемый класс «Num» с атрибутом value и методами «__imul__», «__ifloordiv__», «__imod__» и «__ipow__». Каждый метод меняет «self.value» соответствующей операцией (*, //, %, **) и возвращает self.\n\nВходные данные:\nПервая строка — целое число — начальное значение (от -1000 до 1000).\nВторая строка — целое число n (от 1 до 10) — количество команд.\nСледующие n строк — команды вида «*= k», «//= k», «%= k» или «**= k» (k — целое число; для //= и %= k не равно 0, для **= k от 0 до 10).\n\nВыходные данные:\nn строк — значение «x.value» после каждой команды, выполненной соответствующим оператором над объектом.",
    "lang": "python",
    "solution": "class Num:\n    def __init__(self, value):\n        self.value = value\n\n    def __imul__(self, k):\n        self.value *= k\n        return self\n\n    def __ifloordiv__(self, k):\n        self.value //= k\n        return self\n\n    def __imod__(self, k):\n        self.value %= k\n        return self\n\n    def __ipow__(self, k):\n        self.value **= k\n        return self\n\n\nx = Num(int(input()))\nn = int(input())\nfor _ in range(n):\n    line = input()\n    op, arg = line.split()\n    k = int(arg)\n    if op == \"*=\":\n        x *= k\n    elif op == \"//=\":\n        x //= k\n    elif op == \"%=\":\n        x %= k\n    elif op == \"**=\":\n        x **= k\n    print(x.value)",
    "method": "Каждый составной оператор связан со своим методом: «*=» → «__imul__», «//=» → «__ifloordiv__», «%=» → «__imod__», «**=» → «__ipow__». Внутри методов операции над «self.value» — обычные операции над int. Все методы возвращают «self», иначе после первой команды «x» превратился бы в None.",
    "tests": [
     {
      "input": "5\n4\n*= 3\n//= 2\n%= 4\n**= 3",
      "expected": "15\n7\n3\n27"
     },
     {
      "input": "2\n3\n**= 10\n%= 1000\n//= 3",
      "expected": "1024\n24\n8"
     },
     {
      "input": "-7\n4\n*= -1\n%= 5\n**= 0\n*= 9",
      "expected": "7\n2\n1\n9"
     }
    ]
   },
   {
    "q": "Числа Фибоначчи через матрицы. Создайте класс «M2(a, b, c, d)» — матрица 2×2 [[a, b], [c, d]], хранящаяся списком «v = [a, b, c, d]», — с методом «__imatmul__»: «m @= other» заменяет содержимое m произведением m · other и возвращает m. Известно, что [[1, 1], [1, 0]] в степени n равна [[F(n+1), F(n)], [F(n), F(n-1)]], где F — числа Фибоначчи. Начните с «m = M2(1, 1, 1, 0)» и выполните «m @= M2(1, 1, 1, 0)» ровно n - 1 раз.\n\nВходные данные:\nОдна строка — целое число n (от 1 до 90).\n\nВыходные данные:\nДве строки:\n1) F(n) — элемент b итоговой матрицы;\n2) содержимое итоговой матрицы в виде «[a, b, c, d]» (числа через запятую с пробелом в квадратных скобках).",
    "lang": "python",
    "solution": "class M2:\n    def __init__(self, a, b, c, d):\n        self.v = [a, b, c, d]\n\n    def __imatmul__(self, o):\n        a, b, c, d = self.v\n        e, f, g, h = o.v\n        self.v = [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h]\n        return self\n\n\nn = int(input())\nm = M2(1, 1, 1, 0)\nfor _ in range(n - 1):\n    m @= M2(1, 1, 1, 0)\nprint(m.v[1])\nprint(\"[\" + \", \".join(map(str, m.v)) + \"]\")",
    "method": "Оператор «@=» вызывает «__imatmul__». Сначала распаковываем старые значения в локальные переменные — иначе при поэлементном изменении следующая формула использовала бы уже новые числа. Новое содержимое записываем в «self.v» целиком и возвращаем «self». Числа Python не переполняются, поэтому F(90) считается точно.",
    "tests": [
     {
      "input": "10",
      "expected": "55\n[89, 55, 55, 34]"
     },
     {
      "input": "1",
      "expected": "1\n[1, 1, 1, 0]"
     },
     {
      "input": "90",
      "expected": "2880067194370816120\n[4660046610375530309, 2880067194370816120, 2880067194370816120, 1779979416004714189]"
     }
    ]
   },
   {
    "q": "Нормализация оценок. Создайте класс «Scores» со списком чисел «values» и методами «__isub__» (вычесть число из каждого элемента) и «__itruediv__» (разделить каждый элемент на число). Оба метода возвращают self. Выполните «s -= минимум», затем «s /= (максимум - минимум)» — так все числа окажутся в диапазоне от 0 до 1.\n\nВходные данные:\nОдна строка — дробные числа через пробел (от 2 до 20 чисел, среди них есть хотя бы два различных).\n\nВыходные данные:\nОдна строка — элементы «s.values» после обеих операций, каждый с двумя знаками после запятой, через пробел.",
    "lang": "python",
    "solution": "class Scores:\n    def __init__(self, values):\n        self.values = list(values)\n\n    def __isub__(self, k):\n        self.values = [v - k for v in self.values]\n        return self\n\n    def __itruediv__(self, k):\n        self.values = [v / k for v in self.values]\n        return self\n\n\nnums = list(map(float, input().split()))\nlo, hi = min(nums), max(nums)\ns = Scores(nums)\ns -= lo\ns /= hi - lo\nprint(\" \".join(f\"{v:.2f}\" for v in s.values))",
    "method": "Это min-max нормализация: после вычитания минимума наименьший элемент становится 0, после деления на размах наибольший — 1. «-=» вызывает «__isub__», «/=» — «__itruediv__». Минимум и максимум вычисляем заранее, до изменения данных.",
    "tests": [
     {
      "input": "10 20 15",
      "expected": "0.00 1.00 0.50"
     },
     {
      "input": "0 4 1 3",
      "expected": "0.00 1.00 0.25 0.75"
     },
     {
      "input": "-5 5 0 2.5",
      "expected": "0.00 1.00 0.50 0.75"
     }
    ]
   },
   {
    "q": "Флаги доступа. Класс «Flags» хранит права read, write, exec как биты 1, 2, 4 одного числа «mask»; метод «Flags.of(имена)» и «__repr__» (печатает, например, «Flags(read, exec)») уже есть в заготовке. Допишите методы «__ior__» (добавить права), «__iand__» (оставить только указанные) и «__ixor__» (переключить права). Аргумент — другой объект «Flags»; методы меняют «self.mask» и возвращают self (для аргумента другого типа — «NotImplemented»). Начальные права пусты: «f = Flags()».\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10) — количество команд.\nСледующие n строк — команды вида «| имена», «& имена» или «^ имена», где имена — от 1 до 3 прав через пробел (read, write, exec). Команда выполняется как «f |= Flags.of(имена)» (и аналогично для & и ^).\n\nВыходные данные:\nn строк — объект f после каждой команды (через print), например «Flags(read, write)» или «Flags()».",
    "lang": "python",
    "starter": "class Flags:\n    NAMES = [\"read\", \"write\", \"exec\"]\n\n    def __init__(self, mask=0):\n        self.mask = mask\n\n    @classmethod\n    def of(cls, names):\n        mask = 0\n        for n in names:\n            mask |= 1 << cls.NAMES.index(n)\n        return cls(mask)\n\n    def __repr__(self):\n        on = [n for i, n in enumerate(Flags.NAMES) if self.mask >> i & 1]\n        return \"Flags(\" + \", \".join(on) + \")\"\n",
    "solution": "class Flags:\n    NAMES = [\"read\", \"write\", \"exec\"]\n\n    def __init__(self, mask=0):\n        self.mask = mask\n\n    @classmethod\n    def of(cls, names):\n        mask = 0\n        for n in names:\n            mask |= 1 << cls.NAMES.index(n)\n        return cls(mask)\n\n    def __repr__(self):\n        on = [n for i, n in enumerate(Flags.NAMES) if self.mask >> i & 1]\n        return \"Flags(\" + \", \".join(on) + \")\"\n\n    def __ior__(self, other):\n        if not isinstance(other, Flags):\n            return NotImplemented\n        self.mask |= other.mask\n        return self\n\n    def __iand__(self, other):\n        if not isinstance(other, Flags):\n            return NotImplemented\n        self.mask &= other.mask\n        return self\n\n    def __ixor__(self, other):\n        if not isinstance(other, Flags):\n            return NotImplemented\n        self.mask ^= other.mask\n        return self\n\n\nf = Flags()\nn = int(input())\nfor _ in range(n):\n    line = input()\n    parts = line.split()\n    other = Flags.of(parts[1:])\n    if parts[0] == \"|\":\n        f |= other\n    elif parts[0] == \"&\":\n        f &= other\n    else:\n        f ^= other\n    print(f)",
    "method": "Права — отдельные биты, поэтому «|=» объединяет множества прав, «&=» оставляет пересечение, «^=» переключает (включённое выключает, выключенное включает). Каждый метод меняет «self.mask» на месте и возвращает «self», а для неподходящих операндов — «NotImplemented».",
    "tests": [
     {
      "input": "3\n| read write\n^ write exec\n& read",
      "expected": "Flags(read, write)\nFlags(read, exec)\nFlags(read)"
     },
     {
      "input": "3\n| exec\n| exec\n^ exec",
      "expected": "Flags(exec)\nFlags(exec)\nFlags()"
     },
     {
      "input": "4\n| read write exec\n& write\n^ read write\n& exec",
      "expected": "Flags(read, write, exec)\nFlags(write)\nFlags(read)\nFlags()"
     }
    ]
   },
   {
    "q": "Многочлены. Создайте класс «Poly» — коэффициенты многочлена от младшей степени к старшей (список «c») — с методами «__iadd__», «__isub__» и «__imul__» (умножение многочленов). Методы меняют список на месте через срезовое присваивание «self.c[:] = ...» (чтобы это был тот же объект списка) и возвращают self. После каждой операции удаляйте старшие нулевые коэффициенты, но оставляйте хотя бы один элемент. Перед операциями сохраните «before = p.c».\n\nВходные данные:\nДве строки — коэффициенты многочленов p и q: целые числа через пробел (от 1 до 10 чисел, от младшей степени к старшей).\n\nВыходные данные:\nЧетыре строки:\n1) список «p.c» после «p += q»;\n2) список «p.c» после «p *= q»;\n3) список «p.c» после «p -= q»;\n4) «Тот же список: True» или «Тот же список: False» — результат «p.c is before».\nСписки печатайте через print, например «[2, 4, 2]».",
    "lang": "python",
    "solution": "class Poly:\n    def __init__(self, coeffs):\n        self.c = list(coeffs)\n        self._trim()\n\n    def _trim(self):\n        while len(self.c) > 1 and self.c[-1] == 0:\n            self.c.pop()\n\n    def __iadd__(self, other):\n        n = max(len(self.c), len(other.c))\n        a = self.c + [0] * (n - len(self.c))\n        b = other.c + [0] * (n - len(other.c))\n        self.c[:] = [x + y for x, y in zip(a, b)]\n        self._trim()\n        return self\n\n    def __isub__(self, other):\n        n = max(len(self.c), len(other.c))\n        a = self.c + [0] * (n - len(self.c))\n        b = other.c + [0] * (n - len(other.c))\n        self.c[:] = [x - y for x, y in zip(a, b)]\n        self._trim()\n        return self\n\n    def __imul__(self, other):\n        res = [0] * (len(self.c) + len(other.c) - 1)\n        for i, x in enumerate(self.c):\n            for j, y in enumerate(other.c):\n                res[i + j] += x * y\n        self.c[:] = res\n        self._trim()\n        return self\n\n\np = Poly(map(int, input().split()))\nq = Poly(map(int, input().split()))\nbefore = p.c\np += q\nprint(p.c)\np *= q\nprint(p.c)\np -= q\nprint(p.c)\nprint(f\"Тот же список: {p.c is before}\")",
    "method": "Срезовое присваивание «self.c[:] = новый_список» заменяет содержимое существующего списка, не создавая новый объект, — это и есть изменение «на месте». При сложении и вычитании короткий многочлен дополняем нулями. Произведение: коэффициент при степени i + j получает вклад x * y. Старшие нули убираем, чтобы, например, (x + 1) - x давало [1], а не [1, 0].",
    "tests": [
     {
      "input": "1 1\n1 1",
      "expected": "[2, 2]\n[2, 4, 2]\n[1, 3, 2]\nТот же список: True"
     },
     {
      "input": "1 2 3\n0 0 -3",
      "expected": "[1, 2]\n[0, 0, -3, -6]\n[0, 0, 0, -6]\nТот же список: True"
     },
     {
      "input": "5\n-5",
      "expected": "[0]\n[0]\n[5]\nТот же список: True"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Когда Python вызовет «m.__rmod__(17)» при вычислении «17 % m»?",
    "o": [
     "Всегда, до вызова «int.__mod__»",
     "Только если у m нет метода «__mod__»",
     "Когда «int.__mod__(17, m)» вернул NotImplemented",
     "Никогда: для % отражённого метода нет"
    ],
    "a": 2,
    "e": "Сначала пробуется метод левого операнда; отражённый метод правого вызывается, если левый вернул NotImplemented (или метода нет)."
   },
   {
    "q": "Что должно вычисляться внутри «__rmod__(self, other)»?",
    "o": [
     "other % self (объект стоит справа)",
     "self % other",
     "self // other",
     "abs(other - self)"
    ],
    "a": 0,
    "e": "В отражённом методе self — правый операнд, поэтому порядок: other % self."
   },
   {
    "q": "Какой метод вызовет «divmod(10, box)», если у int не получилось?",
    "o": [
     "box.__divmod__(10)",
     "box.__rfloordiv__(10)",
     "box.__rmod__(10)",
     "box.__rdivmod__(10)"
    ],
    "a": 3,
    "e": "divmod откатывается к «__rdivmod__» правого операнда."
   },
   {
    "q": "Что произойдёт при «x += y», если у класса x нет «__iadd__»?",
    "o": [
     "TypeError",
     "Python выполнит «x = x + y» через «__add__»",
     "Ничего, x не изменится",
     "Вызовется «__radd__» у x"
    ],
    "a": 1,
    "e": "Без in-place метода составное присваивание откатывается к обычному оператору и присваивает новый объект."
   },
   {
    "q": "Что обычно должен вернуть «__iadd__» изменяемого объекта?",
    "o": [
     "None",
     "self",
     "True",
     "Новую копию объекта"
    ],
    "a": 1,
    "e": "Результат in-place метода присваивается переменной; вернув self, мы сохраняем ссылку на тот же объект."
   },
   {
    "q": "Какой метод вызывается для «m @= other»?",
    "o": [
     "__rmatmul__",
     "__imul__",
     "__matmul__ всегда",
     "__imatmul__"
    ],
    "a": 3,
    "e": "Оператор @= связан с «__imatmul__»."
   },
   {
    "q": "Чему равна переменная после «x /= 2», если «__itruediv__» забыл написать return?",
    "o": [
     "None",
     "Объекту x",
     "2",
     "Будет TypeError при вызове"
    ],
    "a": 0,
    "e": "Функция без return возвращает None, и это значение присваивается x."
   },
   {
    "q": "Какие методы соответствуют операторам «&=», «|=», «^=»?",
    "o": [
     "__and__, __or__, __xor__",
     "__rand__, __ror__, __rxor__",
     "__iand__, __ior__, __ixor__",
     "__iadd__, __ior__, __invert__"
    ],
    "a": 2,
    "e": "In-place версии битовых операторов имеют префикс i."
   },
   {
    "q": "Почему «t[0] += [1]» для кортежа «t = ([0],)» и меняет список, и выбрасывает TypeError?",
    "o": [
     "Списки нельзя складывать",
     "Python сначала проверяет кортеж и ничего не меняет",
     "Кортеж копируется",
     "Сначала «list.__iadd__» меняет список, затем присваивание t[0] = ... падает на кортеже"
    ],
    "a": 3,
    "e": "+= выполняется в два шага: in-place изменение объекта и присваивание результата по индексу кортежа."
   },
   {
    "q": "Для какого класса НЕ стоит определять «__iadd__», меняющий self?",
    "o": [
     "Для неизменяемого значения, например денежной суммы",
     "Для накопителя логов",
     "Для изменяемой корзины покупок",
     "Для буфера байтов"
    ],
    "a": 0,
    "e": "Неизменяемые значения должны создавать новые объекты; без __iadd__ оператор += откатится к __add__."
   }
  ]
 },
 {
  "id": "oop-60-5",
  "body": "## О чём этот урок\nЭтот урок соединяет три темы. Сначала мы закончим in-place операторы сдвигами `<<=` и `>>=`. Затем научимся делать собственные **контейнеры**: объекты, у которых есть длина, индексация, перебор в цикле `for` и проверка `in`. И наконец заглянем в механизм **доступа к атрибутам**: методы `__getattr__`, `__getattribute__`, `__setattr__` и `__delattr__` позволяют перехватить чтение, запись и удаление любого атрибута.\n\nВсе эти методы объединяет одна идея: встроенные конструкции языка (`len(x)`, `x[i]`, `for v in x`, `x.name = 1`) — это просто вызовы специальных методов. Реализовав их, вы делаете свой класс таким же «родным», как `list` или `dict`.\n\n## Сдвиги на месте: __ilshift__() и __irshift__()\nВы уже знаете `__lshift__` и `__rshift__` (операторы `<<` и `>>`) и общее правило in-place методов из прошлого урока: изменить `self` и вернуть `self`. Операторы `x <<= n` и `x >>= n` вызывают `__ilshift__` и `__irshift__`. Если их нет, Python откатывается к `x = x << n`.\n\nДля целых чисел сдвиг влево на `n` бит — это умножение на `2**n`, вправо — целочисленное деление на `2**n`:\n\n```python\nx = 5\nx <<= 3\nprint(x)    # 40  (5 * 8)\nx >>= 2\nprint(x)    # 10  (40 // 4)\n```\n\nВ своих классах операторы сдвига часто используют «образно», например как «втолкнуть» данные в поток. Сделаем регистр сдвига фиксированной ширины:\n\n```python\nclass Register:\n    def __init__(self, bits, width=8):\n        self.width = width\n        self.bits = bits & ((1 << width) - 1)\n\n    def __ilshift__(self, n):\n        self.bits = (self.bits << n) & ((1 << self.width) - 1)  # лишние биты отбрасываем\n        return self\n\n    def __irshift__(self, n):\n        self.bits >>= n\n        return self\n\n    def __repr__(self):\n        return format(self.bits, f\"0{self.width}b\")\n\nr = Register(0b00010110)\nr <<= 3\nprint(r)     # 10110000\nr >>= 5\nprint(r)     # 00000101\n```\n\nКак и у других in-place методов, забытый `return self` превратит переменную в `None`.\n\n## Протокол контейнера\nЧтобы объект вёл себя как коллекция, Python ожидает от него набор методов. Ни от какого базового класса наследоваться не нужно — достаточно реализовать методы (это и есть duck typing).\n\n### __len__() — длина\n`len(obj)` вызывает `obj.__len__()`. Метод должен вернуть **неотрицательное целое** число, иначе будет `TypeError` или `ValueError`. Кроме того, `__len__` используется для проверки истинности: если у класса нет `__bool__`, объект с длиной 0 считается ложным.\n\n```python\nclass Playlist:\n    def __init__(self, songs):\n        self.songs = list(songs)\n\n    def __len__(self):\n        return len(self.songs)\n\np = Playlist([\"A\", \"B\"])\nprint(len(p))              # 2\nprint(bool(Playlist([])))  # False -> пустой контейнер ложен\nif p:\n    print(\"есть песни\")    # есть песни\n```\n\n### __getitem__() — чтение по индексу или ключу\n`obj[key]` вызывает `obj.__getitem__(key)`. Ключом может быть что угодно: число, строка, кортеж или объект `slice` (для записи `obj[1:3]`). Договорённости такие: при неверном индексе нужно выбрасывать `IndexError`, при отсутствующем ключе — `KeyError`.\n\n```python\nclass Playlist:\n    def __init__(self, songs):\n        self.songs = list(songs)\n\n    def __getitem__(self, index):\n        if isinstance(index, slice):\n            return Playlist(self.songs[index])   # срез -> новый плейлист\n        return self.songs[index]                 # IndexError выбросит сам список\n\n    def __repr__(self):\n        return f\"Playlist({self.songs})\"\n\np = Playlist([\"A\", \"B\", \"C\", \"D\"])\nprint(p[0], p[-1])   # A D\nprint(p[1:3])        # Playlist(['B', 'C'])\n```\n\nИнтересный факт: если у класса есть только `__getitem__` с целыми индексами от 0, Python уже умеет перебирать объект в `for` — он вызывает `obj[0]`, `obj[1]`, … пока не получит `IndexError`. Это старый протокол последовательности; новый код обычно реализует `__iter__`.\n\n### __setitem__() — запись\n`obj[key] = value` вызывает `obj.__setitem__(key, value)`. Метод ничего не возвращает. Удобно встроить проверку значений:\n\n```python\nclass Grades:\n    def __init__(self):\n        self._data = {}\n\n    def __setitem__(self, name, grade):\n        if not 1 <= grade <= 5:\n            raise ValueError(\"Оценка от 1 до 5\")\n        self._data[name] = grade\n\n    def __getitem__(self, name):\n        return self._data[name]\n\ng = Grades()\ng[\"Аня\"] = 5\nprint(g[\"Аня\"])    # 5\ntry:\n    g[\"Боря\"] = 7\nexcept ValueError as e:\n    print(e)       # Оценка от 1 до 5\n```\n\n### __delitem__() — удаление\n`del obj[key]` вызывает `obj.__delitem__(key)`:\n\n```python\nclass Grades:\n    def __init__(self):\n        self._data = {\"Аня\": 5, \"Боря\": 4}\n\n    def __delitem__(self, name):\n        del self._data[name]\n\n    def __len__(self):\n        return len(self._data)\n\ng = Grades()\ndel g[\"Боря\"]\nprint(len(g))   # 1\n```\n\n### Типичные ошибки\n- `__len__` возвращает число с плавающей точкой или отрицательное — `len()` упадёт.\n- `__getitem__` возвращает `None` для отсутствующего ключа вместо исключения: в итоге ошибки маскируются, а `for` по старому протоколу зацикливается.\n- Забыли обработать `slice`: `obj[1:3]` передаст в метод объект `slice(1, 3, None)`, а не число.\n\n## Протокол итерации: __iter__() и __next__()\nЦикл `for x in obj` работает так:\n\n- вызывает `iter(obj)`, то есть `obj.__iter__()`, и получает **итератор**;\n- многократно вызывает `next(it)`, то есть `it.__next__()`;\n- когда `__next__` выбрасывает `StopIteration`, цикл заканчивается.\n\n**Итерируемый объект** (iterable) — тот, у кого есть `__iter__`. **Итератор** — тот, у кого есть `__next__` и `__iter__`, возвращающий `self`.\n\n```python\nclass Countdown:\n    \"\"\"Итератор: 3, 2, 1.\"\"\"\n    def __init__(self, start):\n        self.current = start\n\n    def __iter__(self):\n        return self\n\n    def __next__(self):\n        if self.current <= 0:\n            raise StopIteration\n        value = self.current\n        self.current -= 1\n        return value\n\nfor n in Countdown(3):\n    print(n, end=\" \")    # 3 2 1\nprint()\n```\n\n### Итератор одноразовый\nИтератор хранит позицию. Пройдя его до конца, второй раз перебрать нельзя:\n\n```python\nc = Countdown(2)\nprint(list(c))   # [2, 1]\nprint(list(c))   # []  -> итератор исчерпан\n```\n\nПоэтому коллекции (список, ваш `Playlist`) делают **отдельно**: `__iter__` коллекции каждый раз возвращает новый итератор. Проще всего написать `__iter__` как **генератор** с `yield` — Python сам создаст объект-итератор с правильными `__next__` и `StopIteration`:\n\n```python\nclass Playlist:\n    def __init__(self, songs):\n        self.songs = list(songs)\n\n    def __iter__(self):\n        for song in self.songs:\n            yield song\n\np = Playlist([\"A\", \"B\"])\nprint(list(p), list(p))   # ['A', 'B'] ['A', 'B'] -> каждый раз новый итератор\n```\n\nЕщё короче: `return iter(self.songs)` — отдать итератор внутреннего списка.\n\n## __contains__() — оператор in\n`x in obj` вызывает `obj.__contains__(x)`, метод должен вернуть `True` или `False`. Если `__contains__` нет, Python перебирает объект через `__iter__` (или `__getitem__`) и сравнивает элементы по `==`. Собственный `__contains__` нужен, когда проверку можно сделать быстрее или по особым правилам:\n\n```python\nclass Range2:\n    \"\"\"Числа от lo до hi включительно, без хранения списка.\"\"\"\n    def __init__(self, lo, hi):\n        self.lo, self.hi = lo, hi\n\n    def __contains__(self, x):\n        return self.lo <= x <= self.hi    # O(1), без перебора\n\nr = Range2(1, 1_000_000)\nprint(500 in r)       # True\nprint(0 not in r)     # True -> not in тоже использует __contains__\n```\n\nМожно сделать проверку без учёта регистра:\n\n```python\nclass Tags:\n    def __init__(self, *tags):\n        self.tags = {t.lower() for t in tags}\n    def __contains__(self, tag):\n        return tag.lower() in self.tags\n\nprint(\"Python\" in Tags(\"python\", \"oop\"))   # True\n```\n\n## __reversed__() — обратный порядок\n`reversed(obj)` вызывает `obj.__reversed__()`, который должен вернуть итератор. Если метода нет, но есть `__len__` и `__getitem__`, `reversed()` сам перебирает индексы с конца.\n\n```python\nclass Playlist:\n    def __init__(self, songs):\n        self.songs = list(songs)\n    def __iter__(self):\n        return iter(self.songs)\n    def __reversed__(self):\n        for i in range(len(self.songs) - 1, -1, -1):\n            yield self.songs[i]\n\nprint(list(reversed(Playlist([\"A\", \"B\", \"C\"]))))   # ['C', 'B', 'A']\n```\n\n## Доступ к атрибутам\nКогда вы пишете `obj.name`, Python вызывает `type(obj).__getattribute__(obj, \"name\")`. Стандартная реализация из `object` ищет атрибут в словаре экземпляра `obj.__dict__`, затем в классе и его родителях (по MRO). Если ничего не нашлось — выбрасывает `AttributeError`, и только тогда вызывается `__getattr__`, если он определён.\n\n### __getattr__() — запасной вариант для отсутствующих атрибутов\n`__getattr__(self, name)` вызывается **только когда обычный поиск не нашёл атрибут**. Это безопасный и удобный крючок: существующие атрибуты работают как обычно.\n\n```python\nclass Config:\n    def __init__(self, data):\n        self.data = data          # обычный атрибут\n\n    def __getattr__(self, name):\n        try:\n            return self.data[name]\n        except KeyError:\n            raise AttributeError(f\"Нет настройки {name!r}\") from None\n\nc = Config({\"host\": \"localhost\", \"port\": 8080})\nprint(c.host, c.port)    # localhost 8080\nprint(c.data[\"port\"])    # 8080 -> data найден обычным путём, __getattr__ не вызывался\nprint(getattr(c, \"user\", \"guest\"))   # guest -> getattr ловит AttributeError\n```\n\nВажно выбрасывать именно `AttributeError`: на него опираются `getattr(obj, name, default)` и `hasattr()`. Если выбросить `KeyError`, `hasattr` сломается.\n\nЕщё одно применение — **делегирование**: объект-обёртка передаёт все неизвестные обращения вложенному объекту.\n\n```python\nclass Logged:\n    def __init__(self, target):\n        self._target = target\n    def __getattr__(self, name):\n        print(\"обращение к\", name)\n        return getattr(self._target, name)\n\nitems = Logged([3, 1, 2])\nitems.sort()            # обращение к sort\nprint(items._target)    # [1, 2, 3]\n```\n\n### __getattribute__() — перехват каждого чтения\n`__getattribute__` вызывается при **любом** чтении атрибута, даже существующего. Это мощно и опасно: внутри метода нельзя писать `self.x`, иначе он вызовет сам себя бесконечно (`RecursionError`). Для доступа к настоящим атрибутам используйте `super().__getattribute__(name)` или `object.__getattribute__(self, name)`.\n\n```python\nclass Counted:\n    def __init__(self):\n        self.x = 1\n\n    def __getattribute__(self, name):\n        if not name.startswith(\"_\"):\n            print(\"чтение\", name)\n        return super().__getattribute__(name)   # не self.name!\n\nobj = Counted()\nprint(obj.x)   # чтение x, затем 1\n```\n\nЕсли определены оба метода, порядок такой: `__getattribute__` → при `AttributeError` → `__getattr__`. На практике `__getattribute__` нужен редко (прокси, отладка), в обычном коде хватает `__getattr__` или `property`.\n\n### __setattr__() — перехват присваивания\n`obj.name = value` вызывает `obj.__setattr__(name, value)` — **всегда**, в том числе внутри `__init__`. Чтобы реально сохранить значение, вызывайте `super().__setattr__(name, value)`; запись `self.name = value` внутри метода снова вызовет `__setattr__` и приведёт к бесконечной рекурсии.\n\n```python\nclass Point:\n    def __init__(self, x, y):\n        self.x = x          # тоже проходит через __setattr__\n        self.y = y\n\n    def __setattr__(self, name, value):\n        if name not in (\"x\", \"y\"):\n            raise AttributeError(f\"Нельзя добавить атрибут {name!r}\")\n        if not isinstance(value, (int, float)):\n            raise TypeError(\"Координата должна быть числом\")\n        super().__setattr__(name, value)\n\np = Point(1, 2)\np.x = 10\nprint(p.x, p.y)    # 10 2\ntry:\n    p.z = 5\nexcept AttributeError as e:\n    print(e)       # Нельзя добавить атрибут 'z'\n```\n\nС помощью `__setattr__` легко сделать «замороженный» объект: разрешить запись только пока объект создаётся, а затем выбрасывать исключение.\n\n### __delattr__() — перехват удаления\n`del obj.name` вызывает `obj.__delattr__(name)`. Например, запретим удалять обязательные поля:\n\n```python\nclass User:\n    def __init__(self, login):\n        self.login = login\n        self.nick = login\n\n    def __delattr__(self, name):\n        if name == \"login\":\n            raise AttributeError(\"login удалять нельзя\")\n        super().__delattr__(name)\n\nu = User(\"ann\")\ndel u.nick\nprint(hasattr(u, \"nick\"))   # False\ntry:\n    del u.login\nexcept AttributeError as e:\n    print(e)                # login удалять нельзя\n```\n\n## Итоги и практические советы\n- `<<=` и `>>=` → `__ilshift__` / `__irshift__`: измените `self` и верните `self`.\n- `len()` → `__len__` (целое ≥ 0, влияет на `bool`), `obj[k]` → `__getitem__`, `obj[k] = v` → `__setitem__`, `del obj[k]` → `__delitem__`.\n- `for` → `__iter__` + `__next__` (`StopIteration` в конце); коллекция возвращает новый итератор, удобнее всего через `yield`.\n- `in` → `__contains__` (иначе перебор), `reversed()` → `__reversed__`.\n- `__getattr__` — для отсутствующих атрибутов, `__getattribute__` — для всех; `__setattr__`/`__delattr__` — для записи и удаления. Внутри них работайте через `super()`, чтобы избежать рекурсии, и выбрасывайте `AttributeError`.\n\n> Начинайте с простого: property и `__getattr__` решают большинство задач; `__getattribute__` оставьте для особых случаев.",
  "tasks": [
   {
    "q": "8-битный регистр. Создайте класс «Reg8» с атрибутом value и методами «__ilshift__» и «__irshift__»: «r <<= k» сдвигает значение влево на k бит и отбрасывает всё, что вышло за 8 бит (маска «& 0xFF»), «r >>= k» сдвигает вправо. Оба метода меняют «self.value» и возвращают self.\n\nВходные данные:\nПервая строка — целое число от 0 до 255 — начальное значение.\nВторая строка — целое число n (от 1 до 10) — количество команд.\nСледующие n строк — команды «<< k» или «>> k» (k — целое число от 0 до 8).\n\nВыходные данные:\nn строк — после каждой команды значение в виде 8 двоичных цифр и через пробел то же значение в десятичном виде, например «00010100 20» (формат «{value:08b} {value}»).",
    "lang": "python",
    "solution": "class Reg8:\n    def __init__(self, value):\n        self.value = value & 0xFF\n\n    def __ilshift__(self, k):\n        self.value = (self.value << k) & 0xFF\n        return self\n\n    def __irshift__(self, k):\n        self.value >>= k\n        return self\n\n\nr = Reg8(int(input()))\nn = int(input())\nfor _ in range(n):\n    line = input()\n    op, k = line.split()\n    if op == \"<<\":\n        r <<= int(k)\n    else:\n        r >>= int(k)\n    print(f\"{r.value:08b} {r.value}\")",
    "method": "«<<=» вызывает «__ilshift__», «>>=» — «__irshift__». Сдвиг влево у int Python не ограничен, поэтому лишние старшие биты отрезаем маской «& 0xFF» (8 единиц). Сдвиг вправо сам уменьшает число, маска не нужна. Формат «:08b» печатает двоичную запись, дополненную нулями до 8 знаков.",
    "tests": [
     {
      "input": "5\n2\n<< 2\n>> 1",
      "expected": "00010100 20\n00001010 10"
     },
     {
      "input": "200\n3\n<< 1\n<< 3\n>> 4",
      "expected": "10010000 144\n10000000 128\n00001000 8"
     },
     {
      "input": "1\n3\n<< 7\n<< 1\n>> 3",
      "expected": "10000000 128\n00000000 0\n00000000 0"
     }
    ]
   },
   {
    "q": "Плейлист. Создайте класс «Playlist» со списком песен и методами «__len__» и «__getitem__». «__getitem__» принимает целый индекс (отрицательные индексы работают как у списка), а при выходе за границы выбрасывает «IndexError».\n\nВходные данные:\nПервая строка — названия песен через пробел (от 1 до 10 слов).\nВторая строка — целые индексы через пробел (от 1 до 10 чисел, от -20 до 20).\n\nВыходные данные:\nПервая строка — «Песен: <len(playlist)>».\nЗатем для каждого индекса i в порядке ввода — одна строка: название песни «playlist[i]» или «i: нет такой песни», если возникла IndexError.",
    "lang": "python",
    "solution": "class Playlist:\n    def __init__(self, songs):\n        self._songs = list(songs)\n\n    def __len__(self):\n        return len(self._songs)\n\n    def __getitem__(self, index):\n        if not -len(self) <= index < len(self):\n            raise IndexError(\"нет такой песни\")\n        return self._songs[index]\n\n\np = Playlist(input().split())\nprint(f\"Песен: {len(p)}\")\nfor i in map(int, input().split()):\n    try:\n        print(p[i])\n    except IndexError:\n        print(f\"{i}: нет такой песни\")",
    "method": "«len(p)» вызывает «p.__len__()», выражение «p[i]» — «p.__getitem__(i)». Допустимые индексы — от -len до len - 1; за этими границами выбрасываем «IndexError», как это делают встроенные последовательности. Вызывающий код ловит исключение и печатает сообщение.",
    "tests": [
     {
      "input": "rock jazz pop\n0 -1 3",
      "expected": "Песен: 3\nrock\npop\n3: нет такой песни"
     },
     {
      "input": "solo\n0 -1 1 -2",
      "expected": "Песен: 1\nsolo\nsolo\n1: нет такой песни\n-2: нет такой песни"
     },
     {
      "input": "a b c d e\n4 -5 2 10 -6",
      "expected": "Песен: 5\ne\na\nc\n10: нет такой песни\n-6: нет такой песни"
     }
    ]
   },
   {
    "q": "Игровое поле. Создайте класс «Grid(rows, cols)», хранящий клетки в словаре, с методами «__getitem__» и «__setitem__», которые принимают ключ-кортеж «(r, c)»: «grid[r, c]» возвращает символ клетки (по умолчанию «.»), «grid[r, c] = ch» записывает символ. Для координат вне поля (r не от 0 до rows-1 или c не от 0 до cols-1) оба метода выбрасывают «IndexError».\n\nВходные данные:\nПервая строка — два целых числа rows и cols через пробел (от 1 до 10).\nВторая строка — целое число n (от 0 до 20) — количество записей.\nСледующие n строк — «r c символ» (r и c — целые числа, символ — один знак).\n\nВыходные данные:\nДля каждой записи вне поля — строка «пропуск r c» (в порядке ввода).\nЗатем rows строк — поле построчно: в каждой строке cols символов без пробелов, прочитанных через «grid[r, c]».",
    "lang": "python",
    "solution": "class Grid:\n    def __init__(self, rows, cols):\n        self.rows = rows\n        self.cols = cols\n        self._cells = {}\n\n    def _check(self, key):\n        r, c = key\n        if not (0 <= r < self.rows and 0 <= c < self.cols):\n            raise IndexError(f\"{r} {c}\")\n\n    def __getitem__(self, key):\n        self._check(key)\n        return self._cells.get(key, \".\")\n\n    def __setitem__(self, key, value):\n        self._check(key)\n        self._cells[key] = value\n\n\nrows, cols = map(int, input().split())\ng = Grid(rows, cols)\nn = int(input())\nfor _ in range(n):\n    line = input()\n    r, c, ch = line.split()\n    try:\n        g[int(r), int(c)] = ch\n    except IndexError:\n        print(f\"пропуск {r} {c}\")\nfor r in range(rows):\n    print(\"\".join(g[r, c] for c in range(cols)))",
    "method": "Запись «g[r, c]» передаёт в «__getitem__» и «__setitem__» один ключ — кортеж «(r, c)», его удобно распаковать. Пустые клетки не храним: «dict.get(key, '.')» возвращает точку по умолчанию. Проверку границ выносим в отдельный метод, чтобы не дублировать её.",
    "tests": [
     {
      "input": "3 4\n3\n0 0 X\n1 2 O\n2 3 X",
      "expected": "X...\n..O.\n...X"
     },
     {
      "input": "2 2\n3\n5 5 X\n1 1 #\n-1 0 Z",
      "expected": "пропуск 5 5\nпропуск -1 0\n..\n.#"
     },
     {
      "input": "1 5\n4\n0 4 >\n0 0 <\n0 2 *\n1 0 !",
      "expected": "пропуск 1 0\n<.*.>"
     }
    ]
   },
   {
    "q": "Склад. Создайте класс «Inventory» с методами «__setitem__», «__getitem__», «__delitem__» и «__len__»:\n- «inv[товар] = n» сохраняет количество; при n < 0 выбрасывает «ValueError(\"отрицательное количество\")», при n == 0 удаляет товар;\n- «del inv[товар]» удаляет товар или выбрасывает «KeyError», если его нет;\n- «inv[товар]» для отсутствующего товара возвращает 0;\n- «len(inv)» — число товаров на складе.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20) — количество команд.\nСледующие n строк — команды «set товар число», «del товар» или «get товар» (товар — слово без пробелов, число — целое).\n\nВыходные данные:\nДля каждой команды «get» — строка с количеством товара.\nДля каждой ошибки — строка «ошибка: отрицательное количество» или «ошибка: нет товара <товар>».\nКоманды без ошибки «set» и «del» ничего не печатают.\nПоследняя строка — «Позиций: <len(inv)>».",
    "lang": "python",
    "solution": "class Inventory:\n    def __init__(self):\n        self._data = {}\n\n    def __setitem__(self, name, n):\n        if n < 0:\n            raise ValueError(\"отрицательное количество\")\n        if n == 0:\n            self._data.pop(name, None)\n        else:\n            self._data[name] = n\n\n    def __getitem__(self, name):\n        return self._data.get(name, 0)\n\n    def __delitem__(self, name):\n        if name not in self._data:\n            raise KeyError(name)\n        del self._data[name]\n\n    def __len__(self):\n        return len(self._data)\n\n\ninv = Inventory()\nn = int(input())\nfor _ in range(n):\n    line = input()\n    parts = line.split()\n    cmd, name = parts[0], parts[1]\n    try:\n        if cmd == \"set\":\n            inv[name] = int(parts[2])\n        elif cmd == \"del\":\n            del inv[name]\n        else:\n            print(inv[name])\n    except ValueError as e:\n        print(f\"ошибка: {e}\")\n    except KeyError:\n        print(f\"ошибка: нет товара {name}\")\nprint(f\"Позиций: {len(inv)}\")",
    "method": "Оператор «del inv[k]» вызывает «inv.__delitem__(k)». Для отсутствующего ключа по соглашению выбрасывается «KeyError», как у словаря. В «__setitem__» проверяем значение до записи, а нулевое количество превращаем в удаление, чтобы «__len__» считал только реальные позиции.",
    "tests": [
     {
      "input": "5\nset apple 5\nset pear 3\nget apple\ndel pear\nget pear",
      "expected": "5\n0\nПозиций: 1"
     },
     {
      "input": "5\nset milk -1\ndel milk\nset milk 2\nset milk 0\nget milk",
      "expected": "ошибка: отрицательное количество\nошибка: нет товара milk\n0\nПозиций: 0"
     },
     {
      "input": "7\nset a 1\nset b 2\nset c 3\ndel b\ndel b\nset a 10\nget a",
      "expected": "ошибка: нет товара b\n10\nПозиций: 2"
     }
    ]
   },
   {
    "q": "Обратный отсчёт. Создайте класс-итератор «Countdown(start, step)» с методами «__iter__» (возвращает self) и «__next__»: он выдаёт start, start - step, start - 2·step, … пока значение больше нуля, а затем выбрасывает «StopIteration». Обойдите объект циклом for, а потом попробуйте обойти его ещё раз через «list(c)» — исчерпанный итератор больше ничего не выдаёт.\n\nВходные данные:\nОдна строка — два целых числа start и step через пробел (start от 1 до 1000, step от 1 до 100).\n\nВыходные данные:\nДве строки:\n1) все значения отсчёта через пробел;\n2) «Повторно: <list(c)>» — список, полученный при повторном обходе того же объекта (печатается как список Python).",
    "lang": "python",
    "solution": "class Countdown:\n    def __init__(self, start, step):\n        self.current = start\n        self.step = step\n\n    def __iter__(self):\n        return self\n\n    def __next__(self):\n        if self.current <= 0:\n            raise StopIteration\n        value = self.current\n        self.current -= self.step\n        return value\n\n\nstart, step = map(int, input().split())\nc = Countdown(start, step)\nprint(\" \".join(str(v) for v in c))\nprint(f\"Повторно: {list(c)}\")",
    "method": "Цикл for вызывает «iter(c)», то есть «c.__iter__()», и затем «next()» до «StopIteration». Итератор хранит текущее состояние в самом объекте, поэтому второй обход сразу получает «StopIteration» и даёт пустой список — итератор одноразовый.",
    "tests": [
     {
      "input": "10 3",
      "expected": "10 7 4 1\nПовторно: []"
     },
     {
      "input": "5 1",
      "expected": "5 4 3 2 1\nПовторно: []"
     },
     {
      "input": "100 25",
      "expected": "100 75 50 25\nПовторно: []"
     }
    ]
   },
   {
    "q": "Многоразовая последовательность. Создайте класс «Evens(limit)» — чётные числа от 0 до limit включительно — с методом «__iter__», который каждый раз возвращает НОВЫЙ объект отдельного класса-итератора «EvensIterator» (с методами «__iter__» и «__next__»). Тогда объект «Evens» можно обходить сколько угодно раз.\n\nВходные данные:\nОдна строка — целое число limit (от 0 до 100).\n\nВыходные данные:\nТри строки:\n1) и 2) — числа последовательности через пробел (два обхода одного и того же объекта, например «print(*ev)» дважды);\n3) «Сумма: <sum(ev)>».",
    "lang": "python",
    "solution": "class EvensIterator:\n    def __init__(self, limit):\n        self.limit = limit\n        self.current = 0\n\n    def __iter__(self):\n        return self\n\n    def __next__(self):\n        if self.current > self.limit:\n            raise StopIteration\n        value = self.current\n        self.current += 2\n        return value\n\n\nclass Evens:\n    def __init__(self, limit):\n        self.limit = limit\n\n    def __iter__(self):\n        return EvensIterator(self.limit)\n\n\nev = Evens(int(input()))\nprint(*ev)\nprint(*ev)\nprint(f\"Сумма: {sum(ev)}\")",
    "method": "Разделяем «итерируемое» (Evens) и «итератор» (EvensIterator). Каждый вызов «iter(ev)» создаёт свежий итератор со своим счётчиком, поэтому повторный обход начинается с нуля. Именно так устроены list, range и dict.",
    "tests": [
     {
      "input": "10",
      "expected": "0 2 4 6 8 10\n0 2 4 6 8 10\nСумма: 30"
     },
     {
      "input": "0",
      "expected": "0\n0\nСумма: 0"
     },
     {
      "input": "7",
      "expected": "0 2 4 6\n0 2 4 6\nСумма: 12"
     }
    ]
   },
   {
    "q": "Интервалы. Создайте класс «Interval(lo, hi)» — отрезок чисел [lo, hi] — с методом «__contains__»: «x in interval» истинно, если lo ≤ x ≤ hi. Если x — тоже «Interval», ответ истинный, только когда он целиком лежит внутри.\n\nВходные данные:\nПервая строка — два числа lo и hi через пробел (дробные или целые, lo ≤ hi) — основной отрезок.\nВторая строка — целое число n (от 1 до 10) — количество проверок.\nСледующие n строк — одно число (точка) или два числа через пробел (вложенный отрезок).\n\nВыходные данные:\nn строк — для каждой проверки «<строка как во вводе>: да» или «<строка как во вводе>: нет»; ответ вычисляйте оператором «in».",
    "lang": "python",
    "solution": "class Interval:\n    def __init__(self, lo, hi):\n        self.lo = lo\n        self.hi = hi\n\n    def __contains__(self, item):\n        if isinstance(item, Interval):\n            return self.lo <= item.lo and item.hi <= self.hi\n        return self.lo <= item <= self.hi\n\n\nlo, hi = map(float, input().split())\niv = Interval(lo, hi)\nn = int(input())\nfor _ in range(n):\n    line = input()\n    nums = list(map(float, line.split()))\n    item = Interval(*nums) if len(nums) == 2 else nums[0]\n    print(f\"{line.strip()}: {'да' if item in iv else 'нет'}\")",
    "method": "«x in iv» вызывает «iv.__contains__(x)» и приводит результат к bool. Без «__contains__» Python перебирал бы объект через «__iter__» или «__getitem__», а наш отрезок бесконечен — перебор невозможен. Внутри метода по типу аргумента выбираем, что именно проверять.",
    "tests": [
     {
      "input": "0 10\n4\n5\n10\n-1\n2 8",
      "expected": "5: да\n10: да\n-1: нет\n2 8: да"
     },
     {
      "input": "1.5 2.5\n4\n2\n1.4\n1.5 2.5\n1 2",
      "expected": "2: да\n1.4: нет\n1.5 2.5: да\n1 2: нет"
     },
     {
      "input": "-5 5\n4\n0\n-5 6\n-5 5\n5.01",
      "expected": "0: да\n-5 6: нет\n-5 5: да\n5.01: нет"
     }
    ]
   },
   {
    "q": "Маршрут. Создайте класс «Route» со списком остановок и методами «__len__», «__getitem__», «__iter__» (остановки в прямом порядке) и «__reversed__» (функция-генератор, выдающая остановки в обратном порядке).\n\nВходные данные:\nОдна строка — названия остановок через пробел (от 2 до 10 слов).\n\nВыходные данные:\nТри строки:\n1) «Туда: » и остановки через « -> » (обход объекта);\n2) «Обратно: » и остановки через « -> », полученные через «reversed(route)»;\n3) «Конечная: <route[-1]>».",
    "lang": "python",
    "solution": "class Route:\n    def __init__(self, points):\n        self._points = list(points)\n\n    def __len__(self):\n        return len(self._points)\n\n    def __getitem__(self, i):\n        return self._points[i]\n\n    def __iter__(self):\n        return iter(self._points)\n\n    def __reversed__(self):\n        for i in range(len(self._points) - 1, -1, -1):\n            yield self._points[i]\n\n\nroute = Route(input().split())\nprint(\"Туда: \" + \" -> \".join(route))\nprint(\"Обратно: \" + \" -> \".join(reversed(route)))\nprint(f\"Конечная: {route[-1]}\")",
    "method": "«reversed(obj)» сначала ищет «obj.__reversed__()». Метод-генератор (с yield) удобен: он сам создаёт итератор. «__iter__» отдаёт итератор внутреннего списка. «route[-1]» работает благодаря «__getitem__», который делегирует индексацию списку.",
    "tests": [
     {
      "input": "Вокзал Центр Парк",
      "expected": "Туда: Вокзал -> Центр -> Парк\nОбратно: Парк -> Центр -> Вокзал\nКонечная: Парк"
     },
     {
      "input": "Дом Работа",
      "expected": "Туда: Дом -> Работа\nОбратно: Работа -> Дом\nКонечная: Работа"
     },
     {
      "input": "A B C D E F",
      "expected": "Туда: A -> B -> C -> D -> E -> F\nОбратно: F -> E -> D -> C -> B -> A\nКонечная: F"
     }
    ]
   },
   {
    "q": "Конфигурация. Создайте класс «Config», который хранит пары ключ-значение в словаре «_data» и отдаёт их как атрибуты через «__getattr__»: «cfg.host» возвращает значение ключа host. Для отсутствующего ключа «__getattr__» выбрасывает «AttributeError» с текстом «нет настройки <имя>». Обычный метод «keys()» возвращает отсортированный список ключей и работает как всегда.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10) — количество настроек.\nСледующие n строк — «ключ=значение» (ключ — латинское слово; значение — всё после первого знака «=», может само содержать «=»).\nДалее строка — целое число m (от 1 до 10) — количество запросов.\nСледующие m строк — имена атрибутов, по одному в строке.\n\nВыходные данные:\nm строк — для каждого имени «имя = значение» (значение читайте через «getattr(cfg, имя)») или текст ошибки «нет настройки <имя>».\nПоследняя строка — «Ключи: » и ключи из «cfg.keys()» через запятую с пробелом.",
    "lang": "python",
    "solution": "class Config:\n    def __init__(self, data):\n        self._data = dict(data)\n\n    def keys(self):\n        return sorted(self._data)\n\n    def __getattr__(self, name):\n        if name.startswith(\"_\"):\n            raise AttributeError(name)\n        try:\n            return self._data[name]\n        except KeyError:\n            raise AttributeError(f\"нет настройки {name}\") from None\n\n\nn = int(input())\npairs = [input().split(\"=\", 1) for _ in range(n)]\ncfg = Config(pairs)\nm = int(input())\nfor _ in range(m):\n    name = input().strip()\n    try:\n        print(f\"{name} = {getattr(cfg, name)}\")\n    except AttributeError as e:\n        print(e)\nprint(\"Ключи: \" + \", \".join(cfg.keys()))",
    "method": "«__getattr__» вызывается только тогда, когда обычный поиск атрибута не дал результата, поэтому метод «keys» и атрибут «_data» находятся как обычно. Отсутствующий ключ превращаем в «AttributeError» — так «getattr(obj, name, default)» и «hasattr» продолжают правильно работать. Имена с подчёркиванием не обслуживаем, чтобы не уйти в рекурсию, если «_data» ещё не создан.",
    "tests": [
     {
      "input": "2\nhost=localhost\nport=8080\n3\nhost\nport\ndebug",
      "expected": "host = localhost\nport = 8080\nнет настройки debug\nКлючи: host, port"
     },
     {
      "input": "1\nmode=dark\n2\ntheme\nmode",
      "expected": "нет настройки theme\nmode = dark\nКлючи: mode"
     },
     {
      "input": "3\na=1\nb=2\nc=x=y\n4\nc\nb\nz\na",
      "expected": "c = x=y\nb = 2\nнет настройки z\na = 1\nКлючи: a, b, c"
     }
    ]
   },
   {
    "q": "Журнал доступа. Создайте класс «Audited», который ведёт журнал «self._log» (список строк) и:\n- в «__setattr__» записывает «set имя=значение» и сохраняет атрибут через «super().__setattr__»; атрибут «id» после первой установки менять нельзя — повторная запись выбрасывает «AttributeError(\"id только для чтения\")» и в журнал не попадает;\n- в «__delattr__» записывает «del имя» и удаляет атрибут; «id» удалять нельзя (то же исключение), а удаление несуществующего атрибута выбрасывает «AttributeError(\"нет атрибута <имя>\")»; в обоих случаях записи в журнале нет;\n- в «__getattribute__» для имён, не начинающихся с «_», записывает «get имя» перед чтением.\nСлужебный атрибут «_log» создайте через «object.__setattr__(self, \"_log\", [])», чтобы его создание не попало в журнал.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 20) — количество команд.\nСледующие n строк — команды «set имя значение», «del имя» или «get имя» (имя и значение — слова без пробелов; значение сохраняется строкой).\n\nВыходные данные:\nДля каждой команды «get» — значение атрибута.\nДля каждой ошибки AttributeError — строка «ошибка: <текст>»; для «get» несуществующего атрибута текст — «нет атрибута <имя>».\nЗатем строка «Журнал:» и все записи журнала по одной в строке.",
    "lang": "python",
    "solution": "class Audited:\n    def __init__(self):\n        object.__setattr__(self, \"_log\", [])\n\n    def __setattr__(self, name, value):\n        if name == \"id\" and \"id\" in self.__dict__:\n            raise AttributeError(\"id только для чтения\")\n        self._log.append(f\"set {name}={value}\")\n        super().__setattr__(name, value)\n\n    def __delattr__(self, name):\n        if name == \"id\":\n            raise AttributeError(\"id только для чтения\")\n        if name not in self.__dict__:\n            raise AttributeError(f\"нет атрибута {name}\")\n        self._log.append(f\"del {name}\")\n        super().__delattr__(name)\n\n    def __getattribute__(self, name):\n        if not name.startswith(\"_\"):\n            object.__getattribute__(self, \"_log\").append(f\"get {name}\")\n        return super().__getattribute__(name)\n\n\nobj = Audited()\nn = int(input())\nfor _ in range(n):\n    line = input()\n    parts = line.split()\n    cmd, name = parts[0], parts[1]\n    try:\n        if cmd == \"set\":\n            setattr(obj, name, parts[2])\n        elif cmd == \"del\":\n            delattr(obj, name)\n        else:\n            try:\n                print(getattr(obj, name))\n            except AttributeError:\n                raise AttributeError(f\"нет атрибута {name}\") from None\n    except AttributeError as e:\n        print(f\"ошибка: {e}\")\nprint(\"Журнал:\")\nprint(\"\\n\".join(obj._log))",
    "method": "«__setattr__» и «__delattr__» срабатывают на каждое присваивание и удаление, «__getattribute__» — на каждое чтение. Внутри них нельзя писать «self.x = ...» или читать «self.x» обычным образом, если это снова вызовет тот же метод: сохраняем через «super().__setattr__», читаем журнал через «object.__getattribute__». Имена с «_» (включая «__dict__» и «_log») не журналируем. Запрет на изменение «id» проверяем до записи, поэтому журнал и состояние не портятся.",
    "tests": [
     {
      "input": "5\nset name Ann\nget name\nset id 7\nset id 8\nget id",
      "expected": "Ann\nошибка: id только для чтения\n7\nЖурнал:\nset name=Ann\nget name\nset id=7\nget id"
     },
     {
      "input": "4\nget x\nset x 1\ndel x\nget x",
      "expected": "ошибка: нет атрибута x\nошибка: нет атрибута x\nЖурнал:\nget x\nset x=1\ndel x\nget x"
     },
     {
      "input": "6\nset id 1\ndel id\nset a 5\nset a 6\ndel a\ndel a",
      "expected": "ошибка: id только для чтения\nошибка: нет атрибута a\nЖурнал:\nset id=1\nset a=5\nset a=6\ndel a"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Какой метод вызывается для «r <<= 2»?",
    "o": [
     "__lshift__ всегда",
     "__rlshift__",
     "__ilshift__",
     "__irshift__"
    ],
    "a": 2,
    "e": "Составной сдвиг влево связан с «__ilshift__»; если его нет, Python использует «__lshift__»."
   },
   {
    "q": "Что должна вернуть «__len__»?",
    "o": [
     "Целое число ≥ 0",
     "Любое число, включая дробное",
     "Строку",
     "Список элементов"
    ],
    "a": 0,
    "e": "len() требует неотрицательное целое; иначе будет TypeError или ValueError."
   },
   {
    "q": "Что передаётся в «__getitem__» при записи «grid[1, 2]»?",
    "o": [
     "Два аргумента: 1 и 2",
     "Список [1, 2]",
     "Срез slice(1, 2)",
     "Кортеж (1, 2)"
    ],
    "a": 3,
    "e": "Запятая в квадратных скобках создаёт кортеж, он приходит как один ключ."
   },
   {
    "q": "Какой оператор вызывает «__delitem__»?",
    "o": [
     "del obj.attr",
     "del obj[key]",
     "obj.pop()",
     "obj.clear()"
    ],
    "a": 1,
    "e": "del с индексом или ключом вызывает «__delitem__»; del obj.attr — это «__delattr__»."
   },
   {
    "q": "Как итератор сообщает, что элементы закончились?",
    "o": [
     "Возвращает None",
     "Выбрасывает StopIteration в «__next__»",
     "Возвращает False",
     "Выбрасывает IndexError в «__iter__»"
    ],
    "a": 1,
    "e": "Протокол итератора: «__next__» выбрасывает StopIteration, цикл for его перехватывает."
   },
   {
    "q": "Почему класс, у которого «__iter__» возвращает self, можно обойти только один раз?",
    "o": [
     "Так требует Python для любых классов",
     "self нельзя вернуть из __iter__",
     "for удаляет элементы",
     "Состояние обхода хранится в самом объекте и после исчерпания не сбрасывается"
    ],
    "a": 3,
    "e": "Итератор одноразовый; для многократного обхода «__iter__» должен создавать новый итератор."
   },
   {
    "q": "Что делает Python при «x in obj», если у класса нет «__contains__», но есть «__iter__»?",
    "o": [
     "Перебирает элементы и сравнивает их с x",
     "Выбрасывает TypeError",
     "Всегда возвращает False",
     "Вызывает «__getattr__»"
    ],
    "a": 0,
    "e": "Без __contains__ используется перебор через __iter__ (или __getitem__)."
   },
   {
    "q": "Какой метод ищет функция «reversed(obj)» в первую очередь?",
    "o": [
     "__neg__",
     "__iter__",
     "__reversed__",
     "__invert__"
    ],
    "a": 2,
    "e": "reversed() сначала вызывает «__reversed__», а при его отсутствии использует «__len__» и «__getitem__»."
   },
   {
    "q": "Когда вызывается «__getattr__»?",
    "o": [
     "При каждом чтении атрибута",
     "При вызове dir()",
     "При присваивании атрибута",
     "Только когда обычный поиск атрибута не дал результата"
    ],
    "a": 3,
    "e": "__getattr__ — запасной вариант; на каждое чтение срабатывает __getattribute__."
   },
   {
    "q": "Как правильно сохранить значение внутри «__setattr__», чтобы не уйти в бесконечную рекурсию?",
    "o": [
     "super().__setattr__(name, value)",
     "setattr(self, name, value)",
     "self.name = value",
     "self.__setattr__(name, value)"
    ],
    "a": 0,
    "e": "Прямое присваивание снова вызвало бы __setattr__; базовую реализацию вызываем через super() или object.__setattr__."
   }
  ]
 },
 {
  "id": "oop-60-6",
  "body": "## О чём этот урок\nЭто последняя часть обзора специальных методов. Здесь собраны механизмы, которые встречаются в настоящих проектах постоянно, хотя и не всегда заметно: `__dir__` управляет списком атрибутов, `__slots__` экономит память, `__call__` превращает объект в функцию, `__enter__`/`__exit__` стоят за оператором `with`, их асинхронные версии `__aenter__`/`__aexit__` — за `async with`, а методы **дескрипторов** `__get__`, `__set__`, `__delete__` и `__set_name__` лежат в основе `property`, `classmethod` и обычных методов.\n\n## __dir__() — список атрибутов\nВстроенная функция `dir(obj)` возвращает отсортированный список имён, доступных у объекта. Она вызывает `obj.__dir__()` и сортирует результат. Стандартная реализация собирает атрибуты экземпляра, класса и всех родителей.\n\nЗачем переопределять? Если ваш класс отдаёт «виртуальные» атрибуты через `__getattr__` (как `Config` из прошлого урока), `dir()` о них не знает, а значит, автодополнение в редакторе и интерактивной консоли их не покажет. `__dir__` это исправляет:\n\n```python\nclass Config:\n    def __init__(self, data):\n        self._data = data\n\n    def __getattr__(self, name):\n        try:\n            return self._data[name]\n        except KeyError:\n            raise AttributeError(name) from None\n\n    def __dir__(self):\n        return list(super().__dir__()) + list(self._data)\n\nc = Config({\"host\": \"localhost\", \"port\": 80})\nnames = dir(c)\nprint(\"host\" in names, \"port\" in names)   # True True\nprint(c.host)                             # localhost\n```\n\nМетод должен вернуть итерируемый объект из строк; `dir()` превратит его в отсортированный список. Можно и скрыть «служебные» имена, но злоупотреблять этим не стоит — `dir()` нужен для исследования объектов.\n\n## __slots__ — фиксированный набор атрибутов\nОбычно каждый экземпляр хранит атрибуты в своём словаре `__dict__`. Словарь гибок (можно добавить любой атрибут), но занимает заметную память. Атрибут класса `__slots__` — это **не метод, а объявление**: последовательность имён атрибутов, которые будут у экземпляров. Для них Python создаёт компактные ячейки, а `__dict__` не создаётся.\n\n```python\nclass Point:\n    __slots__ = (\"x\", \"y\")\n\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\np = Point(1, 2)\np.x = 10\nprint(p.x, p.y)                  # 10 2\nprint(hasattr(p, \"__dict__\"))    # False\ntry:\n    p.z = 3\nexcept AttributeError as e:\n    print(\"Ошибка:\", e)          # Ошибка: 'Point' object has no attribute 'z' ...\n```\n\n### Зачем нужны слоты\n- **Память**: на миллионах мелких объектов экономия может составлять десятки процентов.\n- **Скорость**: доступ к слоту немного быстрее, чем поиск в словаре.\n- **Защита от опечаток**: `p.xx = 5` вместо `p.x = 5` сразу даст ошибку.\n\n### Подводные камни\n- Слоты работают только для класса, в котором объявлены. Если наследник не объявит свои `__slots__`, у его экземпляров снова появится `__dict__`.\n- Атрибут класса с тем же именем, что и слот, конфликтует: `__slots__ = (\"x\",)` и `x = 0` в теле класса дают `ValueError`. Значения по умолчанию задавайте в `__init__`.\n- Слот, которому ещё не присвоили значение, при чтении даёт `AttributeError`.\n\n```python\nclass Base:\n    __slots__ = (\"a\",)\n\nclass Child(Base):\n    __slots__ = (\"b\",)    # добавляет только новые имена\n\nc = Child()\nc.a, c.b = 1, 2\nprint(c.a + c.b)          # 3\n```\n\n## __call__() — вызываемые объекты\nЕсли у класса есть `__call__`, его экземпляры можно вызывать как функции: `obj(args)` выполняет `obj.__call__(args)`. Это удобно, когда «функции» нужно состояние — счётчик, настройки, кеш:\n\n```python\nclass Multiplier:\n    def __init__(self, k):\n        self.k = k\n\n    def __call__(self, x):\n        return x * self.k\n\ndouble = Multiplier(2)\nprint(double(21))                      # 42\nprint(list(map(double, [1, 2, 3])))    # [2, 4, 6]\nprint(callable(double))                # True\n```\n\nПример со состоянием — счётчик вызовов:\n\n```python\nclass Counter:\n    def __init__(self):\n        self.calls = 0\n    def __call__(self):\n        self.calls += 1\n        return self.calls\n\ntick = Counter()\ntick(); tick()\nprint(tick())       # 3\nprint(tick.calls)   # 3\n```\n\nОбъекты с `__call__` часто применяют для декораторов с настройками, стратегий и «функций с памятью». Функция `callable(obj)` проверяет, можно ли вызвать объект.\n\n## Контекстные менеджеры: __enter__() и __exit__()\nОператор `with` гарантирует, что ресурс будет освобождён, даже если внутри блока произошла ошибка. Классический пример — `with open(...) as f:` закрывает файл в любом случае. Под капотом `with` работает так:\n\n- вычисляет выражение и получает **менеджер контекста**;\n- вызывает `manager.__enter__()`; его **возвращаемое значение** попадает в переменную после `as`;\n- выполняет тело блока;\n- вызывает `manager.__exit__(exc_type, exc_value, traceback)` — всегда, и при успехе, и при исключении.\n\n### __enter__()\nМетод подготавливает ресурс и возвращает то, с чем будут работать в блоке. Часто это `self`, но не обязательно.\n\n### __exit__()\nПолучает три аргумента: тип исключения, само исключение и трассировку. Если блок завершился без ошибок, все три равны `None`. Если `__exit__` вернёт **истинное** значение, исключение будет **подавлено**; если вернёт `False` или `None` — исключение полетит дальше.\n\n```python\nclass Section:\n    def __init__(self, name):\n        self.name = name\n\n    def __enter__(self):\n        print(\"начало\", self.name)\n        return self\n\n    def __exit__(self, exc_type, exc, tb):\n        if exc_type is None:\n            print(\"конец\", self.name)\n        else:\n            print(\"ошибка в\", self.name + \":\", exc)\n        return False     # исключения не подавляем\n\nwith Section(\"A\") as s:\n    print(\"работаем в\", s.name)\n# начало A\n# работаем в A\n# конец A\n\ntry:\n    with Section(\"B\"):\n        1 / 0\nexcept ZeroDivisionError:\n    print(\"поймали снаружи\")\n# начало B\n# ошибка в B: division by zero\n# поймали снаружи\n```\n\nМенеджер, который подавляет ошибки определённого типа (так устроен `contextlib.suppress`):\n\n```python\nclass Ignore:\n    def __init__(self, *types):\n        self.types = types\n    def __enter__(self):\n        return self\n    def __exit__(self, exc_type, exc, tb):\n        return exc_type is not None and issubclass(exc_type, self.types)\n\nwith Ignore(KeyError):\n    {}[\"нет\"]\nprint(\"программа продолжается\")   # программа продолжается\n```\n\n### Типичные ошибки\n- Забыли `return self` в `__enter__` — тогда в `as`-переменной окажется `None`.\n- Случайно вернули `True` из `__exit__` — все ошибки внутри блока «исчезнут», и найти баг будет очень трудно.\n- Освобождение ресурса поставили в тело блока, а не в `__exit__` — при исключении оно не выполнится.\n\nМенеджер можно использовать для замера времени, временной смены настроек, транзакций в базе данных (откат при ошибке, фиксация при успехе), блокировок.\n\n## Асинхронные контекстные менеджеры: __aenter__() и __aexit__()\n### Сначала коротко: async def и await\nЧтобы понять эту часть, нужно знать два новых слова. Функция, объявленная через `async def`, называется **корутиной**. Если её вызвать, тело сразу НЕ выполняется — вызов возвращает объект-корутину, который надо «запустить». Внутри корутины можно писать `await другая_корутина()` — «дождись результата другой корутины». Запускает главную корутину функция `asyncio.run()` из стандартного модуля `asyncio`.\n\n```python\nimport asyncio\n\nasync def double(x):\n    return x * 2\n\nasync def main():\n    a = await double(5)      # ждём результат корутины\n    b = await double(a)\n    print(a, b)\n\nc = main()\nprint(type(c).__name__)      # coroutine — тело ещё не выполнялось\nasyncio.run(c)               # 10 20\n```\n\nСмысл асинхронности в том, что пока одна корутина ждёт (сеть, диск, таймер), программа может выполнять другие. Подробно асинхронное программирование изучается отдельно; здесь достаточно правил: `await` и `async with` пишутся только внутри `async def`, а запускается всё через `asyncio.run(main())`.\n\n> Корутина устроена похоже на генератор: её можно выполнить шаг за шагом методом `send(None)`, пока она не выбросит `StopIteration` с результатом в `.value`. Так в задачах урока мы запускаем корутины без asyncio.\n\n### Протокол async with\nВ асинхронном коде (`async def`, `await`) освобождение ресурса само может требовать ожидания: закрыть сетевое соединение, вернуть соединение в пул. Для этого есть `async with`, который вызывает **корутины** `__aenter__` и `__aexit__` и ожидает их через `await`. Использовать `async with` можно только внутри `async def`.\n\n```python\nimport asyncio\n\nclass Connection:\n    def __init__(self, name):\n        self.name = name\n\n    async def __aenter__(self):\n        await asyncio.sleep(0)          # например, установка соединения\n        print(\"открыто\", self.name)\n        return self\n\n    async def __aexit__(self, exc_type, exc, tb):\n        await asyncio.sleep(0)          # например, закрытие соединения\n        print(\"закрыто\", self.name)\n        return False\n\nasync def main():\n    async with Connection(\"db\") as conn:\n        print(\"запрос через\", conn.name)\n\nasyncio.run(main())\n# открыто db\n# запрос через db\n# закрыто db\n```\n\nПравила те же, что у синхронной версии: значение `__aenter__` попадает в `as`, аргументы `__aexit__` описывают исключение, истинный результат подавляет его. Отличие только в том, что оба метода объявлены через `async def`. Обычный `with` с таким объектом не сработает (нужны `__enter__`/`__exit__`), и наоборот.\n\n> Для простых случаев есть декораторы `contextlib.contextmanager` и `contextlib.asynccontextmanager`, но понимать протокол на уровне методов всё равно важно.\n\n## Дескрипторы: __get__(), __set__(), __delete__()\n**Дескриптор** — это объект, который хранится как **атрибут класса** и управляет доступом к атрибуту у экземпляров. Когда Python находит в классе атрибут, у которого есть `__get__`, он не просто возвращает его, а вызывает его метод. Вы уже пользовались дескрипторами: `property`, `classmethod`, `staticmethod` и даже обычные функции (именно `__get__` функции создаёт «связанный метод» с `self`).\n\n- `__get__(self, instance, owner)` — чтение `obj.attr`; `instance` — экземпляр (или `None`, если читаем через класс), `owner` — класс.\n- `__set__(self, instance, value)` — запись `obj.attr = value`.\n- `__delete__(self, instance)` — удаление `del obj.attr`.\n\nДескриптор с `__set__` или `__delete__` называется **дескриптором данных** и имеет приоритет над словарём экземпляра. Дескриптор только с `__get__` — **не-данных**: значение в `obj.__dict__` его перекрывает (так обычные методы можно «заслонить» атрибутом экземпляра).\n\n```python\nclass Positive:\n    def __init__(self, name):\n        self.name = name                       # имя ключа в __dict__ экземпляра\n\n    def __get__(self, instance, owner):\n        if instance is None:\n            return self                        # обращение через класс\n        return instance.__dict__[self.name]\n\n    def __set__(self, instance, value):\n        if value <= 0:\n            raise ValueError(f\"{self.name} должно быть > 0\")\n        instance.__dict__[self.name] = value\n\n    def __delete__(self, instance):\n        raise AttributeError(f\"{self.name} удалять нельзя\")\n\nclass Product:\n    price = Positive(\"price\")                  # дескриптор — атрибут класса\n    qty = Positive(\"qty\")\n\n    def __init__(self, price, qty):\n        self.price = price                     # вызывает Positive.__set__\n        self.qty = qty\n\np = Product(100, 3)\nprint(p.price * p.qty)       # 300\ntry:\n    p.qty = -1\nexcept ValueError as e:\n    print(e)                 # qty должно быть > 0\ntry:\n    del p.price\nexcept AttributeError as e:\n    print(e)                 # price удалять нельзя\n```\n\nОбратите внимание: значение хранится в `instance.__dict__`, а не в самом дескрипторе. Дескриптор один на весь класс, поэтому хранить в нём `self.value` нельзя — все экземпляры будут делить одно значение. Это самая частая ошибка новичков.\n\n## __set_name__() — дескриптор узнаёт своё имя\nВ примере выше имя приходилось повторять: `price = Positive(\"price\")`. Метод `__set_name__(self, owner, name)` вызывается автоматически при **создании класса** для каждого атрибута-объекта, у которого он есть. Python передаёт класс-владелец и имя атрибута:\n\n```python\nclass Field:\n    def __set_name__(self, owner, name):\n        self.name = name\n        print(f\"поле {name} в классе {owner.__name__}\")\n\n    def __get__(self, instance, owner):\n        if instance is None:\n            return self\n        return instance.__dict__.get(self.name, \"<пусто>\")\n\n    def __set__(self, instance, value):\n        instance.__dict__[self.name] = str(value).strip()\n\nclass User:              # при создании класса печатается:\n    login = Field()      # поле login в классе User\n    email = Field()      # поле email в классе User\n\nu = User()\nu.login = \"  ann  \"\nprint(repr(u.login))     # 'ann'\nprint(u.email)           # <пусто>\n```\n\n`__set_name__` вызывается только для атрибутов, заданных в теле класса. Если добавить дескриптор позже (`User.x = Field()`), метод не сработает — его придётся вызвать вручную.\n\n## Как всё это сочетается\n- `dir()` → `__dir__`: дополнить список «виртуальными» именами.\n- `__slots__`: экономия памяти и запрет новых атрибутов.\n- `obj()` → `__call__`: объект-функция с состоянием.\n- `with` → `__enter__`/`__exit__`, `async with` → `__aenter__`/`__aexit__`; истинный результат выхода подавляет исключение.\n- Дескрипторы (`__get__`, `__set__`, `__delete__`, `__set_name__`) — повторно используемая логика атрибутов: проверка типов, преобразование, ленивые вычисления. Это обобщение `property` на много полей сразу.\n\n> Если одну и ту же property приходится копировать для нескольких полей — пора писать дескриптор.",
  "tasks": [
   {
    "q": "Множитель. Создайте класс «Multiplier(k)» с методом «__call__», чтобы объект можно было вызывать как функцию: «m(x)» возвращает x · k.\n\nВходные данные:\nПервая строка — целое число k (от -100 до 100).\nВторая строка — целые числа через пробел (от 1 до 20 чисел).\n\nВыходные данные:\nДве строки:\n1) результаты «m(x)» для всех чисел в порядке ввода через пробел, где «m = Multiplier(k)»;\n2) «callable: True» или «callable: False» — результат «callable(m)».",
    "lang": "python",
    "solution": "class Multiplier:\n    def __init__(self, k):\n        self.k = k\n\n    def __call__(self, x):\n        return x * self.k\n\n\nm = Multiplier(int(input()))\nprint(*[m(x) for x in map(int, input().split())])\nprint(f\"callable: {callable(m)}\")",
    "method": "Запись «m(x)» Python превращает в «type(m).__call__(m, x)». Объект хранит параметр k в атрибуте и использует его при каждом вызове. Встроенная «callable()» возвращает True для любого объекта, у класса которого есть «__call__».",
    "tests": [
     {
      "input": "3\n1 2 3",
      "expected": "3 6 9\ncallable: True"
     },
     {
      "input": "0\n5 -5",
      "expected": "0 0\ncallable: True"
     },
     {
      "input": "-2\n10 0 7 -1",
      "expected": "-20 0 -14 2\ncallable: True"
     }
    ]
   },
   {
    "q": "Скользящее среднее. Создайте класс «RunningAverage» с методом «__call__(x)», который добавляет число к накопленной сумме и возвращает среднее всех чисел, переданных до сих пор. Атрибут «count» хранит, сколько раз объект вызывали.\n\nВходные данные:\nОдна строка — дробные числа через пробел (от 1 до 20 чисел).\n\nВыходные данные:\nДве строки:\n1) результаты вызова «avg(x)» для каждого числа по очереди, каждый с двумя знаками после запятой, через пробел;\n2) «Вызовов: <count>».",
    "lang": "python",
    "solution": "class RunningAverage:\n    def __init__(self):\n        self.total = 0.0\n        self.count = 0\n\n    def __call__(self, x):\n        self.total += x\n        self.count += 1\n        return self.total / self.count\n\n\navg = RunningAverage()\nprint(\" \".join(f\"{avg(x):.2f}\" for x in map(float, input().split())))\nprint(f\"Вызовов: {avg.count}\")",
    "method": "В отличие от обычной функции, вызываемый объект хранит состояние между вызовами: сумму и количество. Каждый вызов обновляет их и возвращает новое среднее. Хранить весь список не нужно — достаточно суммы и счётчика.",
    "tests": [
     {
      "input": "2 4 6",
      "expected": "2.00 3.00 4.00\nВызовов: 3"
     },
     {
      "input": "5",
      "expected": "5.00\nВызовов: 1"
     },
     {
      "input": "1 2 3 4 10.5",
      "expected": "1.00 1.50 2.00 2.50 4.10\nВызовов: 5"
     }
    ]
   },
   {
    "q": "Слоты. Создайте класс «Point» с «__slots__ = (\"x\", \"y\")». Тогда записать можно только атрибуты x и y, а попытка записать любой другой атрибут выбрасывает «AttributeError».\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10) — количество присваиваний.\nСледующие n строк — «имя значение» (имя — латинское слово, значение — целое число).\n\nВыходные данные:\nn строк — для каждого присваивания «setattr(p, имя, значение)» строка «имя: ok» или «имя: нельзя» (если возникла AttributeError).\nЗатем строка «x=<x> y=<y>», где для неустановленного атрибута печатается «?» (используйте «getattr(p, имя, \"?\")»).\nПоследняя строка — «__dict__: True» или «__dict__: False» — результат «hasattr(p, \"__dict__\")».",
    "lang": "python",
    "solution": "class Point:\n    __slots__ = (\"x\", \"y\")\n\n\np = Point()\nn = int(input())\nfor _ in range(n):\n    line = input()\n    name, value = line.split()\n    try:\n        setattr(p, name, int(value))\n        print(f\"{name}: ok\")\n    except AttributeError:\n        print(f\"{name}: нельзя\")\nprint(f\"x={getattr(p, 'x', '?')} y={getattr(p, 'y', '?')}\")\nprint(f\"__dict__: {hasattr(p, '__dict__')}\")",
    "method": "«__slots__» заменяет словарь экземпляра фиксированным набором ячеек: у объекта нет «__dict__», и записать можно только перечисленные атрибуты. Неустановленный слот при чтении выбрасывает «AttributeError», поэтому «getattr» с третьим аргументом возвращает значение по умолчанию.",
    "tests": [
     {
      "input": "2\nx 1\ny 2",
      "expected": "x: ok\ny: ok\nx=1 y=2\n__dict__: False"
     },
     {
      "input": "2\nz 5\nx 10",
      "expected": "z: нельзя\nx: ok\nx=10 y=?\n__dict__: False"
     },
     {
      "input": "4\ncolor 3\nsize 4\ny -7\ny 8",
      "expected": "color: нельзя\nsize: нельзя\ny: ok\ny: ok\nx=? y=8\n__dict__: False"
     }
    ]
   },
   {
    "q": "Динамическая запись. Создайте класс «Record(**fields)», который хранит поля в словаре «_fields», отдаёт их через «__getattr__» и переопределяет «__dir__», чтобы «dir(record)» включал имена полей вместе с обычными атрибутами.\n\nВходные данные:\nОдна строка — пары «ключ=значение» через пробел (от 1 до 10 пар; ключ — латинское слово, ключи не повторяются).\n\nВыходные данные:\nПервая строка — «Поля: » и через запятую с пробелом все имена из «dir(record)», которые не начинаются с «_» (dir возвращает их отсортированными).\nЗатем для каждого ключа в порядке ввода — строка «ключ -> значение», где значение прочитано через «getattr(record, ключ)».",
    "lang": "python",
    "solution": "class Record:\n    def __init__(self, **fields):\n        self._fields = fields\n\n    def __getattr__(self, name):\n        if name.startswith(\"_\"):\n            raise AttributeError(name)\n        try:\n            return self._fields[name]\n        except KeyError:\n            raise AttributeError(name) from None\n\n    def __dir__(self):\n        return list(super().__dir__()) + list(self._fields)\n\n\npairs = dict(item.split(\"=\", 1) for item in input().split())\nr = Record(**pairs)\nprint(\"Поля: \" + \", \".join(n for n in dir(r) if not n.startswith(\"_\")))\nfor key in pairs:\n    print(f\"{key} -> {getattr(r, key)}\")",
    "method": "«dir(obj)» вызывает «obj.__dir__()» и сортирует результат. Стандартный список берём через «super().__dir__()» и добавляем к нему имена полей — теперь «виртуальные» атрибуты из «__getattr__» видны в автодополнении и инструментах. Служебные имена с подчёркиванием отфильтровываем при печати.",
    "tests": [
     {
      "input": "name=Ann age=30",
      "expected": "Поля: age, name\nname -> Ann\nage -> 30"
     },
     {
      "input": "z=1",
      "expected": "Поля: z\nz -> 1"
     },
     {
      "input": "title=Book author=Leo year=1869 pages=1225",
      "expected": "Поля: author, pages, title, year\ntitle -> Book\nauthor -> Leo\nyear -> 1869\npages -> 1225"
     }
    ]
   },
   {
    "q": "Подавление ошибок. Создайте контекстный менеджер «Suppress(*types)» с методами «__enter__» и «__exit__»: исключения перечисленных типов (и их подклассов) подавляются, а их количество накапливается в атрибуте «count»; остальные исключения не подавляются. Создайте один объект «s = Suppress(ZeroDivisionError)» и выполняйте каждое вычисление внутри «with s:».\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10) — количество выражений.\nСледующие n строк — выражения вида «a / b» или «a // b» (a и b — целые числа, b может быть 0).\n\nВыходные данные:\nДля каждого выражения без деления на ноль — строка с результатом: для «/» — с двумя знаками после запятой, для «//» — целое число. Для деления на ноль ничего не печатается.\nПоследняя строка — «Подавлено: <count>».",
    "lang": "python",
    "solution": "class Suppress:\n    def __init__(self, *types):\n        self.types = types\n        self.count = 0\n\n    def __enter__(self):\n        return self\n\n    def __exit__(self, exc_type, exc, tb):\n        if exc_type is not None and issubclass(exc_type, self.types):\n            self.count += 1\n            return True\n        return False\n\n\ns = Suppress(ZeroDivisionError)\nn = int(input())\nfor _ in range(n):\n    line = input()\n    a, op, b = line.split()\n    a, b = int(a), int(b)\n    with s:\n        if op == \"/\":\n            print(f\"{a / b:.2f}\")\n        else:\n            print(a // b)\nprint(f\"Подавлено: {s.count}\")",
    "method": "Если внутри блока with возникло исключение, «__exit__» получает его тип, значение и трассировку. Истинный результат означает «исключение обработано» — выполнение продолжается после блока. «issubclass(exc_type, кортеж_типов)» проверяет сразу все разрешённые типы с учётом наследования. Для блока без ошибки «exc_type» равен None.",
    "tests": [
     {
      "input": "3\n7 / 2\n1 // 0\n9 // 4",
      "expected": "3.50\n2\nПодавлено: 1"
     },
     {
      "input": "2\n5 / 0\n5 // 0",
      "expected": "Подавлено: 2"
     },
     {
      "input": "4\n-7 // 2\n10 / 4\n0 / 3\n3 / 0",
      "expected": "-4\n2.50\n0.00\nПодавлено: 1"
     }
    ]
   },
   {
    "q": "Транзакция. Создайте класс «Account(balance)» с методом «apply(amount)», который прибавляет amount к балансу или выбрасывает «ValueError(\"недостаточно средств\")», если баланс стал бы отрицательным. Создайте контекстный менеджер «Transaction(account)»: «__enter__» запоминает текущий баланс и возвращает счёт; «__exit__» при исключении ValueError восстанавливает сохранённый баланс, печатает «откат: <текст ошибки>» и подавляет исключение.\n\nВходные данные:\nПервая строка — целое число от 0 до 10 000 — начальный баланс.\nВторая строка — целое число n (от 1 до 10) — количество транзакций.\nСледующие n строк — транзакции: несколько целых сумм через пробел, со знаком «+» или «-» (например «+100 -30»).\n\nВыходные данные:\nКаждую транзакцию выполняйте в «with Transaction(acc) as a:», применяя суммы по очереди через «a.apply(сумма)». Если произошёл откат, сначала печатается строка «откат: недостаточно средств».\nПосле каждой транзакции — строка «баланс: <баланс>».",
    "lang": "python",
    "solution": "class Account:\n    def __init__(self, balance):\n        self.balance = balance\n\n    def apply(self, amount):\n        if self.balance + amount < 0:\n            raise ValueError(\"недостаточно средств\")\n        self.balance += amount\n\n\nclass Transaction:\n    def __init__(self, account):\n        self.account = account\n\n    def __enter__(self):\n        self.saved = self.account.balance\n        return self.account\n\n    def __exit__(self, exc_type, exc, tb):\n        if exc_type is ValueError:\n            self.account.balance = self.saved\n            print(f\"откат: {exc}\")\n            return True\n        return False\n\n\nacc = Account(int(input()))\nn = int(input())\nfor _ in range(n):\n    line = input()\n    with Transaction(acc) as a:\n        for amount in map(int, line.split()):\n            a.apply(amount)\n    print(f\"баланс: {acc.balance}\")",
    "method": "Контекстный менеджер гарантирует «всё или ничего»: перед блоком сохраняем состояние, а если внутри блока случилась ошибка, «__exit__» возвращает счёт в исходное состояние. Значение, которое вернул «__enter__», попадает в переменную после «as». Возврат True подавляет ValueError, поэтому цикл продолжается со следующей транзакции.",
    "tests": [
     {
      "input": "100\n3\n+50 -30\n-200 +10\n-120",
      "expected": "баланс: 120\nоткат: недостаточно средств\nбаланс: 120\nбаланс: 0"
     },
     {
      "input": "0\n2\n-1\n+5 -5 -1",
      "expected": "откат: недостаточно средств\nбаланс: 0\nоткат: недостаточно средств\nбаланс: 0"
     },
     {
      "input": "1000\n3\n-100 -200 -300\n-500\n+1 -401",
      "expected": "баланс: 400\nоткат: недостаточно средств\nбаланс: 400\nбаланс: 0"
     }
    ]
   },
   {
    "q": "Асинхронная сессия. Создайте класс «Session(name, log)» с асинхронными методами «__aenter__» и «__aexit__»: вход дописывает в список log строку «open <name>» и возвращает объект; выход дописывает «close <name>» или, если внутри блока было исключение, «rollback <name>: <текст>», и подавляет только RuntimeError. Асинхронный метод «query(text)» дописывает «query <name>: <text>» и выбрасывает «RuntimeError(\"ошибка запроса\")», если text равен «FAIL». Напишите асинхронную функцию «main(lines)», которая для каждой строки открывает «async with Session(...) as s:» и выполняет запросы через «await s.query(...)», и запустите её готовой функцией «run» из заготовки (она выполняет корутину без asyncio).\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10) — количество сессий.\nСледующие n строк — «имя_сессии запрос1 запрос2 ...» (от 0 до 5 запросов-слов; запрос FAIL вызывает ошибку).\n\nВыходные данные:\nВсе записи журнала log по одной в строке, в порядке появления.",
    "lang": "python",
    "starter": "def run(coro):\n    # выполняет корутину до конца (вместо asyncio.run)\n    try:\n        while True:\n            coro.send(None)\n    except StopIteration as stop:\n        return stop.value\n\n\nclass Session:\n    ...\n",
    "solution": "def run(coro):\n    try:\n        while True:\n            coro.send(None)\n    except StopIteration as stop:\n        return stop.value\n\n\nclass Session:\n    def __init__(self, name, log):\n        self.name = name\n        self.log = log\n\n    async def __aenter__(self):\n        self.log.append(f\"open {self.name}\")\n        return self\n\n    async def __aexit__(self, exc_type, exc, tb):\n        if exc_type is None:\n            self.log.append(f\"close {self.name}\")\n            return False\n        self.log.append(f\"rollback {self.name}: {exc}\")\n        return issubclass(exc_type, RuntimeError)\n\n    async def query(self, text):\n        self.log.append(f\"query {self.name}: {text}\")\n        if text == \"FAIL\":\n            raise RuntimeError(\"ошибка запроса\")\n\n\nasync def main(lines):\n    log = []\n    for line in lines:\n        parts = line.split()\n        if not parts:\n            continue\n        async with Session(parts[0], log) as s:\n            for q in parts[1:]:\n                await s.query(q)\n    return log\n\n\nn = int(input())\nlines = [input() for _ in range(n)]\nprint(\"\\n\".join(run(main(lines))))",
    "method": "«async with» вызывает «await obj.__aenter__()» и «await obj.__aexit__(...)», поэтому оба метода объявлены через «async def». Правила те же, что у синхронной версии: значение входа попадает в «as», истинный результат выхода подавляет исключение. После ошибки «FAIL» оставшиеся запросы этой сессии не выполняются — управление сразу уходит в «__aexit__». Функция «run» просто «прокручивает» корутину до конца; в обычной программе вместо неё используют «asyncio.run(main(...))».",
    "tests": [
     {
      "input": "1\ndb SELECT INSERT",
      "expected": "open db\nquery db: SELECT\nquery db: INSERT\nclose db"
     },
     {
      "input": "2\na FAIL X\nb Y",
      "expected": "open a\nquery a: FAIL\nrollback a: ошибка запроса\nopen b\nquery b: Y\nclose b"
     },
     {
      "input": "3\ns1 Q1\ns2 Q2 FAIL Q3\ns3",
      "expected": "open s1\nquery s1: Q1\nclose s1\nopen s2\nquery s2: Q2\nquery s2: FAIL\nrollback s2: ошибка запроса\nopen s3\nclose s3"
     }
    ]
   },
   {
    "q": "Дескриптор диапазона. Создайте дескриптор данных «Range(lo, hi)» с методами «__set_name__» (запоминает имя атрибута), «__get__» и «__set__». «__set__» проверяет, что значение лежит в [lo, hi], иначе выбрасывает «ValueError» с текстом «<имя> должно быть от <lo> до <hi>»; значения хранит в «instance.__dict__» под тем же именем. Объявите класс «Settings» с атрибутами «volume = Range(0, 100)» и «brightness = Range(1, 10)»; начальные значения 50 и 5 задайте в «__init__».\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10) — количество присваиваний.\nСледующие n строк — «атрибут значение» (атрибут — volume или brightness, значение — целое число).\n\nВыходные данные:\nn строк — для каждого присваивания через «setattr» строка «ok» или «ошибка: <текст ValueError>».\nПоследняя строка — «volume=<значение> brightness=<значение>».",
    "lang": "python",
    "solution": "class Range:\n    def __init__(self, lo, hi):\n        self.lo = lo\n        self.hi = hi\n\n    def __set_name__(self, owner, name):\n        self.name = name\n\n    def __get__(self, instance, owner):\n        if instance is None:\n            return self\n        return instance.__dict__[self.name]\n\n    def __set__(self, instance, value):\n        if not (self.lo <= value <= self.hi):\n            raise ValueError(f\"{self.name} должно быть от {self.lo} до {self.hi}\")\n        instance.__dict__[self.name] = value\n\n\nclass Settings:\n    volume = Range(0, 100)\n    brightness = Range(1, 10)\n\n    def __init__(self):\n        self.volume = 50\n        self.brightness = 5\n\n\nst = Settings()\nn = int(input())\nfor _ in range(n):\n    line = input()\n    name, value = line.split()\n    try:\n        setattr(st, name, int(value))\n        print(\"ok\")\n    except ValueError as e:\n        print(f\"ошибка: {e}\")\nprint(f\"volume={st.volume} brightness={st.brightness}\")",
    "method": "Дескриптор — атрибут класса, у которого есть «__get__»/«__set__». Присваивание «st.volume = v» вызывает «Range.__set__(дескриптор, st, v)». Так как это дескриптор данных, он имеет приоритет над «__dict__» экземпляра, и хранить значение там под тем же именем безопасно. «__set_name__» вызывается при создании класса и избавляет от повторения имени: не нужно писать «Range('volume', 0, 100)».",
    "tests": [
     {
      "input": "2\nvolume 80\nbrightness 11",
      "expected": "ok\nошибка: brightness должно быть от 1 до 10\nvolume=80 brightness=5"
     },
     {
      "input": "3\nvolume -1\nvolume 0\nbrightness 1",
      "expected": "ошибка: volume должно быть от 0 до 100\nok\nok\nvolume=0 brightness=1"
     },
     {
      "input": "4\nbrightness 10\nvolume 101\nvolume 100\nbrightness 0",
      "expected": "ok\nошибка: volume должно быть от 0 до 100\nok\nошибка: brightness должно быть от 1 до 10\nvolume=100 brightness=10"
     }
    ]
   },
   {
    "q": "Поле со значением по умолчанию. Создайте дескриптор «Field(default)» с методами «__set_name__», «__get__», «__set__» и «__delete__». Значения храните в «instance.__dict__» под ключом «_<имя>». «__get__» возвращает сохранённое значение или default; «__set__» сохраняет строку, убрав пробелы по краям (strip); «__delete__» удаляет сохранённое значение (после этого снова читается default), а если значения нет — выбрасывает «AttributeError(\"<имя> уже пусто\")». Объявите класс «Profile» с полями «nick = Field(\"гость\")» и «city = Field(\"не указан\")».\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10) — количество команд.\nСледующие n строк — команды «set поле значение» (значение может содержать пробелы), «del поле» или «get поле»; поле — nick или city.\n\nВыходные данные:\nДля каждой команды «get» — строка «поле: значение».\nДля каждой ошибки — строка «ошибка: <текст>».\nКоманды «set» и успешные «del» ничего не печатают.",
    "lang": "python",
    "solution": "class Field:\n    def __init__(self, default):\n        self.default = default\n\n    def __set_name__(self, owner, name):\n        self.name = name\n        self.key = \"_\" + name\n\n    def __get__(self, instance, owner):\n        if instance is None:\n            return self\n        return instance.__dict__.get(self.key, self.default)\n\n    def __set__(self, instance, value):\n        instance.__dict__[self.key] = value.strip()\n\n    def __delete__(self, instance):\n        if self.key not in instance.__dict__:\n            raise AttributeError(f\"{self.name} уже пусто\")\n        del instance.__dict__[self.key]\n\n\nclass Profile:\n    nick = Field(\"гость\")\n    city = Field(\"не указан\")\n\n\np = Profile()\nn = int(input())\nfor _ in range(n):\n    line = input()\n    parts = line.split(maxsplit=2)\n    cmd, name = parts[0], parts[1]\n    try:\n        if cmd == \"set\":\n            setattr(p, name, parts[2])\n        elif cmd == \"del\":\n            delattr(p, name)\n        else:\n            print(f\"{name}: {getattr(p, name)}\")\n    except AttributeError as e:\n        print(f\"ошибка: {e}\")",
    "method": "«del p.nick» вызывает «Field.__delete__(дескриптор, p)». Значения храним под другим ключом «_nick», и каждый экземпляр получает собственные данные, хотя дескриптор один на класс. «__set_name__» сообщает дескриптору имя, под которым он объявлен, — из него строим ключ хранения и текст ошибки.",
    "tests": [
     {
      "input": "5\nget nick\nset nick  Ann \nget nick\ndel nick\nget nick",
      "expected": "nick: гость\nnick: Ann\nnick: гость"
     },
     {
      "input": "3\ndel city\nset city Санкт Петербург\nget city",
      "expected": "ошибка: city уже пусто\ncity: Санкт Петербург"
     },
     {
      "input": "6\nset nick Bob\nset city Omsk\ndel nick\ndel nick\nget nick\nget city",
      "expected": "ошибка: nick уже пусто\nnick: гость\ncity: Omsk"
     }
    ]
   },
   {
    "q": "Типизированная модель. Создайте дескриптор «Typed(kind)» (kind — тип int, float или str) с методами «__set_name__», «__get__» и «__set__». «__set__» получает строку и преобразует её вызовом «kind(value)»; если преобразование не удалось (ValueError), выбрасывает «TypeError» с текстом «<имя>: ожидается <kind.__name__>» и старое значение не меняет. При успешной записи дескриптор добавляет строку «<имя>=<repr(новое значение)>» в список истории «instance.__dict__[\"_history\"]». Класс «Product» содержит поля «title = Typed(str)», «price = Typed(float)», «qty = Typed(int)» и метод «__call__», который возвращает стоимость price · qty.\n\nВходные данные:\nПервая строка — целое число n (от 3 до 10) — количество присваиваний.\nСледующие n строк — «поле значение» (поле — title, price или qty; значение — остаток строки, может содержать пробелы). Каждое поле хотя бы раз получает правильное значение.\n\nВыходные данные:\nДля каждой ошибки — строка «ошибка: <текст TypeError>» (в порядке ввода).\nЗатем строка «<title>: <price> x <qty> = <стоимость>», где стоимость — результат вызова «product()» с двумя знаками после запятой, а price и qty печатаются как есть (например «2.5 x 4»).\nЗатем строка «История:» и все записи истории по одной в строке.",
    "lang": "python",
    "solution": "class Typed:\n    def __init__(self, kind):\n        self.kind = kind\n\n    def __set_name__(self, owner, name):\n        self.name = name\n\n    def __get__(self, instance, owner):\n        if instance is None:\n            return self\n        return instance.__dict__[self.name]\n\n    def __set__(self, instance, value):\n        try:\n            converted = self.kind(value)\n        except ValueError:\n            raise TypeError(f\"{self.name}: ожидается {self.kind.__name__}\") from None\n        instance.__dict__[self.name] = converted\n        instance.__dict__.setdefault(\"_history\", []).append(f\"{self.name}={converted!r}\")\n\n\nclass Product:\n    title = Typed(str)\n    price = Typed(float)\n    qty = Typed(int)\n\n    def __call__(self):\n        return self.price * self.qty\n\n\np = Product()\nn = int(input())\nfor _ in range(n):\n    line = input()\n    parts = line.split(maxsplit=1)\n    try:\n        setattr(p, parts[0], parts[1])\n    except TypeError as e:\n        print(f\"ошибка: {e}\")\nprint(f\"{p.title}: {p.price} x {p.qty} = {p():.2f}\")\nprint(\"История:\")\nprint(\"\\n\".join(p.__dict__[\"_history\"]))",
    "method": "Один дескриптор обслуживает три поля разных типов: тип передаётся в конструктор, имя приходит через «__set_name__». Ошибку преобразования «ValueError» переводим в понятную «TypeError» с именем поля; запись делаем только после успешного преобразования. История хранится в «__dict__» экземпляра, поэтому у разных товаров она своя. «__call__» превращает товар в вызываемый объект, возвращающий стоимость.",
    "tests": [
     {
      "input": "3\ntitle Чай\nprice 2.5\nqty 4",
      "expected": "Чай: 2.5 x 4 = 10.00\nИстория:\ntitle='Чай'\nprice=2.5\nqty=4"
     },
     {
      "input": "5\nqty много\nqty 3\ntitle Кофе зерновой\nprice abc\nprice 10",
      "expected": "ошибка: qty: ожидается int\nошибка: price: ожидается float\nКофе зерновой: 10.0 x 3 = 30.00\nИстория:\nqty=3\ntitle='Кофе зерновой'\nprice=10.0"
     },
     {
      "input": "6\nprice 0.1\nqty 10\ntitle X\nqty 7.5\nqty 2\nprice 1.25",
      "expected": "ошибка: qty: ожидается int\nX: 1.25 x 2 = 2.50\nИстория:\nprice=0.1\nqty=10\ntitle='X'\nqty=2\nprice=1.25"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что возвращает «dir(obj)», если в классе переопределён «__dir__»?",
    "o": [
     "Результат «__dir__» без изменений",
     "Только атрибуты класса",
     "Отсортированный список из результата «__dir__»",
     "Словарь атрибутов"
    ],
    "a": 2,
    "e": "dir() вызывает __dir__ и сортирует полученные имена."
   },
   {
    "q": "Что происходит при попытке записать атрибут, которого нет в «__slots__» (и у класса нет «__dict__»)?",
    "o": [
     "AttributeError",
     "Атрибут создаётся в __dict__",
     "Атрибут молча игнорируется",
     "KeyError"
    ],
    "a": 0,
    "e": "Без __dict__ хранить новые имена негде — возникает AttributeError."
   },
   {
    "q": "Главная практическая польза «__slots__»?",
    "o": [
     "Ускоряет наследование",
     "Позволяет хранить атрибуты в файле",
     "Делает объекты неизменяемыми",
     "Экономит память на большом числе экземпляров и запрещает опечатки в именах атрибутов"
    ],
    "a": 3,
    "e": "Слоты убирают словарь экземпляра: меньше памяти и фиксированный набор атрибутов."
   },
   {
    "q": "Что делает «__call__»?",
    "o": [
     "Вызывается при создании объекта",
     "Позволяет вызывать объект как функцию: obj(...)",
     "Вызывается при удалении объекта",
     "Возвращает строковое представление"
    ],
    "a": 1,
    "e": "obj(args) превращается в type(obj).__call__(obj, args)."
   },
   {
    "q": "Что попадает в переменную после «as» в «with Manager() as m:»?",
    "o": [
     "Сам объект Manager()",
     "Значение, которое вернул «__enter__»",
     "Значение, которое вернёт «__exit__»",
     "Всегда None"
    ],
    "a": 1,
    "e": "as получает результат __enter__; часто это self, но не обязательно."
   },
   {
    "q": "Что означает истинное значение, возвращённое «__exit__»?",
    "o": [
     "Блок нужно выполнить ещё раз",
     "Ресурс не был закрыт",
     "Произошла ошибка",
     "Исключение из блока подавлено"
    ],
    "a": 3,
    "e": "True из __exit__ сообщает, что исключение обработано и не должно распространяться дальше."
   },
   {
    "q": "Чем «__aenter__» и «__aexit__» отличаются от «__enter__» и «__exit__»?",
    "o": [
     "Это корутины (async def), которые вызывает и ожидает «async with»",
     "Они вызываются только при ошибке",
     "У них нет аргументов",
     "Они работают в обычном with"
    ],
    "a": 0,
    "e": "async with ожидает (await) асинхронные методы входа и выхода."
   },
   {
    "q": "Какой дескриптор называют дескриптором данных?",
    "o": [
     "Любой объект с __get__",
     "Объект с __slots__",
     "Объект с __set__ или __delete__",
     "Только property"
    ],
    "a": 2,
    "e": "Наличие __set__ или __delete__ делает дескриптор дескриптором данных; он важнее __dict__ экземпляра."
   },
   {
    "q": "Чему равен параметр instance в «__get__(self, instance, owner)» при чтении через класс «Settings.volume»?",
    "o": [
     "Settings",
     "Пустой объект",
     "Сам дескриптор",
     "None"
    ],
    "a": 3,
    "e": "При доступе через класс экземпляра нет, поэтому instance равен None; обычно тогда возвращают сам дескриптор."
   },
   {
    "q": "Когда Python вызывает «__set_name__(self, owner, name)»?",
    "o": [
     "Один раз при создании класса, для дескрипторов, объявленных в его теле",
     "При каждом присваивании атрибута",
     "При создании каждого экземпляра",
     "При вызове dir()"
    ],
    "a": 0,
    "e": "При создании класса Python сообщает каждому атрибуту-дескриптору класс-владелец и имя."
   }
  ]
 }
]);
