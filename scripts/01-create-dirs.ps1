<#
  01-create-dirs.ps1
  Run in PowerShell (Administrator) to stop the default Windows MongoDB service
  and prepare the exact Assignment 3 sharded cluster data directories.
#>

Write-Host "Checking MongoDB binaries..." -ForegroundColor Cyan
mongod --version
mongosh --version

Write-Host "`nStopping default Windows MongoDB service (if running)..." -ForegroundColor Yellow
Stop-Service MongoDB -ErrorAction SilentlyContinue

Write-Host "Creating C:\mongo-cluster directories..." -ForegroundColor Cyan
New-Item -ItemType Directory -Force -Path `
  C:\mongo-cluster\cfg1, `
  C:\mongo-cluster\cfg2, `
  C:\mongo-cluster\cfg3, `
  C:\mongo-cluster\shard1, `
  C:\mongo-cluster\shard2 | Out-Null

Write-Host "`nDirectories ready under C:\mongo-cluster\" -ForegroundColor Green
Get-ChildItem C:\mongo-cluster | Select-Object Name, FullName
