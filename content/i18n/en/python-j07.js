addTranslations("en", {
 "pyj-5-2": {
  "body": "## What strings can do\nIn the previous lesson you learned how to create strings: in single and double quotes, multi-line strings in triple quotes, and strings with escape characters like `\\n` and `\\t`. But a string is more than just \"a piece of text you can print\". You can work with strings: join them together, repeat them, pull out individual characters and cut out the pieces you need.\n\nReal programs do this all the time. A website joins a user's first and last name to write «Здравствуйте, Анна Иванова» (\"Hello, Anna Ivanova\"). A phone number checker takes the first three digits of a number to find out the carrier code. A game draws a health bar out of repeated `#` characters. All of this is the topic of today's lesson:\n\n- joining strings (the `+` operator);\n- repeating strings (the `*` operator);\n- indexing — how to get a single character by its position number;\n- negative indexing — how to count characters from the end;\n- slices — how to get a whole piece of a string at once.\n\n## Joining strings\nJoining strings is also called **concatenation** (from the Latin for \"chaining together\"). It uses the same `+` sign as adding numbers. But when there are strings on both sides of `+`, Python does not add them like numbers — it attaches the second string to the end of the first.\n\n```python\nfirst = \"Привет\"\nsecond = \"мир\"\nprint(first + second)         # Приветмир\nprint(first + \", \" + second)  # Привет, мир\n```\n\nNote the first output: Python **does not add a space** by itself. It joins the strings exactly as they are. If you need a space, a comma or another separator, you have to add it yourself as a separate string `\" \"` or `\", \"`.\n\nThe result of concatenation is a new string, which you can store in a variable:\n\n```python\nname = \"Анна\"\nsurname = \"Иванова\"\nfull_name = name + \" \" + surname\nprint(full_name)              # Анна Иванова\ngreeting = \"Здравствуйте, \" + full_name + \"!\"\nprint(greeting)               # Здравствуйте, Анна Иванова!\n```\n\n### Joining with +=\nYou already know the shorthand operator `+=` for numbers. It works with strings too: `s += \"текст\"` means `s = s + \"текст\"`, that is, \"attach one more piece to the string `s` and store the result back in `s`\".\n\n```python\ntext = \"Раз\"\ntext += \", два\"\ntext += \", три\"\nprint(text)                   # Раз, два, три\n```\n\nThis technique will come in handy in the next lesson, when we build a string one character at a time.\n\n### You can't add a string and a number\nThe most common beginner mistake is trying to add a string and a number:\n\n```python\nage = 15\nprint(\"Мне \" + age + \" лет\")  # TypeError: can only concatenate str (not \"int\") to str\n```\n\nPython doesn't know what you meant: to add numbers or to join text. So it reports a `TypeError`. The fix is to turn the number into a string with the `str()` function, which you already know:\n\n```python\nage = 15\nprint(\"Мне \" + str(age) + \" лет\")   # Мне 15 лет\n```\n\nRemember the opposite situation as well. `input()` always returns a string, so:\n\n```python\na = input()      # the user entered 2\nb = input()      # the user entered 3\nprint(a + b)     # 23  — the strings were joined!\nprint(int(a) + int(b))  # 5 — and this is adding numbers\n```\n\n> The `+` sign joins strings and adds numbers. You can't mix a string and a number in one `+`.\n\n### Concatenation or print with commas?\nYou already know how to print several values separated by commas: `print(name, surname)`. How is that different from `print(name + \" \" + surname)`? `print` with commas puts a space in between by itself (or whatever is given in `sep`) and can print numbers without `str()`. Meanwhile, `+` creates a **new string** that you can store in a variable, pass on, or join again. If you just need to print, both are convenient. If you need a string for further work, use `+`.\n\n## Repeating strings\nThe `*` operator applied to a string and an integer repeats the string the given number of times:\n\n```python\nprint(\"ха\" * 3)          # хахаха\nprint(\"-\" * 20)          # --------------------\nprint(\"=\" * 5 + \" Меню \" + \"=\" * 5)   # ===== Меню =====\n```\n\nThe order doesn't matter: `3 * \"ха\"` gives the same as `\"ха\" * 3`. But you can only multiply by an **integer**. Multiplying by a fractional number raises an error, and multiplying a string by a string makes no sense:\n\n```python\nprint(\"ab\" * 2.5)        # TypeError: can't multiply sequence by non-int of type 'float'\nprint(\"ab\" * \"cd\")       # TypeError\n```\n\nWhat happens if you multiply by 0 or by a negative number? You get an empty string `\"\"` — no error:\n\n```python\nprint(\"abc\" * 0)         # (empty string — nothing is visible)\nprint(\"abc\" * -2)        # (also an empty string)\n```\n\n### Where repetition is useful\n- drawing lines and frames: `print(\"*\" * 10)`;\n- making indents: `print(\" \" * 4 + \"текст\")`;\n- drawing simple \"progress bars\": `print(\"#\" * 7 + \".\" * 3)` prints `#######...`.\n\nThe number of repetitions often comes from the user. Don't forget to turn it into a number:\n\n```python\nn = int(input())          # the user entered 4\nprint(\"<>\" * n)           # <><><><>\n```\n\n## Indexing\nA string consists of characters that follow one another in a specific order. Each character has its own number — its **index**. The most important rule: **numbering starts from zero**. The first character has index 0, the second has index 1, the third has index 2, and so on.\n\n```text\n string:   P   y   t   h   o   n\n index:    0   1   2   3   4   5\n```\n\nTo get a character, write its index in square brackets after the string (or the variable name):\n\n```python\nword = \"Python\"\nprint(word[0])    # P\nprint(word[1])    # y\nprint(word[5])    # n\n```\n\nThe result of indexing is also a string, just one made of a single character. You can store it, join it with other strings, and so on:\n\n```python\nfirst = word[0]\nprint(first + first + first)   # PPP\n```\n\n### Why counting starts at zero\nIt's convenient to think of an index as an **offset from the start of the string**: the first character is offset from the start by 0 positions, the second by 1. Most programming languages work this way, and you get used to it quickly. The main thing to remember: in a string of 6 characters, the last one has index **5**, not 6.\n\n### Going out of bounds\nIf you ask for a character at an index that doesn't exist, Python reports an `IndexError`:\n\n```python\nword = \"кот\"\nprint(word[2])    # т\nprint(word[3])    # IndexError: string index out of range\n```\n\nThe words `string index out of range` mean exactly that: the index is outside the string. When you see this error, check: did you forget that counting starts from zero?\n\n### An index can be any integer expression\nThe square brackets can contain not only a number but also a variable or an expression, as long as the result is an integer:\n\n```python\nword = \"программа\"\ni = 3\nprint(word[i])        # г\nprint(word[i + 1])    # р\nprint(word[10 // 2])  # а  (10 // 2 = 5)\n```\n\nThe index must be an integer. `word[1.0]` raises a `TypeError` even though the fractional part is zero. If the index comes from `input()`, it must be converted to a number: `word[int(input())]`.\n\n### Strings are immutable\nThrough an index you can **read** a character but cannot **replace** it:\n\n```python\nword = \"кот\"\nword[0] = \"к\"     # TypeError: 'str' object does not support item assignment\n```\n\nStrings in Python are immutable — you already heard about this in the lesson on mutable and immutable objects. To \"change\" a string, you create a new one from pieces of the old one — we'll see how to do that when we cover slices.\n\n## Negative indexing\nOften you need the last character rather than the first. Python lets you count characters **from the end** using negative indices: `-1` is the last character, `-2` is the second to last, and so on.\n\n```text\n string:          P   y   t   h   o   n\n index:           0   1   2   3   4   5\n from the end:   -6  -5  -4  -3  -2  -1\n```\n\n```python\nword = \"Python\"\nprint(word[-1])   # n\nprint(word[-2])   # o\nprint(word[-6])   # P\nprint(word[-7])   # IndexError: string index out of range\n```\n\nNote: counting from the end starts at `-1`, not `-0` (after all, `-0` is just 0, that is, the first character). Each character has two indices — a positive one and a negative one — and both point to the same character.\n\n### Why we need this\nNegative indices are handy when the length of the string isn't known in advance. The user may enter a word of 3 letters or of 15 — `word[-1]` will return the last letter either way.\n\n```python\nword = input()        # the user entered: телефон\nprint(word[0] + word[-1])   # тн — the first and last letters\n```\n\n## Slices\nAn index gives you one character. But what if you need a piece of a string — several characters in a row? That's what **slices** are for. A slice is written like this: `string[start:end]`.\n\nThe main rule of slicing: the character at index `start` **is included** in the result, and the character at index `end` **is not**. Python takes the characters with indices `start, start+1, ..., end-1`.\n\n```python\nword = \"программирование\"\nprint(word[0:3])    # про\nprint(word[3:8])    # грамм\nprint(word[8:16])   # ирование\n```\n\nAn easy way to remember: the slice `s[a:b]` contains exactly `b - a` characters. The slice `word[3:8]` contains 8 − 3 = 5 characters.\n\n### Omitting the bounds\nYou can leave out either bound:\n- `s[:b]` — from the start of the string up to index `b` (not including it);\n- `s[a:]` — from index `a` to the very end;\n- `s[:]` — the whole string (a copy).\n\n```python\ntext = \"Hello, world\"\nprint(text[:5])     # Hello\nprint(text[7:])     # world\nprint(text[:])      # Hello, world\n```\n\nNotice a nice property: `s[:k] + s[k:]` always gives back the original string `s`. It's as if slices cut the string with scissors at position `k`.\n\n```python\ntext = \"Hello, world\"\nprint(text[:5] + text[5:])   # Hello, world\n```\n\n### Negative bounds\nYou can use negative indices in slices — this makes it easy to cut something off the end:\n\n```python\nfilename = \"report.txt\"\nprint(filename[-3:])    # txt — the last 3 characters\nprint(filename[:-4])    # report — everything except the last 4 characters\nprint(filename[1:-1])   # eport.tx — without the first and last characters\n```\n\n### Slices don't raise IndexError\nUnlike indexing, a slice never fails with an error if the bounds go past the end of the string. Python simply takes what's there:\n\n```python\ns = \"abc\"\nprint(s[1:100])   # bc\nprint(s[5:10])    # (empty string)\nprint(s[2:1])     # (empty string — the start is to the right of the end)\n```\n\nThis is convenient but also tricky: a mistake in the bounds won't produce an error message, it will just give the \"wrong\" result. Test your slices on examples.\n\n### Slice step\nA slice has a third parameter — the **step**: `s[start:end:step]`. The step says how many characters to move to take the next one. By default the step is 1.\n\n```python\ns = \"0123456789\"\nprint(s[::2])     # 02468 — every second character, starting with the first\nprint(s[1::2])    # 13579 — every second character, starting with the second\nprint(s[::3])     # 0369\nprint(s[2:8:2])   # 246\n```\n\n### A string in reverse\nIf the step is negative, Python walks through the string from right to left. The best-known trick is `s[::-1]`, the string in reverse order:\n\n```python\nword = \"привет\"\nprint(word[::-1])     # тевирп\nprint(\"12345\"[::-1])  # 54321\n```\n\n### Replacing a character using slices\nRemember that you can't change a string with `s[i] = ...`? Slices solve this problem: take everything before the character, the new character, and everything after it.\n\n```python\nword = \"кит\"\ni = 1\nnew_word = word[:i] + \"о\" + word[i + 1:]\nprint(new_word)       # кот\n```\n\nThe original string `word` did not change — we created a new one. That's what \"strings are immutable\" means.\n\n### Cyclic shift\nAnother useful trick: move the first `k` characters to the end of the string.\n\n```python\ns = \"abcdef\"\nk = 2\nprint(s[k:] + s[:k])  # cdefab\n```\n\n## Common mistakes\n- **Forgetting that counting starts at zero.** The first character is `s[0]`, not `s[1]`.\n- **Expecting the end of a slice to be included.** `s[0:3]` is 3 characters with indices 0, 1, 2.\n- **Adding a string and a number.** `\"Итого: \" + 5` is an error; you need `\"Итого: \" + str(5)`.\n- **Adding strings from input() and expecting a sum.** `input() + input()` joins text. For numbers you need `int()`.\n- **Trying to change a character:** `s[0] = \"A\"` is an error, strings are immutable. Build a new string from slices.\n- **Using a fractional index or a fractional number of repetitions:** `s[2.0]` and `\"a\" * 2.0` are errors.\n- **Forgetting the space when joining:** `\"Анна\" + \"Иванова\"` gives `АннаИванова`.\n\n## Practical tips\n- When you're not sure about indices, draw the string on paper and write the numbers under each character — positive ones below, negative ones further below.\n- For the last character, use `s[-1]`: it's shorter and more reliable than calculating the position.\n- The slice `s[:k]` is \"the first k characters\", the slice `s[-k:]` is \"the last k characters\". Memorize these two patterns.\n- `s[::-1]` reverses a string — it will come in handy in many tasks.\n- Convert numbers from `input()` to `int` before using them as an index or a number of repetitions.",
  "tasks": [
   {
    "q": "The program receives a person's first name and last name and prints them on one line separated by a space. Build the string using string concatenation (the + operator).\n\nInput:\nThe first line contains the first name (a string without spaces).\nThe second line contains the last name (a string without spaces).\n\nOutput:\nPrint one line: the first name, one space, the last name.",
    "method": "Strings are joined with the + operator. Python doesn't add a space by itself, so we insert a separate string \" \" between the first and last names."
   },
   {
    "q": "The program receives a word and prints its first and last characters.\n\nInput:\nOne line — a word (1 to 50 characters, no spaces).\n\nOutput:\nTwo lines: the first contains the first character of the word, the second contains the last character of the word.\n\nExample: for the word «телефон» the program prints «т» and «н».",
    "method": "The first character has index 0. The last one is conveniently obtained with the negative index -1 — that way you don't need to know the length of the word."
   },
   {
    "q": "The program receives a string and an integer n and prints the string repeated n times in a row (with no spaces between the repetitions).\n\nInput:\nThe first line contains the string s (1 to 10 characters).\nThe second line contains the integer n (0 to 10).\n\nOutput:\nPrint one line — s repeated n times. If n is 0, print an empty line.",
    "method": "The * operator repeats a string. The number from input() is a string, so it must be converted to int, otherwise you'll get a TypeError."
   },
   {
    "q": "The program receives a word and prints its first three characters, then its last three characters.\n\nInput:\nOne line — a word (3 to 50 characters, no spaces).\n\nOutput:\nTwo lines: the first contains the first three characters of the word, the second contains the last three characters of the word.\n\nExample: for the word «программирование» the program prints «про» and «ние».",
    "method": "The slice word[:3] takes the characters with indices 0, 1, 2. The slice word[-3:] takes everything from the third character from the end to the very end."
   },
   {
    "q": "The program receives a word and prints it backwards.\n\nInput:\nOne line — a word (1 to 50 characters, no spaces).\n\nOutput:\nPrint one line — the word written in reverse order.",
    "method": "A slice with step -1 walks through the string from right to left. No bounds are given, so the whole string is taken."
   },
   {
    "q": "The program receives a string and prints the characters at even positions (indices 0, 2, 4, ...), then the characters at odd positions (indices 1, 3, 5, ...).\n\nInput:\nOne line — 2 to 50 characters without spaces.\n\nOutput:\nTwo lines: the first contains the characters with even indices, the second contains the characters with odd indices (in their original order).",
    "method": "A slice step of 2 takes every second character. s[::2] starts at index 0, s[1::2] starts at index 1."
   },
   {
    "q": "The program receives a string and an integer k. Print the character at index k and the character at index -k-1 (that is, the k-th character when counting from the end starting at zero).\n\nInput:\nThe first line contains the string s (1 to 50 characters, no spaces).\nThe second line contains the integer k (from 0 to the length of the string minus 1).\n\nOutput:\nPrint two characters on one line separated by a space: first s[k], then s[-k-1].",
    "method": "An index can be an expression. If k = 0, then -k-1 = -1 — the last character; if k = 1, it's the second to last. So we get \"the k-th character from the start and the k-th character from the end\". print with two values puts a space between them by itself."
   },
   {
    "q": "The program receives a string and two integers a and b. Print the part of the string from index a to index b, not including the character at index b.\n\nInput:\nThe first line contains the string s (1 to 50 characters, no spaces).\nThe second line contains the integer a.\nThe third line contains the integer b.\nIt is guaranteed that 0 ≤ a ≤ b ≤ the length of the string.\n\nOutput:\nPrint one line — the slice s[a:b] (it may turn out to be empty).\n\nExample: for the string «программирование», a = 3 and b = 8 the program prints «грамм».",
    "method": "This is exactly the slice s[a:b]: the character at index a is included, the character at index b is not. The length of the result is b - a. Don't forget to convert a and b to integers."
   },
   {
    "q": "Cyclic shift: move the first k characters of a string to its end.\n\nInput:\nThe first line contains the string s (1 to 50 characters, no spaces).\nThe second line contains the integer k (from 0 to the length of the string).\n\nOutput:\nPrint one line — the string s after the shift: first all the characters starting from index k, then the first k characters.",
    "method": "Cut the string at position k: s[:k] is the first k characters, s[k:] is the rest. Join them in reverse order. If k = 0 or k equals the length of the string, you get the original string."
   },
   {
    "q": "Strings can't be changed, but you can build a new one. Replace the character at index i in a string with an asterisk *.\n\nInput:\nThe first line contains the string s (1 to 50 characters, no spaces).\nThe second line contains the integer i (from 0 to the length of the string minus 1).\n\nOutput:\nPrint one line — s with the character at index i replaced by *.\n\nExample: for the string «кит» and i = 2 the program prints «ки*».",
    "method": "You can't assign s[i] = \"*\" — strings are immutable. Take everything before the character (s[:i]), the asterisk, and everything after the character (s[i + 1:]). The slice s[i + 1:] doesn't raise an error even for the last character — it just gives an empty string."
   }
  ],
  "quiz": [
   {
    "q": "What does print(\"Привет\" + \"мир\") output?",
    "o": [
     "Привет мир",
     "Приветмир",
     "Привет+мир",
     "An error"
    ],
    "e": "The + operator joins strings without a space. You have to add the space yourself."
   },
   {
    "q": "What does print(\"ab\" * 3) output?",
    "o": [
     "ab3",
     "ab ab ab",
     "ababab",
     "A TypeError"
    ],
    "e": "Multiplying a string by an integer repeats it: ababab."
   },
   {
    "q": "What happens when print(\"Мне \" + 15 + \" лет\") is executed?",
    "o": [
     "It prints: Мне 15 лет",
     "It prints: Мне15лет",
     "A TypeError",
     "It prints: Мне  лет"
    ],
    "e": "You can't add a string and a number. You need str(15)."
   },
   {
    "q": "What is \"Python\"[1]?",
    "o": [
     "P",
     "y",
     "t",
     "An error"
    ],
    "e": "Indices start at 0: P is 0, y is 1."
   },
   {
    "q": "What does print(\"кот\"[3]) output?",
    "o": [
     "т",
     "к",
     "An empty string",
     "An IndexError"
    ],
    "e": "A string of 3 characters has indices 0, 1, 2. There is no index 3 — IndexError."
   },
   {
    "q": "What is the index of the last character of any non-empty string?",
    "o": [
     "0",
     "-1",
     "-0",
     "1"
    ],
    "e": "The negative index -1 always points to the last character."
   },
   {
    "q": "What does print(\"программа\"[0:3]) output?",
    "o": [
     "прог",
     "про",
     "рог",
     "пр"
    ],
    "e": "The slice [0:3] includes indices 0, 1, 2 — the end is not included."
   },
   {
    "q": "What does print(\"abc\"[1:100]) output?",
    "o": [
     "An IndexError",
     "bc",
     "abc",
     "An empty string"
    ],
    "e": "Slices don't raise an error when going out of bounds — whatever is there is taken: bc."
   },
   {
    "q": "What does print(\"0123456789\"[::3]) output?",
    "o": [
     "0369",
     "036",
     "3333",
     "369"
    ],
    "e": "Step 3: indices 0, 3, 6, 9."
   },
   {
    "q": "How do you get the string s without its last character?",
    "o": [
     "s[-1]",
     "s[:-1]",
     "s[1:]",
     "s[::-1]"
    ],
    "e": "s[:-1] is everything from the start up to the last character, not including it. s[::-1] is the string reversed."
   }
  ]
 },
 "pyj-5-3": {
  "body": "## Learning more about a string\nIn the previous lesson you learned how to join and repeat strings, get characters by index, and cut out pieces with slices. But in those tasks we almost always knew the string in advance. In a real program a string comes from the user, and we don't know how long it is or what it says. Today we'll learn to answer three questions:\n\n- how many characters are in a string — the `len()` function;\n- whether a string contains a particular character or piece of text — the `in` operator;\n- how to go through a string character by character and do something with each one — iterating over a string with `for`.\n\n## String length: len()\nThe `len()` function (short for length) returns the number of characters in a string. The result is an integer, `int`.\n\n```python\nprint(len(\"кот\"))        # 3\nprint(len(\"Hello, world\"))  # 12\nprint(len(\"\"))           # 0 — an empty string\n```\n\n**All** characters are counted: letters, digits, spaces, punctuation marks. An escape character like `\\n` or `\\t` is written with two signs in code, but it is **one** character:\n\n```python\nprint(len(\"a b\"))        # 3 — a space is a character too\nprint(len(\"  \"))         # 2 — two spaces\nprint(len(\"a\\nb\"))       # 3 — a, newline, b\n```\n\nThe result of `len()` can be stored in a variable and used in calculations:\n\n```python\nword = input()           # the user entered: программа\nn = len(word)\nprint(n)                 # 9\nprint(n * 2)             # 18\n```\n\n### len() and indices\nIf the length of a string is `n`, its indices go from `0` to `n - 1`. So the last character is `s[len(s) - 1]` (the same as `s[-1]`), while `s[len(s)]` is already an `IndexError`.\n\n```python\ns = \"Python\"\nprint(len(s))            # 6\nprint(s[len(s) - 1])     # n\nprint(s[len(s)])         # IndexError: string index out of range\n```\n\n### The middle of a string\nInteger division `//` together with `len()` lets you find the middle of a string:\n\n```python\nword = \"радар\"\nmiddle = len(word) // 2\nprint(middle)            # 2\nprint(word[middle])      # д — the middle letter\n```\n\nAnd with slices you can split a string into two halves:\n\n```python\ns = \"abcdef\"\nhalf = len(s) // 2\nprint(s[:half])          # abc\nprint(s[half:])          # def\n```\n\n### Length in calculations and strings\nLength is often needed to draw something \"to fit\" the text. For example, to underline a heading with a line of exactly its length:\n\n```python\ntitle = \"Мой отчёт\"\nprint(title)\nprint(\"-\" * len(title))\n# Мой отчёт\n# ---------\n```\n\nRemember that `len()` returns a number. To attach it to a string with `+`, you need `str()`:\n\n```python\nword = \"кот\"\nprint(\"Длина: \" + str(len(word)))   # Длина: 3\nprint(\"Длина:\", len(word))          # Длина: 3 — print with a comma works without str()\n```\n\n### A typical mistake with len()\n`len()` works with strings but not with numbers: `len(12345)` raises `TypeError: object of type 'int' has no len()`. If you need to know how many digits a number has, turn it into a string: `len(str(12345))` gives 5.\n\n## Checking for a character: in\nThe `in` operator checks whether one string is contained in another. The result is a boolean value: `True` (yes, it is contained) or `False` (no). You've already met the `bool` type when you studied the `bool()` function.\n\n```python\nprint(\"а\" in \"мама\")        # True\nprint(\"о\" in \"мама\")        # False\nprint(\"ам\" in \"мама\")       # True — you can search for a piece of text\nprint(\"мам\" in \"мама\")      # True\nprint(\"ама\" in \"мама\")      # True\n```\n\nTo the left of `in` you write what you're looking for, to the right — where you're looking. You can search not only for a single character but also for a **substring** — several characters in a row. \"In a row\" is what matters: `\"мм\" in \"мама\"` is `False`, even though the word has both letters «м».\n\n### Case matters\nUppercase and lowercase letters are different characters:\n\n```python\nprint(\"P\" in \"Python\")      # True\nprint(\"p\" in \"Python\")      # False\n```\n\n### Spaces and the empty string\nA space is a character too, and you can search for it. And the empty string is considered to be contained in any string:\n\n```python\nprint(\" \" in \"Анна Иванова\")  # True — there is a space\nprint(\" \" in \"Анна\")          # False\nprint(\"\" in \"abc\")            # True\n```\n\n### not in\nTo check that a character is **not** there, use `not in`:\n\n```python\nemail = \"user.example.com\"\nprint(\"@\" not in email)     # True — there is no @ sign\nprint(\"@\" in email)         # False\n```\n\n### The result of in can be stored and printed\nThe result of the check is an ordinary value of type `bool`. You can put it in a variable and print it:\n\n```python\npassword = input()          # the user entered: qwerty\nhas_digit_1 = \"1\" in password\nprint(has_digit_1)          # False\nprint(type(has_digit_1))    # <class 'bool'>\n```\n\nUntil we've studied the `if` statement (block 7), we'll simply print `True` or `False`. Later you'll learn to perform different actions depending on the result.\n\n### Where to search: inside a \"set\" string\nA useful trick is to look for a character in a \"set\" of allowed characters. For example, whether a character is a vowel or a digit:\n\n```python\nch = \"е\"\nprint(ch in \"аеёиоуыэюя\")   # True — a vowel\nprint(\"7\" in \"0123456789\")  # True — a digit\nprint(\"x\" in \"0123456789\")  # False\n```\n\n### True as a number\nThe values `True` and `False` can be turned into numbers with the `int()` function: `int(True)` equals 1, `int(False)` equals 0. This lets you count \"how many times a check turned out true\" with simple addition — we'll use this when iterating over a string.\n\n```python\nprint(int(\"а\" in \"мама\"))   # 1\nprint(int(\"о\" in \"мама\"))   # 0\n```\n\n## Iterating over a string\nVery often you need to do something with **each** character of a string: print it, count it, transform it. If the string is short and its length is known, you could write `s[0]`, `s[1]`, `s[2]`... But the length of a string from the user isn't known in advance. For tasks like this Python has the `for` **loop**. We'll study loops in detail in block 8; for now let's look at the simplest form — iterating over the characters of a string.\n\n### The for loop: how it's written\n\n```python\nword = \"кот\"\nfor ch in word:\n    print(ch)\n# к\n# о\n# т\n```\n\nLet's break the code down:\n- `for` — the keyword meaning \"for each\";\n- `ch` — the name of the variable that receives each character in turn (the name can be anything: `ch`, `letter`, `c`);\n- `in word` — which string we're going through;\n- the colon `:` at the end of the line is required;\n- the lines below, shifted to the right by **4 spaces**, are the **loop body**. They run once for each character.\n\nYou read it like this: \"for each character `ch` in the string `word`, run the loop body\". Python takes the first character, puts it in `ch`, runs the body, then takes the second character, runs the body again — and so on to the end of the string. If the string is empty, the body doesn't run even once.\n\n### Indentation\nIndentation is not decoration — it's part of Python's syntax. It's by indentation that Python understands which commands belong to the loop and which come after it:\n\n```python\nfor ch in \"ab\":\n    print(\"символ:\", ch)    # inside the loop — runs 2 times\nprint(\"готово\")             # no indent — runs once, after the loop\n# символ: a\n# символ: b\n# готово\n```\n\nIf you forget the indent, you'll get `IndentationError: expected an indented block`. If you forget the colon — `SyntaxError`. Use exactly 4 spaces (the Tab key in most editors inserts exactly that).\n\n### Printing characters on one line\nRecall the `end` parameter of the `print()` function. With it you can print characters in a row instead of a column:\n\n```python\nfor ch in \"Python\":\n    print(ch, end=\" \")\n# P y t h o n\n```\n\n### A counter\nTo count something, you create a **counter** variable before the loop and increase it inside the loop:\n\n```python\ntext = \"кот спит\"\ncount = 0\nfor ch in text:\n    count += 1\nprint(count)                # 8 — the same as len(text)\n```\n\nNow let's combine the counter with `in` and turning `True` into 1. Let's count the vowels:\n\n```python\ntext = \"программа\"\nvowels = 0\nfor ch in text:\n    vowels += int(ch in \"аеёиоуыэюя\")\nprint(vowels)               # 3\n```\n\nFor each character the expression `ch in \"аеёиоуыэюя\"` gives `True` or `False`, `int()` turns that into 1 or 0, and the counter grows only on vowels. In block 7 you'll learn to write checks like this with `if`, but for now this trick works perfectly.\n\n### Building a new string\nInside a loop you can build a new string. Create an empty string before the loop and attach pieces to it with `+=`:\n\n```python\nword = \"кот\"\nresult = \"\"\nfor ch in word:\n    result += ch * 2\nprint(result)               # ккоотт\n```\n\nIf you attach each character not to the end but to the **beginning**, you get the string reversed:\n\n```python\nword = \"кот\"\nresult = \"\"\nfor ch in word:\n    result = ch + result\nprint(result)               # ток\n```\n\nLet's trace it step by step: first `result = \"к\" + \"\"` = `\"к\"`, then `\"о\" + \"к\"` = `\"ок\"`, then `\"т\" + \"ок\"` = `\"ток\"`.\n\n### Filtering without if\nYou can multiply a string by 0 and get an empty string. This lets you keep only the characters you need, even without knowing `if`:\n\n```python\ntext = \"a1b2c3\"\ndigits = \"\"\nfor ch in text:\n    digits += ch * int(ch in \"0123456789\")\nprint(digits)               # 123\n```\n\nIf the character is a digit, `int(...)` equals 1 and the character is attached once. Otherwise it's attached 0 times, that is, nothing is added. Once you've learned `if` you'll write this more simply, but the principle of iteration will stay the same.\n\n## Common mistakes\n- **Expecting len() to count only letters.** Spaces, punctuation marks and `\\n` are characters too.\n- **Accessing `s[len(s)]`.** The last index is `len(s) - 1`.\n- **Mixing up the order in in.** Correct: `\"а\" in \"мама\"` — first what we're looking for, then where.\n- **Forgetting about case.** `\"A\" in \"abc\"` is `False`.\n- **Forgetting the colon after `for ... in ...`** or the indent of the loop body.\n- **Creating the counter inside the loop.** Then it's reset to zero on every step. The counter and the result string are created **before** the loop and printed **after** it (without an indent).\n- **Calling `len()` on a number.** First `str()`, then `len()`.\n\n## Practical tips\n- `len(s)` is the first thing worth finding out about an unfamiliar string.\n- `x in s` is a quick way to check whether a string contains a particular character or word, without any loops.\n- The \"counter\" pattern: `count = 0` before the loop, `count += ...` inside, `print(count)` after.\n- The \"building a string\" pattern: `result = \"\"` before the loop, `result += ...` inside, `print(result)` after.\n- If the result of a loop looks strange, temporarily add `print(ch)` to the loop body and see which characters pass through it.",
  "tasks": [
   {
    "q": "The program receives a string and prints its length — the number of all characters, including spaces.\n\nInput:\nOne line (0 to 100 characters, may contain spaces).\n\nOutput:\nPrint one integer — the length of the string.",
    "method": "The len() function returns the number of characters. Spaces and punctuation marks are counted too."
   },
   {
    "q": "The program receives a character and a string and checks whether that character occurs in the string.\n\nInput:\nThe first line contains one character (not a space).\nThe second line contains a string (1 to 100 characters).\n\nOutput:\nPrint True if the character occurs in the string, and False if it doesn't.",
    "method": "The in operator returns True or False — you can print this value directly. Case matters: «А» and «а» are different characters."
   },
   {
    "q": "The program receives a string and prints its middle character.\n\nInput:\nOne line — a word of odd length (1 to 49 characters, no spaces).\n\nOutput:\nPrint one character — the one that is exactly in the middle of the word.\n\nExample: for the word «радар» the answer is «д».",
    "method": "For a word of odd length n, the middle character has index n // 2: for a 5-letter word it's index 2. An index can be an expression with len()."
   },
   {
    "q": "The program receives a heading and prints it, and below it a line of = signs of exactly the same length as the heading.\n\nInput:\nOne line — the heading (1 to 50 characters, may contain spaces).\n\nOutput:\nTwo lines: the first contains the heading, the second contains = signs, as many as the length of the heading.",
    "method": "len(title) returns an integer, and a string can be multiplied by an integer. This way the line always matches the length of the heading exactly."
   },
   {
    "q": "The program receives a word and prints each of its characters on a separate line. Use a for loop.\n\nInput:\nOne line — a word (1 to 30 characters, no spaces).\n\nOutput:\nPrint the characters of the word one per line, in their original order.\n\nExample: for the word «кот» the program prints «к», «о» and «т» on three separate lines.",
    "method": "The loop for ch in word puts each character into the variable ch in turn and runs the loop body. print(ch) moves to a new line by itself."
   },
   {
    "q": "The program receives a string and prints all of its characters on one line separated by spaces. Use a for loop and the end parameter of the print() function.\n\nInput:\nOne line — 1 to 30 characters without spaces.\n\nOutput:\nOne line: the characters of the original string separated by a single space.\n\nExample: for the string «кот» the output is «к о т».",
    "method": "The parameter end=\" \" replaces the newline with a space, so the characters are printed on one line. A space at the very end of the line is ignored when checking."
   },
   {
    "q": "The program receives a word and prints a new word in which each character is repeated twice. Build the result in a loop.\n\nInput:\nOne line — a word (1 to 30 characters, no spaces).\n\nOutput:\nPrint one line in which each character of the original word is written twice in a row.",
    "method": "The \"building a string\" pattern: before the loop result = \"\", in the loop attach ch * 2, after the loop print the result (print without an indent, otherwise it will run on every step)."
   },
   {
    "q": "Reverse a word using a for loop (without the slice [::-1]): attach each next character to the beginning of the result string.\n\nInput:\nOne line — a word (1 to 30 characters, no spaces).\n\nOutput:\nPrint one line — the word backwards.",
    "method": "If you write result = ch + result, each new character ends up in front of the ones already collected. For «кот»: «к», «ок», «ток»."
   },
   {
    "q": "Count how many digits are in a string. Use a for loop, a counter and the trick int(ch in \"0123456789\").\n\nInput:\nOne line (1 to 100 characters, may contain spaces).\n\nOutput:\nPrint one integer — the number of digits in the string.",
    "method": "For each character the check ch in \"0123456789\" gives True or False, and int() turns that into 1 or 0. Create the counter before the loop, increase it inside, print it after."
   },
   {
    "q": "The program receives a string in English. Print the number of vowels in it, and then a string made up only of those vowels (in their original order). The vowels are the lowercase letters a, e, i, o, u.\n\nInput:\nOne line of lowercase Latin letters and spaces (1 to 100 characters).\n\nOutput:\nTwo lines: the first contains the number of vowels, the second contains all the vowels of the string in a row, without spaces (if there are no vowels, the second line is empty).",
    "method": "In a single loop we keep both a counter and a result string. is_vowel equals 1 for a vowel and 0 for other characters. We add it to the counter, and ch * is_vowel gives either the character itself or an empty string — so only vowels get into the result."
   }
  ],
  "quiz": [
   {
    "q": "What does print(len(\"кот спит\")) output?",
    "o": [
     "7",
     "8",
     "6",
     "2"
    ],
    "e": "A space is a character too: 3 + 1 + 4 = 8."
   },
   {
    "q": "What is len(\"\")?",
    "o": [
     "1",
     "An error",
     "0",
     "None"
    ],
    "e": "An empty string contains no characters, so its length is 0."
   },
   {
    "q": "What is len(\"a\\nb\")?",
    "o": [
     "4",
     "3",
     "2",
     "An error"
    ],
    "e": "\\n is a single newline character, so there are 3 characters in total."
   },
   {
    "q": "What does print(\"мм\" in \"мама\") output?",
    "o": [
     "True",
     "False",
     "An error",
     "мм"
    ],
    "e": "in looks for characters that come in a row. In «мама» the letters «м» are not next to each other."
   },
   {
    "q": "What does print(\"p\" in \"Python\") output?",
    "o": [
     "True",
     "False",
     "1",
     "An error"
    ],
    "e": "Case matters: the word contains «P» but not «p»."
   },
   {
    "q": "What happens: s = \"abc\"; print(s[len(s)])?",
    "o": [
     "It prints c",
     "It prints a",
     "An IndexError",
     "It prints an empty line"
    ],
    "e": "Indices go from 0 to len(s) - 1. A string of 3 characters has no index 3."
   },
   {
    "q": "What is missing in this code: for ch in word print(ch)?",
    "o": [
     "Parentheses around word",
     "A colon after word and an indent for the loop body",
     "The word do",
     "A semicolon"
    ],
    "e": "After for ... in ... comes a colon, and the loop body is written on a new line with a 4-space indent."
   },
   {
    "q": "What does this code output?\ncount = 0\nfor ch in \"abc\":\n    count += 1\nprint(count)",
    "o": [
     "0",
     "1",
     "3",
     "abc"
    ],
    "e": "The loop body ran once for each of the three characters."
   },
   {
    "q": "What does this code output?\nr = \"\"\nfor ch in \"abc\":\n    r = ch + r\nprint(r)",
    "o": [
     "abc",
     "cba",
     "aabbcc",
     "c"
    ],
    "e": "Each character is attached to the beginning: a, ba, cba."
   },
   {
    "q": "What is int(\"x\" in \"xyz\") + int(\"q\" in \"xyz\")?",
    "o": [
     "0",
     "1",
     "2",
     "An error"
    ],
    "e": "The first check is True (1), the second is False (0): 1 + 0 = 1."
   }
  ]
 }
});
