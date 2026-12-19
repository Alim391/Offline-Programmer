addTranslations("en", {
 "pyj-15-4": {
  "body": "## What is left to learn about files\nIn the previous lessons you learned to open files with the `open()` function, choose a mode (`\"r\"`, `\"w\"`, `\"a\"`), read data with the `read()`, `readline()` and `readlines()` methods, and write it with the `write()` and `writelines()` methods. Three important things remain, and real programs that work with files can't do without them:\n\n- **encodings** — how letters turn into bytes on disk and why Russian text sometimes turns into \"mojibake\" (garbled characters);\n- **closing files** with the `close()` method — why it is needed and what happens if you forget;\n- **the `with` statement** — the most convenient and correct way to work with files in Python.\n\nAt the end of the lesson we will put it all together and look at typical techniques for working with text files: reading line by line, counting statistics, copying with filtering, logs.\n\n> In the trainer, files are created in the browser's memory. That's why each task first creates the file it needs and then works with it.\n\n## Encodings\n### A computer stores only numbers\nA file on disk is a sequence of **bytes**. A byte is a small integer from 0 to 255. There are no \"letters\" in a computer's memory: to save text, each character has to be replaced with a number (or several numbers), and when reading, the numbers have to be turned back into characters.\n\nThe rule by which characters are turned into bytes and back is called an **encoding**. Turning text into bytes is called **encoding**, and the reverse process is called **decoding**.\n\nYou can find out the code of any character in Python with the built-in `ord()` function, and get the character by its code with the `chr()` function:\n\n```python\nprint(ord(\"A\"))     # 65\nprint(ord(\"Я\"))     # 1071\nprint(chr(1071))    # Я\n```\n\nThese codes are defined by the **Unicode** table — a single worldwide list of characters that contains the letters of all alphabets, digits, symbols and even emoji. But a character's code is not bytes yet: the code 1071 doesn't fit into one byte (the maximum is 255). Exactly how the code is written as bytes is decided by the encoding.\n\n### The best-known encodings\n- **ASCII** — an old encoding of 128 characters: Latin letters, digits, punctuation marks. It has no Russian letters at all.\n- **cp1251** (Windows-1251) — the Windows encoding for Cyrillic: each character takes exactly 1 byte; it has Latin and Russian letters, but no Greek letters or emoji, for example.\n- **UTF-8** — the modern encoding for all of Unicode. Latin letters and digits take 1 byte (as in ASCII), Russian letters take 2 bytes, rare characters and emoji take 3–4 bytes. Today it is the standard: the vast majority of files and web pages are written in UTF-8.\n\n### The encode() and decode() methods\nYou can see what a string looks like in bytes with the string method `encode()`. The name of the encoding goes in the parentheses. The result is an object of a new type, `bytes` (a byte string). Python shows it with the letter `b` before the quotes:\n\n```python\ns = \"Привет\"\ndata = s.encode(\"utf-8\")\nprint(data)         # b'\\xd0\\x9f\\xd1\\x80\\xd0\\xb8\\xd0\\xb2\\xd0\\xb5\\xd1\\x82'\nprint(len(s))       # 6  — characters\nprint(len(data))    # 12 — bytes: each Russian letter takes 2 bytes\n\nprint(len(s.encode(\"cp1251\")))   # 6 — in cp1251 it is 1 byte per letter\nprint(\"Cat\".encode(\"utf-8\"))     # b'Cat' — Latin letters take 1 byte each\n```\n\nThe notation `\\xd0` is one byte written in hexadecimal. You don't need to memorize these values; what matters is the idea: **the same string gives different bytes, and a different number of them, in different encodings**.\n\nThe reverse operation is performed by the `decode()` method of a byte string:\n\n```python\ndata = \"Привет\".encode(\"utf-8\")\ntext = data.decode(\"utf-8\")\nprint(text)         # Привет\n```\n\n### Where mojibake comes from\nIf you write text in one encoding and read it in another, you get garbage — it is jokingly called \"mojibake\" (in Russian, «кракозябры»):\n\n```python\ndata = \"Привет\".encode(\"utf-8\")\nprint(data.decode(\"cp1251\"))     # РџСЂРёРІРµС‚\n```\n\nThe bytes are exactly the same, but cp1251 interprets them in its own way: it turns each byte into a separate letter. If you have ever opened a file and seen a string like «РџСЂРёРІРµС‚» instead of Russian text, this is exactly that mistake: a UTF-8 file was read as cp1251.\n\nIt also happens the other way round: some byte sequences are simply invalid in UTF-8, and then Python doesn't show garbage but reports an error:\n\n```python\ndata = \"Привет\".encode(\"cp1251\")\ntext = data.decode(\"utf-8\")\n# UnicodeDecodeError: 'utf-8' codec can't decode byte 0xcf in position 0: invalid continuation byte\n```\n\nAnd when encoding, an error occurs if the encoding doesn't have the required character:\n\n```python\n\"Привет\".encode(\"ascii\")\n# UnicodeEncodeError: 'ascii' codec can't encode characters in position 0-5: ordinal not in range(128)\n```\n\nBoth errors are ordinary exceptions; you can catch them with `try`/`except`, as you did in the block on exceptions:\n\n```python\ntext = input()\ntry:\n    data = text.encode(\"ascii\")\n    print(\"Байтов:\", len(data))\nexcept UnicodeEncodeError:\n    print(\"В ASCII нет таких символов\")\n```\n\n### The encoding parameter in open()\nWhen you open a text file, Python itself encodes strings when writing and decodes bytes when reading. The encoding it uses is set by the `encoding` parameter:\n\n```python\nf = open(\"hello.txt\", \"w\", encoding=\"utf-8\")\nf.write(\"Привет, мир!\")\nf.close()\n\nf = open(\"hello.txt\", \"r\", encoding=\"utf-8\")\nprint(f.read())     # Привет, мир!\nf.close()\n```\n\nIf you don't specify `encoding`, Python uses the \"default\" encoding of the system the program runs on. On Linux and macOS it is usually UTF-8, while on Windows it is often cp1251. As a result, a program that works for you will read the file as mojibake on a colleague's computer or crash with `UnicodeDecodeError`. So the rule is simple:\n\n> Always specify `encoding=\"utf-8\"` when opening text files.\n\nIf a file came from an old Windows program and is written in cp1251, specify that encoding explicitly when reading: `open(\"old.txt\", encoding=\"cp1251\")`.\n\n### The errors parameter\nSometimes a file is \"corrupted\": it contains bytes that can't be decoded. To keep the program from crashing, `open()`, `encode()` and `decode()` have an `errors` parameter:\n\n- `errors=\"strict\"` — the default: a problem raises an exception;\n- `errors=\"replace\"` — an unknown character is replaced with the `?` sign (when encoding) or with the special character `�` (when decoding);\n- `errors=\"ignore\"` — problematic characters are simply skipped.\n\n```python\nprint(\"Привет, Bob\".encode(\"ascii\", errors=\"replace\"))   # b'??????, Bob'\nprint(\"Привет, Bob\".encode(\"ascii\", errors=\"ignore\"))    # b', Bob'\n```\n\nUse `replace` and `ignore` deliberately: they hide the problem, and part of the data is lost.\n\n### Typical encoding mistakes\n- Not specifying `encoding` — the program works on one computer and breaks on another.\n- Writing a file in one encoding and reading it in another — you get garbage or `UnicodeDecodeError`.\n- Confusing the number of characters with the number of bytes: `len(\"Привет\")` is 6, while a file with this word in UTF-8 takes 12 bytes.\n\n## Closing files with close()\n### Why close a file\nThe `open()` function doesn't just \"find\" a file — it asks the operating system to allocate a resource for working with it. The file object holds this resource until the file is closed. The `close()` method tells the system that the work is finished:\n\n```python\nf = open(\"data.txt\", \"w\", encoding=\"utf-8\")\nf.write(\"первая строка\\n\")\nf.close()\n```\n\nFiles need to be closed for several reasons:\n\n- **data is fully written to disk only on closing.** When writing, Python accumulates text in intermediate memory (a buffer) and sends it to disk in portions. If you don't close the file, the last lines you wrote may not get into the file;\n- **the number of files open at the same time is limited.** A program that opens files in a loop and doesn't close them will sooner or later crash with an error;\n- **an open file may be locked** — other programs (and sometimes your own) won't be able to change or delete it.\n\n### The closed attribute\nA file object has a `closed` attribute (written without parentheses: it is not a method but a value): `True` if the file is closed and `False` if it is open. Another useful attribute is `name`, the file name:\n\n```python\nf = open(\"data.txt\", \"w\", encoding=\"utf-8\")\nprint(f.name)      # data.txt\nprint(f.closed)    # False\nf.close()\nprint(f.closed)    # True\n```\n\n### Working with a closed file\nAfter `close()` you can't read from or write to the file — a `ValueError` is raised:\n\n```python\nf = open(\"data.txt\", \"w\", encoding=\"utf-8\")\nf.close()\nf.write(\"ещё строка\")\n# ValueError: I/O operation on closed file.\n```\n\nCalling `close()` again doesn't raise an error — it simply does nothing.\n\n### The problem: an error before close()\nLook at this code:\n\n```python\nf = open(\"numbers.txt\", \"w\", encoding=\"utf-8\")\nf.write(str(10 / 0))     # ZeroDivisionError!\nf.close()                # this line will never be reached\n```\n\nIf an exception occurs between `open()` and `close()`, the line with `close()` won't run, and the file will stay open. You already know how to fix this — with a `finally` block, which always runs:\n\n```python\nf = open(\"numbers.txt\", \"w\", encoding=\"utf-8\")\ntry:\n    f.write(\"10\\n\")\n    f.write(\"20\\n\")\nfinally:\n    f.close()            # runs both with and without an error\n```\n\nThis is reliable but bulky. Python has the `with` statement specifically for such cases.\n\n## The with statement\n### Syntax\nThe `with` statement opens a file, executes the nested block of code and **closes the file automatically** when the block ends — even if an error occurred inside:\n\n```python\nwith open(\"hello.txt\", \"w\", encoding=\"utf-8\") as f:\n    f.write(\"Привет!\\n\")\n    f.write(\"Как дела?\\n\")\n# the file is already closed here\n\nprint(f.closed)    # True\n```\n\nHow to read it: \"open the file `hello.txt` for writing **as** `f` and execute the block\". The word `as` sets the name of the variable that receives the file object. The body of `with` is indented, like the body of `if`, `for` or a function. As soon as the indentation ends, the file is closed.\n\nThe code above does the same thing as the `try`/`finally` version, but it is shorter and clearer. That's why in modern Python files are almost always opened with `with`.\n\n### Reading with with\n```python\nwith open(\"hello.txt\", \"w\", encoding=\"utf-8\") as f:\n    f.write(\"первая\\nвторая\\nтретья\\n\")\n\nwith open(\"hello.txt\", \"r\", encoding=\"utf-8\") as f:\n    lines = f.readlines()\n\nprint(lines)       # ['первая\\n', 'вторая\\n', 'третья\\n']\nprint(len(lines))  # 3\n```\n\nNote: the data read is saved in the variable `lines`, so you can work with it even after the file is closed. It is the file that gets closed, not the data.\n\n### An error inside with\nIf an exception occurs inside a `with` block, the file is closed anyway, and the exception propagates further — you can catch it:\n\n```python\ntry:\n    with open(\"data.txt\", \"w\", encoding=\"utf-8\") as f:\n        f.write(\"начало\\n\")\n        x = int(\"abc\")           # ValueError\nexcept ValueError:\n    print(\"Ошибка в данных\")\nprint(f.closed)                  # True — the file is closed, and «начало» is saved\n```\n\n### Several files in one with\nYou can open several files in one statement, separated by commas. This is convenient when you need to read from one file and write to another:\n\n```python\nwith open(\"in.txt\", \"w\", encoding=\"utf-8\") as f:\n    f.write(\"кот\\nпёс\\nёж\\n\")\n\nwith open(\"in.txt\", \"r\", encoding=\"utf-8\") as src, open(\"out.txt\", \"w\", encoding=\"utf-8\") as dst:\n    for line in src:\n        dst.write(line.upper())\n\nwith open(\"out.txt\", \"r\", encoding=\"utf-8\") as f:\n    print(f.read())\n# КОТ\n# ПЁС\n# ЁЖ\n```\n\n### Typical mistakes with with\n- Forgetting the colon after `as f` — `SyntaxError`.\n- Trying to read the file after the `with` block, outside the indentation — `ValueError: I/O operation on closed file.` Read everything you need inside the block.\n- Writing `f.close()` inside `with`. There will be no error, but it is unnecessary: `with` will close the file itself.\n\n## Working with text files\n### Reading line by line with a for loop\nA file object opened for reading can be iterated over with a `for` loop, like a list. At each step the loop variable gets the next line of the file **together with the newline character** `\\n` at the end:\n\n```python\nwith open(\"fruits.txt\", \"w\", encoding=\"utf-8\") as f:\n    f.write(\"яблоко\\nгруша\\nслива\\n\")\n\nwith open(\"fruits.txt\", \"r\", encoding=\"utf-8\") as f:\n    for line in f:\n        print(line.strip())\n# яблоко\n# груша\n# слива\n```\n\nWhy `strip()`? Without it, `print()` adds its own newline to the `\\n` that is already at the end of the line, and blank lines appear between the lines. For large files a loop is better than `readlines()`: Python reads the file one line at a time and doesn't keep all of it in memory.\n\n### Writing lines from a program\nThe `write()` method doesn't add `\\n` by itself — newlines have to be written explicitly. A convenient technique is an f-string:\n\n```python\nnames = [\"Анна\", \"Борис\", \"Вера\"]\nwith open(\"names.txt\", \"w\", encoding=\"utf-8\") as f:\n    for name in names:\n        f.write(f\"{name}\\n\")\n```\n\n### Counting file statistics\nA common task is to count the lines, words and characters of a file:\n\n```python\nlines = 0\nwords = 0\nchars = 0\nwith open(\"names.txt\", \"r\", encoding=\"utf-8\") as f:\n    for line in f:\n        line = line.rstrip(\"\\n\")\n        lines += 1\n        words += len(line.split())\n        chars += len(line)\nprint(lines, words, chars)    # 3 3 13\n```\n\n### Filtering and copying\nRead one file and write only the lines you need to another:\n\n```python\nwith open(\"log.txt\", \"w\", encoding=\"utf-8\") as f:\n    f.write(\"INFO запуск\\nERROR нет диска\\nINFO готово\\nERROR сбой сети\\n\")\n\nwith open(\"log.txt\", \"r\", encoding=\"utf-8\") as src, open(\"errors.txt\", \"w\", encoding=\"utf-8\") as dst:\n    for line in src:\n        if line.startswith(\"ERROR\"):\n            dst.write(line)\n\nwith open(\"errors.txt\", \"r\", encoding=\"utf-8\") as f:\n    print(f.read().strip())\n# ERROR нет диска\n# ERROR сбой сети\n```\n\n### Appending to a log\nThe `\"a\"` mode together with `with` is the standard way to keep a log: each new entry is added to the end, and the old ones are not erased:\n\n```python\nwith open(\"journal.txt\", \"w\", encoding=\"utf-8\") as f:\n    pass                              # create an empty file\n\nfor event in [\"вход\", \"покупка\", \"выход\"]:\n    with open(\"journal.txt\", \"a\", encoding=\"utf-8\") as f:\n        f.write(event + \"\\n\")\n\nwith open(\"journal.txt\", \"r\", encoding=\"utf-8\") as f:\n    print(f.read().split())    # ['вход', 'покупка', 'выход']\n```\n\nThe statement `with ... : pass` opens the file in `\"w\"` mode and immediately closes it: the file becomes empty. This is a convenient way to \"reset\" a file before working with it.\n\n### Numbers in a text file\nIn a text file everything is stored as text. Before writing, numbers are converted to a string (`str()` or an f-string), and after reading, back to a number (`int()` or `float()`):\n\n```python\nwith open(\"scores.txt\", \"w\", encoding=\"utf-8\") as f:\n    for score in [5, 3, 4]:\n        f.write(f\"{score}\\n\")\n\ntotal = 0\nwith open(\"scores.txt\", \"r\", encoding=\"utf-8\") as f:\n    for line in f:\n        total += int(line)       # int() itself discards \\n and spaces at the edges\nprint(total)                     # 12\n```\n\n### Blank lines and the last newline\n- A blank line of a file looks like `\"\\n\"` when read in a loop, and like `\"\"` after `strip()`. If blank lines need to be skipped, check: `if line.strip() == \"\": continue`.\n- The last line of a file may have no `\\n`. That's why it is more reliable to always clean a line with `strip()` or `rstrip(\"\\n\")` rather than cut off the last character with the slice `line[:-1]`: it will \"bite off\" a letter if there is no newline.\n\n## Summary\n- An encoding is a rule for converting characters into bytes. The modern standard is **UTF-8**; Russian letters take 2 bytes each in it.\n- `str.encode(\"encoding\")` turns a string into bytes, and `bytes.decode(\"encoding\")` turns them back. Mismatched encodings give mojibake or `UnicodeDecodeError`.\n- Always specify `encoding=\"utf-8\"` in `open()`.\n- An open file has to be closed with the `close()` method; working with it after closing raises `ValueError`. The `closed` attribute shows whether the file is closed.\n- The `with open(...) as f:` statement closes the file automatically, even when an error occurs. This is the main way to work with files.\n- A text file is conveniently read with a `for line in f` loop, cleaning the lines with the `strip()` method.",
  "tasks": [
   {
    "q": "Read a string and find out how many characters it has and how many bytes it will take in the UTF-8 and cp1251 encodings. Use the encode() method and the len() function.\n\nInput:\nOne line — a text (Russian and Latin letters, digits, spaces, punctuation marks).\n\nOutput:\nThree lines:\n1) «Символов: N» (characters);\n2) «UTF-8: N байт» (bytes);\n3) «cp1251: N байт».",
    "method": "text.encode(\"utf-8\") turns a string into bytes, and len() counts them. In UTF-8 Latin letters, digits and symbols take 1 byte, Russian letters take 2 bytes. In cp1251 any of these characters takes exactly 1 byte, so the number of bytes equals the number of characters."
   },
   {
    "q": "Check whether a string can be written in the ASCII encoding. Try to encode it with encode(\"ascii\") inside try. If it works, print the number of bytes; if a UnicodeEncodeError exception occurs, print an error message.\n\nInput:\nOne line — a text.\n\nOutput:\nOne line: «ASCII: N байт» (bytes) if the encoding succeeded, otherwise «Нельзя записать в ASCII» (can't be written in ASCII).",
    "method": "ASCII has only 128 characters: Latin letters, digits and symbols. If the string contains at least one Russian letter, encode(\"ascii\") raises UnicodeEncodeError, and execution moves to the except block."
   },
   {
    "q": "Show how mojibake appears. Read a word, encode it in UTF-8, then decode the resulting bytes as cp1251 and print the result. Then print the original word by correctly decoding the same bytes as UTF-8.\n\nInput:\nOne line — a word made of Russian letters.\n\nOutput:\nTwo lines:\n1) the result of the wrong decoding (cp1251);\n2) the result of the correct decoding (UTF-8).",
    "method": "The bytes are the same, but cp1251 treats each byte as a separate letter, while in UTF-8 a Russian letter is written with two bytes. That's why one letter turns into two strange ones. The correct encoding returns the original word."
   },
   {
    "q": "Write lines to a file using the with statement, then open the file again with with, read the lines and print them with numbers. At the end, print the value of the closed attribute of the file object (after the with block).\n\nInput:\nThe first line is an integer n (from 1 to 10).\nThen n lines of text.\n\nOutput:\nn lines of the form «номер: строка» (number: line; numbering starts at 1), then the line «Файл закрыт: True» (file closed).",
    "method": "Write each line together with \"\\n\", otherwise everything in the file will be glued into one line. When reading with a for loop, lines come with \"\\n\" at the end, so remove it with the strip() method. After leaving the with block the file is already closed, and f.closed is True."
   },
   {
    "q": "Work with a file without with, closing it manually. Open the file in \"w\" mode, write the first line and print the value of closed before and after close(). Then open the file in \"a\" mode, append the second line and close it. Finally, read the whole file and print the number of lines in it and the lines themselves.\n\nInput:\nTwo lines — the text for the first and the second write.\n\nOutput:\n1) «До close: False» (before close);\n2) «После close: True» (after close);\n3) «Строк в файле: 2» (lines in the file);\n4–5) the contents of the file — two lines.",
    "method": "Every open() must have its own close(). The \"a\" mode doesn't erase the file but appends to the end. readlines() returns a list of lines, so its length is the number of lines in the file. The list itself is saved in a variable, so you can work with it even after the file is closed."
   },
   {
    "q": "Write text to a file, then read the file line by line with a for loop and count the number of lines, words and characters (the newline character isn't counted).\n\nInput:\nThe first line is an integer n (from 1 to 10).\nThen n lines of text (lines may be empty).\n\nOutput:\nThree lines: «Строк: N» (lines), «Слов: N» (words), «Символов: N» (characters).",
    "method": "rstrip(\"\\n\") removes only the newline and keeps spaces, because they are characters too. split() without arguments splits a string by spaces and returns an empty list for an empty string, so empty lines give 0 words."
   },
   {
    "q": "Copy only the non-empty lines from one file to another, removing the spaces at their edges. First write the entered lines to the file «raw.txt». Then, in one with, open «raw.txt» for reading and «clean.txt» for writing and transfer the lines you need. At the end, read «clean.txt» and print its contents and the number of lines in it.\n\nInput:\nThe first line is an integer n (from 1 to 10).\nThen n lines of text (they may be empty or consist of spaces).\n\nOutput:\nThe lines of the file «clean.txt», one per line, then the line «Итого строк: N» (total lines).",
    "method": "Two files are opened in one with statement, separated by a comma, and are closed together. strip() removes spaces and the newline, so after it an empty line and a line of spaces become \"\". When writing, add \"\\n\" yourself."
   },
   {
    "q": "Write text to a file in the cp1251 encoding. Then try to read it in the UTF-8 encoding: if a UnicodeDecodeError exception occurs, print «Ошибка: файл не в UTF-8» (error: the file is not in UTF-8) and read the file once more, this time in cp1251. Print the text read.\n\nInput:\nOne line — a text (Russian or Latin).\n\nOutput:\nIf the file was read in UTF-8 — one line with the text.\nIf not — two lines: «Ошибка: файл не в UTF-8» and the text.",
    "method": "Russian letters in cp1251 are written with bytes that are invalid in UTF-8, so reading in UTF-8 raises UnicodeDecodeError. Latin letters are written the same way in both encodings, and there is no error for them. with inside try closes the file even when an error occurs."
   },
   {
    "q": "Process an event log. Write the log lines to the file «log.txt». Then read the file and count how many entries of each level it contains: INFO, WARNING and ERROR. Don't count lines with other levels.\n\nInput:\nThe first line is an integer n (from 1 to 15).\nThen n lines: a level (one word in capital letters) and, after a space, the message text.\n\nOutput:\nThree lines in this order: «INFO: N», «WARNING: N», «ERROR: N».",
    "method": "The first word of a line is the level; line.split()[0] gives it. It is convenient to keep the counters in a dictionary: the check level in counts discards unknown levels. A dictionary is iterated in the order the keys were added, so the output comes in the required order."
   },
   {
    "q": "Make a «Заметки» (Notes) program that stores notes in the file «notes.txt». First create an empty file. Then execute the commands:\nadd TEXT — append a note to the end of the file (\"a\" mode);\nshow — print all the notes from the file with numbers in the form «номер. текст» (number. text), or the line «Заметок нет» (no notes) if the file is empty;\nclear — clear the file.\n\nInput:\nThe first line is an integer n (from 1 to 15) — the number of commands.\nThen n lines — commands in the described format (the note text is not empty).\n\nOutput:\nFor each show command — the notes, one per line, or «Заметок нет». The add and clear commands print nothing.",
    "method": "All the data is stored only in the file: add opens it in \"a\" mode and appends a line, show reads the file anew, clear opens it in \"w\" mode, which makes the file empty. The slice command[4:] cuts off «add » and leaves the note text. Each with closes the file immediately, so the next command sees all the changes."
   }
  ],
  "quiz": [
   {
    "q": "What is an encoding?",
    "o": [
     "A way of compressing a file",
     "A rule by which characters are turned into bytes and back",
     "A password for opening a file",
     "A file opening mode"
    ],
    "e": "An encoding defines which bytes each character is written with and how to read them back."
   },
   {
    "q": "What will the program print?\n\nprint(len(\"Мир\".encode(\"utf-8\")))",
    "o": [
     "3",
     "6",
     "9",
     "An error"
    ],
    "e": "In UTF-8 each Russian letter takes 2 bytes: 3 letters — 6 bytes."
   },
   {
    "q": "What will the program print?\n\nprint(len(\"cat\".encode(\"utf-8\")))",
    "o": [
     "3",
     "6",
     "1",
     "b'cat'"
    ],
    "e": "Latin letters take 1 byte each in UTF-8, so there are as many bytes as characters."
   },
   {
    "q": "A file was written in UTF-8 but read as cp1251. What happens?",
    "o": [
     "The text is read correctly",
     "The file is deleted",
     "Mojibake like «РџСЂРёРІРµС‚»",
     "An empty string"
    ],
    "e": "The bytes are decoded by someone else's rule, and instead of Russian letters you get random characters."
   },
   {
    "q": "Which exception occurs for \"Привет\".encode(\"ascii\")?",
    "o": [
     "UnicodeDecodeError",
     "UnicodeEncodeError",
     "ValueError: I/O operation on closed file",
     "None"
    ],
    "e": "ASCII has no Russian letters, so the string can't be encoded — this is an encoding (Encode) error."
   },
   {
    "q": "Why is it recommended to always specify encoding=\"utf-8\" in open()?",
    "o": [
     "Without it the file won't open",
     "Otherwise the system encoding is used, and on another computer the file may be read incorrectly",
     "This way the file takes less space",
     "It is needed only for the \"a\" mode"
    ],
    "e": "The default encoding depends on the system: on Windows it is often cp1251. Specifying it explicitly makes the program behave the same everywhere."
   },
   {
    "q": "What will happen?\n\nf = open(\"a.txt\", \"w\", encoding=\"utf-8\")\nf.close()\nf.write(\"текст\")",
    "o": [
     "The text is written to the file",
     "The file is opened again",
     "ValueError: I/O operation on closed file.",
     "Nothing"
    ],
    "e": "After close() you can't work with the file — a ValueError is raised."
   },
   {
    "q": "What will the program print?\n\nwith open(\"a.txt\", \"w\", encoding=\"utf-8\") as f:\n    print(f.closed)\nprint(f.closed)",
    "o": [
     "False and False",
     "True and True",
     "False and True",
     "True and False"
    ],
    "e": "Inside the with block the file is open; after leaving the block it is closed automatically."
   },
   {
    "q": "What makes with better than calling close() manually?",
    "o": [
     "It reads the file faster",
     "The file is closed automatically, even if an exception occurred inside the block",
     "It lets you omit the mode",
     "Nothing, they are the same"
    ],
    "e": "with guarantees that the file is closed in any case — like try/finally, but shorter."
   },
   {
    "q": "What will the program print if the file has two lines, «кот» and «пёс»?\n\nwith open(\"pets.txt\", encoding=\"utf-8\") as f:\n    for line in f:\n        print(line)",
    "o": [
     "кот and пёс without blank lines",
     "кот, a blank line, пёс, a blank line",
     "['кот\\n', 'пёс\\n']",
     "An error"
    ],
    "e": "Each line of the file comes with \\n, and print() adds one more newline. That's why strip() is used."
   }
  ]
 },
 "pyj-16-1": {
  "body": "## What OOP is\n### How we have written programs so far\nAll the programs you have written before this lesson are built the same way: **data** lives in variables, lists and dictionaries, and **actions** on it are performed by separate functions. For example, information about a bank account can be stored in a dictionary, and the account can be topped up by a function:\n\n```python\naccount = {\"owner\": \"Анна\", \"balance\": 100}\n\ndef deposit(acc, amount):\n    acc[\"balance\"] += amount\n\ndeposit(account, 50)\nprint(account[\"balance\"])   # 150\n```\n\nThis style is called **procedural**. It works great for small programs. But as a program grows, dozens of dictionaries and hundreds of functions appear in it, and it becomes hard to understand: which function works with which data? Can a dictionary with information about a student be passed to `deposit`? Who else changes the `\"balance\"` key?\n\n### The main idea of OOP\n**Object-oriented programming (OOP)** is a way of building a program out of **objects**. An object brings together in one place:\n\n- **data** — what the object \"knows\" about itself (the account owner, the balance);\n- **behavior** — what the object \"can do\" (get topped up, withdraw money, report the balance).\n\nInstead of \"a dictionary plus separate functions\" we get \"an account\" that can top itself up: `account.deposit(50)`. You can see right away which data the action works with, and you don't need to search the whole program for it.\n\nOOP resembles the way we describe the real world. A car has data (make, color, speed, fuel level) and behavior (drive, brake, refuel). A cat has a name, an age, a breed; it can meow and sleep. An online store program has objects \"product\", \"cart\", \"order\", \"customer\" — and each has its own data and actions.\n\n### Basic concepts\nIn this lesson we will look at four basic OOP concepts that everything else rests on:\n\n- **class** — a template, a description of what the objects will be like;\n- **object** — a specific \"thing\" created from a class;\n- **attribute** — data stored by an object;\n- **method** — an action an object can perform.\n\nIn the next lessons of this block you will learn how to conveniently set an object's data when it is created (`__init__` and `self`), and then the big ideas of OOP: inheritance, encapsulation and polymorphism.\n\n> OOP is not a replacement for functions but one more tool. In real Python programs, classes and ordinary functions live together perfectly well.\n\n## Classes\n### A class is a template\nA **class** is a description (a blueprint, a template) for creating objects. It says what data the objects will have and what they will be able to do. A good analogy is a house blueprint: many houses can be built from one blueprint. They are all built the same way, but different people live in each one and each has its own furniture.\n\n### You have already used classes\nSurprise: you have been meeting classes since the very first lessons. The `type()` function shows exactly the class of a value:\n\n```python\nprint(type(42))          # <class 'int'>\nprint(type(\"привет\"))    # <class 'str'>\nprint(type([1, 2]))      # <class 'list'>\nprint(type({\"a\": 1}))    # <class 'dict'>\n```\n\nThe word `class` in the output is no accident: `int`, `str`, `list`, `dict` are classes built into Python. The `str` class describes what any string can do, the `list` class what any list can do. Even the functions `int()`, `str()`, `list()` that you used to convert values are actually calls to classes that create new objects.\n\n### Your own class\nPython lets you describe your own classes. A class is created with the `class` keyword, followed by the class name and a colon. The body of the class is indented:\n\n```python\nclass Cat:\n    pass\n\nprint(Cat)       # <class '__main__.Cat'>\n```\n\nYou already know the `pass` statement: it means \"there is nothing here yet\". Such a class is empty, but it already exists, and objects can be created from it. `__main__` in the output is the name of the main program: this is how Python shows that the class was created in your file.\n\n### How to name classes\nBy common convention, class names are written in **CamelCase**: each word starts with a capital letter, without underscores — `Cat`, `BankAccount`, `ShoppingCart`. Variable and function names, as you remember, are written in `snake_case`: `cat_name`, `get_total`. You can tell from the look of a name right away: `Book` is a class, `book` is a variable.\n\n## Objects\n### Creating an object\nTo create an object, the class is **called** like a function — with parentheses:\n\n```python\nclass Cat:\n    pass\n\nmurka = Cat()\nbarsik = Cat()\n\nprint(type(murka))              # <class '__main__.Cat'>\nprint(isinstance(murka, Cat))   # True\nprint(isinstance(murka, str))   # False\n```\n\nAn object created from a class is also called an **instance** of the class: \"`murka` is an instance of the `Cat` class\". The words \"object\" and \"instance\" are usually used as synonyms.\n\n### Every call is a new object\nEvery call to `Cat()` creates a **new, separate** object. You can check whether it is the same object with the `is` operator:\n\n```python\na = Cat()\nb = Cat()\nc = a\n\nprint(a is b)    # False — two different cats\nprint(a is c)    # True  — c and a refer to the same object\n```\n\nThe line `c = a` doesn't create a new cat: the variable `c` becomes a second name for the same object. This is the same behavior you saw with lists: `b = a` doesn't copy a list.\n\n### How an object is printed\nIf you print an object of your own class, Python shows the class name and the object's address in memory:\n\n```python\nprint(Cat())     # <__main__.Cat object at 0x7f3a2c1b5d90>\n```\n\nEach object has its own address, and it changes from run to run. Later you will learn to define nice output for your objects; for now, print their data — the attributes.\n\n### A common mistake: forgotten parentheses\n```python\ncat = Cat        # no parentheses!\nprint(cat)       # <class '__main__.Cat'> — this is the class itself, not a cat\n```\n\nWithout parentheses no object is created: the variable gets the class itself. Always write `Cat()`.\n\n### Built-in objects\nAll values in Python are objects: the number `5` is an object of the `int` class, the string `\"кот\"` is an object of the `str` class, the list `[1, 2]` is an object of the `list` class. You can also create an object of a built-in class by calling the class:\n\n```python\ns = str(123)          # an object of the str class\nnums = list(\"abc\")    # an object of the list class\nprint(s, nums)        # 123 ['a', 'b', 'c']\n```\n\n## Object attributes\n### What an attribute is\nAn **attribute** is a value attached to an object and accessible by name with a dot: `object.name`. Attributes store an object's data.\n\nYou have already come across attributes. A complex number has the attributes `real` (the real part) and `imag` (the imaginary part), and a file from the previous lesson has the attributes `name` and `closed`:\n\n```python\nz = complex(3, 4)\nprint(z.real)       # 3.0\nprint(z.imag)       # 4.0\n```\n\nNote: there are no parentheses after the attribute name. `z.real` is a value, not an action.\n\n### Attributes of your own objects\nYou can create an attribute on an object of your own class with a simple assignment using a dot:\n\n```python\nclass Cat:\n    pass\n\nmurka = Cat()\nmurka.name = \"Мурка\"\nmurka.age = 3\n\nprint(murka.name)   # Мурка\nprint(murka.age)    # 3\nprint(f\"{murka.name}, {murka.age} года\")   # Мурка, 3 года\n```\n\nThe line `murka.name = \"Мурка\"` reads like this: \"the `name` attribute of the `murka` object equals `\"Мурка\"`\". You can work with an attribute like an ordinary variable: read it, change it, use it in expressions:\n\n```python\nmurka.age = murka.age + 1\nmurka.age += 1\nprint(murka.age)    # 5\n```\n\n### Each object has its own attributes\nAttributes are stored in the object itself, so they are independent for different objects:\n\n```python\nmurka = Cat()\nmurka.name = \"Мурка\"\n\nbarsik = Cat()\nbarsik.name = \"Барсик\"\n\nprint(murka.name, barsik.name)   # Мурка Барсик\nbarsik.name = \"Барсик Великий\"\nprint(murka.name)                # Мурка — unchanged\n```\n\nBut if two variables refer to **one** object, a change made through one variable is visible through the other:\n\n```python\ncat1 = Cat()\ncat1.name = \"Мурка\"\ncat2 = cat1\ncat2.name = \"Маркиза\"\nprint(cat1.name)    # Маркиза\n```\n\n### A nonexistent attribute\nIf you access an attribute that hasn't been created, an `AttributeError` exception occurs:\n\n```python\ntom = Cat()\nprint(tom.name)\n# AttributeError: 'Cat' object has no attribute 'name'\n```\n\nThis error can be caught with `try`/`except AttributeError`. You can't add new attributes to built-in objects like strings and numbers — that is also an `AttributeError`: `\"abc\".name = 1` won't work.\n\n### A function that creates an object\nTo avoid repeating the same assignments for every object, it is convenient to write a function that creates an object and fills in its attributes:\n\n```python\nclass Book:\n    pass\n\ndef make_book(title, author, pages):\n    book = Book()\n    book.title = title\n    book.author = author\n    book.pages = pages\n    return book\n\nb1 = make_book(\"Война и мир\", \"Толстой\", 1300)\nb2 = make_book(\"Муму\", \"Тургенев\", 40)\nprint(b1.title, b2.pages)   # Война и мир 40\n```\n\nObjects can be stored in lists and dictionaries, passed to functions and returned from them — like any other values:\n\n```python\nbooks = [b1, b2]\nfor b in books:\n    print(f\"{b.title} — {b.author}\")\n# Война и мир — Толстой\n# Муму — Тургенев\n```\n\n> In the next lesson you will learn the special method `__init__`, which does the work of the `make_book` function by itself, right when `Book(...)` is called. This is the main way to set attributes in real programs.\n\n## Object methods\n### What a method is\nA **method** is a function that belongs to an object and works with its data. A method is called with a dot and always with parentheses: `object.method(arguments)`.\n\nYou have been using methods since the block on strings:\n\n```python\ns = \"привет, мир\"\nprint(s.upper())          # ПРИВЕТ, МИР\nprint(s.count(\"и\"))       # 2\nprint(s.split(\", \"))      # ['привет', 'мир']\n\nnums = [3, 1, 2]\nnums.append(5)\nnums.sort()\nprint(nums)               # [1, 2, 3, 5]\n```\n\nCompare a method with an ordinary function. The function `len(s)` is separate; we pass the string to it in parentheses. The method `s.upper()` is part of the string itself: it \"knows\" which string to work with because it was called through it. The methods `upper`, `count`, `split` are described in the `str` class, so every string has them. The methods `append` and `sort` are described in the `list` class, and every list has them, but a string doesn't:\n\n```python\n\"abc\".append(\"d\")\n# AttributeError: 'str' object has no attribute 'append'\n```\n\n### Methods that change the object and methods that return a result\nSome methods **change the object itself** (`append`, `sort`, `pop` of a list), others **return a new value** and don't touch the object (all string methods, since strings are immutable):\n\n```python\nword = \"кот\"\nword.upper()          # the result wasn't saved anywhere\nprint(word)           # кот — the string didn't change\nword = word.upper()\nprint(word)           # КОТ\n```\n\n### Your own method\nA method of your own class is created with the `def` statement **inside the class body** (indented). A method has a mandatory first parameter, which by convention is called `self`:\n\n```python\nclass Cat:\n    def meow(self):\n        return \"Мяу!\"\n\nmurka = Cat()\nprint(murka.meow())     # Мяу!\n```\n\nWhen you write `murka.meow()`, Python itself passes the object through which the method was called — that is, `murka` — into the `self` parameter. That's why you don't need to write anything in the parentheses when calling it. Through `self` the method reaches the attributes of **its own** object:\n\n```python\nclass Cat:\n    def describe(self):\n        return f\"{self.name}, {self.age} года\"\n\nmurka = Cat()\nmurka.name = \"Мурка\"\nmurka.age = 3\nbarsik = Cat()\nbarsik.name = \"Барсик\"\nbarsik.age = 2\n\nprint(murka.describe())    # Мурка, 3 года\nprint(barsik.describe())   # Барсик, 2 года\n```\n\nThere is one `describe` method for the whole class, but when `murka.describe()` is called, `self` gets `murka`, and when `barsik.describe()` is called, it gets `barsik`. In fact, `murka.describe()` is the same as `Cat.describe(murka)`.\n\n> More about `self` and about setting attributes when an object is created is in the next lesson. For now, remember the rule: the first parameter of a method is `self`, and inside a method the object's data is accessed through `self.name`.\n\n### Methods with parameters and methods that change attributes\nAfter `self` a method can have ordinary parameters. A method can also change the object's attributes:\n\n```python\nclass Account:\n    def deposit(self, amount):\n        self.balance += amount\n\n    def can_pay(self, price):\n        return self.balance >= price\n\nacc = Account()\nacc.balance = 100\nacc.deposit(50)\nprint(acc.balance)          # 150\nprint(acc.can_pay(200))     # False\n```\n\nWhen `acc.deposit(50)` is called, `self` gets `acc`, and `amount` gets 50. Compare this with the procedural example from the beginning of the lesson: there the dictionary had to be passed to the function explicitly, while here the account can top itself up.\n\nOne method can call another method of the same object — also through `self`:\n\n```python\nclass Rect:\n    def area(self):\n        return self.w * self.h\n\n    def is_bigger(self, other):\n        return self.area() > other.area()\n\nr1 = Rect()\nr1.w, r1.h = 3, 4\nr2 = Rect()\nr2.w, r2.h = 2, 5\nprint(r1.area(), r2.area())   # 12 10\nprint(r1.is_bigger(r2))       # True\n```\n\n### Typical mistakes with methods\n- **Forgetting `self`** in the definition: `def meow():`. Calling `murka.meow()` gives `TypeError: Cat.meow() takes 0 positional arguments but 1 was given` — Python passed the object, but there is nowhere to receive it.\n- **Forgetting the parentheses** when calling: `print(murka.meow)` prints not «Мяу!» but `<bound method Cat.meow of ...>` — the method itself, not the result of its work.\n- **The method uses an attribute that doesn't exist**: if you call `describe()` on a cat without a `name` attribute, you get `AttributeError`. Set the attributes first, then call the methods.\n- **Accessing an attribute without `self`**: inside a method, `return name` looks for a variable `name`, not the object's attribute, and raises `NameError`. You need `self.name`.\n\n## Summary\n- OOP is a way of building a program out of objects that combine data and behavior.\n- A **class** is a template; it is created with the statement `class Name:`. Class names are written in CamelCase.\n- An **object** (instance) is created by calling the class: `obj = Name()`. Every call is a new object.\n- **Attributes** are an object's data: `obj.name = \"...\"`, `print(obj.name)`. Each object has its own attributes; accessing a nonexistent one gives `AttributeError`.\n- **Methods** are functions inside a class; the first parameter `self` is the object itself. Call: `obj.method()`.\n- All values in Python are objects of built-in classes (`int`, `str`, `list`...), and string and list methods are methods of these classes.",
  "tasks": [
   {
    "q": "A string is an object of the str class, which has methods. Read a word and print: the result of isinstance(word, str), the word in upper case (the upper() method), the number of letters «а» in the word (the count() method) and the word with all «а» replaced by «о» (the replace() method).\n\nInput:\nOne line — a word made of lowercase Russian letters.\n\nOutput:\nFour lines: True, the word in upper case, the number of letters «а», the word after the replacement.",
    "method": "All the methods are called with a dot on the word object: word.upper(), word.count(...), word.replace(...). They are described in the str class and so every string has them. The string itself doesn't change: the methods return new values."
   },
   {
    "q": "Create a complex number by calling the class complex(a, b) and print its real and imag attributes, as well as the object's type.\n\nInput:\nOne line — two integers a and b separated by a space.\n\nOutput:\nThree lines:\n1) «real = X»;\n2) «imag = Y»;\n3) the result of type(z).",
    "method": "complex(a, b) creates an object of the complex class. Its real and imag attributes are read with a dot without parentheses — they are data, not methods. They are always floating-point numbers, so they are printed like 3.0."
   },
   {
    "q": "Create an empty class Book (the body is pass). Create an object of this class and give it the attributes title, author and pages (the number of pages, an integer). Print a description of the book using the object's attributes.\n\nInput:\nThree lines: the title, the author, the number of pages (an integer).\n\nOutput:\nOne line of the form «Название» — Автор, N стр. (Title — Author, N pages; the title is in «guillemets», \"стр.\" stays as is).",
    "method": "An object is created by calling the class with parentheses: Book(). Attributes appear when you assign with a dot: book.title = .... They are read the same way, with a dot."
   },
   {
    "q": "Create an empty class Point and two objects p1 and p2 with attributes x and y. Then execute c = p1 and move the point c: increase c.x by dx. Print the coordinates of p1 and p2, the result of p1 is c and the result of p1 is p2.\n\nInput:\nThe first line — x and y of the first point (integers separated by a space).\nThe second line — x and y of the second point.\nThe third line — an integer dx.\n\nOutput:\nFour lines:\n1) «p1: x y»;\n2) «p2: x y»;\n3) the value of p1 is c;\n4) the value of p1 is p2.",
    "method": "c = p1 doesn't create a new point: c and p1 are two names of one object, so the move made through c is visible in p1. p2 is a separate object, and its attributes don't change, even if its coordinates are the same as p1's."
   },
   {
    "q": "Create an empty class Student and a function make_student(name, grade) that creates a Student object, gives it the attributes name and grade and returns it. Collect the students in a list and print the names of those whose grade is at least 4, and then their count.\n\nInput:\nThe first line is an integer n (from 1 to 10).\nThen n lines: a name and a grade (an integer from 2 to 5) separated by a space.\n\nOutput:\nThe names of the students with a grade of 4 or 5, one per line (in input order), then the line «Хорошистов и отличников: N» (good and excellent students).",
    "method": "The make_student function saves you from repeating three assignments for each student. Objects are stored in a list like ordinary values, and in the loop the attributes s.grade and s.name are read from each one."
   },
   {
    "q": "Create a class Rectangle with two methods: area() returns the area (w * h), perimeter() returns the perimeter. Set the attributes w and h on the object after it is created. Print the area and the perimeter by calling the methods.\n\nInput:\nOne line — the width and the height (positive integers separated by a space).\n\nOutput:\nTwo lines: «Площадь: S» (area) and «Периметр: P» (perimeter).",
    "method": "Methods are described inside the class with def; the first parameter is self. When r.area() is called, Python passes the object r into self, and the method reads its attributes self.w and self.h. Don't forget the parentheses when calling a method.",
    "starter": "class Rectangle:\n    def area(self):\n        # return the area\n        pass\n\n    def perimeter(self):\n        # return the perimeter\n        pass\n\n"
   },
   {
    "q": "Create a class Counter with the methods inc() (increases the value attribute by 1), dec() (decreases it by 1, but not below 0) and reset() (sets value to 0). After creating the object, set value = 0. Execute the commands and print the counter value after each one.\n\nInput:\nThe first line is an integer n (from 1 to 15).\nThen n lines — the commands inc, dec or reset.\n\nOutput:\nn lines — the value of value after each command.",
    "method": "The methods change the attribute of their object through self.value. The check in dec() keeps the counter from going negative. The value attribute must be created before the first method call, otherwise self.value += 1 raises AttributeError."
   },
   {
    "q": "Create a class Account (a bank account) with the methods deposit(amount) — a top-up, and withdraw(amount) — a withdrawal: if there is enough money, the method decreases balance and returns True; otherwise it changes nothing and returns False. Set the initial balance as an attribute after creating the object.\n\nInput:\nThe first line is the initial balance (a non-negative integer).\nThe second line is an integer n (from 1 to 10).\nThen n lines: «+ amount» (a top-up) or «- amount» (a withdrawal).\n\nOutput:\nFor each withdrawal operation, the line «Списано» (withdrawn) or «Недостаточно средств» (insufficient funds). At the end, the line «Баланс: N» (balance).",
    "method": "After self a method has ordinary parameters: when acc.withdraw(30) is called, self gets acc, and amount gets 30. withdraw returns True or False, and the main program decides what to print based on this value."
   },
   {
    "q": "Create a class Text with the attribute content (a string set after the object is created) and the methods: words() returns the number of words, longest() returns the longest word (for equal lengths, the first of them), shout() returns the text in upper case with «!» at the end.\n\nInput:\nOne line — a text of words separated by spaces (at least one word).\n\nOutput:\nThree lines:\n1) «Слов: N» (words);\n2) «Самое длинное: СЛОВО» (the longest: WORD);\n3) the result of shout().",
    "method": "All three methods work with one attribute self.content, and inside them you can call string methods: split(), upper(). The strict comparison > keeps the first of the words of equal length."
   },
   {
    "q": "Create a class Stack with the attribute items (a list, set to empty after the object is created) and the methods: push(x) puts an element on top, pop() removes and returns the top element, and if the stack is empty, it returns None; size() returns the number of elements. Execute the commands.\n\nInput:\nThe first line is an integer n (from 1 to 15).\nThen n lines: «push WORD», «pop» or «size».\n\nOutput:\nFor pop — the removed element, or «пусто» (empty) if the stack is empty. For size — the number of elements. push prints nothing.",
    "method": "A Stack object stores data (the list self.items) and provides actions on it. The pop() method of the Stack object calls the pop() method of the list inside itself — different classes can have methods with the same names. The check for None is done with the is operator."
   }
  ],
  "quiz": [
   {
    "q": "What does an object combine in OOP?",
    "o": [
     "Only data",
     "Only functions",
     "Data (attributes) and behavior (methods)",
     "Files and folders"
    ],
    "e": "The main idea of OOP is that data and the actions on it are stored together, in an object."
   },
   {
    "q": "What is a class?",
    "o": [
     "A specific object",
     "A template (blueprint) from which objects are created",
     "A built-in function",
     "A type of error"
    ],
    "e": "A class describes what the objects will be like, and the objects themselves are created from it."
   },
   {
    "q": "What will print(type(\"кот\")) print?",
    "o": [
     "<class 'str'>",
     "str",
     "кот",
     "<class 'list'>"
    ],
    "e": "Strings are objects of the built-in str class, and type() shows exactly the class."
   },
   {
    "q": "How do you create an object of the Dog class?",
    "o": [
     "d = Dog",
     "d = new Dog()",
     "d = Dog()",
     "d = class Dog"
    ],
    "e": "An object is created by calling the class with parentheses. Without parentheses, the variable gets the class itself."
   },
   {
    "q": "What will the program print?\n\nclass Cat:\n    pass\n\na = Cat()\nb = Cat()\nprint(a is b)",
    "o": [
     "True",
     "False",
     "None",
     "An error"
    ],
    "e": "Every call to Cat() creates a new, separate object."
   },
   {
    "q": "What will the program print?\n\nclass Cat:\n    pass\n\na = Cat()\na.name = \"Мурка\"\nb = a\nb.name = \"Барсик\"\nprint(a.name)",
    "o": [
     "Мурка",
     "Барсик",
     "None",
     "AttributeError"
    ],
    "e": "b = a doesn't create a copy: a and b are the same object, so the change is visible through a."
   },
   {
    "q": "What will happen?\n\nclass Cat:\n    pass\n\ntom = Cat()\nprint(tom.age)",
    "o": [
     "0 is printed",
     "None is printed",
     "AttributeError",
     "NameError"
    ],
    "e": "The age attribute wasn't created, so accessing it raises AttributeError."
   },
   {
    "q": "How does accessing an attribute differ from accessing a method?",
    "o": [
     "It doesn't",
     "An attribute is written without parentheses (z.real), a method is called with parentheses (s.upper())",
     "A method is written without parentheses",
     "Only strings have attributes"
    ],
    "e": "An attribute is a value; a method is an action that has to be called with parentheses."
   },
   {
    "q": "What is passed into the self parameter when r.area() is called?",
    "o": [
     "Nothing",
     "The Rectangle class",
     "The object r itself",
     "The number 0"
    ],
    "e": "Python automatically passes the object through which the method was called into the first parameter self."
   },
   {
    "q": "What will the program print?\n\nclass Dog:\n    def bark(self):\n        return \"Гав\"\n\nd = Dog()\nprint(d.bark)",
    "o": [
     "Гав",
     "<bound method Dog.bark of ...>",
     "None",
     "TypeError"
    ],
    "e": "Without parentheses the method isn't called: the method itself is printed, not the result of its work."
   }
  ]
 }
});
