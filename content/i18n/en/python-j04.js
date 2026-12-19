addTranslations("en", {
 "pyj-3-1": {
  "body": "## What is a variable\nIn previous lessons we have already seen lines like `n = int(input())`. It is time to properly understand what a **variable** is and how to work with it.\n\nA **variable** is a name bound to a value. Imagine a box with a label: the label has a name written on it (`age`), and inside lies a value (`25`). When the name `age` appears in a program, Python looks \"into the box\" and substitutes whatever is there.\n\nA more precise picture, which will come in handy in the next lesson: the value (a number, a string) lives in the computer's memory on its own, and the name is a **label** that points to it. For now it is enough to understand the main thing: through a variable's name we get its value.\n\nWhy we need variables:\n- **To remember** data so we can use it later: we read a number from the keyboard, store it, and then calculate with it.\n- **To avoid repetition**: we write the same value once and use it many times.\n- **To make code clear**: `price * count` is much easier to read than `250 * 4`.\n- **To change data as the program runs**: a game score, a card balance, the number of attempts.\n\n```python\nage = 25\nprint(age)        # 25\nprint(age + 5)    # 30\nprint(\"age\")      # age  — this is a string now, not a variable!\n```\n\nPay attention to the last line: `\"age\"` in quotes is just text made of three letters. Without quotes, `age` is the name of a variable, and Python substitutes its value.\n\n## Creating variables\nIn Python a variable is created **at the moment of its first assignment**. There are no special declaration keywords to write: you write a name, the `=` sign and a value — and the variable exists.\n\n```python\nname = \"Анна\"        # a variable holding a string\nage = 17             # a variable holding an integer\nheight = 1.68        # a variable holding a float\nis_student = True    # a variable holding a Boolean value\n\nprint(name, age, height, is_student)\n# Анна 17 1.68 True\n```\n\nYou do not need to specify the variable's type either: Python sees by itself that `age` holds an integer and `name` holds a string. You can check this with the familiar `type()` function:\n\n```python\nprint(type(name))     # <class 'str'>\nprint(type(age))      # <class 'int'>\nprint(type(height))   # <class 'float'>\n```\n\nA variable's value can also come from the user:\n\n```python\ncity = input()           # typed: Казань\nyear = int(input())      # typed: 2024\nprint(city, year)        # Казань 2024\n```\n\n### You cannot use a variable before it is created\nA program runs from top to bottom. If you refer to a name that has not been assigned anything yet, Python reports a `NameError`:\n\n```python\nprint(score)     # NameError: name 'score' is not defined\nscore = 10\n```\n\nThe fix is to create the variable first and use it afterwards:\n\n```python\nscore = 10\nprint(score)     # 10\n```\n\nA `NameError` also appears when there is a typo in a name: `print(scroe)` — Python does not know the name `scroe`. Read the message carefully: it says exactly which name was not found.\n\n## Variable names\nThe programmer chooses the name of a variable (also called an **identifier**). A good name explains **what is stored** in the variable.\n\n```python\n# Bad: it is unclear what this is\na = 250\nb = 4\nc = a * b\n\n# Good: the code reads like text\nprice = 250\ncount = 4\ntotal = price * count\nprint(total)     # 1000\n```\n\nBoth programs work the same way, but a month from now both you and your colleague will understand the second one. Tips for choosing names:\n- A name describes the **meaning**, not the type: `user_name` is better than `string1`.\n- Short names like `a`, `b`, `x`, `n` are acceptable for very simple calculations and math formulas.\n- Do not mix languages or transliterate words from your native language: choose English words (`price`, `count`, `total`) — that is the convention in programming all over the world.\n- Names that are too long (`the_number_of_apples_that_were_bought_today`) get in the way too — find a balance: `apples_bought`.\n\n### The snake_case style\nIn Python it is customary to write variable names in **lowercase letters** and separate words with an **underscore**. This style is called `snake_case`:\n\n```python\nfirst_name = \"Иван\"\nmax_speed = 120\ntotal_price = 990\n```\n\nPython does not forbid names like `firstName` or `FirstName`, but they look unusual in Python code. The official Python style guide (the PEP 8 document) recommends `snake_case` for variables.\n\n## Naming rules\nBesides tips, there are **strict rules**. If you break them, the program will not even run.\n\n- A name may consist of **letters**, **digits** and the **underscore** `_`.\n- A name **cannot start with a digit**: `2nd_place` is an error, `place_2` is fine.\n- A name **cannot contain spaces or hyphens**: `my name` and `my-name` are errors, `my_name` is correct.\n- You cannot use Python **keywords** — words already taken by the language itself: `if`, `else`, `for`, `while`, `True`, `False`, `None`, `and`, `or`, `not`, `class`, `def`, `return`, `import` and others. You will study many of them in the coming lessons.\n- **Letter case matters**: `age`, `Age` and `AGE` are three different variables.\n\n```python\nage = 20\nAge = 30\nprint(age, Age)     # 20 30\n```\n\nExamples of valid and invalid names:\n\n```python\nuser_name = \"Оля\"     # valid\ntotal2 = 100          # valid: the digit is not at the start\n_hidden = 5           # valid: a name may start with an underscore\n\n# 2total = 100        # SyntaxError: the name starts with a digit\n# user-name = \"Оля\"   # error: Python treats the hyphen as a minus sign\n# user name = \"Оля\"   # SyntaxError: a space inside the name\n# class = 5           # SyntaxError: class is a keyword\n```\n\n### Do not name variables after functions\nThere is one more trap: the names of built-in functions (`print`, `input`, `int`, `str`, `type`) are **not forbidden**, but if you take one of them for your own variable, the function stops working:\n\n```python\nstr = \"привет\"       # now the name str points to a string\nprint(str(5))        # TypeError: 'str' object is not callable\n```\n\nAfter the line `str = \"привет\"`, the name `str` no longer means the function that converts to a string. So never name variables `print`, `input`, `int`, `float`, `str`, `bool`, `type`. Instead of `str` use, for example, `text`; instead of `type`, use `kind`.\n\n> Technically Python also allows non-Latin letters in names (`цена = 100`), but this is not customary: use Latin letters.\n\n## Assigning values\nThe `=` sign in Python is the **assignment operator**. It does **not** mean \"equals\" in the mathematical sense. It means: \"evaluate what is on the right and bind the result to the name on the left\".\n\nAssignment always works in this order:\n- first Python **evaluates the right-hand side** completely;\n- then it binds the resulting value to the **name on the left**.\n\n```python\ntotal = 2 + 3 * 4\nprint(total)     # 14\n```\n\nOn the right you can write not only a ready value but also an **expression**: arithmetic, a function call, other variables. Multiplication and division are performed before addition and subtraction — just like in school math — so `2 + 3 * 4` is `14`. If you need a different order, use parentheses: `(2 + 3) * 4` gives `20`.\n\n```python\nwidth = 5\nheight = 3\narea = width * height\nperimeter = 2 * (width + height)\nprint(area, perimeter)     # 15 16\n```\n\n### The name is always on the left\nA variable name must be on the left of `=`. Writing it the other way round is an error:\n\n```python\nx = 10       # correct\n# 10 = x     # SyntaxError: cannot assign to literal\n```\n\n### A variable from a variable\nYou can assign a variable the value of another variable:\n\n```python\na = 7\nb = a\nprint(a, b)     # 7 7\n```\n\nAfter `b = a`, both variables point to the same number `7`.\n\n### Adding strings\nThe `+` sign works not only with numbers. If both parts are **strings**, `+` joins them into one string. This is called **concatenation**:\n\n```python\nfirst = \"Иван\"\nlast = \"Петров\"\nfull = last + \" \" + first\nprint(full)        # Петров Иван\n```\n\nNote: the space between the words will not appear by itself; you have to add it as the string `\" \"`. You cannot add a string and a number:\n\n```python\nage = 17\n# print(\"Возраст: \" + age)       # TypeError: can only concatenate str (not \"int\") to str\nprint(\"Возраст: \" + str(age))    # Возраст: 17\nprint(\"Возраст:\", age)           # Возраст: 17  — this works too\n```\n\nFirst we turn the number into a string with the `str()` function — you already know it. Remember the difference: `\"5\" + \"5\"` gives the string `\"55\"`, while `5 + 5` gives the number `10`.\n\n### A value from input\nThe most common way to get data in tasks is `input()`. Do not forget that `input()` always returns a **string**:\n\n```python\na = input()          # typed 3\nb = input()          # typed 4\nprint(a + b)         # 34  — the strings were joined!\n\na = int(a)\nb = int(b)\nprint(a + b)         # 7   — now these are numbers\n```\n\n## Changing variable values\nA variable is called a \"variable\" because its value can **change**. A new assignment simply replaces the old value:\n\n```python\nlevel = 1\nprint(level)     # 1\nlevel = 2\nprint(level)     # 2\nlevel = 10\nprint(level)     # 10\n```\n\nThe old value is forgotten — you cannot get it back unless you saved it in another variable.\n\n### A new value from the old one\nVery often the new value is calculated **from the old one**. For example, a player has earned 5 points:\n\n```python\nscore = 10\nscore = score + 5\nprint(score)     # 15\n```\n\nFrom a mathematical point of view, `score = score + 5` makes no sense, but Python understands it. Remember the order: first the right-hand side `score + 5` is evaluated — at that point `score` is still `10`, so the result is `15`. Then the result `15` is stored in `score`.\n\nYou can take as many steps like this as you want:\n\n```python\nbalance = 1000       # the starting balance\nbalance = balance + 500   # top-up\nbalance = balance - 300   # purchase\nbalance = balance * 2     # promotion: doubling\nprint(balance)       # 2400\n```\n\nEach line takes the current value of `balance` and stores a new one.\n\n### A value can change its type too\nThe new value does not have to be of the same type as the old one:\n\n```python\ndata = input()        # the string \"42\"\nprint(type(data))     # <class 'str'>\ndata = int(data)      # now the number 42\nprint(type(data))     # <class 'int'>\n```\n\nThis is convenient for converting input, but do not overuse it: if the same variable is sometimes a string and sometimes a number, the code becomes confusing. More on this in the next lesson.\n\n### Changing one variable does not change another\n```python\na = 5\nb = a       # b = 5\na = a + 1   # a = 6\nprint(a, b) # 6 5\n```\n\nAfter `b = a`, the variable `b` got the value `5`. Then we bound `a` to a new number, `6`, but `b` still points to `5`. Variables do not \"follow\" each other.\n\n### Tracing: running a program in your head\nA useful skill is **tracing**: going through a program line by line and writing down the value of each variable after each step.\n\n```python\nx = 3          # x = 3\ny = x * 2      # x = 3, y = 6\nx = y + 1      # x = 7, y = 6\ny = x - y      # x = 7, y = 1\nprint(x, y)    # 7 1\n```\n\nIf a program's result surprises you, such a \"step → values\" table almost always helps you find the mistake.\n\n## Common mistakes\n- **Quotes around a name**: `print(\"total\")` prints the word `total`, not the value of the variable.\n- **A typo in a name**: `totla` instead of `total` gives a `NameError`.\n- **Using before creating**: a variable must get its value higher up in the code than where it is used.\n- **Forgot to convert input**: `input() + input()` joins strings instead of adding numbers.\n- **Mixed up the sides**: `5 = x` is an error; the name is always on the left.\n- **Took a function's name**: a variable called `str`, `input` or `print` breaks the corresponding function.\n- **Expected variables to be linked**: after `b = a`, changing `a` does not change `b`.\n\n## Summary\n- A variable is a name bound to a value; it is created at the first assignment.\n- The `=` sign means \"evaluate the right-hand side and store it under the name on the left\".\n- Names: letters, digits, `_`; not starting with a digit; no spaces; not keywords; case matters; `snake_case` style.\n- A variable's value can be changed any number of times, including computing the new value from the old one: `x = x + 1`.\n- Strings can be joined with the `+` sign; a number is turned into a string with `str()` before joining.",
  "tasks": [
   {
    "q": "The program asks for the user's name and greets them. Store the entered name in the variable name and print a greeting.\n\nInput:\nOne line — a name (a string without spaces).\n\nOutput:\nOne line of the form «Привет, NAME!» (Hello, NAME!) — one space after the comma, no space before the exclamation mark.",
    "method": "Store the input in the variable name. To have exactly one space between the comma and the name and no space before \"!\", print three parts with sep=\"\": «Привет, » (the space is already inside the string), the name and «!». You can also join the string: print(\"Привет, \" + name + \"!\")."
   },
   {
    "q": "Read two integers, store them in the variables a and b, and store their sum in the variable total. Print total.\n\nInput:\nTwo lines: the first is an integer a, the second is an integer b (from -1000 to 1000).\n\nOutput:\nOne integer — the sum of a and b.",
    "method": "Convert each line of input to a number with int(); otherwise + will join the strings. Store the sum in a separate variable with a clear name, total, and print it."
   },
   {
    "q": "Read the width and height of a rectangle. Calculate the area (width × height) and the perimeter (2 × (width + height)), store them in the variables area and perimeter, and print them.\n\nInput:\nTwo lines: the width and the height — integers from 1 to 1000.\n\nOutput:\nTwo lines: the first is the area, the second is the perimeter.",
    "method": "First store the sides in the variables width and height. The area is the product of the sides. The perimeter formula needs parentheses: without them, 2 * width + height multiplies only the width by 2."
   },
   {
    "q": "Read an integer into the variable x. Then change the value of x in three steps: add 5, then multiply by 2, then subtract 1. After each step, store the result in the same variable x. Print the final value of x.\n\nInput:\nOne line — an integer (from -1000 to 1000).\n\nOutput:\nOne integer — the value of x after the three changes.",
    "method": "The statement x = x + 5 means: take the current value of x, add 5 and store the result back in x. Do three such steps in a row. For example, for 3: 3 → 8 → 16 → 15."
   },
   {
    "q": "A game has three rounds. The player's score starts at 0. Read the points for each round, add them to the variable score, and print the current score after each round.\n\nInput:\nThree lines — the points for the first, second and third rounds (integers from -100 to 100).\n\nOutput:\nThree lines — the score after the first, second and third rounds.",
    "method": "Create the variable score = 0. For each round, read a number and add it to the old value: score = score + int(input()). Print score after each change — this shows how the variable's value changes as the program runs."
   },
   {
    "q": "Read the price of an item and the number of items bought. Calculate the cost of the purchase and print it.\n\nInput:\nTwo lines: the first is the price of one item (a decimal number, e.g. 19.5), the second is the quantity (an integer from 1 to 100).\n\nOutput:\nOne decimal number — the cost of the purchase, in the form print() displays it (e.g. 39.0).",
    "method": "The price is a decimal number — read it with float(); the quantity is an integer — read it with int(). Multiplying a float by an int gives a float, so print() shows the number with a dot, e.g. 39.0."
   },
   {
    "q": "Read a first name and a last name. Using string addition, build the string \"LastName FirstName\" (separated by one space) in the variable full and print it.\n\nInput:\nTwo lines: the first is the first name, the second is the last name (strings without spaces).\n\nOutput:\nOne line: the last name, a space, the first name.",
    "method": "Strings are joined with the + operator. The space between the words will not appear by itself, so add a string containing one space: last_name + \" \" + first_name. Note the order: the last name comes first."
   },
   {
    "q": "An account holds some amount of money. First the account was topped up, then a purchase was made. Change the variable balance after each operation and print the final balance.\n\nInput:\nThree lines (integers from 0 to 100000): the initial balance, the top-up amount, the purchase amount.\n\nOutput:\nOne line of the form «Баланс: N» (Balance: N), where N is the final balance (it may be negative).",
    "method": "Read the three numbers into variables with clear names. Then change balance in two steps: add the top-up and subtract the purchase. Print with a comma — print will add the space after «Баланс:» by itself."
   },
   {
    "q": "Convert a temperature from degrees Celsius to degrees Fahrenheit using the formula F = C * 9 / 5 + 32. Store the result in the variable fahrenheit and print it.\n\nInput:\nOne line — the temperature in degrees Celsius (an integer from -100 to 100).\n\nOutput:\nOne decimal number — the temperature in degrees Fahrenheit, in the form print() displays it (e.g. 212.0).",
    "method": "Multiplication and division are performed before addition, so no parentheses are needed: first C * 9 / 5, then + 32. Division / always gives a float, so the result is printed with a dot: 100 → 212.0."
   },
   {
    "q": "A customer buys several identical items and pays in cash. Calculate the cost of the purchase and the change. Print a three-line receipt.\n\nInput:\nThree lines (integers): the price of one item (from 1 to 1000), the quantity (from 1 to 100), the amount the customer paid (not less than the cost, up to 1000000).\n\nOutput:\nThree lines:\n«Стоимость: S» (cost)\n«Оплачено: P» (paid)\n«Сдача: C» (change)\nwhere S is the cost of the purchase, P is the amount paid, C is the change.",
    "method": "Store the input in the variables price, count, paid. The cost is the price multiplied by the quantity; the change is the amount paid minus the cost. Keep each result in a variable with a clear name and print three lines, each with a label and a value separated by a space."
   }
  ],
  "quiz": [
   {
    "q": "What is a variable in Python?",
    "o": [
     "A language keyword",
     "A name bound to a value",
     "A function for printing to the screen",
     "A data type for numbers"
    ],
    "e": "A variable is a name (a label) through which the program gets the value bound to it."
   },
   {
    "q": "When is a variable created in Python?",
    "o": [
     "When a value is first assigned to it",
     "Only after the word var",
     "When it is first printed with print()",
     "It must be declared together with its type"
    ],
    "e": "In Python a variable comes into existence at the moment of its first assignment: name = value."
   },
   {
    "q": "Which variable name is valid?",
    "o": [
     "2price",
     "total-price",
     "total price",
     "total_price2"
    ],
    "e": "A name may contain letters, digits and _, but it cannot start with a digit or contain spaces or hyphens."
   },
   {
    "q": "What does this code print?\nx = 4\nx = x * 3\nprint(x)",
    "o": [
     "4",
     "12",
     "7",
     "An error"
    ],
    "e": "First x * 3 = 12 is evaluated, then the result is stored in x."
   },
   {
    "q": "What does this code print?\na = 5\nb = a\na = 10\nprint(b)",
    "o": [
     "10",
     "15",
     "5",
     "A NameError"
    ],
    "e": "After b = a, the variable b points to 5. A new assignment to a does not change b."
   },
   {
    "q": "What does print(\"total\") print if total = 100?",
    "o": [
     "100",
     "total",
     "An error",
     "\"total\""
    ],
    "e": "In quotes it is a string of letters, not a variable name. The word total is printed."
   },
   {
    "q": "Which error occurs when this runs?\nprint(count)\ncount = 3",
    "o": [
     "NameError",
     "SyntaxError",
     "TypeError",
     "There will be no error"
    ],
    "e": "The program runs from top to bottom: at the moment of print(count) the name count does not exist yet — NameError."
   },
   {
    "q": "Why does the code class = 5 not work?",
    "o": [
     "The name is too short",
     "class is a Python keyword",
     "You cannot assign numbers",
     "5 needs quotes around it"
    ],
    "e": "Keywords (if, for, class, True…) are taken by the language and cannot be variable names."
   },
   {
    "q": "What does this code print?\na = \"3\"\nb = \"4\"\nprint(a + b)",
    "o": [
     "7",
     "34",
     "A TypeError",
     "3 4"
    ],
    "e": "a and b are strings, and + joins strings: \"3\" + \"4\" = \"34\"."
   },
   {
    "q": "Which variable naming style is recommended in Python?",
    "o": [
     "totalPrice",
     "TotalPrice",
     "TOTAL-PRICE",
     "total_price"
    ],
    "e": "Python uses snake_case for variables: lowercase letters, words separated by underscores."
   }
  ]
 },
 "pyj-3-2": {
  "body": "## What we already know\nIn the previous lesson we learned to create variables, give them names and change their values. Now let's look at techniques that make code shorter and clearer: assigning several variables at once, swapping values, constants. We will also look \"under the hood\": how Python treats types and what is actually stored in a variable.\n\n## Multiple assignment\nPython lets you assign values to **several variables in one line**. The names on the left and the values on the right are listed separated by commas:\n\n```python\nx, y = 10, 20\nprint(x)     # 10\nprint(y)     # 20\n\nname, age, city = \"Анна\", 17, \"Омск\"\nprint(name, age, city)    # Анна 17 Омск\n```\n\nThe values are handed out **in order**: the first value goes to the first name, the second to the second, and so on. It is the same as writing several lines in a row, only shorter:\n\n```python\nx = 10\ny = 20\n```\n\nThis kind of statement is also called **unpacking**: on the right there is a set of values, and Python \"unpacks\" it into the variables on the left.\n\n### The counts must match\nThere must be the **same** number of items on the left and on the right. Otherwise you get a `ValueError`:\n\n```python\n# a, b = 1, 2, 3\n# ValueError: too many values to unpack (expected 2)\n\n# a, b, c = 1, 2\n# ValueError: not enough values to unpack (expected 3, got 2)\n```\n\nThe message tells you what was wrong: \"too many values\" means there are more values than names, \"not enough values\" means fewer.\n\n### Expressions and input on the right\nYou can write any expressions on the right. They are evaluated **from left to right**, so it is convenient to read several lines of input at once:\n\n```python\na, b = int(input()), int(input())   # typed 3, then 4\nprint(a + b)                        # 7\n\nwidth, height = 4, 2 + 1\nprint(width * height)               # 12\n```\n\nThe first `input()` reads the first line of input, the second one reads the second.\n\n### One value for several variables\nThere is another form too: **chained assignment**. It gives the same value to several variables at once:\n\n```python\na = b = c = 0\nprint(a, b, c)    # 0 0 0\n```\n\nThis is handy when you need to \"reset\" several counters to zero. Each variable can later be assigned its own value independently:\n\n```python\na = b = c = 0\na = a + 1\nb = b + 5\nprint(a, b, c)    # 1 5 0\n```\n\n## Swapping variable values\nA common task: swap the values of two variables. For example, `a` holds `1` and `b` holds `2`, and you need it the other way round.\n\n### Why simple assignment does not work\nThe first naive attempt fails:\n\n```python\na = 1\nb = 2\na = b       # a = 2, the old value 1 is lost!\nb = a       # b = 2\nprint(a, b) # 2 2\n```\n\nAfter the first line of the swap, nothing points to the value `1` anymore — we have \"overwritten\" it.\n\n### The classic way: a temporary variable\nIn many languages a swap is done through a third, **temporary** variable — like pouring liquids between two glasses using a third one:\n\n```python\na = 1\nb = 2\ntemp = a    # saved 1\na = b       # a = 2\nb = temp    # b = 1\nprint(a, b) # 2 1\n```\n\nThis method is worth understanding: it shows that a value has to be saved somewhere before you overwrite it.\n\n### The Python way: in one line\nIn Python a swap is done in a single line thanks to multiple assignment:\n\n```python\na = 1\nb = 2\na, b = b, a\nprint(a, b)  # 2 1\n```\n\nWhy does this work? Python **first evaluates the entire right-hand side** — it gets the pair of values `(2, 1)` — and only then hands them out to the names on the left. The old values are \"remembered\" before the variables change.\n\nThe same rule lets you rearrange three or more values at once:\n\n```python\na, b, c = \"x\", \"y\", \"z\"\na, b, c = b, c, a      # rotate left\nprint(a, b, c)         # y z x\n```\n\nAnd compute new values from the old ones simultaneously:\n\n```python\na, b = 3, 5\na, b = b, a + b    # right side: 5 and 3 + 5 = 8 (both from the OLD values)\nprint(a, b)        # 5 8\n```\n\nCompare this with two separate lines — the result is different because the second line already sees the changed `a`:\n\n```python\na, b = 3, 5\na = b          # a = 5\nb = a + b      # b = 5 + 5 = 10\nprint(a, b)    # 5 10\n```\n\n## Constants\nA **constant** is a value that by its meaning **should not change** while the program runs: the number of minutes in an hour, a tax rate, the maximum number of attempts, the name of a shop.\n\nPython has no special mechanism that forbids changing a variable. Instead there is a **convention**: constants are named in **UPPERCASE_LETTERS** with underscores and are created at the beginning of the program.\n\n```python\nSECONDS_IN_MINUTE = 60\nMINUTES_IN_HOUR = 60\nMAX_ATTEMPTS = 3\nSHOP_NAME = \"Овощная лавка\"\n\nhours = 2\nseconds = hours * MINUTES_IN_HOUR * SECONDS_IN_MINUTE\nprint(seconds)    # 7200\n```\n\nWhy constants are useful:\n- **Clarity**: `price * VAT_PERCENT` explains the meaning, while `price * 20` makes you guess what `20` is. Unexplained numbers in code are called \"magic numbers\" — avoid them.\n- **One place to change**: if the delivery price changes, it is enough to fix one line, `DELIVERY_PRICE = 300`, instead of hunting for the number throughout the program.\n- **Protection against mistakes**: seeing uppercase letters, a programmer understands that this value should not be touched.\n\n```python\nDELIVERY_PRICE = 300\n\norder = 1500\nprint(order + DELIVERY_PRICE)    # 1800\n```\n\n> Python will not stop you from writing `MAX_ATTEMPTS = 10` in the middle of a program. Uppercase letters are a programmer's promise, not protection provided by the language.\n\n## Dynamic typing\nEvery **value** in Python has a type: `5` is an `int`, `\"5\"` is a `str`, `5.0` is a `float`. But a **variable** has no type of its own: it simply points to some value. That is why the same variable can point to values of different types at different times:\n\n```python\nvalue = 42\nprint(value, type(value))     # 42 <class 'int'>\n\nvalue = \"сорок два\"\nprint(value, type(value))     # сорок два <class 'str'>\n\nvalue = 4.2\nprint(value, type(value))     # 4.2 <class 'float'>\n```\n\nThis approach is called **dynamic typing**: the type is determined while the program runs, from the value, rather than written next to the name in advance. In languages with **static** typing (Java, C++, C#) a variable gets its type when it is declared, for example `int age = 17;`, and you can no longer put a string into it.\n\n### Pros and cons\nAdvantages of dynamic typing:\n- the code is shorter — you do not have to write types;\n- it is easy to get started and experiment.\n\nDisadvantages:\n- a type error can only be noticed **when the program runs**, not in advance;\n- if a variable changes its type, it is easy to lose track of what it holds right now.\n\n```python\ncount = input()       # a string, e.g. \"3\"\ntotal = count * 2     # not an error! the string was repeated: \"33\"\nprint(total)          # 33\n```\n\nHere the programmer expected the number `6` but got the string `33`, because they forgot `int()`. Python did not object: multiplying a string by a number is allowed too — it repeats the string. `type()` and `isinstance()` help you find out what a variable holds:\n\n```python\ncount = input()                   # typed 3\nprint(isinstance(count, str))     # True\ncount = int(count)\nprint(isinstance(count, int))     # True\n```\n\n### The typing is still strong\nDynamic does not mean \"anything goes\". Python **does not convert types by itself** in non-obvious cases:\n\n```python\n# print(\"Год: \" + 2024)    # TypeError: can only concatenate str (not \"int\") to str\nprint(\"Год: \" + str(2024))  # Год: 2024\n```\n\nYou cannot add a string and a number — you have to convert one of them explicitly. This is called **strong** typing. In summary: Python is a language with dynamic and strong typing.\n\n## Mutable and immutable objects — an introduction\nAll values in Python are **objects** that live in memory. A variable is a label bound to an object. Every object has a unique number, which you can find out with the built-in `id()` function (this function is new to you: it returns the object's identifier number; the numbers themselves will be different each time).\n\n```python\na = 5\nb = a\nprint(id(a))    # e.g. 140712834927528\nprint(id(b))    # the same number — both names point to one object\n```\n\nObjects fall into two groups.\n\n### Immutable objects\n**Immutable** objects cannot be changed after they are created. All the types you already know belong to this group: `int`, `float`, `str`, `bool`.\n\nBut don't we write `x = x + 1` all the time? That is not a change to the object! Python creates a **new** object `6` and moves the label `x` onto it. The old object `5` stays as it was:\n\n```python\nx = 5\ny = x          # x and y point to one object, 5\nx = x + 1      # a new object 6 is created, x now points to it\nprint(x, y)    # 6 5\n```\n\nThe same goes for strings:\n\n```python\nword = \"кот\"\nold = word\nword = word + \"ик\"     # a new string \"котик\"\nprint(word)            # котик\nprint(old)             # кот — the old string did not change\n```\n\nSo with immutable values there is nothing to fear: changing one variable never affects another.\n\n### Mutable objects\n**Mutable** objects can be changed \"in place\" — without creating a new object. You will study them in detail in the section on collections; here is just an illustration to get the idea.\n\nA **list** is a collection of values in square brackets, for example `[1, 2, 3]`. The command `nums.append(4)` adds the element `4` to the end of the list `nums`, changing **the list itself**:\n\n```python\nnums = [1, 2, 3]\nother = nums          # both names point to ONE list\nnums.append(4)        # we change the object itself\nprint(nums)           # [1, 2, 3, 4]\nprint(other)          # [1, 2, 3, 4] — it changed too!\n```\n\nWhy did `other` change as well? Because `other = nums` does not create a copy: both labels hang on the very same list. When the list changes in place, it is visible through either name.\n\nCompare the two cases:\n- immutable object: a \"change\" creates a new object, and other names do not see it;\n- mutable object: the change happens in the object itself, and all names bound to it see it.\n\n> For now, remember a simple rule: numbers, strings and Boolean values are immutable. Lists and other collections are mutable — we will come back to them later.\n\n## Common mistakes\n- **Different numbers of names and values**: `a, b = 1, 2, 3` — `ValueError`.\n- **Swapping with two separate lines**: `a = b` overwrites the value of `a`; use `a, b = b, a`.\n- **Changing constants**: technically possible, but it breaks the convention and makes the code misleading.\n- **Forgot that input is a string**: `input() * 2` repeats the string instead of multiplying a number.\n- **Expected `x = x + 1` to change `y` too**, which was earlier assigned `x` — this does not happen with numbers and strings.\n\n## Summary\n- `a, b = 1, 2` — multiple assignment; the counts on the left and right must match.\n- `a = b = 0` — one value for several variables.\n- `a, b = b, a` — swapping values: the entire right-hand side is evaluated first, then the assignment happens.\n- Constants are written in `UPPERCASE_LETTERS`; this is a convention, not a restriction.\n- Python has dynamic typing (the type belongs to the value, not the name) and strong typing (no implicit mixing of types).\n- `int`, `float`, `str`, `bool` are immutable; lists are mutable — a change is visible through all names pointing to the object.",
  "tasks": [
   {
    "q": "Read two integers in one line of code using multiple assignment: a, b = int(input()), int(input()). Print their sum and product.\n\nInput:\nTwo lines: integers a and b (from -1000 to 1000).\n\nOutput:\nOne line: the sum and the product separated by a space.",
    "method": "In multiple assignment, the expressions on the right are evaluated from left to right: the first input() reads the first line, the second one reads the second. Then print the two values separated by a comma — print will separate them with a space."
   },
   {
    "q": "Read two lines into the variables a and b. Swap the values of the variables with the single line a, b = b, a and print a first, then b.\n\nInput:\nTwo lines — arbitrary words.\n\nOutput:\nTwo lines: the value of a after the swap, then the value of b after the swap.",
    "method": "Python first evaluates the right-hand side (b, a), remembering both old values, and only then assigns them. So no value is lost and no temporary variable is needed."
   },
   {
    "q": "Read an integer and assign it to three variables at once with the chain x = y = z = .... Then increase x by 1, multiply y by 2, and subtract 3 from z. Print x, y and z.\n\nInput:\nOne line — an integer (from -1000 to 1000).\n\nOutput:\nOne line: the values of x, y and z separated by spaces.",
    "method": "Chained assignment gives the same value to three names. Numbers are immutable: x = x + 1 creates a new number and moves only the label x, so y and z are not affected and change independently."
   },
   {
    "q": "Use the constants SECONDS_IN_MINUTE = 60 and MINUTES_IN_HOUR = 60. Read a number of hours and print how many seconds that is.\n\nInput:\nOne line — the number of hours (an integer from 0 to 1000).\n\nOutput:\nOne integer — the number of seconds.",
    "method": "Define the constants at the beginning of the program in uppercase letters. Multiply the hours by the number of minutes in an hour and by the number of seconds in a minute. The constants make the formula clear without the \"magic number\" 3600."
   },
   {
    "q": "Read three words into the variables a, b and c. Rotate the values to the left with the single line a, b, c = b, c, a and print the new values.\n\nInput:\nThree lines — one word in each.\n\nOutput:\nOne line: the new values of a, b and c separated by spaces. For example, for the words один, два, три the output is: два три один.",
    "method": "The right-hand side b, c, a is evaluated entirely from the old values and then handed out to the names on the left. As a result, a gets the old b, b gets the old c, and c gets the old a."
   },
   {
    "q": "Demonstrate dynamic typing. Read a line containing an integer into the variable value and print its value and type. Then assign value = int(value) and print the value and type again. Then value = float(value) — and once more the value and type.\n\nInput:\nOne line — an integer (from -1000 to 1000).\n\nOutput:\nThree lines. Each contains the value of value and, after a space, the result of type(value), for example «5 <class 'str'>».",
    "method": "The same variable points in turn to a string, an integer and a float. The type belongs to the value, not to the name — that is dynamic typing. print(value, type(value)) prints the value and its class separated by a space."
   },
   {
    "q": "The user enters the initial values of a and b. Perform the same action a, b = b, a + b three times and print a and b after each time.\n\nInput:\nTwo lines: integers a and b (from -100 to 100).\n\nOutput:\nThree lines: the values of a and b separated by a space after the first, second and third action.",
    "method": "In the line a, b = b, a + b, both parts on the right are computed from the OLD values: the new a is the old b, and the new b is the sum of the old a and b. If you write this as two separate lines, the result will be different, because the second line will see the already changed a. For 1 and 1 you get 1 2, 2 3, 3 5."
   },
   {
    "q": "Convert a time to seconds. Use the constants SECONDS_IN_MINUTE = 60 and SECONDS_IN_HOUR = 3600.\n\nInput:\nThree lines (integers): hours (from 0 to 100), minutes (from 0 to 59), seconds (from 0 to 59).\n\nOutput:\nOne integer — the total number of seconds.",
    "method": "It is convenient to read the three numbers with multiple assignment. Multiply the hours by SECONDS_IN_HOUR, the minutes by SECONDS_IN_MINUTE, and add the seconds. Multiplication is performed before addition, so no parentheses are needed."
   },
   {
    "q": "Strings are immutable. Read a word into the variable word and also store it in the variable old (old = word). Then change word: word = word + \"!\". Print old and word.\n\nInput:\nOne line — a word.\n\nOutput:\nTwo lines: the first is the value of old, the second is the value of word. For example, for the word ок the output is ок and then ок!",
    "method": "A string cannot be changed in place: word + \"!\" creates a new string, and the label word is moved onto it. The label old still points to the old string, so old does not change."
   },
   {
    "q": "Read three integers into the variables a, b, c. With a single line of multiple assignment, replace their values: the new a is the sum of the old a and b, the new b is the sum of the old b and c, the new c is the sum of the old c and a. Print the new a, b, c, and on the second line their sum.\n\nInput:\nThree lines — integers a, b, c (from -1000 to 1000).\n\nOutput:\nTwo lines: the first is the new values of a, b, c separated by spaces, the second is the sum of the new values.",
    "method": "The right-hand side a + b, b + c, c + a is computed entirely from the old values, and only then are the three results stored in a, b, c. If we wrote three separate lines, the second and third formulas would use already changed values. The sum of the new values is always twice the sum of the old ones — a handy self-check."
   }
  ],
  "quiz": [
   {
    "q": "What does this code print?\na, b = 1, 2\nprint(b, a)",
    "o": [
     "1 2",
     "2 1",
     "12",
     "An error"
    ],
    "e": "a gets 1, b gets 2; we print b first, then a."
   },
   {
    "q": "What happens when a, b = 1, 2, 3 is executed?",
    "o": [
     "a = 1, b = 2, and 3 is discarded",
     "a = 1, b = 23",
     "A ValueError",
     "a = 1, b = (2, 3)"
    ],
    "e": "The numbers of names and values must match; otherwise you get ValueError: too many values to unpack."
   },
   {
    "q": "How do you swap the values of x and y in Python in one line?",
    "o": [
     "x = y = x",
     "x, y = y, x",
     "x = y; y = x",
     "swap(x, y)"
    ],
    "e": "The right-hand side y, x is fully evaluated before the assignment, so the values simply swap places."
   },
   {
    "q": "What does this code print?\na = 1\nb = 2\na = b\nb = a\nprint(a, b)",
    "o": [
     "2 1",
     "1 2",
     "2 2",
     "1 1"
    ],
    "e": "After a = b the value 1 is lost, then b = a gives 2 again. Swapping with two separate lines does not work."
   },
   {
    "q": "By convention, how are constants written in Python?",
    "o": [
     "In UPPERCASE_LETTERS",
     "With the word const",
     "Lowercase with a digit at the end",
     "In quotes"
    ],
    "e": "Constants are named in uppercase letters with underscores, for example MAX_SPEED. The language does not protect them — it is a convention."
   },
   {
    "q": "What does \"dynamic typing\" mean?",
    "o": [
     "A variable's type is specified when it is declared",
     "Types are mixed automatically: \"1\" + 1 = 2",
     "The type is determined from the value while the program runs",
     "A variable cannot change its value"
    ],
    "e": "In Python the type belongs to the value, and a variable can point to values of different types at different times."
   },
   {
    "q": "What does this code print?\nx = y = 5\nx = x + 1\nprint(x, y)",
    "o": [
     "6 6",
     "6 5",
     "5 5",
     "5 6"
    ],
    "e": "Numbers are immutable: x = x + 1 creates a new number 6 and moves only the label x. y stays 5."
   },
   {
    "q": "Which of these types are immutable?",
    "o": [
     "Only int",
     "Only str",
     "Lists",
     "int, float, str, bool"
    ],
    "e": "All the types you already know — int, float, str, bool — are immutable. Lists are mutable."
   },
   {
    "q": "What does this code print?\nnums = [1, 2]\nother = nums\nnums.append(3)\nprint(other)",
    "o": [
     "[1, 2]",
     "[1, 2, 3]",
     "[3]",
     "An error"
    ],
    "e": "other and nums point to the same list. append changes the list itself, so the change is visible through both names."
   },
   {
    "q": "What does this code print?\na, b = 2, 3\na, b = b, a * b\nprint(a, b)",
    "o": [
     "3 6",
     "3 9",
     "6 3",
     "2 6"
    ],
    "e": "The right-hand side is computed from the old values: b = 3 and a * b = 2 * 3 = 6. Then a = 3, b = 6."
   }
  ]
 }
});
