@echo off
rem Starts the app in the background; this window closes by itself.
cd /d "%~dp0"
set "PY="
py -3 -c "import sys" >nul 2>nul && set "PY=py -3"
if not defined PY python -c "import sys" >nul 2>nul && set "PY=python"
if not defined PY goto nopython
%PY% launcher.py %*
exit

:nopython
chcp 65001 >nul
echo Нужен Python 3 / Python 3 is required: https://www.python.org/downloads/
pause
