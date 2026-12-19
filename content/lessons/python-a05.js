// Продвинутый Python — блоки 3–4: send(), throw() и close() у генераторов; list, set и dict comprehension.
addLessons("python-pro", [
  {
    "id": "pya-3-3",
    "body": "## Генератор умеет не только отдавать, но и принимать\nВ прошлом уроке вы научились писать генераторы: функция с `yield` возвращает объект-генератор, а цикл `for` или функция `next()` по одному вытаскивают из него значения. Поток данных при этом шёл **в одну сторону** — из генератора наружу. Вызывающий код мог только сказать «дай следующее».\n\nНо у объекта-генератора есть ещё три метода, которые превращают его в двусторонний канал:\n\n- `send(value)` — возобновить генератор и **передать ему значение**;\n- `throw(exception)` — возобновить генератор, **возбудив в нём исключение** в точке, где он остановился;\n- `close()` — **остановить** генератор, дав ему возможность корректно завершиться (выполнить `finally`).\n\nС этими методами генератор становится маленьким «процессом» со своим состоянием, которому можно посылать данные и команды. Такие генераторы исторически называли **корутинами на основе генераторов** (generator-based coroutines). Именно из этой идеи выросли современные `async`/`await`, которые вы изучите в блоке про асинхронность, — поэтому понимание `send()` поможет и там.\n\nНапомним, как выглядит обычный генератор:\n\n```python\ndef countdown(n):\n    while n > 0:\n        yield n\n        n -= 1\n\ng = countdown(3)\nprint(next(g))   # 3\nprint(next(g))   # 2\nprint(list(g))   # [1]\n```\n\n## Передача значений генераторам\n### yield — это ещё и выражение\nДо сих пор мы писали `yield` как отдельную команду: `yield n`. Но `yield` — это **выражение**, у которого есть результат. Его можно присвоить переменной:\n\n```python\nreceived = yield value\n```\n\nЭта строка выполняется в два этапа, и между ними генератор «спит»:\n\n1. генератор отдаёт `value` наружу и **приостанавливается**;\n2. когда его возобновят, выражение `yield value` получает результат — то значение, которое передали снаружи, — и оно попадает в `received`.\n\nЕсли генератор возобновили обычным `next()`, результат выражения `yield` равен `None`. Если возобновили через `send(x)`, результат равен `x`.\n\n```python\ndef listener():\n    while True:\n        message = yield\n        print(\"Получено:\", message)\n\ng = listener()\nnext(g)              # запускаем генератор до первого yield\ng.send(\"привет\")     # Получено: привет\ng.send(42)           # Получено: 42\nnext(g)              # Получено: None\n```\n\nЗдесь `yield` написан без значения — генератор ничего не отдаёт наружу (точнее, отдаёт `None`), он только принимает.\n\n### Почему нужен «первый next()»\nТолько что созданный генератор ещё **не начал выполняться**: его код не дошёл ни до одного `yield`. Передать значение «в yield» пока некуда. Поэтому первый шаг всегда делают через `next(g)` (или эквивалентный `g.send(None)`) — это называют **запуском** или **заправкой** (priming) генератора. Генератор выполняется до первого `yield` и останавливается там, готовый принимать значения.\n\nЕсли забыть про запуск и сразу послать значение, будет ошибка:\n\n```python\ndef listener():\n    while True:\n        message = yield\n        print(\"Получено:\", message)\n\ng = listener()\ntry:\n    g.send(\"привет\")\nexcept TypeError:\n    print(\"Нельзя посылать значение в только что созданный генератор\")\n# Нельзя посылать значение в только что созданный генератор\ng.send(None)          # так можно: это то же самое, что next(g)\ng.send(\"привет\")      # Получено: привет\n```\n\n### Состояния генератора\nУ генератора есть четыре состояния. Узнать текущее можно функцией `getgeneratorstate()` из стандартного модуля `inspect` (модуль для «осмотра» объектов во время работы программы; подключается командой `import inspect`):\n\n- `GEN_CREATED` — создан, но ещё не запускался;\n- `GEN_RUNNING` — выполняется прямо сейчас (это видно только изнутри самого генератора);\n- `GEN_SUSPENDED` — остановлен на `yield` и ждёт `next()`/`send()`;\n- `GEN_CLOSED` — завершён: дошёл до конца, сделал `return`, был закрыт или упал с исключением.\n\n```python\nimport inspect\n\ndef gen():\n    x = yield 1\n    print(\"x =\", x)\n\ng = gen()\nprint(inspect.getgeneratorstate(g))   # GEN_CREATED\nnext(g)\nprint(inspect.getgeneratorstate(g))   # GEN_SUSPENDED\ntry:\n    g.send(\"A\")                       # x = A\nexcept StopIteration:\n    pass\nprint(inspect.getgeneratorstate(g))   # GEN_CLOSED\n```\n\n`send()` можно вызывать только в состоянии `GEN_SUSPENDED` (или `GEN_CREATED` с аргументом `None`).\n\n## Метод send()\n### Как работает send()\nВызов `g.send(value)` делает три вещи:\n\n1. возобновляет генератор с того `yield`, на котором он остановился;\n2. делает `value` результатом этого выражения `yield`;\n3. выполняет код генератора до **следующего** `yield` и возвращает значение, которое тот отдал.\n\nТо есть `send()` — это «`next()` с посылкой». Отсюда важное равенство: `next(g)` — это то же самое, что `g.send(None)`.\n\nЕсли после возобновления генератор не встретил больше ни одного `yield` (дошёл до конца функции или до `return`), `send()`, как и `next()`, возбуждает `StopIteration`.\n\n### Пример: скользящее среднее\nКлассический пример — генератор, который принимает числа по одному и каждый раз отдаёт среднее всех полученных чисел. Состояние (сумма и количество) хранится в локальных переменных генератора и живёт между вызовами:\n\n```python\ndef averager():\n    total = 0\n    count = 0\n    average = None\n    while True:\n        number = yield average\n        total += number\n        count += 1\n        average = total / count\n\navg = averager()\nnext(avg)               # запуск: генератор отдаёт None и ждёт число\nprint(avg.send(10))     # 10.0\nprint(avg.send(20))     # 15.0\nprint(avg.send(60))     # 30.0\n```\n\nПроследим порядок действий. Запуск `next(avg)` доходит до `yield average` и отдаёт `None`. Затем `avg.send(10)`: `number` становится 10, сумма и счётчик обновляются, цикл возвращается к `yield average` и отдаёт `10.0` — это и есть результат `send(10)`. И так далее.\n\nСравните с вариантом через класс: пришлось бы писать класс с `__init__`, двумя атрибутами и методом `add()`. Генератор хранит состояние сам — в своих локальных переменных.\n\n### Пример: счётчик, которому можно поменять шаг\nЗначение, пришедшее через `send()`, может быть командой, которая меняет поведение генератора:\n\n```python\ndef counter(start=0):\n    value = start\n    step = 1\n    while True:\n        new_step = yield value\n        if new_step is not None:    # пришло через send() — меняем шаг\n            step = new_step\n        value += step\n\nc = counter()\nprint(next(c))      # 0\nprint(next(c))      # 1\nprint(c.send(10))   # 11 — шаг стал 10\nprint(next(c))      # 21\n```\n\nПроверка `is not None` нужна, потому что при обычном `next()` выражение `yield` даёт `None`.\n\n### Декоратор для автоматического запуска\nЗабыть про первый `next()` очень легко. Поэтому часто пишут декоратор, который создаёт генератор и сразу запускает его. Декораторы вы уже умеете писать:\n\n```python\nimport functools\n\ndef coroutine(func):\n    @functools.wraps(func)\n    def wrapper(*args, **kwargs):\n        gen = func(*args, **kwargs)\n        next(gen)          # запуск до первого yield\n        return gen\n    return wrapper\n\n@coroutine\ndef printer(prefix):\n    while True:\n        text = yield\n        print(prefix + text)\n\np = printer(\">> \")\np.send(\"один\")     # >> один\np.send(\"два\")      # >> два\n```\n\n### Как получить итоговый результат: return и StopIteration\nГенератор может закончиться командой `return значение`. Тогда `send()` (или `next()`) возбуждает `StopIteration`, а возвращённое значение лежит в атрибуте `value` этого исключения:\n\n```python\ndef summer():\n    total = 0\n    while True:\n        x = yield\n        if x is None:          # сигнал «данных больше нет»\n            return total\n        total += x\n\ns = summer()\nnext(s)\nfor n in [3, 4, 5]:\n    s.send(n)\ntry:\n    s.send(None)\nexcept StopIteration as e:\n    print(\"Сумма:\", e.value)   # Сумма: 12\n```\n\nЧуть ниже вы увидите, что `yield from` умеет забирать это значение автоматически.\n\n### Типичные ошибки с send()\n- Послать значение в незапущенный генератор — `TypeError`. Сначала `next(g)`.\n- Забыть, что `send()` **возвращает** следующее значение, и потерять его. Если генератор что-то отдаёт, результат `send()` надо использовать.\n- Путать порядок: значение из `send(x)` попадает в **тот** `yield`, на котором генератор стоит сейчас, а не в следующий.\n- Не обработать `None` от обычного `next()`, если генератор используют и в цикле `for`, и через `send()`.\n\n## Метод throw()\n### Исключение внутри генератора\n`g.throw(exc)` возобновляет генератор, но вместо того, чтобы вернуть значение из `yield`, **возбуждает исключение прямо в этой точке** — как будто строка с `yield` сама выбросила ошибку. Дальше всё по обычным правилам исключений:\n\n- если генератор перехватил исключение (`try`/`except` вокруг `yield`) и дошёл до следующего `yield`, то `throw()` **возвращает** это следующее значение — генератор продолжает работать;\n- если не перехватил — исключение «вылетает» из генератора наружу, в код, который вызвал `throw()`, а генератор становится закрытым.\n\nПередавать можно класс исключения или готовый объект: `g.throw(ValueError)` или `g.throw(ValueError(\"плохие данные\"))`. Старая форма с тремя аргументами (`throw(тип, значение, traceback)`) устарела — не используйте её.\n\n### Генератор обрабатывает исключение и продолжает\nУдобный приём — своё исключение-«команда». Например, счётчик, который сбрасывается по сигналу:\n\n```python\nclass Reset(Exception):\n    pass\n\ndef ticker():\n    n = 0\n    while True:\n        try:\n            yield n\n            n += 1\n        except Reset:\n            n = 0\n\nt = ticker()\nprint(next(t))          # 0\nprint(next(t))          # 1\nprint(next(t))          # 2\nprint(t.throw(Reset))   # 0 — исключение перехвачено, счётчик сброшен\nprint(next(t))          # 1\n```\n\nКогда вызвали `t.throw(Reset)`, генератор стоял на `yield n`. Исключение возникло в этой строке, сработал `except Reset`, переменная `n` обнулилась, цикл дошёл до `yield n` и отдал `0` — это и стало результатом `throw()`.\n\n### Исключение не перехвачено\n```python\ndef numbers():\n    yield 1\n    yield 2\n\ng = numbers()\nprint(next(g))                     # 1\ntry:\n    g.throw(ValueError(\"стоп\"))\nexcept ValueError as e:\n    print(\"Наружу вылетело:\", e)   # Наружу вылетело: стоп\nprint(list(g))                     # [] — генератор закрыт\n```\n\n### Генератор, который перехватил исключение и завершился\nЕсли после обработки исключения генератор не дошёл до нового `yield`, а закончился, `throw()` возбуждает `StopIteration` — как и `next()`:\n\n```python\ndef once():\n    try:\n        yield \"работаю\"\n    except KeyError:\n        print(\"Ошибка обработана\")\n\ng = once()\nprint(next(g))          # работаю\ntry:\n    g.throw(KeyError)   # Ошибка обработана\nexcept StopIteration:\n    print(\"Генератор завершился\")   # Генератор завершился\n```\n\n### Зачем нужен throw()\n- Сообщить генератору об ошибке, которая случилась **снаружи** (например, данные не удалось прочитать), чтобы он мог отреагировать по-своему: пропустить, сбросить состояние, записать в журнал.\n- Посылать «команды», которые плохо выражаются обычным значением: сброс, отмена, переключение режима.\n- `yield from` пробрасывает `throw()` во вложенный генератор — так устроена отмена задач в асинхронном коде.\n\n> Если генератор перехватывает исключение от throw(), он должен дойти до следующего yield — тогда throw() вернёт его значение.\n\n## Метод close()\n### Остановка генератора\n`g.close()` говорит генератору: «ты больше не нужен». Технически это делается так: в точке `yield` возбуждается специальное исключение **`GeneratorExit`**. Обычно генератор его не перехватывает — оно прерывает выполнение, срабатывают все блоки `finally`, и генератор переходит в состояние `GEN_CLOSED`. Сам вызов `close()` при этом ошибки не даёт.\n\n```python\ndef reader():\n    print(\"Открываю ресурс\")\n    try:\n        n = 0\n        while True:\n            yield n\n            n += 1\n    finally:\n        print(\"Ресурс освобождён\")\n\nr = reader()\nprint(next(r))   # Открываю ресурс\n                 # 0\nprint(next(r))   # 1\nr.close()        # Ресурс освобождён\nprint(list(r))   # [] — после close() генератор пуст\n```\n\nПосле `close()` любой `next()` сразу даёт `StopIteration`, а повторный `close()` ничего не делает. Закрыть генератор, который ещё не запускался или уже закончился, тоже можно — это безопасно.\n\n### finally и очистка ресурсов\nГлавная польза `close()` — гарантированная очистка. Если генератор держит открытый файл, соединение или просто должен подвести итог, всё это пишут в `finally` (или используют `with` внутри генератора). Тогда, даже если внешний код взял только часть значений и бросил генератор, после `close()` ресурс будет освобождён.\n\n```python\ndef lines_with_report(words):\n    given = 0\n    try:\n        for w in words:\n            yield w\n            given += 1\n    finally:\n        print(f\"Выдано слов: {given}\")\n\ng = lines_with_report([\"a\", \"b\", \"c\", \"d\"])\nprint(next(g))   # a\nprint(next(g))   # b\ng.close()        # Выдано слов: 1\n```\n\nПочему 1, а не 2? Второе слово было отдано, но генератор остановился на `yield w` до строки `given += 1`. При `close()` исключение `GeneratorExit` возникло прямо в `yield`, и увеличение счётчика не выполнилось. Такие детали важны: всё, что стоит после `yield`, при закрытии не выполняется.\n\nГенераторы закрываются и автоматически: когда на объект-генератор больше нет ссылок и сборщик мусора удаляет его, Python сам вызывает `close()`. Но момент удаления не всегда предсказуем, поэтому для важной очистки лучше закрывать явно.\n\n### Перехват GeneratorExit\nПерехватить `GeneratorExit` можно, например чтобы напечатать итог. Но есть строгое правило: после этого генератор **обязан завершиться** — сделать `return` или дойти до конца. Если он попытается снова выполнить `yield`, `close()` возбудит `RuntimeError`.\n\n```python\ndef bad():\n    try:\n        yield 1\n    except GeneratorExit:\n        print(\"Не хочу закрываться!\")\n        yield 2                             # ошибка: снова отдаём значение\n\ng = bad()\nnext(g)\ntry:\n    g.close()\nexcept RuntimeError:\n    print(\"RuntimeError: генератор проигнорировал GeneratorExit\")\n# Не хочу закрываться!\n# RuntimeError: генератор проигнорировал GeneratorExit\n```\n\nПравильный вариант — перехватить, подвести итог и выйти:\n\n```python\ndef collector():\n    items = []\n    try:\n        while True:\n            items.append((yield))\n    except GeneratorExit:\n        print(\"Собрано:\", items)\n\nc = collector()\nnext(c)\nc.send(\"x\")\nc.send(\"y\")\nc.close()      # Собрано: ['x', 'y']\n```\n\nОбратите внимание на запись `items.append((yield))`: когда `yield` стоит внутри другого выражения (в аргументе функции, справа от операции), его заключают в скобки.\n\n`GeneratorExit` унаследован не от `Exception`, а от `BaseException`. Поэтому `except Exception:` его **не** ловит — и это хорошо: обычная обработка ошибок внутри генератора не мешает его закрытию. А вот «голый» `except:` поймает и его, так что такой `except` внутри генератора — плохая идея.\n\n## yield from пробрасывает send(), throw() и close()\n`yield from подгенератор` делает больше, чем просто перебирает подгенератор. Пока внешний генератор делегирует работу внутреннему:\n\n- значения из `send()` идут **напрямую во внутренний** генератор;\n- исключения из `throw()` возбуждаются **во внутреннем** генераторе;\n- `close()` закрывает **и внутренний** генератор;\n- когда внутренний генератор делает `return значение`, это значение становится **результатом выражения** `yield from`.\n\nБлагодаря этому можно разбивать сложную корутину на части. Пример — подсчёт среднего по группам:\n\n```python\ndef average_of_group():\n    total = 0\n    count = 0\n    while True:\n        x = yield\n        if x is None:\n            break\n        total += x\n        count += 1\n    return total / count\n\ndef grouper(results, name):\n    while True:\n        results[name] = yield from average_of_group()\n\nresults = {}\nfor name, values in [(\"A\", [1, 2, 3]), (\"B\", [10, 20])]:\n    g = grouper(results, name)\n    next(g)                 # запуск: управление сразу уходит в average_of_group\n    for v in values:\n        g.send(v)           # значения проходят «сквозь» grouper\n    g.send(None)            # внутренний генератор завершается, результат сохраняется\nprint(results)              # {'A': 2.0, 'B': 15.0}\n```\n\nВнешний `grouper` ничего не знает о том, как считается среднее: он лишь получает готовый результат из `yield from`. Если бы вместо `yield from` мы написали цикл `for x in average_of_group(): yield x`, значения из `send()` до внутреннего генератора не дошли бы — `for` вызывает только `next()`.\n\n## Практика: конвейер из корутин\nИз корутин удобно строить **конвейер обработки** («push»-стиль): источник проталкивает данные через цепочку фильтров к приёмнику. Каждый этап — генератор, который получает значения через `send()` и передаёт дальше через `send()` следующему.\n\n```python\ndef coroutine(func):\n    def wrapper(*args, **kwargs):\n        gen = func(*args, **kwargs)\n        next(gen)\n        return gen\n    return wrapper\n\n@coroutine\ndef only_positive(target):\n    try:\n        while True:\n            x = yield\n            if x > 0:\n                target.send(x)\n    finally:\n        target.close()          # закрываемся — закрываем и следующий этап\n\n@coroutine\ndef doubler(target):\n    try:\n        while True:\n            x = yield\n            target.send(x * 2)\n    finally:\n        target.close()\n\n@coroutine\ndef sink():\n    got = []\n    try:\n        while True:\n            got.append((yield))\n    except GeneratorExit:\n        print(\"Итог:\", got)\n\npipe = only_positive(doubler(sink()))\nfor x in [3, -1, 5, 0, 2]:\n    pipe.send(x)\npipe.close()    # Итог: [6, 10, 4]\n```\n\nОбратите внимание, как `close()` в `finally` передаёт закрытие по цепочке до приёмника, а тот печатает итог. Сравните с генераторами из прошлого урока: там данные «вытягивались» («pull»-стиль, `for` просит следующее значение), здесь — «проталкиваются».\n\n## Типичные ошибки\n- **Не запустили генератор** перед `send(значение)` — `TypeError`. Используйте `next(g)` или декоратор-«запускатель».\n- **Перехватили GeneratorExit и снова сделали yield** — `close()` даст `RuntimeError`.\n- **Написали голый `except:` вокруг `yield`** — он поймает и `GeneratorExit`, и любые исключения из `throw()`, и генератор не сможет нормально закрыться.\n- **Делегировали через `for ... yield`**, а не через `yield from` — `send()` и `throw()` не дойдут до вложенного генератора.\n- **Потеряли возвращаемое значение**: результат `return` генератора лежит в `StopIteration.value`, его надо достать в `except` (или через `yield from`).\n- **Рассчитывают на код после `yield` при закрытии** — при `close()` и необработанном `throw()` он не выполняется; итоги и очистку пишите в `finally`.\n\n## Практические советы\n- `send()` хорош для небольших «машин состояний» и накопителей: скользящее среднее, разбор потока команд, конвейеры. Если логика сложная, класс с методами часто читается лучше.\n- Делайте генераторы-корутины «самоописываемыми»: одно назначение, понятное имя, документирующая строка о том, что посылать и что приходит в ответ.\n- Всю очистку пишите в `finally` — она сработает и при `close()`, и при исключении, и при нормальном завершении.\n- Для отладки пользуйтесь `inspect.getgeneratorstate(g)`.\n- Помните, что `next(g)` — это `g.send(None)`; генератор, который принимает значения, должен уметь получить `None`.\n",
    "tasks": [
      {
        "q": "Напишите генератор averager(), который принимает числа через send() и каждый раз отдаёт среднее всех полученных чисел. Запустите его через next() и пошлите ему по очереди все числа из ввода, печатая каждое возвращённое среднее.\n\nВходные данные:\nОдна строка — целые числа через пробел (от 1 до 20 чисел, каждое от -1000 до 1000).\n\nВыходные данные:\nДля каждого числа выведите на отдельной строке текущее среднее с двумя знаками после запятой.",
        "lang": "python",
        "starter": "def averager():\n    total = 0\n    count = 0\n    average = None\n    while True:\n        # получите число через yield и пересчитайте среднее\n        pass\n\n\nnums = input().split()\n",
        "solution": "def averager():\n    total = 0\n    count = 0\n    average = None\n    while True:\n        number = yield average\n        total += number\n        count += 1\n        average = total / count\n\n\navg = averager()\nnext(avg)\nfor s in input().split():\n    print(f\"{avg.send(int(s)):.2f}\")",
        "method": "Строка «number = yield average» отдаёт наружу текущее среднее и ждёт следующее число. Первый next() доводит генератор до этого yield (отдаёт None — его мы не печатаем). Каждый send(x) кладёт x в number, пересчитывает сумму и счётчик и возвращает новое среднее со следующего витка цикла.",
        "tests": [
          {
            "input": "10 20 60",
            "expected": "10.00\n15.00\n30.00"
          },
          {
            "input": "5",
            "expected": "5.00"
          },
          {
            "input": "-3 4 1 7 0",
            "expected": "-3.00\n0.50\n0.67\n2.25\n1.80"
          }
        ]
      },
      {
        "q": "Напишите генератор max_tracker(), который принимает числа через send() и каждый раз отдаёт наибольшее из полученных до сих пор чисел. Пошлите ему все числа из ввода и выведите полученные максимумы.\n\nВходные данные:\nОдна строка — целые числа через пробел (от 1 до 30 чисел, каждое от -10^6 до 10^6).\n\nВыходные данные:\nОдна строка — максимумы после каждого числа, через пробел.",
        "lang": "python",
        "starter": "def max_tracker():\n    best = None\n    while True:\n        x = yield best\n        # обновите best\n\n",
        "solution": "def max_tracker():\n    best = None\n    while True:\n        x = yield best\n        if best is None or x > best:\n            best = x\n\n\nt = max_tracker()\nnext(t)\nresult = []\nfor s in input().split():\n    result.append(str(t.send(int(s))))\nprint(\" \".join(result))",
        "method": "До первого числа максимума нет, поэтому best начинается с None, и первое число всегда становится максимумом. Каждый send() возвращает обновлённое значение best, которое мы собираем в список строк и печатаем через join.",
        "tests": [
          {
            "input": "3 1 4 1 5 9 2 6",
            "expected": "3 3 4 4 5 9 9 9"
          },
          {
            "input": "-5 -7 -2",
            "expected": "-5 -5 -2"
          },
          {
            "input": "42",
            "expected": "42"
          }
        ]
      },
      {
        "q": "Напишите генератор counter(start), который отдаёт числа start, start+шаг, start+2·шаг и т. д. Сначала шаг равен 1. Если через send() пришло число, оно становится новым шагом (и сразу используется для следующего значения). Обработайте команды из ввода: команда «next» вызывает next(), команда «step k» вызывает send(k). После каждой команды выведите полученное значение.\n\nВходные данные:\nВ первой строке — целое число start. Во второй — целое число n (от 1 до 30) — количество команд. Далее n строк, каждая — «next» или «step k», где k — целое число от -100 до 100.\n\nВыходные данные:\nСначала выведите start (результат запуска генератора), затем n строк — значения после каждой команды.",
        "lang": "python",
        "starter": "",
        "solution": "def counter(start):\n    value = start\n    step = 1\n    while True:\n        new_step = yield value\n        if new_step is not None:\n            step = new_step\n        value += step\n\n\nc = counter(int(input()))\nprint(next(c))\nn = int(input())\nfor _ in range(n):\n    parts = input().split()\n    if parts[0] == \"next\":\n        print(next(c))\n    else:\n        print(c.send(int(parts[1])))",
        "method": "next() даёт результат yield, равный None, — шаг не меняется. send(k) даёт результат k — шаг меняется перед вычислением следующего значения. Проверка «is not None» обязательна: шаг 0 — тоже допустимое число, и «if new_step:» его бы пропустила.",
        "tests": [
          {
            "input": "0\n4\nnext\nnext\nstep 10\nnext",
            "expected": "0\n1\n2\n12\n22"
          },
          {
            "input": "100\n3\nstep -5\nnext\nstep 0",
            "expected": "100\n95\n90\n90"
          },
          {
            "input": "7\n1\nnext",
            "expected": "7\n8"
          }
        ]
      },
      {
        "q": "Создайте своё исключение Reset и генератор ticker(), который отдаёт 0, 1, 2, … . Если в генератор бросили Reset через throw(), он должен перехватить его и начать отсчёт заново с 0. Обработайте команды из ввода: «next» вызывает next(t), «reset» вызывает t.throw(Reset). Выведите значения, полученные после каждой команды.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 30). Далее n строк — команды «next» или «reset». Первая команда всегда «next».\n\nВыходные данные:\nОдна строка — полученные значения через пробел.",
        "lang": "python",
        "starter": "class Reset(Exception):\n    pass\n\n\ndef ticker():\n    n = 0\n    while True:\n        try:\n            yield n\n            n += 1\n        except Reset:\n            pass  # что нужно сделать здесь?\n",
        "solution": "class Reset(Exception):\n    pass\n\n\ndef ticker():\n    n = 0\n    while True:\n        try:\n            yield n\n            n += 1\n        except Reset:\n            n = 0\n\n\nt = ticker()\nout = []\nfor _ in range(int(input())):\n    cmd = input()\n    if cmd == \"next\":\n        out.append(next(t))\n    else:\n        out.append(t.throw(Reset))\nprint(\" \".join(str(x) for x in out))",
        "method": "throw(Reset) возбуждает исключение в строке «yield n». Блок except Reset обнуляет счётчик, цикл возвращается к yield и отдаёт 0 — это значение и возвращает throw(). Важно, что «n += 1» стоит после yield внутри try: при сбросе оно не выполняется.",
        "tests": [
          {
            "input": "5\nnext\nnext\nnext\nreset\nnext",
            "expected": "0 1 2 0 1"
          },
          {
            "input": "3\nnext\nreset\nreset",
            "expected": "0 0 0"
          },
          {
            "input": "6\nnext\nnext\nnext\nnext\nreset\nnext",
            "expected": "0 1 2 3 0 1"
          }
        ]
      },
      {
        "q": "Напишите генератор give_words(words), который по одному отдаёт слова из списка, а в блоке finally печатает «Закрыто, выдано: k», где k — сколько слов успели запросить. Возьмите из генератора m слов через next(), напечатайте их, затем вызовите close().\n\nВходные данные:\nВ первой строке — слова через пробел (от 1 до 20 слов). Во второй — целое число m (от 1 до количества слов).\n\nВыходные данные:\nСначала m строк — полученные слова, затем строка «Закрыто, выдано: k».",
        "lang": "python",
        "starter": "",
        "solution": "def give_words(words):\n    given = 0\n    try:\n        for w in words:\n            given += 1\n            yield w\n    finally:\n        print(f\"Закрыто, выдано: {given}\")\n\n\nwords = input().split()\nm = int(input())\ng = give_words(words)\nfor _ in range(m):\n    print(next(g))\ng.close()",
        "method": "Счётчик увеличивается до yield, поэтому учитывает и последнее выданное слово (если поставить его после yield, при close() последнее увеличение не выполнится). close() возбуждает GeneratorExit в точке yield, срабатывает finally и печатает итог. Так как m не больше числа слов, генератор к моменту close() стоит на yield, и finally выполнится ровно один раз.",
        "tests": [
          {
            "input": "кот пёс мышь слон\n2",
            "expected": "кот\nпёс\nЗакрыто, выдано: 2"
          },
          {
            "input": "один\n1",
            "expected": "один\nЗакрыто, выдано: 1"
          },
          {
            "input": "a b c d e f\n6",
            "expected": "a\nb\nc\nd\ne\nf\nЗакрыто, выдано: 6"
          }
        ]
      },
      {
        "q": "Напишите генератор-кошелёк wallet(), который получает операции через send() в виде пар (команда, сумма) и отдаёт строку-ответ. Команда «+» пополняет баланс, команда «-» снимает деньги, если их хватает. Ответ: «Баланс: X» после успешной операции или «Недостаточно средств, баланс: X», если снять нельзя. Начальный баланс 0.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). Далее n строк вида «+ сумма» или «- сумма», сумма — целое число от 1 до 10^6.\n\nВыходные данные:\nn строк — ответы генератора на каждую операцию.",
        "lang": "python",
        "starter": "",
        "solution": "def wallet():\n    balance = 0\n    answer = None\n    while True:\n        op, amount = yield answer\n        if op == \"+\":\n            balance += amount\n            answer = f\"Баланс: {balance}\"\n        elif amount <= balance:\n            balance -= amount\n            answer = f\"Баланс: {balance}\"\n        else:\n            answer = f\"Недостаточно средств, баланс: {balance}\"\n\n\nw = wallet()\nnext(w)\nfor _ in range(int(input())):\n    op, amount = input().split()\n    print(w.send((op, int(amount))))",
        "method": "Через send() можно посылать любые объекты, в том числе кортежи. Выражение «op, amount = yield answer» сразу распаковывает пришедшую пару. Ответ на текущую операцию генератор отдаёт следующим витком цикла, поэтому send() возвращает именно его.",
        "tests": [
          {
            "input": "3\n+ 100\n- 30\n- 100",
            "expected": "Баланс: 100\nБаланс: 70\nНедостаточно средств, баланс: 70"
          },
          {
            "input": "1\n- 5",
            "expected": "Недостаточно средств, баланс: 0"
          },
          {
            "input": "4\n+ 10\n+ 15\n- 25\n- 1",
            "expected": "Баланс: 10\nБаланс: 25\nБаланс: 0\nНедостаточно средств, баланс: 0"
          }
        ]
      },
      {
        "q": "Напишите генератор summer(), который принимает числа через send(), а когда получает None, завершается командой return и возвращает кортеж (сумма, количество). Пошлите ему числа из ввода, затем None, поймайте StopIteration и выведите результат.\n\nВходные данные:\nОдна строка — целые числа через пробел (от 1 до 50 чисел, каждое от -1000 до 1000).\n\nВыходные данные:\nДве строки: «Сумма: S» и «Количество: C».",
        "lang": "python",
        "starter": "",
        "solution": "def summer():\n    total = 0\n    count = 0\n    while True:\n        x = yield\n        if x is None:\n            return total, count\n        total += x\n        count += 1\n\n\ns = summer()\nnext(s)\nfor part in input().split():\n    s.send(int(part))\ntry:\n    s.send(None)\nexcept StopIteration as e:\n    total, count = e.value\n    print(f\"Сумма: {total}\")\n    print(f\"Количество: {count}\")",
        "method": "Когда генератор выполняет return, вызов send() возбуждает StopIteration, а возвращённое значение лежит в его атрибуте value. Числа сравниваем с None через «is», потому что 0 — допустимое число и не должно останавливать подсчёт.",
        "tests": [
          {
            "input": "1 2 3 4",
            "expected": "Сумма: 10\nКоличество: 4"
          },
          {
            "input": "0 -5 0",
            "expected": "Сумма: -5\nКоличество: 3"
          },
          {
            "input": "1000",
            "expected": "Сумма: 1000\nКоличество: 1"
          }
        ]
      },
      {
        "q": "Напишите подгенератор group_average(), который принимает числа через send() и при получении None возвращает их среднее, и делегирующий генератор grouper(results, name), который сохраняет результат «yield from group_average()» в словарь results под ключом name. Для каждой группы из ввода создайте grouper, запустите его, пошлите числа группы и затем None.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 10) — количество групп. Далее n строк вида «имя: числа через пробел» (в группе от 1 до 20 целых чисел, имена различны).\n\nВыходные данные:\nДля каждой группы в порядке ввода строка «имя: среднее», среднее — с одним знаком после запятой.",
        "lang": "python",
        "starter": "",
        "solution": "def group_average():\n    total = 0\n    count = 0\n    while True:\n        x = yield\n        if x is None:\n            break\n        total += x\n        count += 1\n    return total / count\n\n\ndef grouper(results, name):\n    while True:\n        results[name] = yield from group_average()\n\n\nresults = {}\nfor _ in range(int(input())):\n    name, data = input().split(\":\")\n    g = grouper(results, name)\n    next(g)\n    for s in data.split():\n        g.send(int(s))\n    g.send(None)\nfor name, value in results.items():\n    print(f\"{name}: {value:.1f}\")",
        "method": "yield from передаёт значения из send() прямо в group_average, минуя grouper. Когда приходит None, подгенератор делает return, и его результат становится значением выражения yield from — grouper записывает его в словарь и запускает новый подгенератор (поэтому send(None) не вызывает StopIteration).",
        "tests": [
          {
            "input": "2\nA: 1 2 3\nB: 10 20",
            "expected": "A: 2.0\nB: 15.0"
          },
          {
            "input": "1\nтест: 5",
            "expected": "тест: 5.0"
          },
          {
            "input": "3\nx: -1 1\ny: 7 8 8\nz: 100 0 0 0",
            "expected": "x: 0.0\ny: 7.7\nz: 25.0"
          }
        ]
      },
      {
        "q": "Постройте конвейер из трёх корутин: keep_above(limit, target) пропускает дальше только числа больше limit, square(target) возводит числа в квадрат и передаёт дальше, collect() собирает числа и при закрытии (GeneratorExit) печатает их количество и сумму. Каждый этап при закрытии должен закрывать следующий (через finally). Пошлите в начало конвейера все числа, затем закройте его.\n\nВходные данные:\nВ первой строке — целое число limit (от -100 до 100). Во второй — целые числа через пробел (от 1 до 30 чисел, каждое от -100 до 100).\n\nВыходные данные:\nОдна строка «Получено: C, сумма: S».",
        "lang": "python",
        "starter": "def coroutine(func):\n    def wrapper(*args, **kwargs):\n        gen = func(*args, **kwargs)\n        next(gen)\n        return gen\n    return wrapper\n",
        "solution": "def coroutine(func):\n    def wrapper(*args, **kwargs):\n        gen = func(*args, **kwargs)\n        next(gen)\n        return gen\n    return wrapper\n\n\n@coroutine\ndef keep_above(limit, target):\n    try:\n        while True:\n            x = yield\n            if x > limit:\n                target.send(x)\n    finally:\n        target.close()\n\n\n@coroutine\ndef square(target):\n    try:\n        while True:\n            x = yield\n            target.send(x * x)\n    finally:\n        target.close()\n\n\n@coroutine\ndef collect():\n    got = []\n    try:\n        while True:\n            got.append((yield))\n    except GeneratorExit:\n        print(f\"Получено: {len(got)}, сумма: {sum(got)}\")\n\n\nlimit = int(input())\npipe = keep_above(limit, square(collect()))\nfor s in input().split():\n    pipe.send(int(s))\npipe.close()",
        "method": "Декоратор coroutine сразу запускает каждую корутину, поэтому им можно посылать значения. Конвейер собирается «изнутри наружу»: collect() → square(...) → keep_above(...). close() первого этапа возбуждает в нём GeneratorExit, его finally закрывает следующий этап, и так до collect, которая перехватывает GeneratorExit, печатает итог и завершается.",
        "tests": [
          {
            "input": "0\n3 -1 5 0 2",
            "expected": "Получено: 3, сумма: 38"
          },
          {
            "input": "10\n1 2 3",
            "expected": "Получено: 0, сумма: 0"
          },
          {
            "input": "-5\n-4 -5 -6 7",
            "expected": "Получено: 2, сумма: 65"
          }
        ]
      },
      {
        "q": "Смоделируйте турникет генератором turnstile(). Он отдаёт текущее состояние: «закрыт» или «открыт». Событие «coin» (через send) открывает турникет, событие «push» закрывает открытый турникет (а при закрытом ничего не меняет). Если в генератор бросили исключение Alarm через throw(), он переходит в состояние «закрыт» и увеличивает счётчик тревог. При закрытии (finally) генератор печатает «Проходов: P, тревог: A», где P — сколько раз открытый турникет закрылся событием push. Начальное состояние — «закрыт».\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 30). Далее n строк — события «coin», «push» или «alarm» («alarm» — это вызов throw(Alarm)).\n\nВыходные данные:\nСначала строка с начальным состоянием, затем n строк — состояния после каждого события, затем строка итога, напечатанная генератором при close().",
        "lang": "python",
        "starter": "class Alarm(Exception):\n    pass\n",
        "solution": "class Alarm(Exception):\n    pass\n\n\ndef turnstile():\n    state = \"закрыт\"\n    passes = 0\n    alarms = 0\n    try:\n        while True:\n            try:\n                event = yield state\n            except Alarm:\n                alarms += 1\n                state = \"закрыт\"\n                continue\n            if event == \"coin\":\n                state = \"открыт\"\n            elif event == \"push\" and state == \"открыт\":\n                state = \"закрыт\"\n                passes += 1\n    finally:\n        print(f\"Проходов: {passes}, тревог: {alarms}\")\n\n\nt = turnstile()\nprint(next(t))\nfor _ in range(int(input())):\n    event = input()\n    if event == \"alarm\":\n        print(t.throw(Alarm))\n    else:\n        print(t.send(event))\nt.close()",
        "method": "Здесь работают все три метода. send() доставляет событие в «event = yield state». throw(Alarm) возбуждает исключение в той же строке: внутренний except обрабатывает его, а continue возвращает цикл к yield, который отдаёт «закрыт» — это и возвращает throw(). close() возбуждает GeneratorExit, его внутренний except Alarm не ловит, поэтому срабатывает внешний finally и печатает итог.",
        "tests": [
          {
            "input": "4\ncoin\npush\ncoin\npush",
            "expected": "закрыт\nоткрыт\nзакрыт\nоткрыт\nзакрыт\nПроходов: 2, тревог: 0"
          },
          {
            "input": "3\npush\ncoin\nalarm",
            "expected": "закрыт\nзакрыт\nоткрыт\nзакрыт\nПроходов: 0, тревог: 1"
          },
          {
            "input": "5\ncoin\nalarm\nalarm\ncoin\npush",
            "expected": "закрыт\nоткрыт\nзакрыт\nзакрыт\nоткрыт\nзакрыт\nПроходов: 1, тревог: 2"
          }
        ]
      }
    ],
    "quiz": [
      {
        "q": "Что вернёт выражение «x = yield 5» в переменную x, если генератор возобновили вызовом next()?",
        "o": [
          "5",
          "None",
          "0",
          "Ничего: next() вызовет ошибку"
        ],
        "a": 1,
        "e": "При обычном next() результат выражения yield равен None; только send(v) делает его равным v."
      },
      {
        "q": "Что произойдёт при вызове g.send(10) для только что созданного генератора g?",
        "o": [
          "Генератор начнёт работу и получит 10",
          "Будет возбуждено StopIteration",
          "Будет возбуждено TypeError",
          "Значение 10 сохранится до первого yield"
        ],
        "a": 2,
        "e": "Незапущенному генератору можно послать только None: значение некуда принять, пока генератор не дошёл до yield."
      },
      {
        "q": "Какой вызов эквивалентен next(g)?",
        "o": [
          "g.close()",
          "g.throw(None)",
          "g.send(0)",
          "g.send(None)"
        ],
        "a": 3,
        "e": "next(g) — это возобновление генератора с результатом yield, равным None, то есть g.send(None)."
      },
      {
        "q": "Что возвращает g.send(value)?",
        "o": [
          "Значение, отданное следующим yield",
          "Сам value",
          "Всегда None",
          "Значение, отданное предыдущим yield"
        ],
        "a": 0,
        "e": "send() возобновляет генератор, выполняет его до следующего yield и возвращает то, что тот отдал."
      },
      {
        "q": "Генератор перехватил исключение, пришедшее через g.throw(Reset), и дошёл до следующего «yield 0». Что вернёт throw()?",
        "o": [
          "None",
          "Объект исключения Reset",
          "0",
          "Будет возбуждено StopIteration"
        ],
        "a": 2,
        "e": "Если исключение обработано внутри и генератор дошёл до нового yield, throw() возвращает отданное им значение."
      },
      {
        "q": "Какое исключение возбуждается внутри генератора при вызове close()?",
        "o": [
          "StopIteration",
          "GeneratorExit",
          "KeyboardInterrupt",
          "RuntimeError"
        ],
        "a": 1,
        "e": "close() возбуждает GeneratorExit в точке yield; обычно оно прерывает генератор, выполняя блоки finally."
      },
      {
        "q": "Генератор перехватил GeneratorExit и снова выполнил yield. Что сделает close()?",
        "o": [
          "Ничего, генератор продолжит работу",
          "Вернёт отданное значение",
          "Возбудит StopIteration",
          "Возбудит RuntimeError"
        ],
        "a": 3,
        "e": "После GeneratorExit генератор обязан завершиться; если он снова отдаёт значение, close() сообщает об ошибке RuntimeError."
      },
      {
        "q": "Где оказывается значение из «return total» внутри генератора, если его возобновляют через send()?",
        "o": [
          "В атрибуте value исключения StopIteration",
          "Его возвращает send()",
          "Оно теряется",
          "В атрибуте args исключения GeneratorExit"
        ],
        "a": 0,
        "e": "Завершение через return возбуждает StopIteration, а возвращённое значение хранится в e.value (и становится результатом yield from)."
      },
      {
        "q": "Чем «yield from sub()» отличается от «for x in sub(): yield x» при работе с send()?",
        "o": [
          "Ничем",
          "yield from передаёт send() и throw() прямо во внутренний генератор",
          "for передаёт send() во внутренний генератор, а yield from — нет",
          "yield from нельзя использовать вместе с send()"
        ],
        "a": 1,
        "e": "yield from устанавливает прозрачный канал: send(), throw() и close() доходят до подгенератора, а его return становится результатом выражения."
      },
      {
        "q": "Почему внутри генератора опасен «голый» except: вокруг yield?",
        "o": [
          "Он замедляет генератор",
          "Он запрещает использовать send()",
          "Он поймает и GeneratorExit, мешая корректному закрытию",
          "Он превращает генератор в обычную функцию"
        ],
        "a": 2,
        "e": "GeneratorExit наследуется от BaseException: except Exception его не ловит, а голый except — ловит, и генератор может не закрыться."
      }
    ]
  },
  {
    "id": "pya-4-1",
    "body": "## Зачем нужны comprehension\nОчень многие циклы в программах устроены одинаково: создать пустую коллекцию, пройти по данным и для каждого элемента что-то добавить.\n\n```python\nnumbers = [1, 2, 3, 4, 5]\nsquares = []\nfor n in numbers:\n    squares.append(n * n)\nprint(squares)   # [1, 4, 9, 16, 25]\n```\n\nЗдесь три строки обслуживают одну мысль: «список квадратов чисел». В Python для таких случаев есть специальный синтаксис — **comprehension** (по-русски говорят «списковое включение», «генератор списка» или просто «компрехеншен»). Тот же результат одной строкой:\n\n```python\nnumbers = [1, 2, 3, 4, 5]\nsquares = [n * n for n in numbers]\nprint(squares)   # [1, 4, 9, 16, 25]\n```\n\nComprehension бывает трёх видов — по виду собираемой коллекции:\n\n- **list comprehension** — `[выражение for x in источник]`, собирает список;\n- **set comprehension** — `{выражение for x in источник}`, собирает множество;\n- **dict comprehension** — `{ключ: значение for x in источник}`, собирает словарь.\n\nЕсть и четвёртый родственник — **генераторное выражение** в круглых скобках, вы встречали его в уроке про генераторы. В конце урока мы сравним его с остальными.\n\nПочему comprehension так любят:\n\n- **короче** — одна строка вместо трёх-четырёх;\n- **понятнее** — по первым символам видно, что создаётся (список, множество, словарь) и из чего;\n- **быстрее** — Python выполняет comprehension эффективнее, чем цикл с `append()`, потому что не ищет метод `append` на каждой итерации;\n- **без лишних переменных** — переменная цикла не «утекает» наружу.\n\n## List Comprehension\n### Синтаксис\n```python\n[выражение for переменная in источник]\n```\n\nЧитается справа налево, как фраза: «для каждой `переменной` из `источника` вычислить `выражение` и положить результат в новый список». Источником может быть всё, что перебирается в `for`: список, строка, кортеж, `range()`, словарь, множество, файл, генератор, итератор.\n\n```python\nprint([x * 10 for x in range(5)])         # [0, 10, 20, 30, 40]\nprint([ch for ch in \"кот\"])               # ['к', 'о', 'т']\nprint([ch.upper() for ch in \"abc\"])       # ['A', 'B', 'C']\nprint([len(w) for w in [\"я\", \"кот\", \"дом\"]])   # [1, 3, 3]\n```\n\nВыражение может быть любым: арифметика, вызов функции или метода, f-строка, кортеж.\n\n```python\nwords = [\"яблоко\", \"груша\", \"слива\"]\nprint([w.capitalize() for w in words])     # ['Яблоко', 'Груша', 'Слива']\nprint([f\"<{w}>\" for w in words])           # ['<яблоко>', '<груша>', '<слива>']\nprint([(w, len(w)) for w in words])        # [('яблоко', 6), ('груша', 5), ('слива', 5)]\nprint([round(x / 3, 2) for x in [1, 2, 10]])   # [0.33, 0.67, 3.33]\n```\n\nЕсли выражение — кортеж, его обязательно берут в скобки: `[(w, len(w)) for w in words]`. Запись `[w, len(w) for w in words]` — синтаксическая ошибка.\n\n### Эквивалентный цикл\nЛюбой list comprehension можно развернуть в обычный цикл — это полезно, когда вы не уверены, что он делает:\n\n```python\nresult = [выражение for x in источник]\n\n# то же самое:\nresult = []\nfor x in источник:\n    result.append(выражение)\n```\n\n### Comprehension с фильтром if\nПосле `for` можно добавить условие `if`. Тогда в результат попадут только те элементы, для которых условие истинно:\n\n```python\n[выражение for переменная in источник if условие]\n```\n\n```python\nnumbers = [5, -2, 8, 0, -7, 3]\nprint([n for n in numbers if n > 0])        # [5, 8, 3]\nprint([n * n for n in numbers if n % 2 == 0])   # [4, 64, 0]\n\nwords = [\"кот\", \"\", \"дом\", \"\", \"лес\"]\nprint([w for w in words if w])              # ['кот', 'дом', 'лес'] — пустые строки ложны\nprint([w for w in [\"Анна\", \"борис\", \"Вера\"] if w[0].isupper()])   # ['Анна', 'Вера']\n```\n\nРазвёрнутый вариант:\n\n```python\nresult = []\nfor n in numbers:\n    if n > 0:\n        result.append(n)\n```\n\nУсловие проверяется **до** вычисления выражения: для отброшенных элементов выражение вообще не вычисляется. Поэтому фильтр помогает избежать ошибок:\n\n```python\nvalues = [10, 0, 5, 0, 2]\nprint([100 // v for v in values if v != 0])   # [10, 20, 50] — деления на ноль нет\n```\n\nБолее сложные варианты — несколько условий, выбор значения через условное выражение прямо в выражении comprehension, вложенные циклы `for` — разберём подробно в следующем уроке.\n\n### Comprehension и ввод данных\nComprehension особенно удобны для разбора ввода. Строку чисел через пробел превращают в список чисел так:\n\n```python\nline = \"3 14 15 92\"          # как будто прочитали input()\nnums = [int(s) for s in line.split()]\nprint(nums)                  # [3, 14, 15, 92]\nprint(sum(nums))             # 124\n```\n\nРаньше вы делали это циклом или через `list(map(int, line.split()))`. Comprehension читается проще и позволяет сразу добавить обработку: `[int(s) * 2 for s in line.split()]`.\n\nПрочитать n строк ввода в список тоже можно одной строкой: `lines = [input() for _ in range(n)]` — здесь переменная цикла не нужна, поэтому её назвали `_`.\n\n### Comprehension и функции\nВ выражении можно вызывать свои функции — тогда сложная обработка остаётся в функции, а comprehension остаётся коротким:\n\n```python\ndef normalize(name):\n    return name.strip().capitalize()\n\nraw = [\"  анна\", \"БОРИС \", \" вера  \"]\nprint([normalize(n) for n in raw])   # ['Анна', 'Борис', 'Вера']\n```\n\n### Comprehension или map() и filter()\nВы знаете функции `map()` и `filter()`. Comprehension делает то же самое и обычно читается лучше, особенно когда иначе пришлось бы писать `lambda`:\n\n```python\nnums = [1, 2, 3, 4, 5, 6]\nprint(list(map(lambda x: x * x, nums)))           # [1, 4, 9, 16, 25, 36]\nprint([x * x for x in nums])                      # [1, 4, 9, 16, 25, 36]\n\nprint(list(filter(lambda x: x % 2 == 0, nums)))   # [2, 4, 6]\nprint([x for x in nums if x % 2 == 0])            # [2, 4, 6]\n```\n\nЕсли функция уже есть готовая, `map()` тоже хорош: `list(map(str, nums))` ничуть не хуже `[str(x) for x in nums]`. Выбирайте то, что понятнее читателю.\n\n### Область видимости переменной цикла\nВ Python 3 переменная comprehension живёт только внутри него и не портит одноимённую переменную снаружи. У обычного цикла `for` это не так:\n\n```python\nx = \"снаружи\"\nsquares = [x * x for x in range(3)]\nprint(x)          # снаружи — не изменилась\n\nfor y in range(3):\n    pass\nprint(y)          # 2 — переменная обычного цикла осталась\n```\n\n### Когда comprehension не нужен\n- **Нужны побочные эффекты, а не список.** Запись `[print(x) for x in data]` работает, но создаёт ненужный список из `None`. Для действий пишите обычный цикл `for`.\n- **Логика длинная.** Если выражение или условие не помещается в строку и его трудно прочитать — разверните в цикл или вынесите в функцию.\n- **Нужно остановиться посередине.** В comprehension нет `break`. Если перебор надо прервать при выполнении условия, используйте цикл.\n\n## Set Comprehension\n### Синтаксис\nЕсли заменить квадратные скобки на фигурные, получится множество:\n\n```python\n{выражение for переменная in источник if условие}\n```\n\nМножество хранит только **уникальные** значения, поэтому повторы исчезают автоматически:\n\n```python\nwords = [\"Кот\", \"кот\", \"ДОМ\", \"дом\", \"лес\"]\nprint(sorted({w.lower() for w in words}))   # ['дом', 'кот', 'лес']\n\nnums = [1, -1, 2, -2, 3]\nprint({abs(n) for n in nums})               # {1, 2, 3}\nprint({n % 3 for n in range(10)})           # {0, 1, 2}\n```\n\nПомните, что у множества **нет порядка**. Порядок, в котором Python печатает множество строк, может меняться от запуска к запуску. Поэтому, если результат нужно показать, его сортируют функцией `sorted()` — она возвращает отсортированный список.\n\n### Когда пригодится set comprehension\n- Найти **различные** значения какого-то признака: различные длины слов, различные первые буквы, различные домены почты.\n- Подготовить множество для **быстрой проверки** `in`: проверка принадлежности множеству почти мгновенная даже для огромных коллекций.\n\n```python\nemails = [\"ann@mail.ru\", \"bob@gmail.com\", \"kate@mail.ru\"]\ndomains = {e.split(\"@\")[1] for e in emails}\nprint(sorted(domains))         # ['gmail.com', 'mail.ru']\nprint(len(domains))            # 2\n\nbanned = {w.lower() for w in [\"Спам\", \"РЕКЛАМА\"]}\nprint(\"спам\" in banned)        # True\n```\n\n### Пустые фигурные скобки — это словарь\nВажная ловушка: `{}` — это пустой **словарь**, а не множество. Пустое множество создаётся только как `set()`. Set comprehension, который не нашёл ни одного элемента, корректно вернёт пустое множество:\n\n```python\nprint(type({}))                          # <class 'dict'>\nprint({x for x in [1, 2, 3] if x > 10})  # set()\n```\n\n### Set comprehension или set(список)\nВместо `{f(x) for x in data}` можно написать `set([f(x) for x in data])`, но так создаётся лишний промежуточный список. Set comprehension сразу строит множество.\n\n## Dictionary Comprehension\n### Синтаксис\nЕсли в фигурных скобках выражение имеет вид `ключ: значение`, получается словарь:\n\n```python\n{ключ: значение for переменная in источник if условие}\n```\n\n```python\nprint({n: n * n for n in range(1, 5)})        # {1: 1, 2: 4, 3: 9, 4: 16}\n\nwords = [\"кот\", \"собака\", \"ёж\"]\nprint({w: len(w) for w in words})             # {'кот': 3, 'собака': 6, 'ёж': 2}\n```\n\nРазвёрнутый вариант:\n\n```python\nlengths = {}\nfor w in words:\n    lengths[w] = len(w)\n```\n\nСловарь, в отличие от множества, **сохраняет порядок добавления** ключей, поэтому печатать его без сортировки безопасно.\n\n### Источники для dict comprehension\nОчень часто перебирают пары `ключ, значение` — из `dict.items()`, из `zip()` двух списков или из `enumerate()`:\n\n```python\nprices = {\"хлеб\": 50, \"молоко\": 90, \"сыр\": 400}\n\n# изменить значения\nprint({k: v * 2 for k, v in prices.items()})\n# {'хлеб': 100, 'молоко': 180, 'сыр': 800}\n\n# отфильтровать по значению\nprint({k: v for k, v in prices.items() if v < 100})\n# {'хлеб': 50, 'молоко': 90}\n\n# собрать из двух списков\nnames = [\"Анна\", \"Борис\"]\nages = [25, 31]\nprint({n: a for n, a in zip(names, ages)})    # {'Анна': 25, 'Борис': 31}\n\n# номер → элемент\nprint({i: w for i, w in enumerate([\"a\", \"b\", \"c\"], 1)})   # {1: 'a', 2: 'b', 3: 'c'}\n```\n\nДля простого случая с `zip` есть и короткая форма `dict(zip(names, ages))`. Comprehension нужен, когда ключи или значения надо как-то преобразовать или отфильтровать.\n\n### Обращение словаря\nПоменять ключи и значения местами:\n\n```python\ncodes = {\"ru\": \"Россия\", \"fr\": \"Франция\"}\nby_country = {country: code for code, country in codes.items()}\nprint(by_country)   # {'Россия': 'ru', 'Франция': 'fr'}\n```\n\nЕсли в исходном словаре есть одинаковые значения, после обращения останется только **последняя** пара: в словаре ключи уникальны, и следующая запись с тем же ключом перезаписывает предыдущую.\n\n```python\ngrades = {\"Анна\": 5, \"Борис\": 4, \"Вера\": 5}\nprint({g: name for name, g in grades.items()})   # {5: 'Вера', 4: 'Борис'}\n```\n\nОбратите внимание: ключ `5` остался на первой позиции (там, где появился впервые), но значение у него — от последней записи.\n\n### Разбор строк в словарь\nComprehension удобен для разбора данных вида «ключ=значение»:\n\n```python\nline = \"host=localhost port=8080 debug=yes\"\nsettings = {pair.split(\"=\")[0]: pair.split(\"=\")[1] for pair in line.split()}\nprint(settings)   # {'host': 'localhost', 'port': '8080', 'debug': 'yes'}\n```\n\nМетод `split(\"=\")` здесь вызывается дважды. Это работает, но если такое выражение становится громоздким, удобнее вынести разбор в маленькую функцию, возвращающую кортеж, или написать обычный цикл.\n\n### Типичные ошибки в dict comprehension\n- Забыть двоеточие: `{w len(w) for w in words}` — синтаксическая ошибка, а `{w for w in words}` — уже множество, а не словарь.\n- Ждать, что повторяющиеся ключи «сложатся». Они перезаписываются; для подсчёта нужен цикл (или `Counter`, который вы узнаете позже).\n- Перебирать словарь без `.items()` и пытаться распаковать пары: `for k, v in prices` перебирает только ключи и вызовет ошибку распаковки.\n\n## Генераторные выражения\nОстались круглые скобки. Логично было бы ожидать «кортеж comprehension», но это не так: круглые скобки дают **генераторное выражение** — ленивый генератор, который вы изучали в уроке про генераторы.\n\n```python\ngen = (n * n for n in range(5))\nprint(type(gen).__name__)   # generator\nprint(next(gen))            # 0\nprint(list(gen))            # [1, 4, 9, 16] — остаток\nprint(list(gen))            # [] — генератор одноразовый\n```\n\nОтличия от list comprehension:\n\n- значения **не хранятся** все сразу, а вычисляются по одному, когда их просят, — экономия памяти на больших данных;\n- пройти по генератору можно **только один раз**;\n- нельзя узнать длину через `len()` и обратиться по индексу.\n\nГенераторные выражения идеально подходят, когда результат сразу передаётся в функцию, которая перебирает его один раз: `sum()`, `min()`, `max()`, `any()`, `all()`, `\"\".join()`, `sorted()`. Если генераторное выражение — единственный аргумент функции, вторые скобки не нужны:\n\n```python\nnums = [3, 8, 1, 6]\nprint(sum(n * n for n in nums))              # 110\nprint(max(len(w) for w in [\"кот\", \"собака\"]))   # 6\nprint(any(n > 7 for n in nums))              # True\nprint(\" \".join(str(n) for n in nums))        # 3 8 1 6\n```\n\nА если нужен именно кортеж — передайте генераторное выражение в `tuple()`:\n\n```python\nprint(tuple(c.upper() for c in \"abc\"))   # ('A', 'B', 'C')\n```\n\nКак выбрать:\n\n- нужен список, к которому будете обращаться несколько раз, по индексу, узнавать длину — **list comprehension**;\n- нужны уникальные значения или быстрый поиск — **set comprehension**;\n- нужно сопоставление «ключ → значение» — **dict comprehension**;\n- результат нужен один раз и сразу «съедается» функцией — **генераторное выражение**.\n\n## Типичные ошибки\n- **Comprehension ради побочного эффекта**: `[print(x) for x in data]`. Пишите цикл.\n- **Пустое множество через {}**: получится словарь. Используйте `set()`.\n- **Печать множества строк без сортировки**: порядок не гарантирован, используйте `sorted()`.\n- **Скобки вокруг кортежа**: `[(a, b) for ...]`, а не `[a, b for ...]`.\n- **Ожидание кортежа от круглых скобок**: `(x for x in data)` — генератор, а не кортеж.\n- **Повторное использование генераторного выражения**: второй проход ничего не даст.\n- **Слишком длинная строка**: если comprehension трудно прочитать вслух, перепишите циклом.\n\n## Практические советы\n- Начинайте читать comprehension с `for`: «для каждого x из данных, если условие, взять выражение».\n- Давайте переменной цикла осмысленное имя: `[price * 2 for price in prices]` понятнее, чем `[p * 2 for p in prices]`, если код длинный.\n- Длинный comprehension можно переносить по строкам внутри скобок — так его легче читать:\n\n```python\nresult = [\n    word.capitalize()\n    for word in \"кот собака ёж\".split()\n    if len(word) > 2\n]\nprint(result)   # ['Кот', 'Собака']\n```\n\n- Для подсчёта суммы, максимума, проверки «есть ли» передавайте в функцию генераторное выражение, а не список: `sum(x * x for x in data)`.\n- Если comprehension получается вложенным и запутанным, вспомните, что цикл `for` никто не отменял.\n",
    "tasks": [
      {
        "q": "С помощью list comprehension создайте список квадратов чисел от 1 до n и выведите его.\n\nВходные данные:\nОдно целое число n (от 1 до 20).\n\nВыходные данные:\nСписок квадратов в формате Python, как его выводит print(), например [1, 4, 9].",
        "lang": "python",
        "starter": "n = int(input())\n",
        "solution": "n = int(input())\nsquares = [i * i for i in range(1, n + 1)]\nprint(squares)",
        "method": "Числа от 1 до n даёт range(1, n + 1). Выражение i * i вычисляется для каждого числа, результаты собираются в новый список. print() выводит список в привычном виде со скобками и запятыми.",
        "tests": [
          {
            "input": "3",
            "expected": "[1, 4, 9]"
          },
          {
            "input": "1",
            "expected": "[1]"
          },
          {
            "input": "10",
            "expected": "[1, 4, 9, 16, 25, 36, 49, 64, 81, 100]"
          }
        ]
      },
      {
        "q": "Прочитайте строку слов и с помощью list comprehension получите список длин этих слов. Выведите длины через пробел, а на второй строке — их сумму.\n\nВходные данные:\nОдна строка — слова через пробел (от 1 до 30 слов).\n\nВыходные данные:\nПервая строка — длины слов через пробел в порядке ввода. Вторая строка — сумма длин.",
        "lang": "python",
        "starter": "",
        "solution": "words = input().split()\nlengths = [len(w) for w in words]\nprint(\" \".join(str(x) for x in lengths))\nprint(sum(lengths))",
        "method": "Comprehension [len(w) for w in words] строит список длин. Для вывода через пробел числа нужно превратить в строки — это удобно сделать генераторным выражением внутри join.",
        "tests": [
          {
            "input": "кот собака ёж",
            "expected": "3 6 2\n11"
          },
          {
            "input": "Python",
            "expected": "6\n6"
          },
          {
            "input": "a bb ccc dddd eeeee",
            "expected": "1 2 3 4 5\n15"
          }
        ]
      },
      {
        "q": "Прочитайте список целых чисел и с помощью list comprehension с условием оставьте только чётные числа, умножив каждое на 10. Если таких чисел нет, выведите «Нет».\n\nВходные данные:\nОдна строка — целые числа через пробел (от 1 до 50 чисел, каждое от -1000 до 1000).\n\nВыходные данные:\nОдна строка — полученные числа через пробел в исходном порядке или слово «Нет».",
        "lang": "python",
        "starter": "",
        "solution": "nums = [int(s) for s in input().split()]\nresult = [n * 10 for n in nums if n % 2 == 0]\nif result:\n    print(\" \".join(str(n) for n in result))\nelse:\n    print(\"Нет\")",
        "method": "Сначала comprehension превращает строки в числа, затем второй comprehension с фильтром if отбирает чётные и умножает их на 10. Пустой список ложен, поэтому «if result:» проверяет, нашлось ли хоть что-то. Обратите внимание: -4 % 2 в Python равно 0, отрицательные чётные тоже проходят.",
        "tests": [
          {
            "input": "1 2 3 4 5 6",
            "expected": "20 40 60"
          },
          {
            "input": "1 3 5",
            "expected": "Нет"
          },
          {
            "input": "-4 0 7 10",
            "expected": "-40 0 100"
          }
        ]
      },
      {
        "q": "С помощью set comprehension найдите все различные первые буквы слов (без учёта регистра — приводите к нижнему). Выведите количество различных букв и сами буквы в алфавитном порядке.\n\nВходные данные:\nОдна строка — слова через пробел (от 1 до 50 слов, только буквы).\n\nВыходные данные:\nПервая строка — количество различных первых букв. Вторая — эти буквы в алфавитном порядке через пробел.",
        "lang": "python",
        "starter": "",
        "solution": "words = input().split()\nletters = {w[0].lower() for w in words}\nprint(len(letters))\nprint(\" \".join(sorted(letters)))",
        "method": "Фигурные скобки без двоеточия создают множество, поэтому повторяющиеся буквы исчезают сами. Порядок элементов множества не гарантирован, поэтому перед выводом его сортируем функцией sorted().",
        "tests": [
          {
            "input": "Кот кит Собака слон арбуз",
            "expected": "3\nа к с"
          },
          {
            "input": "apple Avocado banana",
            "expected": "2\na b"
          },
          {
            "input": "один",
            "expected": "1\nо"
          }
        ]
      },
      {
        "q": "Даны целые числа и число k. С помощью set comprehension найдите все различные остатки от деления чисел на k. Выведите остатки по возрастанию, а затем те остатки от 0 до k-1, которые ни разу не встретились (тоже через comprehension).\n\nВходные данные:\nВ первой строке — целые числа через пробел (от 1 до 50 чисел, каждое от 0 до 10^6). Во второй — целое число k (от 2 до 20).\n\nВыходные данные:\nПервая строка — встретившиеся остатки по возрастанию через пробел. Вторая строка — не встретившиеся остатки по возрастанию через пробел или слово «Все», если встретились все.",
        "lang": "python",
        "starter": "",
        "solution": "nums = [int(s) for s in input().split()]\nk = int(input())\nrems = {n % k for n in nums}\nmissing = [r for r in range(k) if r not in rems]\nprint(\" \".join(str(r) for r in sorted(rems)))\nif missing:\n    print(\" \".join(str(r) for r in missing))\nelse:\n    print(\"Все\")",
        "method": "Set comprehension собирает уникальные остатки. Затем list comprehension перебирает все возможные остатки range(k) и оставляет те, которых нет в множестве, — проверка «in» для множества очень быстрая. range уже идёт по возрастанию, поэтому missing сортировать не нужно.",
        "tests": [
          {
            "input": "1 2 3 4 5 6\n3",
            "expected": "0 1 2\nВсе"
          },
          {
            "input": "10 20 30\n4",
            "expected": "0 2\n1 3"
          },
          {
            "input": "7 14 22\n5",
            "expected": "2 4\n0 1 3"
          }
        ]
      },
      {
        "q": "С помощью dict comprehension постройте словарь «слово → длина» для слов из ввода (одинаковые слова дадут один ключ). Выведите пары в порядке первого появления слов.\n\nВходные данные:\nОдна строка — слова через пробел (от 1 до 30 слов, могут повторяться).\n\nВыходные данные:\nДля каждого различного слова строка «слово: длина».",
        "lang": "python",
        "starter": "",
        "solution": "words = input().split()\nlengths = {w: len(w) for w in words}\nfor w, n in lengths.items():\n    print(f\"{w}: {n}\")",
        "method": "Каждый ключ в словаре встречается один раз: повторное слово перезаписывает значение (ту же длину), но позиция ключа остаётся от первого появления. Словарь сохраняет порядок добавления, поэтому сортировать не нужно.",
        "tests": [
          {
            "input": "кот собака кот ёж",
            "expected": "кот: 3\nсобака: 6\nёж: 2"
          },
          {
            "input": "a",
            "expected": "a: 1"
          },
          {
            "input": "раз два три два раз",
            "expected": "раз: 3\nдва: 3\nтри: 3"
          }
        ]
      },
      {
        "q": "Прочитайте n пар «код название», постройте словарь «код → название» с помощью dict comprehension, а затем обратный словарь «название → код» тоже через comprehension. Выведите пары обратного словаря, отсортированные по названию.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 20). Далее n строк, каждая — код и название через пробел (без пробелов внутри, все коды и все названия различны).\n\nВыходные данные:\nn строк вида «название = код», отсортированных по названию.",
        "lang": "python",
        "starter": "n = int(input())\n",
        "solution": "n = int(input())\npairs = [input().split() for _ in range(n)]\ncodes = {code: name for code, name in pairs}\nby_name = {name: code for code, name in codes.items()}\nfor name in sorted(by_name):\n    print(f\"{name} = {by_name[name]}\")",
        "method": "Comprehension [input().split() for _ in range(n)] читает n строк и сразу разбивает каждую на пару. Первый dict comprehension распаковывает пары в ключ и значение, второй перебирает items() и меняет их местами. sorted() по словарю сортирует его ключи.",
        "tests": [
          {
            "input": "3\nru Россия\nfr Франция\nde Германия",
            "expected": "Германия = de\nРоссия = ru\nФранция = fr"
          },
          {
            "input": "1\nx икс",
            "expected": "икс = x"
          },
          {
            "input": "4\nb2 beta\na1 alpha\nd4 delta\nc3 gamma",
            "expected": "alpha = a1\nbeta = b2\ndelta = d4\ngamma = c3"
          }
        ]
      },
      {
        "q": "Дан прайс-лист и размер скидки p процентов. С помощью dict comprehension с условием постройте словарь только для товаров дороже порога t, где новая цена = цена · (100 - p) // 100. Выведите товары по алфавиту.\n\nВходные данные:\nВ первой строке — целые числа p (от 0 до 100) и t (от 0 до 10^6) через пробел. Во второй — целое число n (от 1 до 20). Далее n строк «товар цена» (название без пробелов, цена — целое от 1 до 10^6, названия различны).\n\nВыходные данные:\nДля каждого товара дороже t строка «товар: новая_цена» по алфавиту. Если таких товаров нет, выведите «Нет товаров».",
        "lang": "python",
        "starter": "",
        "solution": "p, t = [int(s) for s in input().split()]\nn = int(input())\nprices = {}\nfor _ in range(n):\n    name, price = input().split()\n    prices[name] = int(price)\nsale = {name: price * (100 - p) // 100 for name, price in prices.items() if price > t}\nif sale:\n    for name in sorted(sale):\n        print(f\"{name}: {sale[name]}\")\nelse:\n    print(\"Нет товаров\")",
        "method": "Фильтр if в dict comprehension проверяется до вычисления пары, поэтому дешёвые товары просто не попадают в словарь. Целочисленное деление // даёт целую цену без округлений с плавающей точкой.",
        "tests": [
          {
            "input": "10 100\n3\nхлеб 50\nсыр 400\nкофе 650",
            "expected": "кофе: 585\nсыр: 360"
          },
          {
            "input": "50 1000\n2\nручка 30\nтетрадь 80",
            "expected": "Нет товаров"
          },
          {
            "input": "0 0\n2\nb 7\na 3",
            "expected": "a: 3\nb: 7"
          }
        ]
      },
      {
        "q": "Прочитайте список целых чисел и, используя генераторные выражения (без промежуточных списков), выведите: сумму квадратов нечётных чисел, есть ли среди чисел отрицательные («Да»/«Нет») и все ли числа меньше 100 («Да»/«Нет»).\n\nВходные данные:\nОдна строка — целые числа через пробел (от 1 до 50 чисел, каждое от -1000 до 1000).\n\nВыходные данные:\nТри строки: сумма квадратов нечётных чисел; «Да» или «Нет» — есть ли отрицательные; «Да» или «Нет» — все ли меньше 100.",
        "lang": "python",
        "starter": "",
        "solution": "nums = [int(s) for s in input().split()]\nprint(sum(n * n for n in nums if n % 2 != 0))\nif any(n < 0 for n in nums):\n    print(\"Да\")\nelse:\n    print(\"Нет\")\nif all(n < 100 for n in nums):\n    print(\"Да\")\nelse:\n    print(\"Нет\")",
        "method": "Генераторное выражение — единственный аргумент функции, поэтому лишние скобки не нужны: sum(n * n for n in nums if ...). any() и all() перебирают генератор лениво и останавливаются, как только ответ ясен.",
        "tests": [
          {
            "input": "1 2 3 4 5",
            "expected": "35\nНет\nДа"
          },
          {
            "input": "-3 150 8",
            "expected": "9\nДа\nНет"
          },
          {
            "input": "2 4 -6",
            "expected": "0\nДа\nДа"
          }
        ]
      },
      {
        "q": "Даны оценки учеников. С помощью comprehension постройте: словарь «имя → балл», множество различных баллов и список имён учеников с баллом выше среднего (в порядке ввода). Имена различны.\n\nВходные данные:\nВ первой строке — целое число n (от 1 до 30). Далее n строк «имя балл» (имя без пробелов, балл — целое число от 0 до 100).\n\nВыходные данные:\nПервая строка — средний балл с двумя знаками после запятой. Вторая — различные баллы по убыванию через пробел. Третья — имена с баллом строго выше среднего через пробел или «Никого».",
        "lang": "python",
        "starter": "",
        "solution": "n = int(input())\nrows = [input().split() for _ in range(n)]\nscores = {name: int(score) for name, score in rows}\navg = sum(scores.values()) / len(scores)\ndistinct = {s for s in scores.values()}\nbest = [name for name, s in scores.items() if s > avg]\nprint(f\"{avg:.2f}\")\nprint(\" \".join(str(s) for s in sorted(distinct, reverse=True)))\nif best:\n    print(\" \".join(best))\nelse:\n    print(\"Никого\")",
        "method": "Здесь работают все три вида comprehension: dict — для словаря баллов, set — для различных баллов, list с фильтром — для имён выше среднего. Словарь сохраняет порядок ввода, поэтому имена выводятся в исходном порядке. sorted(..., reverse=True) упорядочивает множество по убыванию.",
        "tests": [
          {
            "input": "4\nАнна 90\nБорис 70\nВера 90\nГлеб 50",
            "expected": "75.00\n90 70 50\nАнна Вера"
          },
          {
            "input": "2\nx 5\ny 5",
            "expected": "5.00\n5\nНикого"
          },
          {
            "input": "3\nОля 100\nПетя 0\nКоля 60",
            "expected": "53.33\n100 60 0\nОля Коля"
          }
        ]
      }
    ],
    "quiz": [
      {
        "q": "Что напечатает print([x * 2 for x in range(4)])?",
        "o": [
          "[2, 4, 6, 8]",
          "[0, 2, 4, 6]",
          "(0, 2, 4, 6)",
          "[0, 1, 2, 3, 0, 1, 2, 3]"
        ],
        "a": 1,
        "e": "range(4) даёт 0, 1, 2, 3, каждое число умножается на 2."
      },
      {
        "q": "Что получится в результате {w.lower() for w in [\"А\", \"а\", \"Б\"]}?",
        "o": [
          "Список из трёх строк",
          "Словарь",
          "Множество из двух строк",
          "Ошибка"
        ],
        "a": 2,
        "e": "Фигурные скобки без двоеточия — set comprehension; «а» после lower() встречается дважды, остаётся одна."
      },
      {
        "q": "Какой тип у выражения (x for x in [1, 2, 3])?",
        "o": [
          "tuple",
          "list",
          "set",
          "generator"
        ],
        "a": 3,
        "e": "Круглые скобки дают генераторное выражение. Для кортежа используют tuple(x for x in ...)."
      },
      {
        "q": "Что напечатает print({n: n % 2 for n in [1, 2, 3]})?",
        "o": [
          "{1: 1, 2: 0, 3: 1}",
          "{1, 0, 1}",
          "[1, 0, 1]",
          "{1: 0, 2: 1, 3: 0}"
        ],
        "a": 0,
        "e": "Ключ — само число, значение — остаток от деления на 2."
      },
      {
        "q": "Чему равно [n for n in [4, -1, 0, 7] if n > 0]?",
        "o": [
          "[4, 0, 7]",
          "[True, False, False, True]",
          "[4, 7]",
          "[-1, 0]"
        ],
        "a": 2,
        "e": "Фильтр if пропускает в результат только числа, для которых условие n > 0 истинно."
      },
      {
        "q": "Как создать пустое множество?",
        "o": [
          "{}",
          "set()",
          "{x for x in []} — единственный способ",
          "[]"
        ],
        "a": 1,
        "e": "{} — это пустой словарь. Пустое множество создаётся set() (пустой set comprehension тоже даст set(), но это не единственный способ)."
      },
      {
        "q": "x = 5; a = [x for x in range(3)]; print(x). Что будет напечатано в Python 3?",
        "o": [
          "5",
          "2",
          "0",
          "Ошибка NameError"
        ],
        "a": 0,
        "e": "Переменная comprehension живёт только внутри него и не меняет внешнюю x."
      },
      {
        "q": "Что останется после {v: k for k, v in {\"a\": 1, \"b\": 2, \"c\": 1}.items()}?",
        "o": [
          "{1: 'a', 2: 'b'}",
          "{1: ['a', 'c'], 2: 'b'}",
          "{1: 'c', 2: 'b'}",
          "Ошибка: повторяющийся ключ"
        ],
        "a": 2,
        "e": "Ключ 1 встречается дважды; вторая запись перезаписывает значение, поэтому остаётся 'c'."
      },
      {
        "q": "Какой вариант лучше всего подходит, чтобы найти сумму квадратов большого количества чисел, если сами квадраты больше не нужны?",
        "o": [
          "sum([x * x for x in data])",
          "sum({x * x for x in data})",
          "Цикл с append, затем sum()",
          "sum(x * x for x in data)"
        ],
        "a": 3,
        "e": "Генераторное выражение не хранит все квадраты в памяти. Вариант с множеством к тому же потерял бы одинаковые квадраты."
      },
      {
        "q": "Почему [print(x) for x in data] считается плохим стилем?",
        "o": [
          "Это синтаксическая ошибка",
          "Создаётся ненужный список из None; для действий нужен обычный цикл",
          "print() нельзя вызывать внутри comprehension",
          "Comprehension не выполнится, пока не будет напечатан"
        ],
        "a": 1,
        "e": "Comprehension предназначен для построения коллекции. Здесь нужен только побочный эффект, а список [None, None, ...] выбрасывается."
      }
    ]
  }
]);
