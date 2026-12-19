addTranslations("en", {
 "pyj-7-1": {
  "body": "## A Program That Makes Decisions\nUntil now all our programs worked the same way with any data: lines were executed one after another, from top to bottom, and each line was executed exactly once. A program could calculate a sum, convert a string to uppercase, check `\"кот\" in \"который\"` and print `True` or `False`. But it could not **do something different** depending on the result of a check.\n\nYet almost every real program has to choose:\n\n- if the password is correct, let the user in, otherwise show an error;\n- if the purchase total is more than 1000, give a discount;\n- if the number is even, write \"even\", otherwise \"odd\";\n- if the user entered the command \"start\", begin the game; if \"exit\", finish.\n\nFor this Python has the **conditional statement** `if` and its additional parts `else` and `elif`. In the previous block you learned to obtain the values `True` and `False` with comparisons (`==`, `!=`, `<`, `>`, `<=`, `>=`), logical operators (`and`, `or`, `not`), and the `in` and `is` operators. Now these values will start to **control** the program: they will determine which lines are executed and which are skipped.\n\n## The if Statement\n### How if is written\nThe word `if` means exactly what it does in English. The general form:\n\n```text\nif condition:\n    action 1\n    action 2\n```\n\nLet's go through each part:\n\n- the keyword `if`;\n- the **condition** — any expression, most often a comparison, for example `age >= 18`;\n- a **colon** `:` at the end of the line — required;\n- on the following lines, the **body** of the condition (also called a **block**): commands that are executed only if the condition is true. Each line of the body is shifted to the right by **4 spaces**.\n\nExample:\n\n```python\ntemperature = 30\nif temperature > 25:\n    print(\"Жарко\")              # \"Hot\"\n    print(\"Возьмите воду\")      # \"Take some water\"\nprint(\"Конец программы\")        # \"End of program\"\n# Жарко\n# Возьмите воду\n# Конец программы\n```\n\nPython evaluates the condition `temperature > 25`. It gives `True`, so both lines of the body are executed. The last line `print(\"Конец программы\")` is written without indentation — it no longer belongs to the `if` and is always executed.\n\nNow let's change the temperature:\n\n```python\ntemperature = 10\nif temperature > 25:\n    print(\"Жарко\")\n    print(\"Возьмите воду\")\nprint(\"Конец программы\")\n# Конец программы\n```\n\nThe condition gave `False`, and the whole body was **skipped**. The program went straight to the first line after the block.\n\n### Indentation is part of the language\nIn many languages a block of code is surrounded by curly braces `{ }`. Python has no braces: **the boundaries of a block are determined by indentation**. All lines shifted by the same amount after the line with the colon are the body. The first line that returns to the previous level is already the next command of the program.\n\nThe rules are simple:\n\n- a line with a colon must be followed by at least one indented line;\n- all lines of one block have the **same** indentation;\n- it is customary to use **4 spaces** (code editors usually insert them when you press Tab).\n\nIf you forget the indentation, Python won't run the program:\n\n```python\nx = 5\nif x > 0:\nprint(\"положительное\")\n# IndentationError: expected an indented block after 'if' statement on line 2\n```\n\nIf the indentation within one block differs, there will also be an error:\n\n```python\nx = 5\nif x > 0:\n    print(\"положительное\")\n      print(\"больше нуля\")\n# IndentationError: unexpected indent\n```\n\nNotice how important it is where the block ends. Compare two programs:\n\n```python\nx = -3\nif x > 0:\n    print(\"положительное\")       # \"positive\"\n    print(\"проверка окончена\")   # \"check finished\"\n# (nothing is printed)\n```\n\n```python\nx = -3\nif x > 0:\n    print(\"положительное\")\nprint(\"проверка окончена\")\n# проверка окончена\n```\n\nThe only difference is the indentation of the last line, but the behaviour differs: in the first case the line is part of the body, in the second it is not.\n\n### A condition is any expression\nAfter `if` you can put anything you learned in block 6:\n\n```python\nage = 20\nif age >= 18:\n    print(\"Совершеннолетний\")        # Совершеннолетний  (Adult)\n\nword = \"Python\"\nif word.startswith(\"Py\"):\n    print(\"Начинается на Py\")        # Начинается на Py  (Starts with Py)\n\ntext = \"Мама мыла раму\"\nif \"мыла\" in text:\n    print(\"Нашли слово\")             # Нашли слово  (Found the word)\n\ncode = \"12345\"\nif code.isdigit():\n    print(\"Только цифры\")            # Только цифры  (Digits only)\n```\n\nPython does not require exactly `True` or `False` after `if`. It checks the **truthiness** of the value — just like the `bool()` function. You remember: the empty string `\"\"`, the numbers `0` and `0.0`, and the value `None` are falsy, while non-empty strings and non-zero numbers are truthy. So you can write:\n\n```python\nname = \"Анна\"\nif name:\n    print(\"Привет,\", name)           # Привет, Анна\n\ncount = 0\nif count:\n    print(\"Есть элементы\")           # (not printed: 0 is falsy)\n```\n\nThe line `if name:` reads as \"if the name is not empty\". This is shorter than `if name != \"\":` or `if len(name) > 0:`, and experienced programmers often write it this way.\n\n### The value of a condition can be stored\nA condition is an ordinary expression of type `bool`; you can put it in a variable with a clear name beforehand:\n\n```python\nage = 15\nis_adult = age >= 18\nprint(is_adult)          # False\nif is_adult:\n    print(\"Можно\")\nprint(\"Готово\")          # Готово  (Done)\n```\n\nSuch a variable makes the code resemble plain speech: \"if adult — allowed\".\n\n### The pass statement\nSometimes the body of a condition hasn't been written yet, but it can't be left empty — Python requires at least one line. For this there is the `pass` command — \"do nothing\":\n\n```python\nx = 10\nif x > 5:\n    pass        # code will go here later\nprint(\"Работаем дальше\")   # Работаем дальше  (Carrying on)\n```\n\n`pass` is a placeholder. It prints nothing and changes nothing; it simply takes the place of the body.\n\n## The else Clause\n### Two paths\nOften you need to do one thing if the condition is true and **something else** if it is false. For this an `else` branch is added to the `if`:\n\n```text\nif condition:\n    actions if the condition is true\nelse:\n    actions if the condition is false\n```\n\n```python\nage = 16\nif age >= 18:\n    print(\"Доступ разрешён\")    # \"Access granted\"\nelse:\n    print(\"Доступ запрещён\")    # \"Access denied\"\n# Доступ запрещён\n```\n\nRules for writing `else`:\n\n- `else` is written **at the same indentation level** as `if` (it is not shifted to the right);\n- `else` has **no condition** — just a colon;\n- after `else:` comes its own indented body.\n\nOf the two branches, **exactly one** is always executed: either the body of `if` or the body of `else`. It cannot happen that both or neither are executed. The `if` and `else` parts together are called **branching**, and each part is a **branch**.\n\n### A classic example: even or odd\nA number is even if the remainder of dividing it by 2 is zero:\n\n```python\nn = int(input())\nif n % 2 == 0:\n    print(\"чётное\")      # \"even\"\nelse:\n    print(\"нечётное\")    # \"odd\"\n# input 8  -> чётное\n# input 7  -> нечётное\n# input -4 -> чётное\n```\n\n### A branch can contain several lines and any commands\n```python\nprice = 1500\nif price > 1000:\n    discount = price * 0.1\n    print(\"Скидка:\", discount)      # \"Discount:\"\n    price = price - discount\nelse:\n    print(\"Скидки нет\")             # \"No discount\"\nprint(\"К оплате:\", price)           # \"To pay:\"\n# Скидка: 150.0\n# К оплате: 1350.0\n```\n\nYou can create and change variables inside branches. The line `print(\"К оплате:\", price)` comes after the whole branching and is executed in any case.\n\n### One variable — different values\nA common technique is to assign different values to a variable in different branches and print it once after the branching:\n\n```python\na = 7\nb = 12\nif a > b:\n    bigger = a\nelse:\n    bigger = b\nprint(f\"Большее число: {bigger}\")   # Большее число: 12  (The larger number: 12)\n```\n\nThis way the output isn't duplicated in each branch, and the text format is set in one place.\n\n### A common mistake: input() gives a string\nThe `input()` function always returns a string. If you compare it with a number, the equality will never hold:\n\n```python\nanswer = input()       # the user entered 5\nif answer == 5:        # \"5\" == 5 -> False\n    print(\"Угадали\")       # \"Correct guess\"\nelse:\n    print(\"Не угадали\")    # \"Wrong guess\"\n# Не угадали\n```\n\nYou need to either convert the string to a number (`int(input())`) or compare with a string (`answer == \"5\"`). And the comparison `\"5\" > 3` will even raise a `TypeError`: strings and numbers cannot be compared with greater/less.\n\n## The elif Clause\n### When there are more than two options\n`if/else` chooses between two options. But what if there are three or more? For example, a number can be positive, negative or zero. For this there is `elif` — short for \"else if\":\n\n```python\nn = 0\nif n > 0:\n    print(\"положительное\")   # \"positive\"\nelif n < 0:\n    print(\"отрицательное\")   # \"negative\"\nelse:\n    print(\"ноль\")            # \"zero\"\n# ноль\n```\n\nHow it works:\n\n- first the `if` condition is checked; if it is true, its body is executed, and **the rest of the chain is skipped**;\n- if it is false, the first `elif` is checked; if it is true, its body is executed and the rest is skipped;\n- and so on down the chain;\n- if none of the conditions turned out to be true, `else` is executed (if there is one).\n\nThe main rule: in an `if/elif/else` chain **no more than one branch** is executed — the first one whose condition is true.\n\nWriting rules:\n\n- `elif` is written at the same level as `if`, and it **has a condition** and a colon;\n- there can be any number of `elif` branches;\n- `else` is optional, but if present, there is only one and only at the very end;\n- `elif` and `else` cannot exist without an `if` at the start of the chain.\n\n### The order of branches matters\nLet's convert points into a grade:\n\n```python\nscore = 85\nif score >= 90:\n    print(\"отлично\")              # \"excellent\"\nelif score >= 75:\n    print(\"хорошо\")               # \"good\"\nelif score >= 60:\n    print(\"удовлетворительно\")    # \"satisfactory\"\nelse:\n    print(\"неудовлетворительно\")  # \"unsatisfactory\"\n# хорошо\n```\n\nWith `score = 85` the condition `score >= 60` is also true, but it is never reached: the `score >= 75` branch has already fired. That is exactly why there is no need to write `score >= 75 and score < 90` in the second branch — if we got to it, the condition `score >= 90` has already turned out to be false.\n\nIf you swap the branches, the program becomes wrong:\n\n```python\nscore = 95\nif score >= 60:\n    print(\"удовлетворительно\")   # this branch fires — a bug!\nelif score >= 90:\n    print(\"отлично\")             # we will never get here\n# удовлетворительно\n```\n\nThe rule: when checking \"greater than or equal\", go **from the larger threshold to the smaller one**; when checking \"less than\", go from the smaller to the larger:\n\n```python\nage = 30\nif age < 7:\n    print(\"дошкольник\")    # \"preschooler\"\nelif age < 18:\n    print(\"школьник\")      # \"schoolchild\"\nelif age < 65:\n    print(\"взрослый\")      # \"adult\"\nelse:\n    print(\"пенсионер\")     # \"pensioner\"\n# взрослый\n```\n\n### A chain without else\nThe final `else` is not required. If none of the conditions is met, simply nothing happens:\n\n```python\ncommand = \"стоп\"\nif command == \"старт\":\n    print(\"Запускаем\")          # \"Starting\"\nelif command == \"пауза\":\n    print(\"Ставим на паузу\")    # \"Pausing\"\nprint(\"Готово\")\n# Готово\n```\n\nBut it is often useful to add an `else` to report an unexpected value (\"Unknown command\"): this makes it easier to find input errors.\n\n### Several ifs versus an if/elif chain\nBeginners sometimes write several separate `if` statements instead of a chain. These are different things:\n\n```python\nx = 15\nif x > 10:\n    print(\"больше 10\")    # \"greater than 10\"\nif x > 5:\n    print(\"больше 5\")     # \"greater than 5\"\n# больше 10\n# больше 5\n```\n\n```python\nx = 15\nif x > 10:\n    print(\"больше 10\")\nelif x > 5:\n    print(\"больше 5\")\n# больше 10\n```\n\nSeparate `if` statements are **all checked independently of each other**: several may fire. An `if/elif` chain is a **choice of one** option out of several. If the options are mutually exclusive (a grade, the sign of a number, a season), use `elif`. If the checks are unrelated (for example, \"does the password contain digits\" and \"is it long enough\"), write separate `if` statements.\n\n### Example: a calculator\nAn `elif` chain is handy for choosing an action based on the entered sign:\n\n```python\na = 10\nop = \"*\"\nb = 4\nif op == \"+\":\n    print(a + b)\nelif op == \"-\":\n    print(a - b)\nelif op == \"*\":\n    print(a * b)\nelif op == \"/\":\n    print(a / b)\nelse:\n    print(\"неизвестная операция\")   # \"unknown operation\"\n# 40\n```\n\n### Example: conditions with string methods\n```python\ns = \"abc123\"\nif s.isdigit():\n    print(\"число\")                 # \"number\"\nelif s.isalpha():\n    print(\"слово\")                 # \"word\"\nelif s.isalnum():\n    print(\"буквы и цифры\")         # \"letters and digits\"\nelse:\n    print(\"есть другие символы\")   # \"contains other characters\"\n# буквы и цифры\n```\n\n## Common Mistakes\n- **A forgotten colon** after `if`, `elif` or `else`: `if x > 0` without `:` is a `SyntaxError`.\n- **No indentation** in the body, or different indentation within one block — `IndentationError`.\n- **`=` instead of `==`**: `if x = 5:` is a syntax error. One `=` is assignment, two `==` is comparison.\n- **A condition on else**: `else x < 0:` is an error. `else` never has a condition; if you need one, write `elif`.\n- **`elif` or `else` without `if`** is an error: they continue a chain and cannot start it.\n- **Wrong order of branches** in an `elif` chain: a more general condition is placed above a specific one, and the specific one never fires.\n- **Comparing a string from input() with a number**: `if input() == 5:` will never be true.\n- **Separate ifs instead of elif** when exactly one answer is needed: the program prints several lines instead of one.\n\n## Practical Tips\n- Read the condition aloud: `if n % 2 == 0:` — \"if the remainder of dividing n by 2 is zero\".\n- Test the program on **every** branch: come up with input data for which each of them fires.\n- Check **boundary values** especially carefully: exactly 18, exactly 0, exactly 90 points. It is precisely at the boundaries that `>` and `>=` are most often confused.\n- If almost the same text is printed in several branches, assign the result to a variable in the branches and print it once after the branching.\n- Don't be afraid of an `else` with an error message: \"unknown command\" is better than a silent program.",
  "tasks": [
   {
    "q": "Write a program that determines whether a number is even or odd.\n\nInput:\nOne line — an integer n (from -1000 to 1000).\n\nOutput:\nPrint one word: «чётное» (even) if n is divisible by 2 without a remainder, otherwise «нечётное» (odd).",
    "method": "A number is even if the remainder of dividing it by 2 is zero: n % 2 == 0. This is the condition for if. In all other cases the number is odd — that is the else branch, and you don't need to write a condition for it. Don't forget to convert the input to a number with int(): a string has no remainder of division."
   },
   {
    "q": "A cinema admits viewers aged 18 and over to a film. Write a program that decides by the viewer's age whether they may enter.\n\nInput:\nOne line — an integer, the age (from 0 to 120).\n\nOutput:\nPrint «Проходите» (Come in) if the age is 18 or more, otherwise «Вход запрещён» (Entry denied).",
    "method": "The condition \"18 and over\" includes 18 itself, so you need the >= operator, not >. The boundary value 18 is the most common trap: test your program on exactly that value. The else branch fires for all other ages."
   },
   {
    "q": "Two integers are given. Print the larger of them without using the max() function.\n\nInput:\nTwo lines, each containing an integer (from -10000 to 10000).\n\nOutput:\nPrint one number — the larger of the two. If the numbers are equal, print that number.",
    "method": "Compare a and b. If a > b, the larger is a, otherwise the larger is b. It is convenient to assign the result to one variable in each branch and print it once after the branching. When the numbers are equal, the condition a > b is false and b is chosen — but it equals a, so the answer is correct."
   },
   {
    "q": "Determine the sign of an integer.\n\nInput:\nOne line — an integer n (from -1000000 to 1000000).\n\nOutput:\nPrint one word: «положительное» (positive) if n > 0, «отрицательное» (negative) if n < 0, and «ноль» (zero) if n equals 0.",
    "method": "There are three options, so you need an if / elif / else chain. First check n > 0, then n < 0. If both conditions are false, only one option remains — zero, which is handled by else without a condition."
   },
   {
    "q": "The program checks a password. The correct password is the string «python2024» (lowercase letters, no spaces).\n\nInput:\nOne line — the password the user entered (from 1 to 30 characters, no spaces).\n\nOutput:\nPrint «Доступ разрешён» (Access granted) if the entered string exactly matches the correct password, otherwise «Доступ запрещён» (Access denied).",
    "method": "Strings are compared with the == operator character by character, case-sensitively: \"Python2024\" and \"python2024\" are different strings. Compare the password with a string in quotes, not with a number: input() always returns a string."
   },
   {
    "q": "Convert test points into a grade: from 90 to 100 points — 5, from 75 to 89 — 4, from 60 to 74 — 3, less than 60 — 2.\n\nInput:\nOne line — an integer number of points (from 0 to 100).\n\nOutput:\nPrint one number — the grade (5, 4, 3 or 2).",
    "method": "Check the thresholds from larger to smaller: first score >= 90, then score >= 75, then score >= 60. In the second branch you don't need to write score < 90 — if we reached it, the first condition has already turned out to be false. If you put score >= 60 first, all good results will get a 3."
   },
   {
    "q": "Write a simple calculator. Two integers and an operation sign are given: «+», «-» or «*». Print the result of the operation. If the sign is something else, print «Неизвестная операция» (Unknown operation).\n\nInput:\nThree lines: the first contains the integer a, the second the operation sign (one character), the third the integer b. The numbers are from -1000 to 1000.\n\nOutput:\nPrint one integer — the result of a + b, a - b or a * b, or the string «Неизвестная операция».",
    "method": "Read the operation sign as a string and compare it with the strings \"+\", \"-\", \"*\" in an elif chain. Convert the numbers with int(). The else branch catches any other character and prints a message — this way the program doesn't stay silent on unexpected input."
   },
   {
    "q": "Determine what the user entered: a number, a word or something else.\n\nInput:\nOne line of 1–30 characters without spaces.\n\nOutput:\nPrint one word: «число» (number) if the string consists only of digits; «слово» (word) if only of letters; «смесь» (mix) if it contains both letters and digits (and nothing else); «другое» (other) in all other cases.",
    "method": "Use string methods as conditions: isdigit() — digits only, isalpha() — letters only, isalnum() — letters and/or digits. The order matters: a string of digits only also gives isalnum() == True, so check isalnum() after isdigit() and isalpha() — only a string with both letters and digits will reach it. A string with other characters (for example, \"a-b\") goes to else."
   },
   {
    "q": "A shop gives a discount: for a purchase of 5000 roubles or more — 10%, from 1000 to 4999.99 — 5%, for a smaller amount there is no discount. Calculate the amount to pay.\n\nInput:\nOne line — the purchase amount, a decimal number (from 0 to 100000).\n\nOutput:\nPrint one number — the amount to pay including the discount, with exactly two digits after the decimal point.",
    "method": "Check the thresholds from larger to smaller. A 10% discount means multiplying by 0.9, a 5% discount by 0.95. For an amount less than 1000 nothing needs to be done, so the else branch is not required: the variable stays the same. Print once after the branching; the format {total:.2f} gives exactly two digits after the point."
   },
   {
    "q": "Determine the time of day by the hour: from 0 to 5 o'clock — «ночь» (night), from 6 to 11 — «утро» (morning), from 12 to 17 — «день» (afternoon), from 18 to 23 — «вечер» (evening).\n\nInput:\nOne line — an integer, the hour (from 0 to 23).\n\nOutput:\nPrint one word: «ночь», «утро», «день» or «вечер».",
    "method": "For \"less than\" checks go from the smaller threshold to the larger: hour < 6, then hour < 12, then hour < 18. Each next branch already knows that the previous conditions are false, so you don't need to write the lower bound. Everything not less than 18 is evening (the else branch). Check the boundary hours: 5, 6, 11, 12, 17, 18."
   }
  ],
  "quiz": [
   {
    "q": "What will the code print?\nx = 3\nif x > 5:\n    print(\"A\")\nprint(\"B\")",
    "o": [
     "A",
     "B",
     "A and B",
     "Nothing"
    ],
    "e": "The condition 3 > 5 is false, so the body of if is skipped. The line print(\"B\") without indentation is always executed."
   },
   {
    "q": "What must be placed at the end of a line with if?",
    "o": [
     "A semicolon",
     "A colon",
     "A curly brace",
     "Nothing"
    ],
    "e": "A colon is always placed after the condition, and the body is written on the following lines with indentation."
   },
   {
    "q": "How does Python know which lines belong to the body of an if?",
    "o": [
     "By curly braces",
     "By the word end",
     "By indentation",
     "By an empty line after the block"
    ],
    "e": "Block boundaries in Python are defined only by indentation: all lines with the same shift after the colon form the body."
   },
   {
    "q": "Which way of writing the else branch is correct?",
    "o": [
     "else x < 0:",
     "else:",
     "elif:",
     "else if:"
    ],
    "e": "else has no condition — just a colon. If you need a condition, use elif."
   },
   {
    "q": "What will the code print?\nn = 0\nif n > 0:\n    print(\"плюс\")\nelif n < 0:\n    print(\"минус\")\nelse:\n    print(\"ноль\")",
    "o": [
     "плюс",
     "минус",
     "ноль",
     "Nothing"
    ],
    "e": "Both conditions are false, so the else branch is executed."
   },
   {
    "q": "How many branches can be executed in one if / elif / elif / else chain?",
    "o": [
     "Exactly one",
     "No more than one — the first with a true condition (or else)",
     "All whose condition is true",
     "At least two"
    ],
    "e": "The chain chooses the first branch with a true condition and skips the rest. If there is an else, exactly one branch is executed."
   },
   {
    "q": "What will the code print?\nscore = 95\nif score >= 60:\n    print(\"3\")\nelif score >= 90:\n    print(\"5\")",
    "o": [
     "5",
     "3",
     "3 and 5",
     "Nothing"
    ],
    "e": "The first condition 95 >= 60 is already true, so the check score >= 90 is never reached. Thresholds must be checked from larger to smaller."
   },
   {
    "q": "The user entered 5. What will the code print?\nanswer = input()\nif answer == 5:\n    print(\"Да\")\nelse:\n    print(\"Нет\")",
    "o": [
     "Да",
     "Нет",
     "A TypeError error",
     "Nothing"
    ],
    "e": "input() returns the string \"5\", and a string is not equal to the number 5. You need int(input()) or a comparison with \"5\"."
   },
   {
    "q": "What will the code print?\nname = \"\"\nif name:\n    print(\"Привет\")\nelse:\n    print(\"Пусто\")",
    "o": [
     "Привет",
     "Пусто",
     "An error",
     "Nothing"
    ],
    "e": "An empty string is falsy, so the else branch is executed."
   },
   {
    "q": "What will the code print?\nx = 15\nif x > 10:\n    print(\"A\")\nif x > 5:\n    print(\"B\")",
    "o": [
     "Only A",
     "Only B",
     "A, then B",
     "Nothing"
    ],
    "e": "These are two separate ifs, not an elif chain. Each is checked independently, and both conditions are true."
   }
  ]
 },
 "pyj-7-2": {
  "body": "## When One Condition Is Not Enough\nIn the previous lesson every decision depended on a single check: is the number greater than zero or not, did the password match or not. But in real life decisions are usually more complex:\n\n- let the user into the site if the login exists **and** the password is correct, and if the login is correct but the password is not, say specifically that the password is wrong;\n- give a discount if the customer has a loyalty card **or** the purchase total is more than 5000;\n- a year is a leap year if it is divisible by 4 but not by 100, **or** divisible by 400.\n\nThere are two tools for such tasks. The first is **nested conditions**: an `if` inside a branch of another `if`. The second is **compound conditions**: several checks in one `if`, joined by the logical operators `and`, `or`, `not`, which you studied in block 6. In this lesson we will look at both and learn to choose between them.\n\n## Nested Conditions\n### if inside if\nThe body of a branch is ordinary code, which means it can contain another conditional statement. Such a condition is called **nested**. Each level of nesting is shifted by another 4 spaces:\n\n```python\nlogin = \"admin\"\npassword = \"1234\"\nif login == \"admin\":\n    if password == \"1234\":\n        print(\"Добро пожаловать\")          # \"Welcome\"\n    else:\n        print(\"Неверный пароль\")           # \"Wrong password\"\nelse:\n    print(\"Нет такого пользователя\")       # \"No such user\"\n# Добро пожаловать\n```\n\nHow to read this code:\n\n- the outer `if` checks the login;\n- **only if the login is correct** is its body executed — and in it the inner `if` checks the password;\n- the inner `else` (shifted by 4 spaces) belongs to the inner `if` — this is \"the login is correct, but the password is not\";\n- the outer `else` (without indentation) belongs to the outer `if` — this is \"the login is wrong\"; in this case the password is not checked at all.\n\nPython determines which `if` an `else` belongs to **only by indentation**: an `else` belongs to the `if` that is at the same level as it.\n\nLet's check all the cases:\n\n```text\nlogin admin, password 1234  -> Добро пожаловать\nlogin admin, password 0000  -> Неверный пароль\nlogin guest, password 1234  -> Нет такого пользователя\n```\n\n### When nesting is really needed\nA nested condition is appropriate when the second check **makes sense only after the first one** and different situations require different answers. Another common case is when the second check without the first would cause an error:\n\n```python\ns = \"42\"\nif s.isdigit():\n    n = int(s)\n    if n % 2 == 0:\n        print(\"чётное число\")      # \"even number\"\n    else:\n        print(\"нечётное число\")    # \"odd number\"\nelse:\n    print(\"это не число\")          # \"this is not a number\"\n# чётное число\n```\n\nIf we had written `int(s)` straight away for the string `\"привет\"`, the program would have crashed with a `ValueError`. The outer condition protects the inner one: we reach `int(s)` only when we know for sure that the string contains only digits.\n\n### Nesting in an elif chain\nA nested `if` can be placed in any branch: in `if`, `elif` or `else`. For example, a calculator that doesn't divide by zero:\n\n```python\na = 7\nop = \"/\"\nb = 0\nif op == \"+\":\n    print(a + b)\nelif op == \"-\":\n    print(a - b)\nelif op == \"/\":\n    if b == 0:\n        print(\"деление на ноль\")       # \"division by zero\"\n    else:\n        print(a / b)\nelse:\n    print(\"неизвестная операция\")      # \"unknown operation\"\n# деление на ноль\n```\n\n### Deep nesting is a sign that the code can be simplified\nEach level shifts the code to the right, and after 3–4 levels it becomes hard to read: it's unclear which `else` belongs to what. Compare:\n\n```python\nx = 7\nif x > 0:\n    if x < 10:\n        print(\"цифра от 1 до 9\")    # \"a digit from 1 to 9\"\n# цифра от 1 до 9\n```\n\n```python\nx = 7\nif x > 0 and x < 10:\n    print(\"цифра от 1 до 9\")\n# цифра от 1 до 9\n```\n\nBoth programs do the same thing. If the inner `if` has no `else` of its own (that is, we don't need a separate answer for the case \"the first is true, the second is not\"), it is better to **combine** the two nested conditions **with and**. That is the topic of the next section.\n\n## Several Conditions\n### and — all conditions must hold\nThe `and` operator gives `True` only if **both** operands are true. In a condition this means \"execute when both this and that are true\":\n\n```python\nage = 20\nhas_ticket = True\nif age >= 18 and has_ticket:\n    print(\"Проходите\")         # \"Come in\"\nelse:\n    print(\"Вход запрещён\")     # \"Entry denied\"\n# Проходите\n```\n\nThere can be any number of conditions: `a and b and c` is true only if all three are true.\n\n```python\npassword = \"secret2024\"\nif len(password) >= 8 and not password.isdigit() and not password.isalpha():\n    print(\"Пароль подходит\")   # \"The password is acceptable\"\n# Пароль подходит\n```\n\n### or — one is enough\nThe `or` operator gives `True` if **at least one** operand is true:\n\n```python\nday = \"сб\"\nif day == \"сб\" or day == \"вс\":\n    print(\"Выходной\")          # \"Day off\"\nelse:\n    print(\"Рабочий день\")      # \"Working day\"\n# Выходной\n```\n\n### not — the opposite\n`not` flips the value: `not True` is `False`. It is handy when a check is naturally phrased with \"not\":\n\n```python\nname = \"\"\nif not name:\n    print(\"Имя не введено\")                # \"No name entered\"\n# Имя не введено\n\ncode = \"12a\"\nif not code.isdigit():\n    print(\"Код должен состоять из цифр\")   # \"The code must consist of digits\"\n# Код должен состоять из цифр\n```\n\n### Range checks and chained comparisons\nA very common task is to check that a number lies **between** two boundaries. With `and`:\n\n```python\nt = 23\nif t >= 18 and t <= 25:\n    print(\"Комфортная температура\")   # \"Comfortable temperature\"\n# Комфортная температура\n```\n\nIn Python the same can be written more briefly — with a **chained comparison**, as in mathematics:\n\n```python\nt = 23\nif 18 <= t <= 25:\n    print(\"Комфортная температура\")\n# Комфортная температура\n\nprint(1 < 5 < 3)     # False: 1 < 5 is true, but 5 < 3 is false\nprint(0 <= 0 < 10)   # True\n```\n\nThe expression `a < b < c` means exactly `a < b and b < c`. The chain can be longer and include equalities: `a == b == c` is true when all three values are equal.\n\n```python\na = 5\nb = 5\nc = 5\nif a == b == c:\n    print(\"Все равны\")    # \"All equal\"\n# Все равны\n```\n\nThe reverse check — \"outside the range\" — is written with `or` or with `not`:\n\n```python\nmonth = 14\nif month < 1 or month > 12:\n    print(\"Нет такого месяца\")   # \"No such month\"\n# Нет такого месяца\n\nif not 1 <= month <= 12:\n    print(\"Нет такого месяца\")\n# Нет такого месяца\n```\n\n### Checking \"one of several values\" with in\nIf a variable needs to be compared with several characters, instead of a long `or` it is convenient to use `in` with a string:\n\n```python\nletter = \"е\"\nif letter in \"аеёиоуыэюя\":       # Russian vowels\n    print(\"гласная\")                   # \"vowel\"\nelse:\n    print(\"согласная или не буква\")    # \"consonant or not a letter\"\n# гласная\n```\n\nBe careful: `in` with a string searches for a **substring**. `\"ае\" in \"аеёиоуыэюя\"` also gives `True`. So this way only single characters are checked, and for words `==` and `or` are used.\n\n### The most common mistake: or without repeating the variable\n```python\nday = \"пн\"\nif day == \"сб\" or \"вс\":\n    print(\"Выходной\")\n# Выходной   <- wrong!\n```\n\nPython reads this as `(day == \"сб\") or (\"вс\")`. The first part gave `False`, and the second is the non-empty string `\"вс\"`, which is **truthy**. So the whole condition is true for any `day`. The correct way is to repeat the whole comparison:\n\n```python\nday = \"пн\"\nif day == \"сб\" or day == \"вс\":\n    print(\"Выходной\")\nelse:\n    print(\"Рабочий день\")\n# Рабочий день\n```\n\n### Nested if or and — how to choose\n- If each \"failure\" needs **its own** answer (\"no such user\" / \"wrong password\"), use nested `if` statements with `else`.\n- If one common answer (\"entry denied\") is needed when at least something fails, use one condition with `and`.\n- If several different cases lead to **one** action, use `or`.\n\n```python\nlogin = \"admin\"\npassword = \"0000\"\nif login == \"admin\" and password == \"1234\":\n    print(\"Добро пожаловать\")\nelse:\n    print(\"Неверный логин или пароль\")   # \"Wrong login or password\"\n# Неверный логин или пароль\n```\n\n## Logical Expressions in Conditions\n### Precedence: not, then and, then or\nWhen `and` and `or` are mixed in one condition, the order in which they are evaluated matters. First the comparisons are evaluated (`==`, `<` …), then `not`, then `and`, and only then `or` — just as multiplication is performed before addition.\n\n```python\nage = 15\nwith_parent = False\nvip = True\nif age >= 18 or with_parent and vip:\n    print(\"Проходите\")\nelse:\n    print(\"Нельзя\")        # \"Not allowed\"\n# Нельзя\n```\n\nHere `and` was evaluated first: `with_parent and vip` is `False`, and `age >= 18` is also `False`, so the total is `False`. If the author meant \"(adult or with a parent) and VIP\", parentheses are needed:\n\n```python\nage = 15\nwith_parent = False\nvip = True\nif (age >= 18 or with_parent) and vip:\n    print(\"Проходите\")\nelse:\n    print(\"Нельзя\")\n# Нельзя\n```\n\nParentheses change the order of evaluation exactly as in arithmetic. Tip: if a condition contains both `and` and `or`, **always add parentheses** — even if they are not needed, they show the reader your intent.\n\n### Example: a leap year\nA year is a leap year if it is divisible by 4 and not divisible by 100, **or** if it is divisible by 400:\n\n```python\nyear = 1900\nif (year % 4 == 0 and year % 100 != 0) or year % 400 == 0:\n    print(\"високосный\")    # \"leap\"\nelse:\n    print(\"обычный\")       # \"common\"\n# обычный\n```\n\nLet's check some years: 2024 is divisible by 4 and not divisible by 100 — leap; 1900 is divisible by 100 but not by 400 — common; 2000 is divisible by 400 — leap; 2023 — common.\n\n### Short-circuit evaluation protects against errors\n`and` and `or` are evaluated **from left to right and stop** as soon as the result is known. If the left part of `and` is false, the right part is not even evaluated — the result is `False` anyway. This is used so that the right part doesn't cause an error:\n\n```python\ns = \"\"\nif len(s) > 0 and s[0] == \"A\":\n    print(\"Начинается с A\")    # \"Starts with A\"\nelse:\n    print(\"Нет\")               # \"No\"\n# Нет\n```\n\nFor an empty string `s[0]` would raise an `IndexError`, but it was never reached: `len(s) > 0` had already given `False`. If you swap the parts (`s[0] == \"A\" and len(s) > 0`), the program will crash. The order of the parts in a condition matters.\n\n### Named conditions\nA long condition is hard to read. You can split it into parts and give each part a name — a variable of type `bool`:\n\n```python\nage = 30\nincome = 60000\nhas_debt = False\n\nis_adult = age >= 18\nis_rich = income >= 50000\nif is_adult and is_rich and not has_debt:\n    print(\"Кредит одобрен\")    # \"Loan approved\"\nelse:\n    print(\"Отказ\")             # \"Rejected\"\n# Кредит одобрен\n```\n\nThe code reads almost like a sentence, and each part is easy to check separately by printing it with `print()`.\n\n### A long condition on several lines\nIf a condition doesn't fit on one line, put it in parentheses — inside parentheses Python allows line breaks:\n\n```python\na = 3\nb = 4\nc = 5\nif (a + b > c and a + c > b\n        and b + c > a):\n    print(\"Треугольник существует\")   # \"The triangle exists\"\n# Треугольник существует\n```\n\nThe continuation of the condition is usually indented further than the body so they are not confused.\n\n### Negating a complex condition\nSometimes it is easier to describe when something is **correct** and flip it with `not`:\n\n```python\nhour = 25\nminute = 10\nif not (0 <= hour <= 23 and 0 <= minute <= 59):\n    print(\"Неверное время\")    # \"Invalid time\"\n# Неверное время\n```\n\nIt is useful to know the rule: `not (A and B)` is the same as `not A or not B`, and `not (A or B)` is the same as `not A and not B`. That is, the time is invalid if the **hour** is out of range **or** the minutes are out of range:\n\n```python\nhour = 25\nminute = 10\nif hour < 0 or hour > 23 or minute < 0 or minute > 59:\n    print(\"Неверное время\")\n# Неверное время\n```\n\n### Example: the coordinate quadrant\nLet's put it all together: first we handle the special case, then the main ones, using `and` in each branch:\n\n```python\nx = -3\ny = 5\nif x == 0 or y == 0:\n    print(\"на оси\")    # \"on an axis\"\nelif x > 0 and y > 0:\n    print(1)\nelif x < 0 and y > 0:\n    print(2)\nelif x < 0 and y < 0:\n    print(3)\nelse:\n    print(4)\n# 2\n```\n\nWe get to the `else` branch only when neither x nor y is zero and none of the first three quadrants fit — so only the fourth remains (x > 0, y < 0). There is no need to write a condition for it.\n\n## Common Mistakes\n- `if x == 1 or 2:` is always true. You need `if x == 1 or x == 2:`.\n- Mixing `and` and `or` without parentheses and getting the wrong order of checks.\n- Confusing `and` and `or`: \"a number from 1 to 10\" is `x >= 1 and x <= 10`, while `x >= 1 or x <= 10` is true for any number.\n- The dangerous part of the condition is on the left: `s[0] == \"A\" and len(s) > 0` will crash on an empty string.\n- The `else` of a nested condition ended up at the wrong indentation level and belongs to the wrong `if`.\n- Too deep nesting where a single `and` would have been enough.\n\n## Practical Tips\n- For each compound condition, make a small table: for which data it is true and for which false, and test the program on every row of the table.\n- Handle special and \"erroneous\" cases (zero, an empty string, invalid input) **first**, and the main logic after them.\n- For ranges, use the chained comparison `a <= x <= b`.\n- If a condition is longer than a line, give its parts names.\n- Add parentheses when a condition contains both `and` and `or`.",
  "tasks": [
   {
    "q": "Check whether a number lies in the segment from 10 to 20 inclusive.\n\nInput:\nOne line — an integer n (from -1000 to 1000).\n\nOutput:\nPrint «Да» (yes) if 10 ≤ n ≤ 20, otherwise «Нет» (no).",
    "method": "A range check is two conditions joined with and: n >= 10 and n <= 20. In Python the same can be written more briefly as the chained comparison 10 <= n <= 20. The boundaries belong to the segment, so use <=, not <."
   },
   {
    "q": "Determine by the abbreviated name of a day of the week whether it is a day off or a working day. The days off are «сб» (Sat) and «вс» (Sun).\n\nInput:\nOne line — the day of the week: «пн», «вт», «ср», «чт», «пт», «сб» or «вс» (Mon, Tue, Wed, Thu, Fri, Sat, Sun).\n\nOutput:\nPrint «Выходной» (Day off) or «Рабочий день» (Working day).",
    "method": "At least one of the two equalities must hold — that is the or operator. The comparison must be repeated in full: day == \"сб\" or day == \"вс\". The expression day == \"сб\" or \"вс\" is always true, because the non-empty string \"вс\" is truthy by itself."
   },
   {
    "q": "Determine whether a year is a leap year. A year is a leap year if it is divisible by 4 and not divisible by 100, and also if it is divisible by 400.\n\nInput:\nOne line — an integer, the year (from 1 to 9999).\n\nOutput:\nPrint «високосный» (leap) or «обычный» (common).",
    "method": "Translate the rule into a logical expression: (divisible by 4 AND not divisible by 100) OR divisible by 400. \"Divisible\" means the remainder is zero: year % 4 == 0. The parentheses around the and part are not required here (and is evaluated before or anyway), but they make the intent obvious. Test on 2024, 1900, 2000 and 2023."
   },
   {
    "q": "The coordinates x and y of a point are given. Determine which coordinate quadrant it lies in, or report that it lies on an axis.\n\nInput:\nTwo lines: the first contains the integer x, the second the integer y (both from -1000 to 1000).\n\nOutput:\nPrint «на оси» (on an axis) if x or y equals zero. Otherwise print the quadrant number: 1 (x > 0, y > 0), 2 (x < 0, y > 0), 3 (x < 0, y < 0) or 4 (x > 0, y < 0).",
    "method": "First handle the special case — a point on an axis (x == 0 or y == 0). After that both coordinates are non-zero, and each quadrant is described by two conditions joined with and. The last, fourth quadrant remains the only option, so else is enough for it."
   },
   {
    "q": "A login program: only the user «admin» with the password «qwerty» is registered. First check the login, and only if it is correct, the password.\n\nInput:\nTwo lines: the first is the login, the second the password (strings without spaces).\n\nOutput:\nPrint «Нет такого пользователя» (No such user) if the login is not «admin»; «Неверный пароль» (Wrong password) if the login is correct but the password is not «qwerty»; «Добро пожаловать» (Welcome) if both are correct.",
    "method": "Each \"failure\" needs its own answer, so a nested condition is convenient: the outer if checks the login, and inside its branch a second if checks the password. The inner else is shifted by 4 spaces and belongs to the password check; the outer else belongs to the login check. A single condition with and won't do here: it can't tell what exactly is wrong."
   },
   {
    "q": "Three side lengths are given. Determine whether a triangle with such sides exists, and if so, what kind it is. A triangle exists if each side is less than the sum of the other two.\n\nInput:\nThree lines, each containing a positive integer (from 1 to 1000).\n\nOutput:\nPrint one word: «не существует» (does not exist) if there is no triangle; otherwise «равносторонний» (equilateral — all sides are equal), «равнобедренный» (isosceles — exactly two sides are equal) or «разносторонний» (scalene — all sides are different).",
    "method": "The outer condition is three inequalities joined with and: the triangle exists only if all of them hold. Inside it there is a chain: first the strictest case a == b == c (a chained comparison), then \"at least two sides are equal\" with or. If the isosceles check came first, an equilateral triangle would also fall into it."
   },
   {
    "q": "Check whether a time is written correctly. The hours must be from 0 to 23, the minutes from 0 to 59.\n\nInput:\nOne line — two integers separated by a space: hours and minutes (each from -100 to 100).\n\nOutput:\nPrint «Верно» (Correct) if the time is valid, otherwise «Неверно» (Incorrect).",
    "method": "Split the line with the split() method into two parts and unpack them straight into two variables, then convert them to numbers. The time is valid only if both checks are true — so you need and, and each range is conveniently written as a chained comparison. You can also write it the other way round: if not (0 <= h <= 23 and 0 <= m <= 59): print(\"Неверно\")."
   },
   {
    "q": "Check the strength of a password. The rules are checked in order: length less than 8 characters — «Слишком короткий» (Too short); only digits — «Только цифры» (Digits only); only letters — «Только буквы» (Letters only); contains characters other than letters and digits — «Недопустимые символы» (Invalid characters); otherwise — «Надёжный» (Strong).\n\nInput:\nOne line — the password (from 1 to 30 characters, no spaces).\n\nOutput:\nPrint one of the strings: «Слишком короткий», «Только цифры», «Только буквы», «Недопустимые символы» or «Надёжный».",
    "method": "Each rule is a separate branch of an elif chain, in the order they are given. We get to the \"Недопустимые символы\" branch via not p.isalnum(): the string contains something other than letters and digits. If none of the checks fired, the password is long and contains both letters and digits — that is the else."
   },
   {
    "q": "The user enters a string. If it is a non-negative integer, report whether it is even or odd. If not, report an error.\n\nInput:\nOne line of 1–20 characters without spaces.\n\nOutput:\nPrint «чётное» (even) or «нечётное» (odd) if the string consists only of digits, otherwise «Ошибка: это не число» (Error: this is not a number).",
    "method": "If you call int() straight away on the string \"12a\", the program will crash with ValueError. So the outer condition s.isdigit() protects the inner one: we reach int(s) and the parity check only when the string contains only digits. This is a classic case where a nested condition is really needed."
   },
   {
    "q": "Calculate the price of a cinema ticket. Children under 7 enter free (0). Schoolchildren from 7 to 17 and students of any age pay 200. Pensioners aged 65 and over pay 150. Everyone else pays 350. The rules are checked in this order.\n\nInput:\nTwo lines: the first is an integer, the age (from 0 to 120); the second is «да» (yes) or «нет» (no) — whether the person has a student card.\n\nOutput:\nPrint one integer — the ticket price.",
    "method": "Turn the answer \"да\"/\"нет\" straight into a Boolean variable student = input() == \"да\" — then the condition reads like a sentence. The 200 price applies to schoolchildren OR students — that is or. The order of branches is given in the statement: a toddler with a student card (just in case) still enters free, and a pensioner who is a student pays 200."
   }
  ],
  "quiz": [
   {
    "q": "What will the code print?\nlogin = \"admin\"\npassword = \"0000\"\nif login == \"admin\":\n    if password == \"1234\":\n        print(\"OK\")\n    else:\n        print(\"Пароль\")\nelse:\n    print(\"Логин\")",
    "o": [
     "OK",
     "Пароль",
     "Логин",
     "Пароль and Логин"
    ],
    "e": "The login is correct, so we enter the outer branch. The password is wrong, so the inner else fires."
   },
   {
    "q": "How does Python decide which if an else belongs to in nested conditions?",
    "o": [
     "To the nearest if above",
     "To the very first if",
     "To the if at the same indentation level",
     "To the if with the longest condition"
    ],
    "e": "An else belongs to the if that is at the same indentation level as it."
   },
   {
    "q": "Which condition checks that x is from 1 to 10 inclusive?",
    "o": [
     "x >= 1 or x <= 10",
     "1 <= x <= 10",
     "1 < x < 10",
     "x >= 1 and x >= 10"
    ],
    "e": "The chain 1 <= x <= 10 means x >= 1 and x <= 10. The option with or is true for any number."
   },
   {
    "q": "What will the code print?\nday = \"пн\"\nif day == \"сб\" or \"вс\":\n    print(\"Выходной\")\nelse:\n    print(\"Рабочий\")",
    "o": [
     "Рабочий",
     "Выходной",
     "An error",
     "Nothing"
    ],
    "e": "The condition is read as (day == \"сб\") or \"вс\". The non-empty string \"вс\" is truthy, so the whole condition is true. Correct: day == \"сб\" or day == \"вс\"."
   },
   {
    "q": "In what order are logical operators evaluated if there are no parentheses?",
    "o": [
     "or, and, not",
     "and, or, not",
     "not, and, or",
     "Left to right, without precedence"
    ],
    "e": "First not, then and, then or — just as multiplication is performed before addition."
   },
   {
    "q": "What is the value of the condition when a = True, b = False, c = False?\na or b and c",
    "o": [
     "True",
     "False",
     "An error",
     "None"
    ],
    "e": "First b and c = False, then a or False = True."
   },
   {
    "q": "Why doesn't this code crash on an empty string s?\nif len(s) > 0 and s[0] == \"A\":",
    "o": [
     "s[0] of an empty string equals \"\"",
     "and does not evaluate the right part if the left one is false",
     "Python skips errors in conditions",
     "len(s) > 0 is always true"
    ],
    "e": "This is short-circuit evaluation: if len(s) > 0 is false, the result of and is already known, and s[0] is not evaluated."
   },
   {
    "q": "Which condition is equivalent to not (h > 23 or m > 59)?",
    "o": [
     "h > 23 and m > 59",
     "h <= 23 or m <= 59",
     "h <= 23 and m <= 59",
     "not h > 23 or m > 59"
    ],
    "e": "not (A or B) is the same as not A and not B, that is, h <= 23 and m <= 59."
   },
   {
    "q": "When is it better to replace a nested if with one condition using and?",
    "o": [
     "Always",
     "When the inner if has no else of its own and no separate answer is needed",
     "When there are more than two conditions",
     "Never: nesting reads better"
    ],
    "e": "If the case \"the first is true, the second is not\" doesn't need its own answer, two nested ifs are easier to combine with and."
   },
   {
    "q": "What will the code print?\na = 5\nb = 5\nc = 7\nif a == b == c:\n    print(\"все равны\")\nelif a == b or b == c or a == c:\n    print(\"две равны\")\nelse:\n    print(\"разные\")",
    "o": [
     "все равны",
     "две равны",
     "разные",
     "An error"
    ],
    "e": "a == b == c means a == b and b == c — false, since c = 7. In the second branch a == b is true, so \"две равны\" is printed."
   }
  ]
 }
});
