# Smart Task Board

A full-stack Smart Task Board built with **Django REST Framework**, **MySQL**, and **React (Vite)** with CSS Modules and responsive desktop/mobile views.

## Features

- **Task attributes:** Title (max 120 chars), Priority (`Low` / `Medium` / `High`), Estimated Time (`1–1440` minutes), and server-generated `created_at`.
- **Views:**
  - **Task Board (`/`):** Sortable **Table View** (default on desktop, sticky header with inline row scroll, search, priority counts, bulk delete, pagination) and drag-and-drop **Board View** (`To Do`, `In Progress`, `Completed`). Mobile (`≤ 900px`) automatically displays **Card View**.
  - **Rules (`/rules`):** Overview of the board's rules.
  - **History (`/history`):** Completed task history with search, priority filters, sorting, and pagination (Card View on mobile).
- **Smart Rules:**
  1. **High Priority Gate:** A `High` priority task cannot be completed until at least one `Low` priority task is completed.
  2. **Burst Lock Rule:** Adding 3 tasks within 2 minutes locks the 4th (and subsequent) tasks in that window for 5 minutes. Locked tasks cannot be started or completed.
  3. **Odd vs. Even Minute Rule:** Tasks created at odd minutes must be completed within their allotted `estimated_time` (for locked tasks, the clock begins when the lock ends).
  4. **Hidden Logic & Cryptic Hints:** Certain completion constraints refuse completion with a cryptic hint instead of revealing the rule directly.

## API Endpoints

- `GET /api/tasks/` — List all tasks
- `POST /api/tasks/` — Create a task (server sets `created_at` and evaluates burst lock)
- `DELETE /api/tasks/{id}/` — Delete a task
- `POST /api/tasks/{id}/start/` — Toggle `To Do` ↔ `In Progress` (blocked if completed or locked)
- `POST /api/tasks/{id}/complete/` — Attempt completion; returns `400` with `{ "completed": false, "hint": "..." }` when blocked
- `PATCH` / `PUT` task attribute edits are rejected to prevent rule bypasses.

## Setup

### 1. Database (MySQL 8.0+)

Create an empty database named `taskboard`:

```sql
CREATE DATABASE taskboard;
```

Default connection settings in `backend/config/settings.py` (overridable via `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`):
- Host: `127.0.0.1`, Port: `3306`
- User: `root`, Password: `admin`, Database: `taskboard`

> Only the `tasks` app migrations are used — Django's default `admin`, `auth`, `contenttypes`, and `sessions` apps are intentionally excluded from `INSTALLED_APPS`.

### 2. Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py runserver
```

Run tests:

```powershell
.\.venv\Scripts\python.exe manage.py test tasks
```

### 3. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Build for production:

```powershell
npm run build
```
