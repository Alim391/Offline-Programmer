addTranslations("en", {
 "pyj-14-3": {
  "body": "## What we already know and what we'll add\nIn the previous lesson you learned to \"catch\" exceptions with the `try` / `except` construct: code that may fail goes into the `try` block, and the reaction to the error goes into the `except` block. You can write several `except` blocks for different exceptions and specify a particular type: `ValueError`, `ZeroDivisionError`, `KeyError`, `IndexError`, `TypeError`.\n\n```python\ntry:\n    n = int(input())\n    print(100 // n)\nexcept ValueError:\n    print(\"Это не целое число\")\nexcept ZeroDivisionError:\n    print(\"На ноль делить нельзя\")\n```\n\nThe `try` construct has two more optional blocks — `else` and `finally`. Besides, exceptions can not only be caught but also **raised by yourself** with the `raise` statement, and you can even invent **your own exception types**. That's what this lesson is about.\n\n### Reminder: the error message via `except ... as e`\nIn the previous lesson you already saw the form `except Type as e`. We'll need it all the time, so let's briefly review it. Every exception has a message — the text Python prints after the error name. To get access to it, you write `as` and a variable name after the exception type (usually `e` — from the word error):\n\n```python\ntry:\n    n = int(\"abc\")\nexcept ValueError as e:\n    print(\"Поймали ошибку:\", e)\n# Поймали ошибку: invalid literal for int() with base 10: 'abc'\n```\n\nThe variable `e` receives the exception object itself. If you print it with `print(e)` or convert it to a string with `str(e)`, you get the error message. We'll need this when we start raising exceptions with our own messages.\n\n## `else` in exception handling\n### What the `else` block does\nThe `else` block is written **after all** the `except` blocks. Its code runs **only if no exception occurred in the `try` block**. It's the same word as in `if`/`else`, and the meaning is similar: \"if there was no error, do this\".\n\n```python\ntext = input()\ntry:\n    n = int(text)\nexcept ValueError:\n    print(\"Ошибка: нужно целое число\")\nelse:\n    print(\"Квадрат числа:\", n * n)\n```\n\nIf you enter `7`, the program prints `Квадрат числа: 49` (Square of the number: 49). If you enter `семь` (seven), the `except` block runs and the `else` block is skipped — only `Ошибка: нужно целое число` (Error: an integer is required) is printed.\n\nThe order of the blocks is strict: first `try`, then one or more `except`, then `else`. You can't write an `else` block without at least one `except` — that's a syntax error.\n\n### Why do we need `else` if we can put everything in `try`\nIt might seem that the line with the square could go right into `try`:\n\n```python\ntry:\n    n = int(text)\n    print(\"Квадрат числа:\", n * n)\nexcept ValueError:\n    print(\"Ошибка: нужно целое число\")\n```\n\nHere it works the same way. But there is an important rule of good code: **the `try` block should contain as few lines as possible** — only those whose errors we actually intend to handle. If `try` holds a lot of code, `except` may accidentally catch an error from a completely different line, and we'll get a wrong message.\n\n```python\ndata = {\"кот\": 3}\nword = input()\ntry:\n    count = data[word]\nexcept KeyError:\n    print(\"Такого слова нет\")\nelse:\n    print(\"Количество:\", count)\n    print(\"Вдвое больше:\", count * 2)\n```\n\nThe `try` block contains only the key lookup — that's exactly what can raise `KeyError`. Everything done with the found value is moved to `else`. A reader of the code sees right away: there is one \"dangerous\" line, and the rest is ordinary work after success.\n\n### `else` and loops with repeated input\n`else` combines well with a `while` loop when you need to keep asking for input until it is correct. If there was no error, you can leave the loop with `break` in `else`:\n\n```python\nwhile True:\n    try:\n        age = int(input(\"Возраст: \"))\n    except ValueError:\n        print(\"Введите число!\")\n    else:\n        break\nprint(\"Ваш возраст:\", age)\n```\n\n## `finally`\n### Code that always runs\nThe `finally` block is written **at the very end** of the construct. Its code runs **in any case**: when there was no error, when there was an error and it was caught, and even when there was an error but no matching `except` was found.\n\n```python\ndef check(text):\n    try:\n        n = int(text)\n        print(\"Число:\", n)\n    except ValueError:\n        print(\"Не число\")\n    finally:\n        print(\"Проверка завершена\")\n\ncheck(\"15\")\n# Число: 15\n# Проверка завершена\ncheck(\"abc\")\n# Не число\n# Проверка завершена\n```\n\nThe full construct with all the blocks looks like this, and the order of the blocks can't be changed:\n\n```python\ntry:\n    ...            # code that may raise an error\nexcept ValueError:\n    ...            # if a ValueError occurred\nexcept ZeroDivisionError:\n    ...            # if a ZeroDivisionError occurred\nelse:\n    ...            # if there were no errors\nfinally:\n    ...            # runs in any case\n```\n\nYou can also write the short form `try` / `finally` without `except` — then the error is not caught, but the code in `finally` still gets to run before the program crashes.\n\n### Order of execution\nLet's see in what order the blocks run:\n\n```python\ndef divide(a, b):\n    try:\n        result = a / b\n    except ZeroDivisionError:\n        print(\"1) деление на ноль\")\n    else:\n        print(\"1) результат:\", result)\n    finally:\n        print(\"2) finally\")\n\ndivide(10, 4)\n# 1) результат: 2.5\n# 2) finally\ndivide(10, 0)\n# 1) деление на ноль\n# 2) finally\n```\n\nIf there is no error: `try` → `else` → `finally`. If there is an error and it is caught: `try` (up to the error) → `except` → `finally`.\n\n### `finally` and `return`\n`finally` runs even when the function leaves the `try` block with `return`. First Python remembers the return value, then runs `finally`, and only then actually leaves the function:\n\n```python\ndef get_number(text):\n    try:\n        return int(text)\n    except ValueError:\n        return 0\n    finally:\n        print(\"finally сработал\")\n\nx = get_number(\"42\")\n# finally сработал\nprint(x)   # 42\n```\n\n> Don't write return inside finally: it \"overrides\" both the return value and even an uncaught error. Only finishing actions go into finally.\n\n### Why do we need `finally`\n`finally` holds **finishing actions** that must not be skipped: closing a file, closing a database connection, printing a final message, resetting a counter. We'll get to know files in the next lesson and see there how `finally` guarantees that a file will be closed. For now, a simple example — counting processed lines:\n\n```python\nlines = [\"10\", \"x\", \"5\"]\ntotal = 0\nprocessed = 0\nfor s in lines:\n    try:\n        total += int(s)\n    except ValueError:\n        print(\"Пропускаю:\", s)\n    finally:\n        processed += 1\nprint(\"Обработано строк:\", processed)  # 3\nprint(\"Сумма:\", total)                 # 15\n```\n\nNo matter how many errors occur, every line is counted exactly once.\n\n## Raising exceptions with `raise`\n### Why raise exceptions yourself\nUntil now exceptions were created by Python itself: when dividing by zero, when passing a bad string to `int()`, and so on. But sometimes an error is visible **only to your program**. For example, a function takes an age, and Python will happily accept the number `-5` — from the language's point of view it's an ordinary integer. But in terms of meaning it's an error: an age can't be negative.\n\nTo report an error, you use the `raise` statement (English for \"to lift, to raise\"): after it you write the exception type and the message in parentheses.\n\n```python\ndef set_age(age):\n    if age < 0:\n        raise ValueError(\"Возраст не может быть отрицательным\")\n    return age\n\nprint(set_age(20))   # 20\nprint(set_age(-5))\n# ValueError: Возраст не может быть отрицательным\n```\n\nAs soon as `raise` runs, the function **stops immediately** (as with `return`), but instead of a value, an exception flies \"out\". If nobody catches it, the program stops and prints the message — exactly as with built-in errors.\n\n### How to catch your own `raise`\nAn exception raised with `raise` is caught with an ordinary `try` / `except`. With `as e` you can get the message we wrote ourselves:\n\n```python\ndef set_age(age):\n    if age < 0 or age > 150:\n        raise ValueError(\"недопустимый возраст\")\n    return age\n\ntry:\n    a = set_age(200)\nexcept ValueError as e:\n    print(\"Ошибка:\", e)\nelse:\n    print(\"Возраст сохранён:\", a)\n# Ошибка: недопустимый возраст\n```\n\nThis gives a clear division of responsibilities: the function **detects** the problem and reports it with `raise`, and the calling code **decides what to do** — print a message, ask for input again, skip the value.\n\n### Which exception type to choose\nYou can use any built-in exception with `raise`. Most often:\n\n- `ValueError` — a value of the right type but wrong in meaning (a negative age, an empty name);\n- `TypeError` — a value of the wrong type was passed (a string instead of a number);\n- `ZeroDivisionError` — division by zero;\n- `KeyError` / `IndexError` — the required key or index is missing.\n\n```python\ndef safe_root(x):\n    if x < 0:\n        raise ValueError(f\"нельзя извлечь корень из {x}\")\n    return x ** 0.5\n\nprint(safe_root(16))   # 4.0\n```\n\nYou can omit the message altogether: `raise ValueError` also works, but then `print(e)` prints an empty string. A good message saves time for whoever will be looking for the error.\n\n### `raise` without arguments: re-raising the error\nInside an `except` block you can write just `raise` — without a type. It means \"I've done what I wanted (for example, printed a warning), and now let the error fly on as if I hadn't caught it\":\n\n```python\ndef parse(text):\n    try:\n        return int(text)\n    except ValueError:\n        print(\"parse: плохая строка\", text)\n        raise\n\ntry:\n    parse(\"12a\")\nexcept ValueError:\n    print(\"Основная программа тоже узнала об ошибке\")\n# parse: плохая строка 12a\n# Основная программа тоже узнала об ошибке\n```\n\n## Creating your own exceptions — the basics\n### Why we need our own error types\nThere are many built-in exceptions, but they are general. If in an online store program both \"not enough money in the account\" and \"invalid discount code\" are reported with `ValueError`, then in `except ValueError` you can no longer tell them apart. It's much clearer when each error has its own name: `NotEnoughMoneyError`, `BadCouponError`. Then the code reads better, and you can catch exactly what you need.\n\n### A one-line recipe\nYou create your own exception with the `class` statement. Classes are a big topic of object-oriented programming, and we're not covering it now. For now, remember a ready-made **recipe** — it's enough to create your own error type:\n\n```python\nclass MyError(Exception):\n    pass\n```\n\nLet's go through it word by word:\n\n- `class` — the keyword \"create a new type\";\n- `MyError` — the name of your exception. By convention, exception names are written `LikeThis` (each word capitalized) and end with the word `Error`;\n- `(Exception)` — in parentheses we state that our type is a kind of the standard `Exception`. Thanks to this, `raise`, `try` and `except` work with it;\n- `pass` — \"we add nothing else\", as in an empty function.\n\nThe declaration is written at the beginning of the program, before the place where the exception is used.\n\n> This is a template: just copy it, changing only the name. Classes will be covered in detail in block 16.\n\nRight now you don't need to understand how `class` works inside. It's enough to know that these two lines create a new error name, which then works with `raise` and `except` exactly like `ValueError`.\n\n### How to use your own exception\nYou raise your own exception with `raise` and catch it with `except` exactly like a built-in one:\n\n```python\nclass NotEnoughMoneyError(Exception):\n    pass\n\ndef withdraw(balance, amount):\n    if amount > balance:\n        raise NotEnoughMoneyError(f\"не хватает {amount - balance} руб.\")\n    return balance - amount\n\nbalance = 500\ntry:\n    balance = withdraw(balance, 800)\nexcept NotEnoughMoneyError as e:\n    print(\"Отказ:\", e)\nelse:\n    print(\"Выдано. Остаток:\", balance)\nfinally:\n    print(\"Спасибо, что пользуетесь нашим банкоматом\")\n# Отказ: не хватает 300 руб.\n# Спасибо, что пользуетесь нашим банкоматом\n```\n\nIf the exception is not caught, Python prints its name, just as with built-in errors:\n\n```python\nclass EmptyNameError(Exception):\n    pass\n\nraise EmptyNameError(\"имя не может быть пустым\")\n# EmptyNameError: имя не может быть пустым\n```\n\n### Several exceptions of your own\nYou can declare as many of your own types as you like and catch them with different `except` blocks:\n\n```python\nclass TooShortError(Exception):\n    pass\n\nclass NoDigitError(Exception):\n    pass\n\ndef check_password(p):\n    if len(p) < 8:\n        raise TooShortError(\"меньше 8 символов\")\n    has_digit = False\n    for ch in p:\n        if ch.isdigit():\n            has_digit = True\n    if not has_digit:\n        raise NoDigitError(\"нет ни одной цифры\")\n\ntry:\n    check_password(\"qwertyuiop\")\nexcept TooShortError as e:\n    print(\"Слишком короткий:\", e)\nexcept NoDigitError as e:\n    print(\"Слабый пароль:\", e)\nelse:\n    print(\"Пароль подходит\")\n# Слабый пароль: нет ни одной цифры\n```\n\n### `except Exception` catches your errors too\nSince your type is a kind of `Exception`, an `except Exception` block will catch it too (along with almost all built-in errors). So if you need different reactions, the specific blocks are written **above**, and the general `except Exception` goes **last**:\n\n```python\nclass BadCouponError(Exception):\n    pass\n\ntry:\n    raise BadCouponError(\"купон просрочен\")\nexcept BadCouponError as e:\n    print(\"Купон:\", e)\nexcept Exception as e:\n    print(\"Что-то другое:\", e)\n# Купон: купон просрочен\n```\n\n## Common mistakes\n- Writing `else` before `except` or `finally` before `else`. The correct order is: `try` → `except` → `else` → `finally`.\n- Putting all the code into `try`. Keep only the \"dangerous\" lines there, and move the rest to `else`.\n- Confusing `raise` and `return`: `return` gives back a value, while `raise` reports an error and interrupts the function.\n- Writing `raise \"текст\"` — you can't raise a string, you'll get a `TypeError`. You need an exception type: `raise ValueError(\"текст\")`.\n- Forgetting `(Exception)` in the declaration of your exception: `class MyError: pass` creates an ordinary class, and `raise MyError()` will cause a `TypeError`.\n- Using your exception before it is declared — you'll get a `NameError`.\n\n> A good habit: the function raises an exception with raise, and the main program catches it in try/except and decides what to show the user.\n\n## Summary\n- `except Type as e` gives access to the error object, `print(e)` prints its message;\n- `else` runs only if there were no exceptions in `try`;\n- `finally` always runs — for finishing actions;\n- `raise Type(\"message\")` raises an exception yourself; `raise` without arguments inside `except` re-raises the caught error;\n- your own exception: `class SomethingError(Exception): pass`, after that `raise` and `except` work as usual.",
  "tasks": [
   {
    "q": "Read a line and try to convert it to an integer. If that fails, print «Ошибка: нужно целое число» (Error: an integer is required). If it succeeds, print the square of this number in the else block.\n\nInput:\nOne line — any text (for example, an integer or a word).\n\nOutput:\nOne line: the square of the number or the text «Ошибка: нужно целое число».",
    "method": "We keep only the dangerous line in try — the conversion int(text). If it raises ValueError, except runs. If there was no error, else runs, where the variable n is already ready. This way it's clear exactly which line we are protecting."
   },
   {
    "q": "Read two integers a and b and divide a by b with ordinary division «/». If b is zero, print «Деление на ноль» (Division by zero). If there was no error, print the result rounded to 2 decimal places with round() in the else block. In any case, print «Готово» (Done) as the last line (use finally).\n\nInput:\nTwo lines: the first contains an integer a, the second an integer b.\n\nOutput:\nTwo lines: the result of the division (or «Деление на ноль») and the word «Готово».",
    "method": "The order of the blocks is strict: try, except, else, finally. When b = 0, except and finally run, otherwise else and finally. finally always runs, so «Готово» is printed in both cases."
   },
   {
    "q": "The program receives n lines. Try to convert each line to an integer and add it to the sum; skip lines that are not numbers. Increase the counter of processed lines in the finally block so that it counts every line. At the end, print the sum and the number of processed lines.\n\nInput:\nThe first line contains an integer n (from 1 to 20). Then n lines of any text.\n\nOutput:\nTwo lines: «Сумма: S» (Sum: S) and «Обработано: K» (Processed: K), where S is the sum of the numbers and K is the number of processed lines.",
    "method": "In the loop each line goes through try. If int(s) fails, except ValueError with pass simply skips the line. finally runs after both a successful and a failed attempt, so processed is always equal to n — this is exactly how finally is used for mandatory finishing actions."
   },
   {
    "q": "Write a function check_age(age) that raises a ValueError exception with the message «возраст меньше 0» (age is less than 0) if age is less than 0, with the message «возраст больше 150» (age is greater than 150) if age is greater than 150, and otherwise returns age. In the main program, read a number, call the function inside try and, on error, print «Ошибка: » (Error: ) followed by the exception message (via except ValueError as e). If there was no error, print «Возраст: » (Age: ) and the number.\n\nInput:\nOne line — an integer.\n\nOutput:\nOne line: «Возраст: N», «Ошибка: возраст меньше 0» or «Ошибка: возраст больше 150».",
    "method": "The function detects the problem and reports it with raise ValueError(...) — with its own message for each problem. After raise the function stops immediately. The main program catches the exception, and via as e it gets the error object: print(e) prints the very message we passed in the parentheses."
   },
   {
    "q": "Write a function average(numbers) that returns the arithmetic mean of a list of numbers, and if the list is empty, raises ValueError with the message «список пуст» (the list is empty). Read a line of integers separated by spaces, collect only the positive numbers (greater than 0) into a list and print their average rounded to 2 decimal places, or «Ошибка: список пуст».\n\nInput:\nOne line — 1 to 10 integers separated by spaces.\n\nOutput:\nOne line: the average value (round(..., 2)) or «Ошибка: список пуст».",
    "method": "Without the check, an empty list would lead to division by zero with an unclear ZeroDivisionError. The function itself checks len(numbers) == 0 and raises a clear ValueError. We compute the sum with a loop, then divide by the number of elements."
   },
   {
    "q": "Create your own exception NegativeError (recipe: class NegativeError(Exception): pass). Write a function root(x) that raises NegativeError with the message «отрицательное число» (negative number) if x is less than 0, and otherwise returns the square root x ** 0.5. Read a number and print the root rounded to 3 decimal places, or «Ошибка: отрицательное число».\n\nInput:\nOne line — an integer.\n\nOutput:\nOne line: the root of the number (round(..., 3)) or «Ошибка: отрицательное число».",
    "method": "The line class NegativeError(Exception): pass creates a new error type — a kind of Exception. After that you work with it like a built-in one: raise NegativeError(\"сообщение\") in the function and except NegativeError as e in the main program."
   },
   {
    "q": "An ATM. Create the exception NotEnoughMoneyError. Write a function withdraw(balance, amount) that raises it with the message «недостаточно средств» (insufficient funds) if amount is greater than balance, and otherwise returns the new balance. The program reads the initial balance and n withdrawal amounts; for each amount it prints «Выдано X» (Dispensed X) or «Отказ: недостаточно средств» (Declined: insufficient funds). At the end it prints «Остаток: B» (Balance: B).\n\nInput:\nThe first line contains the initial balance (an integer from 0 to 100000). The second contains n (from 1 to 10). Then n lines — the withdrawal amounts (positive integers).\n\nOutput:\nn lines with the result of each operation and a last line «Остаток: B».",
    "method": "If withdraw raises an exception, the assignment balance = ... is not executed, and the balance stays the same — this is convenient: a failed operation doesn't break anything. In else we print the message about a successful withdrawal."
   },
   {
    "q": "Password check. Create two exceptions: TooShortError and NoDigitError. The function check_password(p) raises TooShortError(«меньше 8 символов») (fewer than 8 characters) if the password is shorter than 8, otherwise NoDigitError(«нет цифры») (no digit) if the password contains no digits. If everything is fine, the function does nothing. Print «Короткий пароль: ...» (Short password: ...), «Слабый пароль: ...» (Weak password: ...) or «Пароль принят» (Password accepted).\n\nInput:\nOne line — the password (no spaces, 1 to 30 characters).\n\nOutput:\nOne line: «Короткий пароль: меньше 8 символов», «Слабый пароль: нет цифры» or «Пароль принят».",
    "method": "Each problem has its own exception, so the main program tells them apart with separate except blocks. The checks go in order: the first raise that fires interrupts the function, and the second check is no longer performed."
   },
   {
    "q": "Write a function parse(text) that returns int(text), and on a ValueError prints «parse: плохая строка» (parse: bad string) and re-raises the exception with raise without arguments. The main program reads n lines and calls parse for each inside try: on success it prints the doubled number, on error — «пропуск» (skip).\n\nInput:\nThe first line contains n (from 1 to 10). Then n lines of any text.\n\nOutput:\nFor each line: either one line with the doubled number, or two lines — «parse: плохая строка» and «пропуск».",
    "method": "Inside the except of the parse function we print a warning, and the bare raise throws the same error further — into the main program, where the second try catches it. This way both parts of the program learn about the error: the function writes diagnostics, and the main code decides what to do."
   },
   {
    "q": "A warehouse. Create the exceptions UnknownItemError and NotEnoughItemsError. The warehouse is the dictionary {\"яблоки\": 10, \"груши\": 5, \"сливы\": 0} (apples, pears, plums). The function take(item, count) raises UnknownItemError(item) if the item is not in the dictionary, NotEnoughItemsError(item) if there are fewer than count of it, and otherwise decreases the stock. Process n orders and print the result for each, and after all orders print the stock of the three items.\n\nInput:\nThe first line contains n (from 1 to 10). Then n lines — an order: the item name and the quantity separated by a space.\n\nOutput:\nn lines: «OK» on success, «Нет товара: <name>» (No such item: <name>) or «Мало товара: <name>» (Not enough of item: <name>). Then the line «яблоки=A груши=G сливы=S» with the stock.",
    "method": "An exception message can be any string — here it is the item name, so print(e) prints exactly that. Two exceptions of our own let us react differently to different problems. The stock changes only when both checks pass."
   }
  ],
  "quiz": [
   {
    "q": "When does the else block run in a try/except/else construct?",
    "o": [
     "Always after try",
     "Only if an exception occurred in try",
     "Only if there were no exceptions in try",
     "Only if at least one except fired"
    ],
    "e": "else runs only when the code in try ran without errors."
   },
   {
    "q": "When does the finally block run?",
    "o": [
     "In any case: with an error and without one",
     "Only when there is an error",
     "Only when there is no error",
     "Only if there is no else block"
    ],
    "e": "finally always runs — for finishing actions such as closing a file."
   },
   {
    "q": "Which order of blocks is correct?",
    "o": [
     "try → else → except → finally",
     "try → except → finally → else",
     "try → finally → except → else",
     "try → except → else → finally"
    ],
    "e": "First try, then one or more except, then else, and finally at the very end."
   },
   {
    "q": "What will the code print?\n\ntry:\n    x = int(\"5\")\nexcept ValueError:\n    print(\"A\")\nelse:\n    print(\"B\")\nfinally:\n    print(\"C\")",
    "o": [
     "A and C",
     "B and C",
     "Only C",
     "A, B and C"
    ],
    "e": "There is no error, so else (B) and finally (C) run."
   },
   {
    "q": "How do you correctly raise a ValueError exception with a message?",
    "o": [
     "raise \"ошибка\"",
     "return ValueError(\"ошибка\")",
     "raise ValueError(\"ошибка\")",
     "throw ValueError(\"ошибка\")"
    ],
    "e": "After raise you write the exception type and the message in parentheses. You can't raise a string, and Python has no throw."
   },
   {
    "q": "What does the raise statement without arguments do inside an except block?",
    "o": [
     "Re-raises the caught exception further",
     "Does nothing",
     "Ends the program without an error",
     "Creates an empty Exception"
    ],
    "e": "A bare raise throws the current exception again so that outer code can handle it."
   },
   {
    "q": "What goes into the variable e in the line «except ValueError as e»?",
    "o": [
     "A string with the error name",
     "The number of the line with the error",
     "The value True",
     "The caught exception object; print(e) prints its message"
    ],
    "e": "as e stores the exception object, and printing it outputs its message."
   },
   {
    "q": "How do you correctly declare your own exception?",
    "o": [
     "def MyError(Exception): pass",
     "class MyError(Exception):\n    pass",
     "class MyError:\n    pass",
     "exception MyError"
    ],
    "e": "The recipe: class SomethingError(Exception): pass. Without (Exception) you get an ordinary class that can't be raised with raise."
   },
   {
    "q": "There is class AppError(Exception): pass. Which block will catch raise AppError(\"x\")?",
    "o": [
     "except ValueError",
     "except KeyError",
     "except AppError and except Exception",
     "None: your own exceptions can't be caught"
    ],
    "e": "Your own exception is caught by its name, and also by the general except Exception, since AppError is a kind of it."
   },
   {
    "q": "What will f() return, and what will be printed?\n\ndef f():\n    try:\n        return 1\n    finally:\n        print(\"fin\")",
    "o": [
     "Nothing is printed, 1 is returned",
     "fin is printed, 1 is returned",
     "fin is printed, None is returned",
     "There will be a SyntaxError"
    ],
    "e": "finally runs even when leaving via return: Python remembers 1, prints fin and returns 1."
   }
  ]
 },
 "pyj-15-1": {
  "body": "## Why programs need files\nAll the programs we've written so far stored data in variables. Variables live in the computer's **RAM**, and as soon as the program finishes, they disappear. You entered a shopping list, the program processed it, you closed it — and the list is gone. To make data **persist** between runs, it is written to **files**.\n\nFiles are needed in almost any real program: a text editor saves a document, a game saves progress, a website writes a visit journal (a log), an accounting program reads a list of products from a table. In this block we'll learn to work with files from Python: open, read, write and close them.\n\n## What a file is\n### A file is a named set of data\nA **file** is a named area on a disk (or another storage device) where data is stored. Every file has:\n\n- a **name** — for example, `notes.txt` or `photo.jpg`;\n- an **extension** — the part of the name after the last dot (`txt`, `jpg`, `py`). It hints to people and programs what's inside: `.txt` — plain text, `.py` — a Python program, `.csv` — a table in text form. By itself the extension changes nothing inside the file, it's just part of the name;\n- **contents** — the data stored in it;\n- a **location** — the folder (directory) the file is in.\n\n### File path\nFiles are organized into **folders**, and folders can be inside other folders. The address of a file is called its **path**:\n\n```text\nC:\\Users\\anna\\Documents\\notes.txt      (Windows)\n/home/anna/documents/notes.txt         (Linux, macOS)\n```\n\nA path that starts from the root of the disk is called **absolute**. But more often you just write the file name, for example `notes.txt` — this is a **relative path**: the file is looked up in the program's **current working directory** (usually the folder the program was started from). You can also specify a subfolder: `data/notes.txt`.\n\n> In Python it's convenient to use the forward slash / in paths even on Windows. A backslash \\ in a string starts an escape sequence: \"C:\\new\" turns into \"C:\" + a newline + \"ew\".\n\n### Text and binary files\nAll files on a disk are stored as a sequence of bytes, but by their meaning they are divided into two kinds:\n\n- **text** files — contain plain text that you can open in Notepad and read: `.txt`, `.py`, `.csv`, `.html`. The text is divided into lines, and at the end of each line there is an invisible newline character `\\n`;\n- **binary** files — pictures, music, video, archives, programs. In Notepad they look like a jumble of meaningless characters.\n\nIn this course we work with text files: we read lines from them and write lines to them.\n\n### Files in our trainer\nThe tasks in this app run right in the browser. Python here has its own **virtual file system in memory**: you can create, write and read files as on a real disk, but there are no ready-made user files there, and the files you create disappear after the page is reloaded. That's why in the tasks the program first **creates** a file itself (writes data to it), and then opens it again and reads it.\n\n## Opening a file with `open()`\n### How `open()` works\nTo work with a file, you first need to **open** it. There is the built-in function `open()` for that:\n\n```python\nf = open(\"notes.txt\", \"w\")\n```\n\n- the first argument is the **file name** (its path), a string;\n- the second argument is the opening **mode**, a string of one or two letters: `\"r\"` — read, `\"w\"` — write, etc. (details below);\n- `open()` returns a **file object** — a \"handle\" through which we work with the file. It is stored in a variable, most often named `f` or `file`.\n\nBy itself, `open()` neither reads nor writes anything — it only \"establishes a connection\" with the file. You work with the file through the methods of the file object.\n\n### The minimal set of methods\nIn this lesson we'll need three methods (we'll cover writing and reading in detail in the next lessons):\n\n- `f.write(text)` — write a string to a file opened for writing. The method **does not add** a newline by itself: if you need a new line, add `\"\\n\"`. Only strings can be written — a number is first converted to a string: `str(n)` or an f-string;\n- `f.read()` — read **the entire contents** of a file opened for reading and return it as one string;\n- `f.close()` — **close** the file. Closing is mandatory: only after it is the written data guaranteed to get into the file, and the system releases the resources.\n\n### The first program with a file\nLet's write two lines to a file, close it, open it again for reading and print the contents:\n\n```python\nf = open(\"hello.txt\", \"w\")\nf.write(\"Привет, файл!\\n\")\nf.write(\"Вторая строка\\n\")\nf.close()\n\nf = open(\"hello.txt\", \"r\")\ntext = f.read()\nf.close()\n\nprint(text)\n# Привет, файл!\n# Вторая строка\n#\n```\n\nAt the end of the output you can see an extra empty line: in the file, «Вторая строка» (Second line) is followed by `\\n`, and `print()` adds one more newline of its own. To avoid it, print like this: `print(text, end=\"\")`, or remove the newlines at the edges with the `text.strip()` method.\n\nThe `write()` method returns the number of characters written — sometimes this is handy, but usually the result is simply not used:\n\n```python\nf = open(\"count.txt\", \"w\")\nn = f.write(\"Python\")\nf.close()\nprint(n)   # 6\n```\n\n### The text you read is an ordinary string\n`read()` returns an ordinary string, so all the string methods you know work with it: `split()`, `strip()`, `count()`, `upper()` and others.\n\n```python\nf = open(\"nums.txt\", \"w\")\nf.write(\"5\\n12\\n8\\n\")\nf.close()\n\nf = open(\"nums.txt\", \"r\")\ncontent = f.read()\nf.close()\n\ntotal = 0\nfor part in content.split():\n    total += int(part)\nprint(\"Сумма:\", total)   # Сумма: 25\n```\n\n`split()` without arguments splits text on any whitespace characters, including newlines, so `\"5\\n12\\n8\\n\"` gives the list `['5', '12', '8']`.\n\nIf you need to split the text into lines specifically, it's convenient to remove the last newline first and then split on `\"\\n\"`:\n\n```python\nlines = content.strip().split(\"\\n\")\nprint(lines)   # ['5', '12', '8']\n```\n\n### What happens if the file doesn't exist\nIf you open a file for reading that doesn't exist, Python raises the `FileNotFoundError` exception. It can be caught like any other exception:\n\n```python\ntry:\n    f = open(\"no_such_file.txt\", \"r\")\nexcept FileNotFoundError:\n    print(\"Файл не найден\")\nelse:\n    print(f.read())\n    f.close()\n# Файл не найден\n```\n\nHere the knowledge from the previous lesson came in handy: `try` contains only the opening, while reading and closing are in `else`, because they are needed only when the file has opened.\n\n### Closing a file and `finally`\nIf an error occurs between opening and closing a file, the line with `close()` may not run. The `finally` block guarantees closing:\n\n```python\nf = open(\"data.txt\", \"w\")\ntry:\n    f.write(\"число: \")\n    f.write(str(10 // 2))\nfinally:\n    f.close()\n```\n\nIn the lesson about encodings and the `with` statement you'll learn an even shorter way that closes the file automatically. For now, the rule is: **opened a file — close it**.\n\n## File opening modes\n### The main modes\nThe second argument of `open()` determines what we're going to do with the file. The mode determines which operations are allowed and what happens to the existing contents.\n\n- `\"r\"` (read) — open for **reading**. The default mode: `open(\"a.txt\")` is the same as `open(\"a.txt\", \"r\")`. If the file doesn't exist — `FileNotFoundError`. You can't write to such a file;\n- `\"w\"` (write) — open for **writing**. If the file doesn't exist, it is created. If the file exists, **its contents are completely erased** at the moment of opening. You can't read;\n- `\"a\"` (append) — open for **appending to the end**. If the file doesn't exist, it is created. If it exists, the old contents are kept, and everything new is written after them;\n- `\"x\"` (exclusive creation) — **create a new** file and open it for writing. If the file already exists — the `FileExistsError` exception. Protects against accidental overwriting.\n\n### Mode `\"w\"` erases the old contents\nThis is the most common trap. Look:\n\n```python\nf = open(\"log.txt\", \"w\")\nf.write(\"первая запись\\n\")\nf.close()\n\nf = open(\"log.txt\", \"w\")      # the contents are erased on opening!\nf.write(\"вторая запись\\n\")\nf.close()\n\nf = open(\"log.txt\", \"r\")\nprint(f.read(), end=\"\")\nf.close()\n# вторая запись\n```\n\nThe first record is gone: the second opening in `\"w\"` mode started the file from scratch. Even if you open a file in `\"w\"` and close it right away without writing anything, it becomes empty.\n\n### Mode `\"a\"` appends\nIf you need to keep the old data and add new data, use `\"a\"`:\n\n```python\nf = open(\"log.txt\", \"w\")\nf.write(\"старт\\n\")\nf.close()\n\nf = open(\"log.txt\", \"a\")\nf.write(\"шаг 1\\n\")\nf.write(\"шаг 2\\n\")\nf.close()\n\nf = open(\"log.txt\")\nprint(f.read(), end=\"\")\nf.close()\n# старт\n# шаг 1\n# шаг 2\n```\n\nThis is exactly how journals (logs) are kept: each event is appended to the end of the file. More about appending data — in the lesson on writing to files.\n\n### Mode `\"x\"` protects against overwriting\n```python\nf = open(\"report.txt\", \"w\")\nf.write(\"важный отчёт\")\nf.close()\n\ntry:\n    f = open(\"report.txt\", \"x\")\nexcept FileExistsError:\n    print(\"Файл уже существует, не трогаю его\")\n# Файл уже существует, не трогаю его\n```\n\n### The `\"t\"`, `\"b\"` and `\"+\"` modifiers\nYou can add modifiers to the main mode letter:\n\n- `\"t\"` (text) — **text** mode. It is on by default, so `\"r\"` and `\"rt\"` are the same. In text mode we read and write `str` strings;\n- `\"b\"` (binary) — **binary** mode: `\"rb\"`, `\"wb\"`, `\"ab\"`. Used for pictures, sound, archives. The data in it are not strings but bytes (a special type `bytes`), so we'll hardly need it in this course;\n- `\"+\"` — open **for both reading and writing** at once: `\"r+\"` (the file must exist, the contents are not erased), `\"w+\"` (erases the contents), `\"a+\"` (writing to the end and reading).\n\n```python\nf = open(\"both.txt\", \"w+\")\nf.write(\"abc\")\nf.close()\n\nf = open(\"both.txt\", \"r\")\nprint(f.read())   # abc\nf.close()\n```\n\nModes with `\"+\"` require understanding where in the file the read/write \"cursor\" currently is, so it's easier for beginners to open a file separately for writing and separately for reading — the way we do in this lesson.\n\n### Summary of modes\n- `\"r\"` — reading; no file → `FileNotFoundError`;\n- `\"w\"` — writing; the file is created or **erased**;\n- `\"a\"` — appending to the end; the file is created if needed;\n- `\"x\"` — writing only to a **new** file; the file exists → `FileExistsError`;\n- `\"b\"` — binary mode, `\"t\"` — text mode (the default), `\"+\"` — reading and writing.\n\n### What happens with an unsuitable operation\nIf you open a file for writing and try to read (or vice versa), Python raises the `io.UnsupportedOperation` error with the message `not readable` or `not writable`:\n\n```python\nf = open(\"x.txt\", \"w\")\ntry:\n    f.read()\nexcept Exception as e:\n    print(\"Ошибка:\", e)\nfinally:\n    f.close()\n# Ошибка: not readable\n```\n\n## Common mistakes\n- Opening in `\"w\"` a file that should have been appended to, and losing the data. For appending — `\"a\"`.\n- Forgetting `close()`. The written data may not get into the file, especially if you immediately open it again for reading.\n- Expecting `write()` to move to a new line by itself. It won't — add `\"\\n\"`.\n- Passing a number to `write()`: `f.write(5)` causes a `TypeError`. You need `f.write(str(5))`.\n- Reading a file that hasn't been created yet — `FileNotFoundError`.\n- Mixing up the order of arguments: first the file name, then the mode — `open(\"a.txt\", \"w\")`, not `open(\"w\", \"a.txt\")`.\n\n> The file workflow template: f = open(name, mode) → f.write(...) or f.read() → f.close().\n\n## Summary\n- a file is named data on a disk; it has a name, an extension, a path and contents;\n- `open(name, mode)` opens a file and returns a file object;\n- `write()` writes a string (without an automatic `\\n`), `read()` reads the entire contents into one string, `close()` closes the file;\n- modes: `\"r\"` — reading, `\"w\"` — writing with clearing, `\"a\"` — appending, `\"x\"` — only a new file, plus the modifiers `\"b\"`, `\"t\"`, `\"+\"`;\n- opening errors are caught with `try` / `except FileNotFoundError` and `FileExistsError`, and `finally` helps you not to forget `close()`.",
  "tasks": [
   {
    "q": "Read a line and write it to the file note.txt (mode «w»), then close the file. Next, open the same file for reading (mode «r»), read all of its contents with the read() method, close the file and print the text you read.\n\nInput:\nOne line — any text.\n\nOutput:\nOne line — the text read from the file.\n\nExample: for the input «Привет, файл!» the program prints «Привет, файл!».",
    "method": "The pattern for working with a file: open → write or read → close. First the file is created and filled in mode «w»; after close() the data is definitely in the file. Then we open it again in mode «r» and read everything as one string.",
    "starter": "text = input()\n# write text to note.txt, then read the file and print its contents\n"
   },
   {
    "q": "Read n lines and write them to the file lines.txt — each on a separate line of the file (don't forget «\\n»). Then read the whole file and print its contents without an extra empty line at the end (print(..., end=\"\")). As the last line, print the number of characters in the file (the length of the string you read, including line breaks).\n\nInput:\nThe first line contains n (from 1 to 10). Then n lines — any text without spaces at the beginning or end.\n\nOutput:\nThe contents of the file (n lines), then the line «Символов: K» (Characters: K).",
    "method": "write() does not add a line break by itself, so we append «\\n» to each line. read() returns the whole text, including these «\\n», so len(text) counts them too. The text already has a line break at the end, so we print it with end=\"\" to avoid an empty line."
   },
   {
    "q": "Write n integers to the file numbers.txt, each on its own line (convert the number to a string before writing). Then read the file, split the text with the split() method and compute the sum of the numbers with a loop. Print the sum.\n\nInput:\nThe first line contains n (from 1 to 10). The second line contains n integers separated by spaces.\n\nOutput:\nOne number — the sum of the numbers read from the file.",
    "method": "Only strings can be written to a file, so we convert the number to a string with str(). After reading we get text like «5\\n12\\n8\\n»; split() without arguments splits it at the line breaks, and int() turns the parts back into numbers."
   },
   {
    "q": "Show that mode «w» erases the old contents. Read two lines. Write the first line to the file memo.txt and close it. Then open memo.txt in mode «w» again, write the second line and close it. Read the file and print its contents.\n\nInput:\nTwo lines — any text.\n\nOutput:\nOne line — the contents of the file after the second write.\n\nExample: if the second line is «новый текст», the program prints «новый текст».",
    "method": "When a file is opened in mode «w», it is cleared immediately, even before writing. So after the second opening nothing remains of the first line — the file contains only the second line. To append, you need mode «a»."
   },
   {
    "q": "Event log. Create the file log.txt in mode «w» and write the line «Начало» (Start) to it. Then for each of n events open the file in mode «a», append the event on a new line and close the file. At the end, read the file and print its contents (without an extra empty line).\n\nInput:\nThe first line contains n (from 1 to 10). Then n lines — the events (text).\n\nOutput:\nn + 1 lines: «Начало», then all events in order.",
    "method": "Mode «w» at the start creates a clean log. Mode «a» does not erase the contents but writes to the end of the file, so each new event ends up after the previous ones. This is exactly how programs keep logs."
   },
   {
    "q": "First create two files: data.txt with the line «секретные данные» (secret data) and info.txt with the line «открытые данные» (public data). Then read a file name and try to open that file for reading. If the file does not exist (FileNotFoundError), print «Файл не найден» (File not found). Otherwise, in the else block, read and print the contents and close the file.\n\nInput:\nOne line — a file name (Latin letters, digits, dot, underscore).\n\nOutput:\nOne line: the contents of the file or «Файл не найден».",
    "method": "Mode «r» requires the file to exist, otherwise Python raises FileNotFoundError. We keep only open() in try: if the file opened, we read and close it in else — only when that makes sense."
   },
   {
    "q": "Write n lines to the file source.txt, read it, and then create the file upper.txt and write the same text converted to upper case (the upper() method) into it. Read upper.txt and print its contents (without an extra empty line).\n\nInput:\nThe first line contains n (from 1 to 10). Then n lines — text.\n\nOutput:\nn lines — the contents of the file upper.txt.",
    "method": "This is copying a file with processing: we read the whole source file as one string, change it with a string method and write the result to a new file. Each file is opened in its own mode and must be closed."
   },
   {
    "q": "Write the functions save(name, text) — writes text to the file name (mode «w») — and load(name) — returns the contents of the file name read with the read() method. In each function, close the file in a finally block. Read a line, save it to the file word.txt, load it back and print: the text itself, its length and the number of letters «а» (Cyrillic a; the count method).\n\nInput:\nOne line — text.\n\nOutput:\nThree lines: the text from the file, «Длина: L» (Length: L), «Букв а: K» (Letters а: K).",
    "method": "The try/finally construct guarantees that close() runs even if an error occurs while writing or reading. In load(), return is inside try: Python first remembers the result of read(), then runs finally (closes the file), and only then returns the value."
   },
   {
    "q": "Grade table. Write n lines of the form «name grade» to the file grades.txt. Then read the file, split the text into lines (strip(), then split(\"\\n\")) and find the student with the highest grade (if there are several, the first of them). Print their name and grade, as well as the average grade rounded to 1 decimal place.\n\nInput:\nThe first line contains n (from 1 to 10). Then n lines: a name (one word) and an integer grade from 1 to 100, separated by a space.\n\nOutput:\nTwo lines: «Лучший: <name> <grade>» (Best) and «Средний: <average>» (Average).",
    "method": "First we save the data to the file, then we work only with the text we read. strip() removes the last «\\n», and split(\"\\n\") gives a list of the file's lines. We split each line into a name and a grade; the strict comparison > keeps the first of the students with the same best grade."
   },
   {
    "q": "Protection against overwriting. Read a line and write it to the file report.txt (mode «w»). Then try to open report.txt in mode «x» to write the word «черновик» (draft) there. Since the file already exists, open() will raise FileExistsError — catch it and print «Файл уже существует» (File already exists). After that (in the finally block), open report.txt for reading and print its contents — they must stay the same.\n\nInput:\nOne line — the text of the report.\n\nOutput:\nTwo lines: «Файл уже существует» and the text from the file report.txt.",
    "method": "Mode «x» creates only a new file: if a file with that name already exists, open() immediately raises FileExistsError, the lines with write() are not executed, and the old contents are not harmed. Mode «w» would silently erase the report in this situation. The finally block runs in any case, so the file is always read and printed."
   }
  ],
  "quiz": [
   {
    "q": "Why does a program need files?",
    "o": [
     "To make the program run faster",
     "To keep data after the program finishes",
     "So that variables aren't needed",
     "To avoid errors"
    ],
    "e": "Variables disappear when the program finishes, while a file stores data on disk."
   },
   {
    "q": "What does the open() function return?",
    "o": [
     "The contents of the file as a string",
     "The number of lines in the file",
     "True if the file was opened",
     "A file object used to work with the file"
    ],
    "e": "open() only opens the file and returns a file object; you read and write it using its methods."
   },
   {
    "q": "Which mode is used by default in open(\"a.txt\")?",
    "o": [
     "\"r\" — reading",
     "\"w\" — writing",
     "\"a\" — appending",
     "\"x\" — creating"
    ],
    "e": "If no mode is given, the file is opened for reading in text mode (\"rt\")."
   },
   {
    "q": "What happens to the contents of an existing file with open(\"a.txt\", \"w\")?",
    "o": [
     "They are kept, and writing goes to the end",
     "A FileExistsError occurs",
     "They are completely erased",
     "They are read into memory"
    ],
    "e": "Mode \"w\" clears the file at the moment it is opened."
   },
   {
    "q": "Which mode appends data to the end of a file without erasing the old data?",
    "o": [
     "\"w\"",
     "\"r\"",
     "\"x\"",
     "\"a\""
    ],
    "e": "\"a\" (append) adds to the end; if the file does not exist, it is created."
   },
   {
    "q": "Which error occurs with open(\"нет_такого.txt\", \"r\")?",
    "o": [
     "ValueError",
     "FileNotFoundError",
     "FileExistsError",
     "KeyError"
    ],
    "e": "Reading mode requires an existing file, otherwise FileNotFoundError."
   },
   {
    "q": "How does mode \"x\" differ from \"w\"?",
    "o": [
     "\"x\" raises FileExistsError if the file already exists",
     "\"x\" opens the file for reading only",
     "\"x\" appends to the end",
     "No difference"
    ],
    "e": "\"x\" creates only a new file and protects an existing one from being overwritten."
   },
   {
    "q": "What will the code f.write(\"a\"); f.write(\"b\") write to the file?",
    "o": [
     "Two lines: a and b",
     "ab — on one line",
     "a b — separated by a space",
     "An error: write can be called only once"
    ],
    "e": "write() adds neither spaces nor line breaks — for a new line you need \"\\n\"."
   },
   {
    "q": "What happens with f.write(5) if f is opened in mode \"w\"?",
    "o": [
     "5 is written to the file",
     "An empty string is written to the file",
     "TypeError: only strings can be written",
     "The file is closed"
    ],
    "e": "In text mode write() accepts only str: you need f.write(str(5))."
   },
   {
    "q": "Why call f.close()?",
    "o": [
     "To delete the file",
     "To clear the contents",
     "It's optional and has no effect",
     "So that the data is definitely written and resources are released"
    ],
    "e": "After close() the written data is guaranteed to reach the file, and the system releases the file."
   }
  ]
 }
});
