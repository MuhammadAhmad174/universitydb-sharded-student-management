# UniversityDB Backend REST API (`/backend`, Python + FastAPI)

Standalone asynchronous **Python + FastAPI + Motor** REST API connected exclusively to the MongoDB **`mongos` query router** (`mongodb://localhost:27017`) for `UniversityDB.students`.

## Folder Structure

```text
backend/
├── .env.example                       # Environment variable template (copy to .env)
├── .gitignore                         # Keeps .venv, __pycache__, and .env out of git
├── requirements.txt                   # fastapi, uvicorn, motor, pydantic, python-dotenv
├── README.md                          # This guide
└── app/
    ├── main.py                        # FastAPI app, CORS allowlist, clean 400/500 JSON handlers
    ├── config/
    │   └── db.py                      # Async Motor client + mongos auto-reconnect
    ├── schemas/
    │   └── student.py                 # Strict Pydantic v2 field & query validators
    ├── controllers/
    │   └── student_controller.py      # Async CRUD + health handlers
    └── routes/
        └── student_routes.py          # APIRouter mounted at /api
```

## Prerequisites

1. **Python 3.10+** installed on your Windows 10/11 machine (`python --version`).
2. **MongoDB Sharded Cluster running locally** (`cfgRS` on `27019-27021`, `shard1RS` on `27018`, `shard2RS` on `27022`, and `mongos` on `27017`). See `../LOCAL_SETUP_GUIDE.md` for cluster setup steps.

## Installation & Configuration (Windows PowerShell)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Confirm `backend/.env` points strictly to `mongos` on port `27017`:

```env
MONGODB_URI=mongodb://localhost:27017
DATABASE_NAME=UniversityDB
COLLECTION_NAME=students
PORT=8000
CORS_ORIGIN=http://localhost:5173,http://localhost:3000
```

## Running the FastAPI Server

```powershell
# Development with auto-reload
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload

# Standard run
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

- Base API URL: **http://localhost:8000**
- Interactive OpenAPI / Swagger docs: **http://localhost:8000/docs**

## REST API Endpoints

| Method | Endpoint | Purpose | HTTP Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Verifies FastAPI + `mongos` connectivity (`localhost:27017`) | `200`, `500` |
| `GET` | `/api/students` | Paginated list with `?name=`, `?department=`, `?page=1`, `?limit=10` | `200`, `400`, `500` |
| `GET` | `/api/students/{student_id}` | Fetch one student by positive integer `studentId` | `200`, `400`, `404`, `500` |
| `POST` | `/api/students` | Validate fields (`400`), reject duplicate `studentId` (`409`), create record | `201`, `400`, `409`, `500` |
| `PUT` | `/api/students/{student_id}` | Validate and update editable fields (`name`, `department`, `semester`, `email`, `cgpa`) | `200`, `400`, `404`, `500` |
| `DELETE` | `/api/students/{student_id}` | Delete a student by `studentId` | `200`, `400`, `404`, `500` |

## Quick PowerShell Smoke Test

```powershell
# 1. Check health through mongos
Invoke-RestMethod http://localhost:8000/api/health

# 2. Fetch first 10 students
Invoke-RestMethod "http://localhost:8000/api/students?page=1&limit=10"

# 3. Create student 1001
$body = @{
  studentId = 1001
  name = "Ali Khan"
  department = "CS"
  semester = 5
  email = "ali@example.edu"
  cgpa = 3.45
} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri http://localhost:8000/api/students -ContentType "application/json" -Body $body
```

## Automated API Tests

The unittest suite exercises the API routes against an in-memory collection and
does not require a running MongoDB cluster. It also simulates a router outage
and recovery; it does not stop or restart a real `mongos` process.

```powershell
pip install -r requirements-dev.txt
python -m unittest discover -s tests -v
```

Running the test file directly also writes the latest detailed run to
[`test-results.txt`](./test-results.txt):

```powershell
python -u .\tests\test_student_api.py
```

For live UI, database-persistence, and real `mongos` recovery checks, follow
[`../D1_TEST_CASES.md`](../D1_TEST_CASES.md).
