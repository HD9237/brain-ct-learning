@echo off
cd /d "%~dp0"
py -3.12 -m venv .venv
if errorlevel 1 py -3.11 -m venv .venv
if errorlevel 1 (
  echo Install Python 3.12 with the Python launcher from python.org, then retry.
  pause
  exit /b 1
)
.venv\Scripts\python.exe -m pip install -r requirements.txt
if errorlevel 1 (
  echo Installation failed. Check network access and retry.
  pause
  exit /b 1
)
echo Setup complete. Run start.bat.
pause
