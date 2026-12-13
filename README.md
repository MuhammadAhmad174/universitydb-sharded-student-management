# UniversityDB: MongoDB Sharded Cluster & Full-Stack CRUD Application

Horizontally scaled **Student Management System** (`UniversityDB.students`) built for **Assignment 3**, featuring a self-managed MongoDB sharded cluster (`cfgRS`, `shard1RS`, `shard2RS`, `mongos`), a modular **Python + FastAPI + Motor REST API** (`/backend`), a **React + TypeScript CRUD Web App** (`/frontend`), and automated Windows PowerShell setup scripts (`/scripts`).

## Repository Layout

```text
.
├── LOCAL_SETUP_GUIDE.md              # Step-by-step Windows PC cluster, .env & connection runbook
├── README.md                         # Project overview & quick start
├── backend/                          # Standalone Python FastAPI + Motor REST API
│   ├── README.md
│   ├── .env.example
│   ├── requirements.txt
│   └── app/
│       ├── main.py
│       ├── config/db.py
│       ├── schemas/student.py
│       ├── controllers/student_controller.py
│       └── routes/student_routes.py
├── frontend/                         # Standalone React + Vite + Tailwind CSS CRUD web app
│   ├── README.md
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── App.tsx
│       ├── types.ts
│       ├── services/api.ts
│       └── components/
│           ├── StudentDirectory.tsx
│           └── StudentModals.tsx
├── scripts/                          # Windows PowerShell cluster automation scripts
│   ├── 01-create-dirs.ps1
│   ├── 02-start-cluster.ps1
│   ├── 03-init-and-seed.ps1
│   ├── 04-stop-cluster.ps1
│   └── verify-cluster.js
├── docs/screenshots/                 # Cluster, API, and UI evidence screenshots
└── server.ts                         # Cloud preview dev server (port 3000)
```

Screenshots extracted from the supplied project report are indexed in
[`docs/screenshots/README.md`](docs/screenshots/README.md). They are report
evidence, not a fresh verification of the currently running cluster.

## Quick Start on Your Local Windows 10/11 PC

1. **Start & seed the MongoDB sharded cluster** (see `LOCAL_SETUP_GUIDE.md` for manual & screenshot steps):
   ```powershell
   .\scripts\01-create-dirs.ps1
   .\scripts\02-start-cluster.ps1
   .\scripts\03-init-and-seed.ps1
   ```
2. **Start the standalone FastAPI backend** (`http://localhost:8000` -> `mongodb://localhost:27017`):
   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   Copy-Item .env.example .env
   uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
   ```
3. **Start the standalone frontend** (`http://localhost:5173` -> `http://localhost:8000`):
   ```powershell
   cd frontend
   npm install
   Copy-Item .env.example .env
   npm run dev
   ```

## Security & Hygiene Notes

- All MongoDB cluster processes bind strictly to `localhost` (`--bind_ip localhost`).
- `.env` files are excluded via `.gitignore`; only `.env.example` templates are included.
- FastAPI strictly validates all field types and ranges (`400 Bad Request`), escapes regex search queries, enforces unique `studentId` (`409 Conflict`), and returns clean JSON errors without exposing stack traces.
