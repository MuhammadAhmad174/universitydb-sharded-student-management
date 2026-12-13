# Local Windows PC Setup, Connections & Operations Guide

This guide walks you step-by-step through running the **entire Assignment 3 stack** on a local Windows 10/11 PC:

1. **Self-Managed MongoDB Sharded Cluster** (`cfgRS`, `shard1RS`, `shard2RS`, and `mongos`)
2. **Standalone Python FastAPI Backend** (`/backend` on `http://localhost:8000` -> `mongodb://localhost:27017`)
3. **Standalone Frontend CRUD App** (`/frontend` on `http://localhost:5173` -> `http://localhost:8000`)

---

## 1. Architecture & Connection Map

```text
Browser (http://localhost:5173)
        |  HTTP JSON (VITE_API_BASE_URL=http://localhost:8000)
        v
Backend FastAPI Server (/backend on http://localhost:8000)
        |  MONGODB_URI=mongodb://localhost:27017  (NEVER connect to shards directly!)
        v
mongos Query Router (localhost:27017) <-- reads chunk map --> cfgRS (27019, 27020, 27021)
        |
        +--> shard1RS (localhost:27018, C:\mongo-cluster\shard1)  [~50% of hashed studentId]
        +--> shard2RS (localhost:27022, C:\mongo-cluster\shard2)  [~50% of hashed studentId]
```

### Exact Port & Directory Table

| Component | Role | Replica Set | Port | Bind IP | Data Directory |
| :--- | :--- | :--- | :---: | :---: | :--- |
| Config Server 1 | Cluster metadata & chunk map | `cfgRS` | `27019` | `localhost` | `C:\mongo-cluster\cfg1` |
| Config Server 2 | Cluster metadata & chunk map | `cfgRS` | `27020` | `localhost` | `C:\mongo-cluster\cfg2` |
| Config Server 3 | Cluster metadata & chunk map | `cfgRS` | `27021` | `localhost` | `C:\mongo-cluster\cfg3` |
| Shard 1 | ~50% hashed student chunks | `shard1RS` | `27018` | `localhost` | `C:\mongo-cluster\shard1` |
| Shard 2 | ~50% hashed student chunks | `shard2RS` | `27022` | `localhost` | `C:\mongo-cluster\shard2` |
| `mongos` Router | Query router & API gateway | Stateless | `27017` | `localhost` | None |
| Backend API | Python FastAPI + Motor REST API | N/A | `8000` | `127.0.0.1` | `/backend` |
| Frontend UI | React + Vite CRUD App | N/A | `5173` | `localhost` | `/frontend` |

---

## 2. Prerequisites (Install Once on Windows 10/11)

1. **MongoDB Community Server** (includes `mongod` and `mongos`): Download the MSI installer from MongoDB and add its `bin` folder (e.g., `C:\Program Files\MongoDB\Server\8.0\bin`) to your Windows System `PATH`.
2. **MongoDB Shell (`mongosh`)**: Download and add to your System `PATH`.
3. **Python 3.10+**: Download from [python.org](https://www.python.org/) and check "Add Python to PATH".
4. **Node.js 20+ LTS**: Download from [nodejs.org](https://nodejs.org/).

Verify all tools in **PowerShell**:

```powershell
mongod --version
mongos --version
mongosh --version
python --version
node -v
npm -v
```

---

## 3. Option A: Automated Cluster Setup (Recommended PowerShell Scripts)

Open **PowerShell as Administrator** in the project root folder:

```powershell
# 1. Stop default Windows MongoDB service & create C:\mongo-cluster\* directories
.\scripts\01-create-dirs.ps1

# 2. Launch all 6 MongoDB cluster windows (cfg1, cfg2, cfg3, shard1, shard2, mongos)
.\scripts\02-start-cluster.ps1

# 3. Initiate cfgRS, shard1RS, shard2RS ONCE, add shards, shard collection, and seed 1,000 students
.\scripts\03-init-and-seed.ps1
```

> **Returning later after a reboot?** You only need to run `.\scripts\02-start-cluster.ps1`. **Do NOT** re-run `rs.initiate()` or duplicate the seed data; MongoDB persists your replica sets and 1,000+ records in `C:\mongo-cluster\`.

When finished working, stop the cluster cleanly with:

```powershell
.\scripts\04-stop-cluster.ps1
```

---

## 4. Option B: Manual Step-by-Step Commands (For Report Screenshots)

### Step A1: Stop Default Service & Create Directories
```powershell
Stop-Service MongoDB -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path `
  C:\mongo-cluster\cfg1, C:\mongo-cluster\cfg2, `
  C:\mongo-cluster\cfg3, C:\mongo-cluster\shard1, `
  C:\mongo-cluster\shard2
```

### Step A2: Start & Initiate Config Servers (`cfgRS`)
Open **3 PowerShell windows**:
```powershell
# Window 1
mongod --configsvr --replSet cfgRS --port 27019 --dbpath C:\mongo-cluster\cfg1 --bind_ip localhost
# Window 2
mongod --configsvr --replSet cfgRS --port 27020 --dbpath C:\mongo-cluster\cfg2 --bind_ip localhost
# Window 3
mongod --configsvr --replSet cfgRS --port 27021 --dbpath C:\mongo-cluster\cfg3 --bind_ip localhost
```
In **Window 4** (`mongosh --host localhost --port 27019`), run **strictly once**:
```javascript
rs.initiate({
  _id: "cfgRS",
  configsvr: true,
  members: [
    { _id: 0, host: "localhost:27019" },
    { _id: 1, host: "localhost:27020" },
    { _id: 2, host: "localhost:27021" }
  ]
})
rs.status()
```
*Take Screenshot 1: `rs.status()` showing 1 `PRIMARY` and 2 `SECONDARY` members.*

### Step A3: Start & Initiate Shards (`shard1RS` & `shard2RS`)
```powershell
# Window 5
mongod --shardsvr --replSet shard1RS --port 27018 --dbpath C:\mongo-cluster\shard1 --bind_ip localhost
# Window 6
mongod --shardsvr --replSet shard2RS --port 27022 --dbpath C:\mongo-cluster\shard2 --bind_ip localhost
```
Initiate each shard **strictly once**:
```powershell
mongosh --host localhost --port 27018 --eval 'rs.initiate({_id:"shard1RS", members:[{_id:0, host:"localhost:27018"}]}); rs.status()'
mongosh --host localhost --port 27022 --eval 'rs.initiate({_id:"shard2RS", members:[{_id:0, host:"localhost:27022"}]}); rs.status()'
```
*Take Screenshots 2 & 3: `rs.status()` showing `PRIMARY` for both shards.*

### Step A4: Start `mongos`, Add Shards, Shard Collection & Seed 1,000 Students
```powershell
# Window 7
mongos --configdb cfgRS/localhost:27019,localhost:27020,localhost:27021 --port 27017 --bind_ip localhost
```
In **Window 8** (`mongosh --host localhost --port 27017`):
```javascript
sh.addShard("shard1RS/localhost:27018")
sh.addShard("shard2RS/localhost:27022")
sh.status()

sh.enableSharding("UniversityDB")
use UniversityDB
db.students.createIndex({ studentId: "hashed" })
sh.shardCollection("UniversityDB.students", { studentId: "hashed" })

if (db.students.countDocuments() === 0) {
  for (let i = 1; i <= 1000; i++) {
    db.students.insertOne({
      studentId: i,
      name: "Student " + i,
      department: i % 2 === 0 ? "CS" : "SE",
      semester: (i % 8) + 1,
      email: "student" + i + "@example.edu",
      cgpa: Number((2 + Math.random() * 2).toFixed(2))
    })
  }
}

db.students.getShardDistribution()
```
*Take Screenshots 4 & 5: `sh.status()` and `db.students.getShardDistribution()`.*

---

## 5. Run the Backend (FastAPI) & Frontend Applications

### Terminal 1: Start Standalone FastAPI Backend (`/backend`)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
Verify `backend/.env` contains:
```env
MONGODB_URI=mongodb://localhost:27017
DATABASE_NAME=UniversityDB
COLLECTION_NAME=students
PORT=8000
CORS_ORIGIN=http://localhost:5173,http://localhost:3000
```
Test `GET /api/health` in PowerShell (or open Swagger UI at **http://localhost:8000/docs**):
```powershell
Invoke-RestMethod http://localhost:8000/api/health
```
You should see `status: ok`, `mode: mongodb`, `isMongos: True`, `totalStudents: 1000`.

### Terminal 2: Start Standalone Frontend (`/frontend`)
```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```
Verify `frontend/.env` contains:
```env
VITE_API_BASE_URL=http://localhost:8000
```
Open **http://localhost:5173** in your browser. The header will show **mongos Online · localhost:27017**.

---

## 6. Running Test Case 9 (`mongos` Stop & Recovery)

1. With `/backend` and `/frontend` open, switch to the **`mongos`** PowerShell window (Window 7) and press **`Ctrl+C`**.
2. Click **Refresh** or **Add Student** in the browser.
   - Expected: FastAPI returns HTTP `500` with a clean JSON error (no stack trace), and the header switches to **API / mongos Offline**.
3. Restart `mongos` in Window 7:
   ```powershell
   mongos --configdb cfgRS/localhost:27019,localhost:27020,localhost:27021 --port 27017 --bind_ip localhost
   ```
4. Click **Refresh** (or click the header health status).
   - Expected: Motor automatically reconnects without restarting Uvicorn, and the UI returns to **mongos Online**.

---

## 7. Common Troubleshooting

| Issue | Cause | Fix |
| :--- | :--- | :--- |
| `Address already in use` on port `27017` | Default Windows `MongoDB` service is running | Run `Stop-Service MongoDB` in Admin PowerShell. |
| `AlreadyInitialized` error | `rs.initiate()` was run more than once | Skip `rs.initiate()` and check `rs.status()`. |
| `ECONNREFUSED 127.0.0.1:27017` | `mongos` is not running | Start `mongos` with `--configdb cfgRS/localhost:27019,localhost:27020,localhost:27021 --port 27017 --bind_ip localhost`. |
| CORS error in browser | Frontend port not listed in `backend/.env` | Confirm `CORS_ORIGIN=http://localhost:5173,http://localhost:3000` in `backend/.env` and restart backend. |
| PowerShell blocks `.ps1` scripts | Execution policy restriction | Run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` in that PowerShell window. |
