@echo off
title NeonWave Music Player
cd /d "%~dp0"

echo ============================================
echo   NeonWave Music Player - Quick Launcher
echo ============================================

if not exist ".venv" (
    echo [1/4] Creating Python virtual environment...
    python -m venv .venv
)

call .venv\Scripts\activate.bat

echo [2/4] Installing/verifying Python dependencies...
pip install -q -r requirements.txt

if not exist "frontend\dist\index.html" (
    echo [3/4] Building React frontend...
    pushd frontend
    call npm install
    if errorlevel 1 (
        popd
        echo ERROR: npm install failed!
        pause
        exit /b 1
    )
    call npm run build
    if errorlevel 1 (
        popd
        echo ERROR: npm run build failed!
        pause
        exit /b 1
    )
    popd
) else (
    echo [3/4] Frontend build detected, skipping npm build.
)

echo [4/4] Launching NeonWave Desktop...
python -m desktop.app
if errorlevel 1 (
    echo.
    echo NeonWave exited with an error. Check neonwave_error.log if present.
    pause
)
