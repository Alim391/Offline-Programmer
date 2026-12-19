// Продвинутый Python — память и поиск узких мест; unittest и doctest.
addLessons("python-pro", [
  {
    id: "pya-15-4",
    body: `## О чём этот урок
В предыдущих уроках блока мы оценивали сложность алгоритмов, измеряли время работы кода и ускоряли его кэшированием. Но у программы есть второй ресурс, который кончается не реже времени, — **память**. Скрипт, который прекрасно работает на файле в 10 МБ, может «упасть» с \`MemoryError\` или заставить компьютер свопиться на файле в 10 ГБ. Сервис, который неделю работает без перезапуска, может медленно «пухнуть», пока его не убьёт операционная система.

В этом уроке две большие темы:

- **управление памятью** — сколько места занимают объекты Python, почему одни структуры компактнее других, как \`__slots__\`, генераторы и массивы помогают экономить память и откуда в Python берутся утечки;
- **поиск узких мест** — как не гадать, а *измерять*: модуль \`tracemalloc\` для памяти, счётчики вызовов и \`cProfile\` для времени, и общий порядок действий при оптимизации.

Устройство памяти CPython (подсчёт ссылок, сборщик мусора, пулы и свободные списки) мы разбирали в уроке pya-1-3. Здесь мы смотрим на память с практической стороны: как найти, *что именно* её съедает, и как это исправить.

## Управление памятью
### Что значит «Python управляет памятью»
В Python вы никогда не выделяете и не освобождаете память вручную. Когда вы пишете \`items = [1, 2, 3]\`, интерпретатор сам запрашивает память под объект-список, а когда на список не остаётся ссылок, сам её освобождает (сразу — подсчётом ссылок, или позже — сборщиком циклического мусора).

Но «автоматически» не значит «бесплатно». Программист по-прежнему решает:

- **какие объекты создавать** — список на миллион элементов или генератор, который выдаёт их по одному;
- **как долго их держать** — объект живёт, пока на него есть хоть одна ссылка, даже если он давно не нужен;
- **в каком виде хранить** — словарь у каждого экземпляра или компактные слоты, список чисел или \`array\`.

Именно эти решения определяют, сколько памяти съест программа.

### sys.getsizeof: размер одного объекта
Функция \`sys.getsizeof(obj)\` из модуля \`sys\` возвращает размер объекта в байтах — сколько памяти занимает **сама структура объекта**:

\`\`\`python
import sys

print(sys.getsizeof(0))          # 28  — даже маленькое int — целый объект
print(sys.getsizeof(10 ** 30))   # 40  — большие числа длиннее
print(sys.getsizeof("hello"))    # 46  — заголовок строки + 5 байт
print(sys.getsizeof([]))         # 56  — пустой список
print(sys.getsizeof([1, 2, 3]))  # 88  — заголовок + 3 ссылки по 8 байт
print(sys.getsizeof((1, 2, 3)))  # 64  — кортеж компактнее списка
print(sys.getsizeof({}))         # 64  — пустой словарь
\`\`\`

Числа в комментариях — для обычного 64-битного CPython. На другой версии или платформе они будут другими. Например, Python в браузере (Pyodide, на котором работают задачи этого курса) — **32-битный**: ссылка в нём занимает 4 байта, а не 8, и \`sys.getsizeof([])\` там примерно вдвое меньше. Поэтому:

> Никогда не полагайтесь на конкретные байты из getsizeof. Сравнивайте размеры между собой: «кортеж меньше списка», «объект со слотами меньше объекта со словарём».

### Неглубокий размер и глубокий размер
Главная ловушка \`getsizeof\`: он считает **только сам объект**, но не то, на что объект ссылается. Список хранит не элементы, а *ссылки* на них:

\`\`\`python
import sys

short = ["a", "b", "c"]
long = ["a" * 1000, "b" * 1000, "c" * 1000]
print(sys.getsizeof(short) == sys.getsizeof(long))   # True!
\`\`\`

Оба списка содержат по три ссылки, поэтому «весят» одинаково, хотя во втором лежат 3000 символов. Чтобы оценить полный (глубокий) размер структуры, нужно рекурсивно обойти её и сложить размеры всех объектов, не считая один объект дважды:

\`\`\`python
import sys

def deep_size(obj, seen=None):
    if seen is None:
        seen = set()
    if id(obj) in seen:          # уже посчитан (общий объект)
        return 0
    seen.add(id(obj))
    size = sys.getsizeof(obj)
    if isinstance(obj, dict):
        for k, v in obj.items():
            size += deep_size(k, seen) + deep_size(v, seen)
    elif isinstance(obj, (list, tuple, set, frozenset)):
        for item in obj:
            size += deep_size(item, seen)
    return size

data = {"names": ["Анна", "Борис"], "ages": (30, 41)}
print(deep_size(data) > sys.getsizeof(data))   # True
\`\`\`

Множество \`seen\` с \`id\` объектов защищает от двойного подсчёта и от бесконечной рекурсии на циклических структурах.

### Перевыделение памяти у списка
Список выделяет память **с запасом**: при добавлении элемента, когда место кончилось, он берёт примерно на 1/8 больше нужного. Это видно, если следить за \`getsizeof\` при \`append\`:

\`\`\`python
import sys

items = []
last = sys.getsizeof(items)
for i in range(20):
    items.append(i)
    if sys.getsizeof(items) != last:
        print("перевыделение при длине", len(items))
        last = sys.getsizeof(items)
# перевыделение при длине 1
# перевыделение при длине 5
# перевыделение при длине 9
# перевыделение при длине 17
\`\`\`

Отсюда два практических вывода. Во-первых, у списка часть памяти может быть «пустой» — это цена быстрого \`append\`. Во-вторых, неизменяемые последовательности (кортеж) запаса не держат, поэтому для «готовых» данных, которые не будут расти, кортеж экономнее.

### Компактные структуры данных
Стоимость хранения сильно зависит от выбранной структуры:

- \`list\` из чисел хранит ссылки, а каждое число — отдельный объект (на 64-битной системе около 28 байт на число плюс 8 байт на ссылку);
- \`array.array\` (урок pya-5-3) хранит сами числа «сырыми» байтами: \`array("i", ...)\` — 4 байта на число, \`array("b", ...)\` — 1 байт;
- \`tuple\` меньше \`list\` с теми же элементами;
- \`set\` и \`dict\` — хеш-таблицы: быстрый поиск оплачивается заметной лишней памятью;
- \`bytes\`/\`bytearray\` — 1 байт на значение от 0 до 255.

\`\`\`python
import sys
from array import array

nums_list = list(range(1000))
nums_arr = array("i", range(1000))
print(sys.getsizeof(nums_arr) < sys.getsizeof(nums_list))   # True
print(nums_arr.itemsize)                                    # 4 — байт на элемент
\`\`\`

И это без учёта самих объектов-чисел, на которые ссылается список (для чисел больше 256 каждый — отдельный объект). Если нужно хранить миллионы однотипных чисел, \`array\` экономит память в несколько раз.

### __slots__: экземпляры без словаря
Обычный объект хранит свои атрибуты в словаре \`__dict__\`. Словарь гибкий — можно добавить любой атрибут в любой момент, — но на каждый экземпляр приходится отдельная хеш-таблица. Когда объектов миллионы (точки, пиксели, записи из базы), эти словари съедают основную память.

Атрибут класса \`__slots__\` — это объявление: «у экземпляров будут только эти атрибуты». Python создаёт для них компактные ячейки фиксированного размера, а \`__dict__\` не создаётся вообще:

\`\`\`python
import sys

class PointDict:
    def __init__(self, x, y):
        self.x = x
        self.y = y

class PointSlots:
    __slots__ = ("x", "y")

    def __init__(self, x, y):
        self.x = x
        self.y = y

a = PointDict(1, 2)
b = PointSlots(1, 2)
print(hasattr(a, "__dict__"), hasattr(b, "__dict__"))   # True False
full_a = sys.getsizeof(a) + sys.getsizeof(a.__dict__)
print(sys.getsizeof(b) < full_a)                        # True
\`\`\`

Побочный эффект слотов — защита от опечаток: записать атрибут, которого нет в \`__slots__\`, нельзя.

\`\`\`python
p = PointSlots(1, 2)
try:
    p.z = 3
except AttributeError:
    print("атрибута z нет в __slots__")   # атрибута z нет в __slots__
\`\`\`

Особенности, о которых часто забывают:

- **Наследование.** Слоты действуют только в классе, где объявлены. Если наследник не объявит свои \`__slots__\`, у его экземпляров снова появится \`__dict__\`, и экономия пропадёт. Наследник указывает только **новые** имена: \`__slots__ = ("z",)\`.
- **Значения по умолчанию.** Нельзя одновременно иметь слот \`x\` и атрибут класса \`x = 0\` — будет \`ValueError\`. Значения по умолчанию задавайте в \`__init__\`.
- **Незаполненный слот** при чтении даёт \`AttributeError\`, поэтому удобно читать через \`getattr(obj, "x", default)\`.
- **Динамические атрибуты** больше не работают — это нормально для «записей данных», но мешает, если код или библиотека добавляет объектам атрибуты на лету.

Слоты — точечная оптимизация: включайте их для классов, экземпляров которых *очень много*, после того как измерения показали, что память уходит именно на них.

### Генераторы вместо списков
Список хранит **все** элементы сразу. Генератор (урок pya-3-2) хранит только своё состояние и вычисляет следующий элемент по запросу. Его размер не зависит от того, сколько элементов он выдаст:

\`\`\`python
import sys

squares_list = [x * x for x in range(1_000_000)]
squares_gen = (x * x for x in range(1_000_000))
print(sys.getsizeof(squares_gen) < sys.getsizeof(squares_list))   # True
print(sum(squares_gen) == sum(squares_list))                      # True
\`\`\`

Список здесь занимает мегабайты, генератор — пару сотен байт. Правило простое: если данные нужны **один раз и по порядку** (просуммировать, отфильтровать, записать в файл), стройте конвейер из генераторов:

\`\`\`python
def read_numbers(lines):
    for line in lines:
        line = line.strip()
        if line:
            yield int(line)

def only_even(numbers):
    for n in numbers:
        if n % 2 == 0:
            yield n

lines = ["4", "7", "", "10", "3"]
print(sum(only_even(read_numbers(lines))))   # 14
\`\`\`

В памяти в каждый момент находится одно число, сколько бы строк ни было на входе. Так же работают \`for line in file\`, \`range\`, \`map\`, \`filter\`, \`zip\` — все они ленивые.

Когда генератор **не** подходит:

- данные нужны несколько раз — генератор одноразовый, второй проход ничего не выдаст;
- нужен доступ по индексу, \`len()\` или сортировка — для этого нужен список;
- данных немного — тогда разница в памяти не важна, а список проще отлаживать.

Похожий приём — \`collections.deque(maxlen=k)\`: когда нужны только последние k элементов потока, очередь с ограничением хранит ровно k, автоматически выбрасывая старые.

### Откуда берутся утечки памяти в Python
Утечка в Python — это почти всегда **лишняя ссылка**: объект больше не нужен, но кто-то ещё на него ссылается, и сборщик не может его удалить. Типичные источники:

- **Бесконечно растущие кэши.** Глобальный словарь-кэш, в который только добавляют. Сюда же относится \`functools.lru_cache(maxsize=None)\` на функции с большим разнообразием аргументов. Ограничивайте размер: \`lru_cache(maxsize=1024)\`.
- **Списки «для истории»**: логи, события, результаты, которые копятся в атрибуте долгоживущего объекта.
- **Замыкания и обработчики**, захватившие большой объект: пока жива функция, жив и он.
- **Атрибуты класса вместо атрибутов экземпляра**: изменяемый список в теле класса общий для всех экземпляров и живёт вечно.
- **Циклические ссылки** между большими объектами — их освобождает только сборщик мусора, не мгновенно.

Средства борьбы: ограничивать размер кэшей, удалять ненужное (\`del cache[key]\`, \`items.clear()\`), не держать ссылок на временные данные в глобальных переменных, использовать слабые ссылки \`weakref\` (урок pya-1-3) для кэшей объектов.

## Поиск узких мест
### Что такое узкое место
**Узкое место** (bottleneck) — небольшая часть программы, которая определяет её общую скорость или расход памяти. Как горлышко бутылки ограничивает поток жидкости, так одна медленная функция или одна огромная структура ограничивает всю программу.

На практике почти всегда работает правило «80/20»: большая часть времени и памяти уходит на маленький кусок кода. Отсюда главный принцип оптимизации:

> Сначала измерьте, потом оптимизируйте. Интуиция о том, «что тут медленное», ошибается чаще, чем кажется.

Оптимизация «на глаз» обычно усложняет код там, где это ничего не даёт. Порядок работы такой:

- **воспроизведите проблему** на реалистичных данных: «на 1 млн строк скрипт ест 3 ГБ»;
- **измерьте**: профилировщиком времени или памяти найдите, где именно тратится ресурс;
- **исправьте одно место** — самое тяжёлое;
- **измерьте снова** и убедитесь, что стало лучше и результат программы не изменился;
- повторяйте, пока результат не станет достаточным.

### Модуль tracemalloc
\`tracemalloc\` из стандартной библиотеки отслеживает каждое выделение памяти интерпретатором и запоминает, в какой строке кода оно произошло. Основные функции:

- \`tracemalloc.start()\` — начать отслеживание (выделения *до* этого момента не видны);
- \`tracemalloc.get_traced_memory()\` — кортеж \`(current, peak)\`: сколько байт занято отслеживаемыми объектами сейчас и сколько было в пике;
- \`tracemalloc.reset_peak()\` — сбросить пик к текущему значению, чтобы измерить пик следующего участка;
- \`tracemalloc.take_snapshot()\` — снимок: все живые выделения с местом, где они произошли;
- \`tracemalloc.is_tracing()\` — включено ли отслеживание;
- \`tracemalloc.stop()\` — выключить отслеживание и забыть собранные данные.

\`\`\`python
import tracemalloc

tracemalloc.start()
data = [str(i) * 10 for i in range(10_000)]
current, peak = tracemalloc.get_traced_memory()
print(current > 100_000)    # True — список и строки занимают сотни КБ
print(peak >= current)      # True — пик не меньше текущего
tracemalloc.stop()
\`\`\`

Отслеживание замедляет программу и само потребляет память, поэтому включайте его только на время исследования.

### Текущая и пиковая память
Иногда программа в конце занимает мало, но **по пути** требует очень много. Именно пик решает, хватит ли памяти. Сравним сумму через список и через генератор:

\`\`\`python
import tracemalloc

tracemalloc.start()
total1 = sum([x * x for x in range(100_000)])
peak_list = tracemalloc.get_traced_memory()[1]

tracemalloc.reset_peak()
total2 = sum(x * x for x in range(100_000))
peak_gen = tracemalloc.get_traced_memory()[1]
tracemalloc.stop()

print(total1 == total2)        # True — результат одинаковый
print(peak_gen < peak_list)    # True — генератору нужно в тысячи раз меньше
\`\`\`

После строки со списком текущая память снова маленькая (список удалён), но пик показывает, что в какой-то момент он занимал мегабайты. \`reset_peak()\` позволяет измерить пики участков по очереди.

### Снимки и статистика по строкам
Чтобы узнать, **какая строка** выделила больше всего памяти, делают снимок и группируют выделения:

\`\`\`python
import tracemalloc

tracemalloc.start()
names = ["user" + str(i) for i in range(20_000)]
scores = {name: 0 for name in names}

snapshot = tracemalloc.take_snapshot()
stats = snapshot.statistics("lineno")     # группировка по строкам
for stat in stats[:3]:
    print(stat)                           # файл:строка: size=..., count=..., average=...
tracemalloc.stop()
\`\`\`

\`statistics\` возвращает список объектов \`Statistic\`, отсортированный по убыванию размера. У каждого есть \`size\` (байт), \`count\` (число выделений) и \`traceback\` (где они произошли). Ключ группировки: \`"lineno"\` — по строкам, \`"filename"\` — по файлам, \`"traceback"\` — по полной цепочке вызовов (её глубину задаёт \`tracemalloc.start(nframe)\`). У кадра \`stat.traceback[0]\` есть поля \`filename\` и \`lineno\`; чтобы найти в статистике строку конкретной функции, их можно сравнить с данными её объекта кода: \`func.__code__.co_filename\` (файл) и \`func.__code__.co_firstlineno\` (номер строки с \`def\`).

### Сравнение снимков: поиск утечки
Утечку удобно искать сравнением двух снимков: «до» и «после» подозрительной операции. Метод \`snapshot2.compare_to(snapshot1, "lineno")\` возвращает список \`StatisticDiff\` с полем \`size_diff\` — на сколько байт выросли выделения в каждой строке:

\`\`\`python
import tracemalloc

cache = {}

def handle(request_id):
    cache[request_id] = [request_id] * 1000   # забываем чистить кэш — утечка
    return len(cache)

tracemalloc.start()
before = tracemalloc.take_snapshot()
for i in range(500):
    handle(i)
after = tracemalloc.take_snapshot()
diff = after.compare_to(before, "lineno")
print(diff[0].size_diff > 1_000_000)   # True — строка с cache[...] выросла на мегабайты
tracemalloc.stop()
\`\`\`

Если между снимками выполнялась обычная работа, а память в какой-то строке растёт после каждой «порции» — это кандидат на утечку. Ещё проще для маленьких экспериментов сравнивать \`current\` из \`get_traced_memory()\` до и после вызова: функция без утечки возвращает память почти к исходному уровню, функция с утечкой — нет.

### Узкие места по времени: считаем вызовы
Для времени в прошлых уроках мы использовали \`time.perf_counter\`, \`timeit\` и профилировщик \`cProfile\`. Время в каждом запуске немного разное, а вот **количество вызовов** функции — точная и воспроизводимая величина, и часто именно оно выдаёт проблему: функция, вызванная 10 миллионов раз, почти наверняка — узкое место.

Счётчик вызовов можно сделать декоратором:

\`\`\`python
def count_calls(func):
    def wrapper(*args):
        wrapper.calls += 1
        return func(*args)
    wrapper.calls = 0
    return wrapper

@count_calls
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)

fib(20)
print(fib.calls)     # 21891 — экспоненциальный рост, вот оно, узкое место
\`\`\`

\`cProfile\` даёт то же самое для всех функций сразу. Объект \`pstats.Stats\` хранит словарь \`stats\`, где для каждой функции записано число вызовов:

\`\`\`python
import cProfile
import io
import pstats

def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)

profiler = cProfile.Profile()
profiler.enable()
fib(15)
profiler.disable()

stats = pstats.Stats(profiler, stream=io.StringIO())
for (filename, line, name), row in stats.stats.items():
    if name == "fib":
        print(name, row[1])     # fib 1973 — всего вызовов, включая рекурсивные
\`\`\`

В обычной работе вызывают \`stats.sort_stats("cumulative").print_stats(10)\` и смотрят на верх таблицы: функции с наибольшим накопленным временем и числом вызовов.

### Типичные решения найденных проблем
Когда узкое место найдено, решение обычно одно из этих:

- **Слишком много данных в памяти** → генераторы и построчная обработка, \`deque(maxlen=...)\`, обработка порциями.
- **Миллионы маленьких объектов** → \`__slots__\`, кортежи или \`namedtuple\`, \`array\` вместо списков чисел.
- **Повторные вычисления** → кэширование и мемоизация (\`lru_cache\`), но с ограничением \`maxsize\`.
- **Линейный поиск в цикле** → множество или словарь вместо списка (\`in\` за O(1)).
- **Растущая память** → найти, кто держит ссылки (сравнение снимков), и ограничить или очистить.

### Типичные ошибки
- Сравнивать «байты» из \`getsizeof\` между разными машинами и версиями Python. Цифры зависят от разрядности и версии; сравнивайте варианты в одном запуске.
- Считать, что \`getsizeof(список)\` — это вся память списка. Это только «каркас» со ссылками.
- Включать \`tracemalloc\` после того, как данные уже созданы, — он видит только выделения после \`start()\`.
- Оптимизировать без измерения и без проверки, что результат программы не изменился.
- Ставить \`lru_cache(maxsize=None)\` на функцию с бесконечным разнообразием аргументов — это и есть утечка.
- Превращать генератор в список «для удобства» (\`list(gen)\`) посреди конвейера и терять всю экономию.

> Проще всего запомнить так: время ищем профилировщиком и счётчиками вызовов, память — tracemalloc и сравнением снимков; лечим генераторами, слотами, компактными структурами и ограниченными кэшами.`,
    tasks: [
  {
    "q": "Список выделяет память с запасом. Добавляйте в пустой список числа 0, 1, 2, ... по одному через append и после каждого добавления сравнивайте sys.getsizeof(список) с предыдущим значением. Выведите длины списка, при которых размер изменился (то есть произошло перевыделение памяти).\n\nВходные данные:\nОдна строка — целое число n (от 1 до 300): сколько чисел добавить.\n\nВыходные данные:\nОдна строка — длины списка, при которых размер изменился, через пробел, в порядке возрастания.",
    "lang": "python",
    "solution": "import sys\n\nn = int(input())\nitems = []\nlast = sys.getsizeof(items)\nchanges = []\nfor i in range(n):\n    items.append(i)\n    size = sys.getsizeof(items)\n    if size != last:\n        changes.append(str(len(items)))\n        last = size\nprint(\" \".join(changes))",
    "method": "Запоминаем размер пустого списка и после каждого append сравниваем новый размер с запомненным. Сами байты зависят от разрядности Python (в браузере он 32-битный), а вот моменты перевыделения определяются формулой роста списка и одинаковы везде, поэтому печатаем длины, а не байты.",
    "tests": [
      {
        "input": "20",
        "expected": "1 5 9 17"
      },
      {
        "input": "4",
        "expected": "1"
      },
      {
        "input": "100",
        "expected": "1 5 9 17 25 33 41 53 65 77 93"
      }
    ]
  },
  {
    "q": "Сравните две «таблицы» из n строк по m нулей: alias = [[0] * m] * n (все строки — один и тот же список) и separate, где каждая строка создана заново в цикле. Напишите функцию count_lists(obj), которая обходит вложенные списки и считает, сколько РАЗНЫХ объектов-списков в них (одинаковые объекты считаются один раз — запоминайте id в множестве). Затем запишите 1 в alias[0][0] и separate[0][0].\n\nВходные данные:\nДве строки: целое число n (от 1 до 50) и целое число m (от 1 до 50).\n\nВыходные данные:\nТри строки:\n1) alias: число разных списков в alias;\n2) separate: число разных списков в separate;\n3) единиц в alias: X, в separate: Y — сколько всего единиц оказалось в каждой таблице после записи.",
    "lang": "python",
    "solution": "def count_lists(obj, seen=None):\n    if seen is None:\n        seen = set()\n    if not isinstance(obj, list) or id(obj) in seen:\n        return 0\n    seen.add(id(obj))\n    total = 1\n    for item in obj:\n        total += count_lists(item, seen)\n    return total\n\n\nn = int(input())\nm = int(input())\nalias = [[0] * m] * n\nseparate = []\nfor _ in range(n):\n    separate.append([0] * m)\nprint(\"alias:\", count_lists(alias))\nprint(\"separate:\", count_lists(separate))\nalias[0][0] = 1\nseparate[0][0] = 1\nones_alias = 0\nfor row in alias:\n    ones_alias += row.count(1)\nones_sep = 0\nfor row in separate:\n    ones_sep += row.count(1)\nprint(f\"единиц в alias: {ones_alias}, в separate: {ones_sep}\")",
    "method": "Это тот же обход, что и при подсчёте глубокого размера: множество seen хранит id уже посчитанных объектов, поэтому общий объект учитывается один раз. В alias всего два списка (внешний и единственная строка), поэтому он «весит» меньше, но запись в одну строку видна во всех n строках. В separate — n + 1 список и честные независимые строки.",
    "tests": [
      {
        "input": "3\n4",
        "expected": "alias: 2\nseparate: 4\nединиц в alias: 3, в separate: 1"
      },
      {
        "input": "1\n5",
        "expected": "alias: 2\nseparate: 2\nединиц в alias: 1, в separate: 1"
      },
      {
        "input": "10\n2",
        "expected": "alias: 2\nseparate: 11\nединиц в alias: 10, в separate: 1"
      }
    ]
  },
  {
    "q": "Создайте класс Point со слотами: __slots__ = (\"x\", \"y\"), в __init__ задаются x и y. Создайте точку Point(0, 0) и попробуйте записать в неё атрибуты из входных данных. Для каждой попытки выведите результат.\n\nВходные данные:\nВ первой строке — целое число k (от 1 до 10). Далее k строк: имя атрибута и целое значение через пробел.\n\nВыходные данные:\nДля каждой попытки строку «имя = значение», если запись удалась, или «имя: нет слота», если возникла ошибка AttributeError. В последней строке — текущие координаты в виде x=X y=Y и через пробел True или False: есть ли у точки атрибут __dict__.",
    "lang": "python",
    "solution": "class Point:\n    __slots__ = (\"x\", \"y\")\n\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\n\np = Point(0, 0)\nk = int(input())\nfor _ in range(k):\n    name, value = input().split()\n    try:\n        setattr(p, name, int(value))\n        print(name, \"=\", value)\n    except AttributeError:\n        print(name + \": нет слота\")\nprint(f\"x={p.x} y={p.y}\", hasattr(p, \"__dict__\"))",
    "method": "__slots__ перечисляет все атрибуты экземпляра, и словаря __dict__ у объекта нет. Поэтому setattr с именем не из списка слотов вызывает AttributeError. Имя атрибута пришло строкой, поэтому записываем через setattr. hasattr(p, \"__dict__\") всегда False — именно на отсутствии словаря и строится экономия памяти.",
    "tests": [
      {
        "input": "3\nx 5\nz 1\ny -2",
        "expected": "x = 5\nz: нет слота\ny = -2\nx=5 y=-2 False"
      },
      {
        "input": "1\ncolor 7",
        "expected": "color: нет слота\nx=0 y=0 False"
      },
      {
        "input": "4\ny 10\nx 3\nx 4\nname 1",
        "expected": "y = 10\nx = 3\nx = 4\nname: нет слота\nx=4 y=10 False"
      }
    ]
  },
  {
    "q": "Проверьте, как __slots__ ведут себя при наследовании. Классы:\n- Point: __slots__ = (\"x\", \"y\");\n- Point3(Point): __slots__ = (\"z\",);\n- Tagged(Point): без своих __slots__.\nДля каждого запроса создайте пустой экземпляр нужного класса (без __init__ с аргументами) и попробуйте записать в него атрибут.\n\nВходные данные:\nВ первой строке — целое число k (от 1 до 10). Далее k строк: имя класса (Point, Point3 или Tagged) и имя атрибута через пробел.\n\nВыходные данные:\nДля каждого запроса строку «Класс.атрибут: ok» или «Класс.атрибут: AttributeError». Затем три строки вида «Класс __dict__: True/False» для Point, Point3 и Tagged в этом порядке.",
    "lang": "python",
    "solution": "class Point:\n    __slots__ = (\"x\", \"y\")\n\n\nclass Point3(Point):\n    __slots__ = (\"z\",)\n\n\nclass Tagged(Point):\n    pass\n\n\nclasses = {\"Point\": Point, \"Point3\": Point3, \"Tagged\": Tagged}\nk = int(input())\nfor _ in range(k):\n    cls_name, attr = input().split()\n    obj = classes[cls_name]()\n    try:\n        setattr(obj, attr, 1)\n        print(f\"{cls_name}.{attr}: ok\")\n    except AttributeError:\n        print(f\"{cls_name}.{attr}: AttributeError\")\nfor name in [\"Point\", \"Point3\", \"Tagged\"]:\n    print(name, \"__dict__:\", hasattr(classes[name](), \"__dict__\"))",
    "method": "Слоты наследуются: у Point3 доступны x, y из родителя и свой z. Наследник без собственных __slots__ (Tagged) снова получает __dict__, поэтому в него можно записать что угодно — и экономия памяти пропадает. Это частая ошибка: объявив слоты в базовом классе, забыть их в наследниках.",
    "tests": [
      {
        "input": "3\nPoint x\nPoint z\nPoint3 z",
        "expected": "Point.x: ok\nPoint.z: AttributeError\nPoint3.z: ok\nPoint __dict__: False\nPoint3 __dict__: False\nTagged __dict__: True"
      },
      {
        "input": "2\nTagged color\nPoint3 color",
        "expected": "Tagged.color: ok\nPoint3.color: AttributeError\nPoint __dict__: False\nPoint3 __dict__: False\nTagged __dict__: True"
      },
      {
        "input": "4\nTagged x\nPoint y\nPoint3 x\nPoint name",
        "expected": "Tagged.x: ok\nPoint.y: ok\nPoint3.x: ok\nPoint.name: AttributeError\nPoint __dict__: False\nPoint3 __dict__: False\nTagged __dict__: True"
      }
    ]
  },
  {
    "q": "Обработайте поток строк конвейером генераторов, не создавая промежуточных списков:\n- read_numbers(lines) — выдаёт целые числа из непустых строк (пробелы по краям убрать);\n- only_positive(numbers) — пропускает только числа больше нуля;\n- running_total(numbers) — выдаёт накопленную сумму после каждого числа.\nСохраняйте только последние 3 накопленные суммы с помощью collections.deque(maxlen=3).\n\nВходные данные:\nВ первой строке — целое число k (от 1 до 20). Далее k строк: в каждой целое число (от -100 до 100) или пустая строка.\n\nВыходные данные:\nДве строки: итоговая сумма положительных чисел (0, если их нет); последние не более трёх накопленных сумм через пробел (если сумм нет — выведите пустую строку).",
    "lang": "python",
    "solution": "from collections import deque\n\n\ndef read_numbers(lines):\n    for line in lines:\n        line = line.strip()\n        if line:\n            yield int(line)\n\n\ndef only_positive(numbers):\n    for n in numbers:\n        if n > 0:\n            yield n\n\n\ndef running_total(numbers):\n    total = 0\n    for n in numbers:\n        total += n\n        yield total\n\n\ndef read_lines(k):\n    for _ in range(k):\n        yield input()\n\n\nk = int(input())\nlast = deque(maxlen=3)\nfor value in running_total(only_positive(read_numbers(read_lines(k)))):\n    last.append(value)\nprint(last[-1] if last else 0)\nprint(\" \".join(str(v) for v in last))",
    "method": "Каждый генератор берёт по одному элементу у предыдущего и сразу отдаёт дальше, поэтому в памяти никогда не лежит весь поток. deque(maxlen=3) хранит ровно три последних значения и сам выбрасывает старые — так в памяти остаётся только то, что нужно для ответа. Даже чтение строк оформлено генератором read_lines.",
    "tests": [
      {
        "input": "6\n5\n\n-3\n2\n 4 \n1",
        "expected": "12\n7 11 12"
      },
      {
        "input": "3\n-1\n\n-7",
        "expected": "0"
      },
      {
        "input": "4\n10\n20\n30\n40",
        "expected": "100\n30 60 100"
      }
    ]
  },
  {
    "q": "С помощью tracemalloc сравните пиковую память при суммировании квадратов чисел от 0 до n-1 двумя способами: через список sum([x * x for x in range(n)]) и через генераторное выражение sum(x * x for x in range(n)). Перед вторым измерением сбросьте пик через tracemalloc.reset_peak(). Не печатайте байты — они зависят от платформы.\n\nВходные данные:\nОдна строка — целое число n (от 50000 до 300000).\n\nВыходные данные:\nТри строки: сумма квадратов; «Суммы равны: True» (или False); «Генератор экономнее: True» (или False) — правда ли, что пик при генераторе меньше пика при списке.",
    "lang": "python",
    "solution": "import tracemalloc\n\nn = int(input())\ntracemalloc.start()\ntotal_list = sum([x * x for x in range(n)])\npeak_list = tracemalloc.get_traced_memory()[1]\ntracemalloc.reset_peak()\ntotal_gen = sum(x * x for x in range(n))\npeak_gen = tracemalloc.get_traced_memory()[1]\ntracemalloc.stop()\nprint(total_list)\nprint(\"Суммы равны:\", total_list == total_gen)\nprint(\"Генератор экономнее:\", peak_gen < peak_list)",
    "method": "get_traced_memory() возвращает (current, peak). После первой строки список уже удалён, но пик помнит, что он занимал сотни килобайт. reset_peak() опускает пик до текущего уровня, и второе измерение видит только генератор, которому нужно несколько сотен байт. Сравнение пиков устойчиво, а конкретные числа байт на 32- и 64-битном Python разные, поэтому их не печатаем.",
    "tests": [
      {
        "input": "50000",
        "expected": "41665416675000\nСуммы равны: True\nГенератор экономнее: True"
      },
      {
        "input": "100000",
        "expected": "333328333350000\nСуммы равны: True\nГенератор экономнее: True"
      },
      {
        "input": "300000",
        "expected": "8999955000050000\nСуммы равны: True\nГенератор экономнее: True"
      }
    ]
  },
  {
    "q": "Найдите утечку памяти с помощью tracemalloc. Функция handle(request_id) создаёт временные данные data = [request_id] * 100 и возвращает len(data). В режиме leak она дополнительно сохраняет data в глобальный словарь cache[request_id] и никогда его не чистит. Вызовите handle для request_id от 0 до n-1 и сравните текущую память (current из get_traced_memory) до и после вызовов.\n\nВходные данные:\nДве строки: режим (leak или clean) и целое число n (от 2000 до 10000).\n\nВыходные данные:\nДве строки: «записей в кэше: X»; «утечка» — если current вырос больше чем на 100000 байт, иначе «утечки нет».",
    "lang": "python",
    "solution": "import tracemalloc\n\nmode = input()\nn = int(input())\ncache = {}\n\n\ndef handle(request_id):\n    data = [request_id] * 100\n    if mode == \"leak\":\n        cache[request_id] = data\n    return len(data)\n\n\ntracemalloc.start()\nbefore = tracemalloc.get_traced_memory()[0]\nfor i in range(n):\n    handle(i)\nafter = tracemalloc.get_traced_memory()[0]\ntracemalloc.stop()\nprint(\"записей в кэше:\", len(cache))\nprint(\"утечка\" if after - before > 100_000 else \"утечки нет\")",
    "method": "Функция без утечки возвращает память почти к исходному уровню: временный список удаляется, как только на него не остаётся ссылок. В режиме leak на каждый список ссылается глобальный словарь, и память растёт с каждым вызовом — на тысячи вызовов это сотни килобайт. Порог 100000 байт выбран с большим запасом, чтобы ответ не зависел от разрядности Python.",
    "tests": [
      {
        "input": "leak\n3000",
        "expected": "записей в кэше: 3000\nутечка"
      },
      {
        "input": "clean\n3000",
        "expected": "записей в кэше: 0\nутечки нет"
      },
      {
        "input": "leak\n10000",
        "expected": "записей в кэше: 10000\nутечка"
      }
    ]
  },
  {
    "q": "С помощью снимка tracemalloc определите, какая функция выделила больше всего памяти. Функции make_a(n), make_b(n) и make_c(n) состоят из одной строки return [0] * n. Вызовите их с размерами из входных данных, сохраните результаты в переменных, сделайте снимок take_snapshot() и сгруппируйте его по строкам statistics(\"lineno\"). Для каждой функции найдите в статистике строку её тела (файл — func.__code__.co_filename, номер строки — func.__code__.co_firstlineno + 1) и возьмите её size.\n\nВходные данные:\nОдна строка — три целых числа a, b, c через пробел (от 1000 до 200000, все различаются хотя бы на 1000).\n\nВыходные данные:\nОдна строка — имена функций (make_a, make_b, make_c) через пробел в порядке убывания выделенной памяти.",
    "lang": "python",
    "solution": "import tracemalloc\n\n\ndef make_a(n):\n    return [0] * n\n\n\ndef make_b(n):\n    return [0] * n\n\n\ndef make_c(n):\n    return [0] * n\n\n\na, b, c = map(int, input().split())\ntracemalloc.start()\nra = make_a(a)\nrb = make_b(b)\nrc = make_c(c)\nsnapshot = tracemalloc.take_snapshot()\ntracemalloc.stop()\n\nsizes = {}\nfor func in [make_a, make_b, make_c]:\n    code = func.__code__\n    sizes[func.__name__] = 0\n    for stat in snapshot.statistics(\"lineno\"):\n        frame = stat.traceback[0]\n        if frame.filename == code.co_filename and frame.lineno == code.co_firstlineno + 1:\n            sizes[func.__name__] = stat.size\norder = sorted(sizes, key=lambda name: sizes[name], reverse=True)\nprint(\" \".join(order))",
    "method": "statistics(\"lineno\") группирует все живые выделения по месту в коде: у каждого Statistic есть size, count и traceback, где traceback[0] — файл и строка. Номер строки тела функции получаем из её объекта кода: co_firstlineno — строка def, тело на следующей. Списки сохранены в переменных, поэтому к моменту снимка они живы. Сортируем имена по размеру.",
    "tests": [
      {
        "input": "1000 50000 20000",
        "expected": "make_b make_c make_a"
      },
      {
        "input": "200000 3000 100000",
        "expected": "make_a make_c make_b"
      },
      {
        "input": "5000 7000 9000",
        "expected": "make_c make_b make_a"
      }
    ]
  },
  {
    "q": "Измерьте узкое место по числу вызовов с помощью cProfile. Профилируйте вызов fib(n) для наивной рекурсии fib(n) = n при n < 2, иначе fib(n - 1) + fib(n - 2), а затем — для версии memo_fib с декоратором functools.lru_cache(maxsize=None). Число вызовов каждой функции возьмите из pstats.Stats(profiler, stream=io.StringIO()).stats: ключ — (файл, строка, имя функции), значение — кортеж, второй элемент которого (индекс 1) — общее число вызовов.\n\nВходные данные:\nОдна строка — целое число n (от 1 до 22).\n\nВыходные данные:\nТри строки: значение fib(n); «fib: X вызовов»; «memo_fib: Y вызовов».",
    "lang": "python",
    "solution": "import cProfile\nimport io\nimport pstats\nfrom functools import lru_cache\n\n\ndef fib(n):\n    return n if n < 2 else fib(n - 1) + fib(n - 2)\n\n\n@lru_cache(maxsize=None)\ndef memo_fib(n):\n    return n if n < 2 else memo_fib(n - 1) + memo_fib(n - 2)\n\n\ndef count_calls(call, name):\n    profiler = cProfile.Profile()\n    profiler.enable()\n    result = call()\n    profiler.disable()\n    stats = pstats.Stats(profiler, stream=io.StringIO())\n    total = 0\n    for key, row in stats.stats.items():\n        if key[2] == name:\n            total += row[1]\n    return result, total\n\n\nn = int(input())\nvalue, naive = count_calls(lambda: fib(n), \"fib\")\n_, memo = count_calls(lambda: memo_fib(n), \"memo_fib\")\nprint(value)\nprint(f\"fib: {naive} вызовов\")\nprint(f\"memo_fib: {memo} вызовов\")",
    "method": "Время в профиле каждый раз немного разное, а число вызовов — точное. stats.stats хранит для каждой функции кортеж, где индекс 1 — все вызовы, включая рекурсивные. Наивный fib вызывается экспоненциально много раз, версия с lru_cache — всего n + 1 раз: каждый аргумент вычисляется однажды. Именно так число вызовов указывает на узкое место.",
    "tests": [
      {
        "input": "10",
        "expected": "55\nfib: 177 вызовов\nmemo_fib: 11 вызовов"
      },
      {
        "input": "1",
        "expected": "1\nfib: 1 вызовов\nmemo_fib: 1 вызовов"
      },
      {
        "input": "20",
        "expected": "6765\nfib: 21891 вызовов\nmemo_fib: 21 вызовов"
      }
    ]
  },
  {
    "q": "Найдите горячие функции программы через cProfile. Функция process(words) для каждого слова вызывает normalize(word) (переводит в нижний регистр), затем для нормализованного слова вызывает is_new(word, seen), где seen — список уже встреченных слов; новые слова добавляются в seen. Для каждой буквы каждого нового слова вызывается is_vowel(ch) (гласные — буквы aeiou), функция process возвращает число гласных в новых словах. Профилируйте один вызов process и выведите число вызовов функций.\n\nВходные данные:\nОдна строка — слова из латинских букв через пробел (от 1 до 30 слов).\n\nВыходные данные:\nПервая строка — результат process. Затем по строке «имя: число_вызовов» для функций normalize, is_new, is_vowel, отсортированных по убыванию числа вызовов, при равенстве — по имени.",
    "lang": "python",
    "solution": "import cProfile\nimport io\nimport pstats\n\n\ndef normalize(word):\n    return word.lower()\n\n\ndef is_new(word, seen):\n    return word not in seen\n\n\ndef is_vowel(ch):\n    return ch in \"aeiou\"\n\n\ndef process(words):\n    seen = []\n    vowels = 0\n    for word in words:\n        word = normalize(word)\n        if is_new(word, seen):\n            seen.append(word)\n            for ch in word:\n                if is_vowel(ch):\n                    vowels += 1\n    return vowels\n\n\nwords = input().split()\nprofiler = cProfile.Profile()\nprofiler.enable()\nresult = process(words)\nprofiler.disable()\nstats = pstats.Stats(profiler, stream=io.StringIO())\ncalls = {}\nfor key, row in stats.stats.items():\n    if key[2] in (\"normalize\", \"is_new\", \"is_vowel\"):\n        calls[key[2]] = row[1]\nprint(result)\nfor name in sorted(calls, key=lambda name: (-calls[name], name)):\n    print(f\"{name}: {calls[name]}\")",
    "method": "cProfile записывает каждый вызов каждой функции. Из pstats.Stats берём словарь stats и оставляем три интересные функции. normalize и is_new вызываются по разу на слово, is_vowel — по разу на букву нового слова, поэтому на длинных словах именно она становится самой «горячей». Сортировка по ключу (-вызовы, имя) делает порядок однозначным.",
    "tests": [
      {
        "input": "Apple banana apple Kiwi",
        "expected": "7\nis_vowel: 15\nis_new: 4\nnormalize: 4"
      },
      {
        "input": "a",
        "expected": "1\nis_new: 1\nis_vowel: 1\nnormalize: 1"
      },
      {
        "input": "Python is fun and python IS great",
        "expected": "6\nis_vowel: 19\nis_new: 7\nnormalize: 7"
      }
    ]
  }
],
    quiz: [
  {
    "q": "Что возвращает sys.getsizeof(список)?",
    "o": [
      "Размер списка вместе со всеми элементами",
      "Размер самого объекта-списка (заголовок и массив ссылок) без объектов-элементов",
      "Число элементов списка",
      "Объём свободной памяти"
    ],
    "a": 1,
    "e": "getsizeof считает «неглубокий» размер: только сам объект. Элементы, на которые список ссылается, не учитываются."
  },
  {
    "q": "Почему в задачах курса нельзя печатать конкретные байты из sys.getsizeof?",
    "o": [
      "getsizeof работает только в терминале",
      "Числа случайны при каждом запуске",
      "Python в браузере (Pyodide) 32-битный, размеры там другие, чем в 64-битном CPython",
      "getsizeof возвращает килобайты"
    ],
    "a": 2,
    "e": "Размеры зависят от разрядности и версии интерпретатора. Надёжны только сравнения вариантов в одном запуске."
  },
  {
    "q": "Что делает объявление __slots__ = (\"x\", \"y\") в классе?",
    "o": [
      "Экземпляры получают только атрибуты x и y в компактных ячейках и не имеют __dict__",
      "Делает атрибуты x и y приватными",
      "Запрещает менять x и y после создания",
      "Создаёт атрибуты класса x и y со значением None"
    ],
    "a": 0,
    "e": "Слоты заменяют словарь экземпляра фиксированными ячейками: меньше памяти, но новые атрибуты добавить нельзя."
  },
  {
    "q": "Класс Base объявил __slots__, а наследник Child(Base) — нет. Что будет с экземплярами Child?",
    "o": [
      "Они тоже без __dict__",
      "У них снова появится __dict__, экономия пропадёт",
      "Возникнет ошибка при создании класса",
      "Слоты родителя перестанут работать"
    ],
    "a": 1,
    "e": "Слоты действуют только в классе, где объявлены. Наследник без своих __slots__ получает словарь экземпляра."
  },
  {
    "q": "Чем генератор лучше списка при суммировании миллиона чисел?",
    "o": [
      "Он вычисляет сумму быстрее в 10 раз",
      "Его можно перебрать сколько угодно раз",
      "Он хранит только своё состояние, а не все элементы, поэтому нужна почти постоянная память",
      "Он поддерживает доступ по индексу"
    ],
    "a": 2,
    "e": "Генератор выдаёт элементы по одному. Его размер не зависит от количества элементов, но он одноразовый и без индексов."
  },
  {
    "q": "Что возвращает tracemalloc.get_traced_memory()?",
    "o": [
      "Список всех объектов",
      "Кортеж (current, peak) — текущий и пиковый объём отслеживаемой памяти в байтах",
      "Объём всей оперативной памяти компьютера",
      "Снимок памяти"
    ],
    "a": 1,
    "e": "current — сколько занято сейчас, peak — максимум с момента start() или последнего reset_peak()."
  },
  {
    "q": "Вы включили tracemalloc.start() после создания большого списка. Увидит ли tracemalloc этот список?",
    "o": [
      "Да, он видит все объекты программы",
      "Да, но только в снимке",
      "Только если вызвать reset_peak()",
      "Нет, отслеживаются только выделения после start()"
    ],
    "a": 3,
    "e": "tracemalloc запоминает выделения с момента включения, поэтому его запускают до исследуемого кода."
  },
  {
    "q": "Как с помощью tracemalloc найти строку кода, в которой растёт память?",
    "o": [
      "Сделать два снимка take_snapshot() до и после и вызвать after.compare_to(before, \"lineno\")",
      "Вызвать tracemalloc.find_leak()",
      "Посмотреть sys.getsizeof(globals())",
      "Вызвать gc.collect() и посмотреть результат"
    ],
    "a": 0,
    "e": "compare_to возвращает список StatisticDiff, отсортированный по росту размера, с size_diff для каждой строки."
  },
  {
    "q": "Что из этого — типичная причина утечки памяти в Python?",
    "o": [
      "Использование генераторов",
      "Объявление __slots__",
      "Словарь-кэш, в который только добавляют и никогда не удаляют",
      "Частые вызовы функций"
    ],
    "a": 2,
    "e": "Утечка в Python — это лишняя ссылка: бесконечно растущий кэш держит объекты, которые больше не нужны."
  },
  {
    "q": "Почему при поиске узких мест по времени полезно смотреть на число вызовов функций?",
    "o": [
      "Число вызовов всегда равно времени в миллисекундах",
      "Число вызовов точно и воспроизводимо, а аномально большое число часто и есть проблема",
      "cProfile не умеет измерять время",
      "Это единственное, что показывает pstats"
    ],
    "a": 1,
    "e": "Время колеблется от запуска к запуску, а счётчик вызовов — нет. Экспоненциальная рекурсия или вызов в двойном цикле сразу видны по числу вызовов."
  }
]
  },
  {
    id: "pya-16-1",
    body: `## Зачем нужны автоматические тесты
Пока программа маленькая, её можно проверить руками: запустить, ввести пару значений, посмотреть на вывод. Но код растёт, его меняют, и каждое изменение может сломать то, что раньше работало. Проверять всё вручную после каждой правки долго и скучно, поэтому со временем проверять перестают — и ошибки уходят к пользователям.

**Автоматический тест** — это код, который вызывает ваш код с известными входными данными и проверяет, что результат совпадает с ожидаемым. Тесты запускаются одной командой за секунды, и их можно прогонять после каждого изменения. Это даёт:

- **уверенность при изменениях**: переписали функцию быстрее — тесты сразу скажут, не сломался ли результат (вспомните правило прошлого урока «оптимизируй и проверяй, что результат не изменился»);
- **документацию**: тест показывает, как функцию вызывать и что она возвращает;
- **лучший дизайн**: код, который легко тестировать, обычно разбит на небольшие независимые функции.

В курсе для начинающих вы уже встречали оператор \`assert\`: \`assert add(2, 2) == 4\` молча проходит или выбрасывает \`AssertionError\`. Это зародыш теста. Но у голого \`assert\` есть недостатки: первая же неудача останавливает программу, нет отчёта о том, сколько проверок прошло, нет удобной подготовки данных. Стандартная библиотека Python предлагает два инструмента для настоящих тестов: \`unittest\` и \`doctest\`. Самый популярный сторонний инструмент, \`pytest\`, разберём в следующем уроке.

## Модуль unittest
### Первый тест
\`unittest\` устроен по образцу JUnit из мира Java. Тесты пишутся как **методы класса**, унаследованного от \`unittest.TestCase\`. Каждый метод, имя которого начинается с \`test\`, — отдельный тест:

\`\`\`python
import unittest

def add(a, b):
    return a + b

class TestAdd(unittest.TestCase):
    def test_positive(self):
        self.assertEqual(add(2, 3), 5)

    def test_negative(self):
        self.assertEqual(add(-1, -1), -2)

    def test_zero(self):
        self.assertEqual(add(0, 0), 0)

if __name__ == "__main__":
    unittest.main()
\`\`\`

Запуск файла выводит в поток ошибок (stderr) примерно такое:

\`\`\`text
...
----------------------------------------------------------------------
Ran 3 tests in 0.000s

OK
\`\`\`

Каждая точка — пройденный тест. Провал обозначается буквой \`F\`, ошибка — \`E\`, пропуск — \`s\`. Методы без префикса \`test\` тестами не считаются — это удобно для вспомогательных функций внутри класса.

### Как запускать тесты
В реальном проекте тесты лежат в отдельных файлах с именами \`test_*.py\` (часто в папке \`tests/\`), и запускают их из терминала:

\`\`\`bash
python -m unittest                    # найти и запустить все test_*.py в текущей папке
python -m unittest test_math.py       # один файл
python -m unittest test_math.TestAdd.test_zero   # один тест
python -m unittest -v                 # подробный вывод: имя и результат каждого теста
\`\`\`

Автоматический поиск тестов называется **discovery**: unittest ищет файлы \`test*.py\`, в них — классы-наследники \`TestCase\`, в классах — методы \`test*\`.

### Запуск из кода: TestLoader, TestSuite, TextTestRunner
Тесты можно запустить и прямо из программы — так мы будем делать в задачах. Понадобятся три объекта:

- \`unittest.TestLoader()\` — **загрузчик**: собирает тесты; \`loadTestsFromTestCase(Класс)\` возвращает набор всех \`test*\`-методов класса (они идут в алфавитном порядке имён);
- \`unittest.TestSuite()\` — **набор тестов**; в него можно добавлять тесты вручную: \`suite.addTest(TestAdd("test_zero"))\` — так тесты выполнятся в порядке добавления;
- \`unittest.TextTestRunner(stream=..., verbosity=...)\` — **исполнитель**: запускает набор и печатает отчёт в поток \`stream\`.

Метод \`run\` исполнителя возвращает объект **результата** (\`TestResult\`) с полями:

- \`testsRun\` — сколько тестов выполнено;
- \`failures\` — список пар \`(тест, текст_трассировки)\` для **проваленных** проверок;
- \`errors\` — такой же список для тестов, где случилось **неожиданное исключение**;
- \`skipped\` — список пропущенных тестов с причинами;
- \`expectedFailures\` — тесты, которые «ожидаемо» провалились;
- \`wasSuccessful()\` — \`True\`, если нет ни провалов, ни ошибок.

\`\`\`python
import io
import unittest

def add(a, b):
    return a + b

class TestAdd(unittest.TestCase):
    def test_positive(self):
        self.assertEqual(add(2, 3), 5)

    def test_wrong(self):
        self.assertEqual(add(2, 2), 5)    # специально неверное ожидание

suite = unittest.TestLoader().loadTestsFromTestCase(TestAdd)
runner = unittest.TextTestRunner(stream=io.StringIO(), verbosity=0)
result = runner.run(suite)

print("Запущено:", result.testsRun)          # Запущено: 2
print("Провалено:", len(result.failures))    # Провалено: 1
print("Успех:", result.wasSuccessful())      # Успех: False
for test, trace in result.failures:
    print(test.id().split(".")[-1])          # test_wrong
    print(trace.strip().splitlines()[-1])    # AssertionError: 4 != 5
\`\`\`

\`stream=io.StringIO()\` направляет стандартный отчёт с точками и трассировками в строку в памяти (модуль \`io\`), а не в поток ошибок: так вывод программы содержит только то, что мы напечатали сами. Метод \`test.id()\` возвращает полное имя теста вида \`__main__.TestAdd.test_wrong\`, последняя часть — имя метода. То же имя без префиксов хранится в атрибуте теста \`test._testMethodName\` — удобно для коротких отчётов.

> Вызов unittest.main() в конце файла удобен в терминале, но он сам завершает программу (вызывает sys.exit). Внутри программы, которая должна работать дальше, используйте TextTestRunner или unittest.main(exit=False).

### Методы проверки
У \`TestCase\` много методов \`assert...\`. Они не только проверяют условие, но и пишут понятное сообщение при провале:

- \`assertEqual(a, b)\` / \`assertNotEqual(a, b)\` — \`a == b\` / \`a != b\`;
- \`assertTrue(x)\` / \`assertFalse(x)\` — истинность значения;
- \`assertIs(a, b)\` / \`assertIsNone(x)\` / \`assertIsNotNone(x)\` — проверка идентичности;
- \`assertIn(a, b)\` / \`assertNotIn(a, b)\` — вхождение элемента в коллекцию;
- \`assertIsInstance(obj, cls)\` — тип объекта;
- \`assertGreater(a, b)\`, \`assertLess(a, b)\`, \`assertGreaterEqual\`, \`assertLessEqual\` — сравнения;
- \`assertAlmostEqual(a, b, places=7)\` — равенство дробных чисел с округлением (\`0.1 + 0.2 == 0.3\` ложно, а «почти равно» — истинно);
- \`assertCountEqual(a, b)\` — одинаковые элементы в любом порядке;
- \`assertRaises(Exc)\` — код должен выбросить исключение.

\`\`\`python
import unittest

class TestExamples(unittest.TestCase):
    def test_float(self):
        self.assertAlmostEqual(0.1 + 0.2, 0.3)

    def test_in(self):
        self.assertIn("py", "python")

    def test_items(self):
        self.assertCountEqual([3, 1, 2], [1, 2, 3])
\`\`\`

Почему не писать везде \`self.assertTrue(a == b)\`? Потому что при провале он скажет только \`False is not true\`, а \`assertEqual(a, b)\` покажет оба значения: \`AssertionError: 4 != 5\`. Последним аргументом любой проверки можно передать своё сообщение: \`self.assertEqual(x, 5, "неверная сумма корзины")\`.

### Провал и ошибка — в чём разница
unittest различает два вида неудач:

- **провал** (failure, \`F\`) — проверка \`assert...\` не выполнилась: код отработал, но результат неверный;
- **ошибка** (error, \`E\`) — во время теста возникло **другое** исключение: \`ZeroDivisionError\`, \`KeyError\`, \`TypeError\`... Тест не дошёл до проверки — сломан сам код или сам тест.

\`\`\`python
class TestKinds(unittest.TestCase):
    def test_failure(self):
        self.assertEqual(1 + 1, 3)     # провал → в result.failures

    def test_error(self):
        {}["нет такого ключа"]          # KeyError → в result.errors
\`\`\`

Разделение полезно при чтении отчёта: провалы обычно говорят «логика неверна», ошибки — «что-то упало».

### Проверка исключений: assertRaises
Часто нужно проверить, что функция **правильно отказывается** работать с плохими данными. \`assertRaises\` используют как контекстный менеджер:

\`\`\`python
import unittest

def parse_age(text):
    age = int(text)                 # "abc" → ValueError
    if age < 0:
        raise ValueError("возраст не может быть отрицательным")
    return age

class TestParseAge(unittest.TestCase):
    def test_ok(self):
        self.assertEqual(parse_age("42"), 42)

    def test_negative(self):
        with self.assertRaises(ValueError) as ctx:
            parse_age("-5")
        self.assertIn("отрицательным", str(ctx.exception))
\`\`\`

Тест проходит, если внутри блока \`with\` было выброшено исключение указанного типа (или его наследника). Если исключения не было — это **провал** с сообщением \`ValueError not raised\`. Если выброшено исключение **другого** типа — оно пролетает дальше, и тест засчитывается как **ошибка**. Через \`ctx.exception\` можно добраться до самого объекта исключения и проверить сообщение. Есть и вариант \`assertRaisesRegex(ValueError, "отрицат")\`.

### Подготовка и уборка: setUp и tearDown
Если нескольким тестам нужны одинаковые данные, не копируйте их в каждый метод. Метод \`setUp\` вызывается **перед каждым** тестом, \`tearDown\` — **после каждого**, даже если тест провалился:

\`\`\`python
import io
import unittest

class TestCart(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        print("setUpClass — один раз перед всеми тестами класса")

    def setUp(self):
        print("setUp")
        self.cart = []                  # свежие данные для каждого теста

    def tearDown(self):
        print("tearDown")

    def test_add(self):
        print("test_add")
        self.cart.append("яблоко")
        self.assertEqual(len(self.cart), 1)

    def test_empty(self):
        print("test_empty")
        self.assertEqual(self.cart, [])

    @classmethod
    def tearDownClass(cls):
        print("tearDownClass — один раз после всех")

suite = unittest.TestLoader().loadTestsFromTestCase(TestCart)
unittest.TextTestRunner(stream=io.StringIO()).run(suite)
# setUpClass — один раз перед всеми тестами класса
# setUp
# test_add
# tearDown
# setUp
# test_empty
# tearDown
# tearDownClass — один раз после всех
\`\`\`

Важно: каждый тест получает **новый экземпляр** класса и свежий \`self.cart\`. Тест \`test_empty\` проходит, хотя \`test_add\` что-то добавил, — тесты изолированы друг от друга. Это главное правило хороших тестов: **результат теста не должен зависеть от других тестов и от порядка их запуска**.

\`setUpClass\` и \`tearDownClass\` — методы класса (декоратор \`@classmethod\`) для дорогой подготовки, которую нужно выполнить один раз: создать временную базу данных, прочитать большой файл. Если \`setUp\` выбросит исключение, тест засчитывается как ошибка, а \`tearDown\` для него не вызывается.

### Подтесты: subTest
Когда одну проверку нужно повторить на многих данных, цикл внутри теста неудобен: первая же неудача остановит цикл. Контекстный менеджер \`self.subTest(...)\` превращает каждую итерацию в отдельную проверку:

\`\`\`python
import io
import unittest

def is_even(n):
    return n % 2 == 0

class TestEven(unittest.TestCase):
    def test_many(self):
        cases = [(2, True), (3, False), (5, True), (8, True)]
        for n, expected in cases:
            with self.subTest(n=n):
                self.assertEqual(is_even(n), expected)

result = unittest.TextTestRunner(stream=io.StringIO()).run(
    unittest.TestLoader().loadTestsFromTestCase(TestEven))
print(result.testsRun, len(result.failures))   # 1 1
\`\`\`

Тест один (\`testsRun == 1\`), но каждая неудачная итерация попадает в \`failures\` отдельно, с параметрами в описании (\`(n=5)\`), и цикл продолжается после неудачи. Здесь неверно само ожидание \`(5, True)\` — тест тоже может ошибаться.

### Пропуск тестов
Иногда тест нужно временно отключить или запускать только при определённых условиях. Для этого есть декораторы:

- \`@unittest.skip("причина")\` — пропустить всегда;
- \`@unittest.skipIf(условие, "причина")\` — пропустить, если условие истинно;
- \`@unittest.skipUnless(условие, "причина")\` — пропустить, если условие ложно;
- \`@unittest.expectedFailure\` — тест **должен** провалиться (известная ошибка); если он вдруг пройдёт, это отметят как «неожиданный успех».

\`\`\`python
import sys
import unittest

class TestPlatform(unittest.TestCase):
    @unittest.skipIf(sys.platform == "win32", "только для Linux и macOS")
    def test_paths(self):
        self.assertEqual("/".join(["a", "b"]), "a/b")

    @unittest.skip("функция ещё не написана")
    def test_future(self):
        pass
\`\`\`

Пропущенные тесты попадают в \`result.skipped\` и считаются в \`testsRun\`, но не делают результат неуспешным. Внутри теста пропуск можно вызвать и вручную: \`self.skipTest("нет сети")\`.

### Свой отчёт: наследник TestResult
\`TextTestRunner\` печатает стандартный отчёт, но результаты можно собирать и самостоятельно. Класс \`unittest.TestResult\` вызывает свои методы при каждом событии: \`addSuccess(test)\`, \`addFailure(test, err)\`, \`addError(test, err)\`, \`addSkip(test, reason)\`. Унаследуйтесь и переопределите нужные:

\`\`\`python
import unittest

class ShortResult(unittest.TestResult):
    def __init__(self):
        super().__init__()
        self.lines = []

    def addSuccess(self, test):
        super().addSuccess(test)
        self.lines.append(test.id().split(".")[-1] + ": ok")

    def addFailure(self, test, err):
        super().addFailure(test, err)
        self.lines.append(test.id().split(".")[-1] + ": FAIL")

class TestDemo(unittest.TestCase):
    def test_a(self):
        self.assertTrue(True)

    def test_b(self):
        self.assertTrue(False)

result = ShortResult()
unittest.TestLoader().loadTestsFromTestCase(TestDemo).run(result)
print("\\n".join(result.lines))
# test_a: ok
# test_b: FAIL
\`\`\`

Набор тестов можно запустить напрямую методом \`suite.run(result)\` — исполнитель для этого не обязателен. Тестовые методы можно добавлять в класс и программно — через \`setattr(Класс, "test_имя", функция)\` до загрузки тестов: так из таблицы данных получается по отдельному тесту на каждую строку. Так устроены плагины отчётов в CI-системах и IDE.

### Как писать хорошие тесты
- **Один тест — одна мысль.** Имя метода говорит, что проверяется: \`test_empty_list_returns_zero\`.
- **Проверяйте граничные случаи**: пустые данные, ноль, отрицательные числа, один элемент, очень большие значения.
- **Тесты независимы**: никаких общих изменяемых переменных между тестами; всё нужное готовит \`setUp\`.
- **Тесты быстрые и детерминированные**: никаких случайных чисел без фиксированного зерна, сети и зависимостей от текущего времени.
- **Сначала увидьте тест красным.** Новый тест полезно запустить на заведомо неверном коде и убедиться, что он падает, — иначе он может не проверять ничего.

## Модуль doctest
### Идея: примеры в документации — это тесты
В строке документации функции (docstring) часто показывают пример использования, как будто его ввели в интерактивную консоль Python. Модуль \`doctest\` находит такие примеры, выполняет их и сравнивает вывод с написанным. Документация и тесты становятся одним целым, и пример в документации никогда не «устареет» незаметно.

\`\`\`python
def square(x):
    """Возвращает квадрат числа.

    >>> square(3)
    9
    >>> square(-4)
    16
    """
    return x * x
\`\`\`

### Формат примеров
Правила doctest повторяют то, как выглядит интерактивная консоль:

- строка, начинающаяся с \`>>> \`, — код, который нужно выполнить;
- строки с \`... \` — продолжение многострочного кода (тело цикла, функции);
- следующие строки до пустой строки или следующего \`>>>\` — **ожидаемый вывод**: то, что консоль напечатала бы (для выражения — его \`repr\`, поэтому строки пишутся в кавычках);
- если код ничего не печатает (присваивание), ожидаемого вывода нет.

\`\`\`python
def greet(name):
    """
    >>> greet("Анна")
    'Привет, Анна!'
    >>> for i in range(2):
    ...     print(greet(str(i)))
    Привет, 0!
    Привет, 1!
    >>> result = greet("Боб")
    >>> len(result)
    12
    """
    return "Привет, " + name + "!"
\`\`\`

Обратите внимание: \`greet("Анна")\` в консоли показывает \`repr\` строки — в кавычках, а \`print(...)\` — текст без кавычек. Сравнение идёт **посимвольно**: лишний пробел, другие кавычки или другой порядок элементов — и пример провален.

### Исключения в doctest
Пример может ожидать исключение. Тогда ожидаемый вывод начинается со строки \`Traceback (most recent call last):\`, середину трассировки заменяют на \`...\`, а важна последняя строка — тип и сообщение исключения:

\`\`\`python
def divide(a, b):
    """
    >>> divide(6, 3)
    2.0
    >>> divide(1, 0)
    Traceback (most recent call last):
        ...
    ZeroDivisionError: division by zero
    """
    return a / b
\`\`\`

doctest сравнивает только тип исключения и его сообщение, а строки трассировки с номерами строк и путями игнорирует.

### Запуск doctest
Самый частый способ — в конце модуля:

\`\`\`python
if __name__ == "__main__":
    import doctest
    doctest.testmod()
\`\`\`

\`doctest.testmod()\` находит все docstring в модуле \`__main__\` (у функций, классов, методов и самого модуля), выполняет примеры и печатает отчёт **только о проваленных**. Если всё хорошо — не печатает ничего. Функция возвращает именованный кортеж \`TestResults(failed=..., attempted=...)\`. Параметр \`verbose=True\` выводит каждый пример.

Из терминала:

\`\`\`bash
python -m doctest mymodule.py        # тихо, если всё прошло
python -m doctest -v mymodule.py     # подробно
python -m doctest README.txt         # примеры из текстового файла
\`\`\`

Последний вариант (\`doctest.testfile\` в коде) проверяет примеры в обычном текстовом файле, например в документации проекта.

### Запуск doctest из кода: Finder, Runner, Parser
\`testmod()\` ищет примеры в модуле \`__main__\`. Если программа запущена необычным способом (в браузере, внутри другой программы, через \`exec\`), там может не оказаться ваших функций, и \`testmod()\` честно сообщит \`attempted=0\`. Именно так обстоит дело в среде задач этого курса, поэтому в задачах мы работаем с doctest на уровне его «деталей»:

- \`doctest.DocTestFinder().find(obj, name, globs=...)\` — найти примеры в docstring объекта; возвращает список объектов \`DocTest\`; \`globs\` — словарь имён, доступных примерам;
- \`doctest.DocTestParser().get_doctest(text, globs, name, filename, lineno)\` — разобрать примеры из **произвольной строки**;
- \`doctest.DocTestRunner(verbose=False)\` — исполнитель; \`runner.run(test, out=...)\` выполняет примеры и возвращает \`TestResults(failed, attempted)\`; аргумент \`out\` — функция, которой передаётся текст отчёта (например, \`list.append\`, чтобы ничего не печатать).

\`\`\`python
import doctest

def square(x):
    """
    >>> square(3)
    9
    >>> square(-4)
    15
    """
    return x * x

tests = doctest.DocTestFinder().find(square, "square", globs={"square": square})
runner = doctest.DocTestRunner(verbose=False)
report = []
for test in tests:
    result = runner.run(test, out=report.append)
    print(result.failed, result.attempted)     # 1 2
print(runner.failures, runner.tries)           # 1 2 — итог по всем запускам
\`\`\`

У каждого \`DocTest\` есть список \`examples\`; у примера (\`doctest.Example\`) — поля \`source\` (код), \`want\` (ожидаемый вывод, с \`\\n\` в конце) и \`exc_msg\` (ожидаемое сообщение исключения или \`None\`).

\`\`\`python
import doctest

text = """
>>> 2 + 2
4
>>> "ab" * 2
'abab'
"""
test = doctest.DocTestParser().get_doctest(text, {}, "demo", None, 0)
print(len(test.examples))                       # 2
print(repr(test.examples[1].want))              # "'abab'\\n"
print(doctest.DocTestRunner().run(test, out=lambda s: None))
# TestResults(failed=0, attempted=2)
\`\`\`

### Свой формат отчёта
Стандартный отчёт doctest о провале содержит путь к файлу и номер строки. Чтобы получить свой формат, унаследуйтесь от \`DocTestRunner\` и переопределите метод \`report_failure(self, out, test, example, got)\`, где \`got\` — то, что пример напечатал на самом деле:

\`\`\`python
import doctest

class ShortRunner(doctest.DocTestRunner):
    def report_failure(self, out, test, example, got):
        out(example.source.strip() + " -> ожидали " + example.want.strip()
            + ", получили " + got.strip() + "\\n")

text = ">>> 10 // 3\\n3\\n>>> 10 / 4\\n2\\n"
test = doctest.DocTestParser().get_doctest(text, {}, "demo", None, 0)
lines = []
ShortRunner(verbose=False).run(test, out=lines.append)
print("".join(lines), end="")
# 10 / 4 -> ожидали 2, получили 2.5
\`\`\`

Аналогично можно переопределить \`report_success\` и \`report_unexpected_exception\` (пример выбросил исключение, которого не ожидали).

### Директивы doctest
Иногда точное посимвольное сравнение мешает. Директивы пишутся комментарием в строке примера:

- \`# doctest: +ELLIPSIS\` — \`...\` в ожидаемом выводе совпадает с любым текстом: удобно для адресов в памяти и длинных выводов;
- \`# doctest: +NORMALIZE_WHITESPACE\` — любые последовательности пробелов и переводов строк считаются одинаковыми;
- \`# doctest: +SKIP\` — пример не выполняется.

\`\`\`python
def numbers():
    """
    >>> list(range(20))  # doctest: +ELLIPSIS
    [0, 1, 2, ..., 19]
    """
\`\`\`

Те же флаги можно включить сразу для всех примеров — параметром \`optionflags\` исполнителя (несколько флагов объединяются через \`|\`):

\`\`\`python
import doctest

text = ">>> list(range(10))\\n[0, 1, ..., 9]\\n"
test = doctest.DocTestParser().get_doctest(text, {}, "demo", None, 0)
strict = doctest.DocTestRunner(verbose=False)
loose = doctest.DocTestRunner(verbose=False, optionflags=doctest.ELLIPSIS)
print(strict.run(test, out=lambda s: None))   # TestResults(failed=1, attempted=1)
print(loose.run(test, out=lambda s: None))    # TestResults(failed=0, attempted=1)
\`\`\`

Флаги — это константы модуля \`doctest\`: \`doctest.ELLIPSIS\`, \`doctest.NORMALIZE_WHITESPACE\` и другие; по имени-строке флаг можно получить как \`getattr(doctest, "ELLIPSIS")\`.

### Ограничения doctest
- Вывод должен быть **детерминированным**: порядок элементов множества, адреса объектов (\`<object at 0x7f...>\`), время и случайные числа ломают примеры. Сортируйте, используйте \`+ELLIPSIS\` или проверяйте выражение-условие: \`>>> sorted(s)\` или \`>>> x == y\` → \`True\`.
- Дробные числа печатаются со всеми знаками: \`0.1 + 0.2\` выведет \`0.30000000000000004\`. Пишите \`round(..., 2)\`.
- Сложную подготовку данных, много вариантов и проверку исключений с деталями удобнее писать в unittest. doctest хорош для **коротких показательных примеров**.

### Связка doctest и unittest
doctest умеет превращать примеры в тесты unittest: \`doctest.DocTestSuite(module)\` возвращает \`TestSuite\`, который можно запускать вместе с остальными тестами проекта. Так примеры из документации проверяются той же командой \`python -m unittest\`, что и обычные тесты.

## Что выбрать
- **unittest** — основной инструмент для тщательного тестирования: много случаев, подготовка данных, исключения, отчёты. Входит в стандартную библиотеку, работает везде.
- **doctest** — для примеров в документации: показывает, как пользоваться функцией, и следит, чтобы пример оставался верным.
- **pytest** (следующий урок) — сторонняя библиотека с более лаконичным синтаксисом; умеет запускать и тесты unittest, и doctest.

> Тест, который никогда не падал, ничего не доказывает. Убедитесь, что каждый новый тест способен поймать ошибку.`,
    tasks: [
  {
    "q": "Функция discount(price, percent) возвращает цену со скидкой: round(price * (100 - percent) / 100, 2). Напишите класс тестов TestDiscount(unittest.TestCase) с одним методом test_cases, который в цикле проверяет все случаи из входных данных через self.subTest и assertEqual. Запустите тесты через unittest.TextTestRunner(stream=io.StringIO()), чтобы стандартный отчёт не попал в вывод.\n\nВходные данные:\nВ первой строке — целое число k (от 1 до 10). Далее k строк: цена (дробное число), процент скидки (целое число) и ожидаемый результат (дробное число) через пробел.\n\nВыходные данные:\nТри строки: «Запущено тестов: N»; «Провалено проверок: F» (длина result.failures); «Успех: Да» или «Успех: Нет».",
    "lang": "python",
    "solution": "import io\nimport unittest\n\n\ndef discount(price, percent):\n    return round(price * (100 - percent) / 100, 2)\n\n\nk = int(input())\ncases = []\nfor _ in range(k):\n    price, percent, expected = input().split()\n    cases.append((float(price), int(percent), float(expected)))\n\n\nclass TestDiscount(unittest.TestCase):\n    def test_cases(self):\n        for price, percent, expected in cases:\n            with self.subTest(price=price, percent=percent):\n                self.assertEqual(discount(price, percent), expected)\n\n\nsuite = unittest.TestLoader().loadTestsFromTestCase(TestDiscount)\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(suite)\nprint(\"Запущено тестов:\", result.testsRun)\nprint(\"Провалено проверок:\", len(result.failures))\nprint(\"Успех:\", \"Да\" if result.wasSuccessful() else \"Нет\")",
    "method": "Тест один (testsRun = 1), но благодаря subTest каждая неудачная итерация записывается в failures отдельно и цикл не прерывается на первой ошибке. Отчёт TextTestRunner уходит в StringIO, а печатаем мы только поля результата.",
    "tests": [
      {
        "input": "3\n100 10 90\n50 50 25\n80 25 60",
        "expected": "Запущено тестов: 1\nПровалено проверок: 0\nУспех: Да"
      },
      {
        "input": "2\n100 10 91\n10 0 10",
        "expected": "Запущено тестов: 1\nПровалено проверок: 1\nУспех: Нет"
      },
      {
        "input": "4\n200 15 170\n99.9 10 89.91\n1 100 1\n10 30 8",
        "expected": "Запущено тестов: 1\nПровалено проверок: 2\nУспех: Нет"
      }
    ]
  },
  {
    "q": "Функция parse_age(text) возвращает int(text) и выбрасывает ValueError, если возраст отрицательный или больше 150. Напишите тест с self.subTest для каждой входной строки: если ожидается число, проверьте assertEqual(parse_age(text), число); если ожидается слово error — проверьте with self.assertRaises(ValueError). Запустите тесты и посчитайте провалы и ошибки отдельно.\n\nВходные данные:\nВ первой строке — целое число k (от 1 до 10). Далее k строк: текст возраста и ожидание (целое число или слово error) через пробел.\n\nВыходные данные:\nТри строки: «failures: F»; «errors: E»; «успех: True» или «успех: False».",
    "lang": "python",
    "solution": "import io\nimport unittest\n\n\ndef parse_age(text):\n    age = int(text)\n    if age < 0 or age > 150:\n        raise ValueError(\"недопустимый возраст\")\n    return age\n\n\nk = int(input())\ncases = []\nfor _ in range(k):\n    cases.append(input().split())\n\n\nclass TestParseAge(unittest.TestCase):\n    def test_all(self):\n        for text, expected in cases:\n            with self.subTest(text=text):\n                if expected == \"error\":\n                    with self.assertRaises(ValueError):\n                        parse_age(text)\n                else:\n                    self.assertEqual(parse_age(text), int(expected))\n\n\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(\n    unittest.TestLoader().loadTestsFromTestCase(TestParseAge))\nprint(\"failures:\", len(result.failures))\nprint(\"errors:\", len(result.errors))\nprint(\"успех:\", result.wasSuccessful())",
    "method": "Провал (failure) — сработавшая проверка assert...: результат не совпал или ожидаемое исключение не возникло. Ошибка (error) — неожиданное исключение внутри теста: например, ожидали число, а int(\"abc\") выбросил ValueError. Каждый subTest учитывается отдельно, поэтому оба списка могут содержать несколько записей.",
    "tests": [
      {
        "input": "4\n25 25\n-5 error\nabc error\n200 error",
        "expected": "failures: 0\nerrors: 0\nуспех: True"
      },
      {
        "input": "3\n30 31\n100 error\nxyz 5",
        "expected": "failures: 2\nerrors: 1\nуспех: False"
      },
      {
        "input": "2\n0 0\n150 151",
        "expected": "failures: 1\nerrors: 0\nуспех: False"
      }
    ]
  },
  {
    "q": "Изучите сообщения методов проверки. Для каждой строки входных данных создайте в классе TestChecks(unittest.TestCase) метод test_1, test_2, ... (через setattr), который вызывает метод self.assert<Имя>(a, b). Имя — одно из Equal, Less, Greater, AlmostEqual (тогда a и b — дробные числа) или In (тогда a и b — строки: проверяется, что a входит в b). Запустите тесты через TextTestRunner(stream=io.StringIO()).\n\nВходные данные:\nВ первой строке — целое число k (от 1 до 9). Далее k строк: имя проверки, a и b через пробел.\n\nВыходные данные:\nДля каждого проваленного теста (в порядке result.failures) строку «имя_метода: сообщение», где сообщение — последняя строка трассировки. Последняя строка — «провалено F из N».",
    "lang": "python",
    "solution": "import io\nimport unittest\n\n\nclass TestChecks(unittest.TestCase):\n    pass\n\n\ndef make_test(name, a, b):\n    def test(self):\n        check = getattr(self, \"assert\" + name)\n        check(a, b)\n    return test\n\n\nk = int(input())\nfor i in range(1, k + 1):\n    name, a, b = input().split()\n    if name != \"In\":\n        a = float(a)\n        b = float(b)\n    setattr(TestChecks, f\"test_{i}\", make_test(name, a, b))\n\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(\n    unittest.TestLoader().loadTestsFromTestCase(TestChecks))\nfor test, trace in result.failures:\n    print(test._testMethodName + \":\", trace.strip().splitlines()[-1])\nprint(f\"провалено {len(result.failures)} из {result.testsRun}\")",
    "method": "Метод проверки получаем по имени через getattr(self, 'assert' + name). Каждый assert-метод при неудаче выбрасывает AssertionError с понятным сообщением: «5.0 not less than 3.0», «'z' not found in 'abc'». assertAlmostEqual сравнивает дробные числа с округлением до 7 знаков, поэтому 0.1 + 0.2 и 0.3 для него равны, а для assertEqual — нет.",
    "tests": [
      {
        "input": "3\nLess 5 3\nIn ab xabc\nEqual 2 2",
        "expected": "test_1: AssertionError: 5.0 not less than 3.0\nпровалено 1 из 3"
      },
      {
        "input": "2\nAlmostEqual 0.30000000000000004 0.3\nEqual 0.30000000000000004 0.3",
        "expected": "test_2: AssertionError: 0.30000000000000004 != 0.3\nпровалено 1 из 2"
      },
      {
        "input": "4\nIn z abc\nGreater 1 10\nLess 1 2\nAlmostEqual 1 1.5",
        "expected": "test_1: AssertionError: 'z' not found in 'abc'\ntest_2: AssertionError: 1.0 not greater than 10.0\ntest_4: AssertionError: 1.0 != 1.5 within 7 places (0.5 difference)\nпровалено 3 из 4"
      }
    ]
  },
  {
    "q": "Проверьте порядок вызова методов подготовки. Класс TestLog(unittest.TestCase) имеет методы setUpClass и tearDownClass (classmethod), setUp, tearDown и три теста test_a, test_b, test_c; каждый метод печатает своё имя (тесты — своё имя без приставки test_, то есть a, b, c). Соберите набор тестов вручную через unittest.TestSuite() и suite.addTest(TestLog(\"test_...\")) в порядке из входных данных и запустите его через TextTestRunner(stream=io.StringIO()).\n\nВходные данные:\nОдна строка — от 1 до 3 различных букв из a, b, c через пробел: порядок добавления тестов.\n\nВыходные данные:\nСтроки, которые печатают методы, в порядке их вызова, а затем строка «всего: N» — число выполненных тестов.",
    "lang": "python",
    "solution": "import io\nimport unittest\n\n\nclass TestLog(unittest.TestCase):\n    @classmethod\n    def setUpClass(cls):\n        print(\"setUpClass\")\n\n    @classmethod\n    def tearDownClass(cls):\n        print(\"tearDownClass\")\n\n    def setUp(self):\n        print(\"setUp\")\n\n    def tearDown(self):\n        print(\"tearDown\")\n\n    def test_a(self):\n        print(\"a\")\n\n    def test_b(self):\n        print(\"b\")\n\n    def test_c(self):\n        print(\"c\")\n\n\nsuite = unittest.TestSuite()\nfor letter in input().split():\n    suite.addTest(TestLog(\"test_\" + letter))\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(suite)\nprint(\"всего:\", result.testsRun)",
    "method": "setUpClass и tearDownClass вызываются один раз на класс, setUp и tearDown — вокруг каждого теста, чтобы каждый тест начинал с чистого состояния. TestLoader сортирует тесты по имени, а набор, собранный через addTest, выполняется в порядке добавления. Отчёт исполнителя уходит в StringIO, поэтому в выводе только наши строки.",
    "tests": [
      {
        "input": "c a",
        "expected": "setUpClass\nsetUp\nc\ntearDown\nsetUp\na\ntearDown\ntearDownClass\nвсего: 2"
      },
      {
        "input": "b",
        "expected": "setUpClass\nsetUp\nb\ntearDown\ntearDownClass\nвсего: 1"
      },
      {
        "input": "a b c",
        "expected": "setUpClass\nsetUp\na\ntearDown\nsetUp\nb\ntearDown\nsetUp\nc\ntearDown\ntearDownClass\nвсего: 3"
      }
    ]
  },
  {
    "q": "Проверьте работу декораторов пропуска. Прочитайте уровень level, затем объявите класс TestFeatures(unittest.TestCase) с тестами:\n- test_basic — без декораторов, проверяет assertEqual(1 + 1, 2);\n- test_advanced — с @unittest.skipIf(level < 2, \"нужен уровень 2\"), проверяет assertTrue(level >= 2);\n- test_expert — с @unittest.skipUnless(level >= 3, \"нужен уровень 3\"), проверяет assertTrue(level >= 3);\n- test_future — с @unittest.skip(\"не готово\").\nЗапустите тесты через TextTestRunner(stream=io.StringIO()).\n\nВходные данные:\nОдна строка — целое число level (от 1 до 5).\n\nВыходные данные:\nТри строки: «выполнено: N» (testsRun); «пропущено: S»; затем имена пропущенных методов через пробел в алфавитном порядке.",
    "lang": "python",
    "solution": "import io\nimport unittest\n\nlevel = int(input())\n\n\nclass TestFeatures(unittest.TestCase):\n    def test_basic(self):\n        self.assertEqual(1 + 1, 2)\n\n    @unittest.skipIf(level < 2, \"нужен уровень 2\")\n    def test_advanced(self):\n        self.assertTrue(level >= 2)\n\n    @unittest.skipUnless(level >= 3, \"нужен уровень 3\")\n    def test_expert(self):\n        self.assertTrue(level >= 3)\n\n    @unittest.skip(\"не готово\")\n    def test_future(self):\n        pass\n\n\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(\n    unittest.TestLoader().loadTestsFromTestCase(TestFeatures))\nprint(\"выполнено:\", result.testsRun)\nprint(\"пропущено:\", len(result.skipped))\nnames = []\nfor test, reason in result.skipped:\n    names.append(test._testMethodName)\nprint(\" \".join(sorted(names)))",
    "method": "Условия skipIf и skipUnless вычисляются при создании класса, поэтому level нужно прочитать раньше объявления класса. Пропущенные тесты входят в testsRun, лежат в result.skipped парами (тест, причина) и не делают прогон неуспешным. Имя метода теста хранится в атрибуте _testMethodName.",
    "tests": [
      {
        "input": "1",
        "expected": "выполнено: 4\nпропущено: 3\ntest_advanced test_expert test_future"
      },
      {
        "input": "2",
        "expected": "выполнено: 4\nпропущено: 2\ntest_expert test_future"
      },
      {
        "input": "4",
        "expected": "выполнено: 4\nпропущено: 1\ntest_future"
      }
    ]
  },
  {
    "q": "Соберите свой короткий отчёт о тестах. Функция is_palindrome(s) возвращает True, если строка без пробелов в нижнем регистре читается одинаково в обе стороны. Для каждой строки входных данных создайте метод теста test_1, test_2, ... (через setattr на классе TestPal(unittest.TestCase)), который сравнивает is_palindrome(слово) с ожиданием. Запустите тесты методом suite.run(result), где result — ваш наследник unittest.TestResult, который записывает строки «имя: ok» в addSuccess и «имя: FAIL» в addFailure (не забудьте вызвать методы родителя).\n\nВходные данные:\nВ первой строке — целое число k (от 1 до 9). Далее k строк: слово (без пробелов) и ожидание yes или no через пробел.\n\nВыходные данные:\nk строк отчёта в порядке тестов, затем строка «итого: P из K» — число успешных тестов из всех.",
    "lang": "python",
    "solution": "import unittest\n\n\ndef is_palindrome(s):\n    s = s.replace(\" \", \"\").lower()\n    return s == s[::-1]\n\n\nclass ShortResult(unittest.TestResult):\n    def __init__(self):\n        super().__init__()\n        self.lines = []\n        self.passed = 0\n\n    def addSuccess(self, test):\n        super().addSuccess(test)\n        self.passed += 1\n        self.lines.append(test._testMethodName + \": ok\")\n\n    def addFailure(self, test, err):\n        super().addFailure(test, err)\n        self.lines.append(test._testMethodName + \": FAIL\")\n\n\nclass TestPal(unittest.TestCase):\n    pass\n\n\ndef make_test(word, expected):\n    def test(self):\n        self.assertEqual(is_palindrome(word), expected)\n    return test\n\n\nk = int(input())\nfor i in range(1, k + 1):\n    word, answer = input().split()\n    setattr(TestPal, f\"test_{i}\", make_test(word, answer == \"yes\"))\n\nresult = ShortResult()\nunittest.TestLoader().loadTestsFromTestCase(TestPal).run(result)\nprint(\"\\n\".join(result.lines))\nprint(f\"итого: {result.passed} из {result.testsRun}\")",
    "method": "TestResult вызывает addSuccess/addFailure/addError при каждом событии. Переопределяем их, обязательно вызывая super(), чтобы базовые счётчики (testsRun, failures) тоже работали. Методы тестов создаёт фабрика make_test: замыкание запоминает слово и ожидание каждой итерации. При k ≤ 9 алфавитный порядок имён test_1 ... test_9 совпадает с порядком ввода.",
    "tests": [
      {
        "input": "3\nRadar yes\nhello no\nabba no",
        "expected": "test_1: ok\ntest_2: ok\ntest_3: FAIL\nитого: 2 из 3"
      },
      {
        "input": "1\nx yes",
        "expected": "test_1: ok\nитого: 1 из 1"
      },
      {
        "input": "4\nLevel yes\nNoon yes\npython yes\nab no",
        "expected": "test_1: ok\ntest_2: ok\ntest_3: FAIL\ntest_4: ok\nитого: 3 из 4"
      }
    ]
  },
  {
    "q": "Проверьте примеры doctest, записанные в произвольном тексте. Прочитайте строки текста, разберите их через doctest.DocTestParser().get_doctest(text, {}, \"demo\", None, 0) и выполните через doctest.DocTestRunner(verbose=False), передав out=lambda s: None, чтобы стандартный отчёт не печатался.\n\nВходные данные:\nВ первой строке — целое число k (от 2 до 12). Далее k строк текста с примерами doctest (строки с >>> и строки ожидаемого вывода).\n\nВыходные данные:\nТри строки: «примеров: N» — сколько примеров нашёл парсер; «провалено: F»; «выполнено: A» (attempted).",
    "lang": "python",
    "solution": "import doctest\n\nk = int(input())\nlines = []\nfor _ in range(k):\n    lines.append(input())\ntext = \"\\n\".join(lines) + \"\\n\"\ntest = doctest.DocTestParser().get_doctest(text, {}, \"demo\", None, 0)\nresult = doctest.DocTestRunner(verbose=False).run(test, out=lambda s: None)\nprint(\"примеров:\", len(test.examples))\nprint(\"провалено:\", result.failed)\nprint(\"выполнено:\", result.attempted)",
    "method": "Парсер ищет строки, начинающиеся с >>>, и строки ожидаемого вывода после них. Пример без строки вывода ожидает пустой вывод (например, присваивание). DocTestRunner.run возвращает TestResults(failed, attempted). Аргумент out принимает функцию, которой передаётся текст отчёта: lambda s: None просто выбрасывает его.",
    "tests": [
      {
        "input": "5\n>>> 2 + 3\n5\n>>> x = 10\n>>> x * 2\n21",
        "expected": "примеров: 3\nпровалено: 1\nвыполнено: 3"
      },
      {
        "input": "2\n>>> 'ab' * 2\n'abab'",
        "expected": "примеров: 1\nпровалено: 0\nвыполнено: 1"
      },
      {
        "input": "10\n>>> len([1, 2, 3])\n3\n>>> sorted('cab')\n['a', 'b', 'c']\n>>> 7 // 2\n3\n>>> 2 ** 10\n1000\n>>> 'x'.upper()\n'Y'",
        "expected": "примеров: 5\nпровалено: 2\nвыполнено: 5"
      }
    ]
  },
  {
    "q": "Найдите примеры doctest в docstring функции и выведите короткий отчёт о провалах. Функция cube(x) возвращает x ** 3; её docstring составлен из входных строк (запишите его в cube.__doc__). Найдите примеры через doctest.DocTestFinder().find(cube, \"cube\", globs={\"cube\": cube}) и выполните наследником DocTestRunner, у которого report_failure(self, out, test, example, got) выводит через out строку «код -> ожидали X, получили Y».\n\nВходные данные:\nВ первой строке — целое число k (от 2 до 10). Далее k строк docstring с примерами для cube.\n\nВыходные данные:\nСтроки отчёта о проваленных примерах в порядке примеров, затем строка «итог: F из A» (провалено из выполненных).",
    "lang": "python",
    "solution": "import doctest\n\n\ndef cube(x):\n    return x ** 3\n\n\nclass ShortRunner(doctest.DocTestRunner):\n    def report_failure(self, out, test, example, got):\n        out(example.source.strip() + \" -> ожидали \" + example.want.strip()\n            + \", получили \" + got.strip() + \"\\n\")\n\n\nk = int(input())\nlines = []\nfor _ in range(k):\n    lines.append(input())\ncube.__doc__ = \"\\n\".join(lines) + \"\\n\"\n\ntests = doctest.DocTestFinder().find(cube, \"cube\", globs={\"cube\": cube})\nrunner = ShortRunner(verbose=False)\nreport = []\nfor test in tests:\n    runner.run(test, out=report.append)\nprint(\"\".join(report), end=\"\")\nprint(f\"итог: {runner.failures} из {runner.tries}\")",
    "method": "DocTestFinder ищет примеры в docstring объекта, globs задаёт имена, доступные примерам. report_failure вызывается для каждого несовпадения: example.source — код примера, example.want — ожидаемый вывод, got — фактический. runner.failures и runner.tries накапливают итог по всем запускам этого исполнителя.",
    "tests": [
      {
        "input": "4\n>>> cube(2)\n8\n>>> cube(-3)\n27",
        "expected": "cube(-3) -> ожидали 27, получили -27\nитог: 1 из 2"
      },
      {
        "input": "2\n>>> cube(0)\n0",
        "expected": "итог: 0 из 1"
      },
      {
        "input": "6\n>>> cube(1)\n2\n>>> cube(10)\n1000\n>>> cube(4)\n16",
        "expected": "cube(1) -> ожидали 2, получили 1\ncube(4) -> ожидали 16, получили 64\nитог: 2 из 3"
      }
    ]
  },
  {
    "q": "Проверьте, как флаги doctest меняют сравнение вывода. Прочитайте название флага (ELLIPSIS, NORMALIZE_WHITESPACE или NONE) и текст с примерами. Выполните примеры через doctest.DocTestRunner(verbose=False, optionflags=флаг), где для NONE флаг равен 0, а для остальных — getattr(doctest, название). Примеры, которые должны выбросить исключение, записываются через Traceback (most recent call last): и последнюю строку с типом и сообщением.\n\nВходные данные:\nВ первой строке — название флага. Во второй — целое число k (от 2 до 12). Далее k строк текста с примерами.\n\nВыходные данные:\nОдна строка — «флаг: прошло P из A» (P = attempted - failed).",
    "lang": "python",
    "solution": "import doctest\n\nflag_name = input()\nk = int(input())\nlines = []\nfor _ in range(k):\n    lines.append(input())\ntext = \"\\n\".join(lines) + \"\\n\"\nflags = 0 if flag_name == \"NONE\" else getattr(doctest, flag_name)\ntest = doctest.DocTestParser().get_doctest(text, {}, \"demo\", None, 0)\nresult = doctest.DocTestRunner(verbose=False, optionflags=flags).run(test, out=lambda s: None)\nprint(f\"{flag_name}: прошло {result.attempted - result.failed} из {result.attempted}\")",
    "method": "ELLIPSIS разрешает писать ... вместо любой части вывода, NORMALIZE_WHITESPACE считает любые последовательности пробелов одинаковыми. Без флагов сравнение строгое. Для исключений doctest сравнивает тип и сообщение из последней строки трассировки, а строки между заголовком Traceback и ней игнорирует.",
    "tests": [
      {
        "input": "ELLIPSIS\n5\n>>> list(range(10))\n[0, 1, ..., 9]\n>>> int('x')\nTraceback (most recent call last):\nValueError: invalid literal for int() with base 10: 'x'",
        "expected": "ELLIPSIS: прошло 2 из 2"
      },
      {
        "input": "NONE\n5\n>>> list(range(10))\n[0, 1, ..., 9]\n>>> int('x')\nTraceback (most recent call last):\nValueError: invalid literal for int() with base 10: 'x'",
        "expected": "NONE: прошло 1 из 2"
      },
      {
        "input": "NORMALIZE_WHITESPACE\n4\n>>> [1, 2, 3]\n[1,   2,  3]\n>>> 1 / 0\n0",
        "expected": "NORMALIZE_WHITESPACE: прошло 1 из 2"
      }
    ]
  },
  {
    "q": "Проверьте функцию average(numbers) двумя способами сразу. Она возвращает среднее, округлённое до 2 знаков, а для пустого списка выбрасывает ValueError. Её docstring содержит примеры:\n>>> average([1, 2, 3])\n2.0\n>>> average([1, 2])\n1.5\nЗапустите их через DocTestFinder и DocTestRunner (globs={\"average\": average}). Затем запустите тесты unittest из входных данных: для каждой строки — отдельный subTest: числа и ожидание (число или слово error, тогда проверяется assertRaises(ValueError)).\n\nВходные данные:\nВ первой строке — целое число k (от 1 до 8). Далее k строк: числа через запятую (или пустая часть, если список пустой), затем точка с запятой и ожидание. Пример строки: 1,2,4;2.33\n\nВыходные данные:\nДве строки: «doctest: failed=F attempted=A»; «unittest: run=R failures=X errors=Y».",
    "lang": "python",
    "solution": "import doctest\nimport io\nimport unittest\n\n\ndef average(numbers):\n    \"\"\"\n    >>> average([1, 2, 3])\n    2.0\n    >>> average([1, 2])\n    1.5\n    \"\"\"\n    if not numbers:\n        raise ValueError(\"пустой список\")\n    return round(sum(numbers) / len(numbers), 2)\n\n\nrunner = doctest.DocTestRunner(verbose=False)\nfor test in doctest.DocTestFinder().find(average, \"average\", globs={\"average\": average}):\n    runner.run(test, out=lambda s: None)\nprint(f\"doctest: failed={runner.failures} attempted={runner.tries}\")\n\nk = int(input())\ncases = []\nfor _ in range(k):\n    left, expected = input().split(\";\")\n    numbers = []\n    for part in left.split(\",\"):\n        if part:\n            numbers.append(float(part))\n    cases.append((numbers, expected))\n\n\nclass TestAverage(unittest.TestCase):\n    def test_cases(self):\n        for numbers, expected in cases:\n            with self.subTest(numbers=numbers):\n                if expected == \"error\":\n                    with self.assertRaises(ValueError):\n                        average(numbers)\n                else:\n                    self.assertEqual(average(numbers), float(expected))\n\n\nresult = unittest.TextTestRunner(stream=io.StringIO()).run(\n    unittest.TestLoader().loadTestsFromTestCase(TestAverage))\nprint(f\"unittest: run={result.testsRun} failures={len(result.failures)} errors={len(result.errors)}\")",
    "method": "doctest проверяет показательные примеры из документации, unittest — много случаев, включая исключения. Оба запускаются из кода: DocTestRunner копит failures/tries, TextTestRunner возвращает результат с testsRun, failures и errors. Ожидание error проверяется через assertRaises; если исключения не было — это провал (failure).",
    "tests": [
      {
        "input": "3\n1,2,4;2.33\n;error\n5;5",
        "expected": "doctest: failed=0 attempted=2\nunittest: run=1 failures=0 errors=0"
      },
      {
        "input": "2\n10,20;15\n1,1;error",
        "expected": "doctest: failed=0 attempted=2\nunittest: run=1 failures=1 errors=0"
      },
      {
        "input": "4\n2,3;2.5\n;5\n1,2,3,4;2.5\n7;6",
        "expected": "doctest: failed=0 attempted=2\nunittest: run=1 failures=1 errors=1"
      }
    ]
  }
],
    quiz: [
  {
    "q": "Как в unittest называются методы, которые загрузчик считает тестами?",
    "o": [
      "Любые методы класса",
      "Методы, имена которых начинаются с test",
      "Методы с декоратором @test",
      "Методы, которые возвращают True"
    ],
    "a": 1,
    "e": "TestLoader собирает методы TestCase, чьи имена начинаются с test, и выполняет их в алфавитном порядке."
  },
  {
    "q": "Чем failure отличается от error в результате unittest?",
    "o": [
      "Ничем, это синонимы",
      "failure — тест пропущен, error — тест провален",
      "failure — не прошла проверка assert..., error — внутри теста возникло неожиданное исключение",
      "failure бывает только в doctest"
    ],
    "a": 2,
    "e": "Провал означает, что код отработал, но результат неверный. Ошибка — тест сломался из-за исключения, которого он не ожидал."
  },
  {
    "q": "Зачем передавать в TextTestRunner параметр stream=io.StringIO()?",
    "o": [
      "Чтобы стандартный отчёт с точками и трассировками записался в строку в памяти, а не в поток ошибок",
      "Чтобы тесты выполнялись быстрее",
      "Чтобы тесты читали данные из строки",
      "Без него тесты не запускаются"
    ],
    "a": 0,
    "e": "Отчёт уходит в объект StringIO, а программа печатает только то, что нужно, — например, поля результата."
  },
  {
    "q": "Когда вызывается метод setUp?",
    "o": [
      "Один раз перед всеми тестами класса",
      "Только если тест провалился",
      "После каждого теста",
      "Перед каждым тестовым методом"
    ],
    "a": 3,
    "e": "setUp/tearDown выполняются вокруг каждого теста, setUpClass/tearDownClass — один раз на класс."
  },
  {
    "q": "Как правильно проверить, что функция выбрасывает ValueError?",
    "o": [
      "self.assertEqual(func(), ValueError)",
      "with self.assertRaises(ValueError): func()",
      "self.assertTrue(ValueError)",
      "try: func() except: pass"
    ],
    "a": 1,
    "e": "Контекстный менеджер assertRaises проходит, только если внутри блока возникло исключение нужного типа."
  },
  {
    "q": "Что даёт self.subTest(...) внутри цикла в тесте?",
    "o": [
      "Каждая итерация проверяется отдельно, и цикл продолжается после неудачной",
      "Создаёт новый TestCase",
      "Пропускает неудачные итерации",
      "Запускает итерации параллельно"
    ],
    "a": 0,
    "e": "Неудачи подтестов записываются отдельно с параметрами, а тест не останавливается на первой ошибке."
  },
  {
    "q": "Что делает doctest?",
    "o": [
      "Генерирует документацию из тестов",
      "Проверяет орфографию docstring",
      "Находит в docstring строки с >>>, выполняет их и сравнивает вывод с записанным ниже",
      "Запускает тесты unittest"
    ],
    "a": 2,
    "e": "Примеры интерактивного сеанса в документации становятся тестами: так документация не устаревает."
  },
  {
    "q": "Что вернёт doctest.DocTestRunner().run(test, ...)?",
    "o": [
      "True или False",
      "TestResults(failed=..., attempted=...)",
      "Список проваленных примеров",
      "None"
    ],
    "a": 1,
    "e": "run возвращает именованный кортеж с числом проваленных и выполненных примеров."
  },
  {
    "q": "Пример doctest выводит множество строк {'b', 'a'}. Почему такой пример плох?",
    "o": [
      "doctest не поддерживает множества",
      "Множества печатаются слишком длинно",
      "Строки в doctest нельзя использовать",
      "Порядок элементов множества строк может меняться между запусками, и пример станет нестабильным"
    ],
    "a": 3,
    "e": "Вывод doctest должен быть детерминированным: сортируйте (sorted(s)) или сравнивайте с ожидаемым значением через ==."
  },
  {
    "q": "Для чего флаг doctest.ELLIPSIS?",
    "o": [
      "Позволяет писать ... в ожидаемом выводе вместо любой его части",
      "Игнорирует все пробелы",
      "Пропускает пример",
      "Разрешает несколько строк в одном примере"
    ],
    "a": 0,
    "e": "С ELLIPSIS ожидание [0, 1, ..., 9] совпадёт с полным списком от 0 до 9."
  }
]
  }
]);
