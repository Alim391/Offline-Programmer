addTranslations("en", {
 "pya-10-1": {
  "body": "## Why talk about execution time\nSo far all your programs have followed a simple rule: line after line, call after call. As long as a program is only computing, this rule doesn't bother anyone. But real programs spend most of their time **waiting**: for a server response, for a file to be read from disk, for a database query, for the user to press a key. While the program waits, the processor sits idle and the user stares at a frozen interface.\n\nThis lesson opens the block on asynchrony and parallelism. There will be almost no new language features here — instead there will be four concepts without which you can't meaningfully write `asyncio`, threads or processes:\n\n- **synchronous execution** — everything in turn, each operation blocks the next one;\n- **asynchronous execution** — while one operation waits, the program does other things;\n- **concurrency** — several tasks are \"in progress\" at the same time and advance in turns;\n- **parallelism** — several tasks literally run at the same instant on different cores.\n\nEven experienced developers often confuse these words. Let's go through each one with examples and models that you can run right in the trainer.\n\n### Two kinds of work: waiting and computing\nBefore talking about execution models, let's divide all of a program's work into two kinds:\n\n- **I/O-bound** (limited by input/output) — the task mostly waits: network, disk, database, user. The processor is almost free meanwhile.\n- **CPU-bound** (limited by the processor) — the task mostly computes: compressing a file, processing an image, trying out combinations, math.\n\nRemember this division — it determines which tool will speed up a program. Waiting can be \"overlapped\" with other work even on a single core. Computations — only by distributing them across several cores.\n\n## Synchronous execution\n**Synchronous** (sequential, blocking) execution is a model in which the next operation starts only after the previous one has completely finished. This is exactly how all the code you've written so far works.\n\n```python\nimport time\n\ndef download(name, seconds):\n    print(f\"Начинаю {name}\")\n    time.sleep(seconds)          # simulating network waiting\n    print(f\"Готово: {name}\")\n\nstart = time.perf_counter()\ndownload(\"файл A\", 1)\ndownload(\"файл B\", 1)\ndownload(\"файл C\", 1)\nprint(f\"Прошло: {time.perf_counter() - start:.1f} с\")\n# Начинаю файл A\n# Готово: файл A\n# Начинаю файл B\n# Готово: файл B\n# Начинаю файл C\n# Готово: файл C\n# Прошло: 3.0 с\n```\n\nThe `time` module is part of the standard library: `time.sleep(s)` pauses the program for `s` seconds, and `time.perf_counter()` returns the precise current time in seconds — the difference between two calls gives the duration of a section of code.\n\nNotice: three downloads of one second each took three seconds. All that time the processor did nothing — the program just sat on `time.sleep`. Such a call is called **blocking**: until it returns control, no other line of the program will run.\n\n### How long a synchronous program takes\nThe total time of synchronous execution equals the **sum** of the durations of all operations. It's convenient to picture this as a single time \"track\":\n\n```python\ntasks = [(\"чтение\", 2), (\"расчёт\", 5), (\"запись\", 1)]\nclock = 0\nfor name, duration in tasks:\n    print(f\"{name}: {clock}-{clock + duration}\")\n    clock += duration\nprint(f\"Итого: {clock}\")\n# чтение: 0-2\n# расчёт: 2-7\n# запись: 7-8\n# Итого: 8\n```\n\n### Pros and cons\nSynchronous code is not the enemy. It has huge advantages:\n\n- it is **simple**: it reads from top to bottom, the order of actions is obvious;\n- it is easy to **debug**: an error traceback shows a clear chain of calls;\n- it has no **data races** — nobody changes your variables \"behind your back\".\n\nThere is one downside, but a serious one: when there is a lot of waiting, the program wastes time. A web server that serves clients synchronously will make the second client wait until the first client's request is finished — even if the first one is just waiting for a database response.\n\n> Rule: start with synchronous code. Make it more complex only when measurements have shown that the program spends time waiting or is limited by the processor.\n\n## Asynchronous execution\n**Asynchronous** execution is a model in which an operation involving waiting **does not block** the program. The program starts an operation (\"send a request\"), and while the response hasn't arrived, it does something else. When the response is ready, the program returns to that operation and continues it from where it stopped.\n\nAn everyday example is a kitchen. A synchronous cook puts water on, stands and watches the pot for ten minutes, then chops vegetables, then fries. An asynchronous cook puts the water on and chops vegetables while it comes to a boil. There is still one cook with two hands, but the total cooking time is shorter, because waiting is overlapped with work.\n\n### What asynchronous code looks like in Python\nWe'll cover the syntax in detail in the next lesson; for now, a first look. This is the asynchronous version of the download function:\n\n```python\nimport asyncio\n\nasync def download(name, seconds):\n    print(f\"Начинаю {name}\")\n    await asyncio.sleep(seconds)     # waiting that does NOT block the program\n    print(f\"Готово: {name}\")\n```\n\nThe word `async` makes a function asynchronous, and `await` marks the point where the function says: \"I'm waiting, you can work on other tasks meanwhile\". If you run three such downloads concurrently (lessons 10-2 and 10-3 will show how), the program will print three lines «Начинаю…» (\"Starting…\"), and a second later three lines «Готово…» (\"Done…\"): all three waits happen at the same time, and instead of three seconds it takes about one.\n\n### An ideal model: the time of an asynchronous program\nIf operations consist only of waiting and all waits overlap, the total time equals the **longest** wait, not the sum:\n\n```python\ntimes = [3, 1, 2]\nprint(sum(times))   # 6 — synchronously\nprint(max(times))   # 3 — asynchronously (ideally)\n```\n\n### Asynchrony doesn't speed up computation\nAn important caveat. Asynchronous code in Python runs by default in **one thread** on **one core**. If a task isn't waiting but computing, there's nothing to switch to — the processor is already busy. Here is a model of a server where each request first computes for `c` seconds and then waits `w` seconds for the database:\n\n```python\nrequests = [(1, 5), (1, 5), (1, 5)]   # (computation, waiting)\nsync_total = 0\ncpu_clock = 0\nasync_total = 0\nfor c, w in requests:\n    sync_total += c + w\n    cpu_clock += c                      # computations go one after another\n    async_total = max(async_total, cpu_clock + w)   # waits overlap\nprint(sync_total, async_total)          # 18 8\n```\n\nSynchronously — 18 seconds, asynchronously — 8: the three seconds of computation didn't go anywhere, but the waits overlapped one another.\n\n### A typical mistake: a blocking call in asynchronous code\nIf you call an ordinary `time.sleep()` or a heavy computation inside an asynchronous function, the whole program stops — after all, switching is possible only at `await` points. Asynchronous code works only when **all** long operations in it are asynchronous.\n\n## Concurrency\n**Concurrency** is a property of a program in which several tasks are in progress **during the same period of time**. Task A has started but not yet finished, and task B has already started too. At any given moment only one of them may be running — they simply **take turns**.\n\nConcurrency is about the **structure** of a program: how to organize many simultaneously \"live\" activities. Asynchronous execution is one way to achieve concurrency; threads are another.\n\n### Concurrency with generators\nYou already know a tool that can pause and resume from the same place — the generator. That's enough to build a concurrent scheduler on a single core:\n\n```python\nfrom collections import deque\n\ndef task(name, steps):\n    for i in range(1, steps + 1):\n        yield f\"{name}: шаг {i}\"\n\nqueue = deque([task(\"A\", 2), task(\"B\", 3)])\nwhile queue:\n    gen = queue.popleft()\n    try:\n        print(next(gen))          # run one step of the task\n        queue.append(gen)         # and put it at the end of the queue\n    except StopIteration:\n        pass                      # the task has finished\n# A: шаг 1\n# B: шаг 1\n# A: шаг 2\n# B: шаг 2\n# B: шаг 3\n```\n\nTasks A and B run concurrently: both are \"in progress\" at the same time, their steps alternate, even though there is only one executor. This is exactly how — only much more elaborately — the **event loop** of the `asyncio` module works: it keeps a queue of tasks and lets each one work in turn until its next waiting point. Historically, coroutines in Python grew out of generators.\n\n### Cooperative and preemptive multitasking\nThere are two ways to decide when to switch between tasks:\n\n- **cooperative** — the task gives up control by itself (in a generator — `yield`, in asynchronous code — `await`). This is how `asyncio` works. The upside is that switches happen only in well-understood places. The downside is that a task that doesn't give up control \"hangs\" everyone.\n- **preemptive** — an external force (the operating system) switches at any moment, for example on a timer. This is how threads work. A task can't \"hang\" the others, but a switch can happen in the middle of any operation — hence data races (block 11).\n\nPreemptive multitasking on a single core is modeled by the **round-robin** algorithm with a time slice: each task works for at most `q` units and goes to the end of the queue.\n\n```python\nfrom collections import deque\n\nq = 2\nqueue = deque([[\"A\", 5], [\"B\", 2], [\"C\", 3]])\nclock = 0\nwhile queue:\n    task = queue.popleft()\n    work = min(q, task[1])\n    clock += work\n    task[1] -= work\n    if task[1] > 0:\n        queue.append(task)\n    else:\n        print(f\"{task[0]} закончилась в {clock}\")\n# B закончилась в 4\n# C закончилась в 9\n# A закончилась в 10\n```\n\nTo a human it seems that three programs run at the same time — even though there is one core. This is how an operating system runs a browser, an editor and music \"simultaneously\" on an old single-core computer.\n\n### A model of an event loop with a virtual clock\nAn asynchronous task doesn't just yield control — it says **how long** it needs to wait. The scheduler wakes it up when the time comes. This is easy to model with a `heapq` heap:\n\n```python\nimport heapq\n\ndef worker(delays):\n    for d in delays:\n        yield d                 # \"wait d units\"\n\nheap = [(0, 0, \"A\", worker([3, 1])), (0, 1, \"B\", worker([2]))]\ncounter = 2\nwhile heap:\n    now, _, name, gen = heapq.heappop(heap)\n    try:\n        d = next(gen)\n        print(f\"t={now}: {name} ждёт {d}\")\n        heapq.heappush(heap, (now + d, counter, name, gen))\n        counter += 1\n    except StopIteration:\n        print(f\"t={now}: {name} завершена\")\n# t=0: A ждёт 3\n# t=0: B ждёт 2\n# t=2: B завершена\n# t=3: A ждёт 1\n# t=4: A завершена\n```\n\nThe `counter` in the second element of the tuple is needed so that when times are equal, the heap doesn't try to compare generators (that would raise a `TypeError`). The waits add up to 3 + 1 + 2 = 6, yet the program finished at moment 4.\n\n## Parallelism\n**Parallelism** is the execution of several tasks **literally at the same instant** on different computing devices: processor cores, processors, machines. If a computer has 8 cores, 8 computations can run on it simultaneously.\n\nThe main distinction worth learning by heart:\n\n- **concurrency** is about how to **deal with** many tasks at once (structure, alternation);\n- **parallelism** is about how to **do** many computations at once (simultaneous execution on different cores).\n\nConcurrency is possible without parallelism (one cook, many dishes). Parallelism usually implies concurrency as well (several cooks, each with their own dish).\n\n### A model: tasks on k cores\nLet's distribute tasks across cores: each next task goes to the core that becomes free the earliest.\n\n```python\nimport heapq\n\nk = 2\ndurations = [3, 3, 3, 3]\ncores = [(0, 1), (0, 2)]        # (when it becomes free, core number)\nfinish = 0\nfor d in durations:\n    free_at, core = heapq.heappop(cores)\n    heapq.heappush(cores, (free_at + d, core))\n    finish = max(finish, free_at + d)\nprint(finish)   # 6 instead of 12 on one core\n```\n\n### Amdahl's law\nParallelism speeds up only the part of a program that can be divided between cores. If a fraction `p` of the code is parallelizable and the rest runs sequentially, the speedup on `n` cores is `1 / ((1 - p) + p / n)`:\n\n```python\np = 0.9\nfor n in [2, 10, 1000]:\n    print(n, round(1 / ((1 - p) + p / n), 2))\n# 2 1.82\n# 10 5.26\n# 1000 9.91\n```\n\nEven with a thousand cores, a program in which 10% of the code is sequential won't get more than 10 times faster. The practical conclusion: before adding cores, look for sequential \"bottlenecks\".\n\n### Parallelism in Python\nIn Python, parallel computations usually use **processes** (the `multiprocessing` module): each process is a separate interpreter with its own memory. Threads (`threading`) in standard CPython can't run Python code on several cores at once because of the **GIL** (global interpreter lock), but they are great for waiting on input/output. All of this in detail — in block 11.\n\n> In the trainer, programs run in the browser, where threads and processes can't be started. That's why in this lesson's tasks we model execution — it's the best way to understand what happens \"under the hood\".\n\n## How to choose a model\nLet's put it all together:\n\n- the program is short or has little waiting — **synchronous code**, it's the simplest;\n- lots of network/disk waiting, thousands of connections — **asynchrony** (`asyncio`): one thread, thousands of concurrent tasks;\n- lots of waiting, but blocking libraries are used — **threads** (`threading`);\n- heavy computations — **parallelism with processes** (`multiprocessing`).\n\nTypical beginner mistakes:\n\n- expecting `asyncio` to speed up math — no, computations don't overlap;\n- confusing concurrency with parallelism and thinking that two coroutines run \"on two cores\";\n- adding threads or processes where the bottleneck is the sequential part (Amdahl's law);\n- writing blocking calls (`time.sleep`, heavy loops) inside asynchronous code.\n\nIn the next lesson we'll move from models to real asynchronous Python: coroutines, `async`, `await` and `asyncio.run()`.",
  "tasks": [
   {
    "q": "Three programs download files from the network. Each download is a wait for a response of a given duration. Calculate how long all the downloads take with synchronous execution (one after another) and with ideal concurrent execution (all waits happen at the same time, so the total time equals the longest wait).\n\nInput:\nOne line — integers separated by spaces (from 1 to 100, at least one): the download durations in seconds.\n\nOutput:\nTwo lines:\n«Синхронно: S» (Synchronously: S)\n«Конкурентно: M» (Concurrently: M)\nwhere S is the sum of the durations and M is the largest duration.",
    "method": "With synchronous execution the next operation starts only after the previous one ends, so the times add up. If all operations are waiting (network, disk) and the waiting can happen simultaneously, the program finishes when the longest wait completes — that's max."
   },
   {
    "q": "Build a schedule of synchronous task execution: tasks run strictly one after another, each starts at the moment the previous one ends, the first one at moment 0. For each task, print its working interval, and then the total time.\n\nInput:\nThe first line contains an integer n (from 1 to 10). Then n lines follow, each with a task name (one word) and an integer — its duration (from 1 to 50), separated by a space.\n\nOutput:\nn lines of the form \"name: start-end\" (in input order), then the line «Итого: T» (Total: T), where T is the moment the last task ends.",
    "method": "We keep a \"clock\" — the moment when the single executor becomes free. Each task starts at the current clock and moves it forward by its duration. This is the synchronous model: at any moment exactly one task runs, nobody waits in parallel."
   },
   {
    "q": "Model concurrent execution on a single executor. Each task is a generator that at every step yields the string «имя: шаг i» (name: step i), where i goes from 1 to the number of steps. The scheduler keeps tasks in a deque: it takes a task from the left, runs one of its steps with next() and prints the resulting string, then puts the task at the end of the queue. If the generator has finished (StopIteration), the scheduler prints «имя: готово» (name: done) and doesn't put the task back.\n\nInput:\nThe first line contains an integer n (from 1 to 5). Then n lines follow: a task name (one word) and the number of steps (from 1 to 5), separated by a space.\n\nOutput:\nThe lines in the order the scheduler prints them.",
    "method": "A generator pauses at yield and keeps its state, so several tasks can advance \"in turns\" on a single executor — this is concurrency without parallelism. A deque gives a fair carousel (round-robin): popleft takes the next task, append puts it back at the end. Note: a generator reports that it has finished only on the next call to next()."
   },
   {
    "q": "A server processes requests. Each request first computes on the processor for c seconds, then waits w seconds for a database response. A synchronous server does everything in turn: the total time equals the sum of all c + w. An asynchronous server on one core performs the requests' computations one after another (there is one processor), but while waiting for the database it moves on to computing the next request. So the wait of request i starts right after its computation ends, and all waits run simultaneously. The total time of the asynchronous server is the moment the last wait ends.\n\nInput:\nThe first line contains an integer n (from 1 to 10). Then n lines follow, each with two integers c and w (from 0 to 50) separated by a space.\n\nOutput:\nTwo lines:\n«Синхронно: S» (Synchronously: S)\n«Асинхронно: A» (Asynchronously: A)",
    "method": "Computations can't be overlapped — we have one processor, so their time accumulates in cpu_clock. Waiting, on the other hand, overlaps \"for free\" with work on other requests: request i is ready at moment cpu_clock + w. The total time is the maximum of these moments. The main rule is clear: asynchrony speeds up only waiting (I/O) and doesn't shorten the computational part."
   },
   {
    "q": "Using a log of task runs, determine the maximum number of tasks that ran simultaneously. A task runs in the half-open interval [start, end): if one task ended at moment t and another started at the same moment t, they don't overlap. If the maximum is greater than 1, the execution was parallel (or concurrent); otherwise it was sequential.\n\nInput:\nThe first line contains an integer n (from 1 to 10). Then n lines follow: a task name and two integers — start and end (0 ≤ start < end ≤ 100), separated by spaces.\n\nOutput:\nTwo lines: «Максимум одновременно: k» (Maximum simultaneously: k), then the word «Последовательно» (Sequentially) if k = 1 or «Одновременно» (Simultaneously) if k > 1.",
    "method": "The \"sweep line\" method: each start is a +1 event, each end is a −1 event. After sorting, we go through time and count how many tasks are running right now. Tuples are sorted first by time, then by the second element, so at equal times −1 (an end) is processed before +1 (a start) — this way half-open intervals that merely touch are not counted as overlapping."
   },
   {
    "q": "Amdahl's law estimates the speedup from parallelism: if a fraction p of a program is parallelized and the rest runs sequentially, then on n cores the speedup is S = 1 / ((1 − p) + p / n). Calculate the speedup for several core counts and the theoretical limit 1 / (1 − p) for an infinite number of cores.\n\nInput:\nThe first line is an integer P (from 0 to 99) — the percentage of the parallelizable part (p = P / 100). The second line contains integers n separated by spaces (from 1 to 1000, at least one).\n\nOutput:\nFor each n, a line of the form \"n=4: 1.23\" (the speedup with two digits after the decimal point), then the line «Предел: X» (Limit: X), also with two digits.",
    "method": "The sequential part (1 − p) is not sped up by any number of cores, so as n grows the denominator tends to 1 − p, and the speedup tends to 1 / (1 − p). For example, with 90% parallel code you can't get more than a 10× speedup, even with a thousand cores. The :.2f format rounds to two digits."
   },
   {
    "q": "Model parallel execution on k cores. Tasks are taken in input order; each next task is given to the core that becomes free the earliest (on a tie — to the core with the smaller number; cores are numbered from 1). All cores are free from moment 0. Use heapq.\n\nInput:\nThe first line is an integer k (from 1 to 5) — the number of cores. The second line contains the task durations, integers separated by spaces (from 1 to 50, at least one).\n\nOutput:\nFor each task, a line of the form «задача i -> ядро j (начало-конец)» (task i -> core j (start-end)); tasks are numbered from 1. The last line is «Итого: T» (Total: T), where T is the moment the latest task ends.",
    "method": "The heap stores pairs (moment of becoming free, core number); heappop gives the core that becomes free the earliest, and at equal times the one with the smaller number, because tuples are compared element by element. This is a real model of parallelism: tasks on different cores run simultaneously, so the total time is less than the sum of the durations."
   },
   {
    "q": "The operating system divides the time of a single core between tasks in a circle (round-robin) with time slice q: the task at the front of the queue works min(q, remaining time) units, then, if it hasn't finished, goes to the end of the queue. All tasks are ready at moment 0 and are queued in input order. Print when each task finished, in order of completion.\n\nInput:\nThe first line is an integer q (from 1 to 10) — the time slice. The second is an integer n (from 1 to 10). Then n lines follow: a task name and the time it needs (from 1 to 30), separated by a space.\n\nOutput:\nn lines of the form «имя закончилась в t» (name finished at t) — in order of task completion.",
    "method": "This is what concurrency on a single core looks like: tasks alternate in small pieces, and from the outside it seems they run \"simultaneously\", though at any moment only one is working. We keep the remaining time in a mutable list [name, remainder] so we can decrease it in place. Short tasks finish earlier even if they are later in the queue."
   },
   {
    "q": "A synchronous (blocking) server processes requests strictly one at a time in order of arrival. Request i arrives at moment a and requires d units of work. If the server is busy, the request waits. For each request, print the waiting time (from arrival to the start of processing) and the moment it is ready, and at the end — the average waiting time.\n\nInput:\nThe first line contains an integer n (from 1 to 10). Then n lines follow: two integers a and d (0 ≤ a ≤ 100, 1 ≤ d ≤ 20); arrival moments are non-decreasing.\n\nOutput:\nn lines of the form «запрос i: ожидание W, готов в F» (request i: wait W, ready at F) (requests are numbered from 1), then the line «Среднее ожидание: X» (Average wait: X) with two digits after the decimal point.",
    "method": "The server starts a request no earlier than it arrived (a) and no earlier than the server became free (clock) — so start = max(clock, a). While a long request blocks the server, all the following ones accumulate waiting time: this is exactly the problem that asynchronous and multithreaded servers solve."
   },
   {
    "q": "Write a mini \"event loop\" with a virtual clock. Each task is a generator that yields, one by one, the waiting durations from its list. The scheduler keeps entries (wake-up moment, sequence number, name, generator) in a heap; the sequence number increases with each new entry and breaks ties. First, all tasks are put into the heap with moment 0 in input order. The scheduler takes the nearest entry, sets the clock to its moment and calls next(): if the generator yielded a number d, it prints «t=время: имя ждёт d» (t=time: name waits d) and puts the task back with the moment time + d; if the generator has finished, it prints «t=время: имя завершена» (t=time: name completed). At the end, print the total time and the time synchronous execution would have taken (the sum of all waits).\n\nInput:\nThe first line contains an integer n (from 1 to 5). Then n lines follow: a task name, then its waiting durations — integers from 1 to 20 separated by spaces (at least one).\n\nOutput:\nThe scheduler log lines in order, then «Общее время: T» (Total time: T) and «Синхронно было бы: S» (Synchronously it would be: S).",
    "method": "This is, in simplified form, how the asyncio event loop works: a task reports how long it needs to wait and yields control; the scheduler wakes tasks in increasing order of wake-up moment. The sequence number is needed so that at equal times the heap doesn't try to compare generators (that would raise a TypeError) and so that ties are resolved in insertion order. While one task \"waits\", others work, so the total time is less than the sum."
   }
  ],
  "quiz": [
   {
    "q": "What is synchronous execution?",
    "o": [
     "Several operations run on different cores at the same time",
     "Each next operation starts only after the previous one ends",
     "Operations run in random order",
     "Operations involving waiting don't block the program"
    ],
    "e": "Synchronous code goes strictly in turn: until an operation finishes, the next one won't start."
   },
   {
    "q": "Three waiting operations last 2, 5 and 3 seconds. How long does their ideal asynchronous execution take if all the waits overlap?",
    "o": [
     "10 seconds",
     "3 seconds",
     "5 seconds",
     "2 seconds"
    ],
    "e": "When waits fully overlap, the total time equals the longest of them — max(2, 5, 3) = 5."
   },
   {
    "q": "Which task is I/O-bound?",
    "o": [
     "Downloading a hundred web pages",
     "Compressing a large video file",
     "Trying all permutations of 10 elements",
     "Multiplying large matrices"
    ],
    "e": "Downloading consists mostly of waiting for the network — that's input/output. The other options load the processor."
   },
   {
    "q": "Why doesn't asynchronous code in Python speed up heavy computations?",
    "o": [
     "Because asyncio forbids loops",
     "Because coroutines are slower than functions",
     "Because computations are automatically moved to disk",
     "Because it runs in one thread on one core, and switching is possible only at waiting points"
    ],
    "e": "Asynchrony overlaps waiting with other work. If the processor is already busy computing, there's nothing to switch to."
   },
   {
    "q": "How does concurrency differ from parallelism?",
    "o": [
     "They are the same thing",
     "Concurrency means several tasks are in progress during the same period of time (they may alternate); parallelism means literally running at the same instant on different cores",
     "Parallelism is possible only on one core",
     "Concurrency requires several processors"
    ],
    "e": "Concurrency is about structure and alternation of tasks; parallelism is about simultaneous execution on several devices."
   },
   {
    "q": "Is concurrency possible on a computer with one core?",
    "o": [
     "No, at least a dual-core processor is needed",
     "Only in the C language",
     "Yes: tasks alternate, and each advances in turn",
     "Only if the operating system is turned off"
    ],
    "e": "One executor can handle many tasks by switching between them — like the generator-based scheduler or round-robin."
   },
   {
    "q": "What is cooperative multitasking?",
    "o": [
     "A task gives up control by itself at certain points (yield, await)",
     "The operating system interrupts a task at any moment on a timer",
     "Tasks run on different computers",
     "All tasks run strictly in turn without switching"
    ],
    "e": "In the cooperative model, a switch happens only where the task itself has yielded control. This is how asyncio works."
   },
   {
    "q": "What happens if you call the blocking time.sleep(5) inside an asynchronous function?",
    "o": [
     "Only the current coroutine falls asleep",
     "Python automatically replaces it with an asynchronous pause",
     "A SyntaxError occurs",
     "The whole event loop stops: other tasks won't advance for 5 seconds"
    ],
    "e": "Switching is possible only at await points. A blocking call holds the only thread, and all tasks wait."
   },
   {
    "q": "By Amdahl's law, 80% of a program is parallelizable. What is the maximum speedup with an infinite number of cores?",
    "o": [
     "5 times",
     "80 times",
     "Infinite",
     "1.25 times"
    ],
    "e": "The limit is 1 / (1 − p) = 1 / 0.2 = 5: the sequential 20% isn't sped up by any number of cores."
   },
   {
    "q": "Which Python tool is usually chosen for parallel computations on several cores?",
    "o": [
     "asyncio",
     "Processes (multiprocessing)",
     "Generators",
     "The time.sleep function"
    ],
    "e": "Each process is a separate interpreter, so processes can compute on different cores simultaneously. For threads in CPython, the GIL prevents this (block 11)."
   }
  ]
 },
 "pya-10-2": {
  "body": "## From models to real asynchronous code\nIn the previous lesson we modeled concurrency with generators: a task gives up control via `yield`, and a scheduler decides whom to run next. Python has a built-in and much more convenient mechanism for this — **coroutines** with the keywords `async` and `await`, and the standard library module **`asyncio`**, which contains a ready-made scheduler (the event loop).\n\nIn this lesson we'll cover five things:\n\n- what a coroutine is and how it differs from an ordinary function;\n- the `async` keyword;\n- the `await` keyword;\n- the `asyncio` module and its event loop;\n- the `asyncio.run()` function — the entry point into an asynchronous program.\n\n## Coroutines\nA **coroutine** is a function that can **suspend** its execution at certain points and then **resume** from the same place, keeping all its local variables. An ordinary function runs from start to finish in a single call. A coroutine can \"fall asleep\" halfway through, hand control over to someone else and then wake up later.\n\nThis is already familiar to you: a generator also pauses at `yield`. Historically, coroutines in Python actually grew out of generators (the `send()` method and `yield from` are their ancestors). But modern coroutines are a separate kind of object with their own syntax, and you shouldn't mix them with generators.\n\n### Coroutine function and coroutine object\nYou need to distinguish two concepts:\n\n- a **coroutine function** — what is declared with `async def`;\n- a **coroutine object** — what a **call** to a coroutine function returns.\n\n```python\nasync def hello():\n    print(\"Внутри корутины\")\n    return 42\n\ncoro = hello()                 # the body did NOT run, nothing is printed\nprint(type(coro).__name__)     # coroutine\ncoro.close()                   # close it: we are not going to run this coroutine\n```\n\nThis is the main difference from ordinary functions and a source of frequent mistakes: calling `hello()` doesn't execute a single line of the body. It only creates a \"frozen\" call — an object that still has to be run. Just like calling a generator function, which only creates a generator.\n\nYou can check what an object or function is like this:\n\n```python\nimport asyncio\nimport inspect\n\nasync def hello():\n    return 42\n\ndef plain():\n    return 42\n\nprint(inspect.iscoroutinefunction(hello))   # True\nprint(inspect.iscoroutinefunction(plain))   # False\ncoro = hello()\nprint(asyncio.iscoroutine(coro))            # True\ncoro.close()\n```\n\nThe `inspect` module from the standard library can examine the objects of a program: functions, classes, modules.\n\n### The \"never awaited\" warning\nIf you create a coroutine object and abandon it without running it, Python prints a warning during garbage collection:\n\n```text\nRuntimeWarning: coroutine 'hello' was never awaited\n```\n\nAlmost always this means you forgot to write `await`. If you really don't need the coroutine, close it with the `close()` method.\n\n## async\nThe **`async`** keyword is placed before `def` and turns a function into a coroutine function:\n\n```python\nasync def fetch_price(product):\n    ...\n    return 100\n```\n\nWhat changes when you write `async def`:\n\n- calling the function returns a coroutine object, not a result;\n- inside the body you can use `await` (as well as `async for` and `async with` — more on them in lesson 10-4);\n- `return value` sets the result that whoever awaits the coroutine will receive.\n\nClass methods can be asynchronous too — just write `async def` inside the class:\n\n```python\nclass Account:\n    def __init__(self):\n        self.balance = 0\n\n    async def deposit(self, amount):\n        self.balance += amount\n        return self.balance\n```\n\nCalling `acc.deposit(10)` returns a coroutine, so you then need `await`. But `__init__` cannot be asynchronous: the constructor must return a ready object. If creating an object requires asynchronous code, people usually make a separate asynchronous method (for example, `async def connect(self)`) and call it after creation.\n\n> Tip: name coroutines the same way as ordinary functions — with verbs (`fetch_user`, `save_order`). The fact that a function is asynchronous is visible from `async def` and from `await` at the call site.\n\n## await\nThe **`await`** keyword means: \"run this coroutine (or another awaitable object), **wait** for its result and return it; while waiting, control may be given to the event loop\".\n\n```python\nimport asyncio\n\nasync def square(x):\n    await asyncio.sleep(0)       # a point where a switch can happen\n    return x * x\n\nasync def main():\n    a = await square(3)\n    b = await square(4)\n    print(a + b)                 # 25\n\nasyncio.run(main())\n```\n\n`await square(3)` is an expression: its value equals what the coroutine returned via `return`. That's why `await` can be written anywhere an expression is allowed: in assignments, in arguments, in conditions, in f-strings:\n\n```python\nif await is_valid(email):\n    print(f\"Цена: {await fetch_price('чай')}\")\n```\n\n### Where you can write await\n`await` is allowed **only inside `async def`**. In an ordinary function it is a syntax error:\n\n```python\ndef broken():\n    result = await square(3)\n# SyntaxError: 'await' outside async function\n```\n\nThis leads to an important rule: asynchrony is \"contagious\". If a function needs to wait for something via `await`, it must itself be a coroutine, and whoever calls it must also use `await`. The chain ends at the very top — where the synchronous world hands control over to the asynchronous one via `asyncio.run()`.\n\n### What can be awaited\nObjects that can be placed after `await` are called **awaitable**. There are three main kinds:\n\n- **coroutines** — objects created by calling `async def` functions;\n- **tasks** (`asyncio.Task`) — coroutines scheduled in the event loop for concurrent execution (lesson 10-3);\n- **futures** (`asyncio.Future`) — low-level \"promises of a result\" that you rarely work with directly.\n\nOrdinary values cannot be awaited: `await 5` raises `TypeError: object int can't be used in 'await' expression`.\n\n### Exceptions and await\nIf a coroutine raised an exception, it \"flies out\" of the `await` expression — exactly as from an ordinary call. It is handled with the familiar `try/except`:\n\n```python\nimport asyncio\n\nasync def parse(text):\n    await asyncio.sleep(0)\n    if not text.isdigit():\n        raise ValueError(f\"не число: {text}\")\n    return int(text)\n\nasync def main():\n    for text in [\"12\", \"abc\"]:\n        try:\n            print(await parse(text))\n        except ValueError as e:\n            print(\"Ошибка:\", e)\n\nasyncio.run(main())\n# 12\n# Ошибка: не число: abc\n```\n\n### Sequential awaits don't give concurrency\nA very common misconception: \"I wrote `async` and `await`, so everything became parallel\". No. A sequence of `await`s runs **in turn**: the next `await` starts only after the previous one has finished.\n\n```python\nimport asyncio\n\nasync def job(name):\n    print(f\"{name}: начало\")\n    await asyncio.sleep(0.01)\n    print(f\"{name}: конец\")\n\nasync def main():\n    await job(\"A\")\n    await job(\"B\")\n\nasyncio.run(main())\n# A: начало\n# A: конец\n# B: начало\n# B: конец\n```\n\nWhile `job(\"A\")` is waiting, the event loop has nothing to switch to: task B hasn't even been created yet. For A and B to wait at the same time, they must be started as separate **tasks** — via `asyncio.create_task()` or `asyncio.gather()`. That's the topic of the next lesson. For now the main thing is to understand that `await` by itself means \"wait for it\", not \"run it in the background\".\n\n### Typical mistakes with await\n- **Forgot await**: `result = square(3)` — `result` will hold a coroutine object instead of a number, and the \"never awaited\" warning will appear.\n- **await in an ordinary function** — `SyntaxError`.\n- **A blocking call instead of an asynchronous one**: `time.sleep(1)` inside a coroutine stops the whole event loop; you need `await asyncio.sleep(1)`.\n- **Awaiting a non-awaitable object**: `await 5`, `await print(\"x\")` — `TypeError`.\n\n## asyncio\n**`asyncio`** is the standard library module for asynchronous programming. It is imported with an ordinary `import asyncio`. It contains:\n\n- the **event loop** — a scheduler that keeps tasks ready to run, runs them in turn up to the nearest `await`, watches timers and input/output, and wakes tasks up when what they were waiting for has happened;\n- asynchronous \"building blocks\": `asyncio.sleep()`, timeouts, queues, locks;\n- tools for concurrent execution: `create_task()`, `gather()` and others (lesson 10-3);\n- the `asyncio.run()` function to start all of this.\n\n### How the event loop works\nThe event loop is exactly what we modeled in the previous lesson, only of industrial quality. Simplified:\n\n- take a task that is ready to run from the queue;\n- run it until it reaches an `await` on something that isn't ready yet (for example, a timer or a network response);\n- remember what the task is waiting for and move on to the next ready task;\n- when the wait is over (the timer fired, the data arrived), put the task back into the queue of ready tasks.\n\nAll of this happens in **a single thread**. So between two `await`s your code runs without interruptions — nobody will step in halfway, and there are no data races like with threads. But there are no parallel computations either: if a coroutine computes for a long time without `await`, all the others wait.\n\n### asyncio.sleep()\n`await asyncio.sleep(seconds)` is an asynchronous pause: the coroutine falls asleep, and meanwhile the event loop can run other tasks. A special case is `asyncio.sleep(0)`: a zero-length pause that simply yields control to the event loop (\"let the others go ahead if they are ready\"). As the second argument you can pass a value that `sleep` will return:\n\n```python\nimport asyncio\n\nasync def main():\n    value = await asyncio.sleep(0.01, result=\"готово\")\n    print(value)       # готово\n\nasyncio.run(main())\n```\n\nCompare with `time.sleep()`:\n\n- `time.sleep(1)` blocks the **whole** thread: not a single coroutine will advance;\n- `await asyncio.sleep(1)` suspends **only the current** coroutine.\n\n## asyncio.run()\n**`asyncio.run(coroutine)`** is the main entry point into an asynchronous program. This function:\n\n- creates a new event loop;\n- runs the given coroutine in it and waits for it to finish;\n- finishes the remaining service tasks and **closes** the event loop;\n- **returns** what the coroutine returned (or propagates its exception).\n\n```python\nimport asyncio\n\nasync def compute(numbers):\n    total = 0\n    for x in numbers:\n        await asyncio.sleep(0)\n        total += x\n    return total\n\nresult = asyncio.run(compute([1, 2, 3]))\nprint(result)     # 6\n```\n\n### Template of an asynchronous program\nIn practice, almost any asynchronous program looks like this:\n\n```python\nimport asyncio\n\nasync def main():\n    # all the asynchronous logic goes here: await ...\n    print(\"Работаем\")\n\nasyncio.run(main())\n```\n\nA single coroutine `main()` gathers all the asynchronous logic, and `asyncio.run(main())` is called **once** — at the very end of the program. The call is often wrapped in `if __name__ == \"__main__\":` so that the module can be imported without running it.\n\n### Limitations of asyncio.run()\n- You must pass a **coroutine object** — `asyncio.run(main())`, not the function itself `asyncio.run(main)`. In the second case you'll get `ValueError: a coroutine was expected`.\n- `asyncio.run()` cannot be called while an event loop is already running — for example, from inside another coroutine: `RuntimeError: asyncio.run() cannot be called from a running event loop`. Inside coroutines, use `await`.\n- Each call creates a **new** event loop and closes it at the end. So don't call `asyncio.run()` many times in a loop for small operations — gather everything into one `main()`.\n\n> In the trainer, call asyncio.run(main()) at the top level of the program (not inside a function) — just as is customary in ordinary programs.\n\n### The synchronous and asynchronous worlds\nThe summary can be pictured like this: a program starts in the ordinary synchronous world. `asyncio.run()` is the door into the asynchronous world. Inside it, coroutines call each other via `await`, and the event loop switches between tasks at waiting points. When the main coroutine has finished, `asyncio.run()` closes the door and returns the result back to the synchronous code.\n\n## Summary\n- `async def` creates a coroutine function; calling it returns a coroutine object without executing the body.\n- `await` runs an awaitable object, waits for the result and lets the event loop switch; it is written only inside `async def`.\n- Sequential `await`s run in turn; concurrency comes from tasks (lesson 10-3).\n- `asyncio` is the module with the event loop and asynchronous tools; `asyncio.sleep()` is a non-blocking pause.\n- `asyncio.run(main())` is the single entry point: it creates a loop, runs the coroutine, closes the loop and returns the result.",
  "tasks": [
   {
    "q": "Write a coroutine greet(name) that yields control via await asyncio.sleep(0) and returns the string «Привет, имя!» (Hello, name!), where имя is the name. In the main coroutine, read the name, get the greeting via await and print it. Run main via asyncio.run().\n\nInput:\nOne line — a name (a non-empty string).\n\nOutput:\nOne line — «Привет, имя!» (Hello, name!)",
    "method": "async def declares a coroutine function. Calling it, greet(name), executes nothing but creates a coroutine object; await lets you run it and get the result of return. The entry point into the asynchronous part of the program is asyncio.run(main()), which is called once at the end of the program."
   },
   {
    "q": "Show that calling a coroutine function doesn't execute its body. Declare async def double(x) that returns x * 2. Read x, call double(x) without await and save the result in coro. Print the type name of coro, the result of asyncio.iscoroutine(coro), then close the unneeded coroutine with coro.close(). Finally, run double(x) via asyncio.run() and print the result.\n\nInput:\nOne line — an integer x (from −1000 to 1000).\n\nOutput:\nThree lines: coroutine, True and the number 2·x.",
    "method": "double(x) returns an object of type coroutine — a \"frozen\" call that hasn't started working yet. If such a coroutine is abandoned, Python warns with RuntimeWarning: coroutine ... was never awaited, so we explicitly close it via close(). asyncio.run() runs the coroutine to the end and returns what it returned via return."
   },
   {
    "q": "Write a coroutine square(x) that does await asyncio.sleep(0) and returns x * x. In main, await the square of each number in turn, print a line of the form «x в квадрате = y» (x squared = y) for each one, and at the end the sum of the squares.\n\nInput:\nOne line — integers separated by spaces (from −100 to 100, at least one).\n\nOutput:\nFor each number a line of the form «x в квадрате = y» (in input order), then the line «Сумма: S» (Sum: S).",
    "method": "await can be written inside an ordinary for loop in a coroutine. Each await square(x) waits for the next coroutine to finish completely, so the lines come strictly in input order: sequential awaits run one after another. Running several coroutines at the same time is the topic of the next lesson (create_task and gather)."
   },
   {
    "q": "Model asynchronous access to a user \"database\". The coroutine find_user(db, uid) does await asyncio.sleep(0) and returns a tuple (name, city), or None if there is no such id. The coroutine make_card(user) does await asyncio.sleep(0) and returns the string \"name (city)\". In main, for each query await find_user and then make_card.\n\nInput:\nThe first line contains an integer n (from 1 to 10). Then n lines follow: id (an integer), name and city, separated by spaces. Then a line with the ids to query (integers separated by spaces, at least one).\n\nOutput:\nFor each query a line of the form \"id: name (city)\" or «id: не найден» (id: not found).",
    "method": "Coroutines can be chained: the result of one await is passed to the next coroutine. The code reads like ordinary synchronous code — top to bottom, but at every await point the event loop could switch to other tasks. dict.get returns None for a missing key."
   },
   {
    "q": "asyncio.run() returns what the coroutine returned. Write a coroutine stats(numbers) that does await asyncio.sleep(0) for each number and returns a tuple (sum, maximum). Call it via asyncio.run() at the top level of the program, unpack the result into two variables and print them outside the asynchronous code.\n\nInput:\nOne line — integers separated by spaces (from −1000 to 1000, at least one).\n\nOutput:\nTwo lines: «Сумма: S» (Sum: S) and «Максимум: M» (Maximum: M).",
    "method": "asyncio.run() is a bridge between the synchronous and asynchronous worlds: it creates an event loop, runs the coroutine to the end, closes the loop and hands its result to ordinary code. That's why the tuple from return can be unpacked right away."
   },
   {
    "q": "The coroutine parse_age(text) does await asyncio.sleep(0) and checks the string: if it is not a non-negative integer (str.isdigit() is false), it raises ValueError with the message «не число: text» (not a number: text); if the number is greater than 150, it raises ValueError with the message «слишком большой: число» (too large: number); otherwise it returns the number. In main, for each input line await parse_age inside try/except.\n\nInput:\nThe first line contains an integer n (from 1 to 10). Then n lines follow — the strings to check (without spaces).\n\nOutput:\nFor each string: \"OK: number\" or «Ошибка: сообщение» (Error: message). The last line is «Корректных: k» (Valid: k).",
    "method": "An exception raised inside a coroutine \"flies out\" of the await expression — exactly as from an ordinary function call. That's why the familiar try/except/else around await works."
   },
   {
    "q": "Create an Account class with asynchronous methods: async deposit(amount) increases the balance, async withdraw(amount) decreases it, and if there isn't enough money it raises ValueError with the message «недостаточно средств» (insufficient funds). Both methods first do await asyncio.sleep(0) (imitating a request to the bank). Execute the commands from the input. The initial balance is 0.\n\nInput:\nThe first line contains an integer n (from 1 to 10). Then n lines follow: the command deposit or withdraw and an amount (an integer from 1 to 10000), separated by a space.\n\nOutput:\nFor each command the line «баланс: B» (balance: B) or «ошибка: недостаточно средств» (error: insufficient funds) (on error the balance doesn't change). The last line is «Итог: B» (Total: B).",
    "method": "A class method can also be a coroutine: just write async def. It is called as usual — acc.deposit(amount), but the result is a coroutine, so await is needed before the call. A forgotten await would mean the money was never credited."
   },
   {
    "q": "Implement retries. The coroutine request(attempt, fails) does await asyncio.sleep(0) and raises ConnectionError if the attempt number attempt is not greater than fails (that is, the first fails attempts fail); otherwise it returns the string «данные» (data). The coroutine fetch_with_retry(fails, max_tries) makes attempts numbered 1, 2, ..., max_tries, prints the result of each one and returns the data on success or None if all attempts fail.\n\nInput:\nOne line — two integers fails and max_tries (0 ≤ fails ≤ 10, 1 ≤ max_tries ≤ 10), separated by a space.\n\nOutput:\nFor each attempt made, the line «попытка i: ошибка» (attempt i: error) or «попытка i: успех» (attempt i: success). The last line is «Результат: данные» (Result: data) or «Результат: не удалось» (Result: failed).",
    "method": "Retrying on a network error is a typical asynchronous technique: await inside a loop with try/except. A return from the middle of the loop immediately ends the coroutine, and asyncio.run() hands the value outside. In real code, people usually do await asyncio.sleep(pause) between attempts so as not to \"hammer\" the server."
   },
   {
    "q": "Make sure that sequential awaits don't interleave tasks. The coroutine job(name, steps) prints «имя: начало» (name: start), then for i from 1 to steps does await asyncio.sleep(0) and prints «имя: шаг i» (name: step i), at the end prints «имя: конец» (name: end) and returns steps. main does await job(...) in turn for each task from the input and counts the total number of steps.\n\nInput:\nThe first line contains an integer n (from 1 to 4). Then n lines follow: a task name and the number of steps (from 0 to 3), separated by a space.\n\nOutput:\nThe lines printed by the tasks, in order, then «Всего шагов: S» (Total steps: S).",
    "method": "await job(...) suspends main until job finishes completely. Even if job contains switching points (await asyncio.sleep(0)), there are no other tasks in the event loop, and the output comes in blocks: first the whole first task, then the whole second one. For tasks to alternate, they must be started as separate tasks (create_task, gather) — that's the next lesson."
   },
   {
    "q": "Build an asynchronous pipeline for processing email addresses from three coroutines. clean(raw) returns the string without surrounding spaces, in lower case. validate(email) returns True if the string contains exactly one @ character and there is a dot after it, which is neither the first nor the last character of the part after @. save(db, email) adds the address to the set db and returns True, or returns False if the address is already there. Each coroutine starts with await asyncio.sleep(0).\n\nInput:\nThe first line contains an integer n (from 1 to 10). Then n lines follow — addresses (they may contain surrounding spaces and capital letters).\n\nOutput:\nFor each line: «сохранён: адрес» (saved: address), «дубликат: адрес» (duplicate: address) or «некорректен: адрес» (invalid: address) (the address — after clean). The last line is «Сохранено: k» (Saved: k).",
    "method": "await is an expression, so it can be used right in a condition: if not await validate(email). The slice domain[1:-1] drops the first and last characters, so a dot found there is guaranteed not to be at the edge. In a real application each stage could access the network or a database, and the structure of the code would stay the same."
   }
  ],
  "quiz": [
   {
    "q": "What does calling hello() return if the function is declared as async def hello(): return 42?",
    "o": [
     "The number 42",
     "None",
     "A coroutine object; the function body hasn't run yet",
     "A TypeError"
    ],
    "e": "Calling a coroutine function only creates a coroutine object. To get 42, you need to await it or run it via asyncio.run()."
   },
   {
    "q": "Where can the await keyword be used?",
    "o": [
     "Only inside functions declared with async def",
     "Anywhere in the program",
     "Only inside loops",
     "Only in the __init__ method"
    ],
    "e": "await outside async def is a syntax error: 'await' outside async function."
   },
   {
    "q": "What does the warning \"RuntimeWarning: coroutine 'f' was never awaited\" mean?",
    "o": [
     "The coroutine ran twice",
     "The coroutine raised an exception",
     "The event loop was closed too early",
     "A coroutine object was created but never run — most often await was forgotten"
    ],
    "e": "A coroutine that nobody awaited never ran. Usually an await is missing before the call."
   },
   {
    "q": "What does asyncio.run(main()) do?",
    "o": [
     "Runs main in a separate process",
     "Creates an event loop, runs the coroutine to the end, closes the loop and returns its result",
     "Only creates a task without waiting for it",
     "Turns main into an ordinary function"
    ],
    "e": "asyncio.run() is the entry point: a new event loop, full execution of the coroutine, closing the loop, returning the result."
   },
   {
    "q": "How do you asynchronously pause a coroutine for 1 second without blocking other tasks?",
    "o": [
     "time.sleep(1)",
     "await time.sleep(1)",
     "await asyncio.sleep(1)",
     "asyncio.sleep(1) without await"
    ],
    "e": "asyncio.sleep is a coroutine and must be awaited. time.sleep blocks the whole thread, and without await, asyncio.sleep(1) merely creates an unused coroutine."
   },
   {
    "q": "main contains: await job('A'), then await job('B'). Each job waits 1 second via asyncio.sleep. Roughly how long will main take?",
    "o": [
     "About 2 seconds — sequential awaits run in turn",
     "About 1 second — coroutines always run in parallel",
     "0 seconds",
     "The program will hang"
    ],
    "e": "await means \"wait for it\". job('B') is created only after job('A') has finished. To wait simultaneously you need tasks (create_task, gather)."
   },
   {
    "q": "What happens if asyncio.run() is called inside a running coroutine?",
    "o": [
     "The nested coroutine will run in the same loop",
     "RuntimeError: asyncio.run() cannot be called from a running event loop",
     "The program will create a second thread",
     "Nothing — the call will be ignored"
    ],
    "e": "asyncio.run() creates a new event loop and can't work while another one is already running. Inside coroutines, use await."
   },
   {
    "q": "Which objects can be placed after await?",
    "o": [
     "Any objects, including numbers",
     "Only strings",
     "Only functions declared with def",
     "Awaitable objects: coroutines, tasks, futures"
    ],
    "e": "await works only with awaitable objects. await 5 raises TypeError."
   },
   {
    "q": "The coroutine parse() raises ValueError. How will the calling code with the expression x = await parse() see this exception?",
    "o": [
     "The exception will fly out of the await expression and can be caught with try/except",
     "The exception will be lost",
     "x will become None",
     "The exception will appear only when the event loop is closed"
    ],
    "e": "From the calling code's point of view, await behaves like an ordinary call: the coroutine's exception is propagated to the await point."
   },
   {
    "q": "What does await asyncio.sleep(0) do?",
    "o": [
     "Ends the program",
     "Blocks the thread forever",
     "Yields control to the event loop, giving other ready tasks a chance to run",
     "Raises an error: the time must be positive"
    ],
    "e": "A zero-length pause is a way to tell the event loop \"you may switch now\". If there are no other ready tasks, the coroutine continues immediately."
   }
  ]
 }
});
