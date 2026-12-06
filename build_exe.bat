@echo off
title Build NeonWave.exe
cd /d "%~dp0"

call .venv\Scripts\activate.bat
pip install -q pyinstaller

echo Building frontend production bundle...
pushd frontend
call npm install
call npm run build
popd

echo Packaging NeonWave.exe with PyInstaller...
pyinstaller --noconfirm --clean desktop\neonwave.spec

echo.
echo Build complete! Find your executable at: dist\NeonWave.exe
pause
