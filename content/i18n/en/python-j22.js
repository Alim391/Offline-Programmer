addTranslations("en", {
 "pyj-12-2": {
  "body": "## Iterating over dictionaries\nIn the previous lesson you learned how to create dictionaries, get a value by key, add, change and delete pairs, and check whether a key exists with the `in` operator. But so far we have accessed a dictionary \"pointwise\": we knew the key in advance and took one value. In practice you more often need to go through **all** the pairs of a dictionary: print the whole price list, calculate the total cost of an order, find the tallest student, raise all prices by 10 %. For this, a dictionary is iterated with a `for` loop — just as you have already iterated over strings, lists, tuples and sets.\n\n### A for loop iterates over the keys\nThe main rule to remember: **a `for` loop over a dictionary iterates over its keys**. At each step the loop variable gets the next key — not a value and not a pair.\n\n```python\nprices = {\"хлеб\": 45, \"молоко\": 89, \"сыр\": 350}\nfor name in prices:\n    print(name)\n# хлеб\n# молоко\n# сыр\n```\n\nYou can name the loop variable anything you like, but it's better to give it a name that says **what** the keys hold: `name`, `word`, `city`, `student`. The short name `key` or `k` is also common when the meaning of the keys doesn't matter.\n\n### The value by key inside the loop\nSince the loop variable holds a key, getting the value is easy — with the ordinary `dictionary[key]` notation you already know:\n\n```python\nprices = {\"хлеб\": 45, \"молоко\": 89, \"сыр\": 350}\nfor name in prices:\n    print(name, \"-\", prices[name], \"руб.\")\n# хлеб - 45 руб.\n# молоко - 89 руб.\n# сыр - 350 руб.\n```\n\nWith an f-string the output is even clearer:\n\n```python\nages = {\"Анна\": 25, \"Борис\": 30}\nfor person in ages:\n    print(f\"{person}: {ages[person]} лет\")\n# Анна: 25 лет\n# Борис: 30 лет\n```\n\nA `KeyError` is impossible here: the key is taken from the dictionary itself, so it's definitely there.\n\n### In what order the keys come\nIn Python 3.7 and newer, a dictionary **remembers the insertion order** of its pairs. The loop yields the keys exactly in the order in which they got into the dictionary. If you change the value of an existing key, its position doesn't change. If you delete a key and add it again, it ends up at the end.\n\n```python\nd = {}\nd[\"b\"] = 2\nd[\"a\"] = 1\nd[\"c\"] = 3\nd[\"b\"] = 20        # changed the value — the position of key \"b\" stays the same\nfor k in d:\n    print(k, d[k])\n# b 20\n# a 1\n# c 3\n```\n\nThis is convenient: if you fill a dictionary as you read data, then when you print it the pairs will be in the order of their first appearance in the input.\n\n### Iterating over keys in alphabetical order\nSometimes you need a different order — for example, alphabetical. A dictionary itself isn't sorted, but its keys can be turned into a list with the `list()` function and sorted with the familiar list method `sort()`:\n\n```python\nstock = {\"сливы\": 3, \"апельсины\": 10, \"груши\": 7}\nnames = list(stock)      # list of keys: ['сливы', 'апельсины', 'груши']\nnames.sort()             # ['апельсины', 'груши', 'сливы']\nfor name in names:\n    print(name, stock[name])\n# апельсины 10\n# груши 7\n# сливы 3\n```\n\n`list(dictionary)` gives a list of keys — this follows directly from the rule \"a dictionary is iterated by its keys\". The dictionary itself doesn't change. For reverse order, call `names.sort(reverse=True)`.\n\n### The length of a dictionary and an empty dictionary\nThe `len()` function returns the number of pairs. An empty dictionary is falsy in a condition, so before iterating it's convenient to check whether there is anything to iterate over:\n\n```python\norders = {}\nif not orders:\n    print(\"Заказов нет\")\nelse:\n    for k in orders:\n        print(k, orders[k])\n# Заказов нет\n```\n\nA loop over an empty dictionary simply won't run even once — there will be no error.\n\n### Accumulating a result while iterating\nIterating over a dictionary is an ordinary loop, so all the familiar techniques work: a counter, a sum, finding the largest value.\n\n```python\ncart = {\"хлеб\": 2, \"молоко\": 1, \"сыр\": 3}\nprices = {\"хлеб\": 45, \"молоко\": 89, \"сыр\": 350}\ntotal = 0\nfor item in cart:\n    total += cart[item] * prices[item]\nprint(total)   # 2*45 + 1*89 + 3*350 = 1229\n```\n\nFinding the key with the largest value: we remember the \"best\" key and compare each next value with it.\n\n```python\nheights = {\"Аня\": 160, \"Борис\": 182, \"Вика\": 175}\nbest = \"\"\nfor name in heights:\n    if best == \"\" or heights[name] > heights[best]:\n        best = name\nprint(best, heights[best])   # Борис 182\n```\n\nThe strict comparison `>` means that in case of a tie, the one that came **earlier** wins.\n\n### Counting with a dictionary\nOne of the most common techniques is a counter dictionary: the key is what we count (a word, a character, a grade), the value is how many times it occurred. If the key already exists, we increase the value; if not, we create it with the value 1:\n\n```python\nwords = \"кот пёс кот рыба кот пёс\".split()\ncounts = {}\nfor w in words:\n    if w in counts:\n        counts[w] += 1\n    else:\n        counts[w] = 1\nfor w in counts:\n    print(w, counts[w])\n# кот 3\n# пёс 2\n# рыба 1\n```\n\nRemember this \"if it exists, update it, otherwise create it\" pattern: it shows up in programs all the time.\n\n### Changing values while iterating\nYou **can change the values** of existing keys right inside the loop — the size of the dictionary doesn't change:\n\n```python\nprices = {\"чай\": 100, \"кофе\": 200}\nfor name in prices:\n    prices[name] = prices[name] * 110 // 100   # +10 %\nprint(prices)   # {'чай': 110, 'кофе': 220}\n```\n\nBut you **can't add or delete keys** while iterating over the same dictionary — Python will stop the program with the error `RuntimeError: dictionary changed size during iteration`. The solution is to iterate over a **list of keys** made in advance and change the dictionary itself:\n\n```python\nstock = {\"яблоки\": 5, \"груши\": 0, \"сливы\": 0, \"киви\": 4}\nfor name in list(stock):     # iterate over a copy of the keys\n    if stock[name] == 0:\n        del stock[name]       # delete from the dictionary — this is allowed\nprint(stock)   # {'яблоки': 5, 'киви': 4}\n```\n\n> When iterating over a dictionary, change values as much as you like, but add and delete keys only when iterating over list(dictionary).\n\n## Nested dictionaries\nA value in a dictionary can be anything, including **another dictionary**. Such a dictionary is called **nested**. It's a natural way to describe data with several levels: each student has a set of grades by subject, each city has a population and an area, each product has a price and a quantity.\n\n### Creating a nested dictionary\n```python\nstudents = {\n    \"Анна\": {\"возраст\": 15, \"класс\": \"9А\"},\n    \"Борис\": {\"возраст\": 16, \"класс\": \"10Б\"},\n}\nprint(students[\"Анна\"])   # {'возраст': 15, 'класс': '9А'}\n```\n\nThe outer dictionary stores \"name → card\" pairs, and each card is itself a dictionary. It's convenient to write such dictionaries in a column with indentation: that way the structure is visible.\n\n### Accessing nested values\nTo get a value from the second level, square brackets are written **one after another**: first the key of the outer dictionary, then the key of the inner one.\n\n```python\nstudents = {\n    \"Анна\": {\"возраст\": 15, \"класс\": \"9А\"},\n    \"Борис\": {\"возраст\": 16, \"класс\": \"10Б\"},\n}\nprint(students[\"Борис\"][\"класс\"])   # 10Б\ncard = students[\"Анна\"]             # you can store the inner dictionary in a variable\nprint(card[\"возраст\"])               # 15\n```\n\nIt reads from left to right: `students[\"Борис\"]` is Boris's card, and `[\"класс\"]` is a field of that card. If a key is missing at any level, you'll get a `KeyError`.\n\n### Changing and adding in a nested dictionary\nChanging and adding work the same way as in an ordinary dictionary, only the path to the place is longer:\n\n```python\nstudents = {\"Анна\": {\"возраст\": 15, \"класс\": \"9А\"}}\nstudents[\"Анна\"][\"возраст\"] = 16          # changed a value inside\nstudents[\"Анна\"][\"город\"] = \"Казань\"      # added a new pair to the inner dictionary\nstudents[\"Вера\"] = {\"возраст\": 14, \"класс\": \"8В\"}   # added a new card\nprint(students[\"Анна\"])   # {'возраст': 16, 'класс': '9А', 'город': 'Казань'}\nprint(len(students))      # 2\n```\n\nA common task is to fill a nested dictionary from input data. Before writing to the inner dictionary, you need to **create** it if it doesn't exist yet:\n\n```python\nmarks = {}\ndata = [\"Анна математика 5\", \"Борис физика 4\", \"Анна физика 3\"]\nfor line in data:\n    name, subject, mark = line.split()\n    if name not in marks:\n        marks[name] = {}            # create an empty \"card\"\n    marks[name][subject] = int(mark)\nprint(marks)\n# {'Анна': {'математика': 5, 'физика': 3}, 'Борис': {'физика': 4}}\n```\n\nWithout the line `marks[name] = {}`, the assignment `marks[name][subject]` would crash with a `KeyError`: you can't put something into an inner dictionary that doesn't exist.\n\n### Checking existence on two levels\nThe `in` operator checks only the keys of **the** dictionary it's applied to. For a nested check, check the levels one by one, joining the conditions with `and`:\n\n```python\nmarks = {\"Анна\": {\"математика\": 5}}\nname, subject = \"Анна\", \"физика\"\nif name in marks and subject in marks[name]:\n    print(marks[name][subject])\nelse:\n    print(\"Нет данных\")\n# Нет данных\n```\n\nThe order matters: if the name is missing, the second part of the condition isn't evaluated (that's how `and` works), and no error occurs.\n\n### Iterating over a nested dictionary\nTo iterate over two levels, nested loops are used: the outer one iterates over the keys of the outer dictionary, the inner one over the keys of the nested one.\n\n```python\nmarks = {\"Анна\": {\"математика\": 5, \"физика\": 3}, \"Борис\": {\"физика\": 4}}\nfor name in marks:\n    print(name + \":\")\n    for subject in marks[name]:\n        print(\"  \", subject, marks[name][subject])\n# Анна:\n#    математика 5\n#    физика 3\n# Борис:\n#    физика 4\n```\n\nInside the inner loop it's convenient to create a variable for the card so you don't have to write long chains of brackets:\n\n```python\nfor name in marks:\n    card = marks[name]\n    total = 0\n    for subject in card:\n        total += card[subject]\n    print(name, total)\n# Анна 8\n# Борис 4\n```\n\nThe variable `card` refers to **the same** inner dictionary (dictionaries are mutable), so changes made through `card[...] = ...` are visible in `marks` too.\n\n## Dictionaries of lists\nAnother very common structure is a dictionary whose values are **lists**. This is how \"one-to-many\" data is stored: a student has many grades, a city has many temperature measurements, a letter has many words that start with it.\n\n### Creating and reading\n```python\njournal = {\n    \"Анна\": [5, 4, 5],\n    \"Борис\": [3, 4],\n}\nprint(journal[\"Анна\"])        # [5, 4, 5]\nprint(journal[\"Анна\"][0])     # 5 — Anna's first grade\nprint(len(journal[\"Борис\"]))  # 2 — how many grades Boris has\n```\n\nEverything you know about lists applies to a list value: indexes, slices, `len()`, `in`, the methods `append()`, `remove()`, `sort()` and others.\n\n### Adding to a list inside a dictionary\nThe `append()` method is called directly on the value: `dictionary[key].append(element)`. The list is changed in place, there's no need to assign the result.\n\n```python\njournal = {\"Анна\": [5, 4]}\njournal[\"Анна\"].append(3)\nprint(journal)   # {'Анна': [5, 4, 3]}\n```\n\n### Grouping\nIf a key doesn't exist yet, first create an empty list for it. This is the same \"if it doesn't exist, create it\" pattern as for the counter:\n\n```python\nwords = \"арбуз банан абрикос вишня брусника\".split()\ngroups = {}\nfor w in words:\n    first = w[0]\n    if first not in groups:\n        groups[first] = []\n    groups[first].append(w)\nprint(groups)\n# {'а': ['арбуз', 'абрикос'], 'б': ['банан', 'брусника'], 'в': ['вишня']}\n```\n\nIterating over such a dictionary usually prints the key and the list elements, for example with `join()`:\n\n```python\nfor letter in groups:\n    print(letter + \":\", \" \".join(groups[letter]))\n# а: арбуз абрикос\n# б: банан брусника\n# в: вишня\n```\n\nIf the list contains numbers, they have to be turned into strings before `join()`, and for a sum or an average you go through the list with a loop:\n\n```python\njournal = {\"Анна\": [5, 4, 5], \"Борис\": [3, 4]}\nfor name in journal:\n    total = 0\n    for m in journal[name]:\n        total += m\n    avg = total / len(journal[name])\n    print(f\"{name}: {avg:.2f}\")\n# Анна: 4.67\n# Борис: 3.50\n```\n\n### A list of dictionaries\nThe reverse construction also exists — a **list** whose elements are dictionaries. It's a convenient way to store a table: each row of the table is a dictionary with the same keys.\n\n```python\nbooks = [\n    {\"название\": \"Война и мир\", \"год\": 1869},\n    {\"название\": \"Мастер и Маргарита\", \"год\": 1967},\n]\nfor book in books:\n    print(book[\"название\"], book[\"год\"])\n# Война и мир 1869\n# Мастер и Маргарита 1967\nprint(books[1][\"год\"])   # 1967\n```\n\nHere the list index comes first (`books[1]`), then the dictionary key (`[\"год\"]`). Structures can be nested as deeply as you like, but for reading two levels are usually enough.\n\n## Common mistakes\n- **Expecting pairs from a simple loop.** `for x in d` gives only the keys. Take the value as `d[x]`.\n- **Adding or deleting keys while iterating.** You'll get a `RuntimeError`. Iterate over `list(d)`.\n- **Forgetting to create a nested dictionary or list.** `d[k][sub] = v` and `d[k].append(v)` require `d[k]` to exist already. First `if k not in d: d[k] = {}` (or `[]`).\n- **Mixing up the order of brackets.** In `students[\"Анна\"][\"возраст\"]` the outer key comes first, then the inner one. In a list of dictionaries — first the index, then the key.\n- **Assigning the result of append().** `d[k] = d[k].append(x)` will store `None` in the dictionary. Just write `d[k].append(x)`.\n- **Assuming a dictionary is sorted.** The order is the insertion order. For alphabetical order, make a list of keys and sort it.\n\n## Summary\n- `for k in d` iterates over the keys in insertion order; the value is `d[k]`.\n- `list(d)` is a list of keys; it can be sorted with the `sort()` method and iterated over.\n- While iterating you can change values, but not the size of the dictionary.\n- A nested dictionary: `d[outer][inner]`; before filling it, create the inner dictionary.\n- A dictionary of lists: `d[k].append(x)`; for grouping, first create an empty list.",
  "tasks": [
   {
    "q": "Read a price list and print it in the form «item: price руб.» (rub.), iterating over the dictionary with a for loop.\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nThen n lines of the form «item price» follow: the name is one word, the price is an integer from 1 to 10000. The names don't repeat.\n\nOutput:\nn lines of the form «item: price руб.» in the same order in which the items came in the input.",
    "method": "First we build the dictionary: we split each line with split() into a name and a price and write prices[name] = int(price). Then the loop for name in prices iterates over the keys in insertion order, and we take the price as prices[name]."
   },
   {
    "q": "Count how many times each word occurs in a line. Use a counter dictionary: if the word is already in the dictionary, increase its value by 1, otherwise add it with the value 1.\n\nInput:\nOne line — 1 to 50 words separated by spaces (words of lowercase letters).\n\nOutput:\nFor each distinct word — a line «word count». Print the words in the order of their first appearance in the line.",
    "method": "The classic \"if it exists, update it, otherwise create it\" pattern. A dictionary remembers the insertion order, so when iterating with for w in counts the words come in the order of their first appearance."
   },
   {
    "q": "You are given a list of students with their test scores and a passing score. Print the names of the students who scored no less than the passing score.\n\nInput:\nThe first line contains an integer n (from 1 to 30).\nThen n lines of the form «name score» follow: the name is one word (the names don't repeat), the score is an integer from 0 to 100.\nThe last line contains an integer p (from 0 to 100) — the passing score.\n\nOutput:\nThe names of the students whose score is not less than p — one per line in input order. If there are none, print «Нет» (no).",
    "method": "We build a name → score dictionary, then iterate over the keys and compare scores[name] with the threshold. The found flag remembers whether at least one student was printed, so that «Нет» can be printed at the end if needed."
   },
   {
    "q": "Print the contents of a warehouse in alphabetical order of item names.\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nThen n lines of the form «item quantity» follow: the item is one word of lowercase letters (the names don't repeat), the quantity is an integer from 0 to 1000.\n\nOutput:\nn lines of the form «item quantity», sorted alphabetically by item name.",
    "method": "A dictionary doesn't sort itself. list(stock) gives a list of keys, the sort() method puts it in alphabetical order, and then we iterate over this list and take the quantity from the dictionary by key."
   },
   {
    "q": "Find the city with the highest temperature. If there are several such cities, choose the one that came first.\n\nInput:\nThe first line contains an integer n (from 1 to 30).\nThen n lines of the form «city temperature» follow: the city is one word (the cities don't repeat), the temperature is an integer from -50 to 50.\n\nOutput:\nOne line: the name of the city and its temperature separated by a space.",
    "method": "We iterate over the keys and keep the \"best\" key in the variable best. An empty string means there is no best one yet. The strict comparison > doesn't replace the best city when the temperature is equal, so the one that came earlier wins."
   },
   {
    "q": "Raise all the prices in a price list by p percent. The new price is the integer part of price * (100 + p) / 100. Change the values right in the dictionary while iterating over its keys, and then print the dictionary.\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nThen n lines of the form «item price» follow: the item is one word (no repeats), the price is an integer from 1 to 10000.\nThe last line contains an integer p (from 0 to 100).\n\nOutput:\nn lines of the form «item new_price» in input order, and then the line «Итого: S» (total), where S is the sum of the new prices.",
    "method": "Changing the values of existing keys while iterating is allowed — the size of the dictionary doesn't change. Integer division // gives the integer part right away. We accumulate the sum during the second iteration, at the same time as printing."
   },
   {
    "q": "Remove from a warehouse all items with fewer than k pieces and print the remaining ones. Delete keys with the del statement, iterating not over the dictionary itself but over the list of its keys list(stock).\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nThen n lines of the form «item quantity» follow (the items don't repeat, the quantity is an integer from 0 to 1000).\nThe last line contains an integer k (from 0 to 1000).\n\nOutput:\nThe first line is the number of remaining items. Then the remaining items, one per line, in the form «item quantity» in input order. If no items are left, print «Склад пуст» (the warehouse is empty) after the line «0».",
    "method": "You can't delete keys while iterating over the dictionary itself — you'll get a RuntimeError. So we iterate over list(stock): it's a separate list, and we delete from the dictionary. An empty dictionary is falsy, which is handy for the «Склад пуст» check."
   },
   {
    "q": "Fill a nested dictionary of grades: student → (subject → grade), and then answer a query.\n\nInput:\nThe first line contains an integer n (from 1 to 30).\nThen n lines of the form «name subject grade» follow (one word, one word, an integer from 1 to 5). If a «name subject» pair repeats, the last grade is considered correct.\nThe last line contains a query «name subject».\n\nOutput:\nThe first line is the number of distinct students. The second line is the student's grade in the subject from the query, or «Нет данных» (no data) if there is no such grade.",
    "method": "Before writing marks[name][subject], the inner dictionary must exist, so for a new name we first create marks[name] = {}. For the query we check both levels with and: if the name is missing, the second check isn't performed and no KeyError occurs."
   },
   {
    "q": "Group words by their first letter: build a dictionary letter → list of words. Print the groups in alphabetical order of the letters.\n\nInput:\nOne line — 1 to 50 words separated by spaces (words of lowercase letters, they may repeat).\n\nOutput:\nFor each first letter, in alphabetical order, a line of the form «letter: word word ...». The words in a group come in the order of their appearance in the line (repeats are kept).",
    "method": "For a new letter we create an empty list, then add the word with the append() method directly to the value groups[first]. We sort the keys with list(groups) and sort(), and join the list of words with join()."
   },
   {
    "q": "Keep a grade book: each student has a list of their grades. For each student, print all the grades and the average.\n\nInput:\nThe first line contains an integer n (from 1 to 50).\nThen n lines of the form «name grade» follow (the name is one word, the grade is an integer from 1 to 5). One student may occur many times.\n\nOutput:\nFor each student, in the order of first appearance, a line «name: grades separated by spaces; среднее X» (average), where X is the arithmetic mean with two digits after the decimal point.",
    "method": "A dictionary of lists: for a new name we create an empty list and add grades with append(). When printing, we go through the list with a loop: we accumulate the sum and turn the numbers into strings for join(). The average is the sum divided by len(); the :.2f format gives two digits after the point."
   }
  ],
  "quiz": [
   {
    "q": "What does the loop for k in d iterate over if d is a dictionary?",
    "o": [
     "The values",
     "The keys",
     "Pairs (key, value)",
     "Indexes 0, 1, 2…"
    ],
    "e": "A for loop over a dictionary yields the keys; the value is obtained as d[k]."
   },
   {
    "q": "In what order does a for loop yield the keys of the dictionary d = {} after d['b'] = 1; d['a'] = 2?",
    "o": [
     "a, b — alphabetically",
     "Randomly",
     "b, a — in insertion order",
     "a, b — by value"
    ],
    "e": "Starting with Python 3.7, a dictionary keeps the insertion order of its keys."
   },
   {
    "q": "How do you print the pairs of the dictionary stock in alphabetical order of the keys?",
    "o": [
     "stock.sort(), then for k in stock",
     "names = list(stock); names.sort(); for k in names: print(k, stock[k])",
     "for k in stock.sort(): print(k)",
     "A dictionary is always printed alphabetically"
    ],
    "e": "A dictionary has no sort() method. We make a list of keys list(stock) and sort it."
   },
   {
    "q": "What happens if you execute del d[k] inside for k in d?",
    "o": [
     "The key is deleted, the loop continues",
     "Nothing changes",
     "A RuntimeError: the dictionary changed size during iteration",
     "All keys are deleted"
    ],
    "e": "You can't change the size of a dictionary while iterating over it; iterate over list(d)."
   },
   {
    "q": "Can you change the values of existing keys while iterating with for k in d?",
    "o": [
     "Yes, the size of the dictionary doesn't change",
     "No, you'll get a RuntimeError",
     "Only for numeric values",
     "Only if the keys are strings"
    ],
    "e": "Assigning d[k] = new_value for an existing key doesn't change the size of the dictionary, so it's allowed."
   },
   {
    "q": "d = {'Анна': {'возраст': 15}}. How do you get 15?",
    "o": [
     "d['возраст']['Анна']",
     "d['Анна', 'возраст']",
     "d['Анна']['возраст']",
     "d.Анна.возраст"
    ],
    "e": "First the key of the outer dictionary, then the key of the inner one."
   },
   {
    "q": "marks = {}. What happens with marks['Анна']['физика'] = 5?",
    "o": [
     "The nested dictionary is created automatically",
     "KeyError: 'Анна'",
     "marks becomes {'физика': 5}",
     "Nothing"
    ],
    "e": "The inner dictionary marks['Анна'] doesn't exist yet. You first need marks['Анна'] = {}."
   },
   {
    "q": "groups = {'а': ['арбуз']}. What will groups['а'].append('айва'); print(groups) print?",
    "o": [
     "{'а': ['арбуз', 'айва']}",
     "{'а': None}",
     "{'а': 'арбуз', 'а': 'айва'}",
     "An error"
    ],
    "e": "append() changes the list value in place."
   },
   {
    "q": "Why is d[k] = d[k].append(x) a mistake?",
    "o": [
     "append() can't be called on a dictionary value",
     "append() returns None, and None will be stored in d[k]",
     "It will add x twice",
     "This is correct code"
    ],
    "e": "append() returns nothing; just write d[k].append(x)."
   },
   {
    "q": "books = [{'год': 1869}, {'год': 1967}]. What will print(books[1]['год']) print?",
    "o": [
     "1869",
     "An error",
     "{'год': 1967}",
     "1967"
    ],
    "e": "books[1] is the second dictionary of the list, ['год'] is its value."
   }
  ]
 },
 "pyj-12-3": {
  "body": "## Dictionary methods: why we need them\nYou already know how to work with a dictionary using square brackets and the `in` operator, and how to iterate over it with a `for k in d` loop. That's enough for any task, but the code turns out longer than it could be. A dictionary has **methods** — built-in actions called with a dot, just like for strings and lists: `d.get(...)`, `d.keys()` and so on. In this lesson we'll look at the five most used ones:\n\n- `get()` — safely get a value by key;\n- `keys()` — all the keys;\n- `values()` — all the values;\n- `items()` — all the \"key — value\" pairs;\n- `update()` — add or update many pairs at once.\n\nThe other methods (`pop()`, `setdefault()`, `copy()` and others) will come in the next lesson.\n\n## The `get()` method\n### The problem: KeyError\nAccessing a missing key with `d[key]` stops the program:\n\n```python\nprices = {\"хлеб\": 45, \"молоко\": 89}\nprint(prices[\"сыр\"])   # KeyError: 'сыр'\n```\n\nUntil now we have protected ourselves with an `if key in d` check. The `get()` method does the same thing more briefly.\n\n### How get() works\n`d.get(key)` returns the value if the key exists, and the special value `None` (\"nothing\") if it doesn't. No error occurs.\n\n```python\nprices = {\"хлеб\": 45, \"молоко\": 89}\nprint(prices.get(\"хлеб\"))   # 45\nprint(prices.get(\"сыр\"))    # None\n```\n\nYou can check that `get()` returned \"nothing\" with the `is` operator you already know: `None` exists in a single instance, so it's customary to compare it using `is`.\n\n```python\nprices = {\"хлеб\": 45}\nprice = prices.get(\"сыр\")\nif price is None:\n    print(\"Такого товара нет\")\n# Такого товара нет\n```\n\n### A default value\nAs the second argument you can specify what to return instead of `None` if the key is missing:\n\n```python\nprices = {\"хлеб\": 45, \"молоко\": 89}\nprint(prices.get(\"сыр\", 0))                 # 0\nprint(prices.get(\"сыр\", \"нет в продаже\"))   # нет в продаже\nprint(prices.get(\"хлеб\", 0))                # 45 — the key exists, the default value isn't used\n```\n\nImportant: `get()` **adds nothing** to the dictionary. After `prices.get(\"сыр\", 0)` the key `\"сыр\"` is still not in the dictionary.\n\n### get() instead of if ... in\nCompare two fragments that mean the same thing:\n\n```python\nprices = {\"хлеб\": 45, \"молоко\": 89}\nname = \"сыр\"\n# with if\nif name in prices:\n    price = prices[name]\nelse:\n    price = 0\n# with get\nprice = prices.get(name, 0)\n```\n\n### A counter with get()\nThe best-known use of `get()` is counting. The \"if it exists, increase it, otherwise create 1\" pattern turns into a single line:\n\n```python\ntext = \"банан\"\ncounts = {}\nfor ch in text:\n    counts[ch] = counts.get(ch, 0) + 1\nprint(counts)   # {'б': 1, 'а': 2, 'н': 2}\n```\n\nIf the character isn't there yet, `get` returns 0 and 1 is written to the dictionary; if it is, the current count is returned and one more is written.\n\n> Use d[k] when the key must be there (the error will help you find a bug), and d.get(k, default) when a missing key is a normal situation.\n\n## The `keys()` method\n`d.keys()` returns all the keys of a dictionary. The result is a special \"view\" object `dict_keys`:\n\n```python\nperson = {\"имя\": \"Анна\", \"возраст\": 25, \"город\": \"Казань\"}\nprint(person.keys())   # dict_keys(['имя', 'возраст', 'город'])\n```\n\n### What you can do with keys()\nA view can be iterated over with a loop, checked for membership with `in`, measured with `len()` and turned into a list with the `list()` function:\n\n```python\nperson = {\"имя\": \"Анна\", \"возраст\": 25}\nfor k in person.keys():\n    print(k)\n# имя\n# возраст\nprint(\"имя\" in person.keys())   # True\nprint(len(person.keys()))        # 2\nkeys = list(person.keys())\nkeys.sort()\nprint(keys)                      # ['возраст', 'имя']\n```\n\nNote: `for k in person.keys()` and `for k in person` do the same thing, as do `\"имя\" in person.keys()` and `\"имя\" in person`. The short form is used more often, and `keys()` is written when you want to emphasize that you're working specifically with keys, or when you need the set of keys itself.\n\n### A view is \"live\"\nA view doesn't copy the keys, it \"looks\" into the dictionary. If the dictionary changes, the view shows it immediately:\n\n```python\nd = {\"a\": 1}\nks = d.keys()\nd[\"b\"] = 2\nprint(ks)   # dict_keys(['a', 'b'])\n```\n\nA view can't be indexed: `d.keys()[0]` raises a `TypeError`. If you need an element by index, make a list first: `list(d.keys())[0]`.\n\n### Common keys of two dictionaries\nA keys view supports the set operations you have studied: `&` (intersection), `|` (union), `-` (difference). The result is an ordinary set.\n\n```python\na = {\"x\": 1, \"y\": 2, \"z\": 3}\nb = {\"y\": 20, \"z\": 30, \"w\": 40}\ncommon = a.keys() & b.keys()\nprint(len(common))          # 2\nonly_a = a.keys() - b.keys()\nprint(only_a)               # {'x'}\n```\n\n## The `values()` method\n`d.values()` returns all the values of a dictionary — a `dict_values` view, in the same order as the keys.\n\n```python\nstock = {\"яблоки\": 5, \"груши\": 0, \"сливы\": 3}\nprint(stock.values())   # dict_values([5, 0, 3])\n```\n\n### Iterating over values\nWhen you don't need the keys, only the values — for example, to calculate a sum or find the maximum — iterate over `values()`:\n\n```python\nstock = {\"яблоки\": 5, \"груши\": 0, \"сливы\": 3}\ntotal = 0\nbiggest = 0\nfor qty in stock.values():\n    total += qty\n    if qty > biggest:\n        biggest = qty\nprint(total)     # 8\nprint(biggest)   # 5\n```\n\n### Checking whether a value exists\nThe `in` operator for a dictionary searches only among the **keys**. To find out whether there is such a **value**, apply `in` to `values()`:\n\n```python\nphones = {\"Анна\": \"111\", \"Борис\": \"222\"}\nprint(\"222\" in phones)            # False — there is no such key\nprint(\"222\" in phones.values())   # True\n```\n\nValues, unlike keys, can repeat — `values()` shows all the repeats. If you need the distinct values, turn them into a set: `set(d.values())`.\n\n```python\ngrades = {\"Аня\": 5, \"Боря\": 4, \"Вика\": 5}\nprint(list(grades.values()))   # [5, 4, 5]\nprint(len(set(grades.values())))   # 2 — there are two distinct grades\n```\n\n## The `items()` method\n`d.items()` returns all the pairs of a dictionary as **tuples** `(key, value)`:\n\n```python\nprices = {\"хлеб\": 45, \"молоко\": 89}\nprint(prices.items())   # dict_items([('хлеб', 45), ('молоко', 89)])\n```\n\n### Iterating over pairs with unpacking\nThe main use of `items()` is a loop in which both the key and the value are available at once. Each tuple is unpacked into two variables, as you did with tuples:\n\n```python\nprices = {\"хлеб\": 45, \"молоко\": 89, \"сыр\": 350}\nfor name, price in prices.items():\n    print(f\"{name}: {price} руб.\")\n# хлеб: 45 руб.\n# молоко: 89 руб.\n# сыр: 350 руб.\n```\n\nThis is shorter and clearer than `for name in prices:` plus `prices[name]` in the loop body. That's why, when you need both the key and the value, you almost always write `items()`.\n\n### Searching by value\nWith `items()` it's convenient to find a key by its value — for example, a name by a phone number:\n\n```python\nphones = {\"Анна\": \"111\", \"Борис\": \"222\", \"Вера\": \"222\"}\nfor name, phone in phones.items():\n    if phone == \"222\":\n        print(name)\n# Борис\n# Вера\n```\n\n### \"Inverting\" a dictionary\nYou can swap keys and values in a single loop. If values repeated, the last key will remain in the new dictionary:\n\n```python\nen_ru = {\"cat\": \"кошка\", \"dog\": \"собака\"}\nru_en = {}\nfor en, ru in en_ru.items():\n    ru_en[ru] = en\nprint(ru_en)   # {'кошка': 'cat', 'собака': 'dog'}\n```\n\n### Pairs in alphabetical order\n`list(d.items())` gives a list of tuples. The `sort()` method sorts tuples by the first element (the key), and in case of a tie — by the second:\n\n```python\nstock = {\"сливы\": 3, \"апельсины\": 10, \"груши\": 7}\npairs = list(stock.items())\npairs.sort()\nfor name, qty in pairs:\n    print(name, qty)\n# апельсины 10\n# груши 7\n# сливы 3\n```\n\n### Changing values while iterating over items()\nThe variable `price` in the loop is just a copy of a reference to the value. Assigning a new number to it **won't change** the dictionary. You have to change it through the key:\n\n```python\nprices = {\"чай\": 100, \"кофе\": 200}\nfor name, price in prices.items():\n    price = price * 2            # the dictionary hasn't changed\n    prices[name] = price         # but this way it has\nprint(prices)   # {'чай': 200, 'кофе': 400}\n```\n\nAs with ordinary iteration, you can't add or delete keys inside such a loop.\n\n## The `update()` method\n`d.update(other_dictionary)` adds all the pairs from another dictionary to `d`. If a key already existed, its value is **replaced** with the new one; if it didn't, the pair is added to the end. The method changes `d` in place and returns `None`.\n\n```python\nsettings = {\"тема\": \"светлая\", \"язык\": \"ru\"}\nsettings.update({\"язык\": \"en\", \"шрифт\": 14})\nprint(settings)   # {'тема': 'светлая', 'язык': 'en', 'шрифт': 14}\n```\n\n### Default values plus user settings\nA classic technique: start with a dictionary of default settings and \"cover\" it with the user's settings. Whichever is called later, its values remain:\n\n```python\ndefaults = {\"тема\": \"светлая\", \"язык\": \"ru\", \"звук\": \"вкл\"}\nuser = {\"звук\": \"выкл\"}\nconfig = {}\nconfig.update(defaults)\nconfig.update(user)\nprint(config)   # {'тема': 'светлая', 'язык': 'ru', 'звук': 'выкл'}\n```\n\n### update() with keyword arguments and a list of pairs\nIf the keys are strings that are valid variable names, the pairs can be passed as keyword arguments. `update()` also accepts a list of two-element tuples:\n\n```python\nd = {\"a\": 1}\nd.update(b=2, c=3)\nprint(d)   # {'a': 1, 'b': 2, 'c': 3}\nd.update([(\"a\", 10), (\"d\", 4)])\nprint(d)   # {'a': 10, 'b': 2, 'c': 3, 'd': 4}\n```\n\n### A common mistake with update()\n`update()` returns nothing, so assigning its result is pointless:\n\n```python\nd = {\"a\": 1}\nd = d.update({\"b\": 2})\nprint(d)   # None — the dictionary is lost!\n```\n\nThe right way is to just call the method: `d.update({\"b\": 2})`.\n\n## Comparing the approaches\n- Get a value that definitely exists: `d[k]`. One that might not exist: `d.get(k, default)`.\n- Iterate over keys: `for k in d` (or `d.keys()`). Values: `for v in d.values()`. Pairs: `for k, v in d.items()`.\n- Check a key: `k in d`. Check a value: `v in d.values()`.\n- Add one pair: `d[k] = v`. Many pairs: `d.update(other)`.\n\n## Common mistakes\n- **Expecting get() to add a key.** It only reads. To write, you still need `d[k] = ...`.\n- **Indexing a view.** `d.keys()[0]` is an error; use `list(d.keys())[0]`.\n- **Looking for a value with in d.** `in` on a dictionary looks only at the keys; for values you need `d.values()`.\n- **Forgetting the parentheses.** `for k, v in d.items:` without `()` is an error: the method itself is iterated over, not its result.\n- **Writing for k, v in d: without items().** Then Python will try to unpack each **key** into two parts and raise an error (or give an unexpected result for two-character keys).\n- **Assigning the result of update().** `d = d.update(...)` turns `d` into `None`.\n\n## Summary\n- `get(k, default)` — a value without the risk of a `KeyError`; handy for counters: `d[k] = d.get(k, 0) + 1`.\n- `keys()`, `values()`, `items()` — \"live\" views of the keys, values and pairs; they are iterated over, checked with `in` and turned into lists.\n- `for k, v in d.items()` — the standard way to iterate over a dictionary when you need both keys and values.\n- `update()` adds and overwrites pairs from another dictionary, changing the dictionary in place.",
  "tasks": [
   {
    "q": "The program already has a price dictionary prices = {\"хлеб\": 45, \"молоко\": 89, \"сыр\": 350, \"чай\": 120}. For each item in the query, print its price using the get() method. If the item is missing, get() must return the string «нет в продаже» (not on sale).\n\nInput:\nOne line — 1 to 10 item names separated by spaces.\n\nOutput:\nFor each item in the query — a line «item: price» or «item: нет в продаже».",
    "method": "The get() method with a second argument returns the value by key, and if the key is missing — the default value. No if check and no KeyError are needed."
   },
   {
    "q": "Count how many times each character of a string occurs, using a dictionary and the get() method: counts[ch] = counts.get(ch, 0) + 1. Don't count spaces.\n\nInput:\nOne line 1 to 100 characters long (it contains at least one character that is not a space).\n\nOutput:\nFor each distinct character (except the space), in the order of first appearance, a line «character count».",
    "method": "get(ch, 0) returns the current count, or 0 for a new character; we add 1 to it and write it back. The order of the keys is the order of first appearance, so printing via items() comes out as needed."
   },
   {
    "q": "Read a «word → translation» dictionary and print the number of words and all the words (keys) in alphabetical order. Get the keys with the keys() method.\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nThen n lines of the form «word translation» follow (both are one word; the words don't repeat).\n\nOutput:\nThe first line is the number of words. The second line is all the words separated by spaces in alphabetical order.",
    "method": "keys() returns a view of the keys. It can't be sorted directly, so we turn it into a list list(d.keys()) and sort it with the sort() method. len() works for a view too."
   },
   {
    "q": "Calculate the total sum, the largest value and the number of zero values in an «item → quantity» dictionary. Iterate only over the values with the values() method.\n\nInput:\nThe first line contains an integer n (from 1 to 30).\nThen n lines of the form «item quantity» follow (the items don't repeat, the quantity is an integer from 0 to 1000).\n\nOutput:\nThree lines: the sum of all quantities; the largest quantity; how many items have quantity 0.",
    "method": "When the keys aren't needed, we iterate over d.values(). We accumulate the sum in total, find the maximum by comparison (the quantities are non-negative, so the initial value 0 works), and count zeros with a separate counter."
   },
   {
    "q": "Print the pairs of a «name → age» dictionary in the form «name=age», separated by semicolons. Iterate over the pairs with the items() method using unpacking.\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nThen n lines of the form «name age» follow (the names don't repeat, the age is an integer from 0 to 120).\n\nOutput:\nOne line: all the «name=age» pairs in input order, separated by the «;» character without spaces. The second line contains the names of those who are 18 or older, separated by spaces, or «Нет» (no) if there are none.",
    "method": "for name, age in ages.items() gives the key and the value at once. We put the «name=age» strings into a list and join them with join(\";\"). We collect the adults into a second list; an empty list is falsy — then we print «Нет»."
   },
   {
    "q": "\"Invert\" an English-Russian dictionary into a Russian-English one using items(), and translate Russian words back into English.\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nThen n lines of the form «english русский» follow (neither the English nor the Russian words repeat).\nThe last line contains Russian words separated by spaces (1 to 10 words).\n\nOutput:\nOne line — the translations of the words from the last line separated by spaces. If a word is not in the dictionary, print «?» instead of the translation.",
    "method": "Iterating over en_ru.items(), we write the pair the other way round into a new dictionary: ru_en[ru] = en. We get the translation with the get() method with the default value «?»."
   },
   {
    "q": "Build the final settings of a program. The program already has default settings defaults = {\"theme\": \"light\", \"lang\": \"ru\", \"font\": \"12\"}. Read the user's settings into a separate dictionary and apply them on top of a copy of the default settings with the update() method.\n\nInput:\nThe first line contains an integer n (from 0 to 10).\nThen n lines of the form «key value» follow (both are one word, the keys don't repeat).\n\nOutput:\nFor each pair of the final settings, in the order of the keys of the final dictionary, a line «key: value».",
    "method": "First we copy the default values into an empty config with update(defaults), then update(user): existing keys are overwritten, new ones are added to the end. defaults itself doesn't change."
   },
   {
    "q": "Merge two price lists. The prices from the second list are newer: if an item is in both, the price from the second one is correct. Use update(), and then print the items in alphabetical order.\n\nInput:\nThe first line contains an integer n (from 1 to 20), followed by n lines «item price» — the first price list.\nThen a line with an integer m (from 1 to 20), followed by m lines «item price» — the second price list.\nAn item is one word of lowercase letters, a price is an integer from 1 to 10000. Within one price list the items don't repeat.\n\nOutput:\nAll the items of the merged price list in alphabetical order, one per line: «item price». The last line is «Обновлено: k» (updated), where k is how many items of the second list were already in the first one.",
    "method": "The number of updated items must be counted BEFORE update(), while the old dictionary hasn't changed yet. Then old.update(new) overwrites the prices and adds new items. list(old.items()) with sort() sorts the pairs by name."
   },
   {
    "q": "A phone book is stored as a «name → number» dictionary. Process queries: if a query is a name from the book, print the number (with the get() method); if a query is a number from the book (check via values()), print all the names with that number; otherwise print «Не найдено» (not found).\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nThen n lines of the form «name number» follow (the names don't repeat and consist of letters; the numbers consist of digits and may repeat).\nThen a line with an integer q (from 1 to 10) and q query lines (one word each).\n\nOutput:\nFor each query — one line: the number; or the names separated by spaces in the order of the book input; or «Не найдено».",
    "method": "get(x) without a second argument returns None if the key is missing; we check this with is not None. The in operator on a dictionary looks only at the keys, so we check whether the number exists in book.values(), and find the names by iterating over items()."
   },
   {
    "q": "Keep warehouse records using incoming and outgoing operations. Use get() for the current balance, and at the end print the items via items() in alphabetical order.\n\nInput:\nThe first line contains an integer n (from 1 to 50).\nThen n lines of the form «item change» follow: the item is one word of lowercase letters, the change is an integer from -1000 to 1000 (positive — incoming, negative — outgoing).\n\nOutput:\nThe items with a positive final balance in alphabetical order, one per line: «item balance». If there are no such items, print «Склад пуст» (the warehouse is empty). The last line is «Всего: S» (total), where S is the sum of the positive balances.",
    "method": "stock.get(name, 0) + delta is the same pattern as for the counter: for a new item the balance starts at zero. At the end we sort the pairs list(stock.items()) and print only the positive balances. If none were printed, the sum is 0 — and that's exactly the «Склад пуст» case."
   }
  ],
  "quiz": [
   {
    "q": "d = {'a': 1}. What will d.get('b') return?",
    "o": [
     "A KeyError",
     "0",
     "None",
     "''"
    ],
    "e": "Without a second argument, get() returns None for a missing key."
   },
   {
    "q": "d = {'a': 1}. What will d.get('a', 100) return?",
    "o": [
     "1",
     "100",
     "None",
     "(1, 100)"
    ],
    "e": "The key exists, so the default value isn't used."
   },
   {
    "q": "Will the dictionary d change after d.get('x', 0) if there was no key 'x'?",
    "o": [
     "Yes, the pair 'x': 0 will appear",
     "No, get() only reads",
     "Yes, 'x': None will appear",
     "There will be an error"
    ],
    "e": "get() adds nothing to the dictionary."
   },
   {
    "q": "Which line correctly increases the counter of the character ch?",
    "o": [
     "counts[ch] += 1 for a new ch",
     "counts.get(ch) += 1",
     "counts[ch] = counts.get(ch, 0) + 1",
     "counts = counts.get(ch, 1)"
    ],
    "e": "get(ch, 0) returns 0 for a new character, then we add 1."
   },
   {
    "q": "What will print(list({'x': 1, 'y': 2}.keys())) print?",
    "o": [
     "['x', 'y']",
     "[1, 2]",
     "[('x', 1), ('y', 2)]",
     "dict_keys(['x', 'y'])"
    ],
    "e": "list() turns a keys view into an ordinary list."
   },
   {
    "q": "phones = {'Анна': '111'}. What will print('111' in phones) print?",
    "o": [
     "True",
     "False",
     "An error",
     "'Анна'"
    ],
    "e": "in on a dictionary checks the keys; for values you need '111' in phones.values()."
   },
   {
    "q": "What does the loop for k, v in d.items() yield at each step?",
    "o": [
     "The key in k, the index in v",
     "The key in k and the value in v",
     "The value in k and the key in v",
     "Two keys in a row"
    ],
    "e": "items() yields (key, value) tuples, which are unpacked into k and v."
   },
   {
    "q": "What happens with d.keys()[0]?",
    "o": [
     "The first key",
     "The first value",
     "A TypeError: a view can't be indexed",
     "None"
    ],
    "e": "Make a list first: list(d.keys())[0]."
   },
   {
    "q": "a = {'x': 1, 'y': 2}; a.update({'y': 20, 'z': 3}). What is a equal to?",
    "o": [
     "{'x': 1, 'y': 2, 'z': 3}",
     "{'y': 20, 'z': 3}",
     "{'x': 1, 'y': 2, 'y': 20, 'z': 3}",
     "{'x': 1, 'y': 20, 'z': 3}"
    ],
    "e": "update() overwrites the existing key y and adds the new key z."
   },
   {
    "q": "d = {'a': 1}; d = d.update({'b': 2}). What will d contain?",
    "o": [
     "{'a': 1, 'b': 2}",
     "None",
     "{'b': 2}",
     "An error"
    ],
    "e": "update() changes the dictionary in place and returns None, and we assigned that value to d."
   }
  ]
 }
});
