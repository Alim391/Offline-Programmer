addTranslations("en", {
 "pya-5-1": {
  "body": "\n## The collections module: why we need \"special\" containers\nIn the beginner course you mastered four built-in collections: the list `list`, the tuple `tuple`, the dictionary `dict` and the set `set`. They can solve almost any problem. But some operations come up so often that writing them by hand every time is tedious and risky — it's easy to make a mistake:\n\n- count how many times each element occurs;\n- collect elements into groups by some property;\n- quickly add and remove elements at both ends of a queue.\n\nFor such cases the standard library has the **`collections`** module. It contains \"specialized containers\" — classes built on top of the ordinary collections that give them convenient behavior. In this lesson we'll cover the three most popular ones: `Counter`, `defaultdict` and `deque`. In the next one — `namedtuple`, `ChainMap` and `OrderedDict`.\n\n### How to import the classes you need\nThe `collections` module is part of the standard library, so there's nothing to install. You can import it in two ways:\n\n```python\nimport collections\n\nc = collections.Counter(\"abba\")\nprint(c[\"a\"])   # 2\n\nfrom collections import Counter, defaultdict, deque\n\nc = Counter(\"abba\")\nprint(c[\"b\"])   # 2\n```\n\nThe first way imports the whole module, and you access the class with a dot: `collections.Counter`. The second (`from ... import ...`) puts the needed names directly into your program, so you just write `Counter`. In practice the second way is used more often — the code is shorter.\n\n> All three are ordinary Python classes. Calling `Counter(...)`, `defaultdict(...)`, `deque(...)` creates an object, just like calling any class you have written yourself.\n\nWhen you print such an object with `print()`, Python shows it in a convenient form, for example `Counter({'a': 2, 'b': 2})` or `deque([1, 2, 3])`. Exactly how a class decides what text to show for itself is covered later, in the lesson on magic methods; for now just remember what this output looks like.\n\n## Counter — an element counter\n**`Counter`** is a dictionary that counts elements. The keys are the elements themselves, the values are how many times each element occurred. `Counter` is a subclass of `dict`, so it has all the dictionary methods (`keys()`, `values()`, `items()`, `get()` and others), plus a few of its own.\n\n### Creating a counter\nPass any iterable to `Counter` — a string, a list, a tuple:\n\n```python\nfrom collections import Counter\n\nletters = Counter(\"mississippi\")\nprint(letters)\n# Counter({'i': 4, 's': 4, 'p': 2, 'm': 1})\n\nwords = Counter([\"кот\", \"пёс\", \"кот\", \"кот\", \"ёж\"])\nprint(words)\n# Counter({'кот': 3, 'пёс': 1, 'ёж': 1})\n```\n\nWhen printed, the elements are shown from most to least frequent, and in case of a tie — in order of first appearance. Compare this with the manual counting you wrote before:\n\n```python\nwords = [\"кот\", \"пёс\", \"кот\", \"кот\", \"ёж\"]\ncounts = {}\nfor w in words:\n    if w in counts:\n        counts[w] += 1\n    else:\n        counts[w] = 1\nprint(counts)   # {'кот': 3, 'пёс': 1, 'ёж': 1}\n```\n\nFive lines turned into one. A counter can also be created from an existing dictionary or from keyword arguments: `Counter({\"a\": 3, \"b\": 1})`, `Counter(a=3, b=1)`.\n\n### A missing key gives 0\nThe main difference from an ordinary dictionary: if an element is missing, `Counter` doesn't raise `KeyError` but returns 0. The key itself is **not added** to the counter:\n\n```python\nc = Counter(\"hello\")\nprint(c[\"l\"])      # 2\nprint(c[\"z\"])      # 0  — no error\nprint(\"z\" in c)    # False — the key didn't appear\n```\n\nThanks to this you can write `c[x] += 1` right away, without checks:\n\n```python\nc = Counter()\nfor ch in \"banana\":\n    c[ch] += 1\nprint(c)   # Counter({'a': 3, 'n': 2, 'b': 1})\n```\n\n### most_common — the most frequent elements\nThe `most_common(n)` method returns a list of `(element, count)` pairs — the `n` most frequent ones, in descending order of count. Without an argument — all elements. For equal counts the order is the order of first appearance.\n\n```python\nc = Counter(\"abracadabra\")\nprint(c.most_common(2))   # [('a', 5), ('b', 2)]\nprint(c.most_common())    # [('a', 5), ('b', 2), ('r', 2), ('c', 1), ('d', 1)]\n\nfor letter, count in c.most_common(3):\n    print(letter, count)\n# a 5\n# b 2\n# r 2\n```\n\nThe rarest element is easy to take from the end: `c.most_common()[-1]`.\n\n### update, subtract, total, elements\n- `update(iterable)` — **adds** counts (instead of replacing them, as an ordinary dictionary does).\n- `subtract(iterable)` — subtracts counts; values can become zero or negative.\n- `total()` — the sum of all counts (Python 3.10+).\n- `elements()` — iterates over the elements, repeating each one as many times as it was counted (elements with a count of 0 or less are skipped).\n\n```python\nc = Counter(\"aab\")\nc.update(\"abc\")\nprint(c)            # Counter({'a': 3, 'b': 2, 'c': 1})\nprint(c.total())    # 6\n\nc.subtract(\"aaaa\")\nprint(c[\"a\"])       # -1\n\nstock = Counter(x=2, y=1)\nprint(sorted(stock.elements()))   # ['x', 'x', 'y']\n```\n\n### Counter arithmetic\nCounters can be added and subtracted like \"bags\" of elements:\n\n```python\na = Counter(apple=3, pear=1)\nb = Counter(apple=1, pear=2, plum=4)\n\nprint(a + b)   # Counter({'apple': 4, 'plum': 4, 'pear': 3})\nprint(a - b)   # Counter({'apple': 2})  — zeros and negatives are dropped\nprint(a & b)   # Counter({'apple': 1, 'pear': 1})  — minimum\nprint(a | b)   # Counter({'plum': 4, 'apple': 3, 'pear': 2})  — maximum\n```\n\nNote: the `-` operator removes elements whose result is 0 or less, while the `subtract()` method keeps them. This is a common source of confusion.\n\nSubtraction is very handy for checking \"are there enough letters\": if `Counter(word) - Counter(set_of_letters)` is empty, the word can be built from the set.\n\n```python\nneed = Counter(\"шалаш\")\nhave = Counter(\"шшааалк\")\nprint(need - have)    # Counter()  — enough letters\n\nneed = Counter(\"молоко\")\nhave = Counter(\"мокол\")\nprint(need - have)    # Counter({'о': 1})  — one \"о\" is missing\n```\n\nWe get the empty counter `Counter()` because zero and negative values are dropped. An empty counter, like an empty dictionary, is considered false in a condition: `if not (need - have): print(\"Хватает\")`.\n\n### Comparing counters\nTwo counters are equal if all elements have the same counts. Order doesn't matter, which makes it easy to check anagrams:\n\n```python\nprint(Counter(\"листок\") == Counter(\"слиток\"))   # True\nprint(Counter(\"abc\") == Counter(\"abd\"))         # False\n```\n\n### Common mistakes with Counter\n- Expecting `c[\"no such key\"]` to add the key. It won't — it only returns 0.\n- Confusing `update()` of a counter with that of a dictionary: a counter **adds** the counts.\n- Forgetting that `a - b` drops zero and negative values.\n- Passing a string instead of a list of words: `Counter(\"кот пёс\")` counts the **letters** and the space, not the words. For words you need `Counter(\"кот пёс\".split())`.\n\n## defaultdict — a dictionary with a default value\nVery often dictionary values are lists, sets or numbers that you must first create and then fill. With an ordinary dictionary you have to write a check:\n\n```python\npairs = [(\"фрукт\", \"яблоко\"), (\"овощ\", \"морковь\"), (\"фрукт\", \"груша\")]\ngroups = {}\nfor kind, name in pairs:\n    if kind not in groups:\n        groups[kind] = []\n    groups[kind].append(name)\nprint(groups)   # {'фрукт': ['яблоко', 'груша'], 'овощ': ['морковь']}\n```\n\nYou may also know the variant with `setdefault`: `groups.setdefault(kind, []).append(name)`. **`defaultdict`** does the same thing automatically.\n\n### How it works\nWhen created, a `defaultdict` receives a **factory** — a function with no arguments that creates the default value. When you access a missing key with square brackets, the dictionary calls the factory, **puts the result into the dictionary** under that key and returns it.\n\n```python\nfrom collections import defaultdict\n\ngroups = defaultdict(list)\nfor kind, name in pairs:\n    groups[kind].append(name)   # the list is created automatically\nprint(groups)\n# defaultdict(<class 'list'>, {'фрукт': ['яблоко', 'груша'], 'овощ': ['морковь']})\nprint(groups[\"фрукт\"])   # ['яблоко', 'груша']\n```\n\nNote: we pass the class `list` itself, **without parentheses**. `list()` returns a new empty list — that's the factory. If you write `defaultdict(list())`, you'll get a `TypeError`: the factory must be callable.\n\n### Popular factories\n- `int` — `int()` returns 0, handy for counting and sums;\n- `list` — an empty list, for grouping;\n- `set` — an empty set, for grouping without duplicates;\n- `str` — an empty string;\n- `lambda: ...` — any value of your own.\n\n```python\ntotals = defaultdict(int)\nfor item, price in [(\"хлеб\", 40), (\"сыр\", 300), (\"хлеб\", 45)]:\n    totals[item] += price\nprint(dict(totals))   # {'хлеб': 85, 'сыр': 300}\n\nfriends = defaultdict(set)\nfriends[\"Аня\"].add(\"Боря\")\nfriends[\"Аня\"].add(\"Боря\")\nprint(friends[\"Аня\"])   # {'Боря'}\n\nlevel = defaultdict(lambda: \"новичок\")\nlevel[\"Ира\"] = \"эксперт\"\nprint(level[\"Ира\"], level[\"Олег\"])   # эксперт новичок\n```\n\n### A trap: reading also creates a key\nAccessing a missing key with `d[key]` **adds** it to the dictionary — even if you only wanted to look:\n\n```python\nd = defaultdict(list)\nprint(d[\"x\"])    # []\nprint(len(d))    # 1  — the key 'x' appeared!\n```\n\nTo check whether a key exists without creating it, use `key in d` or `d.get(key)` — they don't call the factory:\n\n```python\nd = defaultdict(int)\nprint(\"y\" in d)       # False\nprint(d.get(\"y\"))     # None\nprint(len(d))         # 0\n```\n\nThis matters, for example, during iteration: if inside a `for key in d:` loop you read `d[another_key]`, the dictionary changes size during iteration and Python raises `RuntimeError`.\n\n### Converting to an ordinary dictionary\n`defaultdict` is a subclass of `dict`, so you can pass it wherever a dictionary is expected. If you need to \"turn off\" automatic creation (for example, before handing the data to other code), make an ordinary copy: `dict(d)`. The factory is stored in the `d.default_factory` attribute; if you set it to `None`, the dictionary starts behaving like an ordinary one and raises `KeyError`.\n\n### Nested defaultdict\nThe factory can also be a lambda that creates another `defaultdict`. This is how two-level tables are built:\n\n```python\nsales = defaultdict(lambda: defaultdict(int))\nsales[\"Москва\"][\"чай\"] += 5\nsales[\"Москва\"][\"кофе\"] += 2\nsales[\"Казань\"][\"чай\"] += 1\nfor city in sorted(sales):\n    print(city, dict(sales[city]))\n# Казань {'чай': 1}\n# Москва {'чай': 5, 'кофе': 2}\n```\n\n### Counter or defaultdict(int)?\nBoth are suitable for counting. `Counter` is more convenient if you need `most_common`, arithmetic or counting straight from a list. `defaultdict(int)` is simpler when you need to sum arbitrary numbers (prices, durations). And an important difference: `Counter` does **not create** a missing key when reading it, while `defaultdict` does.\n\n## deque — a double-ended queue\n**`deque`** (pronounced \"deck\", from double-ended queue) is a sequence to which you can quickly add, and from which you can quickly remove, elements **at both ends**.\n\n### Why not a list\nA list works well with its right end: `append()` and `pop()` run instantly. But `lst.insert(0, x)` and `lst.pop(0)` have to shift **all** the other elements by one position. For a list of a million elements that's a million operations per call. A `deque` has both ends organized the same way, and operations on them take constant time, no matter how many elements there are.\n\n### Main methods\n\n```python\nfrom collections import deque\n\nq = deque([1, 2, 3])\nq.append(4)         # on the right\nq.appendleft(0)     # on the left\nprint(q)            # deque([0, 1, 2, 3, 4])\n\nprint(q.pop())      # 4  — take from the right\nprint(q.popleft())  # 0  — take from the left\nprint(q)            # deque([1, 2, 3])\n\nq.extend([4, 5])\nq.extendleft([0, -1])\nprint(q)            # deque([-1, 0, 1, 2, 3, 4, 5])\n```\n\nPay attention to `extendleft`: the elements are added on the left **one at a time**, so their order is reversed — first 0 went to the left, then -1 to the left of it.\n\nAs with a list, a `deque` supports `len()`, `in`, iteration in `for`, the indices `q[0]` and `q[-1]`, and the methods `count()`, `remove()`, `clear()`, `reverse()`. Index access at the ends is fast, but access to the middle of a long deque is slower than with a list. A `deque` has **no** slices `q[1:3]` — you'll get a `TypeError`. If you need a slice, convert the deque to a list: `list(q)[1:3]`.\n\nAn empty deque, like an empty list, is false. Calling `pop()` or `popleft()` on an empty deque raises `IndexError`, so check with `while q:` before removing elements.\n\n### Queue and stack\n- **Queue (FIFO** — \"first in, first out\"): add with `append()`, take with `popleft()`.\n- **Stack (LIFO** — \"last in, first out\"): add with `append()`, take with `pop()`.\n\n```python\nqueue = deque()\nfor client in [\"Аня\", \"Боря\", \"Вика\"]:\n    queue.append(client)\nwhile queue:\n    print(\"Обслужен:\", queue.popleft())\n# Обслужен: Аня\n# Обслужен: Боря\n# Обслужен: Вика\n```\n\n### maxlen — a bounded queue\nIf you specify `maxlen` when creating a deque, it never gets longer than that. When a new element is added to a full deque, an element at the **opposite** end is discarded automatically:\n\n```python\nlast3 = deque(maxlen=3)\nfor x in range(1, 7):\n    last3.append(x)\n    print(list(last3))\n# [1]\n# [1, 2]\n# [1, 2, 3]\n# [2, 3, 4]\n# [3, 4, 5]\n# [4, 5, 6]\n```\n\nThis is a convenient way to keep \"the last N events\", a command history, or a sliding window for a moving average. For example, the last 3 lines of a file: `deque(f, maxlen=3)`.\n\n### rotate — rotation\n`q.rotate(n)` shifts the elements in a circle by `n` positions to the right; a negative `n` shifts to the left:\n\n```python\nq = deque([1, 2, 3, 4, 5])\nq.rotate(2)\nprint(q)    # deque([4, 5, 1, 2, 3])\nq.rotate(-3)\nprint(q)    # deque([2, 3, 4, 5, 1])\n```\n\nRotation is useful in \"circular\" problems: a queue of players, a counting-out game, a carousel.\n\n### Example: breadth-first search\nThe best-known use of a queue is **breadth-first search** (BFS): traversing a graph or a maze \"layer by layer\", from the nearest cells to the farthest. The first path found to the goal is the shortest.\n\n```python\nfrom collections import deque\n\ngraph = {\"A\": [\"B\", \"C\"], \"B\": [\"D\"], \"C\": [\"D\", \"E\"], \"D\": [\"F\"], \"E\": [\"F\"], \"F\": []}\n\ndef shortest(start, goal):\n    dist = {start: 0}\n    q = deque([start])\n    while q:\n        v = q.popleft()\n        if v == goal:\n            return dist[v]\n        for nxt in graph[v]:\n            if nxt not in dist:\n                dist[nxt] = dist[v] + 1\n                q.append(nxt)\n    return -1\n\nprint(shortest(\"A\", \"F\"))   # 3\n```\n\nIf you replace `deque` here with a list and `pop(0)`, the program will still work, but on large graphs it becomes noticeably slower.\n\n### Common mistakes with deque\n- Writing `deque(5)` instead of `deque([5])`: the first argument is an iterable, not an element. To set the size you need the keyword argument `maxlen=5`.\n- Expecting `extendleft([1, 2])` to keep the order — it is reversed.\n- Trying to take slices `q[1:3]`.\n- Modifying a deque while iterating over it with `for x in q:` — you'll get a `RuntimeError`.\n\n## Summary\n- `collections` is a standard library module with specialized containers; import with: `from collections import Counter, defaultdict, deque`.\n- `Counter` counts elements: a missing key gives 0; it has `most_common()`, `update()`, `subtract()`, `total()`, `elements()` and the arithmetic `+ - & |`.\n- `defaultdict(factory)` creates the value for a new key by itself: `int`, `list`, `set`, `lambda`. Remember that reading `d[key]` adds the key; use `in` and `get()` for checks.\n- `deque` is a fast queue with two ends: `append/appendleft`, `pop/popleft`, `extend/extendleft`, `rotate`, the `maxlen` limit. Ideal for queues, history and breadth-first search.\n",
  "tasks": [
   {
    "q": "Use Counter to count how many times each word occurs in a line. Print the words in the order of their first appearance.\n\nInput:\nOne line — words separated by spaces (from 1 to 50 words, lowercase letters only).\n\nOutput:\nFor each distinct word, in the order of first appearance — a line «word count». For example, for the line «раз два три два раз раз» the first output line is «раз 3».",
    "method": "Counter(list) counts all the elements in a single call. Counter is a subclass of dict, so items() iterates over the pairs in insertion order, that is, in the order the words first appeared. It's important to pass a list of words (after split), not the string itself: otherwise the letters will be counted."
   },
   {
    "q": "Find the k most frequent words in a text using the most_common method. For equal counts, the word that appeared earlier in the text comes first.\n\nInput:\nThe first line — words separated by spaces (from 1 to 100 words).\nThe second line — an integer k (from 1 to the number of distinct words).\n\nOutput:\nk lines in the format «word: count», from the most frequent to the less frequent.",
    "method": "most_common(k) returns a list of k (element, count) pairs sorted in descending order of count; for ties the order of first appearance is preserved. All that's left is to unpack each pair in a loop and print it with an f-string."
   },
   {
    "q": "For each pair of words, check whether the words are anagrams — whether they consist of the same letters in the same quantities. Ignore letter case. Use comparison of Counter objects.\n\nInput:\nThe first line — an integer n (from 1 to 20) — the number of pairs.\nThen n lines, each with two words separated by a space (from 1 to 30 letters each).\n\nOutput:\nn lines: «Да» (yes) if the words of the pair are anagrams, otherwise «Нет» (no).",
    "method": "Two counters are equal when every letter has the same count, while the order of letters doesn't matter — that's exactly the definition of an anagram. Before counting, we convert the string to lowercase with lower()."
   },
   {
    "q": "Can a word be made from a set of letter cards? Each card can be used only once. If it can't, print the missing letters.\n\nInput:\nThe first line — the word to make (from 1 to 30 lowercase letters).\nThe second line — the letters on the cards, written together without spaces (from 1 to 50 lowercase letters).\n\nOutput:\nOne line: «Да» (yes) if the cards are enough for the word. Otherwise — the missing letters in alphabetical order separated by spaces; a letter that is missing several times is repeated as many times as it is missing.",
    "method": "Subtracting counters a - b leaves only the positive remainders: exactly the letters that are missing, and how many of each are missing. An empty counter is false, so «if not missing» means \"there are enough letters\". The elements() method repeats each letter the required number of times, and sorted puts them in alphabetical order."
   },
   {
    "q": "Distribute students into classes using defaultdict(list). Print the classes in alphabetical order, and the students within a class in input order.\n\nInput:\nThe first line — an integer n (from 1 to 50).\nThen n lines of the form «class name», for example «9А Аня».\n\nOutput:\nFor each class in alphabetical order — a line «class: name1, name2, ...».",
    "method": "defaultdict(list) creates an empty list by itself the first time a new class is accessed, so you can write groups[cls].append(name) right away without a check. sorted(groups) iterates over the keys in alphabetical order, and join glues the names together with a comma and a space."
   },
   {
    "q": "A shop has recorded its sales. Use defaultdict(int) to calculate the total revenue for each product.\n\nInput:\nThe first line — an integer n (from 1 to 100).\nThen n lines of the form «product amount», where the product is one word and the amount is an integer from 1 to 10000.\n\nOutput:\nFor each product in alphabetical order — a line «product amount». The last line is «Итого: X» (Total), where X is the total revenue.",
    "method": "The int factory returns 0, so totals[item] += amount works for a new product too. At the end we iterate over the products in alphabetical order and get the total with sum(totals.values())."
   },
   {
    "q": "You are given an undirected graph: a list of edges between cities. Using defaultdict(set), build the list of neighbors of each city. Count repeated edges only once.\n\nInput:\nThe first line — an integer m (from 1 to 50) — the number of edges.\nThen m lines of the form «city1 city2» (names are one word, city1 is not equal to city2).\n\nOutput:\nFor each city in alphabetical order — a line «city: neighbor1 neighbor2 ...», with the neighbors in alphabetical order separated by spaces.",
    "method": "The edge is undirected, so we add each city to the neighbors of the other. A set automatically removes repeated edges. The order of elements in a set of strings is not defined, so we must sort the neighbors before printing."
   },
   {
    "q": "Implement the «tail» command: print the last k lines of a text. Use a deque with the maxlen parameter so you don't store the whole text.\n\nInput:\nThe first line — an integer k (from 1 to 20).\nThe second line — an integer n (from 1 to 100) — the number of lines of text.\nThen n lines of text.\n\nOutput:\nThe last k lines of the text in their original order (if there are fewer than k lines — all lines).",
    "method": "deque(maxlen=k) never gets longer than k: when you add to a full deque, the oldest element on the left is discarded automatically. After reading all the lines, the deque holds exactly the last k (or all of them, if there are fewer)."
   },
   {
    "q": "Counting-out game: n children stand in a circle and are numbered from 1 to n. Starting from the first, they count to k; the child on whom the count ends is out, and the count starts again from the next one. Print the numbers of the children in the order they leave. Use a deque and the rotate method.\n\nInput:\nOne line — two integers n and k separated by a space (n from 1 to 50, k from 1 to 100).\n\nOutput:\nOne line — the numbers of the children in the order they leave, separated by spaces.",
    "method": "We keep the circle in a deque so that the child from whom the count starts is on the left. rotate(-(k - 1)) shifts the deque to the left by k - 1 positions — now the child on whom the count ended is on the left, and popleft() removes them. The next child immediately ends up on the left, and the count continues from them."
   },
   {
    "q": "Find the length of the shortest path in a maze from S to E. You can move up, down, left and right over the cells «.», «S», «E»; the cells «#» are walls. Use breadth-first search with a deque.\n\nInput:\nThe first line — two integers n and m (from 1 to 30) — the number of rows and columns.\nThen n lines of m characters each from «.», «#», «S», «E». The characters S and E occur exactly once each.\n\nOutput:\nOne integer — the smallest number of steps from S to E, or -1 if E cannot be reached.",
    "method": "Breadth-first search visits the cells \"layer by layer\": first all cells at distance 1, then 2 and so on, so the first time we reach E gives the shortest path. A deque lets us quickly take cells from the left (popleft) and add them on the right (append). The dist dictionary stores the distance and at the same time marks the visited cells, so we don't enter them again."
   }
  ],
  "quiz": [
   {
    "q": "How do you import the Counter class so that you can simply write Counter(...) in your code?",
    "o": [
     "import Counter",
     "from collections import Counter",
     "import collections.Counter as module",
     "from Counter import collections"
    ],
    "e": "The construct from module import name puts the name directly into the program. The Counter class lives in the collections module."
   },
   {
    "q": "What will the code print?\nfrom collections import Counter\nc = Counter(\"hello\")\nprint(c[\"z\"], len(c))",
    "o": [
     "KeyError",
     "0 5",
     "0 4",
     "None 4"
    ],
    "e": "For a missing key Counter returns 0 and doesn't add the key. There are four distinct letters in \"hello\": h, e, l, o."
   },
   {
    "q": "What does Counter(\"abracadabra\").most_common(1) return?",
    "o": [
     "('a', 5)",
     "'a'",
     "[('a', 5)]",
     "{'a': 5}"
    ],
    "e": "most_common(n) always returns a list of (element, count) pairs, even if n = 1."
   },
   {
    "q": "What will the code print?\nfrom collections import Counter\na = Counter(x=3, y=1)\nb = Counter(x=1, y=2)\nprint(a - b)",
    "o": [
     "Counter({'x': 2, 'y': -1})",
     "Counter({'x': 2})",
     "Counter({'x': 4, 'y': 3})",
     "Counter({'y': 1})"
    ],
    "e": "The - operator drops elements with a zero or negative result. To keep negative values, use the subtract() method."
   },
   {
    "q": "How does update() of a Counter differ from update() of an ordinary dictionary?",
    "o": [
     "No difference",
     "A Counter replaces the values, while a dict adds them up",
     "A Counter has no update() method",
     "A Counter adds the counts, while a dict replaces the values"
    ],
    "e": "Counter.update adds counts to the existing ones, while dict.update overwrites the values by key."
   },
   {
    "q": "What should you pass to defaultdict so that new keys get an empty list?",
    "o": [
     "defaultdict([])",
     "defaultdict(list())",
     "defaultdict(list)",
     "defaultdict(\"list\")"
    ],
    "e": "defaultdict expects a factory — a callable object with no arguments. That's the list class itself, without parentheses; list() would already return a ready list, and you'd get a TypeError."
   },
   {
    "q": "What will the code print?\nfrom collections import defaultdict\nd = defaultdict(int)\nx = d[\"a\"]\nprint(len(d), \"b\" in d)",
    "o": [
     "1 False",
     "0 False",
     "1 True",
     "KeyError"
    ],
    "e": "Reading d[\"a\"] calls the factory and adds the key 'a' with the value 0, so the length is 1. The \"in\" check doesn't create a key, so 'b' is not in the dictionary."
   },
   {
    "q": "Why is a deque better for a queue than a list with pop(0)?",
    "o": [
     "A list has no pop(0) method",
     "A deque takes less memory than a single list element",
     "A deque sorts its elements automatically",
     "pop(0) on a list shifts all the elements, while popleft() on a deque runs in constant time"
    ],
    "e": "Removing the first element of a list requires shifting all the others, while a deque has both ends equally fast."
   },
   {
    "q": "What will the code print?\nfrom collections import deque\nd = deque([1, 2, 3], maxlen=3)\nd.append(4)\nd.appendleft(0)\nprint(list(d))",
    "o": [
     "[0, 1, 2, 3, 4]",
     "[0, 2, 3]",
     "[1, 2, 3]",
     "[2, 3, 4]"
    ],
    "e": "After append(4) the deque is [2, 3, 4] — 1 was discarded on the left. appendleft(0) on a full deque discards an element on the right (4), giving [0, 2, 3]."
   },
   {
    "q": "What will the code print?\nfrom collections import deque\nd = deque([1, 2, 3, 4])\nd.rotate(1)\nd.extendleft([8, 9])\nprint(list(d))",
    "o": [
     "[8, 9, 4, 1, 2, 3]",
     "[9, 8, 1, 2, 3, 4]",
     "[9, 8, 4, 1, 2, 3]",
     "[4, 1, 2, 3, 8, 9]"
    ],
    "e": "rotate(1) shifts to the right: [4, 1, 2, 3]. extendleft adds elements on the left one at a time, so their order is reversed: first 8, then 9 to the left of it."
   }
  ]
 },
 "pya-5-2": {
  "body": "\n## Continuing with collections\nIn the previous lesson you learned three containers from the `collections` module: `Counter`, `defaultdict` and `deque`. Today — three more:\n\n- `namedtuple` — a tuple whose elements can be accessed by name;\n- `ChainMap` — a \"chain\" of dictionaries that looks like a single dictionary;\n- `OrderedDict` — a dictionary that can manage the order of its keys.\n\nThey are all imported the same way: `from collections import namedtuple, ChainMap, OrderedDict`.\n\n## namedtuple — a named tuple\nImagine a point on a plane is stored as the tuple `(3, 4)`. The code `p[0] + p[1]` works, but a month later it's no longer clear what `p[0]` is — the x coordinate? a row number? And if the tuple has five fields, it's very easy to get an index wrong. You could write a class with `__init__`, but that's a lot of code for a simple \"record\" of a few fields.\n\n**`namedtuple`** is the happy medium. It is a function that **creates a new class** — a tuple with named fields.\n\n### Creating the class and objects\n\n```python\nfrom collections import namedtuple\n\nPoint = namedtuple(\"Point\", [\"x\", \"y\"])\n\np = Point(3, 4)\nprint(p)          # Point(x=3, y=4)\nprint(p.x, p.y)   # 3 4\nprint(p[0])       # 3  — indices work too\n\nq = Point(x=10, y=-2)   # you can also pass them by name\nprint(q.y)        # -2\n```\n\nThe first argument is the class name (a string, usually the same as the variable name), the second is the field names. The fields can be passed as a list of strings or as a single string separated by spaces or commas: `namedtuple(\"Point\", \"x y\")`, `namedtuple(\"Point\", \"x, y\")`.\n\nField names must be valid Python identifiers: `\"1st\"`, `\"class\"`, `\"my field\"` are not allowed, and a name can't start with an underscore. Otherwise you'll get a `ValueError`.\n\n### It's still a tuple\nA `namedtuple` object is a full-fledged tuple: `len()`, iteration, unpacking, `in`, comparison, slices all work, and it can be used as a dictionary key or a set element.\n\n```python\np = Point(3, 4)\nx, y = p                 # unpacking\nprint(x + y)             # 7\nprint(len(p))            # 2\nprint(p == (3, 4))       # True — compared as a tuple\nprint(list(p))           # [3, 4]\n\nvisited = {Point(0, 0), Point(1, 2)}\nprint(Point(1, 2) in visited)   # True\n```\n\nAnd, like any tuple, it is **immutable**:\n\n```python\np = Point(3, 4)\ntry:\n    p.x = 5\nexcept AttributeError as e:\n    print(\"Ошибка:\", e)\n# Ошибка: can't set attribute\n```\n\nThe text of the error message may differ slightly between Python versions; what matters is the `AttributeError` exception itself.\n\n### _replace — a \"modified copy\"\nSince you can't modify it, you create a new object with a different value of one or more fields. The `_replace()` method takes keyword arguments and returns a **new** tuple; the old one doesn't change:\n\n```python\np = Point(3, 4)\np2 = p._replace(x=100)\nprint(p)    # Point(x=3, y=4)\nprint(p2)   # Point(x=100, y=4)\n```\n\nThe leading underscore here does not mean \"private method\" — it's done so that method names don't clash with field names (a field may well be called `replace` or `count`).\n\n### _fields, _asdict, _make\n- `_fields` — a tuple of field names (a class attribute).\n- `_asdict()` — turns the object into an ordinary dictionary `{field: value}`.\n- `_make(iterable)` — creates an object from any iterable (for example, from a list after `split()`).\n\n```python\nBook = namedtuple(\"Book\", \"title author year\")\nprint(Book._fields)          # ('title', 'author', 'year')\n\nb = Book._make([\"Мастер и Маргарита\", \"Булгаков\", 1967])\nprint(b.author)              # Булгаков\nprint(b._asdict())\n# {'title': 'Мастер и Маргарита', 'author': 'Булгаков', 'year': 1967}\n\nfor name, value in b._asdict().items():\n    print(name, \"=\", value)\n# title = Мастер и Маргарита\n# author = Булгаков\n# year = 1967\n```\n\nInstead of `_make(lst)` you can write `Book(*lst)` — it's the same unpacking from the earlier lessons. And an object is created from a dictionary with `**`: `Book(**d)`.\n\n### Default values\nThe `defaults` parameter sets default values for the **last** fields:\n\n```python\nConfig = namedtuple(\"Config\", [\"host\", \"port\", \"debug\"], defaults=[8080, False])\nc = Config(\"localhost\")\nprint(c)                  # Config(host='localhost', port=8080, debug=False)\nprint(Config(\"srv\", 80))  # Config(host='srv', port=80, debug=False)\n```\n\nHere the two default values belong to the last two fields: `port` and `debug`. The `host` field is required.\n\n### Sorting and searching by fields\nNamed tuples work great with `sorted`, `max`, `min` and `lambda`:\n\n```python\nStudent = namedtuple(\"Student\", \"name score\")\ngroup = [Student(\"Аня\", 90), Student(\"Боря\", 75), Student(\"Вика\", 90)]\n\nbest = max(group, key=lambda s: s.score)\nprint(best.name)   # Аня  — for ties max takes the first one\n\nfor s in sorted(group, key=lambda s: (-s.score, s.name)):\n    print(s.name, s.score)\n# Аня 90\n# Вика 90\n# Боря 75\n```\n\nThe code reads like text: `s.score` is much clearer than `s[1]`.\n\n### namedtuple or a class?\nUse `namedtuple` when you need a **simple immutable record** of a few fields: coordinates, a table row, a function result consisting of several values. If the object must change its state or have a lot of behavior (methods), write an ordinary class. Later in the course you'll also meet `dataclass` — a modern way to describe such \"record classes\".\n\n> A function can return a `namedtuple` instead of an ordinary tuple: the calling code can then write both `res.min` and `lo, hi = res`.\n\n## ChainMap — a chain of dictionaries\nA common task is **settings with priorities**. There are default values, on top of them — settings from a file, and on top of those — parameters the user specified at launch. For each key you need to take the value from the highest-priority source that has it.\n\nYou could merge the dictionaries into a new one (`{**defaults, **file_cfg, **cli}`), but then you get a copy that doesn't notice later changes to the original dictionaries. **`ChainMap`** combines several dictionaries **without copying** and looks up a key in them one after another.\n\n### Lookup along the chain\n\n```python\nfrom collections import ChainMap\n\ndefaults = {\"theme\": \"light\", \"lang\": \"ru\", \"size\": 12}\nuser = {\"theme\": \"dark\"}\ncli = {\"size\": 16}\n\nsettings = ChainMap(cli, user, defaults)\nprint(settings[\"theme\"])   # dark   — found in user\nprint(settings[\"size\"])    # 16     — found in cli\nprint(settings[\"lang\"])    # ru     — found in defaults\nprint(settings.get(\"font\", \"нет\"))   # нет\nprint(len(settings))       # 3 — unique keys\nprint(sorted(settings))    # ['lang', 'size', 'theme']\n```\n\nThe order of the arguments is the lookup order: **the first dictionary has the highest priority**. The key is looked up in the first dictionary; if it isn't there — in the second, and so on. If the key isn't anywhere, `settings[key]` raises `KeyError`, like an ordinary dictionary. `in`, `get()`, `keys()`, `values()`, `items()` and iteration all work.\n\n### ChainMap sees changes to the original dictionaries\n`ChainMap` stores **references** to the dictionaries, not copies. If you change an original dictionary, the chain sees it immediately:\n\n```python\ndefaults[\"lang\"] = \"en\"\nprint(settings[\"lang\"])    # en\n```\n\nThe dictionaries themselves are kept in the list `settings.maps`: `settings.maps[0]` is the first one (the highest priority).\n\n### Writes go only to the first dictionary\nThis is the main feature to remember. Assignment, modification and deletion through a `ChainMap` affect **only the first dictionary** in the chain:\n\n```python\ndefaults = {\"theme\": \"light\", \"lang\": \"ru\"}\nuser = {}\ncfg = ChainMap(user, defaults)\n\ncfg[\"theme\"] = \"dark\"       # written to user\nprint(user)                 # {'theme': 'dark'}\nprint(defaults)             # {'theme': 'light', 'lang': 'ru'} — unchanged\nprint(cfg[\"theme\"])         # dark\n\ndel cfg[\"theme\"]            # deleted from user\nprint(cfg[\"theme\"])         # light — the default value is visible again\n\ntry:\n    del cfg[\"lang\"]         # 'lang' exists only in defaults\nexcept KeyError:\n    print(\"Нельзя удалить: ключа нет в первом словаре\")\n```\n\nThis gives a convenient model of \"user changes on top of fixed settings\": resetting a setting is simply deleting the key from the first dictionary.\n\n### new_child and parents — nested scopes\n- `cm.new_child()` returns a **new** chain with an empty dictionary (or the dictionary you pass) added at the front. The original chain doesn't change.\n- `cm.parents` returns the chain **without the first** dictionary.\n\nThat's exactly how scopes work: an inner scope sees the variables of the outer one, and creates its own variables in itself.\n\n```python\nglob = ChainMap({\"x\": 1, \"y\": 2})\nlocal = glob.new_child()\nlocal[\"x\"] = 100            # a new \"local\" x\nprint(local[\"x\"], local[\"y\"])   # 100 2\nprint(glob[\"x\"])                # 1 — the outer one didn't change\nprint(local.parents[\"x\"])       # 1\nprint(len(local.maps))          # 2\n```\n\nRemember the LEGB rule from the lesson on closures? Python also looks up names along a chain of scopes — `ChainMap` lets you model this in your own programs (for example, in an interpreter for a mini-language or in a template engine).\n\n### Common mistakes with ChainMap\n- Expecting assignment to change the dictionary where the key was \"found\". No — writes always go to `maps[0]`.\n- Mixing up the order of arguments: the priority dictionary must come **first**.\n- Thinking that `ChainMap` is a copy. It's a \"window\" onto the original dictionaries.\n\n## OrderedDict — a dictionary with order control\nSince Python 3.7 an ordinary `dict` is **guaranteed to preserve the insertion order** of keys. It wasn't always so, and an ordered dictionary used to require `OrderedDict`. Today it's needed less often, but it still has capabilities that `dict` lacks.\n\n```python\nfrom collections import OrderedDict\n\nod = OrderedDict()\nod[\"b\"] = 2\nod[\"a\"] = 1\nod[\"c\"] = 3\nprint(list(od))        # ['b', 'a', 'c']\nprint(od[\"a\"])         # 1\n```\n\nAll the usual dictionary operations work the same way.\n\n### move_to_end — moving a key\n`od.move_to_end(key)` moves an existing key to the end; `move_to_end(key, last=False)` — to the beginning. If the key doesn't exist — `KeyError`.\n\n```python\nod = OrderedDict.fromkeys(\"abcde\", 0)\nod.move_to_end(\"b\")\nprint(\"\".join(od))     # acdeb\nod.move_to_end(\"e\", last=False)\nprint(\"\".join(od))     # eacdb\n```\n\n`fromkeys(keys, value)` is a method that an ordinary `dict` has too: it creates a dictionary where all keys have the same value. With a `dict`, to move a key to the end you have to delete it and insert it again, and there's no way at all to move it to the beginning.\n\n### popitem(last=...) — take from either end\nFor an ordinary dictionary `popitem()` removes and returns the **last** pair. With `OrderedDict` you can choose: `popitem(last=True)` — the last one, `popitem(last=False)` — the **first** (the oldest).\n\n```python\nod = OrderedDict([(\"one\", 1), (\"two\", 2), (\"three\", 3)])\nprint(od.popitem(last=False))   # ('one', 1)\nprint(od.popitem())             # ('three', 3)\nprint(list(od.items()))         # [('two', 2)]\n```\n\n### Comparison takes order into account\nTwo ordinary dictionaries are equal if they have the same pairs — order doesn't matter. Two `OrderedDict` objects are equal only if the order is **the same** too:\n\n```python\nd1 = {\"a\": 1, \"b\": 2}\nd2 = {\"b\": 2, \"a\": 1}\nprint(d1 == d2)                            # True\n\no1 = OrderedDict(d1)\no2 = OrderedDict(d2)\nprint(o1 == o2)                            # False\nprint(o1 == d2)                            # True — with an ordinary dict order doesn't matter\n```\n\n### Example: an LRU cache\nThe best-known use of `OrderedDict` is an **LRU cache** (Least Recently Used — \"the one not used for the longest time goes out\"). The cache holds no more than `capacity` entries. On every access an entry becomes the \"freshest\" (we move it to the end). When there's no room left, we remove the oldest one — the first.\n\n```python\nfrom collections import OrderedDict\n\nclass LRUCache:\n    def __init__(self, capacity):\n        self.capacity = capacity\n        self.data = OrderedDict()\n\n    def get(self, key):\n        if key not in self.data:\n            return None\n        self.data.move_to_end(key)\n        return self.data[key]\n\n    def put(self, key, value):\n        if key in self.data:\n            self.data.move_to_end(key)\n        self.data[key] = value\n        if len(self.data) > self.capacity:\n            self.data.popitem(last=False)\n\ncache = LRUCache(2)\ncache.put(\"a\", 1)\ncache.put(\"b\", 2)\ncache.get(\"a\")            # 'a' became the freshest\ncache.put(\"c\", 3)         # 'b' is evicted\nprint(list(cache.data))   # ['a', 'c']\nprint(cache.get(\"b\"))     # None\n```\n\nAll the operations here are fast — there's no need to search for the oldest element by iterating.\n\n### dict or OrderedDict?\nIf you just need a dictionary that remembers insertion order, use an ordinary `dict`. Choose `OrderedDict` when you need to **rearrange** keys (`move_to_end`), **take from the beginning** (`popitem(last=False)`), or when it matters that comparison takes order into account.\n\n## Summary\n- `namedtuple(\"Name\", \"field1 field2\")` creates a tuple class: access by name and by index, immutability, `_replace()`, `_asdict()`, `_fields`, `_make()`, the `defaults` parameter.\n- `ChainMap(d1, d2, ...)` looks up a key in the dictionaries in order without copying them; writes and deletions go only to the first dictionary; `new_child()` and `parents` model nested scopes.\n- `OrderedDict` is a dictionary with `move_to_end()`, `popitem(last=False)` and order-aware comparison; its classic use is an LRU cache.\n",
  "tasks": [
   {
    "q": "Store students as named tuples Student with the fields name and score, and find the best one. If several students have the maximum score, print the one who was entered first.\n\nInput:\nThe first line — an integer n (from 1 to 50).\nThen n lines of the form «name score», where the score is an integer from 0 to 100.\n\nOutput:\nTwo lines: the name of the best student and their score.",
    "method": "namedtuple creates a tuple class with the fields name and score. max with key=lambda s: s.score picks the student with the highest score; for ties max returns the first one found, that is, the one entered first. Accessing s.score is clearer than s[1]."
   },
   {
    "q": "Products are stored as named tuples Product(name, price). The shop has announced a discount of p percent. Using the _replace method, create a new tuple for each product with the price after the discount, and print it. The price after the discount is the integer part of price * (100 - p) / 100.\n\nInput:\nThe first line — an integer p (from 0 to 100).\nThe second line — an integer n (from 1 to 20).\nThen n lines of the form «name price», where the price is an integer from 1 to 100000.\n\nOutput:\nn lines: «name: old_price -> new_price».",
    "method": "A named tuple is immutable, so you can't simply assign the price. _replace(price=...) returns a new tuple in which only the price field is changed, while the original item stays the same — that's why we can print both prices. The integer part is given by floor division //."
   },
   {
    "q": "Create a named tuple from a description: the first line gives the field names, the second gives the values. Create the class Record with namedtuple, the object with _make, and print the fields using _asdict.\n\nInput:\nThe first line — field names separated by spaces (from 1 to 10 words, each a valid variable name that doesn't start with «_», without repeats).\nThe second line — the same number of values separated by spaces (words).\n\nOutput:\nThe first line — the number of fields (use the _fields attribute). Then, for each field in the original order — a line «field = value».",
    "method": "namedtuple accepts the field names as a list, so you can pass the result of split(). _make creates an object from a list of values, _fields is the tuple of field names, and _asdict() turns the object into a dictionary that we iterate with items() in field order."
   },
   {
    "q": "Store cities as named tuples City(name, population) and print them in descending order of population; for equal populations — by name in alphabetical order.\n\nInput:\nThe first line — an integer n (from 1 to 30).\nThen n lines of the form «name population», where the name is one word and the population is an integer from 1 to 20000000.\n\nOutput:\nn lines of the form «name population» in the required order.",
    "method": "The sort key is the tuple (-population, name): the minus reverses the order for numbers, and the name is compared alphabetically for ties. Thanks to the named fields, the key reads like text."
   },
   {
    "q": "Describe the server settings as a named tuple Config with the fields host, port and debug, where port defaults to 8080 and debug to «off» (use the defaults parameter). First create a configuration with only host, then apply the changes with _replace.\n\nInput:\nThe first line — the host name (one word).\nThe second line — an integer k (from 0 to 5).\nThen k lines of the form «field=value», where the field is port or debug; the value of port is an integer, the value of debug is «on» or «off».\n\nOutput:\nOne line — the final tuple in the form «host=..., port=..., debug=...».",
    "method": "defaults=[8080, \"off\"] sets the values for the last two fields, so Config(host) is already a complete configuration. The field name comes as a string, so we pass it to _replace by unpacking the dictionary **{field: value}. Each _replace returns a new tuple, which we store in the same variable."
   },
   {
    "q": "Compare two sets of «key=value» pairs in two ways: as ordinary dict dictionaries and as OrderedDict.\n\nInput:\nTwo lines, each with pairs of the form «key=value» separated by spaces (from 1 to 10 pairs; keys within a line don't repeat).\n\nOutput:\nTwo lines: «dict: Да» (yes) or «dict: Нет» (no) — whether the sets are equal as ordinary dictionaries; «OrderedDict: Да» or «OrderedDict: Нет» — whether they are equal as OrderedDict.",
    "method": "Ordinary dictionaries are compared only by their set of pairs, while two OrderedDict objects are equal only if the order of keys is the same. Both constructors accept a list of (key, value) pairs."
   },
   {
    "q": "A program's settings are collected from three sources: launch parameters (the highest priority), the user file and default values (the lowest). Combine them with ChainMap and answer the queries.\n\nInput:\nThree lines — the launch parameters, the user file and the default values; each line contains «key=value» pairs separated by spaces, or the word «-» if the source is empty.\nThe fourth line — the query keys separated by spaces (from 1 to 10).\n\nOutput:\nFor each query — a line «key: value», or «key: не задано» (not set) if the key isn't in any source.",
    "method": "ChainMap looks up a key in the dictionaries in the order of the arguments, so we pass the highest-priority source first. The get method with a default value works the same way as for an ordinary dictionary and doesn't raise KeyError."
   },
   {
    "q": "User settings are stored on top of the default settings: cfg = ChainMap(user, defaults). Execute the commands and print the results.\n\nInput:\nThe first line — the default settings: «key=value» pairs separated by spaces.\nThe second line — an integer n (from 1 to 20).\nThen n commands:\n«set key value» — write the value through cfg;\n«get key» — print the value from cfg, or «нет» (none) if the key doesn't exist;\n«reset key» — delete the key through cfg (if the key isn't in the user settings, print «ошибка» (error)).\n\nOutput:\nOne line for each get command and for each failed reset. At the end — a line «user: k1=v1 k2=v2 ...» with the user settings in the order they were added (or «user: -» if there are none).",
    "method": "Writing and deleting through a ChainMap always work only with the first dictionary — user. So set doesn't change defaults, and a reset of a key that isn't in user raises KeyError even if the key exists in defaults. After a reset the default value becomes visible again."
   },
   {
    "q": "Model nested scopes using ChainMap, new_child() and parents.\n\nInput:\nThe first line — an integer n (from 1 to 30).\nThen n commands:\n«let name number» — create or change a variable in the current (innermost) scope;\n«get name» — print the value of the variable (looked up from the inner scope to the outer one) or «undefined»;\n«enter» — enter a new nested scope;\n«exit» — leave the current scope (this command doesn't appear when we are in the outermost scope).\n\nOutput:\nFor each get command — one line with the result. At the end — a line «depth: d», where d is the number of scopes in the chain.",
    "method": "An empty ChainMap() contains one empty dictionary — the outermost scope. new_child() returns a chain with a new dictionary at the front, and parents returns the chain without the first dictionary, that is, leaving the scope. Writes go to the first dictionary (the current scope), while lookups go along the whole chain, like the LEGB rule in Python."
   },
   {
    "q": "Implement an LRU cache based on OrderedDict. The cache holds no more than c entries. The get command makes an entry the freshest. The put command adds or updates an entry and makes it the freshest; if there are now more than c entries, the least recently used one is removed.\n\nInput:\nThe first line — an integer c (from 1 to 10) — the cache capacity.\nThe second line — an integer n (from 1 to 50).\nThen n commands: «put key value» or «get key» (the key and the value are words).\n\nOutput:\nFor each get command — the value, or «-1» if the key isn't in the cache. At the end — a line «cache: k1 k2 ...» with the keys from the oldest to the freshest.",
    "method": "OrderedDict stores the keys from the oldest to the freshest. move_to_end(key) moves a used key to the end, and popitem(last=False) removes the first one — the least recently used. For a new key, assignment itself puts it at the end."
   }
  ],
  "quiz": [
   {
    "q": "What will the code print?\nfrom collections import namedtuple\nP = namedtuple(\"P\", \"x y\")\np = P(2, 5)\nprint(p.y, p[0])",
    "o": [
     "5 2",
     "2 5",
     "y x",
     "Error: a tuple has no attributes"
    ],
    "e": "The fields of a named tuple can be accessed both by name (p.y = 5) and by index (p[0] = 2)."
   },
   {
    "q": "What happens when p.x = 10 is executed if p is a named tuple?",
    "o": [
     "The value changes",
     "A new tuple is created",
     "An AttributeError, because a tuple is immutable",
     "A new field appears"
    ],
    "e": "namedtuple is a tuple, its fields can't be changed. For a \"modified copy\" use _replace()."
   },
   {
    "q": "What does p._replace(x=1) return?",
    "o": [
     "None, and p is changed",
     "A new tuple with x = 1; p doesn't change",
     "A list of fields",
     "A dictionary"
    ],
    "e": "_replace creates a new object of the same class with the fields replaced; the original object stays the same."
   },
   {
    "q": "What will the code print?\nfrom collections import namedtuple\nC = namedtuple(\"C\", [\"a\", \"b\", \"c\"], defaults=[0, 1])\nprint(C(5))",
    "o": [
     "C(a=5, b=0, c=1)",
     "C(a=0, b=1, c=5)",
     "C(a=5, b=None, c=None)",
     "TypeError"
    ],
    "e": "The default values belong to the last fields: b = 0, c = 1. The field a is required and gets 5."
   },
   {
    "q": "Which method turns a named tuple into an ordinary dictionary?",
    "o": [
     "_fields",
     "_make()",
     "dict.fromkeys()",
     "_asdict()"
    ],
    "e": "_asdict() returns a dictionary {field: value}. _fields is a tuple of names, _make() creates an object from an iterable."
   },
   {
    "q": "What will the code print?\nfrom collections import ChainMap\na = {\"k\": 1}\nb = {\"k\": 2, \"m\": 3}\ncm = ChainMap(a, b)\nprint(cm[\"k\"], cm[\"m\"])",
    "o": [
     "2 3",
     "1 3",
     "1 KeyError",
     "[1, 2] 3"
    ],
    "e": "The key is looked up in the dictionaries in order: 'k' is found in the first one (1), 'm' exists only in the second (3)."
   },
   {
    "q": "Where will the value be written by cm[\"z\"] = 5 if cm = ChainMap(a, b)?",
    "o": [
     "To dictionary b",
     "To both dictionaries",
     "To dictionary a — the first in the chain",
     "There will be an error: ChainMap is read-only"
    ],
    "e": "All changes through a ChainMap (assignment, deletion) affect only the first dictionary cm.maps[0]."
   },
   {
    "q": "What does the new_child() method of a ChainMap do?",
    "o": [
     "Removes the first dictionary",
     "Returns a new chain with an empty dictionary at the front",
     "Copies all the dictionaries into one",
     "Adds a dictionary to the end of the chain"
    ],
    "e": "new_child() adds a new dictionary at the front — like a new nested scope. The reverse operation is the parents property."
   },
   {
    "q": "What will the code print?\nfrom collections import OrderedDict\nod = OrderedDict.fromkeys(\"abc\")\nod.move_to_end(\"a\")\nprint(od.popitem(last=False)[0])",
    "o": [
     "a",
     "c",
     "b",
     "KeyError"
    ],
    "e": "After move_to_end(\"a\") the order of keys is: b, c, a. popitem(last=False) removes and returns the first pair — the one with the key 'b'."
   },
   {
    "q": "What will the code print?\nfrom collections import OrderedDict\nx = OrderedDict([(1, \"a\"), (2, \"b\")])\ny = OrderedDict([(2, \"b\"), (1, \"a\")])\nprint(x == y, dict(x) == dict(y))",
    "o": [
     "True True",
     "False False",
     "True False",
     "False True"
    ],
    "e": "Two OrderedDict objects are compared taking order into account, so x != y. Ordinary dictionaries are compared only by their set of pairs — they are equal."
   }
  ]
 }
});
