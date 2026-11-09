# Downloads yt-dlp (the tool that fetches the audio) from its official GitHub releases into bin\.
# After this, the bot updates yt-dlp by itself every time it starts.
#   powershell -ExecutionPolicy Bypass -File scripts\get-yt-dlp.ps1
# macOS / Linux: download https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp to bin/yt-dlp
# and run `chmod +x bin/yt-dlp`.
$bin = Join-Path (Split-Path $PSScriptRoot -Parent) 'bin'
New-Item -ItemType Directory -Force $bin | Out-Null
$exe = Join-Path $bin 'yt-dlp.exe'
Invoke-WebRequest -Uri 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe' -OutFile $exe -UseBasicParsing
"yt-dlp $(& $exe --version) saved to $exe"
