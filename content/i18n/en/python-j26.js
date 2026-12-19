addTranslations("en", {
 "pyj-14-1": {
  "body": "## What an error is\nEvery programmer, from a beginner to an experienced developer, constantly runs into errors. An error is a situation where a program works **not the way its author intended**: it doesn't start at all, it \"crashes\" in the middle of its work with a red message, or it calmly runs to the end but prints the wrong answer.\n\nYou already met errors in the first lessons of the course: a forgotten quote, a typo in the word `print`, an attempt to do `int(\"abc\")`. Back then we simply fixed the code. Now it's time to deal with errors systematically: what kinds there are, how to read Python's messages, and how to write programs that don't break because of unlucky input.\n\nWhy this matters so much:\n\n- programs are written by people, and people make mistakes — errors are inevitable, what matters is finding them quickly;\n- the user can enter anything: letters instead of a number, an empty line, zero as a divisor;\n- a good program doesn't \"crash\" because of wrong data, it politely reports what is wrong.\n\nIt's convenient to divide all errors into three large groups:\n\n- **syntax errors** — the code is not written according to the rules of the language, and Python can't even run it;\n- **runtime errors** — the code is written correctly, but something not allowed happened while it was running (division by zero, an invalid number, a nonexistent index);\n- **logic errors** — the program runs without any error messages, but the result is wrong, because the idea or the formula itself is wrong.\n\nLet's look at each group in detail.\n\n## Syntax errors\n### What they are\n**Syntax** is the set of rules for writing code: where brackets, quotes, colons and indents go. If a rule is broken, Python doesn't understand the program text and **doesn't execute a single line of it** — not even the ones before the error. Such an error is called `SyntaxError`.\n\n```python\nprint(\"Начало\")\nprint(\"Привет\"\nprint(\"Конец\")\n# Nothing is printed!\n# SyntaxError: '(' was never closed\n```\n\nNote: the line «Начало» wasn't printed either. Python first reads the whole file, checks the syntax, and only if everything is correct does it start executing.\n\n### Typical syntax errors\nA forgotten quote:\n\n```python\nname = \"Анна\n# SyntaxError: unterminated string literal (detected at line 1)\n```\n\nA forgotten colon after `if`, `for`, `while`, `def`:\n\n```python\nx = 5\nif x > 3\n    print(\"Больше\")\n# SyntaxError: expected ':'\n```\n\nAssignment `=` instead of comparison `==` in a condition:\n\n```python\nif x = 5:\n    print(\"Пять\")\n# SyntaxError: invalid syntax. Maybe you meant '==' or ':=' instead of '='?\n```\n\nWrong indentation is a special kind of syntax error, `IndentationError`:\n\n```python\ndef hello():\nprint(\"Привет\")\n# IndentationError: expected an indented block after function definition on line 1\n```\n\n```python\nx = 1\n    print(x)\n# IndentationError: unexpected indent\n```\n\n### How to fix them\nSyntax errors are the most \"friendly\" ones: Python immediately shows the line number and often hints at what is wrong (`expected ':'` — \"a colon was expected\", `was never closed` — \"it was never closed\"). Sometimes the real error is one line **above** the one shown: for example, an unclosed bracket on line 2 is only detected on line 3.\n\n> See a SyntaxError — check the line shown and the line above it: brackets, quotes, colons, indents.\n\n## Runtime errors\n### What they are\nCode can be written perfectly, but something impossible happens while it runs. For example, the program asks for a number, and the user enters a word. Syntax has nothing to do with it — the error occurs only with certain data. Such errors are called **runtime errors**.\n\n```python\nprint(\"Начало\")\na = int(input())    # the user entered: abc\nprint(\"Конец\")\n```\n\nOutput:\n\n```text\nНачало\nTraceback (most recent call last):\n  File \"main.py\", line 2, in <module>\n    a = int(input())\nValueError: invalid literal for int() with base 10: 'abc'\n```\n\nCompare this with a syntax error: here the line «Начало» **managed** to be printed. The program worked normally up to line 2, \"crashed\" there, and everything below was no longer executed. With the input `42` the same program would have run without errors.\n\n### The most common runtime errors\n`ZeroDivisionError` — division by zero (including `//` and `%`):\n\n```python\nprint(10 / 0)\n# ZeroDivisionError: division by zero\nprint(7 % 0)\n# ZeroDivisionError: integer modulo by zero\n```\n\n`ValueError` — a value of a suitable type, but with an unsuitable meaning. Most often it's a string that can't be turned into a number:\n\n```python\nint(\"12abc\")    # ValueError: invalid literal for int() with base 10: '12abc'\nfloat(\"три\")    # ValueError: could not convert string to float: 'три'\nint(\"3.5\")      # ValueError: invalid literal for int() with base 10: '3.5'\n```\n\n`TypeError` — an operation with an unsuitable data type:\n\n```python\nprint(\"Возраст: \" + 25)\n# TypeError: can only concatenate str (not \"int\") to str\nprint(len(5))\n# TypeError: object of type 'int' has no len()\n```\n\n`NameError` — using a name that doesn't exist (a typo, or the variable hasn't been created yet):\n\n```python\ntotal = 10\nprint(totl)\n# NameError: name 'totl' is not defined. Did you mean: 'total'?\n```\n\n`IndexError` — an index outside a list, string or tuple:\n\n```python\nnums = [10, 20, 30]\nprint(nums[3])\n# IndexError: list index out of range\n```\n\n`KeyError` — the dictionary has no such key:\n\n```python\nages = {\"Аня\": 12, \"Боря\": 14}\nprint(ages[\"Вика\"])\n# KeyError: 'Вика'\n```\n\n`AttributeError` — the object has no such method:\n\n```python\nnums = [1, 2, 3]\nnums.add(4)\n# AttributeError: 'list' object has no attribute 'add'. Did you mean: 'append'?\n```\n\n### Errors inside functions\nIf an error happened inside a function, the message shows the whole \"chain of calls\": where the function was called from and in which of its lines the trouble occurred.\n\n```python\ndef average(a, b, count):\n    return (a + b) / count\n\nprint(average(4, 6, 0))\n```\n\n```text\nTraceback (most recent call last):\n  File \"main.py\", line 4, in <module>\n    print(average(4, 6, 0))\n  File \"main.py\", line 2, in average\n    return (a + b) / count\nZeroDivisionError: division by zero\n```\n\nIt's convenient to read such a message **from the bottom up**: the last line is what happened, above it is where exactly (line 2, function `average`), and even higher is where this function was called from (line 4).\n\n### How to avoid runtime errors with checks\nMany runtime errors can be prevented if you **check the data in advance** with a condition. You already know everything you need for this:\n\n```python\ntext = input()\nif text.isdigit():\n    n = int(text)\n    print(n * 2)\nelse:\n    print(\"Ошибка: не число\")\n```\n\n```python\na = int(input())\nb = int(input())\nif b == 0:\n    print(\"Ошибка: деление на ноль\")\nelse:\n    print(a / b)\n```\n\n```python\nprices = {\"хлеб\": 50, \"молоко\": 90}\nitem = input()\nif item in prices:\n    print(prices[item])\nelse:\n    print(\"Ошибка: товар не найден\")\n```\n\n```python\nwords = [\"ноль\", \"один\", \"два\"]\ni = int(input())\nif 0 <= i < len(words):\n    print(words[i])\nelse:\n    print(\"Ошибка: нет такого индекса\")\n```\n\nThis approach has a downside: checks can be complicated. For example, `\"-5\".isdigit()` returns `False`, although `int(\"-5\")` works perfectly well, and `\"3.5\"` doesn't pass `isdigit()`, although it's a normal decimal number. In the next lesson you'll learn another way — \"try and catch the error\" with `try` and `except`. For now, let's practice preventing errors with checks.\n\n## Logic errors\n### The most treacherous ones\nA logic error is when a program **runs without a single error message** but produces a wrong result. Python can't notice it: it executes exactly what is written, and what is written is not what was intended.\n\n```python\na = 4\nb = 6\naverage = a + b / 2\nprint(average)    # 7.0 — but it should be 5.0\n```\n\nThe mistake is in operator precedence: division is performed before addition, so `4 + 3` is computed. Correct: `(a + b) / 2`.\n\n### Typical logic errors\nAn \"off by one\" error in `range()`:\n\n```python\n# We want the sum of the numbers from 1 to 10\ntotal = 0\nfor i in range(1, 10):\n    total += i\nprint(total)    # 45 — but we need 55, the number 10 wasn't included\n```\n\nCorrect: `range(1, 11)` — the right bound in `range()` is not included.\n\nA mixed-up comparison sign:\n\n```python\nage = 18\nif age > 18:\n    print(\"Взрослый\")\nelse:\n    print(\"Ребёнок\")    # this is printed, although at 18 you're already an adult\n```\n\nHere you need `>=`.\n\nA counter reset inside the loop:\n\n```python\ncount = 0\nfor word in [\"кот\", \"дом\", \"кит\"]:\n    count = 0           # mistake: we reset it every time\n    if word.startswith(\"к\"):\n        count += 1\nprint(count)    # 1 — but we need 2\n```\n\nComparing strings instead of numbers:\n\n```python\na = input()    # 9\nb = input()    # 10\nprint(a > b)   # True — strings are compared character by character: \"9\" > \"1\"\n```\n\nYou first need to turn the strings into numbers: `int(a) > int(b)`.\n\n### How to find logic errors\n- **test on simple data** whose answer you know in advance (for example, the average of 4 and 6 is 5);\n- **print intermediate values**: add `print(i, total)` inside the loop and watch how the variables change;\n- check **edge cases**: 0, negative numbers, an empty string, a single element;\n- reread the problem statement and compare it with what each line of code does.\n\n> Python won't find a logic error — tests find it. Always check your program on several different inputs.\n\n## Exceptions\n### What an exception is\nWhen an error occurs at runtime, Python creates a special object — an **exception**. An exception is a message saying \"an exceptional situation has happened, execution can't continue\". We say that the program **threw** (or **raised**) an exception.\n\nIf nobody handled the exception, the program stops and prints a **traceback** — that very red text. Its last line consists of two parts:\n\n```text\nValueError: invalid literal for int() with base 10: 'abc'\n```\n\n- `ValueError` is the **exception type**, it tells you what kind of trouble it is;\n- after the colon comes the **message text** with details (here — which value exactly couldn't be turned into a number).\n\n### Exception types are names\nEach exception type is a name that Python knows, like `int` or `print`. You can, for example, print them:\n\n```python\nprint(ValueError)          # <class 'ValueError'>\nprint(ZeroDivisionError)   # <class 'ZeroDivisionError'>\n```\n\nA cheat sheet of the most common types:\n\n- `SyntaxError` — the rules for writing code are broken (the program doesn't start);\n- `IndentationError` — wrong indentation (a kind of `SyntaxError`);\n- `NameError` — an unknown variable or function name;\n- `TypeError` — an operation with an unsuitable type (`\"a\" + 1`, `len(5)`, a function was given the wrong number of arguments);\n- `ValueError` — a suitable type but an unsuitable value (`int(\"abc\")`);\n- `ZeroDivisionError` — division by zero;\n- `IndexError` — an index outside the sequence;\n- `KeyError` — no such key in the dictionary;\n- `AttributeError` — no such method or attribute.\n\n### Error or exception?\nIn conversation these words are often used as synonyms. To be more precise: an **error** is a problem in the program or the data, and an **exception** is the way Python reports a problem at runtime. A syntax error is detected even before the program starts, while runtime errors turn into exceptions. A logic error doesn't create an exception at all — Python doesn't know about it.\n\n### Exceptions can be caught\nThe main feature of exceptions: they can be **caught** and handled — instead of crashing, the program runs your code, for example prints a clear message «Ошибка: не число» (error: not a number) and keeps working. This is done with the `try` / `except` construct, which we'll study in detail in the next lesson. A small example to see the idea:\n\n```python\ntext = \"abc\"\ntry:\n    n = int(text)\n    print(n)\nexcept ValueError:\n    print(\"Ошибка: не число\")\n# Ошибка: не число\n```\n\nFor now, remember: to handle errors properly you need to know their **types** — it's by the type that we'll decide which message to show the user.\n\n## Summary\n- Errors can be syntax errors (the code doesn't start), runtime errors (the program crashes with certain data) and logic errors (the program runs, but the answer is wrong).\n- An error message is read from the bottom up: the exception type and text, then the line number and the code itself.\n- Common exceptions: `ValueError`, `TypeError`, `ZeroDivisionError`, `IndexError`, `KeyError`, `NameError`.\n- Many runtime errors can be prevented with checks: `isdigit()`, `b == 0`, `key in dict`, `0 <= i < len(lst)`.\n- Logic errors are found by testing on simple and edge-case data and with intermediate `print()` calls.",
  "tasks": [
   {
    "q": "The program divides one integer by another. If the divisor is zero, print an error message instead of crashing with ZeroDivisionError.\n\nInput:\nTwo lines: the first contains an integer a, the second an integer b (from -1000 to 1000).\n\nOutput:\nIf b is 0 — one line «Ошибка: деление на ноль» (error: division by zero).\nOtherwise — two lines: the integer part of the division a // b and the remainder a % b.",
    "method": "Division by zero is a runtime error: if you allow it, the program will crash. So before dividing we check the divisor with the condition b == 0. Both operations // and % also raise ZeroDivisionError, so we perform them only in the else branch."
   },
   {
    "q": "The user enters a string. If it consists only of digits, turn it into a number and print that number multiplied by 2. Otherwise don't call int() (that would cause a ValueError), but print an error message.\n\nInput:\nOne line — arbitrary text without spaces.\n\nOutput:\nOne line: the doubled number or «Ошибка: не число» (error: not a number).",
    "method": "The isdigit() method returns True only if all the characters of the string are digits. In that case int() is sure to work. For strings like \"12abc\" a call to int() would raise a ValueError, so we never get to it. The string \"007\" consists of digits, and int(\"007\") gives 7."
   },
   {
    "q": "The first line contains words separated by spaces. The second contains the number (index) of a word, starting from 0. Print the word with that index. If there is no such index (it is less than 0 or not less than the number of words), print an error message to avoid an IndexError.\n\nInput:\nThe first line — words separated by spaces (from 1 to 20 words).\nThe second line — an integer i (from -100 to 100).\n\nOutput:\nOne line: the word with index i or «Ошибка: нет такого индекса» (error: no such index).",
    "method": "The valid list indexes are from 0 to len(words) - 1. The double comparison 0 <= i < len(words) checks both bounds at once. According to the statement, we treat negative indexes as an error, even though Python understands them."
   },
   {
    "q": "The program has a dictionary of prices: хлеб (bread) — 50, молоко (milk) — 90, сыр (cheese) — 400, яблоки (apples) — 120. The user enters the name of a product. Print its price. If the product is not in the dictionary, print an error message without allowing a KeyError.\n\nInput:\nOne line — the product name in lowercase letters.\n\nOutput:\nOne line: the price of the product (an integer) or «Ошибка: товар не найден» (error: product not found).",
    "method": "Accessing prices[item] with a nonexistent key raises a KeyError. The in operator checks in advance whether the key is in the dictionary, and only then do we take the value."
   },
   {
    "q": "The starter code contains a logic error: the program should print the arithmetic mean of two numbers, but it prints a wrong answer. Fix it.\n\nInput:\nTwo lines — integers a and b (from -1000 to 1000).\n\nOutput:\nOne number — the arithmetic mean of a and b (a decimal number as Python prints it, for example 5.0).",
    "method": "Without brackets the expression a + b / 2 is computed as a + (b / 2), because division is performed before addition. Python doesn't see an error here — it's a logic error. The brackets (a + b) / 2 set the required order."
   },
   {
    "q": "The starter code contains a logic error: the program should print the sum of all integers from 1 to n inclusive, but the number n doesn't get into the sum. Fix the program.\n\nInput:\nOne line — an integer n (from 1 to 10000).\n\nOutput:\nOne number — the sum 1 + 2 + ... + n.",
    "method": "The right bound of range() is not included, so range(1, n) goes through the numbers only up to n - 1. This is the classic \"off by one\" error. You need range(1, n + 1). Testing the simple case n = 1 immediately reveals the error: the sum should be 1, not 0."
   },
   {
    "q": "Determine the kind of error by the exception name. SyntaxError and IndentationError are syntax errors. ValueError, TypeError, ZeroDivisionError, NameError, IndexError, KeyError and AttributeError are runtime errors. Treat any other name as unknown.\n\nInput:\nOne line — the name of an exception, for example ValueError.\n\nOutput:\nOne line: «синтаксическая» (syntax), «выполнения» (runtime) or «неизвестно» (unknown).",
    "method": "It's convenient to put the names into two lists and check membership with the in operator. Syntax errors are found before the program starts, the others in the list occur while it is running. Logic errors don't create exceptions at all."
   },
   {
    "q": "The program asks for an age. If something other than digits only was entered (letters, a minus sign, an empty line), print «Ошибка: возраст должен быть числом» (error: age must be a number). If the number is greater than 150, print «Ошибка: слишком большой возраст» (error: age too large). Otherwise print «Возраст: N» (age: N), where N is the number entered without leading zeros.\n\nInput:\nOne line — arbitrary text.\n\nOutput:\nOne line — one of the three messages.",
    "method": "First we check that the string can be turned into a number at all: otherwise int() will raise a ValueError. Only after that do we convert it to int and check the meaningful limit. The order of the checks matters: only a number can be compared with 150."
   },
   {
    "q": "A simple calculator. You are given two integers and an operation sign: +, -, * or /. Print the result. For division by zero print «Ошибка: деление на ноль» (error: division by zero), and for an unknown sign — «Ошибка: неизвестная операция» (error: unknown operation). Print the result of division as a decimal number, as Python prints it (for example, 2.5).\n\nInput:\nThree lines: an integer a, the operation sign, an integer b (numbers from -1000 to 1000).\n\nOutput:\nOne line — the result or an error message.",
    "method": "We choose each operation with if/elif. The b == 0 check is needed only for division: you can add zero and multiply by zero. The else branch catches all unknown signs so that the program doesn't print a wrong result."
   },
   {
    "q": "Write a function is_int(s) that returns True if the string s is an integer: only digits, or a minus sign followed by at least one digit and then only digits. Then read a line of words, add up all the words that are integers, and count how many words were skipped.\n\nInput:\nOne line — words separated by spaces (from 1 to 50 words).\n\nOutput:\nTwo lines: the sum of all the integers and «Пропущено: k» (skipped: k), where k is the number of words that are not numbers.",
    "method": "isdigit() doesn't understand the minus sign, so the function first cuts off the leading minus with the slice s[1:] and checks the rest for digits. The string \"-\" becomes empty after the minus is cut off, and \"\".isdigit() gives False — so it's not a number. The string \"1.5\" contains a dot and is skipped too. Thanks to the check, int() is called only for valid strings and doesn't raise a ValueError."
   }
  ],
  "quiz": [
   {
    "q": "Which error occurs if code is not written according to the rules of the language (for example, a bracket is forgotten)?",
    "o": [
     "ValueError",
     "ZeroDivisionError",
     "SyntaxError",
     "KeyError"
    ],
    "e": "Breaking the rules for writing code is a syntax error, SyntaxError. The program doesn't start at all."
   },
   {
    "q": "What will the program print?\n\nprint(\"A\")\nprint(\"B\"\nprint(\"C\")",
    "o": [
     "Nothing: a SyntaxError right away",
     "A",
     "A and B",
     "A, then a SyntaxError"
    ],
    "e": "With a syntax error Python doesn't execute a single line: the whole file is checked first."
   },
   {
    "q": "What will the program print if the input is abc?\n\nprint(\"Start\")\nn = int(input())\nprint(\"Finish\")",
    "o": [
     "Nothing, an error right away",
     "Start and Finish",
     "Start, then a SyntaxError",
     "Start, then a ValueError"
    ],
    "e": "A runtime error occurs only on the line with int(). Everything before it has already been executed."
   },
   {
    "q": "Which exception does the expression \"Price: \" + 100 raise?",
    "o": [
     "ValueError",
     "TypeError",
     "NameError",
     "IndexError"
    ],
    "e": "A string can't be added to a number — this is an operation with unsuitable types, TypeError."
   },
   {
    "q": "Which exception does this code raise?\n\nnums = [1, 2, 3]\nprint(nums[3])",
    "o": [
     "KeyError",
     "ValueError",
     "IndexError",
     "None, it prints 3"
    ],
    "e": "The indexes of a three-element list are 0, 1, 2. Index 3 is out of range — IndexError."
   },
   {
    "q": "What error is in this code?\n\nd = {\"a\": 1}\nprint(d[\"b\"])",
    "o": [
     "IndexError",
     "NameError",
     "SyntaxError",
     "KeyError"
    ],
    "e": "The dictionary has no key \"b\", so a KeyError occurs."
   },
   {
    "q": "Which of these is a logic error?",
    "o": [
     "The program computes the average as a + b / 2 and prints a wrong answer",
     "A forgotten closing quote",
     "The typo prnt instead of print",
     "Division by zero"
    ],
    "e": "A logic error produces no messages: the program runs, but the result is wrong."
   },
   {
    "q": "What does the last line of the traceback ValueError: invalid literal for int() with base 10: 'x' mean?",
    "o": [
     "The number of the line with the error",
     "The exception type and a text with details",
     "A list of all variables",
     "A tip on how to fix it"
    ],
    "e": "The last line is the most important one: on the left is the exception type, after the colon are the details."
   },
   {
    "q": "Which check protects against ZeroDivisionError in the expression a / b?",
    "o": [
     "if a == 0:",
     "if b.isdigit():",
     "if a in b:",
     "if b != 0:"
    ],
    "e": "The error occurs only when the divisor is zero, so we divide only when b != 0."
   },
   {
    "q": "Why is \"-5\".isdigit() not suitable for checking whether int() can be done?",
    "o": [
     "isdigit() returns False because of the minus, although int(\"-5\") works",
     "isdigit() raises an error",
     "int(\"-5\") raises an error too",
     "isdigit() returns True for any string"
    ],
    "e": "A minus is not a digit, so isdigit() gives False, although the string is a valid integer."
   }
  ]
 },
 "pyj-14-2": {
  "body": "## Why catch exceptions\nIn the previous lesson you learned that when a runtime error occurs, Python **raises an exception**, and if nobody handles it, the program stops with a traceback. You also learned to prevent errors with checks: `isdigit()`, `b == 0`, `key in dict`. But checks aren't always convenient:\n\n- `\"-7\".isdigit()` returns `False`, although `int(\"-7\")` works;\n- `\"2.5\".isdigit()` is `False` too, although `float(\"2.5\")` is a normal number;\n- for complex data you would have to write a lot of conditions and could easily forget something.\n\nThere is another approach: **just try** to perform the action, and if an exception happens — **catch** it and run fallback code. Programmers call this \"it's easier to ask for forgiveness than permission\". For this Python has the `try` / `except` construct.\n\n## The `try` construct\n### The \"try\" block\nThe word `try` means exactly that — \"to attempt\". After `try:`, with an indent, you write the code in which an error **may** occur. Python executes it as usual, line by line. If everything went well, the code after the `try` block continues to run. If an exception occurred on some line, the remaining lines of the `try` block are **skipped**, and Python looks for a suitable `except` handler.\n\n```python\ntry:\n    n = int(input())\n    print(\"Вы ввели\", n)\nexcept ValueError:\n    print(\"Ошибка: не число\")\nprint(\"Программа завершена\")\n```\n\nInput `42`:\n\n```text\nВы ввели 42\nПрограмма завершена\n```\n\nInput `abc`:\n\n```text\nОшибка: не число\nПрограмма завершена\n```\n\nIn the second case the line `int(input())` raised a `ValueError`, so `print(\"Вы ввели\", n)` was **not executed** — Python jumped straight to the `except` block. After handling, the program didn't crash, but calmly continued working and printed «Программа завершена» (program finished).\n\n### Writing rules\n- a colon is required after `try` and after `except`;\n- the code inside the blocks is written with an indent (4 spaces), just like in `if` or `for`;\n- `try` can't stand alone: it must be followed by at least one `except` (or `finally`, which is covered in the next lesson).\n\n```python\ntry:\n    n = int(\"5\")\nprint(n)\n# SyntaxError: expected 'except' or 'finally' block\n```\n\n### What to put in `try`\nPut in `try` **only the code that can raise the expected exception**, plus whatever should run only on success. There's no need to wrap the whole program: that makes it harder to understand where exactly the error happened, and you can accidentally \"hide\" a real bug.\n\n```python\n# Bad: all the code is in try\ntry:\n    name = input()\n    age = int(input())\n    print(f\"{name}, через год вам будет {age + 1}\")\nexcept ValueError:\n    print(\"Ошибка: возраст — не число\")\n\n# Better: only the dangerous spot is in try\nname = input()\ntry:\n    age = int(input())\n    print(f\"{name}, через год вам будет {age + 1}\")\nexcept ValueError:\n    print(\"Ошибка: возраст — не число\")\n```\n\n## The `except` construct\n### The \"if an exception happened\" block\n`except` means \"except, excluding\". After the word `except` you specify the **type of exception** to catch, and in the indented block — what to do in that case.\n\n```python\na = int(input())\nb = int(input())\ntry:\n    print(a / b)\nexcept ZeroDivisionError:\n    print(\"Ошибка: деление на ноль\")\n```\n\nWith the input `10` and `4` the program prints `2.5`, with the input `10` and `0` — «Ошибка: деление на ноль» (error: division by zero).\n\nThe `except` block runs **only** if an exception of the specified type occurred in `try`. If there was no error, `except` is skipped completely.\n\n### An exception of another type is not caught\nA handler catches only what is specified in it. If the user enters `abc` in the program above, a `ValueError` will happen on the line `int(input())` — outside `try`, and the program will crash. And if `int()` were inside `try`, but the handler caught only `ZeroDivisionError`, the program would still crash:\n\n```python\ntry:\n    n = int(\"abc\")\nexcept ZeroDivisionError:\n    print(\"Деление на ноль\")\n# ValueError: invalid literal for int() with base 10: 'abc'\n```\n\n### Getting the message: `as`\nSometimes it's useful to know the text of the error message. To do this, write `as` and a variable name after the type — the exception object goes into it, and `str()` or `print()` will show its text:\n\n```python\ntry:\n    n = int(\"12abc\")\nexcept ValueError as e:\n    print(\"Не получилось:\", e)\n# Не получилось: invalid literal for int() with base 10: '12abc'\n```\n\nPython's messages are written in English and are meant for the programmer, so the user is usually shown your own clear message, and `e` is used for debugging.\n\n### `except` without a type is a bad idea\nYou can write just `except:` without a type — then **any** exception will be caught. A close variant is `except Exception:`, where `Exception` means \"almost any exception\".\n\n```python\ntry:\n    n = int(input())\n    print(10 / n)\nexcept:\n    print(\"Что-то пошло не так\")\n```\n\nIt looks convenient, but you shouldn't do this: you don't know what exactly happened — invalid input, division by zero or a typo in a variable name (a `NameError` will be \"swallowed\" too!). The program silently hides real bugs. Always try to specify a **specific type** of exception.\n\n## Several `except` blocks\n### Different errors — different messages\nSeveral different exceptions can occur in one `try`. You can write a separate `except` block for each — they follow one another:\n\n```python\ntry:\n    a = int(input())\n    b = int(input())\n    print(a // b)\nexcept ValueError:\n    print(\"Ошибка: не число\")\nexcept ZeroDivisionError:\n    print(\"Ошибка: деление на ноль\")\n```\n\n- input `17` and `5` → `3`;\n- input `17` and `abc` → «Ошибка: не число» (error: not a number);\n- input `17` and `0` → «Ошибка: деление на ноль» (error: division by zero).\n\n### How Python chooses a handler\nWhen an exception occurs in `try`, Python checks the `except` blocks **in order from top to bottom** and runs **the first suitable one**. The remaining blocks are skipped. At most one handler runs — after all, the `try` block is interrupted at the very first error, so a second error can't happen in it.\n\nThat's why the order matters: if you put a general `except Exception` first, the specific handlers will never be reached:\n\n```python\ntry:\n    print(10 / 0)\nexcept Exception:\n    print(\"Какая-то ошибка\")        # this one runs\nexcept ZeroDivisionError:\n    print(\"Деление на ноль\")        # Python never gets here\n```\n\n> Write specific exceptions first, and general ones (if you need them at all) at the very end.\n\n### One action for several types\nIf you need the same action for different exceptions, you can list them **in brackets, separated by commas** (this is a tuple of types):\n\n```python\ntry:\n    a = int(input())\n    b = int(input())\n    print(a // b)\nexcept (ValueError, ZeroDivisionError):\n    print(\"Ошибка: некорректные данные\")\n```\n\n## Handling specific exceptions\n### An invalid number: `ValueError`\nThe most common case is that the user entered something that isn't a number:\n\n```python\ntext = input()\ntry:\n    price = float(text)\n    print(price * 2)\nexcept ValueError:\n    print(\"Ошибка: не число\")\n```\n\nNow `-3`, `2.5` and `1e3` are handled correctly, while `abc` and an empty line give a clear message.\n\n### An invalid index: `IndexError`\n```python\ndays = [\"пн\", \"вт\", \"ср\", \"чт\", \"пт\", \"сб\", \"вс\"]\ntry:\n    i = int(input())\n    print(days[i])\nexcept ValueError:\n    print(\"Ошибка: не число\")\nexcept IndexError:\n    print(\"Ошибка: нет такого дня\")\n```\n\nNote: negative indexes from `-7` to `-1` are also valid and don't cause an `IndexError` — that's how indexes work in Python.\n\n### No such key: `KeyError`\n```python\ncapitals = {\"Россия\": \"Москва\", \"Франция\": \"Париж\"}\ncountry = input()\ntry:\n    print(capitals[country])\nexcept KeyError:\n    print(\"Ошибка: страна не найдена\")\n```\n\n### An unsuitable type: `TypeError`\n```python\nitems = [5, \"7\", 3.5, None]\nfor x in items:\n    try:\n        print(x * 2 + 1)\n    except TypeError:\n        print(\"Нельзя посчитать для\", x)\n# 11\n# Нельзя посчитать для 7\n# 8.0\n# Нельзя посчитать для None\n```\n\nHere `try` is **inside the loop**: an error in one element doesn't stop the processing of the others. This is a very common technique.\n\n### Asking again until the value is correct\nCombining an infinite loop, `try` and `break` lets you ask for input until it becomes correct:\n\n```python\nwhile True:\n    try:\n        n = int(input())\n        break\n    except ValueError:\n        print(\"Это не число, попробуйте ещё раз\")\nprint(\"Принято:\", n)\n```\n\nIf `int()` raises an exception, `break` isn't executed and the loop goes around again. As soon as the input is a number, `break` ends the loop.\n\n### Exceptions and functions\nAn exception that occurred inside a function \"rises\" outward — to the place where the function was called. That's why you can put `try` around the call:\n\n```python\ndef average(numbers):\n    total = 0\n    for x in numbers:\n        total += x\n    return total / len(numbers)\n\ntry:\n    print(average([]))\nexcept ZeroDivisionError:\n    print(\"Ошибка: список пуст\")\n# Ошибка: список пуст\n```\n\nOr you can handle the error inside the function itself and return a special value, for example `None`:\n\n```python\ndef to_int(text):\n    try:\n        return int(text)\n    except ValueError:\n        return None\n\nprint(to_int(\"15\"))     # 15\nprint(to_int(\"15кг\"))   # None\n```\n\n### Common mistakes\n- `try` without `except` is a `SyntaxError`;\n- the wrong type is specified: we catch `ValueError`, but a `ZeroDivisionError` happens — the program still crashes;\n- the dangerous line is **before** `try` rather than inside it — nobody catches the exception;\n- a general `except Exception` is above the specific ones — the specific ones will never fire;\n- a bare `except:` hides typos and real bugs;\n- after an error in `try`, a variable that hadn't been created yet doesn't exist: you can't use it after the block.\n\n## Summary\n- `try:` is a block in which an error may occur; on an exception, the rest of the block is skipped.\n- `except Type:` is a handler that runs only if an exception of that type occurred.\n- There can be several `except` blocks; Python chooses the first suitable one from top to bottom.\n- Several types with one action: `except (ValueError, ZeroDivisionError):`.\n- `except Type as e:` gives access to the error text.\n- Catch specific exceptions and keep only the dangerous code in `try`.",
  "tasks": [
   {
    "q": "Read a line and try to turn it into an integer using try/except. If it works, print the number multiplied by 3. If a ValueError exception occurs, print «Ошибка: не число» (error: not a number).\n\nInput:\nOne line — arbitrary text.\n\nOutput:\nOne line: the tripled number or «Ошибка: не число».",
    "method": "We put the int() call in the try block. If the string can't be turned into a number, Python raises a ValueError, the remaining line of the try block (print) is skipped, and except runs. Unlike isdigit(), this approach handles negative numbers correctly."
   },
   {
    "q": "Read a decimal number — the price of a product — and print the price with a 10% discount (the price multiplied by 0.9 and rounded to 2 digits with the round() function). If the input is not a number, print «Ошибка: не число» (error: not a number).\n\nInput:\nOne line — a decimal or integer number (possibly with a dot) or arbitrary text.\n\nOutput:\nOne line: round(price * 0.9, 2) or «Ошибка: не число».",
    "method": "float() understands both integer and decimal notation. The string \"сто\" (a hundred) causes a ValueError, which is caught. round(..., 2) leaves no more than two digits after the dot."
   },
   {
    "q": "You are given two integers a and b. Print the result of a / b. Handle two errors in separate except blocks: if at least one line is not an integer, print «Ошибка: не число» (error: not a number); if b is 0, print «Ошибка: деление на ноль» (error: division by zero).\n\nInput:\nTwo lines — text in which the integers a and b are expected.\n\nOutput:\nOne line: the result of the division (a decimal number as Python prints it) or an error message.",
    "method": "All the dangerous lines are in one try. Python checks the except blocks in order and runs the one whose type matches the exception that occurred. At most one handler runs."
   },
   {
    "q": "The first line contains words separated by spaces, the second an index. Print the word with that index (as in Python: negative indexes are also allowed, -1 is the last word). If the index is not an integer, print «Ошибка: не число» (error: not a number); if there is no word with that index — «Ошибка: нет такого индекса» (error: no such index).\n\nInput:\nThe first line — words separated by spaces (from 1 to 20 words).\nThe second line — text in which an integer is expected.\n\nOutput:\nOne line: the word or an error message.",
    "method": "Accessing words[i] outside the list raises an IndexError, and int() of an invalid string raises a ValueError. We handle each exception with its own block. Python understands negative indexes by itself, so there's no need to check them separately."
   },
   {
    "q": "The program has a phone book dictionary: Аня — 111-22-33, Борис — 222-33-44, Вера — 333-44-55. The user enters a name. Print the number, using the access book[name] inside try. If the name isn't there, catch the KeyError and print «Ошибка: нет такого имени» (error: no such name).\n\nInput:\nOne line — a name.\n\nOutput:\nOne line: the phone number or «Ошибка: нет такого имени».",
    "method": "Accessing a nonexistent dictionary key raises a KeyError. Instead of checking name in book beforehand, we simply try to take the value and catch the error."
   },
   {
    "q": "A line contains values separated by spaces. Add up all the values that are integers (including negative ones), and skip the rest. Use try/except ValueError inside the loop.\n\nInput:\nOne line — values separated by spaces (from 1 to 50 values).\n\nOutput:\nTwo lines: the sum of the integers and «Ошибок: k» (errors: k), where k is the number of skipped values.",
    "method": "try is inside the loop, so an error in one value doesn't stop the processing of the others. If int() raised a ValueError, the addition isn't performed, and the error counter increases. The string \"2.5\" is not an integer for int() either."
   },
   {
    "q": "The program asks for an integer until the user enters it correctly. For each invalid line print «Неверный ввод: X» (invalid input: X), where X is that line. When an integer is entered, print «Принято: N» (accepted: N) and finish. Use an infinite loop, try/except and break.\n\nInput:\nSeveral lines. It is guaranteed that at least one line is an integer.\n\nOutput:\nFor each invalid line before the first number — «Неверный ввод: X», then «Принято: N».",
    "method": "We save the line in the variable text before try so that we can show it in the message. If int() raises a ValueError, break isn't executed and the loop continues. As soon as the conversion succeeds, break exits the loop, and the program no longer reads the lines after the number."
   },
   {
    "q": "Write a function safe_div(a, b) that returns a // b, and on division by zero catches ZeroDivisionError and returns None. Then read n pairs of numbers and for each pair print the result of the function or «на ноль делить нельзя» (you can't divide by zero) if the function returned None.\n\nInput:\nThe first line — an integer n (from 1 to 10).\nThen n lines — two integers each, separated by a space.\n\nOutput:\nn lines — the result of integer division or «на ноль делить нельзя».",
    "method": "The function handles the error itself and returns the special value None. Outside it's enough to check result is None. This way the error doesn't \"fly out\" of the function, and the main program decides what to show the user."
   },
   {
    "q": "A warehouse. There is a dictionary of stock: ручка (pen) — 10, тетрадь (notebook) — 5, ластик (eraser) — 3. You are given n commands of the form \"product quantity\". For each command take the specified quantity from the warehouse and print the new stock as «товар: остаток» (product: remaining). Handle the errors: no such product (KeyError) — «Нет товара: товар» (no product: product); the quantity is not an integer (ValueError) — «Неверное количество» (invalid quantity); there is less of the product than requested — «Недостаточно: товар» (not enough: product) (the stock doesn't change).\n\nInput:\nThe first line — an integer n (from 1 to 10).\nThen n lines — a product name and a quantity separated by a space.\n\nOutput:\nn lines — one for each command.",
    "method": "Accessing stock[name] raises a KeyError for an unknown product, int(amount) raises a ValueError for an invalid quantity. A shortage of the product is not a Python exception but our own rule, so we check it with an ordinary if. The order in try matters: we look up the product first, so for an unknown product with an invalid quantity the KeyError fires."
   },
   {
    "q": "A command calculator. Each command is a line of the form \"operation a b\", where the operation is add, sub, mul or div, and a and b are integers. Store the operations in a dictionary of lambda functions (div is integer division //). Print the result of each command. Errors: unknown operation (KeyError) — «Неизвестная операция» (unknown operation); missing parts of the command (IndexError) — «Мало данных» (not enough data); a or b not integers (ValueError) — «Не число» (not a number); division by zero (ZeroDivisionError) — «Деление на ноль» (division by zero).\n\nInput:\nSeveral lines (from 1 to 10), the last one is the word end. Each line before end is a command (words separated by spaces).\n\nOutput:\nOne line for each command before end.",
    "method": "We split the line with split() and perform the dangerous actions one by one: looking up the operation in the dictionary (KeyError), accessing the parts parts[1] and parts[2] (IndexError if there are too few parts), converting to int (ValueError) and the calculation itself (ZeroDivisionError for div). Each exception is handled by its own except block, and the loop moves on to the next command."
   }
  ],
  "quiz": [
   {
    "q": "What runs if no exception occurred in the try block?",
    "o": [
     "Only the except block",
     "The whole try block, and except is skipped",
     "Both try and except",
     "The program stops"
    ],
    "e": "except runs only on an exception of the right type. Without an error it is skipped."
   },
   {
    "q": "What will the program print?\n\ntry:\n    n = int(\"x\")\n    print(\"A\")\nexcept ValueError:\n    print(\"B\")\nprint(\"C\")",
    "o": [
     "A C",
     "B",
     "B C",
     "A B C"
    ],
    "e": "int(\"x\") raises a ValueError, so print(\"A\") is skipped; except runs, then the code after the block."
   },
   {
    "q": "What will happen?\n\ntry:\n    print(10 / 0)\nexcept ValueError:\n    print(\"Error\")",
    "o": [
     "\"Error\" is printed",
     "0 is printed",
     "None is printed",
     "The program crashes with ZeroDivisionError"
    ],
    "e": "The handler catches only ValueError, but a ZeroDivisionError happened — nobody caught it."
   },
   {
    "q": "How do you catch ValueError and ZeroDivisionError with one block?",
    "o": [
     "except (ValueError, ZeroDivisionError):",
     "except ValueError, ZeroDivisionError:",
     "except ValueError and ZeroDivisionError:",
     "except [ValueError | ZeroDivisionError]:"
    ],
    "e": "Several types are listed in parentheses, separated by commas."
   },
   {
    "q": "If several except blocks match, which one runs?",
    "o": [
     "All matching ones",
     "The first matching one from the top",
     "The last matching one",
     "A random one"
    ],
    "e": "Python checks the handlers from top to bottom and runs the first matching one."
   },
   {
    "q": "Why shouldn't you write a bare except: without a type?",
    "o": [
     "It's a syntax error",
     "It works more slowly",
     "It doesn't catch ValueError",
     "It catches absolutely everything and hides real bugs, such as typos"
    ],
    "e": "A bare except catches any exception, including a NameError caused by a typo, and hides errors."
   },
   {
    "q": "What will the code print?\n\ntry:\n    print([1, 2][5])\nexcept KeyError:\n    print(\"K\")\nexcept IndexError:\n    print(\"I\")",
    "o": [
     "I",
     "K",
     "K and I",
     "The program crashes"
    ],
    "e": "Index 5 is outside the list — IndexError, which is caught by the second handler."
   },
   {
    "q": "What goes into the variable e in except ValueError as e?",
    "o": [
     "The number of the line with the error",
     "The string that was entered",
     "The exception object, whose text can be printed",
     "Always None"
    ],
    "e": "After as, the variable receives the exception object; print(e) shows the message text."
   },
   {
    "q": "What will the program print?\n\ndef to_int(s):\n    try:\n        return int(s)\n    except ValueError:\n        return None\n\nprint(to_int(\"7\"), to_int(\"seven\"))",
    "o": [
     "7 None",
     "7 seven",
     "None None",
     "A ValueError"
    ],
    "e": "For \"7\" the function returns 7, for \"seven\" it catches the ValueError and returns None."
   },
   {
    "q": "Which code is a syntax error?",
    "o": [
     "try:\n    x = 1\nexcept ValueError:\n    pass",
     "try:\n    x = int(\"1\")\nexcept (ValueError, TypeError):\n    pass",
     "try:\n    x = 1\nexcept Exception:\n    pass",
     "try:\n    x = 1\nprint(x)"
    ],
    "e": "try must be followed by except (or finally). A lone try is a SyntaxError."
   }
  ]
 }
});
