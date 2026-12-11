CREATE TABLE roles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE departments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    code VARCHAR(20) NOT NULL UNIQUE,
    description VARCHAR(500),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    role_id BIGINT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id),
    INDEX idx_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE employees (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNIQUE,
    employee_code VARCHAR(30) NOT NULL UNIQUE,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    department_id BIGINT NOT NULL,
    designation VARCHAR(120) NOT NULL,
    years_of_experience DECIMAL(4,1) NOT NULL DEFAULT 0.0,
    employment_status VARCHAR(40) NOT NULL DEFAULT 'ACTIVE',
    allocation_status VARCHAR(40) NOT NULL DEFAULT 'BENCH',
    bench_start_date DATE,
    availability_date DATE,
    preferred_domains VARCHAR(255),
    preferred_project_type VARCHAR(120),
    location VARCHAR(120),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_employees_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_employees_department FOREIGN KEY (department_id) REFERENCES departments(id),
    INDEX idx_employees_status (allocation_status),
    INDEX idx_employees_department (department_id),
    INDEX idx_employees_bench_start (bench_start_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE skills (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    category VARCHAR(80) NOT NULL,
    description VARCHAR(500),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_skills_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE employee_skills (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    proficiency_level INT NOT NULL,
    years_of_experience DECIMAL(4,1) NOT NULL DEFAULT 0.0,
    last_used_date DATE,
    certification VARCHAR(200),
    verified BOOLEAN NOT NULL DEFAULT TRUE,
    reassessment_requested BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_emp_skills_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    CONSTRAINT fk_emp_skills_skill FOREIGN KEY (skill_id) REFERENCES skills(id),
    CONSTRAINT uq_employee_skill UNIQUE (employee_id, skill_id),
    CONSTRAINT chk_emp_proficiency CHECK (proficiency_level BETWEEN 1 AND 5),
    INDEX idx_emp_skills_employee (employee_id),
    INDEX idx_emp_skills_skill (skill_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE projects (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    project_code VARCHAR(30) NOT NULL UNIQUE,
    name VARCHAR(180) NOT NULL,
    client_name VARCHAR(150) NOT NULL,
    description TEXT,
    technology_domain VARCHAR(120) NOT NULL,
    start_date DATE NOT NULL,
    expected_end_date DATE,
    status VARCHAR(40) NOT NULL DEFAULT 'OPEN',
    required_employees INT NOT NULL DEFAULT 1,
    min_experience_years DECIMAL(4,1) NOT NULL DEFAULT 0.0,
    max_experience_years DECIMAL(4,1),
    location_mode VARCHAR(80) NOT NULL DEFAULT 'HYBRID',
    priority VARCHAR(30) NOT NULL DEFAULT 'MEDIUM',
    created_by_user_id BIGINT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_projects_creator FOREIGN KEY (created_by_user_id) REFERENCES users(id),
    INDEX idx_projects_status (status),
    INDEX idx_projects_domain (technology_domain)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE project_skill_requirements (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    required_proficiency INT NOT NULL,
    importance_weight INT NOT NULL,
    mandatory BOOLEAN NOT NULL DEFAULT FALSE,
    min_years_experience DECIMAL(4,1) NOT NULL DEFAULT 0.0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_proj_req_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    CONSTRAINT fk_proj_req_skill FOREIGN KEY (skill_id) REFERENCES skills(id),
    CONSTRAINT uq_project_skill UNIQUE (project_id, skill_id),
    CONSTRAINT chk_req_proficiency CHECK (required_proficiency BETWEEN 1 AND 5),
    CONSTRAINT chk_req_weight CHECK (importance_weight BETWEEN 1 AND 100),
    INDEX idx_proj_req_project (project_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE match_results (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT NOT NULL,
    employee_id BIGINT NOT NULL,
    compatibility_score DECIMAL(5,2) NOT NULL,
    eligibility_status VARCHAR(40) NOT NULL,
    classification VARCHAR(40) NOT NULL,
    experience_match BOOLEAN NOT NULL,
    availability_match BOOLEAN NOT NULL,
    explanation TEXT NOT NULL,
    matching_skills_json TEXT,
    missing_skills_json TEXT,
    underdeveloped_skills_json TEXT,
    mandatory_failures_json TEXT,
    calculated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_match_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    CONSTRAINT fk_match_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    INDEX idx_match_project (project_id),
    INDEX idx_match_employee (employee_id),
    INDEX idx_match_score (compatibility_score)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE skill_gaps (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    project_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    current_proficiency INT NOT NULL,
    required_proficiency INT NOT NULL,
    gap_severity VARCHAR(30) NOT NULL,
    mandatory BOOLEAN NOT NULL,
    importance_weight INT NOT NULL,
    priority_rank INT NOT NULL,
    analyzed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_gap_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    CONSTRAINT fk_gap_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    CONSTRAINT fk_gap_skill FOREIGN KEY (skill_id) REFERENCES skills(id),
    INDEX idx_gap_emp_proj (employee_id, project_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE learning_resources (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    skill_id BIGINT NOT NULL,
    description VARCHAR(600),
    resource_type VARCHAR(40) NOT NULL,
    difficulty_level VARCHAR(30) NOT NULL,
    estimated_hours INT NOT NULL DEFAULT 4,
    resource_url VARCHAR(500) NOT NULL,
    certification_available BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_lr_skill FOREIGN KEY (skill_id) REFERENCES skills(id),
    INDEX idx_lr_skill (skill_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE learning_paths (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    target_project_id BIGINT,
    title VARCHAR(200) NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'IN_PROGRESS',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_lp_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    CONSTRAINT fk_lp_project FOREIGN KEY (target_project_id) REFERENCES projects(id) ON DELETE SET NULL,
    INDEX idx_lp_employee (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE learning_path_items (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    learning_path_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    learning_resource_id BIGINT NOT NULL,
    priority VARCHAR(30) NOT NULL,
    estimated_hours INT NOT NULL,
    sequence_order INT NOT NULL,
    CONSTRAINT fk_lpi_path FOREIGN KEY (learning_path_id) REFERENCES learning_paths(id) ON DELETE CASCADE,
    CONSTRAINT fk_lpi_skill FOREIGN KEY (skill_id) REFERENCES skills(id),
    CONSTRAINT fk_lpi_resource FOREIGN KEY (learning_resource_id) REFERENCES learning_resources(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE employee_learning_progress (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    learning_path_item_id BIGINT NOT NULL UNIQUE,
    employee_id BIGINT NOT NULL,
    progress_status VARCHAR(30) NOT NULL DEFAULT 'NOT_STARTED',
    progress_percent INT NOT NULL DEFAULT 0,
    started_at TIMESTAMP NULL,
    completed_at TIMESTAMP NULL,
    reassessment_requested BOOLEAN NOT NULL DEFAULT FALSE,
    manager_verified BOOLEAN NOT NULL DEFAULT FALSE,
    notes VARCHAR(500),
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_elp_item FOREIGN KEY (learning_path_item_id) REFERENCES learning_path_items(id) ON DELETE CASCADE,
    CONSTRAINT fk_elp_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    INDEX idx_elp_employee (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE allocations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT NOT NULL,
    employee_id BIGINT NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'SHORTLISTED',
    allocation_percentage INT NOT NULL DEFAULT 100,
    start_date DATE NOT NULL,
    end_date DATE,
    match_score_at_allocation DECIMAL(5,2),
    requested_by_user_id BIGINT,
    approved_by_user_id BIGINT,
    notes VARCHAR(500),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_alloc_project FOREIGN KEY (project_id) REFERENCES projects(id),
    CONSTRAINT fk_alloc_employee FOREIGN KEY (employee_id) REFERENCES employees(id),
    CONSTRAINT fk_alloc_req_by FOREIGN KEY (requested_by_user_id) REFERENCES users(id),
    CONSTRAINT fk_alloc_app_by FOREIGN KEY (approved_by_user_id) REFERENCES users(id),
    INDEX idx_alloc_project (project_id),
    INDEX idx_alloc_employee (employee_id),
    INDEX idx_alloc_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE allocation_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    allocation_id BIGINT NOT NULL,
    employee_id BIGINT NOT NULL,
    project_id BIGINT NOT NULL,
    previous_status VARCHAR(40),
    new_status VARCHAR(40) NOT NULL,
    changed_by_user_id BIGINT,
    remarks VARCHAR(500),
    changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ah_allocation FOREIGN KEY (allocation_id) REFERENCES allocations(id) ON DELETE CASCADE,
    CONSTRAINT fk_ah_employee FOREIGN KEY (employee_id) REFERENCES employees(id),
    CONSTRAINT fk_ah_project FOREIGN KEY (project_id) REFERENCES projects(id),
    CONSTRAINT fk_ah_user FOREIGN KEY (changed_by_user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE bench_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    status_from VARCHAR(40),
    status_to VARCHAR(40) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE,
    duration_days INT DEFAULT 0,
    notes VARCHAR(500),
    recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_bh_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    INDEX idx_bh_employee (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audit_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    actor_email VARCHAR(150) NOT NULL,
    actor_role VARCHAR(50) NOT NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(80) NOT NULL,
    entity_id VARCHAR(80),
    details TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_entity (entity_type, entity_id),
    INDEX idx_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE system_configurations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    config_key VARCHAR(100) NOT NULL UNIQUE,
    config_value VARCHAR(255) NOT NULL,
    description VARCHAR(500),
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
