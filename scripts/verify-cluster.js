// Run with: mongosh --host localhost --port 27017 --file scripts/verify-cluster.js

print("=== 1. Cluster Sharding Status (sh.status) ===");
sh.status();

print("\n=== 2. UniversityDB.students Document Count ===");
const uniDb = db.getSiblingDB("UniversityDB");
print("Total documents:", uniDb.students.countDocuments());

print("\n=== 3. Shard Distribution (db.students.getShardDistribution) ===");
uniDb.students.getShardDistribution();
