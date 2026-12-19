addTranslations("en", {
 "pyj-6-1": {
  "body": "## A Program Asks Questions\nSo far our programs have only calculated and printed results: they added numbers, joined strings, changed letter case. But a real program constantly **asks questions** and gets a \"yes\" or \"no\" answer:\n\n- is the user 18 or older?\n- does the entered password match the correct one?\n- is there enough money in the account for the purchase?\n- is the number even?\n- does the word \"apple\" come before the word \"banana\" in alphabetical order?\n\nFor such questions Python has **comparison operators**, and the answer to a question is a value of a special type called **bool**. In this lesson we will look closely at both the type itself and all six comparison operators. In the next lesson we will learn to combine several questions into one, and in the lesson after that, to choose which code to run based on the answer (the `if` statement). For now we will simply print the answers on the screen.\n\n## The bool Data Type\nYou have already met this type in the lesson about the `bool()`, `type()` and `isinstance()` functions. Let's recall the key points and add something new.\n\n**bool** (named after the mathematician George Boole, who invented the algebra of logic) is the **logical type**. It has only **two** possible values: `True` (truth, \"yes\") and `False` (falsehood, \"no\"). There are no other values of type bool.\n\n```python\nanswer = True\nprint(answer)                 # True\nprint(type(answer))           # <class 'bool'>\nprint(type(False))            # <class 'bool'>\nprint(isinstance(True, bool)) # True\n```\n\nValues of type bool are also called **logical** or **Boolean** values. Most often they are not written by hand but **obtained** as the result of a comparison:\n\n```python\nage = 20\nis_adult = age >= 18\nprint(is_adult)          # True\nprint(type(is_adult))    # <class 'bool'>\n```\n\nHere the expression `age >= 18` is the question \"is the age greater than or equal to 18?\". Python computes the answer (`True`) and stores it in the variable `is_adult`. A variable holding a logical value is an ordinary variable: you can print it, pass it to functions and use it in expressions.\n\n### Good names for Boolean variables\nIt is customary to name a Boolean variable so that the name reads like a question or a statement: `is_adult`, `is_empty`, `has_ticket`, `can_vote`, `password_ok`. Then the code reads almost like plain text: \"is_adult — True\", that is, \"adult — yes\".\n\n### bool is a special kind of integer\nInside Python, the bool type is the \"little brother\" of the int type: `True` behaves like `1`, and `False` like `0`. We already saw this in the lesson about `bool()`:\n\n```python\nprint(True + True)        # 2\nprint(int(True))          # 1\nprint(int(False))         # 0\nprint(isinstance(True, int))  # True\n```\n\nThis property will be very useful in this lesson: comparison results can be **added and multiplied**, which means you can count how many conditions are met without any conditional statements.\n\n## The Values True and False\nRemember the spelling rules:\n\n- `True` and `False` are written **with a capital letter**. Python does not know the words `true`, `false`, `TRUE` and treats them as variable names: `print(true)` gives `NameError`.\n- `True` and `False` are **keywords** of the language. They cannot be used as variable names: `True = 5` raises `SyntaxError`.\n- `True` without quotes and `\"True\"` in quotes are different things. The first is a logical value, the second is an ordinary four-letter string.\n\n```python\nprint(True)              # True\nprint(\"True\")            # True  — looks the same, but it is a string!\nprint(type(True))        # <class 'bool'>\nprint(type(\"True\"))      # <class 'str'>\nprint(True == \"True\")    # False — a value and a string are not equal\n```\n\n### Boolean values in f-strings and in concatenation\nIn an f-string a Boolean value is inserted as the word `True` or `False`:\n\n```python\nage = 15\nprint(f\"Можно голосовать: {age >= 18}\")   # Можно голосовать: False  (Can vote: False)\n```\n\nBut when joining strings with the `+` sign, you must first turn it into a string with `str()`:\n\n```python\nok = 7 > 3\nprint(\"Ответ: \" + str(ok))     # Ответ: True  (Answer: True)\n# print(\"Ответ: \" + ok)        # TypeError: can only concatenate str (not \"bool\") to str\n```\n\n### Trap: bool(\"False\")\nRemember the rule of the `bool()` function: any **non-empty** string gives `True`. Therefore `bool(\"False\")` is `True`! The string `\"False\"` cannot be turned into the logical value `False` with the `bool()` function. If the user types \"True\" or \"False\", it is better to compare the string with the word:\n\n```python\ntext = \"False\"\nprint(bool(text))          # True  — the string is not empty\nprint(text == \"True\")      # False — this is the correct check\n```\n\n## Comparison Operators: General Rules\nPython has six comparison operators:\n\n- `==` — equal to;\n- `!=` — not equal to;\n- `>` — greater than;\n- `<` — less than;\n- `>=` — greater than or equal to;\n- `<=` — less than or equal to.\n\nGeneral rules for all six:\n\n- The result of a comparison is **always** `True` or `False`.\n- A comparison changes nothing: the variables stay the same.\n- Comparisons are performed **after** arithmetic. In the expression `a + 1 > b * 2`, first `a + 1` and `b * 2` are calculated, and then they are compared. Parentheses are not required, but you may add them for clarity.\n- Two-character operators are written **without a space and in this order**: `>=`, not `=>` and not `> =`.\n\n```python\na = 5\nb = 3\nprint(a + 1 > b * 2)     # 6 > 6 → False\nprint((a + 1) >= b * 2)  # 6 >= 6 → True\n```\n\n## The Equality Operator ==\n`a == b` answers the question \"are `a` and `b` equal?\".\n\n```python\nprint(5 == 5)              # True\nprint(5 == 7)              # False\nprint(2 + 2 == 4)          # True\nprint(\"кот\" == \"кот\")      # True\nprint(\"кот\" == \"Кот\")      # False — case matters\nprint(\"кот\" == \"кот \")     # False — extra space at the end\n```\n\n### = and == are completely different operators\nThis is the most common beginner mistake.\n\n- A single `=` sign is **assignment**: \"put the value into the variable\".\n- Two signs `==` are **comparison**: \"are they equal?\".\n\n```python\nx = 10           # assigned\nprint(x == 10)   # True — compared\n# print(x = 10)  # TypeError: 'x' is an invalid keyword argument for print()\n```\n\n### Comparing numbers of different types\nAn integer and a float are compared **by value**; the type does not get in the way:\n\n```python\nprint(5 == 5.0)     # True\nprint(1 == True)    # True — remember that True behaves like 1\nprint(0 == False)   # True\n```\n\n### A number and a string are never equal\nBut a string of digits and a number are different values, and `==` honestly answers `False` (there is no error):\n\n```python\nprint(5 == \"5\")         # False\nprint(\"5\" == str(5))    # True\nprint(int(\"5\") == 5)    # True\n```\n\nThis leads to a common mistake: `input()` returns a string, and comparing it with a number always gives `False`:\n\n```python\nanswer = input()        # the user entered 42\nprint(answer == 42)     # False — compared the string \"42\" with the number 42\nprint(int(answer) == 42)  # True\n```\n\n### The floating-point trap\nFloating-point numbers are stored in the computer approximately, so the result of a calculation may differ slightly from what you expect:\n\n```python\nprint(0.1 + 0.2)           # 0.30000000000000004\nprint(0.1 + 0.2 == 0.3)    # False!\n```\n\nFloating-point numbers are **not compared with `==` directly**. There are two reliable ways:\n\n```python\nx = 0.1 + 0.2\nprint(round(x, 6) == round(0.3, 6))   # True — compare rounded values\nprint(abs(x - 0.3) < 0.000001)        # True — the difference is less than a tiny number\n```\n\nThe second way reads like this: \"the numbers differ by less than one millionth, so we consider them equal\". The small tolerance number can be written more briefly: `1e-6` is the same as `0.000001` (the notation means \"1 times 10 to the power of −6\").\n\n### Equality and letter case\nTo compare strings ignoring case, convert **both** strings to the same case with the familiar `lower()` method. Extra spaces at the edges are removed by `strip()`:\n\n```python\na = \"  Москва\"\nb = \"МОСКВА\"\nprint(a == b)                                  # False\nprint(a.strip().lower() == b.strip().lower())  # True\n```\n\n## The Inequality Operator !=\n`a != b` is the question \"are `a` and `b` **different**?\". It is the exact opposite of `==`: if `==` gives `True`, then `!=` gives `False`, and vice versa.\n\n```python\nprint(5 != 3)            # True\nprint(5 != 5)            # False\nprint(\"да\" != \"нет\")     # True\nprint(\"Да\" != \"да\")      # True — different case\n```\n\nThe `!=` sign is read as \"not equal\". In many programming languages the exclamation mark means \"not\". It is written without a space: `!=`; the notations `=!` and `<>` are errors in Python 3.\n\n```python\npassword = \"qwerty\"\nattempt = \"qwerty1\"\nprint(attempt != password)    # True — wrong password\n```\n\n### Even or odd with == and !=\nThe remainder of dividing an even number by 2 is 0, and of an odd number, 1. With a comparison we turn this into a \"yes/no\" answer:\n\n```python\nn = 14\nprint(n % 2 == 0)    # True  — even\nprint(n % 2 != 0)    # False — not odd\nm = 7\nprint(m % 3 == 0)    # False — 7 is not divisible by 3\n```\n\nRemember this technique: \"`a` is divisible by `b`\" is `a % b == 0`.\n\n## Greater Than >\n`a > b` means \"is `a` strictly greater than `b`?\". Equality is **not included**:\n\n```python\nprint(10 > 3)      # True\nprint(3 > 10)      # False\nprint(5 > 5)       # False — 5 is not greater than 5\nprint(-1 > -5)     # True — on the number line −1 is to the right of −5\nprint(2.5 > 2)     # True\n```\n\nExample: is there enough money for the purchase, with some to spare?\n\n```python\nbalance = 1200\nprice = 999\nprint(balance > price)   # True\n```\n\n## Less Than <\n`a < b` means \"is `a` strictly less than `b`?\". It is the \"mirror image\" of the `>` operator: `a < b` always gives the same answer as `b > a`.\n\n```python\nprint(3 < 10)      # True\nprint(10 < 3)      # False\nprint(7 < 7)       # False\nprint(-10 < 0)     # True\n```\n\nA hint so you don't mix up the signs: the \"beak\" of the sign points to the **smaller** number, and the wide side to the larger one: `3 < 10`, `10 > 3`.\n\n### Chained comparisons\nIn Python, just as in mathematics, you can write a double inequality:\n\n```python\nx = 15\nprint(10 < x < 20)     # True — x is between 10 and 20\nprint(1 <= x <= 10)    # False\na, b, c = 1, 2, 3\nprint(a < b < c)       # True — the numbers are in ascending order\nprint(a < c < b)       # False\n```\n\nThe chain `a < b < c` means \"`a < b` **and at the same time** `b < c`\". Each comparison is checked between **neighbours**: `a` with `b`, then `b` with `c`. Note that `a` and `c` are not compared with each other: the expression `1 < 5 > 2` gives `True`, although it looks strange. Use chains only for clear expressions like \"value within a range\" and \"in ascending order\".\n\n## Greater Than or Equal To >=\n`a >= b` means \"is `a` greater than `b` **or equal** to it?\". Such a comparison is called **non-strict**: equality also counts.\n\n```python\nprint(18 >= 18)    # True — equal, it counts\nprint(20 >= 18)    # True\nprint(17 >= 18)    # False\n```\n\nStrict and non-strict comparisons are easy to confuse. Read the problem statement carefully:\n\n- \"not less than 18\", \"18 and older\", \"18 or more\" → `age >= 18`;\n- \"more than 18\", \"older than 18\" → `age > 18`.\n\nFor integers `x >= 18` is the same as `x > 17`, but the first form is clearer: it shows the boundary from the statement.\n\n## Less Than or Equal To <=\n`a <= b` means \"is `a` less than `b` **or equal** to it?\".\n\n```python\nprint(5 <= 5)      # True\nprint(4 <= 5)      # True\nprint(6 <= 5)      # False\n```\n\nExample: does the luggage fit within the 23 kg allowance?\n\n```python\nweight = 23.0\nprint(weight <= 23)      # True — exactly on the boundary, it passes\n```\n\nRemember the pairs of opposites: `a <= b` means \"not `a > b`\", and `a >= b` means \"not `a < b`\". For example, if a number is **not greater than** 100, then it is **less than or equal to** 100.\n\n## Comparing Strings\nThe operators `>`, `<`, `>=`, `<=` also work with strings. Strings are compared **alphabetically** (the term is \"lexicographically\"), like words in a dictionary: first the first characters, if they are equal then the second ones, and so on.\n\n```python\nprint(\"apple\" < \"banana\")   # True — a comes before b\nprint(\"кот\" < \"кошка\")      # True — \"кот\" vs \"кош\": т comes before ш\nprint(\"дом\" < \"домик\")      # True — a shorter beginning comes before the longer word\nprint(\"abc\" == \"abc\")       # True\n```\n\n### How Python compares characters\nIn fact, every character has a **number** in the Unicode character table, and Python compares exactly these numbers. You can find out a character's number with the `ord()` function (new for you: it takes a one-character string and returns a number):\n\n```python\nprint(ord(\"a\"), ord(\"b\"))   # 97 98\nprint(ord(\"A\"), ord(\"Z\"))   # 65 90\nprint(ord(\"а\"), ord(\"я\"))   # 1072 1103\n```\n\nThis leads to some traps:\n\n- **Uppercase letters are \"less than\" lowercase ones.** `\"Z\" < \"a\"` is `True` because 90 is less than 97. So `\"Яблоко\" < \"арбуз\"` is also `True`. To compare words alphabetically in a fair way, convert them to the same case: `a.lower() < b.lower()`.\n- **The Russian letter \"ё\" stands apart.** Its number (1105) is greater than that of \"я\", so `\"ёж\" > \"яма\"`.\n- **Numbers in strings are compared as text.** `\"10\" < \"9\"` is `True` because the character \"1\" comes before the character \"9\". To compare numbers, first turn the strings into numbers with `int()`.\n\n```python\nprint(\"Z\" < \"a\")                    # True\nprint(\"Banana\".lower() < \"apple\")   # False — ignoring case, b comes after a\nprint(\"10\" < \"9\")                   # True — text comparison!\nprint(int(\"10\") < int(\"9\"))         # False — number comparison\n```\n\n### A string and a number cannot be ordered\nThe `==` operator between a string and a number simply gives `False`, but `<`, `>`, `<=`, `>=` raise an error:\n\n```python\n# print(\"5\" < 3)\n# TypeError: '<' not supported between instances of 'str' and 'int'\n```\n\n## What You Can Do with a Comparison Result\nSince the result of a comparison is a bool value, and bool behaves like 0 and 1, you can do useful things with it without any conditions.\n\n### Store and print it\n```python\na, b = 7, 4\nbigger = a > b\nprint(bigger)               # True\nprint(f\"{a} > {b}: {bigger}\")   # 7 > 4: True\n```\n\n### Turn it into 0 or 1\n```python\nprint(int(3 > 2))    # 1\nprint(int(3 < 2))    # 0\n```\n\n### Count how many conditions are met\nThe sum of Boolean values equals the number of `True` values among them:\n\n```python\na, b, c = 5, -2, 8\npositive = (a > 0) + (b > 0) + (c > 0)\nprint(positive)      # 2 — there are two positive numbers\n```\n\nThe parentheses are required here: without them Python would first add the numbers (arithmetic comes before comparison), and the meaning would change.\n\n### Choose one of two values with arithmetic\nMultiplying by a comparison result \"switches on\" or \"switches off\" a term: multiplying by `True` keeps it as is, multiplying by `False` gives 0.\n\n```python\na, b = 3, 9\nbiggest = a * (a >= b) + b * (a < b)\nprint(biggest)       # 9\n```\n\nIf `a >= b`, the first term equals `a` and the second is zero; otherwise it is the other way round. This is a teaching trick: in the lesson about `if` you will learn a clearer way, but the trick shows well that `True` and `False` are the numbers 1 and 0.\n\n### String checks\nComparison combines nicely with the string methods and slices you already know:\n\n```python\nword = \"шалаш\"\nprint(word == word[::-1])      # True — the word is a palindrome\ns = \"Python\"\nprint(len(s) >= 6)             # True — the length is at least 6\nprint(s.find(\"y\") == 1)        # True — \"y\" is at position 1\nprint(s.count(\"o\") != 0)       # True — the letter \"o\" is present\n```\n\n## Common Mistakes\n- **`=` instead of `==`.** One equals sign assigns, two compare.\n- **`=>` or `=<` instead of `>=` and `<=`.** The \"greater/less\" sign always comes first.\n- **Comparing a string from `input()` with a number.** `input() == 5` is always `False`; you need `int(input()) == 5`.\n- **Comparing floats with `==`.** Use `round()` or the check `abs(a - b) < 1e-9`.\n- **Mixing up strict and non-strict comparison.** \"Not less than\" is `>=`, \"greater than\" is `>`.\n- **Forgetting about case.** `\"Да\" == \"да\"` is `False`. Convert strings to the same case.\n- **Comparing number strings alphabetically.** `\"100\" < \"25\"` is `True`; turn the strings into numbers.\n- **`true` with a lowercase letter.** Boolean values are written `True` and `False`.\n\n## Summary\n- The **bool** type has exactly two values: `True` and `False`; internally they behave like 1 and 0.\n- There are six comparison operators: `==`, `!=`, `>`, `<`, `>=`, `<=`; the result is always a bool.\n- Comparisons are performed after arithmetic; you can write chains like `a < x < b`.\n- Strings are compared character by character by the characters' numbers: uppercase comes before lowercase, digits in strings are compared as text.\n- Floats are compared with a tolerance, not with `==`.\n- A comparison result can be stored in a variable, printed, added to other results and multiplied by a number.\n\nIn the next lesson you will learn to combine several comparisons into one condition using `and`, `or` and `not`.",
  "tasks": [
   {
    "q": "Read two integers and print whether they are equal and whether they are different.\n\nInput:\nTwo lines: each contains an integer (from -1000 to 1000).\n\nOutput:\nTwo lines: the first is the result of the check \"the numbers are equal\" (True or False), the second is the result of the check \"the numbers are not equal\" (True or False).",
    "method": "The == operator answers the question \"are they equal?\", and != answers \"are they different?\". Their answers are always opposite. Don't forget int(): without it strings would be compared, and, for example, \"05\" and \"5\" would turn out to be different."
   },
   {
    "q": "Read a person's age and print whether they are an adult (18 years or older).\n\nInput:\nOne line — the age, an integer from 0 to 120.\n\nOutput:\nOne word: True if the age is not less than 18, otherwise False.",
    "method": "\"18 years or older\" is the non-strict comparison >=: exactly 18 also counts. A common mistake is to write age > 18; then an eighteen-year-old would turn out to be a minor."
   },
   {
    "q": "Read an integer and print whether it is even, and then whether it is divisible by 3.\n\nInput:\nOne line — an integer n (from -10^6 to 10^6).\n\nOutput:\nTwo lines: the first is True if n is even, otherwise False; the second is True if n is divisible by 3 without a remainder, otherwise False.",
    "method": "A number is divisible by k if the remainder of dividing it by k is zero: n % k == 0. This works for negative numbers too: -9 % 3 gives 0."
   },
   {
    "q": "Read two integers a and b and print the results of all six comparisons between them.\n\nInput:\nTwo lines: the first contains the integer a, the second the integer b (from -1000 to 1000).\n\nOutput:\nSix lines in this order: the result of a == b, a != b, a > b, a < b, a >= b, a <= b. Each line has the form \"<operator> <result>\", for example \"== False\".",
    "method": "Each comparison operator gives True or False. print() outputs the operator string and the result separated by a space. Note: when a == b, both non-strict comparisons (>= and <=) are true, and both strict ones (> and <) are false."
   },
   {
    "q": "Read three integers and print whether they are in strictly ascending order (each next one is greater than the previous one).\n\nInput:\nThree lines: each contains an integer (from -1000 to 1000).\n\nOutput:\nOne word: True if the first number is less than the second and the second is less than the third, otherwise False.",
    "method": "The chained comparison a < b < c checks two pairs of neighbours at once: a < b and b < c. If at least one comparison is false, the result is False. Equal numbers are not \"strictly ascending\", so 1, 2, 2 give False."
   },
   {
    "q": "The user enters two words. Print whether these words are the same if you ignore letter case and spaces at the edges.\n\nInput:\nTwo lines: each contains a word, possibly with spaces at the beginning and end and with letters in any case.\n\nOutput:\nOne word: True if the words match ignoring case and edge spaces, otherwise False.",
    "method": "String comparison takes every character into account, including case and spaces. So first both strings are brought to the same form: strip() removes spaces at the edges, lower() makes all letters lowercase. After that they can be compared with ==."
   },
   {
    "q": "Read two words and print whether the first word comes strictly before the second in alphabetical order, ignoring case.\n\nInput:\nTwo lines: each contains one word of Latin letters in any case.\n\nOutput:\nOne word: True if the first word (in lowercase) is less than the second (in lowercase), otherwise False.",
    "method": "Strings are compared character by character by the characters' numbers. Uppercase Latin letters have smaller numbers than lowercase ones, so \"Zoo\" < \"apple\" would give True. Converting both words to lowercase makes the comparison fair and \"alphabetical\"."
   },
   {
    "q": "Read two natural numbers written in digits and print the result of the comparison \"the first is less than the second\" twice: first comparing them as strings, then as numbers.\n\nInput:\nTwo lines: each contains a natural number from 1 to 100000 (without leading zeros).\n\nOutput:\nTwo lines: the first is the result of comparing the strings (True or False), the second is the result of comparing the numbers (True or False).",
    "method": "Strings are compared as text: by the first differing character. So \"10\" < \"9\" is True: the character \"1\" comes before the character \"9\". To compare the actual numbers, the strings must be converted to int. This task shows why input almost always needs to be converted before comparing."
   },
   {
    "q": "Read three integers and print how many of them are positive. Do not use the if statement: add up the comparison results.\n\nInput:\nThree lines: each contains an integer (from -1000 to 1000).\n\nOutput:\nOne integer — the number of positive numbers (greater than zero) among the three.",
    "method": "True behaves like 1 and False like 0, so the sum of the comparison results equals the number of conditions met. The parentheses are required: without them Python would first add the numbers and then compare. Zero is not positive: 0 > 0 gives False."
   },
   {
    "q": "Read three floats a, b and c and print whether the sum a + b equals c. Keep in mind that floats are stored approximately: consider numbers equal if they differ by less than 0.000001.\n\nInput:\nThree lines: each contains a decimal number with a point (from -1000 to 1000, at most 6 digits after the point).\n\nOutput:\nTwo lines: the first is the result of the direct comparison a + b == c (True or False), the second is the result of the comparison with tolerance (True or False).",
    "method": "Directly comparing floats is unreliable: 0.1 + 0.2 gives 0.30000000000000004, and == gives False. The reliable way is to check that the absolute value of the difference abs(a + b - c) is less than a small tolerance. The first output line shows the trap, the second gives the correct answer."
   }
  ],
  "quiz": [
   {
    "q": "How many values does the bool type have?",
    "o": [
     "One",
     "Two",
     "Three",
     "Any number"
    ],
    "e": "The bool type has exactly two values: True and False."
   },
   {
    "q": "What will print(type(3 > 2)) output?",
    "o": [
     "<class 'int'>",
     "True",
     "<class 'bool'>",
     "<class 'str'>"
    ],
    "e": "The result of any comparison is a value of type bool, and type() shows exactly the type: <class 'bool'>."
   },
   {
    "q": "Which notation is correct?",
    "o": [
     "print(x => 5)",
     "print(x > = 5)",
     "print(x =< 5)",
     "print(x >= 5)"
    ],
    "e": "Two-character operators are written without a space, with the \"greater/less\" sign first: >= and <=."
   },
   {
    "q": "What is the difference between x = 5 and x == 5?",
    "o": [
     "None",
     "The first is a comparison, the second is an assignment",
     "The first is an assignment, the second is a comparison",
     "The second raises an error"
    ],
    "e": "A single = sign puts a value into a variable; two signs == ask whether the values are equal."
   },
   {
    "q": "What will print(5 == \"5\") output?",
    "o": [
     "False",
     "True",
     "A TypeError error",
     "5"
    ],
    "e": "A number and a string are different values, so == gives False. There is no error: equality can be checked between any types."
   },
   {
    "q": "What will print(0.1 + 0.2 == 0.3) output?",
    "o": [
     "True",
     "False",
     "0.3",
     "An error"
    ],
    "e": "Floats are stored approximately: 0.1 + 0.2 = 0.30000000000000004. Floats are compared with a tolerance, for example abs(a - b) < 0.000001."
   },
   {
    "q": "What will print(\"10\" < \"9\") output?",
    "o": [
     "False",
     "An error",
     "True",
     "None"
    ],
    "e": "Strings are compared as text by the first character: \"1\" comes before \"9\", so the result is True."
   },
   {
    "q": "How do you write the condition \"age is not less than 18\"?",
    "o": [
     "age >= 18",
     "age > 18",
     "age <= 18",
     "age < 18"
    ],
    "e": "\"Not less than 18\" means \"18 or more\" — the non-strict comparison >=."
   },
   {
    "q": "What will print((3 > 1) + (2 > 5) + (4 == 4)) output?",
    "o": [
     "3",
     "True",
     "2",
     "1"
    ],
    "e": "True behaves like 1, False like 0: 1 + 0 + 1 = 2."
   },
   {
    "q": "What will print(1 < 5 < 3) output?",
    "o": [
     "An error",
     "5",
     "True",
     "False"
    ],
    "e": "The chain means 1 < 5 and 5 < 3. The second comparison is false, so the result is False."
   }
  ]
 },
 "pyj-6-2": {
  "body": "## Why Combine Conditions\nIn the previous lesson each comparison answered **one** question: \"is the age at least 18?\", \"does the password match?\". But in real life conditions are almost always compound:\n\n- access is allowed if the login is correct **and** the password is correct;\n- a discount applies if the customer is a student **or** a pensioner;\n- remind the user to save if the file is **not** saved;\n- a number fits if it is from 10 **to** 99.\n\nFor such questions Python has three **logical operators**:\n\n- `and` — \"and\": the answer is `True` when **both** conditions are true;\n- `or` — \"or\": the answer is `True` when **at least one** is true;\n- `not` — \"not\": flips the answer.\n\nMany other languages use the symbols `&&`, `||` and `!` instead, but in Python these are ordinary English words. That is why the code reads almost like a sentence:\n\n```python\nage = 25\nhas_ticket = True\nprint(age >= 18 and has_ticket)   # True\nprint(not has_ticket)             # False\n```\n\nIn addition, in this lesson we will take a closer look at the membership operator `in` (you already know it from strings), get acquainted with the identity operator `is`, and find out which values Python considers \"true\" and which \"false\". All of this will be needed in the very next block, where the `if` statement appears. For now, as before, we will simply print the answers on the screen.\n\n## The Logical Operator and\nThe expression `A and B` gives `True` only if **both** conditions are true. If at least one is false, the result is `False`. All the cases are conveniently written in a **truth table**:\n\n```text\nA       B       A and B\nTrue    True    True\nTrue    False   False\nFalse   True    False\nFalse   False   False\n```\n\nIt's easy to remember: `and` is a strict operator, it needs a \"yes\" from everyone.\n\n```python\nx = 7\nprint(x > 0 and x < 10)        # True  — both conditions are true\nprint(x > 0 and x % 2 == 0)    # False — x is odd\n\nlogin_ok = True\npassword_ok = False\nprint(login_ok and password_ok)   # False — wrong password\n```\n\n### Long chains of and\nThere can be as many conditions as you like: `a and b and c` is true only if **all three** are true. As soon as even one is false, the whole expression is false.\n\n```python\nage = 30\nincome = 50000\nhas_debt = False\nprint(age >= 21 and income >= 30000 and not has_debt)   # True\n```\n\n### and and chained comparisons\nThe check \"a number is within a range\" can be written in two ways: with `and` and with a chained comparison from the previous lesson. They mean the same thing:\n\n```python\nx = 42\nprint(x >= 10 and x <= 99)   # True\nprint(10 <= x <= 99)         # True — shorter and clearer\n```\n\nA chain fits when the same value is squeezed between two boundaries. But if the conditions are about different things (\"age at least 18 **and** has a ticket\"), you can't do without `and`.\n\n## The Logical Operator or\nThe expression `A or B` gives `True` if **at least one** of the conditions is true. `False` is obtained only when **both** are false:\n\n```text\nA       B       A or B\nTrue    True    True\nTrue    False   True\nFalse   True    True\nFalse   False   False\n```\n\n`or` is a lenient operator: a single \"yes\" is enough for it.\n\n```python\nday = \"сб\"\nprint(day == \"сб\" or day == \"вс\")   # True — a day off (\"сб\" = Sat, \"вс\" = Sun)\n\nage = 70\nis_student = False\nprint(is_student or age >= 65)      # True — the discount applies\n```\n\nNote: in programming, \"or\" is **not exclusive**. `True or True` is `True`. In everyday speech \"tea or coffee\" often means \"just one of them\", but in Python `or` allows both options at once.\n\n### A common mistake with or\nBeginners often write the way they speak: \"the day is Saturday or Sunday\":\n\n```python\nday = \"пн\"\nprint(day == \"сб\" or \"вс\")   # вс  — not what we wanted at all!\n```\n\nPython understands this as `(day == \"сб\") or (\"вс\")`. The first part is `False`, and the second is just the string `\"вс\"`, which nobody compared with anything. You will understand why exactly `вс` was printed a little later, in the section about truthiness. The main rule: **repeat the comparison for each option**:\n\n```python\nday = \"пн\"\nprint(day == \"сб\" or day == \"вс\")   # False — correct\n```\n\n### Exclusive \"or\"\nSometimes you need \"exactly one of two\": for example, exactly one of two numbers is positive. There is no separate operator for this, but for Boolean values the familiar `!=` works — \"the answers differ\":\n\n```python\na = 5\nb = -3\nprint((a > 0) != (b > 0))   # True — exactly one is positive\n```\n\n## The Logical Operator not\n`not` works with **one** value and flips it: `not True` is `False`, and `not False` is `True`.\n\n```text\nA       not A\nTrue    False\nFalse   True\n```\n\n```python\nprint(not True)      # False\nprint(not False)     # True\n\nsaved = False\nprint(not saved)     # True — the file is not saved\n\nn = 15\nprint(not n % 2 == 0)   # True — the number is not even\n```\n\n### not and comparisons\n`not` has **lower** precedence than comparisons, so `not x == 5` means `not (x == 5)`, which is the same as `x != 5`. But such code is harder to read. If there is a ready-made \"opposite\" operator, use it:\n\n- `not a == b` → better `a != b`;\n- `not a > b` → better `a <= b`;\n- `not a < b` → better `a >= b`.\n\n```python\nx = 3\nprint(not x == 5)   # True\nprint(x != 5)       # True — clearer this way\n```\n\n### Parentheses with not\nIf you need to negate a whole compound condition, put it in parentheses: `not (A and B)`. Without parentheses `not` applies only to the first condition.\n\n```python\nx = 15\nprint(not (x > 0 and x < 10))   # True — x is NOT in the range from 1 to 9\nprint(not x > 0 and x < 10)     # False — this is (not x > 0) and (x < 10)\n```\n\n## Order of Evaluation of Logical Operators\nOf the three operators, `not` binds the tightest, then `and`, and `or` the loosest. All of them are evaluated **after** arithmetic and comparisons. The full order, from first to last:\n\n- arithmetic: `**`, then `*`, `/`, `//`, `%`, then `+`, `-`;\n- comparisons: `==`, `!=`, `<`, `>`, `<=`, `>=`, as well as `in`, `not in`, `is`, `is not`;\n- `not`;\n- `and`;\n- `or`.\n\nSo in the expression `a or b and c`, `b and c` is evaluated first, and only then `or`:\n\n```python\nprint(True or False and False)     # True:  and goes first — False and False = False; True or False = True\nprint((True or False) and False)   # False: the parentheses changed the order\n```\n\n> If and and or are mixed in one expression, add parentheses even when they are not required. This saves you from mistakes and makes the code clearer.\n\n### Example: a leap year\nA year is a leap year if it is divisible by 4 but not divisible by 100, **or** if it is divisible by 400. In Python this is written almost word for word:\n\n```python\nyear = 1900\nprint((year % 4 == 0 and year % 100 != 0) or year % 400 == 0)   # False\nyear = 2000\nprint((year % 4 == 0 and year % 100 != 0) or year % 400 == 0)   # True\nyear = 2024\nprint((year % 4 == 0 and year % 100 != 0) or year % 400 == 0)   # True\n```\n\n### De Morgan's laws\nThere are two useful rules for \"moving\" `not` inside parentheses:\n\n- `not (A and B)` is the same as `not A or not B`;\n- `not (A or B)` is the same as `not A and not B`.\n\nThat is, when you move `not` inside, `and` turns into `or`, and vice versa. For example, \"the number is **not** in the range from 10 to 99\" can be written without `not`:\n\n```python\nx = 150\nprint(not (x >= 10 and x <= 99))   # True\nprint(x < 10 or x > 99)            # True — the same thing\n```\n\n## Short-Circuit Evaluation\nPython evaluates logical expressions **from left to right** and stops as soon as the answer is known. This is called **short-circuit evaluation**:\n\n- in `A and B`: if `A` is false, the whole expression is certainly false, and `B` **is not even evaluated**;\n- in `A or B`: if `A` is true, the whole expression is certainly true, and `B` **is not evaluated**.\n\nThis is easy to check. Division by zero raises a `ZeroDivisionError`. Let's put it on the right — if Python doesn't reach it, there will be no error:\n\n```python\nprint(False and 1 / 0)   # False — the division never happened\nprint(True or 1 / 0)     # True  — the right part is not needed\n# print(True and 1 / 0)  # ZeroDivisionError — here the right part had to be evaluated\n```\n\n### Guard checks\nShort-circuit evaluation is the basis of **guard checks**: first we make sure the action is safe, and only then do we perform it.\n\n```python\na = 10\nb = 0\nprint(b != 0 and a / b > 2)   # False — no division by zero happened\n# print(a / b > 2 and b != 0) # ZeroDivisionError — order matters!\n\ntext = \"\"\nprint(len(text) > 0 and text[0] == \"#\")   # False — and no IndexError\n```\n\nIn the second example `text[0]` on an empty string would raise an `IndexError`, but thanks to the length check it is never reached. The rule: **check first, then act**.\n\n## The Membership Operator in\nYou already know the `in` operator from the lesson about string length and iteration: `a in s` answers the question \"does the string `a` occur inside the string `s`?\". It is called the **membership operator**. The result, as with comparisons, is `True` or `False`.\n\n```python\ns = \"программирование\"\nprint(\"г\" in s)        # True  — the letter is there\nprint(\"грамм\" in s)    # True  — you can search for whole chunks\nprint(\"Про\" in s)      # False — case matters\nprint(\"\" in s)         # True  — the empty string is \"in\" any string\n```\n\n### The not in operator\nTo check that a substring is **absent**, there is a ready-made operator `not in`. You could also write `not (a in s)`, but `not in` reads more easily:\n\n```python\npassword = \"my secret\"\nprint(\" \" not in password)       # False — there is a space\nprint(not (\" \" in password))     # False — the same thing\nprint(\"!\" not in password)       # True  — there is no exclamation mark\n```\n\n### Case-insensitive in\nAs with comparison, case matters. To search ignoring case, convert both strings to the same case:\n\n```python\ntext = \"Я учу Python\"\nprint(\"python\" in text)                   # False\nprint(\"python\" in text.lower())           # True\n```\n\n### in together with and and or\nMembership checks are convenient to combine:\n\n```python\np = \"Hello#2024\"\nhas_symbol = \"!\" in p or \"#\" in p or \"?\" in p\nno_spaces = \" \" not in p\nprint(has_symbol and no_spaces)   # True\n```\n\n### in with a list of words\nRecall the `split()` method: it splits a string into parts and returns a **list**. The `in` operator also works with lists: `x in list` checks whether the list contains an element **exactly equal** to `x`. This lets you search for a **whole word** rather than a fragment:\n\n```python\ntext = \"кот и котёнок\"\nprint(\"котё\" in text)           # True  — a fragment of the string was found\nprint(\"котё\" in text.split())   # False — there is no such whole word\nprint(\"кот\" in text.split())    # True  — the word \"кот\" is there\n```\n\nWe will study lists in detail in a separate block; for now this technique is enough.\n\n## The Identity Operator is\nTo understand `is`, let's recall the lesson about variables: values live in memory as **objects**, and a variable is a label attached to an object. Each object has a number, which the `id()` function returns.\n\nTwo questions sound similar, but they are different questions:\n\n- `a == b` — \"are the values **equal**?\" (is the content the same);\n- `a is b` — \"is it **the same** object?\" (do both labels point to the same \"box\").\n\n`a is b` gives `True` exactly when `id(a) == id(b)`. Hence the name: the **identity** operator (identical means \"the very same\").\n\nThe difference is easy to see with the lists returned by `split()`: each call creates a **new** list.\n\n```python\na = \"1 2 3\".split()\nb = \"1 2 3\".split()\nc = a\nprint(a == b)   # True  — the content is the same\nprint(a is b)   # False — these are two different lists in memory\nprint(c is a)   # True  — c and a are labels of the same list\n```\n\nAn analogy: two identical new phones of the same model are **equal** (`==`), but they are **not the same** phone (`is`). Whereas \"my phone\" and \"the phone in my pocket\" are one and the same object.\n\n### The is not operator\nThe opposite question, \"are these **different** objects?\", is written `is not`:\n\n```python\na = \"x y\".split()\nb = \"x y\".split()\nprint(a is not b)   # True\n```\n\n### The value None\nThe main practical use of `is` is checking for the special value `None`. **None** means \"nothing\", \"no value\". It is a separate type with a single value:\n\n```python\nresult = None\nprint(result)         # None\nprint(type(result))   # <class 'NoneType'>\n```\n\n`None` is written with a capital letter, like `True` and `False`. It is not zero and not an empty string: it is exactly \"emptiness\", the absence of a value. Later you will meet `None` many times: for example, this is what functions that return nothing give back.\n\nThere is only **one** `None` object in a program, so it is customary to check for it with `is`:\n\n```python\nresult = None\nprint(result is None)       # True\nprint(result is not None)   # False\nscore = 0\nprint(score is None)        # False — zero is a value, not \"nothing\"\n```\n\n### Don't use is for numbers and strings\nFor numbers and strings, compare values with `==`. Python sometimes stores identical small numbers and short strings in a single object, and sometimes doesn't, so `is` gives an unpredictable answer for them. If you write `is` directly with a number or string literal, Python will even print a warning:\n\n```python\nx = 5\n# print(x is 5)\n# SyntaxWarning: \"is\" with 'int' literal. Did you mean \"==\"?\nprint(x == 5)   # True — the correct check\n```\n\nThe rule is simple: `is` is only for `None` (and for checking \"is this the same object\"); everything else goes through `==`.\n\n## Truthiness and Falsiness of Objects\nLogical operators work not only with `True` and `False`. Any value in Python can be asked: \"are you true or false?\". You have already done this with the `bool()` function. The rules are as follows.\n\nThe following are considered **false**:\n\n- `False` and `None`;\n- zero of any numeric type: `0`, `0.0`, `0j`;\n- the empty string `\"\"`;\n- an empty list (for example, the result of `\"\".split()`).\n\n**Everything else is true**: any non-zero numbers (including negative ones), any non-empty strings — even `\" \"` (a space), `\"0\"` and `\"False\"`.\n\n```python\nprint(bool(-1))           # True\nprint(bool(0.0))          # False\nprint(bool(\"0\"))          # True — a non-empty string!\nprint(bool(\" \"))          # True — a space is a character too\nprint(bool(None))         # False\nprint(bool(\"\".split()))   # False — an empty list\n```\n\nProgrammers call false values **falsy** and true values **truthy**.\n\n### not with any values\n`not` first determines the truthiness of a value and then flips it. The result of `not` is **always** `True` or `False`:\n\n```python\nprint(not 0)        # True  — 0 is falsy\nprint(not \"hello\")  # False — a non-empty string is truthy\nprint(not \"\")       # True\nprint(not None)     # True\n```\n\nA handy check for \"is the string empty?\":\n\n```python\ntext = \"\"\nprint(not text)     # True — the string is empty\n```\n\n### What and and or actually return\nHere is the promised explanation of the strange `вс`. The `and` and `or` operators return **one of their operands**, not necessarily `True` or `False`:\n\n- `A or B` returns `A` if `A` is truthy, otherwise `B`;\n- `A and B` returns `A` if `A` is falsy, otherwise `B`.\n\nIn other words, the value at which evaluation stopped is returned:\n\n```python\nprint(0 or 5)          # 5\nprint(3 or 5)          # 3\nprint(\"\" or \"гость\")   # гость\nprint(0 and 5)         # 0\nprint(3 and 5)         # 5\nprint(None or 0)       # 0 — both are falsy, the last one was returned\n```\n\nNow it's clear why `day == \"сб\" or \"вс\"` printed `вс`: on the left there is `False`, so `or` returned the right value — the string `\"вс\"`.\n\nIf both values are comparison results (`True`/`False`), the answer will also be `True` or `False`, which is why you don't notice this in ordinary checks.\n\n### A default value with or\nThe most popular technique is to substitute a default value if the user entered nothing:\n\n```python\nname = input().strip() or \"Гость\"\nprint(f\"Привет, {name}!\")\n# input: (empty line)  ->  Привет, Гость!\n# input: Оля           ->  Привет, Оля!\n```\n\nBe careful: `or` replaces **any** falsy value. If the number `0` is a legitimate answer, `count or 10` will turn it into 10.\n\n### The first non-zero value\nA chain of `or` returns the **first truthy** value (or the last one if there are no truthy values):\n\n```python\na, b, c = 0, 0, 7\nprint(a or b or c)   # 7\n```\n\n### No need to compare with True\nA bool value is already an answer, so comparing it with `True` is extra work:\n\n- instead of `is_ready == True` just write `is_ready`;\n- instead of `is_ready == False` write `not is_ready`.\n\n## Common Mistakes\n- **`x == 1 or 2` instead of `x == 1 or x == 2`.** The first form returns `2` (a truthy value) when `x` is not equal to 1.\n- **Wrong order in a guard check.** `a / b > 1 and b != 0` crashes when `b = 0`; the correct form is `b != 0 and a / b > 1`.\n- **Expecting and and or to always return True or False.** `print(0 or \"\")` prints an empty line.\n- **Forgotten parentheses when mixing and and or.** `and` is evaluated before `or`.\n- **`not` without parentheses before a compound condition.** `not a > 0 and b > 0` negates only the first comparison.\n- **`is` instead of `==` for numbers and strings.** Use `==` for values, `is` for `None`.\n- **Believing that the string `\"0\"` or `\"False\"` is falsy.** Any non-empty string is truthy.\n\n## Summary\n- `and` is true when both conditions are true; `or` when at least one is true; `not` flips the answer.\n- Order: arithmetic → comparisons (including `in` and `is`) → `not` → `and` → `or`. When mixing `and` and `or`, add parentheses.\n- Python stops as soon as the answer is known (short-circuit evaluation) — guard checks are built on this.\n- `in` and `not in` check whether a substring occurs in a string or an element in a list.\n- `is` and `is not` check whether it is the same object; the main use is `x is None`.\n- Falsy values: `False`, `None`, zero, the empty string, an empty list; everything else is truthy.\n- `or` and `and` return one of their operands: `value or \"default\"` is a common technique.\n\nIn the next block you will learn to choose which code to run based on the result of such checks — using the `if` statement.",
  "tasks": [
   {
    "q": "Read a natural number and print whether it is a two-digit number. Use the and operator.\n\nInput:\nOne line — a natural number from 1 to 10^6.\n\nOutput:\nOne word: True if the number is from 10 to 99 inclusive, otherwise False.",
    "method": "A two-digit number must be at the same time not less than 10 and not greater than 99 — so both conditions are joined with and. The same can be written as the chain 10 <= n <= 99."
   },
   {
    "q": "Read the abbreviated name of a day of the week and print whether it is a day off. The days off are «сб» (Sat) and «вс» (Sun).\n\nInput:\nOne line — the abbreviation of the day of the week in lowercase letters: пн, вт, ср, чт, пт, сб or вс (Mon, Tue, Wed, Thu, Fri, Sat, Sun).\n\nOutput:\nOne word: True if it is Saturday or Sunday, otherwise False.",
    "method": "The day is a day off if it equals \"сб\" or equals \"вс\" — you need the or operator. The comparison is repeated for each option: writing day == \"сб\" or \"вс\" would be a mistake, because the second part is just a non-empty string."
   },
   {
    "q": "Read an integer and print whether it is divisible by 3 and at the same time not divisible by 5. Use the and and not operators.\n\nInput:\nOne line — an integer n (from -10^6 to 10^6).\n\nOutput:\nOne word: True if n is divisible by 3 without a remainder and not divisible by 5, otherwise False.",
    "method": "The condition consists of two parts joined with and. The second part is a negation: not n % 5 == 0 means not (n % 5 == 0), because the comparison is evaluated before not. The same check can be written more briefly: n % 5 != 0."
   },
   {
    "q": "Read a year and print whether it is a leap year. A year is a leap year if it is divisible by 4 but not divisible by 100, or if it is divisible by 400.\n\nInput:\nOne line — the year number, an integer from 1 to 10000.\n\nOutput:\nOne word: True if the year is a leap year, otherwise False.",
    "method": "The rule translates word for word into a logical expression: (divisible by 4 and not divisible by 100) or divisible by 400. The parentheses are not required here because and is evaluated before or, but they make the condition clearer. Check yourself: 2000 is a leap year, 1900 is not, 2024 is."
   },
   {
    "q": "Check whether a password is strong. A password is strong if all of the following hold: its length is at least 8 characters, it contains no spaces, it does not consist only of digits, and it contains at least one uppercase letter.\n\nInput:\nOne line — the password (from 1 to 50 characters, without spaces at the beginning and end).\n\nOutput:\nOne word: True if the password is strong, otherwise False.\n\nHint: a string contains an uppercase letter if it changes when converted to lowercase.",
    "method": "The four requirements are joined with and: the result is True only if all of them are met. len(p) >= 8 checks the length, \" \" not in p checks for no space, not p.isdigit() checks \"not only digits\". If p.lower() differs from p, the password contained at least one uppercase letter."
   },
   {
    "q": "Greet the user by name. If the user entered an empty line or only spaces, address them as «Гость» (Guest). Use the or operator, without the if statement.\n\nInput:\nOne line — the name (it may be empty or consist only of spaces).\n\nOutput:\nOne line of the form «Привет, <имя>!» (Hello, <name>!), where the name is written without spaces at the edges, and for empty input — «Привет, Гость!».",
    "method": "After strip() a string of only spaces becomes empty, and an empty string is falsy. The or operator returns the left value if it is truthy, otherwise the right one. So a non-empty name stays as is, and an empty one is replaced with \"Гость\"."
   },
   {
    "q": "Read a phrase and a word. Print whether the word occurs in the phrase as a piece of text and whether it occurs as a whole separate word.\n\nInput:\nTwo lines: the first is a phrase of words separated by spaces; the second is one word.\n\nOutput:\nTwo lines: the first is True or False — whether the word is inside the phrase as a substring; the second is True or False — whether it is among the words of the phrase as a whole word.",
    "method": "word in text searches for a substring: \"кот\" will be found inside \"котёнок\" too. But text.split() splits the phrase into a list of words, and in for a list checks whether there is an element exactly equal to word. So the second check finds only whole words."
   },
   {
    "q": "Read two lines of words and split each into a list of words with the split() method. Print whether these lists are equal in content, whether they are the same object, and whether a variable that was assigned the first list is the same object as the first list.\n\nInput:\nTwo lines: each contains words separated by spaces.\n\nOutput:\nThree lines: the result of a == b, the result of a is b, and the result of c is a, where a and b are the lists of words of the first and second lines, and c = a.",
    "method": "The == operator compares content: lists are equal if they contain the same words in the same order. The is operator checks whether it is the same object: each call to split() creates a new list, so a is b is always False. And c = a does not create a copy but attaches a second label to the same object, so c is a is True."
   },
   {
    "q": "Read three integers and print the first of them that is not equal to zero. If all three are zero, print 0. Use the or operator, without the if statement.\n\nInput:\nThree lines: each contains an integer (from -1000 to 1000).\n\nOutput:\nOne integer — the first non-zero of the three, or 0.",
    "method": "Zero is falsy, and any other number is truthy. The chain a or b or c returns the first truthy value, at which evaluation stopped, and if there are no truthy values, the last value, that is, 0."
   },
   {
    "q": "Read the lengths of three segments and print two lines: whether a triangle can be formed from them and whether it is isosceles (at least two sides are equal). A triangle exists if each side is strictly less than the sum of the other two.\n\nInput:\nThree lines: each contains the length of a segment, a natural number from 1 to 1000.\n\nOutput:\nTwo lines: the first is True or False — whether the triangle exists; the second is True or False — whether the triangle exists and at least two of its sides are equal.",
    "method": "The three side checks are joined with and, and the result is stored in the variable ok. For isosceles, one of three equalities is enough — they are joined with or and must be put in parentheses, since and is evaluated before or. The segments 2, 2, 5 have a pair of equal sides, but no triangle can be formed from them, so the second line is also False."
   }
  ],
  "quiz": [
   {
    "q": "What will print(True and False) output?",
    "o": [
     "True",
     "False",
     "None",
     "An error"
    ],
    "e": "and gives True only when both values are true. Here the second one is false."
   },
   {
    "q": "When is the expression A or B false?",
    "o": [
     "When A is false",
     "When B is false",
     "When both are false",
     "Never"
    ],
    "e": "or is false in only one case — if both conditions are false."
   },
   {
    "q": "How do you correctly check that day equals \"сб\" or \"вс\"?",
    "o": [
     "day == \"сб\" or \"вс\"",
     "day == \"сб\" or day == \"вс\"",
     "day == (\"сб\" or \"вс\")",
     "day or \"сб\" or \"вс\""
    ],
    "e": "The comparison must be repeated for each option. The expression day == \"сб\" or \"вс\" returns the string \"вс\" for any other day."
   },
   {
    "q": "What will print(True or False and False) output?",
    "o": [
     "False",
     "None",
     "An error",
     "True"
    ],
    "e": "and is evaluated before or: False and False = False, then True or False = True."
   },
   {
    "q": "What will print(0 or \"гость\") output?",
    "o": [
     "0",
     "True",
     "гость",
     "False"
    ],
    "e": "or returns the first truthy value. 0 is falsy, so the string \"гость\" is returned."
   },
   {
    "q": "What will print(False and 1 / 0) output?",
    "o": [
     "False",
     "A ZeroDivisionError error",
     "0",
     "True"
    ],
    "e": "Short-circuit evaluation: the left part is false, so the result is already known, and the division by zero is not performed."
   },
   {
    "q": "Which of these values is truthy?",
    "o": [
     "0",
     "\"\"",
     "None",
     "\"0\""
    ],
    "e": "Any non-empty string is truthy, even \"0\". Zero, the empty string and None are falsy."
   },
   {
    "q": "What does the expression a is b check?",
    "o": [
     "Whether the values of a and b are equal",
     "Whether it is the same object in memory",
     "Whether a is inside b",
     "Whether a and b are of the same type"
    ],
    "e": "is checks identity: whether it is the very same object (the same id). Equality of values is checked by ==."
   },
   {
    "q": "How do you correctly check that the variable x contains None?",
    "o": [
     "x is None",
     "x == \"None\"",
     "x = None",
     "not x"
    ],
    "e": "None is a single object, and it is customary to check for it with is. The check not x would also succeed for 0 and for an empty string."
   },
   {
    "q": "What will print(\"кот\" in \"кот и котёнок\".split(), \"котё\" in \"кот и котёнок\".split()) output?",
    "o": [
     "True True",
     "False False",
     "False True",
     "True False"
    ],
    "e": "split() gives the list of words [\"кот\", \"и\", \"котёнок\"]. \"кот\" is in it, but \"котё\" is not: in for a list looks for a whole element."
   }
  ]
 }
});
