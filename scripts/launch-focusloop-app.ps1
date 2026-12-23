<#
.SYNOPSIS
  FocusLoop Desktop App Launcher (Standalone Window + Auto Live Tracking)
.DESCRIPTION
  1. Checks if FocusLoop server is already running on localhost:3000; if not,
     starts it cleanly in the background (production build if present, else dev).
  2. Starts the live Windows active-window collector automatically so real
     screen-time data streams straight into the app without manual commands.
  3. Opens FocusLoop in a dedicated standalone desktop window (no browser tabs
     or address bar) using Microsoft Edge or Google Chrome App Mode.
#>

$ErrorActionPreference = "SilentlyContinue"
$AppDir = Split-Path -Parent $PSScriptRoot
$Port = 3000
$AppUrl = "http://localhost:$Port/dashboard"
$NodeExe = "C:\Users\Supreeth\.local\node\node-v22.14.0-win-x64\node.exe"
$CollectorScript = Join-Path $PSScriptRoot "windows-collector.ps1"

function Test-ServerUp {
  try {
    $res = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/api/device-sync" -UseBasicParsing -TimeoutSec 2
    return $res.StatusCode -eq 200
  } catch {
    return $false
  }
}

$StartedServer = $null
if (-not (Test-ServerUp)) {
  if (-not (Test-Path $NodeExe)) {
    $foundNode = Get-Command node -ErrorAction SilentlyContinue
    if ($foundNode) { $NodeExe = $foundNode.Source }
  }
  $nextBin = Join-Path $AppDir "node_modules\next\dist\bin\next"
  $hasBuild = Test-Path (Join-Path $AppDir ".next\BUILD_ID")
  $mode = if ($hasBuild) { "start" } else { "dev" }

  $StartedServer = Start-Process -FilePath $NodeExe `
    -ArgumentList "`"$nextBin`"", $mode, "-p", "$Port" `
    -WorkingDirectory $AppDir `
    -WindowStyle Hidden `
    -PassThru

  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 500
    if (Test-ServerUp) { break }
  }
}

# Start live Windows active-window collector automatically in background
$CollectorProc = Start-Process -FilePath "powershell.exe" `
  -ArgumentList "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File", "`"$CollectorScript`"" `
  -WindowStyle Hidden `
  -PassThru

# Locate Edge or Chrome to open in standalone desktop app window mode
$BrowserCandidates = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "${env:ProgramFiles}\Microsoft\Edge\Application\msedge.exe",
  "${env:ProgramFiles}\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe"
)
$BrowserExe = $BrowserCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

if ($BrowserExe) {
  $ProfileDir = Join-Path $env:LOCALAPPDATA "FocusLoopAppProfile"
  $AppProc = Start-Process -FilePath $BrowserExe `
    -ArgumentList "--app=$AppUrl", "--window-size=1280,820", "--user-data-dir=`"$ProfileDir`"", "--no-first-run" `
    -PassThru
  $AppProc.WaitForExit()
} else {
  Start-Process $AppUrl
  Read-Host "FocusLoop is running. Press Enter when you want to stop live tracking"
}

# Clean up background collector (and server if launched by this shortcut)
if ($CollectorProc -and -not $CollectorProc.HasExited) {
  Stop-Process -Id $CollectorProc.Id -Force -ErrorAction SilentlyContinue
}
if ($StartedServer -and -not $StartedServer.HasExited) {
  Stop-Process -Id $StartedServer.Id -Force -ErrorAction SilentlyContinue
}
