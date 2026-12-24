@echo off
chcp 65001 >nul
set "PROJECT_DIR=C:\Users\HOME\Desktop\FER\MotorKombat"
cd /d "%PROJECT_DIR%"

echo ========================================
echo   PUBLICANDO EN GITHUB - MotorKombat
echo ========================================

if not exist ".git" (
    echo [ERROR] Esta carpeta no esta inicializada con Git.
    echo Ejecuta primero descargar.bat
    pause >nul
    exit /b 1
)

echo Estado actual de archivos:
git status -s
echo.

set /p "MSG=Escribe el mensaje del commit (Enter = 'Actualizacion'): "
if "%MSG%"=="" set "MSG=Actualizacion"

echo.
echo [1/3] Agregando archivos...
git add .

echo [2/3] Creando commit...
git commit -m "%MSG%"

echo [3/3] Subiendo a GitHub (main)...
git push -u origin main

echo.
echo Proceso terminado. Presiona una tecla para cerrar...
pause >nul