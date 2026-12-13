param([int]$Port = 3111)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$listener = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($listener) { throw "Port $Port is already in use. The existing server was not stopped." }
$node = (Get-Command node -ErrorAction Stop).Source
$env:PORT = "$Port"
$env:HOST = '0.0.0.0'
$env:DATA_DIR = Join-Path $root 'data'
$logs = Join-Path $root 'output'
New-Item -ItemType Directory -Force -Path $logs | Out-Null
if (-not (Get-NetTCPConnection -LocalPort 3113 -State Listen -ErrorAction SilentlyContinue)) {
    Start-Process -FilePath $node -ArgumentList 'scripts/arcade-server.mjs' -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logs 'arcade-server.log') -RedirectStandardError (Join-Path $logs 'arcade-server-error.log') | Out-Null
}
$server = Start-Process -FilePath $node -ArgumentList '--experimental-sqlite', 'server/index.js' -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logs 'local-server.log') -RedirectStandardError (Join-Path $logs 'local-server-error.log') -PassThru
for ($attempt = 0; $attempt -lt 20; $attempt++) {
    Start-Sleep -Milliseconds 500
    $server.Refresh()
    if ($server.HasExited) { throw 'Server exited. Check output/local-server-error.log.' }
    try {
        $health = Invoke-RestMethod "http://127.0.0.1:$Port/health" -TimeoutSec 2
        if ($health.ok) { Write-Output "Game11 running: http://localhost:$Port (PID $($server.Id))"; return }
    } catch { }
}
throw 'Server did not become ready. Check output/local-server-error.log before retrying.'
