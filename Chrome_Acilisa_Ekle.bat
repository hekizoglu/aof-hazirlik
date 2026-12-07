@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Google Chrome kisayollarina (Masaustu + Gorev Cubugu) AOF Hazirlik Merkezi ekleniyor...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0chrome_acilis_ayarla.ps1"
echo.
pause
