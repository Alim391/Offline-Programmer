addTranslations("en", {
 "pyj-10-2": {
  "body": "## Tuples: what we already know and what we'll learn\nIn the previous lesson you met **tuples** — the `tuple` type. A tuple is similar to a list: it is an ordered sequence of values, its elements have indexes, a tuple can be sliced and iterated with a `for` loop. The main difference is that a tuple is **immutable**: once it is created, you cannot replace, add or remove an element.\n\n```python\npoint = (3, 7)\ncolors = (\"красный\", \"зелёный\", \"синий\")\none = (5,)            # a tuple of one element — the comma is required\nprint(colors[0])      # красный\nprint(colors[-1])     # синий\nprint(colors[1:])     # ('зелёный', 'синий')\n```\n\nIn this lesson we'll look at what else tuples can do:\n\n- **membership testing** — whether a value is in a tuple (`in`, `not in`);\n- **unpacking** — how to spread the elements of a tuple into variables in a single line;\n- **the `count()` method** — how many times a value occurs in a tuple;\n- **the `index()` method** — at which position a value first appears;\n- **differences between lists and tuples** — when to choose a list and when a tuple.\n\n## Membership testing\nYou have already used the `in` and `not in` operators with strings and lists. They work exactly the same way with tuples: `x in t` returns `True` if among the elements of tuple `t` there is a value **equal** to `x`, otherwise `False`. The `not in` operator gives the opposite answer.\n\n```python\nvowels = (\"а\", \"е\", \"ё\", \"и\", \"о\", \"у\", \"ы\", \"э\", \"ю\", \"я\")\nprint(\"о\" in vowels)       # True\nprint(\"б\" in vowels)       # False\nprint(\"б\" not in vowels)   # True\n\nsizes = (36, 38, 40, 42)\nprint(40 in sizes)         # True\nprint(41 in sizes)         # False\n```\n\nThe comparison is by value, as with the `==` operator. That is why `2 in (1, 2.0, 3)` gives `True`: the number `2` is equal to `2.0`. But the string `\"2\"` is not equal to the number `2`:\n\n```python\nprint(2 in (1, 2.0, 3))    # True — 2 == 2.0\nprint(\"2\" in (1, 2, 3))    # False — a string is not equal to a number\n```\n\n### A tuple of allowed values\nThe most common use is checking whether a value belongs to a known set of options. Instead of a long chain of `or`, you write a single `in`:\n\n```python\nanswer = input()           # the user entered: да\nif answer == \"да\" or answer == \"yes\" or answer == \"y\":\n    print(\"Принято\")\n\nif answer in (\"да\", \"yes\", \"y\"):     # the same, but shorter\n    print(\"Принято\")\n```\n\nSuch a set of options is usually written as a tuple: it must not change while the program runs, and a tuple emphasizes that. It can be moved into a \"constant\" — a variable whose name is written in capital letters:\n\n```python\nWEEKEND = (\"сб\", \"вс\")\nday = \"вс\"\nif day in WEEKEND:\n    print(\"Выходной\")      # Выходной\nelse:\n    print(\"Рабочий день\")\n```\n\n### in checks elements, not parts of elements\nAn important difference from strings: for a string, `in` looks for a **substring**, while for a tuple it looks for a **whole element**.\n\n```python\nprint(\"кот\" in \"котёнок\")              # True — a substring\nprint(\"кот\" in (\"котёнок\", \"пёс\"))     # False — there is no such element\nprint(\"кот\" in (\"кот\", \"пёс\"))         # True\n```\n\nIf a tuple contains other tuples (or lists), `in` compares whole nested elements:\n\n```python\npairs = ((1, 2), (3, 4))\nprint((3, 4) in pairs)     # True\nprint(3 in pairs)          # False — the elements here are pairs, not numbers\n```\n\n### in inside a loop\nMembership testing combines nicely with a loop: for example, to count the vowels in a word.\n\n```python\nVOWELS = (\"а\", \"е\", \"ё\", \"и\", \"о\", \"у\", \"ы\", \"э\", \"ю\", \"я\")\nword = \"программирование\"\ncount = 0\nfor ch in word:\n    if ch in VOWELS:\n        count += 1\nprint(count)               # 7\n```\n\n## Tuple unpacking\n**Unpacking** is an assignment in which the elements of a tuple are spread into several variables in one line. On the left you write the variables separated by commas, on the right — the tuple:\n\n```python\npoint = (3, 7)\nx, y = point\nprint(x)       # 3\nprint(y)       # 7\n\nperson = (\"Анна\", 25, \"Москва\")\nname, age, city = person\nprint(name, age, city)     # Анна 25 Москва\n```\n\nThe first variable gets the element with index 0, the second — the one with index 1, and so on. It is the same as writing `name = person[0]`, `age = person[1]`, `city = person[2]`, but shorter and clearer.\n\n### Multiple assignment is also tuples\nYou already wrote `a, b = 1, 2` in the lesson about variables. Now we can explain how it works. On the right there is `1, 2` — and **it's the comma that creates a tuple**, the parentheses are optional. So on the right there is the tuple `(1, 2)`, and Python unpacks it:\n\n```python\nt = 1, 2\nprint(t)           # (1, 2)\nprint(type(t))     # <class 'tuple'>\n\na, b = 1, 2        # on the right is the tuple (1, 2), it gets unpacked\nprint(a, b)        # 1 2\n```\n\nThis is also where the famous swap without a temporary variable comes from. First Python evaluates the right-hand side and creates the tuple `(b, a)` from the **old** values, and then unpacks it into `a` and `b`:\n\n```python\na = 10\nb = 20\na, b = b, a\nprint(a, b)        # 20 10\n```\n\nYou can \"rotate\" more values this way too:\n\n```python\na, b, c = \"x\", \"y\", \"z\"\na, b, c = b, c, a\nprint(a, b, c)     # y z x\n```\n\n### The number of variables must match\nThere must be exactly as many variables on the left as there are elements in the tuple. Otherwise you get a `ValueError`:\n\n```python\nx, y = (1, 2, 3)\n# ValueError: too many values to unpack (expected 2)\n\nx, y, z = (1, 2)\n# ValueError: not enough values to unpack (expected 3, got 2)\n```\n\nYou can unpack not only tuples but any sequence: lists, strings, the result of `split()`. You have already done this: `a, b = input().split()`.\n\n```python\nfirst, second = [10, 20]\nprint(first + second)      # 30\nc1, c2, c3 = \"кот\"\nprint(c3, c2, c1)          # т о к\n```\n\n### Starred unpacking\nIf there are more elements than variables and the \"extra\" ones need to be collected together, put an asterisk `*` before one of the variables. That variable takes **all the remaining** elements and becomes a **list**:\n\n```python\nfirst, *rest = (1, 2, 3, 4, 5)\nprint(first)       # 1\nprint(rest)        # [2, 3, 4, 5]\n\n*start, last = (1, 2, 3, 4, 5)\nprint(start)       # [1, 2, 3, 4]\nprint(last)        # 5\n\nhead, *middle, tail = (\"a\", \"b\", \"c\", \"d\")\nprint(head, tail)  # a d\nprint(middle)      # ['b', 'c']\n```\n\nOnly **one** variable can have an asterisk. If there are no \"extra\" elements, the starred variable gets an empty list:\n\n```python\na, *b = (7,)\nprint(a, b)        # 7 []\n```\n\nThis is very handy for parsing a line that starts with a name followed by any number of numbers:\n\n```python\nname, *marks = \"Иван 5 4 4 5\".split()\nprint(name)        # Иван\nprint(marks)       # ['5', '4', '4', '5']\nprint(len(marks))  # 4\n```\n\n### Unneeded values: the _ variable\nSometimes you don't need all the elements of a tuple. By convention, an unneeded value is assigned to a variable named `_` (underscore). It is an ordinary variable, but its name tells the reader: \"we don't care about this value\".\n\n```python\nrecord = (\"Пётр\", 31, \"инженер\")\nname, _, job = record\nprint(name, job)       # Пётр инженер\n\nfirst, *_ = (9, 8, 7, 6)\nprint(first)           # 9\n```\n\n### Unpacking in a for loop\nData is often stored as a **list of tuples**: each tuple is one record (for example, a name and a score). In a `for` loop each tuple can be unpacked right away:\n\n```python\nresults = [(\"Анна\", 87), (\"Борис\", 92), (\"Вера\", 78)]\nfor name, score in results:\n    print(f\"{name}: {score}\")\n# Анна: 87\n# Борис: 92\n# Вера: 78\n```\n\nThe line `for name, score in results:` means: take the next element of the list (a tuple) and unpack it into `name` and `score`. Without unpacking you would have to write `item[0]` and `item[1]`, which is harder to read.\n\nSuch a list of tuples is easy to build from input:\n\n```python\nresults = []\nfor i in range(3):\n    name, score = input().split()\n    results.append((name, int(score)))   # note the double parentheses\nprint(results)\n# with the input «Анна 87», «Борис 92», «Вера 78»:\n# [('Анна', 87), ('Борис', 92), ('Вера', 78)]\n```\n\nThe double parentheses in `append((name, int(score)))` are necessary: the outer ones are the method call parentheses, the inner ones create a tuple. `append(name, score)` raises an error — the method takes one argument.\n\n### Nested unpacking\nIf a tuple contains a nested tuple, you can repeat its \"shape\" on the left:\n\n```python\nstudent = (\"Ольга\", (5, 4, 5))\nname, (m1, m2, m3) = student\nprint(name, m2)        # Ольга 4\n```\n\n## The count() method\nA tuple is immutable, so it has only two methods — `count()` and `index()`. Both of them only **read** the tuple. You have already seen methods with these names on strings and lists, and they work the same way.\n\nThe `count(x)` method returns **how many times** the value `x` occurs in the tuple. If there is no such value, the result is `0` — there is no error.\n\n```python\nmarks = (5, 4, 5, 3, 5, 4)\nprint(marks.count(5))      # 3\nprint(marks.count(4))      # 2\nprint(marks.count(2))      # 0 — there are no twos\n```\n\nLike `in`, the method compares whole values, by equality:\n\n```python\nwords = (\"да\", \"нет\", \"да\", \"Да\")\nprint(words.count(\"да\"))   # 2 — \"Да\" with a capital letter is a different string\npairs = ((1, 2), (2, 1), (1, 2))\nprint(pairs.count((1, 2))) # 2\n```\n\n### Examples of using count()\nChecking whether a particular value repeats, or finding out whether all elements are the same:\n\n```python\nvotes = (\"за\", \"против\", \"за\", \"за\")\nyes = votes.count(\"за\")\nno = votes.count(\"против\")\nprint(f\"За: {yes}, против: {no}\")   # За: 3, против: 1\nif yes > no:\n    print(\"Принято\")                 # Принято\n\nt = (7, 7, 7)\nprint(t.count(t[0]) == len(t))       # True — all elements are the same\n```\n\nTo count each value only once, iterate over the elements and remember the ones already processed in a list:\n\n```python\ncolors = (\"red\", \"blue\", \"red\", \"green\", \"blue\", \"red\")\ndone = []\nfor c in colors:\n    if c not in done:\n        done.append(c)\n        print(c, colors.count(c))\n# red 3\n# blue 2\n# green 1\n```\n\n## The index() method\nThe `index(x)` method returns the **index of the first occurrence** of the value `x` in the tuple:\n\n```python\ndays = (\"пн\", \"вт\", \"ср\", \"чт\", \"пт\", \"сб\", \"вс\")\nprint(days.index(\"ср\"))    # 2\nprint(days.index(\"вс\"))    # 6\n\nt = (4, 8, 4, 8)\nprint(t.index(8))          # 1 — the first occurrence\n```\n\nAs usual, indexes start at zero. If you need a \"human\" number (starting at one), add 1: `days.index(\"ср\") + 1` gives `3`.\n\n### If the value is missing — an error\nUnlike `count()`, the `index()` method **raises an error** if the value is not in the tuple:\n\n```python\ndays = (\"пн\", \"вт\", \"ср\")\nprint(days.index(\"вс\"))\n# ValueError: tuple.index(x): x not in tuple\n```\n\nThat is why before calling `index()` you first check for the value with `in`:\n\n```python\nday = \"вс\"\nif day in days:\n    print(days.index(day))\nelse:\n    print(\"Нет такого дня\")    # Нет такого дня\n```\n\n### Searching from a given position\n`index()` has optional parameters: `index(x, start)` searches for `x` starting at index `start`, and `index(x, start, stop)` searches only in the range from `start` to `stop` (not including `stop`), as in a slice. The index found is still counted from the beginning of the tuple.\n\n```python\nt = (\"a\", \"b\", \"a\", \"c\", \"a\")\nprint(t.index(\"a\"))        # 0\nprint(t.index(\"a\", 1))     # 2 — the search starts at index 1\nprint(t.index(\"a\", 3))     # 4\nprint(t.index(\"c\", 1, 4))  # 3\n```\n\nThis way you can find the **second** occurrence: start searching right after the first one.\n\n```python\nfirst = t.index(\"a\")\nsecond = t.index(\"a\", first + 1)\nprint(first, second)       # 0 2\n```\n\nTo avoid an error, before searching for the second occurrence check that the value occurs at least twice: `t.count(\"a\") >= 2`.\n\n## Differences between lists and tuples\nLists and tuples are very similar: both are ordered, store elements of any type, allow duplicates, support indexes, slices, `len()`, `in`, `+`, `*` and iteration with a loop. The differences come from one key property — **mutability**.\n\n### Mutability\nA list can be changed \"in place\", a tuple cannot:\n\n```python\nlst = [1, 2, 3]\nlst[0] = 100\nlst.append(4)\nprint(lst)         # [100, 2, 3, 4]\n\ntup = (1, 2, 3)\ntup[0] = 100\n# TypeError: 'tuple' object does not support item assignment\ntup.append(4)\n# AttributeError: 'tuple' object has no attribute 'append'\n```\n\nIf you do need a \"modified\" tuple, you create a **new** tuple from parts of the old one. Note `(99,)` — that is a tuple of one element:\n\n```python\nt = (1, 2, 3, 4)\nt = t[:2] + (99,) + t[3:]\nprint(t)           # (1, 2, 99, 4)\n```\n\nAnother way is to turn the tuple into a list, change the list and turn it back:\n\n```python\nt = (3, 1, 2)\nlst = list(t)\nlst.sort()\nt = tuple(lst)\nprint(t)           # (1, 2, 3)\n```\n\n### Methods\nA list has many methods that change it: `append()`, `extend()`, `insert()`, `remove()`, `pop()`, `clear()`, `sort()`, `reverse()`. A tuple has none of them — only `count()` and `index()`, which change nothing.\n\n### Immutability is \"shallow\"\nA tuple doesn't allow its elements to be replaced. But if an element is a mutable object, such as a list, that list itself can be changed:\n\n```python\nt = (\"Анна\", [5, 4])\nt[1].append(3)\nprint(t)           # ('Анна', [5, 4, 3])\nt[1] = [1]         # TypeError — an element cannot be replaced\n```\n\nSo for truly \"immutable records\" it is better to store immutable values inside a tuple: numbers, strings, other tuples.\n\n### Tuples can be used where immutability is required\nSome Python constructs accept only immutable values. For example, an element of a **set** (the next lesson) can be a tuple, but not a list. This is another reason tuples exist.\n\n### Speed and memory\nA tuple takes up slightly less memory than a list with the same elements and is created a bit faster: Python knows its size will never change. In small programs the difference is unnoticeable, so choose the type by meaning, not for speed.\n\n### When to choose which\n- **A list** — when the data set will change: we add items to a shopping cart, remove completed tasks, sort results. A list usually holds elements **of the same kind**: all the marks, all the names.\n- **A tuple** — when the set is fixed: the coordinates of a point `(x, y)`, a date `(2024, 5, 17)`, a color `(255, 128, 0)`, the days of the week, allowed answer options. A tuple often holds **different** fields of one record: name, age, city.\n\n```python\nWEEK = (\"пн\", \"вт\", \"ср\", \"чт\", \"пт\", \"сб\", \"вс\")   # never changes — a tuple\ntasks = [\"купить хлеб\", \"позвонить маме\"]           # will change — a list\ntasks.append(\"сделать уроки\")\nperson = (\"Анна\", 25, \"Москва\")                     # one record — a tuple\npeople = [person, (\"Борис\", 30, \"Казань\")]          # many records — a list of tuples\n```\n\n> A tuple protects data from accidental changes: if something must not change, store it in a tuple.\n\n## Common mistakes\n- **The number of variables doesn't match when unpacking.** `a, b = (1, 2, 3)` raises a `ValueError`. Either add variables or use an asterisk: `a, *b = (1, 2, 3)`.\n- **Expecting the starred variable to be a tuple.** After `first, *rest = (1, 2, 3)`, `rest` holds the **list** `[2, 3]`.\n- **Calling `index()` for a missing value.** Check `x in t` first, otherwise you get a `ValueError`.\n- **Confusing `in` for a string and for a tuple.** `\"кот\" in (\"котёнок\",)` is `False`: a tuple is searched for a whole element, not a substring.\n- **Trying to change a tuple.** `t[0] = 1`, `t.append(1)`, `t.sort()` are errors. Create a new tuple or use a list.\n- **Forgetting the comma in a one-element tuple.** `t + (5)` is an error because `(5)` is just a number. You need `t + (5,)`.\n- **Writing `append(a, b)` instead of `append((a, b))`** when you want to add a pair tuple to a list.\n\n## Practical tips\n- Store a set of allowed options as a constant tuple and check with `in`: `if cmd in (\"start\", \"stop\"):`.\n- For records with several fields, use tuples and unpacking: `name, age = person` reads better than `person[0]`, `person[1]`.\n- A list of tuples + unpacking in the loop `for name, score in results:` is one of the most common techniques in real code.\n- Position number \"starting at one\": `t.index(x) + 1`.\n- Second occurrence: `t.index(x, t.index(x) + 1)`, but only if `t.count(x) >= 2`.\n- Swapping and \"rotating\" values in one line: `a, b = b, a`.",
  "tasks": [
   {
    "q": "Read a set of words and store it in a tuple. Then read one more word and check whether it is in the tuple.\n\nInput:\nThe first line contains 1 to 20 words separated by spaces.\nThe second line contains one word.\n\nOutput:\nPrint «Да» (yes) if the word from the second line is among the words of the first line, otherwise «Нет» (no).",
    "method": "tuple() turns the list from split() into a tuple. The in operator checks whether there is a value equal to w among the elements of the tuple. Whole words are compared, not parts of words: «кот» will not be found in the tuple («котёнок»,)."
   },
   {
    "q": "The program defines a tuple of weekend days WEEKEND = (\"сб\", \"вс\"). Read the abbreviated name of a day of the week and determine whether it is a weekend day or a working day.\n\nInput:\nOne line — the abbreviated day name: пн, вт, ср, чт, пт, сб or вс (Mon … Sun).\n\nOutput:\nPrint «Выходной» (day off) if the day is in the WEEKEND tuple, otherwise «Рабочий день» (working day).",
    "method": "A set of options that doesn't change is conveniently stored as a constant tuple. A single in operator replaces the chain day == \"сб\" or day == \"вс\"."
   },
   {
    "q": "Read the coordinates of a point, store them in a tuple, and then unpack the tuple into variables x and y. Determine where the point is: in which quadrant or on an axis.\n\nInput:\nOne line — two integers x and y separated by a space (from -1000 to 1000).\n\nOutput:\nOne line: «Начало координат» (origin) if both coordinates are 0; «На оси» (on an axis) if exactly one of them is 0; otherwise the quadrant number: «1» (x > 0, y > 0), «2» (x < 0, y > 0), «3» (x < 0, y < 0) or «4» (x > 0, y < 0).",
    "method": "The tuple (x, y) is a natural way to store a point. The statement x, y = point spreads its elements into variables: x gets point[0], y gets point[1]. Then comes an ordinary if/elif chain where the special cases with zeros are checked first."
   },
   {
    "q": "You are given a student's marks. Store them in a tuple and use the count() method to count how many 5s, 4s, 3s and 2s the student received.\n\nInput:\nOne line — 1 to 30 marks (integers from 2 to 5) separated by spaces.\n\nOutput:\nFour lines in the format «mark: count» — first for 5, then for 4, 3 and 2.",
    "method": "The count(x) method returns how many times x occurs in the tuple and gives 0 if the value is missing — there is no error. The marks don't need to be converted to numbers: we compare strings with strings. Iterating over the tuple (\"5\", \"4\", \"3\", \"2\") sets the output order."
   },
   {
    "q": "The program defines a tuple of the days of the week DAYS = (\"пн\", \"вт\", \"ср\", \"чт\", \"пт\", \"сб\", \"вс\"). Read the abbreviated name of a day and print its number in the week (Monday is 1). If there is no such day, print «Ошибка» (error).\n\nInput:\nOne line — one word.\n\nOutput:\nOne integer from 1 to 7 — the day number, or the word «Ошибка».",
    "method": "index() returns the index of the first occurrence, counting from zero, so we add 1. If the value is not in the tuple, index() raises ValueError, so we first check for it with the in operator."
   },
   {
    "q": "You are given three words a, b and c and a number k. Perform a \"left rotation\" k times: a gets the value of b, b gets the value of c, c gets the value of a. Use multiple assignment (tuple unpacking) without temporary variables.\n\nInput:\nThe first line contains three words separated by spaces.\nThe second line contains an integer k (from 0 to 100).\n\nOutput:\nOne line — the values of a, b, c after k rotations, separated by spaces.\n\nExample: for the words «раз два три» and k = 1 the answer is «два три раз».",
    "method": "In a, b, c = b, c, a a tuple of the old values is created on the right, and only then is it unpacked into the variables. So no values are lost and no temporary variable is needed. After three rotations everything is back in place."
   },
   {
    "q": "A line contains a student's name followed by their marks. Parse the line with starred unpacking: the name goes into one variable, all the marks into another. Print the name, the number of marks and the average mark rounded to 1 decimal place with the round() function.\n\nInput:\nOne line — a name (one word) and 1 to 20 marks (integers from 1 to 5) separated by spaces.\n\nOutput:\nOne line in the format «Имя: N оценок, средний балл S» (Name: N marks, average mark S), where N is the number of marks and S is the result of round(average, 1).",
    "method": "In name, *marks the first part goes into name, and all the others are collected into the list marks (a starred variable is always a list). We compute the sum in a loop, converting each mark to int, and len(marks) gives the count."
   },
   {
    "q": "You are given the results of competition participants. Store each result as a tuple (name, points) in a list, then, iterating over the list with unpacking, find the winner — the participant with the most points. If there are several such participants, the winner is the one listed first.\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nEach of the next n lines contains a participant's name (one word) and their points (an integer from 0 to 1000) separated by a space.\n\nOutput:\nOne line — the winner's name and points separated by a space.",
    "method": "Each record is a tuple (name, points); note the double parentheses in append((name, int(score))). The initial \"best\" result is the first record, unpacked into two variables. In the loop for name, score in results each pair is unpacked right away. The strict comparison > keeps the participant listed first as the winner."
   },
   {
    "q": "You are given a set of words and a word to search for. Print the positions (starting from 1) of the first and second occurrences of the search word. If the word occurs fewer than two times, print «Нет» (no). Use the tuple methods count() and index().\n\nInput:\nThe first line contains 1 to 30 words separated by spaces.\nThe second line contains the word to search for.\n\nOutput:\nTwo integers separated by a space — the positions of the first and second occurrences, or the word «Нет».",
    "method": "count() first checks that there are at least two occurrences — otherwise index() would raise ValueError. index(w) finds the first occurrence, and index(w, first + 1) searches starting from the next position. Indexes are counted from zero, so we add 1 to get positions."
   },
   {
    "q": "A tuple cannot be changed, but you can create a new one. You are given a tuple of integers, an index i and a number v. Create a new tuple in which the element at index i is replaced by v, and print it whole with the print() function (as a tuple).\n\nInput:\nThe first line contains 1 to 20 integers separated by spaces.\nThe second line contains an integer i (from 0 to the number of numbers minus 1).\nThe third line contains an integer v.\n\nOutput:\nOne line — the new tuple as print() prints it, for example (1, 2, 99, 4).",
    "method": "First we build a list of numbers and turn it into a tuple. The new tuple is glued together from three parts: the slice before i, the one-element tuple (v,) — the comma is mandatory! — and the slice after i. If there is only one number, you get a tuple like (7,): that's how print() shows a one-element tuple."
   }
  ],
  "quiz": [
   {
    "q": "What will print(3 in (1, 2, 3)) output?",
    "o": [
     "3",
     "True",
     "False",
     "An error"
    ],
    "e": "The in operator checks whether a value is among the elements of the tuple; 3 is there."
   },
   {
    "q": "What will print(\"кот\" in (\"котёнок\", \"пёс\")) output?",
    "o": [
     "True",
     "An error",
     "False",
     "котёнок"
    ],
    "e": "For a tuple, in looks for a whole element, not a substring. There is no element «кот» in the tuple."
   },
   {
    "q": "What will the variables hold after x, y = (4, 9)?",
    "o": [
     "x = 9, y = 4",
     "x = (4, 9), y — an error",
     "x = 4, y = 9",
     "x = 4, y = 4"
    ],
    "e": "Unpacking spreads the elements in order: the first goes into x, the second into y."
   },
   {
    "q": "What happens when a, b = (1, 2, 3) is executed?",
    "o": [
     "a = 1, b = 2",
     "ValueError: too many values to unpack",
     "a = 1, b = (2, 3)",
     "a = (1, 2), b = 3"
    ],
    "e": "The number of variables must match the number of elements. For the \"rest\" you need an asterisk: a, *b = (1, 2, 3)."
   },
   {
    "q": "What will rest hold after first, *rest = (1, 2, 3)?",
    "o": [
     "(2, 3)",
     "[2, 3]",
     "2",
     "[1, 2, 3]"
    ],
    "e": "A starred variable always gets a list of the remaining elements."
   },
   {
    "q": "What will print((5, 4, 5, 5).count(5)) output?",
    "o": [
     "1",
     "0",
     "2",
     "3"
    ],
    "e": "count() counts how many times a value occurs: there are three 5s."
   },
   {
    "q": "What will print((\"a\", \"b\", \"a\").count(\"c\")) output?",
    "o": [
     "0",
     "ValueError",
     "-1",
     "None"
    ],
    "e": "If the value is missing, count() simply returns 0, without an error."
   },
   {
    "q": "What will print((\"a\", \"b\", \"a\", \"b\").index(\"b\")) output?",
    "o": [
     "2",
     "3",
     "1",
     "0"
    ],
    "e": "index() returns the index of the first occurrence; the first «b» is at index 1."
   },
   {
    "q": "What happens when (1, 2, 3).index(7) is called?",
    "o": [
     "It returns -1",
     "It returns None",
     "It returns 0",
     "A ValueError"
    ],
    "e": "Unlike count(), index() raises ValueError if the value is missing. Check for it with in beforehand."
   },
   {
    "q": "Which statement about tuples and lists is true?",
    "o": [
     "A tuple has an append() method",
     "A tuple element can be replaced: t[0] = 1",
     "A tuple is immutable and has only the count() and index() methods",
     "A tuple cannot be iterated with a for loop"
    ],
    "e": "A tuple cannot be changed, so its only methods are the reading methods count() and index(). It can be iterated with a loop."
   }
  ]
 },
 "pyj-11-1": {
  "body": "## What a `set` is\nYou already know three kinds of collections: strings, lists and tuples. All of them are **sequences**: the elements are in a certain order, each has an index, and values can repeat. Now let's get to know a collection of a completely different kind — the **set** (the `set` type).\n\nA set is an **unordered collection of unique values**. The word comes from mathematics: the set of guests at a party, the set of letters in a word, the set of cities you have visited. All that matters is whether a value **belongs** to the collection, not where it is placed or how many times it was mentioned.\n\n```python\ncities = {\"Москва\", \"Казань\", \"Сочи\"}\nprint(type(cities))      # <class 'set'>\nprint(len(cities))       # 3\nprint(\"Казань\" in cities)  # True\n```\n\nThe main properties of a set:\n\n- **uniqueness** — each value is stored only once, duplicates are discarded automatically;\n- **no order** — elements have no positions, no indexes and no slices, and the order when printed can be anything;\n- **fast membership testing** — `x in s` works instantly even for huge sets;\n- **mutability** — you can add elements to a set and remove them;\n- **only immutable elements** — numbers, strings, tuples, boolean values; you cannot put a list into a set.\n\n### Why we need sets\nSets solve three typical problems:\n\n- **removing duplicates**: getting a list of distinct items from a shopping list with duplicates;\n- **quickly checking presence**: \"is this login among the registered ones?\", \"is this word forbidden?\";\n- **comparing collections**: which products are in both stores, which students are absent from the lesson. We'll deal with this in the next lesson — set operations.\n\n## Creating sets\n### Curly braces\nA set can be written by listing its elements separated by commas in **curly braces** `{}`:\n\n```python\ndigits = {1, 2, 3}\nprint(digits)            # {1, 2, 3}\n\nfruits = {\"яблоко\", \"груша\", \"слива\"}\nprint(fruits)            # for example: {'слива', 'яблоко', 'груша'}\n```\n\nNote the \"for example\" comment. A set doesn't remember the order in which you wrote the elements. Python prints them in an order convenient for itself, and for strings this order may change even between runs of the same program. So **never rely on the order of a set's elements**.\n\n### The set() function\nThe `set()` function turns any sequence that can be iterated with a loop into a set: a list, a tuple, a string, `range()`. Duplicates are discarded.\n\n```python\nnums = set([3, 1, 3, 2, 1])\nprint(len(nums))         # 3 — the values 3, 1, 2\n\nletters = set(\"молоко\")\nprint(len(letters))      # 4 — the letters м, о, л, к\n\nevens = set(range(0, 10, 2))\nprint(len(evens))        # 5 — 0, 2, 4, 6, 8\n\nmarks = set((5, 4, 5, 5))\nprint(len(marks))        # 2 — 5 and 4\n```\n\nNote: `set(\"молоко\")` breaks the string **into characters**, it doesn't create a set of one word. To get a set of one word, use curly braces: `{\"молоко\"}`.\n\n### A set from an input line\nMost often a set is built from the list returned by `split()`:\n\n```python\nwords = set(input().split())   # the user entered: кот пёс кот кот рыба\nprint(len(words))              # 3 — there are three different words\n```\n\nIf you need numbers, first build a list of numbers and then turn it into a set:\n\n```python\nnums = []\nfor part in input().split():    # input: 4 7 4 1 7\n    nums.append(int(part))\ns = set(nums)\nprint(len(s))                   # 3\nprint(7 in s)                   # True\n```\n\n### The empty set\nThere's a trap here. Empty curly braces `{}` create **not a set** but another data type — a dictionary (`dict`), which we'll study later. An empty set can be created only with the `set()` function without arguments:\n\n```python\na = {}\nprint(type(a))       # <class 'dict'> — this is not a set!\n\nb = set()\nprint(type(b))       # <class 'set'>\nprint(len(b))        # 0\nprint(b)             # set()\n```\n\nNotice that an empty set is also printed as `set()`, not `{}`.\n\n### Which elements are allowed\nThe elements of a set can only be **immutable** values: `int`, `float`, `str`, `bool`, tuples (of immutable elements). A list, as well as another set, cannot be put into a set — Python will report that the type is \"unhashable\":\n\n```python\nok = {1, \"два\", (3, 4)}\nprint(len(ok))       # 3\n\nbad = {1, [2, 3]}\n# TypeError: unhashable type: 'list'\n```\n\nThis is where the tuple from the previous lesson comes in handy: point coordinates `(x, y)` can be stored in a set, but lists `[x, y]` cannot.\n\n```python\nvisited = {(0, 0), (1, 0), (1, 1)}\nprint((1, 0) in visited)     # True\nprint((2, 2) in visited)     # False\n```\n\nOne more subtlety: `True` equals `1` and `False` equals `0`, so in a set they are considered the same value. The same goes for `1` and `1.0`:\n\n```python\nprint(len({1, 1.0, True}))   # 1\n```\n\n## Unique elements\nThe best-known property of a set is that it has **no duplicates**. No matter how many times you add the same value, it will be stored once:\n\n```python\ns = {1, 2, 2, 3, 3, 3}\nprint(s)             # {1, 2, 3}\nprint(len(s))        # 3\n```\n\nA set compares values by equality (`==`). So the strings `\"Кот\"` and `\"кот\"` are different elements: letter case matters.\n\n```python\nprint(len({\"кот\", \"Кот\", \"кот\"}))    # 2\n```\n\n### How many distinct values?\nThe most common task is counting the **number of distinct** elements. With a set it's one line: `len(set(...))`.\n\n```python\nwords = \"мама мыла раму мама мыла\".split()\nprint(len(words))            # 5 — words in total\nprint(len(set(words)))       # 3 — distinct words\n```\n\nBy comparing the length of a list with the length of the set, you can easily find out whether the list has duplicates:\n\n```python\nnums = [4, 8, 15, 16, 23, 42]\nif len(set(nums)) == len(nums):\n    print(\"Все числа разные\")    # Все числа разные\nelse:\n    print(\"Есть повторы\")\n```\n\n### Removing duplicates from a list\nTo remove duplicates from a list, turn it into a set and then back into a list with the `list()` function. But remember: **the original order is lost**. If you need an ordered result, sort the list with the `sort()` method:\n\n```python\nnums = [5, 3, 5, 1, 3, 9]\nunique = list(set(nums))\nunique.sort()\nprint(unique)                # [1, 3, 5, 9]\n```\n\nIf you need to keep the order of **first appearance**, use a set of \"already seen\" values and a result list (we'll cover the `add()` method a bit later):\n\n```python\nnums = [5, 3, 5, 1, 3, 9]\nseen = set()\nresult = []\nfor x in nums:\n    if x not in seen:\n        seen.add(x)\n        result.append(x)\nprint(result)                # [5, 3, 1, 9]\n```\n\nIn the previous block you solved this problem with a list only (`if x not in unique`). The set version works much faster on large data: the `in` check on a set doesn't look through the elements one by one.\n\n### A set has no indexes\nSince the elements have no order, there are no indexes: `s[0]` raises an error. Slices don't work either. If you need an element by its number, turn the set into a list and sort it.\n\n```python\ns = {10, 20, 30}\nprint(s[0])\n# TypeError: 'set' object is not subscriptable\n```\n\nBut a set can be iterated with a `for` loop — each element comes up exactly once, but in an unpredictable order:\n\n```python\ntotal = 0\nfor x in {3, 3, 5, 7}:\n    total += x\nprint(total)                 # 15 — 3 + 5 + 7\n```\n\nWhen the result must be printed in a certain order, turn the set into a list and sort it:\n\n```python\ncolors = {\"синий\", \"красный\", \"зелёный\"}\nlst = list(colors)\nlst.sort()\nprint(\", \".join(lst))        # зелёный, красный, синий\n```\n\n## Adding elements\nA set is mutable: you can add new elements to it. The `add()` method does this — it adds **one** element:\n\n```python\ns = {1, 2}\ns.add(3)\nprint(s)             # {1, 2, 3}\ns.add(2)             # 2 is already there — nothing changes, no error\nprint(s)             # {1, 2, 3}\nprint(len(s))        # 3\n```\n\nIf the element is already in the set, `add()` does nothing — that's uniqueness in action. A set has no `append()` method (there's no \"end\" to add to — a set has no end), and `s.add(x)` returns nothing, so you must not write `s = s.add(x)`: `s` would end up holding `None`.\n\n### Building a set in a loop\nA common technique is to start with an empty set `set()` and add elements in a loop:\n\n```python\nnames = set()\nfor i in range(4):\n    names.add(input())   # input: Аня, Боря, Аня, Вика\nprint(len(names))        # 3\n```\n\n`add()` takes exactly one argument. To add several values at once, add them one by one in a loop (we'll cover the more convenient `update()` method in the lesson on set methods):\n\n```python\ns = {1}\nfor x in [2, 3, 4]:\n    s.add(x)\nprint(s)             # {1, 2, 3, 4}\n```\n\nOnly an immutable value can be added: `s.add((1, 2))` works, `s.add([1, 2])` raises `TypeError: unhashable type: 'list'`.\n\n## Removing elements\nYou can remove an element by value with the `remove()` method:\n\n```python\ns = {\"чай\", \"кофе\", \"сок\"}\ns.remove(\"кофе\")\nprint(len(s))            # 2\nprint(\"кофе\" in s)       # False\n```\n\nIf the value to be removed is **not** in the set, `remove()` raises a `KeyError`:\n\n```python\ns = {1, 2, 3}\ns.remove(5)\n# KeyError: 5\n```\n\nSo if you are not sure the element is there, check first:\n\n```python\nitem = \"молоко\"\ncart = {\"хлеб\", \"сыр\"}\nif item in cart:\n    cart.remove(item)\n    print(\"Удалено\")\nelse:\n    print(\"Такого товара нет\")   # Такого товара нет\n```\n\nRemoving by index (`del s[0]`) is impossible — a set has no indexes. We'll touch on other ways of removing elements (there are some) in the lesson on set methods; for now `remove()` together with an `in` check is enough.\n\n### Don't change a set while iterating over it\nAs with a list, you must not add or remove elements of a set inside a loop that iterates over that set. Python will stop the program with the error `RuntimeError: Set changed size during iteration`. If you need to remove some of the elements, iterate over a copy in the form of a list:\n\n```python\ns = {1, 2, 3, 4, 5, 6}\nfor x in list(s):        # iterate over a copy (a list)\n    if x % 2 == 0:\n        s.remove(x)      # change the set itself — this is allowed\nprint(s)                 # {1, 3, 5}\n```\n\n## Membership testing\nThe `in` and `not in` operators work for sets the same way as for lists and tuples — but **much faster**.\n\n```python\nadmins = {\"anna\", \"boris\"}\nprint(\"anna\" in admins)      # True\nprint(\"vera\" in admins)      # False\nprint(\"vera\" not in admins)  # True\n```\n\n### Why it's fast\nTo check `x in lst` for a list, Python compares `x` with all the elements in turn: in a list of a million elements this can be a million comparisons. A set works differently: from the value itself Python computes exactly where it should be stored (this is called a **hash**) and looks there directly. That's why a check in a set takes almost the same time for 10 elements and for 10 million. And that's why the elements must be immutable: if a value changed, its hash and its \"place\" would change too.\n\n### A set as a \"blacklist\" or \"whitelist\"\nA typical use is checking each value against a predefined collection:\n\n```python\nSTOP = {\"и\", \"в\", \"на\", \"с\"}\ntext = \"кот сидит на окне и смотрит в сад\"\nfor word in text.split():\n    if word not in STOP:\n        print(word, end=\" \")\nprint()\n# кот сидит окне смотрит сад\n```\n\n### Finding the first repeat\nA set of \"already seen\" values lets you find the first value that repeats in a single pass:\n\n```python\nwords = \"раз два три два раз\".split()\nseen = set()\nfor w in words:\n    if w in seen:\n        print(\"Первый повтор:\", w)   # Первый повтор: два\n        break\n    seen.add(w)\nelse:\n    print(\"Повторов нет\")\n```\n\n## Common mistakes\n- **Creating an empty set as `{}`.** That's a dictionary. An empty set is only `set()`.\n- **Expecting the order to be preserved.** A set is unordered; to print it in the right order, turn it into a list and sort it.\n- **Accessing by index.** `s[0]` is a `TypeError`: a set has no indexes.\n- **Writing `set(\"слово\")` when you want `{\"слово\"}`.** `set()` breaks a string into characters.\n- **Putting a list into a set.** `{[1, 2]}` and `s.add([1, 2])` give `TypeError: unhashable type`. Use a tuple.\n- **Removing a missing element.** `remove()` raises `KeyError` if the value is missing; check with `in` beforehand.\n- **Writing `s = s.add(x)`.** `add()` changes the set in place and returns `None`.\n- **Using `append()`.** A set has no `append()` — only `add()`.\n\n## Summary\n- A `set` is an unordered collection of unique immutable values.\n- Creating: `{1, 2, 3}`, `set(list)`, `set(\"string\")` (characters); an empty one — only `set()`.\n- Duplicates are discarded automatically; `len(set(lst))` is the number of distinct values.\n- `s.add(x)` adds an element (if it isn't there), `s.remove(x)` removes it (an error if it isn't there).\n- `x in s` and `x not in s` are very fast.\n- To print in order: `lst = list(s)`, `lst.sort()`.",
  "tasks": [
   {
    "q": "Count how many distinct words there are in a line. Use a set.\n\nInput:\nOne line — 1 to 50 words separated by spaces. Words that differ in letter case are considered different.\n\nOutput:\nOne integer — the number of distinct words.",
    "method": "set() removes duplicates, and len() gives the number of remaining elements. Case matters: «Кот» and «кот» are different strings, and therefore different elements of the set."
   },
   {
    "q": "Determine whether there are any repeated numbers.\n\nInput:\nOne line — 1 to 50 integers separated by spaces.\n\nOutput:\nPrint «Есть повторы» (there are repeats) if at least one number occurs more than once, otherwise «Все разные» (all different).",
    "method": "If there are no repeats, the set contains as many elements as the list. If there is at least one repeat, the set will be shorter. The numbers don't need to be converted to int here: identical number notations give identical strings."
   },
   {
    "q": "Count how many distinct letters there are in a word.\n\nInput:\nOne line — one word of lowercase letters (1 to 100 characters).\n\nOutput:\nOne integer — the number of distinct letters.",
    "method": "set() applied to a string breaks it into individual characters and keeps each of them once. All that's left is to find the size of the set with the len() function."
   },
   {
    "q": "Print all the distinct numbers from a line in ascending order.\n\nInput:\nOne line — 1 to 50 integers (from -1000 to 1000) separated by spaces.\n\nOutput:\nOne line — the distinct numbers in ascending order, separated by spaces.",
    "method": "We convert the numbers to int so that sorting is numeric, not by strings. A set removes duplicates but doesn't keep order, so we turn it into a list and sort it with the sort() method. For join() we turn the numbers back into strings."
   },
   {
    "q": "You are given a set of forbidden words and a text. Print the text without the forbidden words. Store the forbidden words in a set.\n\nInput:\nThe first line contains 1 to 20 forbidden words separated by spaces.\nThe second line contains the text: 1 to 50 words separated by spaces.\n\nOutput:\nOne line — the words of the text that are not among the forbidden ones, in their original order, separated by spaces. If there are no such words, print «Пусто» (empty).\n\nExample: for the forbidden words «и в на» and the text «кот сидит на окне» the answer is «кот сидит окне».",
    "method": "A set is the perfect \"blacklist\": the check w not in stop is fast. We collect the suitable words in a list to keep the order and print them with join(). An empty result is handled separately."
   },
   {
    "q": "Remove repeated words from a line, keeping only the first occurrence of each word. Keep the order of first occurrences. Use a set of already seen words and the add() method.\n\nInput:\nOne line — 1 to 50 words separated by spaces.\n\nOutput:\nOne line — the words without repeats in the order of first appearance, separated by spaces.\n\nExample: for the line «да нет да да» the answer is «да нет».",
    "method": "The seen set remembers which words have already appeared and answers the question \"has this word occurred?\" very quickly. The result list keeps the order. Simply using set(words) won't work here: a set loses the order."
   },
   {
    "q": "Find the first word that occurs in the line again (that is, the word at which a repeat is first detected when reading from left to right).\n\nInput:\nOne line — 1 to 50 words separated by spaces.\n\nOutput:\nOne word — the first repeat, or «Повторов нет» (no repeats).",
    "method": "We go through the words and check whether the word has occurred before. If it has, it's the first repeat: we print it and exit with break. If it hasn't, we add it to seen. The else branch of the loop runs only if break never fired."
   },
   {
    "q": "Process commands that change a set of words. Initially the set is empty.\n\nInput:\nThe first line contains an integer n (from 1 to 30) — the number of commands.\nEach of the next n lines contains a command of the form «add слово», «remove слово» or «check слово» (слово = a word).\n\nOutput:\nFor each check command, print on a separate line «Да» (yes) if the word is in the set, otherwise «Нет» (no). The add command adds the word (if it's already there, nothing happens). The remove command removes the word if it's there, and does nothing if it isn't. After all the commands, print the line «Размер: N» (size: N), where N is the number of words in the set.",
    "method": "We create the empty set with set(), not {}. add() itself ignores repeated additions. remove() would raise KeyError for a missing word, so before removing we check word in s."
   },
   {
    "q": "The first line contains the numbers available in a warehouse, the second contains requested numbers. Count how many requests can be fulfilled, that is, how many numbers of the second line are among the numbers of the first line (repeated requests are counted each time).\n\nInput:\nThe first line contains 1 to 50 integers separated by spaces.\nThe second line contains 1 to 50 integers separated by spaces.\n\nOutput:\nOne integer — the number of requests that are available in the warehouse.",
    "method": "We turn the first line into a set — this way each check q in stock is fast even if there are many numbers. Then we iterate over the requests and count the ones that were found."
   },
   {
    "q": "You are given a number n and the numbers of the students who came (each number is from 1 to n, numbers may repeat). Print the numbers of the students who didn't come, in ascending order. Use a set for fast checking.\n\nInput:\nThe first line contains an integer n (from 1 to 100).\nThe second line contains 1 to 100 integers from 1 to n separated by spaces.\n\nOutput:\nOne line — the numbers of the absent students in ascending order separated by spaces, or «Все пришли» (everyone came).",
    "method": "We collect the students who came into a set with add(). Then we iterate over all the numbers from 1 to n in order — range() itself gives ascending order, so nothing needs to be sorted. A number that isn't in the set is added to the answer."
   }
  ],
  "quiz": [
   {
    "q": "What will print(len({1, 2, 2, 3, 3, 3})) output?",
    "o": [
     "6",
     "3",
     "1",
     "An error"
    ],
    "e": "A set stores each value once: 1, 2 and 3 remain."
   },
   {
    "q": "How do you create an empty set?",
    "o": [
     "{}",
     "[]",
     "set()",
     "()"
    ],
    "e": "{} creates an empty dictionary. An empty set is only set()."
   },
   {
    "q": "What will print(len(set(\"молоко\"))) output?",
    "o": [
     "6",
     "1",
     "3",
     "4"
    ],
    "e": "set() applied to a string breaks it into characters: м, о, л, к — four different ones."
   },
   {
    "q": "What happens when s = {10, 20}; print(s[0]) is executed?",
    "o": [
     "10 is printed",
     "20 is printed",
     "A TypeError",
     "None is printed"
    ],
    "e": "A set has no indexes: it is unordered, so s[0] raises TypeError."
   },
   {
    "q": "What will this code output: s = {1, 2}; s.add(2); print(len(s))?",
    "o": [
     "2",
     "3",
     "An error",
     "1"
    ],
    "e": "2 is already in the set; add() changes nothing and doesn't raise an error."
   },
   {
    "q": "What happens when {1, 2, 3}.remove(5) is called?",
    "o": [
     "Nothing",
     "A KeyError",
     "The last element is removed",
     "It returns False"
    ],
    "e": "remove() raises KeyError if the element is missing. That's why you first check x in s."
   },
   {
    "q": "Which value CANNOT be put into a set?",
    "o": [
     "(1, 2)",
     "\"текст\"",
     "3.14",
     "[1, 2]"
    ],
    "e": "A list is mutable (unhashable), so {[1, 2]} raises TypeError. A tuple is allowed."
   },
   {
    "q": "Why is the check x in s faster for a set than for a list?",
    "o": [
     "A set is always smaller than a list",
     "A set stores its elements sorted",
     "Using the value's hash, Python immediately finds the element's place without going through them all",
     "A set checks only the first element"
    ],
    "e": "A list is scanned one element at a time, while a set finds a value's place by its hash."
   },
   {
    "q": "What will print(len({\"Кот\", \"кот\", \"КОТ\"})) output?",
    "o": [
     "1",
     "3",
     "2",
     "0"
    ],
    "e": "Strings that differ in case are not equal, so these are three different elements."
   },
   {
    "q": "How do you print the distinct numbers of the list nums in ascending order (using what we've learned)?",
    "o": [
     "print(set(nums)[0:])",
     "u = list(set(nums)); u.sort(); print(u)",
     "set(nums).sort()",
     "print(set(nums).append())"
    ],
    "e": "A set removes duplicates but doesn't keep order and has no sort(). We turn it into a list and sort it with the sort() method."
   }
  ]
 }
});
