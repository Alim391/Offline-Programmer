addTranslations("en", {
 "pyj-4-1": {
  "body": "\n## Numbers in Python: why three different types\nAlmost every program counts something: age, the price of a product, points in a game, temperature, distance, a page number. You have already met numbers in previous lessons: the `int()` function turned entered text into an integer, and `float()` turned it into a decimal number. Now let's look at numbers in detail.\n\nPython has three built-in numeric types:\n- `int` — integers: `5`, `0`, `-17`, `1000000`;\n- `float` — real (decimal) numbers: `3.14`, `-0.5`, `2.0`;\n- `complex` — complex numbers: `3+4j`, `2j`.\n\nEvery value in Python has a type, and you can check it with the already familiar `type()` function:\n\n```python\nprint(type(42))      # <class 'int'>\nprint(type(3.14))    # <class 'float'>\nprint(type(2j))      # <class 'complex'>\n```\n\nWhy do we need different types? Because numbers behave differently. Integers are stored absolutely exactly and are suitable for counting objects. Decimal numbers are needed for measurements (height, weight, price), but they are stored approximately. Complex numbers are used in engineering and scientific calculations. Understanding the difference between them will save you from many mistakes in the future.\n\n## Integers: int\n### What is int\nThe `int` type (from *integer*, a whole number) stores numbers without a fractional part: positive, negative and zero. It is used to count anything that cannot be \"cut into pieces\": the number of students, a house number, a year, the number of attempts.\n\n```python\nstudents = 25\nyear = 2024\ntemperature = -12\nzero = 0\nprint(students, year, temperature, zero)   # 25 2024 -12 0\nprint(type(temperature))                   # <class 'int'>\n```\n\nA number written directly in the code is called a **literal**. `25`, `2024`, `-12` are integer literals.\n\n### Integers have no limit\nIn many programming languages an integer is limited in size (for example, no more than two billion). Python has no such limit: an integer can be as large as you like, as long as the computer has enough memory.\n\n```python\nbig = 123456789012345678901234567890123456789\nprint(big)          # 123456789012345678901234567890123456789\nprint(type(big))    # <class 'int'>\n```\n\n> Integers in Python are always exact: no matter how many digits there are, none of them will be lost.\n\n### Underscores for readability\nLong numbers are hard to read: is `1000000000` a billion or a hundred million? Python lets you separate digit groups with an underscore `_`. Underscores do not affect the value of the number and are not shown when it is printed.\n\n```python\npopulation = 8_100_000_000\nprice = 1_500\nprint(population)   # 8100000000\nprint(price)        # 1500\n```\n\nRules: an underscore may only be placed between digits. You cannot start or end a number with it, and you cannot put two in a row: `1__000` and `1000_` are syntax errors.\n\n### Leading zeros are not allowed in literals\nYou cannot write `007` in code — Python raises a `SyntaxError`. The exception is zero itself: `0` and `000` are allowed. The `int()` function, however, happily accepts a string with leading zeros:\n\n```python\nprint(int(\"007\"))     # 7\nprint(int(\"-0042\"))   # -42\n```\n\n### Binary, octal and hexadecimal notation\nWe usually write numbers in the decimal system (digits 0 to 9). But computers work with binary numbers, and programmers often use hexadecimal notation (for example, for colors on web pages: `#FF0000`). Python understands integer literals in different number systems by their prefix:\n- `0b` — binary (digits 0 and 1);\n- `0o` — octal (digits 0 to 7);\n- `0x` — hexadecimal (digits 0–9 and letters a–f).\n\n```python\nprint(0b1010)    # 10\nprint(0o17)      # 15\nprint(0xFF)      # 255\nprint(type(0xFF))   # <class 'int'>\n```\n\nNote: this is not a separate type, just another way to write an ordinary integer. `print()` always shows it in the decimal system.\n\n### Common mistakes with int\n- A comma instead of a dot, or spaces inside a number: `1 000` is an error; write `1000` or `1_000`.\n- `int(\"3.5\")` raises `ValueError`: a string with a dot is not a valid integer.\n- `int(\"\")` (an empty string) and `int(\"abc\")` also raise `ValueError`.\n\n## Real numbers: float\n### What is float\nThe `float` type (from *floating point*) stores decimal numbers. The fractional part is separated by a **dot**, not a comma as is customary in some languages.\n\n```python\npi = 3.14159\nheight = 1.75\ndebt = -250.5\nprint(pi, height, debt)   # 3.14159 1.75 -250.5\nprint(type(height))       # <class 'float'>\n```\n\nA number becomes a float if it contains a dot, even when the fractional part is zero:\n\n```python\na = 5\nb = 5.0\nprint(type(a))   # <class 'int'>\nprint(type(b))   # <class 'float'>\nprint(b)         # 5.0\n```\n\nYou can omit the zero before or after the dot: `.5` is `0.5`, and `5.` is `5.0`. But for readability it is better to write the number in full.\n\n```python\nprint(.5)    # 0.5\nprint(5.)    # 5.0\n```\n\n### Scientific notation\nVery large and very small numbers are convenient to write in exponential (scientific) notation: `1.5e3` means \"1.5 multiplied by 10 to the power of 3\", that is, 1500.0. The letter `e` (or `E`) reads as \"times 10 to the power of\".\n\n```python\nprint(1e3)       # 1000.0\nprint(2.5e-3)    # 0.0025\nprint(6.02e23)   # 6.02e+23\nprint(1e16)      # 1e+16\n```\n\nRemember: a number in scientific notation is always a `float`, even `1e3`. Python itself switches to this notation when printing very large (from `1e16`) and very small numbers.\n\n### Float precision\nReal numbers are stored in memory approximately — about 15–17 significant digits. If there are more digits, the extra ones are dropped:\n\n```python\nprint(1.2345678901234567890)   # 1.2345678901234567\nprint(123456789012345678.0)    # 1.2345678901234568e+17\n```\n\nBecause of this, `float` is not suitable where absolute precision is required (for example, when counting money in a bank). We will talk more about rounding errors in the lesson on arithmetic.\n\n### Special values: inf and nan\nThe `float()` function can create special values: infinity `inf` and \"not a number\" `nan`. They appear in scientific calculations and data processing.\n\n```python\nprint(float(\"inf\"))    # inf\nprint(float(\"-inf\"))   # -inf\nprint(float(\"nan\"))    # nan\n```\n\n### The is_integer() method\nA float has a **method** `is_integer()`. A method is a function that \"belongs\" to a value and is called with a dot: `value.method()`. The `is_integer()` method returns `True` if the fractional part is zero:\n\n```python\nx = 7.0\ny = 7.25\nprint(x.is_integer())   # True\nprint(y.is_integer())   # False\n```\n\n### Common mistakes with float\n- A comma instead of a dot: `3,14` in code is not a number but two values, `3` and `14`. And `float(\"3,14\")` raises `ValueError`.\n- Expecting absolute precision: `float` stores a number approximately.\n- Confusing `5` and `5.0`: the values are equal, but the types differ.\n\n## Complex numbers: complex\n### What is complex\nA complex number consists of two parts: a **real** part and an **imaginary** part. In mathematics the imaginary unit is denoted by the letter i, while in Python (as in electrical engineering) it is the letter `j`. The notation `3+4j` means: real part 3, imaginary part 4.\n\n```python\nz = 3+4j\nprint(z)          # (3+4j)\nprint(type(z))    # <class 'complex'>\nprint(2j)         # 2j\nprint(-1.5j)      # (-0-1.5j)\n```\n\nWhen printing, Python puts a complex number in parentheses if it has a non-zero real part. A purely imaginary number (`2j`) is printed without parentheses.\n\nComplex numbers are needed in electrical engineering (AC circuit calculations), signal and sound processing, physics and mathematics. They are rare in everyday programs, but you should know about them: this is one of Python's three built-in numeric types.\n\n### The letter j goes right after the number\nThe imaginary unit must be written as `1j`, not just `j`. Python treats a lone `j` as a variable name and raises `NameError`.\n\n```python\nz = 1j\nprint(z)      # 1j\n```\n\n### Parts of a complex number: real and imag\nThe real and imaginary parts can be obtained through the **attributes** `.real` and `.imag` (an attribute is a value stored \"inside\" an object and accessed with a dot, without parentheses). Both parts are always of type `float`:\n\n```python\nz = 3+4j\nprint(z.real)   # 3.0\nprint(z.imag)   # 4.0\nprint(type(z.real))   # <class 'float'>\n```\n\nThe `conjugate()` method returns the **conjugate** number — the one with the opposite sign of the imaginary part:\n\n```python\nz = 3+4j\nprint(z.conjugate())   # (3-4j)\n```\n\n### The complex() function\nThe `complex()` function creates a complex number from two numbers (the real and imaginary parts) or from a string:\n\n```python\nprint(complex(3, 4))      # (3+4j)\nprint(complex(5))         # (5+0j)\nprint(complex(0, 2))      # 2j\nprint(complex(\"1-2j\"))    # (1-2j)\nprint(complex(\"7\"))       # (7+0j)\n```\n\n> A string passed to `complex()` must not have spaces around the sign: `complex(\"3 + 4j\")` raises ValueError.\n\n## Converting numbers\n### Explicit conversion: int(), float(), complex()\nThe functions `int()`, `float()` and `complex()` turn a value into a number of the required type. Most often they convert strings read with `input()`, but you can also convert numbers of one type into another.\n\n**int()** applied to a decimal number simply **drops the fractional part** (it does not round!). For negative numbers this means moving toward zero:\n\n```python\nprint(int(3.99))    # 3\nprint(int(-3.99))   # -3\nprint(int(7.0))     # 7\n```\n\n**int()** applied to a string understands only integer notation. Spaces around the edges are allowed, but a dot is not:\n\n```python\nprint(int(\"  42  \"))   # 42\nprint(int(\"-15\"))      # -15\n# int(\"3.7\")  -> ValueError\n```\n\nIf the string contains a decimal number but you need an integer, convert in two steps — first to `float`, then to `int`:\n\n```python\ns = \"3.7\"\nprint(int(float(s)))   # 3\n```\n\n**float()** turns an integer or a string into a real number:\n\n```python\nprint(float(7))        # 7.0\nprint(float(\"2.50\"))   # 2.5\nprint(float(\"1e3\"))    # 1000.0\nprint(float(\" -.5 \"))  # -0.5\n```\n\n**complex()** turns a number or a string into a complex number. But the reverse — from `complex` to `int` or `float` — is not possible: `int(3+4j)` raises `TypeError`, because it is unclear what to do with the imaginary part. Use `.real` or `.imag`.\n\n```python\nprint(complex(2.5))   # (2.5+0j)\nz = 3+4j\nprint(int(z.real))    # 3\n```\n\n### Numbers and bool\nBoolean values are numbers too: `True` equals 1 and `False` equals 0. Conversely, `bool()` of a number gives `False` only for zero:\n\n```python\nprint(int(True))      # 1\nprint(float(False))   # 0.0\nprint(bool(0))        # False\nprint(bool(-7))       # True\nprint(bool(0.0))      # False\n```\n\n### Converting to other number systems\nThe `int()` function can take a second argument — the **base of the number system**. The string is then read as a number in that system:\n\n```python\nprint(int(\"1010\", 2))    # 10\nprint(int(\"17\", 8))      # 15\nprint(int(\"ff\", 16))     # 255\nprint(int(\"FF\", 16))     # 255\nprint(int(\"0x1f\", 16))   # 31\n```\n\nThe reverse conversion is done by the functions `bin()`, `oct()` and `hex()`. They return a **string** with a prefix:\n\n```python\nprint(bin(10))    # 0b1010\nprint(oct(8))     # 0o10\nprint(hex(255))   # 0xff\nprint(bin(-5))    # -0b101\n```\n\n### Implicit conversion\nWhen numbers of different types meet in one expression, Python itself converts them to the \"wider\" type: `int` → `float` → `complex`. For example, adding an integer and a decimal number gives a decimal number. You already know the `+` sign from mathematics; we will cover all arithmetic operations in detail in the next lesson.\n\n```python\nprint(1 + 2.0)          # 3.0\nprint(type(1 + 2.0))    # <class 'float'>\nprint(1 + 2j)           # (1+2j)\n```\n\n### Checking the type after conversion\nThe functions `type()` and `isinstance()` help make sure that the conversion produced the required type:\n\n```python\nn = int(\"12\")\nx = float(n)\nprint(type(n), type(x))           # <class 'int'> <class 'float'>\nprint(isinstance(x, float))       # True\nprint(isinstance(n, float))       # False\n```\n\n### Common conversion mistakes\n- `int(\"3.5\")` — `ValueError`. Solution: `int(float(\"3.5\"))`.\n- `float(\"3,5\")` — `ValueError`: in Python the fractional part is separated by a dot.\n- Expecting `int()` to round: `int(2.9)` gives `2`, not `3`.\n- `int(3+4j)` — `TypeError`: a complex number cannot be converted directly to an integer.\n- Forgetting to convert the input: `input()` always returns a string, even if the user entered digits.\n\n## Summary\n- `int` — exact integers of any size; you can write `1_000_000`, `0b1010`, `0xFF`.\n- `float` — approximate decimal numbers with a dot; there is scientific notation `1e3`, special values `inf` and `nan`, and the `is_integer()` method.\n- `complex` — complex numbers of the form `3+4j`; the parts are available through `.real` and `.imag`.\n- `int()` drops the fractional part, `float()` adds `.0`, `complex()` adds the imaginary part `0j`.\n- `int(string, base)` reads a number in another number system, and `bin()`, `oct()`, `hex()` do the reverse.\n",
  "tasks": [
   {
    "q": "The program receives an integer, possibly written with leading zeros (for example, 007). Convert the string to an integer and print it.\n\nInput:\nOne line — an integer from -10000 to 10000; there may be zeros before the digits and a minus sign before the number.\n\nOutput:\nPrint one integer without leading zeros.",
    "method": "The int() function reads a string containing an integer and drops leading zeros by itself: int(\"007\") gives 7. The minus sign is taken into account too."
   },
   {
    "q": "The program receives a decimal number written in any form valid in Python (for example, 3.50, .5 or 1e3). Convert it to float and print it.\n\nInput:\nOne line — a real number (possibly in scientific notation).\n\nOutput:\nPrint the number the way print() prints a float.",
    "method": "float() understands the usual notation with a dot, the short form (.5) and scientific notation (1e3 = 1000.0). print() shows the number in standard form: without extra trailing zeros, but always with a dot."
   },
   {
    "q": "The program receives a decimal number. Print its integer part, dropping the fractional part (without rounding). For negative numbers the fractional part is also simply dropped: -3.99 becomes -3.\n\nInput:\nOne line — a real number from -1000 to 1000.\n\nOutput:\nPrint one integer — the result of dropping the fractional part.",
    "method": "A string with a dot cannot be passed to int() directly — you will get a ValueError. So first float(), then int(). The int() function drops the fractional part, moving toward zero: int(3.99) = 3, int(-3.99) = -3."
   },
   {
    "q": "The program receives two integers: the real and the imaginary part. Create a complex number from them with the complex() function and print it.\n\nInput:\nThe first line contains an integer a (the real part), the second — an integer b (the imaginary part). Both are from -100 to 100.\n\nOutput:\nPrint the complex number the way print() prints it.",
    "method": "complex(a, b) creates the number a + bj. print() shows it in parentheses, for example (3+4j); if the real part is zero, there are no parentheses: 2j."
   },
   {
    "q": "The program receives a complex number as a string without spaces (for example, 3+4j). Print its real and imaginary parts.\n\nInput:\nOne line — a complex number in Python notation without spaces.\n\nOutput:\nOn the first line print the real part, on the second — the imaginary part (both as float).",
    "method": "complex() can parse a string like 3+4j. The parts of a complex number are stored in the attributes .real and .imag and are always of type float, so they are printed with a dot: 3.0 and 4.0."
   },
   {
    "q": "The program receives a number written in the binary system (only the digits 0 and 1). Print this number in the decimal system.\n\nInput:\nOne line — the binary notation of a non-negative number (from 1 to 30 digits, without the 0b prefix).\n\nOutput:\nPrint one integer in the decimal system.",
    "method": "The second argument of int() is the base of the number system. int(\"1010\", 2) reads the string as a binary number and returns 10."
   },
   {
    "q": "The program receives an integer in the decimal system. Print its notation in the binary, octal and hexadecimal systems.\n\nInput:\nOne line — an integer from -10000 to 10000.\n\nOutput:\nThree lines: the result of bin(), then oct(), then hex() for this number (with the prefixes 0b, 0o, 0x).",
    "method": "The functions bin(), oct() and hex() return a string with the number written in the required system, with a prefix. For a negative number the minus goes before the prefix: bin(-5) = -0b101."
   },
   {
    "q": "The program receives a number in the hexadecimal system (digits 0–9 and letters a–f or A–F, without a prefix). Print this number as a decimal integer and as a float.\n\nInput:\nOne line — the hexadecimal notation of a non-negative number (from 1 to 8 characters).\n\nOutput:\nOne line: the integer and the same number as a float, separated by a space.",
    "method": "int(string, 16) converts hexadecimal notation to an integer; letter case does not matter. float(n) adds .0. print() with two arguments separates them with a space."
   },
   {
    "q": "The program receives a real number. Determine whether its fractional part is zero and print the answer.\n\nInput:\nOne line — a real number from -1000 to 1000 (no more than two digits after the dot).\n\nOutput:\nOne line, separated by a space: the number itself as a float (the way print() prints it), then True if the number has no fractional part (for example, 7.0), otherwise False.",
    "method": "Values of type float have the is_integer() method: it returns True if the fractional part is zero. The method is called with a dot: x.is_integer()."
   },
   {
    "q": "The program receives a real number x. Print three conversions of this number: to an integer (dropping the fractional part), back to a float (from the resulting integer) and to a complex number (from the original x). Finally, print whether x is non-zero using bool().\n\nInput:\nOne line — a real number from -1000 to 1000.\n\nOutput:\nFour lines: int(x); float of that integer; complex(x); bool(x).",
    "method": "int(x) drops the fractional part, float(n) turns the integer back into a decimal (with .0), complex(x) adds the imaginary part 0j, and bool(x) gives False only for zero. Note: after int() the fractional part is lost forever."
   }
  ],
  "quiz": [
   {
    "q": "What is the type of the value 5.0?",
    "o": [
     "float",
     "int",
     "complex",
     "bool"
    ],
    "e": "The dot makes the number a real number (float), even if the fractional part is zero."
   },
   {
    "q": "What does print(int(-3.99)) output?",
    "o": [
     "-4",
     "-3.99",
     "-3",
     "A ValueError"
    ],
    "e": "int() drops the fractional part, moving toward zero, rather than rounding: the result is -3."
   },
   {
    "q": "What happens when int(\"3.5\") is executed?",
    "o": [
     "You get 3",
     "You get 4",
     "You get 3.5",
     "A ValueError"
    ],
    "e": "int() applied to a string understands only integer notation. You need float() first, then int()."
   },
   {
    "q": "What does print(1_000_000) output?",
    "o": [
     "1_000_000",
     "1000000",
     "1 000 000",
     "An error"
    ],
    "e": "Underscores in numeric literals exist only for readability and are not shown when printed."
   },
   {
    "q": "What does print(0xFF) output?",
    "o": [
     "0xFF",
     "ff",
     "FF",
     "255"
    ],
    "e": "0x is the prefix of hexadecimal notation. print() outputs an integer in the decimal system: 255."
   },
   {
    "q": "How do you correctly write the imaginary unit in Python?",
    "o": [
     "1j",
     "i",
     "j",
     "1i"
    ],
    "e": "The imaginary unit is written as 1j. Python will treat a lone j as a variable name."
   },
   {
    "q": "What does print((3+4j).imag) output?",
    "o": [
     "4",
     "4.0",
     "4j",
     "(0+4j)"
    ],
    "e": "The .real and .imag attributes are always of type float, so 4.0 is printed."
   },
   {
    "q": "What does int(\"1010\", 2) return?",
    "o": [
     "1010",
     "2",
     "10",
     "An error"
    ],
    "e": "The second argument is the base of the number system. Binary 1010 equals decimal 10."
   },
   {
    "q": "What is the type of the result of the expression 1 + 2.0?",
    "o": [
     "float",
     "int",
     "complex",
     "str"
    ],
    "e": "When int and float are mixed, Python converts the result to the wider type, float: you get 3.0."
   },
   {
    "q": "What does print(float(\"1e3\")) output?",
    "o": [
     "1e3",
     "1000",
     "A ValueError",
     "1000.0"
    ],
    "e": "1e3 is scientific notation: 1 times 10 to the power of 3. float() returns 1000.0."
   }
  ]
 },
 "pyj-4-2": {
  "body": "## Arithmetic in Python\nA computer is, first and foremost, a calculating machine. In the previous lesson you learned what kinds of numbers there are: `int`, `float` and `complex`. Now let's learn how to calculate with them. Python has seven basic arithmetic operations:\n\n- `+` — addition;\n- `-` — subtraction;\n- `*` — multiplication;\n- `/` — division;\n- `//` — integer (floor) division;\n- `%` — remainder of division;\n- `**` — exponentiation.\n\nThe values an operation works on are called **operands**, and the sign itself is called an **operator**. In `7 + 2` the numbers 7 and 2 are operands and `+` is the operator. A combination of numbers, variables and operators is called an **expression**. Python evaluates an expression and gets a single value — the result.\n\n```python\nprint(7 + 2)     # 9\nresult = 7 * 2\nprint(result)    # 14\n```\n\nIt is customary to put one space around operators: `a + b`, not `a+b`. Python understands both, but the first is easier to read.\n\n> The order of evaluation is the same as in mathematics: first `**`, then `*`, `/`, `//`, `%`, then `+` and `-`; parentheses `( )` are evaluated first. We will discuss precedence in detail in the next lesson.\n\n## Addition +\nThe `+` operator adds two numbers. If both operands are integers, the result is an integer too. If at least one is a `float`, the result is a `float`.\n\n```python\nprint(2 + 3)       # 5\nprint(2 + 3.0)     # 5.0\nprint(-10 + 4)     # -6\na = 15\nb = 27\ntotal = a + b\nprint(total)       # 42\n```\n\nYou can add several numbers and variables at once:\n\n```python\nx = 1\ny = 2\nz = 3\nprint(x + y + z + 10)   # 16\n```\n\nA typical task is to read two numbers and print their sum. Don't forget to convert the input: `input()` returns a string, and for strings `+` means joining, not addition (more on this in the lesson about strings).\n\n```python\na = int(input())   # entered 5\nb = int(input())   # entered 7\nprint(a + b)       # 12\n```\n\nWithout `int()` you would get `57` instead of 12 — two strings joined together. This is one of the most common beginner mistakes.\n\n## Subtraction -\nThe `-` operator subtracts the right number from the left one. The result type is determined the same way as for addition.\n\n```python\nprint(10 - 3)      # 7\nprint(3 - 10)      # -7\nprint(5.5 - 0.5)   # 5.0\nprint(10 - -3)     # 13\n```\n\nA `-` sign before a number or variable (without a left operand) is the **unary minus**: it changes the sign of the value.\n\n```python\nt = 12\nprint(-t)      # -12\nprint(- -t)    # 12\n```\n\nExample: how many years are left until the 100th birthday?\n\n```python\nage = 37\nprint(100 - age)   # 63\n```\n\n## Multiplication *\nThe `*` operator multiplies numbers. Note: you cannot omit the multiplication sign as you do in mathematics. Writing `2x` is an error; you need `2 * x`.\n\n```python\nprint(6 * 7)       # 42\nprint(2.5 * 4)     # 10.0\nprint(-3 * 3)      # -9\nx = 5\nprint(2 * x)       # 10\n```\n\nIntegers in Python are unlimited, so multiplication never \"overflows\":\n\n```python\nprint(123456789 * 987654321)   # 121932631112635269\n```\n\nExample: the cost of a purchase is the price multiplied by the quantity.\n\n```python\nprice = 120\ncount = 3\nprint(price * count)   # 360\n```\n\n## Division /\nThe `/` operator performs **regular (true) division**. Its main feature: the result is **always** of type `float`, even if the numbers divide evenly.\n\n```python\nprint(7 / 2)     # 3.5\nprint(6 / 3)     # 2.0\nprint(1 / 4)     # 0.25\nprint(type(6 / 3))   # <class 'float'>\n```\n\n### Division by zero\nYou cannot divide by zero. Python stops the program with a `ZeroDivisionError`. This also applies to `//` and `%`.\n\n```python\n# print(5 / 0)   -> ZeroDivisionError: division by zero\n```\n\n### Imprecision of real numbers\nReal numbers are stored in binary form approximately, so some results look unexpected:\n\n```python\nprint(0.1 + 0.2)    # 0.30000000000000004\nprint(1 / 3)        # 0.3333333333333333\nprint(10 / 4)       # 2.5\n```\n\nThis is not a bug in Python but a property of how all computers store decimal numbers. In the next lesson you will learn to round results with the `round()` function.\n\n## Integer division //\nThe `//` operator divides and **rounds the result down** — to the nearest integer that is not greater than the exact quotient. If both operands are integers, the result is an `int`.\n\n```python\nprint(7 // 2)     # 3\nprint(20 // 6)    # 3\nprint(9 // 3)     # 3\nprint(2 // 5)     # 0\n```\n\nInteger division answers the question \"how many whole times does it fit\": how many full boxes of 6 items can be made from 20 items? `20 // 6` = 3.\n\n```python\nminutes = 135\nhours = minutes // 60\nprint(hours)   # 2\n```\n\n### Negative numbers and //\n\"Down\" means toward the smaller number on the number line, not toward zero. So for negative numbers the result differs from simply dropping the fractional part:\n\n```python\nprint(-7 // 2)        # -4   (exactly -3.5, rounded down is -4)\nprint(int(-7 / 2))    # -3   (int() drops the fractional part)\n```\n\nThis is a common trap: `//` and `int()` give different results for negative numbers.\n\n### // with real numbers\nIf at least one operand is a `float`, the result is a `float` too, but still without a fractional part:\n\n```python\nprint(7.5 // 2)    # 3.0\nprint(7 // 2.0)    # 3.0\n```\n\n## Remainder %\nThe `%` operator returns the **remainder** of integer division. For example, we divide 17 apples among 5 people: each gets 3 (`17 // 5`), and 2 apples are left over (`17 % 5`).\n\n```python\nprint(17 % 5)    # 2\nprint(10 % 2)    # 0\nprint(7 % 10)    # 7\nprint(0 % 3)     # 0\n```\n\nThe operations `//` and `%` are always linked by the equality: `a == (a // b) * b + a % b`.\n\n```python\na = 17\nb = 5\nprint(a // b, a % b)          # 3 2\nprint((a // b) * b + a % b)   # 17\n```\n\n### Where the remainder comes in handy\n- **Parity**: `n % 2` is 0 for even numbers and 1 for odd numbers.\n- **Last digit**: `n % 10` is the last digit of a non-negative number, and `n // 10` is the number without its last digit.\n- **Digits of a number**: for a three-digit number `n`, the hundreds are `n // 100`, the tens are `n // 10 % 10`, the units are `n % 10`.\n- **Time**: `seconds // 60` gives the full minutes, `seconds % 60` the remaining seconds.\n\n```python\nn = 4729\nprint(n % 2)      # 1  (odd)\nprint(n % 10)     # 9  (last digit)\nprint(n // 10)    # 472\ntotal = 3725\nprint(total // 3600, total % 3600 // 60, total % 60)   # 1 2 5\n```\n\n### Remainder with negative numbers\nIn Python the sign of the remainder matches the sign of the **divisor** (the right number). This follows from the fact that `//` rounds down:\n\n```python\nprint(-7 % 3)    # 2   (because -7 // 3 == -3, and -3 * 3 + 2 == -7)\nprint(7 % -3)    # -2\nprint(7.5 % 2)   # 1.5\n```\n\nTo avoid confusion, work with non-negative numbers in tasks about digits and parity.\n\n## Exponentiation **\nThe `**` operator raises a number to a power: `2 ** 3` is 2 · 2 · 2 = 8. There must be no space between the asterisks.\n\n```python\nprint(2 ** 3)      # 8\nprint(10 ** 6)     # 1000000\nprint(5 ** 0)      # 1\nprint(2 ** 100)    # 1267650600228229401496703205376\n```\n\nA negative exponent gives a fraction (the result is a `float`):\n\n```python\nprint(2 ** -1)     # 0.5\nprint(10 ** -2)    # 0.01\n```\n\nA fractional exponent is a root: `x ** 0.5` is the square root, `x ** (1 / 3)` is the cube root.\n\n```python\nprint(9 ** 0.5)    # 3.0\nprint(2 ** 0.5)    # 1.4142135623730951\n```\n\n### Two traps with exponentiation\nThe unary minus is applied **after** exponentiation, so `-2 ** 2` is `-(2 ** 2)`:\n\n```python\nprint(-2 ** 2)     # -4\nprint((-2) ** 2)   # 4\n```\n\nSeveral powers in a row are evaluated **from right to left**:\n\n```python\nprint(2 ** 3 ** 2)     # 512   (this is 2 ** 9)\nprint((2 ** 3) ** 2)   # 64\n```\n\n## Result types: summary\n- `int` and `int` with `+`, `-`, `*`, `//`, `%` give an `int`.\n- `/` always gives a `float`.\n- `**` with integers and a non-negative exponent gives an `int`; with a negative exponent, a `float`.\n- If at least one operand is a `float`, the result is a `float`.\n- If at least one operand is `complex`, the result is `complex` (but `//` and `%` do not work for complex numbers).\n\n```python\nprint((1+2j) * (3-1j))   # (5+5j)\nprint((1+2j) + 2)        # (3+2j)\n```\n\n## Parentheses\nTo change the order of operations, use parentheses — just as in mathematics:\n\n```python\na = 3\nb = 4\nprint(2 * a + b)       # 10\nprint(2 * (a + b))     # 14\n```\n\nFor example, the perimeter of a rectangle: `2 * (a + b)`. More on operator precedence in the next lesson.\n\n## A practical trick: division rounded up\nHow many buses with `k` seats are needed to carry `n` people? `n // k` rounds down and \"loses\" the people who didn't get a seat. The classic trick is to add `k - 1` before dividing:\n\n```python\nn = 50\nk = 12\nprint((n + k - 1) // k)   # 5\n```\n\nIf `n` is divisible by `k`, adding `k - 1` does not add an extra bus: `(48 + 11) // 12` = 4.\n\n## Common mistakes\n- Forgetting `int()` on input: `input() + input()` joins strings.\n- Expecting an integer from `/`: `6 / 3` gives `2.0`, not `2`. If you need an integer, use `//`.\n- Division by zero: `ZeroDivisionError`.\n- Omitting the multiplication sign: `2x` or `2(a + b)` is an error.\n- Writing `^` instead of `**`: in Python `^` is a completely different operation, not a power.\n- Confusing `//` and `int(/)` for negative numbers.\n\n## Summary\n- `+`, `-`, `*` work as in mathematics; the result type depends on the operand types.\n- `/` is regular division; the result is always a `float`.\n- `//` is division rounded down, `%` is the remainder; together they split a number into parts.\n- `**` is exponentiation; `x ** 0.5` is the square root.\n- Division by zero raises `ZeroDivisionError`.\n",
  "tasks": [
   {
    "q": "The program receives two integers. Print their sum.\n\nInput:\nThe first line contains an integer a, the second — an integer b (both from -10^9 to 10^9).\n\nOutput:\nPrint one integer — a + b.",
    "method": "Each input line must be converted to int, otherwise + will join the strings. Then simply add them."
   },
   {
    "q": "The program receives two integers a and b. Print their sum, difference and product.\n\nInput:\nThe first line contains an integer a, the second — an integer b (both from -10000 to 10000).\n\nOutput:\nThree lines: a + b, then a - b, then a * b.",
    "method": "Three operations, three print() calls. Pay attention to the order in the difference: a - b, not b - a."
   },
   {
    "q": "The program receives the length and width of a rectangle. Print its area and perimeter.\n\nInput:\nThe first line contains an integer a (the length), the second — an integer b (the width). Both are from 1 to 10000.\n\nOutput:\nOn the first line — the area (a * b), on the second — the perimeter (2 * (a + b)).",
    "method": "The area is the product of the sides. The perimeter is twice the sum of the sides; the parentheses force the addition to happen before the multiplication."
   },
   {
    "q": "The program receives two integers a and b. Print the result of regular division of a by b.\n\nInput:\nThe first line contains an integer a (from -1000 to 1000), the second — an integer b (from 1 to 100).\n\nOutput:\nPrint one number — a / b the way print() prints it.",
    "method": "The / operator always returns a float, even if the numbers divide evenly: 9 / 3 = 3.0."
   },
   {
    "q": "The program receives a number of minutes. Convert it to hours and minutes.\n\nInput:\nOne line — an integer n (from 0 to 100000), the number of minutes.\n\nOutput:\nOne line: the number of full hours and the remaining minutes, separated by a space.",
    "method": "n // 60 is how many full hours fit into n minutes, n % 60 is how many minutes are left."
   },
   {
    "q": "The program receives a three-digit number. Print the sum of its digits.\n\nInput:\nOne line — an integer n from 100 to 999.\n\nOutput:\nPrint one integer — the sum of the digits of n.",
    "method": "Hundreds are n // 100, tens are n // 10 % 10 (remove the last digit and take the new last one), units are n % 10. Then add them up."
   },
   {
    "q": "The program receives a number a and an exponent n. Print a to the power of n.\n\nInput:\nThe first line contains an integer a (from -10 to 10), the second — an integer n (from 0 to 100).\n\nOutput:\nPrint one integer — a ** n.",
    "method": "The ** operator raises a number to a power. Integers in Python are unlimited, so even 2 ** 100 is computed exactly."
   },
   {
    "q": "The program receives a number of seconds. Convert it to hours, minutes and seconds.\n\nInput:\nOne line — an integer s (from 0 to 1000000).\n\nOutput:\nOne line: hours, minutes and seconds separated by colons (without leading zeros), for example 1:2:5.",
    "method": "An hour has 3600 seconds: s // 3600 gives the full hours. Divide the remainder s % 3600 by 60 to get the minutes. s % 60 gives the remaining seconds. The parameter sep=\":\" puts a colon between the values."
   },
   {
    "q": "The program receives a non-negative integer n. Print its last digit, the remainder of division by 2 (0 — even, 1 — odd) and the number without its last digit.\n\nInput:\nOne line — an integer n from 0 to 10^9.\n\nOutput:\nThree lines: n % 10, then n % 2, then n // 10.",
    "method": "The remainder of division by 10 is the last digit; by 2, the parity indicator. Integer division by 10 \"cuts off\" the last digit."
   },
   {
    "q": "n people need to be transported by buses with k seats each. Print how many buses are needed and how many seats will remain empty.\n\nInput:\nThe first line contains an integer n (from 1 to 10^6) — the number of people, the second — an integer k (from 1 to 100) — the seats in one bus.\n\nOutput:\nTwo lines: the number of buses, then the number of empty seats in all buses.",
    "method": "You need division rounded up: (n + k - 1) // k. If n is divisible by k, adding k - 1 does not produce an extra bus. The empty seats are the total number of seats buses * k minus the number of people."
   }
  ],
  "quiz": [
   {
    "q": "What does print(6 / 3) output?",
    "o": [
     "2.0",
     "2",
     "0",
     "An error"
    ],
    "e": "The / operator always returns a float, even when the division is exact."
   },
   {
    "q": "What does print(7 // 2) output?",
    "o": [
     "3.5",
     "4",
     "3",
     "1"
    ],
    "e": "// is integer division rounded down: 3."
   },
   {
    "q": "What does print(17 % 5) output?",
    "o": [
     "3",
     "3.4",
     "12",
     "2"
    ],
    "e": "17 = 5 * 3 + 2, so the remainder is 2."
   },
   {
    "q": "What does print(-7 // 2) output?",
    "o": [
     "-3",
     "-4",
     "-3.5",
     "3"
    ],
    "e": "// rounds down, that is, toward the smaller number: the exact quotient is -3.5, rounded down it is -4."
   },
   {
    "q": "What does print(2 ** 3 ** 2) output?",
    "o": [
     "64",
     "36",
     "12",
     "512"
    ],
    "e": "Powers are evaluated from right to left: 3 ** 2 = 9, then 2 ** 9 = 512."
   },
   {
    "q": "What does print(-2 ** 2) output?",
    "o": [
     "-4",
     "4",
     "0",
     "An error"
    ],
    "e": "Exponentiation is performed before the unary minus: -(2 ** 2) = -4."
   },
   {
    "q": "What is the type of the result of 2 + 3.0?",
    "o": [
     "int",
     "float",
     "complex",
     "str"
    ],
    "e": "If at least one operand is a float, the result is a float too: 5.0."
   },
   {
    "q": "What happens when print(5 % 0) is executed?",
    "o": [
     "0 is printed",
     "5 is printed",
     "A ZeroDivisionError",
     "inf is printed"
    ],
    "e": "Division by zero is forbidden for /, // and %: Python raises ZeroDivisionError."
   },
   {
    "q": "How do you get the last digit of a non-negative number n?",
    "o": [
     "n % 10",
     "n // 10",
     "n / 10",
     "n ** 10"
    ],
    "e": "The remainder of division by 10 is the last digit of the number."
   },
   {
    "q": "What does print(9 ** 0.5) output?",
    "o": [
     "3",
     "4.5",
     "81",
     "3.0"
    ],
    "e": "A power of 0.5 is the square root; a fractional exponent gives a float: 3.0."
   }
  ]
 }
});
