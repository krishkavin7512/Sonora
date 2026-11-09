# Stops Sonora: the hidden launcher first (so it doesn't restart the bot), then the bot and its helpers.
$dir = $PSScriptRoot
$all = Get-CimInstance Win32_Process
$launchers = $all | Where-Object { $_.Name -eq 'wscript.exe' -and $_.CommandLine -and $_.CommandLine.Contains("$dir\run-hidden.vbs") }
$bots = $all | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -and $_.CommandLine.Contains("$dir\src\index.js") }
$helpers = $all | Where-Object { ($_.Name -eq 'yt-dlp.exe' -or $_.Name -eq 'ffmpeg.exe') -and $_.ExecutablePath -and $_.ExecutablePath.StartsWith("$dir\") }
foreach ($p in @($launchers) + @($bots) + @($helpers)) {
  if ($p) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
}
if ($bots) { 'Sonora stopped.' } else { 'Sonora was not running.' }
