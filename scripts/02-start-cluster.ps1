<#
  02-start-cluster.ps1
  Launches all 6 required local MongoDB cluster processes in separate PowerShell windows:
    - cfgRS   : localhost:27019, 27020, 27021
    - shard1RS: localhost:27018
    - shard2RS: localhost:27022
    - mongos  : localhost:27017
  All processes are bound strictly to localhost (--bind_ip localhost).
#>

Write-Host "Starting Config Server Replica Set (cfgRS)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "mongod --configsvr --replSet cfgRS --port 27019 --dbpath C:\mongo-cluster\cfg1 --bind_ip localhost"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "mongod --configsvr --replSet cfgRS --port 27020 --dbpath C:\mongo-cluster\cfg2 --bind_ip localhost"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "mongod --configsvr --replSet cfgRS --port 27021 --dbpath C:\mongo-cluster\cfg3 --bind_ip localhost"

Start-Sleep -Seconds 3

Write-Host "Starting Shard Replica Sets (shard1RS & shard2RS)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "mongod --shardsvr --replSet shard1RS --port 27018 --dbpath C:\mongo-cluster\shard1 --bind_ip localhost"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "mongod --shardsvr --replSet shard2RS --port 27022 --dbpath C:\mongo-cluster\shard2 --bind_ip localhost"

Start-Sleep -Seconds 4

Write-Host "Starting mongos Query Router on localhost:27017..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "mongos --configdb cfgRS/localhost:27019,localhost:27020,localhost:27021 --port 27017 --bind_ip localhost"

Write-Host "`nAll 6 MongoDB cluster windows launched!" -ForegroundColor Green
Write-Host "Next: Run .\scripts\03-init-and-seed.ps1 (strictly once on first setup)." -ForegroundColor Yellow
