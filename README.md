# BenchBridge — Intelligent Employee Bench Management, Skill Development & Project Allocation Platform

BenchBridge is an enterprise workforce optimization platform built with **Java 21**, **Spring Boot 3**, **MySQL 8.0**, and **HTML5, CSS3, and Vanilla JavaScript (ES6+)** using the native Fetch API, Chart.js, and Lucide Icons. It transforms unallocated bench employees into project-ready talent using a deterministic, explainable, rule-based matching engine, automated skill-gap analysis, personalized learning roadmaps, readiness simulation, and manager-controlled resource allocation.

---

## Core Modules

1. **Authentication & RBAC** — JWT authentication with BCrypt password hashing and four roles: `ADMIN`, `EMPLOYEE`, `RESOURCE_MANAGER`, `PROJECT_MANAGER`.
2. **Employee Skill Intelligence** — Profiles, skill matrix (1–5 proficiency), duplicate-skill prevention, certifications, and manager reassessment verification.
3. **Bench Management** — Date-driven bench duration calculation, configurable bench-risk thresholds (`0-15d` Normal, `16-30d` Attention, `31-60d` High Risk, `>60d` Critical), and bench transition history.
4. **Project Management** — Project creation with mandatory/optional skill requirements and strict 100% weight validation.
5. **Intelligent Project Matching Engine** — Deterministic weighted scoring:
   `Match Score = SUM(Weight * min(EmployeeProficiency, RequiredProficiency)) / SUM(Weight * RequiredProficiency) * 100`
   with mandatory skill checks, minimum experience validation, availability checks, and full candidate explanations.
6. **Skill Gap Analyzer** — Prioritized gap severity (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `NONE`).
7. **Personalized Learning Path Planner** — Maps skill gaps to database-backed learning resources, tracks progress (`NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`), and supports reassessment requests without auto-upgrading proficiency.
8. **Bench-to-Project Readiness Simulator** — Simulates training impact on compatibility score without altering actual employee records.
9. **Transactional Resource Allocation** — Shortlist, approval, headcount enforcement, double-allocation prevention, automatic `BENCH -> ALLOCATED` transition, and audit history.
10. **Workforce Analytics & What-If Team Analysis** — Real-time Chart.js dashboards, skill demand vs. bench supply shortage analysis, and multi-candidate team coverage simulation.

---

## Role-Specific Workspaces & Permission Matrix

| Capability | `ADMIN` | `RESOURCE_MANAGER` | `PROJECT_MANAGER` | `EMPLOYEE` |
|---|---|---|---|---|
| Dedicated Dashboard | Organization Overview | **Workforce Command Center** (`/api/analytics/rm-dashboard`) | **Project Command Center** (`/api/analytics/pm-dashboard`) | Employee Readiness Overview |
| Employees & Skills | Full CRUD + Verify | Full CRUD + Verify Reassessments | Read-only Talent Discovery | Self Profile & Skills Only |
| Bench Management | Full Access | Full Access (Bench Intelligence) | **Blocked (403 & hidden)** | Own Bench History Only |
| Projects & Requirements | Full Access | View Resource Demand | Create & Manage **Own** Projects | View Open Projects |
| Project Matching & Team Studio | Workforce-Wide | Workforce-Wide | Restricted to **Own** Projects | View Matching Projects |
| Allocation Workflow | Approve / Reject / Cancel | **Approve / Reject** / Cancel | Shortlist / Submit / Cancel Own | View Own Allocations |
| Users, Audit & Compliance | Full Access | Users & Audit Access | **Blocked (403 & hidden)** | Blocked (403) |

---

## Demo Accounts (Development Only)

All seeded development accounts use the default dev password configured via `DEMO_USER_PASSWORD` (default: `BenchBridge@2026`):

| Role | Email |
|---|---|
| Admin | `admin@benchbridge.io` |
| Resource Manager | `rm1@benchbridge.io` |
| Project Manager | `pm1@benchbridge.io` |
| Employee | `employee1@benchbridge.io` |

> **Security Note:** Never use development seed passwords in production. Set `DB_PASSWORD`, `JWT_SECRET`, and `DEMO_USER_PASSWORD` via environment variables.

---

## Local Development Setup

### Prerequisites
- Java 21+
- Maven 3.9+
- Node.js 20+ & npm
- MySQL 8.0+

### 1. Database Setup
Create the MySQL database:
```sql
CREATE DATABASE IF NOT EXISTS benchbridge CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```
Flyway (`src/main/resources/db/migration/V1__init_schema.sql`) automatically creates all tables, foreign keys, indexes, and constraints on startup, and `DataSeeder` seeds realistic initial data.

### 2. Run Backend
```bash
cd backend
export DB_USERNAME=root
export DB_PASSWORD=<your_mysql_password>
mvn spring-boot:run
```
Backend runs at `http://localhost:8080`.

### 3. Run Frontend (Static HTML/CSS/JS)
```bash
cd frontend
npx --yes serve . -l 5173
```
(Or use Python `python -m http.server 5173` or VS Code Live Server on port 5173.)
Frontend runs at `http://localhost:5173` and communicates directly with `http://localhost:8080/api`.

### 4. Backend Tests
```bash
cd backend && mvn test
```

---

## Docker Deployment

1. Copy `.env.example` to `.env` and set secure values for `DB_PASSWORD`, `MYSQL_ROOT_PASSWORD`, and `JWT_SECRET`.
2. Start the full stack:
```bash
docker compose up --build -d
```
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8080/api`
- MySQL: `localhost:3306`

---

## Documentation
- [ER Diagram](docs/er-diagram.md)
- [Architecture & Matching Formula](docs/architecture.md)
- [REST API Documentation](docs/api-documentation.md)
- [Postman Collection](docs/BenchBridge.postman_collection.json)
