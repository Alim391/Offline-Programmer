"""Starts Offline Programmer without keeping a terminal open.

What a normal launch does:
  1. copies the app into ~/.offline-programmer/app, so it keeps working after the
     downloaded folder is moved or deleted;
  2. on the first launch puts a shortcut on the desktop (macOS, Windows, Linux);
  3. starts the local server in the background and opens the browser;
  4. exits. The server stops by itself when no app page has been open for IDLE_SECONDS.

Options:  --shortcut  create the desktop shortcut again
          --stop      stop the background server
Only the Python standard library is used (Python 3.7+).
"""
import http.client
import http.server
import json
import os
import shutil
import subprocess
import sys
import threading
import time
import webbrowser
from pathlib import Path

NAME = "Offline Programmer"
# The learner's progress lives in the browser database of http://localhost:8080.
# Another host name or port would look like lost progress, so both are fixed.
PORT = 8080
URL = "http://localhost:%d/" % PORT
IDLE_SECONDS = 300
API = "/__op/"
HEADER = "X-Offline-Programmer"

SRC = Path(__file__).resolve().parent
HOME = Path.home() / ".offline-programmer"
APP = HOME / "app"
STATE = HOME / "state.json"
APP_ITEMS = ["index.html", "manifest.json", "sw.js", "version.json", "launcher.py",
             "content", "css", "icons", "js", "vendor"]


# ---------- messages ----------

def message(text):
    """Show a message even when there is no terminal (launch from the shortcut)."""
    if sys.stderr:
        print(text, file=sys.stderr)
    try:
        if sys.platform == "win32":
            import ctypes
            ctypes.windll.user32.MessageBoxW(None, text, NAME, 0x40)
        elif sys.platform == "darwin":
            script = 'on run a\ndisplay dialog (item 1 of a) with title (item 2 of a) buttons {"OK"} default button 1\nend run'
            subprocess.run(["osascript", "-e", script, text, NAME], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        elif shutil.which("notify-send"):
            subprocess.run(["notify-send", NAME, text])
    except Exception:
        pass


# ---------- state ----------

def read_state():
    try:
        return json.loads(STATE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def write_state(state):
    HOME.mkdir(parents=True, exist_ok=True)
    STATE.write_text(json.dumps(state), encoding="utf-8")


# ---------- installing into the home folder ----------

def version(folder):
    try:
        text = json.loads((folder / "version.json").read_text(encoding="utf-8"))["version"]
        return tuple(int(n) for n in text.split("."))
    except (OSError, ValueError, KeyError):
        return ()


def fingerprint(folder):
    out = []
    for item in APP_ITEMS:
        p = folder / item
        for f in sorted(p.rglob("*")) if p.is_dir() else [p]:
            if f.is_file():
                st = f.stat()
                out.append([f.relative_to(folder).as_posix(), st.st_size, int(st.st_mtime)])
    return out


def install():
    """Copy the app from the downloaded folder when it is new or changed."""
    if SRC == APP.resolve() or version(SRC) < version(APP):
        return
    state = read_state()
    mark = fingerprint(SRC)
    if state.get("source") == mark and (APP / "index.html").is_file():
        return
    print("Offline Programmer: копирую файлы приложения / copying app files...")
    stop_server()  # Windows cannot replace files of a running server
    new, old = HOME / "app.new", HOME / "app.old"
    for d in (new, old):
        shutil.rmtree(d, ignore_errors=True)
    new.mkdir(parents=True)
    for item in APP_ITEMS:
        # copyfile copies only the data, without the macOS "downloaded from the internet" mark
        if (SRC / item).is_dir():
            shutil.copytree(SRC / item, new / item, copy_function=shutil.copyfile)
        else:
            shutil.copyfile(SRC / item, new / item)
    if APP.exists():
        APP.rename(old)
    new.rename(APP)
    shutil.rmtree(old, ignore_errors=True)
    state["source"] = mark
    write_state(state)


# ---------- desktop shortcut ----------

def background_python():
    """On Windows pythonw.exe runs without a console window."""
    exe = Path(sys.executable)
    if sys.platform == "win32":
        w = exe.with_name("pythonw.exe")
        if w.exists():
            return str(w)
    return str(exe)


def shortcut_windows():
    script = (
        "$ErrorActionPreference='Stop';"
        "$d=[Environment]::GetFolderPath('Desktop');"
        "$s=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $d ($env:OP_NAME+'.lnk')));"
        "$s.TargetPath=$env:OP_EXE;"
        "$s.Arguments='\"'+$env:OP_SCRIPT+'\"';"
        "$s.WorkingDirectory=$env:OP_DIR;"
        "$s.IconLocation=$env:OP_ICON;"
        "$s.Save()"
    )
    env = dict(os.environ, OP_NAME=NAME, OP_EXE=background_python(), OP_SCRIPT=str(APP / "launcher.py"),
               OP_DIR=str(HOME), OP_ICON=str(APP / "icons" / "icon.ico"))
    subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", script], env=env, check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=0x08000000)  # CREATE_NO_WINDOW


def sh_quote(s):
    return "'" + str(s).replace("'", "'\\''") + "'"


def shortcut_macos():
    import plistlib
    script = (
        "#!/bin/sh\n"
        "for p in %s /opt/homebrew/bin/python3 /usr/local/bin/python3 /usr/bin/python3; do\n"
        '  [ -x "$p" ] && exec "$p" %s\n'
        "done\n"
        "osascript -e 'display dialog \"Python 3 not found / Python 3 не найден\" buttons {\"OK\"}'\n"
    ) % (sh_quote(sys.executable), sh_quote(APP / "launcher.py"))
    info = {
        "CFBundleName": NAME, "CFBundleDisplayName": NAME, "CFBundleIdentifier": "local.offline-programmer.launcher",
        "CFBundlePackageType": "APPL", "CFBundleExecutable": "launch", "CFBundleIconFile": "icon",
        "CFBundleShortVersionString": ".".join(map(str, version(APP))) or "1.0",
        "LSUIElement": True,  # it only starts the server, so no Dock icon
        "LSArchitecturePriority": ["arm64", "x86_64"],  # otherwise Apple silicon may ask for Rosetta
    }
    error = None
    for folder in (Path.home() / "Desktop", Path.home() / "Applications"):
        bundle = folder / (NAME + ".app")
        try:
            (bundle / "Contents" / "MacOS").mkdir(parents=True, exist_ok=True)
            (bundle / "Contents" / "Resources").mkdir(exist_ok=True)
            with open(bundle / "Contents" / "Info.plist", "wb") as f:
                plistlib.dump(info, f)
            exe = bundle / "Contents" / "MacOS" / "launch"
            exe.write_text(script, encoding="utf-8")
            exe.chmod(0o755)
            shutil.copyfile(APP / "icons" / "icon.icns", bundle / "Contents" / "Resources" / "icon.icns")
            os.utime(bundle)  # Finder re-reads the icon
            return
        except OSError as e:  # e.g. macOS access to the Desktop was refused
            error = e
    raise error


def shortcut_linux():
    def q(s):  # quoting rules of the Exec key
        s = str(s)
        for c in '\\"`$':
            s = s.replace(c, "\\" + c)
        return '"' + s.replace("\\", "\\\\").replace("%", "%%") + '"'
    text = ("[Desktop Entry]\nType=Application\nName=%s\nExec=%s %s\nIcon=%s\nTerminal=false\nCategories=Education;\n"
            % (NAME, q(sys.executable), q(APP / "launcher.py"), APP / "icons" / "icon-512.png"))
    desktop = Path.home() / "Desktop"
    if shutil.which("xdg-user-dir"):
        out = subprocess.run(["xdg-user-dir", "DESKTOP"], stdout=subprocess.PIPE).stdout.decode().strip()
        if out and Path(out) != Path.home():
            desktop = Path(out)
    menu = Path.home() / ".local" / "share" / "applications"
    menu.mkdir(parents=True, exist_ok=True)
    for folder in (menu, desktop):
        if not folder.is_dir():
            continue
        f = folder / "offline-programmer.desktop"
        f.write_text(text, encoding="utf-8")
        f.chmod(0o755)
        if folder == desktop and shutil.which("gio"):
            subprocess.run(["gio", "set", str(f), "metadata::trusted", "true"],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def make_shortcut(force=False):
    """Created once: if the user deletes the shortcut later, it does not come back."""
    state = read_state()
    if state.get("shortcut") and not force:
        return
    try:
        {"win32": shortcut_windows, "darwin": shortcut_macos}.get(sys.platform, shortcut_linux)()
    except Exception as e:  # the app must start even without a shortcut; the next launch tries again
        if sys.stderr:
            print("Не удалось создать ярлык / Could not create the shortcut:", e, file=sys.stderr)
        return
    state["shortcut"] = True
    write_state(state)


# ---------- server ----------

class Handler(http.server.SimpleHTTPRequestHandler):
    # Set explicitly: on Windows the types otherwise come from the registry and can be wrong.
    extensions_map = dict(http.server.SimpleHTTPRequestHandler.extensions_map, **{
        ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".json": "application/json",
        ".svg": "image/svg+xml", ".wasm": "application/wasm", ".png": "image/png"})

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(APP), **kwargs)

    def parse_request(self):
        self.server.last_seen = time.monotonic()
        return super().parse_request()

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_POST(self):
        # The custom header keeps other websites from calling this: browsers block it cross-origin.
        if not self.path.startswith(API) or not self.headers.get(HEADER):
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Length", "2")
        self.end_headers()
        self.wfile.write(b"ok")
        if self.path == API + "stop":
            threading.Thread(target=self.server.shutdown, daemon=True).start()

    def log_message(self, *args):  # there is no terminal to write to
        pass


class Server(http.server.ThreadingHTTPServer):
    daemon_threads = True
    # On Windows this flag would let two servers share the port.
    allow_reuse_address = sys.platform != "win32"
    last_seen = 0.0


def serve():
    try:
        server = Server(("127.0.0.1", PORT), Handler)
    except OSError:
        return  # another launch was faster
    server.last_seen = time.monotonic()

    def watch():
        while time.monotonic() - server.last_seen < IDLE_SECONDS:
            time.sleep(5)
        server.shutdown()
    threading.Thread(target=watch, daemon=True).start()
    server.serve_forever()
    server.server_close()


def call(action):
    """True: our server answered. False: another program holds the port. None: the port is free."""
    result = None
    for host in ("127.0.0.1", "::1"):
        c = http.client.HTTPConnection(host, PORT, timeout=3)
        try:
            c.request("POST", API + action, headers={HEADER: "1"})
            if c.getresponse().status == 200:
                return True
            result = False
        except ConnectionRefusedError:
            pass
        except (OSError, http.client.HTTPException) as e:
            # No IPv6 on this computer is not a busy port. On Windows a free port can time out.
            if host == "127.0.0.1" and not (sys.platform == "win32" and isinstance(e, OSError)):
                result = False
        finally:
            c.close()
    return result


def wait_for(value, seconds=10):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        if call("ping") is value:
            return True
        time.sleep(0.2)
    return False


def stop_server():
    if call("stop"):
        wait_for(None)


def start_server():
    options = {}
    if sys.platform == "win32":
        options["creationflags"] = 0x08000000 | 0x00000200  # CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP
    else:
        options["start_new_session"] = True  # survives closing the terminal
    subprocess.Popen([background_python(), str(APP / "launcher.py"), "--serve"], cwd=str(HOME),
                     stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **options)
    return wait_for(True)


def main():
    args = sys.argv[1:]
    if "--serve" in args:
        return serve()
    if "--stop" in args:
        return stop_server()
    install()
    make_shortcut(force="--shortcut" in args)
    status = call("ping")
    if status is False:
        message("Порт %d занят. Закройте старое окно терминала с Offline Programmer и запустите приложение снова.\n\n"
                "Port %d is busy. Close the old Offline Programmer terminal window and start the app again." % (PORT, PORT))
        return 1
    if status is None and not start_server():
        message("Не удалось запустить приложение. Попробуйте ещё раз.\n\nCould not start the app. Please try again.")
        return 1
    webbrowser.open(URL)
    return 0


if __name__ == "__main__":
    sys.exit(main())
