Add-Type -AssemblyName System.Drawing
$textureRoot = Join-Path $PSScriptRoot '../web/games/moroccan-rail-runner/assets/character'
$dst = Join-Path $textureRoot 'mobile'
New-Item -ItemType Directory -Path $dst -Force | Out-Null
foreach ($filename in @('runner-normal.png','runner-diffuse.png','runner-metal-rough.png')) {
    $image = [System.Drawing.Image]::FromFile((Resolve-Path (Join-Path $textureRoot $filename)).Path)
    $target = [System.Drawing.Bitmap]::new(768,768,[System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $draw = [System.Drawing.Graphics]::FromImage($target)
    try {
        $draw.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $draw.DrawImage($image,0,0,768,768)
        $target.Save((Join-Path (Resolve-Path $dst).Path $filename),[System.Drawing.Imaging.ImageFormat]::Png)
    } finally {
        $draw.Dispose()
        $target.Dispose()
        $image.Dispose()
    }
}
