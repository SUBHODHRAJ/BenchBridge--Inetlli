package com.benchbridge.dto;

import com.benchbridge.enums.ProjectAllocationStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public final class AllocationDtos {
    private AllocationDtos() {}

    public record CreateAllocationRequest(
            @NotNull Long projectId,
            @NotNull Long employeeId,
            @Min(10) @Max(100) Integer allocationPercentage,
            LocalDate startDate,
            LocalDate endDate,
            Boolean shortlistOnly,
            String notes
    ) {}

    public record AllocationActionRequest(
            String remarks
    ) {}

    public record AllocationDto(
            Long id,
            Long projectId,
            String projectCode,
            String projectName,
            Long employeeId,
            String employeeCode,
            String employeeName,
            String departmentName,
            ProjectAllocationStatus status,
            Integer allocationPercentage,
            LocalDate startDate,
            LocalDate endDate,
            BigDecimal matchScoreAtAllocation,
            String requestedByName,
            String approvedByName,
            String notes,
            LocalDateTime createdAt
    ) {}

    public record AllocationHistoryDto(
            Long id,
            Long allocationId,
            Long employeeId,
            String employeeName,
            Long projectId,
            String projectName,
            String previousStatus,
            String newStatus,
            String changedByName,
            String remarks,
            LocalDateTime changedAt
    ) {}
}
