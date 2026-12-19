addTranslations("en", {
 "pyj-7-3": {
  "body": "## Why do we need the ternary operator?\nIn previous lessons you learned to write conditions with `if`, `elif` and `else`. Very often a condition is needed only to **choose one of two values** and store it in a variable:\n\n```python\nage = 20\nif age >= 18:\n    status = \"взрослый\"\nelse:\n    status = \"несовершеннолетний\"\nprint(status)  # взрослый\n```\n\nFour lines of code for a single assignment, and the name `status` had to be written twice. Python lets you write the same thing in one line:\n\n```python\nage = 20\nstatus = \"взрослый\" if age >= 18 else \"несовершеннолетний\"\nprint(status)  # взрослый\n```\n\nThe result is the same, but the code is shorter and reads almost like an ordinary sentence: \"status is \"adult\" if age is at least 18, otherwise \"minor\"\". This form is called the **ternary operator** or a **conditional expression**. In this lesson we'll look at how it works, where it's handy and where a regular `if` is the better choice.\n\n## The ternary operator\n### Why \"ternary\"\nThe word \"ternary\" means \"consisting of three parts\". Most operators you know work with one or two values: `-x` works with one, `a + b` and `a > b` with two. The ternary operator has **three parts**:\n\n- the value you get if the condition is true;\n- the condition itself;\n- the value you get if the condition is false.\n\n### Syntax\nThe general form:\n\n```text\nvalue_if_true if condition else value_if_false\n```\n\nNote the unusual order: **the condition sits in the middle**, between the words `if` and `else`. First you write the \"main\" result, then the condition under which it is chosen, and only then the fallback option.\n\n```python\nn = 7\nkind = \"чётное\" if n % 2 == 0 else \"нечётное\"\nprint(kind)  # нечётное (odd)\n\nn = 10\nkind = \"чётное\" if n % 2 == 0 else \"нечётное\"\nprint(kind)  # чётное (even)\n```\n\nIn other languages (C, Java, JavaScript) the ternary operator is written with symbols: `condition ? a : b`. In Python you can't write it that way — only with the words `if` and `else`.\n\n### How it is evaluated\nThe order of evaluation is:\n\n- first the **condition** (the part in the middle) is evaluated;\n- if it is true, the **left** value is evaluated and becomes the result;\n- otherwise the **right** value after `else` is evaluated and becomes the result.\n\nImportant: **only one** of the two branches is evaluated. The other one is not executed at all. This lets you safely write, for example, a division that would otherwise cause an error:\n\n```python\nx = 0\nresult = \"делить нельзя\" if x == 0 else 10 / x\nprint(result)  # делить нельзя  — no division by zero happened\n\nx = 4\nresult = \"делить нельзя\" if x == 0 else 10 / x\nprint(result)  # 2.5\n```\n\nIf Python evaluated both branches, with `x = 0` the program would crash with a `ZeroDivisionError`. But the right branch is evaluated only when the condition is false, that is, when `x` is not zero.\n\n### The else part is required\nIn a regular `if` statement the `else` branch is optional: if the condition is false, nothing happens. But the ternary operator **must always produce a value**, so `else` is required:\n\n```python\nflag = True\n# x = 1 if flag          -> SyntaxError: expected 'else' after 'if' expression\nx = 1 if flag else 0\nprint(x)  # 1\n```\n\n## Conditional expressions\n### An expression, not a statement\nThe main difference from the `if` construct: the ternary operator is an **expression**, meaning it has a value, just like `2 + 3` or `len(\"кот\")`. The `if` construct is a **statement**: it controls which lines get executed, but has no value itself.\n\nSince it is an expression, you can put it anywhere a value is allowed:\n\n- on the right side of `=` in an assignment;\n- directly inside `print()`;\n- inside the curly braces of an f-string;\n- in arithmetic and string concatenation (in parentheses — more on that below);\n- as a function argument, for example `str(...)` or `round(...)`.\n\n```python\nn = 7\nprint(\"чётное\" if n % 2 == 0 else \"нечётное\")       # нечётное\nprint(f\"Число {n} — {'чётное' if n % 2 == 0 else 'нечётное'}\")\n# Число 7 — нечётное\n\ncount = 1\nprint(f\"У вас {count} {'сообщение' if count == 1 else 'сообщений'}\")\n# У вас 1 сообщение\n```\n\nInside an f-string written in double quotes, it's convenient to put the strings of the ternary operator in **single** quotes — that way it's immediately clear where the f-string ends.\n\n### Branches are expressions too\nThe branches of the ternary operator must contain **values**, not actions. An assignment inside a branch is a syntax error:\n\n```python\nflag = True\n# x = 1 if flag else x = 2      -> SyntaxError\nx = 1 if flag else 2             # correct: one assignment, outside\nprint(x)  # 1\n```\n\nTechnically you can write `print(\"да\") if flag else print(\"нет\")` — it works, because calling `print()` is also an expression. But nobody does that: the ternary operator is for **choosing a value**, and for choosing an **action** there is the regular `if`. The right way:\n\n```python\nflag = True\nprint(\"да\" if flag else \"нет\")   # да\n```\n\n### Any expression can be the condition\nThe middle part can be anything that produces a true or false value: a comparison, a chain of comparisons, a logical expression with `and`, `or`, `not`, an `in` check, a string method like `isdigit()` or just a variable (remember the lesson on truthiness: an empty string and zero are false, everything else is true).\n\n```python\nt = 25\nprint(\"комфортно\" if 18 <= t <= 26 else \"некомфортно\")    # комфортно\n\nch = \"е\"\nprint(\"гласная\" if ch in \"аеёиоуыэюя\" else \"согласная\")    # гласная\n\ntext = \"2024\"\nprint(\"число\" if text.isdigit() else \"не число\")          # число\n\nname = \"\"\nprint(name if name else \"гость\")                          # гость\n```\n\nThe last example is a common technique: a **default value**. If the string is empty (false), we take the fallback value.\n\n### Typical uses\nThe absolute value of a number without the `abs()` function:\n\n```python\nx = -15\nmodulus = x if x >= 0 else -x\nprint(modulus)  # 15\n```\n\nThe larger of two numbers:\n\n```python\na = 3\nb = 9\nbiggest = a if a > b else b\nprint(biggest)  # 9\n```\n\nLimiting a value from below (for example, a balance can't be shown as negative):\n\n```python\nbalance = -40\nshown = balance if balance > 0 else 0\nprint(shown)  # 0\n```\n\nThe correct form of a word, choosing units of measurement, \"Yes\"/\"No\" in an answer — all of these are natural places for the ternary operator.\n\n### Precedence and parentheses\nThe conditional expression has the **lowest precedence** of the common operators — lower than arithmetic, comparisons and `and`/`or`. So it \"grabs\" everything to its left and right:\n\n```python\nx = 5\nprint(10 + x if x > 0 else 0)     # 15  — this is (10 + x) if x > 0 else 0\nprint(10 + (x if x > 0 else 0))   # 15\n\nx = -5\nprint(10 + x if x > 0 else 0)     # 0   — unexpected!\nprint(10 + (x if x > 0 else 0))   # 10\n```\n\nThe same happens with string concatenation:\n\n```python\ntotal = 0\nprint(\"Итого: \" + str(total) if total else \"пусто\")    # пусто   — the prefix got lost\nprint(\"Итого: \" + (str(total) if total else \"пусто\"))  # Итого: пусто\n```\n\nThe rule is simple: if the ternary operator is **part** of a larger expression, always put it in parentheses. This removes ambiguity both for Python and for the person reading the code.\n\n### Nested conditional expressions\nSince a conditional expression is itself an expression, you can put another conditional expression in its `else` branch. You get an analogue of an `if`/`elif`/`else` chain:\n\n```python\nn = 0\nsign = \"положительное\" if n > 0 else \"отрицательное\" if n < 0 else \"ноль\"\nprint(sign)  # ноль\n```\n\nPython understands this as if the nested part were in parentheses:\n\n```python\nsign = \"положительное\" if n > 0 else (\"отрицательное\" if n < 0 else \"ноль\")\n```\n\nFirst `n > 0` is checked; if it's false, `n < 0` is checked; if that's false too, the result is `\"ноль\"` (zero). Exactly the same as:\n\n```python\nif n > 0:\n    sign = \"положительное\"\nelif n < 0:\n    sign = \"отрицательное\"\nelse:\n    sign = \"ноль\"\n```\n\nA chain is handy when a number needs to be assigned to one of several ranges:\n\n```python\nscore = 74\ngrade = \"A\" if score >= 90 else \"B\" if score >= 75 else \"C\" if score >= 60 else \"F\"\nprint(grade)  # C\n```\n\nThe conditions are checked from left to right, and the **first** true one wins. That's why thresholds are written in descending order — just like in an `elif` chain. If you put `score >= 60` first, even 95 points would turn into `\"C\"`.\n\nA long chain can be split over several lines if you wrap it in parentheses — inside parentheses Python allows line breaks:\n\n```python\ntemp = 31\nweather = (\n    \"мороз\" if temp < 0\n    else \"холодно\" if temp < 10\n    else \"тепло\" if temp < 25\n    else \"жарко\"\n)\nprint(weather)  # жарко\n```\n\n### Readability is the main criterion\nNested ternary expressions easily turn into an unreadable \"sausage\". Practical advice:\n\n- one conditional expression with short branches — great;\n- a chain of two or three similar conditions in the `else` branch — acceptable;\n- nesting in the \"true\" branch, long conditions, actions instead of values — write a regular `if`/`elif`/`else`.\n\n> If a ternary expression takes a long time to explain, replace it with a regular if.\n\n### The old and/or trick\nIn old code you sometimes see `condition and a or b`. It works almost like the ternary operator, but **breaks** if `a` is a false value (zero, an empty string):\n\n```python\nflag = True\nprint(flag and 0 or 100)   # 100 — but we expected 0!\nprint(0 if flag else 100)  # 0   — correct\n```\n\nThe reason lies in the rules of `and` and `or` from the lesson on logical operators: `True and 0` gives `0`, and `0 or 100` gives `100`. The ternary operator has no such surprises, so use it in new code.\n\n## Common mistakes\n- A forgotten `else`: `x = 1 if flag` — `SyntaxError`.\n- Ordering the parts \"like in other languages\": `if condition a else b` or `condition ? a : b` — not allowed in Python.\n- An assignment inside a branch: `x = 1 if flag else x = 2` — `SyntaxError`.\n- No parentheses when the conditional expression is part of arithmetic or string concatenation: the result is wrong.\n- Wrong order of thresholds in a nested chain: a broad condition placed first \"swallows\" the rest.\n- The same quotes inside and outside an f-string — hard to read; use single quotes inside.\n\n## Summary\n- `A if condition else B` is an expression that gives `A` if the condition is true, and `B` otherwise.\n- The condition is evaluated first, then **only one** branch.\n- `else` is required; branches contain values, not actions.\n- A conditional expression can be used in an assignment, in `print()`, in f-strings and in other expressions; inside larger expressions, put it in parentheses.\n- The chain `a if c1 else b if c2 else c` is a short analogue of `if`/`elif`/`else`; keep it short and clear.",
  "tasks": [
   {
    "q": "Determine whether a number is even or odd. Use the ternary operator, not a regular if.\n\nInput:\nOne line — an integer n (from -1000000 to 1000000).\n\nOutput:\nOne word: «чётное» (even) or «нечётное» (odd).",
    "method": "A number is even if the remainder of dividing it by 2 is zero. The conditional expression «A if condition else B» picks the right word at once, and you can put it directly inside print(). For negative numbers the remainder % 2 in Python is also 0 or 1, so the check works."
   },
   {
    "q": "Print the absolute value of a number without using the abs() function: if the number is negative, print it with the sign changed, otherwise print the number itself. Use the ternary operator.\n\nInput:\nOne line — an integer x (from -1000000 to 1000000).\n\nOutput:\nOne integer — the absolute value of x.",
    "method": "The conditional expression «x if x >= 0 else -x» returns the number itself when it is not negative, and the number with the opposite sign otherwise. A unary minus in front of a negative number makes it positive."
   },
   {
    "q": "Print the larger of two numbers. Use the ternary operator (don't use the max() function).\n\nInput:\nTwo lines, each containing an integer (from -1000000 to 1000000).\n\nOutput:\nOne integer — the larger of the two. If the numbers are equal, print either of them (it's the same number).",
    "method": "The expression «a if a > b else b» gives a when it is strictly greater, and b in all other cases. If the numbers are equal, b is returned, but it is the same as a, so the answer is correct."
   },
   {
    "q": "Greet the user. If the entered name is empty (or consists only of spaces), use the word «гость» (guest) instead.\n\nInput:\nOne line — the user's name; it may be empty or have spaces at the edges.\n\nOutput:\nOne line of the form «Привет, <имя>!» (Hello, <name>!), where the name is written without spaces at the edges.",
    "method": "First remove the spaces at the edges with the strip() method: a string of only spaces becomes empty. An empty string is false, so «name if name else 'гость'» returns «гость», and a non-empty name is returned as is. Inside an f-string in double quotes, it's convenient to put the string 'гость' in single quotes."
   },
   {
    "q": "Determine whether a year is a leap year. A year is a leap year if it is divisible by 4 but not by 100, or if it is divisible by 400. Choose the answer with the ternary operator.\n\nInput:\nOne line — an integer year (from 1 to 9999).\n\nOutput:\nOne word: «Да» (yes) if the year is a leap year, otherwise «Нет» (no).",
    "method": "It's convenient to store the complex condition in a variable leap first — that keeps the ternary operator short. The parentheses around the part with and emphasize that \"divisible by 4 and not divisible by 100\" is checked first, and only then the option \"divisible by 400\" is added. 2024 is a leap year, 1900 is not (divisible by 100 but not by 400), 2000 is."
   },
   {
    "q": "Print the result of a test based on the score: a pass is given for 50 points or more. Use the ternary operator inside an f-string.\n\nInput:\nOne line — an integer score (from 0 to 100).\n\nOutput:\nOne line of the form «Баллы: <число> — <результат>» (Score: <number> — <result>), where the result is «зачёт» (pass) or «незачёт» (fail). Between the parts — a space, an em dash «—» and a space.",
    "method": "A conditional expression can be placed directly inside the curly braces of an f-string. The boundary is inclusive: with exactly 50 points the condition score >= 50 is true, and «зачёт» is printed."
   },
   {
    "q": "Determine the sign of a number using a nested ternary operator (a chain «A if condition1 else B if condition2 else C»).\n\nInput:\nOne line — an integer n (from -1000000 to 1000000).\n\nOutput:\nOne word: «положительное» (positive), «отрицательное» (negative) or «ноль» (zero).",
    "method": "The chain reads from left to right: if n > 0 — «положительное»; otherwise n < 0 is checked — «отрицательное»; if neither condition holds, «ноль» remains. This is a short analogue of if/elif/else."
   },
   {
    "q": "Divide one number by another. If the divisor is zero, the division can't be done — print a message. Choose between the message and the result with the ternary operator.\n\nInput:\nTwo lines: the first contains the dividend (an integer from -10000 to 10000), the second the divisor (an integer from -10000 to 10000).\n\nOutput:\nOne line: «Делить нельзя» (cannot divide) if the divisor is 0, otherwise the result of the division rounded with the round() function to 2 decimal places.",
    "method": "The ternary operator evaluates only one branch. When b is 0, the expression a / b is not evaluated at all, so there will be no ZeroDivisionError. The branches can produce values of different types: a string or a number — print() will print either."
   },
   {
    "q": "Clamp a value to a given range: if the number is less than the lower bound, print the lower bound; if it's greater than the upper bound, print the upper bound; otherwise print the number itself. Solve it with a single chain of ternary operators.\n\nInput:\nThree lines: the first contains the lower bound lo, the second the upper bound hi (integers, lo ≤ hi), the third the number x. All numbers are from -1000000 to 1000000.\n\nOutput:\nOne integer — the value of x limited to the range from lo to hi.",
    "method": "First check whether x is less than the lower bound, then whether it is greater than the upper one. If both conditions are false, x is already inside the range and is printed unchanged. This operation is often called \"clamping\" a value (clamp)."
   },
   {
    "q": "Print the number of apples with the correct Russian word form: «яблоко», «яблока» or «яблок». The rule: if the last digit is 1 and the number does not end in 11 — «яблоко»; if the last digit is 2, 3 or 4 and the last two digits are not 12, 13, 14 — «яблока»; in all other cases — «яблок». Choose the word with a chain of ternary operators.\n\nInput:\nOne line — an integer n (from 0 to 1000000).\n\nOutput:\nOne line of the form «<n> <слово>» (<n> <word>), for example «21 яблоко».",
    "method": "n % 10 gives the last digit, n % 100 the last two. The numbers 11–14 are exceptions: «11 яблок», «12 яблок». The chain checks the conditions in order: first the form for 1, then for 2–4, and everything else (0, 5–9, 11–14) gets «яблок». The comparison chain 2 <= last <= 4 checks that the value falls in the range."
   }
  ],
  "quiz": [
   {
    "q": "What does this code print?\nx = 5\nprint(\"да\" if x > 3 else \"нет\")",
    "o": [
     "да",
     "нет",
     "True",
     "Error"
    ],
    "e": "The condition 5 > 3 is true, so the expression gives the left value — «да» (yes)."
   },
   {
    "q": "Which form of the ternary operator is correct in Python?",
    "o": [
     "condition ? a : b",
     "if condition a else b",
     "a if condition else b",
     "a else b if condition"
    ],
    "e": "In Python the condition sits in the middle: «value_if_true if condition else value_if_false»."
   },
   {
    "q": "What happens when the line «x = 1 if flag» is executed?",
    "o": [
     "x becomes 1 or None",
     "SyntaxError: a conditional expression requires else",
     "x becomes 1 in any case",
     "Nothing, the line is skipped"
    ],
    "e": "A conditional expression must always produce a value, so the else part is required."
   },
   {
    "q": "What does this code print?\nx = 0\nprint(\"нельзя\" if x == 0 else 10 / x)",
    "o": [
     "A ZeroDivisionError",
     "0",
     "10.0",
     "нельзя"
    ],
    "e": "Only one branch is evaluated. When x == 0 the expression 10 / x is not evaluated, so there is no error."
   },
   {
    "q": "What does this code print?\nx = -5\nprint(10 + x if x > 0 else 0)",
    "o": [
     "5",
     "10",
     "0",
     "-5"
    ],
    "e": "Without parentheses this is (10 + x) if x > 0 else 0. The condition is false, so the result is 0. To add to 10, you need parentheses: 10 + (x if x > 0 else 0)."
   },
   {
    "q": "What does this code print?\nn = 0\nprint(\"плюс\" if n > 0 else \"минус\" if n < 0 else \"ноль\")",
    "o": [
     "плюс",
     "минус",
     "ноль",
     "SyntaxError"
    ],
    "e": "Both conditions are false, so the last value of the chain is used — «ноль» (zero)."
   },
   {
    "q": "How does a conditional expression differ from an if statement?",
    "o": [
     "It doesn't",
     "An if statement is faster and therefore always better",
     "You can't use and and or in a conditional expression",
     "A conditional expression has a value and can appear, for example, to the right of = or inside print()"
    ],
    "e": "The ternary operator is an expression: it evaluates to a value. An if statement only controls which lines get executed."
   },
   {
    "q": "What does this code print?\nname = \"\"\nprint(name if name else \"гость\")",
    "o": [
     "(an empty string)",
     "гость",
     "False",
     "name"
    ],
    "e": "An empty string is false, so the value after else is chosen — «гость» (guest)."
   },
   {
    "q": "Why is «flag and 0 or 100» worse than «0 if flag else 100»?",
    "o": [
     "With flag = True it gives 100, because 0 is a false value",
     "It doesn't work with numbers",
     "It always raises an error",
     "There is no difference"
    ],
    "e": "True and 0 gives 0, and 0 or 100 gives 100. The old trick breaks if the \"true\" value is itself false; the ternary operator works correctly."
   },
   {
    "q": "What does this code print?\nscore = 95\nprint(\"C\" if score >= 60 else \"B\" if score >= 75 else \"A\")",
    "o": [
     "A",
     "B",
     "C",
     "SyntaxError"
    ],
    "e": "The conditions are checked from left to right: 95 >= 60 is true right away, so the result is «C». Thresholds in a chain should be written in descending order."
   }
  ]
 },
 "pyj-7-4": {
  "body": "## Why do we need match-case?\nImagine a program that receives a command and performs the corresponding action. With `if`/`elif`/`else` it can be written like this:\n\n```python\ncommand = \"stop\"\nif command == \"start\":\n    print(\"Запускаем\")\nelif command == \"stop\":\n    print(\"Останавливаем\")\nelif command == \"pause\":\n    print(\"Пауза\")\nelse:\n    print(\"Неизвестная команда\")\n# Останавливаем\n```\n\nThe code works, but the same thing is repeated in every branch: `command == ...`. When there are ten options, such a chain gets long, and it's easy to make a mistake — for example, to write a different variable name in one of the branches. For the case of \"one value and many options\", Python 3.10 introduced the **`match-case`** construct (structural pattern matching):\n\n```python\ncommand = \"stop\"\nmatch command:\n    case \"start\":\n        print(\"Запускаем\")\n    case \"stop\":\n        print(\"Останавливаем\")\n    case \"pause\":\n        print(\"Пауза\")\n    case _:\n        print(\"Неизвестная команда\")\n# Останавливаем\n```\n\nThe value being checked is written **once**, and each branch shows only the option. Such code is easier to read and extend.\n\n## The match-case construct\n### Syntax\nThe general form:\n\n```text\nmatch value:\n    case pattern_1:\n        actions_1\n    case pattern_2:\n        actions_2\n    case _:\n        default_actions\n```\n\nWhat it consists of:\n\n- the keyword `match`, then the value being checked (called the **subject**), then a colon;\n- inside, indented by 4 spaces, — the `case` branches;\n- after `case` comes a **pattern** and a colon;\n- the body of a branch is another 4 spaces to the right, like the body of an `if`.\n\nThe subject can be a variable or any expression: `match input():`, `match int(input()):`, `match text.lower():`.\n\n### How match is executed\n- Python evaluates the subject **once**.\n- Then it checks the patterns **from top to bottom**.\n- **Only the first** matching branch's body is executed; the rest are skipped.\n- If no pattern matches, `match` simply does nothing — there is no error.\n\nIf you've seen the `switch` construct in other languages (C, Java, JavaScript), remember the difference: Python has no \"fall-through\" to the next branch, and you don't need to write `break`.\n\n```python\nn = 2\nmatch n:\n    case 1:\n        print(\"один\")\n    case 2:\n        print(\"два\")        # два\n    case 3:\n        print(\"три\")\nprint(\"готово\")             # готово\n```\n\n### Literal patterns\nThe simplest pattern is a **literal**, that is, a value written directly in the code: a number, a string, `True` or `False`. A branch matches if the subject is equal to that value.\n\n```python\nday = 6\nmatch day:\n    case 1:\n        print(\"Понедельник\")\n    case 6:\n        print(\"Суббота\")       # Суббота\n    case 7:\n        print(\"Воскресенье\")\n```\n\nNumbers and strings are compared the same way as with the `==` operator. So the type matters: the string `\"6\"` is not equal to the number `6`. If the data came from `input()`, either convert it to a number or write the patterns in quotes:\n\n```python\ntext = \"6\"\nmatch text:\n    case 6:\n        print(\"число шесть\")\n    case \"6\":\n        print(\"строка шесть\")   # строка шесть\n```\n\nCase and spaces matter too: `\"Stop\"` and `\" stop\"` are not equal to `\"stop\"`. That's why input is usually \"normalized\" first with string methods you already know: `match input().strip().lower():`.\n\nNegative numbers are allowed in patterns (`case -1:`), but calculations are not: `case 2 * 3:` or `case a + 1:` is a syntax error. A pattern is not an expression, it's a template.\n\n### The default branch: case _\nThe underscore `_` is a \"wildcard\" pattern. It matches **any** value. The `case _:` branch works like `else`: it runs if none of the branches above matched.\n\n```python\ncode = 418\nmatch code:\n    case 200:\n        print(\"OK\")\n    case 404:\n        print(\"Не найдено\")\n    case _:\n        print(\"Другой код\")   # Другой код\n```\n\nThe `case _:` branch must be **last**. If you put it higher, Python refuses to run the program with the error `SyntaxError: wildcard makes remaining patterns unreachable` — because the branches after it would never run.\n\n> Almost always add case _ with a clear message. It's better to print \"Unknown command\" than to silently do nothing.\n\n## Handling several options\n### Several values in one branch: |\nOften the same action needs to be performed for several different values. To do this, list the options separated by a vertical bar `|` — it means \"or\":\n\n```python\nday = \"сб\"\nmatch day:\n    case \"пн\" | \"вт\" | \"ср\" | \"чт\" | \"пт\":\n        print(\"Рабочий день\")\n    case \"сб\" | \"вс\":\n        print(\"Выходной\")        # Выходной\n    case _:\n        print(\"Нет такого дня\")\n```\n\nWithout `match` you'd have to write a long condition `day == \"сб\" or day == \"вс\"`. Note: inside a pattern you use `|`, not the word `or` — writing `case \"сб\" or \"вс\":` is an error.\n\nIt works the same way with numbers:\n\n```python\nmonth = 1\nmatch month:\n    case 12 | 1 | 2:\n        print(\"Зима\")          # Зима\n    case 3 | 4 | 5:\n        print(\"Весна\")\n    case 6 | 7 | 8:\n        print(\"Лето\")\n    case 9 | 10 | 11:\n        print(\"Осень\")\n    case _:\n        print(\"Нет такого месяца\")\n```\n\n### Which option matched: as\nWhen there are several options, sometimes you need to know which one matched. The word `as` stores the matched value in a variable:\n\n```python\nanswer = \"y\"\nmatch answer:\n    case \"да\" | \"yes\" | \"y\" as word:\n        print(\"Согласие:\", word)   # Согласие: y\n    case _:\n        print(\"Отказ\")\n```\n\n### Capturing a value\nIf the pattern contains not a literal but a **plain name**, the pattern matches any value and stores it in a variable with that name:\n\n```python\nvalue = 42\nmatch value:\n    case 0:\n        print(\"ноль\")\n    case other:\n        print(\"Другое число:\", other)   # Другое число: 42\n```\n\nCapturing is like `case _`, except that the value is remembered and can be used in the body of the branch. So a name pattern also catches everything and must be last.\n\nThe main trap for beginners is trying to compare the subject with a variable:\n\n```python\nexpected = 10\nx = 5\nmatch x:\n    case expected:            # this is NOT a comparison with 10!\n        print(\"совпало\")      # совпало\nprint(expected)               # 5 — the variable was overwritten\n```\n\nA name in a pattern always means \"put the value here\", not \"compare with the value of this variable\". To compare with a variable you need a guard — more on that next.\n\n### A guard condition: case ... if\nAfter a pattern you can add an `if` with a condition. This check is called a **guard**. The branch runs only if the pattern matched **and** the condition is true. The condition can use the captured variable:\n\n```python\nage = 15\nmatch age:\n    case n if n < 0:\n        print(\"Ошибка\")\n    case n if n < 7:\n        print(\"Дошкольник\")\n    case n if n < 18:\n        print(\"Школьник\")       # Школьник\n    case _:\n        print(\"Взрослый\")\n```\n\nIf the guard condition is false, Python doesn't stop but moves on to the **next** branch. This way a guard also solves the problem of comparing with a variable:\n\n```python\nsecret = 7\nguess = 7\nmatch guess:\n    case g if g == secret:\n        print(\"Угадал!\")        # Угадал!\n    case _:\n        print(\"Мимо\")\n```\n\nA guard can also be added to literals or to options joined with `|`: `case \"admin\" | \"root\" if is_active:`.\n\n### Parsing a multi-word command\nThe greatest strength of `match` is that it can check not just a single value but the **shape** of data. Remember the `split()` method: it splits a string by spaces and returns a **list** of words in square brackets.\n\n```python\nwords = \"go north\".split()\nprint(words)        # ['go', 'north']\nprint(len(words))   # 2\nprint(words[0])     # go\n```\n\nA pattern in square brackets matches a list of **exactly that length**, and the words in it can be literals (compared) or names (captured):\n\n```python\nwords = \"go north\".split()\nmatch words:\n    case [\"look\"]:\n        print(\"Осматриваюсь\")\n    case [\"go\", direction]:\n        print(\"Иду:\", direction)          # Иду: north\n    case [\"take\", item]:\n        print(\"Беру:\", item)\n    case []:\n        print(\"Пустая команда\")\n    case _:\n        print(\"Не понимаю\")\n```\n\nLet's break it down:\n\n- `[\"look\"]` — a list of one word `\"look\"`;\n- `[\"go\", direction]` — exactly two words, the first is `\"go\"`, the second goes into `direction`;\n- `[]` — an empty list: this is what `split()` returns for an empty string or a string of only spaces;\n- for `\"go\"` without a direction (one word), neither `[\"look\"]` nor `[\"go\", direction]` matches — `case _` runs.\n\n`|` and guards work inside such patterns too:\n\n```python\nwords = \"move 15\".split()\nmatch words:\n    case [\"go\" | \"move\", steps] if steps.isdigit():\n        print(\"Шагов:\", int(steps))      # Шагов: 15\n    case [\"go\" | \"move\", _]:\n        print(\"Нужно число шагов\")\n    case _:\n        print(\"Не понимаю\")\n```\n\nA star `*name` collects \"all the remaining\" words, however many there are. It's convenient to join them back with the `join()` method:\n\n```python\nwords = \"say привет всем\".split()\nmatch words:\n    case [\"say\", *rest]:\n        print(\" \".join(rest))     # привет всем\n    case _:\n        print(\"Не понимаю\")\n```\n\n> A list pattern doesn't match a string: case [\"a\", \"b\"] won't match \"ab\". Split the string with split() first.\n\n## match or if/elif?\nBoth constructs solve similar problems. How to choose:\n\n- `match` is good when **one value** is compared with **many options**: commands, response codes, menu item numbers, days of the week;\n- `match` is convenient for parsing the **shape** of data: \"a two-word command whose first word is go\";\n- `if`/`elif` is clearer for ranges and complex conditions over different variables: `if x > 10 and y < 5`;\n- guards let you check ranges in `match` too, but if almost every branch has an `if`, a regular `elif` chain will be simpler.\n\n## Common mistakes\n- Type mismatch: the subject is a string from `input()`, but the patterns are numbers. No branch will match.\n- The `case _:` or `case name:` branch isn't last — `SyntaxError`.\n- `case limit:` in the hope of comparing with the variable `limit` — this is a capture, not a comparison. Use a guard.\n- `case \"a\" or \"b\":` instead of `case \"a\" | \"b\":`.\n- Calculations in a pattern: `case x + 1:` — not allowed.\n- Forgetting to normalize input: `\"Stop\"` won't match `case \"stop\":` — use `strip()` and `lower()`.\n- A missing colon after `match ...` or `case ...`, wrong indentation — just like with `if`.\n\n## Summary\n- `match value:` with `case pattern:` branches is a choice among many options; the first matching branch runs.\n- Literals are compared like `==`; `case _:` is the default branch, always last.\n- `|` combines several options in one branch, `as` remembers the matched option.\n- A plain name in a pattern captures the value rather than comparing it with a variable.\n- A guard `case pattern if condition:` adds a check; if it's false, the next branch is checked.\n- A `[...]` pattern parses a list of words obtained with `split()`: it checks the number of words and captures them.",
  "tasks": [
   {
    "q": "Given the number of a day of the week, print its name. Use match-case.\n\nInput:\nOne line — an integer (from -100 to 100).\n\nOutput:\nOne word — the name of the day with a capital letter: 1 — «Понедельник» (Monday), 2 — «Вторник» (Tuesday), 3 — «Среда» (Wednesday), 4 — «Четверг» (Thursday), 5 — «Пятница» (Friday), 6 — «Суббота» (Saturday), 7 — «Воскресенье» (Sunday). For any other number print «Ошибка» (error).",
    "method": "Convert the input to a number with int(), because the patterns are numbers: the string «3» would not match the pattern 3. Each case branch compares the subject with a literal, and the case _ branch catches all other values and comes last."
   },
   {
    "q": "A traffic light program: given the signal color, print the action. The color may be typed in any case and with spaces at the edges.\n\nInput:\nOne line — the signal color.\n\nOutput:\nOne word: for «красный» (red) — «Стой» (stop), for «жёлтый» (yellow) — «Жди» (wait), for «зелёный» (green) — «Иди» (go). For any other text print «Неизвестный сигнал» (unknown signal).",
    "method": "Normalize the input before comparing: strip() removes spaces at the edges, lower() converts to lowercase. Otherwise «  Красный» would not match the pattern «красный»."
   },
   {
    "q": "Given the number of a month, determine the season. Combine the months of one season into one branch using «|».\n\nInput:\nOne line — an integer (from -100 to 100).\n\nOutput:\nOne word: «Зима» (winter: 12, 1, 2), «Весна» (spring: 3, 4, 5), «Лето» (summer: 6, 7, 8), «Осень» (autumn: 9, 10, 11). For other numbers — «Ошибка» (error).",
    "method": "The pattern «12 | 1 | 2» matches if the subject is equal to any of the listed values. Inside case you write a vertical bar, not the word or."
   },
   {
    "q": "The answer to the question \"Continue?\" can be written in different ways. Determine whether it is consent or refusal. Letter case and spaces at the edges don't matter.\n\nInput:\nOne line — the user's answer.\n\nOutput:\nOne line: «Согласие» (consent) for the answers «да», «д», «yes», «y»; «Отказ» (refusal) for the answers «нет», «н», «no», «n»; «Не понял» (didn't understand) for everything else.",
    "method": "Normalize the input with the strip() and lower() methods, then compare with options joined with «|». All forms of consent go into one branch, all forms of refusal into another."
   },
   {
    "q": "Given a web server response code, print its description.\n\nInput:\nOne line — an integer (from 100 to 599).\n\nOutput:\nOne line: 200 — «OK», 201 — «Created», 301 or 302 — «Redirect», 404 — «Not Found», 500, 502 or 503 — «Server Error». For any other code — «Unknown <code>», for example «Unknown 418».",
    "method": "Single codes are checked with literals, groups of codes with «|». The last branch is a capture: the name pattern other matches any value and stores it, so it can be printed in the message. Like case _, a capture goes last."
   },
   {
    "q": "Given a person's age, determine their category. Use match-case with guards (case n if condition).\n\nInput:\nOne line — an integer (from -100 to 150).\n\nOutput:\nOne word: «Ошибка» (error) if the age is negative; «Ребёнок» (child) if from 0 to 6; «Школьник» (schoolchild) if from 7 to 17; «Взрослый» (adult) if from 18 to 64; «Пенсионер» (retiree) if 65 or more.",
    "method": "The pattern n captures the age, and the if guard checks the range. If the guard is false, the next branch is checked, so it's enough to specify only the upper bound — the lower one has already been cut off by the branches above."
   },
   {
    "q": "A simple calculator: perform an operation on two integers. Choose the operation using match-case.\n\nInput:\nThree lines: the first contains an integer a, the second the operation sign (+, -, * or /), the third an integer b. Numbers are from -10000 to 10000.\n\nOutput:\nOne line — the result. For +, - and * print an integer. For / print the result of the division rounded with the round() function to 2 decimal places; if b is 0, print «Деление на ноль» (division by zero). For an unknown sign print «Неизвестная операция» (unknown operation).",
    "method": "The operation sign is a string, so the patterns are written in quotes. A guard can also be added to a literal: the «/» branch with the condition b == 0 comes before the regular «/» branch and intercepts division by zero. If the guard is false, Python moves on to the next branch and performs the division."
   },
   {
    "q": "A text game: parse the player's command. The command is one line of words separated by spaces. Split it with the split() method and match it against list patterns.\n\nInput:\nOne line — the command (it may be empty or consist only of spaces).\n\nOutput:\nOne line:\n- «look» — print «Осматриваюсь» (looking around);\n- «go <direction>» — print «Иду: <direction>» (going: <direction>);\n- «take <item>» — print «Беру: <item>» (taking: <item>);\n- an empty command — «Пустая команда» (empty command);\n- everything else — «Не понимаю» (I don't understand).",
    "method": "split() turns a string into a list of words. The pattern [\"go\", direction] matches only a list of exactly two words whose first word is «go»; the second word is captured into a variable. An empty string gives an empty list, which is caught by the pattern []. The command «go» without a direction — a list of one word — matches no pattern except case _."
   },
   {
    "q": "An ATM: given the current balance and a command. Commands: «balance» — show the balance; «deposit <amount>» — deposit money; «withdraw <amount>» — withdraw money. The amount must consist of digits only. You can't withdraw more than there is in the account.\n\nInput:\nTwo lines: the first contains the current balance (an integer from 0 to 1000000), the second the command.\n\nOutput:\nOne line:\n- for balance, a successful deposit and a successful withdraw — «Баланс: <new balance>» (balance);\n- if the withdraw amount is greater than the balance — «Недостаточно средств» (insufficient funds);\n- if the amount isn't made of digits or the command is unknown — «Ошибка» (error).",
    "method": "Each command is a list pattern, and the second word is captured into amount. The guard amount.isdigit() rejects amounts with letters (such commands fall into case _). There are two branches for withdraw: the first, with the guard \"amount greater than balance\", intercepts insufficient funds, the second performs the withdrawal. The order of the branches matters — the insufficient-funds check comes first."
   },
   {
    "q": "A mini command interpreter. A line consists of words separated by spaces; the first word is the command. Numbers are non-negative integers written with digits.\n\nInput:\nOne line — the command.\n\nOutput:\nOne line:\n- «add A B» — the sum of A and B;\n- «mul A B» — the product of A and B;\n- «neg A» — the number A with a minus sign (for 0 print 0);\n- «echo <words...>» — all words after echo separated by a single space (if there are no words — an empty line);\n- in all other cases (unknown command, wrong number of words, numbers not made of digits) — «Ошибка» (error).",
    "method": "List patterns check both the command name and the number of words. Guards with isdigit() guarantee that int() won't fail with an error. The pattern [\"echo\", *rest] collects all words after echo into rest, however many there are, and join() glues them back together with spaces. -int(\"0\") equals 0, so a separate case for zero isn't needed."
   }
  ],
  "quiz": [
   {
    "q": "What does this code print?\nx = 2\nmatch x:\n    case 1:\n        print(\"один\")\n    case 2:\n        print(\"два\")\n    case _:\n        print(\"другое\")",
    "o": [
     "два",
     "один",
     "другое",
     "два and другое"
    ],
    "e": "The subject equals 2, so the second branch runs. Only the first matching branch is executed; there is no \"fall-through\"."
   },
   {
    "q": "What does the «case _:» branch do?",
    "o": [
     "Checks that the value is empty",
     "Matches any value, works like else",
     "Raises an error for unknown values",
     "Skips the check"
    ],
    "e": "The underscore is a wildcard pattern: it matches any value. It is usually the last, \"default\" branch."
   },
   {
    "q": "How do you correctly combine several options in one branch?",
    "o": [
     "case \"сб\" or \"вс\":",
     "case \"сб\", \"вс\":",
     "case \"сб\" and \"вс\":",
     "case \"сб\" | \"вс\":"
    ],
    "e": "Inside a pattern, options are listed separated by a vertical bar «|»."
   },
   {
    "q": "What does this code print?\ntext = \"5\"\nmatch text:\n    case 5:\n        print(\"число\")\n    case _:\n        print(\"не совпало\")",
    "o": [
     "число",
     "5",
     "не совпало",
     "Error"
    ],
    "e": "The string «5» is not equal to the number 5, just like with the == comparison. case _ runs."
   },
   {
    "q": "What does this code print?\nlimit = 10\nx = 3\nmatch x:\n    case limit:\n        print(\"совпало\")\nprint(limit)",
    "o": [
     "10",
     "совпало and 3",
     "совпало and 10",
     "Nothing"
    ],
    "e": "A name in a pattern is a capture: it matches any value and assigns it. The branch runs, and limit becomes 3."
   },
   {
    "q": "What happens if no pattern matches and there is no case _ branch?",
    "o": [
     "SyntaxError",
     "ValueError",
     "match does nothing, the program keeps running",
     "The first branch runs"
    ],
    "e": "No match is not an error: match is simply skipped."
   },
   {
    "q": "What does this code print?\nage = 20\nmatch age:\n    case n if n < 18:\n        print(\"детский\")\n    case n if n < 65:\n        print(\"взрослый\")\n    case _:\n        print(\"льготный\")",
    "o": [
     "детский",
     "взрослый",
     "льготный",
     "Error"
    ],
    "e": "The first guard is false, so the next branch is checked; 20 < 65 is true."
   },
   {
    "q": "Why won't a program with «case _:» in the middle (before other cases) run?",
    "o": [
     "The underscore can't be used in Python",
     "case _ requires a guard",
     "match must end with else",
     "The branches after it would be unreachable, so Python reports a SyntaxError"
    ],
    "e": "case _ matches everything, so the branches after it would never run, and Python forbids such code."
   },
   {
    "q": "Which command matches the pattern case [\"go\", direction] after words = command.split()?",
    "o": [
     "go",
     "go north",
     "go north fast",
     "gonorth"
    ],
    "e": "The list pattern requires exactly two words, the first being «go». Only «go north» matches."
   },
   {
    "q": "What value does rest get?\nmatch \"say hi all\".split():\n    case [\"say\", *rest]:\n        ...",
    "o": [
     "['hi', 'all']",
     "'hi all'",
     "['say', 'hi', 'all']",
     "'hi'"
    ],
    "e": "The star collects all the remaining elements after «say» into a list."
   }
  ]
 }
});
