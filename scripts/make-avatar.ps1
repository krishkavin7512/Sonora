# Draws the bot's profile picture (1024x1024): a vinyl record with an orange label and a letter on it,
# on a warm gradient. Uses Windows' built-in graphics, so nothing extra is needed.
# Run:  powershell -ExecutionPolicy Bypass -File scripts\make-avatar.ps1 [-Letter S] [-Out assets\avatar.png]
param(
  [string]$Letter = 'S',
  [string]$Out = ''
)
Add-Type -AssemblyName System.Drawing
$size = 1024
$c = $size / 2
$out = if ($Out) { $Out } else { Join-Path (Split-Path $PSScriptRoot -Parent) 'assets\avatar.png' }
New-Item -ItemType Directory -Force (Split-Path $out) | Out-Null

$bmp = New-Object System.Drawing.Bitmap $size, $size
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'
$g.InterpolationMode = 'HighQualityBicubic'
$g.TextRenderingHint = 'AntiAliasGridFit'
function Color($a, $r, $gg, $b) { [System.Drawing.Color]::FromArgb($a, $r, $gg, $b) }
function Circle($x, $y, $r) { New-Object System.Drawing.RectangleF ($x - $r), ($y - $r), (2 * $r), (2 * $r) }

# Background: warm orange -> deep crimson, with a soft glow behind the record.
$bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush (New-Object System.Drawing.Point 0, 0), (New-Object System.Drawing.Point $size, $size), (Color 255 255 140 40), (Color 255 120 10 60)
$g.FillRectangle($bg, 0, 0, $size, $size)
$glowPath = New-Object System.Drawing.Drawing2D.GraphicsPath
$glowPath.AddEllipse((Circle $c $c 470))
$glow = New-Object System.Drawing.Drawing2D.PathGradientBrush $glowPath
$glow.CenterColor = Color 120 255 210 120
$glow.SurroundColors = @(Color 0 255 210 120)
$g.FillPath($glow, $glowPath)

# Shadow, then the record itself.
$g.FillEllipse((New-Object System.Drawing.SolidBrush (Color 90 40 0 20)), (Circle ($c + 14) ($c + 22) 372))
$discPath = New-Object System.Drawing.Drawing2D.GraphicsPath
$discPath.AddEllipse((Circle $c $c 370))
$disc = New-Object System.Drawing.Drawing2D.PathGradientBrush $discPath
$disc.CenterColor = Color 255 38 38 44
$disc.SurroundColors = @(Color 255 12 12 16)
$g.FillPath($disc, $discPath)

# Grooves.
for ($r = 160; $r -le 355; $r += 13) {
  $alpha = if (($r / 13) % 3 -eq 0) { 34 } else { 18 }
  $g.DrawEllipse((New-Object System.Drawing.Pen (Color $alpha 255 255 255), 2), (Circle $c $c $r))
}
# Light reflections across the grooves.
function Pie($brush, $r, $start, $sweep) { $g.FillPie($brush, [single]($c - $r), [single]($c - $r), [single](2 * $r), [single](2 * $r), [single]$start, [single]$sweep) }
$shine = New-Object System.Drawing.SolidBrush (Color 30 255 255 255)
$faint = New-Object System.Drawing.SolidBrush (Color 16 255 255 255)
Pie $shine 365 300 28
Pie $shine 365 120 28
Pie $faint 365 330 12
Pie $faint 365 150 12
$g.DrawEllipse((New-Object System.Drawing.Pen (Color 70 255 255 255), 3), (Circle $c $c 369))

# Orange label with a white "K".
$labelPath = New-Object System.Drawing.Drawing2D.GraphicsPath
$labelPath.AddEllipse((Circle $c $c 148))
$label = New-Object System.Drawing.Drawing2D.PathGradientBrush $labelPath
$label.CenterPoint = New-Object System.Drawing.PointF ($c - 40), ($c - 50)
$label.CenterColor = Color 255 255 170 60
$label.SurroundColors = @(Color 255 232 89 12)
$g.FillPath($label, $labelPath)
$g.DrawEllipse((New-Object System.Drawing.Pen (Color 255 255 220 160), 4), (Circle $c $c 148))
$g.DrawEllipse((New-Object System.Drawing.Pen (Color 90 120 30 0), 3), (Circle $c $c 118))

$font = New-Object System.Drawing.Font 'Segoe UI Black', 150, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$fmt = New-Object System.Drawing.StringFormat
$fmt.Alignment = 'Center'
$fmt.LineAlignment = 'Center'
$box = New-Object System.Drawing.RectangleF ($c - 150), ($c - 150 + 6), 300, 300
$g.DrawString($Letter, $font, (New-Object System.Drawing.SolidBrush (Color 110 110 25 0)), (New-Object System.Drawing.RectangleF ($box.X + 5), ($box.Y + 7), 300, 300), $fmt)
$g.DrawString($Letter, $font, [System.Drawing.Brushes]::White, $box, $fmt)

$g.Dispose()
$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
"saved $out ($([math]::Round((Get-Item $out).Length / 1KB)) KB)"
