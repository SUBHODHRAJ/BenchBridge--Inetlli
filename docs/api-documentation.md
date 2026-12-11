# BenchBridge REST API Documentation

Base URL: `http://localhost:8080/api`
Authentication: `Authorization: Bearer <JWT>`

## Authentication & Users
- `POST /auth/login` — Authenticate and receive JWT + user summary (Public)
- `POST /auth/register` — Register an `EMPLOYEE` account (Public)
- `GET /auth/me` — Current authenticated user profile
- `GET /users` — List all users (`ADMIN`)
- `POST /users` — Create user with specific role (`ADMIN`)
- `PUT /users/{id}/status` — Activate/deactivate or update role (`ADMIN`)

## Employees, Departments & Skills
- `GET /employees` — Paginated search & filter (`ADMIN`, `RESOURCE_MANAGER`, `PROJECT_MANAGER`)
- `GET /employees/me` — Logged-in employee's profile
- `GET /employees/{id}` — Employee profile by ID
- `POST /employees` — Create employee (`ADMIN`, `RESOURCE_MANAGER`)
- `PUT /employees/{id}` — Update profile (employees cannot alter `allocationStatus`)
- `GET /employees/{id}/skills` — List employee skills
- `POST /employees/{id}/skills` — Add skill (duplicate rejected)
- `PUT /employees/{id}/skills/{skillId}` — Update proficiency (1–5)
- `DELETE /employees/{id}/skills/{skillId}` — Remove skill
- `POST /employees/{id}/skills/{skillId}/verify` — Manager reassessment verification (`ADMIN`, `RESOURCE_MANAGER`)
- `GET /departments`, `POST /departments` (`ADMIN`)
- `GET /skills`, `POST /skills` (`ADMIN`, `RESOURCE_MANAGER`)

## Bench Management
- `GET /bench` — Filter & sort bench employees (`ADMIN`, `RESOURCE_MANAGER`, `PROJECT_MANAGER`)
- `GET /bench/analytics` — Bench count, average days, risk distribution
- `GET /bench/{employeeId}/history` — Bench status transition history

## Projects
- `GET /projects` — Paginated project search & filter
- `GET /projects/{id}` — Project details & skill requirements
- `POST /projects` — Create project (skill weights must total 100%) (`ADMIN`, `PROJECT_MANAGER`, `RESOURCE_MANAGER`)
- `PUT /projects/{id}` — Update project
- `POST /projects/{id}/requirements` — Replace project skill requirements (total weight = 100%)
- `DELETE /projects/{id}` — Delete project (`ADMIN`, `PROJECT_MANAGER`)

## Matching, Skill Gaps & Simulation
- `POST /matching/projects/{projectId}` — Run deterministic matching engine & persist results
- `GET /matching/projects/{projectId}/results` — Retrieve persisted match results
- `GET /matching/employees/{employeeId}` — Compute live project matches for an employee
- `GET /skill-gaps/employee/{employeeId}/project/{projectId}` — Skill gap report
- `POST /simulation/project-readiness` — Simulate proficiency improvements without modifying profile
- `POST /simulation/what-if-team` — Evaluate combined team skill coverage for a project

## Learning Paths
- `GET /learning/resources` — List learning catalog
- `POST /learning/resources` — Add learning resource (`ADMIN`, `RESOURCE_MANAGER`)
- `POST /learning/paths` — Generate prioritized roadmap from skill gaps
- `GET /learning/paths/{employeeId}` — Get employee roadmaps & progress
- `PUT /learning/progress/{id}` — Update progress (`NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`) & request reassessment

## Allocations & Analytics
- `POST /allocations` — Submit allocation request (`ADMIN`, `RESOURCE_MANAGER`, `PROJECT_MANAGER`)
- `GET /allocations` — List allocations
- `PUT /allocations/{id}/approve` — Transactional approval; transitions employee to `ALLOCATED` (`ADMIN`, `RESOURCE_MANAGER`)
- `PUT /allocations/{id}/cancel` — Cancel allocation
- `GET /allocations/{id}/history` — Allocation status history
- `GET /analytics/overview`, `GET /analytics/bench`, `GET /analytics/skills`, `GET /analytics/projects`
- `GET /audit-logs` (`ADMIN`, `RESOURCE_MANAGER`)
- `GET /config`, `PUT /config` (`ADMIN`)
