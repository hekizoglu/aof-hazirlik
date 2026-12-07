@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Yeni eklenen PDF'ler taranip sistem guncelleniyor...
python guncelle_donem_sonu.py
echo.
pause

