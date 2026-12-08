# TeamPulse — AI-Assisted Team & Task Management Platform

> **Angular (22+) · Node.js/Express · PostgreSQL · Python FastAPI (AI Service)**

TeamPulse is a **collaborative task & project management platform** (like Trello / Linear) with **AI-powered task analysis** and **real-time updates via WebSocket (Socket.io)**.

---

## 🎯 Project Goals (READ FIRST — future AI starts here)

1. **Goal**: Teams create projects, add members, and create tasks on a Kanban board. When a task is created, a **Python AI service** automatically analyzes the description and suggests:
   - **Category** (Bug / Feature / Urgent / Task)
   - **Priority** (High / Medium / Low)
   - **Short summary**

2. **Real-time collaboration**: When any task is created/updated/deleted, all connected users on the same project see the change instantly via **Socket.io** — no page refresh needed.

3. **Role-based access**:
   - **Owner** — can create projects, add employees, create/update/delete tasks, manage project members.
   - **Employee** — can view assigned tasks, update their own task status (Kanban drag), view project progress.

4. **Session-based auth** — JWT token + server-side session key with a **20-minute inactivity timeout**. Sessions are validated server-side on every request.

5. **No AI black boxes** — the AI category comes from HuggingFace zero-shot classification; priority comes from rule-based keyword logic (fast & explainable).

---

## 🏗️ Architecture Diagram (Text)

```
[Browser: Angular Frontend]
        │
        │  HTTP (REST) + WebSocket (Socket.io)
        ▼
[Node.js / Express Backend]  ←→  [Python FastAPI AI Service]
        │                              │
        │  pg (PostgreSQL driver)      │  HTTP (axios)
        ▼                              ▼
  [PostgreSQL Database]
```

**Data flow:**
1. User interacts with Angular frontend.
2. Frontend calls Node.js REST APIs (JWT + session key in headers via `AuthInterceptor`).
3. Node backend reads/writes PostgreSQL; validates JWT + session via `protect` middleware.
4. On new task creation → backend calls Python AI service via `axios` → AI returns category, priority, summary.
5. On any task/project/comment change → backend emits Socket.io event → all project-connected frontend clients update in real-time.

---

## 🗂️ Project Structure

```
TeamPulse/
│
├── README.md                  # ← THIS FILE (start here)
├── .gitignore
│
├── frontend/                  # Angular 22+ Single-Page Application
│   ├── src/
│   │   ├── app/
│   │   │   ├── app.config.ts          # App-wide config (router, HTTP, interceptor)
│   │   │   ├── app.routes.ts          # Route definitions + route guards
│   │   │   ├── app.ts / app.html      # Root component
│   │   │   ├── models/                  # (empty — TODO: shared TypeScript interfaces)
│   │   │   ├── services/
│   │   │   │   ├── auth.ts             # AuthService (login, signup, logout, session mgmt)
│   │   │   │   ├── authGuard.ts        # Route guard — requires login
│   │   │   │   ├── ownerGuard.ts       # Route guard — requires owner role
│   │   │   │   ├── authInterceptor.ts  # Attaches JWT + session key to every request
│   │   │   ├── auth/                   # LoginComponent, SignupComponent
│   │   │   ├── dashboard/              # DashboardComponent (stats + charts)
│   │   │   ├── projects/               # ProjectsComponent (CRUD + member assignment)
│   │   │   ├── tasks/                  # TasksComponent (Kanban board)
│   │   │   ├── employee/               # EmployeeComponent (owner-only CRUD)
│   │   │   └── layout/                 # LayoutComponent (sidebar/nav shell)
│   │   └── styles.css, index.html, main.ts
│   ├── package.json
│   └── angular.json
│
├── backend/                    # Node.js / Express API Server
│   ├── server.js               # Entry point — starts server, runs migrations
│   ├── package.json
│   └── src/
│       ├── app.js              # Express app — routes, middleware, error handler
│       ├── config/
│       │   ├── db.js           # PostgreSQL connection pool
│       │   ├── schema.sql      # Legacy schema (ALTER TABLE approach — superseded)
│       │   ├── projectSchema.sql  # Legacy project/task schema — superseded
│       │   └── migrations/
│       │       ├── runMigrations.js     # Migration runner (tracks applied migrations)
│       │       ├── 001_create_base_tables.sql  # users, employees, projects, project_members, tasks
│       │       └── 002_add_sessions_table.sql  # sessions table (JWT session tracking)
│       ├── controllers/
│       │   ├── authController.js      # signup, login, logout, me, member CRUD
│       │   ├── projectController.js    # project CRUD, member assignment
│       │   ├── taskController.js       # task CRUD, status update
│       │   ├── employeeController.js   # employee CRUD (owner-scoped)
│       │   └── dashboardController.js  # dashboard stats
│       ├── routes/
│       │   ├── authRoutes.js
│       │   ├── projectRoutes.js
│       │   ├── taskRoutes.js
│       │   ├── employeeRoutes.js
│       │   ├── dashboardRoutes.js
│       │   └── userRoutes.js
│       ├── models/
│       │   └── employeeModel.js         # Employee data model (pg queries)
│       └── middleware/
│           └── authMiddleware.js        # protect, ownerOnly, session management
│
├── ai-service/                 # Python FastAPI AI Microservice  (← NEEDS BUILDING)
│   ├── requirements.txt        # fastapi, uvicorn, pydantic (+ TODO: transformers, torch)
│   └── app/
│       └── .gitkeep            # ← TODO: needs main.py with FastAPI endpoints
│
└── docs/                       # Project documentation
    └── .gitkeep
```

---

## 🛠️ Tech Stack Detail

### Frontend — Angular + TypeScript
| Library | Purpose |
|---|---|
| Angular 22+ | Standalone components UI |
| TypeScript | Type-safe code |
| RxJS | Reactive streams / Observables |
| Angular Reactive Forms | Form validation |
| Angular HttpClient + AuthInterceptor | REST calls with auto JWT attach |
| Socket.io-client | **(TODO)** Receive real-time events |
| Chart.js / D7.js | **(TODO)** Dashboard charts |
| route guards (`AuthGuard`, `OwnerGuard`) | Access control |

### Backend — Node.js + Express + TypeScript-free (plain JS)
| Library | Purpose |
|---|---|
| Express.js 5 | REST API + server |
| pg | PostgreSQL driver |
| jsonwebtoken (JWT) | Auth tokens |
| bcrypt | Password hashing |
| express-validator | Request validation **(TODO: wire into routes)** |
| axios | **(TODO)** Call Python AI service |
| socket.io | **(TODO: wire up in app.js)** Real-time events |
| cors | CORS handling |
| dotenv | Environment variables |

### Database — PostgreSQL
| Table | Description |
|---|---|
| `users` | id, name, email, password(hash), role(owner/employee), owner_id, created_at |
| `employees` | (legacy) employee CRUD for owners |
| `projects` | id, name, description, owner_id, created_at |
| `project_members` | many-to-many: project_id ↔ user_id (scoped by owner_id) |
| `tasks` | id, title, description, status(todo/in-progress/done), project_id, assigned_to, created_by, created_at |
| `sessions` | session_key, user_id, expires_at, last_activity (rolling 20-min timeout) |

**Key DB concepts**: foreign keys with CASCADE deletes, many-to-many via `project_members`, indexes on `owner_id`, `project_id`, `user_id` for fast tenant-scoped queries.

### AI Service — Python + FastAPI  (← NOT YET BUILT)
| Library | Purpose |
|---|---|
| FastAPI | REST endpoints for AI analysis |
| Uvicorn | ASGI server |
| Pydantic | Request/response validation |
| Transformers (HuggingFace) | **(TODO add to requirements)** Zero-shot classification — `facebook/bart-large-mnli` |
| Torch | Transformers backend |
| Rule-based keyword logic | Priority prediction (urgent/critical keywords → High) |

---

## 🔌 API Reference

Base URL: `http://localhost:5000/api`

### Auth (`/api/auth`)
| Method | Endpoint | Access | Body |
|---|---|---|---|
| POST | `/signup` | Public | `{ name, email, password }` |
| POST | `/login` | Public | `{ email, password }` |
| GET | `/me` | Private | — |
| POST | `/logout` | Private | — |
| POST | `/members` | Owner only | `{ name, email, password }` |
| GET | `/members` | Owner only | — |
| DELETE | `/members/:id` | Owner only | — |

**Auth response shape** (signup & login return the same):
```json
{
  "message": "Login successful",
  "token": "<JWT>",
  "sessionKey": "<session-key>",
  "user": { "id": 1, "name": "...", "email": "...", "role": "owner", "owner_id": null }
}
```

### Projects (`/api/projects`)
All routes require authentication (`protect` middleware). Owner-only routes additionally require `ownerOnly`.

| Method | Endpoint | Access | Body |
|---|---|---|---|
| GET | `/` | Owner & Employee | — |
| GET | `/my` | Owner & Employee | — |
| GET | `/:id` | Owner & Employee | — |
| POST | `/` | Owner only | `{ name, description? }` |
| PUT | `/:id` | Owner only | `{ name?, description? }` |
| DELETE | `/:id` | Owner only | — |
| GET | `/:id/members` | Owner & Employee | — |
| POST | `/:id/members` | Owner only | `{ userId }` |
| DELETE | `/:id/members/:userId` | Owner only | — |
| GET | `/:id/tasks` | Owner & Employee | — |

### Tasks (`/api/tasks`)
| Method | Endpoint | Access | Body |
|---|---|---|---|
| GET | `/` | Owner & Employee | — |
| GET | `/my` | Owner & Employee | — |
| POST | `/` | Owner only | `{ title, description?, status?, projectId, assignedTo? }` |
| PUT | `/:id` | Owner only | `{ title?, description?, status?, assignedTo? }` |
| DELETE | `/:id` | Owner only | — |
| PATCH | `/:id/status` | Owner & Employee | `{ status }` (must be `todo`, `in progress`, or `done`) |

> **TODO**: After AI service is built, task creation should call the AI service to auto-fill `category`, `priority`, and `ai_summary`. The `tasks` table needs new columns for these.

### Dashboard (`/api/dashboard`)
| Method | Endpoint | Access | Returns |
|---|---|---|---|
| GET | `/stats` | Owner & Employee | `{ totalProjects, totalTasks, totalPendingTasks, totalCompletedTasks, totalEmployees }` |

> **TODO**: Add charts data endpoints (task status distribution, progress over time) for Chart.js.

### Employees (`/api/employees`)  (legacy owner-scoped CRUD)
| Method | Endpoint | Access | Body |
|---|---|---|---|
| GET | `/` | Owner & Employee | — |
| POST | `/` | Owner only | `{ name, email, department, position, salary }` |
| PUT | `/:id` | Owner only | partial employee fields |
| DELETE | `/:id` | Owner only | — |

### Comments  (← NOT YET BUILT)
**TODO**: Implement comment feature — create `/api/tasks/:id/comments` routes + controller + model + frontend.

---

## 🔐 Authentication & Authorization

- **Signup**: Creates a `users` row with `role='owner'`, `owner_id=NULL`. Password is bcrypt-hashed (salt rounds: 10).
- **Login**: Verifies password with `bcrypt.compare`. Creates a **session** in the `sessions` table (random 32-byte hex key, 20-min expiry). Returns JWT + sessionKey.
- **Frontend**: Stores JWT + sessionKey in `sessionStorage`. `AuthInterceptor` attaches both as headers on every request:
  - `Authorization: Bearer <JWT>`
  - `X-Session-Key: <session-key>`
- **Backend `protect` middleware**: Verifies JWT → validates session (checks expiry + rolling timeout) → loads user from DB → attaches to `req.user`.
- **Session timeout**: 20 minutes of inactivity. Activity (any API call) extends the session. Frontend also auto-logout after 20 min of window inactivity.
- **Owner vs Employee**: `owner_id` on `users` table links employees to their owner. All project/task queries are scoped to the user's `owner_id`.

---

## ⏱️ Real-Time (Socket.io)  (← NOT YET WIRED UP)

**TODO in backend** (`src/app.js` + `server.js`):
- Attach Socket.io to the Express server.
- On connection, join the socket to a room named `project_<projectId>`.
- Emit events: `taskCreated`, `taskUpdated`, `taskDeleted`, `taskStatusChanged`, `projectUpdated`, `projectDeleted`, `memberAdded`, `memberRemoved`, `commentAdded`.

**TODO in frontend** (`services/socket.ts`):
- Connect to backend via `io()`.
- Subscribe to project-specific events to update the Kanban board and task list live.

---

## 🤖 AI Service Integration  (← NOT YET BUILT)

When a task is created (`taskController.js → createTask`):
1. Backend sends `{ description }` to Python service at `http://localhost:8000/analyze`.
2. Python service returns:
```json
{
  "category": "Bug",
  "priority": "High",
  "summary": "Login button throws error on click"
}
```
3. Backend saves `category`, `priority`, `ai_summary` into the `tasks` table and emits the new task via Socket.io.

**Python service endpoints (TODO)**:
| Method | Endpoint | Body | Returns |
|---|---|---|---|
| POST | `/analyze` | `{ description: "..." }` | `{ category, priority, summary }` |
| POST | `/analyze/category` | `{ description: "..." }` | `{ category }` |
| POST | `/analyze/priority` | `{ description: "..." }` | `{ priority }` |

---

## 🚀 Setup & Running

### Prerequisites
- Node.js 18+
- PostgreSQL (local)
- Python 3.10+
- npm

### 1. Database setup
```bash
# Start PostgreSQL locally, then:
cd backend
node src/config/migrations/runMigrations.js
```
This creates all tables: `users`, `employees`, `projects`, `project_members`, `tasks`, `sessions`.

> **Note**: Create a `.env` file in `backend/` from `.env.example`. For local PostgreSQL:
```env
DB_HOST=localhost
DB_USER=postgres
DB_PASSWORD=yourpassword
DB_NAME=teampulse
DB_PORT=5432
JWT_SECRET=replace_with_a_random_secret_at_least_32_characters_long
JWT_EXPIRES_IN=7d
PORT=5000
AI_SERVICE_URL=http://localhost:8000
FRONTEND_URL=http://localhost:4200
```

For hosted PostgreSQL, set `DATABASE_URL` and `DB_SSL=true` instead of the individual `DB_*` values.
Neon CLI credentials stored in the repository-root `.env.local` are also loaded by the backend; `.env.local` is git-ignored.

### 2. Backend
```bash
cd backend
npm install
npm run dev
# Server runs on http://localhost:5000
```

### 3. AI Service
```bash
cd ai-service
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
# Runs on http://localhost:8000
```

### 4. Frontend
```bash
cd frontend
npm install
npm start
# Runs on http://localhost:4200
```

---

## ✅ What's Already Implemented

- [x] Database schema + migrations (users, employees, projects, project_members, tasks, sessions)
- [x] Auth: signup, login, logout, /me, session-based with 20-min inactivity timeout
- [x] Owner/Employee role system with `owner_id` tenant isolation
- [x] Owner member management (add/remove/list members)
- [x] Project CRUD (owner only)
- [x] Project member assignment (owner adds employees to projects)
- [x] Task CRUD (owner creates/updates/deletes, employees update own task status)
- [x] Employee CRUD (owner-scoped)
- [x] Dashboard stats endpoint
- [x] Frontend: Angular standalone components for login, signup, dashboard, projects, tasks, employees, layout
- [x] Frontend: AuthService with session management + inactivity timer
- [x] Frontend: AuthInterceptor (auto-attach JWT + session key)
- [x] Frontend: AuthGuard + OwnerGuard route guards
- [x] Frontend: ProjectService, TaskService, EmployeeService

---

## 📋 TODO (Next tasks — one at a time)

1. **Socket.io real-time backend** — wire up `socket.io` in `app.js`/`server.js`; emit events on task/project/comment changes.
2. **Socket.io real-time frontend** — create `SocketService`; connect Kanban board to live events.
3. **AI Service** — build FastAPI app (`app/main.py`) with `/analyze` endpoint using HuggingFace zero-shot + rule-based priority.
4. **Backend AI integration** — call AI service from `taskController.createTask`; add `category`, `priority`, `ai_summary` columns to migrations + tasks table.
5. **Comments feature** — DB table + migration + controller + routes + frontend component.
6. **Dashboard charts** — Chart.js integration with task status distribution data.
7. **Frontend TypeScript models** — define shared interfaces in `models/`.

---

## 🚀 Deployment checklist

The app can be deployed on separate frontend, Node API, AI API, and PostgreSQL hosts. Before building/deploying:

1. Set `frontend/public/runtime-config.js`:
   - `apiBaseUrl`: the Node API URL ending in `/api` (for example, `https://api.example.com/api`; use `/api` if the API is reverse-proxied on the same origin).
   - `socketUrl`: the Node API origin without `/api` (for example, `https://api.example.com`).
2. Set backend environment variables from `backend/.env.example`:
   - `NODE_ENV=production`
   - `JWT_SECRET`: a private random secret of at least 32 characters.
   - `FRONTEND_URLS`: the exact frontend origin(s), comma-separated, including `https://`.
   - `DATABASE_URL` and `DB_SSL=true` when using a hosted PostgreSQL provider.
   - `AI_SERVICE_URL` to the deployed Python service if task AI analysis is required.
3. Configure the frontend host to serve Angular's `index.html` for client-side routes, then run `npm run build` in `frontend/`.
4. Configure the backend host to run `npm start` in `backend/`. It checks the database, runs pending migrations, and then starts the HTTP and Socket.io server.
5. Use HTTPS for the frontend and API. Do not put database credentials, JWT secrets, or other private values in `runtime-config.js`.

The Angular production build keeps the initial bundle under its 500 kB budget; Chart.js is loaded as a separate lazy chunk when the dashboard charts are needed.

---

*Built as a portfolio project showcasing full-stack + AI integration skills (15 LPA level).*
