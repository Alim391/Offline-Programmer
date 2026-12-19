addTranslations("en", {
 "pyj-9-1": {
  "body": "## What a `list` is\nUntil now, each variable has held **one** value: one number, one string, one boolean. But real tasks almost always involve a lot of data: a student's marks for the term, a shopping list, the temperature for each day of the week, the names of all chat members. Creating a separate variable for each value (`mark1`, `mark2`, `mark3`…) is inconvenient: there may be a hundred of them or none at all, and the number is often unknown in advance.\n\nFor such cases Python has the **list** — the `list` data type. A list is an **ordered collection** of values stored in a single variable. The values inside a list are called **elements**. Each element has its own place — a **position** (index) — so the order of elements is preserved: the list stays exactly as you wrote it until you change it yourself.\n\n```python\nmarks = [5, 4, 5, 3, 4]\nprint(marks)          # [5, 4, 5, 3, 4]\nprint(type(marks))    # <class 'list'>\n```\n\nIt is handy to picture a list as a row of numbered cells or as the cars of a train: each car has a number, each carries some cargo, and the cars go in a particular order.\n\nThe main properties of a list:\n\n- **ordered** — elements are stored in the order in which they were put in;\n- **index access** — you can access any element by its number, just like a character of a string;\n- **mutable** — unlike a string, a list can be changed: you can replace elements, add new ones and remove old ones;\n- **elements of any type** — one list can contain numbers, strings, booleans and even other lists;\n- **duplicates allowed** — the same value can appear in a list any number of times.\n\nMuch of what you know about strings also works for lists: indices, negative indices, slices, the `len()` function, the `in` operator, iterating with a `for` loop. A string is a sequence of **characters**, while a list is a sequence of **any values**. That is why this topic will feel familiar.\n\n## Creating lists\n### Square brackets\nThe most common way is to list the elements separated by commas in **square brackets**:\n\n```python\nfruits = [\"яблоко\", \"банан\", \"вишня\"]\nprimes = [2, 3, 5, 7, 11]\nflags = [True, False, True]\nprint(fruits)   # ['яблоко', 'банан', 'вишня']\nprint(primes)   # [2, 3, 5, 7, 11]\nprint(flags)    # [True, False, True]\n```\n\nNote: when a whole list is printed, `print()` shows square brackets, commas followed by spaces, and strings in **single** quotes. This is the \"internal\" representation of the list, convenient for checking. You can put a comma after the last element — it's not an error, Python simply ignores it. This is often done when the elements are written in a column:\n\n```python\ndays = [\n    \"понедельник\",\n    \"вторник\",\n    \"среда\",\n]\nprint(days)   # ['понедельник', 'вторник', 'среда']\n```\n\n### An empty list\nA list may contain no elements at all. An empty list is written as `[]` or `list()`:\n\n```python\nempty = []\nalso_empty = list()\nprint(empty)        # []\nprint(also_empty)   # []\nprint(bool(empty))  # False\nprint(bool([0]))    # True\n```\n\nLike an empty string, an empty list is considered a **falsy** value, and any non-empty one is truthy (even if it contains `0`). So the check \"is there anything in the list\" can be written briefly: `if items:`.\n\n### The list() function\nThe `list()` function turns into a list any sequence that can be iterated with a `for` loop. For example, a string — then each character becomes a separate element:\n\n```python\nletters = list(\"кот\")\nprint(letters)       # ['к', 'о', 'т']\n```\n\nOr the result of `range()` — an easy way to get a list of consecutive numbers:\n\n```python\nnums = list(range(5))\nprint(nums)                     # [0, 1, 2, 3, 4]\nprint(list(range(1, 11, 3)))    # [1, 4, 7, 10]\n```\n\n`range(5)` itself is not a list: if you write `print(range(5))`, it prints `range(0, 5)`. The `list()` function \"unpacks\" the range into a real list.\n\n### A list from an input line: split()\nYou already know the string method `split()`. Now we can say exactly what it does: it **returns a list** of strings.\n\n```python\nline = \"10 20 30\"\nparts = line.split()\nprint(parts)          # ['10', '20', '30']\nprint(type(parts))    # <class 'list'>\n```\n\nThis is the main way to get a list from input data: the user enters several values on one line separated by spaces, and the program does `input().split()`:\n\n```python\nwords = input().split()   # input: красный зелёный синий\nprint(words)              # ['красный', 'зелёный', 'синий']\n```\n\nImportant: the elements of such a list are **strings**, even if the user typed digits. `'10'` and `10` are different values. How to turn all the elements into numbers is covered below, in the section on changing elements.\n\n### List length: len()\nThe `len()` function, familiar from strings, returns the **number of elements** for a list:\n\n```python\nfruits = [\"яблоко\", \"банан\", \"вишня\"]\nprint(len(fruits))    # 3\nprint(len([]))        # 0\nprint(len([[1, 2], [3]]))   # 2 — the outer list has two elements\n```\n\nYou will need the length all the time: to find the last index (`len(a) - 1`), to iterate over indices with `range(len(a))`, to find the middle of a list (`len(a) // 2`).\n\n### Repeating an element: [0] * n\nSometimes you need a list of `n` identical elements, for example zeros. Just as a string can be repeated with the `*` operator, so can a list:\n\n```python\nzeros = [0] * 5\nprint(zeros)        # [0, 0, 0, 0, 0]\nprint([\"-\"] * 3)    # ['-', '-', '-']\n```\n\nWe'll talk more about the `+` and `*` operations for lists in the next lesson.\n\n## Types of list elements\nA list element can be a value of **any** type: `int`, `float`, `str`, `bool`, `None`, `complex` and even another list. Types can be mixed:\n\n```python\nperson = [\"Анна\", 25, 1.68, True]\nprint(person)            # ['Анна', 25, 1.68, True]\nprint(type(person[0]))   # <class 'str'>\nprint(type(person[1]))   # <class 'int'>\nprint(type(person[2]))   # <class 'float'>\nprint(type(person[3]))   # <class 'bool'>\n```\n\nEach element keeps its own type: a list doesn't turn everything into strings or numbers.\n\n### A list inside a list\nAn element can also be another list. Such a list is called **nested**:\n\n```python\ntable = [[1, 2, 3], [4, 5, 6]]\nprint(table)        # [[1, 2, 3], [4, 5, 6]]\nprint(len(table))   # 2\nprint(table[1])     # [4, 5, 6]\n```\n\nWe'll look at nested lists in detail in a separate lesson; for now it's enough to know that this is possible.\n\n### When to mix types and when not to\nPython allows mixing types, but in practice a list most often holds **homogeneous** data: only numbers, only names, only prices. That makes it easier to work with: for example, all the elements can be added up in a loop. If numbers and strings end up mixed in a list, the addition breaks:\n\n```python\ndata = [10, \"20\", 30]\ntotal = 0\nfor x in data:\n    total += x    # TypeError: unsupported operand type(s) for +=: 'int' and 'str'\n```\n\n> Rule: keep data of the same type in one list. A set of different facts about one object (name, age, height) is better stored later in a dictionary or a class.\n\n## Indexing\nList elements are numbered exactly like the characters of a string: **starting from zero**. The first element has index `0`, the second `1`, and so on. The last element has index `len(a) - 1`.\n\n```python\ncolors = [\"красный\", \"зелёный\", \"синий\", \"белый\"]\n#  index:     0          1         2        3\nprint(colors[0])    # красный\nprint(colors[2])    # синий\nprint(colors[3])    # белый\n```\n\nAn index can be stored in a variable and computed:\n\n```python\ncolors = [\"красный\", \"зелёный\", \"синий\", \"белый\"]\ni = 1\nprint(colors[i])                    # зелёный\nprint(colors[i + 1])                # синий\nprint(colors[len(colors) - 1])      # белый\nprint(colors[len(colors) // 2])     # синий — the element in the middle\n```\n\nAn index must be an **integer**. Writing `colors[1.0]` causes the error `TypeError: list indices must be integers or slices, not float`. So if the index comes from input, don't forget `int(input())`.\n\n### Out-of-range error\nIf you access an index that doesn't exist, the program stops with an `IndexError`:\n\n```python\ncolors = [\"красный\", \"зелёный\", \"синий\"]\nprint(colors[3])   # IndexError: list index out of range\n```\n\nIn a list of three elements, the indices are `0`, `1`, `2`. There is no index `3`. This is the most common mistake when working with lists: people forget that counting starts from zero. A safe index `i` satisfies the condition `0 <= i < len(a)`, and you can check it in advance:\n\n```python\ncolors = [\"красный\", \"зелёный\", \"синий\"]\ni = 5\nif 0 <= i < len(colors):\n    print(colors[i])\nelse:\n    print(\"Нет такого элемента\")   # Нет такого элемента\n```\n\n### Iterating over indices\nTo go through all the elements together with their numbers, use the familiar `range(len(a))`:\n\n```python\ncolors = [\"красный\", \"зелёный\", \"синий\"]\nfor i in range(len(colors)):\n    print(i, colors[i])\n# 0 красный\n# 1 зелёный\n# 2 синий\n```\n\n## Negative indexing\nAs with strings, elements can be counted **from the end** using negative indices: `-1` is the last element, `-2` the second to last, and so on.\n\n```python\nnums = [10, 20, 30, 40, 50]\n#  positive:      0   1   2   3   4\n#  negative:      -5  -4  -3  -2  -1\nprint(nums[-1])   # 50\nprint(nums[-2])   # 40\nprint(nums[-5])   # 10\n```\n\nA negative index `-k` is simply shorthand for `len(a) - k`. Writing `nums[-1]` is shorter and clearer than `nums[len(nums) - 1]`, so `-1` is always used for \"the last element\".\n\nThere are limits here too: in a list of five elements, the \"farthest\" negative index is `-5`. Writing `nums[-6]` causes an `IndexError`.\n\nAn empty list has neither a first nor a last element: `[][0]` and `[][-1]` both give an `IndexError`. If a list may turn out to be empty, check its length or truthiness first.\n\n```python\nitems = []\nif items:\n    print(items[-1])\nelse:\n    print(\"Список пуст\")   # Список пуст\n```\n\n## Slices\nA slice lets you get **part of a list** — a new list of several elements. The syntax is the same as for strings: `a[start:stop:step]`.\n\n- `start` — the index to start from (inclusive), `0` by default;\n- `stop` — the index to stop at (**exclusive**), by default to the end;\n- `step` — the step, `1` by default.\n\n```python\nnums = [0, 10, 20, 30, 40, 50, 60]\nprint(nums[1:4])    # [10, 20, 30]\nprint(nums[:3])     # [0, 10, 20] — the first three\nprint(nums[4:])     # [40, 50, 60] — from index 4 to the end\nprint(nums[-3:])    # [40, 50, 60] — the last three\nprint(nums[:-1])    # [0, 10, 20, 30, 40, 50] — everything except the last\nprint(nums[::2])    # [0, 20, 40, 60] — every second element\nprint(nums[1::2])   # [10, 30, 50] — elements with odd indices\nprint(nums[::-1])   # [60, 50, 40, 30, 20, 10, 0] — in reverse order\nprint(nums[:])      # [0, 10, 20, 30, 40, 50, 60] — all elements\n```\n\nThe number of elements in the slice `a[start:stop]` (with step 1 and valid bounds) is `stop - start`. So `a[:k]` is exactly the first `k` elements, and `a[k:]` is everything else. Together they make up the whole list.\n\n### Features of slices\n**A slice always returns a list**, even if it has one element or none. Compare an index and a slice:\n\n```python\nnums = [10, 20, 30]\nprint(nums[0])     # 10 — the element itself\nprint(nums[0:1])   # [10] — a list of one element\nprint(nums[5:9])   # [] — an empty list, not an error\n```\n\nSlices **do not cause** an `IndexError`: if the bounds go beyond the list, Python simply trims them to valid ones. This is convenient: `a[:3]` is safe even for a list of one element.\n\nA slice creates a **new** list. The original list is not changed:\n\n```python\nnums = [1, 2, 3, 4]\npart = nums[1:3]\nprint(part)   # [2, 3]\nprint(nums)   # [1, 2, 3, 4]\n```\n\n### Slices and join()\nIf a list contains strings, it is convenient to print the result of a slice with the `join()` method, familiar from strings:\n\n```python\nwords = \"один два три четыре пять\".split()\nprint(\" \".join(words[:3]))      # один два три\nprint(\", \".join(words[::-1]))   # пять, четыре, три, два, один\n```\n\nRemember that `join()` accepts only a list of **strings**: `\" \".join([1, 2])` causes a `TypeError`.\n\n## Changing elements\nHere is the main difference between a list and a string: a list is **mutable**. You can assign a new value to an element by its index:\n\n```python\ncolors = [\"красный\", \"зелёный\", \"синий\"]\ncolors[1] = \"жёлтый\"\nprint(colors)     # ['красный', 'жёлтый', 'синий']\ncolors[-1] = \"чёрный\"\nprint(colors)     # ['красный', 'жёлтый', 'чёрный']\n```\n\nYou can't do this with a string: strings are immutable.\n\n```python\ns = \"кот\"\n# s[0] = \"К\"   -> TypeError: 'str' object does not support item assignment\nletters = list(s)\nletters[0] = \"К\"\nprint(letters)            # ['К', 'о', 'т']\nprint(\"\".join(letters))   # Кот\n```\n\nThis technique — turning a string into a list, changing the necessary characters and joining it back with `\"\".join()` — is often used when a character at a specific position in a string needs to be replaced.\n\nYou can assign only to an **existing** element. Writing `colors[10] = \"белый\"` for a list of three elements causes `IndexError: list assignment index out of range`. To add a new element you need other ways — they are covered in the next lesson.\n\n### Changing an element based on its old value\nA list element can be used in an expression, and the result written back. Augmented assignment operators work too:\n\n```python\nscores = [10, 20, 30]\nscores[0] = scores[0] + 5\nscores[1] += 100\nscores[2] *= 2\nprint(scores)   # [15, 120, 60]\n```\n\n### Swapping elements\nMultiple assignment, which you know from variables, works great with list elements too:\n\n```python\na = [1, 2, 3, 4]\na[0], a[-1] = a[-1], a[0]\nprint(a)    # [4, 2, 3, 1]\n```\n\n### Changing all elements in a loop\nTo change **every** element, iterate over the indices with `range(len(a))` and assign by index. This solves an important task — turning the list of strings from `split()` into a list of numbers:\n\n```python\nnums = \"3 8 15\".split()\nprint(nums)    # ['3', '8', '15']\nfor i in range(len(nums)):\n    nums[i] = int(nums[i])\nprint(nums)    # [3, 8, 15]\n```\n\nNote: the loop `for x in nums: x = int(x)` **will not change** the list. The variable `x` receives the value of the element, but the assignment `x = ...` changes only the variable `x` itself, not the list cell. Elements must be changed through the index: `nums[i] = ...`.\n\n```python\nnums = [1, 2, 3]\nfor x in nums:\n    x = x * 10     # only x changes\nprint(nums)        # [1, 2, 3] — the list hasn't changed\nfor i in range(len(nums)):\n    nums[i] = nums[i] * 10\nprint(nums)        # [10, 20, 30]\n```\n\n### Assigning to a slice\nYou can assign another list to a slice — then a whole chunk is replaced. The length of the new chunk can differ from the old one:\n\n```python\nnums = [1, 2, 3, 4, 5]\nnums[1:3] = [20, 30]\nprint(nums)      # [1, 20, 30, 4, 5]\nnums[1:3] = [0]\nprint(nums)      # [1, 0, 4, 5] — two elements replaced by one\nnums[:2] = []\nprint(nums)      # [4, 5] — the first two elements removed\n```\n\nThis is a powerful but not very obvious technique. For simple changes, assigning by index is enough.\n\n## Common mistakes\n- **Counting from one.** The first element is `a[0]`, the last is `a[-1]` or `a[len(a) - 1]`, but not `a[len(a)]`.\n- **Forgotten numbers.** After `input().split()` the elements are strings. `\"10\" + \"5\"` gives `\"105\"`, not `15`. Convert the elements with `int()` first.\n- **Changing through the loop variable.** `for x in a: x = 0` does not change the list. Use `a[i] = ...`.\n- **Expecting an element from a slice.** `a[0:1]` is a list `[...]`, not the element itself. For a single element, use an index.\n- **Assigning to a non-existent index.** `a[len(a)] = x` is an `IndexError`; that's not how new elements are added.\n- **A fractional index.** `a[len(a) / 2]` is an error because `/` gives a `float`. You need `//`.\n\n## Summary\n- A `list` is an ordered mutable collection of values in square brackets: `[1, 2, 3]`.\n- You can create a list with a literal `[...]`, an empty `[]`, the `list()` function from a string or `range()`, the `split()` method from an input line, or repetition `[0] * n`.\n- `len(a)` is the number of elements.\n- Elements can be of any type, but a list usually holds data of the same type.\n- Indices start at `0`; negative indices count from the end: `a[-1]` is the last element.\n- A slice `a[start:stop:step]` returns a new list and never causes an `IndexError`.\n- An element can be replaced: `a[i] = new_value`; to change all elements, use a loop over `range(len(a))`.",
  "tasks": [
   {
    "q": "Read a line of words and create a list from it. Print the first word, the last word and the number of words.\n\nInput:\nOne line — from 1 to 20 words separated by spaces.\n\nOutput:\nThree lines: the first word, the last word, the number of words (an integer).",
    "method": "The split() method returns a list of words. The first element is words[0], the last is words[-1] (a negative index counts from the end), and the number of elements is len(words). If there is only one word, the first and the last are the same."
   },
   {
    "q": "You are given a list of words and an index k. Print the list element with index k. The index may be negative — then counting goes from the end of the list.\n\nInput:\nThe first line contains from 1 to 20 words separated by spaces.\nThe second line contains an integer k such that the element with index k exists (from -n to n-1, where n is the number of words).\n\nOutput:\nOne word — the list element with index k.",
    "method": "The index arrives as a string, so it must be converted to a number with int(). Then it is enough to access words[k]: Python handles both positive and negative indices by itself."
   },
   {
    "q": "You are given a list of words. Print the first three words separated by spaces, and on the next line the last three words.\n\nInput:\nOne line — from 3 to 20 words separated by spaces.\n\nOutput:\nTwo lines: the first three words separated by spaces; the last three words separated by spaces (in the original order).\n\nExample: for the input «раз два три четыре пять» the output is «раз два три» on the first line and «три четыре пять» on the second.",
    "method": "The slice words[:3] gives the first three elements, the slice words[-3:] the last three. A slice is a list of strings, so it is convenient to join it with the join() method using a space as the separator."
   },
   {
    "q": "Print the words of a line in reverse order.\n\nInput:\nOne line — from 1 to 20 words separated by spaces.\n\nOutput:\nOne line — the same words in reverse order, separated by spaces.\n\nExample: for the input «я учу Python» the output is «Python учу я».",
    "method": "A slice with step -1 (words[::-1]) returns a new list in which the elements go from the end to the beginning. Then join() assembles it into a string."
   },
   {
    "q": "Print the list elements at even positions (with indices 0, 2, 4, ...), and on the second line the elements with odd indices (1, 3, 5, ...).\n\nInput:\nOne line — from 2 to 20 words separated by spaces.\n\nOutput:\nTwo lines: the elements with even indices separated by spaces; the elements with odd indices separated by spaces.\n\nExample: for the input «пн вт ср чт пт сб вс» the output is «пн ср пт вс» on the first line and «вт чт сб» on the second.",
    "method": "A slice with step 2 takes every second element. The slice words[::2] starts at index 0, and words[1::2] at index 1. Both slices are lists of strings, so we print them with join()."
   },
   {
    "q": "Swap the first and last elements of a list and print the resulting list separated by spaces.\n\nInput:\nOne line — from 1 to 20 words separated by spaces.\n\nOutput:\nOne line — the words after the swap, separated by spaces.",
    "method": "A list is mutable, so its elements can be assigned new values by index. The multiple assignment words[0], words[-1] = words[-1], words[0] first evaluates the right-hand side and then writes the values — this way the swap is done in one line without a temporary variable. For a list of one word nothing changes."
   },
   {
    "q": "You are given a line of integers. Convert all list elements to numbers, multiply each one by 2 and print the resulting list as a whole with print().\n\nInput:\nOne line — from 1 to 20 integers separated by spaces (each from -1000 to 1000).\n\nOutput:\nOne line — the list in the form in which print() prints it, for example [2, 4, 6].",
    "method": "After split() the elements are strings. To change each element, we iterate over the indices with range(len(nums)) and write the new value directly into the cell: nums[i] = int(nums[i]) * 2. A for x in nums loop with the assignment x = ... would not change the list. print() outputs the list in square brackets."
   },
   {
    "q": "You are given a list of words, an index i and a new word. If the element with index i exists (0 <= i < list length), replace it with the new word and print the list separated by spaces. Otherwise print «Ошибка» (error).\n\nInput:\nThe first line contains from 1 to 20 words separated by spaces.\nThe second line contains an integer i (from -100 to 100).\nThe third line contains the new word.\n\nOutput:\nOne line — the modified list separated by spaces, or the word «Ошибка».",
    "method": "Before assigning, we check that the index falls within the valid range: the comparison chain 0 <= i < len(words). If the index is out of bounds, the assignment words[i] = ... would cause an IndexError, so we print «Ошибка»."
   },
   {
    "q": "Replace the character at position i in a word (counting from zero) with a given character. Strings are immutable, so turn the string into a list of characters, change the needed element and join the string back together.\n\nInput:\nThe first line contains a word (from 1 to 50 characters).\nThe second line contains an integer i (0 <= i < word length).\nThe third line contains a single character.\n\nOutput:\nOne line — the word after the replacement.",
    "method": "You can't assign to word[i]: a string is immutable. The list(word) function creates a list of characters whose element can be replaced, and \"\".join(letters) glues the characters back into a string without a separator."
   },
   {
    "q": "Replace each list element with the sum of all elements from the beginning of the list up to and including it (such sums are called cumulative sums). For example, [1, 2, 3] becomes [1, 3, 6]. Modify the list itself and print it with print().\n\nInput:\nOne line — from 1 to 20 integers separated by spaces (each from -100 to 100).\n\nOutput:\nOne line — the modified list in the form in which print() prints it.",
    "method": "First we convert all elements to numbers. Then we go through the indices starting from 1: to each element we add the previous one, which by this point already contains the sum of all elements before it. This gives the cumulative sums in a single pass. The augmented operator += works with list elements too."
   }
  ],
  "quiz": [
   {
    "q": "What will print(type([1, 2, 3])) output?",
    "o": [
     "<class 'tuple'>",
     "<class 'list'>",
     "<class 'array'>",
     "<class 'int'>"
    ],
    "e": "A value in square brackets is a list; its type is list."
   },
   {
    "q": "What is len([10, \"a\", [1, 2], True])?",
    "o": [
     "4",
     "5",
     "3",
     "Error: different types"
    ],
    "e": "The list has four elements; the nested list [1, 2] counts as one element."
   },
   {
    "q": "Given the list a = [5, 6, 7, 8]. What will print(a[1]) output?",
    "o": [
     "5",
     "7",
     "6",
     "8"
    ],
    "e": "Indices start at zero, so a[1] is the second element, 6."
   },
   {
    "q": "Given the list a = [5, 6, 7, 8]. What will print(a[-2]) output?",
    "o": [
     "6",
     "8",
     "5",
     "7"
    ],
    "e": "-1 is the last element, -2 the second to last, that is, 7."
   },
   {
    "q": "What happens when you run a = [1, 2, 3] and print(a[3])?",
    "o": [
     "3 is printed",
     "None is printed",
     "An IndexError",
     "[] is printed"
    ],
    "e": "In a list of three elements the indices are 0, 1, 2. There is no index 3 — IndexError."
   },
   {
    "q": "What will print([0, 1, 2, 3, 4, 5][1:4]) output?",
    "o": [
     "[1, 2, 3]",
     "[1, 2, 3, 4]",
     "[0, 1, 2, 3]",
     "[2, 3, 4]"
    ],
    "e": "A slice includes the left bound and excludes the right one: indices 1, 2, 3."
   },
   {
    "q": "What will print([1, 2, 3][5:10]) output?",
    "o": [
     "An IndexError",
     "None",
     "[3]",
     "[]"
    ],
    "e": "Slices don't cause errors: bounds outside the list are trimmed, and you get an empty list."
   },
   {
    "q": "What will this code print: a = [1, 2, 3]; a[0] = 10; print(a)?",
    "o": [
     "[1, 2, 3]",
     "[10, 2, 3]",
     "[10, 1, 2, 3]",
     "Error: a list can't be changed"
    ],
    "e": "A list is mutable: assigning by index replaces the element."
   },
   {
    "q": "What will print(list(\"abc\")) output?",
    "o": [
     "['abc']",
     "['a', 'b', 'c']",
     "abc",
     "[a, b, c]"
    ],
    "e": "list() applied to a string creates a list in which each character is a separate element."
   },
   {
    "q": "Code: a = [1, 2, 3], then for x in a: x = x * 2, then print(a). What will be printed?",
    "o": [
     "[2, 4, 6]",
     "[1, 2, 3]",
     "An error",
     "[1, 2, 3, 2, 4, 6]"
    ],
    "e": "The assignment x = ... changes only the loop variable, not the list elements. Changes must be made through a[i] = ..."
   }
  ]
 },
 "pyj-9-2": {
  "body": "## Lists grow and shrink\nIn the previous lesson you learned to create lists, access elements by index, take slices and replace elements. But so far the length of a list has stayed the same: as many elements as there were at creation, that's how many remained. In real programs this is rare. The user enters numbers one after another, and nobody knows in advance how many there will be. Purchased items are crossed off a shopping list. The results of filtering are collected into a new list that starts out empty.\n\nIn this lesson we'll cover five basic actions:\n\n- **adding** elements — how a list gets longer;\n- **removing** elements — how it gets shorter;\n- **combining** lists — how to join two lists into one;\n- **checking membership** — whether a value is in the list;\n- **iterating** over a list — how to go through all the elements and do something with them.\n\nLists have many special methods (`extend()`, `insert()`, `remove()`, `pop()` and others) — separate lessons are devoted to them. Here we'll take the bare minimum: the `append()` method for adding and the `del` statement for removing. That is enough to solve most tasks.\n\n## Adding elements\n### The append() method\nA method is a function \"attached\" to a value: you have already called string methods, such as `s.upper()` or `s.split()`. Lists have methods too. The main one is `append()`. It adds **one** element **to the end** of the list:\n\n```python\nfruits = [\"яблоко\", \"банан\"]\nfruits.append(\"вишня\")\nprint(fruits)        # ['яблоко', 'банан', 'вишня']\nfruits.append(\"киви\")\nprint(fruits)        # ['яблоко', 'банан', 'вишня', 'киви']\nprint(len(fruits))   # 4\n```\n\nThere is an important difference from string methods. String methods **don't change** the string but return a new one — that's why we wrote `s = s.upper()`. The `append()` method, on the contrary, **changes the list itself** (\"in place\") and returns nothing useful (it returns `None`). That's why the result of `append()` is not assigned anywhere:\n\n```python\nnums = [1, 2]\nnums.append(3)        # correct: the list has changed\nprint(nums)           # [1, 2, 3]\n\nnums = nums.append(4) # BUG: nums is now None\nprint(nums)           # None\n```\n\nThis is one of the most common beginner mistakes. Remember: `a.append(x)` is written on its own line, without `a = ...`.\n\n### Building a list in a loop\nThe most common scenario is to start with an **empty** list and add elements one by one in a loop:\n\n```python\nsquares = []\nfor i in range(1, 6):\n    squares.append(i * i)\nprint(squares)   # [1, 4, 9, 16, 25]\n```\n\nData entered by the user is collected the same way. Suppose the first input line contains the count of numbers `n`, followed by one number per line:\n\n```python\nn = int(input())          # input: 3\nnums = []\nfor i in range(n):\n    nums.append(int(input()))   # input: 7, 2, 9 (each on its own line)\nprint(nums)               # [7, 2, 9]\n```\n\nAnd here is how to collect only the needed elements into a new list — for example, only the even numbers from an input line:\n\n```python\nparts = \"5 8 13 2 10\".split()\nevens = []\nfor p in parts:\n    x = int(p)\n    if x % 2 == 0:\n        evens.append(x)\nprint(evens)   # [8, 2, 10]\n```\n\nNote: `append()` adds exactly **one** element, whatever it is. If you pass it a list, the list goes inside as a whole, as a single element:\n\n```python\na = [1, 2]\na.append([3, 4])\nprint(a)        # [1, 2, [3, 4]]\nprint(len(a))   # 3, not 4\n```\n\n### Adding with += and slices\nYou can also add to the end with the `+=` operator if the right-hand side is a **list**:\n\n```python\na = [1, 2]\na += [3]\nprint(a)        # [1, 2, 3]\na += [4, 5]\nprint(a)        # [1, 2, 3, 4, 5] — both elements were added\n```\n\nIf you need to insert an element not at the end but in the middle, for now you can use assignment to an empty slice from the previous lesson: the slice `a[i:i]` is empty, and if you assign a list to it, its elements are placed before index `i`:\n\n```python\na = [\"a\", \"c\", \"d\"]\na[1:1] = [\"b\"]\nprint(a)   # ['a', 'b', 'c', 'd']\n```\n\nThere is also a special method for inserting into the middle, `insert()` — we'll study it in the lesson on list methods.\n\n### What you can't do\nYou can't \"add\" an element by assigning it to an index past the end of the list. Unlike some other languages, Python doesn't extend a list automatically:\n\n```python\na = [1, 2, 3]\n# a[3] = 4   -> IndexError: list assignment index out of range\na.append(4)\nprint(a)     # [1, 2, 3, 4]\n```\n\n## Removing elements\n### The del statement\nThe `del` statement (short for \"delete\") removes a list element by **index**. It is neither a function nor a method, so it is written without parentheses: `del a[i]`.\n\n```python\ncolors = [\"красный\", \"зелёный\", \"синий\", \"белый\"]\ndel colors[1]\nprint(colors)     # ['красный', 'синий', 'белый']\ndel colors[-1]\nprint(colors)     # ['красный', 'синий']\n```\n\nAfter removal, all elements to the right \"shift\" to the left, and their indices decrease by one. The length of the list decreases by 1:\n\n```python\na = [10, 20, 30, 40]\ndel a[0]\nprint(a)        # [20, 30, 40]\nprint(a[0])     # 20 — this is now the first element\nprint(len(a))   # 3\n```\n\nYou can only remove an existing element. If the index is out of range, you get an `IndexError`:\n\n```python\na = [1, 2]\n# del a[5]   -> IndexError: list assignment index out of range\n```\n\n### Removing a slice\nWith `del` you can remove a whole chunk at once — a slice. The rules are the same as for slices: the left bound is included, the right one is not.\n\n```python\nnums = [0, 1, 2, 3, 4, 5, 6]\ndel nums[1:3]\nprint(nums)       # [0, 3, 4, 5, 6]\ndel nums[::2]\nprint(nums)       # [3, 5] — elements with even indices removed\ndel nums[:]\nprint(nums)       # [] — all elements removed, the list is empty\n```\n\nAssigning an empty list to a slice gives the same result: `nums[1:3] = []`. But `del` reads more clearly.\n\n### Removing by value\nOften you need to remove not the element with a known index but the element with a known **value** — for example, the word \"молоко\" (milk) from a shopping list. There is a `remove()` method for this, which we'll cover in detail in the lesson on list methods. For now, the task is easy to solve with the tools you already know: find the index in a loop and delete by it.\n\n```python\nitems = [\"хлеб\", \"молоко\", \"сыр\"]\ntarget = \"молоко\"\nfor i in range(len(items)):\n    if items[i] == target:\n        del items[i]\n        break\nprint(items)   # ['хлеб', 'сыр']\n```\n\nThe `break` is mandatory here: after `del` the list has become shorter, and if the loop continued over the old `range(len(items))`, the index would go out of range.\n\n### Removing the last element\nThe last element is removed very often — this is how \"undo last action\" works, for example. It's simply `del a[-1]`. But for an empty list this is an error, so you first check that the list is not empty:\n\n```python\nhistory = [\"шаг 1\", \"шаг 2\"]\nif history:\n    del history[-1]\nprint(history)   # ['шаг 1']\n```\n\n### The del statement for a variable\n`del` can also delete a whole variable: after `del a` the name `a` no longer exists, and accessing it causes a `NameError`. With lists this is rarely needed — elements are removed far more often than the whole list.\n\n## Combining lists\n### The + operator\nThe `+` operator joins two lists and returns a **new** list: first come the elements of the first list, then those of the second. The original lists don't change:\n\n```python\na = [1, 2, 3]\nb = [4, 5]\nc = a + b\nprint(c)     # [1, 2, 3, 4, 5]\nprint(a)     # [1, 2, 3]\nprint(b)     # [4, 5]\nprint(b + a) # [4, 5, 1, 2, 3] — order matters\n```\n\nThis works the same way as concatenating strings. But you can only add a **list to a list**. You can't add a number or a string to a list:\n\n```python\nnums = [1, 2]\n# nums + 3     -> TypeError: can only concatenate list (not \"int\") to list\nprint(nums + [3])   # [1, 2, 3] — wrap the value in square brackets\n```\n\n### The += operator\nWriting `a += b` appends the elements of list `b` to the end of list `a`. The result is the same as `a = a + b`:\n\n```python\ntotal = [1, 2]\ntotal += [3, 4]\nprint(total)   # [1, 2, 3, 4]\n```\n\nThere is a subtle difference between `a += b` and `a = a + b`: the first changes **the very same** list, while the second creates a new one. As long as the list has only one name, you can't see the difference. We'll discuss this in detail in the lesson on copying lists.\n\n### Repetition: the * operator\nLike a string, a list can be repeated several times with the `*` operator and an integer:\n\n```python\nprint([0] * 5)      # [0, 0, 0, 0, 0]\nprint([1, 2] * 3)   # [1, 2, 1, 2, 1, 2]\nprint([\"-\"] * 0)    # []\n```\n\nRepetition is handy for creating a list of the required length from identical values — for example, a list of counters:\n\n```python\ncounts = [0] * 10    # counters for digits 0–9\nfor ch in \"2024\":\n    counts[int(ch)] += 1\nprint(counts)        # [1, 0, 2, 0, 1, 0, 0, 0, 0, 0]\n```\n\n### Joining in a loop\nYou can combine as many lists as you like. For example, collect the words from several input lines into one list:\n\n```python\nwords = []\nfor i in range(3):\n    words += input().split()\n# input: \"a b\", \"c\", \"d e f\"\nprint(words)   # ['a', 'b', 'c', 'd', 'e', 'f']\n```\n\n### Joining a list into a string\nDon't confuse combining **lists** (`+`) with joining **list elements into a string**. The latter is done by the familiar string method `join()`: it glues a list of strings together, inserting a separator between them, and returns a string:\n\n```python\nwords = [\"один\", \"два\", \"три\"]\nprint(\" \".join(words))    # один два три\nprint(\"-\".join(words))    # один-два-три\nprint(words + [\"четыре\"]) # ['один', 'два', 'три', 'четыре'] — this is a list\n```\n\n`join()` works only for strings. To print a list of **numbers** separated by spaces, you can iterate over it and print each element with `end=\" \"`:\n\n```python\nnums = [3, 1, 4]\nfor x in nums:\n    print(x, end=\" \")\nprint()     # 3 1 4\n```\n\n## Checking membership\n### The in and not in operators\nThe `in` operator, familiar from strings, checks whether a value is among the elements of a list. The result is `True` or `False`. The `not in` operator checks the opposite:\n\n```python\nfruits = [\"яблоко\", \"банан\", \"вишня\"]\nprint(\"банан\" in fruits)       # True\nprint(\"груша\" in fruits)       # False\nprint(\"груша\" not in fruits)   # True\n```\n\nMost often `in` appears in a condition:\n\n```python\nallowed = [\"admin\", \"editor\", \"guest\"]\nrole = \"editor\"\nif role in allowed:\n    print(\"Доступ разрешён\")   # Доступ разрешён\nelse:\n    print(\"Доступ запрещён\")\n```\n\n### How elements are compared\n`in` compares the value being searched for with each element using `==`. This has several important consequences:\n\n```python\nprint(1 in [1.0, 2.0])      # True: 1 == 1.0\nprint(\"1\" in [1, 2, 3])     # False: a string is not equal to a number\nprint(\"Кот\" in [\"кот\"])     # False: case matters\n```\n\nThe most common mistake is checking for a number in a list of strings after `split()`. The list `\"1 2 3\".split()` contains the strings `'1'`, `'2'`, `'3'`, so `2 in` such a list gives `False`.\n\n### in for strings and for lists — the difference\nFor a string, `in` looks for a **substring** — any piece of text. For a list, `in` looks for a **whole element**:\n\n```python\nprint(\"ан\" in \"банан\")         # True — the substring is there\nprint(\"ан\" in [\"банан\"])       # False — there is no element \"ан\" in the list\nprint(\"банан\" in [\"банан\"])    # True\n```\n\n### A typical technique: unique values\nWith `not in` and `append()` it's easy to build a list without duplicates while keeping the order of first appearance:\n\n```python\nunique = []\nfor x in [3, 1, 3, 2, 1]:\n    if x not in unique:\n        unique.append(x)\nprint(unique)   # [3, 1, 2]\n```\n\nKeep in mind: `in` looks through the elements one by one until it finds a match. For small lists this is instant, but for very large ones and with repeated checks it can be slow. Later you'll meet sets, where membership checks are much faster.\n\n## Iterating over a list\n### Iterating over elements: for x in a\nThe `for` loop goes through the elements of a list in order — exactly like the characters of a string or the numbers from `range()`:\n\n```python\ntemps = [21, 25, 19, 30]\nfor t in temps:\n    print(t)\n# 21\n# 25\n# 19\n# 30\n```\n\nAt each step the loop variable (here `t`) gets the next **element** — not the index, but the value itself. Choose the variable name by meaning: `for name in names`, `for price in prices`.\n\n### Iterating over indices: for i in range(len(a))\nIf besides the value you also need the element's **number**, iterate over the indices:\n\n```python\nnames = [\"Анна\", \"Борис\", \"Вера\"]\nfor i in range(len(names)):\n    print(f\"{i + 1}. {names[i]}\")\n# 1. Анна\n# 2. Борис\n# 3. Вера\n```\n\nIterating over indices is also needed when elements must be **changed** (as in the previous lesson), or when an element needs to be compared with its neighbour:\n\n```python\na = [1, 3, 2, 5, 4]\nfor i in range(1, len(a)):\n    if a[i] > a[i - 1]:\n        print(a[i], \"больше предыдущего\")\n# 3 больше предыдущего\n# 5 больше предыдущего\n```\n\n### Accumulating a result\nMost list tasks are solved with the same pattern: before the loop, create an \"accumulator\" variable, and in the loop update it for each element.\n\nSum and average:\n\n```python\nprices = [120, 45, 300, 80]\ntotal = 0\nfor p in prices:\n    total += p\nprint(total)                 # 545\nprint(total / len(prices))   # 136.25\n```\n\nCounting the elements that meet a condition:\n\n```python\nmarks = [5, 3, 4, 5, 2, 5]\ncount = 0\nfor m in marks:\n    if m == 5:\n        count += 1\nprint(count)   # 3\n```\n\nFinding the largest element. The initial value is taken from the list itself (the first element), not zero — otherwise the answer would be wrong for a list of negative numbers:\n\n```python\nnums = [-7, -2, -9, -4]\nbiggest = nums[0]\nfor x in nums:\n    if x > biggest:\n        biggest = x\nprint(biggest)   # -2\n```\n\nThe smallest element is found the same way, only with the `<` sign.\n\n### Iterating with while\nA `while` loop also works for walking through a list — by an index that you increase manually. This is convenient when you need to stop on a special condition:\n\n```python\nnums = [4, 8, 15, 16, 23, 42]\ni = 0\nwhile i < len(nums) and nums[i] < 15:\n    i += 1\nprint(i)   # 2 — the index of the first element not less than 15\n```\n\nThe order of the conditions matters here: first `i < len(nums)`, then `nums[i]`. Thanks to the short-circuit evaluation of `and`, `nums[i]` won't be accessed once `i` has gone out of range.\n\n### Searching with break and else\nFrom previous lessons you know that a loop can have an `else` branch that runs if the loop was not interrupted by `break`. This is handy for searching:\n\n```python\nnums = [3, 7, 11, 15]\nfor x in nums:\n    if x % 5 == 0:\n        print(\"Первое кратное 5:\", x)\n        break\nelse:\n    print(\"Кратных 5 нет\")\n# Первое кратное 5: 15\n```\n\n### Don't change a list while iterating over it\nDon't add or remove elements of the list you are currently iterating over with a loop. Elements shift, the loop skips some of them, and indices go out of range:\n\n```python\na = [2, 4, 6, 7]\nfor i in range(len(a)):    # range(4) is computed once, at the start\n    if a[i] % 2 == 0:\n        del a[i]\n# i = 0: removed 2, list [4, 6, 7] — the 4 shifted to index 0 and will be skipped\n# i = 1: removed 6, list [4, 7]\n# i = 2: a[2] -> IndexError: list index out of range\n```\n\nIt is simpler and more reliable to **build a new list** from the needed elements:\n\n```python\na = [2, 4, 5, 6, 8]\nodd = []\nfor x in a:\n    if x % 2 != 0:\n        odd.append(x)\nprint(odd)   # [5]\n```\n\n## Common mistakes\n- **Assigning the result of append().** `a = a.append(x)` turns `a` into `None`. Just write `a.append(x)`.\n- **append() instead of +=.** `a.append([1, 2])` adds **one** element that is a list. To add two elements, use `a += [1, 2]`.\n- **Adding a number to a list.** `a + 5` is a `TypeError`. You need `a + [5]`.\n- **Removing from an empty list.** `del a[-1]` on `[]` causes an `IndexError`. Check `if a:`.\n- **Index shift after del.** After `del a[i]`, the element that was at index `i + 1` ends up at index `i`.\n- **Strings instead of numbers.** After `split()` the elements are strings: `5 in \"1 5\".split()` gives `False`.\n- **The initial value of the maximum.** When looking for the largest element, start with `a[0]`, not `0`.\n\n## Summary\n- `a.append(x)` adds one element to the end and changes the list itself; the result is not assigned.\n- `a += [x, y]` appends all the elements of another list to the end.\n- `del a[i]` removes an element by index, `del a[i:j]` removes a whole slice; the remaining elements shift.\n- `a + b` creates a new list from the elements of both lists, `a * n` repeats a list.\n- `x in a` and `x not in a` check whether an element is present, comparing with `==`.\n- `for x in a` iterates over values, `for i in range(len(a))` over indices; the result is accumulated in a variable or a new list.",
  "tasks": [
   {
    "q": "Read n numbers, each on a separate line, put them into a list using append() and print the list with print().\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nThen n lines follow, each with an integer (from -1000 to 1000).\n\nOutput:\nOne line — the list of numbers in the form in which print() prints it.",
    "method": "We start with an empty list and, in a for i in range(n) loop, append each number read to the end. It is important to convert the string to a number with int(); otherwise the list will contain strings and print() will show them in quotes."
   },
   {
    "q": "Select all the even numbers from a list and print the new list with print(). If there are no even numbers, an empty list [] will be printed.\n\nInput:\nOne line — from 1 to 20 integers separated by spaces (each from -1000 to 1000).\n\nOutput:\nOne line — the list of even numbers in the original order, in the form in which print() prints it.",
    "method": "The typical \"filtering\" pattern: create an empty list, go through the elements and append() only the suitable ones. A number is even if the remainder of dividing it by 2 is zero."
   },
   {
    "q": "You are given a list of words and one more word. Print «Да» (yes) if this word is in the list, and «Нет» (no) if it isn't. Letter case matters.\n\nInput:\nThe first line contains from 1 to 20 words separated by spaces.\nThe second line contains one word.\n\nOutput:\nOne line — «Да» or «Нет».",
    "method": "The in operator for a list checks whether the value is equal to some element as a whole (using ==). This is not a substring search: the word «ан» will not be found in the list ['банан']."
   },
   {
    "q": "You are given two lists of words. Join them into one list (first the words of the first list, then of the second) and print the words separated by spaces, and on the second line the number of words in the combined list.\n\nInput:\nTwo lines, each with from 1 to 20 words separated by spaces.\n\nOutput:\nTwo lines: the words of the combined list separated by spaces; the number of words.\n\nExample: for the lines «один» and «два» the output is «один два» and then 2.",
    "method": "The + operator creates a new list: first the elements of a, then the elements of b. len() gives the length of the combined list, and join() helps print the words separated by spaces."
   },
   {
    "q": "Remove the element with index i from a list and print the remaining words separated by spaces. If the list is empty after removal, print «Пусто» (empty).\n\nInput:\nThe first line contains from 1 to 20 words separated by spaces.\nThe second line contains an integer i such that the element with this index exists (the index may be negative).\n\nOutput:\nOne line — the remaining words separated by spaces, or «Пусто».",
    "method": "The statement del words[i] removes the element by index, and the others shift. An empty list is falsy, so the check if words: tells an empty list from a non-empty one."
   },
   {
    "q": "Print the numbers of a list without duplicates: each number once, in the order of first appearance.\n\nInput:\nOne line — from 1 to 30 integers separated by spaces.\n\nOutput:\nOne line — the numbers without duplicates, separated by spaces.",
    "method": "We go through the elements and add to a new list only those that are not in it yet (the not in check). The order of first appearance is preserved. The numbers don't have to be converted to int here: the strings '3' and '3' are equal, and the result is printed as text with join() anyway."
   },
   {
    "q": "Find the sum, the smallest and the largest number in a list. Use a loop.\n\nInput:\nOne line — from 1 to 20 integers separated by spaces (each from -1000 to 1000).\n\nOutput:\nThree lines: the sum of the numbers, the smallest number, the largest number.",
    "method": "First we turn the strings into numbers. Then one pass through the list: the sum accumulates in total, and the smallest and largest start from the first element nums[0] (not from zero — otherwise the answer would be wrong for negative numbers) and are updated when we meet a smaller or larger value."
   },
   {
    "q": "A simple list editor. The program receives commands one per line until the command «стоп» (stop). The command «добавить СЛОВО» (add WORD) adds the word to the end of the list. The command «отмена» (undo) removes the last word (if the list is empty, nothing happens). At the end, print the words separated by spaces, or «Пусто» (empty) if the list is empty.\n\nInput:\nSeveral lines with commands: «добавить СЛОВО» (a word without spaces) or «отмена». The last line is «стоп». There are no more than 50 commands.\n\nOutput:\nOne line — the words of the list separated by spaces, or «Пусто».",
    "method": "The number of commands is not known in advance, so we read them in an infinite while True loop and exit with break on «стоп». We split each line with split(): the first element is the command name, the second is the word. Adding is append(), undo is del items[-1], but only if the list is not empty; otherwise there would be an IndexError."
   },
   {
    "q": "You are given two lists of words. Print the words that are in both lists, in the order they appear in the first list and without duplicates. If there are no common words, print «Нет» (no).\n\nInput:\nTwo lines, each with from 1 to 30 words separated by spaces.\n\nOutput:\nOne line — the common words separated by spaces, or «Нет».\n\nExample: for the lines «кот пёс ёж кот» and «ёж кот лис» the output is «кот ёж».",
    "method": "We go through the words of the first list. A word fits if it is in the second list (w in b) and has not been added to the result yet (w not in common) — this removes duplicates. The order is given by the first list. We check for an empty result with if common."
   },
   {
    "q": "Remove all occurrences of a given word from a list and print the remaining words separated by spaces (or «Пусто» (empty) if nothing is left). Use del by index for removal, and don't change the list while iterating over it with a for loop: a while loop over the index will do.\n\nInput:\nThe first line contains from 1 to 30 words separated by spaces.\nThe second line contains the word to remove.\n\nOutput:\nOne line — the remaining words separated by spaces, or «Пусто».\n\nExample: for the words «кот пёс кот» and the word «ёж» to remove, the output is «кот пёс кот» (nothing to remove); for «да да» and «да» the output is «Пусто».",
    "method": "In the while loop we increase the index only when we keep the element. If an element is removed, the next one has shifted into its place, and it must be checked with the same i. The condition i < len(words) takes the current length each time, so there is no going out of range."
   }
  ],
  "quiz": [
   {
    "q": "What will this code print: a = [1, 2]; a.append(3); print(a)?",
    "o": [
     "[1, 2]",
     "[3, 1, 2]",
     "[1, 2, 3]",
     "None"
    ],
    "e": "append() adds an element to the end of the list and changes the list itself."
   },
   {
    "q": "What will a contain after a = [1, 2] and a = a.append(3)?",
    "o": [
     "[1, 2, 3]",
     "None",
     "[1, 2]",
     "An error"
    ],
    "e": "append() changes the list in place and returns None; by assigning the result, we lost the list."
   },
   {
    "q": "What is len(a) after a = [1, 2] and a.append([3, 4])?",
    "o": [
     "3",
     "4",
     "2",
     "An error"
    ],
    "e": "append() adds exactly one element — here it is the whole list [3, 4]."
   },
   {
    "q": "What will this code print: a = [10, 20, 30, 40]; del a[1]; print(a)?",
    "o": [
     "[10, 30, 40]",
     "[20, 30, 40]",
     "[10, 20, 40]",
     "[10, 20, 30]"
    ],
    "e": "del a[1] removes the element with index 1, that is, 20."
   },
   {
    "q": "What will this code print: a = [0, 1, 2, 3, 4]; del a[1:3]; print(a)?",
    "o": [
     "[0, 3, 4]",
     "[0, 4]",
     "[3, 4]",
     "[0, 1, 4]"
    ],
    "e": "The slice 1:3 means indices 1 and 2 (the right bound is not included)."
   },
   {
    "q": "What will print([1, 2] + [3]) output?",
    "o": [
     "[1, 2, [3]]",
     "[4, 2]",
     "[1, 2, 3]",
     "An error"
    ],
    "e": "The + operator joins two lists into a new one."
   },
   {
    "q": "What happens when you run [1, 2] + 3?",
    "o": [
     "You get [1, 2, 3]",
     "You get [4, 5]",
     "A TypeError",
     "You get 6"
    ],
    "e": "A list can only be added to a list; the number must be wrapped: [1, 2] + [3]."
   },
   {
    "q": "What will print(\"ан\" in [\"банан\", \"ананас\"]) output?",
    "o": [
     "True",
     "False",
     "An error",
     "1"
    ],
    "e": "For a list, in looks for a whole element equal to «ан». There are no such elements."
   },
   {
    "q": "What will print(5 in \"1 5 9\".split()) output?",
    "o": [
     "True",
     "An error",
     "None",
     "False"
    ],
    "e": "split() gives a list of strings ['1', '5', '9']; the number 5 is not equal to the string '5'."
   },
   {
    "q": "What will this code print: total = 0; for x in [3, 4, 5]: total += x; then print(total)?",
    "o": [
     "5",
     "12",
     "345",
     "[3, 4, 5]"
    ],
    "e": "The loop adds each element to the accumulator in turn: 3 + 4 + 5 = 12."
   }
  ]
 }
});
