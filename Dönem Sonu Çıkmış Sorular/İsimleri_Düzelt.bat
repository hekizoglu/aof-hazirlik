@echo off
chcp 65001 >nul
cd /d "%~dp0"
python isimleri_duzelt.py
echo.
pause

