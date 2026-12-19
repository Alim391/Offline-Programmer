addTranslations("en", {
 "pyj-17-3": {
  "body": "## \"Collector\" functions: many values in, one value out\nIn the previous lessons of this block you studied functions that iterate over and transform sequences: `enumerate()`, `zip()`, `map()`, `filter()`, `sorted()`, `reversed()`. All of them turn one collection into another collection (or into a \"lazy\" object that produces elements one at a time).\n\nThis lesson covers five functions of a different kind. They take **many values** and return **one**:\n\n- `sum()` — the sum of all elements;\n- `min()` — the smallest element;\n- `max()` — the largest element;\n- `any()` — `True` if **at least one** element is truthy;\n- `all()` — `True` if **all** elements are truthy.\n\nSuch operations are called **aggregate** operations (from \"aggregate\" — to gather together). Calculating a receipt total, finding the cheapest purchase, checking that all grades are positive — each of these tasks used to require a loop with an accumulator variable. Now one line is enough.\n\n```python\nprices = [120, 45, 300, 80]\nprint(sum(prices))    # 545\nprint(min(prices))    # 45\nprint(max(prices))    # 300\nprint(any([0, 0, 5])) # True — there is a nonzero element\nprint(all([1, 2, 0])) # False — zero is falsy\n```\n\n> All five functions accept any **iterable**: a list, tuple, set, string, dictionary, `range`, as well as the results of `map()`, `filter()` and `zip()`.\n\n## sum() — the sum of elements\n### How sum() works\nThe function `sum(iterable)` adds up all the elements of a sequence and returns the result. In essence it does the same thing as the familiar loop with an accumulator:\n\n```python\nnums = [4, 8, 15, 16, 23, 42]\n\ntotal = 0\nfor x in nums:\n    total += x\nprint(total)          # 108\n\nprint(sum(nums))      # 108 — the same in one line\n```\n\n`sum()` works with any numbers: integers, floats and even complex numbers. If at least one of the numbers is a `float`, the result is a `float` too:\n\n```python\nprint(sum([1, 2, 3]))         # 6\nprint(sum([1, 2.5, 3]))       # 6.5\nprint(sum((10, 20, 30)))      # 60 — a tuple\nprint(sum({5, 5, 7}))         # 12 — the set stores 5 only once\nprint(sum(range(1, 101)))     # 5050 — the sum of the numbers from 1 to 100\nprint(sum([]))                # 0 — the sum of an empty collection is zero\n```\n\n### sum() together with map() and filter()\nMost often numbers arrive as a string from `input()`. We turn them into numbers with `map(int, ...)` and add them right away — we don't even need a list:\n\n```python\nline = \"3 7 10 -2\"\nprint(sum(map(int, line.split())))    # 18\n```\n\nWith `map()` and `lambda` you can add not the numbers themselves but something computed from them. With `filter()` you can add only the suitable elements:\n\n```python\nnums = [1, 2, 3, 4, 5, 6]\nprint(sum(map(lambda x: x * x, nums)))           # 91 — the sum of squares\nprint(sum(filter(lambda x: x % 2 == 0, nums)))   # 12 — the sum of even numbers: 2 + 4 + 6\n```\n\nThe sum of the digits of a number is a classic: we turn a string of digits into numbers and add them up:\n\n```python\nn = 90517\nprint(sum(map(int, str(n))))    # 22 — 9 + 0 + 5 + 1 + 7\n```\n\n### Counting with sum()\nIn Python, `True` behaves like the number 1 and `False` like 0. So the sum of boolean values equals the number of `True` values. This is a handy way to count how many elements meet a condition:\n\n```python\ngrades = [5, 3, 4, 5, 2, 5]\nprint(sum(map(lambda g: g == 5, grades)))    # 3 — three top grades (5)\nprint(True + True + False)                   # 2\n```\n\n### The second argument: start — the initial value\n`sum()` has a second parameter, `start` — the number the addition starts from. By default it is 0. You can pass it positionally or by name:\n\n```python\nexpenses = [150, 200, 50]\nprint(sum(expenses))              # 400\nprint(sum(expenses, 1000))        # 1400 — 1000 + 150 + 200 + 50\nprint(sum(expenses, start=-400))  # 0\n```\n\nA real-life example: an account has an initial balance, and during the day there were transactions (deposits are positive, withdrawals are negative). The final balance is the sum of the transactions, starting from the initial balance:\n\n```python\nbalance = 500\noperations = [-120, 300, -80]\nprint(sum(operations, balance))   # 600\n```\n\n### sum() and strings: not allowed\nIt would seem that strings can also be \"added\" with `+`. But `sum()` deliberately refuses to add strings — there is a faster `join()` method for that:\n\n```python\nwords = [\"Py\", \"th\", \"on\"]\n# print(sum(words, \"\"))\n# TypeError: sum() can't sum strings [use ''.join(seq) instead]\nprint(\"\".join(words))    # Python\n```\n\nWithout `start` the error is different: `sum()` starts from the number 0 and tries to compute `0 + \"Py\"`:\n\n```python\n# sum([\"a\", \"b\"])\n# TypeError: unsupported operand type(s) for +: 'int' and 'str'\n```\n\nHence a common mistake: forgetting to convert the strings from `input().split()` into numbers.\n\n```python\nline = \"1 2 3\"\n# sum(line.split())            — TypeError: the elements are the strings '1', '2', '3'\nprint(sum(map(int, line.split())))   # 6\n```\n\n### sum() and lists\nTechnically `sum()` can add lists if you set `start=[]` — this \"concatenates\" a list of lists. But it is slow on large data, so use this trick only for small collections:\n\n```python\nparts = [[1, 2], [3], [4, 5]]\nprint(sum(parts, []))    # [1, 2, 3, 4, 5]\n```\n\n### sum() and floats\nRemember that floating-point numbers are stored in memory imprecisely. The sum of many `float` values may produce a \"tail\":\n\n```python\nprint(sum([0.1, 0.1, 0.1]))             # 0.30000000000000004\nprint(round(sum([0.1, 0.1, 0.1]), 2))   # 0.3\n```\n\nFor money and grades the result is usually rounded with `round()` or printed with an f-string using `:.2f`.\n\n### The arithmetic mean\nThere is no separate built-in function for the mean, but it is easy to get from `sum()` and `len()`:\n\n```python\ngrades = [5, 4, 4, 3, 5]\navg = sum(grades) / len(grades)\nprint(avg)               # 4.2\n```\n\nCareful: for an empty list `len()` is 0, and the division raises `ZeroDivisionError`. First check that the list is not empty.\n\n## min() and max() — the smallest and the largest\n### Two ways to call them\nThe functions `min()` and `max()` can be called in two ways.\n\n**The first is with a single collection.** The function iterates over its elements and finds the smallest (largest) one:\n\n```python\ntemps = [-3, 5, 12, -8, 0]\nprint(min(temps))    # -8\nprint(max(temps))    # 12\n```\n\n**The second is with several separate arguments.** Then the arguments themselves are compared:\n\n```python\nprint(max(3, 9, 4))      # 9\nprint(min(3, 9, 4))      # 3\nprint(max(2.5, 2))       # 2.5\n```\n\nBe careful: if you pass **one** argument, Python treats it as a collection. So `max(5)` is an error (a number can't be iterated over), and `max(\"hello\")` looks for the largest **character** of the string:\n\n```python\n# max(5)  — TypeError: 'int' object is not iterable\nprint(max(\"hello\"))      # o — characters are compared alphabetically (by code)\nprint(min([7]))          # 7 — a collection of one element\n```\n\n### Clamping a number to a range\nThe two-argument form is very handy for \"clamping\" a value within bounds. For example, the volume must be from 0 to 100:\n\n```python\nvolume = 130\nvolume = min(volume, 100)    # no more than 100\nprint(volume)                # 100\n\nlevel = -5\nlevel = max(level, 0)        # no less than 0\nprint(level)                 # 0\n\nx = 57\nprint(max(0, min(x, 50)))    # 50 — x is clamped to the range from 0 to 50\n```\n\n### What can be compared\n`min()` and `max()` compare elements with the ordinary operators `<` and `>`. So they work with anything that can be compared:\n\n```python\nprint(max([\"груша\", \"арбуз\", \"яблоко\"]))   # яблоко — the last one alphabetically\nprint(min(\"python\"))                       # h\nprint(max([(2, \"b\"), (2, \"c\"), (1, \"z\")])) # (2, 'c') — tuples are compared element by element\nprint(max([True, False]))                  # True\n```\n\nStrings are compared character by character by their character codes. Uppercase letters are \"less than\" lowercase ones, so `min([\"яблоко\", \"Банан\"])` returns `'Банан'`.\n\nYou can't mix types that can't be compared:\n\n```python\n# max([1, \"2\"])\n# TypeError: '>' not supported between instances of 'str' and 'int'\n```\n\nA common mistake is looking for the maximum among number strings and forgetting `int`:\n\n```python\nnums = \"9 10 100\".split()\nprint(max(nums))                 # 9 — string comparison: '9' > '1'\nprint(max(map(int, nums)))       # 100 — number comparison\n```\n\n### min() and max() with a dictionary\nIterating over a dictionary goes over its keys, so `max(d)` returns the largest **key**, not the largest value:\n\n```python\nstock = {\"яблоки\": 30, \"груши\": 75, \"сливы\": 12}\nprint(max(stock))                 # яблоки — the largest key alphabetically\nprint(max(stock.values()))        # 75 — the largest value\n```\n\n### The key parameter: what to compare by\nSometimes you need the \"largest\" element not in the ordinary sense: the longest word, the number closest to zero, the student with the best score. For this there is the keyword parameter `key` — exactly the same as in `sorted()`, which you already know. You pass a function to `key`; `min()` and `max()` call it for each element and compare the **results**, but return **the element itself**:\n\n```python\nwords = [\"кот\", \"бегемот\", \"ёж\", \"слон\"]\nprint(max(words, key=len))      # бегемот — the longest\nprint(min(words, key=len))      # ёж — the shortest\n\nnums = [-7, 3, -1, 5]\nprint(min(nums, key=abs))       # -1 — the closest to zero\nprint(max(nums, key=abs))       # -7 — the farthest from zero\n```\n\nNote: `min(nums, key=abs)` returned `-1`, not `1`. The `key` function is used only for comparison; the original element ends up in the answer.\n\n### key with lambda\nThe most flexible keys are made with `lambda`. For example, we have a list of \"name — score\" pairs and need the student with the best score:\n\n```python\nstudents = [(\"Аня\", 87), (\"Борис\", 95), (\"Вера\", 78)]\nbest = max(students, key=lambda p: p[1])\nworst = min(students, key=lambda p: p[1])\nprint(best)        # ('Борис', 95)\nprint(worst[0])    # Вера\n```\n\nWithout `key` the tuples would be compared by their first element — the name — and `max(students)` would return `('Вера', 78)`.\n\nThe number closest to a given value:\n\n```python\ntarget = 10\nnums = [3, 14, 8, 21]\nprint(min(nums, key=lambda x: abs(x - target)))   # 8 — distance 2\n```\n\n### The dictionary key with the largest value\nA very common task is to find the key in a dictionary that has the largest value. We pass the dictionary itself to `max()` (iteration over keys), and pass the dictionary's `get` method as `key`: given a key, it returns the value.\n\n```python\nstock = {\"яблоки\": 30, \"груши\": 75, \"сливы\": 12}\nprint(max(stock, key=stock.get))    # груши\nprint(min(stock, key=stock.get))    # сливы\nprint(max(stock, key=lambda k: stock[k]))   # груши — the same with lambda\n```\n\nYou can also iterate over the pairs from `items()`; then you get both the key and the value at once:\n\n```python\nname, count = max(stock.items(), key=lambda p: p[1])\nprint(name, count)    # груши 75\n```\n\n### If several elements are equally \"best\"\nWhen there are several largest (or smallest) elements, `min()` and `max()` return the **first** of them in iteration order:\n\n```python\nwords = [\"дом\", \"сад\", \"лес\"]\nprint(max(words, key=len))    # дом — all lengths are 3, the first one is taken\nprint(min([3, 1, 2, 1]))      # 1\n```\n\n### An empty collection and the default parameter\nIf the collection is empty, there is nothing to find the minimum in — you get a `ValueError`:\n\n```python\n# min([])\n# ValueError: min() iterable argument is empty\n```\n\nTo avoid writing an `if` check, you can pass the keyword parameter `default` — the value returned when there are no elements:\n\n```python\nprint(min([], default=0))           # 0\nprint(max([], default=\"нет\"))       # нет\nprint(max([4, 9], default=0))       # 9 — the collection isn't empty, default isn't needed\n```\n\nThis is especially handy with `filter()`, when you don't know in advance whether anything will be found:\n\n```python\nnums = [-5, -2, -9]\nsmallest_pos = min(filter(lambda x: x > 0, nums), default=None)\nprint(smallest_pos)                 # None — there are no positive numbers\n```\n\nThe `default` parameter works only in the single-collection form. Calling `max(1, 2, default=0)` raises `TypeError`.\n\n### Common mistakes with min() and max()\n- Naming a variable `max` or `min`: `max = 10`. After that the built-in function is \"shadowed\", and `max([1, 2])` raises `TypeError: 'int' object is not callable`.\n- Comparing strings instead of numbers (forgetting `int`).\n- Expecting `max(d)` to give the largest value of a dictionary — in fact it is the largest key.\n- Calling `min()` on an empty collection without `default`.\n- Writing `max(words, len)` — without `key=` the function `len` becomes a second argument to compare, and you get an error. `key` is always passed by name.\n\n## any() — is there at least one\n### How any() works\n`any(iterable)` returns `True` if **at least one** element of the collection is truthy, and `False` if all of them are falsy. Recall the truthiness rules: `0`, `0.0`, the empty string `\"\"`, empty collections, `None` and `False` are falsy; everything else is truthy.\n\n```python\nprint(any([0, 0, 3]))           # True — 3 is truthy\nprint(any([0, \"\", None]))       # False — all are falsy\nprint(any([\"\", \"a\"]))           # True\nprint(any([]))                  # False — an empty list has no truthy elements\n```\n\nYou can think of `any()` as a long `or` between all the elements.\n\n### any() with a condition\nUsually you pass `any()` not the data itself but the results of a check. `map()` with a `lambda` or a ready-made function works well for this:\n\n```python\nnums = [3, 8, -2, 7]\nprint(any(map(lambda x: x < 0, nums)))     # True — there is a negative number\n\npassword = \"qwerty12\"\nprint(any(map(str.isdigit, password)))     # True — there is a digit\nprint(any(map(str.isupper, password)))     # False — no uppercase letters\n```\n\nHere `str.isdigit` is a string method taken as an ordinary function: `str.isdigit(\"5\")` is the same as `\"5\".isdigit()`. Such functions can be passed to `map()`, `filter()` and `key`, just as you already did with `str.lower` in `sorted()`.\n\nCompare it with a loop that does the same thing:\n\n```python\nfound = False\nfor ch in password:\n    if ch.isdigit():\n        found = True\n        break\nprint(found)    # True\n```\n\n### any() stops early\nAs soon as `any()` meets the first truthy element, the answer is already known — it doesn't check any further. This is called **short-circuiting**, and the `or` operator works the same way. With a \"lazy\" `map()` this saves time: checks that aren't needed aren't even performed.\n\n```python\ndef check(x):\n    print(\"проверяю\", x)\n    return x > 5\n\nprint(any(map(check, [2, 9, 4, 7])))\n# проверяю 2\n# проверяю 9\n# True\n```\n\n## all() — do all of them fit\n### How all() works\n`all(iterable)` returns `True` if **all** elements are truthy, and `False` if at least one is falsy. It is a long `and` between the elements.\n\n```python\nprint(all([1, 2, 3]))           # True\nprint(all([1, 0, 3]))           # False — 0 is falsy\nprint(all([\"a\", \"b\", \"\"]))      # False — the empty string is falsy\n```\n\nWith a condition via `map()`:\n\n```python\ngrades = [4, 5, 3, 4]\nprint(all(map(lambda g: g >= 3, grades)))   # True — everyone passed\n\nword = \"Привет\"\nprint(all(map(str.isalpha, word)))          # True — letters only\n```\n\n`all()` also stops early: at the first falsy element the answer `False` is already known.\n\n### An empty collection: all([]) is True\nThe most surprising feature: for an empty collection `all()` returns `True`. The logic is this: \"all elements are truthy\" means \"there isn't a single falsy one\", and an empty collection has no falsy elements.\n\n```python\nprint(all([]))     # True\nprint(any([]))     # False\n```\n\nIt's important to remember this. For example, the check \"all grades are excellent\" gives `True` for an empty list of grades. If empty data is a special case for you, check it separately:\n\n```python\ngrades = []\nif grades and all(map(lambda g: g == 5, grades)):\n    print(\"Отличник\")\nelse:\n    print(\"Не отличник\")     # this is what gets printed\n```\n\n### How any() and all() are related\nThese functions are \"mirror images\" of each other:\n\n- \"not all fit\" = \"at least one doesn't fit\": `not all(...)` is the same as `any(...)` with the opposite condition;\n- \"none fit\" = `not any(...)`.\n\n```python\nnums = [2, 4, 6]\nprint(all(map(lambda x: x % 2 == 0, nums)))       # True — all are even\nprint(not any(map(lambda x: x % 2 == 1, nums)))   # True — no odd numbers\n```\n\n### Example: checking a password\nLet's combine `len()`, `any()` and `all()`:\n\n```python\npassword = \"Secret2024\"\nchecks = [\n    len(password) >= 8,\n    any(map(str.isdigit, password)),\n    any(map(str.isupper, password)),\n    any(map(str.islower, password)),\n]\nprint(checks)          # [True, True, True, True]\nprint(all(checks))     # True — the password is strong\nprint(sum(checks))     # 4 — how many rules are satisfied\n```\n\n### Common mistakes with any() and all()\n- Passing several arguments instead of one collection: `any(a, b)` — `TypeError`. You need `any([a, b])`.\n- Passing a string instead of checks: `all(\"abc\")` iterates over the characters, and each character is a non-empty string, so the answer is always `True`. To check a condition you need `map()`: `all(map(str.isalpha, \"abc\"))`.\n- Forgetting that `all([])` equals `True`.\n- Passing `map()` without a condition: `any(map(int, \"000\"))` checks the truthiness of the numbers — `False`, because they are all zeros.\n\n## Summary and practical tips\n```python\ndata = [12, 7, 0, 25, 7]\nprint(sum(data))                 # 51\nprint(sum(data, 100))            # 151 — with a start value\nprint(min(data), max(data))      # 0 25\nprint(max(data, key=lambda x: x % 10))   # 7 — the largest last digit, the first of equal ones\nprint(min([], default=-1))       # -1\nprint(any(data), all(data))      # True False — there is a 0\n```\n\n- `sum(it, start=0)` — the sum; `start` is added at the beginning. Strings can't be added this way — use `join()`.\n- `min()`/`max()` take one collection or several arguments.\n- `key=function` sets what to compare by, but the original element is returned; in case of a tie, the first one.\n- `default=value` saves you from `ValueError` on an empty collection.\n- `any()` — at least one is truthy (empty → `False`), `all()` — all are truthy (empty → `True`).\n- Combined with `map()` and `filter()`, these functions replace most loops with an accumulator and a flag.\n\n> Don't name your variables `sum`, `min`, `max`, `any`, `all` — you will lose access to the built-in functions.",
  "tasks": [
   {
    "q": "Calculate the cost of an order: the sum of the prices of all items plus the delivery cost. Use sum() with the second argument start.\n\nInput:\nThe first line contains the item prices, integers separated by spaces (at least one).\nThe second line contains an integer, the delivery cost (from 0 to 1000).\n\nOutput:\nOne integer — the total cost of the order.",
    "method": "sum(prices, delivery) starts adding not from zero but from the delivery cost, and adds all the prices to it one by one. We turn the line of numbers into a list of integers with map(int, ...) — the function from the previous lesson."
   },
   {
    "q": "Find the smallest and the largest of the entered numbers and the difference between them (the range).\n\nInput:\nOne line — integers separated by spaces (at least one).\n\nOutput:\nThree lines: the smallest number, the largest number, the difference between the largest and the smallest.",
    "method": "min() and max() iterate over the list and return the smallest and the largest elements. We need a list, not just a map object: a map can be traversed only once, while here we go over the numbers several times."
   },
   {
    "q": "Calculate a student's average grade: divide the sum of the grades by their count.\n\nInput:\nOne line — the grades, integers from 1 to 5 separated by spaces (at least one).\n\nOutput:\nOne number — the average grade with exactly two digits after the decimal point (use an f-string with the :.2f format).",
    "method": "The arithmetic mean is sum(marks) / len(marks). Division with / always gives a float, and the :.2f format in an f-string prints it with exactly two digits after the decimal point."
   },
   {
    "q": "Count how many words in a line are longer than k characters. Use sum() together with map() and lambda: when added, the value True counts as one.\n\nInput:\nThe first line contains words separated by spaces (at least one).\nThe second line contains an integer k (from 0 to 20).\n\nOutput:\nOne integer — the number of words whose length is greater than k.",
    "method": "lambda w: len(w) > k returns True or False for each word. sum() adds these values up, and True equals 1 and False equals 0, so the sum is exactly the number of matching words."
   },
   {
    "q": "Find the longest word in a line. If there are several such words, print the one that occurs first. Use max() with the key parameter.\n\nInput:\nOne line — words separated by spaces (at least one).\n\nOutput:\nTwo lines: the longest word and its length.",
    "method": "With key=len the max() function compares words by length but returns the word itself, not a number. When lengths are equal, max() keeps the first element found, so the word that occurred earlier is printed."
   },
   {
    "q": "Check a list of temperatures for a week: was there at least one frost (a temperature below zero), and were all days no hotter than 30 degrees. Use any() and all() with map().\n\nInput:\nOne line — the temperatures, integers separated by spaces (at least one).\n\nOutput:\nTwo lines. The first is «Мороз: Да» (frost: yes) or «Мороз: Нет» (frost: no). The second is «Без жары: Да» (no heat: yes) or «Без жары: Нет» (no heat: no).",
    "method": "any() returns True if at least one check t < 0 is true. all() returns True only if all the checks t <= 30 are true. Each map object is used once, and the numbers themselves are stored in a list, so they can be iterated over twice."
   },
   {
    "q": "Find the smallest positive number among the entered ones. There may be no positive numbers — in that case use the default parameter of min().\n\nInput:\nOne line — integers separated by spaces (at least one).\n\nOutput:\nOne line — the smallest positive number, or the word «нет» (none) if there are no positive numbers.",
    "method": "filter() keeps only the numbers greater than zero. If none of them fits, an ordinary min() would raise ValueError, but with default=\"нет\" it simply returns the string «нет». Zero is not considered positive."
   },
   {
    "q": "You are given a results table: a participant's name and their score. Find the winner (the highest score) and the participant with the lowest score. If several participants have the same score, take the one entered first. Use a dictionary and max()/min() with key.\n\nInput:\nThe first line contains an integer n (from 1 to 20) — the number of participants.\nThen n lines follow — a name (one word, names don't repeat) and an integer score, separated by a space.\n\nOutput:\nTwo lines: «Лучший: имя» (best: name) and «Худший: имя» (worst: name).",
    "method": "max() iterates over the dictionary keys (the names), and key=scores.get tells it to compare them by their values — the scores. The name is returned. A dictionary keeps keys in insertion order, so with equal scores the one entered first wins."
   },
   {
    "q": "Check the strength of a password using four rules: the length is at least 8 characters, there is at least one digit, there is an uppercase letter, there is a lowercase letter. Use any() with map() and the methods str.isdigit, str.isupper, str.islower.\n\nInput:\nOne line — a password without spaces (from 1 to 50 characters).\n\nOutput:\nIf all the rules are satisfied — one line «Надёжный» (strong). Otherwise — one line «Выполнено правил: k» (rules satisfied: k), where k is how many rules are satisfied.",
    "method": "Each rule is a boolean value, and it is convenient to collect them in a list. all(checks) tells whether all the rules are satisfied, and sum(checks) counts how many of them are True. any(map(str.isdigit, password)) checks the password's characters one by one and gives True if at least one digit is found."
   },
   {
    "q": "You are given a sales log: each line contains an item and the quantity sold. The same item may occur several times. Calculate the total quantity for each item, then print the best-selling item, the sum of all sales, and whether all items were sold in quantities of at least 10.\n\nInput:\nThe first line contains an integer n (from 1 to 30) — the number of records.\nThen n lines follow — the item name (one word) and an integer from 1 to 100, separated by a space.\n\nOutput:\nThree lines:\n«Лидер: товар k» (leader: item k) — the item with the largest total quantity and that quantity (in case of a tie — the item that first appeared earlier);\n«Всего: s» (total: s) — the sum of all sales;\n«Все от 10: Да» (all at least 10: yes) or «Все от 10: Нет» (all at least 10: no).",
    "method": "First we accumulate the quantities in a dictionary with get(item, 0). Then max(sales, key=sales.get) finds the item with the largest total, sum(sales.values()) adds up all the totals, and all() with map() checks that each total is at least 10."
   }
  ],
  "quiz": [
   {
    "q": "What does print(sum([1, 2, 3], 10)) print?",
    "o": [
     "6",
     "16",
     "10",
     "An error"
    ],
    "e": "The second argument start is the initial value of the sum: 10 + 1 + 2 + 3 = 16."
   },
   {
    "q": "What happens when you call sum([\"а\", \"б\"], \"\")?",
    "o": [
     "You get the string «аб»",
     "You get an empty string",
     "A TypeError occurs: strings should be joined with join()",
     "You get 0"
    ],
    "e": "sum() refuses to add strings and directly suggests using \"\".join(...)."
   },
   {
    "q": "What does print(max(\"дом\", \"сад\", \"кот\")) print?",
    "o": [
     "дом",
     "сад",
     "кот",
     "An error — a list is required"
    ],
    "e": "Strings are compared alphabetically, and «с» comes after «к» and «д». min() and max() also accept several separate arguments."
   },
   {
    "q": "What does print(max([\"кот\", \"слон\", \"ёж\", \"жираф\"], key=len)) print?",
    "o": [
     "5",
     "ёж",
     "слон",
     "жираф"
    ],
    "e": "key=len compares the words by length, but max() returns the element itself: the longest word is «жираф»."
   },
   {
    "q": "What does min([], default=0) return?",
    "o": [
     "0",
     "None",
     "A ValueError",
     "[]"
    ],
    "e": "For an empty collection min() returns the default value. Without default there would be a ValueError."
   },
   {
    "q": "What does print(min([5, 3, 8, 3], key=lambda x: -x)) print?",
    "o": [
     "3",
     "-8",
     "8",
     "5"
    ],
    "e": "The key -x reverses the order: the smallest by key is -8, and the original element 8 is returned."
   },
   {
    "q": "What is any([0, \"\", None, []]) equal to?",
    "o": [
     "True",
     "False",
     "None",
     "An error"
    ],
    "e": "All the elements are falsy: zero, an empty string, None and an empty list. So there isn't a single truthy one — False."
   },
   {
    "q": "What is all([]) equal to?",
    "o": [
     "False",
     "None",
     "True",
     "An error — the list is empty"
    ],
    "e": "For an empty collection all() returns True: there isn't a single falsy element among the elements."
   },
   {
    "q": "What is the shortest way to find out how many numbers in the list nums are greater than 10?",
    "o": [
     "sum(map(lambda x: x > 10, nums))",
     "max(nums, key=10)",
     "any(nums > 10)",
     "len(nums > 10)"
    ],
    "e": "The lambda gives True or False for each number, and sum() adds them up as ones and zeros."
   },
   {
    "q": "What does print(sum([0.1, 0.2]) == 0.3) print?",
    "o": [
     "True",
     "An error",
     "0.3",
     "False"
    ],
    "e": "Floats are stored imprecisely: the sum equals 0.30000000000000004, so the comparison gives False."
   }
  ]
 },
 "pyj-17-4": {
  "body": "## Numeric built-in functions\nThis lesson covers four built-in functions for working with numbers:\n\n- `round()` — rounding;\n- `abs()` — the absolute value (modulus);\n- `pow()` — raising to a power, including modular exponentiation;\n- `divmod()` — the integer quotient and the remainder of a division in a single call.\n\nYou already met `round()` and `abs()` in the lesson on operator precedence. Here we'll review the essentials and go through the details that were left out back then: why `round(2.5)` equals 2, where `round(2.675, 2) == 2.67` comes from, what `pow()` with three arguments is, and how `divmod()` behaves with negative numbers.\n\n```python\nprint(round(3.14159, 2))   # 3.14\nprint(abs(-42))            # 42\nprint(pow(2, 10))          # 1024\nprint(divmod(17, 5))       # (3, 2) — 17 = 5 * 3 + 2\n```\n\n## round() — rounding\n### Two ways to call it\n`round(x)` rounds to an integer. The result is always an `int`, even if the input is a `float`:\n\n```python\nprint(round(3.7))          # 4\nprint(round(3.2))          # 3\nprint(round(-3.7))         # -4\nprint(type(round(3.7)))    # <class 'int'>\n```\n\n`round(x, n)` rounds to `n` digits after the decimal point. The result has the same type as `x`: for a `float` you get a `float`:\n\n```python\nprint(round(3.14159, 2))   # 3.14\nprint(round(3.14159, 4))   # 3.1416\nprint(round(2.0, 3))       # 2.0 — extra zeros aren't added\nprint(round(7, 2))         # 7 — an integer stays an integer\n```\n\nA subtlety: `round(x, 0)` and `round(x)` are not the same thing. The first returns a `float`, the second an `int`:\n\n```python\nprint(round(3.7, 0))       # 4.0\nprint(round(3.7))          # 4\n```\n\nThe parameter `n` can also be passed by name — it is called `ndigits`:\n\n```python\nprint(round(1.23456, ndigits=3))   # 1.235\n```\n\n### A negative number of digits\nIf `n` is negative, rounding goes to the **left** of the decimal point: to tens, hundreds, thousands. This is handy for getting \"round\" numbers for reports:\n\n```python\nprint(round(1234, -1))     # 1230 — to tens\nprint(round(1234, -2))     # 1200 — to hundreds\nprint(round(1789, -3))     # 2000 — to thousands\nprint(round(1234.5, -2))   # 1200.0 — a float stays a float\n```\n\n### Banker's rounding\nAt school you are taught: if the digit is exactly 5, round up. Python does it differently: when a number is **exactly halfway** between two options, it chooses the **even** one. This method is called **banker's rounding** (or \"round half to even\"):\n\n```python\nprint(round(0.5))     # 0 — between 0 and 1, the even one is 0\nprint(round(1.5))     # 2 — between 1 and 2, the even one is 2\nprint(round(2.5))     # 2 — between 2 and 3, the even one is 2 (not 3!)\nprint(round(3.5))     # 4\nprint(round(4.5))     # 4\nprint(round(-2.5))    # -2\nprint(round(125, -1)) # 120 — 125 is halfway between 120 and 130\nprint(round(135, -1)) # 140\n```\n\nWhy is it done this way? If you always round \"fives\" up, then when you add up many rounded numbers, the sum systematically turns out larger than the real one. With rounding to even, half of the \"fives\" go up and half go down, and the errors cancel each other out. This method is used in accounting and statistics, and it is part of the IEEE 754 standard, which computers follow when working with floating-point numbers.\n\nImportant: the banker's rule applies **only** to numbers exactly halfway. Everything else is rounded to the nearest value as usual:\n\n```python\nprint(round(2.51))    # 3 — more than half\nprint(round(2.49))    # 2 — less than half\n```\n\n### How to round \"the school way\"\nIf a task requires exactly the school rule \"5 goes up\" for positive numbers, you can add 0.5 and drop the fractional part with `int()`:\n\n```python\nx = 2.5\nprint(round(x))         # 2 — banker's\nprint(int(x + 0.5))     # 3 — school (for x >= 0)\n```\n\nFor integers and rounding to tens, the same trick works with integer division:\n\n```python\nn = 125\nprint(round(n, -1))           # 120 — banker's\nprint((n + 5) // 10 * 10)     # 130 — school\n```\n\n### Imprecision of floats\nThe second reason for \"strange\" results is the way `float` values are stored. A computer writes fractional numbers in binary, and many decimal fractions (for example, 0.1 or 2.675) can't be represented exactly. Memory holds a very close but slightly different number:\n\n```python\nprint(round(2.675, 2))   # 2.67 — not 2.68!\nprint(round(1.005, 2))   # 1.0  — not 1.01\nprint(round(0.125, 2))   # 0.12 — here the number is exact, and the \"to even\" rule applied\nprint(round(0.375, 2))   # 0.38\n```\n\nThe number `2.675` in memory is approximately `2.67499999999999982236431605997495353221893310546875`. It is slightly less than the midpoint, so it is honestly rounded down. This is not a bug in `round()` but a property of all floating-point numbers in a computer (other languages behave the same way).\n\n> For money calculations where every cent matters, it's better to store amounts as whole numbers of the smallest unit (kopecks, cents) in an `int`, and get the larger unit by division. Then there will be no surprises with rounding.\n\n### round() and printing\n`round()` returns a **number**, not text. So `round(2.5, 2)` is printed as `2.5`, not `2.50`. If you need output with a fixed number of digits, use an f-string — the rounding is then done during formatting:\n\n```python\nprice = 2.5\nprint(round(price, 2))     # 2.5\nprint(f\"{price:.2f}\")      # 2.50\n```\n\n### round() and int(): don't confuse them\n`int()` **drops** the fractional part (rounds toward zero), while `round()` **rounds** to the nearest value:\n\n```python\nprint(int(3.99))      # 3\nprint(round(3.99))    # 4\nprint(int(-3.99))     # -3\nprint(round(-3.99))   # -4\n```\n\n## abs() — the absolute value of a number\n### What abs() does\n`abs(x)` returns the **absolute value** of a number — the number itself without its sign, that is, its distance from zero. The result has the same type as the argument:\n\n```python\nprint(abs(-7))       # 7\nprint(abs(7))        # 7\nprint(abs(0))        # 0\nprint(abs(-3.5))     # 3.5\nprint(abs(-0.0))     # 0.0\n```\n\nFor a complex number `abs()` returns its length on the plane — by the Pythagorean theorem, always a `float`:\n\n```python\nprint(abs(3 + 4j))   # 5.0 — the square root of 3*3 + 4*4\nprint(abs(-1j))      # 1.0\n```\n\nIt also works with `True` and `False`, since they are 1 and 0: `abs(True)` equals `1`. But with a string it's an error: `abs(\"-5\")` raises `TypeError`; you need `int()` first.\n\n### Distance and unsigned difference\nThe main use of `abs()` is **the difference between two numbers regardless of which one is larger**:\n\n```python\na, b = 3, 10\nprint(a - b)          # -7\nprint(abs(a - b))     # 7\nprint(abs(b - a))     # 7 — the order doesn't matter\n```\n\nExamples: how much the temperature changed, how far an answer is from the correct one, how far apart two points on a line are:\n\n```python\nmorning, evening = -5, 3\nprint(abs(evening - morning))     # 8 — a change of 8 degrees\n\nanswer, correct = 9.7, 10\nprint(abs(answer - correct) <= 0.5)   # True — the answer is within tolerance\n```\n\n### Comparing floats with abs()\nBecause `float` values are imprecise, comparing them with `==` is dangerous. It's more reliable to check that the absolute difference is very small:\n\n```python\nx = 0.1 + 0.2\nprint(x == 0.3)                  # False\nprint(abs(x - 0.3) < 1e-9)       # True — the numbers are \"practically equal\"\n```\n\n### abs() as a key\n`abs` is an ordinary function, so it can be passed as the `key` of `sorted()`, `min()` and `max()`:\n\n```python\nnums = [-10, 3, -1, 7]\nprint(min(nums, key=abs))        # -1 — the closest to zero\nprint(sorted(nums, key=abs))     # [-1, 3, 7, -10]\n```\n\nAnd with `lambda` and `abs` it's easy to find the number closest to a given one:\n\n```python\ntarget = 6\nprint(min(nums, key=lambda x: abs(x - target)))   # 7\n```\n\n## pow() — raising to a power\n### pow(a, b) is the same as a ** b\nWith two arguments, `pow(a, b)` does the same thing as the `**` operator:\n\n```python\nprint(pow(2, 10))      # 1024\nprint(2 ** 10)         # 1024\nprint(pow(5, 0))       # 1 — any number to the power of 0\nprint(pow(9, 0.5))     # 3.0 — the power 0.5 is the square root\nprint(pow(2, -2))      # 0.25 — a negative power: 1 / (2 * 2)\nprint(pow(-2, 3))      # -8\n```\n\nThe type rules are the same as for `**`: an integer raised to a non-negative integer power gives an `int` (of any length — integers in Python are unbounded), a negative power gives a `float`:\n\n```python\nprint(pow(2, 100))     # 1267650600228229401496703205376\nprint(pow(10, -3))     # 0.001\n```\n\nWhy do we need a function if there is an operator? First, a function can be passed as a value — for example, to `map()`. Second, `pow()` has a third argument that `**` doesn't have.\n\n```python\nbases = [2, 3, 4]\nexps = [3, 2, 1]\nprint(list(map(pow, bases, exps)))   # [8, 9, 4] — map with two collections\n```\n\n`map()` can take several collections: then the function is called with elements taken one from each — just like iterating with `zip()`.\n\n### pow(a, b, m) — modular exponentiation\nThe call `pow(a, b, m)` computes the **remainder of dividing** `a ** b` by `m`. The result is the same as `a ** b % m`, but it is computed much faster:\n\n```python\nprint(pow(3, 4, 5))        # 1 — 3 ** 4 = 81, 81 % 5 = 1\nprint(3 ** 4 % 5)          # 1 — the same\nprint(pow(2, 10, 1000))    # 24 — 1024 % 1000\n```\n\nWhy is it faster? `a ** b % m` first computes the huge number `a ** b` in full (`7 ** 10**9` would have almost a billion digits — there wouldn't be enough memory), and only then takes the remainder. But `pow(a, b, m)` takes the remainder **at every step**, so the intermediate numbers never get larger than `m * m`. Besides, it raises to a power in a clever way (by repeated squaring), doing about 30 multiplications for a power of a billion instead of a billion.\n\n```python\nprint(pow(7, 10 ** 9, 1000))    # 1 — the last three digits of 7 to the power of a billion: 001\nprint(pow(2, 10 ** 18, 10))     # 6 — the last digit of 2 ** (10 ** 18)\n```\n\nThe last example shows a typical use: the **last digits** of a huge power are the remainder of dividing by 10, 100, 1000 and so on.\n\nOther places where `pow(a, b, m)` is needed: cryptography (RSA encryption, digital signatures), competitive programming problems with the answer \"modulo 1 000 000 007\", hash functions.\n\n### Restrictions of pow() with three arguments\nAll three arguments must be **integers**, and the modulus can't be zero:\n\n```python\n# pow(2.0, 3, 5)  — TypeError: all arguments must be integers\n# pow(2, 3, 0)    — ValueError: pow() 3rd argument cannot be 0\n```\n\nWith three arguments the exponent can also be negative (Python 3.8+): `pow(a, -1, m)` finds a number `x` such that `a * x % m == 1` (the so-called modular inverse):\n\n```python\nprint(pow(3, -1, 7))     # 5 — because 3 * 5 = 15, 15 % 7 = 1\n```\n\nIf there is no such number, you get a `ValueError`. This is an advanced feature — it's enough to know that it exists.\n\n## divmod() — the quotient and the remainder together\n### What divmod() does\n`divmod(a, b)` returns a **tuple of two numbers**: the result of integer division and the remainder. That is, `divmod(a, b)` is `(a // b, a % b)`:\n\n```python\nprint(divmod(17, 5))     # (3, 2) — 17 = 5 * 3 + 2\nprint(divmod(20, 4))     # (5, 0)\nprint(divmod(3, 10))     # (0, 3)\nprint(17 // 5, 17 % 5)   # 3 2 — the same with two operations\n```\n\nIt's convenient to **unpack** the tuple right away into two variables:\n\n```python\nq, r = divmod(100, 7)\nprint(q, r)              # 14 2\nprint(7 * q + r)         # 100 — check: divisor * quotient + remainder\n```\n\n### Converting units of measurement\nThe most common use is to break a number of small units into larger ones: seconds into minutes, minutes into hours, kopecks into rubles, centimeters into meters:\n\n```python\nseconds = 3725\nminutes, sec = divmod(seconds, 60)\nhours, minutes = divmod(minutes, 60)\nprint(hours, minutes, sec)                   # 1 2 5\nprint(f\"{hours}:{minutes:02d}:{sec:02d}\")    # 1:02:05\n```\n\n```python\nkopecks = 12345\nrub, kop = divmod(kopecks, 100)\nprint(f\"{rub} руб. {kop:02d} коп.\")          # 123 руб. 45 коп.\n```\n\nThe row and seat number from a continuous seat number (10 seats per row, numbering from 0):\n\n```python\nseat = 47\nrow, place = divmod(seat, 10)\nprint(row, place)     # 4 7\n```\n\n### Breaking a number into digits\n`divmod(n, 10)` \"bites off\" the last digit: the quotient is the number without its last digit, the remainder is the digit itself. In a loop, this lets you go over all the digits of a number without converting it to a string:\n\n```python\nn = 4096\ntotal = 0\nwhile n > 0:\n    n, digit = divmod(n, 10)\n    total += digit\nprint(total)          # 19 — 4 + 0 + 9 + 6\n```\n\nThe same trick, but dividing by 2, 8 or another base, converts a number to another numeral system: the remainders are the digits of the number, only in reverse order.\n\n```python\nn = 13\ndigits = []\nwhile n > 0:\n    n, r = divmod(n, 2)\n    digits.append(str(r))\nprint(\"\".join(reversed(digits)))    # 1101 — the number 13 in binary\n```\n\n### divmod() with negative numbers\n`divmod()` follows the same rules as `//` and `%`: integer division rounds **down** (toward minus infinity), and the remainder has **the sign of the divisor**. The equality `b * q + r == a` always holds:\n\n```python\nprint(divmod(-17, 5))    # (-4, 3)  — 5 * (-4) + 3 = -17\nprint(divmod(17, -5))    # (-4, -3) — (-5) * (-4) + (-3) = 17\nprint(divmod(-17, -5))   # (3, -2)\n```\n\nThis differs from some other languages, where the quotient is rounded toward zero. If you need truncation toward zero, handle the sign separately with `abs()`.\n\n### divmod() with floats, and errors\nThe function also works with `float`, but the results are floats and may be imprecise:\n\n```python\nprint(divmod(7.5, 2))     # (3.0, 1.5)\n```\n\nDivision by zero, as with `//` and `%`, raises an error:\n\n```python\n# divmod(5, 0)  — ZeroDivisionError: integer division or modulo by zero\n```\n\n## Summary and practical tips\n```python\nprint(round(2.5), round(3.5))      # 2 4 — banker's rounding\nprint(round(1234.5678, 2))         # 1234.57\nprint(round(1234.5678, -2))        # 1200.0\nprint(abs(-8), abs(-2.5))          # 8 2.5\nprint(pow(2, 5), pow(2, 5, 3))     # 32 2\nprint(divmod(125, 60))             # (2, 5)\n```\n\n- `round(x)` → `int`; `round(x, n)` → the same type as `x`; a negative `n` rounds to tens, hundreds…\n- Numbers exactly halfway are rounded to **even** (2.5 → 2, 3.5 → 4); and `round(2.675, 2)` gives 2.67 because of `float` imprecision.\n- `abs(x)` — the absolute value; `abs(a - b)` — the distance; for `float` compare with `abs(a - b) < 1e-9`.\n- `pow(a, b)` is the same as `a ** b`; `pow(a, b, m)` is a fast remainder of `a ** b % m`, for integers only.\n- `divmod(a, b)` → `(a // b, a % b)`; it's convenient to unpack it right away: `q, r = divmod(a, b)`.\n\n> If the result of rounding matters to the user (prices, grades), check the edge cases with \"fives\" at the end — that's exactly where surprises hide.",
  "tasks": [
   {
    "q": "Round a decimal number in two ways: to an integer and to two digits after the decimal point. Use round().\n\nInput:\nOne line — a decimal number x (its absolute value is at most 10,000).\n\nOutput:\nTwo lines: round(x) and round(x, 2).",
    "method": "round(x) without the second argument returns an integer (type int). round(x, 2) returns a float with two digits. Note: 2.5 is rounded to 2 — this is banker's rounding to even."
   },
   {
    "q": "Compare banker's rounding and \"school\" rounding of a non-negative number to an integer. Banker's rounding is round(x). Get school rounding (a half always goes up) as int(x + 0.5).\n\nInput:\nOne line — a non-negative decimal number x (at most 1000).\n\nOutput:\nOne line — two integers separated by a space: the result of round(x) and the result of school rounding.",
    "method": "For numbers exactly halfway (…,5) round() chooses the nearest even number: 2.5 → 2, 3.5 → 4. Adding 0.5 and dropping the fractional part with int() always rounds such a half up. For all other numbers both methods give the same result. The int(x + 0.5) trick works only for non-negative x."
   },
   {
    "q": "Two runners stand on a straight track at points a and b (in meters). Find the distance between them. Use abs().\n\nInput:\nOne line — two integers a and b separated by a space (from -1000 to 1000).\n\nOutput:\nOne non-negative integer — the distance between the points.",
    "method": "The difference a - b can be negative if b is greater than a. abs() drops the sign, so abs(a - b) equals abs(b - a) — and that is exactly the distance on a line."
   },
   {
    "q": "A taxi driver in a city with a rectangular street grid can drive only horizontally and vertically. Find the length of the route from point (x1, y1) to point (x2, y2) — the \"Manhattan distance\": the sum of the absolute differences of the coordinates.\n\nInput:\nTwo lines: the first contains x1 and y1, the second contains x2 and y2 (integers separated by a space, from -1000 to 1000).\n\nOutput:\nOne integer — the length of the route.",
    "method": "Horizontally you have to drive abs(x1 - x2) blocks, vertically — abs(y1 - y2). The absolute value is needed so that the result does not depend on which point is further to the left or lower."
   },
   {
    "q": "Raise an integer a to an integer power b using pow(). The power can be negative — then the result is a decimal number.\n\nInput:\nOne line — two integers a and b separated by a space (a from -10 to 10 and not equal to 0, b from -5 to 20).\n\nOutput:\nOne number — the result of pow(a, b) in the form print() prints it.",
    "method": "pow(a, b) works like a ** b. For a non-negative power the result is an integer, for a negative one it is a float: pow(2, -2) equals 1 / 2 ** 2 = 0.25."
   },
   {
    "q": "Find the remainder of a to the power b divided by m. The number a ** b can be huge, so use pow() with three arguments — it computes the remainder quickly without calculating the power itself.\n\nInput:\nOne line — three integers a, b, m separated by spaces (1 ≤ a ≤ 10^9, 0 ≤ b ≤ 10^18, 2 ≤ m ≤ 10^9).\n\nOutput:\nOne integer — the remainder of a ** b divided by m.",
    "method": "pow(a, b, m) returns the same as a ** b % m, but it multiplies the numbers and takes the remainder right away, so intermediate values never exceed m. The expression a ** b % m with b = 10^18 would never finish computing."
   },
   {
    "q": "Convert a number of seconds into hours, minutes and seconds. Use divmod().\n\nInput:\nOne line — an integer number of seconds t (from 0 to 1,000,000).\n\nOutput:\nOne line in the format \"h:mm:ss\": hours without leading zeros, minutes and seconds with exactly two digits (the :02d format in an f-string).",
    "method": "divmod(t, 60) gives a pair at once: the whole minutes and the remaining seconds. A second divmod(minutes, 60) splits the minutes into hours and remaining minutes. The :02d format adds a leading zero to single-digit numbers."
   },
   {
    "q": "An ATM dispenses an amount in banknotes of 5000, 1000, 500 and 100 rubles, starting with the largest ones. Count how many banknotes of each denomination it dispenses. Use divmod().\n\nInput:\nOne line — an integer number of rubles, a multiple of 100 (from 100 to 1,000,000).\n\nOutput:\nFour lines in the format \"denomination: count\" for the denominations 5000, 1000, 500, 100 in this order (including denominations with a count of 0).",
    "method": "For each denomination divmod(amount, note) gives the number of banknotes (the quotient) and the amount still left to dispense (the remainder). We immediately write the remainder back into amount and move on to the next, smaller denomination."
   },
   {
    "q": "Find the sum of the digits and the number of digits of a natural number without converting it to a string. Split off the last digit with divmod(n, 10).\n\nInput:\nOne line — an integer n (from 1 to 10^18).\n\nOutput:\nTwo lines: the sum of the digits of the number and the number of digits.",
    "method": "divmod(n, 10) returns the number without its last digit (n // 10) and the last digit itself (n % 10). The loop repeats while the number still has digits, and at each step adds the digit to the sum and one to the counter."
   },
   {
    "q": "Find the number in the list that is closest to a given number t. If there are several such numbers, print the one that comes earlier in the list. Use min() with key=lambda and abs().\n\nInput:\nThe first line contains integers separated by spaces (at least one).\nThe second line contains an integer t.\n\nOutput:\nTwo lines: the closest number and its distance to t.",
    "method": "key=lambda x: abs(x - t) makes min() compare the numbers by their distance to t but return the number itself. When distances are equal, min() keeps the first of them, as required."
   }
  ],
  "quiz": [
   {
    "q": "What does print(round(2.5), round(3.5)) print?",
    "o": [
     "3 4",
     "2 4",
     "2 3",
     "3 3"
    ],
    "e": "round() rounds numbers exactly halfway to the nearest even number (banker's rounding): 2.5 → 2, 3.5 → 4."
   },
   {
    "q": "What is the type of the result of round(7.8)?",
    "o": [
     "float",
     "str",
     "int",
     "bool"
    ],
    "e": "Without the second argument round() returns an integer int: round(7.8) equals 8."
   },
   {
    "q": "What does print(round(1234.5678, -2)) print?",
    "o": [
     "1200.0",
     "1234.57",
     "1300.0",
     "12.35"
    ],
    "e": "A negative number of digits rounds to tens, hundreds, etc. Here it rounds to hundreds: 1200.0 (type float, like the original number)."
   },
   {
    "q": "What does print(round(2.675, 2)) print?",
    "o": [
     "2.68",
     "2.7",
     "2.67",
     "An error"
    ],
    "e": "The number 2.675 is stored in memory as slightly less, about 2.67499999..., so it is rounded down to 2.67."
   },
   {
    "q": "What does abs(-3.5) equal?",
    "o": [
     "-3.5",
     "3",
     "4",
     "3.5"
    ],
    "e": "abs() drops the sign and keeps the type: the absolute value of -3.5 is 3.5."
   },
   {
    "q": "What is the correct way to compare two floats a and b for equality?",
    "o": [
     "a == b always",
     "abs(a - b) < 1e-9",
     "round(a) == round(b)",
     "abs(a) == abs(b)"
    ],
    "e": "Because floats are imprecise, it is more reliable to check that the absolute difference is very small."
   },
   {
    "q": "What does pow(2, 10, 1000) return?",
    "o": [
     "1024",
     "24",
     "1000",
     "An error"
    ],
    "e": "pow with three arguments computes 2 ** 10 % 1000 = 1024 % 1000 = 24."
   },
   {
    "q": "What does print(pow(2, -1)) print?",
    "o": [
     "0",
     "An error",
     "0.5",
     "-2"
    ],
    "e": "pow(a, b) works like a ** b; with a negative power the result is a float: 2 ** -1 = 0.5."
   },
   {
    "q": "What does divmod(17, 5) return?",
    "o": [
     "(3, 2)",
     "3.4",
     "(2, 3)",
     "[3, 2]"
    ],
    "e": "divmod(a, b) returns the tuple (a // b, a % b): 17 // 5 = 3, 17 % 5 = 2."
   },
   {
    "q": "What does divmod(-17, 5) return?",
    "o": [
     "(-3, -2)",
     "(-3, 2)",
     "(3, -2)",
     "(-4, 3)"
    ],
    "e": "Integer division rounds down: -17 // 5 = -4, and the remainder takes the sign of the divisor: -17 % 5 = 3. Check: 5 * (-4) + 3 = -17."
   }
  ]
 }
});
