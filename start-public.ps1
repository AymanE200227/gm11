$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$binary = Join-Path $root 'output/cloudflared.exe'
if (!(Test-Path -LiteralPath $binary)) { throw 'Install the official Cloudflare cloudflared Windows executable at output/cloudflared.exe first.' }
$existing = Get-CimInstance Win32_Process -Filter "Name='cloudflared.exe'" | Where-Object { $_.ExecutablePath -eq $binary }
if ($existing) {
    Write-Output 'A project tunnel is already running. Its address is in output/tunnel-stderr.log.'
    Select-String -Path (Join-Path $root 'output/tunnel-stderr.log') -Pattern 'https://[-a-z0-9]+\.trycloudflare\.com'
    return
}
if (!(Get-NetTCPConnection -LocalPort 3111 -State Listen -ErrorAction SilentlyContinue)) { & (Join-Path $root 'start-local.ps1') }
$version = Invoke-RestMethod 'http://127.0.0.1:3111/version.json' -TimeoutSec 5
if (!$version.versionCode -or $version.apkPath -ne '/downloads/game11.apk') { throw 'Port 3111 is not serving the expected Game11 app.' }
$log = Join-Path $root 'output/tunnel-stderr.log'
$process = Start-Process -FilePath $binary -ArgumentList 'tunnel', '--url', 'http://127.0.0.1:3111', '--no-autoupdate', '--protocol', 'http2' -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $root 'output/tunnel-stdout.log') -RedirectStandardError $log -PassThru
for ($attempt = 0; $attempt -lt 60; $attempt++) {
    Start-Sleep -Seconds 1
    $process.Refresh()
    if ($process.HasExited) { throw "Tunnel exited. Check $log" }
    $match = [regex]::Match((Get-Content -LiteralPath $log -Raw), 'https://[-a-z0-9]+\.trycloudflare\.com')
    if ($match.Success) { Write-Output "Public test address: $($match.Value) (tunnel PID $($process.Id)). Keep this PC awake and online."; return }
}
throw "No address received yet. Check $log before starting another tunnel."
