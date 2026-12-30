"""Checks the start scripts on the current system. Run on a clean machine (CI): it writes to the home folder.

    python3 tools/test_launcher.py
"""
import os
import plistlib
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import launcher  # noqa: E402


def step(text):
    print("ok:", text, flush=True)


def run_start(*args):
    """Runs the start script like a user does; it must return instead of holding the terminal."""
    cmd = ["cmd", "/c", str(ROOT / "start.bat")] if sys.platform == "win32" else ["sh", str(ROOT / "start.sh")]
    env = dict(os.environ, BROWSER="true")  # do not open a real browser on Linux
    t = time.monotonic()
    # Output goes to a file: a pipe would stay open if the server had inherited it.
    with tempfile.TemporaryFile() as out:
        code = subprocess.run(cmd + list(args), env=env, stdin=subprocess.DEVNULL, stdout=out, stderr=out, timeout=120).returncode
        out.seek(0)
        print(out.read().decode("utf-8", "replace"))
    assert code == 0, code
    return time.monotonic() - t


def shortcut_path():
    if sys.platform == "win32":
        d = subprocess.check_output(["powershell", "-NoProfile", "-Command", "[Environment]::GetFolderPath('Desktop')"])
        return Path(d.decode().strip()) / "Offline Programmer.lnk"
    if sys.platform == "darwin":
        return Path.home() / "Desktop" / "Offline Programmer.app"
    return Path.home() / "Desktop" / "offline-programmer.desktop"


def open_shortcut(path):
    if sys.platform == "win32":
        os.startfile(str(path))
    elif sys.platform == "darwin":
        subprocess.run(["open", str(path)], check=True)
    else:
        line = [x for x in path.read_text(encoding="utf-8").splitlines() if x.startswith("Exec=")][0]
        subprocess.run(line[5:], shell=True, check=True, env=dict(os.environ, BROWSER="true"))


(Path.home() / "Desktop").mkdir(exist_ok=True)
assert launcher.call("ping") is None, "port 8080 must be free"

print("first launch took %.1f s" % run_start())
assert launcher.call("ping") is True
step("script finished and the server runs in the background")

with urllib.request.urlopen(launcher.URL + "js/app.js") as r:
    assert r.headers["Content-Type"].startswith("text/javascript") and r.read() == (ROOT / "js/app.js").read_bytes()
step("files are served")

link = shortcut_path()
assert link.exists(), link
if sys.platform == "darwin":
    subprocess.run(["plutil", "-lint", str(link / "Contents/Info.plist")], check=True)
    assert plistlib.loads((link / "Contents/Info.plist").read_bytes())["CFBundleExecutable"] == "launch"
step("shortcut created: %s" % link)

launcher.stop_server()
assert launcher.call("ping") is None
step("server stops")

open_shortcut(link)
assert launcher.wait_for(True, 60)
step("shortcut starts the app")

if sys.platform == "win32":
    link.unlink()
    run_start()
    assert not link.exists()
    step("deleted shortcut does not come back")
    run_start("--shortcut")
    assert link.exists()
    step("--shortcut restores it")
launcher.stop_server()

# The server must stop by itself when nobody uses it.
launcher.IDLE_SECONDS = 6
t = time.monotonic()
launcher.serve()
assert 5 < time.monotonic() - t < 30
step("idle server stops by itself")
