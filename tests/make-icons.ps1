# Génère les icônes PWA et l'écran de démarrage à partir des vrais logos du mobile.
# Source : D:\Alvine\trivida-v2\assets\logo.png et assets\icon.png (non modifiés).
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$public = Join-Path $root 'public'
$mobileAssets = 'D:\Alvine\trivida-v2\assets'
$logo = Join-Path $mobileAssets 'logo.png'
$icon = Join-Path $mobileAssets 'icon.png'
$green = [System.Drawing.ColorTranslator]::FromHtml('#006B4D')

function New-Canvas([int]$w, [int]$h, [System.Drawing.Color]$bg) {
  $bmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g.Clear($bg)
  return @{ bmp = $bmp; g = $g }
}

function Save-Resized([string]$src, [string]$dest, [int]$size, [double]$ratio, [bool]$greenBg) {
  $img = [System.Drawing.Image]::FromFile($src)
  $bg = if ($greenBg) { $green } else { [System.Drawing.Color]::Transparent }
  $canvas = New-Canvas $size $size $bg
  $drawSize = [int]([Math]::Round($size * $ratio))
  $x = [int](($size - $drawSize) / 2)
  $y = [int](($size - $drawSize) / 2)
  $canvas.g.DrawImage($img, $x, $y, $drawSize, $drawSize)
  $canvas.bmp.Save($dest, [System.Drawing.Imaging.ImageFormat]::Png)
  $canvas.g.Dispose(); $canvas.bmp.Dispose(); $img.Dispose()
  Write-Output $dest
}

function Save-Splash([string]$src, [string]$dest, [int]$w, [int]$h) {
  $img = [System.Drawing.Image]::FromFile($src)
  $canvas = New-Canvas $w $h $green
  $drawSize = [int]([Math]::Min($w, $h) * 0.42)
  $x = [int](($w - $drawSize) / 2)
  $y = [int](($h - $drawSize) / 2)
  $canvas.g.DrawImage($img, $x, $y, $drawSize, $drawSize)
  $canvas.bmp.Save($dest, [System.Drawing.Imaging.ImageFormat]::Png)
  $canvas.g.Dispose(); $canvas.bmp.Dispose(); $img.Dispose()
  Write-Output $dest
}

# Logo transparent (barre latérale, login, register, à propos) : 512 px de large, proportions conservées.
$logoImg = [System.Drawing.Image]::FromFile($logo)
$canvas = New-Canvas 512 ([int]([Math]::Round(512 * $logoImg.Height / $logoImg.Width))) ([System.Drawing.Color]::Transparent)
$canvas.g.DrawImage($logoImg, 0, 0, 512, [int]([Math]::Round(512 * $logoImg.Height / $logoImg.Width)))
$canvas.bmp.Save((Join-Path $public 'trivida-logo.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$canvas.g.Dispose(); $canvas.bmp.Dispose(); $logoImg.Dispose()

# Icône de l'application (même visuel que l'application mobile).
Copy-Item $icon (Join-Path $public 'trivida-icon.png') -Force

# Icônes PWA "any" (coins transparents, comme le fichier d'origine).
Save-Resized $icon (Join-Path $public 'icon-192.png') 192 1 $false
Save-Resized $icon (Join-Path $public 'icon-512.png') 512 1 $false
# Icône maskable : logo à 76 % sur fond vert Trivida (zone de sécurité de 80 %).
Save-Resized $icon (Join-Path $public 'icon-maskable-192.png') 192 0.76 $true
Save-Resized $icon (Join-Path $public 'icon-maskable-512.png') 512 0.76 $true
# Icône Apple (opaque) et favicon.
Save-Resized $icon (Join-Path $public 'icon-180.png') 180 0.86 $true
Save-Resized $icon (Join-Path $public 'favicon.png') 64 1 $false
Save-Resized $icon (Join-Path $public 'favicon-32.png') 32 1 $false

# Écrans de démarrage iOS (fond vert Trivida, logo centré).
Save-Splash $logo (Join-Path $public 'splash-1170x2532.png') 1170 2532
Save-Splash $logo (Join-Path $public 'splash-1536x2048.png') 1536 2048
