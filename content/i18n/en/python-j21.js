addTranslations("en", {
 "pyj-11-4": {
  "body": "## Set operations: operators and methods\nIn the lesson \"Set operations\" you learned about union, intersection, difference and symmetric difference. They are convenient to write with **operators**: `|` — union, `&` — intersection, `-` — difference, `^` — symmetric difference. Each of these operations has a \"twin\" — a **method** with a clear English name:\n\n- `a.union(b)` — the same as `a | b` (union);\n- `a.intersection(b)` — the same as `a & b` (intersection);\n- `a.difference(b)` — the same as `a - b` (difference);\n- `a.symmetric_difference(b)` — the same as `a ^ b` (symmetric difference).\n\nWhy do we need methods if there are short operators? Methods have three advantages:\n\n- **clear names** — `students.difference(submitted)` reads almost like the phrase \"students except those who submitted\", while the `-` sign tells a beginner nothing about sets;\n- **the argument doesn't have to be a set**: it can be a list, a tuple, a string, a `range` — any collection you can iterate over with a `for` loop. Operators, on the other hand, require **both** operands to be sets;\n- the methods `union()`, `intersection()` and `difference()` accept **several** arguments at once.\n\nAll four methods share the main thing: they **don't change** the original sets but return a **new** set. The result must be saved to a variable or printed right away.\n\n### How to print sets predictably\nLet's recall an important detail from previous lessons. A set doesn't keep the order of its elements. Small integers are usually printed in ascending order, but strings may come out in a different order every time the program runs. So when the result has to be shown to the user, we turn the set into a list with `list()`, sort it with the list method `sort()` and print it with `join()`:\n\n```python\nwords = {\"кот\", \"лиса\", \"барсук\"}\nresult = list(words)        # set -> list\nresult.sort()               # sort the list in place\nprint(\" \".join(result))     # барсук кот лиса\n```\n\nWe will use this three-line trick in all the examples with strings. `join()` won't work for numbers (it only joins strings), so after sorting, numbers are conveniently printed with a `for` loop and `print(x, end=\" \")`, or collected into a list of strings.\n\n## The `union()` method\n`a.union(b)` returns a **new** set that contains all the elements of both `a` and `b` — without duplicates. The original sets don't change.\n\n```python\na = {1, 2, 3}\nb = {3, 4, 5}\nu = a.union(b)\nprint(u)    # {1, 2, 3, 4, 5}\nprint(a)    # {1, 2, 3} — unchanged\nprint(b)    # {3, 4, 5} — unchanged\n```\n\nThe element `3` is in both sets, but there is only one of it in the result: a set always stores only unique values.\n\n### Several arguments\nYou can pass several collections to `union()` at once, separated by commas — you get the union of all of them:\n\n```python\nanna = {\"python\", \"sql\"}\nboris = {\"javascript\", \"python\"}\nvera = {\"go\", \"sql\"}\nteam = anna.union(boris, vera)\nresult = list(team)\nresult.sort()\nprint(result)   # ['go', 'javascript', 'python', 'sql']\n```\n\nThese are all the languages known by at least one person on the team.\n\n### The argument can be any collection\nThe main difference between the method and the `|` operator: the argument can be a list, a tuple, a string or a `range`. The method turns it into a collection of unique elements by itself:\n\n```python\na = {1, 2}\nprint(a.union([2, 3]))            # {1, 2, 3} — a list argument\nprint(a.union((4,), range(5, 7))) # {1, 2, 4, 5, 6} — a tuple and a range\n```\n\nThis doesn't work with the operator:\n\n```python\na = {1, 2}\n# print(a | [2, 3])   # TypeError: unsupported operand type(s) for |: 'set' and 'list'\nprint(a | set([2, 3]))  # {1, 2, 3} — first turn the list into a set\n```\n\nIt is especially handy to pass the result of `split()` directly: there is no need to call `set()` separately.\n\n```python\ntags = {\"python\"}\nline = \"sql python git\"\ntags = tags.union(line.split())\nprint(len(tags))    # 3 — python, sql, git\n```\n\n### union() and update()\nIn the lesson on set methods you studied `update()`. It does almost the same thing as `union()`, but there is an important difference:\n\n- `a.union(b)` **returns a new** set, and `a` doesn't change;\n- `a.update(b)` **changes** the set `a` itself and returns `None`.\n\n```python\na = {1, 2}\nr = a.union({3})\nprint(r, a)    # {1, 2, 3} {1, 2}\n\nr = a.update({3})\nprint(r, a)    # None {1, 2, 3}\n```\n\nA common mistake is to write `a = a.update(b)`: after that `a` holds `None`, and the set \"disappears\". With `union()` it's the opposite: if you just write `a.union(b)` without assignment, the result isn't saved anywhere.\n\n```python\na = {1, 2}\na.union({3})      # the result is thrown away!\nprint(a)          # {1, 2}\na = a.union({3})  # correct — save the result\nprint(a)          # {1, 2, 3}\n```\n\n## The `intersection()` method\n`a.intersection(b)` returns a new set of the elements that are in **both** `a` **and** `b` — only what they have in common.\n\n```python\na = {1, 2, 3, 4}\nb = {3, 4, 5}\nprint(a.intersection(b))     # {3, 4}\nprint(a.intersection({7}))   # set() — no common elements\n```\n\nNote: an empty set is printed as `set()`, not as `{}` — because `{}` means something completely different (we'll meet it in the lesson on dictionaries).\n\n### Several arguments\nIf you pass several collections, only the elements common to **all** of them remain:\n\n```python\nmon = {\"Анна\", \"Борис\", \"Вера\"}\ntue = {\"Борис\", \"Вера\", \"Глеб\"}\nwed = {\"Вера\", \"Борис\", \"Дина\"}\nevery_day = mon.intersection(tue, wed)\nresult = list(every_day)\nresult.sort()\nprint(result)   # ['Борис', 'Вера']\n```\n\nIntersection answers questions like \"what do they have in common?\": the mutual friends of two people, the products available in both warehouses, the students who attended all the classes.\n\n### Intersection with a string and a list\nLike `union()`, the method accepts any collection. For example, you can find the common letters of two words by passing a string straight as the argument:\n\n```python\nletters = set(\"программа\")\ncommon = letters.intersection(\"график\")\nresult = list(common)\nresult.sort()\nprint(\"\".join(result))   # агр\n```\n\nHere `set(\"программа\")` is the set of distinct letters of the word, and the method iterates over the string `\"график\"` character by character.\n\n### Intersection and the \"anything in common?\" check\nAn empty set counts as false in a condition, and a non-empty one as true. That makes it easy to check whether two collections have anything at all in common:\n\n```python\nneed = {\"паспорт\", \"фото\"}\nhave = [\"фото\", \"справка\"]\nif need.intersection(have):\n    print(\"Что-то из нужного уже есть\")   # this is printed\nelse:\n    print(\"Ничего нет\")\n```\n\n## The `difference()` method\n`a.difference(b)` returns the elements of `a` that are **not** in `b`. Here, unlike union and intersection, **order matters**: `a.difference(b)` and `b.difference(a)` are different sets.\n\n```python\na = {1, 2, 3, 4}\nb = {3, 4, 5}\nprint(a.difference(b))   # {1, 2}\nprint(b.difference(a))   # {5}\n```\n\nTypical tasks: \"which students haven't submitted their work\" (all students minus those who submitted), \"which products have run out\" (what there was minus what is left), \"which files are new\" (now minus before).\n\n```python\nstudents = {\"Анна\", \"Борис\", \"Вера\", \"Глеб\"}\nsubmitted = [\"Вера\", \"Анна\", \"Вера\"]      # a list, with a duplicate\nnot_done = students.difference(submitted)\nresult = list(not_done)\nresult.sort()\nprint(result)   # ['Борис', 'Глеб']\n```\n\nNote: `submitted` is an ordinary list with a duplicate, and the method handles it without trouble. If the argument has elements that aren't in `a` (say, a student from another class), that's fine — there will be no error, there is simply nothing to subtract.\n\n### Several arguments\n`a.difference(b, c)` — the elements of `a` that are in **neither** `b` **nor** `c`. For example, the free seats in a hall when seats were booked through two ticket offices:\n\n```python\nplaces = set(range(1, 11))      # seats 1 to 10\nkassa1 = [2, 5, 7]\nkassa2 = [5, 9]\nfree = places.difference(kassa1, kassa2)\nprint(free)        # {1, 3, 4, 6, 8, 10}\nprint(len(free))   # 6\n```\n\n### difference() and remove/discard\nThe `discard()` method removes **one** element from a set. You can think of `difference()` as \"discard for a whole collection\", except that it doesn't change the original set but returns a new one:\n\n```python\nmenu = {\"суп\", \"каша\", \"салат\", \"компот\"}\nstop_list = [\"каша\", \"компот\", \"пирог\"]\ntoday = menu.difference(stop_list)\nresult = list(today)\nresult.sort()\nprint(result)   # ['салат', 'суп']\nprint(len(menu))   # 4 — the menu hasn't changed\n```\n\n## The `symmetric_difference()` method\n`a.symmetric_difference(b)` returns the elements that are in **exactly one** of the sets — in `a` or in `b`, but not in both. You could say it's the union without the intersection.\n\n```python\na = {1, 2, 3, 4}\nb = {3, 4, 5}\nprint(a.symmetric_difference(b))   # {1, 2, 5}\nprint(b.symmetric_difference(a))   # {1, 2, 5} — order doesn't matter\n```\n\nLet's check the definition on the same example:\n\n```python\na = {1, 2, 3, 4}\nb = {3, 4, 5}\nboth = a.union(b)              # {1, 2, 3, 4, 5}\ncommon = a.intersection(b)     # {3, 4}\nprint(both.difference(common)) # {1, 2, 5}\nprint(both.difference(common) == a.symmetric_difference(b))   # True\n```\n\nThe symmetric difference can also be obtained as the union of two differences: `a.difference(b).union(b.difference(a))`. Methods that return a set can be chained — each next method is applied to the result of the previous one.\n\nUnlike the other three methods, `symmetric_difference()` takes **exactly one** argument. It's handy for finding the differences between two collections: what was in the old version and disappeared, plus what appeared in the new one.\n\n```python\nold = {\"a.txt\", \"b.txt\", \"c.txt\"}\nnew = [\"b.txt\", \"c.txt\", \"d.txt\"]\nchanged = old.symmetric_difference(new)\nresult = list(changed)\nresult.sort()\nprint(result)   # ['a.txt', 'd.txt']\n```\n\n### All four operations in one picture\nLet `a = {1, 2, 3, 4}`, `b = {3, 4, 5}`:\n\n- `a.union(b)` — `{1, 2, 3, 4, 5}` — everything that is anywhere;\n- `a.intersection(b)` — `{3, 4}` — only what's common;\n- `a.difference(b)` — `{1, 2}` — what is only in `a`;\n- `b.difference(a)` — `{5}` — what is only in `b`;\n- `a.symmetric_difference(b)` — `{1, 2, 5}` — everything except what's common.\n\nIt's useful to remember the relation between the sizes: `len(a.union(b))` equals `len(a) + len(b) - len(a.intersection(b))` — otherwise the common elements would be counted twice.\n\n> Union, intersection and symmetric difference don't depend on the order of the sets, but difference does: a.difference(b) and b.difference(a) give different results.\n\n### Methods with _update — briefly\nIntersection, difference and symmetric difference have variants that **change the set in place** and return `None`, like `update()`: `intersection_update()`, `difference_update()`, `symmetric_difference_update()`.\n\n```python\na = {1, 2, 3, 4}\na.intersection_update({2, 4, 6})\nprint(a)   # {2, 4}\na.difference_update([4])\nprint(a)   # {2}\n```\n\nUse them when you no longer need the original set. If you'll still need the original data, choose the methods without `_update`, which return a new set.\n\n## The immutable set `frozenset`\nAn ordinary `set` is mutable: you can add elements to it and remove elements from it. But Python also has an **immutable set** — the `frozenset` type. It is the same collection of unique elements without order, only \"frozen\": once created, it can't be changed.\n\n### Creating a frozenset\nThere are no special brackets for a `frozenset` — it is created with the `frozenset()` function by passing it any collection:\n\n```python\nf = frozenset([3, 1, 3, 2])\nprint(f)          # frozenset({1, 2, 3})\nprint(type(f))    # <class 'frozenset'>\nprint(len(f))     # 3 — the duplicate 3 is removed\n\nletters = frozenset(\"мама\")\nprint(len(letters))   # 2 — the letters м and а\n\nempty = frozenset()\nprint(empty)      # frozenset()\n```\n\n### What you can and can't do\nEverything that **doesn't change** the set works with a `frozenset`: `len()`, the `in` check, `for` iteration, comparisons and all four methods of this lesson (after all, they return a new set):\n\n```python\nvowels = frozenset(\"аеиоуыэюя\")\nprint(\"о\" in vowels)          # True\nprint(\"к\" in vowels)          # False\nword = set(\"молоко\")\nprint(len(word.intersection(vowels)))   # 1 — only \"о\"\n```\n\nBut a `frozenset` has no methods that change the set at all: `add()`, `remove()`, `discard()`, `pop()`, `clear()`, `update()` will raise an error.\n\n```python\nf = frozenset([1, 2])\n# f.add(3)   # AttributeError: 'frozenset' object has no attribute 'add'\n```\n\nThat's the whole point of \"freezing\": if a collection of values must not change (vowels, days of the week, allowed commands), a `frozenset` protects it from accidental changes — just as a tuple protects data compared with a list.\n\n### The type of the result\n`frozenset` methods return a `frozenset`, `set` methods return a `set`. The type of the result is determined by **which** set the method is called on:\n\n```python\ns = {1, 2}\nf = frozenset([2, 3])\nprint(s.union(f))   # {1, 2, 3} — set\nprint(f.union(s))   # frozenset({1, 2, 3})\n```\n\nComparing a `set` and a `frozenset` with the same elements gives `True`: the elements matter, not the type.\n\n```python\nprint({1, 2} == frozenset([2, 1]))   # True\n```\n\nConverting one into the other is easy: `set(f)` gives a mutable copy, `frozenset(s)` a frozen one.\n\n### Why it's needed: a frozenset inside a set\nThe elements of a set must be immutable (hashable): numbers, strings and tuples are allowed, but an ordinary set is not.\n\n```python\n# bad = {{1, 2}, {3}}   # TypeError: unhashable type: 'set'\ngood = {frozenset([1, 2]), frozenset([3])}\nprint(len(good))   # 2\n```\n\nThanks to this, `frozenset` lets you store **sets of sets**. For example, suppose you need to count distinct pairs of friends, where the pair \"Анна Борис\" is the same as \"Борис Анна\". A tuple won't do here, because `(\"Анна\", \"Борис\")` and `(\"Борис\", \"Анна\")` are different tuples. But a `frozenset` doesn't depend on order:\n\n```python\npairs = set()\npairs.add(frozenset([\"Анна\", \"Борис\"]))\npairs.add(frozenset([\"Борис\", \"Анна\"]))   # the same pair\npairs.add(frozenset([\"Анна\", \"Вера\"]))\nprint(len(pairs))   # 2\n```\n\nLater you'll learn that a `frozenset` (like a string, a number or a tuple) can also be used as a dictionary key.\n\n## Common mistakes\n- Calling a method without saving the result: `a.union(b)` on its own doesn't change `a`. You need `a = a.union(b)` or `update()`.\n- Writing `a = a.update(b)` — `update()` returns `None`.\n- Mixing up the order in a difference: `a.difference(b)` means \"remove b from a\", not the other way round.\n- Passing several arguments to `symmetric_difference()` — it takes exactly one.\n- Expecting the `|` operator to accept a list: `{1} | [2]` is an error, while `{1}.union([2])` works.\n- Printing a set of strings directly in tasks — the order is random; sort before printing.\n- Trying to add an element to a `frozenset` — it has no methods that change it.\n\n## Summary\n- `union()` — union, `intersection()` — intersection, `difference()` — difference, `symmetric_difference()` — symmetric difference.\n- All four methods return a new set and don't change the original ones.\n- The argument can be any collection: a list, a tuple, a string, a `range`, the result of `split()`.\n- `union()`, `intersection()`, `difference()` accept several arguments; `symmetric_difference()` takes one.\n- `frozenset` is an immutable set; it is created with the `frozenset()` function, supports all operations except those that modify it, and can be an element of another set.",
  "tasks": [
   {
    "q": "Two friends listed the cities they have visited. Print all the cities visited by at least one of the friends — each city once, in alphabetical order. Use the union() method.\n\nInput:\nThe first line contains the cities of the first friend separated by spaces (1 to 20 words, no spaces inside the names).\nThe second line contains the cities of the second friend in the same format.\n\nOutput:\nOne line — all the distinct cities separated by spaces, sorted alphabetically.",
    "method": "We turn the first line into a set, and the second one can be passed to union() directly as a list — the method accepts any collection. The result is a set whose order is random, so we turn it into a list with list(), sort it with sort() and join it with join()."
   },
   {
    "q": "You are given two collections of integers. Print how many distinct numbers occur in both collections. Use the intersection() method.\n\nInput:\nThe first line contains 1 to 30 integers separated by spaces (from -100 to 100).\nThe second line contains 1 to 30 integers separated by spaces (from -100 to 100).\n\nOutput:\nOne integer — the number of distinct common numbers.",
    "method": "It's best to store the numbers as int rather than as strings, otherwise \"05\" and \"5\" would be different. We build two sets of numbers, find their intersection and print its size with len(). The set removes duplicates within one collection by itself."
   },
   {
    "q": "A teacher has the list of all the students in the class and the list of those who handed in their homework. Print the names of the students who didn't hand it in, in alphabetical order. If everyone handed it in, print «Все сдали» (everyone handed it in). Use the difference() method.\n\nInput:\nThe first line contains the names of all the students separated by spaces (1 to 25 distinct names).\nThe second line contains the names of those who handed it in, separated by spaces (1 to 25 names; names may repeat — someone handed it in twice).\n\nOutput:\nOne line — the names of those who didn't hand it in, separated by spaces in alphabetical order, or «Все сдали».",
    "method": "The difference \"all minus those who handed it in\" leaves those who are not in the second list. The argument of difference() can be a list with duplicates — that's no problem. An empty list is false in a condition, so if rest: checks whether anyone is left."
   },
   {
    "q": "You are given two lists of tags — for the old and the new version of an article. Print the tags that are in only one of the versions (removed and added ones) in alphabetical order. If there are none, print «Без изменений» (no changes). Use the symmetric_difference() method.\n\nInput:\nThe first line contains the tags of the old version separated by spaces (1 to 20 words).\nThe second line contains the tags of the new version separated by spaces (1 to 20 words).\n\nOutput:\nOne line — the tags separated by spaces in alphabetical order, or «Без изменений».",
    "method": "The symmetric difference consists of the elements that are in exactly one collection. Common tags don't get into it. If the result is empty, the collections are the same (up to order and duplicates)."
   },
   {
    "q": "Club attendance was recorded for three days in a row. Print the names of those who came on all three days, in alphabetical order, and if there are none — «Нет» (none). Call intersection() once, passing it two arguments at once.\n\nInput:\nThree lines — the names of each day's visitors separated by spaces (1 to 20 names per line).\n\nOutput:\nOne line — the names separated by spaces in alphabetical order, or «Нет».",
    "method": "The intersection() method with several arguments keeps only the elements common to all the collections. The second and third days don't have to be turned into sets — lists will do."
   },
   {
    "q": "A user adds tags to photos. For each of n photos you are given a line of tags. Collect all the distinct tags using the union() method (save the result to a variable every time). Print the number of distinct tags, and then the tags themselves in alphabetical order.\n\nInput:\nThe first line contains an integer n (from 1 to 10).\nThen n lines follow — the tags of each photo separated by spaces (1 to 10 words).\n\nOutput:\nTwo lines: the number of distinct tags; the tags separated by spaces in alphabetical order.",
    "method": "We start with an empty set set() and at each step unite it with the list of tags from split(). The assignment tags = tags.union(...) is important: union() doesn't change the set but returns a new one. tags.update(...) without assignment would give the same result."
   },
   {
    "q": "You are given two words. Print the letters that are in the first word but not in the second — each once, in alphabetical order, without spaces. If there are no such letters, print «-».\n\nInput:\nTwo lines — one word on each (1 to 30 lowercase Latin letters).\n\nOutput:\nOne line — the letters in a row without spaces in alphabetical order, or «-».",
    "method": "set(word) gives the set of distinct letters. The second word can be passed to difference() directly as a string — the method will iterate over it character by character. We sort the remaining letters and join them with \"\".join() without a separator."
   },
   {
    "q": "Kids are splitting into teams. For each of n teams you are given its members, and the same team may be written down several times with the names in a different order (and even with repeated names). Count how many distinct teams are written down. Use a set whose elements are frozensets.\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nThen n lines follow — the names of the team members separated by spaces (1 to 6 names).\n\nOutput:\nOne integer — the number of distinct team line-ups.",
    "method": "A team's line-up doesn't depend on the order of the names, so a tuple won't do, and an ordinary set can't be put into another set. A frozenset is an immutable set: it can be added to a set, and identical collections of names give equal frozensets, which are counted once."
   },
   {
    "q": "Compare two collections of integers and print three lines: the numbers that are only in the first collection; the numbers that are only in the second; the common numbers. On each line the numbers are printed in ascending order separated by spaces, each once; if there are no numbers, print «-».\n\nInput:\nTwo lines — each with 1 to 30 integers separated by spaces (from -1000 to 1000).\n\nOutput:\nThree lines in the given order: only in the first, only in the second, common.",
    "method": "We get the three results with difference() (in both directions) and intersection(), and process them the same way in a loop over a list of three sets. We sort the numbers as numbers (otherwise 10 would come before 9), and for join() we convert each one to a string with str()."
   },
   {
    "q": "Each employee has a set of skills. For each employee print the skills that nobody else has (unique skills) in alphabetical order. Then print the skills that all the employees have, or «-» if there are none.\n\nInput:\nThe first line contains an integer n (from 2 to 10).\nThen n lines follow: the employee's name, then their skills separated by spaces (1 to 10 words). The names are distinct.\n\nOutput:\nn lines in input order in the format «Name: skills separated by spaces», and if there are no unique skills — «Name: -».\nThen one line «Общие: skills separated by spaces» (Общие = common) in alphabetical order, or «Общие: -».",
    "method": "We store the names and the skill sets in two parallel lists. For employee i we unite the skills of all the others (j != i) with union(), and then subtract this union from their skills with difference(). The common skills are the successive intersection of all the sets, starting with the first one."
   }
  ],
  "quiz": [
   {
    "q": "What will this code print:\na = {1, 2, 3}\nb = {3, 4}\nprint(a.union(b))",
    "o": [
     "{3}",
     "{1, 2, 3, 4}",
     "{1, 2, 4}",
     "{1, 2, 3, 3, 4}"
    ],
    "e": "union() is the union: all the elements of both sets, each once."
   },
   {
    "q": "What is {1, 2, 3, 4}.intersection({2, 4, 6})?",
    "o": [
     "{2, 4}",
     "{1, 3}",
     "{1, 2, 3, 4, 6}",
     "{6}"
    ],
    "e": "The intersection contains only the elements that are in both sets: 2 and 4."
   },
   {
    "q": "What will this code print:\na = {1, 2, 3}\nb = {2, 3, 4}\nprint(b.difference(a))",
    "o": [
     "{1}",
     "{1, 4}",
     "{4}",
     "{2, 3}"
    ],
    "e": "b.difference(a) is the elements of b that are not in a. That's only 4. Order matters in a difference."
   },
   {
    "q": "What does {1, 2, 3}.symmetric_difference({3, 4}) return?",
    "o": [
     "{3}",
     "{1, 2}",
     "{1, 2, 3, 4}",
     "{1, 2, 4}"
    ],
    "e": "The symmetric difference is the elements that are in exactly one of the sets: everything except the common element 3."
   },
   {
    "q": "What will this code print:\na = {1, 2}\na.union({3})\nprint(a)",
    "o": [
     "{1, 2}",
     "{1, 2, 3}",
     "None",
     "An error"
    ],
    "e": "union() doesn't change the set but returns a new one. The result wasn't saved, so a remained {1, 2}."
   },
   {
    "q": "Which expression causes an error?",
    "o": [
     "{1, 2}.union([3])",
     "{1, 2} | [3]",
     "{1, 2}.difference((2,))",
     "{1, 2}.intersection(\"12\")"
    ],
    "e": "The | operator requires both operands to be sets. Methods accept any collection: a list, a tuple, a string."
   },
   {
    "q": "Which method takes exactly one argument?",
    "o": [
     "union()",
     "intersection()",
     "symmetric_difference()",
     "difference()"
    ],
    "e": "union(), intersection() and difference() accept several collections, while symmetric_difference() takes only one."
   },
   {
    "q": "What will print(frozenset([2, 1, 2])) print?",
    "o": [
     "{1, 2}",
     "frozenset({1, 2})",
     "frozenset([2, 1, 2])",
     "[1, 2]"
    ],
    "e": "A frozenset removes duplicates like an ordinary set, and when printed it shows its name: frozenset({1, 2})."
   },
   {
    "q": "What happens when this runs:\nf = frozenset([1, 2])\nf.add(3)",
    "o": [
     "f becomes frozenset({1, 2, 3})",
     "Nothing changes, there is no error",
     "A new set is returned",
     "An AttributeError"
    ],
    "e": "A frozenset is an immutable set; it has no add(), remove(), update() or other modifying methods at all."
   },
   {
    "q": "Why can a frozenset be put inside an ordinary set, but a set can't?",
    "o": [
     "A frozenset is immutable, and set elements must be immutable",
     "A frozenset is always smaller in size",
     "A set can't be put into any collection",
     "A frozenset stores elements in order"
    ],
    "e": "Set elements (like dictionary keys) must be immutable (hashable). A frozenset is immutable, a set is mutable."
   }
  ]
 },
 "pyj-12-1": {
  "body": "## What a `dict` dictionary is\nLists, tuples and sets just store a collection of values. But very often data is organized differently: \"name → phone number\", \"word → translation\", \"product → price\", \"login → password\", \"student → grade\". Each value has a label by which it's convenient to look it up. For data like this Python has the **dictionary** — the `dict` type.\n\nA dictionary is a **mutable collection of \"key: value\" pairs**. By a key you can immediately get the value associated with it — just as in a paper dictionary you find a word's translation by the word, and in a phone book you find a number by the name.\n\nCompare two ways of storing phone numbers. With lists you would need two \"parallel\" lists and a search for the position:\n\n```python\nnames = [\"Анна\", \"Борис\", \"Вера\"]\nphones = [\"111-22\", \"333-44\", \"555-66\"]\ni = names.index(\"Борис\")\nprint(phones[i])     # 333-44\n```\n\nWith a dictionary everything is simpler and clearer:\n\n```python\nphones = {\"Анна\": \"111-22\", \"Борис\": \"333-44\", \"Вера\": \"555-66\"}\nprint(phones[\"Борис\"])   # 333-44\n```\n\nThe main properties of a dictionary:\n\n- each element is a **pair**: a key and a value;\n- keys are **unique**: one key corresponds to exactly one value;\n- keys must be **immutable** (hashable) — like the elements of a set;\n- values can be **anything**: numbers, strings, lists, even other dictionaries;\n- a dictionary is **mutable**: values can be changed, pairs can be added and removed;\n- a dictionary **remembers the insertion order** of its pairs: keys are printed in the order in which they appeared;\n- a dictionary has **no indexes**: you access elements not by number but by key.\n\nInside, a dictionary is organized much like a set (essentially, it's a set of keys, each with a value \"attached\" to it). That's why lookup by key is very fast even in a dictionary of a million pairs: Python doesn't go through all the elements but goes straight to the right place by the key.\n\n## Creating dictionaries\n### Curly braces with colons\nThe most common way is to list `key: value` pairs separated by commas inside curly braces:\n\n```python\nprices = {\"хлеб\": 45, \"молоко\": 89, \"сыр\": 320}\nprint(prices)        # {'хлеб': 45, 'молоко': 89, 'сыр': 320}\nprint(type(prices))  # <class 'dict'>\nprint(len(prices))   # 3\n```\n\nThe `len()` function returns the number of **pairs**, not the total number of keys and values. A long dictionary is conveniently written over several lines — Python allows line breaks inside brackets, and a comma after the last pair is allowed:\n\n```python\nuser = {\n    \"login\": \"anna\",\n    \"age\": 25,\n    \"is_admin\": False,\n    \"langs\": [\"python\", \"sql\"],\n}\nprint(user[\"langs\"])  # ['python', 'sql']\n```\n\nCurly braces are also used for sets. The difference is the colon: `{1, 2}` is a set, `{1: 2}` is a dictionary with one pair.\n\n### An empty dictionary\nAn empty dictionary is created in two equivalent ways:\n\n```python\na = {}\nb = dict()\nprint(a, b)       # {} {}\nprint(type(a))    # <class 'dict'>\nprint(len(a))     # 0\n```\n\nRemember the trap from the lessons on sets: `{}` is an **empty dictionary**, not an empty set. An empty set can only be created with `set()`. Like other collections, an empty dictionary counts as false in a condition, and a non-empty one as true:\n\n```python\ncart = {}\nif not cart:\n    print(\"Корзина пуста\")   # Корзина пуста\n```\n\n### The dict() function with keyword arguments\nIf the keys are strings that follow the rules for variable names, you can call `dict()` with keyword arguments (like `sep=` and `end=` of `print()`). The keys are then written without quotes:\n\n```python\npoint = dict(x=10, y=-3)\nprint(point)  # {'x': 10, 'y': -3}\n```\n\nThe limitation: this way you can't create a key with a space, a numeric key, or a key that coincides with a keyword (`class`, `for`).\n\n### dict() from a list of pairs\n`dict()` accepts a list (or a tuple) of pairs — tuples of two elements. The first element of a pair becomes the key, the second the value:\n\n```python\npairs = [(\"ru\", \"Россия\"), (\"fr\", \"Франция\"), (\"jp\", \"Япония\")]\ncountries = dict(pairs)\nprint(countries)        # {'ru': 'Россия', 'fr': 'Франция', 'jp': 'Япония'}\nprint(countries[\"jp\"])  # Япония\n```\n\nEach pair must contain exactly two elements, otherwise you get a `ValueError`.\n\n### Filling step by step from input\nIn tasks, a dictionary is most often created empty first and then filled in a loop with `d[key] = value` (more details in the section \"Adding elements\"):\n\n```python\n# input:\n# 3\n# anna 5\n# boris 4\n# vera 5\nn = int(input())\ngrades = {}\nfor i in range(n):\n    name, mark = input().split()   # unpacking a list of two words\n    grades[name] = int(mark)\nprint(grades)  # {'anna': 5, 'boris': 4, 'vera': 5}\n```\n\nThe line `name, mark = input().split()` is familiar unpacking: `split()` returns a list of two words, and they go into two variables.\n\n## Keys and values\nEach element of a dictionary consists of two parts. The **key** is what you search by, the **value** is what you find. In `{\"кот\": \"cat\"}` the key is the string `\"кот\"` and the value is the string `\"cat\"`.\n\n### What values can be\nValues can be anything and can repeat any number of times:\n\n```python\ninfo = {\"name\": \"Вера\", \"age\": 30, \"marks\": [5, 4, 5], \"online\": True}\nprint(info[\"marks\"])   # [5, 4, 5]\nsame = {\"anna\": 5, \"vera\": 5}   # two equal values — that's fine\nprint(same)            # {'anna': 5, 'vera': 5}\n```\n\n### What keys can be\nA key must be an **immutable** object: a number, a string, a `bool`, `None`, a tuple (of immutable elements), a `frozenset`. Mutable objects — lists, sets, dictionaries — can't be keys:\n\n```python\nd = {}\nd[(55, 37)] = \"Москва\"       # a tuple — allowed\nd[frozenset([1, 2])] = \"пара\" # a frozenset — allowed\nprint(d[(55, 37)])           # Москва\n# d[[55, 37]] = \"Москва\"     # TypeError: unhashable type: 'list'\n```\n\nWhy is that? A dictionary finds the place for a pair by its key. If a key could be changed after it was added, the dictionary would look for the value in the wrong place, and the pair would get \"lost\". So Python forbids mutable keys from the start — exactly as it forbids mutable set elements.\n\nIf a key has to consist of several parts (the coordinates of a cell, a \"city, street\" pair), use a **tuple**:\n\n```python\nboard = {}\nboard[(0, 0)] = \"X\"\nboard[(1, 2)] = \"O\"\nprint(board)          # {(0, 0): 'X', (1, 2): 'O'}\nprint(board[(1, 2)])  # O\n```\n\nThe keys of one dictionary can be of different types, but in practice all the keys are usually of the same type — it makes the code clearer.\n\n### Keys are unique\nA dictionary can't have two identical keys. If a key is repeated when the dictionary is created, the **last** value remains:\n\n```python\nd = {\"a\": 1, \"b\": 2, \"a\": 3}\nprint(d)       # {'a': 3, 'b': 2}\nprint(len(d))  # 2\n```\n\nThe key `\"a\"` stayed in its first position, but its value is the last one — `3`. Unique keys make a dictionary the perfect tool for counting: each distinct word corresponds to exactly one counter entry.\n\n### A key is looked up by exact match\n`\"москва\"` and `\"Москва\"` are different keys. So are `5` and `\"5\"`. A common mistake is to read a number from input as a string and look it up in a dictionary with numeric keys:\n\n```python\nrooms = {101: \"Анна\", 102: \"Борис\"}\nnum = \"101\"                 # a string, as from input()\nprint(num in rooms)         # False — there is no string key \"101\"\nprint(int(num) in rooms)    # True\n```\n\n## Getting values\nA value is read by its key in square brackets — similar to a list index, only instead of a number you write the **key**:\n\n```python\ncapitals = {\"Россия\": \"Москва\", \"Франция\": \"Париж\", \"Япония\": \"Токио\"}\nprint(capitals[\"Франция\"])   # Париж\ncity = capitals[\"Япония\"]\nprint(city.upper())          # ТОКИО\n```\n\nThe key can come from a variable — that's the most common case:\n\n```python\ncountry = input()            # for example, Россия\nprint(capitals[country])     # Москва\n```\n\n### The KeyError error\nIf there is no such key in the dictionary, the program stops with a `KeyError`:\n\n```python\n# print(capitals[\"Италия\"])   # KeyError: 'Италия'\n```\n\nSo a key you aren't sure about has to be checked before reading (more on this in the section \"Checking whether keys exist\").\n\n### A dictionary has no indexes\n`d[0]` doesn't mean \"the first element\" — it looks for the **key** `0`:\n\n```python\nd = {\"a\": 1, \"b\": 2}\n# print(d[0])   # KeyError: 0\nnums = {0: \"ноль\", 1: \"один\"}\nprint(nums[0])  # ноль — here 0 really is a key\n```\n\nSlices don't work with dictionaries either.\n\n### Chains of brackets\nIf a value is a list or another dictionary, you can immediately apply another pair of brackets to it:\n\n```python\nstudent = {\"name\": \"Глеб\", \"marks\": [5, 3, 4]}\nprint(student[\"marks\"][0])        # 5\nprint(len(student[\"marks\"]))      # 3\n```\n\n## Adding elements\nTo add a new pair, just assign a value to a new key: `d[key] = value`. No special method is needed:\n\n```python\nstock = {\"яблоки\": 10}\nstock[\"груши\"] = 4\nstock[\"сливы\"] = 12\nprint(stock)   # {'яблоки': 10, 'груши': 4, 'сливы': 12}\n```\n\nNew pairs are added **to the end** — a dictionary remembers the insertion order. A dictionary is filled in a loop the same way:\n\n```python\nsquares = {}\nfor n in range(1, 6):\n    squares[n] = n * n\nprint(squares)  # {1: 1, 2: 4, 3: 9, 4: 16, 5: 25}\n```\n\n## Changing elements\nThe same `d[key] = value` for an **existing** key replaces the old value. No new pair appears:\n\n```python\nphone = {\"anna\": \"111\", \"boris\": \"222\"}\nphone[\"anna\"] = \"999\"\nprint(phone)       # {'anna': '999', 'boris': '222'}\nprint(len(phone))  # 2\n```\n\nSo one statement both adds and changes: if the key didn't exist, the pair is added; if it did, the value is replaced.\n\n### Changing relative to the old value\nA value can be increased or decreased with augmented assignment operators:\n\n```python\nstock = {\"яблоки\": 10, \"груши\": 4}\nstock[\"груши\"] += 6\nstock[\"яблоки\"] -= 3\nprint(stock)   # {'яблоки': 7, 'груши': 10}\n```\n\nBut the `+=` operator first **reads** the old value. For a missing key, `d[\"x\"] += 1` raises a `KeyError`. So counting uses a check: if the key already exists, increase it; if not, create it with the value 1:\n\n```python\ncounts = {}\nfor word in \"кот пёс кот ёж кот\".split():\n    if word in counts:\n        counts[word] += 1\n    else:\n        counts[word] = 1\nprint(counts)  # {'кот': 3, 'пёс': 1, 'ёж': 1}\n```\n\nThis is one of the most useful patterns for working with a dictionary — frequency counting.\n\n### Changing a mutable value\nIf a value is a list, it can be changed in place with its own methods:\n\n```python\ngroups = {\"A\": [\"anna\"], \"B\": []}\ngroups[\"B\"].append(\"boris\")\ngroups[\"A\"].append(\"vera\")\nprint(groups)  # {'A': ['anna', 'vera'], 'B': ['boris']}\n```\n\n### A key can't be changed\nThe key itself can't be changed. The only way to \"rename\" a key is to store the value under a new key and delete the old pair:\n\n```python\nacc = {\"old\": 100, \"b\": 5}\nacc[\"new\"] = acc[\"old\"]\ndel acc[\"old\"]\nprint(acc)  # {'b': 5, 'new': 100}\n```\n\nThe new key ended up at the end — after all, it's a new pair.\n\n## Deleting elements\nA pair is deleted with the `del` statement — the same one that deletes list elements, only instead of an index you write the key:\n\n```python\nprices = {\"хлеб\": 45, \"молоко\": 89, \"сыр\": 320}\ndel prices[\"молоко\"]\nprint(prices)       # {'хлеб': 45, 'сыр': 320}\nprint(len(prices))  # 2\n```\n\nThe whole pair is deleted — both the key and the value. If the key doesn't exist, `del` raises a `KeyError`, so a doubtful key is checked first:\n\n```python\nkey = \"кефир\"\nif key in prices:\n    del prices[key]\nelse:\n    print(\"Такого товара нет\")   # Такого товара нет\n```\n\nThere are also methods for deleting (for example, deleting and returning the value); we'll cover them in a separate lesson on dictionary methods. For now `del` is enough.\n\n> You must not delete pairs from a dictionary while iterating over that same dictionary with a for loop — Python will stop the program with a RuntimeError.\n\n## Checking whether keys exist\nFor a dictionary, the `in` operator checks the **keys** (not the values!):\n\n```python\ncapitals = {\"Россия\": \"Москва\", \"Франция\": \"Париж\"}\nprint(\"Россия\" in capitals)      # True\nprint(\"Москва\" in capitals)      # False — it's a value, not a key\nprint(\"Италия\" not in capitals)  # True\n```\n\nChecking for a key in a dictionary is very fast, just like checking for an element in a set. Its main use is to protect against a `KeyError`:\n\n```python\ncountry = \"Италия\"\nif country in capitals:\n    print(capitals[country])\nelse:\n    print(\"Нет данных\")   # Нет данных\n```\n\n### The \"lookup dictionary\" pattern\nThe sequence \"read a key → check with `in` → print the value\" comes up all the time: a translator, a phone book, a price list.\n\n```python\n# input: кот\nwords = {\"кот\": \"cat\", \"пёс\": \"dog\", \"дом\": \"house\"}\nw = input()\nif w in words:\n    print(words[w])     # cat\nelse:\n    print(\"Нет перевода\")\n```\n\n## Iterating over keys: briefly\nIterating over dictionaries in detail is the topic of the next lesson. But one thing will come in handy right now: a `for` loop over a dictionary goes through its **keys** in insertion order, and we already know how to get the value by a key:\n\n```python\nstock = {\"яблоки\": 7, \"груши\": 10, \"сливы\": 12}\nfor name in stock:\n    print(name, stock[name])\n# яблоки 7\n# груши 10\n# сливы 12\n```\n\nThis is a convenient way to print a dictionary \"line by line\" in the required format, for example with an f-string: `print(f\"{name}: {stock[name]}\")`.\n\n## Common mistakes\n- Creating an empty set with `{}` — that's a dictionary.\n- Accessing a missing key with `d[k]` — you'll get a `KeyError`; check `k in d` first.\n- Expecting `in` to search among the values — it checks only the keys.\n- Using a list as a key — `TypeError: unhashable type: 'list'`; use a tuple.\n- Confusing keys of different types: `d[5]` and `d[\"5\"]` are different keys.\n- Expecting `d[0]` to return the first element: a dictionary has no indexes.\n- Writing `d[k] += 1` for a new key — you have to set an initial value first.\n- Expecting a repeated key to create two pairs: one pair with the last value remains.\n\n## Summary\n- A `dict` dictionary stores \"key: value\" pairs and finds a value by its key quickly.\n- Creating: `{k: v}`, `dict(a=1)`, `dict(list_of_pairs)`; an empty dictionary is `{}` or `dict()`.\n- Keys are unique and immutable; values can be anything.\n- Reading — `d[k]`; if the key doesn't exist — `KeyError`.\n- `d[k] = v` adds a new pair or changes the value of an existing one.\n- `del d[k]` deletes a pair.\n- `k in d` and `k not in d` check whether a key exists.\n- `for k in d` iterates over the keys in insertion order.",
  "tasks": [
   {
    "q": "Create a translator dictionary from n pairs of words and translate one word. If the word is not in the dictionary, print «Нет в словаре» (not in the dictionary).\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nThen n lines follow: a Russian word and its English translation separated by a space.\nThe last line contains the word to translate.\n\nOutput:\nOne line — the translation of the word or «Нет в словаре».",
    "method": "We read the pairs with unpacking ru, en = input().split() and add them to the dictionary with words[ru] = en. Before reading a value we check the key with the in operator, otherwise an unknown word would cause a KeyError."
   },
   {
    "q": "A phone book. First n records «name phone» are given, then m queries — names. For each query print the phone number or «Не найден» (not found).\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nThen n lines follow: a name and a phone number separated by a space (the names are distinct).\nThen a line with an integer m (from 1 to 20).\nThen m lines follow — one name each.\n\nOutput:\nm lines — the answers to the queries in order.",
    "method": "A classic lookup dictionary: the key is the name, the value is the phone number. We store the phone number as a string: it isn't needed for calculations and may start with a zero or contain hyphens. We check each query with in first."
   },
   {
    "q": "Count how many times each word occurs in a line. Print the words in the order of their first appearance, each on a separate line in the format «word count».\n\nInput:\nOne line — 1 to 50 words separated by spaces.\n\nOutput:\nOne line for each distinct word: the word and the number separated by a space, in the order of the word's first appearance.",
    "method": "The counting pattern: if the word is already in the dictionary, we increase its counter; if not, we create it with the value 1. You can't write counts[w] += 1 for a new word — you'll get a KeyError. A for loop over a dictionary goes through the keys in insertion order, and that is exactly the order of first appearance."
   },
   {
    "q": "A shop has a price list. A customer buys several items in different quantities. Calculate the total cost of the purchase.\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nThen n lines follow: an item name and its price (an integer from 1 to 10000) separated by a space.\nThen a line with an integer m (from 1 to 20).\nThen m lines follow: an item name from the price list and a quantity (an integer from 1 to 100) separated by a space.\n\nOutput:\nOne integer — the total cost of the purchase.",
    "method": "We convert prices to int right away when adding them to the dictionary. For each purchase line we take the price by key prices[name] and multiply it by the quantity. No in check is needed here: by the statement, all items are in the price list."
   },
   {
    "q": "A table of player scores is kept. You are given m awards of the form «name points». If a player is not in the table yet, they are added to the end. Points can be negative. Print the final table as a dictionary using print().\n\nInput:\nThe first line contains an integer m (from 1 to 30).\nThen m lines follow: a player's name and an integer number of points (from -100 to 100) separated by a space.\n\nOutput:\nOne line — the «name: points» dictionary in the form print() prints it.",
    "method": "The same assignment score[name] = ... adds a new player, while += changes the points of an existing one. New keys appear at the end, so the order in the dictionary is the order in which players first appeared."
   },
   {
    "q": "You are given a warehouse: n items with their quantities. Then a line with the names of items to remove from the warehouse is given (if there is no such item, it is skipped). Print the remaining items in the original order in the format «item: quantity», and if the warehouse is empty — «Склад пуст» (the warehouse is empty).\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nThen n lines follow: an item name and a quantity (an integer) separated by a space. The names are distinct.\nThe last line contains 1 to 20 names of items to remove, separated by spaces.\n\nOutput:\nLines «item: quantity» in the original order, or one line «Склад пуст».",
    "method": "We remove pairs with the del statement, but only after an in check — otherwise a missing item would cause a KeyError. The removal happens in a loop over the list from split(), not over the dictionary itself, so there will be no RuntimeError. An empty dictionary is falsy, and if stock checks exactly that."
   },
   {
    "q": "You are given a dictionary of logins and passwords. A user changes their login: the old login is replaced with a new one, and the password is kept. If the old login doesn't exist or the new one is already taken, print «Ошибка» (error) and don't change the dictionary. At the end, print the dictionary using print().\n\nInput:\nThe first line contains an integer n (from 1 to 10).\nThen n lines follow: a login and a password separated by a space (the logins are distinct).\nThe last line contains the old and the new login separated by a space.\n\nOutput:\nIf renaming is impossible — first the line «Ошибка». Then one line — the dictionary in the form print() prints it.",
    "method": "A dictionary key can't be changed, so \"renaming\" is two operations: write the value under the new key and delete the old pair with del. The new key ends up at the end of the dictionary. Before that we check that the old key exists (in) and the new one doesn't (not in)."
   },
   {
    "q": "You are given an English-Russian dictionary of n pairs. Build the reverse, Russian-English dictionary and translate m Russian words. If a word is missing, print «?».\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nThen n lines follow: an English word and its Russian translation separated by a space (all translations are distinct).\nThen a line with an integer m (from 1 to 20).\nThen m lines follow — one Russian word each.\n\nOutput:\nm lines — the English translations or «?».",
    "method": "The in operator searches only among the keys, so looking for a Russian word in en_ru is pointless. We build a new dictionary by iterating over the keys of the first one: the value en_ru[en] becomes a key, and the key en becomes a value. This works because all translations are distinct."
   },
   {
    "q": "Chess pieces are placed on a chessboard. Store them in a dictionary where the key is a tuple of coordinates (column, row) and the value is the name of the piece. Then answer m queries: which piece stands on a square, or «пусто» (empty).\n\nInput:\nThe first line contains an integer n (from 1 to 32).\nThen n lines follow: a column and a row (integers from 1 to 8) and the name of the piece, separated by spaces. The squares are distinct.\nThen a line with an integer m (from 1 to 10).\nThen m lines follow: a column and a row separated by a space.\n\nOutput:\nm lines — the name of the piece or «пусто».",
    "method": "A list can't be a dictionary key, but a tuple can. We convert the coordinates to numbers so that the keys (1, 1) from the placement and from the query match. The check cell in board looks for the tuple among the keys."
   },
   {
    "q": "Process warehouse commands. The commands are: «add item k» — add k pieces; «take item k» — take k pieces (if there are fewer than k pieces of the item or it is missing, print «Недостаточно» (not enough) and change nothing; if the quantity becomes 0, remove the item from the warehouse); «show item» — print the quantity of the item (0 if it is missing). At the end, print all items in the order they appeared in the format «item=quantity», or «Склад пуст» (the warehouse is empty).\n\nInput:\nThe first line contains an integer n (from 1 to 30).\nThen n lines follow — commands in the described format (k is an integer from 1 to 1000).\n\nOutput:\nThe answers to show commands and the «Недостаточно» messages — each on a separate line, in order. Then the lines «item=quantity» or «Склад пуст».",
    "method": "All the operations of this lesson come together here: adding and changing (stock[name] = k and +=), reading by key, the in check and deletion with del. The order of conditions in take matters: first we check name in stock, and only then read stock[name] — thanks to the \"lazy\" and, no KeyError occurs."
   }
  ],
  "quiz": [
   {
    "q": "What will this code print:\nd = {\"a\": 1, \"b\": 2}\nprint(d[\"b\"])",
    "o": [
     "1",
     "b",
     "2",
     "A KeyError"
    ],
    "e": "The key \"b\" stores the value 2. Square brackets with a key return the value."
   },
   {
    "q": "What does x = {} create?",
    "o": [
     "An empty set",
     "An empty dictionary",
     "An empty list",
     "An error"
    ],
    "e": "{} is an empty dictionary. An empty set can only be created with set()."
   },
   {
    "q": "What will this code print:\nd = {\"a\": 1, \"b\": 2, \"a\": 3}\nprint(len(d))",
    "o": [
     "3",
     "1",
     "An error",
     "2"
    ],
    "e": "Keys are unique: the repeated key \"a\" doesn't create a new pair, it replaces the value. Two pairs remain: {'a': 3, 'b': 2}."
   },
   {
    "q": "What will this code print:\nd = {\"кот\": \"cat\"}\nprint(\"cat\" in d)",
    "o": [
     "False",
     "True",
     "cat",
     "An error"
    ],
    "e": "The in operator checks only the keys of a dictionary. \"cat\" is a value, so the result is False."
   },
   {
    "q": "What happens when print(d[\"x\"]) is executed if the key \"x\" is not in the dictionary d?",
    "o": [
     "None is printed",
     "An empty string is printed",
     "A KeyError",
     "The key \"x\" is added to the dictionary"
    ],
    "e": "Reading a missing key raises a KeyError. A questionable key is checked with in before reading."
   },
   {
    "q": "What will this code print:\nd = {\"a\": 1}\nd[\"b\"] = 2\nd[\"a\"] = 5\nprint(d)",
    "o": [
     "{'a': 1, 'b': 2, 'a': 5}",
     "{'a': 5, 'b': 2}",
     "{'b': 2, 'a': 5}",
     "{'a': 1, 'b': 2}"
    ],
    "e": "d[\"b\"] = 2 adds a new pair to the end, d[\"a\"] = 5 changes the value of an existing key without changing its position."
   },
   {
    "q": "How do you remove the pair with the key \"сыр\" from the dictionary d (using the topics of this lesson)?",
    "o": [
     "d.remove(\"сыр\")",
     "d[\"сыр\"] = None",
     "del d[\"сыр\"]",
     "d - \"сыр\""
    ],
    "e": "The del d[key] statement removes the whole pair. Assigning None leaves the key in the dictionary, and a dictionary has no remove() method."
   },
   {
    "q": "Which of these can NOT be a dictionary key?",
    "o": [
     "(1, 2)",
     "\"abc\"",
     "frozenset([1])",
     "[1, 2]"
    ],
    "e": "A key must be immutable. A list is mutable, so you'll get TypeError: unhashable type: 'list'. A tuple, a string and a frozenset are fine."
   },
   {
    "q": "What will this code print:\nd = {}\nd[\"x\"] += 1\nprint(d)",
    "o": [
     "A KeyError",
     "{'x': 1}",
     "{'x': 0}",
     "{}"
    ],
    "e": "The += operator first reads the old value of d[\"x\"], and there is no such key. You need to set an initial value first."
   },
   {
    "q": "What will this code print:\nd = {\"b\": 2, \"a\": 1}\nfor k in d:\n    print(k, end=\" \")",
    "o": [
     "a b",
     "2 1",
     "b a",
     "b 2 a 1"
    ],
    "e": "A for loop over a dictionary iterates over the keys in insertion order: first \"b\", then \"a\"."
   }
  ]
 }
});
