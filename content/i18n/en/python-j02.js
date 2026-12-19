addTranslations("en", {
 "pyj-1-3": {
  "body": "\n## What this lesson is about\nIn the previous lessons we figured out what programming is, what source code is, and how the Python interpreter reads a program and executes it. We've already seen the smallest program — a single line with the command `print(\"text\")`. Now it's time to write your first real program, run it, learn the rules for writing code, learn to leave **comments** in code, and calmly deal with **errors**.\n\nIn this lesson:\n- the first program \"Hello, world!\" and a program of several lines;\n- how to run code in this app and how task checking works;\n- rules for writing code: letter case, parentheses, quotes, indentation, one command per line;\n- comments: what they are, how to write them and why they're needed;\n- errors: syntax errors, runtime errors and logic errors; how to read an error message.\n\nRead in order. You can copy any example with the ⧉ button in the corner of the code block. Below the examples, comments (lines starting with `#`) show what the program prints on the screen. You'll learn what a comment is in this very lesson.\n\n## The first program\nBy long-standing tradition, the first program in any language prints the phrase \"Hello, world!\" on the screen. In our course we print it in Russian — «Привет, мир!». In Python it takes one line:\n```python\nprint(\"Привет, мир!\")\n# Output:\n# Привет, мир!\n```\nLet's break it down:\n- `print` — the name of the command. The command displays on the screen whatever is given in its parentheses. Such commands in Python are called **functions**;\n- `(` and `)` — parentheses. They are required: the parentheses are what tell Python \"run this function\";\n- `\"Привет, мир!\"` — the text to print. Text in a program is called a **string** and is always written in **quotes**. What we pass to a function in the parentheses is called an **argument**.\n\nThe quotes themselves are not printed: they only show Python where the text starts and ends. Everything inside the quotes is printed exactly as written: with spaces, commas, uppercase and lowercase letters, digits and even emoji.\n\n### A program of several lines\nReal programs consist of many commands. Python executes them **from top to bottom, one at a time**: first the first line, then the second, then the third. Each call to `print()` prints its text on a **separate line**:\n```python\nprint(\"Меня зовут Python.\")\nprint(\"Я язык программирования.\")\nprint(\"Давай знакомиться!\")\n# Output:\n# Меня зовут Python.\n# Я язык программирования.\n# Давай знакомиться!\n```\n(«My name is Python.», «I am a programming language.», «Let's get acquainted!») If you swap the commands, the order of the output changes too — the computer doesn't rearrange anything on its own:\n```python\nprint(\"Давай знакомиться!\")\nprint(\"Меня зовут Python.\")\n# Output:\n# Давай знакомиться!\n# Меня зовут Python.\n```\nThat's how every program works: the interpreter takes the next line, executes it and moves on to the following one until the lines run out.\n\n### How to run code in this app\nYou don't need to install anything: Python is already built into the app and works without the internet.\n- Below the lesson theory there is a list of tasks. The **\"Solve\"** button opens the code editor.\n- Write the program in the editor. Sometimes there is already **starter code** — you can change it and add to it.\n- Click **\"Check solution\"**. The app will run the program on three examples.\n- For each example you'll see **\"Input\"**, **\"Expected output\"** and **\"Your output\"**. If all three match, the task is solved.\n- The **\"Reset code\"** button brings back the starter code if you get confused.\n\n> The first Python run may take a few seconds: the app is loading the interpreter. After that everything runs fast.\n\nThe check compares the output **exactly**, character by character. If you need to print `Привет, мир!`, then `привет, мир!`, `Привет мир!` or `Привет, мир` won't do. Only extra spaces at the very end of a line are forgiven. So read the \"Output:\" part of the statement carefully and copy the text accurately.\n\nIn this lesson's tasks the program doesn't receive anything from the user yet (data input comes later), so the statements say \"No input.\". Your task is to print exactly the text that is described.\n\n## Rules for writing code\nA person will understand a note with typos, but the interpreter won't. Every programming language has strict writing rules — **syntax**. If code isn't written according to the rules, Python won't even start running it. Here are the main rules you need right now.\n\n### Letter case matters\nPython distinguishes between uppercase and lowercase letters. `print`, `Print` and `PRINT` are three different words to it, and only one is correct — `print`, in lowercase:\n```python\nprint(\"Правильно\")\n# Output:\n# Правильно\n\nPrint(\"Неправильно\")\n# NameError: name 'Print' is not defined. Did you mean: 'print'?\n```\n(«Правильно» — \"Correct\", «Неправильно» — \"Incorrect\".) Command names are written in **Latin** letters. A sneaky mistake: the Cyrillic letter «р» looks exactly like the Latin \"p\". If you type `рrint` with a Cyrillic «р», Python won't recognize the word. If the code \"looks correct\" but doesn't work, check your keyboard layout.\n\n### Parentheses are required and must come in pairs\nA function name is always followed by parentheses, and every opening parenthesis must be closed:\n```python\nprint(\"Скобки на месте\")\n# Output:\n# Скобки на месте\n```\nWithout parentheses, or without the closing one, you get an error. A space between `print` and the parenthesis is allowed, but nobody writes it that way: the convention is `print(\"...\")`, with no space.\n\n### Quotes: the same at the beginning and at the end\nText is enclosed in double `\"...\"` or single `'...'` quotes. They work the same way; the main thing is to open and close a string with the **same** kind of quote:\n```python\nprint(\"Двойные кавычки\")\nprint('Одинарные кавычки')\n# Output:\n# Двойные кавычки\n# Одинарные кавычки\n```\nA handy rule: if you need an apostrophe inside the text, use double quotes outside; if you need double quotes inside, use single quotes outside:\n```python\nprint(\"It's Python\")\nprint('Он сказал: \"Привет!\"')\n# Output:\n# It's Python\n# Он сказал: \"Привет!\"\n```\nUse ordinary straight quotes `\"` from the keyboard. Python doesn't treat guillemets `«»` or the curly \"smart\" quotes from word processors as quotes: you can write them inside a string, but you can't use them to delimit a string.\n\n### One command — one line\nEach command is written on its own line. Two commands on one line without a separator is an error:\n```python\nprint(\"Раз\")print(\"Два\")\n# SyntaxError: invalid syntax\n```\nThe correct way:\n```python\nprint(\"Раз\")\nprint(\"Два\")\n# Output:\n# Раз\n# Два\n```\n(Technically, commands can be separated with a semicolon `;`, but almost nobody writes that way: it makes the code harder to read.)\n\n### No extra spaces at the beginning of a line\nSpaces at the **beginning** of a line have a special meaning in Python — they are **indentation**, and it's needed only in special places in a program, which we'll study later. For now, all commands are written **at the very beginning of the line**:\n```python\n print(\"Лишний пробел в начале\")\n# IndentationError: unexpected indent\n```\n**Blank lines** between commands, on the other hand, are allowed and don't affect anything. They are used to separate parts of a program so the code is easier to read:\n```python\nprint(\"Часть 1\")\n\nprint(\"Часть 2\")\n# Output:\n# Часть 1\n# Часть 2\n```\nNote: a blank line in the code does **not** create a blank line in the output — it is simply skipped.\n\n### Style: code is written for people\nCode is read much more often than it is written: by yourself a month later, by your colleagues, by reviewers. That's why Python has generally accepted style guidelines, called **PEP 8**. What matters from them right now:\n- write `print(\"text\")` without a space before the parenthesis;\n- don't make lines too long (roughly up to 79 characters);\n- separate the logical parts of a program with one blank line;\n- write comments that are clear and to the point.\n\n## Comments\nA **comment** is text in a program that the interpreter **skips**. A comment starts with the hash sign `#` and runs to the end of the line. Python doesn't execute it: comments are written for people.\n```python\n# This program greets the user\nprint(\"Привет!\")\n# Output:\n# Привет!\n```\n\n### A comment at the end of a line\nA comment can also go after a command on the same line. Python executes the command and skips everything after `#`. According to PEP 8, put two spaces before such a `#`:\n```python\nprint(\"Доброе утро!\")  # greeting\n# Output:\n# Доброе утро!\n```\n\n### \"Turning off\" a line of code\nA comment is often used to temporarily disable a command without deleting it. This is called \"commenting out\" a line:\n```python\nprint(\"Эта строка выполнится\")\n# print(\"А эта нет\")\nprint(\"И эта выполнится\")\n# Output:\n# Эта строка выполнится\n# И эта выполнится\n```\n(«This line will run», «But this one won't», «And this one will run».) To bring the line back, just remove the `#` at its beginning — \"uncomment\" it. Don't forget to remove the space after the hash too, otherwise you'll get an extra indent and an `IndentationError`.\n\n### A hash inside quotes is not a comment\nIf `#` is **inside quotes**, it's an ordinary text character:\n```python\nprint(\"Задача #1\")  # but this one is a comment\n# Output:\n# Задача #1\n```\n\n### How to write good comments\n- Explain **why**, don't retell the code. The comment `# print the text` above `print(\"...\")` is useless — that's obvious anyway.\n- Write briefly and correctly, usually in one sentence.\n- If the code has changed, update the comment too. An outdated comment is worse than none.\n- At the beginning of a program it's useful to write in a line or two what it does.\n\nIn all the examples in this course, the `# Output:` lines are comments too. If you copy an example, they won't break anything.\n\n## Errors in programming\nEveryone makes mistakes — beginners and experienced developers alike. An error in a program is called a **bug**, and finding and fixing errors is called **debugging**. The important thing is not to be afraid of errors but to be able to **read** them: Python almost always tells you exactly what's wrong and where.\n\nThere are three kinds of errors.\n\n### 1. Syntax errors\nThe code is not written according to the rules of the language. The interpreter finds such an error **before** running and doesn't execute a single line of the program — not even the correct lines above the error. The most common causes are quotes and parentheses:\n```python\nprint(\"Привет)\n# SyntaxError: unterminated string literal (detected at line 1)\n```\n`unterminated string literal` — \"unclosed string\": the closing quote is missing.\n```python\nprint(\"Привет\"\n# SyntaxError: '(' was never closed\n```\n`'(' was never closed` — \"the parenthesis ( was never closed\".\n```python\nprint \"Привет\"\n# SyntaxError: Missing parentheses in call to 'print'. Did you mean print(...)?\n```\n\"Missing parentheses in call to print\". Python even suggests the correct form.\n```python\n print(\"Привет\")\n# IndentationError: unexpected indent\n```\n`unexpected indent` — remove the spaces at the beginning of the line. `IndentationError` is a kind of syntax error.\n\n### 2. Runtime errors\nThe code is written correctly, Python started executing it, but on some line it couldn't continue. The lines **before** it will run, and the program stops at the faulty one. The most common such error among beginners is `NameError`, \"unknown name\":\n```python\nprint(\"Начало\")\npritn(\"Середина\")\nprint(\"Конец\")\n# Output:\n# Начало\n# NameError: name 'pritn' is not defined. Did you mean: 'print'?\n```\n`is not defined` — Python doesn't know the word `pritn`. It even gives a hint: `Did you mean: 'print'?`. Other causes of `NameError`: a capital letter (`Print`), a Cyrillic letter in the word, or forgotten quotes:\n```python\nprint(Привет)\n# NameError: name 'Привет' is not defined\n```\nWithout quotes, Python treats `Привет` not as text but as the name of something it doesn't know.\n\n### 3. Logic errors\nThe trickiest kind: the program runs without any messages but does **the wrong thing**. For example, it prints lines in the wrong order, with a typo in the text, or with an extra character. Python can't help here — it doesn't know what you wanted. Comparing the \"Expected output\" and \"Your output\" in the check helps you find such an error:\n```python\nprint(\"Пока!\")\nprint(\"Привет!\")\n# Output:\n# Пока!\n# Привет!\n# No error, but the order is clearly mixed up.\n```\n(«Пока!» — \"Bye!\", «Привет!» — \"Hi!\".)\n\n### How to read an error message\nThe full message (called a **traceback**) looks like this:\n```text\nTraceback (most recent call last):\n  File \"main.py\", line 2, in <module>\n    pritn(\"Середина\")\nNameError: name 'pritn' is not defined. Did you mean: 'print'?\n```\n- `line 2` — the number of the line with the error;\n- below it, the line of code itself is shown, sometimes with `^` marks pointing to the problem spot;\n- **the last line is the most important**: the type of error and a short explanation.\n\nThe messages are in English, they contain few words, and those words repeat. A useful mini-glossary: `error`, `line`, `not defined`, `never closed`, `unexpected`, `invalid` (not allowed), `missing`, `Did you mean` — the last line almost always combines a few of these.\n\n### What to do when you get an error\n- Don't panic: an error is a hint, not a verdict.\n- Read the **last line** of the message: what type of error is it?\n- Find the **line number** and look at that line (and for a syntax error, also at the line above it).\n- Go through the checklist: quotes, parentheses, spelling of `print`, letter case, keyboard layout, extra spaces at the beginning.\n- Fix **one** error and run again. Often one error hides the next.\n\n> If the program runs but the check fails, it's a logic error. Compare the expected output and yours letter by letter.\n\n## Lesson summary\n- The first program is `print(\"Привет, мир!\")`. The `print()` function prints what is in the parentheses; text is written in quotes.\n- Commands run from top to bottom; each `print()` prints a separate line.\n- Rules: `print` in lowercase Latin letters, paired parentheses, matching quotes, one command per line, no spaces at the beginning of a line. Blank lines in code are allowed.\n- `#` starts a comment — a note for people; it can also be used to temporarily disable a line. Inside quotes, `#` is an ordinary character.\n- Errors can be syntax errors (`SyntaxError`, `IndentationError`), runtime errors (`NameError`) and logic errors (wrong output).\n- Read the last line of the error message and the line number, and fix one error at a time.\n",
  "tasks": [
   {
    "q": "Write your first program: print the phrase Привет, мир! (\"Hello, world!\") on the screen.\n\nInput:\nNo input.\n\nOutput:\nOne line: Привет, мир! — with a capital «П», a comma after the word «Привет», a space, the word «мир» and an exclamation mark.",
    "method": "Text is printed with the print function; the text itself is written in quotes inside the parentheses: print(\"Привет, мир!\"). The quotes don't appear on the screen. The check compares the output exactly, so the comma, the space, the exclamation mark and the capital letter all matter.",
    "starter": "# Write your program below\n"
   },
   {
    "q": "Print two lines: first Меня зовут Python, then Я язык программирования.\n\nInput:\nNo input.\n\nOutput:\nTwo lines:\nМеня зовут Python\nЯ язык программирования\n(\"My name is Python\", \"I am a programming language\")\nNo periods at the ends of the lines.",
    "method": "Each print call prints one line. You need two print calls, one under the other. The program runs from top to bottom, so the text from the first command is printed first."
   },
   {
    "q": "Print three morning steps — each on a separate line, strictly in the given order: Проснуться, Умыться, Позавтракать.\n\nInput:\nNo input.\n\nOutput:\nThree lines:\nПроснуться\nУмыться\nПозавтракать\n(Wake up / Wash up / Have breakfast)",
    "method": "Three lines of output — three print commands. The order of the commands in the code determines the order of the lines on the screen: the interpreter executes them from top to bottom."
   },
   {
    "q": "The starter code has a typo: pritn is written instead of print, so the program crashes with a NameError. Fix it so that the program prints two lines.\n\nInput:\nNo input.\n\nOutput:\nTwo lines:\nКод запущен\nОшибка исправлена\n(\"Code started\", \"Error fixed\")",
    "method": "The message NameError: name 'pritn' is not defined. Did you mean: 'print'? says directly that Python doesn't know the word pritn and suggests print. Fix the typo in the second line, and the program will work. Note that the first line managed to run before the error, because NameError is a runtime error."
   },
   {
    "q": "The starter code has two syntax errors: in one line a quote isn't closed, in the other a parenthesis. Fix them.\n\nInput:\nNo input.\n\nOutput:\nTwo lines:\nКавычки парные\nСкобки парные\n(\"Quotes are paired\", \"Parentheses are paired\")",
    "method": "With a syntax error, Python doesn't execute a single line. The message unterminated string literal means an unclosed string — add the closing quote before the parenthesis. The message '(' was never closed means an unclosed parenthesis — add ) at the end of the line. Fix one error at a time and run again."
   },
   {
    "q": "The starter code has three formatting errors: the word Print is written with a capital letter, one command has an extra space in front of it, and another line contains two commands in a row. Fix the code so that it prints four lines.\n\nInput:\nNo input.\n\nOutput:\nFour lines:\nПравило 1\nПравило 2\nПравило 3\nПравило 4\n(\"Rule 1\" … \"Rule 4\")",
    "method": "Python is case-sensitive, so Print must be replaced with print. A space at the beginning of a line causes IndentationError: unexpected indent — remove it. Two commands on one line give SyntaxError: invalid syntax — move the second command to a new line. Each command is written on its own line, starting at the very beginning."
   },
   {
    "q": "In the starter code some lines are commented out. Uncomment the right lines (remove the # and the space after it) so that the program prints exactly the three lines shown below. Leave the line with the word Лишнее (\"Extra\") commented out.\n\nInput:\nNo input.\n\nOutput:\nThree lines:\nЗавтрак\nОбед\nУжин\n(Breakfast / Lunch / Dinner)",
    "method": "A line starting with # is a comment; Python skips it. To bring a command back, delete the # and the space after it, otherwise a space remains at the beginning of the line and you'll get an IndentationError. The header comment \"# Daily schedule\" can stay — it doesn't print anything.",
    "starter": "# Daily schedule\n# print(\"Завтрак\")\n# print(\"Обед\")\n# print(\"Лишнее\")\n# print(\"Ужин\")\n"
   },
   {
    "q": "Print lines that contain the hash sign, and add at least one comment to the program. The comment must not appear in the output.\n\nInput:\nNo input.\n\nOutput:\nTwo lines:\nЗадача #1\nЦвет: #FF0000\n(\"Task #1\", \"Color: #FF0000\")",
    "method": "Inside quotes the hash is an ordinary text character, so print(\"Задача #1\") prints it. But # outside quotes starts a comment, which Python skips. You can put the comment on a separate line or at the end of a line with a command."
   },
   {
    "q": "A logic error: the starter code runs without error messages, but prints the lines in the wrong order and with a typo. Fix it so that the output matches the required one.\n\nInput:\nNo input.\n\nOutput:\nThree lines:\nНачинаем урок\nПишем код\nПроверяем результат\n(\"Starting the lesson\", \"Writing code\", \"Checking the result\")",
    "method": "Python doesn't report logic errors — it doesn't know what you wanted. Compare the expected output and yours line by line: the lines are swapped, and the word «результат» has a typo. Swap the commands and fix the text."
   },
   {
    "q": "Print a five-line programmer's business card. Print the text with an apostrophe in double quotes, and the text with double quotes in single quotes. Add a comment at the beginning of the program saying what it does.\n\nInput:\nNo input.\n\nOutput:\nFive lines:\n==========\nOffline Programmer\nIt's my first program\nЯзык: \"Python\"\n==========\n(«Язык» means \"Language\".)",
    "method": "Each line of output is a separate print. The apostrophe in It's doesn't conflict with double quotes outside, and the double quotes around Python don't conflict with single quotes outside. If you use the same kind of quotes, the string ends too early and you get a SyntaxError. Print the line of ten = signs as ordinary text."
   }
  ],
  "quiz": [
   {
    "q": "What does the program print(\"Привет, мир!\") print?",
    "o": [
     "\"Привет, мир!\"",
     "Привет, мир!",
     "print Привет, мир!",
     "Nothing, another command is needed"
    ],
    "e": "Quotes only mark the boundaries of the text and are not printed on the screen."
   },
   {
    "q": "In what order does Python execute a program's commands?",
    "o": [
     "In random order",
     "From bottom to top",
     "From top to bottom, one line at a time",
     "All lines at the same time"
    ],
    "e": "The interpreter executes the lines one after another, from top to bottom."
   },
   {
    "q": "Which line is correct?",
    "o": [
     "Print(\"Привет\")",
     "print \"Привет\"",
     "PRINT(\"Привет\")",
     "print(\"Привет\")"
    ],
    "e": "The function name is written in lowercase Latin letters, and the argument goes in parentheses."
   },
   {
    "q": "What happens to the line # print(\"Привет\")?",
    "o": [
     "Python skips it: it's a comment",
     "Привет is printed",
     "# Привет is printed",
     "An error occurs"
    ],
    "e": "Everything after # outside quotes is a comment; the interpreter doesn't execute it."
   },
   {
    "q": "What does print(\"Задача #5\") print?",
    "o": [
     "Задача",
     "Nothing",
     "Задача #5",
     "An error"
    ],
    "e": "Inside quotes, # is an ordinary character, not the start of a comment."
   },
   {
    "q": "The program print(\"Привет) gives SyntaxError: unterminated string literal. What's wrong?",
    "o": [
     "A typo in the word print",
     "A quote isn't closed",
     "A parenthesis isn't closed",
     "An extra space at the beginning"
    ],
    "e": "unterminated string literal means \"unclosed string\": there is no closing quote."
   },
   {
    "q": "What error does the line pritn(\"Hi\") cause?",
    "o": [
     "SyntaxError",
     "IndentationError",
     "None",
     "NameError"
    ],
    "e": "Python doesn't know the name pritn — that's NameError: name 'pritn' is not defined."
   },
   {
    "q": "What does IndentationError: unexpected indent mean?",
    "o": [
     "There is an extra indent (spaces) at the beginning of a line",
     "A parenthesis isn't closed",
     "An unknown name",
     "The line is too long"
    ],
    "e": "unexpected indent means an indent where none was expected. For now, all commands are written from the beginning of the line."
   },
   {
    "q": "A program runs without error messages but prints lines in the wrong order. What is this kind of error called?",
    "o": [
     "A syntax error",
     "NameError",
     "A logic error",
     "An interpreter error"
    ],
    "e": "A logic error: the code is correct according to the rules of the language but does the wrong thing."
   },
   {
    "q": "A program has three lines; the second has a syntax error (an unclosed parenthesis). What will be printed?",
    "o": [
     "The first line, then an error message",
     "Nothing, only an error message",
     "The first and third lines",
     "All three lines"
    ],
    "e": "Python finds a syntax error before running, so not a single line is executed."
   }
  ]
 },
 "pyj-2-1": {
  "body": "\n## What this lesson is about\nIn the previous lesson you wrote your first program and learned the main rule: `print(\"text\")` displays text on the screen, and each call to `print()` starts a new line. But `print()` can do much more. In the tasks, output is checked character for character, so it's important to control it precisely: where to put a space, what to separate values with, when to move to a new line, how to print a quote or a backslash.\n\nIn this lesson:\n- how the `print()` function works and what it does \"behind the scenes\";\n- how to print several values with one `print()`, and how to print a blank line;\n- the `sep` parameter — the separator between values;\n- the `end` parameter — what is printed at the end;\n- escaping: the special characters `\\n`, `\\t`, `\\\"`, `\\'`, `\\\\`.\n\n## The print() function\n`print()` is a built-in Python function. Built-in means it's available right away; you don't need to import anything. It takes whatever is passed to it in the parentheses (the **arguments**), converts it to text and displays it on the screen, and at the end moves to a new line.\n```python\nprint(\"Учу Python\")\nprint(\"Шаг за шагом\")\n# Output:\n# Учу Python\n# Шаг за шагом\n```\n(«I'm learning Python», «Step by step».) Each `print()` is a separate command, so two commands give two lines.\n\n### An empty print()\nIf you call `print()` without arguments, it prints a **blank line**. This is used to put space between parts of the output:\n```python\nprint(\"Глава 1\")\nprint()\nprint(\"Текст главы\")\n# Output:\n# Глава 1\n#\n# Текст главы\n```\n(«Chapter 1», «Chapter text».) Remember: a blank line **in the code** prints nothing, while an empty `print()` prints a blank line **on the screen**.\n\n### Numbers in print()\nBesides text, `print()` can print numbers. Numbers are written **without quotes**:\n```python\nprint(2026)\nprint(-15)\nprint(3.5)\n# Output:\n# 2026\n# -15\n# 3.5\n```\nThe fractional part is separated by a **dot**, not a comma: `3.5`, not `3,5`. A number in quotes is already text that just happens to consist of digits: `print(\"2026\")` prints the same `2026`. The difference between numbers and text will become important later, when we start doing things with them. Numbers get their own block of the course.\n\n## Printing several values\nYou can pass **several values separated by commas** to `print()`. Python prints them **on one line** and puts **one space** between them by itself:\n```python\nprint(\"Я\", \"учу\", \"Python\")\nprint(\"Год:\", 2026)\nprint(1, 2, 3, 4, 5)\n# Output:\n# Я учу Python\n# Год: 2026\n# 1 2 3 4 5\n```\n(«Год» means \"Year\".) The values can be different: text and numbers mixed together. There can be any number of values.\n\n### A common mistake: an extra space\nSince Python adds the space itself, you don't need to write a space inside the quotes — otherwise there will be two spaces:\n```python\nprint(\"Год: \", 2026)\n# Output (two spaces after the colon):\n# Год:  2026\n```\nAnother trap: no space is needed before a punctuation mark, but `print()` will add one:\n```python\nprint(\"Привет\", \"!\")\n# Output:\n# Привет !\n```\nIn that case either write the whole text as one string, `print(\"Привет!\")`, or use the `sep` parameter described below.\n\n### A comma in code and a comma in text\nA comma **between** values is part of the code: it separates the arguments and is not printed. A comma **inside** quotes is an ordinary text character:\n```python\nprint(\"Раз, два\", \"три\")\n# Output:\n# Раз, два три\n```\n\n## The sep separator\nThe space between values is the value of the **`sep`** parameter (short for separator). By default `sep=\" \"`, but you can replace it with any text. The parameter is written **at the end**, after all the values, as `sep=\"...\"`:\n```python\nprint(18, 12, 2026, sep=\".\")\nprint(\"a\", \"b\", \"c\", sep=\", \")\nprint(\"user\", \"mail.ru\", sep=\"@\")\nprint(\"Py\", \"thon\", sep=\"\")\nprint(\"красный\", \"жёлтый\", \"зелёный\", sep=\" -> \")\n# Output:\n# 18.12.2026\n# a, b, c\n# user@mail.ru\n# Python\n# красный -> жёлтый -> зелёный\n```\n(«красный», «жёлтый», «зелёный» — red, yellow, green.) How `sep` works:\n- it is inserted **only between** values — not before the first one and not after the last;\n- `sep=\"\"` (empty quotes) glues the values together with no spaces;\n- if there's only one value, `sep` has no effect: `print(5, sep=\"-\")` prints just `5`;\n- the separator can be long: `sep=\" | \"`, `sep=\" и \"`.\n\n```python\nprint(\"Имя\", \"Город\", \"Возраст\", sep=\" | \")\nprint(\"Анна\", \"Казань\", 25, sep=\" | \")\n# Output:\n# Имя | Город | Возраст\n# Анна | Казань | 25\n```\n(«Имя | Город | Возраст» — Name | City | Age.)\n\n### Common mistakes with sep\n- `sep` is written **after** all the values. `print(sep=\"-\", 1, 2)` is a `SyntaxError`.\n- The word `sep` is written in lowercase, followed by an `=` sign and text in quotes.\n- `sep` applies only to one `print()`. The next `print()` uses a space again.\n\n## The line ending: end\nAfter all the values, `print()` prints one more thing — the value of the **`end`** parameter. By default it's a move to a new line. That's exactly why every `print()` starts a new line. If you change `end`, the next `print()` continues the output **on the same line**:\n```python\nprint(\"Загрузка\", end=\"\")\nprint(\"...\", end=\"\")\nprint(\" готово!\")\n# Output:\n# Загрузка... готово!\n```\n```python\nprint(1, end=\" \")\nprint(2, end=\" \")\nprint(3)\n# Output:\n# 1 2 3\n```\n```python\nprint(\"3\", end=\"... \")\nprint(\"2\", end=\"... \")\nprint(\"1\", end=\"... \")\nprint(\"Пуск!\")\n# Output:\n# 3... 2... 1... Пуск!\n```\n(«Загрузка... готово!» — \"Loading... done!\", «Пуск!» — \"Launch!\".) Note the last `print()` in each example: it has the normal `end`, so the line is finished with a move to a new line. A good habit is to end your output with an ordinary `print()`.\n\n### end with an exclamation mark and other characters\n`end` can be any text. For example, you can add a character at the end of a line:\n```python\nprint(\"Внимание\", end=\"!\\n\")\nprint(\"Готово\", end=\".\\n\")\n# Output:\n# Внимание!\n# Готово.\n```\nHere `\\n` is the special \"new line\" character. It's needed so that after the character we still move to a new line. More about such characters in the section on escaping.\n\n### sep and end together\nBoth parameters can be given in one `print()`, in any order, but after all the values:\n```python\nprint(1, 2, 3, sep=\"-\", end=\"!\\n\")\nprint(\"a\", \"b\", sep=\"\", end=\" \")\nprint(\"c\")\n# Output:\n# 1-2-3!\n# ab c\n```\nDon't mix them up: `sep` goes **between** values, `end` goes **after** all the values.\n\n## Escaping characters\nInside a string, the backslash `\\` is a special character. It \"escapes\" the character that follows it: together they mean something special. Such pairs are called **escape sequences** (the character \"escapes\" from its usual meaning).\n\nThe main ones:\n- `\\n` — line break (new line);\n- `\\t` — tab, a wide indent;\n- `\\\"` — a double quote inside a string in double quotes;\n- `\\'` — a single quote inside a string in single quotes;\n- `\\\\` — the backslash itself.\n\n### \\n — new line\n`\\n` is written as two characters, but is printed as **a move to a new line**:\n```python\nprint(\"Первая\\nВторая\\nТретья\")\n# Output:\n# Первая\n# Вторая\n# Третья\n```\nWith `sep=\"\\n\"` you can print each value on a separate line with a single `print()`:\n```python\nprint(\"яблоко\", \"груша\", \"слива\", sep=\"\\n\")\n# Output:\n# яблоко\n# груша\n# слива\n```\n(apple, pear, plum.) Two `\\n` in a row give a blank line: `print(\"A\\n\\nB\")` prints `A`, a blank line and `B`.\n\n### \\t — tab\n`\\t` inserts a wide indent. It's handy for aligning data into columns:\n```python\nprint(\"Товар\\tЦена\")\nprint(\"Хлеб\\t45\")\nprint(\"Сыр\\t230\")\n# Output:\n# Товар   Цена\n# Хлеб    45\n# Сыр     230\n```\n(Item / Price, Bread, Cheese.) On the screen a tab looks like several spaces, but it's **one** character, and the task checker distinguishes it from spaces.\n\n### Quotes inside a string\nYou already know the way from the previous lesson: use the other kind of quotes outside. The second way is to escape the quote:\n```python\nprint(\"Он сказал: \\\"Привет!\\\"\")\nprint('It\\'s Python')\nprint(\"It's Python\")\n# Output:\n# Он сказал: \"Привет!\"\n# It's Python\n# It's Python\n```\nWithout escaping, Python would decide that the string ended at the second quote and raise a `SyntaxError`.\n\n### \\\\ — the backslash\nTo print the backslash itself, double it:\n```python\nprint(\"C:\\\\Users\\\\Anna\")\nprint(\"Смайлик: \\\\_(o_o)_/\")\n# Output:\n# C:\\Users\\Anna\n# Смайлик: \\_(o_o)_/\n```\nThis is especially important in Windows file paths. Look what happens if you forget:\n```python\nprint(\"C:\\new\")\n# Output:\n# C:\n# ew\n```\nPython saw `\\n` and made a line break. There's no error message — it's a logic error, and it's not easy to find.\n\n### Raw strings r\"...\"\nIf a string has many backslashes, you can put the letter `r` (raw) before the quote. In such a string `\\` escapes nothing and is printed as is:\n```python\nprint(r\"C:\\new\\test\")\n# Output:\n# C:\\new\\test\n```\nIn a raw string, `\\n` is just two characters, not a line break.\n\n### Unknown sequences\nIf `\\` is followed by a character that has no special meaning (for example, `\\d`), Python prints it as is but shows the warning `SyntaxWarning: invalid escape sequence`. Don't rely on this: if you need a backslash, write `\\\\` or use a raw string.\n\n## Summary: how to build the output you need\n- Several values on one line separated by spaces — `print(a, b, c)`.\n- Without spaces — `sep=\"\"`; with a different character — `sep=\".\"`, `sep=\", \"`.\n- Each value on its own line — `sep=\"\\n\"` or several `print()` calls.\n- Continue a line with the next `print()` — `end=\"\"` or `end=\" \"`.\n- A blank line — `print()` or `\\n\\n` inside the text.\n- Quotes inside — the other kind of quotes outside, or `\\\"`; a backslash — `\\\\`.\n\n## Lesson summary\n- `print()` prints its arguments, converting them to text, and at the end moves to a new line. An empty `print()` prints a blank line.\n- Text is written in quotes, numbers without quotes, with a dot for the fractional part.\n- Several values separated by commas are printed on one line, with one space between them.\n- `sep` sets the separator between values, `end` sets what is printed at the end. Both are written after all the values.\n- A backslash starts an escape sequence: `\\n`, `\\t`, `\\\"`, `\\'`, `\\\\`. The letter `r` before a string turns escaping off.\n",
  "tasks": [
   {
    "q": "Print the phrase Я учу Python (\"I'm learning Python\") with a single print call, passing it the three words as separate values separated by commas.\n\nInput:\nNo input.\n\nOutput:\nOne line: Я учу Python — three words separated by one space.",
    "method": "If you pass several comma-separated values to print, Python prints them on one line and puts one space between them by itself. So you don't need spaces inside the quotes."
   },
   {
    "q": "Print two lines with text and a number. Write the numbers without quotes and pass them as a separate value after a comma.\n\nInput:\nNo input.\n\nOutput:\nTwo lines:\nГод: 2026\nТемпература: -3.5\n(\"Year: 2026\", \"Temperature: -3.5\")\nExactly one space between the colon and the number.",
    "method": "print(\"Год:\", 2026) prints the text, a space and the number. print adds the space itself, so you don't need a space inside the quotes after the colon — otherwise there will be two. The fractional part is written with a dot."
   },
   {
    "q": "Print the date 18.12.2026 with one print, passing the three numbers 18, 12 and 2026 as separate values and setting a suitable separator sep.\n\nInput:\nNo input.\n\nOutput:\nOne line: 18.12.2026",
    "method": "The sep parameter sets the text between values. sep=\".\" puts a dot instead of a space. No separator is added before the first value or after the last one."
   },
   {
    "q": "Assemble an email address and a word from parts, using one print per line: the first line from the values anna and mail.ru with the separator @, the second from the values Py, th and on, glued together without spaces.\n\nInput:\nNo input.\n\nOutput:\nTwo lines:\nanna@mail.ru\nPython",
    "method": "sep=\"@\" inserts @ between the values. sep=\"\" (empty quotes) glues the values together. Each sep works only in its own print."
   },
   {
    "q": "Print a shopping list — each item on a separate line — but use only ONE print call: pass three values and a separator that breaks the line.\n\nInput:\nNo input.\n\nOutput:\nThree lines:\nхлеб\nмолоко\nсыр\n(bread / milk / cheese)",
    "method": "The special character \\n means a line break. If you make it the separator, sep=\"\\n\", each value ends up on its own line."
   },
   {
    "q": "Print a countdown on one line using four print calls: the first three print 3, 2 and 1 without moving to a new line, and the fourth prints Пуск! (\"Launch!\")\n\nInput:\nNo input.\n\nOutput:\nOne line: 3... 2... 1... Пуск!\nAfter each number there are three dots and one space.",
    "method": "The end parameter sets what is printed after the values. By default it's a line break; if you replace it with \"... \", the next print continues the same line. Leave the last print ordinary so that the line is finished."
   },
   {
    "q": "Print two lines, using both the sep and end parameters in the first print. The first line is the numbers 1, 2, 3 separated by hyphens with an exclamation mark at the end. The second is the word Готово (\"Done\").\n\nInput:\nNo input.\n\nOutput:\nTwo lines:\n1-2-3!\nГотово",
    "method": "sep=\"-\" puts hyphens between the numbers, and end=\"!\\n\" prints an exclamation mark and breaks the line. If you write end=\"!\" without \\n, the word Готово ends up on the same line."
   },
   {
    "q": "Print a quote with double quotes and a phrase with an apostrophe. In the first line use double quotes outside and escape the inner ones: \\\". In the second, use single quotes outside and an escaped apostrophe: \\'.\n\nInput:\nNo input.\n\nOutput:\nTwo lines:\nОн сказал: \"Учи Python!\"\nIt's easy\n(«Он сказал: \"Учи Python!\"» — He said: \"Learn Python!\")",
    "method": "A backslash before a quote tells Python: this is a text character, not the end of the string. \\\" inside double quotes and \\' inside single quotes are printed as ordinary quotes."
   },
   {
    "q": "Print a small three-row table with one print. Within a row, separate the columns with a tab \\t, and separate the rows of the table with a line break \\n.\n\nInput:\nNo input.\n\nOutput:\nThree lines, each with two columns separated by one tab character:\nТовар<TAB>Цена\nХлеб<TAB>45\nСыр<TAB>230\n(Item / Price, Bread, Cheese.) Here <TAB> stands for the tab character, not text.",
    "method": "\\t is a single tab character, \\n is a line break. On the screen a tab looks like several spaces, but the checker distinguishes it from spaces, so you can't replace it with spaces."
   },
   {
    "q": "Print a Windows file path and a caption for it. Get the backslash in the first line by doubling it, \\\\, and in the second line use a raw string r\"...\". Then print a blank line and the line Конец (\"The end\").\n\nInput:\nNo input.\n\nOutput:\nFour lines:\nC:\\Users\\new\\test.txt\nr-строка: C:\\temp\\new\n(blank line)\nКонец\n(«r-строка» means \"r-string\".)",
    "method": "In an ordinary string \\n is a line break, so the path C:\\new would be split. Doubling \\\\ prints a single backslash. In a raw string r\"...\" escaping is turned off, and \\ is printed as is. An empty print() prints a blank line."
   }
  ],
  "quiz": [
   {
    "q": "What does print(\"Я\", \"учу\", \"Python\") print?",
    "o": [
     "ЯучуPython",
     "Я учу Python",
     "Я, учу, Python",
     "\"Я\" \"учу\" \"Python\""
    ],
    "e": "Comma-separated values are printed on one line, separated by one space."
   },
   {
    "q": "What does print(\"Итог: \", 5) print?",
    "o": [
     "Итог: 5",
     "Итог:5",
     "Итог:  5 (two spaces)",
     "An error"
    ],
    "e": "One space inside the quotes and another one that print puts between the values."
   },
   {
    "q": "What does print() without arguments do?",
    "o": [
     "Prints a blank line",
     "Does nothing",
     "Raises an error",
     "Prints the word None"
    ],
    "e": "An empty print() prints only end, that is, a line break — which gives a blank line."
   },
   {
    "q": "What does print(1, 2, 3, sep=\"\") print?",
    "o": [
     "1 2 3",
     "1, 2, 3",
     "6",
     "123"
    ],
    "e": "sep=\"\" glues the values together with no separator."
   },
   {
    "q": "Where is the value of sep inserted?",
    "o": [
     "Before each value",
     "Only between values",
     "After each value",
     "Only at the end of the line"
    ],
    "e": "The separator goes only between values, not at the beginning or at the end."
   },
   {
    "q": "What does code of two lines, print(\"A\", end=\"\") and print(\"B\"), print?",
    "o": [
     "AB",
     "A B",
     "A and B on different lines",
     "An error"
    ],
    "e": "end=\"\" cancels the line break, and B is printed right after A."
   },
   {
    "q": "What is the default value of end?",
    "o": [
     "A space",
     "An empty string",
     "A line break \\n",
     "A dot"
    ],
    "e": "That's why each print starts a new line by default."
   },
   {
    "q": "What does print(\"Раз\\nДва\") print?",
    "o": [
     "Раз\\nДва",
     "Раз Два",
     "РазДва",
     "Раз and Два on different lines"
    ],
    "e": "\\n is the line-break escape sequence."
   },
   {
    "q": "How do you print a single backslash in an ordinary string?",
    "o": [
     "\"\\\\\"",
     "\"\\\"",
     "\"/\"",
     "\"\\n\""
    ],
    "e": "The backslash is doubled: \\\\ is printed as \\."
   },
   {
    "q": "What does print(r\"C:\\new\") print?",
    "o": [
     "C: and ew on different lines",
     "C:\\new",
     "An error",
     "C:new"
    ],
    "e": "In a raw string r\"...\", the backslash doesn't escape characters."
   }
  ]
 }
});
