addTranslations("en", {
 "pyj-15-2": {
  "body": "In the previous lesson you learned what a file is, how to open it with the `open()` function, which modes exist (`\"r\"`, `\"w\"`, `\"a\"`, `\"x\"`, `\"b\"`, `\"+\"`) and why a file must be closed with the `close()` method. Opening a file is only half the job. Now let's learn the main thing: **getting the contents out of a file**. For this, a file object has three reading methods:\n\n- `read()` — read the whole file (or a given number of characters) as one string;\n- `readline()` — read the next single line of the file;\n- `readlines()` — read all lines of the file and get them as a list.\n\nAll three work only with a file opened for reading — in mode `\"r\"` (which is also the default mode) or in a mode with a plus, for example `\"r+\"`.\n\n## Preparation: creating a file for experiments\nTo read something, the file must exist. On your computer, files are usually already in a folder, but in our trainer Python runs right in the browser, and **there are no files in advance**. So in every example and every task of this lesson, the program first creates the file itself and then reads it.\n\nTo create a file we need the `write()` method. We'll look at it in detail in the next lesson; for now the simplest form is enough:\n\n```python\nf = open(\"poem.txt\", \"w\")      # mode \"w\": create the file (or clear the old one)\nf.write(\"Мороз и солнце;\\n\")   # write a line to the file\nf.write(\"день чудесный!\\n\")\nf.write(\"Ещё ты дремлешь,\\n\")\nf.write(\"друг прелестный\")\nf.close()                      # be sure to close it — the data will be saved\n```\n\nNote: `write()` **does not add a line break** by itself. For the next write to start on a new line, you must explicitly add `\\n` to the end of the line. The last line of the file has no `\\n` — this often happens in real files too, and a bit later we'll see what it leads to.\n\n> In ordinary Python on a computer, for non-Latin letters it's better to write open(\"poem.txt\", \"w\", encoding=\"utf-8\"). We'll talk about encodings in detail in lesson 15-4, and in the trainer utf-8 is used anyway.\n\nThe file `poem.txt` now contains this text (the `\\n` characters are invisible line breaks):\n\n```text\nМороз и солнце;\\nдень чудесный!\\nЕщё ты дремлешь,\\nдруг прелестный\n```\n\n## Reading files with `read()`\n### The whole file as one string\nThe `read()` method without arguments reads **the entire contents of the file** and returns it as one string of type `str` — together with all the line breaks inside.\n\n```python\nf = open(\"poem.txt\", \"r\")\ntext = f.read()\nf.close()\n\nprint(text)\n# Мороз и солнце;\n# день чудесный!\n# Ещё ты дремлешь,\n# друг прелестный\nprint(type(text))   # <class 'str'>\nprint(len(text))    # 63\n```\n\nWhen `print()` prints a string, each `\\n` character turns into a move to a new line, so the text looks exactly as it is stored in the file. But for the program it's one long string: you can apply everything you know about strings to it — `len()`, slices, `in`, `count()`, `split()`, `upper()`, `replace()` and so on.\n\n```python\nf = open(\"poem.txt\")          # mode \"r\" can be omitted — it's the default\ntext = f.read()\nf.close()\n\nprint(text.count(\"\\n\"))       # 3 — that many line breaks\nprint(\"солнце\" in text)       # True\nprint(len(text.split()))      # 10 — that many words\nprint(text.upper()[:14])      # МОРОЗ И СОЛНЦЕ\n```\n\n### Splitting the text into lines\nA very common task is to get a list of lines from the text. The familiar `split(\"\\n\")` method works for this: it cuts the text at line breaks.\n\n```python\nf = open(\"poem.txt\")\ntext = f.read()\nf.close()\n\nlines = text.split(\"\\n\")\nprint(lines)\n# ['Мороз и солнце;', 'день чудесный!', 'Ещё ты дремлешь,', 'друг прелестный']\nprint(len(lines))   # 4\n```\n\nThere's a catch. If the file **ends** with a line break (and that happens very often), then after the last `\\n` there is an empty \"tail\", and `split(\"\\n\")` returns an empty string at the end:\n\n```python\nf = open(\"nums.txt\", \"w\")\nf.write(\"10\\n20\\n30\\n\")\nf.close()\n\nf = open(\"nums.txt\")\ntext = f.read()\nf.close()\n\nprint(text.split(\"\\n\"))           # ['10', '20', '30', '']\nprint(text.strip().split(\"\\n\"))   # ['10', '20', '30']\n```\n\nSo it's convenient to call `strip()` before splitting — it removes extra spaces and line breaks at the edges of the text. And if you need not lines but just separate words or numbers, use `split()` without arguments: it cuts at any whitespace characters, including `\\n`, and produces no empty elements.\n\n```python\nf = open(\"nums.txt\")\ntotal = 0\nfor part in f.read().split():\n    total += int(part)\nf.close()\nprint(total)   # 60\n```\n\n### The cursor: where Python is reading now\nEvery open file has a **current position** — an invisible cursor, like in a text editor. Right after opening, it is at the beginning of the file. Each read moves the cursor forward by the number of characters read. After `read()` the cursor is at the very end, and **a second `read()` returns an empty string** — there's nothing more to read.\n\n```python\nf = open(\"poem.txt\")\nfirst = f.read()\nsecond = f.read()\nf.close()\n\nprint(len(first))    # 63\nprint(repr(second))  # ''\n```\n\nThe `repr()` function here shows the string together with its quotes so that the empty string is visible (an ordinary `print(\"\")` would just print an empty line). If you need to read the file again, the easiest way is to close it and open it again — the cursor will be at the beginning again. Even better is to read it once and save the result in a variable.\n\n### Reading in pieces: `read(n)`\nYou can pass a number `n` to the `read()` method — then it reads **at most `n` characters** from the current position and moves the cursor past them. The next call continues from where the previous one stopped.\n\n```python\nf = open(\"poem.txt\")\nprint(f.read(5))     # Мороз\nprint(f.read(9))     #  и солнце   (starts with a space)\nprint(repr(f.read(2)))  # ';\\n'\nf.close()\n```\n\nIf fewer characters are left than requested, `read(n)` returns as many as there are, and at the very end — an empty string `\"\"`. This lets you read a large file in portions in a loop:\n\n```python\nf = open(\"poem.txt\")\nparts = 0\nwhile True:\n    chunk = f.read(20)\n    if chunk == \"\":       # empty string — the file has ended\n        break\n    parts += 1\nf.close()\nprint(parts)   # 4  (20 + 20 + 20 + 3 characters)\n```\n\nYou don't need this for practice files, but in real life files can be gigabytes in size, and you can't read them into memory all at once — then they are read in chunks.\n\n### Common mistakes with `read()`\n- **Reading from a file opened for writing.** `open(\"a.txt\", \"w\")` followed by `f.read()` causes the error `io.UnsupportedOperation: not readable`. Reading requires mode `\"r\"`.\n- **A repeated `read()`** returns `\"\"` because the cursor is already at the end. Save the text in a variable.\n- **A forgotten `strip()`** before `split(\"\\n\")` gives an empty string at the end of the list, and then `int(\"\")` fails with `ValueError`.\n- **Numbers from a file are strings.** `f.read()` always returns `str`; `\"10\" + \"20\"` is `\"1020\"`, not `30`. Don't forget `int()` and `float()`.\n\n## Reading lines with `readline()`\n### One line per call\nThe `readline()` method reads a file **one line at a time**: from the current cursor position up to and including the nearest `\\n`. Each subsequent call returns the next line.\n\n```python\nf = open(\"poem.txt\")\nline1 = f.readline()\nline2 = f.readline()\nf.close()\n\nprint(repr(line1))   # 'Мороз и солнце;\\n'\nprint(repr(line2))   # 'день чудесный!\\n'\n```\n\nThe main thing to remember: **the line is returned together with the `\\n` character at the end** (except possibly the last line of the file, if there is no line break after it).\n\n### Why empty lines appear when printing\nIf you print a line from `readline()` as is, you get an extra empty line: one line break is in the string itself, and `print()` adds a second one.\n\n```python\nf = open(\"poem.txt\")\nprint(f.readline())\nprint(f.readline())\nf.close()\n# Мороз и солнце;\n#\n# день чудесный!\n#\n```\n\nThere are two ways to fix this:\n\n```python\nf = open(\"poem.txt\")\nprint(f.readline().rstrip(\"\\n\"))   # remove only the line break on the right\nprint(f.readline().strip())        # remove all spaces and \\n at the edges\nf.close()\n# Мороз и солнце;\n# день чудесный!\n```\n\n`rstrip(\"\\n\")` is more careful: it won't touch spaces if they matter. `strip()` is more convenient when the line will later be converted to a number or compared with something. Another option is `print(line, end=\"\")`, but then you can't use the line in calculations without the extra `\\n`.\n\n### End of file: the empty string `\"\"`\nWhen the lines in the file run out, `readline()` returns **an empty string `\"\"`**. This is the \"nothing more\" signal. It's important not to confuse it with an empty line inside the file: an empty line in the middle of the file is read as `\"\\n\"` (it contains a line break), while the end of the file is read as `\"\"`.\n\n```python\nf = open(\"gaps.txt\", \"w\")\nf.write(\"один\\n\\nтри\\n\")\nf.close()\n\nf = open(\"gaps.txt\")\nprint(repr(f.readline()))   # 'один\\n'\nprint(repr(f.readline()))   # '\\n'    — an empty line INSIDE the file\nprint(repr(f.readline()))   # 'три\\n'\nprint(repr(f.readline()))   # ''      — end of file\nprint(repr(f.readline()))   # ''      — and the same after that\nf.close()\n```\n\nThat's why with `readline()` you usually write a `while` loop that stops when an empty string arrives:\n\n```python\nf = open(\"poem.txt\")\nnumber = 1\nwhile True:\n    line = f.readline()\n    if line == \"\":           # end of file\n        break\n    print(number, line.rstrip(\"\\n\"))\n    number += 1\nf.close()\n# 1 Мороз и солнце;\n# 2 день чудесный!\n# 3 Ещё ты дремлешь,\n# 4 друг прелестный\n```\n\nThe condition `if line == \"\":` can be written shorter — `if not line:`, since an empty string is falsy (you studied the truthiness of objects).\n\n### When `readline()` is especially useful\n`readline()` is good when **the first lines of a file are special**: a table header, the number of records, settings. You can read them one by one and the rest in another way.\n\n```python\nf = open(\"table.txt\", \"w\")\nf.write(\"имя;баллы\\n\")\nf.write(\"Аня;90\\n\")\nf.write(\"Борис;75\\n\")\nf.close()\n\nf = open(\"table.txt\")\nheader = f.readline().strip()   # the first line is the header\nrest = f.read()                 # read() continues from the CURRENT position\nf.close()\n\nprint(header.split(\";\"))   # ['имя', 'баллы']\nprint(rest.split())        # ['Аня;90', 'Борис;75']\n```\n\nAfter `readline()` the cursor is at the beginning of the second line, so `read()` returns everything except the header. All reading methods use the same cursor and continue one after another.\n\nOne more advantage: `readline()` keeps only one line in memory, so it's suitable for huge files.\n\n## Reading all lines with `readlines()`\n### A list of lines\nThe `readlines()` method reads the file to the end and returns **a list of lines**. Each element is one line of the file and, as with `readline()`, **with the `\\n` character at the end** (except the last line, if the file doesn't end with a line break).\n\n```python\nf = open(\"poem.txt\")\nlines = f.readlines()\nf.close()\n\nprint(lines)\n# ['Мороз и солнце;\\n', 'день чудесный!\\n', 'Ещё ты дремлешь,\\n', 'друг прелестный']\nprint(len(lines))   # 4 — the number of lines in the file\nprint(lines[0].strip())    # Мороз и солнце;\nprint(lines[-1])           # друг прелестный\n```\n\nYou can do with the result everything you can do with lists: get the length, access by index, take slices, iterate with a loop, sort.\n\n### Processing lines in a loop\nA typical pattern is to go through the list and clean each line of `\\n`:\n\n```python\nf = open(\"nums.txt\", \"w\")\nf.write(\"15\\n4\\n23\\n\")\nf.close()\n\nf = open(\"nums.txt\")\nlines = f.readlines()\nf.close()\n\nnumbers = []\nfor line in lines:\n    numbers.append(int(line.strip()))\n\nprint(numbers)   # [15, 4, 23]\ntotal = 0\nfor x in numbers:\n    total += x\nprint(total)     # 42\n```\n\nBy the way, `int()` itself tolerates spaces and `\\n` at the edges: `int(\"15\\n\")` returns `15`. But the habit of writing `strip()` is useful — with word strings you can't do without it: `\"Аня\\n\" == \"Аня\"` gives `False`.\n\n### Empty lines in a file\nIf the file has empty lines, they get into the list as `\"\\n\"`. They often need to be skipped:\n\n```python\nf = open(\"gaps.txt\")\nfor line in f.readlines():\n    line = line.strip()\n    if line == \"\":\n        continue          # skip the empty line\n    print(line)\nf.close()\n# один\n# три\n```\n\n### Iterating over a file with a `for` loop\nThere is one more, the shortest way to read a file line by line: **iterate over the file object itself** with a `for` loop. Each iteration gives the next line (also with `\\n`), as if you called `readline()`.\n\n```python\nf = open(\"poem.txt\")\nfor line in f:\n    print(line.rstrip(\"\\n\").upper())\nf.close()\n# МОРОЗ И СОЛНЦЕ;\n# ДЕНЬ ЧУДЕСНЫЙ!\n# ЕЩЁ ТЫ ДРЕМЛЕШЬ,\n# ДРУГ ПРЕЛЕСТНЫЙ\n```\n\nThe difference from `readlines()`: `for line in f` doesn't create a list of all lines at once, while `readlines()` does. If you need the lines several times, by index, or need to know how many there are — use `readlines()`. If you just need to go through the file once from top to bottom — `for line in f` is enough.\n\n## Which method to choose\n- `read()` — when you need the whole text: count characters or words, find a substring, replace something in the entire text.\n- `read(n)` — when you need to read exactly a few characters or read a huge file in portions.\n- `readline()` — when the first lines are special (a header, a count) or you need to read one line at a time up to a certain point.\n- `readlines()` — when you need a list of all lines: their count, access by index, the last line, sorting.\n- `for line in f` — when you just need to process each line in order.\n\nAll methods work with the same cursor. After any full read, the cursor is at the end of the file, and subsequent reads return `\"\"` or `[]`:\n\n```python\nf = open(\"poem.txt\")\nf.read()\nprint(f.readlines())   # []\nprint(repr(f.readline()))  # ''\nf.close()\n```\n\n## If the file doesn't exist: `FileNotFoundError`\nTrying to open a non-existent file for reading raises the `FileNotFoundError` exception. You already know how to catch exceptions with `try`/`except`:\n\n```python\nname = \"secret.txt\"\ntry:\n    f = open(name)\n    print(f.read())\n    f.close()\nexcept FileNotFoundError:\n    print(\"Файл не найден:\", name)\n# Файл не найден: secret.txt\n```\n\nAnd to make sure the file is closed even if an error occurs while reading, `finally` comes in handy:\n\n```python\nf = open(\"nums.txt\")\ntry:\n    total = 0\n    for line in f.readlines():\n        total += int(line)\n    print(total)\nfinally:\n    f.close()     # runs in any case\n```\n\nIn lesson 15-4 you'll learn the `with` construct, which closes the file automatically, and such examples will become shorter. For now — `open()`, reading, `close()`.\n\n## Summary\n- `f.read()` returns the entire contents of the file as one string; `f.read(n)` — at most `n` characters.\n- `f.readline()` returns the next single line **together with `\\n`**; at the end of the file — an empty string `\"\"`.\n- `f.readlines()` returns a list of all lines, each with `\\n` (except possibly the last one).\n- All methods move a shared cursor: reading again after the end gives `\"\"` or `[]`.\n- Files always give you strings: numbers need `int()`/`float()`, comparisons need `strip()`.\n- A file for reading is opened in mode `\"r\"`; a missing file gives `FileNotFoundError`.\n- After working with a file, close it with the `close()` method.",
  "tasks": [
   {
    "q": "The program receives a line of text, saves it to the file note.txt, then reads the file with the read() method and prints what it read and its length.\nOrder: open note.txt in mode «w», write the line with the write() method, close the file; then open it in mode «r», read it with read(), close it.\n\nInput:\nOne line — arbitrary text (from 1 to 100 characters).\n\nOutput:\nTwo lines: the text read from the file and the number of characters in it.\n\nExample: for the input «Файлы хранят данные долго» the output is «Файлы хранят данные долго» and 25.",
    "method": "First the file is created and filled: mode «w» creates note.txt, write() puts the line into it, close() saves the data. Then the file is opened again for reading, and read() returns all the contents as one string. We didn't write a line break, so the length of the text equals the length of the entered line.",
    "starter": "s = input()\nf = open(\"note.txt\", \"w\")\nf.write(s)\nf.close()\n\n# open note.txt for reading, read it with read() and close the file\n"
   },
   {
    "q": "The program receives n lines and writes them to the file lines.txt, each on a separate line (append «\\n» after each line). Then it reads the whole file with a single read() call and prints the text in upper case, and as the last line — the number of characters in the file.\n\nInput:\nThe first line contains an integer n (from 1 to 10). The next n lines contain one line of text each.\n\nOutput:\nFirst n lines — the contents of the file in upper case, then one line «Символов: X» (Characters: X), where X is the length of the whole text of the file including the line break characters.",
    "method": "Each line is written together with «\\n», so in the file they are one per line. read() returns the whole text, including all line breaks — they count toward the length. When printing, we remove the extra line break at the end with strip(\"\\n\") to avoid an empty line (len is computed before that, on the original text)."
   },
   {
    "q": "The program saves the string s to the file word.txt, then opens it for reading and first reads exactly k characters with the read(k) method, and then the rest of the file with read() without an argument.\n\nInput:\nThe first line contains the string s (from 2 to 50 characters). The second line contains an integer k (from 1 to the length of s minus 1).\n\nOutput:\nTwo lines: the first k characters of the file and the remaining part of the file.\n\nExample: for s = «Привет, файл» and k = 7 the output is «Привет,» and « файл».",
    "method": "read(k) reads k characters and moves the cursor. The next read() continues from the current position and takes everything that is left. Both reads are performed on the same open file; there's no need to close and reopen it between them."
   },
   {
    "q": "The program receives a table: the first line is a header, the rest are integers. Write all lines to the file report.txt (each with «\\n»). Then open the file, read the header with a single readline() call, and read the numbers also with readline() in a while loop until you get an empty string, and compute their sum.\n\nInput:\nThe first line contains an integer n (from 2 to 20) — the number of table lines. Then n lines: the first one is the header (text), the remaining n - 1 lines contain one integer each.\n\nOutput:\nTwo lines: the header and «Сумма: X» (Sum: X), where X is the sum of the numbers.",
    "method": "The first readline() returns the header together with «\\n», so we clean it with strip(). After that the cursor is on the second line, and the loop reads the remaining lines one by one. The end of the file is an empty string \"\", not \"\\n\". int() itself ignores the «\\n» at the end of the line."
   },
   {
    "q": "The program writes n lines to the file todo.txt, then reads the file line by line with the readline() method in a loop and prints each line with its number in the form «number: line». There must be no extra empty lines.\n\nInput:\nThe first line contains an integer n (from 1 to 10). The next n lines contain non-empty lines of text.\n\nOutput:\nn lines in the format «number: line», numbering starts at 1.",
    "method": "readline() returns the line together with «\\n». If you print it as is, print adds a second line break and empty lines appear, so we call rstrip(). The loop continues until readline() returns an empty string — the sign of the end of the file."
   },
   {
    "q": "The program writes n lines to the file data.txt, then reads it with the readlines() method and prints the number of lines in the file, the first line and the last line.\n\nInput:\nThe first line contains an integer n (from 1 to 20). The next n lines contain non-empty lines of text.\n\nOutput:\nThree lines: the number of lines in the file, the first line of the file, the last line of the file (without the line break character).",
    "method": "readlines() returns a list where each element is a line of the file with «\\n» at the end. The number of lines is the length of the list; the first and last lines are the elements with indices 0 and -1. strip() removes the line break before printing."
   },
   {
    "q": "The program receives integers on one line, writes them to the file numbers.txt one number per line, then reads the file with the readlines() method and finds the largest number, the smallest number and the arithmetic mean. Don't use the built-in functions max(), min() and sum() — find the values in a loop.\n\nInput:\nOne line — integers separated by spaces (from 1 to 50 numbers, each from -1000 to 1000).\n\nOutput:\nThree lines: «Максимум: X» (Maximum), «Минимум: Y» (Minimum), «Среднее: Z» (Average), where Z is rounded to 2 decimal places with the round() function.",
    "method": "Lines like \"15\\n\" come from the file, so we convert each one to a number with int(). Then it's the usual search for the maximum and minimum: start with the first element and compare it with the others, accumulating the sum along the way. The average is the sum divided by the count."
   },
   {
    "q": "The program writes n lines of text to the file text.txt and then computes the file statistics: the number of lines (with readlines()), the number of words (with read() and split()) and the longest word. If there are several longest words, print the first of them. Open the file again for each way of reading.\n\nInput:\nThe first line contains an integer n (from 1 to 10). The next n lines contain lines of text, each with at least one word; words are separated by spaces.\n\nOutput:\nThree lines: «Строк: A» (Lines), «Слов: B» (Words), «Самое длинное: C» (Longest).",
    "method": "After readlines() the cursor is at the end of the file, and read() would return an empty string, so we open the file again. split() without arguments cuts the text at any whitespace characters, including «\\n», and produces no empty elements. We look for the longest word with the strict comparison > so that with equal lengths the first one remains."
   },
   {
    "q": "The program creates the file data.txt and writes a line of text to it. Then the user enters the name of the file to read. If such a file exists, print its contents, and if it doesn't — print «Файл не найден» (File not found). Use try/except FileNotFoundError.\n\nInput:\nThe first line contains the text for the file data.txt. The second line contains the name of the file to read (for example, data.txt or the name of a non-existent file).\n\nOutput:\nOne line: the contents of the requested file or «Файл не найден».\n\nExample: if data.txt contains «Секретные данные» and the name data.txt is entered, the output is «Секретные данные».",
    "method": "Mode «r» does not create a file: if it doesn't exist, open() raises FileNotFoundError. The try block tries to open and read the file, and except catches exactly this error and prints the message. We created data.txt ourselves, so it can always be read, while other names don't exist in the trainer."
   },
   {
    "q": "The program saves the settings file settings.txt: each of its lines either has the form «key=value» or starts with the character «#» (it's a comment). Then the program reads the file (in any way), skips the comments, builds a dictionary of settings and answers queries.\n\nInput:\nThe first line contains an integer n (from 1 to 15) — the number of lines in the file. Then n lines of the file. The last line contains the keys to look up, separated by spaces.\n\nOutput:\nFor each key from the last line — one line: «key = value» if such a key exists in the settings, otherwise «key: нет» (key: no).",
    "method": "We clean each line from readlines() with strip(). Lines starting with «#» are skipped with continue. The rest are split at «=» into a key and a value and put into the dictionary. Queries are handled by checking key in settings."
   }
  ],
  "quiz": [
   {
    "q": "What does the read() method without arguments return?",
    "o": [
     "A list of the file's lines",
     "The entire contents of the file as one string",
     "Only the first line of the file",
     "The number of characters in the file"
    ],
    "e": "read() reads the file from the current position to the end and returns one string of type str."
   },
   {
    "q": "A file contains the text «abc\\ndef». What does the first call to f.readline() return?",
    "o": [
     "'abc'",
     "'abc\\n'",
     "'abc\\ndef'",
     "['abc\\n']"
    ],
    "e": "readline() returns the line together with the line break character at the end."
   },
   {
    "q": "What does readline() return when the lines in the file have run out?",
    "o": [
     "None",
     "'\\n'",
     "An empty string ''",
     "An EOFError"
    ],
    "e": "The sign of the end of the file is an empty string. An empty line inside the file is read as '\\n'."
   },
   {
    "q": "A file contains «10\\n20\\n30\\n». What does f.readlines() return?",
    "o": [
     "['10', '20', '30']",
     "[10, 20, 30]",
     "['10\\n', '20\\n', '30\\n']",
     "'10\\n20\\n30\\n'"
    ],
    "e": "readlines() returns a list of lines, and each of them keeps its line break character."
   },
   {
    "q": "What will the program print if the file a.txt contains «Привет»?\n\nf = open(\"a.txt\")\nx = f.read()\ny = f.read()\nf.close()\nprint(len(x), len(y))",
    "o": [
     "6 6",
     "6 0",
     "0 6",
     "An error"
    ],
    "e": "The first read() moved the cursor to the end of the file, so the second read() returned an empty string."
   },
   {
    "q": "The file contains «programming». What will the code print?\n\nf = open(\"w.txt\")\nprint(f.read(3))\nprint(f.read(4))\nf.close()",
    "o": [
     "pro and prog",
     "pro and gram",
     "pro and ramm",
     "programming twice"
    ],
    "e": "read(3) reads «pro», the cursor moves, and read(4) reads the next 4 characters — «gram»."
   },
   {
    "q": "Why do empty lines appear between lines printed from readline()?",
    "o": [
     "Because of an error in the file",
     "The line already contains \\n, and print() adds another one",
     "readline() always adds an empty line",
     "That's how mode «r» works"
    ],
    "e": "The line ends with a line break, and print() adds its own. strip() or rstrip(\"\\n\") helps."
   },
   {
    "q": "What happens with open(\"нет_такого.txt\") in reading mode if the file doesn't exist?",
    "o": [
     "An empty file is created",
     "None is returned",
     "A FileNotFoundError exception",
     "An empty string is returned"
    ],
    "e": "Mode «r» does not create files: if the file is missing, FileNotFoundError is raised."
   },
   {
    "q": "A file ends with a line break: «1\\n2\\n». What does text.split(\"\\n\") give, where text = f.read()?",
    "o": [
     "['1', '2']",
     "['1', '2', '']",
     "['1\\n', '2\\n']",
     "['1', '\\n', '2']"
    ],
    "e": "After the last \\n an empty tail remains. To avoid it, call strip() first."
   },
   {
    "q": "Which way is best for finding out the number of lines in a file and accessing the last line?",
    "o": [
     "read(1)",
     "readline()",
     "readlines()",
     "close()"
    ],
    "e": "readlines() gives a list: its length is the number of lines, and lines[-1] is the last line."
   }
  ]
 },
 "pyj-15-3": {
  "body": "In the previous lesson you learned to read files: `read()`, `readline()`, `readlines()`. Now let's learn the opposite — **writing data to a file**. This is what files are needed for in the first place: a program's variables disappear as soon as it finishes, but a file remains. Files are used to save calculation results, to-do lists, settings, event logs, reports, tables for other programs.\n\nA file object has two methods for writing:\n\n- `write(string)` — write one string;\n- `writelines(list_of_strings)` — write several strings from a list at once.\n\nAnd the **opening mode** determines where the data goes: mode `\"w\"` starts the file from a clean slate, while mode `\"a\"` appends new data to the end, keeping the old data.\n\n> In ordinary Python on a computer, for non-Latin letters it's better to specify encoding=\"utf-8\": open(\"notes.txt\", \"w\", encoding=\"utf-8\"). Encodings are covered in detail in lesson 15-4.\n\n## Writing files with `write()`\n### Mode `\"w\"` and the first write\nTo write data, a file is opened in mode `\"w\"` (from \"write\"). Mode `\"w\"` works like this:\n\n- if the file doesn't exist — it is **created**;\n- if the file already exists — it is **completely cleared** at the moment of opening, even before the first write.\n\n```python\nf = open(\"hello.txt\", \"w\")\nf.write(\"Привет, файл!\")\nf.close()\n\nf = open(\"hello.txt\")\nprint(f.read())     # Привет, файл!\nf.close()\n```\n\nThe scheme is always the same: open → write → **close** → (if needed) open for reading and check.\n\n### `write()` doesn't add a line break\nThis is the main difference between `write()` and `print()`. `print()` puts `\\n` at the end by itself, while `write()` writes **exactly what it was given**, not a single character more. Several calls in a row stick together into one line:\n\n```python\nf = open(\"list.txt\", \"w\")\nf.write(\"хлеб\")\nf.write(\"молоко\")\nf.write(\"сыр\")\nf.close()\n\nf = open(\"list.txt\")\nprint(f.read())     # хлебмолокосыр\nf.close()\n```\n\nFor each record to be on its own line, add `\\n` yourself:\n\n```python\nf = open(\"list.txt\", \"w\")\nf.write(\"хлеб\\n\")\nf.write(\"молоко\\n\")\nf.write(\"сыр\\n\")\nf.close()\n\nf = open(\"list.txt\")\nprint(f.readlines())   # ['хлеб\\n', 'молоко\\n', 'сыр\\n']\nf.close()\n```\n\nIt's convenient when the string comes from a variable: `f.write(item + \"\\n\")` or `f.write(f\"{item}\\n\")`.\n\n### `write()` accepts only strings\nNumbers, lists and other values must first be converted to a string. Otherwise you get a `TypeError`:\n\n```python\nf = open(\"data.txt\", \"w\")\n# f.write(42)   # TypeError: write() argument must be str, not int\nf.write(str(42) + \"\\n\")\nf.write(f\"{3.5}\\n\")\nf.write(f\"Итого: {42 + 8}\\n\")\nf.close()\n\nf = open(\"data.txt\")\nprint(f.read())\nf.close()\n# 42\n# 3.5\n# Итого: 50\n```\n\nWhen reading, everything comes back as strings: `\"42\\n\"`, not the number `42`. So when reading you again need `int()` or `float()`.\n\n### `write()` returns the number of characters\nThe `write()` method returns a number — how many characters it wrote. Usually you don't need this value, but sometimes it's used to count the size of what was written.\n\n```python\nf = open(\"count.txt\", \"w\")\nn1 = f.write(\"кот\\n\")\nn2 = f.write(\"собака\\n\")\nf.close()\nprint(n1, n2, n1 + n2)   # 4 7 11\n```\n\nThe `\\n` character counts too — it's one character.\n\n### Why `close()` is so important\nPython doesn't write every character to disk immediately: that would be slow. Data first accumulates in a **buffer** (temporary memory) and reaches the disk in large portions — always at the moment of `close()`. If you forget to close the file, part of the data may never get into the file, and when reading the same file you'll see nothing or not everything. The rule: **write — close, and only then read**.\n\nTo make sure the file is closed even if an error occurs in the middle of writing, you can use the familiar `try`/`finally`:\n\n```python\nf = open(\"safe.txt\", \"w\")\ntry:\n    for i in range(1, 4):\n        f.write(f\"строка {i}\\n\")\nfinally:\n    f.close()\n```\n\nIn lesson 15-4 you'll learn the `with` construct, which does this automatically.\n\n### Writing in a loop\nMost often data is written in a loop — one line per element:\n\n```python\nnames = [\"Аня\", \"Борис\", \"Вера\"]\nf = open(\"names.txt\", \"w\")\nfor i in range(len(names)):\n    f.write(f\"{i + 1}. {names[i]}\\n\")\nf.close()\n\nf = open(\"names.txt\")\nprint(f.read())\nf.close()\n# 1. Аня\n# 2. Борис\n# 3. Вера\n```\n\n### Common mistakes with `write()`\n- **Forgot `\\n`** — all records stuck together into one line.\n- **Passed a number** — `TypeError`; you need `str()` or an f-string.\n- **Opened a file with important data in `\"w\"`** — it was cleared right at opening. Appending requires mode `\"a\"`.\n- **Reading without closing the file after writing** — the data may still be in the buffer.\n- **Called `read()` on a file opened in `\"w\"`** — the error `io.UnsupportedOperation: not readable`.\n\n## Writing several lines with `writelines()`\n### How `writelines()` works\nThe `writelines()` method takes a **list of strings** (or a tuple, or any other sequence of strings) and writes them to the file one after another.\n\n```python\nlines = [\"первая\\n\", \"вторая\\n\", \"третья\\n\"]\nf = open(\"three.txt\", \"w\")\nf.writelines(lines)\nf.close()\n\nf = open(\"three.txt\")\nprint(f.read())\nf.close()\n# первая\n# вторая\n# третья\n```\n\n### The catch: `\\n` isn't added either\nDespite its name, `writelines()` **doesn't put line breaks** between elements. It does exactly the same as a loop with `write()` for each element:\n\n```python\nwords = [\"яблоко\", \"груша\", \"слива\"]\nf = open(\"fruits.txt\", \"w\")\nf.writelines(words)\nf.close()\n\nf = open(\"fruits.txt\")\nprint(f.read())    # яблокогрушаслива\nf.close()\n```\n\nFor each element to be on its own line, first prepare a list of strings with `\\n`:\n\n```python\nwords = [\"яблоко\", \"груша\", \"слива\"]\nlines = []\nfor w in words:\n    lines.append(w + \"\\n\")\n\nf = open(\"fruits.txt\", \"w\")\nf.writelines(lines)\nf.close()\n\nf = open(\"fruits.txt\")\nprint(f.readlines())   # ['яблоко\\n', 'груша\\n', 'слива\\n']\nf.close()\n```\n\n### The elements must be strings\nLike `write()`, the `writelines()` method accepts only strings. A list of numbers must first be turned into a list of strings:\n\n```python\nnumbers = [5, 10, 15]\n# f.writelines(numbers)  # TypeError: write() argument must be str, not int\nlines = []\nfor x in numbers:\n    lines.append(str(x) + \"\\n\")\n\nf = open(\"numbers.txt\", \"w\")\nf.writelines(lines)\nf.close()\n\nf = open(\"numbers.txt\")\ntotal = 0\nfor line in f.readlines():\n    total += int(line)\nf.close()\nprint(total)   # 30\n```\n\n### `readlines()` and `writelines()` — a pair\n`readlines()` returns a list of strings with `\\n`, and `writelines()` accepts such a list. So copying a file or writing its lines in a different order is very simple:\n\n```python\nf = open(\"three.txt\")\nlines = f.readlines()\nf.close()\n\nlines.reverse()\n\nf = open(\"three_reversed.txt\", \"w\")\nf.writelines(lines)\nf.close()\n\nf = open(\"three_reversed.txt\")\nprint(f.read())\nf.close()\n# третья\n# вторая\n# первая\n```\n\nWhat matters here is that the last line of the source file also ended with `\\n`. If it didn't, after reversing the line «третья» would stick to the line «вторая». A good habit is **to end every line you write with the `\\n` character**.\n\n### `write()` or `writelines()`?\n- `write()` — when you write a single string or build strings as you go in a loop.\n- `writelines()` — when you already have a ready list of strings (for example, from `readlines()` or built in advance).\n\nThe result is the same: `writelines(lines)` is just a short form of the loop `for s in lines: f.write(s)`.\n\n## Appending data to a file\n### Mode `\"a\"`\nMode `\"w\"` erases the file every time. But what if you need to **append** new lines without losing the old ones — for example, add events to a log or new tasks to a to-do list? For this there is mode `\"a\"` (from \"append\"):\n\n- if the file doesn't exist — it is **created** (as with `\"w\"`);\n- if the file exists — its contents are **kept**, and the cursor is placed at the **end**; everything you write goes after the old data.\n\n```python\nf = open(\"log.txt\", \"w\")          # start the log from a clean slate\nf.write(\"запуск программы\\n\")\nf.close()\n\nf = open(\"log.txt\", \"a\")          # append\nf.write(\"пользователь вошёл\\n\")\nf.close()\n\nf = open(\"log.txt\", \"a\")          # and append once more\nf.write(\"пользователь вышел\\n\")\nf.close()\n\nf = open(\"log.txt\")\nprint(f.read())\nf.close()\n# запуск программы\n# пользователь вошёл\n# пользователь вышел\n```\n\n### Comparing `\"w\"` and `\"a\"`\nLet's look at the same program with different modes:\n\n```python\nf = open(\"demo.txt\", \"w\")\nf.write(\"старое\\n\")\nf.close()\n\nf = open(\"demo.txt\", \"w\")   # \"w\" — erases\nf.write(\"новое\\n\")\nf.close()\n\nf = open(\"demo.txt\")\nprint(f.read())    # новое\nf.close()\n\nf = open(\"demo.txt\", \"a\")   # \"a\" — appends\nf.write(\"ещё\\n\")\nf.close()\n\nf = open(\"demo.txt\")\nprint(f.read())\nf.close()\n# новое\n# ещё\n```\n\nRemember: `\"w\"` means \"overwrite\", `\"a\"` means \"append to the end\". Mixing them up is one of the nastiest mistakes: `\"w\"` instead of `\"a\"` silently destroys all the accumulated data.\n\n### Appending in a loop\nBoth `write()` and `writelines()` work in mode `\"a\"`:\n\n```python\nf = open(\"todo.txt\", \"w\")\nf.write(\"купить хлеб\\n\")\nf.close()\n\nnew_tasks = [\"позвонить маме\\n\", \"сделать урок\\n\"]\nf = open(\"todo.txt\", \"a\")\nf.writelines(new_tasks)\nf.close()\n\nf = open(\"todo.txt\")\nlines = f.readlines()\nf.close()\nprint(len(lines))          # 3\nprint(lines[-1].strip())   # сделать урок\n```\n\n### The catch: a line break at the boundary\nIf the old file **doesn't end** with the `\\n` character, the appended text sticks to the last line:\n\n```python\nf = open(\"glue.txt\", \"w\")\nf.write(\"один\")           # no \\n at the end\nf.close()\n\nf = open(\"glue.txt\", \"a\")\nf.write(\"два\\n\")\nf.close()\n\nf = open(\"glue.txt\")\nprint(f.read())           # одиндва\nf.close()\n```\n\nSo once again: end every line you write with the `\\n` character — then appending always starts on a new line.\n\n### Reading and appending together\nMode `\"a\"` only allows writing: `f.read()` in it causes the error `io.UnsupportedOperation`. To see the result, the file is closed and opened again in `\"r\"`, as in the examples above. There is also mode `\"a+\"` (appending and reading), but in it the cursor is at the end of the file, and `read()` immediately returns an empty string — it's easier for beginners to follow the scheme \"append — close — open for reading\".\n\n## One more way: `print()` to a file\nThe `print()` function can print not only to the screen but also to a file — there's the `file` parameter for that. Unlike `write()`, `print()` adds `\\n` by itself, separates values with a space and converts numbers to strings:\n\n```python\nf = open(\"report.txt\", \"w\")\nprint(\"Отчёт\", file=f)\nprint(\"Сумма:\", 10 + 5, file=f)\nf.close()\n\nf = open(\"report.txt\")\nprint(f.read())\nf.close()\n# Отчёт\n# Сумма: 15\n```\n\nThis is convenient, but the main tool for writing is still `write()`: it adds nothing of its own, and you know exactly what will end up in the file.\n\n## Summary\n- Mode `\"w\"` creates a file or **clears** an existing one; mode `\"a\"` creates a file or **appends** to the end of an existing one.\n- `f.write(s)` writes the string `s` as is and returns the number of characters written; `\\n` is not added.\n- `f.writelines(lines)` writes all strings of the list one after another; `\\n` is not added either.\n- Only strings can be written: numbers are converted with `str()` or f-strings.\n- End every line of the file with `\\n` — then lines won't stick together either when writing or when appending.\n- After writing, the file must be closed with `close()`, and only then read.",
  "tasks": [
   {
    "q": "The program receives a line and writes it to the file line.txt with a single write() call, adding «\\n» at the end. Print the number that write() returned, and then read the file and print its contents without the line break at the end.\n\nInput:\nOne line — arbitrary text (from 1 to 100 characters).\n\nOutput:\nTwo lines: the number that write() returned and the line read from the file.\n\nExample: for the input «Запись в файл работает!» the output is 24 and «Запись в файл работает!».",
    "method": "write() returns the number of characters written. We wrote the line plus one more character «\\n», so the number is 1 greater than the length of the entered line. After writing, we close the file and open it again for reading."
   },
   {
    "q": "Make a shopping list: the program receives n item names and writes each one to the file shop.txt with the write() method on a separate line. Then it reads the file with the readlines() method and prints all lines of the file, and as the last line — their count.\n\nInput:\nThe first line contains an integer n (from 1 to 10). The next n lines contain item names.\n\nOutput:\nn lines — the contents of the file line by line, then the line «Всего: n» (Total: n).",
    "method": "write() doesn't add a line break, so we append «\\n» to each name ourselves. If you forget, all items stick together into one line, and readlines() returns a list with one element."
   },
   {
    "q": "The program receives a number n and writes a table of squares from 1 to n to the file squares.txt: each line in the form «i * i = square». Add up the numbers returned by all write() calls. Then read the file and print its contents, and as the last line — «Записано символов: X» (Characters written: X).\n\nInput:\nOne line — an integer n (from 1 to 15).\n\nOutput:\nn lines of the table in the format «i * i = square», then the line «Записано символов: X».",
    "method": "write() accepts only strings, so we build a table line with an f-string: the numbers inside the curly braces are converted to text automatically. We add the return value of each write() to a counter — this is the total size of the file in characters."
   },
   {
    "q": "The program receives words on one line, builds a list of strings where «\\n» is added to each word, and writes it to the file words.txt with a single writelines() call. Then it reads the file with the readlines() method and prints the number of lines, and then all the words in reverse order, one per line.\n\nInput:\nOne line — words separated by spaces (from 1 to 20 words).\n\nOutput:\nFirst the number of lines in the file, then the words in reverse order, each on a separate line.",
    "method": "writelines() writes the list elements one after another and doesn't put line breaks by itself, so we add «\\n» to each word in advance. Then each word is on its own line in the file, and readlines() returns as many elements as there were words."
   },
   {
    "q": "Check in practice that writelines() doesn't add line breaks. The program receives words, writes the list of words as is (without «\\n») to the file glued.txt with the writelines() method, then reads the file and prints its contents and length.\n\nInput:\nOne line — words separated by spaces (from 1 to 10 words).\n\nOutput:\nTwo lines: the contents of the file and the number of characters in it.",
    "method": "writelines(words) works the same as a loop with write() for each word. Neither spaces nor line breaks appear between the elements, so the words stick together into one line. The length equals the sum of the lengths of the words."
   },
   {
    "q": "The program keeps an event log. The starter code already creates the file log.txt with two records. Append n new events to the end of the file by opening it in mode «a», then read the whole log and print its records with numbers.\n\nInput:\nThe first line contains an integer n (from 1 to 10). The next n lines contain event names.\n\nOutput:\nAll lines of the log (first the two initial ones, then the new ones) in the format «number) event», numbering starts at 1.",
    "method": "Mode «a» keeps the old contents and puts the cursor at the end of the file, so the new events end up after «старт» and «загрузка». If you open the file in mode «w», the initial records will disappear. We write each event with «\\n» so that the records don't stick together.",
    "starter": "f = open(\"log.txt\", \"w\")\nf.write(\"старт\\n\")\nf.write(\"загрузка\\n\")\nf.close()\n\nn = int(input())\n# append the events in mode \"a\", then read and print the log\n"
   },
   {
    "q": "Compare modes «w» and «a». The program writes the string a to the file mode.txt in mode «w». Then it opens the same file in the mode entered by the user («w» or «a»), writes the string b and closes the file. At the end, print the contents of the file and the number of lines in it.\n\nInput:\nThree lines: the string a, the string b and the mode — the letter w or a.\n\nOutput:\nThe lines of the file (each on a separate line), then «Строк: X» (Lines: X).",
    "method": "The mode can be passed to open() from a variable. In mode «w» the file is cleared when opened, and only b remains in it. In mode «a» b is appended after a, and there are two lines."
   },
   {
    "q": "The program receives integers and writes them to the file all.txt, one per line. Then it reads all.txt and distributes the numbers between two files: even ones go to even.txt, odd ones to odd.txt (one per line). At the end, read both files and print their contents.\n\nInput:\nOne line — integers separated by spaces (from 1 to 30 numbers).\n\nOutput:\nTwo lines: «Чётные: …» (Even) and «Нечётные: …» (Odd) — the numbers from the corresponding file separated by spaces in the original order; if a file is empty, print «нет» (none) instead of the numbers.",
    "method": "You can keep several files open at the same time — each has its own variable. The lines from readlines() already end with «\\n», so they can be written as is. Mode «w» guarantees that old data from even.txt and odd.txt won't get into the result. When reading, split() gives a list of number strings, and join() glues them together with a space."
   },
   {
    "q": "The program writes n lines to the file in.txt. Then it reads in.txt and creates the file out.txt, in which each line of the source file is written in upper case and with a number in the format «number: LINE». Skip the empty lines of the source file and don't number them. At the end, print the contents of out.txt.\n\nInput:\nThe first line contains an integer n (from 1 to 10). The next n lines contain lines of text (some may be empty, but at least one is non-empty).\n\nOutput:\nThe contents of the file out.txt — lines in the format «number: LINE».",
    "method": "We read the whole source file, process each line and put the finished lines (already with «\\n») into a list. Empty lines are skipped with continue, and the number is increased only for the lines that are written. The finished list is written with a single writelines() call."
   },
   {
    "q": "A diary program stores entries in the file diary.txt. At the start it creates an empty file (open in «w» and close). Then it executes commands:\n«add текст» (add text) — append the text as a new line to the end of the file (mode «a»);\n«count» — print the number of lines in the file;\n«show» — print all entries of the file separated by « | » on one line, or «пусто» (empty) if there are no entries;\n«clear» — clear the file (open in «w» and close).\nClose the file after each command, and for count and show read it again.\n\nInput:\nThe first line contains an integer q (from 1 to 20) — the number of commands. The next q lines contain commands in the described format; the text after add is not empty.\n\nOutput:\nOne line for each count and show command, in the order they are executed.",
    "method": "Each command opens the file in the needed mode: «a» appends, «w» clears, «r» reads. We get the text after «add » with the slice command[4:]. The file always ends with «\\n», so split(\"\\n\") gives an empty element at the end — we remove it with pop(). For an empty file the list is empty after pop(), and «пусто» is printed."
   }
  ],
  "quiz": [
   {
    "q": "What happens to an existing file with open(\"data.txt\", \"w\")?",
    "o": [
     "New data is appended to the end",
     "The file is cleared immediately",
     "A FileExistsError occurs",
     "The file is opened for reading only"
    ],
    "e": "Mode «w» clears the file at the moment it is opened, even before the first write."
   },
   {
    "q": "What will be in the file after this code?\n\nf = open(\"t.txt\", \"w\")\nf.write(\"ab\")\nf.write(\"cd\")\nf.close()",
    "o": [
     "ab and cd on different lines",
     "abcd",
     "ab cd",
     "cd"
    ],
    "e": "write() adds neither spaces nor line breaks, so the records stick together."
   },
   {
    "q": "What does f.write(\"кот\\n\") return?",
    "o": [
     "None",
     "True",
     "4",
     "3"
    ],
    "e": "write() returns the number of characters written; \\n counts too: 3 + 1 = 4."
   },
   {
    "q": "What happens with f.write(5) if the file is opened for writing?",
    "o": [
     "5 is written to the file",
     "TypeError: the argument must be a string",
     "An empty string is written",
     "5 and a line break are written"
    ],
    "e": "write() accepts only str. The number must be converted to a string: str(5) or with an f-string."
   },
   {
    "q": "What will be in the file after f.writelines([\"a\", \"b\", \"c\"])?",
    "o": [
     "a\\nb\\nc",
     "a b c",
     "abc",
     "['a', 'b', 'c']"
    ],
    "e": "writelines() writes the elements one after another and doesn't add line breaks by itself."
   },
   {
    "q": "Which mode do you need to append a line to the end of a file while keeping the old contents?",
    "o": [
     "\"w\"",
     "\"r\"",
     "\"a\"",
     "\"x\""
    ],
    "e": "Mode «a» (append) puts the cursor at the end and keeps the old data."
   },
   {
    "q": "What will be in the file?\n\nf = open(\"f.txt\", \"w\")\nf.write(\"1\\n\")\nf.close()\nf = open(\"f.txt\", \"a\")\nf.write(\"2\\n\")\nf.close()\nf = open(\"f.txt\", \"w\")\nf.write(\"3\\n\")\nf.close()",
    "o": [
     "1, 2, 3",
     "3",
     "1 and 3",
     "2 and 3"
    ],
    "e": "The last opening in mode «w» cleared the file, so only the line 3 remained in it."
   },
   {
    "q": "A file contains «один» without \\n at the end. It was opened in mode «a» and write(\"два\\n\") was executed. What is in the file?",
    "o": [
     "один\\nдва\\n",
     "одиндва\\n",
     "два\\n",
     "An error"
    ],
    "e": "Appending starts right after the last character. To keep lines from sticking together, every line is ended with \\n."
   },
   {
    "q": "Why is it important to call close() after writing and before reading the file?",
    "o": [
     "Without close() the file will be deleted",
     "The data may stay in the buffer and not reach the file",
     "close() adds a line break",
     "Without close() you can't call write()"
    ],
    "e": "Python accumulates the data being written in a buffer and is guaranteed to flush it to the file on close()."
   },
   {
    "q": "What will the code print?\n\nf = open(\"r.txt\", \"w\")\nprint(\"Итог:\", 7, file=f)\nf.close()\nf = open(\"r.txt\")\nprint(f.read().strip())\nf.close()",
    "o": [
     "Итог: 7",
     "Итог:7",
     "Nothing",
     "An error: print doesn't write to files"
    ],
    "e": "The file parameter sends the output of print() to a file; values are separated by a space, and \\n is added at the end."
   }
  ]
 }
});
