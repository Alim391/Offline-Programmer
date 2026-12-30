"""Checks the start scripts on the current system. Run on a clean machine (CI): it writes to the home folder.

    python3 tools/test_launcher.py
"""
import http.client
import http.server
import io
import json
import os
import plistlib
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
import zipfile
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

# A slow name lookup (seen on macOS) must not delay the start.
real_getfqdn, socket.getfqdn = socket.getfqdn, lambda *a: time.sleep(20) or "slow"
threading.Thread(target=launcher.serve, daemon=True).start()
assert launcher.wait_for(True, 5)
socket.getfqdn = real_getfqdn
launcher.stop_server()
step("slow name lookup does not delay the start")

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

# Updates: a local copy of GitHub publishes a newer version, then a broken archive.
def github(info, archive):
    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            body = info if self.path == "/info" else archive
            self.send_response(200)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args):
            pass
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    launcher.UPDATE_INFO = "http://127.0.0.1:%d/info" % s.server_port
    launcher.UPDATE_ZIP = "http://127.0.0.1:%d/zip" % s.server_port


def ask(action):
    c = http.client.HTTPConnection("localhost", launcher.PORT, timeout=60)
    c.request("POST", launcher.API + action, headers={launcher.HEADER: "1"})
    r = c.getresponse()
    return r.status, json.loads(r.read())


buf = io.BytesIO()
with zipfile.ZipFile(buf, "w") as z:
    for item in launcher.APP_ITEMS:
        for f in ([p for p in (ROOT / item).rglob("*") if p.is_file()] if (ROOT / item).is_dir() else [ROOT / item]):
            z.write(f, "repo-main/" + f.relative_to(ROOT).as_posix())
info = json.dumps({"version": "99.0.0", "notes": "новое"}).encode("utf-8")
good = io.BytesIO()
with zipfile.ZipFile(buf) as a, zipfile.ZipFile(good, "w") as b:
    for n in a.namelist():
        b.writestr(n, info if n == "repo-main/version.json" else a.read(n))

threading.Thread(target=launcher.serve, daemon=True).start()
assert launcher.wait_for(True)
before = launcher.version(launcher.APP)
github(info, good.getvalue()[:-5000])
assert ask("check-update") == (200, {"version": "99.0.0", "notes": "новое"})
assert ask("install-update")[0] == 502
assert launcher.version(launcher.APP) == before and (launcher.APP / "index.html").is_file()
step("broken download leaves the old version")
github(info, good.getvalue())
assert ask("install-update") == (200, {"version": "99.0.0"})
with urllib.request.urlopen(launcher.URL + "version.json") as r:
    assert json.loads(r.read().decode("utf-8"))["version"] == "99.0.0"
assert sorted(p.name for p in launcher.APP.iterdir()) == sorted(launcher.APP_ITEMS)
assert not [p for p in launcher.HOME.iterdir() if p.name.startswith(("update", "app."))]
step("update is downloaded and installed")
launcher.install()
assert launcher.version(launcher.APP) == (99, 0, 0)
step("an older downloaded folder does not undo the update")
launcher.UPDATE_INFO = "https://raw.githubusercontent.com/alim391/offline-programmer/main/version.json"
assert ask("check-update")[0] == 200
step("the real update address answers")
launcher.stop_server()

# The server must stop by itself when nobody uses it.
launcher.IDLE_SECONDS = 6
t = time.monotonic()
launcher.serve()
assert 5 < time.monotonic() - t < 30
step("idle server stops by itself")
