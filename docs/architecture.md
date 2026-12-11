# BenchBridge Architecture

## System Architecture Diagram

```mermaid
flowchart LR
    UI["HTML5 + CSS3 + Vanilla JS (ES6+) + Chart.js (Port 5173 / 80)"] -->|HTTPS / REST + JWT| SEC["Spring Security + JWT Filter"]
    SEC --> CTRL["REST Controllers (/api/*)"]
    CTRL --> SVC["Business Services Layer"]
    SVC --> ME["MatchingEngineService (Deterministic Weighted Scoring)"]
    SVC --> SG["SkillGapService"]
    SVC --> LS["LearningService"]
    SVC --> SIM["SimulationService"]
    SVC --> AL["AllocationService (@Transactional)"]
    SVC --> AN["AnalyticsService"]
    SVC --> REPO["Spring Data JPA Repositories"]
    REPO --> DB[("MySQL 8.0 + Flyway Migrations")]
```

## Matching Engine Formula

$$\text{Match Score} = \frac{\sum (\text{Weight}_i \times \min(\text{EmployeeProficiency}_i, \text{RequiredProficiency}_i))}{\sum (\text{Weight}_i \times \text{RequiredProficiency}_i)} \times 100$$

### Eligibility Rules
1. Mandatory skills must be present (`employeeProficiency > 0`), otherwise candidate is `NOT_ELIGIBLE`.
2. Candidates with status `ALLOCATED`, `UNAVAILABLE`, or `NOTICE_PERIOD` are `NOT_ELIGIBLE`.
3. `availabilityDate` must be on or before `project.startDate`.
4. `employee.yearsOfExperience` must satisfy `project.minExperienceYears`.
