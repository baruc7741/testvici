@echo off
cd /d "%~dp0"
node -e "require('node:sqlite');if(parseInt(process.versions.node)<24)process.exit(1)" >nul 2>&1
if errorlevel 1 (
 echo Instala Node.js 24 LTS desde https://nodejs.org/ y vuelve a abrir este archivo.
 pause
 exit /b 1
)
if not exist "node_modules\express\package.json" (
 call npm ci
 if errorlevel 1 (
  pause
  exit /b 1
 )
)
echo VICIO - Deja abierta esta ventana. Accesos del equipo en accesos.txt
start "" /b node -e "setTimeout(()=>require('child_process').exec('start http://localhost:3000'),1800)"
node server.js
pause
