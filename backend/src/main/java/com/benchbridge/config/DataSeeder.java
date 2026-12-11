package com.benchbridge.config;

import com.benchbridge.entity.*;
import com.benchbridge.enums.*;
import com.benchbridge.repository.*;
import com.benchbridge.service.MatchingEngineService;
import com.benchbridge.service.SkillGapService;
import com.benchbridge.service.SystemConfigService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@Component
@Profile("!test")
public class DataSeeder implements CommandLineRunner {

    private final RoleRepository roleRepository;
    private final DepartmentRepository departmentRepository;
    private final UserRepository userRepository;
    private final EmployeeRepository employeeRepository;
    private final SkillRepository skillRepository;
    private final EmployeeSkillRepository employeeSkillRepository;
    private final ProjectRepository projectRepository;
    private final ProjectSkillRequirementRepository requirementRepository;
    private final LearningResourceRepository resourceRepository;
    private final LearningPathRepository learningPathRepository;
    private final LearningPathItemRepository learningPathItemRepository;
    private final EmployeeLearningProgressRepository progressRepository;
    private final AllocationRepository allocationRepository;
    private final AllocationHistoryRepository allocationHistoryRepository;
    private final BenchHistoryRepository benchHistoryRepository;
    private final SystemConfigurationRepository configRepository;
    private final PasswordEncoder passwordEncoder;
    private final MatchingEngineService matchingEngineService;
    private final SkillGapService skillGapService;
    private final String demoPassword;

    public DataSeeder(
            RoleRepository roleRepository,
            DepartmentRepository departmentRepository,
            UserRepository userRepository,
            EmployeeRepository employeeRepository,
            SkillRepository skillRepository,
            EmployeeSkillRepository employeeSkillRepository,
            ProjectRepository projectRepository,
            ProjectSkillRequirementRepository requirementRepository,
            LearningResourceRepository resourceRepository,
            LearningPathRepository learningPathRepository,
            LearningPathItemRepository learningPathItemRepository,
            EmployeeLearningProgressRepository progressRepository,
            AllocationRepository allocationRepository,
            AllocationHistoryRepository allocationHistoryRepository,
            BenchHistoryRepository benchHistoryRepository,
            SystemConfigurationRepository configRepository,
            PasswordEncoder passwordEncoder,
            MatchingEngineService matchingEngineService,
            SkillGapService skillGapService,
            @Value("${app.seed.demo-password:BenchBridge@2026}") String demoPassword) {
        this.roleRepository = roleRepository;
        this.departmentRepository = departmentRepository;
        this.userRepository = userRepository;
        this.employeeRepository = employeeRepository;
        this.skillRepository = skillRepository;
        this.employeeSkillRepository = employeeSkillRepository;
        this.projectRepository = projectRepository;
        this.requirementRepository = requirementRepository;
        this.resourceRepository = resourceRepository;
        this.learningPathRepository = learningPathRepository;
        this.learningPathItemRepository = learningPathItemRepository;
        this.progressRepository = progressRepository;
        this.allocationRepository = allocationRepository;
        this.allocationHistoryRepository = allocationHistoryRepository;
        this.benchHistoryRepository = benchHistoryRepository;
        this.configRepository = configRepository;
        this.passwordEncoder = passwordEncoder;
        this.matchingEngineService = matchingEngineService;
        this.skillGapService = skillGapService;
        this.demoPassword = demoPassword;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepository.count() > 0) {
            return;
        }

        seedConfigs();
        Map<RoleName, Role> roles = seedRoles();
        Map<String, Department> depts = seedDepartments();
        Map<String, Skill> skills = seedSkills();

        String encoded = passwordEncoder.encode(demoPassword);

        // 1 Admin, 2 Resource Managers, 2 Project Managers
        User admin = userRepository.save(new User("admin@benchbridge.io", encoded, "Elena Vance", roles.get(RoleName.ADMIN)));
        User rm1 = userRepository.save(new User("rm1@benchbridge.io", encoded, "Marcus Sterling", roles.get(RoleName.RESOURCE_MANAGER)));
        userRepository.save(new User("rm2@benchbridge.io", encoded, "Priya Nair", roles.get(RoleName.RESOURCE_MANAGER)));
        User pm1 = userRepository.save(new User("pm1@benchbridge.io", encoded, "David Chen", roles.get(RoleName.PROJECT_MANAGER)));
        User pm2 = userRepository.save(new User("pm2@benchbridge.io", encoded, "Sofia Martinez", roles.get(RoleName.PROJECT_MANAGER)));

        // 15 Employees with diverse profiles, bench durations, and skill levels
        List<Employee> employees = seedEmployees(roles.get(RoleName.EMPLOYEE), encoded, depts, skills);

        // 5 Projects with 25 total skill requirements (100% weight per project)
        List<Project> projects = seedProjects(pm1, pm2, skills);

        // 18 Learning Resources
        Map<String, LearningResource> resourcesBySkill = seedLearningResources(skills);

        // Sample Allocation for an already allocated employee (EMP-014 & EMP-015)
        seedAllocations(projects, employees, rm1, pm1);

        // Sample Learning Path & Progress for EMP-002 (partial match needing Microservices & AWS)
        seedSampleLearningPath(employees.get(1), projects.get(0), skills, resourcesBySkill);

        // Run initial matching and gap analysis for open projects so analytics & dashboards are populated
        for (Project project : projects) {
            if (project.getStatus() == ProjectStatus.OPEN || project.getStatus() == ProjectStatus.STAFFING) {
                matchingEngineService.runMatchingForProject(project.getId());
                for (int i = 0; i < Math.min(5, employees.size()); i++) {
                    skillGapService.analyzeSkillGaps(employees.get(i).getId(), project.getId());
                }
            }
        }
    }

    private void seedConfigs() {
        configRepository.saveAll(List.of(
                new SystemConfiguration(SystemConfigService.BENCH_NORMAL_MAX, "15", "Max days on bench for NORMAL risk"),
                new SystemConfiguration(SystemConfigService.BENCH_ATTENTION_MAX, "30", "Max days on bench for ATTENTION risk"),
                new SystemConfiguration(SystemConfigService.BENCH_HIGH_MAX, "60", "Max days on bench for HIGH_RISK"),
                new SystemConfiguration(SystemConfigService.MATCH_EXCELLENT_MIN, "85", "Minimum score for EXCELLENT_MATCH"),
                new SystemConfiguration(SystemConfigService.MATCH_STRONG_MIN, "70", "Minimum score for STRONG_MATCH"),
                new SystemConfiguration(SystemConfigService.MATCH_PARTIAL_MIN, "50", "Minimum score for PARTIAL_MATCH")
        ));
    }

    private Map<RoleName, Role> seedRoles() {
        Map<RoleName, Role> map = new EnumMap<>(RoleName.class);
        for (RoleName rn : RoleName.values()) {
            map.put(rn, roleRepository.save(new Role(rn)));
        }
        return map;
    }

    private Map<String, Department> seedDepartments() {
        Map<String, Department> map = new LinkedHashMap<>();
        map.put("ENG", departmentRepository.save(new Department("Engineering & Cloud", "ENG", "Core Java, Full Stack, and Cloud Engineering")));
        map.put("DATA", departmentRepository.save(new Department("Data & Analytics", "DATA", "Data Engineering, ETL, and BI Platforms")));
        map.put("MOD", departmentRepository.save(new Department("Enterprise Modernization", "MOD", "Legacy Re-platforming and Microservices")));
        map.put("DEVOPS", departmentRepository.save(new Department("Quality & DevOps", "DEVOPS", "CI/CD, Containers, and SRE")));
        return map;
    }

    private Map<String, Skill> seedSkills() {
        List<Skill> list = skillRepository.saveAll(List.of(
                new Skill("Java", "Backend", "Core Java 17/21 and OOP"),
                new Skill("Spring Boot", "Backend", "Spring Boot, Spring Web, Spring Security"),
                new Skill("Microservices", "Architecture", "Distributed systems and RESTful microservices"),
                new Skill("SQL", "Database", "Relational databases, MySQL, PostgreSQL"),
                new Skill("React", "Frontend", "React.js, Hooks, State Management"),
                new Skill("JavaScript", "Frontend", "Modern ES6+ JavaScript"),
                new Skill("Tailwind CSS", "Frontend", "Utility-first responsive UI styling"),
                new Skill("AWS", "Cloud", "Amazon Web Services EC2, S3, RDS, ECS"),
                new Skill("Docker", "DevOps", "Containerization and Docker Compose"),
                new Skill("Kubernetes", "DevOps", "Container orchestration and Helm"),
                new Skill("Python", "Data", "Python for data pipelines and automation"),
                new Skill("Apache Spark", "Data", "Distributed data processing"),
                new Skill("Kafka", "Streaming", "Event-driven streaming with Apache Kafka"),
                new Skill("CI/CD", "DevOps", "GitHub Actions, Jenkins, automated pipelines"),
                new Skill("REST APIs", "Backend", "API design, OpenAPI, security"),
                new Skill("System Design", "Architecture", "Scalable enterprise architecture"),
                new Skill("Terraform", "Cloud", "Infrastructure as Code"),
                new Skill("Hibernate/JPA", "Backend", "ORM and database persistence")
        ));
        Map<String, Skill> map = new LinkedHashMap<>();
        list.forEach(s -> map.put(s.getName(), s));
        return map;
    }

    private List<Employee> seedEmployees(Role empRole, String encodedPwd, Map<String, Department> depts, Map<String, Skill> skills) {
        LocalDate today = LocalDate.now();
        List<Employee> created = new ArrayList<>();

        created.add(createEmp("EMP-001", "Aarav Sharma", "employee1@benchbridge.io", encodedPwd, empRole,
                depts.get("ENG"), "Senior Java Developer", "6.5", AllocationStatus.BENCH, today.minusDays(10), today,
                "Java Backend, Cloud", "Enterprise Modernization", "Bengaluru",
                Map.of("Java", 5, "Spring Boot", 5, "SQL", 4, "Microservices", 4, "AWS", 3, "Docker", 4), skills));

        created.add(createEmp("EMP-002", "Neha Kapoor", "neha.kapoor@benchbridge.io", encodedPwd, empRole,
                depts.get("ENG"), "Java Engineer", "4.0", AllocationStatus.BENCH, today.minusDays(24), today,
                "Java Backend", "Microservices", "Hyderabad",
                Map.of("Java", 5, "Spring Boot", 4, "SQL", 4, "Microservices", 2, "Docker", 1), skills));

        created.add(createEmp("EMP-003", "Liam O'Connor", "liam.oconnor@benchbridge.io", encodedPwd, empRole,
                depts.get("MOD"), "Full Stack Developer", "5.0", AllocationStatus.BENCH, today.minusDays(38), today,
                "Full Stack, React", "Product Engineering", "Remote",
                Map.of("React", 5, "JavaScript", 5, "Tailwind CSS", 4, "Java", 4, "Spring Boot", 3, "SQL", 3), skills));

        created.add(createEmp("EMP-004", "Ananya Iyer", "ananya.iyer@benchbridge.io", encodedPwd, empRole,
                depts.get("DATA"), "Data Engineer", "4.5", AllocationStatus.BENCH, today.minusDays(65), today,
                "Data Engineering", "Analytics Platform", "Chennai",
                Map.of("Python", 5, "SQL", 5, "Apache Spark", 4, "AWS", 4, "Kafka", 3), skills));

        created.add(createEmp("EMP-005", "Rohan Deshmukh", "rohan.deshmukh@benchbridge.io", encodedPwd, empRole,
                depts.get("DEVOPS"), "Cloud DevOps Engineer", "5.5", AllocationStatus.BENCH, today.minusDays(18), today,
                "Cloud Migration", "Infrastructure", "Pune",
                Map.of("AWS", 5, "Docker", 5, "Kubernetes", 4, "Terraform", 4, "CI/CD", 4), skills));

        created.add(createEmp("EMP-006", "Emily Watson", "emily.watson@benchbridge.io", encodedPwd, empRole,
                depts.get("ENG"), "Software Engineer", "2.5", AllocationStatus.TRAINING, today.minusDays(28), today.plusDays(3),
                "Java Backend", "Greenfield", "London",
                Map.of("Java", 3, "Spring Boot", 2, "SQL", 3, "REST APIs", 3), skills));

        created.add(createEmp("EMP-007", "Vikram Malhotra", "vikram.malhotra@benchbridge.io", encodedPwd, empRole,
                depts.get("MOD"), "Lead Architect", "9.0", AllocationStatus.BENCH, today.minusDays(72), today,
                "Application Modernization", "Architecture", "Gurugram",
                Map.of("Java", 5, "Spring Boot", 5, "Microservices", 5, "System Design", 5, "AWS", 4, "Kubernetes", 3), skills));

        created.add(createEmp("EMP-008", "Chloe Bennett", "chloe.bennett@benchbridge.io", encodedPwd, empRole,
                depts.get("ENG"), "Frontend Specialist", "3.5", AllocationStatus.BENCH, today.minusDays(12), today,
                "Full Stack", "SaaS UI", "Remote",
                Map.of("React", 5, "JavaScript", 5, "Tailwind CSS", 5, "REST APIs", 3), skills));

        created.add(createEmp("EMP-009", "Siddharth Verma", "siddharth.verma@benchbridge.io", encodedPwd, empRole,
                depts.get("DATA"), "Junior Data Analyst", "1.5", AllocationStatus.BENCH, today.minusDays(48), today,
                "Data Engineering", "BI", "Noida",
                Map.of("Python", 3, "SQL", 4), skills));

        created.add(createEmp("EMP-010", "Maya Lin", "maya.lin@benchbridge.io", encodedPwd, empRole,
                depts.get("DEVOPS"), "Platform Engineer", "4.0", AllocationStatus.BENCH, today.minusDays(7), today,
                "Cloud Migration", "SRE", "Singapore",
                Map.of("Docker", 4, "Kubernetes", 4, "AWS", 4, "CI/CD", 5, "Python", 3), skills));

        created.add(createEmp("EMP-011", "Karthik Reddy", "karthik.reddy@benchbridge.io", encodedPwd, empRole,
                depts.get("MOD"), "Java Microservices Dev", "6.0", AllocationStatus.BENCH, today.minusDays(33), today,
                "Application Modernization", "Banking", "Hyderabad",
                Map.of("Java", 5, "Spring Boot", 4, "Hibernate/JPA", 4, "Microservices", 4, "Kafka", 3, "SQL", 4), skills));

        created.add(createEmp("EMP-012", "Hannah Brooks", "hannah.brooks@benchbridge.io", encodedPwd, empRole,
                depts.get("ENG"), "Full Stack Engineer", "3.0", AllocationStatus.BENCH, today.minusDays(21), today,
                "Full Stack", "Web Apps", "Toronto",
                Map.of("React", 4, "JavaScript", 4, "Java", 3, "Spring Boot", 3, "SQL", 3), skills));

        created.add(createEmp("EMP-013", "Arjun Mehta", "arjun.mehta@benchbridge.io", encodedPwd, empRole,
                depts.get("DATA"), "Senior Data Engineer", "7.0", AllocationStatus.BENCH, today.minusDays(52), today,
                "Data Engineering", "Streaming", "Mumbai",
                Map.of("Python", 5, "Apache Spark", 5, "Kafka", 4, "SQL", 5, "AWS", 4), skills));

        created.add(createEmp("EMP-014", "Lucas Silva", "lucas.silva@benchbridge.io", encodedPwd, empRole,
                depts.get("ENG"), "Senior Backend Engineer", "6.0", AllocationStatus.ALLOCATED, null, today,
                "Java Backend", "FinTech", "Remote",
                Map.of("Java", 5, "Spring Boot", 5, "SQL", 5, "Docker", 4), skills));

        created.add(createEmp("EMP-015", "Zara Al-Mansoor", "zara.almansoor@benchbridge.io", encodedPwd, empRole,
                depts.get("DEVOPS"), "Cloud Architect", "8.0", AllocationStatus.ALLOCATED, null, today,
                "Cloud Migration", "Enterprise", "Dubai",
                Map.of("AWS", 5, "Terraform", 5, "Kubernetes", 5, "Docker", 5), skills));

        return created;
    }

    private Employee createEmp(
            String code, String name, String email, String encodedPwd, Role role,
            Department dept, String designation, String exp, AllocationStatus status,
            LocalDate benchStart, LocalDate availDate, String domains, String projType, String location,
            Map<String, Integer> skillLevels, Map<String, Skill> allSkills) {

        User user = userRepository.save(new User(email, encodedPwd, name, role));
        Employee emp = new Employee();
        emp.setUser(user);
        emp.setEmployeeCode(code);
        emp.setFullName(name);
        emp.setEmail(email);
        emp.setDepartment(dept);
        emp.setDesignation(designation);
        emp.setYearsOfExperience(new BigDecimal(exp));
        emp.setAllocationStatus(status);
        emp.setBenchStartDate(benchStart);
        emp.setAvailabilityDate(availDate);
        emp.setPreferredDomains(domains);
        emp.setPreferredProjectType(projType);
        emp.setLocation(location);
        Employee saved = employeeRepository.save(emp);

        for (Map.Entry<String, Integer> entry : skillLevels.entrySet()) {
            Skill skill = allSkills.get(entry.getKey());
            if (skill != null) {
                EmployeeSkill es = new EmployeeSkill();
                es.setEmployee(saved);
                es.setSkill(skill);
                es.setProficiencyLevel(entry.getValue());
                es.setYearsOfExperience(new BigDecimal(Math.max(1.0, Double.parseDouble(exp) - 1.0)));
                es.setLastUsedDate(LocalDate.now().minusMonths(1));
                es.setVerified(true);
                employeeSkillRepository.save(es);
            }
        }

        if (status == AllocationStatus.BENCH && benchStart != null) {
            BenchHistory bh = new BenchHistory();
            bh.setEmployee(saved);
            bh.setStatusFrom(AllocationStatus.ALLOCATED.name());
            bh.setStatusTo(AllocationStatus.BENCH.name());
            bh.setStartDate(benchStart);
            bh.setNotes("Entered bench pool after prior engagement");
            benchHistoryRepository.save(bh);
        }
        return saved;
    }

    private List<Project> seedProjects(User pm1, User pm2, Map<String, Skill> skills) {
        LocalDate today = LocalDate.now();
        List<Project> list = new ArrayList<>();

        Project p1 = saveProject("PRJ-101", "Java Backend Modernization", "FinCore Global",
                "Migrate core banking monoliths to Spring Boot 3 microservices on AWS.",
                "Java Backend Development", today.plusDays(7), today.plusMonths(6),
                ProjectStatus.OPEN, 3, "3.0", "8.0", "HYBRID", "HIGH", pm1);
        addReqs(p1, skills, List.of(
                req("Java", 4, 30, true, "2.0"),
                req("Spring Boot", 4, 25, true, "2.0"),
                req("Microservices", 4, 20, false, "1.5"),
                req("SQL", 3, 15, false, "1.0"),
                req("AWS", 3, 10, false, "1.0")
        ));
        list.add(p1);

        Project p2 = saveProject("PRJ-102", "Enterprise SaaS Portal", "NovaHealth",
                "Build a React and Spring Boot customer portal with real-time analytics.",
                "Full Stack Development", today.plusDays(14), today.plusMonths(5),
                ProjectStatus.STAFFING, 2, "2.5", "7.0", "REMOTE", "HIGH", pm1);
        addReqs(p2, skills, List.of(
                req("React", 4, 30, true, "2.0"),
                req("JavaScript", 4, 20, true, "2.0"),
                req("Tailwind CSS", 3, 15, false, "1.0"),
                req("Java", 3, 20, false, "1.5"),
                req("REST APIs", 3, 15, false, "1.0")
        ));
        list.add(p2);

        Project p3 = saveProject("PRJ-103", "AWS Cloud Migration Wave 2", "AeroLogix",
                "Containerize legacy workloads and deploy EKS clusters via Terraform.",
                "Cloud Migration", today.plusDays(10), today.plusMonths(4),
                ProjectStatus.OPEN, 2, "3.5", "9.0", "HYBRID", "CRITICAL", pm2);
        addReqs(p3, skills, List.of(
                req("AWS", 4, 30, true, "2.0"),
                req("Docker", 4, 25, true, "2.0"),
                req("Kubernetes", 4, 20, false, "1.5"),
                req("Terraform", 3, 15, false, "1.0"),
                req("CI/CD", 3, 10, false, "1.0")
        ));
        list.add(p3);

        Project p4 = saveProject("PRJ-104", "Real-Time Telemetry Lakehouse", "GridPulse Energy",
                "Build Kafka-to-Spark streaming pipelines for smart meter telemetry.",
                "Data Engineering", today.plusDays(20), today.plusMonths(8),
                ProjectStatus.OPEN, 2, "3.0", "8.0", "ONSITE", "MEDIUM", pm2);
        addReqs(p4, skills, List.of(
                req("Python", 4, 25, true, "2.0"),
                req("Apache Spark", 4, 25, true, "1.5"),
                req("SQL", 4, 20, false, "2.0"),
                req("Kafka", 3, 15, false, "1.0"),
                req("AWS", 3, 15, false, "1.0")
        ));
        list.add(p4);

        Project p5 = saveProject("PRJ-105", "Core Payment Gateway Rewrite", "PayStream",
                "High-throughput payment gateway modernization with event-driven architecture.",
                "Application Modernization", today.minusDays(30), today.plusMonths(9),
                ProjectStatus.ACTIVE, 2, "4.0", "10.0", "HYBRID", "HIGH", pm1);
        addReqs(p5, skills, List.of(
                req("Java", 5, 30, true, "3.0"),
                req("Spring Boot", 4, 25, true, "2.5"),
                req("System Design", 4, 20, false, "2.0"),
                req("Kafka", 3, 15, false, "1.0"),
                req("Docker", 3, 10, false, "1.0")
        ));
        list.add(p5);

        return list;
    }

    private Project saveProject(
            String code, String name, String client, String desc, String domain,
            LocalDate start, LocalDate end, ProjectStatus status, int reqEmps,
            String minExp, String maxExp, String mode, String priority, User creator) {
        Project p = new Project();
        p.setProjectCode(code);
        p.setName(name);
        p.setClientName(client);
        p.setDescription(desc);
        p.setTechnologyDomain(domain);
        p.setStartDate(start);
        p.setExpectedEndDate(end);
        p.setStatus(status);
        p.setRequiredEmployees(reqEmps);
        p.setMinExperienceYears(new BigDecimal(minExp));
        p.setMaxExperienceYears(new BigDecimal(maxExp));
        p.setLocationMode(mode);
        p.setPriority(priority);
        p.setCreatedBy(creator);
        return projectRepository.save(p);
    }

    private record ReqSpec(String skill, int prof, int weight, boolean mandatory, BigDecimal minExp) {}

    private ReqSpec req(String skill, int prof, int weight, boolean mandatory, String minExp) {
        return new ReqSpec(skill, prof, weight, mandatory, new BigDecimal(minExp));
    }

    private void addReqs(Project p, Map<String, Skill> skills, List<ReqSpec> specs) {
        for (ReqSpec s : specs) {
            ProjectSkillRequirement r = new ProjectSkillRequirement();
            r.setProject(p);
            r.setSkill(skills.get(s.skill()));
            r.setRequiredProficiency(s.prof());
            r.setImportanceWeight(s.weight());
            r.setMandatory(s.mandatory());
            r.setMinYearsExperience(s.minExp());
            requirementRepository.save(r);
        }
    }

    private Map<String, LearningResource> seedLearningResources(Map<String, Skill> skills) {
        Map<String, LearningResource> map = new LinkedHashMap<>();
        List<LearningResource> resources = List.of(
                lr("Java 21 Masterclass (W3Schools)", skills.get("Java"), ResourceType.COURSE, DifficultyLevel.INTERMEDIATE, 16, "https://www.w3schools.com/java/", true),
                lr("Spring Boot 3 Production Patterns (GFG)", skills.get("Spring Boot"), ResourceType.COURSE, DifficultyLevel.INTERMEDIATE, 14, "https://www.geeksforgeeks.org/spring-boot/", true),
                lr("Microservices Architecture Lab (GFG)", skills.get("Microservices"), ResourceType.HANDS_ON_PROJECT, DifficultyLevel.INTERMEDIATE, 20, "https://www.geeksforgeeks.org/microservices/", false),
                lr("AWS Solutions Architect Prep (GFG)", skills.get("AWS"), ResourceType.CERTIFICATION, DifficultyLevel.BEGINNER, 24, "https://www.geeksforgeeks.org/aws-tutorial/", true),
                lr("Docker & Containers Deep Dive (GFG)", skills.get("Docker"), ResourceType.HANDS_ON_PROJECT, DifficultyLevel.BEGINNER, 10, "https://www.geeksforgeeks.org/docker-tutorial/", false),
                lr("Kubernetes in Production (GFG)", skills.get("Kubernetes"), ResourceType.COURSE, DifficultyLevel.INTERMEDIATE, 18, "https://www.geeksforgeeks.org/kubernetes-tutorial/", true),
                lr("Modern React 18 Workshop (W3Schools)", skills.get("React"), ResourceType.COURSE, DifficultyLevel.INTERMEDIATE, 12, "https://www.w3schools.com/react/", false),
                lr("JavaScript ES2024 Essentials (W3Schools)", skills.get("JavaScript"), ResourceType.DOCUMENTATION, DifficultyLevel.BEGINNER, 8, "https://www.w3schools.com/js/", false),
                lr("Tailwind CSS Rapid UI (YouTube)", skills.get("Tailwind CSS"), ResourceType.VIDEO, DifficultyLevel.BEGINNER, 6, "https://www.youtube.com/results?search_query=Tailwind+CSS+Full+Course", false),
                lr("Advanced SQL Query Tuning (W3Schools)", skills.get("SQL"), ResourceType.COURSE, DifficultyLevel.INTERMEDIATE, 10, "https://www.w3schools.com/sql/", false),
                lr("Python for Data Engineering (W3Schools)", skills.get("Python"), ResourceType.COURSE, DifficultyLevel.BEGINNER, 14, "https://www.w3schools.com/python/", false),
                lr("Apache Spark Streaming Guide (GFG)", skills.get("Apache Spark"), ResourceType.DOCUMENTATION, DifficultyLevel.INTERMEDIATE, 16, "https://www.geeksforgeeks.org/apache-spark-tutorial/", false),
                lr("Event-Driven Systems with Kafka (GFG)", skills.get("Kafka"), ResourceType.COURSE, DifficultyLevel.INTERMEDIATE, 14, "https://www.geeksforgeeks.org/apache-kafka/", false),
                lr("Terraform Infrastructure as Code (GFG)", skills.get("Terraform"), ResourceType.CERTIFICATION, DifficultyLevel.INTERMEDIATE, 12, "https://www.geeksforgeeks.org/terraform-tutorial/", true),
                lr("CI/CD Pipelines with GitHub Actions (GFG)", skills.get("CI/CD"), ResourceType.HANDS_ON_PROJECT, DifficultyLevel.BEGINNER, 8, "https://www.geeksforgeeks.org/ci-cd-pipelines/", false),
                lr("Enterprise System Design Blueprints (YouTube)", skills.get("System Design"), ResourceType.VIDEO, DifficultyLevel.ADVANCED, 15, "https://www.youtube.com/results?search_query=System+Design+Full+Course", false),
                lr("REST API Security & Best Practices (GFG)", skills.get("REST APIs"), ResourceType.DOCUMENTATION, DifficultyLevel.INTERMEDIATE, 6, "https://www.geeksforgeeks.org/rest-api-introduction/", false),
                lr("Hibernate & JPA Performance (GFG)", skills.get("Hibernate/JPA"), ResourceType.COURSE, DifficultyLevel.INTERMEDIATE, 10, "https://www.geeksforgeeks.org/hibernate-tutorial/", false)
        );
        for (LearningResource lr : resourceRepository.saveAll(resources)) {
            map.put(lr.getSkill().getName(), lr);
        }
        return map;
    }

    private LearningResource lr(String title, Skill skill, ResourceType type, DifficultyLevel diff, int hours, String url, boolean cert) {
        LearningResource r = new LearningResource();
        r.setTitle(title);
        r.setSkill(skill);
        r.setDescription("Curated enterprise training module for " + skill.getName());
        r.setResourceType(type);
        r.setDifficultyLevel(diff);
        r.setEstimatedHours(hours);
        r.setResourceUrl(url);
        r.setCertificationAvailable(cert);
        return r;
    }

    private void seedAllocations(List<Project> projects, List<Employee> employees, User rm, User pm) {
        Project activeProj = projects.get(4);
        Employee lucas = employees.get(13);
        Allocation a1 = new Allocation();
        a1.setProject(activeProj);
        a1.setEmployee(lucas);
        a1.setStatus(ProjectAllocationStatus.APPROVED);
        a1.setAllocationPercentage(100);
        a1.setStartDate(activeProj.getStartDate());
        a1.setEndDate(activeProj.getExpectedEndDate());
        a1.setMatchScoreAtAllocation(new BigDecimal("92.50"));
        a1.setRequestedBy(pm);
        a1.setApprovedBy(rm);
        a1.setNotes("Seeded active allocation");
        Allocation saved = allocationRepository.save(a1);

        AllocationHistory h = new AllocationHistory();
        h.setAllocation(saved);
        h.setEmployee(lucas);
        h.setProject(activeProj);
        h.setPreviousStatus(ProjectAllocationStatus.PENDING_APPROVAL.name());
        h.setNewStatus(ProjectAllocationStatus.APPROVED.name());
        h.setChangedBy(rm);
        h.setRemarks("Approved for core payment gateway delivery");
        allocationHistoryRepository.save(h);
    }

    private void seedSampleLearningPath(Employee emp, Project proj, Map<String, Skill> skills, Map<String, LearningResource> resources) {
        LearningPath path = new LearningPath();
        path.setEmployee(emp);
        path.setTargetProject(proj);
        path.setTitle("Upskilling Roadmap for " + proj.getName());
        path.setStatus("IN_PROGRESS");
        LearningPath savedPath = learningPathRepository.save(path);

        List<String> gapSkills = List.of("Microservices", "AWS");
        int order = 1;
        for (String skillName : gapSkills) {
            LearningResource res = resources.get(skillName);
            if (res != null) {
                LearningPathItem item = new LearningPathItem();
                item.setLearningPath(savedPath);
                item.setSkill(skills.get(skillName));
                item.setLearningResource(res);
                item.setPriority("HIGH");
                item.setEstimatedHours(res.getEstimatedHours());
                item.setSequenceOrder(order++);
                LearningPathItem savedItem = learningPathItemRepository.save(item);

                EmployeeLearningProgress prog = new EmployeeLearningProgress();
                prog.setLearningPathItem(savedItem);
                prog.setEmployee(emp);
                prog.setProgressStatus(order == 2 ? LearningProgressStatus.IN_PROGRESS : LearningProgressStatus.NOT_STARTED);
                prog.setProgressPercent(order == 2 ? 45 : 0);
                progressRepository.save(prog);
            }
        }
    }
}
