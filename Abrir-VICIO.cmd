@echo off
setlocal
cd /d "%~dp0"
node -e "require('node:sqlite');if(parseInt(process.versions.node)<24)process.exit(1)" >nul 2>&1
if errorlevel 1 (
 echo Instala Node.js 24 LTS desde https://nodejs.org/ y vuelve a abrir este archivo.
 pause
 exit /b 1
)
if not exist "node_modules\express\package.json" (
 echo Instalando dependencias por primera vez...
 call npm ci
 if errorlevel 1 (
  pause
  exit /b 1
 )
)
node vicio-local.cjs abrir
if errorlevel 1 (
 pause
 exit /b 1
)
if /i not "%~1"=="auto" start "" "http://localhost:3000"
