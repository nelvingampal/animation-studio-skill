@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 20 or later is required. Install Node.js from https://nodejs.org and run this installer again.
  pause
  exit /b 1
)
node scripts\install-local.mjs
if errorlevel 1 pause
