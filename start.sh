#!/bin/sh
# Starts the app in the background, then closes this terminal window (macOS Terminal).
cd "$(dirname "$0")" || exit 1
if ! command -v python3 >/dev/null 2>&1; then
  echo "Нужен Python 3 / Python 3 is required: https://www.python.org/downloads/"
  exit 1
fi
python3 launcher.py "$@" || exit 1

# Only the window this script runs in is closed, and only if it has no other tabs.
if [ "$TERM_PROGRAM" = "Apple_Terminal" ] && TTY_NAME=$(tty); then
  python3 - "$TTY_NAME" <<'PY'
import subprocess, sys
script = '''on run a
delay 1
tell application "Terminal"
repeat with w in (every window)
try
if (count of tabs of w) is 1 and (tty of tab 1 of w) is (item 1 of a) then
close w
return
end if
end try
end repeat
end tell
end run'''
# A separate session: Terminal does not count it as a running program and does not ask to confirm.
subprocess.Popen(["osascript", "-e", script, sys.argv[1]], start_new_session=True,
                 stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
PY
fi
