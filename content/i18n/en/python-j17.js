addTranslations("en", {
 "pyj-9-3": {
  "body": "## Nested lists\nIn previous lessons, list elements were numbers, strings, and boolean values. But a list element can be **any** value — including another list. A list whose elements are themselves lists is called a **nested list** (or a \"list of lists\"). We already caught a glimpse of this notation in the first lesson on lists; now let's look at it in detail.\n\nWhy do we need this? A lot of real-world data is organized as a **table**: rows and columns. A class's grades in several subjects, a timetable by days and periods, a tic-tac-toe board, seats in a cinema, the pixels of an image. A one-dimensional list is a single row of a table. And the whole table is a list of rows, that is, a list of lists.\n\n```python\nmarks = [\n    [5, 4, 5],    # Anya's grades\n    [3, 4, 4],    # Borya's grades\n    [5, 5, 5],    # Vika's grades\n]\nprint(marks)        # [[5, 4, 5], [3, 4, 4], [5, 5, 5]]\nprint(len(marks))   # 3 — the outer list has three elements (three rows)\n```\n\nNote: the elements of the outer list are separated by commas, as usual, and each element is a list in its own square brackets. Python allows writing it over several lines with indentation inside brackets: this makes the table much easier to read. A comma after the last row is also allowed.\n\nA two-dimensional list in which all rows have the same length is often called a **matrix**. People say \"a 3 by 4 matrix\" — three rows of four elements each.\n\n### Accessing elements: two indices\nThe first index selects a **row** — an element of the outer list, which is itself a list. You can immediately apply a second index to that list and get an **element** in that row:\n\n```python\nmarks = [[5, 4, 5], [3, 4, 4], [5, 5, 3]]\nprint(marks[1])       # [3, 4, 4] — the whole second row\nprint(marks[1][0])    # 3 — the first element of the second row\nprint(marks[2][2])    # 3\nprint(marks[-1][-1])  # 3 — the last element of the last row\nprint(marks[0][1:])   # [4, 5] — a slice of the first row\n```\n\nThe expression `marks[1][0]` is read from left to right: first `marks[1]` — that's the list `[3, 4, 4]`, then index `0` is taken from it. You can do the same in two steps using an intermediate variable:\n\n```python\nrow = marks[1]\nprint(row[0])   # 3\n```\n\nA handy rule to remember: **row first, then column** — `table[row][column]`. Numbering, as always, starts at zero, and negative indices work too.\n\n### Row length and table size\n`len()` of the outer list is the number of rows, and `len()` of an individual row is the number of elements in it:\n\n```python\ntable = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]]\nprint(len(table))      # 3 — rows\nprint(len(table[0]))   # 4 — columns (elements in the first row)\n```\n\nThe rows of a nested list don't have to be the same length. Such lists are sometimes called \"jagged\":\n\n```python\ngroups = [[\"Аня\", \"Боря\"], [\"Вика\"], [\"Гоша\", \"Даша\", \"Ева\"]]\nprint(len(groups[1]))   # 1\nprint(len(groups[2]))   # 3\n```\n\nWith jagged lists you can't take the number of columns from the first row: each row has its own length, and you need to find it with `len()` for each row separately.\n\n### Changing elements\nA nested list is mutable at both levels. You can replace an individual element inside a row, or you can replace an entire row:\n\n```python\nboard = [[\".\", \".\", \".\"], [\".\", \".\", \".\"], [\".\", \".\", \".\"]]\nboard[1][1] = \"X\"          # move to the center\nboard[0][2] = \"O\"\nprint(board)   # [['.', '.', 'O'], ['.', 'X', '.'], ['.', '.', '.']]\n\nboard[2] = [\"X\", \"X\", \"X\"] # replaced the whole bottom row\nprint(board[2])            # ['X', 'X', 'X']\n```\n\nAll the techniques you know apply to a row of a nested list: `append()`, `del`, `+=`. For example, let's add a new grade for Borya and a new row for a new student:\n\n```python\nmarks = [[5, 4], [3, 4]]\nmarks[1].append(5)      # appended an element to the second row\nmarks.append([4, 4])    # appended a new row to the end of the table\nprint(marks)            # [[5, 4], [3, 4, 5], [4, 4]]\n```\n\nDon't confuse these two calls: `marks[1].append(5)` changes the **inner** list, while `marks.append([4, 4])` changes the **outer** one.\n\n### Iterating over a nested list\nTo go through all the elements of a table, you need **nested loops**: the outer one iterates over rows, the inner one over the elements of a row.\n\n```python\ntable = [[1, 2, 3], [4, 5, 6]]\nfor row in table:\n    for x in row:\n        print(x, end=\" \")\n    print()   # move to a new line after each row of the table\n# 1 2 3\n# 4 5 6\n```\n\nIf you need row and column numbers (for example, to change an element or print its position), iterate over **indices**:\n\n```python\ntable = [[1, 2, 3], [4, 5, 6]]\nfor i in range(len(table)):\n    for j in range(len(table[i])):\n        table[i][j] = table[i][j] * 10\nprint(table)   # [[10, 20, 30], [40, 50, 60]]\n```\n\nHere `len(table[i])` is taken for each row separately, so this code also works correctly with jagged lists. By tradition, the row index is called `i` (or `r` for row), and the column index `j` (or `c` for column).\n\nPrinting a table row separated by spaces is convenient with the `join()` method. It only joins strings, so numbers must first be converted to strings:\n\n```python\ntable = [[1, 2, 3], [4, 5, 6]]\nfor row in table:\n    parts = []\n    for x in row:\n        parts.append(str(x))\n    print(\" \".join(parts))\n# 1 2 3\n# 4 5 6\n```\n\n### Calculations by rows and columns\nThe sum of each row is an accumulator that is reset before each row:\n\n```python\ntable = [[1, 2, 3], [4, 5, 6]]\nfor row in table:\n    total = 0\n    for x in row:\n        total += x\n    print(total)\n# 6\n# 15\n```\n\nThe sum of each **column** — the outer loop goes over column numbers, the inner one over rows:\n\n```python\ntable = [[1, 2, 3], [4, 5, 6]]\nfor j in range(len(table[0])):\n    total = 0\n    for i in range(len(table)):\n        total += table[i][j]\n    print(total)\n# 5\n# 7\n# 9\n```\n\nA square matrix (as many rows as columns) has a **main diagonal** — the elements whose row number equals their column number: `m[0][0]`, `m[1][1]`, `m[2][2]`. A single loop is enough for it:\n\n```python\nm = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]\ndiag = 0\nfor i in range(len(m)):\n    diag += m[i][i]\nprint(diag)   # 15 (1 + 5 + 9)\n```\n\n### Building a nested list in a loop\nMost often a table isn't written out by hand but **built** in a loop: you create an empty outer list, and for each row you assemble an inner list and add it with `append()`.\n\n```python\nn = 3\ntable = []\nfor i in range(1, n + 1):\n    row = []\n    for j in range(1, n + 1):\n        row.append(i * j)\n    table.append(row)\nprint(table)   # [[1, 2, 3], [2, 4, 6], [3, 6, 9]]\n```\n\nIt's important that `row = []` is **inside** the outer loop: a new, separate list is created for each row.\n\nA table is read from input the same way. Suppose the first line contains the number of rows `n`, followed by `n` lines of numbers separated by spaces:\n\n```python\nn = int(input())            # input: 2\nmatrix = []\nfor i in range(n):\n    row = []\n    for p in input().split():   # input: \"1 2 3\", then \"4 5 6\"\n        row.append(int(p))\n    matrix.append(row)\nprint(matrix)               # [[1, 2, 3], [4, 5, 6]]\n```\n\nFor game boards made of characters, the `list()` function is handy: it turns the string `\"..#.\"` into a list of characters `['.', '.', '#', '.']`, and each character can then be changed.\n\n```python\nfield = []\nfor line in [\"..#\", \"#..\"]:\n    field.append(list(line))\nfield[0][0] = \"@\"\nprint(field)   # [['@', '.', '#'], ['#', '.', '.']]\nfor row in field:\n    print(\"\".join(row))\n# @.#\n# #..\n```\n\n### Pitfall: repeating a nested list\nIt's tempting to create an empty table of zeros in a short way: `[[0] * 3] * 2`. But this is a **mistake**, and to understand why, you need to understand how lists are stored in memory (that's the second part of the lesson). Look at the result:\n\n```python\ngrid = [[0] * 3] * 2\nprint(grid)        # [[0, 0, 0], [0, 0, 0]] — looks correct\ngrid[0][0] = 7\nprint(grid)        # [[7, 0, 0], [7, 0, 0]] — BOTH rows changed!\n```\n\nThe `*` operator repeated not the row but a **reference** to one and the same row. We ended up with two \"address labels\" pointing to a single list. The correct way is to create rows in a loop so that each one is a new list:\n\n```python\ngrid = []\nfor i in range(2):\n    grid.append([0] * 3)    # [0] * 3 is evaluated anew at each step\ngrid[0][0] = 7\nprint(grid)        # [[7, 0, 0], [0, 0, 0]]\n```\n\nUsing `[0] * 3` inside a row is fine: numbers are immutable, so three identical references to `0` don't bother anyone — the assignment `grid[0][0] = 7` simply puts a reference to a different number into the cell.\n\n## Copying lists\n### Assignment doesn't copy\nRemember the lesson on variables: a variable is a **label** attached to an object in memory. The statement `b = a` doesn't create a new list; it attaches a second label to **the very same** list:\n\n```python\na = [1, 2, 3]\nb = a\nb.append(4)\nprint(a)   # [1, 2, 3, 4] — a \"changed\" too\nprint(b)   # [1, 2, 3, 4]\n```\n\nIn fact, only one single list changed, and `a` and `b` are just two names for it. This situation is called **aliasing**. For numbers and strings this was never a problem: they are immutable, and any \"change\" creates a new object. But a list changes **in place**, and the change is visible through all its names.\n\nThe `is` operator and the `id()` function help check whether it's the same object:\n\n```python\na = [1, 2, 3]\nb = a\nprint(b is a)            # True — one and the same object\nprint(id(a) == id(b))    # True — the same identifier\n```\n\n### Equality and identity: == and is\nFor lists it's important to distinguish two questions:\n\n- `a == b` — \"are the **values** the same?\" Lists are equal if they have the same elements in the same order.\n- `a is b` — \"is this **one and the same** object?\"\n\n```python\na = [1, 2, 3]\nb = [1, 2, 3]   # a separate list with the same elements\nc = a           # a second name for a\nprint(a == b)   # True  — the values match\nprint(a is b)   # False — these are two different lists\nprint(a is c)   # True  — this is one list\n```\n\nA copy of a list is exactly an object for which `==` gives `True` and `is` gives `False`: the values are the same, but it's a different list, and it can be changed independently.\n\n### Ways to make a copy\n**A slice without bounds** `a[:]` is the most common way. A slice always creates a new list, and a slice \"from start to end\" contains all the elements:\n\n```python\na = [1, 2, 3]\nb = a[:]\nb.append(4)\nprint(a)        # [1, 2, 3] — the original didn't change\nprint(b)        # [1, 2, 3, 4]\nprint(a is b)   # False\n```\n\n**The `list()` function** applied to a list also creates a new list with the same elements:\n\n```python\na = [\"x\", \"y\"]\nb = list(a)\nb[0] = \"z\"\nprint(a)   # ['x', 'y']\nprint(b)   # ['z', 'y']\n```\n\n**A loop with `append()`** is the longest way, but it lets you change or filter something along the way:\n\n```python\na = [3, -1, 4]\nb = []\nfor x in a:\n    b.append(x)\nprint(b, b is a)   # [3, -1, 4] False\n```\n\nConcatenation also produces a new list: `a + []` or `a + [5]`. Lists also have a special `copy()` method — we'll cover it in the lesson on list methods; it works the same way as `a[:]`.\n\n### When you need a copy\nA copy is made when you need to keep the original data while working with a modified version. For example, to show a list before and after processing:\n\n```python\nprices = [100, 250, 80]\nsale = prices[:]                 # a separate list for the new prices\nfor i in range(len(sale)):\n    sale[i] = sale[i] // 2\nprint(prices)   # [100, 250, 80]\nprint(sale)     # [50, 125, 40]\n```\n\nIf we had written `sale = prices`, both variables would show the already reduced prices — the old ones would be lost.\n\n### a += b and a = a + b\nNow we can explain a subtlety we mentioned in the previous lesson. `a += b` appends elements **to the same** list, while `a = a + b` creates a **new** list and moves the label `a` to it:\n\n```python\na = [1, 2]\nc = a\na += [3]\nprint(c)   # [1, 2, 3] — c sees the change: it's the same list\n\na = [1, 2]\nc = a\na = a + [3]\nprint(c)   # [1, 2] — a now points to a new list, c to the old one\nprint(a)   # [1, 2, 3]\n```\n\nAs long as a list has only one name, there's no difference. But when there are several names, it's important to understand whether the object is changed in place or a new one is created.\n\n### Shallow copy\nAll the methods above — `a[:]`, `list(a)`, a loop with `append(x)` — make a **shallow** copy. A new **outer** list is created, but the very same elements are put into it — the references are copied, not the objects themselves. For numbers and strings this doesn't matter: they can't be changed in place anyway. But for nested lists it does:\n\n```python\na = [[1, 2], [3, 4]]\nb = a[:]            # shallow copy\nb.append([5, 6])    # change the OUTER list of the copy\nprint(a)            # [[1, 2], [3, 4]] — the original is untouched\nb[0][0] = 99        # change an INNER list\nprint(a)            # [[99, 2], [3, 4]] — the original changed!\nprint(a[0] is b[0]) # True — a and b share their rows\n```\n\nThe outer lists of `a` and `b` are different, but the rows are the same. A change to a row made through `b` is also visible through `a`.\n\nThe `[[0] * 3] * 2` pitfall from the first part of the lesson works in a similar way: repetition with `*` also copies only references.\n\n### Deep copy\nA **deep** copy copies not only the outer list but also all the nested lists. For a table of numbers or strings it's easy to make with a loop: copy each row with a slice and add it to the new list.\n\n```python\na = [[1, 2], [3, 4]]\nb = []\nfor row in a:\n    b.append(row[:])   # a copy of each row\nb[0][0] = 99\nprint(a)               # [[1, 2], [3, 4]] — the original is intact\nprint(b)               # [[99, 2], [3, 4]]\nprint(a[0] is b[0])    # False\n```\n\nFor lists with deeper nesting (a list of lists of lists), Python's standard library has a ready-made deep copy function, `deepcopy()`, in the `copy` module. We'll learn to work with modules later; for tables, the loop approach is enough.\n\n### How to choose a method\n- You need a second **label** for the same list (rarely) — `b = a`.\n- You need an independent copy of a list of numbers or strings — `b = a[:]` or `b = list(a)`.\n- You need an independent copy of a **table** — a loop with `b.append(row[:])` for each row.\n- When in doubt, check with `is`: in an independent copy, neither the list itself nor its rows should be the same object as in the original.\n\n## Common mistakes\n- **Swapped indices.** `table[j][i]` instead of `table[i][j]`: the row number always comes first. For a non-square table, this mistake often ends with an `IndexError`.\n- **Taking the number of columns from the first row of a jagged list.** If rows have different lengths, use `len(table[i])` for each row.\n- **`[[0] * m] * n`.** All rows are one and the same list. Create rows in a loop.\n- **`row = []` outside the loop.** If you create a row once before the loop and add it over and over, you'll get several references to one list.\n- **`b = a` instead of a copy.** Changes made through `b` are visible through `a`. For a copy, write `a[:]` or `list(a)`.\n- **A shallow copy of a table.** `b = a[:]` copies only the outer list — the rows remain shared. For a table, copy each row.\n- **`==` instead of `is` (and vice versa).** `==` compares contents, `is` checks whether it's the same object.\n\n## Summary\n- A nested list is a list whose elements are lists; tables and game boards are stored this way.\n- Accessing an element: `table[i][j]` — row first, then column.\n- Traversing a table — nested loops; to change elements, iterate over indices.\n- A table is built in a loop: a new `row = []` for each row, then `table.append(row)`.\n- `b = a` doesn't copy but gives a second name to the same list; `==` compares values, `is` compares objects.\n- `a[:]`, `list(a)`, and a loop with `append()` make a shallow copy.\n- A deep copy of a table is a copy of each row: `b.append(row[:])` in a loop.",
  "tasks": [
   {
    "q": "Read a table of numbers into a nested list and print the element located in row r and column c (rows and columns are numbered from zero).\n\nInput:\nThe first line contains an integer n (from 1 to 10) — the number of rows in the table.\nEach of the next n lines contains m integers separated by spaces (m is from 1 to 10 and the same in all rows; each number is from -1000 to 1000).\nThe last line contains two integers r and c separated by a space (0 <= r < n, 0 <= c < m).\n\nOutput:\nA single number — the table element matrix[r][c].",
    "method": "Read the table row by row: for each of the n lines, split the input with split(), convert the parts to numbers, and collect them into a new list row, which is added to the outer list. The element is accessed with two indices: row first, then column — matrix[r][c]."
   },
   {
    "q": "Read a table of numbers and print the sum of the elements of each row.\n\nInput:\nThe first line contains an integer n (from 1 to 10) — the number of rows in the table.\nEach of the next n lines contains m integers separated by spaces (m is from 1 to 10 and the same in all rows; each number is from -1000 to 1000).\n\nOutput:\nn lines — the sum of the elements of each row of the table, in order.",
    "method": "The outer loop iterates over rows, the inner one over the elements of a row. The accumulator total is reset before each row; otherwise the row sums would add up with each other."
   },
   {
    "q": "Read a table of numbers and print the sum of the elements of each column.\n\nInput:\nThe first line contains an integer n (from 1 to 10) — the number of rows in the table.\nEach of the next n lines contains m integers separated by spaces (m is from 1 to 10 and the same in all rows; each number is from -1000 to 1000).\n\nOutput:\nA single line — m numbers separated by spaces: the sum of the first column, the second, and so on.",
    "method": "The outer loop goes over column numbers j (there are as many as elements in the first row), the inner one over row numbers i. The sums are converted to strings with str() and collected into a list so they can be printed with join()."
   },
   {
    "q": "You are given a square n by n table. Print the sum of the elements of the main diagonal (elements matrix[0][0], matrix[1][1], ... ) and, on the second line, the sum of the elements of the anti-diagonal (from the top right corner to the bottom left).\n\nInput:\nThe first line contains an integer n (from 1 to 10).\nEach of the next n lines contains n integers separated by spaces (each from -1000 to 1000).\n\nOutput:\nTwo lines: the sum of the main diagonal; the sum of the anti-diagonal.",
    "method": "On the main diagonal, the row number equals the column number: matrix[i][i]. On the anti-diagonal, row i holds the element of column n - 1 - i: in the first row it's the last one, in the last row the first. Both sums are accumulated in a single loop."
   },
   {
    "q": "Build an n by n multiplication table as a nested list (row i, column j holds the product (i + 1) * (j + 1)) and print it: each row of the table on a separate line, numbers separated by spaces.\n\nInput:\nA single integer n (from 1 to 9).\n\nOutput:\nn lines of n numbers separated by spaces.",
    "method": "For each row, create a new empty list row inside the outer loop, fill it with products, and add it to table. For output, convert the numbers of the row to strings and join them with a space using join()."
   },
   {
    "q": "Read a list of numbers and make a copy of it. In the copy, replace all negative numbers with zeros. Print the original list and then the copy — both with print().\n\nInput:\nA single line — from 1 to 20 integers separated by spaces (each from -100 to 100).\n\nOutput:\nTwo lines: the original list (unchanged) and the modified copy, in the form print() displays them.",
    "method": "The slice nums[:] creates a new list with the same elements, so changes to the copy don't affect the original. If you wrote copy_nums = nums, both variables would point to the same list, and the first line would contain zeros too."
   },
   {
    "q": "You are given two lines of words. Create lists a and b from them and print three answers: whether the lists are equal by value (a == b); whether b is the same object as a (a is b); and the same for the copy c = a[:] — the result of c is a.\n\nInput:\nTwo lines, each containing from 1 to 10 words separated by spaces.\n\nOutput:\nThree lines: True or False for a == b; for a is b; for c is a.",
    "method": "The == operator compares the contents of lists: the same elements in the same order. The is operator checks whether it's the same object. split() creates a new list every time, and the slice a[:] is also a new list, so is gives False in all cases, while == depends on the words."
   },
   {
    "q": "Read a table of numbers and make a deep copy of it. In the copy, replace all elements of the last row with zeros. Print the original table and then the copy: each row of the table on a separate line, numbers separated by spaces; between the tables print a line of three hyphens ---.\n\nInput:\nThe first line contains an integer n (from 1 to 10) — the number of rows in the table.\nEach of the next n lines contains m integers separated by spaces (m is from 1 to 10 and the same in all rows; each number is from -1000 to 1000).\n\nOutput:\nFirst the n lines of the original table, then the line ---, then the n lines of the modified copy.",
    "method": "A shallow copy matrix[:] would copy only the outer list, and the rows would remain shared — so the zeros would appear in the original. That's why we copy each row with the slice row[:] and add the copies to a new list. The variable last points to the last row of the copy, and changes made through it are visible in copy_m."
   },
   {
    "q": "Find the largest element in the table and its position. If there are several largest elements, choose the one that comes first when traversing the rows from top to bottom and left to right.\n\nInput:\nThe first line contains an integer n (from 1 to 10) — the number of rows in the table.\nEach of the next n lines contains m integers separated by spaces (m is from 1 to 10 and the same in all rows; each number is from -1000 to 1000).\n\nOutput:\nA single line — three numbers separated by spaces: the largest element, its row number, and its column number (numbered from zero).",
    "method": "The initial value of the maximum is the first element of the table, not 0; otherwise the answer would be wrong for a table of negative numbers. Iterate over indices with two nested loops and remember the position. A strict greater-than comparison (>) keeps the first of equal values."
   },
   {
    "q": "The Minesweeper game. You are given a field of characters: \"*\" is a mine, \".\" is an empty cell. For each empty cell, count how many mines are in the neighboring cells (horizontally, vertically, and diagonally, up to 8 neighbors in total) and write that digit into the cell. Leave the mines as they are. Print the resulting field.\n\nInput:\nThe first line contains an integer n (from 1 to 10) — the number of rows of the field.\nEach of the next n lines contains a row of the field; all rows have the same length (from 1 to 10 characters) and consist of the characters \"*\" and \".\".\n\nOutput:\nn lines — the field in which each empty cell is replaced by the number of neighboring mines (a digit from 0 to 8).",
    "method": "Store the field as a list of lists of characters: list(string) turns a string into a list of characters. Build the answer in a separate table result so as not to spoil the original field while counting neighbors. Iterate over neighbors with offsets di and dj from -1 to 1; the cell itself is not a mine, so it doesn't need to be excluded. The check 0 <= ni < n and 0 <= nj < m keeps you from going past the edge of the field (a negative index would take an element from the opposite edge, and an index that's too large would raise an IndexError)."
   }
  ],
  "quiz": [
   {
    "q": "What will this code print: t = [[1, 2], [3, 4], [5, 6]]; print(t[2][0])?",
    "o": [
     "2",
     "5",
     "[5, 6]",
     "3"
    ],
    "e": "t[2] is the third row [5, 6], and its element at index 0 is the number 5."
   },
   {
    "q": "What is len([[1, 2, 3], [4, 5, 6]])?",
    "o": [
     "6",
     "3",
     "2",
     "1"
    ],
    "e": "The outer list contains two elements — two rows."
   },
   {
    "q": "How do you access the element in the second row and third column of table t?",
    "o": [
     "t[2][3]",
     "t[3][2]",
     "t[2][1]",
     "t[1][2]"
    ],
    "e": "Numbering starts at zero: the second row is index 1, the third column is index 2; row first, then column."
   },
   {
    "q": "What will this code print: g = [[0] * 2] * 2; g[0][0] = 1; print(g)?",
    "o": [
     "[[1, 0], [0, 0]]",
     "[[1, 0], [1, 0]]",
     "[[1, 1], [0, 0]]",
     "Error"
    ],
    "e": "Multiplication repeated a reference to one and the same row, so the change is visible in both rows."
   },
   {
    "q": "What will this code print: a = [1, 2]; b = a; b.append(3); print(a)?",
    "o": [
     "[1, 2, 3]",
     "[1, 2]",
     "[3]",
     "None"
    ],
    "e": "b = a doesn't copy the list: both names point to the same object."
   },
   {
    "q": "Which statement creates an independent copy of a list of numbers a?",
    "o": [
     "b = a",
     "b = a[0]",
     "b = a[:]",
     "b is a"
    ],
    "e": "A slice without bounds creates a new list with the same elements."
   },
   {
    "q": "a = [1, 2]; b = [1, 2]. What will print(a == b, a is b) print?",
    "o": [
     "True True",
     "False False",
     "False True",
     "True False"
    ],
    "e": "The values are the same (==), but these are two different objects (is gives False)."
   },
   {
    "q": "a = [[1], [2]]; b = a[:]; b[0][0] = 9. What is a now?",
    "o": [
     "[[9], [2]]",
     "[[1], [2]]",
     "[[9], [9]]",
     "Error"
    ],
    "e": "A shallow copy copies only the outer list; the rows remain shared."
   },
   {
    "q": "What will this code print: a = [1]; c = a; a = a + [2]; print(c)?",
    "o": [
     "[1, 2]",
     "[2]",
     "[1]",
     "None"
    ],
    "e": "a + [2] creates a new list, and a now points to it; c still points to the old list."
   },
   {
    "q": "How do you correctly make a deep copy of a table of numbers t?",
    "o": [
     "c = t[:]",
     "c = list(t)",
     "c = t",
     "c = [] and in a loop c.append(row[:]) for each row"
    ],
    "e": "You need to copy not only the outer list but also each row."
   }
  ]
 },
 "pyj-9-4": {
  "body": "## List methods: an overview\nA method is a function attached to a value; it's called with a dot: `list.method(arguments)`. You already know string methods well: `upper()`, `split()`, `replace()`, and others. You've also already met the list method `append()`. In this lesson we'll look at six methods that **add and remove** elements:\n\n- `append(x)` — add one element to the end;\n- `extend(collection)` — add all elements of another collection to the end;\n- `insert(i, x)` — insert an element before position `i`;\n- `remove(x)` — remove the first element equal to `x`;\n- `pop()` and `pop(i)` — remove an element by position and **return** it;\n- `clear()` — remove all elements.\n\nAll six share a property that sets them apart from string methods: they **change the list itself** (\"in place\"). Strings are immutable, so `s.upper()` returns a new string while the old one stays the same. A list is mutable, so `a.append(5)` doesn't create anything new; it appends an element to the existing list. The change is visible through all the names that point to this list (remember the lesson on copying).\n\nAlmost all of these methods return `None` — a special value meaning \"nothing\". The exception is `pop()`: it returns the removed element. We'll talk about this more at the end of the lesson.\n\n## The append() method\n`append(x)` adds **one** element `x` to the **end** of the list. The length of the list increases by 1.\n\n```python\ntasks = [\"купить хлеб\"]\ntasks.append(\"позвонить маме\")\ntasks.append(\"сделать уроки\")\nprint(tasks)        # ['купить хлеб', 'позвонить маме', 'сделать уроки']\nprint(len(tasks))   # 3\n```\n\nIts main use is **accumulating** a list in a loop: we start with an empty list and add suitable elements.\n\n```python\nwords = \"кот гиппопотам ёж слон\".split()\nlong_words = []\nfor w in words:\n    if len(w) > 3:\n        long_words.append(w)\nprint(long_words)   # ['гиппопотам', 'слон']\n```\n\nYou can add a value of any type. If you pass a list, it becomes **one** element — that's how nested lists are formed:\n\n```python\na = [1, 2]\na.append([3, 4])\nprint(a)        # [1, 2, [3, 4]]\nprint(len(a))   # 3\n```\n\n### append() returns None\nThe most common mistake is assigning the result of `append()`:\n\n```python\nnums = [1, 2]\nnums = nums.append(3)   # a logic error!\nprint(nums)             # None — the list is lost\n```\n\n`append()` changed the list and returned `None`, and that `None` was stored in `nums`. The correct way is simply `nums.append(3)` on its own line.\n\n## The extend() method\n`extend(collection)` adds **all the elements** of another collection to the end of the list, one by one. The collection can be a list, a string, a `range()` — anything you can iterate over with a `for` loop.\n\n```python\na = [1, 2]\na.extend([3, 4, 5])\nprint(a)        # [1, 2, 3, 4, 5]\nprint(len(a))   # 5\n```\n\n### extend() vs. append()\nThe difference between them is the most frequently asked question:\n\n```python\na = [1, 2]\na.append([3, 4])\nprint(a)   # [1, 2, [3, 4]] — ONE list element was added\n\nb = [1, 2]\nb.extend([3, 4])\nprint(b)   # [1, 2, 3, 4] — TWO elements were added\n```\n\nRemember: `append` puts an item into the box as a whole, while `extend` pours the contents of another bag into the box.\n\n### extend() with a string and range()\nA string is a collection of characters, so `extend()` adds it **character by character**. Sometimes that's exactly what you need, and sometimes it's an unexpected bug:\n\n```python\nletters = [\"a\"]\nletters.extend(\"bcd\")\nprint(letters)   # ['a', 'b', 'c', 'd']\n\nnames = [\"Аня\"]\nnames.extend(\"Боря\")      # we wanted to add a name...\nprint(names)     # ['Аня', 'Б', 'о', 'р', 'я'] — but letters were added\nnames = [\"Аня\"]\nnames.append(\"Боря\")      # correct for a single word\nprint(names)     # ['Аня', 'Боря']\n```\n\nWith `range()` it's convenient to append sequences of numbers:\n\n```python\nnums = [0]\nnums.extend(range(5, 8))\nprint(nums)   # [0, 5, 6, 7]\n```\n\n### extend() and +=\n`a.extend(b)` and `a += b` do the same thing: they append the elements of `b` to **the same** list `a`. But `a = a + b` creates a **new** list. The nice thing about `extend()` is that it explicitly says \"we're changing this list\", and with it you can't accidentally mix up `+` and `+=`.\n\n```python\na = [1, 2]\nsame = a\na.extend([3])\nprint(same)   # [1, 2, 3] — the same list changed\n```\n\nLike `append()`, `extend()` returns `None`.\n\n## The insert() method\n`insert(i, x)` inserts element `x` **before** the element at index `i`. In other words, after the insertion the new element ends up at index `i`, and all elements starting from the old `i`-th one shift one position to the right.\n\n```python\nletters = [\"a\", \"c\", \"d\"]\nletters.insert(1, \"b\")\nprint(letters)   # ['a', 'b', 'c', 'd']\n\nletters.insert(0, \"start\")    # at the very beginning\nprint(letters)   # ['start', 'a', 'b', 'c', 'd']\n```\n\nArgument order: first **where** (the index), then **what** (the value). It's easy to mix them up: `letters.insert(\"b\", 1)` raises a `TypeError`, because the index must be an integer.\n\n### Indices outside the list\nUnlike indexing, `insert()` **never raises** an `IndexError`. If the index is greater than the length of the list, the element is added to the end; if it's less than `-len(a)`, to the beginning.\n\n```python\na = [1, 2, 3]\na.insert(100, 4)\nprint(a)   # [1, 2, 3, 4] — like append\na.insert(-100, 0)\nprint(a)   # [0, 1, 2, 3, 4] — to the beginning\na.insert(len(a), 5)\nprint(a)   # [0, 1, 2, 3, 4, 5] — insert(len(a), x) is the same as append(x)\n```\n\n### Negative index\nBe careful with a negative index: the element goes **before** the element with that index, so `insert(-1, x)` inserts it **second to last**, not last:\n\n```python\na = [\"a\", \"b\", \"c\"]\na.insert(-1, \"X\")\nprint(a)   # ['a', 'b', 'X', 'c']\n```\n\n### Inserting into a sorted list\nA useful technique is to insert a number so that the list stays sorted in ascending order. We look for the first position holding a number greater than the new one and insert before it:\n\n```python\nnums = [1, 4, 9, 16]\nx = 7\ni = 0\nwhile i < len(nums) and nums[i] < x:\n    i += 1\nnums.insert(i, x)\nprint(nums)   # [1, 4, 7, 9, 16]\n```\n\nThe condition `i < len(nums)` comes first: if all numbers are less than `x`, the loop stops at `i == len(nums)` and the element goes to the end. Thanks to short-circuit evaluation, `nums[i]` isn't evaluated in that case, so there's no error.\n\n> Inserting at the beginning or in the middle of a long list is slower than append(): Python shifts all elements to the right of the insertion point. For lists of thousands of elements this is unnoticeable, but for millions it starts to matter.\n\n## The remove() method\n`remove(x)` removes the **first** element **equal** to `x` from the list. It searches by value, not by index.\n\n```python\ncart = [\"хлеб\", \"молоко\", \"сыр\", \"молоко\"]\ncart.remove(\"молоко\")\nprint(cart)   # ['хлеб', 'сыр', 'молоко'] — only the first \"молоко\" was removed\n```\n\nThe remaining elements shift left to close the \"gap\". Like the previous methods, `remove()` returns `None`.\n\n### The ValueError error\nIf the value isn't in the list, `remove()` raises a `ValueError`:\n\n```python\ncart = [\"хлеб\", \"сыр\"]\n# cart.remove(\"молоко\")   # ValueError: list.remove(x): x not in list\n```\n\nThat's why you check for presence with the `in` operator before removing:\n\n```python\ncart = [\"хлеб\", \"сыр\"]\nitem = \"молоко\"\nif item in cart:\n    cart.remove(item)\nelse:\n    print(\"Такого товара нет\")   # Такого товара нет\n```\n\n### Removing all occurrences\n`remove()` removes one occurrence per call. To get rid of **all** of them, call it in a `while` loop as long as the value is in the list:\n\n```python\nnums = [1, 2, 1, 3, 1]\nwhile 1 in nums:\n    nums.remove(1)\nprint(nums)   # [2, 3]\n```\n\nThis approach is simple and clear, but each call to `in` and `remove()` scans the list from the beginning again. For large lists, it's faster to build a new list of the needed elements with a `for` loop and `append()`.\n\n### remove() vs. del\nDon't confuse them: `del a[i]` removes by **index** (position), while `a.remove(x)` removes by **value**. The difference is especially noticeable for a list of numbers:\n\n```python\na = [10, 20, 30]\ndel a[1]\nprint(a)    # [10, 30] — the element at index 1 was removed\n\nb = [10, 20, 1]\nb.remove(1)\nprint(b)    # [10, 20] — the value 1 was removed, not the element at index 1\n```\n\n## The pop() method\n`pop()` removes an element by index and **returns** it. It's the only one of the six methods that returns a useful value. Without an argument, it works with the **last** element:\n\n```python\nstack = [\"a\", \"b\", \"c\"]\nlast = stack.pop()\nprint(last)    # c\nprint(stack)   # ['a', 'b']\n```\n\nWith an argument, `pop(i)` removes and returns the element at index `i`. Negative indices work too:\n\n```python\nqueue = [\"Аня\", \"Боря\", \"Вика\"]\nfirst = queue.pop(0)\nprint(first)   # Аня\nprint(queue)   # ['Боря', 'Вика']\n\nnums = [5, 6, 7, 8]\nprint(nums.pop(-2))   # 7\nprint(nums)           # [5, 6, 8]\n```\n\nThe result of `pop()` can be used right away in an expression, or not used at all — then `pop()` simply removes the element:\n\n```python\nnums = [1, 2, 3]\nnums.pop()          # the value 3 wasn't saved anywhere\nprint(nums)         # [1, 2]\ntotal = nums.pop() + nums.pop()\nprint(total, nums)  # 3 []\n```\n\n### pop() errors\nThere's nothing to take from an empty list, and the index must exist — otherwise you get an `IndexError`:\n\n```python\na = []\n# a.pop()      # IndexError: pop from empty list\nb = [1, 2]\n# b.pop(5)     # IndexError: pop index out of range\n```\n\nBefore calling `pop()`, check that the list isn't empty: `if a:` (an empty list is falsy).\n\n### pop() vs. del\n`del a[i]` and `a.pop(i)` remove in the same way. The difference is that `pop()` returns the removed value, while `del` doesn't (it isn't an expression at all, but a statement). If you need the value, use `pop()`. If you don't, either will do. On the other hand, `del` can remove slices, while `pop()` removes only one element.\n\n### Stack and queue\nThe pair `append()` + `pop()` turns a list into a **stack** — a \"last in, first out\" structure (like a stack of plates: you put on top and take from the top). This is how, for example, the \"Undo\" button in an editor works: each action is pushed onto the stack, and undo pops the last one.\n\n```python\nhistory = []\nhistory.append(\"набрал «Привет»\")\nhistory.append(\"сделал жирным\")\nhistory.append(\"удалил строку\")\nprint(history.pop())   # удалил строку — undo the last action\nprint(history.pop())   # сделал жирным\nprint(history)         # ['набрал «Привет»']\n```\n\nThe pair `append()` + `pop(0)` gives a **queue** — \"first in, first out\", like a line at a checkout:\n\n```python\nline = []\nline.append(\"Аня\")\nline.append(\"Боря\")\nline.append(\"Вика\")\nprint(line.pop(0))   # Аня — serve whoever came first\nprint(line)          # ['Боря', 'Вика']\n```\n\n> pop() from the end is instant, while pop(0) shifts all the remaining elements. For learning exercises this doesn't matter, but for very long queues Python has special tools that we'll study later.\n\n## The clear() method\n`clear()` removes **all** elements — the list becomes empty but remains the very same object.\n\n```python\nbasket = [\"яблоко\", \"груша\"]\nbasket.clear()\nprint(basket)        # []\nprint(len(basket))   # 0\n```\n\nThe result is the same as `del basket[:]`, just easier to read.\n\n### clear() vs. assigning an empty list\nIt may seem that `a.clear()` and `a = []` are the same thing. For a single name, they are. But if several names point to the list, the difference matters:\n\n```python\na = [1, 2, 3]\nb = a\na.clear()       # cleared the list itself\nprint(b)        # [] — b sees the change\n\na = [1, 2, 3]\nb = a\na = []          # a now points to a NEW empty list\nprint(b)        # [1, 2, 3] — the old list is untouched\n```\n\n`clear()` changes the object, while `a = []` merely moves the label. Choose depending on what you need: clear the data for everyone who uses it, or simply start with a new list.\n\n## What the methods return\nLet's put it all together:\n\n```text\nMethod         What it does                        Returns\na.append(x)    adds x to the end                   None\na.extend(b)    adds all elements of b to the end   None\na.insert(i,x)  inserts x before index i            None\na.remove(x)    removes the first value x           None (ValueError if absent)\na.pop()        removes the last element            the removed element\na.pop(i)       removes the element at index i      the removed element\na.clear()      removes all elements                None\n```\n\nHence the rule: only the result of `pop()` is assigned. A statement like `a = a.append(x)`, `a = a.extend(b)`, or `a = a.insert(0, x)` is always wrong — `a` will end up holding `None`.\n\n## Example: a to-do list driven by commands\nLet's combine everything into one program. It reads commands until the word «стоп» (stop) and applies them to a to-do list:\n\n```python\ntodo = []\nwhile True:\n    parts = input().split()     # for example: \"add сон\" or \"pop\"\n    if parts[0] == \"стоп\":\n        break\n    match parts[0]:\n        case \"add\":\n            todo.append(parts[1])\n        case \"first\":\n            todo.insert(0, parts[1])\n        case \"done\":\n            if parts[1] in todo:\n                todo.remove(parts[1])\n        case \"pop\":\n            if todo:\n                print(\"Сделано:\", todo.pop())\n        case \"clear\":\n            todo.clear()\nprint(todo)\n```\n\nFor the input `add уроки`, `add спорт`, `first завтрак`, `done спорт`, `pop`, `стоп`, the program prints `Сделано: уроки` (Done: homework) and then `['завтрак']`.\n\n## Common mistakes\n- **`a = a.append(x)`** — `a` will get `None`. Methods that change a list are called on their own line.\n- **`append()` instead of `extend()`** — you get a nested list instead of adding elements.\n- **`extend(\"word\")`** — the word falls apart into letters; for a single word you need `append()`.\n- **Swapped arguments of `insert()`** — index first, then value.\n- **`remove()` of a value that doesn't exist** — `ValueError`; check with `in`.\n- **`remove(i)` instead of `pop(i)`** — `remove` looks for a value, not a position.\n- **`pop()` from an empty list** — `IndexError`; check with `if a:`.\n- **`a = []` instead of `a.clear()`** when there are several names — the other names keep seeing the old data.\n\n## Summary\n- `append(x)` — one element to the end; `extend(collection)` — all elements of the collection to the end.\n- `insert(i, x)` — insertion before index `i`; out-of-range indices don't cause an error.\n- `remove(x)` — removes the first occurrence of a value; if there is none — `ValueError`.\n- `pop()` / `pop(i)` — removes by index and returns the element; from an empty list — `IndexError`.\n- `clear()` — clears the list itself, unlike `a = []`.\n- All these methods change the list in place; only `pop()` returns a useful value.\n- `append()` + `pop()` — a stack, `append()` + `pop(0)` — a queue.",
  "tasks": [
   {
    "q": "Read n words, each on a separate line, and use the append() method to build a list of the words longer than 3 characters. Print the resulting list with print().\n\nInput:\nThe first line contains an integer n (from 1 to 20).\nEach of the next n lines contains one word.\n\nOutput:\nA single line — the list of matching words in input order, in the form print() displays it (if there are no matching words — []).",
    "method": "Start with an empty list and, in a loop, use append() to add only words longer than three characters. append() changes the list itself, so its result isn't assigned to anything."
   },
   {
    "q": "You are given two lists of words. Use the extend() method to add all the words of the second list to the end of the first. Print the number of elements in the resulting list, and on the next line, the list itself separated by spaces.\n\nInput:\nTwo lines, each containing from 1 to 20 words separated by spaces.\n\nOutput:\nTwo lines: the number of words in the combined list; the words of the combined list separated by spaces.\n\nExample: for the input lines «раз два три» and «четыре пять», the program prints 5 and then «раз два три четыре пять».",
    "method": "extend() adds each element of list b to the end of a separately. If we wrote a.append(b), a single element would be added to a — the whole list b — and the length would grow by only 1."
   },
   {
    "q": "Insert a word into a list at a given position using the insert() method and print the list separated by spaces.\n\nInput:\nThe first line contains from 1 to 20 words separated by spaces.\nThe second line contains an integer i (from 0 to 100) — the index at which the new word should end up (if i is greater than the length of the list, the word goes to the end).\nThe third line contains the new word.\n\nOutput:\nA single line — the words after the insertion, separated by spaces.",
    "method": "insert(i, x) puts x before the element at index i, so the new word ends up at index i and the rest shift to the right. An index greater than the length of the list doesn't cause an error: the element is added to the end."
   },
   {
    "q": "Remove the first occurrence of a given word from a list using the remove() method. If there is no such word, print «Нет такого слова» (no such word). Otherwise print the remaining words separated by spaces (or «Пусто» (empty) if the list became empty).\n\nInput:\nThe first line contains from 1 to 20 words separated by spaces.\nThe second line contains the word to remove.\n\nOutput:\nA single line — «Нет такого слова», «Пусто», or the remaining words separated by spaces.",
    "method": "remove() removes only the first match and raises a ValueError if the value is absent. So first check for presence with the in operator. After the removal the list may become empty — an empty list is falsy, which is what if words checks."
   },
   {
    "q": "You are given a list of numbers. Use the pop() method to extract the last element and print it, then use pop(0) to extract the first element and print it. On the third line, print the remaining elements separated by spaces (or «Пусто» (empty) if nothing is left).\n\nInput:\nA single line — from 2 to 20 integers separated by spaces.\n\nOutput:\nThree lines: the last element; the first element; the remaining elements separated by spaces, or «Пусто».",
    "method": "pop() without an argument removes and returns the last element, pop(0) the first one. The returned values are saved in variables. Here the numbers don't need to be converted to int: we only print them. With two numbers, nothing remains after two pop() calls."
   },
   {
    "q": "Remove all occurrences of a given number from a list by calling remove() in a loop as long as the number is in the list. Print how many elements were removed, and then the remaining list with print().\n\nInput:\nThe first line contains from 1 to 30 integers separated by spaces.\nThe second line contains an integer x.\n\nOutput:\nTwo lines: the number of removed elements; the remaining list in the form print() displays it (a list of integers).",
    "method": "Convert the numbers to int; otherwise comparing with x (a number) will never produce a match. The loop while x in nums repeats as long as the value is in the list, and each remove() gets rid of one occurrence. The counter removed grows by 1 with each call."
   },
   {
    "q": "Implement a stack. The program receives commands one per line until the command «конец» (end): «push x» puts the number x on top of the stack, «pop» takes the top number off and prints it (if the stack is empty, it prints «Пусто» (empty)). After the command «конец», print the contents of the stack from bottom to top with print().\n\nInput:\nSeveral lines with the commands «push x» (x is an integer) and «pop»; the last line is «конец». There are no more than 50 commands in total.\n\nOutput:\nOne line for each «pop» command (the removed number or «Пусто»), then one line — the remaining stack as a list of integers, in the form print() displays it.",
    "method": "A stack is a list you push onto with append() and pop from with pop(): last in, first out. Before pop(), check that the stack isn't empty; otherwise there would be an IndexError. Commands are read in a while True loop until the word «конец»."
   },
   {
    "q": "A checkout line. Commands arrive one per line until the command «конец» (end): «встать имя» (join name) — the person joins the end of the line; «вип имя» (vip name) — the person goes to the front of the line; «обслужить» (serve) — the first person in line leaves; print their name (if the line is empty, print «Никого» (nobody)); «ушёл имя» (left name) — the person leaves the line (if they aren't in the line, nothing happens). At the end, print the remaining line separated by spaces, or «Очередь пуста» (the line is empty).\n\nInput:\nSeveral lines with commands; the last one is «конец». Names are single words without spaces. There are no more than 50 commands in total.\n\nOutput:\nOne line for each «обслужить» command, then one line — the remaining line separated by spaces, or «Очередь пуста».",
    "method": "Each command corresponds to its own method: append() — to the end, insert(0, x) — to the front, pop(0) — take out the first one, remove(x) — remove by value (with an in check to avoid ValueError). Choosing the command is convenient with match-case; break inside a case exits the while loop."
   },
   {
    "q": "A text editor with undo. Commands arrive one per line until the command «конец» (end): «add слово» (add word) — append the word to the end of the text; «undo» — undo the last addition that hasn't been undone yet (if there's nothing to undo, do nothing); «clear» — clear the text (this action can't be undone, and after it there's nothing to undo). At the end, print the text — words separated by spaces, or «Пусто» (empty).\n\nInput:\nSeveral lines with commands; the last one is «конец». Words contain no spaces. There are no more than 50 commands in total.\n\nOutput:\nA single line — the final text separated by spaces, or «Пусто».",
    "method": "Words are only added to the end, so the last addition is the last element of the list, and undo is simply pop(). The list serves as both the text and the history stack. clear() empties the list; after that, if text prevents calling pop() on an empty list."
   },
   {
    "q": "Insertion sort. Read numbers one at a time and insert each into a list with the insert() method so that the list always stays sorted in ascending order (find the position with a while loop). Don't use the built-in sorting. Print the final list with print().\n\nInput:\nThe first line contains an integer n (from 1 to 30).\nEach of the next n lines contains one integer (from -1000 to 1000).\n\nOutput:\nA single line — the numbers in ascending order as a list, in the form print() displays it.",
    "method": "For each new number, find the first position holding a number greater than it and insert before it with insert(i, x). If no number is greater than x, the loop reaches i == len(nums) and the number goes to the end. The check i < len(nums) comes first: thanks to short-circuit evaluation, nums[i] isn't evaluated when the index has gone out of range."
   }
  ],
  "quiz": [
   {
    "q": "What will this code print: a = [1, 2]; a.append([3, 4]); print(len(a))?",
    "o": [
     "4",
     "2",
     "3",
     "Error"
    ],
    "e": "append() adds exactly one element — the whole list [3, 4]."
   },
   {
    "q": "What will this code print: a = [1, 2]; a.extend([3, 4]); print(a)?",
    "o": [
     "[1, 2, 3, 4]",
     "[1, 2, [3, 4]]",
     "[3, 4, 1, 2]",
     "None"
    ],
    "e": "extend() adds each element of the given list to the end."
   },
   {
    "q": "What will this code print: a = ['x']; a.extend('ab'); print(a)?",
    "o": [
     "['x', 'ab']",
     "['xab']",
     "['ab', 'x']",
     "['x', 'a', 'b']"
    ],
    "e": "A string is a collection of characters, so extend() adds it character by character."
   },
   {
    "q": "What will this code print: a = [1, 2, 3]; a.insert(1, 9); print(a)?",
    "o": [
     "[9, 1, 2, 3]",
     "[1, 9, 2, 3]",
     "[1, 2, 9, 3]",
     "[1, 9, 3]"
    ],
    "e": "insert(1, 9) puts 9 before the element at index 1; the rest shift."
   },
   {
    "q": "What happens with a = [1, 2]; a.insert(10, 3)?",
    "o": [
     "IndexError",
     "a becomes [1, 2, 3]",
     "a becomes [3, 1, 2]",
     "Nothing changes"
    ],
    "e": "An index greater than the length of the list doesn't cause an error: the element is added to the end."
   },
   {
    "q": "What will this code print: a = [5, 1, 5]; a.remove(5); print(a)?",
    "o": [
     "[1]",
     "[5, 1]",
     "[1, 5]",
     "[5, 5]"
    ],
    "e": "remove() removes only the first occurrence of the value."
   },
   {
    "q": "What happens with a = [1, 2]; a.remove(3)?",
    "o": [
     "A ValueError",
     "Nothing",
     "The last element is removed",
     "An IndexError"
    ],
    "e": "If the value isn't in the list, remove() raises a ValueError."
   },
   {
    "q": "What will this code print: a = [10, 20, 30]; x = a.pop(); print(x, a)?",
    "o": [
     "10 [20, 30]",
     "None [10, 20]",
     "30 [10, 20]",
     "30 [10, 20, 30]"
    ],
    "e": "pop() without an argument removes and returns the last element."
   },
   {
    "q": "What will this code print: a = [1, 2]; b = a; a.clear(); print(b)?",
    "o": [
     "[1, 2]",
     "[]",
     "None",
     "Error"
    ],
    "e": "clear() clears the list itself, and b points to the same object."
   },
   {
    "q": "Which of these methods returns a useful value (rather than None)?",
    "o": [
     "append()",
     "insert()",
     "clear()",
     "pop()"
    ],
    "e": "pop() returns the removed element; the other methods change the list and return None."
   }
  ]
 }
});
