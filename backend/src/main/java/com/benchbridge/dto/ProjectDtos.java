package com.benchbridge.dto;

import com.benchbridge.enums.ProjectStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class ProjectDtos {
    private ProjectDtos() {}

    public record ProjectSkillRequirementDto(
            Long id,
            Long skillId,
            String skillName,
            String category,
            Integer requiredProficiency,
            Integer importanceWeight,
            boolean mandatory,
            BigDecimal minYearsExperience
    ) {}

    public record ProjectRequirementInput(
            @NotNull Long skillId,
            @NotNull @Min(1) @Max(5) Integer requiredProficiency,
            @NotNull @Min(1) @Max(100) Integer importanceWeight,
            boolean mandatory,
            @NotNull @DecimalMin("0.0") BigDecimal minYearsExperience
    ) {}

    public record UpdateProjectRequirementsRequest(
            @NotEmpty @Valid List<ProjectRequirementInput> requirements
    ) {}

    public record ProjectDto(
            Long id,
            String projectCode,
            String name,
            String clientName,
            String description,
            String technologyDomain,
            LocalDate startDate,
            LocalDate expectedEndDate,
            ProjectStatus status,
            Integer requiredEmployees,
            BigDecimal minExperienceYears,
            BigDecimal maxExperienceYears,
            String locationMode,
            String priority,
            String createdByEmail,
            String createdByName,
            List<ProjectSkillRequirementDto> requirements,
            long allocatedCount
    ) {}

    public record CreateProjectRequest(
            @NotBlank @Size(max = 30) String projectCode,
            @NotBlank @Size(max = 180) String name,
            @NotBlank @Size(max = 150) String clientName,
            String description,
            @NotBlank @Size(max = 120) String technologyDomain,
            @NotNull LocalDate startDate,
            LocalDate expectedEndDate,
            ProjectStatus status,
            @NotNull @Min(1) Integer requiredEmployees,
            @NotNull @DecimalMin("0.0") BigDecimal minExperienceYears,
            BigDecimal maxExperienceYears,
            @NotBlank String locationMode,
            @NotBlank String priority,
            @Valid List<ProjectRequirementInput> requirements
    ) {}
}
