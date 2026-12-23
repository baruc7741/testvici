@echo off
setlocal
cd /d "%~dp0"
node vicio-local.cjs detener
if errorlevel 1 pause
