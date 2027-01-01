#!/usr/bin/env python3
"""Runs the ```python examples of lesson text sources and reports crashes and output that the text does not show.
Usage: python3 tools/check_examples.py lesson.txt [...]    (run it with a Python that has the libraries of the course)
An example is skipped when it needs input(), a server, or a library that is not installed. Blocks of one lesson run
separately. A crash is fine when the block itself names the error (for example "# ZeroDivisionError: ...").
"""
import re, subprocess, sys, tempfile
SKIP = re.compile(r"\binput\(|app\.run\(|uvicorn\.run|serve_forever|while True|\.accept\(|smtplib|playwright|selenium|pyautogui|https?://(?!example)|^\s*>>>", re.M)
bad = ran = skipped = 0
for f in sys.argv[1:]:
    body = open(f, encoding="utf-8").read().split("\n@@TASK")[0]
    for m in re.finditer(r"^```python\n(.*?)^```", body, re.S | re.M):
        code, where = m.group(1), f"{f}:{body[:m.start()].count(chr(10)) + 1}"
        if SKIP.search(code):
            skipped += 1; continue
        with tempfile.TemporaryDirectory() as d:
            try:
                r = subprocess.run([sys.executable, "-X", "utf8", "-c", code], capture_output=True, text=True, timeout=30, cwd=d, stdin=subprocess.DEVNULL)
            except subprocess.TimeoutExpired:
                print(f"? {where}: дольше 30 секунд"); continue
        last = (r.stderr.strip().splitlines() or [""])[-1]
        if r.returncode:
            err = last.split(":")[0]
            if err in ("ModuleNotFoundError", "ImportError") and err not in code: skipped += 1; continue
            if err.split(".")[-1] not in code: bad += 1; print(f"✗ {where}: {last}")
        ran += 1
        flat = re.sub(r"\s+", "", code)
        miss = [l for l in r.stdout.splitlines() if re.sub(r"\s+", "", l) and re.sub(r"\s+", "", l) not in flat]
        if miss: bad += 1; print(f"✗ {where}: напечатано, но не показано в примере: {miss[:4]}")
print(f"примеров запущено {ran}, пропущено {skipped}, замечаний {bad}")
