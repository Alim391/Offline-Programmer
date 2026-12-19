// Продвинутый Python — блок 9 (typing): Any, Union, Optional, Literal; TypedDict, Protocol, TypeVar, Generic.
addLessons("python-pro", [
  {
    id: "pya-9-1",
    body: `## От аннотаций к модулю typing
В уроке pya-6-3 мы научились подписывать типы: \`x: int\`, \`-> str | None\`, \`list[int]\`, объединения \`int | str\`, \`Optional\` и обобщённые функции \`def first[T](...)\`. Встроенных типов (\`int\`, \`str\`, \`list\`, \`dict\`) для этого хватает не всегда. Как сказать «здесь может быть что угодно»? Или «здесь только строка \`"r"\`, \`"w"\` или \`"a"\`»? Для таких случаев есть стандартный модуль **\`typing\`** — набор специальных объектов, из которых строят сложные аннотации.

В этом блоке мы смотрим на типы с двух сторон:

- **для анализатора** (\`mypy\`, \`pyright\`, IDE) — что означает аннотация и какие ошибки она поможет найти без запуска;
- **во время выполнения** — что за объект лежит в аннотации, как его прочитать из программы и как написать свою проверку. Именно так работают библиотеки вроде Pydantic и FastAPI: они читают аннотации и по ним проверяют данные.

## Модуль typing
### Как подключить и что внутри
Обычно нужные имена импортируют напрямую:

\`\`\`python
from typing import Any, Optional, Union, Literal

def show(value: Any) -> None:
    print(value)
\`\`\`

Можно подключить модуль целиком и писать \`typing.Any\` — так видно, откуда имя, и не засоряются глобальные имена:

\`\`\`python
import typing

def show(value: typing.Any) -> None:
    print(value)
\`\`\`

В модуле несколько групп объектов:

- **специальные формы**: \`Any\`, \`Union\`, \`Optional\`, \`Literal\` (этот урок), \`Callable\`, \`Final\`, \`ClassVar\`, \`Annotated\` (урок pya-9-3);
- **конструкторы своих типов**: \`TypedDict\`, \`Protocol\`, \`TypeVar\`, \`Generic\` (следующий урок);
- **функции для работы с аннотациями во время выполнения**: \`get_type_hints\`, \`get_origin\`, \`get_args\`, \`cast\` и константа \`TYPE_CHECKING\`;
- **устаревшие псевдонимы** \`List\`, \`Dict\`, \`Tuple\`, \`Set\`: \`List[int]\` — старая запись \`list[int]\`. В новом коде пишите встроенные типы.

### Аннотации во время выполнения: __annotations__ и get_type_hints
Вы уже знаете, что аннотации функции лежат в словаре \`__annotations__\`. Но там хранится ровно то, что написано в коде. Если аннотация записана **строкой** — так делают, когда класс ссылается сам на себя, а его имя ещё не определено, — в словаре будет просто строка:

\`\`\`python
from typing import get_type_hints

class Node:
    def __init__(self, value: int, next: "Node | None" = None) -> None:
        self.value = value
        self.next = next

print(Node.__init__.__annotations__)
# {'value': <class 'int'>, 'next': 'Node | None', 'return': None}
print(get_type_hints(Node.__init__))
# {'value': <class 'int'>, 'next': __main__.Node | None, 'return': <class 'NoneType'>}
\`\`\`

Функция \`get_type_hints(obj)\` делает аннотации «настоящими»: вычисляет строки (это называется **разрешить ссылку вперёд**, forward reference), а \`None\` превращает в класс \`NoneType\`. Работает она с функциями, классами и модулями. Правило простое: если вам нужно **прочитать** аннотации в программе, вызывайте \`get_type_hints\`, а не обращайтесь к \`__annotations__\` напрямую.

Для класса \`get_type_hints\` собирает аннотации атрибутов, записанные в теле класса, включая аннотации родителей:

\`\`\`python
class Point:
    x: int
    y: int

class Point3D(Point):
    z: int

print(get_type_hints(Point3D))
# {'x': <class 'int'>, 'y': <class 'int'>, 'z': <class 'int'>}
\`\`\`

### get_origin и get_args: разбираем аннотацию на части
Сложная аннотация вроде \`dict[str, list[int]]\` — это объект, у которого есть «основа» и «аргументы». Достать их помогают две функции:

\`\`\`python
from typing import get_origin, get_args

hint = dict[str, list[int]]
print(get_origin(hint))   # <class 'dict'>
print(get_args(hint))     # (<class 'str'>, list[int])
print(get_origin(int))    # None — у простого класса нет основы
print(get_args(int))      # ()
\`\`\`

\`get_origin\` отвечает на вопрос «что это за конструкция» (\`list\`, \`dict\`, \`Union\`, \`Literal\`...), а \`get_args\` возвращает кортеж того, что стоит в квадратных скобках. На этих двух функциях построены все проверки типов во время выполнения, которые мы напишем в задачах.

### TYPE_CHECKING и cast
Константа \`TYPE_CHECKING\` во время выполнения равна \`False\`, а анализатор считает её \`True\`. Под \`if TYPE_CHECKING:\` пишут импорты, нужные только для аннотаций (например, чтобы избежать циклического импорта):

\`\`\`python
from typing import TYPE_CHECKING, cast

if TYPE_CHECKING:
    print("этого никогда не будет при запуске")
print(TYPE_CHECKING)          # False

value = cast(int, "42")       # «поверь мне, это int»
print(value, type(value).__name__)   # 42 str
\`\`\`

\`cast(тип, значение)\` ничего не проверяет и не преобразует — он просто возвращает значение, а анализатору говорит «считай, что тут такой тип». Злоупотреблять им не стоит: это способ заглушить анализатор, а не исправить код.

## Any
### Любой тип
\`Any\` означает «значение любого типа, не проверяй». Анализатор разрешает с ним **всё**: передавать куда угодно, вызывать любые методы, присваивать переменным любых типов.

\`\`\`python
from typing import Any

def log(message: str, data: Any) -> None:
    print(f"[{message}] {data!r}")

log("число", 42)            # [число] 42
log("список", [1, 2])       # [список] [1, 2]
log("строка", "ok")         # [строка] 'ok'
\`\`\`

Когда \`Any\` уместен:

- данные действительно произвольные: значения после разбора JSON-файла, содержимое \`dict[str, Any]\` с настройками разных типов;
- переход: старый код без аннотаций — по сути весь из \`Any\`. **Параметр без аннотации анализатор считает \`Any\`**;
- функция просто передаёт значение дальше, не пользуясь им (как \`log\` выше).

### Any и object — в чём разница
Оба принимают значение любого типа, но смысл противоположный:

\`\`\`python
def a(x: Any) -> int:
    return x + 1          # анализатор молчит: с Any можно всё

def b(x: object) -> int:
    return x + 1          # анализатор: у object нет операции +
\`\`\`

\`object\` честно говорит: «я принимаю что угодно, поэтому про значение ничего не знаю» — и перед использованием тип придётся сузить через \`isinstance\`. \`Any\` же **выключает проверку**: ошибка \`a("x")\` не будет найдена до запуска. Поэтому правило: если функция принимает всё и сама разбирается, что пришло, пишите \`object\`; \`Any\` оставляйте для мест, где проверить тип действительно невозможно.

### Any во время выполнения
\`Any\` — обычный объект модуля \`typing\`. Его нельзя использовать в \`isinstance\`: это аннотация, а не класс для проверки.

\`\`\`python
print(Any)                  # typing.Any
try:
    isinstance(5, Any)
except TypeError:
    print("Any нельзя передать в isinstance")
\`\`\`

\`Any\` «заразен»: если функция возвращает \`Any\`, то и переменная, куда записан результат, становится \`Any\`, и дальше по цепочке проверки пропадают. Поэтому как можно раньше сужайте такое значение: \`if isinstance(data, dict): ...\`.

## Union
### Что мы уже знаем
\`Union[int, str]\` и \`int | str\` означают «int или str» — это было в pya-6-3. Здесь посмотрим, что происходит с объединением **внутри Python**, и как с ним работать программно.

### Union упрощается автоматически
При создании объединение приводится к простейшему виду:

\`\`\`python
from typing import Union, get_args

print(Union[int, str, int])          # typing.Union[int, str] — повтор убран
print(Union[int, Union[str, float]]) # typing.Union[int, str, float] — вложенное раскрыто
print(Union[int])                    # <class 'int'> — объединение из одного типа
print(Union[int, str] == Union[str, int])   # True — порядок не важен для сравнения
print(get_args(Union[int, str, float]))
# (<class 'int'>, <class 'str'>, <class 'float'>)
\`\`\`

Порядок аргументов в \`get_args\` сохраняется (по первому появлению), хотя на равенство он не влияет. Объединение можно собрать и из кортежа типов, вычисленного в программе: \`Union[tuple(types)]\`.

### Две записи — два разных объекта
\`int | str\` и \`Union[int, str]\` равны (\`==\` даёт \`True\`), но это объекты разных видов, и \`get_origin\` для них разный:

\`\`\`python
import types
from typing import Union, get_origin

print(get_origin(Union[int, str]))   # typing.Union
print(get_origin(int | str))         # <class 'types.UnionType'>
print(get_origin(int | str) is types.UnionType)   # True
\`\`\`

Модуль \`types\` (стандартный) хранит типы служебных объектов Python; \`types.UnionType\` — тип записи через \`|\`. Поэтому проверка «это объединение?» в программе выглядит так:

\`\`\`python
def is_union(hint) -> bool:
    return get_origin(hint) in (Union, types.UnionType)

print(is_union(int | None), is_union(Union[int, str]), is_union(list[int]))
# True True False
\`\`\`

### Объединение и isinstance
Объединение из **простых классов** можно передать в \`isinstance\` (обе записи), но если внутри есть параметризованный тип вроде \`list[int]\` — уже нельзя: Python не умеет проверять содержимое списка.

\`\`\`python
print(isinstance(3, Union[int, str]))    # True
print(isinstance(None, int | None))      # True
try:
    isinstance([1], list[int])
except TypeError:
    print("list[int] нельзя проверить через isinstance")
\`\`\`

Надёжный способ для своих проверок — разобрать объединение через \`get_args\` и проверить каждый вариант отдельно. Не забывайте ловушку: \`bool\` — подкласс \`int\`, поэтому \`isinstance(True, int)\` даёт \`True\`.

## Optional
### Optional — это Union с None
\`Optional[X]\` — сокращение для \`Union[X, None]\`. Отдельного объекта «Optional» не существует: это всё то же объединение, а в \`get_args\` вместо \`None\` будет класс \`NoneType\`:

\`\`\`python
from typing import Optional, Union, get_args, get_origin

print(Optional[int])                       # typing.Optional[int]
print(Optional[int] == Union[int, None])   # True
print(get_origin(Optional[int]))           # typing.Union
print(get_args(Optional[int]))             # (<class 'int'>, <class 'NoneType'>)
print(Optional[Union[int, str]])           # typing.Union[int, str, NoneType]
\`\`\`

Заметьте: красивое имя \`Optional[...]\` Python показывает, только когда в объединении ровно один тип плюс \`None\`. Если типов больше — печатается \`Union[..., NoneType]\`.

### Как узнать, допускает ли аннотация None
Класс \`None\` получают выражением \`type(None)\`. Аннотация «опциональна», если она — объединение и среди её аргументов есть \`NoneType\`:

\`\`\`python
NoneType = type(None)

def allows_none(hint) -> bool:
    return hint is None or hint is NoneType or NoneType in get_args(hint)

def save(name: str, note: Optional[str], tag: str | None = None) -> None:
    pass

for param, hint in get_type_hints(save).items():
    print(param, allows_none(hint))
# name False
# note True
# tag True
# return True
\`\`\`

### Значение по умолчанию None не делает тип Optional
В старых версиях анализаторы и \`get_type_hints\` молча добавляли \`Optional\`, если у параметра было значение по умолчанию \`None\`. Сейчас — нет: \`def f(x: int = None)\` анализатор считает ошибкой, а \`get_type_hints\` вернёт просто \`int\`. Пишите тип честно: \`x: int | None = None\`.

## Literal
### Только конкретные значения
Часто параметр принимает не любую строку, а одну из нескольких: режим файла \`"r"\`/\`"w"\`/\`"a"\`, направление \`"left"\`/\`"right"\`, уровень логирования. Для этого есть \`Literal\`:

\`\`\`python
from typing import Literal

Mode = Literal["r", "w", "a"]

def open_file(path: str, mode: Mode) -> str:
    return f"{path} открыт в режиме {mode}"

print(open_file("data.txt", "w"))   # data.txt открыт в режиме w
open_file("data.txt", "x")          # анализатор: "x" не входит в Literal["r", "w", "a"]
\`\`\`

Без \`Literal\` пришлось бы писать \`mode: str\`, и опечатку \`"rw"\` нашли бы только при запуске. С \`Literal\` анализатор проверяет значение ещё в редакторе, а IDE подсказывает варианты.

В \`Literal\` можно писать строки, целые числа, \`True\`/\`False\`, \`None\` и байты, но **не** выражения, дробные числа или переменные: \`Literal[1 + 1]\`, \`Literal[0.5]\` недопустимы.

### Literal во время выполнения
\`get_args\` возвращает сами значения, поэтому один и тот же \`Literal\` служит и подсказкой для анализатора, и списком допустимых значений для проверки в программе:

\`\`\`python
from typing import Literal, get_args, get_origin

Level = Literal["debug", "info", "error"]
print(get_origin(Level))   # typing.Literal
print(get_args(Level))     # ('debug', 'info', 'error')

def set_level(level: str) -> str:
    allowed = get_args(Level)
    if level not in allowed:
        return f"ошибка: {level!r}, ожидалось одно из {', '.join(allowed)}"
    return f"уровень {level}"

print(set_level("info"))   # уровень info
print(set_level("warn"))   # ошибка: 'warn', ожидалось одно из debug, info, error
\`\`\`

Так список значений хранится в **одном месте** — в аннотации, и не расходится с проверкой.

### Как Literal упрощается
\`\`\`python
print(Literal["a", Literal["b", "c"]])    # typing.Literal['a', 'b', 'c'] — вложенные раскрыты
print(get_args(Literal[1, 1, 2]))         # (1, 2) — повторы убраны
print(get_args(Literal[1, True]))         # (1, True) — 1 и True разные: учитывается тип
print(Literal["a", "b"] == Literal["b", "a"])   # True
print(Union[Literal["a"], Literal["b"]])
# typing.Union[typing.Literal['a'], typing.Literal['b']] — объединение Literal-ов не сливается
\`\`\`

Последняя строка важна: если вам встретится \`Literal["a"] | Literal["b"]\` или \`Optional[Literal[...]]\`, чтобы собрать все допустимые значения, придётся рекурсивно пройти по объединению.

Как и \`Any\`, \`Literal[...]\` нельзя передать в \`isinstance\` — будет \`TypeError\`. Проверяйте через \`in get_args(...)\`.

### Literal и match
\`Literal\` хорошо сочетается с \`match\`: анализатор знает все варианты и может предупредить, если какой-то не обработан.

\`\`\`python
Direction = Literal["N", "E", "S", "W"]

def step(x: int, y: int, d: Direction) -> tuple[int, int]:
    match d:
        case "N":
            return x, y + 1
        case "S":
            return x, y - 1
        case "E":
            return x + 1, y
        case "W":
            return x - 1, y

print(step(0, 0, "N"), step(0, 0, "W"))   # (0, 1) (-1, 0)
\`\`\`

## Собираем всё вместе: проверка по аннотациям
Напишем маленький «валидатор»: он берёт аннотацию и значение и говорит, подходит ли значение. Это упрощённая версия того, что делают Pydantic и подобные библиотеки.

\`\`\`python
import types
from typing import Any, Literal, Optional, Union, get_args, get_origin, get_type_hints

def matches(value, hint) -> bool:
    if hint is Any:
        return True
    if hint is None or hint is type(None):
        return value is None
    origin = get_origin(hint)
    if origin is Literal:
        return value in get_args(hint)
    if origin in (Union, types.UnionType):
        for option in get_args(hint):
            if matches(value, option):
                return True
        return False
    if hint is int:                       # bool — подкласс int, но это не число
        return isinstance(value, int) and not isinstance(value, bool)
    return isinstance(value, hint)

def create_user(name: str, age: int, role: Literal["admin", "user"],
                email: Optional[str], extra: Any) -> None:
    pass

hints = get_type_hints(create_user)
data = {"name": "Оля", "age": "25", "role": "guest", "email": None, "extra": [1]}
for key, value in data.items():
    print(key, "ok" if matches(value, hints[key]) else "ошибка")
# name ok
# age ошибка
# role ошибка
# email ok
# extra ok
\`\`\`

Обратите внимание на порядок проверок: \`Any\` и \`None\` — до \`get_origin\`, \`Literal\` — сравнением значений, объединение — рекурсией по вариантам. Проверку \`hint is int\` пришлось сделать отдельной из-за \`bool\`.

## Типичные ошибки
- Писать \`Any\` везде, где лень думать о типе: анализатор перестаёт находить ошибки. Если функция принимает всё и сама разбирается — пишите \`object\`.
- Читать \`__annotations__\` напрямую и получать строки вместо типов. Используйте \`get_type_hints\`.
- Ждать, что \`get_args(Optional[int])\` вернёт \`None\`: там класс \`NoneType\`, то есть \`type(None)\`.
- Проверять объединение через \`get_origin(hint) is Union\` и пропускать запись \`int | str\` — у неё \`get_origin\` равен \`types.UnionType\`.
- Передавать \`Literal[...]\`, \`Any\` или \`list[int]\` в \`isinstance\` — будет \`TypeError\`.
- Писать \`Literal[x]\` с переменной или выражением внутри: допустимы только сами значения.
- Забывать, что \`isinstance(True, int)\` — \`True\`.

## Практические советы
- Ограниченный набор строковых значений — повод для \`Literal\`: опечатки ловятся в редакторе, а \`get_args\` даёт список для проверки во время выполнения.
- Дайте длинной аннотации имя: \`Mode = Literal["r", "w"]\`, \`type UserId = int | str\`.
- Из \`Optional[X]\` и \`X | None\` в новом коде выбирайте \`X | None\`, но умейте читать обе формы — и в коде, и в выводе \`print\`.
- Значение типа \`Any\` (например, из разобранного файла) сужайте \`isinstance\`-проверкой как можно ближе к месту получения.
- Для разбора аннотаций в программе нужны три функции: \`get_type_hints\`, \`get_origin\`, \`get_args\`.

## Итоги
- \`typing\` — модуль специальных объектов для аннотаций и функций для их чтения во время выполнения.
- \`get_type_hints\` вычисляет аннотации (в том числе строковые); \`get_origin\` и \`get_args\` разбирают составной тип на основу и аргументы.
- \`Any\` выключает проверку типов; \`object\` принимает всё, но требует сужения.
- \`Union\` сам убирает повторы и вложенность; у \`Union[...]\` основа \`typing.Union\`, у \`a | b\` — \`types.UnionType\`.
- \`Optional[X]\` — это \`Union[X, None]\`; в аргументах вместо \`None\` стоит \`NoneType\`.
- \`Literal[...]\` разрешает только перечисленные значения; \`get_args\` возвращает их кортежем.`,
    tasks: [
  {
    "q": "Опишите допустимые режимы файла аннотацией Mode = Literal[\"r\", \"w\", \"a\", \"x\"] и напишите функцию check_mode(mode: str) -> str. Список допустимых значений берите из аннотации через get_args, а не записывайте второй раз. Проверьте каждый режим из ввода.\n\nВходные данные:\nОдна строка — от 1 до 10 слов (режимов) через пробел.\n\nВыходные данные:\nДля каждого слова одна строка: «ок: M», если режим M допустим, иначе «нельзя: M». Последней строкой — «Допустимо: r, w, a, x» (значения из Literal через запятую с пробелом, в порядке объявления).",
    "lang": "python",
    "solution": "from typing import Literal, get_args\n\nMode = Literal[\"r\", \"w\", \"a\", \"x\"]\n\n\ndef check_mode(mode: str) -> str:\n    if mode in get_args(Mode):\n        return f\"ок: {mode}\"\n    return f\"нельзя: {mode}\"\n\n\nfor word in input().split():\n    print(check_mode(word))\nprint(\"Допустимо:\", \", \".join(get_args(Mode)))",
    "method": "get_args(Literal[...]) возвращает кортеж самих значений, поэтому одна аннотация служит и подсказкой для анализатора, и списком для проверки во время выполнения. Значения хранятся в одном месте и не расходятся. Порядок в get_args — порядок объявления.",
    "tests": [
      {
        "input": "r w rw",
        "expected": "ок: r\nок: w\nнельзя: rw\nДопустимо: r, w, a, x"
      },
      {
        "input": "x a b R",
        "expected": "ок: x\nок: a\nнельзя: b\nнельзя: R\nДопустимо: r, w, a, x"
      },
      {
        "input": "w",
        "expected": "ок: w\nДопустимо: r, w, a, x"
      }
    ]
  },
  {
    "q": "Объединение Union можно собрать из кортежа типов: Union[tuple(types)]. Python сам убирает повторы, а объединение из одного типа превращает в сам этот тип. Прочитайте названия типов, соберите из них Union и исследуйте результат через get_origin и get_args. Названия переводите в типы словарём {\"int\": int, \"str\": str, \"float\": float, \"bool\": bool, \"None\": type(None)}.\n\nВходные данные:\nОдна строка — от 1 до 8 названий типов через пробел (только int, str, float, bool, None; возможны повторы).\n\nВыходные данные:\nТри строки:\n1) «Объединение: да», если результат — Union (get_origin равен Union), иначе «Объединение: нет»;\n2) «Типы: ...» — имена типов из get_args через запятую с пробелом (атрибут __name__); если результат не объединение — имя самого типа;\n3) «None допустим: да» или «None допустим: нет».",
    "lang": "python",
    "solution": "from typing import Union, get_args, get_origin\n\nNAMES = {\"int\": int, \"str\": str, \"float\": float, \"bool\": bool, \"None\": type(None)}\n\ntypes_list = []\nfor name in input().split():\n    types_list.append(NAMES[name])\nhint = Union[tuple(types_list)]\n\nif get_origin(hint) is Union:\n    print(\"Объединение: да\")\n    parts = get_args(hint)\nelse:\n    print(\"Объединение: нет\")\n    parts = (hint,)\nnames = []\nfor tp in parts:\n    names.append(tp.__name__)\nprint(\"Типы:\", \", \".join(names))\nprint(\"None допустим:\", \"да\" if type(None) in parts else \"нет\")",
    "method": "Union[(int, str, int)] сам превращается в Union[int, str]: повторы убираются, порядок первого появления сохраняется. Union[(int,)] — это просто int, у него get_origin равен None, поэтому такой случай обрабатываем отдельно. None внутри объединения хранится как класс NoneType, то есть type(None).",
    "tests": [
      {
        "input": "int str int None",
        "expected": "Объединение: да\nТипы: int, str, NoneType\nNone допустим: да"
      },
      {
        "input": "float float",
        "expected": "Объединение: нет\nТипы: float\nNone допустим: нет"
      },
      {
        "input": "bool None str float",
        "expected": "Объединение: да\nТипы: bool, NoneType, str, float\nNone допустим: да"
      }
    ]
  },
  {
    "q": "Напишите функцию parse_token(text: str) -> Any, которая превращает слово в значение подходящего типа: «None» → None, «True»/«False» → True/False, целое число (возможно, с минусом) → int, дробное число → float, всё остальное — строка. Так как тип результата заранее неизвестен, аннотация результата — Any. Для каждого слова выведите тип и значение.\n\nВходные данные:\nОдна строка — от 1 до 10 слов через пробел.\n\nВыходные данные:\nДля каждого слова одна строка: имя типа результата (type(value).__name__), двоеточие, пробел и repr значения (через !r в f-строке).",
    "lang": "python",
    "solution": "from typing import Any\n\n\ndef parse_token(text: str) -> Any:\n    if text == \"None\":\n        return None\n    if text == \"True\":\n        return True\n    if text == \"False\":\n        return False\n    try:\n        return int(text)\n    except ValueError:\n        pass\n    try:\n        return float(text)\n    except ValueError:\n        return text\n\n\nfor word in input().split():\n    value = parse_token(word)\n    print(f\"{type(value).__name__}: {value!r}\")",
    "method": "Аннотация -> Any честно говорит, что тип результата заранее неизвестен; вызывающий код должен сам разбираться, что получил (здесь — через type). Порядок проверок важен: сначала особые слова, потом int (иначе «5» стало бы 5.0), потом float.",
    "tests": [
      {
        "input": "42 3.5 hi None True",
        "expected": "int: 42\nfloat: 3.5\nstr: 'hi'\nNoneType: None\nbool: True"
      },
      {
        "input": "-7 False 1e3 abc",
        "expected": "int: -7\nbool: False\nfloat: 1000.0\nstr: 'abc'"
      },
      {
        "input": "None None 0",
        "expected": "NoneType: None\nNoneType: None\nint: 0"
      }
    ]
  },
  {
    "q": "В программе есть функция с аннотациями:\n\ndef register(name: str, age: int, email: Optional[str], phone: str | None = None, note=None) -> None\n\nДля каждого параметра из ввода определите через get_type_hints, допускает ли его аннотация значение None (Optional или объединение с None). Параметр без аннотации в результате get_type_hints отсутствует.\n\nВходные данные:\nОдна строка — от 1 до 6 имён параметров через пробел (из name, age, email, phone, note, return).\n\nВыходные данные:\nДля каждого имени одна строка: «имя: None можно», «имя: None нельзя» или «имя: нет аннотации».",
    "lang": "python",
    "solution": "from typing import Optional, get_args, get_type_hints\n\nNoneType = type(None)\n\n\ndef register(name: str, age: int, email: Optional[str], phone: str | None = None, note=None) -> None:\n    pass\n\n\ndef allows_none(hint) -> bool:\n    return hint is NoneType or NoneType in get_args(hint)\n\n\nhints = get_type_hints(register)\nfor param in input().split():\n    if param not in hints:\n        print(f\"{param}: нет аннотации\")\n    elif allows_none(hint := hints[param]):\n        print(f\"{param}: None можно\")\n    else:\n        print(f\"{param}: None нельзя\")",
    "method": "get_type_hints превращает аннотацию None в класс NoneType, а Optional[str] и str | None — в объединения, у которых get_args содержит NoneType. Поэтому одна функция allows_none покрывает все случаи, включая «-> None». Параметр note без аннотации в словаре отсутствует.",
    "tests": [
      {
        "input": "name email phone",
        "expected": "name: None нельзя\nemail: None можно\nphone: None можно"
      },
      {
        "input": "age note return",
        "expected": "age: None нельзя\nnote: нет аннотации\nreturn: None можно"
      },
      {
        "input": "phone",
        "expected": "phone: None можно"
      }
    ]
  },
  {
    "q": "Робот стоит в точке (0, 0). Опишите направления аннотацией Direction = Literal[\"N\", \"E\", \"S\", \"W\"] и напишите функцию step(x: int, y: int, d: Direction) -> tuple[int, int] с match-case (N — y+1, S — y-1, E — x+1, W — x-1). Команды не из Literal (проверка через get_args) пропускаются.\n\nВходные данные:\nОдна строка — от 1 до 30 команд через пробел.\n\nВыходные данные:\nДве строки: «Позиция: X Y» — итоговые координаты через пробел, и «Пропущено: K» — сколько команд не входит в Direction.",
    "lang": "python",
    "solution": "from typing import Literal, get_args\n\nDirection = Literal[\"N\", \"E\", \"S\", \"W\"]\n\n\ndef step(x: int, y: int, d: Direction) -> tuple[int, int]:\n    match d:\n        case \"N\":\n            return x, y + 1\n        case \"S\":\n            return x, y - 1\n        case \"E\":\n            return x + 1, y\n        case \"W\":\n            return x - 1, y\n    return x, y\n\n\nx, y = 0, 0\nskipped = 0\nfor cmd in input().split():\n    if cmd in get_args(Direction):\n        x, y = step(x, y, cmd)\n    else:\n        skipped += 1\nprint(\"Позиция:\", x, y)\nprint(\"Пропущено:\", skipped)",
    "method": "Literal задаёт закрытый набор значений: анализатор проверит вызовы step, а get_args(Direction) даёт тот же набор для проверки во время выполнения. match перебирает все варианты Literal; последний return нужен на случай, если в функцию всё же передали что-то другое.",
    "tests": [
      {
        "input": "N N E S W W",
        "expected": "Позиция: -1 1\nПропущено: 0"
      },
      {
        "input": "N x E E up S",
        "expected": "Позиция: 2 0\nПропущено: 2"
      },
      {
        "input": "Q",
        "expected": "Позиция: 0 0\nПропущено: 1"
      }
    ]
  },
  {
    "q": "Статус задачи описан сложной аннотацией: Status = Optional[Union[Literal[\"new\", \"open\"], Literal[\"closed\"], Literal[\"open\", \"done\"]]]. Объединение Literal-ов не сливается в один Literal, поэтому напишите рекурсивную функцию allowed(hint) -> list, которая собирает все допустимые значения: у Literal — его аргументы, у Union — значения всех вариантов, у NoneType — само значение None. Повторы не добавляйте.\n\nВходные данные:\nОдна строка — от 1 до 8 слов через пробел. Слово «None» означает значение None.\n\nВыходные данные:\nПервая строка — все допустимые значения через пробел в порядке обхода (None печатается как None). Затем для каждого слова строка «слово: да» или «слово: нет».",
    "lang": "python",
    "solution": "from typing import Literal, Optional, Union, get_args, get_origin\n\nStatus = Optional[Union[Literal[\"new\", \"open\"], Literal[\"closed\"], Literal[\"open\", \"done\"]]]\n\n\ndef allowed(hint) -> list:\n    if hint is type(None):\n        return [None]\n    if get_origin(hint) is Literal:\n        return list(get_args(hint))\n    result = []\n    for option in get_args(hint):\n        for value in allowed(option):\n            if value not in result:\n                result.append(value)\n    return result\n\n\nvalues = allowed(Status)\nprint(*values)\nfor word in input().split():\n    value = None if word == \"None\" else word\n    print(f\"{word}: {'да' if value in values else 'нет'}\")",
    "method": "Union[Literal[...], Literal[...]] остаётся объединением двух Literal, а Optional добавляет к нему NoneType. Рекурсия обходит дерево: Literal отдаёт свои значения, объединение — значения вариантов. Проверка value not in result убирает повтор «open».",
    "tests": [
      {
        "input": "new None archived",
        "expected": "new open closed done None\nnew: да\nNone: да\narchived: нет"
      },
      {
        "input": "done closed Open",
        "expected": "new open closed done None\ndone: да\nclosed: да\nOpen: нет"
      },
      {
        "input": "open",
        "expected": "new open closed done None\nopen: да"
      }
    ]
  },
  {
    "q": "Функция link ссылается на класс Node, который в реальном коде мог бы быть объявлен ниже, поэтому часть аннотаций записана строками:\n\ndef link(node: \"Node\", value: int, nxt: \"Node | None\", tags: list[str], weight: Optional[float]) -> \"Node\"\n\nДля каждого имени из ввода выведите, как аннотация хранится в link.__annotations__ и что возвращает get_type_hints(link).\n\nВходные данные:\nОдна строка — от 1 до 6 имён через пробел (из node, value, nxt, tags, weight, return).\n\nВыходные данные:\nДля каждого имени две строки: «имя (сырое): R» и «имя (вычисленное): H», где R — repr значения из __annotations__, а H — repr значения из get_type_hints.",
    "lang": "python",
    "solution": "from typing import Optional, get_type_hints\n\n\nclass Node:\n    def __init__(self, value: int) -> None:\n        self.value = value\n\n\ndef link(node: \"Node\", value: int, nxt: \"Node | None\", tags: list[str], weight: Optional[float]) -> \"Node\":\n    return node\n\n\nraw = link.__annotations__\nhints = get_type_hints(link)\nfor name in input().split():\n    print(f\"{name} (сырое): {raw[name]!r}\")\n    print(f\"{name} (вычисленное): {hints[name]!r}\")",
    "method": "__annotations__ хранит ровно то, что написано: для node и nxt это строки. get_type_hints вычисляет строки в настоящие аннотации (класс __main__.Node, объединение __main__.Node | None). Остальные аннотации и так были объектами, поэтому сырой и вычисленный вид совпадают.",
    "tests": [
      {
        "input": "nxt value",
        "expected": "nxt (сырое): 'Node | None'\nnxt (вычисленное): __main__.Node | None\nvalue (сырое): <class 'int'>\nvalue (вычисленное): <class 'int'>"
      },
      {
        "input": "tags weight node",
        "expected": "tags (сырое): list[str]\ntags (вычисленное): list[str]\nweight (сырое): typing.Optional[float]\nweight (вычисленное): typing.Optional[float]\nnode (сырое): 'Node'\nnode (вычисленное): <class '__main__.Node'>"
      },
      {
        "input": "return",
        "expected": "return (сырое): 'Node'\nreturn (вычисленное): <class '__main__.Node'>"
      }
    ]
  },
  {
    "q": "Напишите функцию kind(hint) -> str, которая по аннотации описывает её вид, используя get_origin и get_args:\n- Any → «Any»;\n- Literal → «Literal из N значений»;\n- объединение с NoneType среди аргументов → «Optional»;\n- другое объединение (Union или запись через |) → «Union из N типов»;\n- параметризованная коллекция (get_origin — обычный класс, например list) → «коллекция ИМЯ» (ИМЯ — __name__ основы);\n- обычный класс → «класс ИМЯ».\nАннотации берутся из словаря HINTS = {\"a\": int, \"b\": Optional[str], \"c\": int | float | str, \"d\": Literal[\"x\", \"y\", \"z\"], \"e\": Any, \"f\": list[int], \"g\": dict[str, int], \"h\": str | None, \"i\": Union[int, bool]}.\n\nВходные данные:\nОдна строка — от 1 до 9 ключей словаря HINTS через пробел.\n\nВыходные данные:\nДля каждого ключа одна строка: «ключ: описание».",
    "lang": "python",
    "solution": "import types\nfrom typing import Any, Literal, Optional, Union, get_args, get_origin\n\nHINTS = {\"a\": int, \"b\": Optional[str], \"c\": int | float | str, \"d\": Literal[\"x\", \"y\", \"z\"],\n         \"e\": Any, \"f\": list[int], \"g\": dict[str, int], \"h\": str | None, \"i\": Union[int, bool]}\n\n\ndef kind(hint) -> str:\n    if hint is Any:\n        return \"Any\"\n    origin = get_origin(hint)\n    args = get_args(hint)\n    if origin is Literal:\n        return f\"Literal из {len(args)} значений\"\n    if origin in (Union, types.UnionType):\n        if type(None) in args:\n            return \"Optional\"\n        return f\"Union из {len(args)} типов\"\n    if origin is not None:\n        return f\"коллекция {origin.__name__}\"\n    return f\"класс {hint.__name__}\"\n\n\nfor key in input().split():\n    print(f\"{key}: {kind(HINTS[key])}\")",
    "method": "Union[...] и запись через | дают разные get_origin (typing.Union и types.UnionType), поэтому проверяем оба. Any проверяем первым через is: у него нет основы. Для list[int] get_origin возвращает сам класс list, а для простого int — None.",
    "tests": [
      {
        "input": "a b c d e",
        "expected": "a: класс int\nb: Optional\nc: Union из 3 типов\nd: Literal из 3 значений\ne: Any"
      },
      {
        "input": "f g h i",
        "expected": "f: коллекция list\ng: коллекция dict\nh: Optional\ni: Union из 2 типов"
      },
      {
        "input": "c h a",
        "expected": "c: Union из 3 типов\nh: Optional\na: класс int"
      }
    ]
  },
  {
    "q": "Напишите функцию matches(value, hint) -> bool, которая проверяет значение по аннотации: Any подходит всегда; None/NoneType — только значение None; Literal — значение входит в get_args; Union и запись через | — подходит хотя бы один вариант (рекурсия); int — целое число, но не bool; любой другой класс — через isinstance. Проверьте аргументы вызова функции\n\ndef create_user(name: str, age: int, role: Literal[\"admin\", \"user\"], email: Optional[str], score: int | float, extra: Any) -> None\n\nпо её get_type_hints. Значения во вводе разбирайте так: «None» → None, «True»/«False» → bool, целое → int, дробное → float, иначе строка.\n\nВходные данные:\nОдна строка — от 1 до 6 пар «параметр=значение» через пробел (параметры из списка выше).\n\nВыходные данные:\nДля каждой пары строка «параметр: ок» или «параметр: ошибка». Последняя строка — «Итого ошибок: K».",
    "lang": "python",
    "solution": "import types\nfrom typing import Any, Literal, Optional, Union, get_args, get_origin, get_type_hints\n\n\ndef create_user(name: str, age: int, role: Literal[\"admin\", \"user\"], email: Optional[str],\n                score: int | float, extra: Any) -> None:\n    pass\n\n\ndef parse(text: str) -> Any:\n    if text == \"None\":\n        return None\n    if text in (\"True\", \"False\"):\n        return text == \"True\"\n    for convert in (int, float):\n        try:\n            return convert(text)\n        except ValueError:\n            pass\n    return text\n\n\ndef matches(value, hint) -> bool:\n    if hint is Any:\n        return True\n    if hint is None or hint is type(None):\n        return value is None\n    origin = get_origin(hint)\n    if origin is Literal:\n        return value in get_args(hint)\n    if origin in (Union, types.UnionType):\n        for option in get_args(hint):\n            if matches(value, option):\n                return True\n        return False\n    if hint is int:\n        return isinstance(value, int) and not isinstance(value, bool)\n    return isinstance(value, hint)\n\n\nhints = get_type_hints(create_user)\nerrors = 0\nfor pair in input().split():\n    name, text = pair.split(\"=\")\n    ok = matches(parse(text), hints[name])\n    if not ok:\n        errors += 1\n    print(f\"{name}: {'ок' if ok else 'ошибка'}\")\nprint(\"Итого ошибок:\", errors)",
    "method": "Порядок проверок в matches важен: Any и None — до разбора, Literal — сравнением значений (в isinstance его передать нельзя), объединение — рекурсивно по вариантам. bool — подкласс int, поэтому True отдельно исключается из int. Literal сравнивает значения через ==, поэтому строка «admin» подходит, а «Admin» — нет.",
    "tests": [
      {
        "input": "name=Оля age=25 role=admin email=None",
        "expected": "name: ок\nage: ок\nrole: ок\nemail: ок\nИтого ошибок: 0"
      },
      {
        "input": "age=True role=guest score=1.5 extra=None name=7",
        "expected": "age: ошибка\nrole: ошибка\nscore: ок\nextra: ок\nname: ошибка\nИтого ошибок: 3"
      },
      {
        "input": "score=3 email=a@b.ru",
        "expected": "score: ок\nemail: ок\nИтого ошибок: 0"
      }
    ]
  },
  {
    "q": "Настройки программы описаны схемой SCHEMA = {\"host\": str, \"port\": int, \"debug\": Literal[\"on\", \"off\"], \"timeout\": Optional[int], \"level\": Literal[\"debug\", \"info\", \"error\"] | None}. Прочитайте строки «ключ=значение», преобразуйте значения по схеме и проверьте их. Правила: str — любая строка; int — целое число (через int, ошибка ValueError — неверное значение); Literal — значение из get_args; Optional/объединение с None — ключ можно не указывать (тогда значение None), а для указанного значения проверяется тип без None. Ключи без None в схеме обязательны.\n\nВходные данные:\nПервая строка — целое число n (от 0 до 6). Далее n строк вида «ключ=значение» (ключи из схемы, без повторов, значения без пробелов).\n\nВыходные данные:\nЕсли ошибок нет — для каждого ключа схемы в её порядке строка «ключ = repr(значения)». Иначе — строки ошибок в порядке ключей схемы: «ключ: не указан» для отсутствующих обязательных и «ключ: неверное значение» для неподходящих значений.",
    "lang": "python",
    "solution": "from typing import Any, Literal, Optional, Union, get_args, get_origin\nimport types\n\nSCHEMA = {\"host\": str, \"port\": int, \"debug\": Literal[\"on\", \"off\"],\n          \"timeout\": Optional[int], \"level\": Literal[\"debug\", \"info\", \"error\"] | None}\nNoneType = type(None)\n\n\ndef convert(text: str, hint) -> Any:\n    if get_origin(hint) in (Union, types.UnionType):\n        options = []\n        for option in get_args(hint):\n            if option is not NoneType:\n                options.append(option)\n        hint = options[0] if len(options) == 1 else Union[tuple(options)]\n    if get_origin(hint) is Literal:\n        if text not in get_args(hint):\n            raise ValueError(text)\n        return text\n    return hint(text)\n\n\nraw = {}\nfor _ in range(int(input())):\n    key, text = input().split(\"=\", 1)\n    raw[key] = text\n\nresult = {}\nerrors = []\nfor key, hint in SCHEMA.items():\n    if key not in raw:\n        if NoneType in get_args(hint):\n            result[key] = None\n        else:\n            errors.append(f\"{key}: не указан\")\n        continue\n    try:\n        result[key] = convert(raw[key], hint)\n    except ValueError:\n        errors.append(f\"{key}: неверное значение\")\n\nif errors:\n    print(\"\\n\".join(errors))\nelse:\n    for key, value in result.items():\n        print(f\"{key} = {value!r}\")",
    "method": "Схема — обычный словарь аннотаций, а программа разбирает их через get_origin и get_args. Для Optional сначала отбрасываем NoneType и работаем с оставшимся типом. Literal проверяется по списку значений, а простой класс используется как функция-преобразователь: int(text) сам выбросит ValueError для неверного числа.",
    "tests": [
      {
        "input": "3\nhost=localhost\nport=8080\ndebug=on",
        "expected": "host = 'localhost'\nport = 8080\ndebug = 'on'\ntimeout = None\nlevel = None"
      },
      {
        "input": "4\nport=80x\ndebug=yes\ntimeout=5\nlevel=info",
        "expected": "host: не указан\nport: неверное значение\ndebug: неверное значение"
      },
      {
        "input": "5\nhost=example.org\nport=443\ndebug=off\ntimeout=30\nlevel=error",
        "expected": "host = 'example.org'\nport = 443\ndebug = 'off'\ntimeout = 30\nlevel = 'error'"
      }
    ]
  }
],
    quiz: [
  {
    "q": "Что выведет код?\nfrom typing import Union\nprint(Union[int, str, int])",
    "o": [
      "typing.Union[int, str, int]",
      "typing.Union[int, str]",
      "<class 'int'>",
      "TypeError"
    ],
    "a": 1,
    "e": "Union при создании убирает повторы (и раскрывает вложенные объединения), сохраняя порядок первого появления."
  },
  {
    "q": "Чем аннотация x: Any отличается от x: object?",
    "o": [
      "Ничем, это синонимы",
      "object запрещает None, Any разрешает",
      "С Any анализатор разрешает любые операции, а object требует сужения типа перед использованием",
      "Any проверяется при выполнении, object — нет"
    ],
    "a": 2,
    "e": "Any выключает проверку: с ним можно всё. object принимает любое значение, но про него ничего не известно, поэтому перед x + 1 нужен isinstance."
  },
  {
    "q": "Что вернёт get_args(Optional[int])?",
    "o": [
      "(<class 'int'>, None)",
      "(<class 'int'>,)",
      "(<class 'int'>, <class 'NoneType'>)",
      "()"
    ],
    "a": 2,
    "e": "Optional[int] — это Union[int, None], а None внутри объединения хранится как класс NoneType."
  },
  {
    "q": "Аннотация параметра записана строкой: def f(n: \"Node\"). Что лежит в f.__annotations__[\"n\"]?",
    "o": [
      "Строка 'Node'",
      "Класс Node",
      "None",
      "typing.Any"
    ],
    "a": 0,
    "e": "__annotations__ хранит аннотацию как написано. Вычислить строку в настоящий тип помогает get_type_hints(f)."
  },
  {
    "q": "Что произойдёт при isinstance(\"r\", Literal[\"r\", \"w\"])?",
    "o": [
      "True",
      "False",
      "TypeError",
      "Выведется предупреждение, результат True"
    ],
    "a": 2,
    "e": "Literal — аннотация, а не класс; isinstance с ним выбрасывает TypeError. Проверяйте value in get_args(...)."
  },
  {
    "q": "Чему равен get_origin(int | str)?",
    "o": [
      "typing.Union",
      "types.UnionType",
      "None",
      "<class 'int'>"
    ],
    "a": 1,
    "e": "Запись через | создаёт объект types.UnionType, а Union[int, str] — typing.Union. Сравнение через == у них даёт True, но основа разная."
  },
  {
    "q": "Какая запись недопустима?",
    "o": [
      "Literal[\"a\", \"b\"]",
      "Literal[1, 2, 3]",
      "Literal[True, None]",
      "Literal[0.5]"
    ],
    "a": 3,
    "e": "В Literal допускаются строки, целые числа, bool, None и байты. Дробные числа, переменные и выражения — нет."
  },
  {
    "q": "Что выведет print(cast(int, \"5\") + \"!\")?",
    "o": [
      "TypeError",
      "6",
      "5!",
      "None"
    ],
    "a": 2,
    "e": "cast ничего не преобразует и не проверяет, он возвращает значение как есть. Строка \"5\" + \"!\" даёт \"5!\"."
  },
  {
    "q": "Что выведет print(Union[Literal[\"a\"], Literal[\"b\"]] == Literal[\"a\", \"b\"])?",
    "o": [
      "False",
      "True",
      "TypeError",
      "None"
    ],
    "a": 0,
    "e": "Объединение Literal-ов не сливается в один Literal: это Union с двумя аргументами-Literal. Чтобы собрать все значения, нужно обойти объединение."
  },
  {
    "q": "Какой тип вернёт get_type_hints для def f(x: int = None)?",
    "o": [
      "Optional[int]",
      "int | None",
      "<class 'int'>",
      "None"
    ],
    "a": 2,
    "e": "Современный Python не добавляет Optional автоматически из-за значения по умолчанию None. Тип нужно писать честно: x: int | None = None."
  }
]
  },
  {
    id: "pya-9-2",
    body: `## Свои типы в typing
В прошлом уроке мы описывали значения готовыми формами: \`Any\`, \`Union\`, \`Optional\`, \`Literal\`. Но настоящим программам нужны **свои** типы: «словарь с ключами name и age», «любой объект, у которого есть метод close()», «контейнер, который хранит элементы одного типа». Для этого в \`typing\` есть четыре инструмента:

- \`TypedDict\` — описывает словарь с фиксированным набором ключей и типом каждого значения;
- \`Protocol\` — описывает поведение: какие методы и атрибуты должны быть у объекта, независимо от его класса;
- \`TypeVar\` — переменная типа, «заглушка», которую анализатор заполняет при каждом вызове;
- \`Generic\` — базовый класс для обобщённых классов в старой (до 3.12) записи.

Синтаксис \`def first[T](...)\` и \`class Stack[T]\` из урока pya-6-3 — это новая запись тех же \`TypeVar\` и \`Generic\`. Здесь мы разберём, что за объекты стоят за ней, что из этого видно во время выполнения и как этим пользоваться.

## TypedDict
### Словарь с известными ключами
Словари часто используют как записи: данные из JSON, строки из базы, настройки. Аннотация \`dict[str, Any]\` про такой словарь почти ничего не говорит: какие ключи? какого типа значения? \`TypedDict\` описывает это точно:

\`\`\`python
from typing import TypedDict

class Movie(TypedDict):
    title: str
    year: int

m: Movie = {"title": "Дюна", "year": 2021}
print(m["title"], m["year"] + 1)    # Дюна 2022

bad: Movie = {"title": "Дюна", "yaer": 2021}   # анализатор: неизвестный ключ "yaer", нет ключа "year"
\`\`\`

Запись похожа на класс, но объекты **не создаются**: \`Movie\` описывает форму обычного словаря. Анализатор проверит, что все ключи на месте, лишних нет, а значения нужных типов, и подскажет ключи в редакторе.

### Во время выполнения это обычный dict
Вызов \`Movie(...)\` просто создаёт словарь, никаких проверок Python не делает:

\`\`\`python
m = Movie(title="Солярис", year=1972)
print(m)                   # {'title': 'Солярис', 'year': 1972}
print(type(m))             # <class 'dict'>

wrong = Movie(title=5)     # Python не возражает
print(wrong)               # {'title': 5}

try:
    isinstance(m, Movie)
except TypeError:
    print("TypedDict нельзя проверить через isinstance")
\`\`\`

Раз это обычный словарь, \`isinstance(m, Movie)\` не имеет смысла и даёт \`TypeError\`. Проверку содержимого придётся писать самим — и для этого у класса есть полезные атрибуты.

### Что можно узнать о TypedDict в программе
\`\`\`python
from typing import get_type_hints

print(get_type_hints(Movie))       # {'title': <class 'str'>, 'year': <class 'int'>}
print(sorted(Movie.__required_keys__))   # ['title', 'year']
print(sorted(Movie.__optional_keys__))   # []
print(Movie.__total__)                   # True
\`\`\`

\`__required_keys__\` и \`__optional_keys__\` — множества (\`frozenset\`) обязательных и необязательных ключей. Порядок элементов множества не определён, поэтому для вывода их сортируют.

### Необязательные ключи: total=False, Required, NotRequired
По умолчанию все ключи обязательны. Параметр \`total=False\` делает необязательными все ключи класса, а \`NotRequired[...]\` и \`Required[...]\` (Python 3.11+) меняют это для отдельных ключей:

\`\`\`python
from typing import NotRequired, Required

class User(TypedDict):
    name: str
    age: int
    email: NotRequired[str]        # можно не указывать

class Options(TypedDict, total=False):
    color: str
    size: int
    id: Required[int]              # а этот обязателен

print(sorted(User.__required_keys__), sorted(User.__optional_keys__))
# ['age', 'name'] ['email']
print(sorted(Options.__required_keys__), sorted(Options.__optional_keys__))
# ['id'] ['color', 'size']

u: User = {"name": "Оля", "age": 30}       # email можно пропустить
print(u.get("email", "нет почты"))          # нет почты
\`\`\`

Необязательный ключ читайте через \`.get()\` или проверяйте \`"email" in u\`: обращение \`u["email"]\` при отсутствии ключа даст \`KeyError\`. Заметьте разницу: \`NotRequired[str]\` — «ключа может не быть», а \`str | None\` — «ключ есть, но значение может быть \`None\`».

Обёртки \`NotRequired\` и \`Required\` видны в \`__annotations__\`, а \`get_type_hints\` их убирает (оставить можно аргументом \`include_extras=True\`):

\`\`\`python
print(User.__annotations__["email"])    # typing.NotRequired[str]
print(get_type_hints(User)["email"])    # <class 'str'>
\`\`\`

### Наследование и функциональная запись
TypedDict можно расширять наследованием — ключи складываются, и у каждого класса своя «обязательность»:

\`\`\`python
class Base(TypedDict):
    id: int

class Post(Base, total=False):
    title: str
    text: str

print(sorted(Post.__required_keys__), sorted(Post.__optional_keys__))
# ['id'] ['text', 'title']
\`\`\`

Если ключи не являются допустимыми именами Python (например, \`"first-name"\` или \`"class"\`), используют **функциональную запись**:

\`\`\`python
Header = TypedDict("Header", {"content-type": str, "content-length": int})
h: Header = {"content-type": "text/html", "content-length": 512}
print(get_type_hints(Header))
# {'content-type': <class 'str'>, 'content-length': <class 'int'>}
\`\`\`

## Protocol
### Утиная типизация для анализатора
В Python давно действует **утиная типизация**: «если оно крякает как утка — это утка». Функции \`len()\` неважно, какого класса объект, важно, чтобы у него был \`__len__\`. Но как описать это в аннотации? Через наследование (абстрактные классы из pya-7-5) — значит заставить всех наследоваться от общего базового класса, а сторонние классы мы поменять не можем.

\`Protocol\` описывает **требования к объекту**, а не его происхождение. Это называется **структурной типизацией**: подходит любой класс с нужными методами, наследоваться не нужно.

\`\`\`python
from typing import Protocol

class Drawable(Protocol):
    def draw(self) -> str: ...

class Circle:                     # про Drawable ничего не знает
    def draw(self) -> str:
        return "()"

class Square:
    def draw(self) -> str:
        return "[]"

def render(items: list[Drawable]) -> str:
    result = ""
    for item in items:
        result += item.draw()
    return result

print(render([Circle(), Square(), Circle()]))   # ()[]()
\`\`\`

Тело методов протокола — многоточие \`...\`: реализации нет, протокол лишь перечисляет, что должно быть. Если передать в \`render\` объект без \`draw()\`, анализатор сообщит об ошибке — и при этом \`Circle\` и \`Square\` не наследуют \`Drawable\`. Это и есть главное отличие от абстрактного класса: **ABC — номинальная типизация** («ты мой наследник?»), **Protocol — структурная** («ты умеешь то, что нужно?»).

### @runtime_checkable: протокол в isinstance
Обычный протокол существует только для анализатора: \`isinstance(obj, Drawable)\` выбросит \`TypeError\`. Чтобы проверять во время выполнения, протокол помечают декоратором \`@runtime_checkable\`:

\`\`\`python
from typing import runtime_checkable

@runtime_checkable
class Closable(Protocol):
    def close(self) -> None: ...

class File:
    def close(self) -> None:
        print("файл закрыт")

class Socket:
    def close(self, code):        # другая сигнатура!
        print("сокет закрыт", code)

class Note:
    pass

print(isinstance(File(), Closable))     # True
print(isinstance(Socket(), Closable))   # True — сигнатура не проверяется
print(isinstance(Note(), Closable))     # False
\`\`\`

Важно: \`isinstance\` с протоколом проверяет **только наличие** методов и атрибутов с нужными именами. Параметры, типы и возвращаемое значение он не смотрит — это работа анализатора. \`Socket\` формально «подходит», хотя вызвать у него \`close()\` без аргумента нельзя.

### Протоколы с атрибутами
В протоколе можно требовать не только методы, но и атрибуты:

\`\`\`python
@runtime_checkable
class Named(Protocol):
    name: str

class Cat:
    def __init__(self, name: str) -> None:
        self.name = name

print(isinstance(Cat("Мурка"), Named))   # True — атрибут есть у объекта
print(isinstance(42, Named))             # False
try:
    issubclass(Cat, Named)
except TypeError:
    print("issubclass с протоколом-атрибутом не работает")
\`\`\`

\`issubclass\` для такого протокола запрещён: атрибут \`name\` появляется у **объекта** в \`__init__\`, и по классу этого не узнать. Протоколы только из методов поддерживают и \`isinstance\`, и \`issubclass\`.

### Готовые протоколы
В \`typing\` есть готовые runtime-протоколы из одного метода: \`SupportsInt\` (\`__int__\`), \`SupportsFloat\` (\`__float__\`), \`SupportsIndex\` (\`__index__\` — «настоящее» целое, годное как индекс), \`SupportsAbs\` (\`__abs__\`), \`SupportsRound\`. А модуль \`collections.abc\` содержит протоколы контейнеров: \`Sized\` (\`__len__\`), \`Iterable\` (\`__iter__\`), \`Container\` (\`__contains__\`) и другие.

\`\`\`python
from typing import SupportsIndex, SupportsFloat
from collections.abc import Sized, Iterable

for value in (7, 2.5, "abc", [1, 2]):
    print(type(value).__name__,
          isinstance(value, SupportsIndex),
          isinstance(value, SupportsFloat),
          isinstance(value, Sized))
# int True True False
# float False True False
# str False False True
# list False False True
\`\`\`

Строка \`"3"\` не \`SupportsFloat\`, хотя \`float("3")\` работает: \`float()\` умеет разбирать строки сам, а метода \`__float__\` у строки нет.

### Явное наследование протокола
От протокола можно и наследоваться явно — тогда класс получает реализованные в протоколе методы, а анализатор проверит, что вы реализовали остальные:

\`\`\`python
class Greeter(Protocol):
    name: str
    def greet(self) -> str:
        return f"Привет, я {self.name}"

class Robot(Greeter):
    def __init__(self) -> None:
        self.name = "R2"

print(Robot().greet())    # Привет, я R2
\`\`\`

## TypeVar
### Переменная типа
\`TypeVar\` — это объект «какой-то тип, пока неизвестный». Анализатор подставляет вместо него конкретный тип при каждом вызове и следит, чтобы подстановка была согласованной.

\`\`\`python
from typing import TypeVar

T = TypeVar("T")

def first(items: list[T]) -> T:
    return items[0]

n = first([1, 2, 3])      # анализатор: T = int, значит n: int
s = first(["a", "b"])     # T = str, s: str
print(T, T.__name__)      # ~T T
\`\`\`

Имя в кавычках должно совпадать с именем переменной. Знак \`~\` в выводе — особенность печати \`TypeVar\` старой записи. В Python 3.12+ та же функция пишется \`def first[T](items: list[T]) -> T\`, а объект переменной типа создаётся автоматически и хранится в \`__type_params__\`:

\`\`\`python
def last[T](items: list[T]) -> T:
    return items[-1]

print(last.__type_params__)     # (T,)
print(type(last.__type_params__[0]).__name__)   # TypeVar
\`\`\`

### Ограничение сверху: bound
Иногда нужен «любой тип, но такой, у которого есть нужные возможности». Параметр \`bound\` задаёт верхнюю границу: подставлять можно сам этот тип или его подтипы — в том числе любой класс, подходящий под **протокол**.

\`\`\`python
class HasLen(Protocol):
    def __len__(self) -> int: ...

L = TypeVar("L", bound=HasLen)

def longest(a: L, b: L) -> L:
    return a if len(a) >= len(b) else b

print(longest("кот", "слон"))        # слон  — L = str
print(longest([1, 2, 3], [4]))       # [1, 2, 3]  — L = list[int]
print(L.__bound__.__name__)          # HasLen
\`\`\`

Почему не просто \`def longest(a: HasLen, b: HasLen) -> HasLen\`? Тогда результат имел бы тип \`HasLen\`, и анализатор забыл бы, что из двух строк получилась строка: \`longest("a", "b").upper()\` стало бы ошибкой. \`TypeVar\` сохраняет связь «что пришло, то и вернулось».

В новой записи граница пишется через двоеточие: \`def longest[L: HasLen](a: L, b: L) -> L\`.

### Ограничение списком: constraints
Второй вариант — перечислить допустимые типы. Тогда \`T\` может быть **ровно одним** из них:

\`\`\`python
N = TypeVar("N", int, float)

def double(x: N) -> N:
    return x * 2

print(double(4), double(1.5))          # 8 3.0
print(N.__constraints__)               # (<class 'int'>, <class 'float'>)

def join_two[S: (str, bytes)](a: S, b: S) -> S:    # новая запись
    return a + b

print(join_two("ab", "cd"))            # abcd
print(join_two.__type_params__[0].__constraints__)
# (<class 'str'>, <class 'bytes'>)
\`\`\`

Отличие от \`bound\`: \`TypeVar("N", int, float)\` запрещает смешивать — \`double\` вернёт \`int\` для \`int\` и \`float\` для \`float\`, а вызов \`join_two("a", b"b")\` анализатор отклонит (\`str\` и \`bytes\` нельзя смешать). Атрибуты \`__name__\`, \`__bound__\` и \`__constraints__\` доступны во время выполнения — у переменной без ограничений \`__bound__\` равен \`None\`, а \`__constraints__\` — пустой кортеж.

### Вариантность — коротко
У \`TypeVar\` есть параметры \`covariant=True\` и \`contravariant=True\`. Они отвечают на вопрос: если \`Cat\` — подтип \`Animal\`, то будет ли \`Box[Cat]\` подтипом \`Box[Animal]\`? Для контейнеров «только для чтения» — да (ковариантность), для изменяемых — нет. В новой записи \`class Box[T]\` анализатор определяет вариантность сам. Подробнее — в уроке pya-9-4.

## Generic
### Обобщённый класс в старой записи
Чтобы класс стал обобщённым до Python 3.12, его наследуют от \`Generic[T]\`:

\`\`\`python
from typing import Generic, TypeVar, get_args, get_origin

T = TypeVar("T")

class Box(Generic[T]):
    def __init__(self, item: T) -> None:
        self.item = item

    def get(self) -> T:
        return self.item

b = Box[int](10)
print(b.get())                 # 10
print(Box[int])                # __main__.Box[int]
print(get_origin(Box[int]) is Box, get_args(Box[int]))   # True (<class 'int'>,)
print(Box.__parameters__)      # (~T,)
print(type(b).__name__)        # Box
\`\`\`

\`Box[int]\` — не новый класс, а **параметризованный псевдоним** (как \`list[int]\`): \`get_origin\` даёт сам \`Box\`, \`get_args\` — подставленные типы, а \`__parameters__\` у класса — его переменные типа. Объект \`b\` — обычный экземпляр \`Box\`.

В Python 3.12+ эквивалент — \`class Box[T]:\`. Python сам добавляет \`Generic\` в базовые классы:

\`\`\`python
class Stack[T]:
    pass

print(Stack.__type_params__)     # (T,)
print(Stack.__mro__)
# (<class '__main__.Stack'>, <class 'typing.Generic'>, <class 'object'>)
\`\`\`

Смешивать записи нельзя: \`class Box[T](Generic[T])\` — ошибка.

### Несколько параметров и проверка количества
\`\`\`python
K = TypeVar("K")
V = TypeVar("V")

class Pair(Generic[K, V]):
    def __init__(self, key: K, value: V) -> None:
        self.key = key
        self.value = value

p = Pair[str, int]("возраст", 30)
print(p.key, p.value)          # возраст 30
print(Pair[str, int])          # __main__.Pair[str, int]
try:
    Box[int, str]
except TypeError:
    print("у Box только один параметр")
\`\`\`

### __orig_class__: какой тип подставили
Когда объект создан через \`Box[int](...)\`, Python запоминает псевдоним в атрибуте объекта \`__orig_class__\`. Это **единственный** способ во время выполнения узнать, с каким типом создан объект — и на этом можно построить проверку:

\`\`\`python
class TypedList(Generic[T]):
    def __init__(self) -> None:
        self.items: list[T] = []
        print(hasattr(self, "__orig_class__"))   # False — ещё не назначен!

    def add(self, item: T) -> None:
        item_type = get_args(self.__orig_class__)[0]
        if not isinstance(item, item_type):
            raise TypeError(f"ожидался {item_type.__name__}")
        self.items.append(item)

nums = TypedList[int]()       # печатает False
nums.add(5)
try:
    nums.add("пять")
except TypeError as e:
    print(e)                  # ожидался int
print(nums.items)             # [5]
\`\`\`

Два подвоха. Во-первых, \`__orig_class__\` назначается **после** \`__init__\`, поэтому внутри \`__init__\` его ещё нет. Во-вторых, если создать объект без параметра — \`TypedList()\` — атрибута не будет вовсе.

### Наследование от параметризованного класса
Подкласс может зафиксировать параметр: \`class IntBox(Box[int])\`. Тогда конкретный тип хранится в \`__orig_bases__\` класса — его тоже можно прочитать:

\`\`\`python
class IntBox(Box[int]):
    pass

print(IntBox.__orig_bases__)             # (__main__.Box[int],)
print(get_args(IntBox.__orig_bases__[0]))   # (<class 'int'>,)
print(IntBox(7).get())                   # 7
\`\`\`

Подкласс может и оставить параметр открытым: \`class LabeledBox(Box[T])\` — тогда он сам остаётся обобщённым.

## Как это сочетается
Все четыре инструмента работают вместе. Например, хранилище записей, у которых есть числовой \`id\`:

\`\`\`python
@runtime_checkable
class HasId(Protocol):
    id: int

class Repo[T: HasId]:
    def __init__(self) -> None:
        self.data: dict[int, T] = {}

    def add(self, item: T) -> None:
        if not isinstance(item, HasId):
            raise TypeError("нет атрибута id")
        self.data[item.id] = item

    def get(self, item_id: int) -> T | None:
        return self.data.get(item_id)

class Book:
    def __init__(self, id: int, title: str) -> None:
        self.id = id
        self.title = title

books = Repo[Book]()
books.add(Book(1, "Дюна"))
found = books.get(1)
print(found.title if found else "нет")   # Дюна
\`\`\`

Протокол \`HasId\` описывает требование, переменная типа \`T\` с границей \`HasId\` сохраняет точный тип (\`get\` вернёт \`Book\`, а не просто «что-то с id»), а \`@runtime_checkable\` позволяет проверить объект при добавлении.

## Типичные ошибки
- Ждать от \`TypedDict\` проверки при создании: \`Movie(title=5)\` спокойно создаст словарь. Это подсказка для анализатора.
- Вызывать \`isinstance(d, Movie)\` для TypedDict или \`isinstance(x, Proto)\` для протокола без \`@runtime_checkable\` — \`TypeError\`.
- Думать, что \`isinstance\` с протоколом проверяет сигнатуры методов: проверяется только наличие имён.
- Путать \`NotRequired[str]\` («ключа может не быть») и \`str | None\` («значение может быть None»).
- Писать \`T = TypeVar("X")\` — имя в кавычках должно совпадать с переменной.
- Использовать \`__orig_class__\` внутри \`__init__\` или у объекта, созданного без \`[тип]\`.
- Смешивать записи \`class Box[T](Generic[T])\`.

## Практические советы
- Данные из JSON и API описывайте \`TypedDict\`, а не \`dict[str, Any]\` — анализатор начнёт проверять ключи.
- Для параметров функций предпочитайте протоколы конкретным классам: «принимаю всё, у чего есть \`read()\`» гибче, чем «принимаю только \`File\`».
- \`@runtime_checkable\` добавляйте, только когда действительно нужен \`isinstance\`; помните, что он медленнее обычной проверки класса.
- В новом коде (Python 3.12+) пишите \`def f[T]\` и \`class C[T]\`, но узнавайте \`TypeVar\`/\`Generic\` — их много в существующих библиотеках.
- \`bound\` — когда нужен «тип с такими-то возможностями», \`constraints\` — когда допустим ровно один из нескольких конкретных типов.

## Итоги
- \`TypedDict\` описывает словарь с известными ключами; во время выполнения это обычный \`dict\`, а ключи видны в \`__required_keys__\`, \`__optional_keys__\` и \`get_type_hints\`.
- \`Protocol\` — структурная типизация: важны методы и атрибуты, а не наследование. \`@runtime_checkable\` разрешает \`isinstance\`, проверяющий только наличие имён.
- \`TypeVar\` — переменная типа; \`bound\` задаёт верхнюю границу, перечисление типов — допустимые варианты. Новая запись: \`[T]\`, \`[T: Bound]\`, \`[T: (A, B)]\`.
- \`Generic[T]\` делает класс обобщённым; \`Box[int]\` — псевдоним с \`get_origin\`/\`get_args\`, а объект помнит его в \`__orig_class__\`.`,
    tasks: [
  {
    "q": "Опишите книгу классом Book(TypedDict) с ключами title: str, author: str, year: int. Создайте запись вызовом Book(...) по входным данным и покажите, что во время выполнения это обычный словарь.\n\nВходные данные:\nТри строки: название, автор и год издания (целое число от 1 до 2100).\n\nВыходные данные:\nЧетыре строки:\n1) сам словарь, напечатанный через print;\n2) имя типа записи (type(...).__name__);\n3) «Возраст книги: N» — сколько лет прошло до 2025 года;\n4) ключи из get_type_hints(Book) через запятую с пробелом.",
    "lang": "python",
    "solution": "from typing import TypedDict, get_type_hints\n\n\nclass Book(TypedDict):\n    title: str\n    author: str\n    year: int\n\n\nbook = Book(title=input(), author=input(), year=int(input()))\nprint(book)\nprint(type(book).__name__)\nprint(\"Возраст книги:\", 2025 - book[\"year\"])\nprint(\", \".join(get_type_hints(Book)))",
    "method": "Вызов Book(...) не создаёт объект нового класса — получается обычный dict, поэтому type(...).__name__ печатает dict. TypedDict нужен анализатору; во время выполнения из него можно лишь прочитать описание ключей через get_type_hints.",
    "tests": [
      {
        "input": "Дюна\nФрэнк Герберт\n1965",
        "expected": "{'title': 'Дюна', 'author': 'Фрэнк Герберт', 'year': 1965}\ndict\nВозраст книги: 60\ntitle, author, year"
      },
      {
        "input": "Солярис\nСтанислав Лем\n1961",
        "expected": "{'title': 'Солярис', 'author': 'Станислав Лем', 'year': 1961}\ndict\nВозраст книги: 64\ntitle, author, year"
      },
      {
        "input": "Новая книга\nАвтор\n2025",
        "expected": "{'title': 'Новая книга', 'author': 'Автор', 'year': 2025}\ndict\nВозраст книги: 0\ntitle, author, year"
      }
    ]
  },
  {
    "q": "Описание пользователя: class User(TypedDict) с ключами name: str, age: int, city: str и необязательными email: NotRequired[str], phone: NotRequired[str]. Проверьте набор ключей записи: каких обязательных ключей не хватает (по User.__required_keys__) и какие ключи лишние (их нет в get_type_hints(User)).\n\nВходные данные:\nОдна строка — от 1 до 8 различных ключей через пробел.\n\nВыходные данные:\nЕсли всё в порядке — одна строка «ок». Иначе одна или две строки: «Не хватает: ...» (если есть), затем «Лишние: ...» (если есть); ключи в каждой строке через запятую с пробелом в алфавитном порядке.",
    "lang": "python",
    "solution": "from typing import NotRequired, TypedDict, get_type_hints\n\n\nclass User(TypedDict):\n    name: str\n    age: int\n    city: str\n    email: NotRequired[str]\n    phone: NotRequired[str]\n\n\nkeys = set(input().split())\nmissing = sorted(User.__required_keys__ - keys)\nextra = sorted(keys - set(get_type_hints(User)))\nif missing:\n    print(\"Не хватает:\", \", \".join(missing))\nif extra:\n    print(\"Лишние:\", \", \".join(extra))\nif not missing and not extra:\n    print(\"ок\")",
    "method": "__required_keys__ — frozenset обязательных ключей, его можно вычитать из множества как обычное множество. Все допустимые ключи дают get_type_hints(User) (или __annotations__). Множества не упорядочены, поэтому перед выводом их сортируем.",
    "tests": [
      {
        "input": "name age city email",
        "expected": "ок"
      },
      {
        "input": "name phone login",
        "expected": "Не хватает: age, city\nЛишние: login"
      },
      {
        "input": "city",
        "expected": "Не хватает: age, name"
      }
    ]
  },
  {
    "q": "Есть три описания записей:\n\nclass Base(TypedDict): id: int\nclass Post(Base, total=False): title: str; text: str\nclass Comment(Post): author: Required[str]; likes: NotRequired[int]\n\n(каждый ключ — на своей строке в теле класса). Для каждого имени класса из ввода выведите его обязательные ключи, необязательные ключи и значение __total__.\n\nВходные данные:\nОдна строка — от 1 до 3 имён классов через пробел (из Base, Post, Comment).\n\nВыходные данные:\nДля каждого имени одна строка: «Имя: обязательные=[...] необязательные=[...] total=...», где списки — отсортированные ключи (как печатает список Python).",
    "lang": "python",
    "solution": "from typing import NotRequired, Required, TypedDict\n\n\nclass Base(TypedDict):\n    id: int\n\n\nclass Post(Base, total=False):\n    title: str\n    text: str\n\n\nclass Comment(Post):\n    author: Required[str]\n    likes: NotRequired[int]\n\n\nCLASSES = {\"Base\": Base, \"Post\": Post, \"Comment\": Comment}\nfor name in input().split():\n    td = CLASSES[name]\n    print(f\"{name}: обязательные={sorted(td.__required_keys__)} \"\n          f\"необязательные={sorted(td.__optional_keys__)} total={td.__total__}\")",
    "method": "Обязательность ключей определяется в том классе, где ключ объявлен: id из Base остаётся обязательным и в Post с total=False. Comment снова total=True, но унаследованные title и text остаются необязательными, а Required/NotRequired меняют обязательность отдельных ключей.",
    "tests": [
      {
        "input": "Base Post",
        "expected": "Base: обязательные=['id'] необязательные=[] total=True\nPost: обязательные=['id'] необязательные=['text', 'title'] total=False"
      },
      {
        "input": "Comment",
        "expected": "Comment: обязательные=['author', 'id'] необязательные=['likes', 'text', 'title'] total=True"
      },
      {
        "input": "Post Comment Base",
        "expected": "Post: обязательные=['id'] необязательные=['text', 'title'] total=False\nComment: обязательные=['author', 'id'] необязательные=['likes', 'text', 'title'] total=True\nBase: обязательные=['id'] необязательные=[] total=True"
      }
    ]
  },
  {
    "q": "Опишите протокол @runtime_checkable class HasArea(Protocol) с методом area(self) -> float. Создайте классы Circle (радиус r, площадь 3.14 * r * r), Rect (стороны a и b) и Label (текст, метода area нет). Ни один класс не наследует протокол. Посчитайте суммарную площадь фигур, проверяя каждую через isinstance(obj, HasArea).\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10). Далее n строк: «circle R», «rect A B» (R, A, B — целые числа от 1 до 100) или «label ТЕКСТ».\n\nВыходные данные:\nДве строки: «Площадь: S» (S с двумя знаками после точки) и «Без площади: K» — сколько объектов не подходит под протокол.",
    "lang": "python",
    "solution": "from typing import Protocol, runtime_checkable\n\n\n@runtime_checkable\nclass HasArea(Protocol):\n    def area(self) -> float: ...\n\n\nclass Circle:\n    def __init__(self, r: int) -> None:\n        self.r = r\n\n    def area(self) -> float:\n        return 3.14 * self.r * self.r\n\n\nclass Rect:\n    def __init__(self, a: int, b: int) -> None:\n        self.a = a\n        self.b = b\n\n    def area(self) -> float:\n        return self.a * self.b\n\n\nclass Label:\n    def __init__(self, text: str) -> None:\n        self.text = text\n\n\nobjects = []\nfor _ in range(int(input())):\n    kind, *rest = input().split()\n    if kind == \"circle\":\n        objects.append(Circle(int(rest[0])))\n    elif kind == \"rect\":\n        objects.append(Rect(int(rest[0]), int(rest[1])))\n    else:\n        objects.append(Label(rest[0]))\n\ntotal = 0.0\nskipped = 0\nfor obj in objects:\n    if isinstance(obj, HasArea):\n        total += obj.area()\n    else:\n        skipped += 1\nprint(f\"Площадь: {total:.2f}\")\nprint(\"Без площади:\", skipped)",
    "method": "Протокол описывает требование «есть метод area», а не общего предка: Circle и Rect подходят, потому что у них этот метод есть. Декоратор @runtime_checkable разрешает isinstance; без него проверка выбросила бы TypeError.",
    "tests": [
      {
        "input": "3\ncircle 1\nrect 2 3\nlabel hi",
        "expected": "Площадь: 9.14\nБез площади: 1"
      },
      {
        "input": "2\nlabel a\nlabel b",
        "expected": "Площадь: 0.00\nБез площади: 2"
      },
      {
        "input": "4\nrect 10 10\ncircle 2\nrect 1 5\nlabel x",
        "expected": "Площадь: 117.56\nБез площади: 1"
      }
    ]
  },
  {
    "q": "Проверьте, каким готовым протоколам соответствуют значения. Каждое слово ввода превратите в значение: целое число → int, дробное → float, «[]» → пустой список, иначе строка. Для каждого значения проверьте isinstance с протоколами SupportsIndex, SupportsFloat, SupportsAbs (из typing), Sized и Iterable (из collections.abc).\n\nВходные данные:\nОдна строка — от 1 до 8 слов через пробел.\n\nВыходные данные:\nДля каждого слова одна строка: имя типа значения, двоеточие и через пробел названия протоколов, которым оно соответствует, в порядке: SupportsIndex SupportsFloat SupportsAbs Sized Iterable. Если ни одному — слово «ничему».",
    "lang": "python",
    "solution": "from collections.abc import Iterable, Sized\nfrom typing import SupportsAbs, SupportsFloat, SupportsIndex\n\nPROTOCOLS = [(\"SupportsIndex\", SupportsIndex), (\"SupportsFloat\", SupportsFloat),\n             (\"SupportsAbs\", SupportsAbs), (\"Sized\", Sized), (\"Iterable\", Iterable)]\n\n\ndef parse(text: str):\n    if text == \"[]\":\n        return []\n    try:\n        return int(text)\n    except ValueError:\n        pass\n    try:\n        return float(text)\n    except ValueError:\n        return text\n\n\nfor word in input().split():\n    value = parse(word)\n    names = []\n    for name, proto in PROTOCOLS:\n        if isinstance(value, proto):\n            names.append(name)\n    print(f\"{type(value).__name__}:\", \" \".join(names) if names else \"ничему\")",
    "method": "Готовые протоколы проверяют наличие одного специального метода: __index__, __float__, __abs__, __len__, __iter__. У int есть все числовые, у float нет __index__ (дробное нельзя использовать как индекс), у строки нет __float__ — float(\"3\") работает за счёт разбора строки, а не протокола.",
    "tests": [
      {
        "input": "5 2.5 abc",
        "expected": "int: SupportsIndex SupportsFloat SupportsAbs\nfloat: SupportsFloat SupportsAbs\nstr: Sized Iterable"
      },
      {
        "input": "[] -3",
        "expected": "list: Sized Iterable\nint: SupportsIndex SupportsFloat SupportsAbs"
      },
      {
        "input": "x 0.0 7 []",
        "expected": "str: Sized Iterable\nfloat: SupportsFloat SupportsAbs\nint: SupportsIndex SupportsFloat SupportsAbs\nlist: Sized Iterable"
      }
    ]
  },
  {
    "q": "Опишите протокол Comparable с методом __lt__(self, other) -> bool и переменную типа C = TypeVar(\"C\", bound=Comparable). Напишите функцию largest(items: list[C]) -> C, которая находит наибольший элемент, сравнивая только через <. Создайте класс Version: строка вида «1.10.2» хранится как кортеж чисел, __lt__ сравнивает кортежи, __str__ возвращает исходную строку. Найдите наибольшую версию и наибольшее целое число одной и той же функцией.\n\nВходные данные:\nДве строки: в первой — от 1 до 10 версий через пробел (числа через точку), во второй — от 1 до 10 целых чисел через пробел.\n\nВыходные данные:\nТри строки: «Версия: V», «Число: N» и «Граница: Comparable» (имя класса из C.__bound__).",
    "lang": "python",
    "solution": "from typing import Protocol, TypeVar\n\n\nclass Comparable(Protocol):\n    def __lt__(self, other) -> bool: ...\n\n\nC = TypeVar(\"C\", bound=Comparable)\n\n\ndef largest(items: list[C]) -> C:\n    best = items[0]\n    for item in items[1:]:\n        if best < item:\n            best = item\n    return best\n\n\nclass Version:\n    def __init__(self, text: str) -> None:\n        self.text = text\n        self.parts = tuple(map(int, text.split(\".\")))\n\n    def __lt__(self, other: \"Version\") -> bool:\n        return self.parts < other.parts\n\n    def __str__(self) -> str:\n        return self.text\n\n\nversions = []\nfor word in input().split():\n    versions.append(Version(word))\nnumbers = list(map(int, input().split()))\nprint(\"Версия:\", largest(versions))\nprint(\"Число:\", largest(numbers))\nprint(\"Граница:\", C.__bound__.__name__)",
    "method": "bound=Comparable означает «любой тип, у которого есть <»: подходят и int, и Version, хотя ни один не наследует протокол. Благодаря TypeVar анализатор знает, что largest(versions) вернёт Version, а не просто Comparable. Версии сравниваются кортежами чисел, поэтому 1.10 больше 1.9.",
    "tests": [
      {
        "input": "1.2 1.10 1.9\n3 -5 12",
        "expected": "Версия: 1.10\nЧисло: 12\nГраница: Comparable"
      },
      {
        "input": "2.0.0 2.0.1 10.0\n7",
        "expected": "Версия: 10.0\nЧисло: 7\nГраница: Comparable"
      },
      {
        "input": "0.9.9 0.10\n-1 -2",
        "expected": "Версия: 0.10\nЧисло: -1\nГраница: Comparable"
      }
    ]
  },
  {
    "q": "В программе объявлены переменные типа T = TypeVar(\"T\"), N = TypeVar(\"N\", int, float), S = TypeVar(\"S\", bound=str) и функция новой записью def pick[A, B: str, C: (int, bytes)](a: A, b: B, c: C) -> A. Для каждого имени из ввода выведите сведения о переменной типа. Имена T, N, S означают переменные старой записи, а A, B, C — параметры функции pick (берите их из pick.__type_params__).\n\nВходные данные:\nОдна строка — от 1 до 6 имён через пробел (из T, N, S, A, B, C).\n\nВыходные данные:\nДля каждого имени одна строка: «имя: граница=X ограничения=Y», где X — __name__ класса из __bound__ или «нет», Y — имена классов из __constraints__ через запятую (без пробелов) или «нет».",
    "lang": "python",
    "solution": "from typing import TypeVar\n\nT = TypeVar(\"T\")\nN = TypeVar(\"N\", int, float)\nS = TypeVar(\"S\", bound=str)\n\n\ndef pick[A, B: str, C: (int, bytes)](a: A, b: B, c: C) -> A:\n    return a\n\n\nVARS = {\"T\": T, \"N\": N, \"S\": S}\nfor param in pick.__type_params__:\n    VARS[param.__name__] = param\n\nfor name in input().split():\n    var = VARS[name]\n    bound = var.__bound__.__name__ if var.__bound__ is not None else \"нет\"\n    names = []\n    for tp in var.__constraints__:\n        names.append(tp.__name__)\n    constraints = \",\".join(names) if names else \"нет\"\n    print(f\"{name}: граница={bound} ограничения={constraints}\")",
    "method": "Переменная типа — объект с атрибутами __name__, __bound__ (None, если границы нет) и __constraints__ (пустой кортеж, если ограничений нет). В новой записи [B: str] — граница, а [C: (int, bytes)] — ограничения; объекты лежат в __type_params__ функции.",
    "tests": [
      {
        "input": "T N S",
        "expected": "T: граница=нет ограничения=нет\nN: граница=нет ограничения=int,float\nS: граница=str ограничения=нет"
      },
      {
        "input": "A B C",
        "expected": "A: граница=нет ограничения=нет\nB: граница=str ограничения=нет\nC: граница=нет ограничения=int,bytes"
      },
      {
        "input": "C S",
        "expected": "C: граница=нет ограничения=int,bytes\nS: граница=str ограничения=нет"
      }
    ]
  },
  {
    "q": "Напишите обобщённый класс TypedList(Generic[T]) со списком items и методом add(item) -> bool: он узнаёт подставленный тип через get_args(self.__orig_class__)[0] и добавляет элемент, только если isinstance(item, этот тип) (для int значения bool не подходят). Создайте список типа из ввода: TypedList[int](), TypedList[str]() или TypedList[float](). Значения ввода разбирайте: целое → int, дробное → float, «True»/«False» → bool, иначе строка.\n\nВходные данные:\nПервая строка — имя типа: int, str или float. Вторая строка — от 1 до 10 слов через пробел.\n\nВыходные данные:\nТри строки: repr псевдонима класса (repr(lst.__orig_class__)), «Принято: ...» — список items (как печатает список Python), «Отклонено: K».",
    "lang": "python",
    "solution": "from typing import Generic, TypeVar, get_args\n\nT = TypeVar(\"T\")\n\n\nclass TypedList(Generic[T]):\n    def __init__(self) -> None:\n        self.items: list[T] = []\n\n    def add(self, item) -> bool:\n        item_type = get_args(self.__orig_class__)[0]\n        if item_type is int and isinstance(item, bool):\n            return False\n        if not isinstance(item, item_type):\n            return False\n        self.items.append(item)\n        return True\n\n\ndef parse(text: str):\n    if text in (\"True\", \"False\"):\n        return text == \"True\"\n    try:\n        return int(text)\n    except ValueError:\n        pass\n    try:\n        return float(text)\n    except ValueError:\n        return text\n\n\nTYPES = {\"int\": int, \"str\": str, \"float\": float}\nlst = TypedList[TYPES[input()]]()\nrejected = 0\nfor word in input().split():\n    if not lst.add(parse(word)):\n        rejected += 1\nprint(repr(lst.__orig_class__))\nprint(\"Принято:\", lst.items)\nprint(\"Отклонено:\", rejected)",
    "method": "При создании через TypedList[int]() Python записывает псевдоним TypedList[int] в атрибут объекта __orig_class__, и get_args достаёт из него int. Атрибут появляется только после __init__, поэтому читаем его в add. Подставить тип можно и вычисленным значением: TypedList[TYPES[name]].",
    "tests": [
      {
        "input": "int\n5 x 2.5 True -3",
        "expected": "__main__.TypedList[int]\nПринято: [5, -3]\nОтклонено: 3"
      },
      {
        "input": "str\nhello 1 world 2.0",
        "expected": "__main__.TypedList[str]\nПринято: ['hello', 'world']\nОтклонено: 2"
      },
      {
        "input": "float\n1.5 2 abc 0.25",
        "expected": "__main__.TypedList[float]\nПринято: [1.5, 0.25]\nОтклонено: 2"
      }
    ]
  },
  {
    "q": "Напишите обобщённый класс Registry(Generic[K, V]) — словарь с проверкой типов: метод put(key, value) -> bool добавляет пару, только если ключ и значение подходят под конкретные типы. Типы берутся не из объекта, а из базового класса подкласса: class Ages(Registry[str, int]) и class Prices(Registry[str, float]); в Registry получите их через get_args(type(self).__orig_bases__[0]). Значение во вводе преобразуйте: целое → int, дробное → float, иначе строка.\n\nВходные данные:\nПервая строка — имя реестра: Ages или Prices. Вторая строка — целое число n (от 1 до 8). Далее n строк «ключ значение».\n\nВыходные данные:\nПервая строка — «Типы: K, V» (имена классов из get_args). Затем «Добавлено: N», «Отклонено: M» и сам словарь реестра (атрибут data) через print.",
    "lang": "python",
    "solution": "from typing import Generic, TypeVar, get_args\n\nK = TypeVar(\"K\")\nV = TypeVar(\"V\")\n\n\nclass Registry(Generic[K, V]):\n    def __init__(self) -> None:\n        self.data: dict[K, V] = {}\n        self.key_type, self.value_type = get_args(type(self).__orig_bases__[0])\n\n    def put(self, key, value) -> bool:\n        if isinstance(key, self.key_type) and isinstance(value, self.value_type):\n            self.data[key] = value\n            return True\n        return False\n\n\nclass Ages(Registry[str, int]):\n    pass\n\n\nclass Prices(Registry[str, float]):\n    pass\n\n\ndef parse(text: str):\n    try:\n        return int(text)\n    except ValueError:\n        pass\n    try:\n        return float(text)\n    except ValueError:\n        return text\n\n\nreg = {\"Ages\": Ages, \"Prices\": Prices}[input()]()\nprint(f\"Типы: {reg.key_type.__name__}, {reg.value_type.__name__}\")\nadded = 0\nrejected = 0\nfor _ in range(int(input())):\n    key, text = input().split()\n    if reg.put(key, parse(text)):\n        added += 1\n    else:\n        rejected += 1\nprint(\"Добавлено:\", added)\nprint(\"Отклонено:\", rejected)\nprint(reg.data)",
    "method": "Когда подкласс наследует Registry[str, int], Python сохраняет этот псевдоним в __orig_bases__ подкласса, и get_args возвращает (str, int). В отличие от __orig_class__, он доступен уже в __init__, потому что принадлежит классу. Для Prices целое 10 не подходит: isinstance(10, float) — False.",
    "tests": [
      {
        "input": "Ages\n3\nОля 30\nБорис 41.5\nИра x",
        "expected": "Типы: str, int\nДобавлено: 1\nОтклонено: 2\n{'Оля': 30}"
      },
      {
        "input": "Prices\n3\nхлеб 45.5\nмолоко 80\nсыр 300.0",
        "expected": "Типы: str, float\nДобавлено: 2\nОтклонено: 1\n{'хлеб': 45.5, 'сыр': 300.0}"
      },
      {
        "input": "Ages\n2\nА 1\nБ 2",
        "expected": "Типы: str, int\nДобавлено: 2\nОтклонено: 0\n{'А': 1, 'Б': 2}"
      }
    ]
  },
  {
    "q": "Соберите всё вместе. Протокол @runtime_checkable class HasId(Protocol) требует атрибут id: int. Класс Repo[T: HasId] (новая запись) хранит объекты в словаре по id; метод add(item: T) -> str возвращает «добавлен ID», «заменён ID» или «нет id», если объект не подходит под протокол; метод get(item_id: int) -> T | None. Записи — объекты класса Item (атрибуты id и name) или Draft (только name, без id).\n\nВходные данные:\nПервая строка — целое число n (от 1 до 10). Далее n команд: «add ID ИМЯ» (объект Item), «draft ИМЯ» (объект Draft, тоже добавляется через add) или «get ID».\n\nВыходные данные:\nДля каждой команды одна строка: для add/draft — результат метода add; для get — имя найденного объекта или «не найден». Затем две строки: «Всего: N» (число объектов в хранилище) и «Граница T: HasId» — имя класса-границы, прочитанное из Repo.__type_params__[0].__bound__.",
    "lang": "python",
    "solution": "from typing import Protocol, runtime_checkable\n\n\n@runtime_checkable\nclass HasId(Protocol):\n    id: int\n\n\nclass Repo[T: HasId]:\n    def __init__(self) -> None:\n        self.data: dict[int, T] = {}\n\n    def add(self, item: T) -> str:\n        if not isinstance(item, HasId):\n            return \"нет id\"\n        result = \"заменён\" if item.id in self.data else \"добавлен\"\n        self.data[item.id] = item\n        return f\"{result} {item.id}\"\n\n    def get(self, item_id: int) -> T | None:\n        return self.data.get(item_id)\n\n\nclass Item:\n    def __init__(self, id: int, name: str) -> None:\n        self.id = id\n        self.name = name\n\n\nclass Draft:\n    def __init__(self, name: str) -> None:\n        self.name = name\n\n\nrepo = Repo[Item]()\nfor _ in range(int(input())):\n    cmd, *args = input().split()\n    if cmd == \"add\":\n        print(repo.add(Item(int(args[0]), args[1])))\n    elif cmd == \"draft\":\n        print(repo.add(Draft(args[0])))\n    else:\n        found = repo.get(int(args[0]))\n        print(found.name if found is not None else \"не найден\")\nprint(\"Всего:\", len(repo.data))\nprint(\"Граница T:\", Repo.__type_params__[0].__bound__.__name__)",
    "method": "Протокол HasId описывает требование «есть атрибут id», граница T: HasId сохраняет точный тип (get вернёт Item), а @runtime_checkable позволяет отсеять Draft через isinstance. Граница параметра доступна во время выполнения через __type_params__ класса.",
    "tests": [
      {
        "input": "4\nadd 1 Дюна\ndraft Черновик\nget 1\nget 2",
        "expected": "добавлен 1\nнет id\nДюна\nне найден\nВсего: 1\nГраница T: HasId"
      },
      {
        "input": "5\nadd 3 A\nadd 3 B\nget 3\ndraft X\nadd 7 C",
        "expected": "добавлен 3\nзаменён 3\nB\nнет id\nдобавлен 7\nВсего: 2\nГраница T: HasId"
      },
      {
        "input": "1\nget 5",
        "expected": "не найден\nВсего: 0\nГраница T: HasId"
      }
    ]
  }
],
    quiz: [
  {
    "q": "Что выведет код?\nclass Movie(TypedDict):\n    title: str\nm = Movie(title=\"Дюна\")\nprint(type(m).__name__)",
    "o": [
      "Movie",
      "dict",
      "TypedDict",
      "object"
    ],
    "a": 1,
    "e": "TypedDict описывает форму обычного словаря; вызов Movie(...) создаёт простой dict."
  },
  {
    "q": "Как сделать один ключ TypedDict необязательным, оставив остальные обязательными?",
    "o": [
      "Написать key: Optional[str]",
      "Написать key: str = None",
      "Написать key: NotRequired[str]",
      "Передать total=False"
    ],
    "a": 2,
    "e": "NotRequired[...] делает необязательным отдельный ключ. total=False — все ключи класса, а Optional говорит о значении None, а не об отсутствии ключа."
  },
  {
    "q": "Чем Protocol отличается от абстрактного класса (ABC)?",
    "o": [
      "Protocol работает быстрее",
      "Protocol нельзя использовать в аннотациях",
      "Ничем",
      "Классу не нужно наследовать протокол: достаточно иметь нужные методы"
    ],
    "a": 3,
    "e": "Protocol — структурная типизация (важно, что объект умеет), ABC — номинальная (важно, от кого он унаследован)."
  },
  {
    "q": "Что выведет isinstance(obj, Closable), если протокол Closable (с @runtime_checkable) требует close(self) -> None, а у obj есть метод close(self, code)?",
    "o": [
      "False — сигнатура другая",
      "TypeError",
      "True — проверяется только наличие имени",
      "None"
    ],
    "a": 2,
    "e": "isinstance с протоколом проверяет только наличие методов и атрибутов с нужными именами; сигнатуры проверяет анализатор."
  },
  {
    "q": "Что произойдёт при isinstance(x, P), если P — протокол без @runtime_checkable?",
    "o": [
      "Всегда False",
      "TypeError",
      "Проверка по наличию методов",
      "Проверка по наследованию"
    ],
    "a": 1,
    "e": "Без декоратора @runtime_checkable протокол существует только для анализатора, и isinstance с ним выбрасывает TypeError."
  },
  {
    "q": "Что выведет print(TypeVar(\"T\", bound=str).__constraints__)?",
    "o": [
      "(<class 'str'>,)",
      "None",
      "()",
      "<class 'str'>"
    ],
    "a": 2,
    "e": "bound записывается в __bound__, а __constraints__ остаётся пустым кортежем. Ограничения — это перечисление типов: TypeVar(\"T\", int, str)."
  },
  {
    "q": "Чем TypeVar(\"N\", int, float) отличается от TypeVar(\"N\", bound=int | float)?",
    "o": [
      "Первый — ровно int или ровно float (без смешивания), второй — любой подтип int | float",
      "Ничем",
      "Первый работает только в Python 3.12",
      "Второй запрещает float"
    ],
    "a": 0,
    "e": "Ограничения (constraints) требуют, чтобы N был одним из перечисленных типов, поэтому результат будет точно int или float. bound задаёт верхнюю границу."
  },
  {
    "q": "Где во время выполнения узнать, с каким типом создан объект b = Box[int](5)?",
    "o": [
      "type(b)",
      "b.__orig_class__",
      "Box.__parameters__",
      "Нигде, информация теряется"
    ],
    "a": 1,
    "e": "Python сохраняет псевдоним Box[int] в атрибуте объекта __orig_class__ (после __init__). type(b) — просто Box."
  },
  {
    "q": "Что выведет код?\nclass Stack[T]:\n    pass\nprint(Stack.__mro__[1])",
    "o": [
      "<class 'object'>",
      "T",
      "<class 'typing.TypeVar'>",
      "<class 'typing.Generic'>"
    ],
    "a": 3,
    "e": "Новая запись class Stack[T] автоматически добавляет typing.Generic в базовые классы."
  },
  {
    "q": "Какая запись в новом синтаксисе соответствует T = TypeVar(\"T\", bound=Sized)?",
    "o": [
      "def f[T: Sized](x: T)",
      "def f[T](x: Sized)",
      "def f[T = Sized](x: T)",
      "def f[T: (Sized,)](x: T)"
    ],
    "a": 0,
    "e": "Граница пишется через двоеточие: [T: Sized]. Кортеж [T: (A, B)] задаёт ограничения, а не границу."
  }
]
  }
]);
