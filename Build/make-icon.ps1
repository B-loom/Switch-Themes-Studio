# Génère Assets\icon.ico et Sources\Web\img\icon.png à partir de Assets\icon-source.webp
# (redimensionné en 256x256, fond noir extérieur rendu transparent).
Add-Type -AssemblyName PresentationCore, WindowsBase
$root = Split-Path $PSScriptRoot -Parent
$dec = [System.Windows.Media.Imaging.BitmapDecoder]::Create([Uri]"$root\Assets\icon-source.webp", 'PreservePixelFormat', 'OnLoad')
$conv = New-Object System.Windows.Media.Imaging.FormatConvertedBitmap $dec.Frames[0], ([System.Windows.Media.PixelFormats]::Bgra32), $null, 0
$sc = New-Object System.Windows.Media.Imaging.TransformedBitmap $conv, (New-Object System.Windows.Media.ScaleTransform (256 / $conv.PixelWidth), (256 / $conv.PixelHeight))
$w = $sc.PixelWidth; $h = $sc.PixelHeight
$px = New-Object byte[] ($w * $h * 4); $sc.CopyPixels($px, $w * 4, 0)
# Remplissage depuis les 4 coins : tout pixel presque noir relié au bord devient transparent.
$seen = New-Object bool[] ($w * $h); $st = New-Object 'System.Collections.Generic.Stack[int]'
foreach ($c in 0, ($w - 1), ($w * ($h - 1)), ($w * $h - 1)) { $st.Push($c) }
while ($st.Count) {
  $i = $st.Pop(); if ($seen[$i]) { continue }; $seen[$i] = $true; $o = $i * 4
  if ([Math]::Max($px[$o], [Math]::Max($px[$o + 1], $px[$o + 2])) -ge 48) { continue }
  $px[$o + 3] = 0; $x = $i % $w; $y = [int][Math]::Floor($i / $w)
  if ($x -gt 0) { $st.Push($i - 1) }; if ($x -lt $w - 1) { $st.Push($i + 1) }; if ($y -gt 0) { $st.Push($i - $w) }; if ($y -lt $h - 1) { $st.Push($i + $w) }
}
$bmp = [System.Windows.Media.Imaging.BitmapSource]::Create($w, $h, 96, 96, [System.Windows.Media.PixelFormats]::Bgra32, $null, $px, $w * 4)
$enc = New-Object System.Windows.Media.Imaging.PngBitmapEncoder; $enc.Frames.Add([System.Windows.Media.Imaging.BitmapFrame]::Create($bmp))
$ms = New-Object System.IO.MemoryStream; $enc.Save($ms); $png = $ms.ToArray()
New-Item -ItemType Directory -Force "$root\Sources\Web\img" | Out-Null
[System.IO.File]::WriteAllBytes("$root\Sources\Web\img\icon.png", $png)
$fs = [System.IO.File]::Create("$root\Assets\icon.ico"); $bw = New-Object System.IO.BinaryWriter $fs
$bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]1)
$bw.Write([byte]0); $bw.Write([byte]0); $bw.Write([byte]0); $bw.Write([byte]0); $bw.Write([uint16]1); $bw.Write([uint16]32); $bw.Write([uint32]$png.Length); $bw.Write([uint32]22)
$bw.Write($png); $bw.Close()
Write-Host "Icone generee ($w x $h, $($png.Length) octets)"
