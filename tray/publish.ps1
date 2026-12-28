# Builds the two trays as two separate programs and installs both for the current user (no admin prompt, nothing in Program Files):
#   MSClassicTray  -> %LOCALAPPDATA%\Programs\MSClassicTray\MSClassicTray.exe   (the MSClassic apps, MapleStory icon)
#   PersonalTray   -> %LOCALAPPDATA%\Programs\PersonalTray\PersonalTray.exe     (planner, resume, invoices, Splitter, compass icon)
# Each gets a Start menu shortcut (type its name in Start search) and starts with Windows. Only the look and the code base are shared.
#   .\publish.ps1             build and install both
#   .\publish.ps1 -BuildOnly  build into dist\ only
# A file built on this PC carries no "downloaded from the internet" mark, so SmartScreen does not check it.
#   .\publish.ps1 -Only personal   build and install one tray (the other keeps running)
param([switch]$BuildOnly, [ValidateSet("", "msclassic", "personal", "monoframe", "mono")][string]$Only = "")
$ErrorActionPreference = "Stop"
$here = $PSScriptRoot
$webApps = (Resolve-Path "$here\..\..").Path   # this file is web-apps\shared\tray\publish.ps1; each suite's settings live in its own repo
$cfgDirs = @{ msclassic = (Join-Path $webApps "msclassic\apps\tray"); personal = (Join-Path $webApps "personal\tray"); monoframe = (Join-Path $webApps "monoframe\tray"); mono = (Join-Path $webApps "mono-backoffice\tray") }
$programs = [Environment]::GetFolderPath("Programs")
$run = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
$sh = New-Object -ComObject WScript.Shell
$trays = @(
  @{ Name = "MSClassic Tray"; Suite = "msclassic"; Exe = "MSClassicTray"; Folder = "MSClassicTray"; Icon = "msclassic.ico"; Extra = @() },
  @{ Name = "Personal Tray"; Suite = "personal"; Exe = "PersonalTray"; Folder = "PersonalTray"; Icon = "personal.ico"; Extra = @("-p:TraySuite=personal") },
  @{ Name = "Monoframe Tray"; Suite = "monoframe"; Exe = "MonoframeTray"; Folder = "MonoframeTray"; Icon = "monoframe.ico"; Extra = @("-p:TraySuite=monoframe") },
  @{ Name = "MONO Backoffice Tray"; Suite = "mono"; Exe = "MonoBackofficeTray"; Folder = "MonoBackofficeTray"; Icon = "mono.ico"; Extra = @("-p:TraySuite=mono") }
)
foreach ($t in $trays) {
  if ($Only -and $t.Suite -ne $Only) { continue }
  # -BuildOnly builds into dist\_check: a tray that is running from dist\<suite> keeps its files locked, which used to make the copy fail with only "build failed".
  $out = Join-Path $here ($(if ($BuildOnly) { "dist\_check\" } else { "dist\" }) + $t.Suite)
  $log = Join-Path $webApps ("data\logs\tray-build-" + $t.Suite + ".log")
  New-Item -ItemType Directory -Force (Split-Path $log) | Out-Null
  dotnet publish "$here\MSClassicTray.csproj" -c Release -r win-x64 -p:Platform=x64 @($t.Extra) -o $out *> $log
  if ($LASTEXITCODE -ne 0) { throw "build failed for $($t.Name): $((Select-String -Path $log -Pattern 'error|MSB3026' | Select-Object -First 3 | ForEach-Object { $_.Line.Trim() }) -join ' | ') (full log: $log)" }
  if ($BuildOnly) { "Built: $out\$($t.Exe).exe"; continue }
  $dest = Join-Path $env:LOCALAPPDATA ("Programs\" + $t.Folder)
  $first = -not (Test-Path (Join-Path $dest ($t.Exe + ".exe")))
  foreach ($p in @(Get-Process $t.Exe -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$dest*" })) {
    # its node servers go too (with their children); browsers it opened stay
    $nodes = @(Get-CimInstance Win32_Process -Filter "ParentProcessId=$($p.Id) AND Name='node.exe'")
    Stop-Process -Id $p.Id -Force
    foreach ($n in $nodes) { if (Get-Process -Id $n.ProcessId -ErrorAction SilentlyContinue) { taskkill.exe /PID $n.ProcessId /T /F | Out-Null } }
  }
  Start-Sleep 1
  New-Item -ItemType Directory -Force $dest | Out-Null
  Copy-Item "$out\*" $dest -Recurse -Force
  Set-Content -Path (Join-Path $dest "config-dir.txt") -Value $cfgDirs[$t.Suite] -Encoding utf8
  $exe = Join-Path $dest ($t.Exe + ".exe")
  $l = $sh.CreateShortcut((Join-Path $programs ($t.Name + ".lnk")))
  $l.TargetPath = $exe; $l.Arguments = "--suite " + $t.Suite; $l.WorkingDirectory = $dest; $l.IconLocation = (Join-Path $dest ("Assets\" + $t.Icon)); $l.Description = $t.Name + ": starts and stops the local apps"; $l.Save()
  # "Start with Windows": set on the first install, refreshed while on, left off when the user switched it off
  if ($first -or $null -ne (Get-ItemProperty -Path $run -Name $t.Folder -ErrorAction SilentlyContinue)) { Set-ItemProperty -Path $run -Name ($t.Folder) -Value ('"' + $exe + '" --suite ' + $t.Suite) }
  Start-Process -FilePath $exe -ArgumentList "--suite", $t.Suite -WorkingDirectory $dest
  "Installed $($t.Name) to $dest"
}
if (-not $BuildOnly) {
  $old = Join-Path ([Environment]::GetFolderPath("Startup")) "MSClassic Tray.lnk"
  if (Test-Path $old) { Remove-Item $old -Force; "Removed the old PowerShell tray's startup shortcut." }
  "Start menu: 'MSClassic Tray', 'Personal Tray', 'Monoframe Tray' and 'MONO Backoffice Tray'. Each starts with Windows."
}
