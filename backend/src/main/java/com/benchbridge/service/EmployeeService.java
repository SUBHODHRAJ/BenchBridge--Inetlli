package com.benchbridge.service;

import com.benchbridge.dto.EmployeeDtos;
import com.benchbridge.entity.*;
import com.benchbridge.enums.AllocationStatus;
import com.benchbridge.enums.RoleName;
import com.benchbridge.exception.BadRequestException;
import com.benchbridge.exception.ForbiddenException;
import com.benchbridge.exception.ResourceNotFoundException;
import com.benchbridge.repository.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Service
public class EmployeeService {

    private final EmployeeRepository employeeRepository;
    private final DepartmentRepository departmentRepository;
    private final SkillRepository skillRepository;
    private final EmployeeSkillRepository employeeSkillRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final BenchHistoryRepository benchHistoryRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogService auditLogService;

    public EmployeeService(
            EmployeeRepository employeeRepository,
            DepartmentRepository departmentRepository,
            SkillRepository skillRepository,
            EmployeeSkillRepository employeeSkillRepository,
            UserRepository userRepository,
            RoleRepository roleRepository,
            BenchHistoryRepository benchHistoryRepository,
            PasswordEncoder passwordEncoder,
            AuditLogService auditLogService) {
        this.employeeRepository = employeeRepository;
        this.departmentRepository = departmentRepository;
        this.skillRepository = skillRepository;
        this.employeeSkillRepository = employeeSkillRepository;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.benchHistoryRepository = benchHistoryRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public Page<EmployeeDtos.EmployeeDto> searchEmployees(
            AllocationStatus status,
            Long departmentId,
            BigDecimal minExp,
            Long skillId,
            Integer minProficiency,
            String search,
            Pageable pageable) {
        String normalizedSearch = (search != null && !search.isBlank()) ? search.trim() : null;
        return employeeRepository.searchEmployees(status, departmentId, minExp, skillId, minProficiency, normalizedSearch, pageable)
                .map(this::toEmployeeDto);
    }

    @Transactional(readOnly = true)
    public EmployeeDtos.EmployeeDto getEmployeeById(Long id) {
        Employee employee = employeeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found with id: " + id));
        return toEmployeeDto(employee);
    }

    @Transactional(readOnly = true)
    public EmployeeDtos.EmployeeDto getEmployeeByEmail(String email) {
        Employee employee = employeeRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResourceNotFoundException("Employee profile not found for: " + email));
        return toEmployeeDto(employee);
    }

    @Transactional
    public EmployeeDtos.EmployeeDto createEmployee(EmployeeDtos.CreateEmployeeRequest request) {
        if (employeeRepository.findByEmployeeCode(request.employeeCode()).isPresent()) {
            throw new BadRequestException("Employee code already exists: " + request.employeeCode());
        }
        if (employeeRepository.findByEmailIgnoreCase(request.email()).isPresent()) {
            throw new BadRequestException("Employee email already exists: " + request.email());
        }
        Department department = departmentRepository.findById(request.departmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Department not found"));

        User linkedUser = userRepository.findByEmailIgnoreCase(request.email()).orElse(null);
        if (linkedUser == null) {
            Role role = roleRepository.findByName(RoleName.EMPLOYEE)
                    .orElseThrow(() -> new ResourceNotFoundException("EMPLOYEE role not found"));
            String rawPassword = (request.initialPassword() != null && !request.initialPassword().isBlank())
                    ? request.initialPassword() : "BenchBridge@123";
            linkedUser = userRepository.save(new User(
                    request.email().trim().toLowerCase(),
                    passwordEncoder.encode(rawPassword),
                    request.fullName().trim(),
                    role
            ));
        }

        Employee employee = new Employee();
        employee.setUser(linkedUser);
        employee.setEmployeeCode(request.employeeCode().trim().toUpperCase());
        employee.setFullName(request.fullName().trim());
        employee.setEmail(request.email().trim().toLowerCase());
        employee.setDepartment(department);
        employee.setDesignation(request.designation().trim());
        employee.setYearsOfExperience(request.yearsOfExperience());
        AllocationStatus status = request.allocationStatus() != null ? request.allocationStatus() : AllocationStatus.BENCH;
        employee.setAllocationStatus(status);
        employee.setBenchStartDate(status == AllocationStatus.BENCH
                ? (request.benchStartDate() != null ? request.benchStartDate() : LocalDate.now())
                : request.benchStartDate());
        employee.setAvailabilityDate(request.availabilityDate() != null ? request.availabilityDate() : LocalDate.now());
        employee.setPreferredDomains(request.preferredDomains());
        employee.setPreferredProjectType(request.preferredProjectType());
        employee.setLocation(request.location());

        Employee saved = employeeRepository.save(employee);

        if (status == AllocationStatus.BENCH) {
            BenchHistory bh = new BenchHistory();
            bh.setEmployee(saved);
            bh.setStatusFrom(null);
            bh.setStatusTo(AllocationStatus.BENCH.name());
            bh.setStartDate(saved.getBenchStartDate());
            bh.setNotes("Initial bench onboarding");
            benchHistoryRepository.save(bh);
        }

        auditLogService.log("EMPLOYEE_CREATED", "Employee", saved.getId().toString(),
                "Created employee " + saved.getEmployeeCode() + " (" + saved.getFullName() + ")");
        return toEmployeeDto(saved);
    }

    @Transactional
    public EmployeeDtos.EmployeeDto updateEmployee(Long id, EmployeeDtos.UpdateEmployeeRequest request, String actorEmail, boolean isEmployeeSelf) {
        Employee employee = employeeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));

        if (isEmployeeSelf && !employee.getEmail().equalsIgnoreCase(actorEmail)) {
            throw new ForbiddenException("Employees can only update their own profile");
        }
        if (isEmployeeSelf && request.allocationStatus() != null && request.allocationStatus() != employee.getAllocationStatus()) {
            throw new ForbiddenException("Employees are not permitted to modify their allocation status directly");
        }

        Department department = departmentRepository.findById(request.departmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Department not found"));

        AllocationStatus previousStatus = employee.getAllocationStatus();
        employee.setFullName(request.fullName().trim());
        employee.setDepartment(department);
        employee.setDesignation(request.designation().trim());
        employee.setYearsOfExperience(request.yearsOfExperience());
        if (!isEmployeeSelf && request.employmentStatus() != null) {
            employee.setEmploymentStatus(request.employmentStatus());
        }
        if (!isEmployeeSelf && request.allocationStatus() != null && request.allocationStatus() != previousStatus) {
            employee.setAllocationStatus(request.allocationStatus());
            if (request.allocationStatus() == AllocationStatus.BENCH && employee.getBenchStartDate() == null) {
                employee.setBenchStartDate(LocalDate.now());
            }
            BenchHistory bh = new BenchHistory();
            bh.setEmployee(employee);
            bh.setStatusFrom(previousStatus.name());
            bh.setStatusTo(request.allocationStatus().name());
            bh.setStartDate(LocalDate.now());
            bh.setNotes("Status updated by manager/admin");
            benchHistoryRepository.save(bh);
        }
        if (!isEmployeeSelf && request.benchStartDate() != null) {
            employee.setBenchStartDate(request.benchStartDate());
        }
        if (request.availabilityDate() != null) {
            employee.setAvailabilityDate(request.availabilityDate());
        }
        employee.setPreferredDomains(request.preferredDomains());
        employee.setPreferredProjectType(request.preferredProjectType());
        employee.setLocation(request.location());

        Employee saved = employeeRepository.save(employee);
        auditLogService.log("EMPLOYEE_UPDATED", "Employee", saved.getId().toString(),
                "Updated profile for " + saved.getFullName());
        return toEmployeeDto(saved);
    }

    @Transactional(readOnly = true)
    public List<EmployeeDtos.EmployeeSkillDto> getEmployeeSkills(Long employeeId) {
        if (!employeeRepository.existsById(employeeId)) {
            throw new ResourceNotFoundException("Employee not found");
        }
        return employeeSkillRepository.findByEmployeeId(employeeId).stream()
                .map(this::toEmployeeSkillDto)
                .toList();
    }

    @Transactional
    public EmployeeDtos.EmployeeSkillDto addEmployeeSkill(Long employeeId, EmployeeDtos.UpsertEmployeeSkillRequest request, String actorEmail, boolean isEmployeeSelf) {
        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        if (isEmployeeSelf && !employee.getEmail().equalsIgnoreCase(actorEmail)) {
            throw new ForbiddenException("Employees can only manage their own skills");
        }
        if (employeeSkillRepository.existsByEmployeeIdAndSkillId(employeeId, request.skillId())) {
            throw new BadRequestException("Duplicate skill: employee already has this skill registered");
        }
        Skill skill = skillRepository.findById(request.skillId())
                .orElseThrow(() -> new ResourceNotFoundException("Skill not found"));

        EmployeeSkill es = new EmployeeSkill();
        es.setEmployee(employee);
        es.setSkill(skill);
        es.setProficiencyLevel(request.proficiencyLevel());
        es.setYearsOfExperience(request.yearsOfExperience());
        es.setLastUsedDate(request.lastUsedDate());
        es.setCertification(request.certification());
        es.setVerified(true);

        EmployeeSkill saved = employeeSkillRepository.save(es);
        auditLogService.log("EMPLOYEE_SKILL_ADDED", "EmployeeSkill", saved.getId().toString(),
                employee.getEmployeeCode() + " added " + skill.getName() + " (Level " + request.proficiencyLevel() + ")");
        return toEmployeeSkillDto(saved);
    }

    @Transactional
    public EmployeeDtos.EmployeeSkillDto updateEmployeeSkill(Long employeeId, Long skillId, EmployeeDtos.UpsertEmployeeSkillRequest request, String actorEmail, boolean isEmployeeSelf) {
        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        if (isEmployeeSelf && !employee.getEmail().equalsIgnoreCase(actorEmail)) {
            throw new ForbiddenException("Employees can only manage their own skills");
        }
        EmployeeSkill es = employeeSkillRepository.findByEmployeeIdAndSkillId(employeeId, skillId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee skill not found"));

        es.setProficiencyLevel(request.proficiencyLevel());
        es.setYearsOfExperience(request.yearsOfExperience());
        es.setLastUsedDate(request.lastUsedDate());
        es.setCertification(request.certification());
        es.setReassessmentRequested(false);
        es.setVerified(true);

        EmployeeSkill saved = employeeSkillRepository.save(es);
        auditLogService.log("EMPLOYEE_SKILL_UPDATED", "EmployeeSkill", saved.getId().toString(),
                employee.getEmployeeCode() + " updated " + es.getSkill().getName() + " to Level " + request.proficiencyLevel());
        return toEmployeeSkillDto(saved);
    }

    @Transactional
    public void removeEmployeeSkill(Long employeeId, Long skillId, String actorEmail, boolean isEmployeeSelf) {
        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        if (isEmployeeSelf && !employee.getEmail().equalsIgnoreCase(actorEmail)) {
            throw new ForbiddenException("Employees can only manage their own skills");
        }
        EmployeeSkill es = employeeSkillRepository.findByEmployeeIdAndSkillId(employeeId, skillId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee skill not found"));
        String skillName = es.getSkill().getName();
        employeeSkillRepository.delete(es);
        auditLogService.log("EMPLOYEE_SKILL_REMOVED", "EmployeeSkill", skillId.toString(),
                employee.getEmployeeCode() + " removed " + skillName);
    }

    @Transactional
    public EmployeeDtos.EmployeeSkillDto verifySkillReassessment(Long employeeId, Long skillId, int newProficiency) {
        if (newProficiency < 1 || newProficiency > 5) {
            throw new BadRequestException("Proficiency level must be between 1 and 5");
        }
        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        Skill skill = skillRepository.findById(skillId)
                .orElseThrow(() -> new ResourceNotFoundException("Skill not found"));

        EmployeeSkill es = employeeSkillRepository.findByEmployeeIdAndSkillId(employeeId, skillId)
                .orElseGet(() -> {
                    EmployeeSkill created = new EmployeeSkill();
                    created.setEmployee(employee);
                    created.setSkill(skill);
                    created.setYearsOfExperience(BigDecimal.valueOf(0.5));
                    created.setLastUsedDate(LocalDate.now());
                    return created;
                });

        es.setProficiencyLevel(newProficiency);
        es.setVerified(true);
        es.setReassessmentRequested(false);
        es.setLastUsedDate(LocalDate.now());
        EmployeeSkill saved = employeeSkillRepository.save(es);
        auditLogService.log("SKILL_REASSESSMENT_VERIFIED", "EmployeeSkill", saved.getId().toString(),
                "Verified " + skill.getName() + " at level " + newProficiency + " for " + employee.getEmployeeCode());
        return toEmployeeSkillDto(saved);
    }

    public long calculateBenchDurationDays(Employee employee) {
        if (employee.getAllocationStatus() != AllocationStatus.BENCH || employee.getBenchStartDate() == null) {
            return 0;
        }
        long days = ChronoUnit.DAYS.between(employee.getBenchStartDate(), LocalDate.now());
        return Math.max(0, days);
    }

    public EmployeeDtos.EmployeeDto toEmployeeDto(Employee employee) {
        List<EmployeeDtos.EmployeeSkillDto> skills = employeeSkillRepository.findByEmployeeId(employee.getId())
                .stream()
                .map(this::toEmployeeSkillDto)
                .toList();
        return new EmployeeDtos.EmployeeDto(
                employee.getId(),
                employee.getUser() != null ? employee.getUser().getId() : null,
                employee.getEmployeeCode(),
                employee.getFullName(),
                employee.getEmail(),
                employee.getDepartment().getId(),
                employee.getDepartment().getName(),
                employee.getDesignation(),
                employee.getYearsOfExperience(),
                employee.getEmploymentStatus(),
                employee.getAllocationStatus(),
                employee.getBenchStartDate(),
                calculateBenchDurationDays(employee),
                employee.getAvailabilityDate(),
                employee.getPreferredDomains(),
                employee.getPreferredProjectType(),
                employee.getLocation(),
                skills
        );
    }

    public EmployeeDtos.EmployeeSkillDto toEmployeeSkillDto(EmployeeSkill es) {
        return new EmployeeDtos.EmployeeSkillDto(
                es.getId(),
                es.getSkill().getId(),
                es.getSkill().getName(),
                es.getSkill().getCategory(),
                es.getProficiencyLevel(),
                proficiencyLabel(es.getProficiencyLevel()),
                es.getYearsOfExperience(),
                es.getLastUsedDate(),
                es.getCertification(),
                es.isVerified(),
                es.isReassessmentRequested()
        );
    }

    public String proficiencyLabel(int level) {
        return switch (level) {
            case 1 -> "Beginner";
            case 2 -> "Basic";
            case 3 -> "Intermediate";
            case 4 -> "Advanced";
            case 5 -> "Expert";
            default -> "Unknown";
        };
    }
}
