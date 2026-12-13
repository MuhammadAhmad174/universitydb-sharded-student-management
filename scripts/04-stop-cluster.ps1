<#
  04-stop-cluster.ps1
  Cleanly stops local mongos and mongod processes started for the Assignment 3 cluster.
#>

Write-Host "Stopping mongos query router..." -ForegroundColor Yellow
Get-Process -Name mongos -ErrorAction SilentlyContinue | Stop-Process -Force

Start-Sleep -Seconds 1

Write-Host "Stopping mongod shard and config server processes..." -ForegroundColor Yellow
Get-Process -Name mongod -ErrorAction SilentlyContinue | Stop-Process -Force

Write-Host "All local MongoDB cluster processes stopped." -ForegroundColor Green
