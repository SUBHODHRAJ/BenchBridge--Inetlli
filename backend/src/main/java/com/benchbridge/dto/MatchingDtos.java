package com.benchbridge.dto;

import com.benchbridge.enums.EligibilityStatus;
import com.benchbridge.enums.GapSeverity;
import com.benchbridge.enums.MatchClassification;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public final class MatchingDtos {
    private MatchingDtos() {}

    public record SkillMatchDetail(
            Long skillId,
            String skillName,
            Integer employeeProficiency,
            Integer requiredProficiency,
            Integer weight,
            boolean mandatory,
            String status
    ) {}

    public record MatchResultDto(
            Long id,
            Long projectId,
            String projectName,
            String projectCode,
            Long employeeId,
            String employeeCode,
            String employeeName,
            String departmentName,
            String designation,
            BigDecimal yearsOfExperience,
            BigDecimal compatibilityScore,
            EligibilityStatus eligibilityStatus,
            MatchClassification classification,
            boolean experienceMatch,
            boolean availabilityMatch,
            String explanation,
            List<SkillMatchDetail> matchingSkills,
            List<SkillMatchDetail> missingSkills,
            List<SkillMatchDetail> underdevelopedSkills,
            List<String> mandatoryFailures,
            LocalDateTime calculatedAt
    ) {}

    public record SkillGapItemDto(
            Long id,
            Long skillId,
            String skillName,
            String category,
            Integer currentProficiency,
            Integer requiredProficiency,
            GapSeverity gapSeverity,
            boolean mandatory,
            Integer importanceWeight,
            Integer priorityRank
    ) {}

    public record SkillGapReportDto(
            Long employeeId,
            String employeeName,
            Long projectId,
            String projectName,
            int totalRequirements,
            int gapsCount,
            int mandatoryGapsCount,
            List<SkillGapItemDto> gaps
    ) {}

    public record SimulatedSkillImprovement(
            @NotNull Long skillId,
            @NotNull @Min(1) @Max(5) Integer simulatedProficiency
    ) {}

    public record SimulationRequest(
            @NotNull Long employeeId,
            @NotNull Long projectId,
            @Valid List<SimulatedSkillImprovement> simulatedImprovements
    ) {}

    public record SimulationResponse(
            Long employeeId,
            String employeeName,
            Long projectId,
            String projectName,
            BigDecimal currentScore,
            EligibilityStatus currentEligibility,
            MatchClassification currentClassification,
            BigDecimal projectedScore,
            EligibilityStatus projectedEligibility,
            MatchClassification projectedClassification,
            BigDecimal scoreDelta,
            List<SkillMatchDetail> projectedSkillBreakdown,
            String summary
    ) {}

    public record WhatIfAllocationRequest(
            @NotNull Long projectId,
            @NotEmpty List<Long> employeeIds
    ) {}

    public record WhatIfAllocationResponse(
            Long projectId,
            String projectName,
            int teamSize,
            double totalSkillCoveragePercent,
            double mandatoryCoveragePercent,
            double averageCompatibilityScore,
            List<String> coveredSkills,
            List<String> unfilledSkills,
            List<MatchResultDto> memberResults
    ) {}
}
