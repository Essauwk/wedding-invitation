@echo off
cd /d "%~dp0"
if not exist node_modules (
  echo Installing dependencies...
  call npm install
)
echo Starting site at http://localhost:5173/ ...
start "" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:5173/"
call npm run dev -- --port 5173 --open false
pause
