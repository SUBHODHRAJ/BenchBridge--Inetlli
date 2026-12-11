package com.benchbridge.service;

import com.benchbridge.dto.ProjectDtos;
import com.benchbridge.entity.Project;
import com.benchbridge.entity.ProjectSkillRequirement;
import com.benchbridge.entity.Skill;
import com.benchbridge.entity.User;
import com.benchbridge.enums.ProjectAllocationStatus;
import com.benchbridge.enums.ProjectStatus;
import com.benchbridge.exception.BadRequestException;
import com.benchbridge.exception.ForbiddenException;
import com.benchbridge.exception.ResourceNotFoundException;
import com.benchbridge.repository.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class ProjectService {

    private static final List<ProjectAllocationStatus> ACTIVE_ALLOC_STATUSES = List.of(
            ProjectAllocationStatus.APPROVED,
            ProjectAllocationStatus.ACTIVE
    );

    private final ProjectRepository projectRepository;
    private final ProjectSkillRequirementRepository requirementRepository;
    private final SkillRepository skillRepository;
    private final UserRepository userRepository;
    private final AllocationRepository allocationRepository;
    private final AuditLogService auditLogService;

    public ProjectService(
            ProjectRepository projectRepository,
            ProjectSkillRequirementRepository requirementRepository,
            SkillRepository skillRepository,
            UserRepository userRepository,
            AllocationRepository allocationRepository,
            AuditLogService auditLogService) {
        this.projectRepository = projectRepository;
        this.requirementRepository = requirementRepository;
        this.skillRepository = skillRepository;
        this.userRepository = userRepository;
        this.allocationRepository = allocationRepository;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public Page<ProjectDtos.ProjectDto> searchProjects(
            ProjectStatus status, String domain, String priority, String creatorEmail, String search, Pageable pageable) {
        String dom = (domain != null && !domain.isBlank()) ? domain.trim() : null;
        String prio = (priority != null && !priority.isBlank()) ? priority.trim() : null;
        String creator = (creatorEmail != null && !creatorEmail.isBlank()) ? creatorEmail.trim() : null;
        String q = (search != null && !search.isBlank()) ? search.trim() : null;
        return projectRepository.searchProjects(status, dom, prio, creator, q, pageable)
                .map(this::toProjectDto);
    }

    @Transactional(readOnly = true)
    public ProjectDtos.ProjectDto getProjectById(Long id) {
        Project project = projectRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found with id: " + id));
        return toProjectDto(project);
    }

    @Transactional
    public ProjectDtos.ProjectDto createProject(ProjectDtos.CreateProjectRequest request, String creatorEmail) {
        if (projectRepository.findByProjectCode(request.projectCode()).isPresent()) {
            throw new BadRequestException("Project code already exists: " + request.projectCode());
        }
        User creator = userRepository.findByEmailIgnoreCase(creatorEmail).orElse(null);

        Project project = new Project();
        applyProjectFields(project, request);
        project.setCreatedBy(creator);
        Project saved = projectRepository.save(project);

        if (request.requirements() != null && !request.requirements().isEmpty()) {
            saveRequirements(saved, request.requirements());
        }

        auditLogService.log("PROJECT_CREATED", "Project", saved.getId().toString(),
                "Created project " + saved.getProjectCode() + " (" + saved.getName() + ")");
        return toProjectDto(saved);
    }

    @Transactional
    public ProjectDtos.ProjectDto updateProject(Long id, ProjectDtos.CreateProjectRequest request, String actorEmail, boolean isProjectManager) {
        Project project = projectRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found"));
        verifyProjectOwnership(project, actorEmail, isProjectManager);
        applyProjectFields(project, request);
        Project saved = projectRepository.save(project);

        if (request.requirements() != null && !request.requirements().isEmpty()) {
            saveRequirements(saved, request.requirements());
        }

        auditLogService.log("PROJECT_UPDATED", "Project", saved.getId().toString(),
                "Updated project " + saved.getProjectCode());
        return toProjectDto(saved);
    }

    @Transactional
    public ProjectDtos.ProjectDto updateProjectRequirements(Long projectId, ProjectDtos.UpdateProjectRequirementsRequest request, String actorEmail, boolean isProjectManager) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found"));
        verifyProjectOwnership(project, actorEmail, isProjectManager);
        saveRequirements(project, request.requirements());
        auditLogService.log("PROJECT_REQUIREMENTS_UPDATED", "Project", projectId.toString(),
                "Updated " + request.requirements().size() + " skill requirements for " + project.getProjectCode());
        return toProjectDto(project);
    }

    @Transactional
    public void deleteProject(Long id, String actorEmail, boolean isProjectManager) {
        Project project = projectRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found"));
        verifyProjectOwnership(project, actorEmail, isProjectManager);
        projectRepository.delete(project);
        auditLogService.log("PROJECT_DELETED", "Project", id.toString(),
                "Deleted project " + project.getProjectCode());
    }

    public void verifyProjectOwnership(Project project, String actorEmail, boolean isProjectManager) {
        if (isProjectManager) {
            if (project.getCreatedBy() == null || !project.getCreatedBy().getEmail().equalsIgnoreCase(actorEmail)) {
                throw new ForbiddenException("Project Managers can only manage projects they own");
            }
        }
    }

    private void applyProjectFields(Project project, ProjectDtos.CreateProjectRequest request) {
        project.setProjectCode(request.projectCode().trim().toUpperCase());
        project.setName(request.name().trim());
        project.setClientName(request.clientName().trim());
        project.setDescription(request.description());
        project.setTechnologyDomain(request.technologyDomain().trim());
        project.setStartDate(request.startDate());
        project.setExpectedEndDate(request.expectedEndDate());
        project.setStatus(request.status() != null ? request.status() : ProjectStatus.OPEN);
        project.setRequiredEmployees(request.requiredEmployees());
        project.setMinExperienceYears(request.minExperienceYears());
        project.setMaxExperienceYears(request.maxExperienceYears());
        project.setLocationMode(request.locationMode().trim().toUpperCase());
        project.setPriority(request.priority().trim().toUpperCase());
    }

    private void saveRequirements(Project project, List<ProjectDtos.ProjectRequirementInput> inputs) {
        int totalWeight = inputs.stream().mapToInt(ProjectDtos.ProjectRequirementInput::importanceWeight).sum();
        if (totalWeight != 100) {
            throw new BadRequestException("Skill importance weights for a project must total 100%. Current sum: " + totalWeight + "%");
        }
        Set<Long> seenSkills = new HashSet<>();
        for (ProjectDtos.ProjectRequirementInput input : inputs) {
            if (!seenSkills.add(input.skillId())) {
                throw new BadRequestException("Duplicate skill in project requirements");
            }
        }

        requirementRepository.deleteByProjectId(project.getId());
        requirementRepository.flush();

        for (ProjectDtos.ProjectRequirementInput input : inputs) {
            Skill skill = skillRepository.findById(input.skillId())
                    .orElseThrow(() -> new ResourceNotFoundException("Skill not found: " + input.skillId()));
            ProjectSkillRequirement req = new ProjectSkillRequirement();
            req.setProject(project);
            req.setSkill(skill);
            req.setRequiredProficiency(input.requiredProficiency());
            req.setImportanceWeight(input.importanceWeight());
            req.setMandatory(input.mandatory());
            req.setMinYearsExperience(input.minYearsExperience());
            requirementRepository.save(req);
        }
    }

    public ProjectDtos.ProjectDto toProjectDto(Project project) {
        List<ProjectDtos.ProjectSkillRequirementDto> reqs = requirementRepository.findByProjectId(project.getId())
                .stream()
                .map(r -> new ProjectDtos.ProjectSkillRequirementDto(
                        r.getId(),
                        r.getSkill().getId(),
                        r.getSkill().getName(),
                        r.getSkill().getCategory(),
                        r.getRequiredProficiency(),
                        r.getImportanceWeight(),
                        r.isMandatory(),
                        r.getMinYearsExperience()
                ))
                .toList();
        long allocated = allocationRepository.countByProjectIdAndStatusIn(project.getId(), ACTIVE_ALLOC_STATUSES);
        return new ProjectDtos.ProjectDto(
                project.getId(),
                project.getProjectCode(),
                project.getName(),
                project.getClientName(),
                project.getDescription(),
                project.getTechnologyDomain(),
                project.getStartDate(),
                project.getExpectedEndDate(),
                project.getStatus(),
                project.getRequiredEmployees(),
                project.getMinExperienceYears(),
                project.getMaxExperienceYears(),
                project.getLocationMode(),
                project.getPriority(),
                project.getCreatedBy() != null ? project.getCreatedBy().getEmail() : null,
                project.getCreatedBy() != null ? project.getCreatedBy().getFullName() : null,
                reqs,
                allocated
        );
    }
}
