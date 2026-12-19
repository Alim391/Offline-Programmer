addTranslations("en", {
 "pyj-8-3": {
  "body": "## What we already know and what this lesson covers\nIn the last two lessons you met loops. A `while` loop repeats its body **as long as the condition is true**. A `for` loop goes through a ready-made set of values: the characters of a string or the numbers produced by `range()`. Each execution of the body is called an **iteration**.\n\n```python\nfor i in range(1, 4):\n    print(\"Итерация\", i)\n# Итерация 1\n# Итерация 2\n# Итерация 3\n```\n\nSo far our loops have run \"from start to finish\": `for` went through all the values, and `while` kept spinning until the condition became false. In practice that is not enough. Very often you need to:\n\n- repeat a loop **inside** another loop — for example, to draw a table made of rows and columns;\n- find the first suitable value and **stop** the loop **right away** — there is no point in searching further;\n- **skip** an unsuitable value and move on to the next one;\n- leave a block of code temporarily empty so that the program still runs.\n\nFor this, Python has nested loops and three statements: `break`, `continue` and `pass`. Let's go through them one by one.\n\n## Nested loops\nA **nested loop** is a loop placed in the body of another loop. The enclosing loop is called the **outer** loop, and the one inside it is the **inner** loop. The main rule: the inner loop runs through **all** of its iterations on **every** iteration of the outer loop.\n\n```python\nfor i in range(1, 3):\n    for j in range(1, 4):\n        print(\"i =\", i, \"j =\", j)\n# i = 1 j = 1\n# i = 1 j = 2\n# i = 1 j = 3\n# i = 2 j = 1\n# i = 2 j = 2\n# i = 2 j = 3\n```\n\nLet's trace it step by step. The outer loop takes `i = 1`. Now its body runs — and the body consists entirely of the inner loop, which goes through `j = 1, 2, 3`. When the inner loop has finished, the outer loop takes `i = 2`, and the inner loop **starts over** from `j = 1`.\n\nIt helps to think of a clock: the inner loop is the minute hand, the outer loop is the hour hand. While the minute hand makes a full circle, the hour hand moves forward by one mark.\n\n### How many times the body runs\nIf the outer loop makes `n` iterations and the inner loop makes `m`, the body of the inner loop runs `n * m` times:\n\n```python\ncount = 0\nfor i in range(3):\n    for j in range(4):\n        count += 1\nprint(count)    # 12\n```\n\nThis is important to remember: two nested loops of 1000 iterations each already give a million repetitions, and two loops of 100,000 give ten billion — the program will run for a very long time.\n\n### Rows and columns: a rectangle\nThe clearest example is drawing a rectangle. The outer loop is responsible for the **rows**, the inner loop for the **characters in a row**:\n\n```python\nrows = 3\ncols = 5\nfor r in range(rows):\n    for c in range(cols):\n        print(\"*\", end=\"\")\n    print()\n# *****\n# *****\n# *****\n```\n\nPay attention to the two `print` calls:\n\n- `print(\"*\", end=\"\")` inside the inner loop prints an asterisk **without a line break** (you studied the `end` parameter in the lesson on `print()`);\n- the empty `print()` is in the body of the **outer** loop (indented at the level of the inner `for`) and moves the cursor to a new line after each row of asterisks.\n\nIf you shift the empty `print()` one indent to the right, it ends up inside the inner loop, and every asterisk will be on its own line. If you shift it to the left, it runs only once after all the loops, and all the asterisks merge into one line. In nested loops, indentation is everything.\n\n### Multiplication table\nYou can use the variables of both loops together:\n\n```python\nfor i in range(1, 4):\n    for j in range(1, 6):\n        print(i * j, end=\" \")\n    print()\n# 1 2 3 4 5\n# 2 4 6 8 10\n# 3 6 9 12 15\n```\n\nTo line up the columns, it is handy to use an f-string with a field width: `print(f\"{i * j:3}\", end=\"\")` — each number takes up 3 positions.\n\n### The inner loop depends on the outer one\nThe bounds of the inner loop can depend on the variable of the outer loop. This is how triangles and \"staircases\" are drawn:\n\n```python\nn = 4\nfor i in range(1, n + 1):\n    for j in range(1, i + 1):\n        print(j, end=\" \")\n    print()\n# 1\n# 1 2\n# 1 2 3\n# 1 2 3 4\n```\n\nIn the first row the inner loop makes 1 iteration, in the second 2, and so on. The same triangle made of asterisks can be drawn without an inner loop by repeating a string: `print(\"*\" * i)`. But a nested loop is needed when every element of the row is different (like the numbers above).\n\n### Nested loops over strings\nYou can iterate not only over `range()` but also over strings. For example, all \"letter + digit\" pairs:\n\n```python\nfor letter in \"ab\":\n    for digit in \"123\":\n        print(letter + digit, end=\" \")\nprint()\n# a1 a2 a3 b1 b2 b3\n```\n\nAnd this is how you can find all pairs of **different** positions in a string without repeating a pair twice: the inner loop starts at position `i + 1`.\n\n```python\ns = \"abc\"\nfor i in range(len(s)):\n    for j in range(i + 1, len(s)):\n        print(s[i] + s[j], end=\" \")\nprint()\n# ab ac bc\n```\n\n### while inside for and vice versa\nYou can nest loops of any kind. For example, for each number from 1 to 3 we count how many times it can be doubled without exceeding 20:\n\n```python\nfor start in range(1, 4):\n    x = start\n    steps = 0\n    while x * 2 <= 20:\n        x *= 2\n        steps += 1\n    print(start, steps)\n# 1 4\n# 2 3\n# 3 2\n```\n\nNote: `x` and `steps` are set **inside** the outer loop, before the inner one. Otherwise, on the second iteration of the outer loop they would still hold their old values.\n\n### Common mistakes with nested loops\n- **The same name for both variables**: `for i ... for i ...`. The inner loop overwrites the value of the outer one, and the program behaves unpredictably. Use different names: `i` and `j`, `row` and `col`.\n- **Wrong indentation** of `print()` or a counter — the line ended up in the wrong loop.\n- **A counter or sum is not reset**: a variable that should start over for each row is created once, before the outer loop.\n- **Too many iterations**: don't forget that nested loops multiply the number of repetitions.\n\n## The break statement\n`break` immediately **ends** the loop it is in. The remaining iterations are not executed, and the program continues from the first line **after** the loop.\n\n```python\nfor i in range(1, 10):\n    if i == 4:\n        break\n    print(i)\nprint(\"После цикла\")\n# 1\n# 2\n# 3\n# После цикла\n```\n\nWhen `i` became 4, `break` fired: the number 4 was not printed, and the numbers from 5 to 9 were not even looked at.\n\n### Finding the first match\nThe main use of `break` is **searching**. As soon as you have found what you need, there is no point in continuing the loop:\n\n```python\ntext = \"Мой код: 7Q\"\nfor ch in text:\n    if ch.isdigit():\n        print(\"Первая цифра:\", ch)\n        break\n# Первая цифра: 7\n```\n\nLet's find the smallest divisor of a number that is greater than 1:\n\n```python\nn = 91\nd = 2\nwhile n % d != 0:\n    d += 1\nprint(d)    # 7\n```\n\nThe same thing with `for` and `break`:\n\n```python\nn = 91\nfor d in range(2, n + 1):\n    if n % d == 0:\n        break\nprint(d)    # 7\n```\n\nAfter `break`, the loop variable keeps the value at which the loop stopped — it is convenient to use it afterwards.\n\n### break in a while loop\n`break` works in `while` too. This is handy when the stop condition is easier to check in the middle of the body. For example, we read `n` numbers but stop at the first zero:\n\n```python\nn = int(input())\ntotal = 0\ni = 0\nwhile i < n:\n    x = int(input())\n    if x == 0:\n        break\n    total += x\n    i += 1\nprint(total)\n# input: 4, 5, 3, 0, 8  ->  output: 8\n```\n\nThe program did not even read the number 8 after the zero — the loop had already ended.\n\n### A flag variable\nAfter a loop you often need to know: did we find something or not? For this we use a **flag** — a variable of type `bool` that remembers whether an event has happened. Usually a flag is:\n\n- created **before** the loop with the value `False` (nothing found yet);\n- changed to `True` inside the loop when the event happens (often followed immediately by `break`);\n- checked **after** the loop.\n\n```python\ntext = \"Привет, мир\"\nfound = False\nfor ch in text:\n    if ch == \",\":\n        found = True\n        break\nif found:\n    print(\"Есть запятая\")\nelse:\n    print(\"Запятой нет\")\n# Есть запятая\n```\n\nChecking whether a number is prime with a flag:\n\n```python\nn = 29\nis_prime = True\nfor d in range(2, n):\n    if n % d == 0:\n        is_prime = False\n        break\nprint(is_prime)    # True\n```\n\nGive flags clear names: `found`, `is_prime`, `has_digit` — then `if found:` reads like an ordinary phrase.\n\n### break in nested loops\n`break` interrupts **only the nearest** loop — the one in whose body it is directly located. The outer loop keeps running:\n\n```python\nfor i in range(1, 4):\n    for j in range(1, 4):\n        if j == 2:\n            break\n        print(i, j)\n# 1 1\n# 2 1\n# 3 1\n```\n\nTo exit both loops at once, use a flag: the inner loop sets the flag and does `break`, and the outer loop checks the flag right after the inner loop and also does `break`.\n\n```python\ntarget = 12\nfound = False\nfor i in range(1, 10):\n    for j in range(1, 10):\n        if i * j == target:\n            found = True\n            break           # exit the inner loop\n    if found:\n        break               # exit the outer loop\nprint(i, j)    # 2 6\n```\n\nPython has no command to \"exit all loops at once\" (like `break 2` in some languages). A flag is the clearest way. Later, when you learn about functions, you will get another one: `return`.\n\n### What break does not do\n- `break` exits not the `if` but the **loop** that contains this `if`.\n- `break` outside a loop is an error: `SyntaxError: 'break' outside loop`.\n- `break` does not end the program — execution continues after the loop.\n\n## The continue statement\n`continue` interrupts **only the current iteration** and jumps straight to the next one. The lines of the body below `continue` are not executed on this iteration, but the loop itself goes on.\n\n```python\nfor i in range(1, 8):\n    if i % 3 == 0:\n        continue\n    print(i, end=\" \")\nprint()\n# 1 2 4 5 7\n```\n\nThe numbers 3 and 6 are divisible by 3, so for them `continue` skipped the `print`.\n\n### continue instead of deep nesting\n`continue` helps you \"filter out\" unsuitable values at the start of the body and then calmly process the right ones without extra indentation:\n\n```python\ntext = \"Код 2024, версия 3\"\ntotal = 0\nfor ch in text:\n    if not ch.isdigit():\n        continue        # not a digit — skip it\n    total += int(ch)\nprint(total)    # 11\n```\n\nWithout `continue` you would have to write `if ch.isdigit():` and shift all the processing inside it. When there are several checks, the version with `continue` is noticeably easier to read.\n\n### The continue trap in while\nIn a `for` loop, moving to the next value happens automatically. In a `while` loop, you change the condition variable yourself. If that change comes **after** `continue`, it will be skipped and the loop will hang:\n\n```python\ni = 0\nwhile i < 5:\n    i += 1              # change the counter BEFORE continue\n    if i == 3:\n        continue\n    print(i, end=\" \")\nprint()\n# 1 2 4 5\n```\n\nIf `i += 1` were at the end of the body, then at `i == 3` the `continue` would fire, the counter would not increase, and the condition `i == 3` would repeat forever.\n\n### continue in nested loops\nLike `break`, `continue` affects only the **nearest** loop:\n\n```python\nfor i in range(2):\n    for j in range(3):\n        if j == 1:\n            continue\n        print(i, j, end=\"; \")\nprint()\n# 0 0; 0 2; 1 0; 1 2;\n```\n\n## The pass statement\n`pass` is an **empty statement**: it does nothing. Why is it needed? In Python, the body of a loop, the `if`/`else` branches and `case` cannot be empty — after the colon there must be at least one indented line. An empty block is an error: `IndentationError: expected an indented block`.\n\n```python\nfor i in range(3):\n    pass        # the body is \"not written yet\", but the program runs\nprint(\"Готово\")    # Готово\n```\n\n### Where pass is used\n- As a **placeholder** when writing a program \"top-down\": first you sketch the structure, and fill in the details later.\n- In a branch of a condition where **nothing needs to be done**, but you want to show it explicitly.\n- In the `case _:` branch of a `match`, when the other options are simply ignored.\n\n```python\nx = int(input())\nif x > 0:\n    pass                # positive numbers are not handled yet\nelif x < 0:\n    print(\"Отрицательное\")\nelse:\n    print(\"Ноль\")\n# input: 5   ->  prints nothing\n# input: -2  ->  Отрицательное\n```\n\n```python\ncommand = \"save\"\nmatch command:\n    case \"exit\":\n        print(\"Выход\")\n    case _:\n        pass            # ignore other commands for now\n```\n\n### pass and continue are not the same\nThis is a common confusion. `pass` **does not affect** the flow of the loop: the following lines of the body run after it. `continue` skips the rest of the body.\n\n```python\nfor i in range(3):\n    if i == 1:\n        pass\n    print(i, end=\" \")\nprint()\n# 0 1 2   — pass skipped nothing\n\nfor i in range(3):\n    if i == 1:\n        continue\n    print(i, end=\" \")\nprint()\n# 0 2     — continue skipped printing the 1\n```\n\n> If `pass` placeholders remain in your code, add a comment next to them, such as `# TODO: finish this`, so you don't forget about them.\n\n## break, continue, pass: a comparison\n- `break` — ends the **whole** nearest loop; the code after the loop runs next.\n- `continue` — ends the **current iteration**; the loop moves on to the next value (in `while` it checks the condition again).\n- `pass` — **does nothing**; it is needed where the syntax requires a line of code.\n\nHere are all three in one loop:\n\n```python\nfor ch in \"ab#cd!ef\":\n    if ch == \"#\":\n        continue        # skip the hash sign\n    if ch == \"!\":\n        break           # an exclamation mark means the end\n    if ch == \"c\":\n        pass            # nothing special to do with the letter c\n    print(ch, end=\"\")\nprint()\n# abcd\n```\n\n## Common mistakes\n- Expecting `break` in the inner loop to also stop the outer one.\n- Confusing `pass` and `continue`.\n- Placing the `while` counter update after `continue` — the loop hangs.\n- Creating a flag or a sum in the wrong place: if the check is repeated for each row of the outer loop, the flag must be created **inside** the outer loop, before the inner one.\n- Using the same variable in both nested loops.\n- Forgetting the empty `print()` after the inner loop when printing a table with `end=\"\"`.\n\n## Summary\n- A nested loop runs completely on every iteration of the outer loop; the body runs `n * m` times.\n- The outer loop is usually responsible for rows, the inner loop for the elements of a row.\n- `break` ends the nearest loop, `continue` moves to the next iteration, `pass` does nothing.\n- To find out after a loop whether a value was found, or to exit two loops at once, use a flag variable.",
  "tasks": [
   {
    "q": "Draw a rectangle of asterisks using nested loops: the outer loop is responsible for the rows, the inner loop for the asterisks in a row.\n\nInput:\nTwo lines: the first contains the number of rows n, the second the number of asterisks per row m (integers from 1 to 20).\n\nOutput:\nn lines, each with exactly m «*» characters in a row, without spaces.",
    "method": "The outer loop repeats n times — once for each row. Inside it, the inner loop prints an asterisk m times with end=\"\" so that the asterisks go one after another. After the inner loop, an empty print() moves the cursor to a new line. It is important that print() has the indentation of the outer loop, not the inner one."
   },
   {
    "q": "Print an n by n multiplication table.\n\nInput:\nOne line — an integer n (from 1 to 9).\n\nOutput:\nn lines. Line number i (i from 1 to n) contains the products i*1, i*2, …, i*n separated by single spaces.",
    "method": "The outer loop goes through the row number i, the inner loop through the column number j. Each cell prints i * j followed by a space, and after the row a line break is printed. An extra space at the end of a line is ignored by the checker. You can also build the row in a variable and print it all at once — then there will be a trailing space only if you add one."
   },
   {
    "q": "Print a number triangle: one number in the first line, two in the second, and so on.\n\nInput:\nOne line — an integer n (from 1 to 15).\n\nOutput:\nn lines. Line number i contains the numbers from 1 to i separated by single spaces.",
    "method": "Here the inner loop depends on the outer one: in row i it goes from 1 to i inclusive, that is, range(1, i + 1). That is why each next line is one number longer than the previous one."
   },
   {
    "q": "The user enters numbers. Find the first negative one among them and stop searching immediately.\n\nInput:\nThe first line contains an integer n (from 1 to 100). Then n lines follow, each with one integer (from -1000 to 1000).\n\nOutput:\nIf there is a negative number, print its line number among these n numbers (counting from 1) and the number itself, separated by a space. If there are no negative numbers, print «Нет» (no).",
    "method": "We go through the numbers from 1 to n and read a number on each iteration. As soon as we meet a negative one, we print the answer, set the flag found = True and exit the loop with break. The remaining input lines don't have to be read. After the loop, the flag tells us whether we need to print «Нет»."
   },
   {
    "q": "Add up the numbers the user enters, but stop as soon as a zero appears: the zero and everything after it are not counted.\n\nInput:\nThe first line contains an integer n (from 1 to 100). Then n lines follow, each with one integer (from -1000 to 1000).\n\nOutput:\nOne number — the sum of the numbers before the first zero (if there is no zero, the sum of all n numbers).",
    "method": "The loop reads the numbers one at a time. The zero check comes before the addition: if x is zero, break ends the loop immediately, and the zero does not get into the sum. If there is no zero, the loop simply runs all n iterations."
   },
   {
    "q": "Print all numbers from a to b inclusive, skipping the numbers divisible by k. In the starter code, a pass placeholder stands where the processing should be — replace it with a solution that uses the continue statement.\n\nInput:\nThree lines: integers a, b and k (1 ≤ a ≤ b ≤ 1000, 2 ≤ k ≤ 100).\n\nOutput:\nOne line — the matching numbers separated by single spaces in ascending order. If there are no matching numbers, print an empty line.",
    "method": "The pass in the starter code is a placeholder: it does nothing but lets the program run. Instead of it, we check the remainder x % k: if it is zero, continue jumps straight to the next number and print is not executed. The other numbers are printed separated by spaces, and the print() at the end finishes the line.",
    "starter": "a = int(input())\nb = int(input())\nk = int(input())\nfor x in range(a, b + 1):\n    pass  # TODO: skip numbers divisible by k, print the rest\nprint()\n"
   },
   {
    "q": "Remove all vowels from a string (Russian and Latin, lowercase and uppercase). Use continue.\n\nInput:\nOne line — a text from 1 to 200 characters long.\n\nOutput:\nOne line — the same text without vowels. The vowels are the letters «аеёиоуыэюя», «aeiou» and the same letters in uppercase. All other characters (consonants, spaces, digits, punctuation) stay in place.",
    "method": "We build a new string result. For each character we check whether its lowercase version ch.lower() is in the string of vowels; if it is, continue skips adding it. All other characters are appended to result. The lower() method saves us from listing the uppercase vowels separately."
   },
   {
    "q": "Check whether a number is prime. A prime number is greater than 1 and divisible only by 1 and by itself.\n\nInput:\nOne line — an integer n (from 1 to 100000).\n\nOutput:\nOne word: «Да» (yes) if the number is prime, and «Нет» (no) otherwise.",
    "method": "The flag is_prime is initially n > 1: one is not prime. Then we go through the divisors d starting from 2. It is enough to check d while d * d <= n: if a number has a divisor greater than its square root, it also has a paired divisor smaller than the root. As soon as we find a divisor, we set the flag to False and break. After the loop we print the answer based on the flag. Checking all d up to n also gives the correct answer, just more slowly."
   },
   {
    "q": "Find all pairs of different numbers i and j from 1 to n (i less than j) whose sum equals s.\n\nInput:\nTwo lines: the first contains an integer n (from 1 to 50), the second an integer s (from 1 to 100).\n\nOutput:\nEach pair on a separate line in the form «i j» (separated by a space), pairs sorted by increasing i. If there are no pairs, print «Нет» (no).",
    "method": "The outer loop goes through i, and the inner loop starts at i + 1 — this way each pair is considered once and i is always less than j. The counter count remembers how many pairs were found; if it is zero after the loops, we print «Нет». This could be sped up: for a fixed i, only j = s - i fits, but the nested search is clearer here."
   },
   {
    "q": "Find the first pair of numbers i and j from 1 to n whose product equals t. Search order: first i = 1 and all j from 1 to n, then i = 2 and all j, and so on. As soon as a pair is found, stop both loops.\n\nInput:\nTwo lines: the first contains an integer n (from 1 to 100), the second an integer t (from 1 to 10000).\n\nOutput:\nTwo numbers i and j separated by a space — the first pair found. If there is no such pair, print «Нет» (no).",
    "method": "break interrupts only the nearest, inner loop. To exit both, we use a flag: the inner loop sets found = True and does break, and the outer loop checks the flag right after the inner one and also does break. After the loops, the variables i and j keep the values of the found pair."
   }
  ],
  "quiz": [
   {
    "q": "How many times will print run in this fragment:\nfor i in range(3):\n    for j in range(4):\n        print(i, j)",
    "o": [
     "7",
     "12",
     "3",
     "4"
    ],
    "e": "The inner loop makes 4 iterations on each of the 3 iterations of the outer loop: 3 * 4 = 12."
   },
   {
    "q": "What does the break statement do?",
    "o": [
     "Skips the rest of the current iteration and moves on to the next one",
     "Does nothing, it is a placeholder",
     "Immediately ends the nearest loop it is in",
     "Ends the whole program"
    ],
    "e": "break interrupts the loop entirely, and execution continues from the first line after the loop. The program itself does not end."
   },
   {
    "q": "What will this code print?\nfor i in range(1, 6):\n    if i == 3:\n        continue\n    print(i, end=\" \")",
    "o": [
     "1 2 4 5",
     "1 2",
     "1 2 3 4 5",
     "3"
    ],
    "e": "continue skips print only for i = 3, and the loop continues to the end."
   },
   {
    "q": "What is the pass statement for?",
    "o": [
     "To exit a loop",
     "To skip an iteration",
     "To repeat an iteration once more",
     "To leave a block empty: the syntax requires at least one line, but nothing needs to be done"
    ],
    "e": "pass is an empty statement. The body of a loop or an if branch cannot be empty, and pass fills it while doing nothing."
   },
   {
    "q": "What will this code print?\nfor i in range(1, 4):\n    for j in range(1, 4):\n        if j == 2:\n            break\n        print(i, j)",
    "o": [
     "1 1",
     "1 1, 2 1, 3 1 — each pair on its own line",
     "1 1, 1 2, 1 3",
     "Nothing"
    ],
    "e": "break interrupts only the inner loop. The outer loop keeps running, so for each i only the pair with j = 1 is printed."
   },
   {
    "q": "How does pass differ from continue inside a loop?",
    "o": [
     "No difference",
     "pass ends the loop, but continue does not",
     "After pass the following lines of the body run, while continue skips the rest of the body",
     "continue works only in while"
    ],
    "e": "pass does nothing and does not change the flow of the loop. continue jumps straight to the next iteration."
   },
   {
    "q": "Why will this loop hang?\ni = 0\nwhile i < 5:\n    if i == 2:\n        continue\n    print(i)\n    i += 1",
    "o": [
     "At i = 2, continue skips i += 1, and the condition i == 2 repeats forever",
     "Because continue cannot be used in while",
     "Because print comes before i += 1",
     "The loop will not hang"
    ],
    "e": "The counter update comes after continue. When i becomes 2, the counter stops increasing. Move i += 1 above continue."
   },
   {
    "q": "What is the most convenient way to exit two nested loops at once (without functions)?",
    "o": [
     "Write break 2",
     "Write two break statements in a row in the inner loop",
     "Use continue",
     "Set a flag in the inner loop and do break, then in the outer loop check the flag after the inner loop and also do break"
    ],
    "e": "Python has no break 2, and a second break in a row will never run. A flag variable is a clear way to exit both loops."
   },
   {
    "q": "What will this code print?\nfor ch in \"a1b2c3\":\n    if ch.isdigit():\n        continue\n    print(ch, end=\"\")",
    "o": [
     "123",
     "a1b2c3",
     "abc",
     "a"
    ],
    "e": "Digits are skipped by continue, only the letters are printed."
   },
   {
    "q": "What value will the variable d have after the loop?\nn = 15\nfor d in range(2, n):\n    if n % d == 0:\n        break",
    "o": [
     "15",
     "3",
     "5",
     "2"
    ],
    "e": "The smallest divisor of 15 greater than 1 is 3. The break fires on it, and the loop variable keeps the value 3."
   }
  ]
 },
 "pyj-8-4": {
  "body": "## What this lesson is about\nYou can already write `while` and `for` loops, go through numbers with `range()`, nest one loop inside another, and control the flow of a loop with the `break`, `continue` and `pass` statements. In this lesson we put it all together and look at four topics that no real program can do without:\n\n- **infinite loops** — where they come from by mistake and how to write them on purpose with `while True`;\n- **iterating over strings** — processing text character by character and reading input lines one after another;\n- **iterating over sequences** — what exactly you can loop over with `for`: strings, `range()`, the result of `split()`;\n- **`else` in loops** — an unusual branch that runs if the loop finished without `break`.\n\n## Infinite loops\nAn **infinite loop** is a loop that never ends on its own. With `for` this is almost impossible: it goes through a ready-made set of values, and the set runs out sooner or later. But `while` repeats its body **as long as the condition is true**, and if the condition never becomes false, the loop will spin forever.\n\n### An infinite loop by mistake\nThe most common cause is forgetting to change the variable the condition depends on:\n\n```python\ni = 0\nwhile i < 5:\n    print(i)\n    # forgot i += 1 — the program prints 0 forever\n```\n\nOther typical causes:\n- the variable is changed, but **in the wrong direction**: the condition is `i < 5`, but the body has `i -= 1`;\n- the variable update comes **after `continue`** and is skipped on some iterations;\n- the condition is written so that it is **always true**: for example, `while x != 10:` with `x += 3`, starting from zero — the values 0, 3, 6, 9, 12… are never equal to 10.\n\n```python\nx = 0\nwhile x != 10:     # BUG: x will jump over 10\n    x += 3\n```\n\nIt is better to write the condition \"with a margin\": `while x < 10:` — such a loop will stop in any case.\n\nIf a program hangs in a terminal, you stop it with the `Ctrl+C` key combination. In this app, a hung program is stopped when the check time runs out, and you will see an error.\n\n> Before running a `while` loop, ask yourself: \"Which line in the body brings the condition closer to being false?\" If there is no such line, the loop is infinite.\n\n### An intentional infinite loop: while True\nSometimes an infinite loop is written on purpose. A server waits for requests, a game runs its main loop, a program shows a menu again and again until the user chooses \"Exit\". For this we use `while True:` — the condition `True` is always true.\n\nYou exit such a loop with the `break` statement:\n\n```python\ncount = 0\nwhile True:\n    count += 1\n    if count * count > 50:\n        break\nprint(count)    # 8\n```\n\nThe main advantage of `while True` is that the exit condition can be checked **in the middle** of the body rather than at the beginning. This is especially handy when reading data, when you don't know in advance how much of it there will be.\n\n### Reading until a stop word\nSuppose the user enters words one per line, and the input ends with the word `стоп` (\"stop\"). The version with an ordinary `while` requires reading a line twice — before the loop and at the end of the body:\n\n```python\nword = input()\nwhile word != \"стоп\":\n    print(\"Получено:\", word)\n    word = input()\n```\n\nWith `while True` the reading is written only once:\n\n```python\nwhile True:\n    word = input()\n    if word == \"стоп\":\n        break\n    print(\"Получено:\", word)\nprint(\"Конец\")\n# input: кот, дом, стоп\n# Получено: кот\n# Получено: дом\n# Конец\n```\n\nThis pattern — \"read, check for exit, process\" — comes up all the time. For example, the sum of numbers up to a zero:\n\n```python\ntotal = 0\nwhile True:\n    x = int(input())\n    if x == 0:\n        break\n    total += x\nprint(total)\n# input: 5, 7, -2, 0  ->  output: 10\n```\n\n### A repeating menu\nAnother classic example is a menu that repeats until the exit command is chosen:\n\n```python\nbalance = 0\nwhile True:\n    command = input()\n    if command == \"выход\":\n        break\n    elif command == \"плюс\":\n        balance += 10\n    elif command == \"минус\":\n        balance -= 10\n    else:\n        print(\"Неизвестная команда:\", command)\n        continue\n    print(\"Баланс:\", balance)\n# input: плюс, плюс, ой, минус, выход\n# Баланс: 10\n# Баланс: 20\n# Неизвестная команда: ой\n# Баланс: 10\n```\n\n### Rules for while True\n- As soon as you have written `while True:`, write the exit condition with `break` right away. This is the first thing people check when hunting for hangs.\n- Make sure the exit condition is **reachable**: with any valid data, `break` will fire sooner or later.\n- If the exit condition can be conveniently written in the `while` header, do it that way: `while x < 10:` is clearer than `while True` with `if x >= 10: break`.\n\n## Iterating over strings in a loop\nA string is a sequence of characters, and `for` can go through it character by character. You have already seen this in the lesson on string length and `in`; now that we have conditions, `break` and `continue`, there are many more possibilities.\n\n### Character-by-character iteration\n```python\nfor ch in \"Кот\":\n    print(ch)\n# К\n# о\n# т\n```\n\nOn each iteration, the variable `ch` gets the next character of the string: first `\"К\"`, then `\"о\"`, then `\"т\"`. Spaces, digits and punctuation marks are characters too, and they also go through the loop.\n\nWith a condition inside the loop you can count characters of a particular kind:\n\n```python\ntext = \"Hello, World 2024\"\nletters = 0\ndigits = 0\nspaces = 0\nfor ch in text:\n    if ch.isalpha():\n        letters += 1\n    elif ch.isdigit():\n        digits += 1\n    elif ch == \" \":\n        spaces += 1\nprint(letters, digits, spaces)    # 10 4 2\n```\n\n### Building a new string\nStrings are immutable, so you cannot \"fix\" characters in a string. But you can build a **new** string: create an empty string before the loop and append characters to it.\n\n```python\ntext = \"к-о-т  и  п-ё-с\"\nresult = \"\"\nfor ch in text:\n    if ch == \"-\":\n        continue          # skip the hyphens\n    result += ch\nprint(result)    # кот  и  пёс\n```\n\nIn the same way you can, for example, replace all vowels with asterisks:\n\n```python\nword = \"программа\"\nresult = \"\"\nfor ch in word:\n    if ch in \"аеёиоуыэюя\":\n        result += \"*\"\n    else:\n        result += ch\nprint(result)    # пр*гр*мм*\n```\n\nNote the trick `ch in \"аеёиоуыэюя\"`: the string of vowels serves as a set of characters to check against.\n\n### Iterating by index\nSometimes you need not only the character but also its **number** (index). Then you go through the numbers from 0 to `len(s) - 1` using `range(len(s))` and take the character by index, `s[i]`:\n\n```python\ns = \"мама\"\nfor i in range(len(s)):\n    print(i, s[i])\n# 0 м\n# 1 а\n# 2 м\n# 3 а\n```\n\nAn index is needed when a character is compared with its neighbour. For example, let's count pairs of identical adjacent letters:\n\n```python\ns = \"aabbbc\"\npairs = 0\nfor i in range(len(s) - 1):\n    if s[i] == s[i + 1]:\n        pairs += 1\nprint(pairs)    # 3\n```\n\nNotice that the loop goes up to `len(s) - 1`; otherwise, on the last iteration `s[i + 1]` would go past the end of the string and the program would crash with an `IndexError`.\n\n### Iterating in reverse order\nThere are three ways to go through a string from the end:\n\n```python\ns = \"abc\"\nfor ch in s[::-1]:                    # slice with step -1\n    print(ch, end=\"\")\nprint()                               # cba\n\nfor i in range(len(s) - 1, -1, -1):   # indices 2, 1, 0\n    print(s[i], end=\"\")\nprint()                               # cba\n\nfor ch in reversed(s):                # the reversed() function\n    print(ch, end=\"\")\nprint()                               # cba\n```\n\nThe `reversed()` function is new to you: it returns the elements of a sequence in reverse order without creating a reversed copy of the string. You can use it directly in `for`.\n\n### Iterating over input lines\nIn programming, \"line\" often means an **input line**. A very common task: first you are given a number `n`, and then `n` lines, each of which has to be processed. For this, a `for` loop with `range(n)` reads the lines one at a time:\n\n```python\nn = int(input())\nlongest = \"\"\nfor _ in range(n):\n    line = input()\n    if len(line) > len(longest):\n        longest = line\nprint(longest)\n# input: 3, кот, бегемот, слон  ->  output: бегемот\n```\n\nThe variable name `_` (underscore) is a widely accepted signal: \"we don't need the iteration number, just repeat `n` times\".\n\nInside such a loop you can also go through the characters of each line — you get a nested loop:\n\n```python\nn = int(input())\ntotal = 0\nfor _ in range(n):\n    line = input()\n    for ch in line:\n        if ch.isdigit():\n            total += 1\nprint(total)\n# input: 2, a1b2, 333  ->  output: 5\n```\n\n## Iterating over sequences\nA **sequence** is an ordered collection of elements, each of which has a number (index). The `for` loop can go through any sequence, and in general through any object that can hand out elements one at a time. Such objects are called **iterable** (from the word \"iteration\").\n\nThe general form is always the same:\n\n```text\nfor element in sequence:\n    actions with element\n```\n\nYou already know what you can iterate over:\n- a **string** — gives characters;\n- **`range()`** — gives integers;\n- **the result of `split()`** — gives words (parts of a string).\n\n### range() as a sequence\n`range()` does not store all the numbers at once but produces them one at a time. That is why even `range(1000000)` doesn't take up much memory. A reminder of its forms:\n\n```python\nfor i in range(3):\n    print(i, end=\" \")\nprint()\n# 0 1 2\n\nfor i in range(2, 6):\n    print(i, end=\" \")\nprint()\n# 2 3 4 5\n\nfor i in range(10, 0, -3):\n    print(i, end=\" \")\nprint()\n# 10 7 4 1\n```\n\nLike a string, `range()` also has a length and supports the `in` check:\n\n```python\nr = range(0, 20, 5)\nprint(len(r))      # 4\nprint(15 in r)     # True\nprint(7 in r)      # False\n```\n\n### Iterating over words: the result of split()\nThe `split()` method from the lesson on splitting strings cuts a string into parts. You can loop over the result directly with `for` — each iteration gets one word:\n\n```python\ntext = \"Python очень простой язык\"\nfor word in text.split():\n    print(word, len(word))\n# Python 6\n# очень 5\n# простой 7\n# язык 4\n```\n\nThis is the most convenient way to process a line of several numbers separated by spaces:\n\n```python\nline = \"3 8 -1 10\"\ntotal = 0\nfor part in line.split():\n    total += int(part)\nprint(total)    # 20\n```\n\nEach `part` is a string (for example, `\"8\"`), so before adding it is converted to a number with the `int()` function.\n\nIt works with a separator too:\n\n```python\ndata = \"яблоко;груша;слива\"\nfor fruit in data.split(\";\"):\n    print(\"-\", fruit)\n# - яблоко\n# - груша\n# - слива\n```\n\n> You will learn exactly what `split()` returns and what else you can do with the result in the block on lists. For now it is enough to know that you can loop over it with `for`.\n\n### Finding the maximum in a sequence\nIterating over a sequence is often needed to find the largest or smallest value. The classic technique: take the first element as the \"best so far\" and compare the rest with it.\n\n```python\nline = \"4 17 9 17 2\"\nbest = None\nfor part in line.split():\n    x = int(part)\n    if best is None or x > best:\n        best = x\nprint(best)    # 17\n```\n\nThe value `None` means \"nothing yet\": on the first iteration `best is None`, and the first number immediately becomes the best.\n\n### Iterating over two sequences by index\nIf you need to walk through two strings at the same time, iterate over a shared index. Let's compare two strings of the same length character by character:\n\n```python\na = \"кошка\"\nb = \"мошка\"\ndiff = 0\nfor i in range(len(a)):\n    if a[i] != b[i]:\n        diff += 1\nprint(diff)    # 1\n```\n\n### You can't change what you are iterating over\nChanging the loop variable **does not affect** the sequence. The assignment `ch = \"x\"` inside `for ch in s` changes only the variable, and the string `s` stays the same. And the assignment `i = 100` inside `for i in range(5)` won't stop the loop: on the next iteration `i` gets the next value from `range()` again.\n\n```python\nfor i in range(3):\n    print(i, end=\" \")\n    i = 100          # useless: the next value comes from range\nprint()\n# 0 1 2\n```\n\n## else in loops\n`for` and `while` loops can have an `else` branch. It surprises many people because it doesn't work like the `else` of an `if`. The rule:\n\n- the `else` block of a loop runs when the loop finished **naturally**: a `for` ran out of elements, a `while` condition became false;\n- if the loop was interrupted by a `break` statement, the `else` block is **skipped**.\n\nThe easiest way to read a loop's `else` is \"**if there was no break**\" — that is, \"if nothing was found\".\n\n```python\nfor ch in \"кот\":\n    if ch == \"ы\":\n        print(\"Нашли ы\")\n        break\nelse:\n    print(\"Буквы ы нет\")\n# Буквы ы нет\n```\n\n```python\nfor ch in \"мыло\":\n    if ch == \"ы\":\n        print(\"Нашли ы\")\n        break\nelse:\n    print(\"Буквы ы нет\")\n# Нашли ы\n```\n\n`else` is written at the same indentation level as `for` (or `while`), not at the level of the `if` inside the loop.\n\n### else instead of a flag\nIn the previous lesson, to find out after the loop whether a value was found, we created a flag variable. `else` does the same thing without a flag. Checking whether a number is prime:\n\n```python\nn = 29\nfor d in range(2, n):\n    if n % d == 0:\n        print(n, \"составное, делится на\", d)\n        break\nelse:\n    print(n, \"простое\")\n# 29 простое\n```\n\nCompare with the flag version:\n\n```python\nn = 29\nis_prime = True\nfor d in range(2, n):\n    if n % d == 0:\n        is_prime = False\n        break\nif is_prime:\n    print(n, \"простое\")\n```\n\nBoth versions are correct. A flag is more convenient if the result is needed in several places in the program; `else` is shorter when you just need to perform an action \"if not found\".\n\n### else with while\nWith `while` everything works the same way. Example: the user has three attempts to enter a password.\n\n```python\nattempts = 3\nwhile attempts > 0:\n    password = input()\n    if password == \"secret\":\n        print(\"Вход выполнен\")\n        break\n    attempts -= 1\nelse:\n    print(\"Попытки закончились\")\n# input: 123, qwerty, secret  ->  Вход выполнен\n# input: 1, 2, 3              ->  Попытки закончились\n```\n\nIf the password is guessed, `break` fires and `else` is skipped. If all three attempts are used up, the condition `attempts > 0` becomes false — the loop ends naturally, and `else` runs.\n\n### When else runs even though the loop didn't\nIf the loop made no iterations at all (for example, `range(0)` or an empty string), there was no `break` either — so `else` will run:\n\n```python\nfor ch in \"\":\n    print(\"Это не напечатается\")\nelse:\n    print(\"else сработал\")\n# else сработал\n```\n\nThis is logical according to the \"if there was no break\" rule, but it often surprises beginners.\n\n### else in nested loops\nEach `else` belongs to its own loop. Let's find the first number in a range that has no divisors from 2 to 5 (other than itself):\n\n```python\nfor n in range(20, 30):\n    for d in range(2, 6):\n        if n % d == 0:\n            break\n    else:\n        print(\"Первое подходящее:\", n)\n        break\n# Первое подходящее: 23\n```\n\nThe inner loop looks for a divisor. If a divisor is found — the inner loop does `break`, its `else` is skipped, and the outer loop moves on to the next `n`. If there is no divisor, the `else` of the inner loop runs: we print the number and `break` out of the outer loop.\n\n### Common mistakes with else\n- Thinking that `else` runs \"if the loop didn't run even once\". No: it runs whenever there was no `break` — including after a full pass.\n- Indenting `else` at the level of the `if` inside the loop. Then it is the `else` of the `if`, and it will fire on every iteration.\n- Using `else` on a loop that has no `break`. Such an `else` always runs, and it is simpler to just write the code after the loop.\n\n> If a loop's `else` might confuse the reader, add a comment: `else:  # no break`.\n\n## Common mistakes in this lesson\n- A `while` without changing the condition variable, or with a `!=` condition whose value the variable \"jumps over\" — an infinite loop.\n- `while True` without a reachable `break`.\n- Going past the end of a string when accessing a neighbour: `s[i + 1]` when `i` has reached the last index.\n- Forgetting to convert the parts from `split()` to numbers with `int()` — then `\"2\" + \"3\"` gives `\"23\"`, and adding a string to a number gives an error.\n- Wrong indentation of a loop's `else`.\n\n## Summary\n- An infinite loop by mistake happens when the `while` condition never becomes false. An intentional infinite loop is written as `while True` with an exit via `break`.\n- The \"read, check for exit, process\" pattern is conveniently written with `while True`.\n- A string can be iterated character by character (`for ch in s`), by index (`for i in range(len(s))`), or in reverse order (`s[::-1]`, `reversed(s)`).\n- Input lines are iterated with a `for _ in range(n)` loop with `input()` in the body.\n- `for` iterates over any sequence: strings, `range()`, the result of `split()`.\n- A loop's `else` runs if the loop finished without `break`; read it as \"if nothing was found\".",
  "tasks": [
   {
    "q": "The user enters integers one per line until they enter zero. How many numbers there will be is not known in advance. Find their sum. Use a while True loop and break.\n\nInput:\nSeveral lines, each with one integer (from -1000 to 1000). The last line is the number 0, which marks the end of input. There may be from 0 to 100 numbers before the zero.\n\nOutput:\nOne number — the sum of all the numbers before the zero.",
    "method": "The number of values is unknown, so for with range() doesn't fit. The while True loop reads a number, immediately checks the exit condition, and only then adds the number to the sum. The zero doesn't get into the sum because break fires first."
   },
   {
    "q": "The user enters words one per line. The input ends with the word «стоп» (stop). Count how many words were entered before «стоп» and find the longest of them.\n\nInput:\nSeveral lines, each with one word. The last line is the word «стоп». There is at least one word before it (no more than 100 words).\n\nOutput:\nTwo lines: the first contains the number of words before «стоп», the second the longest word (if there are several, the one that came first).",
    "method": "The \"read, check for exit, process\" pattern. The word «стоп» is not counted because break comes before the counter is increased. For the longest word we keep longest and replace it only on the strict inequality len(word) > len(longest) — then, with equal lengths, the first word stays."
   },
   {
    "q": "Find the first word in a line whose length is greater than k letters. Use a for loop with an else branch.\n\nInput:\nTwo lines: the first contains words separated by spaces (from 1 to 50 words), the second an integer k (from 0 to 30).\n\nOutput:\nThe first word longer than k characters. If there is no such word, print «Нет» (no).",
    "method": "We go through the words produced by the split() method. As soon as we find a suitable one, we print it and exit with break; then the loop's else branch is skipped. If the loop went through all the words and no break happened, else runs and prints «Нет»."
   },
   {
    "q": "Count how many uppercase letters, lowercase letters and digits there are in a string.\n\nInput:\nOne line — a text from 1 to 200 characters long (Russian and Latin letters, digits, spaces, punctuation).\n\nOutput:\nThree numbers separated by spaces: the number of uppercase letters, the number of lowercase letters and the number of digits.",
    "method": "We go through the string character by character and check the kind of each character with the isupper(), islower() and isdigit() methods. Each kind has its own counter, created before the loop. Spaces and punctuation marks match none of the checks and are not counted."
   },
   {
    "q": "Count how many times two adjacent characters in a string are the same.\n\nInput:\nOne line from 1 to 200 characters long.\n\nOutput:\nOne number — the number of positions i for which character number i equals character number i + 1.",
    "method": "We need to iterate by index because a character is compared with its neighbour. The index i goes up to len(s) - 2 inclusive, that is, range(len(s) - 1) — otherwise s[i + 1] would go past the end of the string. For example, «aaa» has two pairs: (0, 1) and (1, 2)."
   },
   {
    "q": "A line contains integers separated by spaces. Find their sum and the largest number.\n\nInput:\nOne line — from 1 to 100 integers (from -10000 to 10000) separated by spaces.\n\nOutput:\nTwo numbers separated by a space: the sum of all the numbers and the largest of them.",
    "method": "split() cuts the line into parts, and the for loop goes through them one by one. We convert each part to a number with the int() function. The sum accumulates in total. For the maximum, best is initially None (\"nothing yet\"), and the first number immediately becomes the best; after that, best is replaced only if a larger number comes along."
   },
   {
    "q": "You are given n lines. Count how many of them are palindromes — they read the same from left to right and from right to left (taking case and all characters into account).\n\nInput:\nThe first line contains an integer n (from 1 to 50). Then n lines follow, each a non-empty text up to 100 characters long.\n\nOutput:\nOne number — the number of palindrome lines.",
    "method": "The for _ in range(n) loop repeats the reading n times; the iteration number is not needed, so the variable is named _. We compare the line with its reversed copy line[::-1]: if they are equal, it is a palindrome."
   },
   {
    "q": "Check whether a number is prime using a for loop with an else branch. If the number is composite, print its smallest divisor greater than 1.\n\nInput:\nOne line — an integer n (from 2 to 100000).\n\nOutput:\nIf the number is prime, one word: «простое» (prime). Otherwise, the word «составное» (composite) followed by a space and the smallest divisor of the number greater than 1.",
    "method": "We go through the divisors d in increasing order, so the first divisor found is the smallest: we print it and exit with break. If the loop went through all d without a break, else fires — there are no divisors, the number is prime. To speed things up, you can stop when d * d > n: there can be no divisors beyond that point. For n = 2 and n = 3 the range is empty or almost empty, and else also works correctly."
   },
   {
    "q": "The \"Guess the number\" game. A number has been chosen; the player names numbers until they guess it. For each wrong attempt, the program hints whether the secret number is greater or smaller.\n\nInput:\nThe first line contains the secret integer (from 1 to 100). Then come the player's attempts, one integer per line. The secret number is guaranteed to be among the attempts (no more than 50 attempts).\n\nOutput:\nFor each wrong attempt, a line «Больше» (greater) if the secret number is greater than the attempt, or «Меньше» (smaller) if it is smaller. When the number is guessed, the line «Угадано за K попыток» (guessed in K attempts), where K is the number of the correct attempt.",
    "method": "How many attempts there will be is not known in advance, so while True fits. On each iteration we read an attempt and increase the counter. If it's a correct guess, we print the result and break. Otherwise we compare: if the attempt is smaller than the secret number, the hint is «Больше», and vice versa."
   },
   {
    "q": "Password check with a limited number of attempts. Use a while loop with an else branch.\n\nInput:\nThe first line contains the correct password (a string without spaces). The second line contains the number of attempts k (from 1 to 10). Then come up to k lines with the user's attempts: the program reads the next attempt only if the password has not been guessed yet and attempts remain.\n\nOutput:\nIf the password is guessed, the line «Доступ разрешён с попытки N» (access granted on attempt N), where N is the number of the correct attempt. If all k attempts are wrong, the line «Доступ запрещён» (access denied).",
    "method": "The while loop runs until the attempts are used up. On the correct password we print the message and exit with break — the else branch is skipped. If all attempts are wrong, the condition attempt < k becomes false, the loop ends naturally, and else runs with the message «Доступ запрещён»."
   }
  ],
  "quiz": [
   {
    "q": "Which of these loops is infinite?",
    "o": [
     "for i in range(10):",
     "i = 0; while i < 10: i += 1",
     "x = 0; while x != 10: x += 3",
     "while False:"
    ],
    "e": "x takes the values 0, 3, 6, 9, 12… and is never equal to 10, so the condition x != 10 is always true."
   },
   {
    "q": "How do you usually exit a while True loop?",
    "o": [
     "The loop ends by itself after 1000 iterations",
     "With the break statement when the exit condition is met",
     "With the continue statement",
     "With the pass statement"
    ],
    "e": "The condition True is always true, so the exit is done inside the body: if condition: break."
   },
   {
    "q": "What will this code print?\nfor ch in reversed(\"abc\"):\n    print(ch, end=\"\")",
    "o": [
     "abc",
     "cba",
     "c",
     "An error"
    ],
    "e": "reversed() returns the characters in reverse order."
   },
   {
    "q": "What will this code print?\ntotal = 0\nfor part in \"1 2 3\".split():\n    total += int(part)\nprint(total)",
    "o": [
     "123",
     "6",
     "1 2 3",
     "An error"
    ],
    "e": "split() splits the string into the parts \"1\", \"2\", \"3\", int() converts them to numbers, and the sum is 6."
   },
   {
    "q": "When does the else block of a for loop run?",
    "o": [
     "If the loop finished without break",
     "If the loop was interrupted by break",
     "Only if the loop made no iterations at all",
     "On every iteration where the if condition is false"
    ],
    "e": "A loop's else runs when the loop finishes naturally. If break fired, else is skipped."
   },
   {
    "q": "What will this code print?\nfor ch in \"\":\n    print(\"цикл\")\nelse:\n    print(\"else\")",
    "o": [
     "цикл",
     "Nothing",
     "else",
     "An error"
    ],
    "e": "The loop made no iterations, but there was no break either, so else runs."
   },
   {
    "q": "What will this code print?\nfor i in range(3):\n    print(i, end=\" \")\n    i = 10",
    "o": [
     "0 10",
     "0",
     "0 1 2",
     "An infinite loop"
    ],
    "e": "Assigning to the loop variable doesn't affect range: on the next iteration i gets the next value again."
   },
   {
    "q": "Why, in the loop for i in range(len(s) - 1), when comparing s[i] and s[i + 1], do we use len(s) - 1 rather than len(s)?",
    "o": [
     "It's faster",
     "To skip the first character",
     "It is a mandatory rule for any loop over a string",
     "Otherwise, at the last i, the expression s[i + 1] would go past the end of the string and cause an IndexError"
    ],
    "e": "The last index of a string is len(s) - 1. If i reaches it, s[i + 1] does not exist."
   },
   {
    "q": "What will this code print?\nn = 3\nwhile n > 0:\n    n -= 1\nelse:\n    print(\"готово\", n)",
    "o": [
     "готово 0",
     "готово 3",
     "Nothing",
     "готово -1"
    ],
    "e": "The loop decreases n to 0, the condition becomes false, the loop ends without break, and else runs."
   },
   {
    "q": "What does the variable name _ mean in the loop for _ in range(n)?",
    "o": [
     "It is a special command for skipping an iteration",
     "We don't need the variable's value; we just repeat the body n times",
     "The loop will run 0 times",
     "It is an error — you can't name variables like that"
    ],
    "e": "_ is an ordinary variable name, but by convention it shows that the iteration number is not used."
   }
  ]
 }
});
