package com.benchbridge.controller;

import com.benchbridge.dto.EmployeeDtos;
import com.benchbridge.entity.Department;
import com.benchbridge.entity.Skill;
import com.benchbridge.enums.AllocationStatus;
import com.benchbridge.exception.BadRequestException;
import com.benchbridge.repository.DepartmentRepository;
import com.benchbridge.repository.SkillRepository;
import com.benchbridge.service.AuditLogService;
import com.benchbridge.service.EmployeeService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class EmployeeController {

    private final EmployeeService employeeService;
    private final DepartmentRepository departmentRepository;
    private final SkillRepository skillRepository;
    private final AuditLogService auditLogService;

    public EmployeeController(
            EmployeeService employeeService,
            DepartmentRepository departmentRepository,
            SkillRepository skillRepository,
            AuditLogService auditLogService) {
        this.employeeService = employeeService;
        this.departmentRepository = departmentRepository;
        this.skillRepository = skillRepository;
        this.auditLogService = auditLogService;
    }

    @GetMapping("/employees")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER','PROJECT_MANAGER')")
    public ResponseEntity<Page<EmployeeDtos.EmployeeDto>> getEmployees(
            @RequestParam(required = false) AllocationStatus status,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) BigDecimal minExperience,
            @RequestParam(required = false) Long skillId,
            @RequestParam(required = false) Integer minProficiency,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20, sort = "fullName") Pageable pageable) {
        return ResponseEntity.ok(employeeService.searchEmployees(
                status, departmentId, minExperience, skillId, minProficiency, search, pageable));
    }

    @GetMapping("/employees/me")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<EmployeeDtos.EmployeeDto> getMyProfile(Authentication auth) {
        return ResponseEntity.ok(employeeService.getEmployeeByEmail(auth.getName()));
    }

    @GetMapping("/employees/{id}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<EmployeeDtos.EmployeeDto> getEmployeeById(@PathVariable Long id) {
        return ResponseEntity.ok(employeeService.getEmployeeById(id));
    }

    @PostMapping("/employees")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER')")
    public ResponseEntity<EmployeeDtos.EmployeeDto> createEmployee(
            @Valid @RequestBody EmployeeDtos.CreateEmployeeRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(employeeService.createEmployee(request));
    }

    @PutMapping("/employees/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER','EMPLOYEE')")
    public ResponseEntity<EmployeeDtos.EmployeeDto> updateEmployee(
            @PathVariable Long id,
            @Valid @RequestBody EmployeeDtos.UpdateEmployeeRequest request,
            Authentication auth) {
        boolean isEmployeeSelf = hasOnlyRole(auth, "ROLE_EMPLOYEE");
        return ResponseEntity.ok(employeeService.updateEmployee(id, request, auth.getName(), isEmployeeSelf));
    }

    @GetMapping("/employees/{id}/skills")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<EmployeeDtos.EmployeeSkillDto>> getEmployeeSkills(@PathVariable Long id) {
        return ResponseEntity.ok(employeeService.getEmployeeSkills(id));
    }

    @PostMapping("/employees/{id}/skills")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER','EMPLOYEE')")
    public ResponseEntity<EmployeeDtos.EmployeeSkillDto> addEmployeeSkill(
            @PathVariable Long id,
            @Valid @RequestBody EmployeeDtos.UpsertEmployeeSkillRequest request,
            Authentication auth) {
        boolean isEmployeeSelf = hasOnlyRole(auth, "ROLE_EMPLOYEE");
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(employeeService.addEmployeeSkill(id, request, auth.getName(), isEmployeeSelf));
    }

    @PutMapping("/employees/{id}/skills/{skillId}")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER','EMPLOYEE')")
    public ResponseEntity<EmployeeDtos.EmployeeSkillDto> updateEmployeeSkill(
            @PathVariable Long id,
            @PathVariable Long skillId,
            @Valid @RequestBody EmployeeDtos.UpsertEmployeeSkillRequest request,
            Authentication auth) {
        boolean isEmployeeSelf = hasOnlyRole(auth, "ROLE_EMPLOYEE");
        return ResponseEntity.ok(employeeService.updateEmployeeSkill(id, skillId, request, auth.getName(), isEmployeeSelf));
    }

    @DeleteMapping("/employees/{id}/skills/{skillId}")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER','EMPLOYEE')")
    public ResponseEntity<Void> removeEmployeeSkill(
            @PathVariable Long id,
            @PathVariable Long skillId,
            Authentication auth) {
        boolean isEmployeeSelf = hasOnlyRole(auth, "ROLE_EMPLOYEE");
        employeeService.removeEmployeeSkill(id, skillId, auth.getName(), isEmployeeSelf);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/employees/{id}/skills/{skillId}/verify")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER')")
    public ResponseEntity<EmployeeDtos.EmployeeSkillDto> verifySkillReassessment(
            @PathVariable Long id,
            @PathVariable Long skillId,
            @RequestBody Map<String, Integer> body) {
        Integer newLevel = body.get("proficiencyLevel");
        if (newLevel == null) {
            throw new BadRequestException("proficiencyLevel is required");
        }
        return ResponseEntity.ok(employeeService.verifySkillReassessment(id, skillId, newLevel));
    }

    @GetMapping("/departments")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<EmployeeDtos.DepartmentDto>> getDepartments() {
        return ResponseEntity.ok(departmentRepository.findAll().stream()
                .map(d -> new EmployeeDtos.DepartmentDto(d.getId(), d.getName(), d.getCode(), d.getDescription()))
                .toList());
    }

    @PostMapping("/departments")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<EmployeeDtos.DepartmentDto> createDepartment(
            @Valid @RequestBody EmployeeDtos.CreateDepartmentRequest request) {
        if (departmentRepository.findByCode(request.code()).isPresent()) {
            throw new BadRequestException("Department code already exists");
        }
        Department saved = departmentRepository.save(new Department(request.name().trim(), request.code().trim().toUpperCase(), request.description()));
        auditLogService.log("DEPARTMENT_CREATED", "Department", saved.getId().toString(), "Created department " + saved.getName());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new EmployeeDtos.DepartmentDto(saved.getId(), saved.getName(), saved.getCode(), saved.getDescription()));
    }

    @GetMapping("/skills")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<EmployeeDtos.SkillDto>> getSkills() {
        return ResponseEntity.ok(skillRepository.findAll().stream()
                .map(s -> new EmployeeDtos.SkillDto(s.getId(), s.getName(), s.getCategory(), s.getDescription()))
                .toList());
    }

    @PostMapping("/skills")
    @PreAuthorize("hasAnyRole('ADMIN','RESOURCE_MANAGER')")
    public ResponseEntity<EmployeeDtos.SkillDto> createSkill(
            @Valid @RequestBody EmployeeDtos.CreateSkillRequest request) {
        if (skillRepository.findByNameIgnoreCase(request.name().trim()).isPresent()) {
            throw new BadRequestException("Skill already exists: " + request.name());
        }
        Skill saved = skillRepository.save(new Skill(request.name().trim(), request.category().trim(), request.description()));
        auditLogService.log("SKILL_CREATED", "Skill", saved.getId().toString(), "Created skill " + saved.getName());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new EmployeeDtos.SkillDto(saved.getId(), saved.getName(), saved.getCategory(), saved.getDescription()));
    }

    private boolean hasOnlyRole(Authentication auth, String roleName) {
        return auth.getAuthorities().stream().allMatch(a -> a.getAuthority().equals(roleName));
    }
}
