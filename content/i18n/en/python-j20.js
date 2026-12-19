addTranslations("en", {
 "pyj-11-2": {
  "body": "## Why we need set operations\nIn the previous lesson you got to know the `set`: it stores only **unique** elements, it has no indexes and no order, and the `x in s` check is very fast. But the real power of sets shows when they are **compared and combined** with each other. Imagine these tasks:\n\n- which students are in both the chess club and the football club;\n- which products are in the warehouse but not yet on display in the store;\n- which words occur in at least one of two texts;\n- whether we have enough ingredients to cook a dish from a recipe.\n\nWith lists, each of these tasks would have to be solved with a loop and checks. With sets, each is solved with **a single operator**. These operations come straight from school mathematics (where they are drawn as Euler–Venn diagrams), and Python has short symbols for them:\n\n- `a | b` — **union**: all the elements that are in at least one of the sets;\n- `a & b` — **intersection**: the elements that are in both sets;\n- `a - b` — **difference**: the elements of `a` that are not in `b`;\n- `a ^ b` — **symmetric difference**: the elements that are in exactly one of the sets;\n- `a <= b` — whether `a` is a **subset** of `b`;\n- `a >= b` — whether `a` is a **superset** of `b`.\n\nAll the operations `|`, `&`, `-`, `^` **create a new set** and don't change the original ones. The comparisons `<=` and `>=` return `True` or `False`.\n\n### How to print sets in the same order every time\nBefore we begin, let's recall an important detail. A set doesn't keep order, so `print(s)` can show the elements in any order. For small integers the order is usually \"ascending\", but that is an accident of how Python works. And for strings the order can change **from one run** of the program to another. So in the examples below where a set contains strings, the output in the comments shows one of the possible variants.\n\nWhen the result must be printed in a predictable form (and in tasks it always must), use the technique from the lessons on lists: turn the set into a list with the `list()` function and sort it with the `sort()` method.\n\n```python\nwords = {\"лиса\", \"кот\", \"барсук\"}\nitems = list(words)     # a list of the set's elements (any order)\nitems.sort()            # now in alphabetical order\nprint(\" \".join(items))  # барсук кот лиса\n```\n\nIf the set contains numbers, after sorting you need to turn them into strings before joining them with `join()` — because `join()` works only with strings:\n\n```python\nnums = {30, 5, 12}\nitems = list(nums)\nitems.sort()            # [5, 12, 30]\nparts = []\nfor x in items:\n    parts.append(str(x))\nprint(\" \".join(parts))  # 5 12 30\n```\n\nIt can be even simpler — print the whole sorted list: `print(items)` prints `[5, 12, 30]`. In the tasks of this lesson we'll use exactly these two techniques.\n\n## Union of sets\nThe **union** of two sets is a new set that contains **all** the elements of the first and **all** the elements of the second. If an element is in both, it of course gets into the result only once: a set has no duplicates. The union operator is the vertical bar `|` (read as \"or\": the element is in `a` **or** in `b`).\n\n```python\na = {1, 2, 3}\nb = {3, 4, 5}\nc = a | b\nprint(c)        # {1, 2, 3, 4, 5}\nprint(a)        # {1, 2, 3} — the original set hasn't changed\nprint(len(c))   # 5\n```\n\nYou can unite several sets at once by chaining the operators:\n\n```python\nmon = {\"Аня\", \"Боря\"}\ntue = {\"Боря\", \"Вика\"}\nwed = {\"Гоша\"}\nall_guests = mon | tue | wed\nprint(len(all_guests))   # 4 — Боря is counted once\n```\n\nSwapping the sets doesn't change the result of a union: `a | b` and `b | a` give equal sets.\n\n### Accumulating a union: the |= operator\nYou know the augmented assignment operators: `x += 1` instead of `x = x + 1`. They work for sets too. `a |= b` means \"add all the elements of `b` to `a`\". This is handy when a set is built up in a loop:\n\n```python\nall_words = set()\nlines = [\"кот и пёс\", \"пёс и ёж\", \"ёж\"]\nfor line in lines:\n    all_words |= set(line.split())\nprint(len(all_words))   # 4 — кот, и, пёс, ёж\n```\n\nHere each line is split into words with the `split()` method, the words are turned into a set, and that set is added to the common set `all_words`.\n\n### A common mistake: + instead of |\nLists and strings are concatenated with a plus, so your fingers write `a + b` on their own. For sets the plus **doesn't work**:\n\n```python\na = {1, 2}\nb = {3}\nprint(a + b)   # TypeError: unsupported operand type(s) for +: 'set' and 'set'\n```\n\nRemember: for sets, \"addition\" is `|`. Another mistake is trying to unite a set with a list using `|`: `{1, 2} | [3]` also raises a `TypeError`. Both sides of the operator must be sets, so the list is first turned into a set: `{1, 2} | set([3])`.\n\n## Intersection of sets\nThe **intersection** is a new set of the elements that are in **both** the first **and** the second set at the same time. The operator is the ampersand `&` (read as \"and\").\n\n```python\nchess = {\"Аня\", \"Боря\", \"Вика\", \"Гоша\"}\nfootball = {\"Боря\", \"Гоша\", \"Дима\"}\nboth = chess & football\nprint(both)        # {'Боря', 'Гоша'} (the order may differ)\nprint(len(both))   # 2\n```\n\nIf there are no common elements, you get an **empty set**. Python prints it as `set()`:\n\n```python\nprint({1, 2} & {3, 4})   # set()\n```\n\nAn empty set counts as a false value, so the result of an intersection is convenient to check right in a condition:\n\n```python\na = {\"красный\", \"синий\"}\nb = {\"зелёный\", \"жёлтый\"}\nif a & b:\n    print(\"Есть общие цвета\")\nelse:\n    print(\"Общих цветов нет\")   # this is what gets printed\n```\n\nIntersection can also be chained. For example, the words that occur in all three lines:\n\n```python\ns1 = set(\"мама мыла раму\".split())\ns2 = set(\"мама купила раму\".split())\ns3 = set(\"папа чинил раму\".split())\ncommon = s1 & s2 & s3\nprint(common)   # {'раму'}\n```\n\nAs with union, the order of the sets doesn't matter: `a & b` equals `b & a`. The shorthand `a &= b` keeps in `a` only the elements that are also in `b`.\n\n### Intersection and length: how many in common\nA very common task is not to list the common elements but to **count** them. For that it's enough to take `len()` of the intersection:\n\n```python\nmy_numbers = {7, 12, 19, 25, 33, 40}\nwinning = {3, 12, 19, 27, 40, 41}\nprint(len(my_numbers & winning))   # 3 — three numbers guessed\n```\n\n## Difference of sets\nThe **difference** `a - b` is the elements that are in `a` but **not** in `b`. Put simply: \"take `a` and cross out everything that is in `b`\". The operator is an ordinary minus `-`.\n\n```python\nstudents = {\"Аня\", \"Боря\", \"Вика\", \"Гоша\"}\nsubmitted = {\"Боря\", \"Гоша\"}\nnot_submitted = students - submitted\nprint(not_submitted)   # {'Аня', 'Вика'} (the order may differ)\n```\n\nUnlike union and intersection, **order matters here**: `a - b` and `b - a` are different sets.\n\n```python\na = {1, 2, 3, 4}\nb = {3, 4, 5, 6}\nprint(a - b)   # {1, 2} — in a, not in b\nprint(b - a)   # {5, 6} — in b, not in a\n```\n\nIf `b` has elements that are not in `a`, it's not an error — they simply have no effect: there's \"nothing\" to subtract. And if all the elements of `a` are in `b`, the difference will be empty:\n\n```python\nprint({1, 2} - {1, 2, 3})   # set()\nprint({1, 2} - set())       # {1, 2} — we subtracted an empty set\n```\n\nDifferences can be chained: `a - b - c` first computes `a - b` and then subtracts `c` from the result. The shorthand `a -= b` removes from `a` all the elements that are in `b`.\n\n### Example: which characters are forbidden\nSuppose a login may consist only of lowercase Latin letters and digits. Which invalid characters did the user enter?\n\n```python\nallowed = set(\"abcdefghijklmnopqrstuvwxyz0123456789\")\nlogin = \"ivan_2024!\"\nbad = set(login) - allowed\nprint(len(bad))   # 2 — the characters «_» and «!»\n```\n\n`set(login)` turns the string into the set of its characters, and the difference keeps only those that are not among the allowed ones.\n\n## Symmetric difference\nThe **symmetric difference** `a ^ b` is the elements that are in **exactly one** of the two sets: either only in `a` or only in `b`, but not in both. The operator is the \"caret\" `^`.\n\n```python\na = {1, 2, 3, 4}\nb = {3, 4, 5, 6}\nprint(a ^ b)   # {1, 2, 5, 6}\n```\n\nYou can think of the symmetric difference like this: it's the union **minus** the intersection. Or like this: \"what's in `a` without `b`\" plus \"what's in `b` without `a`\". All three forms give the same result:\n\n```python\na = {1, 2, 3, 4}\nb = {3, 4, 5, 6}\nprint(a ^ b == (a | b) - (a & b))   # True\nprint(a ^ b == (a - b) | (b - a))   # True\n```\n\nLike union and intersection, the symmetric difference doesn't depend on order: `a ^ b` equals `b ^ a`. If the sets are the same, it's empty: `{1, 2} ^ {1, 2}` gives `set()`.\n\n### Example: how two answers differ\nTwo students wrote down the letters that occur in a word. Which letters does only one of them have — that is, where do they disagree?\n\n```python\nfirst = set(\"молоко\")    # м, о, л, к\nsecond = set(\"колобок\")  # к, о, л, б\ndiff = first ^ second\nitems = list(diff)\nitems.sort()\nprint(\"\".join(items))    # бм\n```\n\nThe letter «м» is only in the first word, «б» only in the second; the rest are common.\n\n> Don't confuse the `^` operator with exponentiation. In Python a power is written as `2 ** 3`, while `2 ^ 3` for integers gives `1` — that's a completely different operation.\n\n## Subsets\nA set `a` is called a **subset** of a set `b` if **every** element of `a` is also in `b`. This is checked with the `<=` operator (\"`a` is contained in `b`\"):\n\n```python\nrecipe = {\"мука\", \"яйца\", \"молоко\"}\nfridge = {\"мука\", \"яйца\", \"молоко\", \"сахар\", \"масло\"}\nprint(recipe <= fridge)   # True — we have everything for the recipe\nfridge2 = {\"мука\", \"молоко\"}\nprint(recipe <= fridge2)  # False — eggs are missing\n```\n\nNote: here `<=` doesn't compare the \"sizes\" of the sets, it checks **containment**. A set with fewer elements is not necessarily a subset:\n\n```python\nprint({1, 5} <= {1, 2, 3})   # False — 5 is not in the second set\n```\n\nA few useful facts:\n\n- every set is a subset of itself: `a <= a` is always `True`;\n- the empty set is a subset of any set: `set() <= {1, 2}` gives `True`;\n- `a <= b` is the same as \"the difference `a - b` is empty\".\n\n### Proper subset: the < operator\nIf you need `a` to be contained in `b` but **not equal** to it (`b` has at least one \"extra\" element), use the strict operator `<`. Such a subset is called a **proper** (strict) subset.\n\n```python\na = {1, 2}\nb = {1, 2, 3}\nprint(a < b)   # True — a is contained in b, and b is bigger\nprint(b < b)   # False — a set is not a proper subset of itself\nprint(b <= b)  # True\n```\n\n### How to check whether you need to buy something\nSubsets combine well with difference: first we check `<=`, and if the answer is \"no\", the difference shows exactly what is missing.\n\n```python\nneed = {\"хлеб\", \"сыр\", \"масло\"}\nhave = {\"хлеб\", \"чай\"}\nif need <= have:\n    print(\"Всё есть\")\nelse:\n    missing = list(need - have)\n    missing.sort()\n    print(\"Купить:\", \" \".join(missing))   # Купить: масло сыр\n```\n\n## Supersets\nA **superset** is the opposite of a subset. A set `a` is a superset of `b` if `a` contains **all** the elements of `b` (and possibly some others). This is checked with the `>=` operator:\n\n```python\nskills = {\"python\", \"sql\", \"git\", \"linux\"}\nrequired = {\"python\", \"git\"}\nprint(skills >= required)   # True — the candidate has all the required skills\nprint(required >= skills)   # False\n```\n\n`a >= b` and `b <= a` mean the same thing — we're just \"looking from the other side\". Choose the one that reads more naturally: \"the candidate's skills **cover** the requirements\" — `skills >= required`.\n\nThe strict version `a > b` means \"`a` contains all the elements of `b` and at least one more\".\n\n```python\nprint({1, 2, 3} > {1, 2})   # True\nprint({1, 2} > {1, 2})      # False — the sets are equal\n```\n\n### Comparing for equality\nTwo sets are **equal** (`==`) if they contain the same elements. The order in which they were written and duplicates at creation don't matter:\n\n```python\nprint({1, 2, 3} == {3, 2, 1})        # True\nprint(set(\"аба\") == set(\"баа\"))      # True — both sets are {'а', 'б'}\nprint({1, 2} != {1, 2, 3})           # True\n```\n\nBy the way, `a == b` is the same as \"`a <= b` and `a >= b` at the same time\".\n\n### When sets are unrelated\nIt happens that neither set is contained in the other: `{1, 2}` and `{2, 3}`. Then both `<=` and `>=` give `False`. This is an important difference from numbers: of any two numbers one is necessarily not greater than the other, but for sets this is not so.\n\n```python\na = {1, 2}\nb = {2, 3}\nprint(a <= b, a >= b)   # False False\n```\n\n## Working with input data\nIn tasks, sets are usually built from an input line. For words it's simple: `set(input().split())`. For numbers you need to turn each word into an `int`, so the set is filled in a loop with the `add()` method:\n\n```python\na = set()\nfor w in \"5 3 5 1\".split():\n    a.add(int(w))\nprint(a)   # {1, 3, 5}\n```\n\nWhy is it important to convert to numbers? The strings `\"10\"` and `\"010\"` are different, but the numbers `10` and `int(\"010\")` are the same. Besides, sorted strings go \"alphabetically\": `\"10\"` would come before `\"9\"`, whereas with numbers the order will be correct.\n\n## Common mistakes\n- Using `+` for union. For sets it's `|`.\n- Expecting `a - b` and `b - a` to give the same result. Difference depends on order.\n- Thinking that `a <= b` compares the number of elements. The operator checks that **all** elements of `a` are in `b`.\n- Applying operations to a set and a list: `{1} | [2]` is an error. Both sides must be sets.\n- Printing a set of strings directly and expecting a fixed order. Sort with `list()` and `sort()`.\n- Confusing `^` with the power operator `**`.\n\n## Summary\n- `a | b` — union, `a & b` — intersection, `a - b` — difference, `a ^ b` — symmetric difference. All of them return a new set.\n- The shorthand forms `|=`, `&=`, `-=`, `^=` change the set on the left.\n- `a <= b` — subset, `a < b` — proper subset.\n- `a >= b` — superset, `a > b` — proper superset.\n- `==` and `!=` compare sets by their elements.\n- An empty result (`set()`) is a false value, convenient to check in an `if`.",
  "tasks": [
   {
    "q": "You are given two lists of words. Count how many distinct words occur in both lists.\n\nInput:\nThe first line contains 1 to 30 words separated by spaces.\nThe second line contains 1 to 30 words separated by spaces.\n\nOutput:\nOne integer — the number of distinct words that are in both the first and the second line.",
    "method": "We turn each line into a set of words: duplicates disappear. The intersection a & b contains the words that are in both sets, and len() counts them. If there are no common words, the intersection is empty and len() gives 0."
   },
   {
    "q": "You are given two sets of integers. Print all the distinct numbers that occur in at least one of the sets, in ascending order.\n\nInput:\nThe first line contains 1 to 30 integers separated by spaces.\nThe second line contains 1 to 30 integers separated by spaces.\n\nOutput:\nOne line — the distinct numbers from the union of the two sets in ascending order, separated by spaces.",
    "method": "The numbers must be converted to int, otherwise «10» would come before «9» when sorting. We build two sets with the add() method in a loop, unite them with the | operator, then turn the result into a list, sort it with the sort() method and join it with join(), first converting each number to a string."
   },
   {
    "q": "The first line lists all the students of a group, the second those who handed in their homework. Print the names of those who didn't hand it in, in alphabetical order. If everyone handed it in, print «Все сдали» (everyone handed it in).\n\nInput:\nThe first line contains 1 to 30 names separated by spaces (the names don't repeat).\nThe second line contains 1 to 30 names separated by spaces; each of them is in the first line.\n\nOutput:\nOne line — the names of those who didn't hand it in, separated by spaces in alphabetical order, or «Все сдали».",
    "method": "The difference group - done keeps the students who are not among those who handed it in. An empty set is false, so the condition if rest: separates the \"everyone handed it in\" case. For a stable order we turn the set into a list and sort it."
   },
   {
    "q": "You are given two words. Print the letters that occur in exactly one of these words (present in one, absent from the other). Print the letters in alphabetical order, together, without spaces. If there are no such letters, print «-».\n\nInput:\nTwo lines, each containing one word of lowercase letters (1 to 30 characters).\n\nOutput:\nOne line — the letters of the symmetric difference without separators, in sorted order, or «-».",
    "method": "set(word) gives the set of a word's letters. The symmetric difference a ^ b is the letters that are in only one of the sets. We sort them with list() and sort() and join them with an empty string. If the sets of letters are the same, the difference is empty — we print «-»."
   },
   {
    "q": "Check whether a dish can be cooked: the first line lists the ingredients available at home, the second the ingredients of the recipe. The dish can be cooked if every ingredient of the recipe is available at home.\n\nInput:\nThe first line contains 1 to 30 ingredient names separated by spaces.\nThe second line contains 1 to 30 ingredient names separated by spaces.\n\nOutput:\nOne word: «Да» (yes) if all the ingredients of the recipe are at home, otherwise «Нет» (no).",
    "method": "The condition \"every ingredient of the recipe is at home\" is exactly the definition of a subset: recipe <= home. Duplicates in the lines don't get in the way because sets discard them."
   },
   {
    "q": "You are given two sets of words A and B. Determine how they are related.\n\nInput:\nThe first line contains the words of set A separated by spaces (1 to 30 words).\nThe second line contains the words of set B separated by spaces (1 to 30 words).\nWords may repeat within a line; repeats are ignored.\n\nOutput:\nOne line:\n«Равны» (equal) — if the sets of words are the same;\n«A входит в B» (A is contained in B) — if A is a proper subset of B;\n«B входит в A» (B is contained in A) — if B is a proper subset of A;\n«Не связаны» (unrelated) — in all other cases.",
    "method": "First we check equality: equal sets are subsets of each other, and this case must be separated. Then the strict operators: a < b — A is contained in B and is not equal to it, a > b — the other way round. If neither holds, the sets are unrelated."
   },
   {
    "q": "You are given three lines of words. Print the words that occur in all three lines, in alphabetical order. If there are no such words, print «Нет общих слов» (no common words).\n\nInput:\nThree lines, each containing 1 to 30 words separated by spaces.\n\nOutput:\nOne line — the common words separated by spaces in alphabetical order, or «Нет общих слов».",
    "method": "Intersection can be chained: a & b & c is the words that are in all three sets. We check for an empty result with the condition if common:, and sort and print a non-empty one."
   },
   {
    "q": "A password may consist only of allowed characters. Check the password and, if it contains forbidden characters, list them.\n\nInput:\nThe first line contains all the allowed characters written in a row without spaces.\nThe second line contains the password without spaces (1 to 50 characters).\n\nOutput:\nIf all the characters of the password are allowed, one line «Да» (yes).\nOtherwise two lines: «Нет» (no) and the forbidden characters of the password without repeats, in sorted order, written together.",
    "method": "We compare the set of the password's characters with the set of allowed ones. The difference password - allowed is exactly the forbidden characters. If it is empty, all the characters are allowed (this is the same as password <= allowed). Otherwise we print «Нет» and the sorted characters of the difference."
   },
   {
    "q": "You are given the tags of several articles. Print how many distinct tags are used in total, and list the tags that every article has.\n\nInput:\nThe first line contains an integer n (from 1 to 20) — the number of articles.\nThen n lines follow — the tags of each article separated by spaces (1 to 20 tags).\n\nOutput:\nTwo lines: the number of distinct tags across all articles; the tags common to all articles, separated by spaces in alphabetical order (or «-» if there are none).",
    "method": "Two accumulators. all_tags is extended with the |= operator — this collects all the tags. common is equal to the tags of the first article, and after that the &= operator keeps only the tags that the next article also has. You can't start common with an empty set: an intersection with an empty set is always empty."
   },
   {
    "q": "You are given two sets of integers. Print four numbers: how many distinct numbers are only in the first set, only in the second, in both at once, and how many distinct numbers there are in the two sets in total.\n\nInput:\nThe first line contains 1 to 30 integers separated by spaces.\nThe second line contains 1 to 30 integers separated by spaces.\n\nOutput:\nFour lines in the format:\nТолько в первом: k\nТолько во втором: k\nВ обоих: k\nВсего различных: k\n(only in the first / only in the second / in both / total distinct)",
    "method": "These are \"Euler circles\" in numbers: a - b is only the first circle, b - a only the second, a & b the common part, a | b everything together. Note that difference depends on order. We convert the numbers to int so that, for example, «07» and «7» count as one number."
   }
  ],
  "quiz": [
   {
    "q": "What will print({1, 2, 3} | {3, 4}) output?",
    "o": [
     "{1, 2, 3, 3, 4}",
     "{3}",
     "{1, 2, 3, 4}",
     "{1, 2, 4}"
    ],
    "e": "A union contains all the elements of both sets, and the repeated 3 appears once."
   },
   {
    "q": "What will print({1, 2, 3} & {2, 3, 4}) output?",
    "o": [
     "{2, 3}",
     "{1, 4}",
     "{1, 2, 3, 4}",
     "set()"
    ],
    "e": "An intersection is the elements that are in both sets: 2 and 3."
   },
   {
    "q": "What will print({1, 2, 3} - {2, 5}) output?",
    "o": [
     "{5}",
     "{1, 3, 5}",
     "{2}",
     "{1, 3}"
    ],
    "e": "A difference keeps the elements of the first set that are not in the second. The 5 in the second set has no effect."
   },
   {
    "q": "What will print({1, 2, 3} ^ {3, 4}) output?",
    "o": [
     "{3}",
     "{1, 2, 4}",
     "{1, 2, 3, 4}",
     "{4}"
    ],
    "e": "A symmetric difference is the elements that are in exactly one of the sets: 1, 2 and 4."
   },
   {
    "q": "What is {1, 5} <= {1, 2, 3}?",
    "o": [
     "True, because the first set has fewer elements",
     "An error: sets can't be compared",
     "False",
     "True"
    ],
    "e": "<= checks that every element of the first set is in the second. The number 5 is not in the second set."
   },
   {
    "q": "What happens when print({1, 2} + {3}) is executed?",
    "o": [
     "{1, 2, 3} is printed",
     "A TypeError",
     "{1, 2} is printed",
     "6 is printed"
    ],
    "e": "The + operator is not defined for sets. A union is written with |."
   },
   {
    "q": "Which expression always gives the same result as a ^ b?",
    "o": [
     "(a | b) - (a & b)",
     "(a & b) - (a | b)",
     "a - b",
     "a | b"
    ],
    "e": "A symmetric difference is everything that is in at least one set, except the common elements."
   },
   {
    "q": "a = {1, 2}; b = {2, 3}. What will print(a <= b, a >= b) output?",
    "o": [
     "True False",
     "False True",
     "True True",
     "False False"
    ],
    "e": "Neither set is contained in the other: 1 is not in b, and 3 is not in a. For sets, both comparisons can be false."
   },
   {
    "q": "What is {1, 2} < {1, 2}?",
    "o": [
     "True",
     "False",
     "An error",
     "None"
    ],
    "e": "The < operator checks for a proper subset: a set is not a proper subset of itself. But {1, 2} <= {1, 2} is True."
   },
   {
    "q": "a = {1, 2, 3}; b = {3}. What will a hold after the line a -= b?",
    "o": [
     "{3}",
     "{1, 2, 3}",
     "{1, 2}",
     "set()"
    ],
    "e": "a -= b is shorthand for a = a - b: all the elements that are in b are removed from a."
   }
  ]
 },
 "pyj-11-3": {
  "body": "## Methods that change a set\nA set is a **mutable** data type, just like a list. This means the same set can be filled and emptied as the program runs, without creating a new object. In the lesson on creating sets you have already seen adding and removing elements. Now let's go through all six modifying methods in detail, with their peculiarities and pitfalls:\n\n- `add(x)` — add one element;\n- `update(collection)` — add many elements at once;\n- `remove(x)` — remove an element; if it isn't there — an error;\n- `discard(x)` — remove an element if it is there, otherwise do nothing;\n- `pop()` — remove and return some (arbitrary) element;\n- `clear()` — remove all the elements.\n\nAll these methods work **in place**: they change the set they are called on. Except for `pop()`, they all return `None` — exactly like the list methods `append()`, `sort()` and `clear()`. That's why the result of such methods is not assigned back to the variable.\n\n```python\ns = {1, 2}\nresult = s.add(3)\nprint(result)   # None\nprint(s)        # {1, 2, 3}\n```\n\nA common beginner mistake is writing `s = s.add(3)`. After this line `s` will hold `None`, and the set will be lost.\n\n### Reminder: printing in the same order\nThe order of a set's elements is undefined. To print the elements predictably, we turn the set into a list and sort it:\n\n```python\ns = {\"груша\", \"яблоко\", \"банан\"}\nitems = list(s)\nitems.sort()\nprint(\" \".join(items))   # банан груша яблоко\n```\n\nFor numbers, each number is turned into a string before `join()` (or the whole sorted list is printed: `print(items)`). This technique is used in all the examples and tasks of the lesson where the elements of a set need to be printed.\n\n## The add() method\n`s.add(x)` adds **one** element `x` to the set. If such an element is already there, the set doesn't change and no error occurs — duplicates are simply impossible in a set.\n\n```python\ncolors = {\"красный\"}\ncolors.add(\"синий\")\ncolors.add(\"красный\")    # already there — nothing changes\nprint(len(colors))       # 2\n```\n\nThe most common scenario is to start with an empty set and fill it in a loop. Remember: an empty set is created only as `set()`, because `{}` is not a set.\n\n```python\nseen = set()\nfor ch in \"абракадабра\":\n    seen.add(ch)\nprint(len(seen))   # 5 — а, б, р, к, д\n```\n\nIt's convenient to combine `add()` with an `in` check. This way you can, for example, find the first repeated element:\n\n```python\nseen = set()\nfor w in \"кот пёс ёж пёс кот\".split():\n    if w in seen:\n        print(\"Первый повтор:\", w)   # Первый повтор: пёс\n        break\n    seen.add(w)\n```\n\nOr remove duplicates from a list while **keeping** the order of first appearance (a plain `list(set(...))` doesn't keep the order):\n\n```python\ndata = [5, 3, 5, 1, 3, 3]\nseen = set()\nresult = []\nfor x in data:\n    if x not in seen:\n        seen.add(x)\n        result.append(x)\nprint(result)   # [5, 3, 1]\n```\n\n### What can be added\nAn element of a set must be **immutable**: a number, a string, a boolean value, a tuple. A tuple is added as **one** element — this is handy for pairs of values, such as coordinates:\n\n```python\ncells = set()\ncells.add((1, 2))\ncells.add((3, 4))\ncells.add((1, 2))     # this pair is already there\nprint(len(cells))     # 2\nprint((3, 4) in cells)  # True\n```\n\nBut a list cannot be added — it is mutable:\n\n```python\ns = set()\ns.add([1, 2])   # TypeError: unhashable type: 'list'\n```\n\nAnother mistake is passing several values to `add()`: `s.add(1, 2)` raises a `TypeError`, the method takes exactly one argument. To add several elements, use `update()`.\n\n## The update() method\n`s.update(collection)` adds **all the elements** of the given collection to the set: a list, a tuple, a string, another set, `range()`. Duplicates, as always, are discarded.\n\n```python\ns = {1, 2}\ns.update([2, 3, 4])\nprint(s)               # {1, 2, 3, 4}\ns.update(range(5, 8))\nprint(s)               # {1, 2, 3, 4, 5, 6, 7}\n```\n\nYou can pass several collections at once, separated by commas:\n\n```python\ntags = set()\ntags.update([\"python\", \"set\"], (\"урок\", \"python\"))\nprint(len(tags))   # 3\n```\n\nThe `update()` method is the same as the `|=` operator from the previous lesson, but it is more convenient because it accepts **any** collections, not just sets:\n\n```python\na = {1, 2}\na |= {3}          # the right side must be a set\na.update([4, 5])  # the right side can also be a list\nprint(a)          # {1, 2, 3, 4, 5}\n```\n\nA typical example is collecting all the distinct words from several lines:\n\n```python\nlines = [\"мама мыла раму\", \"рама была мыта\", \"мама рада\"]\nwords = set()\nfor line in lines:\n    words.update(line.split())\nprint(len(words))   # 7\n```\n\n### A pitfall: update() with a string\nA string is a collection of characters, so `update()` breaks it **into letters**:\n\n```python\ns = {\"кот\"}\ns.update(\"пёс\")\nprint(len(s))     # 4 — 'кот', 'п', 'ё', 'с'\n```\n\nIf you need to add a whole word, use `add(\"пёс\")` or pass a list with one word: `update([\"пёс\"])`.\n\nThe difference between `add()` and `update()` is the same as between `append()` and `extend()` for lists: `add()` puts its argument in as **one** element, `update()` iterates over its argument and puts in **each** of its elements.\n\n## The remove() method\n`s.remove(x)` removes the element `x` from the set. Removal is **by value** — a set has no indexes. If there is no such element, the program stops with a `KeyError`:\n\n```python\ns = {1, 2, 3}\ns.remove(2)\nprint(s)        # {1, 3}\ns.remove(10)    # KeyError: 10\n```\n\nWhen is this useful? When a missing element means a bug in the program's logic, and you want to find out about it right away. If the element may well be missing, check for it before removing:\n\n```python\nstock = {\"хлеб\", \"молоко\", \"сыр\"}\nitem = \"кефир\"\nif item in stock:\n    stock.remove(item)\n    print(\"Продано:\", item)\nelse:\n    print(\"Нет в наличии:\", item)   # Нет в наличии: кефир\n```\n\n### Don't change a set while iterating over it\nIf inside a `for x in s` loop you add or remove elements of `s` itself, Python stops the program with the error `RuntimeError: Set changed size during iteration`. The solution is to iterate over a **copy** in the form of a list:\n\n```python\ns = {1, 2, 3, 4, 5, 6}\nfor x in list(s):       # iterate over the list, change the set\n    if x % 2 == 0:\n        s.remove(x)\nprint(s)   # {1, 3, 5}\n```\n\nAnother option is to collect the elements to be removed in a separate set and subtract it after the loop: `s -= to_remove`.\n\n## The discard() method\n`s.discard(x)` also removes the element `x`, but if the element is missing, it **silently does nothing** — there is no error.\n\n```python\ns = {1, 2, 3}\ns.discard(2)\ns.discard(10)   # 10 isn't there — no harm done\nprint(s)        # {1, 3}\n```\n\nLet's compare the two removal methods:\n\n- `remove(x)` — \"remove `x`, it must be there\"; if it isn't — `KeyError`;\n- `discard(x)` — \"make sure `x` isn't there\"; if it isn't — nothing happens.\n\nBoth return `None`. `discard()` saves you an extra `if x in s:` check and is therefore often more convenient. For example, let's count the distinct letters of a phrase, ignoring spaces and punctuation:\n\n```python\nchars = set(\"Привет, мир!\".lower())\nchars.discard(\" \")\nchars.discard(\",\")\nchars.discard(\"!\")\nchars.discard(\"?\")     # there was no question mark — no error\nprint(len(chars))      # 7 — п, р, и, в, е, т, м\n```\n\nNote: if we removed the punctuation marks with the `remove()` method, the program would crash on `remove(\"?\")`, because there is no question mark in the phrase.\n\n### Example: who is online now\nA program processes events: `+name` — a user logged in, `-name` — logged out. A \"stranger\" logging out must not break the program, so we use `discard()`:\n\n```python\nevents = [\"+anna\", \"+bob\", \"+anna\", \"-carl\", \"-bob\", \"+dan\"]\nonline = set()\nfor e in events:\n    name = e[1:]\n    if e[0] == \"+\":\n        online.add(name)\n    else:\n        online.discard(name)\nitems = list(online)\nitems.sort()\nprint(items)   # ['anna', 'dan']\n```\n\n## The pop() method\n`s.pop()` removes **some** element from the set and **returns** it. Which one exactly is not known in advance: a set has no \"first\" or \"last\" element, unlike a list. That's why, unlike `pop()` for lists, you cannot pass an argument (an index).\n\n```python\ns = {10, 20, 30}\nx = s.pop()\nprint(x in {10, 20, 30})   # True — one of the elements was taken out\nprint(len(s))              # 2\n```\n\nIf the set is empty, `pop()` raises the error `KeyError: 'pop from an empty set'`. So before calling it, check that the set isn't empty — for example, with the loop condition `while s:` (an empty set is false).\n\nWhen is `pop()` useful? When you need to process **all** the elements one by one, emptying the set, and the processing order doesn't matter:\n\n```python\ntasks = {\"помыть посуду\", \"купить хлеб\", \"позвонить бабушке\"}\ndone = 0\nwhile tasks:\n    task = tasks.pop()\n    done += 1\nprint(done)    # 3\nprint(tasks)   # set()\n```\n\nOr compute the sum of the elements by \"taking them out\" one at a time:\n\n```python\nnums = {4, 7, 1}\ntotal = 0\nwhile nums:\n    total += nums.pop()\nprint(total)   # 12\n```\n\n> Don't use pop() if it matters which element is taken out: the order may differ for different data and in different versions of Python.\n\nIf you need, for example, the smallest element, turn the set into a sorted list and take `items[0]`, and then remove it from the set with the `remove()` method:\n\n```python\ns = {5, 1, 9}\nitems = list(s)\nitems.sort()\nsmallest = items[0]\ns.remove(smallest)\nprint(smallest, len(s))   # 1 2\n```\n\n## The clear() method\n`s.clear()` removes **all** the elements — the set becomes empty, `set()`. Importantly, the object stays **the same one**. This matters if several variables refer to the set:\n\n```python\na = {1, 2, 3}\nb = a          # b refers to the same set\na.clear()\nprint(a, b)    # set() set() — one and the same object was cleared\n\nc = {1, 2, 3}\nd = c\nc = set()      # this is not clearing, but a new empty object\nprint(c, d)    # set() {1, 2, 3}\n```\n\nYou have already seen the same behavior with the `clear()` method of lists. Use `clear()` when you need to \"reset\" exactly the existing set, for example an accumulator that is reused in a loop:\n\n```python\ngroups = [\"a b a\", \"c c\", \"d e f d\"]\ncurrent = set()\nfor g in groups:\n    current.clear()\n    current.update(g.split())\n    print(len(current))\n# 2\n# 1\n# 3\n```\n\n## Summary: which method to choose\n- Add one value — `add(x)`.\n- Add all the values from a list, string, tuple — `update(collection)`.\n- Remove a value that must definitely be there — `remove(x)`.\n- Remove a value that may not be there — `discard(x)`.\n- Take out any element to process it — `pop()` (only for a non-empty set).\n- Clear the whole set — `clear()`.\n\n## Common mistakes\n- `s = s.add(x)` — modifying methods return `None`, and the set is lost.\n- `s.add(1, 2)` — `add()` takes exactly one value; for several, use `update()`.\n- `s.update(\"слово\")` adds letters, not the word.\n- `s.remove(x)` for a missing element — `KeyError`; use `discard()` or an `in` check.\n- `s.pop()` on an empty set — `KeyError`; check with `while s:` or `if s:`.\n- Expecting `pop()` to return a particular element.\n- Changing a set inside a `for x in s` loop — iterate over `list(s)` instead.\n- `{}` instead of `set()` for an empty set.\n\n## Summary\n- The methods `add`, `update`, `remove`, `discard`, `clear` change the set in place and return `None`.\n- `pop()` removes and returns an arbitrary element.\n- `add()` — one element, `update()` — all the elements of a collection.\n- `remove()` is strict (an error if the element is missing), `discard()` is lenient.\n- For predictable output: `items = list(s)`, `items.sort()`.",
  "tasks": [
   {
    "q": "A tourist writes down every city they have visited — one per line. They visited some cities several times. Count how many distinct cities they visited. Use an empty set and the add() method.\n\nInput:\nThe first line contains an integer n (from 1 to 50).\nThen n lines follow, each containing a city name (one word).\n\nOutput:\nOne integer — the number of distinct cities.",
    "method": "We create an empty set with set() (not {} — that is not a set) and add each city in a loop with the add() method. Adding a city that is already there changes nothing, so len() at the end gives the number of distinct cities."
   },
   {
    "q": "Several friends listed their favorite movies. Collect all the distinct movies using the update() method and print their number and the titles themselves.\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nThen n lines follow, each containing movie titles (one word each) separated by spaces.\n\nOutput:\nTwo lines: the number of distinct movies; the titles separated by spaces in alphabetical order.",
    "method": "split() returns a list of words, and update() adds all the elements of that list to the set in one call. If we wrote update(input()), the set would get the individual letters of the line. At the end we sort the list of titles for stable output."
   },
   {
    "q": "You are given a set of integers and a number x. If x is in the set, remove it with the remove() method and print «Удалено» (removed), and on the next line the remaining distinct numbers in ascending order (or «Пусто» (empty) if no numbers are left). If x is not in the set, print «Нет элемента x» (no element x), with the number substituted for x.\n\nInput:\nThe first line contains 1 to 30 integers separated by spaces.\nThe second line contains an integer x.\n\nOutput:\nEither two lines: «Удалено» and the remaining numbers separated by spaces in ascending order (or «Пусто»).\nOr one line «Нет элемента x».",
    "method": "remove() raises KeyError if the element is missing, so we first check x in nums. After removal the set may turn out empty — we check this with the condition if nums:. We print the numbers sorted, converting each to a string for join()."
   },
   {
    "q": "Process commands that add and remove numbers in a set. The command «add x» adds the number x, the command «del x» removes it if it is there (if it isn't, nothing happens). Initially the set is empty.\n\nInput:\nThe first line contains an integer n (from 1 to 50) — the number of commands.\nThen n lines follow, each containing a command «add x» or «del x», where x is an integer.\n\nOutput:\nOne line — the numbers remaining in the set separated by spaces in ascending order, or «пусто» (empty) if the set is empty.",
    "method": "We split the command with split() and unpack it into two variables. For «del», discard() is a good fit: it doesn't raise an error if the number is missing — which is exactly what's required. remove() would crash here when removing a missing number."
   },
   {
    "q": "You are given a set of integers, possibly with repeats. Move the distinct numbers into a set, and then \"take them out\" one at a time with the pop() method until the set is empty, counting how many numbers were taken out and their sum.\n\nInput:\nOne line — 1 to 30 integers separated by spaces.\n\nOutput:\nTwo lines: the number of distinct numbers; the sum of the distinct numbers.",
    "method": "pop() removes and returns an arbitrary element. The order doesn't matter to us: neither the count nor the sum depends on the order. The loop while nums: runs while the set is not empty, so pop() is never called on an empty set."
   },
   {
    "q": "A set is changed by commands: «add x» — add a number, «remove x» — remove a number if it is there, «clear» — remove all numbers. After each command, print the current number of elements in the set. Initially the set is empty.\n\nInput:\nThe first line contains an integer n (from 1 to 50).\nThen n lines follow, each containing a command «add x», «remove x» (x is an integer) or «clear».\n\nOutput:\nn lines — the size of the set after each command.",
    "method": "The clear command has no number, so we can't unpack split() into two variables — we work with the list parts. clear() empties the set, add() adds a number (a repeat doesn't change the size), and for removing \"if it's there\" we use discard()."
   },
   {
    "q": "Count how many distinct letters there are in a sentence. Case is ignored (А and а are the same letter), and spaces and the punctuation marks «.», «,», «!», «?», «-» are not counted as letters. Remove them from the set with the discard() method.\n\nInput:\nOne line — a sentence 1 to 200 characters long (letters, spaces and the listed marks).\n\nOutput:\nOne integer — the number of distinct letters.",
    "method": "lower() brings the letters to one case, set() keeps the distinct characters. Then we iterate over a string of the unwanted marks and remove each one with the discard() method: it doesn't raise an error if that mark wasn't in the sentence (remove() would crash)."
   },
   {
    "q": "Remove repeated words, keeping the order of their first appearance.\n\nInput:\nOne line — 1 to 50 words separated by spaces.\n\nOutput:\nOne line — the words without repeats in the order of first appearance, separated by spaces.",
    "method": "The seen set remembers the words already encountered (an in check on a set is fast), and the result list keeps the order. A word gets into the result only if it isn't in seen yet, and is immediately added to seen with the add() method. A plain set() won't do: it loses the order."
   },
   {
    "q": "Find the first word that occurs in the line again (the one whose second copy appears before all others). If there are no repeats, print «Повторов нет» (no repeats).\n\nInput:\nOne line — 1 to 50 words separated by spaces.\n\nOutput:\nOne word — the first repeated word, or «Повторов нет».",
    "method": "We go through the words from left to right and put them into the seen set. As soon as the next word is already in seen, that is the first repeat — we remember it and break out of the loop with break. It's important to check in before add(), otherwise every word would be \"found\" immediately."
   },
   {
    "q": "Keep track of a player's inventory. Initially the player has the items from the first line. Commands: «take X» — take item X; «take_many X Y ...» — take several items; «drop X» — drop item X, and if it isn't there, print «Нет предмета: X» (no item: X); «drop_all» — drop everything.\n\nInput:\nThe first line contains the initial items separated by spaces (1 to 20 words).\nThe second line contains an integer n (from 1 to 30).\nThen n lines follow — commands in the format described.\n\nOutput:\nFirst — one line «Нет предмета: X» for each failed drop command (in the order of the commands). The last line contains the inventory items separated by spaces in alphabetical order, or «Инвентарь пуст» (inventory is empty).",
    "method": "Each command has its own method: take → add(), take_many → update() with the slice parts[1:] (all the words after the command), drop → an in check and remove(), drop_all → clear(). drop needs the check because remove() crashes on a missing element, and we need to print a message."
   }
  ],
  "quiz": [
   {
    "q": "What will this code output: s = {1, 2}; s.add(2); print(len(s))?",
    "o": [
     "3",
     "2",
     "1",
     "An error"
    ],
    "e": "2 is already in the set, so add() changes nothing: there are still two elements."
   },
   {
    "q": "What will s hold after this code: s = {'кот'}; s.update('ёж')?",
    "o": [
     "{'кот', 'ёж'}",
     "{'кот', 'ё', 'ж'}",
     "{'ёж'}",
     "An error"
    ],
    "e": "update() iterates over the string character by character and adds individual letters. To add the whole word, you need add('ёж')."
   },
   {
    "q": "What happens when s = {1, 2}; s.remove(5) is executed?",
    "o": [
     "Nothing, the set doesn't change",
     "The last element is removed",
     "A KeyError",
     "The method returns False"
    ],
    "e": "remove() requires the element to be in the set. If it isn't — KeyError."
   },
   {
    "q": "How does discard(x) differ from remove(x)?",
    "o": [
     "discard() doesn't raise an error if x is not in the set",
     "discard() removes all copies of x",
     "discard() returns the removed element",
     "There is no difference"
    ],
    "e": "Both remove an element by value, but discard() silently does nothing if the element is missing."
   },
   {
    "q": "What will this code output: s = {1, 2, 3}; s = s.add(4); print(s)?",
    "o": [
     "{1, 2, 3, 4}",
     "{4}",
     "An error",
     "None"
    ],
    "e": "add() changes the set in place and returns None. The assignment s = ... stores that None in s."
   },
   {
    "q": "Which element will {10, 20, 30}.pop() return?",
    "o": [
     "Always 10",
     "Always 30",
     "An arbitrary element of the set",
     "An error: an index is required"
    ],
    "e": "A set has no order, so pop() removes and returns some element that is not determined in advance."
   },
   {
    "q": "What happens when set().pop() is called?",
    "o": [
     "It returns None",
     "A KeyError",
     "It returns an empty set",
     "Nothing"
    ],
    "e": "There is nothing to take out of an empty set: pop() raises KeyError: 'pop from an empty set'."
   },
   {
    "q": "a = {1, 2}; b = a; a.clear(). What will print(b) output?",
    "o": [
     "{1, 2}",
     "None",
     "An error",
     "set()"
    ],
    "e": "b refers to the same object as a. clear() empties the object itself, so b is empty too."
   },
   {
    "q": "What will this code output: s = set(); s.add((1, 2)); print(len(s))?",
    "o": [
     "1",
     "2",
     "0",
     "An error"
    ],
    "e": "A tuple is added as one element, so the set contains one pair."
   },
   {
    "q": "How do you add all the elements of the list [3, 4, 5] to the set s?",
    "o": [
     "s.add([3, 4, 5])",
     "s.update([3, 4, 5])",
     "s.add(3, 4, 5)",
     "s = s + [3, 4, 5]"
    ],
    "e": "update() iterates over a collection and adds each element. add() takes exactly one immutable element, and a list cannot be added."
   }
  ]
 }
});
