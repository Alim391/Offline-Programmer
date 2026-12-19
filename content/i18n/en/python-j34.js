addTranslations("en", {
 "pyj-17-5": {
  "body": "## Characters are numbers too\nA computer can store only numbers. But we write programs that work with text: names, messages, passwords. So how does a computer store the letter \"A\" or \"Я\"? Very simply: every character has its own **number** — the **character code**. A table that maps each character to a number is called a **code table** or an **encoding**.\n\nPython uses the **Unicode** standard. It contains the characters of almost all the world's writing systems: Latin, Cyrillic, Chinese characters, math symbols, arrows and even emoji. Every character in Unicode has its own unique number (it is called a **code point**).\n\nA few examples of codes:\n\n```text\nchar     code\n'0'      48\n'9'      57\n'A'      65\n'Z'      90\n'a'      97\n'z'      122\n' '      32   (space)\n'А'      1040 (Russian capital А)\n'я'      1103\n```\n\nIn this lesson we will look at five built-in functions:\n\n- `ord()` — get the code of a character;\n- `chr()` — get the character for a code;\n- `bin()`, `oct()`, `hex()` — write an integer in the binary, octal and hexadecimal number systems.\n\nThe first two functions connect characters and numbers, and the last three connect numbers and the way they are written in different number systems. All of this is useful for ciphers, working with colors, checking characters and understanding how a computer works \"inside\".\n\n## ord() — the code of a character\n### What ord() does\nThe function `ord()` (from \"ordinal\") takes a **string of one character** and returns its code — an integer.\n\n```python\nprint(ord(\"A\"))     # 65\nprint(ord(\"a\"))     # 97\nprint(ord(\"0\"))     # 48\nprint(ord(\" \"))     # 32\nprint(ord(\"Я\"))     # 1071\nprint(ord(\"\\n\"))    # 10 — the newline character has a code too\n```\n\n### Letters and digits go in a row\nThe most useful property of the code table: the Latin letters from `a` to `z` go **in a row** (97, 98, 99, …, 122). The capital letters `A`–`Z` (65–90) and the digits `0`–`9` (48–57) also go in a row. Thanks to this, `ord()` makes it easy to find the **position of a letter in the alphabet**:\n\n```python\nletter = \"d\"\nprint(ord(letter) - ord(\"a\") + 1)   # 4 — d is the fourth letter\nletter = \"z\"\nprint(ord(letter) - ord(\"a\") + 1)   # 26\n```\n\nNote: we subtract not the \"magic number\" 97, but `ord(\"a\")`. This makes the code clearer, and you don't need to remember the table by heart.\n\nIn the same way you can turn a digit character into a number without `int()`:\n\n```python\nch = \"7\"\nprint(ord(ch) - ord(\"0\"))   # 7\n```\n\n### Why strings are compared the way they are\nIn the lesson about comparison you saw that `\"apple\" < \"banana\"` is `True`. Now it is clear why: strings are compared **by character codes**, character by character.\n\n```python\nprint(\"a\" < \"b\")        # True:  97 < 98\nprint(\"Z\" < \"a\")        # True:  90 < 97 — all capitals come before lowercase!\nprint(\"Яблоко\" < \"яблоко\")   # True: 1071 < 1103\nprint(\"10\" < \"9\")       # True:  '1' (49) < '9' (57)\n```\n\nThe last example is a common trap: strings with numbers are compared not as numbers but character by character.\n\n### Common mistakes with ord()\n- Passing a string longer than one character: `ord(\"ab\")` raises `TypeError: ord() expected a character, but string of length 2 found`.\n- Passing an empty string: `ord(\"\")` — also a `TypeError`.\n- Passing a number: `ord(5)` — `TypeError`. A string is needed: `ord(\"5\")` gives 53.\n\n## chr() — the character for a code\n### What chr() does\nThe function `chr()` (from \"character\") does the opposite: it takes an integer code and returns a **string of one character**.\n\n```python\nprint(chr(65))      # A\nprint(chr(97))      # a\nprint(chr(1046))    # Ж\nprint(chr(8364))    # €\nprint(chr(9731))    # ☃ (snowman)\n```\n\n`ord()` and `chr()` are inverse functions: if you apply them one after the other, you get the original value back.\n\n```python\nprint(chr(ord(\"Q\")))   # Q\nprint(ord(chr(100)))   # 100\n```\n\n### The next and the previous letter\nTo get the next letter, take the code, add 1 and turn it back into a character:\n\n```python\nch = \"c\"\nprint(chr(ord(ch) + 1))   # d\nprint(chr(ord(ch) - 1))   # b\n```\n\n### The whole alphabet in one string\nWith a loop and `chr()` you can build the alphabet without typing it by hand:\n\n```python\nalphabet = \"\"\nfor code in range(ord(\"a\"), ord(\"z\") + 1):\n    alphabet += chr(code)\nprint(alphabet)   # abcdefghijklmnopqrstuvwxyz\n```\n\n### The Caesar cipher\nA classic example is the **Caesar cipher**: every letter is replaced by the letter `k` positions further along the alphabet. After `z` counting continues from the beginning: with a shift of 3 the letter `y` becomes `b`. The \"wrap-around\" is done with the remainder of division `% 26`:\n\n```python\ntext = \"hello zoo\"\nk = 3\nresult = \"\"\nfor ch in text:\n    if \"a\" <= ch <= \"z\":\n        pos = ord(ch) - ord(\"a\")        # letter position from 0 to 25\n        pos = (pos + k) % 26            # shift with wrap-around\n        result += chr(pos + ord(\"a\"))\n    else:\n        result += ch                    # spaces and other characters stay unchanged\nprint(result)   # khoor crr\n```\n\nDecryption is the same algorithm with the shift `-k`. In Python the remainder of division of negative numbers also gives a value from 0 to 25, so `(0 - 3) % 26` equals 23 — and `a` turns into `x`.\n\n### Changing case by hand\nCapital and lowercase Latin letters differ in code by exactly 32 (`ord(\"a\") - ord(\"A\")` equals 32). The `upper()` and `lower()` methods do this for us, but it is useful to understand the idea:\n\n```python\nch = \"g\"\nprint(chr(ord(ch) - 32))   # G\nprint(ord(\"a\") - ord(\"A\")) # 32\n```\n\n### Common mistakes with chr()\n- Passing a string: `chr(\"65\")` — `TypeError`; you need `chr(65)` or `chr(int(\"65\"))`.\n- Passing a negative or too large number: `chr(-1)` — `ValueError`. Valid codes are from 0 to 1114111.\n- Forgetting about wrap-around: `chr(ord(\"z\") + 1)` gives `{`, not `a`.\n\n## Number systems: a short reminder\nWe are used to the **decimal** system: ten digits from 0 to 9, and each next position \"weighs\" 10 times more. The number 345 is 3·100 + 4·10 + 5·1.\n\nIn the **binary** system there are only two digits, 0 and 1, and the positions weigh 1, 2, 4, 8, 16, … Binary `1011` is 1·8 + 0·4 + 1·2 + 1·1 = 11. This is exactly how a computer stores any data.\n\nIn the **octal** system the digits are from 0 to 7, and the positions weigh 1, 8, 64, …\n\nIn the **hexadecimal** system there are 16 digits: 0–9 and the letters `a`–`f` (a = 10, b = 11, …, f = 15). The positions weigh 1, 16, 256, … Hexadecimal `ff` is 15·16 + 15 = 255. This notation is compact: one hexadecimal digit replaces exactly four binary ones. That's why it is used for colors (`#FF8000`), memory addresses and character codes.\n\nIn the lesson about numbers you already saw that Python understands literals with the prefixes `0b`, `0o`, `0x`, and the function `int(string, base)` reads a number in the required system:\n\n```python\nprint(0b1011)            # 11\nprint(0xff)              # 255\nprint(int(\"1011\", 2))    # 11\nprint(int(\"ff\", 16))     # 255\nprint(int(\"17\", 8))      # 15\n```\n\nNow let's learn the **reverse conversion** — from an ordinary number to a string with its notation in another system.\n\n## bin() — binary notation\nThe function `bin()` (from \"binary\") takes an **integer** and returns a **string** with its binary notation and the prefix `0b`:\n\n```python\nprint(bin(5))      # 0b101\nprint(bin(10))     # 0b1010\nprint(bin(255))    # 0b11111111\nprint(bin(0))      # 0b0\nprint(bin(-5))     # -0b101 — the minus goes before the prefix\nprint(type(bin(5)))   # <class 'str'>\n```\n\nThe main thing to remember: the result is a **string**, not a number. You can work with it using string methods and slices.\n\n### How to remove the prefix\nThe prefix `0b` takes the first two characters, so for a non-negative number it is cut off with the slice `[2:]`:\n\n```python\nn = 13\nbits = bin(n)[2:]\nprint(bits)              # 1101\nprint(len(bits))         # 4 — how many binary digits are needed\nprint(bits.count(\"1\"))   # 3 — how many ones\n```\n\nFor negative numbers the slice `[2:]` gives a wrong result (`bin(-5)[2:]` is `b101`). If numbers can be negative, use `bin(abs(n))[2:]` and add the sign separately.\n\n### Checking: there and back\n`int(string, 2)` understands a string both with and without the prefix, so the conversion is easy to check:\n\n```python\nprint(int(bin(42), 2))       # 42\nprint(int(bin(42)[2:], 2))   # 42\n```\n\n## oct() — octal notation\nThe function `oct()` (from \"octal\") returns a string with the octal notation of a number and the prefix `0o`:\n\n```python\nprint(oct(8))      # 0o10\nprint(oct(64))     # 0o100\nprint(oct(511))    # 0o777\nprint(oct(-8))     # -0o10\nprint(oct(10)[2:]) # 12 — without the prefix\n```\n\nWhere is the octal system used? The best-known example is file permissions in Linux: the notation `755` or `644` consists of octal numbers, where each digit describes the permissions for the owner, the group and everyone else.\n\n## hex() — hexadecimal notation\nThe function `hex()` (from \"hexadecimal\") returns a string with the prefix `0x`. The letters in the result are always **lowercase**:\n\n```python\nprint(hex(255))     # 0xff\nprint(hex(16))      # 0x10\nprint(hex(4096))    # 0x1000\nprint(hex(48879))   # 0xbeef\nprint(hex(-1))      # -0x1\n```\n\nIf you need capital letters, use the `upper()` method after the slice:\n\n```python\nprint(hex(255)[2:].upper())   # FF\n```\n\n### Example: a color in the #RRGGBB format\nA color on a web page is often written as `#FF8000`: two hexadecimal digits for the red, green and blue channels, each from 0 to 255.\n\n```python\ncolor = \"#FF8000\"\nr = int(color[1:3], 16)\ng = int(color[3:5], 16)\nb = int(color[5:7], 16)\nprint(r, g, b)   # 255 128 0\n```\n\nAnd back — from three numbers to a color string — it is easiest to build with an f-string (see the next section).\n\n### A character code in hexadecimal form\nIn documentation, Unicode characters are often written as `U+0416` — that is the code in hexadecimal notation. Combining `ord()` + `hex()` lets you see it:\n\n```python\nprint(hex(ord(\"Ж\")))       # 0x416\nprint(chr(int(\"416\", 16))) # Ж\n```\n\n## Formatting without prefixes in f-strings\nIn f-strings you can specify a **format** after a colon: `b` — binary, `o` — octal, `x` — hexadecimal (lowercase letters), `X` — hexadecimal with capital letters. No prefix is added. Before the letter you can specify a width with leading zeros — just like `:02d` for ordinary numbers.\n\n```python\nn = 10\nprint(f\"{n:b}\")      # 1010\nprint(f\"{n:08b}\")    # 00001010 — exactly 8 digits\nprint(f\"{n:o}\")      # 12\nprint(f\"{255:x}\")    # ff\nprint(f\"{255:X}\")    # FF\nprint(f\"{5:02X}\")    # 05\nprint(f\"{255:#x}\")   # 0xff — with the # symbol the prefix is added\n```\n\nBuilding a color from three numbers:\n\n```python\nr, g, b = 255, 128, 0\nprint(f\"#{r:02X}{g:02X}{b:02X}\")   # #FF8000\n```\n\n## Summary: which function returns what\n```text\nfunction      takes              returns        example\nord(ch)       1-char string      int            ord(\"A\")  -> 65\nchr(n)        int                str (1 char)   chr(65)   -> 'A'\nbin(n)        int                str with '0b'  bin(5)    -> '0b101'\noct(n)        int                str with '0o'  oct(8)    -> '0o10'\nhex(n)        int                str with '0x'  hex(255)  -> '0xff'\nint(s, base)  str and base       int            int('ff', 16) -> 255\n```\n\n## Common mistakes\n- Expecting a number from `bin()`/`oct()`/`hex()`: `bin(5) + 1` raises a `TypeError`, because `bin(5)` is a string.\n- Passing a float: `bin(2.5)` and `hex(1.0)` raise a `TypeError` — these functions work only with integers.\n- Passing a string: `hex(\"255\")` — `TypeError`. Convert it first: `hex(int(\"255\"))`.\n- Forgetting to remove the prefix when you need only the digits: use the slice `[2:]` or an f-string with a format.\n- Expecting capital letters from `hex()` — they are always lowercase; you need `upper()` or the `X` format.\n- Mixing up the direction: `ord` goes from a character to a number, `chr` from a number to a character.\n\n## Summary\n- `ord(ch)` returns the Unicode code of a character, `chr(n)` returns the character for a code; they are inverses of each other.\n- Latin letters and digits go in a row in the table: the letter's position is `ord(ch) - ord(\"a\") + 1`, the next letter is `chr(ord(ch) + 1)`.\n- Strings are compared by character codes: capital Latin letters are \"less\" than lowercase ones.\n- `bin()`, `oct()`, `hex()` return **strings** with the prefixes `0b`, `0o`, `0x`; the prefix is removed with the slice `[2:]` (for non-negative numbers).\n- `int(string, base)` performs the reverse conversion.\n- In f-strings the formats `b`, `o`, `x`, `X` (for example `{n:08b}`) give the notation without a prefix and with the required width.",
  "tasks": [
   {
    "q": "Print the Unicode code of the entered character.\n\nInput:\nOne line — exactly one character (a letter, a digit or a symbol, not a space).\n\nOutput:\nOne integer — the code of this character.",
    "method": "The function ord() takes a string of one character and returns its code. The input is already a string, so there is no need to convert it."
   },
   {
    "q": "Given a character code, print the character itself.\n\nInput:\nOne integer — a character code (from 33 to 1103).\n\nOutput:\nOne character with this code.",
    "method": "input() returns a string, but chr() needs an int, so first we convert the input with int(). Then chr() returns the character with this code."
   },
   {
    "q": "You are given a lowercase Latin letter. Print its position in the alphabet (a — 1, b — 2, …, z — 26), as well as the previous and the next letters of the alphabet. Assume that the alphabet wraps around: z comes before a, and a comes after z.\n\nInput:\nOne line — one lowercase Latin letter.\n\nOutput:\nThree lines: the position of the letter, the previous letter, the next letter.",
    "method": "pos = ord(ch) - ord(\"a\") is the position of the letter counting from zero (from 0 to 25). The position for a human is pos + 1. Neighboring letters: shift pos by ±1 and take the remainder % 26 — this way z turns into a, and a into z (in Python (-1) % 26 equals 25). Then we go back to a character with chr(... + ord(\"a\"))."
   },
   {
    "q": "Print the notation of a non-negative integer in the binary, octal and hexadecimal systems with prefixes — the way bin(), oct() and hex() return them.\n\nInput:\nOne integer n (from 0 to 10^9).\n\nOutput:\nThree lines: the result of bin(n), the result of oct(n), the result of hex(n).",
    "method": "Each of the functions bin(), oct(), hex() takes an integer and returns a string with the prefix 0b, 0o or 0x. It is enough to call them one after another and print the results."
   },
   {
    "q": "Print the binary notation of a number without the prefix, the number of binary digits in it and the number of ones.\n\nInput:\nOne integer n (from 1 to 10^12).\n\nOutput:\nThree lines: the binary notation of n without \"0b\"; the length of this notation; the number of digits 1 in it.",
    "method": "bin(n) returns a string of the form 0b...; the slice [2:] cuts off the two prefix characters. After that it is an ordinary string: len() gives the number of digits, the method count(\"1\") gives the number of ones."
   },
   {
    "q": "You are given a number in binary notation. Convert it to the decimal and hexadecimal systems.\n\nInput:\nOne line — the binary notation of a number made of the digits 0 and 1, without a prefix (from 1 to 40 digits).\n\nOutput:\nTwo lines: the number in the decimal system; the number in the hexadecimal system in capital letters without a prefix.",
    "method": "int(s, 2) reads the string as a binary number. hex(n) gives a string with the prefix 0x and lowercase letters: the slice [2:] removes the prefix, upper() makes the letters capital. You could also write f\"{n:X}\"."
   },
   {
    "q": "Print the codes of all the characters of a word separated by spaces, and then the sum of these codes.\n\nInput:\nOne line — a word without spaces (from 1 to 50 characters).\n\nOutput:\nTwo lines: the codes of the word's characters in order, separated by spaces; the sum of all the codes.",
    "method": "We iterate over the word character by character and put the codes ord(ch) into a list. print(*codes) prints the list elements separated by spaces, and sum() calculates their sum."
   },
   {
    "q": "Encrypt a string with the Caesar cipher: every lowercase Latin letter is replaced by the letter k positions further along the alphabet (after z counting continues from a). All other characters (spaces, punctuation) stay unchanged.\n\nInput:\nThe first line is a text of lowercase Latin letters, spaces and punctuation marks.\nThe second line is an integer k (from 0 to 25).\n\nOutput:\nOne line — the encrypted text.",
    "method": "For a letter we calculate its position from 0 to 25 (ord(ch) - ord(\"a\")), add the shift and take the remainder % 26 so that a comes again after z. Then chr() turns the position back into a letter. The check \"a\" <= ch <= \"z\" works thanks to string comparison by codes; characters outside this range are copied as they are."
   },
   {
    "q": "Swap the case of the Latin letters in a string by hand, without the methods upper(), lower() and swapcase(): make capital Latin letters lowercase and lowercase ones capital. Use the fact that the codes of a capital and a lowercase letter differ by 32. Leave all other characters unchanged.\n\nInput:\nOne line of Latin letters, digits, spaces and punctuation marks.\n\nOutput:\nOne line — the result of the conversion.",
    "method": "ord(\"a\") - ord(\"A\") equals 32. So we turn a capital letter into a lowercase one by adding 32 to its code, and a lowercase one into a capital one by subtracting 32. We check whether a character belongs to a range with a chained string comparison; the other characters are simply copied."
   },
   {
    "q": "You are given a color in the #RRGGBB format (the hexadecimal notation of the red, green and blue channels). Print the channel values as decimal numbers, and then the \"inverted\" color: each channel x is replaced by 255 - x.\n\nInput:\nOne line — a color of the form #RRGGBB, where each pair is two hexadecimal digits (capital letters).\n\nOutput:\nTwo lines: three numbers R G B separated by spaces; the inverted color in the same #RRGGBB format with capital letters.",
    "method": "The slices [1:3], [3:5], [5:7] extract the pairs of digits, and int(..., 16) converts each one into a number. For the reverse conversion an f-string with the 02X format is handy: hexadecimal notation in capital letters, exactly two digits with a leading zero (otherwise 15 would turn into \"F\" instead of \"0F\")."
   }
  ],
  "quiz": [
   {
    "q": "What does print(ord(\"a\")) print?",
    "o": [
     "65",
     "97",
     "1",
     "a"
    ],
    "e": "The Unicode code of the lowercase Latin a is 97; of the capital A it is 65."
   },
   {
    "q": "What does chr(66) return?",
    "o": [
     "66",
     "\"b\"",
     "\"B\"",
     "A TypeError"
    ],
    "e": "chr() returns the character with the given code: 65 is A, so 66 is B."
   },
   {
    "q": "Which expression gives the position of a lowercase Latin letter ch in the alphabet (a — 1)?",
    "o": [
     "ord(ch) - ord(\"a\") + 1",
     "ord(ch) + 1",
     "chr(ch) - 96",
     "ord(\"a\") - ord(ch)"
    ],
    "e": "The letters go in a row, so the difference of the codes with ord(\"a\") gives the position counting from zero; we add 1."
   },
   {
    "q": "What happens when ord(\"ab\") is called?",
    "o": [
     "It returns 97",
     "It returns the sum of the codes, 195",
     "It returns the list [97, 98]",
     "A TypeError is raised"
    ],
    "e": "ord() takes a string of exactly one character, otherwise you get a TypeError."
   },
   {
    "q": "What is the type of the result of bin(10)?",
    "o": [
     "int",
     "str",
     "bool",
     "list"
    ],
    "e": "bin(), oct() and hex() return strings, for example '0b1010'."
   },
   {
    "q": "What does print(hex(255)) print?",
    "o": [
     "FF",
     "0xFF",
     "0xff",
     "255"
    ],
    "e": "hex() returns a string with the prefix 0x and lowercase letters."
   },
   {
    "q": "How do you get the binary notation of a non-negative number n without the prefix?",
    "o": [
     "bin(n)[2:]",
     "bin(n)[:2]",
     "int(n, 2)",
     "bin(n) - \"0b\""
    ],
    "e": "The prefix 0b is the first two characters of the string; the slice [2:] takes everything after them."
   },
   {
    "q": "What does print(oct(8)) print?",
    "o": [
     "0o8",
     "10",
     "0o10",
     "0b1000"
    ],
    "e": "8 in the octal system is written as 10, and oct() adds the prefix 0o."
   },
   {
    "q": "Why is \"Z\" < \"a\" equal to True?",
    "o": [
     "Because Z is the last letter",
     "Strings are compared by codes: 90 < 97",
     "Capital letters are always greater",
     "It is a bug in Python"
    ],
    "e": "Strings are compared character by character by their codes. The code of Z is 90, the code of a is 97."
   },
   {
    "q": "What does print(f\"{5:08b}\") print?",
    "o": [
     "0b101",
     "00000101",
     "101",
     "5"
    ],
    "e": "The b format is binary notation without a prefix, 08 is a width of 8 with leading zeros."
   }
  ]
 },
 "pyj-18-1": {
  "body": "## The concept of an algorithm\n### What an algorithm is\nIn the previous blocks you learned almost all of basic Python: variables, conditions, loops, collections, functions, files and classes. These are the \"words\" of the language. But knowing the words is not enough — you need to be able to build meaningful \"sentences\" out of them, that is, to solve problems. This is where the topic of **algorithms** begins.\n\nAn **algorithm** is a precise description, understandable to its executor, of a sequence of actions that leads from the input data to the result in a finite number of steps.\n\nAlgorithms surround us in everyday life:\n\n- a recipe is an algorithm for a cook;\n- assembly instructions for a wardrobe are an algorithm for the assembler;\n- the rule \"cross the road on green\" is an algorithm for a pedestrian;\n- column addition is an algorithm for a schoolchild.\n\nWhoever carries out an algorithm is called the **executor**. In programming the executor is the computer (more precisely, the Python interpreter). A computer doesn't guess anything: it executes exactly the commands that are written, and exactly in the order in which they are written. That's why an algorithm for a computer must be especially precise.\n\nA program is an algorithm written in a programming language. First the programmer comes up with an algorithm (how to solve the problem), and then writes it in Python. Often the hardest part is exactly the first step.\n\n### Properties of an algorithm\nNot every set of instructions can be called an algorithm. A good algorithm has the following properties:\n\n- **Discreteness** — the algorithm is divided into separate steps, each one executed after the previous one finishes.\n- **Clarity** — every step is understandable to the executor. A computer understands only the commands of the language: it won't understand \"calculate the sum\", but it will understand `total = a + b`.\n- **Definiteness (determinism)** — every step is unambiguous; the same input data always produce the same result. \"Salt to taste\" is not a definite step.\n- **Finiteness (effectiveness)** — the algorithm finishes in a finite number of steps and produces a result. An infinite loop with no exit breaks this property.\n- **Generality** — the algorithm solves not a single problem but a whole class of similar problems with different input data. A program that finds the maximum only for the numbers 3, 7 and 5 is useless; a program that finds the maximum of any three numbers is useful.\n\n### Input and output\nEvery algorithm has **input data** (what we receive) and **output data** (what we must produce). Before you come up with a solution, always answer two questions: what is given? what do we need to get? That is exactly why every task in this course has the sections \"Input\" and \"Output\".\n\n### Ways to write an algorithm\nThe same algorithm can be written in different ways:\n\n- **in words** — in ordinary language, step by step;\n- **as a flowchart** — a drawing of shapes connected by arrows;\n- **in pseudocode** — a mixture of ordinary language and programming constructs;\n- **as a program** — in a programming language.\n\nExample: find the larger of two numbers.\n\nIn words:\n\n```text\n1. Read the numbers a and b.\n2. If a is greater than b, the answer is a.\n3. Otherwise the answer is b.\n4. Print the answer.\n```\n\nIn Python:\n\n```python\na = 7\nb = 12\nif a > b:\n    answer = a\nelse:\n    answer = b\nprint(answer)   # 12\n```\n\n### Flowcharts\nA **flowchart** is a graphical way of writing an algorithm. It has standard shapes:\n\n- **oval** — the start and the end of the algorithm;\n- **parallelogram** — data input or output (`input`, `print`);\n- **rectangle** — an action, a calculation (`x = a + b`);\n- **diamond** — a condition check; two arrows come out of it: \"yes\" and \"no\";\n- **arrows** — the order of execution.\n\nIn this lesson we will draw flowcharts right in text. Let's agree: `( )` — start/end, `/ /` — input/output, `[ ]` — action, `< >` — condition.\n\n```text\n   ( Start )\n       |\n  / input a, b /\n       |\n   [ s = a + b ]\n       |\n   / output s /\n       |\n    ( End )\n```\n\nThe good thing about flowcharts is that the **structure** of the algorithm is visible at once: where it goes straight, where it branches, where it repeats. Any algorithm is built from just three basic structures: **sequence** (linear), **branching** (conditional) and **repetition** (loop). Their combinations give **nested** algorithms.\n\n## A sequence of actions\n### Order matters\nThe basis of any algorithm is a **sequence of actions**: the steps are executed one after another, from top to bottom. If you swap steps, the result may change or break.\n\nA real-life example: \"put on socks, then shoes\" and \"put on shoes, then socks\" are the same actions, but the second order gives an absurd result.\n\nIt's the same in a program:\n\n```python\nprice = 100\nprice = price * 2      # 200\nprice = price + 50     # 250\nprint(price)           # 250\n\nprice = 100\nprice = price + 50     # 150\nprice = price * 2      # 300\nprint(price)           # 300\n```\n\nThe same two operations in a different order give a different answer.\n\n### A variable must get a value before it is used\nA common mistake of breaking the order is using a variable before it has been calculated:\n\n```python\n# print(total)        # NameError: total doesn't exist yet\ntotal = 10 + 20\nprint(total)          # 30\n```\n\n### A classic: swapping the values of two variables\nTask: swap the values of the variables `a` and `b`. The naive solution doesn't work:\n\n```python\na = 5\nb = 8\na = b      # a = 8, the old value 5 is lost!\nb = a      # b = 8\nprint(a, b)   # 8 8\n```\n\nThe correct algorithm uses a third, auxiliary variable — like pouring liquid between two glasses through a third, empty one:\n\n```python\na = 5\nb = 8\ntemp = a   # remembered 5\na = b      # a = 8\nb = temp   # b = 5\nprint(a, b)   # 8 5\n```\n\nPython also has the short form `a, b = b, a`, but it is important to understand the principle itself: you must not overwrite a value that you will still need.\n\n### Tracing: executing an algorithm by hand\nThe best way to understand an algorithm (and find a mistake in it) is **tracing**: executing it \"on paper\", writing down the values of the variables after each step in a table.\n\n```text\nstep          a    b    temp\ntemp = a      5    8    5\na = b         8    8    5\nb = temp      8    5    5\n```\n\nProgrammers trace code in their heads all the time. If a program gives the wrong answer, take a small example and go through the algorithm step by step.\n\n## Linear algorithms\n### What it is\nA **linear algorithm** is an algorithm in which all steps are executed **exactly once and strictly in order**, without checks or repetitions. On a flowchart it is a single straight chain of blocks from top to bottom.\n\n```text\n   ( Start )\n       |\n  / input seconds t /\n       |\n   [ h = t // 3600 ]\n       |\n   [ m = t % 3600 // 60 ]\n       |\n   [ s = t % 60 ]\n       |\n  / output h, m, s /\n       |\n    ( End )\n```\n\n```python\nt = 3725\nh = t // 3600\nm = t % 3600 // 60\ns = t % 60\nprint(h, m, s)   # 1 2 5\n```\n\n### Where linear algorithms are used\nAny calculations by a formula: the area and perimeter of a shape, unit conversion (degrees Celsius to Fahrenheit, rubles to dollars), the cost of a purchase, splitting a number into digits when the number of digits is known.\n\nExample: the sum of the digits of a three-digit number. We get the digits with division `//` and the remainder `%`:\n\n```python\nn = 472\na = n // 100        # 4 — hundreds\nb = n // 10 % 10    # 7 — tens\nc = n % 10          # 2 — ones\nprint(a + b + c)    # 13\n```\n\nThe number of digits is known in advance (three), so a linear algorithm is enough — no loop needed.\n\n### The limitation of linear algorithms\nA linear algorithm always does the same thing. It can't \"make decisions\" (what to do if the number is negative?) and it can't repeat actions an unknown number of times (how many digits are there in an arbitrary number?). For that you need conditions and loops.\n\n## Conditional algorithms\n### What it is\nA **conditional (branching) algorithm** is an algorithm in which one of several paths is chosen depending on whether a condition holds. On a flowchart it is a diamond with two exits. In Python branching is written with `if`, `elif`, `else` and `match-case`.\n\n### Full branching\nIn full branching there are actions both for \"yes\" and for \"no\":\n\n```text\n        / input n /\n            |\n      < n % 2 == 0 ? >\n      yes /      \\ no\n         /        \\\n  / \"чётное\" /  / \"нечётное\" /\n         \\        /\n          \\      /\n            |\n         ( End )\n```\n\n```python\nn = 7\nif n % 2 == 0:\n    print(\"чётное\")     # \"even\"\nelse:\n    print(\"нечётное\")   # нечётное (\"odd\")\n```\n\n### Partial branching\nIn partial branching there is an action only for one branch, and the other one goes straight on:\n\n```text\n        / input x /\n            |\n        < x < 0 ? >\n      yes /     | no\n   [ x = -x ]   |\n         \\      |\n          \\     |\n        / output x /\n```\n\n```python\nx = -15\nif x < 0:\n    x = -x\nprint(x)   # 15\n```\n\n### Multiple branching\nIf there are more than two options, the checks form a chain: `if` → `elif` → … → `else`. It is important to remember that the checks go **from top to bottom** and only the **first** matching branch is executed. That's why the order of the conditions matters.\n\n```python\nscore = 83\nif score >= 90:\n    grade = \"отлично\"               # \"excellent\"\nelif score >= 75:\n    grade = \"хорошо\"                # \"good\"\nelif score >= 60:\n    grade = \"удовлетворительно\"     # \"satisfactory\"\nelse:\n    grade = \"неудовлетворительно\"   # \"unsatisfactory\"\nprint(grade)   # хорошо\n```\n\nIf you put the check `score >= 60` first, a score of 95 would also end up as \"удовлетворительно\" (satisfactory) — a classic mistake in the order of conditions.\n\n### How to write conditions\n- First write down all possible cases (for example: positive, negative, zero).\n- Check that the cases don't overlap and cover all options.\n- Check the boundary values: what happens when `score` is exactly 90? exactly 75? When tracing, always take such \"boundary\" examples.\n\n## Loop algorithms\n### What it is\nA **loop (cyclic) algorithm** is an algorithm in which a group of actions (the **loop body**) is repeated several times. Without loops it is impossible to process data whose size is unknown in advance: a string of any length, a list of any length, a number with any number of digits.\n\nThere are two main kinds of loops.\n\n### A loop with a condition (while)\nThe body is repeated **while** the condition is true. The number of repetitions is not known in advance. On a flowchart the arrow from the end of the body goes back to the diamond:\n\n```text\n        / input n /\n            |\n        [ s = 0 ]\n            |\n  +----> < n > 0 ? > --- no ---> / output s /\n  |         | yes\n  |  [ s = s + n % 10 ]\n  |         |\n  |   [ n = n // 10 ]\n  |         |\n  +---------+\n```\n\n```python\nn = 9045\ns = 0\nwhile n > 0:\n    s += n % 10    # added the last digit\n    n //= 10       # dropped the last digit\nprint(s)   # 18\n```\n\nTracing this loop:\n\n```text\nn      n % 10   s\n9045   5        5\n904    4        9\n90     0        9\n9      9        18\n0      —        the loop has ended\n```\n\nThe main rule of a `while` loop: the body must bring the condition **closer** to being false. If you forget the line `n //= 10`, the loop becomes infinite.\n\n### A loop with a counter (for)\nThe body is repeated a number of times known in advance, or once for each element of a collection. This is a `for` loop with `range()` or over a sequence.\n\n```text\n      [ f = 1 ]\n          |\n  +--> < i from 1 to n > --- done ---> / output f /\n  |       | next i\n  |   [ f = f * i ]\n  |       |\n  +-------+\n```\n\n```python\nn = 5\nf = 1\nfor i in range(1, n + 1):\n    f *= i\nprint(f)   # 120 — the factorial of 5\n```\n\n### Typical techniques in loops\nAlmost all loop algorithms use a few standard \"templates\":\n\n- **accumulating a sum**: the variable `total = 0` before the loop, `total += x` in the body;\n- **accumulating a product**: `p = 1` before the loop, `p *= x` in the body;\n- **counter**: `count = 0` before the loop, `count += 1` in the body;\n- **flag**: `found = False` before the loop, `found = True` when the condition is met;\n- **input until an end marker**: we read values until a special value appears (for example, 0).\n\n```python\n# input of numbers until zero: in a real program the numbers come through input()\ndata = [4, 7, 1, 0]\ni = 0\ntotal = 0\nx = data[i]\nwhile x != 0:\n    total += x\n    i += 1\n    x = data[i]\nprint(total)   # 12\n```\n\n### Common mistakes in loops\n- An infinite loop: the `while` condition never becomes false.\n- An \"off-by-one\" error: `range(1, n)` instead of `range(1, n + 1)` — the last step is lost.\n- The accumulator is created **inside** the loop and reset at every step:\n\n```python\nfor x in [1, 2, 3]:\n    total = 0      # mistake: it is reset every time\n    total += x\nprint(total)   # 3, not 6\n```\n\n## Nested algorithms\n### What it is\nReal problems are rarely solved with a single structure. A **nested (combined) algorithm** is an algorithm in which some basic structures are placed inside others: a condition inside a loop, a loop inside a loop, a condition inside a condition, a loop inside a branch of a condition.\n\n### A condition inside a loop\nThe most common combination: we go through the elements and check something for each one.\n\n```text\n  +--> < for each x > --- done ---> / output count /\n  |         |\n  |    < x % 2 == 0 ? >\n  |   yes /      | no\n  | [ count += 1 ] |\n  |        \\      |\n  +---------+-----+\n```\n\n```python\nnumbers = [3, 8, 10, 5, 6]\ncount = 0\nfor x in numbers:\n    if x % 2 == 0:\n        count += 1\nprint(count)   # 3\n```\n\n### A loop inside a loop\nThe inner loop runs completely **at every step** of the outer one. If the outer loop makes 3 steps and the inner one makes 4, the body of the inner loop runs 3 · 4 = 12 times.\n\n```python\nfor i in range(1, 4):\n    line = \"\"\n    for j in range(1, 5):\n        line += str(i * j) + \" \"\n    print(line)\n# 1 2 3 4\n# 2 4 6 8\n# 3 6 9 12\n```\n\n### A loop, a condition and a flag: prime numbers\nA number is called **prime** if it is greater than 1 and is divisible only by 1 and by itself. The checking algorithm: go through the possible divisors from 2 to n - 1; if at least one of them divides n without a remainder, the number is composite.\n\n```python\nfor n in range(2, 20):\n    is_prime = True\n    for d in range(2, n):\n        if n % d == 0:\n            is_prime = False\n            break\n    if is_prime:\n        print(n, end=\" \")\nprint()\n# 2 3 5 7 11 13 17 19\n```\n\nThere are three levels here: an outer loop over the numbers, an inner loop over the divisors, a condition inside the inner loop and one more condition after it. It is enough to check divisors up to the square root of n (the condition `d * d <= n`), which makes the program noticeably faster — we will talk about the speed of algorithms in one of the next lessons.\n\n### A condition inside a condition\nSometimes a decision depends on several checks in turn. Example — a leap year: a year is a leap year if it is divisible by 4 but not divisible by 100 — except for years divisible by 400.\n\n```python\nyear = 1900\nif year % 4 == 0:\n    if year % 100 == 0:\n        if year % 400 == 0:\n            print(\"високосный\")     # \"leap\"\n        else:\n            print(\"невисокосный\")   # \"not leap\": 1900 goes here\n    else:\n        print(\"високосный\")\nelse:\n    print(\"невисокосный\")\n```\n\nDeeply nested conditions can often be \"straightened out\" with logical operators:\n\n```python\nyear = 2000\nleap = year % 4 == 0 and year % 100 != 0 or year % 400 == 0\nprint(leap)   # True\n```\n\n## How to come up with an algorithm: a step-by-step plan\n1) **Understand the problem.** What is given as input, what is needed as output? Solve 2–3 examples by hand, including boundary ones (zero, one letter, an empty list).\n2) **Determine the structure.** Do you need checks (a condition)? Do you need to repeat something (a loop)? How many times — is it known in advance (`for`) or until a condition is met (`while`)?\n3) **Write down the algorithm** in words or as a flowchart, in large steps.\n4) **Translate it into Python** step by step.\n5) **Check it by tracing** on a small example and run it on tests, including boundary ones.\n\n> If you can't write the program right away, first write the algorithm in words. It is not a waste of time but the shortest path to correct code.\n\n## Summary\n- An algorithm is a precise finite sequence of steps from the input data to the result; its properties: discreteness, clarity, definiteness, finiteness, generality.\n- An algorithm can be written in words, as a flowchart, in pseudocode or as a program.\n- The order of actions matters: a variable must get a value before it is used, and you must not overwrite values you still need.\n- A linear algorithm: steps in order, each executed once.\n- A conditional one: choosing a path by a condition — full, partial and multiple branching.\n- A loop one: repeating the body — `while` (while the condition is true) and `for` (a known number of times or over the elements).\n- A nested one: a combination of structures — a condition in a loop, a loop in a loop, a condition in a condition.\n- Tracing — executing an algorithm by hand with a table of variable values — is the best way to check and debug an algorithm.",
  "tasks": [
   {
    "q": "A linear algorithm. Convert a number of seconds into the format hours:minutes:seconds.\n\nInput:\nOne integer t — the number of seconds (from 0 to 86399).\n\nOutput:\nOne line in the format H:MM:SS — hours without a leading zero, minutes and seconds with exactly two digits.",
    "method": "The algorithm is linear: no checks and no repetitions. Hours are the integer division by 3600; the remainder within the hour t % 3600 is divided by 60 — that gives the minutes; the seconds are the remainder of division by 60. The :02d format pads the number with a leading zero to two digits."
   },
   {
    "q": "A linear algorithm. You are given a three-digit number. Print the sum of its digits and the number written with the same digits in reverse order (as an integer, without leading zeros).\n\nInput:\nOne integer n (from 100 to 999).\n\nOutput:\nTwo lines: the sum of the digits; the number written in reverse order.",
    "method": "The number of digits is known in advance, so no loop is needed. Hundreds are n // 100, tens are n // 10 % 10, ones are n % 10. We build the reversed number with arithmetic: c * 100 + b * 10 + a; if c equals 0, the leading zero disappears by itself."
   },
   {
    "q": "A conditional algorithm. You are given three segment lengths. Determine whether a triangle can be made from them, and if so, what kind it is: all sides equal, two sides equal, or all sides different. A triangle exists if each side is less than the sum of the other two.\n\nInput:\nThree lines, each containing a positive integer (a segment length, up to 1000).\n\nOutput:\nOne line: «Не существует» (does not exist), «Равносторонний» (equilateral), «Равнобедренный» (isosceles) or «Разносторонний» (scalene).",
    "method": "Multiple branching; the order of the checks matters. First we rule out an impossible triangle. Then we check the most specific case — all sides equal (it also fits \"two sides equal\", so it must come earlier). Then two equal sides, and otherwise — scalene."
   },
   {
    "q": "A conditional algorithm. Determine the number of days in a month, taking leap years into account. A year is a leap year if it is divisible by 4 and not divisible by 100, and also if it is divisible by 400. February of a leap year has 29 days, of an ordinary year — 28. April, June, September and November (months 4, 6, 9, 11) have 30 days, the other months have 31.\n\nInput:\nThe first line is the year (from 1 to 9999).\nThe second line is the month number (from 1 to 12).\n\nOutput:\nOne integer — the number of days in this month.",
    "method": "First we branch by month. For February there is a nested branching by year inside: the checks go from the most specific rule to the general one (divisible by 400 — definitely a leap year; otherwise divisible by 100 — definitely not; otherwise divisible by 4 — yes; otherwise no). Leap years can also be checked with a single condition: year % 4 == 0 and year % 100 != 0 or year % 400 == 0."
   },
   {
    "q": "A conditional algorithm. You are given a point with coordinates (x, y). Determine which coordinate quadrant it lies in. The quadrants are numbered counterclockwise: 1 — x > 0 and y > 0, 2 — x < 0 and y > 0, 3 — x < 0 and y < 0, 4 — x > 0 and y < 0. If the point lies on an axis (x or y equals 0), there is no quadrant.\n\nInput:\nOne line — two integers x and y separated by a space (from -1000 to 1000).\n\nOutput:\nOne line: the quadrant number (1, 2, 3 or 4) or the word «Ось» (axis).",
    "method": "First we separate the special case — a point on an axis. Then nested branching: the outer condition chooses the right or left half-plane by the sign of x, the inner one chooses top or bottom by the sign of y. Each branch gives exactly one answer."
   },
   {
    "q": "A loop algorithm. You are given a natural number. Find the number of its digits and the sum of its digits without converting the number to a string: use a while loop, division // and the remainder %.\n\nInput:\nOne integer n (from 1 to 10^18).\n\nOutput:\nTwo lines: the number of digits; the sum of the digits.",
    "method": "A loop with a condition: while the number hasn't become zero, we take the last digit n % 10, add it to the sum, increase the counter and drop the digit with n //= 10. The number of digits is unknown in advance, so we need exactly while. The body brings the condition closer to being false — n decreases."
   },
   {
    "q": "A loop algorithm. The Collatz conjecture: take a natural number n. If it is even, divide it by 2; if it is odd, multiply it by 3 and add 1. Repeat until you get 1. Count how many steps this takes, and find the largest number met along the way (including the original one).\n\nInput:\nOne integer n (from 1 to 10^6).\n\nOutput:\nTwo lines: the number of steps; the largest number met.",
    "method": "A while loop with the condition n != 1, with branching by parity inside. The step counter increases at every iteration. We find the maximum with the \"current record\" technique: start with the original n and update it if the new value is greater. For n = 1 the loop doesn't run even once: 0 steps."
   },
   {
    "q": "A loop algorithm with an end-of-input marker. Integers are entered, one per line, and the last one is 0 (it is the end marker and is not counted). Find how many numbers were entered before the zero, their sum and their arithmetic mean.\n\nInput:\nSeveral lines, each containing an integer from -1000 to 1000. The last line is 0. There is at least one number before the zero.\n\nOutput:\nThree lines: the count of numbers; their sum; the arithmetic mean rounded to 2 digits after the decimal point (the :.2f format).",
    "method": "The count of numbers is unknown in advance, so we use while with an end marker. The first number is read before the loop, and the next one at the end of the body: this way the zero gets into neither the sum nor the counter. The mean is the sum divided by the count."
   },
   {
    "q": "A nested algorithm. Print all prime numbers from 2 to n. A prime number is greater than 1 and is divisible only by 1 and by itself. For each candidate k check the divisors d starting from 2 while d * d <= k.\n\nInput:\nOne integer n (from 2 to 10000).\n\nOutput:\nOne line — all prime numbers from 2 to n in ascending order, separated by spaces.",
    "method": "The outer loop goes through the candidates k, the inner one through the divisors d. If k has a divisor, it also has a divisor not greater than the square root of k, so we check while d * d <= k. The is_prime flag and break stop the check at the first divisor found. After the inner loop there is a condition: prime numbers are added to the list."
   },
   {
    "q": "A nested algorithm. Print a number triangle of n rows: the row with number i (from 1 to n) contains the numbers from 1 to i separated by spaces. After the triangle print the sum of all the numbers in it.\n\nInput:\nOne integer n (from 1 to 20).\n\nOutput:\nn rows of the triangle, then one line — the sum of all the numbers of the triangle.",
    "method": "A loop inside a loop: the outer one goes through the row numbers i, the inner one through the numbers j from 1 to i. The inner loop runs completely at every step of the outer one. The list row is created anew for each row (inside the outer loop), and the accumulator total only once, before all the loops."
   }
  ],
  "quiz": [
   {
    "q": "What is an algorithm?",
    "o": [
     "Any Python program",
     "A precise finite sequence of actions leading from the input data to the result",
     "A set of variables and their values",
     "A flowchart made of diamonds"
    ],
    "e": "An algorithm is a description of the steps of a solution; a program is just one of the ways to write it down."
   },
   {
    "q": "Which property of an algorithm does the instruction \"salt to taste\" break?",
    "o": [
     "Definiteness",
     "Generality",
     "Discreteness",
     "Finiteness"
    ],
    "e": "The step is ambiguous: different executors will do it differently. This breaks definiteness."
   },
   {
    "q": "Which shape is used on a flowchart for a condition check?",
    "o": [
     "A rectangle",
     "An oval",
     "A diamond",
     "A parallelogram"
    ],
    "e": "A diamond is a condition with two exits, \"yes\" and \"no\". A rectangle is an action, an oval is start/end, a parallelogram is input/output."
   },
   {
    "q": "Which algorithm is called linear?",
    "o": [
     "One that has a for loop",
     "One where all steps are executed once each, strictly in order",
     "One that has an if without else",
     "One that works with a list"
    ],
    "e": "A linear algorithm has neither branching nor repetition."
   },
   {
    "q": "What does this code print: a = 5; b = 8; a = b; b = a; print(a, b)?",
    "o": [
     "8 5",
     "5 8",
     "8 8",
     "5 5"
    ],
    "e": "After a = b the old value 5 is lost, and b = a writes the same 8 into b. Swapping needs an auxiliary variable."
   },
   {
    "q": "What is branching called when there is an action only for one branch?",
    "o": [
     "Full",
     "Partial",
     "Multiple",
     "Cyclic"
    ],
    "e": "Partial branching is an if without else: when the condition is false, nothing is done."
   },
   {
    "q": "Grades: if s >= 60: \"3\" elif s >= 75: \"4\" elif s >= 90: \"5\". What does s = 95 get?",
    "o": [
     "5",
     "4",
     "3",
     "Nothing"
    ],
    "e": "The checks go from top to bottom, and the first matching branch is executed: 95 >= 60 — it's already \"3\". The conditions must be ordered from strict to lenient."
   },
   {
    "q": "When is it better to use a while loop rather than for?",
    "o": [
     "When the number of repetitions is unknown in advance and depends on a condition",
     "When you need to go through the elements of a list",
     "When you need to repeat an action exactly 10 times",
     "while is never needed"
    ],
    "e": "for is for a known number of repetitions or iterating over a collection; while is for repeating as long as a condition holds."
   },
   {
    "q": "The outer loop makes 4 steps, the inner (nested) one makes 5 steps. How many times does the body of the inner loop run?",
    "o": [
     "9",
     "5",
     "4",
     "20"
    ],
    "e": "The inner loop runs completely at every step of the outer one: 4 · 5 = 20."
   },
   {
    "q": "What is executing an algorithm by hand, writing down the values of the variables after each step, called?",
    "o": [
     "Compilation",
     "Tracing",
     "Indexing",
     "Recursion"
    ],
    "e": "Tracing helps you understand an algorithm and find a mistake on a small example."
   }
  ]
 }
});
