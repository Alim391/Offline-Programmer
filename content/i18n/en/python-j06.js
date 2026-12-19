addTranslations("en", {
 "pyj-4-3": {
  "body": "## Why this lesson matters\n\nIn the previous lesson you met the arithmetic operations: `+`, `-`, `*`, `/`, `//`, `%` and `**`. As long as an expression has only one operation, everything is simple. But in real programs expressions are longer: `2 + 3 * 4`, `a - b / 2`, `-x ** 2`. In what order does Python evaluate them? The answer is given by **operator precedence**.\n\nIn addition, in this lesson you will learn:\n\n- how to write a change to a variable briefly — the **augmented assignment operators** `+=`, `-=`, `*=` and others;\n- how to round decimal numbers with the `round()` function;\n- how to get the absolute value of a number (the number without its sign) with the `abs()` function.\n\nAll these tools appear in almost every program that calculates something: prices, discounts, average grades, distances, time.\n\n## Operator precedence\n\n**Operator precedence** is the rule that says which operation in an expression is performed first. Just as in school mathematics, multiplication is performed before addition:\n\n```python\nprint(2 + 3 * 4)    # 14, not 20\nprint(10 - 6 / 2)   # 7.0, not 2.0\n```\n\nPython first computes `3 * 4 = 12`, and then `2 + 12 = 14`.\n\n### Precedence table (from highest to lowest)\n\n- `( )` — parentheses: what is inside the parentheses is computed first;\n- `**` — exponentiation;\n- `-x`, `+x` — unary minus and plus (the sign of a number);\n- `*`, `/`, `//`, `%` — multiplication and all kinds of division (same precedence);\n- `+`, `-` — addition and subtraction (same precedence).\n\nIt's easy to remember: **parentheses → power → sign → multiplication and division → addition and subtraction**.\n\n```python\nprint(2 + 3 * 4 ** 2)   # 4 ** 2 = 16, 3 * 16 = 48, 2 + 48 = 50\nprint((2 + 3) * 4)      # 20 — parentheses change the order\nprint(20 // 3 * 2)      # 20 // 3 = 6, 6 * 2 = 12\nprint(17 % 5 * 2)       # 17 % 5 = 2, 2 * 2 = 4\n```\n\n### Operations of equal precedence: left to right\n\nIf an expression contains operations of the same precedence, Python performs them **from left to right**:\n\n```python\nprint(10 - 4 - 3)    # (10 - 4) - 3 = 3\nprint(100 / 10 / 2)  # (100 / 10) / 2 = 5.0\nprint(7 // 2 * 3)    # (7 // 2) * 3 = 9\n```\n\n### The exception: powers are evaluated right to left\n\nExponentiation is a special operation. Several `**` in a row are evaluated **from right to left**:\n\n```python\nprint(2 ** 3 ** 2)    # 2 ** (3 ** 2) = 2 ** 9 = 512\nprint((2 ** 3) ** 2)  # 8 ** 2 = 64\n```\n\n### The unary minus trap\n\nThe power binds more tightly than the minus sign before a number. So `-2 ** 2` is `-(2 ** 2)`:\n\n```python\nprint(-2 ** 2)     # -4\nprint((-2) ** 2)   # 4\nx = 3\nprint(-x ** 2)     # -9\nprint((-x) ** 2)   # 9\n```\n\nThis is one of the most common beginner mistakes. If you want to raise a negative number to a power, put it in parentheses.\n\n### Parentheses are your best friend\n\nYou can use parentheses even where they are not required. They don't slow the program down, but they make the code clearer:\n\n```python\nprice = 250\ncount = 3\ndiscount = 50\ntotal = (price * count) - discount\nprint(total)   # 700\n```\n\nA classic example of a mistake is the arithmetic mean:\n\n```python\na = 4\nb = 6\nprint(a + b / 2)     # 7.0 — wrong: b / 2 is computed first\nprint((a + b) / 2)   # 5.0 — correct\n```\n\n> If you're not sure which operation will be performed first, add parentheses. It is always safe.\n\n### How to read a long expression\n\nLet's break down the expression `(8 - 2) * 3 ** 2 // 4 + 1` step by step:\n\n```text\n1. parentheses: (8 - 2)     → 6\n2. power:       3 ** 2      → 9\n3. left to right * and //:\n                6 * 9       → 54\n                54 // 4     → 13\n4. addition:    13 + 1      → 14\n```\n\n```python\nprint((8 - 2) * 3 ** 2 // 4 + 1)   # 14\n```\n\n## Augmented assignment operators\n\nVery often you need to change the value of a variable based on its old value: add a bonus to a score, subtract a purchase from a balance, double a price. You already know how to do it like this:\n\n```python\nscore = 10\nscore = score + 5\nprint(score)   # 15\n```\n\nPython takes the old value of `score` (10), adds 5 and writes the result back to `score`. For such cases there is a short form:\n\n```python\nscore = 10\nscore += 5     # the same as score = score + 5\nprint(score)   # 15\n```\n\n### All augmented operators\n\n- `x += 3` — the same as `x = x + 3`;\n- `x -= 3` — the same as `x = x - 3`;\n- `x *= 3` — the same as `x = x * 3`;\n- `x /= 3` — the same as `x = x / 3` (the result is always a `float`);\n- `x //= 3` — the same as `x = x // 3`;\n- `x %= 3` — the same as `x = x % 3`;\n- `x **= 3` — the same as `x = x ** 3`.\n\n```python\nx = 10\nx += 5\nprint(x)    # 15\nx -= 3\nprint(x)    # 12\nx *= 2\nprint(x)    # 24\nx //= 5\nprint(x)    # 4\nx **= 3\nprint(x)    # 64\nx %= 10\nprint(x)    # 4\nx /= 2\nprint(x)    # 2.0 — after / it is always a float\n```\n\n### Example: a bank account\n\n```python\nbalance = 1000\nbalance += 500     # salary arrived\nbalance -= 300     # bought groceries\nbalance *= 2       # (just as an example) doubled it\nprint(balance)     # 2400\n```\n\n### The right-hand side is evaluated as a whole\n\nWith `x *= 2 + 3`, the whole right-hand side `2 + 3 = 5` is evaluated first, and then `x` is multiplied by 5:\n\n```python\nx = 4\nx *= 2 + 3      # x = x * (2 + 3)\nprint(x)        # 20, not 11\n```\n\n### Common mistakes\n\n- The variable must exist before `+=`. The code `total += 5` without a `total = 0` line above raises a `NameError`.\n- You cannot put a space between the signs: `x + = 1` is a syntax error. Correct: `x += 1`.\n- Python has no `++` and `--` operators like some other languages. Write `x += 1` and `x -= 1`.\n\n```python\ncount = 0\ncount += 1\ncount += 1\nprint(count)   # 2\n```\n\n## Rounding: round()\n\nDivision and operations with `float` often produce \"ugly\" numbers:\n\n```python\nprint(10 / 3)    # 3.3333333333333335\nprint(0.1 + 0.2) # 0.30000000000000004\n```\n\nThe `round()` function rounds a number.\n\n### round(x) — to an integer\n\nIf you pass one number, `round()` rounds it to the nearest integer and returns an `int`:\n\n```python\nprint(round(3.7))     # 4\nprint(round(3.2))     # 3\nprint(round(-3.7))    # -4\nprint(type(round(3.7)))   # <class 'int'>\n```\n\n### round(x, n) — to n digits after the point\n\nThe second argument says how many digits to keep after the decimal point. The result is a `float`:\n\n```python\nprint(round(3.14159, 2))   # 3.14\nprint(round(3.14159, 3))   # 3.142\nprint(round(10 / 3, 1))    # 3.3\nprint(round(2.0, 2))       # 2.0 — extra zeros are not added\n```\n\nNote: `round(2.0, 2)` prints `2.0`, not `2.00`. A number does not \"remember\" how many zeros you wanted. You will learn how to print exactly two digits (`2.00`) in the lesson on string formatting.\n\n### Negative n — rounding to tens, hundreds\n\nIf `n` is negative, rounding happens to the left of the decimal point:\n\n```python\nprint(round(1234, -1))   # 1230 — to tens\nprint(round(1234, -2))   # 1200 — to hundreds\nprint(round(1789, -3))   # 2000 — to thousands\n```\n\n### A peculiarity: \"banker's\" rounding\n\nWhen a number is exactly halfway (ends in 5), Python rounds to the **nearest even** number. This is done in accounting so that rounding errors don't accumulate in one direction:\n\n```python\nprint(round(0.5))   # 0\nprint(round(1.5))   # 2\nprint(round(2.5))   # 2 — not 3!\nprint(round(3.5))   # 4\nprint(round(-2.5))  # -2\n```\n\nIn addition, decimal numbers are stored in memory imprecisely, so sometimes the result is surprising:\n\n```python\nprint(round(2.675, 2))   # 2.67 — because 2.675 in memory is slightly less\n```\n\n> For ordinary tasks (prices, grades, percentages) `round(x, 2)` works perfectly. Just remember about \"exactly halfway\".\n\n### round() rounds rather than truncates\n\nDon't confuse `round()` with `int()`. The `int()` function simply drops the fractional part, while `round()` rounds to the nearest value:\n\n```python\nprint(int(3.9))     # 3\nprint(round(3.9))   # 4\nprint(int(-3.9))    # -3\nprint(round(-3.9))  # -4\n```\n\n### Example: average grade\n\n```python\na = int(input())    # 5\nb = int(input())    # 4\nc = int(input())    # 4\naverage = (a + b + c) / 3\nprint(average)            # 4.333333333333333\nprint(round(average, 2))  # 4.33\n```\n\n## Absolute value: abs()\n\nThe **absolute value** (modulus) of a number is the number without a minus sign, that is, its distance from zero. The `abs()` function returns the absolute value:\n\n```python\nprint(abs(-7))     # 7\nprint(abs(7))      # 7\nprint(abs(0))      # 0\nprint(abs(-3.5))   # 3.5\n```\n\nThe result type matches the type of the number: `int` for `int`, `float` for `float`.\n\n### Where it is needed\n\nThe most common use is the **difference regardless of sign**, that is, the distance between two numbers:\n\n```python\na = 3\nb = 10\nprint(a - b)        # -7\nprint(abs(a - b))   # 7 — the distance between 3 and 10\nprint(abs(b - a))   # 7 — the order doesn't matter\n```\n\nExample: the temperature change over a day — it doesn't matter whether it got warmer or colder, we are interested in by how many degrees:\n\n```python\nmorning = -5\nevening = 3\nprint(abs(evening - morning))   # 8\n```\n\n### abs() for complex numbers\n\nFor a complex number `abs()` returns its length (modulus) — always a `float`:\n\n```python\nprint(abs(3 + 4j))   # 5.0\n```\n\n### Combining round() and abs()\n\nFunctions can be nested inside each other. The inner one is executed first:\n\n```python\nx = -2.71828\nprint(abs(x))             # 2.71828\nprint(round(abs(x), 2))   # 2.72\nprint(abs(round(x)))      # 3\n```\n\n## Summary\n\n- Order of evaluation: parentheses → `**` → unary minus → `*`, `/`, `//`, `%` → `+`, `-`.\n- Operations of the same level are performed from left to right, while `**` goes from right to left.\n- `-2 ** 2` equals `-4`; to raise a negative number to a power, you need parentheses.\n- `x += 5` is short for `x = x + 5`; `-=`, `*=`, `/=`, `//=`, `%=`, `**=` work the same way.\n- `round(x)` rounds to an integer (`int`), `round(x, n)` to `n` digits (`float`); numbers \"exactly halfway\" are rounded to even.\n- `abs(x)` removes the minus sign; `abs(a - b)` is the distance between numbers.\n",
  "tasks": [
   {
    "q": "The program reads three integers a, b and c and prints the values of two expressions: a + b * c and (a + b) * c. This way you will see how parentheses change the order of evaluation.\n\nInput:\nThree lines, each containing one integer (from -1000 to 1000): a, b and c.\n\nOutput:\nTwo lines: the first with the value of a + b * c, the second with the value of (a + b) * c.",
    "method": "Multiplication is performed before addition, so in the first expression b * c is computed first. The parentheses in the second expression force Python to add a and b first, and then multiply the sum by c."
   },
   {
    "q": "The program reads an integer and prints its absolute value using abs().\n\nInput:\nOne line — an integer n (from -10^9 to 10^9).\n\nOutput:\nOne number — the absolute value of n.",
    "method": "abs() removes the minus sign from a negative number and does not change a positive number or zero. Don't forget to turn the input into a number with int(): abs() does not work with a string."
   },
   {
    "q": "The program reads a decimal number and prints it rounded to an integer and to two digits after the decimal point.\n\nInput:\nOne line — a decimal number x (from -1000 to 1000).\n\nOutput:\nTwo lines: the first with round(x), the second with round(x, 2).",
    "method": "round(x) with one argument returns an integer (int), while round(x, 2) returns a decimal number with at most two digits after the point. Extra trailing zeros are not printed: 2.0 stays 2.0."
   },
   {
    "q": "Two friends stand on the number line at points a and b. Print the distance between them — it cannot be negative.\n\nInput:\nTwo lines, each containing an integer (from -10^6 to 10^6): the coordinates a and b.\n\nOutput:\nOne integer — the distance between the points.",
    "method": "The difference a - b can be negative if a < b. The absolute value of the difference abs(a - b) is exactly the distance, and it does not depend on the order of the points."
   },
   {
    "q": "An account holds n rubles. First 100 rubles arrived in the account, then the amount doubled, then 50 rubles were withdrawn. Use the augmented operators +=, *= and -= and print the final amount.\n\nInput:\nOne line — an integer n (from 0 to 10^6), the initial amount.\n\nOutput:\nOne integer — the amount after all operations.",
    "method": "Each line changes the balance variable based on its old value: balance += 100 is the same as balance = balance + 100. The order of operations matters: if you double first and then add 100, the answer will be different."
   },
   {
    "q": "The program reads an integer x and prints the values of the expressions -x ** 2 and (-x) ** 2. Notice how the precedence of exponentiation affects the result.\n\nInput:\nOne line — an integer x (from -1000 to 1000).\n\nOutput:\nTwo lines: the first with the value of -x ** 2, the second with the value of (-x) ** 2.",
    "method": "The power binds more tightly than the unary minus, so -x ** 2 means -(x ** 2) and gives a negative number for any x ≠ 0. In (-x) ** 2 the parentheses force the sign to change first and the squaring to happen afterwards — the result is non-negative."
   },
   {
    "q": "A student received three grades. Print the average grade rounded to two digits after the decimal point.\n\nInput:\nThree lines, each containing an integer from 1 to 5 (a grade).\n\nOutput:\nOne number — the arithmetic mean of the three grades, rounded with round() to 2 digits.",
    "method": "The sum must be put in parentheses: without them, a + b + c / 3 divides only c by 3. The division / gives a float, and round(..., 2) keeps two digits after the point."
   },
   {
    "q": "A product costs price rubles, and a discount of d percent applies to it. Print the discounted price rounded to two digits after the decimal point.\n\nInput:\nThe first line contains a decimal number price (from 0 to 10^6), the price of the product.\nThe second line contains an integer d (from 0 to 100), the discount in percent.\n\nOutput:\nOne number — the price after the discount, computed as price * (100 - d) / 100 and rounded with round() to 2 digits.",
    "method": "The parentheses around 100 - d are required: otherwise Python first multiplies price by 100 and then subtracts d. The result of division is a float, so we round it with round(..., 2)."
   },
   {
    "q": "The program receives a time in seconds and prints it in hours, minutes and seconds. Use // to get the whole hours and minutes and the augmented operator %= for the remainder.\n\nInput:\nOne line — an integer n (from 0 to 10^6), the number of seconds.\n\nOutput:\nOne line — three integers separated by spaces: hours, minutes, seconds.",
    "method": "An hour has 3600 seconds: n // 3600 gives the whole hours. After n %= 3600, n holds the seconds that did not make up full hours. From them we get the minutes the same way (// 60), and the remainder of division by 60 gives the seconds."
   },
   {
    "q": "Given the lengths of the legs a and b of a right triangle, find the length of the hypotenuse using the Pythagorean theorem: the square root of a ** 2 + b ** 2. The square root is the power 0.5. Also print a number rounded to hundreds: round(a * b, -2).\n\nInput:\nTwo lines, each containing an integer from 1 to 1000: a and b.\n\nOutput:\nTwo lines: the first with the length of the hypotenuse rounded to 3 digits after the decimal point; the second with the value of round(a * b, -2).",
    "method": "The sum of squares must be put in parentheses, otherwise ** 0.5 applies only to b ** 2 (the power binds more tightly than addition). round(c, 3) keeps three digits. A negative second argument of round() rounds to the left of the decimal point: -2 means to hundreds."
   }
  ],
  "quiz": [
   {
    "q": "What is 2 + 3 * 4?",
    "o": [
     "20",
     "14",
     "24",
     "9"
    ],
    "e": "Multiplication is performed before addition: 3 * 4 = 12, 2 + 12 = 14."
   },
   {
    "q": "What does print(-2 ** 2) output?",
    "o": [
     "4",
     "-4",
     "0",
     "An error"
    ],
    "e": "The power binds more tightly than the unary minus: -(2 ** 2) = -4."
   },
   {
    "q": "What is 2 ** 3 ** 2?",
    "o": [
     "64",
     "36",
     "512",
     "12"
    ],
    "e": "Powers are evaluated from right to left: 2 ** (3 ** 2) = 2 ** 9 = 512."
   },
   {
    "q": "What is 10 - 4 - 3?",
    "o": [
     "9",
     "3",
     "1",
     "-3"
    ],
    "e": "Operations of the same precedence are performed from left to right: (10 - 4) - 3 = 3."
   },
   {
    "q": "Which notation is equivalent to x = x * 3?",
    "o": [
     "x =* 3",
     "x * = 3",
     "x *= 3",
     "x **= 3"
    ],
    "e": "An augmented operator is written without spaces: the operation sign, then =."
   },
   {
    "q": "What will x hold after the code: x = 4, then x *= 2 + 3?",
    "o": [
     "11",
     "20",
     "14",
     "10"
    ],
    "e": "The whole right-hand side (5) is evaluated first, then x is multiplied by it: 4 * 5 = 20."
   },
   {
    "q": "What does print(round(2.5)) output?",
    "o": [
     "3",
     "2",
     "2.5",
     "3.0"
    ],
    "e": "Python rounds numbers that are \"exactly halfway\" to the nearest even number: 2."
   },
   {
    "q": "What does print(round(1234, -2)) output?",
    "o": [
     "1234",
     "12",
     "1200",
     "1300"
    ],
    "e": "A negative second argument rounds to hundreds: 1200."
   },
   {
    "q": "What does print(abs(3 - 10)) output?",
    "o": [
     "-7",
     "7",
     "13",
     "3"
    ],
    "e": "3 - 10 = -7, and abs() removes the sign: 7."
   },
   {
    "q": "How does int(3.9) differ from round(3.9)?",
    "o": [
     "No difference, both give 4",
     "int gives 3 (drops the fraction), round gives 4 (rounds)",
     "int gives 4, round gives 3",
     "int raises an error"
    ],
    "e": "int() simply drops the fractional part, while round() rounds to the nearest integer."
   }
  ]
 },
 "pyj-5-1": {
  "body": "## What is a string (str)\n\nA **string** is a sequence of characters: letters, digits, spaces, punctuation marks, emoji. In Python strings have the type `str` (from the English word *string*, a \"thread\" or \"chain\"). You have been using strings since the very first lesson: everything you wrote in quotes inside `print()` is a string.\n\n```python\nprint(\"Привет, мир!\")\nprint(type(\"Привет\"))   # <class 'str'>\n```\n\nStrings are one of the most important data types. Names, messages, addresses, passwords, texts, even numbers that came from the user through `input()` — all of these are strings:\n\n```python\nanswer = input()       # the user entered 42\nprint(type(answer))    # <class 'str'> — this is a string, not a number!\n```\n\nIt is important to understand the difference between a number and a string of digits:\n\n```python\nprint(5 + 5)       # 10 — numbers were added\nprint(type(5))     # <class 'int'>\nprint(type(\"5\"))   # <class 'str'> — this is text made of one character \"5\"\n```\n\nThe string `\"5\"` is text. You cannot do arithmetic with it until you turn it into a number with the `int()` function.\n\n### Strings are immutable\n\nIn the lesson about variables you learned that there are mutable and immutable objects. A string is an **immutable** object: once created, a string cannot be changed \"inside\". You can only create a new string and assign it to the variable:\n\n```python\ncity = \"Москва\"\ncity = \"Казань\"   # the variable now refers to a NEW string\nprint(city)       # Казань\n```\n\n## Creating strings\n\nA string is created by writing text in quotes. Such a notation in code is called a **string literal**:\n\n```python\nname = \"Анна\"\ngreeting = 'Добрый день'\nprint(name)       # Анна\nprint(greeting)   # Добрый день\n```\n\n### The empty string\n\nA string may contain no characters at all — this is the **empty string**. It is written as two quotes in a row:\n\n```python\nempty = \"\"\nprint(empty)          # (an empty line is printed)\nprint(type(empty))    # <class 'str'>\nprint(bool(empty))    # False — the empty string is \"falsy\"\nprint(bool(\"0\"))      # True — any non-empty string is \"truthy\"\n```\n\n### A string from another value: str()\n\nThe `str()` function turns a number (or another value) into a string. You already know it from the lesson on type conversion:\n\n```python\nn = 2025\ns = str(n)\nprint(s)           # 2025\nprint(type(s))     # <class 'str'>\nprint(str(3.5))    # 3.5\nprint(str(True))   # True\n```\n\nFrom the outside `2025` and `\"2025\"` look the same, but they are different types: the first is a number, the second is text.\n\n### A string from input\n\nThe `input()` function always returns a string — even if the user entered digits:\n\n```python\nword = input()      # entered: кот\nprint(word)         # кот\nprint(type(word))   # <class 'str'>\n```\n\n## Single and double quotes\n\nIn Python a string can be written in either single `'...'` or double `\"...\"` quotes. They are **exactly the same**:\n\n```python\na = 'Python'\nb = \"Python\"\nprint(a)   # Python\nprint(b)   # Python\n```\n\nThe main rule: a string must **be closed with the same quote it was opened with**:\n\n```python\nprint(\"Привет')   # SyntaxError: unterminated string literal\n```\n\n### Why two kinds of quotes\n\nTwo kinds of quotes make it easy to put one quote inside the other:\n\n```python\nprint(\"It's Python\")              # It's Python\nprint('Он сказал: \"Привет!\"')     # Он сказал: \"Привет!\"\nprint(\"Книга «Война и мир»\")      # Книга «Война и мир» — guillemets are no problem\n```\n\nIf the text contains an apostrophe `'`, wrap the string in double quotes. If the text contains double quotes `\"`, wrap it in single quotes.\n\n### What happens if you make a mistake\n\n```python\nprint('It's Python')\n# SyntaxError: Python thinks the string ended after It\n```\n\nPython reads `'It'` as a complete string and then sees the meaningless `s Python'`. You can fix it in two ways: change the outer quotes or escape the apostrophe (see below).\n\n### Which quotes to choose\n\nTechnically there is no difference. Most projects choose one style (more often double quotes) and stick to it throughout the code, using the other kind only when a quote appears inside the text.\n\n> Guillemets « » are ordinary text characters, not Python quotes. You can use them inside a string without any restrictions.\n\n## Multiline strings\n\nSometimes you need text consisting of several lines: a poem, a menu, instructions. For this, use **triple quotes** — `\"\"\"...\"\"\"` or `'''...'''`:\n\n```python\npoem = \"\"\"Мороз и солнце;\nдень чудесный!\nЕщё ты дремлешь,\nдруг прелестный.\"\"\"\nprint(poem)\n```\n\nOutput:\n\n```text\nМороз и солнце;\nдень чудесный!\nЕщё ты дремлешь,\nдруг прелестный.\n```\n\nAll line breaks you made inside triple quotes are preserved in the string.\n\n### Example: a program menu\n\n```python\nmenu = '''=== МЕНЮ ===\n1. Новая игра\n2. Настройки\n3. Выход'''\nprint(menu)\n```\n\nOutput:\n\n```text\n=== МЕНЮ ===\n1. Новая игра\n2. Настройки\n3. Выход\n```\n\n### Any quotes are allowed inside triple quotes\n\n```python\ntext = \"\"\"Он сказал: \"It's fine\" и ушёл.\"\"\"\nprint(text)   # Он сказал: \"It's fine\" и ушёл.\n```\n\n### Beware of extra line breaks and spaces\n\nIf you start the text on a new line right after `\"\"\"`, the string will begin with a line break. Spaces at the beginning of lines also become part of the text:\n\n```python\na = \"\"\"\nПривет\"\"\"\nprint(a)\n# (empty line)\n# Привет\n\nb = \"\"\"Строка 1\n    Строка 2\"\"\"\nprint(b)\n# Строка 1\n#     Строка 2   ← the four spaces were preserved\n```\n\n### Triple quotes as an explanation\n\nSometimes in code you will see a string in triple quotes that is not assigned to anything. Python simply skips it, so it is used as a long explanation (you will learn about \"docstrings\" in the lesson on functions):\n\n```python\n\"\"\"\nПрограмма считает среднюю оценку.\nАвтор: Анна\n\"\"\"\nprint(\"Старт\")\n```\n\nBut for ordinary comments use `#`.\n\n## Escape characters\n\nInside a string the backslash `\\` has a special meaning: together with the next character it forms an **escape sequence** — a special character that is hard or impossible to type directly. You already met them in the lesson about `print()`; let's look at them more closely.\n\n### The main sequences\n\n- `\\n` — line break (new line);\n- `\\t` — tab (a large indent);\n- `\\\\` — the backslash itself;\n- `\\'` — a single quote;\n- `\\\"` — a double quote;\n- `\\uXXXX` — a Unicode character by its code (for example, `\\u20bd` is the ruble sign).\n\n### Line break \\n\n\n```python\nprint(\"Первая строка\\nВторая строка\")\n```\n\n```text\nПервая строка\nВторая строка\n```\n\nThis is a way to write multiline text in ordinary quotes, on a single line of code:\n\n```python\nprint(\"1. Новая игра\\n2. Настройки\\n3. Выход\")\n```\n\n### Tab \\t\n\n```python\nprint(\"Имя\\tВозраст\")\nprint(\"Анна\\t25\")\nprint(\"Борис\\t31\")\n```\n\n```text\nИмя     Возраст\nАнна    25\nБорис   31\n```\n\nTabs align text into \"columns\" — handy for simple tables.\n\n### Quotes inside a string: \\' and \\\"\n\nIf the outer quotes are the same as a quote inside the text, the inner one is escaped:\n\n```python\nprint('It\\'s Python')               # It's Python\nprint(\"Он сказал: \\\"Привет!\\\"\")     # Он сказал: \"Привет!\"\n```\n\n### Backslash \\\\\n\nTo print the `\\` character itself, you need to double it. This is especially important for file paths in Windows:\n\n```python\nprint(\"C:\\\\Users\\\\Anna\")   # C:\\Users\\Anna\n```\n\nWhy can't you write a single backslash? Look what happens:\n\n```python\nprint(\"C:\\new\\table\")\n```\n\n```text\nC:\new\table\n```\n\nPython saw `\\n` (line break) and `\\t` (tab) and replaced them! Such mistakes are hard to notice, so always double `\\` in paths.\n\n### Unicode characters: \\u\n\nAny character can be written by its number in the Unicode table:\n\n```python\nprint(\"Цена: 100 \\u20bd\")    # Цена: 100 ₽\nprint(\"\\u2764\")              # ❤\nprint(\"\\u03c0 = 3.14\")       # π = 3.14\n```\n\n### Raw strings r\"...\"\n\nIf you put the letter `r` (raw) before a string, Python stops processing escape sequences — every `\\` stays as it is:\n\n```python\nprint(r\"C:\\new\\table\")   # C:\\new\\table\nprint(r\"\\n — это перенос строки\")   # \\n — это перенос строки\n```\n\nRaw strings are convenient for Windows paths. One limitation: a raw string cannot end with a single `\\`.\n\n### One escaped character is one character\n\nThe notation `\\n` consists of two characters in the code, but in the string itself it is **one** character — a line break. The same goes for `\\t`, `\\\\`, `\\\"`.\n\n### Escaping and print() parameters\n\nEscape characters work perfectly together with `sep` and `end`:\n\n```python\nprint(\"Анна\", \"Борис\", \"Вика\", sep=\"\\n\")   # each name on a new line\nprint(\"a\", \"b\", \"c\", sep=\"\\t\")             # separated by tabs\nprint(\"C:\", \"Users\", \"Anna\", sep=\"\\\\\")     # C:\\Users\\Anna\nprint(\"Готово\", end=\"!\\n\")                 # Готово!\n```\n\n### How to print a variable's value in quotes\n\nUntil you have learned string concatenation, you can print a variable's value in quotes using `sep=\"\"`:\n\n```python\nname = input()                    # entered: Анна\nprint('\"', name, '\"', sep=\"\")     # \"Анна\"\nprint(\"Привет, '\", name, \"'!\", sep=\"\")   # Привет, 'Анна'!\n```\n\n## Common mistakes\n\n- An unclosed string: `print(\"Привет)` — `SyntaxError: unterminated string literal`.\n- Different quotes at the beginning and the end: `\"Привет'`.\n- A single `\\` in a path: `\"C:\\new\"` turns into `C:` + a line break + `ew`.\n- Forgetting that `input()` returns a string and trying to calculate with it as with a number.\n- Confusing `\"5\"` (a string) and `5` (a number): `type()` will always tell you what you have.\n\n## Summary\n\n- A string `str` is a sequence of characters; literals are written in quotes, `\"\"` is the empty string.\n- `str()` turns a value into a string, `input()` always gives a string.\n- Single and double quotes are equivalent; it is convenient to choose the kind that does not appear inside the text.\n- Triple quotes `\"\"\"...\"\"\"` create multiline strings that preserve line breaks.\n- Escaping: `\\n`, `\\t`, `\\\\`, `\\'`, `\\\"`, `\\uXXXX`; raw strings `r\"...\"` turn escaping off.\n",
  "tasks": [
   {
    "q": "The program reads a name and prints a greeting in which the name is in double quotes, for example: Привет, \"Анна\"! (Hello, \"Анна\"!)\n\nInput:\nOne line — a name (one word made of letters).\n\nOutput:\nOne line of the form: Привет, \"<name>\"! — without spaces around the quotes. The word «Привет» must be printed exactly as shown.",
    "method": "Strings with double quotes inside are convenient to write in single quotes. To avoid spaces between the parts, use sep=''."
   },
   {
    "q": "The program reads a word and prints it in single quotes, and on the next line the phrase It's <word>!\n\nInput:\nOne line — a word.\n\nOutput:\nTwo lines: the first with the word in single quotes (for example, 'кот'), the second with It's <word>! (for example, It's кот!).",
    "method": "The easiest way to write an apostrophe inside a string is to wrap the string in double quotes: \"'\" and \"It's \". You can also escape it: '\\''. sep=\"\" removes the spaces between the parts."
   },
   {
    "q": "The program reads two words and prints them on separate lines with a single print() call, using the line break character \\n.\n\nInput:\nTwo lines, each containing one word.\n\nOutput:\nTwo lines: the first word, then the second word.\n\nExample: for the input один and два («one» and «two») the program prints один on the first line and два on the second; for Python and строки («strings») — Python, then строки.",
    "method": "The sep parameter sets what is placed between the values. If sep=\"\\n\", there will be a line break between the words, and each word will end up on its own line."
   },
   {
    "q": "The program reads three words and prints them on one line, separated by the tab character \\t.\n\nInput:\nThree lines, each containing one word.\n\nOutput:\nOne line — three words, with one tab character between neighboring words.",
    "method": "\\t is the escape sequence for a tab. Pass it to sep, and print() puts a tab between the values."
   },
   {
    "q": "The program reads a Windows user name and prints the path to the user's Documents folder in the form C:\\Users\\<name>\\Documents.\n\nInput:\nOne line — a user name (Latin letters, no spaces).\n\nOutput:\nOne line — the path C:\\Users\\<name>\\Documents (with single backslashes).",
    "method": "To print a backslash, you need to double it in the string: \"\\\\\". Otherwise \\U or \\D may be interpreted as the start of an escape sequence. sep=\"\" removes the spaces."
   },
   {
    "q": "The program reads three words and prints them separated by backslashes, like parts of a path: <a>\\<b>\\<c>.\n\nInput:\nThree lines, each containing one word.\n\nOutput:\nOne line — three words separated by the \\ character (a single backslash).",
    "method": "You can pass any string to sep. A single backslash is written in code as \"\\\\\" — an escape sequence of two characters gives one character \\."
   },
   {
    "q": "The program reads a price (an integer) and prints it with the ruble sign written using the Unicode code \\u20bd. For example: Цена: 100 ₽\n\nInput:\nOne line — an integer (from 0 to 10^6).\n\nOutput:\nOne line: Цена: <number> ₽ — the word «Цена:» (Price:), a space, the number, a space, the ruble sign.",
    "method": "The ruble sign can be written as \"\\u20bd\" — Python replaces the sequence \\u followed by four hexadecimal digits with the character that has this code. By default print() separates values with a space."
   },
   {
    "q": "The program reads the name of a game and prints a menu. Write the menu header (the two lines «=== МЕНЮ ===» (=== MENU ===) and «1. Начать» (1. Start)) as one multiline string in triple quotes, and then print the line «Игра: <name>» (Game: <name>).\n\nInput:\nOne line — the name of the game.\n\nOutput:\nThree lines:\n=== МЕНЮ ===\n1. Начать\nИгра: <name>",
    "method": "In triple quotes the line break is kept right in the text, so print(menu) prints two lines. It is important not to put a line break right after the opening quotes — otherwise an empty line appears at the beginning."
   },
   {
    "q": "The program reads an integer, turns it into a string with the str() function and prints: on the first line — the type of the result str(n), on the second — the value of str(n) in double quotes, on the third — the number n multiplied by 2.\n\nInput:\nOne line — an integer n (from -1000 to 1000).\n\nOutput:\nThree lines:\n<class 'str'>\n\"<n>\"\n<n * 2>",
    "method": "str(n) creates a string from a number. type() shows that it is a string. We print the double quotes around the value by writing them in single quotes, and remove the spaces with sep=''. The variable n itself is still a number, so n * 2 is multiplication."
   },
   {
    "q": "The program reads a hero's name and a line of dialogue and prints a two-line dialogue. The first line: <name> сказал: \"<line>\". The second line: И добавил: 'Это всё!' Use escaped quotes or different kinds of quotes.\n\n(«сказал:» means \"said:\", «И добавил: 'Это всё!'» means \"And added: 'That's all!'\" — print these words exactly as given.)\n\nInput:\nThe first line contains the hero's name (one word).\nThe second line contains the line of dialogue (arbitrary text without quotes).\n\nOutput:\nTwo lines:\n<name> сказал: \"<line>\"\nИ добавил: 'Это всё!'",
    "method": "In the first line the double quotes are inside strings written in single quotes, and sep='' removes the extra spaces (that is why the space before «сказал» is written inside the string). In the second line the single quotes are escaped: \\' inside a string in single quotes."
   }
  ],
  "quiz": [
   {
    "q": "What is the type of the value \"42\"?",
    "o": [
     "int",
     "str",
     "float",
     "bool"
    ],
    "e": "Anything in quotes is a string, even if it consists of digits."
   },
   {
    "q": "What type does input() return?",
    "o": [
     "int",
     "It depends on what was entered",
     "str",
     "float"
    ],
    "e": "input() always returns a string; for a number you need int() or float()."
   },
   {
    "q": "Which line causes a SyntaxError?",
    "o": [
     "print(\"It's ok\")",
     "print('It\\'s ok')",
     "print('It's ok')",
     "print(\"\"\"It's ok\"\"\")"
    ],
    "e": "The apostrophe after It closes the string that was opened with a single quote."
   },
   {
    "q": "What does print(bool(\"\")) output?",
    "o": [
     "True",
     "False",
     "None",
     "An error"
    ],
    "e": "The empty string is considered falsy, so bool(\"\") is False."
   },
   {
    "q": "How do you write a multiline string that keeps line breaks right in the code?",
    "o": [
     "In triple quotes \"\"\"...\"\"\"",
     "In single quotes",
     "In square brackets",
     "With the # sign"
    ],
    "e": "Triple quotes preserve all line breaks made inside them."
   },
   {
    "q": "What does \\t mean inside a string?",
    "o": [
     "The letter t",
     "A line break",
     "A tab",
     "A backslash"
    ],
    "e": "\\t is the escape sequence for the tab character."
   },
   {
    "q": "How do you print a single backslash character \\ in an ordinary string?",
    "o": [
     "\"\\\"",
     "\"\\\\\"",
     "\"/\"",
     "\"\\n\""
    ],
    "e": "A backslash is escaped with itself: \"\\\\\" gives one \\ character."
   },
   {
    "q": "What does print(r\"a\\nb\") output?",
    "o": [
     "a and b on separate lines",
     "a\\nb",
     "anb",
     "An error"
    ],
    "e": "The r prefix makes the string \"raw\": \\n stays as two characters, \\ and n."
   },
   {
    "q": "What does print(\"Ок\", end=\"!\\n\") output?",
    "o": [
     "Ок",
     "Ок!",
     "Ок !",
     "Ок\\n!"
    ],
    "e": "end replaces the usual line break with \"!\" followed by a line break."
   },
   {
    "q": "Why does print(\"C:\\new\") print the text on two lines?",
    "o": [
     "Because of the letter C",
     "\\n turned into a line break",
     "Because of the colon",
     "That's how print() works"
    ],
    "e": "The sequence \\n is a line break; in paths the backslash must be doubled or r\"...\" must be used."
   }
  ]
 }
});
