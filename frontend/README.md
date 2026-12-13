# UniversityDB Frontend CRUD Application (`/frontend`)

Standalone React + TypeScript + Tailwind CSS web application for managing sharded student records in `UniversityDB.students` via the `/backend` REST API.

## Included Features

1. **Header Health Status Indicator**: Automatically calls `GET /api/health` on load and displays whether the backend API and `mongos` router are online.
2. **Search, Department Filter & Pagination**: Filter 1,000+ sharded students by `name` and `department`, switch rows per page (`10`, `25`, `50`), and page through results cleanly.
3. **Full CRUD Flows**:
   - **Inspect (`Read`)**: Click any student name or **View** to fetch `GET /api/students/:studentId` live.
   - **Add (`Create`)**: Validated form submitting `POST /api/students` with loading states and duplicate `409 Conflict` / validation `400` error display.
   - **Edit (`Update`)**: Pre-filled modal saving editable fields via `PUT /api/students/:studentId`.
   - **Delete (`Delete`)**: Confirmation dialog before sending `DELETE /api/students/:studentId`.
4. **Notification Banner**: Clear user-friendly success and error feedback without exposing raw database errors.

## Prerequisites

1. **Node.js 20+**
2. Standalone Python FastAPI `/backend` running at `http://localhost:8000` (connected to `mongos` on `localhost:27017`).

## Installation & Run Instructions (Windows PowerShell)

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open your browser at **http://localhost:5173**.

## Environment Variable (`frontend/.env`)

```env
VITE_API_BASE_URL=http://localhost:8000
```

> **Note:** Do not commit `.env` files to version control or submission archives.
