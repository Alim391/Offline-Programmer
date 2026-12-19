addTranslations("en", {
 "pyj-2-2": {
  "body": "## What we already know and what we will learn\nIn the previous lesson we learned to display text and numbers with `print()`, separate values with `sep`, control the end of a line with `end`, and write special characters such as `\\n`. But all our programs had one drawback: they **always print the same thing**. No matter how many times you run `print(\"Привет, Анна!\")`, the program will never greet Oleg.\n\nReal programs work with the data they are given. A calculator adds up the numbers you entered. An ATM asks for an amount. A game asks for the player's name. In this lesson, for the first time, your program will learn to **get data from a person**.\n\nYou will learn:\n- how to store a value under a name (very briefly — variables get a separate lesson of their own);\n- how to read what the user typed using `input()`;\n- why `input()` always gives you a **string** and how the string `\"5\"` differs from the number `5`;\n- how to turn a string into an integer with `int()` and into a decimal number with `float()`;\n- how to turn a number back into a string with `str()`;\n- how to add, subtract, multiply and divide numbers: `+ - * /`;\n- how this app's checking system feeds input data to your program.\n\n## The bare minimum about variables: a name for a value\nBefore reading input, you need to learn to **remember** a value — otherwise whatever was typed is lost immediately. That is what **variables** are for. Variables are covered in detail in lesson 3-1; for now we only need the essentials.\n\nA **variable** is a name under which a program stores a value. Imagine a box with a label: the label has a name written on it, and the value lies inside. Whenever that name appears in the code, Python substitutes whatever is in the box.\n\nIt is written like this: `name = value`.\n```python\nname = \"Анна\"\nage = 25\nprint(name)\nprint(age)\nprint(name, age)\n# Output:\n# Анна\n# 25\n# Анна 25\n```\nThe line `name = \"Анна\"` reads as: \"put the string \"Анна\" into the variable called name\". The `=` sign here does not mean \"equals\" as in math, but **\"store under the name\"**. The name is always on the left and the value on the right.\n\nNote: in `print(name)` the name is written **without quotes**. If you write `print(\"name\")`, Python prints the word name itself, not what is stored in the variable:\n```python\nname = \"Анна\"\nprint(\"name\")\nprint(name)\n# Output:\n# name\n# Анна\n```\n\nFor now, remember three rules for names:\n- names are written in Latin letters; you can use digits and the underscore: `name`, `price`, `total_sum`, `a1`;\n- a name **cannot start with a digit** and cannot contain spaces;\n- choose meaningful names: `price` is better than `x`.\n\nIf you use a name that has not been assigned anything yet, you get a `NameError` — Python does not know that name:\n```python\nprint(score)\n# NameError: name 'score' is not defined\n```\n\n## The input() function: getting user input\n`input()` is a built-in Python function that **pauses the program and waits** until the user types a line of text and presses Enter. The function **returns** what the user typed — that is, hands it back to the program. This value is usually stored in a variable right away:\n```python\nname = input()\nprint(\"Привет,\", name)\n# Input:\n# Анна\n# Output:\n# Привет, Анна\n```\nHere is how it runs step by step:\n- line 1: `input()` waits for input; the person types `Анна` and presses Enter; the string `\"Анна\"` goes into the variable `name`;\n- line 2: `print()` prints the text `Привет,`, a space (that is the default `sep` at work) and the value of `name`.\n\nNow the same program greets different people: type `Олег` and you get `Привет, Олег`.\n\n### A prompt inside input()\nInside the parentheses of `input()` you can write a prompt text. It is shown to the person before they type:\n```python\nname = input(\"Как вас зовут? \")\nprint(\"Привет,\", name)\n# On screen:\n# Как вас зовут? Анна\n# Привет, Анна\n```\nA prompt is handy for a real person, but in this app's tasks it is **not needed** — more on that below, in the section about checking.\n\n### input() reads exactly one line\nEach call to `input()` reads **one line** — everything typed before Enter is pressed. If you need several values, you call `input()` several times, once per line, in the same order:\n```python\nname = input()   # first line of input\ncity = input()   # second line of input\nprint(name, \"живёт в городе\", city)\n# Input:\n# Олег\n# Казань\n# Output:\n# Олег живёт в городе Казань\n```\nIf you mix up the order, the data gets mixed up too: `name` will hold the city and `city` will hold the name.\n\n## How the checking system provides input\nThis is a very important section: whether your solution passes the check depends on it.\n\nEvery task has an **\"Input:\"** part. It describes what the program will receive, **line by line**. Below the statement there are examples: the \"Input\" block shows those lines, and the \"Output\" block shows what the program must print.\n\nThe rules:\n- **each line of the \"Input\" is one call to `input()`**. The first `input()` gets the first line, the second `input()` gets the second, and so on;\n- if it says \"Two lines: the first is a name, the second is a city\", you need exactly two calls to `input()`;\n- if you call `input()` more times than there are lines, the program crashes with an `EOFError` (end of input);\n- **prompts are not needed.** Instead of a person, the checking system \"types\" the data. The checker ignores the text inside `input(\"Введите число: \")`, so it does no harm, but it is simpler to write just `input()`;\n- however, `print(\"Введите число\")` **is output**, and it will spoil your answer. The checker compares what was printed with the \"Output\" character by character;\n- print exactly what is asked — no extra words, extra spaces or blank lines.\n\nExample. Statement: \"Input: the first line is a name, the second is a city. Output: one line of the form NAME из CITY\". The example input:\n```text\nАнна\nМосква\n```\nCorrect solution:\n```python\nname = input()\ncity = input()\nprint(name, \"из\", city)\n# Output:\n# Анна из Москва\n```\nWrong:\n```python\nprint(\"Введите имя:\")\nname = input()\ncity = input()\nprint(name, \"из\", city)\n# Output:\n# Введите имя:\n# Анна из Москва\n```\nThe first line of output is extra — the check will fail.\n\n## Strings and numbers are different things\nEvery value in Python has a **type** — a kind of data. We will talk about types in detail in the next lesson; for now we need three:\n- `str` — a **string**, i.e. text in quotes: `\"Анна\"`, `\"5\"`, `\"Привет, мир!\"`;\n- `int` — an **integer** (whole number): `5`, `-12`, `0`, `2026`;\n- `float` — a **floating-point number** (with a decimal point): `3.5`, `-0.25`, `10.0`.\n\nRemember: `5` and `\"5\"` are **different** values. `5` is a number you can do arithmetic with. `\"5\"` is text consisting of the single character \"5\", just like a letter in a word. You cannot do arithmetic with text.\n\n### The main rule: input() always returns a string\nWhatever the person types — letters, digits, a decimal number — `input()` returns a **string**. It does not care what is inside: it simply passes on the characters that were typed.\n\nWhy this matters will become clear once we learn to do arithmetic.\n\n## Arithmetic: + - * /\nTo work with numbers you need **arithmetic operators**. An operator is a symbol for an operation. Four are enough for now (the rest will come in the lesson on operators):\n```python\nprint(7 + 3)    # addition\nprint(7 - 3)    # subtraction\nprint(7 * 3)    # multiplication (the sign is an asterisk)\nprint(7 / 2)    # division (the sign is a slash)\n# Output:\n# 10\n# 4\n# 21\n# 3.5\n```\nA few important details:\n- multiplication is written with an asterisk `*`, not with the letter \"x\" or a dot;\n- division `/` **always** gives a float: `6 / 2` gives `3.0`, not `3`;\n- if a float takes part in an operation, the result is a float too: `2.5 * 2` gives `5.0`;\n- the order of operations is the same as in math: first `*` and `/`, then `+` and `-`. Parentheses change the order.\n```python\nprint(2 + 3 * 4)\nprint((2 + 3) * 4)\nprint((10 + 4) / 2)\n# Output:\n# 14\n# 20\n# 7.0\n```\nYou can write whole expressions inside `print()` and to the right of `=`. Python evaluates them first, then prints or stores the result:\n```python\na = 12\nb = 5\ntotal = a + b\nprint(total)\nprint(a - b, a * b)\n# Output:\n# 17\n# 7 60\n```\n\n### + joins strings\nThe `+` sign works with strings too, but differently: it **joins** them. Joining strings is called **concatenation**:\n```python\nprint(\"Привет, \" + \"Анна\" + \"!\")\nprint(\"2\" + \"3\")\n# Output:\n# Привет, Анна!\n# 23\n```\nSpaces do not appear by themselves when joining: if you need a space, you write it inside the quotes (`\"Привет, \"`). This is different from `print()` with commas, where `sep` puts the space in.\n\nBut you cannot add a string and a number — Python does not know what you want: to join or to add. You get a `TypeError`:\n```python\nprint(\"Возраст: \" + 25)\n# TypeError: can only concatenate str (not \"int\") to str\n```\n\n### The trap: numbers from input()\nNow it is clear why the main rule matters so much:\n```python\na = input()   # typed 2\nb = input()   # typed 3\nprint(a + b)\n# Input:\n# 2\n# 3\n# Output:\n# 23\n```\nWhy `23` and not `5`? `a` holds the string `\"2\"`, `b` holds the string `\"3\"`, and `+` joins strings. This is **the most common beginner mistake**. To do arithmetic, you have to turn the string into a number. That is exactly what type conversion functions do.\n\n## The int() function: string to integer\n`int()` (short for integer) turns a value into an **integer**. Most often it is a string of digits:\n```python\nprint(int(\"42\") + 1)\nprint(int(\"-7\") * 2)\n# Output:\n# 43\n# -14\n```\nTo read an integer from the keyboard, `int()` and `input()` are written together:\n```python\na = int(input())   # typed 2\nb = int(input())   # typed 3\nprint(a + b)\n# Input:\n# 2\n# 3\n# Output:\n# 5\n```\nThe expression `int(input())` is read **from the inside out**: first `input()` runs and returns the string `\"2\"`, then `int()` turns it into the number `2`, and that number goes into `a`. This is the standard way to read an integer — you will write it in every other task.\n\nYou can do the same in two steps — the result is identical:\n```python\ntext = input()     # the string \"2\"\na = int(text)      # the number 2\nprint(a * 10)\n# Input:\n# 2\n# Output:\n# 20\n```\n\n### When int() raises an error\n`int()` only understands strings that contain an **integer**: digits, possibly with a minus sign. Spaces at the edges do not bother it. Anything else is a `ValueError`:\n```python\nint(\"abc\")\n# ValueError: invalid literal for int() with base 10: 'abc'\nint(\"3.5\")\n# ValueError: invalid literal for int() with base 10: '3.5'\nint(\"\")\n# ValueError: invalid literal for int() with base 10: ''\n```\nThe message means \"this is not a valid way to write an integer\". If you see this error, check that the input really is an integer and not a decimal number or text.\n\n### int() of a float\nIf you give `int()` a float **number** rather than a string, it simply **drops the fractional part** (it does not round!):\n```python\nprint(int(3.9))\nprint(int(-3.9))\nprint(int(7.0))\n# Output:\n# 3\n# -3\n# 7\n```\n\n## The float() function: string to floating-point number\nIf the input is a decimal number — a price of `99.5`, a height of `1.75`, a temperature of `-3.2` — use `float()`:\n```python\nprice = float(input())   # typed 99.5\nprint(price * 2)\n# Input:\n# 99.5\n# Output:\n# 199.0\n```\nThings to know about `float()`:\n- the fractional part is written **with a dot**: `2.5`. Writing it with a comma, `2,5`, gives a `ValueError`;\n- `float()` understands integers too: `float(\"7\")` gives `7.0`;\n- the result is always a float and is printed with a dot: even a whole value is printed as `7.0`.\n```python\nprint(float(\"7\"))\nprint(float(\"-0.5\"))\nprint(float(\"10\") / 4)\n# Output:\n# 7.0\n# -0.5\n# 2.5\n```\n\n### How to get the integer part of decimal input\n`int(\"3.7\")` raises an error because the string contains a dot. But you can first turn the string into a float, and then turn that into an integer:\n```python\nx = int(float(\"3.7\"))\nprint(x)\n# Output:\n# 3\n```\nAgain, read from the inside out: `\"3.7\"` → `float` → `3.7` → `int` → `3`.\n\n### A small quirk of floats\nA computer stores floats with a tiny error, so sometimes the result looks unexpected:\n```python\nprint(0.1 + 0.2)\n# Output:\n# 0.30000000000000004\n```\nThis is not a bug in your program; this is how floating-point numbers work in every language. You will learn how to round results nicely later. In this lesson's tasks the numbers are chosen so that this effect does not occur.\n\n### Which to choose: int() or float()?\nLook at the \"Input\":\n- \"an integer\" → `int(input())`;\n- \"a decimal number\" → `float(input())`;\n- \"a string\", \"a name\", \"a word\" → just `input()`, no conversion needed.\n\n## The str() function: number to string\n`str()` does the opposite: it turns a value into a **string**. Why? To join a number with text using `+`:\n```python\nage = 25\nprint(\"Мне \" + str(age) + \" лет\")\n# Output:\n# Мне 25 лет\n```\nWithout `str()` you would get a `TypeError`. `str()` works with any number:\n```python\nprint(str(10) + str(20))\nprint(str(3.5) + \"!\")\n# Output:\n# 1020\n# 3.5!\n```\n\n### str() or a comma in print()?\nThere are two ways to print text together with a number:\n```python\nn = 7\nprint(\"Ответ:\", n)            # with a comma: print adds the space itself\nprint(\"Ответ: \" + str(n))     # concatenation: we write the space ourselves\nprint(\"Ответ=\" + str(n) + \";\")\n# Output:\n# Ответ: 7\n# Ответ: 7\n# Ответ=7;\n```\nA comma is more convenient when you need a space between the parts. Concatenation with `+` and `str()` is for when you **do not** want a space, for example before an exclamation mark or a semicolon. You already know a third way: `print(..., sep=\"\")` also prints the parts without spaces.\n```python\na = 3\nb = 4\nprint(a, \"+\", b, \"=\", a + b, sep=\"\")\nprint(str(a) + \"+\" + str(b) + \"=\" + str(a + b))\n# Output:\n# 3+4=7\n# 3+4=7\n```\n\n## Getting user input: putting it all together\nLet's combine everything into one program that reads data of different types:\n```python\nname = input()             # string: name\nage = int(input())         # integer: age\nheight = float(input())    # float: height in meters\nprint(name, \"через год будет\", age + 1)\nprint(\"Рост в сантиметрах:\", height * 100)\n# Input:\n# Олег\n# 30\n# 1.5\n# Output:\n# Олег через год будет 31\n# Рост в сантиметрах: 150.0\n```\nNote: we do not turn the name into a number — it is text. We turn the age into an `int` because we need to do arithmetic with it. The height becomes a `float` because it is a decimal number.\n\n### How to solve a task step by step\n- 1) **What is the input?** How many lines and what is in each — see the \"Input\". Call `input()` that many times, with the right conversion right away.\n- 2) **What to compute?** Write the calculation using `+ - * /`.\n- 3) **What to print?** Look at the \"Output\": how many lines, whether there are words, whether spaces are needed.\n\n## Common mistakes\n- **Forgot `int()`**: `a = input()`, `b = input()`, `print(a + b)` joins the strings — `23` instead of `5`. And `print(a * 2)` repeats the string: `\"2\" * 2` gives `22`.\n- **Added a string and a number**: `\"Возраст: \" + 5` → `TypeError`. Use `str(5)` or a comma in `print()`.\n- **`int()` for decimal input**: `int(input())` on the line `2.5` → `ValueError`. Decimal numbers need `float()`.\n- **Extra output**: `print(\"Введите число\")` adds a line — the check will fail.\n- **Mixed-up reading order**: read in the same order in which the lines are described in the \"Input\".\n- **Parentheses**: `int(input())` has two pairs of parentheses, and both must be closed. `int(input()` is a `SyntaxError`.\n- **Name in quotes**: `print(\"name\")` prints the word name, not the value of the variable.\n\n## Lesson summary\n- `name = value` stores a value under a name; in `print()` the name is written without quotes.\n- `input()` reads **one line** and **always returns a string**.\n- Each line of the \"Input\" is one call to `input()`. Prompts and extra output are not needed.\n- `int()` converts to an integer, `float()` to a floating-point number, `str()` to a string.\n- `int(input())` and `float(input())` are the standard ways to read a number.\n- `+ - * /` do arithmetic; `/` always gives a float; `+` joins strings.",
  "tasks": [
   {
    "q": "The program greets a person by name.\n\nInput:\nOne line — a name (a word made of letters, no spaces).\n\nOutput:\nOne line: Привет, NAME! — the word «Привет» (hello), a comma, a space, the entered name and an exclamation mark right after it with no space before it.",
    "method": "input() reads the line with the name; we store it under the name name. To avoid a space before the exclamation mark, join the strings with +: \"Привет, \" + name + \"!\". We write the space after the comma inside the quotes ourselves. There is no need for a prompt in input(), and an extra print would spoil the answer."
   },
   {
    "q": "The program gets a name and a city and prints one sentence about the person.\n\nInput:\nTwo lines: the first is a name, the second is the name of a city (words without spaces).\n\nOutput:\nOne line: NAME живёт в городе CITY (NAME lives in the city of CITY) — words separated by single spaces.",
    "method": "The input has two lines, so you need two calls to input(): the first gets the name, the second the city. The order matters. Print with commas — print() will put exactly one space between the parts."
   },
   {
    "q": "The program gets an integer and prints it multiplied by 2.\n\nInput:\nOne line — an integer n (from -1000 to 1000).\n\nOutput:\nOne integer — n multiplied by 2.",
    "method": "input() returns a string, so we wrap it in int(): n = int(input()). Without int(), the string \"5\" * 2 would give \"55\" — the string would be repeated. Then simply print(n * 2)."
   },
   {
    "q": "The program gets two integers and prints their sum.\n\nInput:\nTwo lines: the first is an integer a, the second is an integer b (each from -10000 to 10000).\n\nOutput:\nOne integer — the sum a + b.",
    "method": "The numbers are on separate lines, so you need two calls to input(), each wrapped in int(). If you forget int(), \"2\" + \"3\" will be joined into \"23\" instead of 5."
   },
   {
    "q": "The program gets two integers and prints their sum, difference and product.\n\nInput:\nTwo lines: the first is an integer a, the second is an integer b (from -1000 to 1000).\n\nOutput:\nThree lines, each with one integer: the first is a + b, the second is a - b, the third is a * b.",
    "method": "Read the two numbers with two int(input()) calls. Then use three separate print() calls — one for each line of output. The order matters: first the sum, then the difference (subtract the second from the first), then the product."
   },
   {
    "q": "The program shows the difference between joining strings and adding numbers.\n\nInput:\nTwo lines: each contains a non-negative integer (from 0 to 999).\n\nOutput:\nTwo lines: the first is the two entered texts joined without a space (as strings); the second is the sum of these numbers.",
    "method": "First read both lines without conversion: a + b for strings joins them, \"2\" + \"3\" = \"23\". Then turn the same strings into numbers with int() and add them as numbers. This shows clearly why int() is needed."
   },
   {
    "q": "The program calculates the cost of a purchase: the price of one item is multiplied by the quantity.\n\nInput:\nTwo lines: the first is the price of one item (a decimal number with a dot, e.g. 12.5), the second is the quantity (an integer from 1 to 100).\n\nOutput:\nOne decimal number — the cost of the purchase, in the form print() displays it (e.g. 50.0).",
    "method": "The price is a decimal number, so read it with float(input()), and the quantity with int(input()). The product of a float and an integer is a float, so even 12.5 * 4 is printed as 50.0. If you read the price with int(), the line 12.5 will cause a ValueError."
   },
   {
    "q": "The program prints the arithmetic mean of two integers.\n\nInput:\nTwo lines: each contains an integer (from -1000 to 1000).\n\nOutput:\nOne decimal number — (a + b) / 2, in the form print() displays it (e.g. 3.5 or 4.0).",
    "method": "The mean of two numbers is their sum divided by 2. The parentheses are required: without them, b / 2 is computed first, and then the addition. Division / always gives a float, so even for 3 and 5 the program prints 4.0."
   },
   {
    "q": "The program prints an addition example as a single line without spaces.\n\nInput:\nTwo lines: each contains a non-negative integer (from 0 to 1000).\n\nOutput:\nOne line of the form a+b=s, where s is the sum of the numbers. There are no spaces in the line. For example, for 3 and 4: 3+4=7.",
    "method": "Read the numbers with int() so that you can add them. To print without spaces, join strings with +, turning each number into a string with str() — otherwise you get a TypeError. Another correct way: print(a, \"+\", b, \"=\", a + b, sep=\"\")."
   },
   {
    "q": "The program prints a receipt: the item name, the price per item, the quantity and the total cost.\n\nInput:\nThree lines: the first is the item name (one word), the second is the price per item (a decimal number with a dot), the third is the quantity (an integer from 1 to 50).\n\nOutput:\nTwo lines:\nТовар: NAME x QUANTITY\nИтого: COST\n(«Товар» means item, «Итого» means total) where COST is the price multiplied by the quantity, in the form print() displays it. The parts are separated by single spaces.",
    "method": "Three lines of input — three calls to input(): keep the name as a string, read the price with float() and the quantity with int(). Print with commas; print() will add the spaces itself. The cost is a float, so it is printed with a dot, e.g. 7.5 or 30.0."
   }
  ],
  "quiz": [
   {
    "q": "What does input() return if the user typed 42?",
    "o": [
     "The integer 42",
     "The string \"42\"",
     "The float 42.0",
     "It returns nothing"
    ],
    "e": "input() always returns a string, whatever characters were typed."
   },
   {
    "q": "What will the program print if you enter 2 and 3 (each on its own line)?\na = input()\nb = input()\nprint(a + b)",
    "o": [
     "5",
     "2 3",
     "23",
     "A TypeError"
    ],
    "e": "Both variables are strings, and + joins strings: \"2\" + \"3\" = \"23\"."
   },
   {
    "q": "What is the correct way to read an integer from input?",
    "o": [
     "int(input())",
     "input(int())",
     "int input()",
     "input().int"
    ],
    "e": "First input() reads a string, then int() turns it into an integer."
   },
   {
    "q": "What happens with int(\"3.5\")?",
    "o": [
     "You get 3",
     "You get 4",
     "You get 3.5",
     "A ValueError"
    ],
    "e": "When given a string, int() only understands how an integer is written; a dot in the string causes a ValueError."
   },
   {
    "q": "What does print(int(7.9)) print?",
    "o": [
     "8",
     "7",
     "7.9",
     "An error"
    ],
    "e": "int() of a float drops the fractional part; it does not round."
   },
   {
    "q": "What does print(6 / 2) print?",
    "o": [
     "3",
     "3.0",
     "\"3\"",
     "An error"
    ],
    "e": "Division / always gives a float, even when the division is exact."
   },
   {
    "q": "How do you fix the error in the line print(\"Мне \" + 25 + \" лет\")?",
    "o": [
     "Write int(25)",
     "Write float(25)",
     "Write str(25)",
     "Remove the quotes around the text"
    ],
    "e": "Only strings can be joined with +, so the number must be turned into a string with str()."
   },
   {
    "q": "A task's input is: \"Two lines: the first is a name, the second is an age\". How many times do you need to call input()?",
    "o": [
     "Once",
     "Three times",
     "Not at all",
     "Twice"
    ],
    "e": "Each line of input is one call to input(), so there are two calls."
   },
   {
    "q": "Why does a solution with print(\"Введите число:\") before input() fail the check?",
    "o": [
     "This text ends up in the output, while the checker expects only the answer",
     "print() cannot be written before input()",
     "Colons are not allowed in strings",
     "The checker cannot read Cyrillic letters"
    ],
    "e": "Everything printed is compared with the \"Output\". An extra line makes the answer wrong."
   },
   {
    "q": "What does print(float(\"7\")) print?",
    "o": [
     "7",
     "A ValueError",
     "7.0",
     "\"7.0\""
    ],
    "e": "float() also understands integers in a string, and the result is always a float: 7.0."
   }
  ]
 },
 "pyj-2-3": {
  "body": "## What we already know and what we will learn\nIn the previous lesson we learned to read input with `input()` and to convert values from one type to another: `int()` makes an integer, `float()` a floating-point number, `str()` a string. We found out that `5` and `\"5\"` are different values because they have different **types**.\n\nIn this lesson we continue talking about types and learn:\n- what the Boolean type `bool` is, and the values `True` and `False`;\n- how the `bool()` function turns any value into `True` or `False`, and by which rules;\n- how to find out the type of any value with `type()`;\n- how to check whether a value belongs to a given type with `isinstance()`;\n- what traps await those who confuse strings and numbers.\n\nYou will need these tools all the time from now on: Boolean values are the basis of `if` conditions and loops, and `type()` is your main helper when hunting for bugs like \"why do I get 23 instead of 5\".\n\n## The Boolean type: True and False\nBesides strings and numbers, Python has another simple type — the **Boolean** type, called `bool` (after the mathematician George Boole). It has only **two** values:\n- `True` — \"true\", \"yes\";\n- `False` — \"false\", \"no\".\n\nThey are written **with a capital letter** and **without quotes**:\n```python\nprint(True)\nprint(False)\nok = True\nprint(ok)\n# Output:\n# True\n# False\n# True\n```\nImportant: `True` is not a string. `\"True\"` in quotes is ordinary text of four letters, while `True` without quotes is a Boolean value. And Python will not recognize it written in lowercase:\n```python\nprint(true)\n# NameError: name 'true' is not defined\n```\nPython decided that `true` is the name of a variable that has not been assigned anything.\n\nWhy do we need such values? Programs constantly answer \"yes or no\" questions: did the user type anything, is the number non-zero, is the value of the right type. Later, in the lesson on conditions, you will learn to choose which code to run based on the answer `True` or `False`. For now we will simply print these answers.\n\n## The bool() function\n`bool()` turns any value into `True` or `False`. The rule is simple — remember it as \"empty or zero is false, everything else is true\".\n\n### bool() for numbers\nFor numbers the rule is: **zero is `False`, any other number is `True`**. The sign and the fractional part do not matter:\n```python\nprint(bool(0))\nprint(bool(5))\nprint(bool(-3))\nprint(bool(0.0))\nprint(bool(0.1))\n# Output:\n# False\n# True\n# True\n# False\n# True\n```\nThis is handy for finding out whether two numbers differ: their difference is zero only if the numbers are equal.\n```python\na = 7\nb = 7\nprint(bool(a - b))\nc = 10\nprint(bool(c - a))\n# Output:\n# False\n# True\n```\nThe answer \"`True`\" here means \"the numbers are different\", and \"`False`\" means \"the numbers are the same\".\n\n### bool() for strings\nFor strings the rule is: **the empty string `\"\"` is `False`, any non-empty string is `True`**:\n```python\nprint(bool(\"\"))\nprint(bool(\"Анна\"))\nprint(bool(\" \"))\nprint(bool(\"0\"))\nprint(bool(\"False\"))\n# Output:\n# False\n# True\n# True\n# True\n# True\n```\nThe last three examples are traps:\n- `\" \"` is a string consisting of one space. It is **not empty** — there is a character in it — so it is `True`;\n- `\"0\"` is a string with the character \"0\". It is text, not the number zero, so it is `True`;\n- `\"False\"` is a string of five letters, also non-empty, so it is `True`.\n\n### The input() trap\nWe know from the previous lesson that `input()` always returns a string. So `bool(input())` checks only one thing: **whether anything at all was typed**. If the person typed `0`, that is the string `\"0\"`, and the result is `True`:\n```python\ntext = input()            # typed 0\nprint(bool(text))\nprint(bool(int(text)))\n# Input:\n# 0\n# Output:\n# True\n# False\n```\nTo check the number itself, first turn the string into a number with `int()` or `float()`, and only then pass it to `bool()`. Again, read from the inside out: `\"0\"` → `int` → `0` → `bool` → `False`.\n\n### bool() without an argument and of Boolean values\n`bool()` without an argument gives `False`, and for `True` and `False` it returns them unchanged:\n```python\nprint(bool())\nprint(bool(True))\nprint(bool(False))\n# Output:\n# False\n# True\n# False\n```\n\n### Boolean values and numbers\nA curious detail: inside Python, `True` behaves like `1` and `False` like `0`. So you can do arithmetic with them:\n```python\nprint(True + True)\nprint(True * 10)\nprint(int(True), int(False))\n# Output:\n# 2\n# 10\n# 1 0\n```\nThis is sometimes used to count how many \"yes\" answers there are: the sum of several Boolean values is the number of `True` among them.\n```python\na = 5\nb = 0\nc = -2\nprint(bool(a) + bool(b) + bool(c))\n# Output:\n# 2\n```\nHere two of the three numbers are non-zero, so the answer is 2.\n\nIn the other direction, `str()` turns a Boolean value into a word: `str(True)` gives the string `\"True\"`, which can be joined with other text.\n```python\nprint(\"Ответ: \" + str(bool(7)))\n# Output:\n# Ответ: True\n```\n\n## The type() function: what type a value is\n`type()` answers the question \"what type is this value?\". If you print the result with `print()`, you get something of the form `<class 'type_name'>`:\n```python\nprint(type(5))\nprint(type(3.5))\nprint(type(\"Привет\"))\nprint(type(True))\n# Output:\n# <class 'int'>\n# <class 'float'>\n# <class 'str'>\n# <class 'bool'>\n```\nYou can ignore the word `class` in this output for now — its meaning will become clear much later, in the topic on objects. What matters is the name in quotes: `int`, `float`, `str` or `bool`.\n\n### type() helps find bugs\nThe most common use of `type()` among beginners is figuring out why a program behaves strangely. For example, a joined string is printed instead of a sum. Print the type and everything becomes clear:\n```python\na = input()\nprint(type(a))\nn = int(a)\nprint(type(n))\n# Input:\n# 42\n# Output:\n# <class 'str'>\n# <class 'int'>\n```\nYou can see that `input()` returned a string, and after `int()` the value became an integer.\n\n### The type of a computed result\n`type()` can be applied to any expression — Python evaluates it first and then tells you the type of the result. This makes it easy to verify the rules from the previous lesson:\n```python\nprint(type(6 / 2))\nprint(type(2 + 3))\nprint(type(2 + 3.0))\nprint(type(\"2\" + \"3\"))\nprint(type(str(10)))\n# Output:\n# <class 'float'>\n# <class 'int'>\n# <class 'float'>\n# <class 'str'>\n# <class 'str'>\n```\n- division `/` always gives a `float`, even `6 / 2`;\n- integer plus integer is an `int`;\n- if at least one number is a float, the result is a `float`;\n- joining strings gives a string.\n\n### Same look, different types\n`type()` shows nicely that values can look the same when printed but be different:\n```python\nprint(5, \"5\")\nprint(type(5), type(\"5\"))\nprint(7, 7.0)\nprint(type(7), type(7.0))\n# Output:\n# 5 5\n# <class 'int'> <class 'str'>\n# 7 7.0\n# <class 'int'> <class 'float'>\n```\n`print()` displays `5` and `\"5\"` the same way — the quotes are not visible on screen. So you cannot always tell the type just by looking at the output, but `type()` will tell you exactly.\n\n### Type names are the conversion functions\nDid you notice the coincidence? The types are called `int`, `float`, `str`, `bool` — the same as the functions that convert to those types. This is no accident: `int()` is the \"integer\" type itself, which can create its value from another one. An easy way to remember it: \"I want a value of type X — I write X(...)\".\n\n## The isinstance() function: checking a type\n`type()` tells you the type. `isinstance()` answers a \"yes or no\" question: **does the value belong to the given type?** The answer is `True` or `False`.\n\nIt is written like this: `isinstance(value, type)`. The type is written **without quotes**: `int`, `float`, `str`, `bool`.\n```python\nprint(isinstance(5, int))\nprint(isinstance(5, float))\nprint(isinstance(\"5\", str))\nprint(isinstance(\"5\", int))\nprint(isinstance(2.5, float))\n# Output:\n# True\n# False\n# True\n# False\n# True\n```\nThe name reads as \"is instance\", i.e. \"is a value of this type\".\n\n### Checking the result of a computation\nLike `type()`, `isinstance()` accepts any expression:\n```python\na = 10\nb = 4\nprint(isinstance(a + b, int))\nprint(isinstance(a / b, float))\nprint(isinstance(a / 2, int))\n# Output:\n# True\n# True\n# False\n```\nThe last line is another reminder: `10 / 2` gives `5.0`, which is a `float`, not an `int`.\n\n### Checking several types at once\nSometimes any of several types will do — for example, \"any number, integer or float\". Then the types are listed in parentheses, separated by commas:\n```python\nprint(isinstance(5, (int, float)))\nprint(isinstance(2.5, (int, float)))\nprint(isinstance(\"5\", (int, float)))\n# Output:\n# True\n# True\n# False\n```\nThe answer is `True` if the value matches **at least one** of the listed types. Note the double parentheses: the outer ones belong to `isinstance(...)`, the inner ones are the list of types.\n\n### The trap: bool is a special case of int\nWe saw that `True` behaves like `1`. The reason is that in Python the `bool` type is considered a kind of `int`. Therefore:\n```python\nprint(isinstance(True, bool))\nprint(isinstance(True, int))\nprint(type(True))\n# Output:\n# True\n# True\n# <class 'bool'>\n```\n`isinstance(True, int)` gives `True`, even though `type(True)` is `bool`. For now this is just a curious fact; remember it if Boolean values ever unexpectedly \"pass\" a number check.\n\n### type() or isinstance()?\n- `type()` — when you need to **find out** the type and print it, for example when hunting for a bug;\n- `isinstance()` — when you need to **check** the type and get a `True` or `False` answer. Later, in the lessons on conditions, this very answer will decide what the program does.\n\n## Summary of the bool() rules\nThis app does not render tables, so here is a list:\n- `bool(0)`, `bool(0.0)` → `False`; any other number → `True`;\n- `bool(\"\")` → `False`; any non-empty string, even `\" \"`, `\"0\"` and `\"False\"` → `True`;\n- `bool()` without an argument → `False`;\n- `bool(True)` → `True`, `bool(False)` → `False`.\n\nLater you will meet other \"empty\" values — empty lists, dictionaries and the special value `None`. The rule stays the same: empty is `False`, non-empty is `True`.\n\n## Common mistakes\n- **`true` and `false` in lowercase** — that is a `NameError`. Correct: `True`, `False`.\n- **`\"True\"` in quotes** is a string, not a Boolean value: `type(\"True\")` gives `<class 'str'>`.\n- **`bool(input())` to check a number**: the string `\"0\"` is non-empty, so it is `True`. First `int()`, then `bool()`.\n- **Type in quotes**: `isinstance(5, \"int\")` raises a `TypeError`. Write the type without quotes: `isinstance(5, int)`.\n- **Single parentheses with several types**: `isinstance(5, int, float)` is an error; you need `isinstance(5, (int, float))`.\n- **Expecting an integer after division**: `isinstance(6 / 2, int)` is `False` because `/` gives a `float`.\n\n## Lesson summary\n- The `bool` type has two values: `True` and `False` — with a capital letter and without quotes.\n- `bool(x)`: zero and the empty string → `False`, everything else → `True`.\n- `bool(input())` only checks whether the input is non-empty; for numbers, use `int()` or `float()` first.\n- `type(x)` shows the type: `<class 'int'>`, `<class 'float'>`, `<class 'str'>`, `<class 'bool'>`.\n- `isinstance(x, type)` answers `True` or `False`; you can list several types: `isinstance(x, (int, float))`.\n- `True` behaves like `1`, `False` like `0`; `bool` is considered a kind of `int`.",
  "tasks": [
   {
    "q": "The program gets an integer and prints whether it is different from zero.\n\nInput:\nOne line — an integer n (from -1000 to 1000).\n\nOutput:\nOne word: True if n is not zero, and False if n is zero (the result of the bool() function).",
    "method": "First turn the string into a number with int(), then pass the number to bool(). For numbers, zero gives False and any other number gives True. If you forget int(), bool(\"0\") gives True, because the string \"0\" is not empty."
   },
   {
    "q": "The program prints the number the user entered and the type of that number.\n\nInput:\nOne line — an integer n (from -1000 to 1000).\n\nOutput:\nOne line: the number n, a space and the type of that number as type() displays it (for example: 5 <class 'int'>).",
    "method": "Read the number with int(input()). print() with two values separated by a comma prints them with a space between: first the number itself, then the result of type(n), i.e. <class 'int'>."
   },
   {
    "q": "The program shows that the string \"0\" and the number 0 behave differently in bool().\n\nInput:\nOne line — an integer n (from -100 to 100).\n\nOutput:\nTwo lines: the first is bool() of the entered string (without conversion), the second is bool() of that string converted to an integer with int().",
    "method": "input() returns a string. Any non-empty string, even \"0\", gives True in bool() — that is the first line of output. To check the number itself, turn the string into a number: bool(int(s)). For 0 you get False, for other numbers True."
   },
   {
    "q": "The program checks whether two integers are different.\n\nInput:\nTwo lines: each contains an integer (from -1000 to 1000).\n\nOutput:\nOne word: True if the numbers are different, and False if they are the same. Hint: the difference of equal numbers is zero.",
    "method": "The difference a - b is zero only when the numbers are the same. bool() of zero gives False, of any other number True. This gives us the answer to \"are the numbers different?\" without comparison operators."
   },
   {
    "q": "The program prints a decimal number, its type, its integer part and the type of that part.\n\nInput:\nOne line — a decimal number x with a dot (from -100.0 to 100.0).\n\nOutput:\nTwo lines:\nthe first is the number x (as a float) and its type, separated by a space;\nthe second is int() of x and the type of the result, separated by a space.\nThe type is printed as type() displays it.",
    "method": "Read the line and turn it into a float with float(). Then int(x) drops the fractional part (it does not round): int(3.9) = 3. type() shows <class 'float'> for the first number and <class 'int'> for the second."
   },
   {
    "q": "The program checks the type of a division result.\n\nInput:\nTwo lines: each contains an integer from 1 to 1000.\n\nOutput:\nTwo lines:\nthe first is the quotient a / b and, after a space, the result of isinstance() checking that the quotient is of type float;\nthe second is the sum a + b and, after a space, the result of isinstance() checking that the sum is of type int.",
    "method": "Division / always gives a float, even when the division is exact (6 / 2 = 3.0), so isinstance(a / b, float) is True. The sum of two integers is an integer, so isinstance(a + b, int) is also True. Each line of output is one print() with two values separated by a comma."
   },
   {
    "q": "The program counts how many of the three entered numbers are non-zero.\n\nInput:\nThree lines: each contains an integer (from -100 to 100).\n\nOutput:\nOne integer from 0 to 3 — the number of values that are not zero. Hint: True behaves like 1 and False like 0.",
    "method": "bool() of a non-zero number gives True, of zero False. When added, True counts as 1 and False as 0. So the sum of three bool() results is the number of non-zero values."
   },
   {
    "q": "The program checks whether the entered value (after conversion) is a number and whether it is a string.\n\nInput:\nOne line — an integer n (from -1000 to 1000).\n\nOutput:\nThree lines:\nthe first is the number n multiplied by 3;\nthe second is the result of isinstance() checking that int(n) is a number of type int or float (a single check with two types);\nthe third is the result of isinstance() checking that the original string from input() is of type int.",
    "method": "Store the original string in s and the number in n. isinstance(n, (int, float)) is True if n matches at least one of the types in the parentheses. The string from input() is a str, so isinstance(s, int) is False, whatever digits it contains."
   },
   {
    "q": "The program prints a value and its type for three lines of input, each read differently.\n\nInput:\nThree lines: the first is a word, the second is an integer, the third is a decimal number with a dot.\n\nOutput:\nThree lines. Each contains the value and, after a space, its type as type() displays it:\nthe first is the word as a string;\nthe second is the number read with int();\nthe third is the number read with float().",
    "method": "Read the word simply with input() — it is a str. Read the integer with int(input()) and the decimal number with float(input()). Then print each value together with type(): you get <class 'str'>, <class 'int'> and <class 'float'>."
   },
   {
    "q": "The program prints a short report about the entered string and number.\n\nInput:\nTwo lines: the first is a string of letters (no spaces), the second is an integer n (from -100 to 100).\n\nOutput:\nTwo lines with no spaces around the «=» sign:\nНепустая=ANSWER1\nНеНоль=ANSWER2\n(«Непустая» means non-empty, «НеНоль» means non-zero) where ANSWER1 is bool() of the string from the first line of input, and ANSWER2 is bool() of the number n. The answers are the words True or False.",
    "method": "bool(s) for a non-empty string is True. bool(n) is False only for zero. A Boolean value cannot be joined directly with a string using +, so turn it into a string with str(): str(True) = \"True\". You can also do it like this: print(\"Непустая=\", bool(s), sep=\"\")."
   }
  ],
  "quiz": [
   {
    "q": "What values does the bool type have?",
    "o": [
     "\"True\" and \"False\"",
     "True and False",
     "true and false",
     "1, 0 and None"
    ],
    "e": "The Boolean type has exactly two values: True and False — with a capital letter and without quotes."
   },
   {
    "q": "What does print(bool(0)) print?",
    "o": [
     "False",
     "True",
     "0",
     "An error"
    ],
    "e": "Zero is the only \"falsy\" number; bool(0) gives False."
   },
   {
    "q": "What does print(bool(\"0\")) print?",
    "o": [
     "False",
     "0",
     "A ValueError",
     "True"
    ],
    "e": "\"0\" is a non-empty string, and any non-empty string gives True."
   },
   {
    "q": "What does print(bool(\"\")) print?",
    "o": [
     "True",
     "An error",
     "False",
     "An empty string"
    ],
    "e": "The empty string is an \"empty\" value, so bool(\"\") gives False."
   },
   {
    "q": "What does print(type(3.0)) print?",
    "o": [
     "<class 'int'>",
     "<class 'float'>",
     "<class 'str'>",
     "float"
    ],
    "e": "A number with a dot is a floating-point number; its type is float. print() displays the type as <class 'float'>."
   },
   {
    "q": "What does print(type(\"5\")) print?",
    "o": [
     "<class 'str'>",
     "<class 'int'>",
     "<class 'float'>",
     "5"
    ],
    "e": "A value in quotes is a string, even if it contains a digit."
   },
   {
    "q": "What does print(isinstance(10 / 2, int)) print?",
    "o": [
     "True",
     "5.0",
     "An error",
     "False"
    ],
    "e": "10 / 2 gives 5.0 — that is a float, not an int, so the answer is False."
   },
   {
    "q": "How do you check that x is a number, either integer or float?",
    "o": [
     "isinstance(x, int, float)",
     "isinstance(x, (int, float))",
     "isinstance(x, \"number\")",
     "type(x, int, float)"
    ],
    "e": "Several types are listed in parentheses, separated by commas, as the second argument of isinstance()."
   },
   {
    "q": "What does print(True + True) print?",
    "o": [
     "TrueTrue",
     "A TypeError",
     "2",
     "True"
    ],
    "e": "True behaves like 1, so True + True = 2."
   },
   {
    "q": "What does print(isinstance(True, int)) print?",
    "o": [
     "True",
     "False",
     "An error",
     "<class 'bool'>"
    ],
    "e": "In Python the bool type is considered a kind of int, so the check gives True."
   }
  ]
 }
});
