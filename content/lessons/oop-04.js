// ООП в Python: специальные методы (dunder) — части 4–6.
addLessons("oop", [
  {
    id: "oop-60-4",
    body: `## О чём этот урок
В прошлой части вы познакомились с **отражёнными** методами (\`__radd__\`, \`__rsub__\`, \`__rmul__\` и другими): Python вызывает их у правого операнда, когда левый не умеет выполнить операцию. В этом уроке мы закончим список отражённых методов (\`__rmod__\`, \`__rdivmod__\`, \`__rpow__\`) и перейдём к большой новой группе — методам **составного присваивания** (in-place): \`__iadd__\`, \`__isub__\`, \`__imul__\` и так далее. Именно они срабатывают, когда вы пишете \`x += 1\`, \`items *= 2\` или \`flags |= mask\`.

Напомним общую схему вычисления \`a OP b\`:

- сначала Python вызывает \`a.__op__(b)\`;
- если такого метода нет или он вернул \`NotImplemented\`, вызывается \`b.__rop__(a)\`;
- если и это не помогло — возникает \`TypeError\`.

> Особый случай: если тип правого операнда — подкласс типа левого и переопределяет отражённый метод, Python сначала спрашивает правый операнд.

## Отражённые методы: завершаем список
### __rmod__() — отражённый остаток от деления
Выражение \`a % b\` сначала пробует \`a.__mod__(b)\`. Если левый операнд — обычное число, а правый — ваш объект, \`int.__mod__\` вернёт \`NotImplemented\`, и Python вызовет \`b.__rmod__(a)\`. Внутри \`__rmod__\` объект стоит **справа**, поэтому вычислять нужно \`other % self\`, а не наоборот.

\`\`\`python
class Mod:
    """Модуль для арифметики по модулю: 17 % Mod(5)."""
    def __init__(self, n):
        self.n = n

    def __rmod__(self, other):
        if not isinstance(other, int):
            return NotImplemented
        return other % self.n      # объект справа: other % self

    def __repr__(self):
        return f"Mod({self.n})"

m = Mod(5)
print(17 % m)    # 2   -> int.__mod__ вернул NotImplemented, затем m.__rmod__(17)
print(-3 % m)    # 2   -> остаток в Python имеет знак делителя
\`\`\`

Самая частая ошибка — перепутать порядок: написать \`self.n % other\`. Для сложения и умножения это не важно (они коммутативны), а для \`%\` результат станет совершенно другим.

### __rdivmod__() — отражённый divmod
Встроенная функция \`divmod(a, b)\` возвращает пару \`(a // b, a % b)\`. Она вызывает \`a.__divmod__(b)\`, а при неудаче — \`b.__rdivmod__(a)\`. Метод должен вернуть кортеж из двух значений.

\`\`\`python
class Minutes:
    """Сколько полных часов и минут в числе минут: divmod(130, Minutes(60))."""
    def __init__(self, size):
        self.size = size

    def __rdivmod__(self, other):
        if not isinstance(other, int):
            return NotImplemented
        return other // self.size, other % self.size

hour = Minutes(60)
print(divmod(130, hour))   # (2, 10)
print(divmod(59, hour))    # (0, 59)
\`\`\`

Обратите внимание: у \`divmod\` нет оператора-символа, поэтому \`__rdivmod__\` вызывается только через функцию \`divmod()\`. Если вы реализуете и \`__rfloordiv__\`, и \`__rmod__\`, хорошая практика — сделать так, чтобы \`divmod(a, x)\` совпадал с \`(a // x, a % x)\`.

### __rpow__() — отражённое возведение в степень
\`a ** b\` вызывает \`a.__pow__(b)\`, затем \`b.__rpow__(a)\`. Значит, внутри \`__rpow__\` нужно вычислить \`other ** self\`: число в степени нашего объекта.

\`\`\`python
class Exp:
    """Показатель степени: 2 ** Exp(10)."""
    def __init__(self, k):
        self.k = k

    def __rpow__(self, base):
        if not isinstance(base, (int, float)):
            return NotImplemented
        return base ** self.k     # основание пришло слева

print(2 ** Exp(10))   # 1024
print(3 ** Exp(0))    # 1
\`\`\`

У \`__pow__\` есть необязательный третий аргумент: \`pow(a, b, mod)\` вызывает \`a.__pow__(b, mod)\`. Начиная с Python 3.8 \`__rpow__\` тоже может принимать \`mod=None\`, но тернарный \`pow()\` никогда не пробует отражённый метод, поэтому на практике третий параметр в \`__rpow__\` почти не используется.

### Типичные ошибки с отражёнными методами
- Перепутан порядок операндов: в \`__rmod__\`, \`__rpow__\`, \`__rdivmod__\` объект стоит **справа**.
- Возврат \`None\` вместо \`NotImplemented\` для неподдерживаемых типов: \`None\` будет принят как результат, и ошибка останется незамеченной.
- Вызов исключения \`TypeError\` вручную вместо \`NotImplemented\`: тогда у Python не будет шанса попробовать другой способ.

## Составное присваивание: что такое in-place операторы
Запись \`x += y\` называется **составным (расширенным) присваиванием**. Кажется, что это просто сокращение для \`x = x + y\`, но на самом деле у неё есть собственные специальные методы. Python выполняет \`x += y\` так:

- если у объекта \`x\` есть \`__iadd__\`, вызывается \`x.__iadd__(y)\`, и **результат присваивается** переменной \`x\`;
- если метода нет или он вернул \`NotImplemented\`, Python откатывается к обычному \`x = x + y\` (то есть к \`__add__\`, а затем \`__radd__\`).

Буква \`i\` означает **in-place** — «на месте». Смысл таких методов в том, что изменяемый объект может **изменить себя**, не создавая новый объект. Это быстрее (не нужно копировать данные) и меняет поведение для всех, кто ссылается на тот же объект.

\`\`\`python
a = [1, 2]
b = a           # b и a — один и тот же список
a += [3]        # list.__iadd__ меняет список на месте
print(b)        # [1, 2, 3]  -> изменение видно через b

s = (1, 2)
t = s
s += (3,)       # у кортежа нет __iadd__, работает s = s + (3,)
print(t)        # (1, 2)     -> t указывает на старый кортеж
print(s)        # (1, 2, 3)
\`\`\`

Это главное, что нужно понять: для **изменяемых** типов \`+=\` меняет объект, для **неизменяемых** (int, str, tuple) создаёт новый.

### Правило: in-place метод должен вернуть результат
Результат \`__iadd__\` присваивается переменной. Поэтому изменяемый объект почти всегда возвращает \`self\`. Если забыть \`return\`, метод вернёт \`None\`, и переменная станет равна \`None\`:

\`\`\`python
class Bad:
    def __init__(self):
        self.items = []
    def __iadd__(self, x):
        self.items.append(x)     # забыли return self!

b = Bad()
b += 5
print(b)        # None  -> объект потерян
\`\`\`

## __iadd__() — сложение на месте
Классический пример — корзина или накопитель, к которому добавляют элементы оператором \`+=\`.

\`\`\`python
class Cart:
    def __init__(self):
        self.items = []

    def __iadd__(self, item):
        if not isinstance(item, str):
            return NotImplemented
        self.items.append(item)
        return self                 # обязательно!

    def __repr__(self):
        return f"Cart({self.items})"

cart = Cart()
same = cart
cart += "хлеб"
cart += "молоко"
print(cart)          # Cart(['хлеб', 'молоко'])
print(same is cart)  # True -> объект тот же, он изменился на месте
\`\`\`

Если \`__iadd__\` вернул \`NotImplemented\`, а \`__add__\` не определён, получится \`TypeError: unsupported operand type(s) for +=\`.

### Откат к __add__
Если вы определили только \`__add__\`, оператор \`+=\` всё равно работает, но создаёт новый объект:

\`\`\`python
class Money:
    def __init__(self, cents):
        self.cents = cents
    def __add__(self, other):
        return Money(self.cents + other.cents)

a = Money(100)
old = a
a += Money(50)
print(a.cents, old.cents)   # 150 100
print(a is old)             # False -> новый объект
\`\`\`

Для неизменяемых «значений» (деньги, точки, векторы-значения) это правильное поведение: **не определяйте** \`__iadd__\`, и \`+=\` будет безопасно создавать новые объекты.

## __isub__() — вычитание на месте
\`x -= y\` вызывает \`x.__isub__(y)\`. Пример — склад, с которого списывают товар, с проверкой остатка:

\`\`\`python
class Stock:
    def __init__(self, qty):
        self.qty = qty

    def __isub__(self, n):
        if n > self.qty:
            raise ValueError("Недостаточно товара")
        self.qty -= n
        return self

s = Stock(10)
s -= 3
print(s.qty)   # 7
\`\`\`

## __imul__() — умножение на месте
\`x *= y\` вызывает \`__imul__\`. У списков \`items *= 3\` повторяет содержимое на месте. В своём классе это может быть, например, масштабирование:

\`\`\`python
class Recipe:
    def __init__(self, **amounts):
        self.amounts = amounts

    def __imul__(self, k):
        for name in self.amounts:
            self.amounts[name] *= k
        return self

r = Recipe(мука=200, сахар=50)
r *= 2
print(r.amounts)   # {'мука': 400, 'сахар': 100}
\`\`\`

## __imatmul__() — матричное умножение на месте
Оператор \`@=\` вызывает \`__imatmul__\`. Встроенные типы Python его не используют, но он нужен библиотекам вроде numpy. Пример с матрицей 2×2:

\`\`\`python
class M2:
    def __init__(self, a, b, c, d):
        self.v = [a, b, c, d]

    def __imatmul__(self, o):
        a, b, c, d = self.v
        e, f, g, h = o.v
        self.v = [a*e + b*g, a*f + b*h, c*e + d*g, c*f + d*h]
        return self

m = M2(1, 1, 1, 0)
m @= M2(1, 1, 1, 0)
print(m.v)   # [2, 1, 1, 1]
\`\`\`

## __itruediv__() и __ifloordiv__() — деление на месте
\`x /= y\` вызывает \`__itruediv__\`, \`x //= y\` — \`__ifloordiv__\`. Удобно для «нормализации» данных, хранящихся внутри объекта:

\`\`\`python
class Scores:
    def __init__(self, values):
        self.values = list(values)

    def __itruediv__(self, k):
        self.values = [v / k for v in self.values]
        return self

    def __ifloordiv__(self, k):
        self.values = [v // k for v in self.values]
        return self

s = Scores([10, 15, 20])
s //= 4
print(s.values)   # [2, 3, 5]
s /= 2
print(s.values)   # [1.0, 1.5, 2.5]
\`\`\`

## __imod__() — остаток на месте
\`x %= y\` вызывает \`__imod__\`. Пример — угол, который всегда хранится в диапазоне 0–359:

\`\`\`python
class Angle:
    def __init__(self, deg):
        self.deg = deg

    def __imod__(self, n):
        self.deg %= n
        return self

a = Angle(725)
a %= 360
print(a.deg)   # 5
\`\`\`

Внутри метода \`self.deg %= n\` — это обычное составное присваивание для числа \`int\`, оно создаёт новое число и записывает его в атрибут.

## __ipow__() — возведение в степень на месте
\`x **= y\` вызывает \`__ipow__\`. Как и у остальных методов, результат нужно вернуть:

\`\`\`python
class Growth:
    def __init__(self, factor):
        self.factor = factor

    def __ipow__(self, n):
        self.factor = self.factor ** n
        return self

g = Growth(2)
g **= 5
print(g.factor)   # 32
\`\`\`

## Битовые in-place операторы: __iand__(), __ior__(), __ixor__()
Операторы \`&=\`, \`|=\` и \`^=\` вызывают \`__iand__\`, \`__ior__\` и \`__ixor__\`. Их обожают множества: \`s |= {4}\` добавляет элементы в то же самое множество, а у словарей (Python 3.9+) \`d |= other\` обновляет словарь на месте.

\`\`\`python
tags = {"python"}
alias = tags
tags |= {"oop"}         # set.__ior__ — изменение на месте
print(alias)            # {'python', 'oop'} (порядок элементов множества может отличаться)

conf = {"debug": False}
conf |= {"debug": True, "port": 8080}
print(conf)             # {'debug': True, 'port': 8080}
\`\`\`

Сделаем класс флагов доступа, где права хранятся битами одного числа:

\`\`\`python
class Flags:
    NAMES = ["read", "write", "exec"]

    def __init__(self, mask=0):
        self.mask = mask

    def _m(self, other):
        return other.mask if isinstance(other, Flags) else other

    def __ior__(self, other):      # добавить права
        self.mask |= self._m(other)
        return self

    def __iand__(self, other):     # оставить только общие
        self.mask &= self._m(other)
        return self

    def __ixor__(self, other):     # переключить права
        self.mask ^= self._m(other)
        return self

    def __repr__(self):
        on = [n for i, n in enumerate(Flags.NAMES) if self.mask >> i & 1]
        return "Flags(" + ", ".join(on) + ")"

f = Flags()
f |= 0b011
print(f)        # Flags(read, write)
f ^= 0b110
print(f)        # Flags(read, exec)
f &= 0b001
print(f)        # Flags(read)
\`\`\`

## Подводные камни составного присваивания
### Кортеж со списком внутри
Известная головоломка: элемент кортежа — список, и мы пишем \`t[0] += [1]\`. Python выполняет это в два шага: сначала \`t[0].__iadd__([1])\` (список успешно меняется), затем присваивание \`t[0] = результат\` — и тут кортеж выбрасывает \`TypeError\`. В итоге и ошибка, и изменённый список:

\`\`\`python
t = ([0],)
try:
    t[0] += [1]
except TypeError as e:
    print("Ошибка:", e)   # Ошибка: 'tuple' object does not support item assignment
print(t)                  # ([0, 1],)
\`\`\`

### Аргумент функции по умолчанию и общие ссылки
Если функция получила список и делает \`items += [...]\`, она меняет **список вызывающего кода**, а \`items = items + [...]\` — нет. Помните об этом, когда пишете \`__iadd__\` для своих контейнеров: это осознанное решение «изменяемый объект меняется для всех владельцев ссылки».

### Когда определять in-place методы
- Класс **изменяемый** (контейнер, накопитель, буфер) — определяйте \`__iadd__\` и подобные, меняйте \`self\` и возвращайте \`self\`.
- Класс **неизменяемый** (значение: деньги, дата, точка) — не определяйте их; \`+=\` откатится к \`__add__\` и создаст новый объект.
- Для неподдерживаемого типа операнда возвращайте \`NotImplemented\`, а не \`None\`.

> Короткое правило: in-place метод = изменить self + вернуть self.

## Итоговая таблица соответствий
- \`x %= y\` → \`__imod__\`, отражённый \`y.__rmod__\` используется для \`a % x\`
- \`divmod(a, x)\` → \`x.__rdivmod__(a)\`, если у \`a\` нет подходящего \`__divmod__\`
- \`a ** x\` → \`x.__rpow__(a)\`
- \`x += y\` → \`__iadd__\`, \`x -= y\` → \`__isub__\`, \`x *= y\` → \`__imul__\`, \`x @= y\` → \`__imatmul__\`
- \`x /= y\` → \`__itruediv__\`, \`x //= y\` → \`__ifloordiv__\`, \`x **= y\` → \`__ipow__\`
- \`x &= y\` → \`__iand__\`, \`x |= y\` → \`__ior__\`, \`x ^= y\` → \`__ixor__\`

Во всех in-place случаях при отсутствии метода Python использует обычный оператор и присваивает новый объект. В следующей части мы закончим in-place операторы сдвигами и перейдём к протоколам контейнеров и доступа к атрибутам.`,
    tasks: [
      {
        q: "Создайте класс «Mod(n)» с методом «__rmod__», чтобы выражение «число % Mod(n)» возвращало остаток от деления числа на n. Для операнда, который не является целым числом, возвращайте «NotImplemented».\n\nВвод: первая строка — n, вторая — целые числа через пробел. Для каждого числа a напечатайте строку «a % n = <результат>», вычисляя результат именно как «a % Mod(n)».",
        lang: "python",
        solution: "class Mod:\n    def __init__(self, n):\n        self.n = n\n\n    def __rmod__(self, other):\n        if not isinstance(other, int):\n            return NotImplemented\n        return other % self.n\n\n\nn = int(input())\nm = Mod(n)\nfor a in map(int, input().split()):\n    print(f\"{a} % {n} = {a % m}\")",
        method: "У «int» нет способа поделить себя на объект «Mod», поэтому «int.__mod__» возвращает «NotImplemented», и Python вызывает «m.__rmod__(a)». Объект стоит справа, значит считаем «other % self.n», а не наоборот. Остаток в Python имеет знак делителя: «-3 % 5» равно 2.",
        tests: [
        { input: "5\n17 -3 10", expected: "17 % 5 = 2\n-3 % 5 = 2\n10 % 5 = 0" },
        { input: "3\n0 1 2 3 4", expected: "0 % 3 = 0\n1 % 3 = 1\n2 % 3 = 2\n3 % 3 = 0\n4 % 3 = 1" },
        { input: "7\n100 -100 7 -1", expected: "100 % 7 = 2\n-100 % 7 = 5\n7 % 7 = 0\n-1 % 7 = 6" }
      ]
      },
      {
        q: "Создайте класс «Box(size)» — вместимость коробки — с методом «__rdivmod__»: «divmod(количество, Box(size))» должен возвращать пару (число полных коробок, остаток предметов).\n\nВвод: первая строка — вместимость коробки, вторая — количества предметов через пробел. Для каждого количества напечатайте «<количество>: коробок <q>, осталось <r>», вычисляя q и r через «divmod(количество, box)».",
        lang: "python",
        solution: "class Box:\n    def __init__(self, size):\n        self.size = size\n\n    def __rdivmod__(self, other):\n        if not isinstance(other, int):\n            return NotImplemented\n        return other // self.size, other % self.size\n\n\nbox = Box(int(input()))\nfor total in map(int, input().split()):\n    q, r = divmod(total, box)\n    print(f\"{total}: коробок {q}, осталось {r}\")",
        method: "Функция «divmod(a, b)» сначала пробует «a.__divmod__(b)»; для int и чужого объекта получается «NotImplemented», и вызывается «b.__rdivmod__(a)». Метод возвращает кортеж из двух значений, который удобно сразу распаковать в q и r.",
        tests: [
        { input: "12\n30 12 5", expected: "30: коробок 2, осталось 6\n12: коробок 1, осталось 0\n5: коробок 0, осталось 5" },
        { input: "1\n0 7", expected: "0: коробок 0, осталось 0\n7: коробок 7, осталось 0" },
        { input: "6\n100 6 11 0", expected: "100: коробок 16, осталось 4\n6: коробок 1, осталось 0\n11: коробок 1, осталось 5\n0: коробок 0, осталось 0" }
      ]
      },
      {
        q: "Создайте класс «Exp(k)» (показатель степени) с методом «__rpow__», чтобы «основание ** Exp(k)» возвращало основание в степени k. Для нечисловых оснований возвращайте «NotImplemented».\n\nВвод: первая строка — целое k ≥ 0, вторая — целые основания через пробел. Напечатайте результаты «основание ** Exp(k)» через пробел.",
        lang: "python",
        solution: "class Exp:\n    def __init__(self, k):\n        self.k = k\n\n    def __rpow__(self, base):\n        if not isinstance(base, (int, float)):\n            return NotImplemented\n        return base ** self.k\n\n\ne = Exp(int(input()))\nprint(*[b ** e for b in map(int, input().split())])",
        method: "В выражении «b ** e» левый операнд — int, он не умеет возводить в степень объект «Exp» и возвращает «NotImplemented». Тогда вызывается «e.__rpow__(b)», где основание пришло в параметре: считаем «base ** self.k».",
        tests: [
        { input: "10\n2 3", expected: "1024 59049" },
        { input: "0\n5 -7 0", expected: "1 1 1" },
        { input: "3\n-2 4 10 1", expected: "-8 64 1000 1" }
      ]
      },
      {
        q: "Создайте изменяемый класс «Cart» (корзина) со списком «items» и методом «__iadd__»: «cart += 'товар'» добавляет строку в корзину и возвращает тот же объект. Если операнд — не строка, верните «NotImplemented».\n\nВвод: несколько строк, каждая — название товара. Добавьте все товары оператором «+=». Сохраните перед этим ссылку «alias = cart» и в конце напечатайте:\n- «Товаров: <количество>»;\n- товары через запятую с пробелом (во вводе всегда есть хотя бы один товар);\n- «Тот же объект: True/False» — результат «alias is cart».",
        lang: "python",
        solution: "import sys\n\n\nclass Cart:\n    def __init__(self):\n        self.items = []\n\n    def __iadd__(self, item):\n        if not isinstance(item, str):\n            return NotImplemented\n        self.items.append(item)\n        return self\n\n\ncart = Cart()\nalias = cart\nfor line in sys.stdin.read().splitlines():\n    if line.strip():\n        cart += line.strip()\nprint(f\"Товаров: {len(cart.items)}\")\nprint(\", \".join(cart.items))\nprint(f\"Тот же объект: {alias is cart}\")",
        method: "«cart += x» вызывает «cart.__iadd__(x)» и присваивает результат обратно в «cart». Метод меняет список на месте и возвращает «self», поэтому переменная продолжает указывать на тот же объект — «alias is cart» даёт True. Без «return self» переменная стала бы равна None.",
        tests: [
        { input: "хлеб\nмолоко", expected: "Товаров: 2\nхлеб, молоко\nТот же объект: True" },
        { input: "сыр", expected: "Товаров: 1\nсыр\nТот же объект: True" },
        { input: "яблоки\nгруши\nсливы\nчай", expected: "Товаров: 4\nяблоки, груши, сливы, чай\nТот же объект: True" }
      ]
      },
      {
        q: "Создайте класс «Stock(qty)» со складским остатком и методом «__isub__»: «stock -= n» уменьшает остаток на n и возвращает объект. Если n больше остатка, метод выбрасывает «ValueError» с текстом «Недостаточно товара», и остаток не меняется.\n\nВвод: первая строка — начальный остаток, вторая — списания через пробел. Для каждого списания выполните «stock -= n» и напечатайте «-n: осталось <остаток>» либо «-n: Недостаточно товара (осталось <остаток>)».",
        lang: "python",
        solution: "class Stock:\n    def __init__(self, qty):\n        self.qty = qty\n\n    def __isub__(self, n):\n        if n > self.qty:\n            raise ValueError(\"Недостаточно товара\")\n        self.qty -= n\n        return self\n\n\nstock = Stock(int(input()))\nfor n in map(int, input().split()):\n    try:\n        stock -= n\n        print(f\"-{n}: осталось {stock.qty}\")\n    except ValueError as e:\n        print(f\"-{n}: {e} (осталось {stock.qty})\")",
        method: "Проверку делаем до изменения состояния: если выбросить исключение, «-=» не выполнит присваивание, и переменная «stock» останется прежним объектом с прежним остатком. При успехе меняем «self.qty» и возвращаем «self».",
        tests: [
        { input: "10\n3 4 5 3", expected: "-3: осталось 7\n-4: осталось 3\n-5: Недостаточно товара (осталось 3)\n-3: осталось 0" },
        { input: "5\n5 1", expected: "-5: осталось 0\n-1: Недостаточно товара (осталось 0)" },
        { input: "100\n150 50 49 2 1", expected: "-150: Недостаточно товара (осталось 100)\n-50: осталось 50\n-49: осталось 1\n-2: Недостаточно товара (осталось 1)\n-1: осталось 0" }
      ]
      },
      {
        q: "Создайте изменяемый класс «Num(value)» с методами «__imul__», «__ifloordiv__», «__imod__» и «__ipow__», которые меняют «self.value» и возвращают «self».\n\nВвод: первая строка — начальное целое значение, далее строки-команды вида «*= 3», «//= 2», «%= 7», «**= 2». Выполните каждую команду соответствующим оператором над объектом и после каждой напечатайте текущее значение.",
        lang: "python",
        solution: "import sys\n\n\nclass Num:\n    def __init__(self, value):\n        self.value = value\n\n    def __imul__(self, k):\n        self.value *= k\n        return self\n\n    def __ifloordiv__(self, k):\n        self.value //= k\n        return self\n\n    def __imod__(self, k):\n        self.value %= k\n        return self\n\n    def __ipow__(self, k):\n        self.value **= k\n        return self\n\n\nlines = sys.stdin.read().splitlines()\nx = Num(int(lines[0]))\nfor line in lines[1:]:\n    if not line.strip():\n        continue\n    op, arg = line.split()\n    k = int(arg)\n    if op == \"*=\":\n        x *= k\n    elif op == \"//=\":\n        x //= k\n    elif op == \"%=\":\n        x %= k\n    elif op == \"**=\":\n        x **= k\n    print(x.value)",
        method: "Каждый составной оператор связан со своим методом: «*=» → «__imul__», «//=» → «__ifloordiv__», «%=» → «__imod__», «**=» → «__ipow__». Внутри методов операции над «self.value» — обычные операции над int. Все методы возвращают «self», иначе после первой команды «x» превратился бы в None.",
        tests: [
        { input: "5\n*= 3\n//= 2\n%= 4\n**= 3", expected: "15\n7\n3\n27" },
        { input: "2\n**= 10\n%= 1000\n//= 3", expected: "1024\n24\n8" },
        { input: "-7\n*= -1\n%= 5\n**= 0\n*= 9", expected: "7\n2\n1\n9" }
      ]
      },
      {
        q: "Числа Фибоначчи через матрицы. Создайте класс «M2(a, b, c, d)» — матрица 2×2 [[a, b], [c, d]] — с методом «__imatmul__»: «m @= other» заменяет содержимое m произведением m · other и возвращает m.\n\nИзвестно, что [[1, 1], [1, 0]] в степени n равна [[F(n+1), F(n)], [F(n), F(n-1)]]. Ввод: целое n ≥ 1. Начните с m = M2(1, 1, 1, 0) и выполните «m @= M2(1, 1, 1, 0)» n - 1 раз. Напечатайте F(n) (элемент b) и затем строку «[a, b, c, d]» итоговой матрицы через запятую с пробелом.",
        lang: "python",
        solution: "class M2:\n    def __init__(self, a, b, c, d):\n        self.v = [a, b, c, d]\n\n    def __imatmul__(self, o):\n        a, b, c, d = self.v\n        e, f, g, h = o.v\n        self.v = [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h]\n        return self\n\n\nn = int(input())\nm = M2(1, 1, 1, 0)\nfor _ in range(n - 1):\n    m @= M2(1, 1, 1, 0)\nprint(m.v[1])\nprint(\"[\" + \", \".join(map(str, m.v)) + \"]\")",
        method: "Оператор «@=» вызывает «__imatmul__». Сначала распаковываем старые значения в локальные переменные — иначе при поэлементном изменении следующая формула использовала бы уже новые числа. Новое содержимое записываем в «self.v» целиком и возвращаем «self». Числа Python не переполняются, поэтому F(90) считается точно.",
        tests: [
        { input: "10", expected: "55\n[89, 55, 55, 34]" },
        { input: "1", expected: "1\n[1, 1, 1, 0]" },
        { input: "90", expected: "2880067194370816120\n[4660046610375530309, 2880067194370816120, 2880067194370816120, 1779979416004714189]" }
      ]
      },
      {
        q: "Нормализация. Создайте класс «Scores» со списком чисел и методами «__isub__» (вычесть число из каждого элемента) и «__itruediv__» (разделить каждый элемент на число). Оба возвращают «self».\n\nВвод: дробные числа через пробел (среди них есть хотя бы два различных). Выполните «s -= минимум», затем «s /= (максимум - минимум)» и напечатайте элементы с двумя знаками после запятой через пробел.",
        lang: "python",
        solution: "class Scores:\n    def __init__(self, values):\n        self.values = list(values)\n\n    def __isub__(self, k):\n        self.values = [v - k for v in self.values]\n        return self\n\n    def __itruediv__(self, k):\n        self.values = [v / k for v in self.values]\n        return self\n\n\nnums = list(map(float, input().split()))\nlo, hi = min(nums), max(nums)\ns = Scores(nums)\ns -= lo\ns /= hi - lo\nprint(\" \".join(f\"{v:.2f}\" for v in s.values))",
        method: "Это min-max нормализация: после вычитания минимума наименьший элемент становится 0, после деления на размах наибольший — 1. «-=» вызывает «__isub__», «/=» — «__itruediv__». Минимум и максимум вычисляем заранее, до изменения данных.",
        tests: [
        { input: "10 20 15", expected: "0.00 1.00 0.50" },
        { input: "0 4 1 3", expected: "0.00 1.00 0.25 0.75" },
        { input: "-5 5 0 2.5", expected: "0.00 1.00 0.50 0.75" }
      ]
      },
      {
        q: "Флаги доступа. Создайте класс «Flags» (права read, write, exec — биты 1, 2, 4 одного числа «mask») с методами «__ior__» (добавить права), «__iand__» (оставить только указанные) и «__ixor__» (переключить права). Аргумент — другой объект «Flags». Методы меняют «mask» и возвращают «self». Метод «__repr__» уже есть в заготовке.\n\nВвод: строки-команды «| имена», «& имена» или «^ имена» (имена прав через пробел). Начальные права пусты. После каждой команды напечатайте объект.",
        lang: "python",
        starter: "class Flags:\n    NAMES = [\"read\", \"write\", \"exec\"]\n\n    def __init__(self, mask=0):\n        self.mask = mask\n\n    @classmethod\n    def of(cls, names):\n        mask = 0\n        for n in names:\n            mask |= 1 << cls.NAMES.index(n)\n        return cls(mask)\n\n    def __repr__(self):\n        on = [n for i, n in enumerate(Flags.NAMES) if self.mask >> i & 1]\n        return \"Flags(\" + \", \".join(on) + \")\"\n",
        solution: "import sys\n\n\nclass Flags:\n    NAMES = [\"read\", \"write\", \"exec\"]\n\n    def __init__(self, mask=0):\n        self.mask = mask\n\n    @classmethod\n    def of(cls, names):\n        mask = 0\n        for n in names:\n            mask |= 1 << cls.NAMES.index(n)\n        return cls(mask)\n\n    def __repr__(self):\n        on = [n for i, n in enumerate(Flags.NAMES) if self.mask >> i & 1]\n        return \"Flags(\" + \", \".join(on) + \")\"\n\n    def __ior__(self, other):\n        if not isinstance(other, Flags):\n            return NotImplemented\n        self.mask |= other.mask\n        return self\n\n    def __iand__(self, other):\n        if not isinstance(other, Flags):\n            return NotImplemented\n        self.mask &= other.mask\n        return self\n\n    def __ixor__(self, other):\n        if not isinstance(other, Flags):\n            return NotImplemented\n        self.mask ^= other.mask\n        return self\n\n\nf = Flags()\nfor line in sys.stdin.read().splitlines():\n    parts = line.split()\n    if not parts:\n        continue\n    other = Flags.of(parts[1:])\n    if parts[0] == \"|\":\n        f |= other\n    elif parts[0] == \"&\":\n        f &= other\n    else:\n        f ^= other\n    print(f)",
        method: "Права — отдельные биты, поэтому «|=» объединяет множества прав, «&=» оставляет пересечение, «^=» переключает (включённое выключает, выключенное включает). Каждый метод меняет «self.mask» на месте и возвращает «self», а для неподходящих операндов — «NotImplemented».",
        tests: [
        { input: "| read write\n^ write exec\n& read", expected: "Flags(read, write)\nFlags(read, exec)\nFlags(read)" },
        { input: "| exec\n| exec\n^ exec", expected: "Flags(exec)\nFlags(exec)\nFlags()" },
        { input: "| read write exec\n& write\n^ read write\n& exec", expected: "Flags(read, write, exec)\nFlags(write)\nFlags(read)\nFlags()" }
      ]
      },
      {
        q: "Многочлены. Создайте изменяемый класс «Poly» — коэффициенты многочлена от младшей степени к старшей (список «c») — с методами «__iadd__», «__isub__» и «__imul__» (умножение многочленов). Все методы меняют «self.c» на месте (через срезовое присваивание «self.c[:] = ...», чтобы список остался тем же) и возвращают «self». После каждой операции удаляйте старшие нулевые коэффициенты (но оставляйте хотя бы один элемент).\n\nВвод: две строки — коэффициенты p и q (целые, от младшей степени). Выполните по очереди «p += q», «p *= q», «p -= q», печатая после каждой операции список «p.c». В конце напечатайте «Тот же список: True/False» — совпадает ли «p.c» с объектом списка, сохранённым до операций.",
        lang: "python",
        solution: "class Poly:\n    def __init__(self, coeffs):\n        self.c = list(coeffs)\n        self._trim()\n\n    def _trim(self):\n        while len(self.c) > 1 and self.c[-1] == 0:\n            self.c.pop()\n\n    def __iadd__(self, other):\n        n = max(len(self.c), len(other.c))\n        a = self.c + [0] * (n - len(self.c))\n        b = other.c + [0] * (n - len(other.c))\n        self.c[:] = [x + y for x, y in zip(a, b)]\n        self._trim()\n        return self\n\n    def __isub__(self, other):\n        n = max(len(self.c), len(other.c))\n        a = self.c + [0] * (n - len(self.c))\n        b = other.c + [0] * (n - len(other.c))\n        self.c[:] = [x - y for x, y in zip(a, b)]\n        self._trim()\n        return self\n\n    def __imul__(self, other):\n        res = [0] * (len(self.c) + len(other.c) - 1)\n        for i, x in enumerate(self.c):\n            for j, y in enumerate(other.c):\n                res[i + j] += x * y\n        self.c[:] = res\n        self._trim()\n        return self\n\n\np = Poly(map(int, input().split()))\nq = Poly(map(int, input().split()))\nbefore = p.c\np += q\nprint(p.c)\np *= q\nprint(p.c)\np -= q\nprint(p.c)\nprint(f\"Тот же список: {p.c is before}\")",
        method: "Срезовое присваивание «self.c[:] = новый_список» заменяет содержимое существующего списка, не создавая новый объект, — это и есть изменение «на месте». При сложении и вычитании короткий многочлен дополняем нулями. Произведение: коэффициент при степени i + j получает вклад x * y. Старшие нули убираем, чтобы, например, (x + 1) - x давало [1], а не [1, 0].",
        tests: [
        { input: "1 1\n1 1", expected: "[2, 2]\n[2, 4, 2]\n[1, 3, 2]\nТот же список: True" },
        { input: "1 2 3\n0 0 -3", expected: "[1, 2]\n[0, 0, -3, -6]\n[0, 0, 0, -6]\nТот же список: True" },
        { input: "5\n-5", expected: "[0]\n[0]\n[5]\nТот же список: True" }
      ]
      }
    ],
    quiz: [
      { q: "Когда Python вызовет «m.__rmod__(17)» при вычислении «17 % m»?", o: ["Всегда, до вызова «int.__mod__»", "Только если у m нет метода «__mod__»", "Когда «int.__mod__(17, m)» вернул NotImplemented", "Никогда: для % отражённого метода нет"], a: 2, e: "Сначала пробуется метод левого операнда; отражённый метод правого вызывается, если левый вернул NotImplemented (или метода нет)." },
      { q: "Что должно вычисляться внутри «__rmod__(self, other)»?", o: ["other % self (объект стоит справа)", "self % other", "self // other", "abs(other - self)"], a: 0, e: "В отражённом методе self — правый операнд, поэтому порядок: other % self." },
      { q: "Какой метод вызовет «divmod(10, box)», если у int не получилось?", o: ["box.__divmod__(10)", "box.__rfloordiv__(10)", "box.__rmod__(10)", "box.__rdivmod__(10)"], a: 3, e: "divmod откатывается к «__rdivmod__» правого операнда." },
      { q: "Что произойдёт при «x += y», если у класса x нет «__iadd__»?", o: ["TypeError", "Python выполнит «x = x + y» через «__add__»", "Ничего, x не изменится", "Вызовется «__radd__» у x"], a: 1, e: "Без in-place метода составное присваивание откатывается к обычному оператору и присваивает новый объект." },
      { q: "Что обычно должен вернуть «__iadd__» изменяемого объекта?", o: ["None", "self", "True", "Новую копию объекта"], a: 1, e: "Результат in-place метода присваивается переменной; вернув self, мы сохраняем ссылку на тот же объект." },
      { q: "Какой метод вызывается для «m @= other»?", o: ["__rmatmul__", "__imul__", "__matmul__ всегда", "__imatmul__"], a: 3, e: "Оператор @= связан с «__imatmul__»." },
      { q: "Чему равна переменная после «x /= 2», если «__itruediv__» забыл написать return?", o: ["None", "Объекту x", "2", "Будет TypeError при вызове"], a: 0, e: "Функция без return возвращает None, и это значение присваивается x." },
      { q: "Какие методы соответствуют операторам «&=», «|=», «^=»?", o: ["__and__, __or__, __xor__", "__rand__, __ror__, __rxor__", "__iand__, __ior__, __ixor__", "__iadd__, __ior__, __invert__"], a: 2, e: "In-place версии битовых операторов имеют префикс i." },
      { q: "Почему «t[0] += [1]» для кортежа «t = ([0],)» и меняет список, и выбрасывает TypeError?", o: ["Списки нельзя складывать", "Python сначала проверяет кортеж и ничего не меняет", "Кортеж копируется", "Сначала «list.__iadd__» меняет список, затем присваивание t[0] = ... падает на кортеже"], a: 3, e: "+= выполняется в два шага: in-place изменение объекта и присваивание результата по индексу кортежа." },
      { q: "Для какого класса НЕ стоит определять «__iadd__», меняющий self?", o: ["Для неизменяемого значения, например денежной суммы", "Для накопителя логов", "Для изменяемой корзины покупок", "Для буфера байтов"], a: 0, e: "Неизменяемые значения должны создавать новые объекты; без __iadd__ оператор += откатится к __add__." }
    ]
  },
  {
    id: "oop-60-5",
    body: `## О чём этот урок
Этот урок соединяет три темы. Сначала мы закончим in-place операторы сдвигами \`<<=\` и \`>>=\`. Затем научимся делать собственные **контейнеры**: объекты, у которых есть длина, индексация, перебор в цикле \`for\` и проверка \`in\`. И наконец заглянем в механизм **доступа к атрибутам**: методы \`__getattr__\`, \`__getattribute__\`, \`__setattr__\` и \`__delattr__\` позволяют перехватить чтение, запись и удаление любого атрибута.

Все эти методы объединяет одна идея: встроенные конструкции языка (\`len(x)\`, \`x[i]\`, \`for v in x\`, \`x.name = 1\`) — это просто вызовы специальных методов. Реализовав их, вы делаете свой класс таким же «родным», как \`list\` или \`dict\`.

## Сдвиги на месте: __ilshift__() и __irshift__()
Вы уже знаете \`__lshift__\` и \`__rshift__\` (операторы \`<<\` и \`>>\`) и общее правило in-place методов из прошлого урока: изменить \`self\` и вернуть \`self\`. Операторы \`x <<= n\` и \`x >>= n\` вызывают \`__ilshift__\` и \`__irshift__\`. Если их нет, Python откатывается к \`x = x << n\`.

Для целых чисел сдвиг влево на \`n\` бит — это умножение на \`2**n\`, вправо — целочисленное деление на \`2**n\`:

\`\`\`python
x = 5
x <<= 3
print(x)    # 40  (5 * 8)
x >>= 2
print(x)    # 10  (40 // 4)
\`\`\`

В своих классах операторы сдвига часто используют «образно», например как «втолкнуть» данные в поток. Сделаем регистр сдвига фиксированной ширины:

\`\`\`python
class Register:
    def __init__(self, bits, width=8):
        self.width = width
        self.bits = bits & ((1 << width) - 1)

    def __ilshift__(self, n):
        self.bits = (self.bits << n) & ((1 << self.width) - 1)  # лишние биты отбрасываем
        return self

    def __irshift__(self, n):
        self.bits >>= n
        return self

    def __repr__(self):
        return format(self.bits, f"0{self.width}b")

r = Register(0b00010110)
r <<= 3
print(r)     # 10110000
r >>= 5
print(r)     # 00000101
\`\`\`

Как и у других in-place методов, забытый \`return self\` превратит переменную в \`None\`.

## Протокол контейнера
Чтобы объект вёл себя как коллекция, Python ожидает от него набор методов. Ни от какого базового класса наследоваться не нужно — достаточно реализовать методы (это и есть duck typing).

### __len__() — длина
\`len(obj)\` вызывает \`obj.__len__()\`. Метод должен вернуть **неотрицательное целое** число, иначе будет \`TypeError\` или \`ValueError\`. Кроме того, \`__len__\` используется для проверки истинности: если у класса нет \`__bool__\`, объект с длиной 0 считается ложным.

\`\`\`python
class Playlist:
    def __init__(self, songs):
        self.songs = list(songs)

    def __len__(self):
        return len(self.songs)

p = Playlist(["A", "B"])
print(len(p))              # 2
print(bool(Playlist([])))  # False -> пустой контейнер ложен
if p:
    print("есть песни")    # есть песни
\`\`\`

### __getitem__() — чтение по индексу или ключу
\`obj[key]\` вызывает \`obj.__getitem__(key)\`. Ключом может быть что угодно: число, строка, кортеж или объект \`slice\` (для записи \`obj[1:3]\`). Договорённости такие: при неверном индексе нужно выбрасывать \`IndexError\`, при отсутствующем ключе — \`KeyError\`.

\`\`\`python
class Playlist:
    def __init__(self, songs):
        self.songs = list(songs)

    def __getitem__(self, index):
        if isinstance(index, slice):
            return Playlist(self.songs[index])   # срез -> новый плейлист
        return self.songs[index]                 # IndexError выбросит сам список

    def __repr__(self):
        return f"Playlist({self.songs})"

p = Playlist(["A", "B", "C", "D"])
print(p[0], p[-1])   # A D
print(p[1:3])        # Playlist(['B', 'C'])
\`\`\`

Интересный факт: если у класса есть только \`__getitem__\` с целыми индексами от 0, Python уже умеет перебирать объект в \`for\` — он вызывает \`obj[0]\`, \`obj[1]\`, … пока не получит \`IndexError\`. Это старый протокол последовательности; новый код обычно реализует \`__iter__\`.

### __setitem__() — запись
\`obj[key] = value\` вызывает \`obj.__setitem__(key, value)\`. Метод ничего не возвращает. Удобно встроить проверку значений:

\`\`\`python
class Grades:
    def __init__(self):
        self._data = {}

    def __setitem__(self, name, grade):
        if not 1 <= grade <= 5:
            raise ValueError("Оценка от 1 до 5")
        self._data[name] = grade

    def __getitem__(self, name):
        return self._data[name]

g = Grades()
g["Аня"] = 5
print(g["Аня"])    # 5
try:
    g["Боря"] = 7
except ValueError as e:
    print(e)       # Оценка от 1 до 5
\`\`\`

### __delitem__() — удаление
\`del obj[key]\` вызывает \`obj.__delitem__(key)\`:

\`\`\`python
class Grades:
    def __init__(self):
        self._data = {"Аня": 5, "Боря": 4}

    def __delitem__(self, name):
        del self._data[name]

    def __len__(self):
        return len(self._data)

g = Grades()
del g["Боря"]
print(len(g))   # 1
\`\`\`

### Типичные ошибки
- \`__len__\` возвращает число с плавающей точкой или отрицательное — \`len()\` упадёт.
- \`__getitem__\` возвращает \`None\` для отсутствующего ключа вместо исключения: в итоге ошибки маскируются, а \`for\` по старому протоколу зацикливается.
- Забыли обработать \`slice\`: \`obj[1:3]\` передаст в метод объект \`slice(1, 3, None)\`, а не число.

## Протокол итерации: __iter__() и __next__()
Цикл \`for x in obj\` работает так:

- вызывает \`iter(obj)\`, то есть \`obj.__iter__()\`, и получает **итератор**;
- многократно вызывает \`next(it)\`, то есть \`it.__next__()\`;
- когда \`__next__\` выбрасывает \`StopIteration\`, цикл заканчивается.

**Итерируемый объект** (iterable) — тот, у кого есть \`__iter__\`. **Итератор** — тот, у кого есть \`__next__\` и \`__iter__\`, возвращающий \`self\`.

\`\`\`python
class Countdown:
    """Итератор: 3, 2, 1."""
    def __init__(self, start):
        self.current = start

    def __iter__(self):
        return self

    def __next__(self):
        if self.current <= 0:
            raise StopIteration
        value = self.current
        self.current -= 1
        return value

for n in Countdown(3):
    print(n, end=" ")    # 3 2 1
print()
\`\`\`

### Итератор одноразовый
Итератор хранит позицию. Пройдя его до конца, второй раз перебрать нельзя:

\`\`\`python
c = Countdown(2)
print(list(c))   # [2, 1]
print(list(c))   # []  -> итератор исчерпан
\`\`\`

Поэтому коллекции (список, ваш \`Playlist\`) делают **отдельно**: \`__iter__\` коллекции каждый раз возвращает новый итератор. Проще всего написать \`__iter__\` как **генератор** с \`yield\` — Python сам создаст объект-итератор с правильными \`__next__\` и \`StopIteration\`:

\`\`\`python
class Playlist:
    def __init__(self, songs):
        self.songs = list(songs)

    def __iter__(self):
        for song in self.songs:
            yield song

p = Playlist(["A", "B"])
print(list(p), list(p))   # ['A', 'B'] ['A', 'B'] -> каждый раз новый итератор
\`\`\`

Ещё короче: \`return iter(self.songs)\` — отдать итератор внутреннего списка.

## __contains__() — оператор in
\`x in obj\` вызывает \`obj.__contains__(x)\`, метод должен вернуть \`True\` или \`False\`. Если \`__contains__\` нет, Python перебирает объект через \`__iter__\` (или \`__getitem__\`) и сравнивает элементы по \`==\`. Собственный \`__contains__\` нужен, когда проверку можно сделать быстрее или по особым правилам:

\`\`\`python
class Range2:
    """Числа от lo до hi включительно, без хранения списка."""
    def __init__(self, lo, hi):
        self.lo, self.hi = lo, hi

    def __contains__(self, x):
        return self.lo <= x <= self.hi    # O(1), без перебора

r = Range2(1, 1_000_000)
print(500 in r)       # True
print(0 not in r)     # True -> not in тоже использует __contains__
\`\`\`

Можно сделать проверку без учёта регистра:

\`\`\`python
class Tags:
    def __init__(self, *tags):
        self.tags = {t.lower() for t in tags}
    def __contains__(self, tag):
        return tag.lower() in self.tags

print("Python" in Tags("python", "oop"))   # True
\`\`\`

## __reversed__() — обратный порядок
\`reversed(obj)\` вызывает \`obj.__reversed__()\`, который должен вернуть итератор. Если метода нет, но есть \`__len__\` и \`__getitem__\`, \`reversed()\` сам перебирает индексы с конца.

\`\`\`python
class Playlist:
    def __init__(self, songs):
        self.songs = list(songs)
    def __iter__(self):
        return iter(self.songs)
    def __reversed__(self):
        for i in range(len(self.songs) - 1, -1, -1):
            yield self.songs[i]

print(list(reversed(Playlist(["A", "B", "C"]))))   # ['C', 'B', 'A']
\`\`\`

## Доступ к атрибутам
Когда вы пишете \`obj.name\`, Python вызывает \`type(obj).__getattribute__(obj, "name")\`. Стандартная реализация из \`object\` ищет атрибут в словаре экземпляра \`obj.__dict__\`, затем в классе и его родителях (по MRO). Если ничего не нашлось — выбрасывает \`AttributeError\`, и только тогда вызывается \`__getattr__\`, если он определён.

### __getattr__() — запасной вариант для отсутствующих атрибутов
\`__getattr__(self, name)\` вызывается **только когда обычный поиск не нашёл атрибут**. Это безопасный и удобный крючок: существующие атрибуты работают как обычно.

\`\`\`python
class Config:
    def __init__(self, data):
        self.data = data          # обычный атрибут

    def __getattr__(self, name):
        try:
            return self.data[name]
        except KeyError:
            raise AttributeError(f"Нет настройки {name!r}") from None

c = Config({"host": "localhost", "port": 8080})
print(c.host, c.port)    # localhost 8080
print(c.data["port"])    # 8080 -> data найден обычным путём, __getattr__ не вызывался
print(getattr(c, "user", "guest"))   # guest -> getattr ловит AttributeError
\`\`\`

Важно выбрасывать именно \`AttributeError\`: на него опираются \`getattr(obj, name, default)\` и \`hasattr()\`. Если выбросить \`KeyError\`, \`hasattr\` сломается.

Ещё одно применение — **делегирование**: объект-обёртка передаёт все неизвестные обращения вложенному объекту.

\`\`\`python
class Logged:
    def __init__(self, target):
        self._target = target
    def __getattr__(self, name):
        print("обращение к", name)
        return getattr(self._target, name)

items = Logged([3, 1, 2])
items.sort()            # обращение к sort
print(items._target)    # [1, 2, 3]
\`\`\`

### __getattribute__() — перехват каждого чтения
\`__getattribute__\` вызывается при **любом** чтении атрибута, даже существующего. Это мощно и опасно: внутри метода нельзя писать \`self.x\`, иначе он вызовет сам себя бесконечно (\`RecursionError\`). Для доступа к настоящим атрибутам используйте \`super().__getattribute__(name)\` или \`object.__getattribute__(self, name)\`.

\`\`\`python
class Counted:
    def __init__(self):
        self.x = 1

    def __getattribute__(self, name):
        if not name.startswith("_"):
            print("чтение", name)
        return super().__getattribute__(name)   # не self.name!

obj = Counted()
print(obj.x)   # чтение x, затем 1
\`\`\`

Если определены оба метода, порядок такой: \`__getattribute__\` → при \`AttributeError\` → \`__getattr__\`. На практике \`__getattribute__\` нужен редко (прокси, отладка), в обычном коде хватает \`__getattr__\` или \`property\`.

### __setattr__() — перехват присваивания
\`obj.name = value\` вызывает \`obj.__setattr__(name, value)\` — **всегда**, в том числе внутри \`__init__\`. Чтобы реально сохранить значение, вызывайте \`super().__setattr__(name, value)\`; запись \`self.name = value\` внутри метода снова вызовет \`__setattr__\` и приведёт к бесконечной рекурсии.

\`\`\`python
class Point:
    def __init__(self, x, y):
        self.x = x          # тоже проходит через __setattr__
        self.y = y

    def __setattr__(self, name, value):
        if name not in ("x", "y"):
            raise AttributeError(f"Нельзя добавить атрибут {name!r}")
        if not isinstance(value, (int, float)):
            raise TypeError("Координата должна быть числом")
        super().__setattr__(name, value)

p = Point(1, 2)
p.x = 10
print(p.x, p.y)    # 10 2
try:
    p.z = 5
except AttributeError as e:
    print(e)       # Нельзя добавить атрибут 'z'
\`\`\`

С помощью \`__setattr__\` легко сделать «замороженный» объект: разрешить запись только пока объект создаётся, а затем выбрасывать исключение.

### __delattr__() — перехват удаления
\`del obj.name\` вызывает \`obj.__delattr__(name)\`. Например, запретим удалять обязательные поля:

\`\`\`python
class User:
    def __init__(self, login):
        self.login = login
        self.nick = login

    def __delattr__(self, name):
        if name == "login":
            raise AttributeError("login удалять нельзя")
        super().__delattr__(name)

u = User("ann")
del u.nick
print(hasattr(u, "nick"))   # False
try:
    del u.login
except AttributeError as e:
    print(e)                # login удалять нельзя
\`\`\`

## Итоги и практические советы
- \`<<=\` и \`>>=\` → \`__ilshift__\` / \`__irshift__\`: измените \`self\` и верните \`self\`.
- \`len()\` → \`__len__\` (целое ≥ 0, влияет на \`bool\`), \`obj[k]\` → \`__getitem__\`, \`obj[k] = v\` → \`__setitem__\`, \`del obj[k]\` → \`__delitem__\`.
- \`for\` → \`__iter__\` + \`__next__\` (\`StopIteration\` в конце); коллекция возвращает новый итератор, удобнее всего через \`yield\`.
- \`in\` → \`__contains__\` (иначе перебор), \`reversed()\` → \`__reversed__\`.
- \`__getattr__\` — для отсутствующих атрибутов, \`__getattribute__\` — для всех; \`__setattr__\`/\`__delattr__\` — для записи и удаления. Внутри них работайте через \`super()\`, чтобы избежать рекурсии, и выбрасывайте \`AttributeError\`.

> Начинайте с простого: property и \`__getattr__\` решают большинство задач; \`__getattribute__\` оставьте для особых случаев.`,
    tasks: [
      {
        q: "8-битный регистр. Создайте класс «Reg8(value)» с методами «__ilshift__» и «__irshift__»: «r <<= k» сдвигает значение влево на k бит и отбрасывает всё, что вышло за пределы 8 бит (маска 0xFF), «r >>= k» сдвигает вправо. Оба метода меняют «self.value» и возвращают «self».\n\nВвод: первая строка — начальное значение (0–255), далее строки-команды «<< k» или «>> k». После каждой команды напечатайте значение в виде 8 двоичных цифр и через пробел десятичное число, например «00010100 20».",
        lang: "python",
        solution: "import sys\n\n\nclass Reg8:\n    def __init__(self, value):\n        self.value = value & 0xFF\n\n    def __ilshift__(self, k):\n        self.value = (self.value << k) & 0xFF\n        return self\n\n    def __irshift__(self, k):\n        self.value >>= k\n        return self\n\n\nlines = sys.stdin.read().splitlines()\nr = Reg8(int(lines[0]))\nfor line in lines[1:]:\n    if not line.strip():\n        continue\n    op, k = line.split()\n    if op == \"<<\":\n        r <<= int(k)\n    else:\n        r >>= int(k)\n    print(f\"{r.value:08b} {r.value}\")",
        method: "«<<=» вызывает «__ilshift__», «>>=» — «__irshift__». Сдвиг влево у int Python не ограничен, поэтому лишние старшие биты отрезаем маской «& 0xFF» (8 единиц). Сдвиг вправо сам уменьшает число, маска не нужна. Формат «:08b» печатает двоичную запись, дополненную нулями до 8 знаков.",
        tests: [
        { input: "5\n<< 2\n>> 1", expected: "00010100 20\n00001010 10" },
        { input: "200\n<< 1\n<< 3\n>> 4", expected: "10010000 144\n10000000 128\n00001000 8" },
        { input: "1\n<< 7\n<< 1\n>> 3", expected: "10000000 128\n00000000 0\n00000000 0" }
      ]
      },
      {
        q: "Плейлист. Создайте класс «Playlist(songs)» с методами «__len__» и «__getitem__». «__getitem__» принимает целый индекс (отрицательные индексы работают как у списка) и при выходе за границы выбрасывает «IndexError».\n\nВвод: первая строка — названия песен через пробел, вторая — индексы через пробел. Напечатайте «Песен: <len(playlist)>», затем для каждого индекса — название песни или «<индекс>: нет такой песни».",
        lang: "python",
        solution: "class Playlist:\n    def __init__(self, songs):\n        self._songs = list(songs)\n\n    def __len__(self):\n        return len(self._songs)\n\n    def __getitem__(self, index):\n        if not -len(self) <= index < len(self):\n            raise IndexError(\"нет такой песни\")\n        return self._songs[index]\n\n\np = Playlist(input().split())\nprint(f\"Песен: {len(p)}\")\nfor i in map(int, input().split()):\n    try:\n        print(p[i])\n    except IndexError:\n        print(f\"{i}: нет такой песни\")",
        method: "«len(p)» вызывает «p.__len__()», выражение «p[i]» — «p.__getitem__(i)». Допустимые индексы — от -len до len - 1; за этими границами выбрасываем «IndexError», как это делают встроенные последовательности. Вызывающий код ловит исключение и печатает сообщение.",
        tests: [
        { input: "rock jazz pop\n0 -1 3", expected: "Песен: 3\nrock\npop\n3: нет такой песни" },
        { input: "solo\n0 -1 1 -2", expected: "Песен: 1\nsolo\nsolo\n1: нет такой песни\n-2: нет такой песни" },
        { input: "a b c d e\n4 -5 2 10 -6", expected: "Песен: 5\ne\na\nc\n10: нет такой песни\n-6: нет такой песни" }
      ]
      },
      {
        q: "Игровое поле. Создайте класс «Grid(rows, cols)», хранящий клетки в словаре, с методами «__getitem__» и «__setitem__», принимающими ключ-кортеж «(r, c)»: «grid[r, c]» возвращает символ клетки (по умолчанию «.»), «grid[r, c] = ch» записывает символ. Для координат вне поля оба метода выбрасывают «IndexError».\n\nВвод: первая строка — rows и cols, далее строки «r c символ». Запишите символы через «grid[r, c] = ...» (команды за пределами поля пропускайте, напечатав «пропуск r c»), затем напечатайте поле построчно, читая клетки через «grid[r, c]».",
        lang: "python",
        solution: "import sys\n\n\nclass Grid:\n    def __init__(self, rows, cols):\n        self.rows = rows\n        self.cols = cols\n        self._cells = {}\n\n    def _check(self, key):\n        r, c = key\n        if not (0 <= r < self.rows and 0 <= c < self.cols):\n            raise IndexError(f\"{r} {c}\")\n\n    def __getitem__(self, key):\n        self._check(key)\n        return self._cells.get(key, \".\")\n\n    def __setitem__(self, key, value):\n        self._check(key)\n        self._cells[key] = value\n\n\nlines = sys.stdin.read().splitlines()\nrows, cols = map(int, lines[0].split())\ng = Grid(rows, cols)\nfor line in lines[1:]:\n    if not line.strip():\n        continue\n    r, c, ch = line.split()\n    try:\n        g[int(r), int(c)] = ch\n    except IndexError:\n        print(f\"пропуск {r} {c}\")\nfor r in range(rows):\n    print(\"\".join(g[r, c] for c in range(cols)))",
        method: "Запись «g[r, c]» передаёт в «__getitem__» и «__setitem__» один ключ — кортеж «(r, c)», его удобно распаковать. Пустые клетки не храним: «dict.get(key, '.')» возвращает точку по умолчанию. Проверку границ выносим в отдельный метод, чтобы не дублировать её.",
        tests: [
        { input: "3 4\n0 0 X\n1 2 O\n2 3 X", expected: "X...\n..O.\n...X" },
        { input: "2 2\n5 5 X\n1 1 #\n-1 0 Z", expected: "пропуск 5 5\nпропуск -1 0\n..\n.#" },
        { input: "1 5\n0 4 >\n0 0 <\n0 2 *\n1 0 !", expected: "пропуск 1 0\n<.*.>" }
      ]
      },
      {
        q: "Склад. Создайте класс «Inventory» с методами «__setitem__», «__getitem__», «__delitem__» и «__len__». «inv[товар] = n» сохраняет количество, но при n < 0 выбрасывает «ValueError» («отрицательное количество»), а при n == 0 удаляет товар. «del inv[товар]» удаляет товар или выбрасывает «KeyError», если его нет. «inv[товар]» для отсутствующего товара возвращает 0.\n\nВвод: строки-команды «set товар n», «del товар», «get товар». Для «get» печатайте количество; при ошибке печатайте «ошибка: отрицательное количество» или «ошибка: нет товара <товар>». В конце напечатайте «Позиций: <len(inv)>».",
        lang: "python",
        solution: "import sys\n\n\nclass Inventory:\n    def __init__(self):\n        self._data = {}\n\n    def __setitem__(self, name, n):\n        if n < 0:\n            raise ValueError(\"отрицательное количество\")\n        if n == 0:\n            self._data.pop(name, None)\n        else:\n            self._data[name] = n\n\n    def __getitem__(self, name):\n        return self._data.get(name, 0)\n\n    def __delitem__(self, name):\n        if name not in self._data:\n            raise KeyError(name)\n        del self._data[name]\n\n    def __len__(self):\n        return len(self._data)\n\n\ninv = Inventory()\nfor line in sys.stdin.read().splitlines():\n    parts = line.split()\n    if not parts:\n        continue\n    cmd, name = parts[0], parts[1]\n    try:\n        if cmd == \"set\":\n            inv[name] = int(parts[2])\n        elif cmd == \"del\":\n            del inv[name]\n        else:\n            print(inv[name])\n    except ValueError as e:\n        print(f\"ошибка: {e}\")\n    except KeyError:\n        print(f\"ошибка: нет товара {name}\")\nprint(f\"Позиций: {len(inv)}\")",
        method: "Оператор «del inv[k]» вызывает «inv.__delitem__(k)». Для отсутствующего ключа по соглашению выбрасывается «KeyError», как у словаря. В «__setitem__» проверяем значение до записи, а нулевое количество превращаем в удаление, чтобы «__len__» считал только реальные позиции.",
        tests: [
        { input: "set apple 5\nset pear 3\nget apple\ndel pear\nget pear", expected: "5\n0\nПозиций: 1" },
        { input: "set milk -1\ndel milk\nset milk 2\nset milk 0\nget milk", expected: "ошибка: отрицательное количество\nошибка: нет товара milk\n0\nПозиций: 0" },
        { input: "set a 1\nset b 2\nset c 3\ndel b\ndel b\nset a 10\nget a", expected: "ошибка: нет товара b\n10\nПозиций: 2" }
      ]
      },
      {
        q: "Обратный отсчёт. Создайте класс-итератор «Countdown(start, step)» с методами «__iter__» (возвращает self) и «__next__»: он выдаёт start, start - step, start - 2·step, … пока значение больше нуля, а затем выбрасывает «StopIteration».\n\nВвод: start и step через пробел (step > 0). Напечатайте все значения через пробел, используя цикл for по объекту, а затем строку «Повторно: <list(тот же объект)>» — что даст повторный обход уже исчерпанного итератора.",
        lang: "python",
        solution: "class Countdown:\n    def __init__(self, start, step):\n        self.current = start\n        self.step = step\n\n    def __iter__(self):\n        return self\n\n    def __next__(self):\n        if self.current <= 0:\n            raise StopIteration\n        value = self.current\n        self.current -= self.step\n        return value\n\n\nstart, step = map(int, input().split())\nc = Countdown(start, step)\nprint(\" \".join(str(v) for v in c))\nprint(f\"Повторно: {list(c)}\")",
        method: "Цикл for вызывает «iter(c)», то есть «c.__iter__()», и затем «next()» до «StopIteration». Итератор хранит текущее состояние в самом объекте, поэтому второй обход сразу получает «StopIteration» и даёт пустой список — итератор одноразовый.",
        tests: [
        { input: "10 3", expected: "10 7 4 1\nПовторно: []" },
        { input: "5 1", expected: "5 4 3 2 1\nПовторно: []" },
        { input: "100 25", expected: "100 75 50 25\nПовторно: []" }
      ]
      },
      {
        q: "Многоразовая последовательность. Создайте класс «Evens(limit)» — чётные числа от 0 до limit включительно — с методом «__iter__», который возвращает НОВЫЙ объект отдельного класса-итератора «EvensIterator» (с методами «__iter__» и «__next__»). Тогда объект «Evens» можно обходить сколько угодно раз.\n\nВвод: целое limit ≥ 0. Напечатайте числа через пробел два раза (две строки), затем строку «Сумма: <sum(evens)>».",
        lang: "python",
        solution: "class EvensIterator:\n    def __init__(self, limit):\n        self.limit = limit\n        self.current = 0\n\n    def __iter__(self):\n        return self\n\n    def __next__(self):\n        if self.current > self.limit:\n            raise StopIteration\n        value = self.current\n        self.current += 2\n        return value\n\n\nclass Evens:\n    def __init__(self, limit):\n        self.limit = limit\n\n    def __iter__(self):\n        return EvensIterator(self.limit)\n\n\nev = Evens(int(input()))\nprint(*ev)\nprint(*ev)\nprint(f\"Сумма: {sum(ev)}\")",
        method: "Разделяем «итерируемое» (Evens) и «итератор» (EvensIterator). Каждый вызов «iter(ev)» создаёт свежий итератор со своим счётчиком, поэтому повторный обход начинается с нуля. Именно так устроены list, range и dict.",
        tests: [
        { input: "10", expected: "0 2 4 6 8 10\n0 2 4 6 8 10\nСумма: 30" },
        { input: "0", expected: "0\n0\nСумма: 0" },
        { input: "7", expected: "0 2 4 6\n0 2 4 6\nСумма: 12" }
      ]
      },
      {
        q: "Интервалы. Создайте класс «Interval(lo, hi)» — отрезок чисел [lo, hi] — с методом «__contains__»: «x in interval» истинно, если lo ≤ x ≤ hi. Если x — тоже «Interval», проверяйте, что он целиком лежит внутри.\n\nВвод: первая строка — lo и hi, далее строки: одно число или два числа (вложенный отрезок). Для каждой строки напечатайте «<строка>: да» или «<строка>: нет», вычисляя ответ через оператор «in».",
        lang: "python",
        solution: "import sys\n\n\nclass Interval:\n    def __init__(self, lo, hi):\n        self.lo = lo\n        self.hi = hi\n\n    def __contains__(self, item):\n        if isinstance(item, Interval):\n            return self.lo <= item.lo and item.hi <= self.hi\n        return self.lo <= item <= self.hi\n\n\nlines = sys.stdin.read().splitlines()\nlo, hi = map(float, lines[0].split())\niv = Interval(lo, hi)\nfor line in lines[1:]:\n    nums = list(map(float, line.split()))\n    if not nums:\n        continue\n    item = Interval(*nums) if len(nums) == 2 else nums[0]\n    print(f\"{line.strip()}: {'да' if item in iv else 'нет'}\")",
        method: "«x in iv» вызывает «iv.__contains__(x)» и приводит результат к bool. Без «__contains__» Python перебирал бы объект через «__iter__» или «__getitem__», а наш отрезок бесконечен — перебор невозможен. Внутри метода по типу аргумента выбираем, что именно проверять.",
        tests: [
        { input: "0 10\n5\n10\n-1\n2 8", expected: "5: да\n10: да\n-1: нет\n2 8: да" },
        { input: "1.5 2.5\n2\n1.4\n1.5 2.5\n1 2", expected: "2: да\n1.4: нет\n1.5 2.5: да\n1 2: нет" },
        { input: "-5 5\n0\n-5 6\n-5 5\n5.01", expected: "0: да\n-5 6: нет\n-5 5: да\n5.01: нет" }
      ]
      },
      {
        q: "Маршрут. Создайте класс «Route(points)» со списком названий остановок и методами «__len__», «__getitem__», «__iter__» и «__reversed__». «__reversed__» должен возвращать генератор остановок в обратном порядке, а «__iter__» — в прямом.\n\nВвод: названия остановок через пробел. Напечатайте «Туда: » и остановки через « -> », затем «Обратно: » и остановки через « -> », полученные через «reversed(route)», и наконец «Конечная: <route[-1]>».",
        lang: "python",
        solution: "class Route:\n    def __init__(self, points):\n        self._points = list(points)\n\n    def __len__(self):\n        return len(self._points)\n\n    def __getitem__(self, i):\n        return self._points[i]\n\n    def __iter__(self):\n        return iter(self._points)\n\n    def __reversed__(self):\n        for i in range(len(self._points) - 1, -1, -1):\n            yield self._points[i]\n\n\nroute = Route(input().split())\nprint(\"Туда: \" + \" -> \".join(route))\nprint(\"Обратно: \" + \" -> \".join(reversed(route)))\nprint(f\"Конечная: {route[-1]}\")",
        method: "«reversed(obj)» сначала ищет «obj.__reversed__()». Метод-генератор (с yield) удобен: он сам создаёт итератор. «__iter__» отдаёт итератор внутреннего списка. «route[-1]» работает благодаря «__getitem__», который делегирует индексацию списку.",
        tests: [
        { input: "Вокзал Центр Парк", expected: "Туда: Вокзал -> Центр -> Парк\nОбратно: Парк -> Центр -> Вокзал\nКонечная: Парк" },
        { input: "Дом Работа", expected: "Туда: Дом -> Работа\nОбратно: Работа -> Дом\nКонечная: Работа" },
        { input: "A B C D E F", expected: "Туда: A -> B -> C -> D -> E -> F\nОбратно: F -> E -> D -> C -> B -> A\nКонечная: F" }
      ]
      },
      {
        q: "Конфигурация. Создайте класс «Config», который хранит пары ключ-значение в словаре «_data» и отдаёт их как атрибуты через «__getattr__»: «cfg.host» возвращает значение ключа host. Для отсутствующего ключа «__getattr__» должен выбросить «AttributeError» с текстом «нет настройки <имя>». Обычные атрибуты (например, метод «keys()», возвращающий отсортированный список ключей) работают как всегда.\n\nВвод: строки «ключ=значение», затем строка «---», затем имена атрибутов по одному в строке. Для каждого имени напечатайте «имя = значение» (значение читайте через «getattr(cfg, имя)») или текст ошибки. В конце напечатайте «Ключи: » и ключи через запятую с пробелом, полученные вызовом «cfg.keys()».",
        lang: "python",
        solution: "import sys\n\n\nclass Config:\n    def __init__(self, data):\n        self._data = dict(data)\n\n    def keys(self):\n        return sorted(self._data)\n\n    def __getattr__(self, name):\n        if name.startswith(\"_\"):\n            raise AttributeError(name)\n        try:\n            return self._data[name]\n        except KeyError:\n            raise AttributeError(f\"нет настройки {name}\") from None\n\n\nlines = sys.stdin.read().splitlines()\nsep = lines.index(\"---\")\npairs = [line.split(\"=\", 1) for line in lines[:sep] if line.strip()]\ncfg = Config(pairs)\nfor name in lines[sep + 1:]:\n    name = name.strip()\n    if not name:\n        continue\n    try:\n        print(f\"{name} = {getattr(cfg, name)}\")\n    except AttributeError as e:\n        print(e)\nprint(\"Ключи: \" + \", \".join(cfg.keys()))",
        method: "«__getattr__» вызывается только тогда, когда обычный поиск атрибута не дал результата, поэтому метод «keys» и атрибут «_data» находятся как обычно. Отсутствующий ключ превращаем в «AttributeError» — так «getattr(obj, name, default)» и «hasattr» продолжают правильно работать. Имена с подчёркиванием не обслуживаем, чтобы не уйти в рекурсию, если «_data» ещё не создан.",
        tests: [
        { input: "host=localhost\nport=8080\n---\nhost\nport\ndebug", expected: "host = localhost\nport = 8080\nнет настройки debug\nКлючи: host, port" },
        { input: "mode=dark\n---\ntheme\nmode", expected: "нет настройки theme\nmode = dark\nКлючи: mode" },
        { input: "a=1\nb=2\nc=x=y\n---\nc\nb\nz\na", expected: "c = x=y\nb = 2\nнет настройки z\na = 1\nКлючи: a, b, c" }
      ]
      },
      {
        q: "Журнал доступа. Создайте класс «Audited», который ведёт журнал «self._log» (список строк) и:\n- в «__setattr__» записывает «set имя=значение» и сохраняет атрибут через «super().__setattr__»; атрибут «id» после первой установки менять нельзя — повторная запись выбрасывает «AttributeError» («id только для чтения»);\n- в «__delattr__» записывает «del имя» и удаляет атрибут; «id» удалять нельзя (то же исключение), а удаление несуществующего атрибута выбрасывает «AttributeError» («нет атрибута <имя>») и в журнал не попадает;\n- в «__getattribute__» для имён, не начинающихся с «_», записывает «get имя» перед чтением.\nСлужебный атрибут «_log» создайте через «object.__setattr__(self, '_log', [])», чтобы его создание не попало в журнал.\n\nВвод: строки-команды «set имя значение», «del имя», «get имя». Ошибки «AttributeError» перехватывайте и печатайте «ошибка: <текст>» (для «get» несуществующего атрибута тоже печатайте «ошибка: нет атрибута <имя>»); для «get» печатайте значение. В конце напечатайте журнал, по одной записи в строке, после строки «Журнал:».",
        lang: "python",
        solution: "import sys\n\n\nclass Audited:\n    def __init__(self):\n        object.__setattr__(self, \"_log\", [])\n\n    def __setattr__(self, name, value):\n        if name == \"id\" and \"id\" in self.__dict__:\n            raise AttributeError(\"id только для чтения\")\n        self._log.append(f\"set {name}={value}\")\n        super().__setattr__(name, value)\n\n    def __delattr__(self, name):\n        if name == \"id\":\n            raise AttributeError(\"id только для чтения\")\n        if name not in self.__dict__:\n            raise AttributeError(f\"нет атрибута {name}\")\n        self._log.append(f\"del {name}\")\n        super().__delattr__(name)\n\n    def __getattribute__(self, name):\n        if not name.startswith(\"_\"):\n            object.__getattribute__(self, \"_log\").append(f\"get {name}\")\n        return super().__getattribute__(name)\n\n\nobj = Audited()\nfor line in sys.stdin.read().splitlines():\n    parts = line.split()\n    if not parts:\n        continue\n    cmd, name = parts[0], parts[1]\n    try:\n        if cmd == \"set\":\n            setattr(obj, name, parts[2])\n        elif cmd == \"del\":\n            delattr(obj, name)\n        else:\n            try:\n                print(getattr(obj, name))\n            except AttributeError:\n                raise AttributeError(f\"нет атрибута {name}\") from None\n    except AttributeError as e:\n        print(f\"ошибка: {e}\")\nprint(\"Журнал:\")\nprint(\"\\n\".join(obj._log))",
        method: "«__setattr__» и «__delattr__» срабатывают на каждое присваивание и удаление, «__getattribute__» — на каждое чтение. Внутри них нельзя писать «self.x = ...» или читать «self.x» обычным образом, если это снова вызовет тот же метод: сохраняем через «super().__setattr__», читаем журнал через «object.__getattribute__». Имена с «_» (включая «__dict__» и «_log») не журналируем. Запрет на изменение «id» проверяем до записи, поэтому журнал и состояние не портятся.",
        tests: [
        { input: "set name Ann\nget name\nset id 7\nset id 8\nget id", expected: "Ann\nошибка: id только для чтения\n7\nЖурнал:\nset name=Ann\nget name\nset id=7\nget id" },
        { input: "get x\nset x 1\ndel x\nget x", expected: "ошибка: нет атрибута x\nошибка: нет атрибута x\nЖурнал:\nget x\nset x=1\ndel x\nget x" },
        { input: "set id 1\ndel id\nset a 5\nset a 6\ndel a\ndel a", expected: "ошибка: id только для чтения\nошибка: нет атрибута a\nЖурнал:\nset id=1\nset a=5\nset a=6\ndel a" }
      ]
      }
    ],
    quiz: [
      { q: "Какой метод вызывается для «r <<= 2»?", o: ["__lshift__ всегда", "__rlshift__", "__ilshift__", "__irshift__"], a: 2, e: "Составной сдвиг влево связан с «__ilshift__»; если его нет, Python использует «__lshift__»." },
      { q: "Что должна вернуть «__len__»?", o: ["Целое число ≥ 0", "Любое число, включая дробное", "Строку", "Список элементов"], a: 0, e: "len() требует неотрицательное целое; иначе будет TypeError или ValueError." },
      { q: "Что передаётся в «__getitem__» при записи «grid[1, 2]»?", o: ["Два аргумента: 1 и 2", "Список [1, 2]", "Срез slice(1, 2)", "Кортеж (1, 2)"], a: 3, e: "Запятая в квадратных скобках создаёт кортеж, он приходит как один ключ." },
      { q: "Какой оператор вызывает «__delitem__»?", o: ["del obj.attr", "del obj[key]", "obj.pop()", "obj.clear()"], a: 1, e: "del с индексом или ключом вызывает «__delitem__»; del obj.attr — это «__delattr__»." },
      { q: "Как итератор сообщает, что элементы закончились?", o: ["Возвращает None", "Выбрасывает StopIteration в «__next__»", "Возвращает False", "Выбрасывает IndexError в «__iter__»"], a: 1, e: "Протокол итератора: «__next__» выбрасывает StopIteration, цикл for его перехватывает." },
      { q: "Почему класс, у которого «__iter__» возвращает self, можно обойти только один раз?", o: ["Так требует Python для любых классов", "self нельзя вернуть из __iter__", "for удаляет элементы", "Состояние обхода хранится в самом объекте и после исчерпания не сбрасывается"], a: 3, e: "Итератор одноразовый; для многократного обхода «__iter__» должен создавать новый итератор." },
      { q: "Что делает Python при «x in obj», если у класса нет «__contains__», но есть «__iter__»?", o: ["Перебирает элементы и сравнивает их с x", "Выбрасывает TypeError", "Всегда возвращает False", "Вызывает «__getattr__»"], a: 0, e: "Без __contains__ используется перебор через __iter__ (или __getitem__)." },
      { q: "Какой метод ищет функция «reversed(obj)» в первую очередь?", o: ["__neg__", "__iter__", "__reversed__", "__invert__"], a: 2, e: "reversed() сначала вызывает «__reversed__», а при его отсутствии использует «__len__» и «__getitem__»." },
      { q: "Когда вызывается «__getattr__»?", o: ["При каждом чтении атрибута", "При вызове dir()", "При присваивании атрибута", "Только когда обычный поиск атрибута не дал результата"], a: 3, e: "__getattr__ — запасной вариант; на каждое чтение срабатывает __getattribute__." },
      { q: "Как правильно сохранить значение внутри «__setattr__», чтобы не уйти в бесконечную рекурсию?", o: ["super().__setattr__(name, value)", "setattr(self, name, value)", "self.name = value", "self.__setattr__(name, value)"], a: 0, e: "Прямое присваивание снова вызвало бы __setattr__; базовую реализацию вызываем через super() или object.__setattr__." }
    ]
  },
  {
    id: "oop-60-6",
    body: `## О чём этот урок
Это последняя часть обзора специальных методов. Здесь собраны механизмы, которые встречаются в настоящих проектах постоянно, хотя и не всегда заметно: \`__dir__\` управляет списком атрибутов, \`__slots__\` экономит память, \`__call__\` превращает объект в функцию, \`__enter__\`/\`__exit__\` стоят за оператором \`with\`, их асинхронные версии \`__aenter__\`/\`__aexit__\` — за \`async with\`, а методы **дескрипторов** \`__get__\`, \`__set__\`, \`__delete__\` и \`__set_name__\` лежат в основе \`property\`, \`classmethod\` и обычных методов.

## __dir__() — список атрибутов
Встроенная функция \`dir(obj)\` возвращает отсортированный список имён, доступных у объекта. Она вызывает \`obj.__dir__()\` и сортирует результат. Стандартная реализация собирает атрибуты экземпляра, класса и всех родителей.

Зачем переопределять? Если ваш класс отдаёт «виртуальные» атрибуты через \`__getattr__\` (как \`Config\` из прошлого урока), \`dir()\` о них не знает, а значит, автодополнение в редакторе и интерактивной консоли их не покажет. \`__dir__\` это исправляет:

\`\`\`python
class Config:
    def __init__(self, data):
        self._data = data

    def __getattr__(self, name):
        try:
            return self._data[name]
        except KeyError:
            raise AttributeError(name) from None

    def __dir__(self):
        return list(super().__dir__()) + list(self._data)

c = Config({"host": "localhost", "port": 80})
names = dir(c)
print("host" in names, "port" in names)   # True True
print(c.host)                             # localhost
\`\`\`

Метод должен вернуть итерируемый объект из строк; \`dir()\` превратит его в отсортированный список. Можно и скрыть «служебные» имена, но злоупотреблять этим не стоит — \`dir()\` нужен для исследования объектов.

## __slots__ — фиксированный набор атрибутов
Обычно каждый экземпляр хранит атрибуты в своём словаре \`__dict__\`. Словарь гибок (можно добавить любой атрибут), но занимает заметную память. Атрибут класса \`__slots__\` — это **не метод, а объявление**: последовательность имён атрибутов, которые будут у экземпляров. Для них Python создаёт компактные ячейки, а \`__dict__\` не создаётся.

\`\`\`python
class Point:
    __slots__ = ("x", "y")

    def __init__(self, x, y):
        self.x = x
        self.y = y

p = Point(1, 2)
p.x = 10
print(p.x, p.y)                  # 10 2
print(hasattr(p, "__dict__"))    # False
try:
    p.z = 3
except AttributeError as e:
    print("Ошибка:", e)          # Ошибка: 'Point' object has no attribute 'z' ...
\`\`\`

### Зачем нужны слоты
- **Память**: на миллионах мелких объектов экономия может составлять десятки процентов.
- **Скорость**: доступ к слоту немного быстрее, чем поиск в словаре.
- **Защита от опечаток**: \`p.xx = 5\` вместо \`p.x = 5\` сразу даст ошибку.

### Подводные камни
- Слоты работают только для класса, в котором объявлены. Если наследник не объявит свои \`__slots__\`, у его экземпляров снова появится \`__dict__\`.
- Атрибут класса с тем же именем, что и слот, конфликтует: \`__slots__ = ("x",)\` и \`x = 0\` в теле класса дают \`ValueError\`. Значения по умолчанию задавайте в \`__init__\`.
- Слот, которому ещё не присвоили значение, при чтении даёт \`AttributeError\`.

\`\`\`python
class Base:
    __slots__ = ("a",)

class Child(Base):
    __slots__ = ("b",)    # добавляет только новые имена

c = Child()
c.a, c.b = 1, 2
print(c.a + c.b)          # 3
\`\`\`

## __call__() — вызываемые объекты
Если у класса есть \`__call__\`, его экземпляры можно вызывать как функции: \`obj(args)\` выполняет \`obj.__call__(args)\`. Это удобно, когда «функции» нужно состояние — счётчик, настройки, кеш:

\`\`\`python
class Multiplier:
    def __init__(self, k):
        self.k = k

    def __call__(self, x):
        return x * self.k

double = Multiplier(2)
print(double(21))                      # 42
print(list(map(double, [1, 2, 3])))    # [2, 4, 6]
print(callable(double))                # True
\`\`\`

Пример со состоянием — счётчик вызовов:

\`\`\`python
class Counter:
    def __init__(self):
        self.calls = 0
    def __call__(self):
        self.calls += 1
        return self.calls

tick = Counter()
tick(); tick()
print(tick())       # 3
print(tick.calls)   # 3
\`\`\`

Объекты с \`__call__\` часто применяют для декораторов с настройками, стратегий и «функций с памятью». Функция \`callable(obj)\` проверяет, можно ли вызвать объект.

## Контекстные менеджеры: __enter__() и __exit__()
Оператор \`with\` гарантирует, что ресурс будет освобождён, даже если внутри блока произошла ошибка. Классический пример — \`with open(...) as f:\` закрывает файл в любом случае. Под капотом \`with\` работает так:

- вычисляет выражение и получает **менеджер контекста**;
- вызывает \`manager.__enter__()\`; его **возвращаемое значение** попадает в переменную после \`as\`;
- выполняет тело блока;
- вызывает \`manager.__exit__(exc_type, exc_value, traceback)\` — всегда, и при успехе, и при исключении.

### __enter__()
Метод подготавливает ресурс и возвращает то, с чем будут работать в блоке. Часто это \`self\`, но не обязательно.

### __exit__()
Получает три аргумента: тип исключения, само исключение и трассировку. Если блок завершился без ошибок, все три равны \`None\`. Если \`__exit__\` вернёт **истинное** значение, исключение будет **подавлено**; если вернёт \`False\` или \`None\` — исключение полетит дальше.

\`\`\`python
class Section:
    def __init__(self, name):
        self.name = name

    def __enter__(self):
        print("начало", self.name)
        return self

    def __exit__(self, exc_type, exc, tb):
        if exc_type is None:
            print("конец", self.name)
        else:
            print("ошибка в", self.name + ":", exc)
        return False     # исключения не подавляем

with Section("A") as s:
    print("работаем в", s.name)
# начало A
# работаем в A
# конец A

try:
    with Section("B"):
        1 / 0
except ZeroDivisionError:
    print("поймали снаружи")
# начало B
# ошибка в B: division by zero
# поймали снаружи
\`\`\`

Менеджер, который подавляет ошибки определённого типа (так устроен \`contextlib.suppress\`):

\`\`\`python
class Ignore:
    def __init__(self, *types):
        self.types = types
    def __enter__(self):
        return self
    def __exit__(self, exc_type, exc, tb):
        return exc_type is not None and issubclass(exc_type, self.types)

with Ignore(KeyError):
    {}["нет"]
print("программа продолжается")   # программа продолжается
\`\`\`

### Типичные ошибки
- Забыли \`return self\` в \`__enter__\` — тогда в \`as\`-переменной окажется \`None\`.
- Случайно вернули \`True\` из \`__exit__\` — все ошибки внутри блока «исчезнут», и найти баг будет очень трудно.
- Освобождение ресурса поставили в тело блока, а не в \`__exit__\` — при исключении оно не выполнится.

Менеджер можно использовать для замера времени, временной смены настроек, транзакций в базе данных (откат при ошибке, фиксация при успехе), блокировок.

## Асинхронные контекстные менеджеры: __aenter__() и __aexit__()
В асинхронном коде (\`async def\`, \`await\`) освобождение ресурса само может требовать ожидания: закрыть сетевое соединение, вернуть соединение в пул. Для этого есть \`async with\`, который вызывает **корутины** \`__aenter__\` и \`__aexit__\` и ожидает их через \`await\`. Использовать \`async with\` можно только внутри \`async def\`.

\`\`\`python
import asyncio

class Connection:
    def __init__(self, name):
        self.name = name

    async def __aenter__(self):
        await asyncio.sleep(0)          # например, установка соединения
        print("открыто", self.name)
        return self

    async def __aexit__(self, exc_type, exc, tb):
        await asyncio.sleep(0)          # например, закрытие соединения
        print("закрыто", self.name)
        return False

async def main():
    async with Connection("db") as conn:
        print("запрос через", conn.name)

asyncio.run(main())
# открыто db
# запрос через db
# закрыто db
\`\`\`

Правила те же, что у синхронной версии: значение \`__aenter__\` попадает в \`as\`, аргументы \`__aexit__\` описывают исключение, истинный результат подавляет его. Отличие только в том, что оба метода объявлены через \`async def\`. Обычный \`with\` с таким объектом не сработает (нужны \`__enter__\`/\`__exit__\`), и наоборот.

> Для простых случаев есть декораторы \`contextlib.contextmanager\` и \`contextlib.asynccontextmanager\`, но понимать протокол на уровне методов всё равно важно.

## Дескрипторы: __get__(), __set__(), __delete__()
**Дескриптор** — это объект, который хранится как **атрибут класса** и управляет доступом к атрибуту у экземпляров. Когда Python находит в классе атрибут, у которого есть \`__get__\`, он не просто возвращает его, а вызывает его метод. Вы уже пользовались дескрипторами: \`property\`, \`classmethod\`, \`staticmethod\` и даже обычные функции (именно \`__get__\` функции создаёт «связанный метод» с \`self\`).

- \`__get__(self, instance, owner)\` — чтение \`obj.attr\`; \`instance\` — экземпляр (или \`None\`, если читаем через класс), \`owner\` — класс.
- \`__set__(self, instance, value)\` — запись \`obj.attr = value\`.
- \`__delete__(self, instance)\` — удаление \`del obj.attr\`.

Дескриптор с \`__set__\` или \`__delete__\` называется **дескриптором данных** и имеет приоритет над словарём экземпляра. Дескриптор только с \`__get__\` — **не-данных**: значение в \`obj.__dict__\` его перекрывает (так обычные методы можно «заслонить» атрибутом экземпляра).

\`\`\`python
class Positive:
    def __init__(self, name):
        self.name = name                       # имя ключа в __dict__ экземпляра

    def __get__(self, instance, owner):
        if instance is None:
            return self                        # обращение через класс
        return instance.__dict__[self.name]

    def __set__(self, instance, value):
        if value <= 0:
            raise ValueError(f"{self.name} должно быть > 0")
        instance.__dict__[self.name] = value

    def __delete__(self, instance):
        raise AttributeError(f"{self.name} удалять нельзя")

class Product:
    price = Positive("price")                  # дескриптор — атрибут класса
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
\`\`\`

Обратите внимание: значение хранится в \`instance.__dict__\`, а не в самом дескрипторе. Дескриптор один на весь класс, поэтому хранить в нём \`self.value\` нельзя — все экземпляры будут делить одно значение. Это самая частая ошибка новичков.

## __set_name__() — дескриптор узнаёт своё имя
В примере выше имя приходилось повторять: \`price = Positive("price")\`. Метод \`__set_name__(self, owner, name)\` вызывается автоматически при **создании класса** для каждого атрибута-объекта, у которого он есть. Python передаёт класс-владелец и имя атрибута:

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

\`__set_name__\` вызывается только для атрибутов, заданных в теле класса. Если добавить дескриптор позже (\`User.x = Field()\`), метод не сработает — его придётся вызвать вручную.

## Как всё это сочетается
- \`dir()\` → \`__dir__\`: дополнить список «виртуальными» именами.
- \`__slots__\`: экономия памяти и запрет новых атрибутов.
- \`obj()\` → \`__call__\`: объект-функция с состоянием.
- \`with\` → \`__enter__\`/\`__exit__\`, \`async with\` → \`__aenter__\`/\`__aexit__\`; истинный результат выхода подавляет исключение.
- Дескрипторы (\`__get__\`, \`__set__\`, \`__delete__\`, \`__set_name__\`) — повторно используемая логика атрибутов: проверка типов, преобразование, ленивые вычисления. Это обобщение \`property\` на много полей сразу.

> Если одну и ту же property приходится копировать для нескольких полей — пора писать дескриптор.`,
    tasks: [
      {
        q: "Множитель. Создайте класс «Multiplier(k)» с методом «__call__», чтобы объект можно было вызывать как функцию: «double(x)» возвращает x · k.\n\nВвод: первая строка — целое k, вторая — целые числа через пробел. Создайте «m = Multiplier(k)» и напечатайте через пробел результаты «m(x)» для каждого числа, а затем строку «callable: True/False» — результат «callable(m)».",
        lang: "python",
        solution: "class Multiplier:\n    def __init__(self, k):\n        self.k = k\n\n    def __call__(self, x):\n        return x * self.k\n\n\nm = Multiplier(int(input()))\nprint(*[m(x) for x in map(int, input().split())])\nprint(f\"callable: {callable(m)}\")",
        method: "Запись «m(x)» Python превращает в «type(m).__call__(m, x)». Объект хранит параметр k в атрибуте и использует его при каждом вызове. Встроенная «callable()» возвращает True для любого объекта, у класса которого есть «__call__».",
        tests: [
        { input: "3\n1 2 3", expected: "3 6 9\ncallable: True" },
        { input: "0\n5 -5", expected: "0 0\ncallable: True" },
        { input: "-2\n10 0 7 -1", expected: "-20 0 -14 2\ncallable: True" }
      ]
      },
      {
        q: "Скользящее среднее. Создайте класс «RunningAverage» с методом «__call__(x)», который добавляет число к накопленным и возвращает среднее всех чисел, переданных до сих пор. Также добавьте атрибут «count» — сколько раз объект вызывали.\n\nВвод: дробные числа через пробел. После каждого вызова печатайте среднее с двумя знаками после запятой (через пробел в одной строке), затем строку «Вызовов: <count>».",
        lang: "python",
        solution: "class RunningAverage:\n    def __init__(self):\n        self.total = 0.0\n        self.count = 0\n\n    def __call__(self, x):\n        self.total += x\n        self.count += 1\n        return self.total / self.count\n\n\navg = RunningAverage()\nprint(\" \".join(f\"{avg(x):.2f}\" for x in map(float, input().split())))\nprint(f\"Вызовов: {avg.count}\")",
        method: "В отличие от обычной функции, вызываемый объект хранит состояние между вызовами: сумму и количество. Каждый вызов обновляет их и возвращает новое среднее. Хранить весь список не нужно — достаточно суммы и счётчика.",
        tests: [
        { input: "2 4 6", expected: "2.00 3.00 4.00\nВызовов: 3" },
        { input: "5", expected: "5.00\nВызовов: 1" },
        { input: "1 2 3 4 10.5", expected: "1.00 1.50 2.00 2.50 4.10\nВызовов: 5" }
      ]
      },
      {
        q: "Слоты. Создайте класс «Point» с «__slots__ = ('x', 'y')». Попытка записать атрибут, которого нет в слотах, выбрасывает «AttributeError».\n\nВвод: строки «имя значение» (значение — целое). Для каждой строки выполните «setattr(p, имя, значение)» и напечатайте «имя: ok» или «имя: нельзя». В конце напечатайте «x=<x> y=<y>» (для неустановленного слота печатайте «?», используя «getattr(p, имя, '?')») и строку «__dict__: True/False» — есть ли у объекта атрибут «__dict__» (через «hasattr»).",
        lang: "python",
        solution: "import sys\n\n\nclass Point:\n    __slots__ = (\"x\", \"y\")\n\n\np = Point()\nfor line in sys.stdin.read().splitlines():\n    if not line.strip():\n        continue\n    name, value = line.split()\n    try:\n        setattr(p, name, int(value))\n        print(f\"{name}: ok\")\n    except AttributeError:\n        print(f\"{name}: нельзя\")\nprint(f\"x={getattr(p, 'x', '?')} y={getattr(p, 'y', '?')}\")\nprint(f\"__dict__: {hasattr(p, '__dict__')}\")",
        method: "«__slots__» заменяет словарь экземпляра фиксированным набором ячеек: у объекта нет «__dict__», и записать можно только перечисленные атрибуты. Неустановленный слот при чтении выбрасывает «AttributeError», поэтому «getattr» с третьим аргументом возвращает значение по умолчанию.",
        tests: [
        { input: "x 1\ny 2", expected: "x: ok\ny: ok\nx=1 y=2\n__dict__: False" },
        { input: "z 5\nx 10", expected: "z: нельзя\nx: ok\nx=10 y=?\n__dict__: False" },
        { input: "color 3\nsize 4\ny -7\ny 8", expected: "color: нельзя\nsize: нельзя\ny: ok\ny: ok\nx=? y=8\n__dict__: False" }
      ]
      },
      {
        q: "Динамическая запись. Создайте класс «Record(**fields)», который хранит поля в словаре «_fields», отдаёт их через «__getattr__» и переопределяет «__dir__», чтобы «dir(record)» включал имена полей наряду с обычными атрибутами.\n\nВвод: одна строка пар «ключ=значение» через пробел. Напечатайте:\n- «Поля: » и через запятую с пробелом все имена из «dir(record)», которые не начинаются с «_» (dir возвращает их отсортированными);\n- для каждого ключа в порядке ввода «ключ -> значение», читая значение через «getattr».",
        lang: "python",
        solution: "class Record:\n    def __init__(self, **fields):\n        self._fields = fields\n\n    def __getattr__(self, name):\n        if name.startswith(\"_\"):\n            raise AttributeError(name)\n        try:\n            return self._fields[name]\n        except KeyError:\n            raise AttributeError(name) from None\n\n    def __dir__(self):\n        return list(super().__dir__()) + list(self._fields)\n\n\npairs = dict(item.split(\"=\", 1) for item in input().split())\nr = Record(**pairs)\nprint(\"Поля: \" + \", \".join(n for n in dir(r) if not n.startswith(\"_\")))\nfor key in pairs:\n    print(f\"{key} -> {getattr(r, key)}\")",
        method: "«dir(obj)» вызывает «obj.__dir__()» и сортирует результат. Стандартный список берём через «super().__dir__()» и добавляем к нему имена полей — теперь «виртуальные» атрибуты из «__getattr__» видны в автодополнении и инструментах. Служебные имена с подчёркиванием отфильтровываем при печати.",
        tests: [
        { input: "name=Ann age=30", expected: "Поля: age, name\nname -> Ann\nage -> 30" },
        { input: "z=1", expected: "Поля: z\nz -> 1" },
        { input: "title=Book author=Leo year=1869 pages=1225", expected: "Поля: author, pages, title, year\ntitle -> Book\nauthor -> Leo\nyear -> 1869\npages -> 1225" }
      ]
      },
      {
        q: "Подавление ошибок. Создайте контекстный менеджер «Suppress(*types)» (аналог contextlib.suppress) с методами «__enter__» и «__exit__»: исключения перечисленных типов (и их подклассов) подавляются, а их количество накапливается в атрибуте «count»; остальные исключения не подавляются.\n\nВвод: строки вида «a / b» или «a // b» с целыми a и b. Для каждой строки выполните внутри «with s:» (один объект на все строки) вычисление и печать результата; подавляйте «ZeroDivisionError». Деление «/» печатайте с двумя знаками после запятой. В конце напечатайте «Подавлено: <count>».",
        lang: "python",
        solution: "import sys\n\n\nclass Suppress:\n    def __init__(self, *types):\n        self.types = types\n        self.count = 0\n\n    def __enter__(self):\n        return self\n\n    def __exit__(self, exc_type, exc, tb):\n        if exc_type is not None and issubclass(exc_type, self.types):\n            self.count += 1\n            return True\n        return False\n\n\ns = Suppress(ZeroDivisionError)\nfor line in sys.stdin.read().splitlines():\n    if not line.strip():\n        continue\n    a, op, b = line.split()\n    a, b = int(a), int(b)\n    with s:\n        if op == \"/\":\n            print(f\"{a / b:.2f}\")\n        else:\n            print(a // b)\nprint(f\"Подавлено: {s.count}\")",
        method: "Если внутри блока with возникло исключение, «__exit__» получает его тип, значение и трассировку. Истинный результат означает «исключение обработано» — выполнение продолжается после блока. «issubclass(exc_type, кортеж_типов)» проверяет сразу все разрешённые типы с учётом наследования. Для блока без ошибки «exc_type» равен None.",
        tests: [
        { input: "7 / 2\n1 // 0\n9 // 4", expected: "3.50\n2\nПодавлено: 1" },
        { input: "5 / 0\n5 // 0", expected: "Подавлено: 2" },
        { input: "-7 // 2\n10 / 4\n0 / 3\n3 / 0", expected: "-4\n2.50\n0.00\nПодавлено: 1" }
      ]
      },
      {
        q: "Транзакция. Создайте класс «Account(balance)» и контекстный менеджер «Transaction(account)»: «__enter__» запоминает текущий баланс и возвращает счёт; «__exit__» при исключении «ValueError» восстанавливает сохранённый баланс, печатает «откат: <текст ошибки>» и подавляет исключение. У счёта есть метод «apply(amount)», который прибавляет amount к балансу и выбрасывает «ValueError» («недостаточно средств»), если баланс стал бы отрицательным.\n\nВвод: первая строка — начальный баланс, далее строки — транзакции, каждая из нескольких сумм через пробел (например «+100 -30»). Каждую транзакцию выполняйте в «with Transaction(acc) as a:», применяя суммы по очереди. После каждой транзакции печатайте «баланс: <баланс>».",
        lang: "python",
        solution: "import sys\n\n\nclass Account:\n    def __init__(self, balance):\n        self.balance = balance\n\n    def apply(self, amount):\n        if self.balance + amount < 0:\n            raise ValueError(\"недостаточно средств\")\n        self.balance += amount\n\n\nclass Transaction:\n    def __init__(self, account):\n        self.account = account\n\n    def __enter__(self):\n        self.saved = self.account.balance\n        return self.account\n\n    def __exit__(self, exc_type, exc, tb):\n        if exc_type is ValueError:\n            self.account.balance = self.saved\n            print(f\"откат: {exc}\")\n            return True\n        return False\n\n\nlines = sys.stdin.read().splitlines()\nacc = Account(int(lines[0]))\nfor line in lines[1:]:\n    if not line.strip():\n        continue\n    with Transaction(acc) as a:\n        for amount in map(int, line.split()):\n            a.apply(amount)\n    print(f\"баланс: {acc.balance}\")",
        method: "Контекстный менеджер гарантирует «всё или ничего»: перед блоком сохраняем состояние, а если внутри блока случилась ошибка, «__exit__» возвращает счёт в исходное состояние. Значение, которое вернул «__enter__», попадает в переменную после «as». Возврат True подавляет ValueError, поэтому цикл продолжается со следующей транзакции.",
        tests: [
        { input: "100\n+50 -30\n-200 +10\n-120", expected: "баланс: 120\nоткат: недостаточно средств\nбаланс: 120\nбаланс: 0" },
        { input: "0\n-1\n+5 -5 -1", expected: "откат: недостаточно средств\nбаланс: 0\nоткат: недостаточно средств\nбаланс: 0" },
        { input: "1000\n-100 -200 -300\n-500\n+1 -401", expected: "баланс: 400\nоткат: недостаточно средств\nбаланс: 400\nбаланс: 0" }
      ]
      },
      {
        q: "Асинхронная сессия. Создайте класс «Session(name, log)» с асинхронными методами «__aenter__» и «__aexit__»: вход дописывает в список log строку «open <name>» и возвращает объект, выход дописывает «close <name>» или, если внутри блока было исключение, «rollback <name>: <текст>», и подавляет только «RuntimeError». У сессии есть асинхронный метод «query(text)», который дописывает «query <name>: <text>» и выбрасывает «RuntimeError» («ошибка запроса»), если текст равен «FAIL».\n\nВвод: строки «имя_сессии запрос1 запрос2 ...». Асинхронная функция «main(lines)» для каждой строки открывает «async with Session(...) as s:» и выполняет запросы через «await s.query(...)». Запустите main готовой функцией «run» из заготовки (она выполняет корутину без asyncio — так задача работает в браузере) и напечатайте журнал по одной записи в строке.",
        lang: "python",
        starter: "import sys\n\n\ndef run(coro):\n    # выполняет корутину до конца (вместо asyncio.run)\n    try:\n        while True:\n            coro.send(None)\n    except StopIteration as stop:\n        return stop.value\n\n\nclass Session:\n    ...\n",
        solution: "import sys\n\n\ndef run(coro):\n    try:\n        while True:\n            coro.send(None)\n    except StopIteration as stop:\n        return stop.value\n\n\nclass Session:\n    def __init__(self, name, log):\n        self.name = name\n        self.log = log\n\n    async def __aenter__(self):\n        self.log.append(f\"open {self.name}\")\n        return self\n\n    async def __aexit__(self, exc_type, exc, tb):\n        if exc_type is None:\n            self.log.append(f\"close {self.name}\")\n            return False\n        self.log.append(f\"rollback {self.name}: {exc}\")\n        return issubclass(exc_type, RuntimeError)\n\n    async def query(self, text):\n        self.log.append(f\"query {self.name}: {text}\")\n        if text == \"FAIL\":\n            raise RuntimeError(\"ошибка запроса\")\n\n\nasync def main(lines):\n    log = []\n    for line in lines:\n        parts = line.split()\n        if not parts:\n            continue\n        async with Session(parts[0], log) as s:\n            for q in parts[1:]:\n                await s.query(q)\n    return log\n\n\nprint(\"\\n\".join(run(main(sys.stdin.read().splitlines()))))",
        method: "«async with» вызывает «await obj.__aenter__()» и «await obj.__aexit__(...)», поэтому оба метода объявлены через «async def». Правила те же, что у синхронной версии: значение входа попадает в «as», истинный результат выхода подавляет исключение. После ошибки «FAIL» оставшиеся запросы этой сессии не выполняются — управление сразу уходит в «__aexit__». Функция «run» просто «прокручивает» корутину до конца; в обычной программе вместо неё используют «asyncio.run(main(...))».",
        tests: [
        { input: "db SELECT INSERT", expected: "open db\nquery db: SELECT\nquery db: INSERT\nclose db" },
        { input: "a FAIL X\nb Y", expected: "open a\nquery a: FAIL\nrollback a: ошибка запроса\nopen b\nquery b: Y\nclose b" },
        { input: "s1 Q1\ns2 Q2 FAIL Q3\ns3", expected: "open s1\nquery s1: Q1\nclose s1\nopen s2\nquery s2: Q2\nquery s2: FAIL\nrollback s2: ошибка запроса\nopen s3\nclose s3" }
      ]
      },
      {
        q: "Дескриптор диапазона. Создайте дескриптор данных «Range(lo, hi)» с методами «__set_name__», «__get__» и «__set__»: «__set_name__» запоминает имя атрибута, «__set__» проверяет, что значение — целое в [lo, hi], иначе выбрасывает «ValueError» с текстом «<имя> должно быть от lo до hi», а значения хранит в «instance.__dict__» под тем же именем. Объявите класс «Settings» с атрибутами «volume = Range(0, 100)» и «brightness = Range(1, 10)», начальные значения 50 и 5 задайте в «__init__».\n\nВвод: строки «атрибут значение». Для каждой выполните присваивание через «setattr» и напечатайте «ok» или «ошибка: <текст>». В конце напечатайте «volume=<..> brightness=<..>».",
        lang: "python",
        solution: "import sys\n\n\nclass Range:\n    def __init__(self, lo, hi):\n        self.lo = lo\n        self.hi = hi\n\n    def __set_name__(self, owner, name):\n        self.name = name\n\n    def __get__(self, instance, owner):\n        if instance is None:\n            return self\n        return instance.__dict__[self.name]\n\n    def __set__(self, instance, value):\n        if not (self.lo <= value <= self.hi):\n            raise ValueError(f\"{self.name} должно быть от {self.lo} до {self.hi}\")\n        instance.__dict__[self.name] = value\n\n\nclass Settings:\n    volume = Range(0, 100)\n    brightness = Range(1, 10)\n\n    def __init__(self):\n        self.volume = 50\n        self.brightness = 5\n\n\nst = Settings()\nfor line in sys.stdin.read().splitlines():\n    if not line.strip():\n        continue\n    name, value = line.split()\n    try:\n        setattr(st, name, int(value))\n        print(\"ok\")\n    except ValueError as e:\n        print(f\"ошибка: {e}\")\nprint(f\"volume={st.volume} brightness={st.brightness}\")",
        method: "Дескриптор — атрибут класса, у которого есть «__get__»/«__set__». Присваивание «st.volume = v» вызывает «Range.__set__(дескриптор, st, v)». Так как это дескриптор данных, он имеет приоритет над «__dict__» экземпляра, и хранить значение там под тем же именем безопасно. «__set_name__» вызывается при создании класса и избавляет от повторения имени: не нужно писать «Range('volume', 0, 100)».",
        tests: [
        { input: "volume 80\nbrightness 11", expected: "ok\nошибка: brightness должно быть от 1 до 10\nvolume=80 brightness=5" },
        { input: "volume -1\nvolume 0\nbrightness 1", expected: "ошибка: volume должно быть от 0 до 100\nok\nok\nvolume=0 brightness=1" },
        { input: "brightness 10\nvolume 101\nvolume 100\nbrightness 0", expected: "ok\nошибка: volume должно быть от 0 до 100\nok\nошибка: brightness должно быть от 1 до 10\nvolume=100 brightness=10" }
      ]
      },
      {
        q: "Поле со значением по умолчанию. Создайте дескриптор «Field(default)» с методами «__set_name__», «__get__», «__set__» и «__delete__». Значения храните в «instance.__dict__» под именем «_<имя>». «__get__» возвращает сохранённое значение или default, «__set__» сохраняет строку, убрав пробелы по краям, «__delete__» удаляет сохранённое значение (после этого снова читается default) и выбрасывает «AttributeError» («<имя> уже пусто»), если значения нет. Объявите класс «Profile» с полями «nick = Field('гость')» и «city = Field('не указан')».\n\nВвод: строки-команды «set поле значение» (значение может содержать пробелы), «del поле», «get поле». Для «get» печатайте «поле: значение», для ошибок — «ошибка: <текст>».",
        lang: "python",
        solution: "import sys\n\n\nclass Field:\n    def __init__(self, default):\n        self.default = default\n\n    def __set_name__(self, owner, name):\n        self.name = name\n        self.key = \"_\" + name\n\n    def __get__(self, instance, owner):\n        if instance is None:\n            return self\n        return instance.__dict__.get(self.key, self.default)\n\n    def __set__(self, instance, value):\n        instance.__dict__[self.key] = value.strip()\n\n    def __delete__(self, instance):\n        if self.key not in instance.__dict__:\n            raise AttributeError(f\"{self.name} уже пусто\")\n        del instance.__dict__[self.key]\n\n\nclass Profile:\n    nick = Field(\"гость\")\n    city = Field(\"не указан\")\n\n\np = Profile()\nfor line in sys.stdin.read().splitlines():\n    parts = line.split(maxsplit=2)\n    if not parts:\n        continue\n    cmd, name = parts[0], parts[1]\n    try:\n        if cmd == \"set\":\n            setattr(p, name, parts[2])\n        elif cmd == \"del\":\n            delattr(p, name)\n        else:\n            print(f\"{name}: {getattr(p, name)}\")\n    except AttributeError as e:\n        print(f\"ошибка: {e}\")",
        method: "«del p.nick» вызывает «Field.__delete__(дескриптор, p)». Значения храним под другим ключом «_nick», и каждый экземпляр получает собственные данные, хотя дескриптор один на класс. «__set_name__» сообщает дескриптору имя, под которым он объявлен, — из него строим ключ хранения и текст ошибки.",
        tests: [
        { input: "get nick\nset nick  Ann \nget nick\ndel nick\nget nick", expected: "nick: гость\nnick: Ann\nnick: гость" },
        { input: "del city\nset city Санкт Петербург\nget city", expected: "ошибка: city уже пусто\ncity: Санкт Петербург" },
        { input: "set nick Bob\nset city Omsk\ndel nick\ndel nick\nget nick\nget city", expected: "ошибка: nick уже пусто\nnick: гость\ncity: Omsk" }
      ]
      },
      {
        q: "Типизированная модель. Создайте дескриптор «Typed(kind)» (kind — тип: int, float или str) с «__set_name__», «__get__» и «__set__». «__set__» принимает строку из ввода и преобразует её вызовом «kind(value)»; если преобразование не удалось, выбрасывает «TypeError» с текстом «<имя>: ожидается <kind.__name__>» и старое значение не меняет. Дескриптор также ведёт историю изменений каждого поля каждого экземпляра в «instance.__dict__» под ключом «_history» (список строк «<имя>=<repr(новое значение)>»). Класс «Product» содержит поля «title = Typed(str)», «price = Typed(float)», «qty = Typed(int)» и метод «__call__», который возвращает стоимость price · qty.\n\nВвод: строки «поле значение». Для каждой выполните «setattr» и при ошибке напечатайте «ошибка: <текст>». Все поля во вводе задаются хотя бы раз. В конце напечатайте «<title>: <price> x <qty> = <стоимость с 2 знаками>», вызвав объект «product()», и затем историю по одной записи в строке после строки «История:».",
        lang: "python",
        solution: "import sys\n\n\nclass Typed:\n    def __init__(self, kind):\n        self.kind = kind\n\n    def __set_name__(self, owner, name):\n        self.name = name\n\n    def __get__(self, instance, owner):\n        if instance is None:\n            return self\n        return instance.__dict__[self.name]\n\n    def __set__(self, instance, value):\n        try:\n            converted = self.kind(value)\n        except ValueError:\n            raise TypeError(f\"{self.name}: ожидается {self.kind.__name__}\") from None\n        instance.__dict__[self.name] = converted\n        instance.__dict__.setdefault(\"_history\", []).append(f\"{self.name}={converted!r}\")\n\n\nclass Product:\n    title = Typed(str)\n    price = Typed(float)\n    qty = Typed(int)\n\n    def __call__(self):\n        return self.price * self.qty\n\n\np = Product()\nfor line in sys.stdin.read().splitlines():\n    parts = line.split(maxsplit=1)\n    if not parts:\n        continue\n    try:\n        setattr(p, parts[0], parts[1])\n    except TypeError as e:\n        print(f\"ошибка: {e}\")\nprint(f\"{p.title}: {p.price} x {p.qty} = {p():.2f}\")\nprint(\"История:\")\nprint(\"\\n\".join(p.__dict__[\"_history\"]))",
        method: "Один дескриптор обслуживает три поля разных типов: тип передаётся в конструктор, имя приходит через «__set_name__». Ошибку преобразования «ValueError» переводим в понятную «TypeError» с именем поля; запись делаем только после успешного преобразования. История хранится в «__dict__» экземпляра, поэтому у разных товаров она своя. «__call__» превращает товар в вызываемый объект, возвращающий стоимость.",
        tests: [
        { input: "title Чай\nprice 2.5\nqty 4", expected: "Чай: 2.5 x 4 = 10.00\nИстория:\ntitle='Чай'\nprice=2.5\nqty=4" },
        { input: "qty много\nqty 3\ntitle Кофе зерновой\nprice abc\nprice 10", expected: "ошибка: qty: ожидается int\nошибка: price: ожидается float\nКофе зерновой: 10.0 x 3 = 30.00\nИстория:\nqty=3\ntitle='Кофе зерновой'\nprice=10.0" },
        { input: "price 0.1\nqty 10\ntitle X\nqty 7.5\nqty 2\nprice 1.25", expected: "ошибка: qty: ожидается int\nX: 1.25 x 2 = 2.50\nИстория:\nprice=0.1\nqty=10\ntitle='X'\nqty=2\nprice=1.25" }
      ]
      }
    ],
    quiz: [
      { q: "Что возвращает «dir(obj)», если в классе переопределён «__dir__»?", o: ["Результат «__dir__» без изменений", "Только атрибуты класса", "Отсортированный список из результата «__dir__»", "Словарь атрибутов"], a: 2, e: "dir() вызывает __dir__ и сортирует полученные имена." },
      { q: "Что происходит при попытке записать атрибут, которого нет в «__slots__» (и у класса нет «__dict__»)?", o: ["AttributeError", "Атрибут создаётся в __dict__", "Атрибут молча игнорируется", "KeyError"], a: 0, e: "Без __dict__ хранить новые имена негде — возникает AttributeError." },
      { q: "Главная практическая польза «__slots__»?", o: ["Ускоряет наследование", "Позволяет хранить атрибуты в файле", "Делает объекты неизменяемыми", "Экономит память на большом числе экземпляров и запрещает опечатки в именах атрибутов"], a: 3, e: "Слоты убирают словарь экземпляра: меньше памяти и фиксированный набор атрибутов." },
      { q: "Что делает «__call__»?", o: ["Вызывается при создании объекта", "Позволяет вызывать объект как функцию: obj(...)", "Вызывается при удалении объекта", "Возвращает строковое представление"], a: 1, e: "obj(args) превращается в type(obj).__call__(obj, args)." },
      { q: "Что попадает в переменную после «as» в «with Manager() as m:»?", o: ["Сам объект Manager()", "Значение, которое вернул «__enter__»", "Значение, которое вернёт «__exit__»", "Всегда None"], a: 1, e: "as получает результат __enter__; часто это self, но не обязательно." },
      { q: "Что означает истинное значение, возвращённое «__exit__»?", o: ["Блок нужно выполнить ещё раз", "Ресурс не был закрыт", "Произошла ошибка", "Исключение из блока подавлено"], a: 3, e: "True из __exit__ сообщает, что исключение обработано и не должно распространяться дальше." },
      { q: "Чем «__aenter__» и «__aexit__» отличаются от «__enter__» и «__exit__»?", o: ["Это корутины (async def), которые вызывает и ожидает «async with»", "Они вызываются только при ошибке", "У них нет аргументов", "Они работают в обычном with"], a: 0, e: "async with ожидает (await) асинхронные методы входа и выхода." },
      { q: "Какой дескриптор называют дескриптором данных?", o: ["Любой объект с __get__", "Объект с __slots__", "Объект с __set__ или __delete__", "Только property"], a: 2, e: "Наличие __set__ или __delete__ делает дескриптор дескриптором данных; он важнее __dict__ экземпляра." },
      { q: "Чему равен параметр instance в «__get__(self, instance, owner)» при чтении через класс «Settings.volume»?", o: ["Settings", "Пустой объект", "Сам дескриптор", "None"], a: 3, e: "При доступе через класс экземпляра нет, поэтому instance равен None; обычно тогда возвращают сам дескриптор." },
      { q: "Когда Python вызывает «__set_name__(self, owner, name)»?", o: ["Один раз при создании класса, для дескрипторов, объявленных в его теле", "При каждом присваивании атрибута", "При создании каждого экземпляра", "При вызове dir()"], a: 0, e: "При создании класса Python сообщает каждому атрибуту-дескриптору класс-владелец и имя." }
    ]
  }
]);
