// Продвинутый Python — блок 17: collections, itertools, functools, operator; logging, argparse, subprocess.
addLessons("python-pro", [
  {
    "id": "pya-17-7",
    "body": "## Где мы находимся\nБлок 17 — экскурсия по стандартной библиотеке. Вы уже прошли числа (`math`, `random`, `statistics`, `decimal`, `fractions`), даты, файловую систему, форматы данных и регулярные выражения. Этот урок посвящён четырём модулям, которые делают код короче и выразительнее при работе с **коллекциями и функциями**:\n\n- `collections` — специализированные контейнеры (вы знаете их с уроков 5-1 и 5-2, здесь — краткое повторение);\n- `itertools` — «конструктор» ленивых итераторов: бесконечные последовательности, склейка, нарезка, группировка, перебор комбинаций;\n- `functools` — инструменты для функций высшего порядка: `reduce`, `partial`, кэширование, `singledispatch`, `total_ordering`;\n- `operator` — обычные операторы Python (`+`, `*`, `[]`, `.`) в виде готовых функций: `add`, `mul`, `itemgetter`, `attrgetter`, `methodcaller`.\n\nГлавная идея урока: многие циклы, которые вы пишете вручную, уже реализованы в стандартной библиотеке — быстро (на C), без ошибок на границах и лениво, то есть без лишней памяти.\n\n## collections — краткое повторение\nПодробно модуль разбирался в уроках 5-1 и 5-2. Напомним, что в нём есть и когда что брать:\n\n- `Counter` — подсчёт: `Counter(\"абракадабра\").most_common(2)` даёт `[('а', 5), ('б', 2)]`; счётчики можно складывать и вычитать;\n- `defaultdict(list)` — словарь, который сам создаёт значение для нового ключа; идеален для группировки;\n- `deque` — двусторонняя очередь: `append`/`appendleft`/`pop`/`popleft` за O(1), `deque(maxlen=3)` хранит только последние 3 элемента;\n- `namedtuple` — кортеж с именованными полями: `Point = namedtuple(\"Point\", \"x y\")`;\n- `ChainMap` — несколько словарей, видимых как один (настройки: аргументы → окружение → значения по умолчанию);\n- `OrderedDict` — словарь с `move_to_end` и `popitem(last=False)`, удобен для LRU-кэша.\n\n```python\nfrom collections import Counter, defaultdict, deque\n\nwords = \"кот пёс кот мышь кот пёс\".split()\nprint(Counter(words).most_common(1))   # [('кот', 3)]\n\nby_len = defaultdict(list)\nfor w in words:\n    by_len[len(w)].append(w)\nprint(dict(by_len))   # {3: ['кот', 'пёс', 'кот', 'кот', 'пёс'], 4: ['мышь']}\n\nlast = deque(maxlen=2)\nfor x in [1, 2, 3]:\n    last.append(x)\nprint(last)           # deque([2, 3], maxlen=2)\n```\n\nЭти контейнеры прекрасно сочетаются с `itertools` и `operator`, что вы увидите в задачах.\n\n## itertools\nМодуль `itertools` — набор функций, которые принимают итерируемые объекты и возвращают **итераторы**. Вспомните урок 3-1: итератор выдаёт элементы по одному, по требованию, и проходится **только один раз**. Поэтому:\n\n- результат `itertools` почти всегда нужно либо перебрать в `for`, либо превратить в `list(...)`, чтобы увидеть;\n- второй проход по тому же итератору ничего не даст — он уже исчерпан;\n- бесконечные итераторы нельзя целиком превращать в список — программа зависнет.\n\n```python\nimport itertools\n\nit = itertools.chain([1, 2], [3])\nprint(list(it))   # [1, 2, 3]\nprint(list(it))   # [] — итератор исчерпан\n```\n\nФункции модуля делятся на три группы: бесконечные, «обрабатывающие» (завершаются, когда закончится вход) и комбинаторные.\n\n### Бесконечные итераторы: count, cycle, repeat\n- `count(start=0, step=1)` — числа `start, start+step, ...` без конца (step может быть дробным);\n- `cycle(iterable)` — повторяет элементы по кругу бесконечно;\n- `repeat(obj, times)` — повторяет один объект `times` раз (без `times` — бесконечно).\n\nЧтобы взять из бесконечного итератора конечную часть, используют `islice`, `zip` с конечным списком или `takewhile`:\n\n```python\nfrom itertools import count, cycle, repeat, islice\n\nprint(list(islice(count(10, 5), 4)))       # [10, 15, 20, 25]\nprint(list(islice(cycle(\"АБ\"), 5)))        # ['А', 'Б', 'А', 'Б', 'А']\nprint(list(repeat(\"x\", 3)))                # ['x', 'x', 'x']\n\n# раздать задачи по кругу трём исполнителям\ntasks = [\"t1\", \"t2\", \"t3\", \"t4\", \"t5\"]\nfor task, who in zip(tasks, cycle([\"Аня\", \"Боря\", \"Вика\"])):\n    print(task, who)\n# t1 Аня / t2 Боря / t3 Вика / t4 Аня / t5 Боря\n\n# нумерация с 1 через count — аналог enumerate(..., start=1)\nprint(list(zip(count(1), \"abc\")))          # [(1, 'a'), (2, 'b'), (3, 'c')]\n```\n\n`zip` останавливается на самом коротком входе, поэтому бесконечный `cycle` внутри `zip` безопасен. А вот `list(count())` не завершится никогда.\n\n### Склейка и нарезка: chain, islice\n`chain(a, b, c)` проходит последовательно по нескольким итерируемым, не создавая общий список. `chain.from_iterable(список_списков)` делает то же для «списка списков» — это стандартный способ «расплющить» вложенность на один уровень.\n\n`islice(iterable, stop)` или `islice(iterable, start, stop, step)` — срез для любого итератора (обычный `[1:5]` работает только у последовательностей вроде списков). Отрицательные индексы не поддерживаются.\n\n```python\nfrom itertools import chain, islice\n\nprint(list(chain(\"ab\", [1, 2], (3,))))           # ['a', 'b', 1, 2, 3]\nrows = [[1, 2], [3], [], [4, 5]]\nprint(list(chain.from_iterable(rows)))           # [1, 2, 3, 4, 5]\n\nprint(list(islice(range(100), 2, 10, 3)))        # [2, 5, 8]\nwith open(__file__) as f:           # первые 3 строки файла, не читая весь файл\n    head = list(islice(f, 3))\n```\n\n### Накопление: accumulate\n`accumulate(iterable, func=operator.add, initial=None)` выдаёт **промежуточные** результаты: по умолчанию — накопленные суммы. Можно передать любую функцию двух аргументов: `max` даст «максимум на текущий момент», `operator.mul` — накопленные произведения.\n\n```python\nfrom itertools import accumulate\nimport operator\n\nprint(list(accumulate([3, 1, 4, 1, 5])))              # [3, 4, 8, 9, 14]\nprint(list(accumulate([3, 1, 4, 1, 5], max)))         # [3, 3, 4, 4, 5]\nprint(list(accumulate([1, 2, 3, 4], operator.mul)))   # [1, 2, 6, 24]\nprint(list(accumulate([5, -2], initial=100)))         # [100, 105, 103]\n```\n\nСравните с `functools.reduce` (ниже): `reduce` возвращает только **последнее** значение, а `accumulate` — всю историю. Классическое применение — баланс счёта после каждой операции.\n\n### Фильтрация: takewhile, dropwhile, filterfalse, compress\n- `takewhile(pred, it)` — берёт элементы, **пока** условие истинно, и останавливается на первом ложном;\n- `dropwhile(pred, it)` — пропускает элементы, пока условие истинно, а дальше отдаёт **всё** без проверки;\n- `filterfalse(pred, it)` — противоположность `filter`: оставляет элементы, для которых условие ложно;\n- `compress(data, selectors)` — оставляет элементы, напротив которых в `selectors` стоит истинное значение.\n\n```python\nfrom itertools import takewhile, dropwhile, filterfalse, compress\n\nnums = [1, 4, 6, 2, 8, 3]\nprint(list(takewhile(lambda x: x < 5, nums)))   # [1, 4]\nprint(list(dropwhile(lambda x: x < 5, nums)))   # [6, 2, 8, 3] — 2 и 3 остались!\nprint(list(filterfalse(lambda x: x % 2, nums))) # [4, 6, 2, 8]\nprint(list(compress(\"ABCD\", [1, 0, 1, 0])))     # ['A', 'C']\n```\n\nЧастая ошибка — ожидать от `takewhile` поведения `filter`. `takewhile` останавливается навсегда на первом неподходящем элементе. Зато он умеет работать с бесконечными итераторами: `takewhile(lambda x: x < 100, count())` завершится.\n\n### Группировка: groupby\n`groupby(iterable, key=None)` разбивает поток на группы **подряд идущих** элементов с одинаковым ключом. Выдаёт пары `(ключ, итератор_группы)`.\n\n```python\nfrom itertools import groupby\n\nfor ch, grp in groupby(\"aaabccaa\"):\n    print(ch, len(list(grp)))\n# a 3 / b 1 / c 2 / a 2   ← буква a встретилась двумя группами!\n\nwords = [\"арбуз\", \"банан\", \"абрикос\", \"брусника\", \"вишня\"]\nwords.sort(key=lambda w: w[0])          # сначала сортировка по тому же ключу\nfor letter, grp in groupby(words, key=lambda w: w[0]):\n    print(letter, list(grp))\n# а ['арбуз', 'абрикос']\n# б ['банан', 'брусника']\n# в ['вишня']\n```\n\nДве главные ловушки:\n\n- `groupby` не собирает одинаковые ключи со всего списка, а только соседние. Если нужна группировка «по всему списку» — сначала отсортируйте по тому же ключу (или используйте `defaultdict(list)`).\n- Итератор группы живёт только до перехода к следующей группе. Если сохранить `grp` и прочитать позже, он окажется пустым. Нужна группа на потом — сразу сделайте `list(grp)`.\n\nЗато подряд-идущая группировка иногда именно то, что нужно: сжатие серий (RLE: `aaab` → `a3b1`), поиск самой длинной серии побед, разбиение лога на сеансы.\n\n### Пары и пачки: pairwise, batched, zip_longest\n- `pairwise(it)` (Python 3.10+) — соседние пары: `ABCD` → `AB, BC, CD`. Удобно для разностей и проверки упорядоченности;\n- `batched(it, n)` (Python 3.12+) — пачки по `n` элементов в виде кортежей, последняя может быть короче;\n- `zip_longest(*its, fillvalue=None)` — как `zip`, но идёт до самого длинного входа, недостающее заполняет `fillvalue`.\n\n```python\nfrom itertools import pairwise, batched, zip_longest\n\ntemps = [5, 7, 6, 9]\nprint([b - a for a, b in pairwise(temps)])    # [2, -1, 3]\n\nprint(list(batched(range(7), 3)))             # [(0, 1, 2), (3, 4, 5), (6,)]\n\nprint(list(zip_longest(\"abc\", [1], fillvalue=\"-\")))\n# [('a', 1), ('b', '-'), ('c', '-')]\n```\n\nПроверка «список отсортирован по неубыванию» в одну строку: `all(a <= b for a, b in pairwise(xs))`.\n\n### starmap и tee\n`starmap(func, iterable_of_tuples)` — как `map`, но распаковывает каждый кортеж в аргументы: `starmap(pow, [(2, 3), (3, 2)])` → `8, 9`.\n\n`tee(it, n=2)` делает из одного итератора `n` независимых копий. После `tee` исходный итератор трогать нельзя. Если копии расходятся далеко, `tee` хранит в памяти всё, что между ними, — тогда проще сделать `list`.\n\n```python\nfrom itertools import starmap, tee\n\nprint(list(starmap(pow, [(2, 3), (3, 2), (10, 0)])))   # [8, 9, 1]\na, b = tee(iter([1, 2, 3]))\nprint(list(a), list(b))                                  # [1, 2, 3] [1, 2, 3]\n```\n\n### Комбинаторика: product, permutations, combinations\nЧетыре функции перебирают варианты без вложенных циклов. Результаты выдаются в **лексикографическом порядке относительно позиций** входа: если вход отсортирован, то и выход отсортирован.\n\n- `product(a, b, ...)` — декартово произведение, как вложенные `for`; `product(\"01\", repeat=3)` — все строки из 0 и 1 длины 3;\n- `permutations(it, r=None)` — размещения: упорядоченные наборы из `r` разных позиций (по умолчанию все перестановки);\n- `combinations(it, r)` — сочетания: неупорядоченные наборы из `r` разных позиций;\n- `combinations_with_replacement(it, r)` — сочетания с повторениями.\n\n```python\nfrom itertools import product, permutations, combinations, combinations_with_replacement\n\nprint(list(product(\"ab\", [1, 2])))     # [('a', 1), ('a', 2), ('b', 1), ('b', 2)]\nprint(len(list(product(\"01\", repeat=3))))           # 8\nprint([\"\".join(p) for p in permutations(\"abc\", 2)])  # ['ab', 'ac', 'ba', 'bc', 'ca', 'cb']\nprint(list(combinations([1, 2, 3, 4], 2)))\n# [(1, 2), (1, 3), (1, 4), (2, 3), (2, 4), (3, 4)]\nprint(list(combinations_with_replacement(\"ab\", 2)))  # [('a', 'a'), ('a', 'b'), ('b', 'b')]\n```\n\nСколько получится вариантов: у `product` — произведение длин, у `permutations(n, r)` — n!/(n-r)!, у `combinations(n, r)` — n!/(r!(n-r)!). Посчитать без перебора можно через `math.perm` и `math.comb`. Количество растёт взрывообразно: перестановок 10 элементов уже 3 628 800, а 15 — больше триллиона. Перебор годится для маленьких входов.\n\nВажная деталь: функции различают элементы **по позициям, а не по значениям**. `permutations(\"aab\")` выдаст 6 кортежей, среди них есть одинаковые. Уникальные варианты получают через `sorted(set(...))`.\n\n### Типичные ошибки и советы по itertools\n- Печатать итератор напрямую: `print(chain(a, b))` выведет `<itertools.chain object at ...>`, а не элементы.\n- Проходить итератор дважды. Если данные нужны несколько раз — сохраните `list(...)`.\n- `groupby` без предварительной сортировки, когда нужна группировка по всему списку.\n- `list()` от бесконечного `count`/`cycle`/`repeat` без ограничения.\n- Совет: ленивость `itertools` экономит память. `sum(islice(огромный_генератор, 1000))` не создаст ни одного списка.\n\n## functools\nМодуль `functools` вы уже встречали: `reduce`, `partial` и `wraps` — в уроке 2-3 и 2-2, `total_ordering` — в уроке 7-3, `lru_cache` — в уроке 15-3. Здесь мы соберём их вместе и добавим новые инструменты: `singledispatch`, `cache`, `cached_property`, `cmp_to_key`.\n\n### reduce — свёртка (повторение)\n`reduce(func, iterable, initial)` последовательно «сворачивает» последовательность в одно значение: `func(func(func(initial, x1), x2), x3)`.\n\n```python\nfrom functools import reduce\nimport math, operator\n\nprint(reduce(operator.mul, [1, 2, 3, 4]))       # 24\nprint(reduce(math.gcd, [12, 18, 30]))           # 6\nprint(reduce(operator.add, [], 0))              # 0 — без initial была бы TypeError\nprint(reduce(lambda acc, w: acc + len(w), [\"ab\", \"cde\"], 0))   # 5\n```\n\nЗадавайте `initial`, если последовательность может быть пустой, и тогда, когда тип накопителя отличается от типа элементов (как в последнем примере). Если есть готовая функция (`sum`, `max`, `math.prod`, `\"\".join`), она понятнее `reduce`.\n\n### partial — частичное применение (повторение)\n`partial(func, *args, **kwargs)` создаёт новую функцию, у которой часть аргументов уже «зашита»:\n\n```python\nfrom functools import partial\n\nfrom_bin = partial(int, base=2)\nprint(from_bin(\"1011\"))          # 11\nprint_csv = partial(print, sep=\";\")\nprint_csv(1, 2, 3)               # 1;2;3\nprint(from_bin.func, from_bin.keywords)   # <class 'int'> {'base': 2}\n```\n\n`partial` удобнее `lambda`, когда нужно зафиксировать именованные аргументы: объект `partial` можно исследовать (`.func`, `.args`, `.keywords`), и он не захватывает переменные цикла по ссылке, как замыкание.\n\n### lru_cache, cache и cached_property (повторение)\n`@lru_cache(maxsize=128)` запоминает результаты функции для уже встречавшихся аргументов (урок 15-3); `@cache` — то же без ограничения размера. Аргументы должны быть хешируемыми. `cache_info()` показывает попадания и промахи, `cache_clear()` очищает кэш.\n\n`@cached_property` — свойство класса, которое вычисляется при первом обращении и затем хранится в объекте как обычный атрибут.\n\n```python\nfrom functools import cache, cached_property\n\n@cache\ndef fib(n):\n    return n if n < 2 else fib(n - 1) + fib(n - 2)\n\nprint(fib(80))                 # 23416728348467685\nprint(fib.cache_info().hits)   # 78\n\nclass Report:\n    def __init__(self, data):\n        self.data = data\n\n    @cached_property\n    def total(self):\n        print(\"считаю...\")\n        return sum(self.data)\n\nr = Report([1, 2, 3])\nprint(r.total)   # считаю... затем 6\nprint(r.total)   # 6 — без повторного вычисления\n```\n\n### wraps (повторение)\nВ декораторах (урок 2-2) обёртку помечают `@functools.wraps(func)`, чтобы она сохранила имя, документацию и прочие атрибуты исходной функции. Без этого `func.__name__` у всех декорированных функций будет `wrapper`.\n\n### singledispatch — одна функция, разные типы\nИногда функция должна вести себя по-разному в зависимости от **типа первого аргумента**: красиво вывести число, строку, список. Можно написать цепочку `if isinstance(...)`, но её приходится править при каждом новом типе. `@singledispatch` превращает функцию в «обобщённую»: основная реализация срабатывает по умолчанию, а для конкретных типов регистрируются отдельные реализации.\n\n```python\nfrom functools import singledispatch\n\n@singledispatch\ndef describe(x):\n    return f\"что-то: {x}\"            # реализация по умолчанию\n\n@describe.register\ndef _(x: int):\n    return f\"целое {x}\"\n\n@describe.register\ndef _(x: list):\n    return f\"список из {len(x)} элементов\"\n\n@describe.register(str)              # тип можно указать и аргументом\ndef _(x):\n    return f\"строка «{x}»\"\n\nprint(describe(5))        # целое 5\nprint(describe([1, 2]))   # список из 2 элементов\nprint(describe(\"hi\"))     # строка «hi»\nprint(describe(2.5))      # что-то: 2.5\nprint(describe(True))     # целое True  ← bool — подкласс int!\n```\n\nКак это работает:\n\n- выбор реализации идёт по типу **только первого** аргумента;\n- тип берётся из аннотации первого параметра (`x: int`) или из аргумента `register(str)`;\n- учитывается наследование: для `bool` подходит реализация `int`, потому что `bool` — подкласс `int`. Если нужно иначе — зарегистрируйте `bool` отдельно, более точный тип победит;\n- имя `_` для реализаций — соглашение: вызываются они не по имени, а через основную функцию;\n- `describe.registry` — словарь «тип → реализация», `describe.dispatch(float)` показывает, какая реализация сработает.\n\nДля методов класса есть аналог `functools.singledispatchmethod` — он выбирает реализацию по типу первого аргумента после `self`.\n\n### total_ordering (повторение)\nДекоратор класса `@total_ordering` (урок 7-3) достраивает недостающие методы сравнения: достаточно определить `__eq__` и один из `__lt__`, `__le__`, `__gt__`, `__ge__`.\n\n```python\nfrom functools import total_ordering\n\n@total_ordering\nclass Version:\n    def __init__(self, text):\n        self.parts = tuple(int(p) for p in text.split(\".\"))\n\n    def __eq__(self, other):\n        return self.parts == other.parts\n\n    def __lt__(self, other):\n        return self.parts < other.parts\n\nprint(Version(\"1.10\") > Version(\"1.9\"))    # True — 10 > 9 как числа\nprint(Version(\"2.0\") <= Version(\"2.0\"))    # True — достроено из __lt__ и __eq__\n```\n\n### cmp_to_key — старая функция сравнения как key\nИногда порядок проще описать функцией сравнения «двух элементов»: вернуть отрицательное число, если `a` должно идти раньше, положительное — если позже, 0 — если всё равно. `sorted` принимает только `key`, и `cmp_to_key` переводит одно в другое. Классический пример — составить из чисел наибольшее число:\n\n```python\nfrom functools import cmp_to_key\n\ndef cmp(a, b):\n    if a + b > b + a:\n        return -1\n    if a + b < b + a:\n        return 1\n    return 0\n\nnums = [\"3\", \"30\", \"34\", \"5\", \"9\"]\nprint(\"\".join(sorted(nums, key=cmp_to_key(cmp))))   # 9534330\n```\n\n## operator\nМодуль `operator` содержит функции, соответствующие операторам языка. Зачем они нужны, если есть `lambda`? Они короче, быстрее (написаны на C) и сразу говорят, что происходит.\n\n### Операторы как функции\n- арифметика: `add(a, b)` = `a + b`, `sub`, `mul`, `truediv`, `floordiv`, `mod`, `pow`, `neg`;\n- сравнения: `eq`, `ne`, `lt`, `le`, `gt`, `ge`;\n- логика и прочее: `not_`, `truth`, `contains(a, b)` = `b in a`, `getitem(a, i)` = `a[i]`, `concat`.\n\n```python\nimport operator\nfrom functools import reduce\n\nprint(operator.add(2, 3), operator.mul(4, 5))            # 5 20\nprint(reduce(operator.mul, range(1, 6)))                  # 120\nprint(list(map(operator.sub, [10, 20], [1, 2])))          # [9, 18]\n\nOPS = {\"+\": operator.add, \"-\": operator.sub, \"*\": operator.mul, \"/\": operator.truediv}\nprint(OPS[\"*\"](6, 7))                                     # 42\n```\n\nСловарь «символ → функция» из последнего примера — стандартный способ написать калькулятор без длинной цепочки `if/elif`.\n\n### itemgetter — достать элемент по индексу или ключу\n`itemgetter(i)` создаёт функцию, которая возвращает `obj[i]`. С несколькими аргументами `itemgetter(i, j)` возвращает кортеж `(obj[i], obj[j])` — удобно для сортировки по нескольким полям.\n\n```python\nfrom operator import itemgetter\n\nrows = [(\"Аня\", 17, 90), (\"Боря\", 16, 85), (\"Вика\", 17, 85)]\nprint(sorted(rows, key=itemgetter(2)))        # по баллу\nprint(sorted(rows, key=itemgetter(1, 0)))     # по возрасту, затем по имени\nprint(max(rows, key=itemgetter(2))[0])        # Аня\n\nusers = [{\"name\": \"Ира\", \"age\": 30}, {\"name\": \"Олег\", \"age\": 25}]\nprint([u[\"name\"] for u in sorted(users, key=itemgetter(\"age\"))])   # ['Олег', 'Ира']\n\nget_xy = itemgetter(\"x\", \"y\")\nprint(get_xy({\"x\": 1, \"y\": 2, \"z\": 3}))      # (1, 2)\n```\n\nЕсли нужно отсортировать по одному полю по убыванию, а по другому по возрастанию, удобнее `key=lambda r: (-r[2], r[0])` или две устойчивые сортировки подряд: сначала по второстепенному ключу, затем по главному с `reverse=True`.\n\n### attrgetter — достать атрибут\n`attrgetter(\"name\")` возвращает функцию `obj → obj.name`. Поддерживает несколько атрибутов и путь через точку: `attrgetter(\"address.city\")`.\n\n```python\nfrom operator import attrgetter\n\nclass Book:\n    def __init__(self, title, year):\n        self.title = title\n        self.year = year\n\nbooks = [Book(\"Б\", 2001), Book(\"А\", 2001), Book(\"В\", 1999)]\nfor b in sorted(books, key=attrgetter(\"year\", \"title\")):\n    print(b.year, b.title)\n# 1999 В / 2001 А / 2001 Б\n```\n\n### methodcaller — вызвать метод\n`methodcaller(\"имя\", *args)` создаёт функцию `obj → obj.имя(*args)`:\n\n```python\nfrom operator import methodcaller\n\nwords = [\"  Кот \", \"пёс\", \" Мышь\"]\nprint(list(map(methodcaller(\"strip\"), words)))        # ['Кот', 'пёс', 'Мышь']\nprint(list(map(methodcaller(\"count\", \"о\"), [\"ворона\", \"кит\"])))   # [2, 0]\nprint(sorted([\"b\", \"A\", \"c\"], key=methodcaller(\"lower\")))         # ['A', 'b', 'c']\n```\n\n### Когда что выбирать\n- Простое обращение к элементу, атрибуту, методу — `itemgetter`, `attrgetter`, `methodcaller`.\n- Комбинация условий или вычисление — `lambda`, она гибче.\n- Объекты `itemgetter`/`attrgetter` нельзя «дописать»: `itemgetter(1) + 1` не сработает. Если нужно преобразование, пишите `lambda`.\n\n## Всё вместе\nМодули отлично складываются друг с другом. Пример: отчёт о продажах по категориям.\n\n```python\nfrom itertools import groupby\nfrom operator import itemgetter\nfrom functools import reduce\n\nsales = [(\"фрукты\", 120), (\"овощи\", 80), (\"фрукты\", 30), (\"овощи\", 20), (\"хлеб\", 50)]\nsales.sort(key=itemgetter(0))\nfor cat, grp in groupby(sales, key=itemgetter(0)):\n    total = sum(map(itemgetter(1), grp))\n    print(cat, total)\n# овощи 100 / фрукты 150 / хлеб 50\n```\n\nЗдесь `itemgetter(0)` служит и ключом сортировки, и ключом группировки, а `map(itemgetter(1), grp)` достаёт суммы. Ни одного индекса «вручную» и ни одного вложенного цикла.\n\n## Итоги\n- `collections` — готовые контейнеры для подсчёта, группировки, очередей и именованных записей.\n- `itertools` — ленивые итераторы: бесконечные (`count`, `cycle`, `repeat`), обработка (`chain`, `islice`, `accumulate`, `takewhile`, `dropwhile`, `groupby`, `pairwise`, `batched`, `zip_longest`, `starmap`, `tee`) и комбинаторика (`product`, `permutations`, `combinations`). Итератор проходится один раз; `groupby` группирует только соседей.\n- `functools` — `reduce`, `partial`, `cache`/`lru_cache`, `wraps`, `singledispatch` (выбор реализации по типу первого аргумента), `total_ordering`, `cmp_to_key`.\n- `operator` — операторы как функции и «добытчики» `itemgetter`, `attrgetter`, `methodcaller` для `key=` и `map`.",
    "tasks": [
      {
        "q": "Сожмите строку методом RLE: каждую серию одинаковых подряд идущих символов замените символом и длиной серии. Используйте itertools.groupby. Затем выведите самую длинную серию.\n\nВходные данные:\nОдна непустая строка из строчных латинских букв (до 1000 символов).\n\nВыходные данные:\nДве строки:\n1) сжатая строка: для каждой серии подряд — символ и сразу за ним длина серии (например, aaab → a3b1);\n2) символ самой длинной серии, пробел и её длина; если таких серий несколько — берите первую слева.",
        "lang": "python",
        "solution": "from itertools import groupby\n\ns = input()\nruns = [(ch, len(list(grp))) for ch, grp in groupby(s)]\nprint(\"\".join(f\"{ch}{n}\" for ch, n in runs))\nbest = max(runs, key=lambda r: r[1])\nprint(best[0], best[1])",
        "method": "groupby без ключа группирует подряд идущие одинаковые символы. Группа — итератор, поэтому длину узнаём через len(list(grp)), причём сразу, пока не перешли к следующей группе. max с key возвращает первый из равных по ключу элементов, поэтому при равенстве длин получится самая левая серия.",
        "tests": [
          {
            "input": "aaabccdddd",
            "expected": "a3b1c2d4\nd 4"
          },
          {
            "input": "abc",
            "expected": "a1b1c1\na 1"
          },
          {
            "input": "zzzzzzzz",
            "expected": "z8\nz 8"
          }
        ]
      },
      {
        "q": "Даны изменения баланса счёта по дням. Выведите баланс после каждого дня (начальный баланс задан), минимальный баланс за всё время и сколько раз дневное изменение было больше, чем в предыдущий день. Используйте accumulate и pairwise.\n\nВходные данные:\nДве строки:\n1) целое число — начальный баланс;\n2) целые числа через пробел — изменения баланса по дням (хотя бы одно число).\n\nВыходные данные:\nТри строки:\n1) балансы после каждого дня через пробел (без начального);\n2) минимальный баланс среди всех балансов, включая начальный;\n3) количество дней, в которые изменение было строго больше изменения предыдущего дня.",
        "lang": "python",
        "solution": "from itertools import accumulate, pairwise\n\nstart = int(input())\nchanges = list(map(int, input().split()))\nhistory = list(accumulate(changes, initial=start))\nprint(*history[1:])\nprint(min(history))\nprint(sum(1 for a, b in pairwise(changes) if b > a))",
        "method": "accumulate с initial=start выдаёт сначала начальный баланс, а затем баланс после каждого дня, поэтому печатаем срез [1:], а минимум берём по всей истории. pairwise(changes) даёт пары соседних изменений (вчера, сегодня); считаем пары, где второе больше первого. Если изменение одно, пар нет и ответ 0.",
        "tests": [
          {
            "input": "100\n-30 20 -100 50",
            "expected": "70 90 -10 40\n-10\n2"
          },
          {
            "input": "0\n5",
            "expected": "5\n0\n0"
          },
          {
            "input": "10\n1 2 3 -50 4",
            "expected": "11 13 16 -34 -30\n-34\n3"
          }
        ]
      },
      {
        "q": "Найдите все пары разных позиций в списке, сумма чисел в которых равна заданному числу. Используйте itertools.combinations.\n\nВходные данные:\nДве строки:\n1) целые числа через пробел (от 2 до 50 чисел);\n2) целое число target.\n\nВыходные данные:\nДля каждой подходящей пары — строка «i j», где i < j — номера позиций (с 1), в порядке, в котором их выдаёт combinations. Последней строкой — «Пар: N», где N — количество пар.",
        "lang": "python",
        "solution": "from itertools import combinations\n\nnums = list(map(int, input().split()))\ntarget = int(input())\ncount = 0\nfor (i, a), (j, b) in combinations(enumerate(nums, 1), 2):\n    if a + b == target:\n        print(i, j)\n        count += 1\nprint(f\"Пар: {count}\")",
        "method": "combinations выбирает пары по позициям, а не по значениям, поэтому одинаковые числа в разных местах дают разные пары. Чтобы знать номера позиций, перебираем сочетания из пар (номер, число), полученных через enumerate(nums, 1), и распаковываем их прямо в заголовке цикла.",
        "tests": [
          {
            "input": "1 5 3 7 5\n10",
            "expected": "2 5\n3 4\nПар: 2"
          },
          {
            "input": "2 2 2\n4",
            "expected": "1 2\n1 3\n2 3\nПар: 3"
          },
          {
            "input": "1 2 3\n10",
            "expected": "Пар: 0"
          }
        ]
      },
      {
        "q": "Сгенерируйте все коды заданной длины из заданного набора символов (символы могут повторяться в коде) и выведите те, в которых нет двух одинаковых соседних символов. Используйте itertools.product и pairwise.\n\nВходные данные:\nДве строки:\n1) строка различных символов, отсортированных по возрастанию (от 1 до 5 символов);\n2) целое число k — длина кода (от 1 до 4).\n\nВыходные данные:\nВсе подходящие коды по одному в строке в порядке, который даёт product; последней строкой — «Всего: N».",
        "lang": "python",
        "solution": "from itertools import product, pairwise\n\nalphabet = input()\nk = int(input())\ncount = 0\nfor code in product(alphabet, repeat=k):\n    if all(a != b for a, b in pairwise(code)):\n        print(\"\".join(code))\n        count += 1\nprint(f\"Всего: {count}\")",
        "method": "product(alphabet, repeat=k) — то же самое, что k вложенных циклов по алфавиту, и раз алфавит отсортирован, коды идут по алфавиту. Условие «нет одинаковых соседей» проверяем через all по парам pairwise(code). Для k = 1 пар нет, all от пустой последовательности равен True — подходит любой код.",
        "tests": [
          {
            "input": "abc\n2",
            "expected": "ab\nac\nba\nbc\nca\ncb\nВсего: 6"
          },
          {
            "input": "01\n3",
            "expected": "010\n101\nВсего: 2"
          },
          {
            "input": "xyz\n1",
            "expected": "x\ny\nz\nВсего: 3"
          }
        ]
      },
      {
        "q": "Составьте из цифр числа (переставляя их) наименьшее и наибольшее число, которое делится на d. Число не может начинаться с нуля (кроме самого числа 0). Используйте itertools.permutations.\n\nВходные данные:\nДве строки:\n1) натуральное число без ведущих нулей, от 1 до 8 цифр;\n2) целое число d (от 1 до 1000).\n\nВыходные данные:\nДве строки: наименьшее и наибольшее подходящее число. Если подходящих нет — одна строка «Нет».",
        "lang": "python",
        "solution": "from itertools import permutations\n\ndigits = input()\nd = int(input())\nfound = set()\nfor p in permutations(digits):\n    if p[0] == \"0\" and len(p) > 1:\n        continue\n    n = int(\"\".join(p))\n    if n % d == 0:\n        found.add(n)\nif found:\n    print(min(found))\n    print(max(found))\nelse:\n    print(\"Нет\")",
        "method": "permutations перебирает все перестановки позиций цифр. Повторяющиеся цифры дают одинаковые числа, поэтому собираем их во множество. Перестановки с нулём впереди пропускаем: это не запись числа. 8 цифр — это 40 320 перестановок, перебор вполне быстрый.",
        "tests": [
          {
            "input": "1230\n5",
            "expected": "1230\n3210"
          },
          {
            "input": "2023\n7",
            "expected": "2023\n3220"
          },
          {
            "input": "135\n2",
            "expected": "Нет"
          }
        ]
      },
      {
        "q": "Раздайте задачи исполнителям по кругу: первая задача — первому исполнителю, вторая — второму и так далее, после последнего снова первому. Используйте itertools.cycle. Выведите, какие задачи достались каждому.\n\nВходные данные:\nДве строки:\n1) имена исполнителей через пробел (от 1 до 10 имён, без повторов);\n2) названия задач через пробел (от 1 до 100 слов).\n\nВыходные данные:\nДля каждого исполнителя в исходном порядке — строка «имя: задачи через запятую и пробел»; если задач не досталось — «имя: -».",
        "lang": "python",
        "solution": "from itertools import cycle\n\nworkers = input().split()\ntasks = input().split()\nplan = {w: [] for w in workers}\nfor task, who in zip(tasks, cycle(workers)):\n    plan[who].append(task)\nfor w in workers:\n    print(f\"{w}: {', '.join(plan[w]) or '-'}\")",
        "method": "cycle бесконечно повторяет список исполнителей, а zip останавливается, когда закончатся задачи, поэтому зависания нет. Словарь создаём заранее для всех исполнителей, чтобы сохранить порядок и учесть тех, кому ничего не досталось: ', '.join от пустого списка даёт пустую строку, а «или» подставляет «-».",
        "tests": [
          {
            "input": "Аня Боря Вика\nt1 t2 t3 t4 t5",
            "expected": "Аня: t1, t4\nБоря: t2, t5\nВика: t3"
          },
          {
            "input": "Ира\nа б в",
            "expected": "Ира: а, б, в"
          },
          {
            "input": "A B C D\nx1",
            "expected": "A: x1\nB: -\nC: -\nD: -"
          }
        ]
      },
      {
        "q": "Несколько строк слов нужно выложить в таблицу: сначала все слова подряд (как одну последовательность), затем разбить на строки таблицы по k слов, а последнюю неполную строку дополнить символом «-». Используйте chain.from_iterable, batched и zip_longest. Затем выведите столбцы этой таблицы.\n\nВходные данные:\nПервая строка — целые числа n и k через пробел (1 ≤ n ≤ 10, 1 ≤ k ≤ 6). Далее n строк, в каждой — слова через пробел (строка может быть пустой). Всего хотя бы одно слово.\n\nВыходные данные:\nСначала строки таблицы — слова через пробел. Затем строка «---». Затем k строк — столбцы таблицы сверху вниз, слова через пробел.",
        "lang": "python",
        "solution": "from itertools import chain, batched, zip_longest\n\nn, k = map(int, input().split())\nlines = [input().split() for _ in range(n)]\nwords = list(chain.from_iterable(lines))\nrows = list(batched(words, k))\nfor row in rows:\n    full = list(row) + [\"-\"] * (k - len(row))\n    print(*full)\nprint(\"---\")\nfor col in zip_longest(*rows, fillvalue=\"-\"):\n    print(*col)",
        "method": "chain.from_iterable склеивает списки слов в один поток, batched(words, k) режет его на кортежи по k слов (последний может быть короче — его добиваем «-»). Столбцы — это транспонирование: zip(*rows) прошёл бы только до самой короткой строки, а zip_longest идёт до самой длинной и подставляет fillvalue. Пустая входная строка даёт пустой список слов и ничего не ломает.",
        "tests": [
          {
            "input": "2 3\nкот пёс\nмышь слон ёж",
            "expected": "кот пёс мышь\nслон ёж -\n---\nкот слон\nпёс ёж\nмышь -"
          },
          {
            "input": "3 2\na\n\nb c d e",
            "expected": "a b\nc d\ne -\n---\na c e\nb d -"
          },
          {
            "input": "1 4\nодин",
            "expected": "один - - -\n---\nодин"
          }
        ]
      },
      {
        "q": "Реализуйте калькулятор выражений вида «число оператор число оператор число …», который считает строго слева направо (без приоритета операций). Используйте словарь операторов из модуля operator и functools.reduce. Дополнительно выведите сумму, произведение и НОД всех чисел выражения.\n\nВходные данные:\nОдна строка: целые неотрицательные числа и операторы + - * //, разделённые пробелами (от 1 до 10 чисел; делитель в // не равен 0; хотя бы одно число не равно 0).\n\nВыходные данные:\nЧетыре строки:\n1) результат вычисления слева направо;\n2) сумма всех чисел;\n3) произведение всех чисел;\n4) наибольший общий делитель всех чисел.",
        "lang": "python",
        "solution": "import math\nimport operator\nfrom functools import reduce\n\nOPS = {\"+\": operator.add, \"-\": operator.sub,\n       \"*\": operator.mul, \"//\": operator.floordiv}\n\ntokens = input().split()\nnums = list(map(int, tokens[::2]))\nops = tokens[1::2]\n\ndef step(acc, pair):\n    op, x = pair\n    return OPS[op](acc, x)\n\nprint(reduce(step, zip(ops, nums[1:]), nums[0]))\nprint(reduce(operator.add, nums, 0))\nprint(reduce(operator.mul, nums, 1))\nprint(reduce(math.gcd, nums))",
        "method": "Числа стоят на чётных местах, операторы — на нечётных, срезы [::2] и [1::2] разделяют их. reduce начинает с первого числа (initial) и для каждой пары (оператор, следующее число) применяет функцию из словаря — это и есть счёт слева направо. operator.add и operator.mul заменяют лямбды, а math.gcd — функция двух аргументов, поэтому её тоже можно сворачивать через reduce.",
        "tests": [
          {
            "input": "2 + 3 * 4",
            "expected": "20\n9\n24\n1"
          },
          {
            "input": "100 // 7 - 2",
            "expected": "12\n109\n1400\n1"
          },
          {
            "input": "12 * 18 + 30",
            "expected": "246\n60\n6480\n6"
          }
        ]
      },
      {
        "q": "Напишите обобщённую функцию show(value) на основе functools.singledispatch, которая по-разному описывает значения разных типов. Значения приходят в формате JSON, по одному в строке (разберите их через json.loads).\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк, в каждой — одно значение JSON: целое или дробное число, строка, true/false, null, список или объект.\n\nВыходные данные:\nДля каждого значения строка по правилам:\n- целое: «int: значение»;\n- логическое: «bool: да» или «bool: нет»;\n- дробное: «float: значение с 2 знаками после запятой»;\n- строка: «str: длина N»;\n- список: «list: [описания элементов через «; »]» — каждый элемент описывается той же функцией;\n- объект (словарь): «dict: ключи через запятую в алфавитном порядке»;\n- null и всё прочее: «другое».",
        "lang": "python",
        "solution": "import json\nfrom functools import singledispatch\n\n@singledispatch\ndef show(value):\n    return \"другое\"\n\n@show.register\ndef _(value: int):\n    return f\"int: {value}\"\n\n@show.register\ndef _(value: bool):\n    return \"bool: да\" if value else \"bool: нет\"\n\n@show.register\ndef _(value: float):\n    return f\"float: {value:.2f}\"\n\n@show.register\ndef _(value: str):\n    return f\"str: длина {len(value)}\"\n\n@show.register\ndef _(value: list):\n    return \"list: [\" + \"; \".join(show(x) for x in value) + \"]\"\n\n@show.register\ndef _(value: dict):\n    return \"dict: \" + \",\".join(sorted(value))\n\nn = int(input())\nfor _ in range(n):\n    print(show(json.loads(input())))",
        "method": "singledispatch выбирает реализацию по типу первого аргумента. bool — подкласс int, поэтому без отдельной регистрации true попало бы в реализацию для int; регистрация bool даёт более точное совпадение. Реализация для списка рекурсивно вызывает саму show — обобщённая функция сама разберётся с типом каждого элемента. Для None своей реализации нет, срабатывает базовая.",
        "tests": [
          {
            "input": "4\n42\n3.14159\n\"привет\"\ntrue",
            "expected": "int: 42\nfloat: 3.14\nstr: длина 6\nbool: да"
          },
          {
            "input": "3\nnull\n[1, false, \"ab\"]\n{\"b\": 1, \"a\": 2}",
            "expected": "другое\nlist: [int: 1; bool: нет; str: длина 2]\ndict: a,b"
          },
          {
            "input": "2\n[]\n-7",
            "expected": "list: []\nint: -7"
          }
        ]
      },
      {
        "q": "Дан список сотрудников. Отсортируйте его по отделу, внутри отдела — по убыванию зарплаты, при равной зарплате — по имени. Затем для каждого отдела выведите сумму зарплат и самого высокооплачиваемого. Используйте operator.itemgetter (или attrgetter) и itertools.groupby.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 50). Далее n строк вида «имя отдел зарплата» (имя и отдел — слова, зарплата — целое число).\n\nВыходные данные:\nСначала n строк отсортированного списка в формате «отдел имя зарплата». Затем строка «---». Затем для каждого отдела в алфавитном порядке строка «отдел: сумма=S, лучший=имя» (лучший — первый в отсортированном списке отдела).",
        "lang": "python",
        "solution": "from itertools import groupby\nfrom operator import itemgetter\n\nn = int(input())\nstaff = []\nfor _ in range(n):\n    name, dept, salary = input().split()\n    staff.append((name, dept, int(salary)))\n\nstaff.sort(key=itemgetter(0))\nstaff.sort(key=itemgetter(2), reverse=True)\nstaff.sort(key=itemgetter(1))\nfor name, dept, salary in staff:\n    print(dept, name, salary)\nprint(\"---\")\nfor dept, grp in groupby(staff, key=itemgetter(1)):\n    rows = list(grp)\n    total = sum(map(itemgetter(2), rows))\n    print(f\"{dept}: сумма={total}, лучший={rows[0][0]}\")",
        "method": "Сортировка в Python устойчивая, поэтому несколько сортировок подряд от второстепенного ключа к главному дают сортировку по нескольким ключам с разным направлением: сначала по имени, потом по убыванию зарплаты, потом по отделу. itemgetter(i) заменяет lambda r: r[i]. После сортировки по отделу groupby собирает каждый отдел целиком; группу сразу превращаем в список, потому что она нужна дважды (для суммы и для лучшего).",
        "tests": [
          {
            "input": "5\nАня ИТ 200\nБоря Продажи 150\nВика ИТ 250\nГлеб ИТ 200\nДаша Продажи 150",
            "expected": "ИТ Вика 250\nИТ Аня 200\nИТ Глеб 200\nПродажи Боря 150\nПродажи Даша 150\n---\nИТ: сумма=650, лучший=Вика\nПродажи: сумма=300, лучший=Боря"
          },
          {
            "input": "1\nОлег Склад 90",
            "expected": "Склад Олег 90\n---\nСклад: сумма=90, лучший=Олег"
          },
          {
            "input": "3\nb x 5\na y 5\nc x 7",
            "expected": "x c 7\nx b 5\ny a 5\n---\nx: сумма=12, лучший=c\ny: сумма=5, лучший=a"
          }
        ]
      }
    ],
    "quiz": [
      {
        "q": "Что выведет код?\n\nfrom itertools import groupby\nprint([k for k, g in groupby(\"aabbbac\")])",
        "o": [
          "['a', 'b', 'c']",
          "['a', 'b', 'a', 'c']",
          "['aa', 'bbb', 'a', 'c']",
          "[2, 3, 1, 1]"
        ],
        "a": 1,
        "e": "groupby объединяет только подряд идущие одинаковые элементы, поэтому буква a даёт две отдельные группы."
      },
      {
        "q": "Что выведет код?\n\nfrom itertools import chain\nit = chain([1, 2], [3])\nprint(list(it), list(it))",
        "o": [
          "[1, 2, 3] [1, 2, 3]",
          "[[1, 2], [3]] []",
          "Ошибку StopIteration",
          "[1, 2, 3] []"
        ],
        "a": 3,
        "e": "chain возвращает итератор, а итератор проходится только один раз: второй list получает уже исчерпанный итератор."
      },
      {
        "q": "Чем takewhile(pred, it) отличается от filter(pred, it)?",
        "o": [
          "takewhile останавливается на первом элементе, для которого условие ложно, и дальше ничего не выдаёт",
          "Ничем",
          "takewhile возвращает список, а filter — итератор",
          "takewhile проверяет условие только у первого элемента"
        ],
        "a": 0,
        "e": "filter просматривает все элементы, а takewhile берёт префикс, пока условие истинно. Поэтому takewhile работает и с бесконечными итераторами."
      },
      {
        "q": "Что выведет код?\n\nfrom itertools import accumulate\nprint(list(accumulate([2, 5, 1, 7], max)))",
        "o": [
          "[7]",
          "[2, 7, 8, 15]",
          "[2, 5, 5, 7]",
          "[2, 5, 1, 7]"
        ],
        "a": 2,
        "e": "accumulate выдаёт все промежуточные результаты: максимум на каждый момент — 2, 5, 5, 7."
      },
      {
        "q": "Сколько элементов выдаст combinations(range(5), 2)?",
        "o": [
          "25",
          "20",
          "10",
          "5"
        ],
        "a": 2,
        "e": "Сочетания из 5 по 2: 5·4/2 = 10. Упорядоченных пар (permutations) было бы 20, а product с повтором — 25."
      },
      {
        "q": "Чем zip_longest отличается от zip?",
        "o": [
          "Работает только со строками",
          "Идёт до самого длинного входа и заполняет недостающее значением fillvalue",
          "Возвращает список, а не итератор",
          "Склеивает входы один за другим"
        ],
        "a": 1,
        "e": "zip останавливается на самом коротком входе, zip_longest — на самом длинном; по умолчанию fillvalue равен None."
      },
      {
        "q": "Что выведет код?\n\nfrom functools import partial\npow2 = partial(pow, exp=2)\nprint(pow2(7))",
        "o": [
          "128",
          "14",
          "TypeError",
          "49"
        ],
        "a": 3,
        "e": "partial зафиксировал именованный аргумент exp=2, поэтому pow2(7) — это pow(7, exp=2) = 49."
      },
      {
        "q": "Функция f объявлена через @singledispatch, отдельно зарегистрированы реализации для int и для str. Какая реализация сработает для f(True)?",
        "o": [
          "Для int, потому что bool — подкласс int",
          "Базовая (по умолчанию)",
          "Для str",
          "Будет TypeError"
        ],
        "a": 0,
        "e": "singledispatch учитывает наследование: для bool ищется самый близкий зарегистрированный тип по цепочке классов, это int."
      },
      {
        "q": "Что вернёт operator.itemgetter(2, 0)(\"абвг\")?",
        "o": [
          "'ва'",
          "('в', 'а')",
          "['в', 'а']",
          "'в'"
        ],
        "a": 1,
        "e": "itemgetter с несколькими аргументами возвращает кортеж из соответствующих элементов: (obj[2], obj[0])."
      },
      {
        "q": "Какая запись равносильна sorted(books, key=lambda b: (b.year, b.title))?",
        "o": [
          "sorted(books, key=itemgetter(\"year\", \"title\"))",
          "sorted(books, key=methodcaller(\"year\", \"title\"))",
          "sorted(books, key=attrgetter(\"year\", \"title\"))",
          "sorted(books, key=attrgetter(\"year\").title)"
        ],
        "a": 2,
        "e": "attrgetter достаёт атрибуты объекта, с несколькими именами — кортеж атрибутов. itemgetter работает с индексами и ключами, methodcaller вызывает метод."
      }
    ]
  },
  {
    "id": "pya-17-8",
    "body": "## Где мы находимся\nВ этом уроке — три модуля, без которых не обходится ни одна «взрослая» программа, работающая из командной строки или на сервере:\n\n- `logging` — журналирование: сообщения о работе программы с уровнем важности, именем источника и единым форматом, которые можно выводить на экран, в файл или куда угодно ещё;\n- `argparse` — разбор аргументов командной строки: `python backup.py /data --verbose --keep 5`;\n- `subprocess` — запуск других программ из Python: `git`, `ffmpeg`, архиваторов, системных утилит.\n\n> Важно для задач. Программы в приложении выполняются в браузере, где нет командной строки и нельзя запускать другие процессы. Поэтому аргументы командной строки в задачах приходят обычной строкой во входных данных, а `subprocess` разбирается в теории и в задачах без автопроверки. Кроме того, все запуски идут в одном интерпретаторе, поэтому настройки `logging` в задачах нужно **убирать за собой** (ниже показано как).\n\n## logging\n### Зачем логирование, если есть print\n`print` годится для учебных программ, но в реальном приложении его не хватает:\n\n- нельзя одной настройкой отключить отладочные сообщения и оставить только ошибки;\n- непонятно, из какого модуля и когда пришло сообщение;\n- нельзя одновременно писать на экран и в файл, а ошибки ещё и отправлять администратору;\n- `print` пишет в стандартный вывод и смешивается с полезным результатом программы.\n\nМодуль `logging` решает всё это. Код вызывает `logger.info(\"...\")`, а **куда** и **в каком виде** попадёт сообщение, решает настройка, которую можно поменять, не трогая остальной код.\n\n### Уровни\nУ каждого сообщения есть уровень важности. Уровни — это числа:\n\n- `DEBUG` (10) — подробности для отладки;\n- `INFO` (20) — обычные события: «сервер запущен», «файл обработан»;\n- `WARNING` (30) — что-то подозрительное, но работа продолжается (уровень по умолчанию);\n- `ERROR` (40) — ошибка: операция не выполнена;\n- `CRITICAL` (50) — программа дальше работать не может.\n\nУ логгера и у обработчика есть порог: сообщения ниже порога отбрасываются. Если порог `WARNING`, то `debug` и `info` молча пропадают.\n\n### Быстрый старт: basicConfig\nСамый простой способ — функции модуля и `basicConfig`, которая настраивает **корневой** логгер:\n\n```python\nimport logging\n\nlogging.basicConfig(level=logging.INFO, format=\"%(levelname)s: %(message)s\")\nlogging.debug(\"не видно — ниже порога\")\nlogging.info(\"Старт\")            # INFO: Старт\nlogging.warning(\"Мало места\")    # WARNING: Мало места\n```\n\nНюансы `basicConfig`: она срабатывает только **один раз** — если у корневого логгера уже есть обработчики, повторный вызов ничего не делает (кроме вызова с `force=True`). По умолчанию сообщения идут в `sys.stderr`, а не в `sys.stdout`. Для учебных скриптов это удобно, но в библиотеках и больших программах используют собственные логгеры.\n\n### Логгеры, обработчики, форматтеры\nСистема логирования состоит из трёх видов объектов:\n\n- **Logger** (логгер) — то, через что код пишет сообщения. Получают его по имени: `logging.getLogger(\"shop.cart\")`. Один и тот же вызов с тем же именем всегда возвращает **один и тот же** объект;\n- **Handler** (обработчик) — куда отправлять: `StreamHandler` (поток, например `sys.stdout`), `FileHandler` (файл), `RotatingFileHandler` (файл с ротацией по размеру) и другие. У логгера может быть несколько обработчиков, у каждого свой уровень;\n- **Formatter** (форматтер) — как превратить запись в строку. Шаблон использует поля записи в старом %-стиле.\n\nПолезные поля шаблона: `%(levelname)s` — имя уровня, `%(name)s` — имя логгера, `%(message)s` — текст, `%(asctime)s` — время, `%(lineno)d` — номер строки, `%(funcName)s` — имя функции, `%(module)s` — модуль.\n\n```python\nimport logging\nimport sys\n\nlogger = logging.getLogger(\"shop\")\nlogger.setLevel(logging.DEBUG)                # порог логгера\n\nhandler = logging.StreamHandler(sys.stdout)   # выводить в стандартный вывод\nhandler.setLevel(logging.INFO)                # порог обработчика\nhandler.setFormatter(logging.Formatter(\"[%(levelname)s] %(name)s: %(message)s\"))\nlogger.addHandler(handler)\nlogger.propagate = False                      # не передавать записи наверх, корневому логгеру\n\nlogger.debug(\"подробности\")       # отброшено обработчиком (DEBUG < INFO)\nlogger.info(\"заказ принят\")       # [INFO] shop: заказ принят\nlogger.error(\"оплата не прошла\")  # [ERROR] shop: оплата не прошла\n\nlogger.removeHandler(handler)     # уборка: снять обработчик\n```\n\nСообщение проходит два фильтра: сначала уровень логгера, потом уровень каждого обработчика. В реальной программе в шаблон обычно добавляют `%(asctime)s`; в задачах время не используется — оно каждый раз разное.\n\n### Иерархия имён и propagate\nИмена логгеров с точками образуют дерево: `shop.cart` — потомок `shop`, а `shop` — потомок корневого логгера. Запись, созданная в `shop.cart`, обрабатывается его собственными обработчиками, а затем **поднимается** (propagate) к обработчикам родителей. Поэтому обычно обработчик вешают один раз на верхний логгер приложения, а модули просто делают:\n\n```python\nlogger = logging.getLogger(__name__)   # имя модуля: \"shop.cart\", \"shop.db\"...\n```\n\nУровень `NOTSET` (0) у логгера означает «взять уровень у ближайшего предка» — это и есть уровень по умолчанию у всех логгеров, кроме корневого. Узнать действующий порог можно методом `getEffectiveLevel()`, а проверить, пройдёт ли сообщение, — `isEnabledFor(logging.DEBUG)`.\n\n```python\nimport logging, sys\n\napp = logging.getLogger(\"app\")\nh = logging.StreamHandler(sys.stdout)\nh.setFormatter(logging.Formatter(\"%(name)s | %(message)s\"))\napp.addHandler(h)\napp.setLevel(logging.INFO)\napp.propagate = False\n\ndb = logging.getLogger(\"app.db\")\ndb.info(\"подключение\")          # app.db | подключение — дошло через родителя\nprint(db.getEffectiveLevel())   # 20 — унаследован от app\n\napp.removeHandler(h)\n```\n\nТипичная ошибка — повесить обработчик и на дочерний, и на родительский логгер: сообщение выведется дважды. Вторая типичная ошибка — добавлять обработчик при каждом вызове функции: после трёх вызовов каждое сообщение печатается трижды.\n\n### Ленивое форматирование\nАргументы сообщения лучше передавать отдельно, а не через f-строку:\n\n```python\nlogger.debug(\"Пользователь %s купил %d товаров\", name, count)\n```\n\nСтрока соберётся, только если сообщение действительно будет выведено. С f-строкой форматирование выполняется всегда, даже когда отладка выключена. Кроме того, инструменты сбора логов могут группировать сообщения по одинаковому шаблону.\n\n### Логирование исключений\nВнутри `except` используйте `logger.exception(\"текст\")`: это сообщение уровня `ERROR`, к которому автоматически добавляется трассировка (traceback) исключения. Аналог для любого уровня — параметр `exc_info=True`.\n\n```python\ntry:\n    1 / 0\nexcept ZeroDivisionError:\n    logger.exception(\"Не удалось посчитать\")   # ERROR + полный traceback\n```\n\n### Фильтры и свои обработчики\nПомимо уровня, обработчику или логгеру можно добавить **фильтр** — функцию, получающую запись (`LogRecord`) и возвращающую истину, если запись нужно пропустить дальше:\n\n```python\nhandler.addFilter(lambda record: \"пароль\" not in record.getMessage())\n```\n\nМожно написать и свой обработчик: унаследоваться от `logging.Handler` и переопределить метод `emit(record)`. Например, собирать записи в список для тестов. Для тестов в `unittest` есть готовый `self.assertLogs(\"app\", level=\"INFO\")`.\n\n```python\nclass ListHandler(logging.Handler):\n    def __init__(self):\n        super().__init__()\n        self.records = []\n\n    def emit(self, record):\n        self.records.append(self.format(record))\n```\n\n### Настройка словарём и уборка\nВ больших приложениях логирование настраивают одним словарём через `logging.config.dictConfig(...)` (форматтеры, обработчики, логгеры с уровнями) — подробнее об этом в уроке 18-4.\n\nЕсли программа сама добавила обработчик, а интерпретатор продолжит работать (тесты, интерактивная среда, это приложение), обработчик нужно снять, иначе следующий запуск получит дублирующиеся сообщения. Надёжный шаблон — `try/finally`:\n\n```python\nlogger = logging.getLogger(\"task\")\nhandler = logging.StreamHandler(sys.stdout)\nlogger.addHandler(handler)\ntry:\n    ...   # работа программы\nfinally:\n    logger.removeHandler(handler)\n    logger.setLevel(logging.NOTSET)   # вернуть уровень по умолчанию\n```\n\n### Советы по logging\n- В модулях: `logger = logging.getLogger(__name__)`, настройку обработчиков делайте один раз в точке входа программы.\n- Не пишите пароли и персональные данные в логи.\n- Используйте уровни осмысленно: `INFO` — то, что полезно видеть в обычной работе, `DEBUG` — для разбора проблем.\n- Стандартный вывод оставьте для результата программы, а диагностику отправляйте в `stderr` или файл.\n\n## argparse\n### Аргументы командной строки и sys.argv\nКогда программу запускают командой `python resize.py photo.jpg --width 800 -q`, всё после имени скрипта попадает в список `sys.argv` (урок 17-4): `['resize.py', 'photo.jpg', '--width', '800', '-q']`. Разбирать его вручную утомительно: нужно проверять типы, значения по умолчанию, обязательность, писать справку. Модуль `argparse` делает это по описанию.\n\n### Создание парсера и разбор\n```python\nimport argparse\n\nparser = argparse.ArgumentParser(prog=\"resize\", description=\"Уменьшение картинок\")\nparser.add_argument(\"file\")                                   # позиционный, обязательный\nparser.add_argument(\"--width\", type=int, default=1024)        # необязательный с типом\nparser.add_argument(\"-q\", \"--quiet\", action=\"store_true\")     # флаг\n\nargs = parser.parse_args([\"photo.jpg\", \"--width\", \"800\", \"-q\"])\nprint(args.file, args.width, args.quiet)   # photo.jpg 800 True\nprint(args)   # Namespace(file='photo.jpg', width=800, quiet=True)\n```\n\n`parse_args()` без аргументов берёт `sys.argv[1:]`. В тестах и в наших задачах список передают явно: `parser.parse_args(line.split())` — это удобно и для проверки парсера.\n\nРезультат — объект `Namespace`, значения лежат в атрибутах. Имя атрибута берётся из длинного имени опции без дефисов, а дефисы внутри заменяются подчёркиванием: `--dry-run` → `args.dry_run`. Через `vars(args)` можно получить обычный словарь.\n\n### Позиционные и необязательные аргументы\n- **Позиционные** (`\"file\"`) — без дефиса, обязательны, определяются по порядку;\n- **Опции** (`\"--width\"`, короткая форма `\"-w\"`) — с дефисами, в любом порядке, по умолчанию необязательные (`default=None`). Значение пишется через пробел или знак равенства: `--width 800` и `--width=800` равносильны.\n\nОпцию можно сделать обязательной (`required=True`), но обычно обязательное — это позиционный аргумент.\n\n### type, default, choices, help\n- `type=int` (или `float`, или любая функция строка → значение) — преобразование; при неудаче парсер сообщает об ошибке;\n- `default=...` — значение, если опции нет;\n- `choices=[...]` — допустимые значения;\n- `help=\"...\"` — текст для автоматической справки `-h/--help`;\n- `metavar` и `dest` — имя в справке и имя атрибута.\n\n### action: флаги, счётчики, списки\n- `action=\"store_true\"` / `\"store_false\"` — флаг без значения;\n- `action=\"count\"` — сколько раз указан флаг: `-vvv` → 3 (часто для уровня подробности логов);\n- `action=\"append\"` — опцию можно повторять, значения собираются в список: `--tag a --tag b` → `['a', 'b']`;\n- `action=\"store_const\", const=...` — записать заранее заданное значение.\n\n### nargs — несколько значений\n- `nargs=\"+\"` — одно или больше значений (список);\n- `nargs=\"*\"` — ноль или больше;\n- `nargs=\"?\"` — необязательный (для позиционного — можно не указывать, тогда `default`);\n- `nargs=2` — ровно два значения.\n\n```python\nimport argparse\n\np = argparse.ArgumentParser(prog=\"calc\")\np.add_argument(\"op\", choices=[\"sum\", \"max\"])\np.add_argument(\"nums\", type=int, nargs=\"+\")\np.add_argument(\"-v\", \"--verbose\", action=\"count\", default=0)\np.add_argument(\"--tag\", action=\"append\", default=[])\n\na = p.parse_args(\"sum 1 2 3 -vv --tag x --tag y\".split())\nprint(a.op, a.nums, a.verbose, a.tag)   # sum [1, 2, 3] 2 ['x', 'y']\n```\n\n### Взаимоисключающие опции и подкоманды\n`parser.add_mutually_exclusive_group()` создаёт группу, из которой можно указать только одну опцию (`--json` или `--csv`). Подкоманды, как у `git commit` / `git push`, делают через `parser.add_subparsers(dest=\"command\")`: у каждой подкоманды свой набор аргументов.\n\n```python\np = argparse.ArgumentParser(prog=\"todo\")\nsub = p.add_subparsers(dest=\"command\", required=True)\nadd = sub.add_parser(\"add\")\nadd.add_argument(\"text\")\ndone = sub.add_parser(\"done\")\ndone.add_argument(\"id\", type=int)\n\nprint(p.parse_args([\"add\", \"купить хлеб\"]))   # Namespace(command='add', text='купить хлеб')\nprint(p.parse_args([\"done\", \"3\"]))            # Namespace(command='done', id=3)\n```\n\n### Ошибки разбора и exit_on_error\nПо умолчанию при ошибке (неизвестная опция, неверный тип, нет обязательного аргумента) парсер печатает краткую справку и сообщение в `stderr` и **завершает программу** через `sys.exit(2)`. Для консольной утилиты это правильное поведение, но в тестах и внутри других программ неудобно.\n\nПараметр `exit_on_error=False` (Python 3.9+) просит парсер вместо выхода выбрасывать исключение `argparse.ArgumentError`, которое можно поймать:\n\n```python\np = argparse.ArgumentParser(prog=\"app\", exit_on_error=False)\np.add_argument(\"--count\", type=int)\ntry:\n    p.parse_args([\"--count\", \"abc\"])\nexcept argparse.ArgumentError:\n    print(\"Ошибка: --count должно быть целым числом\")\n```\n\nВ задачах этого урока парсер создаётся с `exit_on_error=False`, а ошибки ловятся и выводятся своим текстом: точная формулировка сообщений `argparse` отличается в разных версиях Python. Полезно знать и `parse_known_args()`: он возвращает пару (разобранное, список нераспознанных аргументов) вместо ошибки на незнакомых опциях.\n\n### Типичные ошибки argparse\n- Писать `args.dry-run` — правильное имя атрибута `args.dry_run`.\n- Забыть `type=int` и потом складывать строки.\n- Ставить `default` со списком для `action=\"append\"` и ожидать, что значения по умолчанию заменятся: они **дополняются**.\n- Смешивать `nargs=\"+\"` у позиционного аргумента с другими позиционными — парсер может разобрать не так, как вы ожидали.\n\n## subprocess\n### Что это и зачем\nМодуль `subprocess` запускает **другие программы** (процессы) и общается с ними: передаёт аргументы, ввод, получает вывод и код возврата. Так Python-скрипт может вызвать `git`, архиватор, конвертер видео или любую утилиту. В браузере (и в этом приложении) запускать процессы нельзя, поэтому примеры ниже — для вашего компьютера.\n\n### subprocess.run — основной способ\n```python\nimport subprocess\n\nresult = subprocess.run([\"python\", \"--version\"], capture_output=True, text=True)\nprint(result.returncode)   # 0 — успех\nprint(result.stdout)       # Python 3.12.x\n```\n\nГлавные параметры `run`:\n\n- первый аргумент — **список**: программа и её аргументы по отдельности. Никаких кавычек и экранирования не нужно;\n- `capture_output=True` — перехватить `stdout` и `stderr` (иначе они идут прямо в консоль);\n- `text=True` — получать строки вместо `bytes` (можно указать `encoding=\"utf-8\"`);\n- `input=\"...\"` — передать данные на стандартный ввод процесса;\n- `check=True` — если код возврата не 0, выбросить `subprocess.CalledProcessError`;\n- `timeout=5` — ограничение по времени, при превышении `subprocess.TimeoutExpired`;\n- `cwd=\"папка\"` — рабочая папка процесса, `env={...}` — переменные окружения.\n\nРезультат — объект `CompletedProcess` с полями `args`, `returncode`, `stdout`, `stderr`. Код возврата 0 по соглашению означает успех, любой другой — ошибку.\n\n```python\nimport subprocess\n\ntry:\n    r = subprocess.run([\"git\", \"status\", \"--short\"], capture_output=True,\n                       text=True, check=True, timeout=10)\n    changed = r.stdout.splitlines()\n    print(\"Изменённых файлов:\", len(changed))\nexcept FileNotFoundError:\n    print(\"git не установлен\")\nexcept subprocess.CalledProcessError as e:\n    print(\"git завершился с кодом\", e.returncode, e.stderr)\nexcept subprocess.TimeoutExpired:\n    print(\"git не ответил за 10 секунд\")\n```\n\n### shell=True и безопасность\nМожно передать одну строку и `shell=True` — тогда команду выполнит командная оболочка (`sh` или `cmd.exe`), и заработают конвейеры `|`, перенаправления `>` и подстановки. Но если в строку попадают данные от пользователя, это **дыра**: имя файла `x; rm -rf ~` выполнит вторую команду. Правило:\n\n- по умолчанию — список аргументов без оболочки;\n- если оболочка действительно нужна — экранируйте каждое пользовательское значение через `shlex.quote`;\n- чтобы разбить готовую командную строку на список так же, как это делает оболочка, используйте `shlex.split`.\n\n```python\nimport shlex\n\nprint(shlex.split('cp \"my file.txt\" backup/'))   # ['cp', 'my file.txt', 'backup/']\nprint(shlex.quote(\"x; rm -rf ~\"))                  # 'x; rm -rf ~'\nprint(shlex.join([\"echo\", \"a b\", \"c\"]))           # echo 'a b' c\n```\n\nМодуль `shlex` работает со строками и не запускает процессов, поэтому его можно пробовать и в приложении.\n\n### Popen — потоковая работа\n`run` ждёт завершения процесса. Если нужно читать вывод по мере появления, работать с долгим процессом или соединять процессы конвейером, используют класс `subprocess.Popen`:\n\n```python\nimport subprocess\n\nwith subprocess.Popen([\"ping\", \"-c\", \"3\", \"example.com\"],\n                      stdout=subprocess.PIPE, text=True) as proc:\n    for line in proc.stdout:          # строки приходят по мере работы ping\n        print(\"->\", line.rstrip())\nprint(\"код:\", proc.returncode)\n```\n\nУ `Popen` есть `communicate(input, timeout)` (отправить ввод и дождаться вывода), `wait()`, `poll()` (завершился ли), `terminate()` и `kill()`. Для простых случаев есть короткие функции `subprocess.check_output([...])` (вернуть вывод или выбросить ошибку) и `subprocess.call([...])` (вернуть код), но `run` покрывает почти всё.\n\n### Типичные ошибки subprocess\n- Передавать строку `\"ls -l\"` без `shell=True`: Python будет искать программу с именем `ls -l` и выбросит `FileNotFoundError`. Нужен список `[\"ls\", \"-l\"]`.\n- Забыть `text=True` и сравнивать `bytes` со строкой.\n- Не проверять `returncode` (или не ставить `check=True`) — ошибки внешней программы останутся незамеченными.\n- Использовать `stdout=PIPE` у `Popen` и не читать вывод: при большом объёме буфер переполнится и процесс зависнет. Используйте `communicate()`.\n- Вызывать системные команды для того, что умеет стандартная библиотека: копировать файлы через `shutil`, искать через `pathlib`, а не через `cp` и `find` — так код переносим между ОС.\n\n## Всё вместе\nТипичный каркас утилиты командной строки:\n\n```python\nimport argparse\nimport logging\nimport subprocess\nimport sys\n\nlog = logging.getLogger(\"backup\")\n\ndef main(argv=None):\n    p = argparse.ArgumentParser(prog=\"backup\")\n    p.add_argument(\"src\")\n    p.add_argument(\"dst\")\n    p.add_argument(\"-v\", \"--verbose\", action=\"count\", default=0)\n    args = p.parse_args(argv)\n\n    logging.basicConfig(level=logging.DEBUG if args.verbose else logging.INFO,\n                        format=\"%(asctime)s %(levelname)s %(name)s: %(message)s\")\n    log.info(\"Копирую %s -> %s\", args.src, args.dst)\n    r = subprocess.run([\"rsync\", \"-a\", args.src, args.dst], capture_output=True, text=True)\n    if r.returncode != 0:\n        log.error(\"rsync упал: %s\", r.stderr.strip())\n        return 1\n    log.info(\"Готово\")\n    return 0\n\nif __name__ == \"__main__\":\n    sys.exit(main())\n```\n\n`main(argv=None)` удобно тестировать: в тесте передают список аргументов, а при запуске из консоли `parse_args(None)` берёт `sys.argv[1:]`. Код возврата `main` уходит в `sys.exit` и становится кодом возврата процесса.\n\n## Итоги\n- `logging`: уровни DEBUG < INFO < WARNING < ERROR < CRITICAL; логгер (`getLogger(имя)`) → обработчики (`StreamHandler`, `FileHandler`) → форматтер (`%(levelname)s`, `%(name)s`, `%(message)s`). Иерархия имён через точку и `propagate`. Ленивое форматирование `logger.info(\"%s\", x)`, `logger.exception` в `except`. Добавили обработчик — не забудьте снять.\n- `argparse`: `ArgumentParser`, `add_argument` с `type`, `default`, `choices`, `action`, `nargs`, `required`; `parse_args(список)`; ошибки — `exit_on_error=False` и `ArgumentError`; подкоманды и взаимоисключающие группы.\n- `subprocess`: `run([...], capture_output=True, text=True, check=True, timeout=...)`, `CompletedProcess`, `CalledProcessError`; избегайте `shell=True` с пользовательскими данными, используйте `shlex`; `Popen` для потоковой работы.",
    "tasks": [
      {
        "q": "Настройте логгер «app»: обработчик StreamHandler, пишущий в sys.stdout, формат «%(levelname)s:%(name)s:%(message)s», порог логгера — заданный уровень, propagate = False. Затем отправьте в логгер все сообщения и выведите, сколько из них прошло порог.\n\nВажно: приложение выполняет все программы в одном интерпретаторе, поэтому в конце (лучше в блоке finally) снимите добавленные обработчики через removeHandler.\n\nВходные данные:\nВ первой строке — имя уровня-порога: DEBUG, INFO, WARNING, ERROR или CRITICAL. Во второй — целое число n (от 1 до 20). Далее n строк вида «УРОВЕНЬ текст», где УРОВЕНЬ — одно из тех же имён, а текст — любая непустая строка.\n\nВыходные данные:\nСначала выведенные логгером сообщения в формате «УРОВЕНЬ:app:текст» (в порядке поступления), затем строка «Показано: K из n».",
        "lang": "python",
        "solution": "import logging\nimport sys\n\nlogger = logging.getLogger(\"app\")\nhandler = logging.StreamHandler(sys.stdout)\nhandler.setFormatter(logging.Formatter(\"%(levelname)s:%(name)s:%(message)s\"))\nlogger.addHandler(handler)\nlogger.propagate = False\ntry:\n    logger.setLevel(getattr(logging, input().strip()))\n    n = int(input())\n    shown = 0\n    for _ in range(n):\n        level_name, text = input().split(maxsplit=1)\n        level = getattr(logging, level_name)\n        if logger.isEnabledFor(level):\n            shown += 1\n        logger.log(level, text)\n    print(f\"Показано: {shown} из {n}\")\nfinally:\n    logger.removeHandler(handler)\n    logger.setLevel(logging.NOTSET)\n    logger.propagate = True",
        "method": "Константы уровней — атрибуты модуля logging, поэтому getattr(logging, \"WARNING\") даёт число 30. logger.log(level, text) отправляет сообщение с уровнем, заданным числом, а isEnabledFor(level) заранее говорит, пройдёт ли оно порог. Обработчик пишет в sys.stdout, поэтому строки лога и print идут в один поток по порядку. В finally снимаем обработчик и возвращаем логгеру настройки по умолчанию — иначе следующий запуск получил бы два обработчика и двойные строки.",
        "tests": [
          {
            "input": "WARNING\n4\nDEBUG старт\nWARNING мало места\nINFO запрос принят\nERROR диск заполнен",
            "expected": "WARNING:app:мало места\nERROR:app:диск заполнен\nПоказано: 2 из 4"
          },
          {
            "input": "DEBUG\n2\nDEBUG x = 5\nCRITICAL всё сломалось",
            "expected": "DEBUG:app:x = 5\nCRITICAL:app:всё сломалось\nПоказано: 2 из 2"
          },
          {
            "input": "CRITICAL\n3\nINFO a\nERROR b\nWARNING c",
            "expected": "Показано: 0 из 3"
          }
        ]
      },
      {
        "q": "Постройте иерархию логгеров. Обработчик (StreamHandler в sys.stdout, формат «%(name)s [%(levelname)s] %(message)s») висит только на логгере «shop» с порогом INFO и propagate = False. Дочерним логгерам задайте пороги из входных данных и отправьте сообщения. В конце выведите действующий порог каждого дочернего логгера.\n\nВажно: приложение выполняет все программы в одном интерпретаторе, поэтому в конце (лучше в блоке finally) снимите добавленные обработчики через removeHandler.\n\nВходные данные:\nВ первой строке — целое число k (от 1 до 5), далее k строк «имя УРОВЕНЬ»: имя дочернего логгера (например, shop.db) и его порог (DEBUG, INFO, WARNING, ERROR, CRITICAL или NOTSET — взять порог у родителя). Затем строка с целым числом m (от 1 до 20) и m строк «имя УРОВЕНЬ текст» — от имени какого логгера и с каким уровнем отправить сообщение (имя — shop или один из дочерних).\n\nВыходные данные:\nСообщения, прошедшие пороги, в формате «имя [УРОВЕНЬ] текст». Затем для каждого дочернего логгера в порядке ввода строка «имя: ИМЯ_УРОВНЯ» — действующий порог (используйте getEffectiveLevel и logging.getLevelName).",
        "lang": "python",
        "solution": "import logging\nimport sys\n\nroot = logging.getLogger(\"shop\")\nhandler = logging.StreamHandler(sys.stdout)\nhandler.setFormatter(logging.Formatter(\"%(name)s [%(levelname)s] %(message)s\"))\nroot.addHandler(handler)\nroot.setLevel(logging.INFO)\nroot.propagate = False\nchildren = []\ntry:\n    k = int(input())\n    for _ in range(k):\n        name, level = input().split()\n        child = logging.getLogger(name)\n        child.setLevel(getattr(logging, level))\n        children.append(child)\n    m = int(input())\n    for _ in range(m):\n        name, level, text = input().split(maxsplit=2)\n        logging.getLogger(name).log(getattr(logging, level), text)\n    for child in children:\n        print(f\"{child.name}: {logging.getLevelName(child.getEffectiveLevel())}\")\nfinally:\n    root.removeHandler(handler)\n    root.setLevel(logging.NOTSET)\n    root.propagate = True\n    for child in children:\n        child.setLevel(logging.NOTSET)",
        "method": "Сообщение дочернего логгера проверяется по его действующему порогу: собственному, а при NOTSET — ближайшего предка с заданным уровнем (shop.a.b с NOTSET наследует WARNING от shop.a). Затем запись поднимается к обработчикам родителей — так единственный обработчик на shop печатает сообщения всех потомков, а %(name)s показывает настоящий источник. getLevelName переводит число обратно в имя. Логгеры с одинаковыми именами — одни и те же объекты на всё время работы интерпретатора, поэтому в finally сбрасываем и пороги детей.",
        "tests": [
          {
            "input": "2\nshop.db DEBUG\nshop.web NOTSET\n4\nshop.db DEBUG запрос SELECT\nshop.web DEBUG не видно\nshop.web INFO GET /\nshop ERROR сбой",
            "expected": "shop.db [DEBUG] запрос SELECT\nshop.web [INFO] GET /\nshop [ERROR] сбой\nshop.db: DEBUG\nshop.web: INFO"
          },
          {
            "input": "1\nshop.pay ERROR\n3\nshop.pay WARNING задержка\nshop.pay CRITICAL отказ\nshop INFO старт",
            "expected": "shop.pay [CRITICAL] отказ\nshop [INFO] старт\nshop.pay: ERROR"
          },
          {
            "input": "2\nshop.a WARNING\nshop.a.b NOTSET\n2\nshop.a.b INFO тихо\nshop.a.b WARNING громко",
            "expected": "shop.a.b [WARNING] громко\nshop.a: WARNING\nshop.a.b: WARNING"
          }
        ]
      },
      {
        "q": "Настройте логгер «svc» с двумя обработчиками: StreamHandler в sys.stdout с порогом INFO и форматом «OUT %(levelname)s %(message)s», и свой обработчик-накопитель (подкласс logging.Handler с методом emit), который с порогом ERROR собирает отформатированные записи в список, формат «%(levelname)s|%(message)s». Кроме того, добавьте логгеру фильтр: сообщения, в тексте которых есть слово «пароль», не должны попадать никуда. Порог самого логгера — DEBUG, propagate = False.\n\nВажно: приложение выполняет все программы в одном интерпретаторе, поэтому в конце (лучше в блоке finally) снимите добавленные обработчики через removeHandler.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20), далее n строк «УРОВЕНЬ текст».\n\nВыходные данные:\nСначала строки, напечатанные первым обработчиком. Затем строка «Собрано ошибок: K» и K строк из списка накопителя. Последней строкой — «Скрыто: S», где S — сколько сообщений отбросил фильтр.",
        "lang": "python",
        "solution": "import logging\nimport sys\n\nclass ListHandler(logging.Handler):\n    def __init__(self):\n        super().__init__()\n        self.records = []\n\n    def emit(self, record):\n        self.records.append(self.format(record))\n\nhidden = 0\n\ndef no_secrets(record):\n    global hidden\n    if \"пароль\" in record.getMessage():\n        hidden += 1\n        return False\n    return True\n\nlogger = logging.getLogger(\"svc\")\nout = logging.StreamHandler(sys.stdout)\nout.setLevel(logging.INFO)\nout.setFormatter(logging.Formatter(\"OUT %(levelname)s %(message)s\"))\nstore = ListHandler()\nstore.setLevel(logging.ERROR)\nstore.setFormatter(logging.Formatter(\"%(levelname)s|%(message)s\"))\nlogger.addHandler(out)\nlogger.addHandler(store)\nlogger.addFilter(no_secrets)\nlogger.setLevel(logging.DEBUG)\nlogger.propagate = False\ntry:\n    n = int(input())\n    for _ in range(n):\n        level, text = input().split(maxsplit=1)\n        logger.log(getattr(logging, level), text)\n    print(f\"Собрано ошибок: {len(store.records)}\")\n    for line in store.records:\n        print(line)\n    print(f\"Скрыто: {hidden}\")\nfinally:\n    logger.removeHandler(out)\n    logger.removeHandler(store)\n    logger.removeFilter(no_secrets)\n    logger.setLevel(logging.NOTSET)\n    logger.propagate = True",
        "method": "Каждый обработчик фильтрует записи по своему порогу, поэтому одна запись может попасть в оба (ERROR и выше), только в первый (INFO, WARNING) или никуда (DEBUG). Свой обработчик достаточно унаследовать от logging.Handler и переопределить emit; self.format(record) применяет установленный форматтер. Фильтр логгера — обычная функция, получающая LogRecord: если она возвращает False, запись не доходит ни до одного обработчика. getMessage() даёт итоговый текст сообщения.",
        "tests": [
          {
            "input": "5\nDEBUG детали\nINFO вход пользователя\nERROR неверный пароль 1234\nERROR база недоступна\nCRITICAL отказ диска",
            "expected": "OUT INFO вход пользователя\nOUT ERROR база недоступна\nOUT CRITICAL отказ диска\nСобрано ошибок: 2\nERROR|база недоступна\nCRITICAL|отказ диска\nСкрыто: 1"
          },
          {
            "input": "2\nDEBUG a\nWARNING b",
            "expected": "OUT WARNING b\nСобрано ошибок: 0\nСкрыто: 0"
          },
          {
            "input": "3\nINFO пароль сменён\nINFO пароль сброшен\nERROR таймаут",
            "expected": "OUT ERROR таймаут\nСобрано ошибок: 1\nERROR|таймаут\nСкрыто: 2"
          }
        ]
      },
      {
        "q": "Напишите мини-калькулятор, который сообщает о ходе работы через логгер «calc» (StreamHandler в sys.stdout, формат «%(levelname)s %(message)s», propagate = False). В режиме debug порог логгера — DEBUG, в режиме normal — INFO. Для каждого выражения: на уровне DEBUG сообщите «вычисляю A op B», затем при успехе на уровне INFO — «A op B = R», а при делении на ноль на уровне ERROR — «строка N: деление на ноль». Передавайте аргументы сообщений отдельно (ленивое форматирование, %s и %d), а не f-строкой. В конце обычным print выведите сумму всех успешных результатов.\n\nВажно: приложение выполняет все программы в одном интерпретаторе, поэтому в конце (лучше в блоке finally) снимите добавленные обработчики через removeHandler.\n\nВходные данные:\nПервая строка — режим: debug или normal. Вторая — целое число n (от 1 до 10). Далее n строк «A op B»: A и B — целые числа, op — один из знаков + - * //.\n\nВыходные данные:\nСообщения логгера в описанном формате, затем строка «Сумма: S».",
        "lang": "python",
        "solution": "import logging\nimport operator\nimport sys\n\nOPS = {\"+\": operator.add, \"-\": operator.sub, \"*\": operator.mul, \"//\": operator.floordiv}\n\nlog = logging.getLogger(\"calc\")\nhandler = logging.StreamHandler(sys.stdout)\nhandler.setFormatter(logging.Formatter(\"%(levelname)s %(message)s\"))\nlog.addHandler(handler)\nlog.propagate = False\ntry:\n    mode = input().strip()\n    log.setLevel(logging.DEBUG if mode == \"debug\" else logging.INFO)\n    n = int(input())\n    total = 0\n    for i in range(1, n + 1):\n        a, op, b = input().split()\n        a, b = int(a), int(b)\n        log.debug(\"вычисляю %d %s %d\", a, op, b)\n        try:\n            r = OPS[op](a, b)\n        except ZeroDivisionError:\n            log.error(\"строка %d: деление на ноль\", i)\n            continue\n        log.info(\"%d %s %d = %d\", a, op, b, r)\n        total += r\n    print(f\"Сумма: {total}\")\nfinally:\n    log.removeHandler(handler)\n    log.setLevel(logging.NOTSET)\n    log.propagate = True",
        "method": "Логгер вызывается с шаблоном и аргументами: строка собирается, только если запись прошла порог, поэтому в режиме normal отладочные сообщения ничего не стоят. Режим влияет лишь на порог логгера, сам код вычислений одинаков. Ошибку деления ловим вокруг одной операции и продолжаем цикл. Словарь из operator заменяет цепочку if/elif.",
        "tests": [
          {
            "input": "normal\n3\n2 + 3\n7 // 0\n4 * 5",
            "expected": "INFO 2 + 3 = 5\nERROR строка 2: деление на ноль\nINFO 4 * 5 = 20\nСумма: 25"
          },
          {
            "input": "debug\n2\n10 - 15\n9 // 2",
            "expected": "DEBUG вычисляю 10 - 15\nINFO 10 - 15 = -5\nDEBUG вычисляю 9 // 2\nINFO 9 // 2 = 4\nСумма: -1"
          },
          {
            "input": "normal\n1\n5 // 0",
            "expected": "ERROR строка 1: деление на ноль\nСумма: 0"
          }
        ]
      },
      {
        "q": "Опишите через argparse аргументы утилиты resize: позиционный file, опции --width и --height (целые, по умолчанию 800 и 600), флаг -q/--quiet и опцию --format с вариантами jpg, png, webp (по умолчанию jpg). Разберите несколько командных строк.\n\nСоздавайте парсер с exit_on_error=False и передавайте в parse_args список слов строки (line.split()). Ошибки разбора ловите как argparse.ArgumentError и выводите своим текстом.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк — аргументы командной строки через пробел (без имени программы).\n\nВыходные данные:\nДля каждой строки: при успехе — «file WxH format quiet», где quiet — True или False (например, «a.jpg 800x600 jpg False»); при ошибке — «Ошибка».",
        "lang": "python",
        "solution": "import argparse\n\nparser = argparse.ArgumentParser(prog=\"resize\", exit_on_error=False)\nparser.add_argument(\"file\")\nparser.add_argument(\"--width\", type=int, default=800)\nparser.add_argument(\"--height\", type=int, default=600)\nparser.add_argument(\"-q\", \"--quiet\", action=\"store_true\")\nparser.add_argument(\"--format\", choices=[\"jpg\", \"png\", \"webp\"], default=\"jpg\")\n\nn = int(input())\nfor _ in range(n):\n    try:\n        args = parser.parse_args(input().split())\n    except argparse.ArgumentError:\n        print(\"Ошибка\")\n        continue\n    print(f\"{args.file} {args.width}x{args.height} {args.format} {args.quiet}\")",
        "method": "Один парсер можно использовать много раз. type=int сам превращает строку в число, а при неудаче (big) — ошибка разбора; choices отсекает недопустимый формат. С exit_on_error=False парсер не завершает программу, а выбрасывает ArgumentError, который мы ловим. Опции можно писать в любом порядке и в форме --height=300, а позиционный аргумент может стоять и после опций.",
        "tests": [
          {
            "input": "3\nphoto.jpg\ncat.png --width 1024 -q\npic.bmp --format bmp",
            "expected": "photo.jpg 800x600 jpg False\ncat.png 1024x600 jpg True\nОшибка"
          },
          {
            "input": "2\na.webp --height=300 --format webp --quiet\nb.jpg --width big",
            "expected": "a.webp 800x300 webp True\nОшибка"
          },
          {
            "input": "1\n--width 10 --height 20 x.png",
            "expected": "x.png 10x20 jpg False"
          }
        ]
      },
      {
        "q": "Напишите утилиту stats на argparse: позиционный аргумент op с вариантами sum, max, min, avg; позиционный nums — одно или больше целых чисел (nargs=\"+\"); опция --skip (может повторяться, action=\"append\") — числа, которые нужно исключить; флаг -v (action=\"count\") — уровень подробности.\n\nСоздавайте парсер с exit_on_error=False и передавайте в parse_args список слов строки (line.split()). Ошибки разбора ловите как argparse.ArgumentError и выводите своим текстом.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10), далее n строк аргументов.\n\nВыходные данные:\nДля каждой строки: при ошибке разбора — «Ошибка аргументов». Иначе, если после исключения чисел ничего не осталось, — «Нет данных». Иначе результат операции (avg — с 2 знаками после запятой); если -v указан хотя бы раз, перед результатом выведите «op по K числам: », где K — сколько чисел осталось, а при -vv и больше — после результата ещё « (исключено: E)», где E — сколько чисел исключено.",
        "lang": "python",
        "solution": "import argparse\n\np = argparse.ArgumentParser(prog=\"stats\", exit_on_error=False)\np.add_argument(\"op\", choices=[\"sum\", \"max\", \"min\", \"avg\"])\np.add_argument(\"nums\", type=int, nargs=\"+\")\np.add_argument(\"--skip\", type=int, action=\"append\", default=[])\np.add_argument(\"-v\", action=\"count\", default=0)\n\nn = int(input())\nfor _ in range(n):\n    try:\n        a = p.parse_args(input().split())\n    except argparse.ArgumentError:\n        print(\"Ошибка аргументов\")\n        continue\n    data = [x for x in a.nums if x not in a.skip]\n    if not data:\n        print(\"Нет данных\")\n        continue\n    if a.op == \"avg\":\n        res = f\"{sum(data) / len(data):.2f}\"\n    else:\n        res = str({\"sum\": sum, \"max\": max, \"min\": min}[a.op](data))\n    if a.v >= 1:\n        res = f\"{a.op} по {len(data)} числам: {res}\"\n    if a.v >= 2:\n        res += f\" (исключено: {len(a.nums) - len(data)})\"\n    print(res)",
        "method": "nargs=\"+\" собирает в список все подряд идущие позиционные значения, type=int применяется к каждому. action=\"append\" с default=[] накапливает повторяющуюся опцию, action=\"count\" считает, сколько раз встретился флаг (-vv — это два раза). choices отсекает неизвестную операцию, а type=int — нечисловое значение: обе ошибки становятся ArgumentError.",
        "tests": [
          {
            "input": "3\nsum 1 2 3\nmax 5 9 2 -v\navg 1 2 --skip 2 -vv",
            "expected": "6\nmax по 3 числам: 9\navg по 1 числам: 1.00 (исключено: 1)"
          },
          {
            "input": "2\nmedian 1 2\nmin 3 3 --skip 3",
            "expected": "Ошибка аргументов\nНет данных"
          },
          {
            "input": "2\nsum 10 x\navg 1 2 3 4 --skip 1 --skip 4 -vvv",
            "expected": "Ошибка аргументов\navg по 2 числам: 2.50 (исключено: 2)"
          }
        ]
      },
      {
        "q": "Сделайте менеджер задач с подкомандами на argparse. Подкоманды: add — позиционный text и опция --priority (целое, по умолчанию 1); done — позиционный id (целое); list — флаг --all. Команды выполняются по очереди над общим списком задач. Строки команд разбирайте функцией shlex.split, чтобы текст в кавычках стал одним аргументом.\n\nСоздавайте главный парсер и каждый подпарсер (sub.add_parser) с exit_on_error=False, ошибки ловите как argparse.ArgumentError.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 15), далее n строк команд, например: add \"купить хлеб\" --priority 2, done 1, list --all.\n\nВыходные данные:\nДля add — «Добавлена задача #id» (номера с 1 по порядку добавления). Для done — «Готово: текст» или, если задачи с таким номером нет, «Нет задачи #id». Для list — задачи, отсортированные по убыванию приоритета, при равенстве — по номеру, в формате «#id [p] текст»; без --all показываются только невыполненные, с --all выполненные помечаются в конце « (готово)»; если показывать нечего — «Пусто». Для ошибочной команды — «Ошибка команды».",
        "lang": "python",
        "solution": "import argparse\nimport shlex\n\np = argparse.ArgumentParser(prog=\"todo\", exit_on_error=False)\nsub = p.add_subparsers(dest=\"command\", required=True)\nadd = sub.add_parser(\"add\", exit_on_error=False)\nadd.add_argument(\"text\")\nadd.add_argument(\"--priority\", type=int, default=1)\ndone = sub.add_parser(\"done\", exit_on_error=False)\ndone.add_argument(\"id\", type=int)\nlst = sub.add_parser(\"list\", exit_on_error=False)\nlst.add_argument(\"--all\", action=\"store_true\")\n\ntasks = {}\nfor _ in range(int(input())):\n    try:\n        a = p.parse_args(shlex.split(input()))\n    except argparse.ArgumentError:\n        print(\"Ошибка команды\")\n        continue\n    if a.command == \"add\":\n        new_id = len(tasks) + 1\n        tasks[new_id] = {\"text\": a.text, \"p\": a.priority, \"done\": False}\n        print(f\"Добавлена задача #{new_id}\")\n    elif a.command == \"done\":\n        if a.id in tasks:\n            tasks[a.id][\"done\"] = True\n            print(f\"Готово: {tasks[a.id]['text']}\")\n        else:\n            print(f\"Нет задачи #{a.id}\")\n    else:\n        shown = [i for i in tasks if a.all or not tasks[i][\"done\"]]\n        shown.sort(key=lambda i: (-tasks[i][\"p\"], i))\n        if not shown:\n            print(\"Пусто\")\n        for i in shown:\n            mark = \" (готово)\" if tasks[i][\"done\"] else \"\"\n            print(f\"#{i} [{tasks[i]['p']}] {tasks[i]['text']}{mark}\")",
        "method": "shlex.split разбивает строку так же, как командная оболочка: \"купить хлеб\" становится одним аргументом без кавычек. add_subparsers(dest=\"command\") создаёт подкоманды, имя выбранной попадает в args.command, а у каждого подпарсера свой набор аргументов. Подпарсеры — отдельные объекты, поэтому exit_on_error=False передаём и им. Неизвестная подкоманда (remove) и нечисловой приоритет дают ArgumentError. Сортировка по ключу (-приоритет, номер) даёт убывание приоритета и возрастание номера.",
        "tests": [
          {
            "input": "6\nadd \"купить хлеб\"\nadd 'позвонить маме' --priority 3\nadd отчёт --priority 3\ndone 1\nlist\nlist --all",
            "expected": "Добавлена задача #1\nДобавлена задача #2\nДобавлена задача #3\nГотово: купить хлеб\n#2 [3] позвонить маме\n#3 [3] отчёт\n#2 [3] позвонить маме\n#3 [3] отчёт\n#1 [1] купить хлеб (готово)"
          },
          {
            "input": "3\nlist\ndone 5\nremove 1",
            "expected": "Пусто\nНет задачи #5\nОшибка команды"
          },
          {
            "input": "4\nadd задача --priority высокий\nadd \"тест\" --priority 2\ndone 1\nlist",
            "expected": "Ошибка команды\nДобавлена задача #1\nГотово: тест\nПусто"
          }
        ]
      },
      {
        "q": "Свяжите argparse и logging. Парсер принимает взаимоисключающие опции (add_mutually_exclusive_group): -v (action=\"count\") и -q/--quiet (флаг), а также опцию --name (по умолчанию «app») — имя логгера. Порог логгера: по умолчанию WARNING, -v — INFO, -vv и больше — DEBUG, --quiet — ERROR. Настройте логгер (StreamHandler в sys.stdout, формат «%(name)s:%(levelname)s:%(message)s», propagate = False) и отправьте в него сообщения.\n\nСоздавайте парсер с exit_on_error=False и передавайте в parse_args список слов строки (line.split()). Ошибки разбора ловите как argparse.ArgumentError и выводите своим текстом.\n\nВажно: приложение выполняет все программы в одном интерпретаторе, поэтому в конце (лучше в блоке finally) снимите добавленные обработчики через removeHandler.\n\nВходные данные:\nПервая строка — аргументы командной строки. Вторая — целое число n (от 1 до 10). Далее n строк «УРОВЕНЬ текст».\n\nВыходные данные:\nЕсли аргументы ошибочны — одна строка «Ошибка: неверные аргументы», сообщения не обрабатываются. Иначе первая строка «Порог: ИМЯ_УРОВНЯ», затем сообщения, прошедшие порог.",
        "lang": "python",
        "solution": "import argparse\nimport logging\nimport sys\n\np = argparse.ArgumentParser(prog=\"tool\", exit_on_error=False)\ngroup = p.add_mutually_exclusive_group()\ngroup.add_argument(\"-v\", action=\"count\", default=0)\ngroup.add_argument(\"-q\", \"--quiet\", action=\"store_true\")\np.add_argument(\"--name\", default=\"app\")\n\ntry:\n    args = p.parse_args(input().split())\nexcept argparse.ArgumentError:\n    print(\"Ошибка: неверные аргументы\")\nelse:\n    if args.quiet:\n        level = logging.ERROR\n    elif args.v >= 2:\n        level = logging.DEBUG\n    elif args.v == 1:\n        level = logging.INFO\n    else:\n        level = logging.WARNING\n    log = logging.getLogger(args.name)\n    handler = logging.StreamHandler(sys.stdout)\n    handler.setFormatter(logging.Formatter(\"%(name)s:%(levelname)s:%(message)s\"))\n    log.addHandler(handler)\n    log.setLevel(level)\n    log.propagate = False\n    try:\n        print(\"Порог:\", logging.getLevelName(level))\n        for _ in range(int(input())):\n            name, text = input().split(maxsplit=1)\n            log.log(getattr(logging, name), text)\n    finally:\n        log.removeHandler(handler)\n        log.setLevel(logging.NOTSET)\n        log.propagate = True",
        "method": "Взаимоисключающая группа запрещает указывать -v и -q вместе: парсер выбрасывает ArgumentError. Пустая первая строка даёт пустой список аргументов — действуют значения по умолчанию. Счётчик -v естественно превращается в уровень подробности логов — так устроены многие консольные утилиты. Обработчик добавляется только при правильных аргументах и снимается в finally.",
        "tests": [
          {
            "input": "-vv --name backup\n3\nDEBUG проверка\nINFO копирование\nERROR нет места",
            "expected": "Порог: DEBUG\nbackup:DEBUG:проверка\nbackup:INFO:копирование\nbackup:ERROR:нет места"
          },
          {
            "input": "--name svc\n3\nDEBUG a\nINFO b\nWARNING c",
            "expected": "Порог: WARNING\nsvc:WARNING:c"
          },
          {
            "input": "-v -q\n1\nINFO x",
            "expected": "Ошибка: неверные аргументы"
          }
        ]
      },
      {
        "q": "Без запуска процессов потренируйтесь с объектами subprocess. Каждая строка — команда оболочки. Разберите её через shlex.split и «выполните» во встроенном словаре-имитаторе: echo — вывод равен аргументам через пробел, код 0; upper — аргументы через пробел заглавными буквами, код 0; fail — пустой вывод, код возврата — первый аргумент (целое число). Неизвестная программа — код 127. Результат оформите объектом subprocess.CompletedProcess(args, returncode, stdout) и проверьте методом check_returncode(), ловя subprocess.CalledProcessError.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10). Далее n строк команд (аргументы могут быть в кавычках).\n\nВыходные данные:\nДля каждой команды: при успехе — «OK: вывод»; при ошибке — «Код N: команда», где команда собрана из списка аргументов функцией shlex.join. Последней строкой — «Успешно: K из n».",
        "lang": "python",
        "solution": "import shlex\nimport subprocess\n\ndef fake_run(args):\n    prog, rest = args[0], args[1:]\n    if prog == \"echo\":\n        return subprocess.CompletedProcess(args, 0, \" \".join(rest))\n    if prog == \"upper\":\n        return subprocess.CompletedProcess(args, 0, \" \".join(rest).upper())\n    if prog == \"fail\":\n        return subprocess.CompletedProcess(args, int(rest[0]), \"\")\n    return subprocess.CompletedProcess(args, 127, \"\")\n\nn = int(input())\nok = 0\nfor _ in range(n):\n    args = shlex.split(input())\n    result = fake_run(args)\n    try:\n        result.check_returncode()\n    except subprocess.CalledProcessError as e:\n        print(f\"Код {e.returncode}: {shlex.join(e.cmd)}\")\n    else:\n        ok += 1\n        print(f\"OK: {result.stdout}\")\nprint(f\"Успешно: {ok} из {n}\")",
        "method": "shlex.split разбирает строку как оболочка: лишние пробелы между словами исчезают, а текст в кавычках сохраняется одним аргументом вместе с внутренними пробелами. CompletedProcess — тот же объект, что возвращает настоящий subprocess.run; его check_returncode() выбрасывает CalledProcessError при ненулевом коде, а в исключении есть returncode и cmd. shlex.join собирает список обратно в безопасную строку, заключая в кавычки аргументы с пробелами.",
        "tests": [
          {
            "input": "3\necho привет   мир\nupper \"hello world\"\nfail 2",
            "expected": "OK: привет мир\nOK: HELLO WORLD\nКод 2: fail 2\nУспешно: 2 из 3"
          },
          {
            "input": "2\nrm -rf \"/tmp/my dir\"\necho 'a  b'",
            "expected": "Код 127: rm -rf '/tmp/my dir'\nOK: a  b\nУспешно: 1 из 2"
          },
          {
            "input": "1\nfail 0",
            "expected": "OK:\nУспешно: 1 из 1"
          }
        ]
      },
      {
        "q": "На своём компьютере (не в приложении — здесь нельзя запускать процессы) напишите скрипт sysinfo.py, который запускает внешние программы через subprocess.run и сообщает о результате через logging.\n\nЧто сделать:\n1. Настройте logging.basicConfig с уровнем INFO и форматом «%(asctime)s %(levelname)s %(message)s».\n2. Через argparse примите необязательный флаг --timeout (дробное число, по умолчанию 5).\n3. Запустите по очереди команды [sys.executable, \"--version\"], [\"git\", \"--version\"] и [\"git\", \"status\", \"--short\"] с параметрами capture_output=True, text=True, check=True, timeout=args.timeout.\n4. При успехе запишите в лог INFO первую строку вывода (у git status — число изменённых файлов). Обработайте FileNotFoundError (программа не установлена), subprocess.CalledProcessError (выведите код возврата и stderr на уровне ERROR) и subprocess.TimeoutExpired.\n5. Запустите скрипт внутри папки git-репозитория и вне её, а также с --timeout 0.001.\n\nРезультат:\nВ консоли строки лога со временем: версия Python, версия git (или ошибка «git не установлен»), число изменённых файлов внутри репозитория и ERROR с кодом 128 и текстом «not a git repository» вне его; с крошечным таймаутом — сообщения о TimeoutExpired.",
        "lang": "python",
        "check": false,
        "solution": "import argparse\nimport logging\nimport subprocess\nimport sys\n\nlogging.basicConfig(level=logging.INFO, format=\"%(asctime)s %(levelname)s %(message)s\")\nlog = logging.getLogger(\"sysinfo\")\n\nparser = argparse.ArgumentParser(prog=\"sysinfo\")\nparser.add_argument(\"--timeout\", type=float, default=5.0)\nargs = parser.parse_args()\n\nCOMMANDS = [\n    [sys.executable, \"--version\"],\n    [\"git\", \"--version\"],\n    [\"git\", \"status\", \"--short\"],\n]\n\nfor cmd in COMMANDS:\n    try:\n        r = subprocess.run(cmd, capture_output=True, text=True,\n                           check=True, timeout=args.timeout)\n    except FileNotFoundError:\n        log.error(\"%s не установлен\", cmd[0])\n    except subprocess.CalledProcessError as e:\n        log.error(\"%s: код %d, %s\", \" \".join(cmd), e.returncode, e.stderr.strip())\n    except subprocess.TimeoutExpired:\n        log.error(\"%s: не уложился в %.3f с\", \" \".join(cmd), args.timeout)\n    else:\n        if cmd[1:] == [\"status\", \"--short\"]:\n            log.info(\"Изменённых файлов: %d\", len(r.stdout.splitlines()))\n        else:\n            log.info(\"%s\", (r.stdout or r.stderr).strip().splitlines()[0])",
        "method": "Команда передаётся списком — без оболочки и без проблем с пробелами и кавычками. check=True превращает ненулевой код возврата в CalledProcessError, а timeout — зависание в TimeoutExpired. FileNotFoundError возникает, когда программы вообще нет. Старые версии Python печатали версию в stderr, поэтому берём stdout или stderr. Аргументы сообщений логгера передаются отдельно, а время в формате появляется благодаря %(asctime)s."
      }
    ],
    "quiz": [
      {
        "q": "Какой уровень логирования у корневого логгера по умолчанию?",
        "o": [
          "DEBUG",
          "INFO",
          "WARNING",
          "ERROR"
        ],
        "a": 2,
        "e": "По умолчанию корневой логгер пропускает WARNING и выше, поэтому logging.info(...) без настройки ничего не выводит."
      },
      {
        "q": "Логгер «app» имеет порог DEBUG, его обработчик — порог WARNING. Что выведется при app.info(\"x\")?",
        "o": [
          "Ничего: запись прошла логгер, но отброшена обработчиком",
          "Сообщение выведется",
          "Ошибка ValueError",
          "Сообщение выведется дважды"
        ],
        "a": 0,
        "e": "Запись проходит два фильтра: порог логгера, затем порог каждого обработчика. INFO ниже WARNING, обработчик её отбросит."
      },
      {
        "q": "Почему logging.getLogger(\"a\") is logging.getLogger(\"a\") равно True?",
        "o": [
          "Это совпадение",
          "getLogger всегда возвращает корневой логгер",
          "Сравнение is для логгеров переопределено",
          "Логгеры кэшируются по имени: одно имя — один объект на весь интерпретатор"
        ],
        "a": 3,
        "e": "Модуль хранит реестр логгеров. Поэтому обработчик, добавленный в одном месте, виден везде, а лишний addHandler при повторном запуске дублирует вывод."
      },
      {
        "q": "Почему logger.debug(\"x=%s\", x) лучше, чем logger.debug(f\"x={x}\")?",
        "o": [
          "f-строки запрещены в logging",
          "Строка соберётся, только если сообщение пройдёт порог; f-строка форматируется всегда",
          "Так сообщение попадёт в stderr",
          "Разницы нет никакой"
        ],
        "a": 1,
        "e": "Ленивое форматирование экономит работу при выключенных уровнях, а одинаковый шаблон удобно группировать в системах сбора логов."
      },
      {
        "q": "Что делает logger.exception(\"Сбой\") внутри блока except?",
        "o": [
          "Выбрасывает исключение заново",
          "Пишет сообщение уровня CRITICAL без подробностей",
          "Пишет сообщение уровня ERROR и добавляет traceback текущего исключения",
          "Подавляет исключение"
        ],
        "a": 2,
        "e": "exception — это error(..., exc_info=True). Исключение при этом не выбрасывается заново."
      },
      {
        "q": "Какое имя атрибута получит опция parser.add_argument(\"--dry-run\", action=\"store_true\")?",
        "o": [
          "args.dry-run",
          "args.dryrun",
          "args[\"--dry-run\"]",
          "args.dry_run"
        ],
        "a": 3,
        "e": "argparse берёт длинное имя без ведущих дефисов и заменяет внутренние дефисы подчёркиванием."
      },
      {
        "q": "Что будет в args.v после разбора [\"-vvv\"] при add_argument(\"-v\", action=\"count\", default=0)?",
        "o": [
          "3",
          "True",
          "\"vvv\"",
          "Ошибка: неизвестная опция"
        ],
        "a": 0,
        "e": "Короткие флаги можно склеивать: -vvv — это три -v, а action=\"count\" считает повторы."
      },
      {
        "q": "Зачем ArgumentParser(exit_on_error=False)?",
        "o": [
          "Чтобы парсер игнорировал неизвестные аргументы",
          "Чтобы при ошибке разбора выбрасывалось argparse.ArgumentError вместо завершения программы",
          "Чтобы отключить справку -h",
          "Чтобы ошибки печатались в stdout"
        ],
        "a": 1,
        "e": "По умолчанию ошибка разбора вызывает sys.exit(2). С exit_on_error=False её можно поймать как ArgumentError, что удобно в тестах и встроенном использовании."
      },
      {
        "q": "Почему subprocess.run(\"ls -l\") без shell=True завершается FileNotFoundError?",
        "o": [
          "ls нельзя запускать из Python",
          "Строка считается именем программы целиком — ищется программа «ls -l»; нужен список [\"ls\", \"-l\"]",
          "Не указан text=True",
          "Не указан check=True"
        ],
        "a": 1,
        "e": "Без оболочки первый аргумент — это программа и её аргументы по отдельности. Строку разбирает только оболочка (shell=True) или shlex.split."
      },
      {
        "q": "Чем опасен subprocess.run(f\"cat {filename}\", shell=True), если filename вводит пользователь?",
        "o": [
          "Пользователь может подставить «x; rm -rf ~» и выполнить любую команду (внедрение команд)",
          "Ничем, это стандартный способ",
          "Медленнее, чем без shell",
          "Файл откроется только на чтение"
        ],
        "a": 0,
        "e": "Оболочка интерпретирует ; | > и прочее. Передавайте список аргументов без shell или экранируйте значения через shlex.quote."
      }
    ]
  }
]);
