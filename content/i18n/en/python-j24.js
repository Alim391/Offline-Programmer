addTranslations("en", {
 "pyj-13-2": {
  "body": "## Why a function should return a result\nIn the previous lesson you learned to create functions with the `def` statement, call them and pass arguments to them. So far our functions printed the result themselves with `print()`. That's convenient for simple programs, but very limiting: the printed value goes to the screen, and the program can no longer use it — it can't add it to another number, save it in a variable or pass it to another function.\n\nCompare this with the built-in functions you already know: `len(\"кот\")` prints nothing, but **gives back** the number `3`, and you can do anything with it — `len(\"кот\") + 1`, `n = len(words)`, `if len(s) > 5:`. The function `int(\"42\")` also prints nothing, but gives back the number `42`. Such functions are called functions that **return a result**. In this lesson you'll learn to write such functions yourself, and along the way you'll go through all the ways of passing arguments: by position, by name and with default values.\n\n## Returning a result with `return`\n### How `return` works\nThe `return` statement ends the function and **gives the value back** to the place in the program where the function was called. After that, the function call behaves like an ordinary value.\n\n```python\ndef square(n):\n    return n * n\n\nresult = square(5)\nprint(result)            # 25\nprint(square(3) + 1)     # 10\nprint(square(square(2))) # 16\n```\n\nWhat happens when `square(5)` is called:\n\n- Python creates the parameter `n` and puts `5` into it;\n- it runs the function body and reaches `return n * n`;\n- it evaluates the expression `n * n` and gets `25`;\n- it leaves the function, and `25` is substituted in the program in place of `square(5)`.\n\nAfter `return` you can write any expression: a number, a string, a variable, arithmetic, a comparison, a call to another function.\n\n```python\ndef greeting(name):\n    return f\"Привет, {name}!\"\n\ndef is_adult(age):\n    return age >= 18\n\ntext = greeting(\"Оля\")\nprint(text)              # Привет, Оля!\nprint(is_adult(20))      # True\nprint(is_adult(15))      # False\n```\n\nThe function `is_adult` returns `True` or `False`, so you can write its call directly in a condition:\n\n```python\nage = 17\nif is_adult(age):\n    print(\"Доступ разрешён\")\nelse:\n    print(\"Доступ запрещён\")   # this is what gets printed\n```\n\n### `return` and `print` are not the same thing\nThis is the most common confusion among beginners. `print()` **shows** a value to a person on the screen. `return` **gives** a value to the program. Look at two similar functions:\n\n```python\ndef double_print(x):\n    print(x * 2)\n\ndef double_return(x):\n    return x * 2\n\na = double_print(5)    # on the screen: 10\nb = double_return(5)   # nothing on the screen\nprint(a)               # None\nprint(b)               # 10\n```\n\nThe first function printed `10`, but gave nothing to the program — `a` got the special value `None` (\"nothing\"). The second one printed nothing, but `b` holds the number `10`, which you can keep working with. A rule of good style: a function that **calculates** something should **return** it, and it's better to print the result outside, in the main program. Then the same function can be used both for output on the screen and for further calculations.\n\n### `return` ends the function immediately\nAs soon as the `return` statement runs, the function finishes its work. The lines after it are not executed:\n\n```python\ndef test():\n    print(\"до return\")\n    return 1\n    print(\"после return\")   # will never run\n\nx = test()      # on the screen: до return\nprint(x)        # 1\n```\n\nThis property is very handy in combination with conditions. A function can have **several** `return` statements in different branches — the one that execution reaches is the one that works:\n\n```python\ndef sign(n):\n    if n > 0:\n        return \"положительное\"\n    if n < 0:\n        return \"отрицательное\"\n    return \"ноль\"\n\nprint(sign(7))    # положительное\nprint(sign(-2))   # отрицательное\nprint(sign(0))    # ноль\n```\n\nThere's no need for `else` here: if the first condition is true, the function has already exited, and the checks below are never reached.\n\n### `return` inside a loop\n`return` inside a loop interrupts **both the loop and the whole function** — it's like `break`, only stronger. This is a convenient way to find the first suitable element:\n\n```python\ndef first_negative(numbers):\n    for x in numbers:\n        if x < 0:\n            return x\n    return 0          # we get here only if there were no negative numbers\n\nprint(first_negative([4, 7, -3, 8, -1]))   # -3\nprint(first_negative([1, 2, 3]))           # 0\n```\n\nPay attention to the indentation of the last `return 0`: it is at the level of `for`, that is, **after** the loop. If you put it inside the loop by mistake, the function will return `0` right after checking the very first element.\n\n### Returning several values\nA function can return several values at once — just list them separated by commas. In fact, Python packs them into a **tuple**, and when calling the function it's convenient to unpack the tuple into several variables right away — you already know how to do that:\n\n```python\ndef divide(a, b):\n    return a // b, a % b\n\nq, r = divide(17, 5)\nprint(q, r)              # 3 2\nprint(divide(10, 3))     # (3, 1)\n```\n\nThis is often how a pair like \"minimum and maximum\", \"count and sum\" and similar related results is returned.\n\n### Common mistakes with `return`\n- **Printing instead of returning.** The function prints the result, while the program tries to use it in calculations and gets `None`. An error like `TypeError: unsupported operand type(s) for +: 'NoneType' and 'int'` almost always means that `return` was forgotten in the function.\n- **`return` in the wrong branch.** If `return` is only inside `if`, then when the condition is false the function returns `None`.\n- **Code after `return`.** Everything written after `return` at the same level will never run.\n- **`return` outside a function.** The `return` statement can only be written inside `def`. In the main program it causes `SyntaxError: 'return' outside function`.\n\n## Functions without `return`\n### The value `None`\nNot every function has to return something. A function can simply perform an action: print a report, draw a frame, add an element to a list. If a function has no `return` (or execution reached the end of the body without meeting one), the function still returns a value — the special value `None`. It is the only value of the `NoneType` type, and it means \"nothing\", \"no result\".\n\n```python\ndef say_hello(name):\n    print(\"Привет,\", name)\n\nresult = say_hello(\"Петя\")   # on the screen: Привет, Петя\nprint(result)                # None\nprint(type(result))          # <class 'NoneType'>\n```\n\nIt's customary to check a value for `None` with the `is` operator, which you already know:\n\n```python\nif result is None:\n    print(\"функция ничего не вернула\")\n```\n\n### An empty `return`\nThe `return` statement can be written without a value. Then the function ends and returns `None`. This is convenient for exiting early from a function that doesn't calculate anything:\n\n```python\ndef print_box(width):\n    if width <= 0:\n        print(\"Ширина должна быть положительной\")\n        return               # exit, don't draw the frame\n    print(\"+\" + \"-\" * width + \"+\")\n    print(\"|\" + \" \" * width + \"|\")\n    print(\"+\" + \"-\" * width + \"+\")\n\nprint_box(0)    # Ширина должна быть положительной\nprint_box(4)\n# +----+\n# |    |\n# +----+\n```\n\n### Built-in methods that return `None`\nYou've already met methods that **change** an object and return nothing: `append()`, `sort()`, `reverse()`, `clear()` for lists. Hence a classic mistake:\n\n```python\nnums = [3, 1, 2]\nnums = nums.sort()    # mistake! sort() returned None\nprint(nums)           # None — the list is lost\n```\n\nThe correct way is simply to call the method: `nums.sort()`. Remember the general rule: if a function or method **does** something to an object in place, it usually returns `None`; if it **calculates** a new value, it returns that value.\n\n### When you need `return` and when you don't\n- The function **calculates** a result (a number, a string, a list, `True`/`False`) — use `return`.\n- The function **performs an action** (printing, changing a list) and nobody needs its result — `return` is not required.\n- Don't mix them without need: a function that both prints and returns confuses whoever uses it.\n\n## Positional arguments\n### Matching by order\nWhen you call a function, the values in the parentheses are called **arguments**, and the names in `def` are **parameters**. The simplest way to pass arguments is **positional**: the first argument goes into the first parameter, the second into the second, and so on.\n\n```python\ndef describe(name, age, city):\n    return f\"{name}, {age} лет, {city}\"\n\nprint(describe(\"Анна\", 25, \"Казань\"))   # Анна, 25 лет, Казань\nprint(describe(\"Казань\", 25, \"Анна\"))   # Казань, 25 лет, Анна\n```\n\nIn the second call Python didn't notice anything strange: it doesn't know that \"Казань\" is a city and not a name. It just laid out the values in order. So with positional passing **the order matters**, and it's your responsibility.\n\n### The number of arguments\nWithout default values, the number of arguments must exactly match the number of parameters. Otherwise Python reports an error before the function body even runs:\n\n```python\ndef area(width, height):\n    return width * height\n\nprint(area(3, 4))     # 12\n# area(3)       -> TypeError: area() missing 1 required positional argument: 'height'\n# area(3, 4, 5) -> TypeError: area() takes 2 positional arguments but 3 were given\n```\n\nThe error messages here are very detailed: they say which function and which exact argument was missing. Read them carefully.\n\nPositional arguments are good when there are few parameters and their meaning is obvious from the function's name: `area(3, 4)`, `square(5)`, `divide(17, 5)`. When there are three or more parameters, it's easy to mix them up — that's where keyword arguments help.\n\n## Keyword arguments\n### Passing by name\nA **keyword** argument is written as `parameter_name=value`. Python puts the value into the parameter with that name, and the order no longer matters:\n\n```python\nprint(describe(city=\"Омск\", name=\"Борис\", age=31))   # Борис, 31 лет, Омск\nprint(describe(age=19, city=\"Тула\", name=\"Вера\"))    # Вера, 19 лет, Тула\n```\n\nYou've already used keyword arguments without knowing the term: in `print(\"a\", \"b\", sep=\"-\", end=\"!\")` the parameters `sep` and `end` are passed by name. Keyword arguments make a call understandable without looking at the function definition: `make_order(item=\"чай\", count=2, urgent=True)` reads much more easily than `make_order(\"чай\", 2, True)`.\n\nNote: by convention, **no spaces** are put around `=` in a keyword argument — `name=\"Борис\"`, not `name = \"Борис\"`. This distinguishes it from an ordinary assignment.\n\n### Mixing positional and keyword arguments\nYou can pass some arguments by position and some by name. There's just one rule: **positional first, then keyword**.\n\n```python\nprint(describe(\"Вера\", city=\"Тула\", age=19))   # Вера, 19 лет, Тула\n# describe(name=\"Вера\", 19, \"Тула\")\n# -> SyntaxError: positional argument follows keyword argument\n```\n\n### Mistakes with keyword arguments\nYou can't fill the same parameter twice — for example, first by position and then also by name:\n\n```python\n# describe(\"Вера\", name=\"Вера\", age=1, city=\"Тула\")\n# -> TypeError: describe() got multiple values for argument 'name'\n```\n\nYou can't use a name that isn't among the parameters:\n\n```python\n# describe(\"Вера\", 19, town=\"Тула\")\n# -> TypeError: describe() got an unexpected keyword argument 'town'\n```\n\nArgument names must match parameter names **exactly**, including case: `City=\"Тула\"` is already a different name.\n\n## Default argument values\n### Optional parameters\nA parameter can be given a **default value** right in `def`: `parameter=value`. If no argument is passed for it in the call, this value is used. Such a parameter becomes **optional**.\n\n```python\ndef greet(name, greeting=\"Привет\"):\n    return f\"{greeting}, {name}!\"\n\nprint(greet(\"Оля\"))                       # Привет, Оля!\nprint(greet(\"Оля\", \"Добрый вечер\"))       # Добрый вечер, Оля!\nprint(greet(\"Оля\", greeting=\"Здравствуй\")) # Здравствуй, Оля!\n```\n\nYou already know such functions among the built-in ones: `print()` has `sep=\" \"` and `end=\"\\n\"` by default, with `round(x)` you can omit the second argument, and for `split()` the default separator is any whitespace.\n\n```python\ndef power(base, exp=2):\n    return base ** exp\n\nprint(power(5))       # 25   (exp = 2 by default)\nprint(power(2, 10))   # 1024\nprint(power(exp=3, base=2))  # 8\n```\n\n### The order of parameters in `def`\nParameters with a default value must come **after** the required ones. Otherwise Python can't figure out which argument goes where:\n\n```python\n# def greet(greeting=\"Привет\", name):\n# -> SyntaxError: parameter without a default follows parameter with a default\n```\n\nIf there are several optional parameters, it's convenient to pass the one you need by name and leave the rest at their defaults:\n\n```python\ndef make_line(length, char=\"-\", border=\"|\"):\n    return border + char * length + border\n\nprint(make_line(5))                  # |-----|\nprint(make_line(5, \"*\"))             # |*****|\nprint(make_line(5, border=\"#\"))      # #-----#\n```\n\nIn the last call `char` stayed at its default, while we changed `border` — you can't do that positionally, you'd have to specify `char` as well.\n\n### A trap: a mutable default value\nA default value is evaluated **once** — at the moment `def` runs, not on every call. For numbers, strings and `True`/`False` this doesn't matter: they are immutable. But a default list will be **the same one** for all calls:\n\n```python\ndef add_item(item, items=[]):\n    items.append(item)\n    return items\n\nprint(add_item(\"a\"))   # ['a']\nprint(add_item(\"b\"))   # ['a', 'b']  — unexpected!\n```\n\nThe correct technique is to use `None` as the default and create a new list inside the function:\n\n```python\ndef add_item(item, items=None):\n    if items is None:\n        items = []\n    items.append(item)\n    return items\n\nprint(add_item(\"a\"))   # ['a']\nprint(add_item(\"b\"))   # ['b']\n```\n\n> Never make a list, dictionary or set a default value — use None and create the object inside the function.\n\n## Summary and practical tips\n- `return value` ends the function and gives the value back to the place of the call. Without `return` a function returns `None`.\n- A function that calculates a result should return it, not print it. Print in the main program.\n- One function can have several `return` statements in different branches; `return` in a loop interrupts both the loop and the function.\n- `return a, b` returns a tuple, which is convenient to unpack: `x, y = f()`.\n- Positional arguments are laid out by order, keyword arguments by name; positional first, then keyword.\n- Parameters with default values are written after the required ones; mutable default values are a trap.\n\n> Before writing a function, answer the question: what does it receive (parameters) and what does it give back (return)? That's its \"contract\" with the rest of the program.",
  "tasks": [
   {
    "q": "Write a function square(n) that returns the square of the number n (with return, without print inside the function). In the main program, read a number and print the result of calling square(n), and then the result of square(n) + 1.\n\nInput:\nOne line — an integer n (from -1000 to 1000).\n\nOutput:\nTwo lines:\n1) the square of n;\n2) the square of n increased by 1.",
    "method": "The function only calculates and returns the value n * n. The call square(n) in the main program behaves like an ordinary number, so you can print it or add 1 to it. If the function printed the result, the expression square(n) + 1 would cause an error: you can't add a number to None.",
    "starter": "def square(n):\n    # return the square of n\n    pass\n\nn = int(input())\n"
   },
   {
    "q": "Write a function is_even(n) that returns True if the number n is even and False if it is odd. In the main program, use the function call in an if condition and print «Чётное» (Even) or «Нечётное» (Odd).\n\nInput:\nOne line — an integer n.\n\nOutput:\nOne word: «Чётное» or «Нечётное».",
    "method": "The comparison n % 2 == 0 already gives True or False, so you can return it right away, without an if inside the function. The call is_even(n) returns a boolean value, and it's convenient to write it directly in the condition."
   },
   {
    "q": "Write a function bigger(a, b) that returns the larger of two numbers (if the numbers are equal, either of them). Solve the task using if and several return statements.\n\nInput:\nOne line — two integers a and b separated by a space.\n\nOutput:\nOne number — the larger of a and b.",
    "method": "If a > b, the first return works and the function ends immediately. If not, execution reaches the second return b. There's no need for else here, because return has already ended the function."
   },
   {
    "q": "Write a function min_max(numbers) that receives a list of numbers and returns two values: the smallest and the largest number of the list (return a, b). Find the values with a loop. In the main program, unpack the result into two variables.\n\nInput:\nOne line — integers separated by spaces (at least one).\n\nOutput:\nOne line — the smallest and the largest number separated by a space.",
    "method": "We take the first element of the list as the initial values of low and high, then compare each element with them. return low, high returns a tuple of two values, which is unpacked into two variables: smallest, largest = min_max(numbers)."
   },
   {
    "q": "Write a function draw(ch, n) without return: it prints a line of n characters ch. Use it to draw a \"staircase\": the first line of 1 character, the second of 2, …, the last of k characters. After the staircase, print what the last call of draw returned (it will be None).\n\nInput:\nThe first line contains a single character ch.\nThe second line contains an integer k (from 1 to 10).\n\nOutput:\nk lines of the staircase, then the line «None».",
    "method": "The function performs an action — prints a line — and returns nothing. Such a function still returns the value None; it can be saved in a variable and printed. A line of n identical characters is obtained by repetition: ch * n."
   },
   {
    "q": "Write a function find_index(items, target) that returns the index of the first occurrence of target in the list items, or the number -1 if there is no such element. Don't use the index() method: go through the indexes with a loop and return the answer with return right from the loop.\n\nInput:\nThe first line contains words separated by spaces (at least one).\nThe second line contains the word to search for.\n\nOutput:\nOne number — the index of the first occurrence of the word, or -1.",
    "method": "return inside a loop ends both the loop and the function, so it's exactly the first occurrence that is returned. return -1 is placed after the loop (at the level of for): execution reaches it only if the loop has gone through the whole list and found nothing."
   },
   {
    "q": "Write a function describe(name, age, city) that returns the string «ИМЯ, ВОЗРАСТ лет, город ГОРОД» (NAME, AGE лет, город CITY). The data comes in a different order, so pass all three arguments by name when calling: describe(city=..., name=..., age=...).\n\nInput:\nThree lines:\n1) a city;\n2) a name;\n3) an age — an integer.\n\nOutput:\nOne line — the result of describe, for example «Анна, 25 лет, город Казань».",
    "method": "When passing by name, the order of the arguments in the call doesn't matter: Python lays out the values into the parameters with the same names. The notation city=city means: pass the value of the variable city to the parameter city."
   },
   {
    "q": "Write a function repeat(word, times=2) that returns the word word repeated times times, separated by spaces (for example, repeat(\"ха\", 3) returns «ха ха ха»). If the number of repetitions isn't given, the default value 2 is used. For each input line, call the function with one argument if the line has one word, or with two if a number is given.\n\nInput:\nThe first line contains an integer n (from 1 to 10) — the number of requests.\nThen n lines: each contains either one word, or a word and an integer times (from 1 to 10) separated by a space.\n\nOutput:\nn lines — the result of repeat for each request.",
    "method": "The parameter times with a default value comes after the required word. If the second argument isn't passed, times equals 2. We build the string like this: start with the word and times - 1 times add a space and the word again."
   },
   {
    "q": "Write a function count_char(text, ch, ignore_case=False) that returns how many times the character ch occurs in the string text. If ignore_case is True, letter case is ignored (А and а are considered the same). Pass ignore_case to the function by name: count_char(text, ch, ignore_case=...).\n\nInput:\nThe first line contains a text.\nThe second line contains a single character ch.\nThe third line contains the word «да» (yes — ignore case) or «нет» (no — take case into account).\n\nOutput:\nOne number — the number of occurrences of the character.",
    "method": "To ignore case, we convert both the text and the character to lowercase before counting. The comparison mode == \"да\" gives True or False — this value is passed as the keyword argument ignore_case."
   },
   {
    "q": "Write two functions. average(scores) returns the average score of a list, rounded to 1 decimal place (use round). verdict(avg, pass_mark=3.5) returns «зачёт» (pass) if avg is not less than pass_mark, otherwise «незачёт» (fail). If the threshold is given in the input, pass it by name (pass_mark=...); if there is «-» instead of the threshold, call verdict without it.\n\nInput:\nThe first line contains the grades: integers separated by spaces (at least one).\nThe second line contains the pass threshold (a decimal number) or the character «-».\n\nOutput:\nTwo lines:\n1) «Средний балл: X» (Average score: X), where X is the result of average;\n2) the result of verdict.",
    "method": "The result of one function (average) is passed as an argument to another (verdict) — that's how functions work together. The threshold 3.5 is set as a default value, and it can be overridden with a keyword argument."
   }
  ],
  "quiz": [
   {
    "q": "What will the program print?\n\ndef f(x):\n    return x * 3\n\nprint(f(4) + 1)",
    "o": [
     "12",
     "13",
     "None",
     "An error"
    ],
    "e": "f(4) returns 12, and 1 is added to it — the result is 13."
   },
   {
    "q": "What does a function return if its body has no return statement?",
    "o": [
     "0",
     "An empty string",
     "None",
     "An error"
    ],
    "e": "A function without return (or one that reached the end of its body) returns the special value None."
   },
   {
    "q": "What will the program print?\n\ndef g():\n    print(\"A\")\n    return 5\n    print(\"B\")\n\nx = g()\nprint(x)",
    "o": [
     "A, then 5",
     "A, B, then 5",
     "5",
     "A, B, then None"
    ],
    "e": "return ends the function immediately: «B» is never printed. Then the returned value 5 is printed."
   },
   {
    "q": "What will the program print?\n\ndef h(x):\n    print(x * 2)\n\nr = h(3)\nprint(r)",
    "o": [
     "6 and 6",
     "6 and None",
     "None and 6",
     "Only 6"
    ],
    "e": "The function prints 6 but returns nothing, so r gets None."
   },
   {
    "q": "How do you get both values from a function that ends with the line return a, b?",
    "o": [
     "Only through global variables",
     "x, y = f()",
     "x = f()[a, b]",
     "It's impossible: return returns one value"
    ],
    "e": "return a, b returns a tuple, which is unpacked into two variables."
   },
   {
    "q": "Which call of the function def describe(name, age, city) causes a SyntaxError?",
    "o": [
     "describe(\"Аня\", 20, city=\"Тула\")",
     "describe(city=\"Тула\", age=20, name=\"Аня\")",
     "describe(name=\"Аня\", 20, \"Тула\")",
     "describe(\"Аня\", age=20, city=\"Тула\")"
    ],
    "e": "Positional arguments can't be written after keyword ones: positional first, then keyword."
   },
   {
    "q": "What will the program print?\n\ndef power(base, exp=2):\n    return base ** exp\n\nprint(power(3), power(2, 3))",
    "o": [
     "9 8",
     "6 8",
     "9 6",
     "An error: an argument is missing"
    ],
    "e": "power(3) uses the default exp=2: 3 ** 2 = 9; power(2, 3) = 2 ** 3 = 8."
   },
   {
    "q": "Which function definition causes a SyntaxError?",
    "o": [
     "def f(a, b=1):",
     "def f(a=1, b=2):",
     "def f(a, b, c=0):",
     "def f(a=1, b):"
    ],
    "e": "A parameter without a default value can't come after a parameter with a default value."
   },
   {
    "q": "What will end up in the variable nums?\n\nnums = [3, 1, 2]\nnums = nums.sort()",
    "o": [
     "[1, 2, 3]",
     "[3, 1, 2]",
     "None",
     "An error"
    ],
    "e": "The sort() method sorts the list in place and returns None — and that is the value assigned to nums."
   },
   {
    "q": "What error does area(3) cause for the function def area(width, height)?",
    "o": [
     "NameError",
     "TypeError: missing 1 required positional argument",
     "SyntaxError",
     "None: height becomes 0"
    ],
    "e": "Without a default value a parameter is required, and Python reports which argument is missing."
   }
  ]
 },
 "pyj-13-3": {
  "body": "## Variable scope\n### Where a name \"lives\"\nYou already write functions with parameters and `return`. It's time to deal with a question that sooner or later occurs to everyone: if you create a variable inside a function, will it be visible outside? And if a variable is created in the main program, is it visible inside the function? And what happens if a variable inside and a variable outside have the same name?\n\nThe answer to these questions is given by the concept of **scope**. A scope is the part of a program in which a variable name is available. Python distinguishes several scopes:\n\n- **local** — inside the current function;\n- **enclosing** — inside an outer function, if one function is written inside another;\n- **global** — the whole program file, that is, everything written outside functions;\n- **built-in** — names that Python always knows: `print`, `len`, `input`, `int` and others.\n\nWhen Python meets a name, it looks for it in exactly this order: first in the local scope, then in the enclosing one, then in the global one and, finally, among the built-in names. This rule is sometimes called **LEGB** — from the first letters of the words Local, Enclosing, Global, Built-in. The first value found is the one used. If the name isn't found anywhere, a `NameError` occurs.\n\n```python\nx = \"глобальная\"\n\ndef show():\n    print(x)      # there is no local x — Python takes the global one\n\nshow()            # глобальная\nprint(len(\"abc\")) # 3 — len is found among the built-in names\n```\n\n### Why we need this\nScopes protect functions from each other. Each function works with its own variables, and you can safely name a variable `i`, `total` or `result` in ten different functions — they won't interfere with each other. Without this, in a large program you'd have to make sure that no name is ever repeated anywhere.\n\n## Local variables\n### Variables created inside a function\nAny variable that is **assigned** a value inside a function is **local**. It is created when the function is called and disappears when the function finishes its work. It isn't visible from outside:\n\n```python\ndef calc():\n    result = 10 * 2\n    print(\"внутри:\", result)\n\ncalc()            # внутри: 20\n# print(result)   -> NameError: name 'result' is not defined\n```\n\nTo pass a value outside, the function must **return** it with `return` — that's exactly what `return` exists for:\n\n```python\ndef calc():\n    result = 10 * 2\n    return result\n\nvalue = calc()\nprint(value)      # 20\n```\n\n### Parameters are local variables too\nFunction parameters behave exactly like local variables: they are created when the function is called and receive the values of the arguments.\n\n```python\ndef add_one(n):\n    n = n + 1\n    return n\n\nx = 5\nprint(add_one(x))  # 6\nprint(x)           # 5 — the global x hasn't changed\n```\n\nInside the function, `n` is a separate variable. Changing `n` doesn't affect `x` outside in any way: a reference to the number `5` was simply copied into `n`, and then `n` started pointing to a new number `6`.\n\n### Every call starts from scratch\nLocal variables are not kept between calls. Each function call creates its own new set of local variables:\n\n```python\ndef counter():\n    count = 0\n    count += 1\n    return count\n\nprint(counter())   # 1\nprint(counter())   # 1 — 1 again, count is created anew\n```\n\nIf you need to \"remember\" something between calls, you need a global variable (more on that below) or, which is better, passing the value through parameters and `return`.\n\n### Same names in different functions\nLocal variables of different functions are in no way connected, even if they have the same names:\n\n```python\ndef first():\n    total = 100\n    return total\n\ndef second():\n    total = 5\n    return total\n\nprint(first(), second())   # 100 5\n```\n\n## Global variables\n### Reading a global variable\nA variable created outside all functions is called **global**. Its value can be **read** inside any function:\n\n```python\ntax = 0.2        # global\n\ndef price_with_tax(price):\n    return price + price * tax\n\nprint(price_with_tax(100))   # 120.0\ntax = 0.1\nprint(price_with_tax(100))   # 110.0 — the function sees the current value\n```\n\nA function takes the value of a global variable at the moment it is **called**, not at the moment it is created. That's why it's important that the variable exists by the time the function is called — the order of `def` and the assignment doesn't matter.\n\n### Assignment creates a local variable\nBut if you **assign** a value to a variable with the same name inside a function, Python creates a new **local** variable that \"shadows\" the global one. The global one doesn't change:\n\n```python\nx = \"глобальная\"\n\ndef show():\n    x = \"локальная\"\n    print(x)\n\nshow()        # локальная\nprint(x)      # глобальная\n```\n\n### The `UnboundLocalError` error\nPython decides whether a variable is local or not **before** the function runs: if there is an assignment to a name anywhere in the function body (including `+=`), that name is local in the **whole** function. Hence a tricky error:\n\n```python\ncount = 0\n\ndef increase():\n    count += 1      # count = count + 1: we read the local count, which doesn't exist yet\n    return count\n\n# increase()  -> UnboundLocalError: cannot access local variable 'count'\n#                where it is not associated with a value\n```\n\nPython sees `count += 1`, decides that `count` is local, and then tries to read its value before the assignment. There are two ways to fix this: pass the value as a parameter and return the result (preferably), or declare the variable global with `global`.\n\n### Mutable global objects\nThere's an important subtlety. Assignment (`=`, `+=`) creates a local variable, but a **method call** does not. That's why a global list, dictionary or set can be changed with methods without any declarations:\n\n```python\nlog = []\n\ndef add_entry(text):\n    log.append(text)      # not an assignment, but a change to the object\n\nadd_entry(\"старт\")\nadd_entry(\"стоп\")\nprint(log)    # ['старт', 'стоп']\n```\n\nHere the name `log` is only **read**: we take the global list and call its method. The same goes for a dictionary: `scores[name] = 5` inside a function changes the global dictionary `scores`, because it's a change of an element, not an assignment to the name `scores` itself.\n\n## The `global` statement\n### How to change a global variable\nIf a function must **assign** a new value to a global variable, this has to be declared explicitly with the statement `global name` at the beginning of the function. After that, all assignments to this name in the function change the global variable:\n\n```python\ncount = 0\n\ndef increase():\n    global count\n    count += 1\n\nincrease()\nincrease()\nincrease()\nprint(count)   # 3\n```\n\nYou can declare several names at once, separated by commas: `global total, count`. A `global` declaration works only in the function where it's written.\n\n```python\nbalance = 100\n\ndef withdraw(amount):\n    global balance\n    if amount > balance:\n        print(\"Недостаточно средств\")\n        return\n    balance -= amount\n\nwithdraw(30)\nwithdraw(500)      # Недостаточно средств\nprint(balance)     # 70\n```\n\n### Why `global` should be used with care\n`global` works, but you shouldn't overuse it. When a function secretly changes global variables, you can't tell from its call that it changed something — the program becomes hard to read and debug. A function that works only with its own parameters and returns a result is easy to test separately and to reuse elsewhere.\n\n```python\n# worse: a hidden change to a global variable\ntotal = 0\ndef add(x):\n    global total\n    total += x\n\n# better: everything is visible from the call\ndef add(total, x):\n    return total + x\n\ntotal = 0\ntotal = add(total, 5)\nprint(total)   # 5\n```\n\nReasonable uses of `global` in small programs: a call counter, settings, the shared state of a game. Constants (names in CAPITAL letters) can be read freely inside functions — after all, they don't need to be changed, and `global` isn't needed for them.\n\n## The `nonlocal` statement\n### Nested functions\nA function can be defined **inside another function**. Such an inner (nested) function exists only while the outer one is running, and it can be called only from inside the outer one. The inner function sees the variables of the outer one — this is the **enclosing** scope from the LEGB rule.\n\n```python\ndef greet_all(names):\n    greeting = \"Привет\"\n\n    def greet(name):               # a nested function\n        print(f\"{greeting}, {name}!\")   # reads a variable of the outer function\n\n    for name in names:\n        greet(name)\n\ngreet_all([\"Аня\", \"Борис\"])\n# Привет, Аня!\n# Привет, Борис!\n```\n\nNested functions are handy when a small action is repeated inside a large function and isn't needed anywhere else.\n\n### Changing a variable of the outer function\nVariables of the outer function work the same way as global ones: you can read them, but on **assignment** Python creates a new local variable of the inner function. To make an assignment change the outer function's variable, it is declared with the `nonlocal` statement:\n\n```python\ndef count_long(words):\n    count = 0\n\n    def check(word):\n        nonlocal count\n        if len(word) > 4:\n            count += 1\n\n    for w in words:\n        check(w)\n    return count\n\nprint(count_long([\"кот\", \"собака\", \"попугай\", \"ёж\"]))   # 2\n```\n\nWithout the line `nonlocal count`, the call `check()` would fail with `UnboundLocalError` — exactly as with a global variable without `global`.\n\n### How `nonlocal` differs from `global`\n- `global x` binds the name to a variable **at the file level** (outside all functions).\n- `nonlocal x` binds the name to a variable of the **nearest outer function**. You can't change a global variable with `nonlocal`.\n- If there's no variable with that name in the outer functions, there will be an error already at startup: `SyntaxError: no binding for nonlocal 'x' found`.\n\n```python\ndef outer():\n    x = 1\n    def inner():\n        nonlocal x\n        x = 2\n    inner()\n    return x\n\nprint(outer())   # 2 — inner changed x of the outer function\n```\n\n> For mutable objects (lists, dictionaries), nonlocal and global aren't needed if you call their methods rather than assign a new value to the name.\n\n## Common mistakes and tips\n- **Trying to read a local variable from outside** — `NameError`. Return the value with `return`.\n- **`+=` on a global variable without `global`** — `UnboundLocalError`. Either declare it `global`, or pass the value as a parameter and return the result.\n- **Expecting that assigning to a parameter will change the variable outside.** It won't: a parameter is a local variable. Return the new value.\n- **Same names inside and outside** are confusing. Give local variables clear but different names if that helps reading the code.\n- **Overusing `global`.** If a program has many functions with `global`, they'd most likely be better rewritten with parameters and `return`.\n- Write the `global` and `nonlocal` statements at the very beginning of the function body — before the first use of the name.",
  "tasks": [
   {
    "q": "The global variable rate stores a currency exchange rate. Write a function convert(amount) that reads rate from the global scope (without changing it) and returns amount * rate. Apply the function to each amount.\n\nInput:\nThe first line contains an integer rate (the exchange rate).\nThe second line contains integer amounts separated by spaces (at least one).\n\nOutput:\nOne line — the results of convert for each amount in the same order, separated by spaces.",
    "method": "There is no assignment to the name rate inside convert, so Python looks for it in the global scope and finds it. You don't need global to read a global variable. We turn the results into strings with str() so we can join them with the join method."
   },
   {
    "q": "In the main program, set x = \"глобальная\". Write a function show() inside which its own local variable x = \"локальная\" is created; the function prints its x. Call show() n times, and then print the global x.\n\nInput:\nOne line — an integer n (from 0 to 10).\n\nOutput:\nn lines «локальная» (local) — one for each call, then one line «глобальная» (global).",
    "method": "The assignment x = \"локальная\" inside the function creates a new local variable that shadows the global one only inside show(). The global x doesn't change."
   },
   {
    "q": "A word counter. Declare the global variables count = 0 and letters = 0. Write a function register(word) that uses global to increase count by 1 and letters by the length of the word. Call register for each word.\n\nInput:\nOne line — words separated by spaces (at least one).\n\nOutput:\nTwo lines:\n1) «Слов: N» (Words: N);\n2) «Букв: M» (Letters: M), where M is the sum of the lengths of all the words.",
    "method": "Without the global declaration, the line count += 1 would cause an UnboundLocalError: Python would consider count a local variable. You can declare several names at once in one global statement, separated by commas."
   },
   {
    "q": "A bank account. The global variable balance stores the balance. Write functions deposit(amount) (adding money) and withdraw(amount) (taking money out) that change balance through global. If there isn't enough money for a withdrawal, withdraw prints «Недостаточно средств» (Insufficient funds), exits with an empty return and doesn't change the balance.\n\nInput:\nThe first line contains an integer balance (the starting balance, from 0 to 10000).\nThe second line contains an integer n (from 1 to 10) — the number of operations.\nThen n lines of the form «+ amount» or «- amount» (the amount is a positive integer).\n\nOutput:\nThe messages «Недостаточно средств» for failed withdrawals (if there were any), and at the end the line «Баланс: X» (Balance: X).",
    "method": "Both functions assign a new value to the global variable, so each of them needs its own global balance declaration. An empty return ends withdraw early if there isn't enough money."
   },
   {
    "q": "An event log. The global list log is empty at the start. Write a function add_entry(text) that adds to log the string «№. text», where № is the entry number (the length of the list plus 1). Note: global isn't needed here, because you call a list method rather than assign a new value to the name log.\n\nInput:\nThe first line contains an integer n (from 1 to 10).\nThen n lines — the texts of the events.\n\nOutput:\nAll the log entries, each on a separate line.",
    "method": "The name log is only read inside the function: we take the global list and call its append(). There is no assignment log = ..., so Python doesn't create a local variable, and no global declaration is required."
   },
   {
    "q": "Issuing numbers. The global variable last_id = 0. Write a function next_id() that uses global to increase last_id by 1 and returns the new value. Give a number to each user.\n\nInput:\nThe first line contains an integer n (from 1 to 10).\nThen n lines — user names.\n\nOutput:\nn lines of the form «№: name», for example «1: Аня».",
    "method": "A local variable would be created anew on every call, and the function would always return 1. A global variable keeps its value between calls, and global allows you to change it."
   },
   {
    "q": "A record. The global variable best stores the best result (at the start — the first number of the input). Write a function update(score): if score is greater than best, it writes it into best through global and returns True, otherwise it returns False. For each next result, print «рекорд» (record) or «нет» (no).\n\nInput:\nOne line — integers separated by spaces (at least two). The first number is the starting record, the rest are new results.\n\nOutput:\nFor each result except the first, the line «рекорд» or «нет», and at the end the line «Лучший: X» (Best: X).",
    "method": "The function both changes the global variable and returns a boolean value, which is used right away in the condition. The slice parts[1:] skips the first number — the starting record."
   },
   {
    "q": "Write a function count_vowels(text) inside which a variable count = 0 and a nested function check(ch) are created. check uses nonlocal to increase count by 1 if ch is a vowel (one of «аеёиоуыэюя», case-insensitive). count_vowels calls check for each character and returns count.\n\nInput:\nOne line — a text in Russian.\n\nOutput:\nOne number — the number of vowels.",
    "method": "count is a variable of the outer function count_vowels. The nested function check can read it, but to change it (count += 1) the declaration nonlocal count is needed. Without it, an UnboundLocalError would occur."
   },
   {
    "q": "Write a function positive_stats(numbers) that has the variables total = 0 and amount = 0 and a nested function add(x) inside it. add uses nonlocal to add x to total and increase amount by 1, but only if x is positive. The function positive_stats calls add for each number and returns two values: amount and total.\n\nInput:\nOne line — integers separated by spaces (at least one).\n\nOutput:\nOne line — the number of positive numbers and their sum, separated by a space.",
    "method": "You can list several names separated by commas in one nonlocal statement. Each call of positive_stats creates its own total and amount, so the function can be called many times and the values won't get mixed up."
   },
   {
    "q": "Analyzing lines. The global variable analyses = 0 counts the calls. Write a function analyze(sentence): it uses global to increase analyses by 1; inside it there are the variables longest = \"\" and long_count = 0 and a nested function consider(word), which uses nonlocal to remember the longest word (if lengths are equal, the first one stays) and to count words of 5 or more letters. analyze returns longest and long_count.\n\nInput:\nThe first line contains an integer n (from 1 to 5).\nThen n lines — sentences of words separated by spaces (each has at least one word, no punctuation marks).\n\nOutput:\nFor each sentence, a line «самое длинное слово, количество длинных слов» (the longest word and the number of long words, separated by a space), and at the end the line «Анализов: N» (Analyses: N).",
    "method": "Both statements are at work here: global changes a file-level variable, and nonlocal changes the variables of the outer function analyze. The strict comparison len(word) > len(longest) keeps the first of the words with the same length."
   }
  ],
  "quiz": [
   {
    "q": "What is the scope of a variable?",
    "o": [
     "The data type of the variable",
     "The part of the program in which the variable name is available",
     "The amount of memory for the variable",
     "The running time of the program"
    ],
    "e": "Scope determines where in the program a variable name can be used."
   },
   {
    "q": "What will the program print?\n\ndef f():\n    y = 5\n\nf()\nprint(y)",
    "o": [
     "5",
     "None",
     "NameError",
     "0"
    ],
    "e": "y is a local variable of the function f; it isn't visible outside, so a NameError occurs."
   },
   {
    "q": "What will the program print?\n\nx = 10\n\ndef f():\n    x = 20\n\nf()\nprint(x)",
    "o": [
     "10",
     "20",
     "None",
     "An error"
    ],
    "e": "The assignment inside the function created a local x. The global x is still 10."
   },
   {
    "q": "What error does calling f() cause?\n\nn = 0\n\ndef f():\n    n += 1\n\nf()",
    "o": [
     "NameError",
     "SyntaxError",
     "UnboundLocalError",
     "None, n becomes 1"
    ],
    "e": "Because of the assignment, n is considered local in the whole function, and its value can't be read before the assignment — UnboundLocalError."
   },
   {
    "q": "What will the program print?\n\nn = 0\n\ndef f():\n    global n\n    n += 1\n\nf()\nf()\nprint(n)",
    "o": [
     "0",
     "1",
     "2",
     "An error"
    ],
    "e": "global n binds the name to the global variable; two calls increase it to 2."
   },
   {
    "q": "Do you need global to add an element to the global list items with the append() method inside a function?",
    "o": [
     "Yes, always",
     "No: a method call doesn't assign a new value to the name",
     "You need nonlocal",
     "It's impossible altogether"
    ],
    "e": "global is needed only for assigning to a name. items.append(...) just changes the existing object."
   },
   {
    "q": "What will the program print?\n\ndef outer():\n    x = 1\n    def inner():\n        nonlocal x\n        x = 5\n    inner()\n    return x\n\nprint(outer())",
    "o": [
     "1",
     "5",
     "None",
     "An error"
    ],
    "e": "nonlocal x binds the x of the inner function to the x of the outer one, so inner changes it to 5."
   },
   {
    "q": "How does nonlocal differ from global?",
    "o": [
     "It doesn't",
     "nonlocal works with a variable of the nearest outer function, global with a file-level variable",
     "nonlocal creates a new local variable",
     "global works only with lists"
    ],
    "e": "nonlocal is for the enclosing function, global is for the global scope."
   },
   {
    "q": "In what order does Python look up a variable name?",
    "o": [
     "Global, local, built-in, enclosing",
     "Built-in, global, enclosing, local",
     "Local, enclosing, global, built-in",
     "Only local and global"
    ],
    "e": "The LEGB rule: Local, Enclosing, Global, Built-in."
   },
   {
    "q": "What will the program print?\n\ndef counter():\n    c = 0\n    c += 1\n    return c\n\nprint(counter(), counter())",
    "o": [
     "1 2",
     "1 1",
     "0 1",
     "An error"
    ],
    "e": "Local variables are created anew on every call, so 1 is returned both times."
   }
  ]
 }
});
