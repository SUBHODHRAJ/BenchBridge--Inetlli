package com.benchbridge.dto;

import com.benchbridge.enums.AllocationStatus;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class EmployeeDtos {
    private EmployeeDtos() {}

    public record DepartmentDto(Long id, String name, String code, String description) {}

    public record CreateDepartmentRequest(
            @NotBlank @Size(max = 100) String name,
            @NotBlank @Size(max = 20) String code,
            @Size(max = 500) String description
    ) {}

    public record SkillDto(Long id, String name, String category, String description) {}

    public record CreateSkillRequest(
            @NotBlank @Size(max = 100) String name,
            @NotBlank @Size(max = 80) String category,
            @Size(max = 500) String description
    ) {}

    public record EmployeeSkillDto(
            Long id,
            Long skillId,
            String skillName,
            String category,
            Integer proficiencyLevel,
            String proficiencyLabel,
            BigDecimal yearsOfExperience,
            LocalDate lastUsedDate,
            String certification,
            boolean verified,
            boolean reassessmentRequested
    ) {}

    public record UpsertEmployeeSkillRequest(
            @NotNull Long skillId,
            @NotNull @Min(1) @Max(5) Integer proficiencyLevel,
            @NotNull @DecimalMin("0.0") BigDecimal yearsOfExperience,
            LocalDate lastUsedDate,
            @Size(max = 200) String certification
    ) {}

    public record EmployeeDto(
            Long id,
            Long userId,
            String employeeCode,
            String fullName,
            String email,
            Long departmentId,
            String departmentName,
            String designation,
            BigDecimal yearsOfExperience,
            String employmentStatus,
            AllocationStatus allocationStatus,
            LocalDate benchStartDate,
            long benchDurationDays,
            LocalDate availabilityDate,
            String preferredDomains,
            String preferredProjectType,
            String location,
            List<EmployeeSkillDto> skills
    ) {}

    public record CreateEmployeeRequest(
            @NotBlank @Size(max = 30) String employeeCode,
            @NotBlank @Size(max = 150) String fullName,
            @NotBlank @Email String email,
            @NotNull Long departmentId,
            @NotBlank @Size(max = 120) String designation,
            @NotNull @DecimalMin("0.0") BigDecimal yearsOfExperience,
            AllocationStatus allocationStatus,
            LocalDate benchStartDate,
            LocalDate availabilityDate,
            String preferredDomains,
            String preferredProjectType,
            String location,
            String initialPassword
    ) {}

    public record UpdateEmployeeRequest(
            @NotBlank @Size(max = 150) String fullName,
            @NotNull Long departmentId,
            @NotBlank @Size(max = 120) String designation,
            @NotNull @DecimalMin("0.0") BigDecimal yearsOfExperience,
            String employmentStatus,
            AllocationStatus allocationStatus,
            LocalDate benchStartDate,
            LocalDate availabilityDate,
            String preferredDomains,
            String preferredProjectType,
            String location
    ) {}
}
