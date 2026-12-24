@echo off
chcp 65001 >nul
set "REPO_URL=https://github.com/FerKnight/MotorKombat.git"
set "PROJECT_DIR=C:\Users\HOME\Desktop\FER\MotorKombat"

echo ========================================
echo   DESCARGANDO DESDE GITHUB - MotorKombat
echo ========================================

if not exist "%PROJECT_DIR%" (
    mkdir "%PROJECT_DIR%"
)

cd /d "%PROJECT_DIR%"

if not exist ".git" (
    echo [1/2] Primera descarga: inicializando repositorio...
    git init
    git remote add origin "%REPO_URL%"
    git branch -M main
    echo [2/2] Trayendo archivos de GitHub...
    git pull origin main --allow-unrelated-histories
) else (
    echo Actualizando cambios desde GitHub...
    git fetch origin
    git pull origin main
)

echo.
echo Listo. Presiona una tecla para cerrar...
pause >nul