addTranslations("en", {
 "pyj-9-5": {
  "body": "## List methods: what we already know\nIn the previous lesson you met the methods that **change the contents** of a list: `append()` and `extend()` add elements to the end, `insert()` inserts an element at the desired position, `remove()` and `pop()` delete, and `clear()` empties the whole list. In this lesson we'll look at five methods of a different kind:\n\n- `index()` — find the **position** of an element;\n- `count()` — count **how many times** an element occurs;\n- `sort()` — **order** the elements in ascending or descending order;\n- `reverse()` — **reverse** the list back to front;\n- `copy()` — make a **copy** of the list.\n\nMethods are called with a dot: `list.method(arguments)`. Remember the main rule of a mutable list: some methods **change the list itself in place** (and return nothing useful), while others **leave the list alone** and **return a result**. For today's five methods it looks like this:\n\n- `index()` and `count()` — don't change the list, return a number;\n- `sort()` and `reverse()` — change the list in place, return `None`;\n- `copy()` — doesn't change the list, returns a new list.\n\nKeep this cheat sheet in mind: half of beginners' mistakes with lists come precisely from mixing up \"changes\" and \"returns\".\n\n## The `index()` method\n### What index() does\nThe `index(x)` method returns the **index of the first element** equal to `x`. You've already met a method with the same name on strings — for lists it works the same way, except it searches for a whole element rather than a substring.\n\n```python\ndays = [\"пн\", \"вт\", \"ср\", \"чт\", \"пт\"]\nprint(days.index(\"ср\"))    # 2\nprint(days.index(\"пн\"))    # 0\n\nnums = [7, 3, 9, 3, 5]\nprint(nums.index(3))       # 1 — the first occurrence, even though there's also a 3 at position 3\n```\n\nComparison is done with `==`, so the element must match **entirely**. The string `\"ср\"` won't be found in the list `[\"среда\"]`, and the number `3` won't be found in the list of strings `[\"3\"]`:\n\n```python\nwords = [\"среда\", \"четверг\"]\n# words.index(\"ср\")      -> ValueError: 'ср' is not in list\ndigits = \"1 2 3\".split()\nprint(digits)            # ['1', '2', '3']\nprint(digits.index(\"3\")) # 2\n# digits.index(3)        -> ValueError: 3 is not in list\n```\n\n### If the element is missing — an error\nUnlike the string method `find()`, lists have **no** method that would return `-1`. If the element isn't in the list, `index()` raises a `ValueError` and the program stops. That's why you usually check for presence with the `in` operator before searching:\n\n```python\ncolors = [\"красный\", \"зелёный\", \"синий\"]\nc = \"жёлтый\"\nif c in colors:\n    print(colors.index(c))\nelse:\n    print(\"Нет такого цвета\")\n# Нет такого цвета\n```\n\n### Searching from a given position\n`index()` has optional arguments `start` and `stop`, like the string method `find()`: `index(x, start)` searches starting from index `start`, and `index(x, start, stop)` searches the section from `start` to `stop` (not including `stop`). The returned index is still counted **from the beginning of the list**:\n\n```python\na = [5, 1, 5, 2, 5]\nprint(a.index(5))        # 0\nprint(a.index(5, 1))     # 2 — search starting from position 1\nprint(a.index(5, 3))     # 4\n# a.index(5, 1, 2)       -> ValueError: there's no 5 in the section [1:2]\n```\n\nWith `start` you can find **all** positions of an element: once you've found the first one, search further from the next position, as long as the element still occurs in the remaining part of the list.\n\n```python\na = [5, 1, 5, 2, 5]\npos = -1\nwhile 5 in a[pos + 1:]:\n    pos = a.index(5, pos + 1)\n    print(pos, end=\" \")\nprint()\n# 0 2 4\n```\n\n> index() returns only the first occurrence; to find the next one, pass start = the found index + 1.\n\n## The `count()` method\n### Counting occurrences\nThe `count(x)` method returns **how many times** the value `x` occurs in the list. If it never occurs, `0` is returned — there's no error:\n\n```python\nvotes = [\"да\", \"нет\", \"да\", \"да\", \"воздержался\"]\nprint(votes.count(\"да\"))       # 3\nprint(votes.count(\"нет\"))      # 1\nprint(votes.count(\"может\"))    # 0\n```\n\nLike `index()`, the method compares whole elements with `==`. That's why `count()` on a list and on a string answer different questions: the string one counts substrings, the list one counts elements.\n\n```python\nprint(\"банан\".count(\"а\"))            # 2 — letters in a string\nprint([\"банан\", \"а\"].count(\"а\"))     # 1 — elements of a list\n```\n\n### count() instead of a loop\nPreviously, to count matching elements, you wrote a loop with a counter. If you need to count a **specific value**, `count()` does the same thing in one line:\n\n```python\nmarks = [5, 4, 5, 3, 5, 4]\n\n# by hand\nfives = 0\nfor m in marks:\n    if m == 5:\n        fives += 1\nprint(fives)              # 3\n\n# with the method\nprint(marks.count(5))     # 3\n```\n\nBut if the condition is more complex than \"equals a certain value\" (for example, \"greater than 3\" or \"even\"), `count()` won't help — you need a loop.\n\n### count() vs. in\nThe check \"is the element there\" can be written as `a.count(x) > 0`, but it's better to use `x in a`: it's shorter, clearer, and faster, because `in` stops at the first element found, while `count()` always goes through the whole list.\n\n### Frequencies of all values\nA common task is to find out, for each distinct value, how many times it occurs. First let's collect a list of distinct values, then count each one:\n\n```python\nfruits = [\"яблоко\", \"груша\", \"яблоко\", \"слива\", \"груша\", \"яблоко\"]\nunique = []\nfor f in fruits:\n    if f not in unique:\n        unique.append(f)\nfor f in unique:\n    print(f, fruits.count(f))\n# яблоко 3\n# груша 2\n# слива 1\n```\n\n## The `sort()` method\n### Sorting in ascending order\nThe `sort()` method **orders the elements of a list in place**: after the call, the list itself becomes sorted. By default — in ascending order:\n\n```python\nnums = [5, 2, 9, 1, 7]\nnums.sort()\nprint(nums)          # [1, 2, 5, 7, 9]\n\nwords = [\"груша\", \"арбуз\", \"вишня\", \"банан\"]\nwords.sort()\nprint(words)         # ['арбуз', 'банан', 'вишня', 'груша']\n```\n\nNumbers are compared by magnitude, strings **character by character**, as with the comparison operators `<` and `>` that you already know: first the first characters, if they're equal — the second ones, and so on.\n\n### Sorting in descending order: reverse=True\nTo sort in reverse order, pass the keyword argument `reverse=True`:\n\n```python\nnums = [5, 2, 9, 1, 7]\nnums.sort(reverse=True)\nprint(nums)          # [9, 7, 5, 2, 1]\n```\n\nThe argument is written exactly like this — a name, an `=` sign, and a value, like `sep=` and `end=` in `print()`.\n\n### sort() returns None\nThe most common mistake is saving the \"result\" of sorting in a variable:\n\n```python\nnums = [3, 1, 2]\nresult = nums.sort()\nprint(result)        # None\nprint(nums)          # [1, 2, 3]\n\nnums = nums.sort()   # MISTAKE: now nums is None, the list is lost\nprint(nums)          # None\n```\n\n`sort()` returns nothing (more precisely, it returns `None`); its job is to change the list. The right way is to call it on its own line: `nums.sort()`, and then use `nums`.\n\n### Numeric strings are sorted as strings\nElements obtained with `input().split()` are strings. Strings are compared character by character, so `\"10\"` ends up **before** `\"9\"` (the character `\"1\"` is less than the character `\"9\"`):\n\n```python\nparts = \"10 9 100 2\".split()\nparts.sort()\nprint(parts)         # ['10', '100', '2', '9'] — not what we expected!\n\nnums = []\nfor p in \"10 9 100 2\".split():\n    nums.append(int(p))\nnums.sort()\nprint(nums)          # [2, 9, 10, 100]\n```\n\n> Before sorting numbers from input, convert the elements to int or float.\n\n### Letter case and the letter ё\nStrings are compared by character codes. Uppercase letters have smaller codes than lowercase ones, so uppercase letters come first: `[\"банан\", \"Яблоко\"]` becomes `[\"Яблоко\", \"банан\"]` after sorting. In addition, the Russian letter `ё` is placed after all the other lowercase Russian letters in the character table, so the word «ёж» ends up after «яблоко». If you need an order that ignores case, the easiest way is to convert all words to the same case beforehand with the `lower()` method.\n\n```python\nwords = [\"банан\", \"Яблоко\", \"арбуз\"]\nwords.sort()\nprint(words)         # ['Яблоко', 'арбуз', 'банан']\n```\n\n### Incomparable elements\nYou can only sort elements that can be compared with each other. A list of numbers and strings raises an error:\n\n```python\nmixed = [3, \"a\", 1]\n# mixed.sort()       -> TypeError: '<' not supported between instances of 'str' and 'int'\n```\n\nAt the same time, `int` and `float` compare with each other just fine: `[2.5, 1, 3]` sorts into `[1, 2.5, 3]`.\n\n### Sorting nested lists\nLists can be compared too — element by element, just as strings are compared character by character: first the first elements, if they're equal — the second ones. So a list of pairs is sorted by the first element, and when those are equal — by the second:\n\n```python\npairs = [[3, \"в\"], [1, \"б\"], [3, \"а\"]]\npairs.sort()\nprint(pairs)         # [[1, 'б'], [3, 'а'], [3, 'в']]\n```\n\n## The `reverse()` method\n### Reversing in place\nThe `reverse()` method rearranges the elements **in reverse order**, also in place and also returning `None`:\n\n```python\na = [1, 2, 3, 4]\na.reverse()\nprint(a)             # [4, 3, 2, 1]\n\nletters = [\"в\", \"а\", \"б\"]\nletters.reverse()\nprint(letters)       # ['б', 'а', 'в'] — this is not sorting!\n```\n\nNote: `reverse()` **doesn't sort** in descending order; it simply flips the current order. To get descending order, you need `sort(reverse=True)` — or `sort()` followed by `reverse()`.\n\n### reverse() or the slice [::-1]\nYou can also reverse a list with the slice `a[::-1]`, which you know from strings. There's an important difference:\n\n- `a.reverse()` changes **the list** `a` **itself** and returns nothing;\n- `a[::-1]` creates a **new** reversed list, and `a` stays the same.\n\n```python\na = [1, 2, 3]\nb = a[::-1]\nprint(a, b)          # [1, 2, 3] [3, 2, 1]\n\na.reverse()\nprint(a)             # [3, 2, 1]\n```\n\nIf you'll still need the original order, use the slice. If not, use `reverse()`: it doesn't spend memory on a second list.\n\n### You can't assign the reversed list\nThe mistake is the same as with `sort()`: `a = a.reverse()` turns `a` into `None`. And strings have no `reverse()` method at all — a string is reversed with the slice `s[::-1]`.\n\n## The `copy()` method\n### Why you need a copy\nYou already know that the assignment `b = a` **doesn't copy** a list: both variables point to the same object, and a change made through `b` is visible through `a`. This is especially treacherous combined with in-place methods:\n\n```python\na = [3, 1, 2]\nb = a\nb.sort()\nprint(a)             # [1, 2, 3] — the original list is sorted too!\n```\n\nThe `copy()` method returns a **new list** with the same elements. It's the third way to copy a list, alongside the slice `a[:]` and the function `list(a)` — all three give the same result, but `copy()` is the most readable: it literally says \"copy\".\n\n```python\na = [3, 1, 2]\nb = a.copy()\nb.sort()\nprint(a)             # [3, 1, 2] — the original is untouched\nprint(b)             # [1, 2, 3]\nprint(a == b)        # False\nprint(a is b)        # False — these are different objects\n```\n\nA typical technique: **keep the original order** and sort a copy:\n\n```python\nscores = [70, 95, 80]\nranked = scores.copy()\nranked.sort(reverse=True)\nprint(\"Как вводили:\", scores)    # Как вводили: [70, 95, 80]\nprint(\"По убыванию:\", ranked)    # По убыванию: [95, 80, 70]\n```\n\nAnother technique is checking whether a list is sorted: copy it, sort the copy, and compare it with the original.\n\n```python\na = [1, 3, 2]\nb = a.copy()\nb.sort()\nprint(a == b)        # False — the list wasn't sorted\n```\n\n### copy() is a shallow copy\nLike the slice `a[:]`, the `copy()` method makes a **shallow** copy: only the outer list is copied, and nested lists remain shared.\n\n```python\ngrid = [[1, 2], [3, 4]]\ng2 = grid.copy()\ng2[0].append(99)\nprint(grid)          # [[1, 2, 99], [3, 4]] — the inner list is shared!\ng2.append([5])\nprint(grid)          # [[1, 2, 99], [3, 4]] — but the outer one is separate\n```\n\nTo copy a two-dimensional list completely, copy each row:\n\n```python\ngrid = [[1, 2], [3, 4]]\nfull = []\nfor row in grid:\n    full.append(row.copy())\nfull[0][0] = 100\nprint(grid)          # [[1, 2], [3, 4]]\nprint(full)          # [[100, 2], [3, 4]]\n```\n\n## Methods together: a small example\nThe program reads grades and prints them in ascending order, the number of fives, and the position of the first two in the original list:\n\n```python\nmarks = []\nfor p in \"4 5 2 5 3 2\".split():\n    marks.append(int(p))\n\nordered = marks.copy()\nordered.sort()\nprint(ordered)                 # [2, 2, 3, 4, 5, 5]\nprint(marks.count(5))          # 2\nif 2 in marks:\n    print(marks.index(2))      # 2\n```\n\n## Common mistakes\n- `a = a.sort()` or `a = a.reverse()` — these methods return `None`, and the list is lost.\n- Calling `index()` without an `in` check — if the element is missing, you get a `ValueError`.\n- Sorting strings of digits and expecting numeric order: `\"10\"` < `\"9\"`.\n- Confusing `reverse()` with sorting in descending order: `reverse()` only flips the current order.\n- Sorting or reversing a list whose original order you still need — make a `copy()` first.\n- Thinking that `copy()` also copies nested lists — the copy is shallow.\n\n## Summary\n- `index(x)` — the position of the first occurrence, `ValueError` if absent; `index(x, start)` searches further.\n- `count(x)` — how many times `x` occurs, `0` if never.\n- `sort()` — sorts in place in ascending order, `sort(reverse=True)` — in descending order.\n- `reverse()` — reverses in place; the slice `[::-1]` gives a new list.\n- `copy()` — a new (shallow) copy, the same as `a[:]` and `list(a)`.",
  "tasks": [
   {
    "q": "Find the position (index) of the first occurrence of a word in a list using the index() method. If the word isn't in the list, print «Нет» (no).\n\nInput:\nThe first line contains from 1 to 20 words separated by spaces.\nThe second line contains one word.\n\nOutput:\nA single line — the index of the first occurrence of the word (numbered from 0) or the word «Нет».",
    "method": "The index() method returns the index of the first element equal to w. If there is no such element, index() raises a ValueError, so first check for presence with the in operator."
   },
   {
    "q": "Count how many times a given number occurs in a list using the count() method.\n\nInput:\nThe first line contains from 1 to 30 integers separated by spaces.\nThe second line contains one integer x.\n\nOutput:\nA single integer — how many times x occurs in the list (0 if it never does).",
    "method": "Convert the elements to int so that numbers are compared rather than strings (otherwise \"05\" and \"5\" would be different). The count() method returns the number of elements equal to x, and 0 if there are none — there will be no error."
   },
   {
    "q": "Sort numbers in ascending order with the sort() method and print them separated by spaces.\n\nInput:\nA single line — from 1 to 30 integers separated by spaces (each from -1000 to 1000).\n\nOutput:\nA single line — the same numbers in ascending order, separated by spaces.",
    "method": "Be sure to convert the elements to int: strings are sorted character by character, and \"10\" would end up before \"9\". The sort() method changes the list in place and returns None, so call it on its own line and then print nums."
   },
   {
    "q": "Sort words in reverse alphabetical order (descending) and print them separated by spaces. All words are written in lowercase letters of a single alphabet, without the letter «ё».\n\nInput:\nA single line — from 1 to 20 words separated by spaces.\n\nOutput:\nA single line — the words in descending order, separated by spaces.",
    "method": "The argument reverse=True makes sort() order the elements in descending order. Words are compared character by character. The list of words can be joined right away with the join() method."
   },
   {
    "q": "Reverse a list with the reverse() method and print the elements separated by spaces. No sorting is needed — just flip the order.\n\nInput:\nA single line — from 1 to 20 words separated by spaces.\n\nOutput:\nA single line — the same words in reverse order, separated by spaces.",
    "method": "reverse() rearranges the elements in reverse order in place and returns None. You must not write words = words.reverse() — the list would be lost. This isn't sorting: the order is simply flipped."
   },
   {
    "q": "Print the numbers twice: on the first line in the original order, on the second in ascending order. To do this, make a copy of the list with the copy() method and sort the copy.\n\nInput:\nA single line — from 1 to 20 integers separated by spaces.\n\nOutput:\nTwo lines: the numbers in the original order separated by spaces; the same numbers in ascending order separated by spaces.",
    "method": "If you write ordered = nums, both variables will point to the same list, and sort() will spoil the original order. copy() creates a new list, so sorting the copy doesn't touch the original."
   },
   {
    "q": "Check whether the numbers are in non-decreasing order (each next one is not less than the previous one). Use copy() and sort(): sort a copy and compare it with the original list.\n\nInput:\nA single line — from 1 to 30 integers separated by spaces.\n\nOutput:\nA single line — «Да» (yes) if the numbers are already in non-decreasing order, otherwise «Нет» (no).",
    "method": "If the list is already sorted, its sorted copy will match it element by element, and the comparison == will give True. The copy is needed so as not to change the original list before the comparison."
   },
   {
    "q": "Participants received scores. Determine what place the participant with score s took, if places are assigned in descending order of scores: the highest score gets 1st place. With equal scores, a participant gets the best (smallest) possible place. It is guaranteed that the score s is in the list.\n\nInput:\nThe first line contains from 1 to 30 integers separated by spaces (participants' scores, from 0 to 100).\nThe second line contains an integer s.\n\nOutput:\nA single integer — the place of the participant with score s.",
    "method": "Sort the scores in descending order: now the best one corresponds to index 0. index(s) finds the first occurrence of s — that's exactly the best place among equal scores. Add 1, because places are counted from one, while indices are counted from zero."
   },
   {
    "q": "Find all positions at which a given word occurs in a list, using the index() method with the start argument. If the word isn't there, print -1.\n\nInput:\nThe first line contains from 1 to 30 words separated by spaces.\nThe second line contains one word.\n\nOutput:\nA single line — the indices of all occurrences of the word in ascending order, separated by spaces, or -1 if the word isn't in the list.",
    "method": "Start with pos = -1 and each time search for the word starting from the next position: words.index(w, pos + 1). The loop continues as long as the word is still present in the remaining part of the list, words[pos + 1:]. The returned index is counted from the beginning of the list, not from start."
   },
   {
    "q": "Build a frequency table: for each distinct number, print how many times it occurs. The numbers in the table must be in ascending order.\n\nInput:\nA single line — from 1 to 30 integers separated by spaces.\n\nOutput:\nFor each distinct number in ascending order — a separate line of the form «number: count».",
    "method": "First collect the distinct values: add a number to unique only if it isn't there yet. Then sort unique with the sort() method and, for each value, count its occurrences in the original list with the count() method."
   }
  ],
  "quiz": [
   {
    "q": "What will this code print?\na = [4, 7, 4, 9]\nprint(a.index(4))",
    "o": [
     "2",
     "0",
     "[0, 2]",
     "1"
    ],
    "e": "index() returns the index of the first occurrence — 0."
   },
   {
    "q": "What happens when you call [1, 2, 3].index(5)?",
    "o": [
     "It returns -1",
     "It returns None",
     "A ValueError",
     "It returns 0"
    ],
    "e": "Lists have no equivalent of find(): if the element is missing, index() raises a ValueError."
   },
   {
    "q": "What will this code print?\nvotes = ['да', 'нет', 'да']\nprint(votes.count('может'))",
    "o": [
     "A ValueError",
     "None",
     "-1",
     "0"
    ],
    "e": "count() returns 0 if the element never occurs — without an error."
   },
   {
    "q": "What will this code print?\na = [3, 1, 2]\nb = a.sort()\nprint(b)",
    "o": [
     "None",
     "[1, 2, 3]",
     "[3, 1, 2]",
     "Error"
    ],
    "e": "sort() sorts the list in place and returns None, so b gets None."
   },
   {
    "q": "How do you sort the list nums in descending order?",
    "o": [
     "nums.sort(-1)",
     "nums.reverse()",
     "nums.sort(reverse=True)",
     "nums.sort(down=True)"
    ],
    "e": "Sorting in descending order uses the keyword argument reverse=True. reverse() only flips the current order."
   },
   {
    "q": "What will this code print?\nparts = ['10', '9', '2']\nparts.sort()\nprint(parts)",
    "o": [
     "['2', '9', '10']",
     "['10', '2', '9']",
     "['9', '2', '10']",
     "['10', '9', '2']"
    ],
    "e": "Strings are compared character by character: '1' < '2' < '9', so '10' comes first."
   },
   {
    "q": "What will this code print?\na = ['в', 'а', 'б']\na.reverse()\nprint(a)",
    "o": [
     "['а', 'б', 'в']",
     "['в', 'б', 'а']",
     "['б', 'а', 'в']",
     "['в', 'а', 'б']"
    ],
    "e": "reverse() doesn't sort; it flips the current order: в, а, б → б, а, в."
   },
   {
    "q": "How does a[::-1] differ from a.reverse()?",
    "o": [
     "The slice creates a new list, while reverse() changes a itself",
     "No difference",
     "reverse() creates a new list, while the slice changes a",
     "The slice works only for strings"
    ],
    "e": "The slice [::-1] returns a new reversed list, and the original stays the same; reverse() changes the list in place."
   },
   {
    "q": "What will this code print?\na = [3, 1, 2]\nb = a.copy()\nb.sort()\nprint(a)",
    "o": [
     "[1, 2, 3]",
     "None",
     "[3, 2, 1]",
     "[3, 1, 2]"
    ],
    "e": "copy() creates a new list, so sorting b doesn't affect a."
   },
   {
    "q": "What will this code print?\ng = [[1], [2]]\nh = g.copy()\nh[0].append(5)\nprint(g)",
    "o": [
     "[[1], [2]]",
     "[[1, 5], [2]]",
     "[[1], [2], 5]",
     "Error"
    ],
    "e": "copy() makes a shallow copy: the nested lists are shared, so the change to h[0] is also visible in g."
   }
  ]
 },
 "pyj-10-1": {
  "body": "## What a `tuple` is\nA **tuple** (type `tuple`) is an ordered sequence of values that **cannot be changed** after it's created. In terms of reading, a tuple is very similar to a list: elements have indices, negative indices and slices work, as do the `len()` function and iteration with a `for` loop. The main difference is immutability: in a tuple you can't replace, add, or remove an element.\n\n```python\npoint = (3, 4)\nprint(point)          # (3, 4)\nprint(type(point))    # <class 'tuple'>\nprint(len(point))     # 2\n```\n\nWhen printed, a tuple is shown in **parentheses**, while a list is shown in square brackets. Strings inside are shown in single quotes, just like in a list.\n\n### Why we need a \"list that can't be changed\"\nImmutability isn't a drawback but a guarantee. Remember the lesson on copying lists: if two variables refer to the same list, a change made through one is visible through the other, and such bugs are hard to track down. With a tuple this is impossible — nobody can spoil it, either by accident or on purpose.\n\nThat's why a tuple is chosen for data that by its nature **shouldn't change**:\n\n- the coordinates of a point `(x, y)`;\n- a date `(year, month, day)`;\n- a color `(red, green, blue)`;\n- the names of the days of the week or months;\n- a record about a person: `(\"Анна\", 25, \"Москва\")`.\n\nThere's also a convention about meaning. A list usually stores **many homogeneous** elements whose number changes (grades, purchases, messages). A tuple is a **fixed set** of values where position matters: in the tuple `(\"Анна\", 25, \"Москва\")`, position 0 is always the name, position 1 the age, and position 2 the city.\n\n### A tuple can't be changed\nTrying to replace an element raises a `TypeError`, and a tuple simply has no `append()`, `insert()`, `remove()`, `pop()`, `sort()`, or `reverse()` methods:\n\n```python\nt = (1, 2, 3)\n# t[0] = 10     -> TypeError: 'tuple' object does not support item assignment\n# t.append(4)   -> AttributeError: 'tuple' object has no attribute 'append'\n# del t[0]      -> TypeError: 'tuple' object doesn't support item deletion\n```\n\nHowever, the **variable** can be reassigned to another tuple — it's the object itself that's immutable, not the name:\n\n```python\nt = (1, 2, 3)\nt = (10, 20)     # the variable t now points to a new tuple\nprint(t)         # (10, 20)\n```\n\nA detailed comparison of lists and tuples awaits you in the next lesson; for now, let's learn to create tuples and read data from them.\n\n## Creating tuples\n### Parentheses\nThe most familiar way is to list the elements separated by commas in parentheses:\n\n```python\ncolors = (\"red\", \"green\", \"blue\")\nperson = (\"Анна\", 25, \"Москва\")\nmixed = (1, \"два\", 3.0, True, None)\nprint(colors)    # ('red', 'green', 'blue')\nprint(person)    # ('Анна', 25, 'Москва')\nprint(mixed)     # (1, 'два', 3.0, True, None)\n```\n\nAs in a list, a tuple can hold values of any types mixed together, and values can repeat.\n\n### The comma creates a tuple\nAn important feature of the syntax: a tuple is formed by **commas**, while parentheses only group. That's why parentheses can often be omitted:\n\n```python\nt = 1, 2, 3\nprint(t)          # (1, 2, 3)\nprint(type(t))    # <class 'tuple'>\n```\n\nBy the way, this is exactly what happened in the multiple assignment `a, b = 1, 2` that you already know: the tuple `(1, 2)` is built on the right, and then its values are distributed among the variables. This mechanism — unpacking — will be covered in detail in the next lesson.\n\nParentheses are required when the code would be ambiguous without them. For example, inside `print()` a comma separates arguments:\n\n```python\nprint(1, 2)       # 1 2      — two separate values\nprint((1, 2))     # (1, 2)   — one tuple\n```\n\n> Readability matters more than brevity: in your own code, write tuples in parentheses.\n\n### An empty tuple\nAn empty tuple is a pair of parentheses `()` or a call to `tuple()` with no arguments:\n\n```python\nempty = ()\nalso_empty = tuple()\nprint(empty, also_empty)   # () ()\nprint(len(empty))          # 0\nprint(bool(empty))         # False\nprint(bool((0, 0)))        # True\n```\n\nLike an empty string and an empty list, an empty tuple is considered falsy, and any non-empty one truthy.\n\n### The tuple() function\nThe `tuple()` function turns any sequence you can iterate over with a `for` loop into a tuple: a string, a list, a `range()`.\n\n```python\nprint(tuple([10, 20, 30]))    # (10, 20, 30)\nprint(tuple(\"кот\"))           # ('к', 'о', 'т')\nprint(tuple(range(1, 6)))     # (1, 2, 3, 4, 5)\n```\n\nThis is the main way to get a tuple from input: `input().split()` returns a list, and `tuple()` turns it into a tuple.\n\n```python\nwords = tuple(input().split())   # input: зима весна лето осень\nprint(words)    # ('зима', 'весна', 'лето', 'осень')\n```\n\nIf the elements first need to be converted to numbers, it's convenient to collect them into a list with `append()` (after all, a tuple can't be extended) and turn it into a tuple at the end:\n\n```python\nnums = []\nfor p in \"5 8 2\".split():\n    nums.append(int(p))\nnums = tuple(nums)\nprint(nums)     # (5, 8, 2)\n```\n\nThe reverse conversion is done by `list()`: `list((1, 2))` gives `[1, 2]`. This is what you do when the data of a tuple does need to change: turn it into a list, change it, and turn it back if necessary.\n\n### New tuples from old ones: + and *\nYou can't change a tuple, but you can **build a new one** from it. The `+` and `*` operators work as they do for strings and lists and always create a new tuple:\n\n```python\na = (1, 2)\nb = (3, 4)\nprint(a + b)      # (1, 2, 3, 4)\nprint(a * 3)      # (1, 2, 1, 2, 1, 2)\nprint(a)          # (1, 2) — the original tuple didn't change\n```\n\n## Single-element tuples\nThis is where beginners make mistakes most often. Since the comma creates a tuple, parentheses around a single value **don't create** a tuple — it's just a value in parentheses, as in the arithmetic `(2 + 3) * 4`.\n\n```python\na = (5)\nb = (5,)\nc = 5,\nprint(type(a))   # <class 'int'> — just a number\nprint(type(b))   # <class 'tuple'>\nprint(type(c))   # <class 'tuple'>\nprint(b)         # (5,)\n```\n\nThe comma after the single element is mandatory. Python itself prints such a tuple with a comma: `(5,)`. With strings the mistake is especially treacherous, because the program doesn't crash but silently works incorrectly:\n\n```python\nnames = (\"Анна\")\nprint(len(names))     # 4 — this is a string of four letters!\nnames = (\"Анна\",)\nprint(len(names))     # 1 — a tuple of one name\nfor x in (\"Анна\"):\n    print(x, end=\" \")\nprint()               # А н н а — we iterated over the letters of a string\n```\n\nThe same rule applies to slices: a slice of one element is a single-element tuple:\n\n```python\nt = (10, 20, 30)\nprint(t[1])       # 20    — an element\nprint(t[1:2])     # (20,) — a tuple of one element\n```\n\n> A tuple of one element is (x,) with a comma. Without the comma, (x) is just x.\n\nA trailing comma is also allowed in longer tuples: `(1, 2, 3,)` is the same as `(1, 2, 3)`. And `tuple(\"a\")` gives `('a',)`, because a one-character string is iterated into a single element.\n\n## Indexing\nAccessing tuple elements works the same way as for strings and lists: the index is given in square brackets, numbering starts **at zero**, and negative indices count **from the end**.\n\n```python\ndays = (\"пн\", \"вт\", \"ср\", \"чт\", \"пт\", \"сб\", \"вс\")\nprint(days[0])              # пн\nprint(days[4])              # пт\nprint(days[-1])             # вс\nprint(days[-2])             # сб\nprint(days[len(days) - 1])  # вс\n```\n\nNote: a tuple is created with parentheses, but elements are still accessed with **square brackets** — `days[0]`, not `days(0)`. Python would understand the version with parentheses as an attempt to call the tuple like a function and raise `TypeError: 'tuple' object is not callable`.\n\nAn index outside the tuple raises an `IndexError`:\n\n```python\nt = (\"a\", \"b\")\n# print(t[5])     -> IndexError: tuple index out of range\n```\n\n### A tuple as a lookup table\nA very handy technique is to store names in a tuple and access them by number. The user enters a month number starting from 1, while indices start from 0, so we subtract one:\n\n```python\nMONTHS = (\"январь\", \"февраль\", \"март\", \"апрель\", \"май\", \"июнь\",\n          \"июль\", \"август\", \"сентябрь\", \"октябрь\", \"ноябрь\", \"декабрь\")\nn = 3\nprint(MONTHS[n - 1])   # март\n```\n\nThe name `MONTHS` is written in capital letters, as is customary for constants — and a tuple makes a good immutable constant. A long tuple can be continued on a new line inside the parentheses.\n\n### Nested tuples\nAn element of a tuple can be another tuple. The first index selects the inner tuple, the second an element inside it, just like with nested lists:\n\n```python\npoints = ((0, 0), (3, 4), (-1, 2))\nprint(points[1])        # (3, 4)\nprint(points[1][0])     # 3  — x of the second point\nprint(points[-1][1])    # 2  — y of the last point\nprint(len(points))      # 3\n```\n\n## Slices\nThe slice `t[start:stop:step]` returns a **new tuple** of the selected elements. The rules are exactly the same as for strings and lists: `stop` isn't included, any part can be omitted, and the step can be negative.\n\n```python\nt = (10, 20, 30, 40, 50, 60)\nprint(t[1:4])     # (20, 30, 40)\nprint(t[:3])      # (10, 20, 30)\nprint(t[3:])      # (40, 50, 60)\nprint(t[-2:])     # (50, 60)\nprint(t[::2])     # (10, 30, 50)\nprint(t[1::2])    # (20, 40, 60)\nprint(t[::-1])    # (60, 50, 40, 30, 20, 10)\nprint(t[10:20])   # () — a slice beyond the bounds doesn't raise an error\n```\n\nA slice of a tuple is always a tuple, and a slice of a list is always a list. A slice doesn't change the original tuple (it can't be changed anyway), so `t[::-1]` is the only way to \"reverse\" a tuple: it has no `reverse()` method.\n\nSlices help you \"change\" a tuple by assembling a new one from pieces of the old one:\n\n```python\nt = (1, 2, 3, 4)\nt = t[:1] + (99,) + t[2:]\nprint(t)          # (1, 99, 3, 4) — replaced the element at index 1\n```\n\nNotice the `(99,)` — you can only add a tuple to a tuple, so we wrap a single number in a single-element tuple. The expression `t[:1] + 99` raises a `TypeError`.\n\n## Iterating over tuples\n### Iterating over elements\nA tuple is iterated over with a `for` loop just like a string or a list: the loop variable takes the value of each element in turn.\n\n```python\ncolors = (\"красный\", \"зелёный\", \"синий\")\nfor c in colors:\n    print(c)\n# красный\n# зелёный\n# синий\n```\n\nTogether with an accumulator variable, iteration lets you compute a sum, find the largest value, or count matching elements:\n\n```python\ntemps = (12, -3, 7, 0, 15)\ntotal = 0\nbest = temps[0]\nfor t in temps:\n    total += t\n    if t > best:\n        best = t\nprint(total)    # 31\nprint(best)     # 15\n```\n\n### Iterating with indices\nIf you need not only the element but also its number, iterate over the indices with `range(len(t))`:\n\n```python\nnames = (\"Анна\", \"Борис\", \"Вера\")\nfor i in range(len(names)):\n    print(f\"{i + 1}. {names[i]}\")\n# 1. Анна\n# 2. Борис\n# 3. Вера\n```\n\nIterating over indices is also convenient for **two tuples of the same length**, where elements with the same index are related in meaning:\n\n```python\ndays = (\"пн\", \"вт\", \"ср\")\ntemps = (5, 8, 3)\nfor i in range(len(days)):\n    print(days[i], temps[i])\n# пн 5\n# вт 8\n# ср 3\n```\n\n### Iterating over nested tuples\nA loop element can be an inner tuple — we access its parts by index:\n\n```python\npoints = ((1, 2), (3, 4), (5, 6))\nfor p in points:\n    print(p[0] + p[1])\n# 3\n# 7\n# 11\n```\n\nYou can iterate over a tuple \"backwards\" with a slice: `for x in t[::-1]:`. But you can't change a tuple inside a loop — if the result needs to change, accumulate it in a list.\n\n## Common mistakes\n- Forgetting the comma in a single-element tuple: `(\"Анна\")` is a string, `(\"Анна\",)` is a tuple.\n- Trying to change an element: `t[0] = 1` gives a `TypeError`. Build a new tuple or work with a list.\n- Accessing an element with parentheses: `t(0)` instead of `t[0]`.\n- Expecting `t[1:2]` to return an element — a slice returns the tuple `(20,)`.\n- Confusing `print(1, 2)` and `print((1, 2))`.\n- Adding a number to a tuple: `t + 5` is an error; you need `t + (5,)`.\n\n## Summary\n- A `tuple` is an ordered **immutable** sequence; it's printed in parentheses.\n- Creation: `(1, 2, 3)`, `1, 2, 3`, `()`, `tuple(sequence)`.\n- A single-element tuple must have a comma: `(x,)`.\n- Indices and negative indices work as in lists; elements are accessed with square brackets.\n- Slices return a new tuple; `t[::-1]` is a reversed copy.\n- Iteration — `for x in t` or `for i in range(len(t))`.",
  "tasks": [
   {
    "q": "Turn a line of words into a tuple using the tuple() function and print it with print().\n\nInput:\nA single line — from 1 to 10 words separated by spaces.\n\nOutput:\nA single line — the tuple of words in the form print() displays it.\n\nExample: for the input «кот», the program prints ('кот',).",
    "method": "split() returns a list of words, and tuple() turns it into a tuple. print() shows a tuple in parentheses and strings in single quotes. If there's only one word, Python prints it with a comma: ('word',)."
   },
   {
    "q": "Create a tuple of numbers and print its first and last elements.\n\nInput:\nA single line — from 1 to 20 integers separated by spaces.\n\nOutput:\nA single line — the first and last elements of the tuple separated by a space.",
    "method": "The first element has index 0, the last one index -1 (negative indices count from the end). If there's only one element, it is both the first and the last."
   },
   {
    "q": "Create a single-element tuple from the entered word and print the tuple itself, its length, and its type — each on a separate line.\n\nInput:\nA single line — one word.\n\nOutput:\nThree lines: the tuple in the form print() displays it; the length of the tuple; the result of type() for the tuple.\n\nExample: for the input «кот», the program prints ('кот',), then 1, then <class 'tuple'>.",
    "method": "A tuple of one element must be written with a comma: (w,). Without the comma, (w) is just a string in parentheses: its length would equal the number of letters, and its type would be str."
   },
   {
    "q": "Print a slice of a tuple from element number i to element number j inclusive (numbered from 0).\n\nInput:\nThe first line contains from 1 to 20 words separated by spaces.\nThe second line contains two integers i and j separated by a space (0 ≤ i ≤ j < the number of words).\n\nOutput:\nA single line — the tuple of the selected elements in the form print() displays it.\n\nExample: for the words «пн вт ср» and the numbers 0 2, the program prints ('пн', 'вт', 'ср').",
    "method": "The slice t[start:stop] doesn't include stop, so for element j to be included in the result, we write t[i:j + 1]. A slice of a tuple is again a tuple; if it has one element, it's printed with a comma."
   },
   {
    "q": "Print two lines: the elements of the tuple with even indices (0, 2, 4, …) and all the elements of the tuple in reverse order. Use slices with a step.\n\nInput:\nA single line — from 1 to 20 words separated by spaces.\n\nOutput:\nTwo lines: the elements with even indices separated by spaces; all the elements in reverse order separated by spaces.",
    "method": "The slice t[::2] takes every second element starting from index 0, and t[::-1] takes all elements from the end. A tuple has no reverse() method, so it's reversed with a slice. join() can also join a tuple of strings."
   },
   {
    "q": "Store numbers in a tuple and use a for loop to compute their sum and the number of positive numbers.\n\nInput:\nA single line — from 1 to 30 integers separated by spaces (each from -1000 to 1000).\n\nOutput:\nTwo lines: the sum of the numbers; the number of positive numbers.",
    "method": "A tuple can't be extended, so the numbers are first collected into a list with append() and then turned into a tuple. Iterate over the tuple with a for loop and accumulate the sum and the counter of positive numbers."
   },
   {
    "q": "Print the name of a month by its number. Store the names in a constant tuple: январь, февраль, март, апрель, май, июнь, июль, август, сентябрь, октябрь, ноябрь, декабрь (the Russian names of the months from January to December — print them exactly like this).\n\nInput:\nA single line — an integer n (from 1 to 12).\n\nOutput:\nA single line — the name of month number n in lowercase letters.",
    "method": "Month numbers start from 1, while tuple indices start from 0, so we take the element MONTHS[n - 1]. A tuple makes a good constant: it can't be changed by accident."
   },
   {
    "q": "Print the elements of a tuple as a numbered list starting from 1. Iterate over the indices with range(len(...)).\n\nInput:\nA single line — from 1 to 20 words separated by spaces.\n\nOutput:\nFor each element — a separate line of the form «number. word», where the numbering starts from 1.",
    "method": "range(len(t)) iterates over the indices 0, 1, …, len(t) - 1. The index gives us the element t[i], and the number to print is one greater than the index."
   },
   {
    "q": "You are given n points on a plane. Store them in a tuple of (x, y) tuples and print the point that is farthest from the origin. Compare distances by the value x*x + y*y. If there are several such points, print the first of them.\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nThen n lines follow, each containing two integers x and y separated by a space (from -100 to 100).\n\nOutput:\nA single line — the coordinates x and y of the found point, separated by a space.",
    "method": "Each point is stored as a tuple (x, y); the points are collected into a list, which is then turned into a tuple. Iterate over the points, accessing the coordinates by the indices p[0] and p[1]. The strict comparison > keeps the first of equally distant points."
   },
   {
    "q": "You are given the temperatures for the 7 days of a week. Print the names of the days on which the temperature was above the weekly average. Store the day names in a tuple: пн, вт, ср, чт, пт, сб, вс (Russian abbreviations for Monday through Sunday — print them exactly like this). If there are no such days, print «Нет» (none).\n\nInput:\nA single line — exactly 7 integers separated by spaces (temperatures from Monday to Sunday, from -50 to 50).\n\nOutput:\nA single line — the names of the days with a temperature strictly above the average, separated by spaces, in the order of the days of the week; or «Нет».",
    "method": "First compute the sum and the average with a loop. Then iterate over the indices: elements of the two tuples with the same index refer to the same day. Accumulate the matching names in a list, since a tuple can't be extended. If all temperatures are equal, none of them is above the average."
   }
  ],
  "quiz": [
   {
    "q": "What is the main difference between a tuple and a list?",
    "o": [
     "A tuple can't be iterated over with a loop",
     "A tuple has no indices",
     "A tuple can't be changed after it's created",
     "A tuple can contain only numbers"
    ],
    "e": "A tuple is an immutable sequence: elements can't be replaced, added, or removed."
   },
   {
    "q": "What will this code print?\nt = (5)\nprint(type(t))",
    "o": [
     "<class 'int'>",
     "<class 'tuple'>",
     "<class 'list'>",
     "Error"
    ],
    "e": "Parentheses around a single value don't create a tuple — it's just the number 5. You need a comma: (5,)."
   },
   {
    "q": "How do you correctly create a tuple of one element «кот»?",
    "o": [
     "('кот')",
     "tuple('кот')",
     "['кот']",
     "('кот',)"
    ],
    "e": "A single-element tuple requires a comma. tuple('кот') gives ('к', 'о', 'т')."
   },
   {
    "q": "What will this code print?\nt = 1, 2, 3\nprint(t)",
    "o": [
     "1 2 3",
     "(1, 2, 3)",
     "[1, 2, 3]",
     "Error"
    ],
    "e": "A tuple is created by commas; the parentheses can be omitted. print() shows a tuple in parentheses."
   },
   {
    "q": "What will this code print?\nprint(tuple('ab'))",
    "o": [
     "('ab',)",
     "('a', 'b')",
     "['a', 'b']",
     "(ab)"
    ],
    "e": "tuple() iterates over a string character by character; each character becomes an element."
   },
   {
    "q": "What will happen?\nt = (1, 2, 3)\nt[0] = 10",
    "o": [
     "A TypeError",
     "t becomes (10, 2, 3)",
     "A new tuple is created",
     "t becomes (10,)"
    ],
    "e": "A tuple is immutable: assigning to an element raises a TypeError."
   },
   {
    "q": "What will this code print?\nt = (10, 20, 30, 40)\nprint(t[-2])",
    "o": [
     "20",
     "40",
     "30",
     "(30, 40)"
    ],
    "e": "Index -1 is the last element, -2 the second to last, that is, 30."
   },
   {
    "q": "What will this code print?\nt = (10, 20, 30)\nprint(t[1:2])",
    "o": [
     "20",
     "(20)",
     "[20]",
     "(20,)"
    ],
    "e": "A slice always returns a tuple, even of one element; a single-element tuple is printed with a comma."
   },
   {
    "q": "How do you get tuple t in reverse order?",
    "o": [
     "t.reverse()",
     "t[::-1]",
     "t.sort(reverse=True)",
     "t[-1]"
    ],
    "e": "A tuple has no reverse() or sort() methods; a reversed copy is given by the slice t[::-1]."
   },
   {
    "q": "What will this code print?\nfor x in ('Анна'):\n    print(x, end='')",
    "o": [
     "Анна",
     "('Анна')",
     "А",
     "Error"
    ],
    "e": "('Анна') without a comma is a string; the loop iterates over its letters and prints them one after another: Анна."
   }
  ]
 }
});
