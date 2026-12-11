package com.benchbridge.dto;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public final class AnalyticsDtos {
    private AnalyticsDtos() {}

    public record NameCountDto(String name, long count) {}

    public record SkillDemandDto(
            String skillName,
            long projectDemandCount,
            long mandatoryCount,
            long availableBenchSupply,
            long shortageGap,
            String priorityRecommendation
    ) {}

    public record OverviewAnalyticsDto(
            long totalEmployees,
            long benchEmployees,
            long allocatedEmployees,
            long trainingEmployees,
            double utilizationPercent,
            double averageBenchDurationDays,
            long activeProjects,
            long openProjects,
            long completedLearningItems,
            long totalLearningItems,
            Map<String, Long> benchRiskDistribution,
            Map<String, Long> projectStatusDistribution,
            Map<String, Long> matchClassificationDistribution,
            List<NameCountDto> topDemandedSkills,
            List<NameCountDto> mostCommonSkillGaps,
            List<SkillDemandDto> skillDemandAnalysis
    ) {}

    public record SystemConfigDto(
            Long id,
            String configKey,
            String configValue,
            String description
    ) {}

    public record AuditLogDto(
            Long id,
            String actorEmail,
            String actorRole,
            String action,
            String entityType,
            String entityId,
            String details,
            LocalDateTime createdAt
    ) {}

    public record DepartmentUtilizationDto(
            String departmentName,
            long totalEmployees,
            long allocatedEmployees,
            long benchEmployees,
            double utilizationPercent
    ) {}

    public record UpcomingProjectDemandDto(
            Long projectId,
            String projectCode,
            String projectName,
            String startDate,
            int requiredEmployees,
            long allocatedCount,
            long openSeats,
            String priority
    ) {}

    public record RmDashboardDto(
            long totalWorkforce,
            long benchEmployees,
            long criticalBenchRiskCount,
            long readyForDeploymentCount,
            long pendingApprovalCount,
            Map<String, Long> benchDurationDistribution,
            List<DepartmentUtilizationDto> departmentUtilization,
            List<SkillDemandDto> skillShortages,
            List<UpcomingProjectDemandDto> upcomingResourceDemand
    ) {}

    public record PmDashboardDto(
            long managedProjectsCount,
            long openStaffingPositions,
            long projectsAwaitingStaffing,
            long pendingRmDecisionCount,
            double staffingCompletionPercent,
            List<UpcomingProjectDemandDto> upcomingProjectStartDates,
            List<NameCountDto> openTechnicalSkillRequirements,
            Map<String, Long> candidateMatchingDistribution,
            List<ProjectSkillCoverageDto> projectSkillCoverage
    ) {}

    public record ProjectSkillCoverageDto(
            Long projectId,
            String projectCode,
            String projectName,
            int totalRequirements,
            long allocatedCount,
            int requiredEmployees,
            double completionPercent
    ) {}
}
