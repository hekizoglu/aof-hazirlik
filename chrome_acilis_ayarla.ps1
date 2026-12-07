$url = "https://hekizoglu.github.io/aof-hazirlik/"
$wsh = New-Object -ComObject WScript.Shell
$dirs = @(
  "$HOME\Desktop",
  "$env:APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar",
  "$env:APPDATA\Microsoft\Windows\Start Menu\Programs"
)

foreach ($d in $dirs) {
  if (Test-Path $d) {
    Get-ChildItem -Path $d -Filter "*Chrome*.lnk" -ErrorAction SilentlyContinue | ForEach-Object {
      $sc = $wsh.CreateShortcut($_.FullName)
      $oldArgs = $sc.Arguments
      if ($oldArgs -notmatch "hekizoglu\.github\.io/aof-hazirlik") {
        $sc.Arguments = ($oldArgs + " " + $url).Trim()
        $sc.Save()
        Write-Host "[GUNCELLENDI] $($_.FullName) -> Args: $($sc.Arguments)"
      } else {
        Write-Host "[ZATEN EKLİ] $($_.FullName) -> Args: $($sc.Arguments)"
      }
    }
  }
}

