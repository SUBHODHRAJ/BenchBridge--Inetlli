package com.benchbridge.dto;

import com.benchbridge.enums.DifficultyLevel;
import com.benchbridge.enums.LearningProgressStatus;
import com.benchbridge.enums.ResourceType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDateTime;
import java.util.List;

public final class LearningDtos {
    private LearningDtos() {}

    public record LearningResourceDto(
            Long id,
            String title,
            Long skillId,
            String skillName,
            String description,
            ResourceType resourceType,
            DifficultyLevel difficultyLevel,
            Integer estimatedHours,
            String resourceUrl,
            boolean certificationAvailable
    ) {}

    public record CreateLearningResourceRequest(
            @NotBlank String title,
            @NotNull Long skillId,
            String description,
            @NotNull ResourceType resourceType,
            @NotNull DifficultyLevel difficultyLevel,
            @NotNull @Min(1) Integer estimatedHours,
            @NotBlank String resourceUrl,
            boolean certificationAvailable
    ) {}

    public record GenerateLearningPathRequest(
            @NotNull Long employeeId,
            @NotNull Long targetProjectId
    ) {}

    public record LearningPathItemDto(
            Long id,
            Long progressId,
            Long skillId,
            String skillName,
            LearningResourceDto resource,
            String priority,
            Integer estimatedHours,
            Integer sequenceOrder,
            LearningProgressStatus progressStatus,
            Integer progressPercent,
            boolean reassessmentRequested,
            boolean managerVerified,
            String notes
    ) {}

    public record LearningPathDto(
            Long id,
            Long employeeId,
            String employeeName,
            Long targetProjectId,
            String targetProjectName,
            String title,
            String status,
            int totalEstimatedHours,
            int completedItems,
            int totalItems,
            LocalDateTime createdAt,
            List<LearningPathItemDto> items
    ) {}

    public record UpdateLearningProgressRequest(
            @NotNull LearningProgressStatus progressStatus,
            @NotNull @Min(0) @Max(100) Integer progressPercent,
            boolean requestReassessment,
            String notes
    ) {}
}
