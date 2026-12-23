<#
.SYNOPSIS
  FocusLoop Live Windows Active-Window Collector (Zero Dependencies)
.DESCRIPTION
  Reads ONLY the active foreground process name, window title, and idle duration
  using built-in Windows user32.dll APIs and sends elapsed seconds to your local
  FocusLoop app (http://localhost:3000/api/device-sync).
  - No keystrokes, screenshots, or passwords are ever collected.
  - Press Ctrl+C to stop anytime.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\windows-collector.ps1
#>

param(
  [string]$ApiUrl = "http://localhost:3000/api/device-sync",
  [int]$IntervalSeconds = 3,
  [int]$IdleThresholdSeconds = 180,
  [string]$SyncToken = $env:FOCUSLOOP_SYNC_TOKEN
)

$ErrorActionPreference = "SilentlyContinue"

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;

public static class FocusLoopWin32 {
  [DllImport("user32.dll")]
  public static extern IntPtr GetForegroundWindow();

  [DllImport("user32.dll")]
  public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

  [DllImport("user32.dll", CharSet = CharSet.Auto)]
  public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

  [StructLayout(LayoutKind.Sequential)]
  public struct LASTINPUTINFO {
    public uint cbSize;
    public uint dwTime;
  }

  [DllImport("user32.dll")]
  public static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);

  public static uint GetIdleSeconds() {
    LASTINPUTINFO info = new LASTINPUTINFO();
    info.cbSize = (uint)Marshal.SizeOf(info);
    if (!GetLastInputInfo(ref info)) return 0;
    uint elapsedTicks = (uint)Environment.TickCount - info.dwTime;
    return elapsedTicks / 1000;
  }
}
"@

Write-Host ""
Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "  FocusLoop Live Windows Activity Collector" -ForegroundColor White
Write-Host "  Endpoint : $ApiUrl" -ForegroundColor Gray
Write-Host "  Interval : ${IntervalSeconds}s | Idle Cutoff: ${IdleThresholdSeconds}s" -ForegroundColor Gray
Write-Host "  Privacy  : Active window title + duration only." -ForegroundColor Gray
Write-Host "  Press Ctrl+C to stop." -ForegroundColor Yellow
Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host ""

  $headers = @{ "Content-Type" = "application/json" }
if ($SyncToken) {
  $headers["x-focusloop-token"] = $SyncToken
  $headers["x-focusloop-sync-key"] = $SyncToken
}

$isCloudMode = $ApiUrl -like "*/api/wellbeing-sync*"
$accum = @{}
$lastCloudFlush = Get-Date

while ($true) {
  try {
    $idleSecs = [FocusLoopWin32]::GetIdleSeconds()
    $isIdle = $idleSecs -ge $IdleThresholdSeconds

    $hwnd = [FocusLoopWin32]::GetForegroundWindow()
    $procId = 0
    [void][FocusLoopWin32]::GetWindowThreadProcessId($hwnd, [ref]$procId)

    $proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
    $procName = if ($proc) { $proc.ProcessName } else { "Unknown" }

    $sb = New-Object System.Text.StringBuilder 512
    [void][FocusLoopWin32]::GetWindowText($hwnd, $sb, $sb.Capacity)
    $title = $sb.ToString().Trim()
    if (-not $title) { $title = $procName }

    $stamp = Get-Date -Format "HH:mm:ss"
    if ($isCloudMode) {
      if (-not $isIdle) {
        $key = $procName
        if ($accum.ContainsKey($key)) {
          $accum[$key].seconds += $IntervalSeconds
          $accum[$key].windowTitle = $title
        } else {
          $accum[$key] = @{ processName = $procName; windowTitle = $title; seconds = $IntervalSeconds }
        }
      }
      if (((Get-Date) - $lastCloudFlush).TotalSeconds -ge 60 -and $accum.Count -gt 0) {
        $appsPayload = @()
        foreach ($entry in $accum.Values) {
          if ($entry.seconds -ge 60) {
            $appsPayload += @{
              appName     = $entry.processName
              processName = $entry.processName
              windowTitle = $entry.windowTitle
              seconds     = $entry.seconds
            }
          }
        }
        if ($appsPayload.Count -gt 0) {
          $cloudBody = @{
            date   = (Get-Date -Format "yyyy-MM-dd")
            source = "windows_collector"
            apps   = $appsPayload
          } | ConvertTo-Json -Depth 4 -Compress
          $resp = Invoke-RestMethod -Uri $ApiUrl -Method Post -Headers $headers -Body $cloudBody -TimeoutSec 10
          Write-Host "[$stamp] CLOUD SYNC -> $($resp.synced_count) app(s) pushed to Supabase!" -ForegroundColor Green
        }
        $lastCloudFlush = Get-Date
      } else {
        Write-Host "[$stamp] Tracking: $procName (+${IntervalSeconds}s, cloud sync every 60s)" -ForegroundColor DarkCyan
      }
    } else {
      $payload = @{
        processName     = $procName
        windowTitle     = $title
        durationSeconds = $IntervalSeconds
        isIdle          = [bool]$isIdle
        timestamp       = (Get-Date).ToUniversalTime().ToString("o")
      } | ConvertTo-Json -Compress

      $res = Invoke-RestMethod -Uri $ApiUrl -Method Post -Headers $headers -Body $payload -TimeoutSec 4
      $state = if ($isIdle) { "IDLE" } else { "$($res.activeApp) [$($res.activeCategory)]" }
      Write-Host "[$stamp] $state (+${IntervalSeconds}s)" -ForegroundColor DarkCyan
    }
  } catch {
    $stamp = Get-Date -Format "HH:mm:ss"
    Write-Host "[$stamp] Waiting for FocusLoop server at $ApiUrl..." -ForegroundColor DarkYellow
  }

  Start-Sleep -Seconds $IntervalSeconds
}
