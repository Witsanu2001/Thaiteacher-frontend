$ErrorActionPreference = 'Stop'
$backendRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../Thaiteacher-backend'))
if (-not (Test-Path (Join-Path $backendRoot 'go.work'))) { throw "Backend not found: $backendRoot" }
$taskLogs = Join-Path $env:TEMP 'thaiteacher-local-services'
New-Item -ItemType Directory -Force -Path $taskLogs | Out-Null
$previousPort = $env:PORT
$previousOrigin = $env:FRONTEND_ORIGIN
try {
 foreach ($service in @(@{Name='users-service';Port=8084},@{Name='school-service';Port=8082},@{Name='system-service';Port=8087},@{Name='api-gateway';Port=8080})) {
  if (Get-NetTCPConnection -LocalPort $service.Port -State Listen -ErrorAction SilentlyContinue) { continue }
  $env:PORT = [string]$service.Port
  $env:FRONTEND_ORIGIN = 'http://localhost:5714'
  Start-Process -FilePath 'go' -ArgumentList @('run', ('./services/' + $service.Name)) -WorkingDirectory $backendRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $taskLogs ($service.Name + '.out.log')) -RedirectStandardError (Join-Path $taskLogs ($service.Name + '.err.log')) | Out-Null
 }
 Write-Host "Local backend started. Logs: $taskLogs"
} finally {
 $env:PORT = $previousPort
 $env:FRONTEND_ORIGIN = $previousOrigin
}
