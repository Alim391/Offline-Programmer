addTranslations("en", {
 "pyj-8-1": {
  "body": "## What is a loop?\nImagine you need to print the numbers from 1 to 5. With what you already know, it looks like this:\n\n```python\nprint(1)\nprint(2)\nprint(3)\nprint(4)\nprint(5)\n```\n\nFive lines — bearable. But what if there are 1000 numbers? What if the user enters how many there are, and even the programmer doesn't know it in advance? Writing \"the right number\" of `print()` lines is impossible: a program is written once, but the number is new every time.\n\nFor such tasks, every programming language has a **loop** — a construct that **repeats** the same piece of code many times. The same output of the numbers from 1 to 5 with a loop looks like this (we'll see how it works below):\n\n```python\ni = 1\nwhile i <= 5:\n    print(i)\n    i += 1\n# 1\n# 2\n# 3\n# 4\n# 5\n```\n\nIf you replace `5` with `1000`, the program will print a thousand numbers, and the length of the code won't change. And if instead of `5` you write a variable read with `input()`, the program will print as many numbers as the user asks for.\n\n### Words you need to know\n- **Loop body** — the commands that are repeated. In Python the body is indented by 4 spaces, just like the body of an `if`.\n- **Iteration** — one execution of the loop body. \"The loop made 5 iterations\" means \"the body was executed 5 times\".\n- **Loop condition** — the expression that decides whether one more iteration will be made.\n- **Loop variable (counter)** — a variable that changes on each iteration and helps figure out when it's time to stop.\n\n### Loops in everyday life\nWe constantly act \"in loops\", we just don't call them that:\n- \"Until the soup boils — wait and check.\" We repeat \"wait and look\" while the condition \"hasn't boiled\" is true.\n- \"For each notebook in the stack — check it and give a grade.\" We repeat an action for each item from a set.\n- \"Do 20 squats.\" We repeat an action a number of times known in advance.\n\nComputers are especially good at repetition: a million identical actions take them a fraction of a second. Almost every useful program contains loops: process all the lines of a file, check every character of a password, add up all the purchases on a receipt, show a menu again and again until the user chooses \"Exit\".\n\n### Two kinds of loops in Python\nPython has two loops:\n- `while` — \"**while** the condition is true, repeat\". Used when you don't know in advance how many repetitions there will be.\n- `for` — \"**for each** element of a collection, do this\". You already know the simplest form of `for`: in the lesson on iterating over a string we wrote `for ch in s:`. We'll cover the `for` loop and the `range()` function in full in the next lesson.\n\nThis lesson is about the `while` loop, the loop with the simplest structure: it has nothing but a condition and a body.\n\n## The while loop\n### How while is written\n```python\nwhile condition:\n    loop body\n```\n\n- `while` is a keyword;\n- after it comes the **condition**: any expression that gives `True` or `False`, exactly the same as in `if` (comparisons, `and`, `or`, `not`, `in`);\n- at the end of the line — a required **colon**;\n- below, indented — the **body**: one or more commands.\n\nCommands after the loop are written without indentation again — that's how Python knows where the body ended.\n\n### How while works\nThe `while` loop is very similar to `if`. There is only one difference: `if` checks the condition **once**, while `while` comes back and checks it **again and again**:\n\n- Python evaluates the condition.\n- If it is `False`, the body is skipped and the program goes to the first command after the loop.\n- If it is `True`, the body is executed in full, and then Python **returns to the condition** and checks it again.\n\nCompare:\n\n```python\nx = 1\nif x <= 3:\n    print(\"if:\", x)\n    x += 1\n# if: 1\n\nx = 1\nwhile x <= 3:\n    print(\"while:\", x)\n    x += 1\n# while: 1\n# while: 2\n# while: 3\n```\n\n### Tracing: running the loop in your head\nLet's go step by step through a program that prints the numbers from 1 to 3 and then the word «Конец» (end):\n\n```python\ni = 1\nwhile i <= 3:\n    print(i)\n    i += 1\nprint(\"Конец\")\n```\n\n- `i = 1`. The check `1 <= 3` is `True`. We print `1`, `i` becomes 2.\n- The check `2 <= 3` is `True`. We print `2`, `i` becomes 3.\n- The check `3 <= 3` is `True`. We print `3`, `i` becomes 4.\n- The check `4 <= 3` is `False`. The loop is over, we print `Конец`.\n\nThat's three iterations in total, but the condition was checked **four** times: the last check is exactly what stopped the loop. After the loop `i` equals 4 — the variable keeps its last value.\n\n> If the result of a loop seems strange, do such a trace on paper or temporarily add `print(i)` to the body to see each iteration.\n\n### The body may not run even once\nThe condition is checked **before** each iteration, including the first one. If it is false from the very beginning, the body won't run even once:\n\n```python\nn = 10\nwhile n < 5:\n    print(\"Эта строка не напечатается\")\nprint(\"После цикла\")\n# После цикла\n```\n\n### A counter: three required parts\nMost often `while` works with a counter. Such a loop always has three parts, and you can't forget any of them:\n\n- the **initial value** of the counter — before the loop: `i = 1`;\n- the **condition** — in the `while` line: `i <= n`;\n- the **change** of the counter — in the body: `i += 1`.\n\nThe counter can be increased by any step and even decreased:\n\n```python\ni = 0\nwhile i <= 10:\n    print(i, end=\" \")\n    i += 2\nprint()\n# 0 2 4 6 8 10\n\nt = 5\nwhile t > 0:\n    print(t, end=\" \")\n    t -= 1\nprint(\"Пуск!\")\n# 5 4 3 2 1 Пуск!\n```\n\nNote the technique from the lesson on `print()`: `end=\" \"` prints the numbers separated by spaces on one line, and an empty `print()` after the loop moves to a new line.\n\n### The number of repetitions from input\nNow let's do something impossible without a loop: print as many lines as the user asked for.\n\n```python\nn = int(input())     # entered 3\ni = 1\nwhile i <= n:\n    print(f\"Строка номер {i}\")\n    i += 1\n# Строка номер 1\n# Строка номер 2\n# Строка номер 3\n```\n\n### Accumulating a result: sum and product\nThe second most important technique is the **accumulator**. It's a variable that is created **before** the loop, something is added to it on each iteration, and it is printed after the loop.\n\nThe sum of the numbers from 1 to n:\n\n```python\nn = int(input())     # entered 5\ntotal = 0\ni = 1\nwhile i <= n:\n    total += i\n    i += 1\nprint(total)         # 15\n```\n\nThe product of the numbers from 1 to n (it's called the **factorial** and is written n!):\n\n```python\nn = int(input())     # entered 5\nresult = 1           # for a product start with 1, not 0!\ni = 1\nwhile i <= n:\n    result *= i\n    i += 1\nprint(result)        # 120\n```\n\n> A sum starts at 0, a product at 1. If you start a product at 0, the result will always be 0.\n\n### A counter with a condition inside\nYou can write any commands inside the loop body, including `if`. Let's count how many numbers from 1 to n are divisible by 3:\n\n```python\nn = int(input())     # entered 10\ncount = 0\ni = 1\nwhile i <= n:\n    if i % 3 == 0:\n        count += 1\n    i += 1\nprint(count)         # 3  (these are 3, 6, 9)\n```\n\nWatch the indentation: `count += 1` is shifted by 8 spaces — it's inside the `if`; `i += 1` by 4 spaces — it's inside the loop but outside the `if`, and runs on every iteration.\n\n### When the number of steps is unknown in advance\nThe main strength of `while` is in tasks where we don't know how many repetitions there will be. A classic example is splitting a number into digits. The last digit of a number is the remainder of dividing it by 10, and `n //= 10` \"cuts off\" the last digit:\n\n```python\nn = 4071\nprint(n % 10)        # 1  — the last digit\nprint(n // 10)       # 407 — the number without its last digit\n```\n\nWe'll cut off digits until the number becomes zero:\n\n```python\nn = int(input())     # entered 4071\ndigit_sum = 0\nwhile n > 0:\n    digit_sum += n % 10\n    n //= 10\nprint(digit_sum)     # 12  (4 + 0 + 7 + 1)\n```\n\nThe trace: `n = 4071` → added 1, `n = 407` → added 7, `n = 40` → added 0, `n = 4` → added 4, `n = 0` — the condition is false, stop. We didn't know in advance how many digits the number has, and the loop itself made exactly as many steps as needed.\n\nAnother example — how many times a number can be halved until it becomes less than 1:\n\n```python\nx = 100\nsteps = 0\nwhile x >= 1:\n    x /= 2\n    steps += 1\nprint(steps)         # 7\n```\n\n### Reading data up to a sentinel value\nData is often entered one number per line, and the end of input is marked by a special value, for example `0` or the word `стоп` (stop). Such a value is called a **sentinel**. The solution template:\n\n```python\ntotal = 0\nx = int(input())         # read the first number BEFORE the loop\nwhile x != 0:\n    total += x           # process the current number\n    x = int(input())     # read the next number AT THE END of the body\nprint(total)\n# input: 5, 3, 10, 0  ->  output: 18\n```\n\nWhy is reading done in two places? The condition `x != 0` needs some value of `x` already at the first check, so we read the first number before the loop. And at the end of the body we read the next number so that the condition checks a fresh value. The zero itself doesn't get into the sum — the loop ends immediately when it appears.\n\nReading words up to a sentinel word works the same way:\n\n```python\ncount = 0\nword = input()\nwhile word != \"стоп\":\n    count += 1\n    word = input()\nprint(count)\n# input: кот, пёс, стоп  ->  output: 2\n```\n\n### Reading a given number of values\nIf the first line says how many numbers follow, we read them one by one in a loop with a counter. There's no need to store all the numbers: we process each one right away.\n\n```python\nn = int(input())         # how many numbers\ntotal = 0\ni = 0\nwhile i < n:\n    x = int(input())     # the next number\n    total += x\n    i += 1\nprint(total)\n# input: 3, 10, 20, 5  ->  output: 35\n```\n\n### Finding the largest\nTo find the largest number, we create a \"best result\" variable and compare each new number with it. It's convenient to take the initial value from the first number:\n\n```python\nx = int(input())\nbiggest = x\nwhile x != 0:\n    if x > biggest:\n        biggest = x\n    x = int(input())\nprint(biggest)\n# input: 4, 17, 9, 0  ->  output: 17\n```\n\n### Repeating until the right answer\n`while` naturally describes \"keep asking until they answer correctly\":\n\n```python\npassword = input()            # the first attempt\nattempts = 1\nwhile password != \"python\":\n    print(\"Неверно, попробуйте ещё\")\n    password = input()\n    attempts += 1\nprint(\"Доступ открыт, попыток:\", attempts)\n```\n\n### The condition can be anything\nIn a `while` condition you can use everything you know about logical expressions: several comparisons, `and`, `or`, `not`, the `in` check, truthiness of values.\n\n```python\na = 0\nb = 100\nwhile a < b and b - a > 10:\n    a += 15\n    b -= 5\nprint(a, b)          # 75 75\n```\n\nLet's trace it: (0, 100) → (15, 95) → (30, 90) → (45, 85) → (60, 80) → (75, 75). On the last step `a < b` became false, and the loop stopped. With complex conditions, don't guess the result \"by eye\" — do a trace.\n\nA string can also be a condition: a non-empty string is true, an empty one is false. Here is a loop that \"cuts off\" the first character of a string until the string is empty:\n\n```python\ns = \"кот\"\nwhile s:\n    print(s)\n    s = s[1:]\n# кот\n# от\n# т\n```\n\n### Doubling and percentages\nAnother typical scenario is \"how many steps it takes for a quantity to reach a goal\". For example, a deposit grows by 10% a year; how many years does it take for 1000 to turn into at least 2000?\n\n```python\nmoney = 1000\nyears = 0\nwhile money < 2000:\n    money = money + money * 10 // 100\n    years += 1\nprint(years, money)  # 8 2142\n```\n\nHere we calculate the percentage with integers (`* 10 // 100`) to avoid dealing with fractions.\n\n### An accidentally infinite loop\nIf the condition never becomes false, the loop will never end. Most often this happens when you forget to change the counter:\n\n```python\ni = 1\nwhile i <= 5:\n    print(i)\n    # forgot i += 1 — the program prints 1 forever\n```\n\nOr change it in the wrong direction:\n\n```python\ni = 1\nwhile i <= 5:\n    print(i)\n    i -= 1           # i decreases: 1, 0, -1, -2 ... and is always <= 5\n```\n\nYou can stop a hung program in the terminal with the key combination `Ctrl+C`. Such a program will never end by itself — it has to be stopped forcibly. We'll talk about intentionally infinite loops and how to exit them in the next lessons of this block.\n\n> Before running any `while`, ask yourself: \"what in the loop body changes so that the condition will become false one day?\" If there's no answer, the loop is infinite.\n\n### Indentation in a loop\nAs with `if`, indentation determines what belongs to the loop body. One line that has \"drifted\" left or right completely changes the meaning of the program:\n\n```python\ni = 1\ntotal = 0\nwhile i <= 3:\n    total += i\n    i += 1\n    print(total)     # inside the loop: prints 1, 3, 6\nprint(total)         # after the loop: prints 6 once\n```\n\nIf `i += 1` were without indentation (after the loop), the loop would become infinite: the counter would never change inside the body.\n\n## Common mistakes\n- **Forgetting to change the counter** in the body — an infinite loop.\n- **Off-by-one error**: `while i < n` runs the body for i from 1 to n - 1, and `while i <= n` up to n inclusive. Decide in advance whether you need the right boundary, and test with a small n.\n- **The accumulator is created inside the loop.** `total = 0` in the body resets the sum on every iteration. Accumulators and counters are created before the loop.\n- **The result is printed inside the loop**, but it's needed once afterwards — check the indentation of `print()`.\n- **A product started at 0** — the result is always 0.\n- **In a sentinel loop you forgot to read the next number** at the end of the body — the loop processes the same number forever.\n- **A forgotten colon** after the condition — `SyntaxError`; no indentation for the body — `IndentationError`.\n- **Using `=` instead of `==`** in the condition: `while x = 0:` is a `SyntaxError`.\n\n## Practical tips\n- The \"counter\" template: `i = start` → `while i <= end:` → body → `i += step`.\n- The \"accumulator\" template: create it before the loop, change it in the body, print it after the loop.\n- The \"up to a sentinel\" template: read before the loop → `while x != sentinel:` → process → read the next value at the end of the body.\n- Test the loop on edge cases: n = 0, n = 1, a sentinel value entered right away.\n- Choose `while` when the number of repetitions is unknown in advance (\"until the number becomes zero\", \"until 0 is entered\"). If the number of repetitions is known, in the next lesson you'll learn a shorter tool — `for` with `range()`.",
  "tasks": [
   {
    "q": "Print all integers from 1 to n, each on a separate line. Use a while loop.\n\nInput:\nOne line — an integer n (from 1 to 100).\n\nOutput:\nn lines: the numbers 1, 2, ..., n, one per line.",
    "method": "The counter i starts at 1, the condition i <= n includes the right boundary, and i += 1 at the end of the body advances the counter. Without that line the loop would become infinite."
   },
   {
    "q": "Do a countdown: print the numbers from n to 1 on one line separated by spaces, and on the next line the word «Пуск!» (launch!). Use a while loop.\n\nInput:\nOne line — an integer n (from 1 to 50).\n\nOutput:\nTwo lines. The first — the numbers n, n - 1, ..., 1 separated by spaces. The second — «Пуск!».",
    "method": "The counter is decreased with n -= 1, and the loop runs while n > 0. The numbers are printed with end=\" \" on one line; an empty print() after the loop moves to a new line, then «Пуск!» is printed. The checker ignores a trailing space at the end of the first line."
   },
   {
    "q": "Find the sum of all integers from 1 to n inclusive using a while loop.\n\nInput:\nOne line — an integer n (from 1 to 10000).\n\nOutput:\nOne integer — the sum 1 + 2 + ... + n.",
    "method": "The accumulator total is created before the loop and equals 0. On each iteration the current i is added to it. Print it once — after the loop, without indentation."
   },
   {
    "q": "Calculate the factorial of n: the product 1 * 2 * ... * n. By definition, the factorial of zero is 1.\n\nInput:\nOne line — an integer n (from 0 to 20).\n\nOutput:\nOne integer — n!.",
    "method": "A product accumulator starts at 1, not 0. With n = 0 the condition 1 <= 0 is false right away, the body never runs, and 1 is printed — exactly 0! = 1."
   },
   {
    "q": "Find the sum of the digits of an integer without converting it to a string: take the last digit as n % 10 and drop it with n //= 10 until the number becomes zero.\n\nInput:\nOne line — a non-negative integer n (from 0 to 10 to the power of 18).\n\nOutput:\nOne integer — the sum of the digits of n.",
    "method": "n % 10 is the last digit, n //= 10 cuts it off. The loop repeats while the number still has digits (n > 0). For n = 0 the body never runs, and the sum stays 0 — which is the correct answer."
   },
   {
    "q": "Reverse an integer: print the number written with the same digits in reverse order. Leading zeros of the result are not printed (for example, 1200 turns into 21). Solve the task with a while loop using the % and // operations, without converting the number to a string.\n\nInput:\nOne line — an integer n (from 1 to 10 to the power of 9).\n\nOutput:\nOne integer — n written backwards.",
    "method": "At each step take the last digit n % 10 and \"append\" it to the right of the result: rev * 10 shifts the digits collected so far to the left, and + n % 10 puts the new digit at the end. Then n //= 10 removes the processed digit. Since rev is a number, leading zeros disappear by themselves."
   },
   {
    "q": "Read integers one at a time until 0 appears — it marks the end of input (the 0 itself is not counted). Count how many numbers were entered before the zero, and their sum.\n\nInput:\nSeveral lines, each containing one integer (from -1000 to 1000). The last line is the number 0, there are no zeros before it. The zero may also be the first line.\n\nOutput:\nOne line — two integers separated by a space: the count of numbers before the zero and their sum.",
    "method": "The \"up to a sentinel value\" template: read the first number before the loop, process it in the body and read the next one at the end of the body. When 0 is read, the condition x != 0 is false, and the loop ends without adding the zero to the answer."
   },
   {
    "q": "Find the largest and the smallest of several numbers without using the max() and min() functions. Read the numbers one at a time in a while loop.\n\nInput:\nThe first line is an integer n (from 1 to 100), the count of numbers. Then n lines follow, each containing one integer (from -10000 to 10000).\n\nOutput:\nOne line — the largest and the smallest number separated by a space.",
    "method": "The first number immediately becomes both the largest and the smallest. Read the remaining n - 1 numbers in a loop (counter from 1, while i < n) and compare them with the current records. You can't start with 0: if all the numbers are negative, zero would wrongly turn out to be the largest."
   },
   {
    "q": "Check the Collatz conjecture: if the number is even, divide it by 2 (integer division), otherwise multiply it by 3 and add 1. Repeat until the number equals 1, and count the number of steps.\n\nInput:\nOne line — an integer n (from 1 to 100000).\n\nOutput:\nOne integer — how many steps it took to reach 1 (for n = 1 the answer is 0).",
    "method": "The number of steps isn't known in advance — a typical task for while. Inside the body, if chooses the action, and the counter steps increases on each iteration. Divide with // so the number stays an integer."
   },
   {
    "q": "A deposit grows by p percent every year; interest is calculated with integers: the yearly increase equals (current amount * p) // 100. Calculate after how many years the amount first becomes at least the target, and what it will be at that moment.\n\nInput:\nThree lines: the initial amount (an integer from 100 to 100000), the percentage p (an integer from 1 to 50) and the target (an integer from 1 to 1000000).\n\nOutput:\nOne line — two integers separated by a space: the number of years and the deposit amount at the end of that year. If the initial amount is already at least the target, print 0 and the initial amount.",
    "method": "The loop runs while the target hasn't been reached (money < target). In each iteration money * p // 100 is added to the amount and the year counter grows by 1. If the target is reached right away, the body never runs, and 0 and the initial amount are printed. The constraints (amount from 100, percentage from 1) guarantee that the increase is at least 1 and the loop will end."
   }
  ],
  "quiz": [
   {
    "q": "What is a loop iteration?",
    "o": [
     "One execution of the loop body",
     "A counter variable",
     "An error in a loop",
     "The loop condition"
    ],
    "e": "An iteration is one execution of the body. \"The loop made 5 iterations\" means the body was executed 5 times."
   },
   {
    "q": "How does while differ from if?",
    "o": [
     "while checks the condition only once",
     "if can run its body many times",
     "After running the body, while checks the condition again",
     "They don't differ, they are synonyms"
    ],
    "e": "if checks the condition once, while while returns to the condition after each iteration and repeats the body as long as it is true."
   },
   {
    "q": "How many times will the loop body run?\n\ni = 1\nwhile i <= 4:\n    i += 1",
    "o": [
     "3",
     "4",
     "5",
     "Forever"
    ],
    "e": "i takes the values 1, 2, 3, 4 — the condition is true for each of them. At i = 5 the condition is false. That's 4 iterations in total."
   },
   {
    "q": "What does this code print?\n\nn = 10\nwhile n < 5:\n    print(n)\nprint(\"конец\")",
    "o": [
     "Nothing, the program hangs",
     "An error",
     "10, and then конец",
     "конец"
    ],
    "e": "The condition 10 < 5 is false already at the first check, so the body never runs and «конец» (end) is printed right away."
   },
   {
    "q": "Why is this loop infinite?\n\ni = 1\nwhile i <= 5:\n    print(i)",
    "o": [
     "The condition is written incorrectly",
     "There is no colon",
     "i doesn't change in the loop body",
     "You can't print inside a loop"
    ],
    "e": "The counter i always equals 1, so the condition is always true. You need to add i += 1 to the body."
   },
   {
    "q": "What value should a product accumulator start with?",
    "o": [
     "1",
     "-1",
     "Any value",
     "0"
    ],
    "e": "If you start with 0, the product will always be 0. For a product the initial value is 1, for a sum it's 0."
   },
   {
    "q": "What does this code print?\n\nn = 352\ns = 0\nwhile n > 0:\n    s += n % 10\n    n //= 10\nprint(s)",
    "o": [
     "3",
     "253",
     "352",
     "10"
    ],
    "e": "The loop cuts off the digits 2, 5, 3 one by one and adds them up: 2 + 5 + 3 = 10."
   },
   {
    "q": "Numbers are entered until a zero. Where should the next number be read in the sentinel-value template?",
    "o": [
     "Only at the beginning of the body",
     "The first one before the loop, the following ones at the end of the body",
     "After the loop",
     "Only before the loop"
    ],
    "e": "The condition needs a value already at the first check, so the first number is read before the loop. At the end of the body the next one is read so that the condition checks a fresh value."
   },
   {
    "q": "What does this code print?\n\ni = 0\ntotal = 0\nwhile i < 3:\n    total = 0\n    total += i\n    i += 1\nprint(total)",
    "o": [
     "2",
     "6",
     "3",
     "0"
    ],
    "e": "total = 0 is inside the body and resets the accumulator on every iteration. After the last iteration total = 0 + 2 = 2. The accumulator must be created before the loop."
   },
   {
    "q": "When is the while loop the best fit?",
    "o": [
     "When the program has no input()",
     "When you need to print exactly 10 lines",
     "When the number of repetitions is unknown in advance",
     "Only for iterating over the characters of a string"
    ],
    "e": "while is a \"while the condition is true\" loop. It's handy when you don't know how many steps there will be: until the number becomes zero, until 0 is entered, and so on."
   }
  ]
 },
 "pyj-8-2": {
  "body": "## The for loop\nIn the previous lesson you met the `while` loop: it repeats its body **while** a condition is true. It can solve any repetition task, but it has an inconvenience. Look once more at the most common case — repeating an action a given number of times:\n\n```python\ni = 1\nwhile i <= 5:\n    print(i)\n    i += 1\n```\n\nHere three separate lines serve the counter: the initial value, the condition and the change. Forget `i += 1` — and the loop becomes infinite. The `for` loop writes the same thing in one line, and it's impossible to forget to change the counter:\n\n```python\nfor i in range(1, 6):\n    print(i)\n# 1\n# 2\n# 3\n# 4\n# 5\n```\n\n### How for is written\n```python\nfor variable in sequence:\n    loop body\n```\n\n- `for` is a keyword;\n- the **loop variable** is the name of the variable that receives each element in turn (you choose the name: `i`, `ch`, `number`);\n- `in` — the word \"in\";\n- the **sequence** is what we iterate over: a string or a range of numbers `range(...)` (later you'll learn other sequences too — lists, tuples, dictionaries);\n- at the end of the line — a required **colon**, and the body is indented by 4 spaces — just like with `if` and `while`.\n\nIt reads like this: \"for each element of the sequence, execute the body\". Python takes the first element, puts it into the variable and executes the body; takes the second element, executes the body again — and so on until the elements run out. When the elements run out, the loop ends and the program goes to the first line after it.\n\n### for over a string — a recap\nYou've already worked with this form in the lesson on iterating over a string:\n\n```python\nfor ch in \"кот\":\n    print(ch)\n# к\n# о\n# т\nprint(\"Готово\")    # Готово\n```\n\nOn the first iteration `ch` equals `\"к\"`, on the second `\"о\"`, on the third `\"т\"`. The string ended — so did the loop. There are as many iterations as there are characters in the string; for an empty string the body never runs.\n\n### How for differs from while\n- `while` repeats **while the condition is true**. The number of repetitions is unknown in advance, and you yourself are responsible for making the condition become false someday.\n- `for` goes **through a ready-made sequence**: over each character of a string or each number of a range. The number of repetitions is known in advance — it's the length of the sequence. The counter changes by itself, so it's practically impossible to write an \"accidentally infinite\" `for`.\n\n### The loop variable\nThe loop variable is a perfectly ordinary variable. Its value can be printed and used in calculations and conditions. After the loop ends, it holds the **last** value:\n\n```python\nfor ch in \"abc\":\n    print(ch, end=\" \")\nprint()\nprint(\"Последний символ:\", ch)\n# a b c\n# Последний символ: c\n```\n\nAn important feature: if you assign another value to the loop variable inside the body, it **won't affect** the number of repetitions. On the next iteration `for` will still put the next element of the sequence into the variable:\n\n```python\nfor i in range(3):\n    print(i, end=\" \")\n    i = 100          # useless: on the next iteration i is taken from range again\nprint()\n# 0 1 2\n```\n\nIn a `while` loop such a trick would change the course of the loop, but in `for` it doesn't. So don't try to \"control\" a `for` loop by changing its variable.\n\n### Accumulating a result in for\nThe techniques you mastered in the `while` loop — the counter and the accumulator — work exactly the same in `for`: the variable is created **before** the loop, changed in the body and printed **after** the loop.\n\n```python\ntext = \"Мама мыла раму\"\ncount = 0\nfor ch in text:\n    if ch == \"м\" or ch == \"М\":\n        count += 1\nprint(count)       # 4\n```\n\nYou can also build a new string with an accumulator — only you start not with 0 but with the empty string `\"\"`:\n\n```python\nword = \"привет\"\nresult = \"\"\nfor ch in word:\n    result += ch.upper() + \"-\"\nprint(result)      # П-Р-И-В-Е-Т-\n```\n\n> If the loop body isn't related to the sequence itself and you just need to \"repeat so many times\", the `range()` function comes to the rescue.\n\n## The range() function\n`range()` is a built-in function that creates a **sequence of integers**. Its main use is together with `for`:\n\n```python\nfor i in range(5):\n    print(i)\n# 0\n# 1\n# 2\n# 3\n# 4\n```\n\n`range(5)` gives five numbers: 0, 1, 2, 3, 4. Note right away two rules you need to remember forever:\n- by default counting starts **from zero** (like string indices);\n- the right boundary is **not included** in the range (like the end of a slice). `range(5)` ends at 4.\n\nOn the other hand, there are exactly `n` numbers in `range(n)` — so `for i in range(n):` means \"repeat n times\".\n\n### Repeating an action n times\n```python\nfor i in range(3):\n    print(\"Привет!\")\n# Привет!\n# Привет!\n# Привет!\n```\n\nHere the variable `i` isn't used in the body at all — all that matters to us is the number of repetitions. For such cases programmers have agreed to name the variable with a single underscore `_`. It's an ordinary variable name, but it tells the reader: \"the value isn't needed\".\n\n```python\nfor _ in range(3):\n    print(\"-\" * 10)\n# ----------\n# ----------\n# ----------\n```\n\nThe number of repetitions can come from input:\n\n```python\nn = int(input())          # entered 4\nfor _ in range(n):\n    print(\"*\", end=\"\")\nprint()\n# ****\n```\n\nOf course, for such a simple picture `print(\"*\" * n)` would be enough. But a loop lets you do something different on each iteration — for example, print the step number.\n\n### The iteration number\nIf you need the loop variable, it's convenient for it to start at 1 rather than 0. You can add 1 when printing, but it's simpler to set the start of the range (more on that in the next section):\n\n```python\nn = 3\nfor i in range(n):\n    print(f\"Шаг {i + 1} из {n}\")\n# Шаг 1 из 3\n# Шаг 2 из 3\n# Шаг 3 из 3\n```\n\n### range() is not a list of numbers\nIf you print a `range` directly, you'll see not the numbers but the range itself:\n\n```python\nprint(range(5))       # range(0, 5)\nprint(type(range(5))) # <class 'range'>\n```\n\nA `range` doesn't store all the numbers in memory. It only remembers the start, the end and the step, and calculates the next number at the moment `for` asks for it. That's why `range(1_000_000_000)` is created instantly and takes almost no memory. To see the numbers of a range, iterate over it with a loop:\n\n```python\nfor x in range(5):\n    print(x, end=\" \")\nprint()\n# 0 1 2 3 4\n```\n\nThe `len()` function, which you know from strings, also works with ranges — it tells you how many numbers are in it. And the `in` operator checks whether a number belongs to the range:\n\n```python\nprint(len(range(10)))     # 10\nprint(len(range(0)))      # 0\nprint(7 in range(10))     # True\nprint(10 in range(10))    # False — the right boundary is not included\n```\n\n### Sum and product with range()\nCompare with the versions from the lesson on `while` — the logic is the same, but there's less code:\n\n```python\nn = int(input())     # entered 5\ntotal = 0\nfor i in range(1, n + 1):\n    total += i\nprint(total)         # 15\n\nresult = 1\nfor i in range(1, n + 1):\n    result *= i\nprint(result)        # 120 — the factorial of 5\n```\n\n### Reading n numbers\nIf the first line of input contains the count of numbers, followed by the numbers themselves one per line, `for` with `range` reads them most conveniently:\n\n```python\nn = int(input())         # how many numbers follow\ntotal = 0\nfor _ in range(n):\n    x = int(input())     # the next number\n    total += x\nprint(total)\n# input: 3, 10, 20, 5  ->  output: 35\n```\n\nNote: there's no need to store all the numbers, each one is added to the sum right away. The largest value is found the same way:\n\n```python\nn = int(input())\nbiggest = int(input())       # the first number is the largest so far\nfor _ in range(n - 1):       # n - 1 numbers left to read\n    x = int(input())\n    if x > biggest:\n        biggest = x\nprint(biggest)\n# input: 4, 7, 2, 15, 9  ->  output: 15\n```\n\n## range() parameters\n`range()` can take one, two or three arguments. All of them must be **integers**.\n\n### range(stop) — one argument\nNumbers from 0 to `stop - 1`:\n\n```python\nfor i in range(4):\n    print(i, end=\" \")    # 0 1 2 3\nprint()\n```\n\n### range(start, stop) — two arguments\nNumbers from `start` to `stop - 1`. The start is included, the end is not:\n\n```python\nfor i in range(2, 6):\n    print(i, end=\" \")    # 2 3 4 5\nprint()\n\nfor i in range(-3, 2):\n    print(i, end=\" \")    # -3 -2 -1 0 1\nprint()\n```\n\nThe most common template is numbers **from 1 to n inclusive**. Since the right boundary isn't included, you write `n + 1`:\n\n```python\nn = 5\nfor i in range(1, n + 1):\n    print(i, end=\" \")    # 1 2 3 4 5\nprint()\n```\n\nThe count of numbers in `range(start, stop)` equals `stop - start` (if that number is positive). In `range(2, 6)` there are 6 - 2 = 4 of them. It's the same rule as with slices: `s[2:6]` also has 4 characters.\n\n### range(start, stop, step) — three arguments\nThe third argument is the **step**: how much the number increases on each iteration. By default the step is 1.\n\n```python\nfor i in range(0, 11, 2):\n    print(i, end=\" \")    # 0 2 4 6 8 10\nprint()\n\nfor i in range(1, 10, 3):\n    print(i, end=\" \")    # 1 4 7\nprint()\n\nfor i in range(5, 100, 25):\n    print(i, end=\" \")    # 5 30 55 80\nprint()\n```\n\nThe numbers go from `start`, adding `step`, until they reach `stop` or step past it. `stop` itself is never included in the range: `range(0, 10, 2)` doesn't contain 10, but `range(0, 11, 2)` does.\n\n### A negative step: counting backwards\nIf the step is negative, the numbers **decrease**. Then `start` must be greater than `stop`, and `stop` is still not included:\n\n```python\nfor i in range(5, 0, -1):\n    print(i, end=\" \")    # 5 4 3 2 1\nprint(\"Пуск!\")\n\nfor i in range(10, -1, -2):\n    print(i, end=\" \")    # 10 8 6 4 2 0\nprint()\n```\n\nTo make a countdown reach 0 inclusive, you write `-1` as the right boundary — one step \"beyond\" zero in the direction of movement.\n\n### An empty range\nIf the rules produce no numbers, the range is empty and the loop body never runs. There is no error:\n\n```python\nfor i in range(5, 2):        # going up from 5 to 2 — nothing to take\n    print(\"не напечатается\")\n\nfor i in range(0):           # zero repetitions\n    print(\"и это тоже\")\n\nfor i in range(1, 5, -1):    # stepping down, but 1 is less than 5\n    print(\"и это\")\n\nprint(len(range(5, 2)))      # 0\n```\n\nThe most common trap is a countdown without a negative step: `range(5, 0)` is empty, you need `range(5, 0, -1)`.\n\n### Errors in arguments\n- The step can't be zero: `range(1, 10, 0)` raises `ValueError: range() arg 3 must not be zero` (with a step of 0 the numbers would never reach the end).\n- The arguments must be integers: `range(2.5)` raises `TypeError: 'float' object cannot be interpreted as an integer`. If a boundary turned out fractional (for example, after division with `/`), convert it to an integer with the `int()` function or use integer division `//`.\n\n```python\nn = 7\nfor i in range(n // 2):      # 7 // 2 = 3 — an integer, all good\n    print(i, end=\" \")        # 0 1 2\nprint()\n```\n\n### Arguments can be any integer expressions\nThe boundaries and the step can be calculated: taken from variables, from input, from expressions.\n\n```python\na = int(input())    # entered 3\nb = int(input())    # entered 7\nfor x in range(a, b + 1):\n    print(x * x, end=\" \")\nprint()\n# 9 16 25 36 49\n```\n\n### range() and string indices\nThe indices of a string of length `n` are the numbers from 0 to `n - 1`, that is, exactly `range(len(s))`. Such a loop is needed when not only the character but also its position matters, or when you need the neighboring character:\n\n```python\ns = \"кот\"\nfor i in range(len(s)):\n    print(i, s[i])\n# 0 к\n# 1 о\n# 2 т\n\nword = \"аллея\"\nfor i in range(len(word) - 1):\n    if word[i] == word[i + 1]:\n        print(\"Двойная буква:\", word[i])\n# Двойная буква: л\n```\n\nIn the second example the boundary is `len(word) - 1` so that `word[i + 1]` doesn't go beyond the end of the string. With a step you can take, for example, every second character or go through the string from the end:\n\n```python\ns = \"Python\"\nfor i in range(len(s) - 1, -1, -1):\n    print(s[i], end=\"\")\nprint()\n# nohtyP\n```\n\nIf you don't need the character's position, write it more simply: `for ch in s:`. Use iteration over indices only when you really need it.\n\n### Even, odd, multiples\nThe step of `range` saves you from extra `if` checks. Compare two ways to print the even numbers from 2 to 10:\n\n```python\nfor i in range(1, 11):\n    if i % 2 == 0:\n        print(i, end=\" \")\nprint()\n# 2 4 6 8 10\n\nfor i in range(2, 11, 2):\n    print(i, end=\" \")\nprint()\n# 2 4 6 8 10\n```\n\nThe second way is shorter and makes half as many iterations. But if the start of the range comes from input and may be odd, the first way with the `%` check is simpler and more reliable.\n\n## How to choose between for and while\n- You know how many times to repeat (n times, from a to b, for each character of a string) — `for`.\n- You repeat \"until something happens\" (until the number becomes zero, until «стоп» is entered, until the sum exceeds a limit) — `while`.\n\nAny `for` with `range` can be rewritten with `while`:\n\n```python\nfor i in range(0, 10, 3):\n    print(i, end=\" \")\nprint()\n# 0 3 6 9\n\ni = 0\nwhile i < 10:\n    print(i, end=\" \")\n    i += 3\nprint()\n# 0 3 6 9\n```\n\nBoth programs give the same result, but the `for` version is shorter and more reliable.\n\n## Common mistakes\n- **Expecting the right boundary to be included.** `range(1, 5)` is 1, 2, 3, 4. For the numbers from 1 to n write `range(1, n + 1)`.\n- **Forgetting that range(n) starts at 0.** `for i in range(3)` gives 0, 1, 2, not 1, 2, 3.\n- **A countdown without a negative step.** `range(10, 0)` is empty — you need `range(10, 0, -1)`.\n- **A fractional boundary.** `range(n / 2)` is an error, because `/` always gives a `float`. Write `range(n // 2)`.\n- **The accumulator is created inside the loop** — it is reset on every iteration. Create it before the `for`.\n- **No colon** after the header or **no indentation** for the body — `SyntaxError` or `IndentationError`.\n- **Trying to change the course of the loop by assigning a new value to the loop variable** — this doesn't work in `for`.\n- **An index beyond the end of the string.** When accessing `s[i + 1]`, iterate over `range(len(s) - 1)`, not `range(len(s))`.\n\n## Practical tips\n- \"Repeat n times\" — `for _ in range(n):`.\n- \"From 1 to n inclusive\" — `for i in range(1, n + 1):`.\n- \"From n down to 1\" — `for i in range(n, 0, -1):`.\n- \"Every k-th\" — the third argument of `range`.\n- Not sure which numbers a range gives? Print them: `for i in range(...): print(i, end=\" \")`.\n- Test your program on edge cases: n = 0 (the body never runs), n = 1, negative boundaries.",
  "tasks": [
   {
    "q": "Print the string s n times, each time on a new line. Use a for loop with range().\n\nInput:\nTwo lines: the first contains the string s (from 1 to 50 characters), the second an integer n (from 1 to 20).\n\nOutput:\nn identical lines, each equal to s.",
    "method": "range(n) gives exactly n numbers, so the body runs n times. The loop variable isn't needed, so by convention it's named _."
   },
   {
    "q": "Print all even numbers from 2 to n inclusive on one line separated by spaces. Use range() with a step.\n\nInput:\nOne line — an integer n (from 2 to 1000).\n\nOutput:\nOne line — the even numbers 2, 4, ..., not greater than n, separated by spaces.",
    "method": "range(2, n + 1, 2) starts at 2 and steps by 2. The right boundary n + 1 is needed so that n itself gets into the range if it's even. If n is odd, the last number will be n - 1."
   },
   {
    "q": "Find the sum of the squares of all integers from 1 to n: 1*1 + 2*2 + ... + n*n.\n\nInput:\nOne line — an integer n (from 1 to 1000).\n\nOutput:\nOne integer — the sum of the squares.",
    "method": "The numbers from 1 to n inclusive are range(1, n + 1). Create the accumulator total before the loop, add the square of the current number in the body, and print it after the loop."
   },
   {
    "q": "Print the multiplication table for the number k: lines from «k x 1 = ...» to «k x 10 = ...».\n\nInput:\nOne line — an integer k (from 1 to 100).\n\nOutput:\n10 lines of the form «k x i = product», where i goes from 1 to 10, for example «7 x 3 = 21».",
    "method": "range(1, 11) gives the numbers from 1 to 10. You can write expressions inside the curly braces of an f-string, so the product k * i is calculated right inside the string."
   },
   {
    "q": "Read three numbers start, stop and step and print all the numbers produced by range(start, stop, step).\n\nInput:\nThree lines, each containing an integer from -1000 to 1000: start, stop, step. step is not 0. It is guaranteed that the range contains at least one number.\n\nOutput:\nOne line — the numbers from range(start, stop, step) separated by spaces.",
    "method": "The arguments of range can be variables. With a positive step the numbers increase and stop is not included; with a negative step they decrease, and stop is not included either. An empty print() at the end finishes the line."
   },
   {
    "q": "Draw a \"staircase\" of asterisks: one asterisk on the first line, two on the second, and so on up to n.\n\nInput:\nOne line — an integer n (from 1 to 30).\n\nOutput:\nn lines. Line number i (from 1 to n) consists of i «*» characters without spaces.",
    "method": "The loop variable i goes from 1 to n, and on each iteration a line of i asterisks is printed — you know string repetition with the * operator from the block on strings."
   },
   {
    "q": "Count how many integers in the interval from a to b (including both boundaries) are divisible by k without a remainder.\n\nInput:\nThree lines: the integers a, b and k. Constraints: -10000 <= a <= b <= 10000, 1 <= k <= 1000.\n\nOutput:\nOne integer — the count of numbers from a to b that are multiples of k.",
    "method": "Iterate over all the numbers of the interval: range(a, b + 1), so that b is included too. For each one check the remainder x % k and increase the counter. The remainder works for negative numbers too: -10 % 5 equals 0."
   },
   {
    "q": "Calculate a student's average grade.\n\nInput:\nThe first line is an integer n (from 1 to 50), the number of grades. Then n lines follow, each containing one grade (an integer from 1 to 5).\n\nOutput:\nOne number — the arithmetic mean of the grades, with exactly two decimal places (for example, 4.33).",
    "method": "The loop for _ in range(n) reads exactly n grades and adds them up. The average is the sum divided by the count. The :.2f format in an f-string keeps exactly two decimal places."
   },
   {
    "q": "Print the first n Fibonacci numbers. The first two numbers are 1 and 1, and each next one is the sum of the two previous ones: 1 1 2 3 5 8 ...\n\nInput:\nOne line — an integer n (from 1 to 50).\n\nOutput:\nOne line — the first n Fibonacci numbers separated by spaces.",
    "method": "Keep the last two numbers in a and b. On each iteration print a and move forward with the multiple assignment a, b = b, a + b: the new a is the old b, the new b is the sum of the old ones. Multiple assignment evaluates the whole right side before assigning, so no temporary variable is needed."
   },
   {
    "q": "Check whether a number is prime. A prime number is greater than 1 and is divisible without a remainder only by 1 and itself. Use a for loop to count the divisors of the number from 2 to n - 1.\n\nInput:\nOne line — an integer n (from 1 to 10000).\n\nOutput:\nOne word: «Да» (yes) if n is prime, otherwise «Нет» (no).",
    "method": "Iterate over the possible divisors range(2, n) and count those that divide n without a remainder. If there are none and n > 1, the number is prime. For n = 1 and n = 2 the range is empty, so check n > 1 separately: one is not considered a prime number."
   }
  ],
  "quiz": [
   {
    "q": "Which numbers does range(4) give?",
    "o": [
     "0 1 2 3",
     "4",
     "1 2 3 4",
     "0 1 2 3 4"
    ],
    "e": "With one argument, range starts at 0 and doesn't include the right boundary: 0, 1, 2, 3."
   },
   {
    "q": "Which numbers does range(2, 8, 2) give?",
    "o": [
     "4 6 8",
     "2 4 6 8",
     "2 4 6",
     "2 3 4 5 6 7"
    ],
    "e": "We start at 2 and add 2 each time; the right boundary 8 is not included: 2, 4, 6."
   },
   {
    "q": "How do you iterate over the numbers from 1 to n inclusive?",
    "o": [
     "range(1, n)",
     "range(1, n + 1)",
     "range(0, n + 1)",
     "range(n)"
    ],
    "e": "The right boundary isn't included in the range, so you write n + 1."
   },
   {
    "q": "How many times will the body of the loop for i in range(5, 0) run?",
    "o": [
     "4",
     "Forever",
     "5",
     "0"
    ],
    "e": "The default step is +1, and 5 is greater than 0 — the range is empty, so the body never runs. A countdown needs a step of -1."
   },
   {
    "q": "What does this code print?\n\nfor i in range(3, 0, -1):\n    print(i, end=\" \")",
    "o": [
     "0 1 2 3",
     "1 2 3",
     "3 2 1",
     "3 2 1 0"
    ],
    "e": "A negative step decreases the numbers; the right boundary 0 is not included: 3 2 1."
   },
   {
    "q": "What happens when for i in range(2.5): is executed?",
    "o": [
     "A TypeError",
     "A ZeroDivisionError",
     "The loop makes 2 iterations",
     "The loop makes 3 iterations"
    ],
    "e": "The arguments of range must be integers. For a fractional number Python raises a TypeError."
   },
   {
    "q": "What does this code print?\n\ntotal = 0\nfor i in range(1, 5):\n    total += i\nprint(total)",
    "o": [
     "4",
     "5",
     "15",
     "10"
    ],
    "e": "range(1, 5) gives 1, 2, 3, 4. Their sum is 10."
   },
   {
    "q": "What does this code print?\n\nfor i in range(3):\n    i = 10\n    print(i, end=\" \")",
    "o": [
     "10",
     "10 10 10",
     "0 1 2",
     "An infinite loop"
    ],
    "e": "An assignment inside the body doesn't affect the number of iterations: the loop still makes 3 steps, and each time i becomes 10 before printing."
   },
   {
    "q": "Why is a loop variable named _ (an underscore)?",
    "o": [
     "To show that the variable's value isn't used",
     "To make the loop run once",
     "It makes the loop faster",
     "It's the required name for range"
    ],
    "e": "_ is an ordinary name, but by convention it tells the reader that the variable's value isn't needed — only the number of repetitions matters."
   },
   {
    "q": "What does print(len(range(0, 10, 3))) print?",
    "o": [
     "9",
     "3",
     "4",
     "10"
    ],
    "e": "The range gives the numbers 0, 3, 6, 9 — there are four of them."
   }
  ]
 }
});
