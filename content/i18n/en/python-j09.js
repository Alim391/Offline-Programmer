addTranslations("en", {
 "pyj-5-6": {
  "body": "## Where extra characters come from\nData rarely arrives perfectly clean. A user accidentally types a space before or after their login, copying text from a spreadsheet grabs a tab character, lines read from a file end with the newline character `\\n`, and numbers use a comma instead of a decimal point. If you don't tidy this up, your program will start making mistakes:\n\n```python\nlogin = \"  admin \"\nprint(len(login))             # 8 — but the word admin has only 5 letters\nprint(\"[\" + login + \"]\")      # [  admin ]\nprint(\"admin \" in login)      # True\nprint(\" admin\" in \"admin\")    # False\n```\n\nToday we'll look at four methods that help you tidy up a string:\n\n- `strip()` — removes extra characters from **both ends** of a string;\n- `lstrip()` — only from the **left**;\n- `rstrip()` — only from the **right**;\n- `replace()` — replaces one piece of text with another **throughout the whole string**.\n\nLike the case methods from the previous lesson, none of them **change** the original string (strings are immutable); instead they **return a new one**. You need to store the result in a variable or use it right away: `s = s.strip()`.\n\n### Trick: show the edges of a string\nA space is invisible on the screen, so when working with these methods it's handy to print the string inside square brackets. Then you can see exactly where it starts and ends:\n\n```python\ns = \"   кот   \"\nprint(s)                  #    кот\nprint(\"[\" + s + \"]\")      # [   кот   ]\nprint(f\"[{s}]\")           # [   кот   ] — the same thing with an f-string\n```\n\nWe'll use this trick throughout the lesson.\n\n## What whitespace characters are\nBy \"whitespace\" Python means not only the ordinary space but also other invisible characters that spread text apart:\n\n- `\" \"` — an ordinary space;\n- `\"\\t\"` — a tab (a wide indent);\n- `\"\\n\"` — a newline;\n- `\"\\r\"` — a carriage return (found in Windows files as the pair `\\r\\n`);\n- rare characters such as the non-breaking space, which gets into text when you copy from web pages.\n\nThe methods `strip()`, `lstrip()` and `rstrip()`, called **without arguments**, remove all of these characters.\n\n## The strip() method\n`s.strip()` returns a copy of the string with all whitespace characters removed from the **beginning and the end**. Spaces **inside** the string are left alone.\n\n```python\ns = \"   Привет, мир!   \"\nprint(\"[\" + s.strip() + \"]\")    # [Привет, мир!]\n\nt = \"\\t  много   пробелов   внутри \\n\"\nprint(\"[\" + t.strip() + \"]\")    # [много   пробелов   внутри]\nprint(len(t), len(t.strip()))   # 30 25\n```\n\nThe spaces between the words stayed: `strip()` works only with the edges of the string. Comparing the lengths before and after cleaning shows how many characters were removed.\n\n### Cleaning input\nThe `input()` function removes only the newline at the end, not spaces. That's why a very common pattern in programs is to clean the input right when you read it:\n\n```python\nname = input().strip()     # the user typed: \"   Анна  \"\nprint(f\"Привет, {name}!\")  # Привет, Анна!\n```\n\nIt's often combined with the case methods into a **chain**: each method returns a string, and the next method is applied to it immediately.\n\n```python\nanswer = \"  Да \\t\"\nprint(\"[\" + answer.strip().lower() + \"]\")   # [да]\n```\n\n### Empty result\nIf a string consists only of spaces, `strip()` returns an empty string — its length is 0:\n\n```python\ns = \"     \"\nprint(\"[\" + s.strip() + \"]\")    # []\nprint(len(s.strip()))           # 0\n```\n\n### strip() with an argument\n`strip()` has an optional argument — a string of characters to remove **instead of** whitespace:\n\n```python\nprint(\"***Важно!***\".strip(\"*\"))            # Важно!\nprint(\"---==заголовок==---\".strip(\"-=\"))    # заголовок\nprint(\"000123000\".strip(\"0\"))               # 123\n```\n\nIt's very important to understand how the argument works: it is a **set of individual characters**, not a piece of text. The method cuts **any** characters from the set off the edges, in any order and any number, until it meets a character that isn't in the set.\n\n```python\nprint(\"www.example.com\".strip(\"cmowz.\"))    # example\n```\n\nOn the left, `w`, `w`, `w`, `.` were removed — they are all in the set. On the right, `m`, `o`, `c`, `.` were removed. The word `example` starts and ends with `e`, and that letter isn't in the set, so the removal stopped.\n\nIf you pass an argument, ordinary spaces **are no longer** removed — unless, of course, they are in the set:\n\n```python\nprint(\"[\" + \"  *текст*  \".strip(\"*\") + \"]\")    # [  *текст*  ]\nprint(\"[\" + \"  *текст*  \".strip(\" *\") + \"]\")   # [текст]\n```\n\nIn the first case there are spaces at the edges, and they aren't in the set — the method stopped immediately. In the second case a space was added to the set, and everything extra was removed.\n\n### Pitfall: strip() removes characters, not a word\n```python\nfilename = \"report.txt\"\nprint(filename.rstrip(\".txt\"))    # repor — the letter \"t\" is gone!\n```\n\nThe method removed the characters `t`, `x`, `t`, `.` from the right, and then one more `t` from the word `report`, because the letter `t` is in the set. To cut off exactly an ending, Python has a separate method — more on it at the end of the lesson.\n\n## The lstrip() method\n`s.lstrip()` removes characters only at the **beginning** of the string (on the left). The end of the string is left untouched.\n\n```python\ns = \"   отступ слева и справа   \"\nprint(\"[\" + s.lstrip() + \"]\")    # [отступ слева и справа   ]\n```\n\nWith an argument it works like `strip()`, but only on the left edge:\n\n```python\nprint(\"0007\".lstrip(\"0\"))           # 7\nprint(\"[\" + \"0000\".lstrip(\"0\") + \"]\")   # [] — everything was removed\nprint(\"###Заголовок\".lstrip(\"#\"))   # Заголовок\nprint(\"--a--\".lstrip(\"-\"))          # a--\n```\n\n### How many characters were removed\nBy comparing the length of a string before and after `lstrip()`, you can easily find out how many characters were on the left. This is how you determine the level of a heading in Markdown or the size of an indent in code:\n\n```python\nline = \"### Раздел\"\nlevel = len(line) - len(line.lstrip(\"#\"))\nprint(level)          # 3\n\ncode = \"        return x\"\nindent = len(code) - len(code.lstrip(\" \"))\nprint(indent)         # 8\n```\n\n### The website address pitfall\n```python\nurl = \"https://site.ru\"\nprint(url.lstrip(\"https://\"))    # ite.ru — the \"s\" is gone!\n```\n\nThe character set `h t p s : /` contains the letter `s`, so the first letter of the domain was removed too. Remember: `lstrip()` and its siblings think in **characters**, not words.\n\n## The rstrip() method\n`s.rstrip()` removes characters only at the **end** of the string (on the right).\n\n```python\ns = \"   текст   \"\nprint(\"[\" + s.rstrip() + \"]\")    # [   текст]\n```\n\nA common use is removing the newline at the end while keeping the indent at the beginning:\n\n```python\nline = \"    print(x)\\n\"\nprint(\"[\" + line.rstrip() + \"]\")       # [    print(x)]\nprint(\"[\" + line.rstrip(\"\\n\") + \"]\")   # [    print(x)]\n```\n\n`rstrip(\"\\n\")` removes only newlines and keeps, for example, meaningful spaces at the end. Without an argument, `rstrip()` removes all whitespace characters on the right.\n\nWith an argument:\n\n```python\nprint(\"Привет!!!\".rstrip(\"!\"))            # Привет\nprint(\"3.1400\".rstrip(\"0\"))               # 3.14\nprint(\"10.000\".rstrip(\"0\").rstrip(\".\"))   # 10\n```\n\nThe last example is a chain: first we remove the trailing zeros, then the decimal point if it ends up last. This is a neat way to print numbers without extra zeros. Note: `\"10.000\".rstrip(\"0\")` gives `\"10.\"` — the zeros before the point are untouched, because the point stopped the removal.\n\n### Comparing the three methods\n```python\ns = \"..::текст::..\"\nprint(s.strip(\".:\"))     # текст\nprint(s.lstrip(\".:\"))    # текст::..\nprint(s.rstrip(\".:\"))    # ..::текст\n```\n\n## Removing a whole prefix or suffix\nSince `strip()` removes a set of characters, how do you cut off exactly one word at the beginning or the end? There are two methods for this (they appeared in Python 3.9):\n\n- `s.removeprefix(p)` — if the string starts with `p`, returns the string without that beginning; otherwise returns the string unchanged;\n- `s.removesuffix(p)` — the same for the ending.\n\n```python\nprint(\"report.txt\".removesuffix(\".txt\"))        # report\nprint(\"report.pdf\".removesuffix(\".txt\"))        # report.pdf — no such ending\nprint(\"https://site.ru\".removeprefix(\"https://\"))  # site.ru\nprint(\"ababc\".removeprefix(\"ab\"))               # abc — only once\nprint(\"ababc\".lstrip(\"ab\"))                     # c — while here all a's and b's in a row go\n```\n\n> Need to remove spaces or repeated characters — use strip, lstrip, rstrip. Need to remove a specific word, extension or protocol — use removeprefix and removesuffix.\n\n## The replace() method\n`s.replace(old, new)` returns a copy of the string in which **all** occurrences of the substring `old` are replaced with `new`:\n\n```python\nprint(\"2024-01-15\".replace(\"-\", \".\"))       # 2024.01.15\nprint(\"3,14\".replace(\",\", \".\"))             # 3.14\nprint(\"мама мыла раму\".replace(\"а\", \"о\"))   # момо мыло рому\n```\n\nThe first argument is what we're looking for, the second is what we replace it with. Both parts can be of any length, including different lengths:\n\n```python\nprint(\"Привет, мир\".replace(\"мир\", \"Python\"))   # Привет, Python\nprint(\"a+b\".replace(\"+\", \" плюс \"))             # a плюс b\n```\n\n### Replacement works on substrings and is case-sensitive\n```python\ntext = \"Мой кот любит котлеты. Кот спит.\"\nprint(text.replace(\"кот\", \"пёс\"))\n# Мой пёс любит пёслеты. Кот спит.\n```\n\n(The text means \"My cat loves cutlets. The cat is sleeping.\"; «кот» is \"cat\", «пёс» is \"dog\".) The example shows two features at once:\n\n- replacement works on **substrings**, not on words: «котлеты» (cutlets) turned into «пёслеты», because it contains «кот»;\n- replacement is **case-sensitive**: «Кот» with a capital letter didn't change.\n\nIf case doesn't matter, convert the text to one case first:\n\n```python\ntext = \"Python, PYTHON, python\"\nprint(text.lower().replace(\"python\", \"Java\"))   # Java, Java, Java\n```\n\n### You need to store the result\n```python\ns = \"hello world\"\ns.replace(\"world\", \"Python\")   # the result is lost\nprint(s)                       # hello world\n\ns = s.replace(\"world\", \"Python\")\nprint(s)                       # hello Python\n```\n\n### If the substring isn't found\nThere's no error — you get a copy of the original string:\n\n```python\nprint(\"abc\".replace(\"x\", \"y\"))   # abc\n```\n\n### Removing a substring\nTo remove a substring, replace it with the empty string `\"\"`. Unlike `strip()`, `replace()` works **across the whole string**, not just at the edges:\n\n```python\ns = \"  много   лишних  пробелов  \"\nprint(\"[\" + s.replace(\" \", \"\") + \"]\")    # [многолишнихпробелов]\n```\n\nSeveral removals in a row are written as a chain:\n\n```python\nphone = \"+7 (912) 345-67-89\"\ndigits = phone.replace(\" \", \"\").replace(\"(\", \"\").replace(\")\", \"\").replace(\"-\", \"\")\nprint(digits)    # +79123456789\n```\n\nEach `replace()` returns a new string, and the next one is applied to it.\n\n### Third argument: how many replacements to make\n`s.replace(old, new, count)` replaces **at most** the first `count` occurrences (from left to right):\n\n```python\ns = \"a-b-c-d\"\nprint(s.replace(\"-\", \"+\", 1))   # a+b-c-d\nprint(s.replace(\"-\", \"+\", 2))   # a+b+c-d\nprint(s.replace(\"-\", \"+\", 0))   # a-b-c-d — no replacements at all\nprint(s.replace(\"-\", \"+\", -1))  # a+b+c+d — a negative number: replace all\n```\n\n### Replacements don't overlap\n`replace()` scans the string from left to right, and after a replacement continues searching **after** the found fragment. The inserted text is not checked again:\n\n```python\nprint(\"aaaa\".replace(\"aa\", \"b\"))     # bb\nprint(\"aaa\".replace(\"aa\", \"b\"))      # ba\nprint(\"ab\".replace(\"a\", \"aa\"))       # aab\n```\n\n### The order of replacements in a chain matters\nIf one replacement creates text that the next one affects, the result depends on the order:\n\n```python\ns = \"кот и пёс\"\nprint(s.replace(\"кот\", \"пёс\").replace(\"пёс\", \"кот\"))   # кот и кот — wrong!\n```\n\n(«кот и пёс» means \"cat and dog\".) The first replacement produced «пёс и пёс», and the second turned both words into «кот». The solution is a temporary marker that definitely doesn't occur in the text:\n\n```python\ns = \"кот и пёс\"\ns = s.replace(\"кот\", \"#\").replace(\"пёс\", \"кот\").replace(\"#\", \"пёс\")\nprint(s)     # пёс и кот\n```\n\n### How many replacements were made\nYou can count how many times a substring occurs using lengths: remove all occurrences and see how many characters shorter the string became. Each occurrence took up `len(old)` characters:\n\n```python\ns = \"ошибка, ошибка, предупреждение\"\nold = \"ошибка\"\nremoved = len(s) - len(s.replace(old, \"\"))\nprint(removed // len(old))      # 2\n```\n\nIn the next lesson you'll learn the `count()` method, which does this in a single command.\n\n### Numbers with a comma\nA common practical task: the user enters a decimal number with a comma, but `float()` understands only a point:\n\n```python\ntext = \"3,5\"\nx = float(text.replace(\",\", \".\"))\nprint(x * 2)          # 7.0\n```\n\nIf the number has spaces between digit groups, remove them too: `\"1 234,5\".replace(\" \", \"\").replace(\",\", \".\")` gives `\"1234.5\"`.\n\n### replace() and iterating over a string\nYou can also call methods inside a `for ch in s` loop, which you know from the lesson on iterating over a string. For example, let's remove all vowels from a text by iterating over a string containing the set of vowels:\n\n```python\ntext = \"программирование\"\nfor ch in \"аеиоуыэюя\":\n    text = text.replace(ch, \"\")\nprint(text)     # пргрммрвн\n```\n\nOn each step of the loop the next vowel is removed from the text, and the result is written back to `text`.\n\n## Common mistakes\n- **Not storing the result.** `s.strip()` or `s.replace(\"a\", \"b\")` without an assignment changes nothing in `s`.\n- **Thinking strip() with an argument removes a word.** `\"report.txt\".rstrip(\".txt\")` gives `\"repor\"`. Use `removesuffix()`.\n- **Expecting strip() to remove spaces inside the string.** `\"a   b\".strip()` is still `\"a   b\"`. For spaces inside you need `replace()`.\n- **Passing an argument and forgetting about spaces.** `\"  *x*  \".strip(\"*\")` doesn't remove spaces.\n- **Expecting whole words to be replaced.** `replace(\"кот\", \"пёс\")` will also replace «кот» inside «котёнок» (kitten).\n- **Forgetting about case.** `replace()` won't find «Кот» if it's looking for «кот».\n- **A chain of replace() calls spoils what was already replaced.** Use a temporary marker.\n\n## Practical tips\n- Clean input right when you read it: `s = input().strip()`.\n- For debugging, print the string in square brackets — that way you can see spaces at the edges.\n- Use `rstrip(\"\\n\")` instead of `strip()` when it's important to keep the indent at the beginning of the line.\n- To find out how many characters a method cut off, compare the lengths before and after: `len(s) - len(s.lstrip())`.\n- Before `float()`, replace the comma with a point: `float(s.replace(\",\", \".\"))`.",
  "tasks": [
   {
    "q": "Read a string and remove the spaces at its beginning and end. To make it visible where the string starts and ends, print the result in square brackets.\n\nInput:\nOne line — arbitrary text that may have spaces at the beginning and end; length from 1 to 100 characters.\n\nOutput:\nOne line: the character «[», the cleaned text, the character «]» — with no spaces between the brackets and the text (for example, «[Анна]»).",
    "method": "The strip() method without arguments removes all whitespace characters from both ends of the string and leaves spaces inside untouched. We attach the square brackets with the + operator, so no extra spaces appear between them and the text. You can also write it with an f-string: print(f\"[{s.strip()}]\")."
   },
   {
    "q": "A line of code starts with an indent made of spaces. Count how many spaces are at its beginning, and print this line without the indent.\n\nInput:\nOne line — a line of code from 1 to 100 characters long. It may start with 0 to 40 spaces; after the indent there is at least one non-space character.\n\nOutput:\nTwo lines: the first is the number of spaces at the beginning (an integer), the second is the line without the leading spaces.",
    "method": "lstrip() removes spaces only on the left. The difference between the string's length before and after cleaning is exactly the number of removed characters, i.e. the size of the indent. Spaces at the end of the line and inside it stay in place."
   },
   {
    "q": "The program receives a decimal number written with extra zeros at the end of the fractional part. Print it without the extra zeros. If after removing the zeros the point ends up last, remove it as well.\n\nInput:\nOne line — a non-negative decimal number with a point, for example «3.1400». It is guaranteed that there is a point and at least one digit before it.\n\nOutput:\nOne line — the same number without zeros at the end of the fractional part, and without the point if the fractional part became empty (for example, «3.1400» → «3.14», «10.000» → «10»).",
    "method": "rstrip(\"0\") cuts off all consecutive zeros on the right and stops at the first character that isn't a zero: either a significant digit or the point. The second call, rstrip(\".\"), removes the point if it ended up last. The zeros before the point are safe: removal happens only from the right edge and stops at the point."
   },
   {
    "q": "The user enters a decimal number with a comma, as is customary in Russia. Convert it to a number and print the doubled value, rounded to two digits after the decimal point.\n\nInput:\nOne line — a decimal number in which the integer and fractional parts are separated by a comma (for example, «3,5»); there may be spaces at the edges. The number is from -1000 to 1000.\n\nOutput:\nOne number — the entered number multiplied by 2 and rounded to 2 digits with the round() function.",
    "method": "float() understands only a point, so first we replace the comma with a point using replace(). strip() removes possible spaces at the edges (although float() tolerates them itself, cleaning input is a good habit). Then we multiply and round: round(x * 2, 2)."
   },
   {
    "q": "A phone number is written with spaces, parentheses and hyphens. Keep only the «+» sign and the digits.\n\nInput:\nOne line — a phone number made of digits, the «+» sign, spaces, parentheses and hyphens; length from 5 to 30 characters.\n\nOutput:\nOne line — the number without spaces, parentheses and hyphens.",
    "method": "Removing a substring means replacing it with the empty string \"\". Each replace() returns a new string, so the calls can be written as a chain: first remove the spaces, then the parentheses, then the hyphens."
   },
   {
    "q": "Replace only the first occurrence of one word in a text with another, leaving the other occurrences unchanged.\n\nInput:\nThree lines: the first is the text (from 1 to 200 characters), the second is what to replace (a non-empty string), the third is what to replace it with (a non-empty string).\n\nOutput:\nOne line — the text in which only the first occurrence is replaced (if there are no occurrences, the text is printed unchanged).\n\nExample: for the text «кот, кот и ещё кот», the word «кот» and the replacement «пёс», the program prints «пёс, кот и ещё кот».",
    "method": "The third argument of replace() limits the number of replacements: replace(old, new, 1) replaces only the first occurrence, counting from the left. If the substring isn't there, replace() simply returns a copy of the string — there will be no error."
   },
   {
    "q": "A heading in Markdown starts with one or more «#» characters, followed by a space and the text. The number of hash signs is the heading level. Print the level and the text of the heading.\n\nInput:\nOne line — a heading: from 1 to 6 «#» characters, then one or more spaces, then the text (from 1 to 80 characters).\n\nOutput:\nTwo lines: the first is the heading level (an integer), the second is the heading text without hash signs and without spaces at the edges.\n\nExample: for «# Python с нуля» the program prints 1 and «Python с нуля».",
    "method": "lstrip(\"#\") cuts off hash signs only on the left until it meets another character (here, a space). The difference in lengths before and after gives the number of hash signs, i.e. the level. The remaining spaces before the text are removed with an ordinary strip()."
   },
   {
    "q": "Count how many times a word occurs in a text. The count() method hasn't been covered yet — use the replace() method and the len() function.\n\nInput:\nTwo lines: the first is the text (from 1 to 200 characters), the second is the word to search for (a non-empty string). Letter case matters.\n\nOutput:\nOne integer — how many times the word occurs in the text.",
    "method": "Remove all occurrences of the word from the text (replace them with the empty string). The text became shorter by (number of occurrences) × (word length) characters. Divide the length difference by the word length using integer division // and you get the number of occurrences."
   },
   {
    "q": "Remove all Russian vowels from a word or phrase — both lowercase and uppercase. Keep the other characters in their original order.\n\nInput:\nOne line — text made of Russian letters, spaces and punctuation marks, length from 1 to 100 characters.\n\nOutput:\nOne line — the same text without the letters «а, е, ё, и, о, у, ы, э, ю, я» in any case.\n\nExamples: «Отличная Идея!» → «тлчн д!», «Эх, ёлки-палки» → «х, лк-плк».",
    "method": "Iterate with a for ch in ... loop over a string containing all the vowels (lowercase and uppercase). On each step, remove the next vowel from the text with replace(ch, \"\") and store the result back in text — otherwise the change will be lost."
   },
   {
    "q": "Swap two words in a text: every occurrence of the first word should become the second, and every occurrence of the second should become the first.\n\nInput:\nThree lines: the first is the text (from 1 to 200 characters, without the «#» character), the second is the first word, the third is the second word. The words are non-empty, different, and neither of them is part of the other.\n\nOutput:\nOne line — the text in which the words have been swapped.\n\nExamples: «кот и пёс» with the words «кот» and «пёс» → «пёс и кот»; «день сменяет ночь, а ночь сменяет день» with «день» and «ночь» → «ночь сменяет день, а день сменяет ночь»; «Да или нет? Нет или да?» with «Да» and «Нет» → «Нет или нет? Да или да?».",
    "method": "If you replace a with b right away and then b with a, all the words will become the same. So first we hide the first word under the temporary marker «#» (it doesn't occur in the text), then replace the second word with the first, and finally replace the marker with the second word."
   }
  ],
  "quiz": [
   {
    "q": "What will print(\"[\" + \"  кот  \".strip() + \"]\") output?",
    "o": [
     "[  кот  ]",
     "[кот]",
     "[кот  ]",
     "[  кот]"
    ],
    "e": "strip() without arguments removes spaces from both ends of the string."
   },
   {
    "q": "What will remain of the string \"  a   b  \" after strip()?",
    "o": [
     "\"ab\"",
     "\"a b\"",
     "\"a   b\"",
     "\"a   b  \""
    ],
    "e": "strip() works only with the edges of the string; spaces inside remain."
   },
   {
    "q": "Which method removes whitespace characters only at the end of a string?",
    "o": [
     "lstrip()",
     "strip()",
     "replace()",
     "rstrip()"
    ],
    "e": "rstrip() — from \"right\"."
   },
   {
    "q": "What will print(\"0007\".lstrip(\"0\")) output?",
    "o": [
     "7",
     "0007",
     "007",
     "70"
    ],
    "e": "lstrip(\"0\") removes all consecutive zeros at the beginning of the string."
   },
   {
    "q": "What will print(\"report.txt\".rstrip(\".txt\")) output?",
    "o": [
     "report",
     "report.",
     "repor",
     "report.txt"
    ],
    "e": "The argument is a set of characters, not a word: t, x, t, . are removed from the right, plus one more t from \"report\"."
   },
   {
    "q": "What will print(\"a-b-c\".replace(\"-\", \"+\")) output?",
    "o": [
     "a+b-c",
     "a+b+c",
     "a-b-c",
     "+"
    ],
    "e": "replace() without a third argument replaces all occurrences."
   },
   {
    "q": "What will print(\"a-b-c\".replace(\"-\", \"\", 1)) output?",
    "o": [
     "ab-c",
     "abc",
     "a-bc",
     "a-b-c"
    ],
    "e": "The third argument 1 means replace only the first occurrence; replacing with \"\" means removing."
   },
   {
    "q": "The variable s = \"hello\". What is s equal to after running the line s.replace(\"h\", \"H\")?",
    "o": [
     "\"Hello\"",
     "\"hello\"",
     "None",
     "An error will occur"
    ],
    "e": "Strings are immutable: replace() returns a new string, and without an assignment the result is lost."
   },
   {
    "q": "What will print(\"aaaa\".replace(\"aa\", \"b\")) output?",
    "o": [
     "bbb",
     "ab",
     "bb",
     "baa"
    ],
    "e": "Replacements go from left to right and don't overlap: aa|aa → b|b."
   },
   {
    "q": "What is the correct way to cut exactly the ending \".txt\" off \"report.txt\"?",
    "o": [
     "\"report.txt\".rstrip(\".txt\")",
     "\"report.txt\".strip(\"txt\")",
     "\"report.txt\".lstrip(\".txt\")",
     "\"report.txt\".removesuffix(\".txt\")"
    ],
    "e": "removesuffix() removes the whole ending, and only if it's there; the strip methods work with a set of characters."
   }
  ]
 },
 "pyj-5-7": {
  "body": "## Searching in a string\nFinding something inside a text is one of the most common tasks in programming: find a word in a sentence, figure out where the `@` symbol is in an email address, check a file's extension, count how many times a letter occurs in a text. You already know the `in` operator, which answers the question \"is it there or not\":\n\n```python\nprint(\"мир\" in \"Привет, мир\")    # True\nprint(\"кот\" in \"Привет, мир\")    # False\n```\n\nBut `in` doesn't tell you **where** the substring is or **how many times** it occurs. For that, strings have six search methods, which we'll cover in this lesson:\n\n- `find()` — where the **first** occurrence is (or `-1` if there is none);\n- `rfind()` — where the **last** occurrence is (or `-1`);\n- `index()` — like `find()`, but if the substring isn't there — an **error**;\n- `count()` — **how many times** the substring occurs;\n- `startswith()` — whether the string **starts** with the given text;\n- `endswith()` — whether the string **ends** with the given text.\n\nA few terms. A **substring** is a contiguous piece of a string: the string `\"молоко\"` contains the substrings `\"мол\"`, `\"око\"`, `\"л\"`, but not `\"мко\"` (those letters aren't next to each other). An **occurrence** is a place where a substring appears in a string. In `\"молоко\"` the substring `\"о\"` has three occurrences.\n\nLike all string methods, the search methods are called with a dot: `string.method(arguments)`. They **don't change** the string; they only return an answer — a number or `True`/`False`. And they are all **case-sensitive**: to them `\"Python\"` and `\"python\"` are different strings.\n\n## The find() method\n`s.find(sub)` returns the **index of the first occurrence** of the substring `sub` in the string `s`. The index is the position of the character where the found piece begins. As you remember from the lesson on slices, indexes are counted from zero.\n\n```python\ntext = \"мама мыла раму\"\nprint(text.find(\"ма\"))      # 0 — \"ма\" is at the very beginning\nprint(text.find(\"мыла\"))    # 5\nprint(text.find(\"а\"))       # 1 — the first \"а\"\nprint(text.find(\" \"))       # 4 — the first space\n```\n\nIf the substring is **not found**, `find()` returns `-1`. There is no error:\n\n```python\ntext = \"мама мыла раму\"\nprint(text.find(\"рама\"))    # -1\nprint(text.find(\"М\"))       # -1 — there's no capital \"М\" in the string\n```\n\nWhy `-1` exactly? `find()` always reports a found position as an ordinary index counted from the left: `0`, `1`, `2` and so on. It is never negative, so `-1` can't be confused with a found position. But be careful: in slices `-1` means the last character — see the pitfall below.\n\n### Position plus slice\nBy itself, an index is just a number. Its power is that, together with slices, it lets you **cut out** the part of the string you need. For example, let's split an email address into the name and the domain:\n\n```python\nemail = \"ivan@mail.ru\"\nat = email.find(\"@\")\nprint(at)               # 4\nprint(email[:at])       # ivan — everything before @\nprint(email[at + 1:])   # mail.ru — everything after @\n```\n\nThe slice `email[:at]` takes the characters up to index `at`, not including it — that is, up to the at sign. The slice `email[at + 1:]` starts one character **to the right** of the at sign, so the `@` itself doesn't end up in the result.\n\nThe same way you get the first word of a sentence:\n\n```python\ns = \"Python — отличный язык\"\nprint(s[:s.find(\" \")])  # Python\n```\n\n### The start parameter: search not from the beginning\n`find()` has an optional second argument — the index **to start** searching from: `s.find(sub, start)`. The returned index is still counted from the beginning of the **whole** string:\n\n```python\ntext = \"мама мыла раму\"\nprint(text.find(\"ма\"))      # 0\nprint(text.find(\"ма\", 1))   # 2 — search starting from index 1\nprint(text.find(\"ма\", 3))   # -1 — \"ма\" doesn't occur further on\n```\n\nThis is handy for finding the **second** occurrence: start searching right after the first one.\n\n```python\ns = \"a-b-c\"\nfirst = s.find(\"-\")\nsecond = s.find(\"-\", first + 1)\nprint(first, second)        # 1 3\nprint(s[first + 1:second])  # b — the text between the two hyphens\n```\n\nThis is exactly how you extract text **between parentheses** or quotes:\n\n```python\ns = \"Цена (без НДС) указана\"\nleft = s.find(\"(\")\nright = s.find(\")\", left + 1)\nprint(s[left + 1:right])    # без НДС\n```\n\n### The end parameter: search up to a boundary\nThe third argument is the index **up to which** to search (not including it, as in slices): `s.find(sub, start, end)`. The found substring must fit entirely into the piece `s[start:end]`:\n\n```python\ns = \"кот и кот\"\nprint(s.find(\"кот\", 0, 5))  # 0\nprint(s.find(\"кот\", 1, 8))  # -1 — the second \"кот\" occupies indexes 6–8, and 8 is not included\nprint(s.find(\"кот\", 1, 9))  # 6\n```\n\n### Pitfall: -1 in a slice\nIf the substring isn't there, `find()` returns `-1`, and a slice with that number gives a **wrong but plausible** result without any error:\n\n```python\nemail = \"user.example.com\"   # forgot the @\nat = email.find(\"@\")\nprint(at)                    # -1\nprint(email[at + 1:])        # user.example.com — as if this were the domain\n```\n\n`at + 1` equals `0`, and the slice returned the whole string. The program didn't crash, but the answer is wrong. Keep this in mind when you use the result of `find()` in slices. Later, in the lesson on `if` conditions, you'll learn to check first whether the substring was found.\n\n## The rfind() method\n`rfind()` (\"right find\") returns the index of the **last** occurrence of a substring. If the substring isn't there, it also returns `-1`.\n\n```python\ns = \"мама мыла раму\"\nprint(s.find(\"а\"))     # 1 — the first \"а\"\nprint(s.rfind(\"а\"))    # 11 — the last \"а\"\nprint(s.rfind(\"я\"))    # -1\n```\n\nNote: the index is still counted **from the left**, starting at zero. `rfind()` simply finds the rightmost occurrence, and its position number is the usual one.\n\n### File name and extension\nThe classic use is a file extension. There may be several dots in a name, and the extension is what comes after the **last** dot:\n\n```python\nname = \"archive.tar.gz\"\ndot = name.rfind(\".\")\nprint(name[:dot])        # archive.tar\nprint(name[dot + 1:])    # gz\nprint(name.find(\".\"))    # 7 — find would find the first dot, and the extension would be wrong\n```\n\nIn the same way you get the file name itself from a file path — everything after the last slash:\n\n```python\npath = \"/home/user/docs/report.pdf\"\nslash = path.rfind(\"/\")\nprint(slash)             # 15\nprint(path[slash + 1:])  # report.pdf\nprint(path[:slash])      # /home/user/docs\n```\n\nThe `start` and `end` parameters of `rfind()` work the same way as in `find()`: the search is limited to the piece `s[start:end]`.\n\n```python\ns = \"a-b-c-d\"\nprint(s.rfind(\"-\"))         # 5\nprint(s.rfind(\"-\", 0, 5))   # 3 — the last \"-\" in s[0:5]\n```\n\n### How many characters come after the last occurrence\nThe length of the \"tail\" after the last character is calculated with `len()`:\n\n```python\ns = \"3.14159\"\nprint(len(s) - s.rfind(\".\") - 1)   # 5 — digits after the point\n```\n\n## The index() method\n`s.index(sub)` does the same thing as `find()`: it returns the index of the first occurrence. There is only one difference — what happens when the substring **isn't there**. `find()` calmly returns `-1`, while `index()` **stops the program with the error** `ValueError`:\n\n```python\ntext = \"hello world\"\nprint(text.index(\"o\"))       # 4\nprint(text.index(\"world\"))   # 6\nprint(text.index(\"xyz\"))     # ValueError: substring not found\n```\n\nThe last line prints nothing: the program stops, and Python shows an error message.\n\n### Why do we need a method that \"crashes\"?\nRemember the pitfall with `-1` in a slice: `find()` returned `-1`, and the program silently produced a wrong answer. That's worse than an error — a wrong result can go unnoticed for a long time. If the substring **must** be in the string (for example, an email address always contains `@`), it's better to use `index()`. Then, with bad data, the program stops immediately with a clear message instead of carrying on with garbage:\n\n```python\nemail = \"ivan@mail.ru\"\nat = email.index(\"@\")\nprint(email[at + 1:])    # mail.ru\n```\n\nHow to choose:\n\n- `in` — when you only need a \"yes or no\" answer;\n- `find()` — when the substring may be missing and `-1` works for you;\n- `index()` — when the substring must be there and its absence is an error in the data.\n\n`index()` has the same parameters as `find()`: `s.index(sub, start, end)`. You'll learn how to \"catch\" the error and keep the program from stopping in the lesson on exceptions.\n\n### The rindex() method\n`index()` has a \"right-hand\" sibling — `rindex()`. It returns the index of the **last** occurrence and raises `ValueError` if the substring is missing. In other words, `rindex()` relates to `rfind()` the same way `index()` relates to `find()`:\n\n```python\ns = \"one,two,three\"\nprint(s.rindex(\",\"))           # 7\nprint(s[s.rindex(\",\") + 1:])   # three\n```\n\nSummary of the four methods:\n\n- `find()` — first occurrence, if none — `-1`;\n- `rfind()` — last occurrence, if none — `-1`;\n- `index()` — first occurrence, if none — a `ValueError` error;\n- `rindex()` — last occurrence, if none — a `ValueError` error.\n\n## The count() method\n`s.count(sub)` returns **how many times** a substring occurs in a string. If it never occurs, it returns `0`, without errors.\n\n```python\ntext = \"банан и ананас\"\nprint(text.count(\"а\"))      # 5\nprint(text.count(\"ан\"))     # 4\nprint(text.count(\"киви\"))   # 0\nprint(text.count(\" \"))      # 2 — we counted the spaces too\n```\n\nIn the previous lesson we counted occurrences with a clever trick — using `replace()` and the difference in lengths. With `count()` it's a single command.\n\n### Occurrences don't overlap\n`count()` counts **non-overlapping** occurrences: having found a substring, it continues searching right **after** it, not from the next character.\n\n```python\nprint(\"aaaa\".count(\"aa\"))     # 2, not 3\nprint(\"ababa\".count(\"aba\"))   # 1\n```\n\nIn `\"aaaa\"` the method found `aa` at positions 0–1, then continued from position 2 and found another `aa` at positions 2–3. It doesn't consider the option \"positions 1–2\", because those characters are already \"taken\" by the first match.\n\n### count() and case\nLike all search methods, `count()` distinguishes uppercase and lowercase letters. To count a letter regardless of case, first convert the text to one case:\n\n```python\ns = \"Ананас и арбуз\"\nprint(s.count(\"а\"))            # 3\nprint(s.lower().count(\"а\"))    # 4 — the capital \"А\" was counted too\n```\n\n### The start and end parameters\nAs with `find()`, you can limit the area being counted:\n\n```python\ns = \"a,b,c,d,e\"\nprint(s.count(\",\", 0, 4))   # 2 — commas only in s[0:4]\nprint(s.count(\",\", 4))      # 2 — commas starting from index 4\n```\n\n### Practical tricks with count()\nThe number of words in a string where words are separated by a single space is the number of spaces plus one:\n\n```python\ns = \"я люблю программировать на Python\"\nprint(s.count(\" \") + 1)     # 5\n```\n\nThe number of vowels is the sum of the counts for each letter. Here the `for ch in ...` loop from the lesson on iterating over a string comes in handy: we iterate over a string of vowels and add each one's count in the text to a counter:\n\n```python\ntext = \"программирование\"\ntotal = 0\nfor ch in \"аеёиоуыэюя\":\n    total += text.count(ch)\nprint(total)                # 7\n```\n\nThe share of a character in a text as a percentage — using `round()`:\n\n```python\ns = \"abracadabra\"\nprint(round(s.count(\"a\") / len(s) * 100, 1))   # 45.5\n```\n\n### Empty substring\nA special case: `\"abc\".count(\"\")` returns `4` — the empty string \"fits\" before each character and at the end. And `\"abc\".find(\"\")` returns `0`. You rarely need this, but it may surprise you if the substring is entered by the user.\n\n## The startswith() method\n`s.startswith(prefix)` returns `True` if the string **starts** with the given text, otherwise `False`. Such a leading piece is called a **prefix**.\n\n```python\nurl = \"https://example.com\"\nprint(url.startswith(\"https://\"))   # True\nprint(url.startswith(\"http://\"))    # False\nprint(url.startswith(\"HTTPS\"))      # False — case matters\nprint(url.startswith(\"h\"))          # True — a prefix can be a single character too\n```\n\nYou could cut out the slice `url[:8]` and look at it, but then you'd have to count the prefix length by hand and could easily be off by one. `startswith()` is simpler and clearer: what you write is what gets checked.\n\n### startswith() and user input\nInput often contains spaces and mixed case. Before checking the beginning, the string is cleaned with the methods from previous lessons:\n\n```python\ncmd = \"   /HELP  \"\nprint(cmd.startswith(\"/help\"))                   # False\nprint(cmd.strip().lower().startswith(\"/help\"))   # True\n```\n\n### The start parameter\n`s.startswith(prefix, start)` checks whether not the whole string but its piece `s[start:]` starts with the prefix:\n\n```python\ns = \"ID: 12345\"\nprint(s.startswith(\"12\", 4))    # True — s[4:] is \"12345\"\nprint(s.startswith(\"12\"))       # False — the whole string starts with \"ID\"\n```\n\n### True and False as numbers\nFrom the lesson on `bool()` you know that `True` converted to a number gives `1`, and `False` gives `0`. This lets you turn the result of a check into a number and, for example, add several results together:\n\n```python\na = \"#комментарий\"\nb = \"print(1)\"\nc = \"# ещё комментарий\"\nprint(int(a.startswith(\"#\")))     # 1\nprint(int(b.startswith(\"#\")))     # 0\nprint(a.startswith(\"#\") + b.startswith(\"#\") + c.startswith(\"#\"))   # 2\n```\n\nWhen adding, Python itself converts `True` to `1` and `False` to `0`, so the last line counted how many of the three strings are comments.\n\n## The endswith() method\n`s.endswith(suffix)` is the mirror method: it checks whether the string **ends** with the given text (called a **suffix**).\n\n```python\nfilename = \"photo.JPG\"\nprint(filename.endswith(\".JPG\"))           # True\nprint(filename.endswith(\".jpg\"))           # False — case!\nprint(filename.lower().endswith(\".jpg\"))   # True\n```\n\nThe most common use is checking a file extension. Check the extension **together with the dot**: `endswith(\".py\")`, not `endswith(\"py\")` — otherwise, for example, the word `happy` will pass the check:\n\n```python\nprint(\"happy\".endswith(\"py\"))     # True — but this isn't a Python file!\nprint(\"happy\".endswith(\".py\"))    # False\nprint(\"main.py\".endswith(\".py\"))  # True\n```\n\n### More examples\n```python\nq = \"Как дела?\"\nprint(q.endswith(\"?\"))            # True — it's a question\n\nword = \"читать\"\nprint(word.endswith(\"ть\"))        # True — looks like a Russian verb in the infinitive\n\nsite = \"shop.example.ru\"\nprint(site.endswith(\".ru\"))       # True\n```\n\n`endswith()` also has `start` and `end` parameters: `s.endswith(suffix, start, end)` checks the piece `s[start:end]`.\n\n```python\ns = \"report.txt (копия)\"\nprint(s.endswith(\".txt\"))          # False\nprint(s.endswith(\".txt\", 0, 10))   # True — s[0:10] is \"report.txt\"\n```\n\n## Search methods together\nLet's look at an example where several methods work at once. From an email address we'll extract the name, the domain and the top-level domain, and also check a couple of properties of the address:\n\n```python\nemail = \"ivan.petrov@mail.example.ru\"\nat = email.find(\"@\")\ndot = email.rfind(\".\")\nprint(email[:at])                 # ivan.petrov\nprint(email[at + 1:])             # mail.example.ru\nprint(email[dot + 1:])            # ru\nprint(email.count(\"@\"))           # 1 — exactly one at sign\nprint(email.endswith(\".ru\"))      # True\nprint(email.startswith(\"@\"))      # False — the name isn't empty\n```\n\nAnd one more — parsing a \"key=value\" string:\n\n```python\nline = \"timeout=30\"\neq = line.find(\"=\")\nprint(line[:eq])                  # timeout\nprint(int(line[eq + 1:]) * 2)     # 60\n```\n\n## Common mistakes\n- **Forgetting about case.** `\"Python\".find(\"py\")` gives `-1`, and `\"Photo.JPG\".endswith(\".jpg\")` gives `False`. Convert the string to one case with `lower()`.\n- **Putting -1 into a slice.** If `find()` didn't find the substring, a slice with its result gives the wrong piece without any error.\n- **Using index() when the substring may be missing.** The program will stop with `ValueError`.\n- **Expecting overlapping occurrences from count().** `\"aaaa\".count(\"aa\")` is `2`, not `3`.\n- **Confusing find() and rfind().** For a file extension you need the **last** dot — `rfind()`.\n- **Checking an extension without the dot.** `endswith(\"py\")` also matches `\"happy\"`.\n- **Forgetting that end is not included.** `s.find(sub, 0, 5)` searches only in `s[0:5]`, as in a slice.\n- **Writing the method with a capital letter or without parentheses.** `s.Find(\"a\")` is an error, and `s.find` without parentheses is the method itself, not its result.\n\n## Practical tips\n- Need a \"yes or no\" answer — use `in`; need a position — `find()`; need a count — `count()`.\n- A position from `find()`/`rfind()` is almost always used together with a slice: `s[:pos]` — before, `s[pos + 1:]` — after.\n- To find the second occurrence, search from position `first + 1`.\n- Tidy up the input before checking: `s.strip().lower()`.\n- `startswith()` and `endswith()` return `True`/`False`, which can be added together as `1` and `0`.\n\n> Cheat sheet: Is it there? — in. Where is the first one? — find or index. Where is the last one? — rfind or rindex. How many? — count. Beginning and end? — startswith and endswith.",
  "tasks": [
   {
    "q": "Find the position at which a given character first occurs in a string. If the character isn't there, print -1.\n\nInput:\nTwo lines: the first is the text (from 1 to 100 characters), the second is a single character. Letter case matters.\n\nOutput:\nOne integer — the index of the first occurrence of the character (numbering from zero), or -1 if the character isn't in the text.",
    "method": "The find() method returns the index of the first occurrence of a substring, counting from zero, and if the substring isn't there — exactly -1. So no additional checks are needed."
   },
   {
    "q": "Split an email address into the user name (everything before the «@» character) and the domain (everything after «@»).\n\nInput:\nOne line — an email address from 3 to 100 characters long. It is guaranteed that the «@» character occurs exactly once and is neither first nor last.\n\nOutput:\nTwo lines: the first is the user name, the second is the domain.",
    "method": "index(\"@\") returns the position of the at sign (the character must be in the address, so index suits better than find: with bad data we'll see an error right away). The slice email[:at] takes everything before the at sign, and email[at + 1:] takes everything after it."
   },
   {
    "q": "Print the file extension — the part of the name after the last dot.\n\nInput:\nOne line — a file name from 3 to 100 characters long. It is guaranteed that the name contains at least one dot and that it isn't the last character.\n\nOutput:\nOne line — the file extension (without the dot) in the case in which it is written.",
    "method": "There may be several dots in the name (archive.tar.gz), and the extension comes after the last one. rfind(\".\") returns the index of the last dot, and the slice name[dot + 1:] gives everything after it."
   },
   {
    "q": "Count how many times a letter occurs in a text, ignoring case: uppercase and lowercase letters are considered the same.\n\nInput:\nTwo lines: the first is the text (from 1 to 200 characters), the second is a single letter (Russian or Latin, in any case).\n\nOutput:\nOne integer — how many times the letter occurs in the text in any case.",
    "method": "count() is case-sensitive, so we convert both the text and the letter we're looking for to lowercase — then «А» and «а» become the same. Then count() counts the occurrences."
   },
   {
    "q": "Check the name of a test file: does it start with «test_» and end with «.py». Letter case matters.\n\nInput:\nOne line — a file name, from 1 to 50 characters.\n\nOutput:\nTwo lines: the first is True or False (whether the name starts with «test_»), the second is True or False (whether the name ends with «.py»).",
    "method": "startswith() checks the beginning of a string, endswith() checks the end; both return True or False, which print() outputs as is. We check the extension together with the dot so that «happy» doesn't pass for a Python file."
   },
   {
    "q": "A string contains exactly one pair of parentheses. Print the text inside the parentheses.\n\nInput:\nOne line from 2 to 200 characters long. It is guaranteed that it contains exactly one «(» character and exactly one «)» character, and «(» comes first.\n\nOutput:\nOne line — the text between the parentheses (without the parentheses themselves). If there is nothing between the parentheses, print an empty line.\n\nExample: for «Цена (без НДС) указана» the program prints «без НДС».",
    "method": "find(\"(\") gives the position of the opening parenthesis, and find(\")\", left + 1) searches for the closing one starting right after the opening one. The slice s[left + 1:right] takes the characters strictly between them: the left boundary is shifted by 1, and the right one isn't included in the slice."
   },
   {
    "q": "Find the positions of the first and last occurrences of a substring in a text.\n\nInput:\nTwo lines: the first is the text (from 1 to 200 characters), the second is the substring (non-empty). Case matters.\n\nOutput:\nTwo integers separated by a space: the index of the first occurrence and the index of the last occurrence. If the substring isn't in the text, print «-1 -1».",
    "method": "find() searches for the first occurrence, rfind() for the last; both count the index from the beginning of the string and return -1 if the substring isn't there. If there is only one occurrence, both numbers will be the same."
   },
   {
    "q": "Find the position of the second occurrence of a substring in a text. Occurrences are searched for the same way find() does it: the second occurrence may start right at the character following the start of the first one.\n\nInput:\nTwo lines: the first is the text (from 1 to 200 characters), the second is the substring (non-empty). Case matters.\n\nOutput:\nOne integer — the index of the start of the second occurrence, or -1 if the substring occurs fewer than two times.",
    "method": "First find the first occurrence, then search again starting from position first + 1 — right after the start of the first one. If there is only one occurrence, the second search returns -1. If there are no occurrences at all, first = -1, the search starts at index 0 and also returns -1 — so the answer is correct in all cases."
   },
   {
    "q": "You are given three lines of a Python program. Count how many of them are comments, i.e. start with the «#» character after removing the leading spaces.\n\nInput:\nThree lines of code, each from 1 to 100 characters long (there may be spaces at the beginning of a line).\n\nOutput:\nOne integer from 0 to 3 — the number of comment lines.",
    "method": "lstrip() removes the indent, and startswith(\"#\") answers True or False. When adding, Python treats True as one and False as zero, so the sum of the three answers is exactly the number of comments."
   },
   {
    "q": "From a web page address, extract the site's domain name and the page name. The domain is the part between «://» and the next slash «/», the page name is the part after the last slash.\n\nInput:\nOne line — an address of the form «протокол://домен/путь» (protocol://domain/path), length from 10 to 200 characters. It is guaranteed that «://» occurs exactly once, there is at least one «/» after the domain, and the address doesn't end with «/».\n\nOutput:\nTwo lines: the first is the domain, the second is the page name.",
    "method": "index(\"://\") gives the position where «://» starts; adding 3 (the length of this substring), we get the start of the domain. find(\"/\", start) searches for the first slash after the domain — that's where it ends. The page name is everything after the last «/», whose position is given by rfind()."
   }
  ],
  "quiz": [
   {
    "q": "What will print(\"мама\".find(\"а\")) output?",
    "o": [
     "0",
     "1",
     "3",
     "-1"
    ],
    "e": "find() returns the index of the first occurrence: «а» is at position 1."
   },
   {
    "q": "What does find() return if the substring is not found?",
    "o": [
     "0",
     "None",
     "-1",
     "It raises a ValueError error"
    ],
    "e": "On failure find() returns -1; it's index() that raises an error."
   },
   {
    "q": "What will print(\"мама\".rfind(\"а\")) output?",
    "o": [
     "3",
     "1",
     "-1",
     "2"
    ],
    "e": "rfind() searches for the last occurrence, but counts the index from the beginning of the string."
   },
   {
    "q": "How does index() differ from find()?",
    "o": [
     "index() searches from the end of the string",
     "index() returns the number of occurrences",
     "index() ignores case",
     "If the substring isn't there, index() raises a ValueError error"
    ],
    "e": "Otherwise they are the same: both return the index of the first occurrence."
   },
   {
    "q": "What will print(\"aaaa\".count(\"aa\")) output?",
    "o": [
     "3",
     "2",
     "4",
     "1"
    ],
    "e": "count() counts non-overlapping occurrences: aa|aa."
   },
   {
    "q": "What will print(\"abc\".count(\"x\")) output?",
    "o": [
     "-1",
     "An error",
     "0",
     "None"
    ],
    "e": "If there are no occurrences, count() returns 0."
   },
   {
    "q": "What will print(\"Photo.JPG\".endswith(\".jpg\")) output?",
    "o": [
     "False",
     "True",
     "-1",
     "An error"
    ],
    "e": "Search methods are case-sensitive: \".JPG\" and \".jpg\" are different strings."
   },
   {
    "q": "What will print(\"https://site.ru\".startswith(\"http\")) output?",
    "o": [
     "False",
     "4",
     "True",
     "0"
    ],
    "e": "The string does start with \"http\", so the method returns True."
   },
   {
    "q": "s = \"a-b-c\". What will print(s.find(\"-\", 2)) output?",
    "o": [
     "1",
     "3",
     "-1",
     "2"
    ],
    "e": "The search starts at index 2; the first \"-\" after it is at position 3."
   },
   {
    "q": "What will print(\"#a\".startswith(\"#\") + \"b\".startswith(\"#\")) output?",
    "o": [
     "True",
     "2",
     "TrueFalse",
     "1"
    ],
    "e": "When adding, True counts as 1 and False as 0: 1 + 0 = 1."
   }
  ]
 }
});
