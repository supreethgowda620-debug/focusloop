$AppDir = Split-Path -Parent $PSScriptRoot
$Launcher = Join-Path $PSScriptRoot "launch-focusloop-app.ps1"
$IconPath = Join-Path $AppDir "public\icons\focusloop.ico"
$Desktop = [Environment]::GetFolderPath("Desktop")
$ShortcutPath = Join-Path $Desktop "FocusLoop.lnk"

$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = "powershell.exe"
$Shortcut.Arguments = "-ExecutionPolicy Bypass -WindowStyle Hidden -File `"$Launcher`""
$Shortcut.WorkingDirectory = $AppDir
$Shortcut.IconLocation = $IconPath
$Shortcut.Description = "FocusLoop — Intelligent Student Focus & Distraction Recovery App"
$Shortcut.Save()

Write-Host "Created Desktop shortcut: $ShortcutPath" -ForegroundColor Cyan
