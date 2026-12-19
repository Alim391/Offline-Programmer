addTranslations("en", {
 "pyj-5-4": {
  "body": "## Why format strings\nUntil now we've built output text in two ways: listing values separated by commas in `print()`, or joining strings with the `+` operator and converting numbers to strings with the `str()` function. Both ways work, but they have drawbacks:\n\n```python\nname = \"Анна\"\nage = 25\nprint(\"Меня зовут\", name, \"мне\", age, \"лет\")             # Меня зовут Анна мне 25 лет\nprint(\"Меня зовут \" + name + \", мне \" + str(age) + \" лет\")  # Меня зовут Анна, мне 25 лет\n```\n\nIn the first case `print()` puts in the spaces by itself, and you can't put a comma right after the name without a space before it (except via `sep`). In the second case you have to watch every space, remember `str()`, and write lots of pluses and quotes. And tasks like \"show a price with exactly two digits after the decimal point\" or \"line numbers up in a column\" are very awkward to solve this way.\n\n**String formatting** is a way to write a **template** of the text with \"slots for values\" (they're called replacement fields), and Python itself inserts the values into those slots in the form you need. Python has three ways of formatting:\n\n- the old `%` operator (it came from the C language and appears in older code);\n- the string method `format()`;\n- **f-strings** — the most modern, concise and convenient way.\n\nAll three give the same result, but new code almost always uses f-strings. We'll go over all three, because the other two constantly show up in other people's programs and in documentation.\n\n## String formatting\n### The % operator for strings\nYou know the `%` operator as the remainder of division: `7 % 3` equals `1`. But if there's a **string** to the left of `%`, the operator works differently: it substitutes the value on the right into special placeholders in the string.\n\n```python\nname = \"Анна\"\nprint(\"Привет, %s!\" % name)        # Привет, Анна!\n```\n\nThe placeholder `%s` means \"insert the value here as a string\". The main placeholders:\n\n- `%s` — any value, converted to a string;\n- `%d` — an integer;\n- `%f` — a floating-point number (6 digits after the point by default);\n- `%.2f` — a floating-point number with 2 digits after the point (you can change the number after the point);\n- `%%` — the percent sign itself.\n\n```python\nprint(\"Мне %d лет\" % 25)             # Мне 25 лет\nprint(\"Пи примерно %f\" % 3.14159)    # Пи примерно 3.141590\nprint(\"Пи примерно %.2f\" % 3.14159)  # Пи примерно 3.14\nprint(\"Скидка 15%%\")                 # Скидка 15%%\nprint(\"Скидка %d%%\" % 15)            # Скидка 15%\n```\n\nPay attention to the last two lines: `%%` turns into a single `%` sign only when the string takes part in formatting with the `%` operator. In an ordinary string it's just two characters.\n\nIf there are several placeholders, the values are listed separated by commas **in parentheses** — in the same order as the placeholders:\n\n```python\nname = \"Олег\"\nage = 30\nheight = 1.82\nprint(\"%s, %d лет, рост %.2f м\" % (name, age, height))\n# Олег, 30 лет, рост 1.82 м\n```\n\nThe number of values must match the number of placeholders, otherwise you'll get `TypeError: not enough arguments for format string` (too few values) or `TypeError: not all arguments converted during string formatting` (too many values). An unsuitable type is an error too: `\"%d\" % \"abc\"` raises a `TypeError`, because a string can't be printed as an integer.\n\n> The % operator for strings is an outdated technique. You need to be able to read it, but in your own code it's better to use f-strings.\n\n### What a method is\nBefore moving on to `format()`, let's get acquainted with an important concept. A **method** is a function that \"belongs\" to a value of a particular type and is called **with a dot** after that value:\n\n```python\ntemplate = \"Привет, {}!\"\nprint(template.format(\"мир\"))      # Привет, мир!\n```\n\nThe code `template.format(\"мир\")` reads like this: \"call the `format` method of the string `template` and pass it the value `\"мир\"`\". The parentheses after the method name are required, just as with functions. Strings have many useful methods — we'll study them one by one in the following lessons. Important: strings are immutable, so string methods **don't change** the original string — they **return a new one**.\n\n### The format() method\nIn a template string, the slots for values are marked with curly braces `{}`. The `format()` method fills them with its arguments in order:\n\n```python\nprint(\"{} + {} = {}\".format(2, 3, 5))      # 2 + 3 = 5\nprint(\"Меня зовут {}, мне {} лет\".format(\"Анна\", 25))\n# Меня зовут Анна, мне 25 лет\n```\n\nThe values can be of any type — `format()` converts numbers to strings by itself, no `str()` needed.\n\n### Field numbers\nInside the braces you can write the **number** of an argument (counting from zero, like string indices). This way you can use one value several times or change the order:\n\n```python\nprint(\"{0} {1} {0}\".format(\"тук\", \"так\"))    # тук так тук\nprint(\"{1}, {0}\".format(\"Иван\", \"Петров\"))   # Петров, Иван\n```\n\n### Named fields\nEven clearer is giving a field a name and passing the value by that name:\n\n```python\ntemplate = \"Товар: {item}, цена: {price} руб.\"\nprint(template.format(item=\"чай\", price=120))     # Товар: чай, цена: 120 руб.\nprint(template.format(item=\"кофе\", price=350))    # Товар: кофе, цена: 350 руб.\n```\n\nThe main advantage of `format()`: a template can be stored in a variable and used many times with different data.\n\n### Curly braces in the text\nIf you need a literal curly brace in the text, double it: `{{` gives `{`, and `}}` gives `}`.\n\n```python\nprint(\"{{{}}}\".format(\"x\"))       # {x}\nprint(\"Множество {{1, 2}}\".format())   # Множество {1, 2}\n```\n\n### Typical format() mistakes\n```python\n\"{} {}\".format(\"один\")\n# IndexError: Replacement index 1 out of range for positional args tuple\n\"{name}\".format(nam=\"Оля\")\n# KeyError: 'name'\n```\n\nThere can't be more fields than values, and the names of fields and arguments must match letter for letter.\n\n## f-strings\nAn **f-string** (formatted string) is a string with the letter `f` in front of its opening quote. Inside the curly braces you write not a number but **any Python expression**: a variable name, arithmetic, a function call. Python evaluates the expression and inserts the result right into the text.\n\n```python\nname = \"Анна\"\nage = 25\nprint(f\"Меня зовут {name}, мне {age} лет\")   # Меня зовут Анна, мне 25 лет\n\na = 7\nb = 3\nprint(f\"{a} * {b} = {a * b}\")                # 7 * 3 = 21\nprint(f\"Длина имени: {len(name)}\")           # Длина имени: 4\nprint(f\"Первая буква: {name[0]}\")            # Первая буква: А\n```\n\nCompare this with the `+` version: you need neither `str()` nor endless quotes and pluses — the text reads the way it will be printed.\n\nImportant rules for f-strings:\n\n- the letter `f` goes **before** the quote, with no space: `f\"...\"` or `f'...'` (an uppercase `F` works too);\n- the variables inside the braces must exist by the time the line is executed;\n- curly braces in the text are doubled, as in `format()`: `f\"{{x}}\"` prints `{x}`;\n- if you need a quoted string inside the braces, use the other kind of quotes: `f\"Ответ: {'да' * 3}\"` → `Ответ: дадада`.\n\n```python\nx = 10\nprint(f\"{{x}} = {x}\")        # {x} = 10\nprint(\"Привет, {name}\")       # Привет, {name} — no f, no substitution!\n```\n\nThe last line is the most common mistake: the letter `f` was forgotten, and Python printed the curly braces as ordinary text.\n\n### The debugging = sign\nIf you put `=` after an expression, the f-string prints both the expression itself and its value. This is handy when you need to take a quick look at the values of variables:\n\n```python\nx = 10\ny = 4\nprint(f\"{x=}\")          # x=10\nprint(f\"{x + y = }\")    # x + y = 14\n```\n\n## Format specification\nThe most powerful feature of `format()` and f-strings is the **format specification**. It's written after a colon inside the curly braces: `{value:spec}`. It says **how** to show the value: how many digits after the point, how wide the field is, how to align it. The specification works the same way in f-strings and in `format()`:\n\n```python\npi = 3.14159\nprint(f\"{pi:.2f}\")              # 3.14\nprint(\"{:.2f}\".format(pi))      # 3.14\n```\n\n### Digits after the point: .Nf\nThe notation `.2f` means \"a floating-point number (`f`) with 2 digits after the point\". The number is rounded, and missing digits are filled in with zeros:\n\n```python\npi = 3.14159\nprint(f\"{pi:.2f}\")      # 3.14\nprint(f\"{pi:.4f}\")      # 3.1416\nprint(f\"{pi:.0f}\")      # 3\nprint(f\"{2:.3f}\")       # 2.000 — an integer works too\nprint(f\"{7 / 3:.2f}\")   # 2.33\n```\n\nUnlike `round()`, which returns a **number** (and `round(2.5, 2)` gives `2.5`, not `2.50`), the `.2f` specification returns **text** with exactly two digits. That's why it's the one used for nicely printing prices and results.\n\n### Width and alignment\n**Width** is the minimum number of characters in the result. If the value is shorter, it's padded with spaces. The character before the width sets the alignment:\n\n- `<` — left-aligned (strings are aligned this way by default);\n- `>` — right-aligned (numbers are aligned this way by default);\n- `^` — centered (if the number of free positions is odd, the extra space goes on the right).\n\n```python\nprint(f\"[{'кот':<8}]\")    # [кот     ]\nprint(f\"[{'кот':>8}]\")    # [     кот]\nprint(f\"[{'кот':^8}]\")    # [  кот   ]\nprint(f\"[{42:6}]\")        # [    42]\nprint(f\"[{'питон':3}]\")   # [питон] — a long value is not cut off\n```\n\nWidth and alignment are especially useful for tables — the numbers line up exactly under one another:\n\n```python\nprint(f\"{'Товар':<10}{'Цена':>8}\")\nprint(f\"{'Хлеб':<10}{45.5:>8.2f}\")\nprint(f\"{'Сыр':<10}{620:>8.2f}\")\n# Товар         Цена\n# Хлеб         45.50\n# Сыр         620.00\n```\n\nIn the last two lines the specification `>8.2f` combines everything at once: right alignment, width 8 and two digits after the point.\n\n### Fill character\nBefore the alignment sign you can specify any **single character** that will fill the free space instead of a space:\n\n```python\nprint(f\"{'Меню':*^20}\")       # ********Меню********\nprint(f\"{'Глава 1':.<15}5\")   # Глава 1........5\nprint(f\"{7:0>3}\")             # 007\n```\n\n### Width from a variable\nThe width can be taken from a variable — to do this, write another pair of curly braces inside the specification:\n\n```python\nw = 6\nprint(f\"[{'ок':^{w}}]\")       # [  ок  ]\nw = 10\nprint(f\"[{'ок':-^{w}}]\")      # [----ок----]\n```\n\n### Leading zeros\nFor numbers there's a shortcut: a zero before the width means \"pad with zeros on the left\". This is handy for times, dates and numbers:\n\n```python\nprint(f\"{5:02d}\")              # 05\nprint(f\"{42:05}\")              # 00042\nprint(f\"{3.5:06.2f}\")          # 003.50\nprint(f\"Заказ №{17:06d}\")      # Заказ №000017\nh = 9\nm = 5\nprint(f\"{h:02d}:{m:02d}\")      # 09:05\n```\n\nThe type `d` means \"an integer in the decimal system\". If you pass a floating-point number to `d`, you'll get a `ValueError`.\n\n### Thousands separator\nA comma or an underscore in the specification splits a large number into groups of three digits:\n\n```python\nn = 1234567\nprint(f\"{n:,}\")          # 1,234,567\nprint(f\"{n:_}\")          # 1_234_567\nprint(f\"{n:,.2f}\")       # 1,234,567.00\n```\n\n### Percentages\nThe `%` type multiplies the number by 100 and adds a percent sign. So you pass a **fraction** (for example, 0.25), not a ready-made percentage:\n\n```python\ndone = 37\ntotal = 120\nprint(f\"{done / total:.1%}\")   # 30.8%\nprint(f\"{0.5:.0%}\")            # 50%\nprint(f\"{45:.0%}\")             # 4500% — a mistake: a percentage was passed\n```\n\n### The sign of a number\nA `+` sign in the specification forces the sign to always be shown, even for positive numbers:\n\n```python\nprint(f\"{5:+} {-5:+}\")         # +5 -5\nprint(f\"{2.5:+.1f}\")           # +2.5\n```\n\n### Other number systems\nFor integers there are the types `b` (binary), `o` (octal), `x` and `X` (hexadecimal, in lowercase or uppercase letters). They can be combined with width and zeros:\n\n```python\nn = 10\nprint(f\"{n:b} {n:o} {n:x} {n:X}\")   # 1010 12 a A\nprint(f\"{n:08b}\")                    # 00001010\nprint(f\"{255:02X}\")                  # FF\n```\n\n### The full specification layout\nAll parts are optional, but if present they come in this order:\n\n```text\n[fill][align][sign][0][width][, or _][.precision][type]\n```\n\nFor example, `*>+10,.2f` means: fill `*`, right alignment, always show the sign, width 10, thousands separator, 2 digits after the point, floating-point number:\n\n```python\nprint(f\"{1234.5:*>+10,.2f}\")    # *+1,234.50\n```\n\n## Which way to choose\n- **f-strings** — the default when the template is written right in the code. Shorter, clearer and faster than the others.\n- **format()** — when the template is stored separately from the data (in a variable, in settings) and used many times.\n- **%** — only for understanding old code.\n\n```python\nprice = 1299.9\nqty = 3\nprint(\"Итого: %.2f руб.\" % (price * qty))          # Итого: 3899.70 руб.\nprint(\"Итого: {:.2f} руб.\".format(price * qty))    # Итого: 3899.70 руб.\nprint(f\"Итого: {price * qty:.2f} руб.\")            # Итого: 3899.70 руб.\n```\n\n## Common mistakes\n- **Forgetting the letter f**: `\"Привет, {name}\"` prints the curly braces as they are.\n- **Putting a space or a colon in the wrong place**: `f\"{x: .2f}\"` — a space inside the specification means \"a space instead of a plus for positive numbers\", and the output will have an extra space.\n- **Applying a number type to a string**: `f\"{'5':.2f}\"` is a `ValueError`. First convert the input to a number: `float(input())`.\n- **Passing a ready-made percentage to `%`**: `f\"{45:.0%}\"` gives `4500%`.\n- **Expecting a long value to be cut off**: width is a minimum, long text is printed in full.\n\n## Summary\n- `\"%s, %d, %.2f\" % (a, b, c)` — the old way with `%` placeholders.\n- A method is called with a dot: `string.format(...)`; fields `{}`, `{0}`, `{name}`.\n- An f-string `f\"...{expression}...\"` is the most convenient way; `{x=}` for debugging.\n- After the colon comes the specification: fill, alignment `< > ^`, sign `+`, `0` for leading zeros, width, separator `,` or `_`, precision `.2`, type (`f`, `d`, `%`, `b`, `o`, `x`, `X`).",
  "tasks": [
   {
    "q": "Print a person's profile using the format() method (not an f-string).\n\nInput:\nTwo lines: the first contains a name (one word), the second contains an age (an integer from 1 to 150).\n\nOutput:\nOne line of the form «Имя: <имя>, возраст: <возраст>» (Name: <name>, age: <age>), for example «Имя: Анна, возраст: 25».",
    "method": "The {} fields in the template are filled with the arguments of the format() method in order: the first field with the name, the second with the age. There's no need to convert the number to a string with str() — format() does it by itself."
   },
   {
    "q": "Print a line about a purchase using the old % operator (the placeholders %s, %d and %.2f).\n\nInput:\nThree lines: the first contains the product name (one word), the second contains the quantity (an integer from 1 to 1000), the third contains the price per item (a decimal number with a point, from 0.01 to 100000).\n\nOutput:\nOne line of the form «Товар: <название>, количество: <количество>, цена: <цена>» (Product: <name>, quantity: <quantity>, price: <price>), where the price is printed with exactly two digits after the point.",
    "method": "The %s placeholder substitutes a string, %d an integer, %.2f a floating-point number with two digits after the point. The values are listed in parentheses, separated by commas, in the same order as the placeholders."
   },
   {
    "q": "Print a number with exactly two digits after the decimal point (with rounding).\n\nInput:\nOne line — a number (an integer or a decimal with a point), possibly negative.\n\nOutput:\nOne line — this number with exactly two digits after the point (for example, 2 → 2.00, 3.14159 → 3.14).",
    "method": "The .2f specification rounds the number to two digits after the point and adds zeros if there are fewer digits. The round() function won't work here: round(2, 2) returns 2, not 2.00."
   },
   {
    "q": "Read two integers and print three examples: their sum, difference and product. Use f-strings with expressions inside the curly braces.\n\nInput:\nTwo lines: each contains an integer, a and b respectively (from -1000 to 1000).\n\nOutput:\nThree lines:\n«<a> + <b> = <sum>»\n«<a> - <b> = <difference>»\n«<a> * <b> = <product>»\nExactly one space between the numbers and the signs.",
    "method": "Inside the curly braces of an f-string you can write any expression: Python evaluates a + b and inserts the result right into the text. Negative numbers are printed with their minus sign, for example «5 - -3 = 8»."
   },
   {
    "q": "Calculate what fraction of the tasks has been solved and print it as a percentage with one digit after the point. Use the % type in the format specification.\n\nInput:\nTwo lines: the first contains the integer done, the number of solved tasks (from 0 to total), the second contains the integer total, the total number of tasks (from 1 to 1000).\n\nOutput:\nOne line — the percentage of solved tasks with one digit after the point and a «%» sign at the end, for example «30.8%».",
    "method": "The % type multiplies the number by 100 and adds the percent sign by itself, so we pass the fraction done / total into the f-string, not an already multiplied value. .1 sets one digit after the point."
   },
   {
    "q": "Print an amount of money in an easy-to-read form: digit groups separated by commas, exactly two digits after the point, and at the end a space and «руб.» (rubles).\n\nInput:\nOne line — a non-negative number (an integer or a decimal with a point), no greater than 10 000 000 000.\n\nOutput:\nOne line — the amount rounded to two digits after the point, with groups of three digits separated by commas, followed by « руб.». For example: «1,234,567.89 руб.».",
    "method": "In the specification ,.2f the comma turns on splitting digits into groups of three, and .2f keeps two digits after the point. Both parts are written after a single colon: first the separator, then the precision."
   },
   {
    "q": "Print a word centered in a field of a given width, filling the free space with asterisks «*». If the number of free positions is odd, the extra asterisk goes on the right. If the word is longer than the width, print it unchanged.\n\nInput:\nTwo lines: the first contains a word without spaces, the second contains the field width (an integer from 1 to 80).\n\nOutput:\nOne line — the word centered in a field of the given width, with the free positions filled with the «*» character.",
    "method": "The fill character * is written before the alignment sign ^ (center). The width from a variable is substituted via nested curly braces {width}. The «^» alignment itself puts the extra character on the right and doesn't cut off a long word."
   },
   {
    "q": "Convert a number of seconds into hours, minutes and seconds and print the time in the format HH:MM:SS — each part exactly two digits, with a leading zero.\n\nInput:\nOne line — an integer number of seconds from 0 to 359999 (less than 100 hours).\n\nOutput:\nOne line — the time in the format HH:MM:SS, for example 3725 seconds → «01:02:05».",
    "method": "Hours are the whole number of times 3600 seconds fits (//), minutes are the remainder after the hours divided by 60 with integer division, seconds are the remainder of division by 60. The 02d specification prints an integer of width 2 with a leading zero: 5 → 05."
   },
   {
    "q": "Print a price list of three products as a neat table: the name is left-aligned in a field of width 10, the price is right-aligned in a field of width 8 with two digits after the point. There are no extra spaces between the fields.\n\nInput:\nSix lines — three products, two lines each: first the product name (one word, no longer than 10 characters), then its price (a decimal number with a point or an integer, from 0 to 99999).\n\nOutput:\nThree lines, one per product in the original order: the name padded with spaces on the right to 10 characters, and immediately after it the price, right-aligned in a field of 8 characters, with two digits after the point.",
    "method": "The width sets the minimum length of the field, < and > set left and right alignment. Prices that are right-aligned with the same number of digits after the point line up exactly under one another, like on a receipt."
   },
   {
    "q": "Make a receipt with a discount. Calculate the cost of the purchase (price × quantity), the discount amount in rubles and the final total.\n\nInput:\nThree lines: the first contains the price per item (a decimal number with a point, from 1 to 10000), the second contains the quantity (an integer from 1 to 100), the third contains the discount in percent (an integer from 0 to 90).\n\nOutput:\nThree lines:\n«Сумма: <стоимость>» (Amount: <cost>)\n«Скидка <процент>%: <скидка в рублях>» (Discount <percent>%: <discount in rubles>)\n«Итого: <стоимость минус скидка>» (Total: <cost minus discount>)\nAll money values have exactly two digits after the point, the percentage is an integer.",
    "method": "First calculate the cost and the discount in variables, and when printing, format them with the .2f specification. The % sign after the curly braces is ordinary f-string text: it's simply printed. Inside the specification, however, the % type would multiply the number by 100 — it isn't needed here, since our percentage is already an integer."
   }
  ],
  "quiz": [
   {
    "q": "What does print(\"{1} {0}\".format(\"мир\", \"привет\")) output?",
    "o": [
     "мир привет",
     "привет мир",
     "{1} {0}",
     "An IndexError"
    ],
    "e": "The number in the braces is the argument's index: {1} is «привет», {0} is «мир»."
   },
   {
    "q": "What does print(f\"{3.14159:.2f}\") output?",
    "o": [
     "3.14159",
     "3.1",
     "3.15",
     "3.14"
    ],
    "e": ".2f is a floating-point number with two digits after the point, rounded."
   },
   {
    "q": "What does print(\"Мне %d лет\" % 20) output?",
    "o": [
     "Мне %d лет",
     "Мне 20 лет",
     "Мне 20.0 лет",
     "A TypeError"
    ],
    "e": "The %d placeholder is replaced with the integer to the right of the % operator."
   },
   {
    "q": "What does print(\"Привет, {name}\") output when name = \"Оля\"?",
    "o": [
     "Привет, Оля",
     "Привет, name",
     "Привет, {name}",
     "A NameError"
    ],
    "e": "Without the letter f before the quote this is an ordinary string, so the curly braces are printed as text."
   },
   {
    "q": "What does print(f\"{0.25:.0%}\") output?",
    "o": [
     "25%",
     "0.25%",
     "0%",
     "2500%"
    ],
    "e": "The % type multiplies the number by 100 and adds a percent sign."
   },
   {
    "q": "How do you print the number 7 in a field of width 3 with leading zeros (007)?",
    "o": [
     "f\"{7:3}\"",
     "f\"{7:03}\"",
     "f\"{7:.3}\"",
     "f\"{7:<03}\""
    ],
    "e": "A 0 before the width turns on padding with zeros on the left: 007."
   },
   {
    "q": "What does print(f\"[{'ab':^6}]\") output?",
    "o": [
     "[ab    ]",
     "[    ab]",
     "[  ab  ]",
     "[^^ab^^]"
    ],
    "e": "^ means centered alignment; the default fill character is a space."
   },
   {
    "q": "What does print(f\"{1234567:,}\") output?",
    "o": [
     "1234567",
     "1 234 567",
     "1.234.567",
     "1,234,567"
    ],
    "e": "A comma in the specification separates the digits into groups of three with commas."
   },
   {
    "q": "What does the code x = 5 followed by print(f\"{x * 2 = }\") output?",
    "o": [
     "x * 2 = 10",
     "10",
     "x * 2 = ",
     "{x * 2 = }"
    ],
    "e": "An = sign after an expression prints both the expression itself (with spaces as in the code) and its value."
   },
   {
    "q": "What does print(f\"{{x}}\") output?",
    "o": [
     "the value of the variable x",
     "{x}",
     "{{x}}",
     "An error"
    ],
    "e": "Doubled curly braces in an f-string are printed as a single brace; there is no substitution."
   }
  ]
 },
 "pyj-5-5": {
  "body": "## Letter case and why you'd change it\n**Case** is whether a letter is uppercase (capital) or lowercase (small): «А» and «а», «Q» and «q». To a person, «Москва», «москва» and «МОСКВА» are the same word, but to Python these are three **different** strings, because uppercase and lowercase letters are different characters:\n\n```python\nprint(\"москва\" in \"Москва\")     # False — «м» and «М» are different characters\nprint(\"Москва\" in \"Москва\")     # True\n```\n\nIn practice you have to change case all the time:\n\n- to bring data to a uniform form: email addresses, logins, tags, currency codes;\n- to search for a word in a text without worrying about exactly how it was written;\n- to format text nicely: a name with a capital letter, headings, abbreviations;\n- to fix text typed with Caps Lock on.\n\n### Reminder: what a method is\nIn the previous lesson you got acquainted with **methods** using `format()` as an example. A method is an action that the string itself can perform. It's called with a dot after the string or variable, and parentheses at the end are required: `string.method()`.\n\nFor changing case, strings have five main methods: `lower()`, `upper()`, `capitalize()`, `title()` and `swapcase()`. None of them takes arguments, so the parentheses are empty.\n\n### Methods don't change the original string\nStrings in Python are **immutable**. So the case methods don't change the string they were called on — they **return a new** string. The result must be stored in a variable or used right away:\n\n```python\nname = \"анна\"\nname.upper()          # the result isn't stored anywhere!\nprint(name)           # анна\n\nname = name.upper()   # store the result in the same variable\nprint(name)           # АННА\n\ncity = \"казань\"\nbig = city.upper()    # the result goes into a new variable\nprint(city, big)      # казань КАЗАНЬ\n```\n\nThis is the most common beginner mistake: calling a method and expecting the string to change by itself.\n\n### Which characters the case methods affect\nOnly **letters** have case: Latin, Russian (including «ё»), Greek and other alphabets. Digits, spaces, punctuation marks and emoji have no case, and the methods leave them unchanged. So you can safely apply the case methods to any string — they won't spoil anything other than letters.\n\n## The lower() method\n`s.lower()` returns a copy of the string in which all letters are converted to **lowercase**:\n\n```python\nprint(\"HELLO\".lower())                   # hello\nprint(\"Привет, Мир!\".lower())            # привет, мир!\nprint(\"E-Mail@Example.COM\".lower())      # e-mail@example.com\nprint(\"ЁЛКА 2025\".lower())               # ёлка 2025\n```\n\n### Normalizing data\nThe main use of `lower()` is bringing data to a uniform form. For example, email addresses don't depend on case: `Anna@Mail.RU` and `anna@mail.ru` are the same address. That's why it's customary to store them in lowercase:\n\n```python\nemail = \"Anna.Petrova@Mail.RU\"\nprint(email.lower())         # anna.petrova@mail.ru\n```\n\nA handy trick is to lowercase input right when reading it: `command = input().lower()`. Then the rest of the program doesn't have to think about what case the user typed the command in.\n\n### Case-insensitive search\nThe `in` operator is case-sensitive. To search without regard to case, convert **both the text and what you're looking for** to lowercase:\n\n```python\ntext = \"Я изучаю PYTHON\"\nprint(\"python\" in text)                      # False\nprint(\"python\" in text.lower())              # True\nword = \"Изучаю\"\nprint(word.lower() in text.lower())          # True\n```\n\nA typical mistake is lowercasing only one side: `\"Python\" in text.lower()` will always give `False`, because the lowercased text has no capital «P».\n\n## The upper() method\n`s.upper()` is the opposite operation: all letters are converted to **uppercase**:\n\n```python\nprint(\"hello\".upper())            # HELLO\nprint(\"Привет, мир!\".upper())     # ПРИВЕТ, МИР!\nprint(\"python 3.12\".upper())      # PYTHON 3.12\nprint(\"ёжик\".upper())             # ЁЖИК\n```\n\nDigits, spaces and punctuation marks stay as they were.\n\n### Where upper() is used\n- Abbreviations and codes: currency codes (`usd` → `USD`), country and airport codes, car license plates.\n- Highlighting important text in output: headings, warnings.\n- Normalization, when data is customarily stored in uppercase.\n\n```python\ncurrency = \"usd\"\namount = 150\nprint(f\"{amount} {currency.upper()}\")      # 150 USD\nprint(f\"ВНИМАНИЕ: {'файл не найден'.upper()}\")\n# ВНИМАНИЕ: ФАЙЛ НЕ НАЙДЕН\n```\n\n### A special case: the length may change\nIn some languages one lowercase letter turns into **several** uppercase ones. The classic example is the German «ß»:\n\n```python\nprint(\"straße\".upper())              # STRASSE\nprint(len(\"ß\"), len(\"ß\".upper()))    # 1 2\n```\n\nThis doesn't happen with Russian or English text, but it's useful to know about.\n\n## The capitalize() method\n`s.capitalize()` makes the **first character of the string** uppercase and **all the others** lowercase:\n\n```python\nprint(\"python\".capitalize())          # Python\nprint(\"пРИВЕТ, МИР\".capitalize())     # Привет, мир\nprint(\"hello world\".capitalize())     # Hello world\nprint(\"ИВАН\".capitalize())            # Иван\n```\n\nNote two important points.\n\nFirst, only the first letter of the **whole string** becomes uppercase, not of each word: in the second example «мир» stayed lowercase.\n\nSecond, `capitalize()` **lowercases** all the other letters. This is handy for fixing an accidental Caps Lock, but it can spoil abbreviations and proper names inside a sentence:\n\n```python\nprint(\"я изучаю SQL и HTML\".capitalize())   # Я изучаю sql и html\nprint(\"поездка в Москву\".capitalize())      # Поездка в москву\n```\n\n### If the first character isn't a letter\nIf the string starts with a space, a digit or a quotation mark, it's that character that gets \"capitalized\" — meaning nothing happens to it, while the remaining letters are still lowercased:\n\n```python\nprint(\" hello\".capitalize())      #  hello — the first character is a space\nprint(\"1st PLACE\".capitalize())   # 1st place\nprint(\"«ура»\".capitalize())       # «ура»\n```\n\nThat's why input is usually cleaned of extra leading spaces before `capitalize()` — the `strip()` method does that, and we'll study it in the next lesson.\n\n### Only the first letter uppercase, the rest unchanged\nSometimes you need to make the first letter uppercase but **leave** the others alone (so as not to spoil «SQL»). `capitalize()` won't do for this, but indices and slices help:\n\n```python\ns = \"я изучаю SQL\"\nprint(s[0].upper() + s[1:])       # Я изучаю SQL\n```\n\n`s[0]` is the first character, `s[1:]` is everything else. We convert only the first character to uppercase and join the pieces.\n\n## The title() method\n`s.title()` converts a string to \"title\" form: **each word** starts with an uppercase letter, and the other letters of the word become lowercase:\n\n```python\nprint(\"hello world\".title())                # Hello World\nprint(\"война и мир\".title())                # Война И Мир\nprint(\"иванов иван иванович\".title())       # Иванов Иван Иванович\nprint(\"ПРИВЕТ, ДРУГ\".title())               # Привет, Друг\n```\n\n### How title() determines a word\nFor `title()`, a \"word\" is any continuous sequence of letters. A letter becomes uppercase if it's preceded by **a non-letter** (a space, hyphen, digit, apostrophe) or by the start of the string. This leads to both handy and unexpected results:\n\n```python\nprint(\"санкт-петербург\".title())          # Санкт-Петербург\nprint(\"римский-корсаков\".title())         # Римский-Корсаков\nprint(\"they're friends\".title())          # They'Re Friends\nprint(\"2nd place\".title())                # 2Nd Place\n```\n\nFor hyphens this is exactly what you need: double surnames and city names come out right. But an apostrophe in English text and digits give a strange result («They'Re», «2Nd») — keep this in mind.\n\n### title() vs capitalize(): the difference\n```python\ns = \"мастер и маргарита\"\nprint(s.capitalize())   # Мастер и маргарита\nprint(s.title())        # Мастер И Маргарита\n```\n\n`capitalize()` makes only the first letter of the whole string uppercase, `title()` the first letter of each word. Note: `title()` also capitalized the conjunction «и» (\"and\"), although in Russian book titles that's not how it's written. In Russian, titles are usually written like a sentence — with `capitalize()` — while `title()` is better suited to full names, city names and English headings.\n\n## The swapcase() method\n`s.swapcase()` **switches the case of every letter to the opposite**: uppercase letters become lowercase, lowercase ones become uppercase:\n\n```python\nprint(\"Hello World\".swapcase())     # hELLO wORLD\nprint(\"пРИВЕТ\".swapcase())          # Привет\nprint(\"PyThOn 3\".swapcase())        # pYtHoN 3\n```\n\nIts main practical use is fixing text typed with Caps Lock on. A person wanted to write «Привет, как дела?» (\"Hi, how are you?\"), but Caps Lock was on, and Shift made the first letter lowercase: the result was «пРИВЕТ, КАК ДЕЛА?». The `swapcase()` method puts everything back:\n\n```python\ntext = \"пРИВЕТ, КАК ДЕЛА?\"\nprint(text.swapcase())              # Привет, как дела?\n```\n\nApplying `swapcase()` twice to Russian or English text gives back the original string:\n\n```python\ns = \"Hello\"\nprint(s.swapcase().swapcase())      # Hello\n```\n\n## Method chaining\nEach case method returns a string, so you can immediately apply the next method to the result. This is called **method chaining**. The methods run from left to right:\n\n```python\nprint(\"ПрИвЕт\".lower().capitalize())   # Привет\nprint(\"hello\".upper().swapcase())      # hello\n```\n\nIn the first line, `lower()` first gave «привет», then `capitalize()` made «Привет». Actually, `capitalize()` lowercases the other letters by itself, so `lower()` is redundant here — but chains are useful when the methods do different jobs.\n\nYou can also call methods on slices and on individual characters — after all, those are strings too:\n\n```python\nword = \"программирование\"\nprint(word[:3].upper() + word[3:])       # ПРОграммирование\nprint(word[0].upper() + word[-1].upper())  # ПЕ\n```\n\nAnd of course, it's handy to call methods right inside f-strings:\n\n```python\nsurname = \"пушкин\"\nname = \"александр\"\nprint(f\"{surname.capitalize()} {name[0].upper()}.\")    # Пушкин А.\n```\n\n### Case methods and iterating over a string\nIn the lesson on iterating over a string you saw the `for ch in s` loop. Methods work on a single character too, so you can, for example, print each letter in both cases:\n\n```python\nfor ch in \"кот\":\n    print(ch.upper() + ch.lower(), end=\" \")\n# Кк Оо Тт\n```\n\n## No parentheses, no call\nAnother common mistake is forgetting the parentheses. Without parentheses the method **isn't called**: you get the method itself as an object, not the result of its work:\n\n```python\ns = \"abc\"\nprint(s.upper)      # <built-in method upper of str object at 0x...>\nprint(s.upper())    # ABC\n```\n\nIf instead of text you see `<built-in method ...>`, the parentheses were forgotten.\n\n## All five methods side by side\nSee how the same string changes under each method:\n\n```python\ns = \"пРиВеТ, мИр\"\nprint(s.lower())        # привет, мир\nprint(s.upper())        # ПРИВЕТ, МИР\nprint(s.capitalize())   # Привет, мир\nprint(s.title())        # Привет, Мир\nprint(s.swapcase())     # ПрИвЕт, МиР\n```\n\n- `lower()` — all letters lowercase;\n- `upper()` — all letters uppercase;\n- `capitalize()` — the first character of the string uppercase, the rest lowercase;\n- `title()` — the first letter of each word uppercase, the rest lowercase;\n- `swapcase()` — each letter switches to the opposite case.\n\n> Besides these five, there's the casefold() method — a \"stronger\" version of lower() for comparing texts in different languages (for example, it turns the German «ß» into «ss»). For Russian and English text it gives the same result as lower().\n\n## Common mistakes\n- **Expecting the string to change in place.** `s.upper()` without assignment changes nothing in `s`.\n- **Forgetting the parentheses.** `s.upper` is the method itself, not the result.\n- **Lowercasing only one side when searching.** `\"Python\" in text.lower()` will never find an uppercase letter.\n- **Mixing up capitalize() and title().** The first changes only the first letter of the string, the second the first letter of each word.\n- **Applying capitalize() to text with abbreviations** — «SQL» will turn into «sql». Use `s[0].upper() + s[1:]`.\n- **Passing arguments.** `s.upper(2)` raises a `TypeError`: the case methods take nothing.\n\n## Practical tips\n- Normalize input right after reading it: `answer = input().lower()`.\n- If it's important to keep the original form of the text for output, store the original in one variable and the normalized version in another.\n- For full names and city names use `title()`, for ordinary sentences `capitalize()`, for codes and abbreviations `upper()`.\n- The case methods don't touch digits and punctuation marks — you can apply them to any string.\n\n```python\noriginal = \"Привет, Мир\"\nkey = original.lower()\nprint(original)   # Привет, Мир\nprint(key)        # привет, мир\n```",
  "tasks": [
   {
    "q": "Read a line and print it entirely in uppercase: all letters must become capitals. Digits, spaces and punctuation marks stay as they are.\n\nInput:\nOne line — arbitrary text (Russian and/or Latin letters, digits, spaces, punctuation marks), 1 to 200 characters long.\n\nOutput:\nOne line — the same text with all letters in uppercase.",
    "method": "The upper() method returns a new string in which all letters are uppercase. Digits, spaces and punctuation marks don't change, because they have no case."
   },
   {
    "q": "Bring an email address to a uniform form: all letters must become lowercase.\n\nInput:\nOne line — an email address made of Latin letters, digits and the characters «@», «.», «_», «-», 3 to 100 characters long.\n\nOutput:\nOne line — the same address with all letters in lowercase.",
    "method": "Case doesn't matter in an email address, so addresses are customarily stored in lowercase. The lower() method converts all letters to lowercase and leaves other characters alone."
   },
   {
    "q": "Read a name typed in arbitrary case and print it correctly: the first letter uppercase, all the others lowercase.\n\nInput:\nOne line — a name as a single word (letters only, no spaces), 1 to 30 characters.\n\nOutput:\nOne line — this name with the first letter uppercase and the rest lowercase (for example, «иВАН» → «Иван»).",
    "method": "capitalize() makes the first character of the string uppercase and at the same time lowercases all the others. So «иВАН», «ИВАН» and «иван» all turn into «Иван»."
   },
   {
    "q": "Read a surname, first name and patronymic typed in arbitrary case and print them so that each word starts with an uppercase letter and the other letters are lowercase. A word may contain a hyphen (a double surname) — after a hyphen an uppercase letter is needed too.\n\nInput:\nOne line — three words (surname, first name, patronymic) separated by a single space.\n\nOutput:\nOne line — the same three words separated by a single space, each starting with an uppercase letter, the other letters lowercase.",
    "method": "title() makes the first letter of each word uppercase and lowercases the rest. For title(), a word is any continuous sequence of letters, so the letter after a hyphen also becomes uppercase."
   },
   {
    "q": "A text was typed with Caps Lock accidentally on: the case of all letters is mixed up. Fix it — switch the case of each letter to the opposite. Don't change other characters.\n\nInput:\nOne line — a text 1 to 200 characters long.\n\nOutput:\nOne line — the same text with the case of each letter switched to the opposite (uppercase letters became lowercase, lowercase became uppercase).",
    "method": "swapcase() switches the case of each letter to the opposite. Characters without case (digits, spaces, punctuation) stay as they are."
   },
   {
    "q": "Show how all five case methods work: print the input string transformed by each of them.\n\nInput:\nOne line — a text of several words (letters, spaces, punctuation marks), 1 to 100 characters long.\n\nOutput:\nFive lines — the result of applying the methods to the text in this order: lower(), upper(), capitalize(), title(), swapcase().\n\nExample: for the text «Война И МИР» the first line is «война и мир».",
    "method": "Each method returns a new string and doesn't change the original, so all five methods can be applied to the same variable s one after another."
   },
   {
    "q": "Check whether a word occurs in a text in two ways: first taking letter case into account, then ignoring case (when «PYTHON» and «python» are considered the same).\n\nInput:\nTwo lines: the first contains the text (1 to 200 characters), the second contains the word to search for (1 to 30 characters).\n\nOutput:\nTwo lines: the first contains True or False — whether the word occurs in the text spelled exactly the same way; the second contains True or False — whether the word occurs in the text ignoring case.",
    "method": "The in operator is case-sensitive, so the first check is simply word in text. To make the comparison case-independent, convert both strings to lowercase — both the text and the word you're looking for. If you lowercase only one side, uppercase letters won't be found."
   },
   {
    "q": "Format a signature: the surname with a capital letter, then a space, the first letter of the first name (uppercase) and a period. The surname and first name may be typed in any case.\n\nInput:\nTwo lines: the first contains the surname, the second contains the first name (each is one word of letters, 1 to 30 characters).\n\nOutput:\nOne line of the form «Фамилия И.» (Surname I.), for example «Пушкин А.»: the surname's first letter is uppercase, the rest lowercase.",
    "method": "capitalize() formats the surname. We take the first letter of the name by index, name[0] — it's a string too, so we can call upper() on it. It's convenient to assemble the result with an f-string with method calls inside the curly braces."
   },
   {
    "q": "Print each letter of a word twice: first uppercase, then lowercase. For example, «Кот» → «КкОоТт».\n\nInput:\nOne line — a word made of letters without spaces, 1 to 30 characters.\n\nOutput:\nOne line — for each letter of the word, in order, its uppercase and lowercase versions, with no spaces between them.",
    "method": "Iterate over the word with the loop for ch in word. Each character is a string of one letter, so it has the methods upper() and lower(). The parameter end=\"\" keeps print() from moving to a new line after each pair, and a final print() ends the line."
   },
   {
    "q": "Create an employee account from their first name and surname typed in any case. You need to print three lines: the login, the display name and the department code.\n\nInput:\nThree lines: the first contains the first name, the second contains the surname (each is one word of Latin letters, 2 to 20 characters), the third contains the department name (one word of Latin letters, at least 3 characters long).\n\nOutput:\nThree lines:\n«Логин: <первая буква имени><фамилия>» (Login: <first letter of first name><surname>) — all in lowercase;\n«Имя: <Фамилия> <Имя>» (Name: <Surname> <First name>) — each with a capital letter, the other letters lowercase;\n«Отдел: <первые три буквы отдела>» (Department: <first three letters of the department>) — in uppercase.",
    "method": "Build the login from the first letter of the name, name[0], and the surname, lowercasing both parts with the lower() method. For the display name capitalize() is suitable. The department code is the slice dept[:3] converted to uppercase. Methods can be called right inside the curly braces of an f-string."
   }
  ],
  "quiz": [
   {
    "q": "What does print(\"ПрИвЕт\".lower()) output?",
    "o": [
     "ПРИВЕТ",
     "привет",
     "Привет",
     "пРиВеТ"
    ],
    "e": "lower() converts all letters to lowercase."
   },
   {
    "q": "What does print(\"hello world\".title()) output?",
    "o": [
     "Hello world",
     "HELLO WORLD",
     "Hello World",
     "hello World"
    ],
    "e": "title() makes the first letter of each word uppercase."
   },
   {
    "q": "What does print(\"hello world\".capitalize()) output?",
    "o": [
     "Hello world",
     "Hello World",
     "HELLO WORLD",
     "hello world"
    ],
    "e": "capitalize() makes only the first character of the whole string uppercase and the rest lowercase."
   },
   {
    "q": "What does the code s = \"кот\", then s.upper(), then print(s) output?",
    "o": [
     "КОТ",
     "Кот",
     "кот",
     "An error"
    ],
    "e": "Strings are immutable: upper() returns a new string, and s doesn't change. The result wasn't stored."
   },
   {
    "q": "What does print(\"PyThOn\".swapcase()) output?",
    "o": [
     "python",
     "PYTHON",
     "Python",
     "pYtHoN"
    ],
    "e": "swapcase() switches the case of each letter to the opposite."
   },
   {
    "q": "What does print(\"я изучаю SQL\".capitalize()) output?",
    "o": [
     "Я изучаю SQL",
     "Я изучаю sql",
     "Я Изучаю Sql",
     "я изучаю SQL"
    ],
    "e": "capitalize() lowercases all letters except the first, so SQL becomes sql."
   },
   {
    "q": "What does print(\"санкт-петербург\".title()) output?",
    "o": [
     "Санкт-петербург",
     "Санкт-Петербург",
     "САНКТ-ПЕТЕРБУРГ",
     "санкт-Петербург"
    ],
    "e": "For title(), a hyphen separates words, so the letter after it is uppercase too."
   },
   {
    "q": "What does print(\"python\" in \"Я люблю Python\") output?",
    "o": [
     "True",
     "False",
     "None",
     "An error"
    ],
    "e": "in is case-sensitive: «python» and «Python» are different strings."
   },
   {
    "q": "What does print(\"Room 42!\".upper()) output?",
    "o": [
     "ROOM 42!",
     "Room 42!",
     "ROOM",
     "An error: the string contains digits"
    ],
    "e": "Case methods change only letters; digits and punctuation stay as they are."
   },
   {
    "q": "What does print(s.upper) (without parentheses) output when s = \"abc\"?",
    "o": [
     "ABC",
     "abc",
     "Text like <built-in method upper of str object ...>",
     "An empty string"
    ],
    "e": "Without parentheses the method isn't called: the method object itself is printed."
   }
  ]
 }
});
