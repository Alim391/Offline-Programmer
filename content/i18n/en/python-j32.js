addTranslations("en", {
 "pyj-17-1": {
  "body": "## Built-in functions: why a separate block\nPython has a set of functions that are always available, without any preparation: `print`, `input`, `int`, `len`, `type`, `round` and others. They are called **built-in** functions. You have been using them since the very first lesson, but you got to know them \"along the way\" — exactly as much as the current topic required.\n\nIn this block we'll study the most useful built-in functions systematically. Let's start with four functions that help you work with sequences and loops:\n\n- `len()` — how many elements a collection has;\n- `range()` — a sequence of integers;\n- `enumerate()` — iterating over \"number + element\";\n- `zip()` — iterating over several sequences at once.\n\nYou already know `len()` and `range()` well, so for them this lesson will be a complete review with new details. But `enumerate()` and `zip()` are new functions, and they will make your loops noticeably shorter and clearer.\n\n> Built-in functions are called like regular functions — `len(a)`, not with a dot like methods (`a.append(1)`). They work with a wide variety of data types.\n\n## len() — the number of elements\n### What len() does\nThe `len()` function (from \"length\") returns the **number of elements** in an object. The result is always a non-negative integer.\n\n```python\nprint(len(\"Python\"))            # 6 — characters in the string\nprint(len([10, 20, 30]))        # 3 — elements in the list\nprint(len((1, 2)))              # 2 — elements in the tuple\nprint(len({\"a\", \"b\", \"a\"}))     # 2 — a set doesn't store duplicates\nprint(len({\"x\": 1, \"y\": 2}))    # 2 — \"key: value\" pairs in the dictionary\nprint(len(\"\"))                  # 0 — an empty string\nprint(len([]))                  # 0 — an empty list\n```\n\n### What exactly len() counts\nIt's important to understand what counts as an \"element\" for each type:\n\n- for a **string** — characters, including spaces, punctuation marks and special characters like `\\n`;\n- for a **list and a tuple** — top-level elements: a nested list counts as one element;\n- for a **set** — unique elements;\n- for a **dictionary** — the number of keys (that is, pairs).\n\n```python\nprint(len(\"a b\\n\"))             # 4 — 'a', ' ', 'b', '\\n'\nprint(len([[1, 2, 3], [4]]))    # 2 — two nested lists\nprint(len([[1, 2, 3], [4]][0])) # 3 — the length of the first nested list\nprint(len({\"a\": [1, 2, 3]}))    # 1 — one key, the length of the value doesn't matter\n```\n\n### len() and the range object\n`len()` also works with `range` — and computes the length instantly, without going through the numbers:\n\n```python\nprint(len(range(10)))           # 10\nprint(len(range(2, 20, 3)))     # 6 — the numbers 2, 5, 8, 11, 14, 17\nprint(len(range(10, 0)))        # 0 — an empty range\n```\n\n### Where len() doesn't work\nA number has no \"length\", so `len(5)` raises an error. The same goes for `True`, `None` and floating-point numbers:\n\n```python\nprint(len(12345))\n# TypeError: object of type 'int' has no len()\nprint(len(str(12345)))          # 5 — but this way you can find the number of digits\n```\n\n### len() and your own classes\nYou already know how to create classes. To make `len()` work with objects of your class, the class defines the special method `__len__`, which returns an integer. The function `len(obj)` actually just calls `obj.__len__()`:\n\n```python\nclass Basket:\n    def __init__(self):\n        self.items = []\n\n    def add(self, item):\n        self.items.append(item)\n\n    def __len__(self):\n        return len(self.items)\n\nb = Basket()\nb.add(\"яблоко\")\nb.add(\"хлеб\")\nprint(len(b))                   # 2\n```\n\n### Common techniques with len()\n```python\nwords = \"мама мыла раму\".split()\nprint(len(words))               # 3 — the number of words\ns = \"шалаш\"\nprint(s[len(s) - 1])            # ш — the last character (simpler: s[-1])\nprint(len(s) // 2)              # 2 — the index of the middle\na = []\nprint(len(a) == 0)              # True — the list is empty\n```\n\nChecking for emptiness with `len(a) == 0` is correct, but in Python people usually write it shorter — using truthiness: an empty collection is false, a non-empty one is true.\n\n```python\na = []\nif not a:\n    print(\"Список пуст\")        # Список пуст\n```\n\n> The len() function doesn't change the object and works very fast: Python stores the length of a collection and doesn't recount the elements on every call.\n\n## range() — a sequence of numbers\n### Review: three forms of range()\n`range()` creates a sequence of integers. It is almost always used in a `for` loop. Let's recall the three forms of the call:\n\n- `range(stop)` — from 0 to `stop`, **not including** `stop`;\n- `range(start, stop)` — from `start` to `stop`, not including `stop`;\n- `range(start, stop, step)` — with the step `step`.\n\n```python\nfor i in range(4):\n    print(i, end=\" \")           # 0 1 2 3\nprint()\nfor i in range(3, 7):\n    print(i, end=\" \")           # 3 4 5 6\nprint()\nfor i in range(1, 10, 3):\n    print(i, end=\" \")           # 1 4 7\nprint()\nfor i in range(5, 0, -1):\n    print(i, end=\" \")           # 5 4 3 2 1\nprint()\n```\n\nRemember the rule \"the right bound is not included\": `range(1, 5)` is 1, 2, 3, 4. So the numbers from 1 to `n` inclusive are `range(1, n + 1)`.\n\n### range is not a list\nA new detail: `range()` returns not a list but a special object of type `range`. It **doesn't store** all the numbers in memory — only `start`, `stop` and `step`, and it computes the needed number when asked. That's why `range(1000000000)` is created instantly and takes almost no memory.\n\n```python\nr = range(1, 6)\nprint(r)                        # range(1, 6)\nprint(type(r))                  # <class 'range'>\nprint(list(r))                  # [1, 2, 3, 4, 5]\nprint(tuple(range(3)))          # (0, 1, 2)\n```\n\nTo see all the numbers at once, the object is converted into a list with the `list()` function or into a tuple with the `tuple()` function.\n\n### What a range object can do\nAlthough `range` is not a list, it behaves like a sequence. Indexes, slices, `len()` and the `in` operator work with it:\n\n```python\nr = range(10, 50, 5)            # 10, 15, 20, ..., 45\nprint(len(r))                   # 8\nprint(r[0])                     # 10 — the first element\nprint(r[-1])                    # 45 — the last element\nprint(r[2])                     # 20\nprint(25 in r)                  # True\nprint(26 in r)                  # False — 26 doesn't fit the step\nprint(r[2:5])                   # range(20, 35, 5) — a slice is also a range\nprint(list(r[2:5]))             # [20, 25, 30]\n```\n\nThe check `x in range(...)` works instantly for integers: Python doesn't go through the range but checks the bounds and the step arithmetically.\n\n```python\nage = 17\nprint(age in range(14, 18))     # True — age from 14 to 17 inclusive\n```\n\n### Empty ranges\nIf the given parameters produce no numbers at all, the `range` is simply empty — there's no error, and the loop won't run even once:\n\n```python\nprint(list(range(0)))           # []\nprint(list(range(5, 2)))        # [] — the step is +1, but 5 is already greater than 2\nprint(list(range(2, 5, -1)))    # [] — the step is -1, but 2 is already less than 5\nprint(len(range(5, 2)))         # 0\n```\n\nAccessing an empty range by index is an error: `range(0)[0]` raises `IndexError: range object index out of range`.\n\n### Limitations of range()\n- All arguments must be **integers**: `range(1.5)` raises a `TypeError`.\n- The step can't be zero: `range(1, 10, 0)` raises `ValueError: range() arg 3 must not be zero`.\n- To count backwards, the step must be **negative**, and `start` must be greater than `stop`.\n\n```python\nn = 7\nfor i in range(n, 0, -2):\n    print(i, end=\" \")           # 7 5 3 1\nprint()\n```\n\n### range(len(...)) — iterating over indexes\nA classic technique: iterate not over the elements themselves but over their **indexes**. It's needed when the element's position matters in the loop or when you need to access neighbors:\n\n```python\na = [3, 8, 1]\nfor i in range(len(a)):\n    print(i, a[i])\n# 0 3\n# 1 8\n# 2 1\n\nfor i in range(len(a) - 1):     # up to the second-to-last, so that a[i + 1] exists\n    print(a[i + 1] - a[i], end=\" \")   # 5 -7\nprint()\n```\n\nThis technique works but looks clunky. For typical cases there are two convenient tools — `enumerate()` and `zip()`.\n\n## enumerate() — the number and the element together\n### The problem\nWhen iterating, you often need both the **element** and its **number**: print a numbered list, find the position of a value, process every second element. Usually people create a counter or iterate over indexes for this:\n\n```python\nfruits = [\"яблоко\", \"груша\", \"слива\"]\ni = 0\nfor fruit in fruits:\n    print(i, fruit)\n    i += 1\n```\n\nIt's easy to forget to increase the counter or to increase it in the wrong place. The `enumerate()` function does this work itself.\n\n### How enumerate() works\n`enumerate(sequence)` produces **pairs** \"index, element\" during iteration. Each pair is a tuple of two values, and in the `for` header it is immediately unpacked into two variables:\n\n```python\nfruits = [\"яблоко\", \"груша\", \"слива\"]\nfor i, fruit in enumerate(fruits):\n    print(i, fruit)\n# 0 яблоко\n# 1 груша\n# 2 слива\n```\n\nTo see the pairs in full, the result is converted into a list:\n\n```python\nprint(list(enumerate([\"a\", \"b\", \"c\"])))\n# [(0, 'a'), (1, 'b'), (2, 'c')]\nprint(list(enumerate(\"кот\")))\n# [(0, 'к'), (1, 'о'), (2, 'т')]\n```\n\nUnpacking in `for i, fruit in ...` is the same multiple assignment as `i, fruit = (0, \"яблоко\")`. If you write a single variable, it gets the whole tuple:\n\n```python\nfor pair in enumerate(\"аб\"):\n    print(pair)\n# (0, 'а')\n# (1, 'б')\n```\n\n### The start parameter\nBy default the numbering starts at 0, like indexes. People, however, are more used to counting from 1. The `start` parameter sets the first number:\n\n```python\ntasks = [\"купить хлеб\", \"позвонить маме\", \"сделать уроки\"]\nfor n, task in enumerate(tasks, start=1):\n    print(f\"{n}. {task}\")\n# 1. купить хлеб\n# 2. позвонить маме\n# 3. сделать уроки\n```\n\n`start` can also be passed simply as the second argument: `enumerate(tasks, 1)`. Important: `start` changes only the **numbers** that `enumerate` produces, not the element the iteration starts from. The iteration always starts from the first element.\n\n### What you can iterate over with enumerate()\n`enumerate()` works with any object that can be iterated in `for`: strings, lists, tuples, `range`, sets, dictionaries (the keys are iterated) and even open files — then you get the line numbers of the file:\n\n```python\nfor i, ch in enumerate(\"ой!\"):\n    print(i, ch, end=\" | \")     # 0 о | 1 й | 2 ! |\nprint()\n\nprices = {\"хлеб\": 50, \"молоко\": 90}\nfor n, name in enumerate(prices, 1):\n    print(n, name, prices[name])\n# 1 хлеб 50\n# 2 молоко 90\n```\n\n```python\nwith open(\"notes.txt\", \"w\", encoding=\"utf-8\") as f:\n    f.write(\"первая\\nвторая\\n\")\nwith open(\"notes.txt\", encoding=\"utf-8\") as f:\n    for num, line in enumerate(f, start=1):\n        print(num, line.rstrip())\n# 1 первая\n# 2 вторая\n```\n\n### Typical tasks with enumerate()\nFind the positions of all occurrences of a value:\n\n```python\nnums = [4, 7, 4, 1, 4]\npositions = []\nfor i, x in enumerate(nums):\n    if x == 4:\n        positions.append(i)\nprint(positions)                # [0, 2, 4]\n```\n\nProcess the elements at even positions:\n\n```python\nword = \"программа\"\nresult = \"\"\nfor i, ch in enumerate(word):\n    if i % 2 == 0:\n        result += ch.upper()\n    else:\n        result += ch\nprint(result)                   # ПрОгРаМмА\n```\n\nChange list elements in place — this requires the index:\n\n```python\nprices = [100, 250, 80]\nfor i, p in enumerate(prices):\n    prices[i] = p * 2\nprint(prices)                   # [200, 500, 160]\n```\n\n> If you need both the index and the element in a loop, write enumerate(a) instead of range(len(a)). The code is shorter, and you don't need to write a[i].\n\n## zip() — parallel iteration\n### The problem\nData often lies in several lists \"in parallel\": names in one, grades in another, and the grade with index 0 belongs to the person with index 0. Previously, such iteration required `range(len(...))`:\n\n```python\nnames = [\"Анна\", \"Борис\", \"Вера\"]\nscores = [90, 75, 88]\nfor i in range(len(names)):\n    print(names[i], scores[i])\n```\n\n### How zip() works\nThe `zip()` function (named after a zipper) joins several sequences the way a zipper joins two halves: it takes one element from each and produces them as a **tuple**.\n\n```python\nnames = [\"Анна\", \"Борис\", \"Вера\"]\nscores = [90, 75, 88]\nfor name, score in zip(names, scores):\n    print(name, score)\n# Анна 90\n# Борис 75\n# Вера 88\n\nprint(list(zip(names, scores)))\n# [('Анна', 90), ('Борис', 75), ('Вера', 88)]\n```\n\nThere can be any number of sequences — the tuples will have the corresponding length:\n\n```python\nfor a, b, c in zip([1, 2], \"xy\", (True, False)):\n    print(a, b, c)\n# 1 x True\n# 2 y False\n```\n\n### Different lengths: zip stops at the shortest\nIf the sequences have different lengths, `zip()` stops producing pairs as soon as **the shortest one runs out**. The extra elements are silently discarded — there's no error:\n\n```python\nprint(list(zip([1, 2, 3, 4], \"ab\")))\n# [(1, 'a'), (2, 'b')]\nprint(list(zip([1, 2], [])))\n# [] — one of the sequences is empty\n```\n\nSometimes this is convenient, but sometimes it hides an error in the data. Starting with Python 3.10 you can pass `strict=True` — then a `ValueError` occurs if the lengths differ:\n\n```python\nprint(list(zip([1, 2], \"ab\", strict=True)))   # [(1, 'a'), (2, 'b')]\nlist(zip([1, 2, 3], \"ab\", strict=True))\n# ValueError: zip() argument 2 is shorter than argument 1\n```\n\n### A dictionary from two lists\nThe pairs from `zip()` can be passed straight to `dict()` — you get a dictionary where the first elements of the pairs become keys and the second ones become values:\n\n```python\nkeys = [\"имя\", \"город\", \"возраст\"]\nvalues = [\"Анна\", \"Казань\", 25]\nperson = dict(zip(keys, values))\nprint(person)\n# {'имя': 'Анна', 'город': 'Казань', 'возраст': 25}\n```\n\n### Neighboring elements: zip(a, a[1:])\nA technique worth remembering: `zip(a, a[1:])` gives pairs of **neighboring** elements — (first, second), (second, third) and so on. The slice `a[1:]` is one element shorter, so `zip` stops just in time:\n\n```python\ntemps = [5, 8, 6, 9, 12]\nprint(list(zip(temps, temps[1:])))\n# [(5, 8), (8, 6), (6, 9), (9, 12)]\n\nfor prev, cur in zip(temps, temps[1:]):\n    print(cur - prev, end=\" \")  # 3 -2 3 3\nprint()\n```\n\nWith `range(len(a) - 1)` you'd have to think carefully about the bounds, but here it's almost impossible to make a mistake.\n\n### zip() together with enumerate()\nIf you also need a number in parallel iteration, the functions are combined. `enumerate` produces a pair (number, tuple from zip), so the tuple is unpacked in inner parentheses:\n\n```python\na = \"кошка\"\nb = \"мошка\"\nfor i, (x, y) in enumerate(zip(a, b)):\n    if x != y:\n        print(\"отличие в позиции\", i, x, y)\n# отличие в позиции 0 к м\n```\n\n### \"Unzipping\": zip(*pairs)\nYou already know that an asterisk in a function call unpacks a list into separate arguments. If you pass a list of pairs to `zip` with an asterisk, you get the reverse operation — the pairs are split back into sequences:\n\n```python\npairs = [(\"Анна\", 90), (\"Борис\", 75), (\"Вера\", 88)]\nnames, scores = zip(*pairs)\nprint(names)                    # ('Анна', 'Борис', 'Вера')\nprint(scores)                   # (90, 75, 88)\n```\n\nThe same technique **transposes** a table — it turns rows into columns:\n\n```python\ntable = [[1, 2, 3],\n         [4, 5, 6]]\nfor column in zip(*table):\n    print(column)\n# (1, 4)\n# (2, 5)\n# (3, 6)\n```\n\n## enumerate and zip are \"single-use\" objects\n`enumerate()` and `zip()` return not a list but an **iterator** — an object that produces values one at a time, on demand. An iterator doesn't store all the elements at once and saves memory. But it has a peculiarity: you can go through it **only once**.\n\n```python\nz = zip([1, 2], \"ab\")\nprint(z)                        # <zip object at 0x...> — the address will be different\nprint(list(z))                  # [(1, 'a'), (2, 'b')]\nprint(list(z))                  # [] — the iterator is already exhausted\n```\n\nIf you need the result several times, save it as a list: `pairs = list(zip(a, b))`. Also, you can't take `len()` or an element by index of `enumerate` and `zip` — convert them into a list first. This is how they differ from `range`, which can be iterated as many times as you like and has indexes.\n\n## Common mistakes\n- **Forgetting that the right bound of range is not included.** The numbers from 1 to n are `range(1, n + 1)`.\n- **A backward range without a negative step.** `range(10, 0)` is empty; you need `range(10, 0, -1)`.\n- **Expecting start in enumerate to skip elements.** `enumerate(a, 1)` iterates over everything from the first element; only the numbering changes.\n- **Mixing up the order in enumerate.** First the index, then the element: `for i, x in enumerate(a)`, not `for x, i in ...`.\n- **Not noticing that zip cut off data.** If the lists must have the same length, use `strict=True` or check `len()`.\n- **Iterating over an iterator a second time.** A second pass over `zip` or `enumerate` produces nothing.\n- **Printing zip or enumerate directly.** `print(zip(a, b))` shows `<zip object ...>`; to see the contents, use `list()`.\n- **Calling len() on a number.** The number of digits is `len(str(n))`.\n\n## Practical tips\n- You only need the element — `for x in a`.\n- You need the index and the element — `for i, x in enumerate(a)`.\n- You need human-friendly numbering — `enumerate(a, start=1)`.\n- You need to go through two lists together — `for x, y in zip(a, b)`.\n- You need to compare neighbors — `zip(a, a[1:])`.\n- You need a dictionary from keys and values — `dict(zip(keys, values))`.\n- You need to repeat an action n times or go through numbers — `range()`; keep `range(len(a))` for cases when you really need only the indexes.\n- Don't understand what `enumerate` or `zip` produces? Wrap it in `list()` and print it.",
  "tasks": [
   {
    "q": "Write a program that counts the words and characters in the entered line using len().\n\nInput:\nOne line of text — words separated by spaces (at least one word; there may be several spaces between words).\n\nOutput:\nTwo lines: the first is the number of words, the second is the number of characters in the whole line (including spaces).",
    "method": "len(text) counts all the characters of the string, including spaces. split() without arguments splits the string on any number of spaces, and len() of the resulting list is the number of words."
   },
   {
    "q": "You are given three integers a, b and k. Create r = range(a, b, k) and, using len() and the index [-1], print how many numbers it contains and which of them is the last one.\n\nInput:\nOne line — three integers a, b, k separated by spaces (k is not 0).\n\nOutput:\nIf the range is not empty — one line: the count of numbers and the last number separated by a space. If the range is empty — one line «пусто» (empty).",
    "method": "A range object supports len() and indexes, so there's no need to iterate over it: len(r) immediately gives the count of numbers, and r[-1] gives the last one. For an empty range r[-1] would raise an IndexError, so we check the length first."
   },
   {
    "q": "Print a numbered list of words starting from 1. Use enumerate() with the start parameter.\n\nInput:\nOne line — words separated by spaces (at least one).\n\nOutput:\nFor each word — a separate line in the format «number. word».",
    "method": "enumerate(words, start=1) produces pairs (number, word), and the numbers start at 1. The pairs are unpacked in the for header, and an f-string builds the required format."
   },
   {
    "q": "Find all the positions (indexes starting from 0) at which the number x stands in the list.\n\nInput:\nThe first line is integers separated by spaces (at least one).\nThe second line is an integer x.\n\nOutput:\nOne line — the indexes of all occurrences of x in ascending order separated by spaces. If x doesn't occur, print -1.",
    "method": "enumerate gives the index and the value at once. We collect the matching indexes in a list of strings so that we can join them with join. An empty list is false, so if positions checks whether anything was found."
   },
   {
    "q": "You are given names and scores on two lines, in order: the first score belongs to the first name, and so on. Print each name with its score, iterating over both sequences at once with zip().\n\nInput:\nThe first line is names separated by spaces.\nThe second line is integer scores separated by spaces, as many as there are names.\n\nOutput:\nFor each pair — a line in the format «name: score».",
    "method": "zip(names, scores) produces tuples (name, score) with the same indexes. We unpack them into two variables right in the for header — no indexes needed."
   },
   {
    "q": "You are given two lists of integers of the same length. Print the element-wise sums: the first element of the first list plus the first element of the second, and so on.\n\nInput:\nThe first line is integers separated by spaces.\nThe second line is the same number of integers separated by spaces.\n\nOutput:\nOne line — the sums of the corresponding elements separated by spaces.",
    "method": "zip joins elements at the same positions. We convert each pair to numbers, add them and save the result as a string so that we can join everything with join at the end."
   },
   {
    "q": "You are given a series of temperature readings. Count how many times the next value was strictly greater than the previous one. Use pairs of neighbors zip(a, a[1:]).\n\nInput:\nOne line — integers separated by spaces (at least one).\n\nOutput:\nOne number — the number of increases.",
    "method": "The slice a[1:] is shifted by one element, so zip(a, a[1:]) produces pairs of neighbors: (a[0], a[1]), (a[1], a[2]) and so on. For a list of one element there are no pairs, and the answer is 0."
   },
   {
    "q": "Build a dictionary from two lines — keys and values — using dict(zip(...)) and answer a query.\n\nInput:\nThe first line is keys separated by spaces (all different).\nThe second line is values separated by spaces, as many as there are keys.\nThe third line is the key to look up.\n\nOutput:\nTwo lines: the first is the number of pairs in the dictionary, the second is the value for the requested key or the word «нет» (no) if there's no such key.",
    "method": "zip(keys, values) gives pairs (key, value), and dict() turns them into a dictionary. len(d) is the number of pairs, and get with a default value answers the query without a KeyError."
   },
   {
    "q": "Compare two words character by character over their common length (the length of the shorter one). Print the position numbers (counting from 1) where the characters differ. Use enumerate() together with zip().\n\nInput:\nTwo lines — one word on each.\n\nOutput:\nOne line — the numbers of the differing positions separated by spaces. If there are no differences over the common length, print «совпадает» (matches).",
    "method": "zip(a, b) goes through the characters of both words and stops at the end of the shorter one. enumerate(..., start=1) adds the position number. The pair from zip is unpacked in inner parentheses: for i, (x, y) in ..."
   },
   {
    "q": "You are given a table of n rows with m numbers each. Print it transposed: the columns of the original table must become rows. Use zip(*table).\n\nInput:\nThe first line is an integer n (1 to 10).\nThen n lines — m integers each separated by spaces (m is the same in all rows, 1 to 10).\n\nOutput:\nm lines — n numbers each separated by spaces: the k-th line contains the k-th column of the original table from top to bottom.",
    "method": "The asterisk unpacks the list of table rows into separate arguments of zip. zip takes the first element from each row, then the second, and so on — these are exactly the columns. The elements remained strings, so they can be joined with join right away."
   }
  ],
  "quiz": [
   {
    "q": "What will print(len([[1, 2], [3, 4, 5], []])) print?",
    "o": [
     "5",
     "3",
     "2",
     "An error"
    ],
    "e": "len counts the top-level elements: three nested lists; their contents aren't taken into account."
   },
   {
    "q": "What will print(len({\"a\": 1, \"b\": 2, \"a\": 3})) print?",
    "o": [
     "3",
     "6",
     "2",
     "An error"
    ],
    "e": "Dictionary keys are unique: the second \"a\" overwrites the first, so two keys remain."
   },
   {
    "q": "What is the result of len(2024)?",
    "o": [
     "4",
     "TypeError",
     "2024",
     "0"
    ],
    "e": "An integer has no length. The number of digits can be found as len(str(2024))."
   },
   {
    "q": "What will print(list(range(10, 0, -3))) print?",
    "o": [
     "[10, 7, 4, 1]",
     "[10, 7, 4]",
     "[]",
     "[1, 4, 7, 10]"
    ],
    "e": "The count goes down from 10 with a step of 3; 0 isn't included, the last number is 1."
   },
   {
    "q": "What will print(range(3, 30, 4)[2]) print?",
    "o": [
     "5",
     "7",
     "11",
     "An error: range has no indexes"
    ],
    "e": "The numbers of the range are 3, 7, 11, ... Index 2 is the third number, 11."
   },
   {
    "q": "What will the code print?\n\nfor i, ch in enumerate(\"abc\", 1):\n    print(i, ch, end=\" \")",
    "o": [
     "0 a 1 b 2 c",
     "1 a 2 b 3 c",
     "1 b 2 c",
     "a 1 b 2 c 3"
    ],
    "e": "start=1 changes only the numbering; the iteration goes through all characters starting from the first."
   },
   {
    "q": "What will print(list(zip([1, 2, 3], \"xy\"))) print?",
    "o": [
     "[(1, 'x'), (2, 'y'), (3, None)]",
     "ValueError",
     "[(1, 'x'), (2, 'y')]",
     "[(1, 2, 3), ('x', 'y')]"
    ],
    "e": "zip stops at the shortest sequence; the extra element 3 is discarded."
   },
   {
    "q": "What will the code print?\n\nz = zip(\"ab\", \"cd\")\nprint(len(list(z)))\nprint(len(list(z)))",
    "o": [
     "2 and 2",
     "2 and 0",
     "4 and 4",
     "An error"
    ],
    "e": "zip is a single-use iterator: the first list() takes all the pairs, the second gets an empty list."
   },
   {
    "q": "What will print(dict(zip(\"ab\", [1, 2]))) print?",
    "o": [
     "{'a': 1, 'b': 2}",
     "{'ab': [1, 2]}",
     "[('a', 1), ('b', 2)]",
     "{1: 'a', 2: 'b'}"
    ],
    "e": "The first elements of the pairs become keys, the second ones become values."
   },
   {
    "q": "What pairs will zip(a, a[1:]) produce for a = [4, 6, 9]?",
    "o": [
     "(4, 6), (6, 9), (9, None)",
     "(4, 4), (6, 6), (9, 9)",
     "(6, 9)",
     "(4, 6), (6, 9)"
    ],
    "e": "a[1:] = [6, 9]; zip joins the neighbors and stops at the shorter slice."
   }
  ]
 },
 "pyj-17-2": {
  "body": "## Functions that take functions\nIn the previous lesson you got to know `enumerate()` and `zip()`. Today — four more built-in functions for working with sequences:\n\n- `map()` — apply a function to each element;\n- `filter()` — keep only the elements that match a condition;\n- `sorted()` — get a sorted copy;\n- `reversed()` — go through the elements in reverse order.\n\nThree of them (`map`, `filter` and `sorted` with the `key` parameter) have something in common: they take **another function as an argument**. This is a new idea for you, so let's start with it.\n\n### A function is a value too\nIn Python a function is an object just like a number or a string. It can be put into a variable and passed to another function. To do this, the function name is written **without parentheses**:\n\n```python\ndef double(x):\n    return x * 2\n\nf = double          # without parentheses — the function itself, not the result of a call\nprint(f(5))         # 10\nprint(double)       # <function double at 0x...>\nprint(double(5))    # 10 — with parentheses the function is called\n```\n\nYou can pass:\n\n- your own functions created with `def`: `double`;\n- anonymous `lambda` functions, which you studied in the lesson on recursion and lambda: `lambda x: x * 2`;\n- built-in functions: `int`, `str`, `float`, `len`, `abs`, `bool`;\n- type methods written through the type name: `str.upper`, `str.lower`, `str.strip`. The notation `str.upper(s)` means the same as `s.upper()`.\n\n```python\nprint(str.upper(\"кот\"))     # КОТ — the same as \"кот\".upper()\nprint(str.strip(\"  да \"))   # да\n```\n\nImportant: we pass the function **without parentheses**. The parentheses will be added by the function we gave it to — it will call it itself for each element. If you write `map(int(), ...)`, Python first calls `int()` without an argument (getting 0) and tries to pass a number to `map` instead of a function.\n\n## map() — apply a function to each element\n### How map() works\n`map(function, sequence)` applies the function to **each** element and produces the results in the same order. The name comes from \"to map\": each element is \"mapped\" to a new value.\n\n```python\nwords = [\"кот\", \"пёс\", \"ёж\"]\nupper = map(str.upper, words)\nprint(list(upper))              # ['КОТ', 'ПЁС', 'ЁЖ']\n\nprint(list(map(len, words)))    # [3, 3, 2]\nprint(list(map(abs, [-3, 5, -1])))   # [3, 5, 1]\n```\n\nCompare this with how the same thing is written with a loop:\n\n```python\nresult = []\nfor w in words:\n    result.append(w.upper())\nprint(result)                   # ['КОТ', 'ПЁС', 'ЁЖ']\n```\n\n`map` does the same — create an empty list, iterate, apply, append — in one line.\n\n### map() returns an iterator\nLike `zip`, the `map` function returns not a list but a **single-use iterator**: the values are computed one at a time, when they are requested. To see everything at once, use `list()`; in a `for` loop the iterator can be iterated directly.\n\n```python\nm = map(int, [\"1\", \"2\", \"3\"])\nprint(m)                        # <map object at 0x...>\nprint(list(m))                  # [1, 2, 3]\nprint(list(m))                  # [] — the iterator is exhausted\n\nfor n in map(int, [\"10\", \"20\"]):\n    print(n * 2, end=\" \")       # 20 40\nprint()\n```\n\n### The main technique: numbers from one line\nThe most common use of `map` is turning a string of space-separated numbers into a list of numbers. Previously this required a loop; now it takes one line:\n\n```python\nline = \"3 14 15 92\"             # as if read with input()\nnums = list(map(int, line.split()))\nprint(nums)                     # [3, 14, 15, 92]\nprint(nums[1] + nums[2])        # 29\n```\n\nYou can also unpack directly into variables — unpacking works with an iterator too:\n\n```python\na, b = map(int, \"7 5\".split())\nprint(a + b)                    # 12\n```\n\nThe reverse task is printing numbers separated by spaces. `join` joins only strings, so the numbers are first converted to strings with `map(str, ...)`:\n\n```python\nnums = [1, 2, 3]\nprint(\" \".join(map(str, nums)))     # 1 2 3\nprint(\"+\".join(map(str, nums)))     # 1+2+3\n```\n\n### map() with lambda and your own functions\nIf there's no ready-made function, write a `lambda` or your own function with `def`:\n\n```python\nprices = [100, 250, 80]\nwith_tax = list(map(lambda p: p * 1.2, prices))\nprint(with_tax)                 # [120.0, 300.0, 96.0]\n\ndef grade(score):\n    if score >= 90:\n        return \"отлично\"\n    elif score >= 60:\n        return \"зачёт\"\n    return \"незачёт\"\n\nprint(list(map(grade, [95, 70, 30])))   # ['отлично', 'зачёт', 'незачёт']\n```\n\nThe function that `map` receives must take **one argument** — the current element — and **return** a new value. If the function returns nothing (for example, it only prints), you get a list of `None`.\n\n### map() with several sequences\nIf you pass several sequences to `map`, the function receives one element from each — as in `zip`. As with `zip`, it stops at the shortest one:\n\n```python\na = [1, 2, 3]\nb = [10, 20, 30]\nprint(list(map(lambda x, y: x + y, a, b)))   # [11, 22, 33]\n```\n\n## filter() — keep the matching elements\n### How filter() works\n`filter(function, sequence)` goes through the elements and keeps only those for which the function returned a **truthy** value. The rest are discarded. The checking function is often called a **predicate**.\n\n```python\nnums = [5, -2, 8, 0, -7, 3]\npositive = filter(lambda x: x > 0, nums)\nprint(list(positive))           # [5, 8, 3]\n\nwords = [\"кот\", \"123\", \"дом7\", \"42\"]\nprint(list(filter(str.isdigit, words)))   # ['123', '42']\n```\n\nThe same result with a loop:\n\n```python\nresult = []\nfor x in nums:\n    if x > 0:\n        result.append(x)\nprint(result)                   # [5, 8, 3]\n```\n\nNote the difference from `map`: `map` **changes** each element but doesn't change their count; `filter` **doesn't change** the elements but can reduce their count.\n\n### filter() also returns an iterator\n```python\nf = filter(lambda x: x % 2 == 0, range(10))\nprint(f)                        # <filter object at 0x...>\nprint(list(f))                  # [0, 2, 4, 6, 8]\nprint(list(f))                  # [] — single-use\n```\n\n### filter(None, ...) — remove \"empty\" values\nIf you pass `None` instead of a function, `filter` keeps the elements that are **truthy by themselves**. You remember the truthiness rules: `0`, `\"\"`, `[]`, `None` and `False` are false. This is a convenient way to remove empty strings and zeros:\n\n```python\nparts = \"a,,b,,,c\".split(\",\")\nprint(parts)                    # ['a', '', 'b', '', '', 'c']\nprint(list(filter(None, parts)))     # ['a', 'b', 'c']\nprint(list(filter(None, [0, 3, 0, 7])))   # [3, 7]\n```\n\n### A predicate must return \"yes\" or \"no\"\n`filter` looks only at the truthiness of the result. A predicate can return `True`/`False` or any value — it will be checked as a condition:\n\n```python\ndef is_long(word):\n    return len(word) >= 4\n\nprint(list(filter(is_long, [\"кот\", \"собака\", \"ёж\", \"слон\"])))   # ['собака', 'слон']\n```\n\n### map and filter together\nThe functions are easy to combine: the result of one is passed into another. Such code should be read from the inside out:\n\n```python\nline = \"4 -1 7 0 -3 10\"\nnums = map(int, line.split())                # strings -> numbers\npositive = filter(lambda x: x > 0, nums)     # only positive ones\nsquares = map(lambda x: x * x, positive)     # squares\nprint(list(squares))                         # [16, 49, 100]\n```\n\nIf the chain becomes long and hard to follow, it's better to write a regular loop: clear code matters more than short code.\n\n## sorted() — a sorted copy\n### sorted() and the sort() method\nYou already know the list method `sort()`: it sorts **the list itself** and returns `None`. The `sorted()` function works differently: it creates a **new** sorted list and leaves the original data untouched.\n\n```python\nnums = [5, 2, 9, 1]\ns = sorted(nums)\nprint(s)                        # [1, 2, 5, 9]\nprint(nums)                     # [5, 2, 9, 1] — the original list hasn't changed\n\nnums.sort()\nprint(nums)                     # [1, 2, 5, 9] — but sort() changes the list itself\n```\n\nThe second difference: the `sort()` method exists only for lists, while `sorted()` accepts **anything iterable** — a string, a tuple, a set, a dictionary, a `range`, a `map`. The result is always a list:\n\n```python\nprint(sorted(\"питон\"))          # ['и', 'н', 'о', 'п', 'т']\nprint(\"\".join(sorted(\"питон\"))) # инопт\nprint(sorted((3, 1, 2)))        # [1, 2, 3]\nprint(sorted({30, 10, 20}))     # [10, 20, 30]\nprint(sorted({\"b\": 1, \"a\": 2})) # ['a', 'b'] — a dictionary gives its keys\n```\n\n### The reverse parameter\nAs with `sort()`, the `reverse=True` parameter sorts in descending order:\n\n```python\nprint(sorted([5, 2, 9, 1], reverse=True))   # [9, 5, 2, 1]\n```\n\n### How elements are compared\n- Numbers — by value. `int` and `float` can be mixed.\n- Strings — character by character, by character codes, like in a dictionary. An important detail: all **uppercase letters come before lowercase ones** (and Latin letters before Cyrillic ones), and digits come before letters.\n- Tuples — by the first element, if equal — by the second, and so on.\n- Elements of different types that can't be compared (a number and a string) raise a `TypeError`.\n\n```python\nprint(sorted([\"банан\", \"Яблоко\", \"арбуз\"]))   # ['Яблоко', 'арбуз', 'банан']\nprint(sorted([(2, \"b\"), (1, \"z\"), (2, \"a\")])) # [(1, 'z'), (2, 'a'), (2, 'b')]\n# sorted([3, \"2\"])  -> TypeError: '<' not supported between instances of 'str' and 'int'\n```\n\n### The key parameter — sorting by a feature\nThe `key` parameter is a function that computes a **sort key** for each element. The elements are ordered by their keys, but the result contains **the elements themselves**, not the keys. The `sort()` method has the same `key` parameter.\n\n```python\nwords = [\"слон\", \"ёж\", \"бегемот\", \"кот\"]\nprint(sorted(words, key=len))   # ['ёж', 'кот', 'слон', 'бегемот']\n\nnums = [-7, 3, -1, 5]\nprint(sorted(nums, key=abs))    # [-1, 3, 5, -7]\n\nnames = [\"борис\", \"Анна\", \"вера\", \"Глеб\"]\nprint(sorted(names))                  # ['Анна', 'Глеб', 'борис', 'вера']\nprint(sorted(names, key=str.lower))   # ['Анна', 'борис', 'вера', 'Глеб']\n```\n\n`key=str.lower` is the standard way to sort strings **case-insensitively**: the lowercase versions are compared, and the result keeps the original words.\n\nSorting numbers written as strings is a common trap: strings are compared character by character, and `\"10\"` ends up before `\"9\"`. The `int` key solves the problem:\n\n```python\ndata = [\"10\", \"9\", \"100\", \"25\"]\nprint(sorted(data))             # ['10', '100', '25', '9'] — as strings\nprint(sorted(data, key=int))    # ['9', '10', '25', '100'] — as numbers\n```\n\n### A lambda key and sorting records\nMost often `key` is written with a `lambda`. For example, let's sort \"name, score\" pairs by score:\n\n```python\nstudents = [(\"Анна\", 90), (\"Борис\", 75), (\"Вера\", 88)]\nby_score = sorted(students, key=lambda p: p[1], reverse=True)\nprint(by_score)\n# [('Анна', 90), ('Вера', 88), ('Борис', 75)]\n```\n\n### Sorting by several features\nIf the key is a **tuple**, the elements are compared first by the first value of the tuple, and if they're equal — by the second. And to make one feature go in descending order and another in ascending order, the sign of the numeric feature is flipped:\n\n```python\nstudents = [(\"Вера\", 88), (\"Анна\", 90), (\"Глеб\", 88), (\"Борис\", 75)]\nresult = sorted(students, key=lambda p: (-p[1], p[0]))\nprint(result)\n# [('Анна', 90), ('Вера', 88), ('Глеб', 88), ('Борис', 75)]\n```\n\nHere `-p[1]` gives descending order by score, and `p[0]` orders people with the same score alphabetically.\n\n### Sort stability\nSorting in Python is **stable**: elements with the same key keep their original order relative to each other.\n\n```python\nwords = [\"дом\", \"кит\", \"ад\", \"сон\"]\nprint(sorted(words, key=len))   # ['ад', 'дом', 'кит', 'сон']\n```\n\nThe words «дом», «кит», «сон» have the same length and stayed in the order they were in.\n\n### Sorting a dictionary\n`sorted(dictionary)` returns the sorted **keys**. To sort the pairs by value, sort `items()`:\n\n```python\nstock = {\"яблоки\": 12, \"груши\": 5, \"сливы\": 30}\nfor name in sorted(stock):\n    print(name, stock[name])\n# груши 5\n# сливы 30\n# яблоки 12\n\nfor name, count in sorted(stock.items(), key=lambda p: p[1], reverse=True):\n    print(name, count)\n# сливы 30\n# яблоки 12\n# груши 5\n```\n\n### sort() or sorted()?\n- `a.sort()` — when the original order is no longer needed: the list is changed in place, and no extra copy is created.\n- `sorted(a)` — when the original list must be kept, when the input isn't a list (a string, a dictionary, a `map`), or when the result is needed right away in an expression: `\" \".join(sorted(words))`.\n\nA common mistake is `a = a.sort()`. The method returns `None`, and the variable `a` ends up holding `None`.\n\n## reversed() — reverse order\n### How reversed() works\n`reversed(sequence)` returns an **iterator** that produces the elements **from the end to the beginning**. The original data is neither changed nor copied.\n\n```python\na = [1, 2, 3, 4]\nfor x in reversed(a):\n    print(x, end=\" \")           # 4 3 2 1\nprint()\nprint(a)                        # [1, 2, 3, 4] — unchanged\n\nr = reversed(a)\nprint(r)                        # <list_reverseiterator object at 0x...>\nprint(list(r))                  # [4, 3, 2, 1]\nprint(list(r))                  # [] — the iterator is single-use\n```\n\nWith a string, `reversed` produces characters, so the string is assembled with `join`:\n\n```python\ns = \"привет\"\nprint(\"\".join(reversed(s)))     # тевирп\nprint(s[::-1])                  # тевирп — the same result with a slice\n```\n\n`reversed` works great with `range` — it's a convenient way to count backwards without thinking about the bounds and a negative step:\n\n```python\nfor i in reversed(range(1, 6)):\n    print(i, end=\" \")           # 5 4 3 2 1\nprint()\n```\n\n### What you can pass to reversed()\n`reversed()` needs an object with **an order and a length**: a list, a tuple, a string, a `range`, a dictionary (produces keys from the end). Sets have no order, and iterators like `map` or `zip` don't know their length, so they cause an error:\n\n```python\nprint(list(reversed((1, 2, 3))))           # [3, 2, 1]\nprint(list(reversed({\"a\": 1, \"b\": 2})))    # ['b', 'a']\n# reversed({1, 2, 3})  -> TypeError: 'set' object is not reversible\n# reversed(map(int, \"12\"))  -> TypeError: 'map' object is not reversible\n```\n\nIf you need to reverse an iterator, first convert it into a list: `reversed(list(m))`.\n\n### Three ways to reverse a list\n- `a.reverse()` — a method: **changes the list itself**, returns `None`;\n- `a[::-1]` — a slice: creates a **new list**, leaves the original untouched;\n- `reversed(a)` — a function: an **iterator** without copying, convenient in a `for` loop.\n\n```python\na = [1, 2, 3]\nb = a[::-1]\nprint(a, b)                     # [1, 2, 3] [3, 2, 1]\na.reverse()\nprint(a)                        # [3, 2, 1]\n```\n\nDon't confuse `reversed()` and `sorted(..., reverse=True)`: the first simply flips the existing order, the second sorts in descending order.\n\n```python\na = [3, 1, 2]\nprint(list(reversed(a)))           # [2, 1, 3]\nprint(sorted(a, reverse=True))     # [3, 2, 1]\n```\n\n## Common mistakes\n- **Parentheses on the function being passed.** `map(int(), ...)` or `key=len()` is an error. You need `map(int, ...)`, `key=len`.\n- **Printing an iterator.** `print(map(...))` shows `<map object ...>`. Wrap it in `list()` or use `join`.\n- **Going through an iterator a second time.** The results of `map`, `filter`, `reversed` can be iterated only once. If you need them several times, save `list(...)`.\n- **`join` with numbers.** `\" \".join([1, 2])` is a `TypeError`. Use `map(str, ...)` first.\n- **`a = a.sort()`.** The method returns `None`. Either `a.sort()` or `a = sorted(a)`.\n- **Sorting number strings without `key=int`.** `\"10\"` ends up before `\"9\"`.\n- **Expecting `sorted` to return a string.** `sorted(\"кот\")` is a list of characters; the string is assembled with `\"\".join(...)`.\n- **`reversed` on a set or an iterator.** Use `list()` first.\n- **The function for `map` returns nothing.** Without `return` you get a list of `None`.\n\n## Practical tips\n- Numbers from a line: `nums = list(map(int, input().split()))`.\n- Printing numbers separated by spaces: `print(\" \".join(map(str, nums)))`.\n- Keeping the matching elements: `list(filter(lambda x: condition, a))`.\n- Removing empty strings: `list(filter(None, parts))`.\n- Sorting without spoiling the original list: `sorted(a)`.\n- Case-insensitive: `sorted(words, key=str.lower)`; by length: `key=len`; by several features: a tuple key.\n- Going from the end: `for x in reversed(a)`.\n- If a chain of `map`, `filter` and `lambda` is hard to read, rewrite it as a loop. The goal is clear code.",
  "tasks": [
   {
    "q": "Read a line of integers and print their squares. Use map() with lambda.\n\nInput:\nOne line — integers separated by spaces (at least one).\n\nOutput:\nOne line — the squares of the numbers in the same order separated by spaces.",
    "method": "The first map turns strings into numbers, the second squares each number. For output we convert the numbers back to strings with map(str, ...) and join them with join."
   },
   {
    "q": "Keep only the even numbers in the list. Use filter().\n\nInput:\nOne line — integers separated by spaces (at least one).\n\nOutput:\nOne line — the even numbers in the original order separated by spaces. If there are no even numbers, print «нет» (none).",
    "method": "filter keeps the elements for which the lambda returned True. We save the result as a list: that way it can be both checked for emptiness and printed."
   },
   {
    "q": "Print the words of the line twice: first in alphabetical order, then by length (words of the same length in their original order). Use sorted().\n\nInput:\nOne line — words separated by spaces, all letters lowercase (at least one word).\n\nOutput:\nTwo lines: the words in alphabetical order separated by spaces; the words in ascending order of length separated by spaces.",
    "method": "sorted returns a new list; the original words doesn't change, so it can be sorted a second time in a different way. Sorting is stable: with key=len, words of the same length keep their original order."
   },
   {
    "q": "Print the numbers in descending order, and on the second line — the original list unchanged, to make sure that sorted() didn't spoil it.\n\nInput:\nOne line — integers separated by spaces (at least one).\n\nOutput:\nTwo lines: the numbers in descending order separated by spaces; the original numbers in the original order separated by spaces.",
    "method": "Be sure to convert the numbers to int: otherwise the strings would be compared character by character. sorted(..., reverse=True) gives a new list in descending order, while nums stays the same."
   },
   {
    "q": "Print the words of the line in reverse order, and each word written backwards. Use reversed().\n\nInput:\nOne line — words separated by spaces (at least one).\n\nOutput:\nTwo lines: the words in reverse order separated by spaces; the original words in order, but each one reversed, separated by spaces.",
    "method": "reversed(words) produces the words from the end, and join joins them. To reverse a single word, reversed(w) produces the characters from the end, and \"\".join assembles them back into a string; map applies this to each word."
   },
   {
    "q": "The line contains comma-separated values, but some values are empty (commas follow each other or stand at the edges). Remove the empty values with filter(None, ...).\n\nInput:\nOne line — values separated by commas without spaces.\n\nOutput:\nTwo lines: the number of non-empty values; the non-empty values separated by spaces (if there are none — an empty line).",
    "method": "split(\",\") leaves empty strings where commas follow each other or stand at the edges. filter(None, ...) keeps only truthy values, and an empty string is false."
   },
   {
    "q": "Sort the numbers by their absolute value. Leave numbers with the same absolute value in their original order. Use sorted() with key=abs.\n\nInput:\nOne line — integers separated by spaces (at least one).\n\nOutput:\nOne line — the numbers ordered by ascending absolute value, separated by spaces.",
    "method": "key=abs means: compare the absolute values but output the numbers themselves. sorted also accepts a map iterator, and the sorting is stable, so -2 and 2 stay in the order they appeared."
   },
   {
    "q": "You are given the participants' results. Print a table sorted by score in descending order, and for equal scores — by name in alphabetical order. Use sorted() with a tuple key.\n\nInput:\nThe first line is an integer n (1 to 20).\nThen n lines — a name (one word) and an integer score separated by a space. The names are different.\n\nOutput:\nn lines in the format «name score» in the required order.",
    "method": "We store each participant as a tuple (name, numeric score). The key (-p[1], p[0]) first compares minus the score — so a higher score comes earlier — and for equal scores, the names alphabetically."
   },
   {
    "q": "Keep only the words that are at least k letters long, convert them to uppercase and print them in alphabetical order. Use filter(), map() and sorted().\n\nInput:\nThe first line is words of lowercase letters separated by spaces.\nThe second line is an integer k (1 to 20).\n\nOutput:\nOne line — the matching words in uppercase in alphabetical order separated by spaces. If there are no such words, print «пусто» (empty).",
    "method": "The chain is read step by step: filter selects the long words, map(str.upper, ...) converts them to uppercase, sorted builds a sorted list. The list can be checked for emptiness."
   },
   {
    "q": "Count how many times each word occurs and print the words in descending order of frequency, and for equal frequency — in alphabetical order. Use a dictionary and sorted() on items().\n\nInput:\nOne line — words of lowercase letters separated by spaces (at least one).\n\nOutput:\nFor each distinct word — a line «word count» in the required order (for example, for the input «раз» the output is «раз 1»).",
    "method": "The dictionary counts the words using get with a default of zero. items() gives pairs (word, count), and the key (-count, word) sorts by descending frequency and alphabetically for equal counts."
   }
  ],
  "quiz": [
   {
    "q": "What will print(list(map(len, [\"ab\", \"\", \"xyz\"]))) print?",
    "o": [
     "['ab', '', 'xyz']",
     "[2, 0, 3]",
     "5",
     "[2, 3]"
    ],
    "e": "map applies len to each element; the number of elements doesn't change, and an empty string gives 0."
   },
   {
    "q": "Why does map(int(), [\"1\", \"2\"]) cause an error?",
    "o": [
     "map doesn't work with strings",
     "int() without an argument returns 0, and a number is passed to map instead of a function",
     "You must write map(\"1\", int)",
     "There's no error"
    ],
    "e": "A function is passed without parentheses: map(int, ...). With parentheses it is called immediately."
   },
   {
    "q": "What will print(list(filter(None, [0, \"\", \"a\", 5, []]))) print?",
    "o": [
     "[0, '', 'a', 5, []]",
     "[]",
     "['a', 5]",
     "[0, '']"
    ],
    "e": "filter(None, ...) keeps only truthy values; 0, an empty string and an empty list are false."
   },
   {
    "q": "What will the code print?\n\nm = map(str, [1, 2])\nprint(list(m), list(m))",
    "o": [
     "['1', '2'] ['1', '2']",
     "['1', '2'] []",
     "[1, 2] [1, 2]",
     "An error"
    ],
    "e": "map returns a single-use iterator: the second pass produces nothing."
   },
   {
    "q": "How does sorted(a) differ from a.sort()?",
    "o": [
     "No difference",
     "sorted sorts in descending order",
     "sorted returns a new list and doesn't change a, while sort changes a and returns None",
     "sort works with strings, but sorted doesn't"
    ],
    "e": "sorted creates a copy and works with any iterable object; the sort method exists only for lists and changes the list itself."
   },
   {
    "q": "What will print(sorted([\"10\", \"9\", \"100\"])) print?",
    "o": [
     "['9', '10', '100']",
     "['10', '100', '9']",
     "['100', '10', '9']",
     "An error"
    ],
    "e": "Strings are compared character by character: '1' < '9', so '10' and '100' come before '9'. Numeric order requires key=int."
   },
   {
    "q": "What will print(sorted([\"кот\", \"ёж\", \"слон\", \"ад\"], key=len)) print?",
    "o": [
     "['ад', 'ёж', 'кот', 'слон']",
     "['ёж', 'ад', 'кот', 'слон']",
     "['слон', 'кот', 'ёж', 'ад']",
     "[2, 2, 3, 4]"
    ],
    "e": "The lengths are compared, but the words themselves end up in the result. Sorting is stable: 'ёж' and 'ад' have the same length and stay in their original order."
   },
   {
    "q": "Which key sorts (name, score) pairs by descending score, and for equal scores — by name?",
    "o": [
     "key=lambda p: (p[1], p[0])",
     "key=lambda p: (-p[1], p[0])",
     "key=lambda p: -p[0]",
     "key=(-1, 0)"
    ],
    "e": "A tuple is compared element by element: minus the score gives descending order, and the name gives alphabetical order for equal scores."
   },
   {
    "q": "What will print(\"\".join(reversed(\"abc\"))) print?",
    "o": [
     "abc",
     "['c', 'b', 'a']",
     "cba",
     "<reversed object>"
    ],
    "e": "reversed produces the characters from the end, and join joins them into a string."
   },
   {
    "q": "What happens with reversed({1, 2, 3})?",
    "o": [
     "It produces 3, 2, 1",
     "TypeError: a set has no order",
     "It returns an empty iterator",
     "It sorts the set"
    ],
    "e": "reversed works with objects that have an order and a length; a set is unordered, so a TypeError occurs."
   }
  ]
 }
});
