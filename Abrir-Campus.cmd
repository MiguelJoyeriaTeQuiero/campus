@echo off
setlocal
set "TQ_LOCAL_PRODUCTION=1"
cd /d "%~dp0"
title Te Quiero - Campus de formacion
where node.exe >nul 2>nul
if errorlevel 1 goto node_missing
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22 || a===22 && b>=13 ? 0 : 1)"
if errorlevel 1 goto node_missing
if exist "node_modules\next\package.json" goto choose
echo Preparando el campus. Esta primera instalacion necesita acceso a npm.
call npm ci --no-audit --no-fund
if errorlevel 1 goto failed
:choose
echo.
echo   TE QUIERO / FORMACION
echo.
echo   1. Abrir la app de demostracion en este PC
echo   2. Abrir la demo y jugar tambien desde moviles de la misma Wi-Fi
echo   3. Abrir el campus de empresa con correo y contrasena
echo.
choice /c 123 /n /m "Selecciona 1, 2 o 3: "
if errorlevel 3 goto empresa
if errorlevel 2 goto lan
set "launch_mode=demo"
goto launch
:lan
set "launch_mode=demo:lan"
goto launch
:empresa
set "TQ_DEMO=0"
node scripts\configurar-acceso-empresa.cjs
if errorlevel 1 goto failed
set "launch_mode=start"
:launch
set "TQ_OPEN_BROWSER=1"
if not defined PORT for /f %%P in ('node scripts\available-port.cjs') do set "PORT=%%P"
call npm run %launch_mode%
if errorlevel 1 goto failed
exit /b 0
:node_missing
echo Instala Node.js 22.13 o posterior desde https://nodejs.org y vuelve a abrir este archivo.
pause
exit /b 1
:failed
echo Revisa el mensaje anterior para completar el arranque.
pause
exit /b 1

