addTranslations("en", {
 "pya-3-1": {
  "body": "\n## What this lesson is about\nYou have been using the `for` loop since the very beginning of the course: you iterate over lists, strings, dictionaries, lines of a file, the results of `range()`, `enumerate()` and `zip()`. All of this works the same way, although the objects are very different: a list stores its elements in memory, `range(1_000_000)` does not store a million numbers, and a file reads lines from disk one at a time. How does the same `for` manage to work with all of them?\n\nThe answer is the **iteration protocol**: a small agreement about how an object hands out its elements one by one. In this lesson you will learn:\n\n- what the iteration protocol is and how an **iterable** differs from an **iterator**;\n- how iterators work and why they are \"single-use\";\n- the built-in function `iter()`, which gets an iterator from an object;\n- the built-in function `next()`, which takes the next element;\n- how to write **your own iterator** — a class that can be iterated over in `for`.\n\nThis is the foundation for the next lesson on generators, and later — for asynchronous iterators and your own collections.\n\n## The iteration protocol\n### Two roles: iterable and iterator\nPython distinguishes two roles.\n\nAn **iterable** is an object that *can be iterated over*. Lists, tuples, strings, dictionaries, sets, `range`, files — all of these are iterables. By itself an iterable does not remember \"where we stopped\": it simply knows how to produce an iterator on request.\n\nAn **iterator** is an object that *hands out elements one by one* and remembers the current position. You can ask it for \"the next element\", and when the elements run out, it signals this with a special exception, `StopIteration`.\n\nA handy analogy: a book is an iterable, and a bookmark in it is an iterator. A book can be read many times and with several bookmarks at once, and each bookmark knows only its own place.\n\n### How for really works\nThe iteration protocol consists of two steps:\n\n- get an iterator: `iter(object)`;\n- call `next(iterator)` many times until `StopIteration` is raised.\n\nPython executes the loop\n\n```python\nfor x in [10, 20, 30]:\n    print(x)\n```\n\nroughly like this:\n\n```python\nit = iter([10, 20, 30])      # 1. get an iterator\nwhile True:\n    try:\n        x = next(it)         # 2. take the next element\n    except StopIteration:    # 3. the elements have run out\n        break\n    print(x)                 # the loop body\n# 10\n# 20\n# 30\n```\n\nThat is, `for` is a convenient way of writing a `while` loop with `try`/`except`. The `StopIteration` exception is not an error but an ordinary \"nothing more\" signal. The `for` loop catches it by itself, so you never see it.\n\nOther constructs that \"go through elements\" use the same protocol: `list(obj)`, `tuple(obj)`, `set(obj)`, `sum(obj)`, `max(obj)`, `min(obj)`, `sorted(obj)`, `\" \".join(obj)`, `any()`, `all()`, unpacking `a, b = obj`, `print(*obj)` and the check `x in obj` (if the object has no faster way). So everything that works in `for` also works with them.\n\n### How to check that an object is iterable\nThe simplest way is to try calling `iter()`. If the object does not support the protocol, you get a `TypeError`:\n\n```python\nprint(list(iter(\"abc\")))     # ['a', 'b', 'c']\n\ntry:\n    iter(42)\nexcept TypeError as e:\n    print(\"Ошибка:\", e)      # Ошибка: 'int' object is not iterable\n```\n\nYou have most likely already seen exactly this error when you accidentally wrote `for i in 5:` instead of `for i in range(5):`.\n\n## Iterators\n### An iterator remembers its position\nAn iterator stores state: which element it will hand out next. Each call to `next()` moves the position forward:\n\n```python\nit = iter([\"a\", \"b\", \"c\"])\nprint(next(it))   # a\nprint(next(it))   # b\nfor x in it:      # the loop continues from the same place!\n    print(x)      # c\n```\n\nThis is a very useful property: you can manually take the first few elements and process the rest with a loop.\n\n### An iterator is single-use\nSince an iterator only moves forward, you cannot go through it a second time. An exhausted iterator immediately raises `StopIteration` on every `next()`, and `for` and `list()` get nothing:\n\n```python\nnums = [1, 2, 3]\nit = iter(nums)\nprint(list(it))   # [1, 2, 3]\nprint(list(it))   # []  — the iterator is already exhausted\nprint(list(nums)) # [1, 2, 3]  — a list can be iterated as many times as you like\n```\n\nA list is an iterable: each `for` or `list()` asks it for a **new** iterator again, so iteration always starts from the beginning. But an iterator, when asked for an iterator, returns **itself** — with its current position:\n\n```python\nnums = [1, 2, 3]\nit = iter(nums)\nprint(iter(it) is it)        # True  — the iterator returns itself\nprint(iter(nums) is iter(nums))  # False — the list gives a new iterator each time\n```\n\nThis rule is important to remember: **for every iterator, `iter(it)` returns `it`**. Therefore any iterator is also an iterable — it can be put into a `for`.\n\n### Built-in functions that return iterators\nMany familiar functions return an iterator rather than a list. This is done to save memory: the elements are computed **lazily**, only when they are requested.\n\n- `map()` and `filter()` — iterators;\n- `zip()` and `enumerate()` — iterators;\n- `reversed()` — an iterator;\n- an open file — an iterator over lines.\n\nHence the classic trap:\n\n```python\nsquares = map(lambda x: x * x, [1, 2, 3])\nprint(sum(squares))    # 14\nprint(sum(squares))    # 0  — map is already exhausted!\n\npairs = zip(\"ab\", [1, 2])\nprint(list(pairs))     # [('a', 1), ('b', 2)]\nprint(list(pairs))     # []\n```\n\nIf you need the result of `map()` or `zip()` several times, save it to a list: `squares = list(map(...))`.\n\nBut `range` is not an iterator; it is an iterable (like a list, except that it computes the numbers on the fly). It can be iterated over many times:\n\n```python\nr = range(3)\nprint(list(r), list(r))      # [0, 1, 2] [0, 1, 2]\nit = iter(r)\nprint(next(it), next(it))    # 0 1\n```\n\n### Laziness: why all this is needed\nAn iterator does not store all the elements — it computes the next one only on request. Therefore:\n\n- you can iterate over huge sequences while using almost no memory (a 10 GB file is read line by line);\n- you can stop early — the extra elements will not be computed at all;\n- you can even describe an **infinite** sequence, as long as you exit the loop in time with `break`.\n\n> Printing an iterator with print(it) shows something like <map object at 0x...> — an address in memory, not the elements. To see the elements, use list(it) or a loop.\n\n## The iter() function\n### The basic form\n`iter(obj)` returns an iterator for the iterable `obj`. For different types you get different iterators, but they work the same way:\n\n```python\ns = iter(\"кот\")\nprint(next(s), next(s), next(s))   # к о т\n\nd = {\"x\": 1, \"y\": 2}\nkeys = iter(d)                     # iterating over a dictionary goes over its keys\nprint(next(keys))                  # x\n\nitems = iter(d.items())\nprint(next(items))                 # ('x', 1)\n```\n\nIn practice, `iter()` is called manually in two cases: when you need to control iteration yourself (take the first element separately, skip a header, read from two sources in turn) and when you need to turn a collection into a \"stream\" that remembers its position between different parts of the program.\n\nAn example is parsing lines where the first line is a header:\n\n```python\nlines = [\"имя;балл\", \"Аня;5\", \"Боря;4\"]\nit = iter(lines)\nheader = next(it)                  # took the header\nprint(\"Колонки:\", header.split(\";\"))\nfor line in it:                    # the remaining lines are data\n    name, score = line.split(\";\")\n    print(name, score)\n# Колонки: ['имя', 'балл']\n# Аня 5\n# Боря 4\n```\n\nAnother trick: split a list into pairs by using the same iterator twice in `zip()`:\n\n```python\nit = iter([1, 2, 3, 4, 5, 6])\nprint(list(zip(it, it)))           # [(1, 2), (3, 4), (5, 6)]\n```\n\nHere `zip()` takes an element from \"both\" arguments, but it is the same iterator, so the elements go in consecutive pairs.\n\n### The two-argument form: iter(function, sentinel)\n`iter()` has a second, less known form: `iter(func, sentinel)`. It creates an iterator that, on each `next()`, calls the function `func` without arguments and yields its result — until the result becomes equal to `sentinel` (the \"guard\", the stop value). The stop value itself is not yielded.\n\nThis is perfect for reading input up to a special line:\n\n```python\n# input: яблоко, груша, конец\nfor line in iter(input, \"конец\"):\n    print(\"Получено:\", line)\n# Получено: яблоко\n# Получено: груша\n```\n\nYou can pass any function, as long as it can be called without arguments. For example, a closure that returns the next value each time:\n\n```python\ndef make_counter():\n    n = 0\n    def step():\n        nonlocal n\n        n += 1\n        return n\n    return step\n\nfor x in iter(make_counter(), 4):\n    print(x, end=\" \")      # 1 2 3\nprint()\n```\n\n## The next() function\n### Taking the next element\n`next(it)` returns the next element of the iterator and moves the position. When the elements have run out, `StopIteration` is raised:\n\n```python\nit = iter([7, 8])\nprint(next(it))     # 7\nprint(next(it))     # 8\ntry:\n    next(it)\nexcept StopIteration:\n    print(\"Больше элементов нет\")   # Больше элементов нет\n```\n\nImportant: `next()` works **only with iterators**. A list is not an iterator, and `next([1, 2])` gives `TypeError: 'list' object is not an iterator`. First get an iterator via `iter()`.\n\n### A default value\nTo avoid catching `StopIteration` manually, pass a second argument — a default value. Then, when the iterator is exhausted, `next()` returns it instead of raising an exception:\n\n```python\nit = iter([\"первый\"])\nprint(next(it, \"пусто\"))   # первый\nprint(next(it, \"пусто\"))   # пусто\nprint(next(it, None))      # None\n```\n\nThis is a common technique for finding \"the first matching\" element:\n\n```python\nnums = [3, 8, 5, 12, 7]\nbig = filter(lambda x: x > 10, nums)\nprint(next(big, \"нет\"))    # 12 — the first element greater than 10\n\nsmall = filter(lambda x: x < 0, nums)\nprint(next(small, \"нет\"))  # нет — no such elements were found\n```\n\nNote: `filter()` is lazy, so `next()` checks the elements only up to the first matching one and does not touch the rest at all.\n\n### Manually iterating over two sources\n`next()` is indispensable when you need to walk through two sequences at different speeds. For example, when merging two sorted lists into one:\n\n```python\na = iter([1, 4, 9])\nb = iter([2, 3, 10])\nx, y = next(a, None), next(b, None)\nresult = []\nwhile x is not None and y is not None:\n    if x <= y:\n        result.append(x)\n        x = next(a, None)\n    else:\n        result.append(y)\n        y = next(b, None)\n# append the remainder\nwhile x is not None:\n    result.append(x)\n    x = next(a, None)\nwhile y is not None:\n    result.append(y)\n    y = next(b, None)\nprint(result)   # [1, 2, 3, 4, 9, 10]\n```\n\n## Creating your own iterators\n### The special methods __iter__ and __next__\nThe functions `iter()` and `next()` do no magic on their own: they call **special methods** with double underscores on the object (they are also called \"magic\" or dunder methods — from double underscore). You already know one such method — `__init__`. Iteration needs two more:\n\n- `iter(obj)` calls `obj.__iter__()` — the method must return an iterator;\n- `next(obj)` calls `obj.__next__()` — the method must return the next element or raise `StopIteration`.\n\nSo, to make your class an iterator, it is enough to write these two methods in it:\n\n- `__iter__(self)` — in an iterator it simply returns `self`;\n- `__next__(self)` — computes the next element, updates the state and returns the element; when there are no elements left, it executes `raise StopIteration`.\n\nBlock 7 of the course is entirely devoted to special methods. For now these two are enough.\n\n### Example: a countdown\n\n```python\nclass Countdown:\n    def __init__(self, start):\n        self.current = start          # state: what we will hand out next\n\n    def __iter__(self):\n        return self                   # the iterator returns itself\n\n    def __next__(self):\n        if self.current <= 0:\n            raise StopIteration       # the elements have run out\n        value = self.current\n        self.current -= 1             # move the state\n        return value\n\nfor n in Countdown(3):\n    print(n, end=\" \")    # 3 2 1\nprint()\n\nc = Countdown(2)\nprint(next(c))           # 2\nprint(list(c))           # [1]\nprint(list(c))           # []  — like any iterator, it is single-use\n```\n\nLet's see what happens in `for n in Countdown(3)`: an object is created, `for` calls `iter()` and gets the same object (`return self`), then calls `next()` — `__next__` runs and hands out 3, 2, 1, and on the fourth call it raises `StopIteration`, and the loop ends. A `Countdown` object works everywhere an iterable is needed: in `list()`, `sum()`, `max()`, `zip()`, unpacking.\n\n### An iterator with parameters\nThe state of an iterator can be anything. Here is an iterator that yields numbers from `start` to `stop` with step `step` (like `range`, but with the right bound included):\n\n```python\nclass InclusiveRange:\n    def __init__(self, start, stop, step=1):\n        self.current = start\n        self.stop = stop\n        self.step = step\n\n    def __iter__(self):\n        return self\n\n    def __next__(self):\n        if self.current > self.stop:\n            raise StopIteration\n        value = self.current\n        self.current += self.step\n        return value\n\nprint(list(InclusiveRange(1, 10, 3)))   # [1, 4, 7, 10]\nprint(sum(InclusiveRange(1, 100)))      # 5050\n```\n\n### An infinite iterator\n`__next__` does not have to raise `StopIteration` ever. Then the iterator is infinite, and you have to iterate over it with `break` or by calling `next()` the required number of times:\n\n```python\nclass Cycle:\n    \"\"\"Endlessly repeats the elements of a list in a circle.\"\"\"\n    def __init__(self, items):\n        self.items = items\n        self.index = 0\n\n    def __iter__(self):\n        return self\n\n    def __next__(self):\n        value = self.items[self.index]\n        self.index = (self.index + 1) % len(self.items)\n        return value\n\nturns = Cycle([\"Аня\", \"Боря\", \"Вика\"])\nfor i in range(5):\n    print(next(turns), end=\" \")   # Аня Боря Вика Аня Боря\nprint()\n```\n\nNever pass an infinite iterator to `list()` or `sum()` — the program will hang trying to build an infinite list.\n\n### A reusable collection: a separate iterator class\nAn iterator is single-use. But what if you need an object that, like a list, can be iterated over many times? Then the roles are separated: the **collection** stores the data and in `__iter__` creates a **new** iterator each time, and the iterator is a separate class with its own state.\n\n```python\nclass Team:\n    \"\"\"Collection: stores members, can be iterated over any number of times.\"\"\"\n    def __init__(self, members):\n        self.members = members\n\n    def __iter__(self):\n        return TeamIterator(self.members)   # a new iterator each time\n\n\nclass TeamIterator:\n    \"\"\"Iterator: remembers the position of one particular iteration.\"\"\"\n    def __init__(self, members):\n        self.members = members\n        self.index = 0\n\n    def __iter__(self):\n        return self\n\n    def __next__(self):\n        if self.index >= len(self.members):\n            raise StopIteration\n        value = self.members[self.index]\n        self.index += 1\n        return value\n\n\nteam = Team([\"Аня\", \"Боря\"])\nprint(list(team))    # ['Аня', 'Боря']\nprint(list(team))    # ['Аня', 'Боря'] — from the beginning again\nfor a in team:\n    for b in team:   # two independent iterations at the same time\n        if a != b:\n            print(a, \"-\", b)\n# Аня - Боря\n# Боря - Аня\n```\n\nThe `Team` class has no `__next__` method, so it is not an iterator but an iterable — exactly like a list. The nested loops work correctly because each of them got its own iterator. If `Team.__iter__` returned `self`, the inner loop would \"eat\" all the elements, and the outer loop would end after the first step.\n\nOften, in a collection's `__iter__` you can simply return an iterator of the inner list: `return iter(self.members)`. And in the next lesson you will learn an even shorter way — generators.\n\n## Common mistakes\n- **Forgot `raise StopIteration`.** If `__next__` returns `None` instead of raising the exception when the data runs out, the `for` loop will never end (or will fail with an `IndexError`).\n- **Returned StopIteration instead of raising it.** `return StopIteration` returns the exception class itself as an ordinary value. You need exactly `raise StopIteration`.\n- **The iterator's `__iter__` does not return `self`.** Then `for` over the iterator will not work as expected.\n- **Iterating over an exhausted iterator again.** The result of `map()`, `zip()`, `filter()`, an iterator class — all are single-use. If you need to repeat, save to a list.\n- **`next()` on a list.** `next([1, 2])` — `TypeError`. First `it = iter(lst)`.\n- **An infinite iterator in `list()`.** The program will hang; take elements with `next()` or a loop with `break`.\n\n## Summary\n- The iteration protocol: `iter(obj)` gives an iterator, `next(it)` gives the next element, `StopIteration` means the end. `for`, `list()`, `sum()`, unpacking and much more are built on it.\n- An iterable (a list, a string, a dictionary, `range`) can produce new iterators; an iterator remembers its position, moves only forward and is single-use. `iter(it) is it` for any iterator.\n- `iter(func, sentinel)` calls the function until it gets the stop value — handy for reading input.\n- `next(it, default)` returns `default` instead of raising an exception.\n- Your own iterator is a class with `__iter__` (returns `self`) and `__next__` (returns an element or raises `StopIteration`). For a reusable collection, `__iter__` must create a new iterator each time.\n",
  "tasks": [
   {
    "q": "Create an iterator over a list of words using «iter()». With two calls to «next()», take the first two words, and iterate over the remaining words with a for loop over the same iterator.\n\nInput:\nOne line — words separated by spaces (at least two words).\n\nOutput:\nThree lines:\n1) «Первое: <word>» (first);\n2) «Второе: <word>» (second);\n3) «Остальные: <words separated by spaces>» (the rest) (if no words are left — «Остальные: нет» (none)).\n\nFor example, for the input «один два» the program prints «Первое: один», «Второе: два» and «Остальные: нет».",
    "method": "An iterator remembers its position: after two calls to «next()», the for loop continues from the third element, not from the beginning. If the loop went over the list «words» itself, it would start over."
   },
   {
    "q": "The program receives a list of numbers and prints the first three elements using «next()» with a default value: if there is no element, print the word «нет» (none). Do not use indexes or checks of the list length.\n\nInput:\nOne line — integers separated by spaces (from 1 to 10 numbers).\n\nOutput:\nThree lines — the first, second and third element, or the word «нет» instead of a missing one.",
    "method": "«next(it, default)» returns default when the iterator is exhausted, instead of raising StopIteration. If the line contains one number, the second and third calls will return «нет»."
   },
   {
    "q": "Rewrite a for loop \"manually\", the way Python does it: get an iterator, in a while True loop take elements via «next()», and exit the loop by catching StopIteration. Compute the sum and the number of positive numbers.\n\nInput:\nOne line — integers separated by spaces (from 1 to 100 numbers, each from -1000 to 1000).\n\nOutput:\nOne line: «Сумма: <s>, положительных: <k>» (sum; positive).",
    "method": "This is exactly the iteration protocol: iter() once, next() many times, StopIteration — the end signal. Note that only the next() call is inside try: this way we won't accidentally catch an error from the loop body."
   },
   {
    "q": "A table arrives line by line: the first line is a header with column names separated by «;», then data lines «имя;балл» (name;score). Take the header via «next()» from an iterator over the lines, and process the data with a for loop over the same iterator. Find the participant with the highest score (if tied — the one who appeared first).\n\nInput:\nThe first line contains an integer n (from 1 to 20) — the number of data lines.\nThe second line is the header: two columns separated by «;».\nThen n lines of the form «имя;балл» (name;score; the score is an integer from 0 to 100).\n\nOutput:\nTwo lines:\n1) «Колонки: <first column>, <second column>» (columns);\n2) «Лучший: <name> (<score>)» (best).",
    "method": "One iterator is used in two places: next() takes the header, and for continues from the first data line. This way you need neither the slice lines[1:] nor a \"this is the first line\" flag."
   },
   {
    "q": "Read input lines until the line «стоп» (stop) appears, using the form «iter(input, 'стоп')». Count how many lines were read before «стоп» and find the longest of them (for equal length — the first one).\n\nInput:\nSeveral lines (from 1 to 50) — non-empty words; the last line is «стоп».\n\nOutput:\nTwo lines:\n1) «Строк: <k>» (lines);\n2) «Самая длинная: <line>» (the longest).",
    "method": "«iter(func, sentinel)» calls func() without arguments at each step and stops when the result equals the stop value. The input function is called without arguments, so «iter(input, 'стоп')» is a ready-made iterator over input lines up to the word «стоп»."
   },
   {
    "q": "Create an iterator class «Countdown(start, step)» with the methods «__iter__» (returns self) and «__next__»: it yields start, start - step, start - 2·step, … while the value is greater than zero, and then raises StopIteration. Iterate over the object with a for loop, and then try to iterate over it once more via «list(c)».\n\nInput:\nOne line — two integers start and step separated by a space (start from 1 to 1000, step from 1 to 100).\n\nOutput:\nTwo lines:\n1) all countdown values separated by spaces;\n2) «Повторно: <list(c)>» (again) — the list obtained when iterating over the same object again (printed as a Python list).",
    "method": "The for loop calls iter(c), that is, c.__iter__(), and gets the object itself, and then calls next() until StopIteration. The state is stored in the attribute current, so after the first iteration the iterator is exhausted and iterating again gives an empty list — the iterator is single-use.",
    "starter": "class Countdown:\n    def __init__(self, start, step):\n        self.current = start\n        self.step = step\n\n    def __iter__(self):\n        return self\n\n    def __next__(self):\n        # your code\n        raise StopIteration\n"
   },
   {
    "q": "The turn order in a game: players take turns in a circle endlessly. Create an infinite iterator class «Cycle(items)» that yields the list elements in a circle and never raises StopIteration. Using «next()», get the names of those who make the first k moves.\n\nInput:\nThe first line contains player names separated by spaces (from 1 to 10 names).\nThe second line contains an integer k (from 1 to 30) — the number of moves.\n\nOutput:\nk lines of the form «Ход <number>: <name>» (move), numbered from 1.",
    "method": "The index is incremented modulo the list length, so after the last player the first one comes again. An infinite iterator must not be passed to list() — take exactly the required number of elements from it via next()."
   },
   {
    "q": "Create a reusable collection «Evens(limit)» — even numbers from 0 to limit inclusive. Its «__iter__» method must return a NEW object of a separate iterator class «EvensIterator» (with the methods «__iter__» and «__next__») each time. Then an Evens object can be iterated over as many times as you like.\n\nInput:\nOne line — an integer limit (from 0 to 100).\n\nOutput:\nThree lines:\n1) and 2) — the numbers of the sequence separated by spaces (two iterations over the same object, for example print(*ev) twice);\n3) «Сумма: <sum(ev)>» (sum).",
    "method": "The collection and the iterator are separated: Evens stores only the bound, and EvensIterator remembers the iteration position. Each print(*ev) and sum(ev) calls iter(ev) and gets a fresh iterator, so all three iterations see the full sequence."
   },
   {
    "q": "Create an iterator class «Chunks(items, size)» that yields the list elements in chunks of size items (each chunk is a list; the last one may be shorter). Iterate over it with a for loop and print the chunks.\n\nInput:\nThe first line contains words separated by spaces (from 1 to 30 words).\nThe second line contains an integer size (from 1 to 10).\n\nOutput:\nFor each chunk a line «<number>: <words of the chunk separated by spaces>», numbered from 1. The last line is «Порций: <count>» (chunks).",
    "method": "The state of the iterator is the position pos where the next chunk starts. A slice does not go beyond the bounds of the list, so the last chunk is simply shorter. enumerate() works with any iterable, including our iterator."
   },
   {
    "q": "Merge two lists sorted in ascending order into one sorted list without using sorted() and sort(). Walk through the lists with two iterators and «next(it, None)»: at each step take the smaller of the current elements and advance only its iterator.\n\nInput:\nTwo lines — each contains integers separated by spaces, in non-decreasing order (from 1 to 50 numbers in each line, each from -1000 to 1000).\n\nOutput:\nOne line — all numbers of both lists in non-decreasing order separated by spaces.",
    "method": "Iterators let you walk through two sequences at different speeds: only the one whose element was taken advances. None serves as the \"the list has ended\" marker (the numbers themselves are never None, and 0 is compared via «is not None», not via truthiness). map() is already an iterator; iter() on it returns the same object."
   }
  ],
  "quiz": [
   {
    "q": "What does the loop «for x in obj» do at the very beginning?",
    "o": [
     "Calls len(obj)",
     "Calls iter(obj) and gets an iterator",
     "Copies obj into a list",
     "Calls next(obj)"
    ],
    "e": "First, for gets an iterator via iter(obj), and then calls next() on it many times."
   },
   {
    "q": "How does an iterator signal that the elements have run out?",
    "o": [
     "Returns None",
     "Returns an empty string",
     "Raises the StopIteration exception",
     "Returns False"
    ],
    "e": "The end signal is the StopIteration exception. The for loop catches it by itself and ends."
   },
   {
    "q": "What will this code print?\nit = iter([1, 2, 3])\nnext(it)\nprint(list(it))",
    "o": [
     "[1, 2, 3]",
     "[]",
     "[3]",
     "[2, 3]"
    ],
    "e": "An iterator remembers its position: the first element has already been taken via next(), and list() collects the remaining ones."
   },
   {
    "q": "What will this code print?\nm = map(abs, [-1, -2])\nprint(sum(m), sum(m))",
    "o": [
     "3 3",
     "3 0",
     "0 3",
     "A TypeError"
    ],
    "e": "map() returns an iterator. The first sum() exhausted it, the second gets an empty sequence and gives 0."
   },
   {
    "q": "What will next(it, \"нет\") return if the iterator it is already exhausted?",
    "o": [
     "The string «нет»",
     "None",
     "It will raise StopIteration",
     "The last element once more"
    ],
    "e": "The second argument of next() is a default value that is returned instead of an exception."
   },
   {
    "q": "What happens when calling next([1, 2, 3])?",
    "o": [
     "1 is returned",
     "3 is returned",
     "TypeError: a list is not an iterator",
     "A new iterator is returned"
    ],
    "e": "A list is an iterable but not an iterator. First you need to get an iterator: next(iter(lst))."
   },
   {
    "q": "Which statement is true for any iterator it?",
    "o": [
     "iter(it) is it",
     "len(it) equals the number of elements",
     "it can be iterated over many times",
     "it[0] is the first element"
    ],
    "e": "In an iterator, the __iter__ method returns the object itself, so iter(it) is it is True."
   },
   {
    "q": "How does iter(input, \"конец\") work?",
    "o": [
     "Reads one line and compares it with «конец»",
     "It is an error: iter takes one argument",
     "Yields the letters of the word «конец»",
     "Calls input() again and again, yielding lines until «конец» (end) is read"
    ],
    "e": "The form iter(func, sentinel) calls the function without arguments at each step and stops at the stop value without yielding it."
   },
   {
    "q": "Which two methods does a class need so that its objects are iterators?",
    "o": [
     "__init__ and __next__",
     "__iter__ and __next__",
     "__iter__ and __len__",
     "__next__ and __stop__"
    ],
    "e": "iter() calls __iter__ (in an iterator it returns self), next() calls __next__ (an element or StopIteration)."
   },
   {
    "q": "The collection Team returns self in __iter__, and __next__ moves a shared index. What will go wrong?",
    "o": [
     "Nothing, this is how collections should be made",
     "The object cannot be passed to for",
     "A second iteration (or a nested loop) will not see the elements: the state is shared and already exhausted",
     "Python will raise TypeError when creating the class"
    ],
    "e": "Then the collection itself is a single-use iterator. For a reusable collection, __iter__ must return a new iterator each time."
   }
  ]
 },
 "pya-3-2": {
  "body": "\n## What this lesson is about\nIn the previous lesson you wrote your own iterators — classes with the `__iter__` and `__next__` methods. It works, but it is verbose: you have to keep the state in attributes, remember to `raise StopIteration`, and for a reusable collection you even need a separate class. Python has a much shorter way — **generators**.\n\nIn this lesson:\n\n- **generators** — functions that produce values one at a time and \"freeze\" between them;\n- the **`yield`** statement — how it pauses a function and what happens on the next `next()`;\n- **`yield from`** — how to hand the work over to another generator or iterable;\n- **generator expressions** — a generator written in a single line right inside a function call.\n\n## Generators\n### A function that can pause\nA regular function works like this: it is called — it runs from the beginning to `return` — it returns a result — all local variables disappear. A generator works differently. If the function body contains at least one `yield`, it becomes a **generator function**. Calling it **does not run the body**; instead it returns a **generator object**. A generator is an iterator: you can call `next()` on it and iterate over it in `for`.\n\n```python\ndef count_up_to(n):\n    print(\"старт\")\n    i = 1\n    while i <= n:\n        yield i          # hand out the value and freeze\n        i += 1\n    print(\"финиш\")\n\ngen = count_up_to(3)     # the body has NOT run yet, nothing is printed\nprint(next(gen))         # старт, then 1\nprint(next(gen))         # 2\nprint(next(gen))         # 3\ntry:\n    next(gen)            # финиш, then StopIteration\nexcept StopIteration:\n    print(\"конец\")\n```\n\nProgram output:\n\n```text\nстарт\n1\n2\n3\nфиниш\nконец\n```\n\nLook at what happened. The first `next()` started the body from the beginning and reached `yield i` — the value 1 was handed out, and the function was **frozen** together with all its local variables (`i` = 1) and the place where it stopped. The second `next()` continued execution right after `yield`: `i += 1`, the condition check again, `yield` again. When the body reached the end, Python raised `StopIteration` by itself. You do not need to write it manually in a generator.\n\n### A generator is an iterator\nA generator object fully follows the iteration protocol from the previous lesson:\n\n```python\ndef letters():\n    yield \"a\"\n    yield \"b\"\n    yield \"c\"\n\ng = letters()\nprint(iter(g) is g)      # True — like any iterator\nprint(list(g))           # ['a', 'b', 'c']\nprint(list(g))           # [] — a generator is single-use\nprint(list(letters()))   # ['a', 'b', 'c'] — a new call, a new generator\n```\n\nThis means all the rules of iterators apply here as well: a generator is lazy, moves only forward and gets exhausted. To iterate again, call the generator function once more — you will get a new generator.\n\n### Comparison with an iterator class\nHere is `Countdown` from the previous lesson, rewritten as a generator:\n\n```python\ndef countdown(start):\n    while start > 0:\n        yield start\n        start -= 1\n\nprint(list(countdown(3)))   # [3, 2, 1]\n```\n\nFour lines instead of fifteen. The state is stored in ordinary local variables, and Python creates `__iter__`/`__next__` and `StopIteration` automatically. That is why in practice custom iterators are almost always written as generators, and classes with `__next__` are needed only in rare cases (for example, when the iterator must have additional methods).\n\n## The yield statement\n### yield and return\n`yield value` hands the value out and pauses the function. A generator may contain any number of `yield` statements, including in different branches and loops. But `return` in a generator means **the end**: after it, the next `next()` will raise `StopIteration`.\n\n```python\ndef first_words(text, limit):\n    count = 0\n    for word in text.split():\n        if count == limit:\n            return            # early termination of the generator\n        yield word\n        count += 1\n\nprint(list(first_words(\"раз два три четыре\", 2)))   # ['раз', 'два']\n```\n\nIn a generator, `return` is usually written without a value. (A value after `return` in a generator is not passed to a `for` loop — it is used only in `yield from`, more on that below.)\n\n### Laziness and saving memory\nA generator computes values only when they are requested. Compare:\n\n```python\ndef squares_list(n):\n    result = []\n    for i in range(n):\n        result.append(i * i)\n    return result              # the whole list is in memory\n\ndef squares_gen(n):\n    for i in range(n):\n        yield i * i            # one value at a time\n\nprint(sum(squares_list(1000)))   # 332833500\nprint(sum(squares_gen(1000)))    # 332833500 — the same result\n```\n\nThe result is the same, but `squares_list(10_000_000)` will create a list of ten million numbers, while `squares_gen(10_000_000)` keeps only one number in memory at any moment. Besides, a generator can be stopped early — then the \"extra\" values are never computed at all.\n\n### Infinite generators\nA `while True` loop with `yield` inside is the usual way to describe an infinite sequence. It is safe as long as you take a finite number of elements:\n\n```python\ndef naturals():\n    n = 1\n    while True:\n        yield n\n        n += 1\n\nfor x in naturals():\n    if x * x > 50:\n        break\n    print(x, end=\" \")    # 1 2 3 4 5 6 7\nprint()\n\ndef fibonacci():\n    a, b = 0, 1\n    while True:\n        yield a\n        a, b = b, a + b\n\nfib = fibonacci()\nfor _ in range(10):\n    print(next(fib), end=\" \")   # 0 1 1 2 3 5 8 13 21 34\nprint()\n```\n\n### Generator pipelines\nGenerators are convenient to connect into a chain: each one takes an iterable and produces processed elements. The data flows through the chain one item at a time, and no intermediate list is created at any step.\n\n```python\ndef read_numbers(lines):\n    for line in lines:\n        line = line.strip()\n        if line:                      # skip empty lines\n            yield int(line)\n\ndef only_even(nums):\n    for n in nums:\n        if n % 2 == 0:\n            yield n\n\ndef doubled(nums):\n    for n in nums:\n        yield n * 2\n\nlines = [\"4\", \"\", \"7\", \"10\", \" 3 \"]\npipeline = doubled(only_even(read_numbers(lines)))\nprint(list(pipeline))   # [8, 20]\n```\n\nThis is how large files and data streams are processed: you can pass an open file to `read_numbers`, and the program will not load it into memory entirely.\n\n### A generator instead of an iterator class in a collection\nIn the previous lesson a reusable collection required two classes. With a generator it is enough to write `__iter__` as a generator function: each call to `__iter__` (that is, each `for`) creates a new generator.\n\n```python\nclass Team:\n    def __init__(self, members):\n        self.members = members\n\n    def __iter__(self):\n        for m in self.members:\n            yield m\n\nteam = Team([\"Аня\", \"Боря\"])\nprint(list(team), list(team))   # ['Аня', 'Боря'] ['Аня', 'Боря']\n```\n\nGenerators can also be ordinary methods of a class — for example, a method that produces only part of the data:\n\n```python\nclass Journal:\n    def __init__(self, grades):\n        self.grades = grades          # dictionary name -> grade\n\n    def excellent(self):\n        for name, grade in self.grades.items():\n            if grade == 5:\n                yield name\n\nj = Journal({\"Аня\": 5, \"Боря\": 4, \"Вика\": 5})\nprint(list(j.excellent()))   # ['Аня', 'Вика']\n```\n\n## yield from\n### Delegating to another iterable\nOften a generator has to produce all the elements of some other iterable. You can write a loop:\n\n```python\ndef chain_two(a, b):\n    for x in a:\n        yield x\n    for x in b:\n        yield x\n```\n\nThe construct `yield from object` does the same thing more briefly: it produces all the elements of the object one by one and then continues executing the generator.\n\n```python\ndef chain_two(a, b):\n    yield from a\n    yield from b\n\nprint(list(chain_two([1, 2], \"ab\")))   # [1, 2, 'a', 'b']\n\ndef chain(*iterables):\n    for it in iterables:\n        yield from it\n\nprint(list(chain(range(3), [10], (\"x\", \"y\"))))   # [0, 1, 2, 10, 'x', 'y']\n```\n\nAny iterable can follow `yield from`: a list, a string, a `range`, another generator.\n\n### Recursive generators\nThe main strength of `yield from` shows up in recursion. To \"flatten\" a list of any nesting depth, the generator calls itself for nested lists and passes their elements out through `yield from`:\n\n```python\ndef flatten(items):\n    for item in items:\n        if isinstance(item, list):\n            yield from flatten(item)    # the recursive call produces its elements\n        else:\n            yield item\n\ndata = [1, [2, [3, 4]], [], [[5]], 6]\nprint(list(flatten(data)))   # [1, 2, 3, 4, 5, 6]\n```\n\nWithout `yield from` you would have to write `for x in flatten(item): yield x` — it works the same way, but is longer.\n\nTrees are just as convenient to traverse. Let a tree be given as a dictionary \"node → list of children\":\n\n```python\ntree = {\n    \"корень\": [\"docs\", \"src\"],\n    \"docs\": [\"readme\"],\n    \"src\": [\"main\", \"utils\"],\n}\n\ndef walk(node, depth=0):\n    yield depth, node\n    for child in tree.get(node, []):\n        yield from walk(child, depth + 1)\n\nfor depth, name in walk(\"корень\"):\n    print(\"  \" * depth + name)\n# корень\n#   docs\n#     readme\n#   src\n#     main\n#     utils\n```\n\n### The result of a subgenerator\n`yield from` has one more feature: the expression `yield from gen` **receives the value** that the subgenerator returned via `return`. It is used less often, but it is useful to know:\n\n```python\ndef read_block(items):\n    total = 0\n    for x in items:\n        yield x\n        total += x\n    return total              # the generator's \"return\" value\n\ndef report(items):\n    s = yield from read_block(items)   # produce the elements and receive the return value\n    yield f\"сумма = {s}\"\n\nprint(list(report([2, 3, 5])))   # [2, 3, 5, 'сумма = 10']\n```\n\nA regular `for` ignores the `return` value, while `yield from` takes it. This link between generators will become important in the next lesson, where generators learn to receive values via `send()`.\n\n## Generator expressions\n### A generator in one line\nFor simple cases even a generator function is too much code. A **generator expression** is written in parentheses:\n\n```text\n(expression for variable in iterable)\n(expression for variable in iterable if condition)\n```\n\nIt creates a generator that iterates over the object and computes the expression for each element. If `if condition` is given, elements that fail the check are skipped.\n\n```python\nsquares = (x * x for x in range(5))\nprint(list(squares))          # [0, 1, 4, 9, 16]\n\nevens = (x for x in range(10) if x % 2 == 0)\nprint(list(evens))            # [0, 2, 4, 6, 8]\n```\n\nThis is a full equivalent of a generator function:\n\n```python\ndef evens_gen():\n    for x in range(10):\n        if x % 2 == 0:\n            yield x\n```\n\n### Parentheses inside a function call\nIf a generator expression is the **only argument** of a function, its own parentheses can be omitted. This is how generator expressions are used most often — together with `sum()`, `max()`, `min()`, `any()`, `all()`, `sorted()` and `join()`:\n\n```python\nnums = [3, -1, 4, -1, 5, 9]\nprint(sum(x * x for x in nums))            # 133\nprint(max(abs(x) for x in nums))           # 9\nprint(any(x < 0 for x in nums))            # True\nprint(all(x != 0 for x in nums))           # True\n\nwords = [\"кот\", \"гиппопотам\", \"ёж\"]\nprint(\", \".join(w.upper() for w in words if len(w) > 2))   # КОТ, ГИППОПОТАМ\nprint(sum(1 for w in words if \"о\" in w))   # 2 — counting the matching ones\n```\n\nIf there is more than one argument, the parentheses are required: `sorted((x % 3 for x in nums), reverse=True)`.\n\n### A generator expression is single-use and lazy\nIt is an ordinary generator, so iterating over it again gives nothing, and the computations happen only during iteration:\n\n```python\ng = (x * 10 for x in [1, 2, 3])\nprint(next(g))     # 10\nprint(list(g))     # [20, 30] — continued from where it stopped\nprint(list(g))     # []\n```\n\n`any()` and `all()` combined with a generator expression stop at the first decisive element — the remaining elements are not even computed. This is faster than building a list first.\n\n### Generator expression or map/filter\nA generator expression does the same as `map()` and `filter()`, but is usually easier to read, especially when you need both a transformation and a filter:\n\n```python\nnums = [1, 2, 3, 4, 5]\na = map(lambda x: x * x, filter(lambda x: x % 2 == 1, nums))\nb = (x * x for x in nums if x % 2 == 1)\nprint(list(a), list(b))   # [1, 9, 25] [1, 9, 25]\n```\n\n> A similar notation in square brackets [x * x for x in nums] builds a list right away — this is a list comprehension, covered in block 4. Parentheses give a lazy generator.\n\n## Generator or list: which to choose\n- You need to go through the data **once** (compute a sum, find the maximum, write to a file) — a generator: less memory, and you can stop early.\n- There is a lot of data or the sequence is infinite — only a generator.\n- You need to iterate **several times**, know the length via `len()`, access by index, sort in place — a list (you can get one from a generator: `list(gen)`).\n\n## Common mistakes\n- **Expecting a call to a generator function to run its body.** `count_up_to(3)` prints nothing and computes nothing — it only creates a generator. The body starts running on the first `next()` or in `for`.\n- **Iterating over a generator again.** A second `for` over the same generator produces nothing. Call the function again or save the result into a list.\n- **`len()` of a generator.** A generator has no length: `len(gen)` gives `TypeError`. Count with `sum(1 for _ in gen)` or convert it into a list.\n- **Printing a generator.** `print(gen)` shows `<generator object ... at 0x...>`, not the elements. Use `list(gen)` or `print(*gen)`.\n- **`return value` instead of `yield`.** `return` in a generator ends it; the value will not reach the `for` loop.\n- **`yield` instead of `yield from` for a nested generator.** `yield flatten(item)` produces the generator object itself, not its elements.\n\n## Summary\n- A function with `yield` is a generator function; calling it returns a generator, and the body runs in parts on each `next()`.\n- A generator is an iterator: lazy, single-use; `StopIteration` is raised automatically when the function ends or reaches `return`.\n- `yield from obj` produces all the elements of `obj`; it is especially convenient for recursive generators and for combining sequences; it receives the subgenerator's `return` value.\n- A generator expression `(expr for x in it if cond)` is a one-line generator; as the only argument of a function its parentheses can be omitted.\n- In the next lesson you will learn how to pass values into a running generator: `send()`, `throw()` and `close()`.\n",
  "tasks": [
   {
    "q": "Write a generator function «countdown(n)» that uses yield to produce the numbers n, n-1, …, 1. Print them separated by spaces, and then the sum from a second, separate call of the generator.\n\nInput:\nOne line — an integer n (from 1 to 100).\n\nOutput:\nTwo lines:\n1) the numbers from n down to 1 separated by spaces;\n2) «Сумма: <s>» (sum).",
    "method": "A function with yield returns a generator when called; print(*...) and sum() iterate over it to the end. A generator is single-use, so for the sum we call countdown(n) once more and get a new generator.",
    "starter": "def countdown(n):\n    # your code\n    yield n\n"
   },
   {
    "q": "Write a generator «squares(a, b)» that produces the squares of all integers from a to b inclusive. Print the list of squares and the number of squares greater than 50.\n\nInput:\nOne line — two integers a and b separated by a space (-100 ≤ a ≤ b ≤ 100).\n\nOutput:\nTwo lines:\n1) the squares separated by spaces in order from a to b;\n2) «Больше 50: <k>» (greater than 50).",
    "method": "The generator computes the squares one at a time, when they are requested. The state (the loop variable x) is preserved between next() calls inside the frozen function."
   },
   {
    "q": "Write an infinite generator «fibonacci()» that produces the Fibonacci numbers 0, 1, 1, 2, 3, 5, … (while True and yield). Print all Fibonacci numbers not greater than m: iterate over the generator with a for loop and leave it with break.\n\nInput:\nOne line — an integer m (from 0 to 10**12).\n\nOutput:\nTwo lines:\n1) the Fibonacci numbers not greater than m, separated by spaces;\n2) «Количество: <k>» (count).",
    "method": "An infinite generator is safe as long as the consumer decides when to stop. After break the generator is simply no longer used, and no extra numbers are computed."
   },
   {
    "q": "Write a generator «clean_lines(lines)» that receives a list of strings and produces them without spaces at the edges (strip), skipping empty lines and comments (lines that start with «#» after strip). Print the resulting lines, numbering them.\n\nInput:\nThe first line contains an integer n (from 1 to 30).\nThen n lines of arbitrary text (lines may be empty or consist of spaces).\n\nOutput:\nFor each remaining line — «<number>. <line>», numbering from 1. The last line — «Итого: <k>» (total).",
    "method": "continue inside a generator simply moves on to the next line without producing anything. A generator can be passed to enumerate(), like any iterable."
   },
   {
    "q": "Build a pipeline of three generators: «parse(words)» turns strings into integers, «positive(nums)» lets through only numbers greater than zero, «squared(nums)» produces squares. Print the sum of the squares of the positive numbers and the maximum of the squares (with a separate run of the pipeline).\n\nInput:\nOne line — integers separated by spaces (from 1 to 100 numbers, each from -1000 to 1000).\n\nOutput:\nTwo lines:\n1) «Сумма: <s>» (sum);\n2) «Максимум: <m>» (maximum) (if there are no positive numbers, print «Максимум: нет» (none)).",
    "method": "Each generator takes an iterable and is one itself, so they can be nested inside each other. Values pass through the whole chain one at a time. The pipeline is single-use, so it is built again for the maximum. max(..., default=...) returns default for an empty sequence."
   },
   {
    "q": "Write a generator «chain(*iterables)» that uses «yield from» to produce all elements of all the given objects in a row. Read k lines, split each into words and pass the word lists to chain. Print all the words separated by spaces and the total length of all the words (via the same chain).\n\nInput:\nThe first line contains an integer k (from 1 to 10).\nThen k lines — words separated by spaces (from 1 to 10 words in each line).\n\nOutput:\nTwo lines:\n1) all the words in order separated by spaces;\n2) «Букв: <n>» (letters) — the total length of all the words.",
    "method": "«yield from it» produces all the elements of it in turn — it is a short form of the loop «for x in it: yield x». The asterisk in the call chain(*groups) unpacks the list of lists into separate arguments."
   },
   {
    "q": "A folder structure is given as «parent child» pairs. Write a recursive generator «walk(node, depth)» that produces (depth, node) pairs: first the node itself, then, through «yield from walk(child, depth + 1)», all descendants of each child in the order they appear in the input. Print the tree with an indent of two spaces per level.\n\nInput:\nThe first line contains the name of the root.\nThe second line contains an integer n (from 0 to 30) — the number of pairs.\nThen n lines «parent child» (two names separated by a space; every name except the root appears as a child exactly once; there are no cycles).\n\nOutput:\nAll nodes of the tree in traversal order: each on its own line, with an indent of 2·depth spaces. The last line — «Глубина: <d>» (depth) — the greatest depth (the root has depth 0).",
    "method": "A recursive generator first gives out its own node, and then \"pours\" out everything the generators for the children produce. Without yield from you would have to write a nested loop «for item in walk(...): yield item»."
   },
   {
    "q": "Using only generator expressions inside sum(), max(), any() and join() (without explicit for loops with append), compute from a list of words:\n- how many words are longer than 3 letters;\n- the length of the longest word;\n- whether there is a word starting with a capital letter;\n- the words containing the letter «а», in uppercase, separated by a comma and a space.\n\nInput:\nOne line — words separated by spaces (from 1 to 50 words).\n\nOutput:\nFour lines:\n1) «Длинных: <k>» (long ones);\n2) «Максимальная длина: <m>» (maximum length);\n3) «Есть с заглавной: Да» or «Есть с заглавной: Нет» (there is one with a capital letter: yes / no);\n4) «С буквой а: <words>» (with the letter а) (if there are none — «С буквой а: нет» (none)).",
    "method": "When a generator expression is the only argument of a function, extra parentheses are not needed. sum(1 for ...) is a common way to count matching elements. any() stops at the first True. The letter «а» here is the Russian (Cyrillic) one."
   },
   {
    "q": "Create a class «Grid» — a rectangular table of numbers. Make the «__iter__» method a generator that uses «yield from» to produce all the numbers row by row (then the table can be iterated many times), and make a generator method «column(j)» that produces the numbers of column j from top to bottom.\n\nInput:\nThe first line contains two integers r and c (from 1 to 10) — the number of rows and columns.\nThen r lines of c integers separated by spaces (each from -100 to 100).\nThe last line contains an integer j (from 0 to c-1) — the column number.\n\nOutput:\nThree lines:\n1) all numbers of the table row by row separated by spaces;\n2) «Сумма: <sum of all numbers>» (sum);\n3) «Столбец <j>: <numbers of the column separated by spaces>» (column).",
    "method": "If __iter__ is a generator function, each iteration over the object (print(*grid), sum(grid)) calls it again and gets a new generator, so the class is reusable without a separate iterator class. column(j) is an ordinary generator method."
   },
   {
    "q": "Write a generator «windows(nums, k)» that produces all \"windows\" — tuples of k consecutive numbers of the list (the first window starts at position 0, then at position 1, and so on). Use a generator expression to find the window with the greatest sum.\n\nInput:\nThe first line contains integers separated by spaces (from 1 to 100 numbers, each from -1000 to 1000).\nThe second line contains an integer k (from 1 to the number of numbers).\n\nOutput:\nLines «<window>: <sum>» for each window in order (a window is printed as a Python tuple). The last line — «Максимальная сумма: <s>» (maximum sum).",
    "method": "The generator produces windows one at a time without creating a list of all windows. To find the maximum the generator is called again, and the generator expression turns each window into its sum. A one-element tuple is printed with a comma: (5,)."
   }
  ],
  "quiz": [
   {
    "q": "What does calling a function whose body contains yield return?",
    "o": [
     "The first value of yield",
     "A list of all values",
     "A generator object; the body has not run yet",
     "None"
    ],
    "e": "Calling a generator function only creates a generator. The body starts running on the first next()."
   },
   {
    "q": "What will the code print?\ndef g():\n    yield 1\n    yield 2\nx = g()\nprint(next(x), next(x))",
    "o": [
     "1 2",
     "1 1",
     "2 2",
     "Error"
    ],
    "e": "Each next() continues execution from the place of the last yield, so we get 1 and then 2."
   },
   {
    "q": "What happens to a generator's local variables between next() calls?",
    "o": [
     "They are reset",
     "They are preserved together with the stopping point",
     "They become global",
     "They are deleted by the garbage collector"
    ],
    "e": "The generator is \"frozen\" entirely: the variables and the execution point are preserved until the next next()."
   },
   {
    "q": "What will the code print?\ndef g():\n    yield 1\n    return\n    yield 2\nprint(list(g()))",
    "o": [
     "[1, 2]",
     "[1, None]",
     "[]",
     "[1]"
    ],
    "e": "return in a generator ends it: the next next() raises StopIteration, and yield 2 is never reached."
   },
   {
    "q": "What will the code print?\ngen = (x * 2 for x in [1, 2, 3])\nprint(list(gen), list(gen))",
    "o": [
     "[2, 4, 6] [2, 4, 6]",
     "[2, 4, 6] []",
     "[] [2, 4, 6]",
     "Error"
    ],
    "e": "A generator expression is an ordinary generator, and it is single-use: the second list() gets an empty sequence."
   },
   {
    "q": "How does «yield from items» differ from «yield items»?",
    "o": [
     "No difference",
     "yield from ends the generator",
     "yield from works only with lists",
     "yield from produces the elements of items one by one, while yield items produces the whole object itself"
    ],
    "e": "yield from is a short form of the loop for x in items: yield x. And yield items hands out the object itself as a single value."
   },
   {
    "q": "What will the code print?\ndef flat(a):\n    for x in a:\n        if isinstance(x, list):\n            yield from flat(x)\n        else:\n            yield x\nprint(list(flat([1, [2, [3]]])))",
    "o": [
     "[1, [2, [3]]]",
     "[1, 2, [3]]",
     "[1, 2, 3]",
     "Recursion error"
    ],
    "e": "A recursive generator with yield from flattens nested lists of any depth."
   },
   {
    "q": "Which notation is correct?",
    "o": [
     "sum(x for x in nums)",
     "sum(x for x in nums, 0) without parentheses",
     "sum[x for x in nums]",
     "sum(for x in nums: x)"
    ],
    "e": "A single argument that is a generator expression can be written without extra parentheses. With several arguments, parentheses around it are required."
   },
   {
    "q": "What happens with len(x for x in range(5))?",
    "o": [
     "5",
     "0",
     "TypeError: a generator has no length",
     "None"
    ],
    "e": "A generator does not know in advance how many elements it will produce, so len() cannot be applied to it. You can count like this: sum(1 for _ in gen)."
   },
   {
    "q": "When is a generator better than a list?",
    "o": [
     "When you need to access elements by index many times",
     "When there is a lot of data and you need to go through it once",
     "When you need to know the length in advance",
     "When you need to sort the data in place"
    ],
    "e": "A generator keeps one value in memory at a time and can stop early. For repeated access, indexes and len() you need a list."
   }
  ]
 }
});
