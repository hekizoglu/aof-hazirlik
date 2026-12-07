@echo off
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -Command "$wsh = New-Object -ComObject WScript.Shell; foreach ($d in @(\"$HOME\Desktop\", \"$env:APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\", \"$env:APPDATA\Microsoft\Windows\Start Menu\Programs\")) { if (Test-Path $d) { Get-ChildItem -Path $d -Filter '*Chrome*.lnk' | ForEach-Object { $sc = $wsh.CreateShortcut($_.FullName); $sc.Arguments = ($sc.Arguments -replace '\s*https://hekizoglu\.github\.io/aof-hazirlik/?', '').Trim(); $sc.Save(); Write-Host '[TEMIZLENDI]' $_.FullName } } }"
echo.
pause
