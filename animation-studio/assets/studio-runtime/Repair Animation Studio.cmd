@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is required. Ask the Animation Studio skill to install it.
  pause
  exit /b 1
)
node scripts\start-local.mjs --repair
if errorlevel 1 pause
