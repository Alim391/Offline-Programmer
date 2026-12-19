addTranslations("en", {
 "pyj-5-8": {
  "body": "## Why split and join strings\nVery often a program receives several values in a single string at once: a first and last name separated by a space, a date like `2024-05-17`, several numbers separated by spaces, a row from a table like `Иванов;Иван;25`. To work with each value separately, you need to **cut the string into parts**. The reverse task — assembling one string from parts with the desired separator — comes up just as often: print words separated by commas, rebuild a date in a different order, remove extra spaces.\n\nStrings have three methods for this:\n\n- `split()` — splits a string into parts (from left to right);\n- `rsplit()` — also splits, but counts the cuts from the right;\n- `join()` — joins parts into one string with a separator.\n\n```python\nline = \"Анна Петрова 25\"\nparts = line.split()\nprint(parts)              # ['Анна', 'Петрова', '25']\nprint(\"-\".join(parts))    # Анна-Петрова-25\n```\n\nLike all the string methods you already know (`lower()`, `strip()`, `replace()`...), these methods **don't change** the original string: strings are immutable. They return a new result, which you need to store in a variable or print right away.\n\n## The split() method\nThe `split()` method cuts a string into pieces and returns them as a **list**.\n\n### A first look at lists\nA list is a new data type for you, `list`: an ordered collection of values. We'll study lists in detail in block 9; for now, the bare minimum is enough. Python prints a list in square brackets with the elements separated by commas; strings inside a list are shown in quotes:\n\n```python\nwords = \"кот ест рыбу\".split()\nprint(words)              # ['кот', 'ест', 'рыбу']\nprint(type(words))        # <class 'list'>\n```\n\n(«кот ест рыбу» means \"the cat eats fish\".) With a list from `split()` you can do almost everything you already know how to do with a string:\n\n- find out the number of parts with the `len()` function;\n- take a part by index: `[0]` — the first, `[1]` — the second, `[-1]` — the last;\n- unpack the parts into variables with multiple assignment;\n- iterate over the parts with a `for` loop;\n- pass the list to `join()` to glue it back together.\n\n```python\nwords = \"кот ест рыбу\".split()\nprint(len(words))         # 3 — three words\nprint(words[0])           # кот\nprint(words[1])           # ест\nprint(words[-1])          # рыбу\nprint(words[0][0])        # к — the first letter of the first word\n```\n\nNote the last line: `words[0]` is an ordinary string `\"кот\"`, so you can apply the index `[0]` to it again, or a slice, `len()`, `upper()` and any other string operations. If you access a non-existent index, you'll get a familiar error: `IndexError: list index out of range`.\n\n### split() without arguments: splitting on whitespace\nIf you call `split()` without arguments, the string is cut on **whitespace characters** — spaces, tabs `\\t`, newlines `\\n`. Several spaces in a row count as one separator, and spaces at the beginning and end of the string are simply discarded:\n\n```python\ntext = \"   один   два  три   \"\nprint(text.split())       # ['один', 'два', 'три']\nprint(\"a\\tb\\nc\".split())  # ['a', 'b', 'c']\nprint(\"\".split())         # [] — an empty list\nprint(\"   \".split())      # [] — also empty\n```\n\nThat's why `split()` without arguments is the best way to parse words typed by a person: extra spaces don't get in the way. The empty list `[]` is a list with no elements; its length is 0.\n\n### split(sep): your own separator\nIn the parentheses you can specify a separator string `sep`. Then the string is cut exactly at that separator, and the separator itself doesn't end up in the result:\n\n```python\ndate = \"2024-05-17\"\nprint(date.split(\"-\"))           # ['2024', '05', '17']\n\nrow = \"Иванов;Иван;25\"\nprint(row.split(\";\"))            # ['Иванов', 'Иван', '25']\n\nprint(\"a, b, c\".split(\", \"))     # ['a', 'b', 'c'] — a two-character separator\nprint(\"мама\".split(\"м\"))         # ['', 'а', 'а']\n```\n\nLook at the last example carefully. With an explicit separator, different rules apply than without arguments:\n\n- if the separator is at the very beginning or end, **empty strings** `''` appear at the edges;\n- two separators in a row produce an empty string between them;\n- if the separator doesn't occur in the string at all, you get a list of one part — the whole string.\n\n```python\nprint(\"a,,b\".split(\",\"))         # ['a', '', 'b']\nprint(\",a,\".split(\",\"))          # ['', 'a', '']\nprint(\"abc\".split(\",\"))          # ['abc'] — no separator\nprint(\"a  b\".split(\" \"))         # ['a', '', 'b'] — two spaces in a row\nprint(\"a  b\".split())            # ['a', 'b'] — without arguments there are no empty parts\n```\n\nHence the practical rule: **split words typed by a person with `split()` without arguments**, and data in a strict format (a date, a CSV row, an address) with `split` and the appropriate separator. The separator can't be an empty string: `\"abc\".split(\"\")` raises `ValueError: empty separator`.\n\n### The maxsplit parameter\nThe second parameter, `maxsplit`, limits the **number of cuts**. There will then be at most `maxsplit + 1` parts, and the whole rest of the string stays intact as the last part:\n\n```python\nline = \"name=Анна=админ\"\nprint(line.split(\"=\", 1))        # ['name', 'Анна=админ'] — one cut\n\ncmd = \"say Привет, как дела?\"\nprint(cmd.split(\" \", 1))         # ['say', 'Привет, как дела?']\nprint(cmd.split(maxsplit=1))     # ['say', 'Привет, как дела?']\n```\n\nThis is handy when the first part is a command or a key, and everything else is text that may also contain separators.\n\n### Unpacking: parts straight into variables\nYou already know multiple assignment: `a, b = 1, 2`. In exactly the same way you can unpack the parts returned by `split()` into variables:\n\n```python\nfirst, last = \"Анна Петрова\".split()\nprint(last)                      # Петрова\nprint(first)                     # Анна\n\nyear, month, day = \"2024-05-17\".split(\"-\")\nprint(f\"{day}.{month}.{year}\")   # 17.05.2024\n```\n\nThe number of variables on the left must match the number of parts **exactly**. Otherwise you get an error:\n\n```python\na, b = \"1 2 3\".split()   # ValueError: too many values to unpack (expected 2)\na, b = \"1\".split()       # ValueError: not enough values to unpack (expected 2, got 1)\n```\n\nA common task is reading two numbers from one line. The parts from `split()` are always **strings**, so for calculations you need to convert them to numbers:\n\n```python\na, b = \"7 5\".split()\nprint(a + b)                 # 75 — the strings were glued together!\nprint(int(a) + int(b))       # 12\n\nx, y = input().split()       # the user typed: 3 4\nx = int(x)\ny = int(y)\nprint(x * y)                 # 12\n```\n\n### Iterating over the parts with a for loop\nYou've already used the `for` loop on a string: it goes through the characters one by one. In exactly the same way it goes through the elements of a list — that is, the parts after `split()`:\n\n```python\nfor word in \"кот ест рыбу\".split():\n    print(word, len(word))\n# кот 3\n# ест 3\n# рыбу 4\n```\n\nUsing the \"counter\" pattern you can, for example, add up all the numbers written in a string separated by spaces:\n\n```python\nline = \"10 20 5\"\ntotal = 0\nfor part in line.split():\n    total += int(part)\nprint(total)                 # 35\n```\n\nAnd the \"string building\" pattern helps you make an abbreviation from the first letters of the words:\n\n```python\nphrase = \"объектно ориентированное программирование\"\nabbr = \"\"\nfor word in phrase.split():\n    abbr += word[0].upper()\nprint(abbr)                  # ООП\n```\n\n(«объектно ориентированное программирование» is \"object-oriented programming\", so the result is the Russian equivalent of OOP.)\n\n## The rsplit() method\nThe `rsplit()` method (r is for \"right\") does the same thing as `split()`, but counts the cuts **from the right edge** of the string. As long as the `maxsplit` parameter isn't given, there's no difference at all:\n\n```python\nprint(\"a b c\".split())        # ['a', 'b', 'c']\nprint(\"a b c\".rsplit())       # ['a', 'b', 'c'] — the same\n```\n\nThe difference appears with `maxsplit`: `split` cuts off the first parts on the left, and `rsplit` cuts off the last parts on the right:\n\n```python\npath = \"home/user/docs/report.txt\"\nprint(path.split(\"/\", 1))     # ['home', 'user/docs/report.txt']\nprint(path.rsplit(\"/\", 1))    # ['home/user/docs', 'report.txt']\n```\n\n### Where rsplit is especially useful\nA typical case is when you need to separate the **last** part, and there may be any number of separators to its left. For example, a file extension: a name may contain several dots, but the extension always comes after the last one.\n\n```python\nfilename = \"archive.backup.2024.zip\"\nname, ext = filename.rsplit(\".\", 1)\nprint(name)                   # archive.backup.2024\nprint(ext)                    # zip\n\nprint(filename.split(\".\", 1)) # ['archive', 'backup.2024.zip'] — not what we need\n```\n\nAnother example: separating the file name from the folder in a path — we take the last part:\n\n```python\npath = \"C:/Users/anna/photo.jpg\"\nprint(path.rsplit(\"/\", 1)[-1])   # photo.jpg\nprint(path.rsplit(\"/\", 1)[0])    # C:/Users/anna\n```\n\nIf there's no separator, `rsplit` (like `split`) returns a list of one part, and `[-1]` still gives the whole string — there will be no error:\n\n```python\nprint(\"photo.jpg\".rsplit(\"/\", 1))   # ['photo.jpg']\n```\n\n> Remember: split cuts from the left, rsplit from the right. Without maxsplit they give the same result.\n\n## The join() method\nThe `join()` method is the reverse operation of `split()`. It glues several strings into one, inserting a separator between them. The notation is unusual: the method is called **on the separator string**, and what needs to be joined is passed in the parentheses:\n\n```python\nwords = [\"кот\", \"ест\", \"рыбу\"]\nprint(\" \".join(words))        # кот ест рыбу\nprint(\", \".join(words))       # кот, ест, рыбу\nprint(\"-\".join(words))        # кот-ест-рыбу\nprint(\"\".join(words))         # котестрыбу — empty separator\n```\n\nRead it like this: \"separator `\", \"`, join these words\". The separator is placed only **between** the parts: there's none at the beginning or at the end. If there is only one part, the separator doesn't appear at all, and for an empty list `join` returns an empty string.\n\nYou can write a list in square brackets right in the code, as in the example above, but most often the result of `split()` is passed to `join()`.\n\n### split + join: changing the separator\nThe combination \"cut at one separator — glue with another\" solves many tasks:\n\n```python\ndate = \"2024-05-17\"\nprint(\".\".join(date.split(\"-\")))      # 2024.05.17\n\nrow = \"Иванов;Иван;25\"\nprint(\", \".join(row.split(\";\")))      # Иванов, Иван, 25\n```\n\n### Removing extra spaces\nThe `strip()` method removes spaces only at the edges. Spaces inside a string can be tidied up like this: `split()` without arguments throws away all extra spaces, and `join` glues the words together with exactly one space:\n\n```python\ntext = \"  Мама    мыла   раму  \"\nprint(\" \".join(text.split()))         # Мама мыла раму\n```\n\nThis trick comes up in real code very often — remember it.\n\n### join with a string\nYou can also pass an ordinary string to `join()` — then its characters are joined:\n\n```python\nprint(\"-\".join(\"abc\"))       # a-b-c\nprint(\" \".join(\"SOS\"))       # S O S\n```\n\n### join accepts only strings\nAll the parts being joined must be strings. If there's a number among them, you get an error:\n\n```python\nprint(\"+\".join([\"1\", \"2\", \"3\"]))   # 1+2+3\nprint(\"+\".join([1, 2, 3]))\n# TypeError: sequence item 0: expected str instance, int found\n```\n\nThe parts obtained from `split()` are always strings, so there's no problem with them. And if you need to join numbers, first turn each one into a string with `str()` — for example, while building the result in a loop.\n\n### Word order reversed\nThe \"string building\" pattern with prepending, which you used with characters, also works with words:\n\n```python\nresult = \"\"\nfor word in \"раз два три\".split():\n    result = word + \" \" + result\nprint(result.strip())        # три два раз\n```\n\n(«раз два три» means \"one two three\".) The `strip()` method at the end removes the extra space left on the right.\n\n## Common mistakes\n- **Forgetting that the parts are strings.** `\"2 3\".split()` gives `['2', '3']`, and `+` will glue them into `23`. For calculations you need `int()` or `float()`.\n- **Splitting user input with `split(\" \")`.** A double space produces an empty part `''`. For words, use `split()` without arguments.\n- **The number of variables doesn't match when unpacking.** `a, b = s.split()` will crash if the string doesn't contain exactly two words.\n- **Writing `words.join(\" \")`.** It's the other way round: `\" \".join(words)` — the method is called on the separator.\n- **Passing numbers to `join`.** Use `str()` first.\n- **Expecting `split()` to change the string.** The string stays the same; you need to store the result: `parts = s.split()`.\n- **Confusing `split` and `rsplit` with `maxsplit`.** If you need the last part (an extension, a file name), use `rsplit(sep, 1)`.\n\n## Practical tips\n- Reading several values from one input line: `a, b = input().split()`, then `int()` for numbers.\n- Number of words in a text: `len(text.split())`.\n- First and last word: `text.split()[0]` and `text.split()[-1]`.\n- Normalizing spaces: `\" \".join(text.split())`.\n- Changing the separator: `new_sep.join(text.split(old_sep))`.\n- Separating the \"tail\" after the last separator: `text.rsplit(sep, 1)[-1]`.\n- Key and value from `key=value`: `key, value = text.split(\"=\", 1)` — this way the value itself may contain `=`.\n- If you don't understand what you got after `split()`, just print the list: the square brackets and quotes will immediately show each part, even an empty one.",
  "tasks": [
   {
    "q": "Count how many words are in a string. The words are separated by one or more spaces, and there may also be spaces at the beginning and end of the string.\n\nInput:\nOne line — from 1 to 50 words made of letters, the line is up to 300 characters long.\n\nOutput:\nOne integer — the number of words.",
    "method": "split() without arguments cuts the string on spaces and discards extra spaces, so there are never any empty parts. len() returns the number of parts, i.e. the number of words."
   },
   {
    "q": "Print the first and the last word of a string.\n\nInput:\nOne line — from 1 to 30 words separated by spaces.\n\nOutput:\nTwo lines: the first is the first word, the second is the last word. If there is only one word, it is printed twice.",
    "method": "After split(), the first word is at index [0], and the last one is at index [-1]. If there is only one word, both indexes point to it."
   },
   {
    "q": "Two integers are written on one line separated by a space. Print their sum.\n\nInput:\nOne line — two integers from -1000 to 1000 separated by a space.\n\nOutput:\nOne integer — the sum of the two numbers.",
    "method": "split() returns two parts, and the unpacking a, b = ... puts them into two variables. The parts are strings, so before adding you need to turn them into numbers with int(), otherwise «2» + «3» will be glued into «23»."
   },
   {
    "q": "A date is written in the format YYYY-MM-DD (for example, 2024-05-17). Print it in the format DD.MM.YYYY.\n\nInput:\nOne line — a date in the format YYYY-MM-DD (a 4-digit year, a 2-digit month and day).\n\nOutput:\nOne line — the same date in the format DD.MM.YYYY.",
    "method": "split(\"-\") divides the date into three parts: year, month and day. We unpack them into three variables and build a new string with an f-string in the required order. The parts remain strings, so the leading zeros (05) are preserved."
   },
   {
    "q": "A person typed a text, accidentally pressing the space bar several times. Remove the extra spaces: there should be exactly one space between words, and no spaces at the beginning and end of the line.\n\nInput:\nOne line — from 1 to 30 words separated by one or more spaces, up to 300 characters long.\n\nOutput:\nOne line — the same words in the same order separated by single spaces.",
    "method": "split() without arguments throws away all extra spaces and returns only the words. join glues them back together with exactly one space. This is the standard trick for normalizing spaces."
   },
   {
    "q": "A table row is written in a format where the values are separated by a semicolon «;». Print the same values separated by a comma and a space «, ».\n\nInput:\nOne line — from 1 to 10 values separated by the «;» character. The values themselves don't contain «;».\n\nOutput:\nOne line — the same values in the same order, separated by «, ».",
    "method": "The split + join combination replaces one separator with another: split(\";\") cuts the string at the semicolons, and \", \".join(...) glues the parts together with a comma and a space."
   },
   {
    "q": "You are given a path to a file whose parts are separated by the «/» character. Print the folder path and the file name separately.\n\nInput:\nOne line — a path that contains at least one «/» character, with the file name (without «/») as the last part.\n\nOutput:\nTwo lines: the first is everything before the last «/», the second is the file name (everything after the last «/»).",
    "method": "We need to cut the string only at the last «/», so we use rsplit(\"/\", 1): it makes one cut, counting from the right. You get exactly two parts — convenient to unpack into two variables. An ordinary split(\"/\", 1) would cut at the first «/»."
   },
   {
    "q": "Integers are written on one line separated by spaces. Print their sum.\n\nInput:\nOne line — from 1 to 50 integers from -1000 to 1000, separated by spaces.\n\nOutput:\nOne integer — the sum of all the numbers.",
    "method": "The number of numbers isn't known in advance, so unpacking won't work. We use the \"counter\" pattern: total = 0 before the loop, and in the for loop we go through the parts after split() and add each one, converting it to a number with int()."
   },
   {
    "q": "Given a last name, first name and patronymic, print the last name with initials: «Фамилия И. О.» (Lastname F. P.).\n\nInput:\nOne line — the last name, first name and patronymic separated by spaces (each word starts with a capital letter).\n\nOutput:\nOne line in the format: last name, a space, the first letter of the first name and a dot, a space, the first letter of the patronymic and a dot.\n\nExample: «Иванов Пётр Ильич» → «Иванов П. И.».",
    "method": "split() gives exactly three parts; we unpack them into three variables. Each part is a string, so the first letter is taken with index [0]. It's convenient to build the result with an f-string."
   },
   {
    "q": "Print the words of a string in reverse order: the last word first, the first word last. Separate the words in the answer with a single space.\n\nInput:\nOne line — from 1 to 30 words separated by spaces.\n\nOutput:\nOne line — the same words in reverse order separated by single spaces, without spaces at the beginning and end.\n\nExamples: «раз два три» → «три два раз»; «я люблю учить Python» → «Python учить люблю я»; «один» → «один».",
    "method": "We use the \"string building\" pattern, but attach each word not to the end but to the beginning of the result — that's how the word order gets reversed. After each word we add a space, so an extra space remains at the end: strip() removes it."
   }
  ],
  "quiz": [
   {
    "q": "What will print(\"a b  c\".split()) output?",
    "o": [
     "['a', 'b', '', 'c']",
     "['a', 'b', 'c']",
     "['a b  c']",
     "['a', 'b', ' ', 'c']"
    ],
    "e": "split() without arguments treats several spaces in a row as one separator; there are never empty parts."
   },
   {
    "q": "What will print(\"a,,b\".split(\",\")) output?",
    "o": [
     "['a', 'b']",
     "['a', ',', 'b']",
     "['a', '', 'b']",
     "['a,,b']"
    ],
    "e": "With an explicit separator, two separators in a row produce an empty string between them."
   },
   {
    "q": "What will print(len(\"кот ест рыбу\".split())) output?",
    "o": [
     "3",
     "12",
     "10",
     "1"
    ],
    "e": "split() returned three words; len() counts the number of parts."
   },
   {
    "q": "What will print(\"2024-05-17\".split(\"-\")[-1]) output?",
    "o": [
     "2024",
     "-",
     "05",
     "17"
    ],
    "e": "Index [-1] is the last part, i.e. \"17\"."
   },
   {
    "q": "What is the correct way to join the words in words with a space?",
    "o": [
     "words.join(\" \")",
     "join(words, \" \")",
     "\" \".join(words)",
     "words + \" \""
    ],
    "e": "join is called on the separator string, and the parts to be joined are passed in the parentheses."
   },
   {
    "q": "What will print(\"a.b.c\".rsplit(\".\", 1)) output?",
    "o": [
     "['a', 'b.c']",
     "['a.b', 'c']",
     "['a', 'b', 'c']",
     "['a.b.c']"
    ],
    "e": "rsplit with maxsplit=1 makes one cut, counting from the right: the last part is separated."
   },
   {
    "q": "What happens when a, b = \"1 2 3\".split() is executed?",
    "o": [
     "a = \"1\", b = \"2 3\"",
     "a = \"1\", b = \"3\"",
     "A ValueError error: there are three parts but only two variables",
     "a = \"1 2\", b = \"3\""
    ],
    "e": "When unpacking, the number of variables must match the number of parts."
   },
   {
    "q": "What will this code output: a, b = \"4 5\".split() and then print(a + b)?",
    "o": [
     "45",
     "9",
     "4 5",
     "An error"
    ],
    "e": "The parts after split() are strings, and \"+\" glues them together. To add them you need int()."
   },
   {
    "q": "What will print(\"-\".join(\"abc\")) output?",
    "o": [
     "abc-",
     "-a-b-c-",
     "a-b-c",
     "An error: join expects a list"
    ],
    "e": "If you pass a string to join, its characters are joined; the separator is placed only between the parts."
   },
   {
    "q": "What will print(\"+\".join([\"1\", 2])) output?",
    "o": [
     "1+2",
     "3",
     "12",
     "A TypeError error: only strings can be passed to join"
    ],
    "e": "All parts for join must be strings; the number 2 must first be turned into a string with str()."
   }
  ]
 },
 "pyj-5-9": {
  "body": "## Why check strings\nA program often receives text from a person and has to figure out what exactly it was sent. Did they enter a number or a word? Does the login consist only of letters and digits, or does it contain spaces and punctuation? Was the password typed in capital letters because Caps Lock is on? **Checking methods** of strings help answer such questions.\n\nThey all start with `is` and return not a new string but a Boolean value: `True` (\"yes\") or `False` (\"no\"). You've already met Boolean values when studying `bool()` and the `in` operator.\n\n```python\nprint(\"12345\".isdigit())     # True — all characters are digits\nprint(\"12a45\".isdigit())     # False — there's a letter\nprint(\"Привет\".isalpha())    # True — all characters are letters\n```\n\nIn this lesson we'll cover seven methods:\n\n- `isalpha()` — only letters;\n- `isdigit()` — only digits;\n- `isdecimal()` — only decimal digits (the strictest number check);\n- `isalnum()` — only letters and digits;\n- `isspace()` — only whitespace characters;\n- `isupper()` — all letters are uppercase;\n- `islower()` — all letters are lowercase.\n\n### General rules\nThe checking methods share a few general rules. Memorize them right away — that way you'll avoid most mistakes.\n\n- The methods are called with a dot, like all string methods: `s.isalpha()`. The parentheses are required: without them you get the method itself, not an answer.\n- The method checks **every** character of the string. The answer is `True` only if **all** characters satisfy the condition. A single \"wrong\" character is enough for the answer to be `False`.\n- For an **empty string** `\"\"` all these methods return `False`.\n- The methods don't change the string; they only answer a question.\n\n```python\nprint(\"abc\".isalpha())       # True\nprint(\"ab c\".isalpha())      # False — a space is not a letter\nprint(\"\".isalpha())          # False — empty string\n```\n\nThe result of a check can be stored in a variable, printed, or inserted into an f-string:\n\n```python\nword = \"Python\"\nok = word.isalpha()\nprint(ok)                          # True\nprint(f\"Только буквы: {ok}\")       # Только буквы: True\nprint(type(ok))                    # <class 'bool'>\n```\n\n## The isalpha() method\n`isalpha()` (alpha — from \"alphabet\") returns `True` if the string is non-empty and consists only of **letters**. Characters of any alphabet count as letters: Latin, Cyrillic (including `ё`), Greek letters and so on. A space, digits, a hyphen, a dot, a comma and an underscore are not letters.\n\n```python\nprint(\"Python\".isalpha())       # True\nprint(\"Привет\".isalpha())       # True\nprint(\"Ёжик\".isalpha())         # True\nprint(\"Hello world\".isalpha())  # False — a space\nprint(\"Анна-Мария\".isalpha())   # False — a hyphen\nprint(\"R2D2\".isalpha())         # False — digits\nprint(\"кот.\".isalpha())         # False — a dot\n```\n\nCase doesn't matter: both uppercase and lowercase letters are letters.\n\n### A common pitfall: a phrase of several words\nAn `isalpha()` check on a whole phrase almost always gives `False`, because the space between words is not a letter. If you need to check each word, split the phrase with the `split()` method and check the words one by one:\n\n```python\nphrase = \"кот R2D2 собака\"\nfor word in phrase.split():\n    print(word, word.isalpha())\n# кот True\n# R2D2 False\n# собака True\n```\n\n## The isdigit() method\n`isdigit()` returns `True` if the string is non-empty and all its characters are **digits**.\n\n```python\nprint(\"2024\".isdigit())     # True\nprint(\"007\".isdigit())      # True — leading zeros are fine\nprint(\"12 5\".isdigit())     # False — a space\nprint(\"-5\".isdigit())       # False — a minus is not a digit\nprint(\"3.14\".isdigit())     # False — a dot is not a digit\nprint(\"\".isdigit())         # False\n```\n\nNote the last examples: `\"-5\"` and `\"3.14\"` are perfectly good numbers for `int()` and `float()`, but `isdigit()` says `False`, because it checks **characters**, and the minus sign and the dot are not digits. The method answers the question \"does the string consist only of digits\", not \"can it be turned into a number\".\n\n### Digits aren't only 0–9\nBesides the familiar digits, `isdigit()` also considers some special characters to be digits: for example, the superscripts `²` and `³` (as in \"m²\") and circled digits `①`. They look like digits, but you can't make a number out of them:\n\n```python\nprint(\"²\".isdigit())        # True\nprint(int(\"²\"))\n# ValueError: invalid literal for int() with base 10: '²'\n```\n\nSuch characters are rare in ordinary tasks, but there's a stricter method for them — `isdecimal()`.\n\n## The isdecimal() method\n`isdecimal()` returns `True` only if all characters are **decimal digits**, i.e. the ones used to write numbers in the decimal system. This is the strictest check: a string for which `isdecimal()` returned `True` is guaranteed to be convertible to a number by `int()`.\n\n```python\nprint(\"12345\".isdecimal())  # True\nprint(\"²\".isdecimal())      # False — a superscript is not a decimal digit\nprint(\"-7\".isdecimal())     # False — a minus\nprint(\"1.5\".isdecimal())    # False — a dot\nprint(\"\".isdecimal())       # False\n```\n\n### isdigit() or isdecimal()?\nFor ordinary digits 0–9 both methods give the same answer. They differ only on rare characters:\n\n```python\nfor s in \"7²①\":\n    print(s, s.isdecimal(), s.isdigit())\n# 7 True True\n# ² False True\n# ① False True\n```\n\nEvery decimal digit is a digit for `isdigit()`, but not the other way round: `isdigit()` is a broader check, `isdecimal()` is a stricter one.\n\n> Before converting a string to an integer with int(), it's safer to check it with the isdecimal() method.\n\nPython has an even broader method, `isnumeric()`: it accepts even fractions like `½`. We won't need it in this course.\n\n## The isalnum() method\n`isalnum()` (alpha + numeric, \"letters and digits\") returns `True` if the string is non-empty and every character is a letter **or** a digit. This is handy for logins, product codes, document numbers: they usually allow only letters and digits.\n\n```python\nprint(\"user2024\".isalnum())    # True\nprint(\"Код123\".isalnum())      # True\nprint(\"abc\".isalnum())         # True — letters alone are fine too\nprint(\"123\".isalnum())         # True — digits alone are fine too\nprint(\"user_2024\".isalnum())   # False — an underscore\nprint(\"a b\".isalnum())         # False — a space\nprint(\"mail@ya.ru\".isalnum())  # False — @ and a dot\nprint(\"\".isalnum())            # False\n```\n\nDon't get confused: `isalnum()` doesn't require the string to contain **both** letters **and** digits. A string of only letters or only digits also gives `True`.\n\n## The isspace() method\n`isspace()` returns `True` if the string is non-empty and consists only of **whitespace characters**: spaces, tabs `\\t`, newlines `\\n`.\n\n```python\nprint(\"   \".isspace())       # True — three spaces\nprint(\" \\t\\n\".isspace())     # True — a space, a tab, a newline\nprint(\" a \".isspace())       # False — there's a letter\nprint(\"\".isspace())          # False — empty string, no spaces\n```\n\nWhy do you need this? A person may press the space bar several times and then Enter — the string seems non-empty, but there's nothing useful in it. `isspace()` helps recognize such strings. You can get a similar result with `strip()`: a string of only spaces will have length 0 after `strip()`.\n\n```python\ns = \"    \"\nprint(s.isspace())           # True\nprint(len(s.strip()))        # 0\n```\n\nInside a loop, `isspace()` helps check an individual character:\n\n```python\nprint(\" \".isspace())         # True\nprint(\"x\".isspace())         # False\n```\n\n## The isupper() method\n`isupper()` returns `True` if the string contains **at least one letter** and **all letters** in it are uppercase. Characters without case (digits, spaces, punctuation) don't affect the result.\n\n```python\nprint(\"ПРИВЕТ\".isupper())         # True\nprint(\"HELLO, WORLD!\".isupper())  # True — spaces and punctuation don't matter\nprint(\"ABC123\".isupper())         # True — digits don't matter\nprint(\"Привет\".isupper())         # False — there are lowercase letters\nprint(\"123\".isupper())            # False — not a single letter\nprint(\"\".isupper())               # False\n```\n\nNote `\"123\"`: the string has no lowercase letters, but no uppercase ones either, and the method requires at least one letter. So the answer is `False`.\n\n### Caps Lock\nA typical use is noticing that a person is typing with Caps Lock on:\n\n```python\npassword = \"QWERTY\"\nprint(password.isupper())         # True — Caps Lock may be on\n```\n\n## The islower() method\n`islower()` is the mirror method: `True` if there's at least one letter and **all letters are lowercase**.\n\n```python\nprint(\"привет\".islower())         # True\nprint(\"hello world 2024\".islower())  # True\nprint(\"Привет\".islower())         # False — the first letter is uppercase\nprint(\"123\".islower())            # False — no letters\nprint(\"\".islower())               # False\n```\n\n### isupper/islower and the case methods\nThe checking methods combine nicely with the case methods from previous lessons. After `upper()`, on a string with at least one letter, `isupper()` always gives `True`, and after `lower()`, `islower()` gives `True`:\n\n```python\ns = \"Мама Мыла Раму\"\nprint(s.isupper())                # False\nprint(s.upper().isupper())        # True\nprint(s.lower().islower())        # True\nprint(s.istitle())                # True — bonus: \"every word starts with a capital\"\n```\n\nWe mentioned the `istitle()` method for completeness: it checks that the string looks like it does after `title()`.\n\n**Both** answers can be false for a string: `\"Привет\"` has both uppercase and lowercase letters, so both `isupper()` and `islower()` return `False`. Both answers are also false for strings without letters, like `\"123\"`.\n\n## Checks inside a loop\nThe checking methods work with a string of any length, including a single character. That's why it's convenient to apply them in a `for` loop to each character. For now, before we study `if`, two familiar tricks from the lesson on iterating over a string will help us.\n\n### Counting characters\n`int()` turns `True` into 1 and `False` into 0. So you can add `int(ch.isdigit())` to a counter: it will grow only on digits.\n\n```python\ntext = \"Комната 404, этаж 3\"\ndigits = 0\nletters = 0\nspaces = 0\nfor ch in text:\n    digits += int(ch.isdigit())\n    letters += int(ch.isalpha())\n    spaces += int(ch.isspace())\nprint(digits)      # 4\nprint(letters)     # 11\nprint(spaces)      # 3\n```\n\nUppercase and lowercase letters are counted the same way:\n\n```python\ntext = \"Hello World\"\nupper = 0\nfor ch in text:\n    upper += int(ch.isupper())\nprint(upper)       # 2\n```\n\nNote: for a single letter character, `ch.isupper()` is `True` only if that letter is uppercase. Spaces and punctuation give `False`.\n\n### Filtering characters\nA string multiplied by 1 stays the same, and multiplied by 0 becomes empty. So `ch * int(ch.isdigit())` gives the character itself if it's a digit, and an empty string otherwise:\n\n```python\nphone = \"+7 (912) 345-67-89\"\nonly_digits = \"\"\nfor ch in phone:\n    only_digits += ch * int(ch.isdigit())\nprint(only_digits)            # 79123456789\n```\n\nIn the same way you can keep only the letters:\n\n```python\ntext = \"Пр1ив2ет!\"\nclean = \"\"\nfor ch in text:\n    clean += ch * int(ch.isalpha())\nprint(clean)                  # Привет\n```\n\n### Checking each word\nTogether with `split()` you can check all the words of a phrase:\n\n```python\nline = \"купить 3 яблока и 12 груш\"\nnumbers = 0\nfor word in line.split():\n    numbers += int(word.isdecimal())\nprint(numbers)                # 2 — two number words\n```\n\n(«купить 3 яблока и 12 груш» means \"buy 3 apples and 12 pears\".)\n\n> After learning if (block 7) you'll write such checks in a shorter and clearer way, but the is...() methods themselves will stay the same.\n\n## Common mistakes\n- **Forgetting the parentheses.** `s.isdigit` without parentheses is the method itself, not an answer. You need `s.isdigit()`.\n- **Checking a whole phrase with `isalpha()`.** A space is not a letter, so the answer will be `False`. Split the phrase with `split()`.\n- **Expecting `isdigit()` to recognize negative and decimal numbers.** `\"-5\"` and `\"2.5\"` give `False`: the minus and the dot are not digits.\n- **Forgetting about the empty string.** All the methods in this lesson return `False` for `\"\"`.\n- **Thinking `isupper()` means \"no lowercase letters\".** At least one letter is also required: `\"123\".isupper()` is `False`.\n- **Confusing `isalnum()` with \"has both letters and digits\".** In fact, it's enough for every character to be a letter or a digit.\n- **Writing `isdigit(s)`.** It's a method, not a function: the correct form is `s.isdigit()`.\n\n## Practical tips\n- To check \"can I call `int()`\" for a non-negative integer — `s.isdecimal()`.\n- A login of only letters and digits — `login.isalnum()`.\n- A string of only spaces — `s.isspace()`; the empty string doesn't count.\n- Caps Lock — `s.isupper()`.\n- How many digits/letters are in a string — a counter with `int(ch.isdigit())` / `int(ch.isalpha())` in a loop.\n- Keep only the digits — `result += ch * int(ch.isdigit())`.\n- If the result seems strange, check the individual characters: `print(ch, ch.isalpha())` in a loop will immediately show which character \"spoils\" the answer.",
  "tasks": [
   {
    "q": "Check whether a string consists only of digits.\n\nInput:\nOne non-empty line without spaces, up to 50 characters (digits, letters, symbols).\n\nOutput:\nPrint True if all characters of the string are digits, otherwise False.",
    "method": "The isdigit() method returns True only if every character of the string is a digit. print() outputs a Boolean value as True or False. A minus and a dot don't count as digits."
   },
   {
    "q": "Check whether a word consists only of letters (Russian or Latin).\n\nInput:\nOne non-empty line without spaces, up to 50 characters.\n\nOutput:\nPrint True if all characters are letters, otherwise False.",
    "method": "isalpha() answers True if every character is a letter of any alphabet. Digits, a hyphen, a dot and an underscore are not letters."
   },
   {
    "q": "A login may contain only letters and digits. Check whether the entered login is valid.\n\nInput:\nOne non-empty line up to 30 characters (it may contain letters, digits and symbols, but not spaces).\n\nOutput:\nPrint True if the login contains only letters and digits, otherwise False.",
    "method": "isalnum() returns True if every character is a letter or a digit. Logins of only letters or only digits are valid too. An underscore, a dot or @ give False."
   },
   {
    "q": "Determine the case of a text. Print whether all of its letters are uppercase, and whether all of its letters are lowercase.\n\nInput:\nOne line up to 100 characters containing at least one letter.\n\nOutput:\nTwo lines: the first is True or False (whether all letters are uppercase), the second is True or False (whether all letters are lowercase).",
    "method": "isupper() checks that all letters are uppercase, islower() that all are lowercase. Digits, spaces and punctuation don't affect the answer. If the text has both uppercase and lowercase letters, both methods return False."
   },
   {
    "q": "Count how many digits are in a string.\n\nInput:\nOne line up to 200 characters (letters, digits, spaces, symbols).\n\nOutput:\nOne integer — the number of digits in the string.",
    "method": "Iterate over the characters with a for loop. For each character, ch.isdigit() gives True or False, and int() turns that into 1 or 0. The counter grows only on digits."
   },
   {
    "q": "Count the letters, digits and spaces in a string separately.\n\nInput:\nOne line up to 200 characters.\n\nOutput:\nThree lines: the number of letters, the number of digits, the number of spaces.",
    "method": "Create three counters before the loop. Inside the loop, check each character with three methods: isalpha(), isdigit() and isspace(). Punctuation marks don't go into any of the counters."
   },
   {
    "q": "Keep only the digits from a string containing a phone number.\n\nInput:\nOne line — a phone number written with spaces, parentheses, hyphens and the «+» sign; it contains at least one digit.\n\nOutput:\nOne line — only the digits of the number in the same order.",
    "method": "The \"string building\" pattern with a filter: ch * int(ch.isdigit()) equals the character itself if it's a digit, and the empty string if not. That way only digits get attached to the result."
   },
   {
    "q": "Count how many uppercase and how many lowercase letters are in a text.\n\nInput:\nOne line up to 200 characters.\n\nOutput:\nTwo lines: the number of uppercase letters, then the number of lowercase letters.",
    "method": "For a single character, isupper() is True only if it's an uppercase letter, and islower() only if it's a lowercase one. Digits, spaces and punctuation give False in both cases and aren't counted."
   },
   {
    "q": "For each word of a string, print whether it is a notation of a non-negative integer.\n\nInput:\nOne line — from 1 to 20 words separated by spaces.\n\nOutput:\nFor each word, a separate line: the word itself, a space, and True if the word consists only of decimal digits, otherwise False.",
    "method": "split() splits the string into words, and the for loop iterates over them. For each word, isdecimal() checks that it contains only decimal digits — such a word can safely be turned into a number with int(). print() with two values puts a space between them."
   },
   {
    "q": "Calculate the sum of all the digits that occur in a string.\n\nInput:\nOne line up to 200 characters (letters, digits, spaces, symbols).\n\nOutput:\nOne integer — the sum of all the digits of the string (0 if there are no digits).",
    "method": "First, with the first loop, keep only the digits in the string (the filter ch * int(ch.isdigit())). Then, with a second loop, go through these digits and add each one to the sum, converting it to a number with int(). If there are no digits, the second loop won't run even once, and the sum will remain 0."
   }
  ],
  "quiz": [
   {
    "q": "What will print(\"12345\".isdigit()) output?",
    "o": [
     "True",
     "False",
     "12345",
     "An error"
    ],
    "e": "All characters of the string are digits, so True."
   },
   {
    "q": "What will print(\"Hello world\".isalpha()) output?",
    "o": [
     "True",
     "False",
     "None",
     "An error"
    ],
    "e": "A space is not a letter, so the result is False."
   },
   {
    "q": "What will \"\".isdigit() return?",
    "o": [
     "True",
     "A ValueError error",
     "False",
     "0"
    ],
    "e": "For an empty string, all checking methods return False."
   },
   {
    "q": "What will print(\"-5\".isdigit()) output?",
    "o": [
     "True",
     "False",
     "-5",
     "An error"
    ],
    "e": "A minus is not a digit. isdigit() checks characters, not whether a number can be obtained from the string."
   },
   {
    "q": "Which method is the most reliable to call to make sure that int(s) will work for a non-negative integer?",
    "o": [
     "isdigit()",
     "isalnum()",
     "isalpha()",
     "isdecimal()"
    ],
    "e": "isdigit() lets through characters like \"²\", on which int() fails. isdecimal() allows only decimal digits."
   },
   {
    "q": "What will print(\"user_2024\".isalnum()) output?",
    "o": [
     "False",
     "True",
     "user2024",
     "An error"
    ],
    "e": "An underscore is neither a letter nor a digit, so False."
   },
   {
    "q": "What will print(\"ABC123\".isupper()) output?",
    "o": [
     "False",
     "An error",
     "True",
     "None"
    ],
    "e": "All letters are uppercase, and digits don't affect the result."
   },
   {
    "q": "What will print(\"123\".islower()) output?",
    "o": [
     "True",
     "False",
     "An error",
     "None"
    ],
    "e": "islower() requires at least one letter, and \"123\" has no letters."
   },
   {
    "q": "What will print(\" \\t \".isspace()) output?",
    "o": [
     "False",
     "An error",
     "\\t",
     "True"
    ],
    "e": "A space and a tab are whitespace characters, and there are no other characters in the string."
   },
   {
    "q": "What will this code output: n = 0, then for ch in \"a1b22\": n += int(ch.isdigit()), then print(n)?",
    "o": [
     "2",
     "3",
     "5",
     "1"
    ],
    "e": "There are three digits in the string: 1, 2, 2. int(True) = 1, int(False) = 0, so the counter grows to 3."
   }
  ]
 }
});
