# BenchBridge Entity-Relationship Diagram

```mermaid
erDiagram
    ROLES ||--o{ USERS : "assigned to"
    USERS ||--o| EMPLOYEES : "linked to"
    DEPARTMENTS ||--o{ EMPLOYEES : "contains"
    EMPLOYEES ||--o{ EMPLOYEE_SKILLS : "possesses"
    SKILLS ||--o{ EMPLOYEE_SKILLS : "rated in"

    USERS ||--o{ PROJECTS : "creates"
    PROJECTS ||--o{ PROJECT_SKILL_REQUIREMENTS : "requires"
    SKILLS ||--o{ PROJECT_SKILL_REQUIREMENTS : "referenced by"

    PROJECTS ||--o{ MATCH_RESULTS : "evaluated for"
    EMPLOYEES ||--o{ MATCH_RESULTS : "scored in"

    EMPLOYEES ||--o{ SKILL_GAPS : "has"
    PROJECTS ||--o{ SKILL_GAPS : "against"
    SKILLS ||--o{ SKILL_GAPS : "gap in"

    SKILLS ||--o{ LEARNING_RESOURCES : "taught by"
    EMPLOYEES ||--o{ LEARNING_PATHS : "follows"
    PROJECTS ||--o{ LEARNING_PATHS : "targets"
    LEARNING_PATHS ||--o{ LEARNING_PATH_ITEMS : "contains"
    LEARNING_RESOURCES ||--o{ LEARNING_PATH_ITEMS : "uses"
    LEARNING_PATH_ITEMS ||--|| EMPLOYEE_LEARNING_PROGRESS : "tracked by"

    PROJECTS ||--o{ ALLOCATIONS : "staffed via"
    EMPLOYEES ||--o{ ALLOCATIONS : "assigned in"
    ALLOCATIONS ||--o{ ALLOCATION_HISTORY : "logs"
    EMPLOYEES ||--o{ BENCH_HISTORY : "tracks"
```
