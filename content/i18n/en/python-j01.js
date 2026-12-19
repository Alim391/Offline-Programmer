addTranslations("en", {
 "pyj-1-1": {
  "body": "\n## Where we start\nThis is the very first lesson of the whole course. We assume nothing in advance: if you have never written a program and are not even quite sure what that means, that's perfectly fine. The course is designed exactly this way: from absolute zero, in small steps.\n\nIn this lesson you will learn:\n- what **programming** is and what a programmer does;\n- what a **programming language** is and why we need one;\n- what **Python** is, where it came from, and why it is recommended for beginners;\n- how to write your **very first command** and see the result on the screen.\n\nRead calmly, in order. Under each code example you will see exactly what the program prints on the screen. At the end of the lesson there are 10 small tasks and a quiz of 10 questions.\n\n> The example programs in this course print Russian text, because the automatic checker compares your output with the original Russian expected output. Just copy such text exactly as shown — you don't need to know Russian to learn Python here.\n\n## What is programming\n**Programming** is writing precise instructions for a computer. A person who writes such instructions is called a **programmer**, and a finished set of instructions is called a **program**.\n\nA computer is a very fast but completely \"unimaginative\" machine. It can perform a billion operations per second, but it never invents anything on its own and never guesses. It does exactly what it is told — no more and no less. The programmer is the one who \"tells\" the computer what to do.\n\n### A program is like a recipe\nThe handiest analogy is a cooking recipe. Here is a recipe for tea:\n- boil water;\n- put a tea bag into a cup;\n- pour the boiling water into the cup;\n- wait three minutes;\n- take out the tea bag.\n\nNotice three important things:\n- the recipe consists of **separate steps**;\n- the steps are performed **in order**, from top to bottom;\n- each step must be **clear** and **unambiguous**.\n\nIf you swap the steps (\"pour the boiling water\" before \"boil water\"), you get nonsense. If you write a step vaguely (\"make the tea tasty\"), the cook won't know what to do. Programs work exactly the same way. A program is a recipe, and the computer is a cook who follows it literally, word for word.\n\n### Algorithm\nA precise sequence of steps for solving a problem is called an **algorithm**. The tea recipe is an algorithm. Directions for \"how to walk from home to school\" are an algorithm too. A program is an algorithm written so that a computer can understand it.\n\nA good algorithm is:\n- **finite** — it ends at some point;\n- **precise** — every step is clear without guessing;\n- **sequential** — it is clear which step comes after which.\n\n### The computer takes everything literally\nImagine a robot that has been told: \"Take the bread.\" The robot will take the bread... and stand there holding it, because nobody told it what to do next. A person would figure it out, but a robot won't.\n\nThis is the main rule of programming: **the computer never fills in the gaps**. If an instruction contains a mistake or something is missing, the program will do something other than what you wanted, or it will stop and report an error. That is why programmers learn to pay attention to details: every letter, every bracket, every quote matters.\n\n> Errors are a normal part of the job. All programmers make them, even the most experienced ones. What matters is not being afraid of errors, but knowing how to find and fix them.\n\n### Programs all around us\nPrograms are almost everywhere; we just don't notice them:\n- **phone** — every app (camera, calculator, messenger) is a program;\n- **computer** — the browser, the text editor, games;\n- **ATM** — a program checks your card and PIN and dispenses cash;\n- **washing machine** — a washing program turns on the water, the drum and the spin cycle in the right order;\n- **traffic light** — a program switches the colors at the right intervals;\n- **websites** — online stores, video services, online maps.\n\nSomeone wrote every one of these programs. Programming is the profession of the people who create them. And it is a skill that can be learned, like driving or a foreign language.\n\n### What a programmer does\nA programmer's job is not just \"writing code\". It usually looks like this:\n- **understand the task** — what exactly the program should do;\n- **come up with an algorithm** — which steps are needed and in what order;\n- **write down** the algorithm in a programming language;\n- **test** — run the program and see whether it works correctly;\n- **fix the bugs** if something went wrong.\n\nThis is exactly what you will be doing in every task of this course.\n\n## What is a programming language\nWe said that a programmer writes instructions for a computer. But in what language? A computer does not understand Russian or English.\n\n### Machine code: zeros and ones\nInside a computer, everything is stored and processed as numbers — more precisely, as **zeros and ones**. The processor itself (the main chip of the computer) understands only very simple commands written as such numbers. This is called **machine code**. It looks something like this:\n```text\n10110000 01100001\n00000101 00000011\n```\nIt is very hard for a person to write and read this: it's easy to make a mistake, nothing is clear, and even a program for a simple task stretches over thousands of lines.\n\n### A programming language is a bridge between a human and a computer\nThat's why people invented **programming languages** — special languages that are convenient for humans to write and that can be translated precisely into machine code. It's like a bridge: the human on one side, the computer on the other.\n\nAn analogy: you speak only Russian, and the person you're talking to speaks only Japanese. To understand each other, you need a **translator**. In programming, that role is played by a special program that translates your text into commands for the computer. For Python, this translator is called the **interpreter** — we'll talk about it in detail in the next lesson.\n\n### How a programming language differs from a natural language\nHuman language allows a lot of freedom: you can say the same thing in different words or make a typo, and people will still understand you. A programming language is much stricter:\n- it has **few words** — you can learn them;\n- it has **strict writing rules**. These rules are called **syntax**;\n- it is **unambiguous** — every command can be understood in only one way;\n- it **doesn't forgive typos** — one missing quote, and the command won't work.\n\nCompare: a person will understand \"hello\", \"helo\" and \"Hello!!!\". But a computer program distinguishes even between uppercase and lowercase letters.\n\n### There are many languages\nThere are hundreds of programming languages. The best known are:\n- **Python** — simple and versatile: websites, data analysis, artificial intelligence, automation;\n- **JavaScript** — the language of web pages: everything that \"comes alive\" in the browser;\n- **Java** and **Kotlin** — large systems and Android apps;\n- **C** and **C++** — very fast programs, games, operating systems;\n- **C#** — Windows programs and games;\n- **Go** — servers and network services;\n- **SQL** — the language for working with databases.\n\nLanguages are like tools in a workshop: a hammer is good for driving nails, and a screwdriver for turning screws. But the main ideas are shared by all languages: print text, calculate, compare, repeat an action. So once you learn one language well, the second one is much easier to pick up. Python is an excellent first language.\n\n## What is Python\n**Python** is one of the most popular programming languages in the world. It is pronounced \"PIE-thon\". This is the language we are going to learn.\n\n### A bit of history\nPython was created by the Dutch programmer **Guido van Rossum**. He started working on the language in the late 1980s, and the first version came out in **1991**. Contrary to what many people think, the name does not come from the snake but from the British comedy show \"Monty Python's Flying Circus\", which the author liked. Still, a snake did end up on the logo.\n\nToday we use **Python 3** — the third major version of the language. That's the one we're learning. The old Python 2 is no longer supported and is not used in new programs.\n\n### Why Python is recommended for beginners\n- **Simple, readable code.** Python programs read almost like English text.\n- **Few extra symbols.** Where other languages need special characters, Python does without them.\n- **Short programs.** One line of Python often replaces several lines in other languages.\n- **A huge community.** Millions of people write Python, so every question already has an answer.\n- **Lots of ready-made tools.** There are ready solutions for working with files, dates, the internet and much more.\n\nHere is a complete one-line Python program. It prints the phrase «Привет, мир!» (\"Hello, world!\") on the screen:\n```python\nprint(\"Привет, мир!\")\n```\nThe program prints:\n```text\nПривет, мир!\n```\nBy tradition, the first program in any language prints exactly this phrase (in English, \"Hello, world!\"). Soon you'll write it yourself.\n\n### Where Python is used\n- **Websites and web services.** The server side of many well-known websites is written in Python.\n- **Data analysis.** Processing tables, reports, charts, statistics.\n- **Artificial intelligence and neural networks.** This is one of Python's main areas — most neural networks are trained with it.\n- **Automation.** Programs that rename thousands of files, send emails or collect information on their own.\n- **Bots** for messengers, **games**, **scientific computing**.\n- **Education.** Python is taught in schools and universities all over the world.\n\n### What you'll be able to do by the end of the course\nThe course is called \"Python from Zero to Junior\". A **Junior** is an entry-level programmer who can already get hired. By the end of the course you'll write Python programs with confidence: work with text and numbers, make decisions in a program, repeat actions, store data in lists and dictionaries, create your own functions, work with files and find bugs. Step by step, lesson by lesson.\n\n## The first command: print()\nEnough theory — it's time to see a program do something. Let's start with a single command. It is called `print` and it **displays text on the screen**.\n\n### How to write the command\nIt looks like this:\n```python\nprint(\"Я учу Python\")\n```\nThe program prints:\n```text\nЯ учу Python\n```\n(«Я учу Python» means \"I'm learning Python\".) Let's take it apart:\n- `print` — the name of the command, written in **lowercase English letters**;\n- right after it — **parentheses** `(` and `)`, they are required;\n- inside the parentheses — **text in double quotes** `\"...\"`.\n\nThe quotes tell Python where the text starts and where it ends. The quotes themselves are **not printed** — only what's between them.\n\n### Several lines — several commands\nEach `print` command prints its text on a **separate line**. If you write three commands one under another, you get three lines. Python executes them **from top to bottom**, in order:\n```python\nprint(\"Раз\")\nprint(\"Два\")\nprint(\"Три\")\n```\nThe program prints:\n```text\nРаз\nДва\nТри\n```\n(«Раз», «Два», «Три» mean \"One\", \"Two\", \"Three\".) Change the order, and the output changes too:\n```python\nprint(\"Три\")\nprint(\"Раз\")\n```\nThe program prints:\n```text\nТри\nРаз\n```\nIt's just like a recipe: the steps are performed in the order in which they are written.\n\n### You can write anything inside the quotes\nRussian and English letters, digits, spaces, punctuation — everything is printed exactly as written:\n```python\nprint(\"Python появился в 1991 году.\")\nprint(\"Шаг 1: вскипятить воду\")\nprint(\"=== Меню ===\")\n```\nThe program prints:\n```text\nPython появился в 1991 году.\nШаг 1: вскипятить воду\n=== Меню ===\n```\nThe computer **does not correct** your text: if there's a typo inside the quotes, it will be printed as is.\n\n### Precision matters\nRemember: the computer takes everything literally. This applies to output too. The strings `Привет, мир!` and `привет мир` are **different** for the computer: they differ in the capital letter, the comma and the exclamation mark. When a task says that you must print a certain text, print it **character for character**.\n\n### Common mistakes in the first command\nNone of these variants **will work**:\n- `Print(\"Привет\")` — capital P. The command name is written only in lowercase: `print`.\n- `print(\"Привет)` — the closing quote is missing.\n- `print(\"Привет\"` — the closing parenthesis is missing.\n- `print(Привет)` — no quotes, so Python doesn't understand that this is text.\n- `принт(\"Привет\")` — the command name must be written in English letters.\n- `print («Привет»)` — guillemets (angle quotes) don't work; you need straight quotes `\"`, as on an English keyboard layout.\n\nIf a command is written with a mistake, Python won't execute it and will show an error message. We'll look at such messages in detail in the lesson \"First program, code rules and errors\"; for now, just compare what you wrote with the example: `print`, parentheses, quotes, text.\n\n> Each command is written at the very beginning of the line, with no spaces on the left. Python treats an extra space at the beginning of a line as an error.\n\n## How to run code in this app\nYou don't need to install anything: Python is already built into this app and works even without the internet.\n\nHow to solve a task:\n- below the lesson theory there is a list of tasks; each task has a **\"Solve\"** button — it opens the code editor;\n- write your program in the editor (sometimes there is already starter code — you can change it);\n- click **\"Check solution\"**. The app will run your program on three examples;\n- for each example you'll see the **\"Expected output\"** (what should come out) and **\"Your output\"** (what your program printed);\n- if everything matches, the task is solved. If not, compare the two outputs letter by letter and fix the code;\n- the **\"Reset code\"** button brings back the starter code if you get confused.\n\n> The first Python run may take a few seconds — the app is loading the interpreter. After that everything runs fast.\n\n### How the tasks in this lesson work\nThe programs in this lesson receive nothing from the user, so the statements say **\"No input.\"** Your task is to print exactly the text described in the **\"Output:\"** part. All three test examples for such tasks are identical — after all, the program does the same thing every time.\n\nAn example. Task: \"Print the word Python on the first line and the word Привет on the second.\" Solution:\n```python\nprint(\"Python\")\nprint(\"Привет\")\n```\nThe program prints:\n```text\nPython\nПривет\n```\nSome tasks are marked as having no automatic check: in them you need to think and answer in your own words or perform an action. Compare your answer with the solution walkthrough.\n\n## Lesson summary\n- **Programming** is writing precise instructions for a computer. A set of such instructions is a **program**.\n- An **algorithm** is a precise sequence of steps. A program is like a recipe: the steps are performed in order.\n- The computer never fills in the gaps and executes commands literally, so every letter matters.\n- The computer understands only **machine code** made of zeros and ones. A **programming language** is a human-friendly way to write commands, and a special program translates them for the computer.\n- A programming language has strict writing rules — **syntax**.\n- **Python** was created by Guido van Rossum; the first version came out in 1991. Today we use Python 3.\n- Python is simple, popular and versatile: websites, data, neural networks, automation, bots.\n- The command `print(\"text\")` displays text on the screen. Each `print` command starts a new line; commands are executed from top to bottom.\n",
  "tasks": [
   {
    "q": "Write your first program: print the phrase Привет, мир! (\"Hello, world!\") on the screen.\n\nInput:\nNo input.\n\nOutput:\nOne line: Привет, мир! — with a capital П, a comma after the word «Привет», one space and an exclamation mark at the end.",
    "method": "We use the print command and write the text inside double quotes: print(\"Привет, мир!\"). The quotes are not printed. The check compares the output exactly, so the capital letter, the comma, the space and the exclamation mark all matter."
   },
   {
    "q": "Print the phrase Я учу Python (\"I'm learning Python\").\n\nInput:\nNo input.\n\nOutput:\nOne line: Я учу Python — the word «Python» in Latin letters with a capital P, no period at the end.",
    "method": "One print command with the text in quotes. The word print is written in lowercase English letters, immediately followed by parentheses, and inside them the text in straight double quotes."
   },
   {
    "q": "Print two lines: on the first, the name of the language Python; on the second, the phrase Язык программирования (\"Programming language\").\n\nInput:\nNo input.\n\nOutput:\nTwo lines:\nPython\nЯзык программирования",
    "method": "Each print command prints its text on a separate line, so you need two commands, one under the other. Python executes them from top to bottom, so the line «Python» comes first."
   },
   {
    "q": "Print the names of three programming languages from the theory, each on a separate line, in this order: Python, JavaScript, SQL.\n\nInput:\nNo input.\n\nOutput:\nThree lines:\nPython\nJavaScript\nSQL",
    "method": "Three lines — three print commands. The order of the output matches the order of the commands in the program. Watch the capital letters: JavaScript is written with a capital J and S, SQL entirely in capitals."
   },
   {
    "q": "Print two facts about Python from the lesson theory.\n\nInput:\nNo input.\n\nOutput:\nTwo lines:\nPython создал Гвидо ван Россум\nПервая версия вышла в 1991 году\n(\"Python was created by Guido van Rossum\", \"The first version came out in 1991\")",
    "method": "You can write any characters inside the quotes, including digits: the number 1991 here is just part of the text. Each phrase is a separate print command."
   },
   {
    "q": "Write the tea-making algorithm from the theory as a program: each step is printed on a separate line, in order.\n\nInput:\nNo input.\n\nOutput:\nFive lines:\nВскипятить воду\nПоложить пакетик чая в чашку\nНалить кипяток в чашку\nПодождать три минуты\nДостать пакетик\n(Boil water / Put a tea bag into the cup / Pour boiling water into the cup / Wait three minutes / Take out the tea bag)",
    "method": "An algorithm is a sequence of steps in order, and a program also executes commands in order, from top to bottom. Five steps — five print commands. If you swap the commands, the order of the lines on the screen changes too, and the check fails."
   },
   {
    "q": "In the starter code, the program prints a phrase with mistakes in the text: a lowercase letter at the beginning and a missing comma. The program runs, but prints the wrong thing. Fix the text inside the quotes.\n\nInput:\nNo input.\n\nOutput:\nOne line: Привет, мир!",
    "method": "The computer doesn't correct your text for you: whatever is written in the quotes is what gets printed. You need to change «п» to «П» and add a comma after the word «Привет». The rest of the command is already correct."
   },
   {
    "q": "The starter code has three writing mistakes: the command is written with a capital letter, the second command has an unclosed quote, and the third has an unclosed parenthesis. Fix them.\n\nInput:\nNo input.\n\nOutput:\nThree lines:\nПрограмма\nэто\nрецепт\n(\"A program / is / a recipe\")",
    "method": "Compare each line with the example: print in lowercase, opening and closing parentheses, text in two straight quotes. Python doesn't know Print with a capital letter, and an unclosed quote or parenthesis breaks the writing rules (syntax)."
   },
   {
    "q": "Make a four-line business card for a beginner programmer.\n\nInput:\nNo input.\n\nOutput:\nFour lines:\n=== Визитка ===\nЯзык: Python\nУровень: новичок\nЦель: стать программистом\n(\"Business card\", \"Language: Python\", \"Level: beginner\", \"Goal: become a programmer\")\nThe first line has three = signs on each side and one space between them and the word.",
    "method": "You can write = signs, colons and spaces inside the quotes — everything is printed as is. Four lines — four print commands. Watch the spaces carefully: exactly one space after each colon."
   },
   {
    "q": "Come up with your own real-life algorithm and find the programs around you.\n\nWhat to do:\n1) Write in your own words the algorithm \"How to brush your teeth\" — at least 5 precise steps, in order, so that a robot that takes everything literally could follow it.\n2) Name five devices or apps around you that have a program running inside them.\n\nResult:\nA list of algorithm steps and a list of five programs. Compare with the example in the walkthrough: are there any vague steps like \"brush properly\" in yours?",
    "method": "A good algorithm is finite, precise and sequential. A robot won't think of turning on the tap or squeezing out the toothpaste unless it's written down. If your algorithm has a step that can be understood in different ways, rewrite it more precisely — that's how a programmer thinks."
   }
  ],
  "quiz": [
   {
    "q": "What is programming?",
    "o": [
     "Repairing computers",
     "Writing precise instructions for a computer",
     "Typing text on a keyboard",
     "Installing games on a phone"
    ],
    "e": "Programming is writing precise instructions that a computer executes. A finished set of such instructions is a program."
   },
   {
    "q": "What is an algorithm?",
    "o": [
     "A precise sequence of steps for solving a problem",
     "The name of a processor",
     "Any computer game",
     "A bug in a program"
    ],
    "e": "An algorithm is a precise sequence of steps. A tea recipe is an algorithm too."
   },
   {
    "q": "How does a computer execute the commands of a program?",
    "o": [
     "It guesses what the programmer wanted",
     "It skips unnecessary commands",
     "Literally, exactly as they are written",
     "It executes only the first command"
    ],
    "e": "The computer never fills in the gaps: it does exactly what is written, no more and no less."
   },
   {
    "q": "What language does a computer's processor understand \"inside\"?",
    "o": [
     "Russian",
     "English",
     "Python",
     "Machine code made of zeros and ones"
    ],
    "e": "The processor understands only machine code. Programming languages were invented so that people don't have to write zeros and ones."
   },
   {
    "q": "What are the strict rules for writing commands in a programming language called?",
    "o": [
     "Syntax",
     "Algorithm",
     "Processor",
     "Internet"
    ],
    "e": "Syntax is the set of writing rules. For example, print requires parentheses and quotes around the text."
   },
   {
    "q": "Who created the Python language?",
    "o": [
     "Bill Gates",
     "Guido van Rossum",
     "Steve Jobs",
     "Linus Torvalds"
    ],
    "e": "Python was created by the Dutch programmer Guido van Rossum; the first version came out in 1991."
   },
   {
    "q": "What is the Python language named after?",
    "o": [
     "The python snake",
     "A city",
     "The comedy show \"Monty Python's Flying Circus\"",
     "A computer"
    ],
    "e": "The author named the language after his favorite comedy show, although a snake did end up on the logo."
   },
   {
    "q": "Where is Python NOT used?",
    "o": [
     "In neural networks",
     "In data analysis",
     "In automation",
     "Python is used in all of these areas"
    ],
    "e": "Python is a versatile language: websites, data, neural networks, automation, bots and much more."
   },
   {
    "q": "Which line correctly prints the word Привет?",
    "o": [
     "Print(\"Привет\")",
     "print(\"Привет\")",
     "print(Привет)",
     "print \"Привет\""
    ],
    "e": "The print command is written in lowercase, followed by parentheses, and the text inside is in double quotes."
   },
   {
    "q": "What does a program of two lines, print(\"Б\") and then print(\"А\"), print?",
    "o": [
     "А, then Б on the next line",
     "Б and А on the same line",
     "Б, then А on the next line",
     "An error"
    ],
    "e": "Commands are executed from top to bottom, and each print prints a separate line: first Б, then А."
   }
  ]
 },
 "pyj-1-2": {
  "body": "\n## What this lesson is about\nIn the previous lesson you learned what programming, a programming language and Python are, and you wrote your first command, `print(\"...\")`. Now let's look \"under the hood\": what happens when a program runs? Where is it stored? Who translates Python text into actions of the computer?\n\nIn this lesson:\n- **how a program works** — input, processing, output, and the order in which commands run;\n- **what source code is** — the text of a program written by a person;\n- **what an interpreter is** — the translator program that executes your code.\n\nAs for tools, we still need just one command — `print(\"text\")`, which displays text on the screen. That's enough to see everything with your own eyes.\n\n## How a program works\nEvery program, from a calculator to a huge game, follows the same pattern. Once you understand it, you'll see it everywhere.\n\n### Input, processing, output\nAlmost every program does three things:\n- **input** — it receives data: a number from the keyboard, a button press, a file, a photo;\n- **processing** — it does something with that data: calculates, compares, sorts, searches;\n- **output** — it shows the result: text on the screen, a picture, a sound, a saved file.\n\nLet's look at familiar things:\n- **calculator**: input — numbers and an operation sign; processing — the calculation; output — the answer on the screen;\n- **ATM**: input — the card, the PIN, the amount; processing — checking the PIN and the balance; output — cash and a receipt;\n- **web search**: input — the query; processing — finding matching pages; output — a list of links;\n- **phone camera**: input — the light that enters the lens; processing — enhancing the shot; output — a photo in the gallery.\n\nA real-life analogy is a meat grinder: you put meat in (input), turn the handle (processing), and ground meat comes out (output). Or a coffee machine: beans and water are the input, grinding and brewing are the processing, and a cup of coffee is the output.\n\nThe programs at the beginning of the course will be very small, but the pattern is the same. Soon you'll learn to get data from the user (input), calculate (processing) and print the answer with the `print` command (output). For now, our programs can only print ready-made text.\n\n### Commands run in order\nA program is a list of commands. The computer executes them **strictly one after another, from top to bottom**: first the first line, then the second, then the third. The next command doesn't start until the current one has finished.\n```python\nprint(\"Проснуться\")\nprint(\"Умыться\")\nprint(\"Позавтракать\")\nprint(\"Пойти на учёбу\")\n```\nThe program prints:\n```text\nПроснуться\nУмыться\nПозавтракать\nПойти на учёбу\n```\n(Wake up / Wash up / Have breakfast / Go to school.) If you swap the lines, the result changes too. The computer doesn't know that \"wash up\" logically comes after \"wake up\" — it simply executes the lines in the order they are written:\n```python\nprint(\"Пойти на учёбу\")\nprint(\"Проснуться\")\n```\nThe program prints:\n```text\nПойти на учёбу\nПроснуться\n```\nThat's why **the order of commands is part of a program's meaning**. A mistake in the order is just as much a mistake as a typo.\n\n### A program does only what is written\nThe computer doesn't skip commands \"because they aren't needed\" and doesn't add its own \"because it's better that way\". If you wrote four print commands, there will be exactly four lines on the screen. If you forgot one, that line won't appear, and the computer won't warn you: from its point of view, the program ran correctly.\n\nLater you'll learn that the order can be changed: a program can choose one of several options (\"if the password is correct, let the user in; otherwise, don't\") and repeat actions many times. But even then the computer follows the commands according to strict rules, not at its own whim.\n\n### Where a program lives and what happens when it starts\nIn simplified form, here's how a computer works with a program:\n- the program is stored on disk as a **file** — like a document or a photo;\n- when you run the program, the computer loads it into **RAM** — fast \"working memory\";\n- the **processor** — the computer's \"brain\" — executes the commands one after another;\n- the result appears on the **screen** (or in a file, or on the internet).\n\nWhen the program finishes its last command, it **terminates**. Every new run starts over — from the first line.\n\n## What is source code\n**Source code** (often just **code**) is the text of a program written by a person in a programming language. Everything you write in a task's editor is source code.\n```python\nprint(\"Это исходный код\")\nprint(\"Его написал человек\")\n```\nThe program prints:\n```text\nЭто исходный код\nЕго написал человек\n```\n(\"This is source code\", \"A human wrote it\".) It's important to distinguish two things:\n- **the code** — what is written: `print(\"Привет\")`;\n- **the result** — what the program did: `Привет` appeared on the screen.\n\nA recipe and the finished dish are not the same thing. Source code is the recipe, and the output on the screen is the dish.\n\n### Source code is just plain text\nSource code is an ordinary text file. You can even open it in Notepad. There's no magic in it: letters, digits, brackets, quotes. The magic begins when a special program — the interpreter (more on it below) — reads this text.\n\nFiles with Python code have the **`.py` extension** — the letters after the dot in the file name. For example: `hello.py`, `game.py`, `main.py`. From the extension, both the computer and a person can tell that the file contains a Python program. Just as `.jpg` hints that the file is a photo and `.mp3` that it's music.\n\n### Code is written by people and for people\nCode is read not only by the computer but also by people: yourself a month later, your colleagues, a reviewer. Programmers say: \"Code is read much more often than it is written.\" That's why good code is:\n- **clear** — you can see what the program does;\n- **neat** — each command on its own line, no extra spaces;\n- **free of clutter** — no commands that do nothing.\n\nThe computer doesn't care whether the code is written nicely, as long as it's correct. People do care. We'll talk about code style rules in the next lesson.\n\n### Source code and machine code\nRecall the previous lesson: the processor understands only **machine code** made of zeros and ones. Source code, however, is written in a language convenient for humans. So a translation is needed between them:\n```text\nисходный код (текст на Python)  →  перевод  →  действия компьютера\n```\n(source code (Python text) → translation → actions of the computer.) Who does this translation? A special program. For Python it's called the **interpreter**.\n\n### Where code is written\nYou can write code in any text editor, but it's more convenient to use special programs — **code editors**. They highlight different parts of the code in different colors, give hints and help you find errors. Popular editors for Python:\n- **IDLE** — a simple editor installed together with Python;\n- **VS Code** — a free and very popular editor;\n- **PyCharm** — a powerful development environment made specifically for Python.\n\nIn this course everything is already inside the app: the code editor opens with the \"Solve\" button on each task. You don't need to install anything.\n\n## What is an interpreter\nAn **interpreter** is a program that reads your Python source code and **executes** it command by command. The word \"interpret\" means \"to explain, to translate\".\n\nWhen people say \"install Python\" or \"run Python\", they actually mean the interpreter. It's the interpreter that turns the line `print(\"Привет\")` into the word «Привет» on the screen.\n\n### An interpreter is like a translator\nImagine you've traveled to another country and are talking through an **interpreter** — a person who translates speech on the fly. You say a phrase, and they immediately translate it for the other person. The next phrase — translated again. That's how a Python interpreter works: it takes a line of code, translates it, executes it, and takes the next one.\n\nThere's another way of translating — as with a book: the translator first translates the entire book, and then it's printed and read. Programs that translate all the code in advance into a ready-made machine file are called **compilers**. That's how C and C++, for example, work. Python works through an interpreter, so you can run a program right away, without a separate build step.\n\n### What the interpreter does, step by step\nWhen you run a Python program, roughly the following happens:\n- the interpreter **reads** the whole text of the program;\n- it **checks the writing**: are all quotes and parentheses closed, is everything written correctly? It's like a grammar check;\n- if the writing is fine, it **executes** the commands one at a time, from top to bottom;\n- the results of the commands appear on the screen;\n- after the last command, the program **terminates**.\n\n### If there's a writing error, nothing runs\nIf during the check the interpreter finds a violation of the writing rules (for example, an unclosed quote), it **doesn't execute a single line** — not even those before the error. It reports the error immediately. Such an error is called a **syntax error** — remember the word \"syntax\" from the previous lesson?\n```python\nprint(\"Первая строка\")\nprint(\"Вторая строка)\nprint(\"Третья строка\")\n```\nThe quote on the second line is not closed. The result: not a single line is printed, only an error message containing the word `SyntaxError`:\n```text\nSyntaxError: unterminated string literal (detected at line 2)\n```\nNote that the interpreter even tells you the line number — `line 2`.\n\n### If a command is wrong, everything before it runs\nThere's another situation: the writing is correct, but some line contains a command the interpreter doesn't know — for example, a typo in the word `print`. Then the interpreter starts running the program, faithfully executes all lines **before** the error, and **stops** at the faulty line:\n```python\nprint(\"Первая строка\")\npritn(\"Вторая строка\")\nprint(\"Третья строка\")\n```\nThe program prints the first line and then an error message:\n```text\nПервая строка\nNameError: name 'pritn' is not defined. Did you mean: 'print'?\n```\nThe third line didn't run: after an error, the interpreter goes no further. The message `name 'pritn' is not defined` means the interpreter doesn't know such a command. And the hint `Did you mean: 'print'?` suggests the likely correct name.\n\nThis clearly shows that the interpreter really goes **line by line**. More about errors and error messages in the next lesson; for now, remember: **an error is a hint, not a disaster**. Fix it and run again.\n\n### Where to get the Python interpreter\nIn this app, the Python interpreter is already built in and runs right inside it, even without the internet. When you click \"Check solution\", it's the interpreter that receives your code.\n\nIf someday you want to program on your own computer separately from the app, you download the interpreter from the official website python.org. After installation, a program in a file is run with a command in the terminal (a special window for text commands):\n```bash\npython hello.py\n```\nHere `python` starts the interpreter, and `hello.py` is the source code file to execute. To find out which Python version is installed, use:\n```bash\npython --version\n```\nThe answer will look something like this:\n```text\nPython 3.12.4\n```\nYou don't need to do this now — everything you need for the course is already in the app.\n\n### Interactive mode\nThe Python interpreter also has an **interactive mode**: if you run `python` without a file name, the `>>>` prompt appears. You can type commands there one at a time, and each runs right after you press Enter:\n```text\n>>> print(\"Привет\")\nПривет\n>>> print(\"Я интерпретатор\")\nЯ интерпретатор\n```\nIt's like talking with an interpreter: you say a phrase and get the result immediately. Handy for quickly checking something. Large programs are still written in files.\n\n## The whole journey of a program\nLet's put it all together. Here's what happens to your program from start to finish:\n- you **write source code** in an editor — this is Python text;\n- the code is **saved** (in the app — inside the task; on a computer — in a `.py` file);\n- you **run** the program — the interpreter reads the code;\n- the interpreter **checks the writing**; if there's a syntax error, it reports it and runs nothing;\n- the interpreter **executes the commands** one at a time, from top to bottom;\n- the result appears on the screen — this is the program's **output**;\n- if some command contains an error, execution **stops** there with an error message.\n\n> Remember the chain: source code → interpreter → result. You write the code, the interpreter executes it, you see the result.\n\n### What this looks like in the course tasks\nWhen you click \"Check solution\", the app hands your code to the interpreter, which runs the program, and the app compares its output with the expected output. If everything matches character for character, the task is solved. In this lesson's tasks, as in the previous one, there is **no input**: the program simply prints the required text.\n\n### Common beginner misconceptions\n- \"The computer will understand what I meant.\" No: it executes literally what is written.\n- \"The order of lines doesn't matter.\" It does: commands run from top to bottom.\n- \"If the program didn't crash, it's correct.\" Not necessarily: a program can run without errors but print the wrong thing. Always compare the result with the task.\n- \"Python is the editor where you write code.\" No: Python is a language and an interpreter. You can write code in any editor.\n- \"An error is a bad thing.\" An error is a normal part of the work. The error message tells you what to fix.\n\n## Lesson summary\n- Almost every program follows the pattern **input → processing → output**.\n- Commands run **strictly in order, from top to bottom**; the order of lines is part of the program's meaning.\n- A program does only what is written in it — no more, no less.\n- **Source code** is the text of a program written by a person. Python code files have the `.py` extension.\n- The processor understands only machine code, so source code has to be translated.\n- The **interpreter** is a program that reads Python source code and executes it command by command, like a live interpreter translating speech.\n- If the writing rules are broken (a syntax error), not a single line runs. If a command contains an error, everything before it runs, and then the program stops.\n- In this app the Python interpreter is already built in; on your own computer you download it from python.org and run programs with the command `python file_name.py`.\n",
  "tasks": [
   {
    "q": "Print the three stages of any program's work in order, each on a separate line.\n\nInput:\nNo input.\n\nOutput:\nThree lines:\nВвод\nОбработка\nВывод\n(Input / Processing / Output)",
    "method": "Almost every program first receives data (input), then does something with it (processing) and shows the result (output). Three print commands run from top to bottom — the lines appear in the same order."
   },
   {
    "q": "In the starter code, the morning activities are mixed up. Rearrange the lines so that the activities come in the correct order.\n\nInput:\nNo input.\n\nOutput:\nFour lines:\nПроснуться\nУмыться\nПозавтракать\nПойти на учёбу\n(Wake up / Wash up / Have breakfast / Go to school)",
    "method": "The computer executes commands strictly from top to bottom and doesn't know which order is \"more logical\". To change the order of the output, you have to change the order of the commands themselves in the program."
   },
   {
    "q": "Describe how a calculator works using the \"input — processing — output\" pattern.\n\nInput:\nNo input.\n\nOutput:\nThree lines:\nВвод: числа и знак действия\nОбработка: вычисление\nВывод: ответ на экране\n(Input: numbers and an operation sign / Processing: calculation / Output: the answer on the screen)",
    "method": "Each line is a separate print command. The colon and the space after it are just text characters inside the quotes; they are printed as is."
   },
   {
    "q": "Print an algorithm for making a sandwich with numbered steps.\n\nInput:\nNo input.\n\nOutput:\nFour lines:\nШаг 1: взять хлеб\nШаг 2: отрезать кусок\nШаг 3: намазать масло\nШаг 4: положить сыр\n(Step 1: take the bread / Step 2: cut a slice / Step 3: spread the butter / Step 4: put on the cheese)",
    "method": "The step numbers here are part of the text, so they are written inside the quotes. The program performs the steps in order, just like a recipe."
   },
   {
    "q": "Print two definitions from the lesson.\n\nInput:\nNo input.\n\nOutput:\nTwo lines:\nИсходный код - это текст программы\nИнтерпретатор выполняет код построчно\n(\"Source code is the text of a program\", \"The interpreter executes code line by line\")\nThe first line uses an ordinary hyphen with spaces around it.",
    "method": "Two lines — two print commands. The hyphen is an ordinary text character. Check every letter: the checker compares the output exactly."
   },
   {
    "q": "Print the name of a Python program file and a line about its extension.\n\nInput:\nNo input.\n\nOutput:\nTwo lines:\nhello.py\nРасширение: .py\n(\"Extension: .py\")",
    "method": "Files with Python source code have the .py extension. A dot inside the quotes is an ordinary character; it is printed as is."
   },
   {
    "q": "In the starter code, the quote on the second line is not closed. Because of this syntax error, the interpreter doesn't execute a single line. Run the code, look at the error message, then fix it.\n\nInput:\nNo input.\n\nOutput:\nThree lines:\nПервая строка\nВторая строка\nТретья строка\n(First line / Second line / Third line)",
    "method": "The interpreter first checks how the whole program is written. An unclosed quote is a syntax violation (SyntaxError: unterminated string literal), so not even the first line runs. Add the closing quote before the parenthesis, and all three lines will be printed."
   },
   {
    "q": "In the starter code, there's a typo in the command name on the third line. Run the code: you'll see that the first two lines were printed and then a NameError message appeared. Fix the typo.\n\nInput:\nNo input.\n\nOutput:\nFour lines:\nИнтерпретатор\nчитает\nкод\nпострочно\n(\"The interpreter / reads / code / line by line\")",
    "method": "The program is written correctly, so the interpreter starts running it and prints the lines one by one. On the third line it encounters the unknown name pritn, reports a NameError and stops — the fourth line no longer runs. Replace pritn with print."
   },
   {
    "q": "Draw a rocket out of characters: each line of the picture is a separate print command. The spaces at the beginning of the lines are written inside the quotes.\n\nInput:\nNo input.\n\nOutput:\nFive lines of the picture:\n  ^\n |=|\n |=|\n |=|\n ^^^\nThe first line has two spaces before the ^ sign; the other lines have one space before the picture.",
    "method": "Spaces inside quotes are printed too, so you can use them to shift the picture to the right. The interpreter runs the commands from top to bottom, and the lines add up to a picture."
   },
   {
    "q": "Analyze the programs around you using the \"input — processing — output\" pattern and check how the interpreter runs code.\n\nWhat to do:\n1) For an ATM, a web search and a coffee machine, write down what the input, the processing and the output are for each.\n2) Open the editor of any task, write a program of three print commands and run it. Then swap two lines and run it again.\n3) Explain in your own words how source code differs from the result of a program's work.\n\nResult:\nThree \"input — processing — output\" breakdowns, an observation about the order of lines, and a short explanation. Compare with the example in the walkthrough.",
    "method": "The \"input — processing — output\" pattern fits almost any program or device. The line-swapping experiment shows that the order of commands is part of the program's meaning. Code and result are like a recipe and a dish: one describes the actions, the other is what you get in the end."
   }
  ],
  "quiz": [
   {
    "q": "Which three stages does almost every program have?",
    "o": [
     "Input, processing, output",
     "Power on, loading, power off",
     "Reading, writing, drawing",
     "Downloading, installing, uninstalling"
    ],
    "e": "A program receives data (input), does something with it (processing) and shows the result (output)."
   },
   {
    "q": "What is the output of a calculator?",
    "o": [
     "The number buttons pressed",
     "The calculation",
     "The answer on the screen",
     "The battery"
    ],
    "e": "The numbers and the operation sign are the input, the calculation is the processing, and the answer on the screen is the output."
   },
   {
    "q": "In what order are the commands in a Python program executed?",
    "o": [
     "Randomly",
     "From bottom to top",
     "All at the same time",
     "From top to bottom, one at a time"
    ],
    "e": "The interpreter executes the lines strictly one after another, from top to bottom."
   },
   {
    "q": "What is source code?",
    "o": [
     "The text of a program written by a person in a programming language",
     "Zeros and ones inside the processor",
     "A computer password",
     "The result of a program's work on the screen"
    ],
    "e": "Source code is the text of a program. What appears on the screen is the result of its work."
   },
   {
    "q": "What extension do Python code files have?",
    "o": [
     ".txt",
     ".py",
     ".jpg",
     ".exe"
    ],
    "e": "Python source code files are named, for example, hello.py or main.py."
   },
   {
    "q": "What is the Python interpreter?",
    "o": [
     "The editor where you write code",
     "A part of the keyboard",
     "A program that reads source code and executes it command by command",
     "A website with lessons"
    ],
    "e": "The interpreter is a translator program: it reads Python code and executes it."
   },
   {
    "q": "What is an interpreter most like?",
    "o": [
     "A live interpreter who translates phrase by phrase",
     "A translator who first translates the whole book",
     "A cook",
     "A librarian"
    ],
    "e": "The interpreter executes code gradually, like a live interpreter. Compilers are the ones that translate the whole program in advance."
   },
   {
    "q": "A program has three lines; the quote on the second one is not closed. What will be printed?",
    "o": [
     "The first line, then an error",
     "All three lines",
     "The first and third lines",
     "Not a single line, only a SyntaxError message"
    ],
    "e": "The interpreter finds a syntax error while checking the writing, before execution even starts, so not a single line runs."
   },
   {
    "q": "A program has three lines; the second has the typo pritn instead of print. What will be printed?",
    "o": [
     "Not a single line",
     "The first line, then a NameError message",
     "All three lines",
     "Only the third line"
    ],
    "e": "The writing is correct, so the interpreter starts execution, prints the first line and stops at the unknown name pritn."
   },
   {
    "q": "Where can you get the Python interpreter for your own computer?",
    "o": [
     "It's built into every calculator",
     "You have to write it yourself",
     "Download it from the official website python.org",
     "Python never needs to be installed anywhere"
    ],
    "e": "Python is downloaded from python.org. In this app the interpreter is already built in."
   }
  ]
 }
});
