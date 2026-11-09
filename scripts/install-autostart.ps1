# Makes the bot start by itself (hidden) the moment you sign in to Windows, and puts "Start" and "Stop"
# shortcuts on your Desktop. Run it again whenever you move the bot's folder; it updates everything in place.
#
#   powershell -ExecutionPolicy Bypass -File scripts\install-autostart.ps1              # install
#   powershell -ExecutionPolicy Bypass -File scripts\install-autostart.ps1 -Remove      # undo
#
# -Name sets the task and shortcut names (default "Sonora"). Uses a scheduled task rather than the Startup
# folder, because Windows delays Startup-folder programs by a minute or more after you sign in.
param(
  [string]$Name = 'Sonora',
  [switch]$NoShortcuts,
  [switch]$Remove
)
$dir = Split-Path $PSScriptRoot -Parent
$vbs = Join-Path $dir 'run-hidden.vbs'
$wscript = "$env:SystemRoot\System32\wscript.exe"
$desktop = [Environment]::GetFolderPath('Desktop')
$startLink = Join-Path $desktop "Start $Name.lnk"
$stopLink = Join-Path $desktop "Stop $Name.lnk"

if ($Remove) {
  Unregister-ScheduledTask -TaskName $Name -Confirm:$false -ErrorAction SilentlyContinue
  Remove-Item $startLink, $stopLink -ErrorAction SilentlyContinue
  "Removed the '$Name' scheduled task and its Desktop shortcuts. Run stop.bat if the bot is still running."
  return
}

$user = "$env:USERDOMAIN\$env:USERNAME"
$action = New-ScheduledTaskAction -Execute $wscript -Argument "`"$vbs`"" -WorkingDirectory $dir
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
# No time limit (Windows' default stops tasks after 3 days), and keep running on battery (laptops).
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew -StartWhenAvailable
Register-ScheduledTask -TaskName $Name -Description "Starts the $Name Discord music bot (hidden) as soon as you sign in." `
  -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
"Scheduled task '$Name' starts $vbs when you sign in."

if (-not $NoShortcuts) {
  $ws = New-Object -ComObject WScript.Shell
  $link = $ws.CreateShortcut($startLink)
  $link.TargetPath = $wscript
  $link.Arguments = "`"$vbs`""
  $link.WorkingDirectory = $dir
  $link.IconLocation = "$env:ProgramFiles\nodejs\node.exe,0"
  $link.Description = "Start $Name (runs in the background)"
  $link.Save()
  $link = $ws.CreateShortcut($stopLink)
  $link.TargetPath = Join-Path $dir 'stop.bat'
  $link.WorkingDirectory = $dir
  $link.IconLocation = "$env:SystemRoot\System32\shell32.dll,27"
  $link.Description = "Stop $Name"
  $link.Save()
  "Desktop shortcuts: 'Start $Name' and 'Stop $Name'."
}
