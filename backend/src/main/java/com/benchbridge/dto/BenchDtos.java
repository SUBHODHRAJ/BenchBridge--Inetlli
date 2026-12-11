package com.benchbridge.dto;

import com.benchbridge.enums.AllocationStatus;
import com.benchbridge.enums.BenchRiskLevel;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public final class BenchDtos {
    private BenchDtos() {}

    public record BenchEmployeeDto(
            Long employeeId,
            String employeeCode,
            String fullName,
            String email,
            String departmentName,
            String designation,
            BigDecimal yearsOfExperience,
            AllocationStatus allocationStatus,
            LocalDate benchStartDate,
            long benchDurationDays,
            BenchRiskLevel riskLevel,
            LocalDate availabilityDate,
            List<EmployeeDtos.EmployeeSkillDto> skills
    ) {}

    public record BenchAnalyticsDto(
            long totalOnBench,
            double averageBenchDays,
            Map<String, Long> riskDistribution,
            Map<String, Long> departmentBreakdown
    ) {}

    public record BenchHistoryDto(
            Long id,
            Long employeeId,
            String statusFrom,
            String statusTo,
            LocalDate startDate,
            LocalDate endDate,
            Integer durationDays,
            String notes,
            LocalDateTime recordedAt
    ) {}
}
