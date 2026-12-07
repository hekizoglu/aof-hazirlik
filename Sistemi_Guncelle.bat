@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo [1/2] Yeni eklenen PDF'ler taranip sistem ve önbellek sürümleri güncelleniyor...
python guncelle_donem_sonu.py
if errorlevel 1 (
    echo [HATA] Python güncelleme adiminda hata olustu!
    pause
    exit /b 1
)
echo.
echo [2/2] Degisiklikler GitHub'a gönderiliyor (Canli site güncelleniyor)...
git add -A
git diff --cached --quiet
if errorlevel 1 (
    git commit -m "Otomatik sistem ve soru bankasi guncellemesi"
    git -c http.sslbackend=schannel -c http.schannelCheckRevoke=false push origin main
    echo [OK] GitHub Pages canli yayini güncellendi! (~30 sn icinde yayina girer)
) else (
    echo [BILGI] Gönderilecek yeni bir degisiklik bulunamadi.
)
echo.
pause
