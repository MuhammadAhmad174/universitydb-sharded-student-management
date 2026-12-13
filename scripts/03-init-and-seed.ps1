<#
  03-init-and-seed.ps1
  Safely initializes cfgRS, shard1RS, and shard2RS (skipping if already initialized),
  registers both shards with mongos (localhost:27017), shards UniversityDB.students
  on { studentId: "hashed" }, and seeds 1,000 student documents if empty.
#>

Write-Host "1/5 Initiating cfgRS on localhost:27019 (if not already initialized)..." -ForegroundColor Cyan
mongosh --host localhost --port 27019 --eval '
try {
  rs.status();
  print("cfgRS already initialized.");
} catch (e) {
  printjson(rs.initiate({
    _id: "cfgRS",
    configsvr: true,
    members: [
      { _id: 0, host: "localhost:27019" },
      { _id: 1, host: "localhost:27020" },
      { _id: 2, host: "localhost:27021" }
    ]
  }));
}
'

Write-Host "2/5 Initiating shard1RS on localhost:27018..." -ForegroundColor Cyan
mongosh --host localhost --port 27018 --eval '
try {
  rs.status();
  print("shard1RS already initialized.");
} catch (e) {
  printjson(rs.initiate({
    _id: "shard1RS",
    members: [{ _id: 0, host: "localhost:27018" }]
  }));
}
'

Write-Host "3/5 Initiating shard2RS on localhost:27022..." -ForegroundColor Cyan
mongosh --host localhost --port 27022 --eval '
try {
  rs.status();
  print("shard2RS already initialized.");
} catch (e) {
  printjson(rs.initiate({
    _id: "shard2RS",
    members: [{ _id: 0, host: "localhost:27022" }]
  }));
}
'

Write-Host "Waiting 8 seconds for PRIMARY elections..." -ForegroundColor Yellow
Start-Sleep -Seconds 8

Write-Host "4/5 Adding shards and configuring hashed sharding on UniversityDB.students..." -ForegroundColor Cyan
mongosh --host localhost --port 27017 --eval '
const shards = db.adminCommand({ listShards: 1 }).shards || [];
const ids = shards.map(s => s._id);

if (!ids.includes("shard1RS")) {
  printjson(sh.addShard("shard1RS/localhost:27018"));
}
if (!ids.includes("shard2RS")) {
  printjson(sh.addShard("shard2RS/localhost:27022"));
}

sh.enableSharding("UniversityDB");
const uniDb = db.getSiblingDB("UniversityDB");
uniDb.students.createIndex({ studentId: "hashed" });
try {
  sh.shardCollection("UniversityDB.students", { studentId: "hashed" });
} catch (e) {
  print("Collection already sharded or info:", e.message);
}

const existingCount = uniDb.students.countDocuments();
if (existingCount === 0) {
  print("Seeding 1,000 student documents...");
  for (let i = 1; i <= 1000; i++) {
    uniDb.students.insertOne({
      studentId: i,
      name: "Student " + i,
      department: i % 2 === 0 ? "CS" : "SE",
      semester: (i % 8) + 1,
      email: "student" + i + "@example.edu",
      cgpa: Number((2 + Math.random() * 2).toFixed(2))
    });
  }
  print("Inserted 1,000 students.");
} else {
  print("Skipping seed: UniversityDB.students already has " + existingCount + " documents.");
}
'

Write-Host "5/5 Verifying cluster status & shard distribution..." -ForegroundColor Green
mongosh --host localhost --port 27017 --file "$PSScriptRoot\verify-cluster.js"
