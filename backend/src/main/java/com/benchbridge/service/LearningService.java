package com.benchbridge.service;

import com.benchbridge.dto.LearningDtos;
import com.benchbridge.dto.MatchingDtos;
import com.benchbridge.entity.*;
import com.benchbridge.enums.DifficultyLevel;
import com.benchbridge.enums.GapSeverity;
import com.benchbridge.enums.LearningProgressStatus;
import com.benchbridge.exception.ForbiddenException;
import com.benchbridge.exception.ResourceNotFoundException;
import com.benchbridge.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class LearningService {

    private final LearningResourceRepository resourceRepository;
    private final LearningPathRepository pathRepository;
    private final LearningPathItemRepository itemRepository;
    private final EmployeeLearningProgressRepository progressRepository;
    private final EmployeeRepository employeeRepository;
    private final ProjectRepository projectRepository;
    private final SkillRepository skillRepository;
    private final EmployeeSkillRepository employeeSkillRepository;
    private final SkillGapService skillGapService;
    private final AuditLogService auditLogService;

    public LearningService(
            LearningResourceRepository resourceRepository,
            LearningPathRepository pathRepository,
            LearningPathItemRepository itemRepository,
            EmployeeLearningProgressRepository progressRepository,
            EmployeeRepository employeeRepository,
            ProjectRepository projectRepository,
            SkillRepository skillRepository,
            EmployeeSkillRepository employeeSkillRepository,
            SkillGapService skillGapService,
            AuditLogService auditLogService) {
        this.resourceRepository = resourceRepository;
        this.pathRepository = pathRepository;
        this.itemRepository = itemRepository;
        this.progressRepository = progressRepository;
        this.employeeRepository = employeeRepository;
        this.projectRepository = projectRepository;
        this.skillRepository = skillRepository;
        this.employeeSkillRepository = employeeSkillRepository;
        this.skillGapService = skillGapService;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public List<LearningDtos.LearningResourceDto> getAllResources(Long skillId) {
        List<LearningResource> list = (skillId != null)
                ? resourceRepository.findBySkillIdOrderByEstimatedHoursAsc(skillId)
                : resourceRepository.findAll();
        return list.stream().map(this::toResourceDto).toList();
    }

    @Transactional
    public LearningDtos.LearningResourceDto createResource(LearningDtos.CreateLearningResourceRequest request) {
        Skill skill = skillRepository.findById(request.skillId())
                .orElseThrow(() -> new ResourceNotFoundException("Skill not found"));
        LearningResource lr = new LearningResource();
        lr.setTitle(request.title().trim());
        lr.setSkill(skill);
        lr.setDescription(request.description());
        lr.setResourceType(request.resourceType());
        lr.setDifficultyLevel(request.difficultyLevel());
        lr.setEstimatedHours(request.estimatedHours());
        lr.setResourceUrl(request.resourceUrl().trim());
        lr.setCertificationAvailable(request.certificationAvailable());
        LearningResource saved = resourceRepository.save(lr);
        auditLogService.log("LEARNING_RESOURCE_CREATED", "LearningResource", saved.getId().toString(),
                "Added resource: " + saved.getTitle());
        return toResourceDto(saved);
    }

    @Transactional
    public LearningDtos.LearningPathDto generateLearningPath(LearningDtos.GenerateLearningPathRequest request) {
        Employee employee = employeeRepository.findById(request.employeeId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        Project project = projectRepository.findById(request.targetProjectId())
                .orElseThrow(() -> new ResourceNotFoundException("Project not found"));

        MatchingDtos.SkillGapReportDto gapReport = skillGapService.analyzeSkillGaps(employee.getId(), project.getId());

        LearningPath path = new LearningPath();
        path.setEmployee(employee);
        path.setTargetProject(project);
        path.setTitle("Upskilling Roadmap for " + project.getName());
        path.setStatus("IN_PROGRESS");
        LearningPath savedPath = pathRepository.save(path);

        int order = 1;
        for (MatchingDtos.SkillGapItemDto gap : gapReport.gaps()) {
            if (gap.gapSeverity() == GapSeverity.NONE) {
                continue;
            }
            List<LearningResource> candidates = resourceRepository.findBySkillIdOrderByEstimatedHoursAsc(gap.skillId());
            if (candidates.isEmpty()) {
                continue;
            }
            LearningResource chosen = selectResourceForProficiency(candidates, gap.currentProficiency());
            String priority = gap.mandatory() || gap.gapSeverity() == GapSeverity.CRITICAL || gap.gapSeverity() == GapSeverity.HIGH
                    ? "HIGH" : (gap.gapSeverity() == GapSeverity.MEDIUM ? "MEDIUM" : "LOW");

            LearningPathItem item = new LearningPathItem();
            item.setLearningPath(savedPath);
            item.setSkill(chosen.getSkill());
            item.setLearningResource(chosen);
            item.setPriority(priority);
            item.setEstimatedHours(chosen.getEstimatedHours());
            item.setSequenceOrder(order++);
            LearningPathItem savedItem = itemRepository.save(item);

            EmployeeLearningProgress progress = new EmployeeLearningProgress();
            progress.setLearningPathItem(savedItem);
            progress.setEmployee(employee);
            progress.setProgressStatus(LearningProgressStatus.NOT_STARTED);
            progress.setProgressPercent(0);
            progressRepository.save(progress);
        }

        auditLogService.log("LEARNING_PATH_GENERATED", "LearningPath", savedPath.getId().toString(),
                "Generated roadmap for " + employee.getEmployeeCode() + " targeting " + project.getProjectCode());
        return toPathDto(savedPath);
    }

    @Transactional(readOnly = true)
    public List<LearningDtos.LearningPathDto> getEmployeeLearningPaths(Long employeeId) {
        return pathRepository.findByEmployeeIdOrderByCreatedAtDesc(employeeId).stream()
                .map(this::toPathDto)
                .toList();
    }

    @Transactional
    public LearningDtos.LearningPathItemDto updateProgress(
            Long progressId, LearningDtos.UpdateLearningProgressRequest request, String actorEmail, boolean isEmployeeSelf) {
        EmployeeLearningProgress progress = progressRepository.findById(progressId)
                .orElseThrow(() -> new ResourceNotFoundException("Learning progress record not found"));

        if (isEmployeeSelf && !progress.getEmployee().getEmail().equalsIgnoreCase(actorEmail)) {
            throw new ForbiddenException("Employees can only update their own learning progress");
        }

        progress.setProgressStatus(request.progressStatus());
        progress.setProgressPercent(request.progressPercent());
        if (request.progressStatus() == LearningProgressStatus.IN_PROGRESS && progress.getStartedAt() == null) {
            progress.setStartedAt(LocalDateTime.now());
        }
        if (request.progressStatus() == LearningProgressStatus.COMPLETED) {
            progress.setProgressPercent(100);
            if (progress.getCompletedAt() == null) {
                progress.setCompletedAt(LocalDateTime.now());
            }
        }
        if (request.requestReassessment()) {
            progress.setReassessmentRequested(true);
            employeeSkillRepository.findByEmployeeIdAndSkillId(
                    progress.getEmployee().getId(),
                    progress.getLearningPathItem().getSkill().getId()
            ).ifPresent(es -> {
                es.setReassessmentRequested(true);
                employeeSkillRepository.save(es);
            });
        }
        progress.setNotes(request.notes());
        EmployeeLearningProgress saved = progressRepository.save(progress);

        // Update parent path status if all items completed
        LearningPath path = saved.getLearningPathItem().getLearningPath();
        List<LearningPathItem> items = itemRepository.findByLearningPathIdOrderBySequenceOrderAsc(path.getId());
        boolean allCompleted = !items.isEmpty() && items.stream().allMatch(i ->
                progressRepository.findByLearningPathItemId(i.getId())
                        .map(p -> p.getProgressStatus() == LearningProgressStatus.COMPLETED)
                        .orElse(false));
        if (allCompleted) {
            path.setStatus("COMPLETED");
            pathRepository.save(path);
        }

        auditLogService.log("LEARNING_PROGRESS_UPDATED", "EmployeeLearningProgress", saved.getId().toString(),
                saved.getEmployee().getEmployeeCode() + " updated " + saved.getLearningPathItem().getSkill().getName()
                        + " to " + saved.getProgressStatus() + " (reassessment=" + saved.isReassessmentRequested() + ")");

        return toPathItemDto(saved.getLearningPathItem(), saved);
    }

    private LearningResource selectResourceForProficiency(List<LearningResource> candidates, int currentProficiency) {
        DifficultyLevel targetDifficulty = currentProficiency <= 1 ? DifficultyLevel.BEGINNER
                : (currentProficiency <= 3 ? DifficultyLevel.INTERMEDIATE : DifficultyLevel.ADVANCED);
        return candidates.stream()
                .filter(c -> c.getDifficultyLevel() == targetDifficulty)
                .findFirst()
                .orElse(candidates.get(0));
    }

    private LearningDtos.LearningPathDto toPathDto(LearningPath path) {
        List<LearningPathItem> items = itemRepository.findByLearningPathIdOrderBySequenceOrderAsc(path.getId());
        List<LearningDtos.LearningPathItemDto> itemDtos = new ArrayList<>();
        int totalHours = 0;
        int completed = 0;
        for (LearningPathItem item : items) {
            totalHours += item.getEstimatedHours();
            EmployeeLearningProgress prog = progressRepository.findByLearningPathItemId(item.getId()).orElse(null);
            if (prog != null && prog.getProgressStatus() == LearningProgressStatus.COMPLETED) {
                completed++;
            }
            itemDtos.add(toPathItemDto(item, prog));
        }
        return new LearningDtos.LearningPathDto(
                path.getId(),
                path.getEmployee().getId(),
                path.getEmployee().getFullName(),
                path.getTargetProject() != null ? path.getTargetProject().getId() : null,
                path.getTargetProject() != null ? path.getTargetProject().getName() : null,
                path.getTitle(),
                path.getStatus(),
                totalHours,
                completed,
                items.size(),
                path.getCreatedAt(),
                itemDtos
        );
    }

    private LearningDtos.LearningPathItemDto toPathItemDto(LearningPathItem item, EmployeeLearningProgress prog) {
        return new LearningDtos.LearningPathItemDto(
                item.getId(),
                prog != null ? prog.getId() : null,
                item.getSkill().getId(),
                item.getSkill().getName(),
                toResourceDto(item.getLearningResource()),
                item.getPriority(),
                item.getEstimatedHours(),
                item.getSequenceOrder(),
                prog != null ? prog.getProgressStatus() : LearningProgressStatus.NOT_STARTED,
                prog != null ? prog.getProgressPercent() : 0,
                prog != null && prog.isReassessmentRequested(),
                prog != null && prog.isManagerVerified(),
                prog != null ? prog.getNotes() : null
        );
    }

    private LearningDtos.LearningResourceDto toResourceDto(LearningResource lr) {
        return new LearningDtos.LearningResourceDto(
                lr.getId(),
                lr.getTitle(),
                lr.getSkill().getId(),
                lr.getSkill().getName(),
                lr.getDescription(),
                lr.getResourceType(),
                lr.getDifficultyLevel(),
                lr.getEstimatedHours(),
                lr.getResourceUrl(),
                lr.isCertificationAvailable()
        );
    }
}
