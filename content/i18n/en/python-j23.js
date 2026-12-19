addTranslations("en", {
 "pyj-12-4": {
  "body": "## Methods that change a dictionary\nIn the previous lessons you learned how to create dictionaries, read values by key, add and change pairs, delete them with the `del` statement, loop over a dictionary with `for`, and use the methods `get()`, `keys()`, `values()`, `items()` and `update()`. This lesson completes our tour of dictionary methods. Here we will look at six methods:\n\n- `pop()` — delete a pair by key and get its value;\n- `popitem()` — delete and get the most recently added pair;\n- `setdefault()` — get a value, and if the key is missing, add it first;\n- `clear()` — delete all pairs from the dictionary;\n- `copy()` — make a copy of the dictionary;\n- `fromkeys()` — create a new dictionary from a collection of keys.\n\nThe first four methods **change the dictionary in place**: after the call, the dictionary itself is different. The `copy()` method doesn't change the dictionary but creates a new one. The `fromkeys()` method is called in a special way — not on a particular dictionary, but on the `dict` type itself. Let's take them one at a time.\n\n> A method is called with a dot after the dictionary's name: `prices.pop(\"хлеб\")`, `prices.clear()`.\n\n## The `pop()` method\n### Deleting and getting the value\nYou already know how to delete a pair with the `del d[key]` statement. It has a drawback: the deleted value disappears without a trace. But often you need to both delete a pair and find out what was in it. For example, a customer has picked up an order: it must be removed from the list of pending orders, and at the same time we want to print what exactly they picked up.\n\nThe `d.pop(key)` method does both things at once: it deletes the pair with the key `key` from the dictionary and **returns** its value.\n\n```python\ncart = {\"хлеб\": 2, \"сыр\": 1, \"молоко\": 3}\nn = cart.pop(\"хлеб\")\nprint(n)       # 2\nprint(cart)    # {'сыр': 1, 'молоко': 3}\n```\n\nThe value returned by `pop()` can be saved in a variable, printed right away or used in calculations:\n\n```python\nstock = {\"яблоки\": 40, \"груши\": 25}\nsold = stock.pop(\"груши\")\nprint(\"Продано груш:\", sold)          # Продано груш: 25\nprint(\"Осталось позиций:\", len(stock)) # Осталось позиций: 1\n```\n\n### If the key is missing\nIf the key isn't in the dictionary, `pop(key)` with one argument raises a `KeyError` — just like `del d[key]` or reading `d[key]`:\n\n```python\ncart = {\"сыр\": 1}\ncart.pop(\"чай\")   # KeyError: 'чай'\n```\n\nTo avoid the error, pass a **second argument** — the default value. Then, if the key is missing, the dictionary isn't changed and the method simply returns that value:\n\n```python\ncart = {\"сыр\": 1}\nprint(cart.pop(\"чай\", 0))           # 0\nprint(cart.pop(\"чай\", \"нет\"))       # нет\nprint(cart.pop(\"сыр\", 0))           # 1 — the key existed, the pair is deleted\nprint(cart)                         # {}\n```\n\nThis is similar to `get(key, default)`, except that `get()` deletes nothing, while `pop()` does. A common trick, \"delete the key if it's there and don't worry about errors\", looks like this:\n\n```python\nsettings = {\"theme\": \"dark\", \"debug\": True}\nsettings.pop(\"debug\", None)     # deleted\nsettings.pop(\"debug\", None)     # second time — the key is gone, but there's no error either\nprint(settings)                 # {'theme': 'dark'}\n```\n\n### pop() for dictionaries and lists\nLists also have a `pop()` method, but it works differently. Compare:\n\n```python\nnums = [10, 20, 30]\nprint(nums.pop())      # 30 — for a list, with no argument the last element is removed\nprint(nums.pop(0))     # 10 — for a list, the argument is an index\n\nd = {\"a\": 1, \"b\": 2}\nprint(d.pop(\"a\"))      # 1 — for a dictionary, the argument is a key\n# d.pop()              # TypeError: a dictionary has no pop() without an argument\n```\n\nRemember: for a dictionary, `pop()` **always** requires a key. Deleting the \"last\" pair without specifying a key is done by another method — `popitem()`.\n\n## The `popitem()` method\n### Deleting the last pair\nThe `d.popitem()` method is called without arguments. It deletes the **most recently added** pair from the dictionary and returns it as a **tuple** `(key, value)`.\n\n```python\nhistory = {\"шаг1\": \"открыть\", \"шаг2\": \"изменить\", \"шаг3\": \"сохранить\"}\npair = history.popitem()\nprint(pair)        # ('шаг3', 'сохранить')\nprint(history)     # {'шаг1': 'открыть', 'шаг2': 'изменить'}\n```\n\nA dictionary remembers the order in which keys were added to it, so the \"last\" pair is clearly defined — it's the one that was added after all the others. If you just change the value of an existing key, its place in the order doesn't change.\n\nSince the result is a tuple of two elements, it's convenient to **unpack** it into two variables right away:\n\n```python\nhistory = {\"шаг1\": \"открыть\", \"шаг2\": \"изменить\"}\nkey, value = history.popitem()\nprint(key)      # шаг2\nprint(value)    # изменить\n```\n\n### A dictionary as a stack\nRepeated calls to `popitem()` take pairs out in the **reverse** order of addition: first the last one, then the second to last, and so on. This is how a stack of plates works: the last plate put on top is taken first. This is used, for example, to undo actions:\n\n```python\nactions = {}\nactions[1] = \"написал текст\"\nactions[2] = \"выделил слово\"\nactions[3] = \"сделал жирным\"\n\nstep, what = actions.popitem()\nprint(\"Отменено:\", what)      # Отменено: сделал жирным\nstep, what = actions.popitem()\nprint(\"Отменено:\", what)      # Отменено: выделил слово\nprint(actions)                # {1: 'написал текст'}\n```\n\n### An empty dictionary\nIf the dictionary is empty, `popitem()` raises a `KeyError`: there is nothing to take out. So before calling it, check whether there is anything in the dictionary. An empty dictionary is a false value and a non-empty one is true, so it's convenient to write `if d:` or a `while d:` loop:\n\n```python\ntasks = {\"a\": \"почта\", \"b\": \"отчёт\", \"c\": \"звонок\"}\nwhile tasks:\n    key, value = tasks.popitem()\n    print(key, value)\n# c звонок\n# b отчёт\n# a почта\nprint(tasks)   # {}\n```\n\nThe `while tasks:` loop repeats as long as there are pairs left in the dictionary and stops when the dictionary becomes empty.\n\n## The `setdefault()` method\n### Read or add\nThe `d.setdefault(key, default)` method works like this:\n\n- if the key `key` **is** in the dictionary, it returns its value and changes nothing;\n- if the key is **not** there, it adds the pair `key: default` and returns `default`.\n\n```python\nd = {\"a\": 1}\nprint(d.setdefault(\"a\", 100))   # 1 — the key existed, the value didn't change\nprint(d.setdefault(\"b\", 100))   # 100 — the key didn't exist, it was added\nprint(d)                        # {'a': 1, 'b': 100}\n```\n\nIf the second argument is omitted, `None` is added by default:\n\n```python\nd = {}\nprint(d.setdefault(\"x\"))   # None\nprint(d)                   # {'x': None}\n```\n\n### How setdefault() differs from get()\nBoth methods return the value for a key and don't fail if the key is missing. The difference is that `get()` **never changes** the dictionary, while `setdefault()` **writes** the default value when the key is missing.\n\n```python\nd = {}\nprint(d.get(\"k\", 0))          # 0\nprint(d)                      # {} — the dictionary didn't change\nprint(d.setdefault(\"k\", 0))   # 0\nprint(d)                      # {'k': 0} — the key was added\n```\n\n### Grouping into lists\nThe main use of `setdefault()` is collecting values into lists by key. Suppose you need to sort words into groups by their first letter. Without `setdefault()` the code looks like this:\n\n```python\nwords = [\"арбуз\", \"банан\", \"апельсин\", \"вишня\", \"брокколи\"]\ngroups = {}\nfor w in words:\n    first = w[0]\n    if first not in groups:\n        groups[first] = []\n    groups[first].append(w)\nprint(groups)\n# {'а': ['арбуз', 'апельсин'], 'б': ['банан', 'брокколи'], 'в': ['вишня']}\n```\n\nWith `setdefault()`, the check and the creation of an empty list fit into a single line:\n\n```python\nwords = [\"арбуз\", \"банан\", \"апельсин\", \"вишня\", \"брокколи\"]\ngroups = {}\nfor w in words:\n    groups.setdefault(w[0], []).append(w)\nprint(groups)\n# {'а': ['арбуз', 'апельсин'], 'б': ['банан', 'брокколи'], 'в': ['вишня']}\n```\n\nHow it works: `groups.setdefault(w[0], [])` returns **the very list that is stored in the dictionary** (a new empty one if the letter hasn't appeared yet, or the existing one). The `append()` method adds the word straight into that list, so the change is immediately visible in the dictionary.\n\n### Counting\n`setdefault()` is also suitable for counting, although `get()` is used more often here:\n\n```python\ncount = {}\nfor ch in \"мама\":\n    count.setdefault(ch, 0)\n    count[ch] += 1\nprint(count)   # {'м': 2, 'а': 2}\n```\n\nFirst we make sure the key exists (with the value 0), then we increase it by 1.\n\n## The `clear()` method\n### Clearing a dictionary\nThe `d.clear()` method deletes **all** pairs from the dictionary. The dictionary remains but becomes empty. The method returns nothing useful (it returns `None`).\n\n```python\nbasket = {\"хлеб\": 1, \"сыр\": 2}\nbasket.clear()\nprint(basket)        # {}\nprint(len(basket))   # 0\n```\n\n### clear() vs. assigning an empty dictionary\nIt may seem that `d.clear()` and `d = {}` are the same thing. For a single variable the result does look similar. But remember: a dictionary is a mutable object, and several variables can refer to the same dictionary.\n\n```python\na = {\"x\": 1}\nb = a          # b is a second name for the same dictionary\na.clear()\nprint(a, b)    # {} {} — the shared dictionary is cleared\n\na = {\"x\": 1}\nb = a\na = {}         # a now refers to a NEW empty dictionary\nprint(a, b)    # {} {'x': 1}\n```\n\n`clear()` clears the object itself, and this is visible through all the names that point to it. The assignment `a = {}` clears nothing: it just binds the name `a` to another, new dictionary, and the old one stays untouched.\n\nA typical mistake is saving the result of `clear()`:\n\n```python\nd = {\"a\": 1}\nd = d.clear()\nprint(d)    # None — the dictionary is lost\n```\n\n## The `copy()` method\n### An independent copy\nThe previous example shows that `b = a` **does not copy** a dictionary — you get two names for one object. To get a separate dictionary with the same pairs, use the `copy()` method:\n\n```python\nprices = {\"хлеб\": 50, \"сыр\": 300}\nsale = prices.copy()\nsale[\"сыр\"] = 250          # change only the copy\nsale[\"чай\"] = 120\nprint(prices)   # {'хлеб': 50, 'сыр': 300}\nprint(sale)     # {'хлеб': 50, 'сыр': 250, 'чай': 120}\nprint(prices is sale)      # False — these are different objects\nprint(prices == sale)      # False — the contents are already different\n```\n\nThis is the same as the `copy()` method of lists. Another way to copy a dictionary is the `dict()` function: `dict(prices)` also creates a new dictionary with the same pairs.\n\n### A shallow copy\n`copy()` makes a **shallow** copy: a new dictionary is created, but the values in it are **the very same objects** as in the original. For numbers and strings this doesn't matter: they are immutable and can only be replaced. But if a value is a list or another dictionary, it turns out to be **shared** between the original and the copy:\n\n```python\nbase = {\"price\": 100, \"tags\": [\"new\"]}\nitem = base.copy()\nitem[\"price\"] = 80            # replaced a value in the copy — the original is untouched\nitem[\"tags\"].append(\"sale\")   # changed the shared list — visible in both dictionaries\nprint(base)   # {'price': 100, 'tags': ['new', 'sale']}\nprint(item)   # {'price': 80, 'tags': ['new', 'sale']}\n```\n\nIf the nested values also need to be independent, copy them separately, for example in a loop:\n\n```python\ngroups = {\"a\": [1, 2], \"b\": [3]}\nfull = {}\nfor key in groups:\n    full[key] = groups[key].copy()\nfull[\"a\"].append(99)\nprint(groups)   # {'a': [1, 2], 'b': [3]}\nprint(full)     # {'a': [1, 2, 99], 'b': [3]}\n```\n\n### When you need a copy\nA copy is made when you want to experiment with data without spoiling the original: calculate discounted prices while keeping the regular ones; try out changes and go back to the old version if needed; pass data on without risking that it gets changed.\n\n## The `fromkeys()` method\n### A new dictionary from a collection of keys\nThe `fromkeys()` method creates a **new** dictionary in which every key from the given sequence is mapped to the same value. It is called not on some dictionary but on the type itself: `dict.fromkeys(keys, value)`.\n\n```python\nprint(dict.fromkeys([\"a\", \"b\", \"c\"], 0))\n# {'a': 0, 'b': 0, 'c': 0}\nprint(dict.fromkeys([\"a\", \"b\"]))\n# {'a': None, 'b': None} — without the second argument the value is None\n```\n\nThe keys can come from any sequence you can loop over: a list, a tuple, a string, `range()`, a set.\n\n```python\nprint(dict.fromkeys(\"аеё\", 0))\n# {'а': 0, 'е': 0, 'ё': 0}\nprint(dict.fromkeys(range(1, 4), \"пусто\"))\n# {1: 'пусто', 2: 'пусто', 3: 'пусто'}\n```\n\n### A template for counting and marking\n`fromkeys()` is handy when the set of keys is known in advance and they all need the same initial value. For example, an attendance register where at first everyone is absent:\n\n```python\nstudents = [\"Аня\", \"Борис\", \"Вера\"]\nvisits = dict.fromkeys(students, \"нет\")\nvisits[\"Борис\"] = \"да\"\nfor name in visits:\n    print(name, visits[name])\n# Аня нет\n# Борис да\n# Вера нет\n```\n\n### Unique elements while keeping the order\nDictionary keys don't repeat, and the order in which they were added is preserved. That's why `dict.fromkeys()` helps remove duplicates from a list **without mixing up** the order (a `set` also removes duplicates, but doesn't keep the order):\n\n```python\nitems = [\"кот\", \"пёс\", \"кот\", \"ёж\", \"пёс\"]\nunique = list(dict.fromkeys(items))\nprint(unique)    # ['кот', 'пёс', 'ёж']\n```\n\nThe `list()` function turns a dictionary into a list of its keys.\n\n### The mutable value trap\nThe value passed to `fromkeys()` is **not copied** for each key: all the keys get a reference to **the same** object. With numbers and strings this is no problem, but with a list it leads to a surprise:\n\n```python\nbad = dict.fromkeys([\"a\", \"b\"], [])\nbad[\"a\"].append(1)\nprint(bad)    # {'a': [1], 'b': [1]} — the list is shared!\n```\n\nIf each key needs its own empty list, create the pairs in a loop:\n\n```python\ngood = {}\nfor key in [\"a\", \"b\"]:\n    good[key] = []\ngood[\"a\"].append(1)\nprint(good)   # {'a': [1], 'b': []}\n```\n\n## Summary of methods\n- `d.pop(key)` — delete a pair and return its value; no key — `KeyError`.\n- `d.pop(key, default)` — the same, but if the key is missing, return `default` without an error.\n- `d.popitem()` — delete and return the most recently added pair as a tuple `(key, value)`; empty dictionary — `KeyError`.\n- `d.setdefault(key, default)` — return the value; if the key is missing, write `default` first.\n- `d.clear()` — delete all pairs; returns `None`.\n- `d.copy()` — a new dictionary with the same pairs (a shallow copy).\n- `dict.fromkeys(keys, value)` — a new dictionary with all keys mapped to one value (`None` by default).\n\n## Common mistakes\n- `d.pop()` without an argument — not allowed for a dictionary, a key is required (or use `popitem()`).\n- `popitem()` on an empty dictionary — `KeyError`; check with `if d:` or use a `while d:` loop.\n- `d = d.clear()` — `clear()` returns `None`, and the dictionary is lost.\n- `b = a` instead of `b = a.copy()` — you get two names for one dictionary, not a copy.\n- Expecting `copy()` to copy nested lists too — they remain shared.\n- `dict.fromkeys(keys, [])` — one and the same list for all keys.\n- Confusing `get()` and `setdefault()`: `get()` adds nothing to the dictionary.",
  "tasks": [
   {
    "q": "A warehouse stores products and their quantities. A customer takes the entire stock of one product: remove this product from the dictionary with the pop() method and print how many items were removed. If there is no such product, print 0. Then print how many different products are left.\n\nInput:\nThe first line contains 1 to 10 pairs of the form product=quantity separated by spaces (names contain no spaces and don't repeat; the quantity is an integer from 1 to 1000).\nThe second line contains a product name (a string without spaces).\n\nOutput:\nTwo lines: the removed quantity (or 0 if there was no such product) and the number of products left.",
    "method": "First we build the dictionary: each pair is split with split(\"=\") into a name and a quantity. The call stock.pop(item, 0) deletes the pair and returns its value, and if the key is missing, it returns 0 and leaves the dictionary unchanged. The length of the dictionary after the deletion is given by len()."
   },
   {
    "q": "Words are added to a dictionary one by one: the key is the word, the value is its length. Use the popitem() method to remove the last two added pairs and print each removed pair. Then print how many pairs are left.\n\nInput:\nOne line — 2 to 10 different words separated by spaces.\n\nOutput:\nThree lines: the first removed pair in the form «word length», the second removed pair in the same form, and the number of pairs left.",
    "method": "popitem() removes the most recently added pair and returns a tuple (key, value), which is convenient to unpack into two variables. The first call takes out the last word, the second one the second-to-last."
   },
   {
    "q": "An editor stores its action history in a dictionary: the key is the action number (1, 2, 3, …), the value is a description. The user presses \"Undo\" k times. For each undo, remove the last action with the popitem() method and print «Отменено: описание» (Undone: description). If there are no actions left but there are still more undos, print «Нечего отменять» (nothing to undo) and stop undoing. At the end, print the number of actions left.\n\nInput:\nThe first line contains 1 to 10 actions separated by spaces (each action is one word).\nThe second line contains an integer k (from 1 to 15).\n\nOutput:\nOne line for each undo performed, then, if the undos ran out early, the line «Нечего отменять», and as the last line — the number of actions left.",
    "method": "We generate the action numbers with a counter. In a loop of k repetitions, we first check whether the dictionary is empty (an empty dictionary is false): popitem() on an empty dictionary would raise a KeyError. If it's empty, we print the message and exit the loop with break."
   },
   {
    "q": "Group words by their first letter. For each letter, collect a list of the words that start with it, using setdefault(). Print the groups in the order in which the letters first appear.\n\nInput:\nOne line — 1 to 20 words separated by spaces (words consist of lowercase letters).\n\nOutput:\nFor each letter — a line of the form «letter: word1 word2 …», with the words in the order they appear in the input line.",
    "method": "groups.setdefault(w[0], []) returns the list for a letter: either the existing one or a newly created empty one. The append() method adds the word straight into that list inside the dictionary. The order of the dictionary keys is the order in which they were added, so the groups are printed in the order of the first appearance of each letter."
   },
   {
    "q": "A phone book: name → number. For each requested name, print the number. If the name is not in the book, it is added with the value «неизвестно» (unknown) (use setdefault()), and «неизвестно» is printed. At the end, print how many entries the book now has.\n\nInput:\nThe first line contains 1 to 10 pairs of the form name=number separated by spaces (names don't repeat).\nThe second line contains 1 to 10 names separated by spaces (names may repeat).\n\nOutput:\nFor each requested name — a line «name: number» (or «name: неизвестно»), then a line with the number of entries in the book.",
    "method": "setdefault(name, 'неизвестно') returns the number if the name exists; otherwise it writes 'неизвестно' and returns it. A repeated request for the same unknown name finds it in the dictionary already, so no new entry is created."
   },
   {
    "q": "A shopping cart is controlled by commands. The command «add product quantity» increases the quantity of the product (if the product wasn't there, it appears). The command «clear» empties the cart with the clear() method. The command «show» prints the cart.\n\nInput:\nThe first line contains an integer n (from 1 to 20) — the number of commands.\nThen n lines follow, each with one command: «add product quantity» (the product is a word, the quantity is an integer from 1 to 100), «clear» or «show».\n\nOutput:\nFor each show command — one line: pairs «product=quantity» separated by spaces in the order the products were added, or the word «пусто» (empty) if the cart is empty.",
    "method": "We split each command with split(). For add, we increase the quantity using get(product, 0). clear() deletes all the pairs, but the dictionary remains the same object, and you can keep adding to it. For show, we collect the «product=quantity» strings into a list and join them with join()."
   },
   {
    "q": "There is a price list. Make a copy of it with the copy() method and in the copy reduce the prices of the specified products by p percent (new price = price * (100 - p) // 100). The original price list must not change. Print the original price list first, then the new one.\n\nInput:\nThe first line contains 1 to 10 pairs of the form product=price separated by spaces (the price is an integer from 1 to 100000; products don't repeat).\nThe second line contains 1 to 10 product names separated by spaces (all of them are in the price list).\nThe third line contains an integer p (from 1 to 99).\n\nOutput:\nTwo lines: the original and the new price lists, each as pairs «product=price» separated by spaces in the original order of the products.",
    "method": "prices.copy() creates a separate dictionary. The values are numbers (immutable), so replacing a price in the copy doesn't affect the original. If we wrote sale = prices, it would be a second name for the same dictionary, and the original prices would change too."
   },
   {
    "q": "An attendance register. Create a dictionary with the dict.fromkeys() method in which every student has the value «нет» (no). Then mark those who came with «да» (yes) and print the register.\n\nInput:\nThe first line contains 1 to 15 different student names separated by spaces.\nThe second line contains the names of those who came, separated by spaces (1 to 15 names, all from the first line, no repeats).\n\nOutput:\nFor each student, in the order of the first line — a line «name: да» or «name: нет». The last line is «Пришли: k из n» (Came: k of n), where k is the number of students who came and n is the number of students.",
    "method": "dict.fromkeys(names, \"нет\") immediately creates a dictionary with all the students and the same value. A string is immutable, so the shared reference to «нет» causes no trouble: assigning «да» simply replaces the value for one key."
   },
   {
    "q": "Remove duplicates from a list of words while keeping the order of first appearance. Use dict.fromkeys(). Print the unique words and how many there are.\n\nInput:\nOne line — 1 to 30 words separated by spaces.\n\nOutput:\nTwo lines: the unique words separated by spaces in the order of first appearance; the number of unique words.",
    "method": "Dictionary keys don't repeat, and their order is the order of addition. dict.fromkeys(words) keeps each word once, in the place of its first appearance; list() turns the dictionary into a list of keys."
   },
   {
    "q": "Café orders. Each order is a customer name and a dish. Group the dishes by customer using setdefault(). Then one customer cancels all their orders: remove them with the pop() method (if there is no such customer, nothing is removed). Print the remaining customers and the number of cancelled dishes.\n\nInput:\nThe first line contains an integer n (from 1 to 20) — the number of orders.\nThen n lines of the form «customer dish» (two words separated by a space).\nThe last line contains the name of the customer who cancels their orders.\n\nOutput:\nFor each remaining customer, in the order of their first order — a line «customer: dish1, dish2, …» (dishes in the order they were ordered, separated by a comma and a space). If no customers are left — the line «Заказов нет» (no orders). The last line is «Отменено блюд: k» (Dishes cancelled: k).",
    "method": "setdefault(client, []).append(dish) collects each customer's dishes into their list. orders.pop(name, []) removes the customer and returns their list of dishes, and if there is no such customer, it returns an empty list whose length is 0. This saves us a separate \"does the key exist\" check."
   }
  ],
  "quiz": [
   {
    "q": "What does this code print: d = {\"a\": 1, \"b\": 2}; print(d.pop(\"a\"))?",
    "o": [
     "{'b': 2}",
     "1",
     "('a', 1)",
     "a"
    ],
    "e": "pop(key) deletes the pair and returns its value — 1."
   },
   {
    "q": "What happens when you call d.pop(\"x\") if the key «x» is not in the dictionary?",
    "o": [
     "None is returned",
     "Nothing happens",
     "An empty string is returned",
     "A KeyError"
    ],
    "e": "Without a second argument, pop() on a missing key raises a KeyError."
   },
   {
    "q": "What does d.pop(\"x\", 0) return if the key «x» is missing?",
    "o": [
     "0",
     "None",
     "KeyError",
     "\"x\""
    ],
    "e": "The second argument is the default value; it is returned without an error."
   },
   {
    "q": "What does {\"a\": 1, \"b\": 2, \"c\": 3}.popitem() return?",
    "o": [
     "('a', 1)",
     "3",
     "('c', 3)",
     "{'c': 3}"
    ],
    "e": "popitem() deletes the most recently added pair and returns a tuple (key, value)."
   },
   {
    "q": "What happens when you call popitem() on an empty dictionary?",
    "o": [
     "None is returned",
     "A KeyError",
     "() is returned",
     "{} is returned"
    ],
    "e": "There is nothing to take out of an empty dictionary, so a KeyError is raised."
   },
   {
    "q": "What does this code print: d = {\"a\": 1}; d.setdefault(\"a\", 5); print(d)?",
    "o": [
     "{'a': 5}",
     "{'a': 1, 'a': 5}",
     "{'a': 1}",
     "5"
    ],
    "e": "The key «a» already exists, so setdefault() simply returns 1 and changes nothing."
   },
   {
    "q": "How does setdefault(k, v) differ from get(k, v)?",
    "o": [
     "No difference",
     "setdefault() adds the key k with the value v if it's missing; get() doesn't change the dictionary",
     "get() adds the key, but setdefault() doesn't",
     "setdefault() deletes the key"
    ],
    "e": "Both return the value for a key, but only setdefault() writes the default value into the dictionary."
   },
   {
    "q": "What does this code print: a = {\"x\": 1}; b = a; a.clear(); print(b)?",
    "o": [
     "{'x': 1}",
     "None",
     "An error",
     "{}"
    ],
    "e": "b and a are two names for the same dictionary; clear() clears the object itself, which is visible through both names."
   },
   {
    "q": "What does this code print: a = {\"x\": 1}; b = a.copy(); b[\"x\"] = 2; print(a[\"x\"])?",
    "o": [
     "1",
     "2",
     "None",
     "An error"
    ],
    "e": "copy() creates a new dictionary, so replacing a value in the copy doesn't affect the original."
   },
   {
    "q": "What does print(dict.fromkeys(\"ab\", 0)) print?",
    "o": [
     "{'ab': 0}",
     "{'a': 0, 'b': 0}",
     "{0: 'a', 0: 'b'}",
     "{'a': None, 'b': None}"
    ],
    "e": "A string is iterated character by character: each character becomes a key with the value 0."
   }
  ]
 },
 "pyj-13-1": {
  "body": "## What is a function\nYou have already used functions many times: `print()` prints text, `input()` reads a line, `len()` counts the length, `int()` turns a string into a number, `round()` rounds, `abs()` takes the absolute value of a number. Each of them is a **named piece of code** that has already been written somewhere. You don't know exactly how `len()` counts characters — you just write its name, pass the data in parentheses and get the result.\n\nA **function** is a named block of code that performs a specific task and can be run (called) as many times as you like from different places in a program. Now it's time to learn how to create **your own** functions.\n\nWhy we need them:\n\n- **reuse** — the code is written once and called as many times as needed;\n- **less duplication** — if your code has three identical pieces, they are easy to replace with one function; by fixing a bug in the function, you fix it in all the places where it is called at once;\n- **readability** — the line `print_receipt(total)` is clearer than ten lines of formatting;\n- **breaking a task into parts** — a big task is split into small steps, each written as a separate function and tested separately.\n\nHere is an example without a function. We need to print a frame of asterisks around different words three times:\n\n```python\nprint(\"*\" * 10)\nprint(\"Привет\")\nprint(\"*\" * 10)\nprint(\"*\" * 10)\nprint(\"Пока\")\nprint(\"*\" * 10)\n```\n\nThe repeated piece can be moved into a function, and the program will become shorter and clearer — you'll see exactly how below.\n\n## Creating a function with `def`\n### Syntax\nA function is created (we say \"defined\") with the `def` statement:\n\n```python\ndef say_hello():\n    print(\"Привет!\")\n    print(\"Рад тебя видеть.\")\n```\n\nLet's break it down:\n\n- `def` is a keyword, short for define;\n- `say_hello` is the **name** of the function; the rules are the same as for variable names: letters, digits and `_`, it can't start with a digit, words are separated by underscores (`snake_case`);\n- `()` are the parentheses in which the **parameters** are listed (there are none here, but the parentheses are required);\n- `:` is the colon at the end of the header line;\n- the **body** of the function is the lines indented by 4 spaces, exactly like the body of `if`, `for` or `while`.\n\nThe body ends where the indentation ends. The first line without indentation no longer belongs to the function.\n\n### def doesn't run the body\nThis is very important to understand: the `def` statement **doesn't run** the code inside the function. It only creates the function and remembers it under the given name. The body will be executed later — when the function is **called**.\n\n```python\ndef say_hello():\n    print(\"Привет!\")\n\nprint(\"Функция создана\")\n# Функция создана\n```\n\nThe program printed only «Функция создана» (\"Function created\"): the function was created but never called, so «Привет!» didn't appear.\n\nA function also has a type:\n\n```python\ndef say_hello():\n    print(\"Привет!\")\n\nprint(type(say_hello))   # <class 'function'>\n```\n\n### Define first, then call\nPython runs a program from top to bottom. If you call a function before its `def` has been executed, Python doesn't know that name yet and reports a `NameError`:\n\n```python\nsay_hello()          # NameError: name 'say_hello' is not defined\n\ndef say_hello():\n    print(\"Привет!\")\n```\n\nThat's why functions are usually written at the beginning of a program, and the main code with the calls goes below.\n\n### An empty function and pass\nThe body of a function can't be empty. If you want to create a function in advance and write it later, use the familiar placeholder statement `pass`:\n\n```python\ndef draw_menu():\n    pass    # I'll write it later\n\ndraw_menu()   # nothing happens, but there's no error either\n```\n\n### Function names\nA function's name should explain **what it does**. Good names usually start with a verb: `print_line`, `show_menu`, `greet_user`, `draw_square`. Bad names: `f`, `func1`, `my_function` — they don't tell you why the function is needed. Don't give your functions the same names as built-in ones (`print`, `len`, `input`, `list`): your function will \"shadow\" the built-in one, and it will stop working.\n\n## Calling a function\n### The name and parentheses\nTo run a function, write its name followed by parentheses:\n\n```python\ndef say_hello():\n    print(\"Привет!\")\n\nsay_hello()    # Привет!\nsay_hello()    # Привет!\n```\n\nEach call runs the whole body of the function again, from the first line to the last. After that, the program continues from the line that follows the call.\n\n```python\ndef stars():\n    print(\"*\" * 10)\n\nprint(\"Начало\")\nstars()\nprint(\"Середина\")\nstars()\nprint(\"Конец\")\n# Начало\n# **********\n# Середина\n# **********\n# Конец\n```\n\n### Calling without parentheses\nThe parentheses are required. Without them the function is **not called** — you just mention its name:\n\n```python\ndef stars():\n    print(\"*\" * 10)\n\nstars       # nothing happens — the function isn't called\nstars()     # **********\n```\n\nThis is a common beginner mistake: the program doesn't crash, but it doesn't do what it should either.\n\n### Calling in a loop and from another function\nA function can be called inside a loop and inside a condition:\n\n```python\ndef stars():\n    print(\"*\" * 5)\n\nfor i in range(3):\n    stars()\n# *****\n# *****\n# *****\n```\n\nOne function can also call another. This is how big functions are built from small ones:\n\n```python\ndef line():\n    print(\"-\" * 20)\n\ndef report():\n    line()\n    print(\"Отчёт готов\")\n    line()\n\nreport()\n# --------------------\n# Отчёт готов\n# --------------------\n```\n\n## Function parameters\n### A function with input data\nA function without input data always does the same thing. The `stars()` function above prints exactly 10 asterisks. What if you need 5, 20 or 3? Writing a separate function for each number is inconvenient.\n\nThe solution is **parameters**. A parameter is a variable name written in the parentheses when the function is defined. Inside the function body, a parameter is used like an ordinary variable, and its value is filled in on each call.\n\n```python\ndef stars(n):\n    print(\"*\" * n)\n\nstars(3)    # ***\nstars(7)    # *******\n```\n\nHere `n` is a parameter. When you call `stars(3)`, `n` equals 3 inside the function; when you call `stars(7)`, it equals 7.\n\n```python\ndef greet(name):\n    print(f\"Привет, {name}!\")\n\ngreet(\"Анна\")    # Привет, Анна!\ngreet(\"Борис\")   # Привет, Борис!\n```\n\n### Several parameters\nThere can be several parameters — they are listed separated by commas:\n\n```python\ndef rectangle(width, height):\n    print(\"Площадь:\", width * height)\n    print(\"Периметр:\", 2 * (width + height))\n\nrectangle(3, 4)\n# Площадь: 12\n# Периметр: 14\n```\n\nNow let's go back to the frame from the beginning of the lesson and write it as a function with a parameter:\n\n```python\ndef frame(text):\n    print(\"*\" * 10)\n    print(text)\n    print(\"*\" * 10)\n\nframe(\"Привет\")\nframe(\"Пока\")\n```\n\nSix lines have turned into two clear calls. And if the frame ever needs to change, you'll only have to fix one place.\n\n### Parameters live inside the function\nA parameter exists only while the function is running. It isn't visible from outside:\n\n```python\ndef greet(name):\n    print(\"Привет,\", name)\n\ngreet(\"Анна\")    # Привет, Анна\nprint(name)      # NameError: name 'name' is not defined\n```\n\nThe same applies to variables created inside the function body. You'll learn more about where names \"live\" later, in the lesson on scope.\n\n## Function arguments\n### Parameter vs. argument\nThese two words are often confused:\n\n- a **parameter** is a name in the parentheses when the function is **defined** (`def rectangle(width, height)` — here `width` and `height` are parameters);\n- an **argument** is a specific value passed when the function is **called** (`rectangle(3, 4)` — here 3 and 4 are arguments).\n\nYou can put it this way: a parameter is a \"labeled empty box\", and an argument is what you put in the box when you call the function.\n\n### Matching by position\nArguments are matched with parameters **by position**: the first argument goes into the first parameter, the second into the second, and so on. That's why the order matters:\n\n```python\ndef show(name, age):\n    print(name, \"—\", age, \"лет\")\n\nshow(\"Аня\", 12)    # Аня — 12 лет\nshow(12, \"Аня\")    # 12 — Аня лет  (the order is mixed up)\n```\n\nPython doesn't know what you meant — it just puts the values into the parameters one after another.\n\n### Number of arguments\nThe number of arguments must match the number of parameters. Otherwise a `TypeError` occurs:\n\n```python\ndef rectangle(width, height):\n    print(width * height)\n\nrectangle(3)          # TypeError: rectangle() missing 1 required positional argument: 'height'\nrectangle(3, 4, 5)    # TypeError: rectangle() takes 2 positional arguments but 3 were given\n```\n\nRead such messages carefully: they tell you which parameter is missing or how many arguments were expected.\n\n### Any expression can be an argument\nYou can pass as an argument not only a number or a string, but also a variable or any expression. Python first evaluates the expression and then passes the result to the function:\n\n```python\ndef stars(n):\n    print(\"*\" * n)\n\nk = 4\nstars(k)              # ****\nstars(k + 2)          # ******\nstars(len(\"кот\"))     # ***\n```\n\nThe name of the variable you pass **doesn't have to** match the name of the parameter. Inside the function, the value is available under the parameter's name:\n\n```python\ndef greet(name):\n    print(\"Привет,\", name)\n\nuser = input()     # for example, the input was: Оля\ngreet(user)        # Привет, Оля\n```\n\n### Arguments of different types\nAn argument can be a value of any type: a number, a string, a list, a dictionary. The function simply works with what it was given:\n\n```python\ndef print_list(items):\n    for item in items:\n        print(\"-\", item)\n\nprint_list([\"хлеб\", \"сыр\", \"чай\"])\n# - хлеб\n# - сыр\n# - чай\n```\n\nBe careful with lists and dictionaries: they are mutable objects. If a function changes the list it was given (for example, calls `append()`), the change is visible outside as well, because inside the function the parameter refers to the very same list:\n\n```python\ndef add_bonus(scores):\n    scores.append(100)\n\nmy = [5, 7]\nadd_bonus(my)\nprint(my)     # [5, 7, 100]\n```\n\n### A typical pattern: input outside, work inside\nIn the tasks of this lesson it's convenient to divide the work like this: the main program reads the input data with `input()` and calls the function, and the function does the calculations and prints the result.\n\n```python\ndef print_square_info(side):\n    print(\"Площадь:\", side * side)\n    print(\"Периметр:\", 4 * side)\n\na = int(input())        # for example, 5\nprint_square_info(a)\n# Площадь: 25\n# Периметр: 20\n```\n\n> For now, our functions print the result themselves. In the next lesson you'll learn about return — a way to return a value from a function so you can use it later in the program.\n\nIf you try to save the result of such a function in a variable now, you'll get the special value `None` (\"nothing\"): the function returns nothing, it only prints.\n\n```python\ndef stars(n):\n    print(\"*\" * n)\n\nresult = stars(3)   # ***\nprint(result)       # None\n```\n\n## Common mistakes\n- Forgetting the parentheses when calling: `stars` instead of `stars()` — the function won't run.\n- Forgetting the colon after the header: `def stars(n)` — `SyntaxError`.\n- No indentation in the function body — `IndentationError`.\n- Calling a function above its `def` — `NameError`.\n- Passing a different number of arguments than there are parameters — `TypeError`.\n- Mixing up the order of arguments — no error, but the result is wrong.\n- Trying to use a parameter outside the function — `NameError`.\n- Naming a function like a built-in one (`list`, `print`) — the built-in one stops working.\n\n## Tips\n- One function — one task. If you feel like using \"and\" in its name, it may be two functions.\n- Give functions verb names: `print_report`, `draw_box`, `greet_user`.\n- Write all the functions at the beginning of the program, and the main code after them.\n- If you notice you're copying the same piece of code, move it into a function with parameters.",
  "tasks": [
   {
    "q": "Write a function greet(name) that prints the greeting «Привет, имя!» (Hello, name!). Read a name and call the function.\n\nInput:\nOne line — a name (a string without spaces).\n\nOutput:\nOne line — «Привет, имя!» (with the name read from the input instead of «имя»).",
    "method": "The function is defined with def, the parameter name is name. The main program reads a string and passes it as an argument: greet(user). The name of the variable outside doesn't have to match the name of the parameter.",
    "starter": "def greet(name):\n    # print the greeting\n    pass\n\n\nuser = input()\n"
   },
   {
    "q": "Write a function line(n) that prints a line of n hyphens. Read a word and a number n and print the word in a \"frame\": a line of hyphens, the word, and a line of hyphens again. Print the lines of hyphens by calling the function.\n\nInput:\nThe first line contains a word.\nThe second line contains an integer n (from 1 to 50).\n\nOutput:\nThree lines: n hyphens, the word, n hyphens.",
    "method": "The repeated action \"print a line\" is moved into a function with the parameter n. It is called twice — before and after the word. The number from input() must be converted to int, otherwise multiplying a string by a string causes an error."
   },
   {
    "q": "Write a function rectangle(width, height) that prints the area and the perimeter of a rectangle. Read the sides and call the function.\n\nInput:\nOne line — two integers separated by a space: the width and the height (from 1 to 1000).\n\nOutput:\nTwo lines: «Площадь: S» (Area: S) and «Периметр: P» (Perimeter: P).",
    "method": "The function has two parameters, and the arguments are matched in order: the first number goes into width, the second into height. An argument can be an expression: int(w) is evaluated before the call."
   },
   {
    "q": "Write a function parity(n) that prints «n — чётное» (n is even) or «n — нечётное» (n is odd). Read a line of numbers and call the function for each number.\n\nInput:\nOne line — 1 to 20 integers separated by spaces (from -1000 to 1000).\n\nOutput:\nFor each number — the line «n — чётное» or «n — нечётное» (between the number and the word there is a space, an em dash and a space).",
    "method": "The function is called in a loop — once for each number. Parity is checked with the remainder of division by 2. For negative numbers, -3 % 2 in Python equals 1, so the check works for them too."
   },
   {
    "q": "Write a function box(width, height, ch) that draws a rectangle out of the character ch: height lines of width characters each. Read the data and call the function.\n\nInput:\nThe first line contains two integers separated by a space: the width and the height (from 1 to 20).\nThe second line contains a single character.\n\nOutput:\nheight lines, each containing the character ch repeated width times.",
    "method": "Three parameters — three arguments in the same order. Inside the function, a for loop repeats printing a line height times, and multiplying a string by a number gives a row of width characters."
   },
   {
    "q": "Write a function countdown(n) that prints the numbers from n down to 1, each on its own line, and then the word «Старт!» (Start!). Read n and call the function.\n\nInput:\nOne integer n (from 1 to 30).\n\nOutput:\nn lines with the numbers from n down to 1, then the line «Старт!».",
    "method": "Inside the function, a parameter behaves like an ordinary variable: you can decrease it in a loop. This doesn't affect anything outside. The argument int(input()) is evaluated before the call."
   },
   {
    "q": "Write a function receipt_line(name, price, qty) that prints a receipt line «название: qty x price = сумма» (name: qty x price = total). Read n items and call the function for each of them.\n\nInput:\nThe first line contains an integer n (from 1 to 10).\nThen n lines of the form «name price quantity» (the name is a word, the price and the quantity are integers from 1 to 1000).\n\nOutput:\nn lines of the form «name: quantity x price = total» (the letter x is Latin, with spaces around it and around the = sign).",
    "method": "The order of the arguments must match the order of the parameters: name, price, qty. If you mix up the price and the quantity, the total won't change, but the receipt line will be wrong — Python won't report such a mistake."
   },
   {
    "q": "Write a function table(n) that prints the multiplication table of the number n from 1 to k as lines «n x i = product». Pass the number k as the second parameter: table(n, k).\n\nInput:\nOne line — two integers separated by a space: n (from 1 to 100) and k (from 1 to 10).\n\nOutput:\nk lines of the form «n x i = n*i» for i from 1 to k (the letter x is Latin).",
    "method": "range(1, k + 1) goes through the numbers from 1 to k inclusive. The function receives both numbers through its parameters and prints all the lines itself."
   },
   {
    "q": "Write a function count_letter(text, letter) that prints the line «letter: count» — how many times the letter occurs in the text (case-insensitive). Read the text and a list of letters and call the function for each letter.\n\nInput:\nThe first line contains a text (a string of up to 200 characters).\nThe second line contains 1 to 10 lowercase letters separated by spaces.\n\nOutput:\nFor each letter — the line «letter: count».",
    "method": "The function is called many times with the same text and different letters. To ignore case, the text is converted to lowercase with lower(), and count() counts the occurrences."
   },
   {
    "q": "Write a function stats(numbers) that receives a list of integers and prints four lines: the count of the numbers, their sum, the largest and the smallest number. Compute everything inside the function using a loop.\n\nInput:\nOne line — 1 to 50 integers separated by spaces (from -10000 to 10000).\n\nOutput:\nFour lines: «Количество: n» (Count: n), «Сумма: s» (Sum: s), «Наибольшее: a» (Largest: a), «Наименьшее: b» (Smallest: b).",
    "method": "An argument can be a list. The main program builds a list of numbers and passes it to the function. Inside, we accumulate the sum, and we start the largest and the smallest from the first element and update them whenever we meet a bigger or smaller number."
   }
  ],
  "quiz": [
   {
    "q": "What does the def statement do?",
    "o": [
     "Immediately runs the function's code",
     "Creates a function and binds it to a name without running the body",
     "Deletes a function",
     "Prints the function's name"
    ],
    "e": "def only defines the function; the body runs when the function is called."
   },
   {
    "q": "What will the program print: def hi(): print(\"Привет\") — and nothing else?",
    "o": [
     "Привет",
     "hi",
     "Nothing",
     "An error"
    ],
    "e": "The function is defined but never called, so nothing is printed."
   },
   {
    "q": "How do you correctly call the function show that has no parameters?",
    "o": [
     "show",
     "def show()",
     "call show",
     "show()"
    ],
    "e": "A call is the function's name followed by parentheses. Without the parentheses the function doesn't run."
   },
   {
    "q": "What happens if you call a function on a line above its def definition?",
    "o": [
     "NameError",
     "The function runs normally",
     "SyntaxError",
     "The call is ignored"
    ],
    "e": "Python runs code from top to bottom; at the moment of the call the name doesn't exist yet — NameError."
   },
   {
    "q": "In the code def area(w, h): ... and the call area(3, 4), what are w and h?",
    "o": [
     "Arguments",
     "Parameters",
     "Keys",
     "Indexes"
    ],
    "e": "The names in parentheses in the definition are parameters; 3 and 4 in the call are arguments."
   },
   {
    "q": "What will the code print: def f(a, b): print(a - b) — then f(2, 10)?",
    "o": [
     "8",
     "-8",
     "12",
     "An error"
    ],
    "e": "Arguments are matched in order: a = 2, b = 10, 2 - 10 = -8."
   },
   {
    "q": "What happens when you call f(1) for the function def f(a, b): print(a + b)?",
    "o": [
     "It prints 1",
     "It prints 1None",
     "A TypeError",
     "It prints 2"
    ],
    "e": "There is no argument for the parameter b — Python reports a TypeError."
   },
   {
    "q": "What will the code print: def stars(n): print(\"*\" * n) — then k = 2 and stars(k + 1)?",
    "o": [
     "**",
     "***",
     "*",
     "An error"
    ],
    "e": "First the expression k + 1 = 3 is evaluated, then it is passed into the parameter n."
   },
   {
    "q": "What happens if, after def greet(name): print(name) and the call greet(\"Аня\"), you run print(name)?",
    "o": [
     "Аня",
     "None",
     "An empty string",
     "NameError"
    ],
    "e": "The parameter exists only inside the function; outside, there is no name called name."
   },
   {
    "q": "What will the code print: def f(x): print(x) — then r = f(5) and print(r)?",
    "o": [
     "5, then None",
     "5, then 5",
     "Only 5",
     "None, then 5"
    ],
    "e": "The function prints 5 but returns nothing, so r gets None. Returning values is the topic of the next lesson (return)."
   }
  ]
 }
});
